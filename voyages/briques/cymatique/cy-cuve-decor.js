/* La Note qu'on peut ramasser — décor commun de la cuve et des verres : caméra, cible multi-échantillonnée, table de noyer, cabinet la nuit.
   CY.DECOR.{ m4, camera, cibleMS, GLSL_CIEL, GLSL_CARTE, FS_CARTE, carteCiel, GLSL_TABLE, uniformesLumiere, LUMIERES } */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});

  const m4 = {
    mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; },
    persp(f, asp, n, l) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (l + n) / (n - l); o[11] = -1; o[14] = (2 * l * n) / (n - l); return o; },
  };
  const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // caméra en orbite ; c : { lacet, tangage (radians, π/2 = dessus), dist, cible:[x,y,z], fov } ; dec : décalage du sujet à l'écran (fraction, −1..1)
  function camera(c, w, h, dec) {
    const ct = Math.cos(c.tangage), st = Math.sin(c.tangage), cl = Math.cos(c.lacet), sl = Math.sin(c.lacet);
    const av = [-sl * ct, -st, -cl * ct], dr = [cl, 0, -sl], ht = croix(dr, av);   // avant, droite, haut
    const oeil = [c.cible[0] - av[0] * c.dist, c.cible[1] - av[1] * c.dist, c.cible[2] - av[2] * c.dist];
    const V = new Float32Array([dr[0], ht[0], -av[0], 0, dr[1], ht[1], -av[1], 0, dr[2], ht[2], -av[2], 0, -pt(dr, oeil), -pt(ht, oeil), pt(av, oeil), 1]);
    const P = m4.persp(c.fov, w / h, c.dist * 0.05, c.dist * 12 + 20);
    P[8] = -(dec ? dec[0] : 0); P[9] = -(dec ? dec[1] : 0);
    const t = Math.tan(c.fov / 2), VP = m4.mul(P, V);
    return {
      oeil, av, dr, ht, VP,
      // rayon d'un pixel : av + dr·X + ht·Y, X = (ndc.x + dx)·t·asp
      uX: [dr[0] * t * w / h, dr[1] * t * w / h, dr[2] * t * w / h], uY: [ht[0] * t, ht[1] * t, ht[2] * t], dec: dec || [0, 0],
      rayon(nx, ny) { const X = (nx - (dec ? dec[0] : 0)) * t * w / h, Y = (ny - (dec ? dec[1] : 0)) * t; return norme([av[0] + dr[0] * X + ht[0] * Y, av[1] + dr[1] * X + ht[1] * Y, av[2] + dr[2] * X + ht[2] * Y]); },
      projeter(p) { const q = [0, 0, 0, 0]; for (let j = 0; j < 4; j++) q[j] = VP[j] * p[0] + VP[4 + j] * p[1] + VP[8 + j] * p[2] + VP[12 + j]; return [q[0] / q[3], q[1] / q[3], q[3]]; },
    };
  }

  // cible HDR à échantillons multiples (bords nets), résolue dans une cible ordinaire
  function cibleMS(C, w, h, n) {
    const gl = C.gl, res = C.cible(w, h, { format: 'rgba16f' });
    if (!res) return null;
    let ms = null;
    if (n > 1 && res.format === 'rgba16f') {
      const l = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), m = l && l.length ? Math.min(n, l[0]) : 0;
      if (m > 1) {
        const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
        gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) ms = { f, c, d, m }; else { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); }
      }
    }
    let simple = null;
    if (!ms) { simple = C.cible(w, h, { format: 'rgba16f', profondeur: true }); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return {
      w, h, tex: ms ? res : simple, echantillons: ms ? ms.m : 1,
      lier() { gl.bindFramebuffer(gl.FRAMEBUFFER, ms ? ms.f : simple.f); gl.viewport(0, 0, w, h); },
      arriere: ms ? res : null,
      // garder : la cible à échantillons continue de servir après la copie
      resoudre(garder) { if (!ms) return; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); if (!garder) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); },
      liberer() { C.liberer(res); if (simple) C.liberer(simple); if (ms) { gl.deleteFramebuffer(ms.f); gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); } },
    };
  }

  /* Le cabinet la nuit, vu par les reflets (lumière linéaire, HDR) : couronne de lampes au-dessus, lampe principale, fenêtre au crépuscule, bougies au loin.
     d : direction ; r : flou (radians) */
  const GLSL_CIEL = `
uniform vec3 uL, uCle, uCa, uCb, uFen; uniform float uAnneau, uAmb, uBougies, uEclat, uBandes, uDoux, uVoute; uniform vec4 uFenG; uniform vec3 uDirD, uFeu;
float pic(float x, float l, float r){ float s = l + r; return exp(-x*x/(s*s)) * l/s; }
vec3 ciel(vec3 d, float r){
  float haut = d.y*.5+.5;
  vec3 c = uAmb * mix(vec3(.0105,.0085,.0075), vec3(.012,.018,.034), smoothstep(.35,1.,haut));
  float el = acos(clamp(d.y,-1.,1.)), az = atan(d.x, d.z);
  vec3 teinte = mix(uCa, uCb, .5+.5*sin(az+.6));
  c += teinte*teinte * uAnneau * (.95*pic(el-.60, .020, r) + .25*exp(-pow(abs((el-.72)/(.33+r)),2.)));
  c += mix(uCb,uCa,.5+.5*sin(az+.6)) * uAnneau*.10*pic(el-.16, .03, r);
  float a = acos(clamp(dot(d,uL),-1.,1.));
  c += uEclat*uCle * (26.*pic(max(a-.05,0.), .03, r) * min(1.,.05/(.05+r*.6)) + .10*exp(-a*a*6.));
  // la lampe de l'eau : une seule grande lumière douce, sans bord (un éclat par crête, aucun contour fermé), et une voûte pâle
  if (uDoux > 0.){ float a2 = acos(clamp(dot(d,uDirD),-1.,1.)); float s2 = smoothstep(.34+r,.02,a2);
    c += mix(uCle,vec3(1.),.5)*uDoux*(s2*s2*s2 + .05*exp(-a2*a2*3.)); }
  c += uVoute*mix(uCb,vec3(.62,.86,1.),.7)*smoothstep(.08,.75,el)*smoothstep(1.42,.80,el);
  // la rampe de flammes de la salle de concert, vue par les reflets : une bande basse, striée
  if (uFeu.r > 0.){ vec3 f = normalize(vec3(uL.x,0.,uL.z)+1e-4); float av = dot(d.xz,f.xz), co = dot(d.xz,vec2(-f.z,f.x)), az2 = atan(co,av), e2 = asin(clamp(d.y,-1.,1.));
    float b2 = smoothstep(-.02-r,.10+r,e2)*smoothstep(.62+r,.22,e2)*smoothstep(1.25+r,.75,abs(az2)); c += uFeu*b2*(.72+.28*cos(az2*46.)*exp(-r*r*900.))*(1.+1.2*smoothstep(.34,.10,e2)); }
  // la fenêtre : quatre carreaux, au fond
  if (d.z < -.02){
    vec2 q = vec2(d.x,d.y)/-d.z; q.x -= uFenG.x; q.y -= uFenG.y;
    float f = r*1.4+.012;
    float v = smoothstep(uFenG.z+f,uFenG.z-f,abs(q.x))*smoothstep(uFenG.w+f,uFenG.w-f,abs(q.y));
    float m = smoothstep(.006-f*.3,.012+f,abs(q.x))*smoothstep(.006-f*.3,.012+f,abs(q.y+.08));
    c += uFen * v*mix(.45,m,.012/(.012+r*.5)) * (1.1-.5*q.y);
  }
  // bougies et lampes basses, floues comme au fond d'une photo
  for (int i=0;i<11;i++){
    float k = float(i), z = k < 7.5 ? (k-3.6)*.235+.09*sin(k*4.1) : 2.2+(k-8.)*.95, e = .062+.050*sin(k*2.7+1.);
    vec3 b = normalize(vec3(sin(z), e, -cos(z)));
    float g = acos(clamp(dot(d,b),-1.,1.)), t = .011+.013*fract(k*.618+.2);
    c += uBougies * mix(vec3(1.,.50,.16), vec3(1.,.74,.42), fract(k*.41)) * (2.2+6.*fract(k*.77+.3)) * smoothstep(t+r+.006, t*.6, g) * t/(t+r*1.6);
  }
  // deux longs rubans de lumière sur les côtés : ils dessinent les bords du verre
  if (uBandes > 0.){ float z2 = atan(d.x,-d.z); float h2 = smoothstep(-.12-r,.05+r,d.y)*smoothstep(.93+r*.5,.70-r*.5,d.y);
    c += uBandes*h2*(mix(uCa,vec3(1.),.25)*pic(z2+1.32,.085,r*.8) + mix(uCb,vec3(1.),.30)*pic(z2-1.22,.11,r*.8) + .35*uCa*pic(z2-2.35,.06,r*.8)); }
  return c;
}
float fresnel(float c, float f0){ float x = 1.-clamp(c,0.,1.); float x2=x*x; return f0+(1.-f0)*x2*x2*x; }
`;
  /* le même ciel, lu dans une carte équirectangulaire cuite une fois par lumière (mipmaps pour les flous) : une lecture au lieu d'une centaine d'opérations */
  const GLSL_CARTE = `
uniform vec3 uL, uCle, uCa, uCb, uFen; uniform float uAnneau, uAmb, uBougies; uniform sampler2D uCarte, uLoin;
vec2 uvCiel(vec3 d){ return vec2(atan(d.x,d.z)*.15915494+.5, asin(clamp(d.y,-1.,1.))*.31830989+.5); }
vec3 ciel(vec3 d, float r){ return textureLod(uCarte, uvCiel(d), max(0.,log2(r*170.))).rgb; }
vec3 lointain(vec3 d){ return textureLod(uLoin, uvCiel(d), 0.).rgb; }
float fresnel(float c, float f0){ float x = 1.-clamp(c,0.,1.); float x2=x*x; return f0+(1.-f0)*x2*x2*x; }
`;
  const FS_CARTE = '#version 300 es\nprecision highp float; in vec2 vUv; out vec4 o;' + GLSL_CIEL + 'uniform float uFlou; void main(){ float a=(vUv.x-.5)*6.2831853, e=(vUv.y-.5)*3.14159265; float c=cos(e); o=vec4(min(ciel(vec3(sin(a)*c,sin(e),cos(a)*c),uFlou),vec3(60.)),1.); }';
  // une carte : cuire(lumière, ajustements d'uniformes, flou de départ, mipmaps)
  function carteCiel(C, prog) {
    const gl = C.gl; let K = null, cle = '';
    return { get t() { return K; }, cuire(lum, aj, flou, mip) {
      const k = JSON.stringify([lum, aj]); if (K && k === cle) return; cle = k;
      if (!K) { K = C.cible(1024, 512, { format: 'rgba16f' }); gl.bindTexture(gl.TEXTURE_2D, K.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); if (mip) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      C.passe(prog, K, Object.assign({}, uniformesLumiere(lum), { uFlou: flou }, aj)); if (mip) { gl.bindTexture(gl.TEXTURE_2D, K.t); gl.generateMipmap(gl.TEXTURE_2D); }
    } };
  }
  const GLSL_TABLE = `
uniform sampler2D uBois;
vec3 bois(vec2 p, float dist){ return pow(textureLod(uBois, p*.42+.13, clamp(log2(dist*.42),0.,5.)).rgb, vec3(2.2)); }
// table vernie : p sur la table, V vers l'œil, ombre 0..1
vec3 table(vec3 p, vec3 V, float dist, float ombre, float ao){
  vec3 b = bois(p.xz*vec2(1.,1.)*.9, dist) * vec3(.36,.26,.23);
  float att = 1./(1.+.30*dot(p.xz,p.xz)+.05*pow(abs(dot(p.xz,p.xz)),2.));
  vec3 lum = uCle*1.9*max(uL.y,0.)*ombre*att + (uCa*uCa+uCb*uCb)*uAnneau*.0014*ao*att + vec3(.02,.022,.03)*uAmb*ao;
  vec3 N = vec3(0.,1.,0.), R = reflect(-V, N);
  float F = fresnel(dot(N,V), .035);
  vec3 c = b*lum + ciel(normalize(R+vec3(0.,.02,0.)), .13)*F*.6*ao*(.4+.6*att);
  float bord = smoothstep(-3.9,-3.4,p.z)*smoothstep(7.5,4.,length(p.xz));
  return c*bord;
}`;
  // trois lumières ; couleurs linéaires
  const LUMIERES = {
    lanternes: { nom: 'Lanternes', L: [-0.17, 0.97, -0.15], cle: [1.0, 0.74, 0.46], ca: [1.0, 0.60, 0.26], cb: [0.30, 0.52, 1.0], anneau: 44, fenG: [-0.07, 0.40, 0.185, 0.25], fen: [0.06, 0.12, 0.27], amb: 1, bougies: 1 },
    crepuscule: { nom: 'Crépuscule', L: [-0.24, 0.90, -0.34], cle: [1.0, 0.58, 0.36], ca: [1.0, 0.34, 0.30], cb: [0.55, 0.34, 1.0], anneau: 30, fenG: [-0.07, 0.40, 0.185, 0.25], fen: [0.42, 0.17, 0.12], amb: 1.6, bougies: 0.5 },
    lune: { nom: 'Lune', L: [0.20, 0.95, -0.22], cle: [0.62, 0.78, 1.0], ca: [0.72, 0.88, 1.0], cb: [0.20, 0.95, 0.80], anneau: 34, fenG: [-0.07, 0.40, 0.185, 0.25], fen: [0.13, 0.21, 0.36], amb: 1.2, bougies: 0.25 },
  };
  for (const k in LUMIERES) LUMIERES[k].L = norme(LUMIERES[k].L);
  const DOUX = norme([-0.40, 0.80, -0.44]);
  /* la lumière prêtée par la salle : { couleur, dir, force } (dir : vers la source), ou { lampe: { dir, couleur }, feu: { dir, couleur, force } } ;
     le reste du cabinet s'éteint. Teinte et direction sont arrondies (les cartes ne se recuisent pas à chaque vacillement) ; la force, elle,
     est rendue à part et ne coûte qu'un réglage d'exposition. */
  const arr = (x, p) => Math.round(x / p) * p;
  function lumiereSalle(q, base) {
    q = q || {}; let couleur = q.couleur, dir = q.dir, force = q.force;
    if (q.feu || q.lampe) { const f = q.feu || q.lampe, l = q.lampe || f, w = q.feu ? Math.min(0.85, 0.35 + (f.force != null ? f.force : 1) * 0.8) : 0; couleur = l.couleur.map((x, i) => x * (1 - w) + f.couleur[i] * w); dir = f.dir; force = 0.5 + (q.feu ? (f.force != null ? f.force : 1) * 0.35 : 0.2); }
    couleur = couleur || [1, 0.56, 0.24]; const m = Math.max(0.05, couleur[0], couleur[1], couleur[2]), c = couleur.map((x) => arr(x / m, 0.05)), e = norme(dir || [0, 0.55, -0.83]), d = norme([arr(e[0], 0.1), arr(e[1], 0.1), arr(e[2], 0.1)]);
    const h = Math.max(0.42, d[1]), k = Math.sqrt((1 - h * h) / Math.max(1e-4, d[0] * d[0] + d[2] * d[2]));
    return Object.assign({}, base, { nom: 'salle', L: norme([d[0] * k, h, d[2] * k]), dirD: d, cle: c, ca: c.map((x) => x * 0.9), cb: [c[0] * 0.55, c[1] * 0.62, c[2] * 1.1], fen: [0, 0, 0], bougies: 0, amb: 0.6, feu: c.map((x) => x * 2.2), force: arr(Math.min(1.6, (force != null ? force : 1) * Math.min(1.3, m)), 0.01) });
  }
  // enveloppe convexe d'un nuage de points de l'écran (pour l'emprise)
  function enveloppe(p) { p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), d = (l) => { const h = []; for (const q of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }; return d(p).concat(d(p.slice().reverse())); }
  const uniformesLumiere = (l) => ({ uL: l.L, uCle: l.cle, uCa: l.ca, uCb: l.cb, uFen: l.fen, uAnneau: l.anneau, uAmb: l.amb, uBougies: l.bougies, uEclat: 1, uBandes: l.bandes || 0, uDoux: 0, uVoute: 0, uDirD: l.dirD || DOUX, uFeu: l.feu || [0, 0, 0], uFenG: l.fenG || [-0.16, 0.36, 0.27, 0.29] });

  // charge une image embarquée dans une texture avec mipmaps ; pierre d'attente unie en attendant
  function textureImage(C, nom, gris) {
    const T = C.texture(1, 1, { donnees: new Uint8Array(gris || [96, 52, 28, 255]), repete: true });
    const src = CY.images && CY.images[nom]; if (!src) return T;
    const im = new Image(); im.onload = () => { if (C.perdu || T.mort) return; const n = C.texture(0, 0, { source: im, repete: true, mip: true, aniso: true }); C.gl.deleteTexture(T.t); T.t = n.t; T.w = n.w; T.h = n.h; T.pret = true; }; im.src = src;
    return T;
  }
  const mix = (a, b, k) => a + (b - a) * k;
  function melerLumieres(a, b, k) { const o = {}; for (const c in a) { if (c === 'nom') continue; o[c] = Array.isArray(a[c]) ? a[c].map((v, i) => mix(v, b[c][i], k)) : mix(a[c], b[c], k); } o.L = norme(o.L); return o; }

  CY.DECOR = { m4, norme, croix, pt, camera, cibleMS, GLSL_CIEL, GLSL_CARTE, FS_CARTE, carteCiel, GLSL_TABLE, LUMIERES, uniformesLumiere, textureImage, lumiereSalle, enveloppe, melerLumieres, mix };
})();
