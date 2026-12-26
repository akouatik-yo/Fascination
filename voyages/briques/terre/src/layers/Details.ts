/**
 * Les détails de maître, visibles seulement de près :
 * flocage en volume et hameaux, baleines, phares, volcans, montgolfières, aéroports.
 * Unité locale des modèles : 1 = 1 km de maquette.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { D2R, EARTH_R, dirFromLatLon, latLonFromDir } from "../core/geo";
import type { TerrainSource } from "../data/sources";
import { MobileLayer, surfaceMatrix, type Actor } from "./MobileLayer";

const KM = 1000 / EARTH_R;

/** Matériau éclairé par le Soleil commun ; `glow` s'allume la nuit. */
export function litMaterial(uniforms: Record<string, THREE.IUniform>, color: THREE.ColorRepresentation, glow = 0, glowColor: THREE.ColorRepresentation = 0xffa040, instanced = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSun: uniforms.uSun,
      uNightMode: uniforms.uNightMode ?? { value: 0 },
      uGrow: uniforms.uGrow ?? { value: 1 },
      uColor: { value: new THREE.Color(color) },
      uGlow: { value: glow },
      uGlowC: { value: new THREE.Color(glowColor) },
    },
    vertexShader: `
      uniform vec3 uSun; uniform float uNightMode; uniform float uGlow; uniform float uGrow; varying vec3 vN; varying vec3 vUp; varying vec3 vC;
      void main(){
        mat4 m = modelMatrix;
        ${instanced ? "m = modelMatrix * instanceMatrix;" : ""}
        vec3 lp = position;
        ${instanced ? "float muV = mix(dot(normalize(mat3(m)*vec3(0.0,1.0,0.0)), uSun), -0.35, uNightMode); lp *= uGrow; lp *= 1.0 - 0.6*smoothstep(0.04,-0.08, muV)*step(uGlow,0.1);" : ""}
        vec4 w = m*vec4(lp,1.0);
        vN = normalize(mat3(m)*normal);
        vUp = normalize(mat3(m)*vec3(0.0,1.0,0.0));
        vC = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      uniform vec3 uSun; uniform float uNightMode; uniform vec3 uColor; uniform float uGlow; uniform vec3 uGlowC;
      varying vec3 vN; varying vec3 vUp; varying vec3 vC;
      void main(){
        vec3 n = normalize(vN);
        float mu = mix(dot(normalize(vUp),uSun), -0.35, uNightMode);
        vec3 sun = exp(-vec3(0.028,0.075,0.17)/(max(mu,0.0)+0.06))*smoothstep(-0.08,0.08,mu)*3.0;
        vec3 amb = mix(vec3(0.085,0.11,0.19), vec3(0.22,0.30,0.45), smoothstep(-0.15,0.3,mu));
        vec3 c = uColor*vC*(sun*max(dot(n,uSun),0.0) + amb*(0.7+0.3*dot(n,normalize(vUp))));
        c += uGlowC*uGlow*smoothstep(0.02,-0.08,mu);
        gl_FragColor = vec4(c,1.0);
      }`,
  });
}

const cone = (r: number, h: number, y: number, seg = 6) => new THREE.ConeGeometry(r, h, seg).translate(0, y + h / 2, 0);
const cyl = (a: number, b: number, h: number, y: number, seg = 10) => new THREE.CylinderGeometry(a, b, h, seg).translate(0, y + h / 2, 0);

/** touffe de mousse irrégulière (pas une boule lisse) */
function tuftGeometry() {
  const g = new THREE.IcosahedronGeometry(0.52, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + 0.42 * Math.sin(x * 23.1 + y * 17.7) * Math.sin(z * 19.3 + x * 11.9);
    p.setXYZ(i, x * k, y * k * 0.72, z * k);
  }
  g.computeVertexNormals();
  return g.translate(0, 0.26, 0);
}

/** Flocage en volume et hameaux autour du point regardé. */
export class Scatter {
  group = new THREE.Group();
  private conif: THREE.InstancedMesh;
  private broad: THREE.InstancedMesh;
  private walls: THREE.InstancedMesh;
  private roofs: THREE.InstancedMesh;
  private key = "";
  private grow = { value: 0 };
  private src: TerrainSource;

