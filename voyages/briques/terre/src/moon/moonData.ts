/** Décodage des données lunaires embarquées (NASA LRO LOLA 10-bit + LROC WAC). */
import * as THREE from "three";
import { dirFromLatLon, dirToFace } from "../core/geo";
import { asset } from "../data/terrainData";

const NM = 1024;

export interface MoonData {
  heights: THREE.DataArrayTexture; // R16F en mètres (par rapport au rayon moyen 1 737 400 m)
  albedo: THREE.DataArrayTexture; // RGBA sRGB/linéaire
  sampleHeight(lat: number, lon: number): number;
}

async function decodeImage(name: string, n: number) {
  const img = new Image();
  img.src = asset(name);
  await img.decode();
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, n, n).data;
  c.width = c.height = 1;
  return d;
}

function releaseAfterUpload(t: THREE.DataArrayTexture) {
  t.onUpdate = () => {
    (t.image as { data: unknown }).data = null;
  };
}

export async function loadMoonData(onProgress?: (p: number) => void): Promise<MoonData> {
  const total = 12;
  let done = 0;
  const step = () => onProgress?.(++done / total);

  // 1. Relief LOLA 10 bits sans perte -> mètres en Int16 (CPU) et HalfFloat R16F (GPU)
  const cpuM = new Int16Array(NM * NM * 6);
  const gpuH = new Uint16Array(NM * NM * 6);
  const halfLut = new Uint16Array(1024);
  for (let q = 0; q < 1024; q++) {
    halfLut[q] = THREE.DataUtils.toHalfFloat(q * 20 - 10000);
  }
  for (let f = 0; f < 6; f++) {
    const d = await decodeImage("mh" + f, NM);
    const off = f * NM * NM;
    for (let i = 0; i < NM * NM; i++) {
      const q = (d[i * 4] << 2) | (d[i * 4 + 1] >> 6);
      cpuM[off + i] = q * 20 - 10000;
      gpuH[off + i] = halfLut[q];
    }
    step();
  }

  // 2. Albédo minéral LROC WAC -> RGBA
  const alb = new Uint8Array(NM * NM * 4 * 6);
  for (let f = 0; f < 6; f++) {
    const d = await decodeImage("ma" + f, NM);
    alb.set(d, f * NM * NM * 4);
    step();
  }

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
