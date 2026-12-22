// Contrôle de la coquille, du noyau, du son et du tube de flammes. Une minute environ.
// Usage : node banc.mjs [dossier des captures]      (Chromium par Playwright, rendu logiciel : les durées ne valent qu'en comparaison)
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ICI = dirname(fileURLToPath(import.meta.url));
const SORTIE = process.argv[2] || null;
if (SORTIE) mkdirSync(SORTIE, { recursive: true });
const page0 = process.env.PAGE || 'index.html';
let rates = 0;
const verifier = (nom, ok, detail = '') => { if (!ok) rates++; console.log((ok ? '  ok   ' : '  RATÉ ') + nom + (detail ? '  — ' + detail : '')); };

const b = await chromium.launch();
async function ouvrir(q = '?manuel&banc=flammes', l = 390, h = 844, fichier = page0) {
  const p = await b.newPage({ viewport: { width: l, height: h }, deviceScaleFactor: 1, hasTouch: false });
  p.erreurs = []; p.requetes = [];
  p.on('pageerror', (e) => p.erreurs.push(String(e.message || e)));
  p.on('console', (m) => { if (m.type() === 'error') p.erreurs.push(m.text()); });
  p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) p.requetes.push(r.url()); });
  await p.goto('file://' + join(ICI, fichier) + q);
  await p.waitForFunction(() => window.__cy);
  await p.waitForTimeout(250);
  return p;
}
const avancer = (p, s) => p.evaluate((s) => window.__cy.avancer(s), s);

console.log('Modèle du tube');
let p = await ouvrir();
await avancer(p, 1.5);
const m = await p.evaluate(() => {
  const M = CY.bancs.flammes.modele, L = 1.8, c = 258;
  const res = M.resonancesDe(L, 'ferme', c), r5 = res.find((r) => r.n === 5);
  const entre = (5.5 * c) / (2 * L);
  const ouv = M.resonancesDe(L, 'ouvert', c).find((r) => r.n === 5);
  return {
    f5: r5.freq, th5: (5 * c) / (2 * L), pic: M.reponseDe(r5.freq, L, 'ferme', c), creux: M.reponseDe(entre, L, 'ferme', c),
    a: M.reponseDe(r5.freq * 0.985, L, 'ferme', c), b: M.reponseDe(r5.freq * 1.015, L, 'ferme', c),
    ouv: ouv.freq, thOuv: (9 * c) / (4 * (L + 0.024)), picOuv: M.reponseDe(ouv.freq, L, 'ouvert', c),
    sans: M.resonancesDe(L, 'feutre', c).length,
  };
});
verifier('résonance fermée n = 5 à n·c/2L', Math.abs(m.f5 - m.th5) < 0.01, m.f5.toFixed(1) + ' Hz');
verifier('la réponse culmine à la résonance', m.pic > m.a && m.pic > m.b && m.pic > 6 * m.creux, `pic ${m.pic.toFixed(2)}, à ±1,5 % ${m.a.toFixed(2)}/${m.b.toFixed(2)}, entre deux ${m.creux.toFixed(2)}`);
verifier('bout ouvert : (2n−1)·c/4(L+ΔL)', Math.abs(m.ouv - m.thOuv) < 0.01 && m.picOuv > 0.5, m.ouv.toFixed(1) + ' Hz, réponse ' + m.picOuv.toFixed(2));
verifier('bout feutré : aucune résonance', m.sans === 0);

let s = await p.evaluate(() => __cy.instance.sonde());
const attendus = [0.1, 0.3, 0.5, 0.7, 0.9];
verifier('5 nœuds à leur place', s.noeuds.length === 5 && s.noeuds.every((x, i) => Math.abs(x - attendus[i]) < 0.012), s.noeuds.map((x) => x.toFixed(3)).join(' '));
const hMax = Math.max(...s.hauteurs), hMin = Math.min(...s.hauteurs);
verifier('flammes contrastées à la résonance', hMax > 3.5 * hMin, `de ${hMin.toFixed(0)} à ${hMax.toFixed(0)} px`);
await p.evaluate(() => __cy.noyau.regler({ amplitude: 0 })); await avancer(p, 2.5);
s = await p.evaluate(() => __cy.instance.sonde());
verifier('note éteinte : une veilleuse égale', Math.max(...s.hauteurs) < 1.6 * Math.min(...s.hauteurs) && Math.max(...s.hauteurs) < 0.15 * s.geom.Hm, `${Math.min(...s.hauteurs).toFixed(0)}–${Math.max(...s.hauteurs).toFixed(0)} px`);
await p.evaluate(() => __cy.noyau.regler({ amplitude: 0.7 }));

