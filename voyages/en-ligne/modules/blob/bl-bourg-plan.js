/* Le Blob · Saint-Flocon : le bourg lui-même, maison par maison. */
(function (R) {
'use strict';
const BL = R.BL, PI = Math.PI;
BL.bourgPlan = (S, O) => {
  const { A, A2, B, E, D, al } = S, C = A.cases, K = BL.bourgKit, P = BL.bourgPeindre, ton = K.ton, T = R.THREE;
  const { boite, barre, solide, maison, enseigne, panneau, pignonBas, chemin, gouttiere, plat, bord } = O;
  const toitLong = (hr, c, ch) => (b) => { pignonBas(b, b.h, hr, false, c); for (const [u, z, h, f] of ch || []) chemin((b.x0 + b.x1) / 2 + u, b.h + .3, (b.z0 + b.z1) / 2 + z, h || hr + .6, f); gouttiere(b); };
  const toitFace = (hr, c, ch) => (b) => { pignonBas(b, b.h, hr, true, c); for (const [u, z, h, f] of ch || []) chemin((b.x0 + b.x1) / 2 + u, b.h, (b.z0 + b.z1) / 2 + z, h || hr, f); gouttiere(b); };
  const CR = '#f7ecd0';

  /* ═══ rangée du fond ═══ */
  /* la gare : creuse (le bol de M. Falot), horloge au fronton */
  const gare = { id: 'gare', x0: -58, x1: -46, z0: -27, z1: -16, h: 11, c: '#e8c98c', creux: true,
    f: { f: { etages: [5.6], trou: [0, 3.2, 4.6], fen: [[2.2, 1.4, 1.8, 2.8], [9.8, 1.4, 1.8, 2.8], [2.2, 6.6, 1.6, 2.6], [6, 6.6, 1.6, 2.6], [9.8, 6.6, 1.6, 2.6, 1]], volets: '#4a7a8c', fleurs: true }, a: { fen: [[2.5, 6.6, 1.6, 2.6], [9.5, 6.6, 1.6, 2.6]] }, d: { etages: [5.6], fen: [[3, 6.6, 1.6, 2.6, 1], [8, 6.6, 1.6, 2.6], [3, 1.6, 1.6, 2.6], [8, 1.6, 1.6, 2.6]], volets: '#4a7a8c' } },
    sur: { f: (L, monde, m) => { boite(0, 1, .1, 3.2, 3.6, .3, '#7a3428', C.bois); for (const s of [-.75, .75]) { boite(s, 1.3, .3, 1.1, 3, .14, '#8e4030', C.bois); E.quad([s - .4, 2.9, .39], [s + .4, 2.9, .39], [s + .4, 4.1, .39], [s - .4, 4.1, .39], C.fen0); } boite(0, 0, -.9, 3.2, .05, 1.8, '#1a1014'); S.auvent(0, 5.9, 5.4, 2.3, '#3f6b7c', CR); S.flaque(3.5, 1, '#ffa04a', .7, 6); } },
    toit: (b) => { pignonBas(b, b.h, 2.6, false, '#c4603c'); chemin(-55.5, b.h + .5, -23, 2.8, true); chemin(-48.5, b.h + .5, -23, 2.8); gouttiere(b); } };
  maison(gare);
  S.volets.push({ id: 'gare', m: new T.Matrix4().compose(new T.Vector3(-52, .55, -15.7), new T.Quaternion(), new T.Vector3(3.4, 1.1, 1)), jour: true });
  { const g = enseigne('e_gare', 12.5, 3.9, ['SAINT-FLOCON', 'SUR LAIT'], '#24456e', '#fff6d8', {}); panneau(g, -52, 10.2, -15.4, 12.5, 3.9, '#d8c090');
    boite(-52, 13.2, -17.2, 3.4, 3.4, .4, '#d8c090'); S.cadran(-52, 14.9, -16.95, 1.5); }
  for (const [x0, x1, y0, y1, z0, z1] of [[-58, -57.2, 0, 11, -27, -16], [-46.8, -46, 0, 11, -27, -16], [-58, -46, 0, 11, -27, -26.2], [-58, -53.6, 0, 11, -16.8, -16], [-50.4, -46, 0, 11, -16.8, -16], [-53.6, -50.4, 4.6, 11, -16.8, -16], [-53.6, -50.4, 1, 4.6, -16.6, -16.2], [-58, -46, 10.4, 11, -27, -16]]) solide(x0, x1, y0, y1, z0, z1, 'gare');

  /* le buffet : un seul pan, store rayé */
  maison({ id: 'buffet', x0: -36, x1: -31, z0: -26, z1: -16, h: 8, c: '#d9785a', f: { f: { etages: [5.4] }, g: { fen: [[5, 2, 2, 2.6]] }, d: { fen: [[5, 2, 2, 2.6]] } },
    vit: [{ face: 'f', l: 3.9, h: 3.8, objet: ['bouteille', 'bouteille', 'pain'], auvent: ['#b8342c'] }],
    toit: (b) => { plat(b, '#5c5662', .5); B.pousser(-33.5, 10.1, -21, 0, .28); for (const x of [-2.75, 2.75]) { const u = [C.blanc.u0 + .002, C.blanc.v0 + .002], t = [[x, -.1, -5], [x, -.1, 5], [x, -3, -5]]; B.tri(t, [u, u, u], '#c46a50'); B.tri([t[1], t[0], t[2]], [u, u, u], '#c46a50'); } boite(0, -3, -4.9, 5.5, 3, .25, '#c46a50'); boite(0, 0, 0, 5.8, .35, 10, '#9a5448', C.tuiles, { ppc: 15 }); for (const x of [-2.9, 2.9]) barre([x, .4, -5], [x, .4, 5], .35, '#d9b67c'); B.tirer(); chemin(-34.8, 8, -24, 3, true); } });
  panneau(enseigne('e_buffet', 6.4, 2.1, ['BUFFET'], '#f6e6bc', '#8c2016'), -33.5, 8, -15.4, 6.4, 2.1);

  /* la mairie : porche traversant, campanile, drapeau */
  maison({ id: 'mairie', x0: -17, x1: -10, z0: -28, z1: -16, h: 14, c: '#e6dcc4', clair: '#fdf6e0', creux: true,
    f: { f: { etages: [4.4, 9], trou: [0, 4, 3], fen: [[1.6, 5.3, 1.3, 2.6], [3.5, 5.3, 1.6, 2.9], [5.4, 5.3, 1.3, 2.6], [1.6, 9.9, 1.2, 2.2, 1], [3.5, 9.9, 1.2, 2.2], [5.4, 9.9, 1.2, 2.2, 1]] }, a: { trou: [0, 4, 3], etages: [4.4, 9] }, g: { etages: [4.4, 9], fen: [[3, 5.3, 1.3, 2.6], [9, 5.3, 1.3, 2.6, 1], [6, 9.9, 1.2, 2.2]] }, d: { etages: [4.4, 9], fen: [[3, 5.3, 1.3, 2.6, 1], [9, 5.3, 1.3, 2.6], [6, 9.9, 1.2, 2.2, 1]] } },
    sur: { f: () => { for (let i = 0; i <= 8; i++) { const a = PI * i / 8; boite(Math.cos(a) * 2.15, 2.1 + Math.sin(a) * 1.25 - .25, .15, .55, .55, .3, '#fdf6e0'); } for (const s of [-2.3, 2.3]) boite(s, 0, .2, .65, 2.4, .5, '#d4c8ac'); boite(0, 4.75, .5, 5.4, .2, 1.1, '#fdf6e0'); for (let x = -2.5; x <= 2.5; x += .5) barre([x, 4.95, 1], [x, 6.1, 1], .11, '#3a3640'); barre([-2.6, 6.1, 1], [2.6, 6.1, 1], .18, '#3a3640'); for (const [s, c] of [[-1, '#2a4ea0'], [0, '#f4efe2'], [1, '#c23a30']]) B.quad([s * .55 - .28, 5.1, 1.12], [s * .55 + .28, 5.1, 1.12], [s * .55 + .28, 6, 1.12], [s * .55 - .28, 6, 1.12], C.blanc, c); } },
    toit: (b) => { const y = 14, cx = -13.5, cz = -22; boite(cx, y - .1, cz, 7.8, .35, 12.8, '#fdf6e0'); const t = (a, b_, c_) => B.tri([a, b_, c_], [[C.tuiles.u0, C.tuiles.v0], [C.tuiles.u0 + .1, C.tuiles.v0], [C.tuiles.u0 + .05, C.tuiles.v0 + .1]], '#62708c');
      const p = [[-17.6, y + .2, -15.5], [-9.4, y + .2, -15.5], [-9.4, y + .2, -28.5], [-17.6, y + .2, -28.5]], f0 = [cx, y + 2.8, -19], f1 = [cx, y + 2.8, -25];
      B.quad(p[0], p[1], f0, f0, B.part(C.tuiles, 8, 5, 15), '#62708c'); B.quad(p[1], p[2], f1, f0, B.part(C.tuiles, 13, 5, 15), '#56647e'); B.quad(p[2], p[3], f1, f1, B.part(C.tuiles, 8, 5, 15), '#62708c'); B.quad(p[3], p[0], f0, f1, B.part(C.tuiles, 13, 5, 15), '#6c7a96');
      for (const [a, c_] of [[p[0], f0], [p[1], f0], [p[2], f1], [p[3], f1], [f0, f1]]) bord(a, c_);
      boite(cx, y + 1.4, -22, 2.8, 2.4, 2.8, '#f4ead0', C.crepi); for (const s of [-1, 1]) E.quad([cx - .5, y + 2.1, -20.58], [cx + .5, y + 2.1, -20.58], [cx + .5, y + 3.4, -20.58], [cx - .5, y + 3.4, -20.58], C.fen0); boite(cx, y + 3.8, -22, 3.4, .3, 3.4, '#fdf6e0'); B.tour(cx, y + 4.1, -22, [[1.6, 0], [1.3, .7], [.4, 1.6], [.15, 2.8], [0, 3]], 8, C.blanc, '#3f7a70'); barre([cx, y + 6.8, -22], [cx, y + 8.4, -22], .14, '#e0c060'); S.girouette = [cx, y + 8.4, -22]; } });
  panneau(enseigne('e_mairie', 7.6, 2.5, ['MAIRIE'], '#f4ead0', '#1c1a2c'), -13.5, 11.2, -15.5, 7.6, 2.5);
  solide(-17, -15.5, 0, 14, -28, -16, 'mairie'); solide(-11.5, -10, 0, 14, -28, -16, 'mairie'); solide(-15.5, -11.5, 3, 14, -28, -16, 'mairie');

  /* LE PALACE : fronton en gradins, ailettes, marquise à ampoules, affiche, projecteur sur le toit */
  const palace = { id: 'palace', couvercle: true, x0: 1, x1: 25, z0: -28, z1: -16, h: 17, c: '#b4453e', clair: '#f6e2ae',
    f: { f: { pierres: false, plus: (x, w, H, p) => { for (const s of [0, 1]) { const X = s ? w - 6.6 * p : .6 * p; for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#f2d68c' : '#7c2a34'; x.fillRect(X + i * 1.2 * p, H - 15.4 * p, .5 * p, 8 * p); } } x.fillStyle = '#2a1430'; x.fillRect(8 * p, H - 15.6 * p, 8 * p, 6.6 * p); x.strokeStyle = '#f2d68c'; x.lineWidth = 6; x.strokeRect(8 * p, H - 15.6 * p, 8 * p, 6.6 * p); for (let i = 0; i < 9; i++) { x.strokeStyle = 'rgba(242,214,140,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(12 * p, H - 9 * p); x.lineTo((8.3 + i * .93) * p, H - 15.4 * p); x.stroke(); } K.lettres(x, 'EN CE MOMENT', 12 * p, H - 14.3 * p, p * .95, '#fff2c8', { max: 7.4 * p }); K.lettres(x, 'LA CHOSE', 12 * p, H - 12.2 * p, p * 1.5, '#ff7aa0', { max: 7.2 * p }); K.lettres(x, 'ROSE', 12 * p, H - 10.2 * p, p * 1.5, '#ff7aa0', { max: 7.2 * p }); } }, g: { etages: [7], fen: [[3, 10, 1.6, 3], [6, 10, 1.6, 3, 1], [9, 10, 1.6, 3]] }, d: { etages: [7], fen: [[3, 10, 1.6, 3, 1], [6, 10, 1.6, 3], [9, 10, 1.6, 3, 1]] } },
    vit: [{ face: 'f', u: 0, y: .2, l: 8, h: 5.6, fond: '#f0a84a', carreaux: 4, couleurs: ['#8c2030'], force: 1.5, long: 10, bois: '#7a2c30', plus: (x, w, H) => { for (const X of [.02, .86]) { x.fillStyle = '#9a1e2e'; x.fillRect(w * X, 0, w * .12, H); for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(w * X + i * w * .03, 0, w * .012, H); } } x.fillStyle = '#7a3828'; x.fillRect(w * .42, H * .5, w * .16, H * .5); x.fillStyle = '#e8c060'; x.fillRect(w * .41, H * .46, w * .18, H * .07); K.lettres(x, 'CAISSE', w / 2, H * .62, H * .1, '#ffe9b0', { max: w * .14 }); } },
      { face: 'f', u: -8.6, y: 1, l: 4.2, h: 5.6, fond: '#f4c470', carreaux: 1, plus: (x, w, H) => { x.fillStyle = '#20305a'; x.fillRect(8, 8, w - 16, H - 16); BL.bourgPeindre.ell(x, '#ff5a8c', w * .52, H * .58, w * .34, H * .24); BL.bourgPeindre.ell(x, '#ff8cb0', w * .42, H * .5, w * .14, H * .09); for (const s of [.4, .62]) BL.bourgPeindre.rond(x, '#fff', w * s, H * .55, 7), BL.bourgPeindre.rond(x, '#201030', w * s + 2, H * .56, 3); K.lettres(x, 'ELLE COLLE !', w / 2, H * .16, H * .1, '#ffe070', { max: w - 20 }); K.lettres(x, 'FRAMBOISE', w / 2, H * .9, H * .09, '#fff2c8', { max: w - 20 }); } },
      { face: 'f', u: 8.6, y: 1, l: 4.2, h: 5.6, fond: '#f4c470', carreaux: 1, plus: (x, w, H) => { x.fillStyle = '#e8c86a'; x.fillRect(8, 8, w - 16, H - 16); BL.bourgPeindre.poly(x, '#2c3c6c', [[w * .5, H * .28], [w * .78, H * .86], [w * .22, H * .86]]); BL.bourgPeindre.rond(x, '#b42c2c', w * .5, H * .4, w * .16); K.lettres(x, 'BIENTÔT', w / 2, H * .16, H * .1, '#8c1c1c', { max: w - 20 }); K.lettres(x, 'LE PORRIDGE', w / 2, H * .93, H * .08, '#2c1c30', { max: w - 20, ombre: null }); } }],
    toit: (b) => { plat(b, '#4e4458', 1.1); S.couvercle(true); boite(13, 16.9, -15.9, 24.6, .5, .6, '#f6e2ae'); B.quad([25, 0, -16.05], [1, 0, -16.05], [1, 17, -16.05], [25, 17, -16.05], C.carton, '#c9a878');
      for (const [l, h, y] of [[18, 1.6, 17.9], [12, 1.4, 19.4], [6.5, 1.3, 20.7]]) { boite(13, y, -16.45, l, h, .7, '#c2534a', C.crepi); boite(13, y + h - .1, -16.45, l + .5, .3, 1, '#f6e2ae'); }
      for (const x of [1.6, 7, 19, 24.4]) { boite(x, 6.5, -15.75, .7, x > 2 && x < 24 ? 14 : 12.6, .55, '#f6e2ae'); B.tour(x, x > 2 && x < 24 ? 20.5 : 19.1, -15.75, [[.55, 0], [.3, .5], [0, 1.1]], 8, C.blanc, '#e8b848'); }
      S.couvercle(false);
      for (let x = 3.5; x < 23; x += 2.8) if (x < 9 || x > 17) boite(x, 17.2, -27, 1.6, 1.3, 1.2, '#7c8894'); } };
  maison(palace);
  { S.couvercle(true); const g = enseigne('e_palace', 13, 3.2, ['LE PALACE'], '#38182e', '#ffe9a0', { p: 26 }); panneau(g, 13, 17.3, -15.6, 12.6, 3.1, '#f6e2ae', 0);
    /* marquise */ boite(13, 6.1, -14.6, 20, .5, 3, '#f6e2ae'); boite(13, 6.6, -14.6, 19, .4, 2.4, '#8c2f3c');
    const m = enseigne('e_marquise', 19, 1.3, ['★ CE SOIR : LA PREMIÈRE ★'.replace(/★/g, '-')], '#fbf0cc', '#8c1c28', { ombre: null }); panneau(m, 13, 5, -13.2, 19, 1.3, '#d8a848', 0);
    for (let x = 3.4; x <= 22.6; x += .9) for (const y of [4.85, 6.55]) S.ampoules.push([x, y, -12.9]);
    for (let z = -15.6; z < -13.2; z += .9) for (const x of [2.9, 23.1]) S.ampoules.push([x, 6, z]);
    for (let x = 6.8; x <= 19.2; x += .8) for (const y of [17.15, 20.7]) S.ampoules.push([x, y, -15.3]);
    for (let y = 17.9; y < 20.7; y += .8) for (const x of [6.4, 19.6]) S.ampoules.push([x, y, -15.3]);
    for (const x of [3.6, 22.4]) barre([x, 9.5, -16], [x, 6.6, -13.6], .12, '#3a3040');
    S.couvercle(false);
    /* tapis rouge et potelets */ boite(13, 0, -13.7, 5, .06, 4.4, '#a8202c'); for (const x of [10, 16]) for (const z of [-14.8, -11.9]) { B.cyl(x, 0, z, .18, 2, C.blanc, '#e8c058', 7); S.boule(x, 2.1, z, .28, '#f0d070'); } for (const x of [10, 16]) barre([x, 1.75, -14.8], [x, 1.75, -11.9], .2, '#8c1c30');
    /* le projecteur, trépied sur le toit */ for (const [a, b_] of [[-1.3, -.8], [1.3, -.8], [0, 1.5]]) barre([13 + a, 17, -22 + b_], [13, 19.2, -22], .28, '#3c3a44'); S.solides.push({ genre: 'cylindre', x: 13, y: 18.5, z: -22, r: 1.6, h: 3, qui: 'projecteur' }); }

  /* la biscuiterie : toit en dents de scie, haute cheminée, deux portes avec jour, enseigne détachable */
  const bisc = { id: 'biscuiterie', x0: 37, x1: 50, z0: -28, z1: -16, h: 12, c: '#c96a48', clair: '#f2dcb0', brique: true, creux: true,
    f: { f: { etages: [5.2], trou: [-3, 3, 4.4], fen: [[8.2, 1.4, 1.8, 2.8], [11, 1.4, 1.8, 2.8], [2, 6, 1.6, 2.2], [5, 6, 1.6, 2.2, 1], [8, 6, 1.6, 2.2], [11, 6, 1.6, 2.2]] }, g: { etages: [5.2], trou: [0, 3, 4.4], fen: [[2, 1.4, 1.6, 2.8], [10, 1.4, 1.6, 2.8], [2, 6.4, 1.6, 2.4], [6, 6.4, 1.6, 2.4], [10, 6.4, 1.6, 2.4, 1]] }, a: { fen: [[3, 6, 1.6, 2.2], [9, 6, 1.6, 2.2]] }, d: { fen: [[4, 6, 1.6, 2.2], [8, 6, 1.6, 2.2, 1]] } },
    sur: {}, toit: (b) => { for (let i = 0; i < 3; i++) { const x0 = 37 + i * 13 / 3, x1 = x0 + 13 / 3; B.quad([x0, 12.1, -15.7], [x1, 12.1, -15.7], [x1, 12.1, -28.3], [x0, 12.1, -28.3], C.blanc, '#4c4854');
        B.quad([x0, 14.6, -15.7], [x1, 12.1, -15.7], [x1, 12.1, -28.3], [x0, 14.6, -28.3], B.part(C.tuiles, 13, 5, 15), '#7c8496');
        E.quad([x0, 12.2, -28.3], [x0, 12.2, -15.7], [x0, 14.5, -15.7], [x0, 14.5, -28.3], C.fen2, '#a89878');
        for (const z of [-15.75, -28.25]) { const u = C.crepi; B.tri(z > -20 ? [[x0, 12, z], [x1, 12, z], [x0, 14.6, z]] : [[x1, 12, z], [x0, 12, z], [x0, 14.6, z]], [[u.u0, u.v0], [u.u0 + .1, u.v0], [u.u0, u.v0 + .1]], '#c96a48'); }
        bord([x0, 14.6, -15.7], [x1, 12.1, -15.7]); bord([x0, 14.6, -28.3], [x0, 14.6, -15.7]); bord([x0, 12, -15.7], [x0, 14.6, -15.7]); }
      B.tour(47.6, 12, -25, [[1.3, 0], [1.05, 7.5], [1.35, 7.6], [1.35, 8.3], [.9, 8.3]], 10, B.part(C.brique, 6, 8, 26), '#d8a490'); S.fumees.push([47.6, 21, -25]); } };
  maison(bisc);
  for (const f of ['f', 'g']) O.surFace(bisc, f, () => { const u = f === 'f' ? -3 : 0; boite(u, 1, .1, 3, 3.4, .3, '#35606a', C.bois); boite(u, 4.4, .25, 3.8, .35, .6, '#f2dcb0'); E.quad([u - .9, 2.8, .27], [u + .9, 2.8, .27], [u + .9, 4, .27], [u - .9, 4, .27], C.fen2); barre([u + 1, 2.4, .3], [u + 1.3, 2.4, .3], .25, '#f0c858'); boite(u, 0, -.9, 3, .05, 1.8, '#1a1014'); O.flaque(3.4, 1, '#ffb050', .8, 5); });
  S.volets.push({ id: 'biscuiterie', jour: true, m: new T.Matrix4().compose(new T.Vector3(40.5, .55, -15.7), new T.Quaternion(), new T.Vector3(3.2, 1.1, 1)) }, { id: 'biscuiterie', jour: true, m: new T.Matrix4().compose(new T.Vector3(36.7, .55, -22), new T.Quaternion().setFromEuler(new T.Euler(0, -PI / 2, 0)), new T.Vector3(3.2, 1.1, 1)) });
  for (const [x0, x1, y0, y1, z0, z1] of [[37, 39, 0, 12, -16.8, -16], [42, 50, 0, 12, -16.8, -16], [39, 42, 4.4, 12, -16.8, -16], [39, 42, 1, 4.4, -16.6, -16.2], [37, 37.8, 0, 12, -28, -23.5], [37, 37.8, 0, 12, -20.5, -16.8], [37, 37.8, 4.4, 12, -23.5, -20.5], [37.2, 37.6, 1, 4.4, -23.5, -20.5], [49.2, 50, 0, 12, -28, -16], [37, 50, 0, 12, -28, -27.2], [37, 50, 11.4, 12, -28, -16]]) solide(x0, x1, y0, y1, z0, z1, 'biscuiterie');
  S.gruau = enseigne('e_gruau', 11, 4, ['GRUAU', 'BISCUITS'], '#fadc6c', '#8c1a10', {});
  for (const x of [41.5, 47]) barre([x, 9.6, -16], [x, 9.6, -15.5], .25, '#3a3040');

  /* les deux silos */
  for (const z of [-25.2, -17.4]) { B.tour(55.5, 0, z, [[3.2, 0], [3.2, 19]], 14, B.part(C.crepi, 14, 19, 16, al), '#c9c4ba'); for (const y of [1, 7, 13, 19]) B.tour(55.5, y, z, [[3.3, 0], [3.42, .2], [3.3, .45]], 14, C.blanc, '#8a8490'); B.tour(55.5, 19.4, z, [[3.6, 0], [1.2, 2.4], [.5, 2.7], [.5, 3.6], [0, 3.8]], 14, B.part(C.tuiles, 14, 4, 15, al), '#a8584a'); for (const s of [-.6, .6]) barre([55.5 + s, 0, z + 3.45], [55.5 + s, 19, z + 3.45], .18, '#5a5460'); for (let y = 1; y < 19; y += 1.1) barre([54.9, y, z + 3.45], [56.1, y, z + 3.45], .14, '#5a5460'); boite(53, 0, z + 1.6, 1.4, 1.8, 1.2, '#8c5a34', C.bois); S.solides.push({ genre: 'cylindre', x: 55.5, y: 11, z, r: 3.2, h: 22, qui: 'silos' }); S.pieds.push([52.8, 58.2, z - 2.6, z + 2.6]); }
  panneau(enseigne('e_avoine', 6, 2.1, ['AVOINE'], '#f4ead0', '#2c4018'), 55.5, 14.3, -13.6, 7, 2.5);
  panneau(enseigne('e_complet', 5.4, 1.8, ['COMPLET'], '#b82c20', '#fff6e0'), 55.5, 9.6, -13.6, 6.4, 2.2);
  barre([55.5, 19, -25.2], [55.5, 19, -17.4], .5, '#6a6470');

  /* ═══ rang du milieu ═══ */
  /* garage : toit en tonneau, fronton à redans */
  maison({ id: 'garage', x0: -58, x1: -46, z0: -4, z1: 12, h: 8, c: '#7aa69a', clair: '#efe6cc', f: { f: { etages: [5.4], pierres: false, plus: (x, w, H, p) => { x.fillStyle = '#c23a30'; x.fillRect(0, H - 6.2 * p, w, .5 * p); K.lettres(x, 'ESSENCE - HUILE', w / 2, H - 6.9 * p, p * .75, '#fdf0d0', { max: w - 40 }); } }, d: { fen: [[4, 2.5, 2.2, 2.4], [8, 2.5, 2.2, 2.4, 1], [12, 2.5, 2.2, 2.4]] }, g: { fen: [[8, 2.5, 2.2, 2.4]] } },
    vit: [{ face: 'f', u: -1, y: 0, l: 7, h: 4.6, objet: ['velo', 'boite'], carreaux: 1, fond: '#e8a050', couleurs: ['#2c4c8c', '#a83424', '#3c6c4c'], force: 1.1, plus: (x, w, H) => { for (let y = 0; y < H * .46; y += 9) { x.fillStyle = y % 18 ? '#8a98a0' : '#a8b4ba'; x.fillRect(0, y, w, 9); } } }],
    sur: { f: () => { const a = 4.4; B.cyl(a, 0, 1.6, .5, 2.4, C.blanc, '#c8342c', 9); S.boule(a, 2.9, 1.6, .55, '#f4ecd0'); barre([a, 1.8, 1.9], [a + 1, .5, 2], .16, '#222028'); } },
    toit: (b) => { const prof = []; for (let i = 0; i <= 8; i++) { const a = PI * i / 8; prof.push([-Math.cos(a), Math.sin(a)]); } B.pousser(-52, 0, 4, PI / 2); const pr = prof.map(([z, y]) => [z * 6.3, 8 + y * 2.9]); B.prisme(-8.2, 8.2, pr, B.part(C.tuiles, 16, 3, 15), '#9aa4b4'); for (const x of [-8.2, -4, 0, 4, 8.2]) for (let i = 0; i < 8; i++) barre([x, pr[i][1] + .1, pr[i][0]], [x, pr[i + 1][1] + .1, pr[i + 1][0]], .3, x * x > 60 ? '#d9b67c' : '#646c7c'); B.tirer();
      for (const [l, h, y] of [[12, 1.6, 8], [8, 1.4, 9.6], [4.5, 1.2, 11]]) { boite(-52, y, 12, l, h, .6, '#86b2a6', C.crepi); boite(-52, y + h - .08, 12, l + .4, .25, .9, '#efe6cc'); } } });
  panneau(enseigne('e_garage', 12, 2.4, ['GARAGE MOULIN'], '#1c2c48', '#ffe06c'), -52, 7.4, 13, 12, 2.4);
  S.roue = [-52, 12.9, 12.3];

  /* maison Pichon : étroite, pignon pointu, cheminée de travers, rideau qui bouge */
  maison({ id: 'pichon', x0: -35, x1: -31, z0: -4, z1: 12, h: 9, c: '#d6a0b4', f: { f: { etages: [4.6], fen: [[2, 5.4, 1.8, 2.6]], portes: [[2, 1.8, 3.4, '#4a6c48']], volets: '#5a7a52', fleurs: true }, g: { fen: [[4, 5.4, 1.6, 2.4], [11, 5.4, 1.6, 2.4, 1], [8, 1.6, 1.6, 2.2]], volets: '#5a7a52' }, d: { fen: [[4, 5.4, 1.6, 2.4, 1], [11, 5.4, 1.6, 2.4], [8, 1.6, 1.6, 2.2]], volets: '#5a7a52' } },
    toit: (b) => { pignonBas(b, 9, 4.2, true, '#7c4c6c'); B.pousser(-34, 10.4, 1, 0, 0, .12); chemin(0, 0, 0, 3.6, true); B.tirer(); E.pousser(-33, 9.9, 12.08); E.quad([-.6, 0, 0], [.6, 0, 0], [.6, 1.3, 0], [-.6, 1.3, 0], C.fen2); E.tirer(); boite(-33, 9.7, 12.2, 1.6, .2, .4, CR); gouttiere(b); } });
  S.rideau = [-33, 5.4, 12.45];

  /* hôtel du lait : mansarde d'ardoise, lucarnes */
  maison({ id: 'hotel', x0: -17, x1: -10, z0: -4, z1: 12, h: 9, c: '#e0b86c', f: { f: { etages: [4.6], fen: [[1.9, 5.4, 1.5, 2.6], [5.1, 5.4, 1.5, 2.6]], portes: [[3.5, 2.2, 3.6, '#7c2c30']], volets: '#7c3c38', fleurs: true }, g: { etages: [4.6], fen: [[3, 5.4, 1.5, 2.6, 1], [8, 5.4, 1.5, 2.6], [13, 5.4, 1.5, 2.6]] }, d: { etages: [4.6], fen: [[3, 5.4, 1.5, 2.6], [8, 5.4, 1.5, 2.6, 1], [13, 5.4, 1.5, 2.6], [3, 1.4, 1.5, 2.6], [8, 1.4, 1.5, 2.6], [13, 1.4, 1.5, 2.6, 1]], volets: '#7c3c38' } },
    toit: (b) => { const y = 9, q = (a, b_, c, d, co) => B.quad(a, b_, c, d, B.part(C.tuiles, 10, 4, 15, al), co); const o = [[-17.5, y, 12.5], [-9.5, y, 12.5], [-9.5, y, -4.5], [-17.5, y, -4.5]], h = [[-16.3, y + 2.6, 11], [-10.7, y + 2.6, 11], [-10.7, y + 2.6, -3], [-16.3, y + 2.6, -3]];
      q(o[0], o[1], h[1], h[0], '#5c6888'); q(o[1], o[2], h[2], h[1], '#505c7a'); q(o[2], o[3], h[3], h[2], '#5c6888'); q(o[3], o[0], h[0], h[3], '#687494'); B.quad(h[0], h[1], h[2], h[3], C.crepi, '#474e64');
      for (let i = 0; i < 4; i++) { bord(o[i], h[i]); bord(h[i], h[(i + 1) % 4]); barre(o[i], o[(i + 1) % 4], .45, CR); }
      for (const x of [-15, -12]) { boite(x, y + .2, 11.8, 1.6, 1.9, .9, CR); E.quad([x - .55, y + .45, 12.27], [x + .55, y + .45, 12.27], [x + .55, y + 1.8, 12.27], [x - .55, y + 1.8, 12.27], C.fen1); boite(x, y + 2.1, 11.7, 2, .3, 1.3, '#505c7a'); }
      chemin(-15.5, 11, 0, 2, true); chemin(-11.5, 11, 5, 2); } });
  panneau(enseigne('e_hotel', 8.6, 3.6, ['HÔTEL', 'DU LAIT'], '#5c1c28', '#fff0c0'), -13.5, 3.2, 13.6, 8.6, 3.6);

  /* pompiers : porte rouge, tour de séchage */
  maison({ id: 'pompiers', x0: 37, x1: 50, z0: -4, z1: 12, h: 8, c: '#e2d0aa', f: { f: { etages: [5.4], pierres: true, portes: [[4.2, 5.4, 4.8, '#c02c24']], fen: [[10, 1.6, 2, 2.6]] }, g: { fen: [[4, 2.4, 2, 2.6], [11, 2.4, 2, 2.6, 1]] }, d: { fen: [[5, 2.4, 2, 2.6, 1], [12, 2.4, 2, 2.6]] } },
    toit: (b) => { plat(b, '#6e5c5a', .9); for (const s of [-.6, .6]) barre([39 + s, 8.3, -2.5], [44.5 + s, 8.3, 2.5], .22, '#c89058'); for (let i = 0; i < 9; i++) barre([38.4 + i * .65, 8.3, -2.2 + i * .59], [39.6 + i * .65, 8.3, -2.2 + i * .59], .16, '#c89058'); B.cyl(44, 8, 6.5, 1.5, 2.2, C.bois, '#a8704c', 12); for (const y of [8.4, 9.6]) B.cyl(44, y, 6.5, 1.57, .25, C.blanc, '#4c4650', 12); barre([43, 8, 1], [43, 11, 1], .3, '#5c5864'); B.tour(43, 11, 1, [[.9, 0], [.9, .5], [.5, 1], [0, 1.1]], 10, C.blanc, '#c8382c'); for (const [x, z] of [[48.6, 9], [48.6, 10]]) { boite(x, 8, z, .7, 1.1, .7, '#2c2430'); boite(x + .25, 8, z, 1.1, .45, .7, '#2c2430'); } for (let i = 0; i < 3; i++) boite(39.5 + i * 1.3, 8.05, -2.8 + 11, .9, .7, .9, ['#c8382c', '#e8b83c', '#c8382c'][i]); boite(47.4, 8, 0, 3.4, 4, 3.4, '#c85a44', C.brique, { ppc: 26 }); E.quad([46.7, 9.4, 1.75], [48.1, 9.4, 1.75], [48.1, 11, 1.75], [46.7, 11, 1.75], C.fen2); B.tour(47.4, 12, 0, [[2.8, 0], [0, 2.2]], 4, C.blanc, '#8c2c28'); barre([47.4, 14.2, 0], [47.4, 15.4, 0], .14, '#e0c060');
      for (let i = 0; i < 3; i++) B.tour(40.5 + i * .02, 8.1, 7, [[1.5 - i * .35, i * .3], [1.8 - i * .35, i * .3 + .15], [1.5 - i * .35, i * .3 + .3]], 12, C.blanc, i % 2 ? '#b8b0a0' : '#d8d0bc'); barre([38.5, 8.4, 9], [44, 8.4, 9], .25, '#8c2c28'); for (let x = 39; x < 44; x += .9) barre([x, 8.4, 8.4], [x, 8.4, 9.6], .18, '#8c2c28'); barre([38.5, 8.4, 8.4], [44, 8.4, 8.4], .25, '#8c2c28'); barre([38.5, 8.4, 9.6], [44, 8.4, 9.6], .25, '#8c2c28'); } });
  panneau(enseigne('e_pompiers', 11, 3.4, ['POMPIERS', '(VOLONTAIRES)'], '#a8221c', '#fff6dc'), 43.5, 3.9, 13.6, 11, 3.4);

  /* lavoir : ouvert, charpente, bassin, linge */
  { for (const x of [53.3, 58.7]) for (const z of [-3.7, 4, 11.7]) boite(x, 0, z, .55, 6, .55, '#8c5c3c', C.bois); boite(56, 0, -3.7, 6, 3.4, .5, '#d8c8a8', C.crepi); for (const z of [-3.7, 11.7]) barre([53.3, 5.9, z], [58.7, 5.9, z], .45, '#7c4c30');
    B.pousser(56, 0, 4, PI / 2); const pr = [[-3.6, 6], [0, 8.6], [3.6, 6]]; B.prisme(-8.4, -2.4, pr, B.part(C.tuiles, 6, 5, 15), '#b86048'); B.prisme(2.4, 8.4, pr, B.part(C.tuiles, 6, 5, 15), '#b86048'); for (const x of [-8.4, -2.4, 2.4, 8.4]) { bord([x, 6, -3.6], [x, 8.6, 0]); bord([x, 8.6, 0], [x, 6, 3.6]); } bord([-8.4, 8.6, 0], [8.4, 8.6, 0]); B.tirer();
    for (const [x, z, l, p] of [[56, 1, 4.4, .5], [56, 8, 4.4, .5], [54, 4.5, .5, 7], [58, 4.5, .5, 7]]) boite(x, 0, z, l, 1, p, '#b8b0a4', C.crepi); S.eaux.push([54.2, 57.8, .65, 1.2, 7.8]);
    barre([53.3, 4.6, 4], [58.7, 4.6, 4], .08, '#eee4cc'); for (const [x, c, l] of [[54.3, '#f4f0e8', 1.3], [56, '#d85a6a', .9], [57.4, '#6a8ac0', 1.1]]) B.quad([x - l / 2, 2.6, 4.2], [x + l / 2, 2.7, 3.9], [x + l / 2, 4.6, 4], [x - l / 2, 4.6, 4], C.blanc, c);
    for (const [x, z] of [[53.3, -3.7], [58.7, -3.7], [53.3, 4], [58.7, 4], [53.3, 11.7], [58.7, 11.7]]) solide(x - .3, x + .3, 0, 6, z - .3, z + .3, 'lavoir'); solide(54, 58, 0, 1, 1, 8, 'lavoir'); solide(53, 59, 0, 3.4, -4, -3.4, 'lavoir'); S.pieds.push([53.5, 58.5, 1, 8]);
    panneau(enseigne('e_lavoir', 6, 2, ['LAVOIR'], '#f0e8cc', '#14305c'), 56, 5, 12.1, 6, 2); }

  /* ═══ rangée de devant : h 6, enseignes sur les toits, face à nous ═══ */
  const devant = (id, x0, x1, c, toitC, vit, o) => { o = o || {}; const L = x1 - x0;
    return maison({ id, x0, x1, z0: 23, z1: 34, h: 6, c, f: Object.assign({ f: { pierres: true }, a: { pierres: true }, g: { fen: [[3, 1.8, 1.8, 2.6], [8, 1.8, 1.8, 2.6, 1]] }, d: { fen: [[3, 1.8, 1.8, 2.6, 1], [8, 1.8, 1.8, 2.6]] } }, o.f),
      vit: [Object.assign({ face: 'f', l: L - 1.3, h: 4, y: .9, long: 3.6, saillie: 1.5, toitBaie: toitC }, vit), Object.assign({ face: 'a', l: L - 1.3, h: 4, y: .9, long: 8 }, vit)], toit: o.toit || ((b) => { (o.face ? pignonBas(b, 6, o.hr || 2.8, true, toitC) : pignonBas(b, 6, o.hr || 2.8, false, toitC)); gouttiere(b); }), sur: o.sur }); };
  const surToit = (nom, x, l, h, lignes, fond, encre, y, z) => { const g = enseigne(nom, l, h, lignes, fond, encre, {}); y = y || 7.6; z = z || 32.9; for (const s of [-1, 1]) barre([x + s * l * .36, 5.8, z - .3], [x + s * l * .36, y + .3, z - .3], .3, '#5a3c28'); panneau(g, x, y, z, l, h, '#e0c48c'); };

  devant('quincaillerie', -58, -46, '#c8a060', '#a85038', { objet: ['seau', 'boite', 'seau', 'bouteille'], couleurs: ['#8a98a4', '#b83c2c', '#4c7c5c'] }, { hr: 3 });
  surToit('e_quinc', -52, 12.4, 2.7, ['QUINCAILLERIE'], '#3c5c48', '#ffe8a8');
  chemin(-55, 7.5, 26, 2.6, true);
  for (const [x, c] of [[-56.5, '#8a98a4'], [-55, '#b8483c'], [-48, '#8a98a4']]) B.tour(x, 0, 35.3, [[0, 0], [.6, 0], [.8, 1.4], [.9, 1.45]], 9, C.blanc, c);

  devant('coiffeur', -35, -31, '#8cb4c4', '#c4607c', { objet: ['casque', 'bouteille'], couleurs: ['#c84878', '#4c7ca0'], carreaux: 1, couleur: '#ffc0a0' }, { face: true, hr: 3.4 });
  surToit('e_coiffeur', -33, 10.4, 2.7, ['PERMANENTES'], '#fbe4ea', '#6c0c3c', 6.9, 35.3);
  /* le casque-séchoir géant */ B.tour(-33, 9.3, 27, [[2, 0], [2, .5], [1.6, 1.6], [.8, 2.2], [0, 2.35]], 12, C.blanc, '#d4e4e8'); B.tour(-33, 9.1, 27, [[2.15, 0], [2.15, .35]], 12, C.blanc, '#c84878'); barre([-33, 8.6, 25.5], [-33, 10, 25], .4, '#8a94a0');

  devant('pharmacie', -17, -10, '#eae2d0', '#4c7c6c', { objet: ['bocal', 'bouteille', 'boite'], couleurs: ['#2c8c5c', '#8c5cc0', '#3c7cb0'], couleur: '#d8ffcc', force: 1 }, {});
  surToit('e_pharma', -13.6, 9.4, 2.7, ['PHARMACIE'], '#fbf8ea', '#0c4c2c', 7.2);
  for (const [x, y] of [[-12, 11]]) { barre([x, 6, 29], [x, y - 1, 29], .35, '#3a4a48'); S.croix = [x, y, 29.2]; }

  devant('epicerie', 0, 13, '#d8a04c', '#8c4438', { objet: ['bocal', 'pain', 'bocal', 'bouteille'], couleurs: ['#4c8c34', '#c8842c', '#b8382c'], force: 1.3, auvent: ['#2c6c4c'] }, { hr: 2.6 });
  surToit('e_epic', 6.3, 13.4, 2.6, ['AU BON CORNICHON'], '#1c4c2c', '#fff0a8', 7.4);
  panneau(enseigne('e_sel', 9.6, 3.4, ['SEL', 'EN PROMOTION'], '#fdf6e0', '#a41408'), 6.2, 9.4, 27, 9.6, 3.4);
  /* le cornichon géant */ B.pousser(12.4, 10.2, 32.6, 0, 0, -.5); B.tour(0, 0, 0, [[0, 0], [.7, .4], [.9, 1.6], [.75, 3], [0, 3.6]], 9, C.blanc, '#5c8c34'); for (let i = 0; i < 9; i++) S.boule(Math.sin(i * 2.4) * .7, .6 + i * .3, Math.cos(i * 2.4) * .7, .18, '#7cac48'); B.tirer();
  chemin(2, 7.5, 26, 2.6, true);

  devant('mercerie', 15, 26, '#a890c0', '#5c5480', { objet: ['bobine', 'bobine', 'boite'], couleurs: ['#d84868', '#3c8cb0', '#e8b040', '#5ca060'], auvent: ['#7c3c8c'] }, {});
  surToit('e_merc', 19.4, 9.4, 2.7, ['MERCERIE'], '#f0e0f0', '#5c2870', 7.4);
  /* la bobine géante */ B.tour(24.5, 8.6, 28.5, [[0, 0], [1.9, 0], [1.9, .45], [1.2, .5], [1.45, 1.6], [1.2, 2.8], [1.9, 2.85], [1.9, 3.3], [0, 3.3]], 12, C.blanc, '#d84868'); for (const y of [8.6, 11.45]) B.tour(24.5, y, 28.5, [[0, 0], [1.95, 0], [1.95, .5], [0, .5]], 12, C.bois, '#e8c088'); barre([24.5, 12, 30.4], [22, 7.5, 34.3], .1, '#d84868');

  devant('laitier', 37, 50, '#dceaf0', '#4c8cb4', { objet: ['bouteille', 'bouteille', 'boite'], couleurs: ['#f4f4ee', '#dceaf4', '#4c7cb0'], couleur: '#cfe8ff', fond: '#d8ecf4', auvent: ['#3c7cb4'] }, {});
  surToit('e_lait', 43, 11, 2.7, ['LAIT & FROID'], '#f0f8fc', '#1c4c8c', 7.6);
  /* le bidon géant */ B.tour(48.4, 7.6, 28.5, [[0, 0], [1.6, 0], [1.7, 2.6], [1, 3.6], [.9, 4.4], [1.25, 4.6], [1.25, 4.9], [0, 5]], 12, B.part(C.crepi, 10, 5, 16), '#c4ccd8'); for (const y of [8.2, 9.8]) B.tour(48.4, y, 28.5, [[1.68, 0], [1.82, .15], [1.68, .3]], 12, C.blanc, '#8a94a4');

  devant('modiste', 53, 59, '#e8b4a0', '#7c4058', { objet: ['chapeau'], couleurs: ['#8c2c4c', '#2c4c6c', '#c8942c'], carreaux: 2 }, { face: true, hr: 3 });
  surToit('e_mod', 55.8, 8.6, 2.7, ['CHAPEAUX'], '#3c1428', '#ffe4d0', 6.9, 35.3);
  /* le chapeau géant */ B.pousser(56, 9.2, 27.5, 0, -.12, .18); B.tour(0, 0, 0, [[0, 0], [3, 0], [3.1, .3], [1.6, .45], [1.45, 2], [0, 2.3]], 14, C.blanc, '#2c4064'); B.tour(0, .5, 0, [[1.64, 0], [1.6, .55]], 14, C.blanc, '#d8a43c'); B.tirer();
};
})(typeof window !== 'undefined' ? window : globalThis);
