'use strict';
// aq-pigments.js — raccourci `$`, constantes de pas et 12 pigments (repris de la brique aquarelle), filtre 1 €, port de perfect-freehand.
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// ============================================================================
//  2. DONNÉES — douze godets (brique), filtre, trait
// ============================================================================
const $ = id => document.getElementById(id);
// Les douze pigments (Kubelka-Munk), leurs tables optiques, la conversion sRGB et les constantes de pas viennent de la brique ../aquarelle/aquarelle.js (AQUARELLE.pigments) :
// une seule source pour la feuille de la brique et pour Aquarêve.
const { PIGMENTS, PIG_CSS, PIG_CSS_DARK, KM_MATS, PROP, s2l, l2s, kmReflect, fitK, mixCss, STEP_HZ, SIM_RATE, DT_SIM } = AQUARELLE.pigments;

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
