/* La Compagnie du Grenier · gr-decor-pieces.js : objets détournés, mécanismes, musique, blagues et pièces de voie du second rayon.
 * Charger APRÈS gr-decor-lieux.js et gr-decor-nature.js. Animation : m.anime(e, t), voir l'en-tête de gr-decor-lieux.js.
 * Les objets du grenier sont à leur VRAIE taille par rapport au train (une botte vaut une maison, un dé vaut un wagon). */
(function (racine) {
'use strict';
const GR = racine.GR = racine.GR || {};
if (typeof require !== 'undefined' && !(GR.decor && GR.decor.bonhomme)) require('./gr-decor-nature.js');
const D = GR.decor, K = D.K, DEF = D.def, part = D.part, secousse = D.secousse, fen = D.fen, PI = Math.PI, { sin, cos, abs, min, max, exp } = Math;
const L = (x) => D.lisse(x);
/* petites formes qui reviennent */
const flocon = (f) => f.face([[-.4, 0, 0], [0, -.4, 0], [.4, 0, 0], [0, .4, 0]], { couleur: K.blanc, lueur: .6, trait: false });
const etoile = (f, r, c, o) => { const P = []; for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, k = i % 2 ? r * .45 : r; P.push([cos(a) * k, sin(a) * k]); } f.prisme(P, (o && o.ep) || .3, Object.assign({ couleur: c }, o)); };
const note = (f, c) => { f.sphere(.55, { ex: 1.3, ey: .85, cotes: 7, etages: 4, couleur: c, lueur: .7 }); f.boite(.16, 2, .16, { x: .6, couleur: c, trait: false }); f.boite(.8, .35, .16, { x: .95, y: 1.6, rz: -.4, couleur: c, trait: false }); };
/* notes qui s'envolent après un déclenchement */
const notes = (poses) => part((f) => note(f, K.nuit), poses);
const envol = (e, n, h) => Array.from({ length: n }, (_, i) => { const k = (e.d - i * .22) / 1.5; return k > 0 && k < 1 ? { y: k * (h || 5), x: sin(k * 6 + i * 2) * 1.2 + (i - (n - 1) / 2), ech: sin(PI * min(1, k * 1.15 + .1)), rz: sin(k * 8 + i) * .3 } : { vu: false }; });
const bouffees = (n, x, y, z, c) => part((f) => f.sphere(1, { cotes: 7, etages: 4, couleur: c || K.blanc, trait: false }), Array.from({ length: n }, () => ({ x, y, z })));
const panache = (t, n, h, dx, ech, v) => Array.from({ length: n }, (_, i) => { const k = (t * (v || .35) + i / n) % 1; return { y: k * h, x: k * k * (dx || 0), ech: sin(PI * k) * ech }; });
/* gerbe de petits éclats (confettis, paillettes) pendant T secondes */
const eclats = (n, x, y, z, r) => part((f) => f.face([[-.4, -.25, 0], [.4, -.25, 0], [.4, .25, 0], [-.4, .25, 0]], { couleur: '$1', lueur: .8, trait: false }), Array.from({ length: n }, (_, i) => ({ x, y, z, ry: i })));
const jaillit = (e, t, n, h, r, T) => Array.from({ length: n }, (_, i) => { const k = (e.d - (i % 3) * .12) / (T || 2); if (!(k > 0 && k < 1)) return { vu: false }; const a = i * 2.39; return { x: cos(a) * k * r * (.5 + (i % 4) * .2), z: sin(a) * k * r * .6, y: (k * 4 - k * k * 4) * h * (.55 + (i % 5) * .12), rx: k * 9 + i, rz: k * 7, ech: min(1, (1 - k) * 3) }; });
const socle = (f, l, p, c) => f.boite(l, .5, p, { couleur: c || K.brun });

/* ═════════ OBJETS DÉTOURNÉS ═════════ */
/* la botte-maison : debout, 18 de haut, les souris derrière la porte du talon */
DEF('botte', { couleurs: ['#b96f42', K.jaune, K.teal], vit: true, montee: .5, duree: 4, son: 'couic',
  parties: { porte: part((f) => { f.boite(2.4, 3.4, .3, { x: 1.2, couleur: '$3' }); f.sphere(.2, { x: 1.9, y: 1.7, z: .25, cotes: 5, etages: 3, couleur: K.or, menu: true }); }, [{ x: -5.6, y: 1.2, z: 4.15 }]),
    hote: part((f) => D.souris(f, { ech: 1 }), [{ x: -4.2, y: 1.2, z: 2.6, ry: -PI / 2 }]),
    fume: part((f) => f.sphere(.9, { cotes: 7, etages: 4, couleur: K.blanc, trait: false }), [0, 1, 2].map(() => ({ x: -5.5, y: 18.5, z: -1 }))) },
  anime: (e, t) => ({ porte: { ry: -L(e.a) * 1.8 }, hote: { z: L(e.a) * 2.6, vu: e.a > .1 }, fume: panache(t, 3, 5, 2, .9) }),
  fabrique(f) { f.boite(15.4, 1.2, 8.8, { couleur: K.nuit, biseau: .4 }); f.boite(3, .5, 9, { x: -6.2, couleur: '#2e2634', menu: true });
    /* le pied, puis la tige qui monte à gauche */
    f.boite(8, 7, 7.6, { x: -3.6, y: 1.2, couleur: '$1', biseau: 1.2 }); f.sphere(3.9, { x: 3.4, y: 2.5, ex: 1.15, ey: .9, ez: .98, cotes: 12, etages: 7, couleur: '$1' }); f.sphere(2.6, { x: 5.4, y: 2.4, ex: .9, ez: 1.25, cotes: 10, etages: 5, couleur: '$1*1.18', trait: false });
    f.boite(7.2, 7.6, 7, { x: -3.8, y: 7.4, l2: 7.8, p2: 7.4, couleur: '$1' }); f.tore(3.5, .8, { x: -3.8, y: 15.3, cotes: 12, tube: 5, couleur: '$1*1.25' });
    f.toit(8.4, 2.6, 8.4, { x: -3.8, y: 15.8, couleur: K.brique, pignon: '$1*0.8', debord: .5 }); D.cheminee(f, -5.5, 16.6, -1, 2, K.pierre);
    for (let i = 0; i < 4; i++) { for (const s of [-1, 1]) f.boite(.45, 2.4, .2, { x: -1 + s * .2, y: 7.8 + i * 1.6, z: 3.75, rz: s * 1, couleur: '$2', trait: false }); }
    fen(f, -4.4, 9.2, 3.7, 2.2, 2.4, {}); fen(f, -4.4, 12.6, 3.7, 1.5, 1.4, { croix: false }); fen(f, 2.6, 2, 3.85, 1.8, 1.6, {});
    f.boite(2.9, 3.8, .2, { x: -4.4, y: 1.2, z: 3.95, couleur: K.blanc, trait: false }); f.boite(2.4, 3.4, .1, { x: -4.4, y: 1.2, z: 4.05, couleur: K.nuit, trait: false }); f.boite(3, 1.2, 1.6, { x: -4.4, z: 5, couleur: K.pierre });
    f.boite(2.2, 2.4, .2, { x: -1.6, y: 2.4, z: 3.9, rz: -.2, couleur: K.teal, menu: true }); } });

/* assiette-lac : un vrai lac, et une coquille de noix qui fait le tour */
DEF('assiette-lac', { couleurs: [K.blanc, K.bleu, K.eau], vit: true, montee: 1, duree: 5, son: 'clapot',
  parties: { bateau: part((f) => { f.sphere(2, { ex: 1.45, ey: .75, ez: .95, cotes: 9, etages: 3, demi: true, rx: PI, y: 0, couleur: '#b07a45' }); f.sphere(1.7, { ex: 1.45, ey: .08, ez: .9, cotes: 9, etages: 3, couleur: '#8a5a32', trait: false }); f.cylindre(.14, .14, 4, { cotes: 4, couleur: K.brun }); f.prisme([[.1, 1], [2.3, 1.6], [.1, 3.9]], .14, { couleur: K.blanc, souple: .1 }); f.boite(1, .5, .1, { x: .55, y: 3.9, couleur: K.rouge, souple: .5 }); }, [{ y: 2.45 }]),
    ronds: part((f) => f.tore(1.6, .1, { cotes: 14, tube: 3, couleur: K.blanc, trait: false }), [{ x: -4, y: 2.05, z: 3 }, { x: 5, y: 2.05, z: -5 }]) },
  anime: (e, t) => { const a = t * .16 + (e.d < 5 ? L(e.d / 5) * PI : 0) ; return { bateau: { x: cos(a) * 7, z: -sin(a) * 7, ry: a + PI / 2, y: sin(t * 2) * .12, rz: sin(t * 1.6) * .05 + e.a * sin(t * 6) * .12 }, ronds: [0, 1].map((i) => { const k = (t * .25 + i * .5) % 1; return { ech: [.3 + k * 2, max(.05, 1 - k), .3 + k * 2] }; }) }; },
  fabrique(f) { f.tour([[8.5, 0], [9.6, .7], [14.8, 2.6], [15, 3], [14.2, 3], [11.4, 2]], { cotes: 20, couleur: '$1', brille: .7, doux: false }); f.tore(14.6, .28, { y: 3, cotes: 20, tube: 3, couleur: '$2' }); f.tore(12.6, .14, { y: 2.42, cotes: 20, tube: 3, couleur: '$2', trait: false });
    f.cylindre(11.6, 11.6, .2, { y: 1.8, cotes: 20, couleur: '$3', brille: 1, trait: false });
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; f.sphere(.5, { x: cos(a) * 13.6, y: 2.75, z: sin(a) * 13.6, ey: .3, cotes: 5, etages: 3, couleur: i % 2 ? '$2' : K.rose, menu: true, trait: false }); }
    for (const [x, z, r] of [[-3, -6, 1.3], [-6, -3, .8], [7, 3.6, 1]]) f.cylindre(r, r, .1, { x, y: 2, z, cotes: 9, couleur: K.vert, trait: false }); f.sphere(.45, { x: -3, y: 2.4, z: -6, cotes: 6, etages: 3, couleur: K.rose }); } });

DEF('theiere', { couleurs: ['#f08ca8', K.blanc, K.jaune], vit: true, montee: .8, duree: 3, son: 'sifflet',
  parties: { couvercle: part((f) => { f.sphere(3, { ey: .5, demi: true, cotes: 12, etages: 3, couleur: '$1' }); f.sphere(.85, { y: 2, cotes: 8, etages: 5, couleur: '$3', brille: .8 }); }, [{ y: 10.7 }]),
    jet: part((f) => f.tube([[0, 0, 0], [1.2, -.3, 0], [2.2, -1.8, 0], [2.6, -5, 0], [2.7, -9.6, 0]], .42, { r2: .26, cotes: 6, couleur: K.eau, trait: false }), [{ x: 7.4, y: 10.4 }]),
    vapeur: bouffees(3, 7.6, 11, 0) },
  anime: (e, t) => ({ couvercle: { y: e.d < 3 ? abs(sin(t * 17)) * .5 * (1 - e.d / 3) : 0, rz: e.d < 3 ? sin(t * 21) * .06 : 0 }, jet: { vu: e.a > .15, ech: [e.a, e.a, 1 + sin(t * 13) * .15] }, vapeur: panache(t, 3, 5, 1.5, .5 + e.a * .8 + (e.d < 3 ? .5 : 0)) }),
  fabrique(f) { f.tour([[3.4, 0], [3.8, .5], [5.2, 2.6], [5.6, 5], [5, 8], [3.4, 10.2], [3, 10.6]], { cotes: 14, couleur: '$1', brille: .7 });
    f.tore(5.5, .3, { y: 5, cotes: 14, tube: 4, couleur: '$2', trait: false }); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .2; f.sphere(.6, { x: sin(a) * 5.15, y: 7, z: cos(a) * 5.15, ry: a, cotes: 6, etages: 4, couleur: '$2', trait: false, menu: i % 2 === 1 }); }
    f.tube([[4.6, 3.6, 0], [6.4, 6, 0], [6.6, 8.6, 0], [7.6, 10.4, 0]], 1.2, { r2: .6, cotes: 7, couleur: '$1' });
    f.tore(2.8, .65, { x: -5.6, y: 5.6, axe: 'z', arc: [PI * .95, PI * 2.05], cotes: 12, tube: 6, couleur: '$1' }); } });

DEF('boite-chaussures', { couleurs: ['#e8894a', K.creme, K.teal],
  parties: { etiquette: part((f) => f.boite(5, 3.4, .15, { y: -3.4, couleur: K.creme }), [{ x: 10, y: 9.2, z: 9.35 }]) }, vit: true, anime: (e, t) => ({ etiquette: { rz: sin(t * 1.3) * .05 + secousse(e.d, 9, 2) * .3 } }),
  fabrique(f) { for (const s of [-1, 1]) { /* la voie entre par les bouts, découpés en porte */
      f.prisme([[-8.6, 0], [-3.8, 0], [-3.8, 6], [-2.2, 8.2], [2.2, 8.2], [3.8, 6], [3.8, 0], [8.6, 0], [8.6, 9.6], [-8.6, 9.6]], .6, { axe: 'x', x: s * 15.4, couleur: '$1' }); f.boite(31, 9.6, .6, { z: s * 8.7, couleur: '$1' }); }
    f.boite(32.4, 1, 18.4, { y: 9.4, couleur: '$3' }); for (const s of [-1, 1]) { f.boite(32.4, 1.8, .4, { y: 8.6, z: s * 9.1, couleur: '$3' }); f.boite(.4, 1.8, 18.6, { x: s * 16.2, y: 8.6, couleur: '$3' }); }
    for (const x of [-8, 0]) fen(f, x, 3, 9.05, 3.4, 3.4, { cadre: '$2' }); f.boite(30, .9, .15, { y: 1.4, z: 9.05, couleur: '$2', trait: false }); enseigne(f, 0, 10.4, 0); function enseigne(g, x, y, z) { etoile(g, 3, '$2', { x, y: y + .15, z, rx: -PI / 2 }); } } });

DEF('crayon-poteau', { couleurs: [K.jaune, K.rouge, K.sapin], duree: 3, montee: .3,
  parties: { fanion: part((f) => f.prisme([[0, -.9], [3, 0], [0, .9]], .15, { couleur: '$2', souple: .7 }), [{ x: .9, y: 11 }]), ampoule: part((f) => f.sphere(.95, { cotes: 8, etages: 5, couleur: K.vitre, lueur: 1 }), [{ y: 16.4 }]), eteinte: part((f) => f.sphere(.9, { cotes: 8, etages: 5, couleur: K.blanc, lueur: .5 }), [{ y: 16.4 }]) },
  vit: true, anime: (e, t) => ({ fanion: { ry: sin(t * 2.1) * .35 }, ampoule: { vu: e.a > .5 || e.d < 1, ech: 1 + secousse(e.d, 9, 2) * .2 }, eteinte: { vu: !(e.a > .5 || e.d < 1) } }),
  fabrique(f) { f.cylindre(.9, .9, 12.6, { cotes: 6, couleur: '$1' }); f.cylindre(.9, .28, 2, { y: 12.6, cotes: 6, couleur: '#f0c98a' }); f.cylindre(.28, 0, .7, { y: 14.6, cotes: 6, couleur: '$3', trait: false }); f.cylindre(.95, .95, .8, { y: .6, cotes: 8, couleur: K.metal, brille: .8 }); f.cylindre(.9, .9, .9, { y: -.3 + .3, cotes: 8, couleur: K.rose }); f.cylindre(.5, .2, .5, { y: 15.2, cotes: 6, couleur: K.nuit }); } });

