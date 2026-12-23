// Contrôle du flocon. node verif-flocon.mjs (croissance seule) ; avec --ecran : la page, dans un navigateur (par pw.sh).
import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ici = path.dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url); let rates = 0;
const dire = (ok, nom, plus) => { if (!ok) rates++; console.log((ok ? 'bon   ' : 'RATÉ  ') + nom + (plus !== undefined ? ' : ' + plus : '')); };
req('./cr-flocon-sim.js');
const CR = globalThis.CR, K = CR.floconNoyau(), V = CR.floconVoyages, v = V.liste[0];
const pousser = (m, f) => { while (m.phase() < f && !m.fini) m.avancer(); return m; };
{
  const a = pousser(new K.Moteur({ graine: 5, meteo: v.meteo }), 0.4), b = pousser(new K.Moteur({ graine: 5, meteo: v.meteo }), 0.4);
  dire(a.empreinte() === b.empreinte() && a.pas === b.pas, 'même graine, même ciel, même flocon', a.empreinte());
  // un jumeau : même passé, une couche changée ensuite
  const m2 = JSON.parse(JSON.stringify(v.meteo)); for (const p of m2.temp.concat(m2.vap)) if (p.t > 0.45) p.v = p.v < 0 ? -14.5 : 60;
  const t0 = a.instantane(), j = new K.Moteur({ graine: 5, meteo: m2 }); j.reprendre(t0); pousser(a, 0.55); pousser(j, 0.55);
  let avant = 0, apres = 0; for (let i = 0; i < K.TOTAL; i++) if (a.gel[i] !== j.gel[i]) (K.dist[i] < 0.38 * K.BUT && (a.ne[i] >= 0 && a.ne[i] < t0.pas || j.ne[i] >= 0 && j.ne[i] < t0.pas) ? avant++ : apres++);
  dire(avant === 0 && apres > 200, 'le jumeau coïncide avant le geste et diffère après', avant + ' / ' + apres);
  const e = b.serrer(), c = new K.Moteur({ graine: 5, meteo: v.meteo }); c.desserrer(e); let f = 0; for (let i = 0; i < K.TOTAL; i++) if (c.gel[i] !== b.gel[i] || c.ne[i] !== b.ne[i]) f++;
  const jl = Math.max(...b.journal.map((x, i) => Math.abs(x - c.journal[i]))); dire(f === 0 && jl < 1e-6, 'l’état serré se relit (cellules, journal)', f + ', écart ' + jl);
  // le doigt : il assèche ou il charge sa région, l'autre côté ne le sent qu'à peine
  // (dix fois moins : la pointe la plus avancée date la couche d'air de tout le flocon) ; rejoué, il refait la même chose
  const dep = b.instantane(), tip = b.rayon + 4, essai = (sec) => { const g = []; if (sec !== null) for (let p = dep.pas; p < dep.pas + 900; p += 4) g.push([p, tip, 0, 15, 0.4, sec]); const m = new K.Moteur({ graine: 5, meteo: v.meteo, gestes: g }); m.reprendre(dep); for (let i = 0; i < 900; i++) m.avancer(); const n = [0, 0]; for (let i = 0; i < K.TOTAL; i++) if (m.gel[i] && m.ne[i] >= dep.pas) { const q = i % K.N - K.C, r = (i / K.N | 0) - K.C, x = q + r / 2, y = r * K.SQ3; if (Math.hypot(x - tip, y) < 15) n[0]++; if (Math.hypot(x + tip, y) < 15) n[1]++; } return [n, m.empreinte()]; };
  const rien = essai(null), sec = essai(1), hum = essai(0), hum2 = essai(0); dire(sec[0][0] < rien[0][0] * 0.6 && hum[0][0] > rien[0][0] * 1.25 && Math.abs(sec[0][1] - rien[0][1]) * 10 < rien[0][0] - sec[0][0] && Math.abs(hum[0][1] - rien[0][1]) * 10 < hum[0][0] - rien[0][0] && hum[1] === hum2[1], 'assécher et humidifier agissent là où est le doigt (cellules nées : rien, sec, humide / en face)', [rien, sec, hum].map((x) => x[0].join('/')).join('  '));
  // six bras parents, pas copies
  const rayons = [0, 1, 2, 3, 4, 5].map((k) => { let m = 0; for (let i = 0; i < K.TOTAL; i++) if (b.gel[i]) { const q = i % K.N - K.C, r = (i / K.N | 0) - K.C, an = Math.atan2(r * K.SQ3, q + r / 2) - k * Math.PI / 3; if (Math.cos(an) > 0.99 && K.dist[i] > m) m = K.dist[i]; } return m; });
  dire(Math.max(...rayons) - Math.min(...rayons) < 6, 'les six bras avancent ensemble (cellules)', rayons.map((x) => x.toFixed(0)).join(' '));
  const noms = [[-15, 4], [-15, 17], [-14.5, 40], [-14.5, 58], [-5, 40]].map((x) => K.decrire(...x)).join(' '); dire(noms === 'plaque secteurs etoile fougere colonnes', 'domaines de Nakaya', noms);
}
if (process.argv.includes('--ecran')) {
  const { chromium } = createRequire('/home/user/Fascination/')('playwright'), n = await chromium.launch(), p = await n.newPage({ viewport: { width: 390, height: 844 } }), er = [];
  p.on('pageerror', (e) => er.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || /nuanceur|lien/.test(m.text())) er.push(m.text().slice(0, 300)); });
  await p.goto('file://' + ici + '/banc-flocon.html?gel'); await p.waitForFunction(() => window.__cr && __cr.instance._.pret(), null, { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const I = __cr.instance, out = {}, pause = (ms) => new Promise((ok) => setTimeout(ok, ms)), hote = document.querySelector('.cr-hote');
    const noirs = () => { const g = I._.R.gl(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, d = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, d); let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] === 0) k++; return k; };
    __cr.dessiner(0.3); await pause(600); out.lumieres = {};
    for (const l of ['velours', 'couleurs', 'clair']) { I._.poser({ lumiere: l, zoom: 1 }); __cr.dessiner(0.016); const k = noirs(); __cr.dessiner(0.016); out.lumieres[l] = Object.assign({ noirs: k }, __cr.ctx.noyau.lumiere(hote)); }
    I._.poser({ lumiere: 'velours' }); I.regler('vitesse', 4);
    // la croissance suit le temps réel, quelle que soit la durée d'une image : même départ, quatre cadences, image réduite
    const d = CR.floconDepart, brut = Uint8Array.from(atob(d.b64), (c) => c.charCodeAt(0)), oct = new Uint8Array(await new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    I.taille(120, 180, 1); out.allure = []; out.cadence = [];
    for (const ms of [16, 33, 120, 300]) {
      I._.semer({ graine: d.graine, meteo: d.meteo, etat: { bord: d.bord, pas: d.pas, octets: oct.slice() } }); while (!I._.pret()) await pause(20);
      const a = I._.info().pas, t = performance.now(); let n = 0, prec = t; while (performance.now() - t < 5000) { const u = performance.now(); __cr.dessiner((u - prec) / 1000 || 0.016); prec = u; n++; await pause(Math.max(0, ms - (performance.now() - u))); }
      out.allure.push(I._.info().pas - a); out.cadence.push(Math.round(5000 / n));
    }
    I.taille(390, 844, 1); __cr.dessiner(0.016);
    const e = JSON.parse(JSON.stringify(I.etat())); I.restaurer(e); out.etat = JSON.stringify(I.etat()) === JSON.stringify(e);
    I.pause(true); __cr.dessiner(0.016); await pause(500); const ph = I._.info().pas; await pause(900); out.pause = I._.info().pas - ph; I.pause(false);
    const ph2 = await I.photo(900); out.photo = [ph2.width, ph2.height]; __cr.dessiner(0.016); out.apresPhoto = noirs();
    return out;
  });
  for (const l in r.lumieres) dire(r.lumieres[l].noirs === 0 && r.lumieres[l].ecart > 6, 'lumière ' + l, JSON.stringify(r.lumieres[l]));
  const m = Math.max(...r.allure), i = Math.min(...r.allure); dire(i > 0 && m / i < 1.35, 'croissance en temps réel (pas en 5 s, à ' + r.cadence.join(', ') + ' ms par image)', r.allure.join(' '));
  dire(r.etat, 'état relu à l’identique'); dire(r.pause <= 1, 'la pause arrête la croissance', r.pause + ' pas'); dire(r.photo[0] === 900 && r.apresPhoto === 0, 'photo', r.photo.join('×'));
  const c = await p.locator('canvas.cr-toile').first().boundingBox(); await p.mouse.click(c.x + c.width / 2, c.y + c.height / 2); await p.waitForTimeout(900);
  const lu = await p.evaluate(() => { __cr.dessiner(0.016); return document.querySelector('.cr-flocon-lecture').innerText; }); dire(/°C/.test(lu), 'toucher une branche dit sa naissance', lu.replace('\n', ' / '));
  const r2 = await p.evaluate(async () => {
    const I = __cr.instance, N = __cr.ctx.noyau, out = {}, pause = (ms) => new Promise((ok) => setTimeout(ok, ms)), hote = document.querySelector('.cr-hote');
    I.regler('vitesse', 0); __cr.dessiner(0.016); await pause(700);
    let t = performance.now(); const q = await I.plaque(); out.plaque = { ms: Math.round(performance.now() - t), type: q.type, l: q.carte.l, ko: Math.round(JSON.stringify(q).length / 1024), journal: q.journal.map((x) => x.air).join(' '), nom: q.nom, etat: !!(q.etat && q.etat.serre) };
    const d = N.plaqueLire(q); let n = 0, max = 0; for (let i = 0; i < d.l * d.h; i++) { if (d.rvb[i * 3]) n++; if (d.rvb[i * 3 + 2] > max) max = d.rvb[i * 3 + 2]; } out.plaque.plein = +(n / d.l / d.h).toFixed(3); out.plaque.age = max;
    // partir sur un autre flocon, puis rouvrir la plaque : son état doit être là aussitôt
    I._.semer({ graine: 3, meteo: CR.floconVoyages.liste[1].meteo, jusqu: 0.2 }); I.regler('vitesse', 1); while (I._.info().phase < 0.05) { __cr.dessiner(0.03); await pause(60); }
    I.regler('vitesse', 0); t = performance.now(); I.restaurer(q.etat); const memes = JSON.stringify(I.etat().serre) === JSON.stringify(q.etat.serre); while (!I._.pret() || I._.info().rayon < 50) await pause(10); out.retour = { ms: Math.round(performance.now() - t), phase: I._.info().phase, voulue: q.etat.phase, memes };
    for (let i = 0; i < 8; i++) __cr.dessiner(0.1);
    // perte de la carte graphique, puis retour
    const avant = N.lumiere(hote); I._.R.contexte().forcerPerte(); await pause(500); __cr.dessiner(0.016); I._.R.contexte().forcerRetour(); await pause(900); __cr.dessiner(0.016); __cr.dessiner(0.016); const apres = N.lumiere(hote); out.perte = [avant.moyenne, apres.moyenne, avant.ecart, apres.ecart].map((x) => +x.toFixed(1));
    return out;
  });
  dire(r2.plaque.etat && r2.plaque.plein > 0.1 && r2.plaque.plein < 0.8 && r2.plaque.age > 100, 'plaque', JSON.stringify(r2.plaque));
  dire(r2.retour.ms < 1500 && r2.retour.memes && Math.abs(r2.retour.phase - r2.retour.voulue) < 0.006, 'restaurer est immédiat', JSON.stringify(r2.retour));
  dire(Math.abs(r2.perte[0] - r2.perte[1]) < 3 && Math.abs(r2.perte[2] - r2.perte[3]) < 3, 'perte puis retour du contexte (moyennes, écarts)', r2.perte.join(' '));
  // une carte graphique sans cible flottante
  const p2 = await n.newPage({ viewport: { width: 390, height: 844 } }), er2 = []; p2.on('pageerror', (e) => er2.push(e.message)); p2.on('console', (m) => { if (m.type() === 'error' || /nuanceur|lien/.test(m.text())) er2.push(m.text().slice(0, 300)); });
  await p2.addInitScript(() => { const g = WebGL2RenderingContext.prototype.getExtension; WebGL2RenderingContext.prototype.getExtension = function (n) { return /color_buffer|float_linear/.test(n) ? null : g.call(this, n); }; });
  await p2.goto('file://' + ici + '/banc-flocon.html?gel'); await p2.waitForFunction(() => window.__cr && __cr.instance._.pret(), null, { timeout: 60000 });
  const sf = await p2.evaluate(() => { for (let i = 0; i < 10; i++) __cr.dessiner(0.1); return Object.assign({ repli: __cr.instance._.R.sansFlottant(), gl: __cr.instance._.R.gl().getError() }, __cr.ctx.noyau.lumiere(document.querySelector('.cr-hote'))); });
  dire(sf.repli && !er2.length && sf.ecart > 10 && !sf.gl, 'sans cible flottante', JSON.stringify(sf) + er2.join(' | ')); if (process.env.CAPTURE) await p2.screenshot({ path: process.env.CAPTURE });
  dire(!er.length, 'aucune erreur', er.join(' | ')); await n.close();
}
console.log(rates ? rates + ' raté(s)' : 'tout est bon'); process.exit(rates ? 1 : 0);
