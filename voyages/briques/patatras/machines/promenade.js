/* La Maison Patatras · 8. La Promenade (grenier, sans fin). La tâche : faire prendre l'air à un chapeau.
   L'honnêteté : la toile et son air chaud sont calculés ICI (une température, un écran à deux positions), pas par le moteur de Fracas : tout est guidé,
   borné, et chaque tour repart exactement du même état (une heure simulée sans dérive). La tringle, la croix et le contrepoids comptent vraiment :
   l'écran bascule quand la toile les touche. Écarts avec le papier : l'axe du manège rouvre l'écran (sans manège, la toile reste en bas) ; l'oie de la
   sixième tête est une oie empaillée, la vraie regarde. Pièces propres à ce fichier : promenade-*. */
(function () {
  'use strict';
  var FC = globalThis.FC, MP = globalThis.MP, INF = Infinity, DT = MP.DT, borne = FC._O.borne, RAD = Math.PI / 180;
  function type(id, nom, matiere) { FC.types[id] = { nom: nom, matiere: matiere, forme: 'compose', taille: [1, 1, 1], solidite: INF, ignifuge: true }; }
  type('mp8-toile', 'toile à air chaud', 'tissu'); type('mp-chapeau', 'chapeau melon', 'tissu'); type('mp-tete', 'tête du manège', 'bois'); type('mp-ferblanc', 'fer-blanc', 'metal'); type('mp-bois', 'menuiserie', 'bois'); type('mp-laiton', 'laiton', 'metal');
  function boule(x, y, z, l, h, p) { var a = [x, y, z, l, h, p]; a.f = 'boule'; return a; }
  function cyl(x, y, z, l, h, p) { var a = [x, y, z, l, h, p]; a.f = 'cylindre'; return a; }
  /* un objet guidé (ne touche rien) : morceaux en mètres depuis son centre ; la taille est leur boîte */
  function ob(id, typ, c, L, couleur, mp, fixe) { var t = [.02, .02, .02]; L.forEach(function (p) { for (var i = 0; i < 3; i++) t[i] = Math.max(t[i], 2 * Math.abs(p[i]) + p[i + 3]); });
    var o = { id: id, type: typ, c: c, taille: t, parts: L.map(function (p) { var r = { f: p.f || 'boite', x: p[0] / t[0], y: p[1] / t[1], z: p[2] / t[2], t: [p[3] / t[0], p[4] / t[1], p[5] / t[2]] }; if (p[6]) r.rz = p[6]; return r; }), couleur: couleur, fantome: true, mp: mp || { decor: 1 } };
    if (fixe) o.fixe = true; else { o.ouvre = [0, 0, 0]; o.mp.cine = 1; } return o; }
  function deco(id, typ, c, L, couleur) { return ob(id, typ, c, L, couleur, { decor: 1 }, true); }
  function piece(id, nom, fabrique, reglages) { MP.pieces[id] = { id: id, nom: nom, famille: 'machine', interne: true, montage: null, sens: nom, repere: 'voir la machine', reglages: reglages || [], fabrique: fabrique }; }
  function pose(m, o, x, y, z, q) { var b = m.corps.get(o.num); if (!b) return; b.setNextKinematicTranslation({ x: x, y: y, z: z }); if (q) b.setNextKinematicRotation(q); }
  function qy(a) { return { x: 0, y: Math.sin(a * RAD / 2), z: 0, w: Math.cos(a * RAD / 2) }; }
  function qz(a) { return { x: 0, y: 0, z: Math.sin(a * RAD / 2), w: Math.cos(a * RAD / 2) }; }
  function dire(m, id, x, y, z) { m._ev('declenche', x, y, z, .5, { id: id, piece: id.split('.')[0] }); }

  var C0 = 3, C1 = 4.5, T0 = 20; // le centre de la toile : en bas, en haut ; l'air de la pièce

  /* la toile : la boule à carreaux, sa nacelle ; c'est elle qui porte l'état de toute la machine */
  piece('promenade-toile', 'Toile à air chaud', function () {
    var L = [ob('toile', 'mp8-toile', [0, C0, 0], [boule(0, 0, 0, 2.1, 2.05, 2.1)], '#c23b2c', { souffle: { T: T0, etat: 0, tt: 0 } })];
    function suit(id, typ, p, parts, couleur) { var o = ob(id, typ, [p[0], C0 + p[1], p[2]], parts, couleur, { suit: { de: 'toile', p: p } }); L.push(o); }
    suit('rayures', 'mp8-toile', [0, 0, 0], [boule(0, 0, 0, .8, 2.07, 2.16)], '#f1dfb0');
    suit('ceinture', 'mp8-toile', [0, -.05, 0], [cyl(0, 0, 0, 2.16, .12, 2.16)], '#e3a92c');
    suit('pointe', 'mp-laiton', [0, 1.06, 0], [boule(0, 0, 0, .2, .2, .2)], '#d9a62c');
    suit('nacelle', 'mp-bois', [0, -1.26, 0], [[0, 0, 0, .62, .26, .5], [0, .14, 0, .7, .06, .58], [-.27, .3, .2, .03, .4, .03, -14], [.27, .3, .2, .03, .4, .03, 14]], '#8a5326');
    return { objets: L, attaches: { sommet: { o: 'toile', en: [0, C0 + 1.05, 0] }, nacelle: { o: 'toile', en: [0, C0 - 1.3, .25] } } }; });
  /* le contrepoids, sous la nacelle : sans lui, la toile ne redescend jamais */
  piece('promenade-lest', 'Contrepoids', function () { return { objets: [ob('lest', 'mp-ferblanc', [0, 0, 0], [cyl(0, 0, 0, .34, .24, .34), [0, .17, 0, .08, .12, .08]], '#4b4f5c')] }; });
  piece('promenade-lampe', 'Lampe', function () { return { objets: [{ id: 'lampe', type: 'mp-bougie', c: [0, .2, 0], fixe: true, feu: 0, couleur: '#f3e3bd' }, deco('pied', 'mp-laiton', [0, -.24, 0], [cyl(0, .2, 0, .62, .08, .62), cyl(0, -.02, 0, .12, .4, .12), cyl(0, -.2, 0, .7, .08, .7)], '#b98a2e')] }; });
  /* l'écran : un fer-blanc sur son axe ; à plat il cache la flamme, debout il la laisse respirer. Il porte l'axe à gauche de la flamme. */
  piece('promenade-ecran', 'Écran de fer-blanc', function () { var f = { objets: [ob('ecran', 'mp-ferblanc', [-.356, .44, 0], [[0, 0, 0, .8, .07, .7], boule(0, .06, 0, .2, .1, .2)], '#9fb4c4', { ecran: { a: 0 } }), deco('axe', 'mp-laiton', [-.55, -.45, -.3], [cyl(0, -.1, 0, .08, 1.1, .08), [0, .45, 0, .12, .1, .5]], '#b98a2e')], attaches: { bord: { o: 'ecran', en: [-.294, .733, 0] } } }; f.objets[0].rz = 78; return f; });
  MP.mecanisme('ecran', function (m, o, dt, e) { var p = [o.mp.p0[0] + .356, o.mp.p0[1] - .44, o.mp.p0[2]], u = e.a, a = 78 * (1 - u); pose(m, o, p[0] - .45 + .45 * Math.cos(a * RAD), p[1] + .45 * Math.sin(a * RAD), p[2], qz(a)); });
  piece('promenade-tringle', 'Tringle', function () { return { objets: [deco('tringle', 'mp-laiton', [0, 0, 0], [[0, 0, 0, .9, .07, .1], boule(-.45, 0, 0, .14, .14, .14), boule(.45, 0, 0, .14, .14, .14)], '#d9a62c')] }; });

  /* le volet de la lucarne : la ficelle l'entrouvre aux vingt derniers centimètres */
  piece('promenade-volet', 'Lucarne', function () { return { objets: [deco('cadre', 'mp-bois', [0, 0, -.12], [[0, 0, 0, 1.16, 1.16, .08]], '#6b4126'), deco('ciel', 'mp-bois', [0, 0, -.06], [[0, 0, 0, .96, .96, .05]], '#ffe08a'), deco('soleil', 'mp-bois', [.2, .18, -.02], [boule(0, 0, 0, .3, .3, .05)], '#ffb52e'), ob('volet', 'mp-bois', [0, 0, .04], [[0, 0, 0, .98, .98, .06], [0, .28, .05, .9, .09, .03], [0, -.28, .05, .9, .09, .03]], '#2f6a47', { volet: { u: 0 } })] }; });
  MP.mecanisme('volet', function (m, o, dt, v) { var p = o.mp.p0, a = -105 * v.u, c = Math.cos(a * RAD), s = Math.sin(a * RAD); pose(m, o, p[0] - .49 + .49 * c, p[1], p[2] - .49 * s, qy(a)); });

  piece('promenade-chapeau', 'Chapeau', function () { return { objets: [ob('chapeau', 'mp-chapeau', [0, 0, 0], [boule(0, .1, 0, .52, .5, .52), cyl(0, -.04, 0, .8, .07, .8)], '#2c2730', { chapeau: {} }), ob('ruban', 'mp-chapeau', [0, .03, 0], [cyl(0, 0, 0, .54, .09, .54)], '#c2392e', { suit: { de: 'chapeau', p: [0, .03, 0] } })], attaches: { haut: { o: 'chapeau', en: [0, .34, 0] } } }; });

  /* le grenier : les cartons à chapeaux, et deux clous aux bords pour que l'oie s'assoie à sa place */
  piece('promenade-fouillis', 'Cartons à chapeaux', function () { return { objets: [
    deco('carton1', 'mp-bois', [5.35, .34, -.3], [cyl(0, 0, 0, 1.25, .68, 1.0), cyl(0, .36, 0, 1.34, .1, 1.08)], '#3d6f8a'),
    deco('carton2', 'mp-bois', [5.28, 1.02, -.3], [cyl(0, 0, 0, .95, .48, .8), cyl(0, .26, 0, 1.03, .09, .86)], '#c2503a'),
    deco('carton3', 'mp-bois', [5.4, 1.56, -.3], [cyl(0, 0, 0, .66, .4, .6), cyl(0, .22, 0, .73, .08, .66)], '#d9a62c'),
    deco('clou-g', 'mp-laiton', [-5.55, 4.6, -.5], [boule(0, 0, 0, .06, .06, .06)], '#b98a2e'), deco('clou-d', 'mp-laiton', [6, 4.6, -.5], [boule(0, 0, 0, .06, .06, .06)], '#b98a2e')] }; });

  /* ───── le manège : six têtes autour d'un axe debout ───── */
  var R = 1.2, K = 1.32; // rayon du manège, taille des têtes
  function tetes(cactus) { // [morceaux, couleur] par tête ; repère : y = 0 sur le plateau, z vers l'extérieur
    var pied = function (c, h) { return [[cyl(0, h / 2, 0, .1, h, .1), cyl(0, .03, 0, .34, .06, .34)], c]; };
    var T = [
      [pied('#8a5326', .45), [[boule(0, .7, 0, .5, .56, .36), cyl(0, .98, 0, .14, .14, .14)], '#c79a6b'], [[boule(0, 1.1, 0, .12, .12, .12)], '#6b4126']], // le mannequin de couture
      [pied('#8a5326', .5), [[boule(0, .82, 0, .46, .48, .42)], '#d9c187'], [[cyl(0, 1.09, 0, .66, .06, .6), cyl(0, 1.14, 0, .36, .12, .36), [0, .56, 0, .84, .09, .1], [-.4, .5, 0, .2, .2, .08, 40], [.4, .5, 0, .2, .2, .08, -40]], '#b8862e'], [[boule(-.1, .86, .21, .07, .09, .03), boule(.1, .86, .21, .07, .09, .03), [0, .72, .21, .2, .04, .03]], '#3a2a20']], // l'épouvantail
      [[[[0, .1, 0, .46, .2, .36]], '#8c8f96'], [[boule(0, .42, 0, .72, .46, .4), cyl(0, .7, 0, .2, .2, .2), boule(0, .9, 0, .42, .48, .42), boule(0, .9, .21, .08, .12, .1), boule(-.2, .96, 0, .12, .22, .2), boule(.2, .96, 0, .12, .22, .2)], '#eee8da']], // le buste de plâtre
      [pied('#8a5326', .5), [[[0, .78, 0, .56, .62, .26], cyl(0, 1.12, 0, .4, .1, .3)], '#7b3f22'], [[boule(0, .8, .13, .44, .44, .07)], '#f7efd8'], [[[0, .87, .18, .035, .17, .02], [.06, .8, .18, .14, .035, .02], boule(0, .8, .19, .06, .06, .03)], '#241a14']], // l'horloge
      [pied('#6b4126', .48), [[boule(0, .76, 0, .52, .62, .44), [-.18, 1.08, 0, .13, .18, .12, 24], [.18, 1.08, 0, .13, .18, .12, -24]], '#8a6440'], [[boule(-.12, .9, .21, .2, .2, .08), boule(.12, .9, .21, .2, .2, .08)], '#ffd34a'], [[boule(-.12, .9, .26, .09, .09, .04), boule(.12, .9, .26, .09, .09, .04), [0, .78, .24, .08, .1, .08]], '#241a14']], // le hibou
      [pied('#8a5326', .36), [[boule(0, .55, -.05, .52, .42, .54), cyl(0, .82, .04, .17, .4, .17), boule(0, 1.04, .07, .3, .28, .32)], '#f4efe2'], [[[0, 1.01, .3, .14, .08, .24]], '#ee8a1c'], [[boule(-.11, 1.09, .18, .05, .06, .04), boule(.11, 1.09, .18, .05, .06, .04)], '#241a14'], [[cyl(0, .76, .04, .24, .1, .24)], '#2f6a47']] // l'oie
    ];
    if (cactus) T[5] = [[[[0, .17, 0, .42, .32, .42]], '#b5622e'], [[boule(0, .75, 0, .34, .9, .34), boule(-.28, .72, 0, .2, .42, .2), boule(.28, .9, 0, .2, .42, .2), [-.18, .58, 0, .2, .12, .12], [.18, .76, 0, .2, .12, .12]], '#3f8a4c'], [[boule(0, 1.22, 0, .2, .16, .2)], '#e25a8c']];
    return T; }
  piece('promenade-manege', 'Manège', function (r) { var L = [], T = tetes(r.cactus);
    function bras(id, p, parts, couleur, k) { var a = k * 60 * RAD; L.push(ob(id, 'mp-tete', [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)], parts, couleur, { bras: { p: p, k: k } })); }
    L.push(ob('axe', 'mp-laiton', [0, .3, 0], [cyl(0, 0, 0, .14, .9, .14), boule(0, .52, 0, .3, .3, .3)], '#d9a62c', { axe: { a: 0, cactus: r.cactus ? 1 : 0, monte: 0 } }));
    bras('plateau', [0, -.1, 0], [cyl(0, 0, 0, 3.15, .14, 3.15)], '#7b3f22', 0); bras('liseré', [0, -.02, 0], [cyl(0, 0, 0, 2.95, .04, 2.95)], '#2f6a47', 0);
    T.forEach(function (tete, k) { tete.forEach(function (bloc, j) { var lo = [9, 9, 9], hi = [-9, -9, -9]; bloc[0].forEach(function (p) { for (var i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - p[i + 3] / 2); hi[i] = Math.max(hi[i], p[i] + p[i + 3] / 2); } }); var c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], q = bloc[0].map(function (p) { var v = p.slice(); v.f = p.f; for (var i = 0; i < 3; i++) { v[i] = (v[i] - c[i]) * K; v[i + 3] *= K; } return v; }); bras('t' + k + '-' + j, [c[0] * K, c[1] * K, c[2] * K + R], q, bloc[1], k); }); });
    return { objets: L, attaches: {} }; }, []);
  MP.mecanisme('axe', function (m, o, dt, x) { var p = o.mp.p0; pose(m, o, p[0], p[1] + x.monte, p[2], qy(x.a)); });
  MP.mecanisme('bras', function (m, o, dt, b) { var ax = m.parId.get(o.mp.piece + '.axe'), x = ax.mp.axe, c = ax.mp.p0, a = x.a + b.k * 60, s = Math.sin(a * RAD), cs = Math.cos(a * RAD); pose(m, o, c[0] + b.p[0] * cs + b.p[2] * s, c[1] - .3 + b.p[1] + x.monte, c[2] - b.p[0] * s + b.p[2] * cs, qy(a)); });
  /* la croix à six fentes (ou la roue à cliquet, qui fait le même sixième de tour, d'un coup sec) : sans elle, le manège ne tourne pas */
  piece('promenade-croix', 'Croix à six fentes', function () { var P = [cyl(0, 0, 0, .42, .1, .42)], i; for (i = 0; i < 3; i++) P.push([0, 0, 0, .86, .08, .14, i * 60]); return { objets: [ob('croix', 'mp-ferblanc', [0, 0, 0], [cyl(0, 0, 0, .3, .12, .3)].concat([[0, 0, 0, .8, .14, .1], [0, 0, 0, .14, .8, .08], [0, 0, 0, .1, .66, .07, 60], [0, 0, 0, .1, .66, .07, -60]]), '#9aa4b4', { roue: { sec: 0 } })] }; });
  piece('promenade-cliquet', 'Roue à cliquet', function () { var P = [boule(0, 0, 0, .6, .6, .12)], i; for (i = 0; i < 6; i++) P.push([.34 * Math.cos(i * 60 * RAD), .34 * Math.sin(i * 60 * RAD), 0, .2, .09, .1, i * 60 + 28]); return { objets: [ob('croix', 'mp-laiton', [0, 0, 0], P, '#d9a62c', { roue: { sec: 1 } })] }; });
  MP.mecanisme('roue', function (m, o, dt, r) { var ax = m.parId.get('manege.axe'), p = o.mp.p0; if (ax) pose(m, o, p[0], p[1], p[2], qz(-ax.mp.axe.a)); });
  piece('promenade-boite', 'Boîte à musique', function () { return { objets: [deco('caisse', 'mp-bois', [0, 0, 0], [[0, 0, 0, .9, .5, .46], [0, .29, 0, .98, .08, .54]], '#7b3f22'), ob('cylindre', 'mp-laiton', [0, .02, .28], [boule(0, 0, 0, .34, .34, .12), [0, .13, .07, .07, .07, .04], [.11, -.07, .07, .07, .07, .04], [-.11, -.06, .07, .07, .07, .04]], '#d9a62c', { roue: { sec: 0 } })] }; });

  /* ───── la machine qui respire ───── états : 0 elle chauffe et monte, 1 elle expire et redescend, 2 en bas, l'écran est rouvert au retour du manège */
  MP.mecanisme('souffle', function (m, o, dt, s) {
    var P = function (id) { return m.parId.get(id); }, lampe = P('lampe.lampe'), ec = P('ecran.ecran'), haut = P('tringle-haut.tringle'), bas = P('tringle-bas.tringle'), lest = P('lest.lest'), ax = P('manege.axe'), croix = P('croix.croix'), ch = P('chapeau.chapeau'), volet = P('volet.volet'), p = o.mp.p0, E = ec && ec.mp.ecran;
    var y0 = o.mp.org[1]; if (s.y === undefined) { s.y = C0; s.v = 0; s.ferme = 0; s.tourne = -1; s.tours = 0; s.pose = 0; s.pique = 0; s.haut = 0; s.vol = 0; s.ciel = 0; }
    if (m.e.mp.lance && !s.parti) { s.parti = 1; s.T = 62; }
    var feu = lampe && lampe.feu > .3, couvre = E && ec.mp.p0 && Math.abs(ec.mp.p0[0] - lampe.mp.p0[0]) < .5 && E.a > .5, avantT = s.T;
    if (feu && !couvre) s.T += (150 - s.T) * dt / 6; else s.T += (T0 - s.T) * dt / 4.5;
    /* sous le contrepoids la toile redescend ; sans lui, l'air de la pièce suffit à la porter */
    var seuil = lest ? 75 : 12, v = borne((s.T - seuil) / 55, -.36, .34);
    s.v += (v - s.v) * Math.min(1, dt * 2.2); var y = s.y + s.v * dt;
    var plafond = haut ? haut.mp.p0[1] - y0 - 1.05 : C1 + .12, plancher = bas ? bas.mp.p0[1] - y0 + 1.3 : C0 - .1;
    if (!s.vol && y >= plafond) { y = plafond; s.v = Math.min(0, s.v); } if (y <= plancher) { y = plancher; s.v = Math.max(0, s.v); }
    if (s.pique && y < s.y) { y = s.y; s.v = 0; } // le chapeau est resté accroché : c'est le manège qui vient
    /* sabotage : plus d'écran au-dessus de la flamme, la toile force sur la tringle, puis s'en va par le toit */
    if (haut && y >= plafond - .001 && s.T > 118 && feu && E && !(Math.abs(ec.mp.p0[0] - lampe.mp.p0[0]) < .5)) { s.force = (s.force || 0) + dt; if (s.force > 1.6 && !s.vol) { s.vol = 1; var l = m.liens.find(function (x) { return x.id === 'suspente'; }); if (l) m._couper(l, 'casse'); m._ev('casse', o.x, o.y + 1, o.z, 1, { id: o.id, matiere: 'bois' }); } }
    if (s.vol) { s.v = Math.min(2.6, s.v + dt * 1.6); y = Math.min(10, s.y + s.v * dt); s.ciel = y - s.y > 0 ? s.ciel + (y - s.y) : s.ciel; }
    s.y = y; pose(m, o, p[0], y + y0, p[2]);
    var t = m.e.mp.lance, mont = y - C0;
    /* l'écran : à deux positions, il bascule quand la toile touche une tringle (ou quand la longue ficelle se tend) */
    var tire = m.liens.some(function (x) { return x.id === 'tire-ecran' && !x.coupe; }), enHaut = haut && y >= haut.mp.p0[1] - y0 - 1.05 - .004 || tire && y >= C1 - .04;
    if (t && s.etat === 0 && enHaut && !s.vol) { s.tt += dt; if (s.tt > .5 && E && Math.abs(ec.mp.p0[0] - lampe.mp.p0[0]) < .5) { s.etat = 1; s.tt = 0; s.ferme = 1; dire(m, 'ecran.ecran', ec.x, ec.y, ec.z); m._ev('choc', ec.x, ec.y, ec.z, .3, { id: ec.id, matiere: 'metal' }); } }
    if (t && s.etat === 2 && s.tourne < 0 && s.tours > (s.vus || 0)) { s.tt += dt; if (s.tt > .7) { s.etat = 0; s.tt = 0; s.ferme = 0; s.vus = s.tours; dire(m, 'ecran.axe', ec.x, ec.y, ec.z); m._ev('choc', ec.x, ec.y, ec.z, .3, { id: ec.id, matiere: 'metal' }); } }
    if (E) E.a += borne(s.ferme - E.a, -dt * 5, dt * 5);
    /* le volet : les vingt derniers centimètres */
    if (volet) { var w = borne((y - (C1 - .22)) / .2, 0, 1); if (w > .5 && !s.ouvert) { s.ouvert = 1; dire(m, 'volet.volet', volet.x, volet.y, volet.z); } if (w < .1) s.ouvert = 0; volet.mp.volet.u += (w - volet.mp.volet.u) * Math.min(1, dt * 5); }
    /* le chapeau, à l'autre bout de la même ficelle : il descend d'autant que la toile monte */
    if (ch) { var c = ch.mp.p0, hy = c[1] - mont; if (s.vol) hy = Math.min(12, c[1] - (C1 - C0) + s.ciel); if (s.pique) hy = c[1] - (s.y - C0);
      pose(m, ch, c[0], hy, c[2], qz(s.pose && y > C1 - .2 ? -7 : 0));
      if (!s.vol && !s.pose && mont > C1 - C0 - .1) { s.pose = 1; dire(m, 'chapeau.chapeau', c[0], hy, c[2]); m._ev('choc', c[0], hy, c[2], .2, { id: ch.id, matiere: 'tissu' }); if (ax && ax.mp.axe.cactus && ((-s.tours % 6) + 6) % 6 === 5) s.pique = 1; }
      if (s.pose && s.etat === 1 && mont < C1 - C0 - .32 && !s.pique) { s.pose = 0; dire(m, 'chapeau.ruban', c[0], hy, c[2]); } }
    /* le contrepoids suit la nacelle */
    if (lest) pose(m, lest, p[0], y + y0 - 1.56, p[2]);
    /* le manège : un sixième de tour quand le chapeau est reparti assez haut ; entre deux, la croix le verrouille */
    if (t && s.etat === 1 && s.tourne < 0 && s.tours === (s.vus || 0) && mont < .75 && croix && ax && Math.abs(croix.mp.p0[0] - ax.mp.p0[0] + .95) < .25 && !s.pique) { s.tourne = 0; s.note = 0; }
    if (s.tourne >= 0 && ax) { s.tourne += dt / (croix && croix.mp.roue.sec ? 1.6 : 3); var u = borne(s.tourne, 0, 1), k = u * u * (3 - 2 * u); ax.mp.axe.a = 60 * ((s.tours % 6) + k); if (u * 6 >= s.note) { s.note++; var b = P('boite.cylindre'); if (b) m._ev('note', b.x, b.y, b.z, .35, { id: b.id, piece: 'boite', hz: [392, 440, 494, 587, 659, 784][(s.note - 1 + s.tours * 2) % 6] }); }
      if (u >= 1) { s.tourne = -1; s.tours++; ax.mp.axe.a = 60 * (s.tours % 6); o.mp.promenades = s.tours; dire(m, 'manege.axe', ax.x, ax.y, ax.z); } }
    if (s.etat === 1 && y <= plancher + .02) s.etat = 2;
    if (s.pique && ax) { s.haut += dt; if (s.haut > 1.5) ax.mp.axe.monte = Math.min(1.4, ax.mp.axe.monte + dt * .25); }
    /* tant qu'il se passe quelque chose, ce n'est pas une panne */
    o.mp.occupe = t && (Math.abs(s.T - avantT) > dt * 2.5 || Math.abs(s.v) > .01 || s.tourne >= 0 || E && Math.abs(s.ferme - E.a) > .01 || s.vol && y < 9.9) ? 1 : 0; });

  var X = -2.6, H = 2.6, Z = 1.2;
  MP.machines.push({
    id: 'promenade', nom: 'La Promenade', piece: 'grenier', montage: 'libre', decor: 'grenier', sansFin: true, toursEssai: 3, limite: 100, tache: 'Faire prendre l’air à un chapeau.',
    mot: 'Un chapeau qui ne sort pas se vexe. Voir le melon de l’oncle.',
    pieces: [
      { id: 'toile', piece: 'promenade-toile', x: X, y: 0 },
      { id: 'lest', piece: 'promenade-lest', x: X, y: C0 - 1.56 },
      { id: 'lampe', piece: 'promenade-lampe', x: X, y: .48 },
      { id: 'ecran', piece: 'promenade-ecran', x: X, y: 1.14 },
      { id: 'tringle-haut', piece: 'promenade-tringle', x: X, y: C1 + 1.05 },
      { id: 'tringle-bas', piece: 'promenade-tringle', x: X, y: C0 - 1.3, z: -.36 },
      { id: 'volet', piece: 'promenade-volet', x: .05, y: 4.45, z: -.9 },
      { id: 'chapeau', piece: 'promenade-chapeau', x: H, y: 3.9, z: Z },
      { id: 'manege', piece: 'promenade-manege', x: H, y: .86 },
      { id: 'croix', piece: 'promenade-croix', x: H - .95, y: .4, z: 1.5 },
      { id: 'boite', piece: 'promenade-boite', x: H, y: .26, z: 1.45 },
      { id: 'grenier', piece: 'promenade-fouillis', x: 0, y: 0 },
      { id: 'gueridon', piece: 'table', x: H, y: 0, z: -.1, longueur: 1, hauteur: .7, profondeur: 1 }
    ],
    ficelles: [{ id: 'suspente', de: 'toile.sommet', vers: 'chapeau.haut', par: [[X, 5.95, 0], [H, 5.95, Z]], mou: 0 }],
    depart: { objet: 'lampe.lampe', geste: 'allumer' },
    etapes: [
      { objet: 'volet.volet', evenement: 'declenche', avant: 14, suit: 'toile.toile', nom: 'La toile monte' },
      { objet: 'chapeau.chapeau', evenement: 'declenche', avant: 6, suit: 'chapeau.chapeau', nom: 'Le chapeau se pose' },
      { objet: 'ecran.ecran', evenement: 'declenche', avant: 6, suit: 'toile.toile', nom: 'L’écran cache la flamme' },
      { objet: 'chapeau.ruban', evenement: 'declenche', avant: 10, suit: 'chapeau.chapeau', nom: 'Le chapeau s’envole' },
      { objet: 'manege.axe', evenement: 'declenche', avant: 9, suit: 'manege.axe', nom: 'Le manège tourne' },
      { objet: 'ecran.axe', evenement: 'declenche', avant: 10, suit: 'ecran.ecran', nom: 'La flamme respire' }
    ],
    reparer: { manquent: ['tringle-haut', 'croix', 'lest'], reserve: { 'promenade-tringle': 1, 'promenade-cliquet': 1, 'promenade-croix': 1, 'promenade-lest': 1, ficelle: 1 }, solutions: [
      { nom: 'À l’identique', poses: [{ id: 'tringle-haut', piece: 'promenade-tringle', x: X, y: C1 + 1.05 }, { id: 'croix', piece: 'promenade-croix', x: H - .95, y: .4, z: 1.5 }, { id: 'lest', piece: 'promenade-lest', x: X, y: C0 - 1.56 }] },
      { nom: 'Une roue à cliquet', poses: [{ id: 'tringle-haut', piece: 'promenade-tringle', x: X, y: C1 + 1.05 }, { id: 'croix', piece: 'promenade-cliquet', x: H - .95, y: .4, z: 1.5 }, { id: 'lest', piece: 'promenade-lest', x: X, y: C0 - 1.56 }] },
      { nom: 'Sans tringle : deux mètres de ficelle', poses: [{ ficelle: { id: 'tire-ecran', de: 'toile.nacelle', vers: 'ecran.bord', par: [], mou: 1, incoupable: true } }, { id: 'croix', piece: 'promenade-croix', x: H - .95, y: .4, z: 1.5 }, { id: 'lest', piece: 'promenade-lest', x: X, y: C0 - 1.56 }] }
    ] },
    saboter: [
      { deplacer: 'ecran', vers: { x: X + 1.6 }, promesse: 'Sans écran, elle ira plus haut.' },
      { deplacer: 'manege', vers: { cactus: 1 }, promesse: 'Une tête a froid. Mets un cactus.' },
      { deplacer: 'croix', vers: { x: H - 2 }, promesse: 'La croix gêne. Pousse-la un peu.' }
    ],
    bravo: 'Chapeau promené. Il a l’air ravi. Difficile à dire.', ratees: ['Le chapeau reste à la maison. Il fait la tête.']
  });
})();
