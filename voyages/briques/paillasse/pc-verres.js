/* Paillasse & Compagnie · pc-verres.js : la verrerie. Du vrai verre : on voit le décor, les liquides et les autres verres au travers. Trait fin et reflets dessinés par-dessus.
 *
 *  PC.verres[modele] = { profil: [[r, y]…] (paroi, de bas en haut, cm), lisere (rayon du bourrelet du col), capacite_mL, bec, forme (vocabulaire LBFX), h, r }
 *  L = PC.verre.lot(poses)       toute une rangée de verres au repos en UN maillage : L.trier(oeil), L.dessiner(V, 'derriere' | 'devant' | 'tout', distance)
 *     pose : { modele, x, y, z, rx, ry, rz, ech, matiere: 'clair'|'ambre', liquide: { t: [r,v,b] (couleur traversée, 0 à 1), n: niveau 0 à 1 (hauteur), y: niveau en cm du monde } }
 *  PC.verre.regler({ trait, encre })          épaisseur du trait en points d'écran (1,3 ; 3 au repaire) et sa couleur
 *  PC.verre.rayon(modele, y)                  rayon intérieur à la hauteur y (cm, repère du verre)
 *  PC.verre.section(pose, niveau) → [[x, z]…] contour du plan d'eau (le verre peut être penché)
 *  PC.verre.GLSL                              les mêmes reflets et le même trait, pour un verre à part (celui de la réaction)
 *  Un seul mélange (couleur prémultipliée, ONE / 1 − alpha), profondeur testée jamais écrite : dos, liquide, plan d'eau, face, verre par verre, du fond vers l'œil. Aucune copie d'écran.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, PI = Math.PI, sin = Math.sin, cos = Math.cos;

/* ═════════ les profils ═════════ */
const arrondi = (pts, rayons, n) => { /* ligne brisée → ligne à congés */ const S = [pts[0]]; n = n || 5; for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], r0 = rayons[i] || 0; if (!r0) { S.push(b); continue; } const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), d = Math.min(r0, lu * .49, lv * .49), p = [b[0] + u[0] / lu * d, b[1] + u[1] / lu * d], q = [b[0] + v[0] / lv * d, b[1] + v[1] / lv * d]; for (let k = 0; k <= n; k++) { const t = k / n, s = 1 - t; S.push([p[0] * s * s + b[0] * 2 * s * t + q[0] * t * t, p[1] * s * s + b[1] * 2 * s * t + q[1] * t * t]); } } S.push(pts[pts.length - 1]); return S; };
const ballon = (Rb, H, rc, plat) => { /* sphère à fond un peu plat, congé vers le col */ const p = [[0, 0], [plat * .8, 0]], a0 = -Math.acos(plat / Rb), yc = Math.sqrt(Rb * Rb - plat * plat), a1 = Math.acos((rc + 1.0) / Rb); for (let i = 0; i <= 22; i++) { const a = a0 + (a1 - a0) * i / 22; p.push([cos(a) * Rb, yc + sin(a) * Rb]); } const [rx, ry] = p[p.length - 1]; for (let k = 1; k <= 5; k++) { const t = k / 5; p.push([rx + (rc - rx) * (1 - (1 - t) * (1 - t)), ry + 1.05 * t * t + 1.05 * t]); } p.push([rc, H - .5]); p.push([rc + .12, H]); return p; };
const MOD = PC.verres = {
  ballon: { profil: ballon(7.6, 24, 1.75, 2.9), forme: 'ballon', bec: 0, lisere: .34 },
  'ballon-petit': { profil: ballon(5.2, 16, 1.4, 2), forme: 'ballon', bec: 0, lisere: .28 },
  erlen: { profil: arrondi([[0, 0], [5.4, 0], [1.75, 11.6], [1.75, 15.4], [1.9, 15.8]], [0, 1.1, 1.8, 0, 0]), forme: 'erlenmeyer', bec: 1, lisere: .3 },
  'erlen-petit': { profil: arrondi([[0, 0], [4.3, 0], [1.5, 8.2], [1.5, 11.2], [1.65, 11.6]], [0, .9, 1.4, 0, 0]), forme: 'erlenmeyer', bec: 1, lisere: .26 },
  becher: { profil: arrondi([[0, 0], [3.7, 0], [3.7, 9.8], [3.95, 10.3]], [0, .8, .5, 0]), forme: 'becher', bec: 1, lisere: .22 },
  'becher-haut': { profil: arrondi([[0, 0], [2.9, 0], [2.9, 9], [3.1, 9.4]], [0, .7, .5, 0]), forme: 'becher', bec: 1, lisere: .2 },
  tube: { profil: (() => { const p = []; for (let i = 0; i <= 7; i++) { const a = -PI / 2 + PI / 2 * i / 7; p.push([Math.max(0, cos(a) * .95), .95 + sin(a) * .95]); } p.push([.95, 11.4], [1.05, 11.8]); return p; })(), forme: 'tube', bec: 0, lisere: .16 },
  flacon: { profil: arrondi([[0, 0], [2.6, 0], [2.6, 7.4], [1.35, 9.2], [1.35, 10.8], [1.5, 11.2]], [0, .5, 1.4, .7, 0, 0]), forme: 'flacon', bec: 0, lisere: .3 },
  'flacon-petit': { profil: arrondi([[0, 0], [1.9, 0], [1.9, 5], [1.05, 6.3], [1.05, 7.5], [1.2, 7.8]], [0, .4, 1, .5, 0, 0]), forme: 'flacon', bec: 0, lisere: .24 },
  eprouvette: { profil: arrondi([[0, 0], [4, 0], [4, .7], [1.9, 1.3], [1.9, 23], [2.2, 23.6]], [0, .3, .3, .4, .5, 0]), forme: 'eprouvette', bec: 1, lisere: .2 },
  cristallisoir: { profil: arrondi([[0, 0], [7, 0], [7, 5.2], [7.2, 5.6]], [0, 1, .3, 0]), forme: 'cristallisoir', bec: 1, lisere: .24 },
};
const volume = (p) => { let v = 0; for (let i = 1; i < p.length; i++) { const [a, y0] = p[i - 1], [b, y1] = p[i]; v += PI * (y1 - y0) * (a * a + a * b + b * b) / 3; } return v; };
for (const k in MOD) { const m = MOD[k]; m.id = k; m.h = m.profil[m.profil.length - 1][1]; m.capacite_mL = Math.round(volume(m.profil.filter((q) => q[1] < m.h * .8)) / 10) * 10; m.r = Math.max(...m.profil.map((q) => q[0])); }
const EP = .16; /* épaisseur de la paroi */
const rayon = (modele, y) => { const p = MOD[modele].profil; if (y < EP || y > MOD[modele].h) return 0; for (let i = 1; i < p.length; i++) if (p[i][1] >= y && p[i][1] > p[i - 1][1]) { const f = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return Math.max(0, p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f - EP); } return 0; };

