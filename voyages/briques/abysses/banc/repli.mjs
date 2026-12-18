// Repli sans WebGL : contexte WebGL refusé (option du navigateur), puis nuanceur qui ne compile pas.
// Usage : node banc/repli.mjs
import { chromium, URLS, MODULE } from './lib.mjs';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
const essais = [];
const b0 = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
for (const k of ['new', 'auto']) essais.push([b0, k, URLS[k]]);
// copie « cassée » : le nuanceur de composition ne compile plus
const tmp = mkdtempSync(tmpdir() + '/abysses-casse-');
for (const f of readdirSync(MODULE)) if (/^(index\.html|abysses.*\.(js|css))$/.test(f)) cpSync(MODULE + f, tmp + '/' + f);
writeFileSync(tmp + '/abysses-gl.js', readFileSync(tmp + '/abysses-gl.js', 'utf8').replace('const FS_C=FSH+`', 'const FS_C=FSH+`\nthis is not glsl;\n'));
const b1 = await chromium.launch();
essais.push([b1, 'nuanceur-casse', 'file://' + tmp + '/index.html']);
for (const [b, nom, url] of essais) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const log = [];
  page.on('console', (m) => { if (!m.text().includes('GL Driver')) log.push(m.type() + ': ' + m.text().split('\n')[0].slice(0, 160)); });
  page.on('pageerror', (e) => log.push('erreur de page : ' + e.message));
  await page.goto(url, { waitUntil: 'commit' }); // window.stop() : l'événement load n'a pas lieu dans ce cas
  await new Promise((r) => setTimeout(r, 2500));
  const ok = await page.evaluate(() => !!document.getElementById('surface') && Object.values(pictures).every((i) => i.naturalWidth > 0));
  console.log(nom, ok ? 'repli 2D affiché, décors décodés' : 'ÉCHEC', log);
  await ctx.close();
}
await b0.close(); await b1.close();
