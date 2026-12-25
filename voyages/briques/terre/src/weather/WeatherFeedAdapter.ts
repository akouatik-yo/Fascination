/**
 * PRISE POUR LA VRAIE MÉTÉO (GFS NOAA, ICON DWD, Open-Meteo, imagerie satellite).
 *
 * Implémente le même contrat `WeatherGridSource` que `WeatherSim`.
 * - Accepte des grilles grossières (ex. 24×12, 36×18, 72×36), espacées de plusieurs heures
 *   (3 h, 6 h, 12 h) et incomplètes (champs absents comblés de manière physiquement cohérente
 *   et signalés dans le diagnostic).
 * - Transition entre deux échéances `t0` et `t1` par **advection par le vent** (semi-lagrangienne
 *   aller-retour), ce qui évite tout fondu linéaire mensonger où les nuages fantômes se dédoublent.
 * - Cyclones et foudre lus séparément dans l'enveloppe JSON.
 * - Aucun appel réseau par défaut, aucune clé d'accès dans le fichier.
 */
import { D2R, dirFromLatLon } from "../core/geo";
import { GRID_H, GRID_W } from "./WeatherSim";
import type {
  CycloneStage,
  LightningFlash,
  StormSystem,
  WeatherGrid,
  WeatherGridSource,
  WeatherSample,
  WeatherSourceMeta,
  WeatherStatus,
} from "./types";

const N_CELLS = GRID_W * GRID_H;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

export interface RawWeatherFrame {
  time: string | number; // ISO UTC ou epoch ms/sec
  u?: number[];
  v?: number[];
  pressure?: number[];
  temp?: number[];
  humidity?: number[];
  cloudLow?: number[];
  cloudHigh?: number[];
  rain?: number[];
  snow?: number[];
  dust?: number[];
  fog?: number[];
  waves?: number[];
}

export interface RawWeatherBundle {
  format?: string;
  model?: string;
  status?: WeatherStatus;
  width: number;
  height: number;
  frames: RawWeatherFrame[];
  cyclones?: {
    id: string;
    name: string;
    tropical?: boolean;
    points: { time: string | number; lat: number; lon: number; pressureHpa: number; maxWindMs: number; rMaxKm?: number }[];
  }[];
  lightning?: { time: string | number; lat: number; lon: number; intensity?: number }[];
}

export interface WeatherFeedDiag {
  model: string;
  srcWidth: number;
  srcHeight: number;
  frameCount: number;
  stepHours: number;
  missingFields: string[];
  cycloneCount: number;
  lightningCount: number;
  timeStart: number;
  timeEnd: number;
}

interface NormalizedFrame {
  timeMs: number;
  u: Float32Array;
  v: Float32Array;
  pressure: Float32Array;
  temp: Float32Array;
  humidity: Float32Array;
  cloudLow: Float32Array;
  cloudHigh: Float32Array;
  rain: Float32Array;
  snow: Float32Array;
  dust: Float32Array;
  fog: Float32Array;
  waves: Float32Array;
}

function parseTimeMs(t: string | number): number {
  if (typeof t === "number") return t < 1e12 ? t * 1000 : t;
  const ms = Date.parse(t);
  return Number.isFinite(ms) ? ms : Date.now();
}

/** Rééchantillonne bilinéairement une grille grossière (sw×sh) vers la grille d'affichage (GRID_W×GRID_H). */
function upsample(src: number[], sw: number, sh: number): Float32Array {
  const out = new Float32Array(N_CELLS);
  for (let j = 0; j < GRID_H; j++) {
    const fy = clamp(((j + 0.5) / GRID_H) * sh - 0.5, 0, sh - 1.0001);
    const j0 = fy | 0;
    const j1 = Math.min(sh - 1, j0 + 1);
    const ty = fy - j0;
    for (let i = 0; i < GRID_W; i++) {
      const fx = ((((i + 0.5) / GRID_W) * sw - 0.5) % sw + sw) % sw;
      const i0 = fx | 0;
      const i1 = (i0 + 1) % sw;
      const tx = fx - i0;
      const a = (src[j0 * sw + i0] ?? 0) * (1 - tx) + (src[j0 * sw + i1] ?? 0) * tx;
      const b = (src[j1 * sw + i0] ?? 0) * (1 - tx) + (src[j1 * sw + i1] ?? 0) * tx;
      out[j * GRID_W + i] = a * (1 - ty) + b * ty;
    }
  }
  return out;
}

