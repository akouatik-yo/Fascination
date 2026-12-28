/* Les Îles de la casserole · contrôle de la coquille : chaque monde s'ouvre et dessine, rien d'effacé ne reste sous le doigt,
   l'archipel répond au tracé, à l'arrêt et au demi-tour, et sa sauvegarde le rend à l'identique.
   node voyages/briques/iles/banc.mjs [390x844] [dossier-des-captures]     (lancer construire.mjs avant) */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }

const ICI = path.dirname(new URL(import.meta.url).pathname);
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const SORTIE = process.argv[3] || null;
if (SORTIE) fs.mkdirSync(SORTIE, { recursive: true });
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true });
const erreurs = [], requetes = [];
p.on('pageerror', (e) => erreurs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) requetes.push(r.url()); });
let echecs = 0;
const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t); };
const dodo = (ms) => p.waitForTimeout(ms);
const voir = async (nom) => {
  const png = await p.screenshot(SORTIE ? { path: path.join(SORTIE, nom + '.png') } : {});
  /* une image noire ou uniforme est un échec */
  return p.evaluate(async (b64) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = 48; c.height = 96; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 48, 96);
    const d = g.getImageData(0, 0, 48, 96).data; let s = 0, s2 = 0;
    for (let k = 0; k < d.length; k += 4) { const y = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; s += y; s2 += y * y; }
    const n = d.length / 4; return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
  }, png.toString('base64'));
};

/* la page assemblée : lues depuis le disque, les images séparées de index.html seraient refusées aux textures */
await p.goto('file://' + path.join(ICI, 'iles-autonome.html'));
await dodo(4000);
dire((await voir('ouverture')) > 3, 'à l’ouverture, le monde « ' + (await p.evaluate(() => window.__il.banc)) + ' » est dessiné');
dire(await p.evaluate(() => window.__il.ecrin.racine.classList.contains('repos')), 'l’interface est absente à l’ouverture');
dire(await p.evaluate(() => [...document.querySelectorAll('.ecrin button')].every((e) => { const r = e.getBoundingClientRect(); if (!r.width) return true; const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return x !== e && !e.contains(x); })), 'aucune commande effacée ne reste sous le doigt');

for (const id of ['temps', 'archipel', 'terre', 'casserole', 'benard', 'orgues']) {
  await p.evaluate((id) => { window.__il.ouvrir(id); window.__il.ecrin.reveiller(); }, id);
  await dodo(1800);
  const e = await voir(id);
  dire(e > 3, id + (await p.evaluate(() => !!document.querySelector('.il-hote:not([hidden]) .il-bouchon')) ? ' (bouchon)' : '') + ' : image non uniforme (écart ' + e.toFixed(0) + ')');
}

await p.evaluate(() => { window.__il.ouvrir('archipel'); window.__il.ecrin.reveiller(); });
await dodo(800);
const frise = await p.evaluate(() => { const i = window.__il.instance; return { x: i.vue.x, z: i.vue.z }; });
await p.mouse.click(W * 0.4, H - 140 - 44 - 40);
await dodo(700);
dire(await p.evaluate((a) => { const i = window.__il.instance; return Math.abs(i.vue.x - a.x) + Math.abs(i.vue.z - a.z) > 5; }, frise), 'un toucher sur la frise des âges mène à un édifice');
await p.getByRole('button', { name: 'Tracer le trajet' }).click();
const avant = await p.evaluate(() => { const m = window.__il.instance.modele; return { vx: m.vx, vz: m.vz }; });
await p.mouse.move(W * 0.6, H * 0.6); await p.mouse.down(); await p.mouse.move(W * 0.25, H * 0.55, { steps: 8 }); await p.mouse.move(W * 0.2, H * 0.3, { steps: 8 });
await voir('archipel-trace'); await p.mouse.up();
/* la plaque n'obéit qu'à son prochain pas de calcul : on l'attend (un rendu lent en fait attendre plusieurs secondes) */
await p.waitForFunction((a) => { const m = window.__il.instance.modele; return Math.abs(m.vx - a.vx) + Math.abs(m.vz - a.vz) > 10; }, avant, { timeout: 30000 }).catch(() => {});
const apres = await p.evaluate(() => { const m = window.__il.instance.modele; return { vx: m.vx, vz: m.vz }; });
dire(Math.abs(apres.vx - avant.vx) + Math.abs(apres.vz - avant.vz) > 10 && apres.vx < -30, 'le trajet dessiné change la route de la plaque');
await p.evaluate(() => window.__il.instance.outil('arret'));
await dodo(700);
dire(await p.evaluate(() => { const m = window.__il.instance.modele; return m.vx === 0 && m.vz === 0; }), 'la plaque s’arrête');
await p.evaluate(() => { window.__il.instance.outil('arret'); window.__il.instance.appliquer('retour'); });
await dodo(1200); await voir('archipel-demi-tour');
const rendu = await p.evaluate(() => { const i = window.__il.instance; i.pause(true); const e = JSON.parse(JSON.stringify(i.etat())); const a = i.modele.volcans.map((v) => Math.round(v.V)).join(); i.appliquer('chaine'); i.restaurer(e); return { pareil: a === i.modele.volcans.map((v) => Math.round(v.V)).join(), octets: JSON.stringify(e).length }; });
dire(rendu.pareil, 'sauvegarde puis reprise : mêmes volcans (' + rendu.octets + ' octets)');
await p.evaluate(() => { window.__il.instance.appliquer('chaine'); window.__il.ecrin.reveiller(); });
await dodo(500);
/* clic direct : sous un rendu lent, l'interface peut s'être rendormie (ses commandes ne répondent alors plus, c'est voulu) */
const presser = (nom) => p.evaluate((n) => { window.__il.ecrin.reveiller(); document.querySelector('.il-bas button[title="' + n + '"]').click(); }, nom);
await presser('Voir en relief');
await dodo(9000);
dire((await voir('archipel-relief')) > 3, 'l’archipel en relief est dessiné');
await presser('Retour à la carte');
await dodo(800);
dire((await voir('archipel-retour-carte')) > 3, 'et la carte revient');
await p.evaluate(() => { window.__il.ouvrir('ile'); window.__il.ecrin.reveiller(); IL.spectacle.lancer(window.__il.app); });
await p.waitForFunction(() => IL.spectacle.enCours, null, { timeout: 30000 });   // le premier monde se prépare avant le lever de rideau
await dodo(3500);
dire((await voir('voyage-depart')) > 2 && (await p.evaluate(() => IL.spectacle.enCours.voyage.enCours())), 'le grand voyage démarre');
await p.evaluate(() => IL.spectacle.enCours.fermer());
await dodo(1500);
dire(await p.evaluate(() => !document.querySelector('.il-spectacle') && !IL.spectacle.enCours && window.__il.banc === 'ile' && !window.__il.ecrin.racine.classList.contains('voyage')), 'et se quitte proprement');
dire(!erreurs.length, 'aucune erreur' + (erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''));
dire(!requetes.length, 'aucune requête réseau');
await b.close();
console.log(echecs ? echecs + ' échec(s)' : 'tout est bon');
process.exit(echecs ? 1 : 0);
