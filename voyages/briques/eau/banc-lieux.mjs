// Voyages — briques/eau · banc des lieux : chaque lieu célèbre déferle-t-il, où, avec quelle famille ?
//   node banc-lieux.mjs [id ...] [--duree 150] [--json fichier]
// Charge le vrai noyau d'A (wasm) et eau-lieux.js sous Node, sans navigateur ; mêmes réglages que eau-plage.js
// (HOULE.creer({ fond, houle, maree }) → HOULE_NOYAU.creer, marée 0,5). Rend, lieu par lieu : première casse,
// lames cassées vues (famille, ξ, H), position moyenne des déferlements (y depuis la terre), part de la houle qui casse.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url)), houle = path.join(ici, '..', 'houle');
export function monde() {
  const ctx = { console, Buffer, Math, Float64Array, Float32Array, Uint8Array, Int8Array, Int16Array, Uint16Array, Int32Array, Uint32Array, ArrayBuffer, WebAssembly, Object, Array, Error, JSON, atob: undefined, module: undefined };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const [d, n] of [[houle, 'houle-wasm.js'], [houle, 'houle-repli.js'], [houle, 'houle-fond.js'], [houle, 'houle-noyau.js'], [ici, 'eau-lieux.js']]) vm.runInContext(fs.readFileSync(path.join(d, n), 'utf8'), ctx, { filename: n });
  return { N: ctx.HOULE_NOYAU(ctx.HOULE_WASM, ctx.HOULE_REPLI), F: ctx.FOND, L: ctx.EAU_LIEUX };
}
// Où et comment chaque lieu doit casser (le but du calibrage) : zone de première casse en y (m depuis la terre), familles admises, H minimale (m).
export const CIBLES = {
  lagon: { y: [180, 300], fam: ['plongeant', 'deversant'], H: 0.8 }, landes: { y: [130, 200], fam: ['plongeant', 'deversant'], H: 0.8 },
  teahupoo: { y: [265, 350], fam: ['plongeant', 'gonflant'], H: 3 }, pipeline: { y: [185, 265], fam: ['plongeant'], H: 2.5 },
  mundaka: { y: [150, 330], fam: ['plongeant', 'deversant'], H: 1.5 }, belharra: { y: [1650, 2250], fam: ['plongeant', 'gonflant'], H: 6 },
  jaws: { y: [420, 860], fam: ['plongeant', 'gonflant'], H: 8 }, nazare: { y: [300, 950], fam: ['plongeant', 'gonflant'], H: 8 },
  mavericks: { y: [300, 540], fam: ['plongeant', 'gonflant'], H: 6 } };
export const maree = (l, k = 0.5) => ((l.maree && l.maree.marnage) || 0) * (k - 0.5);

export function essai(M, lieu, duree = 150, o = {}) {
  const fond = M.L.fond(lieu, M.F);
  const s = M.N.creer({ fond, houle: lieu.houle, maree: maree(lieu, o.maree01 == null ? 0.5 : o.maree01), qualite: 'auto' });
  const rel = []; let premiere = null, ms = 0; const t0 = Date.now();
  const ny = fond.ny, dx = fond.dx;
  let nDef = 0, nTot = 0;
  for (let t = 0; t < duree; t += 0.1) {
    s.pas(0.1);
    if (Math.round(t * 10) % 5 === 0) {
      const L = s.cretes();
      for (const l of L) if (l.age >= 0) {
        const ys = l.points.map((p) => p.y), xs = l.points.map((p) => p.x);
        const y = ys.reduce((a, b) => a + b, 0) / ys.length, H = Math.max(...l.points.map((p) => p.H)), h = l.points.reduce((a, p) => a + p.h, 0) / l.points.length;
        rel.push({ id: l.id, age: l.age, t, y, x: xs.reduce((a, b) => a + b, 0) / xs.length, n: l.points.length, famille: l.famille, xi: l.xi, H, h });
        if (premiere == null) premiere = t;
      }
    }
  }
  ms = Date.now() - t0;
  const E = s.etat; let m = 0; const eta = E.eta; let emax = 0;
  for (let i = 0; i < s.n; i++) if (E.h[i] > 0.3) { nTot++; if (E.deferle[i] > 0.5) nDef++; emax = Math.max(emax, Math.abs(eta[i] - fond.niveau - maree(lieu))); }
  return { fond, s, rel, premiere, ms, cases: fond.nx * fond.ny, part: nTot ? nDef / nTot : 0, emax };
}

