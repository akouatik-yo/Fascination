/* Le Temps des rouages — l'automate qui dessine.
   On trace un dessin ; l'atelier taille les cames ; la plume ne suit QUE ce que les galets lisent sur les cames.
   Calcul pur (essai : essai-automate.mjs), puis la scène. Millimètres ; la machine est posée à plat : z vers le haut,
   y vers le fond, on la regarde depuis -y. Angles positifs : sens inverse des aiguilles, vus de dessus. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const A = RO.automate = RO.automate || {};
const PI = Math.PI, TAU = 2 * PI, borne = (x, a, b) => (x < a ? a : x > b ? b : x), mel = (a, b, t) => a + (b - a) * t;
const doux = (A.doux = (t) => { t = borne(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); });
const rad = (d) => d * PI / 180, enroule = (a) => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };

/* ================================ la géométrie de la machine ================================ */
const G = A.GEO = {
  feuille: { l: 280, h: 200, o: [62, 42], z: 0 },        // centre de la feuille (monde)
  epaule: [-150, 56], L1: 232, L2: 205,                  // bras à deux segments ; le coude plie vers le fond
  encrier: [-154, 90],                                   // dans le repère de la feuille
  axe: [-168, -92],                                      // l'arbre des cames
  rg: 3.6,                                               // galet (et fraise) : le même rayon, sinon la taille mentirait
  rmin: 40, rmax: 76, brut: 75, alesage: 9, zBras: 34, plinthe: -222,
  etage: 8.4, ep: 5.6, zSuiveur: -84,                    // hauteur du premier palpeur ; les trois sont à un étage l'un de l'autre
  maxTours: 5,
  suiveurs: [ // contact : direction depuis l'arbre ; cote : de quel côté part le levier ; Lf : longueur du levier
    { nom: 'épaule', contact: rad(-30), cote: 1, Lf: 66, roue: 56, pignon: 14 },
    { nom: 'coude', contact: rad(30), cote: 1, Lf: 66, roue: 56, pignon: 14 },
    { nom: 'plume', contact: rad(-115), cote: -1, Lf: 50, roue: 30, pignon: 30 }],
  hPlume: { haut: 16, bas: -2.5, encre: -13, parRad: 0 } // hauteur de la plume au-dessus du papier selon le levier
};
G.repos = (G.rmin + G.rmax) / 2;                         // rayon de came « au milieu de la course »
for (const s of G.suiveurs) {
  const e = [Math.cos(s.contact), Math.sin(s.contact)], R = G.repos + G.rg;
  s.C0 = [e[0] * R, e[1] * R];                           // centre du galet au milieu de course, depuis l'arbre
  s.P = [s.C0[0] - s.cote * e[1] * s.Lf, s.C0[1] + s.cote * e[0] * s.Lf]; // pivot
  s.beta0 = Math.atan2(s.C0[1] - s.P[1], s.C0[0] - s.P[0]);
  s.sgn = Math.sign(e[0] * -Math.sin(s.beta0) + e[1] * Math.cos(s.beta0)) || 1; // u > 0 éloigne le galet de l'arbre
  s.ratio = s.roue / s.pignon;                           // le bras tourne de ratio × le levier : ce sont les dents
  s.uMin = -((G.repos - G.rmin) / s.Lf) * 1.12; s.uMax = ((G.rmax - G.repos) / s.Lf) * 1.12;
}

/* ================================ le bras : cinématique ================================ */
/* directe : (épaule θ1, avant-bras φ2 en angle absolu) → pointe, dans le repère de la feuille */
const directe = (A.directe = (t1, p2, out) => { out = out || [0, 0]; out[0] = G.epaule[0] + G.L1 * Math.cos(t1) + G.L2 * Math.cos(p2) - G.feuille.o[0]; out[1] = G.epaule[1] + G.L1 * Math.sin(t1) + G.L2 * Math.sin(p2) - G.feuille.o[1]; return out; });
const inverse = (A.inverse = (u, v, out) => {
  out = out || [0, 0]; const x = u + G.feuille.o[0] - G.epaule[0], y = v + G.feuille.o[1] - G.epaule[1], L1 = G.L1, L2 = G.L2;
  const d = borne(Math.hypot(x, y), Math.abs(L1 - L2) + 1, L1 + L2 - 1), a = Math.atan2(y, x), b = Math.acos(borne((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1));
  out[0] = a + b; const ex = L1 * Math.cos(out[0]), ey = L1 * Math.sin(out[0]); out[1] = Math.atan2(y - ey, x - ex); return out; });

/* course utile des deux articulations sur toute la feuille (+ encrier) : fixe une fois pour toutes, quel que soit le dessin */
const MI = []; {
  const mn = [9, 9], mx = [-9, -9], q = [0, 0], W = G.feuille.l / 2 - 8, H = G.feuille.h / 2 - 8;
  const voir = (u, v) => { inverse(u, v, q); for (let k = 0; k < 2; k++) { mn[k] = Math.min(mn[k], q[k]); mx[k] = Math.max(mx[k], q[k]); } };
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 30; j++) voir(-W + 2 * W * i / 40, -H + 2 * H * j / 30);
  voir(G.encrier[0], G.encrier[1]);
  for (let k = 0; k < 2; k++) { MI[k] = (mn[k] + mx[k]) / 2; G.suiveurs[k].course = [mn[k], mx[k]]; G.suiveurs[k].mi = MI[k]; }
}
/* pour la plume : u = +0,13 rad levée, -0,13 à l'encre */
G.hPlume.u = { haut: 0.066, bas: -0.022, encre: -0.096 };
const hDeU = (A.hauteurDeLevier = (u) => { const h = G.hPlume, U = h.u; return u >= U.bas ? h.bas + (u - U.bas) / (U.haut - U.bas) * (h.haut - h.bas) : h.encre + (u - U.encre) / (U.bas - U.encre) * (h.bas - h.encre); });

/* ================================ les dessins prêts ================================ */
/* petit lecteur de tracés (M L C Q Z, y vers le haut) → traits en points */
const lire = (A.lire = (d, pas) => {
  const t = d.match(/[MLCQZ]|-?\d*\.?\d+/g), traits = []; let cur = null, x = 0, y = 0, cmd = 'M', i = 0; pas = pas || 1;
  const n = () => +t[i++], courbe = (f, long) => { const k = Math.max(2, Math.ceil(long / pas)); for (let j = 1; j <= k; j++) cur.push(f(j / k)); };
  while (i < t.length) { if (/[MLCQZ]/.test(t[i])) cmd = t[i++];
    if (cmd === 'Z') { if (cur && cur.length) { const a = cur[0], L = Math.hypot(a[0] - x, a[1] - y), ax = x, ay = y; courbe((s) => [mel(ax, a[0], s), mel(ay, a[1], s)], L); x = a[0]; y = a[1]; } cmd = 'M'; continue; }
    if (cmd === 'M') { x = n(); y = n(); cur = [[x, y]]; traits.push(cur); cmd = 'L'; }
    else if (cmd === 'L') { const ax = x, ay = y, bx = n(), by = n(); courbe((s) => [mel(ax, bx, s), mel(ay, by, s)], Math.hypot(bx - ax, by - ay)); x = bx; y = by; }
    else if (cmd === 'Q') { const ax = x, ay = y, cx = n(), cy = n(), bx = n(), by = n(); courbe((s) => { const r = 1 - s; return [r * r * ax + 2 * r * s * cx + s * s * bx, r * r * ay + 2 * r * s * cy + s * s * by]; }, Math.hypot(cx - ax, cy - ay) + Math.hypot(bx - cx, by - cy)); x = bx; y = by; }
    else { const ax = x, ay = y, c1 = n(), c2 = n(), c3 = n(), c4 = n(), bx = n(), by = n(); courbe((s) => { const r = 1 - s, a = r * r * r, b = 3 * r * r * s, c = 3 * r * s * s, e = s * s * s; return [a * ax + b * c1 + c * c3 + e * bx, a * ay + b * c2 + c * c4 + e * by]; }, Math.hypot(c1 - ax, c2 - ay) + Math.hypot(c3 - c1, c4 - c2) + Math.hypot(bx - c3, by - c4)); x = bx; y = by; } }
  return traits; });

const DESSINS = A.DESSINS = {};
DESSINS.voilier = () => [
  'M -74 -28 C -34 -40 36 -40 88 -22 C 74 -44 54 -55 24 -57 C -24 -60 -58 -54 -70 -44 C -73 -39 -74 -33 -74 -28 Z',
  'M -66 -44 C -28 -51 34 -51 74 -36',
  'M -6 -36 L -4 80', 'M 42 -34 L 43 62',
  'M 86 -23 L 118 -4',
  'M -34 66 C -14 70 8 70 27 66 C 22 52 24 40 34 30 C 12 36 -16 36 -38 30 C -28 42 -28 54 -34 66 Z',
  'M -44 22 C -18 27 16 27 40 22 C 30 6 32 -10 42 -22 C 14 -12 -22 -12 -52 -22 C -40 -8 -38 8 -44 22 Z',
  'M 44 56 C 58 46 66 30 82 20 C 68 22 56 20 45 18', 'M 45 10 C 62 8 72 -4 78 -16 C 66 -13 54 -14 43 -18',
  'M 45 58 L 114 -5 C 98 -6 84 -12 72 -20',
  'M -4 80 C -16 84 -24 74 -38 79 C -28 72 -16 76 -4 70',
  'M -5 76 L -72 -28',
  'M -118 -68 C -104 -60 -92 -74 -78 -68 C -64 -60 -52 -74 -38 -68 C -24 -60 -12 -74 2 -68 C 16 -60 28 -74 42 -68 C 56 -60 68 -74 82 -68 C 94 -63 104 -70 116 -66',
  'M -84 -80 C -72 -75 -62 -84 -50 -80 C -38 -75 -28 -84 -16 -80', 'M 24 -81 C 36 -76 46 -85 58 -81 C 68 -77 78 -83 88 -80',
  'M -100 50 Q -92 60 -84 50 Q -76 60 -68 50', 'M -108 30 Q -102 37 -96 30 Q -90 37 -84 30',
].flatMap((d) => lire(d));
DESSINS.chat = () => [
  'M -22 20 C -33 29 -36 42 -32 52 L -35 78 L -16 63 C -6 66 6 66 16 63 L 35 78 L 32 52 C 36 42 33 29 22 20',
  'M -30 69 L -24 57', 'M 30 69 L 24 57',
  'M -31 41 L -58 47', 'M -30 36 L -56 33', 'M 31 41 L 58 47', 'M 30 36 L 56 33',
  'M -22 20 C -30 8 -50 -8 -53 -34 C -56 -60 -40 -70 -22 -72 C -8 -74 8 -74 22 -72 C 40 -70 56 -60 53 -34 C 50 -8 30 8 22 20',
  'M -20 -71 C -32 -66 -38 -54 -34 -40',
  'M 14 -72 C 38 -66 64 -72 78 -62 C 90 -52 88 -34 78 -32 C 68 -31 66 -43 75 -44',
  'M 24 -76 C 50 -82 78 -78 89 -66 C 101 -52 98 -26 80 -23 C 62 -21 56 -40 68 -48',
  'M -14 4 Q 0 -4 14 4', 'M -20 -10 Q 0 -20 20 -10', 'M -17 -26 Q 0 -35 17 -26',
  'M -112 -76 L 112 -76', 'M -90 -76 L -90 84 L 90 84 L 90 -28', 'M 90 -76 L 90 -84', 'M -112 -83 L 112 -83',
  'M 62 70 C 48 68 44 50 56 42 C 62 38 70 40 74 44 C 62 44 54 58 62 70 Z',
  'M -66 58 L -66 70 M -72 64 L -60 64', 'M -54 34 L -54 42 M -58 38 L -50 38', 'M 46 24 L 46 32 M 42 28 L 50 28',
].flatMap((d) => lire(d));
DESSINS.marguerite = () => {
  const L = [], r = RO.graine ? RO.graine(11) : (() => { let k = 11; return () => ((k = (k * 48271) % 2147483647) / 2147483647); })();
  const cx = 2, cy = 22, p = (a, d) => [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
  const f = (q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1);
  for (let i = 0; i < 17; i++) { if (i === 12) continue; // il manque un pétale : il est tombé
    const a = TAU * i / 17 + 0.1 + (r() - 0.5) * 0.08, long = 56 + r() * 8 - (Math.abs(Math.sin(a)) < 0.5 ? -4 : 2), o = 0.16;
    L.push('M ' + f(p(a - o, 17)) + ' C ' + f(p(a - o * 1.15, long * 0.66)) + ' ' + f(p(a - 0.13, long * 1.05)) + ' ' + f(p(a, long)) + ' C ' + f(p(a + 0.13, long * 1.05)) + ' ' + f(p(a + o * 1.15, long * 0.66)) + ' ' + f(p(a + o, 17))); }
  const rond = (x, y, R) => { const k = 0.5523 * R; return `M ${x + R} ${y} C ${x + R} ${y + k} ${x + k} ${y + R} ${x} ${y + R} C ${x - k} ${y + R} ${x - R} ${y + k} ${x - R} ${y} C ${x - R} ${y - k} ${x - k} ${y - R} ${x} ${y - R} C ${x + k} ${y - R} ${x + R} ${y - k} ${x + R} ${y}`; };
  L.push(rond(cx, cy, 17));
  for (const [x, y] of [[-6, 5], [3, 7], [8, -1], [-2, -2], [-9, -6], [1, -9]]) L.push(rond(cx + x, cy + y, 2.4));
  L.push('M 0 5 C 6 -20 -10 -48 -6 -88', 'M 7 6 C 13 -21 -3 -48 1 -88');
  L.push('M -5 -54 C -22 -38 -48 -42 -62 -30 C -52 -58 -28 -68 -5 -62', 'M -5 -58 Q -30 -56 -53 -36');
  L.push('M 0 -68 C 18 -54 40 -66 60 -54 C 46 -78 22 -84 0 -76', 'M 0 -72 Q 26 -72 50 -60');
  L.push('M 46 -83 C 54 -72 72 -70 84 -78 C 74 -88 56 -90 46 -83 Z');
  return L.flatMap((d) => lire(d));
};

/* ================================ mettre les traits en ordre ================================ */
const longueur = (A.longueur = (T) => { let l = 0; for (let i = 1; i < T.length; i++) l += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]); return l; });
const dist2 = (a, b) => (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);
/* points tous les `pas` mm ; lisse un tracé au doigt en gardant ses coins */
A.reechantillonner = (T, pas) => { if (T.length < 2) return T.slice(); const O = [T[0].slice()]; let reste = pas; let a = T[0];
  for (let i = 1; i < T.length; i++) { const b = T[i]; let d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d >= reste && d > 1e-9) { const t = reste / d; a = [mel(a[0], b[0], t), mel(a[1], b[1], t)]; O.push(a); d -= reste; reste = pas; } reste -= d; a = b; }
  const f = T[T.length - 1]; if (dist2(O[O.length - 1], f) > 0.01) O.push(f.slice()); return O; };
A.adoucir = (T, k) => { for (let p = 0; p < (k || 2); p++) { const O = T.map((q) => q.slice()); for (let i = 1; i < T.length - 1; i++) { const a = T[i - 1], b = T[i], c = T[i + 1], x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1]; if ((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2) || 1) < 0.35) continue; O[i][0] = 0.25 * a[0] + 0.5 * b[0] + 0.25 * c[0]; O[i][1] = 0.25 * a[1] + 0.5 * b[1] + 0.25 * c[1]; } T = O; } return T; };
/* au plus près d'abord (dans un sens ou l'autre), puis on retourne des suites tant que les sauts raccourcissent */
A.ordonner = (traits, depart) => {
  const reste = traits.filter((t) => t.length).map((t) => t.slice()), O = []; let ici = depart || G.encrier;
  while (reste.length) { let bi = 0, bd = 1e18, br = 0, bk = 0;
    reste.forEach((t, i) => { const ferme = t.length > 8 && dist2(t[0], t[t.length - 1]) < 1;
      if (ferme) { for (let k = 0; k < t.length; k += 3) { const d = dist2(ici, t[k]); if (d < bd) { bd = d; bi = i; br = 0; bk = k; } } }
      else { const d0 = dist2(ici, t[0]), d1 = dist2(ici, t[t.length - 1]); if (d0 < bd) { bd = d0; bi = i; br = 0; bk = 0; } if (d1 < bd) { bd = d1; bi = i; br = 1; bk = 0; } } });
    let t = reste.splice(bi, 1)[0]; if (bk) t = t.slice(bk).concat(t.slice(1, bk + 1)); if (br) t.reverse(); O.push(t); ici = t[t.length - 1]; }
  const saut = (i, j) => Math.sqrt(dist2(i < 0 ? depart || G.encrier : O[i][O[i].length - 1], j >= O.length ? G.encrier : O[j][0]));
  for (let passe = 0; passe < 6; passe++) { let gagne = false;
    for (let i = 0; i < O.length; i++) for (let j = i; j < O.length; j++) { // retourner O[i..j] (ordre et sens)
      const avant = saut(i - 1, i) + saut(j, j + 1);
      const a = i ? O[i - 1][O[i - 1].length - 1] : depart || G.encrier, b = j + 1 < O.length ? O[j + 1][0] : G.encrier;
      const apres = Math.sqrt(dist2(a, O[j][O[j].length - 1])) + Math.sqrt(dist2(O[i][0], b));
      if (apres < avant - 0.5) { const s = O.slice(i, j + 1).reverse(); for (const t of s) t.reverse(); O.splice(i, s.length, ...s); gagne = true; } }
    if (!gagne) break; }
  /* deux traits bout à bout n'en font qu'un : la plume ne se lève pas */
  const U = []; for (const t of O) { const p = U[U.length - 1]; if (p && dist2(p[p.length - 1], t[0]) < 1.7) p.push(...t.slice(1)); else U.push(t.slice()); }
  return U; };

