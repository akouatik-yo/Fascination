/* Le Cristal · contrôle de la coquille et du rebord, au doigt (après construire.mjs).
   node voyages/briques/cristal/banc.mjs [390x844] [dossier-des-captures]
   Ouverture sur le flocon, la cabane, chaque objet touché puis le retour, le cabinet, la rotation. */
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
const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: true });
await p.addInitScript(() => { try { localStorage.setItem('ecrin:cristal', JSON.stringify({ qualite: 'eco' })); } catch (e) { /* */ } });
const erreurs = [], reseau = [];
p.on('pageerror', (e) => erreurs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /Feedback loop|INVALID_/.test(m.text())) erreurs.push(m.text()); });
p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) reseau.push(r.url()); });
let echecs = 0, avant = Date.now();
const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t + '  (' + ((Date.now() - avant) / 1000).toFixed(0) + ' s)'); avant = Date.now(); };
const voir = async (nom) => {
  const png = await p.screenshot(SORTIE ? { path: path.join(SORTIE, nom + '.png') } : {});
  return p.evaluate(async (b64) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
    const c = document.createElement('canvas'); c.width = 60; c.height = 120; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 60, 120);
    const d = g.getImageData(0, 0, 60, 120).data; let s = 0, s2 = 0;
    for (let k = 0; k < d.length; k += 4) { const y = 0.21 * d[k] + 0.72 * d[k + 1] + 0.07 * d[k + 2]; s += y; s2 += y * y; }
    const n = d.length / 4; return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
  }, png.toString('base64'));
};
const arrive = (id) => p.waitForFunction((id) => window.__cr.id === id && !window.__cr.occupe, id, { timeout: 90000 }).then(() => true, () => false);
const reveiller = async () => { await p.evaluate(() => window.__cr.E.reveiller()); await p.waitForTimeout(150); };
/* au vrai doigt : le bouton doit être sous le doigt */
const taper = async (debut) => {
  const v = await p.evaluate((debut) => {
    const e = [...document.querySelectorAll('button')].find((x) => x.getClientRects().length && ((x.getAttribute('aria-label') || '').startsWith(debut) || x.textContent.trim().startsWith(debut)));
    if (!e) return null;
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
    return { x, y, lui: e === h || e.contains(h) };
  }, debut);
  if (!v || !v.lui) { dire(false, 'au doigt : « ' + debut + ' » ' + (v ? 'couvert' : 'introuvable')); return false; }
  await p.touchscreen.tap(v.x, v.y); await p.waitForTimeout(500); return true;
};

