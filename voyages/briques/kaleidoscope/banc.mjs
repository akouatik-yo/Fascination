// Banc de captures de la coquille (ou du module assemblé) dans Chromium sans tête.
// Usage : node banc.mjs <dossier de captures> [--autonome]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ICI = dirname(fileURLToPath(import.meta.url));
const sortie = resolve(process.argv[2] || join(ICI, 'captures'));
mkdirSync(sortie, { recursive: true });
const page0 = pathToFileURL(join(ICI, process.argv.includes('--autonome') ? 'kaleidoscope-autonome.html' : 'index.html')).href + '?nue';

const nav = await chromium.launch();
let fautes = 0;
for (const [nom, w, h] of [['portrait', 390, 844], ['paysage', 1200, 750]]) {
  const page = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const erreurs = [], reseau = [];
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('request', (r) => { if (/^https?:/.test(r.url())) reseau.push(r.url()); });
  await page.goto(page0);
  await page.waitForFunction(() => window.__kc);
  const avancer = (n) => page.evaluate((k) => { for (let i = 0; i < k; i++) window.__kc.pas(1 / 30); }, n);
  const voir = async (etape) => { await page.waitForTimeout(900); await page.screenshot({ path: join(sortie, `${nom}-${etape}.png`) }); };
  // l'interface s'efface après quelques secondes : un mouvement de souris la rappelle avant chaque clic
  const toucher = async (nom, exact) => { await page.mouse.move(w / 2 + Math.random() * 20, h / 2); await page.getByRole('button', { name: nom, exact }).click(); };
  await avancer(150); await voir('1-tube');
  await toucher('Miroirs'); await voir('2-miroirs');
  await toucher('Trois miroirs 60·60·60');
  await toucher('Fermer'); await voir('3-ruche');
  await toucher('Verrerie'); await voir('4-verrerie');
  await toucher('Fermer');
  await toucher('Ouvrir'); await voir('5-ouvert');
  await toucher('Refermer');
  await toucher('Nef', true); await avancer(300); await voir('6-nef');
  await toucher('Revenir au tube'); await avancer(300);
  // deux touches rapides : plein écran
  await page.mouse.click(w / 2, h / 2); await page.mouse.click(w / 2, h / 2); await voir('7-plein');
  // glisser autour du centre : le tube tourne
  const a0 = await page.evaluate(() => window.__kc.etat.angle);
  await page.mouse.move(w / 2 + 120, h / 2); await page.mouse.down(); await page.mouse.move(w / 2 + 85, h / 2 + 85, { steps: 5 }); await page.mouse.up();
  const bilan = await page.evaluate(() => ({ etat: window.__kc.etat, erreurs: window.__kc.erreurs, son: window.__kc.son.pret }));
  console.log(nom, { tourne: +(bilan.etat.angle - a0).toFixed(2), espace: bilan.etat.espace, recul: bilan.etat.recul, plein: bilan.etat.plein, son: bilan.son, erreurs: [...erreurs, ...bilan.erreurs], reseau: reseau.length });
  fautes += erreurs.length + bilan.erreurs.length + reseau.length;
  await page.close();
}
await nav.close();
process.exit(fautes ? 1 : 0);
