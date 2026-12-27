/* Le Temps des rouages — les machines à calculer : la machine à roues du XVIIe siècle (six chiffres, retenue à sautoirs)
   et le calculateur grec (roues à dents triangulaires). 1. Le calcul (pur : essai-petits.mjs). 2. Les scènes et les vues.
   La petite scène (RO.petits) est dans ro-tourbillon.js ; elle n'est appelée qu'en marche. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
RO.objets = RO.objets || [];
{
const PI = Math.PI, T = 2 * PI, D2R = PI / 180;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), modu = (x, n) => ((x % n) + n) % n;
const CALC = RO.calcul = {}, GREC = RO.grec = {};

/* ================= 1a. la machine à roues ================= */
/* p[k] = position continue de la roue k (en chiffres, ne recule jamais) ; sautoir[k] : levée 0..1, levé par les chevilles de 4 à 9, TOMBE au passage de 9 à 0 */
const Pa = CALC.calcul = {};
Pa.creer = () => ({ p: [0, 0, 0, 0, 0, 0], reste: [0, 0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0, 0], v: [0, 0, 0, 0, 0, 0], tombe: [null, null, null, null, null, null], chutes: [] });
Pa.levee = (p) => { const u = modu(p, 10); return u < 4 ? 0 : Math.min(1, (u - 4) / 6); };
Pa.chiffre = (m, k) => modu(Math.floor(m.p[k] + 1e-6), 10);
Pa.valeur = (m) => m.p.reduce((t, _, k) => t + Pa.chiffre(m, k) * 10 ** k, 0);
Pa.tourner = (m, k, n) => { if (n > 0) m.reste[k] += n; };
Pa.regler = (m, x) => { for (let k = 0; k < 6; k++) { const c = Math.floor(x / 10 ** k) % 10; m.p[k] = c; m.reste[k] = 0; m.tombe[k] = null; m.s[k] = Pa.levee(c); } m.chutes.length = 0; };
Pa.repos = (m) => m.reste.every((r) => r <= 1e-9) && m.tombe.every((t) => !t);
/* un pas de dt secondes ; rend le nombre de sautoirs qui viennent de tomber */
Pa.pas = (m, dt) => { let coups = 0;
  const avancer = (k, d) => { const a = m.p[k], b = a + d; m.p[k] = b; if (Math.floor((b + 1e-9) / 10) > Math.floor((a + 1e-9) / 10) && k < 5 && !m.tombe[k]) { m.tombe[k] = { s: 1, v: 0, pousse: 0 }; m.chutes.push(k); coups++; } };
  for (let k = 0; k < 6; k++) if (m.reste[k] > 0) { const d = Math.min(m.reste[k], dt * 5); m.reste[k] -= d; if (m.reste[k] < 1e-9) m.reste[k] = 0; avancer(k, d); if (!m.reste[k]) m.p[k] = Math.round(m.p[k]); }
  for (let k = 0; k < 5; k++) { const t = m.tombe[k]; if (t) { t.v += 9 * dt; t.s -= t.v * dt; const pousse = borne((0.75 - t.s) / 0.7, 0, 1), d = pousse - t.pousse; t.pousse = pousse; m.s[k] = Math.max(0, t.s); if (d > 0) avancer(k + 1, d); if (t.s <= 0 && pousse >= 1) { m.tombe[k] = null; m.p[k + 1] = Math.round(m.p[k + 1] * 1e6) / 1e6; if (!m.reste[k + 1] && !(k + 1 < 5 && m.tombe[k + 1])) m.p[k + 1] = Math.round(m.p[k + 1]); } } else m.s[k] = Pa.levee(m.p[k]); }
  return coups; };

/* ================= 1b. le calculateur grec ================= */
const Gq = GREC.calcul = {};
/* nombres de dents (Freeth et coll., 2006 et 2008) ; voir SOURCES.md dans le dossier de travail pour ce qui est sûr */
const Z = Gq.Z = { a1: 48, b1: 224, b2: 64, b3: 32, c1: 38, c2: 48, d1: 24, d2: 127, e1: 32, e2: 32, e3: 223, e4: 188, e5: 50, e6: 50, k1: 50, k2: 50, f1: 53, f2: 30, g1: 54, g2: 20, h1: 60, h2: 15, i1: 60, l1: 38, l2: 53, m1: 96, m2: 15, m3: 27, n1: 53, n2: 57, o1: 60 };
Gq.fente = { r: 9.6, e: 1.1 }; // goupille et fente : rayon de la goupille et décalage des deux axes
Gq.goupille = (a) => Math.atan2(Gq.fente.r * Math.sin(a), Gq.fente.r * Math.cos(a) - Gq.fente.e);
/* toutes les roues à l'instant t (années depuis le départ). Sens : négatif = aiguilles d'une montre. Chaque engrènement renverse le sens. */
Gq.angles = (t) => { const a = {}, lie = (mene, mn) => -a[mene] * Z[mene] / Z[mn];
  a.b1 = a.b2 = -T * t; a.a1 = T * t * Z.b1 / Z.a1;
  a.c1 = a.c2 = lie('b2', 'c1'); a.d1 = a.d2 = lie('c2', 'd1'); a.e2 = a.e5 = lie('d2', 'e2');
  a.l1 = a.l2 = lie('b2', 'l1'); a.m1 = a.m2 = a.m3 = lie('l2', 'm1'); a.e3 = a.e4 = lie('m3', 'e3');
  /* la lune : k1 et k2 voyagent sur e3 ; e5 les mène, la goupille de k1 pousse la fente de k2 (axes décalés) */
  const rel1 = -(a.e5 - a.e3) * Z.e5 / Z.k1, rel2 = rel1 + RO.angle(Gq.goupille(rel1) - rel1); a.k1 = a.e3 + rel1; a.k2 = a.e3 + rel2; a.e6 = a.e1 = a.e3 - rel2 * Z.k2 / Z.e6; a.b3 = lie('e1', 'b3');
  a.n1 = a.n2 = lie('m2', 'n1'); a.f1 = a.f2 = lie('e4', 'f1'); a.g1 = a.g2 = lie('f2', 'g1'); a.h1 = a.h2 = lie('g2', 'h1'); a.i1 = lie('h2', 'i1'); a.o1 = lie('n2', 'o1');
  return a; };
/* éléments moyens réels au départ (27 décembre 2026) : élongation D et argument de latitude F, pour caler le cadran des éclipses */
const J0 = Date.UTC(2026, 11, 27, 12) / 86400000 - Date.UTC(2000, 0, 1, 12) / 86400000, T0 = J0 / 36525;
Gq.D0 = modu(297.8501921 + 445267.1114034 * T0, 360); Gq.F0 = modu(93.272095 + 483202.0175233 * T0, 360);
Gq.lune0 = modu(218.3164477 + 481267.88123421 * T0, 360); Gq.soleil0 = modu(280.46646 + 36000.76983 * T0, 360);
const SYN = 29.530588853, AN = 365.2422;
Gq.moisA = (t) => (t * AN) / SYN; // mois lunaires écoulés
/* pleine et nouvelle lune n : jour, puis éclipse possible si la lune est assez près d'un nœud */
const premier = (but) => modu(but - Gq.D0, 360) / 360 * SYN;
Gq.lunaison = (n, lune) => { const j = premier(lune ? 180 : 0) + n * SYN, F = Gq.F0 + 13.229350449 * j; return { jour: j, ecl: Math.abs(Math.sin(F * D2R)) < Math.sin((lune ? 11.2 : 16) * D2R) }; };
Gq.prochaine = (t, lune) => { const j = t * AN; for (let n = 0; n < 40000; n++) { const q = Gq.lunaison(n + Math.max(0, Math.floor(j / SYN) - 1), lune); if (q.ecl && q.jour >= j) return q.jour; } return null; };
Gq.date = (jour) => new Date(Date.UTC(2026, 11, 27, 12) + jour * 86400000);

