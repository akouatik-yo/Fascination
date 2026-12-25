/* Paillasse & Compagnie · pc-mac-etuve.js : l'étuve à deux portes vitrées, en vraie 3D. GR.modele('pc-etuve') ; marche dans Node.
 *  Repère : au sol, au centre ; l'avant vers +z. 110 × 195 × 70 cm (place prévue par pc-plan.js : x 99, z −223).
 *  Parties mobiles (V.bouger) : porteG, porteD (ry autour de la charnière), clayette0…3 (z), knobT, knobH (rz), aigC, aigL (rz), mercure (y).
 *  Les vitres et la buée sont dessinées par pc-etuve.js (vrai verre) ; les cotes utiles sont dans PC.ETUVE.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, PI = Math.PI;
const EMAIL = '#c3c9c0', JOUE = '#b0b7af', EMAILS = '#9aa29c', OMBRE = '#6f7a76', FOND = '#d99c48', LAITON = '#c59a48', NOIR = '#2b2b2c', CREME = '#ece5cf', ROUGE = '#c0462f', CHROME = '#b9c2c3';
const E = PC.ETUVE = {
  place: { x: 99, y: 0, z: -223 },
  /* dessus des clayettes et plancher */
  clayettes: [134, 105, 76, 49], sol: 32.4, dedans: { x: 49, z0: -30, z1: 31, haut: 166 },
  porte: { charniere: 52, z: 36.4, y0: 24, y1: 168, l: 51.6, vitre: { x0: 5, x1: 46.6, y0: 30, y1: 160 } },
  cadran: { y: 182, z: 36.2, T: -33, H: -6, horloge: 27 }, thermo: { x: 45.5, y0: 174, y1: 190, z: 36.4 },
};