/* ================================ le programme : des mouvements, puis des degrés de came ================================ */
/* un tour : [repos 38° : la pile monte, la plume va boire] puis le travail, puis le retour à l'encrier. */
const REPOS = A.REPOS = { monte: 10, trempe: 22, total: 38 };
const N = A.N = 2880; // échantillons de taille par tour (0,125°)
const NP = A.NP = 2048; // points du profil d'une came
/* degrés de came qu'il faut à un saut pour que la pente reste douce (≤ 45°) sur les deux cames du bras */
const coutSaut = (a, b) => { const p = [0, 0], q = [0, 0]; inverse(a[0], a[1], p); inverse(b[0], b[1], q); let m = 0; for (let j = 0; j < 2; j++) { const s = G.suiveurs[j]; m = Math.max(m, Math.abs(enroule(q[j] - p[j])) / s.ratio * s.Lf); } return 5 + m * 1.55 / 52 * 180 / PI; };
function mouvements(traits, poids) {
  const M = []; let ici = G.encrier, ti = 0;
  for (const t of traits) {
    M.push({ genre: 'va', a: ici, b: t[0], deg: coutSaut(ici, t[0]) }); M.push({ genre: 'pose', a: t[0], deg: 7.5 });
    for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i], l = Math.sqrt(dist2(a, b)); if (l < 1e-6) continue;
      const av = t[Math.max(0, i - 3)], ap = t[Math.min(t.length - 1, i + 2)], x1 = a[0] - av[0], y1 = a[1] - av[1], x2 = ap[0] - b[0], y2 = ap[1] - b[1], n = Math.hypot(x1, y1) * Math.hypot(x2, y2), tourne = n > 0.1 ? Math.acos(borne((x1 * x2 + y1 * y2) / n, -1, 1)) : 0;
      M.push({ genre: 'trait', a, b, l, deg: l * G.parMm * (1 + tourne * 0.55) * (poids ? poids[ti] : 1), ti: ti++ }); }
    M.push({ genre: 'leve', a: t[t.length - 1], deg: 7.5 }); ici = t[t.length - 1];
  }
  return { M, fin: ici, n: ti };
}
G.parMm = 0.52; // degrés de came par millimètre de trait
/* répartit les mouvements sur K tours ; rend les tours : listes de {deg, genre, a, b, ti} qui remplissent exactement 360° - repos */
function repartir(M, forceK) {
  const libre = 360 - REPOS.total, retour = (p) => coutSaut(p, G.encrier);
  const total = M.reduce((s, m) => s + m.deg, 0);
  let K = forceK || borne(Math.ceil(total * 1.05 / (libre - 24)), 1, G.maxTours);
  const cible = total / K; const tours = []; let cur = [], somme = 0, ici = G.encrier, i = 0, dessus = false;
  const clore = () => { if (dessus) { cur.push({ genre: 'leve', a: ici, deg: 6.5 }); } cur.push({ genre: 'va', a: ici, b: G.encrier, deg: retour(ici) }); tours.push(cur); cur = []; somme = 0; ici = G.encrier; };
  while (i < M.length) { const m = M[i];
    if (tours.length < K - 1 && somme + m.deg > cible && somme > 0 && (m.genre === 'va' || somme + m.deg > cible + 22)) {
      const etait = dessus, p = ici; clore(); // on coupe : lever, rentrer boire ; au tour suivant on revient et on se repose
      if (etait) { cur.push({ genre: 'va', a: G.encrier, b: p, deg: retour(p) }, { genre: 'pose', a: p, deg: 6.5 }); ici = p; somme += retour(p) + 6.5; } else dessus = false;
      continue; }
    if (m.genre === 'va') cur.push({ genre: 'va', a: ici, b: m.b, deg: coutSaut(ici, m.b) }); else cur.push(m); somme += m.deg; if (m.genre === 'pose') dessus = true; else if (m.genre === 'leve') dessus = false; ici = m.b || m.a; i++; }
  dessus = false; clore();
  // trop plein : on presse les traits, jamais les sauts ni les levers (leurs pentes coinceraient)
  return tours.map((L) => { let t = 0, f = 0; for (const m of L) if (m.genre === 'trait') t += m.deg; else f += m.deg; const k = libre / (t + f); return k >= 1 || t <= 0 ? { L, k, kf: k } : { L, k: (libre - f) / t, kf: 1 }; });
}
/* les consignes des trois leviers, échantillon par échantillon */
function consignes(tour, sortie) {
  const U = G.hPlume.u, c = sortie || [new Float64Array(N), new Float64Array(N), new Float64Array(N)], q = [0, 0], qa = [0, 0], qb = [0, 0];
  const ecrire = (i, u, v, lev) => { inverse(u, v, q); for (let j = 0; j < 2; j++) { const s = G.suiveurs[j]; c[j][i] = (q[j] - s.mi) / s.ratio; } c[2][i] = lev; };
  const E = G.encrier, D = N / 360;
  let i = 0; const jusqu = (deg, f) => { const fin = Math.min(N, Math.round(deg * D)), i0 = i; for (; i < fin; i++) f((i - i0 + 0.5) / Math.max(1, fin - i0)); };
  jusqu(REPOS.monte, () => ecrire(i, E[0], E[1], U.haut));
  jusqu(REPOS.monte + REPOS.trempe, (t) => ecrire(i, E[0], E[1], mel(U.haut, U.encre, doux(Math.min(t, 1 - t) / 0.42))));
  jusqu(REPOS.total, () => ecrire(i, E[0], E[1], U.haut));
  let deg = REPOS.total;
  for (const m of tour.L) { const d = m.deg * (m.genre === 'trait' ? tour.k : tour.kf); deg += d;
    if (m.genre === 'va') { inverse(m.a[0], m.a[1], qa); inverse(m.b[0], m.b[1], qb); jusqu(deg, (t) => { const r = mel(t * t * (3 - 2 * t), t, 0.25); for (let j = 0; j < 2; j++) { const s = G.suiveurs[j]; c[j][i] = (mel(qa[j], qb[j], r) - s.mi) / s.ratio; } c[2][i] = U.haut; }); } // plume levée : on va droit dans les angles du bras
    else if (m.genre === 'pose') jusqu(deg, (t) => ecrire(i, m.a[0], m.a[1], mel(U.haut, U.bas, doux(t * 1.08))));
    else if (m.genre === 'leve') jusqu(deg, (t) => ecrire(i, m.a[0], m.a[1], mel(U.bas, U.haut, doux(t * 1.08 - 0.08))));
    else jusqu(deg, (t) => ecrire(i, mel(m.a[0], m.b[0], t), mel(m.a[1], m.b[1], t), U.bas)); }
  jusqu(360, () => ecrire(i, E[0], E[1], U.haut));
  return c;
}

/* ================================ la taille et la lecture des cames ================================ */
/* place du galet (ou de la fraise) quand le levier est à u, dans le repère de la came tournée de phi */
const galet = (A.galet = (j, u, out) => { const s = G.suiveurs[j], b = s.beta0 + s.sgn * u; out = out || [0, 0]; out[0] = s.P[0] + s.Lf * Math.cos(b); out[1] = s.P[1] + s.Lf * Math.sin(b); return out; });
const pointTaille = (j, u, phi, out) => { const p = galet(j, u, out), c = Math.cos(phi), s = Math.sin(phi), x = p[0], y = p[1]; p[0] = c * x + s * y; p[1] = -s * x + c * y; return p; }; // tourné de -phi
/* un coup de fraise : le disque de rayon rg centré en (x, y) enlève la matière (came lue en rayons) */
const fraiser = (A.fraiser = (R, x, y) => {
  const d = Math.hypot(x, y), rg = G.rg, a = Math.atan2(y, x), demi = Math.asin(Math.min(1, rg / d)), pas = TAU / NP;
  const k0 = Math.ceil((a - demi) / pas), k1 = Math.floor((a + demi) / pas);
  for (let k = k0; k <= k1; k++) { const da = k * pas - a, s = d * Math.sin(da), h = rg * rg - s * s; if (h <= 0) continue; const r = d * Math.cos(da) - Math.sqrt(h), q = ((k % NP) + NP) % NP; if (r < R[q]) R[q] = r; }
});
const brut = (A.brut = () => new Float32Array(NP).fill(G.brut));
/* taille la came du suiveur j d'après ses consignes, de l'échantillon i0 à i1 (un tour = N) */
const tailler = (A.tailler = (R, cons, j, i0, i1) => { const p = [0, 0]; for (let i = i0; i < i1; i++) { pointTaille(j, cons[i % N], TAU * (i % N) / N, p); fraiser(R, p[0], p[1]); } });

/* la lecture : le ressort pousse le galet vers l'arbre jusqu'à ce qu'il touche. Rend l'angle u du levier. R = profil, phi = angle de la came */
const COS = new Float64Array(NP), SIN = new Float64Array(NP); for (let k = 0; k < NP; k++) { COS[k] = Math.cos(TAU * k / NP); SIN[k] = Math.sin(TAU * k / NP); }
const palper = (A.palper = (R, j, phi) => {
  const s = G.suiveurs[j], rg = G.rg, pas = TAU / NP, demi = 0.27, P = s.P, Lf = s.Lf;
  const k0 = Math.floor((s.contact - phi - demi) / pas), k1 = Math.ceil((s.contact - phi + demi) / pas), c = Math.cos(phi), sn = Math.sin(phi);
  let u = s.uMin;
  for (let k = k0; k <= k1; k++) { const q = ((k % NP) + NP) % NP, r = R[q], lx = r * COS[q], ly = r * SIN[q], x = c * lx - sn * ly - P[0], y = sn * lx + c * ly - P[1], d2 = x * x + y * y, d = Math.sqrt(d2);
    const ca = (Lf * Lf + d2 - rg * rg) / (2 * Lf * d); if (ca >= 1) continue; const al = ca <= -1 ? PI : Math.acos(ca), v = enroule(s.sgn * (Math.atan2(y, x) - s.beta0)) + al; if (v > u) u = v; }
  return Math.min(u, s.uMax);
});

/* ================================ tout le calcul d'un dessin ================================ */
/* traits : tableaux de [u, v] sur la feuille (mm, origine au centre) */
A.preparerTraits = (traits, libre) => {
  const W = G.feuille.l / 2 - 14, H = G.feuille.h / 2 - 12;
  let T = traits.filter((t) => t && t.length).map((t) => t.map((q) => [borne(q[0], -W, W), borne(q[1], -H, H)]));
  T = T.map((t) => { if (t.length === 1 || longueur(t) < 0.8) return [t[0], [t[0][0] + 1.2, t[0][1] + 0.3]]; let r = A.reechantillonner(t, 1.1); if (libre) r = A.adoucir(r, 4); return r; });
  return A.ordonner(T);
};
function compiler1(O, poids, forceK) {
  const mv = mouvements(O, poids), tours = repartir(mv.M, forceK), cames = [], cons = [];
  for (let t = 0; t < tours.length; t++) { const c = consignes(tours[t]); cons.push(c); const L = []; for (let j = 0; j < 3; j++) { const R = brut(); tailler(R, c[j], j, 0, N); L.push(R); } cames.push(L); }
  return { traits: O, tours, K: tours.length, cons, cames, mv };
}
/* lit les cames comme le fera la machine : points de la plume posée, tour par tour */
A.lecture = (P, pas) => {
  pas = pas || 0.2; const O = []; let cur = null; const q = [0, 0];
  for (let t = 0; t < P.K; t++) for (let a = 0; a < 360; a += pas) {
    const phi = rad(a), h = hDeU(palper(P.cames[t][2], 2, phi));
    if (h <= 0.0 && !(a < REPOS.total)) { directe(MI[0] + G.suiveurs[0].ratio * palper(P.cames[t][0], 0, phi), MI[1] + G.suiveurs[1].ratio * palper(P.cames[t][1], 1, phi), q); if (!cur) { cur = []; cur.tour = t; cur.a = a; O.push(cur); } cur.push([q[0], q[1], t * 360 + a]); }
    else cur = null; }
  return O;
};
/* écart entre le dessin voulu et le dessin relu, dans les deux sens (mm) */
A.ecart = (voulu, lu) => {
  const C = 4, grille = (T) => { const g = new Map(); for (const t of T) for (let i = 0; i < t.length; i++) { const a = t[i], b = t[Math.min(t.length - 1, i + 1)], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)); for (let k = 0; k < n; k++) { const x = mel(a[0], b[0], k / n), y = mel(a[1], b[1], k / n), c = Math.floor(x / C) + ',' + Math.floor(y / C); let l = g.get(c); if (!l) g.set(c, (l = [])); l.push(x, y); } } return g; };
  const pres = (g, x, y) => { let d = 1e9; const i = Math.floor(x / C), j = Math.floor(y / C); for (let r = 1; r <= 8 && d > (r - 1) * C * (r - 1) * C; r = r * 2) for (let a = i - r; a <= i + r; a++) for (let b = j - r; b <= j + r; b++) { const l = g.get(a + ',' + b); if (l) for (let k = 0; k < l.length; k += 2) { const e = (l[k] - x) ** 2 + (l[k + 1] - y) ** 2; if (e < d) d = e; } } return Math.sqrt(Math.min(d, 1600)); };
  const un = (A1, B) => { const g = grille(B), D = []; const tous = []; for (const t of A1) for (let i = 0; i < t.length; i++) { const d = pres(g, t[i][0], t[i][1]); D.push(d); tous.push([t[i][0], t[i][1], d]); } const E = D.slice().sort((a, b) => a - b); return { moy: D.reduce((s, x) => s + x, 0) / (D.length || 1), p99: E[Math.floor(E.length * 0.99)] || 0, max: E[E.length - 1] || 0, tous }; };
  const a = un(lu, voulu), b = un(voulu, lu);
  return { moy: (a.moy + b.moy) / 2, p99: Math.max(a.p99, b.p99), max: Math.max(a.max, b.max), trace: a, manque: b };
};
/* compile avec vérification : là où la relecture s'écarte (creux plus serré que le galet, pente trop forte), on ralentit et on retaille */
A.compiler = (traits, o) => {
  o = o || {}; const O = A.preparerTraits(traits, o.libre); if (!O.length) return null;
  let poids = null, P = compiler1(O, null, o.tours), passes = 0;
  const seuil = o.seuil || 0.75;
  while (passes < (o.passes === undefined ? 3 : o.passes)) {
    const lu = A.lecture(P, 0.25), e = A.ecart(O, lu);
    if (e.p99 < seuil && e.max < 2.2) break;
    const segs = []; let ti = 0; for (const t of O) for (let i = 1; i < t.length; i++) { const a = t[i - 1], b = t[i]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue; segs[ti++] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
    if (!poids) poids = new Float32Array(ti).fill(1);
    const mauvais = e.manque.tous.filter((q) => q[2] > seuil * 0.8).concat(e.trace.tous.filter((q) => q[2] > seuil));
    if (!mauvais.length) break;
    const vu = new Uint8Array(ti); for (const q of mauvais) for (let i = 0; i < ti; i++) if (!vu[i] && Math.abs(segs[i][0] - q[0]) < 3.5 && Math.abs(segs[i][1] - q[1]) < 3.5) vu[i] = 1;
    for (let i = 0; i < ti; i++) if (vu[i]) poids[i] = Math.min(4, poids[i] * 1.7);
    P = compiler1(O, poids, o.tours); passes++;
  }
  P.passes = passes; P.longueur = O.reduce((s, t) => s + longueur(t), 0);
  return P;
};
/* diagnostic des pentes : le plus grand angle de pression (degrés) des trois cames de chaque tour */
A.pentes = (P) => { const O = [0, 0, 0]; for (let t = 0; t < P.K; t++) for (let j = 0; j < 3; j++) { const R = P.cames[t][j]; for (let k = 0; k < NP; k++) { const d = (R[(k + 8) % NP] - R[(k - 8 + NP) % NP]) / (16 * TAU / NP), a = Math.atan(Math.abs(d) / R[k]) * 180 / PI; if (a > O[j]) O[j] = a; } } return O; };

/* ================================ le train d'engrenages, en données (le même pour la scène et pour le moteur) ================================ */
const TRAIN = A.TRAIN = (() => {
  const AXE = G.axe, S = G.epaule, Z1 = G.plinthe + 14, PJ = G.suiveurs.map((s) => [AXE[0] + s.P[0], AXE[1] + s.P[1]]);
  const pose5 = (a, za, b, zb, m) => { const d = m * (za + zb) / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [a[0] + dx / l * d, a[1] + dy / l * d]; };
  const inter = (c1, r1, c2, r2, cote) => { const dx = c2[0] - c1[0], dy = c2[1] - c1[1], d = Math.hypot(dx, dy), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a)); return [c1[0] + dx / d * a - cote * dy / d * h, c1[1] + dy / d * a + cote * dx / d * h]; };
  const c2 = [AXE[0] + 52.5, AXE[1]], c4 = [c2[0] + 50.4 * Math.cos(-0.25), c2[1] + 50.4 * Math.sin(-0.25)], c5 = [c4[0] + 72, c4[1] + 2], c6 = [c4[0] + 136, c4[1] + 12], c7 = [c4[0] + 179.5, c4[1] + 6];
  const q5 = pose5(c4, 40, c5, 48, 1.5), q6 = pose5(q5, 48, c6, 40, 1.5), q7 = pose5(q6, 40, c7, 10, 1.5);
  const m0 = 2.8, m1 = 1.9, I0 = inter(PJ[0], m0 * (56 + 20) / 2, S, m0 * (14 + 20) / 2, -1), I1 = inter(PJ[1], m1 * (56 + 16) / 2, S, m1 * (14 + 16) / 2, 1);
  const roues = [ // [nom, arbre, centre, dents, module, z, épaisseur]
    ['W1', 'cames', AXE, 96, 1, Z1 + 6, 5], ['P2', 'a2', c2, 9, 1, Z1 + 6, 10], ['W2', 'a2', c2, 60, 1.2, Z1 + 16, 4], ['P4', 'a4', c4, 24, 1.2, Z1 + 16, 6], ['W4', 'a4', c4, 40, 1.5, Z1 + 28, 4],
    ['I5', 'ressort', q5, 48, 1.5, Z1 + 28, 4], ['I6', 'a6', q6, 40, 1.5, Z1 + 28, 4], ['P7', 'air', q7, 10, 1.5, Z1 + 28, 8],
    ['sect0', 'palpeur0', PJ[0], 56, m0, -40, 5], ['fou0', 'fou0', I0, 20, m0, -40, 4.5], ['pin0', 'epaule', S, 14, m0, -40, 7],
    ['sect1', 'palpeur1', PJ[1], 56, m1, -58, 4.5], ['fou1', 'fou1', I1, 16, m1, -58, 4.5], ['pin1', 'coude', S, 14, m1, -58, 6.5]];
  const dents = [['W1', 'P2'], ['W2', 'P4'], ['W4', 'I5'], ['I5', 'I6'], ['I6', 'P7'], ['sect0', 'fou0'], ['fou0', 'pin0'], ['sect1', 'fou1'], ['fou1', 'pin1']];
  return { Z1, PJ, c2, c4, q5, q6, q7, m0, m1, I0, I1, roues, dents };
})();
/* le mécanisme au format du contrat (arbres, pièces, liaisons), cames comprises */
A.donnees = () => {
  const arbres = new Map(), pieces = [], liaisons = [];
  const arbre = (id, c) => { if (!arbres.has(id)) arbres.set(id, { id, p: [c[0], c[1]], z0: G.plinthe, z1: 40, r: 4 }); };
  for (const [nom, a, c, z, m, zz, ep] of TRAIN.roues) { arbre(a, c); pieces.push({ id: nom, arbre: a, type: z < 16 ? 'pignon' : 'roue', dents: z, module: m, z: zz, ep }); }
  for (const [a, b] of TRAIN.dents) liaisons.push({ type: 'engrene', a, b });
  const prog = P;
  if (prog) for (let k = 0; k < prog.K; k++) for (let j = 0; j < 3; j++) { const s = G.suiveurs[j], R = prog.slots[k][j].R; pieces.push({ id: 'came' + k + j, arbre: 'cames', type: 'came', z: G.zSuiveur + j * G.etage - k * 3 * G.etage, ep: G.ep, etage: k, forme: { contour: Array.from({ length: 360 }, (_, i) => R[Math.round(i * NP / 360) % NP]) } });
    liaisons.push({ type: 'came', came: 'came' + k + j, levier: 'levier' + j, L: s.Lf, r0: G.repos, dir: s.contact }); }
  for (let j = 0; j < 3; j++) arbre('palpeur' + j, TRAIN.PJ[j]);
  arbre('cames', G.axe);
  for (let j = 0; j < 3; j++) pieces.push({ id: 'levier' + j, arbre: 'palpeur' + j, type: 'levier', z: G.zSuiveur + j * G.etage, ep: 3.4, forme: { longueur: G.suiveurs[j].Lf }, phase: G.suiveurs[j].beta0 - PI / 2 });
  return { nom: 'automate', arbres: [...arbres.values()], pieces, liaisons, cadrans: [] };
};
Object.defineProperty(A, 'mecanisme', { get: () => A.donnees(), configurable: true });

