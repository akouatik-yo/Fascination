/* La Maison Patatras · 13. Le Coup de sonnette : chambre, cuisine, salon, jardin. Sans DOM. */
(function () {
  'use strict';
  var FC = globalThis.FC, MP = globalThis.MP, O = FC._O, RAD = O.RAD, P_ = MP._P, T = P_.T, parts = P_.parts, f = P_.f, ob = P_.ob, R = P_.R, N = P_.N, G = MP._gestes, V = P_.V, tourne = P_.tourne, borne = O.borne, sin = P_.sin, cos = P_.cos;
  var doux = MP.doux, S = MP._sn, touche = S.touche, TIRE = S.TIRE, piece = S.piece, rail = S.rail;

  /* ───────── 5. la chambre ───────── */
  N['sn-lit'] = T('grand lit', 'tissu', 'compose', [4, 1.2, 1.5], { fixe: true, frottement: .7, rebond: .5 });
  piece('sn-lit', 'Le grand lit', 'un seul rebond, puis la rouge descend de l’édredon par la gauche', 'au sol, son milieu', [R('longueur', 'longueur', 3.6, 2, 5, .1), R('pente', 'penche (°)', 5, 0, 12, 1)], function (r) { var L = r.longueur, H = 1.3, t = [L, H, 1.5], a = r.pente; return { objets: [ob('lit', 'sn-lit', [0, H / 2, 0], { taille: t, couleur: '#8a3440', parts: parts(t, [[0, .22, 0, L, .24, 1.3, 0, 0, a], [L / 2 - .06, .1, 0, .12, H + .3, 1.5], [0, -.12, 0, L - .1, .2, 1.3], [-L / 2 + .1, -.4, .6, .12, .5, .12], [-L / 2 + .1, -.4, -.6, .12, .5, .12], [L / 2 - .1, -.4, .6, .12, .5, .12], [L / 2 - .1, -.4, -.6, .12, .5, .12]]) })] }; });
  N['sn-pavillon'] = T('oreille de phonographe', 'metal', 'compose', [1.3, 1.1, 1.1], { fixe: true, frottement: .1, rebond: .1 });
  piece('sn-pavillon', 'L’oreille du phonographe', 'la rouge en jaillit vers la gauche', 'le milieu du pavillon', [], function () { var t = [1.3, 1.1, 1.1], P = [], i, n = 8; for (i = 0; i < n; i++) { var a = i * 45; P.push([-.25, .36 * cos(a), .36 * sin(a), .8, .04, .34, a, 0, 0]); P.push([.4, .25 * cos(a), .25 * sin(a), .5, .04, .24, a, 0, 0]); } return { objets: [ob('pavillon', 'sn-pavillon', [0, 0, 0], { fantome: true, couleur: '#c99a35', parts: parts(t, P) })] }; });
  S.salles.chambre = { id: 'chambre', nom: 'La chambre', sas: { genre: 'clapet', duree: .9 }, machine: {
    id: 'sonnette-chambre', nom: 'La chambre', piece: 'chambre', decor: 'chambre', montage: 'libre', plan: true, tache: 'Réveiller huit réveils.',
    pieces: [
      { id: 'pavillon', piece: 'sn-pavillon', x: 5.1, y: 3.5 }, { id: 'rouge', piece: 'sn-rouge', x: 4.9, y: 3.3, ry: 180, vx: 2.3, vy: 2.2 },
      { id: 'lit', piece: 'sn-lit', x: 2.6, y: 0, longueur: 4.4 }, { id: 'descente', piece: 'sn-rail', x: .45, y: .86, ry: 180, longueur: 1.35, pente: 5 },
      { id: 'clapet', piece: 'sn-trappe', x: -1.32, y: .7, ry: 180 },
      { id: 'commode', piece: 'etagere', x: -3.95, y: .9, longueur: 4.1 }, { id: 'reveils', piece: 'reveils', x: -1.95, y: .9, ry: 180, n: 7, duree: 6, retard: .3 }
    ],
    ficelles: [{ id: 'fil', de: 'reveils.dernier', vers: 'clapet.verrou', par: [[-5.1, .45, -.35], [-1.75, .3, -.2]], mou: .03 }],
    depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'rouge.bille', evenement: 'arrive', zone: { y1: 1.75 }, avant: 4, suit: 'rouge.bille', nom: 'L’édredon' },
      { objet: 'reveils.r1', evenement: 'declenche', avant: 8, suit: 'rouge.bille', nom: 'Le premier réveil' },
      { objet: 'clapet.volet', evenement: 'libere', ferme: 1, avant: 8, suit: 'reveils.r4', plan: 'large', nom: 'Le tintamarre' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { y1: .4 }, avant: 4, suit: 'rouge.bille', nom: 'Le vide-linge' }
    ] } };

  /* ───────── 6. la cuisine ───────── */
  /* un torchon tendu : la rouge y tombe, il plie, sa ficelle part, et il la verse à droite */
  N['sn-hamac'] = T('torchon tendu', 'tissu', 'compose', [1.6, .5, .7], { masse: 2, rebond: 0, frottement: .6 });
  piece('sn-hamac', 'Hamac de torchons', 'la rouge y tombe : il plie de 50 cm, tire, puis la verse à droite', 'son creux, en haut', [], function () { var t = [1.6, .5, .7], P = [[-.55, .08, 0, .6, .05, .7, 0, 0, -32], [0, -.09, 0, .6, .05, .7], [.52, .02, 0, .52, .05, .7, 0, 0, 24], [0, .02, .33, 1.6, .4, .03], [0, .02, -.33, 1.6, .4, .03]]; return { objets: [ob('hamac', 'sn-hamac', [0, .12, 0], { couleur: '#e8dcc0', parts: parts(t, P), mp: { tenu: 1, trajet: { cles: [[0, 0, .12], [.35, 0, -.45], [.7, 0, -.33], [1, 0, -.38], [1.7, .1, -.38, -30]] }, detentes: [{ quand: 'compte', kg: 1, zone: [0, 0, 0, 1.4, .8, .6], tenir: .12, fait: [['trajet']] }] } })], attaches: { coin: { o: 'hamac', en: [-.78, .35, 0] } } }; });
  piece('sn-biscuits', 'Trente biscuits et l’escalier de tasses', 'poussé, le premier renverse tous les autres ; ils montent trois marches', 'le premier, posé', [R('n', 'biscuits', 24, 5, 30, 1), R('marches', 'marches', 3, 0, 5, 1)], function (r) { var L = [], i, x = 0, y = 0, k = 0, deb = r.n - 2 * r.marches - 3; for (i = 0; i < r.n; i++) { if (r.marches && i >= deb && (i - deb) % 2 === 0 && k < r.marches) { k++; y += .1; L.push(ob('marche' + k, 'mp-cale', [x + (r.n - i) * .13 - .13, y - .05, 0], { taille: [(r.n - i) * .26, .1, .5], couleur: '#e9e2d0' })); } L.push(ob(String(i + 1), 'mp-domino', [x, y + .3, 0], { libre: 1, rendu: { biscuit: 1 }, mp: { rang: i } })); x += .26; } return { objets: L }; });
  /* la botte attend DEUX choses : le dernier biscuit sur sa pédale, et la rouge devant elle. Alors elle vise */
  piece('sn-botte', 'La botte qui vise', 'pédale enfoncée ET rouge en place : elle shoote par-dessus le mur', 'le sol, sous la botte ; la rouge attend à droite', [R('vx', 'élan', 4.6, 1, 9, .1), R('vy', 'montée', 5.2, 1, 9, .1), R('px', 'pédale (x)', .5, -4, 4, .05), R('py', 'pédale (y)', 2, 0, 4, .05)], function (r) { var F = MP.pieces.botte.fabrique({ force: 1.2, px: r.px, py: r.py, pedale: true }), b = F.objets[0], p = F.objets[F.objets.length - 1]; b.fantome = true; b.mp.detentes = [{ quand: 'sn-visee', zone: [.62, .22, .5], fait: [['arme'], ['sn-shoote']] }]; b.mp.sntir = [r.vx, r.vy]; p.mp.detentes[0].type = 'mp-domino'; p.mp.detentes[0].fait = [['sn-presse', 'botte']]; return F; });
  G['sn-presse'] = function (m, o) { o.mp.snpresse = 1; };
  G['sn-shoote'] = function (m, o) { o.mp.sntirdans = .13; };
  MP.detentes['sn-visee'] = function (m, o, t) { if (!o.mp.snpresse) return false; var a = m.parId.get('rouge.bille'), w = m._place(o, t.zone); return !!a && Math.hypot(a.x - w[0], a.y - w[1]) < t.zone[2] && Math.hypot(a.vx, a.vy) < .25; };
  MP.mecanisme('sntirdans', function (m, o, dt, v) { if (!(v > 0)) return; o.mp.sntirdans = v - dt; if (o.mp.sntirdans > 0) return; var a = m.parId.get('rouge.bille'), q; if (!a) return; q = O.tourne(m._reperePiece(o), o.mp.sntir[0], o.mp.sntir[1], 0); m.corps.get(a.num).setLinvel(V(q[0], q[1], q[2]), true); m.corps.get(a.num).setAngvel(V(0, 0, -9), true); a.dort = false; m._ev('choc', a.x - .2, a.y, a.z, 1, { id: a.id, autre: o.id, matiere: 'bois', matiere2: 'tissu', vitesse: 7 }); });
  N['sn-filet'] = T('filet à commissions', 'tissu', 'compose', [1.5, .9, .8], { fixe: true, rebond: 0, frottement: .8 });
  piece('sn-filet', 'Filet à commissions', 'rattrape la rouge au vol', 'le fond', [], function () { var t = [1.5, .9, .8]; return { objets: [ob('filet', 'sn-filet', [0, .45, 0], { couleur: '#b9a37a', parts: parts(t, [[0, -.42, 0, .9, .05, .8], [.6, .1, 0, .06, 1, .8, 0, 0, -12], [-.55, -.2, 0, .06, .5, .8, 0, 0, 22], [0, 0, .38, 1.5, .9, .04], [0, 0, -.38, 1.5, .9, .04]]) })] }; });
  S.salles.cuisine = { id: 'cuisine', nom: 'La cuisine', sas: { genre: 'porte', duree: .5 }, machine: {
    id: 'sonnette-cuisine', nom: 'La cuisine', piece: 'cuisine', decor: 'cuisine', montage: 'libre', plan: true, tache: 'Faire passer une bille au salon, avec les formes.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: -5, y: 5.6, vx: 0, vy: -1 }, { id: 'torchon', piece: 'sn-hamac', x: -5, y: 3.6 },
      { id: 'planche', piece: 'sn-rail', x: -4.35, y: 2.72, longueur: 5.1, pente: 6 }, { id: 'creux', piece: 'sn-rail', x: .7, y: 2.16, longueur: .5, pente: 0 }, { id: 'levre', piece: 'sn-rail', x: 1.18, y: 2.16, longueur: .5, pente: -48 },
      { id: 'table', piece: 'etagere', x: -.95, y: 3.6, longueur: 5.4 }, { id: 'biscuits', piece: 'sn-biscuits', x: -3.5, y: 3.6, n: 19 }, { id: 'doigt', piece: 'sn-poussoir', x: -3.56, y: 4.1 },
      { id: 'botte', piece: 'sn-botte', x: .55, y: 2.35, px: 1.05, py: 1.3 },
      { id: 'filet', piece: 'sn-filet', x: 5.2, y: 2.2 }
    ],
    ficelles: [{ id: 'louche', de: 'torchon.coin', vers: 'doigt.talon', par: [[-5.78, 5.2, 0], [-3.7, 5.2, 0], [-3.7, 4.1, -.05]], mou: .05 }],
    depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'torchon.hamac', evenement: 'declenche', avant: 4, suit: 'rouge.bille', nom: 'Le torchon' },
      { objet: 'biscuits.1', evenement: 'bouge', avant: 4, suit: 'rouge.bille', nom: 'Le premier biscuit' },
      { objet: 'botte.pedale', evenement: 'declenche', avant: 8, suit: 'biscuits.12', nom: 'L’escalier de tasses' },
      { objet: 'botte.botte', evenement: 'declenche', ferme: 1, avant: 7, suit: 'rouge.bille', nom: 'La botte vise' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: 4.4, y0: 2.2, y1: 3 }, avant: 5, suit: 'rouge.bille', ralenti: .22, plan: 'moyen', nom: 'Le saut' }
    ] } };

  /* ───────── 7. le salon ───────── */
  /* toute la musique de la maison : vingt-quatre lames, trois par seconde. Un air à nous, sur sept notes */
  var AIR = [0, 2, 4, 2, 4, 5, 4, 2, 0, 2, 4, 4, 2, 1, 2, 0, 2, 4, 5, 6, 5, 4, 2, 0], NOMS = ['verte', 'jaune', 'orange', 'rose', 'violette', 'bleue', 'rouge'];
  piece('sn-carillon', 'Le grand carillon', 'la rouge descend les lames et joue l’air entier', 'le haut de la première lame', [R('n', 'lames', 24, 4, 24, 1), R('haut', 'marche', .052, .02, .2, .002)], function (r) { var L = [], i; for (i = 0; i < r.n; i++) { var no = NOMS[AIR[i % 24]]; L.push(ob('lame' + (i + 1), 'mp-marche', [.21 + i * .42, -i * r.haut - .03, 0], { rz: -2, taille: [.4, .06, .62], couleur: MP.notes[no] ? MP.notes[no][0] : undefined, mp: { joue: { note: no, fort: .3 }, sonne: 0, tSon: 0, detentes: [touche([0, .2, 0, .14, .34, .5], [['joue']], { encore: 2, vmin: .1 })] } })); } return { objets: L }; });
  N['sn-battant'] = T('battant de fenêtre', 'bois', 'compose', [.08, 1, .9], { masse: .35, rebond: 0 });
  piece('sn-fenetre', 'La fenêtre', 'poussée, elle s’ouvre vers le jardin', 'l’appui', [], function () { var t = [.08, 1, .9], P = [[0, .45, 0, .08, .1, .9], [0, -.45, 0, .08, .1, .9], [0, 0, .4, .08, 1, .1], [0, 0, -.4, .08, 1, .1], [0, 0, 0, .03, .9, .8]]; return { objets: [ob('battant', 'sn-battant', [0, .56, 0], { couleur: '#e9dcc0', parts: parts(t, P) }), ob('cadre', 'mp-chevalet', [0, 1.12, 0], { taille: [.2, .1, 1.1], fantome: true })], liens: [{ id: 'gond', type: 'charniere', a: 'battant', en: [0, 1.05, 0], min: -5, max: 100 }], attaches: {} }; });
  piece('sn-fromage', 'Le fromage de Presque', 'il passe. Personne pour le prendre', 'son crochet', [], function () { return { objets: [ob('fromage', 'mp-pq-fromage', [0, 0, 0], { fantome: true, mp: { tenu: 1, trajet: { cles: [[0, 0, 0], [1.1, -1.5, -.12, 12], [1.7, -1.9, 0, -8], [2.3, -1.8, 0, 5], [3, -1.85, 0, 0]] }, detentes: [touche([-1.6, -1, 0, 1.4, 1.2, .6], [['trajet']])] } })], attaches: { dessus: { o: 'fromage', en: [0, .17, 0] } } }; });
  S.salles.salon = { id: 'salon', nom: 'Le salon', sas: { genre: 'fenetre', duree: .8 }, machine: {
    id: 'sonnette-salon', nom: 'Le salon', piece: 'salon', decor: 'salon', montage: 'libre', plan: true, tache: 'Jouer l’air en entier, pour une fois.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: -5.65, y: 3.92, vx: .9 }, { id: 'entree', piece: 'sn-rail', x: -5.95, y: 3.9, longueur: .7, pente: 4 },
      { id: 'carillon', piece: 'sn-carillon', x: -5.24, y: 3.8 }, { id: 'fromage', piece: 'sn-fromage', x: 4.6, y: 4.1 },
      { id: 'appui', piece: 'sn-rail', x: 4.86, y: 2.5, longueur: .75, pente: 9 }, { id: 'fenetre', piece: 'sn-fenetre', x: 5.7, y: 2.42 }
    ],
    ficelles: [{ id: 'fil', de: 'fromage.dessus', vers: [3.4, 6.2, -.3], par: [], mou: 1.6 }],
    depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'carillon.lame1', evenement: 'declenche', avant: 4, suit: 'rouge.bille', nom: 'La première note' },
      { objet: 'carillon.lame12', evenement: 'declenche', avant: 8, suit: 'rouge.bille', nom: 'La moitié de l’air' },
      { objet: 'carillon.lame24', evenement: 'declenche', avant: 8, suit: 'rouge.bille', nom: 'La dernière note' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: 5.85, y0: 1.9 }, avant: 4, suit: 'rouge.bille', nom: 'La fenêtre' }
    ] } };

  /* ───────── 8. le jardin ───────── */
  /* la brouette : la bille ne suffit pas. Il lui manque un rien */
  N['sn-roue'] = T('roue de brouette', 'metal', 'cylindre', [.6, .6, .1], { fixe: true });
  N['sn-brouette'] = T('brouette', 'bois', 'compose', [1.3, .55, .7], { masse: 3, rebond: 0, frottement: .5 });
  piece('sn-brouette', 'La brouette', 'la rouge y tombe : il lui manque un rien pour basculer ; une plume, par exemple', 'l’axe de sa roue', [], function () { var t = [1.3, .55, .7], c = [-.55, .42, 0], P = [[0, -.24, 0, .8, .05, .7], [-.52, -.05, 0, .5, .05, .7, 0, 0, -48], [.5, -.06, 0, .46, .05, .7, 0, 0, 42], [0, 0, .33, 1.3, .5, .04], [0, 0, -.33, 1.3, .5, .04]]; return { objets: [ob('caisse', 'sn-brouette', c, { couleur: '#4f7a4a', parts: parts(t, P), mp: { tenu: 1, came: { pivot: [0, 0], a: -58, duree: 1.3 }, detentes: [{ quand: 'compte', kg: 1, zone: [0, 0, 0, 1.2, .6, .6], tenir: .25, fait: [['trajet', 'bequille']] }, { quand: 'touche', type: 'mp-plume', zone: [0, .05, 0, 1.3, .5, .8], vmin: 0, delai: .9, fait: [['came']] }] } }),
      ob('roue', 'sn-roue', [0, 0, -.02], { taille: [.6, .6, .1], fantome: true, fixe: true }), ob('bequille', 'mp-taquet', [-1.05, -.05, .2], { fantome: true, taille: [.06, .5, .06], mp: { tenu: 1, trajet: { cles: [[0, -1.05, -.05], [.2, -1.05, -.28], [.5, -1.05, -.24]] } } })], attaches: { bequille: { o: 'bequille', en: [-1.05, .2, .2] } } }; });
  N['sn-epouvantail'] = T('épouvantail', 'tissu', 'compose', [1.4, 1.9, .3], { fixe: true });
  N['sn-chapeau'] = T('chapeau de paille', 'tissu', 'compose', [.8, .3, .8], { masse: .3 });
  piece('sn-epouvantail', 'L’épouvantail poli', 'la rouge passe : il salue', 'le pied', [], function () { return { objets: [ob('corps', 'sn-epouvantail', [0, 1.95, -.5], { fantome: true, couleur: '#7a5a3a', parts: parts([1.4, 1.9, .3], [[0, -.2, 0, .08, 1.5, .08], [0, .2, 0, 1.4, .08, .08], [0, 0, 0, .6, .8, .2], [0, .68, 0, .4, .42, .3]]) }), ob('chapeau', 'sn-chapeau', [0, 2.95, -.5], { fantome: true, couleur: '#d8b45a', parts: parts([.8, .3, .8], [[0, -.1, 0, .8, .05, .8], [0, .04, 0, .4, .24, .4]]), mp: { tenu: 1, trajet: { cles: [[0, 0, 2.95], [.4, .18, 3.4, -20], [1.3, .22, 3.35, -28], [1.8, 0, 2.95]] }, detentes: [touche([-.7, -1.2, .5, 1, 2.0, 1], [['trajet']])] } })] }; });
  N['sn-taupiniere'] = T('taupinière', 'tissu', 'compose', [2.2, 1.2, 1.4], { fixe: true, frottement: .6, rebond: 0 });
  piece('sn-taupiniere', 'La taupinière', 'un trou. La rouge y disparaît', 'sa base, au milieu', [], function () { var t = [2.2, 1.2, 1.4]; return { objets: [ob('butte', 'sn-taupiniere', [0, .6, 0], { couleur: '#6b4a30', parts: parts(t, [[-.68, .12, 0, .9, .3, 1.2, 0, 0, 24], [.66, .16, 0, .8, .3, 1.2, 0, 0, -30], [-.7, -.35, 0, .75, .5, 1.3], [.7, -.35, 0, .75, .5, 1.3], [.34, .42, 0, .1, .5, 1]]) })] }; });
  S.salles.jardin = { id: 'jardin', nom: 'Le jardin', sas: { genre: 'taupiniere', duree: 4.5 }, machine: {
    id: 'sonnette-jardin', nom: 'Le jardin', piece: 'jardin', decor: 'jardin', montage: 'libre', plan: true, tache: 'Renverser une brouette avec une plume.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: -5.5, y: 4.32, vx: .9 }, { id: 'treille', piece: 'sn-rail', x: -5.9, y: 4.32, longueur: 1.1, pente: 5 },
      { id: 'brouette', piece: 'sn-brouette', x: -3.6, y: 2.5 }, { id: 'nid', piece: 'nid', x: -4.65, y: 5.6, chute: 2.75, lenteur: 1.9 },
      { id: 'butoir', piece: 'sn-mur', x: -4.95, y: 2.7, h: .1 },
      { id: 'allee', piece: 'sn-rail', x: -3.05, y: 2.0, longueur: 6.1, pente: 6 }, { id: 'epouvantail', piece: 'sn-epouvantail', x: .4, y: 0 },
      { id: 'butte', piece: 'sn-taupiniere', x: 3.95, y: 0 }
    ],
    ficelles: [{ id: 'fil', de: 'brouette.bequille', vers: 'nid.nid', par: [[-5.6, 3.4, .1], [-5.6, 6.3, 0]], mou: .02 }],
    depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'nid.nid', evenement: 'came', avant: 5, suit: 'rouge.bille', nom: 'La brouette vide' },
      { objet: 'brouette.caisse', evenement: 'came', avant: 11, suit: 'nid.plume', plan: 'gros', nom: 'Une plume' },
      { objet: 'epouvantail.chapeau', evenement: 'came', ferme: 1, avant: 8, suit: 'rouge.bille', nom: 'L’épouvantail salue' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: 3.4, y1: .62 }, avant: 6, suit: 'rouge.bille', nom: 'La taupinière' }
    ] } };
})();