console.log('Note commune et transposition');
const t = await p.evaluate(() => {
  __cy.noyau.poser({ freq: 2000 }); __cy.avancer(0.3);
  const s = __cy.instance.sonde();
  const mention = document.querySelector('.cy-mention').textContent;
  __cy.noyau.source('verre-1', { freq: 523.25, amplitude: 0.9, timbre: 'verre' }); __cy.avancer(0.6);
  const d = __cy.noyau.note.composantes.map((c) => c.id + ':' + c.freq.toFixed(0) + ':' + c.amplitude.toFixed(2));
  __cy.noyau.retirer('verre-1', 0.3); __cy.avancer(2);
  return { f: s.freq, o: s.octaves, mention, d, apres: __cy.noyau.note.freq, molette: __cy.noyau.molette.freq, n: __cy.noyau.note.composantes.length };
});
verifier('2000 Hz entendus deux octaves plus bas', t.o === -2 && Math.abs(t.f - 500) < 1, t.mention);
verifier('le verre frotté domine, la molette s’efface', t.d[0].startsWith('verre-1') && t.d.slice(1).every((x) => +x.split(':')[2] < 0.05), t.d.join(' '));
verifier('la note ramassée reste sur la molette', Math.abs(t.apres - 523.25) < 1 && t.n === 1, t.apres.toFixed(1) + ' Hz');

console.log('Molette');
await p.evaluate(() => { __cy.noyau.poser({ freq: 372 }); __cy.app.molette.recoller(); __cy.avancer(0.2); });
const boite = await p.locator('.cy-molette canvas').boundingBox();
const xm = boite.x + boite.width / 2, ym = boite.y + 30;
const ppo = Math.min(250, Math.max(130, boite.width / 2.5));
await p.mouse.move(xm, ym); await p.mouse.down();
const cibleDx = Math.log2(372 / 359.5) * ppo;       // tout près de la résonance à 358,3 Hz
for (let i = 1; i <= 12; i++) await p.mouse.move(xm + (cibleDx * i) / 12, ym);
await p.waitForTimeout(150);
await p.mouse.up();
await avancer(p, 0.5);
const fm = await p.evaluate(() => __cy.noyau.note.freq);
verifier('la molette s’arrête sur la résonance voisine', Math.abs(fm - 358.33) < 0.6, fm.toFixed(2) + ' Hz');
await p.click('.cy-apres'); await avancer(p, 0.8);
const fs = await p.evaluate(() => __cy.noyau.note.freq);
verifier('le chevron va à la résonance suivante', Math.abs(fs - (6 * 258) / 3.6) < 1, fs.toFixed(1) + ' Hz');