DEF('bougie', { couleurs: [K.creme, K.teal, K.rose], vit: true, montee: .6,
  parties: { flamme: part((f) => { f.tour([[0, 0], [.6, .5], [.5, 1.1], [0, 2.2]], { cotes: 8, couleur: '#ff9a2e', lueur: 1, trait: false }); f.tour([[0, .2], [.3, .6], [0, 1.3]], { z: .35, cotes: 6, couleur: '#ffe066', lueur: 1, trait: false }); }, [{ y: 6.2 }]) },
  anime: (e, t) => ({ flamme: { vu: (e.nuit || 0) > .3 || e.a > .5, ech: [1 + sin(t * 3.1) * .06, 1 + sin(t * 4.3) * .1 + sin(t * 1.9) * .06, 1], rz: sin(t * 2.2) * .07 } }),
  fabrique(f) { f.cylindre(1.7, 2, 3.2, { cotes: 12, couleur: '$2', brille: .6 }); f.tore(2, .18, { y: 3.2, cotes: 12, tube: 4, couleur: '$3' }); f.cylindre(1.1, 1.1, 3.4, { y: 2.4, cotes: 10, couleur: '$1' }); f.boite(.14, .7, .14, { y: 5.7, couleur: K.nuit, trait: false }); f.sphere(.5, { x: 1, y: 4.8, z: .5, ey: 1.8, cotes: 5, etages: 4, couleur: '$1', menu: true }); } });

DEF('lampe-poche', { couleurs: [K.rouge, K.metal, K.nuit], montee: .25, tenue: 3, son: 'clic',
  parties: { faisceau: part((f) => { f.cylindre(2, 4.4, 10, { axe: 'x', x: 5, ouvert: true, cotes: 12, couleur: '#fff3bd', lueur: 1, trait: false }); f.sphere(1.9, { x: .2, ex: .35, cotes: 10, etages: 5, couleur: '#fff9d8', lueur: 1, trait: false }); }, [{ x: 8.2, y: 2.8 }]), bouton: part((f) => f.boite(1.4, .6, 1, { couleur: '$3' }), [{ x: -2.6, y: 4.6 }]) },
  anime: (e) => ({ faisceau: { vu: e.a > .15, ech: [e.a, 1, 1] }, bouton: { x: e.a * .7 } }),
  fabrique(f) { f.cylindre(1.9, 1.9, 9.4, { x: -2, y: 2.8, axe: 'x', cotes: 12, couleur: '$1', brille: .6 }); f.cylindre(1.9, 2.7, 2.6, { x: 4, y: 2.8, axe: 'x', cotes: 12, couleur: '$2', brille: .8 }); f.cylindre(2.8, 2.8, 2.6, { x: 6.6, y: 2.8, axe: 'x', cotes: 12, couleur: '$1' }); f.cylindre(2.2, 2.2, .2, { x: 7.95, y: 2.8, axe: 'x', cotes: 12, couleur: K.vitre, lueur: .4, trait: false }); for (let i = 0; i < 4; i++) f.tore(1.95, .2, { x: -5 + i * .9, y: 2.8, axe: 'x', cotes: 12, tube: 3, couleur: '$3', trait: false }); f.cylindre(2.1, 2.1, .9, { x: -7.2, y: 2.8, axe: 'x', cotes: 12, couleur: '$3' }); for (const x of [-5, 5]) f.boite(2, 1.2, 3, { x, couleur: K.bois }); } });

DEF('domino', { couleurs: [K.blanc, K.nuit, K.rouge], montee: 1.8, son: 'tacatac',
  parties: { d: part((f) => f.groupe({ x: .45 }, () => D.domino(f, { ry: PI / 2 }, 3)), Array.from({ length: 9 }, (_, i) => ({ x: -12 + i * 2.8 }))) },
  anime: (e) => ({ d: Array.from({ length: 9 }, (_, i) => ({ rz: -L(e.a * 2.6 - i * .2) * (i === 8 ? 1.55 : 1.02) })) }),
  fabrique(f) { for (let i = 0; i < 9; i++) f.boite(1.4, .12, 2.6, { x: -11.6 + i * 2.8, couleur: K.gris, trait: false, menu: true }); } });

DEF('bille-goutte', { couleurs: [K.bois, K.bleu, K.rouge], montee: 2.2, tenue: .5, son: 'bille',
  parties: { bille: part((f) => { f.sphere(1.3, { cotes: 10, etages: 6, couleur: '$2', brille: 1 }); f.tore(1.3, .18, { axe: 'z', cotes: 10, tube: 3, couleur: K.blanc, trait: false }); }, [{ x: -13.5, y: 11.4 }]) },
  anime: (e) => { const k = min(1, e.a), x = k * k * 27; return { bille: { x, y: -x * .3, rz: -x / 1.3 } }; },
  fabrique(f) { const goutte = (z) => f.boite(29, .6, .5, { x: -.3, y: 5.65, z, rz: -.29, centre: true, couleur: '$1' }); f.boite(29, .5, 2.6, { x: -.3, y: 5.35, rz: -.29, centre: true, couleur: '$1*0.8' }); for (const z of [-1.45, 1.45]) goutte(z);
    for (const [x, h] of [[-13, 9], [-4, 6.3], [5, 3.6], [13, 1.2]]) { f.boite(.8, h, 1.8, { x, couleur: '$3' }); f.boite(2.4, .4, 3, { x, couleur: K.brun }); }
    f.boite(.6, 2.4, 3.4, { x: -14.6, y: 9.4, couleur: '$3' }); f.cylindre(1.4, 1.6, .5, { x: 15, cotes: 9, couleur: '$3' }); } });

DEF('de-geant', { couleurs: [K.blanc, K.nuit, K.rouge], duree: 1.6, son: 'roule',
  parties: { de: part((f) => { f.boite(6.6, 6.6, 6.6, { centre: true, couleur: '$1', biseau: .9 }); const pt = (x, y, z, ax, c) => f.cylindre(.6, .6, .1, { x, y, z, axe: ax, cotes: 8, couleur: c || '$2', trait: false }); pt(0, 0, 3.33, 'z', '$3'); for (const [a, b] of [[-1.6, -1.6], [1.6, 1.6]]) pt(3.33, a, b, 'x'); for (const [a, b] of [[-1.7, -1.7], [0, 0], [1.7, 1.7]]) pt(a, 3.33, b, 'y'); for (const [a, b] of [[-1.6, -1.6], [-1.6, 1.6], [1.6, -1.6], [1.6, 1.6]]) pt(-3.33, a, b, 'x'); for (const [a, b] of [[-1.6, -1.6], [-1.6, 1.6], [1.6, -1.6], [1.6, 1.6], [0, 0]]) pt(a, b, -3.33, 'z'); for (const a of [-1.8, 0, 1.8]) for (const b of [-1.6, 1.6]) pt(a, -3.33, b, 'y'); }, [{ y: 3.5 }]) },
  anime: (e) => { const k = min(1, e.d / 1.6), r = [[0, 0], [-PI / 2, 0], [0, PI / 2], [0, -PI / 2], [PI / 2, 0], [PI, 0]][(e.n || 0) % 6]; return { de: k < 1 ? { y: abs(sin(k * PI * 3)) * 6 * (1 - k), rx: r[0] + (1 - L(k)) * PI * 4, rz: r[1] + (1 - L(k)) * PI * 2 } : { rx: r[0], rz: r[1] } }; },
  fabrique(f) { f.boite(8, .12, 8, { couleur: K.sapin }); } });

DEF('reveil', { couleurs: [K.rouge, K.blanc, K.jaune], vit: true, duree: 3, son: 'drring',
  parties: { marteau: part((f) => { f.boite(.3, 2, .3, { couleur: K.nuit }); f.sphere(.55, { y: 2.1, cotes: 7, etages: 4, couleur: K.nuit }); }, [{ y: 10 }]), grande: part((f) => f.boite(.45, 2.9, .12, { couleur: K.nuit, trait: false }), [{ y: 5.6, z: 3.3 }]), petite: part((f) => f.boite(.6, 1.9, .12, { couleur: '$1', trait: false }), [{ y: 5.6, z: 3.2 }]), corps: part((f) => { for (const s of [-1, 1]) { f.sphere(1.8, { x: s * 2.7, y: 10.4, demi: true, rz: -s * .5, cotes: 10, etages: 3, couleur: '$3', brille: .9 }); f.cylindre(.2, .2, 1, { x: s * 2.4, y: 9.6, rz: -s * .5, cotes: 4, couleur: K.nuit }); } f.cylindre(4.4, 4.4, 4.4, { y: 5.6, axe: 'z', cotes: 20, couleur: '$1' }); f.cylindre(3.7, 3.7, .2, { y: 5.6, z: 2.3, axe: 'z', cotes: 20, couleur: '$2', lueur: .5, trait: false }); f.tore(3.95, .35, { y: 5.6, z: 2.35, axe: 'z', cotes: 20, tube: 4, couleur: K.metal, brille: .8 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; f.boite(.2, i % 3 ? .4 : .8, .08, { x: sin(a) * 3.05, y: 5.6 + cos(a) * 3.05, z: 3.05, rz: -a, centre: true, couleur: K.nuit, trait: false, menu: i % 3 !== 0 }); } f.tore(1.6, .22, { y: 11, axe: 'z', arc: [PI / 2, PI * 1.5], cotes: 8, tube: 4, rz: 0, couleur: K.metal, menu: true }); }, [{}]) },
  anime: (e, t) => { const s = e.d < 3; return { marteau: { rz: s ? sin(t * 26) * .55 : 0 }, corps: { x: s ? sin(t * 31) * .18 : 0, rz: s ? sin(t * 23) * .025 : 0 }, grande: { rz: -t * .5 }, petite: { rz: -1.2 - t * .042 } }; },
  fabrique(f) { for (const s of [-1, 1]) { f.cylindre(.45, .3, 2.4, { x: s * 2.9, rz: s * .45, cotes: 6, couleur: K.metal }); f.sphere(.55, { x: s * 3.1, y: .4, cotes: 6, etages: 4, couleur: '$3' }); } } });

DEF('sablier', { couleurs: [K.bois, K.jaune, K.ciel], montee: 3, son: 'sable',
  parties: { haut: part((f) => f.cylindre(.2, 1.8, 2.6, { cotes: 10, couleur: '$2', trait: false }), [{ y: 5.2 }]), bas: part((f) => f.cylindre(1.9, .2, 2.4, { cotes: 10, couleur: '$2', trait: false }), [{ y: .9 }]), filet: part((f) => f.boite(.22, 4.2, .22, { couleur: '$2', trait: false }), [{ y: .9 }]) },
  anime: (e) => ({ haut: { ech: [.3 + .7 * (1 - e.a), max(.02, 1 - e.a), .3 + .7 * (1 - e.a)] }, bas: { ech: [.6 + .4 * e.a, .12 + .88 * e.a, .6 + .4 * e.a] }, filet: { vu: e.a > .02 && e.a < .98 } }),
  fabrique(f) { for (const y of [0, 9]) f.cylindre(2.6, 2.6, .9, { y, cotes: 12, couleur: '$1' }); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI; f.boite(.45, 8.2, .45, { x: sin(a) * 2.3, y: .9, z: cos(a) * 2.3, couleur: '$1' }); }
    /* le verre : trois cerceaux et deux reflets, on voit le sable au travers */
    for (const [y, r] of [[1.2, 2.1], [3.6, 1.1], [5, .45], [6.4, 1.1], [8.8, 2.1]]) f.tore(r, .1, { y, cotes: 12, tube: 3, couleur: '$3', trait: false }); for (const x of [-1.5, 1.5]) f.tube([[x, 1.2, 1.5], [x * .25, 5, .4], [x, 8.8, 1.5]], .1, { couleur: '$3', cotes: 4, trait: false }); } });

DEF('tambour', { couleurs: [K.blanc, K.metal, K.rouge], vit: true, montee: 1, tenue: 3, son: 'tourne',
  parties: { cuve: part((f) => { f.tore(3.9, .5, { axe: 'z', cotes: 16, tube: 4, couleur: '$2', brille: .9 }); for (let i = 0; i < 3; i++) f.boite(2.2, .5, .8, { x: cos(i * 2.09) * 2.9, y: sin(i * 2.09) * 2.9, rz: i * 2.09 + PI / 2, centre: true, couleur: '$2' }); f.sphere(1.3, { x: 1.2, y: -1.6, ey: .6, cotes: 6, etages: 4, couleur: '$3' }); f.sphere(1, { x: -1.4, y: -1.2, cotes: 6, etages: 4, couleur: K.bleu }); }, [{ y: 5.4, z: 5.4 }]) },
  anime: (e, t) => ({ cuve: { rz: e.a * t * 5 } }),
  fabrique(f) { f.boite(11.6, 10.6, 9.4, { y: .6, couleur: '$1', biseau: .6 }); f.cylindre(4.4, 4.4, .2, { y: 5.4, z: 4.8, axe: 'z', cotes: 16, couleur: K.nuit, trait: false }); f.boite(11, 1.4, .2, { y: 9.6, z: 4.75, couleur: '$2' }); for (const x of [-3.6, -1.8]) f.cylindre(.5, .5, .5, { x, y: 10.3, z: 5, axe: 'z', cotes: 8, couleur: '$3' }); for (const x of [-4.6, 4.6]) f.boite(1, .6, 8, { x, couleur: K.nuit }); } });

DEF('ventilateur', { couleurs: [K.teal, K.blanc, K.jaune], montee: 1.2, tenue: 4, son: 'vrr',
  parties: { pales: part((f) => { for (let i = 0; i < 4; i++) f.groupe({ rz: i * PI / 2 }, () => f.sphere(1.6, { y: 2, ex: .7, ey: 1.15, ez: .12, cotes: 9, etages: 4, couleur: '$3' })); f.sphere(.8, { z: .2, cotes: 8, etages: 5, couleur: K.rouge }); }, [{ y: 9.4, z: 1.6 }]) },
  anime: (e, t) => ({ pales: { rz: e.a > 0 ? t * 16 * e.a : .4 } }),
  fabrique(f) { f.cylindre(2.6, 2.2, 1.4, { cotes: 12, couleur: '$1' }); f.cylindre(.7, .7, 7, { y: 1.4, cotes: 8, couleur: '$1' }); f.cylindre(1.3, 1.3, 1.8, { y: 9.4, z: 0, axe: 'z', cotes: 10, couleur: '$1' }); for (const [r, z] of [[4.1, 1.2], [4.3, 2.3]]) f.tore(r, .18, { y: 9.4, z, axe: 'z', cotes: 18, tube: 4, couleur: '$2' }); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; f.barre([0, 9.4, 2.6], [cos(a) * 4.3, 9.4 + sin(a) * 4.3, 2.3], .09, { couleur: '$2', cotes: 4, trait: false, menu: i % 2 === 1 }); } f.sphere(.45, { y: 1.5, z: 2.1, cotes: 6, etages: 4, couleur: '$3' }); } });

DEF('aimant', { couleurs: [K.rouge, K.metal, K.nuit], montee: .4, tenue: 2, son: 'tchac',
  parties: { ondes: part((f) => f.tore(1.6, .14, { arc: [-.9, .9], cotes: 8, tube: 3, couleur: K.ciel, lueur: .8, trait: false }), [0, 1, 2].map(() => ({ y: 1.2, z: 1.4 }))) },
  anime: (e, t) => ({ ondes: [0, 1, 2].map((i) => { const k = (t * .9 + i / 3) % 1; return { vu: e.a > .2, ech: .5 + (1 - k) * 1.3 }; }) }),
  fabrique(f) { f.tore(2.2, 1.15, { y: 1.2, z: -.4, arc: [PI / 2, PI * 1.5], cotes: 14, tube: 8, couleur: '$1' }); for (const s of [-1, 1]) { f.cylindre(1.15, 1.15, 2, { x: s * 2.2, y: 1.2, z: .6, axe: 'z', cotes: 9, couleur: '$1' }); f.cylindre(1.18, 1.18, 1.2, { x: s * 2.2, y: 1.2, z: 2.2, axe: 'z', cotes: 9, couleur: '$2', brille: .9 }); } } });

