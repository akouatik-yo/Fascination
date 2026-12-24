/* Voyages — le ciel (global CIEL) : le ciel clair de Nimbus, ses étoiles, ses planètes et sa Lune réelle, en brique. Brique générique.
   Extrait de `nimbus-ciel.js` sans les nuages ni la météo (qui restent au module) : diffusion de Rayleigh, de Mie et absorption
   par l'ozone en un seul rebond avec approximation des rebonds multiples, précalculée en table (Bruneton 2008/2017, Hillaire 2020 ;
   table de transmittance faite au processeur, table du ciel vu au GPU, recalculée quand le Soleil bouge), lueur de Vénus et ombre
   de la Terre au crépuscule, champ d'étoiles et Voie lactée fixés au ciel (tournés par le temps sidéral et la latitude), cinq planètes
   à l'œil nu, Lune éclairée avec la vraie carte (libration et axe exacts), lumière cendrée, ombre cuivrée d'une éclipse de Lune,
   disque solaire assombri au bord, éclipse de Soleil, tirage de Nimbus (AgX de jour, épaule neutre de nuit) et grain.
   Le code des nuanceurs est celui de Nimbus, recopié sans changement de calcul (WebGL 1 → GLSL ES 3.00 seulement) ; l'assemblage
   (ciel seul, sol en silhouette, sortie HDR pour la brique `tirage`) est écrit pour la brique.
   Dépend de : gl/gl.js (VGL), ciel-reel.js (CIEL_REEL), astronomy.min.js (Astronomy Engine 2.1.19, MIT), lune-carte.js
   (carte de la Lune, Solar System Scope, CC BY 4.0). Code écrit pour Voyages (GPL-3.0) ; AgX : approximation adaptée de three.js (MIT) ;
   phase des nuages à deux lobes : lightest/clouds (MIT), non utilisée ici.

   const S = CIEL.creer(C)
   const e = CIEL_REEL.etatCiel(date)                 // ou S.etat(date)
   S.rendre(cible | null, e, { lacet, tangage, champ, ev, turbidite, hdr, sol, etoiles, temps })
   S.exposition(e, lacet, tangage, ev) → facteur   S.nuit(e) → 0..1   S.liberer()
   Repère du ciel : x est, y zénith, z sud ; lacet en degrés depuis le nord vers l'est ; tangage en degrés au-dessus de l'horizon. */
