// aquarelle.js — brique générique : une feuille d'aquarelle vivante en WebGL 2 (script classique, aucune dépendance,
// marche en file://). Grille MAC (vitesses aux faces), pression et relief du papier, tension de surface, succion
// méniscale, bord sec qui attire l'eau (auréoles), advection conservative ; douze pigments réels en trois couches
// (mobile, déposée fraîche, liée) rendues en Kubelka-Munk ; granulation, floculation, résistance au retrait ;
// trois papiers procéduraux ; sel, vaporisateur, gomme de réserve ; annulation, sauvegarde, export PNG.
// Tirée du moteur d'Aquarêve (voyages/briques/aquareve) ; seul global : AQUARELLE. Mode d'emploi : NOTES.md.
//
// Bruit psrdnoise2 : Copyright (c) 2021 Stefan Gustavson and Ian McEwan, licence MIT (texte complet dans
// ../aquareve/LICENCES.txt). Méthode d'écoulement adaptée de Wet Edge (lambentLogic, MIT) ; modèle à couches et
// Kubelka-Munk d'après Curtis et coll., « Computer-Generated Watercolor », SIGGRAPH 1997.
(function(){
'use strict';
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const STEP_HZ = 60;                  // pas de simulation par seconde
const SIM_RATE = 27;                 // secondes de simulation par seconde réelle
const DT_SIM = SIM_RATE / STEP_HZ;

// ============================================================================
//  Nuanceurs (GLSL ES 3.00)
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


// ============================================================================
//  Pigments
// ============================================================================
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


// ============================================================================
//  Moteur (options d'hôte : maxPix, pasParImage, exportMax, maxUndo, maxDim, aux,
//  suspendu() → vrai pour geler les commandes différées, surGeste(cmd), avantRestauration())
// ============================================================================
class Engine {
  constructor(canvas, opts = {}){
    this.canvas = canvas; this.opts = opts; this.aux = !!opts.aux;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if(!gl) throw new Error("WebGL 2 n’est pas disponible sur ce navigateur.");
    this.gl = gl;
    if(!gl.getExtension('EXT_color_buffer_float')) throw new Error("Les cibles de rendu flottantes (EXT_color_buffer_float) manquent.");
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    // sonde de rendabilité RGBA32F
    const fbo = gl.createFramebuffer(), tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, 4, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok32 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo); gl.deleteTexture(tex);
    if(!ok32) throw new Error("Les cibles RGBA32F ne sont pas rendables : la boîte a besoin d’un GPU WebGL 2 complet.");
    try { gl.getExtension('OES_texture_float_linear'); } catch(e){}
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.fbos = new Map(); this.all = [];
    this.dpr = 1; this.resW = 1; this.resH = 1; this.sheetPxW = 1; this.sheetPxH = 1;
    this.zoom = 1; this.panX = 0; this.panY = 0; this.tiltX = 0; this.tiltY = 0;
    this.simW = 0; this.simH = 0;
    this.clock=0;this.queue = []; this.accum = 0; this.steps = 0; this.simTime = 0;
    this.dryMul = 1; this.sleeping = false; this.dirty = true; this.stripes = 0;
    this.whiteTex = this._rgba8(1, 1, new Uint8Array([255, 255, 255, 255])); this.maskTex = this.whiteTex;
    this.undoStack = []; this.maxUndo = opts.maxUndo ?? 4;
    this.params = {
      tiltGrav: 0.088, paperRelief: 0.046, gravity: 1.65, sigma: 0.032, capSuction: 0.052, suctionDepth: 0.026,
      edgePull: 0.145, pinning: 0.31, drag: 0.22, dragDepth: 0.078, dragMax: 95, marangoniP: 0.028,
      marangoni: 0.105, diff: 0.021, floc: 0.038, settle: 0.020, liftDn: 0.010, liftDo: 0.0014, cure: 0.006,
      absorb: 0.005, capMin: 0.075, capMax: 0.215, wick: 0.26, evapW: 0.00022, edgeEvap: 2.35, evapS: 0.0032
    };
    this._initPrograms();
    if(!this.aux) this.resizeCanvas();
  }

  // ---------- programmes & uniformes ----------
  _mk(fsSrc){
    const gl = this.gl, p = gl.createProgram(), vs = this.vs;
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSrc); gl.compileShader(fs);
    if(!gl.getShaderParameter(fs, gl.COMPILE_STATUS)){
      const log = gl.getShaderInfoLog(fs) || '?';
      console.error('GLSL', log, fsSrc.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
      throw new Error('Compilation GLSL : ' + log.slice(0, 240));
    }
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); gl.deleteShader(fs);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Lien GLSL : ' + (gl.getProgramInfoLog(p) || ''));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for(let i = 0; i < n; i++){
      const info = gl.getActiveUniform(p, i); if(!info) continue;
      u[info.name] = { loc: gl.getUniformLocation(p, info.name), type: info.type };
    }
    return { p, u };
  }
  _initPrograms(){
    const gl = this.gl;
    this.vs = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(this.vs, VERT); gl.compileShader(this.vs);
    if(!gl.getShaderParameter(this.vs, gl.COMPILE_STATUS)) throw new Error('Vertex shader : ' + gl.getShaderInfoLog(this.vs));
    this.progs = {
      paper: this._mk(FS_PAPER), blur: this._mk(FS_BLUR), copy: this._mk(FS_COPY), brush: this._mk(FS_BRUSH),
      vel: this._mk(FS_VEL), adv: this._mk(FS_ADV), water: this._mk(FS_WATER),
      settle: [0, 1, 2].map(g => this._mk(SETTLE_TEMPLATE(g))),
      optics: this._mk(FS_OPTICS), probe: this._mk(FS_PROBE),point:this._mk(FS_POINT), render: this._mk(FS_RENDER), rub: this._mk(FS_RUB)
    };
  }
  _setU(p, o){
    const gl = this.gl;
    for(const k in o){
      const u = p.u[k]; if(!u) continue; const v = o[k];
      switch(u.type){
        case gl.FLOAT: gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT: gl.uniform1i(u.loc, v | 0); break;
        case gl.INT_VEC2: gl.uniform2i(u.loc, v[0] | 0, v[1] | 0); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        default: break;
      }
    }
  }
  _setTex(p, name, unit, tex){
    const u = p.u[name]; if(!u || !tex) return;
    this.gl.activeTexture(this.gl.TEXTURE0 + unit); this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    this.gl.uniform1i(u.loc, unit);
  }
  _draw(){ this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

  // ---------- textures & cibles ----------
  _tex(w, h, internal, type, filter){
    const gl = this.gl, t = gl.createTexture(); t._id = Engine.nextId++; t._w = w; t._h = h;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.all.push(t); return t;
  }
  _pair(w, h, internal, type, filter){ const o = { c: this._tex(w, h, internal, type, filter), n: null, swap(){ const t = this.c; this.c = this.n; this.n = t; } }; o.n = this._tex(w, h, internal, type, filter); return o; }
  _rgba8(w, h, data){
    const gl = this.gl, t = gl.createTexture(); t._id = Engine.nextId++; t._w = w; t._h = h;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  _fbo(list){
    const gl = this.gl, key = list.map(t => t._id).join(',');
    let f = this.fbos.get(key);
    if(!f){
      f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      const bufs = [];
      for(let i = 0; i < list.length; i++){
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, list[i], 0);
        bufs.push(gl.COLOR_ATTACHMENT0 + i);
      }
      gl.drawBuffers(bufs); this.fbos.set(key, f);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) console.error('FBO incomplet', key);
    } else gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, list[0]._w, list[0]._h);
    return f;
  }
  _del(t){ if(t) this.gl.deleteTexture(t);if(!t)return;let f=this.fbos.get(String(t._id));if(f){this.gl.deleteFramebuffer(f);this.fbos.delete(String(t._id))}let i=this.all.indexOf(t);if(i>=0)this.all.splice(i,1); }
  _clear(tex){
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this._fbo([tex]));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  _copy(src, dst){
    const gl = this.gl, p = this.progs.copy;
    this._fbo([dst]); gl.useProgram(p.p); this._setTex(p, 'uTex', 0, src); this._draw();
  }

  // ---------- caméra ----------
  resizeCanvas(){
    const rect = this.canvas.getBoundingClientRect();
    let dpr = Math.min(window.devicePixelRatio || 1, this.aux ? 1.25 : 1.6);
    const maxPix = this._maxPix();
    while(rect.width * rect.height * dpr * dpr > maxPix && dpr > 0.4) dpr *= 0.9;
    this.dpr = dpr;
    this.resW = Math.max(1, Math.round(rect.width * dpr)); this.resH = Math.max(1, Math.round(rect.height * dpr));
    if(this.canvas.width !== this.resW) this.canvas.width = this.resW;
    if(this.canvas.height !== this.resH) this.canvas.height = this.resH;
    this._fit();
  }
  _fit(){
    if(!this.simW) return;
    const sA = this.simW / this.simH, vA = this.resW / this.resH;
    if(Math.abs(sA - vA) < 0.025){ this.sheetPxW = this.resW; this.sheetPxH = this.resH; }
    else if(vA > sA){ this.sheetPxH = this.resH * 0.98; this.sheetPxW = this.sheetPxH * sA; }
    else { this.sheetPxW = this.resW * 0.98; this.sheetPxH = this.sheetPxW / sA; }
  }
  resetView(){ this.zoom = 1; this.panX = 0; this.panY = 0; }
  screenToUV(cx, cy){
    const r = this.canvas.getBoundingClientRect();
    const gx = (cx - r.left) * this.dpr, gy = (r.bottom - cy) * this.dpr;
    return { u: 0.5 + (gx - 0.5 * this.resW) / (this.sheetPxW * this.zoom) + this.panX, v: 0.5 + (gy - 0.5 * this.resH) / (this.sheetPxH * this.zoom) + this.panY, gx, gy };
  }
  clampView(){
    this.zoom = Math.min(Math.max(this.zoom, 0.92), 7);
    const m = 0.5 - 0.5 / Math.max(this.zoom, 1) + 0.1;
    this.panX = Math.min(Math.max(this.panX, -m), m); this.panY = Math.min(Math.max(this.panY, -m), m);
  }

  // ---------- feuille ----------
  _disposeSheet(){
    const gl = this.gl;
    for(const f of this.fbos.values()) gl.deleteFramebuffer(f);
    this.fbos.clear();
    for(const t of this.all) gl.deleteTexture(t);
    this.all = []; this.clearUndo();
    this.water = this.vel = this.paper = this.flow = null; this.G = []; this.Dn = []; this.Do = [];
    this.blurA = this.blurB = this.Odo = this.Odn = this.Og = this.waterR = this.paperR = this.probeTex = null;
  }
  initSheet(o){
    o = o || {};
    this._disposeSheet();this.shield=null;
    const gl = this.gl;
    this.aspect = o.aspect || (this.resW / Math.max(this.resH, 1));
    this.maxDim = o.maxDim || this.opts.maxDim || 384;
    this.rough = o.rough ?? 0; this.satin = o.satin ?? 0; this.seed = o.seed ?? (1 + Math.random() * 90);
    this.stripes = o.stripes ? 1 : 0;this.resizeCanvas();
    const asp = this.aspect, md = this.maxDim;
    if(asp >= 1){ this.simW = md; this.simH = Math.max(64, Math.round((md / asp) / 2) * 2); }
    else { this.simH = md; this.simW = Math.max(64, Math.round(md * asp / 2) * 2); }
    this.blurW = Math.ceil(this.simW / 2); this.blurH = Math.ceil(this.simH / 2);
    const F32 = gl.RGBA32F, FL = gl.FLOAT, H16 = gl.RGBA16F, HF = gl.HALF_FLOAT;
    this.paper = this._tex(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.flow  = this._tex(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.water = this._pair(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.vel   = this._pair(this.simW, this.simH, F32, FL, gl.NEAREST);
    this.G = [0, 1, 2].map(() => this._pair(this.simW, this.simH, F32, FL, gl.NEAREST));
    this.Dn = [0, 1, 2].map(() => this._pair(this.simW, this.simH, F32, FL, gl.NEAREST));
    this.Do = [0, 1, 2].map(() => this._pair(this.simW, this.simH, F32, FL, gl.NEAREST));
    this.blurA = this._tex(this.blurW, this.blurH, H16, HF, gl.LINEAR);
    this.blurB = this._tex(this.blurW, this.blurH, H16, HF, gl.LINEAR);
    this.Odo = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.Odn = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.Og  = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.waterR = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.paperR = this._tex(this.simW, this.simH, H16, HF, gl.LINEAR);
    this.probeTex = this._tex(4, 4, F32, FL, gl.NEAREST);
    // papier procédural
    const p = this.progs.paper; gl.useProgram(p.p);
    this._fbo([this.paper, this.flow]);
    this._setU(p, { uSize: [this.simW, this.simH], uCellMm: 240 / Math.max(this.simW, this.simH), uSeed: this.seed, uRough: this.rough, uSatin: this.satin, uStripes: this.stripes });
    this._draw();
    this._copy(this.paper, this.paperR);
    this.maskTex = this.whiteTex;
    this.clock=0;this.queue = []; this.accum = 0; this.steps = 0; this.simTime = 0; this.sleeping = false; this.dirty = true;
    this.resetView(); this._fit();
  }
  setMask(t){ this.maskTex = t || this.whiteTex; }
  makeMaskTex(w, h, data){ const t=this._rgba8(w,h,data);this.all.push(t);return t; }
  _runBlur(){
    const gl = this.gl, p = this.progs.blur;
    gl.useProgram(p.p);
    this._fbo([this.blurA]); this._setTex(p, 'uSrc', 0, this.water.c);
    this._setU(p, { uSrcSize: [this.simW, this.simH], uPass: 0 }); this._draw();
    this._fbo([this.blurB]); this._setTex(p, 'uSrc', 0, this.blurA);
    this._setU(p, { uSrcSize: [this.blurW, this.blurH], uPass: 1 }); this._draw();
  }

  // ---------- geste ----------
  enqueue(cmd){ if(cmd.at && this.queue.length && this.queue.at(-1).at>cmd.at){let i=this.queue.length;while(i&&this.queue[i-1].at>cmd.at)i--;this.queue.splice(i,0,cmd)}else this.queue.push(cmd); if(!cmd.auto) this._surGeste(cmd);this.sleeping = false; }
  // crochets d'hôte (surchargeables par une classe fille : voir aquareve/aq-moteur.js ; par défaut, les options du constructeur)
  _surGeste(cmd){ if(this.opts.surGeste) this.opts.surGeste(cmd); }
  _protege(){ return this.protege; }
  _maxPix(){ return this.opts.maxPix ?? (this.aux ? 650000 : 1480000); }
  _pasParImage(){ return this.opts.pasParImage ?? 2; }
  _exportMax(){ return this.opts.exportMax ?? 1920; }
  _surInstantane(snap){}
  _surRestauration(snap){}
  _avantRestauration(){ if(this.opts.avantRestauration) this.opts.avantRestauration(); }
  wake(){ this.sleeping = false; }
  stampBrush(cmd){
    const gl = this.gl, p = this.progs.brush;
    this._fbo([this.water.n, this.G[0].n, this.G[1].n, this.G[2].n]);
    gl.useProgram(p.p);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uG0', 1, this.G[0].c); this._setTex(p, 'uG1', 2, this.G[1].c); this._setTex(p, 'uG2', 3, this.G[2].c);
    this._setTex(p, 'uPaper', 4, this.paper); this._setTex(p, 'uMask', 5, cmd.mask || this.maskTex);this._setTex(p,'uProtect',6,this.shield||this.whiteTex);
    const L = cmd.load || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], F = cmd.fill || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    this._setU(p, {
      uBand:cmd.band||[0,0,0],uSize: [this.simW, this.simH], uMode: cmd.mode, uKind: cmd.kind || 0, uMaskCh: cmd.maskCh ?? -1,
      uP0: [cmd.x0 || 0, cmd.y0 || 0], uP1: [cmd.x1 ?? cmd.x0 ?? 0, cmd.y1 ?? cmd.y0 ?? 0], uDir: [cmd.dx ?? 1, cmd.dy ?? 0],
      uRadius: cmd.radius ?? 6, uPress: cmd.press ?? 0.5, uArc: cmd.arc || 0, uWaterLoad: cmd.waterLoad ?? 0.5, uPigLoad: cmd.pigLoad ?? 0,
      uWaterT: cmd.waterT ?? 0.6, uPigT: cmd.pigT ?? 0.7, uAbsorb: cmd.absorb ?? 0, uSeed: cmd.seed ?? 1.37,
      uLoad0: L.slice(0, 4), uLoad1: L.slice(4, 8), uLoad2: L.slice(8, 12),
      uFill0: F.slice(0, 4), uFill1: F.slice(4, 8), uFill2: F.slice(8, 12),
      uFillW: cmd.fillW ?? 0, uFillWRate: cmd.fillWRate ?? 0, uFillPRate: cmd.fillPRate ?? 0,
      uRect: cmd.rect || [0, 0, 1, 1], uRectSoft: cmd.rectSoft ?? 0.02, uPart: cmd.part ?? 0,uShield: (cmd.auto && this.shield && this._protege()) ? 1 : 0
    });
    this._draw();
    this.water.swap(); this.G[0].swap(); this.G[1].swap(); this.G[2].swap();
    this.dirty = true; this.sleeping = false;
  }

  // ---------- outils de matière : sel, vaporisateur, gomme de réserve ----------
  // Coordonnées en cellules de la grille (comme les commandes de pinceau : x vers la droite, y vers le haut).
  _cellRef(){ return Math.max(this.simW, this.simH) / 640; }
  // Sel : chaque grain agit en plusieurs temps pendant que le lavis sèche (cristal qui grandit) ; il suit le temps
  // simulé, donc il s'arrête quand on met en pause. o : { rayon (cellules), graine, force 0-1 }
  sel(x, y, o = {}){
    if(!this.simW) return;
    this.grains = this.grains || [];
    const r = (o.rayon ?? 1.6 * this._cellRef()) * 2.4;
    this.grains.push({ x, y, r, seed: o.graine ?? Math.random() * 50, force: o.force ?? 0.8, t0: this.simTime, k: 0 });
    this.sleeping = false;
  }
  _grainsStep(){
    if(!this.grains || !this.grains.length) return;
    const stages = [0, 6, 16, 32, 56, 90], sizes = [0.42, 0.62, 0.8, 0.92, 1.02, 1.08], pow = [0.55, 0.5, 0.45, 0.38, 0.3, 0.22];
    for(const g of this.grains){
      while(g.k < stages.length && this.simTime - g.t0 >= stages[g.k]){
        this.stampBrush({ mode: 6, x0: g.x, y0: g.y, x1: g.x, y1: g.y, radius: g.r * sizes[g.k], absorb: pow[g.k] * (0.55 + 0.6 * g.force), seed: g.seed });
        g.k++;
      }
    }
    this.grains = this.grains.filter(g => g.k < stages.length);
  }
  // Vaporisateur : une pluie de fines gouttes autour du point. o : { rayon (cellules), eau 0-1, graine, charge (12 parts), pig }
  vaporiser(x, y, o = {}){
    if(!this.simW) return;
    const R = o.rayon ?? 14 * this._cellRef(), n = 14 + Math.round(10 * Math.random()), c = this._cellRef();
    for(let i = 0; i < n; i++){
      const a = Math.random() * 6.2832, d = Math.pow(Math.random(), 0.65) * R, big = Math.random() < 0.12;
      this.enqueue({ mode: 1, x0: x + Math.cos(a) * d, y0: y + Math.sin(a) * d, radius: (big ? 1.6 + Math.random() * 1.2 : 0.45 + Math.random() * 1.0) * c * 1.3,
        waterLoad: 0.3 + 0.45 * (o.eau ?? 0.6), pigLoad: o.pig ?? 0, load: o.charge || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], seed: (o.graine ?? 1) + i * 1.7, auto: !!o.auto, at: o.at || 0 });
    }
  }
  // Gomme de réserve : pose la pellicule le long d'un segment. o : { rayon (cellules) }
  gomme(x0, y0, x1, y1, o = {}){
    if(!this.simW) return;
    this.enqueue({ mode: 5, x0, y0, x1, y1, radius: o.rayon ?? 5 * this._cellRef(), seed: o.graine ?? Math.random() * 20, auto: !!o.auto, at: o.at || 0 });
  }
  // Frotter la gomme : la pellicule part avec toute la couleur posée dessus ; le blanc du papier revient.
  frotterGomme(){
    if(!this.simW) return;
    const gl = this.gl, p = this.progs.rub;
    gl.useProgram(p.p);
    for(let k = 0; k < 3; k++){
      this._fbo([this.G[k].n, this.Dn[k].n, this.Do[k].n]);
      this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uG', 1, this.G[k].c); this._setTex(p, 'uDn', 2, this.Dn[k].c); this._setTex(p, 'uDo', 3, this.Do[k].c);
      this._setU(p, { uPass: k }); this._draw();
      this.G[k].swap(); this.Dn[k].swap(); this.Do[k].swap();
    }
    this._fbo([this.water.n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setU(p, { uPass: 3 }); this._draw(); this.water.swap();
    this.dirty = true; this.sleeping = false;
  }

  // ---------- pas de simulation ----------
  _velPass(){
    const gl = this.gl, p = this.progs.vel, u = this.params;
    gl.useProgram(p.p); this._fbo([this.vel.n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uVel', 1, this.vel.c);
    this._setTex(p, 'uG0', 2, this.G[0].c); this._setTex(p, 'uG1', 3, this.G[1].c); this._setTex(p, 'uG2', 4, this.G[2].c);
    this._setTex(p, 'uPaper', 5, this.paper); this._setTex(p, 'uFlow', 6, this.flow); this._setTex(p, 'uBlur', 7, this.blurB);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uTilt: [this.tiltX, this.tiltY], uTiltGrav: u.tiltGrav,
      uPaperRelief: u.paperRelief, uGravity: u.gravity, uSigma: u.sigma, uCapSuction: u.capSuction, uSuctionDepth: u.suctionDepth,
      uEdgePull: u.edgePull, uPinning: u.pinning, uDrag: u.drag, uDragDepth: u.dragDepth, uDragMax: u.dragMax, uMarangoniP: u.marangoniP
    });
    this._draw(); this.vel.swap();
  }
  _advPass(){
    const gl = this.gl, p = this.progs.adv, u = this.params;
    gl.useProgram(p.p); this._fbo([this.water.n, this.G[0].n, this.G[1].n, this.G[2].n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uVel', 1, this.vel.c);
    this._setTex(p, 'uG0', 2, this.G[0].c); this._setTex(p, 'uG1', 3, this.G[1].c); this._setTex(p, 'uG2', 4, this.G[2].c);
    this._setTex(p, 'uPaper', 5, this.paper); this._setTex(p, 'uFlow', 6, this.flow); this._setTex(p, 'uBlur', 7, this.blurB);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uMarangoni: u.marangoni, uDiff: u.diff, uFloc: u.floc,
      uMob0: PROP.mob[0], uMob1: PROP.mob[1], uMob2: PROP.mob[2], uFlW0: PROP.floc[0], uFlW1: PROP.floc[1], uFlW2: PROP.floc[2]
    });
    this._draw(); this.water.swap(); this.G[0].swap(); this.G[1].swap(); this.G[2].swap();
  }
  _waterPass(){
    const gl = this.gl, p = this.progs.water, u = this.params;
    gl.useProgram(p.p); this._fbo([this.water.n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uBlur', 1, this.blurB); this._setTex(p, 'uPaper', 2, this.paper); this._setTex(p, 'uFlow', 3, this.flow);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uEvapDt: DT_SIM, uDryMul: this.dryMul, uAbsorb: u.absorb,
      uCapMin: u.capMin, uCapMax: u.capMax, uWick: u.wick, uEvapW: u.evapW, uEdgeEvap: u.edgeEvap, uEvapS: u.evapS
    });
    this._draw(); this.water.swap();
  }
  _settlePass(k){
    const gl = this.gl, p = this.progs.settle[k], u = this.params;
    gl.useProgram(p.p); this._fbo([this.G[k].n, this.Dn[k].n, this.Do[k].n]);
    this._setTex(p, 'uWater', 0, this.water.c); this._setTex(p, 'uVel', 1, this.vel.c);
    this._setTex(p, 'uG', 2, this.G[k].c); this._setTex(p, 'uDn', 3, this.Dn[k].c); this._setTex(p, 'uDo', 4, this.Do[k].c);
    this._setTex(p, 'uPaper', 5, this.paper); this._setTex(p, 'uFlow', 6, this.flow); this._setTex(p, 'uBlur', 7, this.blurB);
    this._setU(p, {
      uSize: [this.simW, this.simH], uDt: DT_SIM, uDryMul: this.dryMul, uSettle: u.settle, uLiftDn: u.liftDn, uLiftDo: u.liftDo, uCure: u.cure,
      uDens: PROP.dens[k], uGran: PROP.gran[k], uStain: PROP.stain[k]
    });
    this._draw(); this.G[k].swap(); this.Dn[k].swap(); this.Do[k].swap();
  }
  probePoint(u, v){
    const gl = this.gl, p = this.progs.point;
    const x = clamp(Math.floor(u * this.simW), 0, this.simW - 1);
    const y = clamp(Math.floor(v * this.simH), 0, this.simH - 1);
    gl.useProgram(p.p); this._fbo([this.probeTex]); gl.viewport(0, 0, 1, 1);
    this._setTex(p, 'uWater', 0, this.water.c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uG' + i, 1 + i, this.G[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDn' + i, 4 + i, this.Dn[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDo' + i, 7 + i, this.Do[i].c);
    this._setU(p, { uPoint: [x, y] }); this._draw();
    const out = new Float32Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { water: out[0], absorbed: out[1], pigment: out[2], wet: out[3] };
  }
  _simStep(){
    this._velPass(); this._advPass(); this._waterPass();
    this._settlePass(0); this._settlePass(1); this._settlePass(2);
    this.steps++; this.simTime += DT_SIM; this.dirty = true;
  }
  halted(){ return !!(this.opts.suspendu && this.opts.suspendu()); }
  advance(dtReal, paused){
    if(!paused && !this.halted())this.clock+=dtReal*1000;const now=this.clock;
    let k = 0;
    while(this.queue.length && k < 10){
      const c = this.queue[0];
      if(c.auto && (paused||this.halted()||now<c.at)){let i=this.queue.findIndex(v=>!v.auto);if(i<0)break;this.stampBrush(this.queue.splice(i,1)[0]);k++;continue;}
      this.queue.shift(); this.stampBrush(c); k++;
    }
    if(paused || this.sleeping) return;
    this.accum += dtReal;
    const h = 1 / STEP_HZ;
    let n = 0;
    while(this.accum >= h && n < this._pasParImage()){
      if(n === 0) this._runBlur();
      this._simStep(); this._grainsStep(); this.accum -= h; n++;
    }
    if(n >= 1) this.accum = Math.min(this.accum, h);
  }

  // ---------- optique & rendu ----------
  prepareFrame(){
    const gl = this.gl, p = this.progs.optics;
    gl.useProgram(p.p); this._fbo([this.Odo, this.Odn, this.Og]);
    this._setTex(p, 'uDo0', 0, this.Do[0].c); this._setTex(p, 'uDo1', 1, this.Do[1].c); this._setTex(p, 'uDo2', 2, this.Do[2].c);
    this._setTex(p, 'uDn0', 3, this.Dn[0].c); this._setTex(p, 'uDn1', 4, this.Dn[1].c); this._setTex(p, 'uDn2', 5, this.Dn[2].c);
    this._setTex(p, 'uG0', 6, this.G[0].c); this._setTex(p, 'uG1', 7, this.G[1].c); this._setTex(p, 'uG2', 8, this.G[2].c);
    this._setU(p, { uKM0: KM_MATS[0], uKM1: KM_MATS[1], uKM2: KM_MATS[2] });
    this._draw();
    this._copy(this.water.c, this.waterR);
    this.dirty = false;
  }
  render(outFbo, w, h, exportMode){
    const gl = this.gl, p = this.progs.render;
    gl.bindFramebuffer(gl.FRAMEBUFFER, outFbo || null); gl.viewport(0, 0, w, h);
    gl.useProgram(p.p);
    this._setTex(p, 'uOdo', 0, this.Odo); this._setTex(p, 'uOdn', 1, this.Odn); this._setTex(p, 'uOg', 2, this.Og);
    this._setTex(p, 'uWaterR', 3, this.waterR); this._setTex(p, 'uPaperR', 4, this.paperR); this._setTex(p, 'uBlur', 5, this.blurB);
    this._setU(p, {
      uRes: [w, h], uSheetPx: [this.sheetPxW, this.sheetPxH], uZoom: this.zoom, uPan: [this.panX, this.panY], uTilt: [this.tiltX, this.tiltY],
      uSimTexel: [1 / this.simW, 1 / this.simH], uRough: this.rough, uSeed: this.seed, uTime: this.simTime, uExport: exportMode ? 1 : 0, uStripes: this.stripes
    });
    this._draw();
  }

  // ---------- sonde ----------
  probe(){
    if(!this.simW) return null;
    const gl = this.gl, p = this.progs.probe;
    gl.useProgram(p.p); this._fbo([this.probeTex]);
    const names = ['uG0', 'uG1', 'uG2', 'uDn0', 'uDn1', 'uDn2', 'uDo0', 'uDo1', 'uDo2'];
    this._setTex(p, 'uWater', 0, this.water.c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uG' + i, 1 + i, this.G[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDn' + i, 4 + i, this.Dn[i].c);
    for(let i = 0; i < 3; i++) this._setTex(p, 'uDo' + i, 7 + i, this.Do[i].c);
    this._setU(p, { uSize: [this.simW, this.simH], uOut: [4, 4] });
    this._draw();
    const buf = new Float32Array(64);
    gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.FLOAT, buf);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let wS = 0, sS = 0, pS = 0, mx = 0;
    for(let i = 0; i < 64; i += 4){ wS += buf[i]; sS += buf[i + 1]; pS += buf[i + 2]; mx = Math.max(mx, buf[i + 3]); }
    return { wSum: wS, sSum: sS, pSum: pS, maxWS: mx };
  }

  // ---------- annulation (photographies 16 bits des dix nappes) ----------
  _snapTex(){ return this._tex(this.simW, this.simH, this.gl.RGBA16F, this.gl.HALF_FLOAT, this.gl.NEAREST); }
  pushUndo(){
    if(!this.simW||!this.maxUndo) return;
    const gl = this.gl, snap = { w: this._snapTex(), g: [0, 1, 2].map(() => this._snapTex()), dn: [0, 1, 2].map(() => this._snapTex()), doo: [0, 1, 2].map(() => this._snapTex()) };
    this._copy(this.water.c, snap.w);
    for(let i = 0; i < 3; i++){ this._copy(this.G[i].c, snap.g[i]); this._copy(this.Dn[i].c, snap.dn[i]); this._copy(this.Do[i].c, snap.doo[i]); }
    this._surInstantane(snap);this.undoStack.push(snap);
    while(this.undoStack.length > this.maxUndo){
      const s = this.undoStack.shift();
      this._del(s.w); s.g.forEach(t => this._del(t)); s.dn.forEach(t => this._del(t)); s.doo.forEach(t => this._del(t));
    }
  }
  undo(){
    const s = this.undoStack.pop(); if(!s) return false;
    this.queue=this.queue.filter(c=>c.auto);this._surRestauration(s);this._copy(s.w, this.water.c);
    for(let i = 0; i < 3; i++){ this._copy(s.g[i], this.G[i].c); this._copy(s.dn[i], this.Dn[i].c); this._copy(s.doo[i], this.Do[i].c); }
    this._clear(this.vel.c); this._clear(this.vel.n);
    this._del(s.w); s.g.forEach(t => this._del(t)); s.dn.forEach(t => this._del(t)); s.doo.forEach(t => this._del(t));
    this.dirty = true; this.wake();
    return true;
  }
  clearUndo(){
    for(const s of this.undoStack || []){
      this._del(s.w); s.g.forEach(t => this._del(t)); s.dn.forEach(t => this._del(t)); s.doo.forEach(t => this._del(t));
    }
    this.undoStack = [];
  }

  // ---------- lecture, sauvegarde, export ----------
  _readTex(tex, w, h){
    const gl = this.gl, f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    const out = new Float32Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    return out;
  }
  _stateArrays(){
    const w = this.simW, h = this.simH, list = [];
    const push = t => list.push(this._readTex(t, w, h));
    push(this.water.c);
    for(let i = 0; i < 3; i++) push(this.G[i].c);
    for(let i = 0; i < 3; i++) push(this.Dn[i].c);
    for(let i = 0; i < 3; i++) push(this.Do[i].c);
    return list;
  }
  async saveBlob(meta){
    const w = this.simW, h = this.simH, arrs = this._stateArrays();
    const header = new TextEncoder().encode(JSON.stringify({
      format: 'aquarelle-mouillee/3', simW: w, simH: h, maxDim: this.maxDim, rough: this.rough, satin: this.satin, seed: this.seed,
      zoom: this.zoom, panX: this.panX, panY: this.panY, ...meta
    }));
    const hl = Math.ceil(header.length / 4) * 4;
    let total = 4 + hl; for(const a of arrs) total += a.byteLength;
    const buf = new ArrayBuffer(total); new DataView(buf).setUint32(0, header.length, true);
    new Uint8Array(buf, 4, header.length).set(header);
    let off = 4 + hl; for(const a of arrs){ new Float32Array(buf, off, a.length).set(a); off += a.byteLength; }
    const blob = new Blob([buf]);
    if(typeof CompressionStream !== 'undefined'){
      try { return await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob(); } catch(e){}
    }
    return blob;
  }
  async readFile(file){
    const buf = await file.arrayBuffer();
    let raw = buf;
    const magic = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if(magic[0] === 0x1f && magic[1] === 0x8b){
      if(typeof DecompressionStream === 'undefined') throw new Error('décompression gzip indisponible');
      raw = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }
    const dv = new DataView(raw), hlen = dv.getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, hlen)));
    if(!Number.isInteger(header.simW)||!Number.isInteger(header.simH)||Math.min(header.simW,header.simH)<64||Math.max(header.simW,header.simH)!==header.maxDim||header.maxDim>1024)throw Error('dimensions invalides');
    if(!header.format || !String(header.format).startsWith('aquarelle-mouillee')) throw new Error('fichier non reconnu');
    const hl = Math.ceil(hlen / 4) * 4, n = header.simW * header.simH * 4, arrs = [];
    let off = 4 + hl; for(let i = 0; i < 10; i++){ arrs.push(new Float32Array(raw, off, n)); off += n * 4; }
    return { header, arrs };
  }
  restore(header, arrs){
    if(this.simW===header.simW&&this.simH===header.simH&&this.seed===header.seed){this.clearUndo();this.queue=this.queue.filter(c=>c.auto)}else{this._avantRestauration();this.initSheet({ maxDim: header.maxDim, rough: header.rough, satin: header.satin, seed: header.seed, aspect: header.simW / header.simH, stripes: false });}
    if(this.simW !== header.simW || this.simH !== header.simH) throw new Error('grille incompatible avec ce navigateur');
    const gl = this.gl, w = this.simW, h = this.simH;
    const put = (t, a) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, a); };
    put(this.water.c, arrs[0]);
    for(let i = 0; i < 3; i++) put(this.G[i].c, arrs[1 + i]);
    for(let i = 0; i < 3; i++) put(this.Dn[i].c, arrs[4 + i]);
    for(let i = 0; i < 3; i++) put(this.Do[i].c, arrs[7 + i]);
    this.zoom = header.zoom || 1; this.panX = header.panX || 0; this.panY = header.panY || 0; this.clampView();
    this._clear(this.vel.c); this._clear(this.vel.n);
    this.dirty = true; this.wake(); this._runBlur();
  }
  exportPNG(cb){
    const gl = this.gl;
    this.prepareFrame();
    const scale = Math.min(5, this._exportMax() / Math.max(this.simW, this.simH));
    const ew = Math.round(this.simW * scale), eh = Math.round(this.simH * scale);
    const tex = this._tex(ew, eh, gl.RGBA8, gl.UNSIGNED_BYTE, gl.NEAREST), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const prevT = [this.tiltX, this.tiltY]; this.tiltX = 0; this.tiltY = 0;
    this.render(fbo, ew, eh, 1);
    const raw = new Uint8Array(ew * eh * 4);
    gl.readPixels(0, 0, ew, eh, gl.RGBA, gl.UNSIGNED_BYTE, raw);
    this.tiltX = prevT[0]; this.tiltY = prevT[1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo);
    const idx = this.all.indexOf(tex); if(idx >= 0) this.all.splice(idx, 1); gl.deleteTexture(tex);
    const cv = document.createElement('canvas'); cv.width = ew; cv.height = eh;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(ew, eh), row = ew * 4;
    for(let y = 0; y < eh; y++) img.data.set(raw.subarray((eh - 1 - y) * row, (eh - y) * row), y * row);
    ctx.putImageData(img, 0, 0);
    cv.toBlob(b => { if(b) cb(b); }, 'image/png');
  }
  dispose(){
    this._disposeSheet();this.shield=null;
    if(this.whiteTex){ this.gl.deleteTexture(this.whiteTex); this.whiteTex = null; }
    this.queue = [];
  }
}
Engine.nextId = 1;
// ============================================================================
//  API d'hôte
// ============================================================================
const ZERO = () => new Array(12).fill(0);
// Encres nommées : [pigment, part, pigment, part…] (indices : 0 outremer, 1 phtalo, 2 céruléum, 3 citron, 4 jaune indien,
// 5 ocre, 6 Sienne brûlée, 7 ombre brûlée, 8 rouge de cadmium, 9 rose quinacridone, 10 vert émeraude, 11 blanc de titane)
const ENCRES = {
  brume:[2,.055,0,.014], azur:[1,.11,2,.07], lapis:[0,.48,1,.28], encre:[1,.68,7,.64,10,.21], noir:[7,1.1,0,.6], miel:[4,.17,3,.14],
  or:[4,.52,3,.34], rouille:[6,.66,8,.35], terre:[7,.4,6,.24], vert:[10,.30,4,.27], pin:[10,.48,7,.28,1,.14], tilleul:[3,.56,10,.14],
  rose:[9,.25,8,.17], crepuscule:[9,.12,0,.23], nuit:[0,.62,1,.30,7,.18], indigo:[0,.85,7,.40,9,.10], turquoise:[1,.42,2,.30,10,.10],
  cobalt:[0,.55,1,.36], orange:[8,.48,4,.40,6,.10], ocre:[5,.40,4,.18], feu:[8,.62,9,.40], pluie:[2,.10,0,.08,7,.03], ardoise:[0,.20,7,.16,2,.10], seve:[10,.38,3,.22],
};
function charge(spec, k = 1){
  if(ArrayBuffer.isView(spec)) return Array.from(spec, v => v * k);       // vecteur de douze parts (Float32Array)
  const v = ZERO(), a = typeof spec === 'string' ? (ENCRES[spec] || []) : (spec || []);
  for(let j = 0; j < a.length; j += 2) v[a[j]] += a[j + 1] * k;
  return v;
}
// Format réel : facteurs d'un cercle vrai (rayons en fraction du petit côté) pour composer sans ovales en portrait.
function format(eng){ const W = eng.simW || 1, H = eng.simH || 1, m = Math.min(W, H); return { W, H, rx: m / W, ry: m / H, portrait: W < H * 0.92 }; }

