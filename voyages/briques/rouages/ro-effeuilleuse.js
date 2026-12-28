/* Le Temps des rouages — l'Effeuilleuse : une cathédrale de rouages dont toute la puissance effeuille UNE marguerite, s'arrête, gênée, puis recolle tout.
   1. Données (le mécanisme, taillé par une graine) et calcul (pur, essayable dans Node : essai-effeuilleuse.mjs). 2. La scène (métal par ro-metal ; fleur, velours et verre
   dessinés ici, dans la même image, avant la profondeur de champ). RO.effeuilleuse ; galerie RO.objets ; sons annoncés : RO.dire('son', { genre, force, hauteur }). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const E = RO.effeuilleuse = {}, PI = Math.PI, T = 2 * PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t, mod = (x, n) => ((x % n) + n) % n;
const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], k: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mel: (a, b, t) => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)] };
/* d'un repère (direction e, face n) à un autre par la plus courte rotation (quaternions) */
const quat = (e, n) => { const x = V.n(e), z = V.n(V.sub(n, V.k(x, V.dot(n, x)))), y = V.x(z, x), t = x[0] + y[1] + z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; } return q; };
const entreDeux = E.entreDeux = (ea, na, eb, nb, t) => { const a = quat(ea, na), b = quat(eb, nb); let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d *= s; let u = 1 - t, v = t * s; if (d < 0.9995) { const th = Math.acos(d); u = Math.sin((1 - t) * th) / Math.sin(th); v = s * Math.sin(t * th) / Math.sin(th); } const q = a.map((x, i) => x * u + b[i] * v), l = Math.hypot(...q), [x, y, z, w] = q.map((c) => c / l);
  return { e: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], n: [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)] }; };
const hasard = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ================= 1. LE MÉCANISME ================= */
/* des « murs » d'engrenages : chacun est un plan (origine, lacet), où les arbres sont parallèles à la normale ; (u, v) dans le plan, w en profondeur */
const MURS = E.MURS = {
  prog: { o: [-352, 500, -46], lacet: 0.12 },
  gauche: { o: [-468, 190, -90], lacet: 0.48, boite: [-290, -300, 140, 500], n: 42, modules: [4, 5, 6.4], z0: -84 },
  droite: { o: [520, 190, -96], lacet: -0.48, boite: [-120, -300, 300, 520], n: 42, modules: [4, 5, 6.4], z0: -84 },
  cime: { o: [60, 1120, -640], lacet: 0, boite: [-840, -240, 840, 460], n: 30, modules: [7, 9, 11], z0: -60 },
  flancG: { o: [-850, 470, -250], lacet: 0.72, boite: [-360, -640, 320, 820], n: 32, modules: [6.4, 8, 10], z0: -60 },
  flancD: { o: [930, 470, -250], lacet: -0.72, boite: [-320, -640, 360, 820], n: 32, modules: [6.4, 8, 10], z0: -60 },
  premierG: { o: [-610, 40, 880], lacet: 0.55, boite: [-340, -330, 90, 380], n: 4, modules: [8.6], z0: 0, seul: true },
  premierD: { o: [690, -10, 850], lacet: -0.55, boite: [-90, -330, 350, 340], n: 4, modules: [7.8], z0: 0, seul: true },
  cave: { o: [0, -335, -10], lacet: 0, boite: [-700, -190, 700, 170], n: 32, modules: [4, 5.5, 7], z0: -60 },
  haut: { o: [-250, 610, -270], lacet: 0.05, boite: [-380, -110, 240, 250], n: 24, modules: [3, 4, 5], z0: -60 },
  bas: { o: [-330, 90, -330], lacet: 0.18, boite: [-280, -250, 210, 220], n: 20, modules: [3.6, 4.5, 6], z0: -60 },
  basD: { o: [400, -10, -310], lacet: -0.2, boite: [-70, -200, 280, 190], n: 14, modules: [3, 4, 5], z0: -40 },
  lointain: { o: [0, 380, -1000], lacet: 0, boite: [-1200, -560, 1200, 900], n: 30, modules: [8, 10, 13], z0: -60, vide: [-260, -500, 560, 220] },
  avantG: { o: [-344, -24, 262], lacet: 0.7, boite: [-250, -230, 70, 210], n: 4, modules: [6.4], z0: 0, seul: true },
  avantD: { o: [512, -176, 236], lacet: -0.66, boite: [-70, -230, 250, 150], n: 4, modules: [5.6], z0: 0, seul: true }
};
const COUCHES = [0, 46, 92];
const monde = E.monde = (mur, u, v, w) => { const M = MURS[mur], c = Math.cos(M.lacet), s = Math.sin(M.lacet); return [M.o[0] + c * u + s * w, M.o[1] + v, M.o[2] - s * u + c * w]; };
const rExt = (p) => p.module * (p.dents / 2 + 1.05);
E.construire = (graine) => {
  const r = hasard(graine * 977 + 11), arbres = [], pieces = [], liaisons = [], renvois = [];
  const arbre = (mur, u, v, rr, matiere) => { const a = { id: 'a' + arbres.length, p: [u, v], z0: 0, z1: 0, r: rr || 6, mur, matiere: matiere || 'acier' }; arbres.push(a); return a; };
  const piece = (a, type, dents, module, z, ep, extra) => { const p = Object.assign({ id: 'p' + pieces.length, arbre: a.id, type, dents, module, z, ep, matiere: type === 'pignon' ? 'laiton-vieux' : 'laiton', mur: a.mur }, extra); pieces.push(p); return p; };
  const mailler = (p, q, sansEntraxe) => liaisons.push({ type: 'engrene', a: p.id, b: q.id, sansEntraxe });
  /* la tête : volant de deux mètres → tambour et pignon 16 → roue 64, roue 60 → pignon 32 de l'arbre à cames. Une came fait un tour par pétale. */
  const vol = arbre('prog', -640, 130, 22); vol.cache = true;
  const tambour = piece(vol, 'tambour', 0, 0, -700, 60, { dents: undefined, forme: { r: 90 } });
  const p16 = piece(vol, 'pignon', 16, 4, -20, 16);
  const inter = arbre('prog', -640 + 4 * (16 + 64) / 2, 130, 7); const g64 = piece(inter, 'roue', 64, 4, -20, 10, { rayons: 6 }); mailler(p16, g64);
  const g60 = piece(inter, 'roue', 60, 3.4, 12, 9, { rayons: 5 }); const d = 3.4 * (60 + 32) / 2;
  const came = arbre('prog', inter.p[0] + d * Math.cos(-0.18), inter.p[1] + d * Math.sin(-0.18), 9); const p32 = piece(came, 'pignon', 32, 3.4, 12, 14); mailler(g60, p32);
  const roots = { prog: g64 };
  /* chaque mur pousse comme un arbre : une roue engrène sur la précédente, ou un second mobile est calé sur le même arbre, dans une autre couche */
  for (const nom in MURS) {
    const M = MURS[nom]; if (!M.n) continue; const [u0, v0, u1, v1] = M.boite, ici = [], axes = [];
    const libre = (u, v, R, couche, sauf) => u - R * 0.4 > u0 && u + R * 0.4 < u1 && v - R * 0.4 > v0 && v + R * 0.4 < v1 && !(M.vide && u + R > M.vide[0] && u - R < M.vide[2] && v + R > M.vide[1] && v - R < M.vide[3]) &&
      ici.every((q) => q === sauf || q.couche !== couche || Math.hypot(u - q.u, v - q.v) > R + q.R + 3) && ici.every((q) => q.couche !== couche || q === sauf || Math.hypot(u - q.u, v - q.v) > R + 8) && axes.every((a) => a === sauf?.a || Math.hypot(u - a.p[0], v - a.p[1]) > R * (M.seul ? 0 : 0.34) + 8);
    const inscrire = (a, p, couche) => ici.push({ a, p, u: a.p[0], v: a.p[1], R: rExt(p), couche });
    const prendre = () => (M.modules[Math.floor(r() * M.modules.length)]);
    { const m = prendre(), z = M.seul ? 44 : 48, a = arbre(nom, (u0 + u1) / 2 + (nom === 'lointain' ? -620 : M.seul ? -40 : 0), (v0 + v1) / 2 + (nom === 'lointain' ? 300 : M.seul ? -30 : 0), M.seul ? 16 : 7); axes.push(a); const p = piece(a, 'roue', z, m, M.z0, M.seul ? 30 : 11, { rayons: 5 }); inscrire(a, p, 0); renvois.push([roots.prog, p]); roots[nom] = p; }
    let essais = 0, fait = 1;
    while (fait < M.n && essais++ < M.n * 260) {
      const q = ici[Math.floor(ici.length * Math.pow(r(), M.seul ? 1 : 0.7))];
      const composes = ici.filter((x) => x.a === q.a);
      if (r() < 0.3 && composes.length === 1 && !M.seul) { /* un second mobile sur le même arbre */
        const couche = (q.couche + 1 + Math.floor(r() * 2)) % 3, m = prendre(), z = r() < 0.6 ? 8 + Math.floor(r() * 9) : 24 + Math.floor(r() * 40), type = z < 18 ? 'pignon' : 'roue', R = m * (z / 2 + 1.05);
        if (!ici.every((x) => x.couche !== couche || Math.hypot(q.u - x.u, q.v - x.v) > R + x.R + 3)) continue;
        const p = piece(q.a, type, z, m, M.z0 + COUCHES[couche], type === 'pignon' ? 18 : 9, type === 'roue' ? { rayons: 3 + Math.floor(r() * 4) } : {}); inscrire(q.a, p, couche); fait++; continue; }
      const m = q.p.module, gros = r(), z = M.seul ? 22 + Math.floor(r() * 30) : gros < 0.22 ? 8 + Math.floor(r() * 10) : gros < 0.75 ? 20 + Math.floor(r() * 30) : 48 + Math.floor(r() * 46), R = m * (z / 2 + 1.05), dist = m * (q.p.dents + z) / 2, an = r() * T, u = q.u + Math.cos(an) * dist, v = q.v + Math.sin(an) * dist;
      if (!libre(u, v, R, q.couche, q)) continue;
      const a = arbre(nom, u, v, M.seul ? 14 : Math.min(8, Math.max(3.5, R * 0.07))), type = z < 18 ? 'pignon' : 'roue';
      const p = piece(a, type, z, m, q.p.z, type === 'pignon' ? Math.max(16, q.p.ep * 1.4) : M.seul ? 28 : Math.max(8, q.p.ep > 14 ? 10 : q.p.ep), type === 'roue' ? { rayons: z > 50 ? 6 : z > 30 ? 5 : 4, matiere: r() < 0.22 ? 'laiton-vieux' : r() < 0.06 ? 'acier' : 'laiton' } : {});
      axes.push(a); inscrire(a, p, q.couche); mailler(q.p, p); fait++; }
  }
  /* les murs sont reliés par des renvois à arbres inclinés (coniques) : le rapport est celui des dents */
  for (const [a, b] of renvois) mailler(a, b, true);
  for (const a of arbres) { const L = pieces.filter((p) => p.arbre === a.id); if (!L.length) continue; a.z0 = Math.min(...L.map((p) => p.z - p.ep / 2)) - 16; a.z1 = Math.max(...L.map((p) => p.z + p.ep / 2)) + 14; }
  vol.z0 = -740; vol.z1 = 20;
  /* les cames du programme : leur contour EST le geste (un tour par pétale) */
  const cames = ['approche', 'course', 'pince'].map((quoi, k) => { const contour = []; for (let i = 0; i < 180; i++) { const g = E.geste(i / 180); contour.push(30 + 24 * (quoi === 'approche' ? g.prise : quoi === 'course' ? g.porte : 1 - g.ouvert)); }
    return piece(came, 'came', undefined, undefined, 30 + 13 * k, 8, { id: 'came-' + quoi, forme: { contour }, matiere: k === 1 ? 'acier' : 'laiton' }); });
  came.z1 = 74;
  liaisons.push({ type: 'poids', tambour: tambour.id, r: 90, brins: 1, x: 0, y0: 0, z: 0, course: 1e9 });
  return { nom: 'effeuilleuse', arbres, pieces, liaisons, cadrans: [], bati: [], battement: 1, volant: vol.id, came: came.id, cames: cames.map((c) => c.id) };
};
/* les rapports viennent du moteur : angle(x) = angle de calage + k·x, x en tours de volant */
E.rapports = (meca) => { const m = RO.moteur.creer(meca), o = {}; const ref = m.rapport(meca.volant);
  for (const p of meca.pieces) { const q = m.rapport(p.arbre); o[p.id] = [m.angle(p.id), q ? T * (q[0] / q[1]) / (ref[0] / ref[1]) : 0]; }
  o.arbres = {}; for (const a of meca.arbres) { const q = m.rapport(a.id); o.arbres[a.id] = q ? (q[0] / q[1]) / (ref[0] / ref[1]) : 0; } o.moteur = m; return o; };

