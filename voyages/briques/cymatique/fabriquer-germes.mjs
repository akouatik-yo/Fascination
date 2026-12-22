// Fait cy-cuve-germes.js : pour chaque régime, la figure stable trouvée par le calcul lui-même (60 s d'eau simulée), réduite à ses modes les plus forts.
// node fabriquer-germes.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const ici = new URL('.', import.meta.url), lire = (f) => readFileSync(new URL(f, ici), 'utf8');
const mod = { exports: {} }; new Function('module', 'globalThis', lire('cy-cuve-solveur.js'))(mod, {}); const S = mod.exports();
const txt = lire('cy-cuve.js'), REG = new Function('return ' + txt.slice(txt.indexOf('const REGIMES = [') + 16, txt.indexOf('];', txt.indexOf('const REGIMES = [')) + 1))();
const graines = { corolle: 2, rosace: 2, etoile: 2, ecailles: 1, damier: 2, dentelle: 3, mercure: 2 }, o = {};
for (const r of REG) {
  if (r.id === 'seuil') continue;
  const c = S.creer({ params: { forme: r.forme, liquide: r.liquide, freq: r.freq, rayon: 0.06, profondeur: r.prof / 1000, secousse: r.force * 2.4 }, graine: graines[r.id] || 1 });
  for (let t = 0; t < 60; t += 1 / 60) c.pas(1 / 60);
  const N = c.B.N1, m = []; let e = 0; for (let i = 0; i < N; i++) { const a = c.ar[i] ** 2 + c.ai[i] ** 2; e += a; m.push([a, i]); } m.sort((a, b) => b[0] - a[0]);
  let s = 0; const g = []; for (const [a, i] of m) { g.push(i, Math.round(c.ar[i] / 0.06 * 1e5), Math.round(c.ai[i] / 0.06 * 1e5)); s += a; if (s > e * 0.9995 || g.length >= 180) break; }
  o[r.id] = g; console.log(r.id, g.length / 3 + ' modes', (c.rms * 2 * c.phys.k0).toFixed(3));
}
writeFileSync(new URL('cy-cuve-germes.js', ici), "/* La Note qu'on peut ramasser — germes des figures de la cuve : [mode, Re, Im]… en cent-millièmes de rayon. FICHIER PRODUIT par fabriquer-germes.mjs. */\n(function () { 'use strict'; const CY = (window.CY = window.CY || {}); CY.cuveGermes = " + JSON.stringify(o) + '; })();\n');
