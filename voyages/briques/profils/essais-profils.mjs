/* Voyages · profils · essais du noyau : aucune sauvegarde perdue ni mélangée, quoi qu'il arrive.
     node voyages/briques/profils/essais-profils.mjs [coupures|divers|fichier|suivi|meurtre…]   (sans argument : tout)
   Demande Playwright et son Chromium. Une page minimale en file:// charge pf-garde, pf-noyau et pf-suivi. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ICI = path.dirname(new URL(import.meta.url).pathname);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'voy-profils-'));
const balise = (f) => `<script src="file://${path.join(ICI, f)}"></script>`;
fs.writeFileSync(path.join(T, 'b.html'), `<!doctype html><meta charset="utf-8">${balise('pf-garde.js')}${balise('pf-noyau.js')}<body>boutique</body>`);
fs.writeFileSync(path.join(T, 'm.html'), `<!doctype html><meta charset="utf-8">${balise('pf-garde.js')}<body><button class="go">go</button>${balise('pf-suivi.js')}</body>`);
fs.writeFileSync(path.join(T, 'vide.html'), '<!doctype html><meta charset="utf-8">');
const URL_B = 'file://' + path.join(T, 'b.html'), URL_M = 'file://' + path.join(T, 'm.html'), URL_V = 'file://' + path.join(T, 'vide.html');
const ARGS = ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

let echecs = 0, reussis = 0;
const verifier = (ok, quoi, detail) => { if (process.env.TRACE) console.log('   v', ok, quoi); if (ok) reussis++; else { echecs++; console.log('  ✗ ' + quoi + (detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : '')); } };

/* deux profils aux affaires bien distinctes */
const AFFAIRES = {
  a: { 'voyages.fracas.fait': '["a1","a2"]', 'ecrin:feu': '{"a":1}', 'coffre:ruche/a': '{"cle":"ruche/a","id":"a"}', 'voyages-bac:Mon banc': 'dessin de A é ✨', 'bt.lieux': '["rue"]', 'refuge-vivant.v4': 'A'.repeat(3000) },
  b: { 'voyages.fracas.fait': '["b9"]', 'ecrin:feu': '{"b":2}', 'voyages.patatras.n': '7', 'bt.lieux': '["cave"]', 'herbier.pages': '[1,2,3]' },
};
const APPAREIL = { 'voyages-eau:qualite2:x': '{"n":1}', 'ro-finesse': '{"v":1}', 'voyages-journal:pastille': '1', 'voyages.autorisations.micro': 'oui', 'lucioles-mesures': '{}', 'phare-banc2': '{}' };

async function monde(o = {}) {
  const b = o.browser || (await chromium.launch({ args: ARGS }));
  const c = await b.newContext();
  await c.addInitScript(() => {
    const prep = JSON.parse(sessionStorage.getItem('essai') || '{}');
    if (location.pathname.endsWith('m.html')) return;
    window.PF = { _sansRecharge: true };
    if (prep.decalage) { const n = Date.now.bind(Date); Date.now = () => n() + prep.decalage; }
    if (prep.sansIDB) Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    if (prep.coupe) { let i = 0; window.PF._coupe = () => ++i === prep.coupe; }
  });
  const p = await c.newPage(); const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  return { b, c, p, erreurs };
}
const charger = async (p, prep) => {
  if (process.env.TRACE) console.log('  charger', JSON.stringify(prep||{}));
  if (p.url() === 'about:blank') await p.goto(URL_V);
  await p.evaluate((x) => sessionStorage.setItem('essai', JSON.stringify(x || {})), prep);
  await p.goto(URL_B); await p.evaluate(() => PF.pret.catch(() => {}));   // (la coupure demandée fait échouer le lancement)
};
const profil = (p) => p.evaluate(() => Object.assign({}, ...Object.keys(localStorage).filter(PF._interne.deProfil).map((k) => ({ [k]: localStorage.getItem(k) }))));
const poser = (p, o) => p.evaluate((o) => { for (const k in o) localStorage.setItem(k, o[k]); }, o);
const meme = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const appareilIntact = async (p) => p.evaluate((A) => Object.entries(A).every(([k, v]) => localStorage.getItem(k) === v), APPAREIL);
/* une création dans la base de créations du profil courant (le nom est suffixé par la garde) */
const creerCreation = (p, id, riche) => p.evaluate(async ({ id, riche }) => {
  const d = await new Promise((ok) => { const r = indexedDB.open('voyages-coffre', 1); r.onupgradeneeded = () => { const s = r.result.createObjectStore('creations', { keyPath: 'cle' }); s.createIndex('module', 'module'); }; r.onsuccess = () => ok(r.result); });
  const e = { cle: 'ruche/' + id, id, module: 'ruche', nom: 'Œuvre ' + id, cree: 1, modifie: 2, donnees: JSON.stringify({ id }) };
  if (riche) Object.assign(e, { blob: new Blob([new Uint8Array([0, 1, 2, 255, 128])], { type: 'audio/webm' }), fichier: new File(['abc é'], 'son.txt', { type: 'text/plain', lastModified: 123456 }), ab: new Uint8Array([9, 8, 7]).buffer, f32: new Float32Array([1.5, -0, NaN]), date: new Date(1700000000000), carte: new Map([[1, 'un']]), ens: new Set([2]), u: undefined, inf: -Infinity, piege: { $b: 'pas un blob', ['__proto__x']: 1 } });
  await new Promise((ok) => { const t = d.transaction('creations', 'readwrite'); t.objectStore('creations').put(e); t.oncomplete = ok; }); d.close();
}, { id, riche });
const creations = (p) => p.evaluate(async () => {
  const d = await new Promise((ok) => { const r = indexedDB.open('voyages-coffre', 1); r.onupgradeneeded = () => { const s = r.result.createObjectStore('creations', { keyPath: 'cle' }); s.createIndex('module', 'module'); }; r.onsuccess = () => ok(r.result); });
  const l = await new Promise((ok) => { const q = d.transaction('creations').objectStore('creations').getAllKeys(); q.onsuccess = () => ok(q.result); }); d.close(); return l.join(',');
});