/* ================= le programme ================= */
const MOTS = E.MOTS = ['un peu', 'beaucoup', 'passionnément', 'à la folie', 'pas du tout'];
const TOURS_S = E.TOURS_S = 0.25; // le volant : un tour en quatre secondes
E.D = 128 / 15; // secondes par pétale : 2 tours 2/15 de volant font un tour de came
const R_ = E.D / 1.2, GENE = E.GENE = 17, REPOS = E.REPOS = 15, CHOIX = [13, 16, 21, 17, 14, 18, 19, 15];
E.petales = (graine, cycle) => { let n = CHOIX[mod(graine, 3)]; const r = hasard(graine * 131 + 7); for (let c = 1; c <= cycle; c++) { let q, k = 0; do q = CHOIX[Math.floor(r() * CHOIX.length)]; while ((q - 1) % 5 === (n - 1) % 5 && k++ < 40); n = q; } return n; };
E.duree = (n) => n * E.D + GENE + n * R_ + REPOS;
/* état au temps tau (secondes de machine, à la vitesse nominale) : tout s'en déduit, dans les deux sens */
E.etat = (graine, tau) => { let c = 0, t0 = 0, x0 = 0; tau = Math.max(0, tau); let n = E.petales(graine, 0);
  while (tau >= t0 + E.duree(n)) { t0 += E.duree(n); x0 += (n * E.D - n * R_ * 1.2 + REPOS * 0.3) * TOURS_S; c++; n = E.petales(graine, c); }
  const t = tau - t0, T1 = n * E.D, T2 = T1 + GENE, T3 = T2 + n * R_, o = { cycle: c, n, t, mot: MOTS[(n - 1) % 5] };
  if (t < T1) { o.phase = 'effeuille'; o.i = Math.floor(t / E.D); o.u = t / E.D - o.i; o.otes = o.i + (o.u >= DETACHE ? 1 : 0); o.x = x0 + t * TOURS_S; o.vitesse = 1; }
  else if (t < T2) { o.phase = 'gene'; o.g = t - T1; o.i = n - 1; o.u = 0.999999; o.otes = n; /* le volant finit sur sa lancée ; à 5 s une roue recule d'un cran ; à 14 s elle se ravise */
    o.x = x0 + T1 * TOURS_S - 0.03 * lisse(4.6, 4.8, o.g) - 0.032 * lisse(14, 17, o.g); o.vitesse = o.g < 14 ? 0 : -0.4; }
  else if (t < T3) { const q = (t - T2) / R_, k = Math.min(n - 1, Math.floor(q)); o.phase = 'recolle'; o.i = n - 1 - k; o.u = 1 - (q - k); o.otes = o.i + (o.u >= DETACHE ? 1 : 0); o.colles = k + (o.u < DETACHE ? 1 : 0); o.x = x0 + (T1 - (t - T2) * 1.2) * TOURS_S - 0.062; o.vitesse = -1.2; }
  else { o.phase = 'repos'; o.g = t - T3; o.i = 0; o.u = 0; o.otes = 0; o.x = x0 + (T1 - n * R_ * 1.2 + o.g * 0.3) * TOURS_S - 0.062 * (1 - lisse(0, REPOS, o.g)); o.vitesse = 0.3; o.tour = lisse(7, 14.5, o.g); o.prochain = E.petales(graine, c + 1); }
  return o; };

/* ================= le geste ================= */
const DETACHE = E.DETACHE = 0.47;
/* u ∈ [0,1] sur un pétale : prise (0 = au repos, 1 = sur la fleur), porte (0 = fleur, 1 = coussin), pose, ouverture de la pince */
E.geste = (u) => {
  const prise = lisse(0.02, 0.2, u) * 0.86 - 0.07 * (lisse(0.2, 0.235, u) - lisse(0.245, 0.29, u)) + 0.14 * lisse(0.29, 0.34, u);
  const tire = lisse(0.37, DETACHE, u), porte = lisse(0.5, 0.77, u), pose = lisse(0.74, 0.83, u), leve = lisse(0.87, 0.94, u), retour = lisse(0.9, 1, u);
  const ouvert = 1 - lisse(0.33, 0.37, u) + lisse(0.83, 0.87, u);
  return { prise: prise * (1 - lisse(0.47, 0.6, u)), tire, porte, pose, leve, retour, ouvert }; };

if (RO.formes) scene();
/* ================= 2. LA SCÈNE ================= */
function scene() {
const F = RO.formes, N = F.FINIS;
if (!F.surmesure) F.surmesure = (M, o, fin) => o.dessin(M, fin);
const FL = [112, 222, 0], NF = V.n([0.02, 0.24, 0.97]), FX = V.n(V.x([0, 1, 0], NF)), FY = V.x(NF, FX), PHI0 = 2.45, RC = 25, LP = 74;
const CO = [-222, 4, 72], NC = V.n([0, 0.9, 0.44]), CF = V.x([1, 0, 0], NC); // coussin : centre, dessus, vers l'avant
const CA = 172, CB = 122, CH = 46, coussinH = (X, Z) => { const b = Math.max(0, (1 - X * X * X * X) * (1 - Z * Z * Z * Z)), dx = X * CA - 14, dz = Z * CB, rr = Math.hypot(dx, dz), a = Math.atan2(dz, dx); /* le bouton creuse le milieu, des plis rayonnent */
  return CH * Math.pow(b, 0.42) * (1 - 0.3 * Math.exp(-rr * rr / 700)) + 1.8 * Math.pow(Math.abs(Math.sin(a * 6 + 0.7 * Math.sin(a * 3))), 0.35) * Math.exp(-rr * rr / 2600) - 3 * Math.exp(-rr * rr / 2600) + 2.4 * Math.sin(a * 17) * lisse(0.55, 0.85, Math.max(Math.abs(X), Math.abs(Z))) * Math.sqrt(b); };
const surCoussin = (a, rr, sur) => { const x = 14 + Math.cos(a) * rr, z = Math.sin(a) * rr, h = coussinH(x / CA, z / CB) + (sur || 0); return V.add(V.add(V.add(CO, [x, 0, 0]), V.k(CF, z)), V.k(NC, h)); };
const EPAULE = [-296, 446, 16], L1 = 236, L2 = 224, OUTIL = 148;
const S = E.vue = { graine: 1, tau: 0, lancee: 0, t: 0, pret: false, cam: { oeil: [0, 0, 1000], vise: [0, 0, 0], fov: 0.5, studio: { c: [0, 250, 0], e: 640, chaud: 0.42 }, echelle: 170 }, main: null, plan: -1, tPlan: 0, chatouille: 0, souffle: null, offre: null, plans: null, fige: null, dit: {} };
/* les gestes, dits avec les genres que ro-sons sait faire */
const SONS = { prise: 'clic', pose: 'petale', volet: 'declic', recul: 'accroche', toux: 'retombee', tape: 'clic', souffle: 'petale', corde: 'ressort' };
const son = (genre, force, hauteur) => RO.dire && RO.dire('son', { genre: SONS[genre] || genre, force: force === undefined ? 0.4 : force, hauteur: hauteur || 1 });

/* ---- la fleur ---- */
const dirFleur = (a) => V.add(V.k(FX, Math.cos(a)), V.k(FY, Math.sin(a)));
const surFleur = (a, k, tr) => { const e = dirFleur(a + (tr || 0)), p = V.add(V.add(FL, V.k(e, RC * 0.82)), V.k(NF, -3 - (k % 2) * 2.6)); return { B: p, e: V.n(V.add(e, V.k(NF, (k % 2 ? -0.12 : 0.02)))), n: NF, courbe: -0.1 + 0.03 * ((k * 7) % 3), k }; };
const angleDe = (et, i) => { const pas = T / et.n; let rot; if (et.phase === 'repos') rot = 0; else rot = -(Math.max(0, et.i - 1) + (et.i > 0 ? lisse(0, 0.14, et.u) : 0)) * pas; return PHI0 + i * pas + rot; };
const travers = (et, i) => (i === 3 && et.phase === 'recolle' ? 0.25 : i === 3 && et.phase === 'repos' ? 0.25 : 0);
const rangee = (et, i) => surCoussin(T * i / et.n + 0.2, 24, 7);
const couche = (et, i) => { const a = T * i / et.n + 0.2, B = rangee(et, i), Q = surCoussin(a, 24 + LP * 0.92, 6), e = V.n(V.sub(Q, B)); return { B, e, n: V.n(V.sub(NC, V.k(e, V.dot(NC, e)))), courbe: 0.035, k: i }; };
/* la pince : place du bout, direction, ouverture ; et le pétale qu'elle tient */
const bout = (et) => { const u = et.u, g = E.geste(u), i = et.i, repos = [-44, 374, 46];
  const sf = surFleur(PHI0, i, 0), G = V.add(sf.B, V.add(V.k(sf.e, 13), V.k(sf.n, 4))), tire = V.add(G, V.add(V.k(sf.e, 17), V.k(sf.n, 9))), a = T * i / et.n + 0.2, P = surCoussin(a, 30, 5);
  let p = V.mel(repos, V.add(G, V.k([-0.25, 0.9, 0.35], 4)), g.prise / 1); if (u >= 0.34) p = V.mel(G, tire, g.tire);
  if (u >= 0.5) { p = V.mel(tire, V.add(P, [0, 62, 0]), g.porte); p[1] += 74 * Math.sin(PI * g.porte); p[2] += 40 * Math.sin(PI * g.porte); p = V.mel(p, P, g.pose); }
  if (u >= 0.87) { p = V.mel(P, V.add(P, [0, 70, 6]), g.leve); p = V.mel(p, repos, g.retour); }
  let al = -0.62; al = mel(al, -0.86, g.prise); al = mel(al, -0.86, g.tire); al = mel(al, -1.34, g.porte); al = mel(al, -0.62, g.retour);
  if (et.phase === 'recolle' && u > 0.26 && u < 0.36) { const tape = Math.abs(Math.sin((0.36 - u) / 0.1 * PI * 2)); p = V.add(p, V.k([-0.2, 0.55, 0.8], 7 * tape)); }
  if (et.phase === 'gene') { /* elle reste en l'air, au-dessus du cœur nu ; puis son bout retombe un peu */ const k = lisse(0, 1.4, et.g) * (1 - lisse(14.5, 17, et.g)), air = [58 + 3 * Math.sin(et.g * 38) * (et.g > 6.4 && et.g < 7.2 ? 1 : 0), 322 - 34 * lisse(9.5, 12, et.g), 44]; p = V.mel(p, air, k); al = mel(al, -0.8 - 0.55 * lisse(9.5, 12, et.g), k); }
  return { p, al, ouvert: g.ouvert, g }; };
/* le pétale de la pince, ou celui qu'on lui offre */
const tenu = (et, b) => { const u = et.u, i = et.i, pas = T / et.n; if (u < DETACHE) { const s = surFleur(PHI0 + (et.phase === 'repos' ? i * pas : 0), i, 0); if (u > 0.37) { const k = b.g.tire; s.courbe += 0.42 * k; s.B = V.add(s.B, V.k(s.e, 9 * k * k)); } return s; }
  if (u >= 0.84) return couche(et, i);
  const sf = surFleur(PHI0, i, 0), chute = lisse(DETACHE, DETACHE + 0.14, u), bal = Math.exp(-Math.max(0, u - DETACHE) * 9) * Math.sin((u - DETACHE) * 62) * 0.55, pend = V.n([0.3 * bal + 0.34, -1, 0.1]), c = couche(et, i), k = lisse(0.74, 0.84, u);
  const d = entreDeux(sf.e, NF, pend, [0.1, 0.25, 0.96], chute), o = entreDeux(d.e, d.n, c.e, c.n, lisse(0.6, 0.75, u)) /* il se couche avant d'arriver au velours */, B = V.sub(b.p, V.k(o.e, 5 * (1 - k)));
  return { B: V.mel(B, c.B, k * k), e: o.e, n: o.n, courbe: 0.16 * (1 - k) + 0.035 * k, k: i }; };
E.petalesPoses = () => S.petales;
const composer = (et) => { const P = [], b = bout(et), n = et.n, pas = T / n;
  for (let i = 0; i < n; i++) { if (S.souffle && S.souffle.i === i) { P.push(S.souffle.pose); continue; }
    if (et.phase === 'repos') { const s = surFleur(PHI0 + i * pas, i, travers(et, i)); s.ou = 'fleur'; P.push(s); continue; }
    if (i === et.i && et.phase !== 'gene') { const s = tenu(et, b); if (et.phase === 'recolle' && et.u < DETACHE) { const t = surFleur(angleDe(et, i), i, travers(et, i) * (1 - lisse(0.3, 0.4, et.u))); t.courbe = s.courbe; if (travers(et, i)) { const q = surFleur(angleDe(et, i), i, travers(et, i)); t.B = q.B; t.e = q.e; } t.ou = 'pince'; P.push(t); } else { if (et.u < 0.37) { const q = surFleur(angleDe(et, i), i, 0); q.ou = 'fleur'; P.push(q); } else { s.ou = 'pince'; P.push(s); } } continue; }
    const ote = et.phase === 'gene' || (et.phase === 'effeuille' ? i < et.i : i < et.i);
    if (ote) { const s = couche(et, i); s.ou = 'coussin'; P.push(s); } else { const s = surFleur(angleDe(et, i), i, travers(et, i)); s.ou = 'fleur'; P.push(s); } }
  S.petales = P; S.bout = b; return P; };

/* ================= les pièces de métal de la scène ================= */
const M34 = (x, y, z, o) => [x[0], y[0], z[0], o[0], x[1], y[1], z[1], o[1], x[2], y[2], z[2], o[2]];
const entre = (A, B, avant) => { const x = V.n(V.sub(B, A)); let z = avant || [0, 0, 1]; z = V.n(V.sub(z, V.k(x, V.dot(z, x)))); return M34(x, V.x(z, x), z, A); };
let LOIN = false; /* de très loin, et pour les ombres : quatre pans, un point sur trois, pas de clous */
const tube = (M, pts, r, n, plat) => F.tube(M, LOIN && pts.length > 6 ? pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1) : LOIN && pts.length === 3 ? [pts[0], pts[2]] : pts, r, LOIN ? 4 : n, false, plat);
const boule = (M, x, y, z, r, fin) => { if (!LOIN) F.boule(M, x, y, z, r, fin); };
const mat = (M, n, fi) => { M.mat = F.mat(n); M.fini = fi === undefined ? N.trait : N[fi]; };
const sur = []; // pièces faites ici : { id, c, R, ep, dessin, pose }
const ajoute = (id, c, R, dessin, pose) => sur.push({ id, c, R, dessin, pose });
/* le bras et la pince */
const membre = (L, r0, r1) => (M, fin) => { mat(M, 'laiton', 'geneve'); F.pont(M, { points: [{ p: [0, 0], r: r0, vis: r0 * 0.36 }, { p: [L * 0.5, r0 * 0.5], r: r1 * 0.75 }, { p: [L, 0], r: r1, vis: r1 * 0.36 }], liens: [[0, 1], [1, 2]], ep: 10, taille: 0.6 }, fin); mat(M, 'acier'); tube(M, [[0, -r0 * 0.3, 9], [L * 0.5, -r0 * 0.12, 9], [L, -r1 * 0.3, 9]], 3.4, fin > 0 ? 12 : 7); };
ajoute('bras', EPAULE, L1, membre(L1, 38, 27)); ajoute('avant-bras', EPAULE, L2, membre(L2, 27, 17));
for (const [id, R] of [['joint0', 44], ['joint1', 33], ['joint2', 20]]) ajoute(id, EPAULE, R, (M, fin) => { mat(M, 'acier', 'rond'); F.revolution(M, [[0, 17, 0], [R * 0.3, 16, 0], [R * 0.34, 12, 1], [R * 0.62, 12, 0], [R * 0.7, 9, 1], [R * 0.7, -9, 0], [0, -9, 0]], fin > 1 ? 56 : 28); mat(M, 'laiton', 'rond'); F.roue(M, { dents: Math.round(R * 1.1), module: R / Math.round(R * 1.1) * 2, ep: 6, rayons: 0 }, Math.max(0, Math.min(1, fin))); });
for (const s of [1, -1]) ajoute('mors' + s, EPAULE, OUTIL, (M, fin) => { const n = fin > 0 ? 14 : 8; mat(M, 'argent', 'trait'); tube(M, F.lisser([[0, 5 * s, 0], [40, 9 * s, 0], [84, 7.5 * s, 0], [122, 3.6 * s, 0], [OUTIL - 12, 1.3 * s, 0], [OUTIL, 0.5 * s, 0]], 4), (t) => mel(6.4, 0.9, Math.pow(t, 0.85)), n, 0.75); mat(M, 'laiton', 'rond'); boule(M, 46, 9.5 * s, 0, 3.4, fin); });
ajoute('mors-vis', EPAULE, 60, (M, fin) => { mat(M, 'laiton'); tube(M, [[2, 0, 0], [44, 0, 0]], 9, fin > 0 ? 20 : 10, 0.6); tube(M, [[30, -18, 3], [30, 18, 3]], 2.2, 8); mat(M, 'or', 'rond'); for (const y of [-19, 19]) boule(M, 30, y, 3, 5.4, fin); F.vis(M, 14, 0, 6, 5, fin, 0.6); });
/* les bielles : des cames au bras */
for (let k = 0; k < 3; k++) { ajoute('bielle' + k, EPAULE, 240, (M, fin) => { mat(M, 'acier'); tube(M, [[0, 0, 0], [0.5, 0, 0], [1, 0, 0]], 3.6, fin > 0 ? 12 : 7); });
  for (const e of ['a', 'b']) ajoute('oeil' + k + e, EPAULE, 9, (M, fin) => { mat(M, 'laiton', 'rond'); F.revolution(M, [[0, 9, 0], [3, 8.5, 0], [3.6, 6, 1], [7.5, 6, 0], [8.4, 4.5, 1], [8.4, -5, 0], [0, -5, 0]], fin > 1 ? 32 : 16); });
  ajoute('suiveur' + k, EPAULE, 70, (M, fin) => { mat(M, k === 1 ? 'acier' : 'laiton'); F.pont(M, { points: [{ p: [0, 0], r: 9, vis: 4 }, { p: [62, 0], r: 7 }], ep: 6, taille: 0.55 }, fin); mat(M, 'rubis', 'poli'); boule(M, 30, -6, 0, 5, fin); }); }
