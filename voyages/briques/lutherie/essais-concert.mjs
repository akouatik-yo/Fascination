/* L'Orchestre impossible · le petit concert rendu hors ligne : les onze vrais instruments, le vrai orchestre, le vrai moteur de son,
   une horloge fabriquée, aucun écran.   node essais-concert.mjs [bal|sapin …] [--wav dossier] [--solo id] [--jusqua s]
   Mesures : crête, niveaux par section, équilibre des musiciens (chacun rendu seul), justesse des notes écrites. */
import fs from 'node:fs'; import vm from 'node:vm';
const arg = (n) => (process.argv.includes('--' + n) ? process.argv[process.argv.indexOf('--' + n) + 1] : null);
const WAV = arg('wav'), SR = 48000, BLOC = 1024;
export async function monde() {
  let H = 0, sp = null; const noeud = () => ({ connect() {}, disconnect() {}, gain: { value: 1 } });
  class AC { constructor() { this.sampleRate = SR; this.state = 'running'; this.destination = {}; } get currentTime() { return H; } createGain() { return noeud(); } createScriptProcessor() { return (sp = noeud()); } addEventListener() {} resume() { return Promise.resolve(); } close() { return Promise.resolve(); } }
  const faux = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' || k === 'height' ? 64 : k === 'data' ? new Uint8ClampedArray(4 * 512 * 512) : k === 'then' ? undefined : faux()), apply: () => faux(), set: () => true });
  const elt = () => { const e = { style: { setProperty() {} }, dataset: {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, appendChild(x) { e.children.push(x); return x; }, append() {}, remove() {}, prepend() {}, setAttribute() {}, getAttribute: () => null, removeAttribute() {}, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 64, height: 64 }), getContext: () => faux(), toDataURL: () => '', get firstChild() { return e.children[0] || null; }, get lastChild() { return e.children[e.children.length - 1] || null; }, children: [], width: 64, height: 64, hidden: false, textContent: '', innerHTML: '' }; return e; };
  const W = { console: { ...console, warn() {} }, performance: { now: () => H * 1000 }, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {}, requestAnimationFrame: () => 1, queueMicrotask: (f) => f(), AudioContext: AC, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), navigator: { userAgent: '' }, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1, document: { createElement: elt, createElementNS: elt, addEventListener() {}, body: elt(), head: elt(), documentElement: elt(), hidden: false, querySelector: () => null, querySelectorAll: () => [] }, Image: class { decode() { return new Promise(() => {}); } }, atob, btoa, TextDecoder, TextEncoder, URL, Blob }; W.window = W.self = W; vm.createContext(W);
  const ici = new URL('./', import.meta.url), charge = (f) => vm.runInContext(fs.readFileSync(new URL(f, ici), 'utf8'), W, { filename: f });
  charge('../refuge/vendor/three.min.js');
  const inst = fs.readdirSync(ici).filter((f) => /^lu-i-.*\.js$/.test(f)).sort();
  for (const f of ['../inclinaison/inclinaison.js', 'lu-processeur.js', 'lu-son.js', 'lu-capteurs.js', 'lu-atelier.js', 'lu-modeles.js', 'lu-sculptures.js', 'lu-sculptures-cheval.js', 'lu-visage.js', ...inst, 'lu-orchestre.js', 'lu-partition.js']) charge(f);
  const { LU, THREE } = W; LU.atelier.pret = () => new Promise(() => {}); LU.atelier.lumieres = () => { const l = new THREE.DirectionalLight(); return { cle: l, contre: new THREE.DirectionalLight() }; };
  LU.son.reveiller(); for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r));
  const rendu = new Proxy({ coordinateSystem: 2000, getRenderTarget: () => null, compileAsync: () => Promise.resolve(), capabilities: { getMaxAnisotropy: () => 1, isWebGL2: true }, info: { render: {} }, xr: { enabled: false }, shadowMap: {}, state: { buffers: { depth: { getReversed: () => false } } }, domElement: elt(), getSize: (v) => v.set(1280, 800), getDrawingBufferSize: (v) => v.set(1280, 800), getPixelRatio: () => 1 }, { get: (o, k) => (k in o ? o[k] : () => undefined), set: (o, k, v) => { o[k] = v; return true; } });
  const I = {}, erreurs = [];
  for (const D of LU.instruments) {
    const cam = new THREE.PerspectiveCamera(35, 1.6, .1, 100); cam.position.set(0, 2.2, 9); cam.lookAt(0, 1, 0);
    const ctx = { scene: new THREE.Scene(), camera: cam, rendu, son: LU.son, capteurs: LU.capteurs, gamme: LU.gamme, racine: elt(), noter() {}, enMain: () => false, maintenant: () => H, taille: () => ({ l: 1280, h: 800 }), annoncer() {}, rayon() { return new THREE.Raycaster(); } };
    try { I[D.id] = D.creer(ctx); if (I[D.id].taille) I[D.id].taille(1280, 800); } catch (e) { erreurs.push(D.id + ' : ' + e.stack.split('\n').slice(0, 3).join(' ')); }
  }
  const g = new Float32Array(BLOC), d = new Float32Array(BLOC); let G = [], Dr = []; const actifs = new Set();
  const avance = (s, pas) => { const fin = H + s; let k = 0; while (H < fin - 1e-9) { if (pas) pas(); sp.onaudioprocess({ playbackTime: H + 2 * BLOC / SR, outputBuffer: { length: BLOC, getChannelData: (c) => (c ? d : g) } }); G.push(Float32Array.from(g)); Dr.push(Float32Array.from(d)); H += BLOC / SR; if (k++ % 2 === 0) for (const id of actifs) { try { I[id].dessiner(2 * BLOC / SR); } catch (e) { if (erreurs.length < 20) erreurs.push(id + ' dessiner : ' + e.stack.split('\n').slice(0, 3).join(' ')); } } } };
  const plat = (l) => { const x = new Float32Array(l.length * BLOC); l.forEach((b, i) => x.set(b, i * BLOC)); return x; };
  const prendre = () => { const r = { G: plat(G), D: plat(Dr) }; G = []; Dr = []; return r; };
  return { LU, THREE, I, erreurs, avance, prendre, actifs, horloge: () => H };
}
export const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); }, dB = (v) => 20 * Math.log10(v + 1e-7), crete = (x) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
export function wav(nom, { G, D }) { fs.mkdirSync(nom.replace(/\/[^/]*$/, ''), { recursive: true }); const n = G.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, G[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, D[i])) * 32767), 46 + i * 4); } fs.writeFileSync(nom, b); }