(function () {
  'use strict';

  /* ── textures faites au processeur (Nimbus) ── */
  function makeRng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  
  function hash2i(x, y, p, seed) {
    x = ((x % p) + p) % p;
    y = ((y % p) + p) % p;
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = Math.imul(n ^ (n >>> 13),1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  
  function hash2xy(x, y, px, py, seed) {
    x = ((x % px) + px) % px;
    y = ((y % py) + py) % py;
    let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    n = Math.imul(n ^ (n >>> 13),1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  
  function tileValueNoise(u, v, period, seed) {
    const x = u * period, y = v * period;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash2i(x0, y0, period, seed);
    const b = hash2i(x0 + 1, y0, period, seed);
    const c = hash2i(x0, y0 + 1, period, seed);
    const d = hash2i(x0 + 1, y0 + 1, period, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  
  function tileFbm(u, v, baseP, oct, seed) {
    let sum = 0, amp = 0.5, norm = 0, p = baseP;
    for (let i = 0; i < oct; i++) {
      sum += amp * tileValueNoise(u, v, p, seed + i * 31);
      norm += amp; amp *= 0.5; p *= 2;
    }
    return sum / norm;
  }
  
  function tileWorley(u, v, period, seed) {
    const x = u * period, y = v * period;
    const ix = Math.floor(x), iy = Math.floor(y);
    let minD = 9;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy;
        const px = cx + hash2i(cx, cy, period, seed);
        const py = cy + hash2i(cx, cy, period, seed + 17);
        const ddx = px - x, ddy = py - y;
        const d = ddx * ddx + ddy * ddy;
        if (d < minD) minD = d;
      }
    }
    return Math.min(1, Math.sqrt(minD));
  }
  
  function buildNoiseTexture(size) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const fbm = tileFbm(u, v, 6, 4, 11);
        const w1 = 1 - tileWorley(u, v, 6, 23);
        const w2 = 1 - tileWorley(u, v, 12, 47);
        const w3 = 1 - tileWorley(u, v, 24, 71);
        const wFbm = Math.min(1, Math.max(0, w1 * 0.625 + w2 * 0.25 + w3 * 0.125));
        const detail = Math.min(1, Math.max(0, w2 * 0.55 + w3 * 0.45));
        const macro = tileFbm(u, v, 3, 3, 97);
        const i = (y * size + x) * 4;
        data[i]     = (fbm * 255) | 0;
        data[i + 1] = (wFbm * 255) | 0;
        data[i + 2] = (detail * 255) | 0;
        data[i + 3] = (macro * 255) | 0;
      }
    }
    return data;
  }

  // Precomputed atmospheric transmittance LUT (Bruneton 2008/2017 & Hillaire 2020)
  // Stores sqrt(T) in RGB (8-bit) for crisp sunset precision, and Earth-shadow factor in A.
  function buildTransmittanceLUT(w, h) {
    const RE = 6360000, RA = 6420000;
    const HR = 8000, HM = 1200;
    // Physical coefficients (m^-1) from Hillaire 2020 / Bruneton 2017
    const bR = [5.802e-6, 13.558e-6, 33.100e-6];
    const bM = 4.40e-6; // extinction = scatter + absorb
    const bO = [0.650e-6, 1.881e-6, 0.085e-6];
    const data = new Uint8Array(w * h * 4);
    const STEPS = 32;
    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const alt = v * v * (RA - RE);
      const r = RE + alt;
      const muHoriz = -Math.sqrt(Math.max(0, 1 - (RE * RE) / (r * r)));
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w;
        const mu = u * 1.28 - 0.28; // [-0.28, 1.0]
        let tr = 0, tg = 0, tb = 0, vis = 0;
        if (mu > muHoriz - 0.012) {
          const disc = r * r * (mu * mu - 1) + RA * RA;
          const dMax = Math.max(0, -r * mu + Math.sqrt(Math.max(0, disc)));
          const dt = dMax / STEPS;
          let odR = 0, odM = 0, odO = 0;
          for (let s = 0; s < STEPS; s++) {
            const t = (s + 0.5) * dt;
            const rs = Math.sqrt(r * r + t * t + 2 * r * t * mu);
            const hs = Math.max(0, rs - RE);
            odR += Math.exp(-hs / HR) * dt;
            odM += Math.exp(-hs / HM) * dt;
            odO += Math.max(0, 1 - Math.abs(hs - 25000) / 15000) * dt;
          }
          tr = Math.exp(-(bR[0] * odR + bM * odM + bO[0] * odO));
          tg = Math.exp(-(bR[1] * odR + bM * odM + bO[1] * odO));
          tb = Math.exp(-(bR[2] * odR + bM * odM + bO[2] * odO));
          const e = Math.min(1, Math.max(0, (mu - (muHoriz - 0.010)) / 0.018));
          vis = e * e * (3 - 2 * e);
          tr *= vis; tg *= vis; tb *= vis;
        }
        const i = (y * w + x) * 4;
        data[i]     = Math.min(255, (Math.sqrt(tr) * 255) | 0);
        data[i + 1] = Math.min(255, (Math.sqrt(tg) * 255) | 0);
        data[i + 2] = Math.min(255, (Math.sqrt(tb) * 255) | 0);
        data[i + 3] = Math.min(255, (vis * 255) | 0);
      }
    }
    return data;
  }

  /* ── nuanceurs (Nimbus) ── */
  const COMMUN = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
in vec2 vUv; out vec4 o;
uniform vec2 uRes; uniform float uTime; uniform vec2 uCam; uniform float uFov;
uniform vec3 uSunDir, uMoonDir; uniform float uMoonFrac, uMoonR;
uniform vec3 uMoonBX; uniform vec3 uMoonBY; uniform vec3 uMoonBZ;
uniform vec4 uShadow; uniform vec3 uShOff; uniform vec3 uShAxis;
uniform vec4 uPl0; uniform vec4 uPl1; uniform vec4 uPl2; uniform vec4 uPl3; uniform vec4 uPl4;
uniform float uSunVis, uEclDim, uLst, uLat, uTurb, uExposure, uNight, uFair, uMotion;
uniform vec2 uPixel;
uniform sampler2D uNoise, uTrans, uMoonTex, uSkyView;
const float PI = 3.14159265;
const float RE = 6360.0;
const float RA = 6420.0;
const vec3 BETA_R = vec3(5.802e-3, 13.558e-3, 33.100e-3);
const float BETA_M_BASE = 3.996e-3;
const vec3 BETA_O = vec3(0.650e-3, 1.881e-3, 0.085e-3);
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 sat3(vec3 x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }

// A descending ramp is also defined, unlike smoothstep with reversed limits.
float ramp(float a, float b, float x) {
  float f = sat((x-a)/(b-a));
  return f*f*(3.0-2.0*f);
}

float maximum(vec3 a) { return max(a.r,max(a.g,a.b)); }

vec3 worldRay(vec2 uv) {
  vec2 point = (uv*2.0 - 1.0) * vec2(uRes.x/uRes.y, 1.0) * tan(uFov*0.5);
  vec2 rot = vec2(cos(uCam.x), sin(uCam.x));
  float cp = cos(uCam.y), sp = sin(uCam.y);
  vec2 xz = vec2(rot.y, -rot.x)*(cp-point.y*sp) + rot*point.x;
  return normalize(vec3(xz.x, sp+point.y*cp, xz.y));
}


// Nonlinear radiance storage for filterable RGBA8, including on WebGL 1.
vec3 packLight(vec3 col) {
  col = max(vec3(0.0), col);
  return sqrt(col / (0.65 + col));
}
vec3 unpackLight(vec3 tex) {
  vec3 c = tex*tex;
  return 0.65*c / max(vec3(0.004), 1.0-c);
}

// Spherical shell intersection from (0, RE + camH, 0) to radius RE + h
float raySphere(float r, float mu, float R) {
  float disc = r * r * (mu * mu - 1.0) + R * R;
  if (disc < 0.0) return -1.0;
  return -r * mu + sqrt(disc);
}

// Sample precomputed transmittance LUT (alt in km, mu = cos zenith)
vec3 getTrans(float altKm, float mu) {
  float u = clamp((mu + 0.28) / 1.28, 0.002, 0.998);
  float v = clamp(sqrt(max(0.0, altKm) / 60.0), 0.002, 0.998);
  vec3 t = texture(uTrans, vec2(u, v)).rgb;
  return t * t;
}

float phaseRayleigh(float c) {
  return (3.0 / (16.0 * PI)) * (1.0 + c * c);
}

float phaseHG(float c, float g) {
  float g2 = g * g;
  float denom = max(0.001, 1.0 + g2 - 2.0 * g * c);
  return (1.0 - g2) / (4.0 * PI * denom * sqrt(denom));
}


vec3 clearSky(vec3 rd) {
  vec2 d = rd.xz / max(0.00001,length(rd.xz));
  vec2 s = uSunDir.xz / max(0.00001,length(uSunDir.xz));
  vec2 uv = sqrt(clamp(vec2(0.5-0.5*dot(d,s),rd.y),0.0,1.0));
  vec3 sky = unpackLight(texture(uSkyView,uv).rgb);
  if (uMoonDir.y > -0.025 && uNight > 0.0) {
    float m = pow(uMoonFrac,1.6)*ramp(-0.025,0.24,uMoonDir.y)*uNight;
    float a = max(0.0,1.0-dot(rd,uMoonDir));
    sky += m*vec3(0.032,0.055,0.099)*(0.34+0.03/(0.008+a));
  }
  return sky;
}
`;
  const FS_TABLE = '#version 300 es\n' + COMMUN + `
// Physical Rayleigh + Mie + Ozone single scattering + multi-scatter approx
vec3 computeAtmosphere(vec3 rd, float turb) {
  float r0 = RE + 0.05;
  float muClamp = max(rd.y, 0.0);
  float dMax = raySphere(r0, muClamp, RA);
  if (dMax < 0.0) return vec3(0.0);

  float cosSun = clamp(dot(rd, uSunDir),-1.0,1.0);
  float pRS = phaseRayleigh(cosSun);
  float pMS = phaseHG(cosSun, 0.77);
  pMS = pMS/(1.0 + 0.78*pMS);

  float bM = BETA_M_BASE * turb;
  vec3 sumRS = vec3(0.0), sumMS = vec3(0.0);
  vec3 od = vec3(0.0);

  const int STEPS = 28;
  float prevT = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float fi = (float(i) + 1.0) / float(STEPS);
    // Quadratic spacing: dense near observer/horizon
    float t = dMax * fi * fi;
    float dt = t - prevT;
    float tm = 0.5 * (prevT + t);
    prevT = t;

    vec3 pos = vec3(0.0, r0, 0.0) + vec3(rd.x, muClamp, rd.z) * tm;
    float r = length(pos);
    float h = max(0.0, r - RE);
    vec3 up = pos / r;

    float dR = exp(-h / 8.0) * dt;
    float dM = exp(-h / 1.2) * dt;
    float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0) * dt;

    vec3 stepExt = BETA_R * dR + vec3(bM * 1.1) * dM + BETA_O * dO;
    vec3 viewT = exp(-(od + stepExt * 0.5));
    od += stepExt;

    float muS = dot(up, uSunDir);
    vec3 sunT = getTrans(h, muS);
    // Extra turbidity attenuation for low sun
    float extraM = max(0.0, turb - 1.0) * 0.016;
    sunT *= exp(-extraM * exp(-h / 1.5) * (1.0 / max(0.08, muS + 0.12)));

    sumRS += viewT * sunT * dR;
    sumMS += viewT * sunT * dM;

  }

  vec3 sunI = vec3(15.0, 15.4, 16.4);
  vec3 sky = sunI * (sumRS * BETA_R * pRS + sumMS * bM * pMS);

  float sunElev = uSunDir.y;
  float horiz = exp(-muClamp*4.7);
  float az = sat(0.5+0.5*cosSun);
  float msDay = ramp(-0.18,0.35,sunElev);
  vec3 msTint = vec3(0.018,0.047,0.104)+vec3(0.27,0.31,0.35)*horiz;
  sky += msTint*msDay*(0.75+0.25*turb);

  float fire = exp(-sq((sunElev+0.016)*10.8));
  float rose = exp(-sq((sunElev+0.068)*14.5));
  sky += vec3(0.92,0.269,0.035)*fire*pow(az,3.2)*exp(-muClamp*9.0);
  sky += vec3(0.32,0.065,0.064)*rose*az*exp(-muClamp*7.0);
  sky += vec3(0.016,0.047,0.126)*exp(-sq((sunElev+0.067)*10.0))*(0.46+0.84*horiz);

  // Belt of Venus (subtle pinkish anti-solar glow above Earth's shadow at dawn/dusk)
  float anti = sat(-cosSun);
  float twi = exp(-sq((sunElev + 0.025) * 14.0));
  float beltBand = exp(-sq((muClamp - (0.045 - sunElev * 0.65)) * 16.0));
  float shadowBand = ramp(0.045 - sunElev * 0.65, -0.01 - sunElev * 0.5, muClamp);
  sky += vec3(0.27,0.112,0.106) * anti * twi * beltBand;
  sky *= 1.0 - 0.38 * anti * twi * shadowBand;

  vec3 deep = vec3(0.0010,0.0031,0.0125) + vec3(0.007,0.025,0.052)*exp(-muClamp*4.3);
  deep += vec3(0.053,0.066,0.083)*exp(-muClamp*16.0);
  sky += deep*uNight;

  return max(sky, vec3(0.0));
}

