/* L'Aquarium des lois minuscules · contrôle de la coquille, des destins, du couvercle, du carnet, du son et du spectacle.
   node voyages/briques/lois/banc.mjs [390x844] [dossier-des-captures] [--sans-spectacle] [--voyage-entier] [--doigt | --sans-doigt]
   Une image noire ou uniforme, dans n'importe quel monde, fait échouer le contrôle. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }

const ICI = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const sansSpectacle = process.argv.includes('--sans-spectacle');
const spectacleEntier = process.argv.includes('--voyage-entier');
const [W, H] = (args[0] || '390x844').split('x').map(Number);
const SORTIE = args[1] || null;
if (SORTIE) fs.mkdirSync(SORTIE, { recursive: true });
const PAGE = 'file://' + path.join(ICI, 'index.html');

const b = await pw.chromium.launch();
const nouvellePage = async () => {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true });
  /* le Chromium sans tête émet parfois un faux « pointermove » en (0, 0) : la coquille l'ignore */
  return p;
};
const p = await nouvellePage();
const erreurs = [], requetes = [];
p.on('pageerror', (e) => erreurs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) requetes.push(r.url()); });
const dodo = (ms, page) => (page || p).waitForTimeout(ms);
let echecs = 0;
const dire = (ok, texte) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + texte); };

/* ce que l'écran montre vraiment, interface et étiquettes cachées : moyenne, écart type, part de points lumineux */
async function lumiere(nom, page) {
  page = page || p;
  const style = await page.addStyleTag({ content: '.ecrin, .lo-destins-voile, .lo-spec-actes, .voy-barre, .voy-titre, .lo-spec-legende, .lo-avis { visibility: hidden !important; }' });
  const png = await page.screenshot(SORTIE ? { path: path.join(SORTIE, nom + '.png') } : {});
  await style.evaluate((n) => n.remove());
  return page.evaluate(async (b64) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = 120; c.height = Math.round(120 * i.height / i.width);
    const g = c.getContext('2d'); g.drawImage(i, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data, n = d.length / 4;
    let s = 0, s2 = 0, clairs = 0;
    for (let k = 0; k < d.length; k += 4) { const y = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; s += y; s2 += y * y; if (y > 70) clairs++; }
    return { moyenne: s / n, ecart: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)), clairs: clairs / n };
  }, png.toString('base64'));
}
const visible = (l) => l.ecart > 4 && l.clairs > 0.003;
const decrire = (l) => 'écart ' + l.ecart.toFixed(1) + ', points clairs ' + (100 * l.clairs).toFixed(1) + ' %';
async function voir(nom, texte, page) {
  let l = await lumiere(nom, page), attente = 0;
  /* un monde peut mettre un moment à s'allumer : on patiente huit secondes au plus, et on le dit */
  while (!visible(l) && attente < 8) { await dodo(1000, page); attente++; l = await lumiere(nom, page); }
  if (attente) texte += ' (après ' + attente + ' s d’attente)';
  /* un banc qui n'a pas pu s'ouvrir affiche un message : lumineux, mais c'est un échec */
  const absent = await (page || p).evaluate(() => [...document.querySelectorAll('.lo-hote:not([hidden]) .lo-bouchon p')].map((e) => e.textContent).join(' '));
  dire(visible(l) && !absent, texte + ' : image visible (' + decrire(l) + ')' + (absent ? ' MAIS ' + absent : ''));
  return l;
}

/* ───────────── au vrai doigt ─────────────
   Aucun bouton n'est actionné par .click() : on vise son centre, on vérifie que c'est bien lui qui est sous le doigt, on tape. */
async function doigt(selecteur, motif, page) {
  page = page || p;
  const v = await page.evaluate(([selecteur, motif]) => {
    const tous = [...document.querySelectorAll(selecteur)].filter((e) => e.getClientRects().length);
    const e = motif ? tous.find((x) => [x.getAttribute('title'), x.getAttribute('aria-label'), x.textContent].some((t) => t && t.trim().startsWith(motif))) : tous[0];
    if (!e) return null;
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
    return { x, y, lui: !!h && (h === e || e.contains(h)), dessus: h ? String(h.getAttribute('class') || h.tagName) : 'rien' };
  }, [selecteur, motif || null]);
  if (!v || !v.lui) { dire(false, 'au doigt : « ' + (motif || selecteur) + ' » ' + (v ? 'est couvert par ' + v.dessus : 'introuvable')); return false; }
  await page.touchscreen.tap(v.x, v.y);
  await dodo(300, page);
  return true;
}
/* tous les boutons à l'écran : visibles, ils sont sous le doigt ; effacés, ils ne prennent rien. Sous une feuille ou le
   voyage, on ne regarde que ce qui est devant. */