console.log('Réglages, état, photo, contexte');
const e = await p.evaluate(async () => {
  const i = __cy.instance;
  i.regler('L', 1.33); i.regler('bout', 'ouvert'); i.regler('style', 'opale'); i.regler('onde', true);
  const a = JSON.stringify(i.etat());
  i.appliquer('collines');
  i.restaurer(JSON.parse(a));
  const meme = JSON.stringify(i.etat()) === a;
  __cy.avancer(0.5);
  const ph = await i.photo(2400);
  for (const pr of i.prereglages()) { i.appliquer(pr.id); __cy.avancer(0.2); }
  i.actif(false); i.actif(true);
  return { meme, l: ph.width, h: ph.height };
});
verifier('restaurer(etat()) redonne le même état', e.meme);
verifier('photo en haute définition', e.l >= 1800 && e.h >= 1800, e.l + ' × ' + e.h);
const perte = await p.evaluate(async () => {
  const c = document.querySelector('.cy-hote.on canvas'), x = c.getContext('webgl2').getExtension('WEBGL_lose_context');
  x.loseContext(); await new Promise((r) => setTimeout(r, 200)); __cy.avancer(0.1);
  x.restoreContext(); await new Promise((r) => setTimeout(r, 400)); __cy.avancer(0.5);
  const g = c.getContext('webgl2'), px = new Uint8Array(4);
  g.readPixels(c.width >> 1, c.height >> 1, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
  return { perdu: g.isContextLost(), px: Array.from(px) };
});
verifier('contexte graphique perdu puis repris', !perte.perdu && perte.px[0] + perte.px[1] + perte.px[2] > 0, perte.px.join(','));
const temps = await p.evaluate(() => { const t0 = performance.now(); __cy.avancer(1); return (performance.now() - t0) / 60; });
console.log('  mesure : ' + temps.toFixed(1) + ' ms de calcul par image côté programme (le dessin lui-même n’est pas compté)');
verifier('aucune erreur, aucune requête réseau', !p.erreurs.length && !p.requetes.length, [...p.erreurs, ...p.requetes].slice(0, 3).join(' | '));
await p.close();

console.log('Tiroir');
p = await ouvrir();
await p.click('.cy-plus'); await avancer(p, 0.1);
verifier('rien ne se lit à travers le tiroir', await p.evaluate(() => getComputedStyle(document.querySelector('.cy-pupitre')).visibility === 'hidden'));
const tir = await p.evaluate(() => ({ ouvert: !document.querySelector('.cy-tiroir').hidden, pre: document.querySelectorAll('.cy-pre').length }));
await p.locator('.cy-pre').nth(1).click(); await avancer(p, 1);
const apresPre = await p.evaluate(() => ({ f: __cy.noyau.note.freq, retour: window.voyagesBack(), ferme: document.querySelector('.cy-tiroir').hidden }));
verifier('tiroir : préréglages, et le retour le ferme', tir.ouvert && tir.pre === 7 && Math.abs(apresPre.f - (2 * 258) / 3.6) < 1 && apresPre.retour === true && apresPre.ferme, tir.pre + ' préréglages, ' + apresPre.f.toFixed(1) + ' Hz');
await p.close();

console.log('Empreinte et carnet');
p = await ouvrir('?manuel&banc=flammes');
await avancer(p, 1.5);
await p.mouse.move(195, 330); await p.mouse.down(); await p.waitForTimeout(1100); await p.mouse.up();
await p.waitForFunction(() => window.__cy.app.carnet.nombre > 0, null, { timeout: 90000 });
const emp = await p.evaluate(async () => {
  for (const a of document.getAnimations()) a.finish();
  const K = __cy.app.carnet, c = await K.coffre.lire((await K.coffre.liste())[0].id), d = c.donnees;
  const planche = await K.planche(d);
  __cy.app.ouvrir('cuve'); __cy.noyau.poser({ freq: 150 }); __cy.avancer(0.2);
  await K.rouvrir(d); __cy.avancer(0.2);
  return { banc: __cy.app.courant, f: __cy.noyau.note.freq, f0: d.note.freq, meme: JSON.stringify(__cy.instance.etat()) === JSON.stringify(await K.deployer(d.etat)), l: planche.width };
});
verifier('appui long : l’empreinte entre au carnet', true);
verifier('la planche rouvre l’instrument dans son état', emp.banc === 'flammes' && Math.abs(emp.f - emp.f0) < 0.5 && emp.meme, emp.f.toFixed(1) + ' Hz');
verifier('export en haute définition', emp.l >= 2400, emp.l + ' px de large');
verifier('carnet sans erreur', !p.erreurs.length, p.erreurs.slice(0, 2).join(' | '));
await p.close();

console.log('Concert, console, spectacle');
p = await ouvrir('?manuel&banc=flammes');
const conc = await p.evaluate(() => {
  __cy.noyau.poser({ freq: 440 }); __cy.app.ouvrir('concert'); __cy.avancer(0.4);
  const tuiles = document.querySelectorAll('.cy-tuile').length, dit = [...document.querySelectorAll('.cy-tuile-nom small')].map((e) => e.textContent.replace('\n', ' : '));
  const detourees = ['flammes', 'plaque', 'cuve', 'verre'].every((id) => __cy.app.instances[id].ctx.detoure === true && !!__cy.app.instances[id].ctx.lumiere);
  __cy.noyau.regler({ freq: 358.33 }); __cy.avancer(0.7);
  const s = __cy.instance.sonde();
  // la flamme ne doit changer qu'à l'arrivée de la vague
  const loin = s.tuiles.find((t) => t.id === 'flammes');
  __cy.instance.rapprocher('flammes'); __cy.avancer(0.3);
  const fin = document.querySelectorAll('.cy-tuile.proche').length;
  __cy.app.ouvrir('flammes'); __cy.avancer(0.2);
  const c = __cy.app.instances.flammes.ctx;
  return { tuiles, dit, detourees, retard: loin.retard, ondes: s.ondes, fin, reste: document.querySelectorAll('.cy-tuile').length, style: document.querySelector('.cy-hote[data-banc=flammes]').style.cssText, rendu: !c.detoure && !c.lumiere && !c.compact, retardRendu: __cy.noyau.retard };
});
verifier('concert : quatre instruments, transposition dite', conc.tuiles === 4 && conc.dit.length === 4 && conc.dit.some((t) => /octave/.test(t)), conc.dit.join(' · '));
verifier('salle : détourés, sous une même lumière', conc.detourees);
verifier('une vague part et la note arrive avec retard', conc.ondes >= 1 && conc.retard > 0.2 && conc.retard <= 1.6, conc.retard.toFixed(2) + ' s jusqu’au fond');
verifier('un seul rapproché, puis tout est rendu', conc.fin === 1 && conc.reste === 0 && conc.style === '' && conc.rendu && conc.retardRendu === 0);
const cons = await p.evaluate(() => {
  const K = __cy.app.console, l = K.etapes();
  K.moment();
  return { n: l.length, duree: l.reduce((a, s) => a + s.duree, 0), suite: K.suite.length };
});
verifier('spectacle de 10 à 12 minutes', cons.duree >= 600 && cons.duree <= 720, Math.floor(cons.duree / 60) + ' min ' + (cons.duree % 60) + ' s, ' + cons.n + ' étapes');
verifier('console : un moment ajouté', cons.suite === 1);
await p.close();

console.log('Écoute (une musique d’essai, 220 et 330 Hz)');
{
  const fe = 44100, n = fe * 5, wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(fe, 24); wav.writeUInt32LE(fe * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(32000 * (0.5 * Math.sin((2 * Math.PI * 220 * i) / fe) + 0.25 * Math.sin((2 * Math.PI * 330 * i) / fe))), 44 + i * 2);
  p = await ouvrir('?banc=flammes');
  await p.click('.cy-plus');
  const choix = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: 'Jouer une musique de l’appareil' }).click();
  await (await choix).setFiles({ name: 'essai.wav', mimeType: 'audio/wav', buffer: wav });
  await p.waitForTimeout(1800);
  const c = await p.evaluate(() => __cy.noyau.note.composantes.map((x) => ({ id: x.id, f: x.freq, a: x.amplitude })));
  verifier('deux composantes entendues et envoyées à la note', c.length >= 2 && Math.abs(c[0].f - 220) < 3 && Math.abs(c[1].f - 330) < 3 && c[0].id.startsWith('musique'), c.map((x) => x.f.toFixed(1) + ' Hz').join(', '));
  await p.click('.cy-puce button'); await p.waitForTimeout(500);
  verifier('arrêt immédiat, la molette reprend', await p.evaluate(() => !__cy.app.ecoute.source && __cy.noyau.molette.active && document.querySelector('.cy-puce').hidden));
  verifier('écoute sans erreur', !p.erreurs.length, p.erreurs.slice(0, 2).join(' | '));
  await p.close();
}

