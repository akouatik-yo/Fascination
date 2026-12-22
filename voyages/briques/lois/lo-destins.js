/* L'Aquarium des lois minuscules · les deux destins.
   Deux copies du même aquarium dans un seul contexte GL, une seule différence, les mêmes générations : l'écart s'éclaire.
   Les moteurs et matières sont ceux des autres bancs (CONTRAT.md). Un petit moteur B/S « bs-simple » et sa matière
   servent de secours quand ils manquent (pages d'essai, champ continu sans matière). Aucun dessin n'écrit dans un état. */
(function (LO) {
  'use strict';
  const N = LO.noyau;

  /* ───────────── petit outillage GL ───────────── */
  const VS = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); }`;
  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
`;
  function programme(gl, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, TETE + fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s); gl.deleteShader(s);
    }
    gl.linkProgram(p);
    const u = {};
    return { p, u: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) };
  }
  function texture(gl, l, h, fmt, filtre) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, l, h);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filtre || gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f };
  }
  const liberer = (gl, ...c) => c.forEach((x) => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } });
  function poser(gl, P, cible, l, h, textures) {
    gl.useProgram(P.p); gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cible);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST);
    if (l) gl.viewport(0, 0, l, h);
    let i = 0;
    for (const n in textures) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, textures[n]); gl.uniform1i(P.u(n), i); i++; }
  }

  /* ───────────── règles B/S(/C) ───────────── */
  function lireRegle(s) {
    let B = 0, S = 0, C = 2;
    for (const part of String(s).split('/')) {
      const k = part[0].toUpperCase();
      if (k === 'B') for (const c of part.slice(1)) B |= 1 << +c;
      if (k === 'S') for (const c of part.slice(1)) S |= 1 << +c;
      if (k === 'C') C = Math.max(2, +part.slice(1));
    }
    return { B, S, C };
  }
  const chiffres = (m) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => (m >> i) & 1);
  const VOISINS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

  /* ───────────── le moteur de secours ───────────── */
  const FS_PAS = `
uniform sampler2D uS; uniform ivec2 uN; uniform int uB, uSv, uC, uMort;
int lire(ivec2 q){
  if (uMort == 1 && (q.x < 0 || q.y < 0 || q.x >= uN.x || q.y >= uN.y)) return 0;
  return int(texelFetch(uS, (q + uN) % uN, 0).r * 255. + .5);
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  int s = lire(c), n = 0;
  for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++)
    if ((dx != 0 || dy != 0) && lire(c + ivec2(dx, dy)) == 1) n++;
  int ns;
  if (s == 0) ns = (uB >> n) & 1;
  else if (s == 1) ns = ((uSv >> n) & 1) == 1 ? 1 : (uC > 2 ? 2 : 0);
  else ns = s + 1 >= uC ? 0 : s + 1;
  o = vec4(float(ns) / 255., 0., 0., 1.);
}`;

  function creerMoteur(gl, options) {
    const o = options || {};
    const P = programme(gl, FS_PAS);
    let l = o.l || 80, h = o.h || 80, regle = o.regle || 'B3/S23', bord = o.bord || 'tore', R = lireRegle(regle);
    let A, B, gen = 0, px;
    function allouer() { liberer(gl, A, B); A = texture(gl, l, h, gl.R8); B = texture(gl, l, h, gl.R8); px = new Uint8Array(l * h * 4); }
    allouer();
    const m = {
      type: 'bs-simple', dt: 1,
      get l() { return l; }, get h() { return h; }, get generation() { return gen; },
      pas(n) {
        n = n == null ? 1 : n;
        for (let k = 0; k < n; k++) {
          poser(gl, P, B.f, l, h, { uS: A.t });
          gl.uniform2i(P.u('uN'), l, h); gl.uniform1i(P.u('uB'), R.B); gl.uniform1i(P.u('uSv'), R.S); gl.uniform1i(P.u('uC'), R.C);
          gl.uniform1i(P.u('uMort'), bord === 'mort' ? 1 : 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          const t = A; A = B; B = t; gen++;
        }
      },
      lire(x, y, w, ht) {
        x = x || 0; y = y || 0; w = w == null ? l : w; ht = ht == null ? h : ht;
        gl.bindFramebuffer(gl.FRAMEBUFFER, A.f);
        gl.readPixels(x, y, w, ht, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const v = new Uint8Array(w * ht);
        for (let i = 0; i < v.length; i++) v[i] = px[i * 4];
        return v;
      },
      ecrire(x, y, w, ht, valeurs) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, ht, gl.RED, gl.UNSIGNED_BYTE, valeurs instanceof Uint8Array ? valeurs : Uint8Array.from(valeurs));
      },
      regler(cle, v) { if (cle === 'regle') { regle = v; R = lireRegle(v); } else if (cle === 'bord') bord = v; },
      reglages() {
        return [{ cle: 'regle', nom: 'Loi', type: 'choix', valeur: regle, groupe: 'loi', options: [{ id: 'B3/S23', nom: 'Conway' }, { id: 'B36/S23', nom: 'HighLife' }, { id: 'B3/S12345', nom: 'Labyrinthe' }] }];
      },
      instantane() { return { type: 'bs-simple', l, h, generation: gen, lois: { regle, bord }, donnees: m.lire() }; },
      revenir(i) {
        if (i.l !== l || i.h !== h) { l = i.l; h = i.h; allouer(); }
        m.regler('regle', i.lois.regle); bord = i.lois.bord || 'tore'; gen = i.generation;
        m.ecrire(0, 0, l, h, i.donnees);
      },
      etat() { const i = m.instantane(); i.donnees = N.coder(i.donnees); return i; },
      restaurer(e) { m.revenir(Object.assign({}, e, { donnees: N.decoder(e.donnees) })); },
      texture() { return { tex: A.t, echelle: 255 }; },
      masse() { const v = m.lire(); let s = 0; for (let i = 0; i < v.length; i++) if (v[i] === 1) s++; return s; },
      loi() { return { type: 'bs', regle, naissance: chiffres(R.B), survie: chiffres(R.S), etats: R.C }; },
      verite(x, y) {
        const un = (a, b) => (bord === 'mort' && (a < 0 || b < 0 || a >= l || b >= h) ? 0 : m.lire((a + l) % l, (b + h) % h, 1, 1)[0]);
        const s = un(x, y), voisins = VOISINS.map(([dx, dy]) => un(x + dx, y + dy));
        const compte = voisins.filter((v) => v === 1).length;
        const prochain = s === 0 ? (R.B >> compte) & 1 : s === 1 ? ((R.S >> compte) & 1 ? 1 : R.C > 2 ? 2 : 0) : s + 1 >= R.C ? 0 : s + 1;
        return { x, y, generation: gen, valeur: s, voisins, compte, prochain };
      },
      detruire() { liberer(gl, A, B); gl.deleteProgram(P.p); }
    };
    return m;
  }
  LO.moteurs['bs-simple'] = { type: 'bs-simple', creer: creerMoteur };

  /* ───────────── la matière de secours : phosphorescence dans l'eau noire ───────────── */
  const COMMUN = `
uniform float uEch, uDiscret;
vec2 etat(sampler2D s, ivec2 c){   // x : quantité vivante 0..1 ; y : réfractaire 0..1
  float v = texelFetch(s, c, 0).r * uEch;
  if (uDiscret > .5){ int k = int(v + .5); return vec2(k == 1 ? 1. : 0., k >= 2 ? 1. / float(k - 1) : 0.); }
  return vec2(clamp(v, 0., 1.), 0.);
}`;
  const FS_LUEUR = COMMUN + `
uniform sampler2D uS, uP; uniform float uK, uAge;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 e = etat(uS, c); vec4 p = texelFetch(uP, c, 0);
  float lueur = max(e.x, floor(p.r * uK * 255.) / 255.);
  float age = e.x > .5 ? min(p.g + uAge, 1.) : p.g * uK;
  o = vec4(lueur, age, e.x, e.y);
}`;
  const FS_FLOU = `
uniform sampler2D uS; uniform vec2 uD;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), n = textureSize(uS, 0), d = ivec2(uD);
  vec4 s = texelFetch(uS, c, 0) * .227;
  float w[4] = float[](.195, .122, .054, .016);
  for (int i = 1; i <= 4; i++) s += (texelFetch(uS, (c + d * i + n * 4) % n, 0) + texelFetch(uS, (c - d * i + n * 4) % n, 0)) * w[i - 1];
  o = s;
}`;
  const VUE = `
uniform vec4 uVue; uniform vec2 uCentre, uN; uniform float uZoom;
vec2 monde(){ vec2 p = gl_FragCoord.xy - uVue.xy; p.y = uVue.w - p.y; return uCentre + (p - uVue.zw * .5) / uZoom; }`;
  const FS_EAU = COMMUN + VUE + `
uniform sampler2D uS, uL, uF; uniform float uT;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
void main(){
  vec2 w = monde();
  vec2 p = gl_FragCoord.xy - uVue.xy;
  ivec2 c = ivec2(mod(floor(w), uN));
  vec2 f = fract(w) - .5;
  float px = 1. / uZoom, d = length(f);
  vec2 uv = w / uN;
  vec4 loin = texture(uF, uv), ici = texelFetch(uL, c, 0);
  /* l'eau : fond profond, deux houles lentes et un peu de plancton (décor seul) */
  float houle = bruit(p * .006 + vec2(uT * .021, -uT * .013)) * .6 + bruit(p * .017 - vec2(uT * .017, uT * .024)) * .4;
  vec3 col = mix(vec3(.004, .010, .022), vec3(.010, .034, .054), houle * houle);
  vec2 g = p / 29. + vec2(sin(uT * .05), uT * .04);
  vec2 gi = floor(g), gf = fract(g) - .5 - (vec2(h21(gi), h21(gi + 7.)) - .5) * .7;
  col += vec3(.08, .16, .18) * step(.9, h21(gi + 3.)) * exp(-dot(gf, gf) * 190.) * (.6 + .4 * sin(uT + 40. * h21(gi)));
  /* lumière portée par les colonies : de près comme de loin */
  col += vec3(.012, .14, .17) * loin.r * .9 + vec3(.05, .32, .36) * loin.b * 1.1;
  /* la trace d'une cellule partie : une braise bleue, nettement distincte d'une vivante */
  float trace = ici.r * (1. - ici.b);
  col += vec3(.04, .20, .36) * trace * (1. - smoothstep(.10, .42, d));
  vec2 e = etat(uS, c);
  float jeune = 1. - smoothstep(0., .02, ici.g), vieux = smoothstep(.03, .3, ici.g);
  vec3 teinte = mix(mix(vec3(.28, .88, .80), vec3(.80, 1., .92), jeune), vec3(.38, .54, .98), vieux);
  if (uDiscret < .5){
    /* champ continu : interpolé, gelée lumineuse */
    vec2 q = w - .5; vec2 t = fract(q); ivec2 b = ivec2(floor(q)), n = ivec2(uN);
    float v00 = etat(uS, (b % n + n) % n).x, v10 = etat(uS, ((b + ivec2(1, 0)) % n + n) % n).x;
    float v01 = etat(uS, ((b + ivec2(0, 1)) % n + n) % n).x, v11 = etat(uS, ((b + 1) % n + n) % n).x;
    float v = mix(mix(v00, v10, t.x), mix(v01, v11, t.x), t.y);
    col = mix(col, mix(vec3(.02, .30, .42), vec3(.82, 1., .93), v), smoothstep(0., .75, v));
  } else {
    float r = .44;
    float corps = e.x * (1. - smoothstep(r - px * .8, r + px * .8, d));
    float bombe = sqrt(max(0., 1. - d * d / (r * r)));
    vec3 gel = teinte * (.56 + .3 * (1. - bombe) + .3 * smoothstep(-.1, .36, f.y + f.x * .5));
    gel += vec3(.9, 1., 1.) * exp(-dot(f + vec2(.13, .15), f + vec2(.13, .15)) * 75.) * .7;
    float fin = smoothstep(3., 8., uZoom);
    col = mix(col, mix(teinte * .9, gel, fin), mix(e.x * .92, corps, fin));
    col += teinte * e.x * exp(-d * d * 5.) * .12;
    col = mix(col, vec3(.85, .45, .22) * (.3 + .7 * e.y) * (.6 + .4 * bombe), e.y > 0. ? (1. - smoothstep(r * .8 - px, r * .8 + px, d)) * .9 : 0.);
  }
  o = vec4(col, 1.);
}`;

  function creerMatiere(gl) {
    const P = { l: programme(gl, FS_LUEUR), f: programme(gl, FS_FLOU), e: programme(gl, FS_EAU) };
    let L1, L2, F1, F2, l = 0, h = 0, gen = null, sale = true;
    function allouer(w, ht) {
      liberer(gl, L1, L2, F1, F2); l = w; h = ht;
      L1 = texture(gl, l, h, gl.RGBA8); L2 = texture(gl, l, h, gl.RGBA8);
      F1 = texture(gl, l, h, gl.RGBA8); F2 = texture(gl, l, h, gl.RGBA8, gl.LINEAR); gen = null;
    }
    function communs(p, m, t) { gl.uniform1f(p.u('uEch'), t.echelle); gl.uniform1f(p.u('uDiscret'), m.type === 'lenia' ? 0 : 1); }
    function suivre(m) {
      if (m.l !== l || m.h !== h) allouer(m.l, m.h);
      if (gen === m.generation && !sale) return;
      const saut = gen == null || m.generation < gen ? 99 : Math.min(99, m.generation - gen);
      const tex = m.texture();
      poser(gl, P.l, L2.f, l, h, { uS: tex.tex, uP: L1.t });
      communs(P.l, m, tex);
      gl.uniform1f(P.l.u('uK'), saut >= 99 ? 0 : Math.pow(0.7, saut)); gl.uniform1f(P.l.u('uAge'), saut ? Math.min(saut, 99) / 255 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const x = L1; L1 = L2; L2 = x;
      poser(gl, P.f, F1.f, l, h, { uS: L1.t }); gl.uniform2f(P.f.u('uD'), 1, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      poser(gl, P.f, F2.f, l, h, { uS: F1.t }); gl.uniform2f(P.f.u('uD'), 0, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gen = m.generation; sale = false;
    }
    return {
      salir() { sale = true; },
      oublier() { gen = null; },
      dessiner(m, o) {
        suivre(m);
        const tex = m.texture(), v = o.vue;
        poser(gl, P.e, o.cible || null, 0, 0, { uS: tex.tex, uL: L1.t, uF: F2.t });
        gl.viewport(v[0], v[1], v[2], v[3]);
        communs(P.e, m, tex);
        gl.uniform4f(P.e.u('uVue'), v[0], v[1], v[2], v[3]); gl.uniform2f(P.e.u('uCentre'), o.centre[0], o.centre[1]);
        gl.uniform1f(P.e.u('uZoom'), o.zoom); gl.uniform2f(P.e.u('uN'), l, h); gl.uniform1f(P.e.u('uT'), o.t || 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      detruire() { liberer(gl, L1, L2, F1, F2); for (const k in P) gl.deleteProgram(P[k].p); }
    };
  }
  LO.matieres['bs-simple'] = { styles: [{ id: 'eau', nom: 'Phosphorescence' }], creer: creerMatiere };

  /* ───────────── l'écart ─────────────
     Une texture par case : r = en plus dans la copie, g = en plus dans l'original, b = trace récente de la différence,
     a = tout ce que la différence a touché (elle s'efface lentement). Deux flous en tirent la lueur chaude qui se propage.
     Règles discrètes : calcul sur la carte graphique. Lenia : calcul d'après les instantanés, TOUS les canaux. */
  const FS_ECART = `
uniform sampler2D uA, uB, uP; uniform float uEch, uK, uK2;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  int ka = int(texelFetch(uA, c, 0).r * uEch + .5), kb = int(texelFetch(uB, c, 0).r * uEch + .5);
  vec4 p = texelFetch(uP, c, 0);
  float diff = ka != kb ? 1. : 0.;
  o = vec4(diff * (kb != 0 ? 1. : 0.), diff * (kb == 0 ? 1. : 0.), max(diff, floor(p.b * uK * 255.) / 255.), max(diff, floor(p.a * uK2 * 255.) / 255.));
}`;
  const FS_ECART_VUE = VUE + `
uniform sampler2D uE, uF, uG; uniform float uDiscret, uChange, uAge; uniform vec2 uOrig;
void main(){
  vec2 w = monde();
  ivec2 c = ivec2(mod(floor(w), uN));
  vec2 f = fract(w) - .5;
  float d = length(f), px = 1. / uZoom;
  vec4 e = texelFetch(uE, c, 0), pres = texture(uF, w / uN), loin = texture(uG, w / uN);
  /* là où la différence est passée, la copie chauffe ; ailleurs elle reste dans l'ombre */
  float chaud = 1. - exp(-loin.a * 7. - pres.a * 2.2);
  float ombre = uChange * .34 * (1. - chaud);
  float force = uDiscret > .5 ? 1. : .5;
  vec3 col = mix(vec3(.55, .13, .01), vec3(1., .60, .14), chaud) * chaud * .46 * force;
  float alpha = max(ombre, chaud * .16 * force);
  /* au départ : un foyer sur la cellule changée, et une onde qui l'annonce */
  if (uAge < 7.){
    vec2 v = w - uOrig; v -= uN * floor(v / uN + .5);
    float r = length(v) * uZoom / max(1., uVue.z / 390.);
    float foyer = exp(-r * r / 900.) * (1. - smoothstep(3., 7., uAge)) * (.62 + .2 * sin(uAge * 7.));
    float onde = exp(-pow((r - uAge * 150.) / (7. + uAge * 9.), 2.)) * exp(-uAge * 1.25);
    col += vec3(1., .58, .16) * (foyer + onde * .85);
    alpha = max(alpha, foyer * .4 + onde * .2);
  }
  float r = .47, bombe = sqrt(max(0., 1. - d * d / (r * r)));
  if (uDiscret < .5){
    /* champ continu : ambre là où la copie a plus de matière, corail là où elle en a moins */
    vec2 q = w - .5, t = fract(q); ivec2 b = ivec2(floor(q)), n = ivec2(uN);
    vec2 a00 = texelFetch(uE, (b % n + n) % n, 0).rg, a10 = texelFetch(uE, ((b + ivec2(1, 0)) % n + n) % n, 0).rg;
    vec2 a01 = texelFetch(uE, ((b + ivec2(0, 1)) % n + n) % n, 0).rg, a11 = texelFetch(uE, ((b + 1) % n + n) % n, 0).rg;
    vec2 m = mix(mix(a00, a10, t.x), mix(a01, a11, t.x), t.y);
    float k = smoothstep(.06, .9, max(m.r, m.g)) * .56;
    vec3 teinte = mix(vec3(1., .36, .46), vec3(1., .74, .24), m.r / max(1e-4, m.r + m.g));
    o = vec4(col * (1. - k) + teinte * k, alpha + k * (1. - alpha));
    return;
  }
  float trace = e.b * (1. - max(e.r, e.g));
  col += vec3(.62, .28, .05) * trace * (1. - smoothstep(.05, .42, d)) * .8;
  if (e.r > 0.){
    float k = e.r * mix(.94, 1. - smoothstep(r - px, r + px, d), smoothstep(3., 8., uZoom));
    vec3 ambre = vec3(1., .72, .24) * (.76 + .24 * (1. - bombe)) + exp(-dot(f + .14, f + .14) * 70.) * .55;
    col = mix(col, ambre, k); alpha = mix(alpha, 1., k);
  }
  if (e.g > 0.){
    float anneau = (1. - smoothstep(.09, .09 + px * 1.5, abs(d - .34))) * e.g;
    col = mix(col, vec3(1., .42, .56), anneau); alpha = mix(alpha, 1., anneau);
  }
  o = vec4(col, alpha);
}`;
  /* sur les grandes grilles, l'écart se compte sur la carte graphique : sommes par blocs de 4 × 4 jusqu'à 64 cases au plus */
  const FS_SOMME = `
uniform sampler2D uS; uniform float uPremier;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy) * 4, n = textureSize(uS, 0);
  float s = 0.;
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++){
    ivec2 q = c + ivec2(x, y);
    if (q.x >= n.x || q.y >= n.y) continue;
    vec4 v = texelFetch(uS, q, 0);
    s += uPremier > .5 ? step(.5, max(v.r, v.g)) : v.r;
  }
  o = vec4(s, 0., 0., 1.);
}`;
  function creerEcart(gl) {
    const P = { c: programme(gl, FS_ECART), f: programme(gl, FS_FLOU), v: programme(gl, FS_ECART_VUE) };
    let E, E2, F1, F2, F3, F4, l = 0, h = 0, gen = null, ver = null, discret = 1;
    let trace = null, chaud = null, octets = null, mesure = { n: 0, part: 0, boite: null, centre: null }, quand = 0;
    function allouer(w, ht) {
      liberer(gl, E, E2, F1, F2, F3, F4); l = w; h = ht;
      E = texture(gl, l, h, gl.RGBA8); E2 = texture(gl, l, h, gl.RGBA8); F1 = texture(gl, l, h, gl.RGBA8);
      F2 = texture(gl, l, h, gl.RGBA8, gl.LINEAR); F3 = texture(gl, l, h, gl.RGBA8); F4 = texture(gl, l, h, gl.RGBA8, gl.LINEAR);
      gen = null; trace = null;
    }
    /* Lenia : la différence de chaque canal, et au passage les mesures (écart, centre de la matière de l'original) */
    function continu(a, b, saut) {
      const da = a.instantane().donnees, db = b.instantane().donnees, n = l * h, nc = Math.round(da.length / n);
      if (!trace) { trace = new Float32Array(n); chaud = new Float32Array(n); octets = new Uint8Array(n * 4); }
      const k = saut >= 99 ? 0 : Math.pow(0.95, saut), k2 = saut >= 99 ? 0 : Math.pow(0.988, saut);
      let sd = 0, sm = 0, nb = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, cx = 0, sx = 0, cy = 0, sy = 0, m = 0;
      const tx = 2 * Math.PI / l, ty = 2 * Math.PI / h, cosX = Float32Array.from({ length: l }, (_, i) => Math.cos(i * tx)), sinX = Float32Array.from({ length: l }, (_, i) => Math.sin(i * tx));
      for (let y = 0, i = 0; y < h; y++) {
        const cyy = Math.cos(y * ty), syy = Math.sin(y * ty);
        for (let x = 0; x < l; x++, i++) {
          let plus = 0, moins = 0, va = 0;
          for (let c = 0, j = i; c < nc; c++, j += n) {
            const u = da[j], v = db[j];
            if (v > u) plus += v - u; else moins += u - v;
            sd += Math.abs(v - u); sm += u > v ? u : v; va += u;
          }
          if (va > 0.02) { cx += va * cosX[x]; sx += va * sinX[x]; cy += va * cyy; sy += va * syy; m += va; }
          const diff = Math.min(1, Math.max(plus, moins) * 3);
          if (diff > 0.15) { nb++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          trace[i] = Math.max(diff, trace[i] * k); chaud[i] = Math.max(diff, chaud[i] * k2);
          octets[i * 4] = Math.min(255, plus * 765); octets[i * 4 + 1] = Math.min(255, moins * 765); octets[i * 4 + 2] = trace[i] * 255; octets[i * 4 + 3] = chaud[i] * 255;
        }
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, l, h, gl.RGBA, gl.UNSIGNED_BYTE, octets);
      const mod = (v, q) => ((v % q) + q) % q;
      mesure = { n: nb, part: sm > 0 ? sd / sm : 0, boite: nb ? [x1 - x0 + 1, y1 - y0 + 1] : null, centre: m > 1 ? [mod(Math.atan2(sx, cx) / tx, l), mod(Math.atan2(sy, cy) / ty, h)] : null };
    }
    function flouter(src, a, b, pas) {
      poser(gl, P.f, a.f, l, h, { uS: src.t }); gl.uniform2f(P.f.u('uD'), pas, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      poser(gl, P.f, b.f, l, h, { uS: a.t }); gl.uniform2f(P.f.u('uD'), 0, pas); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    let somme = null, etages = [];
    function preparerSomme() {
      if (!somme) somme = programme(gl, FS_SOMME);
      etages.forEach((e) => liberer(gl, e.c)); etages = [];
      let w = l, ht = h, bloc = 1;
      do { w = Math.ceil(w / 4); ht = Math.ceil(ht / 4); bloc *= 4; etages.push({ c: texture(gl, w, ht, gl.RGBA32F), w, h: ht, bloc }); } while (Math.max(w, ht) > 64);
    }
    return {
      get mesure() { return mesure; },
      /* grandes grilles discrètes → { n, boite } (la boîte à la précision d'un bloc) */
      compter() {
        if (!etages.length || etages[0].w !== Math.ceil(l / 4) || etages[0].h !== Math.ceil(h / 4)) preparerSomme();
        let src = E.t;
        etages.forEach((e, i) => { poser(gl, somme, e.c.f, e.w, e.h, { uS: src }); gl.uniform1f(somme.u('uPremier'), i ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); src = e.c.t; });
        const d = etages[etages.length - 1], px = new Float32Array(d.w * d.h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, d.c.f); gl.readPixels(0, 0, d.w, d.h, gl.RGBA, gl.FLOAT, px);
        let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let i = 0; i < d.w * d.h; i++) {
          const v = px[i * 4];
          if (!v) continue;
          n += v; const x = i % d.w, y = (i / d.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        return { n: Math.round(n), boite: n ? [(x1 - x0 + 1) * d.bloc, (y1 - y0 + 1) * d.bloc] : null };
      },
      suivre(a, b, version, force) {
        if (a.l !== l || a.h !== h) allouer(a.l, a.h);
        if (a.generation === gen && version === ver) return;
        /* Lenia : l'écart se lit dans les instantanés (lecture de la carte graphique) ; on la mesure à rythme borné */
        if (a.type === 'lenia' && !force && version === ver && performance.now() - quand < (l * h * (a.canaux || 1) > 2e5 ? 450 : 90)) return;
        quand = performance.now();
        const saut = gen == null || version !== ver || a.generation < gen ? 99 : a.generation - gen;
        discret = a.type === 'lenia' ? 0 : 1;
        if (discret) {
          const ta = a.texture(), tb = b.texture();
          poser(gl, P.c, E2.f, l, h, { uA: ta.tex, uB: tb.tex, uP: E.t });
          gl.uniform1f(P.c.u('uEch'), ta.echelle);
          gl.uniform1f(P.c.u('uK'), saut >= 99 ? 0 : Math.pow(0.82, saut)); gl.uniform1f(P.c.u('uK2'), saut >= 99 ? 0 : Math.pow(0.976, saut));
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          const x = E; E = E2; E2 = x;
        } else continu(a, b, saut);
        flouter(E, F1, F2, 1); flouter(F2, F3, F4, 4);
        gen = a.generation; ver = version;
      },
      dessiner(o, foyer) {
        const v = o.vue;
        poser(gl, P.v, null, 0, 0, { uE: E.t, uF: F2.t, uG: F4.t });
        gl.viewport(v[0], v[1], v[2], v[3]);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform4f(P.v.u('uVue'), v[0], v[1], v[2], v[3]); gl.uniform2f(P.v.u('uCentre'), o.centre[0], o.centre[1]);
        gl.uniform1f(P.v.u('uZoom'), o.zoom); gl.uniform2f(P.v.u('uN'), l, h); gl.uniform1f(P.v.u('uDiscret'), discret);
        gl.uniform1f(P.v.u('uChange'), foyer.change); gl.uniform1f(P.v.u('uAge'), foyer.age); gl.uniform2f(P.v.u('uOrig'), foyer.x, foyer.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
      },
      detruire() { liberer(gl, E, E2, F1, F2, F3, F4); etages.forEach((e) => liberer(gl, e.c)); if (somme) gl.deleteProgram(somme.p); for (const k in P) gl.deleteProgram(P[k].p); }
    };
  }

  /* ───────────── les trois bifurcations préparées (calculées, reproductibles) ───────────── */
  const RLE = {
    bloc: '2o$2o!', ruche: 'b2o$o2bo$b2o!', miche: 'b2o$o2bo$bobo$2bo!', barque: '2o$obo$bo!', cligno: '3o!', crapaud: 'b3o$3o!',
    phare: '2o$2o$2b2o$2b2o!', penta: '2bo4bo2b$2ob4ob2o$2bo4bo!',
    pulsar: '2b3o3b3o2b2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b2$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!'
  };
  function poserRLE(v, l, h, rle, x0, y0) {
    let x = 0, y = 0, n = '';
    for (const ch of rle) {
      if (ch >= '0' && ch <= '9') { n += ch; continue; }
      const k = n ? +n : 1; n = '';
      if (ch === 'b') x += k;
      else if (ch === 'o') for (let i = 0; i < k; i++, x++) v[((y0 + y + h) % h) * l + ((x0 + x + l) % l)] = 1;
      else if (ch === '$') { y += k; x = 0; } else if (ch === '!') break;
    }
  }
  const L = 80, LC = 128;   // côté des grilles : jeu de la vie, Lenia
  const champ = {
    soupe: () => {
      const v = new Uint8Array(L * L), alea = N.alea(7), cote = 34, x0 = (L - cote) >> 1;
      for (let y = 0; y < cote; y++) for (let x = 0; x < cote; x++) v[(x0 + y) * L + x0 + x] = alea() < 0.34 ? 1 : 0;
      return v;
    },
    jardin: () => {
      const v = new Uint8Array(L * L);
      const p = (n, x, y) => poserRLE(v, L, L, RLE[n], x, y);
      p('pulsar', 33, 15); p('penta', 35, 58); p('cligno', 14, 12); p('cligno', 63, 66); p('crapaud', 62, 14); p('crapaud', 13, 64);
      p('phare', 12, 38); p('phare', 64, 40); p('bloc', 26, 40); p('bloc', 52, 36); p('ruche', 37, 38); p('miche', 44, 46);
      p('barque', 27, 50); p('bloc', 24, 26); p('ruche', 53, 25); p('bloc', 8, 52); p('ruche', 66, 54);
      return v;
    }
  };
  /* g0 : génération où la copie change ; valeurs trouvées par essais, revérifiées par banc.mjs */
  const DEPARTS = [
    { id: 'papillon', nom: 'Une seule cellule', phrase: 'Une bille en moins : les deux mondes ne se ressemblent bientôt plus.', champ: 'soupe', g0: 24, cellule: [41, 34] },
    { id: 'guerit', nom: 'L’écart s’éteint', phrase: 'Une bille en trop : la différence grandit un instant, puis meurt.', champ: 'soupe', g0: 24, cellule: [33, 50] },
    { id: 'raie', nom: 'Un cheveu de loi', phrase: 'La raie de Lenia : sa loi change de 4 %, et la copie ne sait plus s’arrêter.', espece: 'raie', R: 13, chauffe: 140, attendre: 14, cle: 'mu', facteur: 0.96 }
  ];
  const possible = (d) => !d.espece || !!(LO.moteurs.lenia && LO.especes);
  LO.destins = { DEPARTS, champ, L, poserRLE, lireRegle };
  const NOMS_LOI = { mu: 'la « foule idéale »', sigma: 'la tolérance', R: 'la portée du regard', dt: 'le pas de temps' };

  /* ───────────── le banc ───────────── */
  const ICONE = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: 2.2e6 });
    const canvas = toile.canvas, gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL 2 manquant');
    gl.getExtension('EXT_color_buffer_float');
    const voile = N.el('div', 'lo-destins-voile');
    voile.innerHTML = '<i class="lo-membrane"></i><div class="lo-cuve-nom"><b>L’original</b></div><div class="lo-cuve-nom copie"><b>La copie</b> <span></span></div>' +
      '<div class="lo-ecart nul"><b>Identiques</b><canvas width="148" height="44" aria-hidden="true"></canvas></div><div class="lo-invite"></div><i class="lo-cible" hidden></i><i class="lo-cible" hidden></i>';
    hote.appendChild(voile);
    const [nomA, nomB] = voile.querySelectorAll('.lo-cuve-nom');
    const pastille = voile.querySelector('.lo-ecart'), verdict = pastille.querySelector('b'), trace = pastille.querySelector('canvas');
    const invite = voile.querySelector('.lo-invite'), cibles = voile.querySelectorAll('.lo-cible'), membrane = voile.querySelector('.lo-membrane');

    let type = 'bs-simple', A, B, MA, MB, E, style = null;
    let W = 2, H = 2, k = 1, cssL = 1, cssH = 1;
    const cam = { cx: L / 2, cy: L / 2, zoom: 1, libre: false, voulu: 0, centre: null };
    let actif = true, pause = false, vitesse = 8, vue = 'cote', accu = 0, attente = 0, elan = 1;
    let version = 0, changement = null, changeA = -1e9, depart = null, arme = null, sonde = 'a';
    let ecart = 0, part = 0, boite = null, courbe = [], compteCle = '', compteT = 0, aDiverge = false, inviteT = 0;
    let secours = null, secoursT = 0, perdu = false, vueAvant = null, souscouvercle = false, loiT = 0;
    let nait = 1, naitDe = 0, source = null;   // le dédoublement : 0 = un seul aquarium, 1 = deux

    const typeAutomate = () => (LO.moteurs.automate ? 'automate' : 'bs-simple');
    function monter(t, l, h) {
      demonter(); type = LO.moteurs[t] ? t : typeAutomate();
      const M = LO.moteurs[type], o = { l: l || L, h: h || L };
      A = M.creer(gl, o); B = M.creer(gl, o);
      /* la matière du banc d'origine ; à défaut (ou si elle ne s'ouvre pas), celle de secours */
      const matiere = () => {
        try { if (LO.matieres[type]) return LO.matieres[type].creer(gl); } catch (e) { console.warn(e); }
        return LO.matieres['bs-simple'].creer(gl);
      };
      MA = matiere(); MB = matiere(); E = creerEcart(gl);
    }
    function demonter() { [A, B, MA, MB, E].forEach((x) => { try { x && x.detruire(); } catch (e) { console.warn(e); } }); A = B = MA = MB = E = null; }
    function salir() { version++; for (const x of [MA, MB]) x.salir && x.salir(); compteCle = ''; }

    /* le moteur composé : les deux cuves avancent ensemble ; l'historique et la coquille ne voient que lui */
    const moteur = {
      get type() { return type; }, get l() { return A.l; }, get h() { return A.h; }, get generation() { return A.generation; }, get dt() { return A.dt; }, get canaux() { return A.canaux || 1; },
      pas(n) {
        for (let i = 0; i < (n == null ? 1 : n); i++) {
          if (arme && A.generation === arme.g0) appliquerArme();
          A.pas(1); B.pas(1);
        }
      },
      instantane() {
        const a = A.instantane(), b = B.instantane();
        return { type, generation: a.generation, a, b, donnees: a.donnees, plus: b.donnees, meta: JSON.stringify({ changement, arme }) };
      },
      revenir(i) {
        A.revenir(i.a); B.revenir(i.b);
        const m = JSON.parse(i.meta); changement = m.changement; arme = m.arme; changeA = -1e9;
        attente = 0; courbe = courbe.filter((c) => c[0] <= i.generation); if (!changement || i.generation <= changement.g) aDiverge = false;
        MA.oublier && MA.oublier(); MB.oublier && MB.oublier(); salir(); etiquettes(); compter(true);
      },
      lire(x, y, w, h, c) { return (sonde === 'b' ? B : A).lire(x, y, w, h, c); },
      verite(x, y) { const v = (sonde === 'b' ? B : A).verite(x, y); v.cuve = sonde === 'b' ? 'la copie' : 'l’original'; return v; },
      loi() { const x = (sonde === 'b' ? B : A).loi(); x.cuve = sonde === 'b' ? 'de la copie' : 'de l’original'; return x; },
      masse() { return A.masse(); },
      etat() { return { type: 'destins', a: A.etat(), b: B.etat(), changement }; }
    };

    /* la phrase d'une autre loi, tirée de la loi elle-même */
    function direLoi() {
      const l = B.loi(), liste = (v) => (v.length ? v.join(' ou ') : 'aucun nombre');
      if (l.type === 'bs') return 'Dans la copie : naît avec ' + liste(l.naissance) + ', reste avec ' + liste(l.survie) + '.';
      const c = changement.cle, avant = A.loi()[c], apres = l[c], d = c === 'R' ? 0 : c === 'sigma' ? 4 : 3;
      if (avant == null || apres == null) return 'Dans la copie, un seul réglage de la loi a changé.';
      return 'Dans la copie, ' + (NOMS_LOI[c] || 'un réglage') + ' passe de ' + avant.toFixed(d).replace('.', ',') + ' à ' + apres.toFixed(d).replace('.', ',') + '.';
    }
    function etiquettes() {
      const c = changement, goutte = type === 'lenia';
      nomB.querySelector('span').textContent = !c ? '· pareille' : c.genre === 'loi' ? '· autre loi' : goutte ? (c.genre === 'moins' ? '· une goutte de moins' : '· une goutte de plus') : (c.genre === 'moins' ? '· une cellule de moins' : '· une cellule de plus');
      invite.textContent = !c ? (arme ? 'Deux mondes identiques.' : goutte ? 'Touche la créature : seule la copie changera.' : 'Touche une cellule : seule la copie changera.') :
        c.genre === 'loi' ? direLoi() :
          goutte ? (c.genre === 'moins' ? 'La copie a perdu une petite goutte de matière.' : 'La copie a reçu une petite goutte de matière.') :
            c.genre === 'moins' ? 'La copie a perdu une seule cellule.' : 'La copie a gagné une seule cellule.';
      invite.style.opacity = 1; inviteT = performance.now();
    }

    /* la seule différence : la copie repart de l'original, puis on change une chose */
    function neuf() { B.revenir(A.instantane()); changement = null; arme = null; courbe = []; aDiverge = false; attente = 0; }
    function jumeler() { neuf(); salir(); etiquettes(); }
    function decision(c) { changement = c; changeA = performance.now(); salir(); etiquettes(); }
    function changerCellule(x, y) {
      neuf();
      let n;
      if (type === 'lenia') {
        /* une seule retouche : une petite goutte de matière en plus, ou en moins là où il y en avait */
        const l = B.l, h = B.h, r = Math.max(3, Math.round((B.loi().R || 13) * 0.35)), nc = B.canaux || 1;
        let la = 0, fort = -1;
        for (let c = 0; c < nc; c++) { const v = B.lire(x, y, 1, 1, c)[0]; if (v > fort) { fort = v; la = c; } }
        n = fort > 0.25 ? 0 : 1;
        const v = B.lire(0, 0, l, h, la);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) v[mod(y + dy, h) * l + mod(x + dx, l)] = n ? 0.85 : 0;
        B.ecrire(0, 0, l, h, v, la);
      } else {
        n = B.lire(x, y, 1, 1)[0] === 1 ? 0 : 1;
        B.ecrire(x, y, 1, 1, new Uint8Array([n]));
      }
      attente = 1.6; elan = 0;
      decision({ genre: n ? 'plus' : 'moins', x, y, g: A.generation });
    }
    function changerLoi(cle, v) {
      neuf(); B.regler(cle, v);
      const autre = B.loi(), une = A.loi();
      const memes = autre.regle === une.regle && autre.mu === une.mu && autre.sigma === une.sigma && autre.R === une.R && autre.dt === une.dt;
      const c = E.mesure.centre;
      decision(memes ? null : { genre: 'loi', cle, v, g: A.generation, x: type === 'lenia' && c ? Math.round(c[0]) : null, y: c ? Math.round(c[1]) : null });
    }
    function appliquerArme() {
      const d = arme; arme = null;
      if (d.cellule) changerCellule(d.cellule[0], d.cellule[1]);
      else { changerLoi(d.cle, d.v); attente = 1.6; }
      compter(true); ctx.emettre('action'); ctx.son.jouer('decision', { force: 0.7 });
    }

    function charger(d) {
      depart = d.id; style = null;
      if (d.espece) {
        monter('lenia', LC, LC);
        A.changer(Object.assign(LO.especes.loi(d.espece), { R: d.R })); A.vider();
        LO.especes.poser(A, d.espece, LC / 2, LC / 2, { cap: -2.05 });
        A.pas(d.chauffe);
        jumeler();
        arme = { g0: A.generation + d.attendre, cle: d.cle, v: A.loi()[d.cle] * d.facteur };
      } else {
        monter(typeAutomate());
        A.regler('regle', 'B3/S23'); A.ecrire(0, 0, L, L, champ[d.champ]());
        /* on montre d'abord deux mondes identiques, puis la copie change à la génération g0 */
        A.pas(Math.max(0, d.g0 - 20)); jumeler();
        arme = { g0: d.g0, cellule: d.cellule };
      }
      salir(); etiquettes();
      cam.libre = false; cam.voulu = 0; cam.centre = null; cadrer(); pause = false; accu = 0; elan = 1; attente = 0;
      nait = 0; naitDe = 0; source = null; changeA = -1e9; compter(true);
      ctx.emettre('neuf'); ctx.emettre('reglages');
    }

    /* ── cadrage : deux fenêtres, la même caméra ; à la naissance, elles sortent d'une seule ── */
    const plein = () => { const { haut, bas } = ctx.marges(); return { x: 0, y: 0, l: cssL, h: cssH, mx: cssL / 2, my: haut + (cssH - haut - bas) / 2 }; };
    function finales() {
      const { haut, bas } = ctx.marges();
      if (vue === 'superpose') return [plein()];
      if (cssL > cssH * 1.05) {
        const m = Math.round(cssL / 2), my = haut + (cssH - haut - bas) / 2;
        return [{ x: 0, y: 0, l: m - 1, h: cssH, mx: m / 2, my }, { x: m + 1, y: 0, l: cssL - m - 1, h: cssH, mx: m + (cssL - m) / 2, my }];
      }
      const m = Math.round(haut + (cssH - haut - bas) / 2);
      return [{ x: 0, y: 0, l: cssL, h: m - 1, mx: cssL / 2, my: (haut + m) / 2 }, { x: 0, y: m + 1, l: cssL, h: cssH - m - 1, mx: cssL / 2, my: (m + cssH - bas) / 2 }];
    }
    const doux = (t) => t * t * (3 - 2 * t);
    function zones() {
      const f = finales();
      if (nait >= 1 || f.length < 2) return f;
      const p = doux(nait), u = source ? { mx: cssL / 2, my: cssH / 2 } : plein();
      return f.map((q) => Object.assign({}, q, { mx: u.mx + (q.mx - u.mx) * p, my: u.my + (q.my - u.my) * p }));
    }
    function cadrer() {
      if (!A || cam.libre) return;
      const z = finales(), couvre = Math.max(...z.map((q) => Math.max(q.l / A.l, q.h / A.h)));
      /* assez grand pour que le tore ne se répète pas ; un être de Lenia occupe une bonne part de la fenêtre */
      const R = type === 'lenia' ? A.loi().R || 13 : 0;
      cam.zoom = cam.voulu ? borne(cam.voulu, couvre, 40) : type === 'lenia' ? Math.max(couvre, Math.min(...z.map((q) => Math.min(q.l, q.h))) / (R * 7)) : Math.max(4, couvre);
      cam.cx = cam.centre ? cam.centre[0] : A.l / 2; cam.cy = cam.centre ? cam.centre[1] : A.h / 2;
    }
    const mod = (a, n) => ((a % n) + n) % n;
    const tore = (a, b, n) => mod(a - b + n / 2, n) - n / 2;
    /* la caméra montrée : pendant la naissance, elle part du cadrage d'origine */
    function vueCam() {
      if (nait >= 1) return cam;
      const p = doux(nait), s = source || { cx: cam.cx, cy: cam.cy, zoom: Math.max(cssL / A.l, cssH / A.h, cam.zoom) };
      return { cx: s.cx + tore(cam.cx, s.cx, A.l) * p, cy: s.cy + tore(cam.cy, s.cy, A.h) * p, zoom: s.zoom * Math.pow(cam.zoom / s.zoom, p) };
    }
    function zoneDe(px, py) { const z = zones(); const i = Math.max(0, z.findIndex((q) => px >= q.x && px < q.x + q.l && py >= q.y && py < q.y + q.h)); return { i, q: z[i] }; }
    function sonder(px, py) {
      const { i, q } = zoneDe(px, py);
      sonde = i === 1 || souscouvercle ? 'b' : 'a';
      return { x: mod(Math.floor(cam.cx + (px - q.mx) / cam.zoom), A.l), y: mod(Math.floor(cam.cy + (py - q.my) / cam.zoom), A.h), cuve: sonde };
    }
    function ecran(x, y, cuve) {
      const z = zones(), q = z[(cuve || sonde) === 'b' && z[1] ? 1 : 0];
      return { px: q.mx + tore(x, cam.cx, A.l) * cam.zoom, py: q.my + tore(y, cam.cy, A.h) * cam.zoom, cote: cam.zoom };
    }

    /* un doigt est large : on prend la cellule vivante la plus proche (à quatre cases au plus), sinon celle touchée */
    function viser(x, y) {
      if (type === 'lenia') return [x, y];
      let mieux = null, dm = 99;
      const v = A.lire();
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const a = mod(x + dx, A.l), b = mod(y + dy, A.h), d = dx * dx + dy * dy;
        if (d < dm && v[b * A.l + a] > 0.5) { dm = d; mieux = [a, b]; }
      }
      return mieux || [x, y];
    }

    /* ── gestes : glisser et pincer déplacent les deux vues, toucher change la copie ── */
    const doigts = new Map(); let geste = null;
    const local = (e) => { const r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const surBas = (e) => {
      try { hote.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      doigts.set(e.pointerId, local(e));
      if (doigts.size === 1) geste = { t: performance.now(), depart: local(e), bouge: false }; else if (geste) geste.bouge = true;
    };
    const surBouge = (e) => {
      if (!doigts.has(e.pointerId)) return;
      const avant = [...doigts.values()], p = local(e);
      doigts.set(e.pointerId, p);
      const apres = [...doigts.values()];
      if (geste && Math.hypot(p[0] - geste.depart[0], p[1] - geste.depart[1]) > 9) geste.bouge = true;
      if (!geste || !geste.bouge) return;
      const mil = (v) => [v.reduce((s, q) => s + q[0], 0) / v.length, v.reduce((s, q) => s + q[1], 0) / v.length];
      const a = mil(avant), b = mil(apres);
      cam.cx -= (b[0] - a[0]) / cam.zoom; cam.cy -= (b[1] - a[1]) / cam.zoom; cam.libre = true;
      if (apres.length === 2) {
        const d0 = Math.hypot(avant[0][0] - avant[1][0], avant[0][1] - avant[1][1]), d1 = Math.hypot(apres[0][0] - apres[1][0], apres[0][1] - apres[1][1]);
        if (d0 > 10) cam.zoom = borne(cam.zoom * d1 / d0, 1, 48);
      }
    };
    function lever(e, annule) {
      if (!doigts.delete(e.pointerId)) return;
      if (!annule && geste && !geste.bouge && !doigts.size && performance.now() - geste.t < 600 && nait >= 1) {
        const c = sonder(geste.depart[0], geste.depart[1]), v = viser(c.x, c.y);
        ctx.emettre('geste'); changerCellule(v[0], v[1]); depart = null; compter(true); ctx.emettre('action');
        ctx.son.jouer('decision', { force: 0.6 });
      }
      if (!doigts.size) geste = null;
    }
    const surHaut = (e) => lever(e, false), surAnnule = (e) => lever(e, true);
    hote.addEventListener('pointerdown', surBas); hote.addEventListener('pointermove', surBouge);
    hote.addEventListener('pointerup', surHaut); hote.addEventListener('pointercancel', surAnnule);

    /* ── mesure de l'écart ── */
    function compter(force) {
      const cle = A.generation + ':' + version, cases = A.l * A.h, continu = type === 'lenia';
      if (!force && (cle === compteCle || performance.now() - compteT < (cases > 3e4 ? 220 : continu ? 90 : 60))) return;
      compteCle = cle; compteT = performance.now();
      if (continu) { E.suivre(A, B, version, force); const m = E.mesure; return noter(m.n, m.boite, m.part); }
      if (cases > 1e5) { E.suivre(A, B, version); const r = E.compter(); return noter(r.n, r.boite, 0); }
      const a = A.lire(), b = B.lire(), l = A.l;
      let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { n++; const x = i % l, y = (i / l) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      noter(n, n ? [x1 - x0 + 1, y1 - y0 + 1] : null, 0);
    }
    function noter(n, b, p) {
      ecart = n; boite = b; part = p;
      if (n) aDiverge = true;
      const mesure = type === 'lenia' ? Math.round(p * 1000) : n;
      const dernier = courbe[courbe.length - 1];
      if (!dernier || dernier[0] < A.generation) courbe.push([A.generation, mesure]); else dernier[1] = mesure;
      if (courbe.length > 600) courbe.splice(0, courbe.length - 600);
      afficher();
    }
    /* la caméra suit la matière de l'original (Lenia) */
    function glisserVers(dt) {
      const c = type === 'lenia' && E.mesure.centre;
      if (cam.libre || !c) return;
      const q = Math.min(1, dt * 2.5);
      cam.cx += tore(c[0], cam.cx, A.l) * q; cam.cy += tore(c[1], cam.cy, A.h) * q; cam.centre = [cam.cx, cam.cy];
    }
    function afficher() {
      const depuis = changement ? A.generation - changement.g : 0;
      let t;
      if (!changement) t = 'Identiques';
      else if (!ecart) t = aDiverge ? 'L’écart s’est éteint' : 'Encore identiques';
      else if (type === 'lenia') t = 'Écart : ' + Math.round(part * 100) + ' % de la matière';
      else t = 'Écart : ' + ecart + (ecart > 1 ? ' cellules' : ' cellule') + (depuis > 80 && boite && boite[0] <= 16 && boite[1] <= 16 ? ', resté là' : '');
      verdict.textContent = t;
      pastille.classList.toggle('nul', !ecart);
      trace.style.display = changement && courbe.length > 2 ? '' : 'none';
      if (courbe.length > 2) {
        const g = trace.getContext('2d'); g.clearRect(0, 0, 148, 44);
        const max = Math.max(8, ...courbe.map((c) => c[1])), g0 = courbe[0][0], dg = Math.max(40, courbe[courbe.length - 1][0] - g0);
        g.beginPath(); courbe.forEach((c, i) => { const x = 2 + (c[0] - g0) / dg * 144, y = 40 - c[1] / max * 36; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
        g.strokeStyle = '#ffc46b'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
      }
    }

    function placer() {
      const z = zones(), { haut } = ctx.marges(), double = z.length > 1, paysage = cssL > cssH * 1.05;
      voile.classList.toggle('nait', nait < 1);
      if (nait < 1 && double) {
        /* la membrane se tend du milieu vers les bords */
        membrane.hidden = false; membrane.style.opacity = Math.min(1, nait * 4) * (1 - Math.pow(nait, 4));
        membrane.classList.toggle('vertical', paysage);
        membrane.style.left = paysage ? z[1].x - 4 + 'px' : '0'; membrane.style.top = paysage ? '0' : z[1].y - 4 + 'px';
        membrane.style.transform = (paysage ? 'scaleY(' : 'scaleX(') + Math.min(1, 0.15 + nait * 1.7).toFixed(3) + ')';
      } else membrane.hidden = true;
      nomA.style.left = '10px'; nomA.style.top = haut + 4 + 'px';
      nomB.style.left = double && paysage ? z[1].x + 10 + 'px' : '10px';
      nomB.style.top = !double ? haut + 36 + 'px' : paysage ? haut + 4 + 'px' : z[1].y + 20 + 'px';
      pastille.style.left = cssL / 2 + 'px';
      pastille.style.top = (!double ? haut + 82 : paysage ? haut + 52 : z[1].y - 1) + 'px';
      invite.style.left = (double && paysage ? cssL * 0.75 : cssL / 2) + 'px';
      invite.style.top = (!double ? haut + 104 : paysage ? haut + 80 : z[1].y + 54) + 'px';
      if (performance.now() - inviteT > 9000 && changement) invite.style.opacity = 0;
      if (changement && changement.x != null && changement.genre !== 'loi' && A.generation - changement.g <= 10) {
        cibles.forEach((c, i) => {
          if (i >= z.length) { c.hidden = true; return; }
          const e = ecran(changement.x, changement.y, i ? 'b' : 'a'), r = Math.max(28, e.cote * 3.6);
          c.hidden = false;
          c.style.width = c.style.height = r + 'px'; c.style.left = e.px + e.cote / 2 - r / 2 - 2 + 'px'; c.style.top = e.py + e.cote / 2 - r / 2 - 2 + 'px';
        });
      } else cibles.forEach((c) => (c.hidden = true));
    }

    function dessiner(t, dt) {
      E.suivre(A, B, version);
      const z = zones(), v = vueCam();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
      gl.viewport(0, 0, W, H); gl.clearColor(0.24, 0.52, 0.56, 1); gl.clear(gl.COLOR_BUFFER_BIT);   // le trait entre les deux cuves
      const lp = (q) => {
        const x = Math.round(q.x * k), y = Math.round(H - (q.y + q.h) * k), w = Math.max(2, Math.round(q.l * k)), h = Math.max(2, Math.round(q.h * k));
        return { vue: [x, y, w, h], centre: [v.cx + (q.x + q.l / 2 - q.mx) / v.zoom, v.cy + (q.y + q.h / 2 - q.my) / v.zoom], zoom: v.zoom * k, t: ctx.reduit ? 0 : t, dt, style: style || undefined, cible: null };
      };
      const age = (performance.now() - changeA) / 1000, ici = changement && changement.x != null;
      const foyer = { change: changement ? Math.min(1, age / 0.8) * (ecart || age < 3 ? 1 : 0) : 0, age: ici ? age : 99, x: ici ? changement.x + 0.5 : 0, y: ici ? changement.y + 0.5 : 0 };
      const o0 = lp(z[0]);
      MA.dessiner(A, o0);
      /* l'écart s'éclaire sur la copie seule : l'original reste tel quel, pour comparer */
      if (z.length < 2) E.dessiner(o0, foyer);
      else { const o1 = lp(z[1]); MB.dessiner(B, o1); E.dessiner(o1, foyer); }
    }

    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(canvas, {
      perdu() { perdu = true; },
      restaure() {
        perdu = false; gl.getExtension('EXT_color_buffer_float');
        const l = secours ? secours.a.l : L, h = secours ? secours.a.h : L;
        A = B = MA = MB = E = null; monter(type, l, h);
        if (secours) moteur.revenir(secours);
      }
    }) : null;

    const vignettes = {};
    const instance = {
      moteur,
      taille(l, h, dpr) { cssL = Math.max(2, l); cssH = Math.max(2, h); const t = toile.tailler(cssL, cssH, dpr, ctx.qualite.echelle); W = t.w; H = t.h; k = t.k; cadrer(); },
      image(t, dt) {
        if (!actif || perdu) return;
        /* la première image après la copie compile les nuanceurs et peut durer : le dédoublement commence à la suivante,
           et n'avance jamais de plus d'un dixième de seconde par image, pour rester visible sur un appareil lent */
        if (nait < 1) { if (naitDe++) nait = Math.min(1, nait + Math.min(dt, 0.1) / (ctx.reduit ? 0.01 : 1.1)); }
        else if (attente > 0) attente -= dt;
        else if (!pause) {
          elan = Math.min(1, elan + dt / 3);
          const allure = type === 'lenia' ? vitesse * 1.6 : vitesse;
          accu += dt * allure * (changement && changement.genre !== 'loi' ? 0.45 + 0.55 * elan : 1);
          let n = Math.min(type === 'lenia' ? 3 : 6, Math.floor(accu)); accu -= Math.floor(accu);
          if (arme && A.generation < arme.g0) n = Math.min(n, arme.g0 - A.generation);
          else if (arme) n = Math.min(n, 1);
          if (n > 0) moteur.pas(n);
          if (arme && A.generation === arme.g0) appliquerArme();   // on s'arrête sur la décision pour la montrer
        }
        compter(false);
        glisserVers(dt);
        dessiner(t, dt);
        placer();
        if (t - secoursT > (A.l * A.h > 1e5 ? 8 : 3) || !secours) { secoursT = t; secours = moteur.instantane(); }
      },
      pause(v) { pause = !!v; }, enPause: () => pause,
      avancer(n) { attente = 0; nait = 1; moteur.pas(n || 1); compter(true); },
      regler(cle, v) {
        if (cle === 'vitesse') vitesse = +v;
        else if (cle === 'vue') { vue = v; nait = 1; cam.libre = false; cadrer(); ctx.emettre('reglages'); }
        else if (cle === 'bord') { A.regler(cle, v); B.regler(cle, v); }
        else {
          /* toute autre clé est une loi, et ne change que la copie ; un curseur qu'on glisse ne fait qu'une décision */
          if (!loiT) ctx.emettre('geste'); else clearTimeout(loiT);
          changerLoi(cle, v); compter(true);
          loiT = setTimeout(() => { loiT = 0; if (A) ctx.emettre('action'); }, 300);
        }
      },
      reglages() {
        const copie = B.reglages().filter((r) => r.groupe === 'loi').map((r) => Object.assign({}, r, { nom: r.nom + ' de la copie' }));
        return [
          { cle: 'vitesse', nom: 'Vitesse', type: 'curseur', min: 1, max: 30, pas: 1, valeur: vitesse, unite: 'gén./s', groupe: 'temps' },
          { cle: 'vue', nom: 'Comparer', type: 'choix', valeur: vue, groupe: 'matiere', options: [{ id: 'cote', nom: 'Côte à côte' }, { id: 'superpose', nom: 'Superposés' }] }
        ].concat(copie);
      },
      prereglages: () => DEPARTS.filter(possible).map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase, vignette: vignettes[d.id] })),
      appliquer(id) { const d = DEPARTS.find((x) => x.id === id); if (d && possible(d)) charger(d); },
      etat() { return { v: 1, banc: 'destins', moteur: moteur.etat(), vue: { cx: cam.cx, cy: cam.cy, zoom: cam.zoom }, comparer: vue, vitesse, depart, arme, style }; },
      restaurer(e) {
        const m = e.moteur || e;
        if (m.type === 'destins') {
          monter(m.a.type, m.a.l, m.a.h); A.restaurer(m.a); B.restaurer(m.b); changement = m.changement; arme = e.arme || null;
          courbe = []; aDiverge = false; salir(); etiquettes();
        } else { monter(m.type, m.l, m.h); A.restaurer(m); jumeler(); }
        style = e.style || null; depart = e.depart || null;
        if (e.vitesse) vitesse = Math.min(30, e.vitesse);
        if (e.comparer) vue = e.comparer;
        /* on garde le cadrage d'origine : le même endroit, un peu plus loin puisque la fenêtre est deux fois moins grande */
        cam.libre = false; cam.voulu = 0; cam.centre = null; source = null;
        if (e.vue && e.vue.zoom) {
          source = { cx: e.vue.cx, cy: e.vue.cy, zoom: e.vue.zoom };
          cam.voulu = type === 'lenia' ? e.vue.zoom * 0.7 : Math.max(5, e.vue.zoom * 0.8);
          cam.centre = [e.vue.cx, e.vue.cy];
        }
        attente = 0; cadrer(); cam.libre = !!(source && type !== 'lenia'); pause = false; nait = e.naissance ? 0 : 1; naitDe = 0; changeA = -1e9; compter(true);
        ctx.emettre('neuf'); ctx.emettre('reglages');
      },
      actif(oui) { actif = !!oui; },
      photo(largeur) {
        const w0 = W, h0 = H, k0 = k, n0 = nait;
        W = Math.round(largeur); H = Math.round(largeur * cssH / cssL); k = W / cssL; canvas.width = W; canvas.height = H; nait = 1;
        dessiner(performance.now() / 1000, 0);
        const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(canvas, 0, 0);
        W = w0; H = h0; k = k0; canvas.width = W; canvas.height = H; nait = n0; dessiner(performance.now() / 1000, 0);
        return Promise.resolve(c);
      },
      sonder, ecran,
      outils: () => [
        { id: 'superpose', nom: 'Superposer les deux mondes', actif: vue === 'superpose', icone: ICONE('<circle cx="9.5" cy="12" r="6"/><circle cx="14.5" cy="12" r="6"/>') },
        { id: 'jumeler', nom: 'Rendre identiques', actif: false, icone: ICONE('<path d="M5 9h14M5 15h14"/>') }
      ],
      outil(id) {
        if (id === 'jumeler') { ctx.emettre('geste'); jumeler(); depart = null; compter(true); ctx.emettre('action'); }
        else instance.regler('vue', vue === 'superpose' ? 'cote' : 'superpose');
      },
      /* sous le couvercle : les deux mondes superposés (la feuille en cache la moitié), et la loi est celle de la copie */
      couvercle(oui) {
        souscouvercle = !!oui;
        voile.classList.toggle('sous-couvercle', souscouvercle);
        if (oui) { vueAvant = vue; sonde = 'b'; vue = 'superpose'; nait = 1; cam.libre = false; cadrer(); }
        else if (vueAvant) { vue = vueAvant; cadrer(); }
      },
      verifier: () => { compter(true); return { generation: A.generation, ecart, part, boite, changement, type, naissance: nait }; },
      detruire() {
        clearTimeout(loiT);
        hote.removeEventListener('pointerdown', surBas); hote.removeEventListener('pointermove', surBouge);
        hote.removeEventListener('pointerup', surHaut); hote.removeEventListener('pointercancel', surAnnule);
        demonter(); garde && garde.detruire();
        const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();   // rendre le contexte : ils sont comptés
        voile.remove(); canvas.remove();
      }
    };
    charger(DEPARTS[0]);
    return instance;
  }

  LO.bancs.destins = { id: 'destins', nom: 'Deux destins', phrase: 'Le même monde deux fois, une seule différence.', moteur: 'automate', creer };
})(window.LO);