/* ═════════ pose → matrice (la même que GR.matrice) ═════════ */
const mat = (o) => { const a = o.rx || 0, b = o.ry || 0, c = o.rz || 0, e = o.ech || 1, cx = cos(a), sx = sin(a), cy = cos(b), sy = sin(b), cz = cos(c), sz = sin(c); return [(cy * cz + sy * sx * sz) * e, (cz * sy * sx - cy * sz) * e, cx * sy * e, o.x || 0, cx * sz * e, cx * cz * e, -sx * e, o.y || 0, (cy * sx * sz - cz * sy) * e, (sy * sz + cy * cz * sx) * e, cx * cy * e, o.z || 0]; };
const pt = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
const dir = (m, e, x, y, z) => [(m[0] * x + m[1] * y + m[2] * z) / e, (m[4] * x + m[5] * y + m[6] * z) / e, (m[8] * x + m[9] * y + m[10] * z) / e];
const inverse = (m, e, X, Y, Z) => { const x = X - m[3], y = Y - m[7], z = Z - m[11], k = 1 / (e * e); return [(m[0] * x + m[4] * y + m[8] * z) * k, (m[1] * x + m[5] * y + m[9] * z) * k, (m[2] * x + m[6] * y + m[10] * z) * k]; };
const dedans = (o, m, x, y, z) => { const q = inverse(m, o.ech || 1, x, y, z), r = rayon(o.modele, q[1]); return r > 0 && q[0] * q[0] + q[2] * q[2] < r * r; };
/* le plan d'eau d'un verre, même penché : contour en étoile autour d'un point intérieur */
const section = (o, Y, n) => { n = n || 40; const m = mat(o), M = MOD[o.modele], e = o.ech || 1; let c = null, best = -1; const essai = (x, z) => { if (!dedans(o, m, x, Y, z)) return; let d = 1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; let r = 0; while (r < 14 && dedans(o, m, x + cos(a) * r, Y, z + sin(a) * r)) r += .25; d = Math.min(d, r); } if (d > best) { best = d; c = [x, z]; } };
  if (!o.rx && !o.rz) essai(m[3], m[11]); else for (let i = 0; i <= 24; i++) for (let j = -3; j <= 3; j++) { const q = pt(m, M.r * j / 3.4, M.h * i / 24, 0); essai(q[0], q[2]); }
  if (!c) return null; const S = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; let r = 0; const d = [cos(a), sin(a)]; while (r < 30 * e && dedans(o, m, c[0] + d[0] * r, Y, c[1] + d[1] * r)) r += .2; let a0 = Math.max(0, r - .2), b0 = r; for (let k = 0; k < 7; k++) { const t = (a0 + b0) / 2; if (dedans(o, m, c[0] + d[0] * t, Y, c[1] + d[1] * t)) a0 = t; else b0 = t; } S.push([c[0] + d[0] * a0, c[1] + d[1] * a0]); } S.centre = c; return S; };

