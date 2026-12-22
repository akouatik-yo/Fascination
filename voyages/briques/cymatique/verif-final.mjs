// Contrôle final de l'assemblage (long : à lancer morceau par morceau).
// Usage : node verif-final.mjs repos [instruments…]      toucher, puis 20 s sans rien faire : rien ne doit disparaître
//         node verif-final.mjs spectacle <de> <a>        le spectacle accéléré, deux images par étape, ni noir ni figé
//         node verif-final.mjs tailles                   deux tailles, rotation, perte de contexte
//         node verif-final.mjs carnet                    empreintes ramassées puis rouvertes, export et import
// Captures dans $SORTIE (facultatif). Rendu logiciel : les durées ne disent rien d'un appareil.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ICI = dirname(fileURLToPath(import.meta.url));
const SORTIE = process.env.SORTIE || null;
if (SORTIE) mkdirSync(SORTIE, { recursive: true });
const [quoi, ...args] = process.argv.slice(2);
let rates = 0;
const verifier = (nom, ok, detail = '') => { if (!ok) rates++; console.log((ok ? '  ok   ' : '  RATÉ ') + nom + (detail ? '  — ' + detail : '')); };
const PAGE = 'file://' + join(ICI, process.env.PAGE || 'index.html');

const b = await chromium.launch();
const oeil = await b.newPage();                       // une page vide, pour lire les captures
async function ouvrir(q, l = 390, h = 844) {
  const p = await b.newPage({ viewport: { width: l, height: h }, deviceScaleFactor: 1 });
  p.setDefaultTimeout(400000);
  p.erreurs = []; p.requetes = [];
  p.on('pageerror', (e) => p.erreurs.push(String(e.message || e)));
  p.on('console', (m) => { if (m.type() === 'error') p.erreurs.push(m.text().slice(0, 300)); });
  p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) p.requetes.push(r.url()); });
  await p.goto(PAGE + q);
  await p.waitForFunction(() => window.__cy);
  await p.waitForTimeout(400);
  return p;
}
const capture = (p, nom) => p.screenshot({ timeout: 300000, ...(SORTIE && nom ? { path: join(SORTIE, nom + '.png') } : {}) });
// la matière d'une capture : part de points éclairés, contraste, et le détail case par case (12 × 16) dans la zone de la scène
async function mesurer(png, bas = 0.72) {
  return oeil.evaluate(async ([u, bas]) => {
    const im = new Image(); im.src = u; await im.decode();
    const c = document.createElement('canvas'); c.width = 120; c.height = Math.round((120 * im.height) / im.width);
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    const y0 = Math.round(c.height * 0.09), y1 = Math.round(c.height * bas), d = g.getImageData(0, y0, c.width, y1 - y0).data, L = c.width, H = y1 - y0;
    const v = new Float32Array(L * H);
    let s = 0, s2 = 0, clairs = 0;
    for (let i = 0; i < v.length; i++) { const x = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; v[i] = x; s += x; s2 += x * x; if (x > 40) clairs++; }
    const cases = [];
    for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) {
      let a = 0, a2 = 0, n = 0;
      for (let y = Math.floor((j * H) / 16); y < ((j + 1) * H) / 16; y++) for (let x = i * 10; x < (i + 1) * 10; x++) { const q = v[y * L + x]; a += q; a2 += q * q; n++; }
      cases.push(Math.sqrt(Math.max(0, a2 / n - (a / n) ** 2)));
    }
    const moy = s / v.length;
    return { moy, ecart: Math.sqrt(Math.max(0, s2 / v.length - moy * moy)), clairs: clairs / v.length, cases, v: Array.from(v) };
  }, ['data:image/png;base64,' + png.toString('base64'), bas]);
}
const difference = (a, b) => { let s = 0; const n = Math.min(a.v.length, b.v.length); for (let i = 0; i < n; i++) s += Math.abs(a.v[i] - b.v[i]); return s / n; };
const vide = (m) => m.moy < 4 || m.ecart < 4 || m.clairs < 0.008;
// ce qui avait du détail et n'en a plus
const effaces = (a, b) => a.cases.reduce((n, x, i) => n + (x > 14 && b.cases[i] < x * 0.25 ? 1 : 0), 0);

if (quoi === 'repos') {
  for (const id of args.length ? args : ['plaque', 'cuve', 'verre', 'flammes', 'concert']) {
    const p = await ouvrir('?manuel&banc=' + id);
    await p.evaluate(() => __cy.avancer(3, 0.05));
    const y = id === 'concert' ? 520 : 290;
    await p.mouse.click(140, y - 40);
    await p.evaluate(() => __cy.avancer(0.5, 0.05));
    await p.mouse.move(150, y); await p.mouse.down(); await p.mouse.move(235, y + 40, { steps: 6 }); await p.mouse.up();
    await p.evaluate(() => __cy.avancer(3, 0.05)); await p.waitForTimeout(500);
    const a = await mesurer(await capture(p, 'repos-' + id + '-a'));
    await p.evaluate(() => __cy.avancer(20, 0.05)); await p.waitForTimeout(500);
    const z = await mesurer(await capture(p, 'repos-' + id + '-b'));
    verifier(id + ' : rien ne disparaît après 20 s sans geste', !vide(z) && z.clairs > a.clairs * 0.75 && effaces(a, z) <= 4 && !p.erreurs.length,
      `points éclairés ${(100 * a.clairs).toFixed(0)} % → ${(100 * z.clairs).toFixed(0)} %, ${effaces(a, z)} case(s) sur 192 ont perdu leur détail, écart ${difference(a, z).toFixed(1)}${p.erreurs.length ? ' | ' + p.erreurs[0] : ''}`);
    await p.close();
  }
}