async function auditer(etat, page) {
  page = page || p;
  const r = await page.evaluate(() => {
    const devant = document.querySelector('.lo-spec') || document.querySelector('.e-feuille.ouvert') || document;
    const opacite = (e) => { if (getComputedStyle(e).visibility === 'hidden') return 0; let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
    const couverts = [], fantomes = []; let n = 0;
    for (const b of devant.querySelectorAll('button, [role=button], [role=tab], input[type=range]')) {
      const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (r.width < 1 || r.height < 1 || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      let defile = false;       // hors de la partie visible d'une liste : il faut faire défiler
      for (let a = b.parentElement; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (/auto|scroll|hidden/.test(s.overflowX + s.overflowY)) { const q = a.getBoundingClientRect(); if (x < q.left || x > q.right || y < q.top || y > q.bottom) { defile = true; break; } }
      }
      if (defile) continue;
      const h = document.elementFromPoint(x, y), lui = !!h && (h === b || b.contains(h));
      const nom = (b.getAttribute('title') || b.textContent || b.getAttribute('aria-label') || b.getAttribute('class') || '').trim().slice(0, 28);
      if (opacite(b) > 0.05) { n++; if (!lui) couverts.push(nom + ' ← ' + (h ? h.getAttribute('class') || h.tagName : 'rien')); } else if (lui) fantomes.push(nom);
    }
    return { n, couverts, fantomes };
  });
  dire(r.n > 0 && !r.couverts.length && !r.fantomes.length, etat + ' : ' + r.n + ' boutons visibles, chacun sous le doigt'
    + (r.couverts.length ? ' ; COUVERTS : ' + r.couverts.join(' | ') : '') + (r.fantomes.length ? ' ; EFFACÉS MAIS TOUCHABLES : ' + r.fantomes.join(' | ') : ''));
}

if (!process.argv.includes('--sans-doigt')) {
  console.log('au vrai doigt : boutons, onglets, couvercle ouvert');
  const q = await nouvellePage();
  q.on('pageerror', (e) => erreurs.push(e.message));
  await q.goto(PAGE);
  await dodo(3200, q);
  const ou = () => q.evaluate(() => ({ banc: window.__lo.banc, couvercle: window.__lo.couvercle.ouvert, pause: window.__lo.instance.enPause(), g: window.__lo.instance.moteur.generation, feuille: !!document.querySelector('.e-feuille.ouvert'), titre: document.querySelector('.e-feuille.ouvert h2')?.textContent || '', repos: window.__lo.ecrin.racine.classList.contains('repos') }));
  const eveiller = async () => { await q.evaluate(() => window.__lo.ecrin.reveiller()); await dodo(1500, q); };
  await auditer('au repos', q);
  /* toucher l'eau là où dorment les onglets : l'interface se réveille, rien d'effacé ne s'actionne */
  const sous = await q.evaluate(() => { const r = [...document.querySelectorAll('.e-onglet')][4].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await q.touchscreen.tap(sous.x, sous.y); await dodo(1500, q);
  const ev = await ou();
  dire(!ev.repos && ev.banc === 'menagerie' && !ev.feuille, 'au repos, toucher la place d’un onglet effacé réveille sans changer de monde');
  await q.evaluate(() => window.__lo.ecrin.racine.classList.add('repos'));
  await dodo(1500, q);
  await doigt('.lo-poignee', 'Soulever', q); await dodo(1500, q);
  dire((await ou()).couvercle, 'au repos : la poignée soulève le couvercle');
  await auditer('couvercle ouvert', q);
  await doigt('.lo-loi button', 'Refermer', q); await dodo(1500, q);
  dire(!(await ou()).couvercle, '« Refermer » referme le couvercle');
  /* le premier toucher sur l'eau réveille l'interface */
  await q.evaluate(() => window.__lo.ecrin.racine.classList.add('repos'));
  await dodo(1500, q);
  await q.touchscreen.tap(12, H * 0.45); await dodo(1500, q);
  dire(!(await ou()).repos, 'un toucher sur l’eau réveille les onglets et les actions');
  await auditer('éveillé', q);
  /* un onglet touché COUVERCLE OUVERT : le couvercle se ferme et l'on change de monde */
  for (const [nom, id] of [['Jardin', 'jardin'], ['Damier', 'damier'], ['Destins', 'destins'], ['Ménagerie', 'menagerie']]) {
    await eveiller();
    await doigt('.lo-barre .lo-puce', 'Couvercle', q); await dodo(1500, q);
    const avant = await ou();
    await auditer('couvercle ouvert (' + avant.banc + ')', q);
    await doigt('.e-onglet', nom, q); await dodo(1500, q);
    const apres = await ou();
    dire(avant.couvercle && !apres.couvercle && apres.banc === id, 'onglet « ' + nom + ' » touché couvercle ouvert (' + avant.banc + ') : le couvercle se ferme, on arrive au bon monde');
    await eveiller();
    await auditer(id + ' éveillé', q);
    await doigt('.lo-barre .lo-puce', 'Couvercle', q);
    await dodo(2000, q);
    const g0 = (await ou()).g;
    await doigt('.lo-loi button', 'Un pas', q); await dodo(700, q);
    dire((await ou()).g === g0 + 1, id + ' : sous le couvercle, « Un pas » avance d’une génération');
    if (id === 'jardin') {
      const loi = () => q.evaluate(() => window.__lo.instance.moteur.loi().regle);
      const a = await loi(); await doigt('.lo-regle-ligne button:nth-of-type(7)', null, q); await dodo(500, q); const b = await loi();
      await doigt('.lo-regle-ligne button:nth-of-type(7)', null, q);
      dire(a !== b, 'sous le couvercle, un chiffre touché change la loi (' + a + ' → ' + b + ')');
    }
    await doigt('.lo-loi button', 'Refermer', q); await dodo(1200, q);
    await eveiller();
    const p0 = (await ou()).pause;
    await doigt('.lo-barre .lo-puce', p0 ? 'Lecture' : 'Pause', q);
    const p1 = (await ou()).pause;
    await eveiller(); await doigt('.lo-barre .lo-puce', p1 ? 'Lecture' : 'Pause', q);
    dire(p1 !== p0 && (await ou()).pause === p0, id + ' : pause et reprise au doigt');
    await eveiller(); await doigt('.lo-barre .lo-puce', 'Plus', q); await dodo(900, q);
    dire((await ou()).feuille, id + ' : « ⋯ » ouvre les autres commandes');
    await auditer(id + ', feuille « Plus »', q);
    await doigt('.e-feuille.ouvert header button', 'Fermer', q); await dodo(900, q);
  }
  /* dessiner : la colonne d'outils et « Fini » */
  await eveiller(); await doigt('.e-onglet', 'Jardin', q); await dodo(900, q);
  await eveiller(); await doigt('.lo-barre .lo-puce', 'Plus', q); await dodo(900, q);
  await doigt('.lo-menu button', 'Dessiner', q); await dodo(1200, q);
  await eveiller();
  await auditer('jardin, mode dessin', q);
  await doigt('.lo-outils .lo-puce', 'Fini', q); await dodo(900, q);
  dire(await q.evaluate(() => !document.querySelectorAll('.lo-outils .lo-puce').length), '« Fini » range les outils');
  /* copier, puis le carnet, couvercle ouvert compris */
  await eveiller(); await doigt('.lo-barre .lo-puce', 'Copier', q); await dodo(1800, q);
  dire((await ou()).banc === 'destins', '« Copier » au doigt mène aux deux destins');
  await eveiller(); await doigt('.lo-barre .lo-puce', 'Couvercle', q) || await doigt('.lo-barre .lo-puce', 'Couvercle', q); await dodo(1500, q);
  await doigt('.e-onglet', 'Carnet', q); await dodo(1500, q);
  const c = await ou();
  dire(c.feuille && !c.couvercle, 'onglet « Carnet » touché couvercle ouvert : le couvercle se ferme, le carnet s’ouvre');
  await auditer('carnet', q);
  await doigt('.lo-carnet button', 'Garder cette découverte', q); await dodo(1500, q);
  await doigt('.lo-carnet button', 'Circuits', q); await doigt('.lo-carnet button', 'Tout', q);
  await doigt('.lo-depart', 'La constellation', q); await dodo(1500, q);
  dire((await ou()).banc === 'jardin' && !(await ou()).feuille, 'un départ préparé touché au doigt s’ouvre');
  /* le voyage */
  await eveiller(); await doigt('.e-onglet', 'Carnet', q); await dodo(1200, q);
  await doigt('.lo-nuit', null, q); await dodo(2500, q);
  await q.touchscreen.tap(W * 0.5, H * 0.3); await dodo(1200, q);
  await auditer('le voyage', q);
  await doigt('.lo-spec-actes button', 'Acte 3', q); await dodo(1500, q);
  dire(await q.evaluate(() => window.LO.spectacle.enCours && window.LO.spectacle.enCours.acte === 2), 'voyage : le bouton III mène à l’acte III');
  await q.touchscreen.tap(W * 0.5, H * 0.3); await dodo(1200, q);
  await doigt('.voy-barre button', 'Quitter', q); await dodo(1200, q);
  dire(await q.evaluate(() => !document.querySelector('.lo-spec')), 'voyage : « Quitter » ramène au monde');
  await q.close();
}
if (process.argv.includes('--doigt')) { dire(!erreurs.length, 'aucune erreur ' + [...new Set(erreurs)].join(' | ').slice(0, 600)); await b.close(); console.log(echecs ? echecs + ' contrôle(s) raté(s)' : 'tout passe'); process.exit(echecs ? 1 : 0); }

console.log('ouverture et commandes');
await p.goto(PAGE);
await dodo(3000);
const o = await p.evaluate(() => ({ banc: window.__lo.banc, repos: window.__lo.ecrin.racine.classList.contains('repos'), bancs: Object.values(window.LO.bancs).map((x) => x.id), son: window.__lo.son && window.__lo.son.etat() }));
dire(o.banc === 'menagerie' && o.repos, 'au repos : la ménagerie et la seule poignée du couvercle (bancs : ' + o.bancs.join(', ') + ')');
await voir('ouverture', 'ménagerie');
dire(o.son && !o.son.actif && o.son.notes === 0, 'son muet à l’ouverture');
await p.touchscreen.tap(12, H * 0.45);
await dodo(900);
const ui = await p.evaluate(() => {
  const vis = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden');
  return { actions: vis('.lo-barre .lo-puce span').map((e) => e.textContent), outils: vis('.lo-outils .lo-puce').length, temps: vis('.lo-temps').length, onglets: vis('.e-onglet').length, tete: vis('.e-rond, .e-medaillon').length };
});
dire(ui.actions.length <= 3 && !ui.outils && !ui.temps && ui.tete === 0, 'au toucher : ' + ui.onglets + ' onglets, ' + ui.actions.join(' · ') + ' ; ni outils ni ligne du temps');

console.log('destins');
const naissance = await p.evaluate(async () => { window.__lo.copier(); while (window.__lo.banc !== 'destins') await new Promise((r) => setTimeout(r, 30)); await new Promise((r) => setTimeout(r, 120)); return window.__lo.instance.verifier().naissance; });
await dodo(2200);
const apres = await p.evaluate(() => window.__lo.instance.verifier());
dire(naissance < 1 && apres.naissance === 1 && apres.ecart === 0 && apres.type === 'lenia', 'copier : l’aquarium se dédouble (naissance ' + naissance.toFixed(2) + ' → ' + apres.naissance.toFixed(2) + ', ' + apres.type + ', écart ' + apres.ecart + '), deux êtres identiques');
await voir('copie', 'copie');
const departs = await p.evaluate(() => {
  const d = window.__lo.instance, res = { ids: d.prereglages().map((x) => x.id) };
  for (const id of ['papillon', 'guerit', 'raie']) {
    d.appliquer(id);
    const t = [];
    for (const n of id === 'raie' ? [14, 30, 60, 60] : [21, 4, 10, 25, 60, 200]) { d.avancer(n); t.push(d.verifier()); }
    res[id] = t.map((v) => ({ g: v.generation, e: v.ecart, p: v.part }));
  }
  return res;
});
const serie = (id) => departs[id].map((v) => v.e).join(' ');
dire(departs.ids.length === 3, 'trois bifurcations préparées (' + departs.ids.join(', ') + ')');
dire(departs.papillon[4].e > 200, 'une seule cellule : l’écart grandit (' + serie('papillon') + ')');
dire(departs.guerit[0].e > 0 && departs.guerit[5].e === 0, 'l’écart s’éteint (' + serie('guerit') + ')');
dire(departs.raie[3].p > 0.5 && departs.raie[3].p <= 1, 'Lenia, loi changée de 4 % : ' + departs.raie.map((v) => Math.round(v.p * 100) + ' %').join(' → ') + ' de la matière');
await p.evaluate(() => { window.__lo.instance.appliquer('papillon'); });
await dodo(1400);
await p.evaluate(() => window.__lo.instance.avancer(45));
await dodo(900);
await voir('lueur', 'destins (lueur de l’écart)');
const jum = await p.evaluate(() => { const d = window.__lo.instance; d.appliquer('papillon'); d.outil('jumeler'); d.avancer(300); return d.verifier(); });
dire(jum.ecart === 0, 'sans différence, les deux mondes restent identiques au bit près (' + jum.generation + ' générations)');
const temps = await p.evaluate(() => {
  const d = window.__lo.instance, h = window.__lo.historique;
  d.appliquer('papillon'); d.pause(true); h.suivre();
  const lire = () => { d.sonder(10, 100); return Array.from(d.moteur.lire()).join(''); };
  const notes = {};
  for (let i = 0; i < 400; i++) { d.avancer(1); h.suivre(); const g = d.moteur.generation; if (g === 22 || g === 190 || g === 333) notes[g] = lire() + '|' + d.verifier().ecart; }
  const fin = d.moteur.generation, res = [];
  for (const g of [333, 22, 190]) { h.aller(g, true); res.push([g, d.moteur.generation, lire() + '|' + d.verifier().ecart === notes[g], d.verifier().ecart]); }
  h.aller(fin, true);
  return { res, compte: h.compte() };
});
dire(temps.res.every((r) => r[0] === r[1] && r[2]), 'remonter le temps : états identiques aux originaux (' + temps.res.map((r) => 'gén. ' + r[0] + ' écart ' + r[3]).join(', ') + ')');
const canaux = await p.evaluate(async () => {
  window.__lo.ouvrir('menagerie'); const m = window.__lo.instance;
  if (!m.prereglages().some((x) => x.id === 'cuve')) return null;
  m.appliquer('cuve'); await new Promise((r) => setTimeout(r, 400)); m.pause(true);
  window.__lo.copier(); await new Promise((r) => setTimeout(r, 1500));
  const d = window.__lo.instance; d.pause(true);
  const n = d.moteur.canaux, l = d.moteur.l;
  const avant = d.verifier().ecart;
  /* on touche le DERNIER canal seulement, là où il a de la matière */
  let x = 0, y = 0, fort = 0;
  d.sonder(10, 100);
  const v = d.moteur.lire(0, 0, l, d.moteur.h, n - 1);
  for (let i = 0; i < v.length; i++) if (v[i] > fort) { fort = v[i]; x = i % l; y = (i / l) | 0; }
  const e = d.ecran(x, y, 'a'), r = document.querySelector('.lo-hote:not([hidden])').getBoundingClientRect();
  return { n, avant, x: r.left + e.px + e.cote / 2, y: r.top + e.py + e.cote / 2 };
});
if (canaux) {
  await p.waitForFunction(() => window.__lo.instance.verifier().naissance === 1, null, { timeout: 60000 });   // toucher après le dédoublement
  await p.touchscreen.tap(canaux.x, canaux.y);
  await dodo(900);
  const c2 = await p.evaluate(() => window.__lo.instance.verifier());
  dire(canaux.n > 1 && canaux.avant === 0 && c2.ecart > 0, 'Lenia à ' + canaux.n + ' canaux : une goutte sur le dernier canal compte dans l’écart (' + c2.ecart + ' cases)');
}

console.log('moteurs : vérité d’une cellule et état');
const verite = await p.evaluate(() => {
  const res = {};
  for (const type of ['bs-simple', 'automate']) {
    const M = window.LO.moteurs[type];
    if (!M) continue;
    const gl = document.createElement('canvas').getContext('webgl2');
    const m = M.creer(gl, { l: 64, h: 48 }), a = window.LO.noyau.alea(5), v = new Uint8Array(64 * 48);
    for (let i = 0; i < v.length; i++) v[i] = a() < 0.35 ? 1 : 0;
    m.ecrire(0, 0, 64, 48, v);
    let justes = 0, total = 0;
    for (const regle of ['B3/S23', 'B36/S23', 'B2/S345/C4']) {
      m.regler('regle', regle);
      for (let k = 0; k < 4; k++) {
        const points = [[0, 0], [63, 47]];
        for (let i = 0; i < 20; i++) points.push([(a() * 64) | 0, (a() * 48) | 0]);
        const prevus = points.map(([x, y]) => m.verite(x, y).prochain);
        m.pas(1);
        points.forEach(([x, y], i) => { total++; if (m.lire(x, y, 1, 1)[0] === prevus[i]) justes++; });
      }
    }
    const e = JSON.parse(JSON.stringify(m.etat())), n = M.creer(gl, {});
    n.restaurer(e); m.pas(50); n.pas(50);
    const x = m.lire(), y = n.lire();
    res[type] = { justes, total, pareils: m.generation === n.generation && x.every((c, i) => c === y[i]) };
    m.detruire(); n.detruire();
  }
  return res;
});
for (const t in verite) dire(verite[t].justes === verite[t].total && verite[t].pareils, t + ' : prochain = pas(1) ' + verite[t].justes + '/' + verite[t].total + ', état JSON → même suite');

console.log('jardin, damier, couvercle');
await p.evaluate(() => { window.__lo.ecrin.reveiller(); window.__lo.ouvrir('jardin'); });
await dodo(1500);
await voir('jardin', 'jardin');
await p.evaluate(() => window.__lo.dessiner(true));
await dodo(500);
const dessin = await p.evaluate(() => { const n = document.querySelectorAll('.lo-outils .lo-puce').length; window.__lo.dessiner(false); return [n, document.querySelectorAll('.lo-outils .lo-puce').length]; });
dire(dessin[0] > 2 && dessin[1] === 0, '« Dessiner » sort la colonne d’outils (' + dessin[0] + '), « Fini » la range');
await p.evaluate(() => window.__lo.couvercle.ouvrir());
await dodo(2400);
const c = await p.evaluate(() => {
  const i = window.__lo.instance, allume = [...document.querySelectorAll('.lo-vois:not(.lo-issue) span')].filter((s, k) => k !== 4 && s.classList.contains('vive')).length;
  return { pause: i.enPause(), compte: document.querySelector('.lo-compte')?.textContent || '', allume, dit: document.querySelector('.lo-loi .lo-dit')?.textContent || '', repere: !document.querySelector('.lo-repere').hidden };
});
if (SORTIE) await p.screenshot({ path: path.join(SORTIE, 'couvercle.png') });
dire(c.pause && c.repere && c.compte.startsWith(String(c.allume)), 'couvercle : monde en pause, cellule encadrée, « ' + c.compte + ' » → « ' + c.dit + ' »');
const regle = () => p.evaluate(() => window.__lo.instance.moteur.loi().regle);
const loi = { avant: await regle() };
await doigt('.lo-regle-ligne button:nth-of-type(7)'); loi.apres = await regle();
await doigt('.lo-regle-ligne button:nth-of-type(7)');
dire(loi.avant !== loi.apres && /B36/.test(loi.apres), 'couvercle : toucher un chiffre change la loi (' + loi.avant + ' → ' + loi.apres + ')');
const retour = await p.evaluate(() => [window.voyagesBack(), window.__lo.couvercle.ouvert, window.__lo.instance.enPause(), window.voyagesBack()]);
dire(retour[0] === true && !retour[1] && !retour[2] && retour[3] === false, 'retour : ferme le couvercle, puis laisse la main');
await p.evaluate(() => window.__lo.ouvrir('damier'));
await dodo(1500);
await voir('damier', 'damier');

console.log('carnet');
const garde = await p.evaluate(async () => {
  window.__lo.ouvrir('jardin'); const j = window.__lo.instance; j.pause(true);
  const source = Array.from(j.moteur.lire()).join(''), g = j.moteur.generation;
  const K = window.LO.carnet.coffre();
  for (const x of await K.liste()) await K.supprimer(x.id);
  await window.LO.carnet.garder(window.__lo.app);
  const l = await K.liste();
  j.appliquer('constellation'); j.avancer(30);
  window.LO.carnet.ouvrir(window.__lo.app);
  await new Promise((r) => setTimeout(r, 900));
  return { n: l.length, image: !!(l[0] && l[0].vignette), source, g };
});
await doigt('.lo-fiche-voir'); await dodo(300);
Object.assign(garde, await p.evaluate(([source, g]) => {
  const k = window.__lo.instance; k.pause(true);
  const retrouve = k.moteur.generation >= g && k.moteur.generation < g + 8;
  return { retrouve, pareil: k.moteur.generation === g ? Array.from(k.moteur.lire()).join('') === source : null };
}, [garde.source, garde.g]));
dire(garde.n === 1 && garde.image && garde.retrouve && garde.pareil !== false, 'carnet : garder (avec image) puis reprendre d’un toucher' + (garde.pareil ? ', état identique' : ''));
await p.evaluate(() => { window.__lo.ecrin.reveiller(); window.LO.carnet.ouvrir(window.__lo.app); });
await dodo(1500);
/* les vignettes sont cuites d'avance : toutes là, et aucune noire, sans attendre */
/* la page de travail est lue en file:// : les pixels sont relus depuis les fichiers eux-mêmes */
const images = Object.fromEntries(fs.readdirSync(path.join(ICI, 'images')).map((f) => [f, fs.readFileSync(path.join(ICI, 'images', f)).toString('base64')]));
const cartes = await p.evaluate(async (images) => {
  const imgs = [...document.querySelectorAll('.lo-carnet .lo-depart img')];
  let pretes = 0; const noires = [];
  for (const vue of imgs) {
    let i = vue;
    try {
      await vue.decode();
      const src = vue.getAttribute('src');
      if (!src.startsWith('data:')) { i = new Image(); i.src = 'data:image/webp;base64,' + images[src.split('/').pop()]; await i.decode(); }
    } catch (e) { noires.push('illisible'); continue; }
    const c = document.createElement('canvas'); c.width = 60; c.height = 45; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 60, 45);
    const d = g.getImageData(0, 0, 60, 45).data; let clairs = 0;
    for (let k = 0; k < d.length; k += 4) if (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2] > 60) clairs++;
    if (i.naturalWidth === 300 && clairs > 8) pretes++; else noires.push(vue.parentElement.textContent);
  }
  return { n: document.querySelectorAll('.lo-carnet .lo-depart').length, pretes, noires, nuit: !!document.querySelector('.lo-nuit') };
}, images);
if (SORTIE) await p.screenshot({ path: path.join(SORTIE, 'carnet.png') });
dire(cartes.n === 21 && cartes.pretes === 21 && cartes.nuit, 'carnet : ' + cartes.n + ' départs préparés, ' + cartes.pretes + ' vignettes lisibles dès l’ouverture' + (cartes.noires.length ? ' (noires : ' + cartes.noires.join(', ') + ')' : '') + ', le voyage en tête');
await p.evaluate(() => window.__lo.ecrin.fermerFeuille());

console.log('greffon');
await p.evaluate(() => { window.__lo.ecrin.fermerFeuille(); window.__lo.ouvrir('menagerie').inst.appliquer('raie'); window.__lo.instance.pause(false); window.__lo.ecrin.reveiller(); window.__lo.dessiner(true); window.__lo.instance.outil('greffon'); });
await dodo(3500);
/* au doigt : toucher la forme ouvre sa feuille, et elle reste ouverte */
const forme = await p.evaluate(() => { const i = window.__lo.instance, e = i.etres()[0]; return e ? i.ecran(e.x, e.y) : null; });
if (forme) await p.touchscreen.tap(forme.px, forme.py);
await dodo(7000);
const tenue = await p.evaluate(() => ({ feuille: !!document.querySelector('.e-feuille.ouvert'), secours: !!document.querySelector('.lo-secours'), toast: document.querySelector('.e-toast').textContent }));
dire(tenue.feuille && !tenue.secours, 'greffon au doigt : la feuille reste ouverte, sans fausse alerte d’image noire (' + JSON.stringify(Object.assign(tenue, { forme: !!forme })) + ')');
await p.evaluate(() => window.__lo.ecrin.fermerFeuille());
await dodo(2500);
await voir('apres-greffon', 'greffon : la feuille refermée, l’eau se redessine');
await p.evaluate(() => window.__lo.dessiner(false));
const greffe = await p.evaluate(async () => {
  const K = window.LO.carnet.coffre(), avant = (await K.liste()).length;
  await window.LO.carnet.greffer(window.__lo.app);
  const l = await K.liste();
  if (l.length !== avant + 1) return { ok: false };
  const f = await K.lire(l[0].id), g = f.donnees.greffon;
  window.__lo.instance.ouvrirGreffon(g);
  await new Promise((r) => setTimeout(r, 2500));
  const feuille = document.querySelector('.e-feuille.ouvert');
  return { ok: true, cote: g.cote, boutons: feuille ? [...feuille.querySelectorAll('.lo-puce')].map((b) => b.textContent) : [] };
});
if (SORTIE) await p.screenshot({ path: path.join(SORTIE, 'greffon.png') });
dire(greffe.ok && greffe.boutons.length >= 3, 'greffon : recueilli dans le carnet (' + greffe.cote + ' cellules), sa feuille s’ouvre dans la coquille (' + (greffe.boutons || []).join(' · ') + ')');
await p.evaluate(() => window.__lo.ecrin.fermerFeuille());
await dodo(1500);

console.log('son');
await p.evaluate(() => { window.__lo.ecrin.reveiller(); window.__lo.ouvrir('jardin'); window.__lo.instance.appliquer('ballet'); window.__lo.instance.pause(false); });
await p.evaluate(() => window.__lo.ecrin.reveiller());
await dodo(1200);
await doigt('.lo-barre .lo-puce', 'Plus');
await dodo(700);
await doigt('.lo-menu button', 'Son');
await dodo(6000);
const son = await p.evaluate(() => window.__lo.son.etat());
dire(son.actif && son.notes > 2 && son.voix <= son.max, 'son allumé : ' + son.notes + ' notes nées sur la ligne de lecture, ' + son.voix + ' voix sur ' + son.max);
await p.evaluate(() => window.__lo.son.basculer());

console.log('perte de contexte et photo');
await p.evaluate(() => { window.__lo.ouvrir('destins').inst.appliquer('papillon'); });
await dodo(2000);
const perte = await p.evaluate(async () => {
  const d = window.__lo.instance; d.pause(true);
  await new Promise((r) => setTimeout(r, 3500));
  d.sonder(10, 100);
  const avant = Array.from(d.moteur.lire()).join(''), toile = document.querySelector('.lo-hote:not([hidden]) canvas');
  const ext = toile.getContext('webgl2').getExtension('WEBGL_lose_context');
  ext.loseContext(); await new Promise((r) => setTimeout(r, 500)); ext.restoreContext(); await new Promise((r) => setTimeout(r, 900));
  d.sonder(10, 100);
  return Array.from(d.moteur.lire()).join('') === avant;
});
dire(perte, 'perte de contexte : les destins retrouvent leur état');
const cliche = await p.evaluate(async () => {
  const c2 = await window.__lo.instance.photo(640), d = c2.getContext('2d').getImageData(0, 0, c2.width, c2.height).data;
  let clairs = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 120) clairs++;
  return { l: c2.width, h: c2.height, clairs };
});
dire(cliche.l === 640 && cliche.clairs > 200, 'photo : ' + cliche.l + '×' + cliche.h + ', ' + cliche.clairs + ' points lumineux');

if (spectacleEntier) {
  console.log('le voyage entier, en accéléré');
  await p.evaluate(() => {
    /* compter les textures et les tampons vivants : la mémoire de la carte ne doit pas grimper d'un tour à l'autre */
    const P = WebGL2RenderingContext.prototype;
    window.__gl = { textures: 0, tampons: 0, cibles: 0 };
    for (const [cree, ote, nom] of [['createTexture', 'deleteTexture', 'textures'], ['createBuffer', 'deleteBuffer', 'tampons'], ['createFramebuffer', 'deleteFramebuffer', 'cibles']]) {
      const c = P[cree], d = P[ote];
      P[cree] = function () { if (this.canvas.closest('.lo-spec') && !this.canvas.closest('.lo-spec-banc')) window.__gl[nom]++; return c.apply(this, arguments); };
      P[ote] = function (o) { if (o && this.canvas.closest('.lo-spec') && !this.canvas.closest('.lo-spec-banc')) window.__gl[nom]--; return d.call(this, o); };
    }
    window.LO.spectacle.lancer(window.__lo.app);
  });
  const durees = await p.evaluate(() => window.LO.spectacle.ACTES.map((a) => a.duree));
  const releves = [];
  for (let tour = 0; tour < 2; tour++) {
    for (let i = 0; i < durees.length; i++) {
      /* un instant toutes les trente secondes ; au second tour, seulement le montage des actes (mémoire) */
      let t = 8, precedente = null;
      await p.evaluate(([i, t]) => { window.LO.spectacle.enCours.porter(i, t); }, [i, t]);
      if (tour) continue;
      const notes = [];
      while (true) {
        await dodo(250);
        const png = await p.screenshot(SORTIE ? { path: path.join(SORTIE, 'voyage-' + (i + 1) + '-' + String(Math.round(t)).padStart(3, '0') + '.png') } : {});
        const m = await p.evaluate(async ([a, b]) => {
          const lire = async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 96; c.height = Math.round(96 * i.height / i.width); const g = c.getContext('2d'); g.drawImage(i, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; };
          const d = await lire(a), e = b ? await lire(b) : null;
          let s = 0, s2 = 0, clairs = 0, diff = 0; const n = d.length / 4;
          for (let k = 0; k < d.length; k += 4) { const y = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; s += y; s2 += y * y; if (y > 70) clairs++; if (e) diff += Math.abs(d[k] - e[k]) + Math.abs(d[k + 1] - e[k + 1]) + Math.abs(d[k + 2] - e[k + 2]); }
          return { ecart: Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)), clairs: clairs / n, diff: e ? diff / (3 * n) : null };
        }, [png.toString('base64'), precedente]);
        precedente = png.toString('base64');
        notes.push({ t, ...m });
        if (t + 30 > durees[i] - 2) break;
        await p.evaluate(() => window.LO.spectacle.enCours.poursuivre(30));
        t += 30;
      }
      const noirs = notes.filter((n) => !visible(n)), figes = notes.filter((n) => n.diff !== null && n.diff < 0.8);
      dire(!noirs.length && !figes.length, 'acte ' + (i + 1) + ' : ' + notes.length + ' instants à 30 s d’écart, jamais noir' + (noirs.length ? ' (NOIR à ' + noirs.map((n) => n.t + ' s').join(', ') + ')' : '') + ', toujours différents (' + notes.slice(1).map((n) => n.diff.toFixed(1)).join(' ') + ')' + (figes.length ? ' FIGÉ à ' + figes.map((n) => n.t + ' s').join(', ') : ''));
    }
    releves.push(await p.evaluate(() => Object.assign({ tas: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0 }, window.__gl)));
  }
  const [a, z] = releves;
  dire(z.textures <= a.textures + 2 && z.tampons <= a.tampons + 2 && z.cibles <= a.cibles + 2 && z.tas <= a.tas * 1.5 + 60, 'mémoire stable après avoir remonté les six actes : textures ' + a.textures + ' → ' + z.textures + ', tampons ' + a.tampons + ' → ' + z.tampons + ', cibles ' + a.cibles + ' → ' + z.cibles + ', tas ' + a.tas + ' → ' + z.tas + ' Mo');
  await p.evaluate(async () => { window.voyagesBack(); await new Promise((r) => setTimeout(r, 600)); });
}

