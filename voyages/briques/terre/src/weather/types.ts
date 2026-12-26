/**
 * FRONTIÈRE SOURCE <-> AFFICHAGE DE LA MÉTÉO (Manche 3).
 *
 * Une source météo fournit :
 *  - une grille sphérique datée (vent u/v, pression, température, humidité, nuages bas/hauts,
 *    pluie, neige au sol, poussière, brouillard, hauteur de vagues) ;
 *  - la liste des systèmes organisés (cyclones tropicaux et dépressions majeures) ;
 *  - les impacts de foudre actifs (doux, espacés, localisés sous les orages).
 *
 * L'affichage (`CloudLayer`, `Post`, `Terrain`, `WeatherVisuals`) et le trafic
 * (`SimulatedTrafficSource`) lisent uniquement ce contrat : on peut remplacer la simulation
 * par une grille GFS, ICON ou satellite sans toucher au rendu.
 */
import type { V3 } from "../core/geo";

export type WeatherStatus = "simulated" | "recorded" | "live";

export type WeatherOverlay = "none" | "wind" | "pressure" | "temp" | "rain" | "waves" | "lightning" | "pulse";

export type CycloneStage = "genesis" | "storm" | "cat1" | "cat2" | "cat3" | "cat4" | "cat5" | "weakening";

export interface StormSystem {
  id: string;
  name: string;
  lat: number;
  lon: number;
  dir: V3;
  /** Pression minimale au centre (hPa) */
  pressureHpa: number;
  /** Vent maximal soutenu au mur (m/s) */
  maxWindMs: number;
  /** Rayon du mur de l'œil R_max (km) */
  rMaxKm: number;
  /** Paramètre de forme B de Holland (1980) */
  hollandB: number;
  /** Rayon total d'influence (km) */
  radiusKm: number;
  /** 1 = cyclone tropical avec œil, 0 = dépression extratropicale */
  tropical: boolean;
  /** +1 hémisphère Nord (anti-horaire), -1 Sud (horaire) */
  hemi: 1 | -1;
  stage: CycloneStage;
  ageHours: number;
  /** Température de mer sous le centre (°C) */
  sstC: number;
  overLand: boolean;
  /** Historique court de trajectoire [lat, lon][] */
  track: [number, number][];
}

export interface LightningFlash {
  lat: number;
  lon: number;
  dir: V3;
  intensity: number; // 0..1
  bornTime: number; // s réelles
  duration: number; // s
}

/** Grille équirectangulaire globale (j = 0 -> 90°N, j = H-1 -> 90°S ; i = 0 -> -180°). */
export interface WeatherGrid {
  width: number;
  height: number;
  timeMs: number;
  /** Vent zonal u (m/s, positif vers l'Est) */
  u: Float32Array;
  /** Vent méridien v (m/s, positif vers le Nord) */
  v: Float32Array;
  /** Pression au niveau de la mer (hPa, ~920..1045) */
  pressure: Float32Array;
  /** Température de surface (°C, ~-45..+45) */
  temp: Float32Array;
  /** Humidité relative (0..1) */
  humidity: Float32Array;
  /** Nuages bas / cumulus / fronts / mur de cyclone (0..1) */
  cloudLow: Float32Array;
  /** Nuages hauts / cirrus / enclumes d'orage (0..1) */
  cloudHigh: Float32Array;
  /** Intensité de précipitations (mm/h, 0..60) */
  rain: Float32Array;
  /** Couverture neigeuse dynamique au sol (0..1, blanchit puis fond) */
  snow: Float32Array;
  /** Poussière / tempête de sable (0..1) */
  dust: Float32Array;
  /** Brouillard / mers de nuages basses (0..1) */
  fog: Float32Array;
  /** Hauteur significative des vagues (m, 0..16) */
  waves: Float32Array;
}

export interface WeatherSample {
  u: number;
  v: number;
  windSpeed: number; // m/s
  pressure: number; // hPa
  temp: number; // °C
  humidity: number; // 0..1
  cloudLow: number;
  cloudHigh: number;
  rain: number; // mm/h
  snow: number; // 0..1
  dust: number; // 0..1
  fog: number; // 0..1
  waves: number; // m
  /** Vrai si le point est à l'intérieur de l'œil calme d'un cyclone */
  inEye: boolean;
  /** Nom du cyclone le plus proche s'il est dans sa zone dangereuse */
  stormName?: string;
}

export type WeatherLite = Pick<WeatherSample, "u" | "v" | "windSpeed" | "temp" | "cloudHigh" | "rain" | "waves" | "stormName">;

export interface WeatherSourceMeta {
  id: string;
  label: string;
  status: WeatherStatus;
  dataTimeMs: number;
  seed?: number;
  note: string;
}

export interface WeatherGridSource {
  getMeta(): WeatherSourceMeta;
  getGrid(): WeatherGrid;
  getStorms(): StormSystem[];
  getFlashes(): LightningFlash[];
  /** Échantillonnage bilinéaire rapide en un point (lat, lon) pour le trafic, la caméra et le son. */
  sample(lat: number, lon: number): WeatherSample;
  /** Lecture légère pour le trafic (vent, pluie, vagues) ; l'objet rendu est réutilisé d'un appel à l'autre. */
  sampleLite?(lat: number, lon: number): WeatherLite;
  /** Fait évoluer la source jusqu'à `simMs` (horloge commune). */
  update(simMs: number, realTimeSec: number, season: number): void;
}
