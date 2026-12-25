/**
 * Shaders GLSL3 de la Lune de maître diorama :
 *  - Relief réel NASA LRO LOLA (R16F mètres, cube 6 faces sans couture ni pince polaire)
 *  - Vraies ombres portées des remparts de cratères et montagnes lunaires
 *  - Régolithe poudré (photométrie Lommel-Seeliger + effet d'opposition) + micro-cratères procéduraux
 *  - Clair de Terre (Earthshine) doux côté nuit de la face visible
 */
import { COMMON } from "../planet/shaders";

const MOON_COMMON = /* glsl */ `
${COMMON}
#define MOON_R_M 1737400.0
uniform sampler2DArray uMoonH;
uniform sampler2DArray uMoonA;
uniform float uFace;
uniform float uMoonExag;
uniform vec3 uSunLocal;      // direction du Soleil dans le repère propre de la Lune
uniform vec3 uEarthLocal;    // direction de la Terre dans le repère propre de la Lune (+Z ≈ face visible)
uniform vec3 uCamLocal;      // position de la caméra dans le repère propre de la Lune (en rayons lunaires)
uniform float uEarthshine;   // intensité du clair de Terre (0..1 selon la phase de la Terre vue de la Lune)
uniform float uMoonNear;     // 0 = vue globale, 1 = plongée sur la Lune

vec2 moonUv(vec2 st){ return ((st * 0.5 + 0.5) * 1023.0 + 0.5) / 1024.0; }
float moonHeightGlobal(vec3 d){
  int f; vec2 st; dirToFace(d, f, st);
  return textureLod(uMoonH, vec3(moonUv(st), float(f)), 0.8).r;
}
`;

export const MOON_VERT = /* glsl */ `
${MOON_COMMON}
attribute vec3 aDir;
attribute vec2 aFuv;
attribute vec3 aM;
attribute vec2 aMf;
attribute float aSkirt;
uniform vec2 uMorph;
uniform float uLod;
uniform float uSkirt;
out vec3 vDir;
out vec2 vFuv;
out vec3 vRel;
out float vShadow;
out float vH;

void main(){
  vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
  float k = smoothstep(uMorph.x, uMorph.y, length(wp));
  vec3 dir = normalize(aDir + aM * k);
  vec2 fuv = aFuv + aMf * k;
  // Niveau 0 exact : deux tuiles de niveaux LOD différents partagent strictement la même hauteur au bord
  float h = textureLod(uMoonH, vec3(moonUv(fuv), uFace), 0.0).r;
  float ex = uMoonExag / MOON_R_M;
  float alt = h * ex;
  vec3 p = position + aM * k + dir * (alt - aSkirt * uSkirt);

  // Vraies ombres portées des remparts de cratères et montagnes (lumière rasante au terminateur)
  float mu = dot(dir, uSunLocal);
  float sh = 1.0;
  if(mu > -0.06 && mu < 0.62){
    vec3 st = normalize(uSunLocal - dir * mu + vec3(1e-5));
    float tanE = mu / sqrt(max(1.0 - mu * mu, 1e-4));
    float a = 0.0014;
    float worst = 0.0;
    for(int i = 0; i < 16; i++){
      vec3 q = normalize(dir + st * a);
      float ray = alt + a * tanE + a * a * 0.5 + a * 0.004;
      float th = moonHeightGlobal(q) * ex;
      worst = max(worst, (th - ray) / (a * 0.032));
      a *= 1.30;
    }
    sh = 1.0 - clamp(worst, 0.0, 1.0);
  }
  vShadow = sh;
  vDir = dir;
  vFuv = fuv;
  vH = h;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vRel = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const MOON_FRAG = /* glsl */ `
${MOON_COMMON}
uniform float uAtelier; // miniature : la lampe de l'atelier adoucit la face nocturne
in vec3 vDir;
in vec2 vFuv;
in vec3 vRel;
in float vShadow;
in float vH;
out vec4 outColor;

vec4 nz(vec3 p){ return texture(uNoise, p / 64.0); }
vec3 grad(vec4 n){ return n.gba * 2.0 - 1.0; }

vec3 hash33(vec3 p){
  uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u);
  q = (q.x ^ q.y ^ q.z) * uvec3(1597334673u, 3812015801u, 2798796415u);
  return vec3(q) * (1.0 / 4294967295.0);
}

/**
 * Micro-cratère procédural en 3D sur la sphère : renvoie (deltaH, grad_x, grad_y, grad_z).
 * Cuvette creusée + fin bourrelet d'éjecta qui prennent le relais de LOLA quand on plonge le nez dessus.
 */
