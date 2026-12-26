/** Décodage des données embarquées (voir tools/bake.py) : textures GPU et copie CPU. */
import * as THREE from "three";
import { dirFromLatLon, dirToFace } from "../core/geo";
import type { GroundSample, PatchInfo, TerrainSource } from "./sources";
import patchMeta from "./baked/patches.json";
import { NH, NM, PN, decodeHeight, type Job } from "./decode";
import { decodeAll } from "./pool";
import { pause, type LayerLoader } from "./pace";

const files = import.meta.glob("./baked/*.webp", { eager: true, query: "?inline", import: "default" }) as Record<string, string>;
/** Image embarquée. Dans la page finale, elle attend dans une balise de texte (voir vite.config.ts) : le script reste léger à lire. */
export const asset = (name: string) => {
  const f = files[`./baked/${name}.webp`];
  if (f[0] !== "#") return f;
  const el = document.getElementById(f.slice(1))!;
  const text = "data:image/webp;base64," + el.textContent;
  el.remove();
  return text;
};

export async function loadTerrain(gpu: LayerLoader, onProgress: (p: number) => void): Promise<TerrainSource> {
  const patches = patchMeta as PatchInfo[];
  const nh = NH * NH;
  const nm = NM * NM;
  const np = PN * PN;
  const cpuH = new Uint8Array(nh * 6);
  const cpuC = new Uint8Array(nh * 6);
  const cpuL = new Uint8Array(nh * 6);
  const cpuMat = [0, 1, 2, 3, 4].map(() => new Uint8Array(nm * 6));
  const global = gpu.open(NH, 6, "rgba", 4);
  const heights = gpu.open(NH, 6, "half");
  const matA = gpu.open(NM, 6, "rgba", 2);
  const matB = gpu.open(NM, 6, "rgba", 2);
  const patch = gpu.open(PN, patches.length, "rgba", 4);
  const patchHeights = gpu.open(PN, patches.length, "half");
  const patchM = new Int16Array(np * patches.length);
  const patchC = new Uint8Array(np * patches.length);
  const patchL = new Uint8Array(np * patches.length);
  // les textes des images ne sont tirés de la page qu'au moment de les confier à un travailleur
  const jobs: (() => Job)[] = [
    ...Array.from({ length: 6 }, (_, f) => (): Job => ({ kind: "face", urls: ["h", "c", "r", "l", "m"].map((n) => asset(n + f)) })),
    ...patches.map((_, p) => (): Job => ({ kind: "patch", urls: ["p", "e"].map((n) => asset(n + String(p).padStart(2, "0"))) })),
  ];
  const parts = jobs.map(() => 0);
  const step = (i: number, part: number) => {
    parts[i] = part;
    onProgress(parts.reduce((s, v, k) => s + v * (k < 6 ? 5 : 1), 0) / (30 + patches.length));
  };
  await decodeAll(
    jobs,
    async (i, a) => {
      if (i < 6) {
        for (const [to, from] of [[cpuH, a.h], [cpuC, a.c], [cpuL, a.l]] as const) {
          to.set(from as Uint8Array, i * nh);
          await pause();
        }
        cpuMat.forEach((m, k) => m.set((a.five as Uint8Array).subarray(k * nm, (k + 1) * nm), i * nm));
        await pause();
        await gpu.fill(global, i, a.global as Uint8Array);
        await gpu.fill(heights, i, a.half as Uint16Array);
        await gpu.fill(matA, i, a.matA as Uint8Array);
        await gpu.fill(matB, i, a.matB as Uint8Array);
      } else {
        const p = i - 6;
        patchM.set(a.m as Int16Array, p * np);
        patchC.set(a.c as Uint8Array, p * np);
        patchL.set(a.l as Uint8Array, p * np);
        await pause();
        await gpu.fill(patch, p, a.patch as Uint8Array);
        await gpu.fill(patchHeights, p, a.half as Uint16Array);
      }
      step(i, 1);
    },
    (i, part) => step(i, part * 0.9),
  );
  for (const t of [global, heights, matA, matB, patch, patchHeights]) await gpu.close(t);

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
    heights,
    patchHeights,
    global,
    matA,
    matB,
    patch,
    patches,
    sample,
  };
}

export async function makeNoise() {
  const n = 64;
  let d = new Uint8Array(0);
  await decodeAll([{ kind: "noise", urls: [] }], (_, a) => void (d = a.noise as Uint8Array<ArrayBuffer>));
  const t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapNearestFilter; // moitié moins de lectures que le fondu entre niveaux, sans différence visible
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
