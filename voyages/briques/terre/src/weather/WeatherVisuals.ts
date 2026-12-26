/**
 * EFFETS MÉTÉO 3D ET VUES SUPERPOSABLES (Manche 3).
 *
 * - Aurores polaires (rideaux verts/violets ondulants autour des ovales auroraux ±67°, côté nuit).
 * - Filets de particules de vent sur la sphère (inspiré Mapbox webgl-wind / earth.nullschool.net).
 * - Couches de données superposables (une seule à la fois par défaut) :
 *   vent, pression (isobares), température, pluie, vagues, foudre, et vue inédite « Le Pouls de la Planète ».
 * - Précipitations rapprochées (pluie / blizzard) quand la caméra plonge sous un grain.
 */
import * as THREE from "three";
import { D2R, R2D, dirFromLatLon } from "../core/geo";
import { GRID_H, GRID_W } from "./WeatherSim";
import type { WeatherGrid, WeatherGridSource, WeatherOverlay } from "./types";

const N_WIND = 2000; // nombre de filets de vent (léger sur tablette, très lisible)
const TAIL_SEG = 6; // 6 segments par filet = courbes fluides et lumineuses
const N_PRECIP = 900; // gouttes / flocons de blizzard en plongée

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

function makeSphereGeo(radius: number, segW = 72, segH = 48) {
  const g = new THREE.SphereGeometry(radius, segW, segH);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const l = Math.hypot(x, y, z) || 1;
    const lat = Math.asin(clamp(y / l, -1, 1)) * R2D;
    const lon = Math.atan2(x, z) * R2D;
    uv.setXY(i, (lon + 180) / 360, (90 - lat) / 180);
  }
  return g;
}