  constructor(src: TerrainSource, uniforms: Record<string, THREE.IUniform>) {
    this.src = src;
    uniforms = { ...uniforms, uGrow: this.grow };
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const im = new THREE.InstancedMesh(g, m, n);
      im.count = 0;
      im.frustumCulled = false;
      this.group.add(im);
      return im;
    };
    const white = 0xffffff;
    this.conif = mk(mergeGeometries([cone(0.42, 0.9, 0.0, 5), cone(0.3, 0.7, 0.45, 5)])!, litMaterial(uniforms, white, 0.011, 0xc08038, true), 10000);
    this.broad = mk(tuftGeometry(), litMaterial(uniforms, white, 0.011, 0xc08038, true), 10000);
    this.walls = mk(new THREE.BoxGeometry(0.5, 0.34, 0.36).translate(0, 0.17, 0), litMaterial(uniforms, 0xcdbb9c, 0.28, 0xffa648, true), 3500);
    this.roofs = mk(new THREE.ConeGeometry(0.4, 0.26, 4).rotateY(Math.PI / 4).scale(1, 1, 0.75).translate(0, 0.47, 0), litMaterial(uniforms, white, 0, 0, true), 3500);
    for (const im of [this.conif, this.broad, this.roofs]) im.setColorAt(0, new THREE.Color()); // le nuanceur teinté se prépare d'avance
  }

  /** centre = point visé ; dist = distance caméra ; renvoie true si reconstruit. */
  update(center: THREE.Vector3, dist: number, exag: number) {
    this.group.visible = dist < 0.19;
    if (!this.group.visible) {
      if (this.job) this.key = "";
      this.job = null;
      return;
    }
    // la végétation « pousse » pendant le plongeon : aucune apparition brutale
    this.grow.value = THREE.MathUtils.smoothstep(0.19 - dist, 0, 0.06);
    const radiusKm = Math.min(520, Math.max(150, (dist / KM) * 0.62));
    const spacing = radiusKm / 82; // km entre deux touffes
    const { lat, lon } = latLonFromDir(center.x, center.y, center.z);
    const step = spacing / 111.2;
    const snap = radiusKm / 111.2 / 5;
    if (this.job) return this.plant();
    const key = `${Math.round(lat / snap)}:${Math.round(lon / snap)}:${Math.round(Math.log(radiusKm) * 6)}:${exag.toFixed(0)}`;
    if (key === this.key) return;
    this.key = key;
    const rows = Math.floor(radiusKm / spacing);
    this.job = { lon, exag, step, rows, i0: Math.round(lat / step), size: Math.max(1.2, spacing * 0.86), di: -rows, nc: 0, nb: 0, nh: 0 };
    this.plant();
  }

  /** Plantation en cours : quelques rangées par image, affichées d'un coup quand tout est prêt. */
  private job: { lon: number; exag: number; step: number; rows: number; i0: number; size: number; di: number; nc: number; nb: number; nh: number } | null = null;
  get busy() {
    return !!this.job;
  }

  private plant() {
    const J = this.job!;
    const { lon, exag, step, rows, i0, size } = J;
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    let { nc, nb, nh } = J;
    const end = Math.min(rows, J.di + 11);
    for (let di = J.di; di <= end; di++) {
      const i = i0 + di;
      const la = i * step;
      if (Math.abs(la) > 82) continue;
      const stepLon = step / Math.cos(la * D2R);
      const j0 = Math.round(lon / stepLon);
      for (let dj = -rows; dj <= rows; dj++) {
        if (di * di + dj * dj > rows * rows) continue;
        const j = j0 + dj;
        let h = Math.imul(i, 73856093) ^ Math.imul(j, 19349663);
        const r = () => {
          h = Math.imul(h ^ (h >>> 15), 2246822519) + 374761393;
          return (h >>> 0) / 4294967296;
        };
        const pla = la + (r() - 0.5) * step;
        const plo = j * stepLon + (r() - 0.5) * stepLon;
        const s = this.src.sample(pla, plo);
        if (!s.land) continue;
        const edge = 1 - (di * di + dj * dj) / (rows * rows);
        const fade = Math.min(1, edge * 3);
        // hameaux
        if (s.lights > 0.2 && r() < (s.lights - 0.15) * 0.7 && nh < 3490) {
          for (let k = 0; k < 2; k++) {
            surfaceMatrix(m, pla + (r() - 0.5) * step * 0.8, plo + (r() - 0.5) * stepLon * 0.8, Math.max(0, s.height), exag, r() * 360, size * 0.5 * fade * KM);
            this.walls.setMatrixAt(nh, m);
            this.roofs.setMatrixAt(nh, m);
            this.roofs.setColorAt(nh, col.setHSL(0.02 + r() * 0.05, 0.55, 0.16 + r() * 0.12));
            nh++;
          }
          continue;
        }
        const snowy = s.ice > 0.4 || s.height > 4200 - Math.abs(pla) * 32;
        if (snowy || r() > (s.forest - 0.18) * 1.5 * fade * (1 - Math.min(0.92, s.lights * 2.6))) continue;
        const k = size * (0.65 + r() * 0.55) * fade * KM;
        surfaceMatrix(m, pla, plo, Math.max(0, s.height), exag, r() * 360, k);
        if (r() < s.conifer) {
          if (nc >= 10000) continue;
          this.conif.setMatrixAt(nc, m);
          this.conif.setColorAt(nc++, col.setRGB(0.007 + r() * 0.012, 0.024 + r() * 0.022, 0.017));
        } else {
          if (nb >= 10000) continue;
          this.broad.setMatrixAt(nb, m);
          this.broad.setColorAt(nb++, col.setRGB(0.010 + r() * 0.035, 0.040 + r() * 0.042, 0.008 + r() * 0.008));
        }
      }
    }
    if (end < rows) {
      Object.assign(J, { di: end + 1, nc, nb, nh });
      return;
    }
    this.job = null;
    for (const [im, n] of [[this.conif, nc], [this.broad, nb], [this.walls, nh], [this.roofs, nh]] as const) {
      im.count = n;
      for (const a of [im.instanceMatrix, im.instanceColor]) {
        if (!a) continue;
        a.clearUpdateRanges();
        a.addUpdateRange(0, Math.max(1, n) * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}

function whale(u: Record<string, THREE.IUniform>) {
  const g = new THREE.Group();
  const skin = litMaterial(u, 0x2a3b4a);
  const body = new THREE.Group();
  body.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).scale(1.6, 1.25, 4.6), skin));
  body.add(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8).scale(1.3, 0.5, 3.4).translate(0, -0.75, 1), litMaterial(u, 0xb9c6c9)));
  const fluke = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(2.6, 0.22, 0.9).translate(0, 0.2, -4.9), skin);
  body.add(fluke);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6).scale(2, 0.18, 0.55), litMaterial(u, 0xc4d0d4));
    fin.position.set(s * 2.2, -0.5, 1);
    fin.rotation.z = -s * 0.45;
    body.add(fin);
  }
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(3.2, 6.5, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xbfe3ea, transparent: true, opacity: 0.25, depthWrite: false }),
  );
  const spout = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.5, 10, 1, true).rotateX(Math.PI).translate(0, 2.2, 0),
    new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  spout.position.z = 2.5;
  g.add(body, foam, spout);
  return { g, body, spout, foam };
}

