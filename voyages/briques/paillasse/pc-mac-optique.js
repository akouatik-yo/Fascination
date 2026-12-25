/* Paillasse & Compagnie · pc-mac-optique.js : les appareils d'optique en 3D. Ici le microscope droit, laiton et fonte noire, 37 cm.
 *
 *  GR.modele('pc-droit') et PC.machines.droit = { modele, prises: { idCommande: { piece, centre, axe, rayon, sens } }, oculaire: { p, axe, r }, animer(poser, etat) }
 *  Repère de la machine : y vers le haut, posée en y = 0 ; +z = le côté de la platine et du miroir, −z = la potence (là où l'on se tient) ; l'axe optique passe par x = 0, z = 0.
 *  Tout ce qui bouge est une `partie` ; PC.machines.droit.animer lit les commandes et rend la pose de chacune.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const LAITON = '#bd8f3c', LAITON2 = '#ad7e33', FONTE = '#38353b', FONTE2 = '#2a272d', ACIER = '#b7bcc0', NICKEL = '#c9ccca', NOIR = '#211e23';
const TH = 17 * PI / 180;                       /* inclinaison du tube, et demi-angle de la tourelle : l'objectif en place est d'aplomb */
const V0 = 24.6, DM = 6.4;                      /* sommet du cône des objectifs ; distance du sommet au plan où ils se vissent */
const PLAT = 13.9;                              /* dessus de la platine, au point */

/* ── formes ── */
/* profil arrondi [côté, haut] : rectangle de demi-largeur a, demi-hauteur b, coins de rayon r ; tourné dans le sens que veut f.balayage */
const profilRond = (a, b, r, n) => { n = n || 4; const L = [], coins = [[-1, 1, PI], [1, 1, PI / 2], [1, -1, 0], [-1, -1, -PI / 2]]; for (const [sx, sy, a0] of coins) for (let i = 0; i <= n; i++) { const t = a0 - i / n * PI / 2; L.push([sx * (a - r) + cos(t) * r, sy * (b - r) + sin(t) * r]); } L.push(L[0].slice()); return L; };
/* courbe douce par des points de contrôle [..., largeur] (Catmull-Rom) */
const courbe = (P, n) => { const S = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; S.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } S.push(P[P.length - 1].slice()); return S; };
/* barre coulée dans le plan (z, y) : points [z, y, demi-épaisseur dans le plan, demi-largeur en x] */
const coulee = (f, P, r, o) => { const n = P.length, rep = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let tz = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tz, ty) || 1; tz /= l; ty /= l; const h = p[2], w = p[3]; return [0, p[1], p[0], w, 0, 0, 0, -tz * h, ty * h]; }); f.balayage(rep, profilRond(1, 1, r || .3, 3), o); };
/* ruban posé à plat (x, z), dessous en y0 : points [x, z, demi-largeur, hauteur] */
const ruban = (f, P, y0, r, o) => { const n = P.length, rep = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; return [p[0], y0 + p[3] / 2, p[1], -tz * p[2], 0, tx * p[2], 0, p[3] / 2, 0]; }); f.balayage(rep, profilRond(1, 1, r || .3, 3), o); };
/* molette crantée, axe x, centrée ; r, épaisseur, dents */
const crantee = (f, r, e, n, o) => { o = o || {}; const c = o.couleur || LAITON, p = [], q = o.cotes || 40; if (r > 6) for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * PI * 2, k = [1, 1, .955, .955][i % 4]; p.push([cos(a) * r * k, sin(a) * r * k]); } else for (let i = 0; i < n * 2; i++) { const a = i / n * PI, k = i % 2 ? .95 : 1; p.push([cos(a) * r * k, sin(a) * r * k]); }
  f.groupe({ ry: PI / 2 }, () => { if (o.loin) { f.cylindre(r * .98, r * .98, e, { axe: 'z', cotes: 28, couleur: c, brille: .9 }); return; } f.prisme(p, e, { couleur: c, brille: .9 }); for (const s of o.face ? [o.face] : [1, -1]) f.groupe({ z: s * e / 2, ry: s < 0 ? PI : 0 }, () => { /* face tournée : gorge, bourrelet, creux, bouton */
    const P = o.menue ? [[r * .97, -.02], [r * .86, .14], [r * .52, .10], [r * .40, .22], [r * .16, .24], [0, .30]] : [[r * .985, -.02], [r * .93, .16], [r * .80, .20], [r * .76, .10], [r * .50, .10], [r * .46, .22], [r * .34, .26], [r * .30, .16], [r * .18, .18], [r * .15, .34], [0, .38]];
    f.tour(P, { rx: PI / 2, cotes: q, couleur: c, brille: .95, trait: false, doux: true, ouvert: true });
    if (!o.menue) { f.tore(r * .78, .035, { axe: 'z', z: .14, cotes: q, tube: 3, couleur: '#5a3d14', trait: false }); f.tore(r * .32, .03, { axe: 'z', z: .2, cotes: 24, tube: 3, couleur: '#5a3d14', trait: false }); } if (o.repere) f.sphere(r * .055, { x: 0, y: r * .63, z: .14, cotes: 8, couleur: '#5a3d14', trait: false }); }); }); };
