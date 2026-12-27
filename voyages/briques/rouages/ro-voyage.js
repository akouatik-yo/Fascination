/* Le Temps des rouages — le voyage : la caméra de la grande horloge. L'ouverture (de la roue d'échappement à l'horloge entière),
   les doigts (tourner, approcher jusqu'à la dent, déplacer, aller voir, toucher pour savoir), « suivre la force », la vue éclatée,
   la vitesse du temps et le dérangement. La caméra n'entre jamais dans la matière : un modèle de solides (disques, barres, rubans)
   donne la distance à la pièce la plus proche ; les trajets sont écartés de tout ce qu'ils frôleraient.
   RO.voyage : charger(date) · ouvrir() · suivre() · eclater(v) · vitesse(s) · maintenant() · deranger(action) · remettre(). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const TAU = 2 * Math.PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t;
const ecartAngle = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const Y = RO.voyage = { mode: 'libre', meca: null, m: null, S: null, eclate: 0, eclateVers: 0, noir: 0, s: 0, pause: false, choisi: null, modifie: false, tOuv: 0, allure: 1 };

/* ================= les solides : de quoi ne jamais traverser une pièce ================= */
const PLAFOND = 220, CASE = 260;
const polygone = (P, x, y) => { let d = 1e18, dedans = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1], ex = bx - ax, ey = by - ay, t = borne(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = x - ax - ex * t, dy = y - ay - ey * t; d = Math.min(d, dx * dx + dy * dy); if ((ay > y) !== (by > y) && x < ax + (y - ay) * ex / (ey || 1e-9)) dedans = !dedans; } return dedans ? -Math.sqrt(d) : Math.sqrt(d); };
const joindre = (d2, dz) => (d2 > 0 || dz > 0 ? Math.hypot(Math.max(d2, 0), Math.max(dz, 0)) : Math.max(d2, dz));
const distSolide = (o, x, y, z) => {
  switch (o.g) {
    case 0: { const r = Math.hypot(x - o.x, y - o.y); return joindre(o.ri ? Math.max(r - o.r, o.ri - r) : r - o.r, Math.max(o.z0 - z, z - o.z1)); }
    case 1: { const r = Math.hypot(x - o.x, z - o.z); return joindre(o.ri ? Math.max(r - o.r, o.ri - r) : r - o.r, Math.max(o.y0 - y, y - o.y1)); }
    case 2: { const ex = o.bx - o.ax, ey = o.by - o.ay, ez = o.bz - o.az, t = borne(((x - o.ax) * ex + (y - o.ay) * ey + (z - o.az) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1); return Math.hypot(x - o.ax - ex * t, y - o.ay - ey * t, z - o.az - ez * t) - o.r; }
    case 3: return joindre(Math.max(o.x0 - x, x - o.x1, o.y0 - y, y - o.y1), Math.max(o.z0 - z, z - o.z1));
    case 4: { const ex = o.bx - o.ax, ey = o.by - o.ay, t = borne(((x - o.ax) * ex + (y - o.ay) * ey) / (ex * ex + ey * ey || 1), 0, 1); return joindre(Math.hypot(x - o.ax - ex * t, y - o.ay - ey * t) - o.r, Math.max(o.z0 - z, z - o.z1)); }
    default: return joindre(polygone(o.P, x, y), Math.max(o.z0 - z, z - o.z1));
  }
};
const boiteDe = (o) => {
  if (o.g === 0) return [o.x - o.r, o.y - o.r, o.z0, o.x + o.r, o.y + o.r, o.z1];
  if (o.g === 1) return [o.x - o.r, o.y0, o.z - o.r, o.x + o.r, o.y1, o.z + o.r];
  if (o.g === 2) return [Math.min(o.ax, o.bx) - o.r, Math.min(o.ay, o.by) - o.r, Math.min(o.az, o.bz) - o.r, Math.max(o.ax, o.bx) + o.r, Math.max(o.ay, o.by) + o.r, Math.max(o.az, o.bz) + o.r];
  if (o.g === 3) return [o.x0, o.y0, o.z0, o.x1, o.y1, o.z1];
  if (o.g === 4) return [Math.min(o.ax, o.bx) - o.r, Math.min(o.ay, o.by) - o.r, o.z0, Math.max(o.ax, o.bx) + o.r, Math.max(o.ay, o.by) + o.r, o.z1];
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of o.P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return [a, b, o.z0, c, d, o.z1];
};
Y.solides = (meca, ecarte) => { /* ecarte : { d(id) → [devant, derrière] en mm, haut : desserrement du planétaire } pour la vue éclatée */
  const L = [], A = new Map(meca.arbres.map((a) => [a.id, a]));
  const disque = (id, x, y, z, ep, r, ri) => L.push({ g: 0, id, x, y, z0: z - ep / 2, z1: z + ep / 2, r, ri: ri || 0 });
  const barre = (id, ax, ay, az, bx, by, bz, r) => L.push({ g: 2, id, ax, ay, az, bx, by, bz, r });
  const ruban = (id, ax, ay, bx, by, r, z, ep) => L.push({ g: 4, id, ax, ay, bx, by, r, z0: z - ep / 2, z1: z + ep / 2 });
  for (const a of meca.arbres) { if (a.cache) continue; if (a.axe) { barre(null, a.p[0], a.z0, a.z, a.p[0], a.z1, a.z, a.r); L[L.length - 1].debout = true; } else barre(null, a.p[0], a.p[1], a.z0, a.p[0], a.p[1], a.z1, a.r); L[L.length - 1].k = a.id; }
  for (const p of meca.pieces) {
    const a = A.get(p.arbre), f = p.forme || {}; if (!a || p.type === 'aiguille') continue;
    const R = p.dents ? (p.module || 1) * (p.dents / 2 + 1.05) : p.type === 'came' ? Math.max(...f.contour) : f.r || 30, ep = p.ep || 6;
    if (a.axe) { L.push({ g: 1, id: p.id, x: a.p[0], z: a.z, y0: p.z - ep / 2, y1: p.z + ep / 2, r: R, ri: p.alesage || 0 }); continue; }
    const x = a.p[0], y = a.p[1];
    if (p.type === 'balancier') { const l = f.L || f.longueur, r = f.rLentille || f.r || l * 0.09; barre(p.id, x, y, p.z, x, y - l, p.z, 14); disque(p.id, x, y - l, p.z, ep + 8, r + 26); }
    else if (p.type === 'levier') { const l = f.longueur || f.L || f.entraxe * 0.5 || 40, ph = p.phase || 0; if (f.genre === 'ancre') disque(p.id, x, y, p.z, ep, f.r || 46); else barre(p.id, x, y, p.z, x - l * Math.sin(ph), y + l * Math.cos(ph), p.z, Math.max(f.r || 6, ep / 2)); }
    else disque(p.id, x, y, p.z, ep, R);
  }
  for (const c of meca.cadrans || []) { const a = A.get(c.arbre), q = c.p || a.p; disque(c.id, q[0], q[1], c.z + 2, 12, c.r, c.r0 || c.r2 || 0); }
  for (const o of meca.bati || []) {
    const id = o.id, t = o.type, z = o.z || 0, ep = o.ep || 8;
    if (t === 'colonne') barre(id, o.p[0], o.y0, o.p[1], o.p[0], o.y1 + o.r * 2, o.p[1], o.r * 1.45);
    else if (t === 'pilier') barre(id, o.p[0], o.p[1], o.z0, o.p[0], o.p[1], o.z1, o.r * 1.4);
    else if (t === 'arc') { const C = o.chemin; for (let i = 0; i + 1 < C.length; i++) ruban(id, C[i][0], C[i][1], C[i + 1][0], C[i + 1][1], Math.max(o.l, o.l2 || 0) / 2, z, ep); }
    else if (t === 'pont') { for (const l of o.liens || []) { const u = o.points[l[0]], v = o.points[l[1]]; ruban(id, u.p[0], u.p[1], v.p[0], v.p[1], Math.min(u.r, v.r) * 0.8, z, ep + 4); } for (const u of o.points) disque(id, u.p[0], u.p[1], z, ep + 8, u.r); }
    else if (t === 'platine') { if (o.contour) L.push({ g: 5, id, P: o.contour, z0: z - ep / 2, z1: z + ep / 2 }); else disque(id, o.p[0], o.p[1], z, ep, o.r); }
    else if (t === 'socle') L.push({ g: 3, id, x0: o.boite[0] - 25, y0: o.boite[1], x1: o.boite[2] + 25, y1: o.boite[3], z0: o.z0 - 25, z1: o.z1 + 25 });
    else if (t === 'timbre') barre(id, o.p[0], o.p[1], 0, o.p[0], o.p[1] - o.r * 1.1, 0, o.r);
    else if (t === 'chaine') barre(id, o.p[0], o.y0, o.p[1], o.p[0], o.y1, o.p[1], o.maille * 0.6);
    else if (t === 'poids') barre(id, o.p[0], o.y - o.r * 0.4, o.p[1], o.p[0], o.y - o.h - o.r * 0.6, o.p[1], o.r);
    else if (t === 'anneau') disque(id, o.p[0], o.p[1], z, ep, o.r, o.r2);
  }
  if (ecarte) for (const o of L) {
    const h = (y) => y + (y - 380) * ecarte.haut;
    if (o.g === 1) { o.y0 = h(o.y0); o.y1 = h(o.y1); continue; } if (o.debout) { o.ay = h(o.ay); o.by = h(o.by); continue; }
    const d = ecarte.d(o.k || o.id); if (!d) continue; if (o.g === 2) { o.az += d[0]; o.bz += d[1]; } else { o.z0 += d[0]; o.z1 += d[1]; }
  }
  const grille = new Map();
  for (const o of L) { const b = boiteDe(o); for (let i = Math.floor((b[0] - PLAFOND) / CASE); i <= Math.floor((b[3] + PLAFOND) / CASE); i++) for (let j = Math.floor((b[1] - PLAFOND) / CASE); j <= Math.floor((b[4] + PLAFOND) / CASE); j++) for (let k = Math.floor((b[2] - PLAFOND) / CASE); k <= Math.floor((b[5] + PLAFOND) / CASE); k++) { const c = i + ',' + j + ',' + k; let l = grille.get(c); if (!l) grille.set(c, (l = [])); l.push(o); } }
  return { liste: L, grille, id: null };
};
/* distance (mm) à la matière la plus proche, bornée à 220 ; S.id = la pièce en question */
Y.distance = (S, x, y, z) => { const l = S.grille.get(Math.floor(x / CASE) + ',' + Math.floor(y / CASE) + ',' + Math.floor(z / CASE)); let d = PLAFOND, id = null; if (l) for (let i = 0; i < l.length; i++) { const e = distSolide(l[i], x, y, z); if (e < d) { d = e; id = l[i].id; } } S.id = id; return d; };

/* écarte une suite de points de tout ce qui est à moins de `marge`, en la gardant lisse (les bouts ne bougent pas) */
Y.ecarter = (S, P, marge, tours, lissage) => {
  const n = P.length, g = [0, 0, 0];
  const pousser = (p) => { const d = Y.distance(S, p[0], p[1], p[2]); if (d >= marge) return false; const h = 0.7;
    g[0] = Y.distance(S, p[0] + h, p[1], p[2]) - Y.distance(S, p[0] - h, p[1], p[2]); g[1] = Y.distance(S, p[0], p[1] + h, p[2]) - Y.distance(S, p[0], p[1] - h, p[2]); g[2] = Y.distance(S, p[0], p[1], p[2] + h) - Y.distance(S, p[0], p[1], p[2] - h);
    let l = Math.hypot(g[0], g[1], g[2]); if (l < 1e-6) { g[0] = 0; g[1] = 0; g[2] = 1; l = 1; } const k = Math.min(marge - d, 12) / l; p[0] += g[0] * k; p[1] += g[1] * k; p[2] += g[2] * k; return true; };
  for (let t = 0; t < tours; t++) {
    for (let i = 1; i < n - 1; i++) pousser(P[i]);
    const f = (lissage === undefined ? 0.4 : lissage) * (1 - 0.7 * t / tours);
    for (let i = 1; i < n - 1; i++) for (let k = 0; k < 3; k++) P[i][k] += ((P[i - 1][k] + P[i + 1][k]) / 2 - P[i][k]) * f;
  }
  for (let t = 0; t < 30; t++) { let q = false; for (let i = 1; i < n - 1; i++) q = pousser(P[i]) || q; if (!q) break; }
  return P;
};
/* courbe de Catmull-Rom à travers des points datés {t, v:[…]} */
const spline = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c.t - b.t, u = borne((t - b.t) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  return b.v.map((_, k) => { const m1 = (c.v[k] - a.v[k]) / ((c.t - a.t) || 1) * h, m2 = (d.v[k] - b.v[k]) / ((d.t - b.t) || 1) * h; return (2 * u3 - 3 * u2 + 1) * b.v[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c.v[k] + (u3 - u2) * m2; }); };
/* un trajet : images clés → échantillons écartés de la matière */
Y.trajet = (S, cles, pas, marge) => {
  const fin = cles[cles.length - 1].t, n = Math.ceil(fin / pas) + 1, E = [], V = [], R = [];
  const oe = cles.map((c) => ({ t: c.t, v: c.oeil })), vi = cles.map((c) => ({ t: c.t, v: c.vise })), re = cles.map((c) => ({ t: c.t, v: [c.fov, c.ouverture, c.e, c.chaud, c.interieur, c.eclat, c.suit] }));
  for (let i = 0; i < n; i++) { const t = Math.min(fin, i * pas); E.push(spline(oe, t)); V.push(spline(vi, t));
    let j = 0; while (j < re.length - 2 && t > re[j + 1].t) j++; const u = lisse(re[j].t, re[j + 1].t, t); R.push(re[j].v.map((v, k) => mel(v, re[j + 1].v[k], u))); }
  /* la marge grandit avec la distance visée : de très près on peut frôler, de loin on se tient au large */
  Y.ecarter(S, E, marge, 60, 0.45);
  return { E, V, R, pas, duree: (n - 1) * pas };
};
/* la lampe accompagne la caméra : le studio se porte du côté d'où l'on regarde, le contre-jour bleu s'efface */
Y.lampe = (cam, s) => { const dx = cam.oeil[0] - cam.vise[0], dz = cam.oeil[2] - cam.vise[2], d = Math.hypot(dx, cam.oeil[1] - cam.vise[1], dz) || 1, st = cam.studio; st.c[0] += s * st.e * 0.45 * dx / d; st.c[2] += s * st.e * 1.3 * dz / d; st.froid = 1 - 0.7 * s; };
Y.lireTrajet = (T, t, cam) => {
  const x = borne(t / T.pas, 0, T.E.length - 1), i = Math.min(T.E.length - 2, Math.floor(x)), f = x - i;
  for (let k = 0; k < 3; k++) { cam.oeil[k] = mel(T.E[i][k], T.E[i + 1][k], f); cam.vise[k] = mel(T.V[i][k], T.V[i + 1][k], f); }
  const r = T.R[i], s = T.R[i + 1], d = Math.hypot(cam.oeil[0] - cam.vise[0], cam.oeil[1] - cam.vise[1], cam.oeil[2] - cam.vise[2]);
  cam.fov = mel(r[0], s[0], f); cam.ouverture = mel(r[1], s[1], f); cam.net = d; cam.studio = cam.studio || { c: [0, 0, 0], e: 300 };
  const e = mel(r[2], s[2], f); cam.studio.e = e; const k = lisse(900, 1700, e); cam.studio.c[0] = mel(cam.vise[0], 0, k); cam.studio.c[1] = mel(cam.vise[1], -240, k); cam.studio.c[2] = mel(cam.vise[2], -90, k);
  cam.studio.chaud = mel(r[3], s[3], f); Y.lampe(cam, mel(r[6], s[6], f)); cam.interieur = mel(r[4], s[4], f); cam.echelle = mel(1500, 560, lisse(900, 1700, e)); cam.eclat = mel(r[5], s[5], f);
  return cam;
};

/* ================= l'ouverture : la roue d'échappement, puis dix roues, puis cent, puis l'horloge ================= */
const cle = (t, oeil, vise, fov, ouverture, e, chaud, interieur, eclat, suit) => ({ t, oeil, vise, fov, ouverture, e, chaud, interieur, eclat, suit: suit || 0 });
/* la vue entière : le bâti (bornes lues dans la scène posée) tient dans l'écran, au-dessus des boutons, à tout format */
Y.bornes = [-1422, -1332, 1422, 760];
const bas = () => (typeof RO.hp === 'number' && RO.hp < 480);
Y.entiere = (aspect, fov) => { const t = 2 * Math.tan((fov || 0.42) / 2), B = Y.bornes; return Math.max((B[3] - B[1]) / t / (bas() ? 0.83 : 0.9), (B[2] - B[0]) / t / aspect / 0.95) + 120; };
Y.centre = () => { const B = Y.bornes; return [(B[0] + B[2]) / 2, (B[1] + B[3]) / 2 - (B[3] - B[1]) * (bas() ? 0.078 : 0.028), -60]; };
const CENTRE = [0, -290, -60]; /* le point autour duquel la vue éclatée tourne */
Y.clesOuverture = (aspect, meca) => {
  const d = Y.entiere(aspect, 0.42), p = meca && meca.pieces.find((q) => q.id === 'roue-echap'), a = p && meca.arbres.find((q) => q.id === p.arbre);
  const X = a ? a.p[0] : 0, H = a ? a.p[1] + 530 : 0, P = a ? p.z + 148 : 0; /* les premiers cadrages suivent la roue d'échappement */
  return [
    cle(0, [X - 52, H - 492, P - 70], [X + 4, H - 452, P - 148], 0.72, 0.85, 800, 0.4, 0.9, 2.4),
    cle(5, [X - 70, H - 508, P - 62], [X + 2, H - 456, P - 148], 0.72, 0.85, 800, 0.4, 0.9, 2.3),
    cle(10, [X - 168, H - 580, P], [X + 6, H - 446, P - 120], 0.68, 0.8, 800, 0.45, 0.9, 2.0),
    /* de dix à cent : au cœur du flanc gauche, là où les roues sont serrées, la lampe avec nous */
    cle(11.4, [-300, -672, 160], [-350, -350, -60], 0.72, 0.75, 800, 0.45, 0.9, 1.9, 0.8),
    cle(12.8, [-440, -660, 275], [-520, -320, -40], 0.7, 0.75, 800, 0.45, 0.85, 1.6, 1),
    cle(15.2, [-690, -635, 345], [-562, -300, 0], 0.7, 0.72, 820, 0.45, 0.85, 1.55, 1),
    cle(17.8, [-760, -520, 610], [-500, -270, -10], 0.66, 0.66, 880, 0.42, 0.7, 1.45, 1),
    cle(20.8, [-920, -500, 940], [-250, -300, -40], 0.6, 0.55, 1000, 0.3, 0.5, 1.2, 0.6),
    cle(25, [-820, -250, 2900], [-60, -250, -60], 0.48, 0.3, 1500, 0.1, 0.15, 1.02),
    cle(29, [-120, Y.centre()[1] + 54, d], Y.centre(), 0.42, 0, 1700, 0, 0, 1)];
};

/* ================= « suivre la force » : un grain de poussière, du poids à l'aiguille ================= */
Y.etapes = (meca, m, cible) => {
  const A = new Map(meca.arbres.map((a) => [a.id, a])), P = new Map(meca.pieces.map((p) => [p.id, p])), suite = m.chaine(cible || 'aig-minutes'), E = [];
  if (!suite.length) return E;
  const poids = m.poids().find((w) => w.id === suite[0]);
  if (poids) { const w = poids; E.push({ p: [w.x, w.y - 60, w.z], d: 330, mot: 'le poids' }); E.push({ p: [w.x, (w.y - 430) / 2, w.z], d: 190, mot: 'la chaîne' }); E.push({ p: [w.x, -430, w.z], d: 190 });
    const a = A.get(P.get(w.id).arbre); E.push({ p: [(w.x + a.p[0]) / 2, (-430 + a.p[1]) / 2, 34], d: 210 }); E.push({ p: [a.p[0], a.p[1], P.get(w.id).z], d: 260, mot: 'le tambour' }); }
  const engrene = (x, y) => meca.liaisons.some((l) => l.type === 'engrene' && ((l.a === x && l.b === y) || (l.a === y && l.b === x)));
  for (let i = 0; i + 1 < suite.length; i++) {
    const a = P.get(suite[i]), b = P.get(suite[i + 1]); if (!a || !b) continue; const u = A.get(a.arbre), v = A.get(b.arbre);
    if (engrene(a.id, b.id)) { const dx = v.p[0] - u.p[0], dy = v.p[1] - u.p[1], l = Math.hypot(dx, dy) || 1, r = a.module * a.dents / 2; E.push({ p: [u.p[0] + dx / l * r, u.p[1] + dy / l * r, a.z], d: borne(a.module * 30, 95, 190), a: a.id }); }
    else if (a.arbre === b.arbre && Math.abs(a.z - b.z) > 10 && b.type !== 'aiguille') E.push({ p: [u.p[0], u.p[1], (a.z + b.z) / 2], d: 150, axe: true });
  }
  const prems = E.filter((q) => q.a); if (prems.length > 4) { prems[0].mot = 'la grande roue'; prems[2].mot = 'de dent en dent'; prems[prems.length - 1].mot = 'l’arbre des minutes'; }
  const h = P.get(suite[suite.length - 1]); if (h && h.type === 'aiguille') { const a = A.get(h.arbre), l = (h.forme.longueur || h.forme.L || 200), g = m.angle(h.id);
    const c = (meca.cadrans || []).find((q) => q.arbre === h.arbre && q.id === 'cadran');
    if (c) { const q = c.p || a.p; while (E.length > 3 && Math.hypot(E[E.length - 1].p[0] - q[0], E[E.length - 1].p[1] - q[1]) < c.r + 12 && E[E.length - 1].p[2] < c.z) E.pop();
      E.push({ p: [q[0] - 300, q[1] - 90, 20], d: 450, oeil: [q[0] - 520, q[1] - 110, 360], mot: 'jusqu’au cadran' }); }
    E.push({ p: [a.p[0], a.p[1], h.z], d: 520 }); E.push({ p: [a.p[0] - 0.62 * l * Math.sin(g), a.p[1] + 0.62 * l * Math.cos(g), h.z], d: 480, mot: 'l’aiguille' }); E.push({ p: [0, -30, 60], d: 1750, mot: 'les minutes' }); }
  return E;
};
/* pour chaque étape, l'œil : la direction la plus dégagée, la plus proche de la précédente */
Y.viser = (S, E) => {
  let avant = [-0.35, 0.2, 0.92];
  for (const q of E) {
    let best = null, bs = -1e9;
    if (q.oeil) { const v = [q.oeil[0] - q.p[0], q.oeil[1] - q.p[1], q.oeil[2] - q.p[2]], l = Math.hypot(...v); avant = v.map((x) => x / l); continue; }
    if (q.d > 900) { q.oeil = [q.p[0] - 80, q.p[1] + 40, q.p[2] + q.d]; continue; }
    for (let az = -2.9; az <= 2.91; az += 0.29) for (let el = -0.45; el <= 0.71; el += 0.23) for (const k of [0.75, 1, 1.45]) {
      const u = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], d = q.d * k, x = q.p[0] + u[0] * d, y = q.p[1] + u[1] * d, z = q.p[2] + u[2] * d;
      const cl = Y.distance(S, x, y, z); if (cl < 14) continue;
      /* la vue : rien entre l'œil et la pièce (un cadran devant compte comme un mur) */
      let cache = 0; for (let e = 8; e < d - Math.min(70, d * 0.4); e += 7) if (Y.distance(S, x - u[0] * e, y - u[1] * e, z - u[2] * e) < 0.5) cache++;
      const s = -Math.min(cache, 6) * 0.7 + Math.min(cl, 70) / 70 - Math.acos(borne(u[0] * avant[0] + u[1] * avant[1] + u[2] * avant[2], -1, 1)) * 1.5 - Math.abs(k - 1) * 0.6 + u[2] * 0.3 - Math.abs(el - 0.15) * 0.3;
      if (s > bs) { bs = s; best = { u, o: [x, y, z] }; }
    }
    if (!best) best = { u: avant, o: [q.p[0] + avant[0] * q.d, q.p[1] + avant[1] * q.d, q.p[2] + q.d] };
    q.oeil = best.o; avant = best.u;
  }
  return E;
};
Y.trajetForce = (S, meca, m, cible) => {
  const E = Y.viser(S, Y.etapes(meca, m, cible)); if (E.length < 2) return null;
  let t = 0; const cles = E.map((q, i) => { if (i) { const p = E[i - 1]; t += 1.5 + Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1], q.p[2] - p.p[2]) / 190 + Math.hypot(q.oeil[0] - p.oeil[0], q.oeil[1] - p.oeil[1], q.oeil[2] - p.oeil[2]) / 450 + (q.d > 900 ? 2.5 : 0); }
    const loin = q.d > 900; return cle(t, q.oeil, q.p, loin ? 0.5 : 0.74, loin ? 0.1 : 0.85, loin ? 1600 : 850, loin ? 0.1 : 0.45, loin ? 0.1 : 0.9, loin ? 1 : q.d > 250 ? 1.7 : 1.8, loin ? 0 : 0.85); });
  cles.unshift(Object.assign({}, cles[0], { t: -0.001 })); cles[0].t = 0; for (let i = 1; i < cles.length; i++) cles[i].t += 1.6;
  const T = Y.trajet(S, cles, 0.1, 15);
  T.etapes = E.map((q, i) => ({ t: cles[i + 1].t, mot: q.mot }));
  return T;
};

