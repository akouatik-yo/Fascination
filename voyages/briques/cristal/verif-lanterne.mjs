/* Contrôles du banc de la lanterne : node verif-lanterne.mjs [dossier_des_captures]
   Au doigt (vrais événements), en portrait puis en paysage : première image, mise au point, quartz, râtelier, vue du mur,
   état, photo, perte de contexte, coût d'une image posée. Sortie non nulle si un contrôle échoue. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ICI = path.dirname(new URL(import.meta.url).pathname);
const DOSSIER = process.argv[2] || '';
if (DOSSIER) fs.mkdirSync(DOSSIER, { recursive: true });

let echecs = 0;
const dire = (ok, texte, detail) => { if (!ok) echecs++; console.log((ok ? 'ok    ' : 'ÉCHEC ') + texte + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); };

const b = await chromium.launch();
for (const [w, h] of [[390, 844], [1200, 750]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true });
  const erreurs = [];
  p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  p.on('pageerror', (e) => erreurs.push(e.message));
  console.log('── ' + w + ' × ' + h);
  await p.goto('file://' + path.join(ICI, 'banc-lanterne.html') + '?gel');

  const images = (n, dt = 0.1) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) __cr.dessiner(dt); }, [n, dt]);
  const reperes = () => p.evaluate(() => __cr.instance.reperes());
  const etat = () => p.evaluate(() => __cr.instance.etat());
  const clairs = () => p.evaluate(() => {
    __cr.dessiner(0.03);
    const c = document.querySelector('.cr-hote canvas'), d = document.createElement('canvas'); d.width = c.width; d.height = c.height;
    const x = d.getContext('2d'); x.drawImage(c, 0, 0);
    const px = x.getImageData(0, 0, d.width, d.height).data;
    let s = 0, noirs = 0, max = 0; const n = px.length / 4;
    for (let i = 0; i < px.length; i += 4) { const y = 0.21 * px[i] + 0.72 * px[i + 1] + 0.07 * px[i + 2]; s += y; if (y > max) max = y; if (px[i] + px[i + 1] + px[i + 2] === 0) noirs++; }
    return { moyenne: +(s / n).toFixed(1), max: Math.round(max), noirs: +((100 * noirs) / n).toFixed(2) };
  });
  const vue = async (nom) => { if (DOSSIER) { await p.evaluate(() => __cr.dessiner(0.03)); await p.screenshot({ path: path.join(DOSSIER, w + '-' + nom + '.png') }); } };
  const glisser = async (x0, y0, x1, y1) => { await p.mouse.move(x0, y0); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8); await p.mouse.up(); };

  let pret = false;
  for (let i = 0; i < 80 && !pret; i++) { pret = await p.evaluate(() => { if (!window.__cr) return false; __cr.dessiner(0.1); const r = __cr.instance.reperes(); return !!(r && r.pret); }); if (!pret) await p.waitForTimeout(60); }
  dire(pret, 'prête');
  await images(6);
  let c = await clairs();
  dire(c.moyenne > 8 && c.max > 180 && c.noirs < 3, 'image allumée, sans trou', c);
  await vue('1-nette');

  /* mise au point : glisser sur le mur */
  let r = await reperes();
  await glisser(r.mur[0] - 10, r.mur[1], r.mur[0] - 130, r.mur[1]);
  await images(4);
  let e = await etat();
  dire(typeof e.mise === 'number', 'glisser sur le mur règle la mise au point', e.mise);
  await vue('2-floue');
  await p.evaluate(() => __cr.instance.appliquer('net'));
  await images(4);
  dire((await etat()).mise === null, 'retour à la netteté');

  /* le quartz : un toucher */
  r = await reperes();
  await p.mouse.click(r.quartz[0], r.quartz[1]);
  await images(14);
  dire((await etat()).quartz === true, 'toucher le quartz l’interpose');
  await vue('3-quartz');
  const avant = (await etat()).roulis;
  r = await reperes();
  await glisser(r.quartz[0], r.quartz[1], r.quartz[0] + 60, r.quartz[1] + 4);
  await images(6);
  dire(Math.abs((await etat()).roulis - avant) > 5, 'rouler le quartz', [avant, (await etat()).roulis]);
  await p.evaluate(() => __cr.instance.appliquer('net'));
  await images(14);

  /* le râtelier */
  r = await reperes();
  const cible = r.plaques[0];
  dire(!!cible, 'une plaque au râtelier', r.plaques.map((x) => x.id));
  await p.mouse.click(cible.xy[0], cible.xy[1]);
  await images(6); await vue('4-coulisse');
  await images(14);
  dire((await etat()).plaque === cible.id, 'toucher une plaque la met dans la coulisse', cible.id);
  await vue('5-plaque');

  /* la vue du mur : deux touchers */
  r = await reperes();
  await p.mouse.click(r.mur[0], r.mur[1]); await p.waitForTimeout(90); await p.mouse.click(r.mur[0], r.mur[1]);
  await images(14);
  dire((await etat()).vue === 'mur', 'deux touchers approchent du mur');
  c = await clairs();
  dire(c.moyenne > 12 && c.noirs < 3, 'vue du mur', c);
  await vue('6-mur');

  /* état : restaurer(etat()) redonne la même chose */
  const e1 = await etat();
  await p.evaluate(() => __cr.instance.appliquer('net'));
  await p.evaluate(() => __cr.instance.restaurer({ plaque: 'flocon', vue: 'salle', rotation: 30, quartz: false }));
  await images(4);
  await p.evaluate((e1) => __cr.instance.restaurer(e1), e1);
  await images(4);
  const e2 = await etat();
  dire(JSON.stringify(e1) === JSON.stringify(e2), 'état restauré à l’identique', e2);
  await p.evaluate(() => __cr.instance.restaurer({ plaque: 'flocon', vue: 'salle', rotation: 0 }));
  await images(4);

  /* photo du mur */
  const ph = await p.evaluate(async () => { const t = await __cr.instance.photo(1200); const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return { l: t.width, h: t.height, moyenne: Math.round(s / (d.length / 4) / 3), url: t.toDataURL('image/png') }; });
  dire(ph.l === 1200 && ph.moyenne > 10, 'photo du mur', { l: ph.l, h: ph.h, moyenne: ph.moyenne });
  if (DOSSIER) fs.writeFileSync(path.join(DOSSIER, w + '-photo.png'), Buffer.from(ph.url.split(',')[1], 'base64'));
  await images(2);
  dire((await clairs()).moyenne > 8, 'la vue revient après la photo');

  /* une image posée ne recalcule ni le décor, ni le mur, ni l'optique */
  await images(20);
  const k1 = (await reperes()).compteurs;
  await images(10);
  const k2 = (await reperes()).compteurs;
  dire(JSON.stringify(k1) === JSON.stringify(k2), 'au repos, les couches gardées restent', [k1, k2]);
  const cout = await p.evaluate(() => { const g = document.querySelector('.cr-hote canvas').getContext('webgl2'), px = new Uint8Array(4); const t = []; for (let i = 0; i < 5; i++) { const a = performance.now(); __cr.dessiner(0.033); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); t.push(performance.now() - a); } return Math.round(t.sort((a, b) => a - b)[2]); });
  console.log('      coût d’une image au repos (rendu logiciel, à ne comparer qu’à lui-même) : ' + cout + ' ms');

  /* rien n'est figé : deux images de repos diffèrent */
  const vivant = await p.evaluate(() => { const lire = () => { const c = document.querySelector('.cr-hote canvas'), d = document.createElement('canvas'); d.width = 200; d.height = 200; const x = d.getContext('2d'); x.drawImage(c, 0, 0, 200, 200); return x.getImageData(0, 0, 200, 200).data; }; __cr.dessiner(0.1); const a = lire(); for (let i = 0; i < 6; i++) __cr.dessiner(0.2); const b = lire(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 3) n++; return n; });
  dire(vivant > 40, 'la vue de repos vit', vivant);

  /* perte de contexte puis retour */
  const perte = await p.evaluate(async () => {
    const g = document.querySelector('.cr-hote canvas').getContext('webgl2'), x = g.getExtension('WEBGL_lose_context');
    if (!x) return false;
    x.loseContext(); await new Promise((ok) => setTimeout(ok, 200)); __cr.dessiner(0.03);
    x.restoreContext(); await new Promise((ok) => setTimeout(ok, 900));
    for (let i = 0; i < 12; i++) { __cr.dessiner(0.1); await new Promise((ok) => setTimeout(ok, 40)); }
    return true;
  });
  c = await clairs();
  dire(perte && c.moyenne > 8, 'le contexte perdu revient', c);
  await vue('7-retour');

  dire(!erreurs.length, 'aucune erreur à la console', erreurs.slice(0, 3));
  await p.close();
}
await b.close();
console.log(echecs ? echecs + ' échec(s)' : 'tout est bon');
process.exit(echecs ? 1 : 0);
