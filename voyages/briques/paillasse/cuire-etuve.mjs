/* node cuire-etuve.mjs : fait vieillir dans Node les cultures de l'étuve (moteurs de Cultures, inchangés) et les range dans pc-etuve-cuite.js (gzip + base64).
   L'étuve est ainsi vivante dès la première image ; le travailleur restaure puis continue. */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
globalThis.window = globalThis;
const ICI = path.dirname(fileURLToPath(import.meta.url)), CU = path.join(ICI, '../cultures/');
for (const f of ['cu-moisi-especes.js', 'cu-moisi-sim.js', 'cu-bacteries-sim.js', 'cu-cellules-sim.js']) vm.runInThisContext(fs.readFileSync(CU + f, 'utf8'), { filename: f });
const N = 128, gz = (b) => zlib.gzipSync(b, { level: 9 }).toString('base64');

/* ── moisissures : [espèce, u, v, pincée] ; on essaie quelques graines et on garde la couverture la plus proche de celle du papier ── */
const M = [
  { id: 'et-fraise', sup: 'fraise', j: 2.3, T: 24, vise: .07, semis: [['botrytis', .27, .24, 9], ['botrytis', .5, .7, 5]] },
  { id: 'et-citron', sup: 'citron', j: 9, T: 24, vise: .23, semis: [['penicillium', .42, .58, 8], ['penicillium', .62, .38, 4]] },
  { id: 'et-orange', sup: 'orange', j: 7, T: 24, vise: .40, semis: [['penicillium', .34, .4, 12], ['penicillium', .66, .6, 10], ['penicillium', .55, .25, 8], ['penicillium', .4, .72, 8]] },
  { id: 'et-tomate', sup: 'tomate', j: 6, T: 24, vise: .45, semis: [['rhizopus', .34, .64, 1]] },
  { id: 'et-fromage', sup: 'fromage', j: 10, T: 16, vise: .31, semis: [['penicillium', .3, .35, 7], ['mucor', .72, .7, 1]] },
  { id: 'et-pain', sup: 'pain-mie', j: 5, T: 24, vise: .31, semis: [['rhizopus', .3, .36, 1], ['penicillium', .7, .66, 8]] },
  { id: 'et-gelose-orange', sup: 'gelose', j: 6, T: 27, vise: .93, semis: [['neurospora', .45, .5, 8], ['neurospora', .66, .34, 4]] },
  { id: 'et-oubliee', sup: 'pain-complet', j: 21, T: 24, vise: .75, semis: [['penicillium', .25, .3, 12], ['flavus', .74, .28, 10], ['fusarium', .7, .74, 8], ['rhodotorula', .25, .74, 8], ['cladosporium', .5, .5, 6]] },
];
const moisi = (m) => {
  /* quelques graines et un âge autour de celui du papier : on garde la couverture la plus proche */
  let mieux = null; for (let g = 1; g <= 4; g++) { const graine = g * 1009 + 11, S = CUM_SIM.creer({ N, support: CUM_SUPPORTS.par[m.sup], graine }); S.cond = { eau: 'humide', T: m.T, lumiere: true, couvert: true }; for (const [e, u, v, n] of m.semis) S.semer(u, v, CUM_ESPECES.par[e].num, n);
    for (let h = 1; h <= m.j * 24 * 1.4; h++) { S.pas(1); if (h < m.j * 24 * .7 || h % 6) continue; const c = S.bilan().couverture, e = Math.abs(c - m.vise) + .03 * Math.abs(h / 24 - m.j) / m.j; if (!mieux || e < mieux.e) mieux = { e, c, h, graine, o: S.instantane() }; } }
  const o = mieux.o, tete = { t: o.t, eau: o.eau, rs: o.rs, inhH: o.inhH, champs: [] }, blocs = [];
  for (const k of ['arr', 'hue', 'stainSp', 'sp', 'bio', 'spo', 'aer', 'nut', 'stain', 'drop', 'au', 'age']) { const a = o[k], b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); tete.champs.push([k, a.constructor.name, b.length]); blocs.push(b); }
  const h = Buffer.from(JSON.stringify(tete)), n = Buffer.alloc(4); n.writeUInt32LE(h.length);
  console.log(m.id.padEnd(18), (mieux.h / 24).toFixed(1), 'j', Math.round(mieux.c * 100), '% (visé', Math.round(m.vise * 100), ') graine', mieux.graine);
  return { id: m.id, genre: 'moisi', sup: m.sup, graine: mieux.graine, N, cond: { eau: 'humide', T: m.T, lumiere: true, couvert: true }, couverture: +mieux.c.toFixed(3), d: gz(Buffer.concat([n, h, ...blocs])) };
};

