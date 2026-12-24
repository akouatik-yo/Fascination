/* La Maison Patatras · 11. La Chaussette (cave, dans l'armoire). Douze chevaux-vapeur pour repasser une chaussette.
   Écarts au papier : la bûche est retenue puis roule dans la gueule du foyer (seule pièce laissée à la physique) ; tout le reste est à mouvement imposé, lu d'une pièce à la suivante :
   rien ne peut rater au millimètre, mais ôter ou changer une pièce arrête bien la chaîne. L'embrayage est tiré par une vraie ficelle (bague du régulateur, ou contrepoids du sablier).
   La chaussette est en trois morceaux, pliés pour de bon par les deux volets. Pièces d'ici : « ch-* ». */
(function () {
  'use strict';
  var MP = globalThis.MP, FC = globalThis.FC, O = FC._O, borne = O.borne, N = FC.types, INF = Infinity, RAD = O.RAD, PI = Math.PI;
  function RA() { return globalThis.RAPIER; }
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  function doux(u) { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }
  /* morceau : [x, y, z, l, h, p, forme, rz, rx] */
  function parts(t, L) { return L.map(function (p) { var r = { f: p[6] || 'boite', x: p[0] / t[0], y: p[1] / t[1], z: p[2] / t[2], t: [p[3] / t[0], p[4] / t[1], p[5] / t[2]] }; if (p[7]) r.rz = p[7]; if (p[8]) r.rx = p[8]; return r; }); }
  function T(nom, matiere, taille, plus) { var t = { nom: nom, matiere: matiere, forme: 'compose', taille: taille, solidite: INF, ignifuge: true }; if (matiere === 'metal') t.aimante = 0; for (var k in plus || {}) t[k] = plus[k]; return t; }
  /* un objet dessiné par ses morceaux : decor (fixe) ou mobile (mouvement imposé) ; il ne touche rien */
  function obj(id, type, nom, c, t, L, couleur, mobile, mp, matiere) { N[type] = N[type] || T(nom, matiere || 'bois', t, mobile ? {} : { fixe: true }); var o = { id: id, type: type, c: c, forme: 'compose', taille: t, parts: parts(t, L), couleur: couleur, fantome: true, mp: mp || {} }; o.mp.decor = 1; if (mobile) o.ouvre = [0, 0, 0]; else o.fixe = true; return o; }
  function disque(x, y, z, d, e) { return [x, y, z, d, e, d, 'cylindre', 0, 90]; }
  function piece(id, nom, sens, fabrique, reglages) { MP.pieces[id] = { id: id, nom: nom, famille: 'sur-mesure', sens: sens, repere: 'voir la machine', reglages: reglages || [], fabrique: fabrique, montage: 'mur' }; }
  function place(m, o, x, y, z, a) { var b = o && m.corps.get(o.num); if (!b) return; if (b.bodyType() !== RA().RigidBodyType.KinematicPositionBased) b.setBodyType(RA().RigidBodyType.KinematicPositionBased, true); b.setNextKinematicTranslation(V(x, y, z)); if (a !== undefined) b.setNextKinematicRotation(O.quat(0, 0, a)); }
  function get(m, id) { return m.parId.get(id); }
  function ev(m, type, o, x, y, plus) { var e = { id: o.id, piece: o.mp.piece }; for (var k in plus || {}) e[k] = plus[k]; m._ev(type, x === undefined ? o.x : x, y === undefined ? o.y : y, 0, .8, e); }
  function vapeur(m, o, x, y, dx, dy) { var e = m.e.mp, L = e.vapeurs || (e.vapeurs = []); while (L.length && (L.length > 24 || m.e.t - L[0].t > 1.2)) L.shift(); L.push({ x: x, y: y, dx: dx, dy: dy, t: m.e.t }); m._ev('souffle', x, y, .3, 1, { id: o.id, piece: o.mp.piece, dx: dx, dy: dy, dz: 0 }); }
  /* la vapeur qu'on voit : des bouffées là où le monde en a noté (rendu seulement) */
  MP.couches = MP.couches || []; MP.couches.push(function (s, m, dt) { var L = m.e && m.e.mp && m.e.mp.vapeurs, F = s.effets, i, v; if (!L || !F || !F.ajouter) return; for (i = 0; i < L.length; i++) { v = L[i]; if (m.e.t - v.t > .7 || Math.random() > dt * 22) continue; F.ajouter(3, v.x + (Math.random() - .5) * .12, v.y + (Math.random() - .5) * .12, .35, { vx: v.dx * 1.4 + (Math.random() - .5) * .4, vy: v.dy * 1.4 + .3, r: .1, dr: .4, vie: 1.1, d: .55, g: -.15 }); } });
  function occupe(o, v) { o.mp.occupe = v ? 1 : 0; }

  /* ───────── le foyer : la bûche y tombe, le feu prend, l'eau bout ───────── */
  piece('ch-chaudiere', 'Chaudière à bûche', 'une bûche dans la gueule : le feu prend, la pression monte', function () {
    var K = [obj('cuve', 'mp-ch-cuve', 'chaudière', [0, 2.6, -.42], [1.7, 2.9, .3], [[0, -.15, 0, 1.6, 2.2, .26], [0, 1.0, 0, 1.3, .5, .24], [0, 1.35, 0, .5, .3, .22], [0, -.9, .15, 1.7, .08, .04], [0, .1, .15, 1.7, .08, .04], [0, .8, .15, 1.6, .08, .04]], '#b8763a', false, {}, 'metal'),
      obj('gueule', 'mp-ch-gueule', 'gueule du foyer', [0, .62, -.3], [1.3, 1.1, .06], [[0, .5, 0, 1.3, .12, .06], [-.6, -.05, 0, .12, 1.0, .06], [.6, -.05, 0, .12, 1.0, .06]], '#8a4a2a', false, { chfoyer: { allume: 0 } }, 'metal'),
      obj('fond', 'mp-ch-fond', 'fond du foyer', [0, .6, -.36], [1.1, .95, .02], [[0, 0, 0, 1.1, .95, .02]], '#2a1208', false)];
    N['mp-ch-grille'] = N['mp-ch-grille'] || { nom: 'grille', matiere: 'metal', forme: 'boite', taille: [1.1, .1, .4], fixe: true, solidite: INF, ignifuge: true, aimante: 0, rebond: 0, frottement: .9 };
    K.push({ id: 'grille', type: 'mp-ch-grille', c: [0, .12, 0] }, { id: 'g1', type: 'mp-ch-grille', c: [-.6, .42, 0], taille: [.1, .6, .4] }, { id: 'g2', type: 'mp-ch-grille', c: [.6, 1.05, 0], taille: [.1, 1.8, .4] });
    [-.3, 0, .3].forEach(function (x, i) { K.push({ id: 'flamme' + (i + 1), type: 'mp-bougie', c: [x, .32, -.2], fixe: true, fantome: true, feu: 0 }); });
    return { objets: K, attaches: {} }; });
  MP.mecanisme('chfoyer', function (m, o, dt, s) {
    var g = o.mp.org, i, a, p = o.mp.piece; if (!m.e.mp.lance) return;
    if (!s.allume) { for (i = 0; i < m.objets.length; i++) { a = m.objets[i]; if (a.type !== 'mp-ch-buche') continue; if (Math.abs(a.x - g[0]) < .5 && a.y < g[1] + .75) { s.allume = 1; s.t = 0; ev(m, 'declenche', o, g[0], g[1] + .5); for (i = 1; i <= 3; i++) { var f = get(m, p + '.flamme' + i); if (f) { f.feu = 1; f.temp = 500; ev(m, 'feu', f); } } return; } } return; }
    s.t += dt; });
  piece('ch-buche', 'Bûche', 'lâchée, elle roule', function () {
    N['mp-ch-buche'] = N['mp-ch-buche'] || { nom: 'bûche', matiere: 'bois', forme: 'boule', taille: [.36, .36, .36], masse: 3, frottement: .7, rebond: .02, solidite: INF, ignifuge: true };
    return { objets: [{ id: 'buche', type: 'mp-ch-buche', c: [0, .18, 0], couleur: '#8a5128', ccd: true, parts: parts([.36, .36, .36], [disque(0, 0, 0, .36, .34), disque(0, 0, .175, .23, .02), disque(0, 0, .185, .11, .02)]), mp: { tenu: 1 } }], attaches: {} }; });

  /* ───────── le manomètre, la soupape, le tuyau, les trois sifflets ───────── */
  piece('ch-manometre', 'Manomètre', 'l’aiguille grimpe jusqu’au rouge', function () {
    return { objets: [obj('cadran', 'mp-ch-cadran', 'manomètre', [0, 0, -.22], [.9, .9, .06], [disque(0, 0, 0, .9, .05), disque(0, 0, .02, .74, .04)], '#f1e6c8', false), obj('rouge', 'mp-ch-rouge', 'zone rouge', [.22, .14, -.17], [.2, .2, .02], [[0, 0, 0, .1, .28, .02, 'boite', 40]], '#d81f26', false),
      obj('aiguille', 'mp-ch-aig', 'aiguille', [-.26, -.15, -.12], [.06, .42, .02], [[0, 0, 0, .05, .42, .02]], '#1a1418', true, { chmano: { p: 0, a: 120 } })], attaches: {} }; });
  MP.mecanisme('chmano', function (m, o, dt, s) {
    var f = get(m, 'chaudiere.gueule'), g = o.mp.org, t = get(m, 'tiroir.tiroir'); if (!m.e.mp.lance || !f || !f.mp.chfoyer.allume) return;
    if (t && t.mp.range) s.p = Math.max(.1, s.p - dt * .5); else if (f.mp.chfoyer.t > 1) s.p = Math.min(.86, s.p + dt / 9); occupe(o, s.p < .8 && !(t && t.mp.range));
    var a = 120 - s.p * 210 + (s.p > .5 && s.p < .86 ? Math.sin(m.e.t * 31) * 2.5 : 0); s.a = a; place(m, o, g[0] - .2 * Math.sin(a * RAD), g[1] + .2 * Math.cos(a * RAD), -.12, a); });
  piece('ch-soupape', 'Soupape à poids', 'à huit sur dix, elle se soulève d’un coup', function () {
    return { objets: [obj('siege', 'mp-ch-siege', 'siège de soupape', [0, .05, -.3], [.3, .24, .2], [[0, 0, 0, .28, .22, .2]], '#8a5a2c', false, {}, 'metal'),
      obj('poids', 'mp-ch-soupape', 'soupape', [0, .28, -.2], [.56, .22, .24], [[0, 0, 0, .34, .14, .2], [0, .1, 0, .12, .08, .12], [.22, .02, 0, .2, .2, .2, 'boule']], '#d0503a', true, { chsoup: { y: .28, ouverte: 0 } }, 'metal')], attaches: { tige: { o: 'poids', en: [0, .4, 0] } } }; });
  MP.mecanisme('chsoup', function (m, o, dt, s) {
    var n = get(m, 'manometre.aiguille'), g = o.mp.org; if (!m.e.mp.lance || !n) return;
    if (!s.ouverte) { if (n.mp.chmano.p < .8) return; s.ouverte = 1; s.t = 0; ev(m, 'declenche', o); vapeur(m, o, g[0], g[1] + .4, 0, 1); }
    if (s.t > 4) return; s.t += dt; var y = .28 + .24 * Math.min(1, s.t * 8) + Math.sin(s.t * 40) * .02 * (s.t < 2 ? 1 : 0); place(m, o, g[0], g[1] + y, -.2, 0); });
  piece('ch-tuyau', 'Tuyau de cuivre', 'la vapeur y passe, de la soupape aux sifflets', function (r) {
    var l = r.longueur || 2.3; return { objets: [obj('tube', 'mp-ch-tube' + Math.round(l * 10), 'tuyau', [0, 0, -.3], [l, .24, .14], [[0, 0, 0, l, .13, .13], [-l / 2 + .08, 0, 0, .1, .22, .14], [l / 2 - .08, 0, 0, .1, .22, .14], [0, 0, 0, .08, .2, .14]], '#c8743a', false, {}, 'metal')], attaches: {} }; });
  piece('ch-sifflets', 'Trois sifflets', 'grave, moyen, aigu : la vapeur les traverse et file à la turbine', function (r) {
    var K = [], H = [.8, .62, .46], i; for (i = 0; i < 3; i++) K.push(obj('s' + (i + 1), 'mp-ch-sifflet' + i, 'sifflet', [i * .42, H[i] / 2, -.15], [.3, H[i], .24], [[0, 0, 0, .22, H[i], .22, 'cylindre'], [0, H[i] / 2 - .04, 0, .3, .07, .28, 'cylindre'], [0, -H[i] / 2 + .2, .12, .14, .05, .03]], '#c99a3b', false, {}, 'metal'));
    if (r.bouches) for (i = 0; i < 3; i++) K.push(obj('b' + (i + 1), 'mp-ch-bouchon', 'bouchon', [i * .42, H[i] + .07, -.15], [.22, .14, .22], [[0, 0, 0, .22, .14, .22, 'cylindre']], '#8a5a2c', false));
    K[0].mp.chsif = { n: 0, t: 0, bouche: r.bouches ? 1 : 0 }; return { objets: K, attaches: {} }; });
  MP.mecanisme('chsif', function (m, o, dt, s) {
    var so = get(m, 'soupape.poids'), g = o.mp.org; if (!m.e.mp.lance || !so || !so.mp.chsoup.ouverte || s.n >= 3) return;
    if (!get(m, 'tuyau.tube')) return; s.t += dt; occupe(o, 1);
    if (s.bouche) { if (s.t > .5 && s.n === 0) { s.n = 9; occupe(o, 0); ev(m, 'declenche', o, g[0], g[1], { quoi: 'bouchés' }); [[-4.5, 4.2], [-1, 5.2], [2, 3], [4.5, 4.6], [-2.5, 1], [3, .8]].forEach(function (p) { vapeur(m, o, p[0], p[1], 0, 1); }); } return; }
    if (s.t > .5 + s.n * .55) { var i = s.n++; ev(m, 'sonne', o, g[0] + i * .42, g[1] + .7, { note: i * 4, hz: 220 * Math.pow(1.5, i) }); vapeur(m, o, g[0] + i * .42, g[1] + .95 - i * .15, 0, 1); if (s.n === 3) occupe(o, 0); } });

  /* ───────── turbine, grand volant, régulateur, embrayage ───────── */
  piece('ch-turbine', 'Turbine', 'le jet tape ses ailettes : elle devient floue', function () {
    var L = [disque(0, 0, 0, .34, .1)], i; for (i = 0; i < 8; i++) L.push([.36 * Math.cos(i * PI / 4), .36 * Math.sin(i * PI / 4), 0, .3, .12, .06, 'boite', i * 45 + 20]);
    return { objets: [obj('joue', 'mp-ch-joue', 'joue de cuivre', [0, 0, -.3], [1.2, 1.2, .05], [disque(0, 0, 0, 1.15, .04)], '#8a5a2c', false, {}, 'metal'), obj('roue', 'mp-ch-turbine', 'turbine', [0, 0, -.1], [1.05, 1.05, .1], L, '#d9a54a', true, { chturb: { a: 0, w: 0 } }, 'metal')], attaches: {} }; });
  MP.mecanisme('chturb', function (m, o, dt, s) {
    var si = get(m, 'sifflets.s1'), t = get(m, 'tiroir.tiroir'), fini = t && t.mp.range; if (!m.e.mp.lance || !si || si.mp.chsif.n !== 3) return;
    if (!s.w && !fini) { ev(m, 'declenche', o); } s.w = fini ? Math.max(0, s.w - dt * 6) : Math.min(16, s.w + dt * 12); if (!s.w) return; s.a = (s.a - s.w * dt / RAD) % 360; place(m, o, o.x, o.y, o.z, s.a); });
  var TOUR = 2 * PI / 1.5; // un tour toutes les 1,5 s
  piece('ch-volant', 'Grand volant', 'lourd : un tour, puis deux… il prend son temps', function () {
    var L = [disque(0, 0, 0, .26, .12)], i; for (i = 0; i < 20; i++) L.push([.92 * Math.cos(i * PI / 10), .92 * Math.sin(i * PI / 10), 0, .14, .31, .12, 'boite', i * 18]); for (i = 0; i < 3; i++) L.push([0, 0, -.02, 1.78, .09, .07, 'boite', i * 60]);
    return { objets: [obj('pied', 'mp-ch-pied', 'bâti du volant', [0, -1.15, -.4], [1.3, 2.3, .08], [[-.3, 0, 0, .12, 2.35, .08, 'boite', -13], [.3, 0, 0, .12, 2.35, .08, 'boite', 13], [0, -1.1, 0, 1.3, .12, .08]], '#2f5a44', false, {}, 'metal'),
      obj('roue', 'mp-ch-volant', 'grand volant', [0, 0, -.24], [2, 2, .12], L, '#3f7a5c', true, { volant: { w: 0 }, chvol: { a: 0, t: 0 } }, 'metal'),
      obj('courroie', 'mp-ch-courroie', 'courroie', [-.9, .45, -.3], [1.8, .06, .02], [[0, .55, 0, 1.75, .05, .02, 'boite', 18], [0, -.3, 0, 1.75, .05, .02, 'boite', 30]], '#3a2416', false)], attaches: {} }; });
  MP.mecanisme('chvol', function (m, o, dt, s) {
    var tu = get(m, 'turbine.roue'), re = get(m, 'regulateur.regulateur'), t = get(m, 'tiroir.tiroir'), v = o.mp.volant; if (!m.e.mp.lance || !tu || tu.mp.chturb.w < 8 && !s.t) return;
    var colle = re && re.mp.colle, but = TOUR * 1.04; s.t += dt;
    if (t && t.mp.range) v.w = Math.max(0, v.w - dt * 2.2); else if (colle) v.w = Math.min(34, v.w + dt * (1.2 + v.w * .5));
    else if (s.t < 2.2) v.w = Math.min(but * .55, v.w + dt * 1.6); else if (s.t < 3.6) v.w = Math.max(.35, v.w - dt * 2.4); /* la fausse panne : il hésite au point mort */ else { if (!s.tchouf) { s.tchouf = 1; vapeur(m, o, o.x - 1.2, o.y + 1, 1, .2); ev(m, 'sonne', o, o.x, o.y, { note: -7 }); } v.w = Math.min(but, v.w + dt * 1.5); }
    occupe(o, v.w > .05 && v.w < but - .01 && !(t && t.mp.range)); if (!v.w) return; if (!s.vu) { s.vu = 1; ev(m, 'declenche', o); } s.a = (s.a - v.w * dt / RAD) % 360; place(m, o, o.x, o.y, o.z, s.a); });
  /* le régulateur à boules de P5, qu'on peut coller */
  piece('ch-regulateur', 'Régulateur à boules', 'plus le volant tourne, plus ses boules montent ; à fond, sa bague tire la ficelle', function (r) {
    var f = MP.pieces.regulateur.fabrique({ montee: 5, mene: 'volant.roue', seuil: TOUR }, { montage: 'porte' }); if (r.colle) { f.objets[0].mp.colle = 1; f.objets[0].mp.regule.mene = 'rien'; f.objets.push(obj('pate', 'mp-ch-pate', 'colle', [0, .45, .2], [.4, .18, .08], [[0, 0, 0, .4, .14, .08, 'boule']], '#e9d8a0', false)); } return f; }, [{ id: 'colle', nom: 'collé (1)', val: 0, min: 0, max: 1, pas: 1 }]);
  piece('ch-embrayage', 'Embrayage', 'sa ficelle tirée : la manivelle est prise par le volant', function () {
    return { objets: [obj('levier', 'mp-ch-levier', 'levier d’embrayage', [0, .3, -.05], [.12, .6, .08], [[0, 0, 0, .09, .6, .08], [0, .3, 0, .22, .22, .12, 'boule']], '#d81f26', true, { chemb: { pris: 0, a: 22 }, detentes: [{ quand: 'tire', fait: [['chembraye']] }] }, 'metal')], attaches: { levier: { o: 'levier', en: [0, .55, -.05] } } }; });
  MP._gestes.chembraye = function (m, o) { var s = o.mp.chemb; if (s.pris) return; s.pris = 1; ev(m, 'declenche', o); };
  MP.mecanisme('chemb', function (m, o, dt, s) { if (!s.pris || s.a <= -22) return; s.a = Math.max(-22, s.a - dt * 160); var g = o.mp.org; place(m, o, g[0] - .3 * Math.sin(s.a * RAD), g[1] + .3 * Math.cos(s.a * RAD), -.05, s.a); });

  /* ───────── la chaussette : elle glisse sur son fil, tombe, est repassée, pliée en trois, envoyée au tiroir ───────── */
  var TIERS = .34, HC = .26; // un tiers de chaussette ; son épaisseur
  piece('ch-chaussette', 'Chaussette sur son fil', 'l’embrayage pris, le treuil la tire ; au bout, la pince s’ouvre', function (r) {
    var chute = r.chute || 2.95, dx = r.dx || 1.6, dy = r.dy || -.45, lg = Math.hypot(dx, dy), K = [obj('fil', 'mp-ch-fil', 'fil', [dx / 2, dy / 2 + .14, -.1], [lg, .03, .02], [[0, 0, 0, lg, .025, .02]], '#3a2416', false), obj('pince', 'mp-ch-pince', 'pince à linge', [0, .08, 0], [.16, .2, .14], [[-.04, 0, 0, .06, .2, .1, 'boite', -8], [.04, 0, 0, .06, .2, .1, 'boite', 8]], '#e0a01c', true, {})];
    var col = ['#c8402c', '#f2ead8', '#c8402c'], i; K[0].rz = Math.atan2(dy, dx) / RAD;
    for (i = 0; i < 3; i++) { var L = [[0, 0, 0, TIERS, HC, .3]]; if (i === 0) { L.push([-.05, .27, 0, .24, .34, .28, 'boite', 8]); L.push([-.06, .46, 0, .26, .18, .28, 'boule']); L.push([-.15, 0, 0, .14, HC, .3, 'boule']); } if (i === 1) { L.push([-.07, 0, .16, .06, HC, .02]); L.push([.07, 0, .16, .06, HC, .02]); } if (i === 2) L.push([.14, 0, 0, .08, HC + .05, .32]); var t = obj('t' + (i + 1), 'mp-ch-tiers' + i, 'chaussette', [0, -.55 + (i - 1) * TIERS, 0], [TIERS, HC, .3], L, col[i], true, {}, 'tissu'); t.rz = 90; K.push(t); }
    K[3].mp.chsock = { etat: 0, t: 0, dx: dx, dy: dy, chute: chute }; return { objets: K, attaches: {} }; });
  /* écrire la pose de la chaussette : milieu (x, y), pliage de la gauche et de la droite 0..1 */
  function pose(m, p, x, y, a, g, d, z) { [-1, 0, 1].forEach(function (k, i) { var o = get(m, p + '.t' + (i + 1)); if (!o) return; var X = x, Y = y, A = a, u = k < 0 ? g : d;
      if (!k) { place(m, o, x, y, z || 0, a); return; } var th = k * 180 * u * RAD * -1, px = k * TIERS / 2, py = HC * .55 * (k < 0 ? 1 : 2), rx = k * TIERS / 2, ry = -HC * .55 * (k < 0 ? 1 : 2);
      X = x + px + rx * Math.cos(th) - ry * Math.sin(th); Y = y + py * doux(u * 3) + (rx * Math.sin(th) + ry * Math.cos(th)) * 1 + HC * .55 * (k < 0 ? 1 : 2) * (1 - doux(u * 3)); if (!u) { X = x + k * TIERS; Y = y; } A = a + th / RAD; var c = Math.cos(a * RAD), s = Math.sin(a * RAD), X2 = x + (X - x) * c - (Y - y) * s, Y2 = y + (X - x) * s + (Y - y) * c; place(m, o, X2, Y2, (z || 0) + .001 * (k + 1), A); }); }
  MP.mecanisme('chsock', function (m, o, dt, s) {
    var g = o.mp.org, p = o.mp.piece, em = get(m, 'embrayage.levier'), re = get(m, 'regulateur.regulateur'), bi = get(m, 'bielle.fer') || get(m, 'excentrique.fer'), vo = get(m, 'volets.gauche'), pa = get(m, 'palette.bras'), pince = get(m, p + '.pince'), x, y, u;
    if (!m.e.mp.lance) return; var X = g[0] + s.dx, Y0 = g[1] + s.dy - .55, Yt = g[1] + s.dy - s.chute;
    if (re && re.mp.colle) { var w = get(m, 'volant.roue'); if (w && w.mp.volant.w > 14 && s.etat < 8) { s.etat = 8; s.t = 0; ev(m, 'declenche', o, X, Yt, { quoi: 'emballe' }); } }
    s.t += dt;
    if (s.etat === 8) { u = Math.min(1, s.t / 3); pose(m, p, g[0] + s.dx + Math.sin(s.t * 47) * .5 * u, g[1] + s.dy - 1.5 + Math.sin(s.t * 31) * .8 * u, s.t * 700, 0, 0); if (m.e.n % 12 === 0 && s.t < 5) vapeur(m, o, -4 + (m.e.n % 96) / 12, 1 + (m.e.n % 48) / 12, 0, 1); occupe(o, s.t < 5); if (s.t > 5) { s.etat = 9; s.t = 0; s.x = o.x; s.y = o.y; } return; }
    if (s.etat === 9) { y = Math.max(.2, s.y - 4.9 * s.t * s.t); if (s.t < 2) pose(m, p, s.x, y, y > .2 ? s.t * 500 : 0, 0, 0, .2); return; } // il n'en reste qu'une photo, par terre
    if (s.etat === 0) { if (!em || !em.mp.chemb.pris) return; s.etat = 1; s.t = 0; ev(m, 'declenche', o, g[0], g[1]); }
    if (s.etat === 1) { u = doux(s.t / 2.2); x = g[0] + s.dx * u; y = g[1] + s.dy * u; var bal = Math.sin(s.t * 7) * 7 * (1 - u * .7); occupe(o, 1); pose(m, p, x + Math.sin(bal * RAD) * .55, y - .55, 90 + bal, 0, 0); place(m, pince, x, y + .08, 0, 0); if (s.t > 2.5) { s.etat = 2; s.t = 0; ev(m, 'libere', o, X, Y0); } return; }
    if (s.etat === 2) { y = Y0 - 4.9 * s.t * s.t; if (y <= Yt) { y = Yt; s.etat = 3; s.t = 0; ev(m, 'declenche', get(m, p + '.t1'), X, Yt, { quoi: 'atterrit' }); } pose(m, p, X, y, 90 * (1 - doux((Y0 - y) / (Y0 - Yt))), 0, 0); return; }
    if (s.etat === 3) { if (s.t > .6 && !s.psch) { s.psch = 1; vapeur(m, o, X - .2, Yt + .5, 0, -1); vapeur(m, o, X + .2, Yt + .5, 0, -1); ev(m, 'sonne', o, X, Yt, { note: 7 }); } occupe(o, s.t < 1); if (bi && bi.mp.chfer.fini) { s.etat = 4; s.t = 0; } return; }
    if (s.etat === 4) { if (!vo) { occupe(o, 0); return; } occupe(o, 1); var a = doux(s.t / .7), b = doux((s.t - .9) / .7); pose(m, p, X, Yt, 0, a, b); place(m, vo, X - TIERS / 2 - .19 * Math.cos(PI * a), Yt - .16 + .19 * Math.sin(PI * a), -.02, -180 * a); var vd = get(m, 'volets.droit'); place(m, vd, X + TIERS / 2 + .19 * Math.cos(PI * b), Yt - .16 + .19 * Math.sin(PI * b), -.04, 180 * b); if (s.t > 2) { s.etat = 5; s.t = 0; ev(m, 'declenche', get(m, p + '.t3'), X, Yt, { quoi: 'pliee' }); } return; }
    if (s.etat === 5) { var ti = get(m, 'tiroir.tiroir'); if (!pa || !ti) { occupe(o, 0); return; } occupe(o, 1); u = borne((s.t - .5) / .9, 0, 1); var k = doux((s.t - .35) / .18), back = doux((s.t - 1) / .5), ang = 55 * (k - back); place(m, pa, pa.mp.org[0] + .5 * Math.cos(ang * RAD), pa.mp.org[1] + .5 * Math.sin(ang * RAD), -.05, ang);
      var tx = ti.mp.org[0], ty = ti.mp.org[1] + .12; x = X + (tx - X) * u; y = Yt + (ty - Yt) * u + Math.sin(PI * u) * 1.1; pose(m, p, x, y, -360 * u, 1, 1); if (s.t > 1.4) { s.etat = 6; s.t = 0; ev(m, 'declenche', ti, tx, ty, { quoi: 'recoit' }); } return; }
    if (s.etat === 6) { ti = get(m, 'tiroir.tiroir'); u = doux((s.t - .5) / .6); pose(m, p, ti.mp.org[0] + .62 * u, ti.mp.org[1] + .12 - .2 * u, 0, 1, 1, -.05 - .75 * u); ti.mp.pousse = u; if (s.t > 1.3) { s.etat = 7; occupe(o, 0); ti.range = ti.mp.range = 1; ev(m, 'sonne', ti, tx, ty, { note: 12 }); var so = get(m, 'soupape.poids'); if (so) vapeur(m, so, so.x, so.y + .2, 0, 1); } } });
  /* la buse à vapeur et le compteur : des décors */
  piece('ch-buse', 'Buse à vapeur', 'pschhh', function () { return { objets: [obj('buse', 'mp-ch-buse', 'buse', [0, 0, -.25], [.5, .2, .16], [[0, .04, 0, .5, .09, .13], [0, -.06, 0, .3, .1, .2], [.62, .04, 0, .8, .09, .09], [1.0, .5, 0, .09, 1.0, .09], [1.0, .04, 0, .15, .15, .11]], '#c8743a', false, {}, 'metal')], attaches: {} }; });
  piece('ch-planche', 'Planche à repasser', 'porte la chaussette', function () { return { objets: [obj('plateau', 'mp-ch-planche', 'planche à repasser', [0, -.07, 0], [2.3, .12, .5], [[0, 0, 0, 2.3, .1, .5], [0, .06, 0, 2.2, .03, .46]], '#6f8fae', false), obj('pieds', 'mp-ch-pieds', 'pieds de la planche', [0, -.75, -.1], [1.2, 1.3, .08], [[0, 0, 0, .08, 1.5, .08, 'boite', 38], [0, 0, 0, .08, 1.5, .08, 'boite', -38]], '#8a5a2c', false)], attaches: {} }; });
  piece('ch-volets', 'Volets plieurs', 'un pan, puis l’autre', function () { return { objets: [obj('gauche', 'mp-ch-voletg', 'volet', [-.36, -.02, -.02], [.36, .05, .34], [[0, 0, 0, .36, .05, .34]], '#c4803f', true, {}), obj('droit', 'mp-ch-voletd', 'volet', [.36, -.02, -.04], [.36, .05, .34], [[0, 0, 0, .36, .05, .34]], '#c4803f', true, {})], attaches: {} }; });
  piece('ch-palette', 'Palette', 'une pichenette : dans le tiroir', function () { return { objets: [obj('bras', 'mp-ch-palette', 'palette', [.5, 0, -.05], [1, .09, .2], [[0, 0, 0, 1, .06, .14], [.38, 0, 0, .3, .09, .2]], '#d9a54a', true, {}, 'metal'), obj('axe', 'mp-ch-axe', 'axe', [0, 0, -.05], [.16, .16, .22], [disque(0, 0, 0, .16, .2)], '#8a5a2c', false, {}, 'metal')], attaches: {} }; });
  piece('ch-tiroir', 'Tiroir « Dépareillées »', 'il se referme sur la quarante et unième', function () {
    var L = [[0, -.14, 0, .95, .07, .5], [-.45, .02, 0, .06, .3, .5], [.45, .02, 0, .06, .3, .5], [0, -.04, .26, .96, .2, .03], [0, -.04, .29, .2, .05, .04]], cols = ['#2450a8', '#e0a01c', '#2f8a4e', '#7a3f9a', '#e8791c']; var K = [obj('meuble', 'mp-ch-commode', 'commode', [.62, -.1, -.45], [1.3, 1.6, .1], [[0, 0, 0, 1.25, 1.55, .08], [0, .78, .1, 1.35, .09, .3], [0, -.52, .06, 1.0, .4, .06], [0, -.52, .11, .16, .06, .04]], '#8a5128', false), obj('tiroir', 'mp-ch-tiroir', 'tiroir', [0, 0, -.1], [.96, .32, .55], L, '#c4803f', true, { chtir: { x: 0 } })];
    cols.forEach(function (c, i) { K.push(obj('vieille' + i, 'mp-ch-vieille' + i, 'chaussette dépareillée', [-.3 + i * .15, -.02 + (i % 2) * .05, -.1], [.14, .2, .2], [[0, 0, 0, .11, .18, .18, 'boite', i * 25 - 50]], c, true, {}, 'tissu')); });
    return { objets: K, attaches: {} }; });
  MP.mecanisme('chtir', function (m, o, dt, s) { var u = o.mp.pousse || 0; if (u === s.x) return; s.x = u; var g = o.mp.org, p = o.mp.piece; place(m, o, g[0] + .62 * u, g[1], -.1 - .2 * u, 0); for (var i = 0; i < 5; i++) { var v = get(m, p + '.vieille' + i); if (v) place(m, v, g[0] - .3 + i * .15 + .62 * u, g[1] - .02 + (i % 2) * .05, -.1 - .2 * u); } });

  /* ───────── le fer : bielle et manivelle (ou excentrique et ressort), prises à l'embrayage ───────── */
  var Q = .42, B = 3.25, HAUT = .25, BAS = -.25;
  function fer() { return obj('fer', 'mp-ch-fer', 'fer à repasser', [B - Q, HAUT, .06], [.7, .5, .36], [[0, -.17, 0, .7, .13, .36], [-.04, -.07, 0, .54, .1, .34], [.27, -.17, 0, .22, .13, .24, 'boite', 0], [-.24, .09, 0, .07, .24, .1], [.16, .09, 0, .07, .24, .1], [-.04, .22, 0, .5, .08, .12]], '#5d6b7c', true, { chfer: { t: 0, a: PI, etat: 0, tours: 0 } }, 'metal'); }
  piece('ch-bielle', 'Bielle et manivelle', 'le volant tourne, le fer va et vient : quatre fois', function () {
    return { objets: [obj('manivelle', 'mp-ch-manivelle', 'manivelle', [0, 0, .02], [1.05, 1.05, .08], [disque(0, 0, 0, .34, .07), [-.2, 0, 0, .5, .14, .06], disque(-Q, 0, .03, .18, .08)], '#c99a3b', true, {}, 'metal'), obj('tige', 'mp-ch-tige', 'bielle', [-Q + B / 2, HAUT / 2, .1], [B, .1, .05], [[0, 0, 0, B, .09, .05], disque(-B / 2, 0, 0, .15, .07), disque(B / 2, 0, 0, .15, .07)], '#b9c2cc', true, {}, 'metal'), fer()], attaches: {} }; });
  piece('ch-excentrique', 'Excentrique et ressort', 'l’excentrique pousse, le ressort ramène', function () {
    var L = [], i; for (i = 0; i < 9; i++) L.push([-.64 + i * .16, 0, 0, .03, .22, .03, 'boite', i % 2 ? 40 : -40]);
    return { objets: [obj('manivelle', 'mp-ch-came', 'excentrique', [0, 0, .02], [1.05, 1.05, .08], [disque(-.2, 0, 0, .8, .07), disque(0, 0, .03, .18, .08)], '#c99a3b', true, {}, 'metal'), obj('tige', 'mp-ch-poussoir', 'poussoir', [-Q + B / 2, HAUT / 2, .1], [B, .1, .05], [[0, 0, 0, B, .06, .05], disque(-B / 2 + .1, 0, 0, .22, .07)], '#8a5a2c', true, {}, 'metal'), obj('ressort', 'mp-ch-ressort', 'ressort de rappel', [B + Q + .75, -.3, -.2], [1.4, .25, .05], L, '#b9c2cc', false, {}, 'metal'), fer()], attaches: {} }; });
  MP.mecanisme('chfer', function (m, o, dt, s) {
    var p = o.mp.piece, g = o.mp.org, em = get(m, 'embrayage.levier'), so = get(m, 'chaussette.t2'), vo = get(m, 'volant.roue'), re = get(m, 'regulateur.regulateur'), ma = get(m, p + '.manivelle'), ti = get(m, p + '.tige'); if (!m.e.mp.lance || !vo || !em) return;
    var w = vo.mp.volant.w, fou = re && re.mp.colle && w > 12;
    if (!s.etat) { if (!fou && (!em.mp.chemb.pris || !so || so.mp.chsock.etat < 3)) return; s.etat = 1; s.t = 0; }
    if (s.etat === 5 && !fou) return; s.t += dt; var h = BAS, k = 0;
    if (s.etat === 1) { h = HAUT + (BAS - HAUT) * doux((s.t - .9) / .9); occupe(o, 1); if (s.t > 1.9) { s.etat = 2; s.t = 0; ev(m, 'declenche', o, g[0] + B - Q, g[1] + BAS); } }
    else if (s.etat === 2) { k = 1; var da = Math.min(w * dt, 8 * PI - s.fait || 8 * PI); if (fou) da = w * dt; s.a -= da; s.fait = (s.fait || 0) + da; var n = Math.floor(s.fait / 2 / PI); if (n !== s.tours && !fou) { s.tours = n; ev(m, 'came', o, o.x, o.y, { n: n }); } if (s.fait >= 8 * PI - 1e-6 && !fou) { s.etat = 3; s.t = 0; } if (!fou && w < .1) { occupe(o, 0); return; } occupe(o, 1); }
    else if (s.etat === 3) { h = BAS + (HAUT - BAS) * doux(s.t / .8); if (s.t > .9) { s.etat = 5; s.fini = 1; occupe(o, 0); ev(m, 'declenche', ma || o, o.x, o.y, { quoi: 'quatre' }); } }
    var cx = Q * Math.cos(s.a), cy = Q * Math.sin(s.a), X = cx + Math.sqrt(Math.max(.01, B * B - (h - cy) * (h - cy)));
    place(m, o, g[0] + X, g[1] + h, .06, 0); if (ma) place(m, ma, g[0], g[1], .02, (s.a - PI) / RAD);
    if (ti) place(m, ti, g[0] + (cx + X) / 2, g[1] + (cy + h) / 2, .1, Math.atan2(h - cy, X - cx) / RAD); });

  /* l'horloge de la cave : pendant la mise en route, elle prend dix minutes */
  piece('ch-horloge', 'Horloge de la cave', 'pendant que l’eau chauffe, dix minutes passent', function () {
    var L = [], i; for (i = 0; i < 12; i++) L.push([.33 * Math.sin(i * PI / 6), .33 * Math.cos(i * PI / 6), 0, .03, .08, .02, 'boite', -i * 30]);
    return { objets: [obj('cadre', 'mp-ch-horloge', 'horloge', [0, 0, -.24], [.95, .95, .06], [disque(0, 0, 0, .95, .06)], '#8a5128', false), obj('face', 'mp-ch-face', 'cadran d’horloge', [0, 0, -.19], [.78, .78, .03], [disque(0, 0, 0, .78, .03)], '#f1e6c8', false), obj('heures', 'mp-ch-heures', 'les heures', [0, 0, -.16], [.8, .8, .02], L, '#1a1418', false),
      obj('grande', 'mp-ch-grande', 'grande aiguille', [0, .15, -.12], [.05, .32, .02], [[0, 0, 0, .045, .32, .02]], '#1a1418', true, { chhor: { a: 0 } }, 'metal'), obj('petite', 'mp-ch-petite', 'petite aiguille', [.1, 0, -.13], [.2, .06, .02], [[0, 0, 0, .2, .055, .02]], '#d81f26', true, {}, 'metal')], attaches: {} }; });
  MP.mecanisme('chhor', function (m, o, dt, s) {
    var n = get(m, 'manometre.aiguille'), f = get(m, 'chaudiere.gueule'), g = o.mp.org; if (!m.e.mp.lance || !n || !f || !f.mp.chfoyer.allume || n.mp.chmano.p >= .8) return;
    s.a += dt * 9; var a = s.a, b = s.a / 12 - PI / 2; place(m, o, g[0] + .15 * Math.sin(a), g[1] + .15 * Math.cos(a), -.12, -a / RAD); place(m, get(m, o.mp.piece + '.petite'), g[0] + .1 * Math.cos(b), g[1] - .1 * Math.sin(b), -.13, -b / RAD); });

  /* ───────── la machine ───────── */
  var P = function (id, piece_, x, y, plus) { var p = { id: id, piece: piece_, x: x, y: y }; for (var k in plus || {}) p[k] = plus[k]; return p; };
  var VX = -.7, VY = 2.35;
  var regulateur = P('regulateur', 'ch-regulateur', VX, 3.72), bielle = P('bielle', 'ch-bielle', VX, VY), tuyau = P('tuyau', 'ch-tuyau', -3.9, 4.62, { longueur: 1.3 });
  var fil = { id: 'embraye', de: 'regulateur.bague', vers: 'embrayage.levier', par: [[VX, 3.25, .05], [.3, 3.25, .05]], mou: .06 };

  MP.machines.push({
    id: 'chaussette', nom: 'La Chaussette', piece: 'cave', montage: 'porte', decor: 'armoire', tache: 'Repasser une chaussette.',
    mot: 'Douze chevaux-vapeur. Une chaussette. On ne lésine pas sur l’élégance.',
    pieces: [
      P('chaudiere', 'ch-chaudiere', -4.75, 0),
      P('rampe', 'gouttiere', -5.98, 2.6, { longueur: .85, pente: 22, butee: 1 }),
      P('buche', 'ch-buche', -5.75, 2.52),
      P('manometre', 'ch-manometre', -4.75, 2.75),
      P('soupape', 'ch-soupape', -4.75, 4.32), tuyau,
      P('sifflets', 'ch-sifflets', -3.15, 4.55),
      P('turbine', 'ch-turbine', -2.55, 3.15),
      P('volant', 'ch-volant', VX, VY),
      regulateur,
      P('embrayage', 'ch-embrayage', .75, 3.35),
      bielle,
      P('chaussette', 'ch-chaussette', 1.45, 5.15, { dx: 1.55, dy: -.45, chute: 2.965 }),
      P('buse', 'ch-buse', 3, 2.65),
      P('planche', 'ch-planche', 2.75, 1.6),
      P('volets', 'ch-volets', 3, 1.59),
      P('palette', 'ch-palette', 2.2, 1.63),
      P('tiroir', 'ch-tiroir', 4.95, .75),
      P('horloge', 'ch-horloge', -1.75, 5.1)
    ],
    ficelles: [fil],
    depart: { objet: 'buche.buche', geste: 'lacher' },
    etapes: [
      { objet: 'buche.buche', evenement: 'bouge', avant: 3, nom: 'La bûche' },
      { objet: 'chaudiere.gueule', evenement: 'declenche', avant: 5, suit: 'buche.buche', nom: 'Le feu prend' },
      { objet: 'manometre.aiguille', evenement: 'etat', champ: 'rouge', min: 1, avant: 7, plan: 'moyen', fautif: 'manometre.aiguille', nom: 'La pression monte' },
      { objet: 'soupape.poids', evenement: 'declenche', avant: 6, plan: 'moyen', nom: 'La soupape' },
      { objet: 'sifflets.s1', evenement: 'sonne', avant: 4, nom: 'Les trois sifflets' },
      { objet: 'turbine.roue', evenement: 'declenche', avant: 4, nom: 'La turbine' },
      { objet: 'volant.roue', evenement: 'declenche', avant: 4, nom: 'Le grand volant' },
      { objet: 'regulateur.regulateur', evenement: 'declenche', avant: 10, plan: 'moyen', nom: 'Le régulateur' },
      { objet: 'chaussette.t2', evenement: 'declenche', avant: 14, nom: 'La chaussette arrive' },
      { objet: 'chaussette.t1', evenement: 'declenche', avant: 5, suit: 'chaussette.t2', nom: 'La pince s’ouvre' },
      { objet: 'bielle.fer', evenement: 'declenche', avant: 5, plan: 'moyen', nom: 'Le fer se pose' },
      { objet: 'bielle.manivelle', evenement: 'declenche', avant: 9, suit: 'bielle.fer', nom: 'Quatre allers-retours' },
      { objet: 'chaussette.t3', evenement: 'declenche', avant: 5, plan: 'gros', nom: 'Pliée en trois' },
      { objet: 'tiroir.tiroir', evenement: 'declenche', avant: 4, suit: 'chaussette.t2', nom: 'Dans le tiroir' },
      { objet: 'tiroir.tiroir', evenement: 'sonne', avant: 5, plan: 'moyen', nom: 'Tuuut' }
    ],
    but: [{ type: 'etat', objet: 'tiroir.tiroir', champ: 'range', min: 1, texte: 'La chaussette est rangée' }],
    reparer: { manquent: ['regulateur', 'bielle', 'tuyau'], reserve: { 'ch-regulateur': 1, 'ch-bielle': 1, 'ch-tuyau': 2, 'ch-excentrique': 1, sablier: 1 }, solutions: [
      { nom: 'À l’identique', poses: [regulateur, bielle, tuyau, { ficelle: fil }] },
      { nom: 'Sans régulateur : un sablier compte à sa place', poses: [bielle, tuyau, { id: 'sablier', piece: 'sablier', x: .2, y: 3.95, duree: 11, chute: .9, ecart: .7 }, { ficelle: { id: 'debouche', de: 'soupape.tige', vers: 'sablier.bouchon', par: [[-4.25, 3.85, .05], [-1.9, 5.7, .05], [.2, 5.7, .05]], mou: .05 } }, { ficelle: { id: 'embraye', de: 'sablier.poids', vers: 'embrayage.levier', par: [[1.05, 5.7, .05]], mou: .25 } }] },
      { nom: 'Sans bielle : un excentrique et un ressort', poses: [regulateur, tuyau, { id: 'excentrique', piece: 'ch-excentrique', x: VX, y: VY }, { ficelle: fil }] }
    ] },
    saboter: [
      { deplacer: 'regulateur', vers: { colle: 1 }, promesse: 'Au moins, il ne bougera plus.' },
      { deplacer: 'sifflets', vers: { bouches: 1 }, promesse: 'Enfin du calme.' }
    ],
    bravo: 'Une chaussette. Température de la cave : 41 degrés.', ratees: ['Froissée. La chaussette aussi.']
  });

  /* le manomètre dit « rouge » ; l'excentrique se suit sous le même nom que la bielle */
  MP.mecanisme('chmano', function (m, o, dt, s) { if (s.p >= .62 && !o.rouge) o.rouge = o.mp.rouge = 1; });
})();
