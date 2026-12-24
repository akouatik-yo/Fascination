/* L'Herbier de l'infini — fr-gl.js : calcul d'une image-clé sur le GPU.
   Perturbation (K. I. Martin, 2013) autour d'une orbite de référence (fr-orbite.js), rebasage (Zhuoran, 2021),
   écarts en float32 avec exposant entier séparé (itérations remises à l'échelle, d'après Pauldelbrot et C. Heiland-Allen)
   pour l'écart δ comme pour la dérivée : nette bien au-delà de la limite 1e-38 du float32.
   Sortie « brute » en deux cibles RGBA8 (aucune extension requise) :
     brut0 = itération lissée × 256 sur 24 bits (relative à nBase) + log2 de la distance estimée (8 bits)
     brut1 = angle du z final (8 bits), moyenne de rayures (8 bits), direction de la normale z/z' (16 bits)
   puis une passe de coloration (GLSL de fr-couleur.js) vers une texture RGBA8 à mipmaps, lue par la reprojection.
   API interne : FR.gl.creer(gl) → K ; K.cle(spec) ; K.avancer(cle, lignes) ; K.colorer(cle, uniformes) ; K.liberer(cle). */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});

  const VS = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  // Puissance de deux bornée (évite les nombres dénormaux, que beaucoup de GPU mobiles ramènent à zéro)
  const FS_CALCUL = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uOrb, uOrbB;      // A : orbite au point de référence ; B : orbite critique (z0 = 0), cible du rebasage