/* anneau moleté fin autour de y */
const molete = (f, r, y, h, n, c, b) => { const p = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * PI * 2, k = i % 2 ? r * .965 : r; p.push([cos(a) * k, sin(a) * k]); } f.prisme(p, h, { axe: 'y', y, couleur: c, brille: b == null ? .9 : b }); };
const vis = (f, r, o) => f.groupe(o, () => { f.tour([[r, 0], [r, .12], [r * .8, .22], [0, .26]], { cotes: 20, couleur: o.teinte || LAITON, brille: .9 }); f.boite(r * 1.5, .03, r * .22, { y: .245, couleur: '#4a3312', trait: false }); });
/* autant de pans que l'œil en voit, pas plus : à 28 pans, l'écart au cercle est d'un tiers de point sur un tube de cent points de large */
/* G_.loin : la même pièce vue de l'autre bout de la salle (quelques pans, pas de petits détails, un point sur trois aux profils) */ const G_ = { loin: false }, clair = (p) => { if (!G_.loin || p.length < 5) return p; const q = p.filter((_, i) => i === 0 || i === p.length - 1 || i % 2 === 0); return q; };
const leger = (f) => { if (f._leger) return f; const g = Object.create(f), m = (o, r) => { const n = G_.loin ? (r < .7 ? 4 : r < 2 ? 6 : r < 5 ? 9 : 14) : r < .3 ? 8 : r < .7 ? 12 : r < 1.3 ? 14 : r < 2.6 ? 18 : r < 5 ? 24 : r < 9 ? 26 : 32; return Object.assign({}, o, { cotes: o && o.net ? o.net : Math.min(o && o.cotes || 12, n) }); }; g._leger = true;
  g.tour = (p, o) => { if (G_.loin && o && o.menu) return g; f.tour(clair(p), m(o, Math.max(...p.map((q) => q[0])))); return g; }; g.cylindre = (a, b, h, o) => { f.cylindre(a, b, h, m(o, Math.max(a, b))); return g; }; g.sphere = (r, o) => { f.sphere(r, m(Object.assign({}, o, { etages: Math.max(4, Math.round(Math.min(o && o.cotes || 12, r < .7 ? 10 : 20) * .5)) }), r)); return g; }; g.boite = (l, h, e, o) => { if (G_.loin) { if (o && o.menu || Math.max(l, h, e) < 1) return g; o = Object.assign({}, o, { biseau: 0 }); } f.boite(l, h, e, o); return g; }; g.prisme = (p, h, o) => { if (G_.loin && p.length > 20) { const k = Math.ceil(p.length / 12); p = p.filter((_, i) => i % k === 0); } f.prisme(p, h, o); return g; }; g.face = (p, o) => { if (!(G_.loin && o && o.menu)) f.face(p, o); return g; }; g.balayage = (L, p, o) => { if (G_.loin && L.length > 5) L = L.filter((_, i) => i === 0 || i === L.length - 1 || i % 2 === 0); f.balayage(L, p, o); return g; };
  g.tore = (R_, r, o) => { if (G_.loin && r < .2) return g; const q = m(o, R_); if (r < .16) q.tube = 3; else if (!(q.tube < 6)) q.tube = 6; f.tore(R_, r, q); return g; }; g.tube = (p, r, o) => { f.tube(p, r, m(o, r * 1.0)); return g; }; return g; };
const mou = (fn) => (f, o) => { f.lisse(true); fn(leger(f), o); };

