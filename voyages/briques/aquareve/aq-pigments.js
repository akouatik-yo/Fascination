'use strict';
// aq-pigments.js — raccourci `$`, constantes de pas, 12 pigments (Kubelka-Munk), mélange soustractif, filtre 1 €, port de perfect-freehand.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// ============================================================================
//  2. DONNÉES — douze godets, optique, filtre, son
// ============================================================================
const $ = id => document.getElementById(id);
const STEP_HZ = 60;
const SIM_RATE = 27;                 // secondes de simulation par seconde réelle
const DT_SIM = SIM_RATE / STEP_HZ;   // 0,45 : pas de temps fixe

// Teintes cibles (masse / lavis) : estimations de fabrication, non mesurées.
// S = diffusion relative au pigment (transparence), dens = vitesse de sédimentation,
// gran = goût du relief, mob = diffusion et Marangoni, floc = floculation, stain = résistance au retrait.
const PIG_RAW = [
  { name: 'Outremer français', code: 'PB29', m: '#152682', t: '#7099f0', S: 0.060, dens: 1.15, gran: 1.00, mob: 0.85, floc: 0.90, stain: 0.35 },
  { name: 'Bleu phtalo', code: 'PB15:3', m: '#0a2a66', t: '#2f9bd8', S: 0.050, dens: 0.35, gran: 0.05, mob: 1.90, floc: 0.10, stain: 0.85 },
  { name: 'Bleu céruléum', code: 'PB35', m: '#1f6b85', t: '#9fd0e2', S: 0.170, dens: 1.30, gran: 0.70, mob: 0.75, floc: 0.30, stain: 0.30 },
  { name: 'Jaune citron', code: 'PY3', m: '#d9c22a', t: '#fdf6c8', S: 0.085, dens: 0.55, gran: 0.10, mob: 1.50, floc: 0.08, stain: 0.25 },
  { name: 'Jaune indien', code: 'PY110', m: '#b3781c', t: '#f2cf7a', S: 0.070, dens: 0.80, gran: 0.35, mob: 1.05, floc: 0.25, stain: 0.40 },
  { name: 'Ocre jaune', code: 'PY43', m: '#b08a3c', t: '#e3cda0', S: 0.130, dens: 1.25, gran: 0.85, mob: 0.70, floc: 0.30, stain: 0.50 },
  { name: 'Terre de Sienne brûlée', code: 'PBr7', m: '#7a2c10', t: '#d9885a', S: 0.090, dens: 0.90, gran: 0.60, mob: 0.85, floc: 0.40, stain: 0.55 },
  { name: 'Ombre brûlée', code: 'PBr7', m: '#3a2a20', t: '#a08b7b', S: 0.070, dens: 1.35, gran: 0.75, mob: 0.65, floc: 0.45, stain: 0.65 },
  { name: 'Rouge de cadmium clair', code: 'PR108', m: '#b0321c', t: '#eb9e82', S: 0.300, dens: 1.10, gran: 0.25, mob: 0.55, floc: 0.20, stain: 0.60 },
  { name: 'Rose quinacridone', code: 'PV19', m: '#9c0c40', t: '#f08ab4', S: 0.035, dens: 0.40, gran: 0.05, mob: 1.75, floc: 0.08, stain: 0.85 },
  { name: 'Vert émeraude', code: 'PG18', m: '#0d5a4a', t: '#7ab9a8', S: 0.050, dens: 0.85, gran: 0.55, mob: 1.00, floc: 0.25, stain: 0.45 },
  { name: 'Blanc de titane', code: 'PW6', m: '#f2eee2', t: '#fffdf8', S: 1.400, dens: 0.30, gran: 0.15, mob: 0.60, floc: 0.05, stain: 0.25 },
];
const s2l = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
const l2s = v => { v = Math.min(Math.max(v, 0), 1); return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; };
function hexLin(h){ const n = parseInt(h.slice(1), 16); return [s2l((n >> 16 & 255) / 255), s2l((n >> 8 & 255) / 255), s2l((n & 255) / 255)]; }
function kmReflect(K, S, X, Rg){
  const s = Math.max(S, 1e-7);
  const a = 1 + K / s;
  const b = Math.sqrt(Math.max(a * a - 1, 1e-12));
  const bs = Math.min(b * s * X, 20);
  const sh = Math.sinh(bs), ch = Math.cosh(bs);
  const c = Math.max(a * sh + b * ch, 1e-9);
  const R = sh / c, T = b / c;
  return R + T * T * Rg / Math.max(1 - R * Rg, 1e-5);
}
function fitK(hexM, hexT, S){
  const Rm = hexLin(hexM), Rt = hexLin(hexT), out = [0, 0, 0];
  for(let ch = 0; ch < 3; ch++){
    let best = Infinity, bK = 0.01;
    for(let lk = Math.log(1e-5); lk <= Math.log(40); lk += 0.03){
      const k = Math.exp(lk);
      const em = kmReflect(k, S, 2.0, 0.90) - Rm[ch];
      const et = kmReflect(k, S, 0.35, 0.90) - Rt[ch];
      const e = em * em * 1.15 + et * et;
      if(e < best){ best = e; bK = k; }
    }
    out[ch] = bK;
  }
  return out;
}
const PIGMENTS = PIG_RAW.map(p => ({ ...p, K: fitK(p.m, p.t, p.S) }));
function cssLin(rgb, a = 1){ return `rgba(${Math.round(255 * l2s(rgb[0]))},${Math.round(255 * l2s(rgb[1]))},${Math.round(255 * l2s(rgb[2]))},${a})`; }
// Couleur d'un godet ou d'une préparation, telle que la verrait l'œil sur du papier blanc.
// K et S s'additionnent linéairement (mélange soustractif de Kubelka-Munk).
function mixCss(v, strength = 1, alpha = 1, onWhite = 0.90){
  let tot = 0; const K = [0, 0, 0]; let S = 0;
  for(let i = 0; i < 12; i++){
    const a = v[i] || 0; if(a <= 0) continue;
    tot += a; S += a * PIGMENTS[i].S;
    for(let c = 0; c < 3; c++) K[c] += a * PIGMENTS[i].K[c];
  }
  if(tot < 1e-9) return null;
  const R = [0, 1, 2].map(c => kmReflect(K[c] * strength, Math.max(S * strength, S * strength + 1e-4), 1.0, onWhite));
  return cssLin(R, alpha);
}
const PIG_CSS = PIGMENTS.map((p, i) => { const v = new Array(12).fill(0); v[i] = 1; return mixCss(v, 1.0); });
const PIG_CSS_DARK = PIGMENTS.map((p, i) => { const v = new Array(12).fill(0); v[i] = 1; return mixCss(v, 2.2); });
// Matrices optiques (colonnes = pigments d'un groupe) : (K_r, K_g, K_b, S)
const KM_MATS = [0, 1, 2].map(g => {
  const m = new Float32Array(16);
  for(let j = 0; j < 4; j++){
    const i = g * 4 + j;
    if(i >= 12) continue;
    const p = PIGMENTS[i];
    m[j * 4 + 0] = p.K[0]; m[j * 4 + 1] = p.K[1]; m[j * 4 + 2] = p.K[2]; m[j * 4 + 3] = p.S;
  }
  return m;
});
const PROP = ['dens', 'gran', 'mob', 'floc', 'stain'].reduce((acc, key) => {
  acc[key] = [0, 1, 2].map(g => Float32Array.from({ length: 4 }, (_, j) => {
    const i = g * 4 + j; return i < 12 ? PIGMENTS[i][key] : 0;
  }));
  return acc;
}, {});

