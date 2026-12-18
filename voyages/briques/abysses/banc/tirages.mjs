// Usage : node banc/tirages.mjs <url> <sortie.txt>
// Signature de l'ordre des appels à Math.random jusqu'au démarrage (appelants successifs, noms de fichier ôtés) :
// deux versions qui produisent la même signature tirent dans le même ordre.
import { chromium, INIT } from './lib.mjs';
const url = process.argv[2];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.addInitScript(INIT);
await page.addInitScript(() => {
  const orig = Math.random; window.__rl = [];
  Math.random = function () { const st = new Error().stack.split('\n'); const nm = (x) => (x || '').trim().replace(/^at /, '').replace(/\s*\(.*$/, '').replace(/^(async |new )/, ''); window.__rl.push([nm(st[2]), nm(st[3]), nm(st[4])].join('<'));  return orig(); };
});
page.on('pageerror', (e) => console.log('PE', e.message));
await page.goto(url);
for (let i = 0; i < 200; i++) { const n = await page.evaluate(() => window.__pending()); if (n > 0) break; await new Promise((r) => setTimeout(r, 100)); }
const rl = await page.evaluate(() => window.__rl);
// run-length
const out = []; for (const x of rl) { if (out.length && out[out.length - 1][0] === x) out[out.length - 1][1]++; else out.push([x, 1]); }
import('node:fs').then((fs)=>fs.writeFileSync(process.argv[3], rl.length+'\n'+out.map((x)=>x[1]+' '+x[0]).join('\n')+'\n'));
await b.close();
