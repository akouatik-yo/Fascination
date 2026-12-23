/* Le Cristal · contrôles de la cuve et de la chaufferette.
   node voyages/briques/cristal/verif-cuve.mjs   (rendu logiciel : les durées ne valent qu'en comparaison) */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ICI = path.dirname(fileURLToPath(import.meta.url));

let fautes = 0;
const dire = (ok, quoi) => { console.log((ok ? 'ok    ' : 'ECHEC ') + quoi); if (!ok) fautes++; };

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const erreurs = [];
p.on('pageerror', (e) => erreurs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /nuanceur|cr-/.test(m.text()))) erreurs.push(m.text().slice(0, 400)); });
await p.goto('file://' + path.join(ICI, 'banc-cuve.html') + '?gel');
const ev = (f, a) => p.evaluate(f, a);
const muet = (oui) => ev((o) => __cr.instance.muet(o), oui);
const images = (n, dt) => ev(([n, dt]) => { for (let i = 0; i < n; i++) __cr.dessiner(dt); return __cr.instance.mesures(); }, [n, dt]);
/* pixels presque noirs d'une photo : un NaN se voit là */
const noirs = () => ev(async () => {
  const c = await __cr.instance.photo(390), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0, s = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] === 0) n++; s += d[i] + d[i + 1] + d[i + 2]; }
  return { n, moyenne: s / (d.length / 4) / 3 };
});

/* 1. temps réel : la même seconde donne le même nombre de pas, quelle que soit la cadence d'images */
await muet(true);
for (const dt of [0.016, 0.033, 0.12, 0.3]) {
  await ev(() => { __cr.instance.appliquer('un'); });
  const n = Math.round(1.2 / dt);
  const m = await images(n, dt), attendu = 200 * n * dt;
  dire(Math.abs(m.pas - attendu) < attendu * 0.06, 'temps réel à ' + Math.round(dt * 1000) + ' ms : ' + m.pas + ' pas pour ' + Math.round(attendu));
}

await muet(false);

/* 2. trois germes au doigt, les fronts se rencontrent */
await ev(() => { __cr.instance.action('neuf'); __cr.instance.outil('germe'); });
for (const [x, y] of [[130, 260], [270, 400], [140, 560]]) await p.mouse.click(x, y);
await images(2, 0.033);
await ev(() => __cr.instance.forcer(2600));
let m = await images(2, 0.033);
dire(m.solide > 0.35 && m.solide < 0.9, 'trois germes touchés : part de glace ' + m.solide.toFixed(2));
let v = await noirs();
dire(v.n < 50 && v.moyenne > 15, 'photo de la cuve : ' + v.n + ' pixels noirs, clarté moyenne ' + v.moyenne.toFixed(0));

/* 3. état : restaurer(etat()) redonne la même glace */
const e = await ev(() => JSON.stringify(__cr.instance.etat()));
const s0 = m.solide;
await ev((e) => { __cr.instance.action('neuf'); __cr.instance.restaurer(JSON.parse(e)); }, e);
await muet(true);
for (let i = 0; i < 60; i++) { m = await images(10, 0.001); if (m.pas >= JSON.parse(e).pas) break; }
await muet(false);
dire(Math.abs(m.solide - s0) < 0.02, 'état restauré (' + e.length + ' octets, ' + m.pas + ' pas) : ' + s0.toFixed(3) + ' puis ' + m.solide.toFixed(3));

/* 4. plaque issue de la simulation */
const pl = await ev(() => { const q = __cr.instance.plaque(); const r = CR.noyau.plaqueLire(q); let n = 0; for (let i = 0; i < r.l * r.h; i++) if (r.rvb[i * 3] > 0) n++; return { l: r.l, h: r.h, part: n / (r.l * r.h), type: q.type }; });
dire(pl.part > 0.2 && pl.l === pl.h, 'plaque ' + pl.l + '×' + pl.h + ' « ' + pl.type + ' », couverte à ' + (pl.part * 100).toFixed(0) + ' %');

/* 5. chaufferette : un clic, un front, la chaleur, la recharge */
await ev(() => __cr.instance.appliquer('chaufferette'));
m = await images(3, 0.033);
dire(m.scene === 'poche' && m.poche.phase === 'liquide' && m.poche.pas === 0, 'chaufferette liquide à ' + m.poche.temp + ' °C');
await p.mouse.click(195, 450);
m = await images(2, 0.033);
dire(m.poche.phase === 'liquide', 'toucher la poche hors de la pastille ne déclenche rien');
const pastille = [];
for (let y = 150; y < 320 && !pastille.length; y += 16) { await p.mouse.click(195, y); m = await images(1, 0.016); if (m.poche.phase === 'prise') pastille.push(y); }
dire(pastille.length === 1, 'clic sur la pastille vers y = ' + pastille[0]);
await muet(true);
m = await images(36, 0.12);
await muet(false);
dire(m.poche.solide > 0.15 && m.poche.solide < 0.8 && m.poche.temp > 24, 'front à mi-course après ' + (36 * 0.12).toFixed(1) + ' s : ' + m.poche.solide.toFixed(2) + ', ' + m.poche.temp + ' °C');
await ev(() => __cr.instance.forcer(2600));
m = await images(8, 0.12);
dire(m.poche.solide > 0.9 && m.poche.temp > 48 && m.poche.temp < 58, 'prise complète : ' + m.poche.solide.toFixed(2) + ', ' + m.poche.temp + ' °C');
v = await noirs();
dire(v.n < 50 && v.moyenne > 15, 'photo de la chaufferette : ' + v.n + ' pixels noirs, clarté ' + v.moyenne.toFixed(0));
await ev(() => __cr.instance.action('recharger'));
await muet(true);
let vu = [];
for (let i = 0; i < 40; i++) { m = await images(6, 0.3); if (!vu.includes(m.poche.phase)) vu.push(m.poche.phase); if (m.poche.phase === 'liquide') break; }
await muet(false);
dire(m.poche.phase === 'liquide' && m.poche.temp < 24, 'recharge : ' + vu.join(' → '));

/* 6. perte de contexte et retour */
await ev(() => __cr.instance.action('cuve'));
await images(3, 0.033);
const perte = await ev(async () => {
  const c = document.querySelector('.cr-cuve-toile'), ext = c.getContext('webgl2').getExtension('WEBGL_lose_context');
  ext.loseContext(); await new Promise((r) => setTimeout(r, 300)); ext.restoreContext(); await new Promise((r) => setTimeout(r, 800));
  return true;
});
await images(20, 0.05);
v = await noirs();
dire(perte && v.n < 50 && v.moyenne > 15, 'contexte perdu puis rendu : ' + v.n + ' pixels noirs, clarté ' + v.moyenne.toFixed(0));

dire(!erreurs.length, 'aucune erreur de page' + (erreurs.length ? ' : ' + erreurs.slice(0, 3).join(' | ') : ''));
await b.close();
console.log(fautes ? fautes + ' contrôle(s) en échec' : 'tout passe');
process.exit(fautes ? 1 : 0);
