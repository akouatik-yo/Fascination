/** Morceaux GLSL partagés (repère identique à core/geo.ts). */
export const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision mediump sampler3D;   // bruits sur 8 bits
#define PI 3.14159265359
#define EARTH_R 6371000.0
uniform sampler3D uNoise;
uniform vec3 uSun;
uniform vec3 uMoon;
uniform float uNightMode;

/** carré sûr : pow(x,2) est indéfini pour x<0 (NaN possible sur GPU mobile) */
float sq(float x){ return x*x; }
// nuages : six faces lues par direction, sans calcul de face ni couture
uniform mediump samplerCube uCloudMap;
const vec3 FF[6] = vec3[6](vec3(0,0,1),vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0));
const vec3 FR[6] = vec3[6](vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0));
const vec3 FU[6] = vec3[6](vec3(0,1,0),vec3(0,1,0),vec3(0,1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1));
void dirToFace(vec3 d, out int f, out vec2 st){
  vec3 a = abs(d);
  if(a.z>=a.x && a.z>=a.y) f = d.z>0.0?0:2;
  else if(a.x>=a.y) f = d.x>0.0?1:3;
  else f = d.y>0.0?4:5;
  float k = dot(d,FF[f]);
  vec2 x = vec2(dot(d,FR[f]),dot(d,FU[f]))/k, q = x*x;
  st = x*(1.27306941 + q*(-0.42055816 + q*(0.22939038 + q*(-0.10843121 + q*0.0265442))));   // atan(x)·4/π à 1,5e-5 près
}
vec4 cloudSample(vec3 d){ return textureLod(uCloudMap, d, 0.0); }
vec2 cloudCover(vec3 d){ return cloudSample(d).rg; }
vec2 dirToWeatherUv(vec3 d){
  float lon = atan(d.x, d.z);
  float lat = asin(clamp(d.y, -1.0, 1.0));
  return vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);
}
/** couleur du Soleil après traversée de l'atmosphère ; mu = cos de l'angle zénithal */
vec3 sunColor(float mu){
  float am = 1.0/(max(mu,0.0)+0.09*exp(-max(mu,0.0)*9.0)+0.035);
  vec3 c = exp(-vec3(0.030,0.066,0.130)*am);
  return c * smoothstep(-0.10,0.05,mu) * vec3(1.06,1.0,0.94);
}
/** lumière ambiante du ciel : bleu le jour, mauve au crépuscule, encre la nuit */
vec3 skyLight(float mu){
  vec3 day = vec3(0.20,0.29,0.45);
  vec3 dusk = vec3(0.165,0.135,0.19);
  vec3 night = vec3(0.028,0.043,0.082);
  vec3 c = mix(night, dusk, smoothstep(-0.25,-0.03,mu));
  return mix(c, day, smoothstep(-0.04,0.30,mu));
}
`;

/** Une tuile = une instance de la même grille ; `uFace`, `uPatch` et `uTexelP` sont constants sur la tuile. */
export const HEIGHT = /* glsl */ `
uniform sampler2DArray uG;
uniform sampler2DArray uP;
uniform sampler2DArray uH;
uniform sampler2DArray uPH;
#define uFace vTile.x
#define uPatch vTile.y      // couche de l'encart ou -1
#define uTexelP vTile.z     // taille du texel de l'encart (m)
uniform float uExag;
vec2 faceUv(vec2 st){ return ((st*0.5+0.5)*2047.0+0.5)/2048.0; }
float patchW(vec2 p){
  if(uPatch < -0.5) return 0.0;
  float e = min(min(p.x,1.0-p.x), min(p.y,1.0-p.y));
  return smoothstep(0.0,0.14,e);
}
`;

export const TERRAIN_VERT = /* glsl */ `
${COMMON}
flat out vec3 vTile;
${HEIGHT}
attribute vec3 aIJ;    // colonne, ligne, jupe
attribute vec4 iA;     // face, niveau, encart, taille du texel de l'encart
attribute vec4 iB;     // coin (s, t), côté, profondeur de jupe
attribute vec4 iC;     // tangentes du coin, début et fin du fondu
attribute vec4 iD;     // centre (repère planète), finesse
attribute vec3 iE;     // centre relatif à la caméra
uniform highp sampler2D uTan;     // tangentes exactes calculées par le processeur [colonne, niveau]
uniform vec4 uPatchC[12];         // sin et cos du méridien et du parallèle centraux
uniform vec2 uPatchK[12];         // inverse de l'ouverture (longitude, latitude)
uniform float uCloudAlt;
uniform mediump sampler2D uWeatherA; // R nuages bas, G nuages hauts, B pluie, A neige fraîche
uniform mediump sampler2D uWeatherB; // R brouillard, G poussière, B vagues, A température
out vec3 vDir;
out vec2 vFuv;
out vec2 vPuv;
out vec3 vRel;
out float vShadow;
out float vSkirt;
out float vLat;
out vec4 vWA;   // la grille météo est bien plus large qu'une maille : lue ici, elle ne coûte rien par point d'écran
out vec4 vWB;

