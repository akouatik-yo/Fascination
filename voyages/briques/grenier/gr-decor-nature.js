/* La Compagnie du Grenier · gr-decor-nature.js : arbres, eau, rochers, ciel du grenier, voyageurs et bêtes. Charger APRÈS gr-decor-lieux.js.
 * Animation : m.anime(e, t), voir l'en-tête de gr-decor-lieux.js. Ici, beaucoup de pièces « vivent » (m.vit) : bruissement, broutage, marche.
 * Les humains ne sont PAS modelés : figurines de carton (gr-voyageurs.webp) aux ancrages `habitants`. Bêtes réutilisables : GR.decor.canard(f, {ech, c}), GR.decor.souris(f, o). */
(function (racine) {
'use strict';
const GR = racine.GR = racine.GR || {};
if (typeof require !== 'undefined' && !(GR.decor && GR.decor.def)) require('./gr-decor-lieux.js');
const D = GR.decor, K = D.K, DEF = D.def, part = D.part, secousse = D.secousse, PI = Math.PI, { sin, cos, abs, min, max, exp } = Math;

/* ── petites bêtes ── */
const yeux = D.yeux = (f, x, y, z, e, r) => { for (const s of [-1, 1]) f.cylindre(r || .09, r || .09, .05, { x: x + s * e, y, z, axe: 'z', cotes: 5, couleur: K.nuit, trait: false, menu: true }); };
D.canard = (f, o) => { o = o || {}; f.groupe({ x: o.x, y: o.y, z: o.z, ry: o.ry, ech: o.ech || 1 }, () => { const c = o.c || K.jaune; f.sphere(.9, { y: .7, ex: 1.25, ey: .8, cotes: 7, etages: 4, couleur: c }); f.sphere(.55, { x: .8, y: 1.6, cotes: 7, etages: 4, couleur: o.tete || c }); f.cylindre(.3, 0, .6, { x: 1.55, y: 1.5, axe: 'x', cotes: 5, couleur: '#f58a2b' }); f.cylindre(.45, 0, .7, { x: -1.3, y: 1, rz: .9, cotes: 5, couleur: c, menu: true }); for (const s of [-1, 1]) f.cylindre(.11, .11, .05, { x: 1.05, y: 1.75, z: s * .48, axe: 'z', cotes: 5, couleur: K.nuit, trait: false, menu: true }); }); };
D.souris = (f, o) => { o = o || {}; f.groupe({ x: o.x, y: o.y, z: o.z, ry: o.ry, ech: o.ech || 1 }, () => { const c = o.c || '#b7aec2'; f.sphere(.75, { y: .65, ex: 1.25, ey: .85, cotes: 7, etages: 4, couleur: c }); f.sphere(.5, { x: .85, y: .95, ex: 1.15, cotes: 7, etages: 4, couleur: c }); for (const s of [-1, 1]) f.cylindre(.42, .42, .12, { x: .7, y: 1.55, z: s * .42, axe: 'x', cotes: 8, couleur: c }), f.cylindre(.26, .26, .05, { x: .78, y: 1.55, z: s * .42, axe: 'x', cotes: 7, couleur: K.rose, trait: false, menu: true }), f.cylindre(.1, .1, .05, { x: 1.25, y: 1.1, z: s * .36, axe: 'z', cotes: 5, couleur: K.nuit, trait: false, menu: true });
  f.sphere(.14, { x: 1.45, y: .9, cotes: 5, etages: 3, couleur: K.rose, menu: true }); f.tube([[-.8, .5, 0], [-1.5, .2, .1], [-2, .4, .4], [-2.1, .9, .2]], .08, { couleur: K.rose, cotes: 4, menu: true }); }); };

/* ═════════ NATURE ═════════ */
const VERTS = [K.vert, '#4fa54a', '#9ccf55'];
const touffe = (f, x, y, z, r, c, n) => f.sphere(r, { x, y, z, cotes: n || 7, etages: 4, bosses: .3, graine: 3 + Math.round(r * 9 + x * 5), couleur: c, souple: .12 });
const feuille = (f) => f.face([[-.45, 0, 0], [0, -.3, 0], [.45, 0, 0], [0, .3, 0]], { couleur: '$2', trait: false, menu: true });
/* bruissement + deux feuilles qui tombent */
const bruisse = (e, t) => ({ cime: { rz: sin(t * 1.1) * .02 + secousse(e.d, 11, 1.6) * .11 }, feuilles: [0, 1].map((i) => { const k = (e.d - i * .5) / 3; return k > 0 && k < 1 ? { y: -k * 7, x: sin(k * 9 + i * 3) * 1.4, rz: sin(k * 13), ry: k * 6 } : { vu: false }; }) });

DEF('arbre-eponge', { couleurs: [K.vert, '#b7d957', K.brun], vit: true, duree: 4, son: 'bruisse', anime: bruisse,
  parties: { cime: part((f) => { touffe(f, 0, 3.2, 0, 2.8, '$1', 8); touffe(f, -1.5, 2, .8, 1.6, '$1*0.85', 6); touffe(f, 1.3, 4.6, .4, 1.7, '$1*1.15', 6); }, [{ y: 3.2 }]), feuilles: part(feuille, [{ x: -1.8, y: 7, z: 2.2 }, { x: 1.6, y: 8, z: 1.8 }]) },
  fabrique(f) { f.cylindre(.75, .45, 4.6, { cotes: 6, couleur: '$3' }); } });
DEF('sapin', { couleurs: [K.sapin, K.blanc, K.brun], vit: true, duree: 2.5, son: 'pof',
  parties: { cime: part((f) => { for (const [y, r, h] of [[0, 3, 4], [2.5, 2.4, 3.6], [4.8, 1.8, 3.2]]) f.cylindre(r, 0, h, { y, cotes: 8, couleur: '$1', souple: .06 }); }, [{ y: 2 }]),
    neige: part((f) => { f.cylindre(1.1, 0, 1.5, { y: 0, cotes: 8, couleur: '$2' }); }, [{ y: 8.6 }]) },
  anime: (e, t) => ({ cime: { rz: sin(t * .9) * .012 + secousse(e.d, 14, 2) * .07 }, neige: { y: e.d < 1.2 ? -D.lisse(e.d / 1.2) * 5 : 0, ech: e.d < 2.5 ? (e.d < 1.2 ? 1 - D.lisse(e.d / 1.2) : D.lisse((e.d - 1.2) / 1.3)) : 1 } }),
  fabrique(f) { f.cylindre(.7, .55, 2.6, { cotes: 6, couleur: '$3' }); } });
DEF('pommier', { couleurs: [K.vert, K.rouge, K.brun], vit: true, duree: 3, son: 'poc',
  parties: { cime: part((f) => { touffe(f, 0, 2.4, 0, 3.8, '$1', 9); touffe(f, -2.4, 1.4, .6, 2.2, '$1*0.86', 6); touffe(f, 2.5, 2, -.4, 2.3, '$1*1.12', 6); for (const [x, y, z] of [[-2.6, 1.2, 2.6], [.4, 3.4, 3.5], [2.6, 1.6, 2], [-1, 5.4, 1.6], [3.6, 3.2, .8]]) f.sphere(.62, { x, y, z, cotes: 6, etages: 4, couleur: '$2', brille: .6 }); }, [{ y: 3.6 }]),
    pomme: part((f) => f.sphere(.65, { cotes: 6, etages: 4, couleur: '$2' }), [{ x: 1, y: 4.6, z: 3.4 }, { x: -1.8, y: 5, z: 3 }]) },
  anime: (e, t) => ({ cime: { rz: sin(t) * .014 + secousse(e.d, 10, 1.8) * .08 }, pomme: [0, 1].map((i) => { const k = e.d - i * .4; return k > 0 && k < 3 ? { y: -min(4, k * k * 14) + (k > .55 ? abs(sin((k - .55) * 9)) * exp(-(k - .55) * 4) * 1.4 : 0), x: max(0, k - .55) * (i ? -1 : 1.2) } : {}; }) }),
  fabrique(f) { f.cylindre(.95, .65, 4.6, { cotes: 6, couleur: '$3' }); f.barre([0, 3, 0], [2, 5.4, 0], .35, { couleur: '$3' }); } });
DEF('saule', { couleurs: ['#8cc54e', '#a9d663', K.brun], vit: true, duree: 3,
  parties: { branches: part((f) => { touffe(f, 0, 1.4, 0, 4.6, '$1', 10); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2, r = 4.6 + (i % 2) * .9; f.sphere(1.75, { x: cos(a) * r, y: -1.4 - (i % 3) * .7, z: sin(a) * r, ey: 2.1 + (i % 2) * .4, cotes: 6, etages: 4, bosses: .25, graine: i + 2, couleur: i % 2 ? '$1' : '$2', souple: .35 }); } }, [{ y: 9 }]) },
  anime: (e, t) => ({ branches: { rz: sin(t * .8) * .03 + secousse(e.d, 7, 1.4) * .07, rx: sin(t * .53) * .02 } }),
  fabrique(f) { f.tube([[0, 0, 0], [-.5, 3, .2], [.3, 6, 0], [0, 9, 0]], 1.3, { r2: .8, cotes: 7, couleur: '$3' }); } });
DEF('buisson', { couleurs: [K.vert, K.blanc, K.rose], vit: true, duree: 3,
  parties: { lapin: part((f) => { f.sphere(.9, { cotes: 7, etages: 5, couleur: '$2' }); for (const s of [-.45, .45]) f.sphere(.3, { x: s, y: 1.4, ex: .8, ey: 2.6, cotes: 6, etages: 4, couleur: '$2' }); D.yeux(f, 0, .15, .9, .35, .12); f.sphere(.14, { y: -.15, z: .92, cotes: 5, etages: 3, couleur: '$3', menu: true }); }, [{ y: 1, z: .2 }]) },
  anime: (e) => ({ lapin: { y: D.bosse(e.d, 3) > 0 ? min(1, D.bosse(e.d, 3) * 2) * 2.6 : 0, ry: e.d < 3 ? sin(e.d * 4) * .5 : 0 } }),
  fabrique(f) { touffe(f, 0, 1.3, 0, 1.9, '$1', 8); touffe(f, -1.5, .9, .7, 1.2, '$1*0.85', 6); touffe(f, 1.5, .8, .5, 1.1, '$1*1.15', 6); for (const [x, y, z] of [[-1.6, 1.7, 1.5], [.8, 2.7, 1.2], [1.9, 1.2, 1.4]]) f.sphere(.24, { x, y, z, cotes: 5, etages: 3, couleur: '$3', menu: true }); } });
DEF('fleurs', { couleurs: [K.rose, K.jaune, K.vert], vit: true, montee: 3,
  parties: { fleur: part((f) => { f.cylindre(.14, .14, 1.4, { cotes: 4, couleur: '$3', trait: false }); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; f.face([[0, 1.45, 0], [cos(a - .55) * .7, 1.65, sin(a - .55) * .7], [cos(a) * 1.05, 1.75, sin(a) * 1.05]].reverse(), { couleur: '$1' }); f.face([[0, 1.45, 0], [cos(a) * 1.05, 1.75, sin(a) * 1.05], [cos(a + .55) * .7, 1.65, sin(a + .55) * .7]].reverse(), { couleur: '$1' }); } f.sphere(.34, { y: 1.65, cotes: 6, etages: 4, couleur: '$2' }); },
    [[-2.6, -1.6], [0, -2.4], [2.7, -1.2], [-1.3, .6], [1.4, .9], [-3, 1.8], [.2, 2.8], [3, 2.1]].map(([x, z], i) => ({ x, z, ech: .85 + (i % 3) * .2 }))) },
  anime: (e, t) => ({ fleur: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ rz: sin(t * 1.3 + i) * .08, ech: [1 - (e.nuit || 0) * .45, 1, 1 - (e.nuit || 0) * .45] })) }),
  fabrique(f) { f.sphere(3.8, { demi: true, ey: .14, cotes: 11, etages: 2, couleur: '$3*0.85' }); } });
