/* Vérifie les essais automatiques dans une application assemblée AVEC le journal (VOYAGES_JOURNAL=1, VOYAGES_ASSEMBLER_OUT=/dossier).
     VOYAGES_WWW=/dossier node verif-essais.mjs blanc 1 2 …      chaque étape est ouverte, sans attendre ni jouer les gestes : tous les boutons existent-ils ?
     VOYAGES_WWW=/dossier node verif-essais.mjs jouer 3 [allure]  un parcours entier (allure 0.5 : temps de mesure divisés par deux) ; SORTIE=/dossier garde l'export
     VOYAGES_WWW=/dossier node verif-essais.mjs isole             profil d'essai jetable : les données de la personne ne sont ni lues, ni changées, ni supprimées ; bouton orange
     VOYAGES_WWW=/dossier node verif-essais.mjs captures          l'écran des essais en 1333×657 et 844×390 (SORTIE=/dossier)
     VOYAGES_WWW=/dossier node verif-essais.mjs pannes            gel, page morte, rechargement, pause, arrêt
     VOYAGES_WWW=/dossier node verif-essais.mjs purge             base remplie comme une version 11, puis ouverture : ce qui est effacé et ce qui reste, clé par clé ; second lancement
     VOYAGES_WWW=/dossier node verif-essais.mjs natif 3           avec un faux pont Android (vrais touchers par CDP, au-dessus de l'iframe) : le robot ne touche
                                                                  jamais son bandeau, un vrai doigt l'atteint toujours (ECRAN=944x423, le téléphone)
   QUESTIONS=1 répond aussi aux consignes des étapes « à toi » (sans lui, une séance qui en a attend une réponse).
   MINUTES=14 : la limite des parcours est levée (rendu logiciel, chargements lents) · ECRAN=390x844 : autre écran ; DENSITE=1 : densité de pixels (0.5 par défaut, 0.3 à blanc) ; QUESTIONS=1 : les cartes sont posées et reçoivent une réponse. Rendu logiciel : les cadences ne valent rien ici. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const WWW = process.env.VOYAGES_WWW, SORTIE = process.env.SORTIE || '', [L, H] = (process.env.ECRAN || (process.argv[2] === 'natif' ? '944x423' : '1334x800')).split('x').map(Number), QUESTIONS = process.env.QUESTIONS === '1';
if (!WWW || !fs.existsSync(path.join(WWW, 'modules/journal/essais.js'))) { console.error('VOYAGES_WWW : une application assemblée avec VOYAGES_JOURNAL=1'); process.exit(1); }
const [quoi = 'blanc', ...reste] = process.argv.slice(2), attendre = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pw.chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
const URL0 = 'file://' + path.join(WWW, 'index.html');
async function ouvrir() { const c = await b.newContext({ viewport: { width: L, height: H }, screen: { width: L, height: H }, deviceScaleFactor: Number(process.env.DENSITE || (quoi === 'blanc' ? 0.3 : 0.5)), hasTouch: true, acceptDownloads: true }), p = await c.newPage(); if (process.env.MINUTES) await c.addInitScript((m) => { let v; Object.defineProperty(window, 'VOYAGES_PARCOURS', { get: () => v, set(x) { x.forEach((q) => { q.minutes = m; }); v = x; } }); }, Number(process.env.MINUTES)); p.on('pageerror', (e) => { if (/essais|journal/.test(String(e.stack))) console.log('  ! erreur du robot', String(e.stack).slice(0, 300)); }); await p.goto(URL0); await p.waitForFunction(() => window.__VJ && window.BT && document.body.classList.contains('pret'), null, { timeout: 60000, polling: 500 }); return p; }
const charger = (p) => p.evaluate(async () => { if (window.__VJ.essais) return; for (const n of ['essai-fiches', 'essais-parcours', 'essai-pilote', 'essais']) await new Promise((ok) => { const f = document.createElement('script'); f.src = 'modules/journal/' + n + '.js'; f.onload = ok; document.head.appendChild(f); }); });
const lancer = async (p, n, o) => { await charger(p); p.evaluate(([n, o]) => window.__VJ.essais.lancer(n, o), [n, o]).catch(() => {}); await attendre(1500); };
/* le pont des essais, imité : comme dispatchTouchEvent sur la WebView, les touchers arrivent sur la page du dessus. touchers() ne compte que les vrais doigts. */
async function pontAndroid(c, p, cdp, gestes) {
  await c.exposeBinding('__geste', (_s, txt) => p.unSeul(async () => {
    const d = txt.split('|').map((q) => q.split(';').map((v) => v.split(',').map(Number))), t0 = Date.now(), pose = d.map(() => 0); gestes.push(txt);
    const ou = (q, t) => { if (t <= q[0][0]) return q[0]; for (let i = 1; i < q.length; i++) if (t <= q[i][0]) { const a = q[i - 1], z = q[i], k = (t - a[0]) / Math.max(1, z[0] - a[0]); return [t, a[1] + (z[1] - a[1]) * k, a[2] + (z[2] - a[2]) * k]; } return q[q.length - 1]; };
    const points = (t) => d.map((q, i) => (pose[i] ? { x: ou(q, t)[1], y: ou(q, t)[2], id: i } : null)).filter(Boolean), dire = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    for (;;) {
      const t = Date.now() - t0; let neuf = false; d.forEach((q, i) => { if (!pose[i] && t >= q[0][0]) { pose[i] = 1; neuf = true; } });
      if (neuf) await dire('touchStart', points(t)); else if (points(t).length) await dire('touchMove', points(t));
      if (d.every((q, i) => pose[i] && t >= q[q.length - 1][0])) return dire('touchEnd', []);
      await attendre(16);
    }
  }));
  await c.exposeBinding('__ecran', async () => (await p.screenshot({ type: 'jpeg', quality: 60 })).toString('base64'));
  await c.addInitScript(() => {
    let occupe = false; const photos = {}; window.__reels = 0;
    if (window === top) { /* tout ce qui atteint l'interface du robot sans vrai doigt */ let vus = 0; addEventListener('pointerdown', (e) => { if (e.target.id !== 've-hote' && e.target.id !== 'module-retour') return; if (window.__reels > vus) { vus = window.__reels; return; } window.__surRobot = (window.__surRobot || 0) + 1; (window.__clics = window.__clics || []).push(e.target.id === 'module-retour' ? 'retour à la boutique' : e.composedPath()[0].textContent.slice(0, 24)); }, true); }
    window.VoyagesEssais = {
      geste(t) { occupe = true; const k = devicePixelRatio; window.__geste(t.split('|').map((q) => q.split(';').map((v) => { const [a, x, y] = v.split(',').map(Number); return [a, x / k, y / k].join(','); }).join(';')).join('|')).finally(() => { occupe = false; }); return true; },
      occupe: () => occupe, lacher() {}, touchers: () => window.__reels, photo(id) { window.__ecran().then((z) => { photos[id] = z; }); }, photoPrete: (id) => photos[id] || '', etat: () => '{}', veiller() {}, battre() {}, raison: () => '',
    };
  });
}
const etat = (p) => p.evaluate(() => (window.__VJ && window.__VJ.essais ? window.__VJ.essais.etat() : null)).catch(() => null);
/* une personne de synthèse : elle répond aux cartes, au doigt */
async function repondre(p) { const h = p.locator('#ve-hote .c button'); try { const n = await h.count(); if (!n) return; const t = await h.allTextContents(); let k = t.findIndex((x) => /★|Reprendre|Continuer|C’est fait/.test(x)); if (k < 0 && t.includes('Valider') && (await p.locator('#ve-hote .c button.on').count())) k = t.indexOf('Valider'); await h.nth(/★/.test(t[k]) ? Math.floor(Math.random() * 5) : Math.max(0, k)).tap({ timeout: 1500 }); } catch (e) { /* la carte s'est refermée */ } }
async function suivre(p, max, chaque) { const f = Date.now() + max; let vu = '', nul = 0; while (Date.now() < f) { await attendre(700); const s = await etat(p); if (!s) { if (++nul > 100) return null; continue; } nul = 0; if (s.fini) return s; if (s.i !== vu) { vu = s.i; if (process.env.BAVARD) console.log('  ', 'p' + s.n, s.i + '/' + s.sur, s.etape, Math.round(s.actif / 1000) + ' s'); } if (QUESTIONS && s.carte) await repondre(p); if (chaque && (await chaque(s)) === false) return s; } return etat(p); }
const resume = (l) => { const t = {}; for (const r of l) t[r.etat || r.genre] = (t[r.etat || r.genre] || 0) + 1; return JSON.stringify(t); };
async function garder(p, n) { const h = await p.evaluate((n) => window.__VJ.essais.rapport(n), n); if (SORTIE) { fs.mkdirSync(SORTIE, { recursive: true }); const f = path.join(SORTIE, `parcours-${String(n).padStart(2, '0')}-${quoi}.html`); fs.writeFileSync(f, h); console.log('  export', f, (h.length / 1048576).toFixed(2) + ' Mo'); } return h; }

