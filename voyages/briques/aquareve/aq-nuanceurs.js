'use strict';
// aq-nuanceurs.js — les 13 programmes GLSL ES 3.00 (papier, flou, copie, geste, vitesses MAC, advection, eau, dépôt ×3, optique, sonde, point, rendu, psychédélique) et le bruit psrdnoise (MIT, en commentaire).
// Script classique (pas de module, pas d'IIFE) : les déclarations de premier niveau sont partagées entre tous les fichiers.
// ============================================================================
//  1. SHADERS — papier, flou, copie
// ============================================================================
const VERT = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// psrdnoise2.glsl — Stefan Gustavson & Ian McEwan, 2021-12-02, MIT License.
// Copyright (c) 2021 Stefan Gustavson and Ian McEwan. https://github.com/stegu/psrdnoise
// Permission is hereby granted, free of charge, to any person obtaining a copy of this
// software and associated documentation files (the "Software"), to deal in the Software
// without restriction, including without limitation the rights to use, copy, modify,
// merge, publish, distribute, sublicense, and/or sell copies of the Software, subject to
// including this notice. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
const PSRD = `
float psrdnoise(vec2 x, vec2 period, float alpha, out vec2 gradient){
  vec2 uv = vec2(x.x + x.y * 0.5, x.y);
  vec2 i0 = floor(uv), f0 = fract(uv);
  float cmp = step(f0.y, f0.x);
  vec2 o1 = vec2(cmp, 1.0 - cmp);
  vec2 i1 = i0 + o1, i2 = i0 + vec2(1.0);
  vec2 v0 = vec2(i0.x - i0.y * 0.5, i0.y);
  vec2 v1 = vec2(v0.x + o1.x - o1.y * 0.5, v0.y + o1.y);
  vec2 v2 = vec2(v0.x + 0.5, v0.y + 1.0);
  vec2 x0 = x - v0, x1 = x - v1, x2 = x - v2;
  vec3 iu, iv;
  if(any(greaterThan(period, vec2(0.0)))){
    vec3 xw = vec3(v0.x, v1.x, v2.x), yw = vec3(v0.y, v1.y, v2.y);
    if(period.x > 0.0) xw = mod(xw, period.x);
    if(period.y > 0.0) yw = mod(yw, period.y);
    iu = floor(xw + 0.5 * yw + 0.5); iv = floor(yw + 0.5);
  } else { iu = vec3(i0.x, i1.x, i2.x); iv = vec3(i0.y, i1.y, i2.y); }
  vec3 h = mod(iu, 289.0);
  h = mod((h * 51.0 + 2.0) * h + iv, 289.0);
  h = mod((h * 34.0 + 10.0) * h, 289.0);
  vec3 psi = h * 0.07482 + alpha;
  vec2 g0 = vec2(cos(psi.x), sin(psi.x));
  vec2 g1 = vec2(cos(psi.y), sin(psi.y));
  vec2 g2 = vec2(cos(psi.z), sin(psi.z));
  vec3 w = max(0.8 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 1e-6);
  vec3 w2 = w * w, w4 = w2 * w2;
  vec3 gd = vec3(dot(g0, x0), dot(g1, x1), dot(g2, x2));
  vec3 dw = -8.0 * w2 * w * gd;
  gradient = 10.9 * (w4.x * g0 + dw.x * x0 + w4.y * g1 + dw.y * x1 + w4.z * g2 + dw.z * x2);
  return 10.9 * dot(w4, gd);
}`;

// Papier coton procédural : dents de feutre superposées, fibres, canaux capillaires,
// absorption et encollage. Trois papiers : satiné, grain fin, torchon. En mode chutes,
// la feuille est coupée en trois bandes (une par papier) séparées par une marge morte.
const FS_PAPER = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform float uCellMm, uSeed, uRough, uSatin;
uniform int uStripes;
layout(location = 0) out vec4 oPaper; // (hauteur, capacité, encollage, fibre)
layout(location = 1) out vec4 oFlow;  // (direction, floculation, veine)
${PSRD}
vec2 hash22(vec2 p, float s){
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973) + s);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
vec2 hash22b(vec2 p, float s){ return hash22(p + vec2(19.7, 43.3), s + 7.13); }
float gaussTooth(vec2 p, float seed){
  vec2 ip = floor(p); float acc = 0.0;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 c = ip + vec2(float(i), float(j));
    vec2 r1 = hash22(c, seed), r2 = hash22b(c, seed);
    vec2 ctr = c + r1;
    float ph = 0.28 + 0.72 * r2.x;
    float sig = 0.30 + 0.32 * r2.y;
    vec2 d = p - ctr;
    acc += ph * exp(-dot(d, d) / (2.0 * sig * sig));
  }
  return clamp((acc - 0.18) / 1.05, 0.0, 1.0);
}
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main(){
  vec2 mm = gl_FragCoord.xy * uCellMm;
  vec2 off = vec2(uSeed * 13.7, uSeed * 29.3);
  float rough = uRough, satin = uSatin;
  bool dead = false;
  if(uStripes == 1){
    float bc = gl_FragCoord.x / uSize.x * 3.0;
    float bi = floor(bc), lc = fract(bc);
    rough = (bi > 1.5) ? 1.0 : 0.0;
    satin = (bi < 0.5) ? 1.0 : 0.0;
    dead = (lc < 0.03 || lc > 0.97);
  }
  vec2 Z = vec2(0.0), g;
  float s1 = mix(0.95, 1.75, rough), s2 = mix(0.48, 0.85, rough), s3 = mix(0.29, 0.36, rough);
  float t1 = gaussTooth(mm / s1 + off * 0.11, uSeed * 1.13);
  float t2 = gaussTooth(mm / s2 + off * 0.23, uSeed * 2.41);
  float t3 = gaussTooth(mm / s3 + off * 0.37, uSeed * 3.77);
  float nBroad = 0.5 + 0.5 * psrdnoise(mm * 0.09 + off * 0.03, Z, 0.0, g);
  float nMed   = 0.5 + 0.5 * psrdnoise(mm * 0.32 + off * 0.07, Z, 0.4, g);
  float nFine  = 0.5 + 0.5 * psrdnoise(mm * 1.65 + off * 0.19, Z, 1.1, g);
  float fib = 0.0; vec2 fibDir = vec2(0.0);
  for(int k = 0; k < 4; k++){
    float ang = float(k) * 0.7854 + uSeed * 0.37 + 0.18 * float(k * k);
    vec2 rp = rot2(ang) * (mm + off * (0.05 * float(k + 1)));
    float fn = psrdnoise(vec2(rp.x * 0.38, rp.y * 3.6), Z, 0.0, g);
    float ridge = pow(max(1.0 - abs(fn), 1e-6), 5.0);
    fib += ridge * 0.28;
    fibDir += vec2(cos(ang), sin(ang)) * (ridge - 0.15);
  }
  fib = clamp(fib, 0.0, 1.0);
  vec2 gw1, gw2, gv1, gv2;
  float wx = psrdnoise(mm * 0.085 + off * 0.04, Z, 0.2, gw1);
  float wy = psrdnoise(mm * 0.085 + off * 0.06 + vec2(37.2, 14.8), Z, 0.8, gw2);
  vec2 wmm = mm + vec2(wx, wy) * 5.8;
  float v1 = psrdnoise(wmm * 0.13 + off * 0.06, Z, 0.0, gv1);
  float v2 = psrdnoise(wmm * 0.31 + vec2(v1 * 1.6, -v1 * 1.2) + off * 0.09, Z, 0.5, gv2);
  float v3 = psrdnoise(wmm * 0.68 + off * 0.13, Z, 1.2, g);
  float r1 = pow(max(1.0 - abs(v1), 1e-6), 2.6);
  float r2 = pow(max(1.0 - abs(v2), 1e-6), 2.2);
  float r3 = pow(max(1.0 - abs(v3), 1e-6), 1.8);
  float vein = clamp(0.56 * r1 + 0.34 * r2 + 0.16 * r3, 0.0, 1.0);
  vec2 fDir = vec2(-gv1.y, gv1.x) * 1.4 + vec2(-gv2.y, gv2.x) * 0.9 + fibDir * 0.65;
  float flen = length(fDir);
  fDir = (flen > 1e-4) ? fDir / flen : vec2(1.0, 0.0);
  float fl1 = 0.5 + 0.5 * psrdnoise(mm * 0.42 + off * 0.17 + vec2(5.1, 9.3), Z, 0.0, g);
  float fl2 = 0.5 + 0.5 * psrdnoise(mm * 0.98 + off * 0.29 + vec2(11.4, 2.7), Z, 0.7, g);
  float floc = clamp(0.64 * fl1 + 0.36 * fl2, 0.0, 1.0);
  float hRaw = 0.46 * t1 + 0.24 * t2 + 0.09 * t3 + 0.07 * nBroad + 0.08 * nMed + 0.06 * nFine + 0.08 * fib - 0.06 * vein;
  float h = clamp((hRaw - 0.5) * mix(1.22, 1.52, rough) * (1.0 - 0.70 * satin) + 0.5, 0.0, 1.0);
  float nS1 = 0.5 + 0.5 * psrdnoise(mm * 0.065 + off * 0.02 + vec2(21.0, 7.0), Z, 0.0, g);
  float nS2 = 0.5 + 0.5 * psrdnoise(mm * 0.22 + off * 0.05 + vec2(3.0, 29.0), Z, 0.6, g);
  float cap = clamp(0.32 + 0.28 * (1.0 - h) + 0.20 * nS1 + 0.12 * nS2 + 0.08 * vein, 0.08, 1.0);
  float sizing = clamp(mix(0.64, 0.96, 0.52 * nS1 + 0.32 * nS2 + 0.16 * h) - 0.09 * vein - 0.05 * rough + 0.20 * satin, 0.45, 0.99);
  if(dead){ h = 0.5; cap = 0.012; sizing = 1.0; fib = 0.0; }
  oPaper = vec4(h, cap, sizing, fib);
  oFlow = dead ? vec4(0.0, 0.0, 0.5, 0.0) : vec4(fDir, floc, vein);
}`;

// Flou demi-résolution de l'eau : (masque mouillé lissé, eau, eau absorbée, 0)
const FS_BLUR = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSrc;
uniform ivec2 uSrcSize;
uniform int uPass;
out vec4 oCol;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 stepD = (uPass == 0) ? ivec2(1, 0) : ivec2(0, 1);
  ivec2 base = (uPass == 0) ? ivec2(p.x * 2 + 1, p.y * 2 + 1) : p;
  float wk[9] = float[9](0.05, 0.09, 0.14, 0.18, 0.20, 0.18, 0.14, 0.09, 0.05);
  vec4 acc = vec4(0.0); float wsum = 0.0;
  for(int k = -4; k <= 4; k++){
    ivec2 c = clamp(base + stepD * k, ivec2(0), uSrcSize - ivec2(1));
    vec4 s = texelFetch(uSrc, c, 0);
    vec4 v = (uPass == 0) ? vec4(smoothstep(0.002, 0.016, s.r), s.r, s.g, 0.0) : s;
    float w = wk[k + 4];
    acc += v * w; wsum += w;
  }
  oCol = acc / wsum;
}`;