void main() {
  float up = sq(vUv.y);
  float ca = 1.0-2.0*sq(vUv.x);
  vec2 unit = normalize(uSunDir.xz + vec2(0.000001));
  vec2 rot = unit*ca + vec2(-unit.y,unit.x)*sqrt(max(0.0,1.0-ca*ca));
  vec2 ray = rot * sqrt(max(0.0,1.0-up*up));
  vec3 col = computeAtmosphere(vec3(ray.x,up,ray.y), uTurb);
  o = vec4(packLight(col),1.0);
}
`;
  const FS_CIEL = '#version 300 es\n' + COMMUN + `
uniform float uHdr, uSol, uEtoiles, uVignette; uniform vec3 uSolC;
// Starfield + subtle Milky Way in equatorial coordinates rotated by LST & latitude
vec3 renderStars(vec3 rd) {
  if (rd.y < 0.0) return vec3(0.0);
  // Horizontal -> Equatorial (X=E, Y=Up, Z=S)
  float cp = cos(uLat), sp = sin(uLat);
  // Rotate around X (East) so Y points to north celestial pole
  vec3 eq;
  eq.x = rd.x;
  eq.y = rd.y * sp - rd.z * cp; // sin(dec)
  eq.z = rd.y * cp + rd.z * sp; // cos(dec)*cos(H)
  // Rotate around celestial pole (eq.y) by LST
  float cl = cos(uLst), sl = sin(uLst);
  vec3 cel = vec3(eq.x * cl + eq.z * sl, eq.y, -eq.x * sl + eq.z * cl);

  // A broken band of light with lanes of absorbing dust, fixed to the sky.
  vec3 galN = normalize(vec3(-0.867, 0.456, -0.198));
  float gLat = abs(dot(cel, galN));
  float mwBand = exp(-gLat * gLat * 23.0);
  vec2 gUv = vec2(atan(cel.z,cel.x)/PI,cel.y*0.65);
  vec2 shift = (texture(uNoise,gUv*2.0).ra-0.5)*0.12;
  float n = texture(uNoise,gUv*1.4+shift).r*0.58
          + texture(uNoise,gUv*5.0+shift).r*0.27 + texture(uNoise,gUv*23.0).r*0.15;
  float dust = texture(uNoise,gUv*4.0-shift*0.6).r;
  float mw = mwBand*ramp(0.14,0.74,n)*(1.0-0.9*ramp(0.27,0.75,dust)*exp(-gLat*14.0));
  vec3 col = mix(vec3(0.018,0.030,0.054),vec3(0.092,0.052,0.048),sq(n))*mw;

  vec3 ac = abs(cel);
  vec2 suv = (ac.y > ac.x && ac.y > ac.z) ? cel.xz / ac.y : (ac.x > ac.z ? cel.yz / ac.x : cel.xy / ac.z);
  float face = ac.y > max(ac.x,ac.z) ? sign(cel.y)*11.0 : (ac.x > ac.z ? sign(cel.x)*37.0 : sign(cel.z)*67.0);
  float px = 2.0*tan(uFov*0.5)*uPixel.y*(0.83+0.46*dot(suv,suv));
  for (int l = 0; l < 3; l++) {
    float sc = l == 0 ? 26.0 : (l == 1 ? 77.0 : 162.0);
    vec2 g = suv * sc;
    vec2 id = floor(g)+face;
    vec2 f = fract(g) - 0.5;
    float rnd = hash21(id + float(l) * 37.1);
    float thresh = l == 0 ? 0.972 : (l == 1 ? 0.898 : 0.938-0.13*mw);
    if (rnd > thresh) {
      vec2 off = vec2(hash21(id + 1.7), hash21(id + 9.3)) - 0.5;
      vec2 d = (f-off*0.63)/max(0.001,px*sc);
      float mag = hash21(id+32.77);
      float br = (0.115+mag*mag*mag) * (l == 0 ? 1.55 : (l == 1 ? 0.53 : 0.115));
      float tw = 0.94+0.06*sin(uMotion*(1.6+mag*2.0)+rnd*123.0);
      float radius = (l == 0 ? 0.81 : (l == 1 ? 0.60 : 0.48))*(0.78+0.58*mag);
      float spot = exp(-dot(d,d)/sq(radius));
      if(l == 0) {
        spot += 0.065*exp(-length(d)*0.54) + 0.035*exp(-dot(d,d)*0.087);
        spot += 0.045*sq(mag)*exp(-abs(d.x*d.y)*2.7-length(d)*0.25);
      }
      float temp = hash21(id + 19.4);
      vec3 scCol = mix(vec3(1.0,0.77,0.55),vec3(0.60,0.79,1.0),temp);
      col += scCol * spot * br * tw;
    }
  }
  return col * smoothstep(0.0, 0.14, rd.y);
}

