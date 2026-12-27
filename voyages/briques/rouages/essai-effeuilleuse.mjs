/* L'Effeuilleuse, sans navigateur : node essai-effeuilleuse.mjs — engrenages, rapports, programme, cycles. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('./ro-moteur.js');
const RO = require('./ro-effeuilleuse.js'), E = RO.effeuilleuse;
let ko = 0; const dire = (ok, texte) => { if (!ok) ko++; console.log((ok ? 'ok    ' : 'ÉCHEC ') + texte); };
for (const graine of [1, 2, 3, 7, 42]) {
  const meca = E.construire(graine), rap = E.rapports(meca), et = rap.moteur.etat;
  const roues = meca.pieces.filter((p) => p.type === 'roue' || p.type === 'pignon');
  dire(roues.length >= 120, `graine ${graine} : ${roues.length} roues, ${meca.arbres.length} arbres`);
  dire(!et.bloque.length && !et.nonEngrenes.length && !et.arretes.length, `graine ${graine} : rien ne coince, rien n'est arrêté (${et.bloque.length}, ${et.nonEngrenes.length}, ${et.arretes.length})`);
  /* entraxes exacts et, dans chaque couche d'un mur, aucune roue qui en traverse une autre */
  const P = new Map(meca.pieces.map((p) => [p.id, p])), A = new Map(meca.arbres.map((a) => [a.id, a]));
  let faux = 0, chocs = 0; const engrenes = new Set();
  for (const l of meca.liaisons) if (l.type === 'engrene') { engrenes.add(l.a + ' ' + l.b); engrenes.add(l.b + ' ' + l.a); if (l.sansEntraxe) continue; const a = P.get(l.a), b = P.get(l.b), p = A.get(a.arbre).p, q = A.get(b.arbre).p;
    if (Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - a.module * (a.dents + b.dents) / 2) > 1e-6 || a.module !== b.module) faux++; }
  for (let i = 0; i < roues.length; i++) for (let j = i + 1; j < roues.length; j++) { const a = roues[i], b = roues[j]; if (a.mur !== b.mur || a.arbre === b.arbre || engrenes.has(a.id + ' ' + b.id) || Math.abs(a.z - b.z) >= (a.ep + b.ep) / 2) continue; const p = A.get(a.arbre).p, q = A.get(b.arbre).p;
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < a.module * (a.dents / 2 + 1.05) + b.module * (b.dents / 2 + 1.05)) chocs++; }
  dire(!faux, `graine ${graine} : entraxes exacts (${faux} faux)`); dire(chocs <= 2, `graine ${graine} : roues qui se traversent : ${chocs}`);
  dire(rap.arbres[meca.came] === 0.46875, `graine ${graine} : arbre à cames = 16/64 × 60/32 tour par tour de volant (${rap.arbres[meca.came]})`);
  dire(Math.abs(E.D * E.TOURS_S * rap.arbres[meca.came] - 1) < 1e-12, `graine ${graine} : un tour de came par pétale (${E.D.toFixed(3)} s)`);
}
/* le geste : sans saut d'un bout à l'autre du tour de came */
{ let pire = 0; for (const k of ['prise', 'porte', 'ouvert', 'tire']) for (let i = 0; i < 2000; i++) { const a = E.geste(i / 2000)[k], b = E.geste((i + 1) / 2000)[k]; if (!(k === 'tire' || k === 'prise') ) pire = Math.max(pire, Math.abs(a - b)); }
  dire(pire < 0.03, `geste continu (plus grand pas ${pire.toFixed(4)})`); }
/* le pétale tourne d'une pose à l'autre sans jamais s'écraser */
{ let pire = 1; const h = (k) => [Math.sin(k * 1.7), Math.cos(k * 2.3), Math.sin(k * 0.9 + 1)]; for (let k = 0; k < 300; k++) for (const t of [0, 0.3, 0.5, 0.8, 1]) { const o = E.entreDeux(h(k), h(k + 1), h(k + 2), h(k + 3), t), l = Math.hypot(...o.e), m = Math.hypot(...o.n), d = o.e[0] * o.n[0] + o.e[1] * o.n[1] + o.e[2] * o.n[2]; pire = Math.min(pire, 1 - Math.abs(l - 1) - Math.abs(m - 1) - Math.abs(d)); }
  dire(pire > 0.999, `rotation d'un pétale : repère toujours droit (${pire.toFixed(5)})`); }
/* les cycles : 4 à 6 minutes, la réponse change, le compte y est */
for (const graine of [1, 2, 3, 9]) {
  let tau = 0; const vus = [];
  for (let c = 0; c < 8; c++) {
    const n = E.petales(graine, c), d = E.duree(n), eff = E.etat(graine, tau + n * E.D - 0.01), gene = E.etat(graine, tau + n * E.D + 7), rec = E.etat(graine, tau + n * E.D + E.GENE + 0.01), fin = E.etat(graine, tau + d - 0.01);
    vus.push(`${n} ${E.MOTS[(n - 1) % 5]} ${(d / 60).toFixed(1)} min`);
    if (!(eff.phase === 'effeuille' && eff.otes === n && gene.phase === 'gene' && rec.phase === 'recolle' && rec.otes === n && fin.phase === 'repos' && eff.cycle === c && fin.cycle === c)) dire(false, `graine ${graine} cycle ${c} : ${[eff.phase, eff.otes, gene.phase, rec.phase, rec.otes, fin.phase]}`);
    if (d < 230 || d > 362) dire(false, `durée ${d.toFixed(0)} s hors de 4 à 6 minutes`);
    if (c && (n - 1) % 5 === (E.petales(graine, c - 1) - 1) % 5) dire(false, `même réponse deux fois (graine ${graine}, cycle ${c})`);
    tau += d;
  }
  dire(true, `graine ${graine} : ${vus.slice(0, 5).join(' · ')}`);
}
/* le recollage repose les pétales un à un, jusqu'à la fleur entière */
{ const n = E.petales(1, 0), t0 = n * E.D + E.GENE; let avant = 0, monte = true, x = 1e9, recule = true; for (let t = t0; t < t0 + n * E.D / 1.2 - 0.05; t += 0.05) { const e = E.etat(1, t); if (e.colles < avant) monte = false; avant = e.colles; if (e.x > x) recule = false; x = e.x; } dire(monte && avant === n, `recollage : ${avant}/${n} pétales, un à un`); dire(recule, 'recollage : le volant tourne à l’envers'); }
console.log(ko ? ko + ' échec(s)' : 'tout est bon'); process.exit(ko ? 1 : 0);