/* la nef : des arcs brisés en faisceaux de nervures, des colonnes tournées, des pendentifs */
const ogive = (xg, xd, y0, ya, z) => { /* arc brisé : deux arcs de cercle qui se coupent en pointe */ const w = xd - xg, k = 0.86, am = Math.acos(1 - 1 / (2 * k)), L = []; for (let i = 0; i <= 40; i++) { const g = i <= 20, q = (g ? i : 40 - i) / 20 * am, dx = w * k * (1 - Math.cos(q)); L.push([g ? xg + dx : xd - dx, y0 + (ya - y0) * Math.sin(q) / Math.sin(am), z]); } return L; };
const colonne = (M, x, z, y0, y1, r, fin) => { const n = fin > 1 ? 32 : fin > 0 ? 18 : LOIN ? 5 : 9, H = y1 - y0, P = [[0, H + 6, 0], [r * 1.5, H + 4, 1], [r * 1.7, H - 4, 0], [r * 1.1, H - 9, -0.6], [r * 1.25, H - 16, 0.6], [r, H - 22, 0]]; for (const k of [0.72, 0.42]) P.push([r, H * k + 9, 0], [r * 1.55, H * k + 6, 1], [r * 1.55, H * k - 4, 0.5], [r * 1.05, H * k - 9, -0.6]); P.push([r * 1.05, 30, 0], [r * 1.6, 24, 1], [r * 1.3, 14, -0.6], [r * 2, 8, 1], [r * 2.1, 0, 0], [0, 0, 0]); F.vers(M, F.debout(x, y0, z), () => F.revolution(M, P, n, { vif: 0.7 })); };
const travee = (id, xg, xd, y0, y1, ya, z, r) => { const c = [(xg + xd) / 2, y1, z], rel = (p) => V.sub(p, c);
  for (const [cote, x] of [['g', xg], ['d', xd]]) ajoute(id + cote, [x, (y0 + y1) / 2, z], (y1 - y0) / 2 + 20, (M, fin) => { mat(M, r > 20 ? 'argent' : 'acier'); colonne(M, 0, 0, -(y1 - y0) / 2, (y1 - y0) / 2, r, fin); mat(M, 'argent'); for (const dx of [-r * 1.7, r * 1.7]) tube(M, [[dx, -(y1 - y0) / 2, -4], [dx, 0, -4], [dx, (y1 - y0) / 2, -4]], r * 0.34, fin > 0 ? 10 : 6); });
  ajoute(id + 'a', c, (xd - xg) / 2 + 30, (M, fin) => { const q = fin > 0 ? 14 : 8; for (const [d, rr, m, dz] of [[0, r * 0.8, 'argent', 0], [r * 1.9, r * 0.36, 'argent', 6], [-r * 1.3, r * 0.3, 'argent', 8]]) { mat(M, m); tube(M, ogive(xg + d, xd - d, y1, ya - d * 1.4, z + dz).map(rel), rr, q); }
      const G = ogive(xg + r * 1.9, xd - r * 1.9, y1, ya - r * 2.7, z + 6); mat(M, 'argent'); for (const k of [6, 13, 27, 34]) { const a = G[k]; tube(M, [a, [a[0], a[1] - r * 2.6, a[2]]].map(rel), r * 0.24, 8); mat(M, 'acier', 'rond'); const p = rel(a); F.vers(M, F.debout(p[0], p[1] - r * 2.6, p[2]), () => F.revolution(M, [[0, 0, 0], [r * 0.5, -r * 0.2, 1], [r * 0.28, -r * 0.7, 0], [0, -r * 1.6, 0]], 12)); mat(M, 'argent'); }
      for (let k = 2; k < 39; k += 4) { const a = ogive(xg, xd, y1, ya, z)[k]; mat(M, 'laiton', 'rond'); const p = rel(a); boule(M, p[0], p[1], p[2] + r * 0.8, r * 0.3, fin); }
      /* le quadrilobe au sommet */ mat(M, 'argent'); const s = rel([c[0], ya - r * 7, z + 4]); for (let j = 0; j < 4; j++) { const L = []; for (let i = 0; i <= 12; i++) { const a = j * PI / 2 - 2.2 + 4.4 * i / 12; L.push([s[0] + Math.cos(j * PI / 2) * r * 1.2 + Math.cos(a) * r * 1.1, s[1] + Math.sin(j * PI / 2) * r * 1.2 + Math.sin(a) * r * 1.1, s[2]]); } tube(M, L, r * 0.22, 8); } }); };
