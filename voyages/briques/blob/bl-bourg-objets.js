/* Le Blob · Saint-Flocon : ce qu'on peut pousser, avaler (SAINT-FLOCON.md §6), les habitants de carton et l'autorail.
   Chaque objet a son groupe ; les nombreux sont dessinés par instances, leur groupe n'est qu'un repère qu'on déplace. */
(function (R) {
'use strict';
const BL = R.BL, PI = Math.PI;
BL.bourgObjets = (G) => {
  const { A, A2, mLum2, mUni2, mFeu, C, al, K, T, groupe, inst, piece, mMur, mLum, mUni, mOmbre, cad, disque, aiguille } = G, P = BL.bourgPeindre, ton = K.ton;
  const objets = [], familles = {}, compte = {};
  const objet = (genre, t, poids, seuil, x, y, z, ry, extra) => { const o = new T.Group(); o.position.set(x, y, z); o.rotation.y = ry || 0; groupe.add(o); const n = (compte[genre] = (compte[genre] || 0) + 1); const ob = Object.assign({ id: genre + n, genre, groupe: o, taille: t, poids, seuil, x, y, z }, extra); o.userData.objet = ob; objets.push(ob); return ob; };
  /* famille instanciée : géométries partagées (la première peut être teintée par exemplaire) */
  const famille = (genre, liste, parts, teintes, ombre) => { const ms = parts.map(([fn, m]) => { const g = piece(fn).geometry; const o = inst(g, m || mMur, liste.length, ombre !== false); return o; }); if (teintes) liste.forEach((ob, i) => ms[0].setColorAt(i, new T.Color(teintes[i % teintes.length]))); familles[genre] = { ms, liste }; };
  const W = C.blanc, u = { entier: true }, barre = (b, p, q, e, c) => b.barre(p, q, e, W, c), boite = (b, x, y, z, l, h, p, c, r) => b.boite(x, y, z, l, h, p, r || W, c, u);
  const boule = (b, x, y, z, r, c, n) => b.tour(x, y, z, [[0, -r], [r * .75, -r * .65], [r, 0], [r * .75, r * .65], [0, r]], n || 7, W, c);
  const liste = (genre, t, poids, seuil, places, yc) => places.map(([x, z, ry]) => objet(genre, t, poids, seuil, x, yc == null ? t[1] / 2 : yc, z, ry == null ? al() * 6 : ry));

  /* flocons d'avoine : 10 sur le quai et la rue de la Gare */
  const fl = [[-50, -29, 1], [-46.5, -29.6], [-43, -29], [-37, -29.3], [-33, -10.5], [-41, -12], [-47, -8.5], [-52, -11], [-12, -9], [3, -11], [-5, -2], [-4, 8], [-6, 18], [5, 17.5], [20, 19], [26, 16], [31, 2], [32, 14], [42, -8], [54, -9.5], [44, 17], [56, 18], [-40, -20], [-41.5, 2], [-39.5, 27], [-52, 19], [24, 9], [2, 8], [18, -4], [-16, 16]];
  famille('flocon', liste('flocon', [1.1, .4, .9], 1, 30, fl, .7), [[(b) => { for (const [x, y, z, a, c] of [[-.22, -.14, .05, .4, '#ffe8b0'], [.26, -.08, -.14, -.8, '#f0d494'], [.04, .06, .2, 1.9, '#fff4d0']]) { b.pousser(x, y, z, a, .16, .1); const uv = [W.u0 + .002, W.v0 + .002], n = 7; for (let i = 0; i < n; i++) { const t = i / n * 2 * PI, t2 = (i + 1) / n * 2 * PI, P1 = [Math.cos(t) * .46, 0, Math.sin(t) * .28], P2 = [Math.cos(t2) * .46, 0, Math.sin(t2) * .28]; b.tri([[0, .09, 0], P2, P1], [uv, uv, uv], c); b.tri([P1, P2, [0, -.06, 0]], [uv, uv, uv], '#b88c50'); } b.tri([[-.3, .085, 0], [.3, .085, .02], [.0, .095, -.05]], [uv, uv, uv], '#c89858'); b.tirer(); } }, mLum]], null, false);
  famille('biscuit', liste('biscuit', [1.6, .5, 1.6], 1, 30, [[44, -13.5], [6, 18], [21, 15.5], [-42, 15], [-12, 19], [31, -2], [56, 14], [-4, -12]]), [[(b) => { b.tour(0, -.25, 0, [[0, 0], [.75, 0], [.85, .25], [.75, .5], [0, .5]], 9, W, '#d89848'); for (let i = 0; i < 5; i++) boule(b, Math.cos(i * 1.256) * .4, .26, Math.sin(i * 1.256) * .4, .1, '#8c5424', 5); }]]);
  /* le bol de porridge de M. Falot */
  { const ob = objet('porridge', [2.8, 1.5, 2.8], 2, 30, -52, .75, -20.5), m = piece((b) => { b.tour(0, -.75, 0, [[0, 0], [.8, 0], [1.4, 1.3], [1.45, 1.5], [1.2, 1.4]], 14, W, '#3c6cb0'); b.tour(0, -.75, 0, [[1.23, 1.34], [.6, 1.55], [0, 1.6]], 14, W, '#f0dcb0'); barre(b, [.3, .7, .2], [1.6, 1.6, 1], .2, '#c8ccd4'); }); ob.groupe.add(m); m.castShadow = true; }
  /* la cuillère, debout dans la bouche E2 */
  { const ob = objet('cuillere', [1.6, 4.6, .6], 1, 40, 13, 2.2, 18), m = piece((b) => { b.pousser(0, 0, 0, 0, 0, .2); barre(b, [0, -2.3, 0], [0, .9, 0], .38, '#dce4f0'); b.tour(0, 0, 0, [[0, -.1]], 3, W, '#fff'); b.pousser(0, 1.7, 0, 0, PI / 2); b.tour(0, -.15, 0, [[0, 0], [.8, .1], [.85, .3], [.6, .22], [0, .18]], 12, W, '#eef2fc'); b.tirer(); b.tirer(); }, mLum); m.material = mMur; ob.groupe.add(m); m.castShadow = true; }
  /* chapeaux sur leurs têtes de bois, devant la modiste et ailleurs */
  { const l = [[54, 21.6], [56, 21.6], [58, 21.6], [54, 36], [58, 36], [56, 36]].map(([x, z]) => objet('chapeau', [2, 1.3, 2], 1, 60, x, 3.1, z, al() * 6));
    famille('chapeau', l, [[(b) => { b.tour(0, -.6, 0, [[0, 0], [1.1, 0], [1.15, .15], [.65, .25], [.6, 1], [0, 1.15]], 12, W, '#ffffff'); }], [(b) => { b.tour(0, -.4, 0, [[.68, 0], [.66, .3]], 12, W, '#2c2430'); boule(b, .65, -.2, .25, .2, '#e8c040', 5); }]], ['#c83454', '#3454a0', '#e8a830', '#3c8468', '#8444a0', '#e07040']);
    for (const ob of l) { const s = piece((b) => { b.tour(ob.x, 0, ob.z, [[.7, 0], [.18, .3], [.16, 1.8], [.55, 2.1], [.5, 2.6], [0, 2.75]], 8, C.bois, '#d8a874'); }); s.castShadow = true; groupe.add(s); } }
  /* cageots : six de pommes devant l'épicerie, trois de biscuits */
  { const bois = (b) => { for (const s of [-1, 1]) { for (const y of [-.75, -.2, .35]) { boite(b, 0, y, s * .93, 2.05, .4, .14, '#d8a868', C.bois); boite(b, s * .96, y, 0, .14, .4, 1.75, '#c89458', C.bois); } for (const x of [-.95, .95]) boite(b, x, -.75, s * .93, .22, 1.55, .22, '#8c5c30'); } boite(b, 0, -.75, 0, 1.9, .12, 1.8, '#a87840'); };
    famille('cageot', liste('cageot', [2.1, 1.55, 2], 2, 150, [[.8, 21.6, .1], [3, 21.3, -.15], [5.2, 21.7, .05], [8, 21.4, .25], [10.2, 21.7, -.1], [12.4, 21.3, .1], [44.5, -14.5, .1], [46.8, -14.8, -.2], [49, -14.3, .15]], .75), [[bois], [(b) => { for (let i = 0; i < 9; i++) boule(b, (i % 3 - 1) * .58, .55 + (i % 2) * .2, ((i / 3 | 0) - 1) * .55, .37, '#ffffff', 6); }]], null); familles.cageot.ms[1].instanceColor = null; const t = new T.Color(); for (let i = 0; i < 9; i++) familles.cageot.ms[1].setColorAt(i, t.set(i < 6 ? (i % 2 ? '#d8342c' : '#a8b838') : '#d89848')); }
  famille('velo', [[-49.5, 13.6, .1], [-55, 13.8, -.2], [26, -12.8, .05]].map(([x, z, ry]) => objet('velo', [4.2, 2.5, 1], 2, 150, x, 1.3, z, ry)), [[(b) => { for (const x of [-1.35, 1.35]) { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; p.push([x + Math.cos(a) * .95, -.3 + Math.sin(a) * .95, 0]); } p.forEach((q, i) => { barre(b, q, p[(i + 1) % 10], .2, '#24222a'); if (i % 2 === 0) barre(b, [x, -.3, 0], q, .07, '#c8ccd4'); }); } barre(b, [-1.35, -.3, 0], [-.5, .75, 0], .2, '#c8342c'); barre(b, [-.5, .75, 0], [.8, .7, 0], .2, '#c8342c'); barre(b, [.8, .7, 0], [0, -.35, 0], .2, '#c8342c'); barre(b, [0, -.35, 0], [-.5, .75, 0], .2, '#c8342c'); barre(b, [-1.35, -.3, 0], [0, -.35, 0], .16, '#c8342c'); barre(b, [1.35, -.3, 0], [.7, 1.1, 0], .18, '#c8342c'); barre(b, [.7, 1.1, -.35], [.7, 1.1, .35], .18, '#24222a'); boite(b, -.55, .85, 0, .7, .18, .35, '#5c3420'); }]]);
  /* l'horloge sur son pied */
  { const ob = objet('horloge', [3, 3, 1.4], 3, 150, 2, 7, -3), m = piece((b) => { b.pousser(0, 0, 0, 0, PI / 2); b.tour(0, -.6, 0, [[0, 0], [1.5, 0], [1.55, .6], [1.5, 1.2], [0, 1.2]], 20, W, '#2c4a44'); b.tirer(); b.tour(0, 1.45, 0, [[.4, 0], [.15, .35], [0, .9]], 7, W, '#e8c058'); }); m.castShadow = true; const f = piece((b) => disque(b, 0, 0, .63, 1.3, cad), mLum); ob.groupe.add(m, f); for (const [l, e] of [[.8, .14], [.5, .2]]) { const a = aiguille(1.3, l, e); a.position.z = .68 + l * .05; ob.groupe.add(a); } ob.tictac = true; }
  famille('sac', liste('sac', [2.6, 3, 2.2], 3, 150, [[52, -12.3], [56.5, -11.8]]), [[(b) => { b.tour(0, -1.5, 0, [[0, 0], [1.1, .05], [1.35, .9], [1.1, 1.9], [.45, 2.4], [.75, 3], [0, 2.8]], 10, C.crepi, '#d8bc84'); b.tour(0, -1.5, 0, [[.5, 2.33], [.52, 2.55]], 10, W, '#8c3c28'); boite(b, 0, -.9, 1.3, 1.3, .7, .1, '#8c3c28'); }]]);
  /* quatre voitures rondes, sans marque ; la première teinte la caisse */
  { const caisse = (b) => { const prof = [[-3, -.55], [-2.9, .15], [-2.2, .4], [-.9, .5], [1.2, .5], [2.3, .3], [2.95, 0], [3, -.55]]; b.pousser(0, 0, 0, PI / 2); b.prisme(-1.45, 1.45, prof.map(([x, y]) => [x, y]), W, '#ffffff', { pignons: W, couleurPignon: '#ffffff' }); b.tirer(); const toit = [[-1.9, .45], [-1.35, 1.35], [-.5, 1.55], [.5, 1.45], [1.25, .48]]; b.pousser(0, 0, 0, PI / 2); b.prisme(-1.25, 1.25, toit, W, '#ffffff', { pignons: W, couleurPignon: '#ffffff' }); b.tirer(); for (const x of [-2, 2]) for (const s of [-1, 1]) { b.pousser(x, -.6, s * 1.35, 0, PI / 2); b.tour(0, -.3, 0, [[0, 0], [.95, 0], [1, .3], [.95, .6], [0, .6]], 10, W, '#ffffff'); b.tirer(); } };
    const trim = (b) => { for (const x of [-2, 2]) for (const s of [-1, 1]) { b.pousser(x, -.6, s * 1.55, 0, PI / 2); b.tour(0, -.3, 0, [[0, 0], [.75, 0], [.8, .3], [.75, .6], [0, .6]], 10, W, '#1c1a20'); b.tirer(); boule(b, x, -.6, s * 1.9, .32, '#d8dce4', 6); }
      for (const s of [-1, 1]) { for (const [a, c] of [[-1.5, -.25], [.05, 1.0]]) b.quad([a, .55, s * 1.27], [c, .55, s * 1.27], [c - .25, 1.3, s * 1.27], [a + .3, 1.3, s * 1.27], C.fenN, '#cfe0ff'), b.quad([c, .55, s * 1.27], [a, .55, s * 1.27], [a + .3, 1.3, s * 1.27], [c - .25, 1.3, s * 1.27], C.fenN, '#cfe0ff'); boule(b, 2.9, -.1, s * .85, .34, '#fff0b0', 6); boule(b, -2.95, -.1, s * .9, .24, '#d8342c', 6); } boite(b, 3.05, -.6, 0, .25, .25, 2.7, '#d8dce4'); boite(b, -3.05, -.6, 0, .25, .25, 2.7, '#d8dce4'); b.quad([1.3, .5, 1.2], [1.3, .5, -1.2], [.55, 1.42, -1.2], [.55, 1.42, 1.2], C.fenN, '#e0ecff'); };
    famille('voiture', [[-40.5, 6, PI / 2 + .04], [22, 17.5, PI + .03], [43, -10, .02], [-5, 27, -PI / 2]].map(([x, z, ry]) => objet('voiture', [6, 2.8, 3], 4, 600, x, 1.55, z, ry, { pousse: 150 })), [[caisse], [trim]], ['#e86448', '#5cb4a4', '#f0c450', '#8c9cd8']); }
  /* l'enseigne Gruau, sur sa façade, penchée pour se lire */
  { const ob = objet('enseigne', [11, 4, .5], 3, 600, 43.8, 10.6, -14.1, 0), g = G.S.gruau; ob.groupe.rotation.order = 'YXZ'; ob.groupe.rotation.x = -.72; const m = piece((b) => boite(b, 0, -2.15, -.15, 11.35, 4.3, .35, '#8c5c30')), f = piece((b) => b.quad([-5.5, -2, .1], [5.5, -2, .1], [5.5, 2, .1], [-5.5, 2, .1], g, '#f4e8d6'), mLum2); ob.groupe.add(m, f); }

  /* ── les habitants : silhouettes de carton découpé, peintes, sur un socle ── */
  const habitants = [];
  const GENS = [ ['falot', 'M. Falot', 2, '#2c3c6c', '#2c3458', 'casquette', -48.5, -14.6], ['anatole', 'le garde Anatole', 2, '#2c5c48', '#384458', 'kepi', -31.5, -9.5], ['pichon', 'Mme Pichon', 2, '#8c3c6c', '#8c3c6c', 'chignon', -33, 14], ['lachaume', 'le professeur Lachaume', 3, '#e8e4d8', '#6c5c48', 'chauve', 8, -9], ['maire', 'M. le maire', 1, '#2c2830', '#2c2830', 'haut', -13, -11.5], ['dame', 'la dame qui marche', 5, '#c83c48', '#c83c48', 'voile', 19, 12], ['lait', 'le laitier', 3, '#f4f4ee', '#4c6c9c', 'calot', 36, 20], ['mitron', 'le mitron', 4, '#f4ead8', '#b86c48', 'toque', 40, -11] ];
  GENS.forEach(([id, nom, dignite, haut, basc, coiffe, x, z], i) => {
    const robe = id === 'pichon' || id === 'dame', leve = dignite === 1;
    const cell = A2.prendre('hab' + i, 128, 184, (c, w, h) => { c.clearRect(-2, -2, w + 4, h + 4);
      const peau = '#f6c9a0', noir = '#241820', R_ = P.rond, E_ = P.ell, T_ = P.trait, Q = P.poly, B_ = P.rect;
      const forme = (F) => { const k = (x) => F || x;
        T_(c, k('#3c2c30'), 11, [[54, 150], [52, 174]]); T_(c, k('#3c2c30'), 11, [[74, 150], [77, 174]]); E_(c, k(noir), 46, 176, 13, 6); E_(c, k(noir), 84, 176, 13, 6);
        if (id === 'dame') Q(c, k(basc), [[50, 92], [78, 92], [90, 164], [38, 164]]); else if (robe) Q(c, k(basc), [[46, 92], [82, 92], [108, 158], [20, 158]]); else Q(c, k(basc), [[44, 118], [84, 118], [84, 154], [68, 154], [64, 132], [60, 154], [44, 154]]);
        Q(c, k(haut), [[46, 86], [82, 86], [92, 130], [36, 130]]);
        if (id === 'maire') { T_(c, k(haut), 13, [[46, 94], [22, 74], [16, 44]]); T_(c, k(haut), 13, [[82, 94], [106, 74], [112, 44]]); R_(c, k(peau), 16, 40, 9); R_(c, k(peau), 112, 40, 9); }
        else if (id !== 'dame') { T_(c, k(haut), 12, [[46, 94], [30, 114], [32, 128]]); T_(c, k(haut), 12, [[82, 94], [99, 110], [96, 124]]); R_(c, k(peau), 32, 131, 8); R_(c, k(peau), 96, 127, 8); }
        R_(c, k(peau), 64, 60, 30);
        if (id === 'falot') { B_(c, k('#e8342c'), 36, 14, 56, 24); B_(c, k('#1c2448'), 36, 32, 56, 8); E_(c, k(noir), 64, 41, 36, 6); R_(c, k('#f8d050'), 64, 24, 6); T_(c, k('#d8dce4'), 8, [[96, 127], [108, 114]]); R_(c, k('#d8dce4'), 110, 112, 8); }
        else if (id === 'anatole') { Q(c, k('#1c2c54'), [[36, 38], [40, 8], [88, 8], [92, 38]]); B_(c, k('#c8302c'), 38, 26, 52, 8); E_(c, k(noir), 64, 39, 38, 6); R_(c, k('#f8d050'), 64, 18, 6); }
        else if (id === 'pichon') { R_(c, k('#b4a8bc'), 64, 20, 18); E_(c, k('#b4a8bc'), 64, 38, 33, 14); T_(c, k('#c8302c'), 4, [[46, 10], [82, 30]]); T_(c, k('#e4e8f4'), 7, [[96, 128], [108, 44]]); E_(c, k('#e4e8f4'), 110, 32, 13, 19); }
        else if (id === 'maire') { B_(c, k(noir), 44, 0, 40, 36); B_(c, k(noir), 32, 34, 64, 8); B_(c, k('#d83a44'), 44, 24, 40, 7); }
        else if (id === 'lachaume') { for (const [X, Y] of [[34, 38], [30, 52], [94, 38], [98, 52], [42, 30], [86, 30]]) R_(c, k('#e8e6ee'), X, Y, 11); }
        else if (id === 'dame') { E_(c, k('#2c2048'), 64, 36, 40, 10); B_(c, k('#2c2048'), 46, 8, 36, 28); T_(c, k('#f4c040'), 7, [[80, 24], [104, 2]]); E_(c, k('#3ca0a8'), 105, 4, 8, 5); }
        else if (id === 'lait') { E_(c, k('#f8f8f2'), 64, 32, 30, 14); B_(c, k('#c4ccd8'), 90, 122, 22, 34); B_(c, k('#8c94a4'), 94, 112, 14, 12); }
        else { B_(c, k('#fbf8f0'), 46, 14, 36, 22); E_(c, k('#fbf8f0'), 64, 14, 28, 13); }
        if (F) return;
        if (id === 'dame') { T_(c, noir, 3.5, [[47, 56], [52, 59], [58, 56]]); T_(c, noir, 3.5, [[70, 56], [76, 59], [81, 56]]); E_(c, '#e89878', 64, 66, 6, 8); T_(c, '#b4243c', 4, [[58, 80], [70, 80]]); }
        else { R_(c, noir, 52, 56, 4); R_(c, noir, 76, 56, 4); E_(c, '#e89878', 64, 68, 9, 7); R_(c, 'rgba(230,90,90,.4)', 43, 70, 6); R_(c, 'rgba(230,90,90,.4)', 85, 70, 6); }
        if (id === 'falot' || id === 'anatole') { const m_ = id === 'falot' ? '#3c2418' : '#8c5424'; E_(c, m_, 52, 77, 14, 6, .35); E_(c, m_, 76, 77, 14, 6, -.35); for (const Y of [98, 110, 122]) R_(c, '#f8d050', 64, Y, 4); }
        else if (id === 'maire') { E_(c, '#6c2430', 64, 80, 6, 8); T_(c, '#2c4ea0', 9, [[46, 90], [78, 128]]); T_(c, '#f8f4ea', 9, [[54, 88], [84, 124]]); T_(c, '#d8342c', 9, [[62, 87], [89, 119]]); }
        else if (id === 'lachaume') { Q(c, '#f0eef4', [[42, 72], [86, 72], [78, 108], [64, 122], [50, 108]]); E_(c, '#e89878', 64, 68, 9, 7); T_(c, '#a8a4b0', 3, [[64, 82], [64, 106]]); T_(c, '#7c7884', 2.5, [[46, 130], [44, 98]]); T_(c, '#7c7884', 2.5, [[82, 130], [84, 98]]); }
        else if (id !== 'dame') T_(c, '#7c2c30', 3.5, [[57, 80], [64, 83], [71, 80]]);
        if (id === 'pichon') { c.strokeStyle = '#f8f0f4'; c.lineWidth = 6; c.beginPath(); c.moveTo(50, 96); c.lineTo(64, 112); c.lineTo(78, 96); c.stroke(); }
      };
      c.translate(0, 1); for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [3, 3], [-3, -3], [3, -3], [-3, 3]]) { c.save(); c.translate(dx, dy); forme('#f8f0dc'); c.restore(); } forme(null); });
    const ob = objet('habitant', [2.8, 4.2, 1.2], 2, 250, x, 2.1, z, 0, { id: id, nom, dignite });
    const m = piece((b) => { b.pousser(0, -2.1, 0); b.tour(0, 0, 0, [[0, 0], [1.2, 0], [1.1, .35], [0, .36]], 10, A2.cases.bois, '#c89058'); b.pousser(0, .3, 0, 0, -.42); b.quad([-1.7, 0, 0], [1.7, 0, 0], [1.7, 4.9, 0], [-1.7, 4.9, 0], cell); b.tirer(); b.tirer(); }, mUni2); ob.groupe.add(m); habitants.push(ob); ob.phase = al() * 6; ob.x0 = x; });

  /* ── l'autorail rouge et crème (z = −34, un passage par minute) ── */
  const trainObj = objet('wagonnet', [16, 4, 3], 5, 600, -52, 2.7, -34, 0);
  { const cote = A2.prendre('train', 896, 176, (x, w, h) => { K.peinture(x, -2, -2, w + 4, h + 4, '#f6e6b8', al, { angle: 0 }); P.rect(x, '#b41e18', -2, h * .66, w + 4, h); P.rect(x, '#f0c040', 0, h * .63, w, 7); P.rect(x, '#b41e18', -2, -2, w + 4, 10);
      for (let i = 0; i < 6; i++) { const X = 26 + i * 146; P.rect(x, '#6c2418', X - 7, 14, 118, 98); const g = x.createLinearGradient(0, 20, 0, 106); g.addColorStop(0, '#fff0b0'); g.addColorStop(1, '#f4a440'); P.rect(x, g, X, 20, 104, 86);
        const tete = X + 52 + (i % 2 ? 10 : -10); P.ell(x, ['#3c5c8c', '#8c3454', '#3c6c4c'][i % 3], tete, 108, 34, 30); P.rond(x, '#f0bc90', tete, 54, 19); if (i % 3 === 1) { P.rond(x, '#8c4c2c', tete, 36, 11); P.ell(x, '#8c4c2c', tete, 42, 20, 8); } else { P.rect(x, '#3c2c30', tete - 20, 30, 40, 9); P.rect(x, '#3c2c30', tete - 13, 20, 26, 14); }
        if (i % 3 !== 2) { x.save(); x.translate(tete, 80); x.rotate((i % 2 ? .05 : -.06)); P.rect(x, '#fbf8ea', -40, -20, 80, 44); P.rect(x, '#2c2830', -34, -15, 68, 7); for (let k = 0; k < 4; k++) { P.rect(x, '#8c8478', -34, -3 + k * 6, 31, 2.5); P.rect(x, '#8c8478', 3, -3 + k * 6, 31, 2.5); } P.rect(x, '#b8b0a0', -1, -20, 2, 44); x.restore(); P.rond(x, '#f0bc90', tete - 40, 86, 7); P.rond(x, '#f0bc90', tete + 40, 86, 7); } else { P.rond(x, '#241820', tete - 6, 52, 3); P.rond(x, '#241820', tete + 8, 52, 3); }
        P.trait(x, 'rgba(255,255,255,.5)', 6, [[X + 8, 66], [X + 34, 26]]); }
      K.lettres(x, 'SAINT-FLOCON - LE PÉRIGORD', w / 2, h * .83, 28, '#fbeab4', { max: w - 40 }); });
    const nez = A2.prendre('nez', 224, 240, (x, w, h) => { K.peinture(x, -2, -2, w + 4, h + 4, '#f6e6b8', al, { angle: 0 }); P.rect(x, '#b41e18', -2, h * .58, w + 4, h); P.rect(x, '#f0c040', 0, h * .55, w, 8); P.rect(x, '#b41e18', -2, -2, w + 4, 16);
      for (const X of [14, 118]) { P.rect(x, '#5c241c', X - 6, 24, 104, 96); const g = x.createLinearGradient(0, 30, 0, 114); g.addColorStop(0, '#fff0b0'); g.addColorStop(1, '#f4a440'); P.rect(x, g, X, 30, 92, 84); P.trait(x, 'rgba(255,255,255,.55)', 6, [[X + 10, 70], [X + 34, 36]]); }
      P.ell(x, '#2c3c6c', 62, 114, 30, 26); P.rond(x, '#f0bc90', 62, 74, 17); P.rect(x, '#1c2448', 42, 50, 40, 13); P.rect(x, '#e8342c', 46, 42, 32, 10); P.rond(x, '#241820', 56, 74, 3); P.rond(x, '#241820', 69, 74, 3); P.trait(x, '#3c2418', 6, [[52, 84], [72, 84]]);
      P.rect(x, '#fbf8ea', 140, 74, 50, 36); P.rect(x, '#2c2830', 144, 79, 42, 5); for (let k = 0; k < 3; k++) P.rect(x, '#8c8478', 144, 89 + k * 6, 42, 2.5); P.rond(x, '#f0bc90', 165, 62, 14);
      K.lettres(x, 'PÉRIGORD', w / 2, h * .66, 22, '#fbeab4', { max: w - 40 }); });
    const corps = piece((b) => { b.quad([-7, -1.4, 1.5], [7, -1.4, 1.5], [7, 1.4, 1.5], [-7, 1.4, 1.5], cote); b.quad([7, -1.4, -1.5], [-7, -1.4, -1.5], [-7, 1.4, -1.5], [7, 1.4, -1.5], cote);
      for (const s of [-1, 1]) { const x = s * 7.9; if (s > 0) b.quad([x, -1.4, 1.35], [x, -1.4, -1.35], [x, 1.4, -1.35], [x, 1.4, 1.35], nez); else b.quad([x, -1.4, -1.35], [x, -1.4, 1.35], [x, 1.4, 1.35], [x, 1.4, -1.35], nez);
        for (const z of [-1, 1]) { const a = [[s * 7, -1.4, z * 1.5], [s * 7.9, -1.4, z * 1.35], [s * 7.9, 1.4, z * 1.35], [s * 7, 1.4, z * 1.5]]; if (s * z > 0) b.quad(a[0], a[1], a[2], a[3], A2.cases.blanc, '#c8342c'); else b.quad(a[1], a[0], a[3], a[2], A2.cases.blanc, '#c8342c'); } } }, mLum2);
    const fer = piece((b) => { b.prisme(-8.05, 8.05, [[-1.65, 1.35], [-1.2, 1.9], [0, 2.1], [1.2, 1.9], [1.65, 1.35]], W, '#a8261c', { pignons: W }); for (const x of [-4, 0, 4]) boite(b, x, 1.95, 0, 1.6, .35, 1.2, '#d8d4c4'); boite(b, 0, -1.9, 0, 15.6, .55, 2.5, '#2c2830');
      for (const s of [-1, 1]) { boite(b, s * 8.15, -1.95, 0, .35, .55, 3.1, '#3c3844'); for (const z of [-1.05, 1.05]) { barre(b, [s * 8.2, -1.7, z], [s * 8.75, -1.7, z], .28, '#8c909c'); b.pousser(s * 8.82, -1.7, z, 0, 0, PI / 2); b.tour(0, -.1, 0, [[0, 0], [.42, 0], [.42, .2], [0, .2]], 10, W, '#c4c8d4'); b.tirer(); boule(b, s * 7.98, -1.02, z * 1.02, .3, '#fff8d0', 8); } boule(b, s * 7.75, 2.05, 0, .26, '#fff8d0', 8); }
      for (const x of [-5.6, -3.6, 3.6, 5.6]) for (const z of [-1.35, 1.35]) { b.pousser(x, -1.75, z, 0, PI / 2); b.tour(0, -.18, 0, [[0, 0], [.6, 0], [.6, .36], [0, .36]], 10, W, '#4c4854'); b.tirer(); } });
    const feux = piece((b) => { for (const s of [-1, 1]) for (const z of [-1, 1]) { const x = s * 8.3; b.pousser(x, -1.02, z * 1.02, s * PI / 2); b.quad([-1.3, -1.3, 0], [1.3, -1.3, 0], [1.3, 1.3, 0], [-1.3, 1.3, 0], C.halo, '#c89040'); b.tirer(); } }, mFeu);
    trainObj.groupe.add(corps, fer, feux); }
  const train = { objet: trainObj, x: -52, visible: true, etat: 'gare', auto: true };

  /* ── ombres de contact des choses qui bougent ── */
  const om = inst(piece((b) => b.quad([-1, 0, 1], [1, 0, 1], [1, 0, -1], [-1, 0, -1], C.halo)).geometry, mOmbre, objets.length); om.receiveShadow = false; om.renderOrder = 1; groupe.remove(om);
  const m4 = new T.Matrix4(), v = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
  const vus = new Float32Array(objets.length * 7); let remue = true;
  const pas = (t) => {
    if (train.auto) { const c = t % 60; let x = -52, vis = true, etat = 'gare';
      if (c > 8 && c < 20) { const k = c - 8; x = -52 + (k < 3 ? k * k * 2 : 18 + (k - 3) * 12); etat = 'roule'; vis = x < 72; } else if (c >= 20 && c < 48) { vis = false; etat = 'parti'; } else if (c >= 48) { const k = 60 - c; x = -52 - (k < 3 ? k * k * 2 : 18 + (k - 3) * 12); etat = 'arrive'; vis = x > -76; }
      train.x = x; train.visible = vis; train.etat = etat; trainObj.groupe.position.x = x; trainObj.groupe.position.y = 2.7 + (etat === 'gare' ? 0 : Math.sin(t * 22) * .04); trainObj.groupe.visible = vis; }
    for (const h of habitants) { const g = h.groupe; if (h.libre === false) continue; const k = t * (h.dignite === 5 ? 3 : 6) + h.phase, repos = Math.sin(t * .35 + h.phase * 3) < (h.dignite === 1 ? -.6 : .2); g.position.y = 2.1 + (repos || h.dignite === 5 ? 0 : Math.abs(Math.sin(k)) * .8); g.rotation.z = repos ? 0 : Math.sin(k) * .09; if (h.dignite === 5) g.position.x = h.x0 + Math.sin(t * .22) * 4; else if (!repos) g.position.x = h.x0 + Math.sin(t * .7 + h.phase) * 1.2; }
    objets.forEach((o, i) => { const g = o.groupe, p = g.position; const k = g.visible ? 1 : 0; const a = [p.x, p.y, p.z, g.quaternion.x, g.quaternion.y, g.quaternion.z, k + g.scale.x * 2];
      if (o.genre !== 'habitant' && o.genre !== 'wagonnet') for (let j = 0; j < 7; j++) if (Math.abs(a[j] - vus[i * 7 + j]) > .01) { remue = true; vus[i * 7 + j] = a[j]; }
      o.x = p.x; o.y = p.y; o.z = p.z;
      const sol = p.x > -29 && p.x < -19 ? -1 : 0, haut = Math.max(0, p.y - o.taille[1] / 2 - sol); let l = o.taille[0] * .75, lp = Math.max(o.taille[2] * .85, o.taille[0] * .45); const f = k / (1 + haut * .25);
      e.set(0, g.rotation.y, 0); if (o.genre === 'enseigne' || o.genre === 'horloge' || (o.genre === 'chapeau' && haut > 1)) l = lp = 0;
      om.setMatrixAt(i, m4.compose(v.set(p.x, sol + .09, p.z), q.setFromEuler(e), s.set(l * f, 1, lp * f))); });
    om.instanceMatrix.needsUpdate = true;
    for (const k in familles) { const { ms, liste } = familles[k]; liste.forEach((o, i) => { const g = o.groupe; g.updateMatrix(); const m = g.visible ? g.matrix : m4.makeScale(0, 0, 0); for (const x of ms) x.setMatrixAt(i, m); }); for (const x of ms) x.instanceMatrix.needsUpdate = true; }
  };
  return { objets, habitants, train, pas, ombres: om, bouge() { const r = remue; remue = false; return r; } };
};
})(typeof window !== 'undefined' ? window : globalThis);