GR.modele('pc-etuve', {
  nom: 'étuve', famille: 'labo', taille: [110, 195, 70], couleurs: [EMAIL],
  fabrique(f) {
    const b = (l, h, p, c, o) => f.boite(l, h, p, Object.assign({ couleur: c }, o));
    /* socle, pieds */
    for (const s of [-1, 1]) for (const q of [-1, 1]) f.cylindre(3, 2.4, 8, { x: s * 48, z: q * 28, couleur: NOIR, cotes: 14 });
    b(110, 20, 70, EMAILS, { y: 8, biseau: 1.6, brille: .4 });
    for (let i = 0; i < 7; i++) b(34, 1.1, .6, OMBRE, { x: -28, y: 12 + i * 2.2, z: 35.2, trait: false });
    b(16, 7, .8, CREME, { x: 30, y: 13, z: 35.2, biseau: .2 }); f.cylindre(1.7, 1.7, 1.4, { axe: 'z', x: 44, y: 16.5, z: 35.4, couleur: '#7fbf6a', lueur: 1, cotes: 16 });
    /* joues, dos, plafond : un caisson ouvert devant */
    for (const s of [-1, 1]) { /* satinées : au soleil, vues de la table des microscopes, elles brûlaient en blanc uni */ b(4, 142, 70, JOUE, { x: s * 53, y: 27, biseau: 1, brille: .24 }); b(1, 138, 63, '#c7ad7c', { x: s * 50.6, y: 29, z: 1.5, trait: false }); for (const y of E.clayettes) b(1.6, 1.2, 60, CHROME, { x: s * 49.6, y: y - 3, z: 1, brille: .8, trait: false }); }
    b(102, 140, 3, EMAILS, { y: 28, z: -33.5 }); b(100, 137, .8, FOND, { y: 30, z: -31.6, lueur: .55, trait: false });
    for (let i = -4; i <= 4; i++) b(.5, 137, .4, '#d39a44', { x: i * 11, y: 30, z: -31, lueur: .45, trait: false });
    b(102, 3, 66, '#a89c82', { y: 29, z: -1, brille: .5 }); b(110, 4, 70, JOUE, { y: 167, biseau: 1, brille: .24 });
    /* les deux rampes de lumière ambrée */
    for (const s of [-1, 1]) f.cylindre(1.3, 1.3, 128, { x: s * 48, y: 32, z: 27, couleur: '#e8bc6a', lueur: .9, cotes: 10, trait: false });
    /* le montant du joint et les gonds */
    for (const s of [-1, 1]) for (const y of [40, 96, 152]) f.cylindre(1.5, 1.5, 6, { x: s * 54.4, y, z: 35.4, couleur: CHROME, brille: .85, cotes: 14 });
    /* le bandeau */
    b(110, 25, 70, JOUE, { y: 170, biseau: 2, brille: .24 }); b(100, 20, .8, '#59636a', { y: 172, z: 35.2, biseau: .3, brille: .3 });
    /* thermostat : graduations et repères froid / chaud */
    for (let i = 0; i <= 20; i++) { const a = -2.35 + i * .235; f.barre([E.cadran.T + Math.sin(a) * 7.4, 182 + Math.cos(a) * 7.4, 36], [E.cadran.T + Math.sin(a) * (i % 5 ? 8.6 : 9.6), 182 + Math.cos(a) * (i % 5 ? 8.6 : 9.6), 36], .22, { couleur: i < 6 ? '#8fc6e8' : i > 14 ? '#f08860' : CREME, cotes: 4, trait: false }); }
    /* humidité : la goutte et le soleil, dessinés */
    const gx = E.cadran.H - 10; f.prisme([[-1.9, 0], [-1.4, -1.6], [0, -2.2], [1.4, -1.6], [1.9, 0], [0, 4]], .7, { x: gx, y: 182, z: 36, couleur: '#8fc6e8', trait: false });
    const sx = E.cadran.H + 10.5; f.cylindre(1.5, 1.5, .7, { axe: 'z', x: sx, y: 182.5, z: 36, couleur: '#f2c04e', cotes: 14, trait: false }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; f.barre([sx + Math.cos(a) * 2.3, 182.5 + Math.sin(a) * 2.3, 36], [sx + Math.cos(a) * 3.5, 182.5 + Math.sin(a) * 3.5, 36], .25, { couleur: '#f2c04e', cotes: 4, trait: false }); }
    /* l'horloge : boîtier de laiton, faïence, douze traits */
    f.cylindre(10.4, 10.4, 1.6, { axe: 'z', x: E.cadran.horloge, y: 182, z: 35.8, couleur: LAITON, brille: .9, cotes: 32 }); f.cylindre(9.1, 9.1, 1.9, { axe: 'z', x: E.cadran.horloge, y: 182, z: 36, couleur: CREME, cotes: 32 });
    for (let i = 0; i < 12; i++) { const a = i * PI / 6; f.barre([E.cadran.horloge + Math.sin(a) * 6.9, 182 + Math.cos(a) * 6.9, 37.1], [E.cadran.horloge + Math.sin(a) * 8.3, 182 + Math.cos(a) * 8.3, 37.1], i % 3 ? .2 : .36, { couleur: NOIR, cotes: 4, trait: false }); }
    /* thermomètre : plaque et graduations */
    b(5, 20, .8, CREME, { x: E.thermo.x, y: 172, z: 35.6, biseau: .2 }); for (let i = 0; i < 9; i++) b(1.6, .25, .3, NOIR, { x: E.thermo.x + 1.4, y: 175 + i * 1.8, z: 36.2, trait: false });
    /* dessus : un bocal de cotons et un flacon sombre */
    b(30, 3, 22, EMAILS, { x: -30, y: 195, z: -6, biseau: .8 });
  },
  parties: Object.assign({
    porteG: { fabrique: (f) => porte(f, 1), poses: [{ x: -E.porte.charniere, y: 0, z: E.porte.z }] },
    porteD: { fabrique: (f) => porte(f, -1), poses: [{ x: E.porte.charniere, y: 0, z: E.porte.z }] },
    knobT: { fabrique: (f) => bouton(f, ROUGE), poses: [{ x: E.cadran.T, y: 182, z: 36 }] },
    knobH: { fabrique: (f) => bouton(f, '#3d6f86'), poses: [{ x: E.cadran.H, y: 182, z: 36 }] },
    aigC: { fabrique: (f) => { f.boite(.9, 5.2, .35, { y: -.8, couleur: NOIR, trait: false }); }, poses: [{ x: E.cadran.horloge, y: 182, z: 37.5 }] },
    aigL: { fabrique: (f) => { f.boite(.55, 7.8, .35, { y: -1, couleur: ROUGE, trait: false }); f.cylindre(.9, .9, .9, { axe: 'z', couleur: LAITON, brille: .9, cotes: 12 }); }, poses: [{ x: E.cadran.horloge, y: 182, z: 37.9 }] },
  }, ...E.clayettes.map((y, i) => ({ ['clayette' + i]: { fabrique: (f) => clayette(f), poses: [{ x: 0, y, z: 0 }] } }))),
});
/* une porte : cadre d'émail autour d'une grande vitre, poignée de laiton ; s = 1 charnière à gauche, -1 à droite */
function porte(f, s) { const P = E.porte, v = P.vitre, b = (x0, x1, y0, y1, p, c, o) => f.boite(x1 - x0, y1 - y0, p, Object.assign({ x: s * (x0 + x1) / 2, y: y0, couleur: c }, o));
  b(0, v.x0, P.y0, P.y1, 4, EMAIL, { biseau: .8, brille: .4 }); b(v.x1, P.l, P.y0, P.y1, 4, EMAIL, { biseau: .8, brille: .4 }); b(v.x0, v.x1, P.y0, v.y0, 4, EMAIL, { biseau: .8, brille: .4 }); b(v.x0, v.x1, v.y1, P.y1, 4, EMAIL, { biseau: .8, brille: .4 });
  for (const [x0, x1, y0, y1] of [[v.x0, v.x0 + 1, v.y0, v.y1], [v.x1 - 1, v.x1, v.y0, v.y1], [v.x0, v.x1, v.y0, v.y0 + 1], [v.x0, v.x1, v.y1 - 1, v.y1]]) b(x0, x1, y0, y1, 4.6, '#4a5450', { trait: false });
  const hx = s * (v.x1 + 2.6); for (const y of [88, 112]) f.cylindre(1, 1, 4, { axe: 'z', x: hx, y, z: 3.8, couleur: LAITON, brille: .9, cotes: 12 }); f.cylindre(1.4, 1.4, 30, { x: hx, y: 85, z: 6, couleur: LAITON, brille: .9, cotes: 16 }); }
