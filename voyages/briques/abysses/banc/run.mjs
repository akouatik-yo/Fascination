// Usage : node banc/run.mjs <ref|new|auto> <m|t> <dossier-de-sortie> [escales|sites|fiches|long|ui|all] [tranche/total]
// m = 390×844, t = 1280×800. Une page neuve par cas, horloge et tirages simulés : deux exécutions du même code donnent les mêmes pixels.
import { chromium, cas, ouvrir, VPS, URLS, capturer } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [, , version, vpn, sortie, filtre = 'all', shard = '0/1'] = process.argv;
const URL = URLS[version];
const vp = VPS[vpn];

const FICHES = ['atolla', 'beroe', 'lampo', 'pelagia', 'periphylla', 'halitrephes', 'deepstaria', 'dream-nacrelune', 'lumen', 'velum', 'cor', 'ruban', 'givre', 'sipho'];
const cases = [];
for (let n = 0; n < 22; n++) cases.push({ k: 'escales', name: 'escale-' + String(n + 1).padStart(2, '0'), sc: { t: 'escale', n, off: 30 }, frames: 60 });
for (let n = 0; n < 8; n++) cases.push({ k: 'sites', name: 'site-' + (n + 1), sc: { t: 'site', n }, frames: 60 });
for (const id of FICHES) cases.push({ k: 'fiches', name: 'fiche-' + id, sc: { t: 'fiche', id }, frames: 60 });
for (const n of [2, 12, 18]) cases.push({ k: 'long', name: 'long-escale-' + String(n + 1).padStart(2, '0'), sc: { t: 'escale', n, off: 5 }, frames: 240 });
cases.push({ k: 'long', name: 'long-site-4', sc: { t: 'site', n: 3 }, frames: 240 });
cases.push({ k: 'long', name: 'long-demarrage', sc: { t: 'rien' }, frames: 240 });
const UI = {
  'ui-carte-rail': ["document.getElementById('sites').click()"],
  'ui-carte-libre': ["document.getElementById('sites').click()", "document.getElementById('openSea').click()"],
  'ui-atlas': ["document.getElementById('library').click()"],
  'ui-atlas-recherche': ["document.getElementById('library').click()", "const f=document.getElementById('find');f.value='atolla';f.dispatchEvent(new Event('input'))"],
  'ui-atlas-filtre': ["document.getElementById('library').click()", "[...document.querySelectorAll('#groups button')].find(b=>b.textContent==='Songe').click()"],
  'ui-fiche': ["document.getElementById('library').click()", "document.querySelector('[data-id=periphylla]').click()"],
  'ui-reglages': ["document.getElementById('settings').click()"],
  'ui-guide': ["document.getElementById('help').click()"],
  'ui-pilotage': ["document.getElementById('sites').click()", "document.getElementById('openSea').click()", "document.querySelector('[data-site=\"0\"]').click()", "document.getElementById('helm').click()"],
  'ui-vue-1': ["document.getElementById('view').click()"],
  'ui-vue-2': ["document.getElementById('view').click()", "document.getElementById('view').click()"],
  'ui-phares': ["document.getElementById('lamp').click()"],
  'ui-sonar': ["document.getElementById('sonar').click()"],
  'ui-suivant': ["document.getElementById('next').click()", "document.getElementById('next').click()"],
  'ui-songe': ["document.getElementById('dream').click()"],
  'ui-pause': ["document.getElementById('pause').click()"],
};
for (const [name, steps] of Object.entries(UI)) cases.push({ k: 'ui', name, steps, frames: 20 });
// Gestes sur le hublot : souris simulée (événements pointeur), horloge simulée.
const GESTES = {
  'gest-suivre': { site: 0, seq: [['tick', 50], ['clic', 'animal'], ['tick', 40]] },
  'gest-approcher': { site: 0, seq: [['tick', 50], ['clic', 'animal'], ['tick', 40], ['clic', 'animal'], ['tick', 40]] },
  'gest-tourner': { site: 0, seq: [['tick', 50], ['clic', 'animal'], ['tick', 30], ['glisser', 'animal', 90, -50], ['tick', 30]] },
  'gest-appui-long': { site: 0, seq: [['tick', 50], ['appui', 'animal', 600], ['tick', 20]] },
  'gest-eau': { site: 0, seq: [['tick', 50], ['clic', 20, 400], ['tick', 20]] },
  'gest-molette': { site: 0, seq: [['tick', 50], ['clic', 'animal'], ['tick', 20], ['molette', 400], ['tick', 30]] },
  'gest-songe-etincelles': { songe: 8, seq: [['tick', 50], ['glisser', 100, 300, 160, 40], ['tick', 20]] },
  'gest-rail-toucher': { escale: 3, seq: [['tick', 50], ['clic', 'animal'], ['tick', 40]] },
};
for (const [name, g] of Object.entries(GESTES)) cases.push({ k: 'gestes', name, g, frames: 0 });
const [si, sn] = shard.split('/').map(Number);
const sel = cases.filter((c) => !(vpn === 't' && c.k === 'long')).filter((c) => (filtre === 'all' || c.k === filtre || c.name === filtre)).filter((_, i) => i % sn === si);
mkdirSync(sortie, { recursive: true });
const b = await chromium.launch();
const bilan = [];
for (const c of sel) {
  const t0 = Date.now();
  const out = `${sortie}/${c.name}.png`;
  let r;
  try {
    if (c.g) {
      const log = [];
      const { ctx, page } = await ouvrir(b, URL, vp, { log, api: version !== 'ref' });
      await page.evaluate(([g]) => {
        window.__reseed(777);
        const A = window.__ab;
        if (g.site !== undefined) A.queueSite(g.site);
        else if (g.songe !== undefined) A.install(g.songe, 0);
        else if (g.escale !== undefined) { const a = A.legInfo(g.escale); A.install(a.i, a.k, null, g.escale, 30); }
      }, [c.g]);
      const lieu = async (x, y) => (typeof x === 'number' ? [x, y] : await page.evaluate(() => { const A = window.__ab; const a = A.cast.find((q) => q.alive && q.draw) || A.cast[0]; const p = A.project(a.pos); return p ? [p[0] * innerWidth, p[1] * innerHeight] : [innerWidth / 2, innerHeight / 2]; }));
      for (const [op, a1, a2, a3, a4] of c.g.seq) {
        if (op === 'tick') await page.evaluate((n) => window.__tick(n), a1);
        else if (op === 'clic') { const [x, y] = await lieu(a1, a2); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); }
        else if (op === 'appui') { const [x, y] = await lieu(a1); await page.mouse.move(x, y); await page.mouse.down(); await page.evaluate((ms) => window.__advance(ms), a2); await page.mouse.up(); }
        else if (op === 'glisser') { const [x, y] = await lieu(a1, typeof a1 === 'number' ? a2 : undefined); const dx = typeof a1 === 'number' ? a3 : a2, dy = typeof a1 === 'number' ? a4 : a3; await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8); await page.evaluate(() => window.__tick(2)); } await page.mouse.up(); }
        else if (op === 'molette') { await page.mouse.move(vp.width / 2, vp.height / 2); await page.mouse.wheel(0, a1); }
      }
      const empreinte = await page.evaluate(() => window.__tickHash(1));
      await capturer(page, out, vp);
      await ctx.close();
      r = { info: { empreinte }, log };
    } else if (c.steps) {
      const log = [];
      const { ctx, page } = await ouvrir(b, URL, vp, { log, api: version !== 'ref' });
      await page.evaluate(() => window.__reseed(777));
      await page.evaluate(() => window.__tick(10));
      for (const s of c.steps) { await page.evaluate(s); await page.evaluate(() => window.__tick(3)); }
      await page.evaluate((n) => window.__tick(n), c.frames - 1);
      const empreinte = await page.evaluate(() => window.__tickHash(1));
      await capturer(page, out, vp);
      const txt = await page.evaluate(() => document.getElementById('content').innerText.slice(0, 20000));
      writeFileSync(out.replace(/\.png$/, '.txt'), txt);
      await ctx.close();
      r = { info: { empreinte }, log };
    } else {
      r = await cas(b, URL, vp, c.sc, { frames: c.frames, out });
    }
  } catch (e) { r = { info: {}, log: ['ECHEC ' + e.message] }; }
  bilan.push({ name: c.name, info: r.info, log: r.log, ms: Date.now() - t0 });
  console.log(c.name, Date.now() - t0, 'ms', r.log.length ? JSON.stringify(r.log) : '');
}
writeFileSync(`${sortie}/_bilan-${filtre}-${shard.replace('/', 'sur')}.json`, JSON.stringify(bilan, null, 1));
await b.close();
