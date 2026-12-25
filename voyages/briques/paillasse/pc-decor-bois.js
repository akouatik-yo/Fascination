/* Paillasse & Compagnie · pc-decor-bois.js (D1) : l'enveloppe (sol, toit à chevrons, verrière en fer, charpente, galerie, couloir, table de chêne) et les meubles et objets de la colonne D1 du catalogue.
 *  Charger après pc-plan.js (et pc-piece.js) : remplace PC.PLAN.enveloppe et remplit PC.decor[id] = (f, v) => …
 *  Repère de chaque objet : posé sur y = 0, façade vers +z (l'ardoise est centrée sur son point d'accroche).
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, PL = PC.PLAN, D = PC.decor = PC.decor || {}, PI = Math.PI, T = (c, k) => GR.ton(c, k), cos = Math.cos, sin = Math.sin;
const LAITON = '#bd9552', LAITON2 = '#8f6d38', CUIVRE = '#b06c46', FONTE = '#3a373f', FER = '#73878f', FER2 = '#5d7079', CREME = '#ddd3ba', PAPIER = '#eadfc4', OS = '#e4dac0', PLATRE = '#ddd8ca', VERT = '#5f7a66';
const BOIS = '#a9774a', MIEL = '#bc8a54', BRUN = '#83573a', SOMBRE = '#674430', CHENE = '#b08050';
const coul = (id, v) => { const c = PL.modeles[id].couleurs; return c[(v || 0) % c.length]; };
const hz = (g) => GR.hasard(g);
const B = (f, l, h, p, c, o) => f.boite(l, h, p, Object.assign({ couleur: c }, o));
const pans = (n) => (n <= 6 ? n : Math.max(6, Math.round(n * .72)));
const C = (f, r1, r2, h, c, o) => f.cylindre(r1, r2, h, Object.assign({ couleur: c }, o, { cotes: pans((o && o.cotes) || 16) }));
const S = (f, r, c, o) => f.sphere(r, Object.assign({ couleur: c }, o, { cotes: pans((o && o.cotes) || 14), etages: o && o.etages ? Math.max(3, Math.round(o.etages * .75)) : undefined }));
const To = (f, prof, c, o) => f.tour(prof, Object.assign({ couleur: c }, o, { cotes: pans((o && o.cotes) || 18) }));
const Tu = (f, pts, r, c, o) => f.tube(pts, r, Object.assign({ couleur: c, cotes: 5 }, o));
/* panneau mouluré sur une façade : un cadre en creux sombre, un champ en relief */
const panneau = (f, x, y, z, l, h, c, m) => { B(f, l, h, .7, T(c, -.3), { x, y, z, trait: false }); B(f, l - 3, h - 3, 1.2, T(c, .1), { x, y: y + 1.5, z: z + .3, motif: m || 'boisy' }); };

