/* La Compagnie du Grenier · essais des défis, sans écran : un robot joue chaque solution, et « l'idée évidente qui rate ».
   node essais-defis.mjs            tout (découper : node essais-defis.mjs 1 7 & node essais-defis.mjs 8 14 & node essais-defis.mjs 15 20) */
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url)); for (const f of ['../fracas/vendor/rapier3d', 'gr-forme', 'gr-piece', 'gr-catalogue', 'gr-textes', 'gr-materiel', 'gr-monde', 'gr-relief', 'gr-voies', 'gr-pieces-voie', 'gr-trains', 'gr-crash', 'gr-defis', 'gr-banc', 'gr-carnet']) { const p = path.join(ICI, f + '.js'); vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p }); }
const GR = globalThis.GR, DF = GR.defis; await GR.crashPret;
const { trait, rond } = DF, W = DF.outils;

/* gestes du robot : chacun est ce qu'un joueur peut faire au doigt ou au dépôt */
const ok = (r, q) => { if (!r.ok) throw new Error(q + ' : ' + r.raison); return r.id; };
const voie = (...pts) => (M) => ok(W.voie(M, trait(pts)), 'voie ' + pts.join(' '));
const boucleF = (x, z, a, b) => (M) => ok(W.voie(M, rond(x, z, a, b), { ferme: true }), 'rond');
const posee = (...pts) => (M) => ok(W.voie(M, trait(pts), { libre: true }), 'voie libre');
const piece = (genre, o) => (M) => ok(W.piece(M, genre, o), genre);
const auBout = (genre, x, z, o) => (M) => { const id = GR.voiePres(M, x, z), v = M.voies[id], c = GR.voies.courbe(M, id), a = c.en(0, {}), b = c.en(c.longueur, {}), bout = Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? 0 : 1; ok(W.piece(M, genre, Object.assign({ sur: { voie: id, bout } }, o)), genre); };
const objet = (m, x, z, ry) => (M) => ok(W.objet(M, m, x, z, ry), m);
const train = (cle, o) => (M, R, D) => { const t = D.trains[cle] || {}; const voieId = o.voie || (o.pres ? GR.voiePres(M, o.pres[0], o.pres[1]) : t.voie && M.voies[t.voie] ? t.voie : GR.voiePres(M, -90, t.z0 || 0)); ok(W.train(M, D, cle, Object.assign({ loco: 'pipelette', wagons: ['voyageurs'] }, o, { voie: voieId })), 'train ' + cle); };
const regle = (cle, c) => (M, R, D) => { D.trains[cle].consigne = c; };
const pendant = (f) => Object.assign(f, { enRoute: true });

function jouer(id, gestes) {
  const M = GR.monde(), D = DF.monter(M, id), R = GR.marche(M, { graine: 5 });
  for (const k in D.trains) D.trains[k].z0 = M.voies[D.trains[k].voie] ? GR.voies.courbe(M, D.trains[k].voie).en(0, {}).z : 0;
  for (const g of gestes) if (!g.enRoute) g(M, R, D);
  const J = DF.arbitre(M, R, D); for (let i = 0; i < 10; i++) R.pas(1 / 30); J.partir();
  for (let i = 0; i < 30 * (D.limite + 3) && J.etat === 'court'; i++) { R.pas(1 / 30); J.pas(1 / 30); for (const g of gestes) if (g.enRoute) g(M, R, D, J); }
  J.fin();
  if (process.env.TRACES) for (const k in M.voies) { const v = M.voies[k], c = GR.voies.courbe(M, k); for (let s = 0; s <= c.longueur; s += 3) { const e = c.en(s, {}); TRACES.push([id, +e.x.toFixed(1), +e.z.toFixed(1)]); } }
  return J;
}
const TRACES = [];
process.on('exit', () => { if (process.env.TRACES) fs.writeFileSync(process.env.TRACES, JSON.stringify(TRACES)); });