DEF('tasse-tour', { couleurs: [K.ciel, K.rose, K.jaune], montee: .9, son: 'bling',
  parties: (() => { const tasse = (c) => (f) => { f.tour([[1.6, 0], [2.1, .4], [2.7, 3.2], [2.45, 3.2], [1.9, .8], [0, .8]], { cotes: 9, couleur: c, brille: .7, doux: false, ouvert: true }); f.tore(1.1, .35, { x: 2.7, y: 1.7, axe: 'z', arc: [0, PI], cotes: 6, tube: 4, couleur: c }); f.tore(2.55, .14, { y: 3.2, cotes: 9, tube: 3, couleur: K.blanc, trait: false }); };
    return { a: part(tasse('$1'), [{ y: .4 }]), b: part(tasse('$2'), [{ y: 3.6, ry: 1 }]), c: part(tasse('$3'), [{ y: 6.8, ry: -1.4 }]), d: part(tasse('$1*1.15'), [{ y: 10, ry: 2.4 }]), e: part(tasse('$2*0.9'), [{ y: 13.2, ry: -.3 }]) }; })(),
  anime: (e, t) => { const r = {}; ['a', 'b', 'c', 'd', 'e'].forEach((n, i) => { const k = L(e.a * 1.5 - (4 - i) * .1); r[n] = e.a > 0 ? { x: k * (i - 1.5) * 4, z: k * ((i * 7) % 5 - 2) * 2.2, y: -k * i * 3.2 + sin(PI * k) * 3, rz: k * (i % 2 ? 1.5 : -1.4) * min(1, i) } : { rz: sin(t * .9 + i) * .006 * i }; }); return r; }, vit: true,
  fabrique(f) { f.cylindre(4.2, 4.5, .4, { cotes: 14, couleur: K.blanc, brille: .6 }); } });

DEF('bouteille-bateau', { couleurs: ['#8fd9c0', K.rouge, K.bois], vit: true, duree: 6,
  parties: { bateau: part((f) => { f.boite(3.6, 1.1, 1.8, { l2: 4.8, couleur: '$2' }); f.boite(.18, 3.6, .18, { y: 1, couleur: K.brun }); f.prisme([[.1, .1], [1.9, .1], [.1, 3]], .12, { y: 1.3, couleur: K.blanc }); f.prisme([[-.1, .1], [-1.6, .1], [-.1, 2.4]], .12, { y: 1.3, couleur: K.blanc }); }, [{ y: 3 }]) },
  anime: (e, t) => ({ bateau: { x: e.d < 6 ? sin(e.d / 6 * PI * 2) * 4 : sin(t * .3) * 1, ry: e.d < 6 ? L((e.d - 1) / 1.5) * PI + L((e.d - 4.5) / 1.5) * PI : 0, rz: sin(t * 1.5) * .07 } }),
  fabrique(f) { /* le verre : cerceaux et reflets */ for (const [x, r] of [[-8.6, 3.6], [-6, 3.95], [6, 3.95], [7.6, 2], [9.6, 1.5]]) f.tore(r, .17, { x, y: 4.6, axe: 'x', cotes: 16, tube: 3, couleur: '$1' }); for (const a of [.5, 2.3, 4]) f.boite(14.6, .16, .16, { x: -1.3, y: 4.6 + sin(a) * 3.95, z: cos(a) * 3.95, couleur: '$1', trait: false }); f.cylindre(1.2, 1.2, 1.4, { x: 10.6, y: 4.6, axe: 'x', cotes: 9, couleur: '$3' });
    f.boite(13.6, 1, 5, { x: -1.4, y: 1.5, couleur: K.eau, brille: .9 }); for (const x of [-6, 4]) { f.boite(1.6, 1.4, 6, { x, couleur: '$3' }); } } });

DEF('globe-neige', { couleurs: [K.rouge, K.blanc, K.or], montee: .4, tenue: 4, duree: 6, son: 'glingling',
  parties: { neige: part(flocon, Array.from({ length: 16 }, (_, i) => ({ x: sin(i * 2.4) * (1 + (i % 4) * .7), y: 6.4, z: cos(i * 2.4) * 2.2 + 1.4 }))) },
  anime: (e, t) => ({ neige: Array.from({ length: 16 }, (_, i) => { const k = (t * .16 + i * .137) % 1; return { vu: e.a > 0 || e.d < 6, y: (.5 - k) * 5.4, x: sin(t + i * 3) * .5, rz: t + i }; }) }),
  fabrique(f) { f.cylindre(3.8, 3.2, 2.4, { cotes: 12, couleur: '$1' }); f.tore(3.3, .25, { y: 2.4, cotes: 14, tube: 4, couleur: '$3' }); f.sphere(2.2, { y: 2.4, ey: .5, demi: true, cotes: 10, etages: 3, couleur: '$2' }); D.fen(f, 0, 3.2, .6, 0, 0, {}); f.boite(2.6, 2, 2.2, { x: -.6, y: 3, couleur: K.brique }); f.toit(2.6, 1.3, 2.2, { x: -.6, y: 5, couleur: '$2', pignon: K.brique, debord: .3 }); f.cylindre(1, 0, 2.6, { x: 2.2, y: 3, z: -.4, cotes: 7, couleur: K.sapin });
    for (const a of [0, PI / 2]) f.tore(4.5, .1, { y: 6, axe: 'z', ry: a + .7, arc: [PI * .28, PI * 1.72], cotes: 16, tube: 3, couleur: K.ciel, trait: false }); f.sphere(.45, { x: -2.6, y: 8.6, z: 2.4, ex: .7, cotes: 6, etages: 4, couleur: K.blanc, lueur: .9, trait: false }); } });

DEF('roue-velo', { couleurs: [K.nuit, K.metal, K.rouge], vit: true, montee: 2, tenue: 8, son: 'orgue',
  parties: { roue: part((f) => { f.tore(10.6, .75, { axe: 'z', cotes: 24, tube: 5, couleur: '$1' }); f.tore(9.6, .35, { axe: 'z', cotes: 24, tube: 3, couleur: '$2', trait: false }); for (let i = 0; i < 12; i++) f.boite(.18, 19.2, .18, { centre: true, rz: i * PI / 12, z: (i % 2) * .5 - .25, couleur: '$2', trait: false, menu: i % 2 === 1 }); f.cylindre(1.2, 1.2, 2.4, { axe: 'z', cotes: 10, couleur: '$3' }); }, [{ y: 14, z: 0 }]),
    nacelles: part((f) => { f.boite(.14, 1.2, .14, { y: -1.2, couleur: K.nuit, trait: false }); f.boite(3, 1.8, 2.2, { y: -3, couleur: K.jaune }); f.boite(3.1, .7, 2.3, { y: -2.5, couleur: '$3', trait: false }); }, Array.from({ length: 6 }, () => ({ y: 14, z: 1.8 }))) },
  anime: (e, t) => { const a = t * (.12 + e.a * .45); return { roue: { rz: a }, nacelles: Array.from({ length: 6 }, (_, i) => { const b = a + i * PI / 3; return { x: cos(b) * 10.6, y: sin(b) * 10.6, rz: sin(t * 1.7 + i) * .09 }; }) }; },
  fabrique(f) { for (const z of [-2.2, 3.6]) for (const s of [-1, 1]) f.barre([s * 7.4, 0, z], [0, 14, z * .55], .5, { couleur: '$3', cotes: 5 }); f.cylindre(.5, .5, 5, { y: 14, z: .6, axe: 'z', cotes: 6, couleur: K.nuit }); f.boite(17, .8, 7, { z: .6, couleur: K.bois }); } });

/* ═════════ MÉCANISMES ═════════ */
DEF('pedale', { couleurs: [K.jaune, K.nuit, K.rouge], montee: .1, tenue: .3, son: 'tic',
  parties: { plateau: part((f) => { f.boite(4.4, .45, 4.4, { couleur: '$1', biseau: .15 }); for (const x of [-1.2, 1.2]) f.boite(.7, .08, 4.2, { x, y: .45, couleur: '$2', trait: false }); }, [{ y: .55 }]), voyant: part((f) => f.sphere(.6, { cotes: 7, etages: 4, couleur: '$3', lueur: 1 }), [{ x: 2.6, y: 1.1, z: 2.6 }]) },
  anime: (e) => ({ plateau: { y: -e.a * .35 }, voyant: { ech: 1 + D.bosse(e.d, .8) * .6, vu: e.d < 1.5 } }),
  fabrique(f) { f.boite(6, .55, 6, { couleur: '$2' }); for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) f.cylindre(.32, .32, .25, { x, y: .55, z, cotes: 6, couleur: K.metal, menu: true }); } });

DEF('pedale-poids', { couleurs: [K.metal, K.nuit, K.rouge], montee: .3, tenue: 1, son: 'clonc',
  parties: { fleau: part((f) => { f.boite(6.6, .5, 3, { couleur: '$1' }); f.cylindre(1, 1.2, 1.4, { x: -2.6, y: .5, cotes: 8, couleur: '$2' }); f.tore(.45, .15, { x: -2.6, y: 2.1, axe: 'z', cotes: 8, tube: 4, couleur: '$2' }); }, [{ y: 2 }]), aiguille: part((f) => f.boite(.25, 2.4, .2, { couleur: '$3' }), [{ y: 2, z: 2.2 }]) },
  anime: (e) => ({ fleau: { rz: .16 - e.a * .34 }, aiguille: { rz: .8 - e.a * 1.6 } }),
  fabrique(f) { f.boite(8, .5, 6, { couleur: K.brun }); f.prisme([[-1.2, .5], [1.2, .5], [0, 2]], 3.4, { couleur: '$2' }); f.cylindre(2.4, 2.4, .2, { y: 2, z: 1.9, axe: 'z', cotes: 12, arc: [PI / 2, PI * 1.5], couleur: K.blanc }); } });

DEF('pedale-vite', { couleurs: [K.bleu, K.blanc, K.nuit], montee: .25, tenue: 2.5, son: 'ouh-la',
  parties: { moustaches: part((f) => { for (const s of [-1, 1]) f.tube([[0, 0, 0], [s * 1.2, -.15, 0], [s * 2.2, .5, 0]], .3, { r2: .08, cotes: 5, couleur: '$3' }); }, [{ y: 4, z: 1.5 }]), sourcils: part((f) => f.boite(.9, .25, .2, { centre: true, couleur: '$3' }), [{ x: -.7, y: 6.1, z: 1.55 }, { x: .7, y: 6.1, z: 1.55 }]) },
  anime: (e, t) => ({ moustaches: { rz: sin(t * 14) * .25 * e.a, y: e.a * .2, ech: 1 + e.a * .3 }, sourcils: [{ rz: -e.a * .5, y: e.a * .2 }, { rz: e.a * .5, y: e.a * .2 }] }),
  fabrique(f) { f.cylindre(1.4, 1.1, .7, { cotes: 9, couleur: '$3' }); f.cylindre(.45, .45, 3, { y: .7, cotes: 6, couleur: K.metal }); f.cylindre(2, 2, 2.6, { y: 5, axe: 'z', cotes: 16, couleur: '$1' }); f.cylindre(1.65, 1.65, .15, { y: 5, z: 1.35, axe: 'z', cotes: 16, couleur: '$2', trait: false }); D.yeux(f, 0, 5.4, 1.46, .65, .26); f.sphere(.4, { y: 4.55, z: 1.6, cotes: 6, etages: 4, couleur: K.rose }); } });

DEF('barriere-auto', { couleurs: [K.rouge, K.blanc, K.nuit], montee: .8, son: 'bip',
  parties: { bras: part((f) => D.bras(f, 8, '$1', '$2'), [{ x: -4, y: 4, z: .9 }]) },
  anime: (e) => ({ bras: { rz: (1 - e.a) * 1.45 + secousse(e.d - .8, 14, 4) * .07 } }),
  fabrique(f) { f.boite(2.2, 4.6, 1.6, { x: -4, couleur: K.jaune }); f.boite(2.6, .4, 2, { x: -4, couleur: '$3' }); f.sphere(.55, { x: -4, y: 5.2, cotes: 7, etages: 4, couleur: '$1', lueur: .8 }); f.boite(.7, 3.6, .7, { x: 4.6, couleur: '$2' }); f.boite(1.4, .5, 1.4, { x: 4.6, y: 3.3, couleur: '$3' }); } });

DEF('semaphore', { couleurs: [K.nuit, K.rouge, K.vert], montee: .5, son: 'clac',
  parties: { bras: part((f) => { f.boite(4.4, 1.1, .3, { x: 2.2, y: -.55, couleur: '$2' }); f.boite(.7, 1.15, .34, { x: 3.4, y: -.57, couleur: K.blanc, trait: false }); }, [{ x: .2, y: 12, z: .6 }]), rouge: part((f) => f.sphere(.8, { cotes: 8, etages: 5, couleur: '#ff4a3d', lueur: 1 }), [{ y: 10, z: .7 }]), vert: part((f) => f.sphere(.8, { cotes: 8, etages: 5, couleur: '#4fe070', lueur: 1 }), [{ y: 8.2, z: .7 }]) },
  anime: (e) => ({ bras: { rz: e.a * .85 }, rouge: { vu: e.a < .5 }, vert: { vu: e.a >= .5 } }),
  fabrique(f) { f.cylindre(1.4, 1.1, .9, { cotes: 9, couleur: K.pierre }); f.cylindre(.45, .35, 12, { y: .9, cotes: 8, couleur: '$1' }); f.sphere(.6, { y: 13.3, cotes: 7, etages: 4, couleur: K.or, brille: .8 }); f.boite(1.9, 3.8, .9, { y: 7.2, z: .2, couleur: '$1', biseau: .4 }); for (const y of [8.2, 10]) f.sphere(.72, { y, z: .55, ez: .5, cotes: 8, etages: 4, couleur: K.ardoise, trait: false }); } });

DEF('bouton', { couleurs: [K.rouge, K.jaune, K.nuit], montee: .12, tenue: .5, duree: 1, son: 'pouic',
  parties: { dome: part((f) => f.sphere(2.1, { demi: true, ey: .8, cotes: 12, etages: 4, couleur: '$1', brille: .8 }), [{ y: 2.1 }]) },
  anime: (e) => ({ dome: { y: -e.a * .9, ech: [1 + e.a * .12, 1 - e.a * .35, 1 + e.a * .12] } }),
  fabrique(f) { f.boite(5.6, 1.4, 5.6, { couleur: '$2', biseau: .35 }); f.cylindre(2.5, 2.5, .7, { y: 1.4, cotes: 12, couleur: '$3' }); for (const x of [-2.2, 2.2]) for (const z of [-2.2, 2.2]) f.cylindre(.3, .3, .2, { x, y: 1.4, z, cotes: 6, couleur: K.metal, menu: true }); } });

DEF('levier', { couleurs: [K.nuit, K.rouge, K.brun], montee: .35, son: 'clac',
  parties: { manche: part((f) => { f.boite(.6, 6.4, .6, { couleur: '$1' }); f.sphere(1, { y: 6.8, cotes: 9, etages: 6, couleur: '$2', brille: .7 }); f.boite(.3, 2.6, .3, { x: .6, y: 3.2, couleur: K.metal }); }, [{ y: 1.4 }]) },
  anime: (e) => ({ manche: { rz: .6 - e.a * 1.2 } }),
  fabrique(f) { f.boite(5, 1.2, 4, { couleur: '$3' }); for (const z of [-.8, .8]) f.cylindre(1.6, 1.6, .5, { y: 1.2, z, axe: 'z', cotes: 12, arc: [PI / 2, PI * 1.5], couleur: K.metal }); f.cylindre(.45, .45, 2.6, { y: 1.5, axe: 'z', cotes: 8, couleur: '$1', menu: true }); } });

DEF('interrupteur', { couleurs: [K.creme, K.blanc, K.nuit], montee: .15, son: 'clic',
  parties: { bascule: part((f) => { f.boite(3, 4.6, 1.2, { centre: true, couleur: '$2', biseau: .4 }); f.boite(1.2, .4, .15, { y: 1.3, z: .65, couleur: K.vert, lueur: .8, trait: false }); }, [{ y: 5, z: 1.2 }]) },
  anime: (e) => ({ bascule: { rx: .3 - e.a * .6 } }),
  fabrique(f) { socle(f, 8, 4); f.boite(7, 9, 1.2, { y: .5, couleur: '$1', biseau: .5 }); f.boite(4, 5.6, .4, { y: 2.2, z: .7, couleur: '$1*0.85' }); for (const y of [1.4, 8.6]) f.cylindre(.45, .45, .2, { y, z: .7, axe: 'z', cotes: 8, couleur: K.metal }); } });

