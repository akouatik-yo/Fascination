// Fabrique les vignettes de l'accueil et du médaillon à partir du moteur lui-même : chaque scène est ouverte (interface cachée,
// araignées masquées : seule la toile, jamais de gros plan imposé), la vue carrée est recadrée et encodée en WebP (images/vignette-<id>.webp),
// puis construire.mjs les range dans IMAGES_AR.portraits (le médaillon les montre en carré, l'accueil en 4:3 centré).
// Usage : node vignettes.mjs                       toutes les scènes (≈ 8 s chacune en rendu logiciel)
//         node vignettes.mjs --ids epeire,songe    seulement celles-ci
//         node vignettes.mjs --page arachnofolies-autonome.html   (par défaut le fichier autonome, à côté de ce script ; construire d'abord)
// Playwright est cherché dans node_modules, PLAYWRIGHT_DIR ou /opt/node-tools. Pillow (python3) encode en WebP.
import { writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const ICI = dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PAGE = 'file://' + join(ICI, arg('page', 'arachnofolies-autonome.html'));
const TOUTES = ['epeire', 'argiope', 'zygielle', 'uloboride', 'hyptiote', 'linyphie', 'agelene', 'theridion', 'atype', 'argyronete', 'bolas', 'deinopis', 'songe'];
const IDS = arg('ids', '') ? arg('ids', '').split(',') : TOUTES;
const T = +arg('taille', '384');

function playwright() {
  const require = createRequire(import.meta.url);
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules', '/opt/node22/lib/node_modules']) {
    try { return base ? createRequire(base.replace(/\/?$/, '/'))('playwright') : require('playwright'); } catch (e) { /* suivant */ }
  }
  throw new Error('playwright introuvable (variable PLAYWRIGHT_DIR = dossier node_modules)');
}
if (!existsSync(PAGE.replace('file://', ''))) throw new Error('page absente : ' + PAGE + ' (node construire.mjs d\'abord)');
const { chromium } = playwright();
mkdirSync(join(ICI, 'images'), { recursive: true });
const b = await chromium.launch();
for (const id of IDS) {
  // scènes d'E : la règle « 1 cm » est dessinée dans le coin haut gauche : on prend une vue plus haute et on coupe le haut
  const haut = ['hyptiote', 'bolas', 'deinopis'].includes(id) ? 112 : 0;
  const p = await b.newPage({ viewport: { width: T, height: T + haut }, deviceScaleFactor: 1 });
  await p.addInitScript(() => { try { localStorage.setItem('arachnofolies:reglages', JSON.stringify({ rosee: .6, vent: .12, masquer: true, son: false, qualite: 'fin' })); } catch (e) {} });
  await p.addStyleTag({ content: '' }).catch(() => {});
  await p.goto(PAGE); await p.waitForTimeout(1800);
  await p.addStyleTag({ content: '#ar-ui,#ar-voyage,#ar-titre-voyage,#ar-accueil,#ar-cache-feuille,#ar-feuille,#ar-voile{display:none!important}' });
  await p.evaluate((id) => { ARI.fermerAccueil(); ARI.ouvrirScene(id); }, id);
  await p.waitForTimeout(id === 'songe' ? 9000 : 6500);
  const png = join(ICI, 'images', '_vig-' + id + '.png');
  await p.screenshot({ path: png, clip: { x: 0, y: haut, width: T, height: T } }); await p.close();
  const r = spawnSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\nim.save(sys.argv[2],"WEBP",quality=88,method=6)', png, join(ICI, 'images', 'vignette-' + id + '.webp')], { encoding: 'utf8' });
  try { unlinkSync(png); } catch (e) { /* rien */ }
  if (r.status !== 0) throw new Error(r.stderr);
  console.log('vignette', id);
}
await b.close();
