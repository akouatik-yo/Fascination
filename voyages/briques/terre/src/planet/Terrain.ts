/**
 * Niveaux de détail : arbre quaternaire sur les 6 faces du cube, fondu géométrique (CDLOD).
 * Toutes les tuiles partagent UNE grille de 33 × 33 points, posée et bombée par le nuanceur :
 * rien à construire en plongeant, un seul appel de dessin.
 */
import * as THREE from "three";
import { D2R, faceDir, latLonFromDir, type V3 } from "../core/geo";
import type { TerrainSource } from "../data/sources";
import { TERRAIN_VERT } from "./shaders";
import { TERRAIN_FRAG } from "./terrainFrag";

const SEG = 32;
const MAX_LEVEL = 9;
const SPLIT = 2.3;
const MAX_TILES = 640;
const STRIDE = 19;

interface Node {
  level: number;
  face: number;
  s0: number;
  t0: number;
  size: number; // en unités de face (2 = face entière)
  center: V3;
  radius: number;
  angle: number;
  kids?: Node[];
  data?: Float32Array; // constantes de la tuile, recopiées telles quelles dans le tampon d'instances
}

function makeGrid() {
  const idx: number[] = [];
  const n = SEG + 1;
  for (let j = 0; j < SEG; j++)
    for (let i = 0; i < SEG; i++) {
      const a = j * n + i;
      idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  // jupe : ferme les micro-fissures entre niveaux
  const border: number[] = [];
  for (let i = 0; i < SEG; i++) border.push(i);
  for (let j = 0; j < SEG; j++) border.push(j * n + SEG);
  for (let i = SEG; i > 0; i--) border.push(SEG * n + i);
  for (let j = SEG; j > 0; j--) border.push(j * n);
  const base = n * n;
  for (let k = 0; k < border.length; k++) {
    const k2 = (k + 1) % border.length;
    idx.push(border[k], base + k, border[k2], border[k2], base + k, base + k2);
  }
  const ij = new Float32Array((base + border.length) * 3);
  for (let k = 0; k < base; k++) ij.set([k % n, Math.floor(k / n), 0], k * 3);
  border.forEach((b, k) => ij.set([b % n, Math.floor(b / n), 1], (base + k) * 3));
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(new THREE.Uint16BufferAttribute(idx, 1));
  g.setAttribute("aIJ", new THREE.BufferAttribute(ij, 3));
  return g;
}

export class Terrain {
  group = new THREE.Group();
  material: THREE.ShaderMaterial;
  private roots: Node[] = [];
  private src: TerrainSource;
  private inst = new Float32Array(MAX_TILES * STRIDE);
  private buf = new THREE.InstancedInterleavedBuffer(this.inst, STRIDE);
  private geo = makeGrid();
  private seen: Node[] = [];
  private seenDist: number[] = [];
  private order: number[] = [];
  private sphere = new THREE.Sphere();
  /** Tuiles dessinées à la dernière image. */
  count = 0;

  constructor(src: TerrainSource, uniforms: Record<string, THREE.IUniform>) {
    this.src = src;
    const tan = new Float32Array((SEG + 1) * (MAX_LEVEL + 1));
    for (let l = 1; l <= MAX_LEVEL; l++) for (let i = 0; i <= SEG; i++) tan[l * (SEG + 1) + i] = Math.tan(((i / SEG) * (2 / 2 ** l) * Math.PI) / 4);
    const tanTex = new THREE.DataTexture(tan, SEG + 1, MAX_LEVEL + 1, THREE.RedFormat, THREE.FloatType);
    tanTex.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      uniforms: {
        ...uniforms,
        uG: { value: src.global },
        uMA: { value: src.matA },
        uMB: { value: src.matB },
        uH: { value: src.heights },
        uPH: { value: src.patchHeights },
        uP: { value: src.patch },
        uTan: { value: tanTex },
        uPatchC: {
          value: src.patches.map((p) => {
            const lo = ((p.lon0 + p.lon1) / 2) * D2R;
            const la = ((p.lat0 + p.lat1) / 2) * D2R;
            return new THREE.Vector4(Math.sin(lo), Math.cos(lo), Math.sin(la), Math.cos(la));
          }),
        },
        uPatchK: { value: src.patches.map((p) => new THREE.Vector2(1 / ((p.lon1 - p.lon0) * D2R), 1 / ((p.lat1 - p.lat0) * D2R))) },
      },
    });
    this.buf.setUsage(THREE.DynamicDrawUsage);
    ["iA", "iB", "iC", "iD"].forEach((n, i) => this.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    this.geo.setAttribute("iE", new THREE.InterleavedBufferAttribute(this.buf, 3, 16));
    this.geo.instanceCount = 0;
    const mesh = new THREE.Mesh(this.geo, this.material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1; // après les arbres et les maquettes : ce qu'ils cachent n'est pas calculé
    this.group.add(mesh);
    for (let f = 0; f < 6; f++) this.roots.push(this.node(f, 0, -1, -1, 2));
  }

  private node(face: number, level: number, s0: number, t0: number, size: number): Node {
    const c = faceDir(face, s0 + size / 2, t0 + size / 2);
    let angle = 0;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const d = faceDir(face, s0 + a * size, t0 + b * size);
      angle = Math.max(angle, Math.acos(Math.min(1, d[0] * c[0] + d[1] * c[1] + d[2] * c[2])));
    }
    return { face, level, s0, t0, size, center: c, angle, radius: 2 * Math.sin(angle / 2) };
  }

  private children(n: Node) {
    if (!n.kids) {
      const h = n.size / 2;
      n.kids = [
        this.node(n.face, n.level + 1, n.s0, n.t0, h),
        this.node(n.face, n.level + 1, n.s0 + h, n.t0, h),
        this.node(n.face, n.level + 1, n.s0, n.t0 + h, h),
        this.node(n.face, n.level + 1, n.s0 + h, n.t0 + h, h),
      ];
    }
    return n.kids;
  }

  private describe(n: Node) {
    // encart couvrant la tuile
    let patch = -1;
    if (n.level >= 3) {
      const { lat, lon } = latLonFromDir(...n.center);
      const half = (n.angle / D2R) * 0.8;
      let best = 0;
      this.src.patches.forEach((p, i) => {
        const hw = half / Math.max(0.2, Math.cos(lat * D2R));
        const ox = Math.min(lon + hw, p.lon1) - Math.max(lon - hw, p.lon0);
        const oy = Math.min(lat + half, p.lat1) - Math.max(lat - half, p.lat0);
        if (ox > 0 && oy > 0 && ox * oy > best) {
          best = ox * oy;
          patch = i;
        }
      });
    }
    const P = patch >= 0 ? this.src.patches[patch] : null;
    const arc = (Math.PI / 4) * n.size;
    const texel = Math.PI / 2 / 2047;
    const lod = Math.log2(arc / SEG / texel);
    const skirtD = Math.min(0.01, arc * 0.028);
    const texelP = P ? ((P.lat1 - P.lat0) * D2R * 6371000) / 1024 : 700;
    const morph = n.level <= 1 ? [1e5, 2e5] : [arc * 2 * SPLIT * 0.8, arc * 2 * SPLIT * 1.05];
    return new Float32Array([
      n.face, n.level, patch, texelP,
      n.s0, n.t0, n.size, skirtD,
      Math.tan((n.s0 * Math.PI) / 4), Math.tan((n.t0 * Math.PI) / 4), morph[0], morph[1],
      n.center[0], n.center[1], n.center[2], lod,
      0, 0, 0,
    ]);
  }

  private visit(n: Node, cam: THREE.Vector3, camLen: number, horizon: number, bump: number, frustum: THREE.Frustum) {
    const c = n.center;
    const a = Math.acos(Math.max(-1, Math.min(1, (c[0] * cam.x + c[1] * cam.y + c[2] * cam.z) / camLen)));
    if (a - n.angle > horizon) return;
    const s = this.sphere;
    s.center.set(c[0] - cam.x, c[1] - cam.y, c[2] - cam.z);
    s.radius = n.radius + bump;
    if (!frustum.intersectsSphere(s)) return;
    const arc = (Math.PI / 4) * n.size;
    const dist = Math.max(0, s.center.length() - n.radius * 0.75);
    if (n.level < 1 || (n.level < MAX_LEVEL && dist < arc * SPLIT)) {
      for (const k of this.children(n)) this.visit(k, cam, camLen, horizon, bump, frustum);
      return;
    }
    if (this.seen.length >= MAX_TILES) return;
    this.order.push(this.seen.length);
    this.seen.push(n);
    this.seenDist.push(dist);
  }

  /** Choisit les tuiles visibles. cam = position en repère planète. */
  update(cam: THREE.Vector3, frustum: THREE.Frustum, exag: number) {
    const camLen = cam.length();
    const horizon = Math.acos(Math.min(1, 0.998 / camLen)) + Math.acos(1 / (1 + (9000 * exag) / 6371000));
    const bump = (9000 * exag) / 6371000;
    this.seen.length = this.seenDist.length = this.order.length = 0;
    for (const r of this.roots) this.visit(r, cam, camLen, horizon, bump, frustum);
    // du plus proche au plus lointain : la carte graphique écarte ce qui est caché
    this.order.sort((a, b) => this.seenDist[a] - this.seenDist[b]);
    const I = this.inst;
    let o = 0;
    for (const k of this.order) {
      const n = this.seen[k];
      const d = (n.data ??= this.describe(n));
      I.set(d, o);
      I[o + 16] = d[12] - cam.x;
      I[o + 17] = d[13] - cam.y;
      I[o + 18] = d[14] - cam.z;
      o += STRIDE;
    }
    this.count = this.order.length;
    this.geo.instanceCount = this.count;
    this.buf.clearUpdateRanges();
    if (o) this.buf.addUpdateRange(0, o);
    this.buf.needsUpdate = true;
  }
}