/* ================= les outils des deux scènes ================= */
/* chiffres gravés, aux angles arrondis : traits « x,y » dans une boîte de 2 × 4 */
const CH = ['.5,0 1.5,0 2,.7 2,3.3 1.5,4 .5,4 0,3.3 0,.7 .5,0', '.3,3 1.2,4 1.2,0', '0,3.3 .5,4 1.5,4 2,3.3 2,2.6 0,0 2,0', '0,3.5 .5,4 1.5,4 2,3.4 2,2.6 1.4,2.1 .7,2.1|1.4,2.1 2,1.5 2,.6 1.5,0 .5,0 0,.5', '1.5,0 1.5,4 0,1.3 2,1.3', '1.9,4 .2,4 .1,2.3 1.4,2.4 2,1.8 2,.6 1.4,0 .5,0 0,.5', '1.7,3.8 1,4 .4,3.6 0,2.5 0,.7 .5,0 1.5,0 2,.6 2,1.6 1.5,2.2 .5,2.2 0,1.6', '0,4 2,4 .7,0', '.5,2 .1,2.6 .1,3.5 .5,4 1.5,4 1.9,3.5 1.9,2.6 1.5,2 .5,2 0,1.4 0,.6 .5,0 1.5,0 2,.6 2,1.4 1.5,2', '.3,.2 1,0 1.6,.4 2,1.5 2,3.3 1.5,4 .5,4 0,3.4 0,2.4 .5,1.8 1.5,1.8 2,2.4'].map((s) => s.split('|').map((t) => t.split(' ').map((p) => { const [x, y] = p.split(','); return [x - 1, y - 2]; })));
const outils = () => { const F = RO.formes, N = F.FINIS;
  const mat = (M, n, f) => { M.mat = F.mat(n); M.fini = N[f || 'trait']; };
  /* un trait plat posé sur une surface : points 3D, normale, largeur */
  const trait = (M, L, n, w) => { for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; let s = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]]; const q = Math.hypot(...s) || 1; s = s.map((v) => v / q * w / 2); const e = d.map((v) => v / l * w * 0.3);
    const p = [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]].map(([c, u, v]) => M.s(c[0] + e[0] * u + s[0] * v, c[1] + e[1] * u + s[1] * v, c[2] + e[2] * u + s[2] * v, n[0], n[1], n[2], 0)); M.t(p[0], p[1], p[2]); M.t(p[0], p[2], p[3]); } };
  const chiffre = (M, d, place, n, taille, w) => { for (const t of CH[d]) trait(M, t.map((p) => place(p[0] * taille / 4, p[1] * taille / 4)), n, w); };
  const cyl = (M, x, y, r, z0, z1, fin, c) => { c = c === undefined ? Math.min(r * 0.18, (z1 - z0) * 0.25) : c; F.revolution(M, [[0, z1, 0], [r - c, z1, 0.3], [r, z1 - c, 1], [r, z0 + c, 0.4], [r - c, z0, 0], [0, z0, 0]], fin > 1 ? (r < 4 ? 12 : r < 10 ? 24 : 36) : fin ? (r < 4 ? 8 : 16) : 8, { x, y }); };
  const anneau = (M, x, y, ri, re, z0, z1, fin, seg) => { const c = Math.min((re - ri) * 0.25, (z1 - z0) * 0.35); F.revolution(M, [[ri, z0, 0], [ri, z1 - c, 0.5], [ri + c, z1, 1], [re - c, z1, 0.3], [re, z1 - c, 1], [re, z0 + c, 0.5], [re - c, z0, 0], [ri, z0, 0]], seg || (fin > 1 ? 96 : fin ? 48 : 24), { x, y }); };
  const vis = (M, x, y, z, r, a, fin, m) => { mat(M, m || 'laiton', 'rond'); F.revolution(M, [[0, z + r * 0.55, 0], [r * 0.6, z + r * 0.48, 0], [r * 0.92, z + r * 0.28, 1], [r, z, 0]], fin > 1 ? 24 : 12, { x, y, vif: 0.3 }); const c = Math.cos(a), s = Math.sin(a); mat(M, 'encre', 'mat'); trait(M, [[x - c * r * 0.8, y - s * r * 0.8, z + r * 0.58], [x + c * r * 0.8, y + s * r * 0.8, z + r * 0.58]], [0, 0, 1], r * 0.24); };
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const rond = (x0, y0, x1, y1, r, k) => { const o = []; k = k || 5; for (const [cx, cy, a] of [[x1 - r, y0 + r, -PI / 2], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, PI / 2], [x0 + r, y0 + r, PI]]) for (let i = 0; i <= k; i++) { const t = a + PI / 2 * i / k; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
  const trou = (x, y, r, k) => F.cercle(r, k || 32, x, y, -1);
  /* rinceaux gravés : une tige qui ondule et des volutes ; place(u, v) pose le dessin sur la face */
  const rinceaux = (M, place, n, l, h, w) => { const volute = (u, v, r, a0, sens, tour, e) => { const L = []; for (let i = 0; i <= 28; i++) { const t = i / 28, a = a0 + sens * t * tour, q = r * (1 - 0.74 * t); L.push(place(u + Math.cos(a) * q - Math.cos(a0) * r, v + Math.sin(a) * q - Math.sin(a0) * r)); } trait(M, L, n, e); };
    const feuille = (u, v, a, lg, e) => { for (const s of [-1, 1]) { const L = []; for (let i = 0; i <= 10; i++) { const t = i / 10, x = lg * t, y = s * lg * 0.24 * Math.sin(PI * t); L.push(place(u + x * Math.cos(a) - y * Math.sin(a), v + x * Math.sin(a) + y * Math.cos(a))); } trait(M, L, n, e); } };
    for (const s of [1, -1]) { const tige = []; for (let i = 0; i <= 50; i++) { const t = i / 50; tige.push(place(s * t * l * 0.48, Math.sin(t * PI * 4) * h * 0.16 * (1 - 0.35 * t) - h * 0.04)); } trait(M, tige, n, w);
      for (let k = 0; k < 7; k++) { const t = (k + 0.6) / 7.4, u = s * t * l * 0.48, v = Math.sin(t * PI * 4) * h * 0.16 * (1 - 0.35 * t) - h * 0.04, d = k % 2 ? -1 : 1, rr = h * 0.21 * (1 - 0.35 * t); volute(u, v, rr, -d * PI / 2, s * d, PI * 2.7, w * 0.85); volute(u + s * rr * 1.2, v + d * rr * 0.5, rr * 0.45, -d * PI / 2, -s * d, PI * 2.2, w * 0.65); feuille(u, v, s > 0 ? d * 2.3 : PI - d * 2.3, rr * 1.25, w * 0.6); feuille(u + s * rr * 0.3, v + d * rr * 1.7, s > 0 ? d * 0.5 : PI - d * 0.5, rr * 0.8, w * 0.55); } }
    for (let k = -3; k <= 3; k++) feuille(0, h * 0.02, PI / 2 + k * 0.36, h * (0.4 - Math.abs(k) * 0.055), w * 0.8);
    for (const d of [0, 7]) { const u = l / 2 + 9 + d * 0.8, v = h * 0.5 + 4 + d * 0.6; trait(M, [place(-u, -v), place(u, -v), place(u, v), place(-u, v), place(-u, -v)], n, w * 0.8); } };
  return { F, N, mat, trait, chiffre, cyl, anneau, vis, rect, rond, trou, rinceaux }; };
/* caméra à la verticale z (machine posée à plat) */
const cameraZ = (c, o) => { c.vise = o.vise.slice(); c.oeil = [o.vise[0] + Math.sin(o.az) * Math.cos(o.el) * o.d, o.vise[1] - Math.cos(o.az) * Math.cos(o.el) * o.d, o.vise[2] + Math.sin(o.el) * o.d]; c.haut = [0, 0, 1]; c.fov = 0.42; c.net = o.d; return c; };

