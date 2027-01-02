/* cabine · essais des points de vue sur des réseaux tirés au hasard (sans écran) : node essais.mjs [nombre] */
import './cb-vues.js';
const CB = globalThis.CB, Y = 76, T = { x0: -120, x1: 120, z0: -65, z1: 65, y: Y };
let g = 1; const h = () => (g = (g * 48271) % 2147483647) / 2147483647, entre = (a, b) => a + h() * (b - a);
const TAILLES = { 'grande-gare': [34, 14, 18], gare: [20, 10, 13], maison: [13, 11, 14], boulangerie: [14, 11, 13], chalet: [12, 10, 12], clocher: [10, 10, 34], sapin: [7, 7, 14], passage: [8, 12, 6], fleurs: [8, 8, 2], palissade: [20, 2, 4] };
const N = +process.argv[2] || 300; let min = 99, somme = 0, fautes = [], pire = null; const compte = {};
for (let i = 0; i < N; i++) {
  g = 7 + i * 977;
  const collines = Array.from({ length: Math.floor(entre(0, 5)) }, () => [entre(-110, 110), entre(-55, 55), entre(8, 30), entre(4, 34)]);
  const sol = (x, z) => Y + collines.reduce((s, [a, b, r, k]) => s + k * Math.max(0, 1 - Math.hypot(x - a, z - b) / r), 0);
  const lac = h() < .5 ? [entre(-80, 80), entre(-40, 40), entre(8, 25)] : null, eau = (x, z) => lac && Math.hypot(x - lac[0], z - lac[1]) < lac[2] ? Y - .5 : null;
  const vide = i % 10 === 0, objets = [];
  const noms = Object.keys(TAILLES);
  if (!vide) for (let k = 0, n = Math.floor(entre(1, 40)); k < n; k++) { const modele = k === 0 && h() < .8 ? 'gare' : noms[Math.floor(h() * noms.length)], [l, p, ht] = TAILLES[modele], x = entre(-105, 105), z = entre(-52, 52), y = sol(x, z); objets.push({ id: 'o' + k, modele, x, y, z, ry: 0, boite: { min: [x - l / 2, y, z - p / 2], max: [x + l / 2, y + ht, z + p / 2] } }); }
  const voies = [];
  if (!vide) for (let k = 0, n = Math.floor(entre(0, 3)); k < n; k++) { const cx = entre(-40, 40), cz = entre(-15, 15), rx = entre(20, 70), rz = entre(14, 45), pont = h() < .5 ? entre(6, 20) : 0, pts = []; for (let j = 0; j <= 150; j++) { const a = j / 150 * Math.PI * 2, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz; pts.push([x, Math.max(sol(x, z), Y + pont * Math.max(0, Math.sin(a))) + .2, z]); } voies.push({ pts }); }
  const porte = { x: 120, y: sol(119, 10), z: 10 }, tunnel = { x: -117, y: sol(-117, -10), z: -10 };
  const S = { objets, voies, sol, eau, table: T, porte, tunnel }, t0 = performance.now(), V = CB.vues(S), ms = performance.now() - t0;
  somme += ms; if (V.length < min) { min = V.length; pire = { i, vide, n: objets.length, ids: V.map((v) => v.id) }; }
  for (const v of V) {
    compte[v.id] = (compte[v.id] || 0) + 1;
    if (![...v.oeil, ...v.regard, ...v.pied].every(Number.isFinite)) fautes.push(i + ' ' + v.id + ' : non fini');
    if (v.id === 'porte') continue;
    if (objets.some((o) => o.boite.max[1] - o.boite.min[1] > 1.4 && v.oeil.every((c, k) => c > o.boite.min[k] && c < o.boite.max[k]))) fautes.push(i + ' ' + v.id + ' : œil dans un objet');
    if (v.oeil[0] > T.x0 && v.oeil[0] < T.x1 && v.oeil[2] > T.z0 && v.oeil[2] < T.z1 && v.oeil[1] < sol(v.oeil[0], v.oeil[2]) + 1) fautes.push(i + ' ' + v.id + ' : œil sous le sol');
  }
}
console.log(`${N} réseaux : au moins ${min} vues, ${(somme / N).toFixed(0)} ms en moyenne, ${fautes.length} faute(s)`);
console.log(Object.entries(compte).map(([k, v]) => k + ' ' + Math.round(100 * v / N) + '%').join(' · '));
if (min < 10) console.log('pire :', JSON.stringify(pire));
if (fautes.length) console.log(fautes.slice(0, 8));
process.exit(fautes.length || min < 10 ? 1 : 0);