/* ═════════ l'enveloppe ═════════ */
const X = 300, Z0 = -260, Z1 = 300, BAS = 226, FX = 148, K = .755, FY = 564;
const plafond = (x) => (x < FX ? BAS + (x + X) * K : FY - (x - FX) * K), xPente = (y) => -X + (y - BAS) / K;
const PE = Math.atan(K);
const enveloppe = (f) => { const q = (p, c, m) => f.face(p, { couleur: c, motif: m, trait: false }), L = xPente, ENDUIT = '#dbceb0', TOIT = '#9e6c45', PO = '#84552f';
  /* sol et murs unis (derrière les peintures) */
  q([[-X, 0, Z1], [X, 0, Z1], [X, 0, Z0], [-X, 0, Z0]], '#bd8a58', 'plancher');
  q([[-X, 0, Z0], [X, 0, Z0], [X, plafond(X), Z0], [FX, FY, Z0], [-X, BAS, Z0]], ENDUIT); q([[X, 0, Z0], [X, 0, 12], [X, plafond(X), 12], [X, plafond(X), Z0]], ENDUIT); q([[X, 0, 102], [X, 0, Z1], [X, plafond(X), Z1], [X, plafond(X), 102]], ENDUIT); q([[X, 205, 12], [X, 205, 102], [X, plafond(X), 102], [X, plafond(X), 12]], ENDUIT);
  /* toit : voliges, puis chevrons apparents et une panne à mi-pente */
  q([[FX, FY, Z1], [FX, FY, Z0], [X, plafond(X), Z0], [X, plafond(X), Z1]], TOIT, 'boisz'); const pan = (y0, y1, z0, z1) => q([[L(y0), y0, z1], [L(y0), y0, z0], [L(y1), y1, z0], [L(y1), y1, z1]], TOIT, 'boisz'); pan(420, FY, Z0, Z1); pan(BAS, 420, Z0, -180); pan(BAS, 236, -180, Z1);
  const chevron = (x0, x1, z, l) => { const xm = (x0 + x1) / 2, ym = (plafond(x0) + plafond(x1)) / 2, n = x0 < FX ? PE : -PE, d = (x0 < FX ? 1 : -1) * 3.6; B(f, Math.hypot(x1 - x0, plafond(x1) - plafond(x0)), 7, l || 7, T(TOIT, -.16), { x: xm + d * sin(PE) * (x0 < FX ? 1 : -1), y: ym - 4.4, z, rz: n, centre: true, motif: 'boisx' }); };
  for (let z = -238; z < 300; z += 42) { chevron(FX + 4, X - 6, z); chevron(L(428), FX - 6, z); } for (let z = -238; z < -185; z += 42) chevron(-X + 8, L(418), z);
   B(f, 9, 11, 560, T(PO, -.05), { x: 224, y: plafond(224) - 16, z: 20, rz: -PE, motif: 'boisz' });
  /* allège, seuils de pierre : les ouvertures restent VIDES, on voit la toile « dehors » */
  q([[-X, 0, Z1], [-X, 0, Z0], [-X, 88, Z0], [-X, 88, Z1]], '#ecdcb9'); q([[-X, 88, -180], [-X, 88, Z0], [-X, BAS, Z0], [-X, BAS, -180]], '#f3e2bd'); /* chaud comme les murs peints : à l'ombre, un blanc froid devenait un pan gris */
  B(f, 9, 5, 482, '#d6d8cc', { x: -X + 3, y: 84, z: 60, biseau: 1 }); B(f, 5, 8, 482, BRUN, { x: -X + 2, y: 0, z: 60 });
  /* la verrière : fer peint, montants forts et petits bois, arcs de rive au pli */
  const lp = Math.hypot(420 - 236, L(420) - L(236)), xm = (L(236) + L(420)) / 2;
  for (let i = 0; i <= 14; i++) { const z = -180 + i * 480 / 14, fort = !(i % 2), e = fort ? 3.6 : 1.5;
    B(f, lp + 6, fort ? 5 : 2.6, e, fort ? FER2 : FER, { x: xm, y: 328, z, rz: PE, centre: true, trait: fort });
    B(f, fort ? 5 : 2.6, BAS - 88, e, fort ? FER2 : FER, { x: -X + 1, y: 88, z, trait: fort });
    if (fort && i % 4 === 0) Tu(f, [[-X + 4, BAS - 62, z], [-X + 9, BAS - 26, z], [-X + 24, BAS - 4, z], [-X + 52, BAS + 25, z], [-X + 84, BAS + 57, z]], 2, FER2, { cotes: 5, brille: .35 }); }
  for (const y of [236, 297, 358, 420]) B(f, 5, 4.6, 484, y === 236 || y === 420 ? FER2 : FER, { x: L(y), y: y - 2.3, z: 60, rz: PE });
  for (const [y, e] of [[89, 4], [136, 2], [182, 2], [222, 7]]) B(f, e > 3 ? 6 : 3, e, 482, e > 3 ? FER2 : FER, { x: -X + 1.5, y, z: 60 });
  B(f, 8, BAS + 6, 8, FER2, { x: -X + 3, z: 298 });
  /* le lierre monte le long des montants, suit la pente et court sur la traverse, comme sur l'image */
  const liane = (pts, n, graine, e, t) => { const al = hz(graine); Tu(f, pts, .7, '#7a6a42', { r2: .3, cotes: 3, trait: false }); n *= 2; for (let i = 0; i < n; i++) { const q = (i + al() * .7) / n * (pts.length - 1), j = Math.min(pts.length - 2, q | 0), u = q - j, a = pts[j], b = pts[j + 1]; brin(f, a[0] + (b[0] - a[0]) * u + al() * e, a[1] + (b[1] - a[1]) * u + (al() - .5) * e * 1.8, a[2] + (b[2] - a[2]) * u + (al() - .5) * e * 1.8, (t || 8) * .4 + al() * 2.2, -.4 + al() * .8, PI / 2 + (al() - .5) * 1.5, (al() - .5) * 1.9, VERTS_C[al() * 4 | 0]); } };
  liane([[-293, 88, -176], [-290, 140, -180], [-294, 190, -173], [-289, 236, -178]], 42, 3, 9);
  liane([[-291, 236, -178], [L(280) + 6, 276, -171], [L(335) + 5, 330, -176], [L(395) + 6, 391, -170]], 44, 4, 9);
  liane([[-292, 233, -176], [-290, 222, -110], [-293, 232, -40], [-290, 221, 30], [-292, 232, 100], [-291, 224, 170]], 66, 5, 8);
  for (const [z, h, n] of [[-111, 88, 20], [30, 130, 16], [99, 160, 14]]) { liane([[-293, h, z], [-291, (h + 228) / 2, z + 5], [-292, 232, z - 2]], n, 7 + h, 6);
    liane([[-291, 236, z], [L(268) + 6, 268, z + 6], [L(300 + h / 3) + 6, 300 + h / 3, z + 1]], Math.round(n * .8), 9 + h, 7); }
  for (const [z, l] of [[-146, 40], [-76, 58], [-8, 30], [64, 46], [134, 34]]) liane([[-290, 231, z], [-288, 231 - l * .5, z + 5], [-289, 231 - l, z + 2]], Math.round(l / 4), 9 + l, 4, 7);
  /* ── charpente ── deux planches de rive contre le fond (elles ferment le pignon), moulurées d'un liteau */
  f.prisme([[-X, 190], [-226, 231], [-226, 232], [112, 495], [148, 495], [148, FY - 2], [-X, BAS - 2]], 9, { z: Z0 + 5, couleur: PO, motif: 'boisx' }); f.prisme([[148, 495], [185, 495], [X, 409], [X, plafond(X) - 2], [148, FY - 2]], 9, { z: Z0 + 5, couleur: PO, motif: 'boisx' });
  Tu(f, [[-228, 234, Z0 + 10], [111, 493, Z0 + 10]], 2.2, T(PO, .14), { cotes: 4 }); Tu(f, [[186, 493, Z0 + 10], [X - 2, 408, Z0 + 10]], 2.2, T(PO, .14), { cotes: 4 });
  const fer = (x, y, z, l, h) => { B(f, l, h, 1, FER2, { x, y, z, centre: true, brille: .4, trait: false }); for (const s of [-1, 1]) C(f, 1.4, 1.4, 1.2, '#8b9298', { axe: 'z', x: x + s * l * .3, y, z: z + .9, cotes: 8, brille: .7, trait: false, menu: true }); };
  for (const z of [-180, -70, 130, 296]) { const e = { cotes: 4, couleur: PO, motif: 'boisy' }; f.barre([-X + 4, BAS - 4, z], [FX, FY - 8, z], 9, e); f.barre([FX, FY - 8, z], [X - 2, plafond(X) - 8, z], 9, e); if (z === -180) continue;
    B(f, X - L(412) - 4, 18, 15, PO, { x: (X + L(412)) / 2, y: 402, z, motif: 'boisx', biseau: 2.2 }); if (z > 0) B(f, 15, 138, 15, PO, { x: FX, y: 418, z, motif: 'boisy', biseau: 2 });
    for (const s of [-1, 1]) { Tu(f, [[FX + s * 9, 424, z], [FX + s * 46, 438, z], [FX + s * 84, 466, z], [FX + s * 104, FY - 14 - 104 * K, z]], 5.4, PO, { cotes: 4, motif: 'boisx' }); fer(L(412) + (s > 0 ? X - L(412) - 24 : 30), 411, z + 8, 34, 9); }
    fer(FX, 411, z + 8, 40, 11); fer(FX, FY - 26, z + 8, 14, 30);
    /* contrefiches sous les bouts d'entrait */ Tu(f, [[X - 8, 352, z], [X - 26, 380, z], [X - 56, 401, z]], 4.6, PO, { cotes: 4 }); }
  B(f, 13, 13, 560, PO, { x: FX, y: FY - 17, z: 20, motif: 'boisz', biseau: 2 }); B(f, 13, 13, 560, PO, { x: L(436) + 12, y: 417, z: 20, motif: 'boisz', biseau: 2 }); B(f, 10, 56, 560, PO, { x: X - 5, y: 392, z: 20, motif: 'boisz' }); B(f, 3, 7, 560, T(PO, .16), { x: X - 11, y: 392, z: 20, trait: false });
  B(f, 11, BAS, 15, PO, { x: -X + 6, z: -184, motif: 'boisy', biseau: 1.6 });
  /* tuyau de cuivre qui court sous le toit à droite */
  Tu(f, [[X - 9, 372, -240], [X - 9, 372, 60], [X - 9, 340, 72], [X - 9, 340, 290]], 2.6, CUIVRE, { cotes: 8, brille: .8 }); for (const z of [-180, -90, 0, 150, 240]) B(f, 9, 8, 3, FER2, { x: X - 6, y: z < 70 ? 368 : 336, z, trait: false });
  /* ── galerie ── plancher, rive en trois moulures (elle tombe sur la poutre peinte), abouts de solives */
  B(f, 570, 11, 74, MIEL, { x: 15, y: 219, z: -223, motif: 'boisx' }); B(f, 74, 11, 486, MIEL, { x: 263, y: 219, z: 57, motif: 'boisz' });
  B(f, 570, 15, 6, PO, { x: 15, y: 211, z: -186, motif: 'boisx', biseau: .8 }); B(f, 574, 5, 10, T(PO, .14), { x: 15, y: 226, z: -186, motif: 'boisx', biseau: 1.4 }); B(f, 570, 3.6, 7.6, T(PO, -.1), { x: 15, y: 208.4, z: -186, biseau: 1.2 });
  B(f, 6, 15, 486, PO, { x: 226, y: 211, z: 57, motif: 'boisz', biseau: .8 }); B(f, 10, 5, 490, T(PO, .14), { x: 226, y: 226, z: 57, motif: 'boisz', biseau: 1.4 }); B(f, 7.6, 3.6, 486, T(PO, -.1), { x: 226, y: 208.4, z: 57, biseau: 1.2 });
  for (let i = 0; i < 9; i++) B(f, 8, 9, 72, PO, { x: -240 + i * 60, y: 210, z: -223, motif: 'boisz' }); for (let i = 0; i < 8; i++) B(f, 72, 9, 8, PO, { x: 263, y: 210, z: -150 + i * 60, motif: 'boisx' });
  for (let i = 0; i < 9; i++) C(f, 2.2, 2.2, 1.2, FER2, { axe: 'z', x: -240 + i * 60, y: 218, z: -182.6, cotes: 8, brille: .5, trait: false, menu: true });
  table(f);
  /* plinthes, chambranle mouluré, couloir */
  B(f, 600, 10, 2, SOMBRE, { z: Z0 + 1.2 }); B(f, 2, 10, 272, SOMBRE, { x: X - 1.2, z: Z0 + 136 });  B(f, 2, 10, 192, SOMBRE, { x: X - 1.2, z: 204 });
  for (const z of [6, 108]) { B(f, 5, 207, 11, BRUN, { x: X - 2, z, motif: 'boisy', biseau: 1 }); B(f, 6.4, 207, 4, T(BRUN, .16), { x: X - 2.2, z: z + (z < 50 ? 2 : -2), trait: false }); B(f, 8, 12, 14, T(BRUN, -.12), { x: X - 2, z, biseau: 1.4 }); }
  B(f, 6, 12, 116, BRUN, { x: X - 2, y: 205, z: 57, motif: 'boisz', biseau: 1 }); B(f, 10, 4, 124, T(BRUN, .14), { x: X - 3, y: 216, z: 57, biseau: 1.2 });
  q([[X, 0, 102], [500, 0, 102], [500, 0, 12], [X, 0, 12]], '#b8854f', 'plancher'); q([[X, 0, 12], [500, 0, 12], [500, 205, 12], [X, 205, 12]], '#d9bd8a'); q([[500, 0, 12], [500, 0, 102], [500, 205, 102], [500, 205, 12]], '#d6b07a'); q([[500, 0, 102], [X, 0, 102], [X, 205, 102], [500, 205, 102]], '#d3b582'); q([[X, 205, 12], [500, 205, 12], [500, 205, 102], [X, 205, 102]], '#b9a27a');
  /* au bout : une porte à panneaux ; sur le côté, lambris et cadres ; au sol, un chemin */
  B(f, 3, 186, 64, '#8f6038', { x: 498, z: 57, motif: 'boisy' }); for (const [y, H] of [[14, 70], [96, 76]]) for (const z of [43, 71]) { B(f, 1, H, 22, '#6f482c', { x: 496.2, y, z, trait: false }); B(f, 1.4, H - 6, 16, '#a2714a', { x: 495.8, y: y + 3, z, motif: 'boisy', biseau: .5 }); } S(f, 2.6, LAITON, { x: 494, y: 94, z: 82, brille: .9, cotes: 10 });
  for (const z of [22, 92]) B(f, 4, 194, 6, BRUN, { x: 497, z, biseau: .8 }); B(f, 4, 6, 76, BRUN, { x: 497, y: 192, z: 57 });
  for (const z of [13.2, 100.8]) { B(f, 196, 72, 1.6, '#a9784c', { x: 400, z, motif: 'boisy', trait: false }); B(f, 196, 4, 3, BRUN, { x: 400, y: 72, z }); }
  B(f, 180, .6, 44, '#8f4a40', { x: 400, z: 57, trait: false }); B(f, 176, .7, 34, '#b98a5a', { x: 400, z: 57, trait: false }); B(f, 172, .8, 28, '#7f5048', { x: 400, z: 57, trait: false }); };

/* la table de chêne : plateau épais à emboîtures, ceinture avec deux tiroirs, pieds tournés, entretoise en H */
const table = (f) => { const c = '#b5844f';
  for (let i = 0; i < 5; i++) B(f, 19.8, 5.4, 178, T(c, [0, .07, -.06, .04, -.03][i]), { x: -230 + i * 20, y: 76.6, z: 135, motif: 'boisz', biseau: .7 });
  for (const z of [43, 227]) B(f, 100, 5.6, 6.4, T(c, -.1), { x: -190, y: 76.5, z, motif: 'boisx', biseau: .8 });
  B(f, 84, 9, 172, T(c, -.16), { x: -190, y: 68, z: 135, motif: 'boisz' });
  for (const z of [88, 182]) { B(f, 1.4, 7, 58, c, { x: -147.6, y: 68.8, z, motif: 'boisz', biseau: .5 }); S(f, 1.7, LAITON, { x: -145.6, y: 72.2, z, brille: .9, cotes: 10 }); }
  for (const x of [-232, -148]) { for (const z of [48, 222]) { B(f, 9.4, 12, 9.4, c, { x, y: 65, z, motif: 'boisy', biseau: .6 }); To(f, [[3.2, 0], [4.4, 3], [2.8, 7], [4.6, 11], [4.2, 16], [2.9, 22], [4, 44], [5, 56], [3.2, 60], [4.6, 63], [4.6, 65]], T(c, -.05), { x, z, motif: 'boisy', cotes: 16 }); }
    B(f, 4, 5, 170, T(c, -.12), { x, y: 13, z: 135, motif: 'boisz', biseau: .8 }); }
  B(f, 82, 5, 4, T(c, -.12), { x: -190, y: 13, z: 135, motif: 'boisx', biseau: .8 }); };
PL.enveloppe = enveloppe;