function creer(canvas, o = {}){
  const eng = new Engine(canvas, { maxUndo: o.annulations ?? 3, maxDim: o.grille ?? 384, maxPix: o.pixels, pasParImage: o.pasParImage, exportMax: o.exportMax, suspendu: o.suspendu, surGeste: o.surGeste });
  const F = { moteur: eng, penteX: 0, penteY: 0 };
  const cell = () => Math.max(eng.simW, eng.simH) / 640;
  const X = u => u * eng.simW, Y = v => (1 - v) * eng.simH;                 // (u, v) : 0-1, v vers le bas
  const file = (cmd, delai) => { if(delai){ cmd.auto = true; cmd.at = eng.clock + delai; } eng.enqueue(cmd); };
  // feuille({ aspect, grille, papier : 'satin' | 'grain' | 'torchon', graine })
  F.feuille = (p = {}) => { eng.initSheet({ aspect: p.aspect, maxDim: p.grille ?? o.grille ?? 384, rough: p.papier === 'torchon' ? 1 : 0, satin: p.papier === 'satin' ? 1 : 0, seed: p.graine }); return F; };
  F.format = () => format(eng);
  // trait([[u, v]…], charge, { largeur (fraction du petit côté), eau, pigment, sorte 0 rond | 1 plat | 2 fin | 3 brosse sèche, delai (ms), pas (ms entre touches) })
  F.trait = (pts, ch, p = {}) => {
    const q = pts.map(([u, v]) => [X(u), Y(v)]), radius = (p.largeur ?? .014) * Math.min(eng.simW, eng.simH), load = charge(ch);
    let arc = 0, delai = p.delai ?? 0;
    for(let j = 1; j < q.length; j++){
      const [ax, ay] = q[j - 1], [bx, by] = q[j], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, n = clamp(Math.ceil(len / Math.max(radius * .62, 2)), 1, 12);
      for(let i = 0; i < n; i++){
        const t0 = i / n, t1 = (i + 1) / n, press = clamp(.42 + .52 * Math.sin((j - 1 + t1) / Math.max(1, q.length - 1) * Math.PI), .18, .98);
        file({ mode: 0, kind: p.sorte ?? 0, x0: ax + dx * t0, y0: ay + dy * t0, x1: ax + dx * t1, y1: ay + dy * t1, dx: dx / len, dy: dy / len, radius: radius * (p.effile ? .32 + .68 * press : 1), press, arc, waterLoad: p.eau ?? .45, pigLoad: p.pigment ?? .78, waterT: .62, pigT: .72, load, seed: p.graine ?? 8.27 }, delai);
        arc += len / n; delai += p.pas ?? 28;
      }
    }
    return F;
  };
  F.goutte = (u, v, r, p = {}) => { file({ mode: 1, x0: X(u), y0: Y(v), radius: r * Math.min(eng.simW, eng.simH), waterLoad: p.eau ?? .9, pigLoad: p.pigment ?? 0, load: charge(p.charge || []), seed: p.graine ?? Math.random() * 60 }, p.delai); return F; };
  F.souleve = (u0, v0, u1, v1, r, force = .1, delai = 0) => { file({ mode: 2, x0: X(u0), y0: Y(v0), x1: X(u1), y1: Y(v1), radius: r * Math.min(eng.simW, eng.simH), press: .8, arc: 0, absorb: force, load: ZERO(), waterLoad: 0, pigLoad: 0 }, delai); return F; };
  // masque(dessin(g), flou) : dessin en coordonnées 0-1 (y vers le bas), blanc = là où la couleur ira
  F.masque = (dessin, flou = 0) => {
    const w = eng.simW * 2, h = eng.simH * 2, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.save(); g.translate(0, h); g.scale(w, -h); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round'; dessin(g, format(eng)); g.restore();
    const im = g.getImageData(0, 0, w, h), d = im.data;
    if(flou > 0) flouAlpha(d, w, h, Math.max(1, Math.round(flou * Math.min(w, h))));
    for(let i = 0; i < d.length; i += 4){ const a = d[i + 3]; d[i] = d[i + 1] = d[i + 2] = a; d[i + 3] = 255; }
    return eng.makeMaskTex(w, h, d);
  };
  // lavis(masque ou dessin, charge, { eau, densite, bandes, sens 0 → | 1 ← | 2 ↓, duree (ms), delai, flou }) : la couleur balaie la feuille par bandes
  F.lavis = (m, ch, p = {}) => {
    const mask = typeof m === 'function' ? F.masque(m, p.flou) : m, load = charge(ch), nb = p.bandes ?? 18, duree = p.duree ?? 4400;
    for(let j = 0; j < nb; j++) file({ mode: 4, mask, maskCh: 0, fill: load, fillW: p.eau ?? .05, fillWRate: .88, fillPRate: p.densite ?? .94, band: [j / nb, (j + 1) / nb, p.sens ?? 0] }, (p.delai ?? 0) + j * duree / nb || 1);
    return F;
  };
  F.pente = (x, y) => { F.penteX = x; F.penteY = y; eng.wake(); return F; };
  F.secher = mul => { eng.dryMul = mul; eng.wake(); return F; };
  F.sel = (u, v, p = {}) => { eng.sel(X(u), Y(v), { rayon: (p.rayon ?? 1.6) * cell(), force: p.force ?? .8, graine: p.graine }); return F; };
  F.vaporiser = (u, v, p = {}) => { eng.vaporiser(X(u), Y(v), { rayon: (p.rayon ?? .08) * Math.min(eng.simW, eng.simH), eau: p.eau ?? .6, charge: p.charge ? charge(p.charge) : undefined, pig: p.pigment ?? 0 }); return F; };
  F.gomme = (u0, v0, u1, v1, p = {}) => { eng.gomme(X(u0), Y(v0), X(u1), Y(v1), { rayon: (p.rayon ?? .012) * Math.min(eng.simW, eng.simH) }); return F; };
  F.frotterGomme = () => { eng.frotterGomme(); return F; };
  // avancer(dt secondes) : commandes, simulation, rendu ; la pente suit sa cible en douceur
  F.avancer = (dt, rendre = true) => {
    const e = 1 - Math.exp(-dt * 6); eng.tiltX += (F.penteX - eng.tiltX) * e; eng.tiltY += (F.penteY - eng.tiltY) * e;
    if(Math.abs(F.penteX - eng.tiltX) + Math.abs(F.penteY - eng.tiltY) > .01) eng.wake();
    eng.advance(dt, false);
    if(rendre){ if(eng.dirty) eng.prepareFrame(); eng.render(null, eng.resW, eng.resH, 0); }
    return F;
  };
  F.redimensionner = () => { eng.resizeCanvas(); return F; };
  F.sonde = () => eng.probe();
  F.point = (u, v) => eng.probePoint(u, 1 - v);
  F.sauver = meta => eng.saveBlob(meta || {});
  F.charger = async blob => { const { header, arrs } = await eng.readFile(blob); eng.restore(header, arrs); return F; };
  F.png = cb => eng.exportPNG(cb);
  F.annuler = () => eng.undo();
  F.retenir = () => eng.pushUndo();
  // partition([{ nom, charge, dessin(g, fmt), eau, duree (s), pente:[x, y], dit, apres(F) }], { surPasse(q), fin }) → { update(dt), progress(), active }
  F.partition = (passes, p = {}) => {
    const total = passes.reduce((n, q) => n + (q.duree ?? 6), 0) + (p.fin ?? 6);
    let t = 0, prochain = 0, i = 0;
    const S = { active: true, t: 0, progress: () => Math.min(1, t / total) };
    S.update = dt => {
      if(!S.active) return; t += dt; S.t = t;
      if(t >= total){ S.active = false; F.pente(0, 0); return; }
      if(t < prochain || i >= passes.length) return;
      const q = passes[i++]; prochain += q.duree ?? 6;
      F.pente(...(q.pente || [0, 0]));
      if(p.surPasse) p.surPasse(q, i);
      if(q.dessin) F.lavis(q.dessin, q.charge || [], { eau: q.eau ?? .04, densite: q.densite, flou: q.flou, sens: q.sens ?? i % 3, duree: (q.duree ?? 6) * 740 });
      if(q.apres) q.apres(F);
    };
    return S;
  };
  return F;
}
function flouAlpha(d, w, h, r){
  const A = new Float32Array(w * h), B = new Float32Array(w * h);
  for(let i = 0; i < w * h; i++) A[i] = d[i * 4 + 3];
  const pass = (src, dst, len, count, stride, step) => { for(let l = 0; l < count; l++){ const o = l * stride; let acc = 0; for(let k = -r; k <= r; k++) acc += src[o + Math.min(len - 1, Math.max(0, k)) * step]; for(let k = 0; k < len; k++){ dst[o + k * step] = acc / (2 * r + 1); acc += src[o + Math.min(len - 1, k + r + 1) * step] - src[o + Math.max(0, k - r) * step]; } } };
  for(let it = 0; it < 3; it++){ pass(A, B, w, h, w, 1); pass(B, A, h, w, 1, w); }
  for(let i = 0; i < w * h; i++) d[i * 4 + 3] = A[i];
}

// Pour les hôtes qui dessinent eux-mêmes avec les pigments (Aquarêve) : tables dérivées, conversions, constantes de pas.
const PIGM = { PIGMENTS, PIG_CSS, PIG_CSS_DARK, KM_MATS, PROP, s2l, l2s, kmReflect, fitK, mixCss, STEP_HZ, SIM_RATE, DT_SIM };
self.AQUARELLE = { creer, charge, format, ENCRES, PIGMENTS, melangeCss: mixCss, fitK, kmReflect, Moteur: Engine, pigments: PIGM, version: '1.1' };
})();
