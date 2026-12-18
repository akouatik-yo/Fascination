// Ouverture en temps réel (sans horloge simulée) : messages de console, requêtes, erreur affichée, image dessinée.
// Usage : node banc/reel.mjs [new|auto] [m|t]
import { chromium, URLS, VPS } from './lib.mjs';
const [, , version = 'new', vpn = 'm'] = process.argv;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: VPS[vpn], deviceScaleFactor: 1, hasTouch: vpn === 'm' });
const page = await ctx.newPage();
const log = [], reqs = [];
page.on('console', (m) => { if (!m.text().includes('GL Driver Message')) log.push(m.type() + ': ' + m.text().slice(0, 200)); });
page.on('pageerror', (e) => log.push('erreur de page : ' + e.message));
page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) reqs.push(r.url()); });
const t0 = Date.now();
await page.goto(URLS[version]);
await page.waitForFunction(() => document.getElementById('c').width > 64 && document.getElementById('dock').children.length === 6, null, { timeout: 60000 });
const demarrage = Date.now() - t0;
await new Promise((r) => setTimeout(r, 5000));
const info = await page.evaluate(() => ({ titre: document.title, erreur: document.getElementById('err').textContent, canvas: [document.getElementById('c').width, document.getElementById('c').height], eyebrow: document.getElementById('eyebrow').textContent, site: document.getElementById('siteName').textContent }));
console.log(version, vpn, JSON.stringify({ demarrage_ms: demarrage, ...info }), 'console:', log, 'requêtes réseau:', reqs);
await b.close();
