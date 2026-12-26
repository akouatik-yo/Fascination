/* Astéria — Hélios, le Soleil vivant : nuanceurs (GLSL) de la plongée dans le Soleil.
   Code d'Hélios (atelier, licence MIT, voir LICENCE-helios-MIT.txt), repris et adapté : commentaires retirés, étoiles
   de fond retirées (le fond de voyage d'Astéria les remplace), granulation et filaments corrigés.
   Bruit simplex 3D : lignée Ashima Arts / Stefan Gustavson (webgl-noise), licence MIT.
   ACES : approximation analytique de K. Narkowicz (2015). */
const SOLEIL_GLSL = (() => {
  const COMMUN = `
precision highp float;
precision highp sampler3D;
uniform sampler3D uBruit3;
const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const float CUT_NA_X =  0.707106781;
const float CUT_NA_Z =  0.707106781;
const float CUT_NB_X = -0.707106781;
const float CUT_NB_Z =  0.707106781;
const float R_CORE       = 0.252;
const float R_TACHOCLINE = 0.710;
float safePow(float x, float y) {
return pow(max(x, 1e-5), y);
}
vec3 safePow3(vec3 v, vec3 y) {
return pow(max(v, vec3(1e-5)), y);
}
float sq(float x) {
return x * x;
}
float evalOctantDist(vec3 q) {
float dA = q.x * CUT_NA_X + q.z * CUT_NA_Z;
float dB = q.x * CUT_NB_X + q.z * CUT_NB_Z;
return min(q.y, min(dA, dB));
}
/* bruit 3D lu dans un volume périodique (64 cases de côté, 16 mailles) au lieu d'un bruit simplex calculé par pixel :
   même moyenne (0) et même écart type (0,373) ; quatre bruits indépendants par lecture. */
// pas de lecture et gain réglés pour retrouver l'écart type ET le grain du bruit simplex (corrélations 0,91 0,56 0,18 à 0,1 0,25 0,4) ;
// coordonnées tournées : le raccord du volume ne s'aligne pas sur les axes de la sphère
const mat3 M_BRUIT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float snoise(vec3 v) { return texture(uBruit3, M_BRUIT * v * 0.10625).r * 2.216 - 1.1125; }
vec3 snoise3(vec3 v) { return texture(uBruit3, M_BRUIT * v * 0.10625).rgb * 2.216 - 1.1125; }
const mat3 OCT_ROT = mat3(
0.00,  0.80,  0.60,
-0.80,  0.36, -0.48,
-0.60, -0.48,  0.64
);
float fbm3(vec3 p) {
float f = 0.0;
f += 0.54 * snoise(p); p = OCT_ROT * p * 2.07;
f += 0.30 * snoise(p); p = OCT_ROT * p * 2.03;
f += 0.16 * snoise(p);
return f;
}
vec3 fbm3v(vec3 p) {
vec3 f = 0.54 * snoise3(p); p = OCT_ROT * p * 2.07;
f += 0.30 * snoise3(p); p = OCT_ROT * p * 2.03;
return f + 0.16 * snoise3(p);
}
float ridged3(vec3 p) {
float f = 0.0;
float a = 0.54;
for (int i = 0; i < 3; i++) {
float n = 1.0 - abs(snoise(p));
f += n * n * a;
p = OCT_ROT * p * 2.08 + vec3(1.7, -2.3, 0.9);
a *= 0.52;
}
return f;
}
vec3 rotY(vec3 p, float a) {
float c = cos(a);
float s = sin(a);
return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
vec3 gDx = vec3(0.0), gDy = vec3(0.0);   // pas d'un pixel sur la sphère, posés par main : les lectures peuvent être conditionnelles
vec3 sampleTriplanarMap(sampler2D tex, vec3 p, float scale) {
vec3 w = safePow3(abs(p), vec3(5.0));
w /= max(w.x + w.y + w.z, 1e-5);
w = max(w - 0.04, 0.0);
w /= w.x + w.y + w.z;
vec3 c = vec3(0.0);
if (w.x > 0.0) c += w.x * textureGrad(tex, p.zy * scale + vec2(0.13, 0.47), gDx.zy * scale, gDy.zy * scale).rgb;
if (w.y > 0.0) c += w.y * textureGrad(tex, p.xz * scale + vec2(0.71, 0.29), gDx.xz * scale, gDy.xz * scale).rgb;
if (w.z > 0.0) c += w.z * textureGrad(tex, p.xy * scale + vec2(0.37, 0.83), gDx.xy * scale, gDy.xy * scale).rgb;
return c;
}
vec3 sampleBoilingGran(sampler2D tex, vec3 p, vec3 flowVec, float scale, float cycleTime, float flowDist, float phaseShift) {
float ct = cycleTime + phaseShift;
float phA = fract(ct);
float phB = fract(ct + 0.5);
vec3 pA = normalize(p + flowVec * (phA - 0.5) * flowDist);
vec3 pB = normalize(p + flowVec * (phB - 0.5) * flowDist);
vec3 gA = sampleTriplanarMap(tex, pA, scale);
vec3 gB = sampleTriplanarMap(tex, normalize(rotY(pB, 0.618) + vec3(0.19, -0.11, 0.07) * 0.28), scale * 1.07);
float tri = abs(2.0 * phA - 1.0);
float cellBias = (gA.r - gB.r) * 0.34;
float blend = smoothstep(0.05, 0.95, clamp(tri + cellBias, 0.0, 1.0));
return mix(gA, gB, blend);
}
vec4 evalSharedGranulation(sampler2D tex, vec3 dirLocal, float t, float zoomDetail, out vec3 swirlSeed) {
vec3 pQuiet = rotY(dirLocal, t * 0.011);
swirlSeed = snoise3(pQuiet * 3.1 + vec3(0.0, t * 0.043, t * 0.017));
vec3 tangentFlow = cross(pQuiet, swirlSeed);
float flowLen = length(tangentFlow);
if (flowLen > 1e-4) tangentFlow /= flowLen;
float microW = snoise(pQuiet * 14.5 + swirlSeed * 0.9 + vec3(t * 0.06));
vec3 pOrg = normalize(pQuiet + swirlSeed * 0.024 + tangentFlow * (microW * 0.011));
float phShiftA = swirlSeed.x * 0.55 + swirlSeed.y * 0.35;
float phShiftB = swirlSeed.z * 0.62 - swirlSeed.x * 0.41;
vec3 gPrimary = sampleBoilingGran(tex, pOrg, tangentFlow, 1.18, t * 0.095, 0.084, phShiftA);
vec3 altFlow = -tangentFlow * 0.72 + cross(pQuiet, vec3(0.31, 0.81, -0.49)) * 0.28;
float altLen = length(altFlow);
if (altLen > 1e-4) altFlow /= altLen;
vec3 gFine = sampleBoilingGran(tex, rotY(pOrg, 0.46), altFlow, 2.58, t * 0.1618 + 0.31, 0.050, phShiftB);
vec3 gMicro = zoomDetail > 0.04
? sampleTriplanarMap(tex, normalize(pOrg + tangentFlow * sin(t * 0.237) * 0.012), 5.4)
: vec3(0.5, 0.3, 0.5);
float pr = clamp((zoomDetail - 0.9) / 0.3, 0.0, 1.0);
float gUltra = pr > 0.02 ? sampleTriplanarMap(tex, normalize(pOrg + tangentFlow * sin(t * 0.31 + 1.3) * 0.008), 10.9).r : 0.5;
float gHyper = pr > 0.02 ? sampleTriplanarMap(tex, normalize(pOrg + tangentFlow * sin(t * 0.43 + 2.1) * 0.006), 22.7).r : 0.5;
float granulesLoin = gPrimary.r * 0.56 + gFine.r * 0.31 + gMicro.r * 0.13 * zoomDetail + microW * 0.055;
float granulesProche = gMicro.r * 0.46 + gFine.r * 0.10 + gUltra * 0.28 + gHyper * 0.16 + microW * 0.04;
float granules = mix(granulesLoin, granulesProche, pr);
float sharpGranules = mix(smoothstep(0.16, 0.87, granules), pow(smoothstep(0.06, 0.84, granules), 0.46), pr);
float filigree = smoothstep(0.60, 0.95, gPrimary.g * 0.46 + gFine.g * 0.42 + gMicro.g * 0.44 * zoomDetail);
float superFibril = gPrimary.b * 0.60 + gFine.b * 0.40;
float macroConv = fbm3(pQuiet * 3.25 + swirlSeed * 0.44 + vec3(t * 0.017, -t * 0.013, t * 0.011));
return vec4(sharpGranules, filigree, superFibril, macroConv);
}
vec3 solarPalette(float t, float mode) {
float x = clamp(t, 0.0, 1.85);
if (mode < 0.5) {
vec3 c0 = vec3(0.006, 0.0008, 0.00015);
vec3 c1 = vec3(0.062, 0.0055, 0.00045);
vec3 c2 = vec3(0.31,  0.035,  0.0020);
vec3 c3 = vec3(0.84,  0.158,  0.0095);
vec3 c4 = vec3(1.58,  0.50,   0.042);
vec3 c5 = vec3(2.58,  1.26,   0.26);
vec3 c6 = vec3(5.60,  4.45,   2.55);
vec3 col = mix(c0, c1, smoothstep(0.00, 0.18, x));
col = mix(col, c2, smoothstep(0.18, 0.37, x));
col = mix(col, c3, smoothstep(0.37, 0.57, x));
col = mix(col, c4, smoothstep(0.57, 0.80, x));
col = mix(col, c5, smoothstep(0.80, 1.08, x));
col = mix(col, c6, smoothstep(1.08, 1.68, x));
return col;
} else if (mode < 1.5) {
vec3 c0 = vec3(0.006, 0.0004, 0.0008);
vec3 c1 = vec3(0.058, 0.0028, 0.0040);
vec3 c2 = vec3(0.30,  0.015,  0.008);
vec3 c3 = vec3(0.86,  0.068,  0.018);
vec3 c4 = vec3(1.78,  0.24,   0.055);
vec3 c5 = vec3(3.15,  0.96,   0.42);
vec3 c6 = vec3(5.90,  3.95,   2.95);
vec3 col = mix(c0, c1, smoothstep(0.00, 0.19, x));
col = mix(col, c2, smoothstep(0.19, 0.38, x));
col = mix(col, c3, smoothstep(0.38, 0.58, x));
col = mix(col, c4, smoothstep(0.58, 0.80, x));
col = mix(col, c5, smoothstep(0.80, 1.04, x));
col = mix(col, c6, smoothstep(1.04, 1.62, x));
return col;
} else if (mode < 2.5) {
vec3 c0 = vec3(0.007, 0.0006, 0.0001);
vec3 c1 = vec3(0.072, 0.0045, 0.0003);
vec3 c2 = vec3(0.36,  0.028,  0.0012);
vec3 c3 = vec3(1.04,  0.145,  0.006);
vec3 c4 = vec3(2.15,  0.48,   0.028);
vec3 c5 = vec3(3.65,  1.45,   0.26);
vec3 c6 = vec3(6.40,  4.40,   2.05);
vec3 col = mix(c0, c1, smoothstep(0.00, 0.18, x));
col = mix(col, c2, smoothstep(0.18, 0.38, x));
col = mix(col, c3, smoothstep(0.38, 0.58, x));
col = mix(col, c4, smoothstep(0.58, 0.80, x));
col = mix(col, c5, smoothstep(0.80, 1.04, x));
col = mix(col, c6, smoothstep(1.04, 1.62, x));
return col;
} else {
vec3 c0 = vec3(0.007, 0.0020, 0.0002);
vec3 c1 = vec3(0.055, 0.016,  0.0012);
vec3 c2 = vec3(0.25,  0.084,  0.0055);
vec3 c3 = vec3(0.72,  0.305,  0.020);
vec3 c4 = vec3(1.56,  0.84,   0.085);
vec3 c5 = vec3(2.90,  2.02,   0.52);
vec3 c6 = vec3(6.00,  5.20,   3.35);
vec3 col = mix(c0, c1, smoothstep(0.00, 0.19, x));
col = mix(col, c2, smoothstep(0.19, 0.38, x));
col = mix(col, c3, smoothstep(0.38, 0.58, x));
col = mix(col, c4, smoothstep(0.58, 0.80, x));
col = mix(col, c5, smoothstep(0.80, 1.04, x));
col = mix(col, c6, smoothstep(1.04, 1.62, x));
return col;
}
}
vec3 prominencePalette(float t, float mode) {
float x = clamp(t, 0.0, 1.6);
if (mode < 0.5) {
vec3 c0 = vec3(0.42, 0.022, 0.010);
vec3 c1 = vec3(1.26, 0.145, 0.022);
vec3 c2 = vec3(2.25, 0.56,  0.085);
vec3 c3 = vec3(3.95, 2.15,  0.72);
vec3 col = mix(c0, c1, smoothstep(0.0, 0.36, x));
col = mix(col, c2, smoothstep(0.36, 0.76, x));
col = mix(col, c3, smoothstep(0.76, 1.38, x));
return col;
} else if (mode < 1.5) {
vec3 c0 = vec3(0.60, 0.035, 0.095);
vec3 c1 = vec3(1.72, 0.175, 0.195);
vec3 c2 = vec3(2.95, 0.74,  0.54);
vec3 c3 = vec3(4.95, 3.25,  2.85);
vec3 col = mix(c0, c1, smoothstep(0.0, 0.35, x));
col = mix(col, c2, smoothstep(0.35, 0.72, x));
col = mix(col, c3, smoothstep(0.72, 1.32, x));
return col;
} else if (mode < 2.5) {
vec3 c0 = vec3(0.64, 0.065, 0.009);
vec3 c1 = vec3(1.82, 0.36,  0.028);
vec3 c2 = vec3(3.05, 1.15,  0.155);
vec3 c3 = vec3(5.15, 3.70,  1.60);
vec3 col = mix(c0, c1, smoothstep(0.0, 0.35, x));
col = mix(col, c2, smoothstep(0.35, 0.72, x));
col = mix(col, c3, smoothstep(0.72, 1.32, x));
return col;
} else {
vec3 c0 = vec3(0.44, 0.24, 0.035);
vec3 c1 = vec3(1.44, 0.89, 0.175);
vec3 c2 = vec3(2.75, 2.04, 0.68);
vec3 c3 = vec3(5.20, 4.80, 3.25);
vec3 col = mix(c0, c1, smoothstep(0.0, 0.35, x));
col = mix(col, c2, smoothstep(0.35, 0.72, x));
col = mix(col, c3, smoothstep(0.72, 1.32, x));
return col;
}
}
vec3 coronaTint(float radialN, float mode) {
float r = clamp(radialN, 0.0, 1.0);
if (mode < 0.5) {
vec3 inner = vec3(1.45, 0.42, 0.065);
vec3 mid   = vec3(0.92, 0.44, 0.14);
vec3 outer = vec3(0.56, 0.42, 0.32);
return mix(mix(inner, mid, smoothstep(0.0, 0.22, r)), outer, smoothstep(0.18, 0.78, r));
} else if (mode < 1.5) {
vec3 inner = vec3(1.42, 0.14, 0.11);
vec3 mid   = vec3(0.76, 0.12, 0.13);
vec3 outer = vec3(0.38, 0.09, 0.14);
return mix(mix(inner, mid, smoothstep(0.0, 0.22, r)), outer, smoothstep(0.18, 0.78, r));
} else if (mode < 2.5) {
vec3 inner = vec3(1.55, 0.30, 0.03);
vec3 mid   = vec3(0.88, 0.22, 0.03);
vec3 outer = vec3(0.42, 0.11, 0.03);
return mix(mix(inner, mid, smoothstep(0.0, 0.22, r)), outer, smoothstep(0.18, 0.78, r));
} else {
vec3 inner = vec3(1.22, 0.78, 0.16);
vec3 mid   = vec3(0.78, 0.52, 0.14);
vec3 outer = vec3(0.42, 0.30, 0.12);
return mix(mix(inner, mid, smoothstep(0.0, 0.22, r)), outer, smoothstep(0.18, 0.78, r));
}
}
vec3 convectivePalette(float t) {
float x = clamp(t, 0.0, 1.45);
vec3 c0 = vec3(0.075, 0.005, 0.0014);
vec3 c1 = vec3(0.34,  0.028, 0.0024);
vec3 c2 = vec3(0.84,  0.125, 0.0075);
vec3 c3 = vec3(1.42,  0.38,  0.022);
vec3 c4 = vec3(2.12,  0.84,  0.092);
vec3 c5 = vec3(3.15,  1.82,  0.44);
vec3 col = mix(c0, c1, smoothstep(0.00, 0.22, x));
col = mix(col, c2, smoothstep(0.22, 0.45, x));
col = mix(col, c3, smoothstep(0.45, 0.69, x));
col = mix(col, c4, smoothstep(0.69, 0.94, x));
col = mix(col, c5, smoothstep(0.94, 1.38, x));
return col;
}
`;
  const PHOTO_V = `
precision highp float;
uniform float uIsWedge;
uniform float uCutAzimuth;
varying vec3 vLocalPos;
varying vec3 vCutPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
vec3 rotYv(vec3 p, float a) {
float c = cos(a);
float s = sin(a);
return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
void main() {
vec3 pNorm = normalize(position);
if (uIsWedge > 0.5) {
vCutPos = pNorm;
vLocalPos = normalize(rotYv(pNorm, uCutAzimuth));
} else {
vLocalPos = pNorm;
vCutPos = rotYv(pNorm, -uCutAzimuth);
}
vec4 wp = modelMatrix * vec4(position, 1.0);
vWorldPos = wp.xyz;
vWorldNormal = normalize(mat3(modelMatrix) * normal);
gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
  const PHOTO_F = `
${COMMUN}
uniform sampler2D uGranulationMap;
uniform float uTime;
uniform float uMode;
uniform float uZoom;
uniform float uActivity;
uniform vec3 uEruptions;
uniform vec3 uFlareWaves;
uniform mat3 uInvSunRot;
uniform float uCutProgress;
uniform float uIsWedge;
uniform float uWedgeDissolve;
uniform float uHighlightLayer;
uniform vec4 uSpotPosRad[8];
uniform vec4 uSpotMeta[8];
varying vec3 vLocalPos;
varying vec3 vCutPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
float distToSphereArc(vec3 p, vec3 a, vec3 b, out float tAlong) {
vec3 ab = b - a;
float denom = max(dot(ab, ab), 1e-5);
tAlong = clamp(dot(p - a, ab) / denom, 0.0, 1.0);
vec3 closest = normalize(mix(a, b, tAlong));
return length(p - closest);
}
float evalFilamentTrack(vec3 pWarp, vec3 a, vec3 b, float halfWidth, float barbField, float taperA, float taperB) {
float t = 0.0;
float d = distToSphereArc(pWarp, a, b, t);
float envA = taperA > 0.01 ? smoothstep(0.0, taperA, t) : 1.0;
float envB = taperB > 0.01 ? smoothstep(1.0, 1.0 - taperB, t) : 1.0;
float endEnv = envA * envB;
float w = halfWidth * (0.32 + 0.90 * endEnv) * (0.68 + 0.66 * barbField);
float core = 1.0 - smoothstep(w * 0.14, w, d);
float barbs = (1.0 - smoothstep(w * 0.45, w * 2.35, d)) * smoothstep(0.44, 0.84, barbField) * 0.50;
return clamp((core + barbs) * endEnv, 0.0, 1.0);
}
float getSlotVal(vec3 v, float slot) {
if (slot < -0.5) return 0.0;
if (slot < 0.5) return v.x;
if (slot < 1.5) return v.y;
return v.z;
}
void main() {
vec3 p = normalize(vLocalPos);
gDx = dFdx(p); gDy = dFdy(p);
vec3 qCut = normalize(vCutPos);
float dCut = evalOctantDist(qCut);
float seamGlow = 0.0;
float dissolveEdge = 0.0;
if (uIsWedge < 0.5) {
if (uCutProgress > 0.002) {
float openGate = smoothstep(0.11, 0.17, uCutProgress);
if (openGate > 0.5 && dCut > 0.0) {
discard;
}
float seamNoise = 0.65 + 0.35 * snoise(p * 26.0 + vec3(uTime * 1.4));
float absD = abs(dCut);
float crackPulse = smoothstep(0.0, 0.14, uCutProgress) * (1.0 - smoothstep(0.22, 0.58, uCutProgress));
float crackWidth = mix(0.004, 0.022, crackPulse) * seamNoise;
seamGlow = exp(-sq(absD / max(crackWidth, 0.002))) * crackPulse * 2.8;
float lipOpen = smoothstep(0.14, 0.40, uCutProgress);
float lipLine = exp(-sq(absD / 0.0072)) * lipOpen * (0.14 + 0.12 * seamNoise);
seamGlow += lipLine;
if (abs(uHighlightLayer - 5.0) < 0.5) {
seamGlow += exp(-sq(absD / 0.022)) * lipOpen * (0.78 + 0.22 * sin(uTime * 3.2));
}
}
} else {
if (uWedgeDissolve >= 0.995) discard;
float edgeNoise = 0.65 + 0.35 * snoise(p * 22.0 + vec3(uTime * 1.1));
if (uWedgeDissolve > 0.002) {
float nDiss = 0.5 + 0.5 * fbm3(p * 6.5 + vec3(uTime * 0.18, -uTime * 0.12, 0.0));
float edgeBias = clamp(dCut * 2.2, 0.0, 0.58);
float field = nDiss * 0.66 + edgeBias * 0.58;
float thresh = uWedgeDissolve * 1.18 - 0.04;
if (field < thresh) discard;
dissolveEdge = 1.0 - smoothstep(thresh, thresh + 0.14, field);
}
float cutEdge = exp(-sq(max(dCut, 0.0) / (0.011 * edgeNoise))) * (1.0 - uWedgeDissolve * 0.45);
seamGlow += cutEdge * (0.48 + 0.32 * edgeNoise);
}
vec3 N = normalize(vWorldNormal);
vec3 V = normalize(cameraPosition - vWorldPos);
float mu = clamp(dot(N, V), 0.0, 1.0);
vec3 viewLocal = normalize(uInvSunRot * V);
float zoomDetail = mix(0.24, 0.88, uZoom) * smoothstep(0.08, 0.48, mu);
vec3 swirlSeed;
vec4 gData = evalSharedGranulation(uGranulationMap, p, uTime, zoomDetail, swirlSeed);
float sharpGranules = gData.x;
float filigree      = gData.y;
float superFibril   = gData.z;
float macroConv     = gData.w;
vec3 pQuiet = rotY(p, uTime * 0.011);
float chromoNet = ridged3(pQuiet * 4.8 + swirlSeed * 0.56 + vec3(0.0, uTime * 0.025, 0.0));
float isHAlpha = step(0.5, uMode) * step(uMode, 1.5);
float is304    = step(1.5, uMode) * step(uMode, 2.5);
float is171    = step(2.5, uMode);
float proche = clamp((uZoom - 1.0) / 0.5, 0.0, 1.0);
float visible = 1.0 - clamp(isHAlpha + is304 + is171, 0.0, 1.0);
float baseTemp = 0.66 - 0.22 * proche
+ (sharpGranules - 0.50) * (0.50 - 0.12 * proche)
+ macroConv * 0.12
+ (chromoNet - 0.46) * mix(0.17, 0.05, visible)
+ (superFibril - 0.48) * mix(0.11, 0.04, visible)
+ filigree * (0.07 + 0.07 * min(uZoom, 1.0) + 0.20 * proche);
if (proche > 0.001) baseTemp = max(baseTemp, 0.34 * proche * visible);
if (isHAlpha > 0.5) {
float mottles = ridged3(pQuiet * 9.6 + swirlSeed * 0.95 + vec3(uTime * 0.032));
baseTemp = 0.55
+ (mottles - 0.46) * 0.38
+ (superFibril - 0.46) * 0.28
+ macroConv * 0.14
+ (sharpGranules - 0.5) * 0.15;
}
if (is304 > 0.5) {
float net304 = safePow(clamp(chromoNet * 0.78 + superFibril * 0.44, 0.0, 1.0), 1.65);
baseTemp = 0.39
+ net304 * 0.60
+ (sharpGranules - 0.5) * 0.28
+ macroConv * 0.12
+ filigree * 0.16;
}
if (is171 > 0.5) {
float silk = ridged3(pQuiet * 7.2 + swirlSeed * 1.25 - vec3(uTime * 0.028));
float polarHole = smoothstep(0.50, 0.92, abs(p.y));
baseTemp = 0.40
+ safePow(clamp(silk * 0.82 + superFibril * 0.38, 0.0, 1.0), 1.45) * 0.56
+ macroConv * 0.14
+ (sharpGranules - 0.5) * 0.10
- polarHole * 0.26;
}
float umbraMask = 0.0;
float penumbraMask = 0.0;
float plageBoost = 0.0;
float flareBoost = 0.0;
float waveGlow = 0.0;
float oneMinusMu = clamp(1.0 - mu, 0.0, 1.0);
float limbFaculaGain = 1.0 + 0.78 * safePow(oneMinusMu, 1.35);
float warpSpot = 2.0;   // commun aux taches, calculé à la première qui sert
for (int i = 0; i < 8; i++) {
vec3 sDir = uSpotPosRad[i].xyz;
float rad = uSpotPosRad[i].w;
float str = uSpotMeta[i].x * (0.78 + 0.28 * uActivity);
float tilt = uSpotMeta[i].y;
float span = uSpotMeta[i].z;
float slot = uSpotMeta[i].w;
float roughD = length(p - sDir);
float onde = getSlotVal(uFlareWaves, slot);
float portee = min(0.62, rad * 6.0 + span * 0.5);
if (roughD > (onde > 0.01 ? 0.64 : portee)) continue;
float bordPortee = 1.0 - smoothstep(portee * 0.75, portee, roughD);
vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), sDir));
vec3 north = normalize(cross(sDir, east));
float ct = cos(tilt);
float st = sin(tilt);
vec3 axU = east * ct + north * st;
vec3 axV = -east * st + north * ct;
vec3 rel = p - sDir;
float lu = dot(rel, axU);
float lv = dot(rel, axV);
float halfSpan = span * 0.5;
vec2 dLead = vec2(lu + halfSpan, lv);
vec2 dTrail = vec2(lu - halfSpan * 0.92, lv * 1.08);
float rLead = length(dLead);
float rTrail = length(dTrail);
float aLead = atan(dLead.y, dLead.x);
float aTrail = atan(dTrail.y, dTrail.x);
if (warpSpot > 1.0) warpSpot = snoise(p * 19.0 + vec3(uTime * 0.035)) * 0.22;
bool penombre = min(rLead, rTrail) < rad * 1.3;
float radFibLead = penombre ? 0.5 + 0.5 * sin(aLead * 24.0 + warpSpot * 9.5 + snoise(p * 34.0) * 2.4) : 0.0;
float radFibTrail = penombre ? 0.5 + 0.5 * sin(aTrail * 18.0 - warpSpot * 8.0 + snoise(p * 30.0) * 2.2) : 0.0;
float rL = rLead * (1.0 + warpSpot * 0.52);
float rT = rTrail * (1.0 - warpSpot * 0.48);
float umbL = 1.0 - smoothstep(rad * 0.16, rad * 0.35, rL);
float penL = (1.0 - smoothstep(rad * 0.27, rad * 0.90, rL)) * (0.45 + 0.55 * radFibLead);
float rad2 = rad * 0.72;
float umbT = 1.0 - smoothstep(rad2 * 0.14, rad2 * 0.33, rT);
float penT = (1.0 - smoothstep(rad2 * 0.25, rad2 * 0.86, rT)) * (0.42 + 0.58 * radFibTrail);
float umbralDots = filigree * 0.16;
umbraMask = max(umbraMask, clamp((umbL + umbT) * (1.0 - umbralDots) * str, 0.0, 1.0));
penumbraMask = max(penumbraMask, clamp((penL + penT) * 0.82 * str, 0.0, 1.0));
float plageDist = length(vec2(lu * 0.60, lv * 1.12));
float plageEnv = exp(-safePow(plageDist / (rad * 2.65), 1.85)) * bordPortee;
float dipPhase = (lv / max(rad, 0.04)) * 1.05 - (sq(lu) / max(sq(halfSpan), 0.002)) * 0.40 * sign(lv + 1e-4);
float dipoleArcs = 0.5 + 0.5 * sin(dipPhase * 6.2 + warpSpot * 11.5 + superFibril * 7.4);
float plageTex = clamp(chromoNet * 0.72 + filigree * 0.54 + dipoleArcs * 0.14 + superFibril * 0.22, 0.0, 1.38);
float facMask = plageEnv * smoothstep(0.30, 0.92, plageTex) * (1.0 - umbL * 0.92 - umbT * 0.88);
plageBoost += facMask * 0.265 * str * limbFaculaGain * mix(1.0, 1.52, isHAlpha + is171 + is304 * 0.65);
float eVal = getSlotVal(uEruptions, slot);
if (eVal > 0.005) {
float ribbonD = abs(lu + warpSpot * rad * 0.55);
float ribbonLen = exp(-sq(lv / (rad * 1.45)));
float ribbon = exp(-safePow(ribbonD / (rad * 0.40), 1.6)) * ribbonLen;
float flicker = 0.84 + 0.16 * sin(uTime * 6.5 + float(i) * 3.1 + warpSpot * 12.0);
flareBoost += (ribbon * 0.98 + plageEnv * 0.34) * eVal * flicker * (0.85 + 0.4 * uActivity);
}
float wProg = onde;
if (wProg > 0.01 && wProg < 0.99) {
float waveR = wProg * 0.56;
float ring = exp(-sq((roughD - waveR) / 0.026));
float waveFade = sin(wProg * PI) * (1.0 - wProg);
waveGlow += ring * waveFade * 0.28 * (0.65 + 0.5 * superFibril);
}
}
float spotVis = mix(1.0, 0.46, isHAlpha * 0.68 + is304 * 0.78 + is171);
baseTemp = mix(baseTemp, baseTemp * 0.42, penumbraMask * spotVis);
baseTemp = mix(baseTemp, 0.028, umbraMask * spotVis);
baseTemp += plageBoost + flareBoost + waveGlow;
vec3 pElev = normalize(p - viewLocal * (0.028 * mu));
vec3 filWarp = fbm3v(pElev * 3.8 + vec3(uTime * 0.015, 1.3, -2.1));
vec3 filFineWarp = swirlSeed * 0.55 + vec3(superFibril - 0.5, sharpGranules - 0.5, macroConv) * 0.45;
vec3 pFil = normalize(pElev + filWarp * 0.115 + filFineWarp * 0.022);
float barbField = 0.5 + 0.5 * snoise(pElev * 15.5 + filWarp * 1.6 + vec3(uTime * 0.033));
float filStrand = smoothstep(0.16, 0.88, superFibril * 0.65 + barbField * 0.35);
float fil = 0.0;
vec3 f1a = normalize(vec3(-0.18,  0.46, 0.87));
vec3 f1m = normalize(vec3( 0.14,  0.14, 0.98));
vec3 f1b = normalize(vec3( 0.58, -0.18, 0.79));
fil = max(fil, evalFilamentTrack(pFil, f1a, f1m, 0.027, barbField, 0.32, 0.0));
fil = max(fil, evalFilamentTrack(pFil, f1m, f1b, 0.026, barbField, 0.0, 0.30));
vec3 f2a = normalize(vec3(-0.78, -0.18, 0.60));
vec3 f2m = normalize(vec3(-0.52, -0.36, 0.77));
vec3 f2b = normalize(vec3(-0.22, -0.56, 0.80));
fil = max(fil, evalFilamentTrack(pFil, f2a, f2m, 0.025, barbField, 0.30, 0.0));
fil = max(fil, evalFilamentTrack(pFil, f2m, f2b, 0.023, barbField, 0.0, 0.34));
fil = max(fil, evalFilamentTrack(
pFil,
normalize(vec3( 0.46,  0.34, 0.82)),
normalize(vec3( 0.84,  0.53, 0.11)),
0.026, barbField, 0.32, 0.16
));
fil = max(fil, evalFilamentTrack(
pFil,
normalize(vec3(-0.74,  0.48, 0.47)),
normalize(vec3(-0.28,  0.66, 0.70)),
0.021, barbField, 0.36, 0.36
));
vec3 f5a = normalize(vec3(-0.22,  0.38, -0.90));
vec3 f5m = normalize(vec3(-0.72,  0.10, -0.68));
vec3 f5b = normalize(vec3(-0.96, -0.22, -0.16));
fil = max(fil, evalFilamentTrack(pFil, f5a, f5m, 0.026, barbField, 0.28, 0.0));
fil = max(fil, evalFilamentTrack(pFil, f5m, f5b, 0.024, barbField, 0.0, 0.26));
fil = max(fil, evalFilamentTrack(
pFil,
normalize(vec3( 0.88, -0.34, -0.33)),
normalize(vec3( 0.18,  0.24, -0.95)),
0.025, barbField, 0.28, 0.28
));
float filBreak = smoothstep(0.16, 0.74, 0.5 + 0.5 * fbm3(pElev * 8.4 + vec3(3.4, -2.1, uTime * 0.02)));
float filCore = fil * (0.42 + 0.58 * filStrand) * (0.38 + 0.62 * filBreak);
float filChannelGlow = smoothstep(0.02, 0.26, fil) * (1.0 - smoothstep(0.26, 0.72, fil)) * 0.095;
float diskAbsorb = smoothstep(0.10, 0.38, mu);
float limbEmit = (1.0 - smoothstep(0.02, 0.28, mu)) * filCore;
float filStrength = (isHAlpha > 0.5 ? 0.94 : (is304 > 0.5 ? 0.55 : (is171 > 0.5 ? 0.30 : 0.26))) * (0.84 + 0.22 * uActivity);
baseTemp += filChannelGlow * (1.0 - is171 * 0.5);
baseTemp = mix(baseTemp, mix(0.075, 0.20, 1.0 - isHAlpha), filCore * diskAbsorb * filStrength);
baseTemp += limbEmit * 0.38;
vec3 tangTowardCam = viewLocal - p * dot(viewLocal, p);
float tCamLen = length(tangTowardCam);
float bumpSlope = 0.0;
if (tCamLen > 0.08) {
vec3 pShift = normalize(p + (tangTowardCam / tCamLen) * 0.009);
float gNear = sampleTriplanarMap(uGranulationMap, pShift, 1.18).r;
bumpSlope = clamp((gNear - sharpGranules) * 0.55, -0.18, 0.18) * smoothstep(0.06, 0.65, oneMinusMu);
}
baseTemp += (sharpGranules - 0.5) * 0.055 * smoothstep(0.08, 0.55, mu) - bumpSlope * 0.19;
float limbDark = 1.0 - 0.46 * oneMinusMu - 0.27 * sq(oneMinusMu);
float euvLimbBright = (is171 * 0.36 + is304 * 0.18) * safePow(oneMinusMu, 2.5);
float tempLimb = baseTemp * mix(limbDark, 0.70 + 0.30 * limbDark, is171) + euvLimbBright;
float spiculeClump = 0.5 + 0.5 * snoise(p * 9.5 + vec3(uTime * 0.12));
float spiculeNoise = 0.55 + 0.45 * snoise(p * 36.0 + vec3(uTime * 0.68, -uTime * 0.53, uTime * 0.39));
float rimFlash = safePow(oneMinusMu, 5.8) * (0.18 + 0.24 * spiculeNoise * (0.55 + 0.75 * spiculeClump)) * (0.85 + 0.2 * uActivity);
vec3 col = solarPalette(tempLimb, uMode);
vec3 rimCol = prominencePalette(0.28 + 0.36 * spiculeNoise + flareBoost * 0.55, uMode);
col += rimCol * rimFlash * mix(0.88, 1.28, isHAlpha + is171 * 0.55);
if (uMode < 0.5) {
float warmEdge = safePow(oneMinusMu, 1.75);
col *= mix(vec3(1.0, 0.96, 0.90), vec3(1.12, 0.68, 0.34), warmEdge * 0.68);
}
if (seamGlow > 0.001) {
vec3 seamCol = mix(vec3(1.85, 0.52, 0.08), vec3(4.6, 3.1, 1.45), clamp(seamGlow * 0.38, 0.0, 1.0));
col += seamCol * seamGlow * 0.48;
}
if (dissolveEdge > 0.001) {
vec3 emberCol = mix(vec3(2.4, 0.62, 0.08), vec3(5.5, 4.4, 2.5), dissolveEdge);
col = mix(col, emberCol, safePow(dissolveEdge, 0.7));
}
if (uIsWedge < 0.5 && uHighlightLayer > 0.5 && uHighlightLayer < 4.5 && uCutProgress > 0.3) {
col *= mix(1.0, 0.76, smoothstep(0.3, 0.85, uCutProgress));
}
float alpha = uIsWedge > 0.5 ? (1.0 - smoothstep(0.68, 0.99, uWedgeDissolve)) : 1.0;
gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}
`;
  const PAROI_V = `
