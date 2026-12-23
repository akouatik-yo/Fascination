/* Le Tisserand du chaos · contrôle de la coquille, au doigt, en moins de trois minutes (après construire.mjs).
   node voyages/briques/chaos/banc.mjs [390x844] [dossier-des-captures] [--bancs=tailleur,turing] [--long]
   Version courte : petit écran, qualité Éco, boucle gelée (on ne dessine que les images qu'on regarde).
   La version longue (banc-long.mjs) : boucle vivante, les douze compositions et tous les plans du défilé. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname);
const LONG = process.argv.includes('--long');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [W, H] = (args[0] || (LONG ? '390x844' : '360x640')).split('x').map(Number);
const SORTIE = args[1] || null;
if (SORTIE) fs.mkdirSync(SORTIE, { recursive: true });
const TOUS = { 'deux-fils': 'Les fils', voliere: 'Les fils', dentelle: 'Les fils', traversees: 'La feuille', couplage: 'La feuille', tailleur: 'Les étoffes', turing: 'Les étoffes' };
const NOMS = { 'deux-fils': 'Deux fils', voliere: 'La volière', dentelle: 'La dentelle', traversees: 'Les traversées', couplage: 'Le couplage', tailleur: 'Le tailleur', turing: 'Deux cuves' };
const choix = (process.argv.find((a) => a.startsWith('--bancs=')) || '').slice(8);
const BANCS = choix ? choix.split(',') : Object.keys(TOUS);
const t0 = Date.now();
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: true });
if (!LONG) await p.addInitScript(() => { try { localStorage.setItem('ecrin:chaos', JSON.stringify({ qualite: 'eco' })); } catch (e) { /* */ } });
const erreurs = [], reseau = [];
p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /Feedback loop|INVALID_/.test(m.text())) erreurs.push(m.text()); });
p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) reseau.push(r.url()); });
let echecs = 0, avant = Date.now(); const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t + '  (' + ((Date.now() - avant) / 1000).toFixed(0) + ' s)'); avant = Date.now(); };
await p.goto('file://' + path.join(ICI, 'index.html'));
await p.waitForFunction(() => window.__ch, null, { timeout: 90000 });
const geler = () => (LONG ? null : p.evaluate(() => window.__ch.geler(true)));
await geler();
const image = () => p.evaluate((long) => new Promise((ok) => { if (!long) for (let k = 0; k < 8; k++) window.__ch.dessiner(0.2); /* les fondus d’arrivée avancent avec le temps */ requestAnimationFrame(() => requestAnimationFrame(ok)); }), LONG);
const voir = async (nom) => {
  if (LONG) await p.waitForTimeout(1200);
  await image();
  const png = await p.screenshot(SORTIE ? { path: path.join(SORTIE, nom + '.png') } : {});
  return p.evaluate(async (b64) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = 60; c.height = 120; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 60, 120);
    const d = g.getImageData(0, 0, 60, 120).data; let s = 0, s2 = 0;
    for (let k = 0; k < d.length; k += 4) { const y = 0.21 * d[k] + 0.72 * d[k + 1] + 0.07 * d[k + 2]; s += y; s2 += y * y; }
    const n = d.length / 4; return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
  }, png.toString('base64'));
};
/* au vrai doigt : le bouton doit être sous le doigt */
const taper = async (debut) => {
  await p.waitForTimeout(100);
  const v = await p.evaluate((debut) => {
    const e = [...document.querySelectorAll('button')].find((x) => x.getClientRects().length && ((x.getAttribute('aria-label') || '').startsWith(debut) || x.textContent.trim().startsWith(debut)) && !x.closest('.e-feuille:not(.ouvert)'));
    if (!e) return null;
    e.scrollIntoView({ block: 'nearest' });
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
    return { x, y, lui: e === h || e.contains(h), dessus: h ? (h.className + ' ' + h.tagName + ' | ' + document.querySelector('.ecrin').className) : 'rien' };
  }, debut);
  if (!v || !v.lui) { dire(false, 'au doigt : « ' + debut + ' » ' + (v ? 'couvert par ' + v.dessus : 'introuvable')); return false; }
  await p.touchscreen.tap(v.x, v.y); await p.waitForTimeout(550); return true;   // le temps qu'une feuille finisse de glisser
};
const reveiller = async () => { await p.mouse.move(2, H / 2); await p.mouse.move(3, H / 2 + 2); await p.evaluate(() => window.__ch.E.reveiller()); await p.waitForTimeout(150); };
/* les commandes tiennent en une rangée, dans l'écran */
const uneRangee = () => p.evaluate(() => {
  const b = [...document.querySelectorAll('.ch-rang button')].map((e) => e.getBoundingClientRect());
  return b.length > 0 && Math.max(...b.map((r) => r.top)) - Math.min(...b.map((r) => r.top)) < 12 && b.every((r) => r.left >= 0 && r.right <= innerWidth);
});