/** Construit un rideau circulaire ondulant autour de chaque pôle (±67°) pour les aurores boréales/australes. */
function makeAuroraMesh(south: boolean, uniforms: Record<string, THREE.IUniform>) {
  const seg = 160;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const sign = south ? -1 : 1;
  for (let i = 0; i <= seg; i++) {
    const lon = (i / seg) * 360 - 180;
    const rad = (lon * Math.PI) / 180;
    // Ovale auroral légèrement décalé vers le pôle géomagnétique
    const lat = sign * (67.5 + Math.sin(rad + (south ? 1.8 : -1.2)) * 4.5 + Math.cos(rad * 3) * 1.4);
    const d = dirFromLatLon(lat, lon);
    const r0 = 1.024;
    const r1 = 1.098;
    pos.push(d[0] * r0, d[1] * r0, d[2] * r0);
    pos.push(d[0] * r1, d[1] * r1, d[2] * r1);
    uv.push(i / seg, 0, i / seg, 1);
    if (i < seg) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSun: uniforms.uSun,
      uNightMode: uniforms.uNightMode,
      uTime: uniforms.uTime,
    },
    vertexShader: /* glsl */ `
      out vec2 vUv;
      out vec3 vDir;
      uniform float uTime;
      void main(){
        vUv = uv;
        vec3 n = normalize(position);
        vDir = n;
        // légère ondulation des rideaux
        float wave = sin(uv.x * 37.699 + uTime * 0.45) * 0.008 * uv.y;
        vec3 p = position + cross(n, vec3(0.0, 1.0, 0.0)) * wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSun;
      uniform float uNightMode;
      uniform float uTime;
      in vec2 vUv;
      in vec3 vDir;
      out vec4 o;
      void main(){
        float mu = mix(dot(normalize(vDir), uSun), -0.35, uNightMode);
        float night = smoothstep(-0.02, -0.18, mu);
        if(night < 0.01) discard;
        // rayons verticaux lumineux
        float r1 = sin(vUv.x * 113.0 + uTime * 0.65) * 0.5 + 0.5;
        float r2 = sin(vUv.x * 251.0 - uTime * 0.95 + sin(vUv.x * 18.8 + uTime * 0.2)*2.0) * 0.5 + 0.5;
        float rays = pow(r1 * 0.6 + r2 * 0.55, 2.2);
        float vert = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float arc = smoothstep(0.15, 0.6, sin(vUv.x * 12.566 + uTime * 0.12) * 0.5 + 0.5);
        vec3 green = vec3(0.14, 0.95, 0.54);
        vec3 violet = vec3(0.56, 0.22, 0.88);
        vec3 col = mix(green, violet, smoothstep(0.32, 0.88, vUv.y));
        float a = rays * vert * (0.42 + 0.58 * arc) * night * 0.76;
        o = vec4(col * a * 1.75, a);
      }
    `,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

export class WeatherVisuals {
  group = new THREE.Group();
  overlay: WeatherOverlay = "none";

  // 1. Aurores polaires (toujours actives côté nuit)
  private auroraN: THREE.Mesh;
  private auroraS: THREE.Mesh;

  // 2. Couche scalaire superposable (pression/isobares, température, pluie, vagues, foudre, comparaison)
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private overlayTex: THREE.CanvasTexture;
  private overlaySphere: THREE.Mesh;
  private overlayDirtyTime = -1;
  private lastOverlay: WeatherOverlay = "none";

  // 3. Filets de particules de vent sur la sphère (modes `wind` et `pulse`)
  private windLat = new Float32Array(N_WIND);
  private windLon = new Float32Array(N_WIND);
  private windAge = new Float32Array(N_WIND);
  private windHistX = new Float32Array(N_WIND * (TAIL_SEG + 1));
  private windHistY = new Float32Array(N_WIND * (TAIL_SEG + 1));
  private windHistZ = new Float32Array(N_WIND * (TAIL_SEG + 1));
  private windLinePos = new Float32Array(N_WIND * TAIL_SEG * 2 * 3);
  private windLineCol = new Float32Array(N_WIND * TAIL_SEG * 2 * 3);
  private windLines: THREE.LineSegments;

  // 4. Impacts de foudre (points lumineux en vue `lightning` ou de nuit)
  private flashGroup = new THREE.Group();
  private flashRingGeo = new THREE.RingGeometry(0.004, 0.011, 20);
  private flashPool: THREE.Mesh[] = [];

  // 5. Précipitations locales (pluie / blizzard en plongée sous un grain)
  private precipPos = new Float32Array(N_PRECIP * 3);
  private precipCol = new Float32Array(N_PRECIP * 3);
  private precipPoints: THREE.Points;
  private precipOffsets = new Float32Array(N_PRECIP * 3);

  constructor(uniforms: Record<string, THREE.IUniform>) {
    // Aurores
    this.auroraN = makeAuroraMesh(false, uniforms);
    this.auroraS = makeAuroraMesh(true, uniforms);
    this.group.add(this.auroraN, this.auroraS);

    // Couche scalaire 2D projetée sur la sphère
    this.overlayCanvas = document.createElement("canvas");
    this.overlayCanvas.width = 512;
    this.overlayCanvas.height = 256;
    this.overlayCtx = this.overlayCanvas.getContext("2d")!;
    this.overlayTex = new THREE.CanvasTexture(this.overlayCanvas);
    this.overlayTex.wrapS = THREE.RepeatWrapping;
    this.overlayTex.minFilter = THREE.LinearFilter;
    this.overlayTex.magFilter = THREE.LinearFilter;
    this.overlaySphere = new THREE.Mesh(
      makeSphereGeo(1.0045, 72, 48),
      new THREE.MeshBasicMaterial({
        map: this.overlayTex,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      }),
    );
    this.overlaySphere.visible = false;
    this.overlaySphere.renderOrder = 3;
    this.group.add(this.overlaySphere);

    // Filets de vent
    for (let i = 0; i < N_WIND; i++) this.respawnWind(i, true);
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute("position", new THREE.BufferAttribute(this.windLinePos, 3));
    wGeo.setAttribute("color", new THREE.BufferAttribute(this.windLineCol, 3));
    this.windLines = new THREE.LineSegments(
      wGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.windLines.frustumCulled = false;
    this.windLines.visible = false;
    this.windLines.renderOrder = 5;
    this.group.add(this.windLines);

    // Pool d'anneaux d'impacts de foudre
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        this.flashRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xaaccff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      m.visible = false;
      this.flashPool.push(m);
      this.flashGroup.add(m);
    }
    this.flashGroup.renderOrder = 6;
    this.group.add(this.flashGroup);

    // Précipitations locales (pluie / blizzard en plongée)
    for (let i = 0; i < N_PRECIP; i++) {
      this.precipOffsets[i * 3] = (Math.random() - 0.5) * 2;
      this.precipOffsets[i * 3 + 1] = Math.random();
      this.precipOffsets[i * 3 + 2] = (Math.random() - 0.5) * 2;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(this.precipPos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(this.precipCol, 3));
    this.precipPoints = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        vertexColors: true,
        size: 2.4,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    );
    this.precipPoints.frustumCulled = false;
    this.precipPoints.visible = false;
    this.precipPoints.renderOrder = 6;
    this.group.add(this.precipPoints);
  }

  private respawnWind(i: number, randomAge: boolean) {
    // Distribution uniforme en surface sur la sphère
    const u = Math.random() * 2 - 1;
    const lat = Math.asin(u * 0.96) * R2D;
    const lon = Math.random() * 360 - 180;
    this.windLat[i] = lat;
    this.windLon[i] = lon;
    this.windAge[i] = randomAge ? Math.random() * 80 : 0;
    const [dx, dy, dz] = dirFromLatLon(lat, lon);
    const r = 1.018;
    const base = i * (TAIL_SEG + 1);
    for (let s = 0; s <= TAIL_SEG; s++) {
      this.windHistX[base + s] = dx * r;
      this.windHistY[base + s] = dy * r;
      this.windHistZ[base + s] = dz * r;
    }
  }

  setOverlay(mode: WeatherOverlay) {
    this.overlay = mode;
    this.overlayDirtyTime = -1;
  }

  /** Dessine la couche scalaire sélectionnée (ou la différence A/B si `compareGrid` est fourni). */
  private redrawOverlay(src: WeatherGridSource, compareGrid: WeatherGrid | null) {
    const g = src.getGrid();
    const ctx = this.overlayCtx;
    const W = this.overlayCanvas.width;
    const H = this.overlayCanvas.height;
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const mode = this.overlay;

    const sampleG = (arr: Float32Array, gx: number, gy: number) => {
      const i0 = ((gx | 0) % GRID_W + GRID_W) % GRID_W;
      const i1 = (i0 + 1) % GRID_W;
      const j0 = clamp(gy | 0, 0, GRID_H - 1);
      const j1 = Math.min(GRID_H - 1, j0 + 1);
      const tx = gx - Math.floor(gx);
      const ty = gy - Math.floor(gy);
      const a = arr[j0 * GRID_W + i0] * (1 - tx) + arr[j0 * GRID_W + i1] * tx;
      const b = arr[j1 * GRID_W + i0] * (1 - tx) + arr[j1 * GRID_W + i1] * tx;
      return a * (1 - ty) + b * ty;
    };

    for (let y = 0; y < H; y++) {
      const gy = ((y + 0.5) / H) * GRID_H - 0.5;
      for (let x = 0; x < W; x++) {
        const gx = ((x + 0.5) / W) * GRID_W - 0.5;
        const o = (y * W + x) * 4;
        let r = 0, gr = 0, b = 0, a = 0;

        if (compareGrid) {
          // Mode comparaison entre deux moments : écart de pression (bleu = baisse, or = hausse)
          const dp = sampleG(g.pressure, gx, gy) - sampleG(compareGrid.pressure, gx, gy);
          const k = clamp(Math.abs(dp) / 18, 0, 1);
          if (dp < -0.8) { r = 60; gr = 175; b = 255; a = k * 195; }
          else if (dp > 0.8) { r = 255; gr = 165; b = 60; a = k * 195; }
        } else if (mode === "pressure") {
          const p = sampleG(g.pressure, gx, gy);
          const norm = clamp((p - 965) / 70, 0, 1); // 0 = dépression profonde, 1 = anticyclone
          r = norm < 0.5 ? 55 + norm * 160 : 135 + (norm - 0.5) * 230;
          gr = 105 + Math.sin(norm * Math.PI) * 95;
          b = 240 - norm * 175;
          // Fines isobares tous les 4 hPa !
          const iso = Math.abs((((p % 4) + 4) % 4) - 2);
          const line = iso < 0.14 ? 1 : 0;
          a = line ? 225 : 78;
          if (line) { r = 245; gr = 236; b = 212; }
        } else if (mode === "temp") {
          const t = sampleG(g.temp, gx, gy);
          const n = clamp((t + 30) / 70, 0, 1);
          if (n < 0.35) {
            const k = n / 0.35;
            r = 45 + k * 25; gr = 95 + k * 115; b = 235;
          } else if (n < 0.65) {
            const k = (n - 0.35) / 0.3;
            r = 70 + k * 170; gr = 210 + k * 10; b = 235 - k * 155;
          } else {
            const k = (n - 0.65) / 0.35;
            r = 240 + k * 15; gr = 220 - k * 145; b = 80 - k * 45;
          }
          a = 135;
        } else if (mode === "rain") {
          const rn = sampleG(g.rain, gx, gy);
          const sn = sampleG(g.snow, gx, gy);
          if (rn > 0.4) {
            const k = clamp(rn / 28, 0, 1);
            r = k < 0.5 ? 50 : 50 + (k - 0.5) * 400;
            gr = k < 0.5 ? 165 + k * 150 : 240 - (k - 0.5) * 260;
            b = 255 - k * 140;
            a = clamp(55 + k * 185, 0, 235);
          } else if (sn > 0.25) {
            r = 215; gr = 235; b = 255; a = sn * 110;
          }
        } else if (mode === "waves") {
          const wv = sampleG(g.waves, gx, gy);
          if (wv > 0.15) {
            const k = clamp(wv / 11, 0, 1);
            r = 25 + k * 215;
            gr = 115 + k * 125;
            b = 205 + k * 50;
            a = clamp(45 + k * 190, 0, 230);
          }
        } else if (mode === "lightning") {
          const rn = sampleG(g.rain, gx, gy);
          const ch = sampleG(g.cloudHigh, gx, gy);
          const t = sampleG(g.temp, gx, gy);
          const risk = rn > 5 && ch > 0.38 && t > 8 ? clamp((rn - 5) / 18, 0, 1) : 0;
          if (risk > 0.02) {
            r = 165 + risk * 90;
            gr = 175 + risk * 75;
            b = 255;
            a = 55 + risk * 185;
          }
        } else if (mode === "pulse") {
          // Vue inédite « Le Pouls de la Planète » : ceinture de convergence humide + cœurs cycloniques
          const p = sampleG(g.pressure, gx, gy);
          const rn = sampleG(g.rain, gx, gy);
          const low = clamp((1002 - p) / 36, 0, 1);
          const conv = clamp((rn - 2) / 24, 0, 1);
          if (low > 0.08 || conv > 0.12) {
            r = 245 * low + 75 * conv;
            gr = 140 * low + 215 * conv;
            b = 75 * low + 235 * conv;
            a = clamp(low * 190 + conv * 135, 0, 215);
          }
        }

        d[o] = r; d[o + 1] = gr; d[o + 2] = b; d[o + 3] = a;
      }
    }
    ctx.putImageData(img, 0, 0);

    // En vue Pression ou Pouls : marquer discrètement les centres des cyclones (D + hPa)
    if ((mode === "pressure" || mode === "pulse") && !compareGrid) {
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const st of src.getStorms()) {
        const sx = ((st.lon + 180) / 360) * W;
        const sy = ((90 - st.lat) / 180) * H;
        ctx.strokeStyle = st.tropical ? "rgba(255,196,96,0.9)" : "rgba(155,215,255,0.85)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, st.tropical ? 9 : 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#fff5dc";
        ctx.fillText(st.tropical ? "C" : "D", sx, sy);
      }
    }

    this.overlayTex.needsUpdate = true;
  }

  update(
    src: WeatherGridSource,
    compareGrid: WeatherGrid | null,
    dt: number,
    realTimeSec: number,
    camPos: THREE.Vector3,
    camDist: number,
    exag: number,
  ) {
    // 1. Couche scalaire (si overlay scalaire ou comparaison active)
    const showScalar =
      !!compareGrid ||
      this.overlay === "pressure" ||
      this.overlay === "temp" ||
      this.overlay === "rain" ||
      this.overlay === "waves" ||
      this.overlay === "lightning" ||
      this.overlay === "pulse";
    this.overlaySphere.visible = showScalar;
    if (showScalar) {
      const gTime = src.getGrid().timeMs;
      if (gTime !== this.overlayDirtyTime || this.overlay !== this.lastOverlay || compareGrid) {
        this.redrawOverlay(src, compareGrid);
        this.overlayDirtyTime = gTime;
        this.lastOverlay = this.overlay;
      }
    }

    // 2. Filets de particules de vent (modes `wind` et `pulse`)
    const showWind = this.overlay === "wind" || this.overlay === "pulse";
    this.windLines.visible = showWind;
    if (showWind) {
      const isPulse = this.overlay === "pulse";
      const r = 1.026 + (exag * 1600) / 6371000;
      const stepScale = Math.min(0.05, Math.max(0.016, dt)) * 26.0;
      let li = 0;
      for (let i = 0; i < N_WIND; i++) {
        this.windAge[i] += 1;
        if (this.windAge[i] > 78 + (i % 35)) {
          this.respawnWind(i, false);
        }
        const lat = this.windLat[i];
        const lon = this.windLon[i];
        const s = src.sampleLite ? src.sampleLite(lat, lon) : src.sample(lat, lon);
        const spd = s.windSpeed;
        const cosL = Math.max(0.2, Math.cos(lat * D2R));
        const nLat = clamp(lat + s.v * stepScale * 0.045, -86, 86);
        let nLon = lon + (s.u * stepScale * 0.045) / cosL;
        if (nLon > 180) nLon -= 360;
        if (nLon < -180) nLon += 360;
        this.windLat[i] = nLat;
        this.windLon[i] = nLon;

        const base = i * (TAIL_SEG + 1);
        // Décaler la traîne
        for (let k = TAIL_SEG; k > 0; k--) {
          this.windHistX[base + k] = this.windHistX[base + k - 1];
          this.windHistY[base + k] = this.windHistY[base + k - 1];
          this.windHistZ[base + k] = this.windHistZ[base + k - 1];
        }
        const [dx, dy, dz] = dirFromLatLon(nLat, nLon);
        this.windHistX[base] = dx * r;
        this.windHistY[base] = dy * r;
        this.windHistZ[base] = dz * r;

        // Palette : brise cyan-argent -> jet or ambré -> ouragan corail blanc
        const kSpd = clamp(spd / 38, 0, 1);
        const fadeLife = Math.sin(clamp(this.windAge[i] / 95, 0, 1) * Math.PI);
        // En mode Pouls, on met en valeur les courants-jets et cyclones
        const amp = isPulse ? (0.28 + 0.95 * kSpd) * fadeLife : (0.42 + 0.72 * kSpd) * fadeLife;
        const boost = 1.45;
        const cr = Math.min(1.8, (0.35 + kSpd * 0.75) * amp * boost);
        const cg = Math.min(1.8, (0.86 + (kSpd < 0.6 ? kSpd * 0.25 : (1 - kSpd) * 0.3)) * amp * boost);
        const cb = Math.min(1.8, (0.98 - kSpd * 0.62) * amp * boost);

        for (let seg = 0; seg < TAIL_SEG; seg++) {
          const t0 = 1 - seg / TAIL_SEG;
          const t1 = 1 - (seg + 1) / TAIL_SEG;
          const p0 = li * 6;
          this.windLinePos[p0] = this.windHistX[base + seg];
          this.windLinePos[p0 + 1] = this.windHistY[base + seg];
          this.windLinePos[p0 + 2] = this.windHistZ[base + seg];
          this.windLinePos[p0 + 3] = this.windHistX[base + seg + 1];
          this.windLinePos[p0 + 4] = this.windHistY[base + seg + 1];
          this.windLinePos[p0 + 5] = this.windHistZ[base + seg + 1];

          this.windLineCol[p0] = cr * t0;
          this.windLineCol[p0 + 1] = cg * t0;
          this.windLineCol[p0 + 2] = cb * t0;
          this.windLineCol[p0 + 3] = cr * t1 * 0.5;
          this.windLineCol[p0 + 4] = cg * t1 * 0.5;
          this.windLineCol[p0 + 5] = cb * t1 * 0.5;
          li++;
        }
      }
      (this.windLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.windLines.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    // 3. Anneaux d'éclairs visibles en vue Foudre (ou discrètement la nuit)
    const flashes = src.getFlashes();
    const showFlashes = this.overlay === "lightning" || flashes.length > 0;
    this.flashGroup.visible = showFlashes;
    for (let i = 0; i < this.flashPool.length; i++) {
      const m = this.flashPool[i];
      const f = flashes[i];
      if (!f) {
        m.visible = false;
        continue;
      }
      const age = (realTimeSec - f.bornTime) / Math.max(0.05, f.duration);
      if (age < 0 || age > 1) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      const r = 1.022;
      m.position.set(f.dir[0] * r, f.dir[1] * r, f.dir[2] * r);
      m.lookAt(f.dir[0] * 2, f.dir[1] * 2, f.dir[2] * 2);
      const sc = (0.5 + age * 1.4) * (this.overlay === "lightning" ? 2.0 : 0.85);
      m.scale.setScalar(sc);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - age) * f.intensity * (this.overlay === "lightning" ? 0.95 : 0.45);
    }

    // 4. Précipitations rapprochées (pluie ou blizzard quand on plonge sous un grain)
    if (camDist < 0.24) {
      const camN = camPos.clone().normalize();
      const lat = Math.asin(clamp(camN.y, -1, 1)) * R2D;
      const lon = Math.atan2(camN.x, camN.z) * R2D;
      const w = src.sample(lat, lon);
      const showPrecip = w.rain > 2.2 && !w.inEye;
      this.precipPoints.visible = showPrecip;
      if (showPrecip) {
        const isSnow = w.temp < 1.2;
        const up = camN;
        const east = new THREE.Vector3(camN.z, 0, -camN.x).normalize();
        const north = new THREE.Vector3().crossVectors(up, east);
        const span = camDist * 0.45;
        const fallSpeed = isSnow ? 0.22 : 0.95;
        const baseR = 1 + (exag * 1200) / 6371000;
        const colR = isSnow ? 0.95 : 0.68;
        const colG = isSnow ? 0.97 : 0.82;
        const colB = 1.0;
        const driftE = (w.u / 35) * 0.25;
        const driftN = (w.v / 35) * 0.25;
        for (let i = 0; i < N_PRECIP; i++) {
          const ox = this.precipOffsets[i * 3];
          const oy = ((this.precipOffsets[i * 3 + 1] - realTimeSec * fallSpeed) % 1 + 1) % 1;
          const oz = this.precipOffsets[i * 3 + 2];
          const px = up.x * (baseR + oy * 0.018) + east.x * (ox * span + (1 - oy) * driftE * span) + north.x * (oz * span + (1 - oy) * driftN * span);
          const py = up.y * (baseR + oy * 0.018) + east.y * (ox * span + (1 - oy) * driftE * span) + north.y * (oz * span + (1 - oy) * driftN * span);
          const pz = up.z * (baseR + oy * 0.018) + east.z * (ox * span + (1 - oy) * driftE * span) + north.z * (oz * span + (1 - oy) * driftN * span);
          this.precipPos[i * 3] = px;
          this.precipPos[i * 3 + 1] = py;
          this.precipPos[i * 3 + 2] = pz;
          this.precipCol[i * 3] = colR;
          this.precipCol[i * 3 + 1] = colG;
          this.precipCol[i * 3 + 2] = colB;
        }
        (this.precipPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (this.precipPoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
        (this.precipPoints.material as THREE.PointsMaterial).size = isSnow ? 3.2 : 2.0;
        (this.precipPoints.material as THREE.PointsMaterial).opacity = clamp((w.rain - 2) / 14, 0.2, 0.8);
      }
    } else {
      this.precipPoints.visible = false;
    }
  }
}
