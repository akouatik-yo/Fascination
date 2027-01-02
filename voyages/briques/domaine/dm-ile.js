/* Le domaine — l'île, la mer, le dehors du manoir et les six lieux de plein air, en volumes simples.
   Repère de plans.js : x est, y SUD, h hauteur. La mer est à h = -30, le plateau du manoir à 0. */
(function () {
  'use strict';
  const DM = window.DM, T = window.THREE, MER = -30, FOND = -34;

  /* ---------- le relief : un arc entre deux cercles, bas tout autour, et ce qui s'y élève ---------- */
  /* l'arc : dans le grand cercle, hors du petit (le lagon) ; côte un peu irrégulière ; arc(x, y) = distance à la côte, positive à terre */
  const GRAND = [150, 10, 235], CREUX = [250, 15, 180];
  const cote = (x, y) => 3.2 * Math.sin(x * .071 + y * .043) + 1.8 * Math.sin(x * .023 - y * .117);
  const arc = DM.arc = (x, y) => [GRAND[2] - Math.hypot(x - GRAND[0], y - GRAND[1]) + cote(x, y), Math.hypot(x - CREUX[0], y - CREUX[1]) - CREUX[2] + cote(x, y)];
  const socle = (x, y) => { const [g, c] = arc(x, y), d = Math.min(g, c);
    if (d >= 0) return MER + Math.min(d * .3, 3);                       /* plage puis terre basse, à -27 */
    if (g < 0) return Math.max(FOND, MER + g * .5);                     /* la mer */
    return c > -30 ? Math.max(-31.6, MER + c * .5) : FOND; };           /* le lagon : un fond clair le long de la côte */
  /* plate-forme : [hauteur, pente des bords, contour] ; rampe : [pente, demi-largeur, [x, y, h], [x, y, h]] */
  /* le bois, élargi à l'ouest pour porter l'Arbre-Monde (ARBRE : son centre) */
  const BOIS = [[-38, -56], [-10, -60], [36, -64], [52, -90], [44, -142], [0, -156], [-40, -136], [-68, -122], [-90, -100], [-82, -68], [-56, -50]], ARBRE = [-64, -94];
  const ZONES = [
    /* plateau du manoir : falaises à l'ouest, au nord et au sud-ouest */
    [-.4, 4, [[-65, -33], [-46, -38], [40, -38], [58, -24], [63, -6], [62, 12], [56, 22], [44, 30], [-2, 30], [-8, 24], [-60, 24], [-65, 10]]],
    /* jardins en terrasses, au sud-est (rien à l'ouest de x = 8 : le salon voit la mer) */
    [-8, 3, [[11, 53], [40, 53], [40, 76], [11, 76]]],
    [-13, 3, [[23, 82], [68, 82], [68, 130], [23, 130]]],
    [-20, 2, [[40, 134], [76, 134], [76, 156], [40, 156]]],
    /* le creux du bois, au pied de la falaise nord ; les dunes au bras nord ; le marais à sa pointe */
    [-26, .8, BOIS],
    [-26, .6, [[140, -182], [190, -186], [202, -162], [172, -146], [138, -150]]],
    [-29.4, .8, [[226, -192], [258, -194], [282, -178], [272, -168], [240, -170], [224, -178]]],
  ];
  const RAMPES = [
    [3, 6, [3, 31, -.4], [19, 56, -8]],            /* grand escalier */
    [3, 4, [28, 72, -8], [34, 85, -13]],
    [2.5, 4, [50, 127, -13], [54, 137, -20]],
    [1.5, 5, [68, 148, -20], [100, 166, -27.4]],
    [4, 2, [60, -26, -.4], [45, -43, -9]],         /* le sentier en lacets vers le bois */
    [4, 2, [45, -43, -9], [61, -48, -18]],
    [4, 2, [61, -48, -18], [42, -60, -26]],
  ];
  /* bosses des dunes : [x, y, rayon, hauteur] */
  const BOSSES = [[152, -172, 15, 5], [180, -174, 17, 5], [189, -157, 9, 2.5], [143, -155, 11, 3]];
  const dedans = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
  const segment = (a, b, x, y) => { const u = b[0] - a[0], v = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v))); return [Math.hypot(x - a[0] - u * k, y - a[1] - v * k), k]; };
  DM.hauteur = (x, y) => {
    let h = socle(x, y);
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
  const QUAI = [[270, 198.5], [346, 193], [347, 199], [271, 205]];
  const GREVE = DM.octogone(70, 23, 4);     /* un banc de sable devant la rive, où attend le module Eau */
  const PONTON = DM.octogone(190, 30, 9), PLANCHE = DM.rect(70, 28.5, 34, 3), AFFUT = DM.rect(247, -182, 9, 7);
  const PHARE = DM.cercle(354, 195, 9, 12), HANGAR = DM.rect(287, 205, 26, 16), CALE = [[312, 186], [336, 186], [336, 195], [312, 197]];
  const PLANCHERS = [[0, PARVIS], [-29.5, GREVE], [-28, QUAI], [-28, PHARE], [-28, HANGAR], [-28, CALE], [-29, PONTON], [-28, PLANCHE], [-28, AFFUT]];
  const sol = DM.sol = (x, y) => { let h = DM.hauteur(x, y); for (const [z, p] of PLANCHERS) if (z > h && dedans(p, x, y)) h = z; return h; };

  /* ---------- outils ---------- */
  const az = (a, b) => (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI + 360) % 360;
  /* vue : posée à 1,70 m du sol, tournée vers une cible [x, y, h] */
  const vue = (id, nom, [x, y], c, champ = 42, haut = 1.7) => { const h = sol(x, y) + haut; return { id, nom, pos: [x, y, h], az: Math.round(az([x, y], c)), el: Math.round(Math.atan2(c[2] - h, Math.hypot(c[0] - x, c[1] - y)) * 180 / Math.PI), champ }; };
  const pas = (vers, nom, x, y, de, secret = false) => ({ vers, nom, pos: [x, y, sol(x, y)], de, secret });
  /* « module » ou « module:scene » (une scène, un lieu) ; plus : { etat: 'proposition' | 'a-creer', nom } */
  const mod = (cle, x, y, vers, taille = 1.6, h, plus) => { const [id, scene] = cle.split(':'); return Object.assign({ id, pos: [x, y, h === undefined ? sol(x, y) : h], taille, az: Math.round(az([x, y], vers)) }, scene ? { scene } : {}, plus); };
  const PROPOSE = { etat: 'proposition' };
  DM.MATIERES.ombre = 0x5f7058;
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
      const PAS = 4.5, tri = {}, H = new Map();
      const h = (x, y) => { const k = x + ',' + y; if (!H.has(k)) H.set(k, DM.hauteur(x, y)); return H.get(k); };
      const face = (a, b, c) => {
        if (Math.max(a[2], b[2], c[2]) <= FOND + .01) return;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], plat = Math.abs(n[2]) / Math.hypot(...n);
        const x = (a[0] + b[0] + c[0]) / 3, y = (a[1] + b[1] + c[1]) / 3, z = (a[2] + b[2] + c[2]) / 3;
        const mat = plat < .66 ? 'pierre' : z < -28.2 || (x > 110 && y < -120) ? 'sable' : z < -25 && dedans(BOIS, x, y) ? 'ombre' : 'herbe';
        (tri[mat] = tri[mat] || []).push(a[0], a[2], a[1], b[0], b[2], b[1], c[0], c[2], c[1]);
      };
      for (let x = -96; x < 332; x += PAS) for (let y = -232; y < 252; y += PAS) {
        const p = [[x, y], [x, y + PAS], [x + PAS, y + PAS], [x + PAS, y]].map(([a, b]) => [a, b, h(a, b)]);
        face(p[0], p[1], p[2]); face(p[0], p[2], p[3]);
      }
      for (const mat in tri) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(tri[mat], 3)); V.pose(g, 0, 0, 0, { mat, aretes: false }); }
      /* les parapets au bord des falaises : depuis les fenêtres du bas, ils cachent la terre basse, on ne voit que la mer */
      V.mur([-56, -34], [-44, -35.8], -1.8, 2.9, [], { mat: 'pierre', ep: .6 }); V.mur([-44, -35.8], [40, -35.8], -1.8, 2.9, [], { mat: 'pierre', ep: .6 });
      V.mur([-45, 23], [-9, 23], -1.8, 2.9, [], { mat: 'pierre', ep: .6 });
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
      const mansarde = (x0, x1) => V.pose(new T.ExtrudeGeometry(new T.Shape([[-7.6, 0], [7.6, 0], [7.15, 4.3], [0, 5.2], [-7.15, 4.3]].map((q) => new T.Vector2(...q))), { depth: x1 - x0, bevelEnabled: false }).translate(0, 0, (x0 - x1) / 2).rotateY(Math.PI / 2), (x0 + x1) / 2, 2, 23.2, { mat: 'toit' });
      /* aile ouest (salon, salle de jeu, combles) */
      corps(-27, -5, 20, 14, 0, 23.2); mansarde(-27.4, -5.6);
      bloc([[-12, -4.9], [-7.2, -11.9], [7.2, -11.9], [12, -4.9]], 20.8, 27.4, 'toit');     /* les combles passent au nord du tambour */
      for (const x of [-24, -20, -16, -12]) { fen('s', x, 9.08, 2); fen('s', x, 9.08, 14); }
      /* corps central : le tambour du hall dépasse des combles ; lanterne au faîte ; deux pignons */
      bloc(DM.octogone(0, 0, 10.8), 0, 26.8);
      V.rond(0, 0, 26.8, 11.2, 5, { r2: 1.4, cotes: 8, mat: 'toit', tour: 22.5 });
      V.rond(0, 0, 31.8, 1.4, 1.8, { cotes: 8, mat: 'or' }); V.rond(0, 0, 33.6, 1.9, 2,  { r2: 0, cotes: 8, mat: 'toit' });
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
      V.rond(-18, -16, 0, 10.9, 21, { cotes: 24, mat: 'carton' }); V.rond(-18, -16, 21, 10.9, 13.5, { cotes: 24 }); V.rond(-18, -16, 34.5, 11.4, .6, { cotes: 24, mat: 'sombre' });
      V.pose(new T.SphereGeometry(10.8, 24, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, .82, 1), -18, -16, 34.9, { mat: 'vert' });
      V.rond(-18, -16, 43.5, 1, 2.2, { r2: 0, cotes: 8, mat: 'or' });
      V.pose(new T.CylinderGeometry(.9, 1.2, 9, 12).rotateX(-1), -18, -8, 41.5, { mat: 'or' });
      for (let i = 0; i < 12; i++) { const a = i * 30, q = a * Math.PI / 180; V.boite(-18 + 10.92 * Math.sin(q), -16 - 10.92 * Math.cos(q), 28, 1.3, .15, 3.4, { mat: 'or', tour: a }); }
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
      /* derrière la bibliothèque, la tourelle de l'escalier au fil de sable (il descend dans la falaise) */
      V.rond(-26.4, -24.4, 0, 2.1, 9, { cotes: 10 }); V.rond(-26.4, -24.4, 9, 2.7, 5, { r2: 0, cotes: 10, mat: 'toit' });
      /* le porche : la porte au fond */
      V.boite(0, 9.6, 0, 3.4, .2, 5, { mat: 'or' });
    },
  });

  /* ---------- la jetée et le phare : l'arrivée, à la pointe du bras sud ---------- */
  dehors('jetee', {
    sol: -28,
    batir(V) {
      plancher(V, -28, QUAI, .8, { mat: 'pierre' });
      for (let i = 0; i < 7; i++) V.boite(284 + i * 9.5, 201.2 - i * .69, -34, 2.4, 5, 5.2, { mat: 'pierre', tour: -4 });
      for (let i = 0; i < 5; i++) { const x = 280 + i * 12, y = 203.5 - (x - 271) * .074; V.rond(x, y, -28, .08, 2.4, { mat: 'sombre', cotes: 6 }); V.boule(x, y, -25.4, .3, { mat: 'feu' }); }
      plancher(V, -28, PHARE, 1, { mat: 'pierre' }); V.rond(354, 195, -34, 7, 5.2, { mat: 'pierre', cotes: 12 });
      V.rond(355, 194, -28, 3.4, 20, { r2: 2.4, mat: 'carton', cotes: 14 }); V.rond(355, 194, -8, 3.2, .5, { mat: 'sombre' }); V.rond(355, 194, -7.5, 1.9, 2.8, { mat: 'or', cotes: 10 }); V.rond(355, 194, -4.7, 2.8, 2.8, { r2: 0, mat: 'rouge' });
      /* hangar à bateaux et son bassin d'essai, sur pilotis */
      plancher(V, -28, HANGAR, 1, { mat: 'sol' }); for (const x of [289, 300, 311]) for (const y of [207, 219]) V.boite(x, y, -34, .6, .6, 5, { mat: 'sombre' });
      V.boite(296, 215.5, -28, 15, 8, 4, { mat: 'bois' }); V.toit(296, 215.5, -24, 16, 9, 3);
      V.boite(300, 209, -28, 18, 2.6, .8, { mat: 'sombre' }); V.boite(300, 209, -27.3, 17, 1.8, .15, { mat: 'eau', aretes: false });
      /* la cale, au nord, et son sous-marin rond */
      plancher(V, -28, CALE, .4, { mat: 'bois' }); for (const x of [314, 324, 334]) V.boite(x, 188, -34, .5, .5, 5.7, { mat: 'sombre' });
      V.boule(318, 183.5, -29.4, 2, { mat: 'or' }); V.rond(318, 183.5, -28, .8, 1.1, { mat: 'sombre' });
      barque(V, 338, 203, -4); barque(V, 340, 188, -4);
      V.personne(335, 198.5, -28);
    },
    vues: [
      vue('arrivee', 'Au bout de la jetée', [343, 196.2], [30, 60, -20], 28, 3),
      vue('quai', 'Le quai', [320, 198.5], [272, 202, -27], 45),
      vue('hangar', 'Le hangar à bateaux', [309, 200], [295, 214, -26.5], 45, 3),
      vue('cale', 'La cale du sous-marin', [330, 195], [318, 184, -28.6], 45, 2.2),
      vue('phare', 'Au pied du phare', [336, 196.5], [355, 194, -20], 45),
    ],
    passages: [
      pas('jardins/bas', 'Vers les jardins', 281, 201, ['arrivee', 'quai', 'hangar']),
      pas('caves', 'Le tunnel de verre', 314, 196, ['cale', 'quai', 'phare'], true),
    ],
    modules: [mod('phare', 332.5, 192, [343, 196.2], 1.6), mod('eau:cote-baie', 320, 193.6, [343, 196.2], 1.4, undefined, PROPOSE)],
  });

  /* ---------- le lagon ---------- */
  dehors('lagon', {
    sol: -29,
    batir(V) {
      plancher(V, -29, PONTON, .6, { mat: 'bois' }); V.rond(190, 30, -33, .8, 3.4, { mat: 'sombre' });
      plancher(V, -28, PLANCHE, .25, { mat: 'bois' }); plancher(V, -29.5, GREVE, 2.5, { mat: 'sable' });
      for (const x of [80, 91, 102]) V.boite(x, 30, -33, .4, 3, 5, { mat: 'sombre' });
      for (const [x, y] of [[194, 25], [196, 28], [195, 33]]) V.rond(x, y, -29, .5, 1.6, { mat: 'rouge', cotes: 10 });
      V.boite(185, 34, -29, 2, 1.4, 1, { mat: 'sombre' });
      barque(V, 107, 33, 20); barque(V, 179.5, 30, 90);
      V.rond(112, 6, -31.3, 2.2, .2, { mat: 'verre' }); /* la trappe de verre, au fond */
      V.personne(96, 29.2, -28); V.personne(187, 26, -29);
    },
    vues: [
      vue('rive', 'La rive', [66, 27], [190, 30, -28], 45, 2.2),
      vue('ponton', 'Le ponton de l’artificier', [184, 27], [198, 31, -28.4], 48, 2),
      vue('barque', 'En barque', [107, 33], [20, 0, -6], 42, -28.4 - sol(107, 33)),
    ],
    passages: [
      pas('jardins/rucher', 'Vers les jardins', 70, 40, ['rive']),
      pas('dunes/plage', 'Vers les dunes', 65, 15, ['rive', 'ponton']),
      pas('salle-de-bains', 'Le siphon', 101, 30, ['barque'], true),
    ],
    modules: [mod('artifice', 192, 29, [184, 27], 1.6), mod('eau:cote', 71.5, 22.5, [66, 27], 1.6)],
  });

  /* ---------- les dunes ---------- */
  dehors('dunes', {
    sol: -25,
    batir(V) {
      for (const [x, y] of [[162, -163], [167, -161], [172, -164]]) { const h = DM.hauteur(x, y) - .25; V.boite(x, y, h, 1.6, 1.4, .7, { mat: 'rouge' }); V.boite(x, y - .6, h, 1.6, .4, 1.7, { mat: 'rouge' }); }
      V.boite(158, -174, DM.hauteur(158, -174) - .3, 2.4, 1, 2.6, { mat: 'bois', tour: 25 }); /* l'armoire */
      for (let i = 0; i < 24; i++) { const x = 140 + hasard() * 58, y = -184 + hasard() * 36; V.rond(x, y, DM.hauteur(x, y), .5, .9, { r2: 0, cotes: 5, mat: 'feuille', aretes: false }); }
      V.personne(156, -157, sol(156, -157));
      /* le village des grès : des cubes percés d'une porte */
      for (const [x, y, c, e] of [[176, -162, 1.6, 1.3], [178.5, -160, 1.2, 1], [177.5, -164.5, 1.3, 1.8], [180, -163, 1.5, 1.2], [174.5, -165.5, 1, .9]]) { const h = DM.hauteur(x, y) - .2; V.boite(x, y, h, c, c, e, { mat: 'pierre' }); V.boite(x - c * .2, y + c / 2, h + .15, .3, .06, .5, { mat: 'sombre' }); V.boite(x, y, h + e, c + .15, c + .15, .12, { mat: 'sable' }); }
      for (const [x, y] of [[175.5, -160.5], [179, -158.5]]) V.boule(x, y, DM.hauteur(x, y) + .22, .25, { mat: 'rose' });
    },
    vues: [
      vue('plage', 'Le bord des dunes', [149, -145], [170, -170, -24], 45, 2),
      vue('fauteuils', 'Les fauteuils enfouis', [173, -149], [166, -168, -24], 45, 2),
      vue('crete', 'La crête', [180, -176], [40, -40, -10], 45, 2),
    ],
    passages: [
      pas('bois/greve', 'Le sentier du bois', 128, -150, ['plage']),
      pas('marais/affut', 'Vers le marais', 190, -163, ['fauteuils', 'crete']),
      pas('lagon/rive', 'La côte, vers le lagon', 141, -143, ['plage']),
      pas('chambre-hiver', 'L’armoire', 159, -172, ['fauteuils', 'crete'], true),
    ],
    modules: [mod('sable', 160, -158.5, [149, -145], 1.6), mod('refuge:desert', 173, -158.5, [173, -149], 1.4), mod('murmuration:plage', 150.5, -158, [149, -145], 1.3, undefined, PROPOSE)],
  });

  /* ---------- le marais ---------- */
  dehors('marais', {
    sol: -29,
    batir(V) {
      for (const [x, y, rr] of [[236, -186, 7], [266, -182, 6], [244, -172, 4]]) V.rond(x, y, -29.38, rr, .1, { mat: 'eau', cotes: 14, aretes: false });
      for (let i = 0; i < 90; i++) { const x = 224 + hasard() * 56, y = -196 + hasard() * 28; if (dedans(AFFUT, x, y) || DM.hauteur(x, y) < MER) continue; V.rond(x, y, DM.hauteur(x, y), .18, 1.2 + hasard(), { r2: .02, cotes: 4, mat: 'bois', aretes: false }); }
      plancher(V, -28, AFFUT, .25, { mat: 'bois' });
      for (const [x, y] of [[247.3, -181.7], [255.7, -181.7], [247.3, -175.3], [255.7, -175.3]]) V.boite(x, y, -30.5, .3, .3, 6.7, { mat: 'sombre' });
      V.toit(251.5, -178.5, -23.8, 10, 8, 2);
      for (let i = 0; i < 160; i++) V.boite(262 + (hasard() - .5) * 34 * hasard(), -194 + (hasard() - .5) * 22, -12 + (hasard() - .5) * 9 * hasard(), .5, .2, .15, { mat: 'nuit', aretes: false });
      V.personne(254.8, -175.8, -28);
    },
    vues: [
      vue('affut', 'L’affût', [249, -179], [268, -190, -25], 50),
      vue('roseaux', 'Dans les roseaux', [227, -179], [254, -179, -25.5], 45),
    ],
    passages: [
      pas('dunes/fauteuils', 'Vers les dunes', 216, -178, ['roseaux']),
      pas('bois/greve', 'Le sentier du bois', 222, -185, ['roseaux']),
      pas('dunes/crete', 'La passée vers les dunes', 248, -180.5, ['affut']),
    ],
    modules: [mod('murmuration:marais', 254.5, -180.5, [249, -179], 1.4), mod('lucioles:arbre', 237, -174.5, [227, -179], 1.4, undefined, PROPOSE), mod('arachnofolies:argyronete', 238.5, -184, [227, -179], 1.4, undefined, PROPOSE)],
  });

  /* ---------- l'Arbre-Monde : la deuxième silhouette de l'île. Racines dans la falaise, tronc de 12 m (creux en bas), cime à 44 m ---------- */
  const poutre = (V, a, b, e, mat = 'bois', f = e) => {
    const A = new T.Vector3(a[0], a[2], a[1]), d = new T.Vector3(b[0], b[2], b[1]).sub(A), g = new T.CylinderGeometry(f / 2, e / 2, d.length(), 7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()));
    return V.pose(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { mat, aretes: false });
  };
  function arbreMonde(V) {
    const [X, Y] = ARBRE, s = -26, au = (az, r) => [X + r * Math.sin(az * Math.PI / 180), Y - r * Math.cos(az * Math.PI / 180)], rayon = (h) => (h < -16 ? 6 : 6 - (h + 16) * .064);
    /* le creux : un anneau de bois ouvert vers l'est, puis le fût */
    V.rond(X, Y, s - .3, 5.6, .35, { mat: 'sombre', cotes: 16 });
    for (let i = 0; i < 16; i++) { const a = i * 22.5; if (a >= 67 && a <= 113) continue; const [x, y] = au(a, 5.55); V.boite(x, y, s, 2.4, .9, 10, { mat: 'bois', tour: a, aretes: false }); }
    V.rond(X, Y, -16, 6, 36, { r2: rayon(20), mat: 'bois', cotes: 16 });
    /* les racines, qui tiennent la falaise jusqu'au plateau (aucune devant l'ouverture du creux, à l'est) */
    for (const [a, b, e] of [[150, [-52, -38, -.8], 3], [185, [-63, -36, -1.5], 2.6], [135, [-42, -40, -5], 2.4], [215, [-72, -58, -25], 2], [40, [-52, -108, -26.5], 1.8], [300, [-78, -88, -27], 1.8], [10, [-60, -108, -26.5], 1.6]]) poutre(V, [...au(a, 5.8), -17], b, e, 'bois', e * .45);
    /* les maîtresses branches et la couronne */
    const masse = (x, y, h, r, k, mat = 'feuille') => V.pose(new T.SphereGeometry(r, 11, 7).scale(1, k, 1), x, y, h, { mat, aretes: false });
    for (let i = 0; i < 6; i++) { const [x, y] = au(i * 60 + 15, 13); poutre(V, [X, Y, 16], [x, y, 27], 2.4, 'bois', .9); masse(x, y, 27 + (i % 2) * 2, 9, .7, i % 2 ? 'feuille' : 'herbe'); }
    for (let i = 0; i < 3; i++) { const [x, y] = au(i * 120 + 70, 7); masse(x, y, 35.5, 9, .75); }
    masse(X, Y, 37.5, 8.5, .76, 'herbe');
    /* cinquante fenêtres et portes allumées dans l'écorce */
    for (let i = 0, n = 0; n < 50 && i < 200; i++) {
      const a = (i * 137.5) % 360, h = -24 + ((i * 7.9) % 42), porte = i % 6 === 0; if (h < -15.5 && a > 45 && a < 135) continue;
      const [x, y] = au(a, rayon(h) * .995 + (h < -16 ? .03 : 0)); V.boite(x, y, h, porte ? .9 : .65, .22, porte ? 1.5 : .85, { mat: i % 5 ? 'or' : 'feu', tour: a }); n++;
    }
    /* la passerelle qui monte en spirale, les balcons, quelques silhouettes minuscules */
    for (let i = 0; i < 64; i++) { const a = 130 + i * 13, h = -20 + i * .39, [x, y] = au(a, rayon(h) + .75); V.boite(x, y, h, 1.5, 1.2, .15, { mat: 'carton', tour: a, aretes: false }); if (i % 4 === 0) V.boite(...au(a, rayon(h) + 1.3), h + .15, .08, .08, .7, { mat: 'sombre', tour: a, aretes: false }); }
    for (const [a, h] of [[60, -8], [115, 2], [95, 10], [200, -6], [145, 14], [40, 0]]) {
      const r = rayon(h); V.boite(...au(a, r + 1), h, 2.6, 2, .25, { mat: 'carton', tour: a }); V.boite(...au(a, r + 1.95), h + .25, 2.6, .08, .55, { mat: 'sombre', tour: a });
      for (const d of [-6, 5]) V.boite(...au(a + d, r + 1.2), h + .25, .22, .22, .55, { mat: d < 0 ? 'rouge' : 'bleu', tour: a, aretes: false });
    }
    /* la grande branche, où l'on marche ; la longue, qui va toucher la terrasse de l'orage */
    V.dalle([[-61.5, -91.5], [-58.8, -94], [-44.2, -84.6], [-45.4, -81.4]], 4.3, .7, { mat: 'bois' }); poutre(V, [X, Y, -4], [-48, -85, 4.2], 2.2, 'bois', .8);
    for (const [a, b, e] of [[[-45, -82, 4.6], [-31, -60, 14], 1.4], [[-31, -60, 14], [-16, -36, 21], 1.1], [[-16, -36, 21], [-6, -20.8, 20.8], .9]]) poutre(V, a, b, e, 'bois', e * .8);
    for (const [x, y, h, r] of [[-34, -64, 13, 2.4], [-17, -36, 20, 1.6], [-52, -89, 8, 2]]) masse(x, y, h, r, .6);
    /* tout en haut : un nid de pie au-dessus de la couronne */
    poutre(V, [X, Y, 40], [X, Y, 45], .7); V.rond(X, Y, 45, 3, .35, { mat: 'carton', cotes: 12 });
    for (let i = 0; i < 8; i++) V.boite(...au(i * 45, 2.85), 45.35, .1, .1, .8, { mat: 'sombre' });
  }

  /* ---------- le bois tordu : au pied de la falaise nord, à son ombre ---------- */
  dehors('bois', {
    sol: -26,
    batir(V) {
      const s = -26;
      V.marches([45, -43, -8.9], [60, -26, 0], 2.4, { mat: 'pierre' }); V.marches([61, -48, -17.9], [45, -43, -9], 2.4, { mat: 'pierre' }); V.marches([42, -60, -25.9], [61, -48, -18], 2.4, { mat: 'pierre' });
      arbreMonde(V);
      V.dome(-52.5, -80, s, 2.6, { mat: 'sable' }); for (let i = 0; i < 14; i++) V.boite(-52 + (hasard() - .5) * 8, -76 + (hasard() - .5) * 7, s + .02, .2, .1, .1, { mat: 'sombre', aretes: false });
      for (let i = 0; i < 11; i++) { const a = i * 2 * Math.PI / 11, x = 14 + 2.2 * Math.cos(a), y = -96 + 2.2 * Math.sin(a); V.rond(x, y, s, .12, .3, { mat: 'carton', cotes: 6, aretes: false }); V.rond(x, y, s + .3, .35, .25, { r2: .05, mat: 'rouge', cotes: 8, aretes: false }); }
      for (const [x, y] of [[-3, -94], [0, -101], [-8, -100]]) { V.dome(x, y, s, 2, { mat: 'sombre' }); boule(V, x + 2, y + 1, s + .6, .6, 'rose'); }
      for (let i = 0; i < 40; i++) V.boite(19 + (hasard() - .5) * 11, -113 + (hasard() - .5) * 10, s + .5 + hasard() * 3, .2, .2, .2, { mat: 'or', aretes: false });
      V.rond(23, -50, s, 1.5, 1.2, { mat: 'bois', cotes: 9 }); /* la souche, sous la champignonnière */
      /* les arbres : loin du chêne, des clairières et des vues */
      const libre = [[...ARBRE, 24], [-44, -76, 14], [-46, -104, 8], [14, -96, 5], [-3, -98, 10], [19, -113, 9], [23, -50, 6], [22, -84, 7], [13, -93, 8], [8, -101, 7], [13, -103, 6], [8, -90, 7], [31, -62, 8], [31, -82, 7]];
      let n = 0; for (let i = 0; i < 500 && n < 55; i++) {
        const x = -76 + hasard() * 126, y = -152 + hasard() * 96; if (!dedans(BOIS, x, y) || libre.some(([a, b, rr]) => Math.hypot(x - a, y - b) < rr)) continue;
        n++; const e = 4 + hasard() * 3.5, h = DM.hauteur(x, y); V.rond(x, y, h, e * .04 + .08, e * .45, { mat: 'sombre', cotes: 7, aretes: false }); boule(V, x, y, h + e * .66, e * .34, 'ombre');
      }
      V.personne(9, -105, s);
    },
    vues: [
      vue('lisiere', 'La lisière', [22, -84], [2, -108, -24], 45),
      vue('chene', 'Vers l’Arbre-Monde', [13, -103], [-62, -78, 4], 45, 2.4),
      vue('terriers', 'Les terriers', [8, -90], [-6, -98, -25], 45, 2.2),
      vue('clairiere', 'La clairière', [13, -100], [21, -115, -24], 45),
      vue('greve', 'Au pied de la falaise', [33, -64], [20, -46, -24], 48, 2.5),
      vue('pied', 'Au pied de l’Arbre-Monde', [-45, -106], [-64, -94, 6], 48),
      vue('racines', 'Dans les racines', [-36, -72], [-60, -74, -19], 48),
      vue('creux', 'Le creux du tronc', [-66.5, -94], [-40, -94, -22], 50),
      vue('branche', 'La grande branche', [-46.5, -84.2], [0, 0, 8], 46, 6.7 - sol(-46.5, -84.2)),
      vue('sommet', 'Tout en haut', [-62.4, -92.4], [0, 0, 6], 48, 47.1 - sol(-62.4, -92.4)),
    ],
    passages: [
      pas('jardins/parvis', 'Le sentier en lacets', 42, -60, ['lisiere', 'greve']),
      pas('dunes/plage', 'Vers les dunes', 31, -80, ['lisiere', 'terriers', 'racines', 'pied']),
      pas('marais/roseaux', 'Vers le marais', 32, -87, ['lisiere', 'clairiere', 'creux']),
      pas('caves', 'La souche creuse', 23, -52.5, ['greve', 'chene'], true),
      /* la branche qui touche la terrasse de l'orage (le pied est perché) */
      { vers: 'observatoire/terrasse', nom: 'La branche de la terrasse', pos: [-45, -82.5, 5], de: ['branche', 'sommet'], secret: true, perche: true },
    ],
    modules: [mod('fourmiliere', -50, -77, [-36, -72], 1.6), mod('refuge:foret', 3.5, -97.5, [22, -84], 1.6), mod('lucioles:chemin', 17.5, -108, [22, -84], 1.6), mod('mycelium:prairie', 14, -96, [22, -84], 1.4),
      mod('arbre-monde', -52.5, -102, [-45, -106], 1.8, undefined, { sans: true, page: 'arbre', etat: 'a-creer', nom: 'L’Arbre-Monde' })],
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
      for (let i = 0; i < 4; i++) { const y = 60 + i * 3.4; V.boite(12.6, y, -8, 1.2, 1.4, 1.3, { mat: 'or' }); V.toit(12.6, y, -6.7, 1.6, 1.8, .6, { ns: true }); }
      V.rond(40, 24, 0, 1.4, 1.1, { mat: 'pierre', cotes: 12, ouvert: true }); for (const x of [38.8, 41.2]) V.boite(x, 24, 0, .2, .2, 2.6, { mat: 'bois' }); V.toit(40, 24, 2.6, 3.4, 2.4, 1);
      for (const [x, y] of [[-7, 25]]) V.arbre(x, y, 0, 4);
      V.personne(2, 24, 0); V.personne(16.5, 68.5, -8);
    },
    vues: [
      vue('grille', 'La grille', [21, 74], [3, 24, 2], 42),
      vue('parvis', 'Le parvis', [22, 30], [-6, 13, 9], 52),
      vue('labyrinthe', 'Au bord du labyrinthe', [25, 83], [45, 108, -13], 50, 7),
      vue('rucher', 'Le rucher', [20.5, 72], [12.5, 63, -7.2], 48, 2.2),
      vue('bas', 'Les terrasses du bas', [44, 153], [6, 20, 6], 45, 2.5),
      vue('puits', 'Le puits', [33, 28], [41, 23, .8], 45),
    ],
    passages: [
      pas('hall/seuil', 'Entrer dans le manoir', 0, 19, ['parvis', 'grille', 'rucher']),
      pas('jetee/quai', 'Vers la jetée', 70, 149, ['bas', 'labyrinthe']),
      pas('lagon/rive', 'Vers le lagon', 47, 139, ['rucher', 'bas', 'labyrinthe']),
      pas('bois/lisiere', 'Le sentier en lacets, vers le bois', 14, 28, ['parvis', 'puits', 'grille']),
      pas('caves', 'Le puits', 38, 25.5, ['puits', 'parvis'], true),
    ],
    modules: [mod('arachnofolies', 22, 67.4, [21, 74], 1.2), mod('ruche', 16, 69.5, [21, 74], 1.2),
      mod('bulles:geantes', 10, 25, [22, 30], 1.4, undefined, PROPOSE), mod('lucioles:vallee', 43.5, 144.5, [44, 153], 1.4, undefined, PROPOSE), mod('murmuration:verger', 31, 87.5, [25, 83], 1.4, undefined, PROPOSE)],
  });
})();
