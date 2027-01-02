/* Essai au navigateur : glisser, toucher, et des vues à chaque temps. node banc.mjs dossier [largeur hauteur] */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('/opt/node-tools/node_modules/x.js')('playwright');
const ici = dirname(fileURLToPath(import.meta.url)), out = process.argv[2] || '.', L = +process.argv[3] || 1333, H = +process.argv[4] || 657;
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const p = await nav.newPage({ viewport: { width: L, height: H } }); const err = [];
p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && err.push(m.text()));
await p.goto('file://' + join(ici, process.env.PAGE || 'index.html'));
if (process.env.PIECE) { await p.waitForFunction(() => window.J && window.J.images > 0, null, { timeout: 90000 }); await p.evaluate(async () => { JX.fermer(); localStorage.clear(); window.J = await JX.ouvrir('pince', document.getElementById('scene'), { pose: { pos: [-.45, 1.35, -6.05], cap: 0 }, vue: { pos: [-.45, 1.52, -3.95], az: 0, el: -4, champ: 39 }, meuble: false }); }); } await p.waitForFunction(() => window.J && window.J.images > 1, null, { timeout: 90000 });
const vue = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: join(out, `pi-${L}-${n}.png`) }); };
await vue('1-repos');
await p.mouse.move(L / 2, H / 2); await p.mouse.down(); await p.mouse.move(L / 2 + L * .09, H / 2 + H * .05, { steps: 5 }); await p.mouse.up();
const avance = (s, jusque) => p.evaluate(([s, jusque]) => { const J = window.J, M = J.monde; for (let i = 0; i < s * 30; i++) { J.def.pas(1 / 30, J); if (jusque && M.pince.etat === jusque) break; } J.def.dessiner(J); J.rendu.render(J.scene, J.cam); return M.pince.etat; }, [s, jusque]);
await avance(3);
await p.evaluate(() => { const M = window.J.monde, P = [...M.P].sort((a, b) => b.c[0] - a.c[0])[3]; M.viser(P.c[0], P.c[2]); }); await avance(4); await vue('2-vise');
await p.mouse.click(L / 2, H / 2); const e = await p.evaluate(() => window.J.monde.pince.etat);
await avance(12, 'monte'); await avance(.6); await vue('3-monte');
await avance(12, 'lache'); await avance(1.9);
for (const [n, sec] of [['4a-ebroue', .9], ['4b-regarde', .9], ['4c-caractere', 1.2]]) { await avance(sec); await vue(n); }
await avance(16); await vue('5-apres');
const bilan = await p.evaluate(() => { const J = window.J; let tris = 0; J.rendu.info.autoReset = true; J.rendu.render(J.scene, J.cam); return { gagnes: J.gagnes, etat: J.monde.pince.etat, appels: J.rendu.info.render.calls, triangles: J.rendu.info.render.triangles }; });
console.log(L + '×' + H, 'au toucher :', e, JSON.stringify(bilan), err.slice(0, 5).join('\n') || 'sans erreur');
await nav.close();