/* ================================ la machine : ce qui se passe quand l'arbre tourne ================================ */
const DUREE = A.DUREE = 40;            // secondes par tour de came, régulateur au milieu
const JEU = 0.0016;                    // jeu des articulations (rad) : la petite maladresse
const etat = A.etat = { eclate: 0, mode: 'vide', phase: 0, t: 0, vitesse: 1, outil: 'voir', nom: 'voilier', encre: [], posee: false, plume: [0, 0, 10], q: [0, 0], u: [0, 0, 0], niveau: 0, tour: 0, angle: 0, train: 0, K: 0, attente: 0, taille: null, traits: [], derange: false, evenements: [] };
let P = null;                          // le programme en cours : { K, cames: [[{R, off, de}]×3]×K, cons, traits }
A.programme = () => P;
const came = (R, k, j) => ({ R, off: 0, neuf: R.slice(), de: [k, j] });
const charger = (prog) => { prog.slots = prog.cames.map((L, k) => L.map((R, j) => came(R, k, j))); return prog; };
const PRETS = ['voilier', 'chat', 'marguerite'];
const cacheProg = {};
A.programmeDe = (nom) => cacheProg[nom] || (cacheProg[nom] = A.compiler(A.DESSINS[nom]()));
const neuf = (nom) => { const c = A.programmeDe(nom); return charger({ ...c, cames: c.cames.map((L) => L.map((R) => R.slice())), nom }); };

/* la hauteur à laquelle se trouve la pile : entier = le tour dont les cames sont devant les galets */
const niveauDe = (phase, K) => { const k = Math.floor(phase), a = (phase - k) * 360, avant = k ? k - 1 : Math.min(etat.avant0 || 0, K - 1); return a < REPOS.monte ? mel(avant, k, doux(a / REPOS.monte)) : k; };
const q2 = [0, 0];
function lireMachine(dt, muet) {
  const k = Math.min(P.K - 1, Math.floor(etat.phase)), a = (etat.phase - Math.floor(etat.phase)) * TAU, L = P.slots[k];
  etat.tour = k; etat.angle = a; etat.niveau = niveauDe(Math.min(etat.phase, P.K - 1e-9), P.K);
  for (let j = 0; j < 3; j++) etat.u[j] = palper(L[j].R, j, a + L[j].off);
  const jeu = JEU * (0.6 + 0.4 * etat.vitesse);
  for (let j = 0; j < 2; j++) { const v = MI[j] + G.suiveurs[j].ratio * etat.u[j]; etat.q[j] = borne(etat.q[j], v - jeu, v + jeu); }
  directe(etat.q[0], etat.q[1], q2);
  /* le tremblement de la plume d'oie : minuscule, et d'autant plus que ça va vite */
  etat.tremble += dt * 58 * Math.sqrt(etat.vitesse); const am = 0.11 * Math.sqrt(etat.vitesse);
  q2[0] += am * Math.sin(etat.tremble) * Math.sin(etat.tremble * 0.37); q2[1] += am * Math.cos(etat.tremble * 1.13);
  let h = hDeU(etat.u[2]); const E = G.encrier, pres = (q2[0] - E[0]) ** 2 + (q2[1] - E[1]) ** 2 < 100;
  const posee = h <= 0 && !pres; if (!pres) h = Math.max(h, 0);
  if (pres && h < G.hPlume.encre * 0.5) { etat.charge = 1; }
  if (posee && !muet) deposer(q2[0], q2[1]);
  etat.posee = posee; etat.plume[0] = q2[0]; etat.plume[1] = q2[1]; etat.plume[2] = h;
}
function deposer(x, y) {
  const d = etat.posee ? Math.hypot(x - etat.plume[0], y - etat.plume[1]) : 0;
  const c = etat.charge, al = 0.8 + 0.2 * c, w = 1.0 + 0.36 * c;
  if (!etat.posee) etat.encre.push([x, y, x, y, 2.2 + 0.7 * c, 0.96]);           // la goutte du départ
  else if (d > 0.02 && d < 12) { etat.encre.push([etat.plume[0], etat.plume[1], x, y, w, al]); etat.charge = Math.max(0, c - d / 2600); }
  else if (d <= 0.02) { etat.posee = true; return; }
  if (etat.encre.length > 30000) etat.encre.splice(0, 8000);
}
/* fait tourner l'arbre de dtours (pas de came assez fins pour que la plume n'oublie rien) */
function avancer(dtours, dt, muet) {
  const n = Math.max(1, Math.ceil(Math.abs(dtours) * 360 / 0.22)), d = dtours / n;
  for (let i = 0; i < n; i++) { etat.phase += d; if (etat.phase >= P.K) { etat.phase = P.K - 1e-6; lireMachine(dt / n, muet); etat.mode = 'admire'; etat.attente = 0; etat.posee = false; etat.evenements.push('fini'); return; } etat.train += d; lireMachine(dt / n, muet); }
}
/* repartir du début d'une feuille, en ayant déjà dessiné la fraction f (0..1) */
A.aller = (f) => { etat.avant0 = 0; etat.encre.length = 0; etat.effacer = true; etat.phase = 0; etat.posee = false; etat.charge = 1; etat.tremble = 0; etat.mode = 'dessine'; const q = inverse(G.encrier[0], G.encrier[1]); etat.q[0] = q[0]; etat.q[1] = q[1]; lireMachine(0.001, true); const fin = f * P.K, pas = 0.22 / 360; while (etat.phase < fin - pas) { etat.phase += pas; etat.train += pas; lireMachine(DUREE * pas, false); } lireMachine(0.001, true); };

A.creer = (o) => { o = o || {}; etat.vitesse = 1; etat.derange = false; etat.outil = 'voir'; etat.nom = o.nom || 'voilier'; P = neuf(etat.nom); etat.K = P.K; etat.traits = P.traits; etat.train = 0; A.aller(o.debut === undefined ? 0.445 : o.debut); if (A.scene) A.scene.refaire(); return A; };

/* ---- un nouveau dessin : on taille les cames, puis on dessine ---- */
const DUREE_TAILLE = (i) => (i === 0 ? 5 : i === 1 ? 2.6 : 1.05);
A.dessin = (points, o) => {
  o = o || {};
  /* accepte une liste de traits, ou une liste de points coupée par des null */
  let T = []; if (points.length && points[0] && typeof points[0][0] === 'number') { let c = []; for (const q of points) { if (!q) { if (c.length) T.push(c); c = []; } else c.push(q); } if (c.length) T.push(c); } else T = points;
  const c = A.compiler(T, { libre: o.libre !== false }); if (!c) return false;
  const prog = { ...c, nom: o.nom || 'à soi', cames: c.cames.map((L) => L.map(() => brut())) };
  P = charger(prog); P.final = c.cames; etat.K = P.K; etat.traits = P.traits; etat.nom = prog.nom; etat.derange = false;
  /* l'ordre : de bas en haut de la pile, la came neuve se pose sur les précédentes */
  const ordre = []; for (let k = P.K - 1; k >= 0; k--) for (let j = 0; j < 3; j++) ordre.push([k, j]);
  etat.taille = { ordre, c: 0, i: 0, t: -1.2, posees: 0 }; etat.mode = 'taille'; etat.phase = 0; etat.posee = false; etat.encre.length = 0; etat.effacer = true;
  const q = inverse(G.encrier[0], G.encrier[1]); etat.q[0] = q[0]; etat.q[1] = q[1]; etat.plume[0] = G.encrier[0]; etat.plume[1] = G.encrier[1]; etat.plume[2] = G.hPlume.haut;
  if (A.scene) A.scene.refaire();
  return true;
};
/* un pas de taille : la came tourne devant la fraise, qui suit exactement la place qu'occupera le galet */
function tailler1(dt) {
  const T = etat.taille; if (T.c >= T.ordre.length) { finirTaille(); return; }
  T.t += dt; if (T.t < 0) return;
  const [k, j] = T.ordre[T.c], duree = DUREE_TAILLE(T.c), vise = Math.min(N, Math.floor(T.t / duree * N));
  if (vise > T.i) { tailler(P.slots[k][j].R, P.cons[k][j], j, T.i, vise); T.i = vise; etat.evenements.push('taille'); }
  if (T.i >= N && T.t > duree + 0.25) { P.slots[k][j].R.set(P.final[k][j]); P.slots[k][j].neuf = P.final[k][j].slice(); T.c++; T.i = 0; T.t = -0.2; etat.evenements.push('posee'); }
}
function finirTaille() { for (let k = 0; k < P.K; k++) for (let j = 0; j < 3; j++) { P.slots[k][j].R.set(P.final[k][j]); P.slots[k][j].neuf = P.final[k][j].slice(); } etat.taille = null; etat.mode = 'dessine'; etat.avant0 = 0; etat.phase = 0; etat.charge = 1; if (A.scene) A.scene.refaire(); }
A.passerTaille = () => { if (etat.mode === 'taille') finirTaille(); };

A.pas = (dt) => {
  if (!P) return; etat.t += dt; const v = etat.vitesse;
  if (etat.mode === 'dessine') avancer(dt * v / DUREE, dt, false);
  else if (etat.mode === 'taille') { etat.train += dt * v / DUREE; tailler1(dt); }
  else if (etat.mode === 'admire') { etat.attente += dt; etat.train += dt * v / DUREE * 0.3; if (etat.attente > 9) { etat.mode = 'change'; etat.attente = 0; etat.change = false; etat.avant1 = P.K - 1; } }
  else if (etat.mode === 'change') { etat.attente += dt; etat.train += dt * v / DUREE; if (etat.attente > 1.45 && !etat.change) { etat.change = true; etat.effacer = true; etat.encre.length = 0; if (!etat.derange && PRETS.includes(P.nom)) { const i = (PRETS.indexOf(P.nom) + 1) % PRETS.length; P = neuf(PRETS[i]); etat.K = P.K; etat.nom = P.nom; etat.traits = P.traits; if (A.scene) A.scene.refaire(); } }
    if (etat.attente > 3) { etat.mode = 'dessine'; etat.avant0 = etat.avant1; etat.phase = 0; etat.charge = 1; } }
  else if (etat.mode === 'trace') etat.train += dt * v / DUREE * 0.3;
  if (etat.evenements.length > 50) etat.evenements.splice(0, 40);
  bruits(dt);
};
/* les bruits, annoncés à ro-sons : la plume qui gratte, l'encrier, la pile qui monte d'un cran, la fraise, la came posée, la fin de la feuille */
const bru = { x: 0, y: 0, posee: false, tour: 0, mode: '', c: 0, t: 0, dent: 0, bu: false };
function bruits(dt) {
  if (!RO.dire || typeof window === 'undefined') return;
  const dire = (genre, force, hauteur) => RO.dire('son', { genre, force, hauteur: hauteur || 1 }), E = G.encrier, x = etat.plume[0], y = etat.plume[1];
  const v = Math.hypot(x - bru.x, y - bru.y) / Math.max(dt, 1e-4); bru.x = x; bru.y = y; bru.t -= dt;
  if (etat.mode === 'dessine') {
    if (etat.posee && !bru.posee) dire('plume', 0.4, 0.8);
    else if (etat.posee && v > 4 && bru.t < 0) { bru.t = 0.13 + 0.05 * Math.sin(etat.t * 7.3); dire('plume', borne(0.12 + v / 260, 0.12, 0.5), borne(0.85 + v / 300, 0.85, 1.35)); }
    const boit = !etat.posee && Math.hypot(x - E[0], y - E[1]) < 10 && etat.plume[2] < G.hPlume.encre * 0.6; if (boit && !bru.bu) dire('goutte', 0.12, 0.7); bru.bu = boit;
    if (etat.tour !== bru.tour) dire('accroche', 0.22, 0.8);
  }
  if (etat.mode === 'taille' && etat.taille) { const T = etat.taille; if (T.t > 0 && T.i > 0 && T.i < N) dire('frottement', 0.28 + 0.1 * Math.sin(etat.t * 5.1), 1.7); if (T.c !== bru.c) { dire('declic', 0.35); dire('timbre', 0.06, 1.6); } bru.c = T.c; }
  if (etat.mode === 'admire' && bru.mode === 'dessine') dire('timbre', 0.3, 1.2);
  const d = Math.floor(etat.train * 56 / 2); if (d !== bru.dent && etat.mode !== 'trace') dire('clic', 0.05, 0.9); bru.dent = d;
  bru.posee = etat.posee; bru.tour = etat.tour; bru.mode = etat.mode;
}

/* ---- tracer au doigt (la scène appelle) ---- */
A.tracer = () => { etat.mode = 'trace'; etat.trace = []; etat.encre.length = 0; etat.effacer = true; const q = inverse(G.encrier[0], G.encrier[1]); etat.q[0] = q[0]; etat.q[1] = q[1]; etat.plume[0] = G.encrier[0]; etat.plume[1] = G.encrier[1]; etat.plume[2] = G.hPlume.haut; etat.phase = 0; etat.posee = false; };
A.traceFinie = () => { if (etat.mode !== 'trace') return false; if (!etat.trace.length || etat.trace.reduce((s, t) => s + longueur(t), 0) < 20) return false; return A.dessin(etat.trace, { libre: true }); };

