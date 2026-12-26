/**
 * RENDU CONTINU DU TRAFIC : de la poussière de lumière à la maquette peinte.
 *
 * Règle de taille constante (annoncée dans l'interface) :
 *   En plongée, les modèles miniatures mesurent entre 1,8 et 7 km de maquette (~80× à 220×
 *   la taille réelle) pour rester lisibles à l'œil nu comme des pièces peintes de diorama.
 */
import * as THREE from "three";
import { EARTH_R, dirFromLatLon } from "../core/geo";
import type { TerrainSource } from "../data/sources";
import { LIVERY_PALETTE, buildAllModels, createModelMaterial } from "./Models";
import {
  FAMILY_LIST,
  createStateView,
  type HubDetails,
  type HubInfo,
  type TrafficFilter,
  type TrafficSource,
  type TrafficStateView,
  type TrafficTrack,
  type VehicleFamily,
} from "./types";

const KM = 1000 / EARTH_R;
const MAX_CAP = 7200;
const MAX_MODELS_PER_FAM = 480;
const MAX_FX = 700;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Calcule une matrice d'orientation sans allocation à partir des vecteurs 3D (dir, fwd). */
function setBasisMatrix(
  out: THREE.Matrix4,
  px: number,
  py: number,
  pz: number,
  fx: number,
  fy: number,
  fz: number,
  radius: number,
  scaleX: number,
  scaleY: number,
  scaleZ: number,
) {
  // right (+X local = bâbord) = up × fwd
  let rx = py * fz - pz * fy;
  let ry = pz * fx - px * fz;
  let rz = px * fy - py * fx;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;
  const e = out.elements;
  e[0] = rx * scaleX; e[1] = ry * scaleX; e[2] = rz * scaleX; e[3] = 0;
  e[4] = px * scaleY; e[5] = py * scaleY; e[6] = pz * scaleY; e[7] = 0;
  e[8] = fx * scaleZ; e[9] = fy * scaleZ; e[10] = fz * scaleZ; e[11] = 0;
  e[12] = px * radius; e[13] = py * radius; e[14] = pz * radius; e[15] = 1;
}

/** Envoie seulement les n premières instances. */
function sendInstances(m: THREE.InstancedMesh, n: number) {
  m.count = n;
  m.visible = n > 0;
  if (!n) return;
  for (const a of [m.instanceMatrix, m.instanceColor]) {
    if (!a) continue;
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
}

/** Relais lu par le nuanceur : position, altitude et cap glissent entre deux dates (voir TrafficStateView.gpu). */
const RELAY_GLSL = /* glsl */ `
  in vec4 aA; in vec4 aB; in vec4 aFA; in vec4 aFB;
  in vec4 aLook;            // teinte, taille (négative = navire, 0 = masqué)
  uniform float uT, uExR, uCap, uHor, uSpan;
  uniform vec3 uCamDir;
  vec3 relay(out float r, out vec3 fwd, out bool shown){
    float k = clamp((uT - aFA.w) / max(aFB.w - aFA.w, 1e-3), 0.0, 1.3);
    vec3 d = normalize(mix(aA.xyz, aB.xyz, k));
    float alt = mix(aA.w, aB.w, k);
    fwd = mix(aFA.xyz, aFB.xyz, k);
    r = aLook.w < 0.0 ? 1.00042 : 1.00075 + (uCap > 0.5 ? min(0.014, alt * uExR * 0.45) : alt * uExR);
    shown = aLook.w != 0.0 && (dot(d, uCamDir) >= uHor || abs(aLook.w) == 18.0);
    return d;
  }
`;

/** Un tampon du trafic envoyé par tranches ; il se remet entièrement à jour quand son dessin redevient visible. */
class Relay {
  geo: THREE.BufferGeometry;
  private bufs: THREE.InterleavedBuffer[];
  private stale = true;
  constructor(geo: THREE.BufferGeometry, gpu: Float32Array, look: Float32Array, instanced: boolean) {
    this.geo = geo;
    const Buf = instanced ? THREE.InstancedInterleavedBuffer : THREE.InterleavedBuffer;
    const g = new Buf(gpu, 16);
    const l = new Buf(look, 6);
    g.setUsage(THREE.DynamicDrawUsage);
    this.bufs = [g, l];
    ["aA", "aB", "aFA", "aFB"].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(g, 4, i * 4)));
    geo.setAttribute("aLook", new THREE.InterleavedBufferAttribute(l, 4, 0));
    geo.setAttribute("aMark", new THREE.InterleavedBufferAttribute(l, 2, 4));
  }
  send(visible: boolean, n: number, changed: number[], all: boolean) {
    if (!visible) {
      this.stale = true;
      return;
    }
    for (const b of this.bufs) {
      b.clearUpdateRanges();
      if (this.stale || all) b.addUpdateRange(0, Math.max(1, n) * b.stride);
      else {
        if (!changed.length) continue;
        for (let i = 0; i < changed.length; i += 2) b.addUpdateRange(changed[i] * b.stride, (changed[i + 1] - changed[i]) * b.stride);
      }
      b.needsUpdate = true;
    }
    this.stale = false;
  }
}

/** Texture procédurale douce pour les sillages en V sur l'eau. */
function makeWakeTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 128, 256);
  // Deux branches en V partant de (64, 16) vers le bas (y=256)
  for (const s of [-1, 1]) {
    const gr = g.createLinearGradient(64, 10, 64, 252);
    gr.addColorStop(0, "rgba(220,248,255,0.65)");
    gr.addColorStop(0.35, "rgba(195,238,250,0.32)");
    gr.addColorStop(1, "rgba(180,230,245,0)");
    g.strokeStyle = gr;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(64, 14);
    g.lineTo(64 + s * 52, 248);
    g.stroke();
  }
  // Remous central
  const gc = g.createLinearGradient(64, 14, 64, 220);
  gc.addColorStop(0, "rgba(235,252,255,0.45)");
  gc.addColorStop(1, "rgba(200,240,255,0)");
  g.fillStyle = gc;
  g.beginPath();
  g.moveTo(64, 14);
  g.lineTo(80, 210);
  g.lineTo(48, 210);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** Texture dégradée pour traînées de condensation (deux filets réacteurs parallèles). */
function makeContrailTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  for (const cx of [22, 42]) {
    const gr = g.createLinearGradient(cx, 0, cx, 256);
    gr.addColorStop(0, "rgba(255,252,245,0.72)");
    gr.addColorStop(0.3, "rgba(245,248,255,0.35)");
    gr.addColorStop(1, "rgba(240,245,255,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx - 2, 0);
    g.lineTo(cx + 2, 0);
    g.lineTo(cx + 12, 256);
    g.lineTo(cx - 12, 256);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

/** Texture douce pour les ombres portées d'avions. */
function makeShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.filter = "blur(5px)";
  g.fillStyle = "rgba(0,0,0,0.68)";
  // Silhouette cruciforme d'avion
  g.fillRect(58, 18, 12, 92);
  g.beginPath();
  g.moveTo(64, 42);
  g.lineTo(116, 68);
  g.lineTo(116, 78);
  g.lineTo(64, 62);
  g.lineTo(12, 78);
  g.lineTo(12, 68);
  g.closePath();
  g.fill();
  g.fillRect(42, 94, 44, 9);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export function defaultFilter(): TrafficFilter {
  const families = {} as Record<VehicleFamily, boolean>;
  for (const f of FAMILY_LIST) families[f] = true;
  return { enabled: true, air: true, sea: true, families, minAltM: 0, hubFilter: "" };
}

export class TrafficRenderer {
  group = new THREE.Group();
  state: TrafficStateView = createStateView(MAX_CAP);
  filter: TrafficFilter = defaultFilter();
  densityMode = false;
  pulseColoring = false;
  activeCount = { air: 0, sea: 0 };

  private source: TrafficSource;
  private terrain: TerrainSource;
  // Aspect de chaque objet : teinte, taille signée, échelle du trait, sélection ; et son droit d'être vu (filtres)
  private look = new Float32Array(MAX_CAP * 6);
  private shown = new Uint8Array(MAX_CAP);
  private ground = new Float32Array(MAX_CAP);
  private lookKey = "";
  private countWait = 0;
  private relayU = { uT: { value: 0 }, uExR: { value: 0 }, uCap: { value: 0 }, uHor: { value: 0 }, uSpan: { value: 1 }, uCamDir: { value: new THREE.Vector3(0, 0, 1) } };
  private dust: Relay;
  private chev: Relay;
  private selSlot = -1;

  // 1. Poussières de lumière (globe / espace)
  private dustMat: THREE.ShaderMaterial;
  private dustPoints: THREE.Points;

  // 2. Traits orientés (échelle régionale)
  private chevMesh: THREE.Mesh;
  private chevMat: THREE.ShaderMaterial;

  // 3. Modèles 3D miniatures (12 familles)
  private modelMat: THREE.ShaderMaterial;
  private meshes: THREE.InstancedMesh[] = [];
  private modelCounts = new Uint16Array(FAMILY_LIST.length);

  // 4. Effets de proximité : traînées, ombres, sillages, fumée
  private contrailMesh: THREE.InstancedMesh;
  private contrailMat: THREE.MeshBasicMaterial;
  private shadowMesh: THREE.InstancedMesh;
  private shadowMat: THREE.MeshBasicMaterial;
  private wakeMesh: THREE.InstancedMesh;
  private wakeMat: THREE.MeshBasicMaterial;
  private smokeMesh: THREE.InstancedMesh;
  private smokeMat: THREE.MeshBasicMaterial;

  // 5. Vue « Mémoire de lumière » (densités cumulatives)
  private densCanvas: HTMLCanvasElement;
  private densCtx: CanvasRenderingContext2D;
  private densTex: THREE.CanvasTexture;
  private densSphere: THREE.Mesh;
  private densTick = 0;

  // 6. Routes de l'objet sélectionné et bouquet de hub
  private routeGroup = new THREE.Group();
  private pastLine: THREE.Line;
  private futureLine: THREE.Line;
  private selectRing: THREE.Mesh;
  private hubRaysGroup = new THREE.Group();
  private hubMarkers: THREE.InstancedMesh;

  private selRadius = 1.001;
  private hubDirs = new Map<HubInfo, [number, number, number]>();
  private hubCam = new THREE.Vector4();
  private sphere = new THREE.Sphere(new THREE.Vector3(), 0.015);
  private cur = { x: 0, y: 0, z: 0, alt: 0, fx: 0, fy: 0, fz: 0 };

  private tmpM = new THREE.Matrix4();
  private tmpC = new THREE.Color();
  private tmpV = new THREE.Vector3();

  constructor(source: TrafficSource, terrain: TerrainSource, uniforms: Record<string, THREE.IUniform>) {
    this.source = source;
    this.terrain = terrain;

    // --- 1. Poussières de lumière ---
    this.dust = new Relay(new THREE.BufferGeometry(), this.state.gpu, this.look, false);
    this.dustMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 1 },
        uScalePx: { value: 1 },
        uNightMode: uniforms.uNightMode,
        uSun: uniforms.uSun,
        uFar: { value: 0 },
        ...this.relayU,
      },
      vertexShader: /* glsl */ `
        ${RELAY_GLSL}
        uniform float uScalePx;
        uniform vec3 uSun;
        uniform float uNightMode;
        uniform float uFar;
        out vec3 vCol;
        out float vNight;
        void main(){
          float r; vec3 fwd; bool shown;
          vec3 dir = relay(r, fwd, shown);
          if(!shown){ vCol = vec3(0.0); vNight = 0.0; gl_PointSize = 1.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec3 aColor = aLook.rgb;
          float aSize = abs(aLook.w);
          // Côté nuit, le trafic pâlit et s'affine : l'ambre reste aux villes
          vNight = max(smoothstep(0.06, -0.10, dot(dir, uSun)), uNightMode);
          float lum = dot(aColor, vec3(0.35, 0.5, 0.15));
          vec3 cool = mix(vec3(lum), vec3(0.74, 0.84, 1.0), 0.72);
          bool sea = aColor.b > aColor.r;
          vCol = mix(aColor, sea ? aColor * vec3(0.55, 0.80, 0.86) : (aSize > 15.0 ? aColor : cool), vNight);
          vec4 mv = modelViewMatrix * vec4(dir * r, 1.0);
          gl_Position = projectionMatrix * mv;
          float k = aSize > 15.0 ? 1.0 : mix(mix(1.0, 0.80, uFar), mix(0.72, 0.50, uFar), vNight);
          gl_PointSize = clamp(aSize * k * uScalePx / max(0.35, -mv.z), 1.7, 11.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uOpacity;
        uniform float uNightMode;
        in vec3 vCol;
        in float vNight;
        out vec4 o;
        void main(){
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(p, p);
          if (r2 > 1.0) discard;
          float core = exp(-r2 * 5.2);
          float halo = exp(-r2 * 1.9) * 0.42;
          halo *= 1.0 - 0.75 * vNight;
          float boost = mix(1.0, 1.45, uNightMode) * mix(1.0, 0.62, vNight);
          o = vec4(vCol * (core + halo) * boost, (core + halo) * uOpacity);
        }
      `,
    });
    this.dustPoints = new THREE.Points(this.dust.geo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.renderOrder = 3;
    this.group.add(this.dustPoints);

    // --- 2. Traits orientés / flèches effilées (fines et lisibles) ---
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.85);
    sh.lineTo(0.20, -0.45);
    sh.lineTo(0, -0.18);
    sh.lineTo(-0.20, -0.45);
    sh.closePath();
    const chevGeo = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
    // Orientés et teintés dans le nuanceur (mêmes règles qu'avant : ambre ou turquoise, plus fins et pâles la nuit)
    this.chevMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { uOpacity: { value: 0 }, uSun: uniforms.uSun, uNightMode: uniforms.uNightMode, ...this.relayU },
      vertexShader: /* glsl */ `
        ${RELAY_GLSL}
        in vec2 aMark;          // échelle propre, sélection
        uniform vec3 uSun;
        uniform float uNightMode;
        out vec3 vCol;
        void main(){
          float r; vec3 fwd; bool shown;
          vec3 up = relay(r, fwd, shown);
          if(!shown){ vCol = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float nk = uNightMode > 0.5 ? 1.0 : 1.0 - smoothstep(-0.10, 0.06, dot(up, uSun));
          vec3 rt = normalize(cross(up, fwd));
          fwd = cross(rt, up);
          float s = uSpan * aMark.x * (1.0 - 0.28 * nk);
          vCol = aMark.y > 0.5 ? vec3(1.0)
            : aLook.w < 0.0 ? vec3(0.10 - 0.05 * nk, 0.76 - 0.42 * nk, 0.70 - 0.32 * nk)
            : vec3(1.0 - 0.52 * nk, 0.60 - 0.02 * nk, 0.125 + 0.62 * nk);
          vec3 p = up * (r + position.y * s) + rt * (position.x * s) + fwd * (position.z * s * 1.35);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `precision highp float; uniform float uOpacity; in vec3 vCol; out vec4 o; void main(){ o = vec4(vCol, uOpacity); }`,
    });
    const chevInst = new THREE.InstancedBufferGeometry();
    chevInst.setIndex(chevGeo.index);
    chevInst.setAttribute("position", chevGeo.attributes.position);
    chevInst.instanceCount = 0;
    this.chev = new Relay(chevInst, this.state.gpu, this.look, true);
    this.chevMesh = new THREE.Mesh(chevInst, this.chevMat);
    this.chevMesh.frustumCulled = false;
    this.chevMesh.renderOrder = 4;
    this.group.add(this.chevMesh);

    // --- 3. Modèles 3D miniatures ---
    this.modelMat = createModelMaterial(uniforms);
    const geoms = buildAllModels();
    for (const fam of FAMILY_LIST) {
      const im = new THREE.InstancedMesh(geoms[fam], this.modelMat, MAX_MODELS_PER_FAM);
      im.count = 0;
      im.setColorAt(0, this.tmpC);
      im.frustumCulled = false;
      im.renderOrder = 5;
      this.meshes.push(im);
      this.group.add(im);
    }

    // --- 4. Effets de proximité ---
    // Traînées de condensation (derrière l'avion en -Z)
    const cGeo = new THREE.PlaneGeometry(0.45, 7.5).rotateX(-Math.PI / 2).translate(0, 0, -4.1);
    this.contrailMat = new THREE.MeshBasicMaterial({
      map: makeContrailTexture(),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.contrailMesh = new THREE.InstancedMesh(cGeo, this.contrailMat, MAX_FX);
    this.contrailMesh.count = 0;
    this.contrailMesh.frustumCulled = false;
    this.contrailMesh.renderOrder = 4;
    this.group.add(this.contrailMesh);

    // Ombres portées des avions
    const sGeo = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: makeShadowTexture(),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shadowMesh = new THREE.InstancedMesh(sGeo, this.shadowMat, MAX_FX);
    this.shadowMesh.count = 0;
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.renderOrder = 3;
    this.group.add(this.shadowMesh);

    // Sillages en V des navires
    const wGeo = new THREE.PlaneGeometry(0.95, 3.6).rotateX(-Math.PI / 2).translate(0, 0, -2.1);
    this.wakeMat = new THREE.MeshBasicMaterial({
      map: makeWakeTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.wakeMesh = new THREE.InstancedMesh(wGeo, this.wakeMat, MAX_FX);
    this.wakeMesh.count = 0;
    this.wakeMesh.frustumCulled = false;
    this.wakeMesh.renderOrder = 3;
    this.group.add(this.wakeMesh);

    // Fumée discrète des cargos
    const smGeo = new THREE.PlaneGeometry(0.32, 1.4).rotateX(-Math.PI / 2).translate(0, 0.38, -1.1);
    this.smokeMat = new THREE.MeshBasicMaterial({
      map: makeContrailTexture(),
      color: 0xaab0b8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.smokeMesh = new THREE.InstancedMesh(smGeo, this.smokeMat, MAX_FX);
    this.smokeMesh.count = 0;
    this.smokeMesh.frustumCulled = false;
    this.smokeMesh.renderOrder = 4;
    this.group.add(this.smokeMesh);

    // --- 5. Vue « Mémoire de lumière » (densités cumulatives) ---
    this.densCanvas = document.createElement("canvas");
    this.densCanvas.width = 1024;
    this.densCanvas.height = 512;
    this.densCtx = this.densCanvas.getContext("2d")!;
    this.densTex = new THREE.CanvasTexture(this.densCanvas);
    this.densTex.wrapS = THREE.RepeatWrapping;
    // Aligner la UV équirectangulaire avec notre repère (+Z = lon 0, +X = lon +90E)
    const spGeo = new THREE.SphereGeometry(1.003, 72, 48);
    // Remapper UV pour correspondre exactement à dirFromLatLon
    const posAttr = spGeo.attributes.position;
    const uvAttr = spGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
      const l = Math.hypot(x, y, z) || 1;
      const lat = Math.asin(Math.max(-1, Math.min(1, y / l))) * (180 / Math.PI);
      const lon = Math.atan2(x, z) * (180 / Math.PI);
      uvAttr.setXY(i, (lon + 180) / 360, (lat + 90) / 180);
    }
    this.densSphere = new THREE.Mesh(
      spGeo,
      new THREE.MeshBasicMaterial({
        map: this.densTex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.densSphere.visible = false;
    this.densSphere.renderOrder = 2;
    this.group.add(this.densSphere);

    // --- 6. Tracé de la route sélectionnée & marqueurs de hubs ---
    this.pastLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95 }),
    );
    this.futureLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({ color: 0xffe9b5, dashSize: 0.012, gapSize: 0.008, transparent: true, opacity: 0.58 }),
    );
    this.selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.84, 0.98, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffe094, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }),
    );
    this.selectRing.visible = false;
    this.routeGroup.add(this.pastLine, this.futureLine, this.selectRing, this.hubRaysGroup);
    this.routeGroup.renderOrder = 6;
    this.group.add(this.routeGroup);

    // Marqueurs très discrets des grands aéroports/ports (bague fine posée à plat sur la surface)
    const hubGeo = new THREE.RingGeometry(0.68, 0.94, 24).rotateX(-Math.PI / 2);
    this.hubMarkers = new THREE.InstancedMesh(
      hubGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false }),
      400,
    );
    this.hubMarkers.count = 0;
    this.hubMarkers.setColorAt(0, this.tmpC);
    this.hubMarkers.frustumCulled = false;
    this.hubMarkers.renderOrder = 3;
    this.group.add(this.hubMarkers);
  }

  setSource(source: TrafficSource) {
    this.source = source;
    this.state.alpha.fill(0);
    this.state.dying.fill(0);
    this.selSlot = -1;
    this.hubDirs.clear();
    this.hubCam.set(0, 0, 0, 0);
    this.lookKey = "";
    this.clearDensity();
    this.clearTrack();
  }

  getSource() {
    return this.source;
  }

  clearDensity() {
    this.densCtx.clearRect(0, 0, this.densCanvas.width, this.densCanvas.height);
    this.densTex.needsUpdate = true;
  }

  clearTrack() {
    this.pastLine.visible = false;
    this.futureLine.visible = false;
    this.selectRing.visible = false;
    this.clearHubRays();
  }

  clearHubRays() {
    while (this.hubRaysGroup.children.length) {
      const ch = this.hubRaysGroup.children.pop() as THREE.Line;
      ch.geometry.dispose();
    }
  }

  /** Affiche la route passée (pleine) et prévue (pointillée) d'un objet sélectionné. */
  showTrack(track: TrafficTrack | null, isSea: boolean, exag: number) {
    if (!track) {
      this.pastLine.visible = false;
      this.futureLine.visible = false;
      return;
    }
    const toPts = (arr: [number, number, number][]) => {
      const out: THREE.Vector3[] = [];
      for (const [lat, lon, alt] of arr) {
        const d = dirFromLatLon(lat, lon);
        const r = isSea ? 1.0012 : 1 + (Math.max(alt, 600) * exag) / EARTH_R + 0.0014;
        out.push(new THREE.Vector3(d[0] * r, d[1] * r, d[2] * r));
      }
      return out;
    };
    const pastPts = toPts(track.past);
    const futPts = toPts(track.future);
    (this.pastLine.material as THREE.LineBasicMaterial).color.setHex(isSea ? 0x5ce0d8 : 0xffcc66);
    (this.futureLine.material as THREE.LineDashedMaterial).color.setHex(isSea ? 0x99f2ec : 0xffe4a8);
    this.pastLine.geometry.dispose();
    this.pastLine.geometry = new THREE.BufferGeometry().setFromPoints(pastPts);
    this.pastLine.visible = pastPts.length >= 2;
    this.futureLine.geometry.dispose();
    this.futureLine.geometry = new THREE.BufferGeometry().setFromPoints(futPts);
    this.futureLine.computeLineDistances();
    this.futureLine.visible = futPts.length >= 2;
  }

  /** Affiche le bouquet de routes d'un aéroport ou port sélectionné. */
  showHubRays(details: HubDetails | null, exag: number) {
    this.clearHubRays();
    if (!details) return;
    const isSea = details.hub.kind === "sea";
    const mat = new THREE.LineBasicMaterial({
      color: isSea ? 0x4fd9d0 : 0xffc966,
      transparent: true,
      opacity: 0.48,
    });
    for (const ray of details.rays) {
      const pts: THREE.Vector3[] = [];
      const n = ray.length;
      for (let i = 0; i < n; i++) {
        const [lat, lon] = ray[i];
        const d = dirFromLatLon(lat, lon);
        const arch = isSea ? 0.0012 : (Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 11000 * exag) / EARTH_R + 0.0012;
        const r = 1 + arch;
        pts.push(new THREE.Vector3(d[0] * r, d[1] * r, d[2] * r));
      }
      if (pts.length >= 2) this.hubRaysGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
  }

  private passesFilter(i: number) {
    const f = this.filter;
    const isSea = this.state.kind[i] === 1;
    if (isSea && !f.sea) return false;
    if (!isSea && !f.air) return false;
    const fam = FAMILY_LIST[this.state.family[i]];
    if (!f.families[fam]) return false;
    if (!isSea && this.state.alt[i] < f.minAltM) return false;
    if (f.hubFilter && this.source.matchesHub && !this.source.matchesHub(i, f.hubFilter)) return false;
    return true;
  }

  /** Teinte et taille de la poussière, échelle du trait, droit d'être vu : recalculés seulement quand l'objet change. */
  private paint(i: number, selectedId: string | null) {
    const st = this.state;
    const L = this.look;
    const o = i * 6;
    const seen = st.alpha[i] > 0.02 && this.passesFilter(i);
    this.shown[i] = seen ? 1 : 0;
    if (!seen) {
      L[o + 3] = 0;
      return;
    }
    const isSea = st.kind[i] === 1;
    const flags = st.flags[i];
    const isStory = (flags & 1) !== 0;
    const isEst = (flags & 4) !== 0;
    const sel = st.ids[i] === selectedId;
    let r = 1;
    let g = isEst ? 0.62 : 0.78;
    let b = isEst ? 0.72 : 0.34;
    let size = isStory ? 12 : st.family[i] === 0 ? 10.5 : 8.5; // ambre / or lumineux pour les avions
    if (sel) {
      g = 0.96;
      b = 0.72;
      size = 18;
    } else if (isSea) {
      // Cyan / turquoise doux pour les navires
      r = isEst ? 0.45 : 0.28;
      g = isEst ? 0.72 : 0.86;
      b = 0.88;
      size = isStory ? 11 : 7.5;
    } else if (flags & 32) {
      // Ambre-corail pour un vol dérouté / contournant un cyclone
      g = 0.48;
      b = 0.24;
      size = 12.5;
    } else if (this.pulseColoring && flags & 192) {
      // En vue « Pouls de la Planète » : émeraude en vent arrière, cuivre face au vent
      const tail = (flags & 64) !== 0;
      r = tail ? 0.42 : 1;
      g = tail ? 0.96 : 0.56;
      b = tail ? 0.65 : 0.32;
      size = 10.5;
    }
    L[o] = r;
    L[o + 1] = g;
    L[o + 2] = b;
    L[o + 3] = isSea ? -size : size;
    L[o + 4] = isSea ? 0.72 : st.family[i] === 0 ? 1.15 : 0.92;
    L[o + 5] = sel ? 1 : 0;
  }

  /** Position, altitude et cap de l'objet i à l'instant du dernier dessin (même relais que le nuanceur). */
  private now(i: number) {
    const g = this.state.gpu;
    const o = i * 16;
    const c = this.cur;
    const k = Math.max(0, Math.min(1.3, (this.relayU.uT.value - g[o + 11]) / Math.max(1e-3, g[o + 15] - g[o + 11])));
    const x = g[o] + (g[o + 4] - g[o]) * k;
    const y = g[o + 1] + (g[o + 5] - g[o + 1]) * k;
    const z = g[o + 2] + (g[o + 6] - g[o + 2]) * k;
    const l = 1 / Math.sqrt(x * x + y * y + z * z || 1);
    c.x = x * l;
    c.y = y * l;
    c.z = z * l;
    c.alt = g[o + 3] + (g[o + 7] - g[o + 3]) * k;
    const fx = g[o + 8] + (g[o + 12] - g[o + 8]) * k;
    const fy = g[o + 9] + (g[o + 13] - g[o + 9]) * k;
    const fz = g[o + 10] + (g[o + 14] - g[o + 10]) * k;
    const fl = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz || 1);
    c.fx = fx * fl;
    c.fy = fy * fl;
    c.fz = fz * fl;
    return c;
  }

  private radius(i: number, alt: number) {
    if (this.state.kind[i] === 1) return 1.00042;
    const h = alt * this.relayU.uExR.value;
    return 1.00075 + (this.relayU.uCap.value > 0.5 ? Math.min(0.014, h * 0.45) : h);
  }

  /** Avance la simulation d'une tranche et prépare le dessin. `rate` : secondes simulées par seconde réelle. */
  update(
    simMs: number,
    rate: number,
    dt: number,
    camPos: THREE.Vector3,
    camDist: number,
    exag: number,
    sun: THREE.Vector3,
    frustum: THREE.Frustum,
    selectedId: string | null,
    viewportH: number,
  ) {
    this.group.visible = this.filter.enabled;
    if (!this.filter.enabled) return;

    const camLen = camPos.length();
    const cx = camPos.x / camLen;
    const cy = camPos.y / camLen;
    const cz = camPos.z / camLen;
    const horizonCos = Math.min(0.999, 0.96 / camLen) - 0.14;
    const exOverR = exag / EARTH_R;
    const st = this.state;

    // 1. Interroger la source (simulée par relais, ou flux réel en entier)
    if (this.source.step) this.source.step(simMs, rate, dt, st, [cx, cy, cz], horizonCos - 0.08, selectedId);
    else {
      st.changed.length = 0;
      this.source.update(simMs, st);
      st.epoch = simMs;
      const g = st.gpu;
      for (let i = 0; i < st.count; i++) {
        const o = i * 16;
        g[o] = g[o + 4] = st.dirX[i];
        g[o + 1] = g[o + 5] = st.dirY[i];
        g[o + 2] = g[o + 6] = st.dirZ[i];
        g[o + 3] = g[o + 7] = st.alt[i];
        g[o + 8] = g[o + 12] = st.fwdX[i];
        g[o + 9] = g[o + 13] = st.fwdY[i];
        g[o + 10] = g[o + 14] = st.fwdZ[i];
        g[o + 11] = g[o + 15] = 0;
      }
      st.changed.push(0, st.count);
    }
    const total = Math.min(st.count, MAX_CAP);
    const u = this.relayU;
    u.uT.value = (simMs - st.epoch) / 1000;
    u.uExR.value = exOverR;
    u.uCap.value = camDist > 1.4 ? 1 : 0;
    u.uHor.value = horizonCos;
    u.uCamDir.value.set(cx, cy, cz);

    const f = this.filter;
    let key = `${selectedId}|${f.air}|${f.sea}|${f.minAltM}|${f.hubFilter}|${this.pulseColoring}|${total}|`;
    for (const fam of FAMILY_LIST) key += f.families[fam] ? 1 : 0;
    const all = key !== this.lookKey;
    this.lookKey = key;
    if (all) for (let i = 0; i < total; i++) this.paint(i, selectedId);
    const ch = st.changed;
    for (let q = 0; q < ch.length; q += 2)
      for (let i = ch[q]; i < ch[q + 1]; i++) {
        if (!all) this.paint(i, selectedId);
        // Hauteur sûre au-dessus du relief exagéré (le relief n'avale JAMAIS un avion ni un navire)
        if (st.kind[i] === 0 && this.shown[i]) {
          const near = camDist < 0.8 && st.dirX[i] * cx + st.dirY[i] * cy + st.dirZ[i] * cz > 0.84;
          if (near || st.ids[i] === selectedId) {
            const h = Math.max(0, this.terrain.ground(st.lat[i], st.lon[i]));
            this.ground[i] = h;
            // En croisière ou montée, toujours au moins 550 m réels au-dessus du relief local
            const safe = Math.max(st.alt[i], h + (st.speed[i] > 80 ? 550 : 30));
            const o = i * 16;
            if (st.gpu[o + 11] === st.gpu[o + 15]) st.gpu[o + 3] = safe;
            st.gpu[o + 7] = safe;
          } else this.ground[i] = 0;
        }
      }

    // Compte des objets actifs, deux fois par seconde
    if (all || (this.countWait -= dt) < 0) {
      this.countWait = 0.5;
      let air = 0;
      let sea = 0;
      for (let i = 0; i < total; i++) if (this.shown[i]) st.kind[i] === 1 ? sea++ : air++;
      this.activeCount.air = air;
      this.activeCount.sea = sea;
    }

    // 2. Poids de transition continue entre les 3 niveaux de représentation (aucun saut !)
    const dustOpacity = smooth(0.32, 1.15, camDist);
    const chevOpacity = smooth(0.18, 0.42, camDist) * (1 - smooth(1.05, 2.05, camDist));
    const modelOpacity = 1 - smooth(0.24, 0.54, camDist);
    const fxOpacity = 1 - smooth(0.16, 0.42, camDist);

    this.dustMat.uniforms.uOpacity.value = dustOpacity * 0.92 * (1 - 0.7 * chevOpacity);
    this.dustMat.uniforms.uFar.value = smooth(1.8, 4.2, camDist);
    this.dustMat.uniforms.uScalePx.value = Math.max(1, viewportH / 320);
    this.dustPoints.visible = dustOpacity > 0.01 && total > 0;
    this.dust.geo.setDrawRange(0, total);
    this.dust.send(this.dustPoints.visible, total, ch, all);
    this.chevMat.uniforms.uOpacity.value = chevOpacity * 0.9;
    this.chevMesh.visible = chevOpacity > 0.01 && total > 0;
    (this.chev.geo as THREE.InstancedBufferGeometry).instanceCount = total;
    this.chev.send(this.chevMesh.visible, total, ch, all);
    this.modelMat.uniforms.uOpacity.value = modelOpacity;
    this.contrailMat.opacity = fxOpacity * 0.58;
    this.shadowMat.opacity = fxOpacity * 0.48;
    this.wakeMat.opacity = fxOpacity * 0.72;
    this.smokeMat.opacity = fxOpacity * 0.28;

    // Échelle miniature constante et lisible (en unités de scène, 1 = rayon terrestre)
    // En plongée, un avion ou un navire mesure ~3 à 9 km de maquette pour être reconnu d'un coup d'œil
    const distFactor = Math.max(0.32, Math.min(2.2, camDist / 0.095));
    const planeScale = (2.8 + 3.2 * distFactor) * KM;
    const shipScale = (2.4 + 2.6 * distFactor) * KM;
    u.uSpan.value = Math.max(0.002, camDist * 0.0085);

    // Objet sélectionné : anneau discret (masqué en vue cockpit très proche)
    if (!selectedId) this.selSlot = -1;
    else if (this.selSlot < 0 || st.ids[this.selSlot] !== selectedId || this.selSlot >= total) {
      this.selSlot = -1;
      for (let i = 0; i < total; i++) if (st.ids[i] === selectedId) this.selSlot = i;
    }
    const sel = this.selSlot;
    this.selectRing.visible = false;
    if (sel >= 0 && this.shown[sel]) {
      const c = this.now(sel);
      const r = (this.selRadius = this.radius(sel, c.alt));
      this.selectRing.visible = camDist > 0.058;
      const ringScale = Math.max((st.kind[sel] === 1 ? shipScale : planeScale) * 1.95, camDist * 0.016);
      setBasisMatrix(this.tmpM, c.x, c.y, c.z, c.fx, c.fy, c.fz, r + 0.00012, ringScale, ringScale, ringScale);
      this.selectRing.matrixAutoUpdate = false;
      this.selectRing.matrix.copy(this.tmpM);
      this.selectRing.matrixWorldNeedsUpdate = true;
    }

    // Modèles miniatures 3D + effets de diorama, pour les seuls objets dans le champ
    this.modelCounts.fill(0);
    let contrailN = 0;
    let shadowN = 0;
    let wakeN = 0;
    let smokeN = 0;
    if (modelOpacity > 0.01) {
      const sphere = this.sphere;
      const g = st.gpu;
      const rough = horizonCos - 0.02;
      for (let i = 0; i < total; i++) {
        if (!this.shown[i]) continue;
        const q = i * 16;
        if (i !== sel && g[q + 4] * cx + g[q + 5] * cy + g[q + 6] * cz < rough) continue;
        const { x: px, y: py, z: pz, alt, fx, fy, fz } = this.now(i);
        const isSelected = i === sel;
        if (!isSelected && px * cx + py * cy + pz * cz < horizonCos) continue;
        const isSea = st.kind[i] === 1;
        const r = this.radius(i, alt);
        sphere.center.set(px * r - camPos.x, py * r - camPos.y, pz * r - camPos.z);
        if (!isSelected && !frustum.intersectsSphere(sphere)) continue;

        const famIdx = st.family[i];
        const cnt = this.modelCounts[famIdx];
        if (cnt >= MAX_MODELS_PER_FAM) continue;
        const mesh = this.meshes[famIdx];
        const baseS = isSea ? shipScale : planeScale;
        const own = isSelected ? 1.9 : 1; // la pièce suivie est tenue un peu plus près de l'oeil
        setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r, baseS * own, baseS * own, baseS * own);
        mesh.setMatrixAt(cnt, this.tmpM);
        mesh.setColorAt(cnt, LIVERY_PALETTE[st.colorIdx[i] % LIVERY_PALETTE.length]);
        this.modelCounts[famIdx] = cnt + 1;

        // Effets de proximité
        if (fxOpacity <= 0.01) continue;
        if (!isSea) {
          // Traînée de condensation à haute altitude (> 7200 m)
          if (st.alt[i] > 7200 && contrailN < MAX_FX) {
            setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r - 0.00005, baseS, baseS, baseS * 1.35);
            this.contrailMesh.setMatrixAt(contrailN++, this.tmpM);
          }
          // Ombre portée sur le relief (ou sur les nuages si soleil au-dessus de l'horizon)
          const mu = px * sun.x + py * sun.y + pz * sun.z;
          if (mu > 0.05 && shadowN < MAX_FX) {
            const groundM = this.ground[i];
            const hAbove = Math.max(0.0003, (alt - groundM) * exOverR);
            const kRay = hAbove / Math.max(0.18, mu);
            // point d'ombre projeté le long de -uSun sur la surface du relief
            let sx = px * r - sun.x * kRay;
            let sy = py * r - sun.y * kRay;
            let sz = pz * r - sun.z * kRay;
            const sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
            sx /= sl; sy /= sl; sz /= sl;
            const shR = 1 + groundM * exOverR + 0.00032;
            setBasisMatrix(this.tmpM, sx, sy, sz, fx, fy, fz, shR, baseS * 1.05, baseS, baseS * 1.05);
            this.shadowMesh.setMatrixAt(shadowN++, this.tmpM);
          }
        } else {
          // Sillage en V sur l'eau dès que le navire fait route
          if (st.speed[i] > 1.8 && wakeN < MAX_FX) {
            const wLen = baseS * (0.7 + Math.min(1.4, st.speed[i] / 9));
            setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, 1.00028, baseS * 0.9, baseS, wLen);
            this.wakeMesh.setMatrixAt(wakeN++, this.tmpM);
          }
          // Fumée discrète des grands cargos / pétroliers / paquebots
          const fam = FAMILY_LIST[famIdx];
          if ((fam === "container" || fam === "tanker" || fam === "bulk" || fam === "cruise") && smokeN < MAX_FX) {
            setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r + baseS * 0.12, baseS, baseS, baseS);
            this.smokeMesh.setMatrixAt(smokeN++, this.tmpM);
          }
        }
      }
    }
    for (let k = 0; k < FAMILY_LIST.length; k++) sendInstances(this.meshes[k], this.modelCounts[k]);
    sendInstances(this.contrailMesh, contrailN);
    sendInstances(this.shadowMesh, shadowN);
    sendInstances(this.wakeMesh, wakeN);
    sendInstances(this.smokeMesh, smokeN);

    // Marqueurs très discrets des hubs (posés à plat sur la surface, masqués en vue cockpit)
    const hubs = this.source.getHubs();
    const showHubs = camDist < 1.6 && camDist > 0.058 && hubs.length > 0;
    this.hubMarkers.visible = showHubs;
    // Ils ne bougent pas : reposés seulement quand la vue a changé
    const hc = this.hubCam;
    if (showHubs && Math.abs(hc.x - cx) + Math.abs(hc.y - cy) + Math.abs(hc.z - cz) + Math.abs(hc.w / camDist - 1) > 0.004) {
      hc.set(cx, cy, cz, camDist);
      let hn = 0;
      const hScale = Math.max(0.0008, Math.min(0.0042, camDist * 0.0038));
      for (const h of hubs) {
        if (hn >= 400) break;
        if (camDist > 0.65 && h.rank < 65) continue;
        let d = this.hubDirs.get(h);
        if (!d) this.hubDirs.set(h, (d = dirFromLatLon(h.lat, h.lon)));
        if (d[0] * cx + d[1] * cy + d[2] * cz < horizonCos) continue;
        // Vecteur tangent orthogonal à d pour poser l'anneau parfaitement à plat
        let tx = d[2], ty = 0, tz = -d[0];
        const tl = Math.hypot(tx, tz);
        if (tl < 1e-4) { tx = 1; tz = 0; } else { tx /= tl; tz /= tl; }
        const hr = 1 + Math.max(0, h.elev) * exOverR + 0.00048;
        setBasisMatrix(this.tmpM, d[0], d[1], d[2], tx, ty, tz, hr, hScale, hScale, hScale);
        this.hubMarkers.setMatrixAt(hn, this.tmpM);
        this.tmpC.setHex(h.kind === "air" ? 0xffd27a : 0x5be0d6);
        this.hubMarkers.setColorAt(hn, this.tmpC);
        hn++;
      }
      this.hubMarkers.count = hn;
      this.hubMarkers.instanceMatrix.needsUpdate = true;
      if (this.hubMarkers.instanceColor) this.hubMarkers.instanceColor.needsUpdate = true;
    }

    // Mode « Mémoire de lumière » : accumulation progressive des routes sur la sphère
    this.densSphere.visible = this.densityMode;
    if (this.densityMode && (this.densTick += dt) > 0.12) {
      this.densTick = 0;
      const ctx = this.densCtx;
      const W = this.densCanvas.width;
      const H = this.densCanvas.height;
      // Très léger effacement pour que la broderie reste lisible sans saturer
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(0,0,0,0.004)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < total; i++) {
        if (!this.shown[i]) continue;
        const x = ((st.lon[i] + 180) / 360) * W;
        const y = ((90 - st.lat[i]) / 180) * H;
        ctx.fillStyle = st.kind[i] === 0 ? "rgba(255,190,75,0.13)" : "rgba(65,215,210,0.11)";
        ctx.fillRect(x - 0.8, y - 0.8, 1.8, 1.8);
      }
      this.densTex.needsUpdate = true;
    }
  }

  /**
   * Sélection au doigt ultra-précise, même dans une zone très dense.
   * Retourne soit un véhicule `{ type: "vehicle", id }`, soit un hub `{ type: "hub", hub }`, soit `null`.
   */
  pickAt(
    clientX: number,
    clientY: number,
    el: HTMLElement,
    cam: THREE.PerspectiveCamera,
    camPos: THREE.Vector3,
    exag: number,
  ): { type: "vehicle"; id: string } | { type: "hub"; hub: HubInfo } | null {
    if (!this.filter.enabled) return null;
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const W = rect.width;
    const H = rect.height;
    const st = this.state;
    const maxPx = 28; // rayon de toucher confortable sur tablette

    let bestId: string | null = null;
    let bestScore = Infinity;
    const v = this.tmpV;

    const hor = this.relayU.uHor.value;
    const eye = this.relayU.uCamDir.value;
    for (let i = 0; i < st.count; i++) {
      if (!this.shown[i]) continue;
      const c = this.now(i);
      if (c.x * eye.x + c.y * eye.y + c.z * eye.z < hor) continue;
      const r = this.radius(i, c.alt);
      v.set(c.x * r - camPos.x, c.y * r - camPos.y, c.z * r - camPos.z);
      const distCam = v.length();
      v.project(cam);
      if (v.z > 1 || v.z < -1) continue;
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      const dp = Math.hypot(sx - px, sy - py);
      if (dp > maxPx) continue;
      // Score : distance pixel prioritaire + départage par proximité caméra (et petit bonus aux histoires)
      const storyBonus = (st.flags[i] & 1) !== 0 ? -3 : 0;
      const score = dp + distCam * 4 + storyBonus;
      if (score < bestScore) {
        bestScore = score;
        bestId = st.ids[i];
      }
    }
    if (bestId) return { type: "vehicle", id: bestId };

    // Sinon, tester les hubs (aéroports et ports)
    let bestHub: HubInfo | null = null;
    let bestHubPx = 26;
    const exOverR = exag / EARTH_R;
    for (const h of this.source.getHubs()) {
      const d = dirFromLatLon(h.lat, h.lon);
      const hr = 1 + Math.max(0, h.elev) * exOverR + 0.0006;
      v.set(d[0] * hr - camPos.x, d[1] * hr - camPos.y, d[2] * hr - camPos.z);
      // face visible ?
      if (d[0] * camPos.x + d[1] * camPos.y + d[2] * camPos.z < 0.85) continue;
      v.project(cam);
      if (v.z > 1 || v.z < -1) continue;
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      const dp = Math.hypot(sx - px, sy - py);
      if (dp < bestHubPx) {
        bestHubPx = dp;
        bestHub = h;
      }
    }
    if (bestHub) return { type: "hub", hub: bestHub };
    return null;
  }

  /** Retourne la position 3D actuelle d'un véhicule suivi (pour le suivi caméra). */
  getVehiclePose(id: string) {
    const st = this.state;
    const s0 = this.selSlot >= 0 && st.ids[this.selSlot] === id ? this.selSlot : 0;
    for (let i = s0; i < st.count; i++) {
      if (st.ids[i] === id && st.alpha[i] > 0.01) {
        return {
          kind: st.kind[i] === 0 ? ("air" as const) : ("sea" as const),
          lat: st.lat[i],
          lon: st.lon[i],
          alt: st.alt[i],
          heading: st.heading[i],
          speed: st.speed[i],
          dir: [st.dirX[i], st.dirY[i], st.dirZ[i]] as [number, number, number],
          fwd: [st.fwdX[i], st.fwdY[i], st.fwdZ[i]] as [number, number, number],
          radius: i === this.selSlot ? this.selRadius : 1.001,
        };
      }
    }
    return null;
  }
}
