/* Le Temps des rouages — essais dans Node de la montre à tourbillon et des machines à calculer : node essai-petits.mjs */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const RO = require('./ro-base.js'); require('./ro-formes.js'); require('./ro-pieces.js');
require('./ro-tourbillon.js'); require('./ro-calcul.js');
let n = 0, rate = 0; const ok = (c, m) => { n++; if (!c) { rate++; console.log('RATÉ', m); } };
const PI = Math.PI, T = 2 * PI;

/* ================= le tourbillon ================= */
{ const Q = RO.tourbillon.calcul, G = Q.G;
  /* l'échappement : une dent ne traverse jamais une pierre */
  const pierres = [Q.pierre(true), Q.pierre(false)], roue = Q.rouEch();
  const dedans = (P, x, y) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) d = !d; return d; };
  const distance = (P, x, y) => { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], dx = P[i][0] - ax, dy = P[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return m; };
  let pire = 0; const A = 270 * PI / 180;
  for (let k = 0; k < 4000; k++) { const phase = k / 4000 * 4 * PI, b = Q.battement(phase, A), c = Math.cos(-b.psi), s = Math.sin(-b.psi);
    for (const [x, y] of roue) { const X = G.dEch + x * c - y * s - G.D, Y = x * s + y * c; for (const p of pierres) { const cf = Math.cos(-b.f), sf = Math.sin(-b.f), u = X * cf - Y * sf, v = X * sf + Y * cf; if (dedans(p.contour, u, v)) pire = Math.max(pire, distance(p.contour, u, v)); } } }
  console.log('tourbillon : pénétration maximale dent/pierre', pire.toFixed(3), '(dixièmes de mm)'); ok(pire < 0.6, 'une dent traverse une pierre : ' + pire);
  /* la roue ne fait que les à-coups voulus : 12° par battement, recul 0,5°, jamais de saut */
  let av = Q.battement(0, A).psi, saut = 0, recul = 0; for (let k = 1; k <= 20000; k++) { const p = Q.battement(k / 20000 * 10 * PI, A).psi, d = (p - av) * 180 / PI; saut = Math.max(saut, Math.abs(d)); if (d < 0) recul += -d; av = p; }
  ok(saut < 0.5, 'saut de la roue ' + saut); ok(Math.abs(recul / 10 - 0.5) < 0.05, 'recul ' + recul / 10);
  /* une minute de montre : un tour de cage, 300 battements */
  const st = Q.creer(), c00 = st.cage; st.reserve = 1; st.A = 280 * PI / 180; let tics = 0; for (let i = 0; i < 60 * 600; i++) tics += Q.pas(st, 1 / 600) ? 1 : 0;
  ok(tics === 300, 'battements ' + tics); ok(Math.abs((st.cage - c00) / T + 1) < 0.01, 'tour de cage ' + st.cage / T); console.log('tourbillon : 60 s →', tics, 'battements,', ((st.cage - c00) / T).toFixed(4), 'tour de cage');
  const a = Q.angles(st); ok(Math.abs(a.centre - a.cage / 60) < 1e-9, 'roue de centre'); ok(Math.abs(a.bar + a.cage / 480) < 1e-9, 'barillet');
  /* la cage arrêtée : elle ne bouge plus, la roue des secondes mène */
  const c0 = st.cage, f0 = Q.angles(st).fixe; st.arretee = true; for (let i = 0; i < 6000; i++) Q.pas(st, 1 / 600); ok(st.cage === c0, 'cage arrêtée'); ok(Math.abs(Q.angles(st).fixe - f0 - (st.psi / 10 - (f0 - c0) * 10 / 10)) < 10, 'roue fixe mène');
  /* spiral : plus long, la montre retarde ; une vis en moins, elle avance, et debout le balourd s'annule sur un tour */
  const s2 = Q.creer(); s2.long = 1; ok(Q.marche(s2).instant < -1500, 'spiral long ' + Q.marche(s2).instant); s2.long = -1; ok(Q.marche(s2).instant > 1500, 'spiral court');
  const s3 = Q.creer(); s3.vis[2] = false; const plat = Q.marche(s3).instant; s3.debout = true; let min = 1e9, max = -1e9, som = 0; for (let i = 0; i < 360; i++) { s3.cage = i / 360 * T; const m = Q.marche(s3).instant; min = Math.min(min, m); max = Math.max(max, m); som += m; }
  ok(plat > 50, 'vis en moins ' + plat); ok(max - min > 100, 'balourd ' + (max - min)); ok(Math.abs(som / 360 - plat) < 1, 'moyenne sur un tour'); console.log('tourbillon : vis ôtée', plat.toFixed(0), 's/j à plat ; debout de', min.toFixed(0), 'à', max.toFixed(0), '; moyenne', (som / 360).toFixed(0));
  /* le ressort à bout : la montre s'arrête ; remontée, elle repart */
  const s4 = Q.creer(); s4.reserve = 0; for (let i = 0; i < 6000; i++) Q.pas(s4, 1 / 600); const p4 = s4.psi; for (let i = 0; i < 600; i++) Q.pas(s4, 1 / 600); ok(s4.psi === p4 && s4.A < 0.1, 'arrêt à vide'); s4.reserve = 0.5; for (let i = 0; i < 6000; i++) Q.pas(s4, 1 / 600); ok(s4.psi > p4 + 1 && s4.A > 4, 'repart une fois remontée');
  /* le ressort : rayons dans le tambour, plus remonté = plus serré au centre ; spiral : bouts tenus */
  for (const w of [0, 0.3, 0.6, 1]) { const L = Q.ressort(w, 600), r = L.map((q) => Math.hypot(q[0], q[1])); ok(Math.min(...r) >= 16.9 && Math.max(...r) <= 92.1, 'ressort ' + w + ' ' + Math.min(...r) + ' ' + Math.max(...r)); }
  const moyR = (w) => Q.ressort(w, 600).reduce((t, q) => t + Math.hypot(q[0], q[1]), 0) / 601; ok(moyR(0.9) < moyR(0.2), 'ressort remonté');
  for (const th of [-4.7, 0, 4.7]) { const L = Q.spiral(th, 400), a = L[0], z = L[400]; ok(Math.abs(Math.hypot(...a) - 8.5) < 0.01 && Math.abs(Math.hypot(...z) - 41) < 0.01, 'bouts du spiral'); ok(Math.abs(RO.angle(Math.atan2(a[1], a[0]) - th)) < 1e-6, 'virole'); ok(Math.abs(RO.angle(Math.atan2(z[1], z[0]) + 10 * T)) < 1e-6, 'piton'); }
}