/* ── les parties ── */
const corps = mou((f) => {
  /* pied en fer à cheval : deux branches qui s'ouvrent vers l'avant, talon à l'arrière */
  const demi = [], K = 8; for (let i = 0; i <= K; i++) { const a = PI - i / K * PI / 2; demi.push([sin(a) * 5.0, -5.2 + cos(a) * 3.6, 2.35, 2.7]); } demi.push([5.35, -3.0, 2.25, 2.55], [5.75, 0, 2.05, 2.3], [6.15, 3.4, 1.9, 2.05], [6.5, 6.6, 1.8, 1.95], [6.75, 8.6, 1.8, 2.0]);
  const tout = demi.slice(1).reverse().map((p) => [-p[0], p[1], p[2], p[3]]).concat(demi); ruban(f, tout, .45, .34, { couleur: FONTE, brille: .42 });
  /* bouts de pied : blocs plus hauts, comme de vrais patins */
  f.miroir('x', () => { f.boite(4.0, 2.75, 3.4, { x: 6.85, y: 0, z: 9.6, biseau: .42, l2: 3.7, p2: 3.0, couleur: FONTE, brille: .42 }); f.boite(3.4, .5, 3.4, { x: 4.3, y: 0, z: -6.6, biseau: .15, couleur: FONTE2 }); });
  /* le talon monte et devient la colonne */
  coulee(f, courbe([[-6.6, 1.2, 4.0, 4.1], [-6.7, 2.7, 3.5, 3.7], [-6.9, 4.6, 2.75, 2.9], [-7.1, 7.0, 2.35, 2.45], [-7.3, 9.4, 2.3, 2.35], [-7.5, 10.6, 2.35, 2.35]], 3), .42, { couleur: FONTE, brille: .42 });
  /* charnière : gros tourillon et ses deux disques de laiton */
  f.cylindre(2.55, 2.55, 5.1, { axe: 'x', y: 9.9, z: -7.4, cotes: 34, couleur: FONTE, brille: .42 });
  f.miroir('x', () => { f.tour([[1.75, 0], [1.75, .28], [1.5, .46], [1.05, .46], [.95, .34], [.55, .34], [.5, .62], [0, .66]], { rz: -PI / 2, x: 2.55, y: 9.9, z: -7.4, cotes: 34, couleur: LAITON, brille: .95 }); f.boite(.06, 1.2, .18, { x: 3.2, y: 9.3, z: -7.4, couleur: '#5a3d14', trait: false }); });
  /* la potence : un grand C de fonte */
  coulee(f, courbe([[-7.4, 9.6, 1.95, 1.75], [-8.6, 12.0, 1.9, 1.65], [-10.2, 15.0, 1.85, 1.55], [-11.3, 18.4, 1.85, 1.5], [-11.4, 21.8, 1.9, 1.5], [-10.4, 24.8, 1.95, 1.55], [-8.6, 27.0, 1.85, 1.6], [-6.6, 28.1, 1.6, 1.6], [-5.2, 28.5, 1.35, 1.6]], 4), .42, { couleur: FONTE, brille: .42 });
  /* glissière de la platine, devant la colonne */
  f.boite(3.2, 8.4, 1.5, { y: 6.3, z: -4.5, biseau: .25, couleur: FONTE2, brille: .36 }); f.boite(1.5, 8.2, .8, { y: 6.4, z: -3.6, biseau: .12, couleur: LAITON2, brille: .85 }); for (let i = 0; i < 11; i++) f.boite(1.1, .22, .3, { y: 6.7 + i * .7, z: -3.2, couleur: '#5a3d14', trait: false, menu: true });
  /* le bras du miroir */
  f.tube([[0, 4.9, -5], [0, 4.7, -2.6], [0, 4.5, -.4]], .62, { cotes: 20, couleur: LAITON2, brille: .85 });
  /* tout ce qui suit est penché avec le tube : +y = le long du tube, depuis le sommet du cône */
  f.groupe({ y: V0, rx: -TH }, () => { const b = -DM * cos(TH);
    /* joue fixe de la tourelle, col, tube */
    f.tour([[3.0, b + .95], [3.0, b + 1.35], [2.75, b + 1.75], [2.3, b + 1.95], [2.3, b + 2.5], [2.55, b + 2.5], [2.55, b + 3.0], [2.35, b + 3.0]], { cotes: 42, couleur: LAITON2, brille: .9 });
    f.tour([[2.35, b + 3.0], [2.35, b + 10.6]], { cotes: 42, couleur: LAITON, brille: 1, ouvert: true });
    f.tour([[2.35, b + 10.4], [2.62, b + 10.4], [2.68, b + 10.62], [2.62, b + 10.95], [2.3, b + 11.05], [2.18, b + 11.3]], { cotes: 42, couleur: LAITON2, brille: 1 });
    f.tour([[2.18, b + 11.0], [2.18, b + 14.6]], { cotes: 42, couleur: LAITON, brille: 1, ouvert: true }); f.tour([[2.2, b + 14.5], [2.42, b + 14.5], [2.46, b + 14.75], [2.42, b + 15.0], [1.9, b + 15.15]], { cotes: 42, couleur: LAITON2, brille: 1 });
    for (const y of [b + 3.5, b + 10.0, b + 11.7, b + 14.1]) f.tore(y > b + 11 ? 2.185 : 2.355, .028, { y, cotes: 42, tube: 3, couleur: '#6a4818', trait: false });
    /* crémaillère : la queue d'aronde entre la potence et le tube */
    f.boite(2.5, 10.2, 1.5, { y: b + 3.2, z: -2.75, biseau: .22, couleur: LAITON2, brille: .85 }); f.boite(1.7, 9.6, .9, { y: b + 3.5, z: -3.6, biseau: .12, couleur: LAITON, brille: .85 }); f.boite(3.0, 5.4, 1.7, { y: b + 5.6, z: -4.2, biseau: .35, couleur: FONTE, brille: .42 });
    /* boîte de l'analyseur : une fente dans le col */
    f.boite(3.3, .85, 2.1, { y: b + 2.9 - 1.0, z: .75, biseau: .12, couleur: LAITON2, brille: .85 }); });
  /* supports des molettes */
  f.cylindre(.95, .95, 5.0, { axe: 'x', y: 26.6, z: -8.4, cotes: 28, couleur: LAITON2, brille: .9 }); f.cylindre(.62, .62, 5.0, { axe: 'x', y: 20.4, z: -11.2, cotes: 24, couleur: LAITON2, brille: .9 });
  f.miroir('x', () => { f.tour([[1.25, 0], [1.25, .3], [1.0, .5], [.75, .55]], { rz: -PI / 2, x: 1.55, y: 20.4, z: -11.2, cotes: 32, couleur: LAITON, brille: .9 }); f.tour([[1.6, 0], [1.6, .3], [1.25, .55], [.9, .6]], { rz: -PI / 2, x: 1.6, y: 26.6, z: -8.4, cotes: 32, couleur: LAITON, brille: .9 }); });
});