/* ---- déranger ---- */
A.regulateur = (v) => { etat.vitesse = borne(v, 0.25, 6); };
const slot = (k, j) => P && P.slots[k] && P.slots[k][j];
A.decaler = (k, j, crans) => { const c = slot(k, j); if (!c) return; c.off += rad(6) * (crans || 1); etat.derange = true; };
A.echanger = (k1, j1, k2, j2) => { const a = slot(k1, j1), b = slot(k2, j2); if (!a || !b || a === b) return; P.slots[k1][j1] = b; P.slots[k2][j2] = a; etat.derange = true; if (A.scene) A.scene.refaire(); };
/* un coup de lime à l'angle psi de la came (repère de la came) : un creux doux */
A.limer = (k, j, psi, prof) => { const c = slot(k, j); if (!c) return; prof = prof || 0.25; const pas = TAU / NP, demi = 0.11, k0 = Math.floor((psi - demi) / pas), k1 = Math.ceil((psi + demi) / pas);
  for (let i = k0; i <= k1; i++) { const q = ((i % NP) + NP) % NP, x = enroule(i * pas - psi) / demi; if (Math.abs(x) >= 1) continue; c.R[q] = Math.max(G.alesage + 14, c.neuf[q] - 9, c.R[q] - prof * (1 - x * x) ** 2); } etat.derange = true; if (A.scene) A.scene.touchee(c); };
A.reparer = () => { if (!P) return; const L = []; for (const l of P.slots) for (const c of l) L.push(c); for (const c of L) { P.slots[c.de[0]][c.de[1]] = c; c.R.set(c.neuf); c.off = 0; } etat.derange = false; if (A.scene) A.scene.refaire(); };
}

/* ================================ la scène : les formes ================================ */
{
const A = RO.automate, G = A.GEO, etat = A.etat, PI = Math.PI, TAU = 2 * PI, mel = (a, b, t) => a + (b - a) * t, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const AXE = G.axe, S = G.epaule, ZF = G.zSuiveur, ET = G.etage, BAS = G.plinthe, O = G.feuille.o;
const Sj = A.GEO.suiveurs, PJ = Sj.map((s) => [AXE[0] + s.P[0], AXE[1] + s.P[1]]);
const SC = A.scene = {};
let F = null, N_ = null;
const mat = (M, m, f) => { M.mat = F.mat(m); M.fini = f === undefined ? N_.rond : f; };
/* cylindre chanfreiné, vertical */
const rond = (M, x, y, r, z0, z1, n, c, ri) => { c = c === undefined ? Math.min(r * 0.14, (z1 - z0) * 0.25) : c; ri = ri || 0; F.revolution(M, [[ri, z1, 0], [r - c, z1, 0], [r, z1 - c, 1], [r, z0 + c, 0], [r - c, z0, 1], [ri, z0, 0]], n || 28, { x, y }); };
/* barre à bouts ronds de a (rayon ra) à b (rayon rb), taille au milieu */
const barre = (M, a, b, ra, rb, z0, z1, taille, c) => { const th = Math.atan2(b[1] - a[1], b[0] - a[0]), P = [], k = 9, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = Math.cos(th), uy = Math.sin(th), w = (taille || Math.min(ra, rb) * 0.75);
  for (let i = 0; i <= k; i++) { const g = th - PI * 0.62 + PI * 1.24 * i / k; P.push([b[0] + rb * Math.cos(g), b[1] + rb * Math.sin(g)]); }
  for (let i = 1; i < 6; i++) { const t = 1 - i / 6, d = mel(ra * 0.9, L - rb * 0.9, t); P.push([a[0] + ux * d - uy * w, a[1] + uy * d + ux * w]); }
  for (let i = 0; i <= k; i++) { const g = th + PI * 0.38 + PI * 1.24 * i / k; P.push([a[0] + ra * Math.cos(g), a[1] + ra * Math.sin(g)]); }
  for (let i = 1; i < 6; i++) { const t = i / 6, d = mel(ra * 0.9, L - rb * 0.9, t); P.push([a[0] + ux * d + uy * w, a[1] + uy * d - ux * w]); }
  F.plaque(M, [P], z0, z1, c === undefined ? (z1 - z0) * 0.22 : c, 0); };
const boite = (x0, y0, x1, y1, r) => { const P = [], k = 4; r = r || 2; for (const [cx, cy, a] of [[x1 - r, y0 + r, -PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, PI / 2], [x0 + r, y0 + r, PI]]) for (let i = 0; i <= k; i++) P.push([cx + r * Math.cos(a + PI / 2 * i / k), cy + r * Math.sin(a + PI / 2 * i / k)]); return P; };
const vis = (M, x, y, z, r, fin, a) => F.vis(M, x, y, z, r, fin, a);
/* une came : profil lu dans came.R ; trous d'alésage, chanfreins, un index et des points qui disent le tour et le rôle */
const formeCame = (M, o, fin) => { const R = o.came.R, n = fin > 1 ? 540 : fin ? 300 : 144, h = G.ep / 2, c = 0.9, ri = G.alesage, rm = 17;
  if (F === FO) { /* silhouette : le contour seul, 60 points */ mat(M, 'laiton', N_.mat); const P = []; for (let i = 0; i < 60; i++) { const a = TAU * i / 60, v = R[Math.round(i * A.NP / 60) % A.NP]; P.push([v * Math.cos(a), v * Math.sin(a)]); } return F.plaque(M, [P], -h, h); }
  const r = new Float64Array(n), px = new Float64Array(n), py = new Float64Array(n), nx = new Float64Array(n), ny = new Float64Array(n);
  for (let i = 0; i < n; i++) { const k = Math.round(i * A.NP / n) % A.NP; r[i] = R[k]; const a = TAU * k / A.NP; px[i] = Math.cos(a); py[i] = Math.sin(a); }
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, tx = r[b] * px[b] - r[a] * px[a], ty = r[b] * py[b] - r[a] * py[a], l = Math.hypot(tx, ty) || 1; nx[i] = ty / l; ny[i] = -tx / l; }
  const anneau = (f) => { const d = M.n; for (let i = 0; i <= n; i++) f(i % n); return d; };
  const coudre = (a, b, s) => { for (let i = 0; i < n; i++) { M.t(a + i, b + i, b + i + 1, s); M.t(a + i, b + i + 1, a + i + 1, s); } };
  mat(M, 'laiton', N_.trait);
  const flanc = (z) => anneau((i) => M.s(r[i] * px[i], r[i] * py[i], z, nx[i], ny[i], 0, 0, -ny[i], nx[i], 0));
  coudre(flanc(-h + c), flanc(h - c), 1);
  M.fini = N_.poli;
  for (const s of [1, -1]) { const a = anneau((i) => M.s(r[i] * px[i], r[i] * py[i], s * (h - c), nx[i] * 0.75, ny[i] * 0.75, s * 0.66, 1, -ny[i], nx[i], 0)); const b = anneau((i) => M.s((r[i] - c) * px[i], (r[i] - c) * py[i], s * h, nx[i] * 0.3, ny[i] * 0.3, s * 0.95, 1, -ny[i], nx[i], 0)); coudre(a, b, s); }
  M.fini = N_.rond;
  for (const s of [1, -1]) { const a = anneau((i) => M.s((r[i] - c) * px[i], (r[i] - c) * py[i], s * h, 0, 0, s, 0)); const b = anneau((i) => M.s(rm * px[i], rm * py[i], s * h, 0, 0, s, 0)); coudre(a, b, s); }
  /* moyeu en relief */
  F.revolution(M, [[ri, h + 1.1, 0], [rm - 1, h + 1.1, 0], [rm, h, 0.8], [rm + 1.2, h, -0.8]], fin > 1 ? 72 : 32);
  F.revolution(M, [[rm, -h, 0], [ri, -h, 0]], fin > 1 ? 72 : 32); F.revolution(M, [[ri, -h, 0], [ri, h + 1.1, 0]].reverse(), 32);
  if (fin) { mat(M, 'acier-bleui', N_.poli); vis(M, rm + 6, 0, h, 2.6, fin, 0.3 + o.tour); const nb = o.tour + 1; mat(M, 'encre', N_.poli); for (let q = 0; q < nb; q++) { const a = 0.55 + q * 0.19; rond(M, (rm + 6) * Math.cos(a), (rm + 6) * Math.sin(a), 1.15, h - 0.2, h + 0.15, 10, 0.05); } } };
/* secteur denté (roue partielle), denture pointée vers +y, sur trois bras */
const formeSecteur = (M, m, z, demi, ep, fin) => { const P = F.denture(z, m, Math.max(fin, 1)).filter((q) => Math.abs(q[1]) <= demi).sort(() => 0), h = ep / 2; const rp = m * z / 2, ri = rp - Math.max(7, m * 2.6);
  const C = F.xy(P); const k = 24; for (let i = k; i >= 0; i--) { const a = -demi + 2 * demi * i / k; C.push([-Math.sin(a) * ri, Math.cos(a) * ri]); }
  if (F.aire(C) < 0) C.reverse(); mat(M, 'laiton', N_.rond); F.plaque(M, [C], -h, h, fin ? Math.min(h * 0.3, m * 0.18) : 0, 0);
  M.fini = N_.trait; for (const a of [-demi * 0.86, 0, demi * 0.86]) barre(M, [0, 0], [-Math.sin(a) * (ri + 2), Math.cos(a) * (ri + 2)], 8, 6, -h * 0.75, h * 0.75, 2.6);
  mat(M, 'laiton', N_.rond); rond(M, 0, 0, 10, -h - 1.5, h + 1.5, 32); mat(M, 'acier-bleui', N_.poli); for (const a of [-demi * 0.86, demi * 0.86]) vis(M, -Math.sin(a) * (ri + 3), Math.cos(a) * (ri + 3), h, 2.4, fin, a); vis(M, 0, 0, h + 1.5, 4, fin, 0.4); };
const formeHelice = (M, x, y, z0, z1, R, r, tours, fin) => { const L = [], n = Math.ceil(tours * (fin > 1 ? 28 : fin ? 18 : 10)); for (let i = 0; i <= n; i++) { const a = TAU * tours * i / n; L.push([x + R * Math.cos(a), y + R * Math.sin(a), mel(z0, z1, i / n)]); } F.tube(M, L, r, fin > 1 ? 10 : 7, false); };
/* la plume d'oie : bec, porte-plume de laiton, tige et barbes ; axe local = +z (la pointe à l'origine), largeur selon x */
const formePlume = (M, fin) => {
  mat(M, 'acier', N_.poli); F.revolution(M, [[0, 13, 0], [1.7, 13, 0], [2.1, 9, 0.5], [1.3, 4, 1], [0.12, 0, 0.8], [0, -0.05, 0]], 10);
  mat(M, 'laiton', N_.rond); F.revolution(M, [[0, 56, 0], [2.6, 56, 0], [3.4, 54, 1], [3.4, 48, 0], [4.3, 47, 0.8], [4.3, 44, 0.8], [3.3, 43, -0.6], [3.3, 30, 0], [4.6, 29, 1], [4.6, 25, 1], [3.2, 24, -0.6], [2.6, 15, 0], [3, 14, 0.8], [2.2, 12.5, 0], [0, 12.5, 0]], fin > 1 ? 28 : 16);
  const courbe = (t) => [-10 * t * t * t, 6 * t * t, 52 + t * 132];
  mat(M, 'email-blanc', N_.poli); { const L = []; for (let i = 0; i <= 24; i++) L.push(courbe(i / 24)); F.tube(M, L, (i) => 1.7 * (1 - 0.82 * i / 24), 7, false); }
  const g = F.graine(9), n = F === FO ? 9 : fin > 1 ? 110 : fin ? 80 : 36;
  for (const cote of [1, -1]) for (let i = 0; i < n; i++) { const t = 0.06 + 0.93 * i / n, t2 = Math.min(1.0, t + 0.93 / n * 0.86), c = courbe(t), c2 = courbe(t2);
    const larg = (cote > 0 ? 17 : 24) * Math.pow(Math.sin(PI * Math.min(1, t * 0.86 + 0.1)), 0.7) * (0.93 + 0.1 * g()), monte = 20 + 8 * t, fente = g() < 0.1 ? 5.5 : 0;
    const q = (a, s, dz) => [a[0] + cote * larg * s, a[1] + Math.sin(s * PI) * 2.2 - s * s * 3.5, a[2] + monte * Math.pow(s, 1.5) + (dz || 0)];
    const L = [c, q(c, 0.45), q(c, 0.8), q(c, 1.0, -0.5)], R = [c2, q(c2, 0.45, fente * 0.3), q(c2, 0.8, fente), q(c, 1.0, 1.1)];
    for (const face of [1, -1]) { const d = M.n; for (let k = 0; k < 4; k++) { const ny = face, ride = (k === 1 ? 0.22 : -0.12) * face; M.s(L[k][0], L[k][1] + face * 0.12, L[k][2], cote * ride, ny * 0.96, 0.1, 0); M.s(R[k][0], R[k][1] + face * 0.12, R[k][2], -cote * ride, ny * 0.96, 0.1, 0); }
      for (let k = 0; k < 3; k++) { const u = d + k * 2; M.t(u, u + 2, u + 3); M.t(u, u + 3, u + 1); } } }
};
/* le copeau : un ruban de laiton qui frise */
const formeCopeau = (M, o) => { const g = F.graine(o.graine), tours = 1.1 + g() * 1.4, R = 1.4 + g() * 1.6, w = 1.5 + g(), n = 14; mat(M, 'laiton', N_.poli);
  for (const face of [1, -1]) { const d = M.n; for (let i = 0; i <= n; i++) { const t = i / n, a = TAU * tours * t, r = R * (1 - 0.35 * t), x = r * Math.cos(a), z = r * Math.sin(a), y = (t - 0.5) * R * 3, nx = Math.cos(a) * face, nz = Math.sin(a) * face; M.s(x + face * 0.04, y - w / 2, z, nx, 0, nz, 0.6, 0, 1, 0); M.s(x + face * 0.04, y + w / 2, z, nx, 0, nz, 0.6, 0, 1, 0); } for (let i = 0; i < n; i++) { const u = d + i * 2; M.t(u, u + 1, u + 3); M.t(u, u + 3, u + 2); M.t(u, u + 3, u + 1); M.t(u, u + 2, u + 3); } } };

/* ---- les images de la feuille ---- */
const UV = 0.62, FT = 1024;
let papier = null, cx2 = null, fond = null, sale = null, feuilles = null, rangF = 0, enRetard = false, niveaux = null, mipDu = 0, aRecharger = true;
const versImage = (u, v) => [(0.5 + u / (G.feuille.l / 2) * UV * 0.487) * FT, (0.5 - v / (G.feuille.h / 2) * UV * 0.487) * FT];
const EX = UV * 0.487 * FT / (G.feuille.l / 2), EY = UV * 0.487 * FT / (G.feuille.h / 2); // points par millimètre
function faireFond() {
  fond = document.createElement('canvas'); fond.width = fond.height = FT; const x = fond.getContext('2d', { willReadFrequently: true }); x.fillStyle = 'rgb(226,221,209)'; x.fillRect(0, 0, FT, FT);
  const g = RO.graine(41);
  for (let i = 0; i < 260; i++) { const a = g() * FT, b = g() * FT, r = 20 + g() * 110, d = x.createRadialGradient(a, b, 0, a, b, r), c = g() < 0.5 ? '200,190,168' : '240,236,226'; d.addColorStop(0, 'rgba(' + c + ',0.13)'); d.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = d; x.fillRect(a - r, b - r, 2 * r, 2 * r); }
  for (let i = 0; i < 14000; i++) { const a = g() * FT, b = g() * FT, l = 1 + g() * 5, t = g() * TAU; x.strokeStyle = g() < 0.6 ? 'rgba(150,138,118,0.22)' : 'rgba(255,252,244,0.5)'; x.lineWidth = 0.6; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); }
  for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(152,128,92,' + (0.08 + g() * 0.25) + ')'; x.beginPath(); x.arc(g() * FT, g() * FT, 0.5 + g() * g() * 2.4, 0, TAU); x.fill(); }
  /* un filet de marge */
  const a = versImage(-G.feuille.l / 2 + 8, G.feuille.h / 2 - 8), b = versImage(G.feuille.l / 2 - 8, -G.feuille.h / 2 + 8); x.strokeStyle = 'rgba(120,96,66,0.35)'; x.lineWidth = 1.4; x.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
}
const marquer = (x0, y0, x1, y1) => { if (!sale) sale = [x0, y0, x1, y1]; else { sale[0] = Math.min(sale[0], x0); sale[1] = Math.min(sale[1], y0); sale[2] = Math.max(sale[2], x1); sale[3] = Math.max(sale[3], y1); } };
const trait = (u0, v0, u1, v1, w, couleur) => { const a = versImage(u0, v0), b = versImage(u1, v1), lw = w * EX; cx2.strokeStyle = cx2.fillStyle = couleur; cx2.lineCap = 'round'; cx2.lineWidth = lw;
  cx2.beginPath(); if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.01) { cx2.arc(a[0], a[1], lw / 2, 0, TAU); cx2.fill(); } else { cx2.moveTo(a[0], a[1]); cx2.lineTo(b[0], b[1]); cx2.stroke(); }
  marquer(Math.min(a[0], b[0]) - lw - 2, Math.min(a[1], b[1]) - lw - 2, Math.max(a[0], b[0]) + lw + 2, Math.max(a[1], b[1]) + lw + 2); };
function encrer() {
  if (!cx2) return;
  if (etat.effacer) { cx2.drawImage(fond, 0, 0); etat.effacer = false; marquer(0, 0, FT, FT); }
  for (const s of etat.encre) trait(s[0], s[1], s[2], s[3], s[4], 'rgba(26,17,10,' + s[5].toFixed(2) + ')');
  etat.encre.length = 0;
}
/* La feuille a ses trois textures à elle, en tour de rôle : celle qu'on complète n'est jamais celle que la carte est en train de lire (écrire dans le grand paquet d'images obligeait à le recopier en entier à chaque trait).
   Ses réductions (mipmaps) sont tenues ici, en mémoire ordinaire, et seule la région touchée part à la carte. Envoyer un dessin « accéléré » puis generateMipmap coûtait 75 ms par image sur la tablette. */