function sampleBil(arr: Float32Array, lat: number, lon: number): number {
  const fy = clamp(((90 - lat) / 180) * GRID_H - 0.5, 0, GRID_H - 1.0001);
  const fx = ((((lon + 180) / 360) * GRID_W - 0.5) % GRID_W + GRID_W) % GRID_W;
  const j0 = fy | 0;
  const j1 = Math.min(GRID_H - 1, j0 + 1);
  const i0 = fx | 0;
  const i1 = (i0 + 1) % GRID_W;
  const ty = fy - j0;
  const tx = fx - i0;
  const a = arr[j0 * GRID_W + i0] * (1 - tx) + arr[j0 * GRID_W + i1] * tx;
  const b = arr[j1 * GRID_W + i0] * (1 - tx) + arr[j1 * GRID_W + i1] * tx;
  return a * (1 - ty) + b * ty;
}

export class WeatherFeedAdapter implements WeatherGridSource {
  private frames: NormalizedFrame[] = [];
  private rawCyclones: NonNullable<RawWeatherBundle["cyclones"]> = [];
  private rawLightning: NonNullable<RawWeatherBundle["lightning"]> = [];
  private activeStorms: StormSystem[] = [];
  private activeFlashes: LightningFlash[] = [];
  private status: WeatherStatus = "recorded";
  private modelLabel = "Grille GFS / ICON (exemple fabriqué)";
  loopReplay = true;
  diag: WeatherFeedDiag | null = null;

  private grid: WeatherGrid = {
    width: GRID_W,
    height: GRID_H,
    timeMs: Date.now(),
    u: new Float32Array(N_CELLS),
    v: new Float32Array(N_CELLS),
    pressure: new Float32Array(N_CELLS),
    temp: new Float32Array(N_CELLS),
    humidity: new Float32Array(N_CELLS),
    cloudLow: new Float32Array(N_CELLS),
    cloudHigh: new Float32Array(N_CELLS),
    rain: new Float32Array(N_CELLS),
    snow: new Float32Array(N_CELLS),
    dust: new Float32Array(N_CELLS),
    fog: new Float32Array(N_CELLS),
    waves: new Float32Array(N_CELLS),
  };

  loadBundle(raw: unknown): WeatherFeedDiag {
    const b = raw as RawWeatherBundle;
    if (!b || !Array.isArray(b.frames) || !b.frames.length || !b.width || !b.height) {
      throw new Error("Grille météo JSON invalide (width, height et frames requis).");
    }
    this.status = b.status ?? "recorded";
    this.modelLabel = b.model || "Grille ouverte (GFS/ICON)";
    const missing = new Set<string>();
    const sw = b.width;
    const sh = b.height;

    this.frames = b.frames
      .map((f) => {
        const timeMs = parseTimeMs(f.time);
        const has = (arr?: number[]) => Array.isArray(arr) && arr.length === sw * sh;
        const u = has(f.u) ? upsample(f.u!, sw, sh) : (missing.add("u"), new Float32Array(N_CELLS));
        const v = has(f.v) ? upsample(f.v!, sw, sh) : (missing.add("v"), new Float32Array(N_CELLS));
        const pressure = has(f.pressure)
          ? upsample(f.pressure!, sw, sh)
          : (missing.add("pressure"), new Float32Array(N_CELLS).fill(1013.2));
        const temp = has(f.temp)
          ? upsample(f.temp!, sw, sh)
          : (missing.add("temp"),
            Float32Array.from({ length: N_CELLS }, (_, k) => {
              const lat = 90 - ((Math.floor(k / GRID_W) + 0.5) / GRID_H) * 180;
              return 27 * Math.cos(lat * D2R) - 4;
            }));
        const cloudLow = has(f.cloudLow) ? upsample(f.cloudLow!, sw, sh) : (missing.add("cloudLow"), new Float32Array(N_CELLS));
        const humidity = has(f.humidity)
          ? upsample(f.humidity!, sw, sh)
          : (missing.add("humidity"), Float32Array.from(cloudLow, (c) => clamp(0.35 + c * 0.6, 0.1, 0.98)));
        const cloudHigh = has(f.cloudHigh)
          ? upsample(f.cloudHigh!, sw, sh)
          : (missing.add("cloudHigh"), Float32Array.from(cloudLow, (c) => clamp(c * 0.65, 0, 0.9)));
        const rain = has(f.rain)
          ? upsample(f.rain!, sw, sh)
          : (missing.add("rain"), Float32Array.from(cloudLow, (c) => (c > 0.58 ? Math.pow((c - 0.58) / 0.42, 1.8) * 18 : 0)));
        const snow = has(f.snow)
          ? upsample(f.snow!, sw, sh)
          : (missing.add("snow"), Float32Array.from(temp, (t, k) => (t < 0 && rain[k] > 0.4 ? 0.5 : 0)));
        const dust = has(f.dust) ? upsample(f.dust!, sw, sh) : (missing.add("dust"), new Float32Array(N_CELLS));
        const fog = has(f.fog) ? upsample(f.fog!, sw, sh) : (missing.add("fog"), new Float32Array(N_CELLS));
        const waves = has(f.waves)
          ? upsample(f.waves!, sw, sh)
          : (missing.add("waves"),
            Float32Array.from(u, (ux, k) => clamp(0.4 + Math.pow(Math.hypot(ux, v[k]) / 7.5, 1.8), 0.2, 14)));
        return { timeMs, u, v, pressure, temp, humidity, cloudLow, cloudHigh, rain, snow, dust, fog, waves };
      })
      .sort((a, c) => a.timeMs - c.timeMs);

    this.rawCyclones = b.cyclones ?? [];
    this.rawLightning = b.lightning ?? [];

    const stepH =
      this.frames.length >= 2 ? Math.round((this.frames[1].timeMs - this.frames[0].timeMs) / 3600000) : 0;
    this.diag = {
      model: this.modelLabel,
      srcWidth: sw,
      srcHeight: sh,
      frameCount: this.frames.length,
      stepHours: stepH,
      missingFields: [...missing],
      cycloneCount: this.rawCyclones.length,
      lightningCount: this.rawLightning.length,
      timeStart: this.frames[0].timeMs,
      timeEnd: this.frames[this.frames.length - 1].timeMs,
    };
    this.update(this.frames[0].timeMs, 0);
    return this.diag;
  }