/* ================= la machine à roues ================= */
{ const P = RO.calcul.calcul, m = P.creer(), vivre = (s) => { let c = 0; for (let t = 0; t < s; t += 1 / 60) c += P.pas(m, 1 / 60); return c; };
  P.tourner(m, 0, 7); vivre(3); ok(P.valeur(m) === 7, '7 : ' + P.valeur(m)); P.tourner(m, 0, 5); vivre(3); ok(P.valeur(m) === 12, '7+5 : ' + P.valeur(m));
  P.tourner(m, 3, 9); P.tourner(m, 1, 9); vivre(4); ok(P.valeur(m) === 9102, '12+9090 : ' + P.valeur(m));
  P.regler(m, 99999); ok(P.valeur(m) === 99999 && m.s[0] > 0.8, 'réglage'); P.tourner(m, 0, 1); const temps = []; let t = 0, vu = 0; while (t < 5) { t += 1 / 120; P.pas(m, 1 / 120); if (m.chutes.length > vu) { vu = m.chutes.length; temps.push(t); } }
  ok(P.valeur(m) === 100000, '99999+1 : ' + P.valeur(m)); ok(m.chutes.join() === '0,1,2,3,4', 'cascade ' + m.chutes); ok(temps.every((x, i) => !i || x - temps[i - 1] > 0.05), 'l\'un après l\'autre'); console.log('machine à roues : 99 999 + 1 → 100 000 ; chutes à', temps.map((x) => x.toFixed(2) + ' s').join(', '));
  P.regler(m, 999999); P.tourner(m, 0, 1); vivre(6); ok(P.valeur(m) === 0 && P.repos(m), '999999+1 repart de zéro : ' + P.valeur(m));
  /* au hasard : la machine compte comme on compte */
  const r = RO.graine(5); P.regler(m, 0); let somme = 0; for (let i = 0; i < 300; i++) { const k = Math.floor(r() * 5), c = 1 + Math.floor(r() * 9); P.tourner(m, k, c); somme += c * 10 ** k; vivre(4); if (P.valeur(m) !== somme % 1000000) { ok(false, 'somme ' + i + ' ' + P.valeur(m) + ' ≠ ' + somme); break; } } ok(true, ''); }

