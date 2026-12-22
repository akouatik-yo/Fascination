/* L'Auberge · contrôle des jeux : la galerie qui oublie (manches vraies et reproductibles), le théâtre des points,
   l'atelier et le défi (la réponse vient des réglages ; carnet exporté puis réimporté). node verif-jeux.mjs [390x844] */
import { createRequire } from 'node:module';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname);
const [W, H] = (process.argv[2] || '390x844').split('x').map(Number);
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true });
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
let echecs = 0;
const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t); };
const dodo = (ms) => p.waitForTimeout(ms || 300);
const tap = async (texte) => { await p.locator('.au-bas button', { hasText: texte }).first().tap(); await dodo(); };
await p.goto('file://' + path.join(ICI, 'auberge-autonome.html') + '#oubli'); await dodo(1500);

/* oubli : la liste des changements est exactement la différence entre avant et après */
const bilan = await p.evaluate(() => {
  let n = 0, faux = 0, aucun = 0;
  for (const sc of Object.keys(AU.oubli.SCENES)) for (const niv of ['facile', 'moyen', 'difficile', 'mystere']) for (let g = 1; g <= 60; g++) {
    const m = AU.oubli.manche(sc, niv, g), m2 = AU.oubli.manche(sc, niv, g);
    const diff = m.avant.map((v, i) => (v !== m.apres[i] ? i : -1)).filter((i) => i >= 0).join(), dits = m.changes.map((c) => c.place).sort((a, b) => a - b).join();
    const voulu = { facile: 1, moyen: 2, difficile: 3 }[niv];
    if (diff !== dits || JSON.stringify(m) !== JSON.stringify(m2) || (voulu && m.changes.length !== voulu)) faux++;
    const poses = m.apres.filter((v) => v >= 0); if (new Set(poses).size !== poses.length) faux++;
    if (!m.changes.length) aucun++;
    n++;
  }
  return { n, faux, aucun };
});
dire(!bilan.faux, 'oubli : ' + bilan.n + ' manches, différences exactes et reproductibles, aucun doublon');
dire(bilan.aucun > 0, 'oubli : en mode mystère il arrive que rien ne change (' + bilan.aucun + ' fois)');
await tap('Tirer le rideau'); await dodo(2000);
dire(await p.evaluate(() => __au.instance.etatVue().phase === 'chercher' && __au.instance.etatVue().rid === 0), 'oubli : le rideau passe et se rouvre');
const V = await p.evaluate(() => { const v = __au.instance.etatVue().V, c = document.querySelector('.au-hote:not([hidden]) canvas'), k = c.width / c.clientWidth; return { x: v.x / k, y: v.y / k, l: v.l / k, h: v.h / k }; });
await p.touchscreen.tap(V.x + V.l * 0.5, V.y + V.h * 0.5); await dodo();
dire(await p.evaluate(() => __au.instance.etatVue().marques.length === 1), 'oubli : un toucher entoure un endroit');
await tap('Révéler');
dire(await p.evaluate(() => __au.instance.revele() && !!__au.instance.legende()), 'oubli : la comparaison avant / après s’ouvre');

/* tourner la tablette ne change pas la manche, et la marque suit */
const avant = await p.evaluate(() => JSON.stringify(__au.instance.manche()));
await p.setViewportSize({ width: H, height: W }); await dodo(700);
dire(avant === await p.evaluate(() => JSON.stringify(__au.instance.manche())) && await p.evaluate(() => __au.instance.etatVue().marques.length === 1), 'oubli : la rotation garde la manche et la marque');
await p.setViewportSize({ width: W, height: H }); await dodo(700);

/* silhouettes : immobiles puis en mouvement */
await p.evaluate(() => __au.aller('silhouettes')); await dodo(600);
const t0 = await p.evaluate(() => __au.instance.vu().t); await dodo(500);
dire(t0 === await p.evaluate(() => __au.instance.vu().t), 'points : rien ne bouge avant qu’on le demande');
await tap('Mettre en mouvement'); await dodo(500);
dire(t0 < await p.evaluate(() => __au.instance.vu().t), 'points : le mouvement démarre');
await tap('Figer');
const os = await p.evaluate(() => { let pire = 0; for (const g of Object.values(AU.silhouettes.GESTES)) for (let f = 0; f < 1; f += 0.05) { const J = AU.silhouettes.squelette(g.pose(f)); for (const [a, b, l] of [['g0', 'c0', 0.45], ['h1', 'g1', 0.45], ['e0', 'k0', 0.31]]) { const d = Math.hypot(J[a][0] - J[b][0], J[a][1] - J[b][1], J[a][2] - J[b][2]); pire = Math.max(pire, Math.abs(d - l) / l); } } return pire; });
dire(os < 0.12, 'points : les membres gardent leur longueur (écart ' + (100 * os).toFixed(0) + ' % au plus)');