DEF('champ-ble', { couleurs: [K.paille, K.or, K.brun], vit: true, duree: 2.5, son: 'froufrou',
  parties: { rang: part((f) => { for (let i = 0; i < 7; i++) { const x = -7.4 + i * 2.45 + sin(i * 5) * .4, z = sin(i * 3) * .6; f.cylindre(.5, .2, 2.4 + (i % 3) * .35, { x, z, cotes: 4, couleur: '$1', souple: .5, trait: false }); f.cylindre(.7, 0, 1.4, { x, y: 2.4 + (i % 3) * .35, z, cotes: 4, couleur: '$2', souple: .5 }); } }, [-6.6, -3.3, 0, 3.3, 6.6].map((z) => ({ z }))) },
  anime: (e, t) => ({ rang: [0, 1, 2, 3, 4].map((i) => ({ rx: sin(t * 1.6 - i * .9) * .08 + (e.d < 2.5 ? sin(e.d * 7 - i) * .35 * (1 - e.d / 2.5) : 0) })) }),
  fabrique(f) { f.boite(18, .3, 17, { couleur: '$3' }); } });
DEF('potager', { couleurs: ['#8a5a3b', K.vert, K.rouge],
  fabrique(f) { f.boite(14, .7, 10, { couleur: '$1' }); for (let i = 0; i < 5; i++) { touffe(f, -5.4 + i * 2.7, 1.3, -3, 1, '$2', 6); f.sphere(.85, { x: -5.4 + i * 2.7, y: 1.1, z: 0, ey: .85, cotes: 7, etages: 4, couleur: i % 2 ? '#f28a2b' : '$3' }); f.cylindre(.14, .14, .7, { x: -5.4 + i * 2.7, y: 1.6, cotes: 4, couleur: '$2', menu: true }); f.cylindre(.6, 0, 1.5, { x: -5.4 + i * 2.7, y: .7, z: 3, cotes: 5, couleur: '$2*1.2', souple: .3 }); } for (const x of [-6.8, 6.8]) f.boite(.35, 2.2, .35, { x, z: -4.6, couleur: K.bois }); f.boite(13.6, .25, .25, { y: 1.6, z: -4.6, couleur: K.bois }); } });