const objectif = (f, i) => { const [anneau, L, r1] = [['#c8402f', 2.75, 1.0], ['#e0b52c', 4.0, .92], ['#3a74c4', 4.62, .92], ['#ecebe4', 4.66, .92]][i], y = -DM; /* dessiné vers le bas depuis le plan de vissage */
  f.tour([[.72, y + .5], [1.02, y + .5], [1.02, y - .12], [.95, y - .2]].reverse(), { cotes: 24, couleur: LAITON, brille: .9 });
  f.tour([[1.14, y - .62], [1.14, y - .12]], { cotes: 24, couleur: NICKEL, brille: .85, ouvert: true });
  const bas = y - L, c1 = y - .62; f.tour([[.30, bas], [.46, bas + .06], [.52, bas + .28], [.60, bas + .30], [r1 * .80, bas + .85], [r1 * .86, bas + .88], [r1 * .86, bas + 1.18], [r1, bas + 1.24], [r1, c1 - .5 > bas + 1.24 ? c1 - .5 : bas + 1.3], [r1, c1 + .02]], { cotes: 24, couleur: ACIER, brille: .9 });
  f.tour([[r1 + .015, bas + 1.42], [r1 + .015, bas + 1.42 + (L > 3 ? .42 : .3)]], { cotes: 24, couleur: anneau, brille: .3, ouvert: true, trait: false });
  if (L > 3) f.tore(r1 + .005, .022, { y: bas + 2.2, cotes: 24, tube: 3, couleur: '#6a7074', trait: false });
  f.sphere(.27, { y: bas + .05, ey: .4, cotes: 16, couleur: '#5f93b8', brille: .5, trait: false }); };
const revolver = mou((f) => { const b = -DM * cos(TH); /* la calotte tournante, et ses quatre objectifs en éventail */
  f.tour([[.0, b - .38], [1.2, b - .34], [2.7, b + .02], [3.18, b + .32], [3.18, b + .42]], { cotes: 42, couleur: ACIER, brille: .85 }); molete(f, 3.32, b + .40, .52, 46, ACIER, .85); f.tour([[3.1, b + .92], [2.9, b + 1.0], [0, b + 1.0]], { cotes: 42, couleur: LAITON2, brille: .85 });
  f.tour([[0, b - .75], [.45, b - .7], [.62, b - .5], [.62, b - .3]], { cotes: 28, couleur: LAITON, brille: .9 });
  for (let i = 0; i < 4; i++) f.groupe({ ry: i * PI / 2 }, () => f.groupe({ rx: TH }, () => objectif(f, i))); });

const oculaire = mou((f) => { /* origine : haut du tube ; +y vers l'œil */
  f.tour([[1.62, -.1], [1.62, 1.5]], { cotes: 38, couleur: LAITON, brille: 1, ouvert: true }); molete(f, 1.86, 1.4, .8, 40, LAITON2, .95); f.tour([[1.86, 2.2], [1.72, 2.36], [1.66, 2.36]], { cotes: 38, couleur: LAITON, brille: .95 });
  f.tour([[1.66, 2.3], [1.70, 5.0], [1.86, 5.35], [1.98, 5.6], [1.98, 5.9], [1.82, 6.05], [1.50, 6.0], [1.34, 5.7], [1.28, 5.35], [0, 5.32]], { net: 36, couleur: NOIR, brille: .5 }); f.tore(1.71, .03, { y: 3.4, cotes: 38, tube: 3, couleur: LAITON, brille: .9, trait: false }); f.sphere(.12, { y: 1.8, z: 1.84, cotes: 10, couleur: '#5a3d14', trait: false }); });
const OCU = { y: -DM * cos(TH) + 15.1, r: 1.27, haut: 5.42 };