/* ═════════ les meubles ═════════ */
D.rambarde = (f, v) => { const c = coul('rambarde', v), c2 = T(c, -.14);
  B(f, 100, 4.4, 5, c2, { y: 6, motif: 'boisx', biseau: .8 }); B(f, 100, 3, 3.4, c2, { y: 70, motif: 'boisx' }); B(f, 100.5, 4.6, 7.4, c, { y: 79.4, motif: 'boisx', biseau: 1.6 }); 
  for (let i = 1; i < 5; i++) B(f, 2.1, 68, 2, c, { x: -47 + i * 20, y: 10, motif: 'boisy' });
  B(f, 6.6, 88, 6.6, c2, { x: -47, motif: 'boisy', biseau: 1.2 }); B(f, 8.4, 2.6, 8.4, c, { x: -47, y: 88, biseau: .8 }); To(f, [[2, 90.6], [3.6, 93], [0, 97]], c, { x: -47, cotes: 8 }); };
D['console-bois'] = (f, v) => { const c = coul('console-bois', v);
  B(f, 7.6, 62, 5, c, { z: -28.5, motif: 'boisy' }); B(f, 7.6, 6, 58, c, { y: 56, z: -2, motif: 'boisz' });
  f.prisme([[-26, 4], [-21, 2], [-12, 22], [4, 40], [26, 50], [27, 57], [18, 57], [-4, 44], [-19, 28], [-26, 14]], 5.4, { axe: 'x', couleur: T(c, -.06), motif: 'boisy' }); };
D['rebord-plantes'] = (f) => { B(f, 28, 4, 410, MIEL, { motif: 'boisz', biseau: 1 }); B(f, 3, 5.4, 410, BRUN, { x: 14, y: -2.4, motif: 'boisz', biseau: .8 }); for (let z = -180; z <= 180; z += 90) f.prisme([[-13, 0], [9, 0], [8, -3], [-6, -9], [-10, -22], [-13, -22]], 4, { z, couleur: BRUN }); 
  /* des petits pots entre les grands, au bord et sur la traverse */
  const al = hz(83), TERRE = ['#b96a45', '#c57c52', '#a85c3f', '#d8d0bc', '#7f9a9a'];
  const pot = (x, y, z, r, i) => { f.tour([[r * .68, 0], [r, r * 1.45], [r * 1.14, r * 1.5], [r * 1.1, r * 1.85], [0, r * 1.7]], { x, y, z, couleur: TERRE[i % 5], cotes: 7 }); for (let k = 0; k < 8; k++) { const a = k * 2.4 + i, h = r * (2.1 + al() * (i % 3 ? 1.2 : 2.6)); brin(f, x + cos(a) * r * al(), y + h, z + sin(a) * r, 3.4 + al() * 1.8, -.3 + al() * .6, PI / 2 + (al() - .5) * 1.8, (al() - .5) * 2.2, VERTS_C[al() * 4 | 0]); } };
  for (let i = 0; i < 13; i++) pot(8 + (i % 3) * 1.6, 4, -182 + i * 30 + (al() - .5) * 5, 3.4 + al() * 1.6, i);
  B(f, 11, 2, 300, '#c89c66', { x: -6, y: 50, z: 5, motif: 'boisz' }); for (let i = 0; i < 9; i++) pot(-5, 52, -130 + i * 33 + (al() - .5) * 9, 3.2 + al() * 1.4, i + 2); };
D['echelle-galerie'] = (f, v) => { const c = coul('echelle-galerie', v), pt = (s, t) => [s * 21, t * 240, 37 - 74 * t];
  for (const s of [-1, 1]) { f.barre(pt(s, .012), pt(s, 1.12), 3, { couleur: c, cotes: 4, motif: 'boisy' }); B(f, 6.4, 3.4, 8, FER2, { x: s * 21, z: 37, brille: .4 });
    /* crochets de laiton sur la rive */ Tu(f, [[s * 21, 224, -30], [s * 21, 236, -41], [s * 21, 232, -49], [s * 21, 222, -46]], 1.3, LAITON, { brille: .85 }); C(f, 1.5, 1.5, 7.4, LAITON, { axe: 'x', x: s * 21, y: 100, z: 37 - 74 * 100 / 240 + 1.8, cotes: 8, brille: .85, trait: false }); }
  for (let y = 24; y < 236; y += 23) { const z = 37 - 74 * y / 240; C(f, 2.1, 2.1, 42, T(c, .12), { axe: 'x', y, z, cotes: 10, motif: 'boisx' }); } };
D['porte-battant'] = (f, v) => { const c = coul('porte-battant', v);
  B(f, 86, 203, 4, c, { motif: 'boisy', biseau: .5 }); for (const s of [1, -1]) f.groupe({ ry: s < 0 ? PI : 0 }, () => { for (const x of [-19, 19]) { panneau(f, x, 14, 2.1, 30, 62, c); panneau(f, x, 88, 2.1, 30, 62, c); panneau(f, x, 160, 2.1, 30, 32, c); }
    B(f, 7, 22, .8, LAITON2, { x: -36, y: 87, z: 2.3, brille: .8, biseau: .3 }); To(f, [[2.2, 0], [1.3, 2.4], [3.2, 4.4], [3, 6.6], [0, 7.4]], LAITON, { x: -36, y: 101, z: 2.6, rx: PI / 2, brille: .9, cotes: 12 }); C(f, .9, .9, .5, FONTE, { axe: 'z', x: -36, y: 92, z: 3, cotes: 8, trait: false }); });
  for (const y of [22, 100, 178]) C(f, 1.4, 1.4, 12, FER2, { x: 43.4, y, cotes: 8, brille: .5 }); };
D['commode-droite'] = (f, v) => { const c = coul('commode-droite', v);
  for (const x of [-52, 52]) for (const z of [-18, 18]) To(f, [[2.4, 0], [4, 3], [2.6, 7], [4.4, 9]], T(c, -.2), { x, z, cotes: 10 });
  B(f, 114, 65, 44, c, { y: 8, motif: 'boisy', biseau: 1 }); B(f, 116, 4, 46, T(c, -.14), { y: 8, motif: 'boisx', biseau: 1 }); B(f, 119, 2, 47, T(c, -.1), { y: 72, biseau: .6 }); B(f, 122, 4.4, 50, T(c, .12), { y: 73.6, motif: 'boisx', biseau: 1.4 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = (j ? 1 : -1) * 27, y = 14 + i * 19.4; B(f, 50, 17.4, .8, T(c, -.34), { x, y, z: 22.1, trait: false }); B(f, 47.6, 15.2, 2, T(c, .06 + ((i + j) % 2) * .06), { x, y: y + 1.1, z: 22.4, motif: 'boisx', biseau: .7 });
    B(f, 13, 1.6, 1.8, LAITON, { x, y: y + 7.4, z: 24.8, brille: .9 }); } };
D['classeur-vert'] = (f, v) => { const c = coul('classeur-vert', v);
  B(f, 40, 122, 39, c, { y: 3, biseau: 1.2, brille: .3 }); B(f, 37, 3, 36, FONTE, {}); B(f, 41, 2, 40, T(c, -.14), { y: 123.6, biseau: .5 });
  for (let i = 0; i < 4; i++) { const y = 6 + i * 29.6; B(f, 36.4, 27.8, .6, T(c, -.35), { y, z: 19.6, trait: false }); B(f, 34.8, 26.2, 1.6, T(c, .08), { y: y + .8, z: 19.9, biseau: .5, brille: .3 });
    B(f, 13, 7.4, .8, LAITON, { y: y + 15.6, z: 20.8, brille: .85 }); B(f, 10.4, 5, .3, PAPIER, { y: y + 16.8, z: 21.4, trait: false }); B(f, 14, 1.8, 2.6, '#a9b0b2', { y: y + 9, z: 21.6, brille: .9, biseau: .6 }); }
  C(f, 1.3, 1.3, 1, LAITON, { axe: 'z', x: 14, y: 116, z: 21, cotes: 8, brille: .9, trait: false }); };
D['bibliotheque-pivot'] = (f, v) => { const c = coul('bibliotheque-pivot', v), c2 = T(c, -.14), c3 = T(c, .12);
  /* le bas : un meuble à deux portes à panneaux */
  B(f, 110, 7, 35, c2, { motif: 'boisx', biseau: 1.2 }); B(f, 106, 57, 32, c, { y: 7, motif: 'boisx' }); for (const s of [-1, 1]) { B(f, 49, 51, 1.8, c3, { x: s * 25.6, y: 10, z: 16.2, motif: 'boisy', biseau: .6 }); panneau(f, s * 25.6, 15, 17.2, 38, 41, c); S(f, 1.8, LAITON, { x: s * 4.6, y: 38, z: 19.4, brille: .9, cotes: 10 }); for (const y of [18, 48]) B(f, 1.4, 8, .8, LAITON2, { x: s * 49.6, y, z: 17.2, brille: .8, trait: false }); }
  B(f, 114, 3, 38, c3, { y: 64, motif: 'boisx', biseau: 1 }); B(f, 110, 4.4, 36, c, { y: 67, motif: 'boisx', biseau: .8 });
  /* les côtés moulurés, le fond, les tablettes (leur dessus à 74, 106, 138, 170) */
  B(f, 106, 129, 1.6, T(c, -.34), { y: 71, z: -16, motif: 'boisy', trait: false });
  for (const s of [-1, 1]) { B(f, 4, 129, 30, c, { x: s * 53, y: 71, z: -1.5, motif: 'boisy', biseau: .6 }); B(f, 5.6, 129, 3.4, c3, { x: s * 53, y: 71, z: 14.6, motif: 'boisy', biseau: 1.2 }); B(f, 1.6, 120, .8, c2, { x: s * 53, y: 75, z: 16.5, trait: false });
    B(f, 7, 4, 5, c2, { x: s * 53, y: 71, z: 14.8, biseau: 1 }); B(f, 7, 4, 5, c2, { x: s * 53, y: 195, z: 14.8, biseau: 1 }); }
  for (let k = 1; k < 4; k++) { const y = 71.4 + k * 32; B(f, 103, 2.6, 30, c, { y, z: -1.2, motif: 'boisx' }); B(f, 103, 3, 1.4, c3, { y: y - .2, z: 14, biseau: .5 }); }
  /* la corniche : frise, deux moulures, petit fronton */
  B(f, 112, 5, 34, c, { y: 195, z: 0, motif: 'boisx', biseau: .6 }); B(f, 114, 2.4, 36, c2, { y: 200, biseau: .8 }); B(f, 118, 3.6, 39, c3, { y: 202.4, motif: 'boisx', biseau: 1.6 });
  f.prisme([[-26, 0], [26, 0], [12, 4], [0, 5.4], [-12, 4]], 2, { y: 194, z: 17.6, couleur: c2 }); S(f, 2, LAITON, { y: 197, z: 19, brille: .9, cotes: 10, ez: .5 }); };

/* ═════════ l'ardoise : cadre de bois, dessins à la craie, rigole, craies et chiffon ═════════ */
D.ardoise = (f) => { const l = 76, h = 56, CRAIE = '#dcdfd2';
  B(f, l - 6, h - 6, 1.2, '#3a4a44', { y: -h / 2 + 3, trait: false }); for (const s of [-1, 1]) { B(f, l, 3.6, 2.6, '#97693f', { y: s * (h / 2 - 1.8), z: .6, centre: true, motif: 'boisx', biseau: .7 }); B(f, 3.6, h - 6, 2.6, '#97693f', { x: s * (l / 2 - 1.8), z: .6, centre: true, motif: 'boisy', biseau: .7 }); }
  const tr = (x0, y0, x1, y1, e) => { const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L * (e || .26), ny = (x1 - x0) / L * (e || .26); f.face([[x0 - nx, y0 - ny, .85], [x1 - nx, y1 - ny, .85], [x1 + nx, y1 + ny, .85], [x0 + nx, y0 + ny, .85]], { couleur: CRAIE, trait: false }); };
  const ligne = (p, e) => { for (let i = 1; i < p.length; i++) tr(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], e); };
  const poly = (x, y, r, n, a) => { const p = []; for (let i = 0; i <= n; i++) p.push([x + cos(a + i * 2 * PI / n) * r, y + sin(a + i * 2 * PI / n) * r]); ligne(p); return p; };
  const h1 = poly(-25, 12, 6, 6, PI / 6), h2 = poly(-14.6, 12, 6, 6, PI / 6); poly(-19.8, 3, 6, 6, PI / 6); ligne([h1[2], [-32, 21]]); ligne([h2[0], [-6, 16]]); tr(-28, 8, -28, 15); poly(-32.6, 22, 1.1, 8, 0); poly(-5, 16.4, 1.1, 8, 0);
  for (let k = 0; k < 3; k++) { const b = k * PI / 3, p = []; for (let i = 0; i <= 16; i++) { const a = i * PI / 8, x = cos(a) * 9, y = sin(a) * 3.2; p.push([17 + x * cos(b) - y * sin(b), 12 + x * sin(b) + y * cos(b)]); } ligne(p, .2); } poly(17, 12, 1.2, 8, 0);
  ligne([[4.6, 6], [4.6, -3], [-3, -16], [17, -16], [9.4, -3], [9.4, 6]]); ligne([[3.4, 6], [10.6, 6]]); ligne([[.6, -10], [3.6, -9.2], [7, -10.4], [10.4, -9.4], [13.4, -10]], .2); poly(5, -13, 1.1, 8, 0); poly(9.6, -12.6, .8, 8, 0); poly(7, -5, .9, 8, 0); poly(8, 1.6, .7, 8, 0); /* un ballon qui bouillonne (jamais triangle + cercle + trait : symbole connu) */
  ligne([[-33, -18], [-33, -3]]); ligne([[-33, -18], [-12, -18]]); const c = []; for (let i = 0; i <= 12; i++) c.push([-33 + i * 1.7, -17 + 11 * sin(i / 12 * PI * .8) * (i / 12 + .25)]); ligne(c, .3);
  const al = hz(5); for (const [x0, y0, n] of [[20, -6, 9], [21, -11, 7], [22, -16, 8], [-8, 22, 11]]) { let x = x0; for (let i = 0; i < n; i++) { const w = .8 + al() * 1.2; ligne([[x, y0 + al()], [x + w * .5, y0 + 1.2 + al()], [x + w, y0 - al() * .6]], .2); x += w + .5; } }
  B(f, l * .9, 1.4, 5, '#83573a', { y: -h / 2 - 1.4, z: 2.6, biseau: .4 }); for (const [x, q] of [[-20, '#efece0'], [-14, '#d9a89a'], [-9, '#e6d28a']]) C(f, .7, .7, 4.6, q, { axe: 'x', x, y: -h / 2 + .7, z: 3.4, cotes: 8, ry: .2 }); B(f, 9, 2.8, 3.4, '#a0524a', { x: 19, y: -h / 2, z: 3, biseau: .8 }); };