/* ================= 2a. la scène de la machine à roues ================= */
const X = (k) => 150 - 60 * k, YC = -50, YT = 66, ZA = -24, OUVERT = 106 * D2R;
const sceneR = (m) => { const P = RO.petits, O = outils(), { F, mat, trait, chiffre, cyl, anneau, vis, rect, rond, trou, rinceaux } = O, s = P.scene();
  const mur = (y0) => [1, 0, 0, 0, 0, 1, 0, -1, 0, 0, y0, 0], flanc = (x0) => [0, 1, 0, 0, 0, 1, 1, 0, 0, x0, 0, 0];
  s.ajoute('fond', (M, fin) => { mat(M, 'laiton-vieux', 'satin'); F.plaque(M, [rond(-198, -93, 198, 93, 6)], -96, -88, fin ? 1.5 : 0, 0); for (const x of [-184, 184]) for (const y of [-80, 80]) { mat(M, 'laiton', 'rond'); F.revolution(M, [[0, -96, 0], [9, -97, 0], [7, -101, -0.5], [13, -108, 0.6], [12, -116, 0.3], [0, -121, 0]], fin > 1 ? 32 : 14, { x, y }); } }, { c: [0, 0, -1] });
  const paroi = (id, repere, l, c, grave) => s.ajoute(id, (M, fin) => { F.vers(M, repere, () => { mat(M, 'laiton', 'satin'); F.plaque(M, [rect(-l, -92, l, -3)], 0, 8, fin ? 2 : 0, 0); mat(M, 'laiton', 'trait'); F.plaque(M, [rect(-l - 2, -92, l + 2, -84)], 8, 11, fin ? 1.5 : 0, 0); F.plaque(M, [rect(-l - 2, -10, l + 2, -3)], 8, 11, fin ? 1.5 : 0, 0); if (grave) { mat(M, 'encre', 'mat'); rinceaux(M, (u, v) => [u, -47 + v, 8.25], [0, 0, 1], l * 1.72, 54, 1.05); } }); }, { c });
  paroi('devant', mur(-87), 200, [0, -1, 0], true); paroi('derriere', mur(95), 200, [0, 1, 0], false); paroi('gauche', flanc(-200), 86, [-1, 0, 0], true); paroi('droite', flanc(192), 86, [1, 0, 0], true);
  s.ajoute('anse', (M, fin) => { mat(M, 'laiton', 'poli'); const L = []; for (let i = 0; i <= 40; i++) { const a = T * i / 40; L.push([-208, Math.cos(a) * 22, -50 + Math.sin(a) * 22]); } F.tube(M, L, 4.5, fin > 1 ? 8 : 6); for (const y of [-6, 6]) cyl(M, -201, y, 5, -34, -24, fin); }, { c: [-1.6, 0, 0] });
  /* le dessus : ouvertures des inscripteurs, puits du mécanisme, lucarnes des résultats */
  s.ajoute('dessus', (M, fin) => { mat(M, 'laiton', 'satin'); const t = []; for (let k = 0; k < 6; k++) { t.push(trou(X(k), YC, 24, fin > 1 ? 48 : 20)); t.push(trou(X(k), YT - 19, 9.5, fin > 1 ? 32 : 14)); } t.push(rond(-178, -17, 178, 36, 7).reverse()); F.plaque(M, [rect(-200, -95, 200, 95), ...t], -3, 2, fin ? 1.2 : 0, 0);
    for (let k = 0; k < 6; k++) { mat(M, 'laiton', 'rond'); anneau(M, X(k), YT - 19, 9.5, 12.5, 1.5, 2.8, fin, fin > 1 ? 40 : 18); }
    for (let k = 0; k <= 6; k++) { const x = 180 - 60 * k; vis(M, x, -88, 2, 4, k * 1.3, fin); vis(M, x, 88, 2, 4, k * 2.1, fin); vis(M, x, -20, 2, 3.2, k, fin); vis(M, x, 44, 2, 3.2, k * 0.7, fin); } }, { c: [0, 0, 1] });
  for (let k = 0; k < 6; k++) {
    /* la couronne chiffrée (fixe) et son butoir */
    s.ajoute('couronne-' + k, (M, fin) => { mat(M, 'laiton', 'poli'); anneau(M, 0, 0, 29, 30.5, 2, 6, fin); mat(M, 'email-blanc', 'poli'); anneau(M, 0, 0, 20.5, 29, 2, 5, fin); mat(M, 'encre', 'mat'); for (let d = 0; d < 10; d++) { const a = -PI / 2 + T * (d + 0.5) / 10 + 0.0, c = Math.cos(a), sn = Math.sin(a); chiffre(M, d, (u, v) => [c * 25 + u, sn * 25 + v, 5.25], [0, 0, 1], 7.4, 1.35); } mat(M, 'acier', 'trait'); F.plaque(M, [[[-2.2, -30], [2.2, -30], [1.2, -14], [-1.2, -14]]], 9, 12, fin ? 0.8 : 0, 0); cyl(M, 0, -29, 2.5, 4, 9, fin); }, { c: [0, 0, 1.9] });
    s.ajoute('etoile-' + k, (M, fin) => { mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 16.5, 20, 3, 8, fin, fin > 1 ? 80 : 30); for (let i = 0; i < 10; i++) { const a = T * i / 10, c = Math.cos(a), sn = Math.sin(a), q = (r, w) => [r * c - w * sn, r * sn + w * c]; mat(M, 'laiton', 'trait'); F.plaque(M, [[q(5, -1.6), q(17.5, -1.1), q(17.5, 1.1), q(5, 1.6)]], 4, 7, fin ? 0.6 : 0, 0); } mat(M, 'laiton', 'rond'); cyl(M, 0, 0, 6.5, -32, 10, fin); vis(M, 0, 0, 10, 4.5, 0.5, fin, 'acier'); }, { c: [0, 0, 2.6] });
    /* le disque des résultats : le chiffre lu est sous la lucarne (vers l'avant) */
    s.ajoute('disque-' + k, (M, fin) => { mat(M, 'email-blanc', 'poli'); cyl(M, 0, 0, 25, -4, 0, fin, 1); mat(M, 'encre', 'mat'); for (let d = 0; d < 10; d++) { const a = -PI / 2 + T * d / 10, c = Math.cos(a), sn = Math.sin(a); chiffre(M, d, (u, v) => [c * 19 - sn * u - c * v, sn * 19 + c * u - sn * v, 0.3], [0, 0, 1], 11, 2.1); } mat(M, 'acier', 'rond'); vis(M, 0, 0, 0, 3.6, 1, fin, 'acier'); }, { c: [0, 0, 0.35] });
    /* l'arbre couché : lanterne, roue à dix chevilles, lanterne */
    s.ajoute('arbre-' + k, (M, fin) => { mat(M, 'acier', 'rond'); cyl(M, 0, 0, 3.2, -44, 64, fin); const lanterne = (z) => { mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 3, 12, z, z + 2.5, fin); anneau(M, 0, 0, 3, 12, z + 10, z + 12.5, fin); mat(M, 'acier', 'poli'); for (let i = 0; i < 8; i++) cyl(M, 9 * Math.cos(T * i / 8), 9 * Math.sin(T * i / 8), 1.7, z + 2, z + 10.5, fin); }; lanterne(-40); lanterne(44);
      mat(M, 'laiton', 'rond'); F.roue(M, { dents: 40, module: 0.95, ep: 4, rayons: 5, alesage: 3, collet: false }, fin); mat(M, 'acier', 'poli'); for (let i = 0; i < 10; i++) { const a = T * i / 10; cyl(M, 14 * Math.cos(a), 14 * Math.sin(a), 1.8, 1, i % 5 === 0 ? 19 : 14, fin); } }, { c: [0, 0, -0.45] });
  }
  /* les sautoirs : pivot sur l'arbre de la roue suivante, bras et masse levés par les chevilles, cliquet qui pousse */
  for (let k = 0; k < 5; k++) s.ajoute('sautoir-' + k, (M, fin) => { mat(M, 'acier', 'trait'); F.plaque(M, [[[-4, 4], [10, -10], [44, -15], [52, -15], [52, -8], [40, -8], [14, -4], [5, 6]]], 15, 19, fin ? 0.8 : 0, 0); mat(M, 'laiton-vieux', 'rond'); cyl(M, 49, -12, 7.5, 13, 21, fin); mat(M, 'acier-bleui', 'trait'); F.plaque(M, [[[2, -3], [9, 0], [17, 4], [15, 10], [13, 6], [6, 3], [-2, 4]]], 19.5, 22, fin ? 0.5 : 0, 0); mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 3.4, 6.5, 14, 23, fin); }, { c: [0, 0, 0.2] });
  s.ajoute('entretoises', (M, fin) => { for (let k = 0; k <= 6; k++) { const x = 180 - 60 * k; mat(M, 'laiton', 'trait'); F.plaque(M, [rect(x - 3, -18, x + 3, 42)], 3, 8, fin ? 1.2 : 0, 0); vis(M, x, -12, 8, 2.6, k, fin, 'acier'); vis(M, x, 36, 8, 2.6, k * 2, fin, 'acier'); } }, { c: [0, 0, 1.45] });
  /* le couvercle gravé (charnières au fond) */
  s.ajoute('couvercle', (M, fin) => { mat(M, 'laiton', 'satin'); F.plaque(M, [rect(-200, -192, 200, 0)], 1, 9, fin ? 2.5 : 0, fin > 1 ? 2.5 : 0); F.plaque(M, [rect(-200, -192, 200, 0), rect(-193, -185, 193, -7).reverse()], -12, 1, fin ? 1.2 : 0, 0); mat(M, 'encre', 'mat'); rinceaux(M, (u, v) => [u, -96 + v, 0.7], [0, 0, -1], 340, 138, 1.3); rinceaux(M, (u, v) => [u, -96 + v, 9.3], [0, 0, 1], 340, 138, 1.3); for (const x of [-188, 0, 188]) { mat(M, 'laiton', 'rond'); F.revolution(M, [[5, 1, 0], [4, -1.5, 1], [0, -2.5, 0]], 16, { x, y: -182 }); } });
  s.ajoute('charnieres', (M, fin) => { mat(M, 'laiton', 'trait'); for (const x of [-130, 130]) F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, x, 98, 12], () => { cyl(M, 0, 0, 5.5, -22, -8, fin); cyl(M, 0, 0, 5.5, -7, 7, fin); cyl(M, 0, 0, 5.5, 8, 22, fin); }); }, { c: [0, 1, 0.8] });
  return s; };

