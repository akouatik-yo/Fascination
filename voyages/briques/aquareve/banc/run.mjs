// Usage : node banc/run.mjs <ref|new|auto> <m|t> <dossier-de-sortie> [pages|motifs|libre|defis|panneaux|long|tout] [tranche/total]
// m = 390×844, t = 1280×800. Une page neuve par cas, horloge, minuteries et tirages simulés : deux exécutions du même code donnent les mêmes pixels.
// Instants du peintre (images à 10 i/s simulées) : t1 = 6 s, t2 = 20 s ; « long » : 60 s sur 4 pages (1280 seulement).
import { chromium, ouvrir, VPS, URLS, capturer } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [, , version, vpn, sortie, filtre = 'tout', shard = '0/1'] = process.argv;
const URL = URLS[version], vp = VPS[vpn];
const DT = 100;
// Les pages sont lues dans la page elle-même (liste `pages` d'aq-accueil.js) : le banc suit les pages ajoutées ou fondues.
// (Le fichier de référence d'origine avait : printemps isle wood heron sky unplanned river rain ; études blue leaves finger s0–s3 ;
// Prisme p0–p2 fx0–fx2 fxFree fxIris.)
let PRINTEMPS = [], ETUDES = [], PRISME = [], MOTIFS = [];
{
  const b0 = await chromium.launch(); const { ctx } = await ouvrir(b0, URL, vp).then(async (o) => { [PRINTEMPS, ETUDES, PRISME, MOTIFS = []] = await o.page.evaluate(() => pages.map((t) => t.map((x) => x[0]))); return o; });
  await ctx.close(); await b0.close();
}
const ONGLET = (id) => (PRINTEMPS.includes(id) ? 0 : ETUDES.includes(id) ? 1 : MOTIFS.includes(id) ? 3 : 2);

const ev = (page, f, a) => page.evaluate(f, a);
const tick = (page, n, dt = DT) => page.evaluate(([n, dt]) => window.__tick(n, dt), [n, dt]);
const lancer = (page, id) => ev(page, ([t, id]) => { document.querySelectorAll('#tabs button')[t].click(); document.querySelector('#list [data-scene=' + id + ']').click(); const c = document.getElementById('confirmPage'); if (c.open) document.getElementById('yesPage').click(); }, [ONGLET(id), id]);
const clic = (page, sel) => ev(page, (s) => document.querySelector(s).click(), sel);
const trait = async (page, pts, id = 1) => {
  await ev(page, ([p, id]) => window.__ptr('#sheet', 'pointerdown', p[0][0], p[0][1], { id }), [pts, id]);
  for (const p of pts.slice(1)) { await tick(page, 1, 33); await ev(page, ([p, id]) => window.__ptr('#sheet', 'pointermove', p[0], p[1], { id }), [p, id]); }
  await tick(page, 1, 33);
  const q = pts[pts.length - 1];
  await ev(page, ([q, id]) => window.__ptr('#sheet', 'pointerup', q[0], q[1], { id }), [q, id]);
};