if (quoi === 'spectacle') {
  const de = +(args[0] || 0), a = +(args[1] || 40), VITESSE = 2.5;
  const p = await ouvrir('');
  const plan = await p.evaluate(() => { let t = 0; return __cy.app.console.etapes().map((s) => { const x = { banc: s.banc, debut: t, duree: s.duree, dessin: !!s.dessin }; t += s.duree; return x; }); });
  await p.evaluate(([v, i]) => { __cy.app.console.spectacle(v); if (i) __cy.app.console.voyage.aller(i); }, [VITESSE, de]);
  const temps = () => p.evaluate(() => (__cy.app.console.voyage ? __cy.app.console.voyage.temps() : 1e9));
  const attendre = async (t) => { while ((await temps()) < t) await p.waitForTimeout(150); };
  const memoire = [];
  const noirs = [], figes = [];
  for (let i = de; i < Math.min(a, plan.length); i++) {
    const e = plan[i];
    await attendre(e.debut + Math.min(e.duree * 0.3, 6));
    const x = await mesurer(await capture(p, 'sp-' + i + '-a'), 0.86);
    await attendre(e.debut + e.duree * 0.82);
    const y = await mesurer(await capture(p, 'sp-' + i + '-b'), 0.86);
    const m = await p.evaluate(() => ({ tas: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0, toiles: document.querySelectorAll('canvas').length, banc: __cy.app.courant, i: __cy.app.console.voyage ? __cy.app.console.voyage.temps() : -1 }));
    memoire.push(m);
    if (vide(x) || vide(y)) noirs.push(i);
    const d = difference(x, y);
    if (d < 0.25) figes.push(i);
    console.log(`  étape ${String(i).padStart(2)} ${e.banc.padEnd(8)} moyenne ${x.moy.toFixed(0)}/${y.moy.toFixed(0)}  différence ${d.toFixed(1)}  tas ${m.tas.toFixed(0)} Mo  toiles ${m.toiles}`);
  }
  verifier(`étapes ${de} à ${a - 1} : jamais d’écran noir ou vide`, !noirs.length, noirs.join(' '));
  verifier('les deux images de chaque étape diffèrent', !figes.length, figes.join(' '));
  const tas = memoire.map((m) => m.tas), t1 = Math.max(...tas.slice(0, 5)), t2 = Math.max(...tas.slice(-5));
  verifier('mémoire stable', t2 < t1 * 1.6 + 60 && memoire[memoire.length - 1].toiles < 40, `tas du programme ${Math.min(...tas).toFixed(0)} à ${Math.max(...tas).toFixed(0)} Mo, fin ${t2.toFixed(0)} Mo ; ${memoire[memoire.length - 1].toiles} toiles`);
  verifier('aucune erreur ni requête réseau', !p.erreurs.length && !p.requetes.length, [...new Set(p.erreurs)].slice(0, 3).join(' | '));
  await p.close();
}

if (quoi === 'tailles') {
  for (const [l, h] of [[390, 844], [1200, 750]]) {
    const p = await ouvrir('?manuel', l, h);
    for (const id of ['plaque', 'cuve', 'verre', 'flammes', 'concert']) {
      await p.setViewportSize({ width: l, height: h }); await p.waitForTimeout(300);
      await p.evaluate((id) => { dispatchEvent(new Event('resize')); __cy.app.ouvrir(id); __cy.avancer(1.5, 0.05); }, id);
      // on tourne l'appareil en cours d'usage
      await p.setViewportSize({ width: h, height: l }); await p.waitForTimeout(400);
      await p.evaluate(() => __cy.avancer(1, 0.05)); await p.waitForTimeout(500);
      const m = await mesurer(await capture(p, `tourne-${l}-${id}`), 0.66);
      const juste = await p.evaluate(() => [...document.querySelectorAll('.cy-hote.on')].every((x) => { const c = x.querySelector('canvas'); return !c || Math.abs(c.width / c.height - x.clientWidth / x.clientHeight) < 0.06; }));
      // le contexte graphique repris par le système, puis rendu
      const perte = await p.evaluate(async () => {
        const toiles = [...document.querySelectorAll('.cy-hote.on canvas')].map((c) => ({ c, x: c.getContext('webgl2') })).filter((t) => t.x);
        const ext = toiles.map((t) => t.x.getExtension('WEBGL_lose_context'));
        ext.forEach((e) => e && e.loseContext()); await new Promise((r) => setTimeout(r, 300)); __cy.avancer(0.2, 0.05);
        ext.forEach((e) => e && e.restoreContext()); await new Promise((r) => setTimeout(r, 900)); __cy.avancer(2, 0.05);
        return { n: toiles.length, perdus: toiles.filter((t) => t.x.isContextLost()).length };
      });
      await p.waitForTimeout(800);
      await p.evaluate(() => __cy.avancer(0.5, 0.05)); await p.waitForTimeout(500);
      const n = await mesurer(await capture(p, `reprise-${l}-${id}`), 0.66);
      verifier(`${l} × ${h} puis tourné, ${id} : image pleine, contexte repris`, !vide(m) && juste && perte.perdus === 0 && !vide(n) && n.clairs > m.clairs * 0.6,
        `${perte.n} contexte(s) ; points éclairés ${(100 * m.clairs).toFixed(0)} % puis ${(100 * n.clairs).toFixed(0)} % après la perte`);
    }
    verifier(`${l} × ${h} : aucune erreur ni requête`, !p.erreurs.length && !p.requetes.length, [...new Set(p.erreurs)].slice(0, 3).join(' | '));
    await p.close();
  }
}