/* ═════════ les livres et la papeterie ═════════ */
const RELIURES = ['#98463a', '#3d6a7c', '#b0904f', '#546b4a', '#665275', '#c4ae80', '#7f4750', '#3f5a52'];
/* un livre debout : dos arrondi vers +z, plats, tranche claire, filets dorés */
const livre = (f, x, y, e, h, p, c, rz) => f.groupe({ x, y, rz: rz || 0 }, () => { const m = e / 2, z = p / 2;
  f.prisme([[-m, -z], [-m, z - .9], [-m * .55, z], [m * .55, z], [m, z - .9], [m, -z]], h, { axe: 'y', couleur: c });
  B(f, e - .7, .2, p - 1.6, PAPIER, { y: h, z: -.4, trait: false, dessous: false });
  for (const k of [.76, .2]) f.face([[-m * .55, h * k, z + .08], [m * .55, h * k, z + .08], [m * .55, h * k + .9, z + .08], [-m * .55, h * k + .9, z + .08]], { couleur: '#d7b46a', trait: false, menu: true });
  if (e > 3.4) f.face([[-m * .5, h * .5, z + .08], [m * .5, h * .5, z + .08], [m * .5, h * .66, z + .08], [-m * .5, h * .66, z + .08]], { couleur: PAPIER, trait: false, menu: true }); });
D['livres-rang'] = (f, v) => { const al = hz(31 + (v | 0) * 17); let x = -17, i = v | 0; while (x < 14.5) { const e = Math.min(17 - x, 2.8 + al() * 2.6), h = 19 + al() * 7, c = RELIURES[(i += 1 + (al() * 3 | 0)) % RELIURES.length];
    if (x > 9 && al() > .4) { livre(f, x + e / 2 + 3.6, .4, e, h - 3, 17, c, .3); break; } livre(f, x + e / 2, 0, e - .25, h, 16 + al() * 3.4, c); x += e; } };
/* un livre couché : couverture débordante, tranche claire, dos rond */
const couche = (f, l, e, p, c, y, ry, x) => f.groupe({ y, ry, x: x || 0 }, () => { B(f, l, .7, p, c, {}); B(f, l, .7, p, c, { y: e - .7 }); B(f, l - 1.6, e - 1.4, p - 1.4, PAPIER, { y: .7, x: -.4, trait: false }); B(f, 1.2, e, p, T(c, -.08), { x: -l / 2 + .4, biseau: .5 }); f.face([[-l / 2 - .25, e * .15, -p * .22], [-l / 2 - .25, e * .15, p * .22], [-l / 2 - .25, e * .85, p * .22], [-l / 2 - .25, e * .85, -p * .22]], { couleur: '#d7b46a', trait: false, menu: true }); });
D['livres-pile'] = (f, v) => { const al = hz(7 + (v | 0) * 13); let y = 0; for (let i = 0; i < 3; i++) { const e = 4.4 + al() * 2.4; couche(f, 26 - i * 3 - al() * 2, e, 19 - i * 1.8, RELIURES[(i * 3 + (v | 0)) % RELIURES.length], y, (al() - .5) * .5, (al() - .5) * 2); y += e; } };
D['livre-ouvert'] = (f, v) => { const c = ['#6d4a3a', '#3f5a52', '#7f4750'][(v | 0) % 3]; B(f, 34, .8, 24, c, { biseau: .3 });
  for (const s of [-1, 1]) { f.prisme([[0, .8], [s * 16, .8], [s * 15.6, 1.8], [s * 8, 2.8], [s * 2, 2.9], [0, 1.6]], 22, { couleur: PAPIER, doux: true }); const al = hz(3 + s + (v | 0)); for (let i = 0; i < 6; i++) B(f, 6 + al() * 5, .12, .45, '#8d8270', { x: s * 8, y: 2.95, z: -8 + i * 2.6, trait: false, menu: true }); }
  f.tore(3, .2, { x: 8, y: 3, z: 7, couleur: '#8d8270', cotes: 10, tube: 3, trait: false, menu: true }); B(f, 1, .2, 9, '#a8453a', { x: .6, y: 1.4, z: 14, rx: .12, trait: false }); };
D.registre = (f, v) => { const c = coul('registre', v); for (const [x, h, e, k, r] of [[-7, 30, 6, 0, 0], [-.6, 28, 6.4, -.1, 0], [6.6, 27, 5.4, .1, .1]]) { livre(f, x, 0, e, h, 20, T(c, k), r); B(f, e - 1.4, 7, .2, PAPIER, { x, y: h * .45, z: 10.1, rz: r, trait: false, menu: true }); } };
D.rouleaux = (f, v) => { const al = hz(11 + (v | 0)); [[-8, 3.4], [-.8, 3.6], [6.8, 3.2], [-4.4, 9.4], [3.2, 9.2]].forEach(([x, y], i) => { const c = coul('rouleaux', i + (v | 0)), p = 19 + al() * 5, a = (al() - .5) * .24, r = y > 5 ? 3 : 3.4; f.groupe({ x, y, ry: a }, () => { C(f, r, r, p, c, { axe: 'z', cotes: 10 }); C(f, r * .55, r * .55, .4, T(c, -.3), { axe: 'z', z: p / 2 + .1, cotes: 10, trait: false }); C(f, r + .18, r + .18, 1.4, '#a8453a', { axe: 'z', z: al() * 6 - 3, cotes: 10, trait: false }); }); }); };

