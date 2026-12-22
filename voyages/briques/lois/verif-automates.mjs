/* L'Aquarium des lois minuscules · vérification des automates (jardin et damier).
   node verif-automates.mjs            tout (environ une minute)
   node verif-automates.mjs --vite     sans le navigateur (règles, RLE, motifs, circuits, horlogers)
   1. en Node : la référence JavaScript, les motifs (périodes, vitesses, durées RE-MESURÉES), les circuits, les horlogers ;
   2. dans Chromium (rendu logiciel) : le moteur GPU comparé à la référence cellule par cellule, les copies d'état,
      « la vérité d'une cellule », les matières qui n'écrivent rien, les deux bancs. */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const ICI = dirname(fileURLToPath(import.meta.url));
const VITE = process.argv.includes('--vite');
let nb = 0, ko = 0;
const dire = (ok, nom, detail) => { nb++; if (!ok) ko++; if (!ok || process.env.BAVARD) console.log((ok ? '  ok  ' : '  ÉCHEC ') + nom + (detail ? ' — ' + detail : '')); };
const titre = (t) => console.log('· ' + t);
const meme = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/* ── les scripts classiques, dans ce processus ── */
globalThis.window = globalThis;
window.LO = { moteurs: {}, matieres: {}, bancs: {} };
const SCRIPTS = ['lo-automate.js', 'lo-rle.js', 'lo-motifs.js', 'lo-circuits.js', 'lo-automate-banc.js', 'lo-automate-jardin.js'];
for (const f of SCRIPTS) vm.runInThisContext(readFileSync(join(ICI, f), 'utf8'), { filename: f });
const LO = window.LO, A = LO.automate, M = LO.motifs, C = LO.circuits;
const alea = (g) => () => { g = (g + 0x6d2b79f5) >>> 0; let t = g; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
LO.noyau = { alea };
const creux = (m, regle) => A.creux(regle || m.regle).poser(m.cellules);
const clefs = (cel) => cel.map(([x, y, s]) => x + ',' + y + ',' + (s ?? 1)).sort().join(';');

titre('règles');
for (const [t, attendu] of [['B3/S23', 'B3/S23'], ['23/3', 'B3/S23'], ['b36/s23', 'B36/S23'], ['345/2/4', 'B2/S345/C4'], ['B2/S/C3', 'B2/S/C3'], ['wireworld', 'WireWorld']]) dire(A.lireRegle(t).texte === attendu, 'lecture ' + t, A.lireRegle(t).texte);
for (const t of ['B9/S23', 'bonjour', 'B3/S23/C12']) { let refuse = false; try { A.lireRegle(t); } catch (e) { refuse = true; } dire(refuse, 'règle refusée : ' + t); }
dire(A.univers.length === 9, 'neuf univers');

titre('référence : bloc, clignotant, planeur, Wireworld');
const petit = (cel, n, regle = 'B3/S23') => { const R = A.reference({ l: 12, h: 12, regle }); const v = new Uint8Array(144); for (const [x, y, s] of cel) v[y * 12 + x] = s ?? 1; R.ecrire(0, 0, 12, 12, v); R.pas(n); return [...R.lire()].map((s, i) => [i % 12, (i / 12) | 0, s]).filter((c) => c[2]); };
const bloc = [[3, 3], [4, 3], [3, 4], [4, 4]], cli = [[3, 4], [4, 4], [5, 4]], plan = [[2, 1], [3, 2], [1, 3], [2, 3], [3, 3]];
dire(clefs(petit(bloc, 5)) === clefs(bloc), 'le bloc est immobile');
dire(clefs(petit(cli, 1)) === clefs([[4, 3], [4, 4], [4, 5]]) && clefs(petit(cli, 2)) === clefs(cli), 'le clignotant a la période 2');
dire(clefs(petit(plan, 4)) === clefs(plan.map(([x, y]) => [x + 1, y + 1])), 'le planeur avance d’une case en diagonale en 4 générations');
{
  const w = A.lireRegle('WireWorld');
  dire([0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => A.suivant(w, 3, k) === (k === 1 || k === 2 ? 1 : 3)) && A.suivant(w, 1, 2) === 2 && A.suivant(w, 2, 2) === 3 && A.suivant(w, 0, 2) === 0, 'Wireworld : les quatre états et le « une ou deux têtes »');
}

titre('RLE : aller-retour et refus');
for (const i of M.liste) { const f = M.forme(i.id), r = LO.rle.lire(LO.rle.ecrire(f)); dire(clefs(r.cellules) === clefs(f.cellules) && r.regle === i.regle, 'RLE ' + i.id); }
{ const m = { regle: 'WireWorld', cellules: [[0, 0, 3], [1, 0, 1], [2, 0, 2], [0, 2, 3]], l: 3, h: 3 }; dire(clefs(LO.rle.lire(LO.rle.ecrire(m)).cellules) === clefs(m.cellules), 'RLE à plusieurs états'); }
for (const [t, nom] of [['', 'vide'], ['x = 3, y = 3\n3z!', 'caractère'], ['x = 99999, y = 1\no!', 'trop grand'], ['999999999o!', 'répétition'], ['x = 2, y = 1, rule = B3/S23\nAB!', 'état inconnu']]) { let refuse = false; try { LO.rle.lire(t); } catch (e) { refuse = true; } dire(refuse, 'RLE refusé : ' + nom); }
dire(clefs(LO.rle.tourner(LO.rle.tourner(M.forme('planeur'), 1), 3).cellules) === clefs(M.forme('planeur').cellules), 'quatre quarts de tour = identité');

titre('motifs (' + M.liste.length + ') : périodes, vitesses, durées re-mesurées');
dire(M.liste.length >= 20, 'au moins vingt motifs');
for (const i of M.liste) {
  const f = M.forme(i.id);
  if (['stable', 'oscillateur', 'vaisseau', 'mangeur'].includes(i.type) && i.periode) {
    const r = A.periode(f.cellules, i.regle, i.periode + 1), v = i.vitesse || [0, 0];
    dire(r && r.periode === i.periode && r.dx === v[0] && r.dy === v[1], i.id + ' : période ' + i.periode + ', déplacement ' + v, JSON.stringify(r));
  } else if (i.type === 'mathusalem') {
    const c = creux(f); let dernier = 0; for (let t = 1; t <= i.duree + 200; t++) { c.pas(1); if (c.taille !== i.popFinale) dernier = t; }
    /* la population atteint sa valeur finale au plus tard à la durée annoncée, et pas bien avant */
    dire(dernier < i.duree && dernier > i.duree * 0.8, i.id + ' : se calme vers la génération ' + i.duree + ' avec ' + i.popFinale + ' cellules', 'dernier changement de population : ' + dernier);
  } else if (i.type === 'canon' || (i.type === 'sillage' && i.periode && i.id !== 'envahisseur')) {
    const c = creux(f); c.pas(i.id === 'arche' ? 3000 : i.id === 'semeur' ? 4000 : 600); const v = []; let p = c.taille;
    for (let k = 0; k < 3; k++) { c.pas(i.periode); v.push(c.taille - p); p = c.taille; }
    dire(v[0] > 0 && v.every((x) => x === v[0]), i.id + ' : croît d’autant à chaque période ' + i.periode, v.join(','));
  }
}
{ const c = creux(M.forme('envahisseur')); c.pas(600); dire(c.taille === Math.floor((617 * 617 + 511) / 4), 'envahisseur : population (t+17)²/4 annoncée par son auteur', c.taille + ' / ' + Math.floor((617 * 617 + 511) / 4)); }
{ const f = M.forme('repliqueur'), c = creux(f); c.pas(12); const b = c.boite(); dire(c.taille === 2 * f.cellules.length && b.l === 9 && b.h === 9, 'réplicateur : deux exemplaires après 12 générations'); }
{ const c = creux(M.forme('dedale')); c.pas(100); const a = c.taille; c.pas(100); dire(c.taille > a + 60, 'tireur de couloir : il s’allonge'); }

titre('horlogers');
{
  /* un planeur seul contre le mangeur */
  const c = A.creux('B3/S23'); const g = LO.horlogers.monter('mangeur'); c.poser(g.cellules);
  c.pas(300); const a = clefs(c.cellules()); c.pas(30); dire(clefs(c.cellules()) === a && c.taille < 110, 'le mangeur avale tout le flux : l’ensemble a la période 30');
}
for (const B of [1, 0]) {
  const g = LO.horlogers.monter('porte-non', { B }), c = A.creux('B3/S23').poser(g.cellules), z = g.lignes[0];
  let passages = 0, la = false;
  for (let t = 0; t < 600; t++) { c.pas(1); let n = 0; for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.l; x++) if (c.un(x, y)) n++; if (n && !la) passages++; la = n > 0; }
  dire(B ? passages === 0 : passages > 8, 'porte NON, B = ' + B + ' : ' + (B ? 'rien ne passe' : 'les planeurs passent'), passages + ' passages');
}

