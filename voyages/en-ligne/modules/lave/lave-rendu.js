/* Voyages — briques/lave · rendu WebGL2 de la lampe
 *
 * Six passes, chacune un triangle plein écran :
 *   1. CIRE   : la cire (champ 3D envoyé par le noyau) parcourue par rayons dans le volume, vue à travers
 *               le verre de la lampe (fuseau effilé, léger effet de loupe du cylindre de liquide).
 *   2. NET    : profondeur de champ (bokeh en spirale, en une passe) sur l'image de la cire.
 *   3. LAMPE  : la scène entière, calculée sans maillage : socle et chapeau en métal tourné (surfaces de
 *               révolution résolues par pixel), verre et reflets, mur et table éclairés par la lampe,
 *               reflet de la lampe dans le vernis de la table.
 *   4–5. HALO : bloom descendant puis montant (le filtre de Jorge Jimenez).
 *   6. FILM   : exposition, courbe ACES (ajustement de Stephen Hill), vignettage, grain, tramage.
 * Vue « chaleur » : les particules elles-mêmes, colorées par leur température (couche désignée).
 * [Voyages] Scènes sans lampe (nappe, boule, psyché) : CIRE lit la cuve de face (uMode), éclairée d'en bas
 * ou par un cœur au centre, et la passe VIDE remplace LAMPE (fond noir ; pour la psyché, fond de projecteur
 * à huile, onde du doigt et reflets en trois). CIRE saute les colonnes sans cire (masque envoyé par le noyau).
 *
 * Origine : passes 1, 2, 4, 5, 6 et la vue « chaleur » reprises de @cesarvenzac/lava 1.0.0
 * (dist/shaders.js et gl.js, MIT, (c) 2026 César Venzac) ; la projection de la cuve dans un verre effilé
 * vient de la version V5 (« Lueur ») ; le profil de lampe Astro (socle en sablier, verre effilé, chapeau
 * conique) reprend les cotes de la version V4. La passe 3 (lampe et pièce procédurales) est écrite ici, comme
 * la passe VIDE et les modes de CIRE (le fond à bandes, l'onde, le kaléidoscope et la teinte en cosinus
 * reprennent des idées de la version V4, réécrites).
 */
