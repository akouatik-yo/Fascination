/* Paillasse & Compagnie · pc-verres.js : la verrerie. Du vrai verre : on voit le décor, les liquides et les autres verres au travers. Trait fin et reflets dessinés par-dessus.
 *
 *  PC.verres[modele] = { profil: [[r, y]…] (paroi, de bas en haut, cm), lisere (rayon du bourrelet du col), capacite_mL, bec, forme (vocabulaire LBFX), h, r }
 *  L = PC.verre.lot(poses)       toute une rangée de verres au repos en UN maillage : L.trier(oeil), L.dessiner(V, 'derriere' | 'devant' | 'tout', distance)
 *     pose : { modele, x, y, z, rx, ry, rz, ech, matiere: 'clair'|'ambre', liquide: { t: [r,v,b] (couleur traversée, 0 à 1), n: niveau 0 à 1 (hauteur), y: niveau en cm du monde } }
 *  PC.verre.regler({ trait, encre })          épaisseur du trait en points d'écran (1,3 ; 3 au repaire) et sa couleur
 *  PC.verre.rayon(modele, y)                  rayon intérieur à la hauteur y (cm, repère du verre)
 *  PC.verre.section(pose, niveau) → [[x, z]…] contour du plan d'eau (le verre peut être penché)
 *  C = PC.verre.couche(); C.dessiner(V, cle, fn)   garde ce qui est immobile comme le décor (voir plus bas) ; PC.verre.garder = false : tout en direct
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
const rayon = (modele, y) => { const p = MOD[modele].profil, h = MOD[modele].h; if (y < EP || y > h) return 0; for (let i = 1; i < p.length; i++) if (p[i][1] >= y && p[i][1] > p[i - 1][1]) { const f = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return Math.max(0, p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f - EP); } return 0; };

/* ═════════ pose → matrice (la même que GR.matrice) ═════════ */
const mat = (o) => { const a = o.rx || 0, b = o.ry || 0, c = o.rz || 0, e = o.ech || 1, cx = cos(a), sx = sin(a), cy = cos(b), sy = sin(b), cz = cos(c), sz = sin(c); return [(cy * cz + sy * sx * sz) * e, (cz * sy * sx - cy * sz) * e, cx * sy * e, o.x || 0, cx * sz * e, cx * cz * e, -sx * e, o.y || 0, (cy * sx * sz - cz * sy) * e, (sy * sz + cy * cz * sx) * e, cx * cy * e, o.z || 0]; };
const pt = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
const dir = (m, e, x, y, z) => [(m[0] * x + m[1] * y + m[2] * z) / e, (m[4] * x + m[5] * y + m[6] * z) / e, (m[8] * x + m[9] * y + m[10] * z) / e];
const inverse = (m, e, X, Y, Z) => { const x = X - m[3], y = Y - m[7], z = Z - m[11], k = 1 / (e * e); return [(m[0] * x + m[4] * y + m[8] * z) * k, (m[1] * x + m[5] * y + m[9] * z) * k, (m[2] * x + m[6] * y + m[10] * z) * k]; };
/* le plan d'eau d'un verre, même penché : un plan coupe un solide de révolution, à chaque hauteur du profil deux angles opposés. Contour fermé, sans tâtonner */
const section = (o, Y, n) => { n = n || 40; const m = mat(o), e = o.ech || 1, M = MOD[o.modele], ux = m[4] / e, uy = m[5] / e, uz = m[6] / e, c = (Y - m[7]) / e, uh = Math.hypot(ux, uz), S = [];
  if (uh < .02) { const y = c / uy, r = rayon(o.modele, Math.min(M.h, Math.max(EP * 1.01, y))); if (y <= EP || y > M.h + .01 || r <= 0) return null; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, q = pt(m, cos(a) * r, y, sin(a) * r); S.push([q[0], q[2]]); } const q = pt(m, 0, y, 0); S.centre = [q[0], q[2]]; return S; }
  const f0 = Math.atan2(uz, ux), k = (y) => { const r = rayon(o.modele, y); return r > 0 ? (c - uy * y) / (uh * r) : 9; }; let y0 = null, y1 = null; const N = 120; for (let i = 0; i <= N; i++) { const y = EP * 1.01 + (M.h - EP * 1.02) * i / N; if (Math.abs(k(y)) <= 1) { if (y0 == null) y0 = y; y1 = y; } } if (y0 == null) return null;
  const pas = (M.h - EP * 1.02) / N, serre = (y, d) => { let a = y, b = Math.min(M.h, Math.max(EP * 1.01, y + d)); if (Math.abs(k(b)) <= 1) return b; for (let i = 0; i < 12; i++) { const t = (a + b) / 2; if (Math.abs(k(t)) <= 1) a = t; else b = t; } return a; }; y0 = serre(y0, -pas); y1 = serre(y1, pas);
  const h = n >> 1; let cx = 0, cz = 0; for (const s of [1, -1]) for (let i = 0; i < h; i++) { const t = .5 - .5 * cos(PI * (i + .5) / h), y = y0 + (y1 - y0) * (s > 0 ? t : 1 - t), r = rayon(o.modele, y), a = f0 + s * Math.acos(Math.max(-1, Math.min(1, (c - uy * y) / (uh * Math.max(r, 1e-4))))), q = pt(m, cos(a) * r, y, sin(a) * r); S.push([q[0], q[2]]); cx += q[0]; cz += q[2]; } while (S.length < n) S.push(S[0]);
  S.centre = [cx / (h * 2), cz / (h * 2)]; /* sens de parcours constant */ let A = 0; for (let i = 0; i < S.length; i++) { const p = S[i], q = S[(i + 1) % S.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) { const g = S.centre; S.reverse(); S.centre = g; } return S; };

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
precision highp float; varying vec3 vN, vV; varying vec4 vT, vI; varying float vY; uniform float uTrait, uClarte; uniform vec3 uEncre;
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
  gl_FragColor = vec4(s.rgb * uClarte, s.a);
}`;

/* ═════════ le trait : la vraie silhouette, calculée, posée en ruban (jamais d'escalier) ═════════
 * Sur un solide de révolution, N · (œil − P) = 0 donne pour chaque hauteur deux angles symétriques autour de la direction de l'œil. */
const KS = 46;
const affine = (p) => { /* profil resserré, avec normales qui tournent dans les congés et les arêtes */ const S = []; for (let j = 0; j < p.length - 1; j++) { const a = p[j], b = p[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-5) continue; const n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (S.length) { const q = S[S.length - 1], c = q[2] * n[0] + q[3] * n[1]; if (c < .995) for (let k = 1; k < 4; k++) { const t = k / 4, x = q[2] * (1 - t) + n[0] * t, y = q[3] * (1 - t) + n[1] * t, m = Math.hypot(x, y) || 1; S.push([a[0], a[1], x / m, y / m]); } } S.push([a[0], a[1], n[0], n[1]], [b[0], b[1], n[0], n[1]]); } return S; };
const NL = 400, LR = new Float64Array(NL), LY = new Float64Array(NL), LA = new Float64Array(NL), TX = new Float64Array(KS), TY = new Float64Array(KS), TZ = new Float64Array(KS);
const silhouette = (b, oeil, px, A) => { /* remplit A à partir de b.vs (4·KS sommets) ; rien n'est alloué : jusqu'à soixante verres par image quand la vue bouge */
  const P = b.prof, m = b.m, e2 = 1 / (b.e * b.e), X = oeil.x - m[3], Y = oeil.y - m[7], Z = oeil.z - m[11], E0 = (m[0] * X + m[4] * Y + m[8] * Z) * e2, E1 = (m[1] * X + m[5] * Y + m[9] * Z) * e2, E2 = (m[2] * X + m[6] * Y + m[10] * Z) * e2, H = Math.sqrt(E0 * E0 + E2 * E2), w0 = Math.atan2(E0, E2); let n = 0, av = null, hors = false;
  const val = (r, y, nr, ny) => (nr < 0 ? NaN : Math.abs(nr) < 1e-4 ? (ny * (E1 - y) > 0 ? 9 : -9) : (nr * r - ny * (E1 - y)) / (nr * H));
  for (const q of P) { const k = val(q[0], q[1], q[2], q[3]); if (k >= -1 && k <= 1 && q[0] > 0) { if (av && hors) { let a0 = av[0], a1 = av[1], a2 = av[2], a3 = av[3], z0 = q[0], z1 = q[1], z2 = q[2], z3 = q[3]; for (let i = 0; i < 9; i++) { const h0 = (a0 + z0) / 2, h1 = (a1 + z1) / 2, h2 = (a2 + z2) / 2, h3 = (a3 + z3) / 2, kh = val(h0, h1, h2, h3); if (kh >= -1 && kh <= 1) { z0 = h0; z1 = h1; z2 = h2; z3 = h3; } else { a0 = h0; a1 = h1; a2 = h2; a3 = h3; } } if (n < NL) { LR[n] = z0; LY[n] = z1; LA[n++] = val(z0, z1, z2, z3) > 0 ? 0 : PI; } } if (n < NL) { LR[n] = q[0]; LY[n] = q[1]; LA[n++] = Math.acos(k); } av = q; hors = false; } else { av = q; hors = true; } }
  let k = b.vs * 3;
  for (let s = -1; s < 2; s += 2) { for (let i = 0; i < KS; i++) { let r = 0, y = 0, a = 0; if (n) { const f = i / (KS - 1) * (n - 1), i0 = Math.min(n - 1, Math.floor(f)), i1 = Math.min(n - 1, i0 + 1), g = f - i0; r = LR[i0] + (LR[i1] - LR[i0]) * g; y = LY[i0] + (LY[i1] - LY[i0]) * g; a = LA[i0] + (LA[i1] - LA[i0]) * g; } const x = sin(w0 + s * a) * r, z = cos(w0 + s * a) * r; TX[i] = m[0] * x + m[1] * y + m[2] * z + m[3]; TY[i] = m[4] * x + m[5] * y + m[6] * z + m[7]; TZ[i] = m[8] * x + m[9] * y + m[10] * z + m[11]; }
    for (let j = 0; j < KS; j++) { const u = j ? j - 1 : 0, v = j < KS - 1 ? j + 1 : j, tx = TX[v] - TX[u], ty = TY[v] - TY[u], tz = TZ[v] - TZ[u], ox = TX[j], oy = TY[j], oz = TZ[j], wx = oeil.x - ox, wy = oeil.y - oy, wz = oeil.z - oz, x = ty * wz - tz * wy, y = tz * wx - tx * wz, z = tx * wy - ty * wx, d = Math.sqrt(wx * wx + wy * wy + wz * wz), h = n ? px * d / (Math.sqrt(x * x + y * y + z * z) || 1) : 0; A[k++] = ox + x * h; A[k++] = oy + y * h; A[k++] = oz + z * h; A[k++] = ox - x * h; A[k++] = oy - y * h; A[k++] = oz - z * h; } } };

/* ═════════ un lot de verres au repos ═════════ */
const U = { uTrait: { value: 1.3 }, uEncre: { value: null }, uClarte: { value: 1 } }; let M3 = null;
const melange = (o) => Object.assign({ transparent: true, depthWrite: false, blending: R.THREE.CustomBlending, blendSrc: R.THREE.OneFactor, blendDst: R.THREE.OneMinusSrcAlphaFactor, blendEquation: R.THREE.AddEquation }, o);
const matiere = () => { const T = R.THREE; if (!U.uEncre.value) U.uEncre.value = new T.Vector3(.23, .22, .235); return M3 = M3 || new T.ShaderMaterial(melange({ uniforms: U, vertexShader: VS, fragmentShader: FS, side: T.DoubleSide })); };
const batir = (o, max) => { const COTES = Math.min(max, MOD[o.modele].r * (o.ech || 1) < 1.3 ? 18 : MOD[o.modele].r * (o.ech || 1) < 3.2 ? 28 : 40); /* un verre → sommets + une liste d'indices par couche, dans l'ordre dos, liquide, eau, face */
  const M = MOD[o.modele], p = M.profil, m = mat(o), e = o.ech || 1, S = { p: [], n: [], t: [], i: [] }, LOC = [], GEN = [], C = [[], [], [], []], q = o.liquide, amb = o.matiere === 'ambre' ? 1 : 0, T = q ? q.t : [1, 1, 1];
  const som = (P, N, c, dr, h, k, l) => { if (l) LOC.push(...l); else LOC.push(0, 0, 0, 0, 0, 0); GEN.push(l ? 0 : 1); S.p.push(P[0], P[1], P[2]); S.n.push(N[0], N[1], N[2]); S.t.push(T[0], T[1], T[2], amb); S.i.push(c, dr, h, k); return S.p.length / 3 - 1; };
  let niv = -1e3; if (q) niv = q.y != null ? q.y : m[7] + q.n * M.h * m[5];
  const droit = (j) => (M.forme !== 'ballon' || p[j][1] > M.r * 2.02 ? 1 : 0);
  const GR_ = {}, nap = (couche, k, liste) => { const base = S.p.length / 3; GR_[couche] = base; for (let j = 0; j < p.length; j++) { const a = p[Math.max(0, j - 1)], b = p[Math.min(p.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l; for (let i = 0; i <= COTES; i++) { const w = i / COTES * PI * 2, s = sin(w), c = cos(w), r = Math.max(0, p[j][0] - k); som(pt(m, s * r, p[j][1] + (j < 2 ? k : 0), c * r), dir(m, e, s * nx, ny, c * nx), couche, droit(j), p[j][1] / M.h, niv, [s * r, p[j][1] + (j < 2 ? k : 0), c * r, s * nx, ny, c * nx]); } }
    for (let j = 0; j < p.length - 1; j++) for (let i = 0; i < COTES; i++) { const a = base + j * (COTES + 1) + i; liste.push(a, a + 1, a + COTES + 2, a, a + COTES + 2, a + COTES + 1); } };
  const tore = (r, y, g, liste) => { const base = GR_.col = S.p.length / 3, K = 6; for (let i = 0; i <= COTES; i++) for (let j = 0; j <= K; j++) { const w = i / COTES * PI * 2, v = j / K * PI * 2, s = sin(w), c = cos(w), R_ = r + cos(v) * g; som(pt(m, s * R_, y + sin(v) * g * .8, c * R_), dir(m, e, s * cos(v), sin(v), c * cos(v)), 4, 1, .5, niv, [s * R_, y + sin(v) * g * .8, c * R_, s * cos(v), sin(v), c * cos(v)]); } for (let i = 0; i < COTES; i++) for (let j = 0; j < K; j++) { const a = base + i * (K + 1) + j; liste.push(a, a + K + 1, a + K + 2, a, a + K + 2, a + 1); } };
  let eauV = null; nap(0, 0, C[0]); if (q) nap(1, EP, C[1]);
  if (q) { const L = section(o, niv, 48) || Object.assign(Array.from({ length: 48 }, () => [m[3], m[11]]), { centre: [m[3], m[11]] }); { const c0 = eauV = som([L.centre[0], niv, L.centre[1]], [0, 1, 0], 2, 0, 1, 0), b0 = S.p.length / 3; for (const a of L) som([a[0], niv, a[1]], [0, 1, 0], 2, 0, 0, 0); for (let i = 0; i < L.length; i++) C[2].push(c0, b0 + (i + 1) % L.length, b0 + i); } }
  nap(3, 0, C[3]); const vs = S.p.length / 3; if (o.trait !== false) { for (let i = 0; i < KS * 4; i++) som([0, 0, 0], [0, 1, 0], 5, 0, 0, 0); for (let s = 0; s < 2; s++) for (let i = 0; i < KS - 1; i++) { const a = vs + s * KS * 2 + i * 2; C[3].push(a, a + 1, a + 3, a, a + 3, a + 2); } } const h = p[p.length - 1]; tore(h[0], h[1] - .05, M.lisere, C[3]);
  return { S, vs, m, e, grilles: GR_, C: COTES, rm: M.r, prf: p, liq: !!q, loc: Float32Array.from(LOC), genre: Uint8Array.from(GEN), nv: GEN.length, eau: eauV, ray: Math.hypot(M.h * .56, M.r) * e, prof: affine(p), trait: o.trait !== false, dos: C[0].length, I: C[0].concat(C[1], C[2], C[3]), c: pt(m, 0, M.h * .45, 0) }; };
/* ═════════ les versions légères, pour la vue qui bouge : les mêmes sommets, un index plus court (côtés, profil, ruban, bourrelet) ═════════ */
const TOL_ = [0, .03, .06, .12, .25, .5, 1], RUBAN = [45, 45, 34, 24, 16, 11, 8], choix = (n, k) => Array.from({ length: k + 1 }, (_, i) => Math.round(i * n / k));
const essentiel = (p, tol) => { /* les points du profil qu'on ne peut pas ôter sans s'écarter de plus de tol */ const G = new Set([0, p.length - 1]), f = (a, b) => { let m = 0, k = -1; const x = p[b][0] - p[a][0], y = p[b][1] - p[a][1], l = Math.hypot(x, y) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - p[a][0]) * y - (p[i][1] - p[a][1]) * x) / l; if (d > m) { m = d; k = i; } } if (k > 0 && m > tol) { G.add(k); f(a, k); f(k, b); } }; f(0, p.length - 1); return [...G].sort((a, b) => a - b); };
const version = (b, l) => { b.V = b.V || [{ I: b.I, dos: b.dos }]; if (b.V[l]) return b.V[l]; const v0 = b.debut, G = b.grilles, C = b.C, tol = TOL_[l] / b.e, w = choix(C, Math.min(C, Math.max(8, Math.ceil(PI / Math.acos(1 - Math.min(.9, tol / b.rm)))))) , J = essentiel(b.prf, tol), I = [], nap = (base) => { for (let j = 0; j < J.length - 1; j++) for (let i = 0; i < w.length - 1; i++) { const a = v0 + base + J[j] * (C + 1), c = v0 + base + J[j + 1] * (C + 1); I.push(a + w[i], a + w[i + 1], c + w[i + 1], a + w[i], c + w[i + 1], c + w[i]); } };
  nap(G[0]); const dos = I.length; if (b.liq) { nap(G[1]); const e = v0 + b.eau, q = choix(48, Math.max(10, w.length - 1)); for (let i = 0; i < q.length - 1; i++) I.push(e, e + 1 + q[i + 1] % 48, e + 1 + q[i]); } nap(G[3]);
  if (b.trait) { const r = choix(KS - 1, RUBAN[l]); for (let s = 0; s < 2; s++) for (let i = 0; i < r.length - 1; i++) { const a = b.vs + s * KS * 2 + r[i] * 2, c = b.vs + s * KS * 2 + r[i + 1] * 2; I.push(a, a + 1, c + 1, a, c + 1, c); } } const kt = choix(6, l > 2 ? 3 : 4); for (let i = 0; i < w.length - 1; i++) for (let j = 0; j < kt.length - 1; j++) { const a = v0 + G.col + w[i] * 7, c = v0 + G.col + w[i + 1] * 7; I.push(a + kt[j], c + kt[j], c + kt[j + 1], a + kt[j], c + kt[j + 1], a + kt[j + 1]); }
  return b.V[l] = I.length < (b.V[l - 1] || b.V[0]).I.length ? { I: Uint32Array.from(I), dos } : version(b, l - 1); }; /* .finesse : écart permis, en points d'écran */
const lot = (poses, cotes) => { const T = R.THREE, L = poses.map((o) => batir(o, cotes || 40)), tot = L.reduce((a, b) => a + b.S.p.length / 3, 0); let ni = L.reduce((a, b) => a + b.I.length, 0); const rien = () => {}, A = { p: new Float32Array(tot * 3), n: new Float32Array(tot * 3), t: new Float32Array(tot * 4), i: new Float32Array(tot * 4) }, idx = new Uint32Array(ni); let v = 0; for (const b of L) { A.p.set(b.S.p, v * 3); A.n.set(b.S.n, v * 3); A.t.set(b.S.t, v * 4); A.i.set(b.S.i, v * 4); const v0 = v; b.debut = v0; b.vs += v0; b.I = Uint32Array.from(b.I, (k) => k + v0); v += b.S.p.length / 3; b.S = null; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A.p, 3)); g.setAttribute('aN', new T.BufferAttribute(A.n, 3)); g.setAttribute('aT', new T.BufferAttribute(A.t, 4)); g.setAttribute('aI', new T.BufferAttribute(A.i, 4)); const ix = new T.BufferAttribute(idx, 1); ix.setUsage(T.DynamicDrawUsage); g.setIndex(ix);
  const aP = g.attributes.position; aP.setUsage(T.DynamicDrawUsage); let vx = NaN, vy = 0, vz = 0; const me = new T.Mesh(g, matiere()); me.frustumCulled = false; const sc = new T.Scene(); sc.add(me); let ordre = ''; const E = { maille: me, scene: sc, triangles: ni / 3, dos: L[0].dos, coupes: [], px: .001, version: 0,
    /* `voit(b)` : ce verre est-il à l'écran ? sinon son trait attend. Vue qui bouge (PC.allege.mouv) : version légère selon la taille à l'écran */
    trier(oeil, voit) { const AL = PC.allege, leger = !!(AL && AL.mouv); if (oeil.x !== vx || oeil.y !== vy || oeil.z !== vz || leger !== E.leger || leger && AL.k !== E.ak) { vx = oeil.x; vy = oeil.y; vz = oeil.z; E.leger = leger; E.ak = AL && AL.k; for (const b of L) { b.d = Math.hypot(b.c[0] - vx, b.c[1] - vy, b.c[2] - vz); b.l = 0; if (leger) { const t = AL.finesse / AL.pxcm(b.d - b.ray * .7); while (b.l < 6 && TOL_[b.l + 1] <= t) b.l++; } } const O = L.map((b, i) => i).sort((a, b) => L[b].d - L[a].d), k = O.map((i) => i + '.' + L[i].l).join(); if (k !== ordre) { ordre = k; let q = 0; for (const i of O) { const I = version(L[i], L[i].l).I; idx.set(I, q); q += I.length; } ix.count = q; ix.clearUpdateRanges(); ix.addUpdateRange(0, q); ix.needsUpdate = true; ni = q; E.dos = version(L[0], L[0].l).dos; } let q = 0; E.coupes = O.map((i) => [L[i].d, q += version(L[i], L[i].l).I.length, L[i]]); }
      for (const b of L) { if (!b.trait || (b.ox === vx && b.oy === vy && b.oz === vz && b.opx === E.px)) continue; if (voit && !voit(b)) continue; b.ox = vx; b.oy = vy; b.oz = vz; b.opx = E.px; silhouette(b, oeil, E.px, A.p); aP.addUpdateRange(b.vs * 3, KS * 12); aP.needsUpdate = true; } },
    /* 'derriere' : ceux qui sont plus loin que `dist` ; 'devant' : les autres */
    regarder(V) { E.px = Math.tan(V.persp.fov * PI / 360) / V.U.uEcran.value.y * U.uTrait.value * 1.25; champDe(V); E.trier(V.camera.oeil, dansLeChamp); },
    dessiner(V, quoi, dist) { if (quoi !== 'devant') E.regarder(V); let k = 0; for (const [d, q] of E.coupes) if (d > dist) k = q; if (quoi === 'rien') { g.setDrawRange(0, 0); return; } const a = quoi === 'devant' ? k : 0, z = quoi === 'derriere' ? k : ni, AL = PC.allege; if (a >= z) return;
      /* ce qui est hors du champ n'est pas envoyé ; le reste part d'un seul coup, dans l'ordre */
      if (AL && AL.pret && L.length > 1) { const pl = E.pl || (E.pl = new AL.Plages(240)); pl.vider(); champDe(V); let av = 0; for (const [, q, b] of E.coupes) { if (av >= a && q <= z && dansLeChamp(b)) pl.mettre(av, q - av); av = q; } if (!pl.n) return; g.setDrawRange(pl.d[0], pl.c[0]); me.onAfterRender = () => AL.lancer(pl); V.gl.render(sc, V.persp); me.onAfterRender = rien; return; }
      g.setDrawRange(a, z - a); V.gl.render(sc, V.persp); },
    /* un verre qui bouge : même mise en page, nouvelle pose (le liquide reste de niveau). Écrit sur place, seul son morceau part à la carte */
    reposer(i, o) { const b = L[i], m = mat(o), e = o.ech || 1, v0 = b.debut, N = b.nap, q = o.liquide, P = b.loc, M = MOD[o.modele]; E.version++; let niv = -1e3; if (q) niv = q.y != null ? q.y : m[7] + q.n * M.h * m[5];
      for (let j = 0; j < b.nv; j++) { if (b.genre[j]) continue; const a = j * 6, x = P[a], y = P[a + 1], z = P[a + 2], nx = P[a + 3], ny = P[a + 4], nz = P[a + 5], k = (v0 + j) * 3; A.p[k] = m[0] * x + m[1] * y + m[2] * z + m[3]; A.p[k + 1] = m[4] * x + m[5] * y + m[6] * z + m[7]; A.p[k + 2] = m[8] * x + m[9] * y + m[10] * z + m[11]; A.n[k] = (m[0] * nx + m[1] * ny + m[2] * nz) / e; A.n[k + 1] = (m[4] * nx + m[5] * ny + m[6] * nz) / e; A.n[k + 2] = (m[8] * nx + m[9] * ny + m[10] * nz) / e; A.i[(v0 + j) * 4 + 3] = niv; }
      if (b.eau != null) { const S = q ? section(o, niv, 48) : null, c = S ? S.centre : [m[3], m[11]]; for (let j = 0; j <= 48; j++) { const r = j ? (S ? S[j - 1] : c) : c, k = (v0 + b.eau + j) * 3; A.p[k] = r[0]; A.p[k + 1] = niv; A.p[k + 2] = r[1]; } }
      b.m = m; b.e = e; b.c = pt(m, 0, M.h * .45, 0); b.ox = NaN; vx = NaN; const at = g.attributes; aP.addUpdateRange(v0 * 3, b.nv * 3); at.aN.addUpdateRange(v0 * 3, b.nv * 3); at.aI.addUpdateRange(v0 * 4, b.nv * 4); aP.needsUpdate = at.aN.needsUpdate = at.aI.needsUpdate = true; },
    detruire() { g.dispose(); } }; E.trier({ x: 0, y: 120, z: 90 }); return E; };
/* le champ de la caméra : un verre hors de l'écran ne coûte rien au processeur */
let fr = null, frM = null; const bou = { center: null, radius: 1 }, champDe = (V) => { const T = R.THREE; if (!fr) { fr = new T.Frustum(); frM = new T.Matrix4(); bou.b = new T.Sphere(); } fr.setFromProjectionMatrix(frM.multiplyMatrices(V.persp.projectionMatrix, V.persp.matrixWorldInverse)); }, dansLeChamp = (b) => { bou.b.center.set(b.c[0], b.c[1], b.c[2]); bou.b.radius = b.ray; return fr.intersectsSphere(bou.b); };
/* ═════════ une couche gardée : ce qui ne bouge plus se dessine une fois, à part, puis se repose tel quel ═════════
 * C = PC.verre.couche() ; C.dessiner(V, cle, fn) : fn dessine des choses en couleur prémultipliée (verres, liquides…) ; tant que la caméra et `cle` ne changent pas, une seule plaque plein écran les remplace.
 * cle = null : toujours en direct. La profondeur du décor gardé est rendue d'avance : ce qui passe derrière un meuble reste derrière. */
const atelier = { rt: null, pose: new Float64Array(33), q: null }, VQ = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
const preparerCouches = () => { if (atelier.q) return; const T = R.THREE, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const q = atelier.q = new T.Mesh(g); q.frustumCulled = false; atelier.sc = new T.Scene(); atelier.sc.add(q); atelier.cam = new T.Camera(); const u = atelier.u = { t: { value: null } };
  atelier.prof = new T.ShaderMaterial({ uniforms: u, vertexShader: VQ, fragmentShader: 'uniform highp sampler2D t; void main(){ gl_FragDepth = texelFetch(t, ivec2(gl_FragCoord.xy), 0).r; gl_FragColor = vec4(0.); }', colorWrite: false, depthFunc: T.AlwaysDepth });
  atelier.copie = new T.ShaderMaterial({ uniforms: u, vertexShader: VQ, fragmentShader: 'precision highp float; uniform sampler2D t; void main(){ gl_FragColor = texelFetch(t, ivec2(gl_FragCoord.xy), 0); }', depthTest: false, depthWrite: false, blending: T.NoBlending });
  atelier.pose_ = new T.ShaderMaterial(melange({ uniforms: u, vertexShader: VQ, fragmentShader: 'precision highp float; uniform sampler2D t; void main(){ vec4 c = texelFetch(t, ivec2(gl_FragCoord.xy), 0); if (c.a + c.g < .002) discard; gl_FragColor = c; }', depthTest: false })); };
const plaque = (gl, m, t) => { atelier.q.material = m; atelier.u.t.value = t; gl.render(atelier.sc, atelier.cam); };
/* les trois nuanceurs des couches, préparés d'avance */
const compiler = (gl) => { preparerCouches(); const P = []; for (const m of [atelier.prof, atelier.copie, atelier.pose_]) { atelier.q.material = m; P.push(gl.compileAsync(atelier.sc, atelier.cam)); } return Promise.all(P); };
const couches = new Set(), couche = () => { const pose = new Float64Array(32); let rt = null, vu = null, calme = 0, faite = false; const C = { gardee: false, refaites: 0,
  dessiner(V, cle, fn) { const D = V.decorGarde, E = V.persp.matrixWorld.elements, P = V.persp.projectionMatrix.elements; let b = false; for (let i = 0; i < 16; i++) { if (Math.abs(E[i] - pose[i]) > 1e-5) b = true; if (Math.abs(P[i] - pose[i + 16]) > 1e-5) b = true; } if (b) { pose.set(E); pose.set(P, 16); }
    const peut = PC.verre.garder && cle != null && !b && cle === vu && D && D.mode === 'garde' && D.cible; vu = cle; calme = peut ? calme + 1 : 0; if (!peut || calme < 2) { faite = C.gardee = false; fn(); return; }
    /* une couche neuve coûte une image entière : jamais deux dans la même image, ni dans celle où le décor vient d'être refait */ if (!faite && PC.verre.uneParImage) { const n = V.U.uTemps.value; if (atelier.quand === n || atelier.vues !== D.vues) { atelier.vues = D.vues; atelier.quand = n; fn(); return; } atelier.quand = n; }
    const gl = V.gl, l = D.cible.width, h = D.cible.height; if (!faite || rt.width !== l || rt.height !== h) { preparerCouches(); const T = R.THREE, o = { depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }; if (!atelier.rt || atelier.rt.width !== l || atelier.rt.height !== h) { if (atelier.rt) atelier.rt.dispose(); atelier.rt = new T.WebGLRenderTarget(l, h, Object.assign({}, o, { depthBuffer: true, samples: 4 })); } if (!rt || rt.width !== l || rt.height !== h) { if (rt) rt.dispose(); rt = new T.WebGLRenderTarget(l, h, o); }
      const a = gl.getClearAlpha(), c = gl.getClearColor(new T.Color()), av = gl.getRenderTarget(); gl.setRenderTarget(atelier.rt); gl.setClearColor(0, 0); gl.clear(true, true, false); plaque(gl, atelier.prof, D.cible.depthTexture); fn(); gl.setRenderTarget(rt); plaque(gl, atelier.copie, atelier.rt.texture); gl.setRenderTarget(av); gl.setClearColor(c, a); faite = true; C.refaites++; }
    C.gardee = true; plaque(gl, atelier.pose_, rt.texture); },
  oublier() { faite = false; calme = 0; }, detruire() { if (rt) rt.dispose(); rt = null; faite = false; couches.delete(C); } }; couches.add(C); return C; };
if (PC.bus) PC.bus.ecouter('contexte:rendu', () => { for (const c of couches) c.oublier(); });
PC.verre = { compiler, EP, mat, pt, dir, inverse, section, rayon, lot, couche, garder: true, uneParImage: true, matiere, melange, U, GLSL: COMMUN, VS, regler(o) { matiere(); if (o.trait) U.uTrait.value = o.trait; if (o.encre) U.uEncre.value.set(...o.encre); }, arrondi };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