const FS_COPY = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uTex;
out vec4 oCol;
void main(){ oCol = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0); }`;

// Grand shader du geste : mode 0 pinceau, 1 goutte, 2 absorption, 3 remplissage rectangulaire,
// 4 remplissage dans un masque (feuille de chêne). Sorties : eau + trois groupes de pigments.
const FS_BRUSH = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uG0, uG1, uG2, uPaper, uMask, uProtect;
uniform ivec2 uSize;
uniform int uMode, uKind, uMaskCh;
uniform vec2 uP0, uP1, uDir;
uniform float uRadius, uPress, uArc, uWaterLoad, uPigLoad, uWaterT, uPigT, uAbsorb, uSeed;
uniform vec4 uLoad0, uLoad1, uLoad2;
uniform vec4 uFill0, uFill1, uFill2, uRect;
uniform vec3 uBand;uniform float uFillW, uFillWRate, uFillPRate, uRectSoft, uPart, uShield;
layout(location = 0) out vec4 oW;
layout(location = 1) out vec4 oG0;
layout(location = 2) out vec4 oG1;
layout(location = 3) out vec4 oG2;
void main(){
  ivec2 ic = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uWater, ic, 0);
  vec4 G0 = texelFetch(uG0, ic, 0);
  vec4 G1 = texelFetch(uG1, ic, 0);
  vec4 G2 = texelFetch(uG2, ic, 0);
  vec4 pap = texelFetch(uPaper, ic, 0);
  vec4 rW = W, rG0 = G0, rG1 = G1, rG2 = G2;

  // ---------- remplissages guidés (études) ----------
  if(uMode == 3 || uMode == 4){
    float mask = 1.0;
    float pWeight = 1.0;
    if(uMode == 3){
      vec2 uv = gl_FragCoord.xy / vec2(uSize);
      float mx = smoothstep(uRect.x - uRectSoft, uRect.x + uRectSoft, uv.x) * (1.0 - smoothstep(uRect.z - uRectSoft, uRect.z + uRectSoft, uv.x));
      float my = smoothstep(uRect.y - uRectSoft, uRect.y + uRectSoft, uv.y) * (1.0 - smoothstep(uRect.w - uRectSoft, uRect.w + uRectSoft, uv.y));
      mask = mx * my;
    } else {
      if(uMaskCh < 0){ mask = 1.0; }
      else {
        vec4 mk = texture(uMask, gl_FragCoord.xy / vec2(uSize));
        mask = (uMaskCh == 0) ? mk.r : ((uMaskCh == 1) ? mk.g : mk.b);
        pWeight = (uPart != 0.0) ? mix(1.0 - mk.a, mk.a, step(0.0, uPart)) : 1.0;
      }
    }
    float protect = texture(uProtect, gl_FragCoord.xy / vec2(uSize)).r;
    mask *= mix(1.0, 1.0 - protect, uShield);
    if(uBand.y>0.){
      vec2 uv=gl_FragCoord.xy/vec2(uSize);
      float pos=uBand.z<.5?uv.x:uBand.z<1.5?1.-uv.x:1.-uv.y;
      float tooth=texelFetch(uPaper,ic,0).r;
      pos=clamp(pos+.015*sin(uv.y*17.+uv.x*13.)+.028*(tooth-.5),0.,.99999);
      mask*=step(uBand.x,pos)*(1.-step(uBand.y,pos))*clamp(1.26-.68*tooth,.5,1.2);
    }
    if(mask > 0.002){
      if(uFillWRate > 0.0) rW.r = min(rW.r + max(uFillW - rW.r, 0.0) * uFillWRate * mask, 0.90);
      if(uFillPRate > 0.0 && pWeight > 0.0001){
        rG0 += max(uFill0 - G0, vec4(0.0)) * uFillPRate * mask * pWeight;
        rG1 += max(uFill1 - G1, vec4(0.0)) * uFillPRate * mask * pWeight;
        rG2 += max(uFill2 - G2, vec4(0.0)) * uFillPRate * mask * pWeight;
      }
    }
    oW = rW; oG0 = rG0; oG1 = rG1; oG2 = rG2;
    return;
  }

  vec2 P = gl_FragCoord.xy;
  float r = max(uRadius, 1.2);

  // ---------- gomme de réserve (mode 5) : une pellicule de latex posée dans W.a ; l'eau ne pénètre plus le papier
  // dessous, la couleur reste en surface et part avec la gomme quand on la frotte ----------
  if(uMode == 5){
    vec2 AB = uP1 - uP0;
    float ab2 = dot(AB, AB);
    float t = (ab2 > 1e-6) ? clamp(dot(P - uP0, AB) / ab2, 0.0, 1.0) : 0.0;
    float d = length(P - (uP0 + AB * t));
    float edge = r * (0.92 + 0.10 * sin(t * 13.0 + uSeed) + 0.06 * (pap.r - 0.5));
    float cov = 1.0 - smoothstep(edge * 0.78, edge, d);
    rW.a = max(W.a, cov);
    oW = rW; oG0 = G0; oG1 = G1; oG2 = G2;
    return;
  }

  // ---------- sel (mode 6) : un grain boit l'eau en étoile et chasse le pigment mobile vers ses bords ----------
  if(uMode == 6){
    vec2 rel = P - uP0;
    float dist = length(rel);
    if(dist > r * 1.5){ oW = W; oG0 = G0; oG1 = G1; oG2 = G2; return; }
    float ang = atan(rel.y, rel.x);
    float arms = 0.58 + 0.42 * pow(abs(cos(ang * 2.5 + uSeed)), 2.2) + 0.16 * sin(ang * 7.0 - uSeed * 1.3) + 0.12 * (pap.r - 0.5);
    float rs = r * arms;
    float inside = 1.0 - smoothstep(rs * 0.55, rs, dist);
    float ring = smoothstep(rs * 0.85, rs * 1.02, dist) * (1.0 - smoothstep(rs * 1.02, rs * 1.38, dist));
    float eff = smoothstep(0.005, 0.03, W.r) * (1.0 - 0.55 * smoothstep(0.11, 0.30, W.r)) * uAbsorb;
    float a = clamp(inside * eff, 0.0, 0.9);
    rW.r = W.r * (1.0 - a * 0.85);
    rW.g = W.g + W.r * a * 0.35;
    vec4 keep = vec4(1.0 - a * 0.82);
    vec4 gain = vec4(1.0 + ring * eff * 0.55);
    rG0 = G0 * keep * gain; rG1 = G1 * keep * gain; rG2 = G2 * keep * gain;
    oW = rW; oG0 = rG0; oG1 = rG1; oG2 = rG2;
    return;
  }

  // ---------- absorption : pinceau assoiffé, doigt, papier absorbant ----------
  if(uMode == 2){
    vec2 AB = uP1 - uP0;
    float ab2 = dot(AB, AB);
    float t = (ab2 > 1e-6) ? clamp(dot(P - uP0, AB) / ab2, 0.0, 1.0) : 0.0;
    vec2 rel = P - (uP0 + AB * t);
    float d = length(rel);
    if(d < r * 1.15){
      float pr = 1.0 - smoothstep(r * 0.30, r * 1.15, d);
      float awake = smoothstep(0.004, 0.030, W.r);
      float a = clamp(pr * uAbsorb * awake, 0.0, 0.95);
      rW.r = W.r * (1.0 - a * 0.88);
      vec4 keep = vec4(1.0) * (1.0 - a * 0.92);
      rG0 = G0 * keep; rG1 = G1 * keep; rG2 = G2 * keep;
    }
    oW = rW; oG0 = rG0; oG1 = rG1; oG2 = rG2;
    return;
  }

  // ---------- pipette ----------
  if(uMode == 1){
    vec2 rel = P - uP0;
    float dist = length(rel);
    if(dist > r * 1.25){ oW = W; oG0 = G0; oG1 = G1; oG2 = G2; return; }
    float ang = atan(rel.y, rel.x);
    float wobble = 1.0 + 0.06 * sin(ang * 3.0 + uSeed) + 0.04 * cos(ang * 5.0 - uSeed * 1.7) + 0.07 * (0.5 - pap.r);
    float rn = dist / max(r * wobble, 1e-3);
    if(rn < 1.0){
      float dome = sqrt(max(1.0 - rn * rn, 0.0));
    float protect = texture(uProtect, gl_FragCoord.xy / vec2(uSize)).r;
    float rim = (1.0 - smoothstep(0.86, 1.0, rn)) * mix(1.0, 1.0 - protect, uShield);
      float targetW = (0.20 + 0.28 * uWaterLoad) * (0.45 + 0.55 * dome) * rim;
      float addW = max(targetW - W.r * 0.45, 0.0) * 0.85 * rim;
      rW.r = min(W.r + addW, 0.86);
      if(uPigLoad > 0.001){
        float tg = (0.45 + 1.25 * uPigLoad) * (0.42 + 0.58 * dome) * rim * 0.62;
        rG0 = G0 + uLoad0 * tg; rG1 = G1 + uLoad1 * tg; rG2 = G2 + uLoad2 * tg;
      }
    }
    oW = rW; oG0 = rG0; oG1 = rG1; oG2 = rG2;
    return;
  }

  // ---------- pinceau ----------
  vec2 AB = uP1 - uP0;
  float ab2 = dot(AB, AB);
  float t = (ab2 > 1e-6) ? clamp(dot(P - uP0, AB) / ab2, 0.0, 1.0) : 0.0;
  vec2 rel = P - (uP0 + AB * t);
  float dist = length(rel);
  if(dist > r * 2.4){ oW = W; oG0 = G0; oG1 = G1; oG2 = G2; return; }
  vec2 fwd = (length(uDir) > 1e-4) ? normalize(uDir) : vec2(1.0, 0.0);
  vec2 side = vec2(-fwd.y, fwd.x);
  float along = dot(rel, fwd), across = dot(rel, side);
  float taper = clamp(1.0 - 0.22 * (along / r) * (1.2 - 0.7 * uPress), 0.5, 1.15);
  vec2 q; float dn; float coverEdge = 0.6;
  if(uKind == 1){
    q = vec2(along / (r * 0.85), across / (r * 1.75 * taper));
    dn = max(abs(q.x), abs(q.y)); coverEdge = 0.95;
  } else if(uKind == 2){
    q = vec2(along / (r * 1.35), across / (r * 0.80 * taper)); dn = length(q);
  } else if(uKind == 3){
    q = vec2(along / (r * 1.05), across / (r * 1.10 * taper)); dn = length(q);
  } else {
    q = vec2(along / (r * 1.05), across / (r * taper)); dn = length(q);
  }
  float baseCover = (uKind == 1) ? (1.0 - smoothstep(0.95, 1.03, dn)) : (1.0 - smoothstep(coverEdge, 1.04, dn));
  if(dn < 1.08){
    float wetExisting = smoothstep(0.012, 0.075, W.r);
    float lat = clamp(q.y, -1.0, 1.0);
    float arcPos = uArc + t * sqrt(max(ab2, 0.0));
    float wander = 0.055 * sin(arcPos * 0.045 + uSeed) + 0.03 * cos(arcPos * 0.11 - lat * 4.0);
    float bCoord = (lat + wander) * mix(9.0, 16.0, uPress) + uSeed * 3.1;
    float bId = floor(bCoord), bF = fract(bCoord);
    float bRand = fract(sin(bId * 17.3 + uSeed * 5.7) * 43758.5453);
    float bRand2 = fract(sin(bId * 31.1 + uSeed * 2.3) * 43758.5453);
    float dryness = clamp(1.0 - uWaterLoad * 0.92, 0.0, 1.0);
    float strand = 0.5 - 0.5 * cos(bF * 6.283185);
    strand = pow(max(strand, 1e-6), mix(1.85, 0.75, uWaterLoad * (0.45 + 0.55 * uPress)));
    float edgeSplit = smoothstep(0.32, 0.96, abs(lat));
    float splitAmt = clamp(dryness * 0.85 + edgeSplit * (0.42 + 0.45 * dryness), 0.0, 1.0) * (1.0 - 0.88 * wetExisting);
    if(uKind == 3) splitAmt = clamp(splitAmt * 1.3 + 0.28, 0.0, 1.0);
    float bPresence = smoothstep(splitAmt * 0.62, splitAmt * 0.62 + 0.28, bRand + 0.36 * (1.0 - edgeSplit));
    float bristle = mix(1.0, (0.22 + 0.92 * strand) * bPresence, splitAmt * 0.92 + 0.22 * (1.0 - wetExisting));
    if(uKind == 1){
      float fl = 0.5 + 0.5 * sin(lat * 34.0 + sin(arcPos * 0.03) * 2.0);
      float fb = mix(0.72, 1.0, pow(max(fl, 1e-6), 0.6) * 0.45 + 0.55);
      bristle = mix(fb, 1.0, wetExisting * 0.6);
    }
    float skipThresh = clamp(0.14 + 0.56 * dryness + 0.22 * edgeSplit - 0.18 * uPress - 0.08 * bRand2 + (uKind == 3 ? 0.22 : 0.0), 0.02, 0.86);
    float toothHit = smoothstep(skipThresh - 0.16, skipThresh + 0.12, pap.r + 0.14 * pap.a);
    float dryContact = mix(toothHit, 1.0, wetExisting * 0.94 + (1.0 - wetExisting) * smoothstep(0.68, 0.98, uWaterLoad) * (1.0 - edgeSplit) * 0.75);
    float cover = clamp(baseCover * bristle * dryContact, 0.0, 1.0);
    float protect = texture(uProtect, gl_FragCoord.xy / vec2(uSize)).r;
    cover *= mix(1.0, 1.0 - protect, uShield);
    float dome = sqrt(max(1.0 - min(dn * dn, 1.0), 0.0));
    float wT = (0.018 + 0.15 * uWaterLoad) * (0.5 + 0.5 * dome) * (0.62 + 0.42 * uPress);
    if(uKind == 2) wT *= 0.72;
    else if(uKind == 3) wT *= 0.26;
    else if(uKind == 1) wT *= 1.08;
    rW.r = min(W.r + max(wT - W.r, 0.0) * (0.52 * uWaterT) * cover, 0.86);
    if(uPigLoad > 0.0005){
      float tipBoost = mix(1.22, 0.96, uPress);
      float wetBoost = mix(1.0, 1.32, wetExisting);
      float gT = (0.14 + 1.18 * uPigLoad) * tipBoost * wetBoost * (0.46 + 0.54 * dome) * (0.55 + 0.55 * bristle);
      float curG = dot(G0, vec4(1.0)) + dot(G1, vec4(1.0)) + dot(G2, vec4(1.0));
      float gNeed = max(gT - curG * 0.6, 0.0) * cover * (0.40 * uPigT);
      if(uKind == 3) gNeed *= 0.85;
      rG0 = G0 + uLoad0 * gNeed; rG1 = G1 + uLoad1 * gNeed; rG2 = G2 + uLoad2 * gNeed;
    }
  }
  oW = rW; oG0 = rG0; oG1 = rG1; oG2 = rG2;
}`;

