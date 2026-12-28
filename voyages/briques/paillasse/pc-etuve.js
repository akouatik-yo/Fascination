/* Paillasse & Compagnie · pc-etuve.js : la station de l'étuve vivante (#etuve). Après pc-mac-etuve, pc-verres, pc-rendu, pc-cultures, pc-etuve-cuite,
 *  cu-moisi-especes, cu-glsl, cu-rendu (le rendu des moisissures, inchangé, dans NOTRE contexte par la toile prêtée).
 *  const S = await PC.etuve.monter(V, { dire })   PC.rendu.apres.push(S.dessiner) · le doigt : voir « Ajouts » du CONTRAT · S.VUE_FERMEE, S.VUE_OUVERTE
 *  Images : PC.IMAGES[nom] (su-*, tx-*, gel-*, col-*, micro-*) sinon fichiers de Cultures (PC.etuve.baseCultures).
 *  PC.prelever(idObjet, u, v) → Promise<Echantillon> · bus : etuve { porte|T|eau|vitesse }, preleve, vu
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, T3 = R.THREE, E = PC.ETUVE, GR = R.GR, PI = Math.PI;
const borne = PC.borne, doux = PC.doux, mel = PC.mel;
const W = (x, y, z) => ({ x: E.place.x + x, y: E.place.y + y, z: E.place.z + z });

/* ── les pièces : où elles sont (repère de l'étuve), dans quoi, et leur taille réelle ── */
/* [id, clayette (−1 = plancher), x, z, forme, S = cm de l'image entière, rayon de boîte, hauteur de boîte, ry] */
const PIECES = [
  ['et-fraise', 0, -36, 9, 'fraise', 16, 8.8, 9.5, 0], ['et-citron', 0, -15, 9, 'citron', 17, 9, 9.5, .2],
  ['et-gelose-orange', 0, 15, 9, 'gelose', 18, 9.2, 3, 0], ['et-serratia', 0, 36, 9, 'petri', 20, 9.6, 2.6, 0],
  ['et-orange', 1, -36, 7, 'orange', 16, 9.2, 15.5, 0], ['et-tomate', 1, -14.5, 9, 'tomate', 15, 8.8, 13, .5],
  ['et-stries', 1, 14, 10, 'petri', 20, 9.6, 2.6, 0], ['et-disques', 1, 36, 8, 'petri', 20, 9.6, 2.6, 0],
  ['et-fromage', 2, -35, 8, 'fromage', 15, 10.2, 8.5, -.35], ['et-pain', 2, -1, 15, 'pain', 20, 15.6, 6.5, .06], ['et-proteus', 2, 34, 9, 'petri', 21, 10, 2.6, 0],
  ['et-coeur', 3, 8, 8, 'flasque', 14, 0, 0, .25], ['et-cicatrice', 3, 25, 11, 'flasque', 14, 0, 0, -.2], ['et-levures', 3, 40, 8, 'fiole', 12, 0, 0, 0],
  ['et-oubliee', -1, -21, 12, 'pain', 19, 14.6, 7, -.42],
];
/* les boîtes qu'on ensemence soi-même : trois places libres à gauche, en bas */
const LIBRES = [[-38, 9], [-19, 9], [-1, 12]];
const SEMER = { terre: ['bacillus', 'penicillium', 'fusarium'], poignee: ['bacillus', 'serratia', 'rhodotorula'], tasse: ['rhodotorula', 'rhodotorula', 'bacillus'], raisin: ['botrytis', 'botrytis', 'rhodotorula'], air: [['air', 48]] };
/* ce que porte le coton → ce qui pousse : une espèce, ou [espèce, retard en heures]. Frotté sur une moisissure, il redonne CETTE moisissure, vite et en plusieurs points. Frotté sur une écorce ou une mie saine, une ou deux petites colonies tardives (la flore des peaux de fruits). Jamais frotté : une spore de l'air, tard. */
const semence = (source, espece) => { if (source === 'culture') { const e = R.CUM_ESPECES.par[espece] ? espece : 'bacillus'; return [e, e, e, e]; } if (source === 'sain') return Math.random() < .5 ? [['rhodotorula', 34]] : [['rhodotorula', 30], ['cladosporium', 72]]; return SEMER[source] || SEMER.air; };

/* ═════════ nuanceurs des contenus réels ═════════ */
const VS = `attribute vec2 uv2_; varying vec2 vUv; varying vec3 vN, vW; uniform float uDos;
void main(){ vUv = uv; mat4 M = modelMatrix;
#ifdef USE_INSTANCING
 M = M * instanceMatrix;
#endif
 vec4 p = M * vec4(position, 1.); vW = p.xyz; vN = normalize(mat3(M) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`;
const LUM = `uniform float uChaud, uCuit;
vec3 eclairer(vec3 c, vec3 n){ vec3 v = normalize(cameraPosition - vW); float j = max(dot(n, normalize(vec3(-.35, .8, .5))), 0.);
  c *= mix(vec3(.72, .68, .66), vec3(1.06, 1.04, 1.0), .35 + .65 * j); c *= mix(vec3(1.), vec3(1.06, .97, .84), uChaud);
  c += vec3(.10, .06, .0) * uChaud * pow(1. - max(dot(n, v), 0.), 2.);
  float g = dot(c, vec3(.3, .59, .11)); return mix(c, vec3(g * .62, g * .45, g * .3), uCuit * .75); }`;
/* uMode : 0 image du dessus · 1 flanc (l'image prise au bord, un peu plus sombre) · 2 couleur unie */
const FS = `uniform sampler2D uMap; uniform float uMode, uBas, uAlpha, uTrou; uniform vec3 uTon; varying vec2 vUv; varying vec3 vN, vW;
${LUM}
void main(){ vec3 n = normalize(vN); vec3 c = uMode > 2.5 ? uTon * (.62 + .62 * dot(texture2D(uMap, vUv, 2.).rgb, vec3(.33))) + (1. - smoothstep(uTrou * .5 - .015, uTrou * .5 + .015, abs(vUv.x - .5 + .012 * sin(vUv.y * 23.) + .008 * sin(vUv.y * 61.)))) * vec3(.10, .30, .30) : uMode > 1.5 ? uTon : texture2D(uMap, vUv).rgb; if (uMode > .5 && uMode < 1.5) c *= uTon;
  gl_FragColor = vec4(eclairer(c, n) * uAlpha, uAlpha); }`;
