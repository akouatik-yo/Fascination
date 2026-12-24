/* La Maison Patatras · 5. Le Placard (couloir, derrière une porte). La tâche : refermer la porte.
   Écarts avec le papier : les verrous des étages sont des pédales au bout des rails (la boule qui arrive enfonce la pédale, le taquet de la suivante tombe) ;
   la porte est faite de deux battants qui restent hors champ puis claquent devant tout le placard ; la mécanique de droite est au fond du placard, pas au dos de la porte ;
   le gant n'est plus tiré par une chaînette : le poids tombe sur sa pédale (plus fiable, et la hache, qui balance, ne coupe plus qu'une ficelle). Pièces propres à ce fichier : placard-*. */
(function () {
  'use strict';
  var FC = globalThis.FC, MP = globalThis.MP, O = FC._O, INF = Infinity, borne = O.borne;
  function type(id, nom, matiere, taille, plus) { FC.types[id] = Object.assign({ nom: nom, matiere: matiere, forme: 'compose', taille: taille, solidite: INF, ignifuge: true }, plus || {}); }
  function parts(t, L) { return L.map(function (p) { var r = { f: p.f || 'boite', x: p[0] / t[0], y: p[1] / t[1], z: p[2] / t[2], t: [p[3] / t[0], p[4] / t[1], p[5] / t[2]] }; if (p[6]) r.rz = p[6]; return r; }); }
  function boule(x, y, z, l, h, p) { var a = [x, y, z, l, h, p]; a.f = 'boule'; return a; }
  function cyl(x, y, z, l, h, p) { var a = [x, y, z, l, h, p]; a.f = 'cylindre'; return a; }
  /* un décor : fixe, ne touche rien ; son dessin est celui de ses morceaux */
  function deco(id, typ, c, taille, L, couleur, plus) { return Object.assign({ id: id, type: typ, c: c, fixe: true, fantome: true, taille: taille, parts: parts(taille, L), couleur: couleur, mp: { decor: 1 } }, plus || {}); }
  function piece(id, nom, fabrique, reglages) { MP.pieces[id] = { id: id, nom: nom, famille: 'machine', interne: true, montage: null, sens: nom, repere: 'voir la machine', reglages: reglages || [], fabrique: fabrique }; }
  ['mp-nid', 'mp-manteau', 'mp-carton', 'mp-bocal'].forEach(function (k) { type(k, 'décor du placard', 'bois', [1, 1, .2]); });
  type('mp-hache', 'hache de carton doré', 'metal', [.6, 1.9, .2], { masse: 5, rebond: .02 });
  type('mp-battant', 'battant de placard', 'bois', [6, 6, .1]);
  type('mp-gant', 'gant de boxe à ressort', 'tissu', [.4, .44, .42], { masse: 1.5, rebond: 0 });
  type('mp-serrure', 'trou de serrure', 'metal', [.3, .5, .06]);
  type('mp-bouton-porte', 'butoir', 'metal', [.2, .6, .4], { fixe: true, rebond: 0 });

  /* le nid : une coquille peinte de la couleur de sa boule */
  piece('placard-nid', 'Nid', function (r) { return { objets: [deco('nid', 'mp-nid', [0, .05, -.24], [.62, .42, .06], [[0, -.17, 0, .6, .07, .06], [-.28, 0, 0, .06, .34, .06], [.28, .03, 0, .06, .42, .06], boule(.28, .25, 0, .12, .12, .08)], r.teinte || '#c9952f')] }; });
  /* la cuvette de la tringle : un plateau large qui descend dès la première boule */
  piece('placard-cuvette', 'Cuvette', function (r) { var f = MP.pieces.plateau.fabrique({ seuil: 3, course: r.course || .3 }, { montage: 'porte' }); f.objets[0].mp.detentes[0].kg = .6; f.objets[0].mp.detentes[0].tenir = .15; return f; });
  /* la boule du bout : la file la pousse du coude, elle part (un coup franc, quelle que soit la force arrivée jusqu'à elle) */
  piece('placard-blanche', 'Boule du bout', function () { return { objets: [{ id: 'bille', type: 'mp-bille', c: [0, .15, 0], ccd: true, mp: { tenu: 1, elan: [.9, 0, 0, -6], detentes: [{ quand: 'touche', zone: [-.19, 0, 0, .06, .2, .3], vmin: .03, fait: [['lache']] }] } }] }; });
  /* la hache : un balancier à fer plat ; elle coupe la ficelle qu'on lui nomme quand son fer passe dessus */
  piece('placard-hache', 'Hache', function (r) { var L = r.longueur || 1.6, a = r.angle || 75, f = MP.pieces.balancier.fabrique({ longueur: L, angle: a, masse: 5 }), o = f.objets[0], t = [.6, L + .3, .2], cy = -(L + .3) / 2, cr = Math.cos(a * Math.PI / 180), sr = Math.sin(a * Math.PI / 180);
    o.type = 'mp-hache'; o.taille = t; o.c = [cy * sr, cy * cr, 0]; o.parts = parts(t, [[0, .16, 0, .1, L - .1, .08], [0, -L / 2 + .14, 0, .62, .36, .1], boule(0, -L / 2 - .04, 0, .58, .24, .12), [0, -L / 2 + .36, 0, .34, .12, .12], [0, L / 2 + .1, 0, .2, .12, .16]]); o.couleur = '#e3b02e'; o.mp.hache = { fer: [0, -(L + .3) / 2 + .3, 0], coupe: r.coupe || 'noeud' };
    o.mp.detentes[0].seuil = 4; return f; }, [{ id: 'longueur', nom: 'longueur', val: 1.6, min: 1, max: 2.4, pas: .1 }, { id: 'angle', nom: 'armée à (°)', val: 75, min: 30, max: 90, pas: 5 }]);
  MP.mecanisme('hache', function (m, o, dt, h) { if (o.mp.tenu) return; var P = O.versMonde(o, h.fer[0], h.fer[1], h.fer[2]).slice(); for (var k = 0; k < m.liens.length; k++) { var l = m.liens[k]; if (l.id === h.coupe && !l.coupe && m._distCorde(l, P[0], P[1], P[2]) < .24) m._couper(l, 'ciseaux'); } });
  /* le poids noué : sa ficelle coupée, le nœud glisse un instant avant de lâcher (la fausse panne) */
  piece('placard-poids', 'Poids noué', function (r) { var f = MP.pieces.poids.fabrique({ masse: 8, course: r.course || 2.2, douceur: .3 }); f.objets[0].mp.detentes[1].delai = 1.3; return f; });
  /* le gant : la ventouse à ressort, habillée en gant de boxe */
  piece('placard-gant', 'Gant à ressort', function (r) { var f = MP.pieces.arbalete.fabrique({ course: r.course || .8, force: r.force || 1.4, px: r.px === undefined ? -.8 : r.px, py: r.py === undefined ? 0 : r.py }, {}), o = f.objets[0], t = [.4, .44, .42]; o.type = 'mp-gant'; o.taille = t; o.parts = parts(t, [boule(.0, .02, 0, .38, .42, .34), boule(-.04, -.17, .1, .2, .16, .18), [-.2, 0, 0, .14, .3, .3], [-.3, 0, 0, .08, .07, .07]]); o.couleur = '#d0312a'; f.objets[1].couleur = '#6b4126'; return f; });
  /* le butoir que le gant enfonce : la porte s'en va */
  piece('placard-butoir', 'Butoir', function (r) { return { objets: [{ id: 'butoir', type: 'mp-bouton-porte', c: [0, 0, 0], taille: [.14, .6, .4], couleur: '#b5452f', mp: { detentes: [{ quand: 'touche', type: 'mp-gant', zone: [-.2, 0, 0, .4, .5, .5], fait: [['claque', '/porte.d'], ['claque', '/porte.g']] }] } }] }; });
  /* les deux battants. Cachés derrière le fond tant que la porte est ouverte ; au « claque », ils reviennent en tournant sur leurs gonds. force > 2 : ils traversent et rouvrent de l'autre côté. */
  var W = 6.2, HZ = .72;
  function battant(id, cote) { var t = [W, 6.5, .08], L = [[0, 0, 0, W - .04, 6.5, .06]]; [1.55, -1.55].forEach(function (y) { L.push([0, y + 1.3, .05, W * .7, .12, .04], [0, y - 1.3, .05, W * .7, .12, .04], [-W * .35, y, .05, .12, 2.6, .04], [W * .35, y, .05, .12, 2.6, .04]); });
    return { id: id, type: 'mp-battant', c: [cote * W / 2, 2.85, -6 - (cote > 0 ? .3 : 0)], taille: t, parts: parts(t, L), couleur: '#7b3f22', fantome: true, ouvre: [0, 0, 0], mp: { cine: 1, battant: { cote: cote, t: -1, force: 1 } } }; }
  piece('placard-porte', 'Porte', function (r) { var d = battant('d', 1), g = battant('g', -1); d.mp.battant.force = g.mp.battant.force = r.force || 1;
    var s = { id: 'serrure', type: 'mp-serrure', c: [.45, 2.75, -6.2], taille: [.34, .56, .06], parts: parts([.34, .56, .06], [boule(0, .11, 0, .26, .26, .06), [0, -.12, 0, .13, .32, .06]]), couleur: '#ffcf5a', fantome: true, ouvre: [0, 0, 0], mp: { cine: 1, suit: { de: 'd', p: [-W / 2 + .45, -.1, .1] } } }; return { objets: [d, g, s] }; }, [{ id: 'force', nom: 'ressort', val: 1, min: .5, max: 3, pas: .5 }]);
  MP._gestes.claque = function (m, o) { var b = o && o.mp.battant; if (!b || b.t >= 0) return; b.t = 0; m._ev('ressort', 0, 3, .7, 1, { id: o.id, piece: o.mp.piece }); };
  MP.mecanisme('battant', function (m, o, dt, c) { if (c.t < 0) return; c.t += dt; var D = 1.5, u = borne(c.t / D, 0, 1), a; o.mp.occupe = c.t < D + .1 ? 1 : 0;
    if (c.force <= 2) a = 180 * (1 - u * u); // la porte accélère jusqu'au clac
    else a = c.t < 1 ? 180 - 215 * borne(c.t / 1, 0, 1) : -35 + 215 * borne((c.t - 1) / 1.2, 0, 1);
    if (u >= 1 && c.force <= 2 && !o.mp.ferme) { o.mp.ferme = o.ferme = 1; m._ev('choc', 0, 3, .7, 1, { id: o.id, autre: 'butee', matiere: 'bois', matiere2: 'bois' }); m._ev('sonne', 0, 3, .7, 1, { id: o.id, piece: o.mp.piece }); }
    var r = a * Math.PI / 180, ux = Math.cos(r), uz = -Math.sin(r), hx = c.cote * W, // gond en x = ±W ; uz : vers la salle
      x = hx - c.cote * ux * W / 2, z = HZ + Math.sin(r) * W / 2, ang = c.cote > 0 ? r : -r, b = m.corps.get(o.num);
    b.setNextKinematicTranslation({ x: x, y: 2.85, z: z }); b.setNextKinematicRotation({ x: 0, y: Math.sin(ang / 2), z: 0, w: Math.cos(ang / 2) }); });

  /* ce qui traîne dans un placard */
  piece('placard-fouillis', 'Fouillis', function () { return { objets: [
    deco('manteau', 'mp-manteau', [-5.45, 2.5, -.4], [1.1, 3.3, .2], [cyl(0, 1.55, 0, .12, .2, .1), [0, 1.35, 0, .9, .14, .12], [0, .15, 0, .78, 2.3, .14], [-.45, .4, 0, .22, 1.6, .12, 9], [.45, .4, 0, .22, 1.6, .12, -9], [0, -1.2, 0, 1, .5, .14]], '#3d5c74'),
    deco('boutons', 'mp-manteau', [-5.45, 2.6, -.28], [.2, 1.6, .08], [boule(0, .6, 0, .13, .13, .07), boule(0, .1, 0, .13, .13, .07), boule(0, -.4, 0, .13, .13, .07)], '#e8c15a'),
    deco('cartons', 'mp-carton', [5.2, 5.85, -.35], [1.4, .6, .3], [[-.25, 0, 0, .8, .6, .3], [.42, -.1, 0, .5, .4, .3], [-.25, .3, 0, .86, .08, .32]], '#b98a4a'),
    deco('planche', 'mp-carton', [0, -.12, -.2], [11.8, .12, .7], [[0, 0, 0, 11.8, .12, .7]], '#6b4126'),
    deco('tabouret', 'mp-carton', [4.85, .54, -.3], [.8, 1.2, .3], [[0, .56, .12, .7, .08, .3], [-.26, -.02, 0, .09, 1.1, .1, -6], [.26, -.02, 0, .09, 1.1, .1, 6], [0, -.2, 0, .52, .06, .08]], '#8a5a32'),
    deco('chaussures', 'mp-carton', [1.75, .08, -.25], [1.3, .34, .3], [boule(-.45, -.05, 0, .46, .24, .24), [-.6, .08, 0, .18, .2, .22], boule(.05, -.05, 0, .46, .24, .24), [-.1, .08, 0, .18, .2, .22]], '#4a2f24'),
    deco('chapeau', 'mp-carton', [5.45, 3.0, -.35], [.9, .6, .3], [cyl(0, .08, 0, .5, .34, .3), [0, -.12, 0, .86, .08, .34], [0, .3, -.1, .06, .16, .06]], '#c2392e'),
    deco('parapluie', 'mp-carton', [5.65, 1.1, -.35], [.4, 1.9, .2], [boule(0, .1, 0, .26, 1.3, .2), [0, .8, 0, .05, .3, .05], [.09, .95, 0, .22, .07, .07], [0, -.68, 0, .04, .4, .04]], '#2f6a47'),
    deco('bocal', 'mp-bocal', [-5.25, 5.55, -.25], [.6, .75, .2], [[0, -.34, 0, .6, .07, .2], [-.27, -.02, 0, .05, .66, .2], [.27, -.02, 0, .05, .66, .2], [0, .34, 0, .42, .08, .2], boule(-.11, -.16, 0, .24, .24, .2), boule(.12, -.16, 0, .24, .24, .2), boule(0, .06, 0, .24, .24, .2)], '#8fb8b0')] }; });

  var JAUNE = '#e8b21c', BLEU = '#2a5cb8', ROUGE = '#cc2c24', VERT = '#2f8a4e', ORANGE = '#e8791c', BLANC = '#f4eedd';
  var pieces = [
    { id: 'decor', piece: 'placard-fouillis', x: 0, y: 0 },
    { id: 'ampoule', piece: 'placard-ampoule', x: 0, y: 5.75 },
    /* étage jaune : vers la droite */
    { id: 'r1', piece: 'gouttiere', x: -4.6, y: 5.2, longueur: 4.6, pente: 5, butee: 1, fin: 1 },
    { id: 'b1', piece: 'perchoir', x: -4.34, y: 5.178, pedale: false, couleur: JAUNE },
    { id: 'n1', piece: 'placard-nid', x: -.25, y: 4.82, teinte: JAUNE },
    /* bleu : vers la gauche */
    { id: 'r2', piece: 'gouttiere', x: .55, y: 4.45, ry: 180, longueur: 4.8, pente: 5, fin: 1 },
    { id: 'b2', piece: 'perchoir', x: .25, y: 4.424, ry: 180, px: .53, py: .356, couleur: BLEU },
    { id: 'n2', piece: 'placard-nid', x: -3.98, y: 4.02, ry: 180, teinte: BLEU },
    /* rouge */
    { id: 'r3', piece: 'gouttiere', x: -4.6, y: 3.6, longueur: 4.6, pente: 5, butee: 1, fin: 1 },
    { id: 'b3', piece: 'perchoir', x: -4.34, y: 3.578, px: .41, py: .456, couleur: ROUGE },
    { id: 'n3', piece: 'placard-nid', x: -.25, y: 3.22, teinte: ROUGE },
    /* vert */
    { id: 'r4', piece: 'gouttiere', x: .55, y: 2.8, ry: 180, longueur: 4.8, pente: 5, fin: 1 },
    { id: 'b4', piece: 'perchoir', x: .25, y: 2.774, ry: 180, px: .53, py: .406, couleur: VERT },
    { id: 'n4', piece: 'placard-nid', x: -3.98, y: 2.37, ry: 180, teinte: VERT },
    /* orange : tout l'élan possible, puis la file */
    { id: 'r5', piece: 'gouttiere', x: -4.6, y: 1.95, longueur: 3.9, pente: 6, butee: 1 },
    { id: 'b5', piece: 'perchoir', x: -4.34, y: 1.923, px: .41, py: .42, couleur: ORANGE },
    { id: 'quai', piece: 'cale', x: -.1325, y: 1.482, l: 1.185, h: .06, p: .46 },
    { id: 'f1', piece: 'bille', x: -.555, y: 1.542, couleur: VERT },
    { id: 'f2', piece: 'bille', x: -.252, y: 1.542, couleur: BLEU },
    { id: 'f3', piece: 'bille', x: .051, y: 1.542, couleur: ROUGE },
    { id: 'blanche', piece: 'placard-blanche', x: .42, y: 1.542, couleur: BLANC },
    /* la cuvette, la tringle, la hache, le poids, le gant */
    { id: 'cuvette', piece: 'placard-cuvette', x: .36, y: 1.2 },
    { id: 'hache', piece: 'placard-hache', x: 3.15, y: 5.35, longueur: 1.6, angle: 75 },
    { id: 'poids', piece: 'placard-poids', x: 4.85, y: 3.5 },
    { id: 'gant', piece: 'placard-gant', x: 2.9, y: 0, px: 1.95, py: 1.2, course: .8, force: 1.4 },
    { id: 'butoir', piece: 'placard-butoir', x: 3.87, y: .22 },
    { id: 'porte', piece: 'placard-porte', x: 0, y: 0 }
  ];
  piece('placard-ampoule', 'Ampoule', function () { return { objets: [{ id: 'ampoule', type: 'ampoule', c: [0, 0, -.3], fixe: true, fantome: true, mp: { decor: 1 } }] }; });

  MP.machines.push({
    id: 'placard', nom: 'Le Placard', piece: 'entree', montage: 'porte', decor: 'porte', tache: 'Refermer la porte du placard.',
    mot: 'On me reproche de laisser les portes ouvertes. Plus maintenant.',
    pieces: pieces,
    ficelles: [
      { id: 'tringle', de: 'cuvette.bord', vers: 'hache.boule', par: [[1.3, 5.75, 0]], mou: .03 },
      { id: 'noeud', de: 'poids.anneau', vers: [4, 3.05, 0], par: [[4.85, 5.75, 0], [4, 5.75, 0]], mou: .02 }
    ],
    depart: { objet: 'b1.taquet', geste: 'armer' },
    etapes: [
      { objet: 'b1.bille', evenement: 'bouge', d: .2, avant: 3, nom: 'La boule jaune' },
      { objet: 'b2.pedale', evenement: 'declenche', avant: 7, suit: 'b1.bille', nom: 'Le nid jaune' },
      { objet: 'b3.pedale', evenement: 'declenche', avant: 7, suit: 'b2.bille', nom: 'Le nid bleu' },
      { objet: 'b4.pedale', evenement: 'declenche', avant: 7, suit: 'b3.bille', nom: 'Le nid rouge' },
      { objet: 'b5.pedale', evenement: 'declenche', avant: 7, suit: 'b4.bille', nom: 'Le nid vert' },
      { objet: 'blanche.bille', evenement: 'bouge', d: .25, avant: 7, suit: 'b5.bille', plan: 'gros', ralenti: .5, nom: 'La file de quatre' },
      { objet: 'cuvette.plateau', evenement: 'declenche', avant: 4, suit: 'blanche.bille', nom: 'La tringle' },
      { objet: 'hache.bras', evenement: 'declenche', avant: 3, nom: 'La hache' },
      { objet: 'noeud', evenement: 'coupe', avant: 4, suit: 'hache.bras', ralenti: .4, plan: 'moyen', fautif: 'hache.bras', nom: 'Elle tranche' },
      { objet: 'poids.poids', evenement: 'bouge', d: 1.5, avant: 5, suit: 'poids.poids', nom: 'Le nœud glisse' },
      { objet: 'gant.pedale', evenement: 'declenche', avant: 4, suit: 'poids.poids', nom: 'Le poids arrive' },
      { objet: 'butoir.butoir', evenement: 'declenche', avant: 3, nom: 'Le gant' },
      { objet: 'porte.d', evenement: 'etat', champ: 'ferme', min: 1, avant: 4, suit: 'butoir.butoir', plan: 'large', ralenti: .35, nom: 'Clac' }
    ],
    but: [{ type: 'etat', objet: 'porte.d', champ: 'ferme', min: 1, texte: 'La porte est fermée' }],
    reparer: { manquent: ['b3', 'hache', 'cuvette'], reserve: { perchoir: 1, ciseaux: 1, gouttiere: 1, 'placard-hache': 1, 'placard-cuvette': 1 }, solutions: [
      { nom: 'À l’identique : la hache', poses: [{ id: 'b3', piece: 'perchoir', x: -4.34, y: 3.578, px: .41, py: .456, couleur: ROUGE }, { id: 'cuvette', piece: 'placard-cuvette', x: .36, y: 1.2 }, { id: 'hache', piece: 'placard-hache', x: 3.15, y: 5.35, longueur: 1.6, angle: 75 }, { ficelle: { id: 'tringle', de: 'cuvette.bord', vers: 'hache.boule', par: [[1.3, 5.75, 0]], mou: .03 } }] },
      { nom: 'Des ciseaux à la place de la hache', poses: [{ id: 'b3', piece: 'perchoir', x: -4.34, y: 3.578, px: .41, py: .456, couleur: ROUGE }, { id: 'cuvette', piece: 'placard-cuvette', x: .36, y: 1.2 }, { id: 'ciseaux', piece: 'ciseaux', x: 3.75, y: 3.9 }, { ficelle: { id: 'tringle', de: 'cuvette.bord', vers: 'ciseaux.anneau', par: [[1.3, 4.6, 0]], mou: .03 } }] },
      { nom: 'Sans hache : la boule blanche va sonner elle-même', poses: [{ id: 'b3', piece: 'perchoir', x: -4.34, y: 3.578, px: .41, py: .456, couleur: ROUGE }, { id: 'raccourci', piece: 'gouttiere', x: .3, y: 1.3, longueur: 4.4, pente: 2 }] }
    ] },
    saboter: [
      { deplacer: 'porte', vers: { force: 3 }, promesse: 'Une porte, ça se ferme. Plus fort.' },
      { deplacer: 'hache', vers: { x: 2.2, longueur: 1.2 }, promesse: 'Une plus petite hache fera l’affaire.' },
      { deplacer: 'r5', vers: { longueur: 2.4 }, promesse: 'Ce rail dépasse. Raccourcis-le.' }
    ],
    bravo: 'Fermée. Comme avant que tu arrives.', ratees: ['Elle reste ouverte. Le courant d’air te remercie.']
  });
})();
