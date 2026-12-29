// Mesure des collisions sous Node : node essais-chocs.mjs [table|salon|doigt|tout] [--json sortie]
import fs from 'node:fs'; import { charger } from './essais-physique.mjs';
const ML = charger(['ml-noyau.js', 'vendor/planck.min.js', 'ml-matieres.js', 'ml-objets2.js', ...(process.env.OBJ ? [process.env.OBJ] : []), 'ml-plan.js', 'ml-monde.js', 'ml-obstacles.js', '../travailleur/travailleur.js', 'ml-lignee.js', 'ml-pensionnaires.js', 'ml-acquis.js']);
const mode = process.argv[2] || 'tout', S = 5;
// ——— trente créatures au hasard (toujours les mêmes)
function hasarde(k) {
  const r = ML.hasard(9000 + k), ch = (l) => l[r.entier(l.length)];
  const corps = ch(['galet', 'pomme-de-pin', 'brosse', 'bobine', 'bouchon', 'noix', 'feutrine', 'boule', 'chaussette', 'accordeon']);
  const p = { v: 1, id: 'h' + k, nom: 'h' + k, graine: k, pieces: [ML.plan.piece('corps', corps, 'corps', 0, 0)], liens: [], yeux: [] };
  const n = 2 + r.entier(3), c = p.pieces[0];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * c.l * 0.7, segs = [];
    for (let s = 0, m = 1 + r.entier(3); s < m; s++) segs.push({ objet: ch(['ressort', 'fil-de-fer', 'patte-feutre', 'allumette', 'membre', 'cuillere', 'pince']), l: 1.8 + 1.6 * r(), a: -90 + 60 * r.n(), min: -2.4, max: 2.4, force: 0.1 + 0.2 * r() });
    if (r() < 0.7) segs.push({ objet: ch(['gomme', 'chausson', 'petit-bouton', 'de-a-coudre', 'perle']), a: 0, deb: 0.38, dy: -0.3, role: 'pied', type: 'ressort', min: -0.6, max: 0.6, force: 0.2 });
    ML.plan.patte(p, 'corps', x, -c.h * 0.3, segs, ch([1, -1, 0]), 'q' + i);
  }
  return p;
}
const CREATURES = ML.pensionnaires.map((p) => ({ id: p.id, plan: p.plan, c: p.etapes.championne })).concat(Array.from({ length: 30 }, (_, k) => { const plan = hasarde(k); return { id: plan.id, plan, c: ML.commande.neuve(plan, 77 + k) }; }));
// ——— géométrie
const formes = (b, A) => { const l = []; for (let f = b.getFixtureList(); f; f = f.getNext()) { const s = f.getShape(), u = f.getUserData() || {}; if (s.m_type === 'circle') { const p = b.getWorldPoint(s.m_p); l.push({ c: [p.x * S, p.y * S], r: s.m_radius * S, u, b }); } else if (s.m_type === 'polygon') l.push({ p: s.m_vertices.map((v) => { const w = b.getWorldPoint(v); return [w.x * S, w.y * S]; }), u, b }); } return l; };
const axes = (p) => p.map((a, i) => { const b = p[(i + 1) % p.length], x = b[1] - a[1], y = a[0] - b[0], n = Math.hypot(x, y) || 1; return [x / n, y / n]; });
const proj = (f, ax) => { if (f.c) { const d = f.c[0] * ax[0] + f.c[1] * ax[1]; return [d - f.r, d + f.r]; } let a = 1e9, b = -1e9; for (const v of f.p) { const d = v[0] * ax[0] + v[1] * ax[1]; if (d < a) a = d; if (d > b) b = d; } return [a, b]; };
function sat(f, g) {
  let m = 1e9; const l = [].concat(f.p ? axes(f.p) : [], g.p ? axes(g.p) : []);
  if (f.c || g.c) { const c = f.c || g.c, o = f.c ? g : f; if (o.c) { return Math.max(0, f.r + g.r - Math.hypot(f.c[0] - g.c[0], f.c[1] - g.c[1])); } for (const v of o.p) { const x = v[0] - c[0], y = v[1] - c[1], n = Math.hypot(x, y) || 1; l.push([x / n, y / n]); } }
  for (const ax of l) { const [a, b] = proj(f, ax), [c, d] = proj(g, ax), o = Math.min(b - c, d - a); if (o <= 0) return 0; if (o < m) m = o; }
  return m;
}
const solY = (T, x) => { let y = -1e9; for (const s of T.sol) if (x >= s.x0 && x <= s.x1) y = Math.max(y, s.y0 + ((s.y1 - s.y0) * (x - s.x0)) / (s.x1 - s.x0 || 1)); return y; };
const corpsDe = (A) => A.tous || A.corps.map((b, i) => ({ b, i }));
const epais = (f) => { if (f.c) return 2 * f.r; let m = 1e9; for (const ax of axes(f.p)) { const [a, b] = proj(f, ax); m = Math.min(m, b - a); } return m; };
const dansPoly = (x, y, p) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
const contourMonde = (p, b) => ML.plan.contour(p).map(([x, y]) => { const w = b.getWorldPoint(ML.planck.Vec2(x / S, y / S)); return [w.x * S, w.y * S]; });
const part = (petit, grand) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0, k = 0; for (const [x, y] of petit) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { const x = x0 + ((i + 0.5) / 9) * (x1 - x0), y = y0 + ((j + 0.5) / 9) * (y1 - y0); if (dansPoly(x, y, petit)) { n++; if (dansPoly(x, y, grand)) k++; } } return n ? k / n : 0; };