(function () {
  'use strict';

  /* ───────── géométrie de la lampe (unités du monde : la table est à y = 0) ───────── */
  // Mêmes formules en JS (pointage, repli 2D) et en GLSL (rendu).
  const G = {
    baseTop: 0.905, glass0: 0.88, glass1: 2.5, fluid0: 0.915, fluid1: 2.435, cap0: 2.485, cap1: 2.95,
    eye: 1.6, tilt: 0.1, W: 0.4,
  };
  const sq = (x) => x * x;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  G.baseR = (y) => {
    const lower = 0.415 + (0.214 - 0.415) * clamp(y / 0.6, 0, 1);
    const upper = 0.214 + (0.391 - 0.214) * clamp((y - 0.6) / 0.305, 0, 1);
    let r = lower + (upper - lower) * smooth(0.555, 0.645, y);
    r += 0.0048 * Math.exp(-sq((y - 0.016) * 75)) + 0.0052 * Math.exp(-sq((y - 0.892) * 85)) - 0.0022 * Math.exp(-sq((y - 0.6) * 110));
    return r;
  };
  G.glassR = (y) => {
    const t = clamp((y - 0.88) / 1.62, 0, 1);
    return 0.376 * (1 - t) + 0.228 * t + 0.042 * Math.sin(Math.pow(Math.max(t, 1e-4), 0.58) * Math.PI) - 0.018 * Math.pow(1 - t, 7);
  };
  G.glassIR = (y) => {
    const t = clamp((y - 0.88) / 1.62, 0, 1);
    return Math.max(0.08, G.glassR(y) - (0.025 * (1 - t) + 0.021 * t + 0.006 * Math.pow(1 - t, 4)));
  };
  G.capR = (y) => { const t = clamp((y - 2.485) / 0.465, 0, 1); return 0.237 + (0.168 - 0.237) * t + 0.0036 * Math.exp(-sq(t * 24)); };
  // largeur intérieure la plus grande (pour la boîte de l'image de cire)
  G.irMax = 0; for (let y = G.fluid0; y <= G.fluid1; y += 0.005) G.irMax = Math.max(G.irMax, G.glassIR(y));
  // loupe du cylindre de liquide : position apparente u (bord à ±1) → position dans la cuve s
  G.loupe = (u) => u * (0.85 + 0.15 * u * u);
  G.loupeInv = (s) => { let u = s; for (let i = 0; i < 4; i++) u -= (0.85 * u + 0.15 * u * u * u - s) / (0.85 + 0.45 * u * u); return u; };
  // point du monde (axe, hauteur) → cuve de la simulation (x ∈ [0, W], y ∈ [0, 1]) ; null hors du liquide
  G.versCuve = (X, Y) => {
    if (Y < G.fluid0 || Y > G.fluid1) return null;
    const u = X / G.glassIR(Y);
    if (Math.abs(u) > 1) return null;
    return { x: G.W * (0.5 + 0.5 * G.loupe(u)), y: (Y - G.fluid0) / (G.fluid1 - G.fluid0) };
  };

  const GLSL_GEO = `
const float BASE_TOP = 0.905, GLASS0 = 0.88, GLASS1 = 2.5, FLUID0 = 0.915, FLUID1 = 2.435, CAP0 = 2.485, CAP1 = 2.95;
float sq(float x) { return x * x; }
float baseR(float y) {
  float lower = mix(0.415, 0.214, clamp(y / 0.6, 0.0, 1.0));
  float upper = mix(0.214, 0.391, clamp((y - 0.6) / 0.305, 0.0, 1.0));
  float r = mix(lower, upper, smoothstep(0.555, 0.645, y));
  r += 0.0048 * exp(-sq((y - 0.016) * 75.0)) + 0.0052 * exp(-sq((y - 0.892) * 85.0)) - 0.0022 * exp(-sq((y - 0.6) * 110.0));
  return r;
}
float glassR(float y) {
  float t = clamp((y - 0.88) / 1.62, 0.0, 1.0);
  return mix(0.376, 0.228, t) + 0.042 * sin(pow(max(t, 1e-4), 0.58) * 3.14159265) - 0.018 * pow(1.0 - t, 7.0);
}
float glassIR(float y) {
  float t = clamp((y - 0.88) / 1.62, 0.0, 1.0);
  return max(0.08, glassR(y) - (mix(0.025, 0.021, t) + 0.006 * pow(abs(1.0 - t), 4.0)));
}
float capR(float y) { float t = clamp((y - 2.485) / 0.465, 0.0, 1.0); return mix(0.237, 0.168, t) + 0.0036 * exp(-sq(t * 24.0)); }
float loupe(float u) { return u * (0.85 + 0.15 * u * u); }
`;

  // [Voyages] psyché : palette en cosinus (méthode d'Inigo Quilez), calme (ambre, magenta, violet) puis
  // vive (tout l'arc-en-ciel) selon l'intensité ; donnée en sRGB, rendue linéaire
  const GLSL_TEINTE = `
vec3 teinte(float t, float I) {
  vec3 calme = vec3(0.65, 0.35, 0.55) + vec3(0.3, 0.2, 0.3) * cos(6.2831853 * (t + vec3(0.0, 0.25, 0.6)));
  vec3 vif = vec3(0.5) + vec3(0.5) * cos(6.2831853 * (t + vec3(0.0, 0.333, 0.667)));
  return pow(clamp(mix(calme, vif, smoothstep(0.35, 0.95, I)), 0.0, 1.0), vec3(2.2));
}
`;

  /* ───────── shaders ───────── */
  const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  // 1. la cire (amont : SCENE, uEye = 0, à travers une longue focale) ; seule l'entrée change :
  //    chaque pixel est un point du verre, ramené dans la cuve par la projection effilée.
  const CIRE = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D uWax;
uniform sampler3D uWaxB;
uniform sampler3D uHeat;
uniform sampler3D uHeatB;
uniform float uBlend;
uniform vec3 uBox;
uniform vec4 uMap;        // pixel de l'image de cire → monde : X = x + px·z, Y = y + py·w
uniform float uCell;
uniform float uUnit;
uniform float uCoils[4];
uniform int uCoilCount;
uniform float uSpread;
uniform vec3 uWaxC;
uniform vec3 uHot;
uniform vec3 uLiquid;
uniform vec3 uLight;
uniform float uGlow;
uniform float uGloss;
uniform float uHaze;
uniform float uHeatAmt;
uniform float uOn;
uniform int uMode;        // [Voyages] 0 lampe (à travers le verre), 1 nappe, 2 boule, 3 psyché (la cuve vue de face, sans verre)
uniform vec3 uCentre;     // boule, psyché : le centre (cœur chaud, tourbillon)
uniform vec4 uTrip;       // psyché : intensité, miroir, teinte, torsion
uniform vec4 uWave;       // psyché : onde du doigt (x, y, âge, énergie)
uniform sampler2D uCol;   // [Voyages] la colonne : le plus plein le long de la profondeur (deux derniers champs)
uniform sampler2D uColB;
out vec4 outScene;
${GLSL_GEO}
${GLSL_TEINTE}
const float FAR = -4.0;
float waxAt(vec3 p) {
  vec3 t = p / uBox;
  float glass = smoothstep(0.0, 3.0 * uCell, p.z) * smoothstep(0.0, 3.0 * uCell, uBox.z - p.z);
  return mix(texture(uWax, t).r, texture(uWaxB, t).r, uBlend) * glass;
}
float heatAt(vec3 p) { vec3 t = p / uBox; return 20.0 + 50.0 * mix(texture(uHeat, t).r, texture(uHeatB, t).r, uBlend); }
float overCoils(float x) {
  float most = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uCoilCount) break;
    float mid = (x - uCoils[i]) / uSpread;
    most = max(most, exp(-mid * mid * 6.0));
  }
  return most;
}
vec3 liquid(vec2 q) {
  // [Voyages] sans verre : le noir, avec la lueur du lit chaud sous la nappe ou du cœur de la boule
  if (uMode == 1) return uLight * 0.3 * exp(-q.y * 7.0) * uOn;
  if (uMode == 2) { vec2 d = q - uCentre.xy; return uLight * 0.55 * exp(-dot(d, d) / 0.012) * uOn; }
  if (uMode == 3) return vec3(0.0);
  float up = clamp(q.y / uBox.y, 0.0, 1.0);
  float rise = exp(-up * up * 3.0);
  return uLiquid + uLight * rise * (0.55 + 0.45 * overCoils(q.x)) * 0.85 * uOn;
}
vec3 normalAt(vec3 p) {
  float e = uCell * 0.75;
  vec3 g = vec3(waxAt(p + vec3(e, 0, 0)) - waxAt(p - vec3(e, 0, 0)), waxAt(p + vec3(0, e, 0)) - waxAt(p - vec3(0, e, 0)), waxAt(p + vec3(0, 0, e)) - waxAt(p - vec3(0, 0, e)));
  return -normalize(g + 1e-6);
}
vec3 shade(vec3 p, vec3 V) {
  vec3 N = normalAt(p);
  float ndv = clamp(dot(N, -V), 0.0, 1.0);
  float up = p.y / uBox.y;
  float bulb = exp(-clamp(up, 0.0, 1.5) * 2.2) * (0.78 + 0.22 * overCoils(p.x)) * uOn;
  // [Voyages] d'où vient la lumière : d'en bas (lampe, nappe), du centre (boule, psyché)
  vec3 Ld = vec3(0.0, -1.0, 0.0);
  float reachL = 1e3;
  vec3 WX = uWaxC, HT = uHot, LT = uLight;
  float dye = 0.0;
  if (uMode >= 2) {
    vec3 toC = uCentre - p;
    float dc = length(toC);
    Ld = toC / max(dc, 1e-4);
    reachL = dc;
    bulb = exp(-max(dc - 0.05, 0.0) * (uMode == 2 ? 4.5 : 2.6)) * uOn;
  }
  if (uMode == 3) {
    // psyché : la teinte de chaque goutte (portée par le champ de température), qui dérive avec l'ambiance ;
    // l'onde lancée par le doigt la fait tourner au passage
    float dW = length(p.xy - uWave.xy);
    float wave = exp(-sq((dW - uWave.z * 0.2) * 14.0)) * uWave.w * exp(-uWave.z * 0.35);
    dye = (heatAt(p) - 20.0) / 50.0;
    float ph = uTrip.z + dye * 0.8 + wave * 0.5;
    WX = teinte(ph, uTrip.x);
    HT = teinte(ph + 0.12, uTrip.x) * 1.3 + 0.04;
    LT = HT * 0.3;
  }
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float below = 0.0, seen = 0.0;
  float down = 0.08 * uUnit / 4.0, back = 0.06 * uUnit / 4.0;
  for (int i = 0; i < 4; i++) {
    float k = float(i) + 0.5 + jit;
    below += waxAt(p + Ld * min(k * down, reachL));
    seen += waxAt(p + V * (k * back / -V.z));
  }
  if (uMode >= 2) {
    // [Voyages] la lumière du cœur traverse toute la cire qui l'en sépare : épaisseur mesurée sur le trajet
    // entier (quatre lectures), ramenée à l'échelle des quatre lectures proches de la lampe
    float th = 0.0;
    for (int i = 0; i < 4; i++) th += waxAt(p + Ld * reachL * ((float(i) + 0.5 + jit) / 4.5));
    below = th * reachL / 4.0 / down * 0.17;
    bulb *= uMode == 2 ? 1.5 : 0.8;
  }
  float E = bulb * exp(-below * 0.36);
  float thin = exp(-seen * 0.45);
  float facing = clamp((dot(N, normalize(Ld + vec3(0.0, 0.0, 0.3))) + 0.6) / 1.6, 0.0, 1.0);
  // [Voyages] source au cœur de la cire : la face qui s'en détourne laisse sortir la lumière transmise,
  // celle qui s'y tourne (un lobe parti au loin) la reçoit directement
  if (uMode >= 2) facing = clamp((abs(dot(N, Ld)) * 0.8 + 0.2 * N.z + 0.4) / 1.4, 0.0, 1.0);
  float o = 0.0, w = 0.5;
  for (int i = 1; i <= 3; i++) {
    float h = float(i) * 0.028 * uUnit;
    o += w * clamp(waxAt(p + N * h) * 2.0 - 0.5, 0.0, 1.0);
    w *= 0.6;
  }
  float ao = clamp(1.0 - 0.75 * o, 0.0, 1.0);
  float T = heatAt(p);
  float hot = smoothstep(50.0, 57.0, T) * uHeatAmt;
  float cold = smoothstep(48.0, 40.0, T) * uHeatAmt;
  vec3 deep = WX * WX * 0.85;
  float fill = bulb * exp(-below * 0.18);
  float rim = 0.3 + 0.7 * facing;
  vec3 body = mix(deep, WX, clamp(fill * 1.6 + 0.2, 0.0, 1.0));
  body = mix(body, HT, clamp(E * (0.35 * thin + 0.7 * pow(abs(1.0 - ndv), 2.0)) * rim + 0.25 * fill, 0.0, 1.0));
  body = mix(body, HT, 0.3 * hot);
  body *= 1.0 - 0.35 * cold;
  vec3 c = body * (0.07 + mix(E, fill, 0.5) * (0.45 + 1.9 * facing) * 2.3 * uGlow) * ao;
  c += HT * hot * hot * (0.12 + 0.2 * thin) * (0.5 + E) * ao;
  c += body * LT * 0.45 * ao * (0.35 + 0.65 * uOn);
  c += LT * pow(1.0 - ndv, 3.0) * 0.3 * rim * ao * uOn;
  vec3 R = reflect(V, N);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  c += LT * (0.4 * clamp(-R.y, 0.0, 1.0) + 0.06) * fres * uGloss * ao * (0.3 + 0.7 * uOn);
  // psyché : un film irisé sur les bords, dont la couleur tourne avec l'angle et l'épaisseur
  if (uMode == 3) c += teinte(uTrip.z + (1.0 - ndv) * (0.4 + 0.5 * uTrip.x) + dye * 0.3 + (1.0 - thin) * 0.2 + 0.35, uTrip.x) * pow(1.0 - ndv, 2.5) * (0.35 + 0.45 * uTrip.x) * ao;
  return c;
}
void main() {
  vec2 w = uMap.xy + gl_FragCoord.xy * uMap.zw;
  vec2 q;
  vec3 back;
  if (uMode == 0) {
    float ir = glassIR(w.y);
    float u = w.x / ir;
    float yt = (w.y - FLUID0) / (FLUID1 - FLUID0);
    // [Voyages] la cuve vue à travers le verre : effilée avec lui, et un peu grossie au centre (loupe)
    q = vec2(uBox.x * (0.5 + 0.5 * loupe(clamp(u, -1.0, 1.0))), yt * uBox.y);
    back = liquid(q);
    if (abs(u) > 1.02 || yt < -0.01 || yt > 1.01) { outScene = vec4(back, FAR); return; }
    q = clamp(q, vec2(0.0), uBox.xy);
  } else {
    // [Voyages] les autres scènes : la cuve elle-même, vue de face
    q = w;
    back = liquid(q);
    if (q.x < 0.0 || q.y < 0.0 || q.x > uBox.x || q.y > uBox.y) { outScene = vec4(back, FAR); return; }
  }
  // [Voyages] pas de cire dans toute la profondeur sous ce pixel (colonne élargie d'une cellule, prudente) :
  // la marche ne trouverait rien ; on s'épargne ses 50 à 100 lectures
  vec2 ct = q / uBox.xy;
  if (max(texture(uCol, ct).r, texture(uColB, ct).r) < 0.3) { outScene = vec4(back, FAR); return; }
  vec3 V = vec3(0.0, 0.0, -1.0);
  float step_ = 0.5 * uCell;
  float z = uBox.z - 0.5 * uCell;
  float prev = waxAt(vec3(q, z));
  float most = prev;
  bool hit = prev >= 0.5;
  float zh = z;
  for (int i = 0; i < 400; i++) {
    if (hit || z < 0.5 * uCell) break;
    float zn = z - step_;
    float now = waxAt(vec3(q, zn));
    most = max(most, now);
    if (now >= 0.5) { zh = zn + step_ * (now - 0.5) / max(now - prev, 1e-4); hit = true; break; }
    prev = now;
    z = zn;
  }
  float cover = hit ? 1.0 : smoothstep(0.3, 0.5, most);
  if (cover <= 0.0) { outScene = vec4(back, FAR); return; }
  if (!hit) {
    zh = uBox.z;
    float best = -1.0;
    for (float t = uBox.z - 0.5 * uCell; t > 0.0; t -= uCell) {
      float v = waxAt(vec3(q, t));
      if (v > best) { best = v; zh = t; }
    }
  }
  vec3 p = vec3(q, zh);
  vec3 c = shade(p, V);
  float depth = (p.z - 0.5 * uBox.z) / uUnit;
  c = mix(back, c, exp(-max(-depth, 0.0) * 2.2 * uHaze));
  outScene = vec4(mix(back, c, cover), cover > 0.5 ? depth : FAR);
}`;

  // 2. profondeur de champ (amont : FOCUS)
  const NET = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uTexel;
uniform float uFocus;
uniform float uAperture;
uniform float uMost;
uniform float uStride;
out vec4 outColour;
float blurAt(float z) { return min(abs(z - uFocus) * uAperture, uMost); }
void main() {
  vec2 uv = gl_FragCoord.xy * uTexel;
  vec4 centre = texture(uScene, uv);
  float centreBlur = blurAt(centre.a);
  vec3 sum = min(centre.rgb, vec3(4.0));
  float count = 1.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float radius = uStride * (0.6 + 0.4 * turn);
  float angle = turn * 6.2831853;
  for (int i = 0; i < 90; i++) {
    if (radius >= uMost) break;
    vec4 s = texture(uScene, uv + vec2(cos(angle), sin(angle)) * uTexel * radius);
    s.rgb = min(s.rgb, vec3(4.0));
    float b = blurAt(s.a);
    if (s.a < centre.a) b = min(b, centreBlur * 2.0);
    float m = smoothstep(radius - 0.5, radius + 0.5, b);
    sum += mix(sum / count, s.rgb, m);
    count += 1.0;
    angle += 2.39996323;
    radius += uStride / radius;
  }
  outColour = vec4(sum / count, centre.a);
}`;

  // 3. la lampe et la pièce (Voyages)
  const LAMPE = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWaxImg;