await p.goto('file://' + path.join(ICI, 'index.html'));
await p.waitForFunction(() => window.__cr, null, { timeout: 90000 });
await p.waitForTimeout(2500);
dire(await p.evaluate(() => window.__cr.id) === 'flocon' && await voir('01-ouverture') > 3, 'ouverture sur le flocon' + (await p.evaluate(() => (window.__cr.instance.bouchon ? ' (bouchon)' : ''))));
await reveiller(); await taper('Cabane');
dire(await arrive('rebord'), 'onglet Cabane');
await p.waitForTimeout(1500);
dire(await voir('02-rebord') > 10, 'la cabane est visible');
/* le glissement au doigt */
const x0 = await p.evaluate(() => window.__cr.instance.etat().x);
const cdp = await p.context().newCDPSession(p);
const toucher = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
await toucher('touchStart', W * 0.8, H * 0.3);
for (let k = 1; k <= 6; k++) { await toucher('touchMove', W * (0.8 - 0.09 * k), H * 0.3); await p.waitForTimeout(30); }
await toucher('touchEnd'); await p.waitForTimeout(600);
const x1 = await p.evaluate(() => window.__cr.instance.etat().x);
dire(W * 2 > H * 1.9 || x1 > x0 + 100, 'on fait glisser la vue (' + x0 + ' → ' + x1 + ')');
const OBJETS = [['flocon', 'flocon'], ['cuve', 'cuve'], ['chaufferette', 'cuve'], ['geode', 'pierre'], ['fluorite', 'pierre'], ['cailloux', 'pierre'], ['jardin', 'jardin'], ['bismuth', 'jardin'], ['lanterne', 'lanterne']];
const aller = async (objet) => {
  await p.evaluate((o) => { const i = window.__cr.instance; i.regarder(960); const q = i.ou(o); const e = i.etat().x; i.regarder(e + (q.x - innerWidth / 2) / (q.h / ({}.h || q.h))); }, objet);
  /* centrer : on règle la vue d'après la position mesurée */
  for (let k = 0; k < 3; k++) {
    await p.evaluate((o) => { const i = window.__cr.instance, q = i.ou(o), ech = Math.max(innerWidth / 2048, innerHeight / 1152); i.regarder(i.etat().x + (q.x - innerWidth / 2) / ech); }, objet);
    await p.waitForTimeout(250);
  }
  return p.evaluate((o) => window.__cr.instance.ou(o), objet);
};
for (const [objet, banc] of OBJETS) {
  const q = await aller(objet);
  await p.touchscreen.tap(q.x, q.y);
  const ok = await arrive(banc);
  await p.waitForTimeout(1300);
  /* le lieu s'ouvre avant que la carte ait tout digéré (rendu logiciel : un nuanceur du jardin y prend 35 s) : on attend qu'elle ait fini */
  await p.evaluate(async () => { for (const t of document.querySelectorAll('canvas.cr-toile')) { const g = t.getContext('webgl2'); if (g) await VGL.apres(g, 90000); } for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); });
  const vu = ok ? await voir('10-' + objet) : 0;
  dire(ok && vu > 2, objet + ' → ' + banc + (await p.evaluate(() => (window.__cr.instance.bouchon ? ' (bouchon)' : ''))));
  await p.evaluate(() => window.voyagesBack());
  const retour = await arrive('rebord');
  await p.waitForTimeout(1200);
  dire(retour, objet + ' : retour à la cabane');
  if (objet === 'geode') await voir('03-retour');
}
/* la fenêtre */
await p.evaluate(() => window.__cr.instance.regarder(1010)); await p.waitForTimeout(400);
await p.touchscreen.tap(W / 2, H * 0.3); dire(await arrive('vitre'), 'la fenêtre → vitre'); await p.waitForTimeout(1500); await voir('11-vitre');
await reveiller(); await taper('Cabane'); await arrive('rebord'); await p.waitForTimeout(1200);
/* le cabinet, par la boîte */
const q = await aller('plaques'); await p.touchscreen.tap(q.x, q.y); await p.waitForTimeout(900);
dire(await p.evaluate(() => document.querySelectorAll('.e-feuille.ouvert .cr-piece canvas').length >= 3), 'le cabinet s’ouvre par la boîte, pièces d’exemple');
await voir('04-cabinet');
await p.evaluate(() => document.querySelector('.cr-piece').click()); await p.waitForTimeout(500); await voir('05-piece');
/* une vraie pièce : ajoutée, renommée, relue */
dire(await p.evaluate(() => { const n = 64, e = new Uint8Array(n * n).map((_, i) => (((i % n) - 32) ** 2 + (((i / n) | 0) - 32) ** 2 < 500 ? 200 : 0)); const id = CR.plaques.ajouter(CR.noyau.plaqueCreer({ type: 'flocon', nom: 'Essai', l: n, h: n, epaisseur: e })); CR.plaques.renommer(id, 'Essai nommé'); const ok = CR.plaques.lire(id).nom === 'Essai nommé' && CR.noyau.plaqueLire(CR.plaques.lire(id)).rvb[(32 * n + 32) * 3] === 200; CR.plaques.retirer(id); return ok && !CR.plaques.lire(id); }), 'plaque : créée, lue, renommée, retirée');
await p.evaluate(() => window.__cr.E.fermerFeuille()); await p.waitForTimeout(400);
const c = await aller('carnet'); await p.touchscreen.tap(c.x, c.y); await p.waitForTimeout(800);
dire(await p.evaluate(() => document.querySelectorAll('.e-feuille.ouvert .cr-atlas article').length >= 8), 'l’atlas s’ouvre par le carnet'); await voir('06-atlas');
await p.evaluate(() => window.__cr.E.fermerFeuille()); await p.waitForTimeout(400);
/* au repos, rien sous le doigt */
await p.evaluate(() => window.__cr.E.racine.classList.add('repos')); await p.waitForTimeout(1200);
const restes = await p.evaluate(() => [...document.querySelectorAll('button')].filter((e) => { const r = e.getBoundingClientRect(), h = r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (h === e || e.contains(h)); }).map((e) => e.textContent.trim()));
dire(!restes.length, 'au repos, rien sous le doigt ' + restes.join(', '));
await voir('07-repos');
await p.setViewportSize({ width: H, height: W }); await p.waitForTimeout(1200); dire(await voir('08-large') > 8, 'après rotation : image visible');
dire(!erreurs.length, 'aucune erreur ' + [...new Set(erreurs)].slice(0, 4).join(' | ').slice(0, 700));
dire(!reseau.length, 'aucune requête réseau');
console.log(echecs ? echecs + ' échec(s)' : 'tout passe');
await b.close();
process.exit(echecs ? 1 : 0);
