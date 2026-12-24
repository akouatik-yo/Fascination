/* La Maison Patatras · 13. Le Coup de sonnette : la cave (chaudière, monte-charge), l'entrée ; puis la grande chaîne entière, réparer et saboter. Sans DOM. */
(function () {
  'use strict';
  var FC = globalThis.FC, MP = globalThis.MP, O = FC._O, RAD = O.RAD, P_ = MP._P, T = P_.T, parts = P_.parts, f = P_.f, ob = P_.ob, R = P_.R, N = P_.N, G = MP._gestes, V = P_.V, tourne = P_.tourne, borne = O.borne, sin = P_.sin, cos = P_.cos, DT = O.DT;
  var doux = MP.doux, S = MP._sn, touche = S.touche, TIRE = S.TIRE, piece = S.piece;
  function file(m, t, de, fait) { m.e.mp.file.push({ t: t, de: de, fait: fait }); }

  /* ───────── 9. la chaudière ───────── */
  N['sn-chaudiere'] = T('chaudière', 'metal', 'compose', [2.4, 2.6, 1.3], { fixe: true, frottement: .5, rebond: 0 });
  N['sn-porte-four'] = T('clapet de la chaudière', 'metal', 'boite', [.08, .7, .6], { masse: 2 });
  N['sn-cadran'] = T('manomètre', 'metal', 'boite', [.9, .9, .1], { fixe: true });
  N['sn-aiguille'] = T('aiguille', 'metal', 'compose', [.06, .7, .04], { masse: .1 });
  var NT = ['verte', 'jaune', 'orange', 'rose', 'violette', 'bleue', 'rouge'], HZ = [196, 220, 247, 294, 330, 392, 440, 494, 587, 659, 784];
  piece('sn-chaudiere', 'La chaudière et ses onze tuyaux', 'la rouge entre dans le foyer : la pression monte, onze tuyaux chantent, et la vapeur la chasse à gauche', 'au sol, son milieu', [R('duree', 'monte en (s)', 5, 2, 12, .5)], function (r) { var t = [2.4, 2.6, 1.3], P = [[0, -1.0, 0, 2.4, .6, 1.3], [0, .95, 0, 2.4, .7, 1.3], [.78, -.62, 0, .5, .3, 1.2, 0, 0, 22], [1.12, -.42, 0, .1, .6, 1.3], [.0, -.1, -.6, 2.4, 1.6, .06], [-.45, 1.4, -.1, .3, .3, .3]], L = [ob('cuve', 'sn-chaudiere', [0, 1.3, 0], { couleur: '#8c3b2a', parts: parts(t, P), mp: { pression: 0, snpression: { etat: 0, t: 0, duree: r.duree, n: 0 }, detentes: [{ quand: 'compte', kg: 1, zone: [-.2, -.35, 0, 1.9, .9, .8], tenir: .35, fait: [['sn-feu']] }] } }),
      ob('clapet', 'sn-porte-four', [-1.2, 1.0, 0], { couleur: '#c79a3c', mp: { tenu: 1, trajet: { cles: [[0, -1.2, 1.0], [.12, -1.25, 1.75]] } } }), ob('cadran', 'sn-cadran', [.35, 2.25, .7], { fantome: true, couleur: '#f0e6cc', forme: 'cylindre', taille: [.8, .08, .8], rx: 90 }), ob('aiguille', 'sn-aiguille', [.35, 2.25, .78], { fantome: true, couleur: '#1f1a18', parts: parts([.06, .7, .04], [[0, .15, 0, .05, .36, .04], [0, 0, 0, .1, .1, .04]]), rz: 120, mp: { tenu: 1 } })], i, h; for (i = 0; i < 11; i++) { h = .5 + .1 * i; L.push(ob('tuyau' + (i + 1), 'sn-tuyau-chant', [-2.0 + i * .4, 3.25 + h / 2, -.35], { fantome: true, taille: [.22, h, .22], couleur: MP.notes[NT[i % 7]][0], mp: { joue: { note: NT[i % 7], fort: .35, hz: HZ[10 - i] }, sonne: 0, tSon: 0 } })); } L.push(ob('collecteur', 'sn-tuyau-chant', [0, 3.05, -.35], { fantome: true, rz: 90, taille: [.26, 4.6, .26], couleur: '#b06a3c' })); return { objets: L }; });
  N['sn-tuyau-chant'] = T('tuyau de la maison', 'metal', 'cylindre', [.22, 1, .22], { fixe: true });
  G['sn-feu'] = function (m, o) { var s = o.mp.snpression; if (s.etat) return; s.etat = 1; s.t = 0; o.mp.occupe = 1; m._ev('feu', o.x - .2, o.y - .5, o.z, 1, { id: o.id, piece: o.mp.piece }); };
  MP.mecanisme('snpression', function (m, o, dt, s) { if (!s.etat || s.etat === 4) return; s.t += dt; var p = o.mp.piece, r = m.parId.get('rouge.bille'), a = m.parId.get(p + '.aiguille'), u; if (s.etat === 1) { u = Math.min(1, s.t / s.duree); o.mp.pression = u * u * (1.6 - .6 * u); if (r) r.mp.braise = Math.min(1, u * 1.4); if (m.e.n % 5 === 0) m._goutte(8, o.x + m._ha(-.7, .5), o.y - .62, o.z + m._ha(-.2, .3), 0, m._ha(.5, 1.2), 0); if (u >= 1) { s.etat = 2; s.t = 0; m._ev('cran', o.x, o.y, o.z, 1, { id: o.id, piece: p }); } }
    else if (s.etat === 2) { if (s.n < 11 && s.t >= s.n * .27) { s.n++; G.joue(m, m.parId.get(p + '.tuyau' + s.n)); for (var i = 0; i < 3; i++) { var q = m.parId.get(p + '.tuyau' + s.n); m._goutte(4, q.x, q.y + q.hy, q.z, m._ha(-.3, .3), 2, m._ha(-.2, .2)); } if (s.n === 11) m._ev('vapeur', o.x, o.y + 2, o.z, 1, { id: o.id, piece: p }); } if (s.t > 3.5) { s.etat = 3; s.t = 0; for (i = 1; i <= 11; i++) G.joue(m, m.parId.get(p + '.tuyau' + i)); m._ev('declenche', o.x, o.y, o.z, 1, { id: o.id, piece: p, quand: 'pression', marche: true }); m._faire(m.parId.get(p + '.clapet'), [['trajet']]); } }
    else if (s.etat === 3 && s.t > .2) { s.etat = 4; o.mp.occupe = 0; o.mp.pression = .2; if (r) { var v = O.tourne(m._reperePiece(o), -6.5, .6, 0); m.corps.get(r.num).setLinvel(V(v[0], v[1], v[2]), true); r.dort = false; } m._ev('jet', o.x - 1.2, o.y - .3, o.z, 1, { id: o.id, piece: p }); for (i = 0; i < 14; i++) m._goutte(4, o.x - 1.2, o.y - .3 + m._ha(-.2, .2), o.z, m._ha(-6, -3), m._ha(-.4, .9), m._ha(-.5, .5)); }
    if (a) MP.mener(m, a, [.35, 2.25, .78], 120 - 240 * o.mp.pression + (s.etat < 4 ? Math.sin(s.t * 40) * 2 * o.mp.pression : 0)); });
  S.salles.chaudiere = { id: 'chaudiere', nom: 'La chaudière', sas: { genre: 'vapeur', duree: .5 }, machine: {
    id: 'sonnette-chaudiere', nom: 'La chaudière', piece: 'cave', decor: 'cave', montage: 'libre', plan: true, tache: 'Faire chanter onze tuyaux.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: 5.3, y: 3.36, ry: 180, vx: .8 }, { id: 'soupirail', piece: 'sn-rail', x: 5.7, y: 3.4, ry: 180, longueur: 2.6, pente: 14, butee: 1 },
      { id: 'goulotte', piece: 'sn-rail', x: 3.4, y: 1.68, ry: 180, longueur: 1.45, pente: 14 }, { id: 'renvoi', piece: 'sn-mur', x: 2.85, y: 2.2, h: .1 },
      { id: 'chaudiere', piece: 'sn-chaudiere', x: .8, y: 0, duree: 4.2 }, { id: 'galerie', piece: 'sn-rail', x: -.45, y: .56, ry: 180, longueur: 5.4, pente: 2 }
    ],
    ficelles: [], depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'chaudiere.cuve', evenement: 'feu', avant: 7, suit: 'rouge.bille', nom: 'Dans le foyer' },
      { objet: 'chaudiere.cuve', evenement: 'cran', avant: 9, suit: 'chaudiere.aiguille', plan: 'moyen', nom: 'La pression monte' },
      { objet: 'chaudiere.clapet', evenement: 'came', ferme: 1, avant: 6, suit: 'chaudiere.tuyau6', plan: 'large', nom: 'Onze tuyaux' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x1: -5 }, avant: 5, suit: 'rouge.bille', nom: 'Tirée comme un bouchon' }
    ] } };

  /* ───────── 10. le monte-charge, et l'oie ───────── */
  N['sn-monte-charge'] = T('monte-charge', 'bois', 'compose', [1, .3, .8], { masse: 6, rebond: 0, frottement: .6 });
  /* la vapeur le hisse, et il s'arrête deux doigts trop bas (etat 3). Un déclic au palier, et il finit : il penche à gauche */
  piece('sn-monte-charge', 'Le monte-charge', 'la rouge dessus, il monte et s’arrête à un cheveu ; un clic au palier, il finit et la verse à gauche', 'son plancher, en bas', [R('course', 'montée', 3.4, 1, 4.5, .1), R('manque', 'il manque', .16, .05, .4, .01), R('duree', 'monte en (s)', 3, 1, 8, .5)], function (r) { var C = r.course, t = [1, .3, .8]; return { objets: [ob('plancher', 'sn-monte-charge', [0, .1, 0], { couleur: '#7a5230', parts: parts(t, [[0, -.125, 0, 1, .05, .8], [.47, -.05, 0, .06, .2, .8], [0, .05, .37, 1, .3, .04], [0, .05, -.37, 1, .3, .04]]), mp: { tenu: 1, sncharge: { C: C, manque: r.manque, duree: r.duree, etat: 0, t: 0 }, detentes: [{ quand: 'compte', kg: 1, zone: [0, .1, 0, .9, .6, .7], tenir: .3, fait: [['sn-hisse']] }] } }),
      ob('puits', 'sn-puits', [-.56, C / 2 - .15, 0], { taille: [.08, C - .1, .8], couleur: '#6b5a48' }), ob('puits2', 'sn-puits', [.58, C / 2 + .45, 0], { taille: [.08, C - .6, .8], couleur: '#6b5a48', fantome: true }), ob('verin', 'sn-verin', [0, -.4, 0], { fantome: true, taille: [.2, .7, .2], couleur: '#b9b2a4', mp: { tenu: 1 } })] }; });
  N['sn-puits'] = T('puits du monte-charge', 'bois', 'boite', [.08, 3, .8], { fixe: true, frottement: .1, rebond: 0 }); N['sn-verin'] = T('vérin', 'metal', 'cylindre', [.2, .7, .2], { masse: 2 });
  G['sn-hisse'] = function (m, o) { var s = o.mp.sncharge; if (s.etat) return; s.etat = 1; s.t = 0; o.mp.occupe = 1; m._ev('came', o.x, o.y, o.z, .8, { id: o.id, piece: o.mp.piece }); m._ev('vapeur', o.x, o.y - .4, o.z, .8, { id: o.id, piece: o.mp.piece }); };
  G['sn-finit'] = function (m, o) { var c = m.parId.get('monte.plancher'); if (!c) return; c.mp.sncharge.clic = 1; };
  MP.mecanisme('sncharge', function (m, o, dt, s) { if (!s.etat || s.etat === 6) return; s.t += dt; var y, a = 0, h = s.C - s.manque; if (s.etat === 1) { y = h * doux(s.t / s.duree); if (s.t > s.duree) { s.etat = 3; s.t = 0; o.mp.coince = 1; o.mp.occupe = 0; m._ev('hesite', o.x, o.y, o.z, 1, { id: o.id }); m._ev('cran', o.x, o.y, o.z, .8, { id: o.id, piece: o.mp.piece }); } } else if (s.etat === 3) { y = h + .012 * Math.sin(s.t * 9) * Math.exp(-s.t); if (s.clic) { s.etat = 5; s.t = 0; o.mp.coince = 0; o.mp.occupe = 1; m._ev('declenche', o.x, o.y, o.z, 1, { id: o.id, piece: o.mp.piece, quand: 'clic', marche: true }); } } else { y = h + s.manque * doux(s.t / .5); a = 9 * doux((s.t - .5) / .6); if (s.t > 1.4) { s.etat = 6; o.mp.occupe = 0; MP.figer(m, o); var v = m.parId.get(o.mp.piece + '.verin'); if (v) MP.figer(m, v); return; } } MP.mener(m, o, [0, .1 + y, 0], a); var q = m.parId.get(o.mp.piece + '.verin'); if (q) MP.mener(m, q, [0, -.4 + y, 0], 0); });
  /* l'oie : un maillon. Elle a parcouru son chemin, elle pose sa tasse. Sans tasse, elle remonte la chercher */
  N['sn-oie'] = T('l’oie', 'plume' in FC.matieres ? 'plume' : 'tissu', 'compose', [.9, 2.1, .7], { masse: 4 });
  N['sn-tasse'] = T('sa tasse', 'ceramique', 'compose', [.26, .2, .26], { masse: .3 });
  piece('sn-oie', 'L’oie', 'elle arrive en bas de l’escalier, boit une gorgée, et pose sa tasse où il faut', 'ses pattes, au départ', [R('vers', 'marche jusqu’à', 5, 1, 9, .1), R('vitesse', 'allure', .72, .2, 1.5, .02)], function (r) { return { objets: [ob('oie', 'sn-oie', [0, 1.05, .15], { fantome: true, couleur: '#f6f2e8', parts: parts([.9, 2.1, .7], [f('boule', [.1, -.2, 0, .8, .8, .8]), [-.2, .3, 0, .16, .6, .16], f('boule', [-.22, .6, 0, .3, .3, .3]), [-.42, .58, 0, .2, .08, .12], [.0, -.68, .12, .08, .14, .08], [.0, -.68, -.12, .08, .14, .08]]), mp: { tenu: 1, sn: 'marche', snoie: { d: r.vers, v: r.vitesse, x: 0, t: 0, etat: 0 } } })] }; });
  piece('sn-tasse', 'La tasse de l’oie', 'ce qui manquait', 'dans l’aile de l’oie', [], function () { return { objets: [ob('tasse', 'sn-tasse', [0, 0, 0], { fantome: true, couleur: '#f0f0ea', parts: parts([.26, .2, .26], [[0, -.02, 0, .22, .16, .22], [.13, 0, 0, .06, .1, .03], [0, -.09, 0, .26, .02, .26]]), mp: { tenu: 1 } })] }; });
  MP.mecanisme('snoie', function (m, o, dt, s) { if (!m.e.mp.lance || s.etat === 5) return; var c = m.parId.get('tasse.tasse'), p = m.parId.get('monte.plancher'), pal = m.parId.get('palier.palier'), y = 0, dir = 1, hx = -.52, hy = 1.02; s.t += dt;
    if (s.etat === 0) { s.x = Math.min(s.d, s.x + s.v * dt); y = Math.abs(Math.sin(s.x * 5.2)) * .045; if (s.x >= s.d) { s.etat = 1; s.t = 0; o.mp.sn = 'attend'; } }
    else if (s.etat === 1) { if (p && p.mp.coince && p.mp.sncharge.t > 2.2) { s.etat = c ? 2 : 4; s.t = 0; o.mp.sn = c ? 'the' : 'cherche'; } }
    else if (s.etat === 2) { hy = 1.02 + .2 * doux(s.t / .5) * (1 - doux((s.t - .9) / .4)); hx = -.52 + .12 * doux(s.t / .5) * (1 - doux((s.t - .9) / .4)); if (s.t > 1.5) { s.etat = 3; s.t = 0; o.mp.sn = 'pose'; } }
    else if (s.etat === 3) { var u = doux(s.t / 1.1); if (c && pal) { var w = m._place(o, [-s.x + hx, hy, .15]); MP.mener(m, c, [w[0] + (pal.x - w[0]) * u, w[1] + (pal.y + pal.hy + .1 - w[1]) * u + .15 * Math.sin(u * Math.PI), w[2] + (pal.z - w[2]) * u], 0, 0, 0, true); } if (s.t > 1.3) { s.etat = 5; o.mp.sn = 'partie'; MP.figer(m, o); if (c) MP.figer(m, c); } return; }
    else if (s.etat === 4) { if (s.t > 2.5) { o.mp.sn = 'remonte'; s.x -= s.v * dt; dir = -1; y = Math.abs(Math.sin(s.x * 5.2)) * .045; if (s.x < 0) { s.etat = 5; MP.figer(m, o); return; } } }
    MP.mener(m, o, [-s.x, 1.05 + y, .15], y * 60, dir < 0 ? 180 : 0); if (c) { w = m._place(o, [-s.x + hx, hy + y, .15]); MP.mener(m, c, w, 0, 0, 0, true); } });
  piece('sn-palier', 'Le palier', 'le moindre poids le déclenche : même une tasse', 'le plancher', [], function () { return { objets: [ob('palier', 'mp-pedale', [0, .03, .1], { taille: [.4, .06, .4], mp: { detentes: [{ quand: 'touche', type: 'sn-tasse', zone: [0, .1, 0, .4, .16, .4], vmin: 0, fait: [['sn-finit']] }] } })] }; });
  S.salles.cave = { id: 'cave', nom: 'La cave', sas: { genre: 'montecharge', duree: .8 }, machine: {
    id: 'sonnette-cave', nom: 'La cave', piece: 'cave', decor: 'cave', montage: 'libre', plan: true, tache: 'Attendre l’oie.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: 5.4, y: .96, ry: 180, vx: 4.2 }, { id: 'galerie', piece: 'sn-rail', x: 5.8, y: .97, ry: 180, longueur: 8.9, pente: 2 },
      { id: 'monte', piece: 'sn-monte-charge', x: -3.68, y: .5, course: 3.7 },
      { id: 'sol', piece: 'etagere', x: 1.35, y: 4.05, longueur: 8.7, profondeur: 1.6 }, { id: 'palier', piece: 'sn-palier', x: -2.7, y: 4.05 },
      { id: 'oie', piece: 'sn-oie', x: 3.6, y: 4.05, vers: 5.5 }, { id: 'tasse', piece: 'sn-tasse', x: 3.08, y: 5.07, z: .15 },
      { id: 'seuil', piece: 'sn-rail', x: -4.26, y: 4.08, ry: 180, longueur: 1.7, pente: 6 }
    ],
    ficelles: [], depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'monte.plancher', evenement: 'came', avant: 7, suit: 'rouge.bille', nom: 'La galerie' },
      { objet: 'monte.plancher', evenement: 'cran', avant: 6, suit: 'rouge.bille', nom: 'À un cheveu' },
      { objet: 'palier.palier', evenement: 'declenche', ferme: 1, avant: 12.5, suit: 'oie.oie', plan: 'moyen', nom: 'L’oie' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x1: -5.2, y0: 3.8 }, avant: 6, suit: 'rouge.bille', nom: 'Le palier' }
    ] } };

  /* ───────── 11. l'entrée ───────── */
  N['sn-verrou'] = T('verrou', 'metal', 'compose', [.5, .16, .14], { masse: .6 });
  N['sn-tringle'] = T('tringle à onze ergots', 'metal', 'boite', [.06, 4.6, .06], { masse: 2 });
  N['sn-porte-maison'] = T('porte d’entrée', 'bois', 'compose', [2, 4.6, .14], { masse: 20 });
  N['sn-soleil'] = T('le matin', 'papier', 'boite', [2, 4.6, .02], { fixe: true });
  N['sn-souris'] = T('la souris et sa patience', 'vivant', 'compose', [.4, .4, .3], { masse: .4 });
  /* onze verrous, un par pièce traversée, de haut en bas ; puis la porte tourne sur ses gonds */
  piece('sn-porte', 'La porte aux onze verrous', 'la tringle tirée, ils claquent un par un, et la porte s’ouvre', 'le seuil, sous le milieu du battant', [R('rythme', 'un verrou toutes les (s)', .21, .08, .6, .01)], function (r) { var H = 4.45, W = 2.3, XV = W / 2 - .02, XT = W / 2 + .42, L = [], i, fait = [], k = r.rythme, t0 = .2, fin; for (i = 0; i < 11; i++) fait.push([t0 + i * k, [['trajet', 'verrou' + (i + 1)], ['sn-clac', 'verrou' + (i + 1)]]]); fin = t0 + 11 * k + .35; fait.push([fin, [['trajet', 'porte'], ['trajet', 'souris']]]);
    var t = [W, H, .14], P = [[0, 0, 0, W, H, .08], [-.5, .9, .02, .7, 1.8, .12], [.5, .9, .02, .7, 1.8, .12], [-.5, -1.2, .02, .7, 1.3, .12], [.5, -1.2, .02, .7, 1.3, .12], [.82, -.2, .08, .12, .12, .14]], K = [], n = 9; for (i = 0; i <= n; i++) { var a = 108 * doux(i / n); K.push([i / n * 1.8, -W / 2 + W / 2 * cos(a), .2 + H / 2, 0, -a, W / 2 * sin(a)]); }
    L.push(ob('soleil', 'sn-soleil', [-.06, .2 + H / 2, -.3], { fantome: true, couleur: '#ffe9a8', taille: [W - .3, H, .02] }), ob('porte', 'sn-porte-maison', [0, .2 + H / 2, 0], { fantome: true, couleur: '#2f5f4a', parts: parts(t, P), mp: { tenu: 1, trajet: { cles: K, lineaire: 1 } } }));
    for (i = 0; i < 11; i++) { var y = .2 + H - .35 - i * .38; L.push(ob('verrou' + (i + 1), 'sn-verrou', [XV, y, .14], { fantome: true, couleur: '#c79a3c', parts: parts([.5, .16, .14], [[0, 0, 0, .5, .07, .07], [-.12, .05, .03, .06, .12, .06], [.14, 0, 0, .14, .16, .12]]), mp: { tenu: 1, joue: { note: 'tac', fort: .35, hz: 180 + i * 22 }, sonne: 0, tSon: 0, trajet: { cles: [[0, XV, y], [.12, XV + .28, y]] } } })); }
    L.push(ob('tringle', 'sn-tringle', [XT, .2 + H / 2, .14], { fantome: true, couleur: '#8a8f96', taille: [.06, H, .06], mp: { tenu: 1, trajet: { cles: [[0, XT, .2 + H / 2], [t0, XT, .16 + H / 2], [t0 + 11 * k, XT, -.2 + H / 2], [fin + .1, XT, -.2 + H / 2]], fait: fait }, detentes: TIRE([['trajet']]) } }));
    /* elle entre, s'essuie les pattes, regarde ; puis ressort chercher sa valise. En passant sous la porte */
    L.push(ob('souris', 'sn-souris', [.35, .22, -.2], { fantome: true, couleur: '#8f8c8a', parts: parts([.4, .4, .3], [f('boule', [-.02, -.04, 0, .3, .3, .26]), f('boule', [.12, .06, 0, .2, .2, .2]), [.08, .17, .07, .03, .12, .1], [.08, .17, -.07, .03, .12, .1]]), mp: { tenu: 1, trajet: { cles: [[0, .35, .22, 0, 0, -.2], [1.6, .35, .22, 0, 0, -.2], [2.8, 1.35, .2, 0, 0, .7], [3.1, 1.39, .24, 6, 0, .7], [3.3, 1.35, .2, -6, 0, .7], [3.5, 1.39, .24, 6, 0, .7], [4.4, 1.39, .2, 0, 0, .7], [4.7, 1.35, .2, 0, 180, .7], [6.1, -2.3, .2, 0, 180, .2]] } } }));
    return { objets: L, attaches: { tringle: { o: 'tringle', en: [XT, .2 + H, .14] } } }; });
  G['sn-clac'] = function (m, o) { G.joue(m, o); m.e.mp.verrous = (m.e.mp.verrous || 0) + 1; m._ev('cran', o.x, o.y, o.z, .6, { id: o.id, piece: o.mp.piece }); };
  /* le dernier godet gourmand : une bille suffit, pourvu que ce soit elle */
  piece('sn-godet', 'Le dernier godet', 'la rouge y tombe : il bascule à droite et tire sa ficelle', 'le pivot : son coin bas droit', [], function (r) { var W = .8, t = [W, .64, .56], c = [-W / 2, .3, 0]; return { objets: [ob('godet', 'mp-godet-gourmand', c, { taille: t, parts: parts(t, [[0, -.3, 0, W, .04, .56], [-W / 2 + .02, 0, 0, .04, .64, .56], [W / 2 - .02, -.16, 0, .04, .32, .56]]), mp: { tenu: 1, seuil: 1, came: { pivot: [0, 0], a: -100, duree: 1.4 }, detentes: [{ quand: 'compte', kg: 1, zone: [0, .1, 0, W, .8, .6], tenir: .45, fait: [['came']] }] } })], attaches: { bord: { o: 'godet', en: [-W, .6, 0] } } }; });
  S.salles.entree = { id: 'entree', nom: 'L’entrée', machine: {
    id: 'sonnette-entree', nom: 'L’entrée', piece: 'entree', decor: 'entree', montage: 'libre', plan: true, tache: 'Ouvrir la porte.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: 5.45, y: 4.92, ry: 180, vx: .7 }, { id: 'palier', piece: 'sn-rail', x: 5.8, y: 4.96, ry: 180, longueur: 1.85, pente: 5, butee: 1 },
      { id: 'godet', piece: 'sn-godet', x: 3.0, y: 3.7, ry: 180 }, { id: 'rebord', piece: 'sn-rail', x: 2.95, y: 3.05, ry: 180, longueur: .8, pente: 12 },
      { id: 'porte', piece: 'sn-porte', x: .25, y: 0 }, { id: 'ding', piece: 'sn-clochette', x: -5.2, y: 5.2 } // la clochette, à gauche : elle centre aussi le décor sur sa porte
    ],
    ficelles: [{ id: 'fil', de: 'godet.bord', vers: 'porte.tringle', par: [[4.4, 2.5, .3], [4.4, 6, .3], [1.82, 6, .3]], mou: .12 }], depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'godet.godet', evenement: 'came', avant: 8, suit: 'rouge.bille', nom: 'Le dernier godet' },
      { objet: 'porte.tringle', evenement: 'came', avant: 4, suit: 'godet.godet', nom: 'La tringle' },
      { objet: 'porte.porte', evenement: 'came', avant: 6, suit: 'porte.verrou6', plan: 'moyen', nom: 'Onze verrous' },
      { objet: 'porte.porte', evenement: 'cran', ferme: 1, avant: 5, suit: 'porte.porte', plan: 'large', nom: 'La porte s’ouvre' },
      { objet: 'porte.souris', evenement: 'cran', avant: 7, suit: 'porte.souris', plan: 'moyen', nom: 'Sous la porte' }
    ] } };

  /* ───────── la grande chaîne ───────── */
  var corde = function (k, id) { return { ficelle: O.copie(S.salles[k].machine.ficelles.find(function (f) { return f.id === id; })) }; }, rends = function (k, id) { return O.copie(S.salles[k].machine.pieces.find(function (p) { return p.id === id; })); };
  var RENDRE = { grenier: [rends('grenier', 'lucarne')], observatoire: [rends('observatoire', 'langue'), corde('observatoire', 'cran')], bibliotheque: [rends('bibliotheque', 'doigt'), corde('bibliotheque', 'pousse')], bain: [rends('bain', 'glissoire')], chambre: [rends('chambre', 'descente')], cuisine: [rends('cuisine', 'doigt'), corde('cuisine', 'louche')], salon: [rends('salon', 'appui')], jardin: [rends('jardin', 'allee')], chaudiere: [rends('chaudiere', 'goulotte')], cave: [rends('cave', 'palier')], entree: [rends('entree', 'godet'), corde('entree', 'fil')] }, MORCEAUX = {};
  for (var sk in RENDRE) MORCEAUX[sk] = O.copie(RENDRE[sk]);
  MORCEAUX.grenier = [{ id: 'l1', piece: 'sn-rail', x: 1.05, y: 3.3, longueur: 1.9, pente: 7 }, { id: 'l2', piece: 'sn-rail', x: 2.97, y: 3.04, longueur: 2, pente: 5 }];
  MORCEAUX.jardin = [{ id: 'a1', piece: 'sn-rail', x: -3.05, y: 2, longueur: 3, pente: 6 }, { id: 'a2', piece: 'sn-rail', x: -.05, y: 1.65, longueur: 3.05, pente: 6 }, { id: 'garde', piece: 'sn-mur', x: -3.2, y: 1.95, h: .2 }];
  MP.grandes.push({
    id: 'sonnette', nom: 'Le Coup de sonnette', piece: 'entree', tache: 'Ouvrir la porte d’entrée.', mot: 'Ne pas déranger. La maison ouvrira.',
    salles: ['grenier', 'observatoire', 'bibliotheque', 'bain', 'chambre', 'cuisine', 'salon', 'jardin', 'chaudiere', 'cave', 'entree'].map(function (k) { return S.salles[k]; }),
    bravo: 'Porte ouverte. Merci de ne pas claquer.', ratees: ['On sonne encore. Personne n’ouvre. La souris s’assoit sur sa valise.', 'La bille est quelque part dans la maison. Elle aussi se demande où.'],
    /* réparer : une pièce manque dans chaque pièce, une seule réserve pour toute la maison. Ce qu'on dépense en haut manquera en bas */
    reparer: { mot: 'Onze trous, quatorze pièces. Commence par le grenier, pense à la cave.',
      manquent: { grenier: ['lucarne'], observatoire: ['langue'], bibliotheque: ['doigt'], bain: ['glissoire'], chambre: ['descente'], cuisine: ['doigt'], salon: ['appui'], jardin: ['allee'], chaudiere: ['goulotte'], cave: ['palier'], entree: ['godet'] },
      reserve: { 'sn-rail': 8, 'sn-poussoir': 2, 'sn-langue': 1, 'sn-palier': 1, 'sn-godet': 1, 'sn-mur': 1 },
      solutions: [{ nom: 'Économe : un rail par trou', poses: RENDRE }, { nom: 'Dispendieuse : des rails en deux morceaux', poses: MORCEAUX }] }
  });
})();