DEF('cellule', { couleurs: [K.ardoise, K.rouge, K.metal], vit: true, duree: 1.2, son: 'bip',
  parties: { oeil: part((f) => { f.cylindre(.75, .75, .3, { axe: 'z', cotes: 10, couleur: K.blanc }); f.cylindre(.38, .38, .2, { z: .25, axe: 'z', cotes: 8, couleur: '$2', lueur: .9, trait: false }); }, [{ y: 7.6, z: 1.6 }]), rayon: part((f) => f.boite(.16, .16, 8, { z: 4, couleur: '#ff6a5a', lueur: 1, trait: false }), [{ y: 7.6, z: 1.9 }]) },
  anime: (e, t) => ({ oeil: { x: sin(t * .7) * .18, ech: 1 + D.bosse(e.d, .6) * .35 }, rayon: { vu: e.d < 1.2 } }),
  fabrique(f) { f.cylindre(1.4, 1.2, .8, { cotes: 9, couleur: '$3' }); f.cylindre(.4, .4, 5.6, { y: .8, cotes: 6, couleur: '$3' }); f.boite(2.8, 2.6, 2.6, { y: 6.3, couleur: '$1', biseau: .5 }); f.boite(3.1, .4, 1.4, { y: 9, z: 1, couleur: '$1' }); } });

DEF('compteur', { couleurs: [K.sapin, K.blanc, K.or], montee: .3, tenue: .4, duree: 1,
  parties: (() => { const chiffre = (f) => { f.cylindre(1.5, 1.5, 2.2, { axe: 'x', cotes: 10, couleur: '$2' }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; for (let k = 0; k <= i % 3; k++) f.boite(.3, .55, .08, { x: -.6 + k * .3, y: sin(a) * 1.52, z: cos(a) * 1.52, rx: -a + PI / 2, centre: true, couleur: i > 4 ? K.rouge : K.nuit, trait: false, menu: true }); } }; return { unites: part(chiffre, [{ x: 2.6, y: 6, z: .8 }]), dizaines: part(chiffre, [{ x: 0, y: 6, z: .8 }]), centaines: part(chiffre, [{ x: -2.6, y: 6, z: .8 }]) }; })(),
  anime: (e) => { const n = e.n || 0, rou = (v) => ({ rx: -v / 10 * PI * 2 }); return { unites: rou(n % 10), dizaines: rou(Math.floor(n / 10) % 10), centaines: rou(Math.floor(n / 100) % 10) }; },
  fabrique(f) { f.boite(1, 4.4, 1.6, { x: -3.6, couleur: K.brun }); f.boite(1, 4.4, 1.6, { x: 3.6, couleur: K.brun }); f.boite(10, 4.6, 1.6, { y: 3.8, z: -.8, couleur: '$1' }); for (const x of [-4.4, 4.4]) f.boite(1.2, 4.6, 3, { x, y: 3.8, z: .2, couleur: '$1' }); for (const y of [3.6, 7.6]) f.boite(10.2, .8, 3.4, { y, z: .2, couleur: '$3' }); } });

DEF('minuteur', { couleurs: [K.rouge, K.blanc, K.sapin], montee: 6, duree: 2, son: 'tictac',
  parties: { dessus: part((f) => { f.sphere(3.2, { demi: true, ey: .85, cotes: 14, etages: 5, couleur: '$1' }); f.boite(.5, .8, .5, { x: 0, y: 2.4, z: 1.2, couleur: K.blanc }); }, [{ y: 3.7 }]) },
  anime: (e, t) => ({ dessus: { ry: -e.a * PI * 1.7, y: e.d < 2 && e.a > .95 ? abs(sin(t * 24)) * .3 : 0 } }),
  fabrique(f) { f.sphere(3.2, { y: 3.3, demi: true, rx: PI, ey: .85, cotes: 14, etages: 5, couleur: '$1' }); f.cylindre(3.3, 3.3, .45, { y: 3.25, cotes: 16, couleur: '$2' }); f.cylindre(1.6, 1.8, .7, { cotes: 10, couleur: '$1' }); f.prisme([[-.4, 0], [.4, 0], [0, -.7]], .4, { y: 3.4, z: 3.3, couleur: K.nuit }); f.cylindre(.3, .3, .8, { y: 6.3, cotes: 5, couleur: '$3' }); for (const s of [-1, 1]) f.sphere(1.1, { x: s * .9, y: 6.6, ex: 1.2, ey: .25, ez: .7, cotes: 7, etages: 4, couleur: '$3', menu: true }); } });

DEF('horaire', { couleurs: [K.nuit, K.blanc, K.jaune], duree: 2, son: 'flap',
  parties: { volet: part((f) => { f.boite(3, 1.7, .25, { y: -.85, couleur: K.ardoise }); f.boite(1.8, .4, .08, { y: -.2, z: .18, couleur: '$2', trait: false }); }, [0, 1, 2].flatMap((j) => [-4, -.5, 3].map((x) => ({ x, y: 9.6 - j * 2.2, z: .8 })))) },
  anime: (e) => ({ volet: Array.from({ length: 9 }, (_, i) => { const k = e.d - (i % 3) * .1 - Math.floor(i / 3) * .25; return { rx: k > 0 && k < .7 ? -k / .7 * PI * 2 : 0 }; }) }),
  fabrique(f) { for (const x of [-6, 6]) { f.boite(.7, 5, .7, { x, couleur: K.brun }); f.boite(1.8, .4, 2.4, { x, couleur: K.brun }); } f.boite(14, 8, .9, { y: 4, couleur: '$1' }); f.boite(14.4, 1, 1.3, { y: 11.6, couleur: '$3' }); for (let j = 0; j < 3; j++) { f.sphere(.55, { x: 5.6, y: 9.6 - j * 2.2, z: .55, cotes: 7, etages: 4, couleur: [K.rouge, K.vert, K.jaune][j], lueur: .9 }); } cadranSimple(f, 0, 12.4); function cadranSimple(g, x, y) { D.cadran(g, x, y + .6, 0, 1.4); g.boite(.18, .9, .08, { x, y: y + .6, z: .55, couleur: K.nuit, trait: false }); } } });

DEF('aleatoire', { couleurs: [K.rouge, K.blanc, K.or], montee: .2, duree: 2.5, son: 'crecelle',
  parties: { roue: part((f) => { for (let i = 0; i < 8; i++) f.cylindre(3.4, 3.4, .8, { axe: 'z', cotes: 3, arc: [i * PI / 4, (i + 1) * PI / 4], couleur: ['$1', '$2', K.teal, K.jaune][i % 4], trait: false }); f.tore(3.45, .35, { axe: 'z', cotes: 16, tube: 4, couleur: '$3' }); f.sphere(.7, { z: .5, cotes: 7, etages: 4, couleur: '$3' }); }, [{ y: 5.6, z: .4 }]) },
  anime: (e) => { const fin = ((e.n || 0) * 137 % 8) * PI / 4 + PI / 8, k = min(1, e.d / 2.5); return { roue: { rz: fin + (1 - k) * (1 - k) * PI * 8 } }; },
  fabrique(f) { f.boite(6, .8, 3, { couleur: K.brun }); f.boite(1, 5.4, .8, { y: .8, z: -.8, couleur: K.brun }); f.prisme([[-.6, 9.9], [.6, 9.9], [0, 8.6]], .5, { z: 1.2, couleur: K.nuit }); } });

DEF('memoire', { couleurs: [K.brun, '#3d5d55', K.blanc], montee: .3, son: 'craie',
  parties: { oui: part((f) => { f.boite(.6, 2.4, .1, { x: -.8, y: -.4, rz: .75, centre: true, couleur: K.vert, trait: false }); f.boite(.6, 3.8, .1, { x: .8, y: .3, rz: -.6, centre: true, couleur: K.vert, trait: false }); }, [{ y: 4.8, z: .6 }]), non: part((f) => { for (const s of [-1, 1]) f.boite(.55, 4, .1, { rz: s * .8, centre: true, couleur: '#f0a59a', trait: false }); }, [{ y: 4.8, z: .6 }]) },
  anime: (e) => ({ oui: { vu: e.a > .5, ech: min(1, e.a * 1.4) }, non: { vu: e.a <= .5 } }),
  fabrique(f) { f.boite(8, 6.4, .7, { y: 1.6, couleur: '$1' }); f.boite(6.8, 5.2, .2, { y: 2.2, z: .35, couleur: '$2' }); for (const s of [-1, 1]) f.barre([s * 3, 0, 1.4], [s * 2.6, 2, 0], .3, { couleur: '$1', cotes: 4 }); f.boite(1.6, .35, .45, { x: 2, y: 1.6, z: .6, couleur: '$3' }); } });

DEF('relais', { couleurs: [K.brun, K.rouge, K.blanc], duree: 1.2, son: 'zip',
  parties: { bobine: part((f) => { f.cylindre(1.1, 1.1, 1.6, { axe: 'x', cotes: 10, couleur: '$2' }); for (const s of [-1, 1]) f.cylindre(1.5, 1.5, .35, { x: s * .95, axe: 'x', cotes: 10, couleur: K.bois }); }, [{ y: 5.2 }]), signal: part((f) => f.sphere(.55, { cotes: 7, etages: 4, couleur: K.jaune, lueur: 1, trait: false }), [{ y: 5.2 }]) },
  anime: (e) => ({ bobine: { rx: e.d < 1.2 ? e.d * 14 : 0 }, signal: { vu: e.d < 1.2, y: D.bosse(e.d, 1.2) * 3, z: e.d * 3 } }),
  fabrique(f) { f.boite(3.6, .6, 3.6, { couleur: '$1' }); for (const x of [-1.6, 1.6]) f.boite(.5, 5, .9, { x, y: .6, couleur: '$1' }); f.cylindre(.2, .2, 3.6, { y: 5.2, axe: 'x', cotes: 5, couleur: K.metal }); f.boite(.1, .1, 2, { y: 6.2, z: 1, couleur: '$3', trait: false }); } });

DEF('cloche-gare', { couleurs: [K.or, K.nuit, K.rouge], vit: false, duree: 2.5, son: 'ding',
  parties: { cloche: part((f) => { f.tour([[1.6, -2.5], [1.2, -2.1], [.9, -.8], [.35, 0]], { cotes: 11, couleur: '$1', brille: .9 }); f.sphere(.38, { y: -2.6, cotes: 6, etages: 4, couleur: '$2' }); f.boite(.14, 2.2, .14, { x: 0, y: -4.6, couleur: K.blanc, trait: false }); f.sphere(.35, { y: -4.7, cotes: 6, etages: 4, couleur: '$3' }); }, [{ x: 0, y: 9.4 }]) },
  anime: (e) => ({ cloche: { rz: e.d < 2.5 ? sin(e.d * 9) * .7 * (1 - e.d / 2.5) : 0 } }),
  fabrique(f) { f.cylindre(1.6, 1.3, .9, { cotes: 9, couleur: K.pierre }); f.boite(.7, 9.6, .7, { x: -2, y: .5, couleur: '$2' }); f.boite(2.8, .6, .6, { x: -.9, y: 9.4, couleur: '$2' }); f.barre([-1.8, 7.6, 0], [-.4, 9.5, 0], .2, { couleur: '$2', cotes: 4 }); f.boite(3, .6, 1.6, { x: -1, couleur: K.pierre }); } });

DEF('corne', { couleurs: [K.or, K.rouge, K.brun], montee: .2, tenue: 1, duree: 2, son: 'pouet',
  parties: { pavillon: part((f) => { f.tour([[.5, 0], [.7, 2.6], [1.3, 3.8], [2.4, 4.6]], { axe: 'x', cotes: 12, couleur: '$1', brille: .9, ouvert: true }); f.tour([[.45, 0], [2.2, 4.5]], { axe: 'x', cotes: 12, couleur: '$1*0.6', trait: false, ouvert: true }); }, [{ x: -.6, y: 3.6 }]), poire: part((f) => f.sphere(1.3, { ex: 1.15, cotes: 9, etages: 6, couleur: '$2' }), [{ x: -2.4, y: 3.6 }]) },
  anime: (e) => ({ pavillon: { ech: 1 + secousse(e.d, 20, 3) * .18 }, poire: { ech: [1 - e.a * .2, 1 - e.a * .4, 1 - e.a * .2] } }),
  fabrique(f) { f.boite(6, .6, 3.4, { couleur: '$3' }); f.boite(.8, 3, 1, { x: -.4, y: .6, couleur: '$3' }); } });

DEF('grue-outil', { couleurs: [K.jaune, K.nuit, K.rouge], vit: true, montee: 1, duree: 4, son: 'grue',
  parties: { fleche: part((f) => { f.boite(18, 1, 1.2, { x: 6.4, y: -.5, couleur: '$1' }); f.boite(3.6, 2.6, 2.8, { x: -3.6, y: -1.4, couleur: '$2' }); f.barre([0, 3.6, 0], [15, .4, 0], .14, { couleur: '$2', cotes: 4 }); f.barre([0, 3.6, 0], [-3.6, .4, 0], .14, { couleur: '$2', cotes: 4 }); f.boite(.7, 3.6, .7, { couleur: '$1' }); }, [{ y: 25 }]),
    cable: part((f) => { f.boite(.2, 8, .2, { y: -8, couleur: '$2', trait: false }); f.boite(1.4, 1, 1.4, { y: -9, couleur: '$3' }); f.tore(.8, .25, { y: -9.6, axe: 'z', arc: [-PI * .7, PI * .8], cotes: 8, tube: 4, couleur: K.metal }); }, [{ y: 24.5 }]),
    cabine: part((f) => { f.boite(4.4, 3.8, 3.8, { x: 1.2, couleur: '$3', biseau: .6 }); f.boite(2.2, 1.9, .2, { x: 2, y: 1.2, z: 1.95, couleur: K.vitre, lueur: .8 }); }, [{ y: 19.6 }]) },
  anime: (e, t) => { const a = e.d < 4 ? sin(PI * e.d / 4) * 2.4 : sin(t * .15) * .25, R = 14, bas = e.d < 4 ? sin(PI * min(1, e.d / 4)) * 9 : 0; return { fleche: { ry: a }, cabine: { ry: a }, cable: { x: cos(a) * R, z: -sin(a) * R, ech: [1, 1 + bas / 9, 1], rz: sin(t * 1.3) * .04 } }; },
  fabrique(f) { f.boite(12, 1.2, 10, { couleur: '$2' }); f.boite(7, 1.8, 6, { y: 1.2, couleur: '$3' }); for (const x of [-4.6, 4.6]) for (const z of [-3.6, 3.6]) f.cylindre(1, 1, 1.2, { x, y: .9, z, axe: 'z', cotes: 8, couleur: K.nuit });
    for (const x of [-1.4, 1.4]) for (const z of [-1.4, 1.4]) f.boite(.45, 22, .45, { x, y: 3, z, couleur: '$1' }); for (let i = 0; i < 5; i++) { const y = 3.6 + i * 4.2, s = i % 2 ? 1 : -1; f.barre([-1.4 * s, y, 1.4], [1.4 * s, y + 4, 1.4], .17, { couleur: '$1', cotes: 4 }); f.barre([1.4, y, -1.4 * s], [1.4, y + 4, 1.4 * s], .17, { couleur: '$1', cotes: 4 }); f.barre([-1.4, y, 1.4 * s], [-1.4, y + 4, -1.4 * s], .17, { couleur: '$1', cotes: 4, menu: true }); } f.boite(3.4, .7, 3.4, { y: 24.2, couleur: '$2' }); } });

DEF('grue-chargement', { couleurs: [K.teal, K.nuit, K.jaune], montee: 3, son: 'grue',
  parties: { portique: part((f) => { f.boite(14, 1.2, 1.4, { x: 4, y: -.6, couleur: '$1' }); f.boite(3, 2.4, 2.4, { x: -3.4, y: -1.2, couleur: '$2' }); f.boite(3.4, 3, 3, { y: .6, couleur: '$3' }); f.boite(1.6, 1.3, .15, { x: .5, y: 1.6, z: 1.55, couleur: K.vitre, lueur: .8 }); }, [{ y: 22 }]),
    charge: part((f) => { f.boite(.16, 8, .16, { y: -8, couleur: '$2', trait: false }); f.boite(3.4, 3, 3.4, { y: -11.2, couleur: K.kraft }); f.boite(3.5, .4, 3.5, { y: -9.8, couleur: K.rouge, trait: false }); }, [{ y: 21.6 }]) },
  anime: (e) => { const a = -PI / 2 + L(e.a * 1.6 - .3) * PI, R = 9, bas = (1 - sin(PI * min(1, e.a))) * 8; return { portique: { ry: a }, charge: { x: cos(a) * R, z: -sin(a) * R, y: -bas } }; },
  fabrique(f) { f.boite(13, 1, 13, { couleur: K.pierre }); for (const x of [-2.4, 2.4]) for (const z of [-2.4, 2.4]) f.barre([x * 1.7, 1, z * 1.7], [x * .5, 19, z * .5], .55, { couleur: '$1', cotes: 4 }); for (const y of [7, 13]) f.boite(8.6 - y * .35, .5, 8.6 - y * .35, { y, couleur: '$2' }); f.cylindre(2.4, 2.4, 2.4, { y: 19, cotes: 10, couleur: '$2' }); } });