const platine = mou((f) => { /* origine : centre du dessus */
  f.boite(13.2, 1.0, 11.6, { y: -1.0, z: .5, biseau: .16, couleur: FONTE2, brille: .34 }); f.boite(13.3, .28, 11.7, { y: -.66, z: .5, couleur: '#4b474e', trait: false });
  f.tour([[1.25, .012], [1.55, .012]], { cotes: 32, couleur: '#8d8890', trait: false, ouvert: true }); f.tour([[0, .008], [1.25, .008]], { cotes: 32, couleur: '#171519', trait: false, ouvert: true });
  /* console vers la glissière */
  f.boite(4.4, 1.5, 4.2, { y: -2.4, z: -3.6, biseau: .3, p2: 4.8, couleur: FONTE2, brille: .34 }); f.boite(3.7, 2.6, 1.0, { y: -4.2, z: -3.2, biseau: .2, couleur: FONTE2, brille: .34 });
  /* chariot : la crémaillère de laiton sur le bord droit */
  f.boite(.75, .42, 9.6, { x: 6.1, y: .0, z: .5, biseau: .08, couleur: LAITON, brille: .85 }); for (let i = 0; i < 14; i++) f.boite(.3, .1, .22, { x: 5.72, y: .36, z: -3.8 + i * .63, couleur: '#5a3d14', trait: false, menu: true });
  f.boite(1.5, 1.5, 1.5, { x: 6.5, y: -1.25, z: 3.6, biseau: .2, couleur: LAITON2, brille: .85 });
  vis(f, .42, { x: -5.4, y: 0, z: 5.2, teinte: ACIER }); vis(f, .42, { x: 5.1, y: 0, z: -4.5, teinte: ACIER }); vis(f, .42, { x: -5.4, y: 0, z: -4.4, teinte: ACIER }); });
/* les valets suivent la platine ; la lame glisse dessous (elle est en vrai verre : voir plus bas) */
const valets = mou((f) => { for (const s of [-1, 1]) f.groupe({ x: s * 2.95, z: -2.9 }, () => { f.tour([[.62, 0], [.62, .5], [.48, .62], [.48, .95], [.72, 1.0], [.72, 1.5], [.55, 1.65], [0, 1.68]], { cotes: 32, couleur: NICKEL, brille: .9 });
    f.groupe({ ry: s * -.10 }, () => f.balayage(courbe([[0, .62], [.9, .66], [2.0, .5], [3.0, .27], [3.7, .22], [4.2, .4]], 2).map(([z, y]) => [0, y, z, -.42 + z * .035, 0, 0, 0, .055, 0]), profilRond(1, 1, .5, 2), { couleur: ACIER, brille: .85 })); }); });

const condenseur = mou((f) => { /* origine : dessous de la platine au plus haut, sur l'axe */
  f.tour([[1.9, -3.35], [2.35, -3.3], [2.35, -2.75], [2.05, -2.7], [2.05, -2.35], [2.5, -2.3], [2.5, -1.7], [2.2, -1.62], [2.2, -1.25], [1.7, -.95], [1.25, -.35], [1.05, -.3], [0, -.28]], { cotes: 38, couleur: FONTE2, brille: .5 });
  f.tore(2.36, .05, { y: -3.02, cotes: 38, tube: 5, couleur: LAITON, brille: .9, trait: false }); f.tore(2.51, .05, { y: -2.0, cotes: 38, tube: 5, couleur: LAITON, brille: .9, trait: false }); f.boite(2.2, 1.1, 2.6, { y: -2.5, z: -2.9, biseau: .2, couleur: FONTE2, brille: .36 }); });
const levierIris = mou((f) => { f.tour([[2.42, -.13], [2.62, -.13], [2.62, .13], [2.42, .13]], { cotes: 38, couleur: LAITON, brille: .9 }); f.tube([[0, 0, 2.5], [0, 0, 4.5]], .13, { cotes: 12, couleur: NICKEL, brille: .85 }); f.sphere(.36, { z: 4.75, cotes: 20, couleur: NOIR, brille: .6 }); });
const tourelle = mou((f) => { /* disque des anneaux : six places */
  molete(f, 3.0, -.36, .72, 34, FONTE2, .45); f.tour([[2.9, .36], [2.7, .42], [0, .42]], { cotes: 32, couleur: FONTE2, brille: .4 }); f.tour([[0, -.42], [2.7, -.42], [2.9, -.36]], { cotes: 32, couleur: FONTE2, brille: .4 });
  const c = ['#f2ecd8', '#e0b52c', '#3a74c4', '#ecebe4', '#141216', '#c8402f']; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; f.sphere(.30, { x: sin(a) * 2.98, z: cos(a) * 2.98, cotes: 14, ey: .8, couleur: c[i], brille: .3, trait: false }); } f.tour([[.5, .42], [.5, .6], [.3, .7], [0, .72]], { cotes: 24, couleur: LAITON, brille: .9 }); });
