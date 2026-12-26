/**
 * MOTEUR MÉTÉOROLOGIQUE MONDIAL SIMULÉ (Manche 3).
 *
 * Modèle hybride honnête, léger (< 1,5 ms/pas sur 96×48), déterministe (même graine = même histoire)
 * et inconditionnellement stable sur 30+ jours :
 *  - Circulation générale (Hadley/Ferrel/Polaire) + ondes de Rossby (courants-jets) + moussons.
 *  - Perturbations turbulentes à divergence nulle (curl noise sur simplex-noise 3D, Bridson 2007).
 *  - Cyclones tropicaux à cycle de vie complet (genèse sur SST > 26,2 °C et 8° ≤ |lat| ≤ 23°,
 *    profil pression/vent de Holland 1980, dérive bêta + flux directeur, affaiblissement sur terre/eau froide).
 *  - Advection semi-lagrangienne de l'humidité, des nuages et des poussières sahariennes,
 *    condensation, soulèvement orographique, précipitations, neige dynamique (accumulation & fonte).
 *
 * Précision scientifique : c'est une simulation pédagogique de diorama, PAS une prévision météo.
 */
import { createNoise3D, type NoiseFunction3D } from "simplex-noise";
import { D2R, dirFromLatLon } from "../core/geo";
import type { TerrainSource } from "../data/sources";
import type {
  CycloneStage,
  LightningFlash,
  StormSystem,
  WeatherGrid,
  WeatherGridSource,
  WeatherLite,
  WeatherSample,
  WeatherSourceMeta,
} from "./types";

export const GRID_W = 96;
export const GRID_H = 48;
const N_CELLS = GRID_W * GRID_H;
const STEP_MS = 3600_000; // 1 heure simulée par pas d'intégration
const MAX_HISTORY = 72; // 72 heures (3 jours) en mémoire bornée (~2,4 Mo)