  private effectiveTime(simMs: number) {
    if (!this.frames.length) return simMs;
    const t0 = this.frames[0].timeMs;
    const t1 = this.frames[this.frames.length - 1].timeMs;
    if (!this.loopReplay || t1 <= t0) return clamp(simMs, t0, t1);
    const span = t1 - t0;
    return t0 + (((simMs - t0) % span + span) % span);
  }

  /**
   * Interpole entre `A` (t0) et `B` (t1) par advection symétrique le long du vent moyen :
   * les masses nuageuses et la pluie se déplacent réellement au lieu de faire un fondu fantôme.
   */
  update(simMs: number, realTimeSec: number) {
    if (!this.frames.length) return;
    const t = this.effectiveTime(simMs);
    let idx = 0;
    while (idx + 1 < this.frames.length && this.frames[idx + 1].timeMs < t) idx++;
    const A = this.frames[idx];
    const B = this.frames[Math.min(this.frames.length - 1, idx + 1)];
    const dtMs = Math.max(1, B.timeMs - A.timeMs);
    const alpha = clamp((t - A.timeMs) / dtMs, 0, 1);
    const dtHours = Math.min(8, dtMs / 3600000);
    const g = this.grid;
    g.timeMs = t;

    for (let j = 0; j < GRID_H; j++) {
      const lat = 90 - ((j + 0.5) / GRID_H) * 180;
      const cosL = Math.max(0.15, Math.cos(lat * D2R));
      for (let i = 0; i < GRID_W; i++) {
        const lon = -180 + ((i + 0.5) / GRID_W) * 360;
        const k = j * GRID_W + i;
        // Vent et pression/température : interpolation directe puis transport des traceurs
        const um = A.u[k] * (1 - alpha) + B.u[k] * alpha;
        const vm = A.v[k] * (1 - alpha) + B.v[k] * alpha;
        g.u[k] = um;
        g.v[k] = vm;
        g.pressure[k] = A.pressure[k] * (1 - alpha) + B.pressure[k] * alpha;
        g.temp[k] = A.temp[k] * (1 - alpha) + B.temp[k] * alpha;
        g.waves[k] = A.waves[k] * (1 - alpha) + B.waves[k] * alpha;
        g.snow[k] = A.snow[k] * (1 - alpha) + B.snow[k] * alpha;

        // Advection symétrique (t0 -> +alpha·dt, t1 -> -(1-alpha)·dt) : évite tout fondu fantôme !
        const dLatA = (vm * 3.6 * alpha * dtHours * 0.55) / 111.32;
        const dLonA = (um * 3.6 * alpha * dtHours * 0.55) / (111.32 * cosL);
        const latA = clamp(lat - dLatA, -89, 89);
        const lonA = wrapLon(lon - dLonA);

        const dLatB = (vm * 3.6 * (1 - alpha) * dtHours * 0.55) / 111.32;
        const dLonB = (um * 3.6 * (1 - alpha) * dtHours * 0.55) / (111.32 * cosL);
        const latB = clamp(lat + dLatB, -89, 89);
        const lonB = wrapLon(lon + dLonB);

        const w0 = 1 - alpha;
        const w1 = alpha;
        g.humidity[k] = sampleBil(A.humidity, latA, lonA) * w0 + sampleBil(B.humidity, latB, lonB) * w1;
        g.cloudLow[k] = sampleBil(A.cloudLow, latA, lonA) * w0 + sampleBil(B.cloudLow, latB, lonB) * w1;
        g.cloudHigh[k] = sampleBil(A.cloudHigh, latA, lonA) * w0 + sampleBil(B.cloudHigh, latB, lonB) * w1;
        g.rain[k] = sampleBil(A.rain, latA, lonA) * w0 + sampleBil(B.rain, latB, lonB) * w1;
        g.dust[k] = sampleBil(A.dust, latA, lonA) * w0 + sampleBil(B.dust, latB, lonB) * w1;
        g.fog[k] = sampleBil(A.fog, latA, lonA) * w0 + sampleBil(B.fog, latB, lonB) * w1;
      }
    }

    // Cyclones fournis séparément : interpolation de trajectoire
    this.activeStorms = [];
    for (const c of this.rawCyclones) {
      if (!c.points.length) continue;
      const pts = c.points.map((p) => ({ ...p, ms: parseTimeMs(p.time) })).sort((a, b) => a.ms - b.ms);
      let pi = 0;
      while (pi + 1 < pts.length && pts[pi + 1].ms < t) pi++;
      const p0 = pts[pi];
      const p1 = pts[Math.min(pts.length - 1, pi + 1)];
      const u = p1.ms > p0.ms ? clamp((t - p0.ms) / (p1.ms - p0.ms), 0, 1) : 0;
      const lat = p0.lat + (p1.lat - p0.lat) * u;
      let dl = p1.lon - p0.lon;
      if (dl > 180) dl -= 360;
      if (dl < -180) dl += 360;
      const lon = wrapLon(p0.lon + dl * u);
      const maxW = p0.maxWindMs + (p1.maxWindMs - p0.maxWindMs) * u;
      const pres = p0.pressureHpa + (p1.pressureHpa - p0.pressureHpa) * u;
      const stage: CycloneStage = maxW > 58 ? "cat4" : maxW > 43 ? "cat2" : maxW > 33 ? "cat1" : "storm";
      this.activeStorms.push({
        id: c.id,
        name: c.name,
        lat,
        lon,
        dir: dirFromLatLon(lat, lon),
        pressureHpa: pres,
        maxWindMs: maxW,
        rMaxKm: p0.rMaxKm ?? 48,
        hollandB: 1.5,
        radiusKm: 650,
        tropical: c.tropical !== false,
        hemi: lat >= 0 ? 1 : -1,
        stage,
        ageHours: Math.max(0, (t - pts[0].ms) / 3600000),
        sstC: 29,
        overLand: false,
        track: pts.map((p) => [p.lat, p.lon]),
      });
    }

    // Foudre fournie séparément : éclairs actifs autour de l'instant t
    this.activeFlashes = [];
    for (const l of this.rawLightning) {
      const lm = parseTimeMs(l.time);
      if (Math.abs(lm - t) < 3600_000 * 1.5) {
        // clignotement espacé et doux
        const pulse = Math.sin(realTimeSec * 2.1 + l.lat * 3 + l.lon) > 0.88;
        if (pulse) {
          this.activeFlashes.push({
            lat: l.lat,
            lon: l.lon,
            dir: dirFromLatLon(l.lat, l.lon),
            intensity: l.intensity ?? 0.7,
            bornTime: realTimeSec,
            duration: 0.3,
          });
        }
      }
    }
  }

