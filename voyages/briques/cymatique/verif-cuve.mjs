// Contrôles de la cuve : zéros de Bessel, seuil de Mathieu, réponse à F/2, Stokes, amortissement, rejeu, vitesse. node verif-cuve.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
const src = readFileSync(fileURLToPath(new URL('cy-cuve-solveur.js', import.meta.url)), 'utf8');
const mod = { exports: {} }; new Function('module', 'globalThis', src)(mod, {});
const S = mod.exports(); let ok = 0, ko = 0;
const dit = (n, c, v) => { (c ? ok++ : ko++); console.log((c ? 'ok  ' : 'NON ') + n + ' : ' + v); };

const B = S.base('disque', 50, 96), z = (n, m) => B.modes.find((q) => q.n === n && q.m === m && !q.s).k;
dit("zéros de Jn' (3,8317 · 1,8412 · 3,0542 · 8,5363)", Math.abs(z(0, 1) - 3.8317) < 1e-3 && Math.abs(z(1, 1) - 1.8412) < 1e-3 && Math.abs(z(2, 1) - 3.0542) < 1e-3 && Math.abs(z(1, 3) - 8.5363) < 1e-3, [z(0, 1), z(1, 1), z(2, 1), z(1, 3)].map((v) => v.toFixed(4)).join(' · '));

// orthonormalité à travers la grille
{ const a = new Float64Array(B.N), x = new Float64Array(B.n), b = new Float64Array(B.N); let pire = 0; for (const i of [5, 100, 333, 640]) { a.fill(0); a[i] = 1; B.versGrille(a, null, x, null, false); B.versSpectre(x, null, b, null, true); for (let j = 0; j < B.N; j++) pire = Math.max(pire, Math.abs(b[j] - (j === i ? 1 : 0))); } dit('modes orthonormés (aller-retour)', pire < 1e-6, pire.toExponential(1)); }

// le même mode, intégré en vrai (Mathieu, sans moyenne) : taux de croissance et fréquence de réponse
const c = S.creer({ params: { freq: 40, secousse: 1.3, bruit: 0, menisque: 0 } }), q = c.phys;
{
  const k = c.B.modes[q.mode].k / 0.06, w2 = c.omega2(k), g = c.gamma(k, q.w), Lk = k * Math.tanh(k * 0.02);
  const croit = (acc) => { let a = 1e-6, v = 0, t = 0; const h = 1 / 40 / 400, F = (a, v, t) => -2 * g * v - (w2 - Lk * acc * Math.cos(2 * q.w * t)) * a; let m1 = 0, m2 = 0, zc = 0, av = a; const T = 6;
    for (; t < T; t += h) { const k1 = F(a, v, t), a2 = a + h / 2 * v, v2 = v + h / 2 * k1, k2 = F(a2, v2, t + h / 2), a3 = a + h / 2 * v2, v3 = v + h / 2 * k2, k3 = F(a3, v3, t + h / 2), a4 = a + h * v3, v4 = v + h * k3, k4 = F(a4, v4, t + h); a += h / 6 * (v + 2 * v2 + 2 * v3 + v4); v += h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); if (t > T - 2) { if (a * av < 0) zc++; } av = a; if (t > 2 && t < 2.5) m1 = Math.max(m1, Math.abs(a)); if (t > 5 && t < 5.5) m2 = Math.max(m2, Math.abs(a)); }
    return { taux: Math.log(m2 / m1) / 3, f: zc / 2 / 2 }; };
  let lo = 0.5, hi = 1.5; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (croit(m * q.seuil).taux > 0) hi = m; else lo = m; }
  dit("seuil de l'enveloppe / seuil de Mathieu intégré", Math.abs(lo - 1) < 0.02, lo.toFixed(4));
  const r = croit(q.seuil * 1.3); dit('réponse à F/2', Math.abs(r.f - 20) < 0.3, r.f.toFixed(2) + ' Hz pour 40 Hz');
  // enveloppe
  const i = q.mode; c.effacer(); c.ar[i] = 1e-9; for (let n = 0; n < 60; n++) c.pas(1 / 30); const a1 = Math.hypot(c.ar[i], c.ai[i]); for (let n = 0; n < 60; n++) c.pas(1 / 30); const a2 = Math.hypot(c.ar[i], c.ai[i]);
  const tx = Math.log(a2 / a1) / 2; dit('taux de croissance (enveloppe / direct)', Math.abs(tx - r.taux) < 0.05 * r.taux + 0.02, tx.toFixed(3) + ' / ' + r.taux.toFixed(3) + ' par s');
}
// Stokes : S2(2k0) + S0(0) = 2 i w k0² en eau profonde de pure gravité
{ const k6 = S.creer({ params: { freq: 6, profondeur: 5, tension: 1e-9 } }).phys.k0, R6 = z(0, 7) / (2 * k6), d = S.creer({ params: { freq: 6, rayon: R6, profondeur: 5, tension: 1e-9, visco: 1e-9, bruit: 0 } }), C = d.coefs(), k0 = d.phys.k0; let j = 0, m = 1e9; d.B.modes.forEach((u, i) => { const e = Math.abs(u.k / R6 - 2 * k0); if (e < m) { m = e; j = i; } }); const v = (C.s2i[j] + C.s0i[0]) / (2 * d.phys.w * k0 * k0); dit('correction de Stokes (1 attendu)', Math.abs(v - 1) < 0.05, v.toFixed(4)); }
// sous le seuil : rien ; au-dessus : une figure qui sature ; arrêt : elle s'éteint à la vitesse γ
{ const d = S.creer({ params: { freq: 40, secousse: 0.9 } }); for (let i = 0; i < 300; i++) d.pas(1 / 30); const s = d.rms * 2 * d.phys.k0; dit('sous le seuil (0,9) : pente', s < 0.02, s.toExponential(1));
  d.regler({ secousse: 1.3 }); for (let i = 0; i < 450; i++) d.pas(1 / 30); const h = d.rms * 2 * d.phys.k0; dit('au-dessus (1,3) : pente saturée', h > 0.05 && h < 0.4, h.toFixed(3) + ' ; modes ' + d.dominants(3).map((u) => u.n + ',' + u.m).join(' '));
  d.regler({ secousse: 0, bruit: 0 }); const a = d.rms; for (let i = 0; i < 30; i++) d.pas(1 / 30); const g = Math.log(a / d.rms); dit("extinction après l'arrêt / γ", Math.abs(g / d.phys.gamma - 1) < 0.35, g.toFixed(2) + ' / ' + d.phys.gamma.toFixed(2) + ' par s'); }