console.log('Plaque dessinée, gestes enregistrés, réglages repris');
{
  const contexte = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const nouvelle = async (q) => {
    const x = await contexte.newPage(); x.erreurs = [];
    x.on('pageerror', (e) => x.erreurs.push(String(e.message || e)));
    x.on('console', (m) => { if (m.type() === 'error') x.erreurs.push(m.text()); });
    await x.goto('file://' + join(ICI, page0) + q); await x.waitForFunction(() => window.__cy); await x.waitForTimeout(250);
    return x;
  };
  p = await nouvelle('?manuel');
  await avancer(p, 0.6);
  await p.click('.cy-plus'); await p.click('.cy-phare'); await avancer(p, 1.2);
  const c = await p.evaluate(() => __cy.instance.cadre());
  const cx = c.x + c.l / 2, cy = c.y + c.h * 0.48, R = Math.min(c.l, c.h) * 0.36;
  const pt = (k) => { const a = (k / 40) * Math.PI * 2, r = R * (1 + 0.2 * Math.cos(a - 1.57) + 0.1 * Math.cos(3 * a)); return [cx + r * Math.cos(a), cy + r * Math.sin(a) * 0.95]; };
  await p.mouse.move(...pt(0)); await p.mouse.down();
  for (let k = 1; k <= 40; k++) await p.mouse.move(...pt(k));
  await p.mouse.up(); await avancer(p, 5);
  const des = await p.evaluate(async () => {
    const forme = () => __cy.instance.reglages().find((r) => r.cle === 'forme').valeur;
    const avant = forme(), e = await __cy.app.carnet.ramasser();
    for (const a of document.getAnimations()) a.finish();
    __cy.instance.appliquer(__cy.instance.prereglages()[0].id); __cy.avancer(0.5);
    const entre = forme();
    await __cy.app.carnet.rouvrir(e); __cy.avancer(0.5);
    return { avant, entre, apres: forme(), ko: Math.round((JSON.stringify(e.etat).length + e.image.length) / 1024) };
  });
  verifier('une plaque dessinée se ramasse et se rouvre', des.avant === 'dessin' && des.entre !== 'dessin' && des.apres === 'dessin', des.ko + ' Ko la planche');

  // un geste enregistré puis rejoué sur les flammes : allonger le tube au doigt
  await p.evaluate(() => { __cy.app.ouvrir('flammes'); __cy.avancer(0.3); __cy.instance.regler('L', 1.4); __cy.app.console.ouvrir(); });
  await p.getByRole('button', { name: 'Enregistrer en direct' }).click();
  await avancer(p, 0.4);
  const prise = await p.evaluate(() => __cy.instance.sonde().geom);
  await p.mouse.move(prise.x1 + prise.r, prise.yc); await p.mouse.down();
  for (let k = 1; k <= 8; k++) { await p.mouse.move(prise.x1 + prise.r + 7 * k, prise.yc); await avancer(p, 0.05); }
  await p.mouse.up(); await avancer(p, 0.3);
  const L1 = await p.evaluate(() => __cy.instance.etat().L);
  await p.click('.cy-rec button');
  const etapes = await p.evaluate(() => __cy.app.console.suite.map((s) => ({ g: (s.gestes || []).length, d: s.duree })));
  await p.evaluate(() => { __cy.app.console.fermer(); __cy.instance.regler('L', 1.4); __cy.app.console.lancer(__cy.app.console.suite, 'essai'); });
  await p.waitForFunction((L) => Math.abs(__cy.instance.etat().L - L) < 0.05, L1, { timeout: 30000 }).catch(() => {});
  const L2 = await p.evaluate(() => { const L = __cy.instance.etat().L; __cy.app.console.arreter(); return L; });
  verifier('les gestes au doigt sont enregistrés et rejoués', L1 > 1.5 && etapes[0].g > 5 && Math.abs(L2 - L1) < 0.05, `tube ${L1.toFixed(2)} m, rejoué ${L2.toFixed(2)} m, ${etapes[0].g} points`);
  verifier('dessin et rejeu sans erreur', !p.erreurs.length, p.erreurs.slice(0, 2).join(' | '));

  // les réglages d'une visite à la suivante
  await p.evaluate(() => { __cy.instance.regler('style', 'opale'); __cy.instance.regler('gaz', 'air'); __cy.avancer(2.5); });
  await p.close();
  p = await nouvelle('?manuel&banc=flammes');
  const repris = await p.evaluate(() => __cy.instance.etat());
  verifier('réglages repris à la visite suivante', repris.style === 'opale' && repris.gaz === 'air', repris.style + ', ' + repris.gaz);
  await p.close(); await contexte.close();
}