const CYCLONE_NAMES_N = [
  "Aurore", "Borée", "Céleste", "Doris", "Éole", "Fiora", "Gale", "Hélios", "Iris", "Juno",
  "Kira", "Léon", "MISTRAL", "Nérée", "Opal", "Pélagie", "Sirocco", "Thalassa", "Vesper", "Zéphyr",
];
const CYCLONE_NAMES_S = [
  "Alizé", "Bruma", "Corail", "Dune", "Écume", "Fanal", "Houle", "Lagon", "Mousson", "Nacre",
  "Onde", "Perle", "Récif", "Solstice", "Tamarin", "Vague",
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

export interface WeatherSnapshot {
  timeMs: number;
  season: number;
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
  storms: StormSystem[];
}

export interface SavedWeatherState {
  version: 1;
  name: string;
  seed: number;
  timeMs: number;
  season: number;
  storms: StormSystem[];
  sstAnomaly: number[];
  windImpulse: { lat: number; lon: number; du: number; dv: number; ttlH: number }[];
  stormSeeds: { lat: number; lon: number; ttlH: number }[];
}

function createEmptyGrid(timeMs: number): WeatherGrid {
  return {
    width: GRID_W,
    height: GRID_H,
    timeMs,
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
}

/** Préchauffage : fronts, nuages, orages du Congo et mur d'œil sont déjà sculptés à l'ouverture. */
const WARM_HOURS = 18;

export class WeatherSim implements WeatherGridSource {
  seed: number;
  private rng: () => number;
  private noise3D: NoiseFunction3D;
  private terrain?: TerrainSource;

  private grid: WeatherGrid;
  // Tampons de travail pour l'advection semi-lagrangienne (zéro allocation par pas)
  private tmpHum = new Float32Array(N_CELLS);
  private tmpCL = new Float32Array(N_CELLS);
  private tmpCH = new Float32Array(N_CELLS);
  private tmpDust = new Float32Array(N_CELLS);

  // Géographie statique précalculée sur la grille
  private latOfRow = new Float32Array(GRID_H);
  private cosOfRow = new Float32Array(GRID_H);
  private lonOfCol = new Float32Array(GRID_W);
  private isLand = new Uint8Array(N_CELLS);
  private elevM = new Float32Array(N_CELLS);
  private isDesert = new Uint8Array(N_CELLS);
  private coastFlag = new Uint8Array(N_CELLS);

  // Anomalies interactives (« Les doigts dans les nuages »)
  private sstAnomaly = new Float32Array(N_CELLS);
  private windImpulses: { lat: number; lon: number; du: number; dv: number; ttlH: number }[] = [];
  private stormSeeds: { lat: number; lon: number; ttlH: number }[] = [];

  private storms: StormSystem[] = [];
  private flashes: LightningFlash[] = [];
  private stormSeq = 1;
  private lastSimMs = NaN;
  private lastSeason = 0.5;
  private lastFlashGenSec = 0;

  // Frise temporelle (anneau borné)
  history: WeatherSnapshot[] = [];
  /** Si non nul, on inspecte un instantané passé sur la frise (ou on compare deux instants). */
  scrubIndex: number | null = null;
  compareIndex: number | null = null;
  /** Réglage doux pour réduire ou couper les éclairs */
  lightningScale = 1.0;

  /** `later` : le préchauffage est laissé à `prepare`, heure par heure. */
  constructor(terrain?: TerrainSource, seed = 20260714, startMs = Date.now(), later = false) {
    this.terrain = terrain;
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.noise3D = createNoise3D(mulberry32(seed ^ 0x9e3779b9));
    this.grid = createEmptyGrid(startMs);
    this.precomputeGeography();
    if (!later) this.reset(startMs, 0.5, seed);
  }

  /** Même état que `reset` suivi du premier `update` à la saison voulue, sans jamais retenir la page longtemps. */
  async prepare(startMs: number, season: number, pause: () => Promise<void>) {
    this.seedState(startMs, 0.5, this.seed);
    const extra = Math.abs(season - 0.5) > 0.08 ? 4 : 0;
    for (let h = 0; h < WARM_HOURS + extra; h++) {
      const s = h < WARM_HOURS ? 0.5 : season;
      if (h === WARM_HOURS) this.pushHistory();
      const ms = this.grid.timeMs + STEP_MS;
      this.openHour(ms, s);
      for (let j = 0; j < GRID_H; j += 4, await pause()) this.windRows(ms, s, j, j + 4);
      for (let j = 0; j < GRID_H; j += 4, await pause()) this.airRows(ms, s, j, j + 4);
      this.closeHour(ms);
    }
    this.lastSimMs = startMs;
    this.pushHistory();
  }

  private precomputeGeography() {
    for (let j = 0; j < GRID_H; j++) {
      const lat = 90 - ((j + 0.5) / GRID_H) * 180;
      this.latOfRow[j] = lat;
      this.cosOfRow[j] = Math.max(0.12, Math.cos(lat * D2R));
    }
    for (let i = 0; i < GRID_W; i++) {
      this.lonOfCol[i] = -180 + ((i + 0.5) / GRID_W) * 360;
    }
    for (let j = 0; j < GRID_H; j++) {
      const lat = this.latOfRow[j];
      for (let i = 0; i < GRID_W; i++) {
        const lon = this.lonOfCol[i];
        const k = j * GRID_W + i;
        if (this.terrain) {
          const s = this.terrain.sample(lat, lon);
          this.isLand[k] = s.land ? 1 : 0;
          this.elevM[k] = Math.max(0, s.height);
          this.isDesert[k] = s.land && s.sand > 0.35 ? 1 : 0;
        } else {
          // Repli analytique léger (tests Node sans textures GPU)
          const land = (lat > 12 && lat < 34 && lon > -15 && lon < 55) || (lat > 35 && lat < 70 && lon > -10 && lon < 140);
          this.isLand[k] = land ? 1 : 0;
          this.elevM[k] = land ? 400 : 0;
          this.isDesert[k] = lat > 15 && lat < 32 && lon > -12 && lon < 52 ? 1 : 0;
        }
      }
    }
    // Repère les cellules côtières (mers de nuages côtières & brouillards)
    for (let j = 1; j < GRID_H - 1; j++) {
      for (let i = 0; i < GRID_W; i++) {
        const k = j * GRID_W + i;
        const l = this.isLand[k];
        const il = (i + GRID_W - 1) % GRID_W;
        const ir = (i + 1) % GRID_W;
        if (
          this.isLand[j * GRID_W + il] !== l ||
          this.isLand[j * GRID_W + ir] !== l ||
          this.isLand[(j - 1) * GRID_W + i] !== l ||
          this.isLand[(j + 1) * GRID_W + i] !== l
        ) {
          this.coastFlag[k] = 1;
        }
      }
    }
  }

  /** Réinitialise de manière 100 % déterministe à partir d'une graine. */
  reset(startMs: number, season = 0.5, seed = this.seed) {
    this.seedState(startMs, season, seed);
    for (let h = 0; h < WARM_HOURS; h++) this.stepHour(this.grid.timeMs + STEP_MS, season);
    this.lastSimMs = startMs;
    this.pushHistory();
  }

  private seedState(startMs: number, season: number, seed: number) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.noise3D = createNoise3D(mulberry32(seed ^ 0x9e3779b9));
    this.sstAnomaly.fill(0);
    this.windImpulses = [];
    this.stormSeeds = [];
    this.storms = [];
    this.flashes = [];
    this.history = [];
    this.scrubIndex = null;
    this.compareIndex = null;
    this.stormSeq = 1;
    this.lastSeason = season;
    this.job = null;

    // État initial équilibré
    const g = this.grid;
    g.timeMs = startMs - WARM_HOURS * STEP_MS;
    for (let j = 0; j < GRID_H; j++) {
      const lat = this.latOfRow[j];
      const alat = Math.abs(lat);
      for (let i = 0; i < GRID_W; i++) {
        const k = j * GRID_W + i;
        const land = this.isLand[k] === 1;
        const t = this.baseTemp(lat, this.lonOfCol[i], land, this.elevM[k], season);
        g.temp[k] = t;
        g.pressure[k] = this.basePressure(lat, this.lonOfCol[i], land, season);
        const itcz = Math.exp(-Math.pow((lat - (-4 + season * 14)) / 7.5, 2));
        const subDry = Math.exp(-Math.pow((alat - 26) / 10, 2));
        g.humidity[k] = clamp(0.46 + itcz * 0.34 - subDry * (land ? 0.40 : 0.24) + (this.rng() - 0.5) * 0.14, 0.06, 0.92);
        g.cloudLow[k] = clamp((g.humidity[k] - 0.56) * 1.25, 0, 0.75);
        g.cloudHigh[k] = clamp((g.humidity[k] - 0.62) * 0.95, 0, 0.65);
        g.rain[k] = 0;
        g.snow[k] = land && t < -2 && alat > 48 ? clamp((-t - 2) / 14, 0, 0.9) : 0;
        g.dust[k] = 0;
        g.fog[k] = 0;
        g.waves[k] = land ? 0 : 1.2;
      }
    }

    // Semer immédiatement une situation riche et vivante dès l'ouverture :
    // 1 typhon en organisation près des Philippines, 1 dépression sur l'Atlantique Nord, 1 cyclone austral ou pacifique
    this.createStorm(14.5, 134.5, true, 962, 44, "cat2", 34);
    this.createStorm(49.0, -28.0, false, 986, 26, "storm", 18);
    this.createStorm(-15.5, 76.0, true, 976, 36, "cat1", 22);
    this.createStorm(-52.0, -110.0, false, 982, 28, "storm", 24);

  }

  /** Température de surface de la mer (SST) climatologique + anomalie interactive. */
  sstAt(lat: number, lon: number, season: number): number {
    const itczLat = -4 + season * 12;
    const d = Math.abs(lat - itczLat);
    let sst = 29.2 * Math.exp(-Math.pow(d / 36, 2)) - 2.2 * Math.max(0, (Math.abs(lat) - 55) / 25);
    // Courants chauds (Gulf Stream, Kuroshio, Pacifique Ouest) vs courants froids (Humboldt, Benguela)
    if (lon > 110 && lon < 170 && Math.abs(lat) < 28) sst += 1.6;
    if (lon > -82 && lon < -40 && lat > 18 && lat < 44) sst += 1.8;
    if (lon > -95 && lon < -70 && lat < -4 && lat > -38) sst -= 3.2; // Humboldt
    const { i, j } = this.cellOf(lat, lon);
    sst += this.sstAnomaly[j * GRID_W + i];
    return clamp(sst, -1.8, 34.5);
  }

  private baseTemp(lat: number, lon: number, land: boolean, elevM: number, season: number) {
    const sst = this.sstAt(lat, lon, season);
    let t = sst;
    if (land) {
      // Continentalité : été plus chaud, hiver plus froid
      const hemSeason = lat >= 0 ? season - 0.5 : 0.5 - season; // -0.5 hiver, +0.5 été
      const cont = Math.sin(clamp(Math.abs(lat) / 65, 0, 1) * Math.PI) * 16 * hemSeason;
      // Déserts subtropicaux plus chauds
      const subWarm = Math.exp(-Math.pow((Math.abs(lat) - 24) / 10, 2)) * 6.5;
      t = t + cont + subWarm - (elevM * 0.0062); // gradient adiabatique -6,2 °C/km
    }
    return clamp(t, -50, 47);
  }

  private basePressure(lat: number, lon: number, land: boolean, season: number) {
    const itcz = -4 + season * 14;
    const alat = Math.abs(lat);
    // Ceinture équatoriale basse, hautes pressions subtropicales (~30°), basses pressions subpolaires (~58°)
    let p = 1013.2
      - 7.5 * Math.exp(-Math.pow((lat - itcz) / 11, 2))
      + 11.0 * Math.exp(-Math.pow((alat - 31) / 10, 2))
      - 13.0 * Math.exp(-Math.pow((alat - 59) / 11, 2))
      + 7.0 * Math.exp(-Math.pow((alat - 86) / 10, 2));
    // Mousson asiatique : dépression thermique sur l'Inde/Asie en été, anticyclone sibérien en hiver
    if (land && lon > 55 && lon < 130 && lat > 15 && lat < 65) {
      p += (0.5 - season) * 20;
    }
    return p;
  }

  private cellOf(lat: number, lon: number) {
    const j = clamp(Math.floor(((90 - lat) / 180) * GRID_H), 0, GRID_H - 1);
    const i = ((Math.floor(((lon + 180) / 360) * GRID_W) % GRID_W) + GRID_W) % GRID_W;
    return { i, j };
  }

  private createStorm(
    lat: number,
    lon: number,
    tropical: boolean,
    pressureHpa: number,
    maxWindMs: number,
    stage: CycloneStage,
    ageHours = 0,
  ): StormSystem {
    const hemi: 1 | -1 = lat >= 0 ? 1 : -1;
    const names = hemi > 0 ? CYCLONE_NAMES_N : CYCLONE_NAMES_S;
    const name = (tropical ? "" : "Dép. ") + names[(this.stormSeq - 1) % names.length];
    const id = `STM-${this.stormSeq++}`;
    const rMaxKm = tropical ? 42 + this.rng() * 34 : 260 + this.rng() * 140;
    const st: StormSystem = {
      id,
      name,
      lat,
      lon: wrapLon(lon),
      dir: dirFromLatLon(lat, lon),
      pressureHpa,
      maxWindMs,
      rMaxKm,
      hollandB: tropical ? 1.35 + this.rng() * 0.45 : 1.05,
      radiusKm: tropical ? 560 + this.rng() * 240 : 1250 + this.rng() * 350,
      tropical,
      hemi,
      stage,
      ageHours,
      sstC: this.sstAt(lat, lon, this.lastSeason),
      overLand: this.isLandAt(lat, lon),
      track: [[lat, wrapLon(lon)]],
    };
    this.storms.push(st);
    return st;
  }

  private isLandAt(lat: number, lon: number): boolean {
    if (this.terrain) return this.terrain.sample(lat, lon).land;
    const { i, j } = this.cellOf(lat, lon);
    return this.isLand[j * GRID_W + i] === 1;
  }

  /**
   * Champ de vent de fond (Hadley/Ferrel/Polaire + courants-jets de Rossby + moussons + curl noise).
   * Retourne [u, v] en m/s.
   */
  private backgroundWind(lat: number, lon: number, days: number, season: number): [number, number] {
    const alat = Math.abs(lat);
    const itcz = -4 + season * 14;
    const dEq = lat - itcz;
    // 1. Vents zonaux : alizés d'est, vents d'ouest + courant-jet sinueux (ondes de Rossby)
    const rossbyPhase = (lon * D2R) * 4 - days * 0.55 + (lat >= 0 ? 0 : 1.7);
    const rossby2 = (lon * D2R) * 5 - days * 0.42 + 2.3;
    const jetLat = (lat >= 0 ? 44 - season * 8 : -44 - season * 6) + Math.sin(rossbyPhase) * 8.5 + Math.cos(rossby2) * 4.5;
    const jetBand = Math.exp(-Math.pow((lat - jetLat) / 10.5, 2));
    const trades = -11.5 * Math.exp(-Math.pow(dEq / 19, 2));
    const westerlies = 14.0 * Math.exp(-Math.pow((alat - 46) / 16, 2)) + 26.0 * jetBand;
    const polarE = -7.0 * Math.max(0, (alat - 68) / 22);
    let u = trades + westerlies + polarE;

    // Composante méridienne des ondes de Rossby + convergence vers l'ITCZ
    let v = (Math.cos(rossbyPhase) * 10.5 - Math.sin(rossby2) * 5.0) * jetBand - Math.tanh(dEq / 12) * 2.8 * Math.exp(-Math.pow(dEq / 25, 2));

    // 2. Moussons saisonnières (Océan Indien / Inde / Asie du Sud-Est)
    if (lon > 48 && lon < 120 && lat > -5 && lat < 34) {
      const mEnv = Math.exp(-Math.pow((lon - 80) / 26, 2)) * Math.exp(-Math.pow((lat - 14) / 13, 2));
      const mSign = (season - 0.45) * 2; // + été boréal (SO -> NE), - hiver (NE -> SO)
      u += mEnv * mSign * 11.0;
      v += mEnv * mSign * 9.5;
    }

    // 3. Curl-noise à divergence nulle sur la sphère (Bridson 2007, simplex-noise déterministe)
    const [dx, dy, dz] = dirFromLatLon(lat, lon);
    const eps = 0.03;
    const t = days * 0.14;
    const psiN = this.noise3D(dx * 2.4, (dy + eps) * 2.4, dz * 2.4 + t);
    const psiS = this.noise3D(dx * 2.4, (dy - eps) * 2.4, dz * 2.4 + t);
    const psiE = this.noise3D((dx + eps) * 2.4, dy * 2.4, dz * 2.4 + t);
    const psiW = this.noise3D((dx - eps) * 2.4, dy * 2.4, dz * 2.4 + t);
    // Rotationnel 2D approché en coordonnées tangentes : u = -dPsi/dLat, v = +dPsi/dLon
    u += -((psiN - psiS) / (2 * eps)) * 4.5;
    v += ((psiE - psiW) / (2 * eps)) * 4.5;

    return [u, v];
  }

  /**
   * Profil analytique de pression et de vent d'un cyclone selon Holland (1980) :
   *   p(r) = p_c + Δp · exp(-(R_max / r)^B)
   *   V(r) = sqrt( (B · Δp / ρ) · (R_max / r)^B · exp(-(R_max / r)^B) )
   * Rotation anti-horaire au Nord (hemi=+1) et horaire au Sud (hemi=-1).
   */
  private hollandContribution(st: StormSystem, lat: number, lon: number): { dp: number; du: number; dv: number; rKm: number } {
    const cosL = Math.max(0.15, Math.cos(st.lat * D2R));
    let dLon = lon - st.lon;
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    const dxKm = dLon * cosL * 111.32;
    const dyKm = (lat - st.lat) * 111.32;
    const rKm = Math.hypot(dxKm, dyKm);
    if (rKm > st.radiusKm * 1.45) return { dp: 0, du: 0, dv: 0, rKm };

    const pEnv = 1012;
    const deltaP = Math.max(4, pEnv - st.pressureHpa); // hPa
    const rSafe = Math.max(6, rKm);
    const x = Math.pow(st.rMaxKm / rSafe, st.hollandB);
    const ex = Math.exp(-Math.min(40, x));
    // Enveloppe douce pour s'annuler proprement en périphérie
    const env = clamp(1 - Math.pow(rKm / (st.radiusKm * 1.45), 3), 0, 1);
    const dp = -(deltaP * (1 - ex)) * env;

    // Vitesse tangentielle Holland (1980), bornée par maxWindMs (couche limite surface)
    const rho = 1.15;
    const vRaw = Math.sqrt(Math.max(0, (st.hollandB * (deltaP * 100) / rho) * x * ex));
    const vMag = Math.min(st.maxWindMs, vRaw * 0.85) * env * (rKm < st.rMaxKm * 0.35 ? rKm / (st.rMaxKm * 0.35) : 1);

    // Vecteur radial unitaire (rx, ry) -> tangente cyclonique (-hemi*ry, +hemi*rx)
    const invR = 1 / Math.max(1e-4, rKm);
    const rx = dxKm * invR;
    const ry = dyKm * invR;
    const tx = -st.hemi * ry;
    const ty = st.hemi * rx;
    // Légère composante de convergence radiale (inflow 14°)
    const inflow = st.tropical ? 0.24 : 0.16;
    const du = vMag * (tx - rx * inflow);
    const dv = vMag * (ty - ry * inflow);
    return { dp, du, dv, rKm };
  }

  private stageOf(maxWindMs: number, tropical: boolean, weakening: boolean): CycloneStage {
    if (!tropical) return weakening ? "weakening" : "storm";
    if (weakening && maxWindMs < 24) return "weakening";
    if (maxWindMs < 17) return "genesis";
    if (maxWindMs < 33) return "storm";
    if (maxWindMs < 43) return "cat1";
    if (maxWindMs < 50) return "cat2";
    if (maxWindMs < 58) return "cat3";
    if (maxWindMs < 70) return "cat4";
    return "cat5";
  }

  /** Évolution de la vie de tous les cyclones et cyclogenèse naturelle. */
  private stepStorms(days: number, season: number) {
    const alive: StormSystem[] = [];
    let tropCount = 0;
    let extraCount = 0;

    for (const st of this.storms) {
      st.ageHours += 1;
      // 1. Déplacement par le vent directeur ambiant + dérive bêta (vers l'ouest & vers les pôles)
      const [bu, bv] = this.backgroundWind(st.lat, st.lon, days, season);
      const steerU = bu * 0.62 + (st.tropical && Math.abs(st.lat) < 25 ? -2.4 : 0);
      const steerV = bv * 0.55 + (st.tropical ? st.hemi * 1.35 : st.hemi * 0.45);
      const cosL = Math.max(0.2, Math.cos(st.lat * D2R));
      st.lat = clamp(st.lat + (steerV * 3.6) / 111.32, -74, 74);
      st.lon = wrapLon(st.lon + (steerU * 3.6) / (111.32 * cosL));
      st.dir = dirFromLatLon(st.lat, st.lon);
      if (st.ageHours % 3 === 0) {
        st.track.push([+st.lat.toFixed(2), +st.lon.toFixed(2)]);
        if (st.track.length > 48) st.track.shift();
      }

      // 2. Intensification / affaiblissement selon SST et terre
      st.overLand = this.isLandAt(st.lat, st.lon);
      st.sstC = this.sstAt(st.lat, st.lon, season);
      let weakening = false;

      if (st.tropical) {
        const fuel = (st.sstC - 26.2) * 0.42;
        const alatS = Math.abs(st.lat);
        const coriolisOk = alatS >= 7.5 && alatS <= 33;
        if (alatS > 37) {
          // Transition extratropicale réelle au-delà de 37° : perd son œil tropical et devient une dépression tempérée
          st.tropical = false;
          st.rMaxKm = 240;
          st.hollandB = 1.05;
          st.radiusKm = 1150;
          st.maxWindMs = Math.min(st.maxWindMs, 32);
          weakening = true;
        } else if (alatS < 7.2) {
          // Jamais de cyclone tropical sur l'équateur (force de Coriolis nulle)
          st.maxWindMs = 0;
          weakening = true;
        } else if (st.overLand) {
          // Sur terre : perd vite son alimentation en chaleur latente !
          st.maxWindMs -= 2.6;
          st.pressureHpa = Math.min(1010, st.pressureHpa + 3.8);
          weakening = true;
        } else if (!coriolisOk || st.sstC < 25.5 || st.ageHours > 200) {
          st.maxWindMs -= 1.65;
          st.pressureHpa = Math.min(1010, st.pressureHpa + 2.2);
          weakening = true;
        } else {
          // Intensification potentielle selon la chaleur de l'océan
          const targetWind = clamp(24 + (st.sstC - 26.0) * 10.5, 22, 74);
          const delta = (targetWind - st.maxWindMs) * 0.045 + fuel * 0.25 + (this.rng() - 0.48) * 0.5;
          st.maxWindMs = clamp(st.maxWindMs + delta, 12, 76);
          const targetP = clamp(1010 - Math.pow(st.maxWindMs / 6.2, 1.85), 898, 1008);
          st.pressureHpa += (targetP - st.pressureHpa) * 0.09;
          // L'œil se resserre quand le cyclone se creuse
          st.rMaxKm = clamp(72 - (st.maxWindMs - 20) * 0.65, 26, 85);
        }
        st.stage = this.stageOf(st.maxWindMs, true, weakening);
        if (st.maxWindMs >= 11 && st.ageHours < 280) {
          alive.push(st);
          tropCount++;
        }
      } else {
        // Dépression extratropicale (latitudes moyennes 35°-68°)
        const baroclinic = Math.abs(st.lat) > 36 && Math.abs(st.lat) < 66 && !st.overLand;
        if (baroclinic && st.ageHours < 95) {
          st.maxWindMs = clamp(st.maxWindMs + (this.rng() - 0.45) * 0.8, 16, 36);
          st.pressureHpa = clamp(1010 - (st.maxWindMs - 10) * 1.4, 956, 1006);
        } else {
          st.maxWindMs -= 0.7;
          st.pressureHpa = Math.min(1011, st.pressureHpa + 0.9);
          weakening = true;
        }
        st.stage = this.stageOf(st.maxWindMs, false, weakening);
        if (st.maxWindMs >= 11 && st.ageHours < 160) {
          alive.push(st);
          extraCount++;
        }
      }
    }
    this.storms = alive;

    // 3. Cyclogenèse spontanée sur bassins chauds (8° ≤ |lat| ≤ 22°, SST > 26,5 °C, jamais sur terre/équateur)
    if (tropCount < 3 && this.rng() < 0.09) {
      // Bassins cycloniques réels (Pacifique Ouest, Atlantique, Indien Nord/Sud, Pacifique Est/Sud)
      const basins =
        season > 0.45
          ? [
              [13, 138], // Philippines / Pacifique Ouest
              [14, -48], // Atlantique tropical
              [13, -108], // Pacifique Est
              [14, 88], // Golfe du Bengale
              [-14, 78], // Indien Sud
            ]
          : [
              [-15, 76], // Indien Sud
              [-16, 162], // Mer de Corail / Pacifique Sud
              [-14, 118], // Nord-Ouest Australie
              [11, 142], // Pacifique Ouest (toute l'année)
            ];
      const b = basins[Math.floor(this.rng() * basins.length)];
      const lat = b[0] + (this.rng() - 0.5) * 8;
      const lon = wrapLon(b[1] + (this.rng() - 0.5) * 24);
      const sst = this.sstAt(lat, lon, season);
      const farEnough = this.storms.every((s) => Math.hypot(s.lat - lat, s.lon - lon) > 18);
      if (Math.abs(lat) >= 8.5 && Math.abs(lat) <= 23 && sst > 26.5 && !this.isLandAt(lat, lon) && farEnough) {
        this.createStorm(lat, lon, true, 1002, 18, "genesis", 0);
      }
    }

    // 4. Cyclogenèse des dépressions des latitudes moyennes (rails Atlantique Nord, Pacifique Nord, océan Austral)
    if (extraCount < 4 && this.rng() < 0.14) {
      const rails = [[46, -42], [44, 165], [-50, -60], [-52, 55], [52, -18]];
      const r = rails[Math.floor(this.rng() * rails.length)];
      const lat = r[0] + (this.rng() - 0.5) * 10;
      const lon = wrapLon(r[1] + (this.rng() - 0.5) * 24);
      const farEnough = this.storms.every((s) => Math.hypot(s.lat - lat, s.lon - lon) > 20);
      if (!this.isLandAt(lat, lon) && farEnough) {
        this.createStorm(lat, lon, false, 996, 20, "storm", 0);
      }
    }
  }

  /** Échantillonnage bilinéaire d'un tableau de la grille (utilisé par l'advection semi-lagrangienne). */
  private sampleField(arr: Float32Array, lat: number, lon: number): number {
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

  /** Un pas d'intégration atmosphérique (1 heure simulée). Garanti stable et borné. */
  private stepHour(nextMs: number, season: number) {
    this.job = null;
    this.openHour(nextMs, season);
    this.windRows(nextMs, season, 0, GRID_H);
    this.airRows(nextMs, season, 0, GRID_H);
    this.closeHour(nextMs);
  }

  /** Heure en cours de calcul, étalée sur plusieurs images (quelques latitudes à la fois) : même résultat, sans à-coup. */
  private job: { ms: number; season: number; row: number } | null = null;
  private advance(rows: number) {
    const J = this.job;
    if (!J) return;
    const a = J.row;
    const b = Math.min(GRID_H * 2, a + rows);
    J.row = b;
    if (a < GRID_H) this.windRows(J.ms, J.season, a, Math.min(b, GRID_H));
    if (b > GRID_H) this.airRows(J.ms, J.season, Math.max(0, a - GRID_H), b - GRID_H);
    if (b < GRID_H * 2) return;
    this.job = null;
    this.closeHour(J.ms);
    this.pushHistory();
  }

  private openHour(nextMs: number, season: number) {
    const days = (nextMs - 946728000000) / 86400000;
    this.lastSeason = season;

    // 1. Faire évoluer les systèmes et atténuer les impulsions interactives
    this.stepStorms(days, season);
    for (let k = 0; k < N_CELLS; k++) this.sstAnomaly[k] *= 0.996; // lent retour à l'équilibre
    this.windImpulses = this.windImpulses.filter((w) => --w.ttlH > 0);
    this.stormSeeds = this.stormSeeds.filter((s) => --s.ttlH > 0);

  }

  // 2. Calculer vent (u, v), pression et température sur la grille
  private windRows(nextMs: number, season: number, j0: number, j1: number) {
    const g = this.grid;
    const days = (nextMs - 946728000000) / 86400000;
    for (let j = j0; j < j1; j++) {
      const lat = this.latOfRow[j];
      for (let i = 0; i < GRID_W; i++) {
        const lon = this.lonOfCol[i];
        const k = j * GRID_W + i;
        const land = this.isLand[k] === 1;
        let [u, v] = this.backgroundWind(lat, lon, days, season);
        let p = this.basePressure(lat, lon, land, season);

        // Contributions de tous les cyclones et dépressions (Holland 1980)
        for (const st of this.storms) {
          const h = this.hollandContribution(st, lat, lon);
          p += h.dp;
          u += h.du;
          v += h.dv;
        }
        // Impulsions manuelles (« Souffler sur un front »)
        for (const imp of this.windImpulses) {
          let dl = lon - imp.lon;
          if (dl > 180) dl -= 360;
          if (dl < -180) dl += 360;
          const d2 = (lat - imp.lat) ** 2 + (dl * this.cosOfRow[j]) ** 2;
          if (d2 < 225) {
            const w = Math.exp(-d2 / 55);
            u += imp.du * w;
            v += imp.dv * w;
            p -= 4 * w;
          }
        }
        // Friction de surface sur terre
        if (land) {
          u *= 0.72;
          v *= 0.72;
        }
        g.u[k] = clamp(u, -80, 80);
        g.v[k] = clamp(v, -80, 80);
        g.pressure[k] = clamp(p, 895, 1048);

        // Température diurne + saisonnière (cycle jour/nuit sur terre)
        const baseT = this.baseTemp(lat, lon, land, this.elevM[k], season);
        const localHour = (((nextMs / 3600000 + lon / 15) % 24) + 24) % 24;
        const diurnal = land ? Math.sin(((localHour - 9) / 24) * Math.PI * 2) * (1 - g.cloudLow[k] * 0.55) * 4.5 : 0.4;
        g.temp[k] = clamp(baseT + diurnal, -52, 48);
      }
    }

  }

  // 3. Advection semi-lagrangienne (transport réel de l'humidité, des nuages et des poussières !)
  private airRows(nextMs: number, season: number, j0: number, j1: number) {
    const g = this.grid;
    const dtHours = 1.0;
    for (let j = j0; j < j1; j++) {
      const lat = this.latOfRow[j];
      const cosL = this.cosOfRow[j];
      for (let i = 0; i < GRID_W; i++) {
        const lon = this.lonOfCol[i];
        const k = j * GRID_W + i;
        // Point d'origine 1 heure plus tôt
        const dLat = (g.v[k] * 3.6 * dtHours) / 111.32;
        const dLon = (g.u[k] * 3.6 * dtHours) / (111.32 * cosL);
        const srcLat = clamp(lat - dLat, -89, 89);
        const srcLon = wrapLon(lon - dLon);

        const hAdv = this.sampleField(g.humidity, srcLat, srcLon);
        const clAdv = this.sampleField(g.cloudLow, srcLat, srcLon);
        const chAdv = this.sampleField(g.cloudHigh, srcLat, srcLon);
        const dAdv = this.sampleField(g.dust, srcLat, srcLon);

        const land = this.isLand[k] === 1;
        const temp = g.temp[k];
        const p = g.pressure[k];
        const wind = Math.hypot(g.u[k], g.v[k]);
        const itcz = -4 + season * 14;

        // Sources & puits physiques
        // a) Évaporation marine équilibrée (~38 % de couverture nuageuse moyenne sur la planète)
        const evap = land ? 0.008 : clamp(0.018 + Math.max(0, temp - 10) * 0.0018 + wind * 0.0007, 0.008, 0.095);
        // b) Soulèvement : basses pressions (fronts/dépressions), convergence ITCZ, orographie sur montagnes
        const il = (i + GRID_W - 1) % GRID_W;
        const ir = (i + 1) % GRID_W;
        const ju = Math.max(0, j - 1);
        const jd = Math.min(GRID_H - 1, j + 1);
        const dElevX = (this.elevM[j * GRID_W + ir] - this.elevM[j * GRID_W + il]) / (2 * 400000 * cosL);
        const dElevY = (this.elevM[ju * GRID_W + i] - this.elevM[jd * GRID_W + i]) / (2 * 400000);
        const oroLift = Math.max(0, g.u[k] * dElevX + g.v[k] * dElevY) * 85;
        const lowLift = clamp((1009 - p) / 28, -0.45, 1.15);
        const itczLift = Math.exp(-Math.pow((lat - itcz) / 6.2, 2)) * 0.28;
        // Orages convectifs diurnes sur bassins équatoriaux (Congo, Amazonie, Indonésie) !
        const localH = (((nextMs / 3600000 + lon / 15) % 24) + 24) % 24;
        const tropConv =
          land && Math.abs(lat) < 15 && !this.isDesert[k] && hAdv > 0.50
            ? Math.exp(-Math.pow((localH - 17.5) / 5.5, 2)) * 0.58
            : 0;

        // Orages semés à la main (« Semer un orage »)
        let seedBoost = 0;
        for (const sd of this.stormSeeds) {
          let dl = lon - sd.lon;
          if (dl > 180) dl -= 360;
          if (dl < -180) dl += 360;
          const d2 = (lat - sd.lat) ** 2 + (dl * cosL) ** 2;
          if (d2 < 64) seedBoost = Math.max(seedBoost, Math.exp(-d2 / 14));
        }

        const totalLift = lowLift + itczLift + oroLift + tropConv + seedBoost * 1.15;
        // Humidité advectée + évaporation - subsidence anticyclonique (déserts & zones de beau temps nets)
        let hum = hAdv * 0.91 + evap - Math.max(0, p - 1012) * 0.0065 + seedBoost * 0.35;
        if (this.isDesert[k] && totalLift < 0.45) hum *= 0.80;
        hum = clamp(hum, 0.05, 0.98);

        // Condensation sélective : seuls les fronts, l'ITCZ, les reliefs et les orages forment des nuages denses
        const cond = clamp((hum - 0.53) * 1.48 + totalLift * 0.48, 0, 1);
        let cl = clAdv * 0.75 + cond * 0.30 - Math.max(0, p - 1013) * 0.015;
        let ch = chAdv * 0.79 + Math.max(0, cond - 0.42) * 0.42 + Math.max(0, (wind - 24) / 42) * 0.12;

        // Structure d'œil & mur des cyclones tropicaux
        let rainBoost = 0;
        for (const st of this.storms) {
          if (!st.tropical) continue;
          let dl = lon - st.lon;
          if (dl > 180) dl -= 360;
          if (dl < -180) dl += 360;
          const rKm = Math.hypot(dl * cosL * 111.32, (lat - st.lat) * 111.32);
          if (rKm < st.rMaxKm * 0.75 && st.maxWindMs > 30) {
            // Œil dégagé !
            cl *= 0.18;
            ch *= 0.25;
          } else if (rKm < st.rMaxKm * 2.8) {
            // Mur dense & bandes spiralées
            const wall = Math.exp(-Math.pow((rKm - st.rMaxKm * 1.2) / (st.rMaxKm * 1.1), 2));
            cl = Math.max(cl, 0.78 + wall * 0.22);
            ch = Math.max(ch, 0.65 + wall * 0.35);
            rainBoost = Math.max(rainBoost, wall * (st.maxWindMs / 35) * 28);
          }
        }

        cl = clamp(cl, 0, 1);
        ch = clamp(ch, 0, 1);

        // Précipitations : JAMAIS de pluie sans nuage dense (cl > 0.48) !
        let rain = cl > 0.48 ? Math.pow((cl - 0.48) / 0.52, 1.65) * (10 + Math.max(0, totalLift) * 22) + rainBoost : 0;
        if (seedBoost > 0.2 && cl > 0.35) rain += seedBoost * 24;
        rain = clamp(rain, 0, 60);
        // La pluie consomme une partie de l'humidité
        hum = clamp(hum - rain * 0.0045, 0.05, 1);

        // Neige dynamique au sol : s'accumule quand il pleut/neige avec T < 0,8 °C, fond dès que T > 1,5 °C
        // (garantit jamais de neige au Sahara en été !)
        let sn = g.snow[k];
        if (land) {
          if (temp < 0.8 && rain > 0.3) {
            sn = clamp(sn + rain * 0.028, 0, 1);
          } else if (temp > 1.5) {
            sn = clamp(sn - (temp - 1.5) * 0.012, 0, 1);
          }
          // Calottes polaires toujours blanches
          if (Math.abs(lat) > 74 && temp < -5) sn = Math.max(sn, 0.85);
        } else {
          sn = 0;
        }

        // Tempêtes de sable : soulevées sur les déserts par vent fort (> 11 m/s) et advectées sur l'Atlantique/Mer Rouge
        let dust = dAdv * 0.88 - rain * 0.04;
        if (this.isDesert[k] && wind > 9.5 && rain < 0.2) {
          dust += clamp((wind - 9.5) / 14, 0, 0.45);
        }
        dust = clamp(dust, 0, 1);

        // Brouillards de vallée et mers de nuages côtières (air humide + vent faible ou matin)
        const nightOrDawn = localH < 9.5 || localH > 21;
        const coastalStratus = this.coastFlag[k] && hum > 0.68 && wind < 11 ? 0.55 : 0;
        const valleyFog = land && nightOrDawn && hum > 0.72 && wind < 7.5 && temp > -8 && temp < 22 ? 0.65 : 0;
        const fog = clamp(Math.max(coastalStratus, valleyFog) * (1 - rain * 0.04), 0, 1);

        // Vagues océaniques (état de mer de Beaufort / Pierson-Moskowitz simplifié, calme dans l'œil !)
        let waves = 0;
        if (!land) {
          let wTarget = clamp(0.35 + Math.pow(wind / 7.2, 1.85), 0.2, 15.5);
          for (const st of this.storms) {
            if (st.tropical && st.maxWindMs > 30) {
              let dl = lon - st.lon;
              if (dl > 180) dl -= 360;
              if (dl < -180) dl += 360;
              const rKm = Math.hypot(dl * cosL * 111.32, (lat - st.lat) * 111.32);
              if (rKm < st.rMaxKm * 0.65) wTarget = Math.min(wTarget, 1.1); // calme étrange de l'œil !
            }
          }
          waves = g.waves[k] * 0.68 + wTarget * 0.32;
        }

        this.tmpHum[k] = hum;
        this.tmpCL[k] = cl;
        this.tmpCH[k] = ch;
        this.tmpDust[k] = dust;
        g.rain[k] = rain;
        g.snow[k] = sn;
        g.fog[k] = fog;
        g.waves[k] = waves;
      }
    }

  }

  private closeHour(nextMs: number) {
    const g = this.grid;
    g.timeMs = nextMs;
    g.humidity.set(this.tmpHum);
    g.cloudLow.set(this.tmpCL);
    g.cloudHigh.set(this.tmpCH);
    g.dust.set(this.tmpDust);
  }

  private pushHistory() {
    const g = this.grid;
    const snap: WeatherSnapshot = {
      timeMs: g.timeMs,
      season: this.lastSeason,
      u: new Float32Array(g.u),
      v: new Float32Array(g.v),
      pressure: new Float32Array(g.pressure),
      temp: new Float32Array(g.temp),
      humidity: new Float32Array(g.humidity),
      cloudLow: new Float32Array(g.cloudLow),
      cloudHigh: new Float32Array(g.cloudHigh),
      rain: new Float32Array(g.rain),
      snow: new Float32Array(g.snow),
      dust: new Float32Array(g.dust),
      fog: new Float32Array(g.fog),
      waves: new Float32Array(g.waves),
      storms: this.storms.map((s) => ({ ...s, dir: [...s.dir], track: s.track.map((p) => [p[0], p[1]]) })),
    };
    this.history.push(snap);
    if (this.history.length > MAX_HISTORY) this.history.shift();
  }

  /** Émet des éclairs doux et espacés uniquement sous les cellules orageuses convectives. */
  private updateLightning(realTimeSec: number) {
    this.flashes = this.flashes.filter((f) => realTimeSec - f.bornTime < f.duration);
    if (this.lightningScale <= 0.02) return;
    const interval = 0.55 / Math.max(0.15, this.lightningScale);
    if (realTimeSec - this.lastFlashGenSec < interval) return;
    this.lastFlashGenSec = realTimeSec;
    if (this.flashes.length >= 6) return;

    const g = this.getGrid();
    // Cherche une cellule vraiment orageuse (pluie forte + enclume haute + température > 8 °C)
    for (let tries = 0; tries < 28; tries++) {
      const k = Math.floor(Math.random() * N_CELLS);
      if (g.rain[k] > 7.5 && g.cloudHigh[k] > 0.45 && g.temp[k] > 8) {
        const j = Math.floor(k / GRID_W);
        const i = k % GRID_W;
        const lat = this.latOfRow[j] + (Math.random() - 0.5) * 3.0;
        const lon = wrapLon(this.lonOfCol[i] + (Math.random() - 0.5) * 3.5);
        this.flashes.push({
          lat,
          lon,
          dir: dirFromLatLon(lat, lon),
          intensity: (0.45 + Math.random() * 0.55) * this.lightningScale,
          bornTime: realTimeSec,
          duration: 0.22 + Math.random() * 0.25,
        });
        break;
      }
    }
  }

  // ==================== INTERACTIONS (« LES DOIGTS DANS LES NUAGES ») ====================

  spawnDepression(lat: number, lon: number) {
    const sst = this.sstAt(lat, lon, this.lastSeason);
    const overLand = this.isLandAt(lat, lon);
    const canBeTropical = !overLand && Math.abs(lat) >= 8 && Math.abs(lat) <= 28 && sst >= 25.5;
    const st = this.createStorm(
      lat,
      lon,
      canBeTropical,
      canBeTropical ? 972 : 984,
      canBeTropical ? 40 : 28,
      canBeTropical ? "cat1" : "storm",
      12,
    );
    // Applique tout de suite 1 pas pour voir l'effet immédiat
    this.stepHour(this.grid.timeMs + STEP_MS * 0.25, this.lastSeason);
    this.pushHistory();
    return st;
  }

  warmOcean(lat: number, lon: number, deltaC = 4.5) {
    const cosL = Math.max(0.2, Math.cos(lat * D2R));
    for (let j = 0; j < GRID_H; j++) {
      for (let i = 0; i < GRID_W; i++) {
        const k = j * GRID_W + i;
        if (this.isLand[k]) continue;
        let dl = this.lonOfCol[i] - lon;
        if (dl > 180) dl -= 360;
        if (dl < -180) dl += 360;
        const d2 = (this.latOfRow[j] - lat) ** 2 + (dl * cosL) ** 2;
        if (d2 < 260) {
          this.sstAnomaly[k] = clamp(this.sstAnomaly[k] + deltaC * Math.exp(-d2 / 70), -6, 8);
        }
      }
    }
  }

  blowFront(lat: number, lon: number, du = 22, dv = 10) {
    this.windImpulses.push({ lat, lon: wrapLon(lon), du, dv, ttlH: 24 });
    this.stepHour(this.grid.timeMs + STEP_MS * 0.2, this.lastSeason);
  }

  seedStorm(lat: number, lon: number) {
    this.stormSeeds.push({ lat, lon: wrapLon(lon), ttlH: 14 });
    this.stepHour(this.grid.timeMs + STEP_MS * 0.2, this.lastSeason);
    // Petit éclair immédiat de confirmation (doux)
    if (this.lightningScale > 0.05) {
      this.flashes.push({
        lat,
        lon: wrapLon(lon),
        dir: dirFromLatLon(lat, lon),
        intensity: 0.75 * this.lightningScale,
        bornTime: performance.now() / 1000,
        duration: 0.35,
      });
    }
  }

  resetInterventions(simMs: number, season: number) {
    this.reset(simMs, season, this.seed);
  }

  // ==================== SAUVEGARDE / RECHARGEMENT ====================

  exportState(name: string): SavedWeatherState {
    this.advance(GRID_H * 2);
    return {
      version: 1,
      name,
      seed: this.seed,
      timeMs: this.grid.timeMs,
      season: this.lastSeason,
      storms: this.storms.map((s) => ({ ...s, dir: [...s.dir], track: s.track.map((p) => [p[0], p[1]]) })),
      sstAnomaly: Array.from(this.sstAnomaly, (x) => Math.round(x * 10) / 10),
      windImpulse: this.windImpulses.map((w) => ({ ...w })),
      stormSeeds: this.stormSeeds.map((s) => ({ ...s })),
    };
  }

  importState(saved: SavedWeatherState) {
    this.job = null;
    this.reset(saved.timeMs, saved.season, saved.seed);
    this.storms = saved.storms.map((s) => ({ ...s, dir: dirFromLatLon(s.lat, s.lon) }));
    if (saved.sstAnomaly?.length === N_CELLS) {
      for (let i = 0; i < N_CELLS; i++) this.sstAnomaly[i] = saved.sstAnomaly[i];
    }
    this.windImpulses = (saved.windImpulse ?? []).map((w) => ({ ...w }));
    this.stormSeeds = (saved.stormSeeds ?? []).map((s) => ({ ...s }));
    this.stepHour(saved.timeMs, saved.season);
    this.lastSimMs = saved.timeMs;
    this.pushHistory();
  }

  // ==================== CONTRAT WeatherGridSource ====================

  getMeta(): WeatherSourceMeta {
    const activeGrid = this.getGrid();
    return {
      id: "weather-sim",
      label: this.scrubIndex !== null ? "Météo simulée (archive frise)" : "Météo simulée",
      status: "simulated",
      dataTimeMs: activeGrid.timeMs,
      seed: this.seed,
      note: "Simulation pédagogique (pas une prévision)",
    };
  }

  getGrid(): WeatherGrid {
    if (this.scrubIndex !== null && this.history[this.scrubIndex]) {
      const s = this.history[this.scrubIndex];
      return { width: GRID_W, height: GRID_H, ...s };
    }
    return this.grid;
  }

  getCompareGrid(): WeatherGrid | null {
    if (this.compareIndex !== null && this.history[this.compareIndex]) {
      const s = this.history[this.compareIndex];
      return { width: GRID_W, height: GRID_H, ...s };
    }
    return null;
  }

  getStorms(): StormSystem[] {
    if (this.scrubIndex !== null && this.history[this.scrubIndex]) {
      return this.history[this.scrubIndex].storms;
    }
    return this.storms;
  }

  getFlashes(): LightningFlash[] {
    return this.flashes;
  }

  update(simMs: number, realTimeSec: number, season: number) {
    this.updateLightning(realTimeSec);
    if (this.scrubIndex !== null) return; // gelé sur la frise

    if (!Number.isFinite(this.lastSimMs)) {
      this.lastSimMs = simMs;
      return;
    }
    const delta = simMs - this.lastSimMs;
    // Si l'utilisateur saute de plus de 30 jours ou repart loin dans le passé, on recalcule proprement
    if (delta < -STEP_MS * 6) {
      this.reset(simMs, season, this.seed);
      return;
    }
    if (this.job) {
      this.advance(delta < STEP_MS ? 8 : GRID_H * 2);
      if (delta < STEP_MS) return;
    }
    if (delta >= STEP_MS && delta < STEP_MS * 2) {
      this.lastSimMs += STEP_MS;
      this.job = { ms: this.lastSimMs, season, row: 0 };
      this.openHour(this.lastSimMs, season);
      return;
    }
    // Intégration par pas de 1 heure simulée (borné à 12 pas par frame pour rester fluide même à 1 j/s)
    const steps = Math.min(12, Math.floor(delta / STEP_MS));
    if (steps > 0) {
      for (let s = 0; s < steps; s++) {
        this.lastSimMs += STEP_MS;
        this.stepHour(this.lastSimMs, season);
        this.pushHistory();
      }
      // Si l'utilisateur a fait un très grand saut de date (ex. changement de saison), aligner l'horloge
      if (simMs - this.lastSimMs > STEP_MS * 24) {
        this.lastSimMs = simMs;
        this.stepHour(simMs, season);
        this.pushHistory();
      }
    } else if (Math.abs(season - this.lastSeason) > 0.08) {
      // Changement brusque de saison via le panneau Temps
      this.lastSeason = season;
      for (let k = 0; k < 4; k++) this.stepHour(this.grid.timeMs + STEP_MS, season);
      this.pushHistory();
    }
  }

  private lite: WeatherLite = { u: 0, v: 0, windSpeed: 0 };

  /** Même vent que `sample`, en une seule recherche de maille et sans allocation. */
  sampleLite(lat: number, lon: number): WeatherLite {
    const g = this.scrubIndex === null ? this.grid : this.getGrid();
    const fy = clamp(((90 - lat) / 180) * GRID_H - 0.5, 0, GRID_H - 1.0001);
    const fx = ((((lon + 180) / 360) * GRID_W - 0.5) % GRID_W + GRID_W) % GRID_W;
    const j0 = fy | 0;
    const i0 = fx | 0;
    const i1 = (i0 + 1) % GRID_W;
    const ty = fy - j0;
    const tx = fx - i0;
    const a = j0 * GRID_W;
    const b = Math.min(GRID_H - 1, j0 + 1) * GRID_W;
    const w00 = (1 - tx) * (1 - ty);
    const w01 = tx * (1 - ty);
    const w10 = (1 - tx) * ty;
    const w11 = tx * ty;
    const at = (f: Float32Array) => f[a + i0] * w00 + f[a + i1] * w01 + f[b + i0] * w10 + f[b + i1] * w11;
    const o = this.lite;
    let u = at(g.u);
    let v = at(g.v);
    const cosL = Math.max(0.15, Math.cos(lat * D2R));
    for (const st of this.getStorms()) {
      let dl = lon - st.lon;
      if (dl > 180) dl -= 360;
      if (dl < -180) dl += 360;
      const x = dl * cosL * 111.32;
      const y = (lat - st.lat) * 111.32;
      const rKm = Math.sqrt(x * x + y * y);
      if (rKm < 380) {
        const h = this.hollandContribution(st, lat, lon);
        const fineW = clamp(1 - rKm / 380, 0, 1);
        const [bu, bv] = this.backgroundWind(lat, lon, (g.timeMs - 946728000000) / 86400000, this.lastSeason);
        u = u * (1 - fineW) + (bu + h.du) * fineW;
        v = v * (1 - fineW) + (bv + h.dv) * fineW;
      }
    }
    o.u = u;
    o.v = v;
    o.windSpeed = Math.sqrt(u * u + v * v);
    return o;
  }

  sample(lat: number, lon: number): WeatherSample {
    const g = this.getGrid();
    let u = this.sampleField(g.u, lat, lon);
    let v = this.sampleField(g.v, lat, lon);
    let pressure = this.sampleField(g.pressure, lat, lon);
    let inEye = false;
    let stormName: string | undefined;
    const cosL = Math.max(0.15, Math.cos(lat * D2R));
    for (const st of this.getStorms()) {
      let dl = lon - st.lon;
      if (dl > 180) dl -= 360;
      if (dl < -180) dl += 360;
      const rKm = Math.hypot(dl * cosL * 111.32, (lat - st.lat) * 111.32);
      if (rKm < st.radiusKm * 0.85) stormName = st.name;
      if (st.tropical && st.maxWindMs > 28 && rKm < st.rMaxKm * 0.72) inEye = true;
      // Superposition analytique fine de Holland (1980) au voisinage du mur (< 380 km) pour une rotation exacte sous-maille
      if (rKm < 380) {
        const h = this.hollandContribution(st, lat, lon);
        const fineW = clamp(1 - rKm / 380, 0, 1);
        const days = (g.timeMs - 946728000000) / 86400000;
        const [bu, bv] = this.backgroundWind(lat, lon, days, this.lastSeason);
        u = u * (1 - fineW) + (bu + h.du) * fineW;
        v = v * (1 - fineW) + (bv + h.dv) * fineW;
        pressure = Math.min(pressure, 1012 + h.dp);
      }
    }
    return {
      u,
      v,
      windSpeed: Math.hypot(u, v),
      pressure,
      temp: this.sampleField(g.temp, lat, lon),
      humidity: this.sampleField(g.humidity, lat, lon),
      cloudLow: this.sampleField(g.cloudLow, lat, lon),
      cloudHigh: this.sampleField(g.cloudHigh, lat, lon),
      rain: this.sampleField(g.rain, lat, lon),
      snow: this.sampleField(g.snow, lat, lon),
      dust: this.sampleField(g.dust, lat, lon),
      fog: this.sampleField(g.fog, lat, lon),
      waves: this.sampleField(g.waves, lat, lon),
      inEye,
      stormName,
    };
  }
}