const cases = [];
const W = vp.width, H = vp.height;
for (const id of [...PRINTEMPS, ...ETUDES, ...PRISME, ...MOTIFS]) {
  cases.push({ k: MOTIFS.includes(id) ? 'motifs' : 'pages', name: 'page-' + id, run: async (page, cap) => { await lancer(page, id); await tick(page, 60); await cap('6s'); await tick(page, 140); await cap('20s'); } });
}
if (vpn === 't') for (const id of ['isle', 'blue', 'fx0', 'heron']) {
  cases.push({ k: 'long', name: 'long-' + id, run: async (page, cap) => { await lancer(page, id); await tick(page, 600); await cap('60s'); } });
}
cases.push({ k: 'libre', name: 'libre-traits', run: async (page, cap) => {
  await tick(page, 10); await cap('couverture'); await clic(page, '#c-open-blank'); await tick(page, 20); await cap('feuille');
  await trait(page, [[W * 0.2, H * 0.3], [W * 0.35, H * 0.34], [W * 0.5, H * 0.3], [W * 0.65, H * 0.36], [W * 0.8, H * 0.32]]);
  await tick(page, 30); await cap('trait1');
  await clic(page, '#pans [data-p="4"]'); await tick(page, 3);
  await trait(page, [[W * 0.25, H * 0.5], [W * 0.4, H * 0.48], [W * 0.55, H * 0.55], [W * 0.7, H * 0.5]]);
  await tick(page, 60); await cap('trait2');
  await clic(page, '[data-tool=pipette]'); await trait(page, [[W * 0.5, H * 0.4], [W * 0.5, H * 0.4]]); await tick(page, 40); await cap('pipette');
  await tick(page, 100); await cap('seche');
} });
cases.push({ k: 'defis', name: 'defis', run: async (page, cap) => {
  await tick(page, 10); await clic(page, '.helpLink'); await tick(page, 2); await cap('guide0');
  for (let i = 1; i < 6; i++) { await ev(page, (i) => document.querySelectorAll('#chapters button')[i].click(), i); await tick(page, 1); await cap('guide' + i); }
  for (let j = 0; j < 3; j++) {
    if (j) { await clic(page, '.helpLink'); await tick(page, 1); await ev(page, () => document.querySelectorAll('#chapters button')[5].click()); }
    await ev(page, (j) => document.querySelectorAll('[data-try]')[j].click(), j); await tick(page, 20); await cap('defi' + j + '-1');
    await trait(page, [[W * 0.3, H * 0.4], [W * 0.5, H * 0.45], [W * 0.7, H * 0.4]]); await tick(page, 20);
    await clic(page, '#nextStep'); await tick(page, 5); await cap('defi' + j + '-2');
    await clic(page, '#nextStep'); await tick(page, 5); await cap('defi' + j + '-3');
    await clic(page, '#nextStep'); await tick(page, 5); await cap('defi' + j + '-fin');
  }
} });
cases.push({ k: 'panneaux', name: 'panneaux', run: async (page, cap) => {
  await tick(page, 10); for (let i = 0; i < 3; i++) { await ev(page, (i) => document.querySelectorAll('#tabs button')[i].click(), i); await tick(page, 1); await cap('onglet' + i); }
  await clic(page, '#c-open-blank'); await tick(page, 20); await cap('feuille');
  for (const k of ['toolPage', 'mixPage', 'tunePage']) { await clic(page, '[data-open=' + k + ']'); await tick(page, 2); await cap('tiroir-' + k); }
  await clic(page, '[data-open=tunePage]'); await tick(page, 1);
  await clic(page, '#btn-atelier'); await tick(page, 2); await cap('atelier');
  for (let i = 1; i < 3; i++) { await ev(page, (i) => document.querySelectorAll("#settings button")[i].click(), i); await tick(page, 1); await cap('atelier-' + i); }
  await clic(page, '#act-notes'); await tick(page, 14); await cap('notes'); await clic(page, '#notes-ok'); await tick(page, 2);
  await clic(page, '#btn-atelier'); await clic(page, '#act-chutes'); await tick(page, 30); await cap('chutes'); await clic(page, '#chutes-close'); await tick(page, 2);
  await clic(page, '#slope'); await tick(page, 2); await cap('pente');
  await clic(page, '#btn-studies'); await tick(page, 2); await cap('onglet-etudes'); await clic(page, '#c-close-cover');
  await lancer(page, 'isle'); await tick(page, 100);
  await clic(page, '#versions'); await tick(page, 2); await cap('ab-panneau');
  await clic(page, '#c-save-wet'); await tick(page, 5); await cap('ab-garder');
  await clic(page, '#c-version-l'); await tick(page, 60);
  await page.waitForFunction(() => CARNET.compare.B && CARNET.compare.B !== CARNET.compare.A, null, { timeout: 20000 }).catch(() => {});   // la version B est enregistrée par une compression asynchrone (temps réel) : on l'attend, sinon la capture dépend de la vitesse de la machine
  await cap('ab-version-b');
  await clic(page, '#c-compare'); await tick(page, 60); await cap('ab-comparer'); await clic(page, '#dropB'); await tick(page, 40); await cap('ab-goutte');
  await clic(page, '#cmp-quit'); await tick(page, 5);
  await lancer(page, 'fx0'); await tick(page, 40); await clic(page, '#btn-psy'); await tick(page, 5); await cap('prisme-panneau');
  await lancer(page, 'fxFree'); await tick(page, 30); await clic(page, '#btn-psy'); await tick(page, 5); await cap('prisme-atelier');
  await clic(page, '#psy-tabs [data-vol=regie]'); await tick(page, 3); await cap('prisme-regie');
  await clic(page, '#psy-tabs [data-vol=musique]'); await tick(page, 3); await cap('prisme-musique');
} });

const [sk, sn] = shard.split('/').map(Number);
const NOMS = process.env.CAS ? process.env.CAS.split(',').map((x) => 'page-' + x) : null;   // CAS=isle,heron,blue,fx0 : seulement ces pages
const choisis = cases.filter((c) => (filtre === 'tout' || c.k === filtre) && (!NOMS || NOMS.includes(c.name))).filter((_, i) => i % sn === sk);
mkdirSync(sortie, { recursive: true });
const browser = await chromium.launch();
const bilan = [];
for (const c of choisis) {
  const log = [], hashes = {};
  let err = null;
  try {
    const { ctx, page } = await ouvrir(browser, URL, vp, { log });
    await ev(page, () => window.__reseed(777));
    const cap = async (nom) => { process.stderr.write(c.name + ':' + nom + ' '); hashes[nom] = await page.evaluate(() => window.__hashSheet()); await capturer(page, `${sortie}/${vpn}-${c.name}-${nom}.png`, vp); };
    await c.run(page, cap);
    await ctx.close();
  } catch (e) { err = String(e.message || e).slice(0, 400); }
  bilan.push({ name: c.name, hashes, log, err });
  console.log(c.name, err ? 'ERREUR ' + err : 'ok', log.length ? log.length + ' messages' : '');
}
writeFileSync(`${sortie}/_bilan-${vpn}-${filtre}-${sk}.json`, JSON.stringify(bilan, null, 1));
await browser.close();