const VR = CALC.vue = { m: null, s: null, ui: null, couvercle: OUVERT, ouvert: true, ec: 0, ecVers: 0, az: -0.2, el: 0.8, cam: { studio: { c: [0, 0, 0], e: 300 } }, demo: 0 };
const placerR = () => { const P = RO.petits, s = VR.s, m = VR.m, ec = VR.ec, p = s.parId;
  for (const q of s.pieces) { const c = q.c || [0, 0, 0]; q.m = P.tr(c[0] * ec * 75, c[1] * ec * 75, c[2] * ec * 75); q.vu = true; }
  const pose = (id, mm) => { const c = p[id].c || [0, 0, 0]; p[id].m = P.mul(P.tr(c[0] * ec * 75, c[1] * ec * 75, c[2] * ec * 75), mm); };
  for (let k = 0; k < 6; k++) { const v = m.p[k], a = -T * modu(v, 10) / 10, x = X(k);
    pose('couronne-' + k, P.tr(x, YC, 0)); pose('etoile-' + k, P.mul(P.tr(x, YC, 0), P.rz(a))); pose('disque-' + k, P.mul(P.tr(x, YT, -0.6), P.rz(a))); pose('arbre-' + k, P.mul(P.tr(x, 0, ZA), P.rx(-PI / 2), P.rz(-a))); }
  for (let k = 0; k < 5; k++) pose('sautoir-' + k, P.mul(P.tr(X(k + 1), 0, ZA), P.rx(-PI / 2), P.rz(-0.28 * m.s[k])));
  pose('couvercle', P.mul(P.tr(0, 97 + 90 * ec, 14 + 90 * ec), P.rx(-VR.couvercle)));
  P.placer(s, [-140 - 100 * ec, 220 + 250 * ec, 330 + 250 * ec]); };
CALC.preparer = () => { if (!VR.m) VR.m = Pa.creer(); if (!VR.s) VR.s = sceneR(VR.m); RO.petits.poser(VR.s); };
CALC.pas = (dt) => { const m = VR.m; if (!m) return; const coups = Pa.pas(m, dt); if (coups && RO.dire) RO.dire('son', { genre: 'clic', force: 0.8, hauteur: 0.7 });
  VR.couvercle += ((VR.ouvert ? OUVERT : 0) - VR.couvercle) * Math.min(1, dt * 3); VR.ec += (VR.ecVers - VR.ec) * Math.min(1, dt * 2.5); VR.presT = Math.max(0, (VR.presT || 0) - dt); VR.pres = (VR.pres || 0) + ((VR.presT > 0 && !VR.ec ? 1 : 0) - (VR.pres || 0)) * Math.min(1, dt * 3); if (VR.ec < 0.001 && !VR.ecVers) VR.ec = 0; };
CALC.camera = () => { const c = VR.cam, asp = (RO.lp || 1280) / (RO.hp || 800), t = Math.tan(0.21), e = VR.ec, o = VR.couvercle / OUVERT, d = Math.max((188 + 68 * o + 95 * e) / t, (250 + 100 * e) / t / asp);
  const q = VR.pres || 0, mel = (a, b) => a + (b - a) * q;
  cameraZ(c, { vise: [0, mel(14 * o, 8), mel(-34 + 62 * o + 60 * e, -12)], d: mel(d, Math.max(100 / t, 210 / t / asp)), az: mel(VR.az, -0.05), el: mel(VR.el - 0.12 * e, 1.02) }); c.ouverture = 0.25; c.echelle = 110; const s = c.studio; s.c[0] = 0; s.c[1] = 0; s.c[2] = 0; s.e = 300 + 150 * e; s.chaud = 0.35; return c; };
let n1 = 0;
CALC.rendre = (o) => { if (!VR.m) return; if (!VR.s || !VR.s.scene || RO.metal.scene !== VR.s.scene) CALC.preparer(); placerR();
  /* la machine est posée à plat (le dessus vers z) : le studio se couche avec elle, le temps de cette image */ const garde = RO.metal.BOITES, couche = (a) => [a[0], -a[2], a[1]]; RO.metal.BOITES = garde.map((b) => ({ c: couche(b.c), u: couche(b.u), v: couche(b.v), l: b.l })); try { RO.metal.rendre(CALC.camera(), Object.assign({ flou: 1, eclat: 0.9, eclate: 0 }, o || {})); } finally { RO.metal.BOITES = garde; }
  if (VR.ui && !(n1++ % 5)) { const m = VR.m, v = Pa.valeur(m); VR.ui.info.textContent = 'Résultat : ' + v.toLocaleString('fr-FR') + (m.tombe.some(Boolean) ? '\nLa retenue tombe…' : ''); } };
