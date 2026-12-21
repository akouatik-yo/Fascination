// Voyages — briques/houle · P2 : le solveur de la côte du module reçu, en JS d'origine puis accéléré (houle-recu.js).
// node banc/banc-recu.mjs [chemin de solver.js] : les 8 essais du reçu (verify_physics) dans les deux modes ; mêmes valeurs à 1e-6 près.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv[2] || process.env.SOLVEUR_RECU;
if (!src || !fs.existsSync(src)) { console.log('donne le chemin de solver.js du module reçu (argument ou SOLVEUR_RECU)'); process.exit(2); }
const code = fs.readFileSync(src, 'utf8');

function contexte() {
  const ctx = { console, Math, Float64Array, Float32Array, Uint8Array, Int16Array, Uint32Array, Int32Array, ArrayBuffer, Array, Object, JSON, Error, WebAssembly, Buffer, performance };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  for (const f of ['houle-wasm.js', 'houle-repli.js', 'houle-recu.js']) vm.runInContext(fs.readFileSync(path.join(ici, '..', f), 'utf8'), ctx);
  return ctx;
}
const C = contexte();
function nouveau(mode, ...a) {
  const s = new C.ShallowWaterSolver(...a);
  if (mode === 'wasm') C.HOULE_RECU.accelerer(s, { ecumeDeferlement: false });
  if (mode === 'js-repli') C.HOULE_RECU.accelerer(s, { ecumeDeferlement: false, wasm: null });
  if (mode === 'wasm-deferle') C.HOULE_RECU.accelerer(s, { ecumeDeferlement: true });
  return s;
}

function essais(mode) {
  const v = {}, T = {};
  const t0 = performance.now();
  { const s = nouveau(mode, 128, 96, 64, 48); s.waveEnabled = false; s.resetWaterToRest(); s.captureInitialVolume();
    for (let k = 0; k < 240; k++) s.stepFixed(0.025);
    let e = 0, sp = 0; for (let i = 0; i < s.N; i++) if (s.h[i] > 1e-6) { e = Math.max(e, Math.abs(s.eta[i] - s.eta0)); sp = Math.max(sp, Math.hypot(s.u[i], s.v[i])); }
    v.reposEta = e; v.reposV = sp; v.reposVol = Math.abs(s.computeVolume() - s.initialVolume); }
  T.repos = performance.now() - t0;
  { const H = 1.8, s = nouveau(mode, 128, 96, 64, 48); s.buildFlatBasin(H); s.waveEnabled = false; s.manning = 0; const z0 = 8;
    for (let j = 0; j < s.nz; j++) { const z = s.cellToWorldZ(j), bump = 0.06 * Math.exp(-((z - z0) ** 2) / 3.2); for (let i = 0; i < s.nx; i++) { const k = j * s.nx + i; s.h[k] = H + bump; s.eta[k] = s.b[k] + s.h[k]; } }
    for (let k = 0; k < 100; k++) s.stepFixed(0.02);
    const iM = Math.floor(s.nx / 2); let bz = z0, ba = -1; for (let j = 10; j < s.nz - 10; j++) { const z = s.cellToWorldZ(j), a = s.eta[j * s.nx + iM]; if (z < z0 - 1 && a > ba) { ba = a; bz = z; } }
    v.celerite = Math.abs(z0 - bz) / 2; }
  { const s = nouveau(mode, 128, 96, 64, 48); s.buildFlatBasin(1.5); s.waveEnabled = false; s.manning = 0; s.addBreakwater(-32, 0, 32, 0, 1.4, 2.0); s.resetWaterToRest();
    for (let j = 0; j < s.nz; j++) { const z = s.cellToWorldZ(j); if (z > 2.5) { const bump = 0.12 * Math.exp(-((z - 8) ** 2) / 2.2); for (let i = 0; i < s.nx; i++) { const k = j * s.nx + i; if (s.b[k] < 0) { s.h[k] += bump; s.eta[k] = s.b[k] + s.h[k]; } } } }
    for (let k = 0; k < 140; k++) s.stepFixed(0.025);
    let mN = 0, mS = 0; for (let j = 0; j < s.nz; j++) { const z = s.cellToWorldZ(j); for (let i = 20; i < s.nx - 20; i++) { const k = j * s.nx + i; if (s.h[k] < 1e-4) continue; if (z < -3) mN = Math.max(mN, Math.abs(s.eta[k])); if (z > 3) mS = Math.max(mS, Math.abs(s.eta[k])); } }
    v.digueFuite = mN; v.digueMer = mS; }
  const t1 = performance.now();
  const run = (reef) => { const s = nouveau(mode, 128, 96, 64, 48); s.setSeed(123456); s.waveEnabled = true; s.waveDirDeg = 22; s.wavePeriod = 5; s.waveAmplitude = 0.28; s.waveRegularity = 0.8;
    if (reef) s.applySubmergedReef(1.0); s.resetWaterToRest(); const tr = [];
    for (let k = 0; k < 480; k++) { s.stepFixed(0.025); if (k % 4 === 0) tr.push(s.buoys.map((b) => s.sampleState(b.x, b.z).eta)); }
    let foamShore = 0; for (let i = 0; i < s.N; i++) if (s.h[i] > 0 && s.h[i] < 0.3) foamShore += s.foam[i];
    return { tr, run: Float32Array.from(s.currentRunup), reefTop: s.sampleField(s.b, -9.5, 4), spd: s.maxSpeed, foamShore, foamTot: s.foam.reduce((a, b) => a + b, 0) }; };
  const A1 = run(false), A2 = run(false), B = run(true);
  T.ab = (performance.now() - t1) / 3;
  let aa = 0; const ab = [0, 0, 0];
  for (let t = 0; t < A1.tr.length; t++) for (let b = 0; b < 3; b++) { aa = Math.max(aa, Math.abs(A1.tr[t][b] - A2.tr[t][b])); ab[b] = Math.max(ab[b], Math.abs(A1.tr[t][b] - B.tr[t][b])); }
  v.AA = aa; v.AB1 = ab[0]; v.AB2 = ab[1]; v.AB3 = ab[2]; v.recif = B.reefTop; v.vmax = B.spd; v.ecumeRivage = A1.foamShore; v.ecumeTotale = A1.foamTot;
  v._traceA = A1.tr; v._run = A1.run;
  { const s = nouveau(mode, 128, 96, 64, 48); s.regime = 'short'; s.waveEnabled = false; s.resetWaterToRest(); for (let k = 0; k < 120; k++) s.stepFixed(0.025);
    let e = 0; for (let i = 0; i < s.N; i++) if (s.h[i] > 1e-6) e = Math.max(e, Math.abs(s.eta[i])); v.courteRepos = e; }
  { const s = nouveau(mode, 128, 96, 64, 48); s.waveEnabled = false; s.resetWaterToRest(); s.triggerTsunami({ uplift: 0.72, duration: 1.5, withdraw: false });
    let m = 0; for (let k = 0; k < 560; k++) { s.stepFixed(0.025); const st = s.sampleState(-14, -14.5); if (st.h > m) m = st.h; } v.tsunami = m; }
  { const s = nouveau(mode, 128, 96, 64, 48); s.waveEnabled = false; s.resetWaterToRest(); s.sculpt(-10, 4, 4.0, 'raise', 0.5, false);
    v.sculptPic = s.sampleState(-10, 4).eta; for (let k = 0; k < 100; k++) s.stepFixed(0.025); v.sculptPlage = s.sampleState(-10, -4).eta; }
  return { v, T };
}

