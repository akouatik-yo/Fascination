/**
 * COUCHE NUAGEUSE VIVANTE (Manche 3).
 *
 * Prend n'importe quelle `WeatherGridSource` (simulation `WeatherSim` ou grille réelle GFS/ICON
 * via `WeatherFeedAdapter`) et produit :
 *  - `weatherA` & `weatherB` : textures équirectangulaires 96×48 lues par le terrain et le volume ;
 *  - `map` : carte cubique haute résolution (R = nuages bas/fronts/mur d'œil,
 *    G = cirrus/enclumes, B = pluie/orage, A = poussière/brouillard) sans couture ni déformation polaire.
 */
import * as THREE from "three";
import type { WeatherGridSource } from "../../weather/types";
import { GRID_H, GRID_W } from "../../weather/WeatherSim";
import { COMMON } from "../shaders";

const MAX_STORMS = 10;
const SIZE = 640; // points par côté de face

const ATLAS_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D uGridA; // R cloudLow, G cloudHigh, B rain/40, A snow
uniform sampler2D uGridB; // R fog, G dust, B waves/15, A (temp+50)/100
uniform vec4 uStorms[${MAX_STORMS}];    // xyz dir, w radiusRad (négatif = tropical)
uniform vec4 uStormInfo[${MAX_STORMS}]; // x rMaxRad, y windNorm (0..1), z hemi (+1/-1), w ageRad
uniform float uDays;
uniform int uFaceI;
// repère de chaque face, tel que la carte graphique relit une texture cubique (+X −X +Y −Y +Z −Z)
const vec3 CF[6] = vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
const vec3 CR[6] = vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0),vec3(1,0,0),vec3(-1,0,0));
const vec3 CU[6] = vec3[6](vec3(0,-1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1),vec3(0,-1,0),vec3(0,-1,0));
in vec2 vUv;
out vec4 o;

float vn(vec3 p){ return textureLod(uNoise, p/64.0, 0.0).r; }
float fbm(vec3 p){
  return vn(p)*0.52 + vn(p*2.09+11.3)*0.25 + vn(p*4.31+5.1)*0.14 + vn(p*8.9+2.7)*0.09;
}
vec2 dirToEq(vec3 d){
  float lon = atan(d.x, d.z);
  float lat = asin(clamp(d.y, -1.0, 1.0));
  return vec2(lon / (2.0 * PI) + 0.5, 0.5 - lat / PI);
}

// Lecture bicubique (B-spline, 4 prises) : la grille 96x48 ne laisse plus deviner ses carrés
vec4 gridSmooth(sampler2D g, vec2 uv){
  vec2 res = vec2(96.0, 48.0);
  vec2 x = uv * res - 0.5, i = floor(x), f = x - i;
  vec2 w0 = (1.0-f)*(1.0-f)*(1.0-f)/6.0;
  vec2 w1 = (4.0 - 6.0*f*f + 3.0*f*f*f)/6.0;
  vec2 w3 = f*f*f/6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (i - 0.5 + w1/g0)/res, b = (i + 1.5 + w3/g1)/res;
  return (textureLod(g, a, 0.0)*g0.x + textureLod(g, vec2(b.x,a.y), 0.0)*g1.x)*g0.y
       + (textureLod(g, vec2(a.x,b.y), 0.0)*g0.x + textureLod(g, b, 0.0)*g1.x)*g1.y;
}

