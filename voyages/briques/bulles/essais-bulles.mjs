/* node essais-bulles.mjs : la physique des bulles, sans navigateur. */
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url); R('./bu-base.js'); const BU = R('./bu-bulles.js'), B = BU.bulles; let fautes = 0;
const voir = (nom, bon, detail) => { console.log((bon ? 'ok   ' : 'FAUX ') + nom + (detail ? ' : ' + detail : '')); if (!bon) fautes++; };
/* 1. accolées : angles et volumes */
let pireA = 0, pireV = 0, pireP = 0; for (const k of [1, 1.05, 1.5, 2, 3, 5]) {
  const V1 = 20, V2 = V1 * k ** 3, e = B.geo.equilibre(V1, V2);
  /* tangentes des trois calottes au cercle de jonction, dans le plan méridien ; l'axe est x, la jonction en (x1, rho) */
  const tg = (cx, s) => { const nx = e.x1 - cx, ny = e.rho, l = Math.hypot(nx, ny); return [s * ny / l, -s * nx / l]; };
  const t1 = tg(0, -1), t2 = tg(e.d, 1), tw = [tg(e.cw, 1)[0], tg(e.cw, 1)[1]]; const w = tw[1] < 0 ? tw : tw.map((v) => -v);
  const ang = (a, b) => Math.acos(a[0] * b[0] + a[1] * b[1]) * 180 / Math.PI; for (const x of [ang(t1, t2), ang(t2, w), ang(w, t1)]) pireA = Math.max(pireA, Math.abs(x - 120));
  pireV = Math.max(pireV, Math.abs(e.V1 / V1 - 1), Math.abs(e.V2 / V2 - 1)); pireP = Math.max(pireP, Math.abs(1 / e.r1 - 1 / e.r2 - (k > 1.02 ? 1 / e.rw : 0)) * e.r1);
}
voir('accolées : trois angles de 120°', pireA < 0.6, 'écart max ' + pireA.toFixed(2) + '°'); voir('accolées : volumes conservés', pireV < 1e-4, pireV.toExponential(1)); voir('accolées : 1/r1 − 1/r2 = 1/rp', pireP < 0.02, pireP.toExponential(1));
/* 2. cinquante bulles pendant 60 s, à trois cadences : jamais de membranes qui se traversent, positions finies */
for (const [ips, fois] of [[60, 1], [30, 2], [8, 8]]) {
  B.vider(); B.graine(7); B.t = 0; B.poserGrande(9.2); B.arrivee(50); let pire = 0, contacts = 0, paires = 0, nan = 0, ms = 0, hors = 0, compte = 0;
  for (let im = 0; im < 60 * ips; im++) {
    const t0 = performance.now(); for (let k = 0; k < fois; k++) B.pas(1 / 60); ms = Math.max(ms, im > 60 ? (performance.now() - t0) / fois : 0); B.evenements.length = 0; paires = Math.max(paires, B.paires.length);
    for (let i = 0; i < B.liste.length; i++) { const a = B.liste[i]; if (!(Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z) < 1e4)) nan++; if (im > 6 * ips) { compte++; if (Math.abs(a.x) > 26 || a.y < -14 || a.y > 22) hors++; }
      for (let j = i + 1; j < B.liste.length; j++) { const b = B.liste[j]; if (a.paire && a.paire === b.paire) continue; const d = [b.x - a.x, b.y - a.y, b.z - a.z], l = Math.hypot(...d), n = d.map((v) => v / l), s = B.support(a, n) + B.support(b, n) - l; if (s <= 0) continue; contacts++; const c = B.support(a, n, 1) + B.support(b, n, 1) - l; pire = Math.max(pire, c / Math.min(a.r, b.r)); } }
  }
  voir(ips + ' images/s : pas de traversée', pire < 0.1 && !nan, 'pire recouvrement ' + (pire * 100).toFixed(1) + ' % du petit rayon, ' + contacts + ' contacts, ' + paires + ' paires, hors cadre ' + (hors / Math.max(1, compte) * 100).toFixed(1) + ' %, pas le plus lent ' + ms.toFixed(2) + ' ms, reste ' + B.liste.length);
}
/* 3. souffler */
B.vider(); B.graine(3); B.souffler(true); for (let i = 0; i < 90; i++) B.pas(1 / 60); const V = B.poche.V; B.souffler(false); const b = B.liste[0]; voir('souffler 1,5 s puis lâcher : une bulle, volume gardé', B.liste.length === 1 && Math.abs(b.V / V - 1) < 1e-3, 'r = ' + b.r.toFixed(2) + ' cm');
const amp = []; for (let i = 0; i < 180; i++) { B.pas(1 / 60); amp.push(b.Q[1]); } let sens = 0; for (let i = 1; i < 120; i++) if (amp[i] * amp[i - 1] < 0) sens++;
voir('elle oscille puis se calme', sens >= 4 && Math.max(...amp.slice(150).map(Math.abs)) < 0.03, sens + ' passages par zéro, reste ' + Math.max(...amp.slice(150).map(Math.abs)).toFixed(4));
B.souffler(true); for (let i = 0; i < 700; i++) B.pas(1 / 60); voir('souffle long : une nouvelle grande sur l\'anneau', !!B.grande && B.grande.fixe, B.grande && B.grande.r.toFixed(2) + ' cm');
process.exit(fautes ? 1 : 0);
