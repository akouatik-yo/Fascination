/* Paillasse & Compagnie · pc-mac-paillasse.js : la hotte, le bec de laiton, la balance à fléau et l'agitateur, en vraie 3D.
 *  PC.decor['m-hotte' | 'bec-laiton' | 'balance-trebuchet' | 'agitateur'] = (f, v). Après pc-decor-objets.js (PC.outils).
 *  Vitres de la hotte : laissées ouvertes (verrerie = agent R), seuls deux reflets fins les signalent.
 *  Les parties mobiles de la paillasse (virole, molette de gaz, plateaux, vitesse) sont modelées aux places que nommera leur commande (contrat § 7). Marche dans Node.
 */
(function (R) {
'use strict';
const PC = R.PC, D = PC.decor, PI = Math.PI, sin = Math.sin, cos = Math.cos, { K, T, cyl, bx, bo, laiton, boule, coquille, lisser } = PC.outils, ton = (c, k) => R.GR.ton(c, k);

D['m-hotte'] = (f) => { const l = 90, p = 85, bois = K.miel, metal = '#a7b0ae', metalS = '#7d8886';
  /* le meuble bas : plinthe, corps, deux portes à panneau, un tiroir */
  bx(f, l - 6, 8, p - 8, K.sombre); bo(f, l, 66, p, K.chene, { y: 8, motif: 'boisy', biseau: .8 });
  for (const s of [-1, 1]) { const x = s * 21.6; bo(f, 40, 46, 2, bois, { x, y: 11, z: p / 2 + .6, motif: 'boisy' }); bx(f, 30, 36, .6, K.chene, { x, y: 16, z: p / 2 + 1.7, motif: 'boisy' }); bx(f, 25, 31, .8, ton(bois, .08), { x, y: 18.5, z: p / 2 + 1.9, motif: 'boisy', trait: false }); boule(f, 1.8, x - s * 15.6, 38, p / 2 + 3, K.laiton, { brille: .9 }); for (const y of [17, 49]) bx(f, 1.4, 5, 1, K.laitonS, { x: x + s * 19.4, y, z: p / 2 + 1.6, menu: true });
    bo(f, 40, 13, 2, bois, { x, y: 59, z: p / 2 + .6, motif: 'boisx' }); coquille(f, x, 66.6, p / 2 + 1.8, 4); }
  /* la paillasse de grès émaillé et son rebord */
  bo(f, l + 4, 3, p + 4, K.sombre, { y: 73.4 }); bo(f, l + 3, 3.6, p + 3, '#b3aa95', { y: 76, brille: .12 }); /* au soleil et sous la lampe, une faïence blanche brûlait */
  /* la cage : quatre montants à nervure, traverses, fond clair, châssis à guillotine relevé */
  for (const s of [-1, 1]) for (const q of [-1, 1]) { bo(f, 3.6, 60, 3.6, metal, { x: s * (l / 2 - 1.8), y: 79.4, z: q * (p / 2 - 1.8), brille: .4 }); bx(f, 1.2, 60, .6, metalS, { x: s * (l / 2 - 1.8), y: 79.4, z: q * (p / 2 + .2), trait: false }); }
  bx(f, l - 6, 60, 1.4, '#c3c9bf', { y: 79.4, z: -p / 2 + 1.4 }); for (let i = -2; i <= 2; i++) bx(f, .5, 60, .3, '#a5ada5', { x: i * 17, y: 79.4, z: -p / 2 + 2.2, trait: false }); for (let j = 1; j < 4; j++) bx(f, l - 6, .5, .3, '#a5ada5', { y: 79.4 + j * 15, z: -p / 2 + 2.2, trait: false });
  for (const s of [-1, 1]) { bx(f, 2.4, 2.4, p - 6, metal, { x: s * (l / 2 - 1.8), y: 118 }); }
  bo(f, l - 6, 3.4, 3, metal, { y: 116, z: p / 2 - 1.4, brille: .4 }); bo(f, l - 6, 2.4, 2.4, metalS, { y: 137, z: p / 2 - 1.6 });
  for (const s of [-1, 1]) boule(f, 1.3, s * 16, 116, p / 2 + 1.6, K.laiton, { brille: .9 }); laiton(f, [-16, 116, p / 2 + 1.6], [16, 116, p / 2 + 1.6], .7);
  /* reflets dessinés sur la vitre du châssis */
  for (const [x, a] of [[-26, 9], [-19, 5], [24, 7]]) f.barre([x, 122, p / 2 - 1], [x + a, 135, p / 2 - 1], .24, { couleur: '#f4f8f6', cotes: 3, trait: false });
  /* à l'intérieur : deux potences et leurs noix, une plaque */
  for (const x of [-20, 14]) { bo(f, 14, 1.4, 11, K.fonte, { x, y: 79.6, z: -8 }); f.barre([x - 4, 81, -10], [x - 4, 114, -10], .7, { couleur: '#b3b9bb', brille: .9, cotes: 8 }); for (const y of [95, 108]) { bo(f, 3, 3, 3, K.laiton, { x: x - 4, y: y - 1.5, z: -10, brille: .85 }); laiton(f, [x - 3, y, -10], [x + 3, y, -9], .4); f.tore(3, .4, { x: x + 6, y, z: -9, couleur: K.acierS, cotes: 18, tube: 4, brille: .6 }); } }
  bo(f, 18, 4, 14, K.acierS, { x: 28, y: 79.6, z: 6, brille: .5 }); cyl(f, 5.4, 5.4, .8, K.fonte, { x: 28, y: 83.6, z: 6, cotes: 20 }); cyl(f, 1.8, 1.8, 2, K.rouge, { x: 33, y: 81, z: 13.6, axe: 'z' });
  /* la corniche, le chapeau de tôle à quatre pans et ses rivets, le conduit à colliers */
  bo(f, l + 3, 5, p + 3, metalS, { y: 139.4, brille: .4 }); bx(f, l + 4, 1, p + 4, metal, { y: 142.4, trait: false });
  f.lisse(false); f.boite(l + 1, 26, p + 1, { y: 144.4, l2: 30, p2: 30, couleur: metal, brille: .4 }); f.lisse(true);
  for (const s of [-1, 1]) { f.barre([s * (l / 2 + .5), 144.6, p / 2 + .5], [s * 15, 170.4, 15], .7, { couleur: metalS, cotes: 4 }); for (let i = 1; i < 6; i++) boule(f, .7, s * (l / 2 - 2 - i * 5.4), 146, p / 2 - i * .2, ton(metal, .2), { cotes: 5, etages: 3, trait: false, menu: true }); }
  cyl(f, 15, 14, 5, metalS, { y: 170, cotes: 28, brille: .5 }); cyl(f, 12, 12, 56, metal, { y: 174, cotes: 28, brille: .55 }); for (const y of [184, 206]) { cyl(f, 12.9, 12.9, 2.4, metalS, { y, cotes: 28, brille: .5 }); for (let i = 0; i < 8; i++) boule(f, .7, sin(i * PI / 4) * 13, y + 1.2, cos(i * PI / 4) * 13, ton(metal, .2), { cotes: 5, etages: 3, trait: false, menu: true }); }
  /* le manomètre et les robinets en façade */
  cyl(f, 5, 5, 2.4, K.laiton, { x: -33, y: 170 - 25, z: p / 2 - 4, axe: 'z', cotes: 22, brille: .9 }); cyl(f, 4, 4, .4, K.creme, { x: -33, y: 145, z: p / 2 - 2.6, axe: 'z', cotes: 22, trait: false }); f.barre([-33, 145, p / 2 - 2.2], [-31, 147.4, p / 2 - 2.2], .25, { couleur: K.rouge, cotes: 4, trait: false }); };

/* le bec : socle tourné, cheminée, virole à trous, prise de gaz à molette et son tuyau (18 cm) */
D['bec-laiton'] = (f) => { const c = K.laiton, q = { brille: .9, cotes: 28 };
  T(f, [[4.9, 0], [5.3, .6], [5.2, 1.3], [3.8, 1.9], [2.4, 2.4], [1.8, 3.4], [2.1, 3.9], [1.4, 4.4]], c, q); f.tore(4.6, .25, { y: 1.55, couleur: K.laitonS, brille: .8, cotes: 30, tube: 4, trait: false });
  cyl(f, 1.7, 1.7, 1.4, K.laitonS, { y: 4.2, ...q }); cyl(f, 1.55, 1.55, 3.4, c, { y: 5.4, ...q }); for (let i = 0; i < 4; i++) f.sphere(.55, { x: sin(i * PI / 2) * 1.55, y: 7.1, z: cos(i * PI / 2) * 1.55, ey: 2.2, couleur: K.noir, cotes: 8, etages: 4, trait: false });
  for (const y of [5.3, 8.8]) f.tore(1.7, .25, { y, couleur: K.laitonS, brille: .8, cotes: 26, tube: 5, trait: false });
  cyl(f, 1.15, 1.15, 8.2, c, { y: 8.8, ...q }); cyl(f, 1.45, 1.35, 1.6, K.laitonS, { y: 16.4, ...q }); cyl(f, 1.05, 1.05, .2, K.noir, { y: 17.95, cotes: 20, trait: false });
  /* la prise de gaz, à droite, et sa molette moletée */
  cyl(f, .95, .95, 3.2, c, { x: 2.8, y: 3.8, axe: 'x', ...q }); cyl(f, 1.5, 1.5, .9, K.laitonS, { x: 4.6, y: 3.8, axe: 'x', ...q }); for (let i = 0; i < 12; i++) f.boite(.9, .35, .5, { x: 4.6, y: 3.8 + sin(i * PI / 6) * 1.55, z: cos(i * PI / 6) * 1.55, rx: -i * PI / 6, centre: true, couleur: c, brille: .9, trait: false, menu: true });
  cyl(f, .5, .5, .9, c, { x: 5.4, y: 3.8, axe: 'x', ...q }); cyl(f, .7, .55, 2.4, c, { x: -2.4, y: 3.2, axe: 'x', ...q });
  f.tube(lisser([[-3.2, 3.2, 0], [-7, 2.2, -.5], [-11, .8, -3], [-14, .8, -8], [-20, .8, -11]], 7), .72, { couleur: '#6b4c3a', cotes: 8, brille: .2 }); };

/* la balance de laboratoire à fléau : socle à tiroir, colonne, fléau, plateaux à trois chaînettes, poids alignés */
D['balance-trebuchet'] = (f) => { const c = K.laiton;
  bo(f, 30, 4.4, 14, K.brun, { motif: 'boisx', biseau: .7 }); bo(f, 27, 1, 11.4, K.miel, { y: 4.4, motif: 'boisx' }); bx(f, 12, 2.4, .5, K.miel, { y: 1, z: 7.1, motif: 'boisx' }); boule(f, .7, 0, 2.2, 7.8, c, { brille: .9 }); for (const x of [-13, 13]) for (const z of [-5.4, 5.4]) T(f, [[1, -1], [1.4, 0], [.6, .3]], K.laitonS, { x, z, cotes: 10 });
  T(f, [[3, 5.4], [3.2, 6.2], [1.4, 7.6], [.9, 10], [1.3, 11], [.8, 12], [.7, 30], [1.2, 30.6], [.6, 31.4]], c, { brille: .9, cotes: 20 });
  /* le fléau, son couteau, l'aiguille et son secteur */
  f.barre([-16, 32.2, 0], [16, 32.2, 0], .55, { couleur: c, brille: .9, cotes: 8 }); f.prisme([[-1.4, 33], [1.4, 33], [0, 30.4]], 1.8, { couleur: K.laitonS, brille: .7 }); boule(f, 1, 0, 34.2, 0, c, { brille: .9 }); f.barre([0, 32, 1.4], [1.2, 15, 1.4], .2, { r2: .06, couleur: K.rouge, cotes: 4 }); f.boite(7, 2, .3, { y: 12.6, z: 1.2, couleur: K.creme }); for (let i = -3; i <= 3; i++) bx(f, .2, i ? .8 : 1.4, .1, K.noir, { x: i, y: 13, z: 1.42, trait: false, menu: true });
  for (const s of [-1, 1]) { const x = s * 15.4, y = 13 + (s < 0 ? -1 : .8); boule(f, .7, x, 32.2, 0, c, { brille: .9 }); f.tore(.7, .18, { x, y: 30.9, axe: 'z', couleur: K.laitonS, cotes: 10, tube: 4 });
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; f.barre([x, 30.4, 0], [x + cos(a) * 5.4, y + 1.2, sin(a) * 5.4], .13, { couleur: K.laitonS, cotes: 3, trait: false }); }
    T(f, [[2.4, 0], [5.2, .7], [6, 1.5], [5.6, 1.6], [4.6, 1], [0, .6]], c, { x, y, brille: .9, cotes: 30 }); }
  /* dans un plateau un petit tas, et la série de poids devant */
  for (let i = 0; i < 9; i++) boule(f, .9 - i * .04, -15.4 + cos(i * 2.4) * (i * .28), 13 - 1 + .9 + (i < 4 ? 0 : .7), sin(i * 2.4) * (i * .28), '#c9d8d2', { cotes: 6, etages: 4, trait: false });
  [[1.7, 3], [1.4, 2.5], [1.1, 2], [.85, 1.6], [.65, 1.3]].forEach(([r, h], i) => { const x = -6 + i * 3.4; cyl(f, r, r * .94, h, c, { x, y: 5.4, z: 3.6, brille: .9, cotes: 14 }); cyl(f, r * .3, r * .5, r * .7, K.laitonS, { x, y: 5.4 + h, z: 3.6, cotes: 8, brille: .8 }); }); };

/* l'agitateur à plaque : boîtier émaillé, plateau, molette graduée et voyant */
D.agitateur = (f) => { f.prisme([[-9, 0], [9, 0], [9, 3], [4.6, 7], [-9, 7]], 18, { axe: 'x', couleur: K.creme, brille: .4 }); bo(f, 18, 1.2, 11.4, K.acierS, { y: 7, z: -3, brille: .7 }); cyl(f, 5.2, 5.2, .7, '#b7bcb9', { y: 8.2, z: -3, cotes: 28, brille: .7 });
  f.groupe({ y: 5, z: 7.2, rx: -.72 }, () => { cyl(f, 2.2, 2.1, 1.4, K.fonte, { x: -4, z: .4, axe: 'z', cotes: 20, brille: .5 }); bx(f, .35, 1.6, .2, K.creme, { x: -4, y: -.2, z: 1.2, trait: false }); for (let i = 0; i < 7; i++) boule(f, .18, -4 + cos(i * .7 - .5) * 3.2, sin(i * .7 - .5) * 3.2, .3, K.noir, { cotes: 4, etages: 3, trait: false, menu: true }); boule(f, .8, 2.6, 0, .5, '#e5893c', { lueur: .8, cotes: 10 }); cyl(f, .8, .8, 1, K.acier, { x: 6, axe: 'z', brille: .9 }); });
  for (const x of [-7, 7]) for (const z of [-7, 7]) cyl(f, 1, 1.2, .5, K.noir, { x, z, cotes: 8 }); };
PC.alleger([['bec-laiton balance-trebuchet', .48, .6], ['m-hotte', .42, 4], ['agitateur', .5, 1]]);
})(typeof window !== 'undefined' ? window : globalThis);