const interfacerR = () => { const P = RO.petits, u = VR.ui = P.interface('calcul'); if (!u) return; const mot = (t) => RO.mot && RO.mot(t);
  u.bouton('+ 1', () => Pa.tourner(VR.m, 0, 1));
  u.bouton('99 999 + 1', () => { VR.presT = 6; VR.ouvert = true; Pa.regler(VR.m, 99999); mot('Regarde les sautoirs tomber, un par un.'); clearTimeout(VR.demo); VR.demo = setTimeout(() => Pa.tourner(VR.m, 0, 1), 1600); });
  u.bouton('Couvercle', () => { VR.ouvert = !VR.ouvert; });
  u.bouton('Éclater', (b) => { VR.ecVers = VR.ecVers ? 0 : 1; if (VR.ecVers) VR.ouvert = true; b.classList.toggle('ici', !!VR.ecVers); });
  u.bouton('Zéro', () => { clearTimeout(VR.demo); Pa.regler(VR.m, 0); }); };
let priseR = null;
CALC.doigt = (type, x, y, id) => { const m = VR.m; if (!m || !VR.cam || !VR.cam.oeil) return; /* un doigt avant la première image : rien */ const P = RO.petits, c = VR.cam;
  if (type === 'pose') { if (priseR) return; let k = -1; for (let i = 0; i < 6; i++) { const q = P.ecran(c, X(i), YC, 6), b = P.ecran(c, X(i) + 30, YC, 6); if (Math.hypot(x - q[0], y - q[1]) < Math.max(22, Math.abs(b[0] - q[0]))) k = i; }
    priseR = { id, x, y, x0: x, y0: y, k, a: 0, cumul: 0 }; if (k >= 0) { const q = P.ecran(c, X(k), YC, 6); priseR.c = q; priseR.a = Math.atan2(y - q[1], x - q[0]); } return; }
  if (!priseR || priseR.id !== id) return; const q = priseR;
  if (type === 'glisse') { if (q.k >= 0) { const a = Math.atan2(y - q.c[1], x - q.c[0]), d = RO.angle(a - q.a); q.a = a; q.cumul += d / (T / 10); while (q.cumul >= 1) { q.cumul -= 1; Pa.tourner(m, q.k, 1); q.tourne = true; if (RO.dire) RO.dire('son', { genre: 'clic', force: 0.3, hauteur: 1.5 }); } if (q.cumul < -0.5) q.cumul = -0.5; /* le cliquet : on ne revient pas */ }
    else { VR.az = borne(VR.az - (x - q.x) / 420, -0.9, 0.9); VR.el = borne(VR.el + (y - q.y) / 420, 0.35, 1.45); } q.x = x; q.y = y; }
  else { if (q.k >= 0 && !q.tourne && Math.hypot(x - q.x0, y - q.y0) < 10) Pa.tourner(m, q.k, 1); priseR = null; } };

RO.objets.push({ id: 'calcul', nom: 'La machine à calculer',
  creer: () => { VR.m = VR.m || Pa.creer(); VR.s = sceneR(VR.m); interfacerR(); },
  entrer: () => { if (!VR.ui) { VR.m = VR.m || Pa.creer(); VR.s = sceneR(VR.m); interfacerR(); } priseR = null; CALC.preparer(); if (VR.ui) { VR.ui.montrer(true); } if (RO.mot) RO.mot('Fais tourner une roue du doigt.'); },
  sortir: () => { clearTimeout(VR.demo); if (VR.ui) VR.ui.montrer(false); },
  pas: (dt) => CALC.pas(dt), rendre: () => CALC.rendre(), doigt: (t, x, y, id) => CALC.doigt(t, x, y, id) });