titre('référence rapide (celle qui prépare et mesure les départs) contre référence naïve');
for (const regle of ['B3/S23', 'B2/S', 'B2/S345/C4', 'B36/S125/C9', 'WireWorld']) {
  const l = 96, h = 40, a = alea(31), F = A.reference({ l, h, regle }), R = A.rapide(l, h, regle), C = A.lireRegle(regle).etats;
  const v = new Uint8Array(l * h);
  for (let i = 0; i < v.length; i++) v[i] = a() < 0.4 ? (C > 2 && a() < 0.4 ? 2 + Math.floor(a() * (C - 2)) : 1) : (regle === 'WireWorld' && a() < 0.6 ? 3 : 0);
  F.ecrire(0, 0, l, h, v); R.poser([...v].map((s, i) => [i % l, Math.floor(i / l), s]));
  F.pas(25); R.pas(25);
  dire([...F.lire()].every((s, i) => s === R.un(i % l, Math.floor(i / l))), 'référence rapide : ' + regle);
}

titre('les dix grands tableaux : cinq minutes à la vitesse de départ, téléphone et tablette');
dire(A.tableaux.length === 10, 'dix tableaux');
for (const [L, H] of [[390, 844], [1000, 600]]) for (const d of A.tableaux) {
  const g = A.grille(L, H, d.maille), cellules = A.composer(d.id, g.l, g.h, 7, 0.35), G = d.vitesse * 300;
  const R = A.rapide(g.l, g.h, d.regle).poser(cellules);
  let popMin = Infinity, popMax = 0, somme = 0, n = 0, mouvement = Infinity, ref = 0;
  for (let k = 1; k <= G; k++) {
    R.pas(1);
    if (k === 60) ref = R.population;
    if (k >= 60) { popMin = Math.min(popMin, R.population); popMax = Math.max(popMax, R.population); }
    somme += R.changements; n++;
    if (k % 100 === 0 || k === G) { mouvement = Math.min(mouvement, somme / n); somme = 0; n = 0; }
  }
  /* ne se vide pas ; ne se fige pas (au moins 25 cases changent à chaque génération, en moyenne sur toute tranche de 100) ;
     les tableaux de Conway, faits d'unités indépendantes, gardent en plus leur population */
  const conway = d.regle === 'B3/S23';
  const ok = popMin > 150 && mouvement >= 25 && (!conway || (popMin > ref * 0.7 && popMax < ref * 1.6));
  dire(ok, L + '×' + H + ' ' + d.id + ' (' + g.l + '×' + g.h + ', ' + G + ' générations)', 'population ' + popMin + '…' + popMax + ', ' + Math.round(mouvement) + ' cases changent au moins');
  if (process.env.MESURES) console.log('    ' + L + '×' + H + ' ' + d.id.padEnd(13) + ' ' + g.l + '×' + g.h + ' : population ' + popMin + '…' + popMax + ', changements/génération ≥ ' + Math.round(mouvement));
}

