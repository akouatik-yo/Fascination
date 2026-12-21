// Banc de mesure du refuge : durée médiane d'image, appels de dessin et triangles, pour un lieu, une population, une taille d'écran
// et un niveau de qualité donnés (rendu logiciel : seuls les rapports comptent, comparer à la version de référence dans les mêmes conditions).
// Usage : node banc.mjs [--vp 390x844] [--lieu refuge|desert|foret] [--n 1,4,12] [--qualite equilibree,legere] [--secondes 10] [--page refuge-autonome.html]
// Sortie : une ligne JSON par mesure (stdout) ; ajoute aussi la ligne à banc-mesures.jsonl (ignoré par git si on l'y met).
// Le lieu « refuge » s'ouvre tout seul (Nouk) ; « desert » et « foret » passent par le menu comme un joueur (au plus 24 habitants au départ, le plus grand n demandé).
// La population est tronquée à n après l'entrée (le décor reste celui d'un village plein) : c'est le protocole du comparatif de décembre.
// Playwright est cherché dans node_modules, PLAYWRIGHT_DIR ou /opt/node-tools.
import { appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ICI = dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const [W, H] = arg('vp', '390x844').split('x').map(Number);
const LIEU = arg('lieu', 'refuge');
const NS = arg('n', '1').split(',').map(Number);
const QS = arg('qualite', 'equilibree,legere').split(',');
const SECONDES = +arg('secondes', '10');
const PAGE = join(ICI, arg('page', 'refuge-autonome.html'));

function playwright() {
  const require = createRequire(import.meta.url);
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules', '/opt/node22/lib/node_modules']) {
    try { return base ? createRequire(base.replace(/\/?$/, '/'))('playwright') : require('playwright'); } catch (e) { /* suivant */ }
  }
  throw new Error('playwright introuvable (variable PLAYWRIGHT_DIR = dossier node_modules)');
}
const { chromium } = playwright();

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message));
const t0 = Date.now();
await p.goto('file://' + PAGE + '#essai');
await p.waitForFunction(() => window.refugeTest && window.refugeTest.RF.monde && window.refugeTest.S.moteur, null, { timeout: 180000 });
if (LIEU !== 'refuge') {
  const BTN = Math.max(...NS) >= 24 ? 24 : Math.max(...NS) > 12 ? 18 : 12;   // le plus grand village demandé
  await p.evaluate(([l, n]) => { window.refugeTest.RF.etat.racine.reglages.habitants = n; window.refugeTest.allerA(l); }, [LIEU, BTN]);
  await p.waitForSelector(`[data-n="${BTN}"]`, { timeout: 10000 });
  await p.click(`[data-n="${BTN}"]`);
  await p.waitForFunction((l) => window.refugeTest.RF.monde.village === l, LIEU, { timeout: 180000 });
}
const entreeMs = Date.now() - t0;
await p.waitForTimeout(3000);
// espion de durée d'image (requestAnimationFrame) et des appels de dessin du moteur
await p.evaluate(() => {
  window.__ft = []; let dernier = performance.now();
  (function boucle(t) { window.__ft.push(t - dernier); dernier = t; requestAnimationFrame(boucle); })(dernier);
});
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : null; };
for (const n of [...NS].sort((a, b) => b - a)) {
  await p.evaluate((n) => { const m = window.refugeTest.RF.monde; if (m.creatures.length > n) m.creatures.length = n; }, n);
  for (const qu of QS) {
    await p.evaluate((qu) => window.refugeTest.S.moteur.qualite(qu), qu);
    await p.waitForTimeout(3000);
    await p.evaluate(() => { window.__ft.length = 0; });
    await p.waitForTimeout(SECONDES * 1000);
    const r = await p.evaluate(() => {
      const me = window.refugeTest.S.moteur.mesures ? window.refugeTest.S.moteur.mesures() : {};
      return { ft: window.__ft.filter((x) => x > 0), me, n: window.refugeTest.RF.monde.creatures.length };
    });
    const ligne = { lieu: LIEU, vp: `${W}x${H}`, n: r.n, qualite: qu, imagesMedianeMs: q(r.ft, .5), imagesP90Ms: q(r.ft, .9), images: r.ft.length, appels: r.me.appels, triangles: r.me.triangles, niveau: r.me.niveau, echelle: r.me.echelle, entreeMs, erreurs: erreurs.length };
    console.log(JSON.stringify(ligne));
    try { appendFileSync(join(ICI, 'banc-mesures.jsonl'), JSON.stringify(ligne) + '\n'); } catch (e) { /* lecture seule */ }
  }
}
await b.close();
if (erreurs.length) { console.error('erreurs de page :', erreurs.slice(0, 5).join(' | ')); process.exitCode = 1; }