if (!sansSpectacle) {
  console.log('le grand aquarium de nuit');
  const spec = await p.evaluate(() => { window.LO.spectacle.lancer(window.__lo.app); return { duree: window.LO.spectacle.duree, n: window.LO.spectacle.ACTES.length, barre: !!document.querySelector('.voy-barre:not([hidden])') }; });
  dire(spec.n === 6 && spec.duree >= 600 && spec.duree <= 720 && spec.barre, spec.n + ' actes, ' + (spec.duree / 60).toFixed(1) + ' min, barre de voyage');
  for (let i = 0; i < spec.n; i++) {
    const r = await p.evaluate((i) => window.LO.spectacle.controle(i), i);
    dire(r.ok, 'acte ' + (i + 1) + ' « ' + r.titre + ' » à ' + r.t + ' s : ' + r.quoi);
    await dodo(400);
    await voir('acte' + (i + 1), 'acte ' + (i + 1));
  }
  const fin = await p.evaluate(async () => { window.voyagesBack(); await new Promise((r) => setTimeout(r, 600)); return { parti: !document.querySelector('.lo-spec'), banc: window.__lo.banc }; });
  dire(fin.parti, 'retour : quitte le voyage, on retrouve le monde');
}

/* ───────────── contrôle final ───────────── */
console.log('toucher, puis vingt secondes sans rien faire : rien ne disparaît');
for (const id of ['menagerie', 'jardin', 'damier', 'destins']) {
  await p.evaluate((id) => {
    window.__lo.ecrin.fermerFeuille(); window.__lo.ouvrir(id);
    const i = window.__lo.instance;
    i.appliquer({ menagerie: 'raie', jardin: 'archipels', damier: 'ville', destins: 'papillon' }[id]); i.pause(false);
  }, id);
  await dodo(1200);
  await p.touchscreen.tap(W * 0.5, H * 0.42);
  await dodo(1500);
  await p.evaluate(() => window.__lo.ecrin.fermerFeuille());
  const l1 = await lumiere('repos-' + id + '-avant'), m1 = await p.evaluate(() => window.__lo.instance.moteur.masse());
  await dodo(20000);
  const l2 = await lumiere('repos-' + id + '-apres'), m2 = await p.evaluate(() => window.__lo.instance.moteur.masse());
  const tient = visible(l2) && l2.clairs > 0.3 * l1.clairs && m2 > 0.4 * m1;
  dire(tient, id + ' : 20 s après un toucher, tout est là (points clairs ' + (100 * l1.clairs).toFixed(1) + ' → ' + (100 * l2.clairs).toFixed(1) + ' %, matière ' + Math.round(m1) + ' → ' + Math.round(m2) + ')');
}

