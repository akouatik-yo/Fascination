/* Voyages · banc de durée commun (navigateur piloté) — fuites de mémoire et de ressources GL d'une page qui tourne longtemps.
   Relève toutes les STEP secondes : tas JavaScript (après ramasse-miettes), nombre d'éléments du DOM, textures / tampons / cibles / programmes WebGL vivants
   (créés moins supprimés), téléversements de textures par seconde. Verdict : une grandeur qui croît de plus de 10 % (ou un tampon/texture qui ne cesse de monter)
   après la phase de chauffe est signalée « suspect ».
   Usage : node banc-duree.mjs <page.html|url> [--carte N] [--secs 100] [--pas 10] [--chauffe 8] [--taille 390x844] [--clic "#selecteur"] [--sortie bilan.json]
     --carte N : clique la N-ième « .carte » de l'accueil (modules à cartes) ; --clic : clique un sélecteur quelconque.
   Playwright : cherche `playwright` près du script, dans le dossier courant puis dans /opt/node-tools. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const cible = a.find((x, i) => !x.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--') && !['--sans'].includes(a[i - 1])));
if (!cible) { console.error('usage : node banc-duree.mjs <page.html|url> [--carte N] [--secs 100] [--pas 10] [--chauffe 8] [--taille 390x844] [--clic sel] [--sortie f.json]'); process.exit(2); }
let chromium;
for (const base of [import.meta.url, 'file://' + process.cwd() + '/', 'file:///opt/node-tools/']) { try { ({ chromium } = createRequire(base)('playwright')); break; } catch (e) { /* suivant */ } }
if (!chromium) { console.error('playwright introuvable'); process.exit(2); }
const SECS = +val('--secs', 100), PAS = +val('--pas', 10), CHAUFFE = +val('--chauffe', 8), [W, H] = val('--taille', '390x844').split('x').map(Number);
const url = /^(https?|file):/.test(cible) ? cible : 'file://' + path.resolve(cible);
const INIT = () => {
  const C = { tex: 0, buf: 0, fbo: 0, rb: 0, prog: 0, dtex: 0, dbuf: 0, dfbo: 0, drb: 0, dprog: 0, upl: 0 }; window.__gl = C;
  for (const P of [window.WebGLRenderingContext && WebGLRenderingContext.prototype, window.WebGL2RenderingContext && WebGL2RenderingContext.prototype]) {
    if (!P) continue; const wrap = (n, k) => { const o = P[n]; if (!o) return; P[n] = function () { C[k]++; return o.apply(this, arguments); }; };
    wrap('createTexture', 'tex'); wrap('createBuffer', 'buf'); wrap('createFramebuffer', 'fbo'); wrap('createRenderbuffer', 'rb'); wrap('createProgram', 'prog');
    wrap('deleteTexture', 'dtex'); wrap('deleteBuffer', 'dbuf'); wrap('deleteFramebuffer', 'dfbo'); wrap('deleteRenderbuffer', 'drb'); wrap('deleteProgram', 'dprog'); wrap('texImage2D', 'upl'); wrap('texSubImage2D', 'upl');
  }
};
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const ctx = await br.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const p = await ctx.newPage(); await p.addInitScript(INIT);
const erreurs = []; p.on('pageerror', (e) => erreurs.push(e.message));
await p.goto(url, { timeout: 60000 });
if (val('--carte') !== undefined) { await p.waitForTimeout(2500); try { await p.locator('.carte').nth(+val('--carte')).click({ timeout: 5000 }); } catch (e) { console.error('carte introuvable'); } }
if (val('--clic')) { await p.waitForTimeout(1500); try { await p.locator(val('--clic')).first().click({ timeout: 5000 }); } catch (e) { console.error('clic impossible : ' + val('--clic')); } }
await p.waitForTimeout(CHAUFFE * 1000);
const lignes = [];
for (let t = 0; t <= SECS; t += PAS) {
  const r = await p.evaluate(() => { try { gc(); } catch (e) { /* */ } const g = window.__gl; return { heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576 * 10) / 10 : NaN, dom: document.getElementsByTagName('*').length, tex: g.tex - g.dtex, buf: g.buf - g.dbuf, fbo: g.fbo - g.dfbo, prog: g.prog - g.dprog, upl: g.upl }; });
  r.t = t; lignes.push(r); await p.waitForTimeout(PAS * 1000);
}
await br.close();
const d = lignes[1] || lignes[0], f = lignes[lignes.length - 1], suspects = [];
const croit = (k, seuil) => { if (!(d[k] >= 0)) return; if (f[k] > d[k] * (1 + seuil) && f[k] - d[k] >= 2) suspects.push(k + ' ' + d[k] + ' → ' + f[k]); };
croit('heap', 0.10); croit('dom', 0.10); croit('tex', 0.0); croit('buf', 0.0); croit('fbo', 0.0); croit('prog', 0.0);
console.log(path.basename(cible).padEnd(28), 'tas', d.heap, '→', f.heap, 'Mo | DOM', d.dom, '→', f.dom, '| tex', d.tex, '→', f.tex, 'buf', d.buf, '→', f.buf, 'fbo', d.fbo, '→', f.fbo, '| téléversements/s', Math.round((f.upl - d.upl) / Math.max(1, SECS - PAS)));
console.log(suspects.length ? 'SUSPECT : ' + suspects.join(' ; ') : 'stable', erreurs.length ? '| ' + erreurs.length + ' erreur(s) : ' + erreurs[0] : '');
if (val('--sortie')) fs.writeFileSync(val('--sortie'), JSON.stringify({ page: url, lignes, suspects, erreurs }, null, 1));
process.exit(suspects.length || erreurs.length ? 1 : 0);