DEF('tapis-roulant', { couleurs: [K.nuit, K.jaune, K.rouge], vit: true, montee: .6, tenue: 4, son: 'roulement',
  parties: { caisses: part((f) => { f.boite(2.6, 2.4, 2.6, { couleur: K.kraft }); f.boite(2.7, .4, 2.7, { y: 1, couleur: '$3', trait: false }); }, [0, 1, 2].map(() => ({ x: -10, y: 2.2, rz: .2 }))), rouleaux: part((f) => { f.cylindre(1, 1, 6.2, { axe: 'z', cotes: 8, couleur: K.metal }); f.boite(.35, 1.9, 6.3, { centre: true, couleur: '$2', trait: false }); }, [{ x: -11, y: 1.6 }, { x: 11, y: 6 }]) },
  anime: (e, t) => ({ caisses: [0, 1, 2].map((i) => { const k = (t * .16 * e.a + i / 3) % 1; return { x: k * 20, y: k * 4.3 }; }), rouleaux: [{ rz: -t * 2.6 * e.a }, { rz: -t * 2.6 * e.a }] }),
  fabrique(f) { f.boite(23, .7, 6, { y: 3.4, rz: .197, centre: true, couleur: '$1' }); for (const z of [-3.3, 3.3]) f.boite(23.6, 1.3, .5, { y: 3.5, z, rz: .197, centre: true, couleur: '$2' }); for (const [x, h] of [[-9, 1.2], [0, 3], [9, 4.8]]) for (const z of [-2.8, 2.8]) f.boite(.6, h, .6, { x, z, couleur: '$3' }); } });

DEF('feu-artifice', { couleurs: [K.rouge, K.jaune, K.bleu], duree: 3, son: 'pan',
  parties: { bouquet: part((f) => etoile(f, .9, '$2', { lueur: 1, trait: false }), Array.from({ length: 14 }, () => ({ y: 9 }))), tube: part((f) => { f.cylindre(1.5, 1.7, 7, { cotes: 10, couleur: '$1' }); for (const y of [2, 4.6]) f.cylindre(1.72, 1.72, .8, { y, cotes: 10, couleur: '$2' }); f.tore(1.55, .3, { y: 7, cotes: 10, tube: 4, couleur: '$3' }); f.cylindre(1.2, 1.2, .1, { y: 7.05, cotes: 10, couleur: K.nuit, trait: false }); }, [{ y: .8, rz: -.12 }]) },
  anime: (e) => ({ tube: { ech: [1 + secousse(e.d, 18, 4) * .2, 1 - abs(secousse(e.d, 18, 4)) * .15, 1 + secousse(e.d, 18, 4) * .2] }, bouquet: Array.from({ length: 14 }, (_, i) => { if (e.d >= 3) return { vu: false }; const monte = L(e.d / .9), k = max(0, (e.d - .9) / 2.1), a = i * 2.39, r = (i < 7 ? 9 : 5) * L(min(1, k * 2.2)); return { x: cos(a) * r + .8, z: sin(a) * r * .5, y: monte * 18 + sin(a) * r * .9 - k * k * 8, ech: (k > 0 ? 1.5 * (1 - k) : .5) * (i === 0 || k > 0 ? 1 : 0), rz: e.d * 3 + i }; }) }),
  fabrique(f) { f.boite(7, .8, 7, { couleur: K.brun }); for (const s of [-1, 1]) f.cylindre(.8, .8, 3, { x: s * 2.4, y: .8, z: 1.8, cotes: 8, couleur: s > 0 ? '$3' : '$2' }); f.sphere(.5, { x: 2.4, y: 4, z: 1.8, cotes: 6, etages: 4, couleur: '$1', menu: true }); } });

DEF('appareil-photo', { couleurs: [K.nuit, K.metal, K.rouge], duree: 1.5, son: 'clic',
  parties: { flash: part((f) => etoile(f, 2.4, '#fffbe0', { lueur: 1, trait: false }), [{ x: -2.4, y: 9, z: 1.2 }]), objectif: part((f) => { f.cylindre(1.9, 1.9, 1.6, { axe: 'z', cotes: 14, couleur: '$2' }); f.cylindre(1.4, 1.4, .3, { z: .85, axe: 'z', cotes: 14, couleur: K.ardoise }); f.sphere(.4, { x: -.5, y: .5, z: 1.05, cotes: 6, etages: 4, couleur: K.blanc, lueur: .8, trait: false }); }, [{ y: 5, z: 2.4 }]) },
  anime: (e) => ({ flash: { vu: e.d < 1.2, ech: D.bosse(e.d, 1.2), rz: e.d }, objectif: { z: D.bosse(e.d, 1) * .8 } }),
  fabrique(f) { for (const [x, z] of [[-2.6, -1], [2.6, -1], [0, 2]]) f.barre([x, 0, z], [0, 2.8, 0], .25, { couleur: K.brun, cotes: 4 }); f.boite(8.4, 4.8, 3, { y: 2.8, couleur: '$1', biseau: .5 }); f.boite(8.5, 1.1, 3.1, { y: 6, couleur: '$2' }); f.boite(2, 1.2, 1.4, { x: -2.4, y: 7.6, couleur: '$2' }); f.cylindre(.7, .7, .8, { x: 2.6, y: 7.6, cotes: 8, couleur: '$3' }); } });

DEF('gong', { couleurs: ['#d8a53a', K.brique, K.brun], duree: 4, son: 'bong',
  parties: { disque: part((f) => { f.cylindre(3.8, 3.8, .6, { y: -4.4, axe: 'z', cotes: 18, couleur: '$1', brille: .9 }); f.cylindre(1.3, 1.3, .9, { y: -4.4, axe: 'z', cotes: 12, couleur: '$1*1.2' }); f.tore(3.8, .25, { y: -4.4, axe: 'z', cotes: 18, tube: 4, couleur: '$1*0.8' }); }, [{ y: 10.4 }]), mailloche: part((f) => { f.boite(.4, 4, .4, { couleur: '$3' }); f.sphere(.9, { y: 4.2, cotes: 8, etages: 5, couleur: '$2' }); }, [{ x: 5.4, y: 2, z: 1.6 }]) },
  anime: (e) => ({ disque: { rx: e.d < 4 ? sin(e.d * 7) * .3 * exp(-e.d) : 0, rz: secousse(e.d, 23, 2) * .05 }, mailloche: { rz: e.d < .5 ? D.bosse(e.d, .5) * 1.1 : -.1 } }),
  fabrique(f) { for (const x of [-4.4, 4.4]) { f.boite(.8, 10.8, .8, { x, couleur: '$2' }); f.boite(1.4, .6, 3, { x, couleur: '$3' }); } f.boite(10.4, .8, 1, { y: 10.6, couleur: '$2' }); for (const x of [-4.4, 4.4]) f.sphere(.65, { x, y: 11.8, cotes: 7, etages: 4, couleur: '$1' }); for (const x of [-1.6, 1.6]) f.boite(.15, 2.6, .15, { x, y: 8.4, couleur: K.nuit, trait: false }); } });

/* ═════════ MUSIQUE ═════════ */
/* les cinq lames : la largeur dit la note, chacune sa couleur ; le boudin passe au milieu */
for (const [id, l, c] of [['xylo-do', 5, K.rouge], ['xylo-re', 4.6, '#f58a2b'], ['xylo-mi', 4.3, K.jaune], ['xylo-sol', 3.9, K.vert], ['xylo-la', 3.6, K.bleu]]) {
  DEF(id, { couleurs: [c, K.bois, K.blanc], duree: 1.6, son: 'ding',
    parties: { lame: part((f) => { f.boite(l * .86, .55, 8, { couleur: '$1', biseau: .2, brille: .6 }); for (const z of [-2.7, 2.7]) f.cylindre(.38, .38, .25, { y: .55, z, cotes: 7, couleur: K.metal, brille: .9 }); }, [{ y: .75 }]), note: notes([{ y: 3, z: 3 }]) },
    anime: (e) => ({ lame: { y: secousse(e.d, 34, 5) * .5, rz: secousse(e.d, 27, 4) * .12 }, note: envol(e, 1, 6) }),
    fabrique(f) { for (const z of [-2.7, 2.7]) f.boite(l, .75, 1, { z, couleur: '$2' }); } });
}
DEF('verre', { couleurs: ['#9fe0ee', K.eau, K.rose], duree: 1.6, son: 'tinte',
  parties: { eau: part((f) => f.cylindre(1.45, 1.6, 2.8, { cotes: 12, couleur: '$2', brille: 1, trait: false }), [{ y: .7 }]), note: notes([{ y: 7.5 }]) },
  anime: (e) => ({ eau: { ech: [1, 1 + secousse(e.d, 22, 3) * .12, 1] }, note: envol(e, 1, 4) }),
  fabrique(f) { f.cylindre(1.9, 1.9, .6, { cotes: 12, couleur: '$1' }); for (const [y, r] of [[3.6, 1.75], [6.8, 2]]) f.tore(r, .2, { y, cotes: 14, tube: 4, couleur: '$1' }); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 2; f.barre([sin(a) * 1.6, .6, cos(a) * 1.6], [sin(a) * 2, 6.8, cos(a) * 2], .11, { couleur: '$1', cotes: 4, trait: false }); } f.barre([.4, 1, 0], [1.6, 8.4, .6], .18, { couleur: '$3', cotes: 5 }); } });
DEF('clochettes', { couleurs: [K.teal, K.or, K.rouge], duree: 2, son: 'clochettes',
  parties: { c: part((f) => { f.boite(.08, .8, .08, { y: -.8, couleur: K.nuit, trait: false }); f.tour([[.9, -2.2], [.62, -1.9], [.5, -1.1], [.1, -.75]], { cotes: 8, couleur: '$2', brille: .9 }); }, [-3, -1, 1, 3].map((x) => ({ x, y: 11 }))) },
  anime: (e, t) => ({ c: [0, 1, 2, 3].map((i) => ({ rz: e.d < 2 ? sin((e.d - i * .08) * 13) * .7 * max(0, 1 - e.d / 2) : sin(t * 1.4 + i) * .03 })) }), vit: true,
  /* arche au-dessus de la voie : les montants encadrent le gabarit */
  fabrique(f) { for (const x of [-4.6, 4.6]) { f.boite(.7, 11, .7, { x, couleur: '$1' }); f.boite(1.6, .5, 2.4, { x, couleur: K.brun }); } f.boite(10.6, .8, 1, { y: 11, couleur: '$1' }); for (const x of [-4.6, 4.6]) f.sphere(.7, { x, y: 12.4, cotes: 7, etages: 4, couleur: '$3' }); } });
DEF('peigne', { couleurs: [K.rose, K.nuit, K.metal], duree: 1.6, son: 'glissando',
  parties: { dents: part((f) => f.boite(.42, 3, .8, { couleur: '$1' }), Array.from({ length: 13 }, (_, i) => ({ x: -6 + i, y: 1.6 }))), note: notes([{ y: 6 }, { y: 6 }, { y: 6 }]) },
  anime: (e) => ({ dents: Array.from({ length: 13 }, (_, i) => ({ rz: e.d - i * .05 > 0 ? secousse(e.d - i * .05, 30, 5) * .35 : 0, ech: [1, 1 - i * .035, 1] })), note: envol(e, 3, 4) }),
  fabrique(f) { f.boite(14, 1.6, 1.4, { couleur: '$1', biseau: .4 }); f.boite(14.2, .5, 3.4, { couleur: '$2' }); } });
DEF('boite-rythme', { couleurs: [K.rouge, K.metal, K.bois], duree: 3, son: 'poum-tchak',
  parties: { baguettes: part((f) => { f.boite(.35, .35, 5, { z: 2.5, couleur: '$3' }); f.sphere(.6, { z: 5, cotes: 7, etages: 4, couleur: '$3' }); }, [{ x: -5, y: 8, z: -5 }, { x: 5, y: 8, z: -5 }]), couvercle: part((f) => { f.cylindre(3.2, 3.2, .35, { cotes: 14, couleur: '$2', brille: .9 }); f.sphere(.55, { y: .6, cotes: 6, etages: 4, couleur: K.nuit }); }, [{ x: 0, y: 8, z: 2 }]) },
  anime: (e, t) => { const j = e.d < 3; return { baguettes: [0, 1].map((i) => ({ rx: j ? max(0, sin(e.d * 10 + i * PI)) * -.6 + .5 : -.25 })), couvercle: { y: j ? abs(sin(e.d * 10)) * .5 : 0, rz: j ? sin(e.d * 20) * .12 : 0 } }; },
  fabrique(f) { f.boite(20, .5, 12, { couleur: '$3' }); for (const [x, z, r, h, c] of [[-5, 0, 3.6, 4.6, '$1'], [5, 0, 3.2, 5.4, K.teal], [0, 2, 3, 7.4, K.ardoise]]) { f.cylindre(r, r, h, { x, y: .5, z, cotes: 14, couleur: c }); f.tore(r, .28, { x, y: .5 + h, z, cotes: 14, tube: 4, couleur: '$2' }); f.boite(3, .6, .9, { x: x + (x < 0 ? -r - 1.2 : r + 1.2) * (x ? 1 : 0), y: .5 + h - 1, z, couleur: '$2', menu: true }); } for (const x of [-5, 5]) f.cylindre(3.4, 3.4, .1, { x, y: x < 0 ? 5.15 : 5.95, cotes: 14, couleur: K.creme, trait: false }); } });
DEF('triangle', { couleurs: [K.metal, K.rouge, K.brun], duree: 2, son: 'ting',
  parties: { tri: part((f) => { f.tube([[-.2, -1, 0], [-1.7, -4, 0], [1.7, -4, 0], [.2, -1, 0]], .24, { couleur: '$1', brille: 1, cotes: 6 }); f.boite(.1, 1.1, .1, { y: -1.1, couleur: K.rouge, trait: false }); }, [{ y: 7.6 }]), note: notes([{ y: 8, z: 1 }]) },
  anime: (e) => ({ tri: { rz: secousse(e.d, 8, 1.5) * .4 }, note: envol(e, 1, 4) }),
  fabrique(f) { f.boite(2.8, .5, 2, { couleur: '$3' }); f.boite(.5, 7.4, .5, { x: -1.6, couleur: '$2' }); f.boite(2.2, .5, .5, { x: -.7, y: 7.4, couleur: '$2' }); } });
DEF('tuyau', { couleurs: [K.kraft, K.rouge, K.teal], duree: 3, son: 'orgue',
  parties: { fume: bouffees(5, 0, 0, 0), bouchons: part((f) => f.cylindre(1.6, 1.6, .7, { cotes: 10, couleur: '$2' }), [0, 1, 2, 3, 4].map((i) => ({ x: -8.4 + i * 4.2, y: 17.4 - i * 2.2 }))) },
  anime: (e) => ({ fume: [0, 1, 2, 3, 4].map((i) => { const k = (e.d - i * .25) / 1.4; return k > 0 && k < 1 ? { x: -8.4 + i * 4.2, y: 17.6 - i * 2.2 + k * 4, ech: sin(PI * k) * 1.3 } : { vu: false }; }), bouchons: [0, 1, 2, 3, 4].map((i) => ({ y: D.bosse(e.d - i * .25, .6) > 0 && e.d > i * .25 ? D.bosse(e.d - i * .25, .6) * 1.2 : 0 })) }),
  fabrique(f) { f.boite(22, 1.4, 5.4, { couleur: K.brun }); for (let i = 0; i < 5; i++) { const x = -8.4 + i * 4.2, h = 16 - i * 2.2; f.cylindre(1.4, 1.4, h, { x, y: 1.4, cotes: 10, couleur: '$1' }); f.cylindre(1.48, 1.48, 1.2, { x, y: h * .72, cotes: 10, couleur: i % 2 ? '$3' : '$2' }); f.boite(1.4, .7, .3, { x, y: 3, z: 1.35, couleur: K.nuit, trait: false }); } f.boite(21, .7, .5, { y: 5, z: 1.7, couleur: '$3' }); } });