DEF('rocher', { couleurs: [K.pierre, K.gris, K.vert], montee: 1.3, son: 'roule',
  parties: { bloc: part((f) => { f.sphere(3.8, { cotes: 8, etages: 5, bosses: .4, graine: 11, couleur: '$1', ey: .9 }); f.sphere(1.6, { x: -.8, y: 2.6, z: .6, ey: .5, cotes: 6, etages: 4, couleur: '$3', menu: true }); }, [{ y: 3.6 }]) },
  anime: (e) => ({ bloc: { z: D.lisse(e.a) * 5, rx: D.lisse(e.a) * 1.4, y: -D.lisse(e.a) * .6 } }),
  fabrique(f) { f.sphere(2, { x: 3.6, y: .6, z: -1.6, cotes: 6, etages: 4, bosses: .4, couleur: '$2' }); f.sphere(1.2, { x: -3.8, y: .4, z: 1.4, cotes: 6, etages: 4, bosses: .4, couleur: '$2' }); } });
DEF('grotte', { couleurs: ['#8d87a0', '#7fe3f0', '#e79cff'], vit: true, duree: 3, son: 'tinte',
  parties: { cristal: part((f) => { f.cylindre(.65, .65, 2.4, { cotes: 5, couleur: '$2', lueur: .8, brille: 1 }); f.cylindre(.65, 0, 1.1, { y: 2.4, cotes: 5, couleur: '$2', lueur: .8, brille: 1 }); }, [{ x: -2.4, y: 0, z: 4, rz: .35 }, { x: .2, y: 0, z: 3.6, ech: 1.35 }, { x: 2.6, y: 0, z: 4.2, rz: -.4, ech: .8 }]) },
  anime: (e, t) => ({ cristal: [0, 1, 2].map((i) => ({ ech: 1 + (e.d < 3 ? sin(e.d * 6 - i * 1.5) * .12 * (1 - e.d / 3) : sin(t * .9 + i * 2) * .02) })) }),
  fabrique(f) { f.tore(5.4, 2.4, { axe: 'z', arc: [PI / 2, PI * 1.5], cotes: 9, tube: 6, z: -1, couleur: '$1' }); for (const [x, y, r] of [[-6.2, 1.4, 2.6], [6.3, 1.2, 2.4], [-3.4, 6.6, 2.2], [3.2, 6.8, 2], [0, 8.6, 2.2]]) f.sphere(r, { x, y, z: -1.6, cotes: 7, etages: 4, bosses: .4, couleur: '$1' }); f.boite(10, 7, 1, { z: -5, couleur: K.nuit }); f.cylindre(.55, 0, 1.8, { x: -4.6, y: 0, z: 3, cotes: 5, couleur: '$3', lueur: .8 }); } });
DEF('mare', { couleurs: [K.eau, K.vert, K.jaune], vit: true, duree: 7, son: 'coin',
  parties: { canard: part((f) => D.canard(f, { c: '$3', ech: 1.1 }), [{ y: .6 }, { y: .6 }, { y: .6 }, { y: .6 }]) },
  anime: (e, t) => ({ canard: [0, 1, 2, 3].map((i) => { const a = t * .35 - i * .5 - (i ? .15 : 0), r = 5, rond = { x: cos(a) * r, z: -sin(a) * r, ry: a + PI / 2, y: sin(t * 3 + i) * .08, ech: i ? .62 : 1 };
      if (e.d >= 7) return rond; const k = D.lisse(min(1, e.d / 1.2)) * D.lisse(min(1, (7 - e.d) / 1.2)), z = -13 + ((e.d / 7) * 34 - i * 2.4), trav = { x: 0, z, ry: -PI / 2, y: -.5 + abs(sin(t * 8 + i)) * .3 };
      return { x: rond.x * (1 - k) + trav.x * k, z: rond.z * (1 - k) + trav.z * k, y: rond.y * (1 - k) + trav.y * k, ry: k > .5 ? trav.ry : rond.ry, ech: rond.ech }; }) }),
  fabrique(f) { f.cylindre(9, 9, .45, { cotes: 18, couleur: '$2*0.9' }); f.cylindre(8, 8, .25, { y: .4, cotes: 18, couleur: '$1', brille: 1, trait: false }); for (const [x, z] of [[-4, 3], [3.5, -4.2], [1, 4.6]]) f.cylindre(1.2, 1.2, .1, { x, y: .66, z, cotes: 8, couleur: '$2', trait: false }); f.sphere(.45, { x: -4, y: 1, z: 3, cotes: 6, etages: 4, couleur: K.rose, menu: true }); for (const [x, z] of [[-7.4, -3], [-6.6, -4.4], [7.8, 1.6]]) { f.cylindre(.14, .14, 3.2, { x, z, cotes: 4, couleur: '$2', souple: .4, trait: false }); f.cylindre(.34, .34, 1.1, { x, y: 2.6, z, cotes: 5, couleur: K.brun, souple: .4 }); } } });
DEF('volcan-mini', { couleurs: ['#b0765c', '#ff8a3a', K.rose], montee: .3, tenue: 3, duree: 3.5, son: 'pschit',
  parties: { paillette: part((f) => f.prisme([[-.55, 0], [0, -.55], [.55, 0], [0, .55]], .2, { couleur: '$3', lueur: .9, trait: false }), Array.from({ length: 10 }, () => ({ y: 15.6 }))) },
  anime: (e, t) => ({ paillette: Array.from({ length: 10 }, (_, i) => { const k = (t * .55 + i / 10) % 1, a = i * 2.4; return e.a > .05 || e.d < 3.5 ? { x: cos(a) * k * (3 + i % 3 * 2), z: sin(a) * k * 5, y: (k * 4 - k * k * 5) * (2.2 + (i % 4) * .5), rz: t + i, ech: sin(PI * min(1, k * 1.1)) * max(e.a, .3) } : { vu: false }; }) }),
  fabrique(f) { f.tour([[9, 0], [6.4, 3.6], [4.2, 9], [2.8, 15]], { cotes: 12, couleur: '$1' }); f.tore(2.5, .7, { y: 15, cotes: 12, tube: 5, couleur: '$1*0.8' }); f.cylindre(2.3, 2.3, .2, { y: 15.1, cotes: 12, couleur: '$2', lueur: .95, trait: false }); for (let i = 0; i < 5; i++) { const a = i * 1.35 + .3; f.tube([[sin(a) * 2.9, 15.3, cos(a) * 2.9], [sin(a) * 3.9, 11 - i % 2 * 2, cos(a) * 3.9], [sin(a) * 4.9, 8 - i % 2 * 2.6, cos(a) * 4.9]], .65, { r2: .3, cotes: 5, couleur: '$2' }); } } });
DEF('cascade', { couleurs: [K.eau, K.blanc, K.pierre], vit: true, son: 'ruisseau',
  parties: { bouillon: part((f) => f.sphere(.6, { cotes: 6, etages: 4, couleur: '$2', trait: false }), [{ x: -.9, y: .7, z: .4 }, { x: .4, y: .7, z: .9 }, { x: 1.1, y: .7, z: -.2 }]) },
  anime: (e, t) => ({ bouillon: [0, 1, 2].map((i) => { const k = (t * .9 + i / 3) % 1; return { y: k * 1.1, z: k * .9, ech: sin(PI * k) }; }) }),
  fabrique(f) { f.cylindre(1.8, 1.8, .45, { cotes: 10, couleur: '$1', brille: 1 }); for (let i = 0; i < 7; i++) { const a = PI * .25 + i / 7 * PI * 1.75; f.sphere(.75 + (i % 3) * .15, { x: sin(a + PI) * 1.9, y: .5, z: cos(a + PI) * 1.9, cotes: 5, etages: 3, bosses: .3, couleur: '$3' }); } } });