/* ═════════ pots, boîtes, casier ═════════ */
const etiquette = (f, r, y, h) => { To(f, [[r + .15, y], [r + .15, y + h]], PAPIER, { ouvert: true, arc: [-.7, .7], trait: false, cotes: 6 }); B(f, r * .7, .5, .2, '#6d5a48', { y: y + h * .55, z: r + .2, trait: false, menu: true }); };
D['pot-pharmacie'] = (f, v) => { const c = coul('pot-pharmacie', v); To(f, [[3.6, 0], [4.4, .6], [3.9, 2], [5.3, 4.6], [5.5, 11], [4.9, 13.4], [3, 14.6], [3.8, 15.6]], c, { brille: .5, cotes: 16 }); To(f, [[4, 15.6], [3.9, 16.4], [1, 17.6], [1.5, 18.4], [0, 19]], T(c, -.22), { brille: .5, cotes: 12 }); etiquette(f, 5.45, 6, 4.6); for (const y of [4.8, 12]) To(f, [[5.55, y], [5.55, y + .6]], LAITON, { ouvert: true, brille: .6, trait: false, cotes: 16 }); };
D['pot-gres'] = (f, v) => { const c = coul('pot-gres', v); To(f, [[4.8, 0], [6.4, 2], [6.5, 8], [5.4, 11.4], [4.4, 12], [4.8, 13.2]], c, { brille: .35, cotes: 18 }); To(f, [[4.9, 13], [5.1, 14], [4, 15], [1.2, 15.2], [1.4, 16], [0, 16.2]], '#b59a72', { cotes: 14 }); To(f, [[6.6, 4], [6.65, 7.6]], T(c, -.28), { ouvert: true, trait: false }); etiquette(f, 6.6, 4.4, 2.8); };
D['boite-fer'] = (f, v) => { const c = coul('boite-fer', v); B(f, 13, 15.4, 9.4, c, { biseau: 1.2, brille: .45 }); B(f, 14, 2.8, 10.2, T(c, -.18), { y: 15, biseau: 1, brille: .45 }); B(f, 2.4, .9, 2, LAITON, { y: 17.7, brille: .9 }); B(f, 9.6, 8, .2, PAPIER, { y: 3.6, z: 4.8, trait: false }); f.tore(2.4, .35, { y: 7.6, z: 5, axe: 'z', couleur: c, cotes: 10, tube: 3, trait: false }); };
D['boite-bois'] = (f, v) => { const c = coul('boite-bois', v); B(f, 22, 8.6, 16, c, { motif: 'boisx', biseau: .6 }); B(f, 22.6, 3.4, 16.6, T(c, .08), { y: 8.8, motif: 'boisx', biseau: 1 }); B(f, 3.2, 3.6, .7, LAITON, { y: 6.6, z: 8.2, brille: .85 }); for (const x of [-9.8, 9.8]) for (const y of [.2, 7]) B(f, 2.6, 1.6, .5, LAITON2, { x, y, z: 8.1, brille: .8, trait: false }); };
D['casier-lames'] = (f, v) => { const c = coul('casier-lames', v); B(f, 36, 26, 17, c, { motif: 'boisx', biseau: .8 }); B(f, 38, 2, 19, T(c, -.12), { y: 26, biseau: .6 }); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -12.9 + i * 8.6, y = 1.4 + j * 6.1; B(f, 7.6, 5.2, .7, T(c, .14 + ((i + j) % 3) * .05), { x, y, z: 8.7, trait: false }); B(f, 3.4, 1.8, .4, PAPIER, { x, y: y + 2.6, z: 9.2, trait: false, menu: true }); B(f, 2, .9, 1, LAITON, { x, y: y + .9, z: 9.3, brille: .85, trait: false }); } };

/* ═════════ les curiosités ═════════ */
D['coquille-nautile'] = (f, v) => { const c = coul('coquille-nautile', v), L = []; for (let i = 0; i <= 30; i++) { const a = -.3 + i * .36, r = .5 + 5.2 * Math.pow(i / 30, 1.7); L.push([cos(a) * r - 1, 6.4 + sin(a) * r * .95, 0]); }
  for (let i = 0; i < 30; i++) f.tube([L[i], L[i + 1]], .35 + 2.6 * Math.pow(i / 30, 1.4), { r2: .35 + 2.6 * Math.pow((i + 1) / 30, 1.4), couleur: i % 4 === 1 && i < 24 ? '#a9623f' : c, cotes: 8, brille: .4, ouvert: i < 29, trait: false });
  B(f, 7, 1.2, 4, SOMBRE, { biseau: .4 }); };
D['crane-oiseau'] = (f, v) => { B(f, 13, 1.2, 8, SOMBRE, { biseau: .4 }); S(f, 3.4, OS, { x: -2.6, y: 5, ex: 1.1, cotes: 12 }); To(f, [[1.9, 0], [1.3, 2.6], [.5, 5.6], [0, 7.4]], '#c9b88c', { x: .2, y: 4.6, rz: -PI / 2 - .12, cotes: 8 }); Tu(f, [[0, 3.4, 0], [3, 2.6, 0], [6.4, 3, 0]], .45, OS, { r2: .2, cotes: 5 }); for (const s of [-1, 1]) { S(f, 1.25, '#453a30', { x: -1.6, y: 5.5, z: s * 2.9, cotes: 8, ez: .4, trait: false }); } f.tore(3, .4, { x: -2.6, y: 2.4, couleur: '#b5a582', cotes: 10, tube: 3 }); };
D['crane-platre'] = (f, v) => { const c = coul('crane-platre', v); B(f, 12, 2, 12, SOMBRE, { biseau: .6 }); C(f, 1.4, 1.4, 5, LAITON, { y: 2, cotes: 8, brille: .8 });
  S(f, 8, c, { y: 16, z: -1.4, ex: .96, ez: 1.08, ey: .94, cotes: 18, etages: 12 }); B(f, 9, 5, 7, c, { y: 8.4, z: 3, l2: 11.6, p2: 8, biseau: 1.2 }); B(f, 8, 2.6, 6, T(c, -.05), { y: 6, z: 3.4, l2: 8.8, biseau: .9 });
  for (const s of [-1, 1]) { S(f, 2.3, '#54483c', { x: s * 3, y: 14.6, z: 6.3, ez: .45, cotes: 10, trait: false }); f.tore(2.5, .55, { x: s * 3, y: 14.6, z: 6.5, axe: 'z', couleur: c, cotes: 10, tube: 4, trait: false }); }
  f.prisme([[-1.1, 0], [1.1, 0], [0, 2.4]], .5, { y: 10.6, z: 7, couleur: '#54483c', trait: false }); for (let i = 0; i < 6; i++) B(f, .2, 2, .3, '#8a7d68', { x: -3 + i * 1.2, y: 7.6, z: 6.6, trait: false, menu: true }); B(f, 8, .3, .3, '#6a5e4e', { y: 8.5, z: 6.6, trait: false }); };
/* un doigt : trois phalanges, articulations marquées */
const doigt = (f, p, r, c, os) => { for (let i = 1; i < p.length; i++) { const k = r * (1 - (i - 1) * .14); Tu(f, [p[i - 1], p[i]], os ? k * .7 : k, c, { r2: os ? k * .6 : k * .88, cotes: 6 }); if (i < p.length - 1) S(f, k * (os ? .95 : .98), c, { x: p[i][0], y: p[i][1], z: p[i][2], cotes: 6, etages: 4, trait: false }); } S(f, r * .66, c, { x: p[p.length - 1][0], y: p[p.length - 1][1], z: p[p.length - 1][2], cotes: 6, etages: 4, trait: false }); };
D['moulage-main'] = (f, v) => { const c = coul('moulage-main', v); To(f, [[4.6, 0], [5, 1.6], [3, 2.6], [3.4, 9]], c, { cotes: 14 }); S(f, 4.6, c, { y: 12.4, ex: 1.05, ez: .55, cotes: 14 });
  for (let i = 0; i < 4; i++) { const x = -3.4 + i * 2.25, h = [6.4, 8.4, 9, 7][3 - i]; doigt(f, [[x, 14, 0], [x * 1.08, 14 + h * .45, .2], [x * 1.14, 14 + h * .76, .6], [x * 1.18, 14 + h, 1.2]], 1.15, c); }
  doigt(f, [[3.4, 9.6, 0], [6, 13, .6], [6.8, 16.4, 1.2]], 1.35, c); for (const [x, y] of [[-1.6, 11], [1.2, 13]]) B(f, 3, .2, .2, '#9a9284', { x, y, z: 2.55, rz: .4, trait: false, menu: true }); };
D['squelette-main'] = (f, v) => { const c = coul('squelette-main', v); B(f, 13, 2.4, 8, SOMBRE, { biseau: .7 }); C(f, .5, .5, 9, LAITON, { y: 2.4, cotes: 6, brille: .8 }); for (const s of [-1, 1]) Tu(f, [[s * 1.3, 4, 0], [s * 1.1, 11, 0]], 1, c, { r2: .7 });
  for (let i = 0; i < 6; i++) S(f, 1.05, c, { x: -2 + (i % 3) * 2, y: 12 + (i > 2 ? 1.7 : 0), cotes: 6, etages: 4, trait: false });
  for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6, e = 1 + i * .06; doigt(f, [[x, 14.4, 0], [x * 1.5, 20.4, 0], [x * 1.85, 24.2 + [0, 1.4, 1.8, 0][i], .3], [x * 2.05, 27 + [-.6, 1.8, 2.4, -.2][i], .9]], .9 * e, c, true); }
  doigt(f, [[2.6, 12.6, 0], [5.6, 16, .4], [6.8, 19.6, .8], [7, 22.4, 1.2]], 1, c, true); };
D['maquette-coeur'] = (f, v) => { const c = coul('maquette-coeur', v); To(f, [[5, 0], [5.4, 1], [2, 2], [1, 5]], SOMBRE, {});
  S(f, 5.6, c, { x: -.8, y: 11.4, ex: .98, ey: 1.12, ez: .9, rz: .34, brille: .4, cotes: 14 }); To(f, [[0, 0], [2.6, 2.4], [3.6, 6]], T(c, -.06), { x: 2.2, y: 4.4, rz: -.42, brille: .4, cotes: 12 });
  S(f, 3.4, T(c, .1), { x: 3.6, y: 14.4, z: 1.4, brille: .4, cotes: 10 }); S(f, 3, '#8a5a72', { x: -4.4, y: 14.8, z: .6, brille: .4, cotes: 10 });
  Tu(f, [[0, 15, 0], [-.6, 20.6, 0], [2.4, 22.8, -.4], [5, 20.4, -1], [5.2, 17.4, -1.6]], 1.75, '#b8483c', { cotes: 8, brille: .4 }); for (const x of [-.6, 1.4, 3.2]) Tu(f, [[x, 21, -.2], [x * 1.15, 24.4, -.2]], .6, '#b8483c', {});
  Tu(f, [[-4, 16, -.4], [-4.6, 23.4, -.4]], 1.3, '#48708c', { cotes: 8, brille: .4 }); Tu(f, [[2, 12, 4], [3.6, 17, 3.6], [1.6, 19.4, 2]], 1.1, '#48708c', { brille: .4 }); Tu(f, [[1, 16, 4.4], [1.8, 11, 5], [4, 7.4, 3.6]], .45, '#a8322c', { cotes: 5, trait: false }); };