  getMeta(): WeatherSourceMeta {
    return {
      id: "weather-feed",
      label: this.modelLabel,
      status: this.status,
      dataTimeMs: this.grid.timeMs,
      note: this.diag
        ? `Grille ${this.diag.srcWidth}×${this.diag.srcHeight} · pas ${this.diag.stepHours} h · advection sans fondu`
        : "Grille météo externe",
    };
  }

  getGrid(): WeatherGrid {
    return this.grid;
  }

  getStorms(): StormSystem[] {
    return this.activeStorms;
  }

  getFlashes(): LightningFlash[] {
    return this.activeFlashes;
  }

  sample(lat: number, lon: number): WeatherSample {
    const g = this.grid;
    const u = sampleBil(g.u, lat, lon);
    const v = sampleBil(g.v, lat, lon);
    return {
      u,
      v,
      windSpeed: Math.hypot(u, v),
      pressure: sampleBil(g.pressure, lat, lon),
      temp: sampleBil(g.temp, lat, lon),
      humidity: sampleBil(g.humidity, lat, lon),
      cloudLow: sampleBil(g.cloudLow, lat, lon),
      cloudHigh: sampleBil(g.cloudHigh, lat, lon),
      rain: sampleBil(g.rain, lat, lon),
      snow: sampleBil(g.snow, lat, lon),
      dust: sampleBil(g.dust, lat, lon),
      fog: sampleBil(g.fog, lat, lon),
      waves: sampleBil(g.waves, lat, lon),
      inEye: false,
    };
  }
}
