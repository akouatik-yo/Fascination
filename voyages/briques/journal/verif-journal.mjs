/* Vérifie le journal d'essai : des pannes provoquées doivent être vues, des modules sains ne doivent rien signaler.
     node voyages/briques/journal/verif-journal.mjs pannes            (banc.html, environ une minute)
     node voyages/briques/journal/verif-journal.mjs sains [modules…]  (60 s chacun, en parallèle)
     node voyages/briques/journal/verif-journal.mjs cout [modules…]   (avec et sans, en alternance)
   Rendu logiciel : les cadences ne valent qu'en comparaison. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname), BRIQ = path.resolve(ICI, '..'), VOY = path.resolve(BRIQ, '..');
const [quoi = 'pannes', ...noms] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--allow-file-access-from-files'] }); // comme l'application Android
const taille = { width: 800, height: 500 };
const attendre = (p, ms) => p.waitForTimeout(ms);
const urlDe = (m) => 'file://' + (m === 'boutique' ? path.join(VOY, 'boutique', 'index.html') : path.join(BRIQ, m, 'index.html'));
const JOURNAL = fs.readFileSync(path.join(ICI, 'journal.js'), 'utf8');
const releve = (p) => p.evaluate(async () => { const r = await window.__VJ.lire(), v = window.__VJ.etat().vid; return { etat: window.__VJ.etat(), ev: r.ev.filter((e) => e.vid === v), visite: r.visites.find((x) => x.vid === v), img: r.img.filter((i) => i.vid === v).length }; });
const GRAVES = ['signalement', 'gel', 'gel-en-cours', 'image-figee', 'noir-total', 'noir-partiel', 'image-unie', 'sans-image', 'erreur', 'webgl', 'contexte-perdu', 'sans-effet', 'appuis-repetes'];

if (quoi === 'pannes') {
  const cas = [
    ['figer', 'image-figee', 13000], ['redessiner', 'image-figee', 13000], ['partiel', 'noir-partiel', 7000], ['total', 'noir-total', 7000],
    ['erreur', 'erreur', 2000], ['contexte', 'contexte-perdu', 3000], ['mort', 'sans-effet-possible|sans-effet', 3000], ['geler', 'gel', 44000], ['rien', '', 25000],
  ].filter((c) => !noms.length || noms.includes(c[0]));
  await Promise.all(cas.map(async ([id, attendu, duree]) => {
    const c = await b.newContext({ viewport: taille, hasTouch: true }), p = await c.newPage();
    await p.goto('file://' + path.join(ICI, 'banc.html')); await attendre(p, 9000);
    const touche = () => p.locator('#' + id).tap({ timeout: 60000 });
    await touche();
    if (id === 'mort') { await attendre(p, 700); await touche(); await attendre(p, 700); await touche(); }
    await attendre(p, duree);
    const r = await releve(p);
    const types = [...new Set(r.ev.map((e) => e.type))];
    const graves = types.filter((t) => GRAVES.includes(t));
    const vu = attendu ? types.some((t) => attendu.split('|').includes(t)) : graves.length === 0;
    const det = r.ev.filter((e) => attendu.split('|').includes(e.type)).map((e) => JSON.stringify({ d: e.d.duree, n: e.d.partNoire, q: e.d.dessins, t: e.d.texte, i: e.d.indice, r: e.d.repetes, img: !!e.img }));
    console.log((vu ? 'VU    ' : 'RATÉ  ') + id.padEnd(11), '→', graves.join(', ') || '(rien)', '|', det.slice(0, 3).join(' '), '| captures', r.img);
    await c.close();
  }));
} else if (quoi === 'sains') {
  await Promise.all((noms.length ? noms : ['chaos', 'lave', 'nimbus', 'boutique']).map(async (m) => {
    const c = await b.newContext({ viewport: taille, hasTouch: true }), p = await c.newPage();
    await p.addInitScript({ content: JOURNAL });
    await p.goto(urlDe(m)); await attendre(p, 62000);
    const r = await releve(p);
    const g = r.ev.filter((e) => GRAVES.includes(e.type) && !(e.type === 'gel' && e.d.auDemarrage));
    console.log(m.padEnd(10), 'faux signalements :', g.length, JSON.stringify(g.map((e) => [e.type, e.ms, e.d.duree, e.d.partNoire, e.d.texte])), '| 1re image', r.visite.mesures.premiereImage, 'ms | médiane', r.visite.mesures.mediane, '| noir max', r.visite.mesures.noirMax, '% | captures', r.img);
    await c.close();
  }));
} else if (quoi === 'cout') {
  const mesurer = async (m, avec) => {
    const c = await b.newContext({ viewport: taille, hasTouch: true }), p = await c.newPage();
    await p.addInitScript(() => {
      window.__m = { d: [], js: 0 }; const raf = window.requestAnimationFrame.bind(window); let prec = 0;
      const pas = (t) => { if (prec && performance.now() > 6000) window.__m.d.push(t - prec); prec = t; raf(pas); }; raf(pas);
    });
    if (avec) await p.addInitScript({ content: JOURNAL });
    const cdp = await c.newCDPSession(p); await cdp.send('Performance.enable');
    await p.goto(urlDe(m)); await attendre(p, 6000);
    const lire = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const a = await lire(); await attendre(p, 15000); const z = await lire();
    const d = (await p.evaluate(() => window.__m.d)).sort((x, y) => x - y);
    await c.close();
    return { n: d.length, moy: d.reduce((s, v) => s + v, 0) / d.length, med: d[d.length >> 1], p95: d[Math.floor(d.length * 0.95)], a100: d.filter((v) => v > 100).length, script: 1000 * (z.ScriptDuration - a.ScriptDuration) / d.length, tache: 1000 * (z.TaskDuration - a.TaskDuration) / d.length };
  };
  for (const m of noms.length ? noms : ['chaos', 'lave', 'nimbus']) {
    const S = [], A = [];
    for (let i = 0; i < 2; i++) { S.push(await mesurer(m, false)); A.push(await mesurer(m, true)); }
    const f = (l, k) => (l.reduce((s, x) => s + x[k], 0) / l.length).toFixed(2);
    for (const [n, l] of [['sans', S], ['avec', A]]) console.log(m.padEnd(8), n, `images ${f(l, 'n')} | moyenne ${f(l, 'moy')} ms | médiane ${f(l, 'med')} | 95e ${f(l, 'p95')} | > 100 ms ${f(l, 'a100')} | script ${f(l, 'script')} ms/image | fil principal ${f(l, 'tache')} ms/image`);
  }
}
await b.close();
