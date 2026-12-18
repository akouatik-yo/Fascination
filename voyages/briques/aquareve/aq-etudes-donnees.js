'use strict';
// aq-etudes-donnees.js — actions minutées (trait, goutte, pente, séchage), `STUDIES`, `SPRING`, charges `P` et `M`.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
function evalCubic(pts, t) {
  const n = pts.length - 1;
  const f = t * n;
  const i = Math.min(Math.floor(f), n - 1);
  const lt = f - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[Math.min(n, i + 2)];
  const t2 = lt * lt, t3 = t2 * lt;
  const cat = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * lt + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { u: cat(p0[0], p1[0], p2[0], p3[0]), v: cat(p0[1], p1[1], p2[1], p3[1]) };
}

function makeStrokeAction(t0, t1, pts, opts) {
  return { type: 'stroke', t0, t1, pts, prevT: t0, arc: 0, seed: 1 + Math.random() * 80, done: false, ...opts };
}
function makeDropAction(t, u, v, rNorm, waterLoad, pigLoad, pigId) {
  return { type: 'drop', t, u, v, rNorm, waterLoad, pigLoad, pigId, seed: 1 + Math.random() * 80, done: false };
}
function makeTiltAction(t, tx, ty) {
  return { type: 'tilt', t, tx, ty, done: false };
}
function makeDryAction(t, mul) {
  return { type: 'dry', t, mul, done: false };
}

