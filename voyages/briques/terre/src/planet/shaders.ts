/** Morceaux GLSL partagés (repère identique à core/geo.ts). */
export const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler3D;
#define PI 3.14159265359
#define EARTH_R 6371000.0
uniform sampler3D uNoise;
uniform vec3 uSun;
uniform vec3 uMoon;
uniform float uNightMode;

/** carré sûr : pow(x,2) est indéfini pour x<0 (NaN possible sur GPU mobile) */
float sq(float x){ return x*x; }
// atlas météo 3x2 (faces du cube)
uniform sampler2D uCloudMap;
const vec3 FF[6] = vec3[6](vec3(0,0,1),vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0));
const vec3 FR[6] = vec3[6](vec3(1,0,0),vec3(0,0,-1),vec3(-1,0,0),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0));
const vec3 FU[6] = vec3[6](vec3(0,1,0),vec3(0,1,0),vec3(0,1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1));
void dirToFace(vec3 d, out int f, out vec2 st){
  vec3 a = abs(d);
  if(a.z>=a.x && a.z>=a.y) f = d.z>0.0?0:2;
  else if(a.x>=a.y) f = d.x>0.0?1:3;
  else f = d.y>0.0?4:5;
  float k = dot(d,FF[f]);
  st = atan(vec2(dot(d,FR[f]),dot(d,FU[f]))/k)*(4.0/PI);
}
vec4 cloudSample(vec3 d){
  int f; vec2 st; dirToFace(d,f,st);
  vec2 uv = (clamp(st*0.5+0.5,0.0,1.0)*511.0+0.5)/512.0;
  uv = (uv + vec2(float(f - 3*(f/3)), float(f/3))) / vec2(3.0,2.0);
  return textureLod(uCloudMap, uv, 0.0);
}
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

export const HEIGHT = /* glsl */ `
uniform sampler2DArray uG;
uniform sampler2DArray uP;
uniform sampler2DArray uH;
uniform sampler2DArray uPH;
uniform float uFace;
uniform float uPatch;       // couche de l'encart ou -1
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
${HEIGHT}
attribute vec3 aDir;
attribute vec2 aFuv;
attribute vec2 aPuv;
attribute vec3 aM;
attribute vec4 aMf;
attribute float aSkirt;
uniform vec2 uMorph;
uniform float uLod;
uniform float uSkirt;
uniform float uCloudAlt;
out vec3 vDir;
out vec2 vFuv;
out vec2 vPuv;
out vec3 vRel;
out float vShadow;
out float vSkirt;

float heightGlobal(vec3 d){
  int f; vec2 st; dirToFace(d,f,st);
  return textureLod(uH, vec3(faceUv(st), float(f)), 1.0).r;
}

void main(){
  vec3 wp = (modelMatrix*vec4(position,1.0)).xyz;
  float k = smoothstep(uMorph.x, uMorph.y, length(wp));
  vec3 dir = normalize(aDir + aM*k);
  vec2 fuv = aFuv + aMf.xy*k;
  vec2 puv = aPuv + aMf.zw*k;
  float lod = max(0.0, uLod + k);
  float h = textureLod(uH, vec3(faceUv(fuv), uFace), lod).r;
  float pw = patchW(puv);
  if(pw>0.0){
    float hp = textureLod(uPH, vec3(puv, uPatch), max(0.0, uLod + k + 2.6)).r;
    h = mix(h, hp, pw);
  }
  float ex = uExag/EARTH_R;
  float alt = max(h,0.0)*ex;
  vec3 p = position + aM*k + dir*(alt - aSkirt*uSkirt);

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
  vFuv = fuv;
  vPuv = puv;
  vec4 w = modelMatrix*vec4(p,1.0);
  vRel = w.xyz;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;