function bouton(f, c) { f.cylindre(6.4, 6.4, .8, { axe: 'z', z: .2, couleur: CHROME, brille: .8, cotes: 28 }); f.cylindre(5.2, 4.6, 3.4, { axe: 'z', z: 2.2, couleur: NOIR, brille: .5, cotes: 24 }); for (let i = 0; i < 16; i++) { const a = i * PI / 8; f.boite(.7, .7, 3, { x: Math.sin(a) * 5, y: Math.cos(a) * 5 - .35, z: 2.1, couleur: NOIR, trait: false }); } f.cylindre(3.2, 3.2, .5, { axe: 'z', z: 4, couleur: c, cotes: 20, brille: .4 }); f.boite(.8, 4.6, .6, { y: .2, z: 4.3, couleur: CREME, trait: false }); }
/* une clayette : grille chromée, barre de devant en laiton */
function clayette(f) { const c = { couleur: CHROME, brille: .85, cotes: 6 }; for (let i = -8; i <= 8; i++) f.barre([i * 6, -.45, -29], [i * 6, -.45, 30], .38, Object.assign({ trait: false }, c)); for (const z of [-29, 0]) f.barre([-48.5, -.95, z], [48.5, -.95, z], .5, c); f.barre([-48.5, -.7, 30.4], [48.5, -.7, 30.4], .95, { couleur: LAITON, brille: .9, cotes: 10 }); }
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);