const LIN = new Float32Array(256), SRGB = new Uint8Array(4097);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
for (let i = 0; i <= 4096; i++) { const c = i / 4096; SRGB[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); }
/* recopie la région [x0, y0, x1, y1] du dessin dans les onze niveaux (moyenne faite en lumière, comme la carte) */
function reduire(x0, y0, x1, y1) {
  if (!niveaux) { niveaux = []; for (let n = FT; n >= 1; n >>= 1) niveaux.push(new Uint8Array(n * n * 4)); x0 = y0 = 0; x1 = y1 = FT; }
  const d = cx2.getImageData(x0, y0, x1 - x0, y1 - y0).data, l = (x1 - x0) * 4;
  for (let y = y0; y < y1; y++) niveaux[0].set(d.subarray((y - y0) * l, (y - y0 + 1) * l), (y * FT + x0) * 4);
  for (let k = 1; k < niveaux.length; k++) { const n = FT >> k, s = niveaux[k - 1], o = niveaux[k]; x0 >>= 1; y0 >>= 1; x1 = Math.min(n, (x1 + 1) >> 1); y1 = Math.min(n, (y1 + 1) >> 1);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = (y * n + x) * 4, a = (y * 4 * n + 2 * x) * 4, b = a + 8 * n;
      for (let c = 0; c < 3; c++) o[q + c] = SRGB[((LIN[s[a + c]] + LIN[s[a + 4 + c]] + LIN[s[b + c]] + LIN[s[b + 4 + c]]) * 1024 + 0.5) | 0];
      o[q + 3] = 255; } }
}
function televerser(force) {
  const gl = RO.gl; if (!papier || !pose) return; mipDu++; const TA = gl.TEXTURE_2D_ARRAY;
  if (!feuilles) feuilles = [0, 1, 2].map(() => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(TA, t); gl.texStorage3D(TA, 11, gl.SRGB8_ALPHA8, FT, FT, 1); gl.texParameteri(TA, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(TA, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(TA, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (RO.aniso) gl.texParameterf(TA, RO.aniso, 4); return { t, r: [0, 0, FT, FT] }; }), aRecharger = true;
  if (sale || aRecharger) { const s = sale || [0, 0, FT, FT]; for (const q of feuilles) q.r = q.r ? [Math.min(q.r[0], s[0]), Math.min(q.r[1], s[1]), Math.max(q.r[2], s[2]), Math.max(q.r[3], s[3])] : s.slice(); enRetard = true;
    const x0 = Math.max(0, Math.floor(s[0])), y0 = Math.max(0, Math.floor(s[1])), x1 = Math.min(FT, Math.ceil(s[2])), y1 = Math.min(FT, Math.ceil(s[3]));
    if ((sale || !niveaux) && x1 > x0 && y1 > y0) reduire(x0, y0, x1, y1); sale = null; }
  if (!enRetard || !(force || aRecharger || mipDu > 1)) return; mipDu = 0; enRetard = aRecharger = false; rangF = (rangF + 1) % 3; const q = feuilles[rangF], r = q.r;
  let x0 = Math.max(0, Math.floor(r[0])), y0 = Math.max(0, Math.floor(r[1])), x1 = Math.min(FT, Math.ceil(r[2])), y1 = Math.min(FT, Math.ceil(r[3])); q.r = null;
  if (x1 > x0 && y1 > y0) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(TA, q.t);
    for (let k = 0; k < niveaux.length; k++) { const n = FT >> k; gl.pixelStorei(gl.UNPACK_ROW_LENGTH, n);
      gl.texSubImage3D(TA, k, x0, y0, 0, x1 - x0, y1 - y0, 1, gl.RGBA, gl.UNSIGNED_BYTE, niveaux[k], (y0 * n + x0) * 4);
      x0 >>= 1; y0 >>= 1; x1 = Math.min(Math.max(1, n >> 1), (x1 + 1) >> 1); y1 = Math.min(Math.max(1, n >> 1), (y1 + 1) >> 1); }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); }
  RO.metal.imPropre = q.t;
}

/* ---- les silhouettes, pour l'ombre et l'occlusion (« Ajouts (B) », fin -1) : les mêmes objets, contours allégés, sans chanfrein, vis ni rubis, peu de côtés ---- */
const alleger = (P, tol, ferme) => { const n = P.length; if (n < 5) return P; const garde = new Uint8Array(n + 1);
  const coupe = (a, b) => { const A1 = P[a % n], B = P[b % n], dx = B[0] - A1[0], dy = B[1] - A1[1], l = dx * dx + dy * dy || 1; let max = tol, k = -1; for (let i = a + 1; i < b; i++) { const p = P[i % n], t = borne(((p[0] - A1[0]) * dx + (p[1] - A1[1]) * dy) / l, 0, 1), d = Math.hypot(p[0] - A1[0] - dx * t, p[1] - A1[1] - dy * t); if (d > max) { max = d; k = i; } } if (k >= 0) { garde[k % n] = 1; coupe(a, k); coupe(k, b); } };
  let bout = n - 1; if (ferme) { let m = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (d > m) { m = d; bout = i; } } }
  garde[0] = garde[bout] = 1; coupe(0, bout); if (ferme) coupe(bout, n); const Q = P.filter((_, i) => garde[i]); return ferme && Q.length < 3 ? P : Q; };
let FO = null;
function silhouette(faire, M) { const vrai = F;
  if (!FO) { FO = Object.create(vrai);
    FO.plaque = (M, B, z0, z1) => vrai.plaque(M, B.filter((b, i) => !i || Math.abs(vrai.aire(b)) > 40).map((b) => alleger(b, 2.2, true)), z0, z1, 0, 0);
    FO.revolution = (M, pr, n, o) => vrai.revolution(M, alleger(pr, 2, false), Math.max(6, Math.min(9, Math.round((n || 24) / 4))), o);
    FO.tube = (M, L, r, n, ferme, plat) => { if (L.length < 160) vrai.tube(M, L.filter((_, i) => i % 3 === 0 || i === L.length - 1), r, 3, ferme, plat); }; /* la vis sans fin : son âme suffit */
    FO.roue = (M, o) => vrai.roue(M, o, -1);
    FO.pignon = (M, o) => vrai.revolution(M, [[0, o.ep / 2, 0], [o.module * o.dents / 2, o.ep / 2, 0], [o.module * o.dents / 2, -o.ep / 2, 0], [0, -o.ep / 2, 0]], 10);
    FO.vis = FO.rubis = () => {}; }
  F = FO; try { faire(M, 0); } finally { F = vrai; } }

/* ================================ la scène : les objets ================================ */
let objets = [], parNom = {}, cameObjets = [], copeaux = [], meca = null, pose = false;
const M12 = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
/* place un objet : en (x, y, z), tourné de a autour de la verticale */
const mettre = (o, x, y, z, a) => { const m = o.m, c = Math.cos(a || 0), s = Math.sin(a || 0); m[0] = c; m[1] = -s; m[2] = 0; m[3] = x; m[4] = s; m[5] = c; m[6] = 0; m[7] = y; m[8] = 0; m[9] = 0; m[10] = 1; m[11] = z; };
const base3 = (o, ex, ey, ez, p) => { const m = o.m; for (let i = 0; i < 3; i++) { m[i * 4] = ex[i]; m[i * 4 + 1] = ey[i]; m[i * 4 + 2] = ez[i]; m[i * 4 + 3] = p[i]; } };
const cacher = (o) => { o.m.fill(0); o.m[3] = 0; o.m[11] = -4000; };
const objet = (id, faire, o) => { const b = { id, m: M12(), faire, ...(o || {}) }; objets.push(b); parNom[id] = b; return b; };

/* roues dentées : centre, dents, module ; la phase se déduit de la roue menante */
const roues = {};
const roue = (id, c, z, m, zz, ep, o) => { o = o || {}; const e = objet('r-' + id, (M, fin) => { mat(M, o.matiere || (z < 16 ? 'acier' : 'laiton')); if (z < 16) F.pignon(M, { dents: z, module: m, ep, alesage: o.al || m * 2 }, fin); else F.roue(M, { dents: z, module: m, ep, alesage: o.al || 4, rayons: o.rayons === undefined ? 5 : o.rayons }, fin); }, { pas: m, r: m * (z / 2 + 1.2) }); roues[id] = { c, z, m, zz, a: 0, o: e }; return e; };
const mener = (de, vers, a) => { const A1 = roues[de], B = roues[vers], g = Math.atan2(B.c[1] - A1.c[1], B.c[0] - A1.c[0]) - PI / 2; B.a = g + PI - (0.5 - (g - a) * A1.z / TAU) * TAU / B.z; return B.a; };
const tournerRoue = (id, a) => { const r = roues[id]; r.a = a; mettre(r.o, r.c[0], r.c[1], r.zz, a); };

