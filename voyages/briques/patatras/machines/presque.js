/* La Maison Patatras · 3. Presque (salon, sans fin, contre le mur). Une souris court après un fromage, la roue monte les billes, les billes éloignent le fromage.
   Écarts au papier : l'ascenseur, l'aiguillage, la tirelire, le plateau et le fromage sont des pièces d'ici (« pq-… »), à mouvement imposé : rien ne se coince au bout d'une heure.
   La tirelire a une porte qui devient le début de la goulotte (au lieu d'un fond) ; la butée du sabotage, c'est la hauteur d'accroche du fromage ; le « poum » est une planche dressée. */
(function () {
  'use strict';
  var MP = globalThis.MP, FC = globalThis.FC, O = FC._O, borne = O.borne, N = FC.types, INF = Infinity, RAD = O.RAD;
  function RA() { return globalThis.RAPIER; }
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  function T(nom, matiere, taille, plus) { var t = { nom: nom, matiere: matiere, forme: 'boite', taille: taille, solidite: INF, ignifuge: true }; if (matiere === 'metal') t.aimante = 0; for (var k in plus || {}) t[k] = plus[k]; return t; }
  function parts(t, L) { return L.map(function (p) { var r = { f: p[6] || 'boite', x: p[0] / t[0], y: p[1] / t[1], z: p[2] / t[2], t: [p[3] / t[0], p[4] / t[1], p[5] / t[2]] }; if (p[7]) r.rz = p[7]; return r; }); }
  function ob(id, type, c, plus) { var o = { id: id, type: type, c: c }; for (var k in plus || {}) o[k] = plus[k]; return o; }
  function compose(id, type, c, t, L, plus) { var o = ob(id, type, c, plus); o.forme = 'compose'; o.taille = t; o.parts = parts(t, L); return o; }
  function R(id, nom, val, min, max, pas) { return { id: id, nom: nom, val: val, min: min, max: max, pas: pas }; }
  function piece(id, nom, sens, repere, reglages, fabrique) { MP.pieces[id] = { id: id, nom: nom, famille: 'sur-mesure', cachee: true, sens: sens, repere: repere, reglages: reglages, fabrique: fabrique, montage: 'mur' }; }
  var MOBILE = { ouvre: [0, 0, 0] }, DECOR = { ouvre: [0, 0, 0], fantome: true };
  function mobile(plus, mp) { var o = {}, k; for (k in MOBILE) o[k] = MOBILE[k]; for (k in plus || {}) o[k] = plus[k]; o.mp = mp || {}; o.mp.decor = 1; return o; }
  function decor(plus, mp) { var o = mobile(plus, mp); o.fantome = true; return o; }
  /* poser un corps à mouvement imposé */
  function place(m, o, x, y, z, a) { var b = m.corps.get(o.num); if (!b) return; if (b.bodyType() !== RA().RigidBodyType.KinematicPositionBased) b.setBodyType(RA().RigidBodyType.KinematicPositionBased, true); b.setNextKinematicTranslation(V(x, y, z)); if (a !== undefined) b.setNextKinematicRotation(O.quat(0, 0, a)); }
  function partie(m, o, nom) { return m.parId.get(o.mp.piece + '.' + nom); }
  function billes(m, x0, x1, y0, y1) { var L = [], i, a; for (i = 0; i < m.objets.length; i++) { a = m.objets[i]; if (a.type === 'mp-bille' && !a.mort && !a.mp.tenu && !a.mp.cine && a.x >= x0 && a.x <= x1 && a.y >= y0 && a.y <= y1) L.push(a); } return L; }
  function actif(m) { var e = m.e.mp; return e.lance && !e.stop; }
  function arreter(m, o, quoi) { var e = m.e.mp; if (e.stop) return; e.stop = quoi; m._ev('declenche', o.x, o.y, o.z, 1, { id: o.id, piece: o.mp.piece, quoi: quoi }); }

  N['mp-pq-roue'] = T('roue de la souris', 'metal', [1.5, 1.5, .1]);
  N['mp-pq-pied'] = T('pied de roue', 'bois', [1, .9, .1]);
  N['mp-pq-godet'] = T('godet', 'metal', [.4, .3, .1]);
  N['mp-pq-courroie'] = T('courroie', 'tissu', [.08, 6, .05]);
  N['mp-pq-volet'] = T('aiguillage', 'metal', [.56, .06, .4]);
  N['mp-pq-guide'] = T('guide', 'bois', [.06, .6, .4], { fixe: true, frottement: .05, rebond: .02 });
  N['mp-pq-lame'] = T('lame qui chante', 'bois', [.4, .06, .4], { fixe: true, frottement: .4, rebond: .05 });
  N['mp-pq-tambour'] = T('tambour', 'tissu', [.1, .55, .4], { fixe: true, rebond: .05 });
  N['mp-pq-porte'] = T('porte de tirelire', 'metal', [.07, .8, .4]);
  N['mp-pq-cloison'] = T('cloison', 'metal', [.07, .42, .4]);
  N['mp-pq-tirelire'] = T('tirelire', 'bois', [1.1, 1, .4], { fixe: true, frottement: .25, rebond: 0 });
  N['mp-pq-pan'] = T('plateau du fromage', 'metal', [1.3, .2, .44], { frottement: .5, rebond: 0 });
  N['mp-pq-anse'] = T('anse', 'metal', [1.3, 1, .08]);
  N['mp-pq-fromage'] = T('fromage', 'cire', [.44, .28, .3]);
  N['mp-pq-poulie'] = T('poulie', 'metal', [.36, .36, .12]);
  N['mp-pq-plaque'] = T('compteur « Fromages donnés : 0 »', 'metal', [.9, .36, .05]);

  /* ───────── la roue et sa souris ───────── */
  piece('pq-roue', 'Roue à souris', 'la souris court : la roue tourne', 'le moyeu', [], function () {
    var t = [1.5, 1.5, .1], P = [], i, r = .7; for (i = 0; i < 16; i++) { var a = i * 22.5; P.push([r * Math.cos(a * RAD), r * Math.sin(a * RAD), 0, .06, .29, .1, 0, a]); } for (i = 0; i < 4; i++) P.push([0, 0, -.03, 1.4, .035, .04, 0, i * 45]);
    return { objets: [compose('roue', 'mp-pq-roue', [0, 0, -.06], t, P, decor({ couleur: '#c99a3b' }, { pqroue: { a: 0 } })), compose('pied', 'mp-pq-pied', [0, -.6, -.2], [1, .9, .1], [[-.22, 0, 0, .08, .95, .1, 0, -26], [.22, 0, 0, .08, .95, .1, 0, 26], [0, -.4, 0, 1, .09, .1]], { fixe: true, fantome: true, mp: { decor: 1 } })], attaches: {} }; });
  MP.mecanisme('pqroue', function (m, o, dt, s) { var e = m.e.mp; if (actif(m) && !(e.pause > 0)) { s.v = Math.min(2.2, (s.v || 0) + dt * 3); } else s.v = Math.max(0, (s.v || 0) - dt * 2.5); if (s.v) { s.a = (s.a - s.v * dt / RAD) % 360; place(m, o, o.x, o.y, o.z, s.a); } });

  /* ───────── l'ascenseur à godets : il ne prend qu'une bille à la fois, et la pose sur le rail du haut ───────── */
  var PAS = 1.1, PROF = .45;
  function chemin(s, H) { var h = H + .7, L = 2 * h + 2 * PROF; s = ((s % L) + L) % L; if (s < h) return [0, -.35 + s, 0]; s -= h; if (s < PROF) return [0, H + .35, -s]; s -= PROF; if (s < h) return [0, H + .35 - s, -PROF]; s -= h; return [0, -.35, -PROF + s]; }
  piece('pq-elevateur', 'Ascenseur à godets', 'il prend une bille en bas et la pose à droite, en haut', 'le centre de la bille en bas, moins 15 cm', [R('hauteur', 'hauteur', 5.25, 1, 6, .05), R('vitesse', 'vitesse', .65, .2, 1.4, .05)], function (r) {
    var H = r.hauteur, L = 2 * (H + .7) + 2 * PROF, n = Math.max(2, Math.round(L / PAS)), K = [], i;
    K.push(ob('courroie', 'mp-pq-courroie', [-.12, H / 2, -.1], decor({ taille: [.07, H + .6, .05], couleur: '#5a3a26' }, { pqelev: { H: H, v: r.vitesse, s: 0, n: n, pris: [] } })));
    K.push(compose('montants', 'mp-pq-pied', [0, H / 2, -.3], [.62, H + .7, .08], [[-.28, 0, 0, .07, H + .7, .07], [.28, 0, 0, .07, H + .7, .07], [0, H / 2 + .35, 0, .62, .08, .08], [0, -H / 2 - .3, 0, .62, .08, .08]], { fixe: true, fantome: true, couleur: '#2f7a52', mp: { decor: 1 } }));
    for (i = 0; i < n; i++) K.push(compose('godet' + (i + 1), 'mp-pq-godet', chemin(i * L / n + .35, H), [.4, .3, .4], [[0, -.04, 0, .42, .07, .36], [-.21, .08, 0, .06, .26, .36], [.21, .02, 0, .06, .14, .36], [0, -.06, .19, .46, .13, .03]], decor({ couleur: '#b8863b' })));
    K.push(ob('haut', 'mp-pq-poulie', [-.12, H + .35, -.12], { fixe: true, fantome: true, mp: { decor: 1 } }), ob('bas', 'mp-pq-poulie', [-.12, -.1, -.12], { fixe: true, fantome: true, mp: { decor: 1 } }));
    return { objets: K, attaches: {} }; });
  MP.mecanisme('pqelev', function (m, o, dt, s) {
    var e = m.e.mp, g = o.mp.org, H = s.H, L = 2 * (H + .7) + 2 * PROF, i, k, a, p, b, v;
    if (!e.lance) return;
    var roue = actif(m) && !(e.pause > 0); if (e.pause > 0) e.pause -= dt;
    if (s.v > .95 && !e.stop) { s.court = (s.court || 0) + dt; if (s.court > 19) arreter(m, o, 'courroie coupée'); } // deux fois trop vite : la souris coupe la courroie
    var avant = s.s; if (roue) s.s += s.v * dt;
    for (i = 0; i < s.n; i++) { var u = i * L / s.n + s.s; p = chemin(u, H); var gd = partie(m, o, 'godet' + (i + 1)); if (gd && roue) place(m, gd, g[0] + p[0], g[1] + p[1], g[2] + p[2], 0);
      var c = s.pris[i]; if (c) { a = m.parId.get(c.id); if (!a) { s.pris[i] = null; continue; } b = m.corps.get(a.num);
        if (!c.verse) { var yc = g[1] + p[1] + .15; if (p[2] === 0 && p[1] < H) { if (roue) { c.x += borne(g[0] - c.x, -dt * .8, dt * .8); c.y += borne(yc - c.y, -dt * 1.6, dt * 1.6); place(m, a, c.x, c.y, 0); } continue; } c.verse = 1e-6; }
        c.verse += dt; v = Math.min(1, c.verse / .4); place(m, a, c.x + (g[0] + .32 - c.x) * v, c.y + .09 * Math.sin(v * Math.PI), 0);
        if (v >= 1) { b.setBodyType(RA().RigidBodyType.Dynamic, true); a.mp.cine = 0; a.mp.repos = 0; b.setLinvel(V(.85, 0, 0), true); b.setAngvel(V(0, 0, -4), true); s.pris[i] = null; m._ev('libere', g[0] + .32, c.y, 0, .5, { id: o.id, piece: o.mp.piece, bille: a.id }); } continue; }
      // un godet vide qui passe en bas, à la montée : il prend la bille qui attend
      var w = ((u % L) + L) % L; if (!roue || w < .28 || w > .5) continue;
      if (!billes(m, g[0] - .2, g[0] + .2, g[1] - .06, g[1] + .34).length) continue; var B = billes(m, g[0] - .24, g[0] + .3, g[1] - .06, g[1] + .95); a = B[0]; for (k = 1; k < B.length; k++) if (B[k].y > a.y + .08 || B[k].y > a.y - .08 && B[k].x < a.x) a = B[k]; // la plus haute d'abord : aucune bille ne monte à califourchon sur une autre
      a.mp.cine = 1; s.pris[i] = { id: a.id, x: a.x, y: a.y, verse: 0 }; place(m, a, a.x, a.y, 0); a.dort = false; m._ev('declenche', a.x, a.y, 0, .5, { id: o.id, piece: o.mp.piece, bille: a.id }); } });

  /* ───────── l'aiguillage : la bille passe, le volet bascule de l'autre côté ───────── */
  piece('pq-aiguillage', 'Aiguillage à bascule', 'une bille à gauche, la suivante à droite', 'le pivot', [], function () {
    return { objets: [ob('volet', 'mp-pq-volet', [0, 0, 0], mobile({ couleur: '#c99a3b' }, { pqaig: { cote: -1, a: 30 } })), ob('axe', 'mp-pq-poulie', [0, 0, .24], { fixe: true, fantome: true, taille: [.14, .14, .08], mp: { decor: 1 } }),
      ob('droit', 'mp-pq-guide', [.24, .66, 0], { taille: [.06, .6, .4] })], attaches: {} }; });
  MP.mecanisme('pqaig', function (m, o, dt, s) { var but = -s.cote * 30; if (!s.pose) { s.a = but; s.pose = 1; place(m, o, o.x, o.y, o.z, s.a); return; }
    if (s.a !== but) { s.a += borne(but - s.a, -dt * 170, dt * 170); place(m, o, o.x, o.y, o.z, s.a); }
    if (s.attend > 0) { s.attend -= dt; return; }
    var B = billes(m, o.x - .85, o.x + .85, o.y - .62, o.y - .22); for (var i = 0; i < B.length; i++) { var a = B[i]; if (a.id === s.vue || (a.x - o.x) * s.cote < .12) continue; s.vue = a.id; s.cote = -s.cote; s.attend = .25; m._ev('declenche', o.x, o.y, o.z, .7, { id: o.id, piece: o.mp.piece }); return; } });

  /* ───────── les lames qui chantent ───────── */
  piece('pq-lames', 'Lames qui chantent', 'la bille descend de marche en marche, une note par marche', 'la première lame', [R('n', 'lames', 5, 2, 8, 1), R('sens', 'vers la droite (1) ou la gauche (-1)', 1, -1, 1, 2)], function (r) {
    var L = [], i, s = r.sens < 0 ? -1 : 1, cs = ['#a4502a', '#c4803f', '#d8a85a', '#8a5a2c', '#b4632c'];
    for (i = 0; i < r.n; i++) L.push(ob('lame' + (i + 1), 'mp-pq-lame', [s * .4 * i, -.12 * i - .03, 0], { rz: -s * 9, couleur: cs[i % 5], mp: { pqlame: { note: (r.note || 0) + i } } }));
    return { objets: L, attaches: {} }; });
  MP.mecanisme('pqlame', function (m, o, dt, s) { if (m.e.n % 3 || !m.e.mp.lance) return; var B = billes(m, o.x - .22, o.x + .22, o.y + .06, o.y + .27); if (!B.length || B[0].id === s.vue) return; s.vue = B[0].id; m._ev('sonne', o.x, o.y, 0, .5, { id: o.id, piece: o.mp.piece, note: s.note }); });
  piece('pq-tambour', 'Tambour', 'poum : la bille repart dans l’autre sens', 'le milieu de la peau', [], function () { return { objets: [ob('peau', 'mp-pq-tambour', [0, 0, 0], { couleur: '#c8402c', mp: { pqtamb: {} } })], attaches: {} }; });
  MP.mecanisme('pqtamb', function (m, o, dt, s) { if (m.e.n % 2 || !m.e.mp.lance) return; var B = billes(m, o.x - .28, o.x, o.y - .3, o.y + .3); if (!B.length || B[0].id === s.vue) return; s.vue = B[0].id; m._ev('sonne', o.x, o.y, 0, .8, { id: o.id, piece: o.mp.piece, note: -4 }); });

  /* ───────── la tirelire à huit ───────── */
  piece('pq-tirelire', 'Tirelire à huit', 'à la huitième bille, la porte tombe : tout déferle à droite', 'le bas de la porte (à droite du fond)', [R('seuil', 'verse à (billes)', 8, 2, 8, 1)], function (r) {
    var t = [1.1, 1, .4], c = [-.52, .5, 0], W = 1.04, penche = -10, dy = W * Math.sin(10 * RAD);
    return { objets: [compose('caisse', 'mp-pq-tirelire', c, t, [[0, -.5 + dy / 2 - .035, 0, W + .02, .07, .4, 0, penche], [-.54, -.5 + (dy + .84) / 2, 0, .05, .84, .4]], {}), ob('porte', 'mp-pq-porte', [.035, .4, 0], mobile({ couleur: '#2f7a52' }, { pqtire: { seuil: r.seuil, a: 0, etat: 0 } }))], attaches: {} }; });
  MP.mecanisme('pqtire', function (m, o, dt, s) {
    var g = o.mp.org, H = .4, e = m.e.mp; if (!e.lance) return;
    var B = billes(m, g[0] - 1.06, g[0] - .02, g[1] - .02, g[1] + 1.25);
    if (s.etat === 0) { if (B.length >= s.seuil && !(e.pause > 0)) { s.t = (s.t || 0) + dt; if (s.t > .5) { s.etat = 1; s.t = 0; s.fois = (s.fois || 0) + 1; m._ev('declenche', g[0], g[1], 0, 1, { id: o.id, piece: o.mp.piece }); } } else if (B.length >= s.seuil - 1) { s.lent = (s.lent || 0) + dt; if (s.lent > 45) { s.etat = 1; s.t = 0; s.lent = 0; } } else s.t = s.lent = 0; }
    else if (s.etat === 1) { s.a = Math.max(-104, s.a - dt * 320); s.t += dt; if (s.t > 1 && (!B.length || s.t > 6)) { var G = billes(m, g[0] - .2, g[0] + .9, g[1] - .5, g[1] + .9); if (!G.length || s.t > 9) { s.etat = 2; } } }
    else { s.a = Math.min(0, s.a + dt * 130); if (s.a === 0) { s.etat = 0; s.t = 0; if (s.fois % 5 === 0) e.pause = s.fois % 20 === 0 ? 8 : 3; } } // la souris boit, regarde le compteur ; une fois sur vingt, elle prend le fromage et en remet un neuf
    if (s.a !== s.av) { s.av = s.a; var u = s.a * RAD; place(m, o, g[0] + .035 * Math.cos(u) - H * Math.sin(u), g[1] + .035 * Math.sin(u) + H * Math.cos(u), 0, s.a); } });
  /* la cloison : elle descend sur le rail pendant que la tirelire verse */
  piece('pq-cloison', 'Cloison', 'les suivantes attendent dehors pendant qu’elle verse', 'le dessus du rail', [], function () { return { objets: [ob('barre', 'mp-pq-cloison', [0, .86, 0], mobile({ couleur: '#2f7a52' }, { pqclo: { y: .86 } }))], attaches: {} }; });
  MP.mecanisme('pqclo', function (m, o, dt, s) { var t = m.parId.get('tirelire.porte'), bas = t && t.mp.pqtire.etat > 0, g = o.mp.org, but = bas ? .23 : .86; if (bas && s.y > .5 && billes(m, g[0] - .2, g[0] + .2, g[1] - .1, g[1] + .5).length) return; if (s.y !== but) { s.y += borne(but - s.y, -dt * 2.5, dt * 1.2); place(m, o, g[0], g[1] + s.y, 0, 0); } });

  /* ───────── le plateau, la ficelle, le fromage ───────── */
  piece('pq-plateau', 'Plateau du fromage', 'plein, il descend (le fromage monte), penche, se vide et remonte', 'le dessus du plateau, au milieu', [R('course', 'descente', .85, .3, .9, .05)], function (r) {
    return { objets: [compose('pan', 'mp-pq-pan', [0, 0, 0], [1.3, .2, .44], [[0, -.04, 0, 1.3, .07, .44], [-.63, .05, 0, .04, .13, .44]], mobile({ couleur: '#b8863b' }, { pqpan: { c: r.course, etat: 0, d: 0, a: 0 } })),
      compose('anse', 'mp-pq-anse', [0, .5, -.24], [1.3, 1, .08], [[-.31, 0, 0, .035, 1.18, .04, 0, -32], [.31, 0, 0, .035, 1.18, .04, 0, 32]], decor({ couleur: '#b8863b' }))], attaches: { anse: { o: 'anse', en: [0, 1, -.24] } } }; });
  MP.mecanisme('pqpan', function (m, o, dt, s) {
    var g = o.mp.org, e = m.e.mp; if (!e.lance) return;
    var fr = m.parId.get('fromage.fromage'), tient = !!m.parId.get('poulie.roue') && !!m.liens.find(function (l) { return l.id === 'fil' && !l.coupe; }) && !!fr;
    var B = billes(m, g[0] - .66, g[0] + .66, g[1] - s.d - .1, g[1] - s.d + .75);
    if (s.etat === 0) { if (tient && B.length) { s.t = (s.t || 0) + dt; if (s.t > (B.length >= 5 ? .5 : 3.5)) { s.etat = 1; s.t = 0; m._ev('declenche', o.x, o.y, 0, 1, { id: o.id, piece: o.mp.piece }); } } else s.t = 0; }
    else if (s.etat === 1) { s.t += dt; var u = Math.min(1, s.t / 1.7); s.d = s.c * u * u * (3 - 2 * u); if (u >= 1) { s.etat = 2; s.t = 0; } }
    else if (s.etat === 2) { s.t += dt; if (s.t > .3) s.a = Math.max(-21, s.a - dt * 60); if (!e.stop && s.t > 1.8 && (!B.length || s.t > 6)) { s.etat = 3; s.t = 0; } }
    else { if (s.a < 0) s.a = Math.min(0, s.a + dt * 45); else { s.t += dt; var w = Math.min(1, s.t / 1.4); s.d = s.c * (1 - w * w * (3 - 2 * w)); if (w >= 1) { s.etat = 0; s.t = 0; s.d = 0; m._ev('rearme', o.x, o.y, 0, .5, { id: o.id, piece: o.mp.piece }); } } }
    var x = g[0], y = g[1] - s.d, au = s.a * RAD, pv = [x + .65, y - .075]; // il penche autour de son bord droit : le gauche se lève
    var cx = pv[0] + (-.65) * Math.cos(au) - .075 * Math.sin(au), cy = pv[1] + (-.65) * Math.sin(au) + .075 * Math.cos(au);
    if (s.d !== s.dv || s.a !== s.av) { s.dv = s.d; s.av = s.a; place(m, o, cx, cy, 0, s.a); var an = partie(m, o, 'anse'); if (an) place(m, an, x, y + .5, -.24, 0); } });
  piece('pq-fromage', 'Fromage au bout de sa ficelle', 'il monte quand le plateau descend', 'son milieu, en bas de course', [], function () {
    return { objets: [compose('fromage', 'mp-pq-fromage', [0, 0, 0], [.44, .28, .3], [[0, -.04, 0, .44, .2, .3], [.06, .09, 0, .3, .08, .24]], decor({ couleur: '#f2c23a' }, { pqfro: {} }))], attaches: { dessus: { o: 'fromage', en: [0, .14, 0] } } }; });
  MP.mecanisme('pqfro', function (m, o, dt, s) { var p = m.parId.get('plateau.pan'), e = m.e.mp, g = o.mp.org; if (!p || !e.lance) return; var d = e.stop === 'mange' ? s.d : p.mp.pqpan.d; if (d === s.d) return; var monte = d > (s.d || 0); s.d = d; place(m, o, g[0], g[1] + d, 0, 0); var y = g[1] + d;
    if (y > 1.58) { arreter(m, o, 'mange'); return; } if (monte && !s.presque && y > 1.32) { s.presque = 1; m._ev('declenche', o.x, o.y, 0, .9, { id: o.id, piece: o.mp.piece }); } if (!monte && y < 1) s.presque = 0; });
  piece('pq-poulie', 'Poulie', 'la ficelle y passe', 'l’axe', [], function () { return { objets: [ob('roue', 'mp-pq-poulie', [0, 0, -.1], { fixe: true, fantome: true, couleur: '#c99a3b', mp: { decor: 1 } })], attaches: {} }; });
  piece('pq-compteur', 'Compteur', 'il affiche zéro', 'son milieu', [], function () { return { objets: [ob('plaque', 'mp-pq-plaque', [0, 0, -.2], { fixe: true, fantome: true, couleur: '#c99a3b', mp: { decor: 1 } })], attaches: {} }; });

  /* ───────── la souris ramasse ce qui se perd : la machine se répare seule d'une bille égarée ───────── */
  MP.mecanisme('pqgarde', function (m, o, dt, s) {
    if (m.e.n % 30 || !m.e.mp.lance) return; var i, a, b, t = m.parId.get('tirelire.porte');
    for (i = 0; i < m.objets.length; i++) { a = m.objets[i]; if (a.type !== 'mp-bille' || a.mp.tenu || a.mp.cine) continue; if (a.dort) m.corps.get(a.num).wakeUp(); var v = Math.abs(a.vx) + Math.abs(a.vy), sorti = Math.abs(a.x) > 6.1 || a.y < -.5 || a.y < .28 && v < .3 && (a.x < -3.5 || a.x > 5.9) || a.y > 6.6;
      var rail = a.y < 1.1 && a.x > -3.5, depot = a.x > .1 && a.x < 1.8 && a.y > 2.3 && a.y < 3.7;
      if (v < .05 && !rail && !depot && !(t && t.mp.pqtire.etat)) a.mp.repos = (a.mp.repos || 0) + .5; else a.mp.repos = 0;
      if (sorti || a.mp.repos > 25) { b = m.corps.get(a.num); b.setTranslation(V(5.35, 1.1, 0), true); b.setLinvel(V(-.3, 0, 0), true); a.mp.repos = 0; a.x = 5.35; a.y = 1.1; m._ev('libere', 5.35, 1.1, 0, .3, { id: a.id, piece: a.mp.piece, quoi: 'retrouvee' }); } } });
  piece('pq-garde', 'La souris ramasse', 'une bille perdue revient à droite', 'nulle part', [], function () { return { objets: [ob('garde', 'mp-pq-plaque', [0, 0, -.4], { fixe: true, fantome: true, taille: [.02, .02, .02], mp: { decor: 1, pqgarde: {} } })], attaches: {} }; });

  /* ───────── la machine ───────── */
  var pieces = [
    { id: 'roue', piece: 'pq-roue', x: -5.05, y: 1.18 },
    { id: 'compteur', piece: 'pq-compteur', x: -5.05, y: 2.55 },
    { id: 'elevateur', piece: 'pq-elevateur', x: -3.3, y: .22, hauteur: 5.25, vitesse: .65 },
    { id: 'retour', piece: 'gouttiere', x: 5.75, y: .72, ry: 180, longueur: 9.2, pente: 3.2 },
    { id: 'butee', piece: 'cale', x: -3.52, y: 0, l: .12, h: 1.7 },
    { id: 'bout', piece: 'cale', x: 5.8, y: .65, l: .08, h: .75 },
    { id: 'plafond', piece: 'gouttiere', x: -3.08, y: 5.45, longueur: 2.6, pente: 6 },
    { id: 'aiguillage', piece: 'pq-aiguillage', x: -.22, y: 4.78 },
    { id: 'gauche', piece: 'pq-lames', x: -.72, y: 4.4, n: 5, sens: -1 },
    { id: 'droite', piece: 'pq-lames', x: .27, y: 4.4, n: 4, sens: 1, note: -4 },
    { id: 'joue', piece: 'cale', x: -2.96, y: 3.5, l: .08, h: .75 },
    { id: 'gauche2', piece: 'gouttiere', x: -2.93, y: 3.55, longueur: 3.5, pente: 4 },
    { id: 'tambour', piece: 'pq-tambour', x: 2.42, y: 3.85 },
    { id: 'droite2', piece: 'gouttiere', x: 2.42, y: 3.62, ry: 180, longueur: 1.05, pente: 10 },
    { id: 'cloison', piece: 'pq-cloison', x: .42, y: 3.09 },
    { id: 'tirelire', piece: 'pq-tirelire', x: 1.72, y: 2.34, seuil: 8 },
    { id: 'goulotte', piece: 'gouttiere', x: 2.5, y: 2.15, longueur: .85, pente: 15 },
    { id: 'plateau', piece: 'pq-plateau', x: 3.98, y: 1.85, course: .85 },
    { id: 'arret', piece: 'cale', x: 4.72, y: 1.6, l: .08, h: 1.1 },
    { id: 'fromage', piece: 'pq-fromage', x: -4.08, y: .62 },
    { id: 'poulie', piece: 'pq-poulie', x: 3.98, y: 5.86 },
    { id: 'poulie2', piece: 'pq-poulie', x: -4.08, y: 5.86 },
    { id: 'garde', piece: 'pq-garde', x: 0, y: 0 }
  ];
  /* seize billes : six déjà dans la tirelire, dix qui attendent l'ascenseur (à quatorze, la mélodie avait des trous) */
  var COUL = ['#d81f26', '#2450a8', '#e0a01c', '#2f8a4e', '#7a3f9a', '#e8791c', '#f2ead8'], i;
  function bille(id, x, y) { pieces.push({ id: id, piece: 'bille', x: x, y: y, couleur: COUL[pieces.length % 7] }); }
  for (i = 0; i < 10; i++) bille('b' + (i + 1), -3.3 + .302 * i, .222 + .302 * i * .0559);
  [[.87, 2.662], [1.18, 2.608], [1.49, 2.553], [1.02, 2.93], [1.33, 2.876], [1.6, 2.83]].forEach(function (p, k) { bille('c' + (k + 1), p[0], p[1] - .15); });
  var fil = { id: 'fil', de: 'fromage.dessus', vers: 'plateau.anse', par: [[-4.08, 5.86, -.05], [3.98, 5.86, -.05]], mou: .01 };

  MP.machines.push({
    id: 'presque', nom: 'Presque', piece: 'salon', montage: 'mur', decor: 'salon', tache: 'Donner un morceau de fromage à la souris.',
    mot: 'Mouvement perpétuel. Coût : un fromage. (Le même depuis le début.)', sansFin: true, toursEssai: 3, limite: 150,
    pieces: pieces, ficelles: [fil],
    depart: { objet: 'roue.roue', geste: 'marche' },
    etapes: [
      { objet: 'elevateur.courroie', evenement: 'declenche', avant: 9, fautif: 'elevateur.courroie', nom: 'La souris court, une bille monte' },
      { objet: 'elevateur.courroie', evenement: 'libere', avant: 14, suit: 'aiguillage.volet', nom: 'Tout en haut' },
      { objet: 'aiguillage.volet', evenement: 'declenche', avant: 8, nom: 'L’aiguillage' },
      { objet: 'gauche', evenement: 'sonne', avant: 8, fautif: 'aiguillage.volet', nom: 'La mélodie' },
      { objet: 'tirelire.porte', evenement: 'declenche', avant: 45, plan: 'moyen', nom: 'La huitième : tout déferle' },
      { objet: 'plateau.pan', evenement: 'declenche', avant: 9, nom: 'Le plateau descend' },
      { objet: 'fromage.fromage', evenement: 'declenche', avant: 6, plan: 'gros', nom: 'Presque' },
      { objet: 'plateau.pan', evenement: 'rearme', avant: 14, nom: 'Les billes s’en retournent' }
    ],
    but: [],
    reparer: { manquent: ['aiguillage', 'cloison', 'poulie'], reserve: { 'pq-aiguillage': 1, 'pq-cloison': 1, 'pq-poulie': 1, entonnoir: 1, gouttiere: 2 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'aiguillage', piece: 'pq-aiguillage', x: -.22, y: 4.78 }, { id: 'cloison', piece: 'pq-cloison', x: .42, y: 3.09 }, { id: 'poulie', piece: 'pq-poulie', x: 3.98, y: 5.86 }, { ficelle: fil }] },
      { nom: 'Un entonnoir : un seul côté chante', poses: [{ piece: 'entonnoir', x: -.52, y: 4.58, largeur: .8 }, { id: 'cloison', piece: 'pq-cloison', x: .42, y: 3.09 }, { id: 'poulie', piece: 'pq-poulie', x: 3.98, y: 5.86 }, { ficelle: fil }] },
      { nom: 'Deux rails courts : la mélodie ne répond plus', poses: [{ piece: 'gouttiere', x: .03, y: 4.82, ry: 180, longueur: .65, pente: 24 }, { piece: 'gouttiere', x: -.62, y: 4.52, ry: 180, longueur: .6, pente: 10 }, { id: 'cloison', piece: 'pq-cloison', x: .42, y: 3.09 }, { id: 'poulie', piece: 'pq-poulie', x: 3.98, y: 5.86 }, { ficelle: fil }] }
    ] },
    saboter: [
      { deplacer: 'fromage', vers: { y: .87 }, promesse: 'Allez, une fois.' },
      { deplacer: 'elevateur', vers: { vitesse: 1.3 }, promesse: 'Plus vite, donc mieux.' }
    ],
    bravo: 'Fromages donnés : 0.', ratees: ['La souris réclame une pause. Et un avocat.']
  });
})();
