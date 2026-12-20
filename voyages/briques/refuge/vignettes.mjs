// Fabrique les vignettes de l'accueil à partir du moteur lui-même (comme celles d'Arachnofolies) : chaque lieu est ouvert
// dans la page autonome, l'interface est cachée, la caméra prend un plan choisi (le désert et ses habitants sur le sable,
// une famille dans son terrier de la forêt, Nouk et Lumi dans le nid du refuge), puis l'image est recadrée au format des
// cartes (≈ 2:1) et encodée en WebP : images/rf-vignette-<lieu>.webp. « node construire.mjs --images » les range ensuite
// dans rf-images.js, où l'accueil les lit (repli : les illustrations dessinées si une vignette manque).
// Usage : node vignettes.mjs                      les trois lieux (≈ 20 s chacun en rendu logiciel)
//         node vignettes.mjs --lieux foret         seulement celui-ci
//         node vignettes.mjs --page refuge-autonome.html   (par défaut le fichier autonome, à côté de ce script ; construire d'abord)
// Playwright est cherché dans node_modules, PLAYWRIGHT_DIR ou /opt/node-tools. Pillow (python3) encode en WebP.
import { existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const ICI = dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PAGE = join(ICI, arg('page', 'refuge-autonome.html'));
const LIEUX = arg('lieux', 'desert,foret,refuge').split(',');
const L = 712, H = 366;   // deux fois la carte de l'accueil (≈ 356 × 183 à 390 px de large)

function playwright() {
  const require = createRequire(import.meta.url);
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules', '/opt/node22/lib/node_modules']) {
    try { return base ? createRequire(base.replace(/\/?$/, '/'))('playwright') : require('playwright'); } catch (e) { /* suivant */ }
  }
  throw new Error('playwright introuvable (variable PLAYWRIGHT_DIR = dossier node_modules)');
}
if (!existsSync(PAGE)) throw new Error('page absente : ' + PAGE + ' (node construire.mjs d\'abord)');

// Recettes : ce que fait la page une fois le lieu ouvert (dans la page, avec refugeTest exposé par #essai).
const RECETTES = {
  // le désert : une créature au soleil sur le sable, ses voisins autour, la falaise de grès derrière
  desert: { habitants: 30, attente: 9000, plan: () => {
    const S = window.refugeTest.S, cs = RF.monde.creatures;
    const c = cs.slice().sort((a, b) => b.z - a.z)[Math.min(2, cs.length - 1)];
    RF.ui.changerVue('suivre', { cible: c.id }); setTimeout(() => S.moteur.zoomer(1.25), 1200);
  } },
  // la forêt : la bauge pleine de fruits au pied du vieux chêne, la litière des sentiers, le ruisseau, les entrées des terriers
  foret: { habitants: 30, attente: 9000, plan: () => {
    const S = window.refugeTest.S;
    try { S.decor && S.decor.bauge && S.decor.bauge.remplir(0.9); } catch (e) { /* rien */ }
    RF.ui.changerVue('bauge'); setTimeout(() => S.moteur.zoomer(1.05), 1200);
  } },
  // le refuge : Nouk et Lumi dans le nid
  refuge: { habitants: undefined, attente: 7000, plan: () => {} },
};

const { chromium } = playwright();
mkdirSync(join(ICI, 'images'), { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
for (const lieu of LIEUX) {
  const R = RECETTES[lieu]; if (!R) { console.log('lieu inconnu : ' + lieu); continue; }
  const p = await b.newPage({ viewport: { width: L, height: H }, deviceScaleFactor: 1 });
  await p.route(/^https?:/, (r) => r.abort());
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) { /* rien */ } });
  await p.goto('file://' + PAGE + '#essai'); await p.waitForTimeout(3000);
  await p.evaluate(([lieu, n]) => { RF.ui.entrer(lieu, n); }, [lieu, R.habitants]);
  await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '.ui,#rf-haut,#rf-bas,#rf-regarde,#rf-suivi,nav,header{display:none!important}' });
  await p.evaluate(`(${R.plan.toString()})()`);
  await p.waitForTimeout(R.attente);
  const png = join(ICI, 'images', '_vignette.png'), sortie = join(ICI, 'images', `rf-vignette-${lieu}.webp`);
  await p.screenshot({ path: png });
  await p.close();
  const r = spawnSync('python3', ['-I', '-c', `from PIL import Image\nim = Image.open(${JSON.stringify(png)}).convert('RGB')\nim.save(${JSON.stringify(sortie)}, 'WEBP', quality=80, method=6)`], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('encodage : ' + r.stderr);
  unlinkSync(png);
  console.log('écrit ' + sortie);
}
await b.close();