function construire() {
  objets = []; parNom = {}; cameObjets = []; copeaux = []; for (const k in roues) delete roues[k];
  const P = A.programme(), K = P.K, H = G.feuille.h / 2, W = G.feuille.l / 2, haut = ZF + 2 * ET + (K - 1) * 3 * ET;
  /* ---- le socle de noyer et ses pieds ---- */
  const X0 = -268, X1 = 232, Y0 = -192, Y1 = 170;
  objet('socle', (M, fin) => { mat(M, 'noyer', N_.poli); F.plaque(M, [boite(X0, Y0, X1, Y1, 9)], BAS - 34, BAS, 6, 3); });
  objet('filet', (M, fin) => { mat(M, 'laiton', N_.trait); F.plaque(M, [boite(X0 + 9, Y0 + 9, X1 - 9, Y1 - 9, 5), boite(X0 + 13.5, Y0 + 13.5, X1 - 13.5, Y1 - 13.5, 3).reverse()], BAS - 0.5, BAS + 2.2, 0.8, 0);
    mat(M, 'laiton', N_.rond); for (const [x, y] of [[X0 + 22, Y0 + 22], [X1 - 22, Y0 + 22], [X0 + 22, Y1 - 22], [X1 - 22, Y1 - 22]]) { F.revolution(M, [[0, BAS - 34, 0], [17, BAS - 34, 0], [21, BAS - 41, 1], [17, BAS - 50, 0], [9, BAS - 52, -0.5], [0, BAS - 52, 0]], 32, { x, y }); vis(M, x + 2, y + 2, BAS, 4.5, fin, x); } });
  /* ---- le pupitre : quatre colonnes, plateau de noyer, feuille, pinces ---- */
  const DX0 = -112, DX1 = O[0] + W + 16, DY0 = O[1] - H - 14, DY1 = O[1] + H + 12;
  objet('colonnes', (M, fin) => { for (const [x, y] of [[-40, DY0 + 10], [DX1 - 10, DY0 + 10], [DX1 - 10, DY1 - 10], [-62, DY1 - 10]]) { mat(M, 'laiton', N_.rond); const z0 = BAS, z1 = -15, L = z1 - z0; F.revolution(M, [[0, z1, 0], [11, z1, 0], [11, z1 - 6, 1], [6, z1 - 10, -0.5], [5.2, z1 - 20, 0.4], [7, z1 - 24, 0.8], [5, z1 - 28, -0.6], [6.4, z0 + L * 0.5, 0], [5, z0 + 28, -0.6], [7, z0 + 24, 0.8], [5.2, z0 + 20, 0], [6, z0 + 9, -0.5], [12, z0 + 6, 1], [12, z0, 0], [0, z0, 0]], fin ? 28 : 12, { x, y }); } });
  objet('plateau', (M) => { mat(M, 'noyer', N_.poli); F.plaque(M, [boite(DX0, DY0, DX1, DY1, 5), boite(O[0] - W + 3, O[1] - H + 3, O[0] + W - 3, O[1] + H - 3, 2).reverse()], -16, -0.6, 3.2, 1.5); F.face(M, [boite(O[0] - W + 2, O[1] - H + 2, O[0] + W - 2, O[1] + H - 2, 2)], -3, 1); });
  objet('liseré', (M, fin) => { mat(M, 'laiton', N_.trait); F.plaque(M, [boite(O[0] - W - 4.6, O[1] - H - 4.6, O[0] + W + 4.6, O[1] + H + 4.6, 4), boite(O[0] - W - 1.2, O[1] - H - 1.2, O[0] + W + 1.2, O[1] + H + 1.2, 2).reverse()], -2, 0.5, 0.6, 0);
    F.plaque(M, [boite(DX0 - 1.4, DY0 - 1.4, DX1 + 1.4, DY0 + 2.5, 1.5)], -13, -9, 1, 0); });
  objet('feuille', (M) => { M.mat = F.mat('img-zodiaque'); M.fini = N_.poli; const n = 8, d = M.n; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = -W + 2 * W * i / n, v = -H + 2 * H * j / n; M.s(u, v, 0, 0, 0, 1, 0, u / W * UV, v / H * UV, 0); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = d + j * (n + 1) + i; M.t(q, q + 1, q + n + 2); M.t(q, q + n + 2, q + n + 1); } }, { tl: 400 });
  objet('pinces', (M, fin) => { for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = sx * (W - 3), y = sy * (H - 3); mat(M, 'laiton', N_.trait); F.plaque(M, [F.aire([[0, 0], [-sx * 17, 0], [0, -sy * 17]]) > 0 ? [[x + sx * 6, y + sy * 6], [x - sx * 15, y + sy * 6], [x + sx * 6, y - sy * 15]] : [[x + sx * 6, y + sy * 6], [x + sx * 6, y - sy * 15], [x - sx * 15, y + sy * 6]]], 0.3, 1.8, 0.5, 0);
      mat(M, 'laiton', N_.rond); F.revolution(M, [[0, 11.5, 0], [3, 11.2, 0.5], [5, 10, 1], [5, 6, 0.6], [2.4, 5, -0.6], [2.4, 3, 0], [4, 2, 0.8], [0, 1.8, 0]], fin ? 24 : 10, { x: x + sx * 2, y: y + sy * 2 }); } });
  mettre(parNom.feuille, O[0], O[1], 0); mettre(parNom.pinces, O[0], O[1], 0);
  /* ---- l'encrier ---- */
  const E = [O[0] + G.encrier[0], O[1] + G.encrier[1]];
  objet('encrier', (M, fin) => { mat(M, 'verre', N_.poli); F.revolution(M, [[7, 9, 0], [11, 9.5, 0.6], [14, 7, 0], [18, 2, 0.5], [18.5, -8, 0], [16, -13, 0], [0, -13, 0]], fin ? 40 : 18); mat(M, 'laiton', N_.rond); F.revolution(M, [[7, 9, 0], [7.4, 12, 1], [9, 13, 0.6], [11.6, 12, 1], [12, 9, 0], [11, 9.5, -0.6]], fin ? 40 : 18); F.revolution(M, [[18, -9, 0.6], [20.5, -10, 1], [21.5, -15, 0], [0, -15, 0]], fin ? 40 : 18); mat(M, 'encre', N_.poli); F.revolution(M, [[0, 6, 0], [7.2, 6, 0]], 24); });
  mettre(parNom.encrier, E[0], E[1], -0.6 + 0);
  /* ---- l'arbre des cames : un arbre cannelé qui tourne, un manchon de cames qui monte et descend ---- */
  objet('arbre', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 6.6, BAS, haut + 20, 28, 1.2); F.plaque(M, [[[5.5, -1.6], [8.4, -1.6], [8.4, 1.6], [5.5, 1.6]]], -196, haut + 14, 0.5, 0.5); mat(M, 'laiton', N_.rond); F.revolution(M, [[0, haut + 36, 0], [4, haut + 34, 0.6], [6, haut + 29, 1], [4, haut + 25, 0], [9.5, haut + 23, 1], [10, haut + 19, 0], [0, haut + 19, 0]], 32); }, { tl: 200 });
  objet('manchon', (M, fin) => { mat(M, 'laiton', N_.rond); const bas = ZF - (K - 1) * 3 * ET; for (let i = 0; i < 3 * K - 1; i++) rond(M, 0, 0, 12.5, bas + i * ET + G.ep / 2 + 1.1, bas + (i + 1) * ET - G.ep / 2, fin ? 32 : 14, 0.5, G.alesage);
    F.revolution(M, [[G.alesage, bas - G.ep / 2, 0], [17, bas - G.ep / 2, 0], [19, bas - G.ep / 2 - 2, 1], [19, bas - G.ep / 2 - 5, 0], [13, bas - G.ep / 2 - 6, -0.5], [13, bas - G.ep / 2 - 10, 0], [17, bas - G.ep / 2 - 11, 1], [17, bas - G.ep / 2 - 13, 0], [G.alesage, bas - G.ep / 2 - 13, 0]], fin ? 40 : 18);
    const top = ZF + 2 * ET + G.ep / 2 + 1.1; rond(M, 0, 0, 13, top, top + 4, 32, 1, G.alesage); mat(M, 'acier-bleui', N_.poli); vis(M, 9, 5, top + 4, 2, fin, 1); }, { tl: 200 });
  for (let k = 0; k < K; k++) for (let j = 0; j < 3; j++) cameObjets.push(objet('came' + k + j, (M, fin) => formeCame(M, { came: P.slots[k][j], tour: P.slots[k][j].de[0] }, fin), { kk: k, jj: j, tl: 300, r: G.brut }));
  /* la vis mère et la fourche qui portent le manchon */
  const VM = [AXE[0] - 62, AXE[1] + 62];
  objet('vismere', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 4.2, BAS, -40, 20, 1); const L = [], n = fin > 1 ? 620 : 300; for (let i = 0; i <= n; i++) { const a = TAU * 30 * i / n; L.push([4.4 * Math.cos(a), 4.4 * Math.sin(a), mel(BAS + 16, -46, i / n)]); } F.tube(M, L, 0.9, fin > 1 ? 7 : 4, false); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 9, -44, -36, 28); rond(M, 0, 0, 11, BAS, BAS + 9, 28); }, { tl: 120 });
  objet('fourche', (M) => { mat(M, 'laiton', N_.trait); const d = Math.hypot(VM[0] - AXE[0], VM[1] - AXE[1]); barre(M, [0, 0], [d - 15, 0], 10, 5, -3, 3); const Q = []; for (let i = 0; i <= 14; i++) { const a = PI * 0.45 + PI * 1.1 * i / 14; Q.push([d + 15.5 * Math.cos(a), 15.5 * Math.sin(a)]); } for (let i = 14; i >= 0; i--) { const a = PI * 0.45 + PI * 1.1 * i / 14; Q.push([d + 20.5 * Math.cos(a), 20.5 * Math.sin(a)]); } if (F.aire(Q) < 0) Q.reverse(); F.plaque(M, [Q], -3, 3, 1, 0); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 10, -9, 9, 28, 1.5); });
  SC.VM = VM;
  /* ---- les trois palpeurs : arbre, levier, galet, ressort ---- */
  const hautArbre = [-40 + 5, -58 + 5, ZF + 2 * ET + 9];
  for (let j = 0; j < 3; j++) { const s = Sj[j], z = ZF + j * ET;
    objet('pivot' + j, (M, fin) => { mat(M, 'laiton', N_.rond); rond(M, 0, 0, 11, BAS, BAS + 8, 28); rond(M, 0, 0, 8, BAS + 8, BAS + 15, 24); mat(M, 'acier', N_.trait); rond(M, 0, 0, 3.8, BAS + 10, hautArbre[j], 16, 0.8); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 6.5, z - G.ep / 2 - 7, z - 2.4, 24, 1); rond(M, 0, 0, 5.5, hautArbre[j] - 4, hautArbre[j] + 1, 24, 1); vis(M, 0, 0, hautArbre[j] + 1, 3.4, fin, j); }, { tl: 150 });
    mettre(parNom['pivot' + j], PJ[j][0], PJ[j][1], 0);
    objet('levier' + j, (M, fin) => { mat(M, 'laiton', N_.trait); barre(M, [0, 0], [s.Lf, 0], 8.5, 4.4, -1.7, 1.7, 2.7); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 7.5, -2.6, 2.6, 28, 0.8); mat(M, 'acier-bleui', N_.poli); vis(M, 14, 0, 1.7, 2.1, fin, 1.2); rond(M, s.Lf, 0, 1.4, -5, 4.6, 10, 0.3); }, { tl: 100 });
    objet('galet' + j, (M, fin) => { mat(M, 'acier', N_.rond); rond(M, 0, 0, G.rg, -G.ep / 2 - 0.3, G.ep / 2 - 1.2, fin ? 28 : 14, 0.6); mat(M, 'encre', N_.poli); rond(M, G.rg * 0.55, 0, 0.6, G.ep / 2 - 1.5, G.ep / 2 - 1.1, 8, 0.05); }, { tl: 60 });
    objet('rappel' + j, (M, fin) => { mat(M, 'acier-bleui', N_.trait); formeHelice(M, 0, 0, z - 22, z - 7, 6.8, 0.9, 6, fin); }, { tl: 80 });
    mettre(parNom['rappel' + j], PJ[j][0], PJ[j][1], 0); }
  /* la fraise qui taille (cachée hors de la taille) : bras sur le même pivot, broche verticale */
  objet('fraisebras', (M, fin) => { const L = parNom.fraisebras.L || 66; mat(M, 'acier', N_.trait); barre(M, [0, 0], [L, 0], 9, 7, 24, 29, 3.4); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 9, 22, 32, 24); rond(M, L, 0, 6.5, 19, 36, 28); rond(M, L, 0, 9, 36, 39, 28); mat(M, 'acier-bleui', N_.rond); rond(M, L, 0, 4.6, 15, 19, 20, 1); mat(M, 'acier', N_.rond); rond(M, L, 0, 2.6, 39, 46, 14); }, { tl: 100 });
  objet('fraise', (M, fin) => { mat(M, 'acier', N_.poli); rond(M, 0, 0, G.rg * 0.82, -G.ep / 2 - 1.5, 17, 20, 0.4); for (let q = 0; q < 4; q++) { const L = []; for (let i = 0; i <= 20; i++) { const z = mel(-G.ep / 2 - 1.5, 13, i / 20), a = q * PI / 2 + i / 20 * 3.4; L.push([(G.rg - 0.55) * Math.cos(a), (G.rg - 0.55) * Math.sin(a), z]); } F.tube(M, L, 0.55, 5, false); } }, { tl: 100 });
  for (let i = 0; i < 90; i++) copeaux.push(Object.assign(objet('copeau' + i, (M) => formeCopeau(M, { graine: 100 + i }), { pas: 0.3, r: 6 }), { vit: [0, 0, 0], pos: [0, 0, -4000], ang: [0, 0, 0], w: [0, 0, 0], vie: 0 }));
  /* ---- les engrenages du bras (le train des données) ---- */
  const { Z1, c2, c4, q5, q6, q7, m0, m1, I0, I1 } = A.TRAIN;
  for (const [nom, , c, z, m, zz, ep] of A.TRAIN.roues) if (nom.startsWith('sect')) roues[nom] = { c, z, m, zz, a: 0, o: objet(nom, (M, fin) => formeSecteur(M, m, z, nom === 'sect0' ? 0.4 : 0.5, ep, fin), { pas: m, tl: 200 }) };
    else roue(nom, c, z, m, zz, ep, nom === 'W1' ? { al: 9, rayons: 6 } : nom === 'P4' ? { rayons: 0 } : nom === 'pin0' ? { al: 9, matiere: 'laiton' } : nom === 'pin1' ? { al: 4.6, matiere: 'acier' } : nom.startsWith('fou') ? { al: 3.4 } : {});
  objet('axefou', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 3, BAS, -52, 14, 0.6); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 7, BAS, BAS + 7, 20); rond(M, 0, 0, 5, -65, -61, 20, 0.6); vis(M, 0, 0, -55.6, 3, fin, 1); }, { tl: 100 }); mettre(parNom.axefou, I1[0], I1[1], 0);
  objet('axefou0', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 3, BAS, -35, 14, 0.6); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 7, BAS, BAS + 7, 20); rond(M, 0, 0, 5, -47, -43, 20, 0.6); vis(M, 0, 0, -37.6, 3, fin, 1); }, { tl: 100 }); mettre(parNom.axefou0, I0[0], I0[1], 0);
  /* ---- la colonne d'épaule : pied fixe, canon de l'épaule, arbre du coude ---- */
  objet('pied', (M, fin) => { mat(M, 'laiton', N_.rond); F.revolution(M, [[5, -68, 0], [11, -68, 0], [12, -72, 1], [8, -76, -0.5], [8, -92, 0.4], [11, -95, 0.8], [8, -99, -0.6], [10, -160, 0], [8.5, BAS + 30, -0.4], [13, BAS + 24, 1], [13, BAS + 18, 0], [20, BAS + 12, 1], [22, BAS, 0], [0, BAS, 0]], fin ? 40 : 16); }, { tl: 150 }); mettre(parNom.pied, S[0], S[1], 0);
  objet('canon', (M, fin) => { mat(M, 'laiton', N_.trait); F.revolution(M, [[5.4, 26, 0], [9.6, 26, 0], [10.4, 24, 1], [8.6, 22, -0.5], [8.6, -38, 0], [10.4, -40, 0.8], [8.6, -50, -0.4], [8.6, -52, 0], [5.4, -52, 0]], fin ? 36 : 14); mat(M, 'acier-bleui', N_.poli); vis(M, 7, 0, 26, 1.6, fin, 0); }, { tl: 120 });
  objet('tige', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 4.6, -70, 52, 18, 0.8); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 7.5, 48, 53, 24, 1.2); vis(M, 0, 0, 53, 4.4, fin, 0.8); }, { tl: 120 });
  /* le relevage : manivelle sur l'arbre du palpeur de plume, bielle au ras du socle, rampe hélicoïdale sous la colonne */
  const MAN = 30, dirR = Math.atan2(S[1] - PJ[2][1], S[0] - PJ[2][0]); SC.dirR = dirR; SC.MAN = MAN;
  for (const [n, c] of [['man0', PJ[2]], ['man1', S]]) { objet(n, (M, fin) => { mat(M, 'laiton', N_.trait); barre(M, [0, 0], [MAN, 0], 8, 5.5, -2.5, 2.5, 3.6); mat(M, 'acier-bleui', N_.poli); vis(M, MAN, 0, 5.4, 3, fin, 0.5); mat(M, 'acier', N_.rond); rond(M, MAN, 0, 2.2, -3, 5.4, 10, 0.4); }, { tl: 80 }); }
  objet('bielleR', (M, fin) => { const L = Math.hypot(S[0] - PJ[2][0], S[1] - PJ[2][1]); mat(M, 'acier', N_.trait); barre(M, [0, 0], [L, 0], 5.5, 5.5, -1.6, 1.6, 2.4); }, { tl: 150 });
  objet('rampe', (M, fin) => { mat(M, 'laiton', N_.rond); const n = 48, L = []; rond(M, 0, 0, 13, BAS + 30, BAS + 36, 32, 1, 8); for (let i = 0; i <= n; i++) { const a = TAU * i / n; L.push([15 * Math.cos(a), 15 * Math.sin(a), BAS + 39 + 5 * i / n]); } F.tube(M, L, 2.2, 8, false); }, { tl: 80 });
  /* ---- le bras ---- */
  objet('bras', (M, fin) => { mat(M, 'noyer', N_.poli); barre(M, [0, 0], [G.L1, 0], 15, 11.5, 22, 31, 8.5); mat(M, 'laiton', N_.trait); barre(M, [0, 0], [48, 0], 14.2, 6, 31, 33.2, 6); barre(M, [G.L1 - 40, 0], [G.L1, 0], 5.5, 11, 31, 33.2, 5); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 13, 21, 35, 32); rond(M, G.L1, 0, 10, 20, 35.5, 32); mat(M, 'acier-bleui', N_.poli); for (const x of [40, G.L1 - 32]) vis(M, x, 0, 33.2, 2.6, fin, x); }, { tl: 400 });
  objet('coude', (M, fin) => { mat(M, 'laiton', N_.trait); barre(M, [0, 0], [40, 0], 9, 6, -2, 2, 4.6); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 9.5, -3.4, 3.4, 28); mat(M, 'acier', N_.rond); rond(M, 40, 0, 2.4, -4, 5.8, 12, 0.5); }, { tl: 100 });
  objet('biellette', (M) => { mat(M, 'acier', N_.trait); barre(M, [0, 0], [G.L1, 0], 5, 5, -1.4, 1.4, 2.2); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 4.4, -2.2, 2.2, 18, 0.5); rond(M, G.L1, 0, 4.4, -2.2, 2.2, 18, 0.5); mat(M, 'acier-bleui', N_.poli); vis(M, 0, 0, 2.2, 2.4, 1, 0); vis(M, G.L1, 0, 2.2, 2.4, 1, 1); }, { tl: 400 });
  objet('avantbras', (M, fin) => { const bx = SC.bague[0], by = SC.bague[1], q = Math.hypot(bx, by), th = Math.atan2(by, bx), c = Math.cos(th), sn = Math.sin(th); mat(M, 'laiton', N_.trait); barre(M, [-40, 0], [0, 0], 6, 9, -2.6, 2.6, 4.6);
    mat(M, 'laiton', N_.rond); rond(M, 0, 0, 8.5, -4.4, 4.4, 28); rond(M, -40, 0, 4.4, -3, 7.2, 18, 0.6); mat(M, 'acier-bleui', N_.poli); vis(M, 0, 0, 4.4, 3.4, fin, 2);
    F.vers(M, F.tourne(th), () => { mat(M, 'laiton', N_.trait); barre(M, [0, 0], [q - 7, 0], 9, 4.6, -2.6, 2.6, 4.2); mat(M, 'noyer', N_.poli); barre(M, [22, 0], [q * 0.68, 0], 6.6, 5.4, 2.6, 6.4, 5.2); mat(M, 'acier-bleui', N_.poli); vis(M, 26, 0, 6.4, 2.2, fin, 0.2); vis(M, q * 0.68 - 4, 0, 6.4, 2.2, fin, 1.4); });
    /* la bague, percée selon l'axe de la plume */
    const v = AXEPLUME, ex = [v[2], 0, -v[0]], l = Math.hypot(...ex); ex[0] /= l; ex[2] /= l; const ey = [v[1] * ex[2] - v[2] * ex[1], v[2] * ex[0] - v[0] * ex[2], v[0] * ex[1] - v[1] * ex[0]];
    mat(M, 'laiton', N_.rond); F.vers(M, [...ex, ...ey, ...v, bx, by, 0], () => { F.revolution(M, [[3.6, 8, 0], [6.4, 8, 0], [7.4, 6.5, 1], [7.4, -6.5, 0], [6.4, -8, 1], [3.6, -8, 0]], fin ? 28 : 14); });
    F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, bx + 7, by, 0], () => { mat(M, 'laiton', N_.rond); rond(M, 0, 0, 1.8, 0, 6, 12, 0.3); rond(M, 0, 0, 3.8, 6, 9, 16, 0.8); }); }, { tl: 400 });
  objet('plume', (M, fin) => formePlume(M, fin), { tl: 300 });
  /* ---- le moteur à ressort, le train et le régulateur à ailettes ---- */
  SC.q7 = q7;
  objet('paliers', (M, fin) => { mat(M, 'laiton', N_.rond); for (const [c, z] of [[c2, Z1 + 22], [c4, Z1 + 34], [q5, Z1 + 34], [q6, Z1 + 34]]) { mat(M, 'acier', N_.trait); rond(M, c[0], c[1], 2.6, BAS, z, 12, 0.5); mat(M, 'laiton', N_.rond); rond(M, c[0], c[1], 7, BAS, BAS + 3.5, 20, 0.8); rond(M, c[0], c[1], 4.6, z - 3, z, 18, 0.6); vis(M, c[0], c[1], z, 3, fin, c[0]); } });
  objet('platine', (M, fin) => { mat(M, 'laiton-vieux', N_.perle); F.pont(M, { points: [c2, c4, q5, q6, q7].map((c) => ({ p: c, r: 13 })), ep: 3.6, z: 0, taille: 0.62 }, fin); }); mettre(parNom.platine, 0, 0, BAS + 1.8);
  objet('ailettes', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 3, -112, 30, 12, 0.5); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 8.5, -10, 10, 24, 1.6); rond(M, 0, 0, 5, 20, 27, 18, 1); vis(M, 0, 0, 30, 3.4, fin, 0.3);
    for (let q = 0; q < 4; q++) { const a = q * PI / 2 + 0.4, c = Math.cos(a), sn = Math.sin(a), incl = 0.95; F.vers(M, [c, sn, 0, -sn * Math.cos(incl), c * Math.cos(incl), Math.sin(incl), sn * Math.sin(incl), -c * Math.sin(incl), Math.cos(incl), 0, 0, 0], () => { mat(M, 'laiton', N_.trait); F.plaque(M, [[[8, -3], [30, -17], [48, -19], [52, -15], [52, 15], [48, 19], [30, 17], [8, 3]]], -0.7, 0.7, 0.35, 0); mat(M, 'acier-bleui', N_.poli); vis(M, 14, 0, 0.7, 1.7, fin, q); }); } }, { tl: 250 });
  const CA = [Math.cos(0.55) * 62, Math.sin(0.55) * 62];
  objet('cageair', (M, fin) => { for (const s of [-1, 1]) { const x = s * CA[0], y = s * CA[1]; mat(M, 'laiton', N_.rond); rond(M, x, y, 4.4, BAS, -76, 18, 0.8); rond(M, x, y, 8, BAS, BAS + 6, 22); rond(M, x, y, 6.5, -80, -72, 22); vis(M, x, y, -72, 3.4, fin, s); } mat(M, 'laiton', N_.trait); barre(M, [-CA[0], -CA[1]], [CA[0], CA[1]], 7, 7, -77, -73, 4); mat(M, 'laiton', N_.rond); rond(M, 0, 0, 7, -80, -71, 22); }, { tl: 150 });
  mettre(parNom.cageair, q7[0], q7[1], 0);
  /* le ressort moteur : un gros ressort à boudin armé entre la roue et un rochet fixe */
  objet('boudin', (M, fin) => { mat(M, 'acier', N_.trait); formeHelice(M, 0, 0, -171, -76, 17, 3.1, 9.5, fin); mat(M, 'laiton', N_.rond); F.revolution(M, [[4, -164, 0], [20, -164, 0], [22, -167, 1], [22, -172, 0], [24, -173, 1], [24, -176, 0], [4, -176, 0]], fin ? 40 : 18); }, { tl: 200 });
  objet('chevalet', (M, fin) => { mat(M, 'acier', N_.trait); rond(M, 0, 0, 4.2, BAS, -48, 16, 0.8); mat(M, 'laiton', N_.rond); F.revolution(M, [[4, -68, 0], [20, -68, 0], [22, -70, 1], [22, -75, 0], [20, -77, 1], [4, -77, 0]], fin ? 40 : 18);
    for (const x of [-30, 30]) { mat(M, 'laiton', N_.rond); rond(M, x, 6, 4.2, BAS, -55, 16, 0.8); rond(M, x, 6, 7.5, BAS, BAS + 6, 22); rond(M, x, 6, 6, -59, -51, 20); vis(M, x, 6, -51, 3.2, fin, x); }
    mat(M, 'laiton', N_.trait); F.vers(M, F.place(0, 0, -55), () => F.pont(M, { points: [{ p: [-30, 6], r: 7 }, { p: [0, 0], r: 11 }, { p: [30, 6], r: 7 }], ep: 4, fini: N_.trait, taille: 0.7 }, fin)); }, { tl: 150 });
  mettre(parNom.chevalet, q5[0], q5[1], 0);
  objet('rochet', (M, fin) => { mat(M, 'acier', N_.rond); F.plaque(M, [F.xy(F.scie(18, 17, 4, 1, 'rochet')), F.cercle(4.1, 16, 0, 0, -1)], -46, -42, 0.7, 0); mat(M, 'acier-bleui', N_.poli); barre(M, [30, 6], [15.5, 9], 3.2, 1.4, -45, -42.5, 1.6); }, { tl: 100 });
  mettre(parNom.rochet, q5[0], q5[1], 0); SC.q5 = q5;
  /* ---- la façade : deux colonnes d'angle et une traverse ---- */
  objet('facade', (M, fin) => { for (const [x, y] of [[X1 - 22, Y0 + 22], [X0 + 22, Y0 + 22]]) { mat(M, 'laiton', N_.rond); F.revolution(M, [[0, -118, 0], [3, -120, 0.6], [6, -125, 1], [3.5, -130, -0.5], [8, -133, 1], [8, -137, 0], [4.5, -140, -0.6], [5.6, -175, 0], [4.5, BAS + 12, -0.6], [9, BAS + 8, 1], [10, BAS, 0], [0, BAS, 0]], fin ? 28 : 12, { x, y }); } });
  meca = { nom: 'automate', arbres: [], cadrans: [], bati: [], pieces: objets.map((o) => ({ id: o.id, type: 'au_objet', p: [0, 0], z: 0, ep: 2, r: o.r || 60, faireObjet: o.faire })) };
}
SC.recul = 0;
const AXEPLUME = (() => { const v = [-0.62, 0.34, 0.78]; const l = Math.hypot(...v); return v.map((x) => x / l); })();
SC.bague = [G.L2 + AXEPLUME[0] / AXEPLUME[2] * 40, AXEPLUME[1] / AXEPLUME[2] * 40]; // la bague de l'avant-bras : là où la plume inclinée passe à 40 mm au-dessus du papier