// Vitesses : grille MAC (faces décalées), pression hydrostatique + relief du papier,
// tension de surface, succion méniscale, traction vers le bord sec, ancrage de ligne de contact.
const FS_VEL = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uVel, uG0, uG1, uG2, uPaper, uFlow, uBlur;
uniform ivec2 uSize;
uniform float uDt, uTiltGrav, uPaperRelief, uGravity, uSigma, uCapSuction, uSuctionDepth, uEdgePull, uPinning, uDrag, uDragDepth, uDragMax, uMarangoniP;
uniform vec2 uTilt;
out vec4 oVel;
const float W_EPS = 0.0015;
vec4 getW(ivec2 c){ return texelFetch(uWater, clamp(c, ivec2(0), uSize - ivec2(1)), 0); }
vec4 getP(ivec2 c){ return texelFetch(uPaper, clamp(c, ivec2(0), uSize - ivec2(1)), 0); }
vec4 getF(ivec2 c){ return texelFetch(uFlow, clamp(c, ivec2(0), uSize - ivec2(1)), 0); }
float gsum(ivec2 c){
  vec4 a = texelFetch(uG0, c, 0), b = texelFetch(uG1, c, 0), d = texelFetch(uG2, c, 0);
  return dot(a, vec4(1.0)) + dot(b, vec4(1.0)) + dot(d, vec4(1.0));
}
float getMb(ivec2 c){ return texture(uBlur, (vec2(c) + 0.5) / vec2(uSize)).r; }
float pressureAt(ivec2 c, vec4 W, vec4 pap){
  float wet = step(W_EPS, W.r);
  float eta = W.r + uPaperRelief * pap.r;
  float tens = 0.0;
  if(wet > 0.5){
    float sig = min(uSigma, 0.020 / (max(W.r, 0.01) * uDt * uDt));
    float lap = 0.0;
    if(c.x > 0){ vec4 w = getW(c + ivec2(-1, 0)); if(w.r > W_EPS) lap += w.r + uPaperRelief * getP(c + ivec2(-1, 0)).r - eta; }
    if(c.x < uSize.x - 1){ vec4 w = getW(c + ivec2(1, 0)); if(w.r > W_EPS) lap += w.r + uPaperRelief * getP(c + ivec2(1, 0)).r - eta; }
    if(c.y > 0){ vec4 w = getW(c + ivec2(0, -1)); if(w.r > W_EPS) lap += w.r + uPaperRelief * getP(c + ivec2(0, -1)).r - eta; }
    if(c.y < uSize.y - 1){ vec4 w = getW(c + ivec2(0, 1)); if(w.r > W_EPS) lap += w.r + uPaperRelief * getP(c + ivec2(0, 1)).r - eta; }
    tens = sig * lap;
  }
  float suct = uCapSuction / (1.0 + W.r / max(uSuctionDepth, 1e-4)) * wet;
  float mb = getMb(c);
  float ep = uEdgePull * pow(max(1.0 - mb, 1e-6), 1.35) * wet * (0.28 + 0.72 * smoothstep(0.0, 0.09, W.r));
  return uGravity * eta - tens - suct - ep;
}
float faceVel(ivec2 ci, ivec2 cn, vec2 dir, float vOld, float pI, float pN, vec4 wI, vec4 wN, vec4 papI, vec4 papN, float cI, float cN, float bd){
  bool wetI = wI.r > W_EPS, wetN = wN.r > W_EPS;
  if(!wetI && !wetN) return 0.0;
  float tiltF = uTiltGrav * dot(uTilt, dir);
  float marP = 0.0;
  if(wetI && wetN){
    float hi = max(cI, cN);
    float ctr = (hi - min(cI, cN)) / (hi + 0.12);
    marP = uMarangoniP * (cI - cN) * ctr * smoothstep(0.02, 0.14, min(wI.r, wN.r));
  }
  float dP = pI - pN + tiltF + marP;
  if(wetI != wetN){
    float push = wetI ? dP : -dP;
    float pin = wetI
      ? uPinning * papN.b * (0.64 + 0.72 * papN.r) * (1.0 - 0.84 * smoothstep(0.025, 0.125, wN.g))
      : uPinning * papI.b * (0.64 + 0.72 * papI.r) * (1.0 - 0.84 * smoothstep(0.025, 0.125, wI.g));
    if(push <= pin) return (wetI ? min(vOld, 0.0) : max(vOld, 0.0)) * 0.5;
    dP = wetI ? (push - pin * 0.72) : -(push - pin * 0.72);
  }
  vec4 fI = getF(ci), fN = getF(cn);
  vec2 ft = fI.rg + fN.rg;
  float ftl = length(ft);
  float align = (ftl > 1e-4) ? abs(dot(dir, ft / ftl)) : 0.5;
  float vein = 0.5 * (fI.a + fN.a);
  float avgH = 0.5 * (papI.r + papN.r);
  float cond = clamp((1.60 - 1.22 * avgH) * (0.36 + 0.61 * align + 1.1 * vein), 0.18, 2.25);
  float hFace = max(0.5 * (wI.r + wN.r), 0.0022);
  float gCap = min(1.0, 0.11 / (max(uGravity, 1e-3) * hFace * uDt * uDt));
  float v = vOld + dP * cond * gCap * uDt;
  float rH = uDragDepth / hFace;
  float drag = uDrag * min(rH * rH, uDragMax);
  float eT = max(1.0 - bd / 16.0, 0.0);
  drag += 14.0 * eT * eT;
  v *= exp(-drag * uDt);
  float uMax = 0.125 / max(uDt, 1e-4);
  return clamp(v, -uMax, uMax);
}
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 W = getW(c), pap = getP(c);
  float pI = pressureAt(c, W, pap);
  float cI = (W.r > W_EPS) ? gsum(c) / max(W.r, 0.004) : 0.0;
  float u = 0.0, v = 0.0;
  if(c.x < uSize.x - 1){
    ivec2 cR = c + ivec2(1, 0);
    vec4 wR = getW(cR);
    if(W.r > W_EPS || wR.r > W_EPS){
      vec4 papR = getP(cR);
      float cRc = (wR.r > W_EPS) ? gsum(cR) / max(wR.r, 0.004) : 0.0;
      u = faceVel(c, cR, vec2(1.0, 0.0), texelFetch(uVel, c, 0).x, pI, pressureAt(cR, wR, papR), W, wR, pap, papR, cI, cRc, float(min(c.x, uSize.x - 2 - c.x)));
    }
  }
  if(c.y < uSize.y - 1){
    ivec2 cU = c + ivec2(0, 1);
    vec4 wU = getW(cU);
    if(W.r > W_EPS || wU.r > W_EPS){
      vec4 papU = getP(cU);
      float cUc = (wU.r > W_EPS) ? gsum(cU) / max(wU.r, 0.004) : 0.0;
      v = faceVel(c, cU, vec2(0.0, 1.0), texelFetch(uVel, c, 0).y, pI, pressureAt(cU, wU, papU), W, wU, pap, papU, cI, cUc, float(min(c.y, uSize.y - 2 - c.y)));
    }
  }
  oVel = vec4(u, v, pI, 0.0);
}`;

// Advection conservative de l'eau (upwind sur les faces) et des douze pigments.
// Le pigment suit l'eau, avec blocage d'empilement (jamming) symétrique, puis une étape
// de diffusion / Marangoni / floculation entre voisins, bornée par un plafond de CFL.
const FS_ADV = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uVel, uG0, uG1, uG2, uPaper, uFlow, uBlur;
uniform ivec2 uSize;
uniform float uDt, uMarangoni, uDiff, uFloc;
uniform vec4 uMob0, uMob1, uMob2, uFlW0, uFlW1, uFlW2;
layout(location = 0) out vec4 oWater;
layout(location = 1) out vec4 oG0;
layout(location = 2) out vec4 oG1;
layout(location = 3) out vec4 oG2;
const float W_EPS = 0.0015;
float jam(float w, float g){
  float packed = 1.0 - smoothstep(1.1, 2.8, g);
  float paste = 1.0 - smoothstep(14.0, 32.0, g / max(w, 0.004));
  return max(0.02, packed * paste);
}
float getMb(ivec2 c){ return texture(uBlur, (vec2(c) + 0.5) / vec2(uSize)).r; }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uWater, c, 0);
  vec4 G0 = texelFetch(uG0, c, 0), G1 = texelFetch(uG1, c, 0), G2 = texelFetch(uG2, c, 0);
  vec4 papI = texelFetch(uPaper, c, 0), fI = texelFetch(uFlow, c, 0);

  // 1. eau : flux upwind strictement conservatifs
  float uR = (c.x < uSize.x - 1) ? texelFetch(uVel, c, 0).x : 0.0;
  float uL = (c.x > 0) ? texelFetch(uVel, c + ivec2(-1, 0), 0).x : 0.0;
  float vU = (c.y < uSize.y - 1) ? texelFetch(uVel, c, 0).y : 0.0;
  float vD = (c.y > 0) ? texelFetch(uVel, c + ivec2(0, -1), 0).y : 0.0;
  vec4 wR = (c.x < uSize.x - 1) ? texelFetch(uWater, c + ivec2(1, 0), 0) : vec4(0.0);
  vec4 wL = (c.x > 0) ? texelFetch(uWater, c + ivec2(-1, 0), 0) : vec4(0.0);
  vec4 wU = (c.y < uSize.y - 1) ? texelFetch(uWater, c + ivec2(0, 1), 0) : vec4(0.0);
  vec4 wD = (c.y > 0) ? texelFetch(uWater, c + ivec2(0, -1), 0) : vec4(0.0);
  float fwR = uR * ((uR > 0.0) ? W.r : wR.r);
  float fwL = uL * ((uL > 0.0) ? wL.r : W.r);
  float fwU = vU * ((vU > 0.0) ? W.r : wU.r);
  float fwD = vD * ((vD > 0.0) ? wD.r : W.r);
  float wNew = max(W.r - uDt * (fwR - fwL + fwU - fwD), 0.0);

  // 2. pigments : advection sur les faces
  vec4 gR0 = (c.x < uSize.x - 1) ? texelFetch(uG0, c + ivec2(1, 0), 0) : vec4(0.0);
  vec4 gL0 = (c.x > 0) ? texelFetch(uG0, c + ivec2(-1, 0), 0) : vec4(0.0);
  vec4 gU0 = (c.y < uSize.y - 1) ? texelFetch(uG0, c + ivec2(0, 1), 0) : vec4(0.0);
  vec4 gD0 = (c.y > 0) ? texelFetch(uG0, c + ivec2(0, -1), 0) : vec4(0.0);
  vec4 gR1 = (c.x < uSize.x - 1) ? texelFetch(uG1, c + ivec2(1, 0), 0) : vec4(0.0);
  vec4 gL1 = (c.x > 0) ? texelFetch(uG1, c + ivec2(-1, 0), 0) : vec4(0.0);
  vec4 gU1 = (c.y < uSize.y - 1) ? texelFetch(uG1, c + ivec2(0, 1), 0) : vec4(0.0);
  vec4 gD1 = (c.y > 0) ? texelFetch(uG1, c + ivec2(0, -1), 0) : vec4(0.0);
  vec4 gR2 = (c.x < uSize.x - 1) ? texelFetch(uG2, c + ivec2(1, 0), 0) : vec4(0.0);
  vec4 gL2 = (c.x > 0) ? texelFetch(uG2, c + ivec2(-1, 0), 0) : vec4(0.0);
  vec4 gU2 = (c.y < uSize.y - 1) ? texelFetch(uG2, c + ivec2(0, 1), 0) : vec4(0.0);
  vec4 gD2 = (c.y > 0) ? texelFetch(uG2, c + ivec2(0, -1), 0) : vec4(0.0);
  float totI = dot(G0, vec4(1.0)) + dot(G1, vec4(1.0)) + dot(G2, vec4(1.0));
  float totR = dot(gR0, vec4(1.0)) + dot(gR1, vec4(1.0)) + dot(gR2, vec4(1.0));
  float totL = dot(gL0, vec4(1.0)) + dot(gL1, vec4(1.0)) + dot(gL2, vec4(1.0));
  float totU = dot(gU0, vec4(1.0)) + dot(gU1, vec4(1.0)) + dot(gU2, vec4(1.0));
  float totD = dot(gD0, vec4(1.0)) + dot(gD1, vec4(1.0)) + dot(gD2, vec4(1.0));
  float jI = jam(W.r, totI);
  float jR = jam(wR.r, totR), jL = jam(wL.r, totL), jU = jam(wU.r, totU), jD = jam(wD.r, totD);
  vec4 dG0 = -uDt * (uR * ((uR > 0.0) ? G0 * jR : gR0 * jI) - uL * ((uL > 0.0) ? gL0 * jI : G0 * jL)
                    + vU * ((vU > 0.0) ? G0 * jU : gU0 * jI) - vD * ((vD > 0.0) ? gD0 * jI : G0 * jD));
  vec4 dG1 = -uDt * (uR * ((uR > 0.0) ? G1 * jR : gR1 * jI) - uL * ((uL > 0.0) ? gL1 * jI : G1 * jL)
                    + vU * ((vU > 0.0) ? G1 * jU : gU1 * jI) - vD * ((vD > 0.0) ? gD1 * jI : G1 * jD));
  vec4 dG2 = -uDt * (uR * ((uR > 0.0) ? G2 * jR : gR2 * jI) - uL * ((uL > 0.0) ? gL2 * jI : G2 * jL)
                    + vU * ((vU > 0.0) ? G2 * jU : gU2 * jI) - vD * ((vD > 0.0) ? gD2 * jI : G2 * jD));

  // 3. diffusion, poussée de Marangoni (contraste de concentration) et floculation
  if(W.r > 0.008){
    float cI = totI / max(W.r, 0.004);
    float mbI = getMb(c);
    ivec2 OFF[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
    for(int k = 0; k < 4; k++){
      ivec2 cn = c + OFF[k];
      if(cn.x < 0 || cn.y < 0 || cn.x >= uSize.x || cn.y >= uSize.y) continue;
      vec4 Wn = texelFetch(uWater, cn, 0);
      float wMin = min(W.r, Wn.r);
      if(wMin <= 0.008) continue;
      vec4 N0 = texelFetch(uG0, cn, 0), N1 = texelFetch(uG1, cn, 0), N2 = texelFetch(uG2, cn, 0);
      float totN = dot(N0, vec4(1.0)) + dot(N1, vec4(1.0)) + dot(N2, vec4(1.0));
      if(totI + totN < 1e-6) continue;
      float cN = totN / max(Wn.r, 0.004);
      vec4 pN = texelFetch(uPaper, cn, 0), fN = texelFetch(uFlow, cn, 0);
      vec2 dir = vec2(OFF[k]);
      vec2 ft = fI.rg + fN.rg;
      float ftl = length(ft);
      float align = (ftl > 1e-4) ? abs(dot(dir, ft / ftl)) : 0.5;
      float vein = 0.5 * (fI.a + fN.a);
      float avgW = 0.5 * (W.r + Wn.r), avgH = 0.5 * (papI.r + pN.r);
      float valley = mix(1.48 - 1.10 * avgH, 1.0, smoothstep(0.18, 0.42, avgW));
      float cond = clamp((0.16 + 1.95 * pow(max(vein, 1e-6), 1.35)) * (0.48 + 0.72 * align) * clamp(valley, 0.30, 1.55), 0.10, 3.0);
      float rimGate = 0.20 + 0.80 * min(mbI, getMb(cn));
      float wetGate = smoothstep(0.013, 0.10, wMin);
      float hi = max(cI, cN);
      float contrast = (hi - min(cI, cN)) / (hi + 0.09);
      float cPow = pow(max(contrast, 1e-6), 1.25);
      float marSpeed = uMarangoni * (cI - cN) * cPow * cond * wetGate * rimGate * (0.45 + 1.85 * avgW);
      float flocDiff = (fN.b - fI.b) * uFloc * smoothstep(0.015, 0.10, wMin) * rimGate;
      float diffRate = uDiff * (0.35 + 0.95 * cond) * wetGate * rimGate * (0.5 + 1.2 * avgW);
      float cap = 0.060;
      float jI2 = jam(W.r, totI), jN2 = jam(Wn.r, totN);
      float wmax = max(W.r, Wn.r);
      // groupe 0
      vec4 ar0 = (vec4(marSpeed * uMob0) + vec4(flocDiff * uFlW0)) * uDt;
      vec4 dr0 = diffRate * uDt * uMob0 * (wMin / max(wmax, 0.004)) * 0.5 * (G0 / max(W.r, 0.004) - N0 / max(Wn.r, 0.004)) * wmax;
      dG0 += min(max(-ar0, vec4(0.0)) * N0 + max(-dr0, vec4(0.0)), N0 * cap) * jI2
           - min(max(ar0, vec4(0.0)) * G0 + max(dr0, vec4(0.0)), G0 * cap) * jN2;
      // groupe 1
      vec4 ar1 = (vec4(marSpeed * uMob1) + vec4(flocDiff * uFlW1)) * uDt;
      vec4 dr1 = diffRate * uDt * uMob1 * (wMin / max(wmax, 0.004)) * 0.5 * (G1 / max(W.r, 0.004) - N1 / max(Wn.r, 0.004)) * wmax;
      dG1 += min(max(-ar1, vec4(0.0)) * N1 + max(-dr1, vec4(0.0)), N1 * cap) * jI2
           - min(max(ar1, vec4(0.0)) * G1 + max(dr1, vec4(0.0)), G1 * cap) * jN2;
      // groupe 2
      vec4 ar2 = (vec4(marSpeed * uMob2) + vec4(flocDiff * uFlW2)) * uDt;
      vec4 dr2 = diffRate * uDt * uMob2 * (wMin / max(wmax, 0.004)) * 0.5 * (G2 / max(W.r, 0.004) - N2 / max(Wn.r, 0.004)) * wmax;
      dG2 += min(max(-ar2, vec4(0.0)) * N2 + max(-dr2, vec4(0.0)), N2 * cap) * jI2
           - min(max(ar2, vec4(0.0)) * G2 + max(dr2, vec4(0.0)), G2 * cap) * jN2;
    }
  }
  oWater = vec4(wNew, W.g, W.b, W.a);
  oG0 = max(G0 + dG0, vec4(0.0));
  oG1 = max(G1 + dG1, vec4(0.0));
  oG2 = max(G2 + dG2, vec4(0.0));
}`;