/* ================= le calculateur grec ================= */
{ const Q = RO.grec.calcul, Z = Q.Z, T19 = 19;
  const tours = (id, t) => { let s = 0, av = Q.angles(0)[id]; const n = Math.ceil(t * 400); for (let i = 1; i <= n; i++) { const a = Q.angles(t * i / n)[id]; s += RO.angle(a - av); av = a; } return s / T; };
  ok(Math.abs(Math.abs(tours('b3', T19)) - 254) < 0.03, '254 mois sidéraux en 19 ans : ' + tours('b3', T19));
  ok(tours('b3', 1) < 0 && tours('b1', 1) < 0, 'soleil et lune dans le sens des aiguilles');
  ok(Math.abs(Math.abs(tours('n1', T19)) - 5) < 1e-6, 'Méton : 5 tours en 19 ans'); ok(Math.abs(Math.abs(tours('g1', 223 * 19 / 235)) - 4) < 1e-6, 'Saros : 4 tours en 223 mois'); ok(Math.abs(Math.abs(tours('o1', 4)) - 1) < 1e-6, 'jeux : 4 ans');
  const e3 = Math.abs(tours('e3', 8.88)); ok(Math.abs(e3 - 1) < 0.002, 'apogée : ' + e3);
  let ex = 0; for (let i = 0; i < 4000; i++) { const t = i / 4000 * 2, a = Q.angles(t), moyen = -T * t * 254 / 19; ex = Math.max(ex, Math.abs(RO.angle(a.b3 - moyen - (Q.angles(0).b3)))); } ok(ex * 180 / PI > 5.5 && ex * 180 / PI < 14, 'anomalie ' + ex * 180 / PI); console.log('calculateur grec : 254 tours de lune en 19 ans ; anomalie (crête à crête depuis le départ)', (ex * 180 / PI).toFixed(1), '°');
  /* les axes engrenés sont à la bonne distance */
  const A = Q.axes, M = Q.modules, d = (a, b) => Math.hypot(A[a][0] - A[b][0], A[a][1] - A[b][1]); for (const [a, b, za, zb, m] of [['b','c','b2','c1',M.bc], ['c','d','c2','d1',M.cd], ['d','e','d2','e2',M.de], ['e','b','e1','b3',M.eb], ['b','l','b2','l1',M.bc], ['l','m','l2','m1',M.lm], ['m','e','m3','e3',M.me], ['m','n','m2','n1',M.mn], ['e','f','e4','f1',M.ef], ['f','g','f2','g1',M.fg], ['g','h','g2','h1',M.gh], ['h','i','h2','i1',M.hi], ['n','o','n2','o1',M.no]]) ok(Math.abs(d(a, b) - m * (Z[za] + Z[zb]) / 2) < 1e-6, 'distance ' + a + b);
  /* le cadran des éclipses, calé sur le ciel réel : l'éclipse totale de Lune du 31 décembre 2028 est annoncée */
  let j = 0, vu = false, liste = []; for (let i = 0; i < 12; i++) { j = Q.prochaine(j / 365.2422 + 0.003, true); const s = Q.date(j).toISOString().slice(0, 10); liste.push(s); if (Math.abs(Q.date(j) - Date.UTC(2028, 11, 31, 16)) < 1.5 * 86400000) vu = true; } ok(vu, 'éclipse du 31/12/2028 : ' + liste.join(' ')); console.log('calculateur grec : prochaines éclipses de Lune annoncées :', liste.slice(0, 5).join(', ')); }
console.log(n - rate, '/', n, 'essais'); process.exit(rate ? 1 : 0);