/* reprendre : continuer la voie depuis le bout le plus à droite ; butte : sculpter le relief au doigt */
const reprendre = (x, z) => (M) => { const q = GR.voies.boutsLibres(M).map(l => GR.voies.bout(M, l.voie, l.bout)).filter(q => q.x > -60).sort((a, b) => b.x - a.x)[0]; ok(W.voie(M, trait([[q.x, q.z], [x, z]])), 'suite depuis ' + q.x.toFixed(0)); };
const butte = (pts, rayon, haut) => (M) => { const T = M._relief || (M._relief = GR.relief(M)); for (let i = 0; i < 60 && GR.hauteurSol(M, 'table', pts[2][0], pts[2][1]) < 76 + haut; i++) T.coup({ support: 'table', genre: 'monter', trait: pts, rayon, force: 1 }); };
/* pour chaque défi : [l'idée évidente qui rate (ou null), solution 1, 2, 3] */
/* chaque défi a une phrase à lire (et non une fonction) */
{ const mal = DF.liste.filter(q => typeof q.dit !== 'string' || typeof q.but !== 'function'); if (mal.length) { console.log('NON énoncés : ' + mal.map(q => q.id).join()); process.exit(1); } }
const liste = {
  d01: [[voie([-40, 0], [105, 0])],
    [voie([-40, 0], [-15, -8], [20, -36], [55, -8], [105, 0])],
    [voie([-40, 0], [-15, 8], [20, 38], [55, 8], [105, 0])],
    [voie([-40, 0], [-20, -20], [0, -50], [50, -50], [75, -15], [105, 0])]],
  d02: [[voie([-40, 0], [108, 0])],
    [voie([-40, 0], [-32, -20], [-30, -45], [-15, -58], [10, -52], [40, -20], [108, 0])],
    [auBout('tremplin', -40, 0), reprendre(108, 0)],
    [auBout('helice', -40, 0, { haut: 10, rayon: 18, sens: -1 }), reprendre(108, 0)]],
  d03: [[voie([-40, 20], [30, 20])],
    [voie([-40, 20], [-20, -20], [20, -45], [70, -40], [95, -10], [74, 20], [45, 22])],
    [voie([-40, 20], [-10, 50], [40, 56], [90, 48], [100, 25], [74, 20], [45, 18])],
    [butte([[10, 20], [30, 20], [50, 20]], 24, 9), auBout('ascenseur', -40, 20, { haut: 9, longueur: 42 }), reprendre(92, 20)]],
  d04: [[voie([-40, 0], [105, 0])],
    [auBout('boucle', -40, 0), reprendre(105, 0)],
    [auBout('vrille', -40, 0), reprendre(105, 0)],
    [auBout('vrille', -40, 0, { longueur: 90, tours: 1 }), reprendre(105, 0)]],
  d05: [[train('a', { pres: [-90, 20], wagons: [], consigne: .3 }), regle('a', .3)],
    [train('a', { pres: [-90, 20], s: 87, wagons: ['voyageurs', 'voyageurs', 'voyageurs'] }), objet('elan', -16, 20), regle('a', .6)],
    [train('a', { pres: [-90, 20], loco: 'grimpeuse', wagons: [] }), objet('elan', -16, 20), regle('a', .6)],
    [train('a', { pres: [-90, 20], s: 87, loco: 'rafale', wagons: ['voyageurs', 'voyageurs', 'voyageurs'] }), objet('elan', -30, 20), objet('elan', -10, 20), regle('a', .6)]],
  d06: [[voie([-40, 30], [105, 30])],
    [voie([-40, 30], [105, 30]), regle('b', 1), regle('a', .24)],
    [voie([-40, 30], [105, 30]), objet('halte', -10, -37), regle('b', .5)],
    [voie([-40, 30], [10, 48], [60, 45], [105, 30]), regle('a', .4), regle('b', .8)]],
  d07: [[voie([-40, 0], [105, 0])],
    [voie([-40, 0], [-12, -18], [20, -35], [65, -25], [85, 0], [65, 28], [20, 38], [-10, 40])],
    [voie([-40, 0], [-15, -25], [20, -36], [50, -30], [80, -2], [55, 25], [20, 38], [-5, 35])],
    [voie([-40, 0], [-20, -30], [20, -35], [60, -35], [80, -15], [80, 10], [60, 38], [-15, 38])]],
  d08: [[voie([-40, 0], [108, 0])],
    [voie([-40, 0], [-15, -10], [20, -40], [60, -20], [108, 0])],
    [voie([-40, 0], [108, 0]), regle('a', .25)],
    [voie([-40, 0], [108, 0]), train('a', { pres: [-90, 0], loco: 'grosse-berthe' })]],
  d09: [[voie([-40, -30], [30, 0], [105, 30]), voie([-40, 30], [30, 0], [105, -30])],
    [boucleF(-55, 0, 45, 35), boucleF(55, 0, 45, 35), train('a', { pres: [-55, -35], s: 60 }), train('b', { pres: [55, -35], s: 60 })],
    [boucleF(0, 0, 90, 45), train('a', { pres: [0, -45], s: 60 }), train('b', { pres: [0, 45], s: 275 })],
    [boucleF(0, -30, 100, 25), boucleF(0, 30, 100, 25), train('a', { pres: [0, -55], s: 60 }), train('b', { pres: [0, 55], s: 60 }), regle('b', .45)]],
  d10: [[],
    [voie([-40, 0], [64, 0]), regle('a', 1)],
    [voie([-40, 0], [20, 0], [45, -5], [55, -30], [40, -42], [25, -30], [30, -5]), regle('a', 1), train('a', { loco: 'rafale', pres: [-90, 0] })],
    [voie([-40, 0], [20, 0]), auBout('tremplin', 20, 0, { atterrissage: false }), regle('a', 1)]],
  d11: [[voie([-40, 45], [105, 45])],
    [boucleF(-20, 30, 22, 15), train('a', { pres: [-20, 45], s: 50 }), regle('a', .35)],
    [boucleF(-20, 25, 32, 20), train('a', { pres: [-20, 45], s: 50 }), regle('a', .5)],
    [boucleF(-20, 27, 28, 18), objet('halte', -20, 1), train('a', { pres: [-20, 45], s: 50 }), regle('a', .65)]],
  d12: [[voie([-40, 25], [10, 55], [60, 45], [105, 25])],
    [voie([-40, 25], [105, 25]), regle('a', 1)],
    [voie([-40, 25], [105, 25]), objet('gare', 0, -49)],
    [voie([-40, 25], [105, 25]), train('a', { loco: 'rafale', pres: [-90, 25], consigne: .6 })]],
  d13: [[voie([-40, 0], [108, 0]), objet('gare', 95, 9)],
    [voie([-40, 0], [105, 0]), train('a', { pres: [-90, 0], wagons: ['voyageurs', 'voyageurs', 'voyageurs', 'voyageurs', 'voyageurs', 'voyageurs', 'voyageurs'] })],
    [posee([108, 0], [50, 0], [0, 0]), train('b', { pres: [95, 0], s: 45, sens: -1, consigne: .3 }), voie([-40, 0], [-5, 0])],
    [voie([-40, 0], [105, 0]), train('a', { pres: [-90, 0], loco: 'grosse-berthe', wagons: ['grumes', 'grumes', 'grumes', 'grumes', 'grumes', 'grumes'] })]],
  d14: [[voie([-40, 0], [105, 0])],
    [voie([-40, 0], [105, 0]), train('a', { pres: [-90, 0], loco: 'pipelette' })],
    [voie([-40, 0], [105, 0]), train('a', { pres: [-90, 0], loco: 'bulldog' })],
    [voie([-40, 0], [-15, -10], [20, -36], [60, -10], [105, 0])]],
  d15: [[posee([-40, 0], [30, 0], [105, 0])],
    [voie([-40, 0], [90, 0])],
    [voie([-40, 0], [20, 0], [70, -2], [85, -30], [50, -48], [-20, -45], [-70, -25], [-100, -2])],
    [voie([-40, 0], [10, 10], [70, 0], [80, -20]), train('a', { loco: 'eclair', pres: [-90, 0] }), regle('a', 1)]],
  d16: [[regle('a', 1)],
    [objet('gare', 40, -9)],
    [objet('halte', 40, -9), regle('a', .3)],
    [pendant((M, R, D, J) => { const t = D.trains.a, v = R.trains[t.id].vehicules[0]; if (v.x > 40 - R.trains[t.id].v ** 2 / 220 - .5) R.conduire(t.id, { manette: 0, frein: 1 }); else R.conduire(t.id, { manette: .4 }); })]],
  d17: [[voie([-40, 0], [105, 0])],
    [voie([-40, 0], [-15, -10], [20, -36], [55, -10], [105, 0])],
    [voie([-40, 0], [-15, 10], [20, 38], [55, 10], [105, 0])],
    [voie([-40, 0], [-20, -20], [10, -45], [45, -45], [70, -10], [105, 0]), regle('a', .7)]],
  d18: [[voie([-10, 0], [105, 0])],
    [voie([-10, 0], [105, 0]), train('a', { loco: 'grosse-berthe', pres: [-60, 0], s: 100, wagons: Array(6).fill('voyageurs') })],
    [voie([-10, 0], [30, -20], [60, -20], [105, 0]), train('a', { loco: 'tonnerre', pres: [-60, 0], s: 100, wagons: Array(6).fill('grumes') })],
    [voie([-10, 0], [105, 0]), train('a', { loco: 'pipelette', pres: [-60, 0], s: 110, wagons: Array(8).fill('bonbons') })]],
  d19: [[voie([-40, 0], [105, 0])],
    [voie([-40, 0], [-10, -30], [25, -40], [65, -30], [90, 0], [65, 32], [25, 42], [-10, 40])],
    [voie([-40, 0], [-10, 30], [25, 42], [65, 32], [88, 0], [65, -30], [25, -40], [-10, -38])],
    [voie([-40, 0], [100, 0]), posee([-30, -40], [70, -40]), posee([-30, 42], [70, 42]), train('b', { pres: [0, -40], s: 40 }), train('c', { pres: [0, 42], s: 40 })]],
  d20: [[],
    [boucleF(-5, 0, 60, 45), train('a', { pres: [-5, -45], s: 60 }), train('b', { pres: [-5, -45], s: 162, loco: 'bulldog' }), train('c', { pres: [-5, -45], s: 263, loco: 'postale' })],
    [voie([-40, -45], [0, -40], [55, -10], [105, -8]), boucleF(30, 28, 60, 28), train('b', { pres: [30, 56], s: 60, loco: 'bulldog' }), train('c', { pres: [30, 56], s: 240, loco: 'postale' })],
    [voie([-40, 0], [105, 0]), voie([-40, 45], [0, 40], [55, 12], [105, 10]), voie([-40, -45], [0, -40], [55, -12], [105, -10]), train('b', { pres: [-60, 0], s: 90, wagons: ['voyageurs', 'voyageurs', 'voyageurs', 'voyageurs'] })]]

};
const [a, b, seul] = process.argv.slice(2); let fautes = 0;
for (let n = +(a || 1); n <= +(b || 20); n++) {
  const id = 'd' + String(n).padStart(2, '0'), [rate, ...sols] = liste[id];
  [rate, ...sols].forEach((g, i) => {
    if (!g) return; let J, err = null; const t0 = Date.now();
    try { J = jouer(id, g); } catch (e) { err = e.message; }
    const veut = i ? 'gagne' : 'rate', bon = J && J.etat === veut; if (!bon) fautes++;
    console.log(`${bon ? 'oui' : 'NON'} ${id} ${i ? 'solution ' + i : 'idée qui rate'} → ${err || J.etat + ' ' + J.t.toFixed(1) + ' s ' + (J.etat === 'gagne' ? J.etoiles.map(e => e ? '*' : '-').join('') : J.message) + (seul ? ' ' + JSON.stringify(J.passages.map(p => p.b + p.cle + p.t.toFixed(1))) + ' tombes ' + J.tombes + ' chocs ' + J.chocs + ' envers ' + J.envers.toFixed(2) + ' penche ' + J.penche.toFixed(2) : '')} (${Date.now() - t0} ms)`);
  });
}
/* ───────── banc, carnet, cachettes (avec « node essais-defis.mjs » tout court, ou « 16 20 ») ───────── */
if (+(b || 20) === 20) {
  const verif = (v, q) => { if (!v) fautes++; console.log((v ? 'oui ' : 'NON ') + q); };
  const C = GR.carnet, L = GR.catalogue.locomotives;
  let finis = true; for (const l of L) for (const m of GR.banc.MESURES) { const r = GR.banc.mesurer(l.assemblage, m.id); if (!(r.valeur >= 0 && isFinite(r.valeur))) finis = false; }
  verif(finis, 'banc : ' + L.length + ' locomotives × ' + GR.banc.MESURES.length + ' mesures finies');
  const a = L[0].assemblage, d30 = GR.banc.mesurer(a, 'frein', 0, 30).valeur, d60 = GR.banc.mesurer(a, 'frein', 0, 60).valeur; verif(Math.abs(d60 / d30 - 4) < .1, 'banc : deux fois plus vite, ' + (d60 / d30).toFixed(1) + ' fois plus de place');
  const ch = (r) => GR.banc.mesurer(Object.assign({}, a, { roues: r }), 'pente').valeur; console.log('     pente petites / grandes roues : ' + ch('petites') + ' / ' + ch('grandes') + ' %');
  verif(C.textes().length === 28, 'carnet : 28 découvertes');
  const rien = { beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, arc() {}, save() {}, restore() {}, translate() {}, rotate() {}, roundRect() {}, fillText() {}, bezierCurveTo() {}, quadraticCurveTo() {}, setTransform() {} }; let dess = 0; for (const t of C.textes()) { for (const k of [0, .7, 3.1]) C.dessin(rien, t.id, k); dess++; } verif(dess === 28, 'carnet : 28 dessins animés sans erreur');
  const ids = GR.catalogue.raretes.map(r => r.id), ou = Object.keys(C.cachettes).concat(Object.values(C.defis));
  verif(ids.length === 35 && ou.length === 35 && ids.every(i => ou.includes(i)), 'cachettes : ' + ids.length + ' raretés, ' + Object.keys(C.cachettes).length + ' cachées et ' + Object.keys(C.defis).length + ' en défi');
  verif(ids.every(i => { try { return !!GR.vehicule(i); } catch (e) { return false; } }), 'raretés : chacune a son modèle');
  /* un quart d'heure de jeu sur le réseau d'ouverture et quelques gestes : le carnet se remplit */
  const M = GR.monde(), r = W.voie(M, DF.rond(0, 0, 90, 45), { ferme: true }), R = GR.marche(M, { graine: 3 }), etat = C.etatNeuf(), O = C.observer(M, R, etat); W.objet(M, 'gare', 0, -54);
  M.faire({ op: 'train+', train: { nom: 'a', vehicules: [{ modele: 'pipelette' }, { modele: 'voyageurs' }], voie: r.id, s: 60, consigne: .4, conduite: 'auto' } });
  for (let i = 0; i < 30 * 120; i++) { R.pas(1 / 30); O.pas(1 / 30); }
  O.banc('frein', a); O.banc('pente', a); O.banc('pente', Object.assign({}, a, { roues: 'grandes' }));
  const e2 = C.etatNeuf(), R2 = GR.marche(M, { graine: 3 }), O2 = C.observer(M, R2, e2, null, null, () => false); for (let i = 0; i < 30 * 70; i++) { R2.pas(1 / 30); O2.pas(1 / 30); } verif(!Object.keys(e2.d).length, 'carnet : rien sans rien faire ni regarder');
  const e3 = C.etatNeuf(), O3 = C.observer(M, GR.marche(M, { graine: 3 }), e3); for (const m of ['frein', 'courbe', 'pente']) O3.banc(m, a); O3.banc('pente', Object.assign({}, a, { roues: 'grandes' })); verif(Object.keys(e3.d).length === 3, 'carnet : trois pages au plus la première minute');
  for (let i = 0; i < 300; i++) O.pas(.25);
  const n = Object.keys(etat.d); verif(n.length >= 8, 'carnet : ' + n.length + ' découvertes en deux minutes tranquilles (' + n.join(' ') + ')');
}
console.log(fautes ? fautes + ' FAUTE(S)' : 'Tout est bon.'); process.exit(fautes ? 1 : 0);