/* l'état de départ : A courant (p1), B à côté, chacun ses clés et sa création */
async function depart(p) {
  if (process.env.TRACE) console.log('  depart');
  await p.goto(URL_V);
  await p.evaluate(async () => { localStorage.clear(); sessionStorage.clear(); for (const d of await indexedDB.databases()) await new Promise((ok) => { const r = indexedDB.deleteDatabase(d.name); r.onsuccess = r.onerror = r.onblocked = ok; }); });
  await poser(p, Object.assign({}, APPAREIL, AFFAIRES.a));
  await charger(p);
  await creerCreation(p, 'deA', true);
  const b = await p.evaluate(() => PF.creer('Bilboquet', { tete: 'hibou' }));
  await p.evaluate((b) => PF.entrer(b), b); await charger(p);
  await poser(p, AFFAIRES.b); await creerCreation(p, 'deB');
  await p.evaluate(() => PF.entrer('p1')); await charger(p);
  return b;
}
/* après n'importe quel accident : on est chez A ou chez B, entièrement, et l'autre est entier aussi */
async function coherent(p, b, ou, o = {}) {
  const c = await p.evaluate(() => ({ c: PF.courant().id, ls: localStorage.getItem('voyages.profils.courant'), t: localStorage.getItem('voyages.profils.echange') }));
  verifier(c.c === c.ls && !c.t, ou + ' : marques d’accord', c);
  const chez = c.c === b ? 'b' : 'a', autre = chez === 'a' ? 'b' : 'a';
  const v = await profil(p); delete v['voyages.profils.courant'];
  verifier(meme(v, AFFAIRES[chez]), ou + ' : clés de ' + chez, Object.keys(v));
  verifier((await creations(p)) === 'ruche/de' + chez.toUpperCase(), ou + ' : créations de ' + chez, await creations(p));
  await p.evaluate((i) => PF.entrer(i), autre === 'b' ? b : 'p1'); await charger(p);
  verifier(meme(await profil(p), AFFAIRES[autre]), ou + ' : clés de ' + autre + ' après échange', Object.keys(await profil(p)));
  verifier((await creations(p)) === 'ruche/de' + autre.toUpperCase(), ou + ' : créations de ' + autre);
  /* (après une mort brutale, les écritures de localStorage pas encore arrivées sur le disque sont perdues, avec ou sans profils) */
  if (!o.sansAppareil) verifier(await appareilIntact(p), ou + ' : clés de l’appareil intactes');
}

