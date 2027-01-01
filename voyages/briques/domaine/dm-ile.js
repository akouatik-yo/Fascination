/* Le domaine — l'île, la mer, le dehors du manoir et les six lieux de plein air, en volumes simples.
   Repère de plans.js : x est, y SUD, h hauteur. La mer est à h = -30, le plateau du manoir à 0. */
(function () {
  'use strict';
  const DM = window.DM, T = window.THREE, MER = -30, FOND = -34;

  /* ---------- le relief : une seule fonction, faite de plates-formes et de rampes ---------- */
  /* plate-forme : [hauteur, pente des bords, contour] ; rampe : [pente, demi-largeur, [x, y, h], [x, y, h]] */
  const ZONES = [
    /* plateau du manoir : falaises à l'ouest, au nord et au sud-ouest */
    [-.4, 4, [[-65, -33], [-46, -38], [40, -38], [58, -24], [63, -6], [62, 12], [56, 22], [44, 30], [-2, 30], [-8, 24], [-60, 24], [-65, 10]]],
    /* jardins en terrasses, au sud-est (rien à l'ouest de x = 8 : le salon voit la mer) */
    [-8, 3, [[11, 53], [40, 53], [40, 76], [11, 76]]],
    [-13, 3, [[23, 82], [68, 82], [68, 130], [23, 130]]],
    [-20, 2, [[40, 134], [76, 134], [76, 156], [40, 156]]],
    /* l'épaisseur de l'arc : des replats bas, hors de la vue du salon (au sud-ouest) et de la bibliothèque (au nord) */
    [-24.5, 1.4, [[16, 34], [60, 30], [80, 50], [82, 90], [100, 118], [106, 150], [82, 176], [46, 180], [30, 154], [15, 100], [15, 60]]],
    [-21, 1.2, [[-66, -40], [-66, 14], [-94, 12], [-122, -26], [-132, -84], [-116, -124], [-76, -66]]],
    [-26.2, 1.2, [[-70, -46], [-10, -50], [52, -48], [80, -42], [94, -64], [52, -74], [-18, -72], [-70, -72]]],
    [-27.6, .8, [[60, -34], [82, -74], [112, -82], [146, -72], [112, -50], [96, -20], [68, 0]]],
    /* plage de l'est, grève au pied de la falaise nord (cachée des fenêtres) */
    [-28.8, 1, [[84, -44], [106, -30], [104, 60], [100, 130], [78, 166], [68, 40], [66, -30]]],
    [-28.6, 1.5, [[-52, -47], [-10, -49], [60, -47], [86, -42], [96, -60], [54, -67], [-20, -66], [-52, -62]]],
    /* bois tordu, au nord-ouest */
    [-14, 1.6, [[-112, -78], [-70, -68], [-50, -84], [-48, -128], [-72, -148], [-108, -140], [-122, -108]]],
    /* dunes et marais, au nord-est (à plus de 47 degrés vus de la bibliothèque) */
    [-26, .6, [[114, -118], [152, -128], [176, -102], [156, -68], [108, -56], [88, -74], [96, -96]]],
    [-29.4, .8, [[152, -100], [205, -114], [242, -86], [236, -50], [196, -34], [160, -56]]],
    /* rochers du phare et du hangar, bras du sud */
    [-28.4, 1.2, DM.cercle(255, 154, 9, 12)],
    [-28.4, 1.2, [[190, 168], [216, 168], [216, 184], [190, 184]]],
    /* fond clair du lagon */
    [-31.6, .25, [[104, -30], [190, -45], [220, 0], [224, 100], [196, 140], [112, 130]]],
  ];
  const RAMPES = [
    [3, 6, [3, 31, -.4], [19, 56, -8]],            /* grand escalier */
    [3, 4, [28, 72, -8], [34, 85, -13]],
    [2.5, 4, [50, 127, -13], [54, 137, -20]],
    [1.5, 5, [68, 148, -20], [100, 162, -28.4]],
    [.8, 14, [80, 150, -28.5], [118, 160, -28.5]],
    [.8, 11, [118, 160, -28.5], [158, 167, -28.5]],
    [1, 4.5, [100, 162, -28.4], [172, 168, -28.4]],
    [3, 4, [-61, -30, -.4], [-72, -76, -14]],      /* corniche de l'ouest vers le bois */
    [2, 3, [-54, -82, -14], [-48, -53, -28.6]],    /* du bois à la grève */
    [1, 11, [70, -55, -28.6], [96, -80, -26]],     /* de la grève aux dunes */
    [1, 12, [96, -80, -26], [90, -36, -28.8]],      /* des dunes à la plage */
    [1, 6, [140, -90, -26], [172, -78, -29.4]],
  ];
  /* bosses des dunes : [x, y, rayon, hauteur] */
  const BOSSES = [[112, -104, 13, 4], [142, -110, 16, 5], [148, -90, 10, 3], [108, -82, 9, 2.5]];
  const dedans = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
  const segment = (a, b, x, y) => { const u = b[0] - a[0], v = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v))); return [Math.hypot(x - a[0] - u * k, y - a[1] - v * k), k]; };
  DM.hauteur = (x, y) => {
    let h = FOND;
    for (const [z, pente, p] of ZONES) {
      if (z <= h) continue;
      let d = 0; if (!dedans(p, x, y)) { d = 1e9; for (let i = 0; i < p.length; i++) d = Math.min(d, segment(p[i], p[(i + 1) % p.length], x, y)[0]); }
      h = Math.max(h, z - pente * d);
    }
    for (const [pente, l, a, b] of RAMPES) { const [d, k] = segment(a, b, x, y); h = Math.max(h, a[2] + (b[2] - a[2]) * k - pente * Math.max(0, d - l)); }
    let b = 0; for (const [cx, cy, r, e] of BOSSES) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) b = Math.max(b, e * (1 - d * d) ** 2); }
    return h + b;
  };
  /* les planchers posés sur le terrain ou sur l'eau : [dessus, contour] */
  const PARVIS = [[-4, 18], [44, 18], [44, 31], [-4, 31]];
  const QUAI = [[170, 165], [247, 153], [248, 159], [171, 171]];
  const PONTON = DM.octogone(172, 52, 9), PLANCHE = DM.rect(96, 50.5, 34, 3), AFFUT = DM.rect(195, -81, 9, 7);
  const PLANCHERS = [[0, PARVIS], [-28, QUAI], [-28, DM.cercle(255, 154, 9, 12)], [-28, DM.rect(190, 168, 26, 16)], [-29, PONTON], [-28.8, PLANCHE], [-28, AFFUT]];
  const sol = DM.sol = (x, y) => { let h = DM.hauteur(x, y); for (const [z, p] of PLANCHERS) if (z > h && dedans(p, x, y)) h = z; return h; };

  /* ---------- outils ---------- */
  const az = (a, b) => (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI + 360) % 360;
  /* vue : posée à 1,70 m du sol, tournée vers une cible [x, y, h] */
  const vue = (id, nom, [x, y], c, champ = 42, haut = 1.7) => { const h = sol(x, y) + haut; return { id, nom, pos: [x, y, h], az: Math.round(az([x, y], c)), el: Math.round(Math.atan2(c[2] - h, Math.hypot(c[0] - x, c[1] - y)) * 180 / Math.PI), champ }; };
  const pas = (vers, nom, x, y, de, secret = false) => ({ vers, nom, pos: [x, y, sol(x, y)], de, secret });
  const mod = (id, x, y, vers, taille = 1.6, h) => ({ id, pos: [x, y, h === undefined ? sol(x, y) : h], taille, az: Math.round(az([x, y], vers)) });
  const ILE = ['jetee', 'lagon', 'dunes', 'marais', 'bois', 'jardins'];
  const dehors = (id, d) => DM.lieu(id, Object.assign({ ciel: true, voir: ['ile', 'dehors', ...ILE.filter((i) => i !== id)] }, d));
  const plancher = (V, h, pts, e, o) => V.dalle(pts, h - e, e, o);
  const barque = (V, x, y, tour = 0) => { V.boite(x, y, MER - .1, 4.2, 1.7, .6, { mat: 'bois', tour }); const a = tour * Math.PI / 180; V.boite(x + 1.9 * Math.cos(a), y + 1.9 * Math.sin(a), MER + .5, .3, .3, .5, { mat: 'or' }); };
  /* boule à peu de faces : le bois en a beaucoup */
  const boule = (V, x, y, h, r, mat) => V.pose(new T.SphereGeometry(r, 9, 6), x, y, h, { mat, aretes: false });
  let graine = 7; const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

  /* ---------- terrain et mer ---------- */
  DM.lieu('ile', {
    ciel: true,
    batir(V) {
      const PAS = 4, tri = {}, H = new Map();
      const h = (x, y) => { const k = x + ',' + y; if (!H.has(k)) H.set(k, DM.hauteur(x, y)); return H.get(k); };
      const face = (a, b, c) => {
        if (Math.max(a[2], b[2], c[2]) <= FOND + .01) return;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], plat = Math.abs(n[2]) / Math.hypot(...n);
        const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
        const mat = plat < .66 ? 'pierre' : z < -26.5 || (x > 80 && y < -60) ? 'sable' : 'herbe';
        (tri[mat] = tri[mat] || []).push(a[0], a[2], a[1], b[0], b[2], b[1], c[0], c[2], c[1]);
      };
      for (let x = -140; x < 280; x += PAS) for (let y = -168; y < 200; y += PAS) {
        const p = [[x, y], [x, y + PAS], [x + PAS, y + PAS], [x + PAS, y]].map(([a, b]) => [a, b, h(a, b)]);
        face(p[0], p[1], p[2]); face(p[0], p[2], p[3]);
      }
      for (const mat in tri) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tri[mat], 3)); V.pose(g, 0, 0, 0, { mat, aretes: false }); }
      V.boite(0, 0, FOND - 1.2, 2400, 2400, .2, { mat: 'bleu', aretes: false });
      V.boite(0, 0, MER - .02, 2400, 2400, .02, { mat: 'eau', aretes: false });
    },
  });

  /* ---------- le dehors du manoir ---------- */
  DM.lieu('dehors', {
    ciel: true,
    batir(V) {
      const or = { mat: 'or' }, mur = { mat: 'carton' };
      /* fenêtre sur une façade : face 's' ou 'n' (le long de x), 'e' ou 'o' (le long de y) ; ogive */
      const fen = (face, x, y, h, l = 1.3, e = 2.4) => { const ns = face === 's' || face === 'n'; V.boite(x, y, h, ns ? l : .15, ns ? .15 : l, e, or); V.rond(x, y, h + e, l / 2, l * .7, { r2: 0, cotes: 4, mat: 'or' }); };
      const corps = (x, y, l, p, h, e, faite, ns) => { V.boite(x + l / 2, y + p / 2, h, l, p, e, mur); if (faite) V.toit(x + l / 2, y + p / 2, h + e, l + .8, p + .8, faite, { ns }); };
      /* un volume d'après un contour */
      const bloc = (pts, h0, h1, mat = 'carton') => V.dalle(pts, h0, h1 - h0, { mat });
      /* toit à la Mansart au-dessus des combles : presque droit, puis le faîte */
      const mansarde = (x0, x1) => V.pose(new T.ExtrudeGeometry(new T.Shape([[-7.6, 0], [7.6, 0], [7.15, 4.3], [0, 7], [-7.15, 4.3]].map((q) => new T.Vector2(...q))), { depth: x1 - x0, bevelEnabled: false }).translate(0, 0, (x0 - x1) / 2).rotateY(Math.PI / 2), (x0 + x1) / 2, 2, 23.2, { mat: 'toit' });
      /* aile ouest (salon, salle de jeu, combles) */
      corps(-27, -5, 20, 14, 0, 23.2); mansarde(-27.4, -5.6);
      bloc([[-12, -4.9], [-7.2, -11.9], [7.2, -11.9], [12, -4.9]], 20.8, 27.4, 'toit');     /* les combles passent au nord du tambour */
      for (const x of [-24, -20, -16, -12]) { fen('s', x, 9.08, 2); fen('s', x, 9.08, 14); }
      /* corps central : le tambour du hall dépasse des combles ; lanterne au faîte ; deux pignons */
      bloc(DM.octogone(0, 0, 10.8), 0, 26.8);
      V.rond(0, 0, 26.8, 11.2, 8, { r2: 1.4, cotes: 8, mat: 'toit', tour: 22.5 });
      V.rond(0, 0, 34.8, 1.5, 2.4, { cotes: 8, mat: 'or' }); V.rond(0, 0, 37.2, 2, 2.4, { r2: 0, cotes: 8, mat: 'toit' });
      for (const x of [-7.6, 7.6]) { corps(x - 2.6, 5, 5.2, 7, 0, 19, 6, true); fen('s', x, 12.1, 3, 2, 4); fen('s', x, 12.1, 12, 2, 3); }
      /* aile est (salle à manger, cuisine, couloir, chambres, combles) */
      corps(7, -5, 33.2, 14.2, 12.6, 10.6); mansarde(5.6, 40.4); V.boite(17, 2, 0, 20, 14, 12.6, mur);
      corps(9, -21, 18, 16, 0, 21, 6, true);
      for (const x of [12, 16]) { fen('s', x, 9.28, 2); fen('s', x, 9.28, 14); }
      for (const x of [12, 16.5, 21, 25]) { fen('n', x, -21.08, 2); fen('n', x, -21.08, 14); }
      bloc([[27, -21.1], [29.2, -21.1], [29.2, -5], [27, -5]], 12.6, 21);
      bloc([[29, -21.2], [40.2, -18.1], [40.2, -5], [29, -5]], 12.6, 21);      /* la chambre qui ment, en porte-à-faux */
      V.toit(34.6, -12, 21, 11.4, 14, 3.6, { ns: true });
      V.rond(38, -16, -.4, .6, 13, { mat: 'sombre', cotes: 8 });
      for (const x of [31, 35, 38]) fen('s', x, 9.28, 15, 1.2, 2.2);
      fen('e', 40.28, -14, 15); fen('e', 40.28, 2, 15);
      /* les petits couloirs entre les pièces */
      bloc([[6, -6.2], [7.4, -4.9], [9.2, -7], [9.2, -9.1]], 0, 3.4);
      bloc([[-12.4, -8.4], [-10.4, -10.4], [-3.9, -8.2], [-5.8, -6.2]], 0, 3.8);
      bloc(DM.rect(-31.2, -4.5, 4.4, 3.2), 0, 4);
      /* ta chambre, en encorbellement au sud */
      V.rond(30, 12.3, 9.8, 2, 2.8, { r2: 6.2, cotes: 16, mat: 'sombre' }); V.rond(30, 12.3, 12.4, 6.2, 6.8, { cotes: 16, mat: 'carton' }); V.rond(30, 12.3, 19.2, 6.8, 5.4, { r2: 0, cotes: 16, mat: 'toit' });
      for (const [x, y] of [[26, 17], [30, 18.5], [34, 17]]) fen('s', x, y, 14.4);
      /* galerie des portraits sur arcades, terrasse de l'orage au-dessus */
      corps(-8, -21, 17, 12, 12.6, 8.4);
      for (const x of [-7, 0, 8]) V.boite(x, -20, -.4, 1.2, 1.2, 13, mur);
      V.boite(-1, -16.8, 21, 12, 8.4, .3, { mat: 'sol' }); V.boite(-1, -20.8, 21.5, 12, .4, 1.2, mur);
      for (const x of [-5, -1, 3]) fen('n', x, -21.08, 15);
      /* tour de l'horloge au-dessus du porche */
      for (const x of [-5.5, 5.5]) V.boite(x, 14, 0, 1.2, 10, 9.4, mur);
      V.boite(0, 14.95, 8.8, 12.3, 11.4, 24.2, mur); V.rond(0, 14.95, 33, 9.2, 14, { r2: 0, cotes: 4, mat: 'toit', tour: 45 }); V.rond(0, 14.9, 47, .12, 4, { mat: 'or' });
      for (const [r, y, m] of [[4, 20.5, 'or'], [3.4, 20.6, 'carton']]) V.pose(new T.CylinderGeometry(r, r, .2, 28).rotateX(Math.PI / 2), 0, y + .25, 26, { mat: m });
      V.boite(0, 21, 26, .25, .1, 2.6, { mat: 'sombre' }); V.boite(.9, 21, 25.88, 2, .1, .25, { mat: 'sombre' });
      V.toit(0, 20.4, 8.8, 7, 1.4, 3, { ns: true }); fen('s', -2.5, 20.7, 13, 1.2, 3); fen('s', 2.5, 20.7, 13, 1.2, 3);
      /* tour de la bibliothèque et coupole de cuivre */
      V.rond(-18, -16, 0, 10.9, 21, { cotes: 24, mat: 'carton' }); V.rond(-18, -16, 21, 10.9, 4.4, { cotes: 24 }); V.rond(-18, -16, 25.4, 11.3, .5, { cotes: 24, mat: 'sombre' });
      V.pose(new T.SphereGeometry(10.8, 24, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, .68, 1), -18, -16, 25.6, { mat: 'vert' });
      V.pose(new T.CylinderGeometry(.9, 1.2, 9, 12).rotateX(-1), -18, -9, 33, { mat: 'or' });
      for (let a = 22.5; a < 360; a += 45) { const r = a * Math.PI / 180, x = -18 + 10.92 * Math.sin(r), y = -16 - 10.92 * Math.cos(r); for (const h of [2, 9]) V.boite(x, y, h, 1.3, .15, 5, { mat: 'or', tour: a }); }
      /* cathédrale : nef, toit aigu, rosace au sud, chevet au nord */
      bloc([[-48.2, 14.2], [-48.2, -20], [-46.2, -26.2], [-39.5, -30.3], [-32.8, -26.2], [-30.8, -20], [-30.8, 14.2]], 0, 13.2);
      V.toit(-39.5, -3, 13.2, 17.8, 34.6, 7.5, { ns: true });
      V.rond(-39.5, -20.3, 13.2, 8.6, 7.4, { r2: 0, cotes: 12, mat: 'toit' });
      for (const [r, y, m] of [[3.6, 14.4, 'or'], [1.1, 14.5, 'violet']]) V.pose(new T.CylinderGeometry(r, r, .2, 24).rotateX(Math.PI / 2), -39.5, y, 12, { mat: m });
      V.boite(-39.5, 14.3, 0, 3.4, .2, 5, { mat: 'bois' });
      for (const y of [-16, -10, -4, 2, 8]) { fen('o', -48.28, y, 3, 1.8, 7); fen('e', -30.72, y, 4.5, 1.6, 5); }
      V.boite(-31, 14, 0, 2, 2, 19, mur); V.rond(-31, 14, 19, 1.6, 6, { r2: 0, cotes: 8, mat: 'toit' });
      /* tour de la foudre et sa passerelle */
      V.rond(-52, 18, -.4, 5.8, 31.6, { cotes: 16 }); V.rond(-52, 18, 31.2, 6.4, 1.2, { cotes: 16, mat: 'sombre' }); V.rond(-52, 18, 32.4, .3, 4, { mat: 'sombre' }); V.boule(-52, 18, 37.4, 1.4, { mat: 'violet' });
      for (const h of [6, 16, 24]) fen('s', -52, 23.8, h, 1.1, 2.4);
      bloc([[-27, 4], [-27, 7], [-45.9, 16.8], [-47.2, 14.4]], 20.7, 21, 'bois');
      /* grande verrière à l'est : verre */
      const verre = { mat: 'verre' };
      V.boite(36.5, -1.5, 0, 19.2, 21.2, 10.4, verre); V.rond(46, -1.5, 0, 10.8, 10.4, { cotes: 24, mat: 'verre' });
      V.dome(48, -1.5, 10.4, 9, verre);
      for (const x of [30, 34, 38, 42, 46]) { V.boite(x, 9.15, 0, .25, .25, 10.4, { mat: 'sombre' }); V.boite(x, -12.15, 0, .25, .25, 10.4, { mat: 'sombre' }); }
      /* cheminées et tourelles */
      for (const [x, y] of [[-23, 2], [20, -13]]) V.boite(x, y, 24, 1.6, 1.6, 8, { mat: 'pierre' });
      for (const [x, y] of [[-9, 9], [9, 9], [27, -21]]) { V.rond(x, y, 0, 1.5, 24, { cotes: 8 }); V.rond(x, y, 24, 2.1, 7, { r2: 0, cotes: 8, mat: 'toit' }); }
      /* le porche : la porte au fond */
      V.boite(0, 9.6, 0, 3.4, .2, 5, { mat: 'or' });
    },
  });

  /* ---------- la jetée et le phare : l'arrivée ---------- */
  dehors('jetee', {
    sol: -28,
    batir(V) {
      plancher(V, -28, QUAI, .8, { mat: 'pierre' });
      for (let i = 0; i < 8; i++) V.boite(176 + i * 9.5, 167.2 - i * 1.48, -34, 2.4, 5, 5.2, { mat: 'pierre', tour: -9 });
      for (let i = 0; i < 5; i++) { const x = 180 + i * 12, y = 169.4 - i * 1.87; V.rond(x, y, -28, .08, 2.4, { mat: 'sombre', cotes: 6 }); V.boule(x, y, -25.4, .3, { mat: 'feu' }); }
      plancher(V, -28, DM.cercle(255, 154, 9, 12), 1, { mat: 'pierre' });
      V.rond(256, 153, -28, 3.2, 17, { r2: 2.2, mat: 'carton', cotes: 14 }); V.rond(256, 153, -11, 3, .5, { mat: 'sombre' }); V.rond(256, 153, -10.5, 1.8, 2.6, { mat: 'or', cotes: 10 }); V.rond(256, 153, -7.9, 2.6, 2.6, { r2: 0, mat: 'rouge' });
      /* hangar à bateaux et son bassin d'essai */
      plancher(V, -28, DM.rect(190, 168, 26, 16), 1, { mat: 'sol' });
      V.boite(199, 178.5, -28, 15, 8, 4, { mat: 'bois' }); V.toit(199, 178.5, -24, 16, 9, 3);
      V.boite(203, 172, -28, 18, 2.6, .8, { mat: 'sombre' }); V.boite(203, 172, -27.3, 17, 1.8, .15, { mat: 'eau', aretes: false });
      /* cale et sous-marin rond */
      V.boule(227, 166, -29.4, 2, { mat: 'or' }); V.rond(227, 166, -28, .8, 1.1, { mat: 'sombre' });
      barque(V, 241, 164, -9); barque(V, 206, 163, -9);
      V.personne(234, 155.5, -28);
    },
    vues: [
      vue('arrivee', 'Au bout de la jetée', [247, 156], [30, 70, -22], 31, 3),
      vue('quai', 'Le quai', [223, 157.5], [176, 168, -27], 45),
      vue('hangar', 'Le hangar à bateaux', [210, 164.5], [197, 176, -26.5], 45, 3),
      vue('cale', 'La cale du sous-marin', [220, 159.5], [229, 165.5, -28.6], 45, 2.2),
      vue('phare', 'Au pied du phare', [238, 157], [256, 153, -21], 45),
    ],
    passages: [
      pas('jardins/bas', 'Vers les jardins', 178, 167.5, ['arrivee', 'quai']),
      pas('caves', 'Le tunnel de verre', 221, 159, ['cale', 'quai'], true),
    ],
    modules: [mod('phare', 251, 155, [238, 157], 2), mod('eau', 203, 169.5, [210, 164.5], 1.6), mod('abysses', 226, 160.5, [220, 159.5], 1.6)],
  });

  /* ---------- le lagon ---------- */
  dehors('lagon', {
    sol: -29,
    batir(V) {
      plancher(V, -29, PONTON, .6, { mat: 'bois' }); V.rond(172, 52, -33, .8, 3.4, { mat: 'sombre' });
      plancher(V, -28.8, PLANCHE, .25, { mat: 'bois' });
      for (const x of [100, 112, 124]) V.boite(x, 52, -33, .4, 3, 4, { mat: 'sombre' });
      for (const [x, y] of [[176, 47], [178, 50], [177, 55]]) V.rond(x, y, -29, .5, 1.6, { mat: 'rouge', cotes: 10 });
      V.boite(167, 56, -29, 2, 1.4, 1, { mat: 'sombre' });
      barque(V, 133, 55, 20); barque(V, 161.5, 52, 90);
      V.rond(140, 20, -31.3, 2.2, .2, { mat: 'verre' }); /* la trappe de verre, au fond */
      V.personne(99, 51, -28.8); V.personne(169, 48, -29);
    },
    vues: [
      vue('rive', 'La rive', [94, 49], [172, 52, -28], 45, 2.2),
      vue('ponton', 'Le ponton de l’artificier', [166, 49], [180, 53, -28.4], 48, 2),
      vue('barque', 'En barque', [133, 55], [20, 0, -6], 42, -28.4 - sol(133, 55)),
    ],
    passages: [
      pas('jardins/rucher', 'Vers les jardins', 91, 55, ['rive']),
      pas('dunes/plage', 'Vers les dunes', 95, 38, ['rive']),
      pas('salle-de-bains', 'Le siphon', 128, 51.5, ['barque'], true),
    ],
    modules: [mod('artifice', 174, 51, [166, 49], 1.6)],
  });

  /* ---------- les dunes ---------- */
  dehors('dunes', {
    sol: -25,
    batir(V) {
      for (const [x, y] of [[124, -94], [129, -92], [134, -95]]) { const h = DM.hauteur(x, y) - .25; V.boite(x, y, h, 1.6, 1.4, .7, { mat: 'rouge' }); V.boite(x, y - .6, h, 1.6, .4, 1.7, { mat: 'rouge' }); }
      V.boite(122, -104, DM.hauteur(122, -104) - .3, 2.4, 1, 2.6, { mat: 'bois', tour: 25 }); /* l'armoire */
      for (let i = 0; i < 24; i++) { const x = 100 + hasard() * 55, y = -118 + hasard() * 42; V.rond(x, y, DM.hauteur(x, y), .5, .9, { r2: 0, cotes: 5, mat: 'feuille', aretes: false }); }
      V.personne(119, -90, sol(119, -90));
    },
    vues: [
      vue('plage', 'Le bord des dunes', [100, -74], [135, -104, -23], 45, 2),
      vue('fauteuils', 'Les fauteuils enfouis', [133, -84], [127, -97, -24], 45, 2),
      vue('crete', 'La crête', [140, -108], [60, -30, -6], 45, 2),
    ],
    passages: [
      pas('bois/greve', 'La grève, vers le bois', 92, -75, ['plage']),
      pas('marais/affut', 'Vers le marais', 150, -88, ['fauteuils', 'crete']),
      pas('lagon/rive', 'La plage, vers le lagon', 104, -71, ['plage']),
      pas('chambre-hiver', 'L’armoire', 122, -102, ['fauteuils', 'crete'], true),
    ],
    modules: [mod('sable', 120, -96, [133, -84], 1.6)],
  });

  /* ---------- le marais ---------- */
  dehors('marais', {
    sol: -29,
    batir(V) {
      for (const [x, y, r] of [[186, -92, 8], [215, -90, 10], [222, -66, 7], [180, -62, 6]]) V.rond(x, y, -29.38, r, .1, { mat: 'eau', cotes: 14, aretes: false });
      for (let i = 0; i < 90; i++) { const x = 170 + hasard() * 60, y = -102 + hasard() * 48; if (dedans(AFFUT, x, y)) continue; V.rond(x, y, DM.hauteur(x, y), .18, 1.2 + hasard(), { r2: .02, cotes: 4, mat: 'bois', aretes: false }); }
      plancher(V, -28, AFFUT, .25, { mat: 'bois' });
      for (const [x, y] of [[195.3, -80.7], [203.7, -80.7], [195.3, -74.3], [203.7, -74.3]]) V.boite(x, y, -30.5, .3, .3, 6.7, { mat: 'sombre' });
      V.toit(199.5, -77.5, -23.8, 10, 8, 2);
      for (let i = 0; i < 160; i++) V.boite(205 + (hasard() - .5) * 34 * hasard(), -95 + (hasard() - .5) * 22, -12 + (hasard() - .5) * 9 * hasard(), .5, .2, .15, { mat: 'nuit', aretes: false });
      V.personne(202.8, -74.8, -28);
    },
    vues: [
      vue('affut', 'L’affût', [197, -78], [209, -97, -23], 50),
      vue('roseaux', 'Dans les roseaux', [172, -66], [202, -80, -25], 45),
    ],
    passages: [
      pas('dunes/fauteuils', 'Vers les dunes', 168, -74, ['roseaux']),
      pas('bois/greve', 'La grève, vers le bois', 182, -64, ['roseaux']),
      pas('dunes/crete', 'La passée vers les dunes', 196, -80.2, ['affut']),
    ],
    modules: [mod('murmuration', 202.8, -79.5, [197, -78], 1.4)],
  });

  /* ---------- le bois tordu ---------- */
  dehors('bois', {
    sol: -14,
    batir(V) {
      const s = -14;
      /* le chêne sur sa fourmilière */
      V.rond(-80, -108, s, 5, 2.4, { r2: 2.4, mat: 'sable', cotes: 12 }); V.rond(-80, -108, s + 2, 1.9, 7, { r2: 1.2, mat: 'bois', cotes: 9 });
      for (const [dx, dy, h, r] of [[0, 0, 11, 5], [-4, 1, 9, 3.4], [4, -1, 9.5, 3.6], [1, 3, 10, 3]]) boule(V, -80 + dx, -108 + dy, s + h, r, 'feuille');
      for (const [x, y] of [[-99, -116], [-95, -121], [-102, -122]]) { V.dome(x, y, s, 2, { mat: 'sombre' }); boule(V, x + 2, y + 1, s + .6, .6, 'rose'); }
      for (let i = 0; i < 40; i++) V.boite(-68 + (hasard() - .5) * 16, -131 + (hasard() - .5) * 14, s + .5 + hasard() * 3, .2, .2, .2, { mat: 'or', aretes: false });
      V.rond(-63, -100, s, 1.4, 1.1, { mat: 'bois', cotes: 9 }); /* la souche */
      /* les arbres : loin du chêne, des clairières et des vues */
      const libre = [[-80, -108, 10], [-97, -118, 9], [-68, -131, 10], [-63, -100, 5], [-70, -82, 7], [-92, -108, 5], [-85, -125, 6], [-61, -112, 7], [-56, -88, 6], [-92, -90, 7]];
      let n = 0; for (let i = 0; i < 300 && n < 55; i++) {
        const x = -118 + hasard() * 70, y = -146 + hasard() * 76; if (DM.hauteur(x, y) < s - .1 || libre.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)) continue;
        n++; const e = 5 + hasard() * 4; V.rond(x, y, s, e * .04 + .08, e * .45, { mat: 'bois', cotes: 7, aretes: false }); boule(V, x, y, s + e * .66, e * .34, 'feuille');
      }
      V.personne(-73, -99, s);
    },
    vues: [
      vue('lisiere', 'La lisière', [-70, -80], [-80, -108, -9], 45),
      vue('chene', 'Le grand chêne', [-70, -96], [-81, -110, -9], 45, 2.4),
      vue('terriers', 'Les terriers', [-89, -108], [-100, -120, -13], 45, 2.2),
      vue('clairiere', 'La clairière', [-61, -116], [-70, -133, -12], 45),
      vue('greve', 'Vers la grève', [-53, -84], [-8, -56, -28], 48, 2.5),
    ],
    passages: [
      pas('jardins/bas', 'La corniche, vers les jardins', -68, -76, ['lisiere']),
      pas('dunes/plage', 'La grève, vers les dunes', -53, -80, ['greve']),
      pas('marais/roseaux', 'La grève, vers le marais', -55, -77, ['greve']),
      pas('caves', 'La souche creuse', -63, -98, ['chene', 'lisiere'], true),
    ],
    modules: [mod('fourmiliere', -76.5, -103, [-70, -96], 1.6), mod('refuge', -96, -115, [-89, -108], 1.6), mod('lucioles', -68, -128, [-61, -116], 1.6)],
  });

  /* ---------- les jardins et le labyrinthe ---------- */
  dehors('jardins', {
    sol: -13,
    batir(V) {
      plancher(V, 0, PARVIS, .6, { mat: 'sol' });
      V.marches([19, 56, -8], [3, 31, 0], 9, { mat: 'pierre' });
      for (const [x, y, h] of [[15, 58, -8], [24, 53, -8], [-1, 33, -.4], [8, 30, -.4]]) { V.boite(x, y, h, 1.3, 1.3, 1.6, { mat: 'pierre' }); V.boule(x, y, h + 2.2, .65, { mat: 'sombre' }); }
      /* la grille et sa toile, au pied de l'escalier */
      for (const x of [16, 24]) V.boite(x, 66, -8, 1, 1, 4.4, { mat: 'pierre' });
      for (let i = 1; i < 12; i++) if (i < 4 || i > 8) V.boite(16 + i * .67, 66, -8, .12, .12, 3.2, { mat: 'sombre' });
      for (const t of [-1, 1]) V.boite(20 + t * 2.4, 66, -5, 3, .1, .15, { mat: 'sombre' });
      V.pose(new T.TorusGeometry(1.2, .04, 4, 8), 20, 66, -5.6, { mat: 'carton', aretes: false }); V.pose(new T.TorusGeometry(.6, .04, 4, 8), 20, 66, -5.6, { mat: 'carton', aretes: false });
      /* le labyrinthe : quatre anneaux de haies, percés */
      const cx = 43, cy = 106;
      [6, 10.5, 15, 19.5].forEach((r, k) => { const n = 8 + k * 5; for (let i = 0; i < n; i++) { if (i === (k * 3) % n || i === (k % 2 ? 0 : Math.floor(n / 2))) continue; const a = i * 2 * Math.PI / n; V.boite(cx + r * Math.cos(a), cy + r * Math.sin(a), -13, 2 * r * Math.sin(Math.PI / n) + .3, 1.1, 1.9, { mat: 'feuille', tour: a * 180 / Math.PI + 90 }); } });
      V.rond(cx, cy, -13, 2, .6, { mat: 'pierre' }); V.boule(cx, cy, -11, .7, { mat: 'or' });
      /* ifs, le rucher, le puits */
      for (const [x, y] of [[13, 74], [38, 55], [25, 84], [65, 84], [25, 128], [65, 128], [42, 153]]) V.rond(x, y, DM.hauteur(x, y), 1.1, 4.5, { r2: 0, cotes: 8, mat: 'feuille' });
      for (let i = 0; i < 4; i++) { const x = 56 + i * 4.2; V.boite(x, 150, -20, 1.4, 1.2, 1.3, { mat: 'or' }); V.toit(x, 150, -18.7, 1.8, 1.6, .6); }
      V.rond(40, 24, 0, 1.4, 1.1, { mat: 'pierre', cotes: 12, ouvert: true }); for (const x of [38.8, 41.2]) V.boite(x, 24, 0, .2, .2, 2.6, { mat: 'bois' }); V.toit(40, 24, 2.6, 3.4, 2.4, 1);
      for (const [x, y] of [[-7, 25]]) V.arbre(x, y, 0, 4);
      V.personne(2, 24, 0); V.personne(16.5, 68.5, -8);
    },
    vues: [
      vue('grille', 'La grille', [21, 74], [3, 24, 2], 42),
      vue('parvis', 'Le parvis', [22, 30], [-6, 13, 9], 52),
      vue('labyrinthe', 'Au bord du labyrinthe', [25, 83], [45, 108, -13], 50, 7),
      vue('rucher', 'Le rucher', [52, 140], [63, 150, -19.5], 48, 2.5),
      vue('bas', 'Les terrasses du bas', [68, 150], [20, 20, 2], 45, 2.5),
      vue('puits', 'Le puits', [33, 28], [41, 23, .8], 45),
    ],
    passages: [
      pas('hall/seuil', 'Entrer dans le manoir', 0, 19, ['parvis', 'grille']),
      pas('jetee/quai', 'Vers la jetée', 70, 149, ['bas', 'rucher']),
      pas('lagon/rive', 'Vers le lagon', 47, 139, ['rucher', 'bas']),
      pas('bois/lisiere', 'La corniche, vers le bois', 0, 27, ['parvis', 'puits']),
      pas('caves', 'Le puits', 38, 25.5, ['puits', 'parvis'], true),
    ],
    modules: [mod('arachnofolies', 24, 69, [21, 74], 1.6), mod('ruche', 60, 147, [52, 140], 1.4)],
  });
})();