/* ═════════ nuanceur ═════════ */
const COMMUN = `
float dist2bord(float f){ float g = f * f * .5; return g / max(fwidth(g), 1e-6); }         /* distance au contour, en points d'écran : 1 - sin est linéaire là où f ne l'est pas */
float plage(float a, float b, float w, float x){ return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
vec4 sur(vec4 c, vec3 k, float a){ return vec4(k * a, a) + c * (1. - a); }                /* pose une couche (prémultipliée) */
/* reflets au pinceau : n = normale dans le repère de l'œil ; droit = 1 sur un tube ou un cône, 0 sur une boule ; h = hauteur dans le verre */
float reflets(vec3 n, float droit, float h){
  float r = length(n.xy), a = atan(n.y, -n.x), wr = max(fwidth(r), .004) * 1.1, wn = max(fwidth(n.x), .004) * 1.1, s = 0.;   /* a = 0 à gauche, positif vers le haut */
  float ep = .055 * sqrt(max(0., 1. - pow(abs(a - .52) / .74, 2.))); s += plage(.735 - ep, .735 + ep, wr, r) * step(.001, ep) * .92;            /* grand trait sur l'épaule gauche */
  ep = .030 * sqrt(max(0., 1. - pow(abs(a + .44) / .13, 2.)));       s += plage(.735 - ep, .735 + ep, wr, r) * step(.001, ep) * .85;            /* sa touche, dessous */
  float b = atan(n.y, n.x); ep = .022 * sqrt(max(0., 1. - pow(abs(b + .62) / .55, 2.))); s += plage(.80 - ep, .80 + ep, wr, r) * step(.001, ep) * .60;   /* rebond à droite, en bas */
  float d = plage(-.80, -.60, wn, n.x) * (plage(.10, .60, .012, h) + plage(.645, .70, .012, h)) * .82 + plage(.66, .74, wn, n.x) * plage(.12, .78, .012, h) * .42;
  return mix(s, d, droit); }
`;
const VS = `
attribute vec3 aN; attribute vec4 aT; attribute vec4 aI; varying vec3 vN, vV; varying vec4 vT, vI; varying float vY;
void main(){ vec4 p = viewMatrix * vec4(position, 1.); vN = mat3(viewMatrix) * aN; vV = -p.xyz; vT = aT; vI = aI; vY = position.y; gl_Position = projectionMatrix * p; }`;
/* aI = (couche, droit, h, niveau du monde) ; aT = couleur traversée, matière (ambre) */
const FS = `
precision highp float; varying vec3 vN, vV; varying vec4 vT, vI; varying float vY; uniform float uTrait; uniform vec3 uEncre;
${COMMUN}
void main(){
  vec3 N = normalize(vN), V = normalize(vV); bool dos = dot(N, V) < 0.; if (dos) N = -N; float f = max(dot(N, V), 0.), d = dist2bord(f); int c = int(vI.x + .5); vec4 s = vec4(0.);
  if (c == 0) { if (!dos) discard; /* le dos : on le devine */
    s = sur(s, vec3(.93, .98, 1.), .05); s = sur(s, uEncre, (1. - smoothstep(uTrait * .6, uTrait * .6 + 1., d)) * .40); s = sur(s, vec3(1.), reflets(vec3(-N.x, N.y, N.z), vI.y, vI.z) * .12); }
  else if (c == 1) { if (dos || vY > vI.w) discard; /* le liquide : couleur par l'épaisseur traversée ; sombre au bord, clair au fond, à l'opposé du jour */
    float ep = mix(.45, 1.25, f); vec3 T = pow(max(vT.rgb, vec3(.01)), vec3(ep)); T = mix(T, sqrt(T), .55 * smoothstep(.35, .95, dot(N, normalize(vec3(.30, -.62, .72)))));
    float m = min(T.r, min(T.g, T.b)); s = vec4((T - m) * .97 + m * .05, 1. - m); s = sur(s, vT.rgb * vT.rgb * .55, (1. - smoothstep(.10, .34, f)) * .45);
    float lv = (vI.w - vY) / max(fwidth(vY), 1e-4); s = sur(s, vec3(1.), plage(.6, 2.2, .5, lv) * .55); }
  else if (c == 2) { /* le plan d'eau, vu un peu d'en haut */
    vec3 T = sqrt(vT.rgb); s = vec4(T * .55 + .02, .60); float e = vI.z / max(fwidth(vI.z), 1e-4); s = sur(s, vec3(1.), .34 * smoothstep(.45, .9, vI.z)); s = sur(s, vT.rgb * .55, (1. - smoothstep(.8, 1.8, e)) * .75); }
  else if (c == 3) { if (dos) discard; /* la face : le trait, l'épaisseur du verre, les reflets */
    s = sur(s, vec3(.90, .97, 1.), .045); float ho = 1. - f; s = sur(s, vec3(.95, .99, 1.), .20 * smoothstep(.45, .85, ho)); float g = f * f * .5, wg = fwidth(g);
    s = sur(s, uEncre, .30 * plage(.052, .052 + wg * 1.1, wg * .6, g) * smoothstep(4., 9., .052 / max(wg, 1e-5))); s = sur(s, vec3(1.), .75 * plage(uTrait * .5 + .3, uTrait * .5 + 1.7, .5, d));
    s = sur(s, vec3(1.), reflets(N, vI.y, vI.z)); if (vT.a > .5) s = sur(s, vec3(.42, .20, .06), .52 * (1. - .3 * s.a)); }
  else if (c == 5) s = vec4(uEncre, 1.) * .90;
  else { /* le bourrelet du col */ vec3 k = mix(vec3(.80, .88, .91), vec3(1.), smoothstep(.55, .9, dot(N, normalize(vec3(-.5, .75, .45))))); if (vT.a > .5) k *= vec3(.62, .38, .18); s = sur(s, k, .62); s = sur(s, uEncre, 1. - smoothstep(uTrait - .4, uTrait + .6, d)); if (dos) s *= .4; }
  gl_FragColor = s;
}`;