DEF('moulin-eau', { couleurs: ['#f0d9a6', K.brique, K.bois], vit: true, montee: 1, duree: 2, son: 'moulin',
  parties: { roue: part((f) => { for (const z of [-1.3, 1.3]) f.tore(4.6, .35, { z, axe: 'z', cotes: 14, tube: 4, couleur: '$3' }); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; f.boite(1.7, .3, 3.2, { x: cos(a) * 4.6, y: sin(a) * 4.6, rz: a, centre: true, couleur: '$3' }); } for (let i = 0; i < 4; i++) f.boite(.45, 9, .4, { centre: true, rz: i * PI / 4, couleur: '$3*0.85', trait: false }); f.cylindre(.8, .8, 3.8, { axe: 'z', cotes: 8, couleur: K.nuit }); }, [{ x: -3.4, y: 4.6, z: 4.4 }]) },
  anime: (e, t) => ({ roue: { rz: -t * .8 } }),
  fabrique(f) { f.boite(9, 8.6, 7.8, { x: 2, z: -1.4, couleur: '$1' }); f.boite(9.3, 2, 8.1, { x: 2, z: -1.4, couleur: K.pierre }); f.toit(9, 4, 7.8, { x: 2, y: 8.6, z: -1.4, couleur: '$2', pignon: '$1', debord: .7, epaisseur: .6 }); D.porte(f, 4, 2.55, 2, 3.6, '$3'); D.fen(f, 1, 5, 2.5, 1.8, 1.8, {}); D.cheminee(f, 4.6, 10.4, -3, 2.4, '$2'); f.boite(5.6, .5, 6, { x: -3.4, y: -.3, z: 4, couleur: K.eau, trait: false }); } });
DEF('nuage', { couleurs: [K.blanc, K.eau, K.gris], vit: true, montee: 1.5, duree: 4, son: 'pluie',
  parties: { coton: part((f) => { for (const [x, y, z, r] of [[0, 0, 0, 3.2], [-3.6, -.6, .4, 2.3], [3.7, -.5, -.3, 2.5], [1.4, 1.6, .6, 2.1], [-1.6, 1.3, -.8, 2]]) f.sphere(r, { x, y, z, cotes: 8, etages: 5, couleur: '$1' }); D.yeux(f, 0, .2, 3.2, .9, .25); f.tore(.6, .14, { y: -.7, z: 3.1, axe: 'z', arc: [-PI / 2, PI / 2], cotes: 6, tube: 4, couleur: K.nuit, menu: true }); }, [{ y: 22 }]),
    goutte: part((f) => { f.sphere(.4, { cotes: 5, etages: 3, couleur: '$2' }); f.cylindre(.32, 0, .8, { y: .25, cotes: 5, couleur: '$2', trait: false }); }, Array.from({ length: 9 }, (_, i) => ({ x: -4.5 + i * 1.15, y: 19, z: sin(i * 2.7) * 1.6 }))) },
  anime: (e, t) => ({ coton: { y: sin(t * .8) * .5, x: sin(t * .31) * .8 }, goutte: Array.from({ length: 9 }, (_, i) => { const k = (t * .7 + i * .37) % 1; return { vu: e.a > .1, y: -k * 19, ech: e.a * min(1, k * 6) }; }) }),
  fabrique(f) { f.cylindre(2.4, 2, .6, { cotes: 10, couleur: K.bois }); f.boite(.15, 20, .15, { x: 0, y: .6, z: -2, couleur: K.brun, trait: false }); } });
DEF('lune', { couleurs: ['#ffedb0', K.ardoise, K.jaune], vit: true, montee: 4,
  parties: { lune: part((f) => { const P = []; for (let i = 0; i <= 12; i++) { const a = PI / 2 + i / 12 * PI; P.push([cos(a) * 5, sin(a) * 5]); } for (let i = 11; i >= 1; i--) { const a = PI / 2 + i / 12 * PI; P.push([cos(a) * 2.2 + .2, sin(a) * 4.99]); } f.prisme(P, .9, { couleur: '$1', lueur: .9 }); f.cylindre(.2, .2, .15, { x: -3.2, y: 1.2, z: .5, axe: 'z', cotes: 6, couleur: K.nuit, trait: false }); f.tore(.55, .12, { x: -3.3, y: -.9, z: .5, axe: 'z', arc: [-PI / 2, PI / 2], cotes: 6, tube: 4, couleur: K.nuit }); f.boite(.12, 24, .12, { x: -2, y: 4.6, couleur: K.blanc, trait: false }); for (const [x, y] of [[2.4, 2.8], [3.6, -1.6]]) f.prisme([[0, .9], [.25, .25], [.9, 0], [.25, -.25], [0, -.9], [-.25, -.25], [-.9, 0], [-.25, .25]], .25, { x, y, couleur: '$3', lueur: 1 }); }, [{ y: 8 }]) },
  anime: (e, t) => ({ lune: { rz: sin(t * .45) * .09, y: D.lisse(e.a) * 6 } }),
  fabrique(f) { f.cylindre(2.6, 2.2, .5, { cotes: 10, couleur: '$2' }); } });
DEF('fumerolle', { couleurs: [K.blanc, K.gris, K.brun], vit: true,
  parties: { bouffee: part((f) => f.sphere(.9, { cotes: 7, etages: 4, couleur: '$1', trait: false }), [0, 1, 2, 3].map(() => ({ y: 2 }))) },
  anime: (e, t) => ({ bouffee: [0, 1, 2, 3].map((i) => { const k = (t * (.18 + e.a * .2) + i / 4) % 1; return { y: k * 9, x: sin(k * 5 + i) * k * 1.6, ech: .2 + sin(PI * k) * (1 + e.a * .7) }; }) }),
  fabrique(f) { f.cylindre(1.4, .9, 1.2, { cotes: 8, couleur: '$2' }); f.cylindre(.7, .7, .1, { y: 1.2, cotes: 8, couleur: K.nuit, trait: false }); } });

/* ═════════ PETITES VIES ═════════ */
DEF('voyageurs', { couleurs: [K.rouge, K.bleu, K.jaune], vit: true, duree: 3, son: 'bonjour',
  ancrages: { habitants: [{ x: -1.9, y: 0, z: .2, h: 4, qui: 'dame-valises' }, { x: .3, y: 0, z: -.5, h: 4, qui: 'explorateur' }, { x: 2.2, y: 0, z: .6, h: 3.6, qui: 'ecoliere' }] },
  peuple: (e, t) => [{ rz: e.d < 3 ? sin(t * 9) * .14 : sin(t * .9) * .02 }, { y: e.d < 3 ? abs(sin(t * 8 + 1)) * .5 : 0 }, { y: e.d < 3 ? abs(sin(t * 10)) : abs(sin(t * 1.7)) * .06 }],
  fabrique(f) { f.boite(1.1, .8, .6, { x: -.8, z: 1.5, couleur: K.teal }); f.boite(.9, .6, .6, { x: .7, z: 1.7, ry: .3, couleur: K.brun }); f.boite(.7, 1.1, .5, { x: 1.6, z: -1.2, ry: -.4, couleur: '$1' }); } });