function lighthouse(u: Record<string, THREE.IUniform>) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(1.4).scale(1, 0.45, 1), litMaterial(u, 0x55504a)));
  g.add(new THREE.Mesh(cyl(0.42, 0.65, 2.2, 0.4), litMaterial(u, 0xe9e4d8)));
  g.add(new THREE.Mesh(cyl(0.5, 0.53, 0.7, 1.3), litMaterial(u, 0xb33a2a)));
  g.add(new THREE.Mesh(cyl(0.36, 0.36, 0.55, 2.6), litMaterial(u, 0x333333, 3.5, 0xffe2a0)));
  g.add(new THREE.Mesh(cone(0.5, 0.5, 3.15, 10), litMaterial(u, 0x8d2b1f)));
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uNight: { value: 0 } },
    vertexShader: `varying float vD; void main(){ vD=abs(position.x)/22.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uNight; varying float vD; void main(){ gl_FragColor=vec4(vec3(1.0,0.86,0.55)*pow(max(1.0-vD,0.0),1.8)*0.42*uNight,1.0); }`,
  });
  const beam = new THREE.Group();
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 22, 12, 1, true).rotateZ((s * Math.PI) / 2).translate(s * 11, 0, 0), beamMat);
    beam.add(c);
  }
  beam.position.y = 2.9;
  g.add(beam);
  return { g, beam, beamMat };
}