titre('additionneur à retenue : les 256 additions de deux nombres de 4 chiffres');
{
  const chiffres = (v) => [0, 1, 2, 3].map((i) => (v >> i) & 1);
  const t0 = C.retards('add', { n: 4 })[0];
  let faux = 0;
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    const m = C.additionneur({ A: chiffres(a), B: chiffres(b) }, { n: 4 }), R = A.rapide(32 * Math.ceil((m.l + 4) / 32), m.h + 4, 'WireWorld');
    R.poser(m.cellules.map(([x, y, s]) => [x + 2, y + 2, s]));
    const s = m.sorties[0], P = m.periode;
    let somme = 0;
    for (let t = 1; t <= t0 + P * 5 + 3; t++) { R.pas(1); if (R.un(s.x + 2, s.y + 2) === 1) { const i = (t - t0) / P; somme += Number.isInteger(i) && i >= 0 ? 1 << i : 1000; } }
    if (somme !== a + b) faux++;
  }
  dire(!faux, '256 additions lues dans le fil de sortie', faux + ' fausses');
}
titre('la ville de cuivre ne s’éteint pas');
for (const [l, h] of [[96, 208], [256, 154]]) {
  const v = C.ville(l, h, 7), R = A.rapide(l, h, 'WireWorld').poser(v.cellules);
  const tetes = () => { let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (R.un(x, y) === 1) n++; return n; };
  R.pas(600); const a = tetes(); R.pas(3000); const b = tetes();
  dire(a > 60 && b > 60 && R.changements > 150, 'ville ' + l + '×' + h, a + ' puis ' + b + ' têtes, ' + R.changements + ' cases changent');
}