/* ================= 2b. la scène du calculateur grec ================= */
/* les axes : chaque distance vaut le module fois la demi-somme des dents, pour tout couple engrené */
const vers = (p, d, a) => [p[0] + d * Math.cos(a * D2R), p[1] + d * Math.sin(a * D2R)];
const croise = (p, r, q, s, cote) => { const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy), a = (r * r - s * s + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r * r - a * a)) * (cote || 1); return [p[0] + (a * dx - h * dy) / d, p[1] + (a * dy + h * dx) / d]; };
const dist = (a, b, m) => m * (Z[a] + Z[b]) / 2;
const Mo = { bc: 1, cd: 1, de: 0.9, eb: 1.6, lm: 0.9, me: 0.6, mn: 1, ef: 0.6, fg: 1, gh: 0.8, hi: 0.8, no: 0.7, k: 0.8, b1: 0.86 };
for (const k in Mo) if (k !== 'b1') Mo[k] *= 1.16; // les trains remplissent la caisse
const AX = {}; AX.b = [0, 34]; AX.e = [0, AX.b[1] - dist('b3', 'e1', Mo.eb)]; AX.c = vers(AX.b, dist('b2', 'c1', Mo.bc), 200); AX.d = croise(AX.c, dist('c2', 'd1', Mo.cd), AX.e, dist('d2', 'e2', Mo.de), 1);
AX.l = vers(AX.b, dist('b2', 'l1', Mo.bc), -20); AX.m = croise(AX.l, dist('l2', 'm1', Mo.lm), AX.e, dist('m3', 'e3', Mo.me), 1); AX.n = vers(AX.m, dist('m2', 'n1', Mo.mn), 200);
AX.f = vers(AX.e, dist('e4', 'f1', Mo.ef), 238); AX.g = vers(AX.f, dist('f2', 'g1', Mo.fg), -35); AX.h = vers(AX.g, dist('g2', 'h1', Mo.gh), 8); AX.i = vers(AX.h, dist('h2', 'i1', Mo.hi), 80); AX.o = vers(AX.n, dist('n2', 'o1', Mo.no), 255);
Gq.axes = AX; Gq.modules = Mo;
/* roue : axe, plan, module */
const ROUES = { b1: ['b', -6, Mo.b1], b2: ['b', -18, 1], b3: ['b', -12, Mo.eb], c1: ['c', -18, 1], c2: ['c', -26, 1], d1: ['d', -26, 1], d2: ['d', -34, 0.9], e2: ['e', -34, 0.9], e1: ['e', -12, Mo.eb], e3: ['e', -48, 0.6], e4: ['e', -54, 0.6], e5: ['e', -58, Mo.k], e6: ['e', -64, Mo.k], k1: ['k', -58, Mo.k], k2: ['k2', -64, Mo.k], l1: ['l', -18, 1], l2: ['l', -42, 0.9], m1: ['m', -42, 0.9], m2: ['m', -30, 1], m3: ['m', -48, 0.6], n1: ['n', -30, 1], n2: ['n', -70, 0.7], o1: ['o', -70, 0.7], f1: ['f', -54, 0.6], f2: ['f', -68, 1], g1: ['g', -68, 1], g2: ['g', -74, 0.8], h1: ['h', -74, 0.8], h2: ['h', -78, 0.8], i1: ['i', -78, 0.8] };
for (const k in ROUES) if (k !== 'b1') ROUES[k][2] *= 1.16;
/* calage : à t = 0 une dent de la menée tombe dans un creux de la menante */
const PAIRES = [['b2', 'c1'], ['c2', 'd1'], ['d2', 'e2'], ['b2', 'l1'], ['l2', 'm1'], ['m3', 'e3'], ['e1', 'b3'], ['m2', 'n1'], ['e4', 'f1'], ['f2', 'g1'], ['g2', 'h1'], ['h2', 'i1'], ['n2', 'o1']];
const CG = {}; { const fait = { b: 0 }; for (const [a, b] of PAIRES) { const A = AX[ROUES[a][0]], B = AX[ROUES[b][0]], beta = Math.atan2(-(B[0] - A[0]), B[1] - A[1]), pa = CG[a] || 0, ft = modu((beta - pa) / (T / Z[a]), 1); CG[b] = beta + PI - (0.5 - ft) * (T / Z[b]); for (const k in ROUES) if (ROUES[k][0] === ROUES[b][0] && !(k in CG)) CG[k] = CG[b]; } }
const HX = 140, PORTE = 34 * D2R, SP = { meton: { c: [68, 74], r0: 17, pas: 9.4, tours: 5, n: 235 }, saros: { c: [68, -78], r0: 17, pas: 10.4, tours: 4, n: 223 } };
const sceneG = () => { const P = RO.petits, O = outils(), { F, mat, trait, chiffre, cyl, anneau, vis, rect, rond, trou } = O, s = P.scene();
  /* roue à dents triangulaires, à bras */
  const roue = (M, z, m, bras, fin) => { const r = m * z / 2, C = []; for (let k = 0; k < z; k++) { const a = T * k / z, q = (rr, d) => [-Math.sin(a + d) * rr, Math.cos(a + d) * rr]; C.push(q(r - 0.8 * m, -PI / z * 0.96), q(r + 0.8 * m, 0)); }
    const tr = [], ri = r - 0.8 * m - Math.max(3, r * 0.1), moy = Math.max(5, r * 0.16); if (bras && ri > moy + 6) for (let k = 0; k < bras; k++) tr.push(F.fenetre(moy, ri, T * k / bras + PI / 4, T * (k + 1) / bras + PI / 4, Math.max(3, r * 0.13), Math.max(3, r * 0.11), fin));
    else tr.push(trou(0, 0, Math.min(2.5, r * 0.3), 12)); mat(M, z > 100 ? 'laiton-vieux' : 'laiton', z > 100 ? 'rond' : 'satin'); F.plaque(M, [C, ...tr], -2.2, 2.2, fin > 1 ? 0.45 : 0, 0); };
  for (const id in ROUES) { const [, , m] = ROUES[id]; s.ajoute(id, (M, fin) => { roue(M, Z[id], m, Z[id] >= 90 ? 4 : Z[id] >= 40 ? 4 : 0, fin);
      if (id === 'b1') { mat(M, 'laiton', 'trait'); for (const a of [0, PI / 2]) { const c = Math.cos(a), sn = Math.sin(a), q = (u, v) => [u * c - v * sn, u * sn + v * c]; F.plaque(M, [[q(-86, -6), q(-14, -8), q(14, -8), q(86, -6), q(86, 6), q(14, 8), q(-14, 8), q(-86, 6)]], 2.2 + a * 0.2, 5 + a * 0.2, fin ? 0.9 : 0, 0); } for (let i = 0; i < 4; i++) vis(M, 78 * Math.cos(T * i / 4), 78 * Math.sin(T * i / 4), 5.3, 4, i, fin); mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 7, 17, 4, 9, fin); }
      else if (Z[id] < 90) { mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 1, Math.min(6, m * Z[id] * 0.22), 2, 3.6, fin, 20); }
      if (id === 'k1') { mat(M, 'acier', 'poli'); cyl(M, Gq.fente.r * 1.6, 0, 1.6, -9, 2, fin); }
      if (id === 'k2') { mat(M, 'encre', 'mat'); trait(M, [[Gq.fente.r * 1.6 - 5, 0, 2.5], [Gq.fente.r * 1.6 + 5, 0, 2.5]], [0, 0, 1], 3.6); } }); }
  /* la roue de champ de la manivelle : 48 dents, elle mène la grande roue par derrière */
  s.ajoute('a1', (M, fin) => { roue(M, Z.a1, Mo.b1, 4, fin); mat(M, 'bronze', 'rond'); cyl(M, 0, 0, 3.2, -52, 5, fin); });
  s.ajoute('axes', (M, fin) => { for (const k in AX) { if (k === 'b') continue; let z0 = 0, z1 = -90; for (const id in ROUES) if (ROUES[id][0] === k) { z0 = Math.min(z0, ROUES[id][1]); z1 = Math.max(z1, ROUES[id][1]); } mat(M, 'bronze', 'rond'); cyl(M, AX[k][0], AX[k][1], 2.6, -88, z1 + 5, fin); vis(M, AX[k][0], AX[k][1], z1 + 5, 4, AX[k][0], fin); } mat(M, 'acier', 'rond'); cyl(M, AX.b[0], AX.b[1], 4, -88, 16, fin); });
  s.ajoute('platine', (M, fin) => { mat(M, 'bronze', 'satin'); F.plaque(M, [rect(-HX + 8, -168, HX - 8, 168)], -94, -88, fin ? 1.5 : 0, 0); for (const x of [-120, 120]) for (const y of [-146, -60, 30, 120, 150]) { mat(M, 'laiton-vieux', 'rond'); cyl(M, x, y, 4.5, -88, -4, fin); vis(M, x, y, -4, 5, x + y, fin); } });
  /* la caisse de bois et ses coins */
  s.ajoute('caisse', (M, fin) => { mat(M, 'noyer', 'poli'); F.plaque(M, [rond(-HX - 8, -186, HX + 8, 186, 4), rect(-HX + 9, -169, HX - 9, 169).reverse()], -100, 14, fin ? 3 : 0, 0); F.plaque(M, [rect(-HX + 8, -168, HX - 8, 168)], -106, -95, 0, 0);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { mat(M, 'laiton-vieux', 'satin'); const x = sx * (HX + 8), y = sy * 186, q = [[x, y], [x - sx * 34, y], [x - sx * 34, y - sy * 16], [x - sx * 16, y - sy * 16], [x - sx * 16, y - sy * 34], [x, y - sy * 34]]; if (F.aire(q) < 0) q.reverse(); F.plaque(M, [q], 14, 17, fin ? 1 : 0, 0); vis(M, x - sx * 8, y - sy * 8, 17, 4, sx + sy, fin); } });
  /* le cadran de devant : zodiaque (dedans) et calendrier égyptien de 365 jours (dehors) */
  s.ajoute('cadran', (M, fin) => { mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 99, 112.6, 9, 12, fin, fin > 1 ? 180 : 72); mat(M, 'laiton-vieux', 'rond'); anneau(M, 0, 0, 113.2, 127, 9, 12, fin, fin > 1 ? 180 : 72); mat(M, 'encre', 'mat'); const L = (a, r0, r1, w) => trait(M, [[r0 * Math.cos(a), r0 * Math.sin(a), 12.25], [r1 * Math.cos(a), r1 * Math.sin(a), 12.25]], [0, 0, 1], w);
    for (let i = 0; i < 360; i++) if (fin > 1 || !(i % 5)) L(PI / 2 - i * D2R, i % 30 ? (i % 5 ? 109 : 107) : 99.5, 112, i % 30 ? 0.45 : 1.1);
    let j = 0; for (let m = 0; m < 13; m++) { const n = m < 12 ? 30 : 5; for (let d = 0; d < n; d++, j++) if (fin > 1 || !(d % 5)) L(PI / 2 - (j / 365) * T, d ? (d % 5 ? 123.5 : 121) : 113.5, 126.5, d ? 0.42 : 1.1); }
    for (let m = 0; m < 12; m++) { const a = PI / 2 - (m * 30 + 15) / 365 * T, c = Math.cos(a), sn = Math.sin(a); const txt = String(m + 1); txt.split('').forEach((ch, i) => chiffre(M, +ch, (u, v) => { const uu = u + (i - (txt.length - 1) / 2) * 4.6; return [c * 117.5 + sn * uu + c * v, sn * 117.5 - c * uu + sn * v, 12.25]; }, [0, 0, 1], 5.6, 0.8)); } });
  s.ajoute('aig-soleil', (M, fin) => { mat(M, 'or', 'trait'); F.plaque(M, [[[-2.4, -16], [2.4, -16], [1, 124], [-1, 124]]], 0, 2, fin ? 0.6 : 0, 0); mat(M, 'or', 'soleil'); F.plaque(M, [F.etoile(0, 74, 13, 12, 0.55, 0)], 2, 3.4, fin ? 0.5 : 0, 0); mat(M, 'or', 'rond'); anneau(M, 0, 0, 4.2, 11, 0, 4, fin); });
  s.ajoute('aig-lune', (M, fin) => { mat(M, 'acier-bleui', 'trait'); F.plaque(M, [[[-2, -18], [2, -18], [0.8, 108], [-0.8, 108]]], 0, 2, fin ? 0.6 : 0, 0); mat(M, 'acier-bleui', 'rond'); anneau(M, 0, 0, 0.1, 7.5, 2, 6, fin); });
  s.ajoute('boule', (M, fin) => { /* une bille moitié argent, moitié noire : la phase */ const n = fin > 1 ? 20 : 8; for (const [nom, a0, a1] of [['argent', 0, PI], ['encre', PI, T]]) { mat(M, nom, nom === 'argent' ? 'satin' : 'mat'); const d = M.n; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const th = PI * j / n, ph = a0 + (a1 - a0) * i / n, v = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)]; M.s(v[0] * 9, v[1] * 9, v[2] * 9, v[0], v[1], v[2], 0); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = d + j * (n + 1) + i; M.t(u, u + 1, u + n + 2); M.t(u, u + n + 2, u + n + 1); } } });
  s.ajoute('manivelle', (M, fin) => { mat(M, 'laiton', 'rond'); cyl(M, 0, 0, 16, -5, 0, fin); cyl(M, 0, 0, 5, 0, 22, fin); cyl(M, 0, 0, 12, 22, 30, fin); mat(M, 'noyer', 'poli'); cyl(M, 11, 0, 4, 0, 18, fin); });
  /* la porte : au revers, les deux spirales (repère de la porte : x depuis la charnière) */
  s.ajoute('porte', (M, fin) => { mat(M, 'noyer', 'poli'); F.plaque(M, [rect(0, -186, 140, 186), rect(12, -172, 128, 172).reverse()], -10, 6, fin ? 2.5 : 0, 0); mat(M, 'bronze', 'mat'); F.plaque(M, [rect(11, -173, 129, 173)], -9, -4, 0, 0); for (const y of [-120, 120]) { mat(M, 'laiton', 'trait'); F.vers(M, F.debout(0, y - 16, 6), () => cyl(M, 0, 0, 5.5, -32, 0, fin)); } });
  for (const nom in SP) s.ajoute('spirale-' + nom, (M, fin) => { const g = SP[nom], pt = (t, dr, z) => { const a = PI / 2 - t * T, r = g.r0 + g.pas * t + (dr || 0); return [r * Math.cos(a), r * Math.sin(a), z]; }; mat(M, 'laiton', 'trait'); const nb = fin > 1 ? 72 : 28;
      for (const dr of [-g.pas / 2]) { const L = []; for (let i = 0; i <= nb * (g.tours + 1); i++) L.push(pt(i / nb, dr, 0)); F.tube(M, L, 0.9, fin > 1 ? 6 : 4); }
      /* une case par mois ; les cases d'éclipse sont marquées : blanc la lune, bleu le soleil */
      for (let i = 0; i < g.n; i++) { const t = i * g.tours / g.n; mat(M, 'laiton-vieux', 'trait'); trait(M, [pt(t, -g.pas / 2, 0.4), pt(t, g.pas / 2, 0.4)], [0, 0, 1], 0.55);
        if (nom === 'saros') { const tm = (i + 0.5) * g.tours / g.n; for (const [lune, dr, m] of [[true, -1.8, 'email-blanc'], [false, 2, 'acier-bleui']]) if (Gq.lunaison(i, lune).ecl) { mat(M, m, 'poli'); trait(M, [pt(tm - 0.006, dr, 0.8), pt(tm + 0.006, dr, 0.8)], [0, 0, 1], 2.8); } } }
      mat(M, 'laiton', 'rond'); anneau(M, 0, 0, 3, 9, -1, 3, fin, 24); });
  for (const nom in SP) s.ajoute('index-' + nom, (M, fin) => { mat(M, 'acier', 'trait'); F.plaque(M, [[[-1.8, -8], [1.8, -8], [1.1, 66], [-1.1, 66]]], 3, 5, fin ? 0.5 : 0, 0); vis(M, 0, 0, 5, 4, 0.4, fin, 'acier'); });
  s.ajoute('curseur-meton', (M, fin) => { mat(M, 'acier-bleui', 'rond'); anneau(M, 0, 0, 1.6, 4.6, 0, 7, fin, 20); });
  s.ajoute('curseur-saros', (M, fin) => { mat(M, 'acier-bleui', 'rond'); anneau(M, 0, 0, 1.6, 4.6, 0, 7, fin, 20); });
  return s; };