travee('t1', -96, 322, -110, 372, 612, -118, 13); travee('t2', -392, 92, -170, 440, 735, -300, 15); travee('t3', 150, 650, -170, 430, 730, -295, 15); travee('t4', -300, 470, -200, 540, 960, -640, 19); travee('t5', -900, -240, -250, 560, 1090, -790, 26); travee('t6', 430, 1110, -250, 560, 1090, -795, 26);
travee('t7', -250, 330, 330, 940, 1420, -760, 22); travee('t8', -760, -260, 300, 880, 1280, -900, 24); travee('t9', 340, 860, 300, 880, 1280, -900, 24);
travee('h1', -340, 540, -150, 1000, 1760, -430, 24); travee('h2', -900, -360, -300, 800, 1420, -310, 22); travee('h3', 560, 1110, -300, 800, 1420, -315, 22); travee('h4', -560, 760, -300, 1260, 2120, -860, 28);
/* la crypte sous la table : la nef ne repose sur rien qu'on voie */
for (let i = 0; i < 4; i++) travee('k' + i, -860 + i * 440, -480 + i * 440, -780, -360, -135, 130, 12);
/* les nervures de la voûte, d'une travée à l'autre */
for (const [i, a, b, c, rr] of [[0, [-340, 1000, -430], [-250, 1560, -640], [100, 1610, -860], 11], [1, [540, 1000, -430], [450, 1560, -640], [100, 1610, -860], 11], [2, [-900, 800, -310], [-760, 1400, -600], [-560, 1260, -860], 12], [3, [1110, 800, -315], [960, 1400, -600], [760, 1260, -860], 12], [4, [-340, 1000, -430], [100, 1520, -430], [540, 1000, -430], 8]]) { const o = V.mel(V.mel(a, c, 0.5), b, 0.5); ajoute('nerv' + i, o, 620, (M, fin) => { const L = []; for (let j = 0; j <= 30; j++) { const t = j / 30; L.push(V.sub(V.mel(V.mel(a, b, t), V.mel(b, c, t), t), o)); } mat(M, 'argent'); tube(M, L, rr, fin > 0 ? 12 : 7); mat(M, 'laiton', 'rond'); for (let j = 3; j < 30; j += 6) boule(M, L[j][0], L[j][1], L[j][2] + rr, rr * 0.8, fin); }); }
travee('f1', -640, -292, -120, 560, 800, 10, 11); travee('f2', 352, 690, -120, 505, 760, -30, 11);
/* les montants des murs, couverts de bagues */
for (const [i, x, z, y0, y1, r] of [[0, -438, -10, -110, 720, 9], [1, -345, -175, -110, 330, 7], [3, 424, 30, -110, 640, 10], [4, 505, -100, -110, 560, 8], [5, -560, 110, -110, 620, 11], [7, -228, -250, -110, 600, 8]]) ajoute('montant' + i, [x, (y0 + y1) / 2, z], (y1 - y0) / 2, (M, fin) => { mat(M, i % 2 ? 'laiton' : 'acier'); colonne(M, 0, 0, -(y1 - y0) / 2, (y1 - y0) / 2, r, fin); });
/* les traverses et les bielles horizontales */
for (const [i, A, B, r] of [[0, [318, 120, -60], [640, 140, 40], 9], [1, [-560, 330, 30], [-260, 340, -200], 6], [2, [360, 40, -20], [620, 10, 60], 7], [3, [-640, -88, 40], [640, -88, 40], 8]]) ajoute('traverse' + i, V.mel(A, B, 0.5), Math.hypot(...V.sub(B, A)) / 2, (M, fin) => { const h = Math.hypot(...V.sub(B, A)) / 2; mat(M, 'acier'); F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, 0, 0], () => F.revolution(M, [[0, h, 0], [r * 1.5, h, 1], [r * 1.6, h - 16, 0], [r, h - 20, -0.5], [r, -h + 20, 0], [r * 1.6, -h + 16, 1], [r * 1.5, -h, 0], [0, -h, 0]], fin > 0 ? 24 : 12)); }, () => entre(V.mel(A, B, 0.5), B));
/* le plateau : la table, le tourne-fleur, la goulotte du compteur */
ajoute('table', [0, -122, 40], 660, (M, fin) => { mat(M, 'acier', 'trait'); F.socle(M, { boite: [-640, -40, 640, -10], z0: -260, z1: 170 }); mat(M, 'laiton', 'rond'); for (let i = 0; i < 15; i++) boule(M, -600 + i * 86, -22, 178, 7, fin); });
ajoute('plateau', [112, -70, -8], 130, (M, fin) => { const n = fin > 1 ? 96 : 56; F.vers(M, F.debout(0, 0, 0), () => { mat(M, 'acier', 'rond'); F.revolution(M, [[0, 14, 0], [62, 14, 0], [66, 10, 1], [66, 2, 0], [80, 0, -0.6], [96, -2, 0], [100, -8, 1], [100, -18, 0], [88, -20, -0.7], [88, -44, 0], [108, -48, 1], [108, -62, 0], [0, -62, 0]], n); mat(M, 'laiton', 'rond'); F.revolution(M, [[66, 15.5, 0.8], [72, 15.5, 0.4], [74, 9, 0]], n); }); mat(M, 'laiton'); for (let i = 0; i < 18; i++) { const a = T * i / 18; boule(M, Math.cos(a) * 94, -13, Math.sin(a) * 94, 5, fin); } });
ajoute('selle', [-222, -74, 68], 200, (M, fin) => { mat(M, 'acier', 'rond'); F.vers(M, F.debout(0, 0, 0), () => F.revolution(M, [[0, 30, 0], [150, 30, 0], [156, 25, 1], [156, 16, 0], [130, 12, -0.6], [130, -20, 0], [164, -24, 1], [164, -36, 0], [0, -36, 0]], fin > 1 ? 96 : 56)); });
/* le volant de deux mètres */
const VOL = [540, 830, -780];
ajoute('volant', VOL, 1000, (M, fin) => { const n = fin > 0 ? 120 : 72; mat(M, 'acier', 'rond'); F.revolution(M, [[880, 30, 0], [900, 45, 1], [975, 45, 0], [1000, 28, 1], [1000, -28, 0], [975, -45, 1], [900, -45, 0], [880, -30, 0], [880, 30, 0]], n); mat(M, 'laiton', 'rond'); F.revolution(M, [[872, 12, 0], [884, 34, 1], [896, 34, 0]], n);
  for (let k = 0; k < 6; k++) { mat(M, 'acier'); const a = T * k / 6, L = []; for (let i = 0; i <= 10; i++) { const t = i / 10, rr = 110 + 780 * t, b = a + 0.3 * Math.sin(PI * t); L.push([Math.cos(b) * rr, Math.sin(b) * rr, 0]); } tube(M, L, (t) => 46 - 18 * t, 12, 0.6); mat(M, 'laiton', 'rond'); boule(M, Math.cos(a) * 938, Math.sin(a) * 938, 46, 24, fin); }
  mat(M, 'laiton', 'rond'); F.revolution(M, [[0, 90, 0], [60, 86, 0], [70, 60, 1], [140, 55, 0], [150, 40, 1], [150, -40, 0], [0, -40, 0]], 48); });
/* deux contrepoids à chaîne, qui descendent quand la machine effeuille et remontent quand elle recolle */
for (const [i, x, z, h] of [[0, 366, 22, 240], [1, -402, -70, 560]]) { ajoute('chaine' + i, [x, h + 190, z], 200, (M, fin) => { mat(M, 'acier', 'poli'); F.chaine(M, { p: [0, 0], y0: -200, y1: 210, maille: 13 }, Math.min(fin, 1)); }, () => [1, 0, 0, x, 0, 1, 0, h + 190 - S.poids * (i ? -1 : 1), 0, 0, 1, z]);
  ajoute('poids' + i, [x, h - 60, z], 70, (M, fin) => { mat(M, 'laiton'); F.poids(M, { p: [0, 0], y: 50, r: 26, h: 80 }, fin); }, () => [1, 0, 0, x, 0, 1, 0, h - 60 - S.poids * (i ? -1 : 1), 0, 0, 1, z]); }
/* le clapet qui tousse */
ajoute('clapet', [-108, 414, 34], 34, (M, fin) => { mat(M, 'laiton', 'satin'); F.plaque(M, [F.cercle(24, 32, 30, 0)], -3, 3, 1.5, 0); mat(M, 'acier'); tube(M, [[0, -14, 0], [0, 14, 0]], 5, 10); }, () => { const k = S.toux || 0, a = 0.2 + 0.9 * k; return [Math.cos(a), -Math.sin(a), 0, -108, Math.sin(a), Math.cos(a), 0, 414, 0, 0, 1, 34]; });
ajoute('clapet-boite', [-116, 404, 30], 34, (M, fin) => { mat(M, 'acier', 'trait'); const n = fin > 0 ? 32 : 16; F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, 0, 0], () => F.revolution(M, [[0, 16, 0], [15, 15, 0], [18, 12, 1], [18, -14, 0], [22, -18, 1], [22, -26, 0], [0, -26, 0]], n)); mat(M, 'laiton'); tube(M, [[-20, -4, 0], [-90, -10, -20], [-190, 30, -60]], 6, 10); });

let meca = null, rap = null, dessin = null, liste = null;
const faire = () => { S.dit = {}; meca = E.construire(1); /* la nef ne change pas ; la graine du jour ne tire que les marguerites */ rap = E.rapports(meca);
  const pieces = meca.pieces.filter((p) => p.type !== 'tambour').map((p) => ({ ...p }));
  for (const p of sur) pieces.push({ id: p.id, type: 'surmesure', p: [0, 0], z: 0, ep: 14, r: p.R, module: borne(p.R * 0.09, 3, 14), dessin: function (M, fin) { LOIN = !!(this.loin || this.ombre); p.dessin(M, LOIN ? 0 : fin); LOIN = false; for (let i = 0; i < M.D.length; i++) M.I.push(M.D[i]); M.D.length = 0; } });
  /* les leviers suiveurs sont posés à la main ; les ponts tiennent les arbres */
  const bati = []; const parMur = {}; for (const a of meca.arbres) if (!a.cache && a.mur !== 'lointain' && !MURS[a.mur].seul) (parMur[a.mur] = parMur[a.mur] || []).push(a);
  for (const nom in parMur) { const L = parMur[nom].slice().sort((a, b) => a.p[0] + a.p[1] * 0.3 - b.p[0] - b.p[1] * 0.3); for (let i = 0; i + 2 < L.length; i += 4) { const q = [L[i], L[i + 1], L[i + 2]]; if (Math.hypot(q[0].p[0] - q[2].p[0], q[0].p[1] - q[2].p[1]) > 420) continue; const z = Math.min(...q.map((a) => a.z0)) + 6; bati.push({ id: 'pont-' + nom + i, type: 'pont', mur: nom, z, ep: 8, matiere: i % 8 ? 'laiton-vieux' : 'acier', points: q.map((a) => ({ p: a.p, r: 14, vis: 4 })), taille: 0.5 }); } }
  const arbres = meca.arbres.filter((a) => !a.cache).map((a) => ({ ...a }));
  dessin = { pieces, arbres, cadrans: [], bati };
  S.poids = 0; const sc = RO.metal.poser(dessin, { angle: () => 0 }); liste = {}; for (const e of sc.liste) liste[e.id] = e;
  const fixe = (e, m, c, R, ez) => { e.matrice = Float32Array.from(m); e.cx = c[0]; e.cy = c[1]; e.z0 = c[2] - ez; e.z1 = c[2] + ez; };
  for (const a of arbres) { const e = liste[a.id], c = Math.cos(MURS[a.mur].lacet), s = Math.sin(MURS[a.mur].lacet), o = monde(a.mur, a.p[0], a.p[1], 0); fixe(e, [c, 0, s, o[0], 0, 1, 0, o[1], -s, 0, c, o[2]], monde(a.mur, a.p[0], a.p[1], (a.z0 + a.z1) / 2), a.r * 5, 20); e.z = 0; }
  for (const p of meca.pieces) { const e = liste[p.id]; if (!e) continue; const a = meca.arbres.find((q) => q.id === p.arbre), o = monde(p.mur, a.p[0], a.p[1], p.z); fixe(e, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], o, 0, p.ep); e.z = o[2]; e.o = o; e.c = Math.cos(MURS[p.mur].lacet); e.s = Math.sin(MURS[p.mur].lacet); e.rap = rap[p.id]; if (p.type === 'came') { e.pas = 4; } }
  for (const b of bati) { const e = liste[b.id]; if (!e) continue; const M = MURS[b.mur], c = Math.cos(M.lacet), s = Math.sin(M.lacet), u = b.points[1].p; fixe(e, [c, 0, s, M.o[0], 0, 1, 0, M.o[1], -s, 0, c, M.o[2]], monde(b.mur, u[0], u[1], b.z), 0, 10); }
  for (const p of sur) { const e = liste[p.id]; fixe(e, [1, 0, 0, p.c[0], 0, 1, 0, p.c[1], 0, 0, 1, p.c[2]], p.c, p.R, 30); e.z = p.c[2]; /* la finesse : le budget va d'abord au bras, à la pince et à ce qui les entoure */ e.pas = 1; e.tl = /^(bras|avant|mors|joint|suiveur|compteur|plateau)/.test(p.id) ? 160 : /^[thf]\d/.test(p.id) ? 128 : 68; }
  S.pret = true; };
const poser = (id, m, c) => { const e = liste[id]; if (!e) return; e.matrice.set(m); if (c) { e.cx = c[0]; e.cy = c[1]; e.z0 = c[2] - 12; e.z1 = c[2] + 12; e.z = c[2]; } };
E.compter = () => { if (!meca) faire(); return { roues: meca.pieces.filter((p) => p.type === 'roue' || p.type === 'pignon').length, pieces: dessin.pieces.length + dessin.bati.length, arbres: meca.arbres.length }; };

