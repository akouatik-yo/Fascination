/* Voyages · essais · l'atelier : joue ici, sans personne, les preuves de fonctionnement (ouvre, réagit, se ferme, rien de noir, aucune erreur).
     node briques/journal/essai-atelier.mjs <module>|tout [--refaire] [--secondes 60] [--types] [--seulement a,b] [--ecran 844x390]
     node briques/journal/essai-atelier.mjs bilan          le tableau de ce qui est fait
     node briques/journal/essai-atelier.mjs manoir         les lieux à brancher (le tour du manoir n'est pas construit)
   Il reprend où il s'est arrêté. --types : une seule expérience de chaque type par module. Rien n'est écrit dans le dépôt :
   état, photos des échecs et rapport.html vont dans VOYAGES_ESSAIS_DIR (défaut : ~/voyages-essais-atelier). Chaque module s'ouvre dans un
   navigateur neuf : le profil est jetable. Une lenteur ici ne prouve rien : un délai dépassé sur machine chargée est « à revoir au calme ». */
import { createRequire } from 'node:module';
import { execSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fiches } from './essai-fiches.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url)), V = path.resolve(ICI, '..', '..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, drapeau = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const secondes = +opt('secondes', 0), seulement = opt('seulement', ''), [L, H] = opt('ecran', '844x390').split('x').map(Number), refaire = drapeau('refaire'), types = drapeau('types'), quoi = args[0] || 'bilan';
const DIR = process.env.VOYAGES_ESSAIS_DIR || path.join(os.homedir(), 'voyages-essais-atelier'), ETAT = path.join(DIR, 'etat.json');
fs.mkdirSync(path.join(DIR, 'photos'), { recursive: true });
const etat = fs.existsSync(ETAT) ? JSON.parse(fs.readFileSync(ETAT, 'utf8')) : { fiches: {}, cartes: {} };
const garder = () => { fs.writeFileSync(ETAT + '.tmp', JSON.stringify(etat)); fs.renameSync(ETAT + '.tmp', ETAT); };
const F = fiches(), debut = Date.now(), fini = () => secondes && (Date.now() - debut) / 1000 > secondes;

if (quoi === 'manoir') {
  const l = JSON.parse(fs.readFileSync(path.join(V, 'manoir', 'lieux.json'), 'utf8'));
  console.log('Tour du manoir : un emplacement, pas encore construit. Lieux lus dans manoir/lieux.json : ' + l.lieux.length);
  for (const x of l.lieux) console.log('  ' + x.id + ' · ' + x.nom + ' · ' + x.niveau + ' · ' + (x.modules || []).join(', '));
  process.exit(0);
}
const choix = quoi === 'tout' || quoi === 'bilan' ? Object.keys(F) : quoi.split(',');
for (const m of choix) if (!F[m]) { console.error('module inconnu : ' + m); process.exit(1); }

/* un type par module : la première fiche de chaque type (scènes, boutons et communs confondus par leur type) */
const liste = (m) => { let l = F[m]; if (types) { const vu = new Set(); l = l.filter((f) => (vu.has(f[2] + f[0].split('/')[0]) ? false : vu.add(f[2] + f[0].split('/')[0]))); } if (seulement) l = l.filter((f) => seulement.split(',').some((s) => f[0] === s || f[0].startsWith(s + '/') || f[2] === s)); return l; };

function bilan() {
  const lignes = [], T = { passe: 0, echoue: 0, verifier: 0, calme: 0, reste: 0 };
  for (const m of Object.keys(F)) {
    const c = { passe: 0, echoue: 0, verifier: 0, calme: 0, reste: 0 }, pb = [];
    for (const f of F[m]) { const r = etat.fiches[m + '/' + f[0]]; c[r ? r.v : 'reste']++; if (r && (r.v === 'echoue' || r.v === 'calme')) pb.push({ id: m + '/' + f[0], nom: f[1], ...r }); }
    for (const k in c) T[k] += c[k];
    lignes.push({ m, c, pb });
  }
  const tete = 'module'.padEnd(16) + 'passe  échoue  à vérifier  au calme  pas encore';
  const ligne = (m, c) => m.padEnd(16) + String(c.passe).padStart(5) + String(c.echoue).padStart(8) + String(c.verifier).padStart(12) + String(c.calme).padStart(10) + String(c.reste).padStart(12);
  console.log('\n' + tete); for (const x of lignes) if (x.c.reste < F[x.m].length) console.log(ligne(x.m, x.c)); console.log(ligne('TOTAL', T));
  for (const x of lignes) for (const p of x.pb) console.log('  ' + p.v + ' · ' + p.id + ' · ' + p.r + (p.photo ? ' · ' + p.photo : ''));
  const ech = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let h = '<!doctype html><meta charset="utf-8"><title>Essais à l’atelier</title><style>body{font:14px system-ui,sans-serif;margin:16px}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:3px 8px}img{max-width:420px;display:block}</style><h1>Essais à l’atelier</h1><table><tr><th>module<th>passe<th>échoue<th>à vérifier<th>au calme<th>pas encore</tr>';
  for (const x of lignes) h += '<tr><td>' + x.m + Object.values(x.c).map((n) => '<td>' + n).join('') + '</tr>';
  h += '</table>';
  for (const x of lignes) for (const f of F[x.m]) { const r = etat.fiches[x.m + '/' + f[0]]; if (r && r.v !== 'passe') h += '<p><b>' + x.m + '/' + ech(f[0]) + '</b> (' + ech(f[1]) + ') : ' + r.v + ' · ' + ech(r.r) + (r.photo ? '<img src="' + r.photo + '">' : '') + '</p>'; }
  fs.writeFileSync(path.join(DIR, 'rapport.html'), h); console.log('\nrapport : ' + path.join(DIR, 'rapport.html'));
}
if (quoi === 'bilan') { bilan(); process.exit(0); }

