/*
 * « L'Eau » — Shaders WebGL2 (GLSL ES 3.00)
 *
 * Briques open-source intégrées :
 * - psrdnoise2 (version 2021-12-02) : Stefan Gustavson & Ian McEwan, JCGT 2022, MIT License.
 *   Utilisé UNIQUEMENT comme couche de détail optique (micro-rides capillaires, dentelle d'écume,
 *   grain du sable/roche) — séparé de la surface physique mesurée eta(x,z,t).
 * - Projection de caustiques réfractées par jacobien d'aire (dFdx/dFdy) : adaptée de
 *   Evan Wallace, WebGL Water (https://github.com/evanw/webgl-water, 2011, MIT License).
 */
(function (root) {
  'use strict';

  // ── psrdnoise2.glsl (Stefan Gustavson & Ian McEwan, MIT License) ──
  const PSRDNOISE2_GLSL = `
// psrdnoise2.glsl, v2021-12-02 — Copyright (c) 2021 Stefan Gustavson and Ian McEwan (MIT)
float psrdnoise(vec2 x, vec2 period, float alpha, out vec2 gradient) {
  vec2 uv = vec2(x.x + x.y*0.5, x.y);
  vec2 i0 = floor(uv);
  vec2 f0 = fract(uv);
  float cmp = step(f0.y, f0.x);
  vec2 o1 = vec2(cmp, 1.0 - cmp);
  vec2 i1 = i0 + o1;
  vec2 i2 = i0 + vec2(1.0, 1.0);
  vec2 v0 = vec2(i0.x - i0.y * 0.5, i0.y);
  vec2 v1 = vec2(v0.x + o1.x - o1.y * 0.5, v0.y + o1.y);
  vec2 v2 = vec2(v0.x + 0.5, v0.y + 1.0);
  vec2 x0 = x - v0;
  vec2 x1 = x - v1;
  vec2 x2 = x - v2;
  vec3 iu, iv;
  if (any(greaterThan(period, vec2(0.0)))) {
    vec3 xw = vec3(v0.x, v1.x, v2.x);
    vec3 yw = vec3(v0.y, v1.y, v2.y);
    if (period.x > 0.0) xw = mod(xw, period.x);
    if (period.y > 0.0) yw = mod(yw, period.y);
    iu = floor(xw + 0.5*yw + 0.5);
    iv = floor(yw + 0.5);
  } else {
    iu = vec3(i0.x, i1.x, i2.x);
    iv = vec3(i0.y, i1.y, i2.y);
  }
  vec3 hash = mod(iu, 289.0);
  hash = mod((hash*51.0 + 2.0)*hash + iv, 289.0);
  hash = mod((hash*34.0 + 10.0)*hash, 289.0);
  vec3 psi = hash * 0.07482 + alpha;
  vec3 gx = cos(psi);
  vec3 gy = sin(psi);
  vec2 g0 = vec2(gx.x, gy.x);
  vec2 g1 = vec2(gx.y, gy.y);
  vec2 g2 = vec2(gx.z, gy.z);
  vec3 w = max(0.8 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
  vec3 w2 = w * w;
  vec3 w4 = w2 * w2;
  vec3 gdotx = vec3(dot(g0, x0), dot(g1, x1), dot(g2, x2));
  float n = dot(w4, gdotx);
  vec3 w3 = w2 * w;
  vec3 dw = -8.0 * w3 * gdotx;
  vec2 dn0 = w4.x * g0 + dw.x * x0;
  vec2 dn1 = w4.y * g1 + dw.y * x1;
  vec2 dn2 = w4.z * g2 + dw.z * x2;
  gradient = 10.9 * (dn0 + dn1 + dn2);
  return 10.9 * n;
}
`;

  // ── Fonctions de ciel atmosphérique analytique (soleil, horizon doré, nuages doux) ──
  const SKY_GLSL = `
vec3 sampleSky(vec3 dir, vec3 sunDir) {
  float elev = clamp(dir.y, -0.15, 1.0);
  float t = pow(clamp(elev, 0.0, 1.0), 0.52);
  // Ciel méditerranéen clair & profond (azur cobalt -> horizon doré lumineux)
  vec3 zenith = vec3(0.06, 0.19, 0.48);
  vec3 midSky = vec3(0.18, 0.42, 0.72);
  vec3 horizon = vec3(0.68, 0.78, 0.86);
  vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.34, t));
  sky = mix(sky, zenith, smoothstep(0.26, 0.92, t));

  // Teinte chaude de diffusion Mie autour du soleil
  float sunCos = max(0.0, dot(normalize(dir), sunDir));
  vec3 warmGlow = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.92, 0.76), smoothstep(0.05, 0.50, sunDir.y));
  sky += warmGlow * pow(abs(sunCos), 6.0) * (0.34 + 0.28 * (1.0 - smoothstep(0.0, 0.5, sunDir.y)));
  sky += vec3(1.0, 0.94, 0.82) * pow(sunCos, 90.0) * 0.85;
  sky += vec3(2.2, 1.9, 1.45) * smoothstep(0.9986, 0.9997, sunCos) * 2.6;

  // Légers cirrus/nuages doux (uniquement au-dessus de l'horizon)
  if (dir.y > 0.03) {
    vec2 cuv = dir.xz / (dir.y + 0.22) * 1.15;
    vec2 g;
    float c1 = psrdnoise(cuv * 0.65 + vec2(0.4, 0.2), vec2(0.0), 0.3, g);
    float c2 = psrdnoise(cuv * 1.55 - vec2(1.2, 0.7), vec2(0.0), 0.8, g);
    float clouds = smoothstep(0.20, 0.82, c1 * 0.68 + c2 * 0.32);
    float fade = smoothstep(0.03, 0.24, dir.y) * (1.0 - smoothstep(0.75, 0.99, dir.y) * 0.35);
    vec3 cloudCol = mix(vec3(0.86, 0.90, 0.94), vec3(1.0, 0.88, 0.72), pow(sunCos, 2.5) * 0.75);
    sky = mix(sky, cloudCol, clouds * fade * 0.42);
  }

  // Sous l'horizon : reflet adouci gris-bleu côtier
  if (dir.y < 0.0) {
    sky = mix(horizon * 0.68, vec3(0.07, 0.14, 0.22), clamp(-dir.y * 4.5, 0.0, 1.0));
  }
  return sky;
}

vec3 toneMapACES(vec3 x) {
  float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
`;

  // ── 1) Shader de caustiques réfractées (adapté d'Evan Wallace, WebGL Water, MIT) ──
  const CAUSTICS_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGridUV; // [0..1, 0..1]

uniform sampler2D uFieldTex; // R=b, G=h, B=eta, A=foam
uniform vec2 uWorldSize;     // (64, 48)
uniform vec2 uGridTexel;     // (1/nx, 1/nz)
uniform vec3 uSunDir;
uniform float uExag;

out vec3 vOldPos;
out vec3 vNewPos;
out float vWaterDepth;

void main() {
  vec2 uv = aGridUV;
  vec2 xz = (uv - 0.5) * uWorldSize;
  vec4 f = texture(uFieldTex, uv);
  float b = f.r * uExag;
  float h = max(0.0, f.g);
  float eta = f.b * uExag;

  // Gradient local de la vraie surface libre mesurée (eta)
  float eL = texture(uFieldTex, uv - vec2(uGridTexel.x, 0.0)).b * uExag;
  float eR = texture(uFieldTex, uv + vec2(uGridTexel.x, 0.0)).b * uExag;
  float eD = texture(uFieldTex, uv - vec2(0.0, uGridTexel.y)).b * uExag;
  float eU = texture(uFieldTex, uv + vec2(0.0, uGridTexel.y)).b * uExag;
  vec2 stepW = 2.0 * uGridTexel * uWorldSize;
  vec3 normal = normalize(vec3((eL - eR) / stepW.x, 1.0, (eD - eU) / stepW.y));

  // Réfraction de Snell air (1.0) -> eau (1.333)
  vec3 refrFlat = refract(-normalize(uSunDir), vec3(0.0, 1.0, 0.0), 1.0 / 1.333);
  vec3 refrRay  = refract(-normalize(uSunDir), normal, 1.0 / 1.333);
  float depth = max(0.01, h * uExag);

  // Projection des sommets sur le fond réel B(x,z)
  float tOld = depth / max(0.18, -refrFlat.y);
  float tNew = depth / max(0.18, -refrRay.y);
  vOldPos = vec3(xz, b) + vec3(refrFlat.xz * tOld, 0.0);
  vNewPos = vec3(xz, b) + vec3(refrRay.xz * tNew, 0.0);
  vWaterDepth = h;

  // Positionner dans le repère de la texture caustique [−1..1]
  vec2 projUV = (vNewPos.xy / uWorldSize) + 0.5;
  gl_Position = vec4(projUV * 2.0 - 1.0, 0.0, 1.0);
}
`;

  const CAUSTICS_FS = `#version 300 es
precision highp float;
in vec3 vOldPos;
in vec3 vNewPos;
in float vWaterDepth;
out vec4 fragColor;

void main() {
  if (vWaterDepth < 0.025) discard;
  // Rapport d'aires d'Evan Wallace : si les rayons réfractés convergent, l'aire diminue -> lumière concentrée !
  float oldArea = length(dFdx(vOldPos.xy)) * length(dFdy(vOldPos.xy));
  float newArea = max(1e-6, length(dFdx(vNewPos.xy)) * length(dFdy(vNewPos.xy)));
  float intensity = clamp(oldArea / newArea, 0.0, 4.5);
  // Atténuation douce en film très mince et très profond
  float mask = smoothstep(0.025, 0.14, vWaterDepth) * (1.0 - smoothstep(2.0, 3.8, vWaterDepth) * 0.45);
  float val = clamp(intensity * 0.24 * mask, 0.0, 1.0);
  fragColor = vec4(val, val, val, 1.0);
}
`;

  // ── 2) Shader de ciel de fond (dôme atmosphérique plein écran) ──
  const SKY_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vNDC;
void main() {
  vNDC = aPos;
  gl_Position = vec4(aPos, 0.9999, 1.0);
}
`;

  const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNDC;
uniform mat4 uInvVP;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uHorizonMode; // 0 = atelier clair, 1 = ciel ouvert au ras de l'eau
uniform float uMaquette;    // 1 = fond d'atelier sombre, la côte est un bloc de maquette
out vec4 fragColor;
${PSRDNOISE2_GLSL}
${SKY_GLSL}
void main() {
  vec4 farP = uInvVP * vec4(vNDC, 1.0, 1.0);
  vec3 dir = normalize(farP.xyz / farP.w - uCameraPos);
  vec3 sky = sampleSky(dir, normalize(uSunDir));
  // Légère ambiance galerie côtière sombre-bleutée pour faire rayonner la maquette d'eau
  float grad = clamp(vNDC.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 studio = mix(vec3(0.16, 0.22, 0.28), vec3(0.32, 0.43, 0.54), grad);
  vec3 col = mix(studio, sky, mix(0.32, 1.0, uHorizonMode));
  if (uMaquette > 0.5) {
    // Fond d'atelier : un velours bleu nuit, plus clair derrière la maquette, qui la détache sans rien lui prendre.
    float lueur = exp(-dot(vNDC * vec2(0.8, 1.1), vNDC * vec2(0.8, 1.1)) * 1.3);
    vec3 velours = mix(vec3(0.020, 0.030, 0.045), vec3(0.085, 0.125, 0.165), lueur) + vec3(0.01, 0.014, 0.018) * grad;
    col = mix(velours, sky * 0.5, 0.10 * uHorizonMode);
  }
  fragColor = vec4(pow(toneMapACES(col), vec3(1.0 / 2.2)), 1.0);
}
`;

  // ── 3) Shader du terrain (plage, dunes, cap rocheux, fond marin, caustiques, humidité, run-up A/B) ──
  const TERRAIN_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGridUV;

uniform mat4 uVP;
uniform sampler2D uFieldTex;  // R=b, G=h, B=eta, A=foam
uniform sampler2D uMatTex;    // R=mat, G=wetness, B=maxEta, A=unused
uniform vec2 uWorldSize;
uniform vec2 uGridTexel;
uniform float uExag;

out vec3 vWorldPos;
out vec3 vNormal;
out vec2 vUV;
out float vBed;
out float vDepth;
out float vMat;
out float vWet;

void main() {
  vUV = aGridUV;
  vec2 xz = (aGridUV - 0.5) * uWorldSize;
  vec4 f = texture(uFieldTex, aGridUV);
  vec4 m = texture(uMatTex, aGridUV);
  float b = f.r * uExag;

  // Normale du fond par différences centrales
  float bL = texture(uFieldTex, aGridUV - vec2(uGridTexel.x, 0.0)).r * uExag;
  float bR = texture(uFieldTex, aGridUV + vec2(uGridTexel.x, 0.0)).r * uExag;
  float bD = texture(uFieldTex, aGridUV - vec2(0.0, uGridTexel.y)).r * uExag;
  float bU = texture(uFieldTex, aGridUV + vec2(0.0, uGridTexel.y)).r * uExag;
  vec2 stepW = 2.0 * uGridTexel * uWorldSize;
  vNormal = normalize(vec3((bL - bR) / stepW.x, 1.0, (bD - bU) / stepW.y));

  vWorldPos = vec3(xz.x, b, xz.y);
  vBed = f.r;
  vDepth = max(0.0, f.g);
  vMat = m.r * 2.0; // décode [0..1] encodé en [0..2] (0=sable, 1=roche, 2=quai)
  vWet = m.g;

  gl_Position = uVP * vec4(vWorldPos, 1.0);
}
`;

  const TERRAIN_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in vec2 vUV;
in float vBed;
in float vDepth;
in float vMat;
in float vWet;

uniform sampler2D uCausticTex;
uniform sampler2D uRunupTex;   // R = runupZ_A, G = runupZ_B (normalisés)
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uShowContours;
uniform float uSculptMode;
uniform float uMysteryMode;    // 1 = cache le récif immergé sous un bleu homogène (test de devinette !)
uniform float uHasRunupA;
uniform float uHasRunupB;
uniform vec2 uWorldSize;
uniform vec3 uBrushPos;        // xy=world xz, z=radius (0 if hidden)
uniform vec2 uSliceA;
uniform vec2 uSliceB;
uniform float uShowSlice;
uniform float uExag;

out vec4 fragColor;
${PSRDNOISE2_GLSL}
${SKY_GLSL}

void main() {
  vec3 sun = normalize(uSunDir);
  vec3 viewDir = normalize(uCameraPos - vWorldPos);
  vec2 wp = vWorldPos.xz;
  vec2 g1, g2;

  // Bruit fin procédural multi-octave doux pour sable, rides marines et granite naturel (sans taches !)
  float sandMicro = psrdnoise(wp * 2.1, vec2(0.0), 0.2, g1);
  vec2 gm1, gm2, gm3;
  float r1 = psrdnoise(wp * 0.26 + vec2(3.1, 1.7), vec2(0.0), 0.0, gm1);
  float r2 = 0.0, r3 = 0.0; gm2 = vec2(0.0); gm3 = vec2(0.0);
  if (vMat > 0.0) {   // grain de la roche et du quai : sur le sable pur il pèse zéro, on ne le calcule pas
    r2 = psrdnoise(wp * 0.62 + vec2(-1.4, 2.9), vec2(0.0), 0.4, gm2);
    r3 = psrdnoise(wp * 1.45 + vec2(0.8, -2.1), vec2(0.0), 0.9, gm3);
  }
  float rockMacro = r1 * 0.55 + r2 * 0.30 + r3 * 0.15;
  g2 = gm1 * 0.42 + gm2 * 0.32 + gm3 * 0.18;
  float ripples = sin(wp.y * 4.4 + wp.x * 0.65 + r1 * 1.6) * 0.5 + 0.5;

  // Palette PBR LINÉAIRE sable doré méditerranéen (sec chaud / humide ambre foncé)
  vec3 sandDry = mix(vec3(0.46, 0.36, 0.23), vec3(0.36, 0.28, 0.17), sandMicro * 0.32 + 0.5);
  float underwaterMask = smoothstep(-0.02, -0.35, vBed);
  sandDry = mix(sandDry, vec3(0.44, 0.36, 0.23) * (0.87 + 0.22 * ripples), underwaterMask * 0.72);
  // Légère herbe/maquis très sec sur l'arrière-dune haute (+1.2 m)
  sandDry = mix(sandDry, vec3(0.20, 0.22, 0.11), smoothstep(1.05, 1.9, vBed) * 0.52);

  // Palette PBR LINÉAIRE granite côtier naturel (strates douces, ardoise/silex chaud)
  float strata = sin(vBed * 8.2 + r1 * 2.1) * 0.5 + 0.5;
  vec3 rockBase = mix(vec3(0.11, 0.115, 0.122), vec3(0.21, 0.195, 0.172), smoothstep(-0.55, 0.55, rockMacro));
  rockBase *= 0.86 + 0.24 * strata;
  // Crêtes sèches réchauffées + lichen doré
  rockBase = mix(rockBase, vec3(0.26, 0.23, 0.17), smoothstep(0.65, 1.85, vBed) * 0.45);
  // Bande intertidale algues/balanes sombre autour de 0 m
  float tidalBand = exp(-pow(abs((vBed - 0.02) / 0.24), 2.0));
  rockBase = mix(rockBase, vec3(0.042, 0.056, 0.036), tidalBand * 0.68);

  // Palette maçonnerie du petit quai (pierre grise taillée)
  float stoneGrid = step(0.06, fract(wp.x * 0.9)) * step(0.06, fract(wp.y * 0.9));
  vec3 pierCol = mix(vec3(0.18, 0.17, 0.15), vec3(0.28, 0.26, 0.22), stoneGrid * (0.88 + 0.12 * rockMacro));

  float rockW = clamp(vMat, 0.0, 1.0);
  float pierW = smoothstep(1.3, 1.85, vMat);
  vec3 albedo = mix(sandDry, rockBase, rockW);
  albedo = mix(albedo, pierCol, pierW);

  // Effet sable/roche mouillé(e) : fort assombrissement riche + teinte froide
  float wetAmount = clamp(max(vWet, smoothstep(0.0, 0.015, vDepth)), 0.0, 1.0);
  if (uMysteryMode > 0.5 && vBed < -0.05 && pierW < 0.5) {
    albedo = mix(albedo, vec3(0.04, 0.09, 0.14), smoothstep(-0.08, -0.45, vBed) * uMysteryMode * (1.0 - rockW * 0.6));
  }
  albedo *= mix(1.0, mix(0.42, 0.48, rockW), wetAmount * (1.0 - pierW * 0.4));

  // Normale enrichie micro-relief (douce sur le sable, finement ciselée sur le cap rocheux)
  vec3 nPert = normalize(vNormal + vec3(g1.x * 0.042 + g2.x * 0.11 * rockW, 0.0, g1.y * 0.042 + g2.y * 0.11 * rockW));
  float ndl = max(0.0, dot(nPert, sun));
  // Contraste lumière/ombre réaliste (ciel frais dans les ombres, soleil doré chaud !)
  vec3 hemi = mix(vec3(0.09, 0.11, 0.14), vec3(0.26, 0.36, 0.50), nPert.y * 0.5 + 0.5);
  vec3 sunCol = mix(vec3(1.55, 1.15, 0.72), vec3(1.45, 1.32, 1.12), smoothstep(0.12, 0.55, sun.y));
  vec3 lit = albedo * (hemi * 0.95 + sunCol * ndl * 1.18);

  // Reflet spéculaire du ciel sur la mince pellicule d'eau laissée sur le sable mouillé !
  // (plus un délicat liseré brillant de va-et-vient / retrait de la nappe sur la plage)
  if (wetAmount > 0.12 && vDepth < 0.055 && pierW < 0.5) {
    vec3 R = reflect(-viewDir, nPert);
    float fres = 0.035 + 0.965 * pow(1.0 - max(0.0, dot(nPert, viewDir)), 4.2);
    vec3 envR = sampleSky(R, sun);
    float sheen = wetAmount * (1.0 - smoothstep(0.015, 0.055, vDepth)) * (0.50 + 0.48 * (1.0 - rockW));
    // Miroir plus net juste au retrait de la langue d'eau (swash film)
    float film = smoothstep(0.25, 0.85, wetAmount) * (1.0 - rockW);
    lit = mix(lit, envR * (0.86 + 0.14 * film), clamp(fres * sheen * 1.18, 0.0, 0.85));
    vec3 H = normalize(sun + viewDir);
    lit += sunCol * pow(max(0.0, dot(nPert, H)), 92.0) * sheen * (0.72 + 0.35 * film);
    // Frange très fine d'écume claire au bord d'avancée/retrait de la nappe
    float swashEdge = smoothstep(0.002, 0.012, vDepth) * (1.0 - smoothstep(0.012, 0.038, vDepth));
    lit = mix(lit, vec3(0.95, 0.97, 0.99), swashEdge * 0.42 * (1.0 - rockW));
  }

  // Caustiques réfractées projetées sur le fond immergé (adaptées d'Evan Wallace, MIT)
  if (vDepth > 0.025 && uMysteryMode < 0.5) {
    vec2 cUV = vUV;
    float c1 = texture(uCausticTex, cUV).r;
    vec2 gc;
    float cn = psrdnoise(wp * 1.25 + vec2(uTime * 0.32, -uTime * 0.24), vec2(0.0), uTime * 0.72, gc);
    // Filets de lumière lumineux façon piscine naturelle
    float filaments = pow(clamp(1.0 - abs(cn), 0.0, 1.0), 4.0);
    float causticBoost = c1 * 2.8 + filaments * 0.42;
    float cMask = smoothstep(0.025, 0.15, vDepth) * exp(-vDepth * 0.42) * (1.0 - pierW);
    lit += vec3(0.95, 0.96, 0.78) * causticBoost * cMask * (0.45 + 0.55 * ndl) * 0.95;
  }

  // Lignes isobathes fines en mode sculpture ou si activées
  if ((uShowContours > 0.5 || uSculptMode > 0.5) && uMysteryMode < 0.5 && vBed < 0.2) {
    float freq = 4.0; // tous les 25 cm
    float line = abs(fract(vBed * freq + 0.5) - 0.5) / max(0.004, fwidth(vBed * freq));
    float major = abs(fract(vBed * 1.0 + 0.5) - 0.5) / max(0.004, fwidth(vBed * 1.0));
    float cLine = (1.0 - smoothstep(0.0, 1.35, line)) * 0.32 + (1.0 - smoothstep(0.0, 1.65, major)) * 0.42;
    vec3 cCol = vBed < -0.02 ? vec3(0.88, 0.97, 1.0) : vec3(0.35, 0.26, 0.18);
    lit = mix(lit, cCol, cLine * mix(0.65, 1.0, uSculptMode));
  }

  // Fines marques de limite maximale atteinte par l'eau (Essai A ambre / Essai B sarcelle)
  if ((uHasRunupA > 0.5 || uHasRunupB > 0.5) && vBed > -0.1 && pierW < 0.5) {
    vec2 ru = texture(uRunupTex, vec2(vUV.x, 0.5)).rg;
    float zA = (ru.r - 0.5) * uWorldSize.y;
    float zB = (ru.g - 0.5) * uWorldSize.y;
    if (uHasRunupA > 0.5 && zA < 10.0) {
      float dA = abs(wp.y - zA);
      lit = mix(lit, vec3(0.95, 0.52, 0.12), (1.0 - smoothstep(0.06, 0.20, dA)) * 0.92);
    }
    if (uHasRunupB > 0.5 && zB < 10.0) {
      float dB = abs(wp.y - zB);
      lit = mix(lit, vec3(0.05, 0.72, 0.68), (1.0 - smoothstep(0.06, 0.20, dB)) * 0.92);
    }
  }

  // Prévisualisation du pinceau de sculpture projeté sur le fond (même sous les reflets !)
  if (uBrushPos.z > 0.05) {
    float d = length(wp - uBrushPos.xy);
    float ring = 1.0 - smoothstep(0.08, 0.24, abs(d - uBrushPos.z));
    float fill = (1.0 - smoothstep(0.0, uBrushPos.z, d)) * 0.12;
    lit = mix(lit, vec3(1.0, 0.92, 0.55), clamp(ring * 0.9 + fill, 0.0, 1.0));
  }

  // Ligne de coupe verticale sur la carte
  if (uShowSlice > 0.5) {
    vec2 ab = uSliceB - uSliceA;
    float l2 = max(1e-4, dot(ab, ab));
    float t = clamp(dot(wp - uSliceA, ab) / l2, 0.0, 1.0);
    float dLine = length(wp - (uSliceA + ab * t));
    lit = mix(lit, vec3(1.0, 0.42, 0.25), (1.0 - smoothstep(0.08, 0.20, dLine)) * 0.95);
  }

  fragColor = vec4(pow(toneMapACES(lit), vec3(1.0 / 2.2)), 1.0);
}
`;

  // ── 4) Shader photoréaliste de la surface de l'eau (réfraction, Beer-Lambert, Fresnel, SSS, écume lace!) ──
  const WATER_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGridUV;

uniform mat4 uVP;
uniform sampler2D uFieldTex; // R=b, G=h, B=eta, A=foam
uniform vec2 uWorldSize;
uniform vec2 uGridTexel;
uniform float uExag;

out vec3 vWorldPos;
out vec3 vPhysNormal;
out vec2 vUV;
out float vDepth;
out float vFoam;
out float vBed;

void main() {
  vUV = aGridUV;
  vec2 xz = (aGridUV - 0.5) * uWorldSize;
  vec4 f = texture(uFieldTex, aGridUV);
  float b = f.r * uExag;
  float h = max(0.0, f.g);
  float eta = f.b * uExag;

  // CRITIQUE : si la cellule est sèche (ex. quai ou rocher), ne JAMAIS hisser le maillage
  // d'eau à la hauteur du mur (sinon rideau vertical turquoise !). On le garde sous le niveau marin.
  float y = h > 0.002 ? eta : -0.025;

  float eL = texture(uFieldTex, aGridUV - vec2(uGridTexel.x, 0.0)).b * uExag;
  float eR = texture(uFieldTex, aGridUV + vec2(uGridTexel.x, 0.0)).b * uExag;
  float eD = texture(uFieldTex, aGridUV - vec2(0.0, uGridTexel.y)).b * uExag;
  float eU = texture(uFieldTex, aGridUV + vec2(0.0, uGridTexel.y)).b * uExag;
  vec2 stepW = 2.0 * uGridTexel * uWorldSize;
  vPhysNormal = normalize(vec3((eL - eR) / stepW.x, 1.0, (eD - eU) / stepW.y));

  vWorldPos = vec3(xz.x, y, xz.y);
  vDepth = h;
  vFoam = f.a;
  vBed = f.r;
  gl_Position = uVP * vec4(vWorldPos, 1.0);
}
`;

  const WATER_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vPhysNormal;
in vec2 vUV;
in float vDepth;
in float vFoam;
in float vBed;

uniform sampler2D uRefractTex; // Rendu Pass 1 (fond + galets + algues + caustiques)
uniform sampler2D uVelTex;     // R=u, G=v, B=breaking, A=wetness
uniform vec2 uResolution;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uSculptMode;
uniform float uMysteryMode;
uniform vec3 uBrushPos;
uniform vec2 uSliceA;
uniform vec2 uSliceB;
uniform float uShowSlice;
uniform float uExag;

out vec4 fragColor;
${PSRDNOISE2_GLSL}
${SKY_GLSL}

uniform float uClarte;
void main() {
  if (vDepth < 0.006) discard;

  vec3 sun = normalize(uSunDir);
  vec3 viewDir = normalize(uCameraPos - vWorldPos);
  vec2 wp = vWorldPos.xz;
  vec4 velData = texture(uVelTex, vUV);
  vec2 flowVel = velData.rg;
  float breaking = velData.b;

  // ── Détails optiques capillaires (psrdnoise advecté par la vraie vitesse du solveur) ──
  // STRICTEMENT séparé du niveau eta(x,z,t) mesuré par les bouées et la coupe !
  vec2 g1, g2;
  vec2 flowShift = flowVel * 0.16 + vec2(0.0, -uTime * 0.25);
  float n1 = psrdnoise(wp * 0.88 + flowShift, vec2(0.0), uTime * 0.45, g1);
  float n2 = psrdnoise(wp * 2.15 - flowVel * 0.09 + vec2(uTime * 0.21, uTime * 0.14), vec2(0.0), -uTime * 0.58, g2);
  float rippleScale = smoothstep(0.015, 0.26, vDepth) * (0.042 + 0.045 * smoothstep(0.0, 0.7, length(flowVel)));
  vec3 capGrad = vec3((g1.x * 0.65 + g2.x * 0.35) * rippleScale, 0.0, (g1.y * 0.65 + g2.y * 0.35) * rippleScale);
  // Accentue très légèrement la lecture des pentes physiques de vague sans changer eta mesuré
  vec3 N = normalize(vec3(vPhysNormal.x * 1.18, vPhysNormal.y, vPhysNormal.z * 1.18) + capGrad);

  // ── Réfraction de Snell vers le fond réel (Pass 1) ──
  vec2 screenUV = gl_FragCoord.xy / uResolution;
  float refractStrength = clamp(vDepth * 0.036, 0.002, 0.06);
  vec2 offset = N.xz * refractStrength;
  vec2 rUV = clamp(screenUV + offset, vec2(0.002), vec2(0.998));
  vec3 bedCol = pow(texture(uRefractTex, rUV).rgb, vec3(2.2));

  // ── Absorption spectrale de Beer-Lambert (linéaire réaliste : turquoise -> émeraude -> saphir !) ──
  float pathLen = vDepth / max(0.28, viewDir.y);
  vec3 sigma = uMysteryMode > 0.5 ? vec3(3.4, 1.55, 0.78) : vec3(1.18, 0.40, 0.21) * mix(3.2, 0.62, uClarte);   // uClarte : 1 = eau limpide du lagon, 0 = eau chargée
  vec3 transmittance = exp(-sigma * pathLen);
  vec3 deepScatter = uMysteryMode > 0.5
    ? vec3(0.018, 0.065, 0.125)
    : mix(vec3(0.020, 0.165, 0.205), vec3(0.008, 0.048, 0.115), smoothstep(0.45, 2.5, vDepth));
  // Légère turbidité sableuse dans la zone de déferlement
  vec3 surfTint = mix(deepScatter, vec3(0.11, 0.26, 0.25), clamp(breaking * 0.9 + vFoam * 0.35, 0.0, 0.68) * (1.0 - smoothstep(0.8, 1.9, vDepth)));
  vec3 refracted = bedCol * transmittance + surfTint * (1.0 - transmittance);

  // ── Diffusion sous la surface (SSS) : crêtes translucides vert-émeraude à contre-jour ! ──
  float slopeSteep = length(vPhysNormal.xz);
  float backLight = pow(clamp(dot(viewDir, -sun + N * 0.52), 0.0, 1.0), 2.5);
  float crestMask = smoothstep(0.032, 0.16, slopeSteep) * smoothstep(-0.02, 0.14, vWorldPos.y / max(0.5, uExag));
  vec3 sssCol = vec3(0.03, 0.58, 0.48) * (backLight * 1.15 + 0.38 * max(0.0, dot(N, sun))) * crestMask * (0.65 + 0.55 * smoothstep(0.12, 1.2, vDepth));
  refracted += sssCol * 0.85;

  // ── Fresnel de Schlick (transparent à la verticale, miroir du ciel à incidence rasante) ──
  float cosTheta = clamp(dot(N, viewDir), 0.0, 1.0);
  float fresnel = 0.025 + 0.975 * pow(1.0 - cosTheta, 4.2);
  fresnel *= mix(1.0, 0.40, uSculptMode);

  vec3 reflDir = reflect(-viewDir, N);
  vec3 reflection = sampleSky(reflDir, sun);

  // Scintillements solaires (glints) fins et lumineux
  vec3 H = normalize(sun + viewDir);
  float specBroad = pow(max(0.0, dot(N, H)), 120.0) * 1.4;
  float specSharp = pow(max(0.0, dot(N, H)), 720.0) * 4.8;
  vec3 sunGlint = vec3(1.0, 0.91, 0.72) * (specBroad + specSharp) * mix(1.0, 0.25, uSculptMode);

  vec3 waterCol = mix(refracted, reflection, fresnel) + sunGlint;

  // ── Écume physique advectée + dentelle procédurale (psrdnoise) qui s'étire et s'éteint ──
  vec2 gf1, gf2;
  vec2 laceCoord = wp * 1.45 - flowVel * 0.20;
  float fn1 = 0.0, fn2 = 0.0;   // dentelle : calculée là seulement où il peut y avoir de l'écume
  if (vFoam > 0.03 || breaking > 0.11 || (vDepth < 0.058 && length(flowVel) > 0.08)) {
    fn1 = psrdnoise(laceCoord, vec2(0.0), uTime * 0.30, gf1);
    fn2 = psrdnoise(laceCoord * 2.9 + vec2(1.4, -0.9), vec2(0.0), -uTime * 0.38, gf2);
  }
  float laceNoise = fn1 * 0.56 + fn2 * 0.44;
  float threads = 1.0 - smoothstep(0.05, 0.29, abs(laceNoise));
  float sheet = smoothstep(0.32, 0.70, vFoam);
  float lace = smoothstep(0.03, 0.38, vFoam) * mix(threads * 0.92, 1.0, sheet);
  float crestFoam = smoothstep(0.11, 0.46, breaking) * (0.68 + 0.32 * smoothstep(-0.2, 0.5, fn2));
  // Fine lèvre d'écume mobile tout au bord de la langue de swash (uniquement si l'eau bouge !)
  float swashLip = (1.0 - smoothstep(0.006, 0.058, vDepth)) * smoothstep(0.08, 0.38, length(flowVel)) * (0.62 + 0.38 * threads);

  float foamTotal = clamp(max(max(lace, crestFoam * 1.0), swashLip * 0.85), 0.0, 1.0);
  float foamLit = 0.58 + 0.42 * max(0.0, dot(vPhysNormal, sun));
  vec3 foamColor = vec3(0.84, 0.89, 0.92) * foamLit;
  waterCol = mix(waterCol, foamColor, foamTotal * 0.92);

  // ── Prévisualisation pinceau & coupe à travers l'eau ──
  if (uBrushPos.z > 0.05) {
    float d = length(wp - uBrushPos.xy);
    float ring = 1.0 - smoothstep(0.09, 0.25, abs(d - uBrushPos.z));
    waterCol = mix(waterCol, vec3(1.0, 0.90, 0.42), ring * 0.88);
  }
  if (uShowSlice > 0.5) {
    vec2 ab = uSliceB - uSliceA;
    float l2 = max(1e-4, dot(ab, ab));
    float t = clamp(dot(wp - uSliceA, ab) / l2, 0.0, 1.0);
    float dLine = length(wp - (uSliceA + ab * t));
    waterCol = mix(waterCol, vec3(1.0, 0.40, 0.22), (1.0 - smoothstep(0.08, 0.19, dLine)) * 0.92);
  }

  // Fondu doux en lame ultra-mince (évite tout bord crénelé sur le sable !)
  float alpha = smoothstep(0.006, 0.026, vDepth);
  waterCol = pow(toneMapACES(waterCol), vec3(1.0 / 2.2));
  fragColor = vec4(waterCol, alpha);
}
`;

  // ── 5) Shader des parois de coupe de la maquette diorama (eau translucide & socle géologique) ──
  const WALL_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aEdge; // x = param [0..1], y = 0 (bas) ou 1 (haut)
layout(location = 1) in vec4 aBord; // début (xz), fin (xz) : une instance par bord
uniform mat4 uVP;
uniform sampler2D uFieldTex;
uniform vec2 uWorldSize;
uniform float uKind; // 0 = socle roche/sable, 1 = tranche d'eau translucide
uniform float uBaseY;
uniform float uExag;

out vec2 vUV;
out float vRelY;
out float vDepth;
out vec3 vWorldPos;

void main() {
  vec2 xz = mix(aBord.xy, aBord.zw, aEdge.x);
  vec2 uv = xz / uWorldSize + 0.5;
  vec4 f = texture(uFieldTex, clamp(uv, 0.001, 0.999));
  float b = f.r * uExag;
  float eta = f.b * uExag;
  float y = 0.0;
  if (uKind < 0.5) {
    y = mix(uBaseY, b, aEdge.y);
  } else {
    y = mix(b, max(b, eta), aEdge.y);
  }
  vUV = uv;
  vRelY = aEdge.y;
  vDepth = f.g;
  vWorldPos = vec3(xz.x, y, xz.y);
  gl_Position = uVP * vec4(vWorldPos, 1.0);
}
`;

  const WALL_FS = `#version 300 es
precision highp float;
in vec2 vUV;
in float vRelY;
in float vDepth;
in vec3 vWorldPos;
uniform float uKind;
out vec4 fragColor;
void main() {
  if (uKind < 0.5) {
    // Coupe géologique nette : strates fines de sable, de calcaire et de roche, arête claire en haut
    float s = sin(vWorldPos.y * 5.2 + vWorldPos.x * 0.14 + vWorldPos.z * 0.11) * 0.5 + 0.5;
    float fin = sin(vWorldPos.y * 23.0 + sin(vWorldPos.x * 0.7 + vWorldPos.z * 0.6) * 0.8) * 0.5 + 0.5;
    vec3 low = vec3(0.16, 0.17, 0.19);
    vec3 mid = vec3(0.34, 0.31, 0.26);
    vec3 top = vec3(0.70, 0.62, 0.48);
    vec3 col = mix(low, mid, smoothstep(0.0, 0.55, vRelY));
    col = mix(col, top, smoothstep(0.72, 1.0, vRelY));
    col *= 0.88 + 0.10 * s + 0.07 * fin;
    col = mix(col, vec3(0.86, 0.80, 0.66), smoothstep(0.985, 1.0, vRelY));   // arête de la coupe
    col *= mix(0.78, 1.0, smoothstep(0.0, 0.25, vRelY));                      // le pied s'enfonce dans l'ombre
    fragColor = vec4(col, 1.0);
  } else {
    if (vDepth < 0.004) discard;
    // Tranche d'eau comme une paroi de verre : plus dense en bas, liseré clair à la surface, filet sombre au fond
    vec3 col = mix(vec3(0.035, 0.20, 0.30), vec3(0.16, 0.58, 0.64), vRelY);
    float rim = smoothstep(0.93, 1.0, vRelY);
    col = mix(col, vec3(0.86, 0.97, 0.98), rim * 0.75);
    col *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.08, vRelY));
    fragColor = vec4(col, mix(0.80, 0.92, rim));
  }
}
`;

  // ── 6) Shader générique objets 3D (quai, barque, bouées, galets secs/mouillés, corde) ──
  const PROP_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aInstPosScale; // xyz = pos, w = scale (ou unused)
layout(location = 3) in vec4 aInstRotTint;  // x = rotY, y = sx, z = sy, w = tint
layout(location = 4) in mat4 aModele;       // quai, barque, amarre, bouées : une instance par pièce
layout(location = 8) in vec4 aCouleur;      // couleur, rugosité

uniform mat4 uVP;
uniform float uUseInstance;

out vec3 vWorldPos;
out vec3 vNormal;
out float vTint;
flat out vec4 vCouleur;

void main() {
  vec4 wp;
  vec3 wn;
  vCouleur = aCouleur;
  if (uUseInstance > 0.5) {
    float c = cos(aInstRotTint.x);
    float s = sin(aInstRotTint.x);
    vec3 sp = aPos * vec3(aInstRotTint.y, aInstRotTint.z, aInstRotTint.y * 0.92);
    vec3 rp = vec3(sp.x * c - sp.z * s, sp.y, sp.x * s + sp.z * c);
    wp = vec4(rp + aInstPosScale.xyz, 1.0);
    vec3 sn = normalize(aNormal / max(vec3(0.05), vec3(aInstRotTint.y, aInstRotTint.z, aInstRotTint.y * 0.92)));
    wn = normalize(vec3(sn.x * c - sn.z * s, sn.y, sn.x * s + sn.z * c));
    vTint = aInstRotTint.w;
  } else {
    wp = aModele * vec4(aPos, 1.0);
    wn = normalize(mat3(aModele) * aNormal);
    vTint = 0.0;
  }
  vWorldPos = wp.xyz;
  vNormal = wn;
  gl_Position = uVP * wp;
}
`;

  const PROP_FS = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
in float vTint;
flat in vec4 vCouleur;

uniform sampler2D uFieldTex;
uniform sampler2D uMatTex;
uniform vec2 uWorldSize;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uIsPebble;    // 1 = galet réagissant au sec/mouillé réel !

out vec4 fragColor;
${PSRDNOISE2_GLSL}
${SKY_GLSL}

void main() {
  vec3 sun = normalize(uSunDir);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCameraPos - vWorldPos);
  vec3 base = vCouleur.rgb;
  float rough = vCouleur.a;

  if (uIsPebble > 0.5) {
    vec2 uv = clamp(vWorldPos.xz / uWorldSize + 0.5, 0.002, 0.998);
    float h = texture(uFieldTex, uv).g;
    float wet = max(texture(uMatTex, uv).g, smoothstep(0.0, 0.015, h));
    // Palette galet naturel LINÉAIRE PBR : gris ardoise, ocre chaud, basalte sombre
    vec3 p1 = vec3(0.26, 0.25, 0.23);
    vec3 p2 = vec3(0.36, 0.28, 0.20);
    vec3 p3 = vec3(0.14, 0.15, 0.17);
    base = vTint < 0.5 ? mix(p1, p2, vTint * 2.0) : mix(p2, p3, (vTint - 0.5) * 2.0);
    // Galet mouillé = beaucoup plus sombre, saturé et brillant miroir !
    base *= mix(1.0, 0.34, wet);
    rough = mix(0.84, 0.10, wet);
  }

  float ndl = max(0.0, dot(N, sun));
  vec3 hemi = mix(vec3(0.09, 0.11, 0.14), vec3(0.28, 0.38, 0.52), N.y * 0.5 + 0.5);
  vec3 sunCol = mix(vec3(1.5, 1.12, 0.72), vec3(1.4, 1.28, 1.08), smoothstep(0.12, 0.55, sun.y));
  vec3 lit = base * (hemi * 0.95 + sunCol * ndl * 1.15);

  vec3 H = normalize(sun + V);
  float shin = mix(140.0, 8.0, rough);
  float spec = pow(max(0.0, dot(N, H)), shin) * (1.0 - rough) * 0.85;
  float fres = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(N, V)), 4.5);
  vec3 env = sampleSky(reflect(-V, N), sun);
  lit = mix(lit, env, fres * (1.0 - rough) * 0.55) + sunCol * spec;

  fragColor = vec4(pow(toneMapACES(lit), vec3(1.0 / 2.2)), 1.0);
}
`;

  // ── 7) Shader herbier marin (posidonie / laminaires) — incliné par la vraie vitesse (u,v) ! ──
  const KELP_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aBlade; // x = [-0.5..0.5], y = [0..1]
layout(location = 1) in vec4 aSite;  // x, y(b), z, height
layout(location = 2) in float aPhase;

uniform mat4 uVP;
uniform sampler2D uVelTex;  // R=u, G=v
uniform vec2 uWorldSize;
uniform float uTime;
uniform float uExag;

out float vFrac;
out float vSpeed;

void main() {
  vec2 uv = clamp(aSite.xz / uWorldSize + 0.5, 0.002, 0.998);
  vec2 vel = texture(uVelTex, uv).rg;
  float spd = length(vel);
  float flex = aBlade.y * aBlade.y;

  // Les feuilles se couchent nettement dans la direction du courant de fond (AVANT la crête !)
  vec2 bend = vel * 0.85 * aSite.w * flex;
  // Petite oscillation souple naturelle
  float sway = sin(uTime * 1.9 + aPhase + aBlade.y * 2.5) * 0.06 * flex;
  vec2 side = vec2(cos(aPhase), sin(aPhase));
  vec3 p = vec3(
    aSite.x + side.x * aBlade.x * 0.14 + bend.x + sway * side.y,
    aSite.y * uExag + aBlade.y * aSite.w * max(0.32, 1.0 - min(0.62, spd * 0.38)) * uExag,
    aSite.z + side.y * aBlade.x * 0.14 + bend.y - sway * side.x
  );
  vFrac = aBlade.y;
  vSpeed = spd;
  gl_Position = uVP * vec4(p, 1.0);
}
`;

  const KELP_FS = `#version 300 es
precision highp float;
in float vFrac;
in float vSpeed;
out vec4 fragColor;
void main() {
  vec3 rootCol = vec3(0.025, 0.068, 0.032);
  vec3 tipCol = mix(vec3(0.055, 0.145, 0.052), vec3(0.11, 0.24, 0.08), clamp(vSpeed * 0.6, 0.0, 1.0));
  vec3 col = mix(rootCol, tipCol, vFrac);
  fragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}
`;

  // ── 8) Plan de coupe translucide flottant dans la scène 3D ──
  const SLICE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad; // x=[0..1], y=[0..1]
uniform mat4 uVP;
uniform vec2 uSliceA;
uniform vec2 uSliceB;
out vec2 vQ;
void main() {
  vQ = aQuad;
  vec2 xz = mix(uSliceA, uSliceB, aQuad.x);
  float y = mix(-3.6, 2.2, aQuad.y);
  gl_Position = uVP * vec4(xz.x, y, xz.y, 1.0);
}
`;

  const SLICE_FS = `#version 300 es
precision highp float;
in vec2 vQ;
out vec4 fragColor;
void main() {
  float edge = step(0.985, vQ.x) + step(vQ.x, 0.015) + step(0.985, vQ.y);
  vec3 col = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.72, 0.55), clamp(edge, 0.0, 1.0));
  float alpha = edge > 0.5 ? 0.85 : 0.14;
  fragColor = vec4(col, alpha);
}
`;

  root.LEauShaders = {
    CAUSTICS_VS, CAUSTICS_FS,
    SKY_VS, SKY_FS,
    TERRAIN_VS, TERRAIN_FS,
    WATER_VS, WATER_FS,
    WALL_VS, WALL_FS,
    PROP_VS, PROP_FS,
    KELP_VS, KELP_FS,
    SLICE_VS, SLICE_FS
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