DEF('boite-musique', { couleurs: [K.sapin, K.or, K.rose], montee: 1, tenue: 10, duree: 4, vit: true, son: 'melodie',
  parties: { couvercle: part((f) => { f.boite(12, 1.2, 9.4, { z: 4.7, couleur: '$1' }); f.boite(10.6, .2, 8, { z: 4.7, y: -.15, couleur: '$3', trait: false }); }, [{ y: 5, z: -4.7 }]), danseuse: part((f) => D.canard(f, { c: K.blanc, ech: .9 }), [{ y: 5 }]), manivelle: part((f) => { f.boite(.4, .4, 1.4, { z: .7, couleur: '$2' }); f.boite(.4, 1.8, .4, { z: 1.4, couleur: '$2' }); f.sphere(.5, { y: 1.9, z: 1.4, cotes: 6, etages: 4, couleur: '$3' }); }, [{ x: 3.6, y: 2.6, z: 4.6 }]), note: notes([{ y: 6 }, { y: 6 }, { y: 6 }]) },
  anime: (e, t) => ({ couvercle: { rx: -L(e.a) * 1.9 }, danseuse: { vu: e.a > .25, ry: t * 1.5 * e.a, y: -(1 - L(e.a)) * 3 }, manivelle: { rz: t * 3 * e.a }, note: e.a > .5 ? [0, 1, 2].map((i) => { const k = (t * .4 + i / 3) % 1; return { y: k * 5, x: (i - 1) * 3 + sin(k * 6) * .8, ech: sin(PI * k) }; }) : [0, 1, 2].map(() => ({ vu: false })) }),
  fabrique(f) { for (const x of [-5.2, 5.2]) for (const z of [-3.8, 3.8]) f.sphere(.7, { x, y: .5, z, cotes: 6, etages: 4, couleur: '$2' }); f.boite(12, 4.4, 9.4, { y: .6, couleur: '$1' }); for (const y of [1.2, 4]) f.boite(12.15, .4, 9.55, { y, couleur: '$2', trait: false }); f.cylindre(2.6, 2.6, .15, { y: 5, cotes: 14, couleur: K.ciel, brille: 1, trait: false }); f.boite(1.6, 1.8, .2, { y: 1.9, z: 4.75, couleur: '$2' }); } });
DEF('chef', { ancrages: { habitants: [{ x: 0, y: 1.4, z: 0, h: 5, qui: 'magicien' }] }, peuple: (e, t) => [{ rz: sin(t * 3) * (e.d < 4 || e.a > .5 ? .18 : .03) }], couleurs: [K.nuit, K.rouge, K.blanc], vit: true, montee: .3, duree: 4, son: 'mesure',
  
  fabrique(f) { f.cylindre(2, 2, 1.4, { cotes: 12, couleur: '$2' }); f.boite(1.4, 2.4, .2, { x: 2.6, y: 1.6, z: .6, rx: -.3, couleur: '$3' }); f.boite(.2, 1.8, .2, { x: 2.6, couleur: '$1' }); } });
DEF('phono', { couleurs: [K.or, K.brun, K.rouge], vit: true, montee: .5, tenue: 6, son: 'ritournelle',
  parties: { disque: part((f) => { f.cylindre(3.4, 3.4, .35, { cotes: 18, couleur: K.nuit }); f.cylindre(1.2, 1.2, .1, { y: .35, cotes: 12, couleur: '$3', trait: false }); f.boite(.5, .08, 1.6, { z: 2.2, y: .36, couleur: K.ardoise, trait: false }); }, [{ x: -1, y: 4.6, z: .6 }]), pavillon: part((f) => { f.tube([[0, 0, 0], [0, 2.6, -.4], [.8, 4, 0]], .6, { couleur: '$1', cotes: 8 }); f.tour([[.6, 0], [1.2, 2], [2.4, 3.4], [4.4, 4.4]], { x: .8, y: 4, rz: -.75, rx: .35, cotes: 14, couleur: '$1', brille: .8, ouvert: true }); f.tour([[.55, 0], [4.2, 4.35]], { x: .8, y: 4, rz: -.75, rx: .35, cotes: 14, couleur: '$1*0.6', trait: false, ouvert: true }); }, [{ x: 2.6, y: 4, z: -2.4 }]), note: notes([{ x: 4, y: 9 }, { x: 4, y: 9 }]) },
  anime: (e, t) => ({ disque: { ry: -t * 3 * e.a }, pavillon: { ech: 1 + sin(t * 8) * .02 * e.a }, note: [0, 1].map((i) => { const k = (t * .5 + i * .5) % 1; return { vu: e.a > .5, x: k * 3, y: k * 5, ech: sin(PI * k) }; }) }),
  fabrique(f) { f.boite(10, 4, 8, { y: .5, couleur: '$2', biseau: .4 }); for (const x of [-4.2, 4.2]) f.boite(1.2, .5, 7, { x, couleur: K.nuit }); f.boite(10.2, .5, 8.2, { y: 3.8, couleur: '$1' }); f.barre([3.6, 5, 3], [.6, 5.6, 1.4], .18, { couleur: K.metal, cotes: 4 }); f.boite(.5, .5, 1.6, { x: 5.2, y: 2.4, couleur: '$1' }); } });
DEF('guirlande', { couleurs: [K.rouge, K.jaune, K.bleu], vit: true, duree: 3, son: 'gamme',
  parties: (() => { const amp = (c) => part((f) => f.sphere(.6, { ey: 1.35, cotes: 7, etages: 5, couleur: c, lueur: 1 }), [0, 1, 2].map(() => ({}))); const r = { a: amp('$1'), b: amp('$2'), c: amp('$3') }; ['a', 'b', 'c'].forEach((n, k) => r[n].poses = [0, 1, 2].map((i) => { const x = -17.6 + (i * 3 + k) * 4.4; return { x, y: 2.3 - 1.1 * (1 - ((x % 13.2) / 13.2) ** 2) }; })); return r; })(),
  anime: (e, t) => { const r = {}; ['a', 'b', 'c'].forEach((n, k) => r[n] = [0, 1, 2].map((i) => ({ ech: e.d < 3 ? 1 + max(0, sin(e.d * 5 - (i * 3 + k) * .7)) * .45 : 1 + sin(t * .8 + k) * .04 }))); return r; },
  fabrique(f) { for (const x of [-20, -6.8, 6.8, 20]) { f.boite(.4, 3, .4, { x, couleur: K.brun }); f.boite(1.4, .3, 1.4, { x, couleur: K.brun }); } for (const x of [-13.4, 0, 13.4]) f.tube([[x - 6.6, 2.95, 0], [x - 3, 2.1, 0], [x, 1.85, 0], [x + 3, 2.1, 0], [x + 6.6, 2.95, 0]], .1, { couleur: K.sapin, cotes: 4, trait: false }); } });
DEF('fanfare', { couleurs: [K.rouge, K.or, K.blanc], vit: true, montee: .5, duree: 5, son: 'fanfare',
  ancrages: { habitants: [{ x: -4.6, y: .6, z: 0, h: 4.4, qui: 'contrebassiste' }, { x: 0, y: .6, z: 0, h: 4.4, qui: 'cuisinier' }, { x: 4.6, y: .6, z: 0, h: 4.4, qui: 'ramoneur' }] },
  peuple: (e, t) => [0, 1, 2].map((i) => { const j = e.d < 5 || e.a > .5; return { y: j ? abs(sin(t * 6 + i * 1.6)) * .7 : abs(sin(t + i)) * .05, rz: j ? sin(t * 6 + i * 1.6) * .1 : 0 }; }),
  parties: { caisse: part((f) => { f.cylindre(1.3, 1.3, 1, { axe: 'z', cotes: 12, couleur: '$3' }); f.tore(1.3, .18, { z: .55, axe: 'z', cotes: 12, tube: 4, couleur: '$2' }); }, [{ x: 2.3, y: 1.9, z: 1.6 }]), cymbales: part((f) => { for (const s of [-1, 1]) f.cylindre(.8, .8, .15, { x: s * .3, axe: 'x', cotes: 10, couleur: '$2', brille: .9 }); }, [{ x: -2.3, y: 2, z: 1.4 }]), note: notes([{ y: 6 }, { y: 6 }, { y: 6 }]) },
  anime: (e, t) => { const j = e.d < 5 || e.a > .5; return { caisse: { ech: j ? 1 + abs(sin(t * 6)) * .12 : 1 }, cymbales: { ech: [j ? 1 + abs(sin(t * 6)) * 1.5 : 1, 1, 1] }, note: [0, 1, 2].map((i) => { const k = (t * .6 + i / 3) % 1; return { vu: j, x: (i - 1) * 4, y: k * 5, ech: sin(PI * k) }; }) }; },
  fabrique(f) { f.boite(14, .6, 6, { couleur: K.bois }); f.tour([[.2, 0], [.35, 1.2], [1.2, 2.4]], { x: 6, y: .6, z: 1.8, cotes: 9, couleur: '$2', brille: .9 }); } });
/* ═════════ BLAGUES ═════════ */
DEF('banane', { couleurs: [K.jaune, '#8a6a2a', K.creme], duree: 2, son: 'zouiii',
  parties: { peau: part((f) => { f.sphere(1.1, { y: .6, ey: 1, cotes: 7, etages: 4, couleur: '$1' }); for (let i = 0; i < 3; i++) { const a = i * 2.1 + .3; f.tube([[0, 1.1, 0], [sin(a) * 1.3, .8, cos(a) * 1.3], [sin(a) * 2.4, .2, cos(a) * 2.4]], .7, { r2: .1, couleur: '$1', cotes: 5 }); } f.boite(.45, 1, .45, { y: 1.5, rz: .3, couleur: '$2' }); }, [{}]) },
  anime: (e) => ({ peau: { ry: e.d < 2 ? (1 - (1 - e.d / 2) ** 2) * PI * 6 : 0, y: D.bosse(e.d, .7) * 3 } }),
  fabrique(f) { f.cylindre(1.6, 1.6, .06, { cotes: 8, couleur: '$3', trait: false }); } });

DEF('matelas', { couleurs: [K.ciel, K.blanc, K.rose], duree: 2, son: 'boing',
  parties: { coussin: part((f) => { f.boite(20, 4, 16, { couleur: '$2', biseau: 1.4 }); for (let i = 0; i < 5; i++) f.boite(1.7, 4.06, 16.1, { x: -8 + i * 4, y: -.03, couleur: '$1', trait: false }); for (const x of [-6, 0, 6]) for (const z of [-4, 4]) f.sphere(.55, { x, y: 4, z, ey: .35, cotes: 6, etages: 4, couleur: '$3', trait: false }); }, [{ y: 1 }]) },
  anime: (e) => { const k = e.d < 2 ? sin(e.d * 11) * exp(-e.d * 2.4) : 0; return { coussin: { ech: [1 + k * .12, 1 - k * .5, 1 + k * .12] } }; },
  fabrique(f) { f.boite(20.4, 1, 16.4, { couleur: K.bois }); } });

DEF('mur-carton', { couleurs: [K.kraft, '#b98a50', K.rouge], montee: .7, son: 'paf',
  parties: (() => { const carton = (i) => (f) => { f.boite(5.8, 5.8, 6, { centre: true, couleur: i % 2 ? '$1' : '$2' }); f.boite(1.4, 5.9, 6.05, { centre: true, couleur: K.creme, trait: false }); if (i === 4) etoile(f, 2, '$3', { z: 3.1 }); }; const r = {}; for (let i = 0; i < 9; i++) r['c' + i] = part(carton(i), [{ x: (i % 5) * 6 - 12 + (i > 4 ? 3 : 0), y: i > 4 ? 8.8 : 2.9 }]); r.c9 = part(carton(9), [{ y: 14.7 }]); return r; })(),
  anime: (e) => { const r = {}, k = L(e.a); for (let i = 0; i < 10; i++) { const x = i === 9 ? 0 : (i % 5) * 6 - 12 + (i > 4 ? 3 : 0), h = i === 9 ? 14.7 : i > 4 ? 8.8 : 2.9; r['c' + i] = { x: k * x * .55, z: -k * (5 + (i * 7) % 9), y: -k * (h - 2.9) + sin(PI * k) * (4 + (i % 3) * 3), rx: -k * PI * (1 + (i % 2)) / 2 * (i % 3 ? 1 : 2), rz: k * ((i % 3) - 1) * PI / 2 }; } return r; },
  fabrique(f) { f.boite(30, .12, 6.4, { couleur: K.gris, trait: false }); } });

DEF('gelee', { couleurs: ['#ff6f8d', K.blanc, K.rouge], vit: true, duree: 3, son: 'blop',
  parties: { bloc: part((f) => { f.tour([[5.8, 0], [6, 1], [5, 6.4], [3.6, 8.8], [0, 9.4]], { cotes: 14, couleur: '$1', brille: 1 }); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; f.sphere(1.5, { x: sin(a) * 4.6, y: 4, z: cos(a) * 4.6, ry: a, ez: .5, ey: 1.8, cotes: 7, etages: 4, couleur: '$1*1.18', trait: false, menu: true }); } f.sphere(1.4, { y: 10, cotes: 9, etages: 6, couleur: '$3', brille: 1 }); f.boite(.25, 1.4, .25, { x: .4, y: 10.8, rz: -.4, couleur: K.sapin }); D.yeux(f, 0, 6, 5.1, 1.2, .35); }, [{ y: .6 }]) },
  anime: (e, t) => { const k = sin(t * 2.3) * .025 + (e.d < 3 ? sin(e.d * 12) * .22 * exp(-e.d * 1.4) : 0); return { bloc: { ech: [1 + k, 1 - k, 1 + k], rz: k * .35 } }; },
  fabrique(f) { f.cylindre(6.6, 7, .6, { cotes: 16, couleur: '$2', brille: .7 }); } });

DEF('piano-jouet', { couleurs: [K.rouge, K.blanc, K.nuit], vit: true, montee: .9, duree: 2.5, son: 'blong',
  parties: { piano: part((f) => { f.boite(9, 5, 4.4, { y: 2, couleur: '$1', biseau: .3 }); f.boite(9, 1, 2.6, { y: 2.6, z: 3.2, couleur: '$1' }); f.boite(8.2, .4, 2, { y: 3.6, z: 3.4, couleur: '$2' }); for (let i = 0; i < 6; i++) f.boite(.6, .25, 1.2, { x: -3 + i * 1.2, y: 4, z: 3, couleur: '$3', trait: false }); for (const x of [-3.9, 3.9]) for (const z of [-1.6, 3.8]) f.boite(.8, 2.6, .8, { x, couleur: '$3' }); f.boite(9.4, .5, 4.8, { y: 7, couleur: '$3' }); }, [{ y: 12 }]), ficelle: part((f) => f.boite(.18, 14, .18, { couleur: K.creme, trait: false }), [{ y: 19 }]) },
  anime: (e, t) => { const k = e.a * e.a; return { piano: { y: -k * 12 + (e.a >= 1 ? abs(secousse(e.d - .9, 12, 4)) * 2 : 0), x: k * 3, rz: k * -.12 + (e.a < .02 ? sin(t * 1.1) * .06 : 0) }, ficelle: { ech: [1, 1 - k * .5, 1], y: k * 7 } }; },
  fabrique(f) { f.cylindre(5, 5, .08, { x: 0, cotes: 12, couleur: '#8d8296', trait: false }); } });

