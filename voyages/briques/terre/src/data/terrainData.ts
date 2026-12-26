/** Décodage des données embarquées (voir tools/bake.py) : textures GPU et copie CPU. */
import * as THREE from "three";
import { D2R, dirFromLatLon, dirToFace } from "../core/geo";
import type { GroundSample, PatchInfo, TerrainSource } from "./sources";
import patchMeta from "./baked/patches.json";
import { NH, NM, PN, decodeHeight, type Job } from "./decode";
import { decodeAll } from "./pool";

const files = import.meta.glob("./baked/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
export const asset = (name: string) => files[`./baked/${name}.webp`];

/** La perte de contexte WebGL recharge la page : la copie JS des textures est donc inutile. */
function releaseAfterUpload(t: THREE.DataArrayTexture) {
  t.onUpdate = () => {
    (t.image as { data: unknown }).data = null;
  };
}

function arrayTex(data: Uint8Array<ArrayBuffer>, size: number, depth: number) {
  const t = new THREE.DataArrayTexture(data, size, size, depth);
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  releaseAfterUpload(t);
  return t;
}

function finishHalf(out: Uint16Array, n: number, depth: number) {
  const t = new THREE.DataArrayTexture(out as unknown as Uint8Array<ArrayBuffer>, n, n, depth);
  t.format = THREE.RedFormat;
  t.type = THREE.HalfFloatType;
  t.internalFormat = "R16F";
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 2;
  t.needsUpdate = true;
  releaseAfterUpload(t);
  return t;
}

export async function loadTerrain(onProgress: (p: number) => void): Promise<TerrainSource> {
  const patches = patchMeta as PatchInfo[];
  const nh = NH * NH;
  const nm = NM * NM;
  const np = PN * PN;
  const global = new Uint8Array(nh * 4 * 6);
  const halfH = new Uint16Array(nh * 6);
  const cpuH = new Uint8Array(nh * 6);
  const cpuC = new Uint8Array(nh * 6);
  const cpuL = new Uint8Array(nh * 6);
  const mats = [0, 1].map(() => new Uint8Array(nm * 4 * 6));
  const patch = new Uint8Array(np * 4 * patches.length);
  const halfP = new Uint16Array(np * patches.length);
  const patchM = new Int16Array(np * patches.length);
  const patchC = new Uint8Array(np * patches.length);
  const patchL = new Uint8Array(np * patches.length);
  const jobs: Job[] = [
    ...Array.from({ length: 6 }, (_, f): Job => ({ kind: "face", urls: ["h", "c", "r", "l", "m"].map((n) => asset(n + f)) })),
    ...patches.map((_, p): Job => ({ kind: "patch", urls: ["p", "e"].map((n) => asset(n + String(p).padStart(2, "0"))) })),
  ];
  const weight = jobs.map((j): number => (j.kind === "face" ? 5 : 1));
  const sum = weight.reduce((a, b) => a + b);
  let done = 0;
  await decodeAll(jobs, (i, a) => {
    if (i < 6) {
      global.set(a.global, i * nh * 4);
      halfH.set(a.half, i * nh);
      cpuH.set(a.h, i * nh);
      cpuC.set(a.c, i * nh);
      cpuL.set(a.l, i * nh);
      mats[0].set(a.matA, i * nm * 4);
      mats[1].set(a.matB, i * nm * 4);
    } else {
      const p = i - 6;
      patch.set(a.patch, p * np * 4);
      halfP.set(a.half, p * np);
      patchM.set(a.m, p * np);
      patchC.set(a.c, p * np);
      patchL.set(a.l, p * np);
    }
    onProgress((done += weight[i]) / sum);
  });

  // copies compactes pour le CPU
  const cpuMat = [
    [0, 0], [0, 1], [0, 2], [1, 0], [1, 1],
  ].map(([t, c]) => {
    const a = new Uint8Array(NM * NM * 6);
    for (let i = 0; i < a.length; i++) a[i] = mats[t][i * 4 + c];
    return a;
  });

  const bil = (a: Uint8Array | Int16Array, base: number, n: number, stride: number, x: number, y: number) => {
    x = Math.min(n - 1.001, Math.max(0, x));
    y = Math.min(n - 1.001, Math.max(0, y));
    const i = x | 0;
    const j = y | 0;
    const fx = x - i;
    const fy = y - j;
    const o = base + (j * n + i) * stride;
    const u = a[o] + (a[o + stride] - a[o]) * fx;
    const v = a[o + n * stride] + (a[o + n * stride + stride] - a[o + n * stride]) * fx;
    return u + (v - u) * fy;
  };

  const sample = (lat: number, lon: number): GroundSample => {
    const d = dirFromLatLon(lat, lon);
    const { f, s, t } = dirToFace(...d);
    const x = ((s + 1) / 2) * (NH - 1);
    const y = ((t + 1) / 2) * (NH - 1);
    let h = decodeHeight(bil(cpuH, f * NH * NH, NH, 1, x, y));
    let sdf = bil(cpuC, f * NH * NH, NH, 1, x, y) - 128;
    let lights = bil(cpuL, f * NH * NH, NH, 1, x, y) / 255;
    for (let p = 0; p < patches.length; p++) {
      const m = patches[p];
      const u = (lon - m.lon0) / (m.lon1 - m.lon0);
      const v = (m.lat1 - lat) / (m.lat1 - m.lat0);
      if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
      let w = Math.min(1, Math.min(u, 1 - u, v, 1 - v) / 0.08);
      w = w * w * (3 - 2 * w);
      const base = p * PN * PN;
      const px = u * PN - 0.5;
      const py = v * PN - 0.5;
      h += (bil(patchM, p * PN * PN, PN, 1, px, py) - h) * w;
      sdf += (bil(patchC, base, PN, 1, px, py) - 128 - sdf) * w;
      lights += (bil(patchL, base, PN, 1, px, py) / 255 - lights) * w;
      break;
    }
    const mx = ((s + 1) / 2) * (NM - 1);
    const my = ((t + 1) / 2) * (NM - 1);
    const mb = f * NM * NM;
    const [trop, con, temp] = [0, 1, 2].map((k) => bil(cpuMat[k], mb, NM, 1, mx, my) / 255);
    const forest = Math.min(1, trop + con + temp);
    return {
      height: h,
      land: sdf > 0,
      lights,
      forest,
      conifer: con / Math.max(0.01, forest),
      sand: bil(cpuMat[3], mb, NM, 1, mx, my) / 255,
      ice: bil(cpuMat[4], mb, NM, 1, mx, my) / 255,
    };
  };

  /** Même calcul que `sample`, pour un seul champ (0 : altitude, 1 : distance à la côte). */
  const one = (lat: number, lon: number, sea: 0 | 1) => {
    const c = Math.cos(lat * D2R);
    const dx = c * Math.sin(lon * D2R);
    const dy = Math.sin(lat * D2R);
    const dz = c * Math.cos(lon * D2R);
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    const az = Math.abs(dz);
    let f = 0;
    let k = 0;
    let a = 0;
    let b = 0;
    if (az >= ax && az >= ay) {
      f = dz > 0 ? 0 : 2;
      k = az;
      a = dz > 0 ? dx : -dx;
      b = dy;
    } else if (ax >= ay) {
      f = dx > 0 ? 1 : 3;
      k = ax;
      a = dx > 0 ? -dz : dz;
      b = dy;
    } else {
      f = dy > 0 ? 4 : 5;
      k = ay;
      a = dx;
      b = dy > 0 ? -dz : dz;
    }
    const x = ((Math.atan(a / k) * 4) / Math.PI + 1) * 0.5 * (NH - 1);
    const y = ((Math.atan(b / k) * 4) / Math.PI + 1) * 0.5 * (NH - 1);
    let h = sea ? bil(cpuC, f * NH * NH, NH, 1, x, y) - 128 : decodeHeight(bil(cpuH, f * NH * NH, NH, 1, x, y));
    for (let p = 0; p < patches.length; p++) {
      const m = patches[p];
      if (lon <= m.lon0 || lon >= m.lon1 || lat <= m.lat0 || lat >= m.lat1) continue;
      const u = (lon - m.lon0) / (m.lon1 - m.lon0);
      const v = (m.lat1 - lat) / (m.lat1 - m.lat0);
      let w = Math.min(1, Math.min(u, 1 - u, v, 1 - v) / 0.08);
      w = w * w * (3 - 2 * w);
      const px = u * PN - 0.5;
      const py = v * PN - 0.5;
      const q = sea ? bil(patchC, p * PN * PN, PN, 1, px, py) - 128 : bil(patchM, p * PN * PN, PN, 1, px, py);
      h += (q - h) * w;
      break;
    }
    return h;
  };

  return {
    ground: (lat, lon) => one(lat, lon, 0),
    isLand: (lat, lon) => one(lat, lon, 1) > 0,
    heights: finishHalf(halfH, NH, 6),
    patchHeights: finishHalf(halfP, PN, patches.length),
    global: arrayTex(global, NH, 6),
    matA: arrayTex(mats[0], NM, 6),
    matB: arrayTex(mats[1], NM, 6),
    patch: arrayTex(patch, PN, patches.length),
    patches,
    sample,
  };
}

/** Bruit de valeur 3D périodique 64³ : R = valeur, GBA = gradient (relief fin en un seul accès). */
export function makeNoise() {
  const n = 64;
  const v = new Float32Array(n * n * n);
  let seed = 1234567;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  for (let i = 0; i < v.length; i++) v[i] = rnd();
  const d = new Uint8Array(n * n * n * 4);
  const at = (x: number, y: number, z: number) => v[((z & 63) * n + (y & 63)) * n + (x & 63)];
  for (let z = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const o = ((z * n + y) * n + x) * 4;
        d[o] = at(x, y, z) * 255;
        d[o + 1] = 127.5 + (at(x + 1, y, z) - at(x - 1, y, z)) * 127;
        d[o + 2] = 127.5 + (at(x, y + 1, z) - at(x, y - 1, z)) * 127;
        d[o + 3] = 127.5 + (at(x, y, z + 1) - at(x, y, z - 1)) * 127;
      }
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