console.log('retour dans le temps après un geste, dans chaque monde');
for (const id of ['menagerie', 'jardin', 'damier', 'destins']) {
  const pret = await p.evaluate(async (id) => {
    window.__lo.ecrin.fermerFeuille(); window.__lo.ouvrir(id);
    const i = window.__lo.instance, h = window.__lo.historique;
    i.appliquer({ menagerie: 'orbium', jardin: 'constellation', damier: 'carrousel', destins: 'guerit' }[id]);
    i.pause(true); if (h) { h.vider(); h.suivre(); }
    await new Promise((r) => setTimeout(r, 900));
    window.__empreinte = () => {
      const m = window.__lo.instance.moteur;
      let k = 2166136261;
      const meler = (v) => { for (let j = 0; j < v.length; j++) k = Math.imul(k ^ Math.round(v[j] * 255), 16777619) >>> 0; };
      if (m.canaux > 1) for (let c = 0; c < m.canaux; c++) meler(m.lire(0, 0, m.l, m.h, c)); else meler(m.lire());
      const v = window.__lo.instance.verifier ? window.__lo.instance.verifier() : null;
      return k + (v ? '|' + v.ecart : '');
    };
    /* les destins préparés changent leur cellule à la génération 24 : on relève avant, puis on passe après */
    const [n0, n1] = id === 'destins' ? [12, 24] : [20, 10];
    for (let n = 0; n < n0; n++) { i.avancer(1); h.suivre(); }
    window.__t = { g0: i.moteur.generation, avant: window.__empreinte() };
    for (let n = 0; n < n1; n++) { i.avancer(1); h.suivre(); }
    return true;
  }, id);
  const geste = await p.evaluate(async (id) => {
    const i = window.__lo.instance, r = document.querySelector('.lo-hote:not([hidden])').getBoundingClientRect();
    window.__t.g1 = i.moteur.generation; window.__t.sans = window.__empreinte();
    const ecran = (x, y, c) => { const e = i.ecran(x, y, c); return { x: r.left + e.px + e.cote / 2, y: r.top + e.py + e.cote / 2 }; };
    if (id === 'menagerie') { window.__lo.dessiner(true); i.outil('matiere'); window.__lo.ecrin.fermerFeuille(); return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.3 }; }
    if (id === 'jardin') { window.__lo.dessiner(true); i.outil('pinceau'); const g = i.sonder(r.width * 0.5, r.height * 0.4); return ecran(g.x, g.y); }
    if (id === 'damier') { window.__lo.dessiner(true); i.outil('electron'); }
    /* damier : un fil près du milieu ; destins : une cellule de la copie */
    /* la copie est en bas quand l'écran est debout, à droite quand il est couché */
    const debout = r.height > r.width, l = i.moteur.l, h = i.moteur.h, v = i.moteur.lire();
    const c = id === 'destins' ? i.sonder(r.width * (debout ? 0.5 : 0.74), r.height * (debout ? 0.7 : 0.45)) : i.sonder(r.width * 0.5, r.height * 0.45);
    let cible = { x: c.x, y: c.y };
    if (id === 'damier') { let bd = 1e9; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (v[y * l + x] === 3) { const d = (x - c.x) ** 2 + (y - c.y) ** 2; if (d < bd) { bd = d; cible = { x, y }; } } }
    return ecran(cible.x, cible.y, id === 'destins' ? 'b' : undefined);
  }, id);
  await p.waitForTimeout(400);
  await p.touchscreen.tap(geste.x, geste.y);
  await dodo(900);
  const res = await p.evaluate(async () => {
    window.__lo.ecrin.fermerFeuille();
    const i = window.__lo.instance, h = window.__lo.historique, t = window.__t;
    i.pause(true);
    const apres = window.__empreinte(), g = i.moteur.generation;
    for (let n = 0; n < 40; n++) { i.avancer(1); h.suivre(); }
    const loin = window.__empreinte(), g2 = i.moteur.generation;
    const lire = (gen) => { h.aller(gen, true); return [i.moteur.generation, window.__empreinte()]; };
    const a = lire(g), b = lire(t.g0), c = lire(g2);
    window.__lo.dessiner(false);
    return { g, g2, g0: t.g0, change: apres !== t.sans, a: a[0] === g && a[1] === apres, b: b[0] === t.g0 && b[1] === t.avant, c: c[0] === g2 && c[1] === loin };
  });
  dire(res.change && res.a && res.b && res.c, id + ' : geste à la gén. ' + res.g + (res.change ? '' : ' (SANS EFFET)') + ', puis retour exact après le geste (' + res.a + '), avant le geste (' + res.b + ') et au bout (' + res.c + ')');
}

