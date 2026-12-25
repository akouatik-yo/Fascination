/** Décodage des données embarquées (voir tools/bake.py) : textures GPU et copie CPU. */
import * as THREE from "three";
import { dirFromLatLon, dirToFace } from "../core/geo";
import type { GroundSample, PatchInfo, TerrainSource } from "./sources";
import patchMeta from "./baked/patches.json";

const files = import.meta.glob("./baked/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
export const asset = (name: string) => files[`./baked/${name}.webp`];

const NH = 2048;
const NM = 1024;
const PN = 1024;

async function pixels(name: string, w: number, h: number) {
  const img = new Image();
  img.src = asset(name);
  await img.decode();
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  c.width = c.height = 1;
  return d;
}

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

export const decodeHeight = (b: number) => {
  const v = (b - 128) / 127;
  return Math.sign(v) * v * v * 11000;
};

/**
 * Les images stockent le relief sur 8 bits (échelle racine) : on le « déquantifie » par un lissage
 * borné à ±0,7 pas, puis on le garde en demi-flottants (mètres) : plus d'escaliers sous la résine.
 */
function heightTex(src: Uint8Array, n: number, depth: number) {
  const out = new Uint16Array(n * n * depth);
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) lut[i] = decodeHeight(i);
  const row = new Float32Array(n * 3);
  const toHalf = THREE.DataUtils.toHalfFloat;
  const half = new Uint16Array(22001);
  for (let m = -11000; m <= 11000; m++) half[m + 11000] = toHalf(m);
  for (let l = 0; l < depth; l++) {
    const base = l * n * n;
    const hsum = (y: number, slot: number) => {
      const o = base + Math.min(n - 1, Math.max(0, y)) * n;
      for (let x = 0; x < n; x++) {
        const a = x > 1 ? x - 2 : 0;
        const b = x > 0 ? x - 1 : 0;
        const c = x < n - 1 ? x + 1 : x;
        const e = x < n - 2 ? x + 2 : x;
        row[slot * n + x] = (src[o + a] + 2 * src[o + b] + 2 * src[o + x] + 2 * src[o + c] + src[o + e]) / 8;
      }
    };
    hsum(0, 0);
    hsum(0, 1);
    for (let y = 0; y < n; y++) {
      hsum(y + 1, (y + 2) % 3);
      const p = ((y + 0) % 3) * n;
      const c = ((y + 1) % 3) * n;
      const q = ((y + 2) % 3) * n;
      for (let x = 0; x < n; x++) {
        const v = src[base + y * n + x];
        let s = (row[p + x] + 2 * row[c + x] + row[q + x]) / 4;
        s = s < v - 0.7 ? v - 0.7 : s > v + 0.7 ? v + 0.7 : s;
        const i = s | 0;
        const m = lut[i] + (lut[Math.min(255, i + 1)] - lut[i]) * (s - i);
        out[base + y * n + x] = half[(m + 11000.5) | 0];
      }
    }
  }
  return finishHalf(out, n, depth);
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

function meterTex(src: Int16Array, n: number, depth: number) {
  const out = new Uint16Array(src.length);
  const half = new Uint16Array(40000);
  for (let i = 0; i < 40000; i++) half[i] = THREE.DataUtils.toHalfFloat(i - 20000);
  for (let i = 0; i < src.length; i++) out[i] = half[src[i] + 20000];
  return finishHalf(out, n, depth);
}

export async function loadTerrain(onProgress: (p: number) => void): Promise<TerrainSource> {
  const total = 6 * 5 + patchMeta.length * 2;
  let done = 0;
  const step = () => onProgress(++done / total);

  const global = new Uint8Array(NH * NH * 4 * 6);
  const cpuH = new Uint8Array(NH * NH * 6);
  const cpuC = new Uint8Array(NH * NH * 6);
  const cpuL = new Uint8Array(NH * NH * 6);
  const names = ["h", "c", "r", "l"];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const d = await pixels(names[k] + f, NH, NH);
      const off = f * NH * NH;
      for (let i = 0; i < NH * NH; i++) global[(off + i) * 4 + k] = d[i * 4];
      const cpu = k === 0 ? cpuH : k === 1 ? cpuC : k === 3 ? cpuL : null;
      if (cpu) for (let i = 0; i < NH * NH; i++) cpu[off + i] = d[i * 4];
      step();
    }
  }
  const mats = [0, 1].map(() => new Uint8Array(NM * NM * 4 * 6));
  for (let f = 0; f < 6; f++) {
    const d = await pixels("m" + f, NM * 3, NM * 3);
    for (let k = 0; k < 9; k++) {
      const ox = (k % 3) * NM;
      const oy = Math.floor(k / 3) * NM;
      // canal -> (texture, composante)
      const tx = [0, 0, 0, 0, 1, 1, 1, 1, 2][k];
      const ch = [0, 1, 2, 3, 0, 1, 2, 3, 0][k];
      if (tx === 2) {
        for (let y = 0; y < NH; y++)
          for (let x = 0; x < NH; x++) global[(f * NH * NH + y * NH + x) * 4] = d[((oy + (y >> 1)) * NM * 3 + ox + (x >> 1)) * 4];
        continue;
      }
      const out = mats[tx];
      for (let y = 0; y < NM; y++)
        for (let x = 0; x < NM; x++) out[(f * NM * NM + y * NM + x) * 4 + ch] = d[((oy + y) * NM * 3 + ox + x) * 4];
    }
    step();
  }
  const patches = patchMeta as PatchInfo[];
  const patch = new Uint8Array(PN * PN * 4 * patches.length);
  for (let p = 0; p < patches.length; p++) {
    const d = await pixels("p" + String(p).padStart(2, "0"), PN * 2, PN * 2);
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * PN;
      const oy = Math.floor(k / 2) * PN;
      for (let y = 0; y < PN; y++)
        for (let x = 0; x < PN; x++) patch[(p * PN * PN + y * PN + x) * 4 + k] = d[((oy + y) * PN * 2 + ox + x) * 4];
    }
    step();
  }

  // relief fin des encarts (mètres)
  const patchM = new Int16Array(PN * PN * patches.length);
  for (let p = 0; p < patches.length; p++) {
    const d = await pixels("e" + String(p).padStart(2, "0"), PN, PN);
    const base = p * PN * PN;
    for (let i = 0; i < PN * PN; i++) patchM[base + i] = (((d[i * 4] << 4) | (d[i * 4 + 1] >> 4)) - 2048) * 8;
    step();
  }

  // copies compactes pour le CPU
  const patchC = new Uint8Array(PN * PN * patches.length);
  const patchL = new Uint8Array(PN * PN * patches.length);
  for (let i = 0; i < patchC.length; i++) {
    patchC[i] = patch[i * 4 + 1];
    patchL[i] = patch[i * 4 + 3];
  }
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

  return {
    heights: heightTex(cpuH, NH, 6),
    patchHeights: meterTex(patchM, PN, patches.length),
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
