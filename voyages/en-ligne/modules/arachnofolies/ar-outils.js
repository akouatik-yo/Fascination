// Arachnofolies — outils : maths (TAU, clamp, lerp, smoothstep, hypot2, hypot3, angleDiff, mulberry32, distToSegSq,
// segIntersect2D, convexHull2D, rayPolyIntersect), filtre One Euro, caméra (cam) et projection monde -> écran
// (worldToScreen, screenToWorld), position du soleil à l'écran (sunScreenUV, bgBrightnessAt), état partagé AR
// (réglages communs : rosée, vent, nuit, araignées masquées, qualité ; espèce courante).
// Dépend de : rien. Premier script du moteur.
//
// Licences des sources ouvertes reprises dans le moteur (texte complet dans les avis de l'assemblage) :
//  - verlet-js, Copyright 2013 Sub Protocol and other contributors (MIT) : concepts de particules et contraintes,
//    réécrits en 3D (ar-physique.js).
//  - psrdnoise, Copyright 2021 Stefan Gustavson et Ian McEwan (MIT) : bruit des nuanceurs (ar-gl.js).
//  - One Euro Filter, Copyright 2012-2019 Géry Casiez, Nicolas Roussel, Daniel Vogel / Inria (BSD-3-Clause).
//  - goertzeljs, Copyright 2014 Benjamin Titcomb (MIT) : bandes de fréquence par patte (ar-physique.js).
'use strict';

// ---------- Maths ----------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const hypot2 = Math.hypot;
const hypot3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const angleDiff = (a, b) => { let d = (b - a + Math.PI) % TAU; if (d < 0) d += TAU; return d - Math.PI; };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSegSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 1e-8 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t - px, cy = ay + dy * t - py;
  return { d2: cx * cx + cy * cy, t };
}

function segIntersect2D(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax, rY = by - ay, sX = dx - cx, sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-7) return null;
  const t = ((cx - ax) * sY - (cy - ay) * sX) / denom;
  const u = ((cx - ax) * rY - (cy - ay) * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: ax + t * rX, y: ay + t * rY, t, u };
  return null;
}

// ---------- One Euro Filter (Casiez, Roussel, Vogel — CHI 2012, BSD-3-Clause) ----------
class OneEuroFilter {
  constructor(minCutoff = 1.6, beta = 0.018, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }
  _alpha(cutoff, dt) {
    const tau = 1 / (TAU * cutoff);
    return 1 / (1 + tau / dt);
  }
  reset(v = null, t = null) { this.xPrev = v; this.dxPrev = 0; this.tPrev = t; }
  filter(x, t) {
    if (this.xPrev === null) { this.xPrev = x; this.tPrev = t; return x; }
    const dt = Math.max(0.002, Math.min(0.1, t - this.tPrev));
    this.tPrev = t;
    const dx = (x - this.xPrev) / dt;
    const edx = lerp(this.dxPrev, dx, this._alpha(this.dCutoff, dt));
    this.dxPrev = edx;
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const out = lerp(this.xPrev, x, this._alpha(cutoff, dt));
    this.xPrev = out;
    return out;
  }
}

// ---------- Caméra, projection et soleil ----------
const cam = {
  x: 0, y: -12, zoom: 1,
  tx: 0, ty: -12, tzoom: 1,
  minZoom: 0.48, maxZoom: 24,
  w: 1280, h: 720, dpr: 1,
  gazeX: 0, gazeY: 0,
  tgazeX: 0, tgazeY: 0,
  focusZ: 0, tfocusZ: 0,
  locked: false,
  autoOrbit: true,
  fitZoom: 1,
  // Ambiances lues par les nuanceurs (0..1) : nuit, songe (psy, impulsion, kaléidoscope), soie magique
  night: 0, psy: 0, psyPulse: 0, kaleido: 1, magic: 0,
};

function worldToScreen(wx, wy, wz = 0, out = null) {
  const persp = 1 / (1 - wz * 0.00145);
  const px = (wx + wz * cam.gazeX * 1.1 - cam.x) * cam.zoom * persp + cam.w * 0.5;
  const py = (wy + wz * cam.gazeY * 1.1 - cam.y) * cam.zoom * persp + cam.h * 0.5;
  if (out) { out.x = px; out.y = py; out.p = persp; return out; }
  return { x: px, y: py, p: persp };
}

