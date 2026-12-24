/* La Maison Patatras · 13. Le Coup de sonnette : les pièces d'ici (sn-…), puis grenier, observatoire, bibliothèque, salle de bains. Sans DOM. */
(function () {
  'use strict';
  var FC = globalThis.FC, MP = globalThis.MP, O = FC._O, RAD = O.RAD, P_ = MP._P, T = P_.T, parts = P_.parts, f = P_.f, ob = P_.ob, R = P_.R, N = P_.N, G = MP._gestes, V = P_.V, tourne = P_.tourne, borne = O.borne, sin = P_.sin, cos = P_.cos;
  var doux = MP.doux, S = MP._sn = { salles: {} };
  function piece(id, nom, sens, repere, reglages, fabrique, plus) { P_.piece(id, nom, 'sur-mesure', sens, repere, reglages, fabrique, plus); }
  var TIRE = function (fait) { return [{ quand: 'tire', goupille: 1, fait: fait }, { quand: 'coupee', fait: fait }]; };
  function touche(zone, fait, plus) { return Object.assign({ quand: 'touche', type: 'mp-rouge', zone: zone, fait: fait }, plus || {}); }
  S.touche = touche; S.TIRE = TIRE; S.piece = piece;

  /* ───────── la bille rouge et ses rails ───────── */
  N['mp-rouge'] = T('bille rouge', 'bois', 'boule', [.4, .4, .4], { masse: 1.5, frottement: .5, rebond: .1, couleur: '#c4201c' });
  piece('sn-rouge', 'La bille rouge', 'on ne regarde qu’elle', 'posée', [], function (r) { var L = [ob('bille', 'mp-rouge', [0, .202, 0], { ccd: true, couleur: '#c4201c', mp: { tenu: 1, elan: r.vx === undefined ? undefined : [r.vx, r.vy || 0, r.vz || 0, -(r.vx || 0) / .2], detentes: (r.taquet ? [{ quand: 'apres', de: 'taquet', fait: [['lache']] }] : []).concat(TIRE([['lache']])) } })], K = []; if (L[0].mp.elan === undefined) delete L[0].mp.elan;
    if (r.taquet) { L.push(ob('taquet', 'mp-taquet', [.24, .12, 0], { fantome: true, mp: { tenu: 1, ressort: { lien: 'pied', cible: -95, k: 200, d: 20 }, detentes: TIRE([['arme']]) } })); K.push({ id: 'pied', type: 'charniere', a: 'taquet', en: [.24, .01, 0], min: -95, max: 0 }); } return { objets: L, liens: K, attaches: r.taquet ? { taquet: { o: 'taquet', en: [.24, .22, 0] } } : { bille: { o: 'bille', en: [0, .2, 0] } } }; });
  /* un rail à sa taille : 0,56 m de large, bords hauts. Le dessus du plancher part de l'origine et descend de `pente` degrés */
  function rail(id, L, a, x, y, plus) { var t = [L, .2, .56]; return ob(id, 'mp-auge', [x + L / 2 * cos(a) + .05 * sin(a), y - L / 2 * sin(a) + .05 * cos(a), 0], Object.assign({ forme: 'compose', taille: t, rz: -a, parts: parts(t, [[0, -.075, 0, L, .05, .56], [0, .08, .255, L, .4, .04], [0, .08, -.255, L, .4, .04]]) }, plus || {})); }
  S.rail = rail;
  piece('sn-rail', 'Rail de la rouge', 'elle y roule', 'le haut de la pente', [R('longueur', 'longueur', 3, .3, 9, .1), R('pente', 'pente (°)', 6, 0, 40, 1)], function (r) { var L = [rail('auge', r.longueur, r.pente, 0, 0, r.verre ? { couleur: '#9db8b0' } : null)]; if (r.fin) L.push(ob('fin', 'mp-planche', [r.longueur * cos(r.pente) + .03, -r.longueur * sin(r.pente) + .15, 0], { taille: [.06, .5, .56] })); if (r.butee) L.push(ob('butee', 'mp-planche', [-.03, .15, 0], { taille: [.06, .5, .56] })); return { objets: L }; });
  piece('sn-mur', 'Planche', 'arrête la rouge', 'son pied', [R('h', 'hauteur', .8, .1, 4, .1)], function (r) { return { objets: [ob('mur', 'mp-planche', [0, r.h / 2, 0], { taille: [.07, r.h, .56] })] }; });
  /* une grille à travers le rail : levée par une ficelle */
  N['sn-grille'] = T('grille', 'metal', 'compose', [.08, .62, .5], { masse: 1, rebond: 0 });
  piece('sn-grille', 'Grille', 'ficelle tirée : elle se lève, la bille repart', 'le plancher du rail', [], function () { var t = [.08, .62, .5], P = [[0, .28, 0, .08, .06, .5]], i; for (i = -2; i <= 2; i++) P.push([0, -.03, i * .11, .05, .56, .04]); return { objets: [ob('grille', 'sn-grille', [0, .32, 0], { couleur: '#b58a35', parts: parts(t, P), mp: { tenu: 1, trajet: { cles: [[0, 0, .32], [.5, 0, .98]] }, detentes: TIRE([['trajet']]) } })], attaches: { haut: { o: 'grille', en: [0, .64, 0] } } }; });
  /* le bras à bascule sous un rail : la rouge passe dessus, sa queue s'abaisse d'un coup et tire */
  N['sn-langue'] = T('languette', 'metal', 'compose', [.9, .06, .3], { masse: .6, rebond: 0 });
  piece('sn-langue', 'Languette', 'la rouge passe : la queue s’abaisse de 40 cm et tire sa ficelle', 'le plancher du rail, là où elle passe', [], function () { return { objets: [ob('langue', 'sn-langue', [.3, -.12, 0], { fantome: true, couleur: '#c79a3c', parts: parts([.9, .06, .3], [[0, 0, 0, .9, .05, .2], [-.35, .07, 0, .2, .1, .3]]), mp: { tenu: 1, came: { pivot: [0, -.12], a: -34, duree: .35 }, detentes: [touche([-.3, .3, 0, .36, .5, .5], [['came']], { vmin: .05 })] } })], attaches: { queue: { o: 'langue', en: [.72, -.12, 0] } } }; });
  /* une trappe à sa taille */
  piece('sn-trappe', 'Grande trappe', 'son loquet parti, le volet tombe et la bille avec', 'le dessus du volet', [], function (r) { var t = [.74, .5, .56], fait = [['lache']], D = TIRE(fait); if (r.glace) D.push({ quand: 'sn-fondu', glace: r.glace, fait: fait }); return { objets: [ob('boitier', 'mp-boitier', [0, .2, 0], { taille: t, parts: parts(t, [[.35, 0, 0, .04, .5, .56], [0, 0, .26, .74, .5, .04], [0, 0, -.26, .74, .5, .04]]) }), ob('volet', 'mp-volet', [.03, -.02, 0], { taille: [.56, .05, .46], masse: .7, mp: { tenu: 1, detentes: D } })], liens: [{ id: 'gond', type: 'charniere', a: 'volet', en: [-.25, -.02, 0], min: -88, max: 0 }], attaches: { verrou: { o: 'volet', en: [.31, -.05, 0] } } }; });
  MP.detentes['sn-fondu'] = function (m, o, t) { var g = m.parId.get(t.glace); return !g || !!g.mp.passe; };

  /* ───────── 1. le grenier ───────── */
  N['sn-poignee'] = T('poignée de sonnette', 'metal', 'compose', [.34, .4, .1], { masse: .5 });
  piece('sn-sonnette', 'La sonnette', 'on tire : la ficelle court dans les murs, ding à chaque étage', 'la poignée, en haut', [], function () { return { objets: [ob('poignee', 'sn-poignee', [0, 0, 0], { fantome: true, couleur: '#c79a3c', parts: parts([.34, .4, .1], [[0, -.14, 0, .34, .1, .1], [0, .04, 0, .05, .3, .05]]), mp: { tenu: 1, trajet: { cles: [[0, 0, 0], [.35, 0, -.45], [.6, 0, -.45], [1.1, 0, -.08]], fait: [[.25, [['sn-ding', '/ding1.clochette']]], [.5, [['sn-ding', '/ding2.clochette']]], [.75, [['sn-ding', '/ding3.clochette']]]] } } })], attaches: { haut: { o: 'poignee', en: [0, .2, 0] } } }; });
  N['sn-clochette'] = T('clochette', 'metal', 'cone', [.26, .28, .26], { fixe: true });
  piece('sn-clochette', 'Clochette d’étage', 'ding', 'son crochet', [], function () { return { objets: [ob('clochette', 'sn-clochette', [0, -.16, 0], { fantome: true, couleur: '#d8a83c', mp: { sonne: 0, tSon: 0 } })] }; });
  G['sn-ding'] = function (m, o) { if (!o) return; o.mp.sonne = 1; o.mp.tSon = 0; var k = (m.e.mp.ding = (m.e.mp.ding || 0) + 1); MP.jouer(m, o, ['rouge', 'orange', 'jaune', 'verte'][(k - 1) % 4], .5); m._ev('sonne', o.x, o.y, o.z, .5, { id: o.id, piece: o.mp.piece }); };
  /* la montgolfière : la rouge pèse trop, un sac de sable se vide, elle monte et ouvre sa ridelle */
  N['sn-toile'] = T('ballon de la montgolfière', 'tissu', 'compose', [1.5, 2, 1.5], { masse: .6 });
  N['sn-nacelle'] = T('nacelle', 'bois', 'compose', [1, .5, .7], { masse: 3, rebond: 0, frottement: .5 });
  piece('sn-ballon', 'La montgolfière et son lest', 'la rouge tombe dedans ; le sac se vide ; elle monte ; la ridelle s’ouvre à droite', 'le fond de la nacelle, posée', [R('course', 'montée', 1.3, .5, 3, .1), R('duree', 'monte en (s)', 2.5, 1, 8, .5), R('lest', 'le sac se vide en (s)', 2.8, 1, 10, .5)], function (r) { var C = r.course, D = r.duree, t = [1, .5, .7];
    return { objets: [ob('nacelle', 'sn-nacelle', [0, .2, 0], { couleur: '#a8733c', parts: parts(t, [[0, -.23, 0, 1, .05, .7], [-.48, -.1, 0, .05, .3, .7], [0, 0, .33, 1, .5, .04], [0, 0, -.33, 1, .5, .04]]), mp: { tenu: 1, trajet: { cles: [[0, 0, .2], [D, 0, .2 + C], [D + .7, 0, .2 + C], [D + 1.3, 0, .2 + C, -9]] }, detentes: [{ quand: 'compte', kg: 1, zone: [0, 0, 0, .9, .6, .6], tenir: .4, fait: [['debouche', 'sac'], ['sn-debout', 'nacelle']] }] } }),
      ob('ridelle', 'sn-nacelle', [.52, .2, 0], { taille: [.05, .5, .7], couleur: '#8a5a2c', parts: [{ f: 'boite', x: 0, y: 0, z: 0, t: [1, 1, 1] }], mp: { tenu: 1, trajet: { cles: [[0, .52, .2], [D, .52, .2 + C], [D + .7, .77, -.2 + C, -98]] } } }),
      ob('toile', 'sn-toile', [0, 2.05, 0], { fantome: true, taille: [1.5, 2, 1.5], parts: parts([1.5, 2, 1.5], [f('boule', [0, .3, 0, 1.4, 1.4, 1.4]), [0, -.85, 0, .4, .3, .4]]), mp: { tenu: 1, gonfle: .55, sngonfle: 1, trajet: { cles: [[0, 0, 2.05], [D, 0, 2.05 + C]] } } }),
      ob('sac', 'mp-sac', [0, -.5, 0], { fantome: true, mp: { verrou: 'y', tenu: 1, bonde: 150 / r.lest, detentes: [{ quand: 'niveau', max: .06, fait: [['trajet', 'nacelle'], ['trajet', 'ridelle'], ['trajet', 'toile']] }] } })], attaches: { sommet: { o: 'toile', en: [0, 3.05, 0] } } }; });
  G['sn-debout'] = function (m, o) { var t = m.parId.get(o.mp.piece + '.toile'); if (t) t.mp.sngonfle = 2; };
  MP.mecanisme('sngonfle', function (m, o, dt, v) { var b = v === 2 ? 1 : .55; o.mp.gonfle += (b - o.mp.gonfle) * Math.min(1, dt * .8); });
  S.salles.grenier = { id: 'grenier', nom: 'Le grenier', sas: { genre: 'hublot', duree: 1 }, machine: {
    id: 'sonnette-grenier', nom: 'Le grenier', piece: 'grenier', decor: 'grenier', montage: 'libre', plan: true, tache: 'Faire sortir la bille rouge de son nid.',
    pieces: [
      { id: 'sonnette', piece: 'sn-sonnette', x: -5.7, y: 1.7 }, { id: 'ding1', piece: 'sn-clochette', x: -5.35, y: 3 }, { id: 'ding2', piece: 'sn-clochette', x: -5.35, y: 4.2 }, { id: 'ding3', piece: 'sn-clochette', x: -5.35, y: 5.4 },
      { id: 'rouge', piece: 'sn-rouge', x: -4.6, y: 3.66, taquet: 1 }, { id: 'combles', piece: 'sn-rail', x: -4.9, y: 3.7, longueur: 4.1, pente: 5, butee: 1 },
      { id: 'ballon', piece: 'sn-ballon', x: -.15, y: 2.35, lest: 2.2, duree: 2.2 }, { id: 'arret', piece: 'sn-mur', x: .75, y: 2.75, h: .5 },
      { id: 'lucarne', piece: 'sn-rail', x: 1.05, y: 3.3, longueur: 3.9, pente: 5 }
    ],
    ficelles: [{ id: 'cordon', de: 'sonnette.haut', vers: 'rouge.taquet', par: [[-5.7, 5.8, 0], [-4.36, 5.8, 0]], mou: .1 }],
    depart: { objet: 'sonnette.poignee', geste: 'trajet' },
    etapes: [
      { objet: 'rouge.bille', evenement: 'bouge', d: .15, avant: 4, suit: 'sonnette.poignee', nom: 'La sonnette' },
      { objet: 'ballon.nacelle', evenement: 'declenche', avant: 7, suit: 'rouge.bille', nom: 'Le rail des combles' },
      { objet: 'ballon.nacelle', evenement: 'came', avant: 7, suit: 'ballon.sac', nom: 'Le sac se vide' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: 1.4, y0: 3 }, avant: 7, suit: 'rouge.bille', nom: 'La montgolfière' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: 4.7, y0: 2.6 }, avant: 6, suit: 'rouge.bille', nom: 'Le hublot' }
    ] } };

  /* ───────── 2. l'observatoire ───────── */
  /* la grande cuvette : un entonnoir de révolution. La rouge y entre de travers, tourne, et finit au centre, toujours */
  N['sn-cuvette'] = T('grande cuvette', 'metal', 'compose', [3.4, 1.2, 3.4], { fixe: true, frottement: .12, rebond: 0 });
  piece('sn-cuvette', 'La grande cuvette', 'la rouge tourne en spirale, de plus en plus vite, et tombe au centre', 'le trou, au centre', [R('rayon', 'rayon', 1.45, 1, 2, .05), R('pente', 'pente (°)', 23, 8, 35, 1)], function (r) { var n = 24, ro = r.rayon, ri = .29, H = (ro - ri) * Math.tan(r.pente * RAD), l = (ro - ri) / cos(r.pente), t = [2 * ro + .2, H + .5, 2 * ro + .2], c = (H + .5) / 2, P = [], i, rm = (ro + ri) / 2, w = 2 * ro * Math.tan(Math.PI / n) * 1.06, wi = 2 * Math.PI * ri / n * 1.6; for (i = 0; i < n; i++) { var a = i * 360 / n; P.push([rm * sin(a), H / 2 - c - .02, rm * cos(a), w, .05, l, -r.pente, a, 0]); P.push([(ro + .03) * sin(a), H + .16 - c, (ro + .03) * cos(a), w, .42, .05, 0, a, 0]); }
    for (i = 0; i < 12; i++) { a = i * 30; P.push([(ri + .02) * sin(a), -.1 - c, (ri + .02) * cos(a), .19, .2, .03, 0, a, 0]); } return { objets: [ob('cuvette', 'sn-cuvette', [0, c, 0], { taille: t, couleur: '#c08a3e', parts: parts(t, P) })], haut: H }; }, { montage: 'libre' });
  piece('sn-jour', 'Coupole entrouverte', 'un rayon en tombe déjà', 'la fente', [], function (r, m) { var F = MP.pieces.coupole.fabrique(r, m), v = F.objets[1]; F.objets[0].mp.source.ouvert = 1; v.c = [.95, -.16, v.c[2]]; v.mp = {}; v.fixe = true; F.attaches = {}; return F; });
  S.salles.observatoire = { id: 'observatoire', nom: 'L’observatoire', sas: { genre: 'trappe', duree: .8 }, machine: {
    id: 'sonnette-observatoire', nom: 'L’observatoire', piece: 'observatoire', decor: 'observatoire', montage: 'libre', tache: 'Faire fondre un glaçon qui tient une trappe.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: -5.6, y: 4.62, z: 1.18, vx: 1.6 }, { id: 'hublot', piece: 'sn-rail', x: -5.9, y: 4.62, z: 1.18, longueur: 3.1, pente: 4 },
      { id: 'cuvette', piece: 'sn-cuvette', x: -2.4, y: 3.62 },
      { id: 'pente', piece: 'sn-rail', x: -2.75, y: 2.95, longueur: 4.55, pente: 5, butee: 1 }, { id: 'langue', piece: 'sn-langue', x: -.6, y: 2.76 },
      { id: 'trappe', piece: 'sn-trappe', x: 2.15, y: 2.42, glace: 'glacon.glacon' },
      { id: 'coupole', piece: 'sn-jour', x: 4.8, y: 5.9 }, { id: 'miroir', piece: 'miroir', x: 4.8, y: 2.1, angle: 0, cran: 45 },
      { id: 'loupe', piece: 'loupe', x: 3.6, y: 2.1 }, { id: 'glacon', piece: 'glacon', x: 2.5, y: 2.05, duree: 2.8 }
    ],
    ficelles: [{ id: 'cran', de: 'langue.queue', vers: 'miroir.levier', par: [[.2, 3.9, -.36], [4.3, 3.9, -.2]], mou: .06 }],
       depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: -2.4 }, avant: 5, suit: 'rouge.bille', nom: 'Par le hublot' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { y1: 3.6 }, avant: 14, suit: 'rouge.bille', plan: 'moyen', nom: 'La grande cuvette' },
      { objet: 'miroir.miroir', evenement: 'came', avant: 5, suit: 'rouge.bille', nom: 'Le miroir' },
      { objet: 'trappe.volet', evenement: 'libere', ferme: 1, avant: 10, suit: 'glacon.glacon', plan: 'moyen', nom: 'Le glaçon' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { y1: .6 }, avant: 4, suit: 'rouge.bille', nom: 'La trappe' }
    ] } };

  /* ───────── 3. la bibliothèque ───────── */
  piece('sn-colimacon', 'Le colimaçon de l’échelle', 'la rouge tourne et descend', 'l’entrée, en haut ; l’axe est derrière', [R('tours', 'tours', 2, 1, 5, 1), R('rayon', 'rayon', .8, .6, 1.2, .05), R('pente', 'pente (°)', 14, 7, 14, 1)], function (r) { var n = 16, k = n * r.tours, ro = r.rayon, l = 2 * Math.PI * ro / n, dy = l * Math.tan(r.pente * RAD), t = [2 * ro + .7, dy * k + .5, 2 * ro + .7], c = [0, -dy * k / 2, -ro], P = [], i; for (i = 0; i < k; i++) { var a = (i + .5) * 360 / n, y = -(i + .5) * dy - c[1], sx = sin(a), cz = cos(a), g = l * 1.12; P.push([ro * sx, y - .03, ro * cz, g, .05, .6, -8, a, -r.pente]); P.push([(ro + .29) * sx, y + .1, (ro + .29) * cz, g * 1.38, .34, .04, 0, a, -r.pente]); P.push([(ro - .29) * sx, y + .02, (ro - .29) * cz, g * .66, .16, .04, 0, a, -r.pente]); } return { objets: [ob('toboggan', 'mp-spirale', c, { taille: t, parts: parts(t, P), mp: { tours: r.tours, rayon: ro, pente: r.pente } })], sortie: [0, -dy * k] }; }, { montage: 'libre' });
  var COUV = ['#b03a2a', '#2f5f4a', '#274a72', '#c08a2c', '#6a3f5a', '#7a4a2c', '#3f6f7a'];
  piece('sn-alphabet', 'Vingt-six livres', 'on pousse le A : tout l’alphabet s’abat jusqu’au Z', 'le A, posé', [R('n', 'livres', 26, 3, 26, 1)], function (r) { var L = [], x = 0, i, der, h, w; for (i = 0; i < r.n; i++) { der = i === r.n - 1; h = der ? .82 : .56 + .05 * ((i * 7) % 4) / 3; w = der ? .16 : .1; if (der) x += .05; L.push(ob(String.fromCharCode(97 + i), 'mp4-livre', [x, h / 2, 0], { taille: [w, h, der ? .42 : .34], couleur: der ? '#4a2a5c' : COUV[i % 7], libre: 1, masse: der ? 2.4 : .9, mp: { rang: i } })); x += .25; } return { objets: L }; });
  /* poussoir : sa ficelle tirée, il avance de 20 cm et renverse ce qui est devant */
  N['sn-poussoir'] = T('petit doigt de laiton', 'metal', 'compose', [.5, .12, .12], { masse: .6 });
  piece('sn-poussoir', 'Petit doigt', 'ficelle tirée : il pousse à droite', 'son bout', [], function () { return { objets: [ob('doigt', 'sn-poussoir', [-.25, 0, 0], { couleur: '#c79a3c', parts: parts([.5, .12, .12], [[0, 0, 0, .5, .05, .05], [.21, 0, 0, .08, .12, .12]]), mp: { tenu: 1, trajet: { cles: [[0, -.25, 0], [.3, -.03, 0], [.8, -.25, 0]] }, detentes: TIRE([['trajet']]) } })], attaches: { talon: { o: 'doigt', en: [-.48, 0, 0] } } }; });
  /* une plaque qui s'enfonce d'un coup et tire vers le bas */
  N['sn-plaque'] = T('plaque', 'metal', 'compose', [.8, .3, .5], { masse: 1, rebond: 0 });
  piece('sn-plaque', 'Plaque', 'écrasée, elle s’enfonce de 35 cm et tire', 'son dessus', [], function (r) { return { objets: [ob('plaque', 'sn-plaque', [0, -.15, 0], { couleur: '#b03a2a', parts: parts([.8, .3, .5], [[0, .12, 0, .8, .06, .5], [0, -.05, 0, .1, .3, .1]]), mp: { tenu: 1, trajet: { cles: [[0, 0, -.15], [.25, 0, -.5]] }, detentes: [{ quand: 'touche', type: r.par, zone: [0, .32, 0, .8, .34, .5], fait: [['trajet']] }] } })], attaches: { bord: { o: 'plaque', en: [.38, 0, 0] } } }; });
  S.salles.bibliotheque = { id: 'bibliotheque', nom: 'La bibliothèque', sas: { genre: 'trou', duree: .8 }, machine: {
    id: 'sonnette-bibliotheque', nom: 'La bibliothèque', piece: 'bibliotheque', decor: 'bibliotheque', montage: 'libre', tache: 'Renverser l’alphabet, dans l’ordre.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: -4.7, y: 4.96, vx: 1 }, { id: 'arrivee', piece: 'sn-rail', x: -5, y: 5.01, longueur: .8, pente: 6 },
      { id: 'colimacon', piece: 'sn-colimacon', x: -4.2, y: 4.9 },
      { id: 'palier', piece: 'sn-rail', x: -4.1, y: 2.3, longueur: 1.75, pente: 4 }, { id: 'langue', piece: 'sn-langue', x: -2.9, y: 2.2 }, { id: 'grille', piece: 'sn-grille', x: -2.42, y: 2.18 },
      { id: 'rayon', piece: 'etagere', x: 1.6, y: 3.5, longueur: 6.9 }, { id: 'doigt', piece: 'sn-poussoir', x: -1.95, y: 3.98 }, { id: 'alphabet', piece: 'sn-alphabet', x: -1.8, y: 3.5 },
      { id: 'plaque', piece: 'sn-plaque', x: 5.35, y: 3.5, par: 'mp4-livre' },
      { id: 'couloir', piece: 'sn-rail', x: -2.38, y: 2.14, longueur: 8, pente: 8 }
    ],
    ficelles: [{ id: 'pousse', de: 'langue.queue', vers: 'doigt.talon', par: [[-2.2, 4.8, -.4], [-1.6, 3.98, -.4]], mou: .06 }, { id: 'leve', de: 'plaque.bord', vers: 'grille.haut', par: [[5.75, 5.7, 0], [-2.42, 5.7, 0]], mou: .05 }],
    depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'rouge.bille', evenement: 'arrive', zone: { y1: 2.7 }, avant: 14, suit: 'rouge.bille', nom: 'Le colimaçon' },
      { objet: 'alphabet.a', evenement: 'bouge', avant: 5, suit: 'rouge.bille', nom: 'Le A' },
      { objet: 'plaque.plaque', evenement: 'came', avant: 8, suit: 'alphabet.m', plan: 'large', nom: 'Jusqu’au Z' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: -1.6 }, avant: 4, suit: 'rouge.bille', nom: 'La grille' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: 5.2 }, avant: 9, suit: 'rouge.bille', nom: 'La sortie des lecteurs' }
    ] } };

  /* ───────── 4. la salle de bains ───────── */
  N['sn-baignoire'] = T('baignoire pleine', 'ceramique', 'compose', [3.6, 1.35, 1.5], { fixe: true, frottement: .2, rebond: .05 });
  N['sn-eau'] = T('eau du bain', 'plastique', 'boite', [3.4, .06, 1.34], { masse: 1 });
  N['sn-tuyau'] = T('tuyau', 'metal', 'compose', [.8, 1, .8], { fixe: true, frottement: .1, rebond: 0 });
  /* la bille est en liège : elle flotte. La vague soulève le bouchon ; l'eau s'en va, la bille tourne autour du trou, de plus en plus serré, et passe */
  piece('sn-bain', 'La baignoire et son tourbillon', 'la rouge plonge ; la vague soulève le bouchon ; l’eau et la bille s’en vont en tournant', 'le dessous, au milieu ; la bonde est à gauche', [R('duree', 'se vide en (s)', 6, 2, 12, .5), R('trou', 'bonde (x)', -.85, -1, 1, .05)], function (r) { var L = 3.6, W = 1.5, H = 1.35, t = [L, H, W], h = .32, X = r.trou, P = [], f0 = .2 - H / 2; [[-L / 2, X - h], [X + h, L / 2]].forEach(function (q) { P.push([(q[0] + q[1]) / 2, f0, 0, q[1] - q[0], .08, W]); }); [1, -1].forEach(function (z) { P.push([X, f0, z * (h + W / 2) / 2, 2 * h, .08, W / 2 - h]); P.push([0, .05, z * (W / 2 - .03), L, H - .2, .07]); P.push([z * (L / 2 - .03), .05, 0, .07, H - .2, W]); });
    var tt = [.8, 1.1, .8], Q = []; [1, -1].forEach(function (z) { Q.push([z * .35, 0, 0, .05, 1.1, .75]); Q.push([0, 0, z * .35, .75, 1.1, .05]); });
    return { objets: [ob('cuve', 'sn-baignoire', [0, H / 2, 0], { couleur: '#f2ead8', parts: parts(t, P) }), ob('tuyau', 'sn-tuyau', [X, -.42, 0], { taille: tt, couleur: '#b06a3c', parts: parts(tt, Q) }),
      ob('eau', 'sn-eau', [0, 1.1, 0], { fantome: true, couleur: '#7fb6c4', mp: { tenu: 1, niveau: 1, snbain: { x: X, L: L, W: W, duree: r.duree, etat: 0, t: 0, a: 0 } } }), ob('bouchon', 'mp-bouchon', [X, .3, 0], { fantome: true, mp: { tenu: 1, trajet: { cles: [[0, X, .3], [.5, X, 1.35], [1.2, X + .1, 1.7]] } } }), ob('canard', 'mp-canard', [1.1, 1.33, -.18], { fantome: true, mp: { tenu: 1 } })], attaches: { chaine: { o: 'bouchon', en: [X, .4, 0] } } }; }, { montage: 'libre' });
  MP.mecanisme('snbain', function (m, o, dt, s) { if (!m.e.mp.lance) return; var i, a = null, b, w0 = m._place(o, [0, 0, 0]), p = o.mp.piece; s.t += dt; for (i = 0; i < m.objets.length; i++) if (m.objets[i].type === 'mp-rouge' && !m.objets[i].mp.tenu) a = m.objets[i];
    var surf = .28 + .85 * o.mp.niveau, x = a ? a.x - w0[0] : 9, y = a ? a.y - w0[1] : 9, z = a ? a.z - w0[2] : 9, dedans = a && Math.abs(x) < s.L / 2 && Math.abs(z) < s.W / 2 && y > .2 && y < surf + .22;
    if (s.etat === 0 && dedans) { s.etat = 1; s.t = 0; o.mp.occupe = 1; m._ev('eclabousse', a.x, w0[1] + surf, a.z, 1, { id: o.id, piece: p }); for (i = 0; i < 26; i++) m._goutte(0, a.x + m._ha(-.3, .3), w0[1] + surf + .1, a.z + m._ha(-.3, .3), m._ha(-1.2, 1.2), m._ha(1.5, 3.6), m._ha(-.8, .8)); }
    if (s.etat === 1 && s.t > 1.5) { s.etat = 2; s.t = 0; m._faire(m.parId.get(p + '.bouchon'), [['trajet']]); m._ev('declenche', o.x, o.y, o.z, .8, { id: o.id, piece: p, quand: 'vague', marche: true }); }
    if (s.etat === 2) { o.mp.niveau = Math.max(0, 1 - s.t / s.duree); if (o.mp.niveau <= 0) { s.etat = 3; o.mp.vide = 1; o.mp.occupe = 0; m._ev('cran', o.x, o.y, o.z, .7, { id: o.id, piece: p }); } }
    var houle = s.etat ? .05 * Math.sin(m.e.t * 6) * Math.exp(-Math.min(5, m.e.t - 1) * .1) : .008 * Math.sin(m.e.t * 2); if (s.etat < 3) { MP.mener(m, o, [0, surf + houle * .5, 0], houle * 12); var c = m.parId.get(p + '.canard'); if (c) { s.a += dt * (s.etat === 2 ? 1 + 3 * (1 - o.mp.niveau) : .1); MP.mener(m, c, [1.1 - .5 * (1 - o.mp.niveau) * Math.sin(s.a), Math.max(.28, surf) + .2 + houle, -.3 + .12 * Math.cos(s.a)], houle * 60, s.a * 40); } } else if (o.mp.kin) { MP.figer(m, o); c = m.parId.get(p + '.canard'); if (c) MP.figer(m, c); }
    if (!dedans) return; b = m.corps.get(a.num); var r = a.hx, sub = borne((surf - (y - r)) / (2 * r), 0, 1), u = s.etat === 2 ? 1 - o.mp.niveau : s.etat === 3 ? 1 : 0; if (s.etat === 3) sub = 0; var k = Math.min(1, dt * 3.2 * (sub > 0 ? 1 : 0)), vx = a.vx, vy = a.vy, vz = a.vz; vy += 9.81 * 1.75 * sub * dt; vy -= vy * Math.min(1, dt * 4.5 * sub); vx -= vx * k * .6; vz -= vz * k * .6;
    if (s.etat >= 2) { if (s.r0 === undefined) { s.r0 = Math.min(1.6, Math.hypot(x - s.x, z)); s.f = Math.atan2(z, x - s.x); } s.f += dt * (1.6 + 7 * u); var ro = u < .15 ? s.r0 + (.46 - s.r0) * doux(u / .15) : .46 * Math.pow(1 - borne((u - .15) / .8, 0, 1), .7), X = s.x + ro * Math.cos(s.f), Z = ro * Math.sin(s.f), q = s.etat === 3 ? .5 : .22; vx += ((X - x) * 7 - vx) * q; vz += ((Z - z) * 7 - vz) * q; }
    b.setLinvel(V(vx, vy, vz), true); });
  S.salles.bain = { id: 'bain', nom: 'La salle de bains', sas: { genre: 'tuyau', duree: 1.6 }, machine: {
    id: 'sonnette-bain', nom: 'La salle de bains', piece: 'bain', decor: 'bain', montage: 'libre', tache: 'Vider un bain que personne ne prend.',
    pieces: [
      { id: 'rouge', piece: 'sn-rouge', x: 4.9, y: 4.75, ry: 180, vx: .8 }, { id: 'glissoire', piece: 'sn-rail', x: 5.3, y: 4.8, ry: 180, longueur: 2.6, pente: 13, butee: 1 },
      { id: 'bain', piece: 'sn-bain', x: .8, y: 1.5 }
    ],
    ficelles: [{ id: 'chainette', de: 'bain.chaine', vers: [.6, 4.4, -.5], par: [], mou: 1.4 }],
    depart: { objet: 'rouge.bille', geste: 'lacher' },
    etapes: [
      { objet: 'bain.eau', evenement: 'eclabousse', avant: 6, suit: 'rouge.bille', nom: 'Plouf' },
      { objet: 'bain.eau', evenement: 'declenche', avant: 4, suit: 'rouge.bille', nom: 'La vague' },
      { objet: 'bain.eau', evenement: 'etat', champ: 'vide', min: 1, ferme: 1, avant: 9, suit: 'rouge.bille', plan: 'moyen', nom: 'Le tourbillon' },
      { objet: 'rouge.bille', evenement: 'arrive', zone: { x0: -.6, x1: .5, y1: 1.1 }, avant: 5, suit: 'rouge.bille', nom: 'On la perd' }
    ] } };
})();