dire(await voir('ouverture') > 6, 'ouverture visible (' + (await p.evaluate(() => window.__ch.id)) + ')');
for (const banc of BANCS) {
  await reveiller();
  if (await p.evaluate(() => window.__ch.id) !== banc) {
    await taper(TOUS[banc]);
    if (await p.evaluate(() => window.__ch.id) !== banc) { await taper('Changer d’expérience'); await taper(NOMS[banc]); }
  }
  const ici = await p.evaluate(() => ({ id: window.__ch.id, bouchon: !!window.__ch.instance.bouchon }));
  const vu = await voir(banc);
  dire(ici.id === banc && !ici.bouchon && vu > 4, banc + ' : ouvert au doigt, image visible');
  dire(await uneRangee(), banc + ' : une seule rangée de commandes');
  const r = await p.evaluate(async () => {
    const i = window.__ch.instance, c = await i.photo(360), g = document.createElement('canvas'); g.width = 40; g.height = 80; const x = g.getContext('2d'); x.drawImage(c, 0, 0, 40, 80);
    const d = x.getImageData(0, 0, 40, 80).data; let s = 0, s2 = 0; for (let k = 0; k < d.length; k += 4) { s += d[k + 1]; s2 += d[k + 1] * d[k + 1]; }
    const e = JSON.stringify(i.etat()); i.restaurer(JSON.parse(e));
    return { photo: Math.sqrt(Math.max(0, s2 / 3200 - (s / 3200) ** 2)), ko: Math.round(e.length / 1024), meme: i.etat().banc === window.__ch.id };
  });
  dire(r.photo > 3 && r.meme, banc + ' : photo visible, état rendu et restauré (' + r.ko + ' Ko)');
}
if (BANCS.includes('tailleur')) {
  await p.evaluate(() => { window.__ch.ouvrir('tailleur'); window.__ch.instance.pause(true); window.__ch.instance.finir(); }); await reveiller();
  const champ = await p.evaluate(() => window.__ch.instance.moteur.cellule(50, 50).join());
  await taper('Outil'); await taper('Effacer'); dire(await uneRangee() && await p.evaluate(() => window.__ch.instance.outils().find((o) => o.actif).id === 'effacer'), 'outil choisi au doigt');
  await taper('Régler'); dire(await p.evaluate(() => !!document.querySelector('.e-feuille.ouvert .ch-regler')), 'la feuille « Régler » s’ouvre');
  await p.evaluate(() => window.__ch.E.fermerFeuille());
  for (const mode of ['La carte', 'Cuves jumelles', 'Sur un vase']) {
    await reveiller(); await taper('Changer d’expérience'); await taper(mode);
    dire(await voir('mode-' + mode.replace(/ /g, '-')) > 4, mode + ' : ouvert au doigt'); await reveiller(); await taper('✕');
    dire(await p.evaluate(() => !window.__ch.instance.actions().some((a) => a.actif)), mode + ' : refermé au doigt');
  }
  await p.evaluate(() => window.__ch.instance.restaurer({ moteur: window.__ch.instance.moteur.etat() }));
  await reveiller(); await taper('Le carnet'); await taper('Mes créations');
  const bouton = (t) => p.waitForFunction((t) => [...document.querySelectorAll('.e-feuille.ouvert button')].some((b) => b.textContent.trim().startsWith(t)), t, { timeout: 60000 }).catch(() => {});
  await bouton('Garder cette création');
  await taper('Garder cette création'); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__ch.E.fermerFeuille(); window.__ch.instance.appliquer('corail'); window.__ch.ouvrir('turing'); window.__ch.carnet.mesCreations(); });
  await bouton('Ouvrir');
  await taper('Ouvrir'); await p.waitForTimeout(500);
  dire(await p.evaluate((champ) => window.__ch.id === 'tailleur' && window.__ch.instance.moteur.cellule(50, 50).join() !== '' && champ.length > 0, champ), 'carnet : la création gardée rouvre le tailleur');
}
await p.evaluate(() => window.__ch.E.fermerFeuille()); /* les deux cuves : on arrive sur des motifs, « Recommencer » ramène à l'uni */
if (BANCS.includes('turing')) {
  await p.evaluate(() => { window.__ch.ouvrir('turing'); window.__ch.instance.pause(true); }); await reveiller();
  const avant2 = await p.evaluate(() => window.__ch.instance.mesures()); await taper('Recommencer'); const apres = await p.evaluate(() => window.__ch.instance.mesures());
  dire(avant2[0] > 0.2 && apres[0] < 0.05, 'deux cuves : arrivée sur des motifs (' + avant2[0].toFixed(2) + '), « Recommencer » ramène à l’uni (' + apres[0].toFixed(3) + ')');
}
/* mouvement doux : la vue de la volière ne tourne plus */
await p.evaluate(() => { window.__ch.ouvrir('voliere'); window.__ch.E.ouvrirReglages(); [...document.querySelectorAll('.e-feuille .e-rang')].find((r) => r.textContent.startsWith('Mouvement doux')).querySelector('button').click(); window.__ch.E.fermerFeuille(); });
dire(await p.evaluate(() => window.__ch.ctx.reduit && window.__ch.instance.reglages().find((r) => r.cle === 'tourne').valeur === false && document.body.classList.contains('ch-doux')), 'mouvement doux : plus de rotation');
await p.evaluate(() => { window.__ch.E.ouvrirReglages(); [...document.querySelectorAll('.e-feuille .e-rang')].find((r) => r.textContent.startsWith('Mouvement doux')).querySelector('button').click(); window.__ch.E.fermerFeuille(); });
await reveiller(); await taper('Le carnet'); dire(await p.evaluate(() => document.querySelectorAll('.e-feuille.ouvert .ch-depart img').length === 12 && [...document.querySelectorAll('.ch-depart img')].every((i) => i.naturalWidth > 100)), 'douze compositions avec leur vignette');
await voir('carnet'); await p.evaluate(() => window.__ch.E.fermerFeuille());
for (const c of await p.evaluate((long) => CH.compositions.filter((c, k) => long || k === 0 || k === 7).map((c) => c.id), LONG)) {
  const ok = await p.evaluate((id) => window.__ch.carnet.composer(id), c);
  dire(ok && await voir('composition-' + c) > 3, 'composition « ' + c + ' » calculée et visible');
}
/* le défilé : il démarre au doigt, change de plan sans coupe, se quitte au doigt */
await reveiller(); await taper('Le défilé');
dire(await p.evaluate(() => window.__ch.spectacle.enCours()), 'le défilé démarre (' + await p.evaluate(() => Math.round(window.__ch.spectacle.duree() / 6) / 10) + ' min)');
const plans = await p.evaluate(() => window.__ch.spectacle.plans.length);
for (const k of LONG ? [...Array(plans).keys()] : [0, 6, plans - 1]) {
  await p.evaluate((k) => window.__ch.spectacle.aller(k), k);
  await p.waitForFunction((k) => window.__ch.spectacle.plan === k && !window.__ch.spectacle.occupe, k, { timeout: 90000 });
  await p.waitForTimeout(LONG ? 6000 : 300);
  await p.evaluate(() => document.querySelector('.ch-fondu').classList.remove('la', 'part'));
  dire(await voir('plan-' + k) > 3, 'défilé, plan ' + (k + 1) + ' visible');
}
/* la barre s'efface au repos (les plans se calculent parfois plus de vingt secondes) : un toucher la réveille, comme au doigt */
await reveiller(); await taper('Quitter'); dire(await p.evaluate(() => !window.__ch.spectacle.enCours() && !document.body.classList.contains('ch-voyage')), 'le défilé se quitte au doigt');
await p.evaluate(() => window.__ch.E.racine.classList.add('repos')); await p.waitForTimeout(1200);
const restes = await p.evaluate(() => [...document.querySelectorAll('button')].filter((e) => { const r = e.getBoundingClientRect(), h = r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (h === e || e.contains(h)); }).map((e) => e.textContent.trim()));
dire(!restes.length, 'au repos, rien sous le doigt ' + restes.join(', '));
await voir('repos');
await p.setViewportSize({ width: H, height: W }); await p.waitForTimeout(400); dire(await voir('tourne') > 4, 'après rotation : image visible');
dire(!erreurs.length, 'aucune erreur ' + erreurs.slice(0, 3).join(' | ').slice(0, 600));
dire(!reseau.length, 'aucune requête réseau');
console.log((echecs ? echecs + ' raté(s)' : 'tout passe') + ' en ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s');
await b.close(); process.exit(echecs ? 1 : 0);
