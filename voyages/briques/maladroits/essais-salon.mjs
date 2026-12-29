// Contrôles du salon sous Node (aucun navigateur) : node essais-salon.mjs
//   node essais-salon.mjs forge sortie.json minutes processus galet:12 echassier:11 …   une vraie lignée par graine, sur tout le parcours
//   node essais-salon.mjs graver a.json b.json …                                         rejoue tout, garde les meilleurs, écrit ml-acquis-salon.js
import fs from 'node:fs'; import path from 'node:path'; import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { charger } from './essais-physique.mjs';
const ici = path.dirname(fileURLToPath(import.meta.url)), moi = fileURLToPath(import.meta.url), mode = process.argv[2];
const ML = charger(['ml-noyau.js', 'vendor/planck.min.js', 'ml-matieres.js', 'ml-objets2.js', 'ml-plan.js', 'ml-monde.js', 'ml-obstacles.js', '../travailleur/travailleur.js', 'ml-lignee.js', 'ml-pensionnaires.js', 'ml-acquis.js', 'ml-acquis-salon.js']), P = ML.parcours, D = P.decouverte(), T = P.terrain(D);
const courir = (plan, commande, o) => { const e = P.essai(Object.assign({ terrain: T, plan, commande, duree: 200, patience: 14 }, o || {})); e.avancer(1e9); return e; };
if (mode === '_une') process.on('message', ([id, g, mn]) => {
  const p = ML.pensionnaire(id), L = ML.lignee(p.plan, { graine: g, terrain: T, duree: 150, base: [p.etapes.championne, p.etapes.idee] }), t = Date.now();
  while (Date.now() - t < mn * 6e4) { L.generationIci(); const r = L.record; if (L.gen - r.gen > (r.mesures.salon.arrive != null ? 25 : 140)) break; }
  const r = L.record; process.send({ id, graine: g, gens: L.gen, gen: r.gen, note: r.note, salon: r.mesures.salon, commande: r.commande });
});
else if (mode === 'forge') {
  const [,,, out, mn, np, ...l] = process.argv, file = l.map((s) => { const [i, g] = s.split(':'); return [i, +g, +mn]; }), R = [];
  await Promise.all(Array.from({ length: +np }, () => new Promise((ok) => { const c = fork(moi, ['_une']), suite = () => { const t = file.shift(); if (!t) { c.kill(); ok(); } else c.send(t); }; c.on('message', (r) => { R.push(r); fs.writeFileSync(out, JSON.stringify(R)); console.log(r.id, r.graine, 'g' + r.gen, 'arrivée', r.salon.arrive, 'loin', r.salon.loin); suite(); }); suite(); })));
} else if (mode === 'graver') {
  const L = [], par = {}, garde = []; for (const f of process.argv.slice(3)) for (const r of JSON.parse(fs.readFileSync(f))) { const q = courir(ML.pensionnaire(r.id).plan, r.commande).resultat(); L.push({ id: r.id, graine: r.graine, gen: r.gen, temps: q.arrive && Math.round(q.arrive * 10) / 10, loin: Math.round(q.loin), commande: r.commande }); }
  L.sort((a, b) => (a.temps || 999 - a.loin / 10) - (b.temps || 999 - b.loin / 10));
  for (const l of L) { console.log(l.id, l.graine, 'g' + l.gen, l.temps, l.loin); const n = (par[l.id] = (par[l.id] || 0) + 1); if (n > 2 || (!l.temps && (n > 1 || l.loin < 200))) continue; const p = ML.pensionnaire(l.id); garde.push({ id: l.id, nom: n > 1 ? p.nom + ', le second' : p.nom, ...l }); }
  fs.writeFileSync(path.join(ici, 'ml-acquis-salon.js'), `/* Les maladroits — ml-acquis-salon.js : ceux qui ont RÉELLEMENT appris la grande traversée. Écrit par « node essais-salon.mjs graver » : ne pas modifier à la main.
 * Chaque commande vient d'une lignée ML.lignee(plan, { graine, terrain : le salon de découverte, duree:150, base:[championne de la table, son idée] }), huit petits par génération, sans essai caché.
 * gen : sa génération ; temps : secondes jusqu'au bouton (null : pas arrivé) ; loin : centimètres. La rejouer redonne la même course.
 * ML.ancetreSalon : lequel des huit fondateurs représente l'ancêtre. Celui du galet passe le crayon avant toute sa descendance : c'est mesuré par essais-salon.mjs, pas décidé. */
ML.brique('acquis-salon', function (ML) {
  ML.acquisSalon = ${JSON.stringify(garde)};
  ML.prixSalon = ${JSON.stringify([['galet', 'salon'], ['echassier', 'salon'], ['accordeon', 'salon'], ['galet', 'ancetre']])};
  ML.ancetreSalon = {"galet":6,"accordeon":5,"echassier":5};
});
`);
} else {
  let rates = 0; const dit = (ok, t) => { if (!ok) rates++; console.log((ok ? 'oui  ' : 'NON  ') + t); }, J = JSON.stringify;
  const arr = []; for (const c of ML.acquisSalon) { const r = courir(ML.pensionnaire(c.id).plan, c.commande).resultat(), t = r.arrive && Math.round(r.arrive * 10) / 10; if (t !== c.temps || Math.round(r.loin) !== c.loin) dit(false, c.nom + ' rejoué : ' + t + ' s, ' + r.loin.toFixed(0) + ' cm au lieu de ' + c.temps + ' s, ' + c.loin + ' cm'); if (r.arrive != null) arr.push(c.nom + ' (graine ' + c.graine + ', génération ' + c.gen + ') ' + t + ' s, ' + r.chutes + ' chutes, ' + (r.mesures.air / r.mesures.duree * 100).toFixed(0) + ' % en l’air'); }
  dit(arr.length >= 2, arr.length + ' démarches finissent le parcours : ' + arr.join(' · '));
  const c = ML.acquisSalon.find((x) => x.id === 'galet') || ML.acquisSalon[0], plan = ML.pensionnaire(c.id).plan;
  { const M = ML.monde(T, 1), a = M.poser(plan, c.commande, 0), b = M.poser(ML.pensionnaire('chaussette').plan, ML.pensionnaire('chaussette').etapes.championne, 0), d = M.poser(plan, c.commande, 0), seul = P.essai({ terrain: T, plan, commande: c.commande, duree: 30 }); for (let i = 0; i < 3600; i++) M.pas(); seul.avancer(3600); dit(J(Array.from(a.poses)) === J(Array.from(d.poses)) && J(Array.from(a.poses)) === J(Array.from(seul.acteur.poses)) && J(a.objets.map((o) => [o.x, o.y, o.a])) === J(seul.acteur.objets.map((o) => [o.x, o.y, o.a])), 'quatre à l’écran = un seul à l’entraînement, créatures et objets, écart nul'); void b; }
  { let max = -9, qui = ''; for (const m of D.meubles) for (const dx of [-7, 4, 12]) { const q = ML.monde(T, 1, { leger: true }), A = q.poser(plan, null, m.x + dx, { chute: 6 }), x0 = m.x + dx; for (let i = 0; i < 1800; i++) q.pas(); const g = A.etat.centre[0] - x0; if (g > max) { max = g; qui = m.sorte; } } dit(max < 13, 'un galet mou, lâché partout, n’est emmené nulle part : au plus ' + max.toFixed(1) + ' cm vers l’avant (' + qui + ', il glisse ou roule)'); }
  { const e = P.essai({ terrain: T, plan, commande: null, duree: 60, patience: 99 }); e.avancer(7200); const o = e.acteur.objets, y = (id) => o.find((q) => q.id === id); dit(!y('cartes').rompu && Math.abs(y('dominos:0').a) < 0.02 && y('enveloppe:1').y > 1.5 && Math.abs(y('crayon').x - 62.45) < 1 && y('bouton').y > 0.8, 'une minute sans personne : le pont tient, les dominos sont debout, rien ne bouge tout seul'); }
  { const L = ML.monde(T, 1), A = L.poser(plan, null, 226, { chute: 3 }), B = L.poser(ML.pensionnaire('quinze').plan, null, 226, { chute: 1 }); let t = null; for (let i = 0; i < 1200; i++) { L.pas(); if (t == null && A.objets.find((q) => q.id === 'cartes').rompu) t = i / 120; } dit(t != null, 'le pont cède sous le galet après ' + (t || 0).toFixed(1) + ' s ; sous « quinze centimètres » : ' + (B.objets.find((q) => q.id === 'cartes').rompu ? 'il cède aussi' : 'il plie et tient')); }
  { const d2 = ML.copie(D); d2.meubles.find((m) => m.id === 'crayon').x += 3; const a = courir(plan, c.commande).resultat(), b = courir(plan, c.commande, { terrain: P.terrain(d2) }).resultat(); dit(a.loin !== b.loin || a.arrive !== b.arrive, 'le crayon déplacé de 3 cm : ' + (a.arrive ? a.arrive.toFixed(1) + ' s' : a.loin.toFixed(0) + ' cm') + ' devient ' + (b.arrive ? b.arrive.toFixed(1) + ' s' : b.loin.toFixed(0) + ' cm')); }
  { const A = P.approche(D, 'crayon', { avant: 10, but: 3 }), g = ML.pensionnaire('galet'), f = (k) => courir(g.plan, k, { terrain: A, duree: 45, patience: 9 }).resultat().atteint, an = f(g.etapes.premiere[6]), de = [g.etapes.championne, g.etapes.idee, ...ML.acquisSalon.filter((q) => q.id === 'galet').map((q) => q.commande)].map(f); dit(de.some((t) => t != null), 'sur le crayon seul, l’ancêtre : ' + (an == null ? 'jamais' : an.toFixed(1) + ' s') + ' ; ses descendants : ' + de.map((t) => (t == null ? 'jamais' : t.toFixed(1) + ' s')).join(', ')); }
  { const g = ML.pensionnaire('galet'), t = P.approche(D, 'enveloppe'), L = ML.lignee(g.plan, { graine: 3, terrain: t, duree: 20, base: [g.etapes.championne] }); L.generationIci(); const a = L.individus[0].note; for (let i = 0; i < 9; i++) L.generationIci(); dit(L.record.note > a, 'dix générations sur l’enveloppe : le galet de la table passe de ' + a.toFixed(0) + ' à ' + L.record.note.toFixed(0) + ' points (' + (L.record.mesures.salon.atteint != null ? 'il la franchit' : L.record.mesures.salon.loin.toFixed(0) + ' cm') + ')'); }
  dit(J(P.classer([{ arrive: null, nombre: 2, au: 5 }, { arrive: 80, nombre: 8, au: 0 }, { arrive: null, nombre: 3, au: 1 }, { arrive: 60, nombre: 8, au: 0 }])) === '[3,1,2,0]', 'classement : arrivés par temps, puis dernier passage, puis distance');
  console.log(rates ? rates + ' contrôle(s) raté(s)' : 'Tout est bon.'); process.exit(rates ? 1 : 0);
}