const ESSAIS = {
  async coupures() {
    const M = await monde(), p = M.p;
    const b = await depart(p);
    await coherent(p, b, 'sans coupure');
    /* une coupure à chaque étape de l'échange, dans les deux sens */
    for (const sens of ['aller', 'retour']) {
      let n = 1;
      for (; n < 60; n++) {
        await depart(p);
        const b2 = await p.evaluate(() => PF.liste().find((x) => x.nom === 'Bilboquet').id);
        if (sens === 'retour') { await p.evaluate((i) => PF.entrer(i), b2); await charger(p); }
        const r = await p.evaluate(async (vers) => { let i = 0, et = ''; const n = window.__n; PF._coupe = (e) => { if (++i === n) { et = e; return true; } return false; }; try { await PF.entrer(vers); return { fini: true }; } catch (e) { return { coupe: !!e.coupure, et, msg: e.message }; } }, await (async () => { await p.evaluate((n) => (window.__n = n), n); return sens === 'aller' ? b2 : 'p1'; })());
        if (r.fini) break;
        verifier(r.coupe, `${sens} coupure ${n} : coupé`, r);
        await charger(p);
        await coherent(p, b2, `${sens} coupure ${n} (${r.et})`);
      }
      console.log(`  ${sens} : ${n - 1} points de coupure`);
      verifier(n > 15, 'assez de points de coupure', n);
    }
    /* coupures pendant la reprise elle-même */
    let m = 1;
    for (; m < 40; m++) {
      const b2 = await depart(p);
      await p.evaluate(async (vers) => { let i = 0; PF._coupe = () => ++i === 9; try { await PF.entrer(vers); } catch (e) { /* coupé au milieu */ } }, b2);
      await charger(p, { coupe: m });
      const fini = await p.evaluate(async () => !(await PF._interne.lire('etat', 'echange')));
      await charger(p);
      await coherent(p, b2, `reprise coupée ${m}`);
      if (fini) break;
    }
    console.log(`  reprise : ${m} points de coupure`);
    verifier(!M.erreurs.length, 'aucune erreur de page', M.erreurs); await M.b.close();
  },

  async divers() {
    const M = await monde(), p = M.p;
    /* premier lancement : tout ce qui existe va au premier profil, rien ne bouge */
    let b = await depart(p);
    let l = await p.evaluate(() => PF.liste().map((x) => [x.id, x.nom, x.signe]));
    verifier(l.length === 2 && l[0][0] === 'p1' && l[0][1] === 'Visiteur' && l[0][2] === false, 'premier profil créé en silence', l);
    verifier(await p.evaluate(async (b) => (await indexedDB.databases()).map((d) => d.name).includes('voyages-coffre@' + b), b), 'bases du second suffixées');

    /* localStorage plein : la marque ne tient plus, ou l'entrant ne tient pas : rien ne change */
    await p.evaluate((i) => PF.entrer(i), b); await charger(p);
    await poser(p, { 'gros.de.b': 'B'.repeat(900000) });
    await p.evaluate(() => PF.entrer('p1')); await charger(p);
    const rest = await p.evaluate(() => { let n = 0, t = 1 << 22; while (t >= 16) { try { localStorage.setItem('voyages-journal:bourrage' + n, 'x'.repeat(t)); n++; } catch (e) { t >>= 1; } } return n; });
    let r = await p.evaluate(async (b) => { try { await PF.entrer(b); return 'ok'; } catch (e) { return e.message; } }, b);
    verifier(/place/.test(r), 'plein : refus poli', r);
    const v = await profil(p); delete v['voyages.profils.courant'];
    verifier(meme(v, AFFAIRES.a), 'plein : A intact', Object.keys(v));
    verifier(await p.evaluate(async () => PF.courant().id === 'p1' && !(await PF._interne.lire('etat', 'echange'))), 'plein : pas de témoin');
    await p.evaluate((n) => { for (let i = 0; i < n; i++) localStorage.removeItem('voyages-journal:bourrage' + i); }, rest);
    await p.evaluate((i) => PF.entrer(i), b); await charger(p);
    verifier((await profil(p))['gros.de.b'].length === 900000, 'plein : B toujours entier');

    /* la base refuse d'écrire : rien n'est touché */
    b = await depart(p);
    r = await p.evaluate(async (b) => { const f = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'cles') throw new DOMException('plein', 'QuotaExceededError'); return f.apply(this, a); }; try { await PF.entrer(b); return 'ok'; } catch (e) { return e.name; } finally { IDBObjectStore.prototype.put = f; } }, b);
    verifier(r !== 'ok', 'base pleine : refus', r);
    await coherent(p, b, 'base pleine');

    /* photo du profil entrant disparue : on refuse */
    b = await depart(p);
    await p.evaluate((b) => new Promise((ok) => { const r = PFG.ouvrir('voyages-profils'); r.onsuccess = () => { const t = r.result.transaction('cles', 'readwrite'); t.objectStore('cles').delete(b); t.oncomplete = () => { r.result.close(); ok(); }; }; }), b);
    r = await p.evaluate(async (b) => { try { await PF.entrer(b); return 'ok'; } catch (e) { return e.message; } }, b);
    verifier(/introuvable/.test(r), 'photo absente : refus', r);
    verifier(meme(Object.assign(await profil(p)), AFFAIRES.a), 'photo absente : A intact');

    /* localStorage en retard sur le disque (dit encore A, la base dit B) */
    b = await depart(p);
    const avant = await p.evaluate(() => Object.assign({}, localStorage));
    await p.evaluate((i) => PF.entrer(i), b);
    await p.evaluate((a) => { localStorage.clear(); for (const k in a) localStorage.setItem(k, a[k]); }, avant);
    await charger(p);
    await coherent(p, b, 'localStorage en retard');

    /* le disque resté au milieu, ou en retard d'un aller-retour, alors que la base a fini */
    for (const cas of ['milieu', 'aller-retour']) {
      b = await depart(p);
      const vieux = await p.evaluate(() => Object.assign({}, localStorage));
      await p.evaluate((i) => PF.entrer(i), b); await charger(p);
      if (cas === 'aller-retour') { await p.evaluate(() => PF.entrer('p1')); await charger(p); }
      await p.evaluate(([cas, v]) => { if (cas === 'milieu') { localStorage.setItem('voyages.profils.courant', '~'); Object.keys(localStorage).filter(PF._interne.deProfil).slice(0, 2).forEach((k) => localStorage.removeItem(k)); } else { localStorage.clear(); for (const k in v) localStorage.setItem(k, v[k]); localStorage.removeItem('ecrin:feu'); } }, [cas, vieux]);
      await charger(p);
      await coherent(p, b, 'disque ' + cas);
    }

    /* marque perdue mais affaires présentes (restauration d'un essai) */
    b = await depart(p);
    await p.evaluate(() => localStorage.removeItem('voyages.profils.courant'));
    await charger(p);
    await coherent(p, b, 'marque perdue');

    /* série du robot en cours : pas de changement */
    b = await depart(p);
    r = await p.evaluate(async (b) => { localStorage.setItem('voyages-journal:essais', '1'); try { await PF.entrer(b); return 'ok'; } catch (e) { return e.message; } finally { localStorage.removeItem('voyages-journal:essais'); } }, b);
    verifier(/série/.test(r), 'série : refus', r);

    /* deux profils de même nom, suppression, retour, purge */
    b = await depart(p);
    const c = await p.evaluate(() => PF.creer('  bilboquet ', null));
    verifier((await p.evaluate(() => PF.liste().filter((x) => x.nom.toLowerCase() === 'bilboquet').length)) === 2, 'deux mêmes noms');
    verifier((await p.evaluate((b) => PF.jeter(b, 'Bilbo'), b)) === false, 'nom mal recopié : rien');
    verifier((await p.evaluate((b) => PF.jeter(b, 'BILBOQUET'), b)) === true, 'jeté');
    verifier((await p.evaluate(() => [PF.liste().length, PF.corbeille().length, PF.corbeille()[0].reste].join())) === '2,1,30', 'corbeille');
    await charger(p, { decalage: 29 * 86400e3 });
    await p.evaluate((b) => PF.reprendre(b), b);
    await p.evaluate((b) => PF.entrer(b), b); await charger(p);
    verifier(meme(await profil(p), AFFAIRES.b) && (await creations(p)) === 'ruche/deB', 'repris au 29e jour, entier');
    /* suppression du profil courant */
    verifier((await p.evaluate((b) => PF.jeter(b, 'Bilboquet'), b)) === true, 'jeter le courant');
    await charger(p);
    verifier(await p.evaluate((b) => PF.courant().id !== b && !PF.liste().some((x) => x.id === b), b), 'on est passé chez un autre');
    await charger(p, { decalage: 31 * 86400e3 });
    verifier(await p.evaluate(async (b) => !PF.corbeille().length && !(await PF._interne.lire('cles', b)) && !(await indexedDB.databases()).some((d) => d.name.endsWith('@' + b)), b), 'purgé après 30 jours');
    await p.evaluate(() => PF.entrer('p1')); await charger(p);
    verifier(meme(await profil(p), AFFAIRES.a) && (await creations(p)) === 'ruche/deA', 'A intact après la purge de l’autre');
    /* jeter le dernier : un Visiteur tout neuf */
    for (const x of await p.evaluate(() => PF.liste())) if (x.id !== 'p1') { await p.evaluate(([i, n]) => PF.jeter(i, n), [x.id, x.nom]); }
    await p.evaluate(() => PF.jeter('p1', 'visiteur')); await charger(p);
    verifier(await p.evaluate(() => PF.liste().length === 1 && PF.courant().id !== 'p1' && PF.courant().nom === 'Visiteur'), 'dernier jeté : un neuf');
    verifier(Object.keys(await profil(p)).length === 0 && (await creations(p)) === '', 'le neuf est vide');
    await p.evaluate(() => PF.reprendre('p1')); await p.evaluate(() => PF.entrer('p1')); await charger(p);
    verifier(meme(await profil(p), AFFAIRES.a) && (await creations(p)) === 'ruche/deA', 'le premier, repris, retrouve ses noms nus');

    /* sans IndexedDB : un seul profil, rien ne change */
    await depart(p);
    await charger(p, { sansIDB: true });
    r = await p.evaluate(async () => { const o = { n: PF.liste().length, seul: PF.unSeul(), c: PF.courant().id }; try { await PF.creer('x'); o.creer = 'ok'; } catch (e) { o.creer = 'non'; } await PF.ouvertModule('ruche'); await PF.fermeModule(); o.b = (await PF.bilan()).modules.ruche.visites; return o; });
    verifier(r.n === 1 && r.seul && r.creer === 'non' && r.b === 1, 'sans IndexedDB', r);
    verifier(meme(await profil(p), AFFAIRES.a), 'sans IndexedDB : clés intactes');
    verifier(!M.erreurs.length, 'aucune erreur de page', M.erreurs); await M.b.close();
  },

  async fichier() {
    const M = await monde(), p = M.p;
    const b = await depart(p);
    const contenu = () => p.evaluate(async (id) => (await PF.fichier(id)).text(), b);
    await p.evaluate(async (b) => { await PF.noter('cabinet', { x: [1] }, b); }, b);
    const t1 = await p.evaluate(async () => (await PF.fichier('p1')).text());
    const c = await p.evaluate((t) => PF.accueillir(t), t1);
    const t2 = await p.evaluate(async (i) => (await PF.fichier(i)).text(), c.id);
    const n1 = JSON.parse(t1).profil.nom, n2 = JSON.parse(t2).profil.nom;
    verifier(n2 === n1 + ' 2', 'surnom déjà pris : un numéro s’ajoute', [n1, n2]);
    const net = (t) => t.replace(/\n"date": "[^"]*",/, '').replace('"nom":' + JSON.stringify(n2), '"nom":' + JSON.stringify(n1)).replace('"nom": ' + JSON.stringify(n2), '"nom": ' + JSON.stringify(n1));
    verifier(net(t1) === net(t2), 'aller-retour identique octet pour octet', [t1.length, t2.length]);
    verifier(JSON.parse(t1).bases['voyages-coffre'] && !/qualite2|voyages-journal/.test(Object.keys(JSON.parse(t1).cles).join()), 'le fichier a les bases, pas les clés de l’appareil');
    /* les objets reviennent avec leur vraie nature, et les clés octet pour octet */
    await p.evaluate((i) => PF.entrer(i), c.id); await charger(p);
    verifier(meme(await profil(p), AFFAIRES.a), 'clés du profil accueilli');
    const nature = await p.evaluate(async () => { const d = await new Promise((ok) => { const r = indexedDB.open('voyages-coffre'); r.onsuccess = () => ok(r.result); }); const e = await new Promise((ok) => { const q = d.transaction('creations').objectStore('creations').get('ruche/deA'); q.onsuccess = () => ok(q.result); }); const idx = [...d.transaction('creations').objectStore('creations').indexNames]; return [idx.join(), [...new Uint8Array(await e.blob.arrayBuffer())].join(), e.blob.type, e.fichier.name, e.fichier.lastModified, await e.fichier.text(), [...new Uint8Array(e.ab)].join(), e.f32.constructor.name, String(e.f32[2]), Object.is(e.f32[1], -0), +e.date, e.carte.get(1), e.ens.has(2), 'u' in e, String(e.inf), e.piege.$b].join('|'); });
    verifier(nature === 'module|0,1,2,255,128|audio/webm|son.txt|123456|abc é|9,8,7|Float32Array|NaN|true|1700000000000|un|true|true|-Infinity|pas un blob', 'natures retrouvées', nature);
    verifier(await appareilIntact(p), 'appareil intact');
    /* fichiers abîmés ou d'une version future : rien n'est ajouté, rien ne reste */
    const compter = () => p.evaluate(async () => [PF.liste().length, (await indexedDB.databases()).length, (await PF._interne.tout('profils')).length, (await PF._interne.tout('cles')).length].join());
    const avant = await compter();
    const J = JSON.parse(t1);
    const mauvais = [t1.slice(0, t1.length / 2), '', 'null', '[]', '{"format":"voyages-creation"}', JSON.stringify(Object.assign({}, J, { version: 2 })), JSON.stringify(Object.assign({}, J, { version: 'x' })), JSON.stringify(Object.assign({}, J, { cles: { x: 5 } })), JSON.stringify(Object.assign({}, J, { bases: { 'voyages-coffre': { version: 1, magasins: 3 } } })), t1.replace(/"\$t":"Float32Array"/, '"$t":"Function"'),
      JSON.stringify(Object.assign({}, J, { bases: { 'voyages-coffre': { version: 1, magasins: [{ nom: 'm', keyPath: 'cle', entrees: [[1, { sans: 'cle' }]] }] } } }))];
    for (const [i, m] of mauvais.entries()) {
      const r = await p.evaluate(async (t) => { try { await PF.accueillir(t); return 'ok'; } catch (e) { return e.message; } }, m);
      verifier(r !== 'ok' && (i !== 5 || /récente/.test(r)), 'mauvais fichier ' + i + ' refusé', r);
    }
    verifier((await compter()) === avant, 'rien n’est resté des mauvais fichiers', [avant, await compter()]);
    verifier(meme(await profil(p), AFFAIRES.a), 'affaires intactes après les mauvais fichiers');
    /* un fichier qui prétend poser des clés d'appareil ne les pose pas ; une base inconnue est ignorée */
    const d = await p.evaluate((t) => PF.accueillir(t), JSON.stringify(Object.assign({}, J, { cles: { 'voyages-journal:essais': '1', 'voyages.profils.courant': 'p1', 'ecrin:x': '1' }, bases: { 'voyages-profils': J.bases['voyages-coffre'] } })));
    await p.evaluate((i) => PF.entrer(i), d.id); await charger(p);
    verifier(Object.keys(await profil(p)).join() === 'ecrin:x' && (await p.evaluate(() => localStorage.getItem('voyages-journal:essais'))) === null, 'clés d’appareil filtrées');
    /* plus de 50 Mo */
    await p.evaluate(async () => { const d = await new Promise((ok) => { const r = indexedDB.open('voyages-musiques', 1); r.onupgradeneeded = () => r.result.createObjectStore('m', { keyPath: 'cle' }); r.onsuccess = () => ok(r.result); }); await new Promise((ok) => { const t = d.transaction('m', 'readwrite'); t.objectStore('m').put({ cle: 'g', son: new Blob([new Uint8Array(41 * 1048576)]) }); t.oncomplete = ok; }); d.close(); });
    const pese = await p.evaluate((i) => PF.peser(i), d.id);
    verifier(pese.gros && pese.taille > 50 * 1048576, 'avertissement au-delà de 50 Mo', pese);
    verifier(!(await p.evaluate((i) => PF.peser(i), b)).gros, 'petit profil : pas d’avertissement');
    verifier(!M.erreurs.length, 'aucune erreur de page', M.erreurs); await M.b.close();
  },

  async suivi() {
    const M = await monde(), p = M.p;
    const b = await depart(p);
    const def = `PF.module('ruche', { nom: 'Ruche', decouvertes: [{ id: 'x', nom: 'X' }, { id: 'y', nom: 'Y', poids: 3 }], medailles: [{ id: 'm', nom: 'M' }], records: [{ id: 'r', sens: 'moins' }],
      deja(S, lire) { if (lire('voyages.patatras.n') > 3) S.vu('y'); }, async creations(lire, coffre) { return (await coffre.liste('ruche')).map((c) => ({ cle: c.id, nom: c.nom, genre: 'objet', date: c.modifie })); },
      suivre(S) { window.S = S; } });`;
    await p.goto(URL_M); await p.addScriptTag({ content: def }); await p.waitForFunction(() => window.S);
    const r = await p.evaluate(async () => {
      S.vu('x'); S.vu('x'); S.medaille('m'); S.record('r', 12); S.record('r', 30); S.record('r', 8);
      const n = [S.compter('k'), S.compter('k', 4)];
      const o = { f: (a) => a + 1, g: async () => 5 }; let vu = [];
      S.espionner(o, 'f', (ret, args) => vu.push(ret + ':' + args[0])); S.espionner(o, 'g', (v) => vu.push('p' + v)); S.stock('voyages.fracas.', (k, v) => vu.push(k + '=' + v)); S.touche('.go', () => vu.push('clic'));
      o.f(1); await o.g(); localStorage.setItem('voyages.fracas.z', '3'); document.querySelector('.go').click();
      return { n: n.join(), vu: vu.join(), fil: JSON.parse(localStorage.getItem('voyages.profils.fil')).length };
    });
    verifier(r.n === '1,5' && r.vu === '2:1,p5,voyages.fracas.z=3,clic' && r.fil === 3, 'outils de suivi', r);
    await p.goto(URL_B); await p.addScriptTag({ content: def }); await p.evaluate(() => PF.pret);
    let q = await p.evaluate(async () => { const x = await PF.bilan(); return [x.modules.ruche.part, x.total, Object.keys(x.medailles).join(), x.modules.ruche.records.r, x.journal.filter((j) => j.quoi === 'medaille').length, localStorage.getItem('voyages.profils.fil')]; });
    verifier(q[0] === 0.25 && q[1] === 0.25 && q[2] === 'ruche/m' && q[3] === 8 && q[4] === 1 && q[5] === null, 'fil ramassé', q);
    q = await p.evaluate(async (b) => { const x = await PF.bilan(b), c = await PF.creations(b), m = await PF.creations(); return [x.modules.ruche.part, c.map((y) => y.cle).join(), m.map((y) => y.cle).join(), PF.courant().id, PF.rouvrir(c[0])]; }, b);
    verifier(q[0] === 0 && q[1] === 'deB' && q[2] === 'deA' && q[3] === 'p1' && q[4] === false, 'visite d’un autre sans échange', q);
    /* deja, au moment de quitter */
    await p.evaluate((b) => PF.entrer(b), b); await charger(p); await p.addScriptTag({ content: def }); await p.evaluate(() => PF.entrer('p1'));
    await charger(p); await p.addScriptTag({ content: def });
    q = await p.evaluate(async (b) => (await PF.bilan(b)).modules.ruche.part, b);
    verifier(q === 0.75, 'deja appliqué au profil quitté', q);
    /* temps et visites */
    q = await p.evaluate(async () => { PF.ouvertModule('ruche'); await new Promise((o) => setTimeout(o, 1200)); await PF.fermeModule(); const x = await PF.bilan(); return [x.modules.ruche.visites, x.modules.ruche.temps, x.journal.filter((j) => j.quoi === 'module').length]; });
    verifier(q[0] === 1 && q[1] >= 1100 && q[1] < 4000 && q[2] === 1, 'temps et visites', q);
    /* série du robot : rien */
    await p.evaluate(() => localStorage.setItem('voyages-journal:essais', '1'));
    q = await p.evaluate(async () => { PF.ouvertModule('autre'); await PF.fermeModule(); return !!(await PF.bilan()).modules.autre; });
    verifier(q === false, 'série : pas de visite notée', q);
    await p.goto(URL_M); await p.addScriptTag({ content: def }); await p.waitForFunction(() => window.S);
    verifier((await p.evaluate(() => { S.vu('y'); S.compter('k'); return localStorage.getItem('voyages.profils.fil'); })) === null, 'série : rien d’annoncé');
    /* la demande de réouverture, consommée une fois */
    for (const attendu of ['deA', null]) {
      if (attendu) await p.evaluate(() => localStorage.setItem('voyages.profils.demande', JSON.stringify({ module: 'ruche', cle: 'deA', quand: Date.now() })));
      await p.goto(URL_M); await p.addScriptTag({ content: def }); await p.waitForFunction(() => window.S);
      verifier((await p.evaluate(() => S.demande)) === attendu, 'demande ' + attendu);
    }
    /* le fil ne jette rien : 400 découvertes, une médaille d'avant, des records remplacés par le meilleur (dans les deux sens) */
    await p.evaluate(() => { localStorage.removeItem('voyages-journal:essais'); localStorage.removeItem('voyages.profils.fil'); });
    await p.goto(URL_M); await p.addScriptTag({ content: def }); await p.waitForFunction(() => window.S);
    q = await p.evaluate(() => { S.medaille('tot'); for (let i = 0; i < 400; i++) S.vu('v' + i); for (const v of [50, 20, 90]) S.record('r', v); for (const v of [1, 9, 3]) S.record('haut', v);
      const f = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('plein'); }; S.vu('pendant'); Storage.prototype.setItem = f; S.vu('apres');
      const l = JSON.parse(localStorage.getItem('voyages.profils.fil')); return [l.filter((e) => e.t === 'vu').length, l.filter((e) => e.t === 'medaille').length, l.filter((e) => e.t === 'record').map((e) => e.id + '=' + e.v).sort().join()]; });
    verifier(q.join('|') === '402|1|haut=9,r=20', 'fil : rien d’évincé, un record par identifiant, rien de perdu quand le stockage refuse', q);
    /* « coffre:module/id » lu par deja, et le coffre donné en troisième argument */
    await p.goto(URL_B); await p.evaluate(() => PF.pret);
    q = await p.evaluate(async () => {
      const d = await new Promise((ok) => { const r = indexedDB.open('voyages-coffre'); r.onsuccess = () => ok(r.result); });
      await new Promise((ok) => { const t = d.transaction('creations', 'readwrite'); t.objectStore('creations').put({ cle: 'ruche/meta', id: 'meta', module: 'ruche', donnees: '{"n":3}' }); t.oncomplete = ok; }); d.close();
      let vu; PF.module('ruche', { decouvertes: [{ id: 'c' }], async deja(S, lire, coffre) { const e = lire('coffre:ruche/meta'); vu = [e && e.donnees, (await coffre.lire('ruche', 'meta')).donnees.n]; if (e) S.vu('c'); } });
      return [(await PF.bilan()).modules.ruche.part, vu.join()];
    });
    verifier(q.join('|') === '1|{"n":3},3', 'coffre lu par deja', q);
    verifier(!M.erreurs.length, 'aucune erreur de page', M.erreurs); await M.b.close();
  },

  /* le vrai accident : le navigateur est tué (SIGKILL) au milieu d'échanges répétés, puis relancé sur le même dossier */
  async meurtre() {
    const dir = path.join(T, 'prof');
    const lancer = async () => { const c = await chromium.launchPersistentContext(dir, { args: ARGS }); await c.addInitScript(() => { window.PF = { _sansRecharge: true }; }); return { c, p: c.pages()[0] || (await c.newPage()) }; };
    let M = await lancer(), p = M.p;
    const b = await depart(p);
    const gros = (x) => ({ ['gros.' + x]: x.repeat(400000), ...Object.fromEntries(Array.from({ length: 150 }, (_, i) => ['n.' + x + i, x + i])) });
    Object.assign(AFFAIRES.a, gros('a')); Object.assign(AFFAIRES.b, gros('b'));
    await poser(p, gros('a')); await p.evaluate((i) => PF.entrer(i), b); await charger(p); await poser(p, gros('b')); await p.evaluate(() => PF.entrer('p1')); await charger(p);
    await p.waitForTimeout(3000);
    let coupesEnRoute = 0; const N = +process.env.MEURTRES || 12;
    for (let k = 0; k < N; k++) {
      p.evaluate(async (b) => { for (;;) await PF.entrer(PF.courant().id === b ? 'p1' : b); }, b).catch(() => {});
      await p.waitForTimeout(20 + Math.random() * 1200);
      for (const pid of execSync(`pgrep -f -- '--user-data-dir=${dir}' || true`).toString().split('\n').filter(Boolean)) { try { process.kill(+pid, 'SIGKILL'); } catch (e) { /* déjà mort */ } }
      await M.c.close().catch(() => {});
      await new Promise((o) => setTimeout(o, 500));
      for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) fs.rmSync(path.join(dir, f), { force: true });
      M = await lancer(); p = M.p; await p.goto(URL_V);
      const t = await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('voyages-profils'); r.onsuccess = () => { const q = r.result.transaction('etat').objectStore('etat').get('echange'); q.onsuccess = () => { r.result.close(); ok(!!q.result || localStorage.getItem('voyages.profils.courant') === '~'); }; }; })); if (t) coupesEnRoute++;
      await charger(p);
      await coherent(p, b, 'meurtre ' + k, { sansAppareil: true });
    }
    console.log(`  meurtre : ${N} morts brutales, ${coupesEnRoute} en plein échange (témoin en base ou disque au milieu)`);
    await M.c.close();
  },
};

const voulus = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ESSAIS);
for (const nom of voulus) {
  const avant = echecs, t = Date.now();
  console.log('· ' + nom);
  try { await ESSAIS[nom](); } catch (e) { echecs++; console.log('  ✗ essai interrompu : ' + e.stack); }
  console.log(`  ${echecs === avant ? 'bon' : 'ÉCHEC'} (${Math.round((Date.now() - t) / 1000)} s)`);
}
fs.rmSync(T, { recursive: true, force: true });
console.log(`${reussis} vérifications réussies, ${echecs} échecs`);
process.exit(echecs ? 1 : 0);