// Eau : absorption dans les fibres, évaporation accrue près des bords secs,
// capillarité entre cellules, durée d'humidité (soak) qui commande la levée du pigment lié.
// En mode accéléré (uDryMul), absorption, évaporation et liaison sont multipliées ensemble.
const FS_WATER = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uBlur, uPaper, uFlow;
uniform ivec2 uSize;
uniform float uDt, uEvapDt, uDryMul, uAbsorb, uCapMin, uCapMax, uWick, uEvapW, uEdgeEvap, uEvapS;
out vec4 oWater;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uWater, c, 0);
  vec4 pap = texelFetch(uPaper, c, 0);
  float mb = texture(uBlur, (vec2(c) + 0.5) / vec2(uSize)).r;
  float w = W.r, s = W.g, soak = W.b;
  float dtE = uEvapDt;
  if(dtE > 0.0){
    if(w > 0.0){
      float capLoc = mix(uCapMin, uCapMax, 0.65 * pap.g + 0.35 * (1.0 - pap.r));
      float rate = uAbsorb * uDryMul * (1.18 - 0.72 * pap.b);
      float drink = clamp(rate * max(capLoc - s, 0.0) * dtE, 0.0, w) * (1.0 - 0.92 * clamp(W.a, 0.0, 1.0));
      w -= drink; s += drink;
    }
    if(w > 0.0){
      float edge = clamp(1.0 - mb, 0.0, 1.0);
      w = max(w - uEvapW * uDryMul * (1.0 + uEdgeEvap * edge) * dtE, 0.0);
    }
    if(s > 0.0){
      float expose = 1.0 - smoothstep(0.0, 0.009, w);
      s = max(s - expose * uEvapS * uDryMul * (s + 0.016) * dtE, 0.0);
    }
  }
  float ds = 0.0;
  ivec2 N4[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
  for(int k = 0; k < 4; k++){
    ivec2 cn = c + N4[k];
    if(cn.x < 0 || cn.y < 0 || cn.x >= uSize.x || cn.y >= uSize.y) continue;
    float sN = texelFetch(uWater, cn, 0).g;
    if(s > 0.088 || sN > 0.088){
      vec4 pN = texelFetch(uPaper, cn, 0);
      float avgSize = 0.5 * (pap.b + pN.b);
      float avgH = 0.5 * (pap.r + pN.r);
      float wr = min(uWick * (1.16 - 0.88 * avgSize) * (0.62 + 0.76 * (1.0 - avgH)) * uDt, 0.10);
      ds += wr * (sN - s);
    }
  }
  s = max(s + ds, 0.0);
  if(w > 0.0015) soak = min(soak + 0.0022 * uDt, 1.0);
  else if(dtE > 0.0) soak = max(soak - 0.012 * uDryMul * uDt, 0.0);
  oWater = vec4(max(w, 0.0), max(s, 0.0), soak, W.a);
}`;

// Dépôt, levée et liaison, par groupe de quatre pigments. Le pigment mobile sédimente
// plus vite dans les creux (granulation) et dans les films minces ; il se lie (Dn -> Do)
// quand la cellule sèche. L'eau qui revient et le cisaillement lèvent Dn, et Do seulement
// en partie (résistance au retrait propre à chaque pigment, temps d'humidité).
const SETTLE_TEMPLATE = (group) => `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uVel, uG, uDn, uDo, uPaper, uFlow, uBlur;
uniform ivec2 uSize;
uniform float uDt, uDryMul, uSettle, uLiftDn, uLiftDo, uCure;
uniform vec4 uDens, uGran, uStain;
layout(location = 0) out vec4 oG;
layout(location = 1) out vec4 oDn;
layout(location = 2) out vec4 oDo;
const int GROUP = ${group};
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uWater, c, 0);
  vec4 G = texelFetch(uG, c, 0), Dn = texelFetch(uDn, c, 0), Do = texelFetch(uDo, c, 0);
  vec4 pap = texelFetch(uPaper, c, 0);
  float w = W.r, s = W.g, soak = W.b;
  vec2 v0 = texelFetch(uVel, c, 0).xy;
  float uL = (c.x > 0) ? texelFetch(uVel, c + ivec2(-1, 0), 0).x : 0.0;
  float vD = (c.y > 0) ? texelFetch(uVel, c + ivec2(0, -1), 0).y : 0.0;
  float speed = length(vec2(0.5 * (v0.x + uL), 0.5 * (v0.y + vD)));

  // sédimentation : vitesse selon l'eau libre et le relief fin (vrais creux du papier)
  if(w > 0.0015){
    float depthFac = 0.055 / (w + 0.055);
    float calm = 1.0 / (1.0 + speed * 4.2);
    vec4 valleyW = max(mix(vec4(1.0), vec4(1.75) - 1.5 * pap.r, uGran), vec4(0.08));
    vec4 sRate = uSettle * uDens * valleyW * depthFac * calm * (0.75 + 0.25 * uDryMul);
    vec4 down = min(G * max(sRate * uDt, vec4(0.0)), G);
    G -= down; Dn += down;
  } else if(dot(G, vec4(1.0)) > 0.0){
    Dn += G; G = vec4(0.0); // plus d'eau libre : tout le pigment en suspension retombe
  }

  // levée par l'eau qui revient et le cisaillement
  if(w > 0.0015){
    float surge = smoothstep(0.035, 0.36, speed) * smoothstep(0.008, 0.11, w);
    vec4 shelter = mix(vec4(1.0), vec4(0.24) + 0.96 * pap.r, uGran);
    vec4 rateN = uLiftDn * (0.22 + 3.6 * surge) * shelter / (0.42 + uStain);
    vec4 upN = min(Dn * max(rateN * uDt, vec4(0.0)), Dn * 0.38);
    Dn -= upN; G += upN;
    vec4 rateO = uLiftDo * (0.16 + 2.4 * surge) * (1.0 - 0.82 * uStain) * shelter * (0.35 + 0.65 * soak);
    vec4 upO = min(Do * max(rateO * uDt, vec4(0.0)), Do * 0.12);
    Do -= upO; G += upO;
  }

  // liaison : le pigment déposé frais se fixe en séchant
  if(w < 0.004 && s < 0.11){
    float gate = (1.0 - smoothstep(0.0, 0.004, w)) * (1.0 - smoothstep(0.045, 0.11, s));
    float b = clamp(uCure * gate * uDryMul * uDt, 0.0, 0.40);
    vec4 mv = Dn * b;
    Dn -= mv; Do += mv;
  }
  oG = max(G, vec4(0.0)); oDn = max(Dn, vec4(0.0)); oDo = max(Do, vec4(0.0));
}`;

// Optique : pour chaque couche (liée Do, fraîche Dn, mobile G), on somme les coefficients
// d'absorption et de diffusion K/S des douze pigments multipliés par leur quantité.
// Les matrices uKM ont pour colonnes (K_r, K_g, K_b, S) d'un pigment.
const FS_OPTICS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uDo0, uDo1, uDo2, uDn0, uDn1, uDn2, uG0, uG1, uG2;
uniform mat4 uKM0, uKM1, uKM2;
layout(location = 0) out vec4 oDo;
layout(location = 1) out vec4 oDn;
layout(location = 2) out vec4 oG;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  oDo = uKM0 * texelFetch(uDo0, c, 0) + uKM1 * texelFetch(uDo1, c, 0) + uKM2 * texelFetch(uDo2, c, 0);
  oDn = uKM0 * texelFetch(uDn0, c, 0) + uKM1 * texelFetch(uDn1, c, 0) + uKM2 * texelFetch(uDn2, c, 0);
  oG  = uKM0 * texelFetch(uG0,  c, 0) + uKM1 * texelFetch(uG1,  c, 0) + uKM2 * texelFetch(uG2,  c, 0);
}`;