void main(){
  vec2 t = vUv * 2.0 - 1.0;
  vec3 d = normalize(CF[uFaceI] + CR[uFaceI] * t.x + CU[uFaceI] * t.y);

  // Enroulement fin autour des cyclones et dépressions (respecte Coriolis dans chaque hémisphère)
  vec3 sd = d;
  float wallBoost = 0.0;
  float eyeCut = 0.0;
  float stormRain = 0.0;
  for(int i = 0; i < ${MAX_STORMS}; i++){
    float wNorm = uStormInfo[i].y;
    if(wNorm < 0.05) continue;
    vec3 c = uStorms[i].xyz;
    float R = abs(uStorms[i].w);
    float r = acos(clamp(dot(d, c), -1.0, 1.0));
    if(r > R * 1.65) continue;

    bool trop = uStorms[i].w < 0.0;
    float hemi = uStormInfo[i].z; // +1 Nord (anti-horaire), -1 Sud (horaire)
    float rMax = max(0.004, uStormInfo[i].x);
    float age = uStormInfo[i].w;

    // Rotation du domaine en sens inverse pour sculpter des bras spiralés crédibles (jamais un autocollant)
    float k = wNorm * exp(-sq(r / (R * 0.72)));
    float ang = -hemi * (trop ? 3.8 : 2.3) * k * (1.0 - r / (R * 1.65));
    float ca = cos(ang), sa = sin(ang);
    sd = sd * ca + cross(c, sd) * sa + c * dot(c, sd) * (1.0 - ca);

    if(trop){
      // Repère local du cyclone
      vec3 E = normalize(cross(vec3(0.0, 1.0, 0.0), c) + vec3(1e-4, 0.0, 0.0));
      vec3 No = cross(c, E);
      float th = atan(dot(d, No), dot(d, E));
      float wob = (fbm(d * 18.0 + float(i) * 3.1) - 0.5) * 3.6 + (vn(d * 58.0) - 0.5) * 1.4;
      // Spirale logarithmique organique, effilochée, anti-horaire au Nord / horaire au Sud
      float ph = th + hemi * (2.3 * log(max(r, 0.002) / rMax) - age);
      float arms = pow(0.5 + 0.5 * cos(2.0 * ph + wob), 1.25) * 0.65 + pow(0.5 + 0.5 * cos(3.0 * ph - wob * 0.7), 1.5) * 0.35;
      float shred = fbm(sd * 22.0 + float(i) * 7.3);
      float bands = smoothstep(R * 1.38, rMax * 0.95, r) * (0.28 + 0.78 * arms) * (0.55 + 0.75 * shred);
      // Mur d'œil épais et cotonneux autour de rMax * 1.15
      float wall = exp(-sq((r - rMax * 1.15) / (rMax * 0.65))) * (0.78 + 0.45 * shred) * smoothstep(0.28, 0.65, wNorm);
      wallBoost = max(wallBoost, max(bands * wNorm * 0.88, wall * 1.2));
      stormRain = max(stormRain, wall * wNorm * 1.2 + bands * wNorm * 0.38);
      // Œil limpide et bleu au centre
      float eye = (1.0 - smoothstep(rMax * 0.45, rMax * 0.92, r)) * smoothstep(0.32, 0.62, wNorm);
      eyeCut = max(eyeCut, eye);
    }
  }

  // Le champ grossier est tordu par le bruit avant lecture : contours déchirés, jamais alignés sur la grille
  vec3 tear = vec3(vn(sd*8.0+3.7), vn(sd*8.0+21.1), vn(sd*8.0+40.3)) - 0.5;
  vec3 tear2 = vec3(vn(sd*27.0+9.3), vn(sd*27.0+27.9), vn(sd*27.0+50.7)) - 0.5;
  vec2 eq = dirToEq(normalize(sd + tear*0.13 + tear2*0.045));
  vec4 gA = gridSmooth(uGridA, eq);
  vec4 gB = gridSmooth(uGridB, dirToEq(normalize(d + tear*0.06 + tear2*0.02)));

  // Détail de coton organique à plusieurs échelles (bords effilochés, jamais de nappe uniforme)
  vec3 q = sd * 1.0;
  vec3 warp = vec3(vn(q * 6.5 + uDays * 0.08), vn(q * 6.5 + 17.3), vn(q * 6.5 + 31.7)) - 0.5;
  float cotton = fbm(q * 10.5 + warp * 2.2 + vec3(uDays * 0.05));
  float cells = vn(q * 28.0 + warp * 4.5);
  float wisps = fbm(vec3(q.x * 6.5, q.y * 17.0, q.z * 6.5) + warp * 2.8 + 5.0);

  // Nuages bas équilibrés (~35 % du globe : vrais fronts, cumulus, mers de nuages et cyclones sculptés)
  float lowField = max(gA.r * 0.96, wallBoost);
  float low = smoothstep(0.30, 0.92, lowField * 1.04 + (cotton - 0.50) * 0.80 + (cells - 0.50) * 0.30);
  low *= 0.84 + 0.30 * cells; // épaisseur inégale : le coton laisse passer le jour
  low = max(low, gB.r * 0.50 * smoothstep(0.38, 0.76, cotton));
  low *= (1.0 - eyeCut * 0.98);

  // Cirrus et enclumes d'orage (voiles fins étirés par les jets)
  float hiBase = max(gA.g * 0.92, wallBoost * 0.78);
  float hi = smoothstep(0.34, 0.84, hiBase + (wisps - 0.50) * 0.52);
  hi *= (1.0 - eyeCut * 0.96);

  // Précipitations / activité orageuse (strictement sous nuages denses)
  float rain = clamp(max(gA.b, stormRain) * smoothstep(0.25, 0.65, low + hi * 0.4), 0.0, 1.0);
  rain *= (1.0 - eyeCut);

  // Canal A : poussière / sable (0..0.5) ou signature d'œil / brouillard
  float extra = clamp(gB.g, 0.0, 1.0);

  o = vec4(clamp(low, 0.0, 1.0), clamp(hi, 0.0, 1.0), rain, extra);
}
`;

export class CloudLayer {
  /** Carte affichée ; l'autre se dessine à l'abri, puis les deux s'échangent. */
  map: THREE.IUniform<THREE.Texture>;
  private front = this.cube();
  private back = this.cube();
  weatherA: THREE.DataTexture;
  weatherB: THREE.DataTexture;
  private dataA = new Uint8Array(GRID_W * GRID_H * 4);
  private dataB = new Uint8Array(GRID_W * GRID_H * 4);
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: THREE.ShaderMaterial;
  private face = 6;
  private lastGridTime = -1;
  private lastUploadSec = -1;

  constructor(noise: THREE.Data3DTexture) {
    this.map = { value: this.front.texture };
    const mkTex = (data: Uint8Array) => {
      const t = new THREE.DataTexture(data, GRID_W, GRID_H, THREE.RGBAFormat);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearFilter;
      t.flipY = false;
      t.needsUpdate = true;
      return t;
    };
    this.weatherA = mkTex(this.dataA);
    this.weatherB = mkTex(this.dataB);

    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uNoise: { value: noise },
        uCloudMap: { value: null },
        uSun: { value: new THREE.Vector3() },
        uMoon: { value: new THREE.Vector3() },
        uNightMode: { value: 0 },
        uGridA: { value: this.weatherA },
        uGridB: { value: this.weatherB },
        uStorms: { value: Array.from({ length: MAX_STORMS }, () => new THREE.Vector4()) },
        uStormInfo: { value: Array.from({ length: MAX_STORMS }, () => new THREE.Vector4()) },
        uDays: { value: 0 },
        uFaceI: { value: 0 },
      },
      vertexShader: `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader: ATLAS_FRAG,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
  }

  private cube() {
    return new THREE.WebGLCubeRenderTarget(SIZE, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  }

  /** Un changement demandé attend encore d'être dessiné. */
  get pending() {
    return this.lastGridTime < 0;
  }

  /** Force un rafraîchissement immédiat des 6 faces (ex. interaction, changement de source ou frise). */
  invalidate() {
    this.lastGridTime = -1;
    this.face = 6;
  }

  warm(r: THREE.WebGLRenderer) {
    r.setRenderTarget(this.back);
    r.compile(this.scene, this.cam);
  }

  private packGrid(src: WeatherGridSource) {
    const g = src.getGrid();
    const n = GRID_W * GRID_H;
    const A = this.dataA;
    const B = this.dataB;
    for (let k = 0; k < n; k++) {
      const o = k * 4;
      A[o] = Math.min(255, Math.max(0, (g.cloudLow[k] * 255) | 0));
      A[o + 1] = Math.min(255, Math.max(0, (g.cloudHigh[k] * 255) | 0));
      A[o + 2] = Math.min(255, Math.max(0, ((g.rain[k] / 35) * 255) | 0));
      A[o + 3] = Math.min(255, Math.max(0, (g.snow[k] * 255) | 0));

      B[o] = Math.min(255, Math.max(0, (g.fog[k] * 255) | 0));
      B[o + 1] = Math.min(255, Math.max(0, (g.dust[k] * 255) | 0));
      B[o + 2] = Math.min(255, Math.max(0, ((g.waves[k] / 14) * 255) | 0));
      B[o + 3] = Math.min(255, Math.max(0, (((g.temp[k] + 50) / 100) * 255) | 0));
    }
    this.weatherA.needsUpdate = true;
    this.weatherB.needsUpdate = true;
  }

  /** `faces` : nombre de faces peintes d'un coup quand un changement est demandé. */
  update(renderer: THREE.WebGLRenderer, src: WeatherGridSource, days: number, realTimeSec: number, faces = 6) {
    const g = src.getGrid();
    const force = this.lastGridTime < 0;
    const gridChanged = g.timeMs !== this.lastGridTime;
    const due = realTimeSec - this.lastUploadSec > 0.2;

    if (this.face >= 6 && (force || (gridChanged && due))) {
      this.packGrid(src);
      this.lastGridTime = g.timeMs;
      this.lastUploadSec = realTimeSec;
      this.face = 0;

      const storms = src.getStorms();
      const uS = this.mat.uniforms.uStorms.value as THREE.Vector4[];
      const uI = this.mat.uniforms.uStormInfo.value as THREE.Vector4[];
      for (let i = 0; i < MAX_STORMS; i++) {
        const s = storms[i];
        if (s) {
          const rad = s.radiusKm / 6371;
          uS[i].set(s.dir[0], s.dir[1], s.dir[2], s.tropical ? -rad : rad);
          uI[i].set(s.rMaxKm / 6371, Math.min(1, s.maxWindMs / 62), s.hemi, (s.ageHours * 0.25) % 62.83);
        } else {
          uS[i].set(0, 1, 0, 0.05);
          uI[i].set(0.01, 0, 1, 0);
        }
      }
      this.mat.uniforms.uDays.value = ((days % 2000) + 2000) % 2000;
    }

    if (this.face >= 6) return false;
    const count = force ? faces : 1;
    const prev = renderer.getRenderTarget();
    for (let k = 0; k < count && this.face < 6; k++, this.face++) {
      this.mat.uniforms.uFaceI.value = this.face;
      this.back.texture.generateMipmaps = this.face === 5; // les niveaux réduits, une fois les six faces prêtes
      renderer.setRenderTarget(this.back, this.face);
      renderer.render(this.scene, this.cam);
    }
    renderer.setRenderTarget(prev);
    if (this.face >= 6) {
      [this.front, this.back] = [this.back, this.front];
      this.map.value = this.front.texture;
    }
    return true;
  }
}