D['maquette-molecule'] = (f, v) => { C(f, 6.4, 7, 1.6, SOMBRE, {}); C(f, .5, .5, 7, LAITON, { y: 1.6, cotes: 6, brille: .8 }); const c = [0, 14, 0], P = [[0, 14, 0], [-7, 9.4, 3], [7, 9, -2], [1, 22.4, 1], [-8.6, 18.4, -3], [9, 17, 4], [0, 9, -6.4]], Q = ['#3c3a42', '#b8483c', '#d6d3c6', '#b8483c', '#d6d3c6', '#48708c', '#d6d3c6'];
  P.forEach((p, i) => { S(f, i ? (Q[i] === '#d6d3c6' ? 2.2 : 3) : 3.6, Q[i], { x: p[0], y: p[1], z: p[2], cotes: 10, etages: 7, brille: .55 }); if (i) f.barre(c, p, .65, { couleur: '#b4b0a0', cotes: 5, brille: .5 }); }); };
D['maquette-bateau'] = (f, v) => { const c = coul('maquette-bateau', v); for (const x of [-9, 9]) B(f, 3, 5, 9, SOMBRE, { x, biseau: .8 }); B(f, 30, 1.4, 8, SOMBRE, {});
  f.prisme([[-19, 11], [-16, 7], [-9, 4], [9, 4], [15, 7], [21, 12.4], [15, 11], [-13, 10]], 7.4, { couleur: c, motif: 'boisx' }); f.prisme([[-17, 6.8], [-9, 3.8], [9, 3.8], [14.6, 6.8]], 7.8, { couleur: '#8a3f36' }); B(f, 33, .9, 8.2, CREME, { x: -.6, y: 8.8, trait: false }); Tu(f, [[18, 11, 0], [23, 14.4, 0]], .35, SOMBRE, { cotes: 4 });
  for (const [x, h] of [[-7.6, 32], [5.4, 38]]) { f.barre([x, 10, 0], [x, h, 0], .45, { couleur: SOMBRE }); for (const [y, H, w] of [[14, 9.6, 11], [24.6, h - 27.6, 8]]) { Tu(f, [[x - w / 2, y + H, .6], [x + w / 2, y + H, .6]], .25, SOMBRE, { cotes: 4, trait: false }); f.prisme([[-w / 2 + .8, H], [-w / 2, 0], [-1, .9], [w / 2, 0], [w / 2 - .8, H]], .4, { x: x + .5, y, z: 1.2, couleur: PAPIER }); } B(f, 3.4, 1.8, .2, '#a8453a', { x: x + 1.7, y: h - 1.8, trait: false }); }
  for (const [a, b] of [[[-18, 11, 0], [-7.6, 30, 0]], [[20, 12, 0], [5.4, 37, 0]], [[-7.6, 31, 0], [5.4, 37, 0]]]) f.barre(a, b, .14, { couleur: '#6d5a48', cotes: 3, trait: false }); };
D['masque-escrime'] = (f, v) => { To(f, [[6, 0], [6.4, 1.4], [1.6, 2.4], [1.4, 8]], SOMBRE, {}); const c = coul('masque-escrime', v);
  S(f, 10, c, { y: 16, ex: 1.05, ey: 1.15, ez: .9, cotes: 18, etages: 12, brille: .55 });
  for (let i = -2; i <= 2; i++) { const p = []; for (let j = 0; j <= 5; j++) { const a = -1.15 + j * .464, b = i * .42; p.push([10.7 * sin(b) * cos(a), 16 + 11.7 * sin(a), 9.2 * cos(b) * cos(a)]); } Tu(f, p, .2, '#2f3338', { cotes: 3, trait: false }); }
  for (let j = -2; j <= 2; j++) { const a = j * .45, p = []; for (let i = 0; i <= 5; i++) { const b = -1.05 + i * .42; p.push([10.7 * sin(b) * cos(a), 16 + 11.7 * sin(a), 9.2 * cos(b) * cos(a)]); } Tu(f, p, .2, '#2f3338', { cotes: 3, trait: false }); }
  f.tore(10.6, 1.3, { y: 16, z: 1, axe: 'z', couleur: CREME, cotes: 16, tube: 4 }); B(f, 14, 4, 2, CREME, { y: 3.6, z: 5.6, rx: -.3, biseau: 1 }); };
D['casque-scaphandre'] = (f, v) => { const c = coul('casque-scaphandre', v);
  To(f, [[17, 0], [16.6, 3], [12, 6.6], [11, 9]], c, { brille: .85, cotes: 16 }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; S(f, 1.2, LAITON, { x: sin(a) * 15.4, y: 4.4, z: cos(a) * 15.4, cotes: 5, etages: 3, brille: .9, trait: false }); }
  S(f, 12.4, c, { y: 20, brille: .85, cotes: 13, etages: 8 }); To(f, [[11.4, 9], [12, 10.4], [10.8, 11.6]], LAITON, { ouvert: true, brille: .85 });
  const hublot = (x, z, ry, r) => f.groupe({ x, y: 20.6, z, ry }, () => { C(f, r, r * 1.06, 3, LAITON, { axe: 'z', brille: .9, cotes: 12 }); C(f, r * .72, r * .72, .6, '#2f4a52', { axe: 'z', z: 1.7, brille: .6, cotes: 12, trait: false }); f.tore(r * .84, r * .14, { z: 1.8, axe: 'z', couleur: LAITON2, brille: .8, cotes: 12, tube: 4 }); for (const s of [-1, 1]) B(f, .6, r * 1.44, .5, LAITON, { x: s * r * .26, z: 2.2, centre: true, brille: .9, trait: false }); B(f, r * .5, .9, .2, '#bfe0e0', { x: -r * .24, y: r * .34, z: 2.06, rz: .7, centre: true, trait: false }); });
  hublot(0, 11.6, 0, 6.2); for (const s of [-1, 1]) hublot(s * 11.6, 2, s * 1.4, 4); C(f, 2.6, 3, 2.6, LAITON, { y: 31.6, brille: .9 }); Tu(f, [[7, 27, -8], [9, 33, -11], [5, 33.6, -13]], 1.5, LAITON2, { brille: .8, cotes: 8 }); };
D['globe-terrestre'] = (f, v) => { const y = 23.4, r = 10.4, al = hz(21 + (v | 0));
  To(f, [[8, 0], [8.4, 1.4], [3.4, 3], [1.6, 5], [2.6, 7], [1.2, 9]], BRUN, {}); C(f, .7, .7, 4.4, LAITON, { y: 8.4, cotes: 8, brille: .9 });
  f.groupe({ y, rz: -.36 }, () => { S(f, r, "#5c93ae", { brille: .4, cotes: 18, etages: 12 });
    const terre = (lon, lat, a, b) => { const p = []; const n = 7; for (let i = 0; i < n; i++) { const t = i / n * PI * 2, k = .6 + al() * .7, u = lon + cos(t) * a * k, w = lat + sin(t) * b * k; p.push([r * 1.012 * cos(w) * sin(u), r * 1.012 * sin(w), r * 1.012 * cos(w) * cos(u)]); } const m = [r * 1.03 * cos(lat) * sin(lon), r * 1.03 * sin(lat), r * 1.03 * cos(lat) * cos(lon)]; for (let i = 0; i < n; i++) f.face([m, p[i], p[(i + 1) % n]], { couleur: '#b9a366', trait: false }); };
    terre(-.3, .5, .55, .4); terre(.15, -.3, .34, .55); terre(1.6, .3, .6, .45); terre(2.9, -.45, .4, .3); terre(-1.9, .25, .42, .5); terre(.7, .75, .4, .2);
    f.tore(r + 1.2, .5, { axe: 'x', arc: [-.2, PI + .2], couleur: LAITON, brille: .9, cotes: 14, tube: 3 }); for (const s of [-1, 1]) S(f, 1.1, LAITON, { y: s * (r + 1.2), cotes: 8, brille: .9 }); });
  f.tore(13, .55, { y, couleur: LAITON2, cotes: 20, tube: 3, brille: .7 }); };
D['sphere-armillaire'] = (f, v) => { const y = 26; To(f, [[9, 0], [9.6, 1.6], [3, 3.6], [1.4, 8], [2.8, 10], [1, 12]], BRUN, {}); C(f, .8, .8, 4, LAITON, { y: 11.6, cotes: 8, brille: .9 });
  for (const [r, a, b, w] of [[14, 0, 0, .75], [13.2, PI / 2, 0, .55], [12.6, PI / 2, PI / 2.2, .55], [12, .42, 0, 1.1]]) f.tore(r, w, { y, rx: a, rz: b, couleur: LAITON, brille: .85, cotes: 18, tube: 3 });
  f.barre([-6, y - 13, 0], [6, y + 13, 0], .4, { couleur: LAITON2, brille: .8 }); S(f, 3.6, '#5c93ae', { y, brille: .6, cotes: 12 }); S(f, 1.6, '#e0b85a', { x: 8, y: y + 3, z: 8, cotes: 8, brille: .7 }); S(f, 1.3, '#d8d4c4', { x: -9, y: y - 4, z: -7, cotes: 8 }); };