const VG = GREC.vue = { t: 0, v: 0.04, s: null, ui: null, porte: true, ouv: PORTE, ec: 0, ecVers: 0, az: -0.12, el: 0.06, cam: { studio: { c: [0, 0, 0], e: 300 } }, annonce: '' };
const placerG = () => { const P = RO.petits, s = VG.s, p = s.parId, ec = VG.ec, a = Gq.angles(VG.t), B = AX.b, E = AX.e, tr = P.tr, R = P.rz, M = P.mul;
  for (const q of s.pieces) { q.m = tr(0, 0, 0); q.vu = true; }
  const zz = (z) => z + (z + 50) * 2.3 * ec, ek = a.e3 + CG.e3, rk = dist('e5', 'k1', Mo.k), K = [E[0] + rk * Math.cos(ek), E[1] + rk * Math.sin(ek)], dec = Gq.fente.e * 1.6, K2 = [K[0] + dec * Math.cos(ek), K[1] + dec * Math.sin(ek)];
  for (const id in ROUES) { const [ax, z] = ROUES[id], q = ax === 'k' ? K : ax === 'k2' ? K2 : AX[ax]; let ang = a[id] + (CG[id] || 0);
    if (id === 'k1') ang = ek + (a.k1 - a.e3); else if (id === 'k2') ang = ek + (a.k2 - a.e3); else if (id === 'e5') ang = a.e5 + (CG.e2 || 0); else if (id === 'e6') ang = a.e6 + (CG.e1 || 0);
    p[id].m = M(tr(q[0], q[1], zz(z)), R(ang)); }
  p.a1.m = M(tr(-Z.b1 * Mo.b1 / 2 + 6 - 60 * ec, B[1], -30), P.ry(PI / 2), R(a.a1)); p.axes.m = tr(0, 0, 0); p.axes.vu = ec < 0.05; p.platine.m = tr(0, 0, zz(-88) + 88); p.caisse.m = tr(0, 0, -190 * ec);
  const zd = 190 * ec; p.cadran.m = tr(B[0], B[1], zd); p['aig-soleil'].m = M(tr(B[0], B[1], 14 + zd * 1.25), R(a.b1 - Gq.soleil0 * D2R)); const lune = a.b3 - a.b1; /* la phase */
  const al = a.b3 - Gq.lune0 * D2R; p['aig-lune'].m = M(tr(B[0], B[1], 19 + zd * 1.35), R(al)); p.boule.m = M(tr(B[0] - Math.sin(al) * 62, B[1] + Math.cos(al) * 62, 26 + zd * 1.35), P.ry(PI + lune));
  p.manivelle.m = M(tr(-HX - 9 - 100 * ec, B[1], -30), P.ry(-PI / 2), R(-a.a1));
  /* la porte et ses spirales */
  const porte = M(tr(HX + 9 + 40 * ec, 0, 12), P.ry(-VG.ouv));
  p.porte.m = porte; const tm = Gq.moisA(VG.t);
  for (const nom in SP) { const g = SP[nom], tours = nom === 'meton' ? modu(-a.n1 / T, g.tours) : modu(a.g1 / T, g.tours), r = g.r0 + g.pas * tours, an = -tours * T, loc = M(porte, tr(g.c[0], g.c[1], 1));
    p['spirale-' + nom].m = loc; p['index-' + nom].m = M(loc, R(an)); p['curseur-' + nom].m = M(loc, tr(-r * Math.sin(an), r * Math.cos(an), 0)); }
  P.placer(s, [-260 - 200 * ec, 300 + 350 * ec, 360]); };
