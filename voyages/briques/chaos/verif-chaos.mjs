/* Le Tisserand du chaos · vérification des systèmes (sans navigateur) : node verif-chaos.mjs
   1. équations comparées à une écriture indépendante ; 2. ordre 4 de la méthode et erreur du pas retenu ;
   3. boîte et exposant de Lyapunov annoncés ; 4. deux fils : identiques → identiques, perturbés → séparation ; 5. régime calme. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ici = new URL('.', import.meta.url);
globalThis.CH = { systemes: {} };
vm.runInThisContext(readFileSync(new URL('ch-systemes.js', ici), 'utf8'), { filename: 'ch-systemes.js' });
const S = globalThis.CH.systemes, { sin, hypot, log, abs, max } = Math;
let bon = 0, mauvais = 0;
const ok = (v, t) => { v ? bon++ : mauvais++; console.log((v ? '  ok  ' : 'ÉCHEC ') + t); };

const ECRITURE = {
  lorenz: (x, y, z, s, r, b) => [s * y - s * x, x * r - x * z - y, x * y - b * z],
  rossler: (x, y, z, a, b, c) => [-(y + z), x + a * y, b + x * z - c * z],
  aizawa: (x, y, z, a, b, c, d, e, f) => [x * z - b * x - d * y, d * x + y * z - b * y, c + a * z - z ** 3 / 3 - (x * x + y * y) - (x * x + y * y) * e * z + f * z * x ** 3],
  thomas: (x, y, z, b) => [sin(y) - b * x, sin(z) - b * y, sin(x) - b * z],
  halvorsen: (x, y, z, a) => [-(a * x + 4 * (y + z) + y * y), -(a * y + 4 * (z + x) + z * z), -(a * z + 4 * (x + y) + x * x)],
  dadras: (x, y, z, a, b, c, d, e) => [y - a * x + b * y * z, c * y + z * (1 - x), d * x * y - e * z],
  newton: (x, y, z, a, b) => [y * (1 + 10 * z) - a * x, 5 * x * z - x - 0.4 * y, b * z - 5 * x * y],
  jetstream: (x, y, z, a, b, F, G) => [a * (F - x) - y * y - z * z, (x - 1) * y - b * x * z + G, b * x * y + (x - 1) * z]
};
const ecart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const id in S) {
  const s = S[id], p = s.defauts(), e = s.depart.slice(), o = [0, 0, 0]; let pire = 0;
  for (let i = 0; i < 4000; i++) { s.pas(e); s.derivee(e, p, o); const r = ECRITURE[id](...e, ...p); pire = max(pire, ecart(o, r) / (1 + hypot(...r))); }
  ok(pire < 1e-12, `${s.nom} : équations conformes (écart relatif ${pire.toExponential(1)})`);
  // convergence : même durée courte, pas h, h/2, comparés à h/64
  const duree = 120 * s.dt, aller = (h) => { const q = e.slice(); for (let i = 0, n = Math.round(duree / h); i < n; i++) s.pas(q, h); return q; };
  const ref = aller(s.dt / 64), e1 = ecart(aller(s.dt * 2), ref), e2 = ecart(aller(s.dt), ref), ordre = Math.log2(e1 / e2);
  ok(ordre > 3 && e2 / s.rayon < 2e-4, `${s.nom} : ordre ${ordre.toFixed(2)}, erreur après 120 pas = ${(e2 / s.rayon).toExponential(1)} rayon`);
  let w = [e[0] + 1e-8 * s.rayon, e[1], e[2]], som = 0, dehors = 0, vs = []; const d0 = 1e-8 * s.rayon, n = 5e5;
  for (let i = 0; i < n; i++) { s.pas(e); s.pas(w); const d = ecart(e, w); som += log(d / d0); for (let c = 0; c < 3; c++) w[c] = e[c] + (w[c] - e[c]) * d0 / d; if (ecart(e, s.centre) > s.rayon * 1.02) dehors++; if (i % 25 === 0) vs.push(s.vitesse(e)); }
  const ly = som / n / s.dt; vs.sort((a, b) => a - b);
  ok(ly > 0.01 && abs(ly - s.lyapunov) < max(0.02, 0.12 * s.lyapunov), `${s.nom} : exposant de Lyapunov ${ly.toFixed(3)} (annoncé ${s.lyapunov})`);
  ok(dehors / n < 0.03, `${s.nom} : ${(100 - 100 * dehors / n).toFixed(1)} % du temps dans la boule annoncée ; vitesse médiane ${vs[vs.length >> 1].toFixed(2)}`);
}
const L = S.lorenz;
{ const a = L.depart.slice(), b = L.depart.slice(); let pareil = true; for (let i = 0; i < 2e5; i++) { L.pas(a); L.pas(b); if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2]) { pareil = false; break; } } ok(pareil, 'deux départs identiques : identiques au bit près après 200 000 pas'); }
{ const a = L.depart.slice(), b = L.depart.slice(); b[0] += 1e-9; let t = 0, un = 0; for (; t < 60 && !un; t += L.dt) { L.pas(a); L.pas(b); if (ecart(a, b) > 1) un = t; } ok(un > 15 && un < 32, `écart 1e-9 : dépasse 1 à t = ${un.toFixed(1)}`); }
{ const p = L.defauts(); p[1] = 14; const a = [-4.8, -7, 20], b = [-2.8, -7, 20]; for (let i = 0; i < 16000; i++) { L.pas(a, L.dt, p); L.pas(b, L.dt, p); } ok(ecart(a, b) < 1e-9, `régime calme (ρ = 14) : l’écart s’efface (${ecart(a, b).toExponential(1)})`); }
console.log(`\n${bon} vérifications passées, ${mauvais} en échec`); process.exit(mauvais ? 1 : 0);
