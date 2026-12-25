/** Niveaux de détail : arbre quaternaire sur les 6 faces du cube, fondu géométrique (CDLOD). */
import * as THREE from "three";
import { D2R, FACES, faceDir, latLonFromDir, type V3 } from "../core/geo";
import type { TerrainSource } from "../data/sources";
import { TERRAIN_VERT } from "./shaders";
import { TERRAIN_FRAG } from "./terrainFrag";

const SEG = 32;
const MAX_LEVEL = 9;
const SPLIT = 2.3;

interface Node {
  key: string;
  face: number;
  level: number;
  s0: number;
  t0: number;
  size: number; // en unités de face (2 = face entière)
  center: V3;
  radius: number;
  angle: number;
  mesh?: THREE.Mesh;
  kids?: Node[];
  used: number;
}

function makeIndex() {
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
  return { index: new THREE.Uint16BufferAttribute(idx, 1), border };
}

export class Terrain {
  group = new THREE.Group();
  material: THREE.ShaderMaterial;
  private roots: Node[] = [];
  private live: Node[] = [];
  private frame = 0;
  private built = 0;
  private shared = makeIndex();
  pending = 0;
  private src: TerrainSource;

  constructor(src: TerrainSource, uniforms: Record<string, THREE.IUniform>) {
    this.src = src;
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
        uFace: { value: 0 },
        uPatch: { value: -1 },
        uTexelP: { value: 700 },
        uMorph: { value: new THREE.Vector2(1e5, 2e5) },
        uLod: { value: 0 },
        uSkirt: { value: 0.01 },
      },
    });
    for (let f = 0; f < 6; f++) this.roots.push(this.node(f, 0, -1, -1, 2));
    for (const r of this.roots) for (const k of this.children(r)) this.build(k);
  }

  private node(face: number, level: number, s0: number, t0: number, size: number): Node {
    const c = faceDir(face, s0 + size / 2, t0 + size / 2);
    let angle = 0;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const d = faceDir(face, s0 + a * size, t0 + b * size);
      angle = Math.max(angle, Math.acos(Math.min(1, d[0] * c[0] + d[1] * c[1] + d[2] * c[2])));
    }
    return { key: `${face}/${level}/${s0}/${t0}`, face, level, s0, t0, size, center: c, angle, radius: 2 * Math.sin(angle / 2), used: 0 };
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

  private build(n: Node) {
    const N = SEG + 1;
    const total = N * N + this.shared.border.length;
    const pos = new Float32Array(total * 3);
    const dir = new Float32Array(total * 3);
    const fuv = new Float32Array(total * 2);
    const puv = new Float32Array(total * 2);
    const m = new Float32Array(total * 3);
    const mf = new Float32Array(total * 4);
    const skirt = new Float32Array(total);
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
    const D: V3[] = [];
    const UV: [number, number, number, number][] = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const s = n.s0 + (i / SEG) * n.size;
        const t = n.t0 + (j / SEG) * n.size;
        const d = faceDir(n.face, s, t);
        let u = -9;
        let v = -9;
        if (P) {
          const ll = latLonFromDir(...d);
          u = (ll.lon - P.lon0) / (P.lon1 - P.lon0);
          v = (P.lat1 - ll.lat) / (P.lat1 - P.lat0);
        }
        D.push(d);
        UV.push([s, t, u, v]);
      }
    const put = (k: number, src: number, sk: number) => {
      const i = src % N;
      const j = Math.floor(src / N);
      const par = (j - (j % 2)) * N + (i - (i % 2));
      const d = D[src];
      const q = D[par];
      for (let c = 0; c < 3; c++) {
        pos[k * 3 + c] = d[c] - n.center[c];
        dir[k * 3 + c] = d[c];
        m[k * 3 + c] = q[c] - d[c];
      }
      fuv[k * 2] = UV[src][0];
      fuv[k * 2 + 1] = UV[src][1];
      puv[k * 2] = UV[src][2];
      puv[k * 2 + 1] = UV[src][3];
      for (let c = 0; c < 4; c++) mf[k * 4 + c] = UV[par][c] - UV[src][c];
      skirt[k] = sk;
    };
    for (let k = 0; k < N * N; k++) put(k, k, 0);
    this.shared.border.forEach((b, k) => put(N * N + k, b, 1));
    const g = new THREE.BufferGeometry();
    g.setIndex(this.shared.index);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aFuv", new THREE.BufferAttribute(fuv, 2));
    g.setAttribute("aPuv", new THREE.BufferAttribute(puv, 2));
    g.setAttribute("aM", new THREE.BufferAttribute(m, 3));
    g.setAttribute("aMf", new THREE.BufferAttribute(mf, 4));
    g.setAttribute("aSkirt", new THREE.BufferAttribute(skirt, 1));
    const mesh = new THREE.Mesh(g, this.material);
    mesh.position.set(...n.center);
    mesh.frustumCulled = false;
    mesh.visible = false;
    const arc = (Math.PI / 4) * n.size;
    const texel = (Math.PI / 2) / 2047;
    const lod = Math.log2(arc / SEG / texel);
    const skirtD = Math.min(0.01, arc * 0.028);
    const texelP = P ? ((P.lat1 - P.lat0) * D2R * 6371000) / 1024 : 700;
    const morph = n.level <= 1 ? [1e5, 2e5] : [arc * 2 * SPLIT * 0.8, arc * 2 * SPLIT * 1.05];
    mesh.onBeforeRender = () => {
      const u = this.material.uniforms;
      u.uFace.value = n.face;
      u.uPatch.value = patch;
      u.uTexelP.value = texelP;
      u.uLod.value = lod;
      u.uSkirt.value = skirtD;
      (u.uMorph.value as THREE.Vector2).set(morph[0], morph[1]);
      this.material.uniformsNeedUpdate = true;
    };
    n.mesh = mesh;
    this.group.add(mesh);
    this.live.push(n);
    this.built++;
  }

  /** Choisit les tuiles visibles. cam = position en repère planète. */
  update(cam: THREE.Vector3, frustum: THREE.Frustum, exag: number, budget: number) {
    this.frame++;
    this.pending = 0;
    this.built = 0;
    for (const n of this.live) n.mesh!.visible = false;
    const camLen = cam.length();
    const cx = cam.x / camLen;
    const cy = cam.y / camLen;
    const cz = cam.z / camLen;
    const horizon = Math.acos(Math.min(1, 0.998 / camLen)) + Math.acos(1 / (1 + (9000 * exag) / 6371000));
    const sphere = new THREE.Sphere();
    const bump = (9000 * exag) / 6371000;
    const visit = (n: Node) => {
      n.used = this.frame;
      const a = Math.acos(Math.max(-1, Math.min(1, n.center[0] * cx + n.center[1] * cy + n.center[2] * cz)));
      if (a - n.angle > horizon) return;
      sphere.center.set(n.center[0] - cam.x, n.center[1] - cam.y, n.center[2] - cam.z);
      sphere.radius = n.radius + bump;
      if (!frustum.intersectsSphere(sphere)) return;
      const arc = (Math.PI / 4) * n.size;
      const dist = Math.max(0, sphere.center.length() - n.radius * 0.75);
      if (n.level < 1 || (n.level < MAX_LEVEL && dist < arc * SPLIT)) {
        const kids = this.children(n);
        let ready = true;
        for (const k of kids) {
          k.used = this.frame;
          if (!k.mesh) {
            if (this.built < budget) this.build(k);
            else {
              ready = false;
              this.pending++;
            }
          }
        }
        if (ready) {
          kids.forEach(visit);
          return;
        }
      }
      if (n.mesh) n.mesh.visible = true;
    };
    for (const r of this.roots) {
      if (!r.mesh) this.build(r);
      visit(r);
    }
    // libère les tuiles anciennes
    if (this.live.length > 520) {
      this.live.sort((a, b) => b.used - a.used);
      while (this.live.length > 420) {
        const n = this.live[this.live.length - 1];
        if (n.used === this.frame || n.level <= 1) break;
        this.live.pop();
        this.group.remove(n.mesh!);
        n.mesh!.geometry.setIndex(null);
        n.mesh!.geometry.dispose();
        n.mesh = undefined;
      }
    }
    return FACES.length;
  }
}