GREC.preparer = () => { if (!VG.s) VG.s = sceneG(); RO.petits.poser(VG.s); };
GREC.pas = (dt) => { const avant = VG.t; VG.t = Math.max(0, VG.t + VG.v * dt); VG.ec += (VG.ecVers - VG.ec) * Math.min(1, dt * 2.5); if (VG.ec < 0.001 && !VG.ecVers) VG.ec = 0; VG.ouv += ((VG.porte ? PORTE : PI) - VG.ouv) * Math.min(1, dt * 3); VG.vers = (VG.vers || 0) + ((VG.spi ? 1 : 0) - (VG.vers || 0)) * Math.min(1, dt * 2.6);
  if (VG.t > avant && VG.v < 0.5) for (const lune of [true, false]) { const j = Gq.prochaine(avant, lune); if (j !== null && j <= VG.t * 365.2422) { VG.annonce = 'Éclipse de ' + (lune ? 'Lune' : 'Soleil') + ' — ' + jour(j); VG.reste = 2.5; if (RO.dire) RO.dire('son', { genre: 'timbre', force: 0.5, hauteur: lune ? 1 : 1.3 }); } }
  if (VG.reste > 0) { VG.reste -= dt; if (VG.reste <= 0) VG.annonce = ''; } };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const jour = (j) => { const d = Gq.date(j); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
GREC.camera = () => { const c = VG.cam, asp = (RO.lp || 1280) / (RO.hp || 800), t = Math.tan(0.21), e = VG.ec, o = (PI - VG.ouv) / (PI - PORTE), d = Math.max((218 + 60 * e) / t, (175 + 110 * o + 190 * e) / t / asp);
  /* vers = 0 : tout l'instrument ; 1 : de face devant les deux spirales de la porte */
  const q = VG.vers || 0, mel = (a, b) => a + (b - a) * q, dp = mel(d, Math.max(208 / t, 118 / t / asp));
  const v = [mel(62 * o, 160), mel(0, -12), mel(-20 + 40 * e, 50)], az = mel(VG.az - 0.55 * e, -0.5 + 0.3 * (VG.az + 0.12)), el = mel(VG.el + 0.2 * e, 0.04 + 0.3 * (VG.el - 0.06)); c.vise = v; c.oeil = [v[0] + Math.sin(az) * Math.cos(el) * dp, v[1] + Math.sin(el) * dp, v[2] + Math.cos(az) * Math.cos(el) * dp]; c.haut = [0, 1, 0]; c.fov = 0.42; c.net = dp; c.ouverture = 0.2; c.echelle = 240; c.interieur = 0.5 * e; const s = c.studio; s.c[0] = 30; s.c[1] = 0; s.c[2] = 0; s.e = 300 + 200 * e; s.chaud = 0.5; return c; };
let n2 = 0;
GREC.rendre = (o) => { if (!VG.s || !VG.s.scene || RO.metal.scene !== VG.s.scene) GREC.preparer(); placerG(); RO.metal.rendre(GREC.camera(), Object.assign({ flou: 1, eclat: 0.95 + 0.5 * VG.ec, eclate: 0 }, o || {}));
  if (VG.ui && !(n2++ % 5)) { const a = Gq.angles(VG.t), phase = modu((a.b3 - a.b1) / -T + Gq.D0 / 360, 1), noms = ['nouvelle lune', 'premier croissant', 'premier quartier', 'lune gibbeuse', 'pleine lune', 'lune décroissante', 'dernier quartier', 'dernier croissant'], jl = Gq.prochaine(VG.t, true), js = Gq.prochaine(VG.t, false), pro = jl < js ? 'Lune le ' + jour(jl) : 'Soleil le ' + jour(js);
    VG.ui.info.textContent = jour(VG.t * 365.2422) + '\n' + noms[Math.round(phase * 8) % 8] + '\n' + (VG.annonce || 'Prochaine éclipse possible\n' + pro); } };
const interfacerG = () => { const u = VG.ui = RO.petits.interface('anticythere'); if (!u) return;
  VG.curseur = u.curseur('Manivelle', (v) => { const x = v * 2 - 1; VG.v = Math.abs(x) < 0.04 ? 0 : Math.sign(x) * 0.005 * Math.pow(400, Math.abs(x)); }, 0.67);
  u.bouton('Jusqu’à l’éclipse', () => { const j = Math.min(Gq.prochaine(VG.t + 0.01, true), Gq.prochaine(VG.t + 0.01, false)); VG.t = j / 365.2422 - 0.004; VG.v = 0.004; VG.curseur.entree.value = '500'; });
  /* « Spirales » : la caméra va les voir sur la porte, et revient (refermer la porte ne montrait qu'un panneau nu sur la moitié du cadran) */
  const bS = u.bouton('Spirales', () => { VG.spi = !VG.spi; bS.classList.toggle('ici', VG.spi); if (VG.spi && VG.ecVers) { VG.ecVers = 0; bE.classList.remove('ici'); } }); VG.spi = false; VG.vers = 0;
  const bE = u.bouton('Éclater', (b) => { VG.ecVers = VG.ecVers ? 0 : 1; b.classList.toggle('ici', !!VG.ecVers); if (VG.ecVers) { VG.spi = false; bS.classList.remove('ici'); } });
  u.bouton('Aujourd’hui', () => { VG.t = 0; VG.v = 0; VG.curseur.entree.value = '500'; VG.spi = false; bS.classList.remove('ici'); }); };
let priseG = null;
GREC.doigt = (type, x, y, id) => { const P = RO.petits, c = VG.cam; if (!c || !c.oeil) return; /* un doigt avant la première image : rien */
  if (type === 'pose') { if (priseG) return; const q = P.ecran(c, -HX - 30, AX.b[1], -30), b = P.ecran(c, AX.b[0], AX.b[1], 0); priseG = { id, x, y, quoi: Math.hypot(x - q[0], y - q[1]) < 60 ? 'manivelle' : Math.hypot(x - b[0], y - b[1]) < RO.hp * 0.3 ? 'roue' : 'regard', c: b, a: Math.atan2(y - b[1], x - b[0]) }; if (priseG.quoi !== 'regard') { priseG.v = VG.v; VG.v = 0; } return; }
  if (!priseG || priseG.id !== id) return; const q = priseG;
  if (type === 'glisse') { if (q.quoi === 'manivelle') VG.t = Math.max(0, VG.t + (q.y - y) / 1200); else if (q.quoi === 'roue') { const a = Math.atan2(y - q.c[1], x - q.c[0]); VG.t = Math.max(0, VG.t + RO.angle(a - q.a) / T); q.a = a; } else { VG.az = borne(VG.az - (x - q.x) / 420, -0.9, 0.7); VG.el = borne(VG.el + (y - q.y) / 420, -0.5, 0.7); } q.x = x; q.y = y; }
  else { if (q.v !== undefined) VG.v = q.v; priseG = null; } };

RO.objets.push({ id: 'anticythere', nom: 'Le calculateur grec',
  creer: () => { VG.s = sceneG(); interfacerG(); },
  entrer: () => { if (!VG.ui) { VG.s = sceneG(); interfacerG(); } priseG = null; GREC.preparer(); if (VG.ui) VG.ui.montrer(true); if (RO.mot) RO.mot('Tourne la grande roue : les années défilent.'); },
  sortir: () => { if (VG.ui) VG.ui.montrer(false); },
  pas: (dt) => GREC.pas(dt), rendre: () => GREC.rendre(), doigt: (t, x, y, id) => GREC.doigt(t, x, y, id) });
}