const polariseur = mou((f) => { f.tore(1.55, .22, { x: 0, z: 2.9, cotes: 30, tube: 6, couleur: LAITON, brille: .9 }); f.tour([[0, -.05], [1.45, -.05], [1.45, .05], [0, .05]], { z: 2.9, cotes: 30, couleur: '#6c6a78', brille: .55, trait: false }); f.cylindre(.34, .34, .9, { y: -.45, cotes: 20, couleur: LAITON2, brille: .9 }); f.tube([[0, 0, .2], [0, 0, 1.4]], .16, { cotes: 12, couleur: LAITON2, brille: .9 }); f.tube([[0, 0, 4.5], [0, 0, 5.3]], .15, { cotes: 12, couleur: LAITON2, brille: .9 }); f.sphere(.3, { z: 5.5, cotes: 16, couleur: LAITON, brille: .95 }); });
const analyseur = mou((f) => { f.boite(3.6, .42, 1.5, { x: -1.8, y: -.21, biseau: .1, couleur: LAITON, brille: .85 }); f.cylindre(.16, .16, .7, { axe: 'x', x: -3.8, cotes: 12, couleur: LAITON2, brille: .9 }); });
const analyseurBouton = mou((f) => crantee(f, .72, .55, 18, { repere: 1, face: -1, menue: 1, cotes: 24 }));
const miroir = mou((f) => { /* origine : centre, face vers +y (penché par la pose) */
  f.tour([[2.75, -.42], [3.0, -.3], [3.05, .1], [2.9, .34], [2.62, .36], [2.55, .2]], { cotes: 42, couleur: LAITON, brille: .95, ouvert: true }); f.tour([[0, -.45], [2.75, -.42]], { cotes: 42, couleur: LAITON2, brille: .85, ouvert: true, trait: false });
  f.tour([[2.56, .2], [0, .2]], { cotes: 42, couleur: '#a9c3cc', trait: false, ouvert: true });
  /* reflets dessinés sur la glace */ const q = (x0, x1, c) => f.face([[x0 - .9, .215, 1.75], [x1 - .9, .215, 1.75], [x1 + .9, .215, -1.75], [x0 + .9, .215, -1.75]], { couleur: c, trait: false, lueur: 0 }); q(-.95, .05, '#f6fafa'); q(.35, .65, '#f6fafa');
  f.miroir('x', () => vis(f, .5, { x: 3.05, rz: -PI / 2 })); });
const fourche = mou((f) => { const P = []; for (let i = 0; i <= 20; i++) { const a = -PI / 2 + i / 20 * PI; P.push([sin(a) * 3.35, -cos(a) * 3.35, 0]); } f.tube(P, .26, { cotes: 14, couleur: LAITON2, brille: .9 }); f.sphere(.62, { y: -3.35, cotes: 20, couleur: LAITON, brille: .95 }); });

const mMacro = mou((f) => { for (const s of [-1, 1]) f.groupe({ x: s * 3.15 }, () => crantee(f, 3.0, 1.35, 44, s < 0 ? { repere: 1, face: -1 } : { loin: 1 })); f.miroir('x', () => { f.cylindre(.7, .7, 1.4, { axe: 'x', x: 2.2, cotes: 28, couleur: LAITON2, brille: .9 }); }); });
const mMicro = mou((f) => { for (const s of [-1, 1]) f.groupe({ x: s * 3.2 }, () => crantee(f, 1.75, 1.25, 30, s < 0 ? { repere: 1, face: -1, cotes: 32 } : { loin: 1 })); f.miroir('x', () => { f.cylindre(.45, .45, 1.6, { axe: 'x', x: 2.1, cotes: 24, couleur: LAITON2, brille: .9 }); }); });
const mCond = mou((f) => { crantee(f, 1.35, 1.0, 26, { repere: 1, face: -1, menue: 1, cotes: 28 }); f.cylindre(.36, .36, 1.4, { axe: 'x', x: .9, cotes: 20, couleur: LAITON2, brille: .9 }); });
const mPlat = mou((f) => { crantee(f, .95, 1.5, 20, { repere: 1, face: 1, menue: 1, cotes: 24 }); f.cylindre(.3, .3, 1.6, { axe: 'x', x: -1.2, cotes: 20, couleur: ACIER, brille: .9 }); });

/* la petite lampe de microscopiste, devant le miroir */
const LAMPE = { x: 3.4, z: 16.2 };
const lampe = mou((f) => { f.tour([[3.0, 0], [3.05, .35], [2.8, .6], [2.2, .75], [1.2, 1.05], [.62, 1.5], [.52, 2.2]], { cotes: 38, couleur: LAITON, brille: .95 }); f.cylindre(.42, .42, 3.6, { y: 1.8, cotes: 28, couleur: LAITON2, brille: .95 }); molete(f, .85, 4.4, .55, 26, LAITON, .9); });
const lampeTete = mou((f) => { /* origine : rotule ; l'avant éclaire vers +z */
  f.tour([[0, -2.62], [.42, -2.58], [.82, -2.48], [1.2, -2.3], [1.54, -2.04], [1.8, -1.72], [1.95, -1.36], [2.0, -.98], [2.0, 1.3], [1.85, 1.5]], { rx: PI / 2, cotes: 38, couleur: '#2f5a4c', brille: .55 }); for (const z of [-1.0, -.4, .2]) f.tore(2.0, .05, { axe: 'z', z, cotes: 32, tube: 3, couleur: '#1f3d34', trait: false });
  f.tour([[1.75, 1.4], [2.1, 1.45], [2.15, 1.9], [1.9, 2.15], [1.6, 2.15], [1.5, 1.95]], { rx: PI / 2, cotes: 38, couleur: LAITON, brille: .95 }); f.cylindre(.35, .35, .7, { y: 1.95, cotes: 18, couleur: LAITON2, brille: .9 }); f.sphere(.5, { y: 2.8, cotes: 18, couleur: LAITON, brille: .95 }); });