/* ── la desserte d'ensemencement : ce qu'on frotte (au fond), les supports propres (devant), le pot à cotons, le chiffon.  Repère : au sol, au centre ── */
(function (R) {
'use strict';
const PC = R.PC, GR = R.GR, PI = Math.PI;
/* où sont les choses qu'on touche (repère de la desserte) : [x, y, z, rayon] */
PC.ETUVE.desserte = { place: { x: 14, y: 0, z: -176 }, ry: .12,
  sources: { terre: [-20, 93, -9, 8], poignee: [-6, 92, -9, 7], tasse: [7, 92, -9, 7], raisin: [20, 91, -9, 7] },
  supports: { 'pain-mie': [-18, 79, 9, 8], orange: [-2, 82, 9, 7], gelose: [14, 78, 9, 8] },
  cotons: [27, 86, 8, 7], chiffon: [-31, 66, 8, 10] };
GR.modele('pc-desserte', { nom: 'desserte', famille: 'labo', taille: [62, 110, 36], couleurs: ['#b58250'],
  fabrique(f) { const bois = '#b58250', boisS = '#8c5f38', fer = '#4c504e', laiton = '#c59a48';
    for (const x of [-27, 27]) for (const z of [-15, 15]) { f.cylindre(1.3, 1.3, 71, { x, y: 4, z, couleur: fer, cotes: 12 }); f.cylindre(3, 3, 2.4, { axe: 'x', x, y: 3, z, couleur: '#2b2b2c', cotes: 14 }); }
    f.boite(60, 3, 36, { y: 74, couleur: bois, motif: 'boisx', biseau: .8 }); f.boite(56, 2, 32, { y: 26, couleur: boisS, motif: 'boisx', biseau: .5 });
    f.boite(60, 10, 13, { y: 77, z: -10, couleur: boisS, motif: 'boisx', biseau: .6 });
    /* une fougère en pot, avec sa terre */
    f.tour([[3.4, 0], [4.6, 7], [5.2, 7.4], [5.2, 8.6], [4.4, 8.6]], { x: -20, y: 87, z: -9, couleur: '#b8663e', cotes: 24 }); f.cylindre(4.4, 4.4, .6, { x: -20, y: 94.4, z: -9, couleur: '#4a3222', cotes: 20, trait: false });
    for (let i = 0; i < 9; i++) { const a = i * 2.4, l = 7 + (i % 3) * 2; f.tube([[-20, 95, -9], [-20 + Math.cos(a) * l * .5, 100 + (i % 3) * 2, -9 + Math.sin(a) * l * .4], [-20 + Math.cos(a) * l, 97 + (i % 3), -9 + Math.sin(a) * l * .7]], .5, { couleur: '#5c8a4a', cotes: 5 }); for (let k = 1; k < 5; k++) f.sphere(1.1, { x: -20 + Math.cos(a) * l * k / 5, y: 96 + Math.sin(k / 5 * PI) * 5 + (i % 3), z: -9 + Math.sin(a) * l * .6 * k / 5, ex: 1.3, ey: .35, couleur: '#6fa055', cotes: 8, etages: 4 }); }
    /* une poignée de porte sur son bout de planche */
    f.boite(8, 12, 2, { x: -6, y: 87, z: -11, couleur: '#e6dcc0', biseau: .5 }); f.cylindre(2.2, 2.2, 3.4, { axe: 'z', x: -6, y: 93, z: -8.8, couleur: laiton, brille: .9, cotes: 16 }); f.sphere(3.3, { x: -6, y: 93, z: -5.6, couleur: laiton, brille: .95, ez: .75, cotes: 24, etages: 16 });
    /* une tasse */
    f.tour([[0, 0], [3.4, 0], [3.9, 7.6], [3.5, 7.6], [3.1, .8]], { x: 7, y: 87, z: -9, couleur: '#e9e4d6', brille: .45, cotes: 24 }); f.tore(2.1, .55, { x: 11.3, y: 91.2, z: -9, axe: 'z', couleur: '#e9e4d6', brille: .4, cotes: 16 }); f.cylindre(3.2, 3.2, .2, { x: 7, y: 92.6, z: -9, couleur: '#6a4127', cotes: 20, trait: false });
    /* une grappe de raisin sur une soucoupe */
    f.cylindre(5, 6.4, 1.2, { x: 20, y: 87, z: -9, couleur: '#dfd8c4', brille: .4, cotes: 24 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = Math.sqrt(i / 22) * 4; f.sphere(1.55, { x: 20 + Math.cos(a) * r, y: 89.6 + (1 - i / 22) * 2.6, z: -9 + Math.sin(a) * r * .7, couleur: i % 3 ? '#8c4a72' : '#a3587f', brille: .5, cotes: 10, etages: 7 }); } f.barre([20, 93, -9], [21.5, 96, -9], .4, { couleur: '#6b5230', cotes: 5 });
    /* les supports propres : une tranche de pain, une orange, une boîte de gélose (vides de toute culture) */
    f.boite(15, 2.2, 14, { x: -18, y: 77, z: 9, couleur: '#c8893f', biseau: 1 }); f.boite(13, .5, 12, { x: -18, y: 79.1, z: 9, couleur: '#f0e2bd', biseau: .2, trait: false });
    f.sphere(6, { x: -2, y: 83, z: 9, couleur: '#ee8a1e', brille: .25, cotes: 24, etages: 16 }); f.cylindre(.9, .7, 1, { x: -2, y: 88.7, z: 9, couleur: '#5a7a3a', cotes: 8 });
    f.cylindre(8, 8, 1.6, { x: 14, y: 77, z: 9, couleur: '#cfe0dc', brille: .6, cotes: 32 }); f.cylindre(7.3, 7.3, .2, { x: 14, y: 78.6, z: 9, couleur: '#dcb569', cotes: 32, trait: false });
    /* le pot à cotons-tiges */
    f.tour([[0, 0], [3, 0], [3.2, 7], [3.5, 7.4]], { x: 27, y: 77, z: 8, couleur: '#5a8f86', brille: .5, cotes: 24 }); for (let i = 0; i < 6; i++) { const a = i * 1.05, x = 27 + Math.cos(a) * 1.6, z = 8 + Math.sin(a) * 1.6, x1 = 27 + Math.cos(a) * 3.4, z1 = 8 + Math.sin(a) * 2.6; f.barre([x, 80, z], [x1, 92, z1], .28, { couleur: '#d9b778', cotes: 5 }); f.sphere(.85, { x: x1, y: 92.6, z: z1, ey: 1.5, couleur: '#f7f4ea', cotes: 10, etages: 7 }); }
    /* le chiffon qui pend sur le côté */
    f.barre([-30, 74, -12], [-33, 74, 14], .7, { couleur: laiton, brille: .9, cotes: 8 }); f.boite(1.4, 22, 17, { x: -33, y: 53, z: 6, couleur: '#c8503c', biseau: .5 }); for (let i = 0; i < 4; i++) f.boite(1.6, .9, 17.2, { x: -33, y: 56 + i * 5, z: 6, couleur: '#f0e2bd', trait: false });
  },
});
})(typeof window !== 'undefined' ? window : globalThis);