/* ---- place de tout ce qui bouge ---- */
const placer = (et) => {
  const x = et.x; S.poids = 46 * mod(x * 0.011, 2) > 46 ? 46 * (2 - mod(x * 0.011, 2)) : 46 * mod(x * 0.011, 2);
  const trem = S.chatouille > 0 ? Math.sin(S.t * 46) * S.chatouille : 0, recul = 0;
  for (const p of meca.pieces) { const e = liste[p.id]; if (!e || !e.rap) continue; const a = e.rap[0] + e.rap[1] * x + recul + (p.mur === 'droite' ? trem * 0.03 : 0), c = Math.cos(a), s = Math.sin(a), k = e.c, q = e.s, M = e.matrice; M[0] = k * c; M[1] = -k * s; M[2] = q; M[3] = e.o[0]; M[4] = s; M[5] = c; M[6] = 0; M[7] = e.o[1]; M[8] = -q * c; M[9] = q * s; M[10] = k; M[11] = e.o[2]; }
  { const a = x * T, c = Math.cos(a), s = Math.sin(a); poser('volant', [c, -s, 0, VOL[0], s, c, 0, VOL[1], 0, 0, 1, VOL[2]]); }
  for (const p of sur) if (p.pose) poser(p.id, p.pose());
  { const tour = et.tour || 0, a = tour * T, c = Math.cos(a), s = Math.sin(a); poser('plateau', [c, 0, s, 112, 0, 1, 0, -70, -s, 0, c, -8]); }
  /* le bras : deux segments et l'outil, résolus depuis le bout */
  const b = S.bout, d = [Math.cos(b.al), Math.sin(b.al), 0], W = V.sub(b.p, V.k(d, OUTIL)); const dx = W[0] - EPAULE[0], dy = W[1] - EPAULE[1], L = borne(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - 1), base = Math.atan2(dy, dx), al = Math.acos(borne((L1 * L1 + L * L - L2 * L2) / (2 * L1 * L), -1, 1)), C = [EPAULE[0] + Math.cos(base + al) * L1, EPAULE[1] + Math.sin(base + al) * L1, mel(EPAULE[2], W[2], 0.45) + (trem * 2)];
  poser('bras', entre(EPAULE, C), V.mel(EPAULE, C, 0.5)); poser('avant-bras', entre([C[0], C[1], C[2] + 12], [W[0], W[1], W[2] + 12]), V.mel(C, W, 0.5));
  const jt = [EPAULE, [C[0], C[1], C[2] + 8], [W[0], W[1], W[2] + 8]]; jt.forEach((q, k) => { const a = (k + 1) * x * T * 0.47 * (k % 2 ? -1 : 1), c = Math.cos(a), s = Math.sin(a); poser('joint' + k, [c, -s, 0, q[0], s, c, 0, q[1], 0, 0, 1, q[2] + 4], q); });
  const O = entre(W, b.p); for (const s of [1, -1]) { const a = s * 0.052 * b.ouvert, c = Math.cos(a), sn = Math.sin(a); /* rotation autour de la charnière (x = 20) */ const R = [c, -sn, 0, 20 - 20 * c, sn, c, 0, -20 * sn, 0, 0, 1, 0], m = new Array(12); for (let l = 0; l < 3; l++) for (let k = 0; k < 4; k++) m[l * 4 + k] = O[l * 4] * R[k] + O[l * 4 + 1] * R[4 + k] + O[l * 4 + 2] * R[8 + k] + (k === 3 ? O[l * 4 + 3] : 0); poser('mors' + s, m, V.mel(W, b.p, 0.6)); } poser('mors-vis', O, W);
  /* les cames, leurs suiveurs et les bielles */
  const g = b.g, val = [g.prise, g.porte, 1 - g.ouvert], ac = meca.arbres.find((a) => a.id === meca.came), piv = [monde('prog', ac.p[0] - 60, ac.p[1] + 70, 30), monde('prog', ac.p[0] - 74, ac.p[1] + 44, 43), monde('prog', ac.p[0] - 78, ac.p[1] + 16, 56)];
  const buts = [V.mel(EPAULE, C, 0.42), V.mel(C, W, 0.3), V.mel(C, W, 0.86)];
  for (let k = 0; k < 3; k++) { const a = -0.66 + 0.2 * k + 0.36 * val[k] + trem * 0.05, ex = [Math.cos(a), Math.sin(a), 0], B = V.add(piv[k], V.k(ex, 62)), Z = [buts[k][0], buts[k][1], buts[k][2] + 14 + 4 * k]; poser('suiveur' + k, M34(ex, [-ex[1], ex[0], 0], [0, 0, 1], piv[k]), piv[k]);
    const A = [B[0], B[1], B[2] + 6], x2 = V.sub(Z, A), l = Math.hypot(...x2), m = entre(A, Z); m[0] *= l; m[4] *= l; m[8] *= l; poser('bielle' + k, m, V.mel(A, Z, 0.5)); poser('oeil' + k + 'a', [1, 0, 0, A[0], 0, 1, 0, A[1], 0, 0, 1, A[2]], A); poser('oeil' + k + 'b', [1, 0, 0, Z[0], 0, 1, 0, Z[1], 0, 0, 1, Z[2]], Z); }
};

