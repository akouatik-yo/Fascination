/* Le Tisserand du chaos · la dentelle des points (banc `dentelle`).
   Une règle du plan, répétée des millions de fois : chaque point saute ailleurs, et l'on compte les passages. Rien à voir avec
   les équations de la volière : ici le temps avance par sauts, il n'y a pas de fil entre deux points.
   · Clifford : C. A. Pickover, « Chaos in Wonderland », St. Martin's Press, 1994.   x′ = sin(a y) + c cos(a x), y′ = sin(b x) + d cos(b y)
   · De Jong : P. de Jong, dans A. K. Dewdney, « Computer Recreations », Scientific American, juillet 1987.   x′ = sin(a y) − cos(b x), y′ = sin(c x) − cos(d y)
   · Svensson : J. Svensson, d'après De Jong ; décrit par P. Bourke.   x′ = d sin(a x) − sin(b y), y′ = c cos(a x) + cos(b y)
   · Gumowski-Mira : I. Gumowski, C. Mira, « Recurrences and Discrete Dynamic Systems », Springer, 1980 (étude de faisceaux de
     particules au CERN).   x′ = b y + h (1 − 0,05 y²) y + f(x), y′ = −x + f(x′), f(x) = a x + 2 (1 − a) x² ⁄ (1 + x²) ; b multiplie y,
     légèrement sous 1 il amortit.
   Densité : les points tombent dans une image 16 bits, versée aussitôt dans un compte 32 bits ; le tirage se fait en logarithme
   (S. Draves, E. Reckase, « The Fractal Flame Algorithm », 2003). La couleur vient de la longueur et de la direction du saut. */