/** joue une partition par le vrai orchestre ; seul : un musicien (équilibre) */
export async function rendre(cle, seul) {
  const m = await monde(), { LU, I } = m; const P = LU.partition(cle); if (seul) P.musiciens = P.musiciens.filter((q) => q.id === seul);
  LU.gamme.regler(P.gamme); const joues = []; m.avance(.5);
  const o = LU.creerOrchestre({ horloge: m.horloge, stock: null, jouer: (id, e) => { joues.push([id, e]); I[id].jouer(e); return true; } });
  for (const q of P.musiciens) m.actifs.add(q.id); m.avance(.5); m.prendre(); const debut = m.horloge() + .6 - .0; o.jouerConcert(P); let pleines = 0, limite = 1;
  const D = +arg('jusqua') || P.duree; m.avance(D + .6, () => { o.pas(); const f = LU.son.mesures(); pleines = Math.max(pleines, f.voix); }); const son = m.prendre(); void debut;
  return { P, son, joues, pleines, erreurs: m.erreurs, mesures: LU.son.mesures() };
}
const direct = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (direct) for (const cle of process.argv.slice(2).filter((a) => ['bal', 'sapin'].includes(a)).concat(process.argv.slice(2).some((a) => ['bal', 'sapin'].includes(a)) ? [] : ['bal', 'sapin'])) {
  const r = await rendre(cle, arg('solo')), { P, son } = r, m = son.G.map((v, i) => (v + son.D[i]) / 2), at = (b) => Math.round((.6 + b * P.pulsation) * SR);
  console.log(`\n« ${P.titre} » ${P.duree.toFixed(1)} s, ${P.musiciens.length} musiciens, ${r.joues.length} événements ; crête ${dB(Math.max(crete(son.G), crete(son.D))).toFixed(1)} dB, moyenne ${dB(rms(m)).toFixed(1)} dB, voix au plus ${r.pleines}, volées ${r.mesures.volees}`);
  for (const [k, [a, b]] of Object.entries(P.sections)) { let mi = 0, mx = -99; for (let t = a; t < b; t += 2) { const v = dB(rms(m, at(t), at(t + 2))); mi = Math.min(mi, v); mx = Math.max(mx, v); } console.log('  ' + k.padEnd(10), `${(a * P.pulsation).toFixed(0)}–${(b * P.pulsation).toFixed(0)} s`.padEnd(12), 'moyen', dB(rms(m, at(a), at(b))).toFixed(1), ' de', mi.toFixed(0), 'à', mx.toFixed(0)); }
  if (r.erreurs.length) console.log('  ERREURS', r.erreurs.slice(0, 6)); if (WAV) wav(`${WAV}/${cle}${arg('solo') ? '-' + arg('solo') : ''}.wav`, son);
}