const lampeVerre = mou((f) => { f.tour([[1.56, 0], [1.1, .22], [.5, .34], [0, .36]], { rx: PI / 2, cotes: 32, couleur: '#fff2c4', lueur: 1, trait: false, ouvert: true }); });
const irisChamp = mou((f) => { f.tour([[2.1, -.18], [2.32, -.18], [2.32, .18], [2.1, .18]], { rx: PI / 2, cotes: 32, couleur: LAITON2, brille: .9 }); f.tube([[0, 2.25, 0], [0, 3.5, 0]], .13, { cotes: 12, couleur: NICKEL, brille: .85 }); f.sphere(.36, { y: 3.75, cotes: 18, couleur: NOIR, brille: .6 }); });
const filtre = mou((f) => { f.tore(1.75, .16, { axe: 'z', y: 2.4, cotes: 38, tube: 8, couleur: LAITON, brille: .9 }); f.cylindre(.26, .26, .5, { axe: 'z', cotes: 16, couleur: LAITON2, brille: .9 }); f.tube([[0, .2, 0], [0, .75, 0]], .14, { cotes: 10, couleur: LAITON2, brille: .9 }); f.sphere(.26, { y: 4.35, cotes: 14, couleur: LAITON, brille: .95 }); });
const bouton = mou((f) => { f.groupe({ rz: PI / 2 }, () => crantee(f, .95, .7, 20, { repere: 1, face: 1, menue: 1, cotes: 24 })); });

const lisse = (fn) => (f, o) => fn(f, o);
const parties = {}, partie = (nom, fabrique, pose) => { parties[nom] = { genre: 'commande', fabrique: lisse(fabrique), poses: [pose || {}] }; };
partie('corps', corps); partie('revolver', revolver, { y: V0, rx: -TH }); { const p = { y: V0 - 3.72 * cos(TH) + .75 * sin(TH), z: 3.72 * sin(TH) + .75 * cos(TH), rx: -TH }; partie('analyseur', analyseur, p); partie('analyseurBouton', analyseurBouton, Object.assign({ x: -4.35 }, p)); }
{ const c = GR.matrice({ y: V0, rx: -TH }), d = OCU.y; partie('oculaire', oculaire, { x: 0, y: c[7] + c[5] * d, z: c[11] + c[9] * d, rx: -TH }); }
partie('platine', platine, { y: PLAT }); partie('valets', valets, { y: PLAT }); partie('condenseur', condenseur, { y: PLAT - 1.1 }); partie('ouverture', levierIris, { y: PLAT - 1.1 - 2.02 }); partie('tourelle', tourelle, { x: -1.7, y: PLAT - 5.05, z: 1.2 }); partie('polariseur', polariseur, { x: 2.9, y: PLAT - 5.95, z: -1.6 });
partie('fourche', fourche, { y: 5.15, z: 1.0 }); partie('miroir', miroir, { y: 5.15, z: 1.0, rx: .62 }); partie('macro', mMacro, { y: 26.6, z: -8.4 }); partie('micro', mMicro, { y: 20.4, z: -11.2 }); partie('molCondenseur', mCond, { x: -2.55, y: 8.1, z: -3.9 });
partie('platineX', mPlat, { x: 8.9, y: PLAT - .5, z: 3.1 }); partie('platineY', mPlat, { x: 8.3, y: PLAT - 2.5, z: 4.3 });
const TETE = { x: LAMPE.x, y: 6.4, z: LAMPE.z }, versMiroir = Math.atan2(-LAMPE.x, 1.0 - LAMPE.z), penche = .10; const T0 = { x: TETE.x, y: TETE.y, z: TETE.z, ry: versMiroir, rx: penche }, surTete = (d) => { const m = GR.composer(GR.matrice(T0), GR.matrice(d)); return { x: m[3], y: m[7], z: m[11], ry: versMiroir, rx: penche }; };
partie('pied', lampe, { x: LAMPE.x, z: LAMPE.z }); partie('tete', lampeTete, T0); partie('verre', lampeVerre, surTete({ z: 1.95 })); partie('champ', irisChamp, surTete({ z: 1.1 })); partie('filtreJour', filtre, surTete({ x: 0, y: -2.4, z: 2.75 })); partie('lampe', bouton, { x: LAMPE.x - 2.0, y: 1.55, z: LAMPE.z - .1 });