/* le duvet : des couches au-dessus de la surface, là où le mycélium aérien a poussé */
const VSD = `attribute float couche; varying vec2 vUv; varying vec3 vN, vW; varying float vK; uniform float uHaut;
void main(){ vUv = uv; vK = couche; vec3 pos = position + normal * (couche * uHaut) + vec3(0., couche * uHaut * .6, 0.); vec4 p = modelMatrix * vec4(pos, 1.); vW = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FSD = `uniform sampler2D uAer; uniform float uBoules; uniform vec3 uTeinte; varying vec2 vUv; varying vec3 vN, vW; varying float vK;
${LUM}
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 q = vec2(vUv.x, 1. - vUv.y); vec4 s = texture2D(uAer, q); float aer = s.b; if (aer < .06) discard;
  float n = br(q * 170. + vK * 37.7) * .6 + br(q * 61. + vK * 1.3) * .55; float a = smoothstep(.62 + vK * .075, .98 + vK * .06, n * (.55 + aer * .85)) * min(1., aer * 2.2);
  vec3 c = mix(vec3(.80, .80, .76), vec3(.99, .99, .96), vK / 6.) * uTeinte;
  if (uBoules > .5 && vK > 3.5) { vec2 g = q * 74. + h(vec2(vK, 2.)); vec2 id = floor(g); float d = length(fract(g) - .5 - .5 * (vec2(h(id), h(id + 7.)) - .5));
    float b = step(h(id + 3.), s.g * .32) * (1. - smoothstep(.13, .2, d)) * step(.25, aer); if (b > 0.) { c = mix(c, vec3(.09, .08, .07), b); a = max(a, b * .95); } }
  if (a < .02) discard; a *= .72; gl_FragColor = vec4(eclairer(c, normalize(vN)) * a, a); }`;
/* la mousse (petites bulles crème, liseré clair), les bulles (presque rien au milieu), le caoutchouc du ballon */
const FSM = `varying vec3 vN, vW;
${LUM}
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float f = max(dot(n, v), 0.);
  vec3 c = mix(vec3(.99, .96, .86), vec3(.80, .70, .50), smoothstep(.55, .95, f) * .55); c += vec3(.5) * pow(max(dot(reflect(-v, n), normalize(vec3(-.4, .8, .4))), 0.), 24.); gl_FragColor = vec4(eclairer(c, n), 1.); }`;
const FSB = `varying vec3 vN, vW; uniform float uChaud, uCuit;
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float f = max(dot(n, v), 0.); float a = .12 + .75 * smoothstep(.45, .95, 1. - f) + smoothstep(.93, .985, dot(n, normalize(vec3(-.4, .7, .6))));
  a = clamp(a, 0., 1.); gl_FragColor = vec4(vec3(1., .97, .85) * a, a); }`;
const FSR = `varying vec3 vN, vW;
${LUM}
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float f = max(dot(n, v), 0.);
  vec3 c = vec3(.80, .12, .14) * (.75 + .35 * f); vec3 e = reflect(-v, n); c += vec3(.55, .42, .40) * pow(max(dot(e, normalize(vec3(-.45, .75, .5))), 0.), 14.); gl_FragColor = vec4(eclairer(c, n), 1.); }`;
/* les agrumes : peau calculée dans l'espace du fruit (jamais étirée), moisissure en poudre qui dépasse de la peau */
const BRUIT3 = `float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float b3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), b = mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y); return mix(a, b, f.z); }`;
/* la culture lue en la fondant : jamais de bord net (neuf prises autour du point) */
const FONDU = `vec4 fondu(vec2 q){ vec4 s = texture2D(uData, q) * 2.; for (int i = 0; i < 8; i++) { float a = float(i) * .785398; s += texture2D(uData, q + vec2(cos(a), sin(a)) * (mod(float(i), 2.) < .5 ? .026 : .048)); } return s * .1; }`;
const VSA = `uniform sampler2D uData; uniform float uDessus; varying vec2 vUv; varying vec3 vN, vW, vP;
${BRUIT3}
${FONDU}
void main(){ vUv = uv; vP = position; vec4 d = fondu(vec2(uv.x, 1. - uv.y)); float m = smoothstep(.10, .85, d.r) * uDessus;
  vec3 q = position + normal * (m * (.10 + .28 * b3(position * 2.3) + .12 * b3(position * 5.7)) + d.b * .25 * uDessus);
  vec4 p = modelMatrix * vec4(q, 1.); vW = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FSA = `uniform sampler2D uData, uMap; uniform float uDessus; uniform vec3 uPeau, uPoudre; varying vec2 vUv; varying vec3 vN, vW, vP;
${LUM}
${BRUIT3}
${FONDU}
float pores(vec3 p){ vec3 i = floor(p - .5); float m = 1.; for (int k = 0; k < 8; k++) { vec3 c = i + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 q = c + .2 + .6 * vec3(h3(c), h3(c + 7.), h3(c + 13.)); m = min(m, length(p - q)); } return m; }
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n;
  float gros = b3(vP * .55), fin = b3(vP * 7.), tres = b3(vP * 19.);
  float trou = 1. - smoothstep(.13, .34, pores(vP * 3.1));
  vec3 c = uPeau * (.90 + .20 * gros) * (.95 + .10 * fin); c = mix(c, c * vec3(.84, .72, .52), trou * .50); c += vec3(.05, .035, 0.) * smoothstep(.55, .8, b3(vP * 3.3 + 5.));
  float h = -trou * .075 + fin * .018;
  vec2 q = vec2(vUv.x, 1. - vUv.y) + (vec2(b3(vP * 1.7), b3(vP * 1.7 + 11.)) - .5) * .06; vec4 d = fondu(q);
  /* une poudre : elle arrive grain après grain, blanche et duveteuse au bord, bleu-vert au cœur */
  float bio = d.r + (b3(vP * 1.9) - .5) * .30 * smoothstep(.02, .2, d.r); float grain = (tres - .5) * .9 + (b3(vP * 41.) - .5) * .7;
  float m = smoothstep(.03, .80, bio); m = clamp(m + grain * m * (1. - m) * 1.6, 0., 1.) * uDessus;
  float halo = smoothstep(.01, .30, d.r) * (1. - m) * uDessus; c = mix(c, c * vec3(.90, .84, .70), halo * .7);
  float sp = smoothstep(.04, .72, d.g + (b3(vP * 2.1 + 3.) - .5) * .42 + (b3(vP * 6.) - .5) * .16 + grain * .10) * smoothstep(.45, .92, m);
  vec3 blanc = vec3(.96, .95, .90) * (.88 + .08 * tres + .08 * b3(vP * 3.)); vec3 vert = mix(uPoudre * .80, uPoudre * 1.22, b3(vP * 5.)) * (.90 + .2 * tres); vert = mix(vert, vec3(.66, .78, .72), smoothstep(.62, .85, b3(vP * 17.)) * .5);
  vec3 moi = mix(blanc, vert, sp);
  c = mix(c, moi, m); h = mix(h, b3(vP * 5.) * .07 + tres * .07, m);
  vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); n = normalize(abs(det) * n - g * 1.3);
  float j = max(dot(n, normalize(vec3(-.35, .8, .5))), 0.); c *= .78 + .34 * j;
  c += vec3(1., .95, .85) * pow(max(dot(reflect(-v, n), normalize(vec3(-.4, .75, .55))), 0.), 18.) * .30 * (1. - m);
  gl_FragColor = vec4(eclairer(c, normalize(mix(normalize(vN), n, .4))), 1.); }`;
/* le duvet des agrumes : quelques voiles de filaments blancs au-dessus de la peau, surtout au front qui avance */
const VSF = `attribute float couche; uniform sampler2D uData; varying vec3 vN, vW, vP; varying vec2 vUv; varying float vK;
${BRUIT3}
${FONDU}
void main(){ vUv = uv; vP = position; vK = couche; vec4 d = fondu(vec2(uv.x, 1. - uv.y)); vec3 q = position + normal * (smoothstep(.1, .85, d.r) * .34 + couche * .085);
  vec4 p = modelMatrix * vec4(q, 1.); vW = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FSF = `uniform sampler2D uData; uniform vec3 uPoudre; varying vec3 vN, vW, vP; varying vec2 vUv; varying float vK;
${LUM}
${BRUIT3}
${FONDU}
void main(){ vec2 q = vec2(vUv.x, 1. - vUv.y) + (vec2(b3(vP * 1.7), b3(vP * 1.7 + 11.)) - .5) * .06; vec4 d = fondu(q);
  float bio = d.r + (b3(vP * 1.9) - .5) * .30 * smoothstep(.02, .2, d.r); float la = smoothstep(.04, .35, bio); if (la < .01) discard;
  float n = b3(vP * 13. + vK * 7.3) * .65 + b3(vP * 31. + vK * 3.1) * .35; float mur = smoothstep(.15, .7, d.g);
  float a = smoothstep(.54 + vK * .028, .80 + vK * .028, n) * la * (.62 - .3 * mur) * (1. - vK * .09); if (a < .01) discard;
  vec3 c = mix(vec3(.98, .98, .94), uPoudre * 1.45, mur * .7); gl_FragColor = vec4(eclairer(c, normalize(vN)) * a, a); }`;
/* un demi-fruit (haut : sens 1, bas : −1), normales exactes : les deux moitiés se rejoignent sans couture */
function demiFruit(S, C, h, sens) { const n = C.length, K = 22, pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= K; j++) { const f = j / K * PI / 2, st = Math.sin(f), ct = Math.cos(f) * sens; for (let i = 0; i <= n; i++) { const [c, s, r] = C[i % n], R_ = r * S, x = c * R_ * st * .992, z = s * R_ * st * .992; pos.push(x, h + h * ct, z); const nx = c * st / R_, ny = ct / h, nz = s * st / R_, l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); uv.push(x / S + .5, .5 - z / S); } }
  for (let j = 0; j < K; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (sens < 0) idx.push(a, b + 1, a + 1, a, b, b + 1); else idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
/* le verre plat des portes et des flacons : teinte d'ambre, reflets en biais, buée et gouttelettes */
const FSV = `uniform float uBuee, uTemps, uAmbre; uniform vec2 uTaille; varying vec2 vUv; varying vec3 vN, vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 cm = vUv * uTaille; vec4 s = vec4(0.);
  #define SUR(k, a) { float a_ = clamp(a, 0., 1.); s = vec4((k) * a_, a_) + s * (1. - a_); }
  SUR(mix(vec3(1., .72, .28), vec3(.90, .97, 1.), 1. - uAmbre), mix(.05, .11, uAmbre));
  float d = (cm.x + cm.y * .55); float bord = min(min(cm.x, uTaille.x - cm.x), min(cm.y, uTaille.y - cm.y));
  float v = abs(dot(normalize(vN), normalize(cameraPosition - vW))); float g = d + (1. - v) * 30.;
  SUR(vec3(1.), .16 * smoothstep(0., .5, 1. - abs(mod(g, 96.) - 38.) / 6.) + .11 * smoothstep(0., .6, 1. - abs(mod(g, 96.) - 52.) / 2.));
  SUR(vec3(1., .97, .9), .42 * (1. - smoothstep(.15, .55, bord)));
  float brouille = br(cm * .12 + vec2(0., uTemps * .02)) * .6 + br(cm * .41) * .4;
  float pres = 1. - smoothstep(0., uTaille.x * .42 + 2., bord + (brouille - .5) * 9.);
  float voile = clamp(uBuee * 1.55 - .28 + pres * (.45 + uBuee) - (vUv.y - .3) * .35, 0., 1.) * (.62 + .55 * brouille);
  vec2 gg = cm * .9; vec2 id = floor(gg); vec2 c = .5 + (vec2(h(id), h(id + 9.)) - .5) * .7; float r = .10 + .24 * h(id + 4.); float dg = length(fract(gg) - c);
  float goutte = step(.72, h(id + 1.)) * step(r * .4, voile) * (1. - smoothstep(r - .06, r, dg));
  SUR(vec3(.95, .97, .98), min(.88, voile * .86));
  SUR(vec3(.55, .50, .42), goutte * .28 * smoothstep(r * .4, r, dg)); SUR(vec3(1.), goutte * .8 * (1. - smoothstep(.02, .09, length(fract(gg) - c + vec2(r * .35, -r * .35)))));
  gl_FragColor = s; }`;
const melange = (o) => Object.assign({ transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor }, o);

/* ═════════ formes des aliments : (u, v) de l'image → dessus en volume ═════════ */
const contour = (forme, cx, cy, n, max) => { const L = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a); let lo = 0, hi = max || .75; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; const u = cx + c * m, v = cy + s * m; if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && forme(u, v)) lo = m; else hi = m; } L.push([c, s, lo]); } return L; };
/* grille polaire : profil(t ∈ 0..1 du centre au bord) → hauteur ; rend { dessus, flanc } */
function dome(S, cx, cy, C, haut, profil, base, K) { K = K || 14; const n = C.length, pos = [], uv = [], idx = [];
  for (let j = 0; j <= K; j++) { const t = j / K; for (let i = 0; i <= n; i++) { const [c, s, r] = C[i % n], u = cx + c * r * t * .992, v = cy + s * r * t * .992; pos.push((u - .5) * S, base + haut * profil(t), (v - .5) * S); uv.push(u, 1 - v); } }
  for (let j = 0; j < K; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (haut < 0) idx.push(a, b + 1, a + 1, a, b, b + 1); else idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function flanc(S, cx, cy, C, y0, y1) { const n = C.length, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) { const [c, s, r] = C[i % n]; for (const [y, k] of [[y0, .93], [(y0 + y1) / 2, 1.0], [y1, .992]]) { const u = cx + c * r * k, v = cy + s * r * k; pos.push((u - .5) * S, y, (v - .5) * S); uv.push(cx + c * r * (y === y1 ? .992 : .965), 1 - (cy + s * r * (y === y1 ? .992 : .965))); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 3; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const boule = (t) => Math.sqrt(Math.max(0, 1 - t * t));
/* { dessus: [géométries texturées par l'image], flancs: [...], haut } */
function volumes(forme, S, sup) {
  const F = sup ? sup.forme : null, D = [], Fl = [];
  if (forme === 'pain') { const C = contour(F, .5, .5, 96), h = .11 * S; D.push(dome(S, .5, .5, C, .35, (t) => 1 - Math.pow(t, 8), h - .1)); Fl.push(flanc(S, .5, .5, C, .15, h - .08)); return { D, Fl, haut: h + .3, ton: [.92, .78, .60] }; }
  if (forme === 'fromage') { const C = contour(F, .5, .48, 96), h = .28 * S; D.push(dome(S, .5, .48, C, .25, (t) => 1 - Math.pow(t, 10), h - .1)); Fl.push(flanc(S, .5, .48, C, .15, h - .08)); return { D, Fl, haut: h + .2, ton: [.93, .86, .66] }; }
  if (forme === 'orange' || forme === 'tomate' || forme === 'citron') { const fin = forme !== 'tomate', C = contour(F, .5, .5, fin ? 96 : 64), r = (forme === 'citron' ? .34 : .485) * S, k = forme === 'tomate' ? .76 : forme === 'citron' ? .86 : .93, h = r * k;
    /* le tour adouci : un fruit n'a pas d'angles */
    for (let p = 0; p < 6; p++) { const r0 = C.map((q) => q[2]); C.forEach((q, i) => { q[2] = (r0[(i + C.length - 2) % C.length] + r0[(i + C.length - 1) % C.length] + r0[i] + r0[(i + 1) % C.length] + r0[(i + 2) % C.length]) / 5; }); }
    D.push(demiFruit(S, C, h, 1)); Fl.push(demiFruit(S, C, h, -1)); return { D, Fl, haut: 2 * h, ton: [.96, .93, .90] }; }
  if (forme === 'fraise') { for (const [u, v, r] of [[.27, .25, .2], [.72, .31, .21], [.45, .72, .23]]) { const C = contour(F, u, v, 40, r), h = r * S * .72; D.push(dome(S, u, v, C, h, (t) => Math.pow(boule(t), 1.3), h * .8)); Fl.push(dome(S, u, v, C, -h * .75, boule, h * .8)); } return { D, Fl, haut: 6, ton: [.82, .66, .6] }; }
  /* gélose (moisissure) et boîtes de bactéries : un disque de milieu */
  const r = forme === 'petri' ? .43 : .47, C = []; for (let i = 0; i < 72; i++) C.push([Math.cos(i / 72 * PI * 2), Math.sin(i / 72 * PI * 2), r]);
  D.push(dome(S, .5, .5, C, .12, (t) => 1 - Math.pow(t, 6), .75)); Fl.push(flanc(S, .5, .5, C, .12, .76)); return { D, Fl, haut: 1.1, ton: [.9, .82, .6] };
}

/* ═════════ la station ═════════ */
const ETUVE = PC.etuve = { PIECES, baseCultures: '../cultures/images/' };
const charger = (n, dossier) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = (PC.IMAGES && PC.IMAGES[n]) || ETUVE.baseCultures + dossier + '/' + n + '.webp'; });

ETUVE.monter = async (V, o) => {
  o = o || {}; const dire = o.dire || (() => {}), gl3 = V.gl, w = gl3.getContext();
  const ESP = R.CUM_ESPECES.liste, SUP = R.CUM_SUPPORTS.par;
  const P = E.place, S = { V, etat: 'fermee', porte: 0, porteVise: 0, T: 24, eau: 'humide', vitesse: 0, H: 0, buee: .22, tenu: null, coton: null, objets: {}, liste: [], pret: false, echantillons: [] };
  const VITESSES = [0, 1, 6, 24];
  S.VUE_FERMEE = { x: P.x - 7, y: 105, z: P.z + 34, dist: 194, az: .22, el: .255, champ: 52 };
  S.VUE_OUVERTE = { x: P.x - 8, y: 112, z: P.z + 26, dist: 188, az: .02, el: .22, champ: 52 };

  /* ── le meuble (GR) ── */
  V.poserObjet({ id: 'etuve', modele: 'pc-etuve', x: P.x, y: P.y, z: P.z });
  V.lampes.push({ x: P.x, y: 110, z: P.z + 55, r: 95, c: [1, .62, .26], f: .42 });

  /* ── la scène des choses réelles ── */
  const sc = new T3.Scene(), scP = new T3.Scene(), scV = new T3.Scene(), scD = new T3.Scene(), scB = new T3.Scene(), uTemps = { value: 0 }, uCuit = { value: 0 };
  const mat = (tex, mode, ton, chaud, o2) => new T3.ShaderMaterial(Object.assign({ uniforms: { uMap: { value: tex }, uMode: { value: mode }, uTon: { value: new T3.Vector3(...(ton || [1, 1, 1])) }, uChaud: chaud, uCuit, uBas: { value: 0 }, uAlpha: { value: 1 }, uTrou: { value: 0 }, uDos: { value: 0 } }, vertexShader: VS, fragmentShader: FS, side: T3.DoubleSide }, o2 || {}));
  const vitre = (tl, th, ambre) => new T3.ShaderMaterial(melange({ uniforms: { uBuee: { value: .2 }, uTemps, uAmbre: { value: ambre }, uTaille: { value: new T3.Vector2(tl, th) }, uDos: { value: 0 } }, vertexShader: VS, fragmentShader: FSV, side: T3.DoubleSide }));
  const vide = new T3.DataTexture(new Uint8Array([60, 50, 40, 255]), 1, 1); vide.needsUpdate = true;
  const nul = new T3.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); nul.needsUpdate = true;

  /* ── la verrerie : vrai verre de pc-verres ── */
  const boiteVerre = (r, h) => { const id = 'et-b' + r + '-' + h; if (!PC.verres[id]) PC.verres[id] = { id, profil: PC.verre.arrondi([[0, 0], [r, 0], [r, h]], [0, Math.min(1, h * .3), 0]), lisere: .2, forme: 'becher', h, r, bec: 0 }; const c = id + 'c'; if (!PC.verres[c]) PC.verres[c] = { id: c, profil: PC.verre.arrondi([[r + .35, 0], [r + .35, 1.5], [r - .5, 2.1], [0, 2.25]], [0, .7, .6, 0]), lisere: .02, forme: 'becher', h: 2.25, r: r + .35, bec: 0 }; return [id, c]; };
  const lotBoite = (r, h, parties) => { const [b, c] = boiteVerre(r, h), L = []; if (parties !== 'haut') L.push({ modele: b, x: 0, y: 0, z: 0 }); if (parties !== 'bas') L.push({ modele: c, x: 0, y: h - 1.1, z: 0 }); return PC.verre.lot(L, parties ? 48 : 24); };

  /* ── un flacon plat (cellules) et une fiole (levures) ── */
  const plan = (l, h, m, pos, rot) => { const q = new T3.Mesh(new T3.PlaneGeometry(l, h), m); q.position.set(...pos); if (rot) q.rotation.set(...rot); return q; };

  /* la peau calculée en volume (pores, cire, jamais étirée) et la moisissure en relief, lue dans la culture */
  function agrume(p, G) {
    const u = { uData: { value: nul }, uMap: { value: vide }, uPeau: { value: new T3.Vector3(...(p.forme === 'orange' ? [.93, .46, .05] : [.94, .76, .07])) }, uPoudre: { value: new T3.Vector3(.30, .50, .46) }, uChaud: p.chaud, uCuit };
    const m = (dessus) => new T3.ShaderMaterial({ uniforms: Object.assign({ uDessus: { value: dessus } }, u), vertexShader: VSA, fragmentShader: FSA, side: T3.DoubleSide });
    p.peau = u; const haut = m(1), bas = m(0); p.meshes.forEach((q, i) => { q.material = i < G.D.length ? haut : bas; });
    for (const q of p.duvets || []) p.g.remove(q); p.duvets = [];
    const voile = new T3.ShaderMaterial(melange({ uniforms: u, vertexShader: VSF, fragmentShader: FSF, side: T3.FrontSide }));
    for (const g of G.D) { const q = new T3.InstancedBufferGeometry(); q.index = g.index; for (const k of ['position', 'uv', 'normal']) q.setAttribute(k, g.attributes[k]); q.setAttribute('couche', new T3.InstancedBufferAttribute(new Float32Array([1, 2, 3, 4, 5, 6]), 1)); q.instanceCount = 4; const m = new T3.Mesh(q, voile); m.renderOrder = 1; m.visible = false; m.frustumCulled = false; p.g.add(m); p.duvets.push(m); }
    const queue = new T3.Group(), vert = mat(vide, 2, [.36, .44, .16], p.chaud), brun = mat(vide, 2, [.42, .32, .15], p.chaud);
    if (p.forme === 'orange') { for (let i = 0; i < 6; i++) { const f = new T3.Mesh(new T3.ConeGeometry(.42, 1.25, 4), vert); f.scale.z = .25; f.rotation.set(PI / 2 - .12, 0, 0); const b = new T3.Group(); f.position.z = .55; b.add(f); b.rotation.y = i / 6 * PI * 2; queue.add(b); } const t = new T3.Mesh(new T3.CylinderGeometry(.3, .42, .55, 10), brun); t.position.y = .2; queue.add(t); queue.position.set(.012 * p.S, G.haut - .02, .09 * p.S); }
    else { const t = new T3.Mesh(new T3.CylinderGeometry(.22, .55, 1.1, 10), vert); t.rotation.set(0, .55, -PI / 2); queue.add(t); queue.position.set(.40 * p.S, G.haut * .52, -.25 * p.S); }
    queue.traverse((q) => { q.frustumCulled = false; }); p.g.add(queue);
  }

  function creerPiece(d) {
    const [id, cl, x, z, forme, taille0, br0, bh0, ry] = d, G_ = 1.16, taille = taille0 * G_, br = br0 * (br0 > 12 ? 1.06 : 1.12), bh = bh0 > 12 ? bh0 * 1.12 : bh0, C = PC.ETUVE_CUITE.find((e) => e.id === id), supId = d[9] || (C && C.sup), sup = supId ? SUP[supId] : null;
    const p = { id, cl, x, z, forme, S: taille, br, bh, ry, sup, supId, genre: (C && C.genre) || 'moisi', chaud: { value: 1 }, g: new T3.Group(), v: new T3.Group(), lot: null, couvercle: 0, couvVise: 0, pos: { x: 0, y: 0, z: 0 }, tex: vide, aer: nul, sale: false, data: null, couverture: 0 };
    p.g.rotation.y = ry; p.v.rotation.y = ry; p.meshes = []; p.rx = forme === 'petri' || (forme === 'gelose') ? .62 : forme === 'pain' && cl >= 0 ? .42 : forme === 'fromage' ? .25 : 0; p.g.rotation.order = p.v.rotation.order = 'YXZ'; p.incl = p.rx;
    if (forme === 'flasque') {
      const l = 11, L = 13.5, h = 4.2;
      p.fond = mat(vide, 2, [.86, .42, .46], p.chaud); const sol = new T3.Mesh(new T3.PlaneGeometry(l - .6, L - .6), p.fond); sol.rotation.x = -PI / 2; sol.position.y = .35; sol.userData.sujet = 1; p.g.add(sol); p.meshes.push(sol);
      const milieu = mat(vide, 2, [.93, .30, .38], p.chaud, melange({})); milieu.uniforms.uAlpha.value = .34; const liq = new T3.Mesh(new T3.BoxGeometry(l - .4, 1.3, L - .4), milieu); liq.position.y = 1.05; liq.renderOrder = 1; p.v.add(liq);
      for (const [a, b, pos, rot] of [[l, L, [0, h, 0], [-PI / 2, 0, 0]], [l, h, [0, h / 2, L / 2], null], [l, h, [0, h / 2, -L / 2], null], [L, h, [l / 2, h / 2, 0], [0, PI / 2, 0]], [L, h, [-l / 2, h / 2, 0], [0, PI / 2, 0]]]) { const q = plan(a, b, vitre(a, b, 0), pos, rot); q.material.uniforms.uBuee.value = 0; q.renderOrder = 2; p.v.add(q); }
      const col = new T3.Mesh(new T3.CylinderGeometry(1.2, 1.5, 3, 20), mat(vide, 2, [.90, .93, .92], p.chaud, melange({}))); col.material.uniforms.uAlpha.value = .45; col.rotation.x = PI / 2 - .25; col.position.set(0, h - 1.2, -L / 2 - 1.3); col.renderOrder = 2; p.v.add(col);
      const bou = new T3.Mesh(new T3.CylinderGeometry(1.45, 1.45, 1.6, 20), mat(vide, 2, [.80, .30, .18], p.chaud)); bou.rotation.x = PI / 2 - .25; bou.position.set(0, h - .65, -L / 2 - 3.4); p.g.add(bou);
      p.haut = h + 2; p.rayon = 8;
    } else if (forme === 'fiole') {
      p.lot = PC.verre.lot([{ modele: 'erlen', x: 0, y: 0, z: 0, liquide: { t: [.90, .76, .46], n: .46 } }], 56);
      const niv = .46 * 15.8; p.mousse = new T3.InstancedMesh(new T3.SphereGeometry(1, 7, 5), new T3.ShaderMaterial({ uniforms: { uChaud: p.chaud, uCuit }, vertexShader: VS, fragmentShader: FSM }), 240); p.mousse.userData.sujet = 1; p.g.add(p.mousse); p.meshes.push(p.mousse);
      p.bulles = new T3.InstancedMesh(new T3.SphereGeometry(1, 8, 6), new T3.ShaderMaterial(melange({ uniforms: { uChaud: p.chaud, uCuit }, vertexShader: VS, fragmentShader: FSB })), 70); p.bg = new T3.Group(); p.bg.add(p.bulles); scB.add(p.bg); p.niv = niv;
      p.ballon = new T3.Mesh(new T3.LatheGeometry([[.5, 0], [.34, .22], [.5, .42], [.95, .8], [1.22, 1.3], [1.25, 1.75], [1.05, 2.2], [.65, 2.5], [.02, 2.62]].map((q) => new T3.Vector2(q[0], q[1])), 28), new T3.ShaderMaterial({ uniforms: { uChaud: p.chaud, uCuit }, vertexShader: VS, fragmentShader: FSR, side: T3.DoubleSide })); p.ballon.userData.sujet = 1; p.g.add(p.ballon); p.col = new T3.Mesh(new T3.CylinderGeometry(1.0, 1.9, 1.5, 24), p.ballon.material); p.g.add(p.col); p.n = 24; p.haut = 24; p.rayon = 8;
    } else {
      const G = volumes(forme, taille, sup); p.haut = G.haut; p.rayon = br;
      p.dessus = mat(vide, 0, null, p.chaud); p.cotes = mat(vide, 1, G.ton, p.chaud);
      for (const g of G.D) { const m = new T3.Mesh(g, p.dessus); m.userData.sujet = 1; p.g.add(m); p.meshes.push(m); }
      for (const g of G.Fl) { const m = new T3.Mesh(g, p.cotes); m.userData.sujet = 1; p.g.add(m); p.meshes.push(m); }
      if (p.genre === 'moisi') { p.duvet = new T3.ShaderMaterial(melange({ uniforms: { uAer: { value: nul }, uHaut: { value: .17 * taille / 22 }, uBoules: { value: 0 }, uTeinte: { value: new T3.Vector3(1, 1, 1) }, uChaud: p.chaud, uCuit }, vertexShader: VSD, fragmentShader: FSD, side: T3.DoubleSide }));
        for (const g of G.D) { const q = new T3.InstancedBufferGeometry(); q.index = g.index; for (const k of ['position', 'uv', 'normal']) q.setAttribute(k, g.attributes[k]); q.setAttribute('couche', new T3.InstancedBufferAttribute(new Float32Array([1, 2, 3, 4, 5, 6]), 1)); q.instanceCount = 4; const m = new T3.Mesh(q, p.duvet); m.renderOrder = 1; m.visible = false; p.g.add(m); (p.duvets = p.duvets || []).push(m); } }
      if (forme === 'orange' || forme === 'citron') agrume(p, G);
      p.lot = lotBoite(br, bh);
    }
    p.g.traverse((m) => { m.frustumCulled = false; }); if (p.bg) p.bg.traverse((m) => { m.frustumCulled = false; }); p.v.traverse((m) => { m.frustumCulled = false; }); sc.add(p.g); scP.add(p.v);
    S.objets[id] = p; S.liste.push(p);
    PC.objets.poser({ id: 'obj:' + id, genre: 'boite', lieu: 'etuve', modele: forme });
    return p;
  }
  PIECES.forEach(creerPiece);
  if (!PC.verres.erlen) throw new Error('pc-verres manque');

  /* ── les vitres des portes ── */
  const Po = E.porte, Vi = Po.vitre, vitres = [1, -1].map((s) => { const g = new T3.Group(); g.position.set(P.x - s * Po.charniere, 0, P.z + Po.z); const m = vitre(Vi.x1 - Vi.x0, Vi.y1 - Vi.y0, 1), q = plan(Vi.x1 - Vi.x0, Vi.y1 - Vi.y0, m, [s * (Vi.x0 + Vi.x1) / 2, (Vi.y0 + Vi.y1) / 2, 0]); q.frustumCulled = false; g.add(q); scV.add(g); return { g, m, s }; });
  /* le mercure du thermomètre */
  const mercure = new T3.Mesh(new T3.BoxGeometry(1.1, 1, .6), mat(vide, 2, [.86, .16, .12], { value: 0 })); mercure.frustumCulled = false; scD.add(mercure);

  /* ═════════ les images et le rendu des moisissures (CUR_RENDU, inchangé) ═════════ */
  dire(.1);
  const tailleT = 512, t = PC.prise.creer({ l: tailleT, h: tailleT }), N = 128;
  /* refait tel quel si la carte graphique oublie tout (« contexte:rendu ») */ let rendu = null, tArr = null, outils = false; const supports = {};
  const outiller = async (dire) => { outils = false;
  const prog = await PC.prise.compiler('#version 300 es\nout vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }', R.CU_GLSL); dire(.25);
  const faites = [];
  t.avec(() => { const P0 = Object.getPrototypeOf(w); w.createTexture = () => { const x = P0.createTexture.call(w); faites.push(x); return x; }; try { rendu = R.CUR_RENDU.creer(t, w, N); } finally { delete w.createTexture; } }, { programme: prog });
  tArr = faites[faites.length - 1];
  const txNoms = []; ESP.forEach((e) => txNoms.push(e.tex[0], e.tex[1])); txNoms.push('tx-duvet');
  const txImg = await Promise.all(txNoms.map((n) => charger(n, 'moisi')));
  for (let i = 0; i < txNoms.length; i++) { const e = ESP[i >> 1]; const im = txImg[i] || rendu.procedurale(e ? e.couleurs[i & 1] : '#ffffff', e ? 'poudre' : 'duvet', i + 1); t.avec(() => rendu.couche(i === txNoms.length - 1 ? rendu.indices.duvet : i, im)); if (i % 3 === 2) await PC.souffle(); }
  { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 4, 4); t.avec(() => { rendu.couche(rendu.indices.gouttes, c); rendu.finirTextures(); }); }
  dire(.45);
  /* une texture de support par aliment, gardée : on la relie avant chaque image */
  for (const id of ['pain-mie', 'pain-complet', 'orange', 'citron', 'fraise', 'tomate', 'fromage', 'gelose']) { const im = await charger(SUP[id].photo.split('/').pop().replace('.webp', ''), 'moisi'); t.avec(() => { const x = w.createTexture(); w.activeTexture(w.TEXTURE0); w.bindTexture(w.TEXTURE_2D, x); w.texImage2D(w.TEXTURE_2D, 0, w.RGBA8, w.RGBA, w.UNSIGNED_BYTE, im || rendu.procedurale(SUP[id].couleur, 'poudre', 3)); w.generateMipmap(w.TEXTURE_2D); w.texParameteri(w.TEXTURE_2D, w.TEXTURE_MIN_FILTER, w.LINEAR_MIPMAP_LINEAR); w.texParameteri(w.TEXTURE_2D, w.TEXTURE_WRAP_S, w.CLAMP_TO_EDGE); w.texParameteri(w.TEXTURE_2D, w.TEXTURE_WRAP_T, w.CLAMP_TO_EDGE); supports[id] = x; }); await PC.souffle(); }
  outils = true; }; await outiller(dire);
  dire(.6);
  /* la copie de la toile dans la texture de la boîte (avec réductions) */
  const camQ = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), scQ = new T3.Scene(), mQ = new T3.ShaderMaterial({ uniforms: { uMap: { value: t.texture } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 1.); }', depthTest: false, depthWrite: false });
  const quad = new T3.Mesh(new T3.PlaneGeometry(2, 2), mQ); quad.frustumCulled = false; scQ.add(quad);
  const cible = (taille) => new T3.WebGLRenderTarget(taille, taille, { depthBuffer: false, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter });
  let rtGrand = null;
  function peindre(p) {
    const d = p.data, grand = S.tenu === p, taille = grand ? 768 : 512;
    if (t.width !== taille) { t.width = taille; t.height = taille; }
    t.avec(() => {
      w.activeTexture(w.TEXTURE0); w.bindTexture(w.TEXTURE_2D, supports[p.supId]); w.activeTexture(w.TEXTURE4); w.bindTexture(w.TEXTURE_2D_ARRAY, tArr);
      rendu.majSim(d); rendu.cond = .25; rendu.dry = borne((1 - d.eau) * Math.min(1, d.h / 120), 0, 1); rendu.lite = 0; rendu.sel = [-1, -1]; rendu.vue.cx = .5; rendu.vue.cy = .5; rendu.vue.demi = .5;
      rendu.dessiner(performance.now(), p.sup);
    });
    let rt = grand ? (rtGrand = rtGrand || cible(768)) : (p.rt = p.rt || cible(512));
    gl3.setRenderTarget(rt); gl3.render(scQ, camQ); gl3.setRenderTarget(null);
    p.tex = rt.texture; p.dessus.uniforms.uMap.value = p.cotes.uniforms.uMap.value = rt.texture; if (p.peau) p.peau.uMap.value = rt.texture; p.ver = (p.ver || 0) + 1;
  }
  function recevoirMoisi(p, m) {
    p.data = m; p.couverture = m.couverture; p.sale = true; if (p.neuve) p.aGarder = true;
    if (!p.aerTex || p.aerTex.image.width !== m.N) { p.aerTex = new T3.DataTexture(m.f1, m.N, m.N); p.aerTex.magFilter = p.aerTex.minFilter = T3.LinearFilter; } else p.aerTex.image.data = m.f1; p.aerTex.needsUpdate = true; p.duvet.uniforms.uAer.value = p.aerTex;
    if (p.peau) { p.peau.uData.value = p.aerTex; const compte = {}; for (let i = 0; i < m.N * m.N; i += 7) if (m.sp[i]) compte[m.sp[i]] = (compte[m.sp[i]] || 0) + 1; const k = Object.keys(compte).sort((a, b) => compte[b] - compte[a])[0]; if (k) { const h = ESP[k - 1].couleurs[1]; p.peau.uPoudre.value.set(...[1, 3, 5].map((j) => parseInt(h.substr(j, 2), 16) / 255)); if (ESP[k - 1].id === 'penicillium') p.peau.uPoudre.value.set(.27, .48, .44); } }
    let voile = 0, boules = 0, orange = 0, pris = 0; for (let i = 0; i < m.N * m.N; i += 3) { if (m.f1[i * 4 + 2] > 24) voile++; const s = m.sp[i]; if (s) { pris++; if (ESP[s - 1].id === 'neurospora') orange++; } if (s && (ESP[s - 1].id === 'rhizopus' || ESP[s - 1].id === 'mucor')) boules++; }
    for (const q of p.duvets) q.visible = voile > 12; p.duvet.uniforms.uBoules.value = boules > 40 ? 1 : 0; p.duvet.uniforms.uTeinte.value.set(1, orange > pris / 2 ? .60 : 1, orange > pris / 2 ? .22 : 1);
  }
  const toiles = (p, bm) => { p.ver = (p.ver || 0) + 1; if (p.bm && p.bm.close) p.bm.close(); p.bm = bm; if (p.texC) p.texC.dispose(); const x = new T3.Texture(bm); x.flipY = false; x.colorSpace = T3.NoColorSpace; x.needsUpdate = true; x.anisotropy = 4; p.texC = x;
    if (p.forme === 'petri') { for (const m of [p.dessus, p.cotes]) { m.uniforms.uMap.value = x; } if (!p.retourne) { p.retourne = true; for (const q of p.meshes) { const a = q.geometry.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, 1 - a.getY(i)); a.needsUpdate = true; } } }
    else if (p.fond) { p.fond.uniforms.uMap.value = x; p.fond.uniforms.uMode.value = 3; p.fond.uniforms.uTrou.value = p.trou || 0; } };

  /* ═════════ le travailleur ═════════ */
  const noms = { 'gel-nutritive': 'cellules', 'gel-sang': 'cellules', 'gel-mh': 'cellules', 'col-creme': 'cellules', 'col-muqueuse': 'cellules', 'col-ridee': 'cellules', 'col-rouge': 'cellules' }, images = {};
  for (const n in noms) { const im = await charger(n, noms[n]); if (im) images[n] = await createImageBitmap(im); }
  const T = PC.cultures.demarrer(PC.ETUVE_CUITE, images); S.travail = T;
  let pret, attendu = null, depuis = 0, tour = 0, nSonde = 0; const sondes = new Map(); const tousPrets = new Promise((ok) => { pret = ok; });
  T.ecouter((m) => {
    if (m.t === 'moisi') { const p = S.objets[m.id]; if (p) recevoirMoisi(p, m); }
    else if (m.t === 'toile') { const p = S.objets[m.id]; if (p) { p.trou = m.trou || 0; toiles(p, m.bitmap); } }
    else if (m.t === 'levures') { const p = S.objets[m.id]; if (p) p.n = m.n; }
    else if (m.t === 'sonde') { const f = sondes.get(m.n); if (f) { sondes.delete(m.n); f(m.s); } }
    else if (m.t === 'gardee') ranger(m);
    else if (m.t === 'pret') pret();
    else if (m.t === 'erreur') { (R.err || (R.err = [])).push(m.m); console.error(m.m); pret(); }
    if (m.id === attendu) attendu = null;
  });
  await tousPrets; dire(.8);
  for (const p of S.liste) if (p.sale && p.data) { peindre(p); p.sale = false; await PC.souffle(); }

  /* ═════════ les places ═════════ */
  const clayette = [0, 0, 0, 0], clVise = [0, 0, 0, 0];
  const place = (p) => { const y = p.cl < 0 ? E.sol + 3.5 : E.clayettes[p.cl], dz = p.cl < 0 ? 0 : clayette[p.cl]; return W(p.x, y, p.z + dz); };
  S.PLACE_TENUE = { x: P.x - 2, y: 98, z: P.z + 92 };
  S.vueTenue = (p) => ({ x: S.PLACE_TENUE.x, y: S.PLACE_TENUE.y + Math.min(p.haut, 14) * .4, z: S.PLACE_TENUE.z, dist: (p.br || 9) * 3.1 + 8, az: 0, el: .62, champ: 40 });
  S.prendre = (p) => {
    if (S.tenu || S.porte < .8) return; S.tenu = p; p.t = 0; p.depart = { ...p.pos }; p.couvVise = 0; V.camera.viser(S.vueTenue(p), .9); if (p.br) { p.lotBas = lotBoite(p.br, p.bh, 'bas'); p.lotHaut = lotBoite(p.br, p.bh, 'haut'); } if (p.data) p.sale = true; PC.vu('obj:' + p.id); PC.bus.dire('pris', { id: 'obj:' + p.id }); if (S.surTenu) S.surTenu(p);
  };
  S.poser = () => { const p = S.tenu; if (!p) return; S.tenu = null; p.couvVise = 0; p.t = 0; p.depart = { ...p.pos }; p.retour = 1; if (p.data) { p.rt && (p.tex = p.rt.texture); p.sale = true; } V.camera.viser(S.VUE_OUVERTE, .9); PC.bus.dire('pose', { id: 'obj:' + p.id }); if (S.surTenu) S.surTenu(null); };
  S.ouvrir = (oui) => { if (S.tenu) S.poser(); S.porteVise = oui ? 1 : 0; V.camera.viser(oui ? S.VUE_OUVERTE : S.VUE_FERMEE, 1.1); if (oui) S.buee = 1.15; else for (let i = 0; i < 4; i++) clVise[i] = 0; PC.bus.dire('etuve', { porte: oui }); };
  S.tirer = (i) => { clVise[i] = clVise[i] ? 0 : 24; };
  S.regler = (k, v) => { if (k === 'T') S.T = borne(Math.round(v), 4, 45); else if (k === 'eau') S.eau = v; else if (k === 'vitesse') S.vitesse = (v + 4) % 4;
    if (k !== 'vitesse') T.vers({ t: 'cond', T: S.T, eau: S.eau, H: S.H }); PC.bus.dire('etuve', { [k]: S[k] }); };
  S.remise = () => { ecrire({}); if (S.tenu) S.poser(); for (const p of S.liste.filter((q) => q.neuve)) { sc.remove(p.g); scP.remove(p.v); if (p.bg) scB.remove(p.bg); delete S.objets[p.id]; S.liste.splice(S.liste.indexOf(p), 1); PC.objets.oter('obj:' + p.id); } S.H = 0; S.T = 24; S.eau = 'humide'; S.vitesse = 0; uCuit.value = 0; T.vers({ t: 'remise' }); };

  /* ── sa propre boîte ── */
  S.ensemencer = (supId, source, reprise) => {
    const libre = reprise ? reprise.lieu : LIBRES.findIndex((q, i) => !S.liste.some((p) => p.neuve && p.lieu === i)); if (libre < 0 || !LIBRES[libre]) return null;
    const id = 'et-mienne-' + libre, forme = supId === 'gelose' ? 'gelose' : supId === 'orange' ? 'orange' : 'pain', d = [id, 3, LIBRES[libre][0], LIBRES[libre][1], forme, supId === 'orange' ? 12.5 : supId === 'gelose' ? 15.5 : 12.5, supId === 'orange' ? 7.5 : supId === 'gelose' ? 8.4 : 9.6, supId === 'gelose' ? 3 : supId === 'orange' ? 13 : 5.5, 0, supId];
    const p = creerPiece(d); p.neuve = true; p.lieu = libre;
    if (reprise) T.vers({ t: 'reprendre', boite: reprise }); else { T.vers({ t: 'neuve', id, sup: supId }); T.vers({ t: 'semer', id, liste: semence(source, S.coton && S.coton.espece), u: .5, v: .5 }); } return p;
  };
  /* un second passage du coton, dans sa propre boîte */
  S.resemer = (id, u, v) => { if (S.coton && S.coton.source) T.vers({ t: 'semer', id, liste: semence(S.coton.source, S.coton.espece), u, v });
  };

  /* ── gardées d'une visite à l'autre (ce navigateur) ── */
  const CLE = 'paillasse.etuve.boites', lire = () => { try { return JSON.parse(R.localStorage.getItem(CLE)) || {}; } catch (x) { return {}; } }, ecrire = (o) => { try { R.localStorage.setItem(CLE, JSON.stringify(o)); } catch (x) { /* plein ou interdit : la boîte durera le temps de la visite */ } };
  let attenteG = 0;
  const garder = (dt) => { attenteG -= dt; if (attenteG > 0) return; const p = S.liste.find((q) => q.aGarder); if (!p) return; p.aGarder = false; attenteG = 1.5; T.vers({ t: 'garder', id: p.id }); };
  const ranger = (m) => { const p = S.objets[m.id]; if (!p || !p.neuve) return; const o = lire(); o[m.id] = { id: m.id, lieu: p.lieu, sup: m.sup, N: m.N, graine: m.graine, d: m.d, attend: m.attend }; ecrire(o); };

  /* ── prélever ── */
  S.sonder = (id, u, v) => new Promise((ok) => { const n = ++nSonde; sondes.set(n, ok); T.vers({ t: 'sonder', id, u, v, n }); });
  /* la pièce entière sous la loupe : l'objet tel qu'il est (espèce dominante, support, âge), à charger côté optique */
  S.pourLoupe = async (idObjet) => {
    const id = idObjet.replace(/^obj:/, ''), p = S.objets[id]; if (!p) return null; let s = null; for (const [u, v] of [[.5, .5], [.35, .4], [.65, .6], [.4, .68], [.66, .34]]) { s = await S.sonder(id, u, v); if (s) break; } if (!s) return null;
    const e = R.ECHANTILLON.creer({ nom: (R.CUM_ESPECES.par[s.espece] || {}).nom || s.espece, origine: { module: 'paillasse', ref: 'obj:' + id }, sujet: { genre: s.genre, espece: s.espece, part: 'piece' }, support: 'boite-petri', preparation: { montage: 'aucun', milieu: 'air', lamelle: false }, vue: { graine: 1 + (id.length * 977) % 997, forme: p.forme, support: p.supId || null, zones: [{ u: .5, v: .5, ageH: Math.round(s.ageH) }] } });
    R.ECHANTILLON.ranger(e); S.echantillons.push(e); PC.bus.dire('preleve', { id: 'obj:' + id, echantillon: e }); return e;
  };
  PC.prelever = async (idObjet, u, v) => {
    const id = idObjet.replace(/^obj:/, ''), p = S.objets[id]; if (!p) return null; const s = await S.sonder(id, u == null ? .5 : u, v == null ? .5 : v); if (!s) return null;
    const nom = (R.CUM_ESPECES.par[s.espece] || {}).nom || s.espece;
    const e = R.ECHANTILLON.creer({ nom: nom, origine: { module: 'paillasse', ref: 'obj:' + id }, sujet: { genre: s.genre, espece: s.espece, part: null }, support: 'lame', preparation: { montage: 'frais', epaisseur_um: 20, milieu: 'eau', lamelle: true },
      vivant: { etat: 'vivant', depuis: Date.now(), temperature_C: S.T, milieu: { nutriments: 1, pH: 7, O2: 1 }, populations: [{ espece: s.espece, N0: 200, doublement_min: 0, Nmax: 0, mobilite: 0 }], evenements: [] }, vue: { graine: 1 + Math.floor(u * 999) * 1000 + Math.floor(v * 999), zones: [{ u, v, ageH: Math.round(s.ageH) }] } });
    R.ECHANTILLON.ranger(e); S.echantillons.push(e); PC.bus.dire('preleve', { id: 'obj:' + id, echantillon: e }); return e;
  };

  /* ═════════ le doigt : ce qu'on vise ═════════ */
  const rayon = new T3.Raycaster();
  const viser = (px, py) => { const r = V.rayon(px, py); rayon.set(r.o.clone(), r.d.clone()); return rayon; };
  /* la surface touchée d'une pièce → (u, v) de la culture */
  S.viserPiece = (px, py) => {
    viser(px, py); const L = S.tenu ? [S.tenu] : S.liste; let mieux = null;
    for (const p of L) { p.g.updateMatrixWorld(true); const h = rayon.intersectObjects(p.meshes, false)[0]; if (h && (!mieux || h.distance < mieux.d)) { let u = .5, v = .5; if (h.uv && p.forme !== 'fiole' && p.forme !== 'flasque') { u = h.uv.x; v = p.retourne ? h.uv.y : 1 - h.uv.y; } mieux = { p, u, v, d: h.distance }; } }
    if (mieux) return mieux;
    /* sinon, la boîte la plus proche du doigt à l'écran */
    for (const p of L) { const c = p.pos, a = V.projeter(c.x, c.y + p.haut * .4, c.z), b = V.projeter(c.x + (p.rayon || 8), c.y + p.haut * .4, c.z); if (!a || !b) continue; const r = Math.max(24, Math.abs(b.x - a.x) * 1.1), d = Math.hypot(px - a.x, py - a.y); if (d < r && (!mieux || d / r < mieux.d)) mieux = { p, u: .5, v: .5, d: d / r }; }
    return mieux;
  };
  /* boutons, portes, clayettes : distances à l'écran */
  const ecran = (x, y, z) => V.projeter(x, y, z);
  S.cibles = (px, py) => {
    for (const [nom, x, r] of [['T', E.cadran.T, 10], ['H', E.cadran.H, 10], ['V', E.cadran.horloge, 11]]) { const q = W(x, 182, 37), a = ecran(q.x, q.y, q.z), b = ecran(q.x + r, q.y, q.z); if (a && b && Math.hypot(px - a.x, py - a.y) < Math.max(26, Math.abs(b.x - a.x))) return { genre: 'bouton', nom }; }
    viser(px, py);
    for (const v of vitres) { v.g.updateMatrixWorld(true); }
    const o = rayon.ray.origin, d = rayon.ray.direction;
    for (const s of [1, -1]) { const a = s * S.porte * -1.9, hx = P.x - s * Po.charniere, hz = P.z + Po.z, nx = Math.sin(a), nz = Math.cos(a), den = d.x * nx + d.z * nz; if (Math.abs(den) < 1e-4) continue; const k = ((hx - o.x) * nx + (hz - o.z) * nz) / den; if (k <= 0) continue;
      const lx = ((o.x + d.x * k - hx) * Math.cos(a) - (o.z + d.z * k - hz) * Math.sin(a)) * s, y = o.y + d.y * k; if (lx >= -1 && lx <= Po.l + 2 && y >= Po.y0 && y <= Po.y1) { if (S.porteVise === 0 || lx > Po.l * .12) return { genre: 'porte', s }; } }
    if (S.porte > .8) for (let i = 0; i < 4; i++) { const y = E.clayettes[i] - .8, z = P.z + 30.4 + clayette[i], a = ecran(P.x - 48, y, z), b = ecran(P.x + 48, y, z); if (a && b && px > a.x && px < b.x && Math.abs(py - (a.y + (b.y - a.y) * (px - a.x) / (b.x - a.x))) < 14) return { genre: 'clayette', i }; }
    return null;
  };

  /* ═════════ une image ═════════ */
  const m4 = new T3.Matrix4(), vq = new T3.Vector3(), qq = new T3.Quaternion(), sq = new T3.Vector3();
  let porteDite = -1, angle = 0;
  S.pas = (dt) => {
    uTemps.value += dt;
    S.porte += borne(S.porteVise - S.porte, -dt / .8, dt / .8);
    if (S.porte > .9) { S.H += VITESSES[S.vitesse] * dt; T.vers({ t: 'temps', H: S.H }); } else if (S.vitesse) { S.H += VITESSES[S.vitesse] * dt; T.vers({ t: 'temps', H: S.H }); }
    /* la buée : elle monte quand on ouvre, se retire ; elle revient avec l'humidité */
    const vise = (S.eau === 'humide' ? .2 : 0) + (S.T > 30 && S.eau === 'humide' ? .14 : 0) + (S.porte > .5 ? -.12 : .06);
    S.buee += (Math.max(0, vise) - S.buee) * (1 - Math.exp(-dt / 3.8));
    for (const v of vitres) { v.m.uniforms.uBuee.value = S.buee; v.g.rotation.y = v.s * doux(S.porte) * -1.9; }
    V.bouger('etuve', 'porteG', { x: 0, y: 0, z: 0, ry: -1.9 * doux(S.porte) }); V.bouger('etuve', 'porteD', { ry: 1.9 * doux(S.porte) });
    for (let i = 0; i < 4; i++) { clayette[i] += (clVise[i] - clayette[i]) * (1 - Math.exp(-dt / .14)); V.bouger('etuve', 'clayette' + i, { z: clayette[i] }); }
    V.bouger('etuve', 'knobT', { rz: -(S.T - 24.5) / 41 * 4.7 }); V.bouger('etuve', 'knobH', { rz: S.eau === 'sec' ? -1.1 : 1.1 });
    S.aig = (S.aig || 0) + dt * (S.vitesse ? [0, 1.6, 7, 17][S.vitesse] : .1047); V.bouger('etuve', 'aigL', { rz: -S.aig }); V.bouger('etuve', 'aigC', { rz: -S.aig / 12 - 2 });
    const hm = 2 + (S.T - 4) / 41 * 14; mercure.scale.y = hm; mercure.position.set(P.x + E.thermo.x - .4, 173.5 + hm / 2, P.z + 36.4);
    uCuit.value += ((S.T >= 44 && S.vitesse ? 1 : 0) - uCuit.value) * (1 - Math.exp(-dt / 6)) * (S.T >= 44 || uCuit.value < .2 ? 1 : 0);
    /* les pièces */
    for (const p of S.liste) {
      const but = S.tenu === p ? S.PLACE_TENUE : place(p);
      if (p.t != null && p.depart) { p.t = Math.min(1, p.t + dt / .8); const k = doux(p.t), a = p.depart; p.pos.x = mel(a.x, but.x, k); p.pos.y = mel(a.y, but.y, k) + Math.sin(PI * k) * 6; p.pos.z = mel(a.z, but.z, k) + Math.sin(PI * k) * (p.retour ? 6 : 14); if (p.t >= 1) { p.t = null; if (p.retour) { p.retour = 0; if (p.lotBas) { p.lotBas.detruire(); p.lotHaut.detruire(); p.lotBas = p.lotHaut = null; } } } } else { p.pos.x = but.x; p.pos.y = but.y; p.pos.z = but.z; }
      p.chaud.value += ((S.tenu === p ? .15 : 1) - p.chaud.value) * (1 - Math.exp(-dt / .3));
      p.couvercle += (p.couvVise - p.couvercle) * (1 - Math.exp(-dt / .16));
      p.incl += ((S.tenu === p ? p.rx * .35 : p.rx) - p.incl) * (1 - Math.exp(-dt / .2)); p.g.rotation.x = p.v.rotation.x = p.incl;
      p.leve = p.br ? Math.sin(Math.max(0, p.incl)) * p.br : 0;
      p.g.position.set(p.pos.x, p.pos.y + (p.br ? .2 : 0) + p.leve, p.pos.z); p.v.position.copy(p.g.position);
      for (const q of p.duvets || []) q.geometry.instanceCount = S.tenu === p ? 6 : 4;
      if (p.forme === 'fiole') levures(p);
    }
    surveiller(dt); garder(dt);
    /* une seule demande de culture à la fois : la boîte tenue une fois sur deux, les autres à tour de rôle */
    depuis += dt; if (depuis > 2) attendu = null;
    if (!attendu && depuis > .09) { let p; tour++; const neuf = S.liste.find((q) => q.neuve && q.couverture < .5); if (S.tenu && tour % 2) p = S.tenu; else if (neuf && tour % 3 === 0) p = neuf; else p = S.liste[(tour >> 1) % S.liste.length]; if (p) { attendu = p.id; depuis = 0; T.vers({ t: 'donne', id: p.id }); } }
  };
  function levures(p) {
    const act = borne((p.n - 10) / 160, .14, 1), t_ = uTemps.value, niv = p.niv, rn = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return s - Math.floor(s); };
    const poser = (mesh, i, x, y, z, r) => { m4.compose(vq.set(x, y, z), qq, sq.setScalar(r)); mesh.setMatrixAt(i, m4); };
    if (p.nMousse !== p.n) { p.nMousse = p.n; p.ver = (p.ver || 0) + 1; const R0 = PC.verre.rayon('erlen', niv) - .25;
      /* un chapeau de mousse serré : de petites bulles en dôme, quelques grosses, un liseré contre le verre */
      for (let i = 0; i < 240; i++) { const bord = i < 60, a = bord ? i / 60 * 6.283 + rn(i, 1) * .1 : rn(i, 1) * 6.283, d = bord ? R0 - .12 : Math.sqrt(rn(i, 2)) * (R0 - .25), h = bord ? rn(i, 3) * .3 : Math.pow(rn(i, 3), 1.6) * (.5 + act * 3) * (1 - d * d / (R0 * R0) * .8), r = .13 + Math.pow(rn(i, 4), 3) * .62; poser(p.mousse, i, Math.cos(a) * d, niv + h, Math.sin(a) * d, i < 90 + act * 150 ? r : 0); }
      p.mousse.instanceMatrix.needsUpdate = true;
      const g = .8 + act * 2.4; p.ballon.scale.set(g * .95, g * (.9 + act * .25), g * .95); p.ballon.rotation.z = -(1 - act) * .9; p.ballon.position.set((1 - act) * .6, 16.4, 0); p.col.position.set(0, 15.9, 0); }
    for (let i = 0; i < 70; i++) { const k = (rn(i, 5) + t_ * (.10 + .5 * act) * (.5 + rn(i, 6))) % 1, a = rn(i, 7) * 6.283 + Math.sin(t_ * 2 + i) * .08, d = Math.sqrt(rn(i, 8)) * (4.3 - k * 1.8); poser(p.bulles, i, Math.cos(a) * d, .5 + k * (niv - .6), Math.sin(a) * d, i < 24 + act * 46 ? .07 + .2 * rn(i, 9) * (.4 + k) : 0); }
    p.bulles.instanceMatrix.needsUpdate = true; p.bg.position.copy(p.g.position);
  }

  /* un lot de verres bâti à l'origine, posé là où est la boîte (tournée, inclinée) : l'œil est ramené dans son repère */
  /* (le nuanceur de pc-verres lit des positions de monde : c'est la caméra qu'on déplace à l'inverse de la boîte) */
  const inv = new T3.Matrix4(), camL = new T3.PerspectiveCamera(); camL.matrixAutoUpdate = false; camL.matrixWorldAutoUpdate = false;
  const dessinerLot = (lot, g, dy, double) => { g.updateMatrixWorld(true); inv.copy(g.matrixWorld); if (dy) inv.multiply(m4.makeTranslation(0, dy, 0)); inv.invert();
    camL.matrixWorld.multiplyMatrices(inv, V.persp.matrixWorld); camL.matrixWorldInverse.copy(camL.matrixWorld).invert(); camL.projectionMatrix.copy(V.persp.projectionMatrix); camL.projectionMatrixInverse.copy(V.persp.projectionMatrixInverse);
    const e = vq.copy(V.camera.oeil).applyMatrix4(inv); lot.px = Math.tan(V.persp.fov * PI / 360) / V.U.uEcran.value.y * PC.verre.U.uTrait.value * 1.25; lot.trier(e); lot.maille.geometry.setDrawRange(0, Infinity); rendre(lot.scene, camL, double); };
  /* ═════════ une pièce immobile n'est pas redessinée : elle est peinte avec le décor gardé du Grenier ═════════ */
  const doubles = new WeakMap(), enDouble = (m) => { let d = doubles.get(m); if (!d) { d = new T3.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite, depthTest: m.depthTest, blending: m.blending, blendSrc: m.blendSrc, blendDst: m.blendDst, blendEquation: m.blendEquation, fragmentShader: m.fragmentShader.replace('void main(){', 'layout(location = 1) out highp vec4 sortie2;\nvoid principal(){') + '\nvoid main(){ principal(); sortie2 = gl_FragColor; }' }); doubles.set(m, d); } return d; };
  const rendre = (scene, cam, double) => { if (!double) { gl3.render(scene, cam); return; } const R_ = []; scene.traverseVisible((q) => { if (q.isMesh) { R_.push([q, q.material]); q.material = enDouble(q.material); } }); gl3.render(scene, cam); for (const [q, m] of R_) q.material = m; };
  /* les contenus et leurs verres ; `choix(p)` : quelles pièces */
  const contenus = (choix, double) => {
    const oeil = V.camera.oeil, L = S.liste.filter(choix).map((p) => [Math.hypot(p.pos.x - oeil.x, p.pos.y - oeil.y, p.pos.z - oeil.z), p]).sort((x, y) => y[0] - x[0]);
    for (const p of S.liste) p.g.visible = p.v.visible = false; for (const q of L) q[1].g.visible = q[1].v.visible = true;
    rendre(sc, V.persp, double);
    for (const q of L) { const p = q[1]; if (p.forme === 'flasque') continue; if (p.lotBas && S.tenu === p) { dessinerLot(p.lotBas, p.g, 0, double); dessinerLot(p.lotHaut, p.g, doux(p.couvercle) * (p.bh + 7), double); } else if (p.lot) dessinerLot(p.lot, p.g, 0, double); }
    rendre(scP, V.persp, double);
  };
  /* GR peint son décor gardé dans sa propre cible : on y ajoute nos contenus au même instant */
  const peindreScene = gl3.render.bind(gl3); let dedans_ = false;
  gl3.render = (scene, cam) => { peindreScene(scene, cam); if (dedans_ || scene !== V.scene || !V.decorGarde.cible || gl3.getRenderTarget() !== V.decorGarde.cible) return;
    const q = V.projeter(P.x, 100, P.z + 20), o = V.camera.oeil; if (!q || q.x < -500 || q.x > (S.l || 1280) + 500 || Math.hypot(o.x - P.x, o.y - 100, o.z - P.z) > (ETUVE.portee || 420)) return;
    dedans_ = true; const masque = V.persp.layers.mask; V.persp.layers.set(0); contenus((p) => S.tenu !== p, true); V.persp.layers.mask = masque; dedans_ = false; };
  /* ce qui a changé dans les contenus immobiles depuis l'image précédente */
  /* une pièce qui bouge : tout de suite. Une culture qui a seulement poussé (le travailleur en renvoie une toutes les 100 ms) : les repousses sont groupées,
     une fois par 0,8 s. Refaire tout le décor gardé à chacune figeait l'horloge de l'étuve sur la tablette, et l'image restait en mode « on remue », moins fine. */
  let trace = '', lieu = '', depuisTrace = 9;
  const surveiller = (dt) => { let k = uCuit.value.toFixed(2) + (S.tenu ? S.tenu.id : ''), v = ''; for (const p of S.liste) if (p !== S.tenu) { k += '|' + p.pos.x.toFixed(1) + p.pos.y.toFixed(1) + p.pos.z.toFixed(1) + p.incl.toFixed(2) + p.chaud.value.toFixed(2) + (p.lot ? 1 : 0); v += '|' + (p.ver || 0); } depuisTrace += dt;
    if (k === lieu && (k + v === trace || depuisTrace < .8)) return; lieu = k; trace = k + v; depuisTrace = 0; V.perdreDecor(); };

  S.scenes = [sc, scP, scB, scD, scV]; ETUVE.portee = 760;
  /* tous les nuanceurs de l'étuve, et leurs variantes à deux faces du décor gardé, lancés ensemble et attendus sans bloquer : sinon chacun
     se compilait d'un bloc à sa première apparition, sous les yeux (1,3 s d'arrêt sur la tablette). Les couches de verre avec. */
  S.compiler = async () => {
    if (!gl3.compileAsync) return;
    const scenes = [...S.scenes]; for (const p of S.liste) for (const l of [p.lot, p.lotBas, p.lotHaut]) if (l && l.scene) scenes.push(l.scene);
    const P = [], lancer = () => { for (const s of scenes) P.push(gl3.compileAsync(s, V.persp)); };
    const av = gl3.getRenderTarget(); gl3.setRenderTarget((V.decorGarde && V.decorGarde.cible) || null);
    try {
      lancer();
      const R_ = []; for (const s of [sc, scP, ...scenes.slice(S.scenes.length)]) s.traverse((q) => { if (q.isMesh) { R_.push([q, q.material]); q.material = enDouble(q.material); } });
      try { for (const s of scenes) if (s !== scB && s !== scD && s !== scV) P.push(gl3.compileAsync(s, V.persp)); } finally { for (const [q, m] of R_) q.material = m; }
      if (PC.verre.compiler) P.push(PC.verre.compiler(gl3));
    } catch (e) { console.warn('étuve, nuanceurs', e.message); } finally { gl3.setRenderTarget(av); }
    await Promise.race([Promise.all(P).catch(() => {}), new Promise((ok) => setTimeout(ok, 9000))]);
  };
  /* vue de loin, pendant que la vue bouge : le contenu vient d'une vignette (PC.allege.vignettes), seules les vitres sont dessinées */
  S.cleLoin = () => (S.tenu || S.porte > .01 ? null : trace);
  S.peindreLoin = () => { const l = V.persp.layers.mask; contenus(() => true, false); gl3.render(scB, V.persp); V.persp.layers.mask = l; };
  /* la carte graphique a tout oublié : chaque culture se repeint (elles restaient noires) */ PC.bus.ecouter('contexte:rendu', () => { outils = false; outiller(() => {}).then(() => { for (const p of S.liste) if (p.data) p.sale = true; trace = lieu = ''; }).catch((e) => console.warn('étuve', e)); });
  S.vitrer = () => { const a = outils && S.liste.find((p) => p.sale && p.data); if (a) { a.sale = false; peindre(a); } placerCoton(); gl3.render(scD, V.persp); gl3.render(scV, V.persp); };
  S.dessiner = () => {
    /* une image de culture au plus par image d'écran */
    const a = !outils ? null : S.tenu && S.tenu.sale && S.tenu.data ? S.tenu : S.liste.find((p) => p.sale && p.data); if (a) { a.sale = false; peindre(a); }
    placerCoton();
    const garde = V.decorGarde.mode === 'garde';
    contenus((p) => (garde ? S.tenu === p : true), false);
    for (const p of S.liste) if (p.bg) p.bg.visible = !S.tenu || S.tenu === p;
    gl3.render(scB, V.persp); gl3.render(scD, V.persp); gl3.render(scV, V.persp);
  };

  /* ═════════ la desserte et le coton-tige ═════════ */
  const De = E.desserte, DP = De.place, dmonde = (q) => { const c = Math.cos(De.ry), s = Math.sin(De.ry); return { x: DP.x + q[0] * c + q[2] * s, y: DP.y + q[1], z: DP.z - q[0] * s + q[2] * c, r: q[3] }; };
  V.poserObjet({ id: 'desserte', modele: 'pc-desserte', x: DP.x, y: DP.y, z: DP.z, ry: De.ry });
  const coton = new T3.Group(); { const tige = new T3.Mesh(new T3.CylinderGeometry(.32, .32, 14, 8), mat(vide, 2, [.86, .72, .47], { value: 0 })); tige.position.y = 7; const bout = new T3.Mesh(new T3.SphereGeometry(1, 16, 12), mat(vide, 2, [.97, .96, .92], { value: 0 })); bout.scale.set(1, 1.55, 1); coton.add(tige, bout); coton.bout = bout; coton.rotation.z = -.75; coton.traverse((m) => { m.frustumCulled = false; }); coton.visible = false; scD.add(coton); }
  const TEINTES = { terre: [.42, .30, .2], poignee: [.66, .62, .45], tasse: [.85, .45, .36], raisin: [.55, .4, .55], culture: [.45, .55, .42], sain: [.86, .80, .66] };
  S.cotonPrendre = () => { S.coton = { source: null }; coton.visible = true; coton.bout.material.uniforms.uTon.value.set(.97, .96, .92); S.cotonAller(null); };
  S.cotonLacher = () => { S.coton = null; coton.visible = false; };
  S.cotonCharger = (source, espece) => { if (!S.coton) S.cotonPrendre(); S.coton.source = source; S.coton.espece = espece || null; coton.bout.material.uniforms.uTon.value.set(...(TEINTES[source] || TEINTES.culture)); PC.bus.dire('son', { nom: 'frotte' }); };
  /* le bout du coton suit le doigt, un peu devant ce qu'on vise ; sans doigt, il attend en bas à droite */
  S.cotonAller = (px, py) => { const l = S.l || R.innerWidth, h = S.h || R.innerHeight; if (px == null) { S.cotonX = l - 110; S.cotonY = h - 120; } else { S.cotonX = px; S.cotonY = py; } };
  const placerCoton = () => { if (!S.coton) return; const r = V.rayon(S.cotonX, S.cotonY), k = S.tenu ? V.camera.etat.dist * .7 : 100; coton.position.set(r.o.x + r.d.x * k, r.o.y + r.d.y * k, r.o.z + r.d.z * k); coton.scale.setScalar(k / 100 * (S.tenu ? 1.2 : 1)); };
  /* ce que touche le doigt sur la desserte */
  S.surDesserte = (px, py) => { if (S.tenu) return null; let mieux = null; const essai = (genre, nom, q) => { const m = dmonde(q), a = V.projeter(m.x, m.y, m.z), b = V.projeter(m.x + m.r, m.y, m.z); if (!a || !b) return; const r = Math.max(24, Math.abs(b.x - a.x)), d = Math.hypot(px - a.x, py - a.y) / r; if (d < 1 && (!mieux || d < mieux.d)) mieux = { genre, nom, d, m }; };
    for (const n in De.sources) essai('source', n, De.sources[n]); for (const n in De.supports) essai('support', n, De.supports[n]); essai('cotons', 'cotons', De.cotons); essai('chiffon', 'chiffon', De.chiffon); return mieux; };

  /* les boîtes semées lors d'une visite précédente reprennent leur place */
  for (const b of Object.values(lire())) { const p = S.ensemencer(b.sup, null, b); if (p) p.neuve = true; }

  /* le meuble au départ */
  V.camera.viser(S.VUE_FERMEE, 0);
  PC.station('etuve', { vues: { etuve: S.VUE_FERMEE, clayette: S.VUE_OUVERTE }, entrer() { V.camera.viser(S.VUE_FERMEE, 1); }, quitter() { S.ouvrir(false); }, pas: S.pas, image: S.dessiner });
  PC.pas.ajouter(S.pas); S.pas(.016); S.pret = true; S.rendu = rendu; dire(1);
  return S;
};
})(typeof window !== 'undefined' ? window : globalThis);
