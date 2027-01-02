/* node essais-physique.mjs : cent coups sans écran. Aucune boule ne traverse, ne sort, ni ne roule sans fin. */
import { createRequire } from 'node:module';
const BI = createRequire(import.meta.url)('./bi-physique.js');
try { createRequire(import.meta.url)('./bi-pays.js'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
let s = 7; const hasard = () => (s = (s * 16807) % 2147483647) / 2147483647;
const TYPES = ['blanche', 'bombe', 'aimant', 'neige', 'savon', 'gluante', 'dormeuse', 'ressort', 'panique'];
function serie(nom, monde, coups, table) {
  let M = monde(), pire = 0, long = 0, sorties = 0, fautes = 0, trous = 0, evt = 0;
  for (let c = 0; c < coups; c++) {
    if (M.boules.filter((b) => b.on).length < 5) M = monde();
    const L = M.boules.filter((b) => b.on), b = table ? L.find((x) => x.id === 0) || L[0] : L[c % L.length];
    if (table) BI.changer(b, TYPES[c % TYPES.length]);
    const a = hasard() * 6.283; BI.frapper(M, b, Math.cos(a), Math.sin(a), c % 10 === 0 ? 5.2 : .3 + hasard() * 4.9, hasard() * 2 - 1, hasard() * 2 - 1);
    let t = 0, last = '';
    do {
      if (t > 12 && t < 12.02) last = M.boules.filter((q) => q.on && (q.vx || q.vz)).map((q) => [q.id, q.x.toFixed(3), q.z.toFixed(3), q.y.toFixed(3), q.vx.toFixed(3), q.vz.toFixed(3), q.dodo.toFixed(2)].join(',')).join(' ; ');
      const avant = M.boules.map((x) => [x.x, x.z]); BI.pas(M, 1 / 60); t += 1 / 60; evt += M.ev.length; trous += M.ev.filter((e) => e.k === 'trou').length; for (const e of M.ev) { if (e.k === 'trou' && e.t.voie) { const [x, z, vx, vz] = BI.voies[e.t.voie].sortie; Object.assign(e.b, { on: true, x, z, y: M.relief(x, z).h, vx, vz }); } if (e.k === 'plouf') Object.assign(e.b, { on: true, x: e.b.rx, z: e.b.rz, y: M.relief(e.b.rx, e.b.rz).h }); } M.ev.length = 0;
      M.boules.forEach((x, i) => { if (!x.on) return; if (!isFinite(x.x + x.z + x.vx + x.vz)) fautes++; if (Math.abs(x.x) > M.lx || Math.abs(x.z) > M.lz) sorties++; if (M.relief ? 0 : Math.hypot(x.x - avant[i][0], x.z - avant[i][1]) > 7 / 60 + .02) fautes++; });
    } while (BI.bouge(M) && t < 40);
    if (t > 10 && process.env.VOIR) console.log('long', t.toFixed(1), M.boules.filter((q) => q.on).map((q) => [q.id, q.x.toFixed(3), q.z.toFixed(3), q.y.toFixed(3), Math.hypot(q.vx, q.vz).toFixed(3), q.wy.toFixed(1)].join(',')).filter((_, i) => true).join(' | '), 'fin', last);
    long = Math.max(long, t); if (BI.bouge(M)) fautes++;
    const V = M.boules.filter((x) => x.on);
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (Math.abs(V[i].y - V[j].y) < .03) pire = Math.max(pire, (V[i].r + V[j].r - Math.hypot(V[i].x - V[j].x, V[i].z - V[j].z)) / V[i].r);
    BI.vieillir(M);
    const blanche = M.boules.find((x) => x.id === 0); if (table && blanche && !blanche.on) Object.assign(blanche, { on: true, x: -.7, z: 0 });
  }
  console.log(`${nom} : ${coups} coups, plus long ${long.toFixed(1)} s, recouvrement max au repos ${(pire * 100).toFixed(1)} % du rayon, sorties ${sorties}, fautes ${fautes}, en poche ${trous}, événements ${evt}`);
  return !sorties && !fautes && pire < .25 && long < 30;
}
const tapis = () => { const M = BI.table(); M.boules.push(BI.boule(0, 'blanche', -.7, 0)); let i = 1; for (let a = 0; a < 5; a++) for (let k = 0; k <= a; k++) M.boules.push(BI.boule(i++, 'pleine', .6 + a * .067, (k - a / 2) * .077)); return M; };
let bon = serie('billard', tapis, 100, true);
if (BI.pays) bon = serie('pays des billes', () => { const M = BI.pays(); for (let i = 0; i < 8; i++) M.boules.push(BI.bille(i, -1.25 + (i % 4) * .2, -.12 + (i >> 2) * .2)); M.boules.push(BI.caillou()); M.boules.forEach((b) => { b.y = M.relief(b.x, b.z).h; }); return M; }, 100, false) && bon;
console.log(bon ? 'BON' : 'MAUVAIS'); process.exit(bon ? 0 : 1);