// Sonde de contrôle : sommes d'eau, de pigment et maximum local d'eau (séchage, étapes).
const FS_PROBE = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uG0, uG1, uG2, uDn0, uDn1, uDn2, uDo0, uDo1, uDo2;
uniform ivec2 uSize, uOut;
out vec4 oCol;
void main(){
  ivec2 oc = ivec2(gl_FragCoord.xy);
  ivec2 start = (oc * uSize) / uOut;
  ivec2 end = ((oc + ivec2(1)) * uSize) / uOut;
  float wS = 0.0, sS = 0.0, pS = 0.0, mx = 0.0;
  for(int y = start.y; y < end.y; y++) for(int x = start.x; x < end.x; x++){
    ivec2 c = ivec2(x, y);
    vec4 W = texelFetch(uWater, c, 0);
    vec4 g = texelFetch(uG0, c, 0) + texelFetch(uG1, c, 0) + texelFetch(uG2, c, 0);
    vec4 d = texelFetch(uDn0, c, 0) + texelFetch(uDn1, c, 0) + texelFetch(uDn2, c, 0)
           + texelFetch(uDo0, c, 0) + texelFetch(uDo1, c, 0) + texelFetch(uDo2, c, 0);
    wS += W.r; sS += W.g;
    pS += dot(g, vec4(1.0)) + dot(d, vec4(1.0));
    mx = max(mx, W.r + 0.35 * W.g);
  }
  oCol = vec4(wS, sS, pS, mx);
}`;

// Rendu : papier coton éclairé en lumière rasante, trois couches optiques superposées,
// film d'eau avec reflet de fenêtre qui se révèle en inclinant, ombre de ménisque.
const FS_POINT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uG0, uG1, uG2, uDn0, uDn1, uDn2, uDo0, uDo1, uDo2;
uniform ivec2 uPoint;
out vec4 oCol;
void main(){
  vec4 w = texelFetch(uWater, uPoint, 0);
  vec4 g = texelFetch(uG0, uPoint, 0) + texelFetch(uG1, uPoint, 0) + texelFetch(uG2, uPoint, 0);
  vec4 d = texelFetch(uDn0, uPoint, 0) + texelFetch(uDn1, uPoint, 0) + texelFetch(uDn2, uPoint, 0)
         + texelFetch(uDo0, uPoint, 0) + texelFetch(uDo1, uPoint, 0) + texelFetch(uDo2, uPoint, 0);
  oCol = vec4(w.r, w.g, dot(g, vec4(1.0)) + dot(d, vec4(1.0)), w.r + 0.35 * w.g);
}`;

