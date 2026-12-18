// vignettes.mjs — recalcule les vignettes des pages (aq-images.js, objet `samples`) avec le vrai moteur.
// Chaque page est peinte jusqu'au bout dans un Chromium sans tête (horloge simulée à 30 i/s, feuille 1,6:1),
// puis la feuille est réduite en 192×120 (WebP) et réécrite dans aq-images.js (seule la ligne `const samples=` change).
// Usage : node vignettes.mjs [id …] [--processus 4] [--source index.html|aquareve-autonome.html]
//         sans identifiant : toutes les pages de AQ_SOMMAIRE (aq-carnet.js) et les spectacles fx0-fx2 de l'accueil.
import { chromium, ouvrir } from './banc/lib.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { fork } from 'node:child_process';

const ICI = new URL('.', import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const nProc = +opt('--processus', 4), source = opt('--source', 'index.html'), travail = opt('--travail', null);
const ADRESSE = 'file://' + ICI + source;
const VP = { width: 768, height: 480 };

async function peindre(ids) {
  const browser = await chromium.launch(), out = {};
  for (const id of ids) {
    const log = [];
    try {
      const { ctx, page } = await ouvrir(browser, ADRESSE, VP, { log });
      await page.evaluate(() => window.__reseed(777));
      await page.evaluate((id) => { if (!CARNET_WORKS[id]) CARNET_WORKS[id] = { name: id }; launch(id); }, id);
      // jusqu'à la fin du peintre (ou 240 s), puis trois secondes pour que l'eau se pose
      for (let t = 0; t < 240 * 30; t += 150) {
        const fin = await page.evaluate((id) => { window.__tick(150, 1000 / 30); const s = state.study; if (id.startsWith('fx')) return window.__now() > 5000 + 60000; return !s || s.active === false || s.done === true; }, id);
        if (fin) break;
      }
      const url = await page.evaluate(() => {
        window.__tick(90, 1000 / 30);
        // la boucle ne redessine plus une feuille sèche et immobile : on redessine ici, dans la même tâche que la lecture
        engine.prepareFrame();
        if (Psy.active) engine.renderPsy(Psy.uniforms()); else if (CARNET.active && CARNET.active.startsWith('p')) engine.renderPsy(prism()); else engine.render(null, engine.resW, engine.resH, 0);
        const c = document.createElement('canvas'); c.width = 192; c.height = 120;
        const g = c.getContext('2d'), s = document.getElementById('sheet'), r = engine;
        // la feuille seule (sans le plateau autour) : rectangle de la feuille à l'écran
        const w = r.sheetPxW, h = r.sheetPxH, x = (r.resW - w) / 2, y = (r.resH - h) / 2;
        g.drawImage(s, x, y, w, h, 0, 0, 192, 120);
        return c.toDataURL('image/webp', 0.8);
      });
      out[id] = url;
      await ctx.close();
      console.log(id, 'ok', Math.round(url.length / 1024) + ' Ko', log.length ? log.slice(0, 3).join(' | ') : '');
    } catch (e) { console.log(id, 'ERREUR', String(e.message || e).slice(0, 300)); }
  }
  await browser.close();
  return out;
}

if (travail) {
  const ids = JSON.parse(travail);
  const out = await peindre(ids);
  process.send(out);
  process.exit(0);
}

let ids = args;
if (!ids.length) {
  const carnet = readFileSync(ICI + 'aq-carnet.js', 'utf8');
  const m = carnet.match(/const AQ_SOMMAIRE = \{[\s\S]*?\n\};/);
  ids = [...m[0].matchAll(/\['([a-z0-9-]+)', '/gi)].map((x) => x[1]);
  const accueil = readFileSync(ICI + 'aq-accueil.js', 'utf8');
  for (const x of accueil.matchAll(/\['(fx[0-9])','/g)) if (!ids.includes(x[1])) ids.push(x[1]);   // spectacles fx0-fx2 (les ateliers gardent leur vignette)
}
console.log(ids.length + ' pages : ' + ids.join(' '));
const lots = Array.from({ length: nProc }, (_, k) => ids.filter((_, i) => i % nProc === k)).filter((l) => l.length);
const resultats = await Promise.all(lots.map((l) => new Promise((ok) => { const p = fork(new URL(import.meta.url).pathname, ['--travail', JSON.stringify(l), '--source', source]); let r = {}; p.on('message', (m) => { r = m; }); p.on('exit', () => ok(r)); })));
const neuves = Object.assign({}, ...resultats);
const chemin = ICI + 'aq-images.js';
const src = readFileSync(chemin, 'utf8');
const ligne = src.split('\n').findIndex((l) => l.startsWith('const samples='));
const ancien = (() => { try { return Function('"use strict";' + src.split('\n')[ligne] + 'return samples;')(); } catch (e) { return {}; } })();
const tout = { ...ancien, ...neuves };
const lignes = src.split('\n');
lignes[ligne] = 'const samples={' + Object.entries(tout).map(([k, v]) => `'${k}': '${v}'`).join(', ') + '};';
writeFileSync(chemin, lignes.join('\n'));
console.log(Object.keys(neuves).length + ' vignettes réécrites dans aq-images.js (' + Object.keys(tout).length + ' au total)');