precision highp float;
attribute vec4 aWallCoord;
uniform float uCutAzimuth;
varying vec3 vCutPos;
varying vec3 vSunLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec4 vWallCoord;
vec3 rotYv(vec3 p, float a) {
float c = cos(a);
float s = sin(a);
return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
void main() {
vCutPos = position;
vSunLocalPos = rotYv(position, uCutAzimuth);
vWallCoord = aWallCoord;
vec4 wp = modelMatrix * vec4(position, 1.0);
vWorldPos = wp.xyz;
vWorldNormal = normalize(mat3(modelMatrix) * normal);
gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
  const PAROI_F = `
${COMMUN}
uniform sampler2D uGranulationMap;
uniform float uTime;
uniform float uMode;
uniform float uZoom;
uniform float uActivity;
uniform float uCutProgress;
uniform float uHighlightLayer;
uniform float uIsCap;
uniform float uWedgeDissolve;
varying vec3 vCutPos;
varying vec3 vSunLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec4 vWallCoord;
void main() {
gDx = dFdx(vSunLocalPos); gDy = dFdy(vSunLocalPos);
float r = length(vCutPos);
float sAng = vWallCoord.y;
float wallId = vWallCoord.z;
float edgeDist = vWallCoord.w;
float dissolveEdge = 0.0;
if (uIsCap > 0.5) {
if (uWedgeDissolve >= 0.995) discard;
if (uWedgeDissolve > 0.002) {
float nD = 0.5 + 0.5 * fbm3(vSunLocalPos * 6.2 + vec3(0.0, uTime * 0.2, 0.0));
float innerFirst = clamp((r - 0.25) * 0.85, 0.0, 0.65);
float field = nD * 0.62 + innerFirst * 0.52;
float thresh = uWedgeDissolve * 1.18 - 0.04;
if (field < thresh) discard;
dissolveEdge = 1.0 - smoothstep(thresh, thresh + 0.13, field);
}
}
vec3 dirSun = normalize(vSunLocalPos + vec3(1e-6));
vec3 dirCut = normalize(vCutPos + vec3(1e-6));
vec3 N = normalize(vWorldNormal);
vec3 V = normalize(cameraPosition - vWorldPos);
float ndv = abs(dot(N, V));
float wallSpan = 1.5707963;
float radN = clamp((r - R_CORE) / (R_TACHOCLINE - R_CORE), 0.0, 1.0);
vec3 rCol0 = vec3(0.85, 1.48, 2.25);
vec3 rCol1 = vec3(1.58, 0.96, 0.28);
vec3 rCol2 = vec3(1.02, 0.42, 0.062);
vec3 rCol3 = vec3(0.48, 0.115, 0.012);
vec3 radBase = mix(rCol0, rCol1, smoothstep(0.0, 0.25, radN));
radBase = mix(radBase, rCol2, smoothstep(0.20, 0.66, radN));
radBase = mix(radBase, rCol3, smoothstep(0.60, 1.00, radN));
float radWarp   = fbm3(vCutPos * 6.4 - dirCut * (uTime * 0.029));
float diffWave1 = sin(r * 46.0 - uTime * 0.53 + radWarp * 3.2);
float diffWave2 = sin(r * 92.0 - uTime * 0.31 - snoise(vCutPos * 13.5) * 2.5);
float radTex    = ridged3(vCutPos * 8.8 + vec3(uTime * 0.037, -uTime * 0.029, uTime * 0.031));
float scA = snoise(vCutPos * 38.0 + vec3(uTime * 0.51, -uTime * 0.43, uTime * 0.31));
float scB = snoise(vCutPos * 60.0 - vec3(uTime * 0.67, uTime * 0.53, -uTime * 0.61));
float scatterSpark = safePow(smoothstep(0.52, 0.94, scA * 0.55 + scB * 0.45), 2.5);
float coreBounce = exp(-max(r - R_CORE, 0.0) * 18.0)
* (0.62 + 0.12 * sin(uTime * 2.37 + radWarp * 3.2));
vec3 radColor = radBase
* (0.80 + 0.10 * diffWave1 + 0.045 * diffWave2 + 0.17 * radWarp + 0.15 * (radTex - 0.45))
+ mix(vec3(1.55, 2.25, 3.15), vec3(2.65, 1.72, 0.55), radN) * scatterSpark * 0.32
+ vec3(0.32, 1.08, 2.45) * coreBounce * 0.72;
float dTacho = abs(r - R_TACHOCLINE);
float shearNoise = snoise(vec3(dirCut.x * 16.0 + uTime * 0.44, dirCut.y * 16.0 - uTime * 0.24, dirCut.z * 16.0 + r * 52.0));
float shearBand = exp(-sq(dTacho / 0.012)) * (0.72 + 0.52 * shearNoise);
float shearRipple = exp(-sq(dTacho / 0.026)) * (0.5 + 0.5 * sin(sAng * wallSpan * 30.0 + uTime * 1.25 + shearNoise * 4.5));
vec3 convColor = radColor;
float convMask = smoothstep(R_TACHOCLINE - 0.015, R_TACHOCLINE + 0.015, r);
if (convMask > 0.001) {
float cN = clamp((r - R_TACHOCLINE) / (1.0 - R_TACHOCLINE), 0.0, 1.0);
float depthFromSurf = 1.0 - r;
vec3 plumeSwirl = fbm3v(vSunLocalPos * 10.5 - dirSun * (uTime * 0.42));
vec3 tangSwirl = plumeSwirl - dirSun * dot(plumeSwirl, dirSun);
vec3 curvedDir = normalize(dirSun + tangSwirl * (depthFromSurf * 1.15));
float zDet = mix(0.24, 0.88, uZoom);
vec3 surfSwirl;
vec4 gSurf = evalSharedGranulation(uGranulationMap, curvedDir, uTime, zDet, surfSwirl);
float surfGran  = gSurf.x;
float surfFilig = gSurf.y;
float surfMacro = gSurf.w;
vec3 pRise = vSunLocalPos * 1.65 - dirSun * (uTime * 0.14) + tangSwirl * 0.14;
vec3 pSink = vSunLocalPos * 2.05 + dirSun * (uTime * 0.17) - tangSwirl * 0.12;
vec3 texRise = sampleTriplanarMap(uGranulationMap, pRise, 1.0);
vec3 texSink = sampleTriplanarMap(uGranulationMap, pSink, 1.0);
float majorCount = 6.0;
float sNorm = clamp((sAng - 0.04) / 0.92, 0.0, 1.0);
float bendNoise = fbm3(vSunLocalPos * 6.8 - dirSun * (uTime * 0.24));
float turbUp = ridged3(vSunLocalPos * 12.0 - dirSun * (uTime * 0.56) + plumeSwirl * 0.48);
float turbDn = snoise(vSunLocalPos * 17.5 + dirSun * (uTime * 0.64) + vec3(3.1, -2.4, 1.7));
float warpedPhase = sNorm * majorCount * PI + bendNoise * 0.68 * sin(cN * PI);
float archWave = -cos(warpedPhase);
float capFlare = smoothstep(0.45, 0.92, cN) * 0.18;
float upPlume = smoothstep(-0.26, 0.72, archWave + capFlare + (turbUp - 0.45) * 0.34);
float downWidth = mix(0.46, 0.28, cN);
float downFunnel = safePow(clamp((-archWave - (1.0 - downWidth * 2.15)) / max(downWidth * 2.15, 0.1), 0.0, 1.0), 1.45);
float subBranch = safePow(smoothstep(0.62, 0.98, 1.0 - abs(sin(warpedPhase * 2.0 + turbDn * 0.65))), 2.2)
* smoothstep(0.28, 0.85, cN) * 0.45;
float downTotal = clamp(downFunnel * (0.76 + 0.32 * (0.5 + 0.5 * turbDn)) + subBranch, 0.0, 1.0);
float riseWaves = 0.5 + 0.5 * sin(cN * 20.0 - uTime * 2.75 + bendNoise * 3.0 + texRise.r * 2.4);
float sinkWaves = 0.5 + 0.5 * sin(cN * 24.0 + uTime * 3.35 - turbDn * 2.6 - texSink.b * 2.2);
float deepTemp = 0.44
+ upPlume * (0.28 + 0.18 * (texRise.r * 0.5 + turbUp * 0.5) + 0.09 * riseWaves)
- downTotal * (0.38 + 0.14 * sinkWaves + 0.08 * (1.0 - texSink.r))
+ (1.0 - cN) * 0.10;
float surfUp   = smoothstep(0.30, 0.84, surfGran);
float surfDown = safePow(smoothstep(0.50, 0.12, surfGran), 1.35);
float nearSurfTemp = 0.56
+ (surfGran - 0.48) * 0.50
+ surfUp * (0.11 + 0.10 * riseWaves) * (1.0 - smoothstep(0.92, 1.0, cN))
- surfDown * (0.34 + 0.14 * sinkWaves * (1.0 - smoothstep(0.92, 1.0, cN)))
- downFunnel * 0.14 * (1.0 - smoothstep(0.86, 1.0, cN))
+ surfFilig * 0.15 * smoothstep(0.68, 1.0, cN)
+ surfMacro * 0.11;
float surfBlend = smoothstep(0.46, 0.96, cN);
float convTemp = mix(deepTemp, nearSurfTemp, surfBlend);
convColor = convectivePalette(convTemp);
float rimMatch = smoothstep(0.84, 0.996, cN);
float surfMatchTemp = clamp(0.64 + (surfGran - 0.50) * 0.44 + surfMacro * 0.12 + surfFilig * 0.12, 0.08, 1.25);
vec3 surfMatchCol = solarPalette(surfMatchTemp, uMode);
convColor = mix(convColor, surfMatchCol, rimMatch * mix(0.76, 0.94, step(0.5, uMode)));
}
vec3 col = mix(radColor, convColor, convMask);
col += vec3(2.35, 1.42, 0.42) * shearBand * 0.48 + vec3(1.65, 0.78, 0.16) * shearRipple * 0.14;
float wallTone = wallId < 0.5 ? 1.02 : (wallId < 1.5 ? 0.84 : 0.94);
float viewShade = 0.84 + 0.18 * safePow(ndv, 0.45);
float cornerAO = mix(0.70, 1.0, smoothstep(0.0, 0.105, edgeDist));
float cornerSeam = exp(-sq(edgeDist / 0.0042)) * 0.08;
col *= wallTone * viewShade * cornerAO;
col += vec3(0.52, 0.30, 0.10) * cornerSeam;
float photoLip = exp(-sq((1.0 - r) / 0.0068));
col += vec3(1.85, 1.12, 0.38) * photoLip * 0.26;
float cavityReveal = smoothstep(0.08, 0.52, uCutProgress);
col *= mix(0.45, 1.0, cavityReveal);
if (uIsCap < 0.5 && uHighlightLayer > 0.5) {
float hl = 0.0;
if (abs(uHighlightLayer - 2.0) < 0.5) {
hl = smoothstep(R_CORE - 0.01, R_CORE + 0.02, r) * (1.0 - smoothstep(R_TACHOCLINE - 0.02, R_TACHOCLINE + 0.01, r));
} else if (abs(uHighlightLayer - 3.0) < 0.5) {
hl = exp(-sq((r - R_TACHOCLINE) / 0.028));
} else if (abs(uHighlightLayer - 4.0) < 0.5) {
hl = smoothstep(R_TACHOCLINE - 0.01, R_TACHOCLINE + 0.02, r) * (1.0 - smoothstep(0.975, 1.002, r));
} else if (abs(uHighlightLayer - 5.0) < 0.5) {
hl = smoothstep(0.90, 0.992, r);
}
float pulse = 0.90 + 0.10 * sin(uTime * 3.0);
col *= mix(0.58, 1.16 * pulse, hl);
if (abs(uHighlightLayer - 3.0) < 0.5) {
col += vec3(2.2, 1.45, 0.55) * hl * 0.52 * pulse;
}
}
if (uIsCap > 0.5) {
col *= 0.88;
if (dissolveEdge > 0.001) {
vec3 ember = mix(vec3(2.5, 0.65, 0.08), vec3(5.4, 4.4, 2.7), dissolveEdge);
col = mix(col, ember, safePow(dissolveEdge, 0.68));
}
}
float alpha = uIsCap > 0.5 ? (1.0 - smoothstep(0.68, 0.99, uWedgeDissolve)) : 1.0;
gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
}
`;
  const COEUR_V = `
precision highp float;
varying vec3 vLocalDir;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
vLocalDir = normalize(position);
vec4 wp = modelMatrix * vec4(position, 1.0);
vWorldPos = wp.xyz;
vWorldNormal = normalize(mat3(modelMatrix) * normal);
gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
  const COEUR_F = `
${COMMUN}
uniform float uTime;
uniform float uActivity;
uniform float uCutProgress;
uniform float uHighlightLayer;
varying vec3 vLocalDir;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
vec3 p = normalize(vLocalDir);
vec3 N = normalize(vWorldNormal);
vec3 V = normalize(cameraPosition - vWorldPos);
float mu = clamp(abs(dot(N, V)), 0.0, 1.0);
vec3 flow = snoise3(p * 4.5 + vec3(uTime * 0.55, -uTime * 0.42, 0.0));
float plasma = fbm3(p * 6.5 + flow * 0.72 + vec3(uTime * 0.35));
float ridge  = ridged3(p * 9.5 - flow * 0.85 - vec3(uTime * 0.48));
float flashA = safePow(smoothstep(0.42, 0.92, snoise(p * 11.0 + vec3(uTime * 1.45, -uTime * 1.15, uTime * 0.95))), 2.6);
float flashB = safePow(smoothstep(0.46, 0.94, snoise(p * 18.0 - vec3(uTime * 1.95, uTime * 1.65, -uTime * 1.35))), 2.8);
float pulseWave = 0.5 + 0.5 * sin(length(flow) * 9.5 - uTime * 4.2);
float heartBeat = 0.93 + 0.07 * sin(uTime * 2.6) + 0.04 * sin(uTime * 6.1);
vec3 cDeep  = vec3(0.055, 0.28, 1.18);
vec3 cMid   = vec3(0.22,  0.86, 2.25);
vec3 cHot   = vec3(0.85,  1.6,  2.6);
vec3 cFlash = vec3(2.6,   3.1,  4.1);
float eSculpt = clamp(0.14 + (plasma * 0.5 + 0.5) * 0.38 + safePow(ridge, 1.35) * 0.54
+ (flashA * 0.72 + flashB * 0.62) * (0.8 + 0.3 * uActivity)
+ pulseWave * 0.10, 0.0, 1.7);
vec3 col = mix(cDeep, cMid, smoothstep(0.18, 0.52, eSculpt));
col = mix(col, cHot, smoothstep(0.50, 0.92, eSculpt));
col = mix(col, cFlash, smoothstep(0.94, 1.48, eSculpt));
float dome = 0.52 + 0.62 * safePow(mu, 0.72);
float rimGlow = safePow(1.0 - mu, 2.2) * (0.45 + 0.55 * ridge);
col = col * dome + vec3(0.18, 0.92, 2.35) * rimGlow * 0.55;
col *= heartBeat * mix(0.5, 1.0, smoothstep(0.10, 0.55, uCutProgress));
if (uHighlightLayer > 0.5) {
if (abs(uHighlightLayer - 1.0) < 0.5) {
col *= 1.18 + 0.10 * sin(uTime * 3.4);
} else {
col *= 0.62;
}
}
gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
  const AURA_V = `
precision highp float;
varying vec3 vCutPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
vCutPos = position;
vec4 wp = modelMatrix * vec4(position, 1.0);
vWorldPos = wp.xyz;
vWorldNormal = normalize(mat3(modelMatrix) * normal);
gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
  const AURA_F = `
${COMMUN}
uniform float uTime;
uniform float uCutProgress;
uniform float uHighlightLayer;
varying vec3 vCutPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
float dCut = evalOctantDist(vCutPos);
if (dCut < -0.004) discard;
float cutFade = smoothstep(-0.004, 0.025, dCut);
vec3 N = normalize(vWorldNormal);
vec3 V = normalize(cameraPosition - vWorldPos);
float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
float shell = safePow(ndv, 1.75) * (1.0 - safePow(ndv, 5.5) * 0.32);
float shimmer = 0.80 + 0.28 * snoise(normalize(vCutPos) * 9.0 - vec3(uTime * 0.9));
float reveal = smoothstep(0.18, 0.72, uCutProgress);
float hlGain = uHighlightLayer > 0.5 ? (abs(uHighlightLayer - 1.0) < 0.5 ? 1.45 : 0.45) : 1.0;
vec3 col = mix(vec3(0.55, 1.35, 2.75), vec3(1.85, 2.45, 3.25), ndv)
* shell * shimmer * cutFade * reveal * hlGain * 0.48;
gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
  const FUSION_V = `
precision highp float;
attribute vec3 aCenter;
attribute vec3 aOffset;
attribute vec4 aMeta;
uniform float uTime;
uniform float uPixelRatio;
uniform float uCutProgress;
uniform float uFlowOpacity;
uniform float uHighlightLayer;
varying float vAlpha;
varying float vRole;
void main() {
float t = fract(aMeta.x + uTime * aMeta.y);
float role = aMeta.z;
vRole = role;
vec3 pos = aCenter;
float alpha = 0.0;
float sizeScale = 1.0;
if (role < 1.5) {
float u = clamp(t / 0.54, 0.0, 1.0);
float approach = 1.0 - u * u;
pos = aCenter + aOffset * approach;
alpha = smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.49, 0.56, t)) * 0.92;
sizeScale = 0.85 + 0.45 * u;
} else if (role < 2.5) {
float dt = t - 0.54;
if (dt >= -0.02 && dt <= 0.24) {
float u = clamp((dt + 0.02) / 0.26, 0.0, 1.0);
alpha = smoothstep(0.0, 0.16, u) * pow(max(1.0 - u, 1e-4), 2.2) * 1.25;
sizeScale = 0.55 + u * 1.65;
}
} else {
if (t >= 0.54) {
float u = (t - 0.54) / 0.46;
pos = aCenter + aOffset * pow(max(u, 1e-4), 0.78);
alpha = smoothstep(0.0, 0.12, u) * pow(max(1.0 - u, 1e-4), 1.45) * 0.90;
sizeScale = 1.15 - 0.45 * u;
}
}
float reveal = smoothstep(0.26, 0.78, uCutProgress) * uFlowOpacity;
float hlGain = uHighlightLayer > 0.5 ? (abs(uHighlightLayer - 1.0) < 0.5 ? 1.45 : 0.35) : 1.0;
vAlpha = alpha * reveal * hlGain;
vec4 wp = modelMatrix * vec4(pos, 1.0);
vec4 mv = viewMatrix * wp;
gl_Position = projectionMatrix * mv;
float dist = max(-mv.z, 0.8);
gl_PointSize = vAlpha > 0.01
? clamp(aMeta.w * sizeScale * uPixelRatio * (3.6 / dist), 1.5, 16.0)
: 0.0;
}
`;
  const FUSION_F = `
precision highp float;
varying float vAlpha;
varying float vRole;
void main() {
if (vAlpha < 0.01) discard;
vec2 c = gl_PointCoord - vec2(0.5);
float d2 = dot(c, c);
if (d2 > 0.25) discard;
float core = exp(-d2 * 30.0);
float halo = exp(-d2 * 10.0);
vec3 col;
if (vRole < 1.5) {
col = mix(vec3(0.55, 1.95, 3.80), vec3(3.2, 4.2, 5.2), core) * (core * 0.9 + halo * 0.35);
} else if (vRole < 2.5) {
float rd = (sqrt(d2) - 0.24) / 0.08;
float ring = exp(-(rd * rd)) * 0.45;
col = vec3(3.2, 4.4, 6.0) * (core * 0.95 + halo * 0.38 + ring);
} else {
col = vec3(3.6, 3.45, 2.75) * (core * 0.88 + halo * 0.30);
}
gl_FragColor = vec4(max(col * vAlpha, vec3(0.0)), 1.0);
}
`;
  const PHOTON_V = `
precision highp float;
attribute vec4 aWalkMeta;
uniform float uTime;
uniform float uCutProgress;
uniform float uFlowOpacity;
uniform float uHighlightLayer;
varying float vGlow;
varying float vRadProg;
varying float vAcross;
void main() {
float s = aWalkMeta.x;
float head = fract(aWalkMeta.y + uTime * aWalkMeta.z);
float behind = head - s;
float trailLen = 0.28;
float glow = 0.0;
if (behind >= 0.0 && behind <= trailLen) {
float u = 1.0 - behind / trailLen;
glow = pow(max(u, 1e-4), 1.65);
}
float ghost = behind > trailLen ? exp(-(behind - trailLen) * 3.4) * 0.22 : 0.0;
float endFade = smoothstep(0.0, 0.05, head) * smoothstep(1.0, 0.90, head)
* smoothstep(0.0, 0.04, s) * smoothstep(1.0, 0.94, s);
float reveal = smoothstep(0.28, 0.80, uCutProgress) * uFlowOpacity;
float hlGain = uHighlightLayer > 0.5 ? (abs(uHighlightLayer - 2.0) < 0.5 ? 1.80 : 0.28) : 1.0;
vGlow = (glow + ghost) * endFade * reveal * hlGain;
vRadProg = s;
vAcross = aWalkMeta.w;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
  const PHOTON_F = `
precision highp float;
varying float vGlow;
varying float vRadProg;
varying float vAcross;
void main() {
if (vGlow < 0.008) discard;
float av = abs(vAcross);
float profile = exp(-(av * av) * 5.2) * (1.0 - smoothstep(0.82, 1.0, av));
vec3 inner = vec3(1.55, 2.55, 3.85);
vec3 mid   = vec3(3.15, 2.75, 1.65);
vec3 outer = vec3(3.05, 1.68, 0.45);
vec3 col = mix(mix(inner, mid, smoothstep(0.0, 0.46, vRadProg)), outer, smoothstep(0.42, 1.0, vRadProg));
gl_FragColor = vec4(max(col * vGlow * profile * 0.5, vec3(0.0)), 1.0);
}
`;
  const NOEUD_V = `
precision highp float;
attribute vec4 aNodeMeta;
uniform float uTime;
uniform float uPixelRatio;
uniform float uCutProgress;
uniform float uFlowOpacity;
uniform float uHighlightLayer;
varying float vAlpha;
varying float vRadProg;
varying float vIsHead;
void main() {
float s = aNodeMeta.x;
float head = fract(aNodeMeta.y + uTime * aNodeMeta.z);
float behind = head - s;
float bn = behind / 0.016;
float hit = exp(-(bn * bn));
float afterglow = (behind > 0.0 && behind < 0.16) ? pow(max(1.0 - behind / 0.16, 1e-4), 2.6) * 0.48 : 0.0;
float endFade = smoothstep(0.0, 0.05, head) * smoothstep(1.0, 0.90, head);
float reveal = smoothstep(0.28, 0.80, uCutProgress) * uFlowOpacity;
float hlGain = uHighlightLayer > 0.5 ? (abs(uHighlightLayer - 2.0) < 0.5 ? 1.80 : 0.30) : 1.0;
vAlpha = (hit + afterglow) * endFade * reveal * hlGain;
vRadProg = s;
vIsHead = hit;
vec4 wp = modelMatrix * vec4(position, 1.0);
vec4 mv = viewMatrix * wp;
gl_Position = projectionMatrix * mv;
float dist = max(-mv.z, 0.8);
gl_PointSize = vAlpha > 0.015
? clamp(aNodeMeta.w * (0.75 + hit * 1.15) * uPixelRatio * (3.5 / dist), 1.2, 11.0)
: 0.0;
}
`;
  const NOEUD_F = `
precision highp float;
varying float vAlpha;
varying float vRadProg;
varying float vIsHead;
void main() {
if (vAlpha < 0.015) discard;
vec2 c = gl_PointCoord - vec2(0.5);
float d2 = dot(c, c);
if (d2 > 0.25) discard;
float falloff = exp(-d2 * 24.0);
vec3 tint = mix(vec3(1.9, 2.6, 3.6), vec3(3.1, 2.1, 0.95), vRadProg);
vec3 col = mix(tint, vec3(4.4, 4.3, 4.0), vIsHead * 0.65);
gl_FragColor = vec4(max(col * falloff * vAlpha * 0.52, vec3(0.0)), 1.0);
}
`;
  const CONV_V = `
precision highp float;
attribute vec4 aFlowMeta;
attribute float aRibbonV;
uniform float uTime;
uniform float uCutProgress;
uniform float uFlowOpacity;
uniform float uHighlightLayer;
varying float vLoopT;
varying float vHead;
varying float vRadVel;
varying float vAcross;
varying float vVis;
void main() {
float reveal = smoothstep(0.30, 0.82, uCutProgress) * uFlowOpacity;
float hlGain = uHighlightLayer > 0.5
? ((abs(uHighlightLayer - 4.0) < 0.5 || abs(uHighlightLayer - 5.0) < 0.5) ? 1.68 : 0.25)
: 1.0;
vLoopT = aFlowMeta.x;
vHead = fract(aFlowMeta.y + uTime * aFlowMeta.z);
vRadVel = aFlowMeta.w;
vAcross = aRibbonV;
vVis = reveal * hlGain;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
  const CONV_F = `
precision highp float;
varying float vLoopT;
varying float vHead;
varying float vRadVel;
varying float vAcross;
varying float vVis;
float evalCometArrow(float distBehind, float av) {
if (distBehind < 0.0 || distBehind > 0.34) return 0.0;
float halfW;
float coreBoost = 1.0;
if (distBehind < 0.048) {
float k = distBehind / 0.048;
halfW = mix(0.08, 0.96, k);
coreBoost = 1.45;
} else {
float k = (distBehind - 0.048) / 0.292;
halfW = mix(0.46, 0.06, k);
}
float maskAcross = 1.0 - smoothstep(halfW * 0.32, halfW + 0.06, av);
float tailFade = distBehind < 0.048
? smoothstep(0.0, 0.012, distBehind)
: pow(max(1.0 - (distBehind - 0.048) / 0.292, 1e-4), 1.55);
return maskAcross * tailFade * coreBoost;
}
void main() {
if (vVis < 0.01) discard;
float av = abs(vAcross);
float d1 = fract(vHead - vLoopT);
float d2 = fract(vHead + 0.5 - vLoopT);
float c = max(evalCometArrow(d1, av), evalCometArrow(d2, av));
float rail = exp(-(av * av) * 14.0) * 0.075;
float strength = (c + rail) * vVis;
if (strength < 0.01) discard;
float u = clamp(vRadVel * 0.5 + 0.5, 0.0, 1.0);
vec3 coldDown = vec3(1.65, 0.14, 0.065);
vec3 horiz    = vec3(2.25, 0.88, 0.14);
vec3 hotUp    = vec3(3.95, 3.25, 1.65);
vec3 col = mix(mix(coldDown, horiz, smoothstep(0.0, 0.48, u)), hotUp, smoothstep(0.48, 1.0, u));
float gain = mix(0.72, 0.84, u);
gl_FragColor = vec4(max(col * strength * gain, vec3(0.0)), 1.0);
}
`;
  const GRAINE_V = `
precision highp float;
attribute vec4 aSeedMeta;
uniform float uTime;
uniform float uPixelRatio;
uniform float uCutProgress;
uniform float uFlowOpacity;
uniform float uHighlightLayer;
varying float vAlpha;
varying float vRadVel;
void main() {
float t = aSeedMeta.x;
float h1 = fract(aSeedMeta.y + uTime * aSeedMeta.z);
float h2 = fract(h1 + 0.5);
float d1 = min(abs(h1 - t), 1.0 - abs(h1 - t));
float d2 = min(abs(h2 - t), 1.0 - abs(h2 - t));
float dm = min(d1, d2) / 0.032;
float peak = exp(-(dm * dm));
float reveal = smoothstep(0.30, 0.82, uCutProgress) * uFlowOpacity;
float hlGain = uHighlightLayer > 0.5
? ((abs(uHighlightLayer - 4.0) < 0.5 || abs(uHighlightLayer - 5.0) < 0.5) ? 1.75 : 0.28)
: 1.0;
vAlpha = peak * reveal * hlGain;
vRadVel = aSeedMeta.w;
vec4 wp = modelMatrix * vec4(position, 1.0);
vec4 mv = viewMatrix * wp;
gl_Position = projectionMatrix * mv;
float dist = max(-mv.z, 0.8);
gl_PointSize = vAlpha > 0.02
? clamp(2.4 * uPixelRatio * (3.6 / dist), 1.2, 7.5)
: 0.0;
}
`;
  const GRAINE_F = `
precision highp float;
varying float vAlpha;
varying float vRadVel;
void main() {
if (vAlpha < 0.02) discard;
vec2 c = gl_PointCoord - vec2(0.5);
float d2 = dot(c, c);
if (d2 > 0.25) discard;
float falloff = exp(-d2 * 24.0);
float u = clamp(vRadVel * 0.5 + 0.5, 0.0, 1.0);
vec3 col = mix(vec3(1.55, 0.20, 0.06), vec3(4.1, 3.25, 1.65), u);
gl_FragColor = vec4(max(col * falloff * vAlpha * 0.78, vec3(0.0)), 1.0);
}
`;
  const SPICULE_V = `
precision highp float;
varying vec2 vPlane;
void main() {
vPlane = position.xy;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
  const SPICULE_F = `
${COMMUN}
uniform float uTime;
uniform float uMode;
uniform float uActivity;
uniform vec3 uCamRight;
uniform vec3 uCamUp;
uniform mat3 uInvSunRot;
uniform vec3 uEruptions;
uniform vec3 uEruptDirs[3];
uniform float uCutProgress;
uniform float uCutAzimuth;
varying vec2 vPlane;
void main() {
float r = length(vPlane);
if (r < 0.972 || r > 1.14) discard;
vec2 dir2 = vPlane / max(r, 1e-5);
vec3 worldLimbDir = normalize(uCamRight * dir2.x + uCamUp * dir2.y);
vec3 localDir = normalize(uInvSunRot * worldLimbDir);
float cutMask = 1.0;
if (uCutProgress > 0.10) {
vec3 qLimb = rotY(localDir, -uCutAzimuth);
float dCut = evalOctantDist(qLimb);
float inHole = smoothstep(-0.015, 0.035, dCut);
cutMask = 1.0 - inHole * smoothstep(0.12, 0.42, uCutProgress);
if (cutMask < 0.01) discard;
}
float h = r - 0.996;
vec3 tiltDir = normalize(localDir + vec3(0.0, localDir.y * 0.14, 0.0) * max(h, 0.0) * 14.0);
float eruptBoost = 0.0;
eruptBoost += safePow(max(dot(localDir, uEruptDirs[0]), 0.0), 10.0) * uEruptions.x;
eruptBoost += safePow(max(dot(localDir, uEruptDirs[1]), 0.0), 10.0) * uEruptions.y;
eruptBoost += safePow(max(dot(localDir, uEruptDirs[2]), 0.0), 10.0) * uEruptions.z;
float sp1 = snoise(tiltDir * 36.0 - localDir * (h * 24.0 - uTime * 0.97));
float sp2 = snoise(tiltDir * 78.0 - localDir * (h * 40.0 - uTime * 1.57) + vec3(7.3, -4.1, 2.9));
float bushClump = smoothstep(-0.35, 0.72, snoise(localDir * 11.5 + vec3(uTime * 0.071, -uTime * 0.053, 0.0)));
float tufts = smoothstep(-0.02, 0.86, sp1 * 0.58 + sp2 * 0.42);
float macroHeight = 0.28 + 0.72 * bushClump;
float activeBelt = 0.72 + 0.48 * exp(-sq((abs(localDir.y) - 0.26) / 0.26));
float maxH = (0.017 + 0.032 * macroHeight * activeBelt + 0.026 * eruptBoost) * (0.8 + 0.25 * uActivity);
float hp = max(h, 0.0);
float innerSoft = smoothstep(0.984, 0.999, r);
float spiculeBody = smoothstep(maxH, 0.0, hp) * tufts * (0.45 + 0.72 * bushClump);
float tallWisps = smoothstep(maxH * 1.85, 0.0, hp) * safePow(tufts, 2.8) * bushClump * 0.62;
float chromoSkin = exp(-hp * 118.0) * (0.58 + 0.34 * sp1);
float innerGlow = exp(-hp * 27.0) * (0.18 + 0.16 * bushClump + 0.42 * eruptBoost);
float insideFade = r < 0.999 ? smoothstep(0.984, 0.999, r) * 0.28 : 1.0;
float total = (chromoSkin * 0.74 + spiculeBody * 0.86 + tallWisps + innerGlow) * innerSoft * insideFade * cutMask;
total *= 1.0 - smoothstep(1.085, 1.14, r);
float temp = clamp(0.62 - hp * 16.5 + tufts * 0.24 + eruptBoost * 0.62, 0.04, 1.38);
vec3 col = prominencePalette(temp, uMode) * total * (0.76 + 0.24 * uActivity);
gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
  const PROTUB_V = `
precision highp float;
attribute vec4 aArchMeta;
attribute vec4 aArchStyle;
attribute vec3 aAnchorDir;
uniform float uTime;
uniform float uActivity;
uniform vec3 uEruptions;
varying vec2 vUv;
varying vec4 vMeta;
varying vec4 vStyle;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vSlotErupt;
float getSlot(vec3 v, float slot) {
if (slot < -0.5) return 0.0;
if (slot < 0.5) return v.x;
if (slot < 1.5) return v.y;
return v.z;
}
void main() {
vUv = uv;
vMeta = aArchMeta;
vStyle = aArchStyle;
float seed = aArchMeta.x;
float eruptWeight = aArchMeta.z;
float slot = aArchStyle.x;
float isHedgerow = aArchStyle.y;
float lift = aArchStyle.z;
float isSurge = aArchStyle.w;
float eVal = getSlot(uEruptions, slot);
vSlotErupt = eVal;
vec3 pos = position;
vec3 radial = normalize(aAnchorDir);
float waveSlow = sin(uTime * 0.55 + uv.x * 5.2 + seed * 3.7);
float waveFast = sin(uTime * 1.45 - uv.x * 11.0 + seed * 7.1);
float breath = (0.013 * waveSlow + 0.004 * waveFast) * lift * (0.7 + 0.4 * uActivity);
vec3 refAxis = abs(radial.y) > 0.90 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
vec3 swayCross = cross(radial, refAxis);
vec3 swayAxis = length(swayCross) > 1e-4 ? normalize(swayCross) : vec3(1.0, 0.0, 0.0);
float sway = sin(uTime * 0.42 + uv.x * 4.4 + seed * 2.3) * 0.017 * lift;
float eruptExpand = eVal * eruptWeight * lift * (isSurge > 0.5 ? 0.35 : 0.27) * (0.75 + 0.35 * uActivity);
float eruptTwist = eVal * eruptWeight * sin(uv.x * 6.2831853 + uTime * 1.2 + seed) * 0.048 * lift;
float actLift = (uActivity - 1.0) * 0.055 * lift;
float hSpread = isHedgerow > 0.5 ? sin(uTime * 0.35 + uv.x * 8.0 + seed) * 0.009 * lift : 0.0;
pos += radial * (breath + eruptExpand + actLift + hSpread);
pos += swayAxis * (sway + eruptTwist);
vLocalPos = pos;
vec4 wp = modelMatrix * vec4(pos, 1.0);
vWorldPos = wp.xyz;
vWorldNormal = normalize(mat3(modelMatrix) * normal);
gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
  const PROTUB_F = `
${COMMUN}
uniform sampler2D uPlasmaStrandsMap;
uniform float uTime;
uniform float uMode;
uniform float uActivity;
uniform float uCutProgress;
uniform float uCutAzimuth;
varying vec2 vUv;
varying vec4 vMeta;
varying vec4 vStyle;
varying vec3 vLocalPos;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vSlotErupt;
void main() {
float u = vUv.x;
float v = vUv.y;
float seed = vMeta.x;
float flowSpeed = vMeta.y;
float intensity = vMeta.w;
float isHedgerow = vStyle.y;
float lift = vStyle.z;
float isSurge = vStyle.w;
float r3D = length(vWorldPos);
if (r3D < 0.985) discard;
float cutMask = 1.0;
if (uCutProgress > 0.10) {
vec3 q = rotY(normalize(vLocalPos), -uCutAzimuth);
float dCut = evalOctantDist(q);
float inOpen = smoothstep(-0.04, 0.06, dCut);
cutMask = 1.0 - inOpen * smoothstep(0.14, 0.48, uCutProgress);
if (cutMask < 0.01) discard;
}
vec3 rayDir = normalize(vWorldPos - cameraPosition);
vec3 toCenter = -cameraPosition;
float rPerp = length(toCenter - rayDir * dot(toCenter, rayDir));
float turbMacro = fbm3(vLocalPos * 7.2 - normalize(vLocalPos) * (uTime * 0.19) + vec3(seed * 1.7));
float turbFine  = snoise(vLocalPos * 19.5 + vec3(uTime * 0.27, -uTime * 0.21, seed * 3.1));
float wU = turbMacro * 0.16 + turbFine * 0.045;
float wV = turbMacro * 0.28 - turbFine * 0.095;
float t = uTime * flowSpeed;
float fiber = 0.0;
float knots = 0.0;
float veil  = 0.0;
if (isHedgerow > 0.5) {
vec2 uvVertA = vec2(v * 0.92 - uTime * 0.072 + wV * 0.55 + seed * 0.21, u * 2.15 + wU + seed * 0.37);
vec2 uvVertB = vec2(v * 1.55 - uTime * 0.118 - wV * 0.40 - seed * 0.13, u * 3.45 + turbFine * 0.08);
vec3 sA = texture2D(uPlasmaStrandsMap, uvVertA).rgb;
vec3 sB = texture2D(uPlasmaStrandsMap, uvVertB).rgb;
fiber = sA.r * 0.62 + sB.r * 0.50;
knots = (sA.g * 0.52 + sB.g * 0.52) * 0.68;
veil  = sA.b * 0.56 + sB.b * 0.44;
} else {
float apexFlow = u > 0.5 ? (u - uTime * abs(flowSpeed) * 0.72) : (u + uTime * abs(flowSpeed) * 0.72);
vec2 uvA = vec2(u * 1.15 - t * 0.46 + wU + seed * 0.17, v * 0.78 + wV + seed * 0.43);
vec2 uvB = vec2(apexFlow * 1.65 - wU * 0.7 + seed * 0.61, v * 1.25 - wV * 0.85);
vec3 sA = texture2D(uPlasmaStrandsMap, uvA).rgb;
vec3 sB = texture2D(uPlasmaStrandsMap, uvB).rgb;
fiber = sA.r * 0.56 + sB.r * 0.48;
knots = sA.g * 0.44 + sB.g * 0.66;
veil  = sA.b * 0.58 + sB.b * 0.42;
}
float cloudBreak = smoothstep(-0.42, 0.58, turbMacro * 0.72 + (veil - 0.42) * 0.85 + turbFine * 0.30);
float edgeNoise = (veil - 0.48) * 0.56 + turbMacro * 0.36 + turbFine * 0.14;
float vCentered = abs(v * 2.0 - 1.0);
float acrossRaw = 1.0 - smoothstep(0.06, 0.96, vCentered + edgeNoise * 0.52);
float acrossFade = safePow(acrossRaw, 1.48) * smoothstep(0.0, 0.025, acrossRaw);
float footProx = exp(-min(u, 1.0 - u) * 7.2);
float footFade = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.93, u);
float surfFade = smoothstep(0.980, 1.008, r3D);
float surgeFade = isSurge > 0.5 ? (1.0 - smoothstep(0.46, 0.96, u) * 0.72) : 1.0;
vec3 V = normalize(cameraPosition - vWorldPos);
float ndv = abs(dot(normalize(vWorldNormal), V));
float ribbonSoft = 0.24 + 0.76 * safePow(ndv, 0.62);
float coreFil = safePow(fiber, 1.55) * (0.48 + 0.52 * cloudBreak);
float brightRain = safePow(knots, 1.85) * (0.52 + 0.68 * vSlotErupt);
float wispyCloud = safePow(veil * (0.55 + 0.55 * cloudBreak), 1.38) * 0.64;
float footWeld = footProx * smoothstep(0.982, 1.006, r3D) * (1.0 - smoothstep(1.012, 1.085, r3D)) * 0.52;
float density = (coreFil * 0.72 + brightRain * 0.58 + wispyCloud + footWeld)
* acrossFade * footFade * surfFade * surgeFade * ribbonSoft * cutMask;
float altThin = mix(1.0, 0.42 + 0.58 * cloudBreak, smoothstep(0.25, 0.95, lift));
float eruptApex = vSlotErupt * safePow(lift, 0.9);
density *= altThin * (1.0 + eruptApex * 0.88);
float is171 = step(2.5, uMode);
float diskAtten = mix(mix(0.16, 0.44, is171), 1.15, smoothstep(0.945, 1.016, rPerp));
float temp = 0.14
+ coreFil * 0.36
+ brightRain * 0.52
+ footProx * 0.46
+ eruptApex * 0.58
- lift * (isHedgerow > 0.5 ? 0.26 : 0.20)
- vCentered * 0.22;
float twinkle = 0.93 + 0.07 * sin(uTime * 2.71 + u * 13.0 + seed * 5.0);
vec3 col = prominencePalette(temp, uMode) * density * intensity * diskAtten * twinkle * (0.68 + 0.30 * uActivity);
if (is171 > 0.5) col *= 1.18;
gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
  const COURONNE_V = `
precision highp float;
varying vec2 vPlane;
void main() {
vPlane = position.xy;
gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
  const COURONNE_F = `
${COMMUN}
uniform sampler2D uCoronaMap;
uniform float uTime;
uniform float uMode;
uniform float uActivity;
uniform float uPoleAngle;
uniform float uPoleTilt;
uniform vec3 uEruptions;
uniform vec2 uEruptScreenDir0;
uniform vec2 uEruptScreenDir1;
uniform float uCutGlow;
uniform vec2 uCutScreenDir;
varying vec2 vPlane;
vec2 rot2(vec2 p, float a) {
float c = cos(a);
float s = sin(a);
return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
void main() {
float r = length(vPlane);
if (r < 0.88 || r > 3.65) discard;
vec2 pAlign = rot2(vPlane, uPoleAngle);
float angle = atan(pAlign.y, pAlign.x);
float rn = clamp((r - 1.0) / 2.60, 0.0, 1.0);
float mapScale = 0.176;
float swayA = sin(uTime * 0.113 + rn * 2.4) * 0.042 + sin(uTime * 0.047 - rn * 1.1) * 0.018;
float swayB = -sin(uTime * 0.079 - rn * 1.9 + 1.4) * 0.050;
float rA = 1.0 + (r - 1.0) * (0.94 + 0.026 * sin(uTime * 0.171)) * 0.66;
float rB = 1.0 + (r - 1.0) * (1.06 - 0.026 * cos(uTime * 0.133)) * 0.72;
vec2 unitAlign = pAlign / max(r, 1e-5);
vec2 uvA = vec2(0.5) + rot2(unitAlign, swayA) * (rA * mapScale);
vec2 uvB = vec2(0.5) + rot2(unitAlign, swayB + 0.24 * uPoleTilt) * (rB * mapScale);
vec3 texA = texture2D(uCoronaMap, clamp(uvA, 0.002, 0.998)).rgb;
vec3 texB = texture2D(uCoronaMap, clamp(uvB, 0.002, 0.998)).rgb;
float logR = log(max(r, 0.92));
vec3 flowCoord = vec3(cos(angle) * 2.8, sin(angle) * 2.8, logR * 3.6 - uTime * 0.24);
float outflow1 = 0.5 + 0.5 * fbm3(flowCoord);
vec3 fineCoord = vec3(cos(angle) * 9.5, sin(angle) * 9.5, logR * 2.2 - uTime * 0.36);
float outflow2 = 0.5 + 0.5 * snoise(fineCoord);
float streamers = (texA.r * 0.62 + texB.r * 0.50) * (0.68 + 0.64 * outflow1) * (0.82 + 0.32 * outflow2);
float plumes    = (texA.g * 0.58 + texB.g * 0.48) * (0.72 + 0.52 * outflow2) * (1.0 - 0.45 * uPoleTilt);
float kfCorona  = (texA.b * 0.62 + texB.b * 0.38) * (0.86 + 0.26 * outflow1);
float d = max(r - 0.995, 0.0);
float eqBias = 0.86 + 0.28 * sq(cos(angle));
float innerAura = exp(-d * 13.0) * 0.26 * eqBias;
float midAura   = exp(-d * 5.2)  * 0.028 * eqBias;
float outerSilk = exp(-d * 2.5)  * 0.0038 * eqBias;
float streamerEnv = exp(-d * 1.95);
float plumeEnv    = exp(-d * 2.75);
float kfEnv       = exp(-d * 4.2);
vec2 vDir = vPlane / max(r, 1e-5);
float len0 = length(uEruptScreenDir0);
float len1 = length(uEruptScreenDir1);
float cme0 = len0 > 0.05
? safePow(max(dot(vDir, uEruptScreenDir0 / len0), 0.0), 7.0) * smoothstep(0.35, 0.85, len0) * uEruptions.x
: 0.0;
float cme1 = len1 > 0.05
? safePow(max(dot(vDir, uEruptScreenDir1 / len1), 0.0), 7.0) * smoothstep(0.35, 0.85, len1) * uEruptions.y
: 0.0;
float cmeWave = (cme0 + cme1) * exp(-d * 2.25) * (0.55 + 0.65 * outflow1) * 0.15;
float innerMask = smoothstep(0.92, 1.004, r);
float outerRaw = 1.0 - smoothstep(0.38, 0.92, rn);
float outerMask = safePow(outerRaw, 2.6) * smoothstep(0.0, 0.015, outerRaw);
float activityGain = 0.78 + 0.28 * uActivity;
float sFine = safePow(streamers, 1.38) * streamerEnv;
float pFine = safePow(plumes, 1.30) * plumeEnv;
float lum = (innerAura + midAura + outerSilk + sFine * 0.18 + pFine * 0.11 + kfCorona * kfEnv * 0.024 + cmeWave)
* innerMask * outerMask * activityGain;
vec3 tint = coronaTint(rn, uMode);
vec3 streamerTint = mix(tint, vec3(1.24, 0.94, 0.74), uMode < 0.5 ? 0.48 * smoothstep(0.04, 0.38, rn) : 0.18);
vec3 col = tint * lum + streamerTint * (sFine * 0.105 + pFine * 0.062) * innerMask * outerMask * activityGain;
if (uCutGlow > 0.005) {
float cLen = length(uCutScreenDir);
float dirMatch = cLen > 0.05
? safePow(max(dot(vDir, uCutScreenDir / cLen), 0.0), 2.8)
: 0.45;
float vent = exp(-d * 3.1) * dirMatch * (0.68 + 0.42 * outflow2) * innerMask * outerMask;
col += vec3(0.18, 0.52, 0.95) * vent * uCutGlow * 0.14;
}
gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
}
`;
  const PARTICULES_V = `
precision highp float;
const float PI = 3.14159265359;
const float CUT_NA_X =  0.707106781;
const float CUT_NA_Z =  0.707106781;
const float CUT_NB_X = -0.707106781;
const float CUT_NB_Z =  0.707106781;
attribute vec3 aP0;
attribute vec3 aP1;
attribute vec3 aP2;
attribute vec4 aMeta;
attribute float aSlot;
uniform float uTime;
uniform float uPixelRatio;
uniform float uActivity;
uniform vec3 uEruptions;
uniform float uCutProgress;
uniform float uCutAzimuth;
varying float vAlpha;
varying float vTemp;
varying float vKind;
float getSlot(vec3 v, float slot) {
if (slot < -0.5) return 0.0;
if (slot < 0.5) return v.x;
if (slot < 1.5) return v.y;
return v.z;
}
vec3 rotYv(vec3 p, float a) {
float c = cos(a);
float s = sin(a);
return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
void main() {
float kind = aMeta.w;
vKind = kind;
float eVal = getSlot(uEruptions, aSlot);
float speedScale = kind < 0.5 ? (1.0 + eVal * 0.9) : (1.0 + eVal * 0.65);
float t = fract(aMeta.x + uTime * aMeta.y * speedScale);
vec3 mid = aP1;
if (kind < 0.5 && eVal > 0.01) {
mid += normalize(aP1) * (eVal * 0.20);
}
float it = 1.0 - t;
vec3 pos = it * it * aP0 + 2.0 * it * t * mid + t * t * aP2;
float cutMask = 1.0;
if (uCutProgress > 0.12) {
vec3 q = rotYv(normalize(pos), -uCutAzimuth);
float dCut = min(q.y, min(q.x * CUT_NA_X + q.z * CUT_NA_Z, q.x * CUT_NB_X + q.z * CUT_NB_Z));
cutMask = 1.0 - smoothstep(-0.02, 0.08, dCut) * smoothstep(0.14, 0.48, uCutProgress);
}
vec4 wp = modelMatrix * vec4(pos, 1.0);
vec4 mv = viewMatrix * wp;
gl_Position = projectionMatrix * mv;
float dist = max(-mv.z, 1.0);
gl_PointSize = cutMask > 0.02
? clamp(aMeta.z * uPixelRatio * (4.6 / dist) * (1.0 + eVal * 0.35), 1.0, 9.0)
: 0.0;
float windFade = pow(max(1.0 - t, 1e-4), 1.75);
float env = kind < 0.5
? sin(t * PI) * (0.48 + 0.65 * eVal)
: smoothstep(0.0, 0.15, t) * windFade * 0.34;
vec3 rayDir = normalize(wp.xyz - cameraPosition);
vec3 toCenter = -cameraPosition;
float rPerp = length(toCenter - rayDir * dot(toCenter, rayDir));
float limbMask = mix(0.20, 1.0, smoothstep(0.95, 1.03, rPerp));
vAlpha = env * limbMask * cutMask * (0.65 + 0.4 * uActivity);
vTemp = kind < 0.5 ? (0.64 + 0.48 * (1.0 - abs(t - 0.5) * 2.0) + eVal * 0.35) : 0.42;
}
`;
  const PARTICULES_F = `
${COMMUN}
uniform float uMode;
varying float vAlpha;
varying float vTemp;
varying float vKind;
void main() {
if (vAlpha < 0.01) discard;
vec2 c = gl_PointCoord - vec2(0.5);
float d2 = dot(c, c);
if (d2 > 0.25) discard;
float falloff = exp(-d2 * 22.0);
vec3 col = vKind < 0.5
? prominencePalette(vTemp, uMode) * 1.18
: coronaTint(0.25, uMode) * 0.72;
gl_FragColor = vec4(max(col * falloff * vAlpha, vec3(0.0)), 1.0);
}
`;
  const QUAD_V = `
precision highp float;
varying vec2 vUv;
void main() {
vUv = uv;
gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;
  const SEUIL_F = `
precision highp float;
uniform sampler2D uSceneTex;
uniform float uThreshold;
uniform float uKnee;
varying vec2 vUv;
void main() {
vec3 c = max(texture2D(uSceneTex, vUv).rgb, vec3(0.0));
float br = max(c.r, max(c.g, c.b));
float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
rq = (rq * rq) / max(4.0 * uKnee, 1e-4);
float weight = max(rq, br - uThreshold) / max(br, 1e-4);
vec3 outCol = c * max(weight, 0.0);
outCol = outCol / (1.0 + outCol * 0.15);
gl_FragColor = vec4(outCol, 1.0);
}
`;
  const FLOU_F = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
vec3 sum = texture2D(uTex, vUv).rgb * 0.227027;
sum += texture2D(uTex, vUv + uStep * 1.384615).rgb * 0.316216;
sum += texture2D(uTex, vUv - uStep * 1.384615).rgb * 0.316216;
sum += texture2D(uTex, vUv + uStep * 3.230769).rgb * 0.070270;
sum += texture2D(uTex, vUv - uStep * 3.230769).rgb * 0.070270;
gl_FragColor = vec4(max(sum, vec3(0.0)), 1.0);
}
`;
  const COMPOSE_F = `
precision highp float;
uniform sampler2D uSceneTex;
uniform sampler2D uBloomTight;
uniform sampler2D uBloomWide;
uniform vec2 uTexelSize;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uClarity;
uniform float uFondu;
uniform float uPilote;
uniform vec3 uCentre;
uniform vec2 uTan;
varying vec2 vUv;
vec3 acesFilm(vec3 x) {
const float a = 2.51;
const float b = 0.03;
const float c = 2.43;
const float d = 0.59;
const float e = 0.14;
return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
float hash12(vec2 p) {
vec3 p3 = fract(vec3(p.xyx) * 0.1031);
p3 += dot(p3, p3.yzx + 33.33);
return fract((p3.x + p3.y) * p3.z);
}
void main() {
vec3 scene = max(texture2D(uSceneTex, vUv).rgb, vec3(0.0));
if (uClarity > 0.001) {
vec3 blur4 = (
texture2D(uSceneTex, vUv + vec2( uTexelSize.x, 0.0)).rgb +
texture2D(uSceneTex, vUv + vec2(-uTexelSize.x, 0.0)).rgb +
texture2D(uSceneTex, vUv + vec2(0.0,  uTexelSize.y)).rgb +
texture2D(uSceneTex, vUv + vec2(0.0, -uTexelSize.y)).rgb
) * 0.25;
vec3 detail = scene - blur4;
float luma = dot(scene, vec3(0.299, 0.587, 0.114));
float midMask = smoothstep(0.08, 0.45, luma) * (1.0 - smoothstep(2.6, 5.2, luma));
scene = max(scene + detail * uClarity * midMask, vec3(0.0));
}
vec3 bloomA = max(texture2D(uBloomTight, vUv).rgb, vec3(0.0));
vec3 bloomB = max(texture2D(uBloomWide, vUv).rgb, vec3(0.0));
vec3 hdr = scene + (bloomA * 0.28 + bloomB * 0.22) * uBloomStrength;
hdr *= uExposure;
vec3 mapped = acesFilm(hdr);
vec2 centered = vUv * 2.0 - 1.0;
float vig = 1.0 - dot(centered, centered) * 0.09;
mapped *= clamp(vig, 0.82, 1.0);
vec3 srgb = pow(max(mapped, vec3(1e-5)), vec3(1.0 / 2.2));
srgb *= smoothstep(0.0, 0.0005, max(mapped.r, max(mapped.g, mapped.b)));
float dither = (hash12(gl_FragCoord.xy) + hash12(gl_FragCoord.xy + 17.3) - 1.0) * (0.75 / 255.0);
srgb = clamp(srgb + vec3(dither), 0.0, 1.0);
float couvre = 1.0;
if (uPilote > 0.5) {
// le globe cache tout, même au fond d'une tache ; la couronne laisse voir les étoiles
vec3 rayon = normalize(vec3((vUv * 2.0 - 1.0) * uTan, -1.0));
float b = dot(rayon, uCentre);
float dedans = step(0.0, b) * smoothstep(-0.004, 0.004, b * b - dot(uCentre, uCentre) + 1.0);
srgb = max(srgb - 0.016 * (1.0 - dedans), 0.0);
couvre = max(dedans, clamp(dot(srgb, vec3(0.299, 0.587, 0.114)) * 2.2, 0.0, 1.0));
}
gl_FragColor = vec4(srgb, couvre) * uFondu;
}
`;
  /* volume de bruit partagé par tout le Soleil : Perlin périodique (16 mailles pour 64 cases), mis à l'écart type du bruit
     simplex qu'il remplace ; les canaux V, B, A sont le même volume décalé. Environ 20 ms, une fois. */
  let volume = null;
  function bruit() {
    if (volume) return volume;
    const N = 64, P = 16, v = new Float32Array(N * N * N), perm = new Uint8Array(512), ordre = Array.from({ length: 256 }, (_, i) => i);
    let g = 20261226;
    for (let i = 255; i > 0; i--) { g = (g * 16807) % 2147483647; const j = g % (i + 1), t = ordre[i]; ordre[i] = ordre[j]; ordre[j] = t; }
    for (let i = 0; i < 512; i++) perm[i] = ordre[i & 255];
    const G = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
    const l = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    let carre = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = ((x + 0.5) * P) / N, Y = ((y + 0.5) * P) / N, Z = ((z + 0.5) * P) / N, i = X | 0, j = Y | 0, k = Z | 0, a = X - i, b = Y - j, c = Z - k;
      const u = l(a), w = l(b), q = l(c);
      let r = 0;
      for (let n = 0; n < 8; n++) {
        const dx = n & 1, dy = (n >> 1) & 1, dz = n >> 2, h = (perm[perm[perm[(i + dx) % P] + ((j + dy) % P)] + ((k + dz) % P)] % 12) * 3;
        r += (dx ? u : 1 - u) * (dy ? w : 1 - w) * (dz ? q : 1 - q) * (G[h] * (a - dx) + G[h + 1] * (b - dy) + G[h + 2] * (c - dz));
      }
      v[(z * N + y) * N + x] = r; carre += r * r;
    }
    const k = (0.373 / Math.sqrt(carre / v.length)) * 127, d = new Uint8Array(N * N * N * 4), dec = [[0, 0, 0], [23, 41, 7], [47, 11, 29], [13, 29, 53]];
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) {
      const o = dec[c];
      d[((z * N + y) * N + x) * 4 + c] = Math.max(0, Math.min(255, Math.round(128 + k * v[(((z + o[2]) % N) * N + ((y + o[1]) % N)) * N + ((x + o[0]) % N)])));
    }
    const t = new THREE.Data3DTexture(d, N, N, N);
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return (volume = { value: t });
  }
  return { bruit, COMMUN, PHOTO_V, PHOTO_F, PAROI_V, PAROI_F, COEUR_V, COEUR_F, AURA_V, AURA_F, FUSION_V, FUSION_F, PHOTON_V, PHOTON_F, NOEUD_V, NOEUD_F, CONV_V, CONV_F, GRAINE_V, GRAINE_F, SPICULE_V, SPICULE_F, PROTUB_V, PROTUB_F, COURONNE_V, COURONNE_F, PARTICULES_V, PARTICULES_F, QUAD_V, SEUIL_F, FLOU_F, COMPOSE_F };
})();
