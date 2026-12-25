/**
 * Météo provisoire (manche 1) : vents zonaux par latitude, ceinture tropicale, rails de
 * dépressions, spirales tournant dans le bon sens (anti-horaire au Nord, horaire au Sud).
 * La manche 3 remplacera cet objet par sa propre implémentation de WeatherSource.
 */
import { dirFromLatLon } from "../../core/geo";
import type { Cyclone, WeatherSource } from "../../data/sources";

const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const ProceduralWeather: WeatherSource = {
  cyclones(days) {
    const out: Cyclone[] = [];
    for (let i = 0; i < 14; i++) {
      const tropical = i >= 10;
      const south = i % 2 === 1;
      const life = tropical ? 9 : 7;
      const ph = days / life + rnd(i);
      const gen = Math.floor(ph);
      const age = ph - gen;
      const lat0 = tropical ? 11 + rnd(i * 7 + gen) * 8 : 43 + rnd(i * 5 + gen) * 17;
      const lat = (south ? -1 : 1) * (lat0 + (tropical ? age * 9 : age * 5));
      // les cyclones tropicaux naissent au-dessus des bassins océaniques
      const basins = south ? [75, 165, -140, 60] : [145, -115, -50, 135];
      const lon0 = tropical ? basins[Math.floor(rnd(i * 3 + gen) * 4)] + rnd(i * 13 + gen) * 24 : rnd(i * 13 + gen * 3.7) * 360;
      // vers l'ouest sous les tropiques, vers l'est aux latitudes moyennes
      const lon = lon0 + (tropical ? -38 : 55) * age;
      out.push({
        dir: dirFromLatLon(lat, lon),
        radius: tropical ? 0.085 : 0.17 + rnd(i + gen) * 0.09,
        strength: Math.sin(Math.PI * age) ** 0.6 * (tropical ? 1 : 0.85),
        tropical,
      });
    }
    return out;
  },
  glsl: /* glsl */ `
uniform vec4 uCyc[14];     // xyz centre, w rayon (négatif = tropical)
uniform float uStr[14];
uniform float uDays;
uniform float uItcz;
float vn(vec3 p){ return textureLod(uNoise, p/64.0, 0.0).r; }
float fbm(vec3 p){
  return vn(p)*0.50 + vn(p*2.07+11.3)*0.25 + vn(p*4.31+5.1)*0.14 + vn(p*9.13+2.7)*0.07 + vn(p*18.7)*0.04;
}
vec3 rotY(vec3 d, float a){ float c=cos(a), s=sin(a); return vec3(c*d.x+s*d.z, d.y, -s*d.x+c*d.z); }
/** vitesse angulaire zonale (rad/jour, positive vers l'est) */
float wind(float lat){
  float a = abs(lat);
  return -0.11*exp(-sq(a/19.0)) + 0.17*exp(-sq((a-47.0)/15.0)) - 0.05*smoothstep(66.0,78.0,a);
}
vec2 field(vec3 d, float phase, float seed){
  float lat = asin(clamp(d.y,-1.0,1.0))*57.2958;
  vec3 p = rotY(d, -wind(lat)*(phase-0.5)*5.0);
  vec3 q = vec3(p.x, p.y*1.7, p.z) + seed;
  vec3 warp = vec3(vn(q*5.0), vn(q*5.0+19.0), vn(q*5.0+37.0)) - 0.5;
  float big = fbm(q*3.6 + warp*1.6 + vec3(uDays*0.05));
  float cells = fbm(q*17.0 + warp*5.0 + vec3(0.0,uDays*0.21,0.0));
  float low = big*0.68 + cells*0.42 - 0.04;
  float hi = fbm(vec3(q.x*4.0, q.y*13.0, q.z*4.0) + warp*3.0 + 4.0);
  return vec2(low, hi);
}
vec2 weather(vec3 d){
  float lat = asin(clamp(d.y,-1.0,1.0))*57.2958;
  float a = abs(lat);
  // tourbillons : on enroule le domaine autour de chaque centre
  vec3 sd = d;
  float arms = 0.0, env = 0.0;
  for(int i=0;i<14;i++){
    vec3 c = uCyc[i].xyz;
    float R = abs(uCyc[i].w);
    float r = acos(clamp(dot(d,c),-1.0,1.0));
    if(r > R*1.8 || uStr[i]<0.01) continue;
    float s = c.y>0.0 ? 1.0 : -1.0;
    float k = uStr[i]*exp(-sq(r/(R*0.9)));
    float ang = -s*3.2*k*(1.0 - r/(R*1.8));
    // rotation de sd autour de l'axe c
    sd = sd*cos(ang) + cross(c,sd)*sin(ang) + c*dot(c,sd)*(1.0-cos(ang));
    vec3 E = normalize(cross(vec3(0,1,0),c));
    vec3 No = cross(c,E);
    float th = atan(dot(d,No), dot(d,E));
    bool trop = uCyc[i].w<0.0;
    float ph = th + s*((trop?2.3:2.0)*log(max(r,0.004)/R) - uDays*(trop?5.0:2.4));
    float wob = vn(d*38.0 + float(i))-0.5;
    float ar = 0.5+0.5*cos((trop?3.0:2.0)*ph + wob*2.6);
    float e = uStr[i]*smoothstep(R*1.5, R*0.25, r);
    float core = smoothstep(R*0.45, R*0.1, r);
    float v = mix(ar*0.95, 1.0, core*(trop?1.0:0.5)) + wob*0.5 + (vn(d*95.0)-0.5)*0.35;
    if(trop) v *= smoothstep(R*0.04, R*0.11, r);     // l'œil
    arms = mix(arms, v, e/(env+e+1e-4));
    env = max(env,e);
  }
  float ph = fract(uDays/5.0);
  float ph2 = fract(uDays/5.0+0.5);
  float w = 1.0-abs(2.0*ph-1.0);
  vec2 v = mix(field(sd,ph2,3.7), field(sd,ph,0.0), w);
  v.x = (v.x-0.52)*(1.0 + 0.3*(1.0-abs(2.0*w-1.0)))+0.52;
  // climatologie : convergence intertropicale, déserts subtropicaux, rails de dépressions
  float clim = 0.11*exp(-sq((lat-uItcz)/7.0)) - 0.13*exp(-sq((a-24.0)/10.0)) + 0.09*exp(-sq((a-52.0)/13.0));
  float low = smoothstep(0.53, 0.83, v.x + clim);
  low = mix(low, clamp(arms,0.0,1.0), env*0.9);
  float hi = smoothstep(0.55,0.82, v.y + clim*0.6)*0.8 + env*0.18*arms;
  return vec2(low, hi);
}
`,
};