// Rendu : papier coton éclairé en lumière rasante, trois couches optiques superposées,
// film d'eau avec reflet de fenêtre qui se révèle en inclinant, ombre de ménisque.
const FS_RENDER = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uOdo, uOdn, uOg, uWaterR, uPaperR, uBlur;
uniform vec2 uRes, uSheetPx, uPan, uTilt, uSimTexel;
uniform float uZoom, uRough, uSeed, uTime;
uniform int uExport, uStripes;
out vec4 oCol;

vec3 kmOver(vec3 Rg, vec3 Kx, float Sx){
  if(dot(Kx, vec3(1.0)) + Sx * 3.0 < 1e-5) return Rg;
  float s1 = max(Sx, 1e-4);
  vec3 a = 1.0 + Kx / s1;
  vec3 b = sqrt(max(a * a - 1.0, vec3(1e-8)));
  vec3 bs = min(b * s1, vec3(15.0));
  vec3 sh = sinh(bs), ch = cosh(bs);
  vec3 den = max(a * sh + b * ch, vec3(1e-6));
  vec3 Rl = sh / den, T = b / den;
  return Rl + (T * T * Rg) / max(vec3(1.0) - Rl * Rg, vec3(1e-4));
}
vec3 srgb(vec3 c){
  vec3 m = clamp(c, vec3(0.0), vec3(1.0));
  vec3 lo = 12.92 * m, hi = 1.055 * pow(max(m, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), m));
}
vec3 studioEnv(vec3 R){
  vec3 wd = normalize(vec3(-0.34, 0.42, 0.84));
  float a = dot(R, wd);
  vec2 p = R.xy / max(R.z + 0.35, 0.18);
  vec2 d = abs(p - vec2(-0.28, 0.36));
  float pane = (1.0 - smoothstep(0.24, 0.62, d.x)) * (1.0 - smoothstep(0.28, 0.76, d.y));
  float sky = smoothstep(0.15, 0.92, R.z) * 0.28;
  float lobe = pow(max(a, 1e-6), 10.0) * 0.55;
  return vec3(0.96, 0.93, 0.88) * sky + vec3(1.08, 1.11, 1.16) * (pane * 1.15 + lobe);
}
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 uv;
  if(uExport == 1) uv = frag / uRes;
  else uv = 0.5 + (frag - 0.5 * uRes) / (uSheetPx * uZoom) + uPan;
  vec3 board = vec3(0.735, 0.70, 0.635) * (0.975 + 0.035 * sin(frag.x * 0.9) * cos(frag.y * 0.9));
  if(uExport == 0){
    vec2 dOut = max(max(-uv, uv - 1.0), vec2(0.0)) * uSheetPx * uZoom;
    float dist = length(dOut);
    board *= (0.74 + 0.26 * smoothstep(0.0, 30.0, dist));
    if(uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0){ oCol = vec4(board, 1.0); return; }
    if(uStripes == 1){
      float lc = fract(uv.x * 3.0);
      if(lc < 0.028 || lc > 0.972){ oCol = vec4(board, 1.0); return; }
    }
  }
  vec2 tx = uSimTexel;
  vec4 pr = texture(uPaperR, uv);
  float hC = pr.r, fib = pr.w;
  float hR = texture(uPaperR, uv + vec2(tx.x, 0.0)).r;
  float hL = texture(uPaperR, uv - vec2(tx.x, 0.0)).r;
  float hU = texture(uPaperR, uv + vec2(0.0, tx.y)).r;
  float hD = texture(uPaperR, uv - vec2(0.0, tx.y)).r;
  vec2 gradH = vec2(hR - hL, hU - hD) * mix(0.55, 0.95, uRough);
  vec4 wr = texture(uWaterR, uv);
  float w = wr.r, s = wr.g;
  float wR = texture(uWaterR, uv + vec2(tx.x, 0.0)).r;
  float wL = texture(uWaterR, uv - vec2(tx.x, 0.0)).r;
  float wU = texture(uWaterR, uv + vec2(0.0, tx.y)).r;
  float wD = texture(uWaterR, uv - vec2(0.0, tx.y)).r;
  vec2 gradW = vec2(wR - wL, wU - wD);
  vec4 odo = texture(uOdo, uv), odn = texture(uOdn, uv), og = texture(uOg, uv);
  float mb = texture(uBlur, uv).r;

  // détail de micro-grain, verrouillé sur la feuille, seulement au grossissement
  vec2 cpos = uv / tx;
  float micro = fract(sin(dot(floor(cpos * 7.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  float zoomD = smoothstep(1.15, 2.6, uZoom);
  micro *= zoomD;

  // base papier : blanc coton chaud
  vec3 paperCol = vec3(0.905, 0.886, 0.842);
  paperCol *= mix(vec3(0.992, 0.988, 0.980), vec3(1.008, 1.005, 0.998), pr.g);
  paperCol *= 1.0 + 0.014 * (fib - 0.35) + 0.020 * micro;
  vec2 tv = uTilt * 0.58;
  vec3 V = normalize(vec3(-tv.x * 0.92, -tv.y * 0.92, 1.0));
  vec3 Lk = normalize(vec3(-0.46 - tv.x * 0.38, 0.58 - tv.y * 0.38, 0.67));
  vec3 Np = normalize(vec3(-(gradH.x * 1.7 + 0.02 * micro), -(gradH.y * 1.7 + 0.02 * micro), 1.0));
  float shade = 0.915 + 0.115 * dot(Np, Lk);
  float valleyAO = 1.0 - mix(0.052, 0.088, uRough) * (1.0 - hC) * (1.0 - 0.35 * smoothstep(0.01, 0.12, w));
  vec3 Rg = paperCol * shade * valleyAO;

  // papier humide : les pores se remplissent, le blanc s'enfonce un peu
  float wetIdx = smoothstep(0.002, 0.045, w);
  float dampIdx = smoothstep(0.015, 0.14, s);
  Rg *= mix(vec3(1.0), vec3(0.958, 0.962, 0.972), dampIdx * 0.85);
  Rg *= mix(vec3(1.0), vec3(0.946, 0.952, 0.964), wetIdx * 0.85);

  // trois couches : liée (dessous), fraîche, mobile (dessus, dans le film d'eau)
  float wetOpt = max(wetIdx, dampIdx * 0.55);
  float sDryMul = mix(1.08, 0.62, wetOpt);
  float kWetMul = mix(1.0, 1.16, wetOpt);
  vec3 col = Rg;
  col = kmOver(col, odo.rgb * kWetMul, odo.w * sDryMul);
  col = kmOver(col, odn.rgb * kWetMul, odn.w * sDryMul);
  col = kmOver(col, og.rgb * 1.14, og.w * 0.52);

  // gomme de réserve : pellicule crème un peu brillante, en léger relief (bord éclairé d'un côté)
  float gum = clamp(wr.a, 0.0, 1.0);
  if(gum > 0.004){
    float gR = texture(uWaterR, uv + vec2(tx.x, 0.0)).a, gL = texture(uWaterR, uv - vec2(tx.x, 0.0)).a;
    float gU = texture(uWaterR, uv + vec2(0.0, tx.y)).a, gD = texture(uWaterR, uv - vec2(0.0, tx.y)).a;
    vec2 gg = vec2(gR - gL, gU - gD);
    float lit = clamp(-dot(gg, Lk.xy) * 1.6, -0.35, 0.35);
    vec3 latex = vec3(0.955, 0.915, 0.78);
    col = mix(col, col * latex + vec3(0.035, 0.03, 0.012), gum * 0.62);
    col *= 1.0 + lit * 0.55;
    col += vec3(0.05, 0.05, 0.045) * pow(gum, 3.0) * (0.4 + 0.6 * smoothstep(0.0, 0.2, lit));
  }

  // film d'eau : reflet de fenêtre, glace, ombre de ménisque
  float hasWater = smoothstep(0.0018, 0.022, w);
  if(hasWater > 0.001){
    float mirror = smoothstep(0.014, 0.145, w);
    vec2 wSlope = mix(gradH * 0.85 + gradW * 4.2, gradW * 5.8, mirror);
    float sl = length(wSlope);
    if(sl > 0.72) wSlope *= 0.72 / sl;
    vec3 Nw = normalize(vec3(-wSlope.x, -wSlope.y, 1.0));
    float ndv = max(dot(Nw, V), 1e-4);
    float fres = 0.022 + 0.978 * pow(max(1.0 - ndv, 1e-6), 4.6);
    vec3 env = studioEnv(reflect(-V, Nw));
    vec3 Hv = normalize(Lk + V);
    float ndh = max(dot(Nw, Hv), 1e-6);
    float spec = pow(ndh, mix(22.0, 140.0, mirror)) * mix(0.26, 0.92, mirror);
    float rimGlint = pow(ndh, 64.0) * smoothstep(0.02, 0.16, length(gradW)) * 1.2;
    float satinBreak = mix(0.52 + 0.48 * smoothstep(0.25, 0.78, hC), 1.0, mirror);
    float sheen = hasWater * satinBreak;
    float envAmt = sheen * (0.048 + 0.60 * fres) * mix(0.68, 1.0, mirror);
    col = col * (1.0 - envAmt * 0.42) + env * envAmt * 0.96;
    col += vec3(1.04, 1.06, 1.10) * sheen * (spec * 0.26 + rimGlint * 0.38);
    float menSlope = dot(gradW, Lk.xy);
    float bead = smoothstep(0.008, 0.14, w + 0.02);
    col *= 1.0 - clamp(menSlope * 3.8, 0.0, 0.15) * bead * (0.85 + 0.45 * (1.0 - mb));
    col *= 1.0 + clamp(-menSlope * 2.4, 0.0, 0.075) * bead;
  } else if(dampIdx > 0.02){
    col *= 1.0 - clamp(abs(s - 0.05) * 0.05, 0.0, 0.012);
  }

  // biseau d'ombre à l'intérieur du bord de feuille
  if(uExport == 0){
    vec2 e = min(uv, 1.0 - uv) * uSheetPx * uZoom;
    col *= 0.965 + 0.035 * smoothstep(0.0, 1.8, min(e.x, e.y));
  }
  col = mix(col, 0.92 + 0.08 * tanh((col - 0.92) / 0.16), step(vec3(0.92), col));
  float dither = (fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  oCol = vec4(srgb(col) + dither, 1.0);
}`;

// Frotter la gomme : le latex part et emporte toute la couleur posée dessus (passe 0-2 : un groupe de pigments,
// trois couches ; passe 3 : l'eau, la pellicule est retirée).
const FS_RUB = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWater, uG, uDn, uDo;
uniform int uPass;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 W = texelFetch(uWater, c, 0);
  float m = clamp(W.a, 0.0, 1.0), keep = 1.0 - smoothstep(0.08, 0.6, m);
  if(uPass == 3){ o0 = vec4(W.r * keep, W.g * keep, W.b * keep, 0.0); o1 = vec4(0.0); o2 = vec4(0.0); return; }
  o0 = texelFetch(uG, c, 0) * keep; o1 = texelFetch(uDn, c, 0) * keep; o2 = texelFetch(uDo, c, 0) * keep;
}`;

// Post-traitement psychédélique : un seul plein-écran, coût borné.
const FS_PSY = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime, uAmount, uChroma, uPulse, uHalo, uKaleido, uMirror, uFlow, uSat, uVignette;
uniform int uSides;
out vec4 oCol;
vec3 tx(vec2 uv){ return texture(uTex, clamp(uv, vec2(0.001), vec2(0.999))).rgb; }
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = uv - 0.5;
  float rv = length(p);                                   // rayon de vignette (cadre de l'écran)
  vec2 isoK = uRes / min(uRes.x, uRes.y);                 // repère isotrope : le kaléidoscope reste rond en portrait
  vec2 pi = p * isoK;
  float r = length(pi);
  float a = atan(pi.y, pi.x);
  float amt = max(uAmount, 0.0);
  if(uKaleido > 0.5){
    a+=.21*sin(uTime*.17)+.36*sin(7.*r-uTime*.24);
    float sec = 6.2831853 / float(uSides);
    a = mod(a + sec * 0.5, sec) - sec * 0.5;
    if(uMirror > 0.5) a = abs(a);
    uv = 0.5 + vec2(cos(a), sin(a)) * r / isoK;
  }
  if(uFlow > 0.5){
    uv += vec2(sin(uv.y * 9.0 + uTime * 0.55), cos(uv.x * 7.0 - uTime * 0.42)) * 0.005 * amt;
  }
  float ca = uChroma * 0.006 * amt;
  vec3 col;
  col.r = tx(uv + vec2(ca, 0.0)).r;
  col.g = tx(uv).g;
  col.b = tx(uv - vec2(ca, 0.0)).b;
  if(uHalo > 0.5){
    vec3 h = vec3(0.0);
    for(int i = 1; i <= 4; i++){
      float k = float(i) * 0.0035 * amt;
      h += tx(uv + vec2(k, 0.0)) + tx(uv - vec2(k, 0.0)) + tx(uv + vec2(0.0, k)) + tx(uv - vec2(0.0, k));
    }
    col = mix(col, h / 16.0, 0.32 * uHalo);
  }
  if(uPulse > 0.5){
    float pulse = 0.5 + 0.5 * sin(uTime * 0.9 + r * 5.0);
    col *= 0.88 + 0.24 * pulse * uPulse;
    col += vec3(0.02, 0.01, 0.04) * pulse * uPulse;
  }
  if(uSat > 0.5){
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(l), col, 1.0 + 0.25 * uSat);
  }
  vec3 dye=pow(max(vec3(.0),1.-col),vec3(.85));
  float depth=dot(dye,vec3(.26,.55,.19));
  vec3 aura=.52+.47*cos(vec3(.6,2.4,4.7)+depth*10.+r*5.+uTime*.22+vec3(dye.b,dye.r,dye.g)*4.);
  vec3 gem=vec3(.012,.035,.086)+aura*pow(max(0.,sin(depth*10.+.2)),2.)*.79+col*col*.26;
  gem+=.37*aura*depth+.18*sqrt(max(col,vec3(.0)));col=mix(col,gem,clamp(amt*.99,0.,.94));
  float v = 1.0 - smoothstep(0.30, 0.98, rv);
  col *= mix(1.0, mix(0.62, 1.0, v), uVignette);
  float g = fract(sin(dot(gl_FragCoord.xy + uTime * 17.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (g - 0.5) * 0.018;
  oCol = vec4(col, 1.0);
}`;