// Les planètes à l'œil nu : un point fixe et net (ni scintillement ni aigrettes, contrairement aux étoiles), très léger halo ;
// plus vif que les étoiles sans jamais crier ; la teinte vient de l'indice de couleur de chaque planète.
vec3 planetPoint(vec3 rd, vec4 P, vec3 tint) {
  if (P.w <= 0.0) return vec3(0.0);
  float c = dot(rd, P.xyz);
  if (c < 0.995) return vec3(0.0);
  float ang = length(cross(rd, P.xyz));
  float px = max(1e-5, 2.0 * tan(uFov * 0.5) * uPixel.y);
  float d = ang / px;
  float r = 0.95 + 0.12 * clamp(P.w, 0.0, 2.3);
  return tint * P.w * (exp(-d * d / (r * r)) + 0.06 * exp(-d / (r * 3.5)));
}
vec3 renderPlanets(vec3 rd) {
  if (rd.y < 0.0) return vec3(0.0);
  vec3 c = planetPoint(rd, uPl0, vec3(1.0, 0.94, 0.86)) + planetPoint(rd, uPl1, vec3(1.0, 0.97, 0.90)) + planetPoint(rd, uPl2, vec3(1.0, 0.62, 0.42))
         + planetPoint(rd, uPl3, vec3(1.0, 0.93, 0.80)) + planetPoint(rd, uPl4, vec3(1.0, 0.87, 0.62));
  return c * smoothstep(0.0, 0.06, rd.y);
}