uniform vec4 uWaxBox;     // boîte de l'image de cire dans le monde : x0, y0, x1, y1
uniform vec2 uOrigin;     // pixel du pied de la lampe (axe, table)
uniform float uScale;     // pixels par unité du monde
uniform float uEye;
uniform float uTilt;
uniform vec3 uWaxC;
uniform vec3 uHot;
uniform vec3 uLight;
uniform vec3 uLiquid;
uniform vec3 uMetal;
uniform vec3 uWall;
uniform vec3 uWood;
uniform vec3 uPlain;      // fond sans décor
uniform float uDecor;
uniform float uOn;
uniform float uGlowAmt;
uniform float uTime;
out vec4 outColour;
${GLSL_GEO}
float tiltAt(float y) { return uTilt * (uEye - y); }
// hachage entier PCG (Jarzynski et Olano 2020), le même que le moteur de Fascinations : robuste loin de l'origine
uint pcgU(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float alea(vec2 p) { uvec2 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y))) * (1.0 / 4294967296.0); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(alea(i), alea(i + vec2(1, 0)), u.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), u.x), u.y); }
float prof(int k, float y) { return k == 0 ? baseR(y) : (k == 1 ? glassR(y) : capR(y)); }
// le point de la face avant d'un solide de révolution vu sous ce pixel : y sur la surface, z vers l'œil,
// et sa couverture (bord adouci d'un pixel)
vec3 front(int k, float X, float Ys, float y0, float y1, float px) {
  float y = Ys;
  for (int i = 0; i < 4; i++) {
    float R = prof(k, clamp(y, y0, y1));
    y = Ys + sqrt(max(R * R - X * X, 0.0)) * tiltAt(y);
  }
  float R = prof(k, clamp(y, y0, y1));
  float z = sqrt(max(R * R - X * X, 0.0));
  float cov = clamp((R - abs(X)) / px + 0.5, 0.0, 1.0) * clamp((y - y0) / px + 0.5, 0.0, 1.0) * clamp((y1 - y) / px + 0.5, 0.0, 1.0);
  return vec3(y, z, cov);
}
vec3 normalOf(int k, float X, float y, float z) {
  float R = prof(k, y);
  float dR = (prof(k, y + 0.004) - prof(k, y - 0.004)) / 0.008;
  return normalize(vec3(X / R, -dR, z / R));
}
// la pièce vue en reflet : sombre, une fenêtre de crépuscule à gauche, la table, et la lueur de la lampe
vec3 env(vec3 R, float glowUp, float glowDown) {
  vec3 c = uWall * (0.5 + 0.5 * clamp(R.y + 0.5, 0.0, 1.0));
  float band = smoothstep(0.32, 0.0, abs(R.x + 0.86)) * smoothstep(-0.25, 0.25, R.y) * smoothstep(0.95, 0.55, R.y);
  c += vec3(0.62, 0.68, 0.85) * 0.42 * band;
  c += vec3(1.0, 0.72, 0.48) * 0.10 * smoothstep(0.3, 0.0, abs(R.x - 0.72)) * smoothstep(-0.3, 0.3, R.y);
  c = mix(c, uWood * 0.35, smoothstep(0.0, -0.25, R.y));
  vec3 glow = (uLight * 1.6 + uHot * 0.35) * uOn * uGlowAmt;
  c += glow * glowUp * smoothstep(0.05, 0.85, R.y);
  c += glow * 0.6 * glowDown * smoothstep(-0.05, -0.8, R.y);
  return c;
}
vec3 waxImage(float X, float Y) {
  vec2 uv = (vec2(X, Y) - uWaxBox.xy) / (uWaxBox.zw - uWaxBox.xy);
  return texture(uWaxImg, uv).rgb;
}
// l'intérieur du verre (liquide et cire) à la hauteur Y, position apparente u
vec3 inside(float X, float Y) {
  float ir = glassIR(Y);
  float u = clamp(X / ir, -1.0, 1.0);
  vec3 c = waxImage(clamp(X, -ir * 0.995, ir * 0.995), clamp(Y, FLUID0, FLUID1));
  // le liquide absorbe davantage sur les bords (trajet plus long) ; la lumière monte de l'ampoule
  c *= mix(1.0, 0.62, pow(abs(u), 3.0));
  return c;
}
vec3 metal(int k, float X, float y, float z) {
  vec3 N = normalOf(k, X, y, z);
  vec3 V = normalize(vec3(0.0, tiltAt(y), 1.0));
  vec3 R = reflect(-V, N);
  float glowUp = k == 0 ? smoothstep(0.55, 0.9, y) * 0.55 + 0.1 : 0.0;
  float glowDown = k == 2 ? (1.0 - smoothstep(CAP0, CAP0 + 0.18, y)) * 1.2 + 0.1 : 0.15;
  vec3 e = env(R, glowUp, glowDown);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  vec3 F = uMetal + (1.0 - uMetal) * pow(1.0 - ndv, 5.0);
  // métal tourné : fines stries horizontales, à peine
  float lathe = 0.94 + 0.06 * vnoise(vec2(y * 900.0, 0.5));
  vec3 c = F * e * lathe;
  // lumière directe de la lampe : le haut du socle et le bas du chapeau reçoivent celle du verre
  vec3 glow = (uLight * 1.2 + uHot * 0.3) * uOn * uGlowAmt;
  if (k == 0) c += glow * uMetal * 0.10 * smoothstep(0.7, 0.905, y) * clamp(N.y + 0.3, 0.0, 1.0);
  if (k == 2) c += glow * uMetal * 0.30 * (1.0 - smoothstep(CAP0, CAP0 + 0.12, y)) * clamp(-N.y + 0.7, 0.0, 1.0);
  // contact avec la table
  if (k == 0) c *= mix(0.55, 1.0, smoothstep(0.0, 0.05, y));
  return c;
}
vec3 glass(float X, float Ys, float y, float z) {
  float ir = glassIR(y), r = glassR(y);
  vec3 N = normalOf(1, X, y, z);
  vec3 V = normalize(vec3(0.0, tiltAt(y), 1.0));
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  vec3 c;
  float Y = Ys; // hauteur dans le plan de l'axe : là où l'image de cire est calculée
  if (Y > FLUID1) {
    // la bulle d'air sous le chapeau, et le ménisque
    c = inside(X, FLUID1) * 0.18 + uLight * 0.05 * uOn;
    c += (uHot * 0.5 + uLight) * 0.6 * uOn * exp(-abs(Y - FLUID1) * 900.0 / max(uScale * 0.02, 1.0)) * smoothstep(1.0, 0.6, abs(X) / ir);
  } else if (abs(X) < ir) {
    c = inside(X, max(Y, FLUID0));
  } else {
    // l'épaisseur du verre : la lumière du liquide y est réfractée vers le bord, plus sombre
    c = inside(sign(X) * ir * 0.97, max(Y, FLUID0)) * 0.45;
  }
  // bord du verre : un liseré clair (réfraction rasante) puis sombre
  float edge = (r - abs(X)) * uScale;
  c += (uLight + uHot * 0.4) * 0.35 * uOn * exp(-edge * 0.9);
  c *= mix(1.0, 0.75, exp(-edge * 0.35));
  vec3 R = reflect(-V, N);
  c = c * (1.0 - fres) + env(R, 0.0, 0.0) * fres * 1.2;
  // reflets de la fenêtre sur le verre : une bande large et douce à gauche, un fil à droite
  float u = X / r;
  float along = smoothstep(GLASS0 + 0.08, GLASS0 + 0.35, y) * smoothstep(GLASS1, GLASS1 - 0.3, y);
  c += vec3(0.75, 0.8, 0.95) * (0.10 * exp(-sq((u + 0.64) / 0.09)) + 0.05 * exp(-sq((u - 0.8) / 0.035))) * along;
  return c;
}
// la lampe sous ce pixel : couleur prémultipliée et couverture (les trois solides, du plus loin au plus proche)
vec4 lampAt(float X, float Ys, float px) {
  if (abs(X) > 0.45 || Ys < -0.1 || Ys > 3.1) return vec4(0.0);
  vec3 h0 = front(0, X, Ys, 0.0, BASE_TOP, px);
  vec3 h1 = front(1, X, Ys, GLASS0, GLASS1, px);
  vec3 h2 = front(2, X, Ys, CAP0, CAP1, px);
  vec4 acc = vec4(0.0);
  // tri de trois par profondeur (z croissant : le plus loin d'abord)
  vec3 H[3]; H[0] = h0; H[1] = h1; H[2] = h2;
  int K[3]; K[0] = 0; K[1] = 1; K[2] = 2;
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) {
    if (j < 2 - i && H[j].y > H[j + 1].y) { vec3 t = H[j]; H[j] = H[j + 1]; H[j + 1] = t; int u = K[j]; K[j] = K[j + 1]; K[j + 1] = u; }
  }
  for (int i = 0; i < 3; i++) {
    vec3 h = H[i];
    if (h.z <= 0.0) continue;
    int k = K[i];
    vec3 c = k == 1 ? glass(X, Ys, h.x, h.y) : metal(k, X, h.x, h.y);
    acc.rgb = acc.rgb * (1.0 - h.z) + c * h.z;
    acc.a = acc.a * (1.0 - h.z) + h.z;
  }
  return acc;
}
void main() {
  float px = 1.0 / uScale;
  vec2 w = (gl_FragCoord.xy - uOrigin) * px;
  float X = w.x, Ys = w.y;
  vec3 bg;
  vec2 gc = vec2(0.0, 1.55);
  vec2 dg = (w - gc) / vec2(1.1, 1.5);
  float halo = 1.0 / (1.0 + dot(dg, dg) * 5.0);
  vec3 lampLight = (uLight * 0.9 + uHot * 0.15 + uWaxC * 0.12) * uOn * uGlowAmt;
  float horizon = 0.3;
  if (uDecor > 0.5) {
    if (Ys > horizon) {
      // le mur : sombre, un enduit à peine visible, éclairé par la lampe
      float plaster = 0.9 + 0.1 * vnoise(w * 40.0) * vnoise(w * 7.0 + 3.0);
      bg = uWall * (0.45 + 0.55 * smoothstep(4.0, -0.5, Ys)) * plaster + lampLight * halo * 0.22;
      bg *= 1.0 - 0.35 * smoothstep(horizon + 0.1, horizon, Ys);
    } else {
      // la table, en bois sombre verni : éclairée près du pied, et la lampe qui s'y reflète
      float zt = (horizon - Ys) / (uTilt * uEye) - 1.2;
      vec2 tp = vec2(X, zt);
      float warp = vnoise(vec2(X * 2.0, zt * 14.0)) * 1.4;
      float grain = 0.72 + 0.28 * vnoise(vec2(X * 1.6 + warp, zt * 40.0));
      bg = uWood * grain * 0.10;
      bg += uWood * lampLight * 3.0 * exp(-dot(tp, tp) * 2.2) * grain;
      bg *= 1.0 + 0.3 * smoothstep(0.015, 0.0, abs(Ys - horizon));
      float contact = -0.035;
      if (Ys < contact) {
        vec4 r = lampAt(X, 2.0 * contact - Ys, px * 1.6);
        float fall = exp(-(contact - Ys) * 2.6);
        bg += r.rgb * (0.05 + 0.13 * fall);
      }
    }
  } else {
    bg = uPlain + lampLight * halo * 0.04;
  }
  vec4 l = lampAt(X, Ys, px);
  outColour = vec4(bg * (1.0 - l.a) + l.rgb, 1.0);
}`;

  // 3 bis. [Voyages] les scènes sans lampe : l'image de cire posée sur l'écran (la cuve vue de face). Psyché :
  // un fond de projecteur à huile (bandes d'interférence qui tournent, onde du doigt) et, au plus fort du
  // voyage, deux reflets de la cire tournés d'un tiers de tour (un kaléidoscope à trois branches).
  const VIDE = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uWaxImg;
uniform vec4 uWaxBox;
uniform vec2 uOrigin;
uniform float uScale;
uniform int uMode;
uniform vec3 uCentre;
uniform vec4 uTrip;
uniform vec4 uWave;
uniform float uTime;
out vec4 outColour;
${GLSL_TEINTE}
float sq(float x) { return x * x; }
// hachage entier PCG (Jarzynski et Olano 2020), le même que le moteur de Fascinations : robuste loin de l'origine
uint pcgU(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float alea(vec2 p) { uvec2 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y))) * (1.0 / 4294967296.0); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(alea(i), alea(i + vec2(1, 0)), u.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), u.x), u.y) * 2.0 - 1.0; }
vec2 rot(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
vec4 at(vec2 w) {
  vec2 uv = (w - uWaxBox.xy) / (uWaxBox.zw - uWaxBox.xy);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0, 0.0, 0.0, -4.0);
  return texture(uWaxImg, uv);
}
vec3 fond(vec2 w) {
  float I = uTrip.x;
  vec2 p = w - uCentre.xy;
  float r = length(p);
  vec2 f = rot(p, uTrip.w * 0.5 + r * 1.6);
  float n1 = vnoise(f * 4.0 + vec2(0.0, uTime * 0.05));
  float n2 = vnoise(f * 7.5 - vec2(n1 * 0.7, uTime * 0.04 - 5.3));
  float bands = 0.5 + 0.5 * sin(r * 16.0 - uTime * 0.28 + n1 * 3.2 + n2 * 1.8);
  float caustic = pow(bands, 3.2) * exp(-r * 2.2);
  float ring = 0.0;
  if (uWave.w > 0.01) ring = exp(-sq((length(w - uWave.xy) - uWave.z * 0.2) * 12.0)) * uWave.w * exp(-uWave.z * 0.35);
  vec3 c = teinte(uTrip.z + n1 * 0.3 + r * 0.6 + ring * 0.45, I);
  return vec3(0.006, 0.003, 0.011) + c * (caustic * mix(0.09, 0.3, I) + ring * 0.3) * smoothstep(1.1, 0.1, r);
}
void main() {
  vec2 w = (gl_FragCoord.xy - uOrigin) / uScale;
  vec4 s = at(w);
  vec3 col = s.rgb;
  if (uMode == 3) {
    float pris = step(-3.0, s.a);
    if (uTrip.y > 0.02) {
      vec2 c = uCentre.xy;
      vec4 a = at(c + rot(w - c, 2.0943951)), b = at(c + rot(w - c, -2.0943951));
      col = max(col, max(a.rgb, b.rgb) * uTrip.y);
      pris = max(pris, max(step(-3.0, a.a), step(-3.0, b.a)) * smoothstep(0.2, 0.6, uTrip.y));
    }
    col += fond(w) * (1.0 - pris);
  }
  outColour = vec4(col, 1.0);
}`;

  // 4–5. halo (amont : DOWN et UP, le bloom de Jorge Jimenez)
  const DOWN = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uTexel;