console.log('export, import et RLE');
const sauvegarde = await p.evaluate(async () => {
  window.__lo.ouvrir('destins'); window.__lo.instance.appliquer('papillon'); window.__lo.instance.pause(true);
  const K = window.LO.carnet.coffre();
  await window.LO.carnet.garder(window.__lo.app);
  const tout = async () => { const l = await K.liste(); return Promise.all(l.map(async (x) => JSON.stringify((await K.lire(x.id)).donnees))); };
  const avant = (await tout()).sort();
  const paquet = await K.paquet();
  for (const x of await K.liste()) await K.supprimer(x.id);
  await K.importer(new File([paquet.texte], paquet.nom, { type: 'application/json' }));
  const apres = (await tout()).sort();
  let refus = '';
  try { await K.importer('{"format":"autre"}'); } catch (e) { refus = e.message; }
  return { n: avant.length, pareil: avant.length === apres.length && avant.every((d, k) => d === apres[k]), ko: Math.round(paquet.texte.length / 1024), nom: paquet.nom, refus };
});
dire(sauvegarde.n >= 2 && sauvegarde.pareil && sauvegarde.refus, 'carnet : ' + sauvegarde.n + ' fiches exportées (' + sauvegarde.nom + ', ' + sauvegarde.ko + ' Ko), effacées puis réimportées à l’identique ; un fichier étranger est refusé');
await p.evaluate(() => { window.__lo.ecrin.reveiller(); window.LO.carnet.ouvrir(window.__lo.app); });
await dodo(900);
const [telecharge] = await Promise.all([
  p.waitForEvent('download', { timeout: 40000 }).catch(() => null),
  doigt('.lo-carnet button', 'Tout exporter')
]);
dire(!!telecharge, 'carnet : « Tout exporter » remet un fichier' + (telecharge ? ' (' + telecharge.suggestedFilename() + ')' : ''));
await p.evaluate(() => window.__lo.ecrin.fermerFeuille());
await dodo(900);
const rle = await p.evaluate(async () => {
  const dodo = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__lo.ouvrir('jardin'); const i = window.__lo.instance; i.appliquer('page'); i.pause(true);
  window.__lo.dessiner(true); i.outil('motif'); await dodo(500);
  const zone = () => document.querySelector('.e-feuille.ouvert textarea');
  if (!zone()) return { ouvert: false };
  zone().value = 'x = 3, y = 3, rule = B3/S23\nbob$2bo$3o!';
  const r = document.querySelector('.lo-hote:not([hidden])').getBoundingClientRect();
  return { ouvert: true, x: r.left + r.width * 0.45, y: r.top + r.height * 0.4 };
});
if (rle.ouvert) { await doigt('.e-feuille.ouvert button', 'Prendre ce motif'); await dodo(600); }
if (rle.ouvert) {
  await p.touchscreen.tap(rle.x, rle.y);
  await dodo(900);
  const posees = await p.evaluate(async () => { const i = window.__lo.instance, n = i.moteur.masse(); i.outil('motif'); await new Promise((r) => setTimeout(r, 500)); return n; });
  await doigt('.e-feuille.ouvert button', 'Écrire ce que je vois');
  const r2 = await p.evaluate((posees) => {
    const texte = document.querySelector('.e-feuille.ouvert textarea').value;
    window.__lo.ecrin.fermerFeuille(); window.__lo.dessiner(false);
    return { posees, texte, relu: texte ? window.LO.rle.lire(texte).cellules.length : 0 };
  }, posees);
  dire(r2.posees === 5 && r2.relu === 5, 'RLE : un planeur collé se pose (' + r2.posees + ' cellules), puis se réécrit (« ' + r2.texte.replace(/\n/g, ' / ') + ' »)');
} else dire(false, 'RLE : la feuille des graines ne s’ouvre pas');

