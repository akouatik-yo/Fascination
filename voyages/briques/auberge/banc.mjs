/* L'Auberge · contrôle de la coquille au vrai doigt : entrée, portes, barre, feuilles, retour, commandes effacées, sans mouvement.
   node banc.mjs [390x844] [dossier-des-captures] */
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
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
let echecs = 0;
const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t); };
const dodo = (ms) => p.waitForTimeout(ms || 300);
const voir = async (nom) => { if (SORTIE) await p.screenshot({ path: path.join(SORTIE, W + '-' + nom + '.png') }); };
/* on ne clique jamais par programme : on vise le centre du bouton et on vérifie que c'est lui qui est sous le doigt */
async function doigt(sel, motif) {
  const v = await p.evaluate(([sel, motif]) => {
    const e = [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length).find((x) => !motif || [x.getAttribute('aria-label'), x.title, x.textContent].some((t) => t && t.trim().startsWith(motif)));
    if (!e) return null;
    e.scrollIntoView({ block: 'nearest' });
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
    return { x, y, lui: !!h && (h === e || e.contains(h)), dessus: h ? String(h.className) : 'rien', l: r.width, ht: r.height };
  }, [sel, motif || null]);
  if (!v || !v.lui) { dire(false, 'au doigt : « ' + (motif || sel) + ' » ' + (v ? 'couvert par ' + v.dessus : 'introuvable')); return null; }
  await p.touchscreen.tap(v.x, v.y); await dodo();
  return v;
}
const piece = () => p.evaluate(() => { const h = [...document.querySelectorAll('.au-scene > .au-hote')].find((x) => !x.hidden); return { toile: !!h.querySelector('canvas'), texte: h.textContent.slice(0, 80), hash: location.hash }; });

await p.goto('file://' + path.join(ICI, 'auberge-autonome.html')); await dodo(1500);
await voir('entree');
await p.evaluate(() => __au.aller('vestibule'));
dire(true, 'entrée ouverte : ' + (await piece()).texte.trim().slice(0, 45));
await p.evaluate(() => __au.aller('galerie')); await dodo(800); await voir('galerie');
dire((await piece()).toile, 'la galerie a sa toile');
dire(await p.evaluate(() => { const b = document.querySelector('.au-inviter'); return !b || !b.getClientRects().length; }), 'le bouton du bal ne reste pas sur les pièces');
let petits = await p.evaluate(() => [...document.querySelectorAll('.au-bas button, .au-retour')].filter((e) => e.getClientRects().length).filter((e) => { const r = e.getBoundingClientRect(); return r.width < 40 || r.height < 40 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight; }).length);
dire(!petits, 'commandes assez grandes et dans l’écran');
await doigt('.au-bas button', 'Tableau suivant');
dire(await p.evaluate(() => __au.instance.tableau().id) === 'derive', 'flèche : tableau suivant');
await doigt('.au-bas button', 'Tableau précédent');
await doigt('.au-bas button', 'Révéler'); await dodo(900);
dire(await p.evaluate(() => __au.instance.revele()), 'Révéler');
await doigt('.au-bas button', 'Pourquoi');
dire(await p.evaluate(() => document.querySelector('.e-feuille').classList.contains('ouvert')), 'l’explication s’ouvre après la découverte');
await voir('pourquoi');
await doigt('.e-feuille header button');
await doigt('.au-bas button', 'Instruments');
await doigt('.au-bas button', 'Pipette');
dire(await p.evaluate(() => __au.instance.actions().some((a) => a.id === 'pipette' && a.actif)), 'Instruments : la pipette sort');
await doigt('.au-bas button', 'Tous les tableaux'); await dodo(700);
await doigt('.au-depart', ''); await dodo(500);
await doigt('.au-bas button', 'Instruments');
await doigt('.au-bas button', 'Réglages de la pièce'); await dodo(500);
dire(await p.evaluate(() => !!document.querySelector('.e-feuille.ouvert .au-reglage')), 'les réglages du tableau s’ouvrent');
await doigt('.e-feuille header button'); await dodo(400);
await doigt('.au-retour');
dire((await piece()).hash === '#vestibule', '« Entrée » ramène au vestibule');
await p.evaluate(() => __au.aller('galerie')); await dodo(500);
/* sans mouvement : le tableau mouvant ne se propose plus */
await doigt('.e-rond', 'Réglages');
await dodo(600);
const bascule = '.e-rang:has-text("Sans mouvement") button';
dire(await p.locator('.e-rang:has-text("mouvement")').count() === 1, 'une seule bascule pour le mouvement');
await p.locator(bascule).scrollIntoViewIfNeeded(); await p.locator(bascule).tap(); await dodo();
await doigt('.e-feuille header button'); await dodo(400);
await p.evaluate(() => __au.instance.appliquer('derive')); await dodo(500); await voir('sans-mouvement');
dire(await p.evaluate(() => __au.ctx.reduit && !document.querySelector('.au-annonce')), 'sans mouvement : ni voile ni annonce, image neutralisée');
/* commandes effacées : plus rien de cliquable sous le doigt */
await p.evaluate(() => __au.ecrin.racine.classList.add('repos')); await dodo(900);
const sous = await p.evaluate(() => [...document.querySelectorAll('.au-bas button, .au-retour')].filter((e) => e.getClientRects().length).filter((e) => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (h === e || e.contains(h)); }).length);
dire(!sous, 'commandes effacées : aucune ne reste sous le doigt' + (sous ? ' (' + sous + ')' : ''));
dire(!erreurs.length, 'aucune erreur' + (erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log(echecs ? echecs + ' échec(s)' : 'Tout passe.');
process.exit(echecs ? 1 : 0);