/* ================= ce que dit une pièce ================= */
const ROLES = [[/^aig-heures/, 'les heures'], [/^aig-minutes/, 'les minutes'], [/^aig-secondes/, 'les secondes'], [/^aig-vrai/, 'l’heure du soleil'], [/^aig-semaine|^cadran-semaine|semaine/, 'le jour de la semaine'], [/^aig-quantieme|^cadran-quantieme|quantieme/, 'la date'], [/bissextile/, 'les années bissextiles'], [/^aig-siecle|^cadran-siecle|siecle|seculaire|q400|came-400|gregorien/, 'les siècles, et le 29 février'],
  [/equation|secteur-eq/, 'l’écart entre le soleil et la montre'], [/age/, 'l’âge de la lune'], [/zod-soleil/, 'le soleil dans le zodiaque'], [/zod-lune|lune-zodiaque/, 'la lune dans le zodiaque'], [/noeuds|dragon/, 'le dragon des éclipses, 18,6 ans'], [/apogee|apside/, 'la lune au plus loin, 8,85 ans'], [/zodiaque|an-z/, 'le zodiaque'],
  [/volet|lever|coucher|ensoleillement/, 'le lever et le coucher du soleil'], [/^cadran-lune|disque-lune|lunaison/, 'la lune'], [/disque-mois|^cadran-mois|mensuel|came-48|programme/, 'les mois'], [/^cadran-secondes/, 'les secondes'], [/^cadran-soleil/, 'le jour et la nuit'], [/^cadran-zodiaque/, 'le zodiaque'], [/^cadran-equation/, 'soleil et montre'], [/^cadran-age/, 'l’âge de la lune'], [/^cadran$/, 'l’heure'],
  [/roue-echap/, 'l’échappement : une demi-dent à chaque battement'], [/^ancre/, 'l’ancre : elle retient, puis lâche'], [/balancier/, 'le balancier : il donne le temps'], [/barillet-s|tambour-s|rochet-s/, 'le second poids : la sonnerie'], [/barillet/, 'le tambour du poids'], [/rochet|cliquet/, 'le cliquet : pas de retour en arrière'],
  [/sonnerie|chevilles|rouet|volant|compte|marteau|limacon|rateau/, 'la sonnerie'], [/remontoir/, 'le remontage'], [/^force/, 'la force du poids'], [/^marche/, 'vers l’échappement'], [/minuterie/, 'douze tours de minutes pour un tour d’heures'], [/h24/, 'un tour par jour'], [/annee/, 'un tour par an'],
  [/precession/, 'la précession des équinoxes, près de 26 000 ans'], [/mercure/, 'Mercure'], [/venus/, 'Vénus'], [/terre/, 'la Terre'], [/mars/, 'Mars'], [/jupiter/, 'Jupiter'], [/saturne/, 'Saturne'], [/soleil/, 'le Soleil'], [/montee|report|conique/, 'vers les planètes'],
  [/^or-/, 'le nombre d’or, 19 ans'], [/solaire/, 'le cycle solaire, 28 ans'], [/indiction/, 'l’indiction, 15 ans'], [/meton/, 'le cycle de Méton, 19 ans'], [/saros|eclipses/, 'les éclipses, 18 ans'], [/maree/, 'la marée'], [/entree|temps-vrai|diff|cage|satellite/, 'le différentiel de l’heure vraie'],
  [/colonne|arc|socle|pont|platine/, 'le bâti'], [/poids/, 'le poids : toute la force vient de lui'], [/chaine/, 'la chaîne du poids'], [/timbre/, 'un timbre de bronze']];