/* ═════════ les instruments ═════════ */
const trepied = (f, h, e, c, r) => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; f.barre([0, h, 0], [cos(a) * e, 0, sin(a) * e], r, { couleur: c, cotes: 6, r2: r * .7 }); S(f, r * 1.1, LAITON2, { x: cos(a) * e, y: r, z: sin(a) * e, cotes: 6, etages: 4, trait: false }); } };
D.theodolite = (f, v) => { trepied(f, 17, 9, BRUN, 1); C(f, 5.6, 6, 1.6, LAITON, { y: 16.6, brille: .9, cotes: 20 }); C(f, 4, 4, 1.4, LAITON2, { y: 18.2, brille: .8 }); C(f, 4.6, 4.6, 1, LAITON, { y: 19.6, brille: .9, cotes: 20 });
  for (const s of [-1, 1]) B(f, 1.4, 9, 3, FONTE, { x: s * 3.4, y: 20.4, l2: 1.4, p2: 2, biseau: .4, brille: .4 }); C(f, 4.6, 4.6, .8, LAITON, { axe: 'x', x: 4.8, y: 28, brille: .9, cotes: 20 }); C(f, 1.2, 1.2, 9, LAITON2, { axe: 'x', y: 28, cotes: 8 });
  f.groupe({ y: 28, rx: -.2 }, () => { C(f, 2.1, 2.1, 17, LAITON, { axe: 'z', brille: .9, cotes: 16 }); C(f, 2.8, 2.8, 2.6, FONTE, { axe: 'z', z: 9, cotes: 16 }); C(f, 1, 1.3, 2.6, FONTE, { axe: 'z', z: -9.6, cotes: 10 }); C(f, 2.3, 2.3, .2, '#3a5a66', { axe: 'z', z: 10.4, brille: .6, trait: false }); }); };
D.metronome = (f, v) => { const c = coul('metronome', v); B(f, 12.6, 1.8, 12.6, T(c, -.18), { biseau: .6 }); B(f, 11, 18, 11, c, { y: 1.8, l2: 3.6, p2: 3.6, motif: 'boisy' }); To(f, [[2.6, 19.8], [1.6, 20.8], [2, 21.6], [0, 23]], LAITON, { brille: .9, cotes: 10 });
  f.prisme([[-3, 3.4], [3, 3.4], [1.2, 17], [-1.2, 17]], .4, { z: 4.2, rx: -.2, couleur: PAPIER }); for (let i = 0; i < 6; i++) B(f, 1.8, .25, .2, FONTE, { y: 5 + i * 2, z: 5.4 - (5 + i * 2) * .2 + .2, trait: false, menu: true }); f.barre([0, 4, 5.6], [3.4, 19, 2.8], .3, { couleur: '#b8bcbc', brille: .9 }); B(f, 2.2, 2, 1.4, LAITON, { x: 2.3, y: 13, z: 4, rz: -.22, brille: .9, biseau: .3 }); C(f, 1.2, 1.2, 1.6, LAITON, { axe: 'x', x: 6, y: 5, brille: .9 }); };
D.sablier = (f, v) => { const c = coul('sablier', v); for (const y of [0, 18]) { C(f, 5, 5, 1.6, c, { y, cotes: 18, motif: 'boisx' }); C(f, 4.4, 4.4, .6, T(c, -.15), { y: y ? 17.4 : 1.6, cotes: 18 }); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .3; To(f, [[.6, 2], [.9, 5], [.45, 7], [.8, 10], [.45, 13], [.9, 15], [.6, 18]], LAITON, { x: cos(a) * 4.2, z: sin(a) * 4.2, brille: .9, cotes: 6 }); }
  To(f, [[3, 2.2], [3.3, 4], [2.6, 6.8], [.5, 10], [2.6, 13.2], [3.3, 16], [3, 17.4]], '#cfe0dc', { brille: .6, cotes: 14, ouvert: true, arc: [2.2, 4.1], trait: false }); To(f, [[2.9, 2.2], [2.4, 4], [.3, 6]], '#d9b268', { cotes: 12, trait: false }); C(f, .3, .3, 4, '#d9b268', { y: 6, cotes: 5, trait: false }); To(f, [[.4, 10.2], [2.2, 12.8], [2.6, 13.6]], '#d9b268', { cotes: 12, trait: false }); };
D.reveil = (f, v) => { const c = coul('reveil', v), y = 6.4; for (const s of [-1, 1]) { f.barre([s * 2.6, y - 3.4, 0], [s * 4.4, .3, .6], .5, { couleur: LAITON, brille: .9 }); To(f, [[2.1, 0], [1.8, 1.2], [0, 1.9]], LAITON, { x: s * 3.4, y: y + 4, rz: -s * .5, brille: .9, cotes: 12 }); }
  Tu(f, [[-2.4, y + 6, 0], [0, y + 7.6, 0], [2.4, y + 6, 0]], .35, LAITON, { brille: .9, cotes: 5 }); C(f, 5, 5, 4.4, c, { axe: 'z', y, cotes: 22, brille: .55 }); f.tore(4.6, .5, { y, z: 2.3, axe: 'z', couleur: LAITON, brille: .9, cotes: 22, tube: 5 }); C(f, 4.2, 4.2, .3, '#efe9d6', { axe: 'z', y, z: 2.3, cotes: 22, trait: false });
  for (let i = 0; i < 12; i++) { const a = i * PI / 6; B(f, .3, .8, .15, FONTE, { x: sin(a) * 3.4, y: y + cos(a) * 3.4, z: 2.5, rz: -a, centre: true, trait: false, menu: true }); } for (const [a, l] of [[1.05, 3], [-1.0, 2.2]]) B(f, .36, l, .2, FONTE, { x: sin(a) * l / 2, y: y + cos(a) * l / 2, z: 2.65, rz: -a, centre: true, trait: false }); S(f, .5, LAITON, { y, z: 2.8, cotes: 6, etages: 4, brille: .9, trait: false }); };
D.phonographe = (f, v) => { const c = coul('phonographe', v), bois = '#8f5f38';
  B(f, 28, 2, 26, T(bois, -.2), { biseau: .7 }); B(f, 26, 10, 24, bois, { y: 2, motif: 'boisx', biseau: .6 }); B(f, 28, 1.8, 26, T(bois, .1), { y: 12, biseau: .7 }); panneau(f, 0, 3, 12, 20, 8, bois, 'boisx'); Tu(f, [[13, 7, 0], [17, 7, 0], [17, 4, 3]], .6, LAITON, { brille: .9 }); S(f, 1.3, SOMBRE, { x: 17, y: 4, z: 4, cotes: 8 });
  C(f, 10.6, 10.6, 1, FONTE, { y: 13.8, x: 1, z: 1, cotes: 26, brille: .45 }); C(f, 3.4, 3.4, .25, '#a8453a', { y: 14.8, x: 1, z: 1, cotes: 16, trait: false }); C(f, .4, .4, 1.6, LAITON, { x: 1, y: 14.8, z: 1, cotes: 6, brille: .9 });
  Tu(f, [[-9, 13.8, -9], [-9, 22, -9], [-6, 25, -7], [-2, 25.6, -5]], 1.4, LAITON, { r2: 1.8, brille: .9, cotes: 10 }); Tu(f, [[-2, 25.6, -5], [2, 18, 3]], .6, LAITON2, { brille: .8 });
  /* le pavillon à côtes, ouvert vers l'avant et le haut */
  f.groupe({ x: -2, y: 25.6, z: -5, rx: 1.12, ry: .2 }, () => { const P = [[1.8, 0], [2.6, 5], [4.4, 9.4], [8.4, 13.4], [15, 16], [17, 16.2]]; To(f, P, c, { cotes: 12, doux: false, ouvert: true, brille: .7 }); To(f, P.map(([r, y]) => [r * .94, y + .5]).reverse(), T(c, -.3), { cotes: 12, doux: false, ouvert: true, trait: false }); f.tore(16.6, .5, { y: 16.3, couleur: T(c, .2), cotes: 24, tube: 4, brille: .8 }); }); };
D['radio-bois'] = (f, v) => { const c = coul('radio-bois', v); for (const x of [-15, 15]) B(f, 5, 2, 17, SOMBRE, { x, biseau: .5 });
  f.prisme([[-20, 2], [20, 2], [20, 17], [18, 22], [14, 25.6], [8, 27.4], [0, 28], [-8, 27.4], [-14, 25.6], [-18, 22], [-20, 17]], 18, { couleur: c, motif: 'boisx', doux: false });
  f.prisme([[-16, 6], [1, 6], [1, 20], [-4, 23.6], [-8, 24], [-12, 23.6], [-16, 20]], .8, { z: 9.2, couleur: '#c2a372' }); for (let x = -13.5; x < 0; x += 3.3) B(f, .9, 16.4, .5, BRUN, { x, y: 6.4, z: 9.7, trait: false });
  B(f, 13, 8, .8, LAITON2, { x: 10, y: 13.4, z: 9.2, biseau: .3, brille: .7 }); B(f, 11.2, 6.2, .3, '#f0dfa8', { x: 10, y: 14.3, z: 9.7, trait: false, lueur: .6 }); B(f, .4, 5.4, .2, '#a8322c', { x: 11.6, y: 14.6, z: 10, trait: false });
  for (const x of [6, 14]) { C(f, 2.3, 2.3, 1.8, '#4a3a34', { axe: 'z', x, y: 7.6, z: 9.8, cotes: 14, brille: .4 }); C(f, 1, 1, .4, LAITON, { axe: 'z', x, y: 7.6, z: 10.8, cotes: 10, brille: .9, trait: false }); } Tu(f, [[-20.4, 3.4, 9], [20.4, 3.4, 9]], .45, LAITON, { brille: .8, trait: false }); };