DEF('panneau-faux', { dims: [5, 1, 10], couleurs: [K.blanc, K.sapin, K.brun], vit: true, duree: 2,
  parties: { panneau: part((f) => { f.boite(6, 3.8, .5, { y: -1.9, couleur: '$2' }); f.boite(5.4, 3.2, .1, { y: -1.6, z: .28, couleur: '$1' }); f.prisme([[-.55, -1.3], [.55, -1.3], [.55, .2], [1.3, .2], [0, 1.4], [-1.3, .2], [-.55, .2]], .15, { z: .42, couleur: '$2' }); }, [{ y: 8 }]) },
  anime: (e, t) => ({ panneau: { rz: e.d < 2 ? -L(e.d / .5) * PI / 2 * (1 - L((e.d - 1.3) / .7)) : sin(t * .7) * .03 } }),
  fabrique(f) { f.boite(.6, 8, .6, { z: -.45, couleur: '$3' }); f.boite(2, .5, 1.6, { z: -.4, couleur: '$3' }); } });

DEF('fausse-voie', { couleurs: [K.pierre, K.nuit, K.ciel],
  parties: { etoiles: part((f) => etoile(f, 1, K.jaune, { lueur: .8 }), [0, 1, 2].map(() => ({ y: 16, z: 1.6 }))) },
  duree: 2.5, anime: (e) => ({ etoiles: [0, 1, 2].map((i) => ({ vu: e.d < 2.5, x: cos(e.d * 4 + i * 2.1) * 5, y: sin(e.d * 4 + i * 2.1) * 1.4, rz: e.d * 3 })) }),
  fabrique(f) { f.boite(20, 14, 1.6, { z: -.2, couleur: '$1' }); for (let j = 0; j < 4; j++) f.boite(20.05, .15, .1, { y: 3 + j * 3, z: .62, couleur: '$1*0.8', trait: false, menu: true });
    f.prisme([[-5, 0], [5, 0], [1.4, 9], [-1.4, 9]], .15, { z: .7, couleur: '$3' }); f.prisme([[-1.4, 9], [1.4, 9], [3, 12], [-3, 12]], .15, { z: .7, couleur: K.blanc }); for (const s of [-1, 1]) f.prisme([[s * 2.8, 0], [s * 3.5, 0], [s * 1, 8.8], [s * .7, 8.8]], .15, { z: .82, couleur: '$2', trait: false }); for (let i = 0; i < 5; i++) f.boite(5.8 - i * .9, .5 - i * .06, .1, { y: .6 + i * 1.8, z: .8, couleur: K.brun, trait: false }); } });

DEF('plume', { couleurs: [K.blanc, K.rose, K.brun], vit: true, duree: 2.5, son: 'atchoum',
  parties: { plume: part((f) => { f.tube([[0, 0, 0], [0, 3, 0], [.8, 6.4, 0]], .18, { r2: .05, cotes: 4, couleur: '$3' }); f.prisme([[0, .8], [1.5, 2.6], [1.1, 2.9], [1.9, 4.2], [1.5, 4.5], [2, 5.8], [.8, 6.8], [-.6, 5.6], [-.3, 5.3], [-1.3, 4], [-.8, 3.6], [-1.3, 2.4]], .2, { couleur: '$1', souple: .15 }); f.prisme([[.6, 5.4], [1.6, 5.9], [.8, 6.8]], .24, { couleur: '$2', trait: false }); }, [{ y: 1.4, rz: -.2 }]) },
  anime: (e, t) => ({ plume: { rz: sin(t * 1.3) * .1 + (e.d < 2.5 ? sin(e.d * 17) * .55 * (1 - e.d / 2.5) : 0) } }),
  fabrique(f) { f.cylindre(1.5, 1.2, 1.5, { cotes: 10, couleur: '$2' }); } });

DEF('mouette-pain', { dims: [5, 4, 2], couleurs: ['#e9b566', K.vert, K.rouge], vit: true, duree: 4, montee: 1.2, tenue: 4, son: 'mouette',
  parties: { mouette: part((f) => { f.sphere(.9, { ex: 1.4, cotes: 7, etages: 4, couleur: K.blanc }); f.sphere(.55, { x: 1, y: .8, cotes: 6, etages: 4, couleur: K.blanc }); f.cylindre(.22, 0, .8, { x: 1.85, y: .75, axe: 'x', cotes: 5, couleur: K.jaune }); for (const s of [-1, 1]) f.prisme([[-.7, 0], [.7, 0], [-.6, s * 2.4]], .14, { axe: 'y', y: .2, couleur: K.gris }); }, [{ y: 3, x: -1 }]) },
  anime: (e, t) => ({ mouette: e.a > 0 ? { y: (1 - L(e.a)) * 14 + abs(sin(t * 7)) * .3 * (1 - L(e.a)), x: -(1 - L(e.a)) * 8, rz: sin(t * 6) * .2 } : { vu: false } }),
  fabrique(f) { for (const [y, c, s] of [[0, '$1', 1], [.6, '$2', 1.08], [.9, '$3', .94], [1.2, '$1', 1]]) f.prisme([[-2.4 * s, -1.8 * s], [2.4 * s, -1.8 * s], [2.4 * s, 1.8 * s]], y === 0 || y === 1.2 ? .6 : .3, { axe: 'y', y, couleur: c }); } });

DEF('poivrier', { couleurs: [K.brun, K.metal, K.nuit], duree: 2.5, son: 'atchoum',
  parties: { nuage: part((f) => f.sphere(.5, { cotes: 5, etages: 3, couleur: '#7c6a62', trait: false }), Array.from({ length: 12 }, () => ({ y: 9.4 }))), tete: part((f) => { f.sphere(2.2, { y: 1.2, ey: .85, cotes: 12, etages: 7, couleur: '$1' }); f.sphere(.6, { y: 3.4, cotes: 7, etages: 4, couleur: '$2', brille: .9 }); }, [{ y: 6 }]) },
  anime: (e, t) => ({ tete: { ry: e.d < 1 ? e.d * PI * 2 : 0, rz: secousse(e.d, 15, 3) * .3 }, nuage: jaillit(e, t, 12, 4, 9, 2.5) }),
  fabrique(f) { f.tour([[2.6, 0], [2.6, .8], [1.6, 2.6], [1.5, 4], [2.2, 5.8], [2.2, 6]], { cotes: 14, couleur: '$1' }); f.tore(1.65, .3, { y: 3, cotes: 14, tube: 4, couleur: '$2' }); } });

DEF('bulles', { couleurs: [K.teal, K.rose, K.jaune], vit: true, montee: .5, tenue: 4, son: 'bloup',
  parties: { bulle: part((f) => { f.tore(1, .09, { axe: 'z', cotes: 9, tube: 3, couleur: K.ciel, trait: false }); f.sphere(.22, { x: -.4, y: .4, cotes: 5, etages: 3, couleur: K.blanc, lueur: .8, trait: false }); }, Array.from({ length: 7 }, () => ({ y: 8, z: 3 }))), roue: part((f) => { f.tore(1.8, .2, { axe: 'z', cotes: 12, tube: 4, couleur: '$3' }); for (let i = 0; i < 4; i++) f.tore(.45, .12, { x: cos(i * PI / 2) * 1.8, y: sin(i * PI / 2) * 1.8, axe: 'z', cotes: 8, tube: 3, couleur: '$2' }); f.boite(3.4, .25, .2, { centre: true, couleur: '$3' }); f.boite(.25, 3.4, .2, { centre: true, couleur: '$3' }); }, [{ y: 8, z: 2.4 }]) },
  anime: (e, t) => ({ roue: { rz: t * 3 * e.a }, bulle: Array.from({ length: 7 }, (_, i) => { const k = (t * .28 + i / 7) % 1; return { vu: e.a > .1, z: k * 8, y: sin(k * PI) * 3 + k * 2 + sin(t + i * 2) * .8, x: sin(i * 2.4) * k * 6, ech: (.4 + (i % 3) * .3) * min(1, k * 4) * e.a }; }) }),
  fabrique(f) { f.boite(8, 5, 4.4, { y: .5, couleur: '$1', biseau: .8 }); for (const x of [-3, 3]) f.boite(1.4, .5, 5, { x, couleur: K.nuit }); f.cylindre(.5, .5, 2.6, { y: 5.4, z: 1, cotes: 7, couleur: '$2' }); f.sphere(.5, { x: -2.4, y: 5.6, cotes: 6, etages: 4, couleur: '$3' }); D.yeux(f, 0, 3.4, 2.25, 1.4, .4); } });

DEF('piege-souris', { couleurs: ['#e2b472', K.metal, K.jaune], duree: 2, montee: .12, tenue: 1.5, son: 'clac',
  parties: { arceau: part((f) => f.tube([[0, 0, -1.8], [-3, 0, -1.8], [-3, 0, 1.8], [0, 0, 1.8]], .2, { couleur: '$2', cotes: 5, brille: .8 }), [{ y: 1.3 }]), fromage: part((f) => { f.prisme([[-1.1, 0], [1.1, 0], [1.1, 1.4]], 1.6, { couleur: '$3' }); for (const [x, y] of [[.4, .4], [.8, .9]]) f.cylindre(.2, .2, .1, { x, y, z: .83, axe: 'z', cotes: 6, couleur: '$3*0.7', trait: false }); }, [{ x: 2, y: 1 }]) },
  anime: (e) => ({ arceau: { rz: -PI + .12 + L(e.a) * (PI - .12) - .12 * L(e.a) }, fromage: { y: D.bosse(e.d, 1.4) * 9, x: D.bosse(e.d, 1.4) * 1.5, rz: e.d < 1.4 ? e.d / 1.4 * PI * 4 : 0 } }),
  fabrique(f) { f.boite(8, 1, 5, { couleur: '$1', biseau: .2 }); f.cylindre(.35, .35, 4, { y: 1.3, axe: 'z', cotes: 7, couleur: '$2' }); } });

DEF('confettis', { couleurs: [K.rose, K.jaune, K.teal], duree: 2.2, son: 'pouf',
  parties: { tube: part((f) => { f.cylindre(1.3, 1.9, 6, { axe: 'x', x: 2, cotes: 12, couleur: '$1' }); for (const x of [.6, 3.2]) f.tore(1.6 + x * .08, .24, { x, axe: 'x', cotes: 12, tube: 4, couleur: '$2' }); f.cylindre(1.6, 1.6, .15, { x: 5.05, axe: 'x', cotes: 12, couleur: K.nuit, trait: false }); }, [{ x: -2, y: 2.4, rz: .6 }]), a: part((f) => f.face([[-.45, -.3, 0], [.45, -.3, 0], [.45, .3, 0], [-.45, .3, 0]], { couleur: '$2', lueur: .7, trait: false }), Array.from({ length: 8 }, () => ({ x: 2, y: 5 }))), b: part((f) => f.face([[-.4, -.3, 0], [.4, -.3, 0], [0, .5, 0]], { couleur: '$3', lueur: .7, trait: false }), Array.from({ length: 8 }, () => ({ x: 2, y: 5 }))), c: eclats(8, 2, 5, 0) },
  anime: (e, t) => { const q = jaillit(e, t, 24, 9, 12, 2.2); return { tube: { x: -D.bosse(e.d, .4) * 1.2 }, a: q.slice(0, 8), b: q.slice(8, 16), c: q.slice(16) }; },
  fabrique(f) { for (const z of [-2, 2]) { f.cylindre(1.5, 1.5, .7, { x: -1.4, y: 1.5, z, axe: 'z', cotes: 12, couleur: '$3' }); f.cylindre(.5, .5, .9, { x: -1.4, y: 1.5, z, axe: 'z', cotes: 6, couleur: '$2' }); } f.boite(5, .8, 3.2, { x: -.6, y: 1.2, couleur: K.bois }); f.boite(.8, 1.2, 2, { x: 1.6, couleur: K.bois }); } });

DEF('fantome', { couleurs: [K.blanc, K.nuit, K.rose], vit: true, montee: .6, tenue: 2, son: 'hou',
  parties: { drap: part((f) => { f.tour([[4, -7], [3, -5], [2.7, -2], [2.6, 1], [1.8, 3], [0, 3.6]], { cotes: 14, couleur: '$1', ouvert: true, souple: .12 }); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; f.sphere(1.3, { x: sin(a) * 3.4, y: -6.8, z: cos(a) * 3.4, ey: .7, cotes: 6, etages: 4, couleur: '$1', souple: .2 }); } for (const s of [-1, 1]) f.sphere(.55, { x: s * .95, y: .8, z: 2.45, ey: 1.5, ez: .4, cotes: 7, etages: 4, couleur: '$2', trait: false }); f.sphere(.7, { y: -.9, z: 2.55, ey: 1.2, ez: .35, cotes: 7, etages: 4, couleur: '$2', trait: false }); for (const s of [-1, 1]) f.barre([s * 2.4, -.6, .4], [s * 4.6, .8, 1], .8, { couleur: '$1', cotes: 6, r2: .3 }); }, [{ y: 8 }]) },
  anime: (e, t) => ({ drap: { y: -(1 - L(e.a)) * 1.6 + sin(t * 1.7) * .35, ech: .35 + L(e.a) * .65, rz: sin(t * 3) * .1 * e.a } }),
  fabrique(f) { f.boite(6, 1.6, 6, { couleur: K.kraft }); } });

DEF('tampon-geant', { couleurs: [K.rose, K.nuit, K.metal], duree: 2, son: 'schploing',
  parties: { gomme: part((f) => { f.sphere(3.4, { x: -2.4, ex: .9, cotes: 12, etages: 8, couleur: '$1', brille: .8 }); f.sphere(1.3, { x: -4.6, y: 1.4, z: 1.6, cotes: 7, etages: 4, couleur: '$1*1.15', trait: false }); D.yeux(f, -2.6, .9, 3.35, .9, .35); }, [{ x: 1.4, y: 3.6 }]) },
  anime: (e) => { const k = e.d < 2 ? sin(e.d * 7) * exp(-e.d * 1.6) : 0; return { gomme: { ech: [1 - k * .55, 1 + k * .25, 1 + k * .25] } }; },
  fabrique(f) { f.boite(2.4, 7, 8, { x: 3.6, couleur: '$2', biseau: .4 }); f.boite(6, .8, 7, { x: 2, couleur: '$3' }); for (const z of [-2.6, 2.6]) f.barre([4, 5, z], [6, 0, z], .5, { couleur: '$3', cotes: 5 }); } });

/* ═════════ PIÈCES DE VOIE DU SECOND RAYON ═════════ */
DEF('demi-tour', { couleurs: [K.teal, K.bois, K.nuit], montee: 2.5, son: 'engrenage',
  parties: { plateau: part((f) => { f.cylindre(9.4, 9.4, .5, { y: -.7, cotes: 18, couleur: '$2' }); for (const z of [-3, 3]) f.boite(18, .6, .4, { y: -.2, z, couleur: '$1' }); for (const x of [-8.4, 8.4]) f.sphere(.5, { x, y: .8, z: 3, cotes: 6, etages: 4, couleur: K.vitre, lueur: .9 }); }) },
  anime: (e) => ({ plateau: { ry: L(e.a) * PI } }),
  fabrique(f) { f.tore(9.9, .6, { y: -.3, cotes: 22, tube: 4, couleur: K.pierre }); f.cylindre(2, 2, 1, { y: -1.7, cotes: 8, couleur: '$3' }); f.boite(3, 3.4, 3, { x: 0, z: -11.4, couleur: '$1' }); f.toit(3.4, 1.4, 3.4, { y: 3.4, z: -11.4, couleur: K.brique, pignon: '$1' }); fen(f, 0, 1.2, -9.85, 1.4, 1.4, {}); } });
DEF('rebroussement', { couleurs: [K.bleu, K.blanc, K.nuit],
  parties: { fleche: part((f) => { f.tore(1.6, .4, { axe: 'z', arc: [PI / 2, PI * 1.5], cotes: 10, tube: 5, couleur: '$1' }); f.prisme([[-2.5, 0], [-.7, 0], [-1.6, -1.6]], .7, { couleur: '$1' }); f.boite(.8, 1.4, .7, { x: 1.6, y: -1.4, couleur: '$1' }); }, [{ x: 12, y: 8, z: -4 }]) }, montee: .6, anime: (e) => ({ fleche: { ry: e.a * PI } }),
  fabrique(f) { f.boite(.6, 6, .6, { x: 12, z: -4, couleur: '$3' }); f.boite(2, .5, 2, { x: 12, z: -4, couleur: '$3' }); for (const x of [-14, 14]) for (const z of [-2.6, 2.6]) { f.boite(.6, 2.2, .6, { x, z, couleur: '$2' }); f.boite(.7, .6, .7, { x, y: 1.4, z, couleur: '$1' }); } } });