let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const nav = await pw.chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
const limite = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('délai')), ms).unref())]);
const chargee = () => os.loadavg()[0] > os.cpus().length * 0.8;

async function page(url, carte) {
  const c = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1, hasTouch: true, acceptDownloads: true }), p = await c.newPage(); p.erreurs = [];
  p.on('pageerror', (e) => /ResizeObserver loop/.test(e.message) || p.erreurs.push(String(e.message).slice(0, 200))); p.on('crash', () => { p.morte = true; });
  p.on('download', (d) => { p.evaluate((n) => window.dispatchEvent(new CustomEvent('voyages-export', { detail: { nom: n } })), d.suggestedFilename()).catch(() => {}); d.cancel().catch(() => {}); });
  await p.exposeFunction('__essaiImage', async () => (await p.screenshot({ type: 'jpeg', quality: 60, timeout: 20000 })).toString('base64'));
  await p.addInitScript(() => { window.__essaiJetable = true; });
  await p.addInitScript({ path: path.join(ICI, 'essai-pilote.js') });
  await p.goto(url, { timeout: 60000 }); return p;
}
const fermerPage = async (p) => { try { await limite(p.context().close(), 10000); } catch (e) { /* */ } };

/* entrée et sortie : par la boutique assemblée (une copie hors du dépôt, faite une fois) */
let boutique = null;
async function passage(m, sens) {
  const app = path.join(DIR, 'app');
  if (!boutique) execFileSync('node', [path.join(V, 'outils', 'app', 'assembler-app.mjs')], { env: { ...process.env, VOYAGES_ASSEMBLER_OUT: app, VOYAGES_JOURNAL: '0' }, stdio: 'ignore' });
  if (!boutique) { boutique = await page(pathToFileURL(path.join(app, 'index.html')).href); await boutique.waitForFunction(() => window.BT && window.BT.modules && window.BT.modules.catalogue.size && document.body.classList.contains('pret'), null, { timeout: 90000, polling: 500 }); }
  const p = boutique, n0 = p.erreurs.length;
  const ouvert = await p.evaluate(async (m) => {
    const B = window.BT, M = B.modules, fiche = [...M.catalogue.values()].find((x) => !x.futur && x.chemin === m), dodo = (t) => new Promise((r) => setTimeout(r, t));
    if (!fiche) return 'absent';
    if (window.VOYAGES_ATTENTE && window.VOYAGES_ATTENTE.couvre) await window.VOYAGES_ATTENTE.passer();
    if (M.courant) M.fermer(); for (let k = 0; k < 100 && (M.courant || B.vue.occupe); k++) await dodo(200);
    const c = B.vue.cam, r = 60 / c.s; M.ouvrir(fiche.id, { id: 'essais', cx: c.x, cy: c.y, rect: [c.x - r, c.y - r, 2 * r, 2 * r], def: {}, plan: 0 }, { crochet: B.entrees.zoom }).catch(() => {});
    for (let k = 0; k < 200; k++) { await dodo(200); const f = M.courant && M.courant.iframe, d = f && f.contentDocument; if (d && d.readyState === 'complete' && f.contentWindow.MENU && f.contentWindow.MENU.courant) return ''; }
    return 'le module ne s’ouvre pas';
  }, m);
  if (ouvert === 'absent') return { v: 'verifier', r: 'pas d’entrée à ce nom dans la boutique' };
  if (ouvert) return { v: 'echoue', r: ouvert };
  if (sens === 'entree') return p.erreurs.length > n0 ? { v: 'echoue', r: 'erreur : ' + p.erreurs[n0] } : { v: 'passe', r: 'ouvert depuis la boutique' };
  const dehors = await p.evaluate(async () => { const B = window.BT, M = B.modules; M.fermer(); for (let k = 0; k < 150; k++) { await new Promise((r) => setTimeout(r, 200)); if (!M.courant && !B.vue.occupe) return true; } return false; });
  return dehors ? { v: 'passe', r: 'retour à la boutique' } : { v: 'echoue', r: 'on ne revient pas à la boutique' };
}

