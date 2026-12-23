/* Le Cristal · le premier cristal de la cuve, cuit d'avance : images/cuve-depart.png (φ, température, âge).
   À relancer si les réglages de la simulation changent, puis node construire.mjs --images.
   node voyages/briques/cristal/cuve-depart.mjs */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ICI = path.dirname(fileURLToPath(import.meta.url));

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on('pageerror', (e) => console.error(e.message));
await p.goto('file://' + path.join(ICI, 'banc-cuve.html') + '?gel');
const url = await p.evaluate(() => __cr.instance.cuire());
fs.writeFileSync(path.join(ICI, 'images', 'cuve-depart.png'), Buffer.from(url.split(',')[1], 'base64'));
console.log('images/cuve-depart.png : ' + (fs.statSync(path.join(ICI, 'images', 'cuve-depart.png')).size / 1024).toFixed(0) + ' Ko');
await b.close();
