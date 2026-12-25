/* Paillasse & Compagnie · pc-decor-cuisine.js : la cuisine au bout du couloir (x 500…840, z −130…240, plafond 250).
 *  Après pc-plan.js, pc-decor-objets.js et pc-traces.js. Ajoute au catalogue le modèle « cu-piece » (la pièce et ses meubles) et pose dessus les objets de la réserve.
 *  Lot « cuisine » : PC.cuisine.voir(V) ne le dessine que quand l'œil est de ce côté du mur. Le mur peint du fond (z −130) reste à pc-murs ; le nôtre est 1,5 cm derrière.
 *  Que des denrées, des récipients ouverts, ni flamme ni four.
 */
(function (R) {
'use strict';
const PC = R.PC, D = PC.decor, PL = PC.PLAN, PI = Math.PI, sin = Math.sin, cos = Math.cos, { K, T, cyl, bx, bo, laiton, boule, coquille, godet, panier } = PC.outils, ton = (c, k) => R.GR.ton(c, k);
const X0 = 500, X1 = 840, Z0 = -130, Z1 = 240;

D['cu-piece'] = (f) => {
  const plat = (x0, x1, z0, z1, y, c, o) => f.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], Object.assign({ couleur: c, trait: false }, o));
  /* le carrelage en damier, les murs */
  plat(X0, X1, Z0, Z1, 0, '#c9a98a'); for (let i = 0; i < 9; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) plat(X0 + i * 38, Math.min(X1, X0 + (i + 1) * 38), Z0 + j * 37, Z0 + (j + 1) * 37, .15, '#a9705a');
  const mur = (pts, c) => f.face(pts, { couleur: c, trait: false });
  mur([[X0, 0, Z0 - 1.5], [X1, 0, Z0 - 1.5], [X1, 250, Z0 - 1.5], [X0, 250, Z0 - 1.5]], '#ddd0b2');
  mur([[X0 - .5, 0, Z1], [X0 - .5, 0, 102], [X0 - .5, 250, 102], [X0 - .5, 250, Z1]], '#d8c9a8'); mur([[X0 - .5, 0, 12], [X0 - .5, 0, Z0], [X0 - .5, 250, Z0], [X0 - .5, 250, 12]], '#d8c9a8'); mur([[X0 - .5, 205, 102], [X0 - .5, 205, 12], [X0 - .5, 250, 12], [X0 - .5, 250, 102]], '#d8c9a8');
  mur([[X1, 0, Z0], [X1, 0, Z1], [X1, 250, Z1], [X1, 250, Z0]], '#cfc0a0');
  /* lambris vert sourd au bas des murs latéraux, poutres au plafond */
  for (const [x, s] of [[X0, 1], [X1, -1]]) for (let z = Z0 + 10; z < Z1; z += 20) if (!(s > 0 && z > 2 && z < 112)) bo(f, 2, 92, 18.6, z % 40 ? '#6f8a72' : '#66816a', { x: x + s, z, motif: 'boisy' });
  for (const z of [-60, 60, 180]) bo(f, X1 - X0, 14, 14, K.brun, { x: (X0 + X1) / 2, y: 236, z, motif: 'boisx' });
  /* le long du fond : les bas de meubles et le plan de travail à 90 */
  const L = X1 - X0 - 8, cx = (X0 + X1) / 2;
  bx(f, L - 6, 8, 52, K.sombre, { x: cx, z: Z0 + 30 }); bo(f, L, 76, 58, K.chene, { x: cx, y: 8, z: Z0 + 30, motif: 'boisy' });
  for (let i = 0; i < 6; i++) { const x = X0 + 4 + (i + .5) * L / 6, w = L / 6 - 4; bo(f, w, 16, 2, K.miel, { x, y: 65, z: Z0 + 59.6, motif: 'boisx' }); coquille(f, x, 74, Z0 + 61, 4); bo(f, w, 50, 2, i % 3 === 1 ? '#6f8a72' : K.miel, { x, y: 11, z: Z0 + 59.6, motif: 'boisy' }); bx(f, w - 12, 38, .6, i % 3 === 1 ? '#7d987f' : K.clair, { x, y: 17, z: Z0 + 60.8 }); boule(f, 1.7, x + (i % 2 ? -1 : 1) * (w / 2 - 6), 42, Z0 + 62, K.laiton, { brille: .9 }); }
  bo(f, L + 4, 6, 64, K.miel, { x: cx, y: 84, z: Z0 + 32, motif: 'boisx', biseau: 1 });
  /* l'étagère haute et ses consoles, la barre aux louches et les casseroles de cuivre */
  for (const [x, l] of [[566, 108], [776, 108]]) { bo(f, l, 3.6, 22, K.miel, { x, y: 176, z: Z0 + 11, motif: 'boisx' }); for (const s of [-1, 1]) f.prisme([[0, 176], [18, 176], [0, 158]], 3, { axe: 'x', x: x + s * (l / 2 - 8), z: Z0, couleur: K.brun });
    for (let i = 0; i < 6; i++) { const u = x - l / 2 + 10 + i * 17.6; T(f, [[5, 0], [6.4, 2], [6.4, 13], [4.4, 15.4], [4.8, 16]], ['#d8d0ba', '#7f9a88', '#b8876a'][(i + (x > 700)) % 3], { x: u, y: 179.6, z: Z0 + 11, cotes: 18, brille: .5 }); cyl(f, 5, 5, 2, K.brun, { x: u, y: 195.6, z: Z0 + 11 }); bx(f, 7, 5, .4, K.papier, { x: u, y: 184, z: Z0 + 17.6, trait: false, menu: true }); } }
  laiton(f, [640, 160, Z0 + 6], [748, 160, Z0 + 6], 1.1); for (let i = 0; i < 5; i++) { const x = 652 + i * 22, r = 9 - (i % 3) * 1.6; if (i % 2) { f.barre([x, 159, Z0 + 7], [x, 139, Z0 + 7], .8, { couleur: K.acierS, brille: .8, cotes: 6 }); f.sphere(4, { x, y: 135.6, z: Z0 + 7, ez: .5, couleur: K.acier, brille: .8, cotes: 14, etages: 8 }); } else { f.barre([x, 159, Z0 + 7], [x, 145, Z0 + 7], 1, { couleur: K.cuivre, brille: .9, cotes: 6 }); f.cylindre(r, r, 6, { x, y: 145 - r, z: Z0 + 8, axe: 'z', couleur: K.cuivre, brille: .9, cotes: 24 }); f.cylindre(r * .8, r * .8, .4, { x, y: 145 - r, z: Z0 + 11.2, axe: 'z', couleur: '#8a5540', cotes: 24, trait: false }); } }
  /* la grande table de la cuisine et ses deux tabourets */
  bo(f, 170, 6, 84, K.miel, { x: 660, y: 72, z: 14, motif: 'boisx', biseau: 1.2 }); bo(f, 156, 10, 70, K.chene, { x: 660, y: 62, z: 14 }); for (const x of [-76, 76]) for (const z of [-32, 32]) T(f, [[3, 0], [4.4, 8], [3, 14], [4.6, 40], [3.4, 56], [5, 62]], K.chene, { x: 660 + x, z: 14 + z, cotes: 14, motif: 'boisy' });
  /* le garde-manger à droite, la huche, le tapis */
  bo(f, 46, 196, 90, '#6f8a72', { x: X1 - 24, z: 190, motif: 'boisy', biseau: 1.4 }); for (const z of [168, 212]) { bo(f, 2, 82, 38, '#7d987f', { x: X1 - 47.6, y: 100, z }); bo(f, 2, 76, 38, '#7d987f', { x: X1 - 47.6, y: 12, z }); boule(f, 2, X1 - 50, 122, z + (z < 190 ? 14 : -14), K.laiton, { brille: .9 }); }
  bo(f, 50, 6, 96, K.miel, { x: X1 - 25, y: 196, z: 190 });
  plat(560, 760, 70, 190, .4, '#a2604c'); plat(568, 752, 78, 182, .55, '#cdb98e'); plat(576, 744, 86, 174, .7, '#8a6258');
};
const M = PL.modeles, P = PL.poses;
M['cu-piece'] = M['cu-piece'] || { id: 'cu-piece', auteur: 'D2', forme: 'rien-d2', l: 340, h: 250, p: 370, couleurs: ['#ddd0b2'], tri: 6000, reprise: null, mur: false, anime: false };
if (!P.some((q) => q.lot === 'cuisine' && q.modele === 'cu-piece')) { let n = 0; const pose = (modele, x, y, z, o) => P.push(Object.assign({ id: 'cu' + (n++), modele, x, y, z, ry: 0, ech: 1, v: n % 5, lot: 'cuisine' }, o));
  pose('cu-piece', 0, 0, 0);
  pose('evier', 700, 76.2, -92, { ech: 1.1 }); pose('robinet', 700, 90, -112); pose('bouilloire', 560, 90, -96, { ry: .4 }); pose('theiere', 596, 90, -94, { ry: -.3 }); pose('passoire', 738, 90, -94); pose('torchon', 784, 50, -66.4); pose('pot-outils', 528, 90, -104); pose('entonnoir-email', 760, 90, -108); pose('plateau-email', 642, 90, -94, { ry: .1 }); pose('tasse-the', 640, 93, -92); pose('mortier', 798, 90, -96); pose('balance-trebuchet', 828, 90, -100, { ry: -.4, ech: .8 });
  pose('soucoupe-biscuits', 690, 78, 30); pose('coupelles', 660, 78, 38, { ry: .1 }); pose('eponge', 724, 78, 0, { ry: .5 }); pose('livre-ouvert', 582, 78, 34, { ry: .25 }); pose('corbeille', 560, 0, -40, { ech: .9 }); pose('panier', 650, 78, -2); pose('theiere', 712, 78, 4, { v: 1, ry: .6, ech: .8 });
  pose('tabouret', 612, 0, 82); pose('tabouret', 716, 0, 86, { ry: .8, v: 1 }); pose('seau', 524, 0, -48); pose('balai', 826, 0, -48); pose('herbes-sechees', 530, 150, -112, {}); pose('herbes-sechees', 548, 146, -112, { v: 1 }); pose('fougere-pendue', 812, 160, -92, { ech: .7 }); pose('plante-grasse', 560, 179.6, -112, { lot: 'cuisine', v: 1 }); pose('caisse-fermee', 526, 0, 200, { ry: PI / 2 }); pose('fougere-pot', 526, 34, 200, { ech: .8 }); pose('cartons', 530, 0, 150, { ry: PI / 2, ech: .7 }); }
PC.cuisine = { bornes: { x0: X0, x1: X1, z0: Z0, z1: Z1 }, voir(V) { const l = V.lot('d:cuisine'); l.o.visible = (oeil) => oeil.x > 320; } };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);