console.log('rotation');
for (const [id, dep] of [['menagerie', 'raie'], ['jardin', 'archipels'], ['damier', 'ville'], ['destins', 'papillon']]) {
  await p.evaluate(([id, dep]) => { window.__lo.ouvrir(id); window.__lo.instance.appliquer(dep); }, [id, dep]);
  await dodo(600);
}
await p.setViewportSize({ width: H, height: W });
await dodo(1500);
for (const id of ['menagerie', 'jardin', 'damier', 'destins']) {
  await p.evaluate((id) => { window.__lo.ouvrir(id); window.__lo.instance.pause(false); }, id);
  await dodo(1800);
  await voir('tourne-' + id, id + ' en ' + H + '×' + W);
}
await p.evaluate(() => { window.__lo.ecrin.reveiller(); });
await dodo(800);
if (SORTIE) await p.screenshot({ path: path.join(SORTIE, 'tourne-commandes.png') });
await p.setViewportSize({ width: W, height: H });
await dodo(1500);
await voir('retourne', 'retour en ' + W + '×' + H);

console.log('dessin refusé par la carte graphique');
const q = await nouvellePage();
await q.addInitScript(() => {
  const s = WebGL2RenderingContext.prototype.shaderSource;
  WebGL2RenderingContext.prototype.shaderSource = function (o, src) { return s.call(this, o, src.includes('uHalo') ? src + '\n#error panne simulee' : src); };
});
await q.goto(PAGE);
await dodo(12000, q);
const panne = await q.evaluate(() => ({ secours: !!document.querySelector('.lo-secours'), avis: document.querySelector('.lo-avis span')?.textContent || '' }));
const lq = await lumiere('panne', q);
dire(panne.secours && lq.ecart > 2.5 && lq.clairs > 0.001, 'nuanceur de la ménagerie cassé exprès : vue de secours visible et annoncée (' + decrire(lq) + ')');
if (SORTIE) await q.screenshot({ path: path.join(SORTIE, 'panne-annoncee.png') });
await q.close();

dire(!(await p.evaluate(() => !!document.querySelector('.lo-secours'))), 'aucune vue de secours déclenchée à tort');
dire(!erreurs.length, 'aucune erreur' + (erreurs.length ? ' : ' + [...new Set(erreurs)].slice(0, 6).join(' | ').slice(0, 900) : ''));
dire(!requetes.length, 'aucune requête réseau');
await b.close();
console.log(echecs ? echecs + ' contrôle(s) raté(s)' : 'tout passe');
process.exit(echecs ? 1 : 0);