console.log('Sons de la nature');
p = await ouvrir('?banc=flammes');
await p.click('.cy-plus'); await p.getByRole('button', { name: 'Vent', exact: true }).click();
await p.waitForTimeout(2500);
const nat = await p.evaluate(() => ({ src: __cy.app.ecoute.source, c: __cy.noyau.note.composantes.map((x) => x.id + ' ' + Math.round(x.freq)), voix: CY.son.sonde().voix.length }));
verifier('le vent devient des composantes de la note, sans être doublé par la synthèse', nat.src === 'nature' && nat.c.length >= 1 && nat.c.every((x) => x.startsWith('nature')) && !p.erreurs.length, nat.c.join(', '));
for (const id of ['pluie', 'ruisseau', 'bois', 'pierre']) { await p.evaluate((id) => __cy.app.ecoute.nature(id), id); await p.waitForTimeout(700); }
verifier('pluie, ruisseau, bois, pierres sans erreur', !p.erreurs.length, p.erreurs.slice(0, 2).join(' | '));
await p.close();

console.log('Son');
p = await ouvrir('?banc=flammes');
await p.waitForTimeout(500);
const avant = await p.evaluate(() => CY.son.sonde());
verifier('muet à l’ouverture', avant.etat === 'absent');
await p.mouse.click(195, 300);
await p.waitForTimeout(900);
const pendant = await p.evaluate(() => CY.son.sonde());
verifier('doux au premier toucher d’un instrument', pendant.etat === 'running' && pendant.gain > 0.3 && pendant.voix.length === 1, `gain ${pendant.gain.toFixed(2)}, ${pendant.voix.map((v) => v.freq.toFixed(0) + ' Hz')}`);
await p.waitForTimeout(10500);
const apres = await p.evaluate(() => ({ s: CY.son.sonde(), a: CY.note.amplitude, repos: document.getElementById('cy-app').classList.contains('cy-repos') }));
verifier('s’éteint seul, la vibration continue', apres.s.gain < 0.06 && apres.a > 0.5, `gain ${apres.s.gain.toFixed(3)}, excitation ${apres.a.toFixed(2)}`);
verifier('l’interface s’est effacée', apres.repos);
await p.mouse.click(195, 300);
verifier('elle revient au toucher', await p.evaluate(() => !document.getElementById('cy-app').classList.contains('cy-repos')));
verifier('aucune erreur (boucle réelle)', !p.erreurs.length, p.erreurs.slice(0, 3).join(' | '));
await p.close();

