/* node essais-gel.mjs : la croissance de la glace, sans navigateur : 25 s environ, jamais deux fois la même, calcul borné. */
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url); R('./bu-base.js'); const BU = R('./bu-gel.js'), G = BU.gel; let fautes = 0; const voir = (n, b, d) => { console.log((b ? 'ok   ' : 'FAUX ') + n + ' : ' + d); if (!b) fautes++; }; const bilans = [];
for (const [g, ips] of [[1, 60], [2, 30], [3, 12]]) {
  G.graine(g); let t = 0, pire = 0, demi = 0, faux = 0; while (!G.fini && t < 60) { const a = performance.now(); G.avancer(1 / ips); pire = Math.max(pire, performance.now() - a); t += 1 / ips; if (!demi && G.part > 0.5) demi = t; for (const F of G.faces) { for (const v of F) if (!Number.isFinite(v)) faux++; F.length = 0; } }
  const e = G.etat(); bilans.push(e.segments); voir('graine ' + g + ' à ' + ips + ' images/s', G.part > 0.9 && t > 18 && t < 40 && !faux, 'moitié à ' + demi.toFixed(1) + ' s, prise à ' + t.toFixed(1) + ' s (' + (G.part * 100).toFixed(0) + ' %), ' + e.segments + ' segments, image la plus lente ' + pire.toFixed(1) + ' ms');
}
voir('jamais deux fois la même', new Set(bilans).size === 3, bilans.join(' / ')); process.exit(fautes ? 1 : 0);
