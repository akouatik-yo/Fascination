/* L'Auberge · contrôle des illusions de la galerie : ce qui est annoncé égal l'est au pixel, ce qui est fixe ne bouge pas,
   les gestes agissent, les mesures disent ce qu'on a réglé. node verif-illusions.mjs [390x844] */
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
const erreurs = [], reseau = [];
p.on('pageerror', (e) => erreurs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) reseau.push(r.url()); });
let echecs = 0;
const dire = (ok, t) => { if (!ok) echecs++; console.log((ok ? '  ok   ' : '  RATE ') + t); };
await p.goto('file://' + path.join(ICI, 'auberge-autonome.html') + '#galerie');
await p.waitForTimeout(900);
/* une peinture à l'huile sèche une seule fois, à l'ouverture : on attend qu'elle soit finie, puis plus rien ne doit changer */
const attendre = async () => { await p.waitForTimeout(250); await p.waitForFunction(() => AU.huile.sec()); await p.waitForTimeout(80); };
let souris = 0;      // la coquille s'efface après trente secondes sans geste : on la tient éveillée
const aller = async (id) => { await p.evaluate((id) => __au.instance.appliquer(id), id); await attendre(); await p.mouse.move(4 + (souris ^= 3), 4); await p.waitForTimeout(60); };
/* place du tableau à l'écran, en px CSS */
const cadre = () => p.evaluate(() => { const T = __au.instance.tableau(), c = document.querySelector('.au-toile'), r = c.getBoundingClientRect(), k = c.width / r.width; return { x: r.left + T.rect.x / k, y: r.top + T.rect.y / k, l: T.rect.l / k, h: T.rect.h / k }; });
const cdp = await p.context().newCDPSession(p);
async function glisser(u0, v0, u1, v1) {
  const r = await cadre(), pt = (u, v) => [{ x: r.x + r.l * u, y: r.y + r.h * v }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(u0, v0) });
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(u0 + (u1 - u0) * i / 8, v0 + (v1 - v0) * i / 8) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await attendre();
}
const etat = () => p.evaluate(() => JSON.parse(JSON.stringify(__au.instance.tableau().s)));
const empreinte = () => p.evaluate(() => { const c = document.querySelector('.au-toile'); return c.toDataURL(); });
const egaux = (id) => p.evaluate((id) => {
  const T = __au.instance.tableau(), [a, b] = AU.illusions[id].echantillons(T.s, T.rect.l, T.rect.h);
  return [__au.instance.pixel(a[0], a[1]), __au.instance.pixel(b[0], b[1])];
}, id);

for (const id of ['echiquier', 'white', 'contraste', 'kanizsa', 'cornsweet', 'etoffes', 'munker']) {
  await aller(id);
  const [a, c] = await egaux(id);
  dire(String(a) === String(c), id + ' : les deux points annoncés égaux ont la même couleur (' + a + ' / ' + c + ')');
}
/* l'échiquier : toute la surface des deux cases, pas seulement un point */
await aller('echiquier');
const zones = await p.evaluate(() => {
  const T = __au.instance.tableau(), L = T.rect.l, Ht = T.rect.h, d = T.canvas.getContext('2d').getImageData(0, 0, L, Ht).data;
  return AU.illusions.echiquier.zones(T.s, L, Ht).map((q) => {
    const c = document.createElement('canvas').getContext('2d'); const path = new Path2D(); q.forEach((pt, i) => (i ? path.lineTo(pt[0], pt[1]) : path.moveTo(pt[0], pt[1]))); path.closePath();
    const compte = {}; let n = 0;
    for (let y = 0; y < Ht; y++) for (let x = 0; x < L; x++) if (c.isPointInPath(path, x + 0.5, y + 0.5)) { const i = (y * L + x) * 4, k = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; compte[k] = (compte[k] || 0) + 1; n++; }
    const [couleur, m] = Object.entries(compte).sort((a, b) => b[1] - a[1])[0];
    return { couleur, part: m / n, n };
  });
});
dire(zones[0].couleur === zones[1].couleur && zones.every((z) => z.part > 0.9), 'echiquier : cases A et B entières ' + zones.map((z) => z.couleur + ' sur ' + (100 * z.part).toFixed(1) + ' % (lettre à part)').join(' / '));
/* à l'écran aussi (aucun effet posé sur le tableau) */
const [ea, eb] = await (async () => {
  const pts = await p.evaluate(() => { const T = __au.instance.tableau(); return AU.illusions.echiquier.echantillons(T.s, T.rect.l, T.rect.h).map((q) => [q[0] / T.rect.l, q[1] / T.rect.h]); });
  const r = await cadre(), png = (await p.screenshot()).toString('base64');
  return p.evaluate(async ([b64, pts]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return pts.map((q) => String([...g.getImageData(q[0], q[1], 1, 1).data].slice(0, 3))); }, [png, pts.map((q) => [Math.round(r.x + r.l * q[0]), Math.round(r.y + r.h * q[1])])]);
})();
dire(ea === eb, 'echiquier : mêmes valeurs sur la capture d’écran (' + ea + ' / ' + eb + ')');

