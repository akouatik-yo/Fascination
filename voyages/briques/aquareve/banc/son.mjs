// Usage : node banc/son.mjs   — rend la rivière et les outils hors ligne (banc/son.html) et affiche crête, sonie, écrêtage.
import { chromium, HERE } from './lib.mjs';
const browser = await chromium.launch();
const page = await browser.newPage();
const log = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(m.text()); });
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
await page.goto('file://' + HERE + 'son.html');
const res = [];
for (const o of [{ profil: 'isle' }, { profil: 'wood' }, { profil: 'sky' }, { profil: 'psy' }, { profil: 'isle', outils: true }]) res.push(await page.evaluate((o) => window.__son.rendre(o), o));
for (const r of res) console.log(JSON.stringify(r));
console.log('messages console :', log.length, log.slice(0, 5));
await browser.close();
