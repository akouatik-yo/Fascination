/* Vérifie le moteur Lenia contre une référence directe en JS, puis (avec --long) la tenue des espèces.
   node verif-lenia.mjs [--long [pas]] [--espece id]      (Playwright doit être trouvable ; PLAYWRIGHT=/chemin/node_modules sinon) */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ici = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(process.env.PLAYWRIGHT ? path.join(process.env.PLAYWRIGHT, 'x.js') : import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/x.js')('playwright'); }
const args = process.argv.slice(2), long = args.includes('--long'), nPas = +(args[args.indexOf('--long') + 1]) || 5000, une = args.includes('--espece') ? args[args.indexOf('--espece') + 1] : null;
const nav = await pw.chromium.launch(), page = await nav.newPage();
const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message)); page.on('console', (m) => { if (/error|warn/.test(m.type()) && !/GPU stall/.test(m.text())) erreurs.push(m.text()); });
await page.goto('about:blank');
for (const f of ['../gl/gl.js', 'lo-noyau.js', 'lo-lenia.js', 'lo-especes.js']) await page.addScriptTag({ path: path.join(ici, f) });
const essais = await page.evaluate(() => {
  const r = [], dire = (nom, ok, info) => r.push({ nom, ok: !!ok, info: String(info) });
  const gl = document.createElement('canvas').getContext('webgl2'), M = LO.moteurs.lenia, N = LO.noyau;
  const ecart = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
  const egaux = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  /* la référence : somme directe, en doubles */
  function reference(A, l, h, L, n) {
    const K = L.noyaux.map((k) => M.noyauDiscret({ r: 1, h: 1, ...k }, L.R).valeurs), c = 2 * L.R + 1, mg = L.bord === 'mort' ? Math.ceil(L.R / 2) : 0; let u0 = null;
    A = A.map((a) => Float64Array.from(a));
    for (let t = 0; t < n; t++) {
      const D = A.map((a) => new Float64Array(a.length)), H = A.map(() => 0);
      L.noyaux.forEach((k, q) => { const a = A[k.c[0]], U = new Float64Array(l * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { let s = 0; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) { const w = K[q][j * c + i]; if (w) s += w * a[((y + j - L.R + 4 * h) % h) * l + (x + i - L.R + 4 * l) % l]; } U[y * l + x] = s; const p = k.h == null ? 1 : k.h; D[k.c[1]][y * l + x] += p * M.croissance(L.gn, s, k.m, k.s); }
        H[k.c[1]] += k.h == null ? 1 : k.h; if (!q && !t) u0 = U; });
      A = A.map((a, q) => a.map((v, i) => { const x = i % l, y = (i / l) | 0; return mg && (x < mg || y < mg || x >= l - mg || y >= h - mg) ? 0 : Math.min(1, Math.max(0, v + L.dt * (H[q] ? D[q][i] / H[q] : 0))); }));
    }
    return { A, u0 };
  }
  const alea = N.alea(7), soupe = (l, h) => { const v = new Float32Array(l * h); for (let k = 0; k < 7; k++) { const x0 = alea() * l, y0 = alea() * h, r0 = 5 + alea() * 9; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const dx = ((x - x0 + 1.5 * l) % l) - l / 2, dy = ((y - y0 + 1.5 * h) % h) - h / 2; if (dx * dx + dy * dy < r0 * r0) v[y * l + x] = Math.max(v[y * l + x], alea()); } } return v; };
  const cas = [
    ['un canal, carré', 64, 64, { R: 9, dt: 0.1, gn: 1, canaux: 1, noyaux: [{ b: [1], m: 0.15, s: 0.03, c: [0, 0] }] }],
    ['un canal plié, haut', 64, 128, { R: 11, dt: 0.1, gn: 1, canaux: 1, noyaux: [{ b: [0.5, 1], m: 0.18, s: 0.04, c: [0, 0] }] }],
    ['six canaux en deux blocs', 64, 64, { R: 9, dt: 0.1, gn: 1, canaux: 6, noyaux: [0, 1, 2, 3, 4, 5].map((c) => ({ b: c % 2 ? [1] : [0.5, 1], m: 0.14 + c * 0.02, s: 0.03 + c * 0.004, c: [c, c] })) }],
    ['rectangle, deux anneaux, cloche gaussienne', 128, 64, { R: 12, dt: 0.1, gn: 2, canaux: 1, noyaux: [{ b: [0.5, 1], m: 0.2, s: 0.04, c: [0, 0] }] }],
    ['bords fermés', 64, 128, { R: 8, dt: 0.1, gn: 1, bord: 'mort', canaux: 1, noyaux: [{ b: [1], m: 0.15, s: 0.03, c: [0, 0] }] }],
    ['trois canaux, six noyaux croisés', 64, 64, { R: 10, dt: 0.2, gn: 1, canaux: 3, noyaux: [{ b: [1], m: 0.15, s: 0.03, c: [0, 0] }, { b: [1, 0.3], m: 0.2, s: 0.04, c: [1, 1], h: 0.7 }, { b: [0.4, 1], m: 0.18, s: 0.05, c: [2, 2] }, { b: [1], m: 0.2, s: 0.05, c: [0, 1], h: 0.3, r: 0.7 }, { b: [1], m: 0.15, s: 0.04, c: [1, 2], h: 0.5, r: 0.8 }, { b: [1], m: 0.12, s: 0.03, c: [2, 0], h: 0.4 }] }],
  ];
  for (const [nom, l, h, L] of cas) for (const mode of ['fourier', 'direct']) {
    const m = M.creer(gl, { l, h, lois: L, mode }), A = [...Array(L.canaux)].map(() => soupe(l, h));
    A.forEach((a, c) => m.ecrire(0, 0, l, h, a, c));
    const relu = A.every((a, c) => egaux(a, m.lire(0, 0, l, h, c)));
    const ref = reference(A, l, h, { bord: 'tore', ...L }, 12), eu = ecart(m.potentiel(0), ref.u0);
    m.pas(12); const e = Math.max(...ref.A.map((a, c) => ecart(a, m.lire(0, 0, l, h, c))));
    dire(`${nom} (${mode}) : potentiel et 12 pas contre la référence`, relu && eu < 1e-5 && e < 1e-3, `u ${eu.toExponential(1)}, A ${e.toExponential(1)}`);
    m.detruire();
  }
  const m = M.creer(gl, { l: 256, h: 256, lois: LO.especes.loi('raie') }); LO.especes.poser(m, 'raie', 128, 128); m.pas(40);
  { let pire = 0, v; const pts = [[128, 128], [120, 110], [140, 120], [100, 125], [3, 3], [150, 140], [110, 140]].map(([x, y]) => m.verite(x, y)); m.pas(1); for (v of pts) pire = Math.max(pire, Math.abs(v.prochain - m.lire(v.x, v.y, 1, 1)[0])); dire('vérité d’une cellule : prochain = pas(1)', pire < 1e-4, pire.toExponential(1)); const s = v.contrib.valeurs.reduce((a, b) => a + b, 0); dire('la somme des contributions donne u', Math.abs(s - v.u) < 1e-5, s); }
  { const L = LO.especes.couches(['raie', 'papillon', 'orbium', 'croissant', 'carapace', 'eventail'], 12), a = M.creer(gl, { l: 128, h: 64, lois: L }); for (let c = 0; c < 6; c++) a.ecrire(0, 0, 128, 64, soupe(128, 64), c); a.pas(3);
    const b = M.creer(gl, {}); b.revenir(a.instantane()); a.pas(5); b.pas(5); const v = a.verite(40, 30, 5); a.pas(1); dire('six couches : copie exacte, lois rendues, vérité dans la sixième', [0, 3, 5].every((c) => { b.pas(c ? 0 : 1); return egaux(a.lire(0, 0, 128, 64, c), b.lire(0, 0, 128, 64, c)); }) && JSON.stringify(a.lois) === JSON.stringify(b.lois) && Math.abs(v.prochain - a.lire(40, 30, 1, 1, 5)[0]) < 1e-4, a.lois.noms.join()); a.detruire(); b.detruire(); }
  { const L = LO.especes.couches(['raie', 'papillon', 'orbium', 'croissant', 'carapace', 'eventail'], 12), a = M.creer(gl, { l: 128, h: 64, lois: L }), b = M.creer(gl, { l: 128, h: 64 }); for (let c = 0; c < 6; c++) a.ecrire(0, 0, 128, 64, soupe(128, 64), c); b.revenir(a.instantane());
    const r0 = a.revision; a.avancerBloc(); const cache = a.generation === 0 && a.revision === r0; a.avancerBloc(); a.avancerBloc(); a.lire(0, 0, 1, 1); b.pas(2); dire('pas étalé par blocs = pas entier, au bit près ; lire en cours de route termine la génération', cache && a.generation === 2 && [0, 2, 5].every((c) => egaux(a.lire(0, 0, 128, 64, c), b.lire(0, 0, 128, 64, c))), a.generation); a.detruire(); b.detruire(); }
  { const k = m.loi().noyau; dire('noyau normalisé', Math.abs(k.valeurs.reduce((a, b) => a + b, 0) - 1) < 1e-5 && k.n === 2 * m.R + 1, k.n); }
  { const i = m.instantane(), e = JSON.parse(JSON.stringify(m.etat())), b = M.creer(gl, {}), c = M.creer(gl, { l: 64, h: 64 }); b.revenir(i); c.restaurer(e); for (let k = 0; k < 60; k++) { m.pas(1); b.pas(1); if (k % 3 === 0) c.pas(3); }
    dire('copie, sauvegarde et original identiques au bit près après 60 pas entrelacés', egaux(m.lire(), b.lire()) && egaux(m.lire(), c.lire()) && b.generation === m.generation, m.masse());
    b.regler('mu', 0.352); b.pas(30); m.pas(30); dire('un seul réglage changé : l’écart naît', ecart(m.lire(), b.lire()) > 0.01, ecart(m.lire(), b.lire()).toFixed(3)); b.detruire(); c.detruire(); }
  { const f = LO.especes.champ('orbium'), b = M.creer(gl, { l: 64, h: 64 }); b.poser(2, 2, f.l, f.h, f.valeurs); dire('fragment posé à cheval sur le bord : valeurs exactes', egaux(b.lireTore(Math.round(2 - f.l / 2), Math.round(2 - f.h / 2), f.l, f.h), f.valeurs), f.l + '×' + f.h); b.detruire(); }
  return r;
});
let echecs = 0; for (const e of essais) { if (!e.ok) echecs++; console.log((e.ok ? 'ok    ' : 'ÉCHEC ') + e.nom + '  [' + e.info + ']'); }
const temps = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'), r = {}; for (const [l, h] of [[256, 256], [256, 512]]) for (const mode of ['fourier', 'direct']) for (const R of [13, 20]) { const m = LO.moteurs.lenia.creer(gl, { l, h, R, mode }); m.pas(1); m.lire(0, 0, 1, 1); const n = mode === 'direct' ? 3 : 10, t = performance.now(); m.pas(n); m.lire(0, 0, 1, 1); r[`${l}×${h} R${R} ${mode}`] = +((performance.now() - t) / n).toFixed(1); m.detruire(); } return r; });
console.log('ms par pas (rendu logiciel, à comparer entre eux) :', JSON.stringify(temps));
if (long) {
  const ids = une ? [une] : await page.evaluate(() => LO.especes.liste.map((e) => e.id));
  for (const id of ids) {
    const s = await page.evaluate(({ id, nPas }) => {
      const gl = window.__gl2 || (window.__gl2 = document.createElement('canvas').getContext('webgl2')), e = LO.especes.trouver(id), m = LO.moteurs.lenia.creer(gl, { l: 256, h: 256, lois: LO.especes.loi(id) });
      LO.especes.poser(m, id, 128, 128); m.pas(300);
      const centre = () => { const v = m.lire(); let a = 0, b = 0, c = 0, d = 0, s = 0; for (let i = 0; i < v.length; i++) if (v[i]) { const x = (i % 256) * Math.PI / 128, y = (i >> 8) * Math.PI / 128; a += v[i] * Math.cos(x); b += v[i] * Math.sin(x); c += v[i] * Math.cos(y); d += v[i] * Math.sin(y); s += v[i]; } return [Math.atan2(b, a) * 128 / Math.PI, Math.atan2(d, c) * 128 / Math.PI, s / m.R / m.R]; };
      // repère : la respiration mesurée sur les 800 premiers pas ; ensuite la masse ne doit plus en sortir
      let p = centre(), min = 1e9, max = 0, route = 0, bas = p[2], haut = p[2];
      for (let k = 0; k < nPas / 50; k++) { m.pas(50 + (k % 7)); const q = centre(); const dx = (q[0] - p[0] + 384) % 256 - 128, dy = (q[1] - p[1] + 384) % 256 - 128; route += Math.hypot(dx, dy); if (k < 16) { bas = Math.min(bas, q[2]); haut = Math.max(haut, q[2]); } else { min = Math.min(min, q[2]); max = Math.max(max, q[2]); } p = q; }
      const g = m.generation; m.detruire();
      return { id, latin: e.latin, R: e.R, pas: g, debut: [bas, haut].map((v) => +v.toFixed(2)), ensuite: [min, max].map((v) => +v.toFixed(2)), corps: +(route / e.R).toFixed(0) };
    }, { id, nPas });
    const ok = s.ensuite[0] > s.debut[0] * 0.85 && s.ensuite[1] < s.debut[1] * 1.15; if (!ok) echecs++;
    console.log((ok ? 'tient ' : 'NE TIENT PAS ') + JSON.stringify(s));
  }
}
await nav.close();
if (erreurs.length) { echecs++; console.log('erreurs :', [...new Set(erreurs)].slice(0, 5).join('\n').slice(0, 3000)); }
console.log(echecs ? echecs + ' échec(s)' : 'tout est juste'); process.exit(echecs ? 1 : 0);