/* longueurs et diamètres : mesurés sur les pixels, contexte retiré */
const mesurer = (id, fn) => p.evaluate(([fn]) => { const T = __au.instance.tableau(), L = T.rect.l, Ht = T.rect.h, c = document.createElement('canvas'); c.width = L; c.height = Ht; const g = c.getContext('2d', { willReadFrequently: true }); AU.illusions[T.id].dessiner(g, L, Ht, T.s, 0); return new Function('d', 'L', 'H', fn)(g.getImageData(0, 0, L, Ht).data, L, Ht); }, [fn]);
const COMPTE = (test) => `let a = 0, b = 0; for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const i = (y * L + x) * 4; if (${test}) { if (L < H ? y < H / 2 : x < L / 2) a++; else b++; } } return [a, b];`;
await aller('ebbinghaus');
let [a, c] = await mesurer('ebbinghaus', COMPTE('d[i] === 217 && d[i+1] === 123 && d[i+2] === 35'));
dire(a > 100 && Math.abs(a - c) / a < 0.01, 'ebbinghaus : mêmes surfaces orange au départ (' + a + ' / ' + c + ' pixels)');
await aller('ponzo');
[a, c] = await mesurer('ponzo', COMPTE('d[i] === 240 && d[i+1] === 182 && d[i+2] === 44'));
dire(a > 100 && Math.abs(a - c) / a < 0.02, 'ponzo : les deux baguettes au départ (' + a + ' / ' + c + ' pixels)');
await aller('mullerlyer');
await p.evaluate(() => __au.instance.reveler(true)); await p.waitForTimeout(1500);
const long = await p.evaluate(() => { const T = __au.instance.tableau(), L = T.rect.l, H2 = T.rect.h, A = AU.illusions.mullerlyer.aretes(L, H2), g = T.canvas.getContext('2d'); return [A.x1, A.x2].map((x) => { const d = g.getImageData(x, 0, 1, H2).data; let n = 0; for (let y = 0; y < H2; y++) if (d[y * 4] === 232 && d[y * 4 + 1] === 178) n++; return n; }); });
dire(long[0] > 50 && Math.abs(long[0] - long[1]) <= 1, 'mullerlyer : les deux arêtes ont la même hauteur (' + long + ' px)');
await aller('cafe');
const joints = await p.evaluate(() => { const T = __au.instance.tableau(), L = T.rect.l, Ht = T.rect.h, d = T.canvas.getContext('2d').getImageData(0, 0, L, Ht).data; let n = 0; const C = AU.illusions.cafe.champ(L, Ht); for (let y = C.y; y < C.y + C.h; y++) { let tout = true; for (let x = C.x + 1; x < C.x + C.l - 1 && tout; x++) tout = d[(y * L + x) * 4] === 128; if (tout) n++; } return n; });
dire(joints >= 14, 'cafe : des joints gris d’un bord à l’autre sur des lignes de pixels entières, donc horizontaux (' + joints + ' lignes)');

/* immobile */
await aller('derive');
await p.locator('.au-annonce .au-fort').tap(); await p.waitForTimeout(400);
const i1 = await empreinte(); await p.waitForTimeout(1500);
dire(i1 === await empreinte(), 'derive : image identique au bit près à 1,5 s d’écart');
await p.locator('.au-annonce .au-fort').tap(); await attendre();
dire(i1 !== await empreinte() && !(await p.locator('.au-annonce .au-en-cours').count()), 'derive : un toucher sur « Arrêter » remet le voile');

/* gestes */
await aller('ebbinghaus');
if (W < H) await glisser(0.5, 0.74, 0.5, 0.66); else await glisser(0.74, 0.5, 0.74, 0.38);
let s = await etat();
dire(s.taille > 1.05, 'ebbinghaus : le doigt agrandit le disque (' + s.taille.toFixed(3) + ')');
await p.locator('.au-bas button', { hasText: 'Valider' }).tap(); await p.waitForTimeout(1200);
dire((await etat()).valide === true && await p.evaluate(() => __au.instance.revele() && !!__au.instance.legende()), 'ebbinghaus : valider montre la mesure et l’explication');
await aller('mullerlyer'); await p.evaluate(() => __au.instance.recommencer()); await attendre();