export function resume(lieu, r0) {
  // on ne garde que le début des casses (la première casse de chaque crête, par identifiant) : c'est là que se décide la forme de la vague (lèvre, tube) ; la mousse qui roule après est un ressaut
  const r = Object.assign({}, r0, { rel: r0.rel.filter((q) => q.age <= 1.2) });   // le début de chaque casse : c'est là que se décident la lèvre et le tube
  const fam = {}; r.rel.forEach((q) => { fam[q.famille] = (fam[q.famille] || 0) + 1; });
  const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : NaN;
  const ys = r.rel.map((q) => q.y), Hs = r.rel.map((q) => q.H), xis = r.rel.map((q) => q.xi), longs = r.rel.map((q) => q.n * r.fond.dx);
  const Ly = r.fond.ny * r.fond.dx, hist = new Array(10).fill(0), hf = Array.from({ length: 10 }, () => ({}));
  r.rel.forEach((q) => { const b = Math.min(9, Math.floor(q.y / Ly * 10)); hist[b]++; hf[b][q.famille[0]] = (hf[b][q.famille[0]] || 0) + 1; });
  return { hist, hf, Ly, id: lieu.id, cases: r.cases, releves: r.rel.length, premiere: r.premiere, famille: fam, yMed: med(ys), yMin: ys.length ? Math.min(...ys) : NaN, yMax: ys.length ? Math.max(...ys) : NaN,
    Hmed: med(Hs), Hmax: Hs.length ? Math.max(...Hs) : NaN, xiMed: med(xis), longueurMed: med(longs), part: r.part, ms: r.ms };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), duree = args.includes('--duree') ? +args[args.indexOf('--duree') + 1] : 150;
  const ids = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--')));
  const M = monde(); const liste = (ids.length ? ids : M.L.lieux.filter((l) => l.espace !== 'bassin').map((l) => l.id)).map((i) => M.L.lieu(i));
  const out = [];
  for (const l of liste) {
    const r = essai(M, l, duree), q = resume(l, r); out.push(q);
    const f = (x, d = 1) => (x == null || Number.isNaN(x) ? '—' : x.toFixed(d));
    const c = CIBLES[l.id];
    if (c) { const dans = r.rel.filter((q) => q.age <= 1.2 && q.y >= c.y[0] && q.y <= c.y[1]), bonne = dans.filter((q) => c.fam.includes(q.famille)), tot = r.rel.filter((q) => q.age <= 1.2);
      const Hd = dans.map((q) => q.H).sort((a, b) => a - b); console.log(`  CIBLE y ${c.y.join('–')} ${c.fam.join('/')} H ≥ ${c.H} : ${tot.length ? Math.round(100 * dans.length / tot.length) : 0} % des débuts de casse dans la zone, ${dans.length ? Math.round(100 * bonne.length / dans.length) : 0} % de la bonne famille, H méd ${Hd.length ? Hd[Hd.length >> 1].toFixed(1) : '—'}`); }
    console.log('  casse par dixième du domaine (0 = terre, 9 = large) : ' + q.hist.map((n, i) => n ? i + ':' + n + '(' + Object.entries(q.hf[i]).map(([k, v]) => k + v).join('') + ')' : '').filter(Boolean).join(' ') + '  [Ly ' + q.Ly + ' m]');
    console.log(`${l.id.padEnd(9)} ${String(q.cases).padStart(6)} cases | casse dès ${f(q.premiere, 0)} s | ${q.releves} relevés ${JSON.stringify(q.famille)} | y ${f(q.yMin, 0)}–${f(q.yMax, 0)} (méd ${f(q.yMed, 0)}) | H méd ${f(q.Hmed)} max ${f(q.Hmax)} | ξ méd ${f(q.xiMed, 2)} | crête ${f(q.longueurMed, 0)} m | ${f(q.ms / 1000, 1)} s de calcul`);
  }
  if (args.includes('--json')) fs.writeFileSync(args[args.indexOf('--json') + 1], JSON.stringify(out, null, 1));
}