// rejeu identique
{ const f = () => { const d = S.creer({ params: { freq: 33, secousse: 1.5 }, graine: 7 }); for (let i = 0; i < 200; i++) d.pas(1 / 30); return d.rms; }; dit('rejeu identique', f() === f(), 'oui'); }
// plusieurs notes : chaque bande d'ondes a sa note, aucune ne naît sans la sienne ; et une musique qui bouge sans cesse ne casse rien
{ const bande = (d, f) => { const k = d.kDe(Math.PI * f) * 0.06; let e = 0; for (let i = 0; i < d.B.N1; i++) if (Math.abs(d.B.modes[i].k / k - 1) < 0.07) e += d.ar[i] ** 2 + d.ai[i] ** 2; return Math.sqrt(e) * 2 * k / 0.06; };
  const f = (autres) => { const d = S.creer({ params: { freq: 28, secousse: 1.35, autres } }); for (let i = 0; i < 700; i++) d.pas(1 / 30); return [bande(d, 28), bande(d, 44)]; };
  const a = f([]), b = f([{ freq: 44, secousse: 1.5 }]), c = f([{ freq: 44, secousse: 0.7 }]); dit('deux notes, deux tailles de rides (28 et 44 Hz)', a[0] > 0.04 && a[1] < 0.02 && b[1] > 0.04 && c[1] < 0.02, 'seule ' + a.map((x) => x.toFixed(3)) + ' ; avec 44 Hz ' + b.map((x) => x.toFixed(3)) + ' ; 44 Hz sous le seuil ' + c.map((x) => x.toFixed(3)));
  const d = S.creer({ params: { freq: 30, secousse: 1.5 } }); let g = 9, pire = 0; const al = () => (g = (g * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1200; i++) { if (i % 3 === 0) d.regler({ freq: 24 + 24 * al(), secousse: 2 * al(), autres: Array.from({ length: 4 }, () => ({ freq: 24 + 24 * al(), secousse: 2 * al() })) }); d.pas(1 / 60); pire = Math.max(pire, d.rms * 2 * d.phys.k0); } dit('cinq voix changées vingt fois par seconde : borné', isFinite(pire) && pire < 0.7, 'pente ' + pire.toFixed(3)); }
// vitesse
{ const d = S.creer({ params: { freq: 60, secousse: 1.4 } }); const A = new Float32Array(d.B.lx * d.B.ly * 4), Z = new Float32Array(d.B.lx * d.B.ly); for (let i = 0; i < 30; i++) d.pas(1 / 30); let t = performance.now(); for (let i = 0; i < 60; i++) d.pas(1 / 30); const p = (performance.now() - t) / 60; for (let i = 0; i < 10; i++) d.vue(A, Z); t = performance.now(); for (let i = 0; i < 20; i++) d.vue(A, Z); console.log('     pas ' + p.toFixed(1) + ' ms · champs ' + ((performance.now() - t) / 20).toFixed(1) + ' ms'); }
console.log(ok + ' bons, ' + ko + ' ratés'); process.exit(ko ? 1 : 0);