const nombre = (x, u) => { const v = x >= 20 ? Math.round(x) : Math.round(x * 10) / 10; return String(v).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ' + u + (v >= 2 ? 's' : ''); };
Y.periode = (s) => (s < 90 ? nombre(s, 'seconde') : s < 5400 ? nombre(s / 60, 'minute') : s < 172800 ? nombre(s / 3600, 'heure') : s < 63000000 ? nombre(s / 86400, 'jour') : String(Math.round(s / 31556952 * 10) / 10).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ans');
Y.dire = (id) => {
  if (!id) return null; const r = ROLES.find((q) => q[0].test(id)); const p = Y.meca && Y.m.mecanisme.pieces.find((q) => q.id === id);
  let plus = '';
  if (p && p.dents) { plus = p.dents + ' dents'; const v = Math.abs(Y.m.vitesseDe(id) / (Y.m.vitesse || 1)); if (v > 1e-11 && !/^ancre|balancier/.test(id)) plus += ' · un tour en ' + Y.periode(TAU / v); }
  if (!r && !p) return null;
  return { id, mot: r ? r[1] : 'un rouage', plus, roue: !!(p && /^(roue|pignon)$/.test(p.type)), balancier: !!(p && p.type === 'balancier') };
};

/* ================= la grande horloge en marche ================= */
/* rien ne scintille : au-delà d'un tiers de dent par image, une roue montre une allure bornée (égale en dents pour deux roues qui s'engrènent) */
const vus = new Map(); let image = 0, dernierDt = 1 / 60;
const proxy = Y.proxy = {
  angle: (id) => { const m = Y.m; let q = vus.get(id); if (!q) { const p = m.mecanisme.pieces.find((x) => x.id === id); q = { f: -1, vrai: m.angle(id), montre: m.angle(id), lim: p && p.dents ? 0.31 * TAU / p.dents : 0.22 }; vus.set(id, q); }
    if (q.f === image) return q.montre; const vrai = m.angle(id), sauts = q.f < image - 1; q.f = image; const d = ecartAngle(vrai - q.vrai); q.vrai = vrai;
    if (sauts || Math.abs(m.vitesse) <= 1.5) return (q.montre = vrai);
    const pas = m.vitesseDe(id) * dernierDt;
    if (Math.abs(pas) > q.lim) return (q.montre += Math.sign(pas) * q.lim);
    const e = ecartAngle(vrai - q.montre); void d; /* sinon on rejoint la vraie place sans jamais dépasser l'allure bornée */
    return (q.montre = Math.abs(e) <= q.lim ? vrai : q.montre + Math.sign(e) * q.lim); },
  poids: () => Y.m.poids()
};
Y.poser = () => { const me = Y.m.mecanisme; vus.clear(); const sc = RO.metal.poser(me, proxy); RO.eclate && RO.eclate.preparer(sc, me); Y.S = Y.solides(me); Y.solEc = 0; Y.pose = sc; const o = sc.boite, c = me.boite || { x0: -1400, y0: -1240, x1: 1400, y1: 760 }; if (o) Y.bornes = [Math.max(o[0], -1600), Math.max(o[1], -1500), Math.min(o[3], 1600), Math.max(Math.min(o[4], 900), c.y1)]; };
/* en vue éclatée les pièces ont bougé : les solides les suivent (pour les toucher et ne pas les traverser) */
Y.resolider = () => {
  const v = Y.eclate, sc = Y.pose, ec = RO.eclate ? RO.eclate.ECART : 100; Y.solEc = v; const D = new Map();
  if (v > 0.001 && sc) for (const e of sc.liste) D.set(e.id, e.arbre ? [-(e.e1 || 0) * v * ec, -(e.e0 || 0) * v * ec] : [-(e.etage || 0) * v * ec, -(e.etage || 0) * v * ec]);
  Y.D = D; Y.S = Y.solides(Y.m.mecanisme, v > 0.001 ? { d: (id) => D.get(id), haut: 1.15 * v } : null);
};
Y.charger = (date) => {
  if (!Y.m) { Y.meca = RO.horloge.grande(); Y.m = RO.moteur.creer(Y.meca); Y.m.regler(date || new Date()); Y.m.surEvenement = (nom, a, b) => RO.dire('horloge', { nom, a, b }); }
  Y.poser(); Y.recadrer(true);
};
/* la caméra libre : un point visé, deux angles, une distance */
const libre = Y.libre = { T: CENTRE.slice(), az: -0.022, el: 0.012, d: 5000, fov: 0.42 }, but = Y.but = { T: CENTRE.slice(), az: -0.022, el: 0.012, d: 5000 };
Y.d0 = () => Y.entiere(RO.lp / RO.hp || 1.6, libre.fov);
Y.recadrer = (net) => { but.T = Y.centre(); but.az = -0.022; but.el = 0.012; but.d = Y.d0(); if (net) { libre.T = Y.centre(); libre.az = but.az; libre.el = but.el; libre.d = but.d; } };
const cam = Y.cam = { oeil: [0, 0, 1000], vise: [0, 0, 0], fov: 0.42, studio: { c: [0, 0, 0], e: 1700 }, eclat: 1 };
const lib = { d: 0 };
const camLibre = () => {
  const k = Math.cos(libre.el), u = [Math.sin(libre.az) * k, Math.sin(libre.el), Math.cos(libre.az) * k];
  let d = libre.d;
  if (Math.abs(Y.eclate - (Y.solEc || 0)) < 0.02) for (let i = 0; i < 60; i++) { const marge = Math.max(9, d * 0.028); if (Y.distance(Y.S, libre.T[0] + u[0] * d, libre.T[1] + u[1] * d, libre.T[2] + u[2] * d) >= marge || d > 1500) break; d = d * 1.05 + 2; }
  lib.d = lib.d > d && lib.d < d * 1.6 ? Math.max(d, lib.d * 0.9) : d; d = lib.d;
  for (let i = 0; i < 3; i++) { cam.vise[i] = libre.T[i]; cam.oeil[i] = libre.T[i] + u[i] * d; }
  const pres = 1 - lisse(350, 2600, d);
  cam.fov = libre.fov + 0.16 * pres; cam.net = d; cam.ouverture = 0.82 * (1 - lisse(250, 1500, d)); cam.interieur = 0.9 * (1 - lisse(500, 1800, d)) * (1 - Y.eclate);
  const e = borne(d * 0.9, 800, 1700); cam.studio.e = e; const j = lisse(900, 1700, e); cam.studio.c[0] = mel(cam.vise[0], 0, j); cam.studio.c[1] = mel(cam.vise[1], -240, j); cam.studio.c[2] = mel(cam.vise[2], -90, j);
  cam.studio.froid = 1 - 0.85 * Y.eclate; cam.studio.chaud = 0.4 * (1 - lisse(600, 1800, d)); cam.echelle = mel(1500, 560, lisse(900, 1700, e)); cam.eclat = mel(1.8, 1, lisse(250, 2200, d));
  return cam;
};
/* reprendre la main là où un trajet nous a laissés */
const reprendre = () => { const v = [cam.oeil[0] - cam.vise[0], cam.oeil[1] - cam.vise[1], cam.oeil[2] - cam.vise[2]], d = Math.hypot(...v) || 1; libre.T = cam.vise.slice(); libre.d = d; lib.d = d; libre.az = Math.atan2(v[0], v[2]); libre.el = Math.asin(borne(v[1] / d, -1, 1)); but.T = libre.T.slice(); but.az = libre.az; but.el = libre.el; but.d = d; Y.mode = 'libre'; };

Y.ouvrir = () => { Y.mode = 'ouverture'; Y.tOuv = 0; Y.allure = 1; Y.presse = false; Y.eclate = Y.eclateVers = 0; Y.ouv = Y.trajet(Y.S, Y.clesOuverture(RO.lp / RO.hp || 1.6, Y.m.mecanisme), 0.1, 17); Y.lireTrajet(Y.ouv, 0, cam); RO.dire('mode', Y.mode); };
Y.presser = () => { if (Y.mode === 'ouverture') Y.presse = true; };
Y.suivre = (cible) => {
  if (Y.mode === 'force') { reprendre(); Y.recadrer(); RO.dire('mode', Y.mode); return false; }
  Y.eclate = Y.eclateVers = 0; const T = Y.trajetForce(Y.S, Y.m.mecanisme, Y.m, cible); if (!T) return false;
  Y.force = T; Y.tForce = 0; Y.pause = false; Y.mode = 'force'; Y.noir = 1; Y.choisi = null; RO.dire('choix', null); RO.dire('mode', Y.mode); return true;
};
let azAvant = 0, elAvant = 0;
Y.eclater = (v) => {
  if (Y.mode !== 'libre') { if (Y.mode === 'ouverture') return; reprendre(); RO.dire('mode', Y.mode); }
  v = borne(v, 0, 1); if (Y.eclateVers < 0.01 && v > 0.01) { azAvant = but.az; elAvant = but.el; }
  Y.eclateVers = v; but.az = mel(azAvant, -0.98, v); but.el = mel(elAvant, 0.24, v);
  const q = Y.cadre(v, but.az, but.el), u = lisse(0, 0.25, v), c = Y.centre(); but.d = mel(Y.d0(), q.d, u); but.T = [mel(c[0], q.T[0], u), mel(c[1], q.T[1], u), mel(c[2], q.T[2], u)];
};
/* la distance et le point visé qui tiennent toute l'horloge, éclatée à v, vue sous (az, el) */
Y.cadre = (v, az, el) => {
  const P = [], ec = RO.eclate ? RO.eclate.ECART : 100, sc = Y.pose;
  if (sc) for (const e of sc.liste) {
    if (e.deb) continue;
    if (e.arbre) { P.push([e.x, e.y, e.arbre.z0 - e.e1 * v * ec], [e.x, e.y, e.arbre.z1 - e.e0 * v * ec]); continue; }
    const dz = -(e.etage || 0) * v * ec;
    if (e.bb) P.push([e.bb[0], e.bb[1], e.z0 + dz], [e.bb[3], e.bb[4], e.z1 + dz], [e.bb[0], e.bb[4], e.z1 + dz], [e.bb[3], e.bb[1], e.z0 + dz]);
    else P.push([e.x - e.r, e.y, e.z + dz], [e.x + e.r, e.y, e.z + dz], [e.x, e.y - e.r, e.z + dz], [e.x, e.y + e.r, e.z + dz]);
  }
  for (const x of [-480, 480]) P.push([x, 652 + 313 * v, -120]); P.push([0, 790 + 450 * v, -120]);
  const ce = Math.cos(el), f = [-Math.sin(az) * ce, -Math.sin(el), -Math.cos(az) * ce], r = [Math.cos(az), 0, -Math.sin(az)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const tv = Math.tan(libre.fov / 2), th = tv * (RO.lp / RO.hp || 1.6), mx = 0.9, my = bas() ? 0.74 : 0.84, haut = bas() ? 0.11 : 0.06, T = Y.centre(); let d = 5000;
  for (let k = 0; k < 8; k++) {
    d = 0; const Q = P.map((p) => { const q = [p[0] - T[0], p[1] - T[1], p[2] - T[2]]; return [q[0] * r[0] + q[1] * r[1] + q[2] * r[2], q[0] * u[0] + q[1] * u[1] + q[2] * u[2], q[0] * f[0] + q[1] * f[1] + q[2] * f[2]]; });
    for (const q of Q) d = Math.max(d, Math.abs(q[0]) / (th * mx) - q[2], Math.abs(q[1]) / (tv * my) - q[2]);
    let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (const q of Q) { const x = q[0] / (d + q[2]), y = q[1] / (d + q[2]); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
    const sx = (a + b) / 2 * d, sy = ((c + e) / 2 - haut * tv) * d; for (let i = 0; i < 3; i++) T[i] += r[i] * sx + u[i] * sy;
  }
  return { T, d };
};
/* s de −1 à 1 : le temps réel au milieu, un an par seconde aux bouts */
Y.vitesse = (s) => { if (!Y.m) return 1; Y.s = s = borne(s, -1, 1); const v = Math.abs(s) < 0.03 ? 1 : Math.sign(s) * Math.pow(10, (Math.abs(s) - 0.03) / 0.97 * 7.5); Y.m.vitesse = v; return v; };
Y.maintenant = () => { Y.s = 0; if (Y.m) { Y.m.vitesse = 1; Y.m.regler(new Date()); vus.clear(); } };
Y.deranger = (action) => {
  const c = Y.choisi, m = Y.m; if (!c) return; const p = m.mecanisme.pieces.find((q) => q.id === c.id); if (!p) return;
  if (action === 'retirer') { m.modifier({ retirer: c.id }); Y.choisi = null; }
  else if (action === 'plus' || action === 'moins') m.modifier({ remplacer: { id: c.id, dents: Math.max(8, p.dents + (action === 'plus' ? 1 : -1) * Math.max(2, Math.round(p.dents * 0.12))) } });
  else { const f = p.forme, L = borne((f.L || f.longueur) * (action === 'allonger' ? 1.12 : 1 / 1.12), 320, 700); m.modifier({ remplacer: { id: c.id, L, forme: { L, longueur: L } } }); }
  Y.modifie = true; Y.poser(); if (Y.choisi) Y.choisi = Y.dire(Y.choisi.id); RO.dire('choix', Y.choisi); RO.dire('derange', m.etat);
};
Y.remettre = () => { Y.m.modifier({ tout: true }); Y.maintenant(); Y.modifie = false; Y.choisi = null; Y.poser(); RO.dire('choix', null); RO.dire('derange', Y.m.etat); };

/* ================= le doigt ================= */
/* le rayon qui part du point d'écran */
Y.rayon = (c, x, y) => { const E = c.oeil, W = c.vise; let f = [W[0] - E[0], W[1] - E[1], W[2] - E[2]]; const n = Math.hypot(...f); f = f.map((v) => v / n); let r = [-f[2], 0, f[0]]; const nr = Math.hypot(...r) || 1; r = r.map((v) => v / nr); const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = Math.tan(c.fov / 2), X = (x / RO.lp * 2 - 1) * t * RO.lp / RO.hp, V = (1 - y / RO.hp * 2) * t; const d = [0, 1, 2].map((i) => f[i] + r[i] * X + u[i] * V), l = Math.hypot(...d); return { E, d: d.map((v) => v / l), f, r, u }; };
/* la première pièce rencontrée par le rayon : les solides, puis les aiguilles */
Y.toucher = (x, y) => {
  const R = Y.rayon(cam, x, y), E = R.E, d = R.d; let t = 0, hit = null;
  const loin = Math.hypot(cam.oeil[0] - cam.vise[0], cam.oeil[1] - cam.vise[1], cam.oeil[2] - cam.vise[2]) + 3000;
  for (let i = 0; i < 600 && t < loin; i++) { const p = [E[0] + d[0] * t, E[1] + d[1] * t, E[2] + d[2] * t]; const s = Y.distance(Y.S, p[0], p[1], p[2]); if (s < 1.6 && Y.S.id) { hit = { id: Y.S.id, p, t }; break; } t += borne(s * 0.9, 1, 200); }
  const A = Y.m.mecanisme.arbres;
  for (const h of Y.m.mecanisme.pieces) { if (h.type !== 'aiguille' || h.forme.genre === 'planete') continue; const a = A.find((q) => q.id === h.arbre); if (!a || Math.abs(d[2]) < 0.05) continue; const hz = h.z + ((Y.solEc && Y.D.get(h.id) || [0])[0]), tz = (hz - E[2]) / d[2]; if (tz < 0 || (hit && tz > hit.t + 40)) continue;
    const px = E[0] + d[0] * tz - a.p[0], py = E[1] + d[1] * tz - a.p[1], g = Y.m.angle(h.id), l = h.forme.longueur || h.forme.L || 60, ux = -Math.sin(g), uy = Math.cos(g), s = borne(px * ux + py * uy, l * 0.1, l);
    if (Math.hypot(px - ux * s, py - uy * s) < Math.max(14, l * 0.08)) { hit = { id: h.id, p: [a.p[0] + ux * s, a.p[1] + uy * s, hz], t: tz }; break; } }
  return hit;
};
const main = { n: 0, x: 0, y: 0, e: 0, t0: 0, x0: 0, y0: 0, bouge: 0, der: 0, dx: 0, dy: 0 };
/* la pièce sous le point, ou la plus proche autour (les doigts sont gros) */
Y.pres = (x, y) => { let h = Y.toucher(x, y); for (let r = 1; !h && r <= 3; r++) for (let k = 0; !h && k < 8; k++) h = Y.toucher(x + Math.cos(k * TAU / 8 + r) * r * RO.hp * 0.04, y + Math.sin(k * TAU / 8 + r) * r * RO.hp * 0.04); return h; };
const toucherSimple = (x, y) => {
  const h = Y.toucher(x, y), c = h && Y.dire(h.id);
  Y.choisi = c || null; RO.dire('choix', Y.choisi);
};
const allerVoir = (x, y) => {
  const h = Y.pres(x, y); if (!h) { Y.recadrer(); if (Y.eclateVers) Y.eclater(0); RO.dire('curseurs'); return; }
  const p = Y.m.mecanisme.pieces.find((q) => q.id === h.id), a = p && Y.m.mecanisme.arbres.find((q) => q.id === p.arbre);
  let T = h.p.slice(), d = 320;
  if (p && a && !a.axe && p.dents) { T = [mel(h.p[0], a.p[0], 0.5), mel(h.p[1], a.p[1], 0.5), h.p[2]]; d = borne(p.module * (p.dents / 2 + 2) * 3.4, 150, 1100); }
  const c = (Y.m.mecanisme.cadrans || []).find((q) => q.id === h.id); if (c) { const u = Y.m.mecanisme.arbres.find((q) => q.id === c.arbre), v = c.p || u.p; T = [v[0], v[1], h.p[2]]; d = c.r * 4.4; }
  but.T = T; but.d = Math.min(d, but.d * 0.8 + 60); but.el = borne(but.el, -0.35, 0.45); but.az = borne(but.az, -0.6, 0.6); if (Math.abs(but.az) < 0.12) but.az = -0.28;
};
Y.doigt = (type, x, y, id) => {
  const D = [...RO.doigts.values()];
  if (Y.mode === 'ouverture') { if (type === 'pose') Y.presser(); main.n = 9; return; }
  if (Y.mode === 'force') { if (type === 'pose') { main.x0 = x; main.y0 = y; main.n = 1; main.bouge = 0; } else if (type === 'glisse') main.bouge += Math.hypot(x - main.x0, y - main.y0) * 0.1; else if (type === 'leve' && main.n === 1 && main.bouge < 10) Y.pause = !Y.pause; return; }
  if (type === 'pose') { if (D.length === 1) { main.n = 1; main.x0 = main.x = x; main.y0 = main.y = y; main.t0 = performance.now(); main.bouge = 0; main.dx = main.dy = 0; } else { main.n = 2; main.e = 0; } return; }
  if (type === 'glisse') {
    if (D.length === 1 && main.n === 1) { const dx = x - main.x, dy = y - main.y; main.x = x; main.y = y; main.bouge += Math.hypot(dx, dy); if (main.bouge < 6) return; but.az -= dx * 0.0052; but.el = borne(but.el + dy * 0.004, -1.15, 1.2); libre.az = but.az; libre.el = but.el; return; }
    if (D.length === 2) {
      const e = Math.hypot(D[0].x - D[1].x, D[0].y - D[1].y), mx = (D[0].x + D[1].x) / 2, my = (D[0].y + D[1].y) / 2;
      if (main.e) {
        let k = main.e / Math.max(20, e); const large = e > RO.lp * 0.68;
        /* écarter les doigts au-delà du cadre éclate ; les resserrer referme d'abord */
        if ((large && k < 1) || (Y.eclateVers > 0.01 && k > 1)) { Y.eclater(Y.eclateVers + (e - main.e) / (RO.lp * 0.22)); RO.dire('curseurs'); }
        else {
          const h = main.h, avant = but.d; but.d = borne(but.d * k, h ? 55 : Math.min(450, but.d), Y.d0() * 1.5); /* dans le vide, on ne va pas se perdre */ k = but.d / avant;
          if (h) for (let i = 0; i < 3; i++) but.T[i] = h[i] + (but.T[i] - h[i]) * k;
          const R = Y.rayon(cam, mx, my), s = 2 * but.d * Math.tan(cam.fov / 2) / RO.hp;
          for (let i = 0; i < 3; i++) but.T[i] += (-R.r[i] * (mx - main.x) + R.u[i] * (my - main.y)) * s;
          for (let i = 0; i < 3; i++) libre.T[i] = but.T[i]; libre.d = but.d;
        }
      } else { const h = Y.pres(mx, my); main.h = h ? h.p : null; }
      main.e = e; main.x = mx; main.y = my;
    }
    return;
  }
  if (type === 'leve') {
    if (D.length) { main.n = 9; main.e = 0; return; }
    if (main.n === 1 && main.bouge < 9 && performance.now() - main.t0 < 450) { const t = performance.now(); if (t - main.der < 380) { main.der = 0; Y.choisi = null; RO.dire('choix', null); allerVoir(x, y); } else { main.der = t; toucherSimple(x, y); } }
    main.n = 0;
  }
};

/* ================= la vue ================= */
RO.vues = RO.vues || {}; RO.vue = RO.vue || 'horloge'; /* la première montrée, quel que soit l'ordre des fichiers */
const V = RO.vues.horloge = {
  entrer: () => { if (!Y.m && typeof window !== 'undefined' && window.RO_CAPTURE) return; if (!Y.m) { Y.charger(); Y.ouvrir(); } else { if (Math.abs(Y.s) < 0.03) Y.m.regler(new Date()); Y.poser(); RO.dire('mode', Y.mode); } },
  pas: (dt) => {
    if (!Y.m) return; dernierDt = dt; image++;
    Y.m.pas(dt);
    Y.noir = Math.max(0, Y.noir - dt * 1.4);
    if (Y.mode === 'ouverture') { Y.allure += ((Y.presse ? 9 : 1) - Y.allure) * Math.min(1, dt * 1.8); Y.tOuv += dt * Y.allure; if (Y.tOuv >= Y.ouv.duree) { Y.lireTrajet(Y.ouv, Y.ouv.duree, cam); reprendre(); Y.recadrer(); libre.fov = 0.42; RO.dire('mode', Y.mode); } }
    else if (Y.mode === 'force') { if (!Y.pause) Y.tForce += dt * lisse(0, 1.5, Y.tForce + 0.3); if (Y.tForce >= Y.force.duree + 2.5) { Y.lireTrajet(Y.force, Y.force.duree, cam); reprendre(); Y.recadrer(); RO.dire('mode', Y.mode); } }
    else {
      const k = 1 - Math.exp(-dt * 6);
      for (let i = 0; i < 3; i++) libre.T[i] += (but.T[i] - libre.T[i]) * k;
      libre.az += (but.az - libre.az) * k; libre.el += (but.el - libre.el) * k; libre.d *= Math.pow(but.d / libre.d, k);
      Y.eclate += (Y.eclateVers - Y.eclate) * Math.min(1, dt * 3); if (Math.abs(Y.eclate - Y.eclateVers) < 0.002) Y.eclate = Y.eclateVers;
      if (Y.eclate === Y.eclateVers && Y.eclate !== Y.solEc && Y.S) Y.resolider();
    }
  },
  /* prépare la caméra du moment (sans rien dessiner) */
  camera: () => { if (Y.mode === 'ouverture') Y.lireTrajet(Y.ouv, Y.tOuv, cam); else if (Y.mode === 'force') Y.lireTrajet(Y.force, Y.tForce, cam); else camLibre(); return cam; },
  rendre: (o) => {
    if (!Y.m) return; if (!o || !o.fige) V.camera(); const v = Y.eclate;
    const lumiere = Y.mode === 'ouverture' ? Math.max(0.015, lisse(0.3, 3.2, Y.tOuv)) : 1;
    RO.eclate && RO.eclate.avant(v, Y.m);
    RO.metal.rendre(cam, { eclate: v, ecart: RO.eclate ? RO.eclate.ECART : 100, eclat: (cam.eclat || 1) * lumiere * (1 - 0.97 * Y.noir), flou: o && o.flou !== undefined ? o.flou : 1, capture: o && o.capture });
    RO.eclate && RO.eclate.axes(cam, v);
  },
  doigt: (t, x, y, id) => Y.doigt(t, x, y, id),
  /* on s'en va : un seul objet lourd en mémoire (les solides et les trajets se rebâtissent au retour) */
  sortir: () => { if (Y.mode !== 'libre') { Y.mode = 'libre'; Y.recadrer(true); } Y.eclate = Y.eclateVers = 0; Y.choisi = null; Y.noir = 0; Y.S = Y.ouv = Y.force = null; vus.clear(); RO.eclate && RO.eclate.preparer(null); }
};
}