titre('circuits Wireworld : tables de vérité sur des trains d’impulsions');
const jouer = (mo, T) => { const R = A.reference({ l: mo.l, h: mo.h, regle: 'WireWorld', bord: 'mort' }); const v = new Uint8Array(mo.l * mo.h); for (const [x, y, s] of mo.cellules) v[y * mo.l + x] = s; R.ecrire(0, 0, mo.l, mo.h, v); const vu = mo.sorties.map(() => []); for (let t = 1; t <= T; t++) { R.pas(1); mo.sorties.forEach((s, k) => { if (R.un(s.x, s.y) === 1) vu[k].push(t); }); } return vu; };
const hasard = alea(12345), train = (n) => Array.from({ length: n }, () => (hasard() < 0.5 ? 1 : 0));
for (const id of ['xou', 'ou', 'etnon', 'et', 'demi', 'diode']) for (const o of [{ periode: 8, n: 6, sortie: 26 }, { periode: 8, n: 16 }, { periode: 12, n: 10 }]) {
  const essais = [[train(o.n), train(o.n)], [train(o.n), train(o.n)], [Array(o.n).fill(1), Array(o.n).fill(1)]];
  let faux = 0;
  for (const [a, b] of essais) {
    const mo = C.monter(id, { A: a, B: b }, o), r = C.retards(id, o);
    const attendu = mo.sorties.map((s, k) => (id === 'diode' ? (k ? [] : a.flatMap((v, i) => (v ? [r[0] + i * o.periode] : []))) : a.flatMap((v, i) => (C.portes[s.porte].f(v, b[i]) ? [r[k] + i * o.periode] : []))));
    if (JSON.stringify(jouer(mo, mo.l + o.n * o.periode + 40)) !== JSON.stringify(attendu)) faux++;
  }
  dire(!faux, id + ' (période ' + o.periode + ', ' + o.n + ' chiffres)', faux + ' essais faux');
}
{ const t = jouer(C.monter('boucle'), 200)[0]; dire(t.length > 4 && t.slice(1).every((v, i) => v - t[i] === t[1] - t[0]), 'horloge : impulsions régulières', t.join(',')); }
{ const mo = C.carrousel(), t = jouer(mo, 900)[0]; dire(t.filter((v) => v > 600).length > 4, 'carrousel : la porte parle encore après 600 générations', t.length + ' impulsions'); }