function mesurer(terrain, c, S_) {
  const M = ML.monde(terrain, 1), A = M.poser(c.plan, c.c), P = c.plan.pieces, lies = new Set(); for (const l of c.plan.liens) { lies.add(l.a + '|' + l.b); lies.add(l.b + '|' + l.a); }
  const idx = {}; P.forEach((p, i) => (idx[p.id] = i));
  const paires = c.plan.liens.filter((l) => (P[idx[l.a]].cote || 0) === (P[idx[l.b]].cote || 0) && l.coulisse == null && !(ML.objets[P[idx[l.a]].objet] || {}).interne && !(ML.objets[P[idx[l.b]].objet] || {}).interne).map((l) => [idx[l.a], idx[l.b]]);
  const repos = paires.map(([i, j]) => part(contourMonde(P[j], A.corps[j]), contourMonde(P[i], A.corps[i])));
  const coince = {}, dedans = new Set();
  const poly = P.map((p) => ML.plan.contour(p).map(([x, y]) => ML.plan.monde(p, x, y))), deja = P.map((p, i) => P.map((q, j) => i !== j && sat({ p: poly[i] }, { p: poly[j] }) > 0.12));
  for (let n = 1; n <= 2400; n++) {
    M.pas(); if (n % 6 || n < 60) continue;
    const F = []; for (const { b } of corpsDe(A)) F.push(...formes(b));
    const obs = []; for (const o of A.piste.objets) if (o.corps) obs.push(...formes(o.corps));
    let ms = 0, mo = 0, ma = 0;
    for (const f of F) {
      const V = f.p || [[f.c[0], f.c[1] - f.r]];
      for (const v of V) { const d = solY(terrain, v[0]) - v[1]; if (d > ms) ms = d; if (d > S_.pire) { S_.pire = d; S_.qui = c.id + ' ' + f.u.piece + ' pas ' + n; } }
      for (const g of obs) { const d = sat(f, g); if (d > mo) mo = d; if (d > 0.5 * Math.min(epais(f), epais(g)) && d > 0.12) dedans.add(f.u.i + '>' + g.u.objet); }
      const cen = f.c || f.p.reduce((s, v) => [s[0] + v[0] / f.p.length, s[1] + v[1] / f.p.length], [0, 0]);
      if (solY(terrain, cen[0]) - cen[1] > 0.15) dedans.add(f.u.i + '>sol');
    }
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
      const f = F[i], g = F[j]; if (f.b === g.b || f.u.i === g.u.i || f.u.cote !== g.u.cote || lies.has(f.u.piece + '|' + g.u.piece) || f.u.libre || g.u.libre || deja[f.u.i][g.u.i]) continue;
      const d = sat(f, g); if (d > ma) ma = d;
      if (d > 0.25) { const k = f.u.i + '-' + g.u.i; coince[k] = (coince[k] || 0) + 6; if (coince[k] >= 120) S_.coinces.add(c.id + ':' + k); }
    }
    S_.n++; S_.sol += ms; S_.solM = Math.max(S_.solM, ms); S_.obs += mo; S_.obsM = Math.max(S_.obsM, mo); S_.auto += ma; S_.autoM = Math.max(S_.autoM, ma);
    paires.forEach(([i, j], k) => { const e = part(contourMonde(P[j], A.corps[j]), contourMonde(P[i], A.corps[i])) - repos[k]; S_.liees++; if (e > 0.35) S_.lieesMal++; if (e > S_.lieesM) S_.lieesM = e; });
  }
  for (const d of dedans) S_.traversees.add(c.id + ':' + d);
}
function trembler(terrain, c) {
  const M = ML.monde(terrain, 1, { leger: true }), A = M.poser(c.plan, null); let s = 0, n = 0;
  for (let k = 0; k < 1200; k++) { M.pas(); if (k < 720) continue; for (const { b } of corpsDe(A)) { const v = b.getLinearVelocity(); s += Math.hypot(v.x, v.y) * S + Math.abs(b.getAngularVelocity()) * 0.5; n++; } }
  return s / n;
}
const neuf = () => ({ n: 0, sol: 0, solM: 0, obs: 0, obsM: 0, auto: 0, autoM: 0, pire: 0, qui: '', liees: 0, lieesMal: 0, lieesM: 0, traversees: new Set(), coinces: new Set() });
const F = (x) => x.toFixed(3);
const salonT = () => ML.parcours.terrain(ML.parcours.decouverte());
const terrains = { table: ML.terrains.table, salon: null };
for (const nom of ['table', 'salon']) {
  if (mode !== 'tout' && mode !== nom) continue;
  const T = nom === 'table' ? terrains.table : salonT(), s = neuf(); let tr = 0, trM = 0;
  for (const c of CREATURES) { mesurer(T, c, s); if (nom === 'table') { const t = trembler(T, c); tr += t; trM = Math.max(trM, t); } }
  console.log(`[${nom}] sol moy ${F(s.sol / s.n)} max ${F(s.solM)} cm (${s.qui}) | obstacles moy ${F(s.obs / s.n)} max ${F(s.obsM)} | entre pièces moy ${F(s.auto / s.n)} max ${F(s.autoM)} | voisines repliées l'une dans l'autre ${(100 * s.lieesMal / (s.liees || 1)).toFixed(1)} % (max +${F(s.lieesM)}) | traversées ${s.traversees.size} | paires coincées ${s.coinces.size}` + (nom === 'table' ? ` | tremblement moy ${F(tr / CREATURES.length)} max ${F(trM)} cm/s` : ''));
  if (process.env.DETAIL) console.log([...s.traversees].join(' '), '\n', [...s.coinces].join(' '));
}
if (mode === 'tout' || mode === 'doigt') { // le doigt tire la pièce principale sous la table, puis à travers un meuble
  let m = 0, som = 0, qui = '';
  const T = salonT();
  for (const c of CREATURES.slice(0, 20)) {
    const M = ML.monde(ML.terrains.table, 1), A = M.poser(c.plan, null); for (let i = 0; i < 200; i++) M.pas();
    const i = A.iRacine, k = M.saisir(A, c.plan.pieces[i].id, A.poses[3 * i], A.poses[3 * i + 1]); let d = 0;
    for (let n = 0; n < 240; n++) { M.bouger(A.poses[3 * i] + 2, -15, k); M.pas(); if (n % 6 === 0) for (const { b } of corpsDe(A)) for (const f of formes(b)) for (const v of f.p || [[f.c[0], f.c[1] - f.r]]) d = Math.max(d, -v[1]); }
    if (d > m) qui = c.id;
    m = Math.max(m, d); som += d;
  }
  console.log(`[doigt] enfoncement sous la table quand on tire vers le bas : moy ${F(som / 20)} max ${F(m)} cm (${qui})`);
}
{ const lire = () => { let e = 0, em = 0, n = 0; for (const o of Object.values(ML.objets)) { const c = ML.plan.contour({ objet: o.id, l: o.l, h: o.h }), cv = ML.plan.convexes(c); const a = (q) => { let s = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) s += q[j][0] * q[i][1] - q[i][0] * q[j][1]; return Math.abs(s / 2); }; const d = Math.abs(cv.reduce((t, q) => t + a(q), 0) - a(c)) / a(c); e += d; em = Math.max(em, d); n++; } return [e / n, em]; };
  const [e, em] = lire(); if (mode === 'tout') console.log(`[silhouette] écart d'aire physique/dessin : moy ${(100 * e).toFixed(2)} % max ${(100 * em).toFixed(2)} % (+ peau planck 0,05 cm)`); }
if (mode === 'tout' || mode === 'cout') for (const p of ML.pensionnaires.concat([{ id: 'h3', plan: hasarde(3), etapes: {} }])) { const M = ML.monde(null, 1, { leger: true }); M.poser(p.plan, p.etapes.championne || ML.commande.neuve(p.plan, 3)); let best = 1e9; for (let r = 0; r < 3; r++) { const t = performance.now(); for (let i = 0; i < 2400; i++) M.pas(); best = Math.min(best, (performance.now() - t) / 2.4); } console.log('  coût ' + p.id.padEnd(14) + best.toFixed(0) + ' µs/pas'); }