/* atelier : la réponse vient des réglages */
await p.evaluate(() => __au.aller('atelier')); await dodo(600);
for (const f of ['longueurs', 'couleurs', 'mouvement', 'contours', 'photo']) {
  await p.evaluate((f) => __au.instance.appliquer(f), f); await dodo(200);
  const v = await p.evaluate(() => { const s = __au.instance.vu(); return AU.atelier.FAMILLES[s.famille].verite(s.p); });
  await tap('Défier'); const r = await p.evaluate(() => __au.instance.vu().R);
  dire(await p.evaluate(() => __au.instance.reglages().length === 0 && __au.instance.prereglages().length === 0), f + ' : le défi cache les réglages');
  await p.touchscreen.tap(W / 2, H / 2); await dodo();
  const vote = await p.evaluate(() => __au.instance.actions()[0].nom); await tap(vote);
  const preuves = await p.evaluate(() => __au.instance.actions().filter((a) => a.id.startsWith('p-')).map((a) => a.nom));
  for (const n of preuves) await tap(n);
  dire(preuves.length === 2 && v >= 0 && v <= 2, f + ' : vote, preuves (' + preuves.join(', ') + '), vérité ' + v);
  await tap('Autre tour');
}
/* le doigt règle le tour */
await p.evaluate(() => __au.instance.appliquer('longueurs')); await dodo();
const cdp = await p.context().newCDPSession(p);
const R = await p.evaluate(() => { const r = __au.instance.vu().R, c = document.querySelector('.au-hote:not([hidden]) canvas'), k = c.width / c.clientWidth; return { x: r.x / k, y: r.y / k, l: r.l / k, h: r.h / k }; });
const pt = (u, v) => [{ x: R.x + R.l * u, y: R.y + R.h * v }];
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(0.78, 0.34) });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(0.82, 0.34) });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await dodo();
dire(await p.evaluate(() => Math.abs(__au.instance.vu().p.a - 0.64) < 0.02 && __au.instance.vu().p.b === __au.instance.vu().p.a), 'atelier : la tringle suit le doigt, « garder égales » tient');
/* les égalités annoncées, sur les pixels de la planche embellie */
const planche = (fam, p0, fn) => p.evaluate(async ([fam, p0, fn]) => {
  __au.instance.restaurer({ famille: fam, p: Object.assign({}, AU.atelier.FAMILLES[fam].depart, p0), mode: 'creer' });
  await new Promise((r) => setTimeout(r, 200));
  const s = __au.instance.vu(), L = s.R.l, H = s.R.h, d = s.planche.getContext('2d').getImageData(0, 0, L, H).data;
  return new Function('d', 'L', 'H', 'p', fn)(d, L, H, s.p);
}, [fam, p0, fn]);
const tringles = await planche('longueurs', { a: 0.56, b: 0.56 }, `return [0.3, 0.6].map((v) => { let best = 0; for (let y = Math.round(H * v) - 8; y <= Math.round(H * v) + 8; y++) { let n = 0; for (let x = 0; x < L; x++) { const i = (y * L + x) * 4; if (d[i] === 224 && d[i + 1] === 168 && d[i + 2] === 58) n++; } best = Math.max(best, n); } return best; });`);
dire(tringles[0] > 80 && Math.abs(tringles[0] - tringles[1]) <= 1, 'atelier : deux longueurs égales le sont au pixel (' + tringles + ')');
for (const [t, q, voulu] of [['gris', {}, '130,130,130'], ['de couleur', { teinte: 'couleur', fg: 30, fd: 230 }, '130,130,130'], ['avec ombre (81 peint vaut 130 à l’ombre)', { ombre: true, g: 81 }, '81,81,81']]) {
  const v = await planche('couleurs', Object.assign({ g: 130, d: 130 }, q), `return [['xg', 'yg'], ['xd', 'yd']].map(([a, b]) => { const i = (Math.round(p[b] * H) * L + Math.round(p[a] * L)) * 4; return d[i] + ',' + d[i + 1] + ',' + d[i + 2]; });`);
  dire(v[0] === v[1] && v[0] === voulu, 'atelier : deux carreaux égaux, mêmes pixels, fonds ' + t + ' (' + v.join(' / ') + ')');
}
const forme = await planche('contours', { plus: 0 }, `return [[0.5, 0.52], [0.5, 0.12]].map(([u, v]) => d[(Math.round(v * H) * L + Math.round(u * L)) * 4]);`);
dire(forme[0] === 214 && forme[1] === 214, 'atelier : forme non peinte, même valeur que le papier (' + forme + ')');
const tailles = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 600; const g = c.getContext('2d'); return ['dej', 'bib', 'hor'].map((pl) => AU.poser(g, pl, 2, 300, 500, 137, {}).h); });
dire(tailles.every((h) => Math.abs(h - 137) < 0.5), 'atelier : un objet a exactement la hauteur demandée (' + tailles.map((h) => h.toFixed(1)) + ')');
await p.evaluate(() => __au.instance.appliquer('longueurs')); await dodo();

/* carnet */
await tap('Carnet'); await dodo(500);
await p.locator('.au-carnet input').fill('Mon essai'); await p.locator('.au-carnet button', { hasText: 'Garder' }).tap(); await dodo();
await p.locator('.au-carnet button', { hasText: 'Écrire' }).tap(); const texte = await p.locator('.au-carnet textarea').inputValue();
await p.locator('.au-carnet button', { hasText: 'Ajouter' }).tap(); await dodo();
dire(texte.includes('Mon essai') && await p.locator('.au-carnet button', { hasText: 'Mon essai' }).count() === 2, 'carnet : gardé, écrit, réimporté');
dire(await p.evaluate(() => AU.atelier.valider({ famille: '__proto__', p: {} }) === null && AU.atelier.valider({ famille: 'longueurs', p: { a: 99, pa: 'x' } }).p.a === 0.7), 'carnet : un texte étranger est refusé ou ramené dans les bornes');
dire(!erreurs.length, 'aucune erreur' + (erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log(echecs ? echecs + ' échec(s)' : 'Tout passe.');
process.exit(echecs ? 1 : 0);
