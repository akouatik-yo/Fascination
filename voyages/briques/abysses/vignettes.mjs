// Recalcule les vignettes de l'atlas et des sites (abysses-images-vignettes.js) à partir du moteur lui-même :
// chaque fiche est installée en vue seule, l'horloge avance à pas fixe (tirages à graine), puis le hublot est recadré et encodé en WebP.
// Usage : node vignettes.mjs                        toutes les fiches et les huit sites, en 464×308 (tablette) ; réécrit abysses-images-vignettes.js
//         node vignettes.mjs --page abysses-autonome.html   (par défaut index.html, à côté de ce script)
//         node vignettes.mjs --ids atolla,sipho     seulement ces vignettes (les autres sont gardées telles quelles)
//         node vignettes.mjs --taille 232x154 --qualite 0.82 --sortie autre.js
// Durée : une dizaine de secondes par vignette en rendu logiciel. Playwright est cherché dans node_modules, PLAYWRIGHT_DIR ou /opt/node-tools.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ICI = dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PAGE = join(ICI, arg('page', 'index.html'));
const SORTIE = join(ICI, arg('sortie', 'abysses-images-vignettes.js'));
const [TW, TH] = arg('taille', '464x308').split('x').map(Number);
const QUALITE = +arg('qualite', '0.82');
const IDS = arg('ids', '');

function playwright() {
  const require = createRequire(import.meta.url);
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules']) {
    try { return base ? createRequire(base.replace(/\/?$/, '/'))('playwright') : require('playwright'); } catch (e) { /* suivant */ }
  }
  throw new Error('playwright introuvable (variable PLAYWRIGHT_DIR = dossier node_modules)');
}

// Horloge simulée et tirages à graine : deux passages donnent les mêmes images.
const HORLOGE = `(() => {
  let s = 20261218; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__graine = (v) => { s = v | 0; };
  let now = 5000; performance.now = () => now; Date.now = () => 1.7e12 + now;
  let q = [], id = 0, minuteries = [];
  window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
  window.setTimeout = (fn, ms = 0, ...a) => { minuteries.push({ id: ++id, at: now + ms, fn, a, every: 0 }); return id; };
  window.setInterval = (fn, ms = 1, ...a) => { minuteries.push({ id: ++id, at: now + ms, fn, a, every: ms || 1 }); return id; };
  window.clearTimeout = window.clearInterval = (i) => { minuteries = minuteries.filter((t) => t.id !== i); };
  const tirer = () => { for (;;) { const m = minuteries.filter((t) => t.at <= now).sort((a, b) => a.at - b.at)[0]; if (!m) break; if (m.every) m.at += m.every; else minuteries = minuteries.filter((t) => t !== m); m.fn(...m.a); } };
  window.__enAttente = () => q.length;
  window.__images = (n) => { for (let i = 0; i < n; i++) { now += 1000 / 30; tirer(); const c = q; q = []; for (const [, cb] of c) cb(now); } };
})();`;

const { chromium } = playwright();
const navigateur = await chromium.launch();
const ctx = await navigateur.newContext({ viewport: { width: 960, height: 640 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const journal = [];
page.on('pageerror', (e) => journal.push('erreur : ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') journal.push('console : ' + m.text().slice(0, 200)); });
page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) journal.push('requête réseau : ' + r.url()); });
await page.addInitScript(HORLOGE);
await page.goto('file://' + PAGE);
for (let i = 0; ; i++) { if ((await page.evaluate(() => window.__enAttente ? window.__enAttente() : 0)) > 0) break; if (i > 600) throw new Error('le moteur ne démarre pas'); await new Promise((r) => setTimeout(r, 100)); }

// Liste : les fiches de l'atlas, puis les huit sites de la plongée libre.
const toutes = await page.evaluate(() => catalog.map((c) => c.id).concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => 'site' + i)));
const liste = IDS ? IDS.split(',') : toutes;
const anciennes = {};
if (existsSync(SORTIE)) { const m = readFileSync(SORTIE, 'utf8').matchAll(/^ "([^"]+)":"([^"]+)"/gm); for (const [, k, v] of m) anciennes[k] = v; }
const nouvelles = {};
for (const id of liste) {
  const t0 = Date.now();
  const url = await page.evaluate(([id, TW, TH, Q]) => {
    window.__graine(777);
    quality = 'fine'; rs = 1; resize();
    const site = id.startsWith('site');
    if (site) queueSite(+id.slice(4)); else queueSite(pickSite(id), 0, id);
    try { closePanel(); } catch (e) { /* pas de panneau */ }
    // une fiche à lumière émise est photographiée pendant sa réponse : on l'effleure un peu avant la prise
    window.__images(site ? 100 : 48);
    const sp = !site && byId[id], a = !site && actor(id);
    if (sp && sp.doc !== reflect && a && a.stim) a.stim();
    window.__images(site ? 1 : 30);
    const c = document.getElementById('c'), cw = c.width, ch = c.height;
    // recadrage : centre du hublot au format de la vignette, un peu resserré sur l'animal
    const k = site ? 0.92 : 0.74, r = TW / TH; let w = cw * k, h = w / r; if (h > ch * k) { h = ch * k; w = h * r; }
    const o = document.createElement('canvas'); o.width = TW; o.height = TH;
    o.getContext('2d').drawImage(c, (cw - w) / 2, (ch - h) / 2 - ch * (site ? 0 : 0.02), w, h, 0, 0, TW, TH);
    return o.toDataURL('image/webp', Q);
  }, [id, TW, TH, QUALITE]);
  if (!url.startsWith('data:image/webp')) throw new Error('encodage WebP indisponible pour ' + id);
  nouvelles[id] = url;
  console.log(id, Math.round(url.length / 1024) + ' Ko', (Date.now() - t0) + ' ms');
}
await navigateur.close();
if (journal.length) { console.error(journal.join('\n')); process.exitCode = 1; }

// Les vignettes demandées remplacent les anciennes ; les fiches disparues de l'atlas ne sont pas gardées.
const finales = {};
for (const id of toutes) { const v = nouvelles[id] || anciennes[id]; if (v) finales[id] = v; }
const corps = Object.entries(finales).map(([k, v]) => ` "${k}":"${v}"`).join(',\n');
writeFileSync(SORTIE, `// Abysses — vignettes : une image WebP en base64 par fiche de l'atlas et par site (site0 à site7), ${TW}×${TH}.
// Ce sont des rendus du moteur, recalculés par vignettes.mjs (fiche en vue seule, horloge à pas fixe). Global : IMAGES_VIGNETTES. Données seulement.
const IMAGES_VIGNETTES={
${corps}
};
`);
console.log(Object.keys(finales).length + ' vignettes écrites dans ' + SORTIE);