DEF('chef-gare', { couleurs: [K.bleu, K.rouge, K.jaune], vit: true, duree: 2.5, montee: .2, son: 'sifflet',
  ancrages: { habitants: [{ x: 0, y: .35, z: 0, h: 4.4, qui: 'chef-gare' }] }, peuple: (e, t) => [{ y: e.d < 2.5 ? abs(sin(t * 8)) * .5 : 0 }],
  parties: { drapeau: part((f) => { f.barre([0, 0, 0], [.2, 2.4, 0], .09, { couleur: K.brun, cotes: 4 }); f.boite(1.4, .9, .12, { x: .9, y: 1.5, couleur: '$2', souple: .4 }); }, [{ x: 1.3, y: 1.6, z: -.2 }]) },
  anime: (e, t) => ({ drapeau: { rz: e.d < 2.5 ? sin(t * 8) * .6 : -.7 } }),
  fabrique(f) { f.cylindre(1.2, 1.2, .35, { cotes: 8, couleur: '$1' }); } });
DEF('cheminot', { couleurs: [K.teal, K.jaune, K.metal], vit: true, duree: 2,
  ancrages: { habitants: [{ x: 0, y: 0, z: 0, h: 4, qui: 'mecanicien' }] }, peuple: (e, t) => [{ rz: e.d < 2 ? -D.bosse(e.d, 2) * .2 : sin(t * .8) * .04 }],
  fabrique(f) { f.cylindre(.45, .4, .7, { x: 1.5, cotes: 7, couleur: '$3', brille: .8 }); f.barre([1.8, .6, 0], [2.6, 1.1, 0], .12, { couleur: '$3', cotes: 4 }); f.boite(1.2, .6, .8, { x: -1.6, couleur: '$1' }); } });
DEF('maire', { couleurs: [K.nuit, K.rouge, K.blanc], vit: true, duree: 3, son: 'discours',
  ancrages: { habitants: [{ x: 0, y: .9, z: 0, h: 4.4, qui: 'magicien' }] }, peuple: (e, t) => [{ rz: e.d < 3 ? sin(e.d * 8) * .1 : 0, y: e.d < 3 ? abs(sin(e.d * 6)) * .4 : abs(sin(t * 1.1)) * .05 }],
  fabrique(f) { f.boite(2.6, .9, 2.2, { couleur: K.bois }); f.boite(2.8, .25, 2.4, { y: .65, couleur: '$2' }); } });
/* quadrupède : corps, pattes ; la tête est une partie (pivot au cou) */
const pattes = (f, x, z, h, c, r) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.cylindre(r * .8, r, h, { x: sx * x, z: sz * z, cotes: 5, couleur: c }); };
DEF('vache', { couleurs: [K.blanc, K.nuit, K.rose], vit: true, montee: 2.5, tenue: 4, son: 'meuh',
  parties: { bete: part((f) => { pattes(f, 2, .95, 1.8, '$1', .45); f.boite(5.2, 2.6, 3, { y: 1.5, couleur: '$1', biseau: .8 }); for (const [x, y, z, r] of [[-1.2, 2.9, 1.42, .9], [1.1, 2.3, 1.45, .6], [-.4, 3.9, 0, 1.1], [.8, 3, -1.42, .9]]) f.sphere(r, { x, y, z, ex: 1.2, ey: y > 3.5 ? .25 : 1, ez: y > 3.5 ? 1 : .16, cotes: 7, etages: 4, couleur: '$2', trait: false }); f.sphere(.6, { x: -.8, y: 1.45, cotes: 6, etages: 4, couleur: '$3', menu: true }); f.tube([[-2.5, 3.5, 0], [-3.1, 2.8, 0], [-3.2, 1.6, 0]], .16, { couleur: '$1', cotes: 4 }); f.sphere(.3, { x: -3.2, y: 1.4, cotes: 5, etages: 3, couleur: '$2' }); }),
    tete: part((f) => { f.boite(2, 2, 2.1, { x: .9, y: -.8, couleur: '$1', biseau: .55 }); f.boite(1.1, 1.1, 1.9, { x: 2, y: -.85, couleur: '$3', biseau: .3 }); for (const s of [-1, 1]) { f.cylindre(.26, 0, .8, { x: .6, y: 1.1, z: s * .8, rx: s * .5, cotes: 5, couleur: K.creme }); f.sphere(.45, { x: .4, y: .7, z: s * 1.35, ez: 1.4, ey: .6, cotes: 6, etages: 4, couleur: '$2' }); f.cylindre(.17, .17, .1, { x: 1.4, y: .7, z: s * 1.07, axe: 'z', cotes: 6, couleur: K.nuit, trait: false }); f.cylindre(.12, .12, .1, { x: 2.57, y: -.3, z: s * .4, axe: 'x', cotes: 5, couleur: K.nuit, trait: false, menu: true }); } f.cylindre(.45, .6, .8, { x: .5, y: -1.7, cotes: 6, couleur: K.or, brille: .8 }); }, [{ x: 2.2, y: 3.4 }]) },
  anime: (e, t) => { const broute = max(0, sin(t * .45)) * (1 - e.a); return { tete: { rz: -broute * .85 + secousse(e.d, 6, 1.5) * .3, x: D.lisse(e.a) * 0, ry: sin(t * .7) * .12 }, bete: {} }; },
  fabrique(f) { for (const [x, z] of [[-3, 1.6], [3.4, -1.4], [2.8, 1.8]]) f.cylindre(.4, 0, .9, { x, z, cotes: 5, couleur: K.vert, trait: false }); } });
/* au pire moment : la vache entière avance vers la voie (e.a) */
GR.modeles.vache.anime = (e, t) => { const b = max(0, sin(t * .45)) * (1 - e.a), av = D.lisse(e.a) * 9; return { bete: { x: av, y: e.a > 0 && e.a < 1 ? abs(sin(t * 7)) * .2 : 0 }, tete: { x: av, rz: -b * .85, ry: sin(t * .7) * .12 } }; };
DEF('mouton', { couleurs: [K.blanc, K.nuit, K.rose], vit: true, montee: 3, tenue: 3, son: 'beee',
  parties: { bete: part((f) => { pattes(f, .7, .5, .8, '$2', .24); f.sphere(1.35, { y: 1.6, ex: 1.15, ey: .9, cotes: 8, etages: 5, bosses: .28, couleur: '$1' }); f.boite(1.1, 1.1, 1, { x: 1.75, y: 1.45, couleur: '$2', biseau: .35 }); f.sphere(.55, { x: 1.55, y: 2.6, cotes: 6, etages: 4, bosses: .3, couleur: '$1' }); for (const s of [-1, 1]) { f.boite(.4, .25, .7, { x: 1.6, y: 2.2, z: s * .75, couleur: '$2' }); f.cylindre(.13, .13, .08, { x: 2.3, y: 2.15, z: s * .25, axe: 'x', cotes: 5, couleur: K.blanc, trait: false, menu: true }); } }, [{ x: 2.8, z: -.4 }, { x: -.6, z: .7 }, { x: -3.8, z: -.2 }]) },
  anime: (e, t) => ({ bete: [0, 1, 2].map((i) => ({ z: D.lisse(e.a * 1.6 - i * .3) * 5, ry: e.a > .05 && e.a < .95 ? -PI / 2 : sin(t * .4 + i * 2) * .35, y: e.a > .05 && e.a < .95 ? abs(sin(t * 8 + i)) * .5 : abs(sin(t * 1.3 + i)) * .05 })) }),
  fabrique(f) { for (const [x, z] of [[-4.6, 1.2], [1.2, -1.4], [4.6, 1]]) f.cylindre(.4, 0, .8, { x, z, cotes: 5, couleur: K.vert, trait: false }); } });