const STUDIES = [
  {
    name: 'Trait bleu',
    caption: 'Étude I · Le trait bleu — moitié droite mouillée',
    duration: 54,
    build() {
      const ws = engine.simW >= engine.simH ? 3.15 : 2.35;
      return [
        // 1. Wet the right half freely with clear water (passes organiques qui se chevauchent, sans bande sèche)
        makeStrokeAction(0.05, 0.30, [[0.565, 0.08], [0.545, 0.38], [0.575, 0.68], [0.555, 0.92]], { pigId: -1, size: ws, water: 0.88, pig: 0, press: 0.96 }),
        makeStrokeAction(0.24, 0.49, [[0.675, 0.91], [0.655, 0.60], [0.685, 0.32], [0.665, 0.09]], { pigId: -1, size: ws * 1.04, water: 0.90, pig: 0, press: 0.96 }),
        makeStrokeAction(0.42, 0.67, [[0.785, 0.10], [0.765, 0.42], [0.795, 0.72], [0.775, 0.90]], { pigId: -1, size: ws * 1.04, water: 0.86, pig: 0, press: 0.94 }),
        makeStrokeAction(0.58, 0.82, [[0.895, 0.86], [0.875, 0.52], [0.905, 0.22]], { pigId: -1, size: ws * 0.98, water: 0.80, pig: 0, press: 0.92 }),
        // Plump clear water pockets awaiting the advancing blue tongues
        makeDropAction(0.84, 0.64, 0.69, 1.45, 0.94, 0, -1),
        makeDropAction(0.92, 0.76, 0.30, 1.55, 0.96, 0, -1),
        makeDropAction(1.00, 0.86, 0.60, 1.35, 0.90, 0, -1),
        makeDropAction(1.06, 0.59, 0.31, 1.25, 0.88, 0, -1),
        // 2. One single expressive French Ultramarine stroke from dry left to wet right!
        makeStrokeAction(1.36, 2.52, [
          [0.12, 0.49], [0.26, 0.515], [0.43, 0.505], [0.55, 0.495], [0.70, 0.512], [0.82, 0.488]
        ], { pigId: 0, size: 1.02, water: 0.50, pig: 0.96, pressCurve: t => 0.36 + 0.62 * Math.sin(Math.min(t * 1.10, 1) * Math.PI) }),
        // 3. Gentle contemplative tilt so the wet front turns while blue grains remain in the hollows
        makeTiltAction(10.5, 0.32, -0.38),
        makeTiltAction(20.0, -0.18, -0.26),
        makeTiltAction(28.5, 0.14, 0.18),
        makeTiltAction(36.0, 0.0, 0.0),
      ];
    },
  },
  {
    name: 'Bande oblique',
    caption: 'Étude II · La bande oblique — outremer & Sienne',
    duration: 48,
    build() {
      return [
        makeStrokeAction(0.08, 0.46, [[0.18, 0.18], [0.38, 0.38], [0.62, 0.60], [0.84, 0.82]], { pigId: -1, size: 2.35, water: 0.94, pig: 0, press: 0.98 }),
        makeStrokeAction(0.40, 0.72, [[0.24, 0.14], [0.48, 0.36], [0.70, 0.56], [0.88, 0.74]], { pigId: -1, size: 1.9, water: 0.88, pig: 0, press: 0.95 }),
        makeDropAction(0.78, 0.46, 0.48, 1.3, 0.94, 0, -1),
        makeDropAction(0.86, 0.64, 0.64, 1.3, 0.92, 0, -1),
        makeStrokeAction(1.15, 2.05, [[0.14, 0.64], [0.36, 0.56], [0.58, 0.44], [0.82, 0.32]], { pigId: 1, size: 0.88, water: 0.56, pig: 0.92, pressCurve: t => 0.32 + 0.64 * Math.sin(t * Math.PI) }),
        makeStrokeAction(2.15, 3.05, [[0.26, 0.80], [0.44, 0.62], [0.60, 0.42], [0.76, 0.20]], { pigId: 0, size: 0.86, water: 0.54, pig: 0.94, pressCurve: t => 0.30 + 0.66 * Math.sin(t * Math.PI) }),
        makeTiltAction(8.0, 0.38, 0.30),
        makeTiltAction(18.0, -0.30, -0.32),
        makeTiltAction(28.0, 0.0, 0.0),
      ];
    },
  },
  {
    name: 'Auréole satinée',
    caption: 'Étude III · L’auréole satinée — gouttes claires sur lavis',
    duration: 46,
    build() {
      return [
        makeStrokeAction(0.05, 0.42, [[0.22, 0.50], [0.44, 0.52], [0.66, 0.49], [0.80, 0.51]], { pigId: -1, size: 2.55, water: 0.62, pig: 0, press: 0.96 }),
        makeStrokeAction(0.36, 0.82, [[0.24, 0.56], [0.42, 0.60], [0.62, 0.54], [0.78, 0.58]], { pigId: 2, size: 1.85, water: 0.88, pig: 0.92, press: 0.96 }),
        makeStrokeAction(0.76, 1.18, [[0.26, 0.44], [0.46, 0.42], [0.64, 0.46], [0.76, 0.42]], { pigId: 0, size: 1.80, water: 0.86, pig: 0.86, press: 0.95 }),
        // Wait gently as the wash evaporates down to the exact satin sheen
        makeDryAction(1.5, 1.85),
        makeDryAction(6.4, 1.0),
        // Drop pure water beads right at the satin moment -> lacy backrun auréoles!
        makeDropAction(6.6, 0.40, 0.52, 0.88, 0.98, 0, -1),
        makeDropAction(7.4, 0.58, 0.48, 0.96, 0.98, 0, -1),
        makeDropAction(8.2, 0.49, 0.58, 0.74, 0.95, 0, -1),
        makeDropAction(9.0, 0.67, 0.53, 0.80, 0.96, 0, -1),
        makeTiltAction(20.0, 0.16, -0.14),
        makeTiltAction(29.0, 0.0, 0.0),
      ];
    },
  },
  {
    name: 'Le baiser de l’eau',
    caption: 'Étude IV · Le baiser de l’eau — pont capillaire',
    duration: 44,
    build() {
      const ref = Math.min(engine.simW, engine.simH) / 480;
      const gap = (r1, r2, extra) => (22 * (r1 + r2) + extra) * ref;
      const offU = d => d / engine.simW;
      const offV = d => d / engine.simH;
      return [
        // Central rich pool of ultramarine & sienna
        makeDropAction(0.20, 0.50, 0.50, 1.55, 0.98, 1.00, 0),
        makeDropAction(0.32, 0.508, 0.508, 1.25, 0.94, 0.72, 1),
        makeDropAction(0.42, 0.492, 0.492, 1.15, 0.92, 0.98, 0),
        // Plump clear water drops placed ~4 cells (1 mm) outside the pool rim (aspect-independent!)
        makeDropAction(0.90, 0.50 + offU(gap(1.55, 1.35, 4.5)), 0.50 + offV(6 * ref), 1.35, 0.99, 0, -1),
        makeDropAction(1.25, 0.50 - offU(gap(1.55, 1.30, 4.2)), 0.50 - offV(8 * ref), 1.30, 0.99, 0, -1),
        makeDropAction(1.60, 0.50 + offU(4 * ref), 0.50 + offV(gap(1.55, 1.25, 4.5)), 1.25, 0.99, 0, -1),
        makeDropAction(1.95, 0.50 - offU(5 * ref), 0.50 - offV(gap(1.55, 1.20, 4.2)), 1.20, 0.98, 0, -1),
        makeTiltAction(14.0, 0.24, -0.22),
        makeTiltAction(24.0, -0.20, 0.18),
        makeTiltAction(33.0, 0.0, 0.0),
      ];
    },
  },
];

const SPRING = [
  { id:'isle', title:'L’Isle au petit matin', sub:'La brume tient les deux berges ensemble.' },
  { id:'rain', title:'Après la pluie', sub:'Cuivre, mousses, quartz — et une présence sous la feuille.' },
  { id:'unplanned', title:'La page que tu n’avais pas prévue', sub:'Une fleur de feu dans une nuit bleue.' }
];
const P = (id, amount = 1) => { const v = new Array(12).fill(0); if(id >= 0) v[id] = amount; return v; };
function M(entries){ const v = new Array(12).fill(0); for(const [i,a] of entries) v[i] = a; return v; }