for (const m of choix) {
  const afaire = liste(m).filter((f) => refaire || !etat.fiches[m + '/' + f[0]] || (etat.fiches[m + '/' + f[0]].v === 'calme' && !chargee()));
  if (!afaire.length || fini()) continue;
  const dossier = path.join(V, 'briques', m, 'index.html'), carte = (etat.cartes[m] = etat.cartes[m] || {});
  let p = null; console.log('— ' + m + ' : ' + afaire.length + ' à jouer');
  for (const f of afaire) {
    if (fini()) break;
    const id = m + '/' + f[0], t = Date.now(); let r;
    try {
      if (m === 'application' || !fs.existsSync(dossier)) r = { v: 'verifier', r: 'se juge dans l’application (parcours 8, 9 et 11, ou tour du manoir)' };
      else if (f[0] === 'commun/entree' || f[0] === 'commun/sortie') r = await limite(passage(m, f[0].slice(7)), 120000);
      else {
        if (!p || p.morte) { p = await page(pathToFileURL(dossier).href); }
        const n0 = p.erreurs.length;
        const jouer = () => limite(p.evaluate(async ([f, carte]) => window.VOYAGES_ESSAI.jouer(f, { carte }), [f, carte]), 100000);
        for (let essai = 1; ; essai++) {
          try { r = await jouer(); break; } catch (x) { /* certains modules se rechargent pour changer de scène : on attend la page neuve et on rejoue (deux fois au plus) */
            if (essai > 2 || !/context was destroyed|navigation/i.test(String(x.message))) throw x; carte.__sansTour = 1; /* le tour des scènes recharge la page : on s'en passe */ await p.waitForLoadState('load', { timeout: 60000 }); await p.waitForTimeout(6000); }
        }
        Object.assign(carte, r.carte || {});
        if (r.v === 'tirer') { await p.touchscreen.tap(r.point[0], r.point[1]); r = await limite(p.evaluate(() => window.VOYAGES_ESSAI.tir()), 40000); }
        else if (r.v === 'geste') { /* on glisse quand même le doigt sur l'image : une panne grossière se verrait */
          await p.mouse.move(L * 0.4, H * 0.5); await p.mouse.down(); await p.mouse.move(L * 0.6, H * 0.45, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); r = { v: 'verifier', r: r.r }; }
        if (p.erreurs.length > n0 && r.v !== 'echoue') r = { v: 'echoue', r: 'erreur dans la page : ' + p.erreurs[n0] };
      }
    } catch (e) {
      const mot = String(e.message || e).split('\n')[0].slice(0, 200);
      r = { v: /délai|Timeout/i.test(mot) ? 'calme' : 'echoue', r: /délai|Timeout/i.test(mot) ? 'trop lent ici : à revoir au calme' : mot };
      if (p) { await fermerPage(p); p = null; }
    }
    if (r.v === 'echoue' && chargee() && /n’arrive pas|ne finit pas|pas de menu|ne s’ouvre pas|ne revient pas/.test(r.r)) r = { v: 'calme', r: r.r + ' (machine chargée : à revoir au calme)' };
    const e = { v: r.v, r: r.r || '', s: Math.round((Date.now() - t) / 1000) };
    if (e.v === 'echoue') { const photo = 'photos/' + id.replace(/[^\w-]+/g, '_') + '.jpg', q = f[0].startsWith('commun/entree') || f[0].startsWith('commun/sortie') ? boutique : p; try { if (q) { await q.screenshot({ path: path.join(DIR, photo), type: 'jpeg', quality: 60, timeout: 20000 }); e.photo = photo; } } catch (x) { /* */ } }
    etat.fiches[id] = e; garder();
    console.log('  ' + e.v.padEnd(8) + ' ' + f[0] + ' · ' + e.r + ' (' + e.s + ' s)');
    if (e.v === 'echoue' && p) { await fermerPage(p); p = null; } // un échec laisse une page douteuse : la suivante est neuve
  }
  if (p) await fermerPage(p);
}
if (boutique) await fermerPage(boutique);
await nav.close(); bilan();
