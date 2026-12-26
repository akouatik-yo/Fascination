/* node essais-film.mjs : la table des couleurs, vérifiée sans navigateur. */
import { createRequire } from 'node:module';
const BU = createRequire(import.meta.url)('./bu-film.js'); const F = BU.film; let fautes = 0;
const voir = (nom, bon, detail) => { console.log((bon ? 'ok   ' : 'FAUX ') + nom + (detail ? ' : ' + detail : '')); if (!bon) fautes++; };
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const teinte = (c) => { const [r, v, b] = c, M = Math.max(r, v, b), m = Math.min(r, v, b), d = M - m; if (d / Math.max(M, 1e-9) < 0.12) return ['blanc', 0]; let h = M === r ? ((v - b) / d + 6) % 6 : M === v ? (b - r) / d + 2 : (r - v) / d + 4; h *= 60; return [h < 20 ? 'rouge' : h < 45 ? 'orange' : h < 72 ? 'jaune' : h < 165 ? 'vert' : h < 200 ? 'turquoise' : h < 262 ? 'bleu' : h < 292 ? 'violet' : h < 340 ? 'magenta' : 'rouge', h]; };
voir('0 nm ne réfléchit rien', [1, 0.7, 0.3, 0.05].every((c) => lum(F.couleur(0, c)) === 0));
voir('10 nm : film noir (moins de 0,2 %)', lum(F.couleur(10, 1)) < 0.002, (lum(F.couleur(10, 1)) * 100).toFixed(3) + ' %');
let max = 0, ou = 0; for (let e = 0; e < 400; e++) { const l = lum(F.couleur(e, 1)); if (l > max) { max = l; ou = e; } }
voir('premier maximum vers λ/4n = 104 nm, 4r/(1+r)² = 7,8 %', Math.abs(ou - 104) < 6 && Math.abs(max - 0.0785) < 0.003, ou + ' nm, ' + (max * 100).toFixed(2) + ' %');
const suite = []; for (let e = 60; e < 640; e += 2) { const t = teinte(F.couleur(e, 1))[0]; if (suite.length === 0 || suite[suite.length - 1][0] !== t) suite.push([t, e]); }
console.log('     suite de Newton : ' + suite.map((s) => s[0] + ' ' + s[1]).join(' · '));
const noms = suite.map((s) => s[0]); let k = 0; for (const n of ['blanc', 'jaune', 'orange', 'magenta', 'bleu', 'turquoise', 'vert', 'jaune', 'magenta', 'turquoise', 'vert', 'magenta']) { const i = noms.indexOf(n, k); if (i < 0) { voir('ordre de Newton', false, 'manque ' + n + ' après ' + noms[k - 1]); k = -1; break; } k = i + 1; }
if (k > 0) voir('ordre de Newton', true, 'blanc, jaune, orange, magenta, bleu, turquoise, vert, jaune, magenta, turquoise, vert, magenta');
voir('plus on penche, plus la teinte recule vers les films minces', [1, 0.8, 0.6, 0.4].map((c) => { let m = 0, x = 0; for (let e = 60; e < 220; e++) { const l = lum(F.couleur(e, c)) / lum(F.couleur(104 / Math.sqrt(1 - (1 - c * c) / 1.777), c)); if (l > m) { m = l; x = e; } } return x; }).every((x, i, t) => !i || x > t[i - 1]));
voir('au ras, tout se réfléchit', lum(F.couleur(300, 0.01)) > 0.75, (lum(F.couleur(300, 0.01)) * 100).toFixed(1) + ' %');
const t0 = performance.now(), T = F.table, dt = performance.now() - t0; let ecart = 0, neg = 0;
for (let j = 1; j < F.H; j += 5) for (let i = 0; i < F.L; i += 7) { const v = j / (F.H - 1), c = F.couleur(i * F.MAX / (F.L - 1), v * v), q = (j * F.L + i) * 4; for (let k = 0; k < 3; k++) { ecart = Math.max(ecart, Math.abs(c[k] - T[q + k])); if (!(T[q + k] >= 0)) neg++; } }
voir('table = calcul direct', ecart < 2e-4 && !neg, 'écart max ' + ecart.toExponential(1) + ', faite en ' + dt.toFixed(0) + ' ms');
console.log('     tables : ' + [100, 180, 210, 240, 300, 350, 400, 480].map((e) => e + ' nm → ' + F.couleur(e, 1).map((v) => (v * 100).toFixed(1)).join('/')).join(' ; '));
process.exit(fautes ? 1 : 0);
