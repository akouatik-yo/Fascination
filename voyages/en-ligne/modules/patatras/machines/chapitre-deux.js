/* La Maison Patatras · 4. Chapitre deux (bibliothèque, contre le mur). La tâche : tourner une page.
   Écarts avec le papier : le sable est compté (la trémie verse une quantité exacte, ce qui est dessous la reçoit : sa position compte vraiment) mais ce ne sont pas
   les grains qui remplissent l'auget ; l'auget donne le coup à la roue qui compte par son bras ; la caisse de sable et la roue sont les pièces de P5 ;
   la page se tourne face à nous, autour de la reliure, et la main la suit. Pas de cale sous le globe à réparer : il manque trois livres et l'auget.
   Pièces propres à ce fichier : chapitre-*. */
(function () {
  'use strict';
  var FC = globalThis.FC, MP = globalThis.MP, P_ = MP._P, INF = Infinity, borne = FC._O.borne, RAD = Math.PI / 180;
  function type(id, nom, matiere, plus) { FC.types[id] = Object.assign({ nom: nom, matiere: matiere, forme: 'compose', taille: [1, 1, 1], solidite: INF, ignifuge: true }, plus || {}); }
  type('mp4-livre', 'livre', 'bois', { masse: .9, frottement: .55, rebond: .02 }); type('mp4-bois', 'menuiserie', 'bois'); type('mp4-laiton', 'laiton', 'metal'); type('mp4-sable', 'tas de sable', 'tissu');
  type('mp4-papier', 'papier', 'tissu'); type('mp4-rayon', 'rangée de livres', 'bois'); type('mp4-echelle', 'échelle à roulettes', 'bois', { masse: 1.3, frottement: .2, rebond: 0 });
  function boule(x, y, z, l, h, p) { var a = [x, y, z, l, h, p]; a.f = 'boule'; return a; }
  function cyl(x, y, z, l, h, p) { var a = [x, y, z, l, h, p]; a.f = 'cylindre'; return a; }
  function dessin(L) { var t = [.02, .02, .02]; L.forEach(function (p) { for (var i = 0; i < 3; i++) t[i] = Math.max(t[i], 2 * Math.abs(p[i]) + p[i + 3]); });
    return { t: t, parts: L.map(function (p) { var r = { f: p.f || 'boite', x: p[0] / t[0], y: p[1] / t[1], z: p[2] / t[2], t: [p[3] / t[0], p[4] / t[1], p[5] / t[2]] }; if (p[6]) r.rz = p[6]; return r; }) }; }
  /* un objet de décor ou guidé : il ne touche rien */
  function ob(id, typ, c, L, couleur, mp, plus) { var d = dessin(L); return Object.assign({ id: id, type: typ, c: c, taille: d.t, parts: d.parts, couleur: couleur, fantome: true, fixe: true, mp: mp || { decor: 1 } }, plus || {}); }
  function piece(id, nom, fabrique, reglages) { MP.pieces[id] = { id: id, nom: nom, famille: 'machine', interne: true, montage: null, sens: nom, repere: 'voir la machine', reglages: reglages || [], fabrique: fabrique }; }
  function R(id, nom, val, min, max, pas) { return { id: id, nom: nom, val: val, min: min, max: max, pas: pas }; }

  /* ───── la rangée de livres : des dominos à couverture ; le dernier peut être le dictionnaire ───── */
  var TEINTES = ['#2f6a47', '#3d6f8a', '#b8862e', '#7b3f22', '#6b4a86', '#2450a8'];
  piece('chapitre-livres', 'Rangée de livres', function (r) { var L = [], x = 0, i, s = r.s0 || 1, n = r.n || 3, total = n + (r.dico ? 1 : 0);
    for (i = 0; i < total; i++) { var dico = r.dico && i === n, k = dico ? 1.32 : s, w = (dico ? .22 : .14) * k, h = .72 * k, p = .36 * k;
      var d = dessin([[0, 0, 0, w, h, p], [0, h * .3, 0, w * 1.03, .05, p * 1.03], [0, -h * .3, 0, w * 1.03, .05, p * 1.03]]);
      L.push({ id: dico ? 'dico' : String(i + 1), type: 'mp4-livre', c: [x, h / 2, 0], taille: [w, h, p], parts: d.parts, couleur: dico ? '#4a2a5c' : r.rouge && i === 0 ? '#cc2c24' : TEINTES[(i + (r.ton || 0)) % TEINTES.length], libre: 1, masse: .9 * k * k * k * (dico ? 1.4 : 1), mp: { rang: i } });
      x += .33 * s; s *= 1.03; }
    return { objets: L }; }, [R('n', 'livres', 3, 1, 10, 1), R('s0', 'taille du premier', 1, .8, 1.5, .05)]);

  /* ───── le sable ───── */
  function grains(m, x, y, z, k) { var i; for (i = 0; i < k; i++) m._goutte(2, x + m._ha(-.03, .03), y - m._ha(0, .12), z + m._ha(-.05, .05), m._ha(-.08, .08), -1.2, 0); }
  function ramasser(m) { var S = m.substances, i, k; for (i = S.n - 1; i >= 0; i--) if (S.type[i] === 2 && S.y[i] < .42) { k = --S.n; ['type', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'vie', 'age', 'coule'].forEach(function (c) { S[c][i] = S[c][k]; }); } }
  piece('chapitre-tremie', 'Trémie à sable', function (r) {
    var tas = ob('tas', 'mp4-sable', [0, .72, -.06], [[0, .16, 0, .78, .14, .2], [0, .02, 0, .56, .16, .2], [0, -.14, 0, .34, .18, .2], [0, -.28, 0, .16, .12, .2]], '#e2b866', { decor: 1, tas: { reste: r.sable || 4.15, ouvert: 0, total: r.sable || 4.15 } }, { fixe: false, ouvre: [0, 0, 0] });
    return { objets: [tas, ob('filet', 'mp4-sable', [0, -.56, -3], [[0, 0, 0, .07, 1.2, .05], [.035, .1, 0, .025, .9, .03], [-.035, -.15, 0, .025, .8, .03]], '#f2cc72', { decor: 1 }, { fixe: false, ouvre: [0, 0, 0] }), ob('flancs', 'mp4-bois', [0, .6, .06], [[-.34, 0, 0, .08, 1.02, .2, 32], [.34, 0, 0, .08, 1.02, .2, -32], [-.62, .46, 0, .14, .1, .24], [.62, .46, 0, .14, .1, .24], [0, -.42, .04, .24, .08, .2]], '#d9a62c'), ob('col', 'mp4-laiton', [0, .08, .08], [[-.1, 0, 0, .05, .2, .2], [.1, 0, 0, .05, .2, .2]], '#d9a62c'),
      P_.pedale('pedale', r.px === undefined ? -.9 : r.px, r.py === undefined ? .2 : r.py, [['coule', 'tas']])] }; }, [R('sable', 'sable (augets)', 4.15, 1, 14, .5), R('px', 'pédale (x)', -.9, -3, 3, .05), R('py', 'pédale (y)', .2, -1, 2, .05)]);
  MP._gestes.coule = function (m, o) { var s = o && o.mp.tas; if (!s || s.ouvert) return; s.ouvert = 1; m._ev('verse', o.x, o.y - .7, o.z, .6, { id: o.id, piece: o.mp.piece }); };
  MP.mecanisme('tas', function (m, o, dt, s) { ramasser(m); var fil = m.parId.get(o.mp.piece + '.filet'); if (!s.ouvert || s.reste <= 0) { o.mp.occupe = 0; if (fil && s.ouvert) MP.mener(m, fil, [fil.mp.c0[0], fil.mp.c0[1], -3], 0); return; } var q = Math.min(s.reste, dt / (s.total > 6 ? 1.6 : 3)); s.reste -= q; o.mp.occupe = 1;
    var p = o.mp.p0, u = 1 - borne(s.reste / s.total, 0, 1), sx = p[0], sy = p[1] - .72; MP.mener(m, o, [sx - o.mp.org[0], p[1] - o.mp.org[1] - u * .42, p[2]], 0);
    var bas = null, i, a; for (i = 0; i < m.objets.length; i++) { a = m.objets[i]; if (a.mp && a.mp.recoit && Math.abs(a.mp.p0[0] - sx) < .42 && a.mp.p0[1] < sy && (!bas || a.mp.p0[1] > bas.mp.p0[1])) bas = a; }
    if (bas) bas.mp.recoit.v += q; if (fil) MP.mener(m, fil, [fil.mp.c0[0] + .012 * Math.sin(m.e.t * 31), fil.mp.c0[1], .16], 0); if (m.e.n % 2 === 0) grains(m, sx, sy - .02, p[2] + .18, 1); });
  /* l'auget : plein, il bascule à droite, se vide, revient ; à chaque fois son bras donne un coup à la roue qui compte */
  function compter(m) { var r = m.parId.get('compteur.roue'); if (!r) return; m._faire(r, [['cran']]); r.mp.n = r.mp.crans.n; }
  piece('chapitre-auget', 'Auget à bascule', function () { return { objets: [ob('auget', 'mp4-laiton', [0, 0, 0], [[0, -.16, 0, .82, .11, .4], [-.42, .03, 0, .1, .46, .4, 14], [.42, -.03, 0, .1, .34, .4, -14], [0, -.02, .16, .7, .18, .05]], '#e8b84a', { recoit: { v: 0, t: -1 } }, { fixe: false, ouvre: [0, 0, 0] }),
    ob('axe', 'mp4-bois', [.4, -.3, -.2], [cyl(0, 0, 0, .12, .34, .12), [0, -.2, 0, .5, .07, .2]], '#7b3f22')] }; });
  MP.mecanisme('recoit', function (m, o, dt, r) { if (o.mp.genre !== 'chapitre-auget') return; var c = o.mp.c0, piv = [.4, -.2, 0];
    if (r.t < 0) { o.mp.niveau = borne(r.v, 0, 1); if (r.v >= 1) { r.v -= 1; r.t = 0; r.fait = 0; m._ev('declenche', o.x, o.y, o.z, .5, { id: o.id, piece: o.mp.piece }); } else return; }
    r.t += dt; o.mp.occupe = r.t < 1.3 ? 1 : 0; var a = -72 * (r.t < .45 ? MP.doux(r.t / .45) : r.t < .8 ? 1 : 1 - MP.doux((r.t - .8) / .5));
    if (r.t > .3 && r.t < .8 && m.e.n % 2 === 0) grains(m, o.mp.p0[0] + .55, o.mp.p0[1] - .15, o.z, 2);
    if (r.t >= .45 && !r.fait) { r.fait = 1; compter(m); m._ev('choc', o.x + .5, o.y, o.z, .35, { id: o.id, matiere: 'metal' }); }
    MP.mener(m, o, P_.tourne(c, piv, a), a); if (r.t >= 1.35) r.t = -1; });
  /* solution de rechange : une roue à palettes sous le filet ; elle ne s'arrête pas entre deux, et compte deux fois plus vite */
  piece('chapitre-moulin', 'Roue à sable', function () { var L = [cyl(0, 0, 0, .16, .16, .4)], i; for (i = 0; i < 4; i++) L.push([0, 0, 0, .86, .07, .36, i * 45]); return { objets: [ob('roue', 'mp4-bois', [-.2, 0, 0], L, '#2f6a47', { recoit: { v: 0, a: 0 } }, { fixe: false, ouvre: [0, 0, 0] })] }; });
  /* autre rechange : un seau pendu sous le filet ; assez lourd, il descend et tire la bonde lui-même */
  piece('chapitre-seau', 'Seau à sable', function () { return { objets: [ob('seau', 'mp4-laiton', [0, 0, 0], [[0, -.26, 0, .6, .08, .4], [-.3, 0, 0, .07, .54, .4, 6], [.3, 0, 0, .07, .54, .4, -6], [0, .42, 0, .05, .3, .05]], '#8c97a8', { recoit: { v: 0 } }, { fixe: false, ouvre: [0, 0, 0] })], attaches: { anse: { o: 'seau', en: [0, .55, 0] } } }; });
  MP.mecanisme('recoit', function (m, o, dt, r) { var g = o.mp.genre, c = o.mp.c0;
    if (g === 'chapitre-moulin') { var k = Math.floor(r.v / .5); if (k > (r.a || 0)) { r.a = k; compter(m); } if (r.v > 0 && r.v < 4.2) MP.mener(m, o, c, -r.v * 260); }
    else if (g === 'chapitre-seau') { if (r.v >= 3.2) r.d = Math.min(.7, (r.d || 0) + dt * .5); o.mp.niveau = borne(r.v / 3.2, 0, 1); if (r.d) { o.mp.occupe = r.d < .7 ? 1 : 0; MP.mener(m, o, [c[0], c[1] - r.d, c[2]], 0); } } });

  /* ───── l'échelle à roulettes ───── */
  piece('chapitre-echelle', 'Échelle à roulettes', function () { var L = [[-.17, 0, 0, .07, 2.1, .1], [.17, 0, 0, .07, 2.1, .1]], i; for (i = 0; i < 6; i++) L.push([0, -.85 + i * .34, 0, .34, .06, .1]); var d = dessin(L);
    return { objets: [{ id: 'echelle', type: 'mp4-echelle', c: [0, 1.12, 0], taille: d.t, parts: d.parts, couleur: '#c98a3c', mp: { verrou: 'x', frein: [.25, 1], cliquet: {} } },
      ob('roues', 'mp4-laiton', [.25, .06, -.1], [[0, 0, 0, 1.3, .05, .2], boule(-.5, .0, .1, .12, .12, .1), boule(.5, .0, .1, .12, .12, .1)], '#8a6a2a')], liens: [{ id: 'rail', type: 'glissiere', axe: 'x', a: 'echelle', en: [0, 1.12, 0], min: 0, max: .55 }], attaches: { anneau: { o: 'echelle', en: [-.2, .8 + 1.12 - .3, 0] } } }; });

  /* le cliquet des roulettes : elle avance, elle ne recule pas */
  MP.mecanisme('cliquet', function (m, o, dt, c) { if (c.x === undefined) c.x = o.x; if (o.x > c.x) c.x = o.x; else if (o.x < c.x - .004) { var b = m.corps.get(o.num); b.setTranslation({ x: c.x, y: o.y, z: o.z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } });

  /* ───── le lutrin : le grand livre, la main de bois, l'éponge et sa locataire ───── */
  var S = 0, W = 1.02, HP = 1.46; // reliure, largeur et hauteur d'une page
  piece('chapitre-lutrin', 'Lutrin et main de bois', function () {
    function texte(x, n, dy) { var L = [], i; for (i = 0; i < n; i++) L.push([x + (i % 3 === 2 ? -.1 : 0), dy - i * .16, 0, i % 3 === 2 ? .5 : .72, .045, .02]); return L; }
    var O = [ob('couverture', 'mp4-bois', [0, 0, -.34], [[0, 0, 0, 2 * W + .2, HP + .18, .08], [0, -HP / 2 - .14, .08, 2 * W + .1, .1, .22]], '#7b1f1f'),
      ob('pied', 'mp4-bois', [0, -1.75, -.36], [[0, 0, 0, .18, 2.1, .14], [0, -1.05, 0, .9, .14, .3]], '#6b4126'),
      ob('gauche', 'mp4-papier', [-W / 2 - .01, 0, -.27], [[0, 0, 0, W, HP, .04]], '#f3e6c4'), ob('lignes-g', 'mp4-papier', [-W / 2, .0, -.24], texte(0, 8, .54), '#8a6a4a'),
      ob('droite', 'mp4-papier', [W / 2 + .01, 0, -.27], [[0, 0, 0, W, HP, .04]], '#f3e6c4'),
      /* la page d'après : « suite au tome 2 », et le tome 2 est le livre rouge */
      ob('tome', 'mp4-papier', [W / 2, -.12, -.24], [[0, 0, 0, .3, .44, .02], [.02, .3, 0, .6, .05, .02], [-.05, .42, 0, .46, .05, .02]], '#cc2c24'),
      ob('page', 'mp4-papier', [W / 2, 0, -.18], [[0, 0, 0, W - .04, HP - .04, .02]].concat(texte(0, 8, .54).map(function (p) { var q = p.slice(); q[5] = .045; return q; })), '#fbf2d8', { feuille: { t: -1, a: 0 }, a: 0 }, { fixe: false, ouvre: [0, 0, 0] }),
      ob('main', 'mp4-bois', [.75, 1.6, .2], [boule(0, 0, 0, .3, .34, .16), [-.2, -.14, 0, .34, .09, .09, 28], boule(-.36, -.23, 0, .11, .11, .1), [0, .2, 0, .14, .14, .14], [0, .52, -.04, .07, .56, .07], boule(.1, -.14, 0, .14, .16, .12)], '#d9a066', { tenu: 1, detentes: [{ quand: 'tire', goupille: 1, fait: [['feuillette', 'page']] }, { quand: 'coupee', fait: [['feuillette', 'page']] }] }, { fixe: false, ouvre: [0, 0, 0] }),
      ob('planchette', 'mp4-bois', [-.85, .82, -.2], [[0, 0, 0, .62, .09, .3], [-.2, -.14, -.1, .08, .24, .08]], '#6b4126'),
      ob('eponge', 'mp4-sable', [-.85, .98, -.1], [boule(0, 0, 0, .48, .24, .3), boule(-.1, .09, .05, .16, .1, .14), boule(.13, .07, .08, .14, .1, .12)], '#f0c63a'),
      ob('souris', 'mp4-bois', [-.85, .9, -.22], [boule(0, 0, 0, .22, .3, .16), boule(0, .2, .03, .17, .17, .14), boule(-.08, .3, .02, .09, .11, .04), boule(.08, .3, .02, .09, .11, .04), boule(0, .17, .11, .05, .05, .05)], '#9a9088', { tenu: 1 }, { fixe: false, ouvre: [0, 0, 0] }),
      ob('serviette', 'mp4-papier', [-.85, .88, -.12], [[0, 0, 0, .26, .13, .14]], '#fdfaf0', { suit: { de: 'souris', p: [0, -.02, .1] } }, { fixe: false, ouvre: [0, 0, 0] })];
    return { objets: O, attaches: { main: { o: 'main', en: [.75, 2.3, .2] } } }; });
  MP._gestes.feuillette = function (m, o) { var f = o && o.mp.feuille; if (!f || f.t >= 0) return; f.t = 0; var h = m.parId.get(o.mp.piece + '.main'); m._ev('came', h ? h.x : o.x, h ? h.y : o.y, o.z, .6, { id: o.mp.piece + '.main', piece: o.mp.piece }); };
  /* la main : [t, x, y, z] par rapport à la reliure ; elle se lèche le doigt (éponge), glisse sous le coin, accompagne la page */
  var CLES = [[0, .75, 1.6, .2], [.9, -.5, 1.42, .2], [1.2, -.52, 1.26, .12], [1.55, -.5, 1.46, .2], [1.9, -.52, 1.26, .12], [2.2, -.5, 1.44, .2], [3.1, 1.2, -.34, .2], [3.2, 1.2, -.36, .2], [4.2, .38, -.34, 1.1], [5.5, .38, -.34, 1.1], [6, -.02, -.3, 1.05], [7.3, .75, 1.6, .2]];
  function cle(t) { var i = 0; if (t >= CLES[CLES.length - 1][0]) return CLES[CLES.length - 1]; while (CLES[i + 1][0] < t) i++; var a = CLES[i], b = CLES[i + 1], u = MP.doux((t - a[0]) / (b[0] - a[0])); return [t, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, a[3] + (b[3] - a[3]) * u]; }
  MP.mecanisme('feuille', function (m, o, dt, f) { if (f.t < 0) return; f.t += dt; var t = f.t, a, h = m.parId.get(o.mp.piece + '.main'), sr = m.parId.get(o.mp.piece + '.souris'), tas = m.parId.get('tremie.tas'), c0 = o.mp.c0, sx = c0[0] - W / 2;
    if (t < 3.2) a = 0; else if (t < 4.2) a = 90 * MP.doux(t - 3.2); else if (t < 5.6) a = 90 + 1.2 * Math.sin(t * 9) * (t - 4.2) / 1.4; else if (t < 6) a = 90 + 24 * MP.doux((t - 5.6) / .4); else a = Math.min(180, 114 + 66 * Math.pow((t - 6) / 1.1, 2));
    if (a >= 180 && tas && tas.mp.tas.reste > .5) { /* trop de sable : elle n'en reste pas là */ f.fou = (f.fou || 0) + dt; a = 90 + 90 * Math.cos(f.fou * 8); if (Math.floor(f.fou * 8 / 6.283) !== f.coup) { f.coup = Math.floor(f.fou * 8 / 6.283); m._ev('souffle', o.x, o.y, o.z, .8, { id: o.id, dx: -1, dy: .3, dz: 0 }); } }
    var r = a * RAD; MP.mener(m, o, [sx + Math.cos(r) * W / 2, c0[1], c0[2] + Math.sin(r) * W / 2], 0, -a); o.mp.a = a; o.a = a; o.mp.occupe = t < 7.4 || f.fou ? 1 : 0;
    if (a >= 180 && !f.fou && !o.mp.tournee) { o.mp.tournee = o.tournee = 1; m._ev('choc', sx - W / 2, c0[1], c0[2], .6, { id: o.id, matiere: 'papier' }); }
    if (h) { var k = cle(t), hb = h.mp.c0; MP.mener(m, h, [hb[0] - .75 + k[1], hb[1] - 1.6 + k[2], hb[2] - .2 + k[3]], 0); }
    if (sr) { var s0 = sr.mp.c0, u = MP.doux((t - 1.15) / .4) - MP.doux((t - 5) / .6); MP.mener(m, sr, [s0[0] - u * .06, s0[1] + u * .46, s0[2] + u * .16], u * 12); } });

  /* ───── la bibliothèque autour ───── */
  piece('chapitre-rayons', 'Rayonnages', function () {
    var couleurs = ['#8a3a2e', '#2f5a47', '#35577a', '#a87a2e', '#d9c99a'], P = couleurs.map(function () { return []; }), planches = [], k = 0;
    function rangee(x0, x1, y) { planches.push([(x0 + x1) / 2, y - .04, 0, x1 - x0 + .1, .08, .24]); var x = x0 + .06; while (x < x1 - .1) { var w = .09 + (k * 7 % 5) * .025, h = .46 + (k * 11 % 7) * .045, j = (k * 3 + 1) % 5; if (k % 11 === 7) { x += .16; k++; continue; } P[j].push([x + w / 2, y + h / 2, 0, w, h, .18]); x += w + .012; k++; } }
    rangee(-5.9, -2.6, .55); rangee(-5.9, -2.6, 1.6); rangee(-5.9, -3.4, 2.65); rangee(-2.2, -.9, .55);
    var O = P.map(function (p, i) { var cx = 0, cy = 0; p.forEach(function (q) { cx += q[0]; cy += q[1]; }); cx /= p.length; cy /= p.length; return ob('r' + i, 'mp4-rayon', [cx, cy, -.3], p.map(function (q) { var v = q.slice(); v[0] -= cx; v[1] -= cy; return v; }), couleurs[i]); });
    var px = 0, py = 0; planches.forEach(function (q) { px += q[0]; py += q[1]; }); px /= planches.length; py /= planches.length;
    O.push(ob('planches', 'mp4-bois', [px, py, -.33], planches.map(function (q) { var v = q.slice(); v[0] -= px; v[1] -= py; return v; }), '#6b4126'));
    O.push(ob('tiroir', 'mp4-bois', [.25, .34, -.1], [[0, -.2, 0, 1.1, .1, .4], [-.55, 0, 0, .08, .5, .4], [.55, 0, 0, .08, .5, .4], [0, 0, .22, 1.18, .34, .05], boule(0, 0, .27, .16, .1, .08)], '#8a5a32'));
    return { objets: O }; });

  var LX = 4.98, LY = 3.25;
  MP.machines.push({
    id: 'chapitre-deux', nom: 'Chapitre deux', piece: 'bibliotheque', montage: 'mur', decor: 'bibliotheque', tache: 'Tourner une page.',
    mot: 'Lire au lit sans sortir la main de la couverture. Brevet refusé, pages collées.',
    pieces: [
      { id: 'rayons', piece: 'chapitre-rayons', x: 0, y: 0 },
      { id: 'tablette', piece: 'etagere', x: -3.45, y: 4.5, longueur: 4.9, profondeur: .6 },
      { id: 'livres-a', piece: 'chapitre-livres', x: -5.5, y: 4.5, n: 4, rouge: 1 },
      { id: 'livres-b', piece: 'chapitre-livres', x: -4.119, y: 4.5, n: 3, s0: 1.126, ton: 4 },
      { id: 'livres-c', piece: 'chapitre-livres', x: -2.972, y: 4.5, n: 2, s0: 1.23, ton: 1, dico: 1 },
      { id: 'tremie', piece: 'chapitre-tremie', x: -.45, y: 4.3, px: -.82, py: .2 },
      { id: 'auget', piece: 'chapitre-auget', x: -.45, y: 2.95 },
      { id: 'compteur', piece: 'roue-crans', x: 1.12, y: 3.05, dents: 8, compte: 4 },
      { id: 'caisse', piece: 'colonne-sable', x: 2.35, y: 0, hauteur: 1, course: .7, duree: 3.2, verse: 10 },
      { id: 'rail', piece: 'etagere', x: 3.49, y: 1.06, longueur: .94, profondeur: .6 },
      { id: 'echelle', piece: 'chapitre-echelle', x: 4.24, y: 0 },
      { id: 'lutrin', piece: 'chapitre-lutrin', x: LX, y: LY }
    ],
    ficelles: [
      { id: 'encoche', de: 'compteur.doigt', vers: 'caisse.bonde', par: [[1.45, 4.3, 0], [3.3, 4.3, 0]], mou: .03 },
      { id: 'barreau', de: 'echelle.anneau', vers: 'lutrin.main', par: [[3.55, 1.62, 0], [3.55, 5.55, 0], [5.8, 5.55, 0]], mou: .05 }
    ],
    depart: { objet: 'livres-a.1', geste: 'pousser', dx: .8, dy: 0, dz: 0, force: 1 },
    etapes: [
      { objet: 'livres-c.dico', evenement: 'bouge', d: .05, avant: 6, nom: 'La rangée s’abat' },
      { objet: 'tremie.pedale', evenement: 'declenche', avant: 5, suit: 'livres-c.dico', nom: 'Le dictionnaire' },
      { objet: 'compteur.roue', evenement: 'etat', champ: 'n', min: 1, avant: 9, suit: 'auget.auget', nom: 'Clic : un' },
      { objet: 'compteur.roue', evenement: 'etat', champ: 'n', min: 2, avant: 6, suit: 'auget.auget', nom: 'Deux' },
      { objet: 'compteur.roue', evenement: 'etat', champ: 'n', min: 3, avant: 6, suit: 'compteur.roue', nom: 'Trois' },
      { objet: 'compteur.roue', evenement: 'etat', champ: 'n', min: 4, avant: 6, suit: 'compteur.roue', plan: 'gros', nom: 'Quatre' },
      { objet: 'compteur.doigt', evenement: 'came', avant: 3, nom: 'La dent qui manque' },
      { objet: 'caisse.socle', evenement: 'bouge', d: .3, avant: 5, suit: 'caisse.globe', nom: 'Le globe descend' },
      { objet: 'caisse.globe', evenement: 'arrive', zone: { x0: 3.25 }, avant: 8, suit: 'caisse.globe', nom: 'Le globe part' },
      { objet: 'echelle.echelle', evenement: 'bouge', d: .1, avant: 5, suit: 'caisse.globe', nom: 'L’échelle roule' },
      { objet: 'lutrin.main', evenement: 'came', avant: 4, suit: 'lutrin.main', plan: 'moyen', nom: 'Le doigt qui se lèche' },
      { objet: 'lutrin.page', evenement: 'etat', champ: 'a', min: 88, avant: 7, suit: 'lutrin.page', ralenti: .7, plan: 'moyen', nom: 'La page se lève' },
      { objet: 'lutrin.page', evenement: 'etat', champ: 'tournee', min: 1, avant: 6, suit: 'lutrin.page', ralenti: .45, plan: 'moyen', nom: 'Suite au tome 2' }
    ],
    but: [{ type: 'etat', objet: 'lutrin.page', champ: 'tournee', min: 1, texte: 'La page est tournée' }],
    reparer: { manquent: ['livres-b', 'auget'], reserve: { 'chapitre-livres': 1, 'chapitre-auget': 1, 'chapitre-moulin': 1, 'chapitre-seau': 1 }, solutions: [
      { nom: 'À l’identique : l’auget', poses: [{ id: 'livres-b', piece: 'chapitre-livres', x: -4.119, y: 4.5, n: 3, s0: 1.126, ton: 4 }, { id: 'auget', piece: 'chapitre-auget', x: -.45, y: 2.95 }] },
      { nom: 'Une roue : elle compte deux fois plus vite', poses: [{ id: 'livres-b', piece: 'chapitre-livres', x: -4.119, y: 4.5, n: 3, s0: 1.126, ton: 4 }, { id: 'moulin', piece: 'chapitre-moulin', x: -.45, y: 2.95 }] },
      { nom: 'Un seau qui tire la bonde. Plus court, moins beau', poses: [{ id: 'livres-b', piece: 'chapitre-livres', x: -4.119, y: 4.5, n: 3, s0: 1.126, ton: 4 }, { id: 'seau', piece: 'chapitre-seau', x: -.45, y: 2.9 }, { ficelle: { id: 'anse', de: 'seau.anse', vers: 'caisse.bonde', par: [[-.45, 3.9, 0], [3.3, 3.9, 0]], mou: .05 } }] }
    ] },
    saboter: [
      { deplacer: 'tremie', vers: { sable: 14 }, promesse: 'Le sable, c’est comme le sel.' },
      { deplacer: 'echelle', vers: { y: 2.1 }, promesse: 'Elle gênait. Accroche-la plus haut.' },
      { deplacer: 'auget', vers: { x: -1.35 }, promesse: 'Un peu à gauche, pour voir.' }
    ],
    bravo: 'Page 42. Il en reste 311.', ratees: ['La page résiste. C’est un roman russe.', 'Le sable a perdu le fil.']
  });
})();