/* ═════════ le trait : la vraie silhouette, calculée, posée en ruban (jamais d'escalier) ═════════
 * Sur un solide de révolution, N · (œil − P) = 0 donne pour chaque hauteur deux angles symétriques autour de la direction de l'œil. */
const KS = 46;
const affine = (p) => { /* profil resserré, avec normales qui tournent dans les congés et les arêtes */ const S = []; for (let j = 0; j < p.length - 1; j++) { const a = p[j], b = p[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue; const n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (S.length) { const q = S[S.length - 1], c = q[2] * n[0] + q[3] * n[1]; if (c < .995) for (let k = 1; k < 4; k++) { const t = k / 4, x = q[2] * (1 - t) + n[0] * t, y = q[3] * (1 - t) + n[1] * t, m = Math.hypot(x, y) || 1; S.push([a[0], a[1], x / m, y / m]); } } S.push([a[0], a[1], n[0], n[1]], [b[0], b[1], n[0], n[1]]); } return S; };
const silhouette = (b, oeil, px, A, I) => { /* remplit A.p à partir de b.vs (4·KS sommets) */ const P = b.prof, m = b.m, e = b.e, E = inverse(m, e, oeil.x, oeil.y, oeil.z), H = Math.hypot(E[0], E[2]), w0 = Math.atan2(E[0], E[2]), L = []; let av = null;
  const c = (q) => (Math.abs(q[2]) < 1e-4 ? (q[3] * (E[1] - q[1]) > 0 ? -9 : 9) * -1 : (q[2] * q[0] - q[3] * (E[1] - q[1])) / (q[2] * H)); const val = (q) => { const k = c(q); return q[2] < 0 ? NaN : k; };
  for (const q of P) { const k = val(q); if (k >= -1 && k <= 1 && q[0] > 0) { if (av && av.hors) { let a = av.q, z = q; for (let i = 0; i < 9; i++) { const h = [0, 1, 2, 3].map((t) => (a[t] + z[t]) / 2), kh = val(h); if (kh >= -1 && kh <= 1) z = h; else a = h; } const kz = val(z); L.push([z[0], z[1], kz > 0 ? 0 : PI]); } L.push([q[0], q[1], Math.acos(k)]); av = { q }; } else av = { q, hors: 1 }; }
  const n = L.length, dw = px; let k = b.vs * 3; const pos = (l, s) => pt(m, Math.sin(w0 + s * l[2]) * l[0], l[1], Math.cos(w0 + s * l[2]) * l[0]);
  for (const s of [-1, 1]) for (let i = 0; i < KS; i++) { const f = n ? i / (KS - 1) * (n - 1) : 0, i0 = Math.min(n - 1, Math.floor(f)), g = f - i0, a = L[i0] || [0, 0, 0], z = L[Math.min(n - 1, i0 + 1)] || a; const q = pos([a[0] + (z[0] - a[0]) * g, a[1] + (z[1] - a[1]) * g, a[2] + (z[2] - a[2]) * g], s); b.tmp[i] = q; if (i === KS - 1) for (let j = 0; j < KS; j++) { const u = b.tmp[Math.max(0, j - 1)], v = b.tmp[Math.min(KS - 1, j + 1)], o = b.tmp[j], t = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], w = [oeil.x - o[0], oeil.y - o[1], oeil.z - o[2]], x = t[1] * w[2] - t[2] * w[1], y = t[2] * w[0] - t[0] * w[2], c_ = t[0] * w[1] - t[1] * w[0], d = Math.hypot(...w), h = n ? dw * d / (Math.hypot(x, y, c_) || 1) : 0; A[k++] = o[0] + x * h; A[k++] = o[1] + y * h; A[k++] = o[2] + c_ * h; A[k++] = o[0] - x * h; A[k++] = o[1] - y * h; A[k++] = o[2] - c_ * h; } } };

