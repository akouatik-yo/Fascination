// Banc de la coquille du Graveur dans Chromium sans tête : parcours, contrôles, captures.
// Usage : node banc.mjs <dossier de captures> [--autonome | --page f.html] [--court] [--sans-bal]
import { createRequire } from 'node:module';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ICI = dirname(fileURLToPath(import.meta.url));
const sortie = resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : join(ICI, 'captures'));
mkdirSync(sortie, { recursive: true });
const iPage = process.argv.indexOf('--page');
const page0 = pathToFileURL(iPage > 0 ? resolve(process.argv[iPage + 1]) : join(ICI, process.argv.includes('--autonome') ? 'graveur-autonome.html' : 'index.html')).href;
const attendus = [...readFileSync(join(ICI, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((f) => !existsSync(join(ICI, f)));

const nav = await chromium.launch();
let fautes = 0;
const verif = (nom, ok, detail = '') => { if (!ok) fautes++; console.log((ok ? '  ok  ' : '  NON ') + nom + (detail ? ' : ' + detail : '')); };
const tailles = [['portrait', 390, 844], ['paysage', 1280, 800], ['couche', 844, 390]];
for (const [nom, w, h] of process.argv.includes('--court') ? tailles.slice(0, 1) : tailles) {
  console.log(nom + ' ' + w + '×' + h);
  const page = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, acceptDownloads: true });
  const erreurs = [], reseau = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) erreurs.push(m.text()); });
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('request', (r) => { if (/^https?:/.test(r.url())) reseau.push(r.url()); });
  const photo = async (n) => { await page.screenshot({ path: join(sortie, nom + '-' + n + '.png') }); };
  const attendre = (ms) => page.waitForTimeout(ms);
  const eveiller = () => page.evaluate(() => window.__gv.E.reveiller()); // comme un doigt qui bouge
  const onglet = async (t) => { await eveiller(); await page.click('.e-dock .e-onglet:has-text("' + t + '")', { force: true }); };
  const geste = async (id) => { await eveiller(); await page.click('.gv-geste[data-id=' + id + ']', { force: true }); };
  await page.goto(page0); await page.waitForFunction(() => window.__gv && window.__gv.inst());
  await attendre(1200);
  const d = await page.evaluate(() => { const g = window.__gv, o = g.inst().oeuvre && g.inst().oeuvre(); return { banc: g.courant, n: o ? o.points.length / 4 : -1, rendu: o && o.support.rendu, large: document.documentElement.scrollWidth, repos: g.E.racine.classList.contains('repos') }; });
  verif('ouverture sur les pendules, déjà en plein tracé', d.banc === 'pendules' && d.n > 3000, d.n + ' points');
  verif('encre sur ivoire au départ', d.rendu === 'ivoire' || d.n < 0);
  verif('au repos, les outils sont effacés', d.repos);
  verif('pas de défilement horizontal', d.large <= w);
  await attendre(800);
  const d2 = await page.evaluate(() => { const o = window.__gv.inst().oeuvre && window.__gv.inst().oeuvre(); return o ? o.points.length / 4 : -1; });
  verif('le dessin avance', d2 > d.n, d.n + ' → ' + d2);
  await photo('1-repos');
  await eveiller(); await attendre(900); await photo('2-outils');
  const rangee = await page.evaluate(() => ({ n: document.querySelectorAll('.gv-gestes .gv-geste').length, noms: [...document.querySelectorAll('.gv-gestes .gv-geste span')].map((e) => e.textContent), coupes: [...document.querySelectorAll('.e-dock .e-onglet, .gv-gestes .gv-geste')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent) }));
  verif('trois gestes nommés au plus', rangee.n <= 3, rangee.noms.join(', '));
  verif('aucun libellé ne déborde', !rangee.coupes.length, rangee.coupes.join(', '));
  await attendre(4600);
  verif('tout s’efface après 4 s', await page.evaluate(() => window.__gv.E.racine.classList.contains('repos')));
  await onglet('Machine'); await page.waitForFunction(() => window.__gv.enAttente === 0, null, { timeout: 90000 }); await attendre(400);
  await photo('3-machine');
  if (await page.$('.gv-pastilles button:has-text("Tierce")')) {
    await page.click('.gv-pastilles button:has-text("Tierce")'); await attendre(300);
    await page.click('.gv-molette .gv-cran >> nth=1'); await attendre(300);
    const a = await page.evaluate(() => window.__gv.inst().reglages().filter((r) => r.cle === 'intervalle' || r.cle === 'desaccord').map((r) => r.valeur));
    verif('intervalle et léger désaccord se règlent', a[0] === 'tierce', a.join(' '));
  }
  await onglet('Machine'); await attendre(1500);
  const garde = await page.evaluate(async () => { const g = window.__gv; await g.garder(); const L = await g.carnet.coffre.liste(); const c = await g.carnet.coffre.lire(L[0].id); const o = GV.noyau.deballer(c.donnees.oeuvre); return { n: L.length, pts: o.points.length / 4, ko: (JSON.stringify(c.donnees).length / 1024).toFixed(1) }; });
  verif('une feuille se garde et se relit (recalculée)', garde.n >= 1 && garde.pts > 200, garde.pts + ' points, ' + garde.ko + ' Ko rangés');
  await onglet('Carnet'); await attendre(1500); await photo('4-carnet');
  await page.click('.gv-carnet footer button:has-text("Page ›")'); await attendre(1500);
  const dl = page.waitForEvent('download', { timeout: 90000 }).catch(() => null);
  await page.click('.gv-page:last-child button:has-text("Image")');
  const f = await dl; verif('l’image haute définition sort', !!f, f ? f.suggestedFilename() : '');
  if (f) await f.saveAs(join(sortie, nom + '-export.png'));
  await page.click('.gv-page:last-child button:has-text("Reprendre")'); await attendre(900);
  const r = await page.evaluate(() => ({ b: window.__gv.courant, n: window.__gv.inst().oeuvre ? window.__gv.inst().oeuvre().points.length / 4 : -1 }));
  verif('« reprendre » remet la machine', r.n > 200 || r.n < 0, r.b + ', ' + r.n + ' points');
  /* comparer : une seule différence, même durée */
  const cmp = await page.evaluate(() => { const g = window.__gv; const ok = g.comparer.ouvrir(g.inst().oeuvre()); const [A, B] = g.comparer.oeuvres; const t = (o) => o.points[o.points.length - 1].toFixed(1); return { ok, a: t(A), b: t(B), dif: ['f', 'a', 'p', 'd'].filter((k) => JSON.stringify(A.parametres[k]) !== JSON.stringify(B.parametres[k])) }; });
  verif('deux feuilles, même durée, un seul réglage', cmp.ok && cmp.a === cmp.b && cmp.dif.length === 1, cmp.a + ' s, ' + cmp.dif.join(' '));
  await attendre(2500); await photo('5-comparer'); await page.evaluate(() => window.__gv.comparer.fermer());
  /* à deux mains : enregistrer, rejouer, improviser */
  await onglet('Fils'); await attendre(2500);
  const mains = await page.evaluate(() => !!window.__gv.inst().mains);
  if (mains) {
    const agiter = (k) => page.evaluate((k) => { const m = window.__gv.inst().mains; let t = 0; window.__main = setInterval(() => { t += 0.05; m.poser(k, m.lire()[k] + Math.sin(t * 2.5) * 6); }, 50); }, k);
    await geste('enregistrer'); await agiter(0); await attendre(3500); await page.evaluate(() => clearInterval(window.__main)); await geste('enregistrer');
    await agiter(1); await attendre(2500); await eveiller(); await attendre(900); await photo('6-deux-mains'); await page.evaluate(() => clearInterval(window.__main));
    const q = await page.evaluate(() => ({ mode: window.__gv.deux.mode, d: window.__gv.deux.prise && window.__gv.deux.prise.duree, n: window.__gv.inst().oeuvre().parametres.gestes.length }));
    verif('la première main est rejouée pendant que l’autre improvise', q.mode === 'rejoue' && q.d > 1, (q.d || 0).toFixed(1) + ' s, ' + q.n + ' gestes');
  } else verif('à deux mains', false, 'le banc fils n’offre pas « mains » (CONTRAT §9)');
  await onglet('Compas'); await attendre(2500); await photo('7-compas');
  await onglet('Cuivre'); await attendre(2500); await eveiller(); await attendre(900); await photo('8-cuivre');
  /* le bal : un instant par acte */
  if (!process.argv.includes('--sans-bal')) {
    const actes = await page.evaluate(() => window.__gv.bal.actes.length);
    for (let i = 0; i < actes; i++) {
      await page.evaluate((i) => window.__gv.bal.aller(i, i === 5 ? 80 : 30), i); await attendre(3000);
      if (i === 4) { await page.evaluate(() => { const a = window.__gv.inst(); a.montrer && a.montrer('soulever', 0.62); }); await attendre(2500); }
      await photo('bal-' + (i + 1));
      verif('bal, acte ' + (i + 1), await page.evaluate(() => window.__gv.bal.enCours()));
    }
    await page.evaluate(() => window.__gv.bal.arreter()); await attendre(500);
  }
  await page.reload(); await page.waitForFunction(() => window.__gv && window.__gv.inst()); await attendre(500);
  const apres = await page.evaluate(async () => (await window.__gv.carnet.coffre.liste()).length);
  verif('le carnet survit au rechargement', apres >= 1, apres + ' feuille(s)');
  await page.evaluate(async () => { const K = window.__gv.carnet.coffre; for (const r of await K.liste()) await K.supprimer(r.id); });
  verif('aucune erreur', !erreurs.length, erreurs.slice(0, 4).join(' | '));
  verif('aucune requête réseau', !reseau.length);
  await page.close();
}
await nav.close();
if (attendus.length) console.log('Fichiers pas encore livrés : ' + attendus.join(', '));
console.log(fautes ? fautes + ' contrôle(s) en échec' : 'Tout passe.');
process.exit(fautes ? 1 : 0);
