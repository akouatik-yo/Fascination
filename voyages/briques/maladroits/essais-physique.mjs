// Contrôles et mise au point de la physique des maladroits, sous Node (aucun navigateur).
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url));
export function charger(fichiers) {
  const g = globalThis;
  for (const f of fichiers || ['ml-noyau.js', 'vendor/planck.min.js', 'ml-matieres.js', 'ml-objets2.js', 'ml-plan.js', 'ml-monde.js', '../travailleur/travailleur.js', 'ml-lignee.js', 'ml-pensionnaires.js', 'ml-acquis.js']) {
    const p = path.resolve(ici, f); if (f === 'ml-objets2.js' && process.env.SANS2) continue;
    if (fs.existsSync(p)) vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: f });
  }
  return g.ML;
}

// ————— forge : une vraie évolution par graine, sur plusieurs processus. `node essais-physique.mjs forge [id,id…]` écrit ml-acquis.js
import { fork } from 'node:child_process'; import os from 'node:os';
const R1 = (x) => Math.round(x * 10) / 10;
const FORGE = { galet: [16, 120], accordeon: [6, 90], echassier: [10, 120], 'trois-genoux': [10, 110], quinze: [6, 110], chaussette: [6, 90], 'pomme-de-pin': [4, 60], mannequin: [10, 120] };
function uneLignee(ML, id, graine, gens) {
  const plan = ML.pensionnaire(id).plan, L = ML.lignee(plan, { graine }), premieres = [], etapes = [];
  let r = -1e9;
  const court = (i) => ({ commande: i.commande, note: R1(i.note), distance: R1(i.mesures.distance), dresse: R1(i.mesures.dresse), chutes: i.mesures.chutes, gen: i.gen, id: i.id, allure: i.allure.nom });
  for (let g = 1; g <= gens; g++) { L.generationIci(); if (g <= 12 && id === 'galet') premieres.push(...L.individus); if (L.record.note > r + 0.01) { etapes.push({ ...court(L.record), saut: R1(L.record.note - Math.max(0, r)) }); r = L.record.note; } }
  const prem = etapes[0].note, fin = r, cible = prem + (fin - prem) * 0.45;       // l'« idée » : la plus belle trouvaille entre la 3e et la 30e génération
  const milieu = etapes.filter((e) => e.gen >= 3 && e.gen <= 30).sort((a, b) => b.saut - a.saut)[0] || etapes.find((e) => e.note >= cible) || etapes[etapes.length - 1];
  let ouverture = null;
  if (id === 'galet') { // le solo d'ouverture : celui qui se lève, tient un peu, tombe, et recommence
    let m = -1; for (const i of premieres) { const a = ML.essayer(plan, i.commande, { duree: 24 }).mesures, s = Math.min(4, a.chutes) * 2 + Math.min(4, a.releves) + 2 * Math.min(1.5, a.tenueMax) + 4 * a.endroit / a.duree - Math.max(0, Math.abs(a.distance) - 30) * 0.05; if (s > m) { m = s; ouverture = { ...court(i), valeur: R1(s), chutes24: a.chutes, releves24: a.releves, tenue: R1(a.tenueMax) }; } }
  }
  return { graine, gens, fondateurs: L.fondateurs.map(court), idee: milieu, championne: etapes[etapes.length - 1], courbe: etapes.map((e) => [e.gen, e.note]), ouverture };
}
const moi = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url), mode = process.argv[2];
if (moi && mode === '_une') { const ML = charger(); process.on('message', ([id, g, n]) => process.send(uneLignee(ML, id, g, n))); }
if (moi && mode === 'forge') {
  const ids = process.argv[3] ? process.argv[3].split(',') : Object.keys(FORGE), file = [], brut = {}, sortieBrute = process.env.BRUT;
  for (const id of ids) { brut[id] = []; for (let k = 1; k <= FORGE[id][0]; k++) file.push([id, k * 101, FORGE[id][1]]); }
  await Promise.all(Array.from({ length: +(process.env.PROC || os.cpus().length) }, () => new Promise((ok) => {
    const c = fork(process.argv[1], ['_une']); let t = null; const suite = () => { t = file.shift(); if (!t) { c.kill(); ok(); } else c.send(t); };
    c.on('message', (r) => { brut[t[0]].push(r); console.log(t[0], r.graine, 'note', r.championne.note, 'd', r.championne.distance, 'dresse', r.championne.dresse, r.championne.allure, '| idee g' + r.idee.gen, r.idee.note, r.ouverture ? '| ouv ' + r.ouverture.valeur + ' ch' + r.ouverture.chutes24 : ''); if (sortieBrute) fs.writeFileSync(sortieBrute, JSON.stringify(brut)); suite(); }); suite();
  })));
}
if (moi && mode === 'choisir') { // node essais-physique.mjs choisir brut.json '{"galet":101,"ouverture":"629/g11-1"}' : écrit ml-acquis.js avec les graines retenues (sinon la meilleure note)
  const brut = JSON.parse(fs.readFileSync(process.argv[3])), choix = JSON.parse(process.argv[4] || '{}'), out = {};
  for (const id in brut) {
    const l = brut[id].sort((a, b) => b.championne.note - a.championne.note), r = l.find((x) => x.graine === choix[id]) || l[0];
    out[id] = { graine: r.graine, generations: r.gens, courbe: r.courbe, premiere: r.fondateurs, idee: r.idee, championne: r.championne };
    if (id === 'galet' && choix.ouverture) { // ouverture : "graine/individu", retrouvé en refaisant sa lignée
      const [g, qui] = choix.ouverture.split('/'), ML = charger(), pl = ML.pensionnaire(id).plan, L = ML.lignee(pl, { graine: +g }); while (!L.individu(qui)) L.generationIci();
      const i = L.individu(qui), m = ML.essayer(pl, i.commande, { duree: 26 }).mesures; out[id].ouverture = { commande: i.commande, note: R1(i.note), gen: i.gen, id: qui, graine: +g, duree: 26, chutes: m.chutes, releves: m.releves, tenue: R1(m.tenueMax), distance: R1(m.distance) };
    }
  }
  fs.writeFileSync(path.join(ici, 'ml-acquis.js'), `/* Les maladroits — ml-acquis.js : ce que les pensionnaires ont RÉELLEMENT appris. Fichier écrit par « node essais-physique.mjs forge » puis « choisir » : ne pas modifier à la main.
 * Chaque commande vient d'une lignée ML.lignee(plan, { graine }) de huit petits par génération, sans essai caché ; la rejouer redonne la même note. */
ML.brique('acquis', function (ML) {
  const A = ML.acquis = ${JSON.stringify(out)};
  for (const id in A) { const p = ML.pensionnaire(id), a = A[id]; if (!p) continue; p.graine = a.graine; p.generations = a.generations; p.courbe = a.courbe; p.etapes = { premiere: a.premiere.map((x) => x.commande), idee: a.idee.commande, championne: a.championne.commande }; p.notes = { premiere: a.premiere.map((x) => x.note), idee: a.idee, championne: a.championne }; if (a.ouverture) { p.etapes.ouverture = a.ouverture.commande; p.notes.ouverture = a.ouverture; } }
});
`);
  console.log('ml-acquis.js écrit', Math.round(fs.statSync(path.join(ici, 'ml-acquis.js')).size / 1024) + ' Ko');
}
if (moi && mode === 'ouverture') { // node essais-physique.mjs ouverture 1356/g1-4 : remplace le seul solo d'ouverture dans ml-acquis.js (un individu d'une vraie lignée)
  const ML = charger(), [g, qui] = process.argv[3].split('/'), pl = ML.pensionnaire('galet').plan, L = ML.lignee(pl, { graine: +g }); while (!L.individu(qui)) L.generationIci();
  const i = L.individu(qui), m = ML.essayer(pl, i.commande, { duree: 26 }).mesures, f = path.join(ici, 'ml-acquis.js'), t = fs.readFileSync(f, 'utf8');
  const deb = t.indexOf('const A = ML.acquis = ') + 22, fin = t.indexOf(';\n  for (const id in A)', deb), A = JSON.parse(t.slice(deb, fin));
  A.galet.ouverture = { commande: i.commande, note: R1(i.note), gen: i.gen, id: qui, graine: +g, duree: 26, chutes: m.chutes, releves: m.releves, tenue: R1(m.tenueMax), distance: R1(m.distance) };
  fs.writeFileSync(f, t.slice(0, deb) + JSON.stringify(A) + t.slice(fin)); console.log('ouverture', qui, 'graine', g, A.galet.ouverture);
}
if (moi && mode === 'cousines') { // node essais-physique.mjs cousines : refait les deux « cousines célèbres » (vraies lignées, parties du premier essai d'ouverture) et les range dans ml-acquis.js
  const ML = charger(), pl = ML.pensionnaire('galet').plan, f = path.join(ici, 'ml-acquis.js'), t = fs.readFileSync(f, 'utf8');
  const deb = t.indexOf('const A = ML.acquis = ') + 22, fin = t.indexOf(';\n  for (const id in A)', deb), A = JSON.parse(t.slice(deb, fin)), origine = A.galet.ouverture.commande;
  const familles = [['Les Grandes Dames', 7005], ['Les Pressées', 7008]].map(([nom, graine]) => {
    const L = ML.lignee(pl, { graine, base: origine, nom }); for (let g = 0; g < 70; g++) L.generationIci();
    const i = L.record, m = ML.essayer(pl, i.commande, { duree: 16 }).mesures; console.log(nom, i.allure.nom, 'note', R1(i.note), '16 s :', R1(m.distance), 'cm, dressée', R1(100 * m.dresse / 16), '%, tours', R1(Math.abs(m.rotation) / 6.283));
    return { nom, graine, generations: 70, distance: R1(m.distance), dressee: R1(m.dresse / 16), tours: R1(Math.abs(m.rotation) / 6.283), lignee: L.exporter() };
  });
  A.cousines = { id: 'galet', origine, phrase: 'Parties du même premier essai, soixante-dix générations plus tard : l’une tient à garder la tête haute, l’autre tient surtout à arriver.', familles };
  fs.writeFileSync(f, t.slice(0, deb) + JSON.stringify(A) + t.slice(fin)); console.log('ml-acquis.js', Math.round(fs.statSync(f).size / 1024), 'Ko');
}
if (moi && !mode) { // ————— contrôles
  const ML = charger(); let rates = 0; const dit = (ok, t) => { if (!ok) rates++; console.log((ok ? 'oui  ' : 'NON  ') + t); }, J = JSON.stringify;
  let e = 0; for (let i = 0; i < 30000; i++) { const x = (i - 15000) * 0.0137; e = Math.max(e, Math.abs(ML.m.sin(x) - Math.sin(x)), Math.abs(ML.m.cos(x) - Math.cos(x)), Math.abs(ML.m.atan2(x, 9 - i * 0.001) - Math.atan2(x, 9 - i * 0.001))); } dit(e < 1e-14, 'trigonométrie reproductible, écart au plus ' + e.toExponential(1));
  for (const p of ML.pensionnaires) { const v = ML.plan.verifier(p.plan); if (v.soucis.length) dit(false, p.id + ' : ' + v.soucis.map((s) => s.id)); }
  const G = ML.pensionnaire('galet'), c = (G.etapes && G.etapes.championne) || ML.commande.neuve(G.plan, 5);
  const suivre = (M, n) => { const h = []; for (let i = 0; i < n; i++) { M.pas(); } for (const A of M.acteurs) h.push(Array.from(A.poses)); return h; };
  { const a = ML.monde(null, 1); a.poser(G.plan, c); const x = suivre(a, 2400); const b = ML.monde(null, 1); b.poser(G.plan, c); dit(J(x) === J(suivre(b, 2400)), 'deux relectures de 20 s : écart nul'); const h = ML.monde(null, 1); for (let i = 0; i < 8; i++) h.poser(G.plan, c); const y = suivre(h, 2400); dit(y.every((q) => J(q) === J(x[0])), 'huit à l’écran = un seul à l’entraînement, écart nul'); const l = ML.monde(null, 1, { leger: true }); l.poser(G.plan, c); dit(J(suivre(l, 2400)) === J(x), 'avec ou sans relevé des contacts : écart nul'); }
  { const M = ML.monde(null, 1), A = M.poser(G.plan, c); for (let i = 0; i < 300; i++) M.pas(); const k = M.saisir(A, 'corps', A.poses[0], A.poses[1]); for (let i = 0; i < 200; i++) { M.bouger(A.poses[0], 9, k); M.pas(); } const haut = A.etat.centre[1]; M.lacher(k); for (let i = 0; i < 77; i++) M.pas(); const ph = JSON.parse(J(M.photo())); const x = suivre(M, 500), N = ML.monde.depuis(ph); dit(J(suivre(N, 500)) === J(x), 'photo après une prise à la main, puis reprise : écart nul (soulevé à ' + haut.toFixed(1) + ' cm)'); const V = ML.monde.depuis(ph, { vite: true }); dit(Math.abs(V.acteurs[0].poses[0] - ph.etats[0].corps[0][0] * 5) < 1e-3 && V.n === ph.n, 'photo vite reposée'); dit(A.assiste, 'essai marqué comme assisté'); }
  { // la note : ni glissade, ni catapulte, ni départ chanceux
    const pousse = (matiere, jx, jy, fois) => { const pl = { v: 1, id: 't', pieces: [{ id: 'a', objet: 'brosse', role: 'corps', x: 0, y: 0, a: 0, l: 6, h: 2, prof: 3, forme: null, matiere, cote: 0 }], liens: [], yeux: [] }, M = ML.monde(null, 1, { leger: true }), A = M.poser(pl, null); for (let i = 0; i < 1440; i++) { if (i >= 120 && (i - 120) % fois === 0) M.pousser(A, 'a', jx * A.masse, jy * A.masse); M.pas(); } A.mesures.masse = A.masse; return { n: ML.noter(A.mesures, pl), m: A.mesures }; };
    const g = pousse('metal', 16, 0, 60); dit(g.m.distance > 40 && g.n.details.avance < 0.12 * g.m.distance, 'glissade : ' + g.m.distance.toFixed(0) + ' cm parcourus, ' + g.n.details.avance.toFixed(1) + ' points d’avancée');
    const k = pousse('bois', 60, 110, 1e9); dit(k.m.distance > 40 && k.n.note < 0.25 * k.m.distance, 'catapulte : ' + k.m.distance.toFixed(0) + ' cm d’un seul vol (' + k.m.volMax.toFixed(1) + ' s), note ' + k.n.note.toFixed(1)); }
  { const f = () => { const L = ML.lignee(G.plan, { graine: 5 }); for (let i = 0; i < 3; i++) L.generationIci(); return L; }, a = f(), b = f(); dit(J(a.exporter()) === J(b.exporter()), 'même graine, même famille'); const d = ML.lignee.depuis(JSON.parse(J(a.exporter()))); a.generationIci(); d.generationIci(); dit(J(a.individus) === J(d.individus), 'famille exportée, importée, reprise : mêmes petits'); a.choisir([a.individus[7].id]); a.generationIci(); dit(a.individus.filter((i) => i.role !== 'aventureux').every((i) => i.parents.length === 1 && i.parents[0] === 'g4-8'), 'je choisis la dernière : tous (sauf l’aventureux) naissent d’elle'); const v = ML.lignee(G.plan, { graine: 5, varier: true }); v.generationIci(); v.generationIci(); dit(new Set(v.individus.map((i) => J(i.plan))).size === 8 && v.individus.every((i) => isFinite(i.note)), 'les petits naissent différents : huit anatomies, toutes simulables'); }
  { const p = ML.copie(G.plan); p.liens.splice(3, 1); p.yeux = []; const v = ML.plan.verifier(p), r = ML.plan.reparer(p); dit(!v.ok && ML.plan.verifier(r).ok && r.liens.length === 6, 'patte détachée : signalée puis recousue'); const libre = { v: 1, id: 'd', pieces: [{ id: 'x', objet: 'dessin', role: 'corps', x: 0, y: 4, a: 0, l: 8, h: 6, prof: 2, matiere: 'feutre', cote: 0, forme: [[-4, -3], [-2, -3], [-1.5, 0.5], [1.5, 0.5], [2, -3], [4, -3], [4, 3], [-4, 3]] }], liens: [], yeux: [] }; const M = ML.monde(null, 1); M.poser(libre, null); for (let i = 0; i < 400; i++) M.pas(); dit(Math.abs(M.acteurs[0].poses[1] - 3) < 0.15 && ML.plan.convexes(libre.pieces[0].forme).length >= 3, 'dessin creux : découpé en ' + ML.plan.convexes(libre.pieces[0].forme).length + ' morceaux, posé sur ses deux pieds'); }
  { const T = { id: 'essai', sol: [{ x0: -80, x1: 14, y0: 0, y1: 0, matiere: 'bois' }, { x0: 14, x1: 30, y0: 0, y1: 2, matiere: 'tapis' }, { x0: 30, x1: 60, y0: 1, y1: 1, matiere: 'bois' }, { x0: 60, x1: 300, y0: 1, y1: 0, matiere: 'metal' }], objets: [{ id: 'crayon', objet: 'crayon', rond: true, x: 9, y: 0.5, l: 0.9, prof: 8, matiere: 'bois' }] }, M = ML.monde(T, 1), a = M.poser(G.plan, G.etapes.championne), b = M.poser(ML.pensionnaire('pomme-de-pin').plan, ML.pensionnaire('pomme-de-pin').etapes.championne); let vu = false, bas = 9; for (let i = 0; i < 2400; i++) { M.pas(); vu = vu || M.contacts.some((q) => q.objet === 'crayon'); for (const A of [a, b]) bas = Math.min(bas, A.etat.centre[1]); } dit(vu && bas > 0 && a.objets[0].x !== 9, 'pente, marche, tapis et crayon : traversés sans passer au travers (galet à ' + a.mesures.distance.toFixed(0) + ' cm, pomme de pin à ' + b.mesures.distance.toFixed(0) + ' cm)'); }
  { const L = ML.lignee(G.plan, { graine: 5 }), K = ML.lignee(G.plan, { graine: 5 }); await L.generation(); K.generationIci(); dit(J(L.individus) === J(K.individus), 'calcul par tranches, sans travailleur : même résultat'); const q = L.generation().then(() => 'fini', (e) => e.message); L.annuler(); dit((await q) === 'annule' && L.gen === 1, 'génération annulée proprement'); }
  for (const p of ML.pensionnaires) { if (!p.etapes) { dit(false, p.id + ' : rien d’acquis'); continue; } for (const [q, n] of [['idee', p.notes.idee.note], ['championne', p.notes.championne.note]]) { const r = ML.essayer(p.plan, p.etapes[q]); if (Math.abs(r.note - n) > 0.051) dit(false, p.id + ' ' + q + ' rejouée : ' + r.note + ' au lieu de ' + n); } }
  for (const p of ML.pensionnaires) { const M = ML.monde(null, 1, { leger: true }); M.poser(p.plan, (p.etapes && p.etapes.championne) || ML.commande.neuve(p.plan, 3)); const t = performance.now(); for (let i = 0; i < 2400; i++) M.pas(); const us = (performance.now() - t) / 2.4; console.log('     ' + p.id.padEnd(14) + p.plan.pieces.length + ' pièces  ' + us.toFixed(0) + ' µs/pas  ' + Math.round(1e6 / us) + ' pas/s  génération ' + ((us * 1440 * 8) / 1000).toFixed(0) + ' ms' + (p.notes ? '   notes ' + Math.max(...p.notes.premiere) + ' > ' + p.notes.idee.note + ' (g' + p.notes.idee.gen + ') > ' + p.notes.championne.note + ' (g' + p.notes.championne.gen + ')  ' + p.notes.championne.distance + ' cm' : '')); }
  { const o = G.notes && G.notes.ouverture; if (o && o.gen === 1) { const i = ML.lignee(G.plan, { graine: o.graine }).naitre().nes[+o.id.split('-')[1] - 1]; dit(J(i.commande) === J(o.commande) && Math.abs(ML.essayer(G.plan, i.commande).note - o.note) < 0.051, 'solo d’ouverture : bien un premier essai (graine ' + o.graine + ', ' + o.id + ')'); } }
  { const co = ML.acquis && ML.acquis.cousines; if (co) for (const f of co.familles) { const i = f.lignee.gardes.find((q) => q.id === f.lignee.ids.record), r = ML.essayer(G.plan, i.commande, { duree: 16 }).mesures; dit(Math.abs(r.distance - f.distance) < 0.06, 'cousines célèbres, ' + f.nom + ' : rejouée à ' + r.distance.toFixed(1) + ' cm'); } }
  console.log(rates ? rates + ' contrôle(s) raté(s)' : 'Tout est bon.'); process.exit(rates ? 1 : 0);
}
