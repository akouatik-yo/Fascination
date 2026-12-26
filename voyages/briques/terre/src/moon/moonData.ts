/** Décodage des données lunaires embarquées (NASA LRO LOLA 10-bit + LROC WAC). */
import * as THREE from "three";
import { dirFromLatLon, dirToFace } from "../core/geo";
import { asset } from "../data/terrainData";
import { NM } from "../data/decode";
import { decodeAll } from "../data/pool";

export interface MoonData {
  heights: THREE.DataArrayTexture; // R16F en mètres (par rapport au rayon moyen 1 737 400 m)
  albedo: THREE.DataArrayTexture; // RGBA sRGB/linéaire
  sampleHeight(lat: number, lon: number): number;
}

function releaseAfterUpload(t: THREE.DataArrayTexture) {
  t.onUpdate = () => {
    (t.image as { data: unknown }).data = null;
  };
}

export async function loadMoonData(onProgress?: (p: number) => void): Promise<MoonData> {
  // Relief en Int16 (CPU) et R16F (carte graphique), albédo RGBA
  const n = NM * NM;
  const cpuM = new Int16Array(n * 6);
  const gpuH = new Uint16Array(n * 6);
  const alb = new Uint8Array(n * 4 * 6);
  let done = 0;
  await decodeAll(
    Array.from({ length: 6 }, (_, f) => ({ kind: "moon", urls: [asset("mh" + f), asset("ma" + f)] })),
    (f, a) => {
      cpuM.set(a.m, f * n);
      gpuH.set(a.half, f * n);
      alb.set(a.albedo, f * n * 4);
      onProgress?.(++done / 6);
    },
  );

  const heights = new THREE.DataArrayTexture(gpuH as unknown as Uint8Array<ArrayBuffer>, NM, NM, 6);
  heights.format = THREE.RedFormat;
  heights.type = THREE.HalfFloatType;
  heights.internalFormat = "R16F";
  heights.magFilter = THREE.LinearFilter;
  heights.minFilter = THREE.LinearMipmapLinearFilter;
  heights.generateMipmaps = true;
  heights.unpackAlignment = 2;
  heights.needsUpdate = true;
  releaseAfterUpload(heights);

  const albedo = new THREE.DataArrayTexture(alb, NM, NM, 6);
  albedo.format = THREE.RGBAFormat;
  albedo.type = THREE.UnsignedByteType;
  albedo.magFilter = THREE.LinearFilter;
  albedo.minFilter = THREE.LinearMipmapLinearFilter;
  albedo.generateMipmaps = true;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;
  releaseAfterUpload(albedo);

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
