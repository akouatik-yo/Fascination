/* Essai au navigateur : on tourne la manivelle pour de vrai, puis des vues à chaque temps. node banc.mjs dossier [l h] */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/opt/node-tools/node_modules/x.js')('playwright');
const ici = dirname(fileURLToPath(import.meta.url)), out = process.argv[2] || '.', L = +process.argv[3] || 1333, H = +process.argv[4] || 657;
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const p = await nav.newPage({ viewport: { width: L, height: H } }); const err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && err.push(m.text()));
await p.goto('file://' + join(ici, process.env.PAGE || 'index.html')); await p.waitForFunction(() => window.J && window.J.images > 0, null, { timeout: 90000 });
if (process.env.PIECE) await p.evaluate(async () => { JX.fermer(); localStorage.clear(); window.J = await JX.ouvrir('timide', document.getElementById('scene'), { pose: { pos: [6.35, .52, 4.75], cap: 140 }, vue: { pos: [4.85, 1.22, 2.95], az: 140, el: -4, champ: 44 }, meuble: false }); });
const vue = async (n) => { await p.evaluate(() => { const J = window.J; J.rendu.render(J.scene, J.cam); }); await p.screenshot({ path: join(out, `ti-${L}-${n}.png`) }); };
/* le geste */
const c = await p.evaluate(() => window.J.projeter(.082, -.048, .146, window.J.objet.children.find((o) => o.isGroup)));
await p.mouse.move(c.x + 50, c.y); await p.mouse.down(); for (let i = 1; i <= 30; i++) { await p.mouse.move(c.x + 50 * Math.cos(i * .3), c.y + 50 * Math.sin(i * .3)); await p.waitForTimeout(40); } await p.mouse.up();
const doigt = await p.evaluate(() => ({ notes: window.J.monde.note, courage: +window.J.monde.courage.toFixed(2) }));
const jusque = (etat, apres, v = .3) => p.evaluate(([etat, apres, v]) => { const J = window.J, M = J.monde; let t = 0; while (M.etat !== etat && t < 90) { M.tourner(v / 30); J.def.pas(1 / 30, J); t += 1 / 30; } for (let i = 0; i < apres * 30; i++) J.def.pas(1 / 30, J); J.def.pas(1 / 30, J); return M.etat; }, [etat, apres, v]);
await vue('0-ferme');
await jusque('yeux', 1, .3); await vue('1-yeux');
await jusque('nez', .9); await vue('2-nez');
await jusque('tete', .8); await vue('3-tete'); await p.evaluate(() => { const J = window.J, M = J.monde; for (let i = 0; i < 300 && !(M.te % 6.4 > 5.3 && M.te % 6.4 < 5.7); i++) J.def.pas(1 / 30, J); }); await vue('3b-cache');
await jusque('bond', .45); await vue('4-bond');
await jusque('fier', 2.8, 0); await vue('5-coucou');
await jusque('recule', 1, 0); await vue('6-recule');
await p.evaluate(() => { const J = window.J; J.monde.courage = .8; J.monde.etat = 'tete'; for (let i = 0; i < 30; i++) J.def.pas(1 / 30, J); J.monde.toc(true); for (let i = 0; i < 8; i++) J.def.pas(1 / 30, J); }); await vue('7-claque');
const b = await p.evaluate(() => { const J = window.J; J.garder(); J.rendu.render(J.scene, J.cam); return { memoire: J.lire(), appels: J.rendu.info.render.calls, triangles: J.rendu.info.render.triangles }; });
await p.evaluate(async () => { JX.fermer(); localStorage.setItem('jx.timide', '{"bonds":6}'); window.J = await JX.ouvrir('timide', document.getElementById('scene'), { pose: { pos: [0, .8, 0], cap: 0 }, vue: JX.vueUsage({ pos: [0, .8, 0], cap: 15 }, JX.jeux.timide.objet) }); const J = window.J; for (let i = 0; i < 40; i++) J.def.pas(1 / 30, J); }); await vue('8-attend');
console.log(L + '×' + H, 'au doigt :', JSON.stringify(doigt), JSON.stringify(b), err.slice(0, 4).join('\n') || 'sans erreur');
await nav.close();