if (quoi === 'carnet') {
  const p = await ouvrir('?manuel');
  const res = await p.evaluate(async () => {
    const K = __cy.app.carnet, out = [], vals = () => JSON.stringify(__cy.instance.reglages().filter((r) => r.type !== 'action' && !['outil', 'loupe'].includes(r.cle)).map((r) => [r.cle, r.valeur]));
    const fini = () => { for (const a of document.getAnimations()) a.finish(); };
    const cas = [
      ['plaque', () => {}], ['cuve', () => __cy.instance.appliquer(__cy.instance.prereglages()[1].id)], ['verre', () => __cy.instance.appliquer(__cy.instance.prereglages()[1].id)],
      ['flammes', () => { __cy.instance.regler('style', 'emeraude'); __cy.instance.regler('L', 1.5); }], ['concert', () => __cy.instance.rapprocher('cuve')],
    ];
    for (const [id, preparer] of cas) {
      __cy.app.ouvrir(id); __cy.avancer(0.6, 0.05); preparer(); __cy.avancer(1.5, 0.05);
      const avant = id === 'concert' ? __cy.instance.proche : vals(), f = __cy.noyau.note.freq;
      const e = await K.ramasser(); fini();
      if (!e) { out.push({ id, ok: false, pourquoi: 'rien ramassé' }); continue; }
      // on change tout, puis on rouvre
      if (id === 'concert') __cy.instance.rapprocher(null); else { const l = __cy.instance.prereglages(); __cy.instance.appliquer(l[l.length - 1].id); }
      __cy.app.ouvrir(id === 'flammes' ? 'cuve' : 'flammes'); __cy.noyau.poser({ freq: 200 }); __cy.avancer(0.3, 0.05);
      await K.rouvrir(e); __cy.avancer(0.8, 0.05);
      const apres = id === 'concert' ? __cy.instance.proche : vals();
      out.push({ id, ok: __cy.app.courant === id && apres === avant && Math.abs(__cy.noyau.note.freq - f) < 1, ko: Math.round((JSON.stringify(e.etat).length + e.image.length) / 1024), avant, apres, f, f2: __cy.noyau.note.freq, mat: e.matiere });
    }
    // export, tout retirer, import
    const paquet = await K.coffre.paquet();
    const avant = (await K.coffre.liste()).length;
    for (const c of await K.coffre.liste()) await K.coffre.supprimer(c.id);
    const vide = (await K.coffre.liste()).length;
    await K.coffre.importer(paquet.texte);
    const liste = await K.coffre.liste();
    const c = await K.coffre.lire(liste.find((x) => x.nom.startsWith('Les flammes')).id);
    await K.rouvrir(c.donnees); __cy.avancer(0.5, 0.05);
    return { out, paquet: { avant, vide, apres: liste.length, ko: Math.round(paquet.texte.length / 1024), rouvert: __cy.app.courant } };
  });
  for (const r of res.out) verifier(`${r.id} : empreinte ramassée puis rouverte`, r.ok, r.pourquoi || `${r.mat || ''} ; ${r.ko} Ko` + (r.ok ? '' : ` | ${r.avant} ≠ ${r.apres} ; ${r.f} → ${r.f2}`));
  const q = res.paquet;
  verifier('carnet exporté puis repris', q.avant === 5 && q.vide === 0 && q.apres === q.avant && q.rouvert === 'flammes', `${q.apres} planches, ${q.ko} Ko le fichier`);
  verifier('aucune erreur ni requête', !p.erreurs.length && !p.requetes.length, [...new Set(p.erreurs)].slice(0, 3).join(' | '));
  await p.close();
}

await b.close();
console.log(rates ? rates + ' contrôle(s) raté(s)' : 'Tout est bon.');
process.exit(rates ? 1 : 0);
