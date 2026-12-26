/**
 * Décodage des images embarquées, hors du fil principal (voir decode.worker.ts).
 * Une tâche = une face du cube, un encart ou une face de la Lune ; elle rend ses tableaux prêts pour la carte graphique.
 */
import { DataUtils } from "three/src/extras/DataUtils.js";

export const NH = 2048;
export const NM = 1024;
export const PN = 1024;

export type Job = { kind: "face" | "patch" | "moon" | "noise"; urls: string[] };
export type Arrays = Record<string, Uint8Array<ArrayBuffer> | Uint16Array<ArrayBuffer> | Int16Array<ArrayBuffer>>;

async function pixels(url: string, w: number, h: number) {
  const bin = atob(url.slice(url.indexOf(",") + 1));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
  const bmp = await createImageBitmap(new Blob([u], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const c = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  const g = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.drawImage(bmp, 0, 0);
  bmp.close();
  const d = g.getImageData(0, 0, w, h).data;
  c.width = c.height = 1;
  return d;
}

export const decodeHeight = (b: number) => {
  const v = (b - 128) / 127;
  return Math.sign(v) * v * v * 11000;
};

/** Demi-flottants des entiers de `lo` à `hi`. */
function halves(lo: number, hi: number) {
  const t = new Uint16Array(hi - lo + 1);
  for (let m = lo; m <= hi; m++) t[m - lo] = DataUtils.toHalfFloat(m);
  return t;
}

/**
 * Les images stockent le relief sur 8 bits (échelle racine) : on le « déquantifie » par un lissage
 * borné à ±0,7 pas, puis on le garde en demi-flottants (mètres) : plus d'escaliers sous la résine.
 */
function smoothHeights(src: Uint8Array, n: number) {
  const out = new Uint16Array(n * n);
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) lut[i] = decodeHeight(i);
  const row = new Float32Array(n * 3);
  const half = halves(-11000, 11000);
  const hsum = (y: number, slot: number) => {
    const o = Math.min(n - 1, Math.max(0, y)) * n;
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
    const p = (y % 3) * n;
    const c = ((y + 1) % 3) * n;
    const q = ((y + 2) % 3) * n;
    for (let x = 0; x < n; x++) {
      const v = src[y * n + x];
      let s = (row[p + x] + 2 * row[c + x] + row[q + x]) / 4;
      s = s < v - 0.7 ? v - 0.7 : s > v + 0.7 ? v + 0.7 : s;
      const i = s | 0;
      const m = lut[i] + (lut[Math.min(255, i + 1)] - lut[i]) * (s - i);
      out[y * n + x] = half[(m + 11000.5) | 0];
    }
  }
  return out;
}

/** `pas` : part faite de la tâche, au fil des images. */
export async function runJob(job: Job, pas: (part: number) => void = () => {}): Promise<Arrays> {
  if (job.kind === "noise") return { noise: noiseVolume() };
  if (job.kind === "face") {
    // relief, côte, fleuves, lumières ; puis la mosaïque 3 × 3 des matières
    const n = NH * NH;
    const global = new Uint8Array(n * 4);
    const cpu: Uint8Array<ArrayBuffer>[] = [];
    for (let k = 0; k < 4; k++) {
      const d = await pixels(job.urls[k], NH, NH);
      const a = new Uint8Array(n);
      for (let i = 0; i < n; i++) global[i * 4 + k] = a[i] = d[i * 4];
      cpu.push(a);
      pas((k + 1) / 7);
    }
    const mats = [new Uint8Array(NM * NM * 4), new Uint8Array(NM * NM * 4)];
    const d = await pixels(job.urls[4], NM * 3, NM * 3);
    pas(5 / 7);
    for (let k = 0; k < 8; k++) {
      const o = Math.floor(k / 3) * NM * NM * 3 + (k % 3) * NM;
      const out = mats[k >> 2];
      for (let y = 0; y < NM; y++) for (let x = 0; x < NM; x++) out[(y * NM + x) * 4 + (k & 3)] = d[(o + y * NM * 3 + x) * 4];
    }
    const o = 2 * NM * NM * 3 + 2 * NM;
    for (let y = 0; y < NH; y++) for (let x = 0; x < NH; x++) global[(y * NH + x) * 4] = d[(o + (y >> 1) * NM * 3 + (x >> 1)) * 4];
    // copies compactes pour le processeur : tropical, résineux, feuillus, sable, glace
    const five = new Uint8Array(NM * NM * 5);
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]].forEach(([t, c], k) => {
      for (let i = 0, o = k * NM * NM; i < NM * NM; i++) five[o + i] = mats[t][i * 4 + c];
    });
    pas(6 / 7);
    return { global, five, h: cpu[0], c: cpu[1], l: cpu[3], matA: mats[0], matB: mats[1], half: smoothHeights(cpu[0], NH) };
  }
  if (job.kind === "patch") {
    const n = PN * PN;
    const patch = new Uint8Array(n * 4);
    const d = await pixels(job.urls[0], PN * 2, PN * 2);
    for (let k = 0; k < 4; k++) {
      const o = (k >> 1) * n * 2 + (k & 1) * PN;
      for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) patch[(y * PN + x) * 4 + k] = d[(o + y * PN * 2 + x) * 4];
    }
    // relief fin des encarts (mètres)
    const e = await pixels(job.urls[1], PN, PN);
    const m = new Int16Array(n);
    const c = new Uint8Array(n);
    const l = new Uint8Array(n);
    const half = new Uint16Array(n);
    const H = halves(-20000, 20000);
    for (let i = 0; i < n; i++) {
      m[i] = (((e[i * 4] << 4) | (e[i * 4 + 1] >> 4)) - 2048) * 8;
      half[i] = H[m[i] + 20000];
      c[i] = patch[i * 4 + 1];
      l[i] = patch[i * 4 + 3];
    }
    return { patch, m, c, l, half };
  }
  // Lune : relief LOLA 10 bits sans perte, puis albédo minéral LROC
  const n = NM * NM;
  const d = await pixels(job.urls[0], NM, NM);
  const m = new Int16Array(n);
  const half = new Uint16Array(n);
  const H = new Uint16Array(1024);
  for (let q = 0; q < 1024; q++) H[q] = DataUtils.toHalfFloat(q * 20 - 10000);
  for (let i = 0; i < n; i++) {
    const q = (d[i * 4] << 2) | (d[i * 4 + 1] >> 6);
    m[i] = q * 20 - 10000;
    half[i] = H[q];
  }
  const a = await pixels(job.urls[1], NM, NM);
  return { m, half, albedo: new Uint8Array(a.buffer as ArrayBuffer) };
}

/** Bruit de valeur 3D périodique 64³ : R = valeur, GBA = gradient (relief fin en un seul accès). */
function noiseVolume() {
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
  return d;
}