function puffMaterial(color: number, opacity: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.6, "rgba(255,255,255,.55)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, opacity, transparent: true, depthWrite: false });
}

export async function buildActors(layer: MobileLayer, src: TerrainSource, u: Record<string, THREE.IUniform>, pause: () => Promise<void>) {
  const ground = (lat: number, lon: number) => Math.max(0, src.sample(lat, lon).height);

  // 1. Baleines à bosse entre Maui et Lanai, et au large des Açores
  for (const [i, [lat, lon, hd]] of [[20.55, -156.75, 30], [20.3, -157.05, 200], [20.85, -157.35, 110], [38.3, -28.9, 70]].entries()) {
    const w = whale(u);
    layer.add({ object: w.g, lat, lon, alt: 0, maxDist: 0.16, update: (c) => {
      const t = (c.time / 11 + i * 0.27) % 1;
      const rise = Math.sin(Math.min(1, t / 0.6) * Math.PI);
      w.body.position.y = -2.4 + rise * 2.9;
      w.body.rotation.x = (0.35 - t) * 0.9 * (t < 0.6 ? 1 : 0);
      w.spout.visible = t > 0.22 && t < 0.36;
      w.spout.scale.setScalar(0.4 + (t - 0.22) * 6);
      w.foam.scale.setScalar(0.5 + t);
      (w.foam.material as THREE.MeshBasicMaterial).opacity = 0.28 * (1 - t);
    } }, hd, 1.5 * KM);
    await pause();
  }

  // 2. Phares dont le faisceau tourne la nuit
  for (const [i, [lat, lon]] of [[45.59, -1.17], [48.46, -5.13], [43.56, 7.13], [36.11, -5.345], [35.79, -5.93], [35.71, 140.87], [21.25, -157.69], [41.23, 29.11], [22.19, 114.26], [58.0, 7.05], [-33.1, -71.75]].entries()) {
    const l = lighthouse(u);
    layer.add({ object: l.g, lat, lon, alt: ground(lat, lon), maxDist: 0.16, update: (c) => {
      const mu = c.sun.dot(new THREE.Vector3(...dirFromLatLon(lat, lon)));
      l.beamMat.uniforms.uNight.value = THREE.MathUtils.smoothstep(-mu, -0.03, 0.08);
      l.beam.rotation.y = c.time * 0.9 + i * 2;
    } }, 0, 1.6 * KM);
    await pause();
  }

  // 3. Volcans : lave et panache (Kīlauea, Etna, Piton de la Fournaise, Sakurajima)
  for (const [lat, lon] of [[19.41, -155.28], [37.75, 14.99], [-21.24, 55.71], [31.58, 130.66]]) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.4, 1.6, 14, 1, true).translate(0, 0.4, 0), litMaterial(u, 0x1c1512)));
    const lava = new THREE.Mesh(new THREE.CircleGeometry(1.15, 18).rotateX(-Math.PI / 2).translate(0, 1.15, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.1, 0.1) }));
    g.add(lava);
    const flows = new THREE.Mesh(
      mergeGeometries([0.4, 2.1, 4.4].map((a) => new THREE.PlaneGeometry(0.28, 4).rotateX(-Math.PI / 2 + 0.32).translate(0, 0.4, 2.4).rotateY(a)))!,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.45, 0.05), side: THREE.DoubleSide }),
    );
    g.add(flows);
    const puffs = Array.from({ length: 9 }, () => new THREE.Sprite(puffMaterial(0x8b8480, 0.5)));
    puffs.forEach((p) => g.add(p));
    layer.add({ object: g, lat, lon, alt: ground(lat, lon), maxDist: 0.22, update: (c) => {
      const day = THREE.MathUtils.clamp(c.sun.dot(new THREE.Vector3(...dirFromLatLon(lat, lon))) * 2 + 0.25, 0.07, 1);
      puffs.forEach((p, i) => {
        const t = (c.time / 14 + i / 9) % 1;
        p.position.set(t * t * 9, 1.3 + t * 8, Math.sin(i * 7) * t * 2);
        p.scale.setScalar(1 + t * 5);
        p.material.opacity = 0.5 * Math.sin(Math.PI * t) ;
        p.material.color.setRGB(0.55 * day, 0.5 * day, 0.48 * day);
      });
      (lava.material as THREE.MeshBasicMaterial).color.setRGB(4 + Math.sin(c.time * 3), 0.9 + 0.3 * Math.sin(c.time * 5.3), 0.08);
    } }, 0, 1.5 * KM);
    await pause();
  }

  // 4. Montgolfières de Cappadoce : hautes à l'aube, posées bas l'après-midi
  const colors = [0xb8322a, 0xe0a52a, 0x2f6f8f, 0x8c3d7a, 0xd8d0c0, 0x3f7f4a, 0xd05a22];
  for (let i = 0; i < 14; i++) {
    const lat = 38.64 + Math.sin(i * 2.4) * 0.16;
    const lon = 34.83 + Math.cos(i * 3.7) * 0.22;
    const g = new THREE.Group();
    const bal = new THREE.Group();
    bal.add(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14).translate(0, 2.3, 0), litMaterial(u, colors[i % 7], 0.9, 0xff6a1a)));
    bal.add(new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.14, 8, 24).rotateX(Math.PI / 2).translate(0, 2.3, 0), litMaterial(u, colors[(i + 3) % 7])));
    bal.add(new THREE.Mesh(cone(0.72, 0.9, 0, 16).rotateX(Math.PI).translate(0, 2.0, 0), litMaterial(u, colors[i % 7], 1.2, 0xff8a2a)));
    bal.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.45).translate(0, 0.5, 0), litMaterial(u, 0x6b4a2a)));
    g.add(bal);
    layer.add({ object: g, lat, lon, alt: ground(lat, lon), maxDist: 0.14, update: (c) => {
      const hour = ((c.simMs / 3600000 + lon / 15) % 24 + 24) % 24;
      const up = Math.exp(-(((hour - 7.5) / 4) ** 2));
      bal.position.y = 0.3 + up * 6 + Math.sin(c.time * 0.5 + i) * 0.25 + (i % 4) * 0.7;
      bal.position.x = Math.sin(c.time * 0.08 + i * 2) * 1.5;
    } }, 0, 1.25 * KM);
    await pause();
  }

  // 5. Aéroports : pistes peintes, balisage qui scintille
  const airports: [number, number, number[][]][] = [
    [43.665, 7.215, [[43, 3.0, 0], [43, 2.6, 0.45]]], // Nice Côte d'Azur
    [35.553, 139.78, [[150, 3.0, 0], [23, 2.5, 1.6], [160, 3.3, -1.7]]], // Tokyo Haneda
    [22.308, 113.915, [[73, 3.8, 0], [73, 3.8, 1.6]]], // Hong Kong
    [36.151, -5.35, [[90, 1.8, 0]]], // Gibraltar
    [41.262, 28.742, [[170, 3.75, 0], [170, 3.75, 2.1]]], // Istanbul
  ];
  for (const [lat, lon, runways] of airports) {
    const g = new THREE.Group();
    const lights: number[] = [];
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 0.8).translate(-1.3, 0.2, 0), litMaterial(u, 0xc9c6bc, 0.9, 0xffd08a)));
    g.add(new THREE.Mesh(cyl(0.12, 0.16, 1.1, 0).translate(-1.2, 0, 0.9), litMaterial(u, 0xd8d8d0, 1.2, 0x77ffcc)));
    for (const [hd, len, off] of runways) {
      const a = (-hd * Math.PI) / 180;
      const L = len * 1.5;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, L), litMaterial(u, 0x34363a));
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, L * 0.85), litMaterial(u, 0xdedbd0));
      for (const s of [strip, mark]) {
        s.rotation.y = a;
        s.position.set(off * 0.6, 0.1, 0);
        g.add(s);
      }
      for (let k = -8; k <= 8; k++)
        for (const side of [-0.24, 0.24]) {
          const p = new THREE.Vector3(side, 0.18, (k / 16) * L).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
          lights.push(p.x + off * 0.6, p.y, p.z);
        }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lights, 3));
    const pm = new THREE.PointsMaterial({ color: new THREE.Color(3, 2.2, 1), size: 2.2, sizeAttenuation: false, transparent: true });
    g.add(new THREE.Points(lg, pm));
    // heading 0 : axe Z local = Nord
    layer.add({ object: g, lat, lon, alt: ground(lat, lon) + 40, maxDist: 0.14, update: (c, _a: Actor) => {
      const mu = c.sun.dot(new THREE.Vector3(...dirFromLatLon(lat, lon)));
      pm.opacity = THREE.MathUtils.smoothstep(-mu, -0.06, 0.04) * (0.8 + 0.2 * Math.sin(c.time * 7));
    } }, 0, 2.1 * KM);
    await pause();
  }

  // 6. Signature cachée du maître diorama : minuscule plaque de laiton gravée & loupe d'atelier
  // nichée sur le versant nord du Mont Blanc (visible seulement quand on a le nez sur les Alpes)
  {
    const sig = new THREE.Group();
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 192;
    const gx = cv.getContext("2d")!;
    const gr = gx.createLinearGradient(0, 0, 512, 192);
    gr.addColorStop(0, "#7c5b24");
    gr.addColorStop(0.5, "#f0d48d");
    gr.addColorStop(1, "#7c5b24");
    gx.fillStyle = gr;
    gx.fillRect(0, 0, 512, 192);
    gx.strokeStyle = "#47320f";
    gx.lineWidth = 8;
    gx.strokeRect(10, 10, 492, 172);
    gx.fillStyle = "#2b1d07";
    gx.textAlign = "center";
    gx.font = "italic 600 44px Georgia, serif";
    gx.fillText("M.D. · 1996–2026", 256, 86);
    gx.font = "28px Georgia, serif";
    gx.fillText("« La cloche est restée ouverte »", 256, 144);
    const plaqueTex = new THREE.CanvasTexture(cv);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 1.4).rotateX(-Math.PI / 3.2).translate(0, 0.85, 0),
      new THREE.MeshBasicMaterial({ map: plaqueTex, side: THREE.DoubleSide }),
    );
    const stand = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.45, 1.6).translate(0, 0.22, 0), litMaterial(u, 0x3b2214));
    // Petite loupe de laiton posée à côté + lanterne chaude
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 10, 24).rotateX(Math.PI / 2).translate(2.6, 0.25, 0.2), litMaterial(u, 0xd8b162, 0.8, 0xffd27a));
    const handle = new THREE.Mesh(cyl(0.08, 0.10, 1.1, 0).rotateZ(Math.PI / 2).translate(3.6, 0.25, 0.2), litMaterial(u, 0x4c2c18));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8).translate(-2.2, 0.72, 0.2), litMaterial(u, 0xffe4a0, 4.5, 0xffbe55));
    sig.add(stand, plaque, rim, handle, lamp);
    const sLat = 45.925;
    const sLon = 6.872;
    // heading = 180° -> face +Z tournée vers le Sud (face au regard qui plonge sur les Alpes)
    layer.add({ object: sig, lat: sLat, lon: sLon, alt: ground(sLat, sLon) + 650, maxDist: 0.11 }, 180, 3.8 * KM);
  }
}