/* ═════════ un lot de verres au repos ═════════ */
const U = { uTrait: { value: 1.3 }, uEncre: { value: null } }; let M3 = null;
const melange = (o) => Object.assign({ transparent: true, depthWrite: false, blending: R.THREE.CustomBlending, blendSrc: R.THREE.OneFactor, blendDst: R.THREE.OneMinusSrcAlphaFactor, blendEquation: R.THREE.AddEquation }, o);
const matiere = () => { const T = R.THREE; if (!U.uEncre.value) U.uEncre.value = new T.Vector3(.23, .22, .235); return M3 = M3 || new T.ShaderMaterial(melange({ uniforms: U, vertexShader: VS, fragmentShader: FS, side: T.DoubleSide })); };
const batir = (o, max) => { const COTES = Math.min(max, MOD[o.modele].r * (o.ech || 1) < 1.3 ? 18 : MOD[o.modele].r * (o.ech || 1) < 3.2 ? 28 : 40); /* un verre → sommets + une liste d'indices par couche, dans l'ordre dos, liquide, eau, face */
  const M = MOD[o.modele], p = M.profil, m = mat(o), e = o.ech || 1, S = { p: [], n: [], t: [], i: [] }, C = [[], [], [], []], q = o.liquide, amb = o.matiere === 'ambre' ? 1 : 0, T = q ? q.t : [1, 1, 1];
  const som = (P, N, c, dr, h, k) => { S.p.push(P[0], P[1], P[2]); S.n.push(N[0], N[1], N[2]); S.t.push(T[0], T[1], T[2], amb); S.i.push(c, dr, h, k); return S.p.length / 3 - 1; };
  let niv = -1e3; if (q) niv = q.y != null ? q.y : m[7] + q.n * M.h * m[5];
  const droit = (j) => (M.forme !== 'ballon' || p[j][1] > M.r * 2.02 ? 1 : 0);
  const nap = (couche, k, liste) => { const base = S.p.length / 3; for (let j = 0; j < p.length; j++) { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l; for (let i = 0; i <= COTES; i++) { const w = i / COTES * PI * 2, s = sin(w), c = cos(w), r = Math.max(0, p[j][0] - k); som(pt(m, s * r, p[j][1] + (j < 2 ? k : 0), c * r), dir(m, e, s * nx, ny, c * nx), couche, droit(j), p[j][1] / M.h, niv); } }
    for (let j = 0; j < p.length - 1; j++) for (let i = 0; i < COTES; i++) { const a = base + j * (COTES + 1) + i; liste.push(a, a + 1, a + COTES + 2, a, a + COTES + 2, a + COTES + 1); } };
  const tore = (r, y, g, liste) => { const base = S.p.length / 3, K = 6; for (let i = 0; i <= COTES; i++) for (let j = 0; j <= K; j++) { const w = i / COTES * PI * 2, v = j / K * PI * 2, s = sin(w), c = cos(w), R_ = r + cos(v) * g; som(pt(m, s * R_, y + sin(v) * g * .8, c * R_), dir(m, e, s * cos(v), sin(v), c * cos(v)), 4, 1, .5, 0); } for (let i = 0; i < COTES; i++) for (let j = 0; j < K; j++) { const a = base + i * (K + 1) + j; liste.push(a, a + K + 1, a + K + 2, a, a + K + 2, a + 1); } };
  nap(0, 0, C[0]); if (q) nap(1, EP, C[1]);
  if (q) { const L = section(o, niv, 48) || Object.assign(Array.from({ length: 48 }, () => [m[3], m[11]]), { centre: [m[3], m[11]] }); { const c0 = som([L.centre[0], niv, L.centre[1]], [0, 1, 0], 2, 0, 1, 0), b0 = S.p.length / 3; for (const a of L) som([a[0], niv, a[1]], [0, 1, 0], 2, 0, 0, 0); for (let i = 0; i < L.length; i++) C[2].push(c0, b0 + (i + 1) % L.length, b0 + i); } }
  nap(3, 0, C[3]); const vs = S.p.length / 3; if (o.trait !== false) { for (let i = 0; i < KS * 4; i++) som([0, 0, 0], [0, 1, 0], 5, 0, 0, 0); for (let s = 0; s < 2; s++) for (let i = 0; i < KS - 1; i++) { const a = vs + s * KS * 2 + i * 2; C[3].push(a, a + 1, a + 3, a, a + 3, a + 2); } } const h = p[p.length - 1]; tore(h[0], h[1] - .05, M.lisere, C[3]);
  return { S, vs, m, e, prof: affine(p), tmp: [], trait: o.trait !== false, dos: C[0].length, I: C[0].concat(C[1], C[2], C[3]), c: pt(m, 0, M.h * .45, 0) }; };