vec4 microCrater(vec3 N, float freq){
  vec3 p = N * freq;
  vec3 c = floor(p);
  float bestD = 9.0;
  vec3 bestVec = vec3(0.0);
  float bestRad = 0.25;
  for(int dz = -1; dz <= 1; dz++)
    for(int dy = -1; dy <= 1; dy++)
      for(int dx = -1; dx <= 1; dx++){
        vec3 cell = c + vec3(float(dx), float(dy), float(dz));
        vec3 r = hash33(cell);
        if(r.z > 0.15) continue; // densité naturelle Apollo/LROC (sans effet balle de golf)
        vec3 ctr = cell + 0.18 + 0.64 * r;
        vec3 v = p - ctr;
        v -= N * dot(v, N);
        float d = length(v);
        float rx = fract(r.x * 13.7);
        float rad = 0.08 + 0.24 * rx * rx * rx; // distribution en loi de puissance (beaucoup de petits, rares moyens)
        if(d / rad < bestD){
          bestD = d / rad;
          bestVec = v / max(d, 1e-4);
          bestRad = rad;
        }
      }
  if(bestD > 1.45) return vec4(0.0);
  float x = bestD;
  // Profil de cratère simple : bol parabolique (x < 0.85), rempart (x ~ 1.0), retombée douce (1.0..1.45)
  float h = 0.0;
  float dh = 0.0;
  if(x < 0.92){
    float t = x / 0.92;
    h = (t * t - 1.0) * 0.75 + 0.18 * smoothstep(0.62, 0.92, x);
    dh = (2.0 * t / 0.92) * 0.75;
  } else {
    float t = (x - 0.92) / 0.53;
    float e = exp(-t * t * 3.8);
    h = 0.18 * e;
    dh = -0.18 * e * 7.6 * t / 0.53;
  }
  return vec4(h * bestRad, bestVec * dh);
}