await glisser(0.75, 0.66, 0.75, 0.72);
dire((await etat()).taille > 1.08, 'mullerlyer : l’arête de la chambre s’allonge sous le doigt');
await aller('cafe'); await glisser(0.4, 0.5, 0.55, 0.5);
dire((await etat()).pousse.some((v) => Math.abs(v || 0) > 0.5), 'cafe : une rangée glisse');
await aller('kanizsa');
const lune = await p.evaluate(() => { const T = __au.instance.tableau(), L = T.rect.l, H2 = T.rect.h, R = Math.min(L, H2) * 0.34; return [0.5, (H2 / 2 + R * 0.14 - R) / H2]; });
await glisser(lune[0], lune[1], lune[0] + 0.1, lune[1] + 0.06);
dire(Math.abs((await etat()).tour[0]) > 0.3, 'kanizsa : une lune tourne');
await aller('contraste'); if (W < H) await glisser(0.5, 0.42, 0.65, 0.55); else await glisser(0.3, 0.65, 0.5, 0.72);
s = await etat();
dire(s.vx > 0.6 || s.lx > 0.6, 'contraste : un voisin se déplace');
let [u, v] = await egaux('contraste');
dire(String(u) === String(v), 'contraste : les carreaux restent égaux après déplacement (' + u + ' / ' + v + ')');
await aller('cornsweet'); await glisser(0.5, 0.9, 0.5, 0.44);
dire(Math.abs((await etat()).ry - 0.47) < 0.01, 'cornsweet : la latte se pose sur l’arête');

/* état */
const e = await p.evaluate(() => JSON.stringify(__au.instance.etat()));
await p.evaluate((e) => { __au.instance.recommencer(); __au.instance.restaurer(JSON.parse(e)); }, e); await attendre();
dire(e === await p.evaluate(() => JSON.stringify(__au.instance.etat())), 'etat / restaurer : identiques');

/* sans le doigt, seuls les tableaux annoncés bougent */
const bougent = [];
for (const id of await p.evaluate(() => AU.ordre)) {
  await aller(id);
  if (await p.locator('.au-annonce .au-fort').count()) continue;
  const a0 = await empreinte(); await p.waitForTimeout(350);
  if (a0 !== await empreinte()) bougent.push(id);
}
dire(!bougent.length, 'aucun tableau non annoncé ne bouge seul' + (bougent.length ? ' : ' + bougent : ''));
/* le tableau annoncé ne bouge pas tant qu'on n'a pas dit « Lancer » */
await aller('toupie');
const v0 = await empreinte(); await p.waitForTimeout(400);
dire(v0 === await empreinte(), 'toupie : immobile sous son voile');
await p.locator('.au-annonce .au-fort').tap(); await p.waitForTimeout(500);
const v1 = await empreinte(); await p.waitForTimeout(300);
dire(v1 !== await empreinte(), 'toupie : tourne après « Lancer »');
{ const r = await cadre(); await p.touchscreen.tap(r.x + r.l / 2, r.y + r.h * 0.4); }
await p.waitForTimeout(400); const v2 = await empreinte(); await p.waitForTimeout(600);
dire(v2 === await empreinte() && (await etat()).fige !== null, 'toupie : un toucher la fige au pixel près');
await p.locator('.au-annonce .au-fort').tap(); await attendre();

/* chaque tableau montre quelque chose, avant et après révélation */
const ids = await p.evaluate(() => AU.ordre);
for (const id of ids) {
  await aller(id);
  if (await p.locator('.au-annonce .au-fort').count()) await p.locator('.au-annonce .au-fort').tap();
  for (const rev of [false, true]) {
    await p.evaluate((r) => __au.instance.reveler(r), rev); await p.waitForTimeout(rev ? 1100 : 150);
    const n = await p.evaluate(() => { const T = __au.instance.tableau(), d = T.canvas.getContext('2d').getImageData(0, 0, T.rect.l, T.rect.h).data, vu = new Set(); for (let i = 0; i < d.length; i += 4 * 37) vu.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return vu.size; });
    if (n < 2) dire(false, id + (rev ? ' révélé' : '') + ' : tableau uniforme');
  }
}
dire(true, ids.length + ' tableaux passés, avant et après révélation');
dire(!erreurs.length, 'aucune erreur' + (erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''));
dire(!reseau.length, 'aucune requête réseau');
await b.close();
console.log(echecs ? echecs + ' échec(s)' : 'Tout passe.');
process.exit(echecs ? 1 : 0);
