/**
 * Générateur reproductible (MIT) de textures solaires haute précision sans couture.
 * Produit 3 fichiers PNG RGB dans le dossier donné en argument (défaut : soleil-cartes/). Usage : node soleil-textures.mjs [dossier]
 * Adapté pour Astéria : granules arrondis à sillons fins (canal R de la granulation). Les images embarquées
 * (asteria-images-soleil.js) sont ces trois PNG encodés en WebP sans perte (Pillow : lossless=True). :
 *  1. solar-granulation-map.png (512x512) :
 *     - R : Granules convectifs photosphériques (Voronoi périodique déformé + chenaux sombres + granules explosifs)
 *     - G : Micro-granulation fine + points brillants magnétiques (filigrane DKIST dans les jonctions)
 *     - B : Supergranulation & fibrilles chromosphériques (bruit multifractal à crêtes + déformation tourbillonnaire)
 *  2. solar-corona-map.png (512x512) :
 *     - R : Jets coronaux en casque (helmet streamers) fins et soyeux courbés par champ dipolaire
 *     - G : Panaches polaires délicats + éventails secondaires de régions actives
 *     - B : Couronne K/F organique et voiles coronaux diffus
 *  3. plasma-strands-map.png (256x256) :
 *     - R : Fibres longitudinales de plasma magnétisé (boucles coronales et protubérances 3D)
 *     - G : Nœuds lumineux de pluie coronale (condensations en chute le long des lignes de champ)
 *     - B : Voile turbulent anisotrope pour épaississement volumétrique
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve(process.argv[2] || 'soleil-cartes');
fs.mkdirSync(OUT_DIR, { recursive: true });

// --- Encodeur PNG minimaliste (RGB 8-bit, filtre Sub pour bonne compression) ---
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function writePNG(filePath, width, height, rgb) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // Scanlines with Paeth/Sub filter (Sub = 1 works great for smooth organic maps)
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 1; // Sub filter
    const srcRow = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= 3 ? rgb[srcRow + x - 3] : 0;
      raw[rowStart + 1 + x] = (rgb[srcRow + x] - left) & 0xff;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
  const kb = (png.length / 1024).toFixed(1);
  console.log(`✓ ${path.relative(process.cwd(), filePath)} (${width}x${height}, ${kb} KB)`);
}

// --- Utilitaires mathématiques & bruit périodique déterministe ---
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;

function makePeriodicValueNoise(gridSize, seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(gridSize * gridSize);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  return (u, v) => {
    const x = ((u % 1) + 1) % 1 * gridSize;
    const y = ((v % 1) + 1) % 1 * gridSize;
    const x0 = Math.floor(x) % gridSize;
    const y0 = Math.floor(y) % gridSize;
    const x1 = (x0 + 1) % gridSize;
    const y1 = (y0 + 1) % gridSize;
    const fx = fade(x - Math.floor(x));
    const fy = fade(y - Math.floor(y));
    const a = grid[y0 * gridSize + x0];
    const b = grid[y0 * gridSize + x1];
    const c = grid[y1 * gridSize + x0];
    const d = grid[y1 * gridSize + x1];
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  };
}

function makePeriodicFbm(baseFreq, octaves, seed, persistence = 0.5) {
  const layers = [];
  for (let i = 0; i < octaves; i++) {
    layers.push({
      fn: makePeriodicValueNoise(baseFreq * (1 << i), seed + i * 997),
      amp: Math.pow(persistence, i),
    });
  }
  const norm = layers.reduce((s, l) => s + l.amp, 0);
  return (u, v) => {
    let sum = 0;
    for (let i = 0; i < layers.length; i++) {
      sum += layers[i].fn(u, v) * layers[i].amp;
    }
    return sum / norm;
  };
}

function makePeriodicVoronoi(cells, jitter, seed) {
  const rand = mulberry32(seed);
  const px = new Float32Array(cells * cells);
  const py = new Float32Array(cells * cells);
  const brightness = new Float32Array(cells * cells);
  const exploder = new Float32Array(cells * cells);

  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const idx = gy * cells + gx;
      px[idx] = gx + 0.5 + (rand() - 0.5) * jitter;
      py[idx] = gy + 0.5 + (rand() - 0.5) * jitter;
      brightness[idx] = 0.72 + rand() * 0.42;
      exploder[idx] = rand() > 0.72 ? 0.14 + rand() * 0.22 : 0.0;
    }
  }

  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * cells;
    const y = (((v % 1) + 1) % 1) * cells;
    const ix = Math.floor(x);
    const iy = Math.floor(y);

    let d1 = 1e9;
    let d2 = 1e9;
    let d3 = 1e9;
    let bestIdx = 0;

    for (let oy = -1; oy <= 1; oy++) {
      const cy = ((iy + oy) % cells + cells) % cells;
      for (let ox = -1; ox <= 1; ox++) {
        const cx = ((ix + ox) % cells + cells) % cells;
        const idx = cy * cells + cx;
        const dx = px[idx] - x + (ix + ox - cx);
        const dy = py[idx] - y + (iy + oy - cy);
        const d = Math.hypot(dx, dy);
        if (d < d1) {
          d3 = d2;
          d2 = d1;
          d1 = d;
          bestIdx = idx;
        } else if (d < d2) {
          d3 = d2;
          d2 = d;
        } else if (d < d3) {
          d3 = d;
        }
      }
    }

    const edge = d2 - d1;
    const vertex = d3 - d1;
    return {
      d1,
      d2,
      edge,
      vertex,
      bright: brightness[bestIdx],
      exploder: exploder[bestIdx],
    };
  };
}

// --- 1. solar-granulation-map.png (512x512 RGB) ---
function generateGranulationMap() {
  const N = 512;
  const rgb = new Uint8Array(N * N * 3);

  const warpX1 = makePeriodicFbm(6, 4, 101, 0.55);
  const warpY1 = makePeriodicFbm(6, 4, 202, 0.55);
  const warpX2 = makePeriodicFbm(18, 3, 303, 0.5);
  const warpY2 = makePeriodicFbm(18, 3, 404, 0.5);

  const voroMacro = makePeriodicVoronoi(12, 0.78, 505);
  const voroMain = makePeriodicVoronoi(24, 0.82, 606);
  const voroFine = makePeriodicVoronoi(52, 0.84, 707);

  const ridgeA = makePeriodicFbm(5, 5, 808, 0.56);
  const ridgeB = makePeriodicFbm(9, 4, 909, 0.54);
  const microDetail = makePeriodicFbm(32, 3, 1111, 0.5);
  const mbpNoise = makePeriodicValueNoise(48, 1212);

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;

      // Double organic domain warp
      const wx = (warpX1(u, v) - 0.5) * 0.048 + (warpX2(u, v) - 0.5) * 0.014;
      const wy = (warpY1(u, v) - 0.5) * 0.048 + (warpY2(u, v) - 0.5) * 0.014;
      const wu = u + wx;
      const wv = v + wy;

      // R: Granules photosphériques primaires (dômes rebondis + chenaux étroits sombres)
      const vm = voroMain(wu, wv);
      const vM = voroMacro(u + wx * 1.4, v + wy * 1.4);

      // Granules arrondis : dôme lissé (centre plus chaud), sillons fins et doux entre les cellules
      const sillon = smoothstep(0.012, 0.17, vm.edge);
      const rond = 1.0 - smoothstep(0.28, 0.64, vm.d1);
      const dome = Math.pow(sillon, 0.75) * (0.58 + 0.42 * rond);
      const centreChaud = 1.0 - 0.30 * smoothstep(0.05, 0.52, vm.d1);
      const plumpMain = dome * centreChaud * vm.bright;
      // Granule « explosif » : léger creux au centre
      const dimple = vm.exploder * (1.0 - smoothstep(0.0, 0.24, vm.d1));

      const macroDome = Math.pow(smoothstep(0.02, 0.28, vM.edge), 0.65) * vM.bright;
      const subTex = (microDetail(wu * 1.0, wv * 1.0) - 0.5) * 0.10;

      const granR = clamp01((plumpMain - dimple) * 0.96 + macroDome * 0.10 + subTex);

      // G: Micro-granulation + points brillants magnétiques (filigrane DKIST aux jonctions)
      const vf = voroFine(u + wx * 0.65, v + wy * 0.65);
      const fineDome = Math.pow(smoothstep(0.015, 0.26, vf.edge), 0.62) * vf.bright;

      const laneMask = 1.0 - smoothstep(0.0, 0.11, vm.edge);
      const junctionMask = 1.0 - smoothstep(0.0, 0.16, vm.vertex);
      const mbpPeak = smoothstep(0.62, 0.90, mbpNoise(u + wx * 0.3, v + wy * 0.3));
      const brightPoints = (laneMask * 0.45 + junctionMask * 0.85) * mbpPeak;

      const granG = clamp01(fineDome * 0.68 + brightPoints * 0.75);

      // B: Supergranulation & fibrilles chromosphériques (crêtes tourbillonnaires)
      const r1 = 1.0 - Math.abs(ridgeA(wu * 1.0, wv * 1.0) * 2.0 - 1.0);
      const r2 = 1.0 - Math.abs(ridgeB(u - wy * 1.8, v + wx * 1.8) * 2.0 - 1.0);
      const superEdge = 1.0 - smoothstep(0.0, 0.22, vM.edge);
      const fibril = Math.pow(r1, 2.2) * 0.55 + Math.pow(r2, 2.6) * 0.35 + superEdge * 0.30;
      const granB = clamp01(fibril);

      const idx = (y * N + x) * 3;
      rgb[idx] = Math.round(granR * 255);
      rgb[idx + 1] = Math.round(granG * 255);
      rgb[idx + 2] = Math.round(granB * 255);
    }
  }

  writePNG(path.join(OUT_DIR, 'solar-granulation-map.png'), N, N, rgb);
}

// --- 2. solar-corona-map.png (512x512 RGB) ---
function generateCoronaMap() {
  const N = 512;
  const rBuf = new Float32Array(N * N);
  const gBuf = new Float32Array(N * N);
  const bBuf = new Float32Array(N * N);

  const rand = mulberry32(2026);
  const angNoise = makePeriodicFbm(8, 4, 3101, 0.55);

  const limbR = 0.175;
  const maxR = 0.495;

  // Base radiale continue + modulation angulaire douce
  for (let y = 0; y < N; y++) {
    const dy = y / (N - 1) - 0.5;
    for (let x = 0; x < N; x++) {
      const dx = x / (N - 1) - 0.5;
      const r = Math.hypot(dx, dy);
      if (r < limbR * 0.78 || r > maxR) continue;

      const angle = Math.atan2(dy, dx);
      const uAng = (angle + Math.PI) / (2 * Math.PI);
      const rn = clamp01((r - limbR) / (maxR - limbR));
      const innerMask = smoothstep(limbR * 0.84, limbR * 1.01, r);
      const outerFade = Math.pow(1.0 - smoothstep(0.0, 1.0, rn), 2.15);

      // Facteur équatorial (helmet streamers plus étendus vers l'équateur)
      const eqFactor = Math.pow(Math.cos(angle), 2.0);
      const polFactor = Math.pow(Math.sin(angle), 4.0);

      // Courbure dipolaire vers le plan équatorial
      const curvedAngle = angle - Math.sin(2.0 * angle) * 0.24 * Math.pow(rn, 0.75);
      const uCurved = ((curvedAngle + Math.PI) / (2 * Math.PI)) % 1;

      const rays1 = angNoise(uCurved * 1.0, rn * 0.22);
      const rays2 = angNoise((uCurved * 2.0 + 0.37) % 1, rn * 0.35);
      const fineStream = Math.pow(rays1 * 0.6 + rays2 * 0.4, 1.65);

      const idx = y * N + x;
      const kCorona = innerMask * Math.exp(-rn * 4.4) * (0.72 + 0.42 * eqFactor);
      const fCorona = innerMask * outerFade * (0.28 + 0.32 * eqFactor) * (0.6 + 0.6 * fineStream);

      rBuf[idx] += innerMask * outerFade * (0.35 + 0.75 * eqFactor) * fineStream * 0.62;
      gBuf[idx] += innerMask * Math.pow(1.0 - rn, 2.7) * (0.18 + 0.82 * polFactor) * rays2 * 0.45;
      bBuf[idx] += kCorona * 0.78 + fCorona * 0.42;
    }
  }

  // Tracé additif de 520 fines fibres coronales dipolaires (aspect véritable éclipse totale HDR)
  const addPixel = (buf, fx, fy, val) => {
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    if (x0 >= 0 && x0 < N - 1 && y0 >= 0 && y0 < N - 1) {
      buf[y0 * N + x0] += val * (1 - tx) * (1 - ty);
      buf[y0 * N + x0 + 1] += val * tx * (1 - ty);
      buf[(y0 + 1) * N + x0] += val * (1 - tx) * ty;
      buf[(y0 + 1) * N + x0 + 1] += val * tx * ty;
    }
  };

  // 8 grands jets en casque (helmet streamers) asymétriques et naturels
  const streamerCenters = [
    { a: 0.08, w: 0.34, len: 0.98, str: 1.0 },
    { a: 0.56, w: 0.25, len: 0.84, str: 0.78 },
    { a: -0.44, w: 0.28, len: 0.88, str: 0.85 },
    { a: Math.PI - 0.12, w: 0.36, len: 0.96, str: 0.96 },
    { a: Math.PI + 0.48, w: 0.26, len: 0.86, str: 0.82 },
    { a: Math.PI - 0.62, w: 0.24, len: 0.78, str: 0.68 },
    { a: 1.05, w: 0.22, len: 0.64, str: 0.48 },
    { a: -2.18, w: 0.22, len: 0.66, str: 0.52 },
  ];

  for (let s = 0; s < 420; s++) {
    const host = streamerCenters[s % streamerCenters.length];
    const offset = (rand() - 0.5) * 2.0 * host.w;
    const baseAngle = host.a + offset;
    const lengthFrac = (0.38 + rand() * 0.62) * host.len;
    const intensity = (0.045 + rand() * 0.095) * host.str * (1.0 - Math.abs(offset) / (host.w * 1.15));
    const pinchSign = offset > 0 ? -1 : 1;
    const pinchAmt = Math.abs(offset) * (0.45 + rand() * 0.45);
    const widthPx = 0.7 + rand() * 1.6;
    const targetBuf = s % 5 === 0 ? gBuf : rBuf;

    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = limbR * 0.94 + t * (maxR - limbR) * lengthFrac;
      // Forme caractéristique en ogive/casque des helmet streamers solaires
      const curve = pinchSign * pinchAmt * Math.pow(t, 0.72);
      const dipoleBend = -Math.sin(2.0 * baseAngle) * 0.14 * Math.pow(t, 1.1);
      const ang = baseAngle + curve + dipoleBend;

      const fx = (0.5 + Math.cos(ang) * r) * (N - 1);
      const fy = (0.5 + Math.sin(ang) * r) * (N - 1);

      const env = smoothstep(0.0, 0.08, t) * Math.pow(1.0 - t, 1.95);
      const val = intensity * env;

      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      addPixel(targetBuf, fx, fy, val);
      addPixel(targetBuf, fx + nx * widthPx, fy + ny * widthPx, val * 0.52);
      addPixel(targetBuf, fx - nx * widthPx, fy - ny * widthPx, val * 0.52);
    }
  }

  // 180 panaches polaires fins (Nord et Sud)
  for (let p = 0; p < 180; p++) {
    const isNorth = p % 2 === 0;
    const pole = isNorth ? -Math.PI / 2 : Math.PI / 2;
    const offset = (rand() - 0.5) * 0.92;
    const baseAngle = pole + offset;
    const lengthFrac = 0.25 + rand() * 0.46;
    const intensity = (0.04 + rand() * 0.08) * (1.0 - Math.abs(offset) * 0.75);

    const steps = 95;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const r = limbR * 0.95 + t * (maxR - limbR) * lengthFrac;
      // Ouverture en éventail des lignes de champ polaires ouvertes
      const fanOut = offset * 0.48 * Math.pow(t, 0.9);
      const ang = baseAngle + fanOut;
      const fx = (0.5 + Math.cos(ang) * r) * (N - 1);
      const fy = (0.5 + Math.sin(ang) * r) * (N - 1);
      const env = smoothstep(0.0, 0.09, t) * Math.pow(1.0 - t, 2.2);
      addPixel(gBuf, fx, fy, intensity * env);
    }
  }

  // Normalisation douce avec compression de courbe type HDR éclipse
  const rgb = new Uint8Array(N * N * 3);
  for (let i = 0; i < N * N; i++) {
    const r = 1.0 - Math.exp(-rBuf[i] * 2.15);
    const g = 1.0 - Math.exp(-gBuf[i] * 2.35);
    const b = 1.0 - Math.exp(-bBuf[i] * 1.95);
    rgb[i * 3] = Math.round(clamp01(r) * 255);
    rgb[i * 3 + 1] = Math.round(clamp01(g) * 255);
    rgb[i * 3 + 2] = Math.round(clamp01(b) * 255);
  }

  writePNG(path.join(OUT_DIR, 'solar-corona-map.png'), N, N, rgb);
}

function makeAnisoPeriodicNoise(gxCount, gyCount, seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(gxCount * gyCount);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * gxCount;
    const y = (((v % 1) + 1) % 1) * gyCount;
    const x0 = Math.floor(x) % gxCount;
    const y0 = Math.floor(y) % gyCount;
    const x1 = (x0 + 1) % gxCount;
    const y1 = (y0 + 1) % gyCount;
    const fx = fade(x - Math.floor(x));
    const fy = fade(y - Math.floor(y));
    const a = grid[y0 * gxCount + x0];
    const b = grid[y0 * gxCount + x1];
    const c = grid[y1 * gxCount + x0];
    const d = grid[y1 * gxCount + x1];
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  };
}

// --- 3. plasma-strands-map.png (256x256 RGB parfaitement périodique, anisotrope en U) ---
function generatePlasmaStrandsMap() {
  const N = 256;
  const rgb = new Uint8Array(N * N * 3);

  const strandA = makeAnisoPeriodicNoise(6, 48, 4101);
  const strandB = makeAnisoPeriodicNoise(12, 96, 4202);
  const streak1 = makeAnisoPeriodicNoise(4, 36, 4255);
  const streak2 = makeAnisoPeriodicNoise(8, 72, 4299);
  const alongMod = makePeriodicFbm(4, 4, 4303, 0.55);
  const warpV = makeAnisoPeriodicNoise(4, 8, 4404);
  const warpV2 = makeAnisoPeriodicNoise(8, 16, 4444);
  const veilFbm = makePeriodicFbm(6, 4, 4606, 0.58);

  for (let y = 0; y < N; y++) {
    const v = y / N; // transversal au ruban
    for (let x = 0; x < N; x++) {
      const u = x / N; // longitudinal le long de la boucle magnétique

      const wv = v + (warpV(u, v) - 0.5) * 0.065 + (warpV2(u, v) - 0.5) * 0.024;
      // Fibres très étirées le long de U (période exacte = 1.0)
      const sA = strandA(u, wv);
      const sB = strandB(u, wv + 0.17);
      const mod = alongMod(u, wv);
      const fiber = Math.pow(sA * 0.62 + sB * 0.38, 1.42) * (0.42 + 0.85 * mod);

      // Filets brillants de pluie coronale étirés le long des lignes de champ
      const kA = Math.pow(smoothstep(0.46, 0.94, streak1(u, wv)), 2.2);
      const kB = Math.pow(smoothstep(0.52, 0.96, streak2(u + 0.31, wv + 0.23)), 2.4);
      const knots = clamp01((kA * 0.78 + kB * 0.72) * (0.45 + 0.85 * sA));

      // Voile turbulent
      const veil = Math.pow(veilFbm(u, wv), 1.25);

      const idx = (y * N + x) * 3;
      rgb[idx] = Math.round(clamp01(fiber * 1.28) * 255);
      rgb[idx + 1] = Math.round(knots * 255);
      rgb[idx + 2] = Math.round(clamp01(veil) * 255);
    }
  }

  writePNG(path.join(OUT_DIR, 'plasma-strands-map.png'), N, N, rgb);
}

generateGranulationMap();
generateCoronaMap();
generatePlasmaStrandsMap();