DEF('triage', { couleurs: [K.rouge, K.bleu, K.jaune], montee: .4, tenue: 1, son: 'clac',
  parties: { aiguilles: part((f) => { f.cylindre(.2, .2, 3, { cotes: 5, couleur: K.nuit }); f.sphere(.55, { y: 3.2, cotes: 7, etages: 4, couleur: K.blanc }); }, [-16, -4, 8].map((x) => ({ x, y: .8, z: -13 }))) },
  anime: (e) => ({ aiguilles: [0, 1, 2].map((i) => ({ rz: (e.n || 0) % 3 === i ? -.6 * e.a + .5 : .5 })) }),
  fabrique(f) { for (const x of [-16, -4, 8]) f.boite(2.4, .8, 2, { x, z: -13, couleur: K.brun }); ['$1', '$2', '$3'].forEach((c, i) => { const z = -9 + i * 9; f.boite(.4, 4, .4, { x: 26, z, couleur: K.nuit }); f.prisme([[0, -1.2], [3, 0], [0, 1.2]], .2, { x: 26.2, y: 4.6, z, couleur: c }); f.boite(3, .25, 5, { x: 26, z, couleur: c }); }); f.boite(5, 6, 4.4, { x: -26, z: -11, couleur: K.creme }); f.toit(5.4, 2.2, 4.8, { x: -26, y: 6, z: -11, couleur: '$1', pignon: K.creme }); fen(f, -26, 2.4, -8.75, 2.4, 2.2, {}); } });
DEF('bosse', { couleurs: [K.vert, K.jaune, K.brun],
  fabrique(f) { f.prisme([[-15, -.2], [-2, 6], [2, 6], [15, -.2]], 6.4, { y: -.6, couleur: '$1' }); for (let i = 0; i < 9; i++) { const x = -12 + i * 3, y = x < -2 ? (x + 15) * 6.2 / 13 : x > 2 ? (15 - x) * 6.2 / 13 : 6; f.boite(1.4, .35, 7.4, { x, y: y - 1, rz: x < -2 ? .44 : x > 2 ? -.44 : 0, couleur: '$3' }); } f.boite(.5, 4, .5, { y: 5.4, z: -4, couleur: '$3' }); f.boite(3, 2, .4, { y: 8.8, z: -4, couleur: '$2' }); f.sphere(.6, { y: 11.2, z: -4, cotes: 7, etages: 4, couleur: K.rouge, lueur: .8 }); } });
DEF('vrille', { couleurs: [K.rose, K.jaune, K.teal],
  /* arceaux autour du tonneau : le rail lui-même est tracé par le moteur */
  fabrique(f) { for (let i = 0; i < 5; i++) { const x = -18 + i * 9; f.tore(7.6, .5, { x, y: 7.6, axe: 'x', cotes: 20, tube: 4, couleur: i % 2 ? '$2' : '$1' }); for (const z of [-5.4, 5.4]) f.barre([x, 0, z * 1.2], [x, 2.3, z], .45, { couleur: '$3', cotes: 4 }); } for (const z of [-5.4, 5.4]) f.boite(37, .5, .5, { y: 2, z, couleur: '$3' }); } });
DEF('plafond', { couleurs: [K.brun, K.metal, K.rouge],
  /* étriers pendus SOUS la poutre : y = 0 = hauteur de la voie (le rail est tête en bas), la poutre est en +y */
  fabrique(f) { for (const x of [-8, 0, 8]) { for (const z of [-3, 3]) f.boite(.5, 5.4, .5, { x, y: .2, z, couleur: '$2' }); f.boite(1.6, .6, 7, { x, y: 5.4, couleur: '$1' }); f.boite(1, .5, 6, { x, y: .9, couleur: '$3' }); } } });
DEF('cremaillere', { couleurs: [K.metal, K.nuit, K.jaune], duree: 1.5, son: 'crac-crac',
  parties: { roue: part((f) => D.engrenage(f, 2.4, .5, '$3'), [{ x: -6, y: 2.4, z: -5 }]) }, anime: (e) => ({ roue: { rz: e.d < 1.5 ? e.d * 6 : 0 } }),
  fabrique(f) { f.boite(16, .35, .9, { y: -.2, couleur: '$2' }); for (let i = 0; i < 20; i++) f.boite(.42, .5, 1, { x: -7.6 + i * .8, y: .1, couleur: '$1', menu: i % 2 === 1 }); f.boite(.5, 2.4, .5, { x: -6, z: -5.6, couleur: '$2' }); f.boite(2.4, .4, 2, { x: -6, z: -5.4, couleur: '$2' }); } });
/* gabarit : âme de 10,4 de diamètre (une loco ordinaire fait 4,1 × 7,8), couchée à 0,3 rad ; `ancrages.entree` = culasse, `ancrages.bouche` = sortie (axe des rails à 1 au-dessus du sol) */
DEF('canon', { couleurs: [K.rouge, K.or, K.nuit], montee: 1.2, tenue: 1.5, duree: 3, son: 'boum',
  ancrages: { entree: [-9.6, 4.2, 0], bouche: [8.7, 9.9, 0], angle: .3, diametre: 10.4 },
  parties: { tube: part((f) => { f.tour([[0, -10], [6.2, -9.6], [6.6, -4], [5.8, 8], [6.6, 8.8], [6.6, 10], [5.2, 10]], { axe: 'x', cotes: 16, couleur: '$1' }); for (const x of [-4, 3]) f.tore(6.4 - x * .06, .55, { x, axe: 'x', cotes: 16, tube: 4, couleur: '$2' }); f.cylindre(5.2, 5.2, .2, { x: 9.9, axe: 'x', cotes: 16, couleur: '$3', trait: false }); etoile(f, 2.6, '$2', { x: 0, z: 6.45 }); }, [{ x: -.5, y: 7.2, rz: .3 }]),
    meche: part((f) => { f.sphere(.8, { cotes: 6, etages: 4, couleur: '#ffb02e', lueur: 1, trait: false }); }, [{ x: -8.6, y: 11.4 }]), boum: part((f) => f.sphere(3, { cotes: 8, etages: 5, bosses: .5, couleur: K.blanc, trait: false }), [{ x: 10.5, y: 10.6 }, { x: 11.5, y: 12, z: 2 }, { x: 11, y: 9.4, z: -2.2 }]) },
  anime: (e, t) => { const r = D.bosse(e.d - 1.2, .8) * (e.d > 1.2 ? 1 : 0), g = e.d < 1.2 ? L(e.d / 1.2) : 0; return { tube: { x: -r * 3, ech: [1 - g * .08, 1 + g * .08, 1 + g * .08] }, meche: { vu: e.d < 1.2, ech: 1 + sin(t * 14) * .2 }, boum: [0, 1, 2].map((i) => { const k = (e.d - 1.2 - i * .08) / 1.3; return k > 0 && k < 1 ? { x: k * 6, y: k * 2.4, ech: .3 + sin(PI * min(1, k * 1.2)) * 1.1 } : { vu: false }; }) }; },
  fabrique(f) { for (const z of [-7.4, 7.4]) { f.cylindre(4.4, 4.4, 1.2, { x: -2, y: 4.4, z, axe: 'z', cotes: 16, couleur: '$2' }); for (let i = 0; i < 4; i++) f.boite(.7, 8, .4, { x: -2, y: 4.4, z: z * 1.09, centre: true, rz: i * PI / 4, couleur: '$3', trait: false }); f.cylindre(1, 1, 1.9, { x: -2, y: 4.4, z, axe: 'z', cotes: 8, couleur: '$1' }); } f.boite(12, 1, 13.6, { x: -2, y: .02, couleur: K.brun }); } });
/* le téléphérique soulève un wagon entier : plateau de 19 × 7,6 (rails à 1 au-dessus du sol au repos), passage libre de 14 sous le palonnier. m.plateau(a) → où est le dessus des rails (repère de la pièce) pour a = 0..1 */
const courseTel = (a) => { const h = L(min(1, a * 2.2)), v = L(max(0, a * 1.8 - .8)); return [v * 20, 1 + h * 9 + v * 3, 0]; };
DEF('telepherique', { couleurs: [K.rouge, K.metal, K.nuit], montee: 4.5, tenue: 1.5, son: 'cable',
  ancrages: { plateau: [0, 1, 0], gabarit: { long: 19, large: 7.2, haut: 14 }, course: [20, 13, 0] },
  parties: { benne: part((f) => { /* pivot : le dessus des rails */ f.boite(19, .6, 7.8, { y: -1, couleur: '$1' }); for (const z of [-1.2, 1.2]) f.boite(19, .4, .35, { y: -.4, z, couleur: '$2', trait: false });
      for (const x of [-9.2, 9.2]) for (const z of [-3.75, 3.75]) f.boite(.4, 15, .4, { x, y: -.6, z, couleur: '$1' }); for (const z of [-3.75, 3.75]) f.boite(18.8, .5, .4, { y: 14.4, z, couleur: '$1' }); for (const x of [-9.2, 9.2]) f.boite(.5, .5, 7.9, { x, y: 14.4, couleur: '$1' });
      for (const x of [-9.2, 9.2]) for (const z of [-3.75, 3.75]) f.barre([x, 14.6, z], [0, 24, 0], .14, { couleur: '$3', cotes: 4 }); f.cylindre(1.2, 1.2, .8, { y: 24.6, axe: 'z', cotes: 10, couleur: '$2' }); }, [{ y: 1 }]),
    /* le chariot qui roule sur le câble, au bout d'une tige qui s'allonge */
    tige: part((f) => f.boite(.35, 1, .35, { couleur: '$3', trait: false }), [{ y: 25.6 }]), chariot: part((f) => { for (const x of [-.9, .9]) f.cylindre(.75, .75, .6, { x, axe: 'z', cotes: 9, couleur: '$2' }); f.boite(2.6, .5, .9, { y: -.9, couleur: '$1' }); }, [{ y: 30.3 }]) },
  anime: (e) => { const c = courseTel(e.a), h = 26.6 + (c[0] + 12.5) * 13 / 46.5, bas = c[1] + 24.6; return { benne: { x: c[0], y: c[1] - 1 }, tige: { x: c[0], y: bas - 25.6, ech: [1, Math.max(.2, h - bas), 1] }, chariot: { x: c[0], y: h + .9 - 30.3 } }; }, plateau: courseTel,
  fabrique(f) { /* deux mâts de part et d'autre du câble, en arrière du plateau */ for (const x of [-12.5, 34]) { const h = x < 0 ? 25.6 : 38.6; f.boite(5, 1, 10, { x, couleur: K.pierre }); for (const z of [-4.4, 4.4]) f.barre([x, 1, z], [x, h + 1.5, z * .25], .55, { couleur: '$2', cotes: 5 }); f.boite(1.6, 1.4, 3.4, { x, y: h + .8, couleur: '$1' }); }
    f.barre([-12.5, 26.6, 0], [34, 39.6, 0], .2, { couleur: '$3', cotes: 4 }); } });
DEF('huile', { couleurs: [K.nuit, K.jaune, K.teal], duree: 1.5, son: 'fiiiu',
  parties: { goutte: part((f) => { f.sphere(.4, { cotes: 6, etages: 4, couleur: '$2', brille: 1 }); f.cylindre(.33, 0, .7, { y: .25, cotes: 6, couleur: '$2', trait: false }); }, [{ x: 3, y: 5, z: -1 }]) }, vit: true,
  anime: (e, t) => { const k = (t * .4) % 1; return { goutte: { y: -k * k * 4.4, ech: min(1, k * 4) } }; },
  fabrique(f) { for (const z of [-1.2, 1.2]) f.sphere(2.6, { x: z, z, ex: 2, ey: .09, cotes: 10, etages: 3, couleur: '$1', brille: 1, trait: false }); f.cylindre(1.5, 1.5, 3, { x: 3, z: -6, cotes: 10, couleur: '$3' }); f.tube([[3, 3, -6], [3, 6.4, -4], [3, 5.8, -1]], .3, { couleur: '$3', cotes: 5 }); f.sphere(.5, { x: 3, y: 3.4, z: -6, cotes: 6, etages: 4, couleur: '$2' }); } });
DEF('joint', { couleurs: [K.brun, K.metal, K.rouge], duree: .5, son: 'clac-clac',
  parties: { eclisse: part((f) => { f.boite(2.6, .7, .45, { couleur: '$2' }); for (const x of [-.7, .7]) f.cylindre(.22, .22, .2, { x, y: .35, z: .3, axe: 'z', cotes: 6, couleur: '$3', trait: false }); }, [{ z: -1.9, y: .2 }, { z: 1.9, y: .2 }]) },
  anime: (e) => ({ eclisse: [{ y: secousse(e.d, 40, 9) * .3 }, { y: -secousse(e.d, 40, 9) * .3 }] }),
  fabrique(f) { f.boite(2.8, .3, 6, { couleur: '$1' }); } });

DEF('ressort', { couleurs: [K.metal, K.rose, K.brun], montee: .12, tenue: .4, duree: 2, son: 'boing',
  parties: { spire: part((f) => { const P = []; for (let i = 0; i <= 48; i++) { const a = i / 8 * PI * 2; P.push([cos(a) * 3, i * .17, sin(a) * 3]); } f.tube(P, .42, { couleur: '$1', cotes: 4, brille: .9 }); }, [{ y: .8 }]), chapeau: part((f) => { f.cylindre(3.8, 3.8, 1.2, { cotes: 14, couleur: '$2' }); f.sphere(2.4, { y: 1.2, demi: true, ey: .35, cotes: 10, etages: 3, couleur: '$2*1.2' }); }, [{ y: 9 }]) },
  anime: (e, t) => { const k = e.a > .5 ? 1.35 : e.d < 2 ? 1 + sin(e.d * 20) * .3 * exp(-e.d * 2.5) : 1 + sin(t * 1.4) * .01; return { spire: { ech: [1, k, 1] }, chapeau: { y: (k - 1) * 8.2 } }; }, vit: true,
  fabrique(f) { f.boite(8.4, .8, 8.4, { couleur: '$3', biseau: .25 }); } });
DEF('yoyo', { couleurs: [K.rouge, K.jaune, K.brun], montee: 1, son: 'yoyo',
  parties: { fil: part((f) => f.boite(.16, 5, .16, { y: -5, couleur: K.blanc, trait: false }), [{ y: 13.4 }]), disque: part((f) => { for (const z of [-.8, .8]) f.cylindre(2.6, 2.6, .9, { z, axe: 'z', cotes: 16, couleur: '$1', brille: .7 }); f.cylindre(.7, .7, 1, { axe: 'z', cotes: 8, couleur: '$2' }); for (const s of [-1, 1]) etoile(f, 1.5, '$2', { z: s * 1.3, ep: .2 }); }, [{ y: 8.4 }]) },
  anime: (e, t) => { const y = -L(e.a) * 5.6; return { disque: { y, rz: e.a * 16 + sin(t) * .05 }, fil: { ech: [1, (5 - y) / 5, 1] } }; },
  fabrique(f) { f.boite(.7, 14, .7, { x: -3.6, couleur: '$3' }); f.boite(4.4, .7, .8, { x: -1.7, y: 13.4, couleur: '$3' }); f.boite(2.4, .6, 2.4, { x: -3.6, couleur: '$3' }); } });

DEF('palissade', { dims: [16, 2, 7], couleurs: [K.bois, K.brun, K.creme], famille: 'gares', nom: 'Palissade à affiches',
  ancrages: { affiches: [{ x: -5, y: 1.6, z: .45, ry: 0, l: 3, h: 5 }, { x: 0, y: 1.6, z: .45, ry: 0, l: 3, h: 5 }, { x: 5, y: 1.6, z: .45, ry: 0, l: 3, h: 5 }] },
  fabrique(f) { for (let i = 0; i < 13; i++) f.boite(1.16, 7 + (i % 3) * .25, .4, { x: -7.5 + i * 1.25, couleur: i % 2 ? '$1' : '$1*0.88' }); for (const x of [-7, 0, 7]) f.barre([x, 4.4, -.2], [x, 0, -1.6], .25, { couleur: '$2', cotes: 4 }); f.boite(16, .5, .2, { y: .8, z: .3, couleur: '$2' }); } });

if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);
