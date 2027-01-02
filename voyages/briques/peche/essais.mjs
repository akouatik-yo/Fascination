/* Des milliers de coups de ligne sans écran : tout se prend, rien ne se bloque. node essais.mjs */
import { createRequire } from 'node:module';
const PE = createRequire(import.meta.url)('./pe-regles.js');
let g = 7; const hasard = () => (g = (g * 48271) % 2147483647) / 2147483647;
const pris = {}; let carnet = null, ratés = 0, lances = 0, effraies = 0, pire = 0; const durees = [];
for (let n = 0; n < 600; n++) {
  const P = PE.partie({ hasard, heure: n % 24, jour: 'j' + (n % 9), carnet });
  const habile = n % 3; let tient = false, t = 0, debut = 0, sorties = 0;
  while (sorties < 3 && t < 600) {
    t += 1 / 30;
    if (P.phase === 'repos') { P.lancer(hasard() * 2.4 - 1.2, hasard() * 2.4 - 1.4); lances++; debut = t; }
    if (P.phase === 'touche' && P.tp > .3 && hasard() < [.01, .06, .2][habile]) P.ferrer();
    else if (P.phase === 'attente' && hasard() < [.004, .001, 0][habile]) { P.ferrer(); effraies++; }
    if (P.phase === 'combat') tient = habile === 0 ? true : tient ? P.tension < .85 : P.tension < .3;
    for (const e of P.avancer(1 / 30, tient)) { if (e.t === 'recrache') ratés++; if (e.t === 'montre') { pris[e.id] = (pris[e.id] || 0) + 1; sorties++; durees.push(t - debut); hasard() < .5 ? P.garder() : P.relacher(); } }
    if (!Number.isFinite(P.bouchon.x + P.bouchon.z + P.tension)) throw new Error('nombre perdu');
    if (P.tp > pire && P.phase !== 'repos') pire = P.tp;
  }
  if (sorties < 3) throw new Error('bloqué : ' + n + ' ' + P.phase + ' ' + t);
  carnet = P.carnet;
}
const manque = PE.PRISES.filter((p) => !pris[p.id]).map((p) => p.id);
durees.sort((a, b) => a - b);
console.log('prises', Object.values(pris).reduce((a, b) => a + b, 0), '· sortes', Object.keys(pris).length, '/', PE.PRISES.length, '· jamais', manque.join() || 'aucune');
console.log('lancers', lances, '· recrachés', ratés, '· plus longue phase', pire.toFixed(1), 's · durée médiane d’une prise', durees[durees.length >> 1].toFixed(1), 's, 95 %', durees[durees.length * .95 | 0].toFixed(1), 's');
console.log(Object.entries(pris).map(([k, v]) => k + ' ' + v).join(', '));
if (manque.length) process.exit(1);