D['lanterne-magique'] = (f, v) => { const c = coul('lanterne-magique', v);
  for (const x of [-9, 9]) for (const z of [-9, 9]) S(f, 1.6, LAITON, { x, y: 1.4, z, cotes: 8, brille: .9 }); B(f, 22, 2, 24, BRUN, { y: 2.4, biseau: .6 }); B(f, 18, 17, 19, c, { y: 4.4, z: -2, biseau: 1.6, brille: .5 }); To(f, [[8, 21.4], [6, 23.6], [3.4, 24.4]], c, { brille: .5 }); C(f, 3.2, 3.2, 7, FONTE, { y: 24, brille: .4 }); To(f, [[4.8, 31], [3, 33], [0, 33.6]], c, { brille: .5 });
  C(f, 4.6, 4.6, 9, LAITON, { axe: 'z', y: 13, z: 12, brille: .9, cotes: 18 }); C(f, 3.6, 3.6, 5, LAITON2, { axe: 'z', y: 13, z: 18.6, brille: .8 }); C(f, 4.2, 4.2, 1.4, LAITON, { axe: 'z', y: 13, z: 21.6, brille: .9, cotes: 18 }); C(f, 3, 3, .2, '#3a5a66', { axe: 'z', y: 13, z: 22.4, brille: .6, trait: false });
  B(f, 3, 13, 9, BRUN, { y: 7, z: 9, x: 7.6 }); B(f, 6, 7, .6, '#d9c890', { x: 11, y: 10, z: 9, trait: false, lueur: .5 }); for (let i = 0; i < 4; i++) B(f, .4, .9, 9, FONTE, { x: -9.2, y: 9 + i * 2.6, z: -2, trait: false }); };
D['longue-vue'] = (f, v) => { trepied(f, 78, 23, BRUN, 1.7); C(f, 3, 3.4, 3, LAITON, { y: 77, brille: .9 }); Tu(f, [[0, 79, 0], [0, 86, 0]], 1.3, LAITON2, { brille: .8, cotes: 8 }); S(f, 2.4, LAITON, { y: 87, brille: .9, cotes: 10 });
  f.groupe({ y: 90, rx: -.42 }, () => { C(f, 5.4, 6, 30, LAITON, { axe: 'z', z: 12, brille: .9, cotes: 18 }); C(f, 4.2, 4.2, 24, '#8f5f38', { axe: 'z', z: -14, cotes: 16, brille: .3 }); C(f, 3, 3, 10, LAITON, { axe: 'z', z: -30, brille: .9 }); C(f, 1.8, 2.4, 5, FONTE, { axe: 'z', z: -37, cotes: 12 });
    for (const [z, r] of [[27, 6.8], [-2.4, 5.6], [-25.6, 4.6]]) C(f, r, r, 2.2, LAITON2, { axe: 'z', z, brille: .8, cotes: 18 }); C(f, 5.4, 5.4, .3, '#3a5a66', { axe: 'z', z: 28.2, brille: .6, trait: false });
    C(f, 1.3, 1.3, 16, LAITON, { axe: 'z', x: 0, y: 7.6, z: -6, brille: .9, cotes: 8 }); for (const z of [-12, 0]) B(f, .8, 3, .8, LAITON2, { y: 4.4, z, trait: false }); }); };
D.jumelles = (f, v) => { const c = coul('jumelles', v); for (const s of [-1, 1]) { const x = s * 4; C(f, 3.1, 3.5, 6, c, { axe: 'z', x, y: 3.8, z: 4, cotes: 14, brille: .35 }); C(f, 2.6, 2.6, 5, c, { axe: 'z', x, y: 3.8, z: -1.5, cotes: 12, brille: .35 }); C(f, 1.7, 2.1, 3, LAITON, { axe: 'z', x: x * .85, y: 3.8, z: -5.4, cotes: 12, brille: .9 }); f.tore(3.2, .45, { x, y: 3.8, z: 7, axe: 'z', couleur: LAITON, brille: .9, cotes: 14, tube: 4 }); C(f, 2.8, 2.8, .3, '#3a5a66', { axe: 'z', x, y: 3.8, z: 7.1, cotes: 14, brille: .6, trait: false }); }
  for (const z of [3.4, -2]) B(f, 3, 1, 1.4, LAITON, { y: 5.4, z, brille: .9 }); C(f, 1.2, 1.2, 3, FONTE, { axe: 'x', y: 6.4, z: 1, cotes: 10 }); Tu(f, [[-7, 4, 0], [-11, .5, 4], [-6, .5, 9], [2, .5, 10]], .35, '#6d4a38', { cotes: 4 }); };
D['loupe-main'] = (f, v) => { f.tore(4.3, .75, { y: 1, z: -7, couleur: LAITON, brille: .9, cotes: 22, tube: 6 }); C(f, 3.9, 3.9, .2, '#cfe4e2', { y: .9, z: -7, cotes: 20, brille: .7, trait: false }); B(f, .7, .1, 3, '#ffffff', { x: -1.4, y: 1.15, z: -8, ry: .7, trait: false, menu: true });
  C(f, 1.1, 1.1, 2.4, LAITON, { axe: 'z', y: 1.1, z: -1.8, brille: .9, cotes: 10 }); To(f, [[.9, 0], [1.3, 2], [1, 6], [1.4, 9], [.9, 10], [0, 10.6]], '#6d4230', { y: 1.1, z: -.8, rx: PI / 2, brille: .3, cotes: 10 }); };

/* ═════════ la chaîne et sa poulie ═════════ */
D['chaine-poulie'] = (f, v) => { const c = '#4a474f';
  Tu(f, [[0, 176, 0], [0, 160, 0]], .9, c, {}); for (const z of [-3.4, 3.4]) f.prisme([[-5, 138], [0, 133], [5, 138], [7, 150], [3, 160], [-3, 160], [-7, 150]], 1.2, { z, couleur: BRUN });
  for (const z of [-1.5, 1.5]) C(f, 10, 10, 1, c, { axe: 'z', y: 148, z, cotes: 20, brille: .4 }); C(f, 7.6, 7.6, 2.4, FONTE, { axe: 'z', y: 148, cotes: 16 }); C(f, 1.8, 1.8, 9.4, LAITON, { axe: 'z', y: 148, cotes: 10, brille: .9 });
  const maillon = (x, y, a) => f.groupe({ x, y, ry: a ? PI / 2 : 0 }, () => { for (const s of [-1, 1]) f.barre([s * 1.4, -5.4, 0], [s * 1.4, 5.4, 0], .55, { couleur: c, cotes: 4, brille: .5, trait: false }); for (const s of [-1, 1]) B(f, 3.6, 1.1, 1.1, c, { y: s * 5.6, centre: true, brille: .5, trait: false }); });
  for (let i = 0; i < 11; i++) maillon(-8.6, 141 - i * 11.6, i % 2); for (let i = 0; i < 4; i++) maillon(8.6, 141 - i * 11.6, i % 2);
  C(f, 3, 2, 5, LAITON, { x: -8.6, y: 12, cotes: 12, brille: .9 }); Tu(f, [[-8.6, 13, 0], [-8.6, 8, 0], [-4.8, 4, 0], [-6.4, .4, 0], [-10.6, .6, 0], [-12.4, 4.6, 0]], 1.5, LAITON, { r2: .5, brille: .9, cotes: 8 }); };

/* ═════════ le lierre : de vraies feuilles lobées, pliées sur leur nervure, qui pendent ═════════ */
/* feuille : pointe en bas, pétiole en haut ; solide très plat (10 triangles), le pli accroche la lumière */
const FEUILLE = [[0, .12], [.42, .26], [.62, -.08], [.34, -.34], [0, -.92], [-.34, -.34], [-.62, -.08], [-.42, .26]];
const feuille = (f, x, y, z, s, rx, ry, rz, c) => { const P = FEUILLE.map(([a, b]) => [a * s, b * s, -Math.abs(a) * s * .26]), av = [0, -.24 * s, .2 * s], ar = [0, -.24 * s, -.14 * s], pos = [], idx = []; for (const p of [...P, av, ar]) pos.push(...p); const n = P.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(n, i, j); if (i % 2 === 0) idx.push(n + 1, (i + 2) % n, i); }
  f.maille(pos, idx, { x, y, z, rx, ry, rz, couleur: c, souple: .28 }); };
const VERTS_C = ['#8fb35c', '#a5c56b', '#79a24f', '#b9d381'];
/* feuille de lierre : cinq pointes, pliée sur sa nervure, un côté clair et un côté soutenu ; une seule face, tournée vers +z (8 triangles, sans trait) */
const DEMI = [[0, .06], [.4, .3], [.3, -.1], [.64, -.24], [0, -.92]];
const brin = (f, x, y, z, s, rx, ry, rz, c) => { for (const k of [1, -1]) { const pos = [0, -.26 * s, .14 * s], idx = []; for (const [a, b] of DEMI) pos.push(k * a * s, b * s, a ? -.1 * s : .02 * s); for (let i = 1; i < DEMI.length; i++) k > 0 ? idx.push(0, i + 1, i) : idx.push(0, i, i + 1); f.maille(pos, idx, { x, y, z, rx, ry, rz, couleur: k > 0 ? c : T(c, -.17), souple: .28, trait: false }); } };
D.lierre = (f, v) => { const al = hz(61 + (v | 0) * 29), VERTS = v ? ['#86ab55', '#9dbd66', '#72994b', '#b0cb7a'] : VERTS_C;
  const brins = [[[0, 120, 1], [8, 92, 4], [3, 62, 3], [12, 34, 5], [8, 8, 4]], [[0, 118, 1], [-10, 100, 3], [-8, 78, 4], [-16, 58, 3]], [[1, 112, 1], [16, 98, 3], [18, 76, 4]]];
  brins.forEach((b, k) => { Tu(f, b, .65, '#6a5236', { r2: .25, cotes: 4 }); const N = [28, 16, 10][k];
    for (let i = 0; i < N; i++) { const t = (i + .5) / N * (b.length - 1), j = Math.min(b.length - 2, t | 0), u = t - j, a = b[j], e = b[j + 1], s = i % 2 ? 1 : -1; brin(f, a[0] + (e[0] - a[0]) * u + s * (2.4 + al() * 3.6), a[1] + (e[1] - a[1]) * u + (al() - .5) * 5, a[2] + (e[2] - a[2]) * u + al() * 4 - .5, (4.6 - (t / (b.length - 1)) * 1.4) * (.8 + al() * .45), -.5 + al() * .8, (al() - .5) * 1.3, s * (.2 + al() * .7), VERTS[al() * 4 | 0]); } });
  for (let i = 0; i < 18; i++) brin(f, (al() - .5) * 26, 108 + al() * 15, 2 + al() * 4, 3.4 + al() * 1.6, -.4 + al() * .6, (al() - .5) * 1.4, (al() - .5) * 2.4, VERTS[al() * 4 | 0]); };
})(typeof window !== 'undefined' ? window : globalThis);