// Render realistic 3D-lit Moon disc with maria, craters, phase & earthshine
vec3 renderMoon(vec3 rd, out float moonMask) {
  moonMask = 0.0;
  if (uMoonDir.y < -0.05) return vec3(0.0);
  float cosA = dot(rd, uMoonDir);
  float angR = uMoonR;
  if (cosA < cos(angR * 3.2)) return vec3(0.0);

  // Basis aligned to Moon direction
  vec3 upRef = abs(uMoonDir.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 mRight = normalize(cross(upRef, uMoonDir));
  vec3 mUp = cross(uMoonDir, mRight);

  vec3 diff = rd - uMoonDir * cosA;
  vec2 p = vec2(dot(diff, mRight), dot(diff, mUp)) / angR;
  // Subtle atmospheric flattening very close to horizon
  float flatK = 1.0 + 0.12 * exp(-max(0.0, uMoonDir.y) * 28.0);
  p.y *= flatK;
  float r2 = dot(p, p);

  vec3 mTrans = getTrans(0.05, uMoonDir.y);
  // Extra warm tint near horizon from aerosols
  mTrans *= exp(-max(0.0, uTurb - 0.8) * 0.25 * (1.0 / max(0.08, uMoonDir.y + 0.10)) * vec3(0.6, 0.9, 1.35));

  vec3 glow = vec3(0.95, 0.92, 0.86) * mTrans * (0.04 + 0.28 * uMoonFrac) * exp(-max(0.0, r2 - 0.9) * 1.4) * 0.35;
  if (r2 > 1.04) return glow;

  float edge = 1.0 - smoothstep(0.92, 1.03, sqrt(r2));
  moonMask = edge;
  float pz = sqrt(max(0.0, 1.0 - min(1.0, r2)));
  vec3 nLocal = normalize(vec3(p.x, p.y, pz));
  // Transform normal to world space (facing observer = -uMoonDir)
  vec3 nWorld = normalize(mRight * nLocal.x + mUp * nLocal.y - uMoonDir * nLocal.z);

  // la vraie carte de la Lune : la normale du ciel est portée dans le repère de la Lune (libration, axe), puis lue en longitude / latitude sélénographiques
  vec3 bn = vec3(dot(nWorld, uMoonBX), dot(nWorld, uMoonBY), dot(nWorld, uMoonBZ));
  float tx = texture(uMoonTex, vec2(atan(bn.y, bn.x) * 0.15915494 + 0.5, asin(clamp(bn.z, -1.0, 1.0)) * 0.31830989 + 0.5)).r;
  vec3 albedo = vec3(1.0, 0.985, 0.95) * (0.1 + 1.05 * pow(tx, 1.25));

  // Lunar Hapke-like diffuse (flatter across full disc than pure Lambert)
  float ndl = max(0.0, dot(nWorld, uSunDir));
  float ndlSoft = pow(max(0.0001, ndl), 0.68) * step(0.0001, ndl);
  float limb = 0.78 + 0.22 * pow(max(0.0001, pz), 0.45);
  // Eclipse de Lune : l'ombre et la pénombre de la Terre, lues en kilomètres (géométrie exacte, parallaxe comprise) ; l'ombre est cuivrée (lumière réfractée par l'atmosphère terrestre)
  vec3 eclK = vec3(1.0);
  if (uShadow.z > 0.5) {
    vec3 v = uShOff + nWorld;
    v -= uShAxis * dot(v, uShAxis);
    float rho = length(v);
    float depth = clamp(rho / uShadow.x, 0.0, 1.0);
    float umb = ramp(uShadow.x * 1.035, uShadow.x * 0.965, rho);
    float penLight = 1.0 - 0.6 * sq(ramp(uShadow.y, uShadow.x, rho));
    float inside = mix(0.006, 0.075, sq(depth) * (3.0 - 2.0 * depth));
    eclK = mix(vec3(penLight), vec3(1.0, 0.36, 0.14) * inside * (1.0 + 2.2 * ramp(0.75, 1.0, depth)), umb);
  }
  // Earthshine (lumière cendrée) strongest on thin crescent
  float earthshine = (0.009 + 0.034*(1.0-uMoonFrac))*ramp(0.08,-0.06,uSunDir.y)*ramp(0.0,0.07,uMoonFrac);
  float nightScale = mix(1.0,0.41,ramp(0.05,-0.15,uSunDir.y));

  vec3 litCol = albedo * (ndlSoft * 3.6 * nightScale * limb * eclK + earthshine * vec3(0.72, 0.84, 1.05));
  return litCol * mTrans * edge + glow * (1.0 - edge * 0.5);
}
// AgX approximation adapted from three.js, tonemapping_pars_fragment (MIT).
vec3 agx(vec3 lightValue) {
  const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
  const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
  const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
  const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
  vec3 x = inset*to2020*lightValue;
  x = sat3((log2(max(x,vec3(0.00001)))+12.47393)/16.5);
  vec3 q=x*x, r=q*q;
  vec3 sigmoid = 15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
  vec3 y = toSRGB*pow(max(vec3(0.0),outset*sigmoid),vec3(2.2));
  float lum=dot(y,vec3(0.2126,0.7152,0.0722));
  return max(vec3(0.0),mix(vec3(lum),y,1.16));
}

vec3 develop(vec3 lightValue,float solarCore) {
  vec3 c=max(vec3(0.0),lightValue*uExposure);
  float peak=max(0.000001,maximum(c));
  // Preserve ratios as the film shoulder takes over. Only the solar disc gets full white.
  float excess=max(0.0,peak-1.75);
  vec3 bounded=c*((peak-excess+excess/(1.0+excess/2.8))/peak);
  vec3 daylight=vec3(0.0);
  if (uNight<1.0 && uFair<1.0) {
    daylight=agx(mix(bounded,c,solarCore));
    float white=mix(0.923,1.0,solarCore);
    daylight*=min(1.0,white/max(0.00001,maximum(daylight)));
  }
  if(uFair>0.0){
    float above=max(peak-0.82,0.0);
    float ceiling=peak-above+above/(1.0+above/(0.151+0.029*solarCore));
    vec3 exposed=mix(c*(ceiling/peak),vec3(ceiling),above/(above+7.2));
    daylight=mix(daylight,exposed,uFair);
  }
  // A neutral shoulder in the dark preserves faint, spectrally narrow emissions.
  float overflow=max(0.0,peak-0.53);
  float mapped=peak-overflow+overflow/(1.0+overflow/0.47);
  vec3 night=mix(c*(mapped/peak),vec3(mapped),overflow/(overflow+6.4));
  vec3 result=mix(daylight,night,uNight);
  vec2 delta=vUv-0.5;
  result *= 1.0-(0.52-0.22*uFair)*dot(delta,delta);
  return pow(max(vec3(0.0),result),vec3(1.0/2.2));
}


// assemblage de la brique : ciel clair, étoiles, planètes, Lune, Soleil (calculs de la passe principale de Nimbus), sol en silhouette
void main(){
  vec3 rd = worldRay(vUv);
  bool bas = rd.y < 0.;
  vec3 sky = clearSky(bas ? normalize(vec3(rd.x, 0.0005, rd.z)) : rd);
  float moonMask = 0.0;
  vec3 moonCol = renderMoon(rd, moonMask);
  if (rd.y > 0.0 && uNight > 0.001) {
    float stars = uNight * (1.0 - 0.65 * uMoonFrac * sat(uMoonDir.y * 4.0));
    sky += renderStars(rd) * getTrans(0.05, rd.y) * stars * (1.0 - moonMask) * uEtoiles;
    sky += renderPlanets(rd) * getTrans(0.05, rd.y) * uNight * (1.0 - 0.3 * uMoonFrac * sat(uMoonDir.y * 4.0)) * (1.0 - moonMask);
  }
  sky += moonCol;
  float cosSun = clamp(dot(rd, uSunDir), -1.0, 1.0);
  float sunAng = acos(cosSun);
  vec3 sunT0 = getTrans(0.09, max(0.0, uSunDir.y)) * ramp(-0.016, 0.004, uSunDir.y);
  float flatK = 1.0 + 0.15 * exp(-max(0.0, uSunDir.y) * 33.0);
  vec3 discVec = (rd - uSunDir) * vec3(1.0, flatK, 1.0);
  float sr = length(discVec) / 0.0088;
  float disc = 1.0 - ramp(0.89, 1.05, sr);
  float limb = 0.64 + 0.36 * sqrt(max(0.0, 1.0 - sr * sr));
  float sunCut = 1.0;
  if (uSunVis < 0.9999) sunCut = ramp(uMoonR * 0.97, uMoonR * 1.03, acos(clamp(dot(rd, uMoonDir), -1.0, 1.0)));
  float core = disc * sunCut * (bas && uSol > 0.5 ? 0.0 : 1.0);
  vec3 warm = pow(max(vec3(0.0), sunT0), vec3(0.66));
  float glow = (1.83 * exp(-sunAng * 51.0) + 0.4 * exp(-sunAng * 9.0)) * uSunVis;
  sky += vec3(1.2, 0.97, 0.73) * warm * glow;
  vec3 col = sky + vec3(23.0, 19.2, 14.0) * warm * core * limb;
  if (bas && uSol > 0.5) {
    // sol : une plaine sombre éclairée par le ciel et le Soleil rasant, fondue dans la brume de l'horizon
    vec3 hz = clearSky(normalize(vec3(rd.x, 0.02, rd.z)));
    vec3 terre = uSolC * (hz * 0.4 + warm * max(uSunDir.y, 0.0) * 0.9 + vec3(0.002, 0.003, 0.006) * uNight);
    col = mix(col, terre, ramp(0.0, -0.006, rd.y) * (1.0 - 0.6 * exp(rd.y * 40.0)));
  }
  col *= uEclDim;
  if (uHdr > 0.5) { o = vec4(max(col * uExposure, vec3(0.0)), 1.0); return; }
  col = develop(col, core);
  float grain = (ign(gl_FragCoord.xy) - 0.5) * 0.64 + (hash21(gl_FragCoord.xy) - 0.5) * 0.52;
  col += grain * mix(0.011, 0.025, uNight);
  o = vec4(sat3(col), 1.0);
}`;

  const PLANETES_TEINTES = 5;
  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    let P = {}, tBruit = null, tTrans = null, tLune = null, table = null, cleTable = '';
    function init() {
      P = { table: C.programme(null, FS_TABLE, 'ciel table'), ciel: C.programme(null, FS_CIEL, 'ciel') };
      tBruit = C.texture(256, 256, { donnees: buildNoiseTexture(256), repete: true, mip: true });
      tTrans = C.texture(256, 64, { donnees: buildTransmittanceLUT(256, 64) });
      table = C.cible(192, 96, { format: 'rgba8' });
      cleTable = '';
      tLune = window.CIEL_REEL && window.LUNE_CARTE ? CIEL_REEL.textureLune(gl, 0, () => {}) : C.texture(1, 1, { donnees: new Uint8Array([150, 150, 150, 255]) });
    }
    init();
    const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    function nuit(e) { return ease(-0.048, -0.212, e.soleil[1]); }
    // exposition de Nimbus : on mesure le ciel, pas le disque du Soleil ; plus claire face au Soleil, un peu relevée la nuit
    function exposition(e, lacet, tangage, ev) {
      const sy = e.soleil[1], az = Math.atan2(e.soleil[0], -e.soleil[2]) * 180 / Math.PI;
      const alt = Math.asin(Math.max(-1, Math.min(1, sy)));
      const facing = Math.cos(((lacet || 0) - az) * Math.PI / 180) * Math.cos(alt) * Math.cos((tangage || 0) * Math.PI / 180) + Math.sin((tangage || 0) * Math.PI / 180) * sy;
      const meter = ease(-0.024, 0.23, sy) * (0.31 + 0.34 * ease(0.36, 1, facing));
      return Math.pow(2, (ev || 0) - meter + 0.14 * nuit(e));
    }
    function uniformes(e, o, w, h) {
      const pl = e.planetes || [];
      const sh = e.ombre;
      const obsc = 1 - (e.soleilVisible != null ? e.soleilVisible : 1);
      const ax = e.axesLune || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      return {
        uRes: [w, h], uTime: o.temps || 0, uMotion: o.temps || 0, uCam: [(o.lacet || 0) * Math.PI / 180, (o.tangage || 0) * Math.PI / 180], uFov: (o.champ || 60) * Math.PI / 180,
        uSunDir: e.soleil, uMoonDir: e.lune, uMoonFrac: e.fraction, uMoonR: e.rayonLune || 0.0118,
        uMoonBX: ax[0], uMoonBY: ax[1], uMoonBZ: ax[2],
        uShadow: sh ? [sh.ru, sh.rp, 1, 0] : [0, 0, 0, 0], uShOff: sh ? sh.off : [0, 0, 0], uShAxis: sh ? sh.axe : [0, 0, 1],
        uPl0: pl[0] || [0, 0, 0, 0], uPl1: pl[1] || [0, 0, 0, 0], uPl2: pl[2] || [0, 0, 0, 0], uPl3: pl[3] || [0, 0, 0, 0], uPl4: pl[4] || [0, 0, 0, 0],
        uSunVis: 1 - obsc, uEclDim: (1 - 0.45 * obsc * obsc) * (1 - 0.92 * ease(0.9, 1, obsc)),
        uLst: e.sideral || 0, uLat: e.latitude || 0.81, uTurb: o.turbidite != null ? o.turbidite : 1.1,
        uExposure: o.expo != null ? o.expo : exposition(e, o.lacet, o.tangage, o.ev), uNight: nuit(e), uFair: 0,
        uPixel: [1 / w, 1 / h], uNoise: tBruit, uTrans: tTrans, uMoonTex: tLune, uSkyView: table,
      };
    }
    // e : CIEL_REEL.etatCiel(date) ; o : { lacet, tangage, champ (degrés, vertical), ev, expo, turbidite, hdr, sol: [r, g, b] | null, etoiles, temps }
    function rendre(cible, e, o) {
      o = o || {};
      if (!e || C.perdu) return;
      const w = cible ? cible.w : gl.drawingBufferWidth, h = cible ? cible.h : gl.drawingBufferHeight;
      const U = uniformes(e, o, w, h);
      // la table du ciel ne dépend que de la hauteur du Soleil et de la turbidité
      const cle = e.soleil[1].toFixed(5) + ':' + U.uTurb.toFixed(3);
      if (cle !== cleTable) { C.passe(P.table, table, Object.assign({}, U, { uRes: [192, 96], uSkyView: null })); cleTable = cle; }
      C.passe(P.ciel, cible, Object.assign(U, { uHdr: o.hdr ? 1 : 0, uSol: o.sol ? 1 : 0, uSolC: o.sol || [0, 0, 0], uEtoiles: o.etoiles != null ? o.etoiles : 1 }));
    }
    return {
      rendre, exposition, nuit, etat: (d, l) => window.CIEL_REEL ? CIEL_REEL.etatCiel(d, l) : null,
      restaurer() { init(); },
      liberer() { for (const k in P) C.liberer(P[k]); C.liberer(tBruit); C.liberer(tTrans); C.liberer(table); },
    };
  }

  window.CIEL = { creer };
})();