function screenToWorld(sx, sy, wz = 0) {
  const persp = 1 / (1 - wz * 0.00145);
  return {
    x: (sx - cam.w * 0.5) / (cam.zoom * persp) + cam.x - wz * cam.gazeX * 1.1,
    y: (sy - cam.h * 0.5) / (cam.zoom * persp) + cam.y - wz * cam.gazeY * 1.1,
  };
}

function sunScreenUV() {
  return {
    x: 0.80 - cam.gazeX * 0.075 - cam.x * 0.00009,
    y: 0.21 - cam.gazeY * 0.06 - cam.y * 0.00009,
  };
}

function bgBrightnessAt(sx, sy) {
  const u = sx / (cam.w || 1), v = sy / (cam.h || 1);
  const s = sunScreenUV();
  const asp = (cam.w || 1) / (cam.h || 1);
  const dx = (u - s.x) * asp, dy = v - s.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const sun = Math.exp(-d * d * 5.2) * 0.95 + Math.exp(-d * d * 1.15) * 0.28;
  const dx2 = (u - (0.14 - cam.gazeX * 0.04)) * asp, dy2 = v - (0.18 - cam.gazeY * 0.03);
  const rim = Math.exp(-(dx2 * dx2 + dy2 * dy2) * 4.5) * 0.22;
  return clamp(0.06 + sun + rim, 0, 1.2);
}

function convexHull2D(pts) {
  if (pts.length <= 3) return pts.slice();
  const s = pts.slice().sort((a, b) => a.x === b.x ? a.y - b.y : a.x - b.x);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], hi = [];
  for (const p of s) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = s.length - 1; i >= 0; i--) {
    const p = s[i];
    while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop();
    hi.push(p);
  }
  lo.pop(); hi.pop();
  return lo.concat(hi);
}

function rayPolyIntersect(ox, oy, dx, dy, poly) {
  let bestT = 1e9, bestIdx = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const ex = b.x - a.x, ey = b.y - a.y;
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-7) continue;
    const t = ((a.x - ox) * ey - (a.y - oy) * ex) / denom;
    const u = ((a.x - ox) * dy - (a.y - oy) * dx) / denom;
    if (t > 1 && u >= -1e-4 && u <= 1 + 1e-4 && t < bestT) {
      bestT = t; bestIdx = i;
    }
  }
  return { t: bestT < 1e8 ? bestT : 120, edgeIdx: bestIdx };
}

// Loi normale (Box-Muller) et log-normale sur un générateur donné (tailles des gouttes).
function arGauss(rng) {
  const u = Math.max(1e-9, rng()), v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}
function arLogNormal(rng, mediane, sigma) { return mediane * Math.exp(sigma * arGauss(rng)); }

// ---------- État partagé du moteur (lu par tous les fichiers à l'exécution) ----------
// Les réglages sont des cibles ; le moteur les suit en douceur (AR.doux).
const AR = {
  version: 'p1',
  reglages: {
    rosee: 0.55,          // 0 sèche (glu visible en macro) … 1 rosée lourde (chaînettes, gouttes qui glissent et tombent)
    vent: 0.25,           // 0 calme … 1 coup de vent (rafales)
    nuit: 0,              // 0 aube … 1 nuit
    araigneesMasquees: false, // « Masquer les araignées » : les toiles restent, un point de lumière remplace l'araignée
    qualite: 1,           // 0,5 éco … 1 normal … 1,5 fin
    iridescence: 1,       // dosage de l'arc irisé près du soleil
  },
  doux: { rosee: 0.55, vent: 0.25, nuit: 0 }, // valeurs lissées effectivement utilisées
  espece: null,           // paramètres de l'espèce courante (voir ar-orbe.js : ORBE.ESPECES)
  // Accès commodes
  regler(cle, v) { if (cle in this.reglages) this.reglages[cle] = v; },
  suivre(dt) {
    const k = 1 - Math.exp(-dt * 1.8);
    for (const c of ['rosee', 'vent', 'nuit']) this.doux[c] += (this.reglages[c] - this.doux[c]) * k;
  },
};