/* ── bactéries ── */
const bact = (id, milieu, T, h, semer) => { const P = CUB_SIM.creer({ milieu, T_C: T, graine: 77 }); P.contam = null; semer(P); P.avancer(h); console.log(id.padEnd(18), h, 'h', P.colonies.length, 'colonies'); return { id, genre: 'bact', milieu, T, d: gz(Buffer.from(JSON.stringify(P.instantane()))) }; };
const zig = (x0, y0, x1, y1, n, a) => { const L = []; for (let i = 0; i <= 40; i++) { const t = i / 40, s = Math.abs((t * n) % 2 - 1) * 2 - 1; L.push([x0 + (x1 - x0) * t + s * a * (y1 - y0) / Math.hypot(x1 - x0, y1 - y0), y0 + (y1 - y0) * t - s * a * (x1 - x0) / Math.hypot(x1 - x0, y1 - y0)]); } return L; };
const B = [
  bact('et-serratia', 'nutritive', 28, 52, (P) => { const r = PCh(5); for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 34; P.semer(i % 2 ? 'micrococcus' : 'serratia', Math.cos(a) * d, Math.sin(a) * d); } }),
  bact('et-stries', 'sang', 37, 24, (P) => etaler4(P, 'staph')),
  bact('et-disques', 'mh', 37, 18, (P) => { P.etaler('staph'); [['P', 0, -24], ['CN', 23, -8], ['E', 14, 20], ['TE', -15, 20], ['CIP', -23, -8]].forEach(([a, x, y]) => P.disque(x, y, a)); }),
  bact('et-proteus', 'nutritive', 37, 24, (P) => { P.semer('proteus', 0, 0); }),
];
/* un vrai étalement en quatre quadrants : des traits d'anse fins, un peu tremblés, de moins en moins chargés, puis les colonies isolées (mm, y vers le bas) */
function etaler4(P, sp) { const r = PCh(9);
  const trait = (L, pas, sat, ecart) => { for (let i = 1; i < L.length; i++) { const [x0, y0] = L[i - 1], [x1, y1] = L[i], d = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / d, ny = (x1 - x0) / d; for (let s = 0; s < d; s += pas * (.6 + r() * .8)) { const t = s / d, o = Math.sin(t * 7 + i * 2.3) * .5 + (r() - .5) * ecart, x = x0 + (x1 - x0) * t + nx * o, y = y0 + (y1 - y0) * t + ny * o; if (x * x + y * y < 39 * 39) P.semer(sp, x, y, { sat: sat * (.7 + r() * .6) }); } } };
  trait([[-30, -12], [-14, -33], [-27, -10], [-9, -32], [-23, -8], [-5, -30], [-18, -9], [-3, -26]], .42, .62, .5);
  trait([[-14, -27], [8, -34], [-6, -22], [19, -30], [3, -18], [28, -22], [12, -12], [33, -11]], 1.25, .72, .35);
  trait([[24, -24], [35, 3], [20, -6], [31, 18], [13, 6], [23, 28], [8, 17]], 2.5, .95, .5);
  trait([[20, 20], [3, 33], [7, 16], [-12, 31], [-7, 12], [-24, 22], [-16, 3], [-29, 6]], 6.4, 1.7, 2.2);
}
function PCh(g) { return () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ── cellules et levures ── */
const cel = (id, type, age_s, prep) => { const S = CUC_SIM.creer(type, { graine: 31 }); if (prep) prep(S); S.avancer(age_s); console.log(id.padEnd(18), type, S.cells.length, 'cellules'); return { id, genre: 'cel', type, d: gz(Buffer.from(JSON.stringify(S.instantane()))) }; };
const C = [
  cel('et-cicatrice', 'cicatrisation', 3 * 3600, (S) => { S.avancer(86400 * 1); S.griffer(S.w_um / 2, 0, S.w_um / 2, S.h_um, 100); }),
  cel('et-levures', 'levures', 4 * 3600),
];
const L = M.map(moisi).concat(B, C), texte = '/* produit par cuire-etuve.mjs : ne pas retoucher à la main */\n(function (R) { const PC = R.PC = R.PC || {}; PC.ETUVE_CUITE = ' + JSON.stringify(L) + '; })(typeof window !== \'undefined\' ? window : globalThis);\n';
fs.writeFileSync(path.join(ICI, 'pc-etuve-cuite.js'), texte); console.log('pc-etuve-cuite.js', (texte.length / 1024).toFixed(0), 'ko');