DEF('canard', { dims: [3, 2, 3], couleurs: [K.jaune, '#3f8f5f', K.blanc], vit: true,
  parties: { file: part((f) => D.canard(f, { c: '$1' }), [{ x: -2.8, ech: .55 }, { x: -4.4, ech: .55 }, { x: -6, ech: .55 }]) },
  anime: (e, t) => ({ file: [0, 1, 2].map((i) => ({ rz: sin(t * 7 - i) * .12, ry: sin(t * 2.3 - i * .8) * .25, y: abs(sin(t * 7 - i)) * .1 })) }),
  fabrique(f) { D.canard(f, { c: K.blanc, tete: '$2', ech: 1.1 }); } });
DEF('souris', { couleurs: ['#b7aec2', K.jaune, K.rose], vit: true, duree: 3, son: 'couic',
  parties: { a: part((f) => D.souris(f, { c: '$1' }), [{ x: -.6, z: -.6 }]), b: part((f) => D.souris(f, { c: '$1*1.15', ech: .65 }), [{ x: 1.6, z: .9 }, { x: -2, z: 1.2 }]) },
  anime: (e, t) => ({ a: { ry: sin(t * .5) * .5, y: e.d < 3 ? abs(sin(t * 10)) * .5 : 0 }, b: [0, 1].map((i) => ({ x: sin(t * (.9 + i * .3) + i * 3) * .8, ry: sin(t * (.7 + i * .2) + i) * 1.3 + (i ? PI : 0), y: abs(sin(t * 6 + i * 2)) * .12 })) }),
  fabrique(f) { f.prisme([[-.8, 0], [.8, 0], [.8, .9]], 1.1, { x: .9, z: -1, couleur: '$2' }); } });
DEF('oie', { couleurs: [K.blanc, '#f58a2b', K.nuit], vit: true, duree: 3, son: 'kwak',
  parties: { cou: part((f) => { f.tube([[0, 0, 0], [.5, 1.2, 0], [.25, 2.4, 0], [.7, 3.2, 0]], .55, { r2: .42, cotes: 7, couleur: '$1' }); f.sphere(.75, { x: .9, y: 3.4, ex: 1.15, cotes: 7, etages: 5, couleur: '$1' }); f.cylindre(.4, .08, 1.4, { x: 2.2, y: 3.25, axe: 'x', cotes: 6, couleur: '$2' }); for (const s of [-1, 1]) { f.cylindre(.14, .14, .06, { x: 1.2, y: 3.7, z: s * .68, axe: 'z', cotes: 5, couleur: '$3', trait: false }); f.boite(.7, .14, .05, { x: 1.2, y: 3.95, z: s * .68, rz: -.25, couleur: '$3', trait: false, menu: true }); } }, [{ x: 1.3, y: 2.4 }]) },
  anime: (e, t) => ({ cou: { ry: e.d < 3 ? sin(e.d * 9) * .8 * (1 - e.d / 3) : sin(t * .33) * .5, rz: e.d < 3 ? 0 : sin(t * .8) * .06 } }),
  fabrique(f) { f.sphere(1.5, { y: 2, ex: 1.4, ey: .9, cotes: 9, etages: 6, couleur: '$1' }); f.cylindre(.8, 0, 1.6, { x: -2.3, y: 2.3, rz: .9, cotes: 6, couleur: '$1' }); for (const s of [-.6, .6]) { f.cylindre(.14, .14, .9, { x: 0, z: s, cotes: 4, couleur: '$2' }); f.boite(.9, .18, .6, { x: .3, z: s, couleur: '$2' }); } } });
DEF('chien', { couleurs: ['#d9934a', K.blanc, K.nuit], vit: true, duree: 4, montee: .5, son: 'ouaf',
  parties: { queue: part((f) => f.tube([[0, 0, 0], [-.6, .7, 0], [-.6, 1.5, 0]], .28, { r2: .16, cotes: 5, couleur: '$2' }), [{ x: -1.8, y: 2.1 }]), tete: part((f) => { f.sphere(.9, { x: .3, y: .5, cotes: 7, etages: 5, couleur: '$1' }); f.boite(.9, .6, .8, { x: 1.2, y: 0, couleur: '$2', biseau: .2 }); f.sphere(.2, { x: 1.7, y: .55, cotes: 5, etages: 3, couleur: '$3' }); for (const s of [-1, 1]) { f.sphere(.35, { x: .1, y: .7, z: s * .85, ey: 1.9, ez: .5, cotes: 6, etages: 4, couleur: '$1*0.72' }); f.cylindre(.13, .13, .05, { x: .95, y: .75, z: s * .55, axe: 'z', cotes: 5, couleur: '$3', trait: false }); } f.boite(.3, .1, .5, { x: 1.4, y: -.15, couleur: K.rose, menu: true }); }, [{ x: 1.5, y: 2.2 }]) },
  anime: (e, t) => ({ queue: { rx: sin(t * (e.d < 4 ? 16 : 7)) * .6 }, tete: { rz: e.d < 4 ? abs(sin(t * 11)) * .3 : sin(t * .7) * .08, ry: sin(t * .4) * .35 } }),
  fabrique(f) { pattes(f, 1.2, .55, 1.3, '$2', .3); f.sphere(1.05, { y: 1.9, ex: 1.75, cotes: 8, etages: 5, couleur: '$1' }); f.sphere(.75, { x: 1, y: 1.6, cotes: 6, etages: 4, couleur: '$2', menu: true }); } });