GR.modele('pc-droit', { nom: 'droit', famille: 'optique', taille: [16, 38, 24], couleurs: [], parties, fabrique(f) { f.boite(.1, .02, .1, { y: .01, couleur: '#7a5030', trait: false }); } });

/* ── ce que chaque commande fait bouger ──  c[id].valeur() ; poser(partie, pose) */
const MODES = ['clair', 'ph1', 'ph2', 'ph3', 'sombre', 'oblique'];
PC.machines = PC.machines || {}; PC.machines.crantee = crantee; PC.machines.outils = { profilRond, courbe, coulee, ruban, molete, vis, mou, crantee, G_ };
const D = PC.machines.droit = {
  modele: 'pc-droit', TH, PLAT, OCU, LAMPE, T0,
  /* centre et axe de chaque prise dans le repère de la machine ; rayon de saisie en cm */
  prises: { macro: { c: [-3.6, 26.6, -8.4], axe: [1, 0, 0], r: 3.2, sens: 1 }, micro: { c: [-3.6, 20.4, -11.2], axe: [1, 0, 0], r: 2.0, sens: 1 }, condenseur: { c: [-2.8, 8.1, -3.9], axe: [1, 0, 0], r: 1.6, sens: 1 }, platineX: { c: [8.9, PLAT - .5, 3.1], axe: [1, 0, 0], r: 1.3, sens: 1, suit: 'platine' }, platineY: { c: [8.3, PLAT - 2.5, 4.3], axe: [1, 0, 0], r: 1.3, sens: 1, suit: 'platine' },
    revolver: { c: [0, V0 - 7.6, 2.9], axe: [0, cos(TH), -sin(TH)], r: 3.6, tap: true }, ouverture: { c: [0, PLAT - 3.12, 4.6], pivot: [0, PLAT - 3.12, 0], axe: [0, 1, 0], r: 1.1 }, tourelle: { c: [-2.6, PLAT - 5.05, 2.6], pivot: [-1.7, PLAT - 5.05, 1.2], axe: [0, 1, 0], r: 2.4, tap: true }, champ: { c: [TETE.x, TETE.y + 3.7, TETE.z - 1.0], pivot: [TETE.x, TETE.y, TETE.z - 1.0], axe: [Math.sin(versMiroir), 0, Math.cos(versMiroir)], r: 1.1 },
    lampe: { c: [LAMPE.x - 2.0, 1.9, LAMPE.z], axe: [0, 1, 0], r: 1.5 }, filtreJour: { c: [TETE.x - .7, TETE.y, TETE.z - 2.9], r: 2.0, tap: true }, polariseur: { c: [2.0, PLAT - 5.95, 1.6], r: 1.6, tap: true }, analyseur: { c: [-4.9, V0 - 3.4, 1.9], axe: [1, 0, 0], r: 1.2 }, huile: { c: [9.5, 3.4, 13.5], r: 2.4, tap: true }, reticule: { c: [0, V0 + 9.2, -2.9], r: 2.0, tap: true } },
  /* e : état lissé (0..1) des pièces qui basculent */
  animer(c, S, e, poser) { const v = (id) => c[id].valeur();
    const h = (S.macro + S.micro - 8000) / 10000; D.hauteur = h; const mt = { y: h };                                  /* 10 000 µm = 1 cm : l'échelle est vraie */
    poser('macro', { rx: -v('macro') / 2000 * PI * 2 }); poser('micro', { rx: -v('micro') / 100 * PI * 2 }); poser('revolver', { ry: -c.revolver.tour() * PI / 2 }); for (const p of ['platine', 'valets']) poser(p, mt);
    poser('platineX', { y: h, rx: v('platineX') * PI * 2 }); poser('platineY', { y: h, rx: v('platineY') * PI * 2 }); const k = (S.condH - 1) * .75; poser('condenseur', { y: k }); poser('ouverture', { y: k, ry: (v('ouverture') - .5) * 2.1 + .15 }); poser('molCondenseur', { rx: -S.condH / 1.4 * PI * 2 });
    poser('tourelle', { y: k * .6, ry: -e.tourelle * PI / 3 }); poser('polariseur', { ry: (1 - e.pol) * 1.75, x: 0 }); poser('analyseur', { x: (1 - e.pol) * -1.5 }); poser('analyseurBouton', { x: (1 - e.pol) * -1.5, rx: -S.polAng * PI / 180 }); poser('oculaire', { ry: e.ret * PI / 2 });
    poser('champ', { rz: (.5 - v('champ')) * 1.7 }); poser('filtreJour', { rz: (1 - e.jour) * -1.9 }); poser('lampe', { ry: -v('lampe') * 4.6 }); poser('verre', { ech: 1 }); },
  MODES,
};
})(typeof window !== 'undefined' ? window : globalThis);
