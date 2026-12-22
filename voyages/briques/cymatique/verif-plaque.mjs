// Modes propres de plaque : contre la littérature, et une méthode contre l'autre. node verif-plaque.mjs
import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const ici = new URL('.', import.meta.url), ctx = vm.createContext({ console, setTimeout });
for (const f of ['cy-plaque-modes.js', 'cy-plaque-formes.js']) vm.runInContext(readFileSync(new URL(f, ici), 'utf8'), ctx);
const { modes, formes } = ctx.CY; let echecs = 0;
const dit = (ok, t) => { if (!ok) echecs++; console.log((ok ? 'ok   ' : 'NON  ') + t); };
const chrono = (nom, f) => { const t = performance.now(), r = f(); console.log(`     (${nom} : ${(performance.now() - t).toFixed(0)} ms)`); return r; };
function compare(nom, calc, ref, tol) { let pire = 0; ref.forEach((r, i) => { pire = Math.max(pire, Math.abs(calc[i] / r - 1)); }); dit(pire <= tol, `${nom} : écart max ${(pire * 100).toFixed(2)} % (toléré ${tol * 100} %)\n       calcul ${ref.map((_, i) => calc[i].toFixed(2)).join('  ')}\n       réf.   ${ref.map((r) => r.toFixed(2)).join('  ')}`); }
const elast = (r) => Array.from(r.lam).filter((l) => l > 0.5);
const uniq = (L) => L.filter((v, i) => !i || Math.abs(v / L[i - 1] - 1) > 1e-6);

// Narita, EPI Int. J. Eng. 5(1) 2022, 26-36, tableau 17 (plaque libre, ν = 0,3, valeurs convergées ; il y redonne aussi Leissa, J. Sound Vib. 31, 1973,
// dont les valeurs sont des bornes supérieures à moins de 1 %). Fréquence réduite ωa²√(ρh/D).
const carre = chrono('carré', () => modes.direct(formes.demande('carre', { nu: 0.3 })));
compare('carré libre, ν = 0,3, Narita 2022', elast(carre), [13.468, 19.596, 24.270, 34.801, 34.801, 61.093], 2e-4);
compare('carré libre, ν = 0,3, Leissa 1973', elast(carre), [13.489, 19.789, 24.432, 35.024, 35.024, 61.526], 0.01);
const rect = chrono('rectangle 1,5', () => modes.direct(formes.demande('rectangle', { nu: 0.3, b: 1.5 })));
compare('rectangle libre a/b = 2/3, Narita 2022', elast(rect), [8.9314, 9.5171, 20.599, 22.182, 25.651, 29.791], 2e-4);
compare('rectangle libre a/b = 2/3, Leissa 1973', elast(rect), [8.9459, 9.6015, 20.735, 22.353, 25.867, 29.973], 0.01);
// Leissa, NASA SP-160 (1969), tableaux 2.5 (annoncé ν = 0,33, en fait 1/3 : Dong et Liu, arXiv 2610.29194, annexe A) et 2.6 (ν = 0,25)
const D = formes.demande('disque', { nu: 1 / 3 }), disque = chrono('disque exact', () => modes.direct(D)), disque25 = modes.direct({ ...D, nu: 0.25 });
const ordre = [[2, 0], [0, 1], [3, 0], [1, 1], [2, 1], [0, 2]], disq = (r) => ordre.map(([n, s]) => r.lam[r.noms.findIndex((m) => m && m[0] === n && m[1] === s)] / 4);
compare('disque libre, ν = 1/3, Leissa 1969 (rayon)', disq(disque), [5.253, 9.084, 12.23, 20.52, 35.25, 38.55], 1.2e-3);
compare('disque libre, ν = 0,25, Leissa 1969 (rayon)', disq(disque25), [5.513, 8.890, 12.75, 20.41, 35.28, 38.34], 1.2e-3);
const N = ctx.CY.modes.NOYAU(), gen = chrono('disque par le solveur de contours', () => N.contour(D));
{ const a = elast(gen), b = elast(disque); for (const [n, tol] of [[20, 1e-4], [60, 2e-3], [100, 0.03]]) { let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(a[i] / b[i] - 1)); dit(p < tol, `solveur de contours contre solution exacte du disque, ${n} modes : ${p.toExponential(1)}`); } }
for (const id of ['violon', 'etoile', 'feuille']) {
  const L = [24, 28].map((degre) => elast(chrono(`${id}, degré ${degre}`, () => modes.direct({ ...formes.demande(id, { nu: 0.3 }), degre }))));
  for (const [n, tol] of [[10, 0.002], [40, 0.012], [70, 0.05]]) { let e = 0; for (let i = 0; i < n; i++) e = Math.max(e, Math.abs(L[0][i] / L[1][i] - 1)); dit(e < tol, `${id}, ${n} modes, degré 24 contre 28 : ${(e * 100).toFixed(3)} %`); }
}
const vis = chrono('carré vissé', () => modes.direct(formes.demande('carre', { nu: 0.3, vis: true })));
console.log('     carré vissé au centre, λ :', Array.from(vis.lam).slice(0, 8).map((v) => v.toFixed(2)).join(' '), '; dernier', vis.lam[vis.lam.length - 1].toFixed(0));
{ const G = carre.grille, d = formes.distance(formes.FORMES.carre, 1); let pire = 0; for (const [a, b] of [[5, 5], [20, 20], [60, 60], [5, 6], [20, 33]]) { let s = 0, n = 0; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { if (d(((x + .5) / G * 2 - 1) * carre.demi, ((y + .5) / G * 2 - 1) * carre.demi) > 0) continue; n++; s += carre.phi[a * G * G + y * G + x] * carre.phi[b * G * G + y * G + x]; } pire = Math.max(pire, Math.abs(s / n - (a === b ? 1 : 0))); } dit(pire < 0.05, `modes orthonormés sur la grille : ${pire.toFixed(3)}`); }
const M = formes.MATIERES; for (const k in M) console.log(`     ${M[k].nom} 240 mm, carré : 1er mode ${(13.468 * formes.hertz(M[k], 240)).toFixed(0)} Hz, 100e ${(carre.lam[100] * formes.hertz(M[k], 240)).toFixed(0)} Hz`);
console.log(echecs ? `${echecs} échec(s)` : 'TOUT EST JUSTE'); process.exit(echecs ? 1 : 0);
