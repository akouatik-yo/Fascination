/** Décodage des données lunaires embarquées (NASA LRO LOLA 10-bit + LROC WAC). */
import type * as THREE from "three";
import { dirFromLatLon, dirToFace } from "../core/geo";
import { asset } from "../data/terrainData";
import { NM } from "../data/decode";
import { decodeAll } from "../data/pool";
import { pause, type LayerLoader } from "../data/pace";

export interface MoonData {
  heights: THREE.DataArrayTexture; // R16F en mètres (par rapport au rayon moyen 1 737 400 m)
  albedo: THREE.DataArrayTexture; // RGBA sRGB/linéaire
  sampleHeight(lat: number, lon: number): number;
}

export async function loadMoonData(gpu: LayerLoader, onProgress: (p: number) => void): Promise<MoonData> {
  // Relief en Int16 (CPU) et R16F (carte graphique), albédo RGBA
  const n = NM * NM;
  const cpuM = new Int16Array(n * 6);
  const heights = gpu.open(NM, 6, "half");
  const albedo = gpu.open(NM, 6, "rgba", 4);
  const parts = [0, 0, 0, 0, 0, 0];
  const step = (f: number, part: number) => {
    parts[f] = part;
    onProgress(parts.reduce((s, v) => s + v) / 6);
  };
  await decodeAll(
    parts.map((_, f) => () => ({ kind: "moon" as const, urls: [asset("mh" + f), asset("ma" + f)] })),
    async (f, a) => {
      cpuM.set(a.m as Int16Array, f * n);
      await pause();
      await gpu.fill(heights, f, a.half as Uint16Array);
      await gpu.fill(albedo, f, a.albedo as Uint8Array);
      step(f, 1);
    },
  );
  await gpu.close(heights);
  await gpu.close(albedo);

  const sampleHeight = (lat: number, lon: number) => {
    const [dx, dy, dz] = dirFromLatLon(lat, lon);
    const { f, s, t } = dirToFace(dx, dy, dz);
    const x = Math.min(NM - 1.001, Math.max(0, ((s + 1) * 0.5) * (NM - 1)));
    const y = Math.min(NM - 1.001, Math.max(0, ((t + 1) * 0.5) * (NM - 1)));
    const i = x | 0;
    const j = y | 0;
    const fx = x - i;
    const fy = y - j;
    const o = f * NM * NM + j * NM + i;
    const u = cpuM[o] + (cpuM[o + 1] - cpuM[o]) * fx;
    const v = cpuM[o + NM] + (cpuM[o + NM + 1] - cpuM[o + NM]) * fx;
    return u + (v - u) * fy;
  };

  return { heights, albedo, sampleHeight };
}