DEF('pigeons', { couleurs: ['#9aa2c4', '#7a6fb0', '#f58a2b'], vit: true, duree: 5, son: 'froufrou',
  parties: (() => { const oiseau = (f) => { f.sphere(.65, { y: .7, ex: 1.35, ey: .95, cotes: 7, etages: 4, couleur: '$1' }); f.sphere(.42, { x: .7, y: 1.45, cotes: 6, etages: 4, couleur: '$2' }); f.cylindre(.14, 0, .4, { x: 1.25, y: 1.4, axe: 'x', cotes: 4, couleur: '$3' }); f.cylindre(.35, .05, 1, { x: -1.1, y: .75, axe: 'x', cotes: 4, couleur: '$2' }); }, aile = (f) => f.prisme([[-.5, 0], [.5, 0], [0, 1.3]], .14, { axe: 'y', couleur: '$1*0.85', trait: false });
      return { a: part(oiseau, [{ x: -1.8, z: .6 }]), aa: part(aile, [{ x: -1.8, y: .9, z: 1 }]), b: part(oiseau, [{ x: .6, z: -1.4, ry: 2.3 }]), ab: part(aile, [{ x: .6, y: .9, z: -1.4, ry: 2.3 }]), c: part(oiseau, [{ x: 2, z: 1.3, ry: -1 }]), ac: part(aile, [{ x: 2, y: .9, z: 1.3, ry: -1 }]) }; })(),
  anime: (e, t) => { const r = {}, vol = e.d < 5 ? sin(PI * min(1, e.d / 5)) : 0; ['a', 'b', 'c'].forEach((n, i) => { const o = { y: D.lisse(vol * 1.5) * (10 + i * 4), x: sin(e.d * 2 + i * 2) * vol * 7, z: cos(e.d * 2 + i * 2) * vol * 5, rz: vol ? 0 : -max(0, sin(t * 2.6 + i * 2.2)) * .25 }; r[n] = o; r['a' + n] = { x: o.x, y: o.y, z: o.z, rx: vol > .02 ? sin(t * 22 + i) * .9 : 0, ech: vol > .02 ? 1 : .6 }; }); return r; },
  fabrique(f) { for (const [x, z] of [[-.4, .2], [.2, .8], [1.1, -.2], [-.9, 1.4]]) f.sphere(.14, { x, y: .1, z, cotes: 5, etages: 3, couleur: '#d9a557', trait: false }); } });
DEF('facteur', { couleurs: [K.bleu, K.jaune, K.nuit], vit: true, duree: 4, son: 'drelin',
  ancrages: { habitants: [{ x: -.4, y: 0, z: -.9, h: 4, qui: 'facteur' }] }, peuple: (e, t) => [{ y: e.d < 4 ? abs(sin(t * 9)) * .3 : 0 }],
  parties: { roues: part((f) => { f.tore(1.05, .2, { axe: 'z', cotes: 12, tube: 4, couleur: '$3' }); for (let i = 0; i < 3; i++) f.boite(.1, 2, .1, { centre: true, rz: i * PI / 3, couleur: K.metal, trait: false }); }, [{ x: -1.7, y: 1.2 }, { x: 1.7, y: 1.2 }]) },
  anime: (e, t) => ({ roues: [{ rz: -t * (e.d < 4 ? 8 : 0) }, { rz: -t * (e.d < 4 ? 8 : 0) }] }),
  fabrique(f) { for (const [a, b] of [[[-1.7, 1.2], [0, 1.3]], [[0, 1.3], [1.2, 2.5]], [[-1.7, 1.2], [-.6, 2.4]], [[-.6, 2.4], [1.2, 2.5]], [[1.7, 1.2], [1.2, 2.9]], [[0, 1.3], [-.6, 2.4]]]) f.barre([a[0], a[1], 0], [b[0], b[1], 0], .14, { couleur: K.rouge, cotes: 4 }); f.barre([1.2, 2.9, -.6], [1.2, 2.9, .6], .12, { couleur: '$3', cotes: 4 }); f.boite(1.4, 1.2, 1.2, { x: -2, y: 2.4, couleur: '$2' }); f.boite(.9, .6, .06, { x: -2, y: 3.6, ry: .2, couleur: K.blanc, menu: true }); } });
DEF('pecheur', { couleurs: [K.jaune, K.teal, K.brun], vit: true, montee: .5, duree: 4, son: 'plouf',
  ancrages: { habitants: [{ x: 0, y: 1, z: 0, h: 4, qui: 'pecheur' }] }, peuple: (e, t) => [{ y: D.bosse(e.d, 4) * .8, rz: D.bosse(e.d, 4) * .2 }],
  parties: { prise: part((f) => { f.boite(1.2, .8, .9, { y: -.4, couleur: K.brique }); f.boite(1.25, .2, .95, { y: -.1, couleur: K.or, trait: false }); }, [{ x: 3.4, y: .2, z: .5 }]) },
  anime: (e, t) => { const k = D.bosse(e.d, 4); return { prise: { vu: k > .25, y: k * 3.6, x: -k * .8, rz: sin(t * 6) * .2 * k } }; },
  fabrique(f) { f.boite(2.6, 1, 2.4, { couleur: '$3' }); f.cylindre(.7, .6, 1.1, { x: -1.9, z: .8, cotes: 7, couleur: K.metal }); f.tore(1.3, .12, { x: 3.4, y: .1, z: .5, cotes: 10, tube: 3, couleur: K.blanc, trait: false }); } });
DEF('photographe', { couleurs: [K.ardoise, K.brun, K.blanc], vit: true, duree: 1.5, son: 'clic',
  ancrages: { habitants: [{ x: -.9, y: 0, z: -.3, h: 4, qui: 'bonhomme-neige' }] }, peuple: (e) => [{ rz: D.bosse(e.d, 1) * -.12 }],
  parties: { flash: part((f) => f.sphere(.55, { cotes: 7, etages: 4, couleur: '$3', lueur: 1, trait: false }), [{ x: 1.2, y: 4.1, z: .5 }]) },
  anime: (e) => ({ flash: { vu: e.d < 1.2, ech: D.bosse(e.d, 1.2) * 1.8 } }),
  fabrique(f) { for (const [x, z] of [[.5, -.4], [1.9, -.4], [1.2, 1]]) f.barre([x, 0, z], [1.2, 2.4, 0], .1, { couleur: '$2', cotes: 4 }); f.boite(1.3, .9, .7, { x: 1.2, y: 2.4, couleur: '$1' }); f.cylindre(.3, .3, .5, { x: 1.2, y: 2.85, z: .55, axe: 'z', cotes: 8, couleur: K.metal }); } });
DEF('boulanger', { couleurs: [K.blanc, '#d58d3c', K.rouge], vit: true, duree: 2,
  ancrages: { habitants: [{ x: 0, y: 0, z: -.3, h: 4, qui: 'boulangere' }] }, peuple: (e, t) => [{ y: D.bosse(e.d, 2) * .8 + abs(sin(t * 1.4)) * .06 }],
  fabrique(f) { f.boite(2.6, 1, 1.2, { z: .9, couleur: K.brun }); f.boite(2.8, .2, 1.4, { y: 1, z: .9, couleur: '$3' }); for (const x of [-.7, .1, .8]) f.sphere(.42, { x, y: 1.55, z: .9, ex: .8, ez: 1.4, cotes: 6, etages: 4, couleur: '$2' }); } });
DEF('dormeur', { couleurs: [K.sapin, K.brun, K.bleu], vit: true, duree: 4, son: 'ronfle',
  ancrages: { habitants: [{ x: -.6, y: 1.5, z: -.2, h: 3.4, qui: 'lectrice' }] }, peuple: (e, t) => [{ rz: e.d < 4 ? 0 : .22 + sin(t * 1.3) * .04, y: e.d < 4 ? D.bosse(e.d, 1) * 1.2 : 0 }],
  parties: { zzz: part((f) => f.prisme([[-.45, .45], [.45, .45], [.45, .25], [-.1, -.25], [.45, -.25], [.45, -.45], [-.45, -.45], [-.45, -.25], [.1, .25], [-.45, .25]], .15, { couleur: K.ciel, trait: false }), [{ x: 1.2, y: 4.4 }, { x: 1.2, y: 4.4 }]) },
  anime: (e, t) => ({ zzz: [0, 1].map((i) => { const k = (t * .35 + i * .5) % 1; return { vu: e.d >= 4, y: k * 3, x: k * 1.6, ech: .4 + k * .8 }; }) }),
  fabrique(f) { f.boite(5, .4, 1.7, { y: 1.1, z: -.2, couleur: '$2' }); f.boite(5, 1.2, .3, { y: 1.9, z: -1.1, couleur: '$2' }); for (const x of [-2.2, 2.2]) f.boite(.35, 1.1, 1.4, { x, z: -.2, couleur: '$1' }); f.boite(.8, .5, 1, { x: 1.4, y: 1.5, couleur: '$3' }); } });