/* ---- poser dans le rendu ---- */
function poser() {
  if (!pose) return; RO.metal.presMax = 40; const s = RO.metal.poser(meca, null);
  s.liste.forEach((e, i) => { const o = objets[i]; o.e = e; e.matrice = o.m; if (o.tl) e.tl = o.tl; e.pas = o.pas || 1.4;
    /* le volume de chaque objet, pour ne pas dessiner ce qui est hors champ */
    const M = RO.formes.maille(); o.faire(M, 0); let a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = 0; k < M.P.length; k += 3) for (let q = 0; q < 3; q++) { a[q] = Math.min(a[q], M.P[k + q]); a[q + 3] = Math.max(a[q + 3], M.P[k + q]); }
    o.c = [(a[0] + a[3]) / 2, (a[1] + a[4]) / 2, (a[2] + a[5]) / 2]; o.d = [(a[3] - a[0]) / 2, (a[4] - a[1]) / 2, (a[5] - a[2]) / 2]; e.r = Math.hypot(o.d[0], o.d[1]) || 1; });
  s.boite = [-268, -192, -275, 232, 170, 110]; s.centre = [-18, -10, -90]; s.rayon = 310; SC.liste = s;
}
SC.refaire = () => { if (!pose) return; construire(); for (const o of objets) o.base = o.m.slice(); animer(0); poser(); placerVolumes(); };
SC.touchee = (came) => { for (const o of cameObjets) if (o.e && A.programme().slots[o.kk][o.jj] === came) rafraichir(o); };
/* la came change de forme sous la lime ou la fraise : on la redemande au rendu */
function rafraichir(o) { const e = o.e; if (!e) return; e.pas = 1e9; if (e.pres) { const gl = RO.gl; gl.deleteVertexArray(e.pres.vao); gl.deleteBuffer(e.pres.vb); gl.deleteBuffer(e.pres.ib); e.pres = null; } }
function placerVolumes() { for (const o of objets) { const e = o.e; if (!e) continue; const m = o.m, c = o.c; const x = m[0] * c[0] + m[1] * c[1] + m[2] * c[2] + m[3], y = m[4] * c[0] + m[5] * c[1] + m[6] * c[2] + m[7], z = m[8] * c[0] + m[9] * c[1] + m[10] * c[2] + m[11], h = Math.abs(m[8]) * o.d[0] + Math.abs(m[9]) * o.d[1] + Math.abs(m[10]) * o.d[2]; e.cx = x; e.cy = y; e.z0 = z - h; e.z1 = z + h; e.z = 0; } }

/* ---- chaque image : où est chaque pièce ---- */
let plumeV = [0, 0], plumeA = [0, 0], plumeAvant = null, galetA = [0, 0, 0];
function animer(dt) {
  const P = A.programme(); if (!P || !objets.length) return; const K = P.K, taille = etat.mode === 'taille' ? etat.taille : null;
  let niveau = etat.niveau, rot = etat.angle;
  if (etat.mode === 'trace') { rot = 0; niveau = 0; }
  /* changer de feuille : l'ancienne file vers la droite, la neuve revient */
  { let part = 0; if (etat.mode === 'change') { rot = 0; niveau = Math.min(etat.avant1 || 0, K - 1); part = etat.attente < 1.5 ? A.doux(etat.attente / 1.5) : 1 - A.doux((etat.attente - 1.5) / 1.3); } mettre(parNom.feuille, O[0] + part * 330, O[1], Math.min(1, part * 6) * 14); }
  if (etat.mode === 'admire') { niveau = K - 1; rot = 0; }
  let cur = null;
  if (taille) { niveau = 0; rot = taille.c < taille.ordre.length ? TAU * taille.i / A.N : 0; if (taille.c < taille.ordre.length) { const [k, j] = taille.ordre[taille.c]; cur = { k, j }; } }
  const monte = niveau * 3 * ET;
  for (const o of objets) if (o.base) o.m.set(o.base); // chaque image repart de la machine assemblée
  mettre(parNom.arbre, AXE[0], AXE[1], 0, rot); mettre(parNom.manchon, AXE[0], AXE[1], monte, rot);
  mettre(parNom.vismere, SC.VM[0], SC.VM[1], 0, niveau * 3 * ET / 6 * TAU * 0.12);
  mettre(parNom.fourche, SC.VM[0], SC.VM[1], ZF - (K - 1) * 3 * ET - G.ep / 2 - 8 + monte, Math.atan2(AXE[1] - SC.VM[1], AXE[0] - SC.VM[0])); // moyeu sur la vis, fourche sous le manchon
  cameObjets.forEach((o) => { const c = P.slots[o.kk][o.jj]; let z = ZF + o.jj * ET - (o.kk - niveau) * 3 * ET;
    if (taille) { const q = taille.ordre.findIndex((x) => x[0] === o.kk && x[1] === o.jj); if (q > taille.c || (q === taille.c && taille.t < -0.19 && taille.c > 0) || taille.t < -0.6 && q >= 0 && taille.c === 0) { if (!(q === taille.c && taille.t > -0.6)) { cacher(o); return; } }
      if (q === taille.c && taille.t < 0) z += Math.min(1, -taille.t / 0.2) ** 2 * 90; }
    mettre(o, AXE[0], AXE[1], z, rot + c.off); });
  /* palpeurs : lus sur la came, ou écartés pendant la taille */
  for (let j = 0; j < 3; j++) { const s = Sj[j], u = taille ? s.uMax : etat.mode === 'dessine' || etat.mode === 'admire' ? etat.u[j] : A.palper(P.slots[0][j].R, j, P.slots[0][j].off);
    const beta = s.beta0 + s.sgn * u, g = [PJ[j][0] + s.Lf * Math.cos(beta), PJ[j][1] + s.Lf * Math.sin(beta)], z = ZF + j * ET;
    mettre(parNom['levier' + j], PJ[j][0], PJ[j][1], z + 0.2, beta); galetA[j] -= (dt || 0) * etat.vitesse * (taille ? 0 : TAU / A.DUREE * G.repos / G.rg); mettre(parNom['galet' + j], g[0], g[1], z, galetA[j]); SC['u' + j] = u; SC['beta' + j] = beta; }
  /* engrenages du bras : les secteurs suivent les leviers, les pignons suivent les secteurs */
  const q = etat.q, u = [ (q[0] - Sj[0].mi) / Sj[0].ratio, (q[1] - Sj[1].mi) / Sj[1].ratio, etat.u[2] ];
  { const a = Math.atan2(roues.fou0.c[1] - PJ[0][1], roues.fou0.c[0] - PJ[0][0]) - PI / 2 + Sj[0].sgn * u[0]; tournerRoue('sect0', a); tournerRoue('fou0', mener('sect0', 'fou0', a)); tournerRoue('pin0', mener('fou0', 'pin0', roues.fou0.a)); }
  { const a = Math.atan2(roues.fou1.c[1] - PJ[1][1], roues.fou1.c[0] - PJ[1][0]) - PI / 2 + Sj[1].sgn * u[1]; tournerRoue('sect1', a); tournerRoue('fou1', mener('sect1', 'fou1', a)); tournerRoue('pin1', mener('fou1', 'pin1', roues.fou1.a)); }
  mettre(parNom.canon, S[0], S[1], 0, q[0]); mettre(parNom.tige, S[0], S[1], 0, q[1]);
  /* relevage */
  { const a = SC.dirR + PI / 2 + Sj[2].sgn * u[2]; const m = SC.MAN; mettre(parNom.man0, PJ[2][0], PJ[2][1], BAS + 22, a); mettre(parNom.man1, S[0], S[1], BAS + 22, a); mettre(parNom.bielleR, PJ[2][0] + m * Math.cos(a), PJ[2][1] + m * Math.sin(a), BAS + 27, SC.dirR); mettre(parNom.rampe, S[0], S[1], 0, a); }
  /* le bras */
  const h = etat.plume[2], t1 = q[0], p2 = q[1], Ex = S[0] + G.L1 * Math.cos(t1), Ey = S[1] + G.L1 * Math.sin(t1), zb = h - G.hPlume.haut * 0.0;
  mettre(parNom.bras, S[0], S[1], zb, t1);
  mettre(parNom.coude, S[0], S[1], 44 + zb, p2 + PI);
  mettre(parNom.biellette, S[0] - 40 * Math.cos(p2), S[1] - 40 * Math.sin(p2), 48.6 + zb, t1);
  mettre(parNom.avantbras, Ex, Ey, 40 + zb, p2);
  /* la plume : la pointe exactement là où l'encre se pose ; les barbes traînent un peu derrière le mouvement */
  { const X = [O[0] + etat.plume[0], O[1] + etat.plume[1], h]; let ax = 0, ay = 0;
    if (dt > 0) { if (plumeAvant) { ax = (X[0] - plumeAvant[0]) / dt; ay = (X[1] - plumeAvant[1]) / dt; } plumeAvant = X.slice();
      for (let k = 0; k < 2; k++) { const cible = borne(-(k ? ay : ax) * 0.0022, -0.09, 0.09); plumeV[k] += ((cible - plumeA[k]) * 90 - plumeV[k] * 7) * Math.min(dt, 0.033); plumeA[k] += plumeV[k] * Math.min(dt, 0.033); } }
    const c = Math.cos(p2), s = Math.sin(p2), v = [AXEPLUME[0] * c - AXEPLUME[1] * s, AXEPLUME[0] * s + AXEPLUME[1] * c, AXEPLUME[2]];
    const w = [v[0] + plumeA[0] * 0.35, v[1] + plumeA[1] * 0.35, v[2]]; let l = Math.hypot(...w); for (let k = 0; k < 3; k++) w[k] /= l;
    const ex = [w[2], 0, -w[0]]; l = Math.hypot(...ex); for (let k = 0; k < 3; k++) ex[k] /= l; const ey = [w[1] * ex[2] - w[2] * ex[1], w[2] * ex[0] - w[0] * ex[2], w[0] * ex[1] - w[1] * ex[0]];
    base3(parNom.plume, ex, ey, w, X); }
  /* le train : tout est mené par la roue de l'arbre des cames */
  { const a = etat.train * TAU; tournerRoue('W1', a); tournerRoue('P2', mener('W1', 'P2', a)); const a2 = roues.P2.a; tournerRoue('W2', a2); tournerRoue('P4', mener('W2', 'P4', a2)); const a4 = roues.P4.a; tournerRoue('W4', a4); tournerRoue('I5', mener('W4', 'I5', a4)); tournerRoue('I6', mener('I5', 'I6', roues.I5.a)); tournerRoue('P7', mener('I6', 'P7', roues.I6.a));
    mettre(parNom.ailettes, SC.q7[0], SC.q7[1], -110, roues.P7.a); mettre(parNom.boudin, SC.q5[0], SC.q5[1], 0, roues.I5.a); }
  /* la fraise et les copeaux */
  if (cur) { const s = Sj[cur.j], i = Math.min(A.N - 1, taille.i), uc = P.cons[cur.k][cur.j][i], beta = s.beta0 + s.sgn * uc, z = ZF + cur.j * ET - cur.k * 3 * ET, g = [PJ[cur.j][0] + s.Lf * Math.cos(beta), PJ[cur.j][1] + s.Lf * Math.sin(beta)];
    mettre(parNom.fraisebras, PJ[cur.j][0], PJ[cur.j][1], z, beta); mettre(parNom.fraise, g[0], g[1], z, -etat.t * 40);
    const dx = g[0] - AXE[0], dy = g[1] - AXE[1], d = Math.hypot(dx, dy); if (dt > 0 && taille.t > 0 && taille.i < A.N && d - G.rg < G.brut - 0.6) semer(g[0] - dx / d * G.rg, g[1] - dy / d * G.rg, z + G.ep / 2, dx / d, dy / d);
  } else { cacher(parNom.fraisebras); cacher(parNom.fraise); }
  tomber(dt);
  eclater(dt, K);
}
/* éclatée : chaque étage s'élève, sans cesser de marcher */
const ECLATE = [[/^(plateau|liseré|feuille|pinces|encrier)$/, 115], [/^(bras|coude|biellette|avantbras|plume)$/, 140], [/^(canon|tige)$/, 105], [/^r-(pin0|fou0)$|^sect0$/, 105], [/^r-(pin1|fou1)$|^sect1$/, 60],
  [/^r-(W2|P4)$/, 26], [/^r-(W4|I5|I6|P7)$/, 34], [/^rochet$/, 24]];
let ec = 0;
function eclater(dt, K) {
  ec += (borne(etat.eclate || 0, 0, 1) - ec) * (dt > 0 ? Math.min(1, dt * 2.2) : 1); if (ec < 0.001) return; const e = A.doux(ec);
  for (const o of objets) for (const [re, dz] of ECLATE) if (re.test(o.id)) { o.m[11] += dz * e; break; }
  for (const o of cameObjets) if (o.m[10] !== 0) o.m[11] += ((K - 1 - o.kk) * 3 + o.jj) * 11 * e;
  /* chaque palpeur monte avec la came qu'il lit */
  for (let j = 0; j < 3; j++) { const dz = ((K - 1 - borne(etat.niveau, 0, K - 1)) * 3 + j) * 11 * e; parNom['levier' + j].m[11] += dz; parNom['galet' + j].m[11] += dz; parNom['rappel' + j].m[11] += dz; }
  /* l'arbre et les colonnes s'allongent, le pied restant au sol */
  const etirer = (o, haut, plus) => { const k = 1 + plus * e / (haut - BAS); o.m[10] = k; o.m[11] = BAS * (1 - k); };
  etirer(parNom.arbre, ZF + 2 * ET + (K - 1) * 3 * ET + 20, (3 * K) * 11); etirer(parNom.colonnes, -15, 115);
  etirer(parNom.pivot0, -35, 105); etirer(parNom.axefou0, -35, 105); etirer(parNom.pivot1, -53, 60); etirer(parNom.axefou, -53, 60); etirer(parNom.pivot2, -58, 3 * (K - 1) * 11 + 22);
}
A.eclater = (v) => { etat.eclate = v === undefined ? (etat.eclate ? 0 : 1) : v; };
let ci = 0, reste = 0;
const hasard = () => Math.random();
function semer(x, y, z, nx, ny) { reste += 0.9; while (reste >= 1) { reste -= 1; const c = copeaux[ci++ % copeaux.length]; c.pos = [x, y, z + 1]; const t = 40 + hasard() * 90, o = 20 + hasard() * 60; c.vit = [nx * o - ny * t, ny * o + nx * t, 40 + hasard() * 130]; c.ang = [hasard() * 6, hasard() * 6, hasard() * 6]; c.w = [hasard() * 16 - 8, hasard() * 16 - 8, hasard() * 16 - 8]; c.vie = 1; } }
function tomber(dt) {
  for (const c of copeaux) { if (!c.vie) { cacher(c); continue; }
    if (c.vie === 1 && dt > 0) { c.vit[2] -= 620 * dt; for (let k = 0; k < 3; k++) { c.pos[k] += c.vit[k] * dt; c.ang[k] += c.w[k] * dt; } if (c.pos[2] < BAS + 2.4) { c.pos[2] = BAS + 2.4; if (c.vit[2] < -90) { c.vit[2] *= -0.25; c.vit[0] *= 0.5; c.vit[1] *= 0.5; } else { c.vie = 2; c.ang[0] = 0.25; c.ang[1] = 0.2; } } }
    const [a, b, g] = c.ang, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    base3(c, [cg * cb, sg * cb, -sb], [cg * sb * sa - sg * ca, sg * sb * sa + cg * ca, cb * sa], [cg * sb * ca + sg * sa, sg * sb * ca - cg * sa, cb * ca], c.pos); }
}
SC.balayer = () => { for (const c of copeaux) c.vie = 0; };
SC.animer = (dt) => animer(dt);
/* essai sans écran : bâtit toutes les formes aux trois finesses, rend les nombres de triangles */
SC.essaiMailles = () => { F = RO.formes; N_ = F.FINIS; if (!A.programme()) A.creer(); construire(); for (const o of objets) o.base = o.m.slice(); animer(0); const T = [0, 0, 0]; let ombre = 0; for (const o of objets) { const M = F.maille(); silhouette(o.faire, M); for (const x of M.P) if (!Number.isFinite(x)) throw new Error('silhouette ' + o.id); ombre += M.I.length / 3; } let pire = null, pn = 0; for (const o of objets) for (let f = 0; f < 3; f++) { const M = F.maille(); o.faire(M, f); for (const x of M.P) if (!Number.isFinite(x)) throw new Error('forme ' + o.id); for (const x of M.N) if (!Number.isFinite(x)) throw new Error('normale ' + o.id); T[f] += (M.I.length + M.D.length) / 3; if (f === 1 && M.I.length > pn) { pn = M.I.length; pire = o.id; } } for (const o of objets) for (const x of o.m) if (!Number.isFinite(x)) throw new Error('place ' + o.id); return { objets: objets.length, triangles: T, ombre, plusGros: [pire, pn / 3] }; };
SC.couper = () => { cour = null; plumeAvant = null; plumeA = [0, 0]; plumeV = [0, 0]; }; // changement de plan net