uniform vec2 uOut;
uniform int uFirst;
out vec4 outColour;
vec3 at(vec2 uv, vec2 o) { return texture(uFrom, uv + o * uTexel).rgb; }
void main() {
  vec2 uv = gl_FragCoord.xy * uOut;
  vec3 c = at(uv, vec2(0.0)) * 0.125
    + (at(uv, vec2(-2.0, 2.0)) + at(uv, vec2(2.0, 2.0)) + at(uv, vec2(-2.0, -2.0)) + at(uv, vec2(2.0, -2.0))) * 0.03125
    + (at(uv, vec2(0.0, 2.0)) + at(uv, vec2(-2.0, 0.0)) + at(uv, vec2(2.0, 0.0)) + at(uv, vec2(0.0, -2.0))) * 0.0625
    + (at(uv, vec2(-1.0, 1.0)) + at(uv, vec2(1.0, 1.0)) + at(uv, vec2(-1.0, -1.0)) + at(uv, vec2(1.0, -1.0))) * 0.125;
  if (uFirst == 1) {
    float bright = max(c.r, max(c.g, c.b));
    float knee = 0.45;
    float soft = clamp(bright - 0.75 + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    c *= max(soft, bright - 0.75) / max(bright, 1e-4);
    c /= 1.0 + max(c.r, max(c.g, c.b)) * 0.25;
  }
  outColour = vec4(c, 1.0);
}`;
  const UP = `#version 300 es
precision highp float;
uniform sampler2D uFrom;
uniform vec2 uTexel;
uniform vec2 uOut;
out vec4 outColour;
void main() {
  vec2 uv = gl_FragCoord.xy * uOut;
  vec4 d = uTexel.xyxy * vec4(1.0, 1.0, -1.0, 0.0);
  vec3 s = texture(uFrom, uv - d.xy).rgb + texture(uFrom, uv - d.wy).rgb * 2.0 + texture(uFrom, uv - d.zy).rgb
    + texture(uFrom, uv + d.zw).rgb * 2.0 + texture(uFrom, uv).rgb * 4.0 + texture(uFrom, uv + d.xw).rgb * 2.0
    + texture(uFrom, uv + d.zy).rgb + texture(uFrom, uv + d.wy).rgb * 2.0 + texture(uFrom, uv + d.xy).rgb;
  outColour = vec4(s / 16.0, 1.0);
}`;
  // 6. film (amont : FILM)
  const FILM = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uImage;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uBloomAmount;
uniform float uExposure;
uniform float uGrain;
uniform float uFrame;
uniform float uVignette;
out vec4 outColour;
vec3 aces(vec3 c) {
  const mat3 into = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 outof = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = into * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(outof * c, 0.0, 1.0);
}
// hachage entier PCG (Jarzynski et Olano 2020), le même que le moteur de Fascinations : robuste loin de l'origine
uint pcgU(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float alea(vec2 p) { uvec2 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y))) * (1.0 / 4294967296.0); }
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 c = uv - 0.5;
  float r2 = dot(c * vec2(uRes.x / uRes.y, 1.0), c * vec2(uRes.x / uRes.y, 1.0));
  vec2 fringe = c * r2 * 0.004;
  vec3 col = vec3(texture(uImage, uv - fringe).r, texture(uImage, uv).g, texture(uImage, uv + fringe).b);
  col += texture(uBloom, uv).rgb * uBloomAmount * 0.55;
  col *= 1.0 - uVignette * smoothstep(0.08, 0.75, r2);
  col = aces(col * uExposure * 1.35);
  vec3 srgb = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
  float luma = dot(srgb, vec3(0.299, 0.587, 0.114));
  float grain = alea(gl_FragCoord.xy + fract(uFrame * 0.6180339) * 917.0) - 0.5;
  srgb += grain * 0.045 * uGrain * (1.0 - 0.7 * luma);
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uFrame * 5.588238, vec2(0.06711056, 0.00583715))));
  outColour = vec4(srgb + (ign - 0.5) / 255.0, 1.0);
}`;
  // vue « chaleur » (amont : DOTS) : chaque particule, colorée par sa température, posée dans le verre
  const DOTS_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aA;
layout(location = 1) in vec3 aB;
layout(location = 3) in float aWarmth;
uniform float uBlend;
uniform vec4 uWaxBox;
uniform vec3 uBox;
uniform float uSize;
uniform vec3 uCold;
uniform vec3 uMid;
uniform vec3 uHot;
uniform vec3 uBack;
uniform float uCross;
out vec3 vColour;
${GLSL_GEO}
vec3 ramp(float w) {
  float t = clamp((w * 50.0 + 20.0 - (uCross - 4.0)) / 10.0, 0.0, 1.0);
  return t < 0.5 ? mix(uCold, uMid, t * 2.0) : mix(uMid, uHot, t * 2.0 - 1.0);
}
void main() {
  vec3 p = mix(aA, aB, uBlend);
  float s = p.x / uBox.x * 2.0 - 1.0;
  float u = s;
  for (int i = 0; i < 4; i++) u -= (0.85 * u + 0.15 * u * u * u - s) / (0.85 + 0.45 * u * u);
  float Y = FLUID0 + p.y * (FLUID1 - FLUID0);
  float X = u * glassIR(Y);
  vec2 c = (vec2(X, Y) - uWaxBox.xy) / (uWaxBox.zw - uWaxBox.xy) * 2.0 - 1.0;
  float back = clamp(1.0 - p.z / uBox.z, 0.0, 1.0);
  gl_Position = vec4(c, back * 2.0 - 1.0, 1.0);
  gl_PointSize = uSize;
  vec3 col = pow(ramp(aWarmth / 255.0), vec3(2.2)) * 1.4;
  vColour = mix(col, uBack, back * 0.45);
}`;
  const DOTS_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vColour;
uniform float uSize;
out vec4 outColour;
void main() {
  if (uSize > 2.5) { vec2 d = gl_PointCoord - 0.5; if (dot(d, d) > 0.25) discard; }
  outColour = vec4(vColour, 1.0);
}`;

  const PROGRAMS = { cire: [VERTEX, CIRE], net: [VERTEX, NET], lampe: [VERTEX, LAMPE], vide: [VERTEX, VIDE], down: [VERTEX, DOWN], up: [VERTEX, UP], film: [VERTEX, FILM], dots: [DOTS_VERTEX, DOTS_FRAGMENT] };
  const BOX = [0.4, 1, 0.4];

  /* ───────── le moteur WebGL2 (structure reprise de l'amont : gl.js) ───────── */
  function rendererFor(canvas, changed) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    let readiness = 'waiting', programs = null, compiling = null, parallel = null, clot = null, depuis = 0, vao = null;
    let waxScene = null, waxFocused = null, comp = null, bloom = [], depth = null;
    let sizes = { cw: 1, ch: 1, ww: 1, wh: 1 };
    let volumes = [], dots = null, dotCount = 0, cell = 0.01, box = BOX.slice();
    const held = [null, null], heldDots = [null, null];
    let newestDots = 0;

    function start() {
      if (!gl || gl.isContextLost()) return;
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { readiness = 'unavailable'; return; }
      parallel = gl.getExtension('KHR_parallel_shader_compile');
      const shaders = [], made = [], names = [];
      for (const [name, [vs, fs]] of Object.entries(PROGRAMS)) {
        const v = gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(v, vs); gl.compileShader(v);
        const f = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(f, fs); gl.compileShader(f);
        const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
        shaders.push(v, f); made.push(p); names.push(name);
      }
      compiling = { made, shaders, names };
      // sans l'extension, une clôture posée derrière les programmes dit sans bloquer quand la carte y est passée
      clot = parallel ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); depuis = performance.now(); gl.flush();
      readiness = 'waiting';
    }
    function finish() {
      if (!compiling) return readiness;
      const done = parallel ? compiling.made.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)) : !clot || performance.now() - depuis > 15000 || gl.getSyncParameter(clot, gl.SYNC_STATUS) === gl.SIGNALED;
      if (!done) return 'waiting';
      if (clot) { gl.deleteSync(clot); clot = null; }
      const result = {};
      for (const [i, p] of compiling.made.entries()) {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          console.error('lave : un shader ne compile pas', gl.getProgramInfoLog(p), ...compiling.shaders.map((s) => gl.getShaderInfoLog(s)).filter(Boolean));
          compiling = null;
          return (readiness = 'unavailable');
        }
        const at = {};
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let u = 0; u < n; u++) { const info = gl.getActiveUniform(p, u); if (info) at[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
        result[compiling.names[i]] = { program: p, at };
      }
      for (const s of compiling.shaders) gl.deleteShader(s);
      compiling = null;
      programs = result;
      vao = gl.createVertexArray();
      makeTargets(); makeVolumes(); makeDots();
      return (readiness = 'ready');
    }
    function target(w, h, withDepth) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const buffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      let rb = null;
      if (withDepth) {
        rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { texture, buffer, rb, width: w, height: h };
    }
    const release = (t) => { if (!t) return; gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.buffer); if (t.rb) gl.deleteRenderbuffer(t.rb); };
    function makeTargets() {
      if (!programs) return;
      [waxScene, waxFocused, comp, ...bloom].forEach(release);
      waxScene = target(sizes.ww, sizes.wh, true);
      waxFocused = target(sizes.ww, sizes.wh);
      comp = target(sizes.cw, sizes.ch);
      bloom = [];
      let bw = sizes.cw, bh = sizes.ch;
      for (let i = 0; i < 6 && bw > 4 && bh > 4; i++) { bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1); bloom.push(target(bw, bh)); }
    }
    function volume() {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_3D, t);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.CLAMP_TO_EDGE);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 1, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1));
      return t;
    }
    function plan() {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
      return t;
    }
    function makeVolumes() {
      for (const v of volumes) { gl.deleteTexture(v.wax); gl.deleteTexture(v.heat); gl.deleteTexture(v.col); }
      volumes = [0, 1].map(() => ({ wax: volume(), heat: volume(), col: plan() }));
      held.forEach((f, slot) => f && put(slot, f.wax, f.heat, f.dims, f.colonne));
    }
    function put(slot, wax, heat, dims, colonne) {
      if (!volumes[slot]) return;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.bindTexture(gl.TEXTURE_3D, volumes[slot].wax);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, dims[0], dims[1], dims[2], 0, gl.RED, gl.UNSIGNED_BYTE, wax);
      gl.bindTexture(gl.TEXTURE_3D, volumes[slot].heat);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, dims[0], dims[1], dims[2], 0, gl.RED, gl.UNSIGNED_BYTE, heat);
      // [Voyages] la colonne (sans elle : pleine, la marche a lieu partout comme avant)
      gl.bindTexture(gl.TEXTURE_2D, volumes[slot].col);
      if (colonne) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, dims[0], dims[1], 0, gl.RED, gl.UNSIGNED_BYTE, colonne);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
      gl.bindTexture(gl.TEXTURE_2D, null);
      // [Voyages] la cuve se déduit de la grille : 1 de haut, des cellules carrées
      cell = 1 / dims[1];
      box = [dims[0] * cell, 1, dims[2] * cell];
    }
    function makeDots() {
      if (dots) { for (const b of [dots.a, dots.b, dots.warmth]) gl.deleteBuffer(b); gl.deleteVertexArray(dots.vao); }
      const m = { a: gl.createBuffer(), b: gl.createBuffer(), warmth: gl.createBuffer(), vao: gl.createVertexArray() };
      gl.bindVertexArray(m.vao);
      const attr = (loc, buf, size, type) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, false, 0, 0); };
      attr(0, m.a, 3, gl.FLOAT); attr(1, m.b, 3, gl.FLOAT); attr(3, m.warmth, 1, gl.UNSIGNED_BYTE);
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      dots = m; dotCount = 0;
      heldDots.forEach((p, slot) => p && putDots(slot, p, slot === newestDots));
    }
    function putDots(slot, p, newest) {
      if (!dots) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, slot === 0 ? dots.a : dots.b);
      gl.bufferData(gl.ARRAY_BUFFER, p.positions, gl.DYNAMIC_DRAW);
      if (newest) { gl.bindBuffer(gl.ARRAY_BUFFER, dots.warmth); gl.bufferData(gl.ARRAY_BUFFER, p.warmth, gl.DYNAMIC_DRAW); dotCount = p.warmth.length; }
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
    function pass(P, out, w, h) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.buffer : null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(P.program);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function tex2(P, name, unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.useProgram(P.program); gl.uniform1i(P.at[name], unit); }
    const onLost = (e) => { e.preventDefault(); readiness = 'waiting'; programs = null; compiling = null; waxScene = waxFocused = comp = null; bloom = []; volumes = []; dots = null; };
    const onRestored = () => { start(); changed && changed(); };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    if (gl) start(); else readiness = 'unavailable';

    return {
      gl,
      poll() { return readiness === 'waiting' && compiling ? finish() : readiness; },
      size(cw, ch, ww, wh) {
        const b = sizes;
        sizes = { cw, ch, ww, wh };
        if (canvas.width !== cw) canvas.width = cw;
        if (canvas.height !== ch) canvas.height = ch;
        if (b.cw !== cw || b.ch !== ch || b.ww !== ww || b.wh !== wh || !comp) makeTargets();
      },
      upload(slot, wax, heat, dims, colonne) { held[slot] = { wax, heat, dims, colonne }; put(slot, wax, heat, dims, colonne); },
      get boite() { return box; },
      uploadDots(slot, p) { heldDots[slot] = p; newestDots = slot; putDots(slot, p, true); },
      held: (slot) => held[slot],
      draw(f) {
        if (!gl || !programs || !comp || gl.isContextLost()) return;
        const { cw, ch, ww, wh } = sizes, L = f.look, B = f.waxBox;
        gl.bindVertexArray(vao);
        // 1. la cire, ou les particules
        if (f.view === 'chaleur' && dots && dotCount) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, waxScene.buffer);
          gl.viewport(0, 0, ww, wh);
          const back = L.liquid;
          gl.clearColor(back[0], back[1], back[2], -4);
          gl.clearDepth(1);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
          const d = programs.dots, u = d.at;
          gl.useProgram(d.program);
          gl.uniform1f(u.uBlend, f.blend);
          gl.uniform4f(u.uWaxBox, B[0], B[1], B[2], B[3]);
          gl.uniform3f(u.uBox, BOX[0], BOX[1], BOX[2]);
          gl.uniform1f(u.uSize, Math.max(1.5, f.dotSize));
          gl.uniform3f(u.uCold, ...L.dots.cold); gl.uniform3f(u.uMid, ...L.dots.mid); gl.uniform3f(u.uHot, ...L.dots.hot);
          gl.uniform3f(u.uBack, ...L.liquid);
          gl.uniform1f(u.uCross, f.crossover);
          gl.bindVertexArray(dots.vao);
          gl.drawArrays(gl.POINTS, 0, dotCount);
          gl.bindVertexArray(vao);
          gl.disable(gl.DEPTH_TEST);
        } else {
          const s = programs.cire, u = s.at;
          gl.useProgram(s.program);
          const bind = (unit, t, name) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, t); gl.uniform1i(u[name], unit); };
          bind(0, volumes[0].wax, 'uWax'); bind(1, volumes[1].wax, 'uWaxB'); bind(2, volumes[0].heat, 'uHeat'); bind(3, volumes[1].heat, 'uHeatB');
          gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, volumes[0].col); gl.uniform1i(u.uCol, 4);
          gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, volumes[1].col); gl.uniform1i(u.uColB, 5);
          gl.uniform1i(u.uMode, f.mode || 0);
          const ce = f.centre || [0, 0, 0], tr = f.trip || [0, 0, 0, 0], wv = f.onde || [0, 0, 99, 0];
          gl.uniform3f(u.uCentre, ce[0], ce[1], ce[2]);
          gl.uniform4f(u.uTrip, tr[0], tr[1], tr[2], tr[3]);
          gl.uniform4f(u.uWave, wv[0], wv[1], wv[2], wv[3]);
          gl.uniform1f(u.uBlend, f.blend);
          gl.uniform3f(u.uBox, box[0], box[1], box[2]);
          gl.uniform4f(u.uMap, B[0], B[1], (B[2] - B[0]) / ww, (B[3] - B[1]) / wh);
          gl.uniform1f(u.uCell, cell);
          gl.uniform1f(u.uUnit, 0.4);
          gl.uniform1fv(u.uCoils, new Float32Array([0.2, 0, 0, 0]));
          gl.uniform1i(u.uCoilCount, 1);
          gl.uniform1f(u.uSpread, 0.4);
          gl.uniform3f(u.uWaxC, ...L.wax); gl.uniform3f(u.uHot, ...L.hot); gl.uniform3f(u.uLiquid, ...L.liquid); gl.uniform3f(u.uLight, ...L.light);
          gl.uniform1f(u.uGlow, L.glow); gl.uniform1f(u.uGloss, L.gloss); gl.uniform1f(u.uHaze, L.haze); gl.uniform1f(u.uHeatAmt, L.heat);
          gl.uniform1f(u.uOn, f.on);
          for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); }
          pass(s, waxScene, ww, wh);
          for (let i = 0; i < 4; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_3D, null); }
          for (const i of [4, 5]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
        }
        // 2. profondeur de champ
        const n = programs.net;
        tex2(n, 'uScene', 0, waxScene.texture);
        gl.uniform2f(n.at.uTexel, 1 / ww, 1 / wh);
        gl.uniform1f(n.at.uFocus, L.focus);
        const ap = f.view === 'chaleur' ? 0 : L.aperture;
        gl.uniform1f(n.at.uAperture, ap * wh * 0.045);
        const most = ap > 0 ? Math.min(wh * 0.022 * Math.min(ap, 1.4), 22) : 0;
        gl.uniform1f(n.at.uMost, most);
        gl.uniform1f(n.at.uStride, Math.min(1.6, Math.max(0.3, (most * most) / 60)));
        pass(n, waxFocused, ww, wh);
        if (f.mode) {
          // 3 bis. [Voyages] la cuve vue de face, sans lampe ni pièce
          const v = programs.vide, a = v.at, ce = f.centre || [0, 0, 0], tr = f.trip || [0, 0, 0, 0], wv = f.onde || [0, 0, 99, 0];
          tex2(v, 'uWaxImg', 0, waxFocused.texture);
          gl.uniform4f(a.uWaxBox, B[0], B[1], B[2], B[3]);
          gl.uniform2f(a.uOrigin, f.cam.ox, f.cam.oy);
          gl.uniform1f(a.uScale, f.cam.scale);
          gl.uniform1i(a.uMode, f.mode);
          gl.uniform3f(a.uCentre, ce[0], ce[1], ce[2]);
          gl.uniform4f(a.uTrip, tr[0], tr[1], tr[2], tr[3]);
          gl.uniform4f(a.uWave, wv[0], wv[1], wv[2], wv[3]);
          gl.uniform1f(a.uTime, f.time % 10000);
          pass(v, comp, cw, ch);
        } else {
        // 3. la lampe et la pièce
        const l = programs.lampe, a = l.at;
        tex2(l, 'uWaxImg', 0, waxFocused.texture);
        gl.uniform4f(a.uWaxBox, B[0], B[1], B[2], B[3]);
        gl.uniform2f(a.uOrigin, f.cam.ox, f.cam.oy);
        gl.uniform1f(a.uScale, f.cam.scale);
        gl.uniform1f(a.uEye, G.eye); gl.uniform1f(a.uTilt, G.tilt);
        gl.uniform3f(a.uWaxC, ...L.wax); gl.uniform3f(a.uHot, ...L.hot); gl.uniform3f(a.uLight, ...L.light); gl.uniform3f(a.uLiquid, ...L.liquid);
        gl.uniform3f(a.uMetal, ...L.metal); gl.uniform3f(a.uWall, ...L.wall); gl.uniform3f(a.uWood, ...L.wood); gl.uniform3f(a.uPlain, ...L.plain);
        gl.uniform1f(a.uDecor, f.decor ? 1 : 0); gl.uniform1f(a.uOn, f.on); gl.uniform1f(a.uGlowAmt, L.room); gl.uniform1f(a.uTime, f.time);
        pass(l, comp, cw, ch);
        }
        // 4–5. halo
        const dn = programs.down;
        let from = comp;
        bloom.forEach((lv, i) => {
          tex2(dn, 'uFrom', 0, from.texture);
          gl.uniform2f(dn.at.uTexel, 1 / from.width, 1 / from.height);
          gl.uniform2f(dn.at.uOut, 1 / lv.width, 1 / lv.height);
          gl.uniform1i(dn.at.uFirst, i === 0 ? 1 : 0);
          pass(dn, lv, lv.width, lv.height);
          from = lv;
        });
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        const up = programs.up;
        for (let i = bloom.length - 2; i >= 0; i--) {
          tex2(up, 'uFrom', 0, bloom[i + 1].texture);
          gl.uniform2f(up.at.uTexel, 1 / bloom[i + 1].width, 1 / bloom[i + 1].height);
          gl.uniform2f(up.at.uOut, 1 / bloom[i].width, 1 / bloom[i].height);
          pass(up, bloom[i], bloom[i].width, bloom[i].height);
        }
        gl.disable(gl.BLEND);
        // 6. film
        const fm = programs.film;
        tex2(fm, 'uImage', 0, comp.texture);
        tex2(fm, 'uBloom', 1, bloom[0] ? bloom[0].texture : comp.texture);
        gl.uniform2f(fm.at.uRes, cw, ch);
        gl.uniform1f(fm.at.uBloomAmount, bloom[0] ? L.bloom : 0);
        gl.uniform1f(fm.at.uExposure, L.exposure);
        gl.uniform1f(fm.at.uGrain, L.grain);
        gl.uniform1f(fm.at.uVignette, f.decor ? 0.38 : 0.12);
        gl.uniform1f(fm.at.uFrame, f.index % 1000);
        pass(fm, null, cw, ch);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindVertexArray(null);
      },
      destroy() {
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        if (!gl) return;
        [waxScene, waxFocused, comp, ...bloom].forEach(release);
        for (const v of volumes) { gl.deleteTexture(v.wax); gl.deleteTexture(v.heat); gl.deleteTexture(v.col); }
        if (dots) { for (const b of [dots.a, dots.b, dots.warmth]) gl.deleteBuffer(b); gl.deleteVertexArray(dots.vao); }
        if (programs) for (const p of Object.values(programs)) gl.deleteProgram(p.program);
        const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      },
    };
  }

  window.LAVE_GEO = G;
  window.LAVE_RENDU = { rendererFor, BOX };
})();