const lot = (poses, cotes) => { const T = R.THREE, L = poses.map((o) => batir(o, cotes || 40)), tot = L.reduce((a, b) => a + b.S.p.length / 3, 0), ni = L.reduce((a, b) => a + b.I.length, 0), A = { p: new Float32Array(tot * 3), n: new Float32Array(tot * 3), t: new Float32Array(tot * 4), i: new Float32Array(tot * 4) }, idx = new Uint32Array(ni); let v = 0; for (const b of L) { A.p.set(b.S.p, v * 3); A.n.set(b.S.n, v * 3); A.t.set(b.S.t, v * 4); A.i.set(b.S.i, v * 4); const v0 = v; b.debut = v0; b.vs += v0; b.I = Uint32Array.from(b.I, (k) => k + v0); v += b.S.p.length / 3; b.S = null; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A.p, 3)); g.setAttribute('aN', new T.BufferAttribute(A.n, 3)); g.setAttribute('aT', new T.BufferAttribute(A.t, 4)); g.setAttribute('aI', new T.BufferAttribute(A.i, 4)); const ix = new T.BufferAttribute(idx, 1); ix.setUsage(T.DynamicDrawUsage); g.setIndex(ix);
  const aP = g.attributes.position; let vu = ''; const me = new T.Mesh(g, matiere()); me.frustumCulled = false; const sc = new T.Scene(); sc.add(me); let ordre = ''; const E = { maille: me, scene: sc, triangles: ni / 3, dos: L[0].dos, coupes: [], px: .001,
    trier(oeil) { for (const b of L) b.d = Math.hypot(b.c[0] - oeil.x, b.c[1] - oeil.y, b.c[2] - oeil.z); const O = L.map((b, i) => i).sort((a, b) => L[b].d - L[a].d), k = O.join(); if (k !== ordre) { ordre = k; let q = 0; for (const i of O) { idx.set(L[i].I, q); q += L[i].I.length; } ix.needsUpdate = true; } const px = E.px, cle = oeil.x.toFixed(2) + oeil.y.toFixed(2) + oeil.z.toFixed(2) + px.toFixed(6); if (cle !== vu) { vu = cle; for (const b of L) if (b.trait) silhouette(b, oeil, px, A.p); aP.needsUpdate = true; } let q = 0; E.coupes = O.map((i) => [L[i].d, q += L[i].I.length]); },
    /* 'derriere' : ceux qui sont plus loin que `dist` ; 'devant' : les autres */
    dessiner(V, quoi, dist) { if (quoi !== 'devant') { E.px = Math.tan(V.persp.fov * PI / 360) / V.U.uEcran.value.y * U.uTrait.value * 1.25; E.trier(V.camera.oeil); } let k = 0; for (const [d, q] of E.coupes) if (d > dist) k = q; if (quoi === 'derriere') g.setDrawRange(0, k); else if (quoi === 'devant') g.setDrawRange(k, ni - k); else g.setDrawRange(0, quoi === 'rien' ? 0 : ni); if (g.drawRange.count) V.gl.render(sc, V.persp); },
    /* un verre qui bouge : même mise en page, nouvelle pose (le liquide reste de niveau) */
    reposer(i, o) { const b = L[i], n = batir(o, cotes || 40), v0 = b.debut; A.p.set(n.S.p, v0 * 3); A.n.set(n.S.n, v0 * 3); A.i.set(n.S.i, v0 * 4); b.m = n.m; b.c = n.c; vu = ''; aP.needsUpdate = g.attributes.aN.needsUpdate = g.attributes.aI.needsUpdate = true; },
    detruire() { g.dispose(); } }; E.trier({ x: 0, y: 120, z: 90 }); return E; };
PC.verre = { EP, mat, pt, dir, inverse, section, rayon, lot, matiere, melange, U, GLSL: COMMUN, VS, regler(o) { matiere(); if (o.trait) U.uTrait.value = o.trait; if (o.encre) U.uEncre.value.set(...o.encre); }, arrondi };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