float heightGlobal(vec3 d){
  int f; vec2 st; dirToFace(d,f,st);
  return textureLod(uH, vec3(faceUv(st), float(f)), 1.0).r;
}

vec3 gridDir(vec2 ij){
  int f = int(iA.x + 0.5), l = int(iA.y + 0.5);
  vec2 d = vec2(texelFetch(uTan, ivec2(int(ij.x), l), 0).r, texelFetch(uTan, ivec2(int(ij.y), l), 0).r);
  vec2 t = (iC.xy + d)/(1.0 - iC.xy*d);     // tan(a+b) : ni trigonométrie du pilote, ni fissure
  return normalize(FF[f] + FR[f]*t.x + FU[f]*t.y);
}
vec2 patchUv(vec3 d){
  if(uPatch < -0.5) return vec2(-9.0);
  int p = int(uPatch + 0.5);
  vec4 c = uPatchC[p];
  float a = clamp((d.x*c.y - d.z*c.x)/max(d.z*c.y + d.x*c.x, 1e-3), -0.6, 0.6), a2 = a*a;
  float lo = a*(1.0 - a2*(1.0/3.0 - a2*(0.2 - a2*(1.0/7.0 - a2/9.0))));
  float s = d.y*c.w - length(d.xz)*c.z, s2 = s*s;
  float la = s*(1.0 + s2*(1.0/6.0 + s2*(0.075 + s2*0.0446429)));
  return vec2(0.5 + lo*uPatchK[p].x, 0.5 - la*uPatchK[p].y);
}

void main(){
  vTile = vec3(iA.x, iA.z, iA.w);
  float aSkirt = aIJ.z, uSkirt = iB.w, uLod = iD.w;
  vec2 ij = aIJ.xy, ip = ij - mod(ij, 2.0);
  vec3 d0 = gridDir(ij), dir = d0, aM = vec3(0.0);
  vec3 position0 = d0 - iD.xyz;
  float k = smoothstep(iC.z, iC.w, length(position0 + iE));
  vec2 fuv = iB.xy + mix(ij, ip, k)*(iB.z/32.0);
  vec2 puv = patchUv(d0);
  if(k > 0.0 && ij != ip){     // fondu vers la grille deux fois plus large
    vec3 d1 = gridDir(ip);
    aM = d1 - d0;
    dir = normalize(d0 + aM*k);
    puv = mix(puv, patchUv(d1), k);
  }
  float lod = max(0.0, uLod + k);
  float h = textureLod(uH, vec3(faceUv(fuv), uFace), lod).r;
  float pw = patchW(puv);
  if(pw>0.0){
    float hp = textureLod(uPH, vec3(puv, uPatch), max(0.0, uLod + k + 2.6)).r;
    h = mix(h, hp, pw);
  }
  float ex = uExag/EARTH_R;
  float alt = max(h,0.0)*ex;
  vec3 p = position0 + aM*k + dir*(alt - aSkirt*uSkirt);

  // ombres portées du relief (lumière rasante)
  float mu = dot(dir,uSun);
  float sh = 1.0;
  if(mu>-0.08 && mu<0.55){
    vec3 st = normalize(uSun - dir*mu);
    float tanE = mu/sqrt(max(1.0-mu*mu,1e-4));
    float a = 0.0011;
    float worst = 0.0;
    for(int i=0;i<14;i++){
      vec3 q = normalize(dir + st*a);
      float ray = alt + a*tanE + a*a*0.5 + a*0.012;
      float th = max(heightGlobal(q),0.0)*ex;
      worst = max(worst, (th-ray)/(a*0.05));
      a *= 1.32;
    }
    sh = 1.0 - clamp(worst,0.0,1.0);
  }
  // ombres des nuages
  if(mu>-0.05){
    vec3 st = uSun - dir*mu;
    vec3 q = normalize(dir + st*(uCloudAlt - alt)/max(mu,0.22));
    float c = cloudCover(q).r;
    sh *= 1.0 - 0.6*smoothstep(0.32,0.85,c);
  }
  vShadow = sh;
  vSkirt = aSkirt;
  vDir = dir;
  vLat = asin(clamp(dir.y, -1.0, 1.0))*(180.0/PI);
  vec2 wuv = dirToWeatherUv(dir);
  vWA = textureLod(uWeatherA, wuv, 0.0);
  vWB = textureLod(uWeatherB, wuv, 0.0);
  vFuv = fuv;
  vPuv = puv;
  vec4 w = vec4(p + iE, 1.0);
  vRel = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;