/* ═══ le moteur GPU ═══ */
async function navigateur() {
  const require = createRequire(import.meta.url);
  let pw;
  for (const base of [null, process.env.PLAYWRIGHT_DIR, '/opt/node-tools/node_modules', '/usr/local/lib/node_modules_global']) {
    try { pw = base ? createRequire(base.replace(/\/?$/, '/'))('playwright') : require('playwright'); break; } catch (e) { /* suivant */ }
  }
  if (!pw) { dire(false, 'Playwright introuvable'); return; }
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const erreurs = [];
  p.on('pageerror', (e) => erreurs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|ReadPixels/.test(m.text()))) erreurs.push(m.text().slice(0, 300)); });
  await p.goto(pathToFileURL(join(ICI, 'banc-jardin.html')).href);
  await p.waitForTimeout(500);

  titre('GPU contre référence (B/S et Generations)');
  const r1 = await p.evaluate(() => {
    __lo.instance.actif(false);
    const gl = document.createElement('canvas').getContext('webgl2'), A = LO.automate, out = [];
    window.__gl = gl;
    const egal = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return a.length === b.length; };
    const essai = (regle, l, h, bord, densite, graine, pas, tours) => {
      const a = LO.noyau.alea(graine), m = LO.moteurs.automate.creer(gl, { l, h, regle, bord }), R = A.reference({ l, h, regle, bord });
      const C = A.lireRegle(regle).etats, v = new Uint8Array(l * h);
      for (let i = 0; i < v.length; i++) v[i] = a() < densite ? (C > 2 && a() < 0.3 ? 2 + Math.floor(a() * (C - 2)) : 1) : 0;
      m.ecrire(0, 0, l, h, v); R.ecrire(0, 0, l, h, v);
      let ok = egal(m.lire(), R.lire());
      for (let k = 0; k < tours && ok; k++) { m.pas(pas); R.pas(pas); ok = egal(m.lire(), R.lire()); }
      m.detruire();
      return ok;
    };
    for (const u of A.univers) for (const bord of ['tore', 'mort']) out.push([u.id + ' ' + bord + ' 96×70', essai(u.regle, 96, 70, bord, u.id === 'diamoeba' ? 0.5 : 0.35, 11, 1, 8) && essai(u.regle, 96, 70, bord, 0.3, 3, 17, 4)]);
    for (const regle of ['B3/S23', 'B2/S23/C9', 'B36/S125/C5', 'B012345678/S012345678', 'B0/S8']) out.push([regle + ' 32×33 et 64×32', essai(regle, 32, 33, 'tore', 0.4, 5, 1, 12) && essai(regle, 64, 32, 'mort', 0.4, 6, 1, 12)]);
    out.push(['conway 1024×1024, 24 générations', essai('B3/S23', 1024, 1024, 'tore', 0.3, 21, 24, 1)]);
    return out;
  });
  for (const [nom, ok] of r1) dire(ok, nom);

  titre('GPU : Wireworld, lectures, copies, vérité');
  const r2 = await p.evaluate(() => {
    const gl = window.__gl, A = LO.automate, C = LO.circuits, out = [];
    const egal = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
    const dire = (nom, ok) => out.push([nom, !!ok]);
    /* Wireworld : cuivre au hasard, puis tous les montages */
    for (const bord of ['tore', 'mort']) {
      const l = 96, h = 64, a = LO.noyau.alea(9), m = LO.moteurs.wireworld.creer(gl, { l, h }), R = A.reference({ l, h, regle: 'WireWorld', bord });
      m.regler('bord', bord);
      const v = new Uint8Array(l * h); for (let i = 0; i < v.length; i++) { const x = a(); v[i] = x < 0.5 ? 0 : x < 0.9 ? 3 : x < 0.95 ? 1 : 2; }
      m.ecrire(0, 0, l, h, v); R.ecrire(0, 0, l, h, v);
      let ok = true; for (let k = 0; k < 30 && ok; k++) { m.pas(1); R.pas(1); ok = egal(m.lire(), R.lire()); }
      dire('Wireworld au hasard, bord ' + bord, ok); m.detruire();
    }
    for (const id of ['xou', 'et', 'demi', 'boucle']) {
      const mo = C.monter(id, null, { n: 6, sortie: 26 }), l = Math.ceil((mo.l + 8) / 32) * 32, h = Math.max(32, mo.h + 8);
      const m = LO.moteurs.wireworld.creer(gl, { l, h }), R = A.reference({ l, h, regle: 'WireWorld', bord: 'mort' }); m.regler('bord', 'mort');
      const v = new Uint8Array(l * h); for (const [x, y, s] of mo.cellules) v[(y + 3) * l + x + 3] = s;
      m.poser(mo.cellules.map(([x, y, s]) => [x + 3, y + 3, s])); R.ecrire(0, 0, l, h, v);
      let ok = egal(m.lire(), R.lire()); for (let k = 0; k < 12 && ok; k++) { m.pas(13); R.pas(13); ok = egal(m.lire(), R.lire()); }
      dire('montage ' + id + ' identique à la référence', ok); m.detruire();
    }
    /* lire / écrire une zone, texture, copies */
    for (const regle of ['B3/S23', 'B2/S345/C4']) {
      const l = 160, h = 96, a = LO.noyau.alea(4), m = LO.moteurs.automate.creer(gl, { l, h, regle });
      const etats = A.lireRegle(regle).etats, v = new Uint8Array(37 * 23); for (let i = 0; i < v.length; i++) v[i] = a() < 0.4 ? 1 + Math.floor(a() * (etats - 1)) : 0;
      m.ecrire(29, 17, 37, 23, v);
      dire(regle + ' : écrire puis lire rend les mêmes valeurs', egal(m.lire(29, 17, 37, 23), v) && egal(m.lire(), (() => { const t = new Uint8Array(l * h); for (let y = 0; y < 23; y++) t.set(v.subarray(y * 37, (y + 1) * 37), (y + 17) * l + 29); return t; })()));
      m.pas(9);
      const tx = m.texture(), fb = gl.createFramebuffer(), px = new Uint8Array(l * h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx.tex, 0); gl.readPixels(0, 0, l, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
      const t = m.lire(); let ok = true; for (let i = 0; i < l * h; i++) if (Math.round((px[i * 4] / 255) * tx.echelle) !== t[i]) ok = false;
      dire(regle + ' : texture() dit la même chose que lire()', ok);
      const inst = m.instantane(), autre = LO.moteurs.automate.creer(gl, { l: 64, h: 64 }); autre.revenir(inst);
      dire(regle + ' : instantané repris par un autre moteur', autre.l === l && egal(autre.lire(), t) && autre.generation === m.generation);
      const e = JSON.parse(JSON.stringify(m.etat())), tiers = LO.moteurs.automate.creer(gl, { l: 64, h: 64 }); tiers.restaurer(e);
      dire(regle + ' : restaurer(etat()) redonne la même chose', egal(tiers.lire(), t) && tiers.generation === m.generation && tiers.loi().regle === regle);
      /* déterminisme : appels entrelacés */
      for (let k = 0; k < 10; k++) { m.pas(3); autre.pas(1); autre.pas(2); tiers.pas(3); }
      dire(regle + ' : trois moteurs entrelacés restent identiques au bit près', egal(m.lire(), autre.lire()) && egal(m.lire(), tiers.lire()));
      m.revenir(inst); dire(regle + ' : revenir est exact', egal(m.lire(), t));
      /* vérité d'une cellule = ce que donne pas(1), bords compris */
      const verites = []; for (let k = 0; k < 60; k++) verites.push(m.verite(k < 4 ? (k % 2) * (l - 1) : Math.floor(a() * l), k < 4 ? (k >> 1) * (h - 1) : Math.floor(a() * h)));
      const vivantes = m.masse(), pops = m.populations();
      m.pas(1);
      dire(regle + ' : la vérité d’une cellule annonce la génération suivante', verites.every((q) => m.lire(q.x, q.y, 1, 1)[0] === q.prochain && q.voisins.length === 8 && q.compte === q.voisins.filter((s) => s === 1).length));
      const p2 = m.populations(), t2 = m.lire();
      let nais = 0, disp = 0; for (let i = 0; i < t2.length; i++) { if (t2[i] === 1 && t[i] !== 1) nais++; if (t2[i] !== 1 && t[i] === 1) disp++; }
      dire(regle + ' : populations, naissances et disparitions', vivantes === pops.vivantes && p2.vivantes === t2.filter((s) => s === 1).length && p2.naissances === nais && p2.disparitions === disp);
      m.detruire(); autre.detruire(); tiers.detruire();
    }
    /* les matières ne font que lire */
    {
      const m = LO.moteurs.automate.creer(gl, { l: 128, h: 128, regle: 'B2/S345/C4' }), a = LO.noyau.alea(8), v = new Uint8Array(128 * 128);
      for (let i = 0; i < v.length; i++) v[i] = a() < 0.3 ? 1 : 0;
      m.ecrire(0, 0, 128, 128, v); m.pas(5);
      const avant = m.lire(), r = LO.matieres.automate.creer(gl);
      for (const s of LO.matieres.automate.styles) for (const zoom of [1.5, 24]) r.dessiner(m, { cible: null, vue: [0, 0, 300, 150], centre: [64, 64], zoom, style: s.id, t: 1 });
      dire('cinq matières dessinées, état inchangé, aucune erreur GL', egal(m.lire(), avant) && gl.getError() === 0);
      r.detruire(); m.detruire();
    }
    return out;
  });
  for (const [nom, ok] of r2) dire(ok, nom);

  titre('les deux bancs');
  for (const [page, departs] of [['banc-jardin.html', null], ['banc-damier.html', null]]) {
    await p.goto(pathToFileURL(join(ICI, page)).href);
    await p.waitForTimeout(900);
    const r = await p.evaluate(async () => {
      const I = __lo.instance, out = [], dire = (n, ok) => out.push([n, !!ok]);
      const egal = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
      dire('le banc tourne', I.moteur.generation > 0);
      I.pause(true);
      const g = I.moteur.generation; I.avancer(1); dire('avancer en pause : une génération', I.moteur.generation === g + 1);
      for (const d of I.prereglages()) { I.appliquer(d.id); if (!(I.moteur.masse() >= 0 && d.vignette)) dire('départ ' + d.id, false); I.moteur.pas(2); }
      dire('tous les départs s’appliquent, avec vignette (' + I.prereglages().length + ')', I.prereglages().length > 6);
      I.appliquer(I.prereglages()[1].id);
      const e = JSON.parse(JSON.stringify(I.etat())), t = I.moteur.lire();
      I.appliquer(I.prereglages()[0].id); I.restaurer(e);
      dire('restaurer(etat()) du banc', egal(I.moteur.lire(), t) && I.etat().moteur.generation === e.moteur.generation);
      const s = I.sonder(100, 200), q = I.ecran(s.x, s.y);
      dire('sonder / ecran se répondent', 100 >= q.px - 0.01 && 100 < q.px + q.cote + 0.01 && 200 >= q.py - 0.01 && 200 < q.py + q.cote + 0.01);
      const c = await I.photo(900); dire('photo de 900 px, non noire', c.width === 900 && c.getContext('2d').getImageData(0, 0, 900, c.height).data.some((v, i) => i % 4 !== 3 && v > 60));
      dire('réglages décrits', I.reglages().every((x) => x.cle && x.nom && ['curseur', 'choix', 'bascule'].includes(x.type)));
      if (I.statistiques) {
        I.appliquer('porte-non'); I.moteur.pas(1); const i = I.statistiques(); dire('populations lisibles', i.vivantes > 50);
        I.appliquer('mangeur'); I.pause(false);
      } else {
        I.appliquer('demi'); I.regler('vitesse', 60); I.pause(true);
        for (let k = 0; k < 40; k++) I.avancer(8);
        const s2 = I.sorties(), A = [1, 1, 0, 1, 0, 1], B = [1, 0, 0, 1, 1, 0];
        dire('demi-additionneur lu sur la carte graphique', s2[0].bits.every((v, i) => v === (A[i] ^ B[i])) && s2[1].bits.every((v, i) => v === (A[i] & B[i])));
      }
      return out;
    });
    for (const [nom, ok] of r) dire(ok, page + ' : ' + nom);
  }
  titre('gestes, retour dans le temps exact, outils, import par la feuille');
  const attendre = (ms) => p.waitForTimeout(ms);
  const ev = (f, a) => p.evaluate(f, a);
  const ecran = (x, y) => ev(([x, y]) => { const q = __lo.instance.ecran(x, y); return [q.px + q.cote / 2, q.py + q.cote / 2]; }, [x, y]);
  const trace = async (pts) => { let q = await ecran(...pts[0]); await p.mouse.move(...q); await p.mouse.down(); for (const s of pts.slice(1)) { q = await ecran(...s); await p.mouse.move(...q, { steps: 8 }); } await p.mouse.up(); };
  /* note chaque « geste » avec l'état d'alors : il doit être émis AVANT toute modification */
  const espionner = () => ev(() => { const c = __lo.ctx, f = c.emettre; window.__ev = []; c.emettre = (t, d) => { window.__ev.push([t, t === 'geste' ? __lo.instance.moteur.lire().join('') : '']); f(t, d); }; });
  const instantane = () => ev(() => { __lo.instance.pause(true); __lo.instance.avancer(2); const m = __lo.instance.moteur; window.__ref = m.lire(); window.__g = m.generation; return m.generation; });
  const retour = () => ev(() => { const m = __lo.instance.moteur; __lo.instance.pause(true); __lo.historique.aller(window.__g, true); const v = m.lire(); return m.generation === window.__g && v.every((s, i) => s === window.__ref[i]); });
  const courir = async (n) => { await ev((n) => { __lo.instance.pause(false); }, n); await attendre(n); };

  await p.goto(pathToFileURL(join(ICI, 'banc-jardin.html')).href); await attendre(700);
  await espionner();
  await ev(() => { __lo.instance.appliquer('rivieres'); });
  dire(await ev(() => window.__ev.some((e) => e[0] === 'neuf')), 'un départ émet « neuf »');
  await courir(600);
  await ev(() => { __lo.instance.pause(true); __lo.instance.outil('pinceau'); window.__avant = __lo.instance.moteur.lire().join(''); window.__ev.length = 0; });
  await trace([[10, 30], [30, 44]]);
  dire(await ev(() => window.__ev[0][0] === 'geste' && window.__ev[0][1] === window.__avant && window.__ev.some((e) => e[0] === 'action')), '« geste » avant la première cellule peinte, « action » après');
  await courir(500);
  const g1 = await instantane();
  await ev(() => __lo.instance.pause(false)); await ev(() => __lo.instance.outil('soupe')); await trace([[20, 60], [40, 70]]); await courir(700);
  dire(await retour(), 'jardin : retour exact à la génération ' + g1 + ' après un autre geste');
  await ev(() => { __lo.instance.appliquer('porte-non'); __lo.instance.regler('vitesse', 60); });
  await courir(900);
  const g2 = await instantane();
  await ev(() => { __lo.instance.pause(false); __lo.instance.outil('main'); });
  const bouche = await ev(() => { const e = __lo.instance.etat().meca, q = __lo.instance.ecran(e.x0 + 50, e.y0 + 13); return [q.px, q.py]; });
  await p.mouse.click(...bouche); await courir(2500);
  dire(await ev(() => __lo.instance.etat().meca.B === 0), 'porte NON : un toucher bouche le canon B');
  dire(await retour(), 'porte NON : retour exact à la génération ' + g2 + ', avant la bascule');
  await ev(() => { __lo.instance.avancer(40); });
  dire(await ev(() => __lo.instance.etat().meca.B === 1), 'porte NON : remonté avant la bascule, B tire de nouveau');

  await ev(() => { __lo.instance.appliquer('page'); __lo.instance.pause(true); __lo.instance.outil('motif'); });
  await p.locator('.lo-bib textarea').fill('#N Planeur\nx = 3, y = 3, rule = B3/S23\nbob$2bo$3o!');
  await p.locator('.lo-bib button', { hasText: 'Prendre ce motif' }).click();
  await p.mouse.click(195, 400);
  dire(await ev(() => __lo.instance.moteur.masse() === 5), 'RLE importé par la feuille puis posé');
  await ev(() => __lo.instance.outil('motif'));
  await p.locator('.lo-bib textarea').fill('x = 3, y = 1\n3z!');
  await p.locator('.lo-bib button', { hasText: 'Prendre ce motif' }).click();
  dire(await ev(() => [...document.querySelectorAll('.lo-toast')].some((e) => /Impossible/.test(e.textContent))), 'RLE abîmé refusé avec un message');
  await p.locator('.lo-bib button', { hasText: 'Écrire ce que je vois' }).click();
  dire(await ev(() => /^x = 3, y = 3, rule = B3\/S23/.test(document.querySelector('.lo-bib textarea').value)), 'export RLE de ce qui est à l’écran');

  await p.goto(pathToFileURL(join(ICI, 'banc-damier.html')).href); await attendre(700);
  await ev(() => { const i = __lo.instance; i.appliquer('page'); i.pause(true); i.restaurer({ vue: { cx: 192, cy: 192, zoom: 12 } }); i.outil('fil'); });
  await trace([[180, 190], [190, 190], [190, 196], [196, 202], [196, 201], [196, 205]]);
  const fil = await ev(() => { const v = __lo.instance.moteur.lire(170, 180, 40, 40), c = []; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (v[y * 40 + x]) c.push([x, y]); const n = c.map(([x, y]) => c.filter(([a, b]) => (a !== x || b !== y) && Math.abs(a - x) <= 1 && Math.abs(b - y) <= 1).length); return [c.length, n.filter((q) => q === 1).length, n.filter((q) => q > 2).length]; });
  dire(fil[0] > 20 && fil[1] === 2 && fil[2] === 0, 'le fil suit le doigt : un seul brin mince, deux bouts, aucune équerre', fil.join(' '));
  await ev(() => __lo.instance.outil('electron'));
  await trace([[181, 190], [187, 190]]);
  await ev(() => __lo.instance.avancer(8));
  dire(await ev(() => { const v = __lo.instance.moteur.lire(); const t = []; v.forEach((s, i) => { if (s === 1) t.push(i % 384); }); return t.length === 1 && t[0] > 184; }), 'l’étincelle glissée part dans un seul sens');
  await ev(() => __lo.instance.outil('motif'));
  await p.locator('.lo-bib button', { hasText: 'Diode' }).click();
  { const q = await ecran(204, 208); await p.mouse.click(...q); }
  dire(await ev(() => { const v = __lo.instance.moteur.lire(), s = new Set(); v.forEach((e, i) => { if (e) s.add(i); }); const f = [s.values().next().value], vu = new Set(f); while (f.length) { const i = f.pop(); for (const d of [-385, -384, -383, -1, 1, 383, 384, 385]) if (s.has(i + d) && !vu.has(i + d)) { vu.add(i + d); f.push(i + d); } } return vu.size === s.size && s.size > 30; }), 'la pièce s’accroche au bout du fil (un seul morceau)');
  await courir(600);
  const g3 = await instantane();
  await ev(() => { __lo.instance.pause(false); __lo.instance.outil('gomme'); }); await trace([[185, 186], [185, 196]]); await courir(700);
  dire(await retour(), 'damier : retour exact à la génération ' + g3 + ' après la gomme');
  dire(await ev(() => { __lo.instance.appliquer('add'); __lo.instance.pause(true); for (let k = 0; k < 110; k++) __lo.instance.avancer(8); return __lo.instance.resultat() === 17; }), 'additionneur sur la carte graphique : 11 + 6 = 17');

  titre('perte et retour du contexte graphique');
  await p.goto(pathToFileURL(join(ICI, 'banc-jardin.html')).href);
  await p.waitForTimeout(600);
  const r3 = await p.evaluate(async () => {
    const I = __lo.instance; I.appliquer('constellation'); I.pause(true); I.avancer(3);
    const t = I.moteur.lire(), x = document.querySelector('.lo-banc canvas.lo-toile').getContext('webgl2').getExtension('WEBGL_lose_context');
    const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
    x.loseContext(); await attendre(300); x.restoreContext(); await attendre(900);
    const u = I.moteur.lire(); return t.length === u.length && t.every((v, i) => v === u[i]) && t.some((v) => v);
  });
  dire(r3, 'contexte perdu puis rendu : le même état revient');
  dire(!erreurs.length, 'aucune erreur dans la console', erreurs.slice(0, 3).join(' | '));
  await b.close();
}
if (!VITE) await navigateur();
console.log('\n' + (ko ? ko + ' ÉCHEC(S) sur ' + nb : 'tout est bon : ' + nb + ' vérifications'));
process.exit(ko ? 1 : 0);
