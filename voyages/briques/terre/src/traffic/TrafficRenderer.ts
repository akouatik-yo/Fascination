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
const MAX_CHEVRONS = 2400;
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
  private frame = 0;

  // 1. Poussières de lumière (globe / espace)
  private dustPos = new Float32Array(MAX_CAP * 3);
  private dustCol = new Float32Array(MAX_CAP * 3);
  private dustSize = new Float32Array(MAX_CAP);
  private dustGeo = new THREE.BufferGeometry();
  private dustMat: THREE.ShaderMaterial;
  private dustPoints: THREE.Points;

  // 2. Traits orientés (échelle régionale)
  private chevMesh: THREE.InstancedMesh;
  private chevMat: THREE.MeshBasicMaterial;

  // 3. Modèles 3D miniatures (12 familles)
  private modelMat: THREE.ShaderMaterial;
  private modelMeshes = new Map<VehicleFamily, THREE.InstancedMesh>();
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

  // Cache de candidats visibles pour le picking ultra-rapide
  private visibleIndices: number[] = [];
  private visibleRadii = new Float32Array(MAX_CAP);

  private tmpM = new THREE.Matrix4();
  private tmpC = new THREE.Color();
  private tmpV = new THREE.Vector3();

  constructor(source: TrafficSource, terrain: TerrainSource, uniforms: Record<string, THREE.IUniform>) {
    this.source = source;
    this.terrain = terrain;

    // --- 1. Poussières de lumière ---
    this.dustGeo.setAttribute("position", new THREE.BufferAttribute(this.dustPos, 3));
    this.dustGeo.setAttribute("aColor", new THREE.BufferAttribute(this.dustCol, 3));
    this.dustGeo.setAttribute("aSize", new THREE.BufferAttribute(this.dustSize, 1));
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
      },
      vertexShader: /* glsl */ `
        in vec3 aColor;
        in float aSize;
        uniform float uScalePx;
        uniform vec3 uSun;
        uniform float uNightMode;
        uniform float uFar;
        out vec3 vCol;
        out float vNight;
        void main(){
          // Côté nuit, le trafic pâlit et s'affine : l'ambre reste aux villes
          vNight = max(smoothstep(0.06, -0.10, dot(normalize(position), uSun)), uNightMode);
          float lum = dot(aColor, vec3(0.35, 0.5, 0.15));
          vec3 cool = mix(vec3(lum), vec3(0.74, 0.84, 1.0), 0.72);
          bool sea = aColor.b > aColor.r;
          vCol = mix(aColor, sea ? aColor * vec3(0.55, 0.80, 0.86) : (aSize > 15.0 ? aColor : cool), vNight);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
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
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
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
    this.chevMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.chevMesh = new THREE.InstancedMesh(chevGeo, this.chevMat, MAX_CHEVRONS);
    this.chevMesh.count = 0;
    this.chevMesh.frustumCulled = false;
    this.chevMesh.renderOrder = 4;
    this.group.add(this.chevMesh);

    // --- 3. Modèles 3D miniatures ---
    this.modelMat = createModelMaterial(uniforms);
    const geoms = buildAllModels();
    for (const fam of FAMILY_LIST) {
      const im = new THREE.InstancedMesh(geoms[fam], this.modelMat, MAX_MODELS_PER_FAM);
      im.count = 0;
      im.frustumCulled = false;
      im.renderOrder = 5;
      this.modelMeshes.set(fam, im);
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
    this.hubMarkers.frustumCulled = false;
    this.hubMarkers.renderOrder = 3;
    this.group.add(this.hubMarkers);
  }

  setSource(source: TrafficSource) {
    this.source = source;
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

  /** Met à jour la simulation et tous les buffers GPU pour l'image courante. */
  update(
    simMs: number,
    cam: THREE.PerspectiveCamera,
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

    this.frame++;
    const camLen = camPos.length();
    const cx = camPos.x / camLen;
    const cy = camPos.y / camLen;
    const cz = camPos.z / camLen;

    // 1. Interroger la source (simulée ou flux réel)
    this.source.update(simMs, this.state, [cx, cy, cz], this.frame, selectedId);
    const st = this.state;
    const total = Math.min(st.count, MAX_CAP);

    // 2. Poids de transition continue entre les 3 niveaux de représentation (aucun saut !)
    const dustOpacity = smooth(0.32, 1.15, camDist);
    const chevOpacity = smooth(0.18, 0.42, camDist) * (1 - smooth(1.05, 2.05, camDist));
    const modelOpacity = 1 - smooth(0.24, 0.54, camDist);
    const fxOpacity = 1 - smooth(0.16, 0.42, camDist);

    this.dustMat.uniforms.uOpacity.value = dustOpacity * 0.92 * (1 - 0.7 * chevOpacity);
    this.dustMat.uniforms.uFar.value = smooth(1.8, 4.2, camDist);
    this.dustMat.uniforms.uScalePx.value = Math.max(1, viewportH / 320);
    this.dustPoints.visible = dustOpacity > 0.01;
    this.chevMat.opacity = chevOpacity * 0.9;
    this.chevMesh.visible = chevOpacity > 0.01;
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
    const chevScale = Math.max(0.002, camDist * 0.0085);
    const nightMode = this.dustMat.uniforms.uNightMode.value > 0.5;

    this.modelCounts.fill(0);
    let dustN = 0;
    let chevN = 0;
    let contrailN = 0;
    let shadowN = 0;
    let wakeN = 0;
    let smokeN = 0;
    let airActive = 0;
    let seaActive = 0;
    this.visibleIndices.length = 0;

    let selFound = false;

    const exOverR = exag / EARTH_R;
    const horizonCos = Math.min(0.999, 0.96 / camLen) - 0.14;
    const sphere = new THREE.Sphere();
    sphere.radius = 0.015;

    for (let i = 0; i < total; i++) {
      const alpha = st.alpha[i];
      if (alpha <= 0.02) continue;
      if (!this.passesFilter(i)) continue;

      const isSea = st.kind[i] === 1;
      if (isSea) seaActive++;
      else airActive++;

      const px = st.dirX[i], py = st.dirY[i], pz = st.dirZ[i];
      const dotCam = px * cx + py * cy + pz * cz;
      const isSelected = st.ids[i] === selectedId;
      if (dotCam < horizonCos && !isSelected) continue;

      // Hauteur sûre au-dessus du relief exagéré (le relief n'avale JAMAIS un avion ni un navire)
      let altEff = st.alt[i];
      let groundM = 0;
      const isClose = dotCam > 0.84 && camDist < 0.8;
      if (!isSea && (isClose || isSelected)) {
        groundM = Math.max(0, this.terrain.sample(st.lat[i], st.lon[i]).height);
        // En croisière ou montée, toujours au moins 550 m réels au-dessus du relief local
        altEff = Math.max(altEff, groundM + (st.speed[i] > 80 ? 550 : 30));
      }
      // De loin (vue globe), on garde les poussières d'avions près de la peau atmosphérique
      const globeCap = camDist > 1.4 ? Math.min(0.014, altEff * exOverR * 0.45) : altEff * exOverR;
      const r = isSea ? 1.00042 : 1 + globeCap + 0.00075;
      this.visibleRadii[i] = r;

      const wx = px * r, wy = py * r, wz = pz * r;

      // Niveau 0 : Poussières de lumière
      if (dustOpacity > 0.01) {
        const o = dustN * 3;
        this.dustPos[o] = wx;
        this.dustPos[o + 1] = wy;
        this.dustPos[o + 2] = wz;
        const isStory = (st.flags[i] & 1) !== 0;
        const isEst = (st.flags[i] & 4) !== 0;
        if (isSelected) {
          this.dustCol[o] = 1.0; this.dustCol[o + 1] = 0.96; this.dustCol[o + 2] = 0.72;
          this.dustSize[dustN] = 18;
        } else if (isSea) {
          // Cyan / turquoise doux pour les navires
          this.dustCol[o] = isEst ? 0.45 : 0.28;
          this.dustCol[o + 1] = isEst ? 0.72 : 0.86;
          this.dustCol[o + 2] = 0.88;
          this.dustSize[dustN] = isStory ? 11 : 7.5;
        } else {
          const diverted = (st.flags[i] & 32) !== 0;
          const tailW = (st.flags[i] & 64) !== 0;
          const headW = (st.flags[i] & 128) !== 0;
          if (diverted) {
            // Ambre-corail pour un vol dérouté / contournant un cyclone
            this.dustCol[o] = 1.0; this.dustCol[o + 1] = 0.48; this.dustCol[o + 2] = 0.24;
            this.dustSize[dustN] = 12.5;
          } else if (this.pulseColoring && (tailW || headW)) {
            // En vue « Pouls de la Planète » : émeraude en vent arrière, cuivre face au vent
            this.dustCol[o] = tailW ? 0.42 : 1.0;
            this.dustCol[o + 1] = tailW ? 0.96 : 0.56;
            this.dustCol[o + 2] = tailW ? 0.65 : 0.32;
            this.dustSize[dustN] = 10.5;
          } else {
            // Ambre / or lumineux pour les avions
            this.dustCol[o] = 1.0;
            this.dustCol[o + 1] = isEst ? 0.62 : 0.78;
            this.dustCol[o + 2] = isEst ? 0.72 : 0.34;
            this.dustSize[dustN] = isStory ? 12 : st.family[i] === 0 ? 10.5 : 8.5;
          }
        }
        dustN++;
      }

      // Test frustum pour les niveaux proches et le picking
      sphere.center.set(wx - camPos.x, wy - camPos.y, wz - camPos.z);
      if (!frustum.intersectsSphere(sphere) && !isSelected) continue;
      this.visibleIndices.push(i);

      const fx = st.fwdX[i], fy = st.fwdY[i], fz = st.fwdZ[i];

      // Anneau discret autour de l'objet sélectionné (masqué en vue cockpit très proche)
      if (isSelected) {
        selFound = true;
        this.selectRing.visible = camDist > 0.058;
        const ringScale = Math.max((isSea ? shipScale : planeScale) * 1.95, camDist * 0.016);
        setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r + 0.00012, ringScale, ringScale, ringScale);
        this.selectRing.matrixAutoUpdate = false;
        this.selectRing.matrix.copy(this.tmpM);
        this.selectRing.matrixWorldNeedsUpdate = true;
      }

      // Niveau 1 : Traits orientés / chevrons
      if (chevOpacity > 0.01 && chevN < MAX_CHEVRONS) {
        const nightK = nightMode ? 1 : 1 - smooth(-0.10, 0.06, px * sun.x + py * sun.y + pz * sun.z);
        const s = chevScale * (isSea ? 0.72 : st.family[i] === 0 ? 1.15 : 0.92) * (1 - 0.28 * nightK);
        setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r, s, s, s * 1.35);
        this.chevMesh.setMatrixAt(chevN, this.tmpM);
        if (isSelected) this.tmpC.setHex(0xffffff);
        else if (isSea) this.tmpC.setRGB(0.10 - 0.05 * nightK, 0.76 - 0.42 * nightK, 0.70 - 0.32 * nightK);
        else this.tmpC.setRGB(1 - 0.52 * nightK, 0.60 - 0.02 * nightK, 0.125 + 0.62 * nightK);
        this.chevMesh.setColorAt(chevN, this.tmpC);
        chevN++;
      }

      // Niveau 2 & 3 : Modèles miniatures 3D + effets de diorama
      if (modelOpacity > 0.01) {
        const famIdx = st.family[i];
        const cnt = this.modelCounts[famIdx];
        if (cnt < MAX_MODELS_PER_FAM) {
          const fam = FAMILY_LIST[famIdx];
          const mesh = this.modelMeshes.get(fam)!;
          const baseS = isSea ? shipScale : planeScale;
          const own = isSelected ? 1.9 : 1; // la pièce suivie est tenue un peu plus près de l'oeil
          setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r, baseS * own, baseS * own, baseS * own);
          mesh.setMatrixAt(cnt, this.tmpM);
          mesh.setColorAt(cnt, LIVERY_PALETTE[st.colorIdx[i] % LIVERY_PALETTE.length]);
          this.modelCounts[famIdx] = cnt + 1;

          // Effets de proximité
          if (fxOpacity > 0.01) {
            if (!isSea) {
              // Traînée de condensation à haute altitude (> 7200 m)
              if (st.alt[i] > 7200 && contrailN < MAX_FX) {
                setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r - 0.00005, baseS, baseS, baseS * 1.35);
                this.contrailMesh.setMatrixAt(contrailN++, this.tmpM);
              }
              // Ombre portée sur le relief (ou sur les nuages si soleil au-dessus de l'horizon)
              const mu = px * sun.x + py * sun.y + pz * sun.z;
              if (mu > 0.05 && shadowN < MAX_FX) {
                const hAbove = Math.max(0.0003, (altEff - groundM) * exOverR);
                const kRay = hAbove / Math.max(0.18, mu);
                // point d'ombre projeté le long de -uSun sur la surface du relief
                let sx = px * r - sun.x * kRay;
                let sy = py * r - sun.y * kRay;
                let sz = pz * r - sun.z * kRay;
                const sl = Math.hypot(sx, sy, sz) || 1;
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
              if ((fam === "container" || fam === "tanker" || fam === "bulk" || fam === "cruise") && smokeN < MAX_FX) {
                setBasisMatrix(this.tmpM, px, py, pz, fx, fy, fz, r + baseS * 0.12, baseS, baseS, baseS);
                this.smokeMesh.setMatrixAt(smokeN++, this.tmpM);
              }
            }
          }
        }
      }
    }

    if (!selFound) this.selectRing.visible = false;
    this.activeCount.air = airActive;
    this.activeCount.sea = seaActive;

    // Upload GPU
    this.dustGeo.setDrawRange(0, dustN);
    if (this.dustPoints.visible)
      for (const [name, n] of [["position", 3], ["aColor", 3], ["aSize", 1]] as const) {
        const a = this.dustGeo.attributes[name] as THREE.BufferAttribute;
        a.clearUpdateRanges();
        a.addUpdateRange(0, Math.max(1, dustN) * n); // seule la partie utile part vers la carte
        a.needsUpdate = true;
      }

    this.chevMesh.count = chevN;
    this.chevMesh.instanceMatrix.needsUpdate = true;
    if (this.chevMesh.instanceColor) this.chevMesh.instanceColor.needsUpdate = true;

    for (let f = 0; f < FAMILY_LIST.length; f++) {
      const m = this.modelMeshes.get(FAMILY_LIST[f])!;
      m.count = this.modelCounts[f];
      m.visible = modelOpacity > 0.01 && m.count > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }

    this.contrailMesh.count = contrailN;
    this.contrailMesh.visible = fxOpacity > 0.01 && contrailN > 0;
    if (this.contrailMesh.visible) this.contrailMesh.instanceMatrix.needsUpdate = true;

    this.shadowMesh.count = shadowN;
    this.shadowMesh.visible = fxOpacity > 0.01 && shadowN > 0;
    if (this.shadowMesh.visible) this.shadowMesh.instanceMatrix.needsUpdate = true;

    this.wakeMesh.count = wakeN;
    this.wakeMesh.visible = fxOpacity > 0.01 && wakeN > 0;
    if (this.wakeMesh.visible) this.wakeMesh.instanceMatrix.needsUpdate = true;

    this.smokeMesh.count = smokeN;
    this.smokeMesh.visible = fxOpacity > 0.01 && smokeN > 0;
    if (this.smokeMesh.visible) this.smokeMesh.instanceMatrix.needsUpdate = true;

    // Marqueurs très discrets des hubs (posés à plat sur la surface, masqués en vue cockpit)
    const hubs = this.source.getHubs();
    const showHubs = camDist < 1.6 && camDist > 0.058 && hubs.length > 0;
    this.hubMarkers.visible = showHubs;
    if (showHubs) {
      let hn = 0;
      const hScale = Math.max(0.0008, Math.min(0.0042, camDist * 0.0038));
      for (const h of hubs) {
        if (hn >= 400) break;
        if (camDist > 0.65 && h.rank < 65) continue;
        const d = dirFromLatLon(h.lat, h.lon);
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
    if (this.densityMode && ++this.densTick % 2 === 0) {
      const ctx = this.densCtx;
      const W = this.densCanvas.width;
      const H = this.densCanvas.height;
      // Très léger effacement pour que la broderie reste lisible sans saturer
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(0,0,0,0.004)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < total; i++) {
        if (st.alpha[i] <= 0.05 || !this.passesFilter(i)) continue;
        const x = ((st.lon[i] + 180) / 360) * W;
        const y = ((90 - st.lat[i]) / 180) * H;
        ctx.fillStyle = st.kind[i] === 0 ? "rgba(255,190,75,0.13)" : "rgba(65,215,210,0.11)";
        ctx.fillRect(x - 0.8, y - 0.8, 1.8, 1.8);
      }
      this.densTex.needsUpdate = true;
    }

    // Empêcher l'avertissement inutilisé si cam est requis par l'API
    void cam;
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

    for (const i of this.visibleIndices) {
      const r = this.visibleRadii[i];
      v.set(st.dirX[i] * r - camPos.x, st.dirY[i] * r - camPos.y, st.dirZ[i] * r - camPos.z);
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
    for (let i = 0; i < st.count; i++) {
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
          radius: this.visibleRadii[i] || 1.001,
        };
      }
    }
    return null;
  }
}