DEF('enfants', { ancrages: { habitants: [{ x: -0.6, y: 0, z: 0.2, h: 3.4, qui: 'jumeaux' }] }, peuple: (e, t) => [{ y: e.d < 5 ? abs(sin(t * 7)) * .8 : 0 }], couleurs: [K.rouge, K.jaune, K.teal], vit: true, duree: 5,
  parties: { cerf: part((f) => { f.prisme([[0, 1.4], [1, 0], [0, -1.8], [-1, 0]], .18, { couleur: '$2', souple: .2 }); f.boite(.12, 3.1, .2, { y: -1.75, couleur: '$1', trait: false }); f.boite(1.9, .12, .2, { couleur: '$1', trait: false }); for (let i = 0; i < 3; i++) f.prisme([[-.45, .25], [0, 0], [-.45, -.25]], .1, { x: .2 - i * .1, y: -2.3 - i * .7, couleur: i % 2 ? '$1' : '$3' }); f.barre([0, 0, 0], [-3, -6, 0], .04, { couleur: K.blanc, cotes: 4, trait: false }); }, [{ x: 2.6, y: 8 }]) },
  anime: (e, t) => ({ cerf: { rz: sin(t * 1.7) * .15, x: sin(t * .8) * .7 + (e.d < 5 ? sin(PI * e.d / 5) * 7 : 0), y: sin(t * 1.2) * .4 } }),
  fabrique(f) { f.cylindre(.5, .5, .5, { x: 1.4, z: .8, axe: 'z', cotes: 9, couleur: '$3' }); f.boite(1.4, .5, .9, { x: -2, z: .4, couleur: '$1' }); } });

/* le chat du grenier, couché sur son coussin : respire, remue la queue, ouvre un œil quand ça bouge */
DEF('chat', { dims: [9, 7, 6], couleurs: ['#f2943c', K.blanc, '#7b5bb5'], vit: true, duree: 4, son: 'ronron',
  parties: { queue: part((f) => f.tube([[0, 0, 0], [-1.4, .1, .9], [-.6, .2, 2.6], [1.4, .25, 2.9]], .55, { r2: .42, cotes: 6, couleur: '$1' }), [{ x: -2.6, y: 2 }]),
    tete: part((f) => { f.sphere(1.7, { cotes: 10, etages: 6, couleur: '$1' }); for (const s of [-1, 1]) f.cylindre(.7, 0, 1.3, { x: s * 1, y: 1.1, rz: -s * .3, cotes: 4, couleur: '$1' }); f.sphere(.75, { y: -.5, z: 1.25, ez: .6, cotes: 8, etages: 4, couleur: '$2', trait: false }); f.sphere(.18, { y: -.2, z: 1.75, cotes: 5, etages: 3, couleur: K.rose }); for (const s of [-1, 1]) { f.boite(.6, .13, .08, { x: s * .65, y: .3, z: 1.58, couleur: K.nuit, trait: false }); for (let k = 0; k < 2; k++) f.boite(1.2, .05, .05, { x: s * 1.45, y: -.45 - k * .3, z: 1.45, rz: s * (k ? -.18 : .06), couleur: K.blanc, trait: false, menu: true }); } }, [{ x: 3.3, y: 3.5, z: 1.3 }]),
    oeil: part((f) => { f.cylindre(.34, .34, .1, { axe: 'z', cotes: 8, couleur: '#d8f25a', trait: false }); f.cylindre(.11, .11, .06, { z: .08, axe: 'z', cotes: 5, couleur: K.nuit, trait: false }); }, [{ x: 3.95, y: 3.8, z: 2.95 }]) },
  anime: (e, t) => ({ queue: { ry: sin(t * (e.d < 4 ? 5 : .7)) * (e.d < 4 ? .5 : .15) }, tete: { rz: sin(t * .9) * .03, y: sin(t * 1.4) * .08 }, oeil: { vu: e.d < 4 || (t % 11) < 1.4 } }),
  fabrique(f) { f.sphere(4.3, { y: .7, ex: 1.05, ey: .28, ez: .85, cotes: 12, etages: 5, couleur: '$3' }); f.sphere(2.3, { x: -.4, y: 2.7, ex: 1.4, cotes: 11, etages: 6, couleur: '$1' }); [2.05, 2.29, 2.24].forEach((r, i) => f.tore(r, .1, { x: -1.9 + i * 1.1, y: 2.7, axe: 'x', arc: [PI * .55, PI * 1.45], cotes: 10, tube: 3, couleur: '$1*0.72', trait: false, menu: true })); for (const s of [-.9, .9]) f.sphere(.65, { x: 2.6, y: 1.8, z: 1.4 + s, ex: 1.4, ey: .7, cotes: 7, etages: 4, couleur: '$2' }); } });

/* les figurines seules, pour composer des petites scènes : 'hab-<nom de gr-images.json>' (pas dans la caisse) */
for (const qui of ['chef-gare', 'controleuse', 'mecanicien', 'garde-barriere', 'dame-valises', 'explorateur', 'contrebassiste', 'pecheur', 'boulangere', 'facteur', 'astronome', 'mariee', 'scaphandrier', 'fermiere-oie', 'jumeaux', 'magicien', 'peintre', 'cycliste', 'papillons', 'ecoliere', 'cuisinier', 'sculptrice', 'ramoneur', 'ballons', 'lectrice', 'alpiniste', 'bonhomme-neige', 'chien-imper', 'souris-diplomate', 'fantome']) {
  const valises = qui === 'dame-valises';
  DEF('hab-' + qui, { dims: [3, 3, 4], couleurs: [K.rouge, K.teal, K.brun], vit: true, duree: 3,
    ancrages: { habitants: [{ x: 0, y: 0, z: 0, h: 4.4, qui }] },
    peuple: qui === 'fantome' ? (e, t) => [{ y: .6 + sin(t * 1.3) * .5 }] : valises ? (e, t) => [{ y: abs(sin(t * 5)) * .5, rz: sin(t * 5) * .08 }] : (e, t) => [{ y: e.d < 3 ? abs(sin(t * 8)) * .6 : 0, rz: sin(t * .8) * .025 }],
    fabrique(f) { if (!valises) { f.boite(.3, .2, .3, { y: -.6, couleur: '$3', trait: false }); return; } for (const [x, z, c, ry] of [[-2.6, .6, '$1', .3], [-4.6, -.4, '$2', 1.1], [-7, .9, '$3', -.5]]) { f.boite(1.5, 1, .7, { x, z, ry, couleur: c }); f.boite(.6, .3, .2, { x, y: 1, z, ry, couleur: K.nuit, menu: true }); } } }); }

if (typeof module !== 'undefined') module.exports = GR;
})(typeof window !== 'undefined' ? window : globalThis);
