/* La peau du ciel · essais de la ville de savon, sans navigateur : node essais-mousse.mjs */
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('./bu-mousse.js');
const germes = (n, a, b, graine) => { const r = M.hasard(graine), g = [], d = Math.sqrt(4 * a * b / n) * 0.72; for (let k = 0; g.length < n && k < 1e5; k++) { const x = (r() * 2 - 1) * a * 0.95, y = (r() * 2 - 1) * b * 0.95; if (g.every((h) => (h.x - x) ** 2 + (h.y - y) ** 2 > d * d * (k > 5e4 ? 0.3 : 1))) g.push({ x, y }); } return g; };
const somme = (m) => { m.mesurer(); return m.cellules().reduce((s, c) => s + c.aire, 0); };
let echecs = 0;
const dire = (nom, bon, detail) => { if (!bon) echecs++; console.log((bon ? 'bon    ' : 'ÉCHEC  ') + nom + ' — ' + detail); };

for (const [nom, m] of [['ville 32×21', M.ville(31.9, 21, 5)], ['ville 43×21', M.ville(43, 21, 5)], ['300 cellules', M.Mousse.voronoi(germes(300, 34, 22, 5), { a: 34, b: 22 })]]) {
  for (let i = 0; i < 900; i++) m.pas();
  const s0 = somme(m), g = m.angles();
  for (let i = 0; i < 600; i++) m.pas();
  dire(nom + ' au repos', m.verifier().length === 0 && m.croisements() === 0 && g.moyen < 4 && Math.abs(somme(m) - s0) / s0 < 0.001,
    m.cellules().length + ' cellules, écart moyen à 120° ' + g.moyen.toFixed(2) + '°, aires ' + s0.toFixed(1) + ' → ' + somme(m).toFixed(1) + ' cm²');
  const t = process.hrtime.bigint(); for (let i = 0; i < 300; i++) m.avancer(1 / 30);
  const ms = Number(process.hrtime.bigint() - t) / 1e6 / 300;
  dire(nom + ' coût', ms < 4, ms.toFixed(2) + ' ms par image (4 pas), sur la machine d\'essai');
  /* gestes au hasard */
  const r = M.hasard(11), a = m.a, b = m.b, s1 = somme(m);
  let casse = 0, pire = 0;
  for (let n = 0; n < 2000; n++) {
    const x = (r() * 2 - 1) * a * 0.9, y = (r() * 2 - 1) * b * 0.9, q = r();
    if (q < 0.2) { const c = m.celluleEn(x, y); if (c >= 0 && m.cellules().length > 100) m.percer(c); }
    else if (q < 0.35) { const e = m.paroiProche(x, y, 3); if (e >= 0 && m.cellules().length > 100) m.rompre(e); }
    else if (q < 0.55) { const dx = (r() - 0.5) * 2, dy = (r() - 0.5) * 2; for (let i = 0; i < 6; i++) { m.pousser(x + dx * i, y + dy * i, dx, dy, 3 + r() * 3); m.pas(); } }
    else if (q < 0.7) { const c = m.celluleEn(x, y); if (c >= 0) for (let i = 0; i < 20; i++) { m.gonfler(c, 0.3); m.pas(); } }
    else if (q < 0.8) { for (let i = 0; i < 20; i++) { m.comprimer(x, y, (q < 0.75 ? 1 : -1) * 0.015, 7); m.pas(); } }
    else if (m.cellules().length < 560) for (let i = 0; i < 3; i++) { m.semer(x + i, y, 0.85, 7); m.pas(); }
    for (let i = 0; i < 8; i++) m.pas();
    m.evenements.length = 0;
    if (n % 50 === 49) { if (m.verifier().length) { casse++; break; } pire = Math.max(pire, m.croisements()); }
  }
  for (let i = 0; i < 1500; i++) m.pas();
  const fin = m.croisements();
  dire(nom + ' après 2000 gestes', casse === 0 && m.verifier().length === 0 && fin === 0 && Math.abs(somme(m) - s1) / s1 < 0.002,
    'graphe ' + (casse ? 'CASSÉ' : 'entier') + ', ' + m.cellules().length + ' cellules, croisements à la fin ' + fin + ' (passagers au pire ' + pire + '), angles ' + m.angles().moyen.toFixed(2) + '°');
}
process.exit(echecs ? 1 : 0);
