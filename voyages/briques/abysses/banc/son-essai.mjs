// Banc du son : rend l'hydrophone hors ligne sur un scénario et affiche les mesures (crête, écrêtage, sonie, bandes).
// Usage : node banc/son-essai.mjs [nouveau|ancien] [scenario] [index.html à ouvrir]
// Le son n'est jamais écouté : tout se juge sur ces mesures.
import { readFileSync } from 'node:fs';
import { chromium, MODULE, HERE } from './lib.mjs';
const [, , version = 'nouveau', nom = 'traversee', urlArg] = process.argv;
const ANCIEN = process.env.SON_ANCIEN;   // .../avant-copie/voyages/briques/abysses/index.html : l'application d'avant P1 (git archive du commit avant P1)
if (!ANCIEN && process.argv[2] !== 'courant') throw new Error('définir SON_ANCIEN (chemin de l\'index.html d\'avant P1) ou lancer avec « courant »');
// « nouveau » : le son courant (abysses-son.js et ../son/sortie.js du dépôt) greffé sur l'application d'avant P1 (l'application des
// autres agents bouge pendant ce temps) ; « courant » : l'application courante telle quelle.
import { cpSync } from 'node:fs';
const ESSAI = ANCIEN && ANCIEN.replace('avant-copie', 'essai');
if (version === 'nouveau') {
  cpSync(ANCIEN.replace(/\/abysses\/index.html$/, ''), ESSAI.replace(/\/abysses\/index.html$/, ''), { recursive: true });
  cpSync(MODULE + 'abysses-son.js', ESSAI.replace('index.html', 'abysses-son.js'));
  cpSync(MODULE + '../son/sortie.js', ESSAI.replace(/\/abysses\/index.html$/, '/son/sortie.js'));
  cpSync(MODULE + '../son/nappe.js', ESSAI.replace(/\/abysses\/index.html$/, '/son/nappe.js'));
}
const url = urlArg || 'file://' + (version === 'ancien' ? ANCIEN : version === 'nouveau' ? ESSAI : MODULE + 'index.html');
const SC = {
  // une traversée type : descente de 500 à 3 000 m, vitesse qui varie, un groupe de cachalots, des phares qui s'éteignent
  traversee: { dur: 70, site: 0, pod: true, depth: [[0, 520], [70, 3000]], speed: [[0, .1], [20, .5], [40, .2], [70, .6]], turn: [[0, 0], [35, .6], [60, -.4]], lamp: [[0, 1], [40, 1], [41, .06], [60, .06], [61, 1]], events: [[2, 'surface'], [9, 'descente'], [26, 'cachalot', -.3], [38, 'alarme', .4], [41, 'phares-eteints'], [48, 'etincelles', .2], [61, 'phares-allumes'], [64, 'sonar', 0]] },
  lieux: { dur: 100, site: 4, depth: [[0, 900], [100, 5000]], speed: [[0, .2], [100, .4]], events: [[2, 'saumure'], [28, 'chute-baleine'], [54, 'eponges'], [80, 'fosse']] },
  songe: { dur: 60, site: 8, depth: [[0, 5800]], speed: [[0, .15]], events: [[3, 'pic'], [20, 'etincelles', -.5], [30, 'plancton'], [40, 'arrivee']] },
  // le pire cas : tout en même temps, vitesse maximale, volume maximal
  pire: { dur: 30, site: 0, pod: true, volume: 1, depth: [[0, 2000]], speed: [[0, 1.2]], turn: [[0, 1]], lamp: [[0, .05]], sparkRate: 1, events: [[1, 'surface'], [1, 'descente'], [1.2, 'saumure'], [1.4, 'chute-baleine'], [1.6, 'eponges'], [1.8, 'fosse'], [2, 'cachalot', .5], [2, 'alarme', -.5], [2.2, 'sonar'], [2.4, 'phares-eteints'], [2.6, 'etincelles'], [2.8, 'pic'], [3, 'etincelles', .7], [3.2, 'etincelles', -.7]] },
  // chaque évènement seul, espacés de 18 s : crête, sonie courte et écart au lit d'eau
  evenements: { dur: 330, site: 0, pod: true, mesureEvenements: true, depth: [[0, 800], [330, 4500]], speed: [[0, .15]], events: ['surface', 'descente', 'cachalot', 'alarme', 'sonar', 'phares-eteints', 'phares-allumes', 'etincelles', 'plancton', 'pic', 'arrivee', 'bulles', 'craquement', 'saumure', 'chute-baleine', 'eponges', 'fosse'].map((n, i) => [8 + i * 18, n, 0]) },
  eteint: { dur: 50, site: 0, depth: [[0, 800]], speed: [[0, .15]], lamp: [[0, 1], [40, 1], [40.5, 1], [41, .06]], events: [[41, 'phares-eteints']] },
  allume: { dur: 50, site: 0, depth: [[0, 800]], speed: [[0, .15]], events: [[41, 'phares-eteints']] },
  calme: { dur: 40, site: 1, depth: [[0, 556]], speed: [[0, 0]], events: [] },
};
const b = await chromium.launch();
const page = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })).newPage();
const log = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver')) log.push(m.type() + ': ' + m.text().slice(0, 200)); });
page.on('pageerror', (e) => log.push('pageerror: ' + e.message));
await page.goto(url);
await page.waitForFunction(() => typeof broken !== 'undefined' && document.getElementById('c').width > 64, null, { timeout: 60000 });
await page.addScriptTag({ path: HERE + '../../son/sortie.js' });
await page.addScriptTag({ path: HERE + '../../son/nappe.js' });
await page.addScriptTag({ path: HERE + 'son-essai.js' });
const cfg = { ...SC[nom] };
if (process.env.FENETRE) cfg.fenetre = +process.env.FENETRE;
if (process.env.PLANCHE) cfg.planche = true;
if (process.env.PATCH) cfg.patch = process.env.PATCH;
if (process.env.DETAIL) cfg.detail = process.env.DETAIL.split(',').map(Number);
if (process.env.SANS_EVT) cfg.events = cfg.events.filter((e) => !process.env.SANS_EVT.split(',').includes(e[1]));
if (process.env.SANS) cfg.sans = process.env.SANS.split(',');
if (process.env.SANS_LIT) cfg.sansLit = true;
if (nom === 'evenements') { cfg.dur = 8 + cfg.events.length * 18 + 4; }
const t0 = Date.now();
const r = await page.evaluate((c) => window.__sonEssai(c), cfg);
console.log(version, nom, 'rendu en', ((Date.now() - t0) / 1000).toFixed(1), 's');
if (r.planche) { const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.PLANCHE, Buffer.from(r.planche.split(',')[1], 'base64')); delete r.planche; }
console.log(JSON.stringify(r));
console.log('console :', log.length ? log : 'rien');
await b.close();