(function (CH) {
  'use strict';
  const REGLES = {
    clifford: { nom: 'Clifford', id: 0, cles: ['a', 'b', 'c', 'd'], borne: 2.5, depart: 2, vie: 0 },
    dejong: { nom: 'De Jong', id: 1, cles: ['a', 'b', 'c', 'd'], borne: 3.2, depart: 2, vie: 0 },
    svensson: { nom: 'Svensson', id: 2, cles: ['a', 'b', 'c', 'd'], borne: 3, depart: 2, vie: 0 },
    mira: { nom: 'Gumowski-Mira', id: 3, cles: ['a', 'b', 'h'], borne: 1, depart: 9, vie: 420 }
  };
  const PLANCHES = [
    { id: 'masque', nom: 'Le masque', phrase: 'De Jong. Deux ailes, un visage : personne ne l’a dessiné.', regle: 'dejong', p: [-0.89, 1.97, 2.4, -1.7], tirage: 'nuit' },
    { id: 'coquille', nom: 'La coquille', phrase: 'Clifford. Un enroulement de voiles autour d’un puits.', regle: 'clifford', p: [-1.72, -1.77, 0.73, 1.8], tirage: 'nacre' },
    { id: 'agate', nom: 'L’agate', phrase: 'De Jong. La pierre se feuillette, repliée mille fois.', regle: 'dejong', p: [-1.82, 0.79, -0.87, -2.57], tirage: 'agate' },
    { id: 'etoile', nom: 'L’étoile de mer', phrase: 'Gumowski-Mira. Née de l’étude des faisceaux de particules.', regle: 'mira', p: [-0.269, 0.95, 0], tirage: 'abysse' },
    { id: 'voile', nom: 'Le voile', phrase: 'Clifford. Une étoffe froissée, vue par transparence.', regle: 'clifford', p: [1.14, 1.58, -1.88, 1.49], tirage: 'cyan' },
    { id: 'anneau', nom: 'L’anneau', phrase: 'Svensson. Une couronne de dentelle, au point serré.', regle: 'svensson', p: [1.09, -1.56, 1.54, -1.99], tirage: 'encre' },
    { id: 'ruban', nom: 'Le ruban', phrase: 'Svensson. Un seul geste, repris sans fin.', regle: 'svensson', p: [2.11, 0.79, -2.23, 0.63], tirage: 'nuit' },
    { id: 'anemone', nom: 'L’anémone', phrase: 'Gumowski-Mira. Des bras fins, tordus par la même règle que l’étoile de mer.', regle: 'mira', p: [-0.734, 0.98, 0.008], tirage: 'agate' },
    { id: 'lunettes', nom: 'Les deux chambres', phrase: 'Clifford. Deux vides ronds, cernés de fil d’argent.', regle: 'clifford', p: [-1.92, 1.99, -1.18, 0.21], tirage: 'cyan' },
    { id: 'calice', nom: 'Le calice', phrase: 'De Jong. Deux pans qui plongent dans la même gorge.', regle: 'dejong', p: [1.51, 2.36, 2.49, -2.1], tirage: 'nacre' },
    { id: 'tournesol', nom: 'Le tournesol', phrase: 'Gumowski-Mira. Douze îles autour d’un grand calme.', regle: 'mira', p: [0.837, 1, 0.008], tirage: 'encre', etire: 1.7, expo: 3 },
    { id: 'colonne', nom: 'La colonne', phrase: 'Svensson. Une fontaine de tulle entre deux coupes.', regle: 'svensson', p: [-2.51, -1.7, 2.04, 0.63], tirage: 'abysse' }
  ];
  /* tirages : fond, puis quatre encres ; genre 0 = lumière sur nuit, 1 = encre sur papier */
  const TIRAGES = {
    nuit: { nom: 'Soie de nuit', genre: 0, fond: '#03040a', c: ['#24399c', '#2fb6c9', '#f4e7c4', '#ff8a4c'] },
    nacre: { nom: 'Nacre', genre: 0, fond: '#06050b', c: ['#5b4a9a', '#e58fb0', '#bfe9e4', '#fff3df'] },
    agate: { nom: 'Agate', genre: 0, fond: '#080305', c: ['#7a1f3a', '#e2603f', '#ffc77a', '#fff4d8'] },
    abysse: { nom: 'Abysse', genre: 0, fond: '#01060a', c: ['#0b4f6b', '#18c2a8', '#b9f7d0', '#fff6c9'] },
    cyan: { nom: 'Cyanotype', genre: 2, fond: '#0b2f5e', c: ['#1a4c86', '#6fa3d0', '#cfe3f0', '#fbfaf2'] },
    encre: { nom: 'Encre', genre: 1, fond: '#f1e9d8', c: ['#8a5a3c', '#5a2f3a', '#231a2c', '#100c14'] }
  };
  const PREC = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const REGLE = `
uniform int uR; uniform vec4 uP;
float fm(float x){ return uP.x * x + 2. * (1. - uP.x) * x * x / (1. + x * x); }
vec2 saut(vec2 q){ float x = q.x, y = q.y, a = uP.x, b = uP.y, c = uP.z, d = uP.w;
  if (uR == 0) return vec2(sin(a * y) + c * cos(a * x), sin(b * x) + d * cos(b * y));
  if (uR == 1) return vec2(sin(a * y) - cos(b * x), sin(c * x) - cos(d * y));
  if (uR == 2) return vec2(d * sin(a * x) - sin(b * y), c * cos(a * x) + cos(b * y));
  float x2 = b * y + c * (1. - .05 * y * y) * y + fm(x); return vec2(x2, -x + fm(x2)); }
uvec3 pcg(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 tirer(ivec2 q, int g){ return vec3(pcg(uvec3(q, g)) >> 8u) / 16777216.; }
`;
  /* un saut de plus pour chaque point ; à sa naissance, un départ au hasard (reproductible), et on laisse passer les premiers sauts */
  const FS_SAUT = PREC + REGLE + `
uniform sampler2D uS; uniform int uTour, uVie, uNeuf; uniform float uDep; out vec4 o;
void main(){ ivec2 q = ivec2(gl_FragCoord.xy); vec4 s = texelFetch(uS, q, 0); vec3 h = tirer(q, 7);
  bool neuf = uNeuf == 1 || (uVie > 0 && (uTour + int(h.z * float(uVie))) % uVie == 0);
  if (neuf || !(abs(s.x) + abs(s.y) < 1e4)) { vec3 r = tirer(q, uTour + 11); o = vec4((r.xy * 2. - 1.) * uDep, 0., 0.); for (int i = 0; i < 24; i++) o.xy = saut(o.xy); o.z = 0.; o.w = 0.; return; }
  vec2 n = saut(s.xy); vec2 d = n - s.xy; o = vec4(n, length(d), atan(d.y, d.x)); }`;
  const VS_POINT = PREC + `
uniform sampler2D uS; uniform int uL; uniform vec2 uC, uE, uTaille; uniform int uTour; uniform float uEtire; uniform float uCos, uSin; out vec4 vC;
void main(){ ivec2 q = ivec2(gl_VertexID % uL, gl_VertexID / uL); vec4 s = texelFetch(uS, q, 0); vec2 p = s.xy * vec2(1., uEtire) - uC; p = vec2(uCos * p.x - uSin * p.y, uSin * p.x + uCos * p.y);
  // le point tombe dans son pixel, au hasard d'une fraction de pixel : l'image est lissée sans flou
  vec2 g = fract(vec2(.754877666, .569840291) * float((gl_VertexID + uTour * 7919) % 65536)) - .5;
  gl_Position = vec4(p * uE + g * 1.1 / uTaille * 2., 0., 1.); gl_PointSize = 1.; vC = vec4(1., s.z, .5 + .5 * cos(s.w), .5 + .5 * sin(s.w)); }`;
  const FS_POINT = PREC + 'in vec4 vC; out vec4 o; void main(){ o = vC; }';
  const FS_VERSER = PREC + 'uniform sampler2D uA, uB; uniform float uGarde; out vec4 o; void main(){ ivec2 q = ivec2(gl_FragCoord.xy); o = texelFetch(uA, q, 0) * uGarde + texelFetch(uB, q, 0); }';
  const FS_TIRAGE = PREC + `
in vec2 vUv; out vec4 o; uniform sampler2D uD, uH; uniform float uN, uExpo, uSaut, uT, uFondu, uHalo; uniform int uGenre; uniform vec3 uC[4]; uniform vec3 uFond; uniform vec2 uTaille;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float b2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y); }
float dens(vec2 d){ return log(1. + texelFetch(uD, clamp(ivec2(gl_FragCoord.xy) + ivec2(d), ivec2(0), ivec2(uTaille) - 1), 0).x * uN * uExpo) / log(1. + 420. * uExpo); }
vec3 rampe(float t){ t = clamp(t, 0., 1.) * 3.; return t < 1. ? mix(uC[0], uC[1], t) : t < 2. ? mix(uC[1], uC[2], t - 1.) : mix(uC[2], uC[3], t - 2.); }
void main(){
  vec4 s = texelFetch(uD, ivec2(gl_FragCoord.xy), 0); float n = max(s.x, 1e-4), t = dens(vec2(0.)), lon = s.y / n / uSaut; vec2 dir = s.zw / n * 2. - 1.;
  // un relief très doux : la pente de la densité, éclairée de côté, comme un fil posé sur l'étoffe
  vec2 g = vec2(dens(vec2(1., 0.)) - dens(vec2(-1., 0.)), dens(vec2(0., 1.)) - dens(vec2(0., -1.))); float rel = clamp(dot(g, vec2(-.7, .7)) * 1.5, -.35, .5);
  float k = .16 + .62 * smoothstep(0., 1., lon) + .22 * dir.x * .6; vec3 c;
  if (uGenre == 0) {
    float l = pow(clamp(t, 0., 1.6), 1.35); vec3 e = mix(rampe(k), rampe(k * .55 + .5), smoothstep(.55, 1.15, t)); vec3 h = texture(uH, vUv).rgb;
    e = pow(e, vec3(1.18)); c = uFond + e * l * 1.95 * (1. + rel) + h * uHalo; c = c / (1. + max(c.r, max(c.g, c.b)) * .22);
    vec2 q = vUv - .5; c += uC[0] * .012 * exp(-dot(q, q) * 5.);
  } else {
    float f = b2(gl_FragCoord.xy * .85) * .6 + b2(gl_FragCoord.xy * 1.9) * .4, p = b2(gl_FragCoord.xy * .02) * .6 + b2(gl_FragCoord.xy * vec2(.24, .07)) * .4;
    vec3 papier = uFond * (1. + (p - .5) * .07 + (f - .5) * .035); float a = 1. - exp(-pow(clamp(t, 0., 2.), 1.45) * (uGenre == 1 ? 5.2 : 2.7) * (1. + rel * .8)); a *= .93 + .14 * f;
    c = mix(papier, rampe(uGenre == 1 ? k * .45 + .75 * t : .25 + .75 * a), clamp(a, 0., 1.)); vec2 q = vUv - .5; c *= 1. - .28 * dot(q, q);
  }
  c = mix(uGenre == 0 ? uFond : c, c, uFondu); if (uGenre != 0) c = mix(uFond, c, uFondu);
  c = pow(max(c, 0.), vec3(1. / 2.2)); o = vec4(c + (hash(gl_FragCoord.xy + fract(uT) * 71.) - .5) / 220., 1.); }`;
  const FS_LUEUR = PREC + `in vec2 vUv; out vec4 o; uniform sampler2D uD; uniform float uN, uExpo, uSaut; uniform vec3 uC[4];
void main(){ vec4 s = texture(uD, vUv); float t = log(1. + s.x * uN * uExpo) / log(1. + 420. * uExpo); o = vec4(mix(uC[1], uC[2], clamp(s.y / max(s.x, 1e-4) / uSaut, 0., 1.)) * pow(max(t - .45, 0.), 2.) * 2.2, 1.); }`;

  function creer(hote, ctx) {
    const N = CH.noyau, toile = N.toile(hote, { budget: 1.7e6 }), gl = toile.canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false }), C = N.vgl(gl), hexLin = CH.fils.hexLin;
    const LS = 512, HS = 256, TOTAL = LS * HS;
    let P = {}, S, B, D, lueur, tirage, w = 0, h = 0, L = 1, H = 1, dpr = 1, pause = false, actif = true, tour = 0, recolte = 0, neuf = true, fondu = 0, reste = 2, vao, ech = 1;
    const G = { planche: 'masque', regle: 'dejong', p: PLANCHES[0].p.slice(), tirage: 'nuit', etire: 1, derive: false, vitesse: 1, expo: 1, outil: 'regarder' };
    const vue = { x: 0, y: 0, zoom: 1, a: 0 }, J = CH.fils.juge(); let cadre = { x: 0, y: 0, l: 4, h: 4, saut: 2, a: 0 }, vise = null, q = J.lire(ctx, 0), derive = null, calme = 0;
    /* respiration (défilé) : la vue tourne et s'approche très lentement, la règle ondule à peine ; tout est recompté sur moins d'une demi-seconde de mémoire, donc net */
    let souffle = null, memoire = 0.9;

    function gpu() {
      const prog = (n, v, f) => (P[n] = C.programme(v, f, 'dentelle ' + n)); P = {};
      prog('saut', null, FS_SAUT); prog('point', VS_POINT, FS_POINT); prog('verser', null, FS_VERSER); prog('tirage', null, FS_TIRAGE); prog('lueur', null, FS_LUEUR);
      S = C.double(LS, HS, { format: 'rgba32f', filtre: 'proche' }); vao = gl.createVertexArray(); tirage = window.TIRAGE.creer(C, { niveaux: 5 }); B = D = lueur = null; neuf = true; if (w) { w = 0; echelle(); }
    }
    function dimensionner(a, b) {
      if (a === w && b === h && D) return; w = a; h = b; for (const x of [B, D, lueur]) if (x) C.liberer(x);
      B = C.cible(w, h, { format: 'rgba16f', filtre: 'proche' }); D = C.double(w, h, { format: 'rgba32f', filtre: 'proche' }); lueur = C.cible(Math.max(2, w >> 1), Math.max(2, h >> 1), { format: 'rgba16f' }); tirage.taille(lueur.w, lueur.h); vider();
    }
    function echelle() { const t = toile.tailler(L, H, dpr, Math.sqrt(q.echelle)); dimensionner(t.w, t.h); }
    function vider() { recolte = 0; calme = 0; }

    /* le même saut en double précision : cadrage, et référence des vérifications */
    function saut(r, p, e) {
      const x = e[0], y = e[1], a = p[0], b = p[1], c = p[2], d = p[3];
      if (r === 'clifford') { e[0] = Math.sin(a * y) + c * Math.cos(a * x); e[1] = Math.sin(b * x) + d * Math.cos(b * y); }
      else if (r === 'dejong') { e[0] = Math.sin(a * y) - Math.cos(b * x); e[1] = Math.sin(c * x) - Math.cos(d * y); }
      else if (r === 'svensson') { e[0] = d * Math.sin(a * x) - Math.sin(b * y); e[1] = c * Math.cos(a * x) + Math.cos(b * y); }
      else { const f = (u) => a * u + 2 * (1 - a) * u * u / (1 + u * u), n = b * y + c * (1 - 0.05 * y * y) * y + f(x); e[1] = -x + f(n); e[0] = n; }
      return e;
    }
    function mesurer(debout) {
      const al = N.alea(5), R = REGLES[G.regle], X = [], Y = [], U = []; const e = [0, 0];
      for (let i = 0; i < 240; i++) { e[0] = (al() * 2 - 1) * R.depart; e[1] = (al() * 2 - 1) * R.depart; for (let k = 0; k < 24; k++) saut(G.regle, G.p, e); for (let k = 0; k < 60; k++) { const a = e[0], b = e[1]; for (let j = 0; j < (R.vie ? 6 : 1); j++) { saut(G.regle, G.p, e); } if (Number.isFinite(e[0] + e[1])) { X.push(e[0]); Y.push(e[1] * G.etire); U.push(Math.hypot(e[0] - a, e[1] - b)); } } }
      const qt = (v, u) => v[Math.floor(u * (v.length - 1))], bornes = (a) => { const ca = Math.cos(a), sa = Math.sin(a), A = X.map((x, i) => ca * x - sa * Y[i]).sort((x, y) => x - y), B2 = X.map((x, i) => sa * x + ca * Y[i]).sort((x, y) => x - y); return [qt(A, 0.002), qt(A, 0.998), qt(B2, 0.002), qt(B2, 0.998)]; };
      // écran debout : la planche peut tourner d'un quart de tour, si elle y gagne
      let a = 0, r = bornes(0); if (debout && (r[1] - r[0]) > 1.12 * (r[3] - r[2])) { a = Math.PI / 2; r = bornes(a); }
      const cx = (r[0] + r[1]) / 2, cy = (r[2] + r[3]) / 2, ca = Math.cos(-a), sa = Math.sin(-a); U.sort((x, y) => x - y);
      return { x: ca * cx - sa * cy, y: sa * cx + ca * cy, l: Math.max(0.05, r[1] - r[0]), h: Math.max(0.05, r[3] - r[2]), saut: Math.max(0.05, qt(U, 0.92)), a };
    }
    const cadrer = (doux) => { const c = mesurer(H > L * 1.05); if (doux) vise = c; else { cadre = c; vise = null; } };
    function geometrie(W2, H2) {
      const m = ctx.marges(), libre = Math.max(0.5, 1 - 0.65 * (m.haut + m.bas) / H), dd = H > L * 1.05 ? 1.12 : 0.93, k = Math.min(L * dd / cadre.l, H * libre * 0.95 / cadre.h) * vue.zoom, dy = 0.5 * 0.65 * (m.bas - m.haut) / H * 2;      // px CSS par unité
      const a = cadre.a + vue.a, ca = Math.cos(a), sa = Math.sin(a), ex = 2 * k / L, ey = 2 * k / H; dy2 = dy;
      // le décalage vertical entre les marges se fait dans le centre
      const oy = -dy / ey; return { uC: [cadre.x + vue.x + (sa * oy), cadre.y + vue.y + ca * oy], uE: [ex, ey], uCos: ca, uSin: sa, k };
    }
    let dy2 = 0;
    function semer(n) {        // n sauts pour chacun des points, comptés
      const R = REGLES[G.regle], loi = { uR: R.id, uP: [G.p[0], G.p[1], G.p[2], G.p[3] || 0] }, g = geometrie();
      C.versCible(B); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (let i = 0; i < n; i++) {
        C.passe(P.saut, S, Object.assign({ uS: S, uTour: tour, uVie: R.vie, uNeuf: neuf ? 1 : 0, uDep: R.depart }, loi)); tour++; if (neuf) { neuf = false; continue; }
        C.versCible(B); C.melange('add'); C.utiliser(P.point, { uS: S.lire, uL: LS, uTour: tour, uTaille: [w, h], uC: g.uC, uE: g.uE, uCos: g.uCos, uSin: g.uSin, uEtire: G.etire }); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, TOTAL); gl.bindVertexArray(null); C.melange(null);
      }
      const garde = souffle ? memoire : G.derive || vise ? 0.9 : 1; C.passe(P.verser, D, { uA: recolte ? D.lire : B, uB: B, uGarde: recolte ? garde : 0 }); recolte = (recolte ? recolte * garde : 0) + n * TOTAL;
    }
    function tirer(cible, a, b, t) {
      const T = TIRAGES[G.tirage], g = geometrie(), pal = T.c.map(hexLin).flat(), u = { uD: D.lire, uN: 1 / Math.max(1, recolte) * (w * h) * 0.9 / Math.min(1, Math.max(0.05, 1 / (vue.zoom * vue.zoom))), uExpo: G.expo * 6, uSaut: cadre.saut, uC: pal };
      let halo = lueur; if (T.genre === 0) { C.passe(P.lueur, lueur, u); halo = tirage.halo(lueur, { poids: [0.4, 0.7, 1, 1, 0.8] }); }
      C.passe(P.tirage, cible, Object.assign({ uH: halo, uT: t, uFondu: fondu, uHalo: 0.10, uGenre: T.genre, uFond: hexLin(T.fond), uTaille: [w, h] }, u), { vue: [0, 0, a, b] });
    }

    /* variations lentes : les nombres de la règle glissent d'une belle composition à l'autre ; tout est recompté en direct */
    function deriver(dt) {
      const R = REGLES[G.regle], voisins = PLANCHES.filter((x) => x.regle === G.regle);
      if (!derive || derive.u >= 1) {
        const n = derive ? derive.n + 1 : voisins.findIndex((x) => x.id === G.planche) + 1, de = G.p.slice(), al = N.alea(97 + n * 31), but = voisins[n % voisins.length].p.map((x, i) => (R.id === 3 && i > 0 ? x : Math.max(-R.borne, Math.min(R.borne, x + (al() - 0.5) * 0.12))));
        const loin = Math.hypot(...but.map((x, i) => x - de[i])); derive = { n, de, but, u: 0, d: (R.id === 3 ? 60 : 26) * Math.max(0.35, loin), c: 0 };
      }
      derive.u = Math.min(1, derive.u + dt * G.vitesse / derive.d); const k = derive.u * derive.u * (3 - 2 * derive.u); G.p = derive.de.map((x, i) => x + (derive.but[i] - x) * k);
      if ((derive.c -= dt) <= 0) { derive.c = 0.4; cadrer(true); }
    }
    function choisir(id, doux) { const x = PLANCHES.find((k) => k.id === id); if (!x) return; G.planche = id; G.regle = x.regle; G.p = x.p.slice(); G.tirage = x.tirage; G.etire = x.etire || 1; G.expo = x.expo || 1; derive = null;       // etire : échelle de l'axe vertical du dessin (les points, eux, ne changent pas)
      neuf = true; vue.x = vue.y = vue.a = 0; vue.zoom = 1; cadrer(); vider(); fondu = 0; }

    /* ── gestes : glisser, pincer, tourner ; ou pétrir la règle ── */
    const ptrs = new Map(); let prec = null, dernierTape = 0, depuis = null;
    const bary = () => { const a = [...ptrs.values()], n = a.length, x = a.reduce((s, p) => s + p.x, 0) / n, y = a.reduce((s, p) => s + p.y, 0) / n; return { n, x, y, d: n > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0, a: n > 1 ? Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x) : 0 }; };
    const versPlan = (dx, dy) => { const g = geometrie(), k = g.k; return [(g.uCos * dx - g.uSin * dy) / k, (-g.uSin * dx - g.uCos * dy) / k]; };      // px d'écran → plan
    const bas = (e) => { try { hote.setPointerCapture(e.pointerId); } catch (x) { /* simulé */ } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); prec = bary(); depuis = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; };
    const bouge = (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; const b = bary(); if (!prec || prec.n !== b.n) { prec = b; return; }
      if (depuis && Math.hypot(b.x - depuis.x, b.y - depuis.y) > 8) depuis = null; if (depuis) return;
      const dx = b.x - prec.x, dy = b.y - prec.y;
      if (b.n === 1 && G.outil === 'petrir') { const R = REGLES[G.regle], k = (R.id === 3 ? 0.25 : 0.8) / Math.min(L, H); G.p[0] = borne(R, 0, G.p[0] + dx * k); if (R.id === 3) G.p[1] = Math.max(0.9, Math.min(1, G.p[1] - dy * k * 0.12)); else G.p[1] = borne(R, 1, G.p[1] - dy * k); G.derive = false; derive = null; bougeP = 0.5; }
      else {
        const u = versPlan(dx, dy); vue.x -= u[0]; vue.y -= u[1];
        if (b.n > 1 && prec.d > 5 && b.d > 5) {      // la zone tenue reste sous les doigts
          const r = hote.getBoundingClientRect(), z = Math.max(0.5, Math.min(60, vue.zoom * b.d / prec.d)), c = versPlan(b.x - r.left - L / 2, b.y - r.top - H / 2 * (1 - dy2)); vue.zoom = z; const f = versPlan(b.x - r.left - L / 2, b.y - r.top - H / 2 * (1 - dy2)); vue.x += c[0] - f[0]; vue.y += c[1] - f[1];
        }
        vider();
      }
      prec = b;
    };
    const borne = (R, i, x) => Math.max(-R.borne, Math.min(R.borne, x)); let bougeP = 0;
    const fin = (e) => {
      if (!ptrs.delete(e.pointerId)) return;
      if (depuis && e.type === 'pointerup') { const n = e.timeStamp; if (n - dernierTape < 340) { vue.x = vue.y = vue.a = 0; vue.zoom = 1; vider(); dernierTape = 0; } else dernierTape = n; }
      if (G.outil === 'petrir' && !depuis) { cadrer(true); ctx.emettre('action'); ctx.emettre('reglages'); } depuis = null; prec = ptrs.size ? bary() : null;
    };
    const molette = (e) => { e.preventDefault(); vue.zoom = Math.max(0.5, Math.min(60, vue.zoom * Math.exp(-e.deltaY * 0.0012))); vider(); };
    const ev = [['pointerdown', bas], ['pointermove', bouge], ['pointerup', fin], ['pointercancel', fin], ['wheel', molette, { passive: false }]]; ev.forEach((a) => hote.addEventListener(...a));

    gpu(); choisir('masque');
    const garde = window.SOCLE && window.SOCLE.gardeGL ? window.SOCLE.gardeGL(toile.canvas, { perdu() { C.perdu = true; }, restaure() { C.perdu = false; gpu(); } }) : null;
    const retirer = ctx.qualite.ecouter(() => { ech = 0; });
    const I = {
      taille(l, h2, d) { const avant = H > L * 1.05; L = l; H = h2; dpr = d || 1; echelle(); if (avant !== H > L * 1.05) { cadrer(); vider(); } if (reste) { reste = 0; semer(10); semer(10); fondu = 0.35; } },
      image(t, dt) {
        if (!actif || C.perdu) return; J.image(); q = J.lire(ctx, dt); if (q.echelle !== ech) { ech = q.echelle; echelle(); }
        if (fondu < 1) calme = 0; fondu = Math.min(1, fondu + dt * 1.6); let bouge = false;
        if (!pause) {
          if (souffle) { const s = souffle, u = (s.t += dt), R = REGLES[G.regle]; G.p = s.p.map((x, i) => (R.id === 3 ? x : x + s.regle * Math.sin(u * (0.21 + 0.05 * i)))); vue.a = s.tour * Math.sin(u * 0.04); vue.zoom = 1 + s.approche * (1 - Math.cos(u * 0.09)) / 2; memoire = Math.max(0.35, Math.exp(-dt * 2.5)); bouge = true; }
          else if (G.derive) { deriver(dt); bouge = true; }
          if (bougeP > 0) { bougeP -= dt; bouge = true; if (Math.random() < 0.2) cadrer(true); }
          if (vise) { const s = 1 - Math.exp(-dt * 1.6); for (const k of ['x', 'y', 'l', 'h', 'saut']) cadre[k] += (vise[k] - cadre[k]) * s; if (Math.abs(vise.l - cadre.l) + Math.abs(vise.x - cadre.x) + Math.abs(vise.y - cadre.y) < 0.002 * cadre.l) vise = null; }
          if (bouge) { recolte = Math.max(recolte, 1); }
          const plein = 900 * w * h;                         // une planche est mûre à 900 points par pixel : on arrête de compter
          if (recolte < plein) { calme = 0; semer(Math.max(3, Math.round((souffle ? 13 : bouge || vise ? 9 : 7) * Math.max(0.5, q.part)))); } else calme += dt;
        }
        if (calme < 0.5) tirer(null, w, h, t);              // planche mûre : l'image reste affichée, plus rien à calculer
        ctx.son.mesure && ctx.son.mesure('dentelle', { mure: Math.min(1, recolte / (900 * w * h)) });
      },
      pause(o) { pause = !!o; }, enPause: () => pause, recommencer() { neuf = true; vider(); fondu = 0; },
      regler(c, v) {
        if (c === 'souffle') { souffle = v ? Object.assign({ t: 0, p: G.p.slice(), regle: 0.05, tour: 0.5, approche: 0.3 }, v) : null; if (v) { G.derive = false; derive = null; vider(); } calme = 0; return; }
        if (c === 'planche') choisir(v);
        else if (c === 'regle') { const x = PLANCHES.find((k) => k.regle === v); choisir(x.id); }
        else if (c === 'derive') { G.derive = !!v; derive = null; if (!v) { cadrer(true); } }
        else if (/^p[0-3]$/.test(c)) { G.p[+c[1]] = +v; G.derive = false; derive = null; bougeP = 0.6; cadrer(true); return; }
        else if (c === 'matiere') G.tirage = v; else if (c in G) G[c] = v; else return;
        calme = 0; ctx.emettre('reglages');
      },
      reglages: () => { const R = REGLES[G.regle]; return [
        { cle: 'matiere', nom: 'Tirage', type: 'choix', options: Object.keys(TIRAGES).map((id) => ({ id, nom: TIRAGES[id].nom })), valeur: G.tirage, groupe: 'matiere' },
        { cle: 'expo', nom: 'Exposition', type: 'curseur', min: 0.2, max: 5, pas: 0.05, valeur: G.expo, groupe: 'matiere' },
        { cle: 'derive', nom: 'Laisser la règle glisser', type: 'bascule', valeur: G.derive, groupe: 'temps' },
        { cle: 'vitesse', nom: 'Vitesse du glissement', type: 'curseur', min: 0.1, max: 4, pas: 0.1, valeur: G.vitesse, groupe: 'temps' },
        { cle: 'regle', nom: 'Règle', type: 'choix', options: Object.keys(REGLES).map((id) => ({ id, nom: REGLES[id].nom })), valeur: G.regle, groupe: 'loi' },
        ...R.cles.map((k, i) => (R.id === 3 && i ? { cle: 'p' + i, nom: k, type: 'curseur', min: i === 1 ? 0.9 : 0, max: i === 1 ? 1 : 0.02, pas: 0.001, valeur: G.p[i], groupe: 'loi' } : { cle: 'p' + i, nom: k, type: 'curseur', min: -R.borne, max: R.borne, pas: 0.01, valeur: G.p[i], groupe: 'loi' }))
      ]; },
      prereglages: () => PLANCHES.map((x) => ({ id: x.id, nom: x.nom, phrase: x.phrase })), appliquer(id) { if (souffle) { souffle = null; vue.x = vue.y = vue.a = 0; vue.zoom = 1; } G.derive = false; choisir(id); ctx.emettre('reglages'); ctx.emettre('neuf'); },
      outils: () => [{ id: 'regarder', nom: 'Regarder', icone: '<svg viewBox="0 0 24 24"><path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0z"/><circle cx="12" cy="12" r="3"/></svg>', actif: G.outil === 'regarder' }, { id: 'petrir', nom: 'Pétrir', icone: '<svg viewBox="0 0 24 24"><path d="M4 15c3-8 5 3 8-3s4 4 8-4M4 19h16"/></svg>', actif: G.outil === 'petrir' }],
      outil(id) { G.outil = id; ctx.emettre('reglages'); },
      legende: () => { const x = PLANCHES.find((k) => k.id === G.planche); return G.outil === 'petrir' ? { titre: 'Pétrir la règle', texte: 'Glisse un doigt : tu changes deux nombres de la règle, et la dentelle se recompte.' } : { titre: x.nom, texte: x.phrase }; },
      etat: () => ({ v: 1, banc: 'dentelle', reglages: Object.assign({}, G, { p: G.p.slice() }), vue: Object.assign({}, vue) }),
      restaurer(e) { if (!e) return; const g = e.reglages || {}; if (g.planche) choisir(g.planche); Object.assign(G, g); if (g.p) G.p = g.p.slice(); if (e.vue) Object.assign(vue, e.vue); cadrer(); neuf = true; vider(); ctx.emettre('reglages'); },
      actif(o) { actif = !!o; },
      photo(large) {
        const w0 = w, h0 = h, kp = Math.min((large || 2048) / L, 3000 / Math.max(L, H)), a = Math.round(L * kp), b = Math.round(H * kp), f0 = fondu; toile.canvas.width = a; toile.canvas.height = b; dimensionner(a, b);
        fondu = 1; const n = Math.min(large <= 500 ? 60 : 260, Math.ceil(160 * a * b / TOTAL)); for (let i = 0; i < n; i += 8) semer(8); tirer(null, a, b, 0);
        const c = document.createElement('canvas'); c.width = a; c.height = b; c.getContext('2d').drawImage(toile.canvas, 0, 0); toile.canvas.width = w0; toile.canvas.height = h0; dimensionner(w0, h0); semer(10); semer(10); fondu = f0; return Promise.resolve(c);
      },
      detruire() { retirer(); ev.forEach((a) => hote.removeEventListener(a[0], a[1])); garde && garde.detruire && garde.detruire(); for (const k in P) C.liberer(P[k]); for (const x of [S, B, D, lueur]) if (x) C.liberer(x); tirage.liberer(); gl.deleteVertexArray(vao); toile.canvas.remove(); },
      _: { G, vue, semer, saut, vider, clair() { fondu = 1; }, mur(n) { fondu = 1; for (let i = 0; i < n; i++) semer(8); }, densite: () => ({ d: C.lire(D), w, h, recolte, g: geometrie() }), get recolte() { return recolte; } }
    };
    return I;
  }
  CH.bancs.dentelle = {
    programmes: () => [['saut', null, FS_SAUT], ['point', VS_POINT, FS_POINT], ['verser', null, FS_VERSER], ['tirage', null, FS_TIRAGE], ['lueur', null, FS_LUEUR]].map(([n, v, f]) => [v, f, 'dentelle ' + n]).concat(CH.noyau.tirages()), id: 'dentelle', nom: 'La dentelle des points', phrase: 'Une règle d’une ligne, répétée des millions de fois.', creer };
})(window.CH);