uniform int uLen, uLenB, uMax, uE, uJulia;
uniform float uPx, uNBase, uNAdd, uY;   // uY : première ligne de la bande dans la clé
uniform int uDirect;
uniform vec4 uBas;                       // Julia pleine : point attirant (xy), log2 du multiplicateur, période (0 : intérieur uni)
uniform vec2 uZ0;
uniform int uSaut, uEs;                  // départ avancé : les uSaut premières itérations viennent d'une série de degré 3 (fr-orbite.js)
uniform vec2 uSa, uSb, uSc, uRy;
uniform float uT;
uniform sampler2D uTr;                   // tremplin (fr-orbite.js) : n itérations d'un coup après un retour près de zéro
uniform int uTrN;
uniform vec2 uRes, uRot, uOff, uC;       // uC : c au point de référence (float32), pour le test des deux grands bulbes
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
float p2(int e) { return exp2(float(clamp(e, -126, 126))); }
vec2 cm(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 orb(int m, int ob) { ivec2 c = ivec2(m & 2047, m >> 11); return ob == 0 ? texelFetch(uOrb, c, 0).xy : texelFetch(uOrbB, c, 0).xy; }
void main() {
  vec2 p = gl_FragCoord.xy + vec2(0., uY) - .5 * uRes;
  vec2 d = vec2(uRot.x * p.x - uRot.y * p.y, uRot.y * p.x + uRot.x * p.y) * uPx + uOff;   // écart au point de référence, × 2^uE
  bool J = uJulia == 1;
  if (!J) {                           // cardioïde et disque de période 2 : intérieur certain (marge > erreur du float32), sans itérer
    vec2 c = uC + d * p2(uE); float x = c.x - .25, y2 = c.y * c.y, q = x * x + y2;
    if (q * (q + x) - .25 * y2 < -2e-6 || (c.x + 1.) * (c.x + 1.) + y2 < .0625 - 2e-6) { o0 = vec4(1.); o1 = vec4(0., .5, 0., 0.); return; }
  }
  if (uDirect == 1) {                 // près de la surface (un pixel > 2e-6), le float32 suffit : z² + c sans orbite, deux à trois fois plus vite
    vec2 e = d * p2(uE), z = J ? uZ0 + e : vec2(0.), c = J ? uC : uC + e, D = J ? vec2(1., 0.) : vec2(0.), zs = vec2(9.);
    float acc = .5, accP = .5;
    for (int n = 0; n < uMax; n++) {
      float mag = dot(z, z);
      if (mag > 1e4) {
        float lz = .5 * log(mag), it = float(n) + 1. - log2(lz) + uNAdd;
        float lde = .5 * log2(mag) + log2(lz) - (.5 * log2(max(dot(D, D), 1e-37)) + log2(uPx) + float(uE));
        float v = clamp((it - uNBase) * 256., 0., 16777214.), hi = floor(v / 65536.), mi = floor((v - hi * 65536.) / 256.);
        o0 = vec4(hi, mi, v - hi * 65536. - mi * 256., clamp(floor((lde + 8.) * 11. + .5), 0., 254.)) / 255.;
        float st = mix(acc, accP, clamp(log2(lz) - 2.2, 0., 1.)), az = atan(z.y, z.x);
        float a16 = floor(fract((az - atan(D.y, D.x)) * .15915494 + 1.) * 65535.);
        o1 = vec4(floor((az * .15915494 + .5) * 255.), floor(clamp(st, 0., 1.) * 255.), floor(a16 / 256.), a16 - floor(a16 / 256.) * 256.) / 255.;
        return;
      }
      if (uBas.w > 0.) {                                       // intérieur coloré : temps de chute vers le point attirant
        vec2 g = z - uBas.xy; float g2 = dot(g, g);
        if (g2 < 1e-6) {
          float it = float(n) - uBas.w * (.5 * log2(max(g2, 1e-30)) + 9.97) / uBas.z + 1.;
          float lde = max(-9. - .5 * log2(max(dot(D, D), 1e-37)) - log2(uPx) - float(uE), -7.9);
          float v = clamp((it * .5 - uNBase) * 256., 0., 16777214.), hi = floor(v / 65536.), mi = floor((v - hi * 65536.) / 256.);
          o0 = vec4(hi, mi, v - hi * 65536. - mi * 256., clamp(floor((min(lde, 1. + lde * .45) + 8.) * 11. + .5), 0., 254.)) / 255.;
          float az = atan(g.y, g.x), a16 = floor(fract((az - atan(D.y, D.x)) * .15915494 + 1.) * 65535.);
          o1 = vec4(floor((az * .15915494 + .5) * 255.), 128., floor(a16 / 256.), a16 - floor(a16 / 256.) * 256.) / 255.;
          return;
        }
      }
      vec2 q = z - zs; if (dot(q, q) < 2e-14) break;           // l'orbite tourne en rond : intérieur
      if ((n & (n - 1)) == 0) zs = z;
      vec2 zn = z * inversesqrt(max(mag, 1e-30)); vec2 z2 = cm(zn, zn);
      accP = acc; acc = mix(acc, .5 + z2.x * z2.y, .3);
      D = clamp(2. * cm(z, D) + (J ? vec2(0.) : vec2(1., 0.)), -1e16, 1e16);
      z = cm(z, z) + c;
    }
    o0 = vec4(1.); o1 = vec4(0., .5, 0., 0.); return;
  }
  vec2 w = J ? d : vec2(0.);          // δ = w · 2^e
  int e = uE;
  vec2 dw = J ? vec2(uPx, 0.) : vec2(0.);   // dérivée par pixel = dw · 2^k
  int k = uE;
  float S = p2(e), Si = p2(uE - e), Dk = 1.;
  int m = 0, ob = 0, len = uLen;
  float acc = .5, accP = .5;
  if (uSaut > 0) {
    vec2 t = vec2(uRot.x * p.x - uRot.y * p.y, uRot.y * p.x + uRot.x * p.y) * uT, t2 = cm(t, t);
    w = cm(uSa, t) + cm(uSb, t2) + cm(uSc, cm(t2, t)); e = uEs; S = p2(e); Si = p2(uE - e);
    dw = (uSa + 2. * cm(uSb, t) + 3. * cm(uSc, t2)) * uT; k = uEs; Dk = p2(uE - k);
    m = uSaut; acc = uRy.x; accP = uRy.y;
  }
  int mv = -1, ev = 0, obv = 0, revoir = 64; vec2 wv = vec2(0.);        // point de retour, pour reconnaître une orbite qui tourne en rond (intérieur)
  for (int n = uSaut; n < uMax; n++) {
    vec2 Z = orb(m, ob);
    vec2 z = Z + w * S;
    float mag = dot(z, z);
    if (mag > 1e4) {
      float lz = .5 * log(mag);
      float it = float(n) + 1. - log2(lz) + uNAdd;
      float l2 = .5 * log2(max(dot(dw, dw), 1e-37)) + float(k);
      float lde = .5 * log2(mag) + log2(lz) - l2;                       // log2 distance estimée, en pixels de la clé
      float v = clamp((it - uNBase) * 256., 0., 16777214.);
      float hi = floor(v / 65536.), mi = floor((v - hi * 65536.) / 256.), lo = v - hi * 65536. - mi * 256.;
      o0 = vec4(hi, mi, lo, clamp(floor((lde + 8.) * 11. + .5), 0., 254.)) / 255.;
      float ang = atan(z.y, z.x) * .15915494 + .5;
      float fr = clamp(log2(lz) - 2.2, 0., 1.);                           // part de la dernière itération (lissage des rayures)
      float st = mix(acc, accP, fr);
      float an = fract((atan(z.y, z.x) - atan(dw.y, dw.x)) * .15915494 + 1.);   // direction de la normale (z / z')
      float a16 = floor(an * 65535.);
      o1 = vec4(floor(ang * 255.), floor(clamp(st, 0., 1.) * 255.), floor(a16 / 256.), a16 - floor(a16 / 256.) * 256.) / 255.;
      return;
    }
    // rebasage : |Z + δ| < |δ|, ou orbite épuisée → on repart du début avec δ = z (comparaison dans l'échelle de δ)
    // (rien ne dépasse 1e18 : un carré au-delà de 2^127 est indéfini sur les cartes graphiques mobiles)
    vec2 q = Z * p2(min(-e, 120)); if (e < -120) q = clamp(q, -1e18, 1e18) * p2(-e - 120);
    q = clamp(q + w, -1e18, 1e18);
    if (dot(q, q) < dot(w, w) || (uTrN > 0 && e < -20 && dot(q, q) < 2500. * dot(w, w))) {      // (avec le tremplin, on revient au début dès que Z ne domine plus : c'est exact, et 100 itérations de moins)
      // (plus z dépasse l'écart d'un pixel à l'autre, plus le saut doit être prudent : une erreur commune décalerait l'image entière)
      float prudence = .5 * log2(max(dot(q, q) / max(dot(w, w), 1e-37), 1.));
      w = q; m = 0; ob = 1; len = uLenB; Z = vec2(0.);
      if (uTrN > 0 && e < -8) {
        int e1 = max(2 * e, uE); vec2 h = cm(w, w) * p2(2 * e - e1) + d * p2(uE - e1);      // δ1 = z² + d
        float lh = .5 * log2(max(dot(h, h), 1e-37)) + float(e1) + prudence;
        int a = 1, b = uTrN;
        for (int i = 0; i < 10 && a < b; i++) { int c = (a + b + 1) >> 1; if (texelFetch(uTr, ivec2(c, 0), 0).w >= lh) a = c; else b = c - 1; }
        if (a > 6) {
          vec4 P = texelFetch(uTr, ivec2(a, 0), 0), Q = texelFetch(uTr, ivec2(a, 1), 0); int pe = int(P.z), qe = int(Q.z);
          int k1 = max(e + k, uE); vec2 h1 = 2. * cm(w, dw) * p2(e + k - k1) + vec2(uPx, 0.) * p2(uE - k1);      // sa dérivée
          int eA = pe + e1, eB = qe + uE; e = max(eA, eB); w = cm(P.xy, h) * p2(eA - e) + cm(Q.xy, d) * p2(eB - e);
          int kA = pe + k1, kB = qe + uE; k = max(kA, kB); dw = cm(P.xy, h1) * p2(kA - k) + Q.xy * uPx * p2(kB - k);
          int g = int(floor(log2(max(max(abs(w.x), abs(w.y)), 1e-37)))); w *= p2(-g); e += g;
          g = int(floor(log2(max(max(abs(dw.x), abs(dw.y)), 1e-37)))); dw *= p2(-g); k += g;
          S = p2(e); Si = p2(uE - e); Dk = p2(uE - k); m = a; acc = accP = Q.w; n += a - 1; continue;
        }
      }
    }
    else if (m >= len - 1) { w = z; e = 0; S = 1.; Si = p2(uE); m = 0; ob = 1; len = uLenB; Z = vec2(0.); }   // orbite épuisée : on repart à l'échelle 1
    if (m == mv && ob == obv && e == ev) { vec2 g = w - wv; if (dot(g, g) <= 1e-9 * dot(w, w)) break; }
    if (n >= revoir) { revoir = n * 2; mv = m; obv = ob; ev = e; wv = w; }
    // rayures (moyenne glissante de sin 4·arg z), dérivée, puis écart
    vec2 zn = z * inversesqrt(max(mag, 1e-30)); vec2 z2 = cm(zn, zn);
    accP = acc; acc = mix(acc, .5 + z2.x * z2.y, .3);
    dw = 2. * cm(z, dw) + (J ? vec2(0.) : vec2(uPx * Dk, 0.));
    w = 2. * cm(Z, w) + S * cm(w, w) + (J ? vec2(0.) : d * Si);
    m++;
    float a = max(abs(w.x), abs(w.y));
    if (a > 65536.) { w *= 1. / 65536.; e += 16; S = p2(e); Si = p2(uE - e); }
    else if (a < 1. / 65536. && a > 0. && e - 16 >= uE) { w *= 65536.; e -= 16; S = p2(e); Si = p2(uE - e); }
    dw = clamp(dw, -1e16, 1e16);
    float b = max(abs(dw.x), abs(dw.y));
    if (b > 65536.) { dw *= 1. / 65536.; k += 16; Dk = p2(uE - k); }
  }
  o0 = vec4(1.);                         // intérieur (ou non échappé)
  o1 = vec4(0., .5, 0., 0.);
}`;

  function compiler(gl, vs, fs, nom) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        throw new Error('nuanceur ' + nom + ' : ' + log + '\n' + s.split('\n').map((l, i) => (i + 1) + ' ' + l).join('\n'));
      }
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('liaison ' + nom + ' : ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  function texture(gl, w, h, mip) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (mip) {
      const niveaux = Math.min(mip === true ? 99 : mip, 1 + Math.floor(Math.log2(Math.max(w, h))));
      gl.texStorage2D(gl.TEXTURE_2D, niveaux, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    } else {
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function creer(gl) {
    const P = compiler(gl, VS, FS_CALCUL, 'calcul');
    const C = compiler(gl, VS, FR.couleur.FS_COLORER, 'coloration');
    const vao = gl.createVertexArray();
    const orbTex = new Map();                 // orbites partagées (une texture par orbite)
    let octets = 0, verifs = 4, refus = 0;
    const bande = (W) => Math.max(32, Math.ceil(2.6e5 / W));
    // Réserve : les clés du voyage ont toutes la même taille. Leurs textures servent et resservent ; créer (donc effacer) ou détruire
    // une surface de plusieurs millions de pixels en pleine plongée se voit comme un à-coup.
    const libres = [], bandesLibres = []; let nReserve = 0;
    function prendre(W, H) {
      for (let i = 0; i < libres.length; i++) if (libres[i].W === W && libres[i].H === H) return libres.splice(i, 1)[0];
      while (libres.length > 2) { const v = libres.shift(); gl.deleteTexture(v.t); octets -= v.W * v.H * 5.33; nReserve--; }      // d'une autre taille : la définition a changé
      const t = texture(gl, W, H, 4), fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const bon = verifs-- > 0 ? gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE : true;
      if (bon) { gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
      if (!bon) { gl.deleteTexture(t); refus++; verifs = 4; return null; }
      nReserve++; octets += W * H * 5.33;
      return { W, H, t };
    }
    function prendreBande(W, h) {
      for (let i = 0; i < bandesLibres.length; i++) if (bandesLibres[i].W === W && bandesLibres[i].h === h) return bandesLibres.splice(i, 1)[0];
      while (bandesLibres.length > 1) { const b = bandesLibres.shift(); for (const t of [b.t0, b.t1, b.tc]) gl.deleteTexture(t); for (const f of [b.fb, b.fbc]) gl.deleteFramebuffer(f); }
      const b = { W, h, y: 0, reserve: true, t0: texture(gl, W, h, false), t1: texture(gl, W, h, false), tc: texture(gl, W, h, false) };
      b.fb = cible(b.t0, b.t1); b.fbc = cible(b.tc);
      return b;
    }
    function cible(...tx) {
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      tx.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      if (tx.length > 1) gl.drawBuffers(tx.map((t, i) => gl.COLOR_ATTACHMENT0 + i));
      return fb;
    }

    function texOrbite(orb) {
      if (orb.tex) return orb.tex;
      const len = orb.len, rows = Math.ceil(len / 2048), data = new Float32Array(2048 * rows * 2);
      data.set(orb.Z.subarray(0, len * 2));
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 2048, rows, 0, gl.RG, gl.FLOAT, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      orb.tex = t; orb.refs = 0; orbTex.set(t, orb);
      return t;
    }

    function texTremplin(orb) {
      if (orb.texT) return orb.texT;
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1024, 2, 0, gl.RGBA, gl.FLOAT, orb.tremplin.T);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      return (orb.texT = t);
    }

    // spec : { fam, W, H, px, angle, off: [ox, oy] (écart du centre de la clé au point de référence, en unités du plan),
    //          orb (orbite au point de référence), orbB (Julia : orbite critique de c ; Mandelbrot : la même), maxIt, nBase, nAdd, couleur }
    function cle(spec) {
      const W = spec.W | 0, H = spec.H | 0;
      const k = Object.assign({}, spec, { W, H, lignes: 0, fini: false, colore: false });
      k.E = Math.floor(Math.log2(spec.px));
      k.uPx = spec.px / 2 ** k.E;
      // Grande clé : calculée dans une petite bande à part, recopiée quand elle est pleine. Sur les cartes graphiques à tuiles
      // (tablettes, téléphones), dessiner une ligne dans une surface de plusieurs millions de pixels peut la recharger tout entière.
      // directe : la bande est colorée avant d'être recopiée, le brut n'est jamais gardé (cinq octets par pixel au lieu de treize).
      const grande = spec.couleur !== false && (W * H > 6e5 || !!spec.reserve), directe = grande && !!spec.directe;
      k.directe = directe; k.oct = spec.reserve ? 0 : W * H * (spec.couleur === false ? 8 : directe ? 5.33 : 13.33);
      if (spec.reserve) {
        k.bloc = prendre(W, H);
        if (!k.bloc) { k.refusee = true; k.libere = true; return k; }
        k.tc = k.bloc.t; k.bande = prendreBande(W, Math.min(H, bande(W))); k.bande.y = 0;
      } else {
      if (!directe) { k.t0 = texture(gl, W, H, false); k.t1 = texture(gl, W, H, false); k.fb = cible(k.t0, k.t1); }
      if (spec.couleur !== false) { k.tc = texture(gl, W, H, true); if (!directe) k.fbc = cible(k.tc); }
      if (grande) {
        const h = Math.min(H, bande(W)), b = (k.bande = { h, y: 0, t0: texture(gl, W, h, false), t1: texture(gl, W, h, false) });
        b.fb = cible(b.t0, b.t1);
        if (directe) { b.tc = texture(gl, W, h, false); b.fbc = cible(b.tc); }
        // les premières grandes clés sont vérifiées : une surface refusée (mémoire graphique) ne doit pas passer inaperçue
        if (verifs > 0) {
          verifs--;
          const essai = directe ? cible(k.tc) : null, complet = (fb) => { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; };
          if (![b.fb, b.fbc, essai, k.fb, k.fbc].every((fb) => !fb || complet(fb))) { refus++; verifs = 4; k.refusee = true; }
          if (essai) gl.deleteFramebuffer(essai);
        }
      }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      k.orbB = spec.orbB || spec.orb;
      if (k.serie === undefined) k.serie = spec.orb.serie || null;
      k.orbTex = texOrbite(spec.orb); spec.orb.refs++;
      k.orbTexB = texOrbite(k.orbB); k.orbB.refs++;
      octets += k.oct;
      return k;
    }

    // une clé colorée dont on ne changera plus le relief : le brut (les trois cinquièmes de sa mémoire) est rendu
    function alleger(k) {
      if (!k || k.libere || !k.t0 || !k.colore) return;
      gl.deleteTexture(k.t0); gl.deleteTexture(k.t1); gl.deleteFramebuffer(k.fb); gl.deleteFramebuffer(k.fbc);
      k.t0 = k.t1 = k.fb = k.fbc = null;
      octets -= k.W * k.H * 8; k.oct -= k.W * k.H * 8;
    }
    // la même clé, mêmes textures, recommencée ailleurs (Julia dont c bouge : aucune allocation par image)
    function reprendre(k, spec) {
      if (!k.fini) { k.orb.refs--; k.orbB.refs--; }
      Object.assign(k, spec, { lignes: 0, fini: false });
      k.E = Math.floor(Math.log2(spec.px)); k.uPx = spec.px / 2 ** k.E;
      k.orbB = spec.orbB || spec.orb;
      k.orbTex = texOrbite(spec.orb); spec.orb.refs++; k.orbTexB = texOrbite(k.orbB); k.orbB.refs++;
      ramasserOrbites();
      return k;
    }

    function finBande(k, n) {                       // la bande est pleine (ou la clé finie) : sa place dans la clé
      const b = k.bande, poser = (fb, att, t) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(att);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, b.y, 0, 0, k.W, n);
      };
      if (k.directe) { peindre(k, k.U, b.t0, b.t1, b.fbc, b.h); poser(b.fbc, gl.COLOR_ATTACHMENT0, k.tc); }
      else { poser(b.fb, gl.COLOR_ATTACHMENT0, k.t0); poser(b.fb, gl.COLOR_ATTACHMENT1, k.t1); gl.readBuffer(gl.COLOR_ATTACHMENT0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      b.y += n;
      if (b.y >= k.H) libererBande(k);
    }
    function libererBande(k) {
      const b = k.bande; if (!b) return; k.bande = null;
      if (b.reserve) { bandesLibres.push(b); return; }
      for (const t of [b.t0, b.t1, b.tc]) if (t) gl.deleteTexture(t);
      for (const f of [b.fb, b.fbc]) if (f) gl.deleteFramebuffer(f);
    }

    // calcule `lignes` lignes de plus ; renvoie true quand la clé est entièrement calculée
    function avancer(k, lignes) {
      if (k.fini) return true;
      const b = k.bande, dansB = b ? k.lignes - b.y : k.lignes;
      const voulu = Math.min(k.H - k.lignes, Math.max(1, lignes | 0)), n = b ? Math.min(voulu, b.h - dansB) : voulu;
      gl.bindFramebuffer(gl.FRAMEBUFFER, b ? b.fb : k.fb);
      gl.viewport(0, 0, k.W, b ? b.h : k.H);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, dansB, k.W, n);
      gl.disable(gl.BLEND);
      gl.useProgram(P.p); gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.orbTex);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, k.orbTexB);
      const u = P.u, s = 2 ** -k.E;
      gl.uniform1i(u.uOrb, 0); gl.uniform1i(u.uOrbB, 1);
      gl.uniform1i(u.uLen, k.orb.len); gl.uniform1i(u.uLenB, k.orbB.len); gl.uniform1i(u.uMax, k.maxIt); gl.uniform1i(u.uE, k.E);
      gl.uniform1i(u.uJulia, k.fam === 'J' ? 1 : 0);
      gl.uniform1f(u.uPx, k.uPx); gl.uniform1f(u.uNBase, k.nBase || 0); gl.uniform1f(u.uNAdd, k.nAdd || 0);
      gl.uniform1f(u.uY, b ? b.y : 0);
      const se = saut(k) ? k.serie : null;
      gl.uniform1i(u.uSaut, se ? se.n : 0);
      const tr = se && k.fam === 'M' && k.orb.tremplin && k.serie === k.orb.serie ? k.orb.tremplin : null;
      gl.uniform1i(u.uTrN, tr ? tr.n : 0); gl.uniform1i(u.uTr, 2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tr ? texTremplin(k.orb) : k.orbTex);
      if (se) { gl.uniform1i(u.uEs, se.e); gl.uniform2fv(u.uSa, se.a); gl.uniform2fv(u.uSb, se.b); gl.uniform2fv(u.uSc, se.c); gl.uniform2f(u.uRy, se.ry, se.ryP); gl.uniform1f(u.uT, k.px / se.R); }
      gl.uniform2f(u.uRes, k.W, k.H); gl.uniform2f(u.uRot, Math.cos(k.angle || 0), Math.sin(k.angle || 0));
      gl.uniform2f(u.uC, k.c0 ? k.c0[0] : 9, k.c0 ? k.c0[1] : 9);
      gl.uniform1i(u.uDirect, FR.gl.direct(k) ? 1 : 0); gl.uniform2f(u.uZ0, k.z0 ? k.z0[0] : 0, k.z0 ? k.z0[1] : 0);
      const ba = k.bassin; gl.uniform4f(u.uBas, ba ? ba.x : 0, ba ? ba.y : 0, ba ? ba.l : -1, ba ? ba.p : 0);
      gl.uniform2f(u.uOff, (k.off ? k.off[0] : 0) * s, (k.off ? k.off[1] : 0) * s);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      k.lignes += n;
      if (b && (k.lignes - b.y >= b.h || k.lignes >= k.H)) finBande(k, k.lignes - b.y);
      if (k.lignes >= k.H) { k.fini = true; k.orb.refs--; k.orbB.refs--; }
      return !k.fini && voulu > n ? avancer(k, voulu - n) : k.fini;
    }

    // coloration : uniformes de fr-couleur (FR.couleur.uniformes) + densité (pixels de clé par pixel d'écran)
    function peindre(k, U, t0, t1, fb, h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, k.W, h);
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(C.p); gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t0);
      FR.couleur.poser(gl, C.u, U, k);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function colorer(k, U) {
      if (!k.tc || (!k.t0 && !k.directe) || (k.directe && k.colore)) return;
      if (!k.directe) peindre(k, U, k.t0, k.t1, k.fbc, k.H);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.tc); gl.generateMipmap(gl.TEXTURE_2D);
      k.colore = true;
    }

    // lecture du brut (essais, statistiques, pilote) : { n: Float32Array (−1 = intérieur), de: Float32Array (px de clé) }
    function lireBrut(k) {
      const px = new Uint8Array(k.W * k.H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, k.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, k.W, k.H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return decoder(px, k.W * k.H, k.nBase || 0);
    }
    // lecture sans attente (tampon + barrière) : renvoie un objet { pret() → null | {n, de} }.
    // Repli : si la barrière est refusée, muette (ATTENTE dépassée) ou rend un tampon vide, on relit directement, comme pour la
    // première image ; après trois échecs de suite, la lecture directe devient la règle.
    const ATTENTE = 700;
    let echecs = 0, directs = 0, tampons = 0;
    function lireBrutPlusTard(k) {
      if (echecs >= 3) { let r = null; return { pret: () => r || (directs++, (r = lireBrut(k))) }; }
      const nb = k.W * k.H * 4, buf = gl.createBuffer(), depart = performance.now();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, nb, gl.STREAM_READ);
      gl.bindFramebuffer(gl.FRAMEBUFFER, k.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.readPixels(0, 0, k.W, k.H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      let res = null, essais = 0;
      const direct = () => { echecs++; directs++; gl.deleteBuffer(buf); if (sync) gl.deleteSync(sync); return (res = lireBrut(k)); };
      return {
        pret() {
          if (res) return res;
          const st = sync ? gl.clientWaitSync(sync, gl.SYNC_FLUSH_COMMANDS_BIT, 0) : gl.WAIT_FAILED;
          if (st === gl.WAIT_FAILED) return direct();
          if (st !== gl.ALREADY_SIGNALED && st !== gl.CONDITION_SATISFIED) return ++essais > 3 && performance.now() - depart > ATTENTE ? direct() : null;
          const px = new Uint8Array(nb);
          gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
          let vide = true;                       // tout à zéro n'arrive jamais (la distance estimée y serait nulle partout)
          for (let i = 0; i < nb && vide; i += 4) vide = !(px[i] | px[i + 1] | px[i + 2] | px[i + 3]);
          if (vide) return direct();
          echecs = 0; tampons++; gl.deleteBuffer(buf); gl.deleteSync(sync);
          return (res = decoder(px, k.W * k.H, k.nBase || 0));
        }
      };
    }

    function liberer(k) {
      if (!k || k.libere) return;
      k.libere = true; libererBande(k);
      if (k.bloc) { libres.push(k.bloc); k.bloc = null; k.tc = null; }
      for (const t of [k.t0, k.t1, k.tc]) if (t) gl.deleteTexture(t);
      for (const f of [k.fb, k.fbc]) if (f) gl.deleteFramebuffer(f);
      if (!k.fini) { k.orb.refs--; k.orbB.refs--; }
      octets -= k.oct;
      ramasserOrbites();
    }
    function ramasserOrbites() {
      for (const [t, o] of orbTex) if (o.refs <= 0 && !o.garder) { gl.deleteTexture(t); orbTex.delete(t); o.tex = null; if (o.texT) { gl.deleteTexture(o.texT); o.texT = null; } }
    }

    return { bande, saut: (k) => (saut(k) ? k.serie.n : 0), get reserve() { return nReserve; }, viderReserve() { for (const v of libres.splice(0)) { gl.deleteTexture(v.t); octets -= v.W * v.H * 5.33; nReserve--; } }, get refus() { return refus; }, relevesDirects: () => directs, relevesTampon: () => tampons, cle, avancer, colorer, alleger, reprendre, lireBrut, lireBrutPlusTard, liberer, texOrbite, ramasserOrbites, vao,
      get octets() { return octets; }, get repli() { return echecs >= 3 ? 'lecture directe' : ''; }, programmes: { P, C } };
  }

  // la série vaut pour les points à moins de R du point de référence (celui du centre de la clé)
  function saut(k) { return !!k.serie && !k.off && !FR.gl.direct(k) && k.serie.n < k.maxIt - 4 && 0.5 * Math.hypot(k.W, k.H) * k.px <= k.serie.R * 1.0001; }

  function decoder(px, nbPix, nBase) {
    const n = new Float32Array(nbPix), de = new Float32Array(nbPix);
    for (let i = 0; i < nbPix; i++) {
      const r = px[4 * i], gg = px[4 * i + 1], b = px[4 * i + 2], a = px[4 * i + 3];
      if (a === 255) { n[i] = -1; de[i] = 0; continue; }
      n[i] = (r * 65536 + gg * 256 + b) / 256 + nBase;
      de[i] = 2 ** (a / 11 - 8);
    }
    return { n, de };
  }

  // part de l'image dans la cardioïde ou le disque de période 2 : ces pixels-là ne coûtent rien (même test que le nuanceur)
  function gratuits(k) {
    if (!k.c0 || k.fam !== 'M') return 0;
    let n = 0, t = 0; const c = Math.cos(k.angle || 0), s = Math.sin(k.angle || 0);
    for (let j = 1; j < k.H; j += 3) for (let i = 1; i < k.W; i += 3) {
      const a = i + 0.5 - k.W / 2, b = j + 0.5 - k.H / 2, x = k.c0[0] + (c * a - s * b) * k.px, y = k.c0[1] + (s * a + c * b) * k.px, y2 = y * y, u = x - 0.25, q = u * u + y2;
      t++; if (q * (q + u) - 0.25 * y2 < -2e-6 || (x + 1) * (x + 1) + y2 < 0.0625 - 2e-6) n++;
    }
    return n / (t || 1);
  }

  // statistiques d'un champ brut : quantiles des itérations, part d'intérieur, part de « vide » (loin de toute frontière)
  function stats(f, seuilVide) {
    const esc = [];
    let inter = 0, vide = 0;
    for (let i = 0; i < f.n.length; i++) {
      if (f.n[i] < 0) { inter++; continue; }
      esc.push(f.n[i]);
      if (f.de[i] > (seuilVide || 24)) vide++;
    }
    esc.sort((a, b) => a - b);
    const q = (p) => esc.length ? esc[Math.min(esc.length - 1, Math.floor(p * esc.length))] : 0;
    return { nMin: q(0), n05: q(0.05), nMed: q(0.5), n95: q(0.95), n995: q(0.995), nMax: q(1),
      interieur: inter / f.n.length, vide: vide / f.n.length, nb: f.n.length };
  }

  FR.gl = { saut, direct: (k) => !!k.c0 && k.px > 2e-6 && !k.off, creer, compiler, decoder, stats, gratuits, VS };
})(typeof window !== 'undefined' ? window : globalThis);
