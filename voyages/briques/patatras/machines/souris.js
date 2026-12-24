/* La Maison Patatras · 7. La Souris (atelier, mur). Seize maillons pour attraper une souris ; on capture le fromage.
   Écarts au papier : le boulon attend sur un établi plat (sur la pente il partait seul) ; le trou du panneau avale le boulon et fait lui-même partir le chariot caché ;
   la « procession » du sabotage est faite d'outils accrochés au mur, qu'un aimant trop fort décroche tous ; boussole affolée : la cage reste en l'air. */
(function () {
  'use strict';
  var MP = globalThis.MP, FC = globalThis.FC, O = FC._O, borne = O.borne, N = FC.types, INF = Infinity;
  function RA() { return globalThis.RAPIER; }
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  function T(nom, matiere, taille, plus) { var t = { nom: nom, matiere: matiere, forme: 'boite', taille: taille, solidite: INF, ignifuge: true }; if (matiere === 'metal') t.aimante = 0; for (var k in plus || {}) t[k] = plus[k]; return t; }
  function parts(t, L) { return L.map(function (p) { var r = { f: p[6] || 'boite', x: p[0] / t[0], y: p[1] / t[1], z: p[2] / t[2], t: [p[3] / t[0], p[4] / t[1], p[5] / t[2]] }; if (p[7]) r.rz = p[7]; return r; }); }
  function ob(id, type, c, plus) { var o = { id: id, type: type, c: c }; for (var k in plus || {}) o[k] = plus[k]; return o; }
  function compose(id, type, c, t, L, plus) { var o = ob(id, type, c, plus); o.forme = 'compose'; o.taille = t; o.parts = parts(t, L); return o; }
  function piece(id, nom, sens, repere, fabrique) { MP.pieces[id] = { id: id, nom: nom, famille: 'sur-mesure', sens: sens, repere: repere, reglages: [], fabrique: fabrique, montage: 'mur' }; }
  var FIXE = function (plus, mp) { var o = { fixe: true, fantome: true, mp: mp || {} }, k; o.mp.decor = 1; for (k in plus || {}) o[k] = plus[k]; return o; };
  var MOBILE = function (plus, mp) { var o = { ouvre: [0, 0, 0], fantome: true, mp: mp || {} }, k; o.mp.decor = 1; for (k in plus || {}) o[k] = plus[k]; return o; };
  function place(m, o, x, y, z) { var b = m.corps.get(o.num); if (!b) return; if (b.bodyType() !== RA().RigidBodyType.KinematicPositionBased) b.setBodyType(RA().RigidBodyType.KinematicPositionBased, true); b.setNextKinematicTranslation(V(x, y, z)); }

  N['mp-ms-trou'] = T('trou du panneau', 'metal', [.62, .62, .06]);
  N['mp-ms-noir'] = T('fond du trou', 'tissu', [.46, .46, .02]);
  N['mp-ms-assiette'] = T('assiette', 'ceramique', [.8, .06, .5]);
  N['mp-ms-fromage'] = T('fromage', 'cire', [.44, .28, .3]);
  N['mp-ms-mat'] = T('mât', 'bois', [.06, 1.1, .06]);
  N['mp-ms-drapeau'] = T('drapeau « Capturé »', 'tissu', [.5, .32, .03]);
  N['mp-ms-roue'] = T('roulette', 'bois', [.18, .18, .08]);
  N['mp-ms-plaque'] = T('crochet', 'metal', [.1, .1, .04]);

  /* le trou : il avale le boulon, un temps (« rien »), puis le chariot caché s'ébranle */
  piece('ms-trou', 'Trou dans le panneau', 'il avale le boulon ; derrière, quelque chose se met en route', 'le milieu du trou', function () {
    return { objets: [compose('fond', 'mp-ms-noir', [0, 0, -.27], [.46, .46, .02], [[0, 0, 0, .46, .46, .02]], FIXE({ couleur: '#1c100a' })), compose('trou', 'mp-ms-trou', [0, 0, -.22], [.62, .62, .06], [[0, .27, 0, .62, .09, .06], [0, -.27, 0, .62, .09, .06], [-.27, 0, 0, .09, .46, .06], [.27, 0, 0, .09, .46, .06]], FIXE({ couleur: '#c99a3b' }, { mstrou: { etat: 0 } }))], attaches: {} }; });
  MP.mecanisme('mstrou', function (m, o, dt, s) {
    var a, b, i, g = o.mp.org; if (!m.e.mp.lance) return;
    if (!s.etat) { for (i = 0; i < m.objets.length; i++) { a = m.objets[i]; if (a.type !== 'mp-boulon' && a.type !== 'mp-bille' || a.mp.tenu || a.mp.cine) continue; if (Math.abs(a.x - g[0]) > .34 || Math.abs(a.y - g[1]) > .34) continue; s.etat = 1; s.t = 0; s.id = a.id; s.x = a.x; s.y = a.y; a.mp.cine = 1; m._ev('declenche', g[0], g[1], 0, .8, { id: o.id, piece: o.mp.piece }); return; } return; }
    s.t += dt; a = m.parId.get(s.id);
    if (a && s.t < .9) { var u = Math.min(1, s.t / .7); place(m, a, s.x + (g[0] - s.x) * Math.min(1, u * 2.5), s.y + (g[1] - .05 - s.y) * Math.min(1, u * 2.5), -.75 * u * u); }
    if (s.etat === 1) { o.mp.occupe = 1; if (s.t > 2.6) { s.etat = 2; o.mp.occupe = 0; var c = m.parId.get('aimant.aimant'); if (c) MP._gestes.trajet(m, c); } } });
  /* l'aimant du chariot, derrière le panneau : le même que « aimant-cache », mais on n'en voit que des traits de craie */
  N['mp-ms-cache'] = T('aimant caché (trait de craie)', 'metal', [.5, .5, .02]);
  N['mp-ms-fente'] = T('trait de craie', 'bois', [3.7, .03, .01], { fixe: true });
  piece('ms-aimant', 'Aimant caché', 'derrière le mur : le fer le suit, personne ne comprend', 'le début de sa course', function (r) {
    var f = MP.pieces['aimant-cache'].fabrique({ course: r.course === undefined ? 3 : r.course, vitesse: r.vitesse || .5, portee: r.portee || .55, pedale: false }, { montage: 'mur' }), C = r.course === undefined ? 3 : r.course;
    f.objets.forEach(function (o) { if (o.id === 'aimant') { o.type = 'mp-ms-cache'; o.taille = [.5, .5, .02]; o.forme = 'compose'; o.couleur = '#efe6d0'; o.parts = parts(o.taille, [[0, .2, 0, .14, .025, .01], [0, -.2, 0, .14, .025, .01]]); } else if (o.id === 'fente') { o.type = 'mp-ms-fente'; o.taille = [C + .5, .03, .01]; o.forme = 'compose'; o.couleur = '#8a4a1c'; var L = [], k, n = Math.round(C / .3); for (k = 0; k <= n; k++) L.push([-C / 2 + k * C / n, 0, 0, .1, .02, .01]); o.parts = parts(o.taille, L); } });
    return f; });
  /* l'assiette et son fromage */
  piece('ms-assiette', 'Assiette au fromage', 'l’appât', 'posée', function () {
    return { objets: [compose('plat', 'mp-ms-assiette', [0, .04, 0], [.8, .06, .5], [[0, 0, 0, .8, .06, .5]], MOBILE({ couleur: '#dfe8f2' })), compose('fromage', 'mp-ms-fromage', [0, .21, 0], [.44, .28, .3], [[0, -.04, 0, .44, .2, .3], [.06, .09, 0, .3, .08, .24]], MOBILE({ couleur: '#f2c23a' }))], attaches: {} }; });
  /* le drapeau se dresse quand la cage est au sol ; la capture ne compte que si le fromage est dessous. Puis la souris tire : cage, assiette et fromage s'en vont sur roulettes */
  piece('ms-drapeau', 'Drapeau « Capturé »', 'la cage écrase son ressort : il se dresse', 'le pied du mât', function () {
    return { objets: [compose('mat', 'mp-ms-mat', [0, .55, -.3], [.06, 1.1, .06], [[0, 0, 0, .06, 1.1, .06]], FIXE({ couleur: '#8a5a2c' })), compose('drapeau', 'mp-ms-drapeau', [.28, .16, -.3], [.5, .32, .03], [[0, 0, 0, .5, .32, .03]], MOBILE({ couleur: '#d81f26' }, { msdra: { etat: 0, y: .16 } })), ob('roue1', 'mp-ms-roue', [-.35, .09, .4], MOBILE({ couleur: '#2f7a52' })), ob('roue2', 'mp-ms-roue', [.35, .09, .4], MOBILE({ couleur: '#2f7a52' }))], attaches: {} }; });
  MP.mecanisme('msdra', function (m, o, dt, s) {
    var c = m.parId.get('cage.cage'), f = m.parId.get('assiette.fromage'), p = m.parId.get('assiette.plat'), g = o.mp.org, r1 = m.parId.get(o.mp.piece + '.roue1'), r2 = m.parId.get(o.mp.piece + '.roue2');
    if (!m.e.mp.lance || !c || !f) return;
    if (!s.etat) { if (c.y > .62) return; s.etat = 1; s.t = 0; s.cx = c.x; s.fx = f.x; s.px = p.x; s.pris = Math.abs(f.x - c.x) < .3 ? 1 : 0; o.mp.occupe = 1; m._ev('declenche', o.x, o.y, o.z, .9, { id: o.id, piece: o.mp.piece }); }
    if (s.etat > 2) return; s.t += dt;
    s.y = Math.min(.92, s.y + dt * 2.6); place(m, o, g[0] + .28, g[1] + s.y, -.3);
    var u = borne((s.t - 2.2) / 2.6, 0, 1); u = u * u * (3 - 2 * u); var d = 3.3 * u;
    if (s.t > 1.2) { if (s.etat === 1) { s.etat = 2; m._ev('ressort', c.x, .2, 0, .5, { id: c.id, piece: c.mp.piece }); } var x = s.cx - d; place(m, c, x, c.y, 0); if (s.pris) { place(m, f, s.fx - d, f.y, 0); place(m, p, s.px - d, p.y, 0); } if (r1) { place(m, r1, x - .35, .09, .4); place(m, r2, x + .35, .09, .4); } }
    if (d > 1.6 && !o.capture && s.pris) { o.capture = o.mp.capture = 1; m._ev('declenche', c.x, c.y, 0, 1, { id: c.id, piece: c.mp.piece, quoi: 'livraison' }); }
    if (s.t > 5) { s.etat = 3; o.mp.occupe = 0; } });
  /* un aimant trop fort : la boussole devient folle et ne tire plus rien */
  piece('ms-folle', 'La boussole s’affole', 'rien, sauf si l’aimant est trop fort', 'nulle part', function () { return { objets: [ob('x', 'mp-ms-plaque', [0, 0, -.45], FIXE({ taille: [.02, .02, .02] }, { msfolle: {} }))], attaches: {} }; });
  MP.mecanisme('msfolle', function (m, o, dt, s) { var a = m.parId.get('aimant.aimant'), n = m.parId.get('boussole.aiguille'); if (!a || !n || !a.mp.attire || a.mp.attire.portee < 1.5 || !m.e.mp.lance) return; var l0 = m.parId.get('couteau.lame'); if (l0) l0.mp.detentes.forEach(function (t) { t.fini = 1; }); if (!a.mp.trajet.va && !s.t) return; n.mp.pointe.fini = 1; var l = m.parId.get('couteau.lame'); if (l) l.mp.detentes.forEach(function (t) { t.fini = 1; }); s.t = (s.t || 0) + dt; if (s.t < 6) MP.mener(m, n, [0, 0, .04], s.t * 9); });

  /* ───────── la machine ───────── */
  var P = function (id, piece_, x, y, plus) { var p = { id: id, piece: piece_, x: x, y: y }; for (var k in plus || {}) p[k] = plus[k]; return p; };
  var marteau = P('marteau', 'balancier', -4.86, 5.98, { longueur: 1, angle: 60, masse: 4 }),
    fleau1 = P('fleau1', 'fleau-aimant', -2, 4.6, { longueur: .9, course: .9, lache: 9, portee: .65, duree: 2 }),
    fleau2 = P('fleau2', 'fleau-aimant', -1.3, 3.4, { longueur: 1.1, course: .9, force: 3, lache: .5, duree: 2 }),
    goulotte = P('goulotte', 'gouttiere', -2.28, 2.36, { longueur: 1.3, pente: 14 }),
    aimant = P('aimant', 'ms-aimant', .0, 4.5, { course: 3.2, vitesse: .38, portee: .55, pedale: false }),
    boussole = P('boussole', 'boussole', 3.92, 4.42, { portee: .9, angle: 75 }),
    couteau = P('couteau', 'interrupteur-couteau', 4.95, 3.85),
    bobine = P('electro', 'electroaimant', 1.4, 2.76, { tient: 'cage.cage' });
  var fLoquet = { id: 'loquet', de: 'boussole.queue', vers: 'couteau.loquet', par: [[3.42, 4.0, .04], [3.42, 5.55, .04], [4.4, 5.55, .04]], mou: .07 },
    fLame = { id: 'courant', de: 'couteau.lame', vers: 'electro.fil', par: [[4.6, 5.78, .06], [1.6, 5.78, .06]], mou: .02 };
  var outils = [P('cle', 'outil', .42, 4.42, { genre: 0 }), P('ecrou1', 'outil', 1.25, 4.45, { genre: 1 }), P('ecrou2', 'outil', 1.95, 4.45, { genre: 1 }), P('ecrou3', 'outil', 2.65, 4.45, { genre: 1 }),
    /* accrochés au mur, sagement */
    P('clou1', 'outil', -.55, 5.35, { genre: 2 }), P('clou2', 'outil', .65, 3.35, { genre: 2 }), P('clou3', 'outil', 2.35, 3.3, { genre: 2 }), P('pince', 'outil', 2.3, 5.3, { genre: 0 }), P('ecrou4', 'outil', 4.5, 2.6, { genre: 1 }), P('clou4', 'outil', 3.3, 3.1, { genre: 2 })];
  var cage = P('cage', 'cage', 1.4, 1.92, { course: 1.89 });

  MP.machines.push({
    id: 'souris', nom: 'La Souris', piece: 'atelier', montage: 'mur', decor: 'mur-atelier', tache: 'Attraper la souris.',
    mot: 'Elle est rusée. Je suis ingénieur.',
    pieces: [marteau,
      { id: 'etabli', piece: 'cale', x: -4.39, y: 4.74, l: .46, h: .08 },
      { id: 'envol', piece: 'gouttiere', x: -4.16, y: 4.815, longueur: 1, pente: 9 },
      { id: 'boulon', piece: 'boulon', x: -4.47, y: 4.82 },
      fleau1, fleau2, goulotte,
      { id: 'trou', piece: 'ms-trou', x: -.66, y: 1.86 },
      aimant].concat(outils, [boussole, couteau, bobine, cage,
      { id: 'assiette', piece: 'ms-assiette', x: 1.4, y: 0 },
      { id: 'drapeau', piece: 'ms-drapeau', x: .55, y: 0 },
      { id: 'folle', piece: 'ms-folle', x: 0, y: 0 }]),
    ficelles: [fLoquet, fLame],
    depart: { objet: 'marteau.bras', geste: 'lacher' },
    etapes: [
      { objet: 'marteau.bras', evenement: 'bouge', avant: 3, nom: 'Le marteau' },
      { objet: 'boulon.boulon', evenement: 'bouge', d: .1, avant: 3, plan: 'moyen', nom: 'Le boulon s’envole' },
      { objet: 'boulon.boulon', evenement: 'aimant', par: 'fleau1.bras', avant: 3, suit: 'boulon.boulon', ralenti: .25, plan: 'moyen', nom: 'Clong' },
      { objet: 'boulon.boulon', evenement: 'aimant', par: 'fleau2.bras', avant: 4, suit: 'boulon.boulon', ralenti: .5, plan: 'moyen', nom: 'Le voleur' },
      { objet: 'boulon.boulon', evenement: 'libere', avant: 5, suit: 'boulon.boulon', nom: 'Le peigne' },
      { objet: 'trou.trou', evenement: 'declenche', avant: 4, suit: 'boulon.boulon', nom: 'Dans le mur' },
      { objet: 'cle.outil', evenement: 'bouge', d: .15, avant: 7, plan: 'moyen', nom: 'Rien. Puis la clé se lève' },
      { objet: 'ecrou3.outil', evenement: 'bouge', d: .15, avant: 7, suit: 'cle.outil', nom: 'La parade' },
      { objet: 'boussole.aiguille', evenement: 'declenche', avant: 8, plan: 'moyen', nom: 'La boussole' },
      { objet: 'couteau.lame', evenement: 'declenche', avant: 3, nom: 'Clac, plus de courant' },
      { objet: 'electro.bobine', evenement: 'declenche', avant: 3, nom: 'L’électroaimant lâche' },
      { objet: 'cage.cage', evenement: 'arrive', zone: { y1: .65 }, avant: 4, suit: 'cage.cage', ralenti: .4, plan: 'moyen', nom: 'La cage' },
      { objet: 'drapeau.drapeau', evenement: 'declenche', avant: 3, plan: 'gros', nom: 'Capturé' },
      { objet: 'cage.cage', evenement: 'declenche', avant: 8, suit: 'cage.cage', plan: 'moyen', nom: 'Livraison' }
    ],
    but: [{ type: 'etat', objet: 'drapeau.drapeau', champ: 'capture', min: 1, texte: 'Le fromage est capturé' }],
    reparer: { manquent: ['fleau2', 'aimant', 'couteau'], reserve: { 'fleau-aimant': 1, 'ms-aimant': 1, 'interrupteur-couteau': 1, gouttiere: 1 }, solutions: [
      { nom: 'À l’identique', poses: [fleau2, aimant, couteau, { ficelle: fLoquet }, { ficelle: fLame }] },
      { nom: 'Un seul fléau, et une longue goulotte', poses: [Object.assign({}, fleau1, { lache: .5 }), { id: 'goulotte2', piece: 'gouttiere', x: -2.76, y: 3.4, longueur: 2.1, pente: 29 }, aimant, couteau, { ficelle: fLoquet }, { ficelle: fLame }] },
      { nom: 'Sans la clé : le fléau tire la lame', poses: [fleau2, couteau, { ficelle: { id: 'loquet', de: 'fleau2.contrepoids', vers: 'couteau.loquet', par: [[-.6, 2.55, .04], [3.42, 2.55, .04], [3.42, 5.55, .04], [4.4, 5.55, .04]], mou: .02 } }, { ficelle: fLame }] }
    ] },
    saboter: [
      { deplacer: 'aimant', vers: { portee: 2.6 }, promesse: 'La clé tiendra mieux.' },
      { deplacer: 'assiette', vers: { x: -.1 }, promesse: 'Il n’est pas au bon endroit.' }
    ],
    bravo: 'Capturé : un fromage. Il n’a opposé aucune résistance.', ratees: ['Capturés : un clou, deux clous.', 'La souris a noté ta machine. Trois sur dix.']
  });
})();