/* ================================ caméra, lumière, image ================================ */
const cam = SC.cam = { oeil: [0, -800, 500], vise: [0, 0, -70], haut: [0, 0, 1], fov: 0.5, echelle: 680, studio: { c: [-20, -30, -60], e: 340, chaud: 0.5 }, ouverture: 0.1 };
const vue = SC.vue = { az: -0.2, el: 0.52, zoom: 1, vise: [-18, -20, -78], touche: -100, libre: null };
let cour = null;
const PLANS = { // vise, az, el, demi-boîte à cadrer
  ensemble: { vise: [-18, -18, -100], az: 0.2, el: 0.54, boite: [245, 150, 188], serre: 1.13, tel: 1.26 },
  taille: { vise: [-160, -92, -110], az: 0.05, el: 0.92, boite: [112, 92, 80] },
  eclate: { vise: [-18, -18, -38], az: 0.3, el: 0.4, boite: [245, 150, 285], serre: 1.01, tel: 1.13 },
  trace: { vise: [62, 30, 0], az: 0, el: 1.47, boite: [145, 112, 1], serre: 1.1 },
};
function cadrer(p) { // distance qui fait tenir la boîte dans l'écran
  const asp = (RO.l || 16) / (RO.h || 10), ty = Math.tan(cam.fov / 2), tx = ty * asp, ca = Math.cos(p.az), sa = Math.sin(p.az), ce = Math.cos(p.el), se = Math.sin(p.el);
  const f = [-sa * ce, ca * ce, -se], r = [ca, sa, 0], u = [sa * se * -1 * -1, -ca * se * -1, ce]; u[0] = r[1] * f[2] - r[2] * f[1]; u[1] = r[2] * f[0] - r[0] * f[2]; u[2] = r[0] * f[1] - r[1] * f[0];
  let d = 100; for (let i = 0; i < 8; i++) { const x = (i & 1 ? 1 : -1) * p.boite[0], y = (i & 2 ? 1 : -1) * p.boite[1], z = (i & 4 ? 1 : -1) * p.boite[2], dr = x * r[0] + y * r[1] + z * r[2], du = x * u[0] + y * u[1] + z * u[2], df = x * f[0] + y * f[1] + z * f[2]; d = Math.max(d, Math.abs(dr) / tx - df, Math.abs(du) / ty - df); }
  return d * (asp > 1.85 && p.tel ? p.tel : p.serre || 0.86); // écran bas (téléphone couché) : on recule pour que tout tienne au-dessus de la barre
}
function regler(dt) {
  const nom = etat.mode === 'taille' ? 'taille' : etat.mode === 'trace' ? 'trace' : 'ensemble', p = SC.plan ? SC.plan : nom === 'ensemble' && etat.eclate ? PLANS.eclate : PLANS[nom];
  if (nom !== vue.nom) { vue.nom = nom; vue.libre = null; }
  const bas = RO.hp && RO.lp / RO.hp > 1.85 && nom === 'ensemble' && !SC.plan;
  let v = bas ? { ...p, vise: [p.vise[0], p.vise[1], p.vise[2] - 14] } : p; if (etat.mode === 'taille' && etat.taille && !SC.plan) { const t = etat.taille, c = t.ordre[Math.min(t.c, t.ordre.length - 1)]; v = { ...p, vise: [p.vise[0], p.vise[1], ZF + c[1] * ET - c[0] * 3 * ET * 0.75 - 10] }; }
  const cible = vue.libre || { az: v.az + (nom === 'ensemble' && !SC.plan ? 0.07 * Math.sin(etat.t * 0.11) : 0), el: v.el, zoom: 1, vise: v.vise };
  const d = cadrer({ ...v, az: cible.az, el: cible.el }) * cible.zoom; // la petite barre prend le bas de l'écran
  if (!cour || dt === 0) cour = { az: cible.az, el: cible.el, d, vise: cible.vise.slice() };
  const k = Math.min(1, dt * 2.4); cour.az += (cible.az - cour.az) * k; cour.el += (cible.el - cour.el) * k; cour.d += (d - cour.d) * k; for (let i = 0; i < 3; i++) cour.vise[i] += (cible.vise[i] - cour.vise[i]) * k;
  const ce = Math.cos(cour.el); cam.vise = cour.vise; cam.oeil = [cour.vise[0] + Math.sin(cour.az) * ce * cour.d, cour.vise[1] - Math.cos(cour.az) * ce * cour.d, cour.vise[2] + Math.sin(cour.el) * cour.d];
  cam.ouverture = etat.mode === 'trace' ? 0 : borne(520 / cour.d - 0.55, 0.06, 0.5);
}
/* la machine est à plat : les boîtes à lumière tournent avec elle */
let boites = null;
const lumieres = () => boites || (boites = RO.metal.BOITES.map((b) => ({ c: [b.c[0], -b.c[2], b.c[1]], u: [b.u[0], -b.u[2], b.u[1]], v: [b.v[0], -b.v[2], b.v[1]], l: b.l })));
let tImage = 0;
A.rendre = (o) => {
  if (!pose) return; const dt = Math.max(0, Math.min(0.08, etat.t - tImage)); tImage = etat.t;
  if (etat.mode === 'taille' && etat.taille) { const t = etat.taille; if (t.c < t.ordre.length) { const [k, j] = t.ordre[t.c]; for (const c of cameObjets) if (c.kk === k && c.jj === j && t.i > 0 && t.i !== c.vu) { c.vu = t.i; rafraichir(c); } } }
  animer(dt); placerVolumes(); regler(dt); encrer();
  const B = RO.metal.BOITES; televerser(o && o.capture);
  RO.metal.BOITES = lumieres(); try { RO.metal.rendre(cam, { flou: SC.flou === undefined ? 0.8 : SC.flou, eclat: etat.mode === 'taille' ? 0.85 : 1.05, capture: o && o.capture }); } finally { RO.metal.BOITES = B; }
};

/* ---- au doigt ---- */
function rayon(sx, sy) { const E = cam.oeil, W = cam.vise, H = cam.haut; let f = [W[0] - E[0], W[1] - E[1], W[2] - E[2]], l = Math.hypot(...f); f = f.map((x) => x / l);
  let r = [f[1] * H[2] - f[2] * H[1], f[2] * H[0] - f[0] * H[2], f[0] * H[1] - f[1] * H[0]]; l = Math.hypot(...r); r = r.map((x) => x / l); const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const t = Math.tan(cam.fov / 2), x = (2 * sx / RO.lp - 1) * t * RO.lp / RO.hp, y = (1 - 2 * sy / RO.hp) * t, d = [f[0] + r[0] * x + u[0] * y, f[1] + r[1] * x + u[1] * y, f[2] + r[2] * x + u[2] * y]; return { o: E, d }; }
SC.surFeuille = (sx, sy) => { const R = rayon(sx, sy); if (R.d[2] > -1e-4) return null; const t = -R.o[2] / R.d[2]; return [R.o[0] + R.d[0] * t - O[0], R.o[1] + R.d[1] * t - O[1]]; };
/* quelle came est sous le doigt ? et à quel angle (dans son repère) */
SC.came = (sx, sy) => { const R = rayon(sx, sy), P = A.programme(); let mieux = null;
  for (const o of cameObjets) { const m = o.m; if (m[10] === 0) continue; const z = m[11], c = P.slots[o.kk][o.jj]; for (let q = 0; q <= 6; q++) { const t = (z + G.ep / 2 - G.ep * q / 6 - R.o[2]) / R.d[2]; if (t <= 0 || (mieux && t >= mieux.t)) continue; const x = R.o[0] + R.d[0] * t - AXE[0], y = R.o[1] + R.d[1] * t - AXE[1], d = Math.hypot(x, y), psi = Math.atan2(y, x) - Math.atan2(m[4], m[0]), k = ((Math.round(psi / TAU * A.NP) % A.NP) + A.NP) % A.NP; if (d < c.R[k] + 2.5 && d > 14) mieux = { t, k: o.kk, j: o.jj, psi: Math.atan2(Math.sin(psi), Math.cos(psi)) }; } }
  return mieux; };
let geste = null, choisi = null;
A.doigt = (type, x, y, id) => {
  if (!pose || !cour) return; /* un doigt avant la première image : rien */
  const D = RO.doigts ? [...RO.doigts.values()] : [];
  if (etat.mode === 'trace') { const q = SC.surFeuille(x, y); if (!q) return; const W = G.feuille.l / 2 - 8, H = G.feuille.h / 2 - 8;
    if (type === 'pose' && !geste) geste = { id, t: null };
    if (!geste || geste.id !== id) return;
    if (type === 'leve') { geste = null; return; }
    if (Math.abs(q[0]) > W || Math.abs(q[1]) > H) { geste.t = null; return; }
    if (!geste.t) { geste.t = [q]; etat.trace.push(geste.t); trait(q[0], q[1], q[0], q[1], 1.3, 'rgba(70,66,66,0.85)'); }
    else { const a = geste.t[geste.t.length - 1]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) > 0.7) { geste.t.push(q); trait(a[0], a[1], q[0], q[1], 1.2, 'rgba(70,66,66,0.85)'); } }
    return; }
  if (type === 'pose') { geste = { id, x, y, x0: x, y0: y, e: 0, bouge: 0 }; if (etat.outil === 'lime') { const h = SC.came(x, y); if (h) { geste.lime = h; A.limer(h.k, h.j, h.psi, 0.35); } } if (etat.mode === 'taille') geste.taille = true; return; }
  if (!geste) return;
  if (D.length === 2) { const e = Math.hypot(D[0].x - D[1].x, D[0].y - D[1].y); if (geste.e && type === 'glisse') { libre(); vue.libre.zoom = borne(vue.libre.zoom * geste.e / e, 0.28, 1.4); } geste.e = e; geste.bouge = 99; return; }
  geste.e = 0; if (geste.id !== id) return; const dx = x - geste.x, dy = y - geste.y; geste.x = x; geste.y = y; geste.bouge += Math.abs(dx) + Math.abs(dy);
  if (type === 'glisse') { if (geste.lime) { const h = SC.came(x, y); if (h) A.limer(h.k, h.j, h.psi, 0.12 + 0.03 * Math.min(8, Math.abs(dx) + Math.abs(dy))); } else if (geste.bouge > 8) { libre(); vue.libre.az = borne(vue.libre.az - dx * 0.005, -1.15, 1.15); vue.libre.el = borne(vue.libre.el + dy * 0.004, 0.12, 1.45); } }
  if (type === 'leve') { if (geste.bouge < 10 && !geste.lime) { const h = SC.came(x, y); if (etat.outil === 'decale' && h) A.decaler(h.k, h.j, 1); else if (etat.outil === 'echange' && h) { if (choisi) { A.echanger(choisi.k, choisi.j, h.k, h.j); choisi = null; } else choisi = h; } else if (etat.mode === 'taille') A.passerTaille(); else if (etat.outil === 'voir') vue.libre = null; } geste = null; }
};
function libre() { if (!vue.libre) vue.libre = { az: cour.az, el: cour.el, zoom: 1, vise: cour.vise.slice() }; }

/* ---- entrer et sortir ---- */
let branche = false, bande = null;
SC.preparer = () => {
  if (!branche) { branche = true; const vrai = RO.metal.poser; RO.metal.poser = function (me) { if (pose && me !== meca) SC.quitter(); return vrai.apply(this, arguments); }; } // qu'un autre mécanisme prenne la place : on rend l'image empruntée
  if (pose) { SC.refaire(); return; }
  F = RO.formes; N_ = F.FINIS; F.au_objet = (M, o, fin) => (o.ombre ? silhouette(o.faireObjet, M) : o.faireObjet(M, fin));
  const revenir = !!papier;
  if (!papier) { papier = document.createElement('canvas'); papier.width = papier.height = FT; cx2 = papier.getContext('2d', { willReadFrequently: true }); faireFond(); cx2.drawImage(fond, 0, 0); }
  pose = true; aRecharger = true; geste = null; choisi = null; // la feuille garde son encre d'une visite à l'autre
  if (!A.programme()) A.creer(); else { const f = !revenir && etat.mode === 'dessine' ? etat.phase / etat.K : null; SC.refaire(); if (f !== null) A.aller(f); }
};
SC.quitter = () => { if (!pose) return; pose = false; RO.metal.presMax = 11; if (bande) { bande.remove(); bande = null; } if (feuilles) { const gl = RO.gl; feuilles.forEach((q) => gl.deleteTexture(q.t)); feuilles = null; } RO.metal.imPropre = null; };
/* les gestes, pour la coquille du module ; en attendant, une petite barre */
A.actions = [
  { id: 'tracer', nom: 'Tracer', faire: () => { etat.outil = 'voir'; A.tracer(); } },
  { id: 'tailler', nom: 'Tailler', faire: () => { A.traceFinie(); } },
  { id: 'voilier', nom: 'Voilier', faire: () => { A.creer({ nom: 'voilier', debut: 0 }); } },
  { id: 'chat', nom: 'Chat', faire: () => { A.creer({ nom: 'chat', debut: 0 }); } },
  { id: 'marguerite', nom: 'Marguerite', faire: () => { A.creer({ nom: 'marguerite', debut: 0 }); } },
  { id: 'voir', nom: 'Voir', outil: 'voir' }, { id: 'lime', nom: 'Limer', outil: 'lime' }, { id: 'decale', nom: 'Décaler', outil: 'decale' }, { id: 'echange', nom: 'Échanger', outil: 'echange' },
  { id: 'reparer', nom: 'Réparer', faire: () => { A.reparer(); } }, { id: 'eclater', nom: 'Éclater', faire: () => { A.eclater(); } },
];
A.faire = (id) => { const a = A.actions.find((x) => x.id === id); if (!a) return;
  /* un outil ou « Éclater » pendant qu'on trace : on quitte la feuille d'abord (creer remet l'outil à « voir ») */
  if (etat.mode === 'trace' && (a.outil || a.id === 'eclater')) A.creer({ nom: etat.nom in A.DESSINS ? etat.nom : 'voilier' });
  if (a.outil) { etat.outil = a.outil; choisi = null; } else a.faire(); };
SC.barre = () => { if (bande || !RO.appui) return; bande = document.createElement('div'); bande.style.cssText = 'position:fixed;left:0;right:0;bottom:6px;display:flex;justify-content:center;flex-wrap:wrap;gap:5px;font:13px Georgia,serif;pointer-events:none';
  const boutons = [], marquer_ = () => { for (const [b, a] of boutons) b.style.borderColor = a.outil && a.outil === etat.outil ? '#e8c87a' : '#6b5a36'; };
  for (const a of A.actions) { const b = document.createElement('button'); b.textContent = a.nom; b.style.cssText = 'pointer-events:auto;background:rgba(20,16,12,.78);color:#e9dcc0;border:1px solid #6b5a36;border-radius:16px;padding:6px 11px;font:inherit'; RO.appui(b, () => { A.faire(a.id); marquer_(); }); boutons.push([b, a]); bande.appendChild(b); }
  const r = document.createElement('input'); r.type = 'range'; r.min = -2; r.max = 2.5; r.step = 0.1; r.value = 0; r.title = 'régulateur'; r.style.cssText = 'pointer-events:auto;width:110px;accent-color:#c9a458'; r.addEventListener('input', () => A.regulateur(Math.pow(2, +r.value))); bande.appendChild(r);
  marquer_(); document.body.appendChild(bande); };
if (RO.preparer) RO.preparer(() => { RO.vues.automate = { entrer: () => { SC.preparer(); SC.barre(); }, pas: (dt) => A.pas(dt), rendre: () => A.rendre(), doigt: (t, x, y, id) => A.doigt(t, x, y, id), sortir: () => SC.quitter() }; });
}