void main(){
  vec3 N = normalize(vDir);
  vec3 V = normalize(uCamLocal - N);
  float fp = max(length(fwidth(vDir)), 1e-7);

  vec2 fu = moonUv(vFuv);
  float lodG = max(0.0, log2(fp / 0.00153));
  float h = textureLod(uMoonH, vec3(fu, uFace), lodG).r;

  // ---- Repère tangent et pente réelle LOLA ----
  int f = int(uFace + 0.5);
  vec3 Tu = normalize(FR[f] - N * dot(FR[f], N));
  vec3 Tv = normalize(FU[f] - N * dot(FU[f], N) - Tu * dot(FU[f], Tu));
  // Différences finies sphériques traversant librement les bords de faces cubiques -> zéro arête à ±45° !
  float dAng = (1.35 * (PI / 2.0) / 1023.0) * exp2(lodG);
  float dM = 2.0 * dAng * MOON_R_M;
  float du, dv;
  if(fu.x > 0.015 && fu.x < 0.985 && fu.y > 0.015 && fu.y < 0.985){
    float se = (1.35 / 1023.0) * exp2(lodG);
    du = textureLod(uMoonH, vec3(fu + vec2(se, 0.0), uFace), lodG).r - textureLod(uMoonH, vec3(fu - vec2(se, 0.0), uFace), lodG).r;
    dv = textureLod(uMoonH, vec3(fu + vec2(0.0, se), uFace), lodG).r - textureLod(uMoonH, vec3(fu - vec2(0.0, se), uFace), lodG).r;
  } else {
    int f1, f2; vec2 s1, s2;
    dirToFace(normalize(N + Tu * dAng), f1, s1);
    dirToFace(normalize(N - Tu * dAng), f2, s2);
    du = textureLod(uMoonH, vec3(moonUv(s1), float(f1)), lodG).r - textureLod(uMoonH, vec3(moonUv(s2), float(f2)), lodG).r;
    dirToFace(normalize(N + Tv * dAng), f1, s1);
    dirToFace(normalize(N - Tv * dAng), f2, s2);
    dv = textureLod(uMoonH, vec3(moonUv(s1), float(f1)), lodG).r - textureLod(uMoonH, vec3(moonUv(s2), float(f2)), lodG).r;
  }
  vec3 slope = (Tu * du + Tv * dv) / dM;

  // ---- Détail de régolithe multi-échelle & micro-cratères procéduraux ----
  vec4 n1 = nz(N * 260.0);
  vec4 n2 = nz(N * 1200.0 + 4.7);
  vec4 n3 = nz(N * 5200.0 + 9.1);
  vec4 n4 = nz(N * 19000.0 + 2.3);
  float a2 = 1.0 - smoothstep(0.35, 1.4, fp * 1200.0);
  float a3 = 1.0 - smoothstep(0.35, 1.4, fp * 5200.0);
  float a4 = 1.0 - smoothstep(0.35, 1.4, fp * 19000.0);

  vec3 bump = (grad(n2) * 0.025 * a2 + grad(n3) * 0.032 * a3 + grad(n4) * 0.026 * a4);
  float microOccl = 1.0;

  // Micro-cratères sculptés quand on s'approche (2 échelles naturelles prenant le relais de LOLA)
  if(uMoonNear > 0.10){
    float cFade1 = (1.0 - smoothstep(0.35, 1.2, fp * 520.0)) * smoothstep(0.10, 0.45, uMoonNear);
    if(cFade1 > 0.01){
      vec4 mc1 = microCrater(N, 185.0);
      bump += mc1.yzw * 0.036 * cFade1;
      microOccl *= clamp(1.0 + mc1.x * 0.65 * cFade1, 0.78, 1.14);
    }
    float cFade2 = (1.0 - smoothstep(0.35, 1.2, fp * 1900.0)) * smoothstep(0.35, 0.82, uMoonNear);
    if(cFade2 > 0.01){
      vec4 mc2 = microCrater(N + 0.13, 560.0);
      bump += mc2.yzw * 0.030 * cFade2;
      microOccl *= clamp(1.0 + mc2.x * 0.65 * cFade2, 0.80, 1.12);
    }
  }

  vec3 sl = slope + bump - N * dot(bump, N);
  float exN = uMoonExag * (0.95 + (1.0 - uMoonNear) * 0.38);
  vec3 n = normalize(N - sl * exN);

  // ---- Matière de régolithe de maître diorama (jamais photo brute) ----
  vec3 rawAlb = pow(texture(uMoonA, vec3(fu, uFace)).rgb, vec3(2.15));
  float lum = dot(rawAlb, vec3(0.299, 0.587, 0.114));
  // Distinction minérale subtile : basalte bleu-ardoise des mers vs anorthosite ivoire-poudre des plateaux
  float mareK = 1.0 - smoothstep(0.075, 0.24, lum);
  vec3 mareTint = mix(vec3(0.115, 0.122, 0.136), vec3(0.155, 0.148, 0.140), n1.r);
  vec3 highTint = mix(vec3(0.35, 0.335, 0.315), vec3(0.56, 0.545, 0.515), smoothstep(0.24, 0.72, lum));
  vec3 alb = mix(rawAlb * 0.85, mix(highTint, mareTint, mareK), 0.38);

  // Geste du maquettiste : jus sombre dans les fonds de cratères, brossage à sec sur les crêtes (fondu aux bords de face)
  float edgeFade = smoothstep(0.0, 0.05, min(min(fu.x, 1.0 - fu.x), min(fu.y, 1.0 - fu.y)));
  float hm = textureLod(uMoonH, vec3(fu, uFace), lodG + 2.2).r;
  float tpi = clamp((h - hm) / 1450.0, -1.0, 1.0) * edgeFade;
  alb *= 1.0 + tpi * (tpi > 0.0 ? 0.34 : 0.30);
  // Grain poudreux du régolithe tamisé + micro-occlusion des micro-cratères
  alb *= (0.90 + n2.g * 0.12 * a2 + n3.r * 0.12 * a3 + n4.b * 0.10 * a4) * microOccl;

  // ---- Photométrie lunaire réaliste (Lommel-Seeliger + Oren-Nayar poudré + effet d'opposition) ----
  float mu = dot(N, uSunLocal);
  float NL = max(dot(n, uSunLocal), 0.0);
  float NV = max(dot(n, V), 0.05);
  // Lommel-Seeliger : caractéristique de la poudre lunaire (limbe éclairé uniformément, pas d'effet boule plastique)
  float ls = NL / max(NL + NV * 0.75, 0.08);
  float phaseCos = dot(uSunLocal, V);
  // Effet d'opposition (Heiligenschein) quand le Soleil est dans le dos de l'observateur (Pleine Lune éclatante !)
  float opp = 1.0 + 0.32 * exp(-max(0.0, 1.0 - phaseCos) * 14.0);
  // Terminateur franc (sans atmosphère), juste adouci sur le diamètre angulaire solaire (0,5°)
  float term = smoothstep(-0.018, 0.025, mu);
  float shade = mix(NL, ls * 1.15, 0.52) * opp * term * vShadow;
  vec3 sunCol = vec3(1.06, 1.02, 0.96) * mix(2.15, 1.35, uAtelier);

  // Clair de Terre (Earthshine) : bleuté, présent uniquement côté face visible faisant face à la Terre
  float earthDot = max(dot(n, uEarthLocal), 0.0);
  vec3 earthshine = vec3(0.030, 0.052, 0.095) * earthDot * (0.28 + 0.72 * uEarthshine) * (1.0 - term * 0.85);
  // Veilleuse d'atelier très discrète pour que même la face cachée reste lisible sans être plate
  vec3 starFill = mix(vec3(0.024, 0.027, 0.036) * (1.0 + 1.5 * uMoonNear), vec3(0.085, 0.078, 0.070), uAtelier) * (0.55 + 0.45 * max(dot(n, N), 0.0));

  vec3 col = alb * (sunCol * shade + earthshine + starFill);
  outColor = vec4(col, 1.0);
}
`;