console.log('Coquille');
for (const [l, h] of [[390, 844], [1200, 750], [800, 360]]) {
  p = await ouvrir('?manuel', l, h);
  await avancer(p, 0.6);
  const r = await p.evaluate(() => {
    const boutons = [...document.querySelectorAll('.cy-instruments button')].map((e) => e.getBoundingClientRect());
    let chevauche = 0;
    for (let i = 0; i < boutons.length; i++) for (let j = i + 1; j < boutons.length; j++) {
      const a = boutons[i], b = boutons[j];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) chevauche++;
    }
    const dehors = boutons.filter((b) => b.left < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1).length;
    for (const id of ['cuve', 'verre', 'plaque', 'flammes']) { __cy.app.ouvrir(id); __cy.avancer(0.1); }
    return { chevauche, dehors, courant: __cy.app.courant };
  });
  verifier(`${l} × ${h} : boutons entiers et séparés, quatre instruments ouverts`, !r.chevauche && !r.dehors && r.courant === 'flammes' && !p.erreurs.length, p.erreurs.slice(0, 2).join(' | '));
  if (SORTIE) { await p.waitForTimeout(900); await p.screenshot({ path: join(SORTIE, `coquille-${l}x${h}.png`) }); }
  await p.close();
}
if (existsSync(join(ICI, 'banc-flammes.html'))) {
  p = await ouvrir('?manuel', 390, 844, 'banc-flammes.html');
  await avancer(p, 0.5);
  verifier('le banc des flammes tourne seul', !p.erreurs.length, p.erreurs.slice(0, 2).join(' | '));
  await p.close();
}
await b.close();
console.log(rates ? rates + ' contrôle(s) raté(s)' : 'Tout est bon.');
process.exit(rates ? 1 : 0);
