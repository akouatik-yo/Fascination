/* L'Auberge · met en boîte la lumière des pièces : node cuire-3d.mjs [ids…] [--mesure]
   Ouvre chaque banc, calcule toute la lumière avec beaucoup de points, l'enregistre dans images/au-cuit-<id>.webp et note dans
   au-3d-cuits.js la signature des formes et des lampes. À refaire quand une pièce change : une boîte dont la signature ne
   correspond plus est ignorée, la page recalcule alors la lumière elle-même. Puis : node construire.mjs --images */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname), TOUS = ['vestibule', 'voyageurs', 'masque', 'photographe', 'escalier', 'miroir'];
const mesure = process.argv.includes('--mesure'), ids = process.argv.slice(2).filter((a) => !a.startsWith('--')), liste = (ids.length ? ids : TOUS).filter((i) => fs.existsSync(path.join(ICI, 'banc-' + i + '.html')));
const FICHE = path.join(ICI, 'au-3d-cuits.js'), cuits = fs.existsSync(FICHE) ? JSON.parse(fs.readFileSync(FICHE, 'utf8').match(/CUITS = (\{.*\});/)[1]) : {};
const b = await pw.chromium.launch();
for (const id of liste) {
  const p = await b.newPage({ viewport: { width: 200, height: 200 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => { console.error(id, e.message); process.exitCode = 1; });
  await p.goto('file://' + path.join(ICI, 'banc-' + id + '.html')); await p.waitForFunction(() => window.__au && __au.instance.moteur.pret, null, { timeout: 120000 });
  const t0 = Date.now();
  await p.evaluate((fin) => { const I = __au.instance, M = I.moteur; I.doux && I.doux(true); const l = M.scene.lumieres; l.forEach((s) => { s.n0 = s.n; s.n = Math.max((s.n || 12) * fin, s.pts ? s.pts.length * 2 : 0); }); const r = M.scene.rebonds; M.scene.rebonds = r.map((x) => x * fin); if (M.scene.pose) M.scene.pose(); M.relancer(); M.parImage = 16; l.forEach((s) => { s.n = s.n0; delete s.n0; }); M.scene.rebonds = r; }, mesure ? 1 : 3);
  await p.waitForFunction(() => __au.instance.moteur.cuite.finie, null, { timeout: 900000 });
  const r = await p.evaluate(async ([mesure, fin]) => {
    const M = __au.instance.moteur; /* les rebonds sont calculés ; la lumière directe est refaite dans l'état d'ouverture, avec les points que la page saura retirer */ if (M.scene.mobile) { M.scene.placer(); M.cuite.relumiere(48); } const d = M.mettreEnBoite(), c = document.createElement('canvas'); c.width = d.L; c.height = d.H * 9; const x = c.getContext('2d'); x.putImageData(new ImageData(new Uint8ClampedArray(d.d.buffer), d.L, d.H * 9), 0, 0);
    const o = { signe: d.signe, L: d.L, H: d.H, mobile: !!M.scene.mobile }; if (mesure) { o.poids = {}; const hv = M.S.hVol, W = 1024, H = d.H; for (const q of [0.6, 0.75, 0.85, 0.92]) { const u = c.toDataURL('image/webp', q), i = new Image(); i.src = u; await i.decode(); const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const y = k.getContext('2d'); y.drawImage(i, 0, 0); const r = y.getImageData(0, 0, W, H * 9).data; const err = (b0, b1, y0, y1) => { let s = 0, n = 0; for (let b = b0; b < b1; b++) for (let j = y0; j < y1; j++) for (let x2 = 0; x2 < W; x2++) { const e = ((b * H + j) * W + x2) * 4; for (let m = 0; m < 3; m++) { s += (r[e + m] - d.d[e + m]) ** 2; n++; } } return +Math.sqrt(s / n).toFixed(2); };
      /* part des seuls sommets, encodée à part */ const v = document.createElement('canvas'); v.width = W; v.height = hv * 9; for (let b = 0; b < 9; b++) v.getContext('2d').drawImage(c, 0, b * H, W, hv, 0, b * hv, W, hv);
      o.poids[q] = { Ko: Math.round(u.length * 0.75 / 1024), sommets: Math.round(v.toDataURL('image/webp', q).length * 0.75 / 1024), lumSommets: err(0, 3, 0, hv), dirSommets: err(3, 6, 0, hv), teinteSommets: err(6, 9, 0, hv), lumPlaques: err(0, 3, hv, H) }; } } o.webp = c.toDataURL('image/webp', fin); return o;
  }, [mesure, { photographe: 0.93, masque: 0.91, escalier: 0.93 }[id] || 0.88]);
  console.log(id, r.L + '×' + r.H, r.signe, r.mobile ? '(pièce mobile)' : '', Math.round(r.webp.length * 0.75 / 1024) + ' Ko', JSON.stringify(r.poids || {}), ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  if (!mesure) { fs.writeFileSync(path.join(ICI, 'images', 'au-cuit-' + id + '.webp'), Buffer.from(r.webp.split(',')[1], 'base64')); cuits[id] = r.signe; }
  await p.close();
}
await b.close();
if (!mesure) fs.writeFileSync(FICHE, '/* Généré par cuire-3d.mjs : signature des lumières livrées en boîte (images/au-cuit-*.webp). */\n(function (AU) { \'use strict\'; AU.m3 = AU.m3 || {}; AU.m3.CUITS = ' + JSON.stringify(cuits) + '; })(window.AU);\n');