const modes = ['js', 'wasm', 'js-repli', 'wasm-deferle'];
const R = {};
for (const m of modes) { R[m] = essais(m); console.log(m.padEnd(13), `pas de 25 ms (repos) : ${(R[m].T.repos / 240).toFixed(2)} ms ; essai A/B de 12 s : ${(R[m].T.ab / 1000).toFixed(2)} s`); }
const cles = Object.keys(R.js.v).filter((k) => !k.startsWith('_'));
console.log('\n' + 'mesure'.padEnd(14) + modes.map((m) => m.padStart(14)).join(''));
for (const k of cles) console.log(k.padEnd(14) + modes.map((m) => { const x = R[m].v[k]; return (Math.abs(x) < 1e-3 && x !== 0 ? x.toExponential(2) : x.toFixed(5)).padStart(14); }).join(''));
// comparaison : mêmes valeurs (1e-6) entre le reçu en JS et le reçu accéléré ; traces des bouées et run-up comparés pas à pas
let ok = true;
for (const m of ['wasm', 'js-repli']) {
  let d = 0; for (const k of cles) d = Math.max(d, Math.abs(R[m].v[k] - R.js.v[k]));
  let dt = 0; R.js.v._traceA.forEach((row, t) => row.forEach((x, b) => { dt = Math.max(dt, Math.abs(x - R[m].v._traceA[t][b])); }));
  let dr = 0; R.js.v._run.forEach((x, i) => { dr = Math.max(dr, Math.abs(x - R[m].v._run[i])); });
  const passe = d < 1e-6 && dt < 1e-6 && dr < 1e-6;
  ok = ok && passe;
  console.log(`\n${passe ? 'PASSE' : 'ÉCHEC'} ${m} contre le reçu en JS : écart max des mesures ${d.toExponential(2)}, des bouées (120 relevés × 3) ${dt.toExponential(2)}, du run-up ${dr.toExponential(2)}`);
}
// les critères du reçu, dans le mode du module (écume au déferlement seulement)
const w = R['wasm-deferle'].v;
const crit = [['lac au repos', w.reposEta < 1e-12 && w.reposV < 1e-12], ['célérité', Math.abs(w.celerite / Math.sqrt(9.81 * 1.8) - 1) < 0.14], ['digue étanche', w.digueFuite < 1e-6 && w.digueMer > 0.015],
  ['A = A', w.AA === 0], ['récif immergé', w.recif < -0.2 && Math.max(w.AB1, w.AB2) > 0.03], ['vitesse bornée', w.vmax < 8], ['houle courte au repos', w.courteRepos < 1e-11], ['tsunami', w.tsunami > 0.03], ['sculpture', w.sculptPic > 0.2]];
console.log('\nmode du module (écume née du déferlement) : ' + crit.map(([n, c]) => (c ? '✓ ' : '✗ ') + n).join(' · '));
console.log(`écume sur les cases de moins de 30 cm (après 12 s de houle) : reçu ${R.js.v.ecumeRivage.toFixed(1)}, module ${w.ecumeRivage.toFixed(1)} (totale ${R.js.v.ecumeTotale.toFixed(1)} → ${w.ecumeTotale.toFixed(1)})`);
process.exitCode = ok && crit.every((c) => c[1]) ? 0 : 1;