const pretApp = (p) => p.waitForFunction(() => window.__VJ && window.BT && document.body.classList.contains('pret'), null, { timeout: 120000, polling: 500 });
if (quoi === 'isole') {
  let rate = 0; const dit = (ok, t) => { if (!ok) rate++; console.log((ok ? 'VU    ' : 'RATÉ  ') + t); };
  const p = await ouvrir(); await attendre(1500);
  const deposer = () => p.evaluate(async () => { localStorage.setItem('fracas:progres', 'le mien'); localStorage.setItem('voyages:general', '{"volume":0.4}');
    const r = indexedDB.open('voyages-coffre'); await new Promise((ok) => { r.onupgradeneeded = () => r.result.createObjectStore('temoin'); r.onsuccess = ok; });
    const db = r.result; if (db.objectStoreNames.contains('temoin')) await new Promise((ok) => { const tx = db.transaction('temoin', 'readwrite'); tx.objectStore('temoin').put('mon dessin', 'k'); tx.oncomplete = ok; }); const ok = db.objectStoreNames.contains('temoin'); db.close(); return ok; });
  dit(await deposer(), 'données de la personne posées');
  /* tout ce que la page de la personne garde, moins les outils d'essai (et les compteurs que la boutique met à jour toute seule) */
  const photo = () => p.evaluate(async () => { const ls = {}; for (const k of Object.keys(localStorage)) if (!/^(voyages-journal|vy-|essai~)/.test(k)) ls[k] = localStorage.getItem(k); const r = indexedDB.open('voyages-coffre'); await new Promise((ok) => { r.onsuccess = ok; }); const v = r.result.objectStoreNames.contains('temoin') ? await new Promise((ok) => { const q = r.result.transaction('temoin').objectStore('temoin').get('k'); q.onsuccess = () => ok(q.result); }) : null; r.result.close(); return { ls, coffre: v, prefixes: Object.keys(localStorage).filter((k) => k.startsWith('essai~')).length, bases: (await indexedDB.databases()).map((d) => d.name) }; });
  const avant = await photo();
  const n = await (async () => { await charger(p); return p.evaluate(() => window.VOYAGES_PARCOURS.find((x) => /Retour/.test(x.titre)).n); })();
  await lancer(p, n, { debut: true }); await attendre(2000); await pretApp(p);
  await p.waitForFunction(() => { const h = document.getElementById('ve-hote'); return h && h.shadowRoot.querySelector('.c h2'); }, null, { timeout: 60000, polling: 500 });
  const dedans = await p.evaluate(async () => { const lu = [localStorage.getItem('fracas:progres'), localStorage.getItem('voyages:general')]; const liste = Object.keys(localStorage);
    localStorage.setItem('fracas:progres', 'essai'); localStorage.clear(); localStorage.setItem('fracas:progres', 'essai'); const r = indexedDB.open('voyages-coffre'); await new Promise((ok) => { r.onsuccess = ok; }); const vide = !r.result.objectStoreNames.contains('temoin'); r.result.close(); await new Promise((ok) => { const d = indexedDB.deleteDatabase('voyages-coffre'); d.onsuccess = d.onerror = d.onblocked = ok; });
    return { actif: window.ESSAI_PROFIL.actif, panne: window.ESSAI_PROFIL.panne, lu, liste, vide }; });
  dit(dedans.actif && !dedans.panne, 'la boutique rechargée travaille dans le profil d’essai');
  dit(dedans.lu.every((x) => x === null) && !dedans.liste.includes('fracas:progres') && dedans.vide, 'elle ne lit ni les réglages ni les créations de la personne');
  /* un module, dans son cadre */
  const cadre = await p.evaluate(async () => { const M = window.BT.modules, m = [...M.catalogue.values()].find((x) => x.chemin === 'feu'), V = window.BT.vue, c = V.cam, r = 60 / c.s; M.ouvrir(m.id, { id: 'essais', cx: c.x, cy: c.y, rect: [c.x - r, c.y - r, 2 * r, 2 * r], def: {}, plan: 0 }, { crochet: window.BT.entrees.zoom }).catch(() => {}); for (let k = 0; k < 300; k++) { await new Promise((x) => setTimeout(x, 200)); const f = M.courant && M.courant.iframe, w = f && f.contentWindow; if (w && w.ESSAI_PROFIL && w.MENU && w.MENU.courant) { const a = w.localStorage.getItem('voyages:general'); w.localStorage.setItem('voyages:general', '{"volume":1}'); w.localStorage.clear(); M.fermer(); return { actif: w.ESSAI_PROFIL.actif, a }; } } return null; });
  dit(!!cadre && cadre.actif && cadre.a === null, 'le module aussi (Le feu) : il ne voit pas le réglage de la personne');
  const bouton = await p.waitForFunction(() => window.REMARQUES && window.REMARQUES.etat && document.documentElement.classList.contains('rm-present'), null, { timeout: 20000, polling: 500 }).then(() => true).catch(() => false);
  dit(bouton && await p.evaluate(() => { const h = document.getElementById('vj-hote'); return !h || h.style.display === 'none'; }), 'le bouton orange est là, la pastille du journal est cachée');
  const note = await p.evaluate(() => window.__VJ.essais.etat());
  dit(note && note.enMarche !== false, 'le parcours « retour et coupures » montre sa première consigne');
  await p.evaluate(() => { const h = document.getElementById('ve-hote'); [...h.shadowRoot.querySelectorAll('.c button')].find((b) => b.textContent === 'Ça marche').click(); }); await attendre(2500);
  /* arrêter, puis revenir chez soi */
  await p.evaluate(() => { const h = document.getElementById('ve-hote'); [...h.shadowRoot.querySelectorAll('.b button')].find((b) => b.textContent === 'Arrêter').click(); });
  await p.waitForFunction(() => { const h = document.getElementById('ve-hote'); return h && h.shadowRoot.querySelector('.v h2'); }, null, { timeout: 60000, polling: 500 });
  await Promise.all([p.waitForNavigation({ timeout: 60000 }), p.evaluate(() => { const h = document.getElementById('ve-hote'); [...h.shadowRoot.querySelectorAll('.v button')].find((b) => b.textContent === 'Fermer').click(); })]); await pretApp(p); await attendre(2000);
  const apres = await photo();
  dit(apres.coffre === 'mon dessin', 'après l’essai : la création de la personne est là');
  const change = Object.keys(avant.ls).filter((k) => apres.ls[k] !== avant.ls[k]); dit(!change.length, 'après l’essai : ses réglages et progressions sont inchangés' + (change.length ? ' (' + change.join(', ') + ')' : ''));
  dit(!apres.prefixes && !apres.bases.some((b) => b.startsWith('essai~')), 'le profil d’essai est jeté (restent ' + apres.prefixes + ' clés, ' + apres.bases.filter((b) => b.startsWith('essai~')).join(', ') + ')');
  await charger(p); await lancer(p, n, { questions: false }); await attendre(2000); await pretApp(p);
  await p.waitForFunction(() => { const h = document.getElementById('ve-hote'); return h && h.shadowRoot.querySelector('.c h2'); }, null, { timeout: 60000, polling: 500 });
  const ou = await p.evaluate(() => ({ i: window.__VJ.essais.etat().i, titre: document.getElementById('ve-hote').shadowRoot.querySelector('.c small').textContent }));
  dit(/Étape 2 sur/.test(ou.titre), 'reprise à l’étape exacte : ' + ou.titre);
  console.log(rate ? rate + ' RATÉ' : 'isolement : tout est vu'); process.exitCode = rate ? 1 : 0;
} else if (quoi === 'captures') {
  for (const [l, h] of [[1333, 657], [844, 390]]) {
    const c = await b.newContext({ viewport: { width: l, height: h }, deviceScaleFactor: 1, hasTouch: true }), p = await c.newPage(); await p.goto(URL0); await pretApp(p);
    await charger(p); await p.evaluate(async () => { if (window.VOYAGES_ATTENTE && window.VOYAGES_ATTENTE.couvre) await window.VOYAGES_ATTENTE.passer(); await window.__VJ.essais.ouvrir(); }); await attendre(2500);
    const f = path.join(SORTIE || '.', `essais-${l}x${h}.png`); await p.screenshot({ path: f }); console.log(f); await c.close();
  }
} else if (quoi === 'blanc' || quoi === 'jouer') {
  const numeros = quoi === 'blanc' ? reste.map(Number) : [Number(reste[0])], allure = quoi === 'blanc' ? 0.06 : Number(reste[1] || 1);
  await Promise.all(numeros.map(async (n) => {
    const p = await ouvrir(); await lancer(p, n, { questions: QUESTIONS, allure, mots: ['essai de contrôle'] }); const t = Date.now(), s = await suivre(p, 860000), l = await p.evaluate((n) => window.__VJ.essais.resultats(n), n);
    console.log(`parcours ${n} : ${s && s.fini ? 'fini' : 'PAS FINI'} en ${Math.round((Date.now() - t) / 1000)} s · ${resume(l)}`);
    for (const r of l) if (/introuvable|bloquée|plantage|erreur|temps|sauté|absent/.test(r.etat) || r.constats && r.constats.some((c) => !/image-|noir|sans-|floue/.test(c.type))) console.log('   ', r.m + (r.hash ? '#' + r.hash : ''), '›', r.nom, ':', r.etat, r.texte || '', (r.constats || []).map((c) => c.type + ' ' + c.texte).join(' | ').slice(0, 260));
    await garder(p, n);
  }));
} else if (quoi === 'purge') {
  let rate = 0; const dit = (ok, t) => { if (!ok) rate++; console.log((ok ? 'VU    ' : 'RATÉ  ') + t); };
  const p = await ouvrir(); await attendre(1500);
  /* comme laissé par la version 11 : carnet du robot, ancien journal, réglages et progressions des modules (localStorage et base à eux) */
  const remplir = (serie) => p.evaluate(async (serie) => {
    const ouvre = (n, faire) => new Promise((ok, ko) => { const r = indexedDB.open(n, 1); r.onupgradeneeded = () => faire(r.result); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
    const ecrire = (db, magasin, l) => new Promise((ok) => { const tx = db.transaction(magasin, 'readwrite'); for (const [v, k] of l) k === undefined ? tx.objectStore(magasin).put(v) : tx.objectStore(magasin).put(v, k); tx.oncomplete = ok; });
    const E = await ouvre('voyages-essais', (d) => { d.createObjectStore('cles'); d.createObjectStore('etapes', { keyPath: 'id' }); d.createObjectStore('img', { keyPath: 'id' }); });
    await ecrire(E, 'cles', [[{ fin: 1, version: 'v11' }, 'fait:1'], [{ fin: 2, version: 'v11' }, 'fait:16'], [1, 'repondu:v11|bulles||son|x'], [{ n: 3, i: 4, fini: 0 }, 'serie'], [{ 'fracas:progres': 'ancien', 'jeu:reglage': 'ancien' }, 'reglages']]);
    await ecrire(E, 'etapes', [[{ id: 'p01/000' }]]); await ecrire(E, 'img', [[{ id: 'p01/000-1' }]]); E.close();
    const J = await ouvre('voyages-journal', (d) => { d.createObjectStore('visites', { keyPath: 'vid' }); d.createObjectStore('ev', { keyPath: 'id' }); d.createObjectStore('img', { keyPath: 'id' }); });
    await ecrire(J, 'visites', [[{ vid: 'v11-visite', module: 'x', debut: 1, fin: 2, contexte: {}, mesures: {} }]]); await ecrire(J, 'ev', [[{ id: 'v11-ev', at: 1 }]]); await ecrire(J, 'img', [[{ id: 'v11-img', t: 1 }]]); J.close();
    const M = await ouvre('creations-d-un-module', (d) => d.createObjectStore('o')); await ecrire(M, 'o', [['mon dessin', 'k']]); M.close();
    localStorage.setItem('fracas:progres', 'niveau 12'); localStorage.setItem('jeu:reglage', 'son coupé'); localStorage.setItem('voyages-journal:pastille', '{"x":1}'); localStorage.setItem('voyages-journal:questions', 'non'); localStorage.setItem('voyages-journal:export', '123');
    if (serie) localStorage.setItem('voyages-journal:essais', '1'); else localStorage.removeItem('voyages-journal:essais');
    localStorage.removeItem('voyages-journal:serie');
  }, serie);
  const lire = () => p.evaluate(async () => {
    const tout = (n, magasin) => new Promise((ok) => { const r = indexedDB.open(n); r.onsuccess = () => { const q = r.result.transaction(magasin).objectStore(magasin).getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.map(String)); }; }; });
    return { cles: await tout('voyages-essais', 'cles'), etapes: await tout('voyages-essais', 'etapes'), img: await tout('voyages-essais', 'img'), jv: await tout('voyages-journal', 'visites'), je: await tout('voyages-journal', 'ev'), ji: await tout('voyages-journal', 'img'), mod: await tout('creations-d-un-module', 'o'), ls: Object.assign({}, localStorage) };
  });
  const relancer = async () => { await p.reload(); await p.waitForFunction(() => window.__VJ && window.BT && document.body.classList.contains('pret'), null, { timeout: 60000, polling: 500 }); await attendre(2500); };
  for (const serie of [false, true]) {
    console.log(serie ? '--- une série de la version 11 était restée en route' : '--- aucune série en route');
    await remplir(serie); await relancer(); const e = await lire();
    for (const k of ['fait:1', 'fait:16', 'repondu:v11|bulles||son|x', 'serie', 'reglages']) dit(!e.cles.includes(k), 'effacé : ' + k);
    dit(!e.etapes.length, 'effacées : les étapes (' + e.etapes.length + ')'); dit(!e.img.length, 'effacées : les images des parcours (' + e.img.length + ')');
    dit(!e.jv.includes('v11-visite') && !e.je.includes('v11-ev') && !e.ji.includes('v11-img'), 'effacé : l’ancien journal (restent ' + e.jv.length + ' visite(s) neuves)');
    dit(!e.ls['voyages-journal:essais'] && !e.ls['voyages-journal:export'], 'effacés : la série en route et la date du dernier export');
    dit(e.mod.includes('k'), 'gardées : les créations d’un module (sa base)');
    dit(e.ls['fracas:progres'] === (serie ? 'ancien' : 'niveau 12') && e.ls['jeu:reglage'] === (serie ? 'ancien' : 'son coupé'), serie ? 'réglages rendus tels qu’avant la série (le robot les avait changés)' : 'intacts : progression et réglage des modules');
    dit(e.ls['voyages-journal:pastille'] === '{"x":1}' && e.ls['voyages-journal:questions'] === 'non', 'intacts : la place de la pastille et « sans questions »');
    dit(e.ls['voyages-journal:serie'] === '14', 'numéro de série noté : ' + e.ls['voyages-journal:serie']);
  }
  /* second lancement : rien ne doit disparaître */
  await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('voyages-essais', 1); r.onsuccess = () => { const tx = r.result.transaction(['cles', 'etapes'], 'readwrite'); tx.objectStore('cles').put({ fin: 3 }, 'fait:2'); tx.objectStore('etapes').put({ id: 'p02/000' }); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
  const avant = await lire(); await relancer(); const apres = await lire();
  dit(apres.cles.includes('fait:2') && apres.etapes.includes('p02/000') && avant.jv.every((v) => apres.jv.includes(v)), 'second lancement : rien n’est effacé (' + apres.cles.join(', ') + ')');
  dit(apres.ls['fracas:progres'] === avant.ls['fracas:progres'], 'second lancement : réglages inchangés');
  await lancer(p, 1, {}); await attendre(500);
  console.log(rate ? rate + ' RATÉ' : 'purge : tout est vu'); process.exitCode = rate ? 1 : 0;
} else if (quoi === 'natif') {
  let rate = 0; const dit = (ok, t) => { if (!ok) rate++; console.log((ok ? 'VU    ' : 'RATÉ  ') + t); };
  for (const n of (reste.length ? reste.map(Number) : [3]) /* une séance du robot seul : les consignes attendraient une réponse */) {
    const c = await b.newContext({ viewport: { width: L, height: H }, screen: { width: L, height: H }, hasTouch: true }), p = await c.newPage(), cdp = await c.newCDPSession(p);
    const gestes = []; let file = Promise.resolve(); p.unSeul = (f) => (file = file.then(f, f)); await pontAndroid(c, p, cdp, gestes);
    await p.goto(URL0); await p.waitForFunction(() => window.__VJ && window.BT && document.body.classList.contains('pret'), null, { timeout: 60000, polling: 500 });
    await lancer(p, n, { questions: false, allure: 0.25 });
    const lire = () => p.evaluate(() => ({ robot: window.__surRobot || 0, clics: window.__clics || [] })).catch(() => ({ robot: 0, clics: [] }));
    const centre = (txt) => p.evaluate((txt) => { const h = document.getElementById('ve-hote'), e = h && [...h.shadowRoot.querySelectorAll('button')].find((x) => x.textContent === txt); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, txt).catch(() => null);
    const toucher = (txt, reel) => p.unSeul(async () => { const xy = await centre(txt); if (!xy) return console.log('  ! bouton du robot absent :', txt); /* sa place est lue au moment de toucher : il se déplace */ if (reel) await p.evaluate(() => { window.__reels++; }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: xy[0], y: xy[1], id: 7 }] }); await attendre(70); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await attendre(500); });
    const carte = () => p.evaluate(() => { const h = document.getElementById('ve-hote'), e = h && h.shadowRoot.querySelector('.c h2'); return e ? e.textContent : ''; }).catch(() => '');
    let fait = false, robot = 0, clics = [], essais = {};
    await suivre(p, 600000, async (s) => {
      const l = await lire(); if (!fait) { robot = l.robot; clics = l.clics; }
      if (!fait && s.i >= (Number(process.env.DEPUIS) || 6) && s.enMarche) {
        fait = true; await attendre(400);
        await toucher('Arrêter', false); essais.faux = !(await etat(p)).fini && !(await carte());
        await toucher('Un défaut', false); essais.faux = essais.faux && !(await carte());
        await toucher('Un défaut', true); for (let k = 0; k < 30 && !(essais.carte = await carte()); k++) await attendre(300); // la capture est prise avant la carte (lente en rendu logiciel)
        
        const a = await etat(p), g = gestes.length; await attendre(6000); const z = await etat(p); essais.pause = a.i === z.i && Math.abs(z.actif - a.actif) < 100 && gestes.length === g;
        await toucher('Passer', true); await attendre(5000); const q = await etat(p); essais.reprise = !(await carte()) && (q.actif > z.actif);
        await toucher('Arrêter', true); return true;
      }
    });
    const f = await etat(p), l = await p.evaluate((n) => window.__VJ.essais.resultats(n), n);
    console.log(`parcours ${n} · ${gestes.length} gestes du robot · ${resume(l)}`);
    if (!fait) ({ robot, clics } = await lire());
    dit(robot === 0 && clics.length === 0, 'aucun toucher du robot sur son interface' + (robot ? ' (' + robot + ' : ' + clics.join(', ') + ')' : ''));
    if (!fait) { await c.close(); continue; } // DEPUIS=999 : le parcours entier, sans personne
    dit(!!essais.faux, 'un toucher sur « Arrêter » ou « Un défaut » que le pont n’a pas compté est ignoré');
    dit(essais.carte === 'Qu’as-tu vu ?', 'un vrai doigt sur « Un défaut » ouvre la carte');
    dit(!!essais.pause, 'le parcours est en pause tant que la carte est là (étape, temps, gestes)');
    dit(!!essais.reprise, 'la réponse le fait repartir');
    dit(!!(f && f.fini), 'un vrai doigt sur « Arrêter » arrête');
    await c.close();
  }
  process.exitCode = rate ? 1 : 0;
} else if (quoi === 'pannes') {
  const p = await ouvrir(), n = Number(reste[0] || 3), dit = (ok, t) => console.log((ok ? 'VU    ' : 'RATÉ  ') + t), faits = {};
  await lancer(p, n, { questions: false, allure: 0.4 });
  const cadre = () => p.frames().find((f) => /modules\/(?!journal)[a-z]+\/index/.test(f.url()));
  await suivre(p, 600000, async (s) => {
    if (s.i >= 2 && !faits.gel && cadre()) { faits.gel = s.i; await cadre().evaluate(() => { setTimeout(() => { const f = performance.now() + 4000; while (performance.now() < f) { /* gel */ } }, 30); }).catch(() => {}); }
    else if (s.i >= 4 && !faits.pause && cadre()) { faits.pause = s.i; await p.touchscreen.tap(L * 0.5, H * 0.3); await attendre(700); const q = await etat(p); dit(q && q.pause === 'toucher', 'un toucher de la personne met en pause'); await repondre(p); await attendre(800); const z = await etat(p); dit(z && !z.pause, 'la reprise'); }
    else if (s.i >= 6 && !faits.recharge) { faits.recharge = s.i; await p.reload().catch(() => {}); await attendre(3000); }
    else if (s.i >= 8 && !faits.morte && cadre() && !/ouverture|retour/.test(s.etape)) { /* pendant une scène : entre deux modules, la page morte ne gênerait personne */ faits.morte = s.i; console.log('   page visée', cadre().url().slice(-40), 'étape', s.etape); await cadre().evaluate(() => { location.href = 'about:blank'; }).catch((e) => console.log('  ! page morte non posée', String(e).slice(0, 120))); await attendre(1500); console.log('   cadres après :', p.frames().slice(1).map((f) => f.url().slice(-30)).join(' ')); }
    else if (s.i >= 16 && faits.morte && !faits.arret) { faits.arret = s.i; await p.locator('#ve-hote .b button', { hasText: 'Arrêter' }).tap({ timeout: 5000 }).catch((e) => console.log(String(e).slice(0, 120))); }
  });
  const l = await p.evaluate((n) => window.__VJ.essais.resultats(n), n), s = await etat(p);
  dit(l.some((r) => (r.phases || []).some((q) => q.m && q.m.pire > 3500)), 'le gel de 4 s : ' + l.filter((r) => (r.phases || []).some((q) => q.m && q.m.pire > 3500)).map((r) => r.nom).join(', '));
  dit(l.some((r) => r.etat === 'plantage'), 'le rechargement : ' + l.filter((r) => r.etat === 'plantage').map((r) => r.nom + ', ' + r.texte).join(' ; '));
  console.log('  ', resume(l), 'morte à l’étape', faits.morte);
  dit(l.some((r) => /bloquée|rechargée/.test(r.etat)), 'la page morte (ou réécrite) n’arrête pas le robot : ' + l.filter((r) => /bloquée|rechargée/.test(r.etat)).map((r) => r.nom + ', ' + r.etat + ', ' + r.texte).join(' ; '));
  dit(!!(s && s.fini), 'l’arrêt demandé, étape ' + (s && s.i)); for (const r of l.slice(8, 13)) console.log('  ', r.i, r.op, r.nom, r.etat); await garder(p, n);
}
await b.close();