/* ================= la fleur, le velours, le verre : dessinés ici dans l'image du métal ================= */
let gl = null, prog = null, tex = null, texMots = null, texBruit = null, mailles = {};
const VS = (RO.metal.INVITE_VS || '') + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;uniform mat4 uVP,uM;uniform int uMode;uniform vec3 uB,uE,uS,uNn;uniform vec4 uD;out vec3 vP,vN;out vec2 vU;out float vK;
void main(){vec3 p,n;if(uMode==0){float u=aP.x,s=aP.y,v=aP.z;float L=uD.x,W=uD.y,c=uD.z;p=uB+uE*(u*L)+uS*(s*W)+uNn*(c*u*u*L+W*.22*v*v*sin(3.14159*min(1.,u*1.1))-.35*(1.-abs(sin(v*7.)))*sin(3.14159*u));vec3 t=uE+uNn*(2.*c*u);vec3 q=uS+uNn*(.44*v+.05*sin(v*22.));n=cross(t,q);vK=u;}else{p=(uM*vec4(aP,1.)).xyz;n=mat3(uM)*aN;vK=aP.y;}vP=p;vN=n;vU=aU;gl_Position=uVP*vec4(p,1.);vA=(uVPa*(uMode==0?vec4(p,1.):uMa*vec4(aP,1.))).xyw;}`;
const FS = (RO.metal.INVITE_FS || '') + `in vec3 vP,vN;in vec2 vU;in float vK;layout(location=0)out vec4 o;uniform int uMode;uniform vec3 uO,uAv;uniform vec2 uFo;uniform sampler2D uT;uniform vec4 uC,uD;uniform mediump sampler3D uBr;
/* bruit de valeur lu dans un volume de 64³ tirages : la carte fait le mélange, une seule lecture au lieu de huit sinus */
float bruit(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uBr,(mod(i,64.)+f+.5)/64.,0.).r;}
void main(){vec3 V=normalize(uO-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 L=normalize(vec3(-.5,.62,.6)),R2=normalize(vec3(.85,.3,-.25));float nl=dot(N,L),nv=max(dot(N,V),0.),fr=pow(1.-nv,4.);vec3 H=normalize(L+V),Re=reflect(-V,N);vec3 c;float a=1.;
if(uMode==0||uMode==1){vec3 t=texture(uT,vU).rgb;if(uMode==1&&texture(uT,vU).a<.5)discard;t*=t;if(uMode==0)t=pow(t,vec3(1.3))*1.06;float d=max(0.,(nl+.45)/1.45);c=t*(vec3(1.18,1.08,.94)*d*.98+vec3(.11,.13,.2)*(1.-d)+vec3(.12,.15,.26)*max(0.,dot(N,R2)));if(uMode==0){c*=.72+.28*smoothstep(0.,.35,vK);c+=vec3(.05,.05,.04)*pow(max(0.,dot(N,H)),18.);}c*=uC.rgb;}
else if(uMode==2){/* velours : sombre de face, lumineux en rasance */float g=bruit(vP*.9)*.6+bruit(vP*.23)*.4;vec3 base=vec3(.082,.002,.012);float d=max(0.,(nl+.3)/1.3);c=base*(.16+.9*d*d)*(.72+.56*g)+vec3(.4,.018,.066)*pow(1.-nv,2.2)*(.25+.75*d)*(.7+.6*g)+vec3(.05,.0,.02)*max(0.,dot(N,R2));c*=uC.rgb;}
else if(uMode==3){float tor=.5+.5*sin(vU.x*420.+vU.y*6.283*1.);vec3 or=vec3(.62,.38,.11);float d=max(0.,nl);c=or*(.08+.55*d)*(.35+.9*tor)+vec3(1.3,.95,.45)*pow(max(0.,dot(N,H)),30.)*tor;}
else if(uMode==4){/* verre */vec3 env=vec3(.015,.018,.028)+vec3(1.6,1.45,1.2)*smoothstep(.86,.96,dot(Re,normalize(vec3(-.65,.35,.66))))+vec3(.35,.5,.9)*smoothstep(.88,.98,dot(Re,normalize(vec3(.9,.1,.35))))+vec3(.9,.8,.6)*smoothstep(.9,.99,dot(Re,normalize(vec3(.3,.75,.55))));c=env+vec3(.28,.33,.36)*fr+uC.rgb*.02;a=clamp(.06+.6*fr+dot(env,vec3(.3))*.8,0.,.95)*uC.a;c/=max(a,.25);}
else if(uMode==5){vec4 t=texture(uT,vU);c=t.rgb*t.rgb*(.35+.8*max(0.,nl))*uC.rgb;}
else if(uMode==8){/* la pénombre : tout s'éteint doucement loin de la fleur */float d=length((vP.xy-uD.xy)*vec2(uD.z*.78,1.));float f=mix(1.04,uC.a,smoothstep(.16,1.25,d));o=vec4(f*mix(vec3(.94,.95,1.04),vec3(1.03,1.,.96),smoothstep(uC.a,1.,f)),1.);return;}
else if(uMode==7){/* le faisceau : trois verres de couleur, la poussière qui danse */float t=vU.y,x=(vU.x-.5)*2.;float l=mix(.16,1.,pow(t,.8));float q=x/l;float bord=exp(-q*q*3.2);float lames=.62+.38*sin(q*7.5+1.3)*sin(q*3.1+uD.x*.07);vec3 verre=mix(vec3(1.,.74,.42),vec3(.55,.66,1.),smoothstep(-.1,.75,q));verre=mix(verre,vec3(1.,.52,.55),smoothstep(.15,.8,-q));float p=bruit(vec3(vP.xy*.11,vP.z*.1+uD.x*.35))*bruit(vec3(vP.xy*.037+uD.x*.21,7.));float k=bord*lames*smoothstep(0.,.18,t)*smoothstep(1.,.55,t)*uC.a;o=vec4(verre*k*(1.+2.6*smoothstep(.42,.62,p))*uC.rgb,0.);return;}
else{a=uC.a*smoothstep(1.,.15,length(vU*2.-1.));c=uC.rgb;}
float zz=dot(vP-uO,uAv),k=(zz-uFo.x)/max(zz,1e-3);k=clamp(sign(k)*max(0.,abs(k)-.10)*uFo.y,-1.,1.);vec3 q=c/(1.+max(c.r,max(c.g,c.b)));o=vec4(q,(uMode==4||uMode==6)?a:k);mv=mouvement(vA,uId,zz);}`;
const maillage = (P, N_, U, I) => { const n = P.length / 3, B = new Float32Array(n * 8); for (let i = 0; i < n; i++) B.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N_[i * 3], N_[i * 3 + 1], N_[i * 3 + 2], U[i * 2], U[i * 2 + 1]], i * 8); const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([l, k, d]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 32, d); }); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, vb, ib, n: I.length }; };
/* nappe paramétrée : f(u,v) rend le point ; les normales sont prises par différences */
const nappe = (nu, nv, f, uv, retourne) => { const P = [], Nn = [], U = [], I = [], e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), du = V.sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = V.sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); let n = V.n(V.x(du, dv)); if (retourne) n = V.k(n, -1); P.push(...p); Nn.push(...n); U.push(...(uv ? uv(u, v, p) : [u, v])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } return maillage(P, Nn, U, I); };
const PETALES = [[830, 172, 946, 478], [976, 174, 1086, 480], [1117, 179, 1224, 476], [828, 541, 944, 851], [977, 538, 1088, 852], [1118, 542, 1228, 849]];
const preparer = function* () { gl = RO.gl; prog = RO.programme(gl, VS, FS, 'effeuilleuse');
  { const N = 64, d = new Uint8Array(N * N * N); let g = 2463534242; for (let i = 0; i < d.length; i++) { g ^= g << 13; g ^= g >>> 17; g ^= g << 5; d[i] = g >>> 24; } texBruit = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, texBruit); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, N, N, N); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N, N, N, gl.RED, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT); gl.activeTexture(gl.TEXTURE0); }
  let img = null, faute = null; RO.image('marguerite-bleu.webp').then((i) => { img = i; }, (e) => { faute = e; }); while (!img) { if (faute) throw faute; yield; }
  const W = img.width, H = img.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0); const I = c.getImageData(0, 0, W, H), d = I.data, k = W / 1536;
  for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1]), bleu = d[i + 2] - m; d[i + 3] = 255 * (1 - borne((bleu - 40) / 110, 0, 1)); if (bleu > 0) d[i + 2] = m + (bleu < 30 && d[i] > 180 ? bleu : 0); }
  c.putImageData(I, 0, 0); tex = RO.texture(gl, cv, {}); yield;
  /* chaque pétale : la largeur, rang par rang, lue sur sa photographie */
  mailles.petales = PETALES.map(([x0, y0, x1, y1]) => { const rangs = []; let haut = y1, bas = y0; for (let y = y0; y < y1; y++) { let a = -1, b = -1; for (let x = x0; x < x1; x++) if (d[(Math.round(y * k) * W + Math.round(x * k)) * 4 + 3] > 128) { if (a < 0) a = x; b = x; } if (a >= 0) { rangs[y] = [a, b]; haut = Math.min(haut, y); bas = Math.max(bas, y); } }
    const larg = Math.max(...rangs.filter(Boolean).map((r) => r[1] - r[0])), nu = 22, nv = 10, P = [], Nn = [], U = [], Ix = [];
    for (let i = 0; i <= nu; i++) { const u = i / nu, y = Math.round(mel(bas - 1, haut + 2, u)), r = rangs[y] || [(x0 + x1) / 2, (x0 + x1) / 2], mi = (r[0] + r[1]) / 2, dl = (r[1] - r[0]) / 2; for (let j = 0; j <= nv; j++) { const v = j / nv * 2 - 1; P.push(u, v * dl / larg, v); Nn.push(0, 0, 1); U.push((mi + v * (dl - 1.2)) * k / W, y * k / H); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; Ix.push(a, a + 1, a + nv + 2, a, a + nv + 2, a + nv + 1); } return maillage(P, Nn, U, Ix); });
  yield;
  /* le cœur : un dôme couvert de sa photographie, et le calice vert derrière */
  mailles.coeur = nappe(48, 12, (u, v) => { const a = u * T, r = v * RC * 1.04, b = 0.7 * Math.sin(a * 13 + v * 21) * v; return [Math.cos(a) * r, Math.sin(a) * r, 12 * (1 - v * v * v) - 1 + (v < 0.97 ? b * 0.5 : 0) - 2.2 * Math.exp(-v * v * 9)]; }, (u, v) => [(266 + Math.cos(u * T) * v * 124) / 1536, (792 - Math.sin(u * T) * v * 124) / 1024]);
  mailles.calice = nappe(32, 6, (u, v) => { const a = u * T, r = v * RC * 1.02; return [Math.cos(a) * r, Math.sin(a) * r, -16 * (1 - v * v) - 1]; }, (u, v) => [0.443 + 0.02 * Math.cos(u * 40), 0.158 + 0.02 * v], true);
  /* la tige et ses feuilles, telles quelles */
  { const s = 0.33, f = (u, v) => { const px = mel(540, 800, u), py = mel(940, 196, v), hy = (940 - py) / 744; return [112 + (px - 568 - hy * 122) * s * 0.9 + Math.sin(hy * PI) * 5, -40 + (940 - py) * 0.338, -12 + 7 * Math.sin(hy * PI)]; }; mailles.tige = nappe(20, 30, f, (u, v) => [mel(540, 800, u) / 1536, mel(940, 196, v) / 1024]); }
  /* le vase : une boule à col court, son eau */
  const PROFIL = [[0, 0], [30, 0], [40, 4], [52, 20], [57, 42], [52, 64], [36, 80], [21, 90], [18, 99], [18, 108], [23, 112], [24, 116], [20, 118]];
  const rayonV = (v) => { const x = v * (PROFIL.length - 1), i = Math.min(PROFIL.length - 2, Math.floor(x)), t = x - i, q = (j) => PROFIL[borne(j, 0, PROFIL.length - 1)]; const cr = (e) => 0.5 * (2 * q(i)[e] + (q(i + 1)[e] - q(i - 1)[e]) * t + (2 * q(i - 1)[e] - 5 * q(i)[e] + 4 * q(i + 1)[e] - q(i + 2)[e]) * t * t + (3 * q(i)[e] - q(i - 1)[e] - 3 * q(i + 1)[e] + q(i + 2)[e]) * t * t * t); return [Math.max(0, cr(0)), cr(1)]; };
  mailles.vase = nappe(64, 36, (u, v) => { const [r, y] = rayonV(v); return [112 + Math.sin(u * T) * r, -55 + y, -8 + Math.cos(u * T) * r]; }, null);
  mailles.eau = nappe(64, 4, (u, v) => { const r = v * 54.5; return [112 + Math.sin(u * T) * r, -55 + 53, -8 + Math.cos(u * T) * r]; });
  /* le coussin et sa torsade d'or */
  const C_ = (X, Z, y) => V.add(V.add(V.add(CO, [X * CA * (1 - 0.07 * Z * Z), 0, 0]), V.k(CF, Z * CB * (1 - 0.07 * X * X))), V.k(NC, y));
  const onde = (w) => Math.sin((w * 2 - 1) * PI / 2);
  mailles.dessus = nappe(72, 56, (u, v) => { const X = onde(u), Z = onde(v); return C_(X, Z, coussinH(X, Z)); }, null, true);
  mailles.dessous = nappe(40, 30, (u, v) => { const X = onde(u), Z = onde(v); return C_(X, Z, -coussinH(X, Z) * 0.62); });
  mailles.cordon = nappe(240, 10, (u, v) => { const s = u * 4, i = Math.floor(s) % 4, t = onde(s - Math.floor(s)); const [X, Z] = i === 0 ? [t, 1] : i === 1 ? [1, -t] : i === 2 ? [-t, -1] : [-1, t]; const p = C_(X * 1.004, Z * 1.004, -1), a = v * T, ra = 7 + 1.5 * Math.sin(u * 420 + a * 2), out = V.n(V.sub(p, CO)); return V.add(p, V.add(V.k(out, Math.cos(a) * ra), V.k(NC, Math.sin(a) * ra))); }, null, true);
  mailles.quad = nappe(1, 1, (u, v) => [u - 0.5, v - 0.5, 0], (u, v) => [u, 1 - v]);
  mailles.demi = [0, 1].map((k) => nappe(1, 1, (u, v) => [u - 0.5, (k ? -0.5 : 0) + v * 0.5, 0], (u, v) => [u, k]));
  mailles.bille = nappe(16, 10, (u, v) => [Math.sin(v * PI) * Math.cos(u * T), Math.cos(v * PI), Math.sin(v * PI) * Math.sin(u * T)]);
  yield;
  /* les volets du compteur : les mots, gravés sur l'ivoire */
  const m = document.createElement('canvas'); m.width = 1024; m.height = 1536; const x = m.getContext('2d'); [...MOTS, '· · ·'].forEach((w, i) => { const y = i * 256; const gr = x.createLinearGradient(0, y, 0, y + 256); gr.addColorStop(0, '#efe6cf'); gr.addColorStop(0.5, '#e4d8ba'); gr.addColorStop(0.502, '#f1e9d4'); gr.addColorStop(1, '#d9cba8'); x.fillStyle = gr; x.fillRect(0, y, 1024, 256); x.fillStyle = '#1b130c'; let t = 150; x.textAlign = 'center'; x.textBaseline = 'middle'; do x.font = 'italic ' + t + 'px Georgia, "Times New Roman", serif'; while (x.measureText(w).width > 920 && (t -= 6) > 60); x.fillText(w, 512, y + 132); x.fillStyle = 'rgba(40,25,10,.55)'; x.fillRect(0, y + 126, 1024, 4); });
  texMots = RO.texture(gl, m, {});
};
const Id = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), Mm = new Float32Array(16);
const mod4 = (x, y, z, o) => { Mm.set([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1]); return Mm; };
const VPm = RO.m4.neuf(), PPm = RO.m4.neuf(), VVm = RO.m4.neuf();
/* le compteur : ses volets montrent le mot du dernier pétale ôté */
const COMPTEUR = [292, -40, 128];
const fleur = (tour) => { const a = tour * T, c = Math.cos(a), s = Math.sin(a); return (p) => [112 + (p[0] - 112) * c + (p[2] + 8) * s, p[1], -8 - (p[0] - 112) * s + (p[2] + 8) * c]; };
const tourner = (tour) => { const a = tour * T, c = Math.cos(a), s = Math.sin(a); Mm.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 112 - 112 * c - (-8) * s * -1 * -1, 0, -8 + 112 * s + 8 * c, 1]); Mm[12] = 112 - 112 * c + 8 * s; Mm[14] = -8 + 112 * s + 8 * c; return Mm; };
const dessinerFleur = (g, cible) => { const et = S.et, cam = S.cam, sc = RO.metal.scene, bo = sc.boite, E_ = cam.oeil, W = cam.vise, dist = Math.hypot(E_[0] - W[0], E_[1] - W[1], E_[2] - W[2]), av = [(W[0] - E_[0]) / dist, (W[1] - E_[1]) / dist, (W[2] - E_[2]) / dist];
  RO.m4.perspective(PPm, cam.fov, RO.l / RO.h, Math.max(0.5, dist * 0.02), dist + (bo[5] - bo[2] + sc.rayon) * 3 + 200); RO.metal.decaler(PPm); const I = RO.metal.invites; RO.m4.regarder(VVm, E_[0], E_[1], E_[2], W[0], W[1], W[2], 0, 1, 0); RO.m4.mul(VPm, PPm, VVm);
  const net = cam.net || dist, fo0 = cam.ouverture * 0.72 * Math.min(1, Math.pow(300 / net, 1.7));
  gl.useProgram(prog.p); const u = prog.u, fondre = (oui) => { if (oui) gl.enable(gl.BLEND); else gl.disable(gl.BLEND); I.fondre(oui); }; I.debut(prog); gl.uniformMatrix4fv(u.uVP, false, VPm); gl.uniform3fv(u.uO, E_); gl.uniform3fv(u.uAv, av); gl.uniform2f(u.uFo, net, fo0 < 0.05 ? 0 : fo0); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_3D, texBruit); gl.uniform1i(u.uBr, 5); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uT, 0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  { const q = projeter([112, 205, 0]); gl.uniform1i(u.uMode, 8); gl.uniformMatrix4fv(u.uVP, false, Id); gl.uniformMatrix4fv(u.uM, false, mod4([2, 0, 0], [0, 2, 0], [0, 0, 1], [0, 0, 0])); gl.uniform4f(u.uD, q[0] / RO.lp * 2 - 1, 1 - q[1] / RO.hp * 2, RO.lp / RO.hp, 0); gl.uniform4f(u.uC, 1, 1, 1, S.pose ? borne(S.pose[9], 0.3, 1) : 0.6);
    fondre(true); gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE); gl.bindVertexArray(mailles.quad.vao); gl.drawElements(gl.TRIANGLES, mailles.quad.n, gl.UNSIGNED_SHORT, 0); gl.uniformMatrix4fv(u.uVP, false, VPm); }
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); fondre(false);
  const tracer = (m, mode, mat4_, coul) => { gl.uniform1i(u.uMode, mode); gl.uniformMatrix4fv(u.uM, false, mat4_ || Id); gl.uniform4fv(u.uC, coul || [1, 1, 1, 1]); I.place(prog, mat4_ || Id, m); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
  tracer(mailles.dessus, 2); tracer(mailles.dessous, 2, null, [0.6, 0.6, 0.6, 1]); tracer(mailles.cordon, 3); { const o = surCoussin(0, 0, 1); tracer(mailles.bille, 3, mod4([8, 0, 0], V.k(NC, 4.5), V.k(CF, 8), o)); }
  const tour = et.tour || 0, tf = fleur(tour), dirT = (d) => { const p = tf(V.add([112, 0, -8], d)); return V.sub(p, [112, 0, -8]); };
  const petale = (p, L0, large, surLaFleur) => { const L = L0 * (1 + 0.07 * Math.sin(p.k * 5.3) + 0.04 * Math.sin(p.k * 2.1)); let B = p.B, e = p.e, n = p.n; if (surLaFleur && tour) { B = tf(B); e = dirT(e); n = dirT(n); } const s = V.n(V.x(n, e)); gl.uniform1i(u.uMode, 0); gl.uniform3fv(u.uB, B); gl.uniform3fv(u.uE, e); gl.uniform3fv(u.uS, s); gl.uniform3fv(u.uNn, n); gl.uniform4f(u.uD, L, large, p.courbe, 0); gl.uniform4fv(u.uC, [1, 1, 1, 1]); const m = mailles.petales[p.k % 6]; I.place(prog, Id, m, p.ou === 'vol' || (surLaFleur && tour) ? 0.25 : 0.875); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
  /* ombres des pétales posés sur le velours */
  fondre(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
  for (const p of S.petales) if (p.ou === 'coussin') { const s = V.n(V.x(NC, p.e)), o = V.add(V.add(p.B, V.k(p.e, LP * 0.56)), [3, -0.6, 2]); tracer(mailles.quad, 6, mod4(V.k(p.e, LP * 1.05), V.k(s, 34), NC, o), [0, 0, 0, 0.55]); }
  tracer(mailles.quad, 6, mod4([150, 0, 0], [0, 0, -130], [0, 1, 0], [112, -55, -8]), [0, 0, 0, 0.6]);
  gl.depthMask(true); fondre(false);
  const lrg = Math.min(30, T * (RC + LP * 0.55) / et.n * 1.12);
  if (tour < 0.001) tracer(mailles.tige, 1, null); else tracer(mailles.tige, 1, tourner(tour));
  const tete = (m, mode, coul) => { const o = tf(FL), x = dirT(FX), y = dirT(FY), z = dirT(NF), rot = S.petales ? (angleDe(et, 0) - PHI0) : 0, c = Math.cos(rot), s = Math.sin(rot); tracer(m, mode, mod4(V.add(V.k(x, c), V.k(y, s)), V.add(V.k(x, -s), V.k(y, c)), z, o), coul); };
  tete(mailles.calice, 1, [0.55, 0.6, 0.4, 1]); tete(mailles.coeur, 1, [1.02, 0.98, 0.9, 1]);
  for (const p of S.petales) petale(p, LP, p.ou === 'coussin' ? Math.min(28, lrg * 1.05) : lrg, p.ou === 'fleur');
  /* le compteur à volets */
  gl.bindTexture(gl.TEXTURE_2D, texMots); { const [x, y, z] = COMPTEUR, W_ = 172, H_ = 46, ligne = (i, v) => (i + v) / 6, volet = (k, mot, ang) => { gl.uniform1i(u.uMode, 5); const c = Math.cos(ang), s = Math.sin(ang), m = mailles.demi[k]; const M_ = mod4([W_, 0, 0], [0, H_ * c, H_ * s], [0, -s, c], [x, y, z + 14 + (ang ? 0.8 : 0)]); gl.uniformMatrix4fv(u.uM, false, M_); gl.uniform4fv(u.uC, [1, 1, 1, 1]); I.place(prog, M_, m); gl.bindVertexArray(VOLETS[mot][k].vao); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0); };
    const v = S.volet; if (v.k >= 1) { volet(0, v.mot, 0); volet(1, v.mot, 0); } else { volet(0, v.mot, 0); volet(1, v.avant, 0); if (v.k < 0.5) volet(0, v.avant, v.k * PI); else volet(1, v.mot, -(1 - v.k) * PI); } }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  /* la goutte de colle */
  if (et.phase === 'recolle' && et.u < 0.66) { const s = surFleur(PHI0, et.i, 0), p = V.add(s.B, V.add(V.k(s.e, 9), V.k(NF, 4))), r = 6.5 * lisse(0.66, 0.56, et.u) * (et.u > 0.3 ? 1 : lisse(0.18, 0.3, et.u)); if (r > 0.1) { fondre(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); tracer(mailles.bille, 4, mod4([r, 0, 0], [0, r, 0], [0, 0, r * 0.7], p), [30, 17, 3, 1.9]); fondre(false); } }
  /* le faisceau du vitrail, qui tombe sur la fleur */
  const faisceau = (z, large, force) => { const haut = [-330, 1350, z - 260], bas = [150, 30, z], axe = V.sub(haut, bas), m = V.add(bas, V.k(axe, 0.5)), cote = V.n(V.x(axe, V.sub(E_, m))); gl.uniform4f(u.uD, S.t, 0, 0, 0); gl.uniform1i(u.uMode, 7); gl.uniformMatrix4fv(u.uM, false, mod4(V.k(cote, -large), V.k(axe, -1), NF, m)); gl.uniform4fv(u.uC, [1, 1, 1, force]); gl.bindVertexArray(mailles.quad.vao); gl.drawElements(gl.TRIANGLES, mailles.quad.n, gl.UNSIGNED_SHORT, 0); };
  fondre(true); gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE); faisceau(-90, 560, 0.23); faisceau(48, 330, 0.045); gl.depthMask(true); fondre(false);
  /* le verre, en dernier */
  fondre(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
  tracer(mailles.eau, 4, null, [0.4, 0.7, 0.8, 0.8]); tracer(mailles.vase, 4);
  if (S.toux > 0.02) for (let i = 0; i < 13; i++) { const k = (1 - S.toux) * 1.3 + i * 0.07, o = [-78 + k * 70 + Math.sin(i * 7) * 13, 418 + k * 24 + Math.cos(i * 5) * 16, 48 + i]; tracer(mailles.quad, 6, mod4([20 + 34 * k, 0, 0], [0, 20 + 34 * k, 0], [0, 0, 1], o), [0.62, 0.56, 0.48, 0.75 * S.toux]); }
  gl.depthMask(true); fondre(false); gl.bindVertexArray(null); };
let VOLETS = null;
const volets = () => { VOLETS = [0, 1, 2, 3, 4, 5].map((i) => [0, 1].map((k) => nappe(1, 1, (u, v) => [u - 0.5, (k ? -0.5 : 0) + v * 0.5, 0], (u, v) => [u, (i + (k ? 1 - v * 0.5 : 0.5 - v * 0.5)) / 6]))); };
ajoute('compteur', COMPTEUR, 110, (M, fin) => { mat(M, 'laiton', 'trait'); const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; F.plaque(M, [rect(-104, -36, 104, 36), rect(-89, -26, 89, 26).reverse()], -6, 16, 3, 1); F.plaque(M, [rect(-100, -32, 100, 32)], -20, -4, 2, 0); mat(M, 'acier', 'rond'); for (const x of [-97, 97]) for (const y of [-29, 29]) F.vis(M, x, y, 16, 5, fin, x + y); mat(M, 'acier'); tube(M, [[-100, 0, 9], [-88, 0, 9]], 3, 8); tube(M, [[88, 0, 9], [100, 0, 9]], 3, 8); });
let resoudre0 = null; const resoudre = (g, c) => { if (S.dessine && (c.fm || c.rz)) dessinerFleur(g, c); resoudre0(g, c); };
/* la préparation, étalée : rien n'existe avant elle */
const creer = function* () { if (!S.tire) { S.tire = true; if (typeof window !== 'undefined' && !window.RO_CAPTURE) S.graine = 1 + Math.floor(Math.random() * 9999); } yield; faire(); yield; yield* preparer(); volets(); if (RO.resoudre !== resoudre) { resoudre0 = RO.resoudre; RO.resoudre = resoudre; } yield; };
const liberer = () => { if (gl) { const oter = (m) => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } }; for (const k in mailles) [].concat(mailles[k]).forEach(oter); (VOLETS || []).forEach((l) => l.forEach(oter)); if (tex) gl.deleteTexture(tex); if (texMots) gl.deleteTexture(texMots); if (texBruit) gl.deleteTexture(texBruit); if (prog) gl.deleteProgram(prog.p); }
  mailles = {}; VOLETS = null; tex = texMots = texBruit = prog = null; if (RO.resoudre === resoudre) RO.resoudre = resoudre0;
  if (dessin && RO.metal.scene && RO.metal.scene.meca === dessin) RO.metal.poser({ pieces: [{ id: 'rien', type: 'boule', r: 1, z: 0, ep: 1 }], arbres: [], cadrans: [], bati: [] }, { angle: () => 0 }); /* les grands tampons sont rendus */
  meca = rap = dessin = liste = null; S.petales = null; S.et = null; S.bout = null; S.pose = null; S.main = null; S.souffle = null; S.pret = false; };
E.creerTout = () => new Promise((ok, non) => { const it = creer(), pas = () => { try { if (it.next().done) ok(); else setTimeout(pas, 16); } catch (e) { non(e); } }; pas(); });

/* ================= la caméra ================= */
const PLANS = E.PLANS = {
  portrait: { v: [-4, 196, 20], d: 1240, az: 0.0, el: 0.085, fov: 0.5, ouv: 28, e: 620, ombre: 0.56 },
  ensemble: { v: [78, 566, -240], d: 1960, az: -0.04, el: -0.18, fov: 0.74, ouv: 34, e: 820, ombre: 0.42 },
  pince: { suit: 1, d: 540, az: 0.16, el: 0.12, fov: 0.46, ouv: 9, e: 420 },
  fleur: { v: [94, 232, 0], d: 610, az: -0.24, el: 0.1, fov: 0.46, ouv: 10, e: 420 },
  coussin: { v: [-192, 40, 60], d: 700, az: 0.3, el: 0.5, fov: 0.46, ouv: 5, e: 450 },
  cames: { v: [-276, 470, -20], d: 760, az: 0.4, el: 0.06, fov: 0.5, ouv: 6, e: 470 },
  souffle: { v: [-24, 134, 40], d: 980, az: -0.05, el: 0.12, fov: 0.46, ouv: 9, e: 480 },
  nef: { v: [80, 440, -220], d: 1800, az: 0.42, el: -0.14, fov: 0.62, ouv: 14, e: 950, ombre: 0.55 },
  gene: { v: [70, 268, 20], d: 660, az: -0.16, el: 0.08, fov: 0.46, ouv: 9, e: 440 },
  toux: { v: [-40, 390, 30], d: 620, az: 0.12, el: 0.05, fov: 0.46, ouv: 8, e: 420 },
  compteur: { v: [262, -12, 100], d: 640, az: -0.3, el: 0.2, fov: 0.46, ouv: 5, e: 400 }
};
const MONTAGE = { effeuille: ['portrait', 'pince', 'ensemble', 'fleur', 'coussin', 'cames', 'portrait', 'nef', 'compteur'], recolle: ['portrait', 'fleur', 'nef', 'pince', 'coussin', 'ensemble'] };
const viser = (et, dt) => { let nom;
  if (S.impose) nom = S.impose; else if (S.souffle) nom = 'souffle'; /* un pétale s'envole : on s'approche, c'est le joli moment */ else if (et.phase === 'gene') nom = et.g < 4 ? 'portrait' : et.g < 6 ? 'cames' : et.g < 9 ? 'toux' : et.g < 13.5 ? 'gene' : 'portrait'; else if (et.phase === 'repos') nom = et.g < 7 ? 'fleur' : 'portrait'; else { const L = MONTAGE[et.phase]; nom = L[Math.floor(et.t / (E.D * 2)) % L.length]; if (et.phase === 'effeuille' && et.t < 11) nom = et.t < 5 ? 'ensemble' : 'portrait'; }
  const P = PLANS[nom], v = P.suit ? V.add(S.bout.p, [-34, 6, 0]) : P.v.slice(), large = nom === 'souffle' && (RO.lp || 1280) / (RO.hp || 800) < 2; if (large) v[0] = 0; /* écran moins large : on recule, pour ne pas couper le compteur */
  const but = [v[0], v[1], v[2], Math.log(large ? 1110 : P.d), P.az, P.el, P.fov, P.ouv, Math.log(P.e), P.ombre || 0.74];
  if (!S.pose || S.net) S.pose = but.slice(); else { const k = 1 - Math.exp(-dt * 0.9); for (let i = 0; i < 10; i++) S.pose[i] += (but[i] - S.pose[i]) * k; }
  const c = S.cam, q = S.pose, M = S.main; let d = Math.exp(q[3]), az = q[4] + 0.018 * Math.sin(S.t * 0.11), el = q[5];
  if (M) { d *= M.zoom; az += M.az; el = borne(el + M.el, -0.15, 1.1); if (S.t - M.t > 9) { const k = Math.exp(-dt * 0.8); M.az *= k; M.el *= k; M.zoom = 1 + (M.zoom - 1) * k; if (Math.abs(M.az) + Math.abs(M.el) < 0.005) S.main = null; } }
  c.vise[0] = q[0]; c.vise[1] = q[1]; c.vise[2] = q[2]; c.oeil[0] = q[0] + Math.sin(az) * Math.cos(el) * d; c.oeil[1] = q[1] + Math.sin(el) * d; c.oeil[2] = q[2] + Math.cos(az) * Math.cos(el) * d; c.fov = q[6] * Math.max(1, 1.6 / Math.max(1.2, (RO.l || 1280) / (RO.h || 800))); c.ouverture = q[7]; c.net = d; const R = Math.exp(q[8]); c.studio.e = R; c.studio.froid = 1.5; c.studio.c[0] = q[0] * 0.5 + 20; c.studio.c[1] = q[1] * 0.6 + 100; c.studio.c[2] = q[2] * 0.6; c.echelle = R * 0.6; S.nomPlan = nom; return c; };

/* ================= la vie ================= */
S.volet = { mot: 5, avant: 5, k: 1 }; S.toux = 0; S.poids = 0;
const evenements = (et, dt) => { const av = S.dit, u = et.u;
  const mot = et.phase === 'repos' || et.otes === 0 ? 5 : (et.otes - 1) % 5;
  if (mot !== S.volet.mot) { S.volet.avant = S.volet.mot; S.volet.mot = mot; S.volet.k = 0; son('volet', 0.6, 1); }
  S.volet.k = Math.min(1, S.volet.k + dt * 3.2);
  if (av.phase === et.phase && av.i === et.i && et.phase === 'effeuille') { if (av.u < 0.35 && u >= 0.35) son('prise', 0.3, 1.8); if (av.u < DETACHE && u >= DETACHE) son('petale', 0.7, 1); if (av.u < 0.83 && u >= 0.83) son('pose', 0.25, 0.8); }
  if (et.phase === 'recolle' && av.phase === 'recolle' && av.i === et.i) { if (av.u > 0.56 && u <= 0.56) son('colle', 0.3, 1.4); if (av.u > 0.31 && u <= 0.31) son('tape', 0.5, 0.9); }
  if (et.phase === 'gene') { if (av.g < 4.6 && et.g >= 4.6) son('recul', 0.7, 0.6); if (av.g < 6.4 && et.g >= 6.4) { S.toux = 1; son('toux', 0.8, 1); } }
  if (Math.floor((av.x || 0) * 8) !== Math.floor(et.x * 8)) son('tic', 0.12 + 0.1 * Math.min(1, Math.abs(S.lancee)), et.vitesse < 0 ? 0.8 : 1);
  S.dit = { phase: et.phase, i: et.i, u, g: et.g, x: et.x }; };
/* le souffle : un pétale s'envole, la pince le cherche, le rapporte et le recolle (la machine attend). Il part tout de suite ;
   si la pince tient déjà un pétale, elle finit d'abord son geste (sinon ce pétale-là resterait en l'air). */
const libre = (et) => et.phase === 'repos' || (et.phase !== 'gene' && (et.u < 0.3 || et.u > 0.9));
const souffler = () => { const et = S.et; if (S.souffle || et.phase === 'gene') return false; const L = S.petales.map((p, i) => (p.ou === 'fleur' && i !== et.i && !(et.phase === 'effeuille' && i === et.i + 1) ? i : -1)).filter((i) => i >= 0); if (!L.length) return false; const i = L[Math.floor(Math.random() * L.length)]; S.souffle = { i, t: 0, v: 0, fleur: true, cherche: false, depart: S.petales[i], pose: S.petales[i] }; son('souffle', 0.7, 1); return true; };
const vol = (dt) => { const s = S.souffle; if (!s) return false; const et = S.et, d = s.depart, sol = surCoussin(5.1, 122, 6), q = { k: d.k, ou: 'vol', courbe: 0.1 };
  s.v += dt; if (s.cherche) s.t += dt; else if (s.v >= 2 && libre(et)) { s.cherche = true; s.t = 1.2; }
  const t = s.t, v = s.v;
  /* sa place : sur la fleur (qui a pu tourner pendant le vol), ou sur le coussin d'où on l'a pris */
  const place = s.fleur ? surFleur(et.phase === 'repos' ? PHI0 + s.i * T / et.n : angleDe(et, s.i), s.i, travers(et, s.i)) : d;
  if (!s.fleur) { const k = lisse(7.5, 10.5, t); q.B = V.add(d.B, [0, 90 * Math.sin(PI * k), 40 * Math.sin(PI * k)]); q.e = d.e; }
  else if (t < 7.5) { if (v < 3.2) { const k = lisse(0, 3.2, v); q.B = V.add(V.mel(d.B, sol, k), [Math.sin(v * 3.4) * 46 * (1 - k), 130 * Math.sin(PI * k) * (1 - 0.4 * k), 70 * Math.sin(PI * k)]); const a = v * 3.6 * (1 - k); q.e = V.n(V.mel(V.n([Math.cos(a), Math.sin(a) * 0.8, 0.22 * Math.sin(a * 0.7)]), [1, -0.1, 0.2], lisse(2.4, 3.2, v))); }
    else { q.B = sol; q.e = V.n([1, -0.1, 0.2]); } }
  else if (t < 10.5) { const k = lisse(7.5, 10.5, t); q.B = V.add(V.mel(sol, place.B, k), [0, 90 * Math.sin(PI * k), 40 * Math.sin(PI * k)]); q.e = V.n(V.mel([1, -0.1, 0.2], place.e, k)); }
  else { q.B = place.B; q.e = place.e; q.ou = 'fleur'; }
  { const vers = [-0.3, 0.5, 0.81]; q.n = V.n(V.sub(vers, V.k(q.e, V.dot(vers, q.e)))); } s.pose = q;
  if (!s.cherche) return true;
  /* la pince : elle cherche à gauche, à droite, trouve, rapporte */
  const b = bout(et), haut = V.add(sol, [0, 80, 0]); let p; if (!s.fleur && t < 7.5) p = V.mel(b.p, d.B, lisse(6, 7.3, t)); else if (t < 3.2) p = V.mel(b.p, [-30, 340, 60], lisse(1.2, 3, t)); else if (t < 5.4) p = V.add(V.mel([-30, 340, 60], haut, lisse(3.2, 5.4, t)), [Math.sin((t - 3.2) * 5.7) * 80 * (1 - lisse(4.4, 5.4, t)), 0, 0]); else if (t < 7.5) p = V.mel(haut, sol, lisse(5.6, 7, t)); else if (t < 10.5) p = q.B; else p = V.mel(q.B, b.p, lisse(10.8, 12, t));
  S.bout = { p, al: mel(b.al, -1.2, (s.fleur ? lisse(2, 4, t) : lisse(6, 7.3, t)) * (1 - lisse(9.5, 11.5, t))), ouvert: t > 7 && t < 10.7 ? 0 : 1, g: b.g }; if (t - dt < 7 && t >= 7) son('prise', 0.4, 1.8); if (t - dt < 10.6 && t >= 10.6) son('tape', 0.6, 0.9); if (t > 12) S.souffle = null; return true; };
S.pas = (dt) => { if (!S.pret) return; S.t += dt; S.lancee *= Math.exp(-dt / 3.5); S.chatouille = Math.max(0, S.chatouille - dt * 0.6); S.toux = Math.max(0, S.toux - dt * 0.55);
  const et0 = E.etat(S.graine, S.tau); const v = 1 + S.lancee; if (!(S.souffle && S.souffle.cherche) && S.fige === null) S.tau = Math.max(0, S.tau + dt * (et0.phase === 'gene' && S.lancee === 0 ? 1 : v));
  if (Math.abs(S.lancee) < 0.02) S.lancee = 0;
  S.et = E.etat(S.graine, S.tau); composer(S.et); if (S.souffle) { const i = S.souffle.i; vol(dt); if (S.souffle) S.petales[i] = S.souffle.pose; } evenements(S.et, dt); viser(S.et, dt); };
/* aller à un instant (essais, films) : tau en secondes, plan facultatif */
E.aller = (tau, plan) => { if (!S.pret) faire(); S.souffle = null; S.tau = tau; S.lancee = 0; S.fige = 1; S.impose = plan || null; S.net = true; S.et = E.etat(S.graine, tau); S.dit = {}; S.volet.mot = -1; composer(S.et); evenements(S.et, 1); S.volet.k = 1; if (S.et.phase === 'gene' && S.et.g > 6.4) S.toux = Math.max(0, 1 - (S.et.g - 6.4) * 0.55); viser(S.et, 1); S.net = false; };
S.rendre = (o) => { if (!S.pret) return; if (!RO.metal.scene || RO.metal.scene.meca !== dessin) faire(); if (!S.et) E.aller(S.tau); placer(S.et); S.dessine = true; const X = RO.metal, avant = X.BOITES; /* deux flancs plus vifs et un haut doré : la lumière entre par la tranche, puis tout est remis */
  X.BOITES = S.boites || (S.boites = avant.map((b, i) => (i === 2 ? Object.assign({}, b, { l: [54, 40, 24] }) : i === 3 ? Object.assign({}, b, { l: [34, 56, 112] }) : i === 4 ? Object.assign({}, b, { l: [34, 27, 17] }) : b)));
  try { X.rendre(S.cam, Object.assign({ flou: 1.6, eclat: 0.84 }, o || {})); } finally { X.BOITES = avant; S.dessine = false; } };
/* ---- les doigts ---- */
const projeter = (p) => { const E_ = S.cam.oeil, W = S.cam.vise, f = V.n(V.sub(W, E_)), r = V.n(V.x(f, [0, 1, 0])), u = V.x(r, f), d = V.sub(p, E_), z = V.dot(d, f), t = Math.tan(S.cam.fov / 2); return z > 1 ? [(V.dot(d, r) / z / t / (RO.lp / RO.hp) + 1) / 2 * RO.lp, (1 - V.dot(d, u) / z / t) / 2 * RO.hp, z] : [-9999, -9999, z]; };
E.projeter = projeter;
let prises = new Map();
S.doigt = (type, x, y, id) => { if (!S.pret || !S.et) return;
  if (type === 'pose') { const proche = (p, r) => { const q = projeter(p); return Math.hypot(q[0] - x, q[1] - y) < r; }; const pr = { x, y, x0: x, y0: y, quoi: 'camera', t: S.t };
    const c = projeter(VOL), bord = projeter(V.add(VOL, [1000, 0, 0])), R = Math.abs(bord[0] - c[0]), dc = Math.hypot(x - c[0], y - c[1]);
    if (proche(FL, 44)) pr.quoi = 'fleur';
    else if (S.petales.some((p) => p.ou === 'coussin' && proche(V.add(p.B, V.k(p.e, LP / 2)), 22))) { pr.quoi = 'petale'; pr.i = S.petales.findIndex((p) => p.ou === 'coussin' && proche(V.add(p.B, V.k(p.e, LP / 2)), 22)); }
    else if (['bielle0', 'bielle1', 'bielle2', 'traverse0', 'traverse1'].some((k) => { const e = liste[k]; return e && proche([e.cx, e.cy, (e.z0 + e.z1) / 2], 34); })) pr.quoi = 'bielle';
    else if (R < RO.hp * 0.7 && dc < R * 1.1 && dc > R * 0.45 && c[2] > 0) { pr.quoi = 'volant'; pr.a = Math.atan2(-(y - c[1]), x - c[0]); pr.c = c; }
    prises.set(id, pr); return; }
  const pr = prises.get(id); if (!pr) return;
  if (type === 'glisse') { const dx = x - pr.x, dy = y - pr.y; pr.x = x; pr.y = y;
    if (pr.quoi === 'volant') { const a = Math.atan2(-(y - pr.c[1]), x - pr.c[0]); let d = a - pr.a; d = mod(d + PI, T) - PI; pr.a = a; S.lancee = borne(S.lancee + d * 4, -9, 9); }
    else if (pr.quoi === 'ronds') { if (Math.hypot(dx, dy) < 1) return; const h = Math.atan2(dy, dx), d = mod(h - pr.cap + PI, T) - PI; pr.cap = h; S.lancee = borne(S.lancee - d * 2.6, -9, 9); }
    else if (pr.quoi === 'camera') { if (Math.hypot(x - pr.x0, y - pr.y0) < 6) return; /* des ronds du doigt, où qu'il soit, tournent le volant ; le reste tourne autour */
      if (prises.size === 1 && Math.hypot(dx, dy) > 3) { const h = Math.atan2(dy, dx); if (pr.cap !== undefined) { const d = mod(h - pr.cap + PI, T) - PI; pr.tour = Math.abs(d) < 1.2 && (pr.tour || 0) * d >= 0 ? (pr.tour || 0) + d : 0; } pr.cap = h; if (Math.abs(pr.tour || 0) > 2.6) { pr.quoi = 'ronds'; S.lancee = borne(-pr.tour, -9, 9); if (S.main && pr.avant) Object.assign(S.main, pr.avant); return; } }
      const M = S.main || (S.main = { az: 0, el: 0, zoom: 1, t: S.t }); if (!pr.avant) pr.avant = { az: M.az, el: M.el, zoom: M.zoom }; M.t = S.t; if (prises.size > 1) { let o = null; for (const [k, q] of prises) if (k !== id) o = q; const a = Math.hypot(x - dx - o.x, y - dy - o.y), b = Math.hypot(x - o.x, y - o.y); if (b > 10) M.zoom = borne(M.zoom * a / b, 0.3, 2.4); } else { M.az = borne(M.az - dx * 0.005, -1.1, 1.1); M.el = borne(M.el + dy * 0.004, -0.4, 0.9); } } }
  else if (type === 'leve') { prises.delete(id); const court = Math.hypot(x - pr.x0, y - pr.y0) < 12;
    if (pr.quoi === 'fleur' && court) { if (!souffler()) { S.chatouille = 1; son('souffle', 0.4, 1.3); } }
    else if (pr.quoi === 'bielle') { S.chatouille = 1; son('corde', 0.6, 1.3); }
    else if (pr.quoi === 'petale') { const b = projeter(S.bout.p); if (!S.souffle && libre(S.et) && (Math.hypot(x - b[0], y - b[1]) < 90 || Math.hypot(x - projeter(FL)[0], y - projeter(FL)[1]) < 80)) { const d = couche(S.et, pr.i); d.ou = 'coussin'; S.souffle = { i: pr.i, t: 6, v: 9, fleur: false, cherche: true, depart: d, pose: d }; son('prise', 0.5, 1.5); } else son('pose', 0.3, 1); }
    else if (pr.quoi === 'camera' && court) S.main = null; } };
E.souffler = souffler;
var vue = { creer, entrer: (o) => { if (o && o.graine) S.graine = o.graine; if (!S.pret || !RO.metal.scene || RO.metal.scene.meca !== dessin) faire(); S.fige = null; S.impose = null; S.pose = null; if (!S.et) { S.et = E.etat(S.graine, S.tau); composer(S.et); viser(S.et, 1); } }, sortir: () => { prises.clear(); liberer(); }, pas: (dt) => S.pas(dt), rendre: () => S.rendre(), doigt: (t, x, y, id) => S.doigt(t, x, y, id) };
E.vueObjet = vue;
RO.objets = RO.objets || [];
RO.objets.push({ id: 'effeuilleuse', nom: 'L’Effeuilleuse', creer: vue.creer, entrer: () => vue.entrer(), sortir: vue.sortir, pas: vue.pas, rendre: vue.rendre, doigt: vue.doigt });
}
}
