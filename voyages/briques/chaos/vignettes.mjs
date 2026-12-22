/* Le Tisserand du chaos · cuit les vignettes des douze compositions du carnet (images/carnet-*.webp), calculées par le
   module lui-même. node voyages/briques/chaos/vignettes.mjs [id…]   (après construire.mjs ; une poignée de minutes) */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname);
fs.mkdirSync(path.join(ICI, 'images'), { recursive: true });
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 400, height: 300 } });
const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
await p.goto('file://' + path.join(ICI, 'index.html'));
await p.waitForFunction(() => window.__ch, null, { timeout: 90000 });
const voulues = process.argv.slice(2);
for (const id of await p.evaluate(() => CH.compositions.map((c) => c.id))) {
  if (voulues.length && !voulues.includes(id)) continue;
  const t = Date.now();
  const data = await p.evaluate(async (id) => {
    const c = window.__ch; c.geler(true); c.carnet.composer(id); c.E.fermerFeuille();
    const i = c.instance;
    /* le temps de vivre : quelques secondes de calcul, sans dessiner entre deux */
    if (id === 'soie') { i.restaurer({ temps: 26 }); }
    else if (i._ && i._.avancer) i._.avancer(6);
    if (i._ && i._.mur) i._.mur(60);
    if (i._ && i._.clair) i._.clair();
    const R = i._ && i._.regard;
    if (R) { R.taille(400, 300); R.poser(Object.assign(R.lire(), { zoom: id === 'soie' ? 0.62 : 0.72 })); }
    if (c.id === 'couplage') i.avancer(150);
    if (c.id === 'traversees') i.avancer(200);
    for (let k = 0; k < 4; k++) { c.dessiner(0.05); await new Promise((r) => requestAnimationFrame(r)); }
    const ph = await i.photo(400), v = document.createElement('canvas'); v.width = 240; v.height = 180;
    /* la feuille à plat des traversées et le bas du couplage comptent : cadrage sur le sujet */
    const s = Math.max(v.width / ph.width, v.height / ph.height) ;
    v.getContext('2d').drawImage(ph, (v.width - ph.width * s) / 2, (v.height - ph.height * s) / 2, ph.width * s, ph.height * s);
    c.geler(false);
    return v.toDataURL('image/webp', 0.8);
  }, id);
  fs.writeFileSync(path.join(ICI, 'images', 'carnet-' + id + '.webp'), Buffer.from(data.split(',')[1], 'base64'));
  console.log(id, (Date.now() - t) + ' ms');
}
if (erreurs.length) console.log(erreurs.slice(0, 5).join('\n'));
await b.close(); process.exit(erreurs.length ? 1 : 0);