// 1€ Filter (Casiez, Roussel, Vogel, CHI 2012) — lissage adaptatif à la vitesse
class OneEuro {
  constructor(mc = 1.9, beta = 0.018, dc = 1.0){ this.mc = mc; this.beta = beta; this.dc = dc; this.x = null; this.dx = 0; this.t = 0; }
  reset(){ this.x = null; this.dx = 0; }
  a(dt, cut){ const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / Math.max(dt, 1e-4)); }
  f(v, t){
    if(this.x === null){ this.x = v; this.t = t; return v; }
    const dt = Math.max(t - this.t, 1 / 240); this.t = t;
    const ed = (v - this.x) / dt;
    this.dx += this.a(dt, this.dc) * (ed - this.dx);
    this.x += this.a(dt, this.mc + this.beta * Math.abs(this.dx)) * (v - this.x);
    return this.x;
  }
}

// Son : bruit rose bouclé, lit humide feutré, râpe sèche, claquement du couvercle, gouttes.
// perfect-freehand point filtering (Stephen Ruiz Ltd, MIT License, 2021).
// Copyright (c) 2021 Stephen Ruiz Ltd. Permission is hereby granted, free of charge,
// to any person obtaining a copy of this software and associated documentation files
// (the "Software"), to deal in the Software without restriction, including without
// limitation the rights to use, copy, modify, merge, publish, distribute, sublicense,
// and/or sell copies, subject to inclusion of this notice. THE SOFTWARE IS PROVIDED
// "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
// Local, dependency-free port of perfect-freehand's getStrokePoints interpolation.
function pfStrokePoints(input, options = {}){
  if(!input || input.length === 0) return [];
  const streamline = options.streamline ?? 0.42;
  const size = options.size ?? 8;
  const complete = options.last ?? false;
  const t = 0.15 + (1 - streamline) * 0.85;
  let pts = input.map(p => [p[0], p[1], p[2] ?? 0.5]);
  const lrp = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (a[2] || 0.5) + ((b[2] || 0.5) - (a[2] || 0.5)) * f];
  if(pts.length === 2){ const first = pts[0], last = pts[1]; pts = [first]; for(let i = 1; i < 5; i++) pts.push(lrp(first, last, i / 4)); }
  if(pts.length === 1) pts = [pts[0], [pts[0][0] + 1, pts[0][1] + 1, pts[0][2]]];
  const result = [{ point: [pts[0][0], pts[0][1]], pressure: Number.isFinite(pts[0][2]) ? pts[0][2] : 0.25, vector: [1, 1], distance: 0, runningLength: 0 }];
  let prev = result[0], run = 0, reached = false, max = pts.length - 1;
  for(let i = 1; i < pts.length; i++){
    const point = complete && i === max ? [pts[i][0], pts[i][1]] : lrp(prev.point, pts[i], t).slice(0, 2);
    if(point[0] === prev.point[0] && point[1] === prev.point[1]) continue;
    const dx = point[0] - prev.point[0], dy = point[1] - prev.point[1], distance = Math.hypot(dx, dy);
    run += distance;
    if(i < max && !reached){ if(run < size * 0.18) continue; reached = true; }
    const len = Math.max(distance, 1e-6);
    prev = { point, pressure: Number.isFinite(pts[i][2]) ? pts[i][2] : 0.5, vector: [-dx / len, -dy / len], distance, runningLength: run };
    result.push(prev);
  }
  if(result.length > 1) result[0].vector = result[1].vector;
  return result;
}
