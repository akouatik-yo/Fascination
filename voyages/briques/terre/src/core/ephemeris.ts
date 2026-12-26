/** Soleil et Lune (astronomy-engine, MIT, Don Cross) exprimés dans le repère planète. */
import {
  Body,
  GeoVector,
  Illumination,
  MakeTime,
  MoonPhase,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
  SphereFromVector,
} from "astronomy-engine";
import { EARTH_R, dirFromLatLon, type V3 } from "./geo";

const AU_KM = 149597870.7;
const EARTH_R_KM = EARTH_R / 1000;
export const MOON_R_M = 1737400;
export const MOON_R_SCENE = MOON_R_M / EARTH_R; // 0.2727044 R_Terre (échelle 1:1 réelle)

export function subPoint(body: Body, ms: number): { lat: number; lon: number; dir: V3 } {
  const t = MakeTime(new Date(ms));
  const v = RotateVector(Rotation_EQJ_EQD(t), GeoVector(body, t, true));
  const s = SphereFromVector(v); // lon = ascension droite en degrés, lat = déclinaison
  let lon = s.lon - SiderealTime(t) * 15;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat: s.lat, lon, dir: dirFromLatLon(s.lat, lon) };
}

/**
 * Le ciel tourne régulièrement : on calcule les astres toutes les dix minutes simulées et l'on glisse entre deux
 * (écart inférieur au millième de degré). Une date isolée, loin des deux dernières, est calculée directement.
 */
const STEP = 600_000;
const unwrap = (a: number, b: number) => a + ((((b - a + 180) % 360) + 360) % 360) - 180;
const wrap180 = (l: number) => ((((l + 180) % 360) + 360) % 360) - 180;
function between<T extends { lat: number; lon: number }>(exact: (ms: number) => T, blend: (a: T, b: T, k: number, lat: number, lon: number) => T) {
  let at = NaN;
  let last = NaN;
  let a: T;
  let b: T;
  return (ms: number): T => {
    const k0 = Math.floor(ms / STEP) * STEP;
    if (k0 !== at) {
      const near = Math.abs(ms - last) < STEP * 2;
      last = ms;
      if (!near) return exact(ms);
      a = k0 === at + STEP ? b : exact(k0);
      b = exact(k0 + STEP);
      at = k0;
    }
    last = ms;
    const k = (ms - k0) / STEP;
    return blend(a, b, k, a.lat + (b.lat - a.lat) * k, wrap180(a.lon + (unwrap(a.lon, b.lon) - a.lon) * k));
  };
}

export const sunAt = between<{ lat: number; lon: number; dir: V3 }>(
  (ms) => subPoint(Body.Sun, ms),
  (_a, _b, _k, lat, lon) => ({ lat, lon, dir: dirFromLatLon(lat, lon) }),
);
export const moonAt = (ms: number) => subPoint(Body.Moon, ms);

export interface MoonOrbitState {
  lat: number;
  lon: number;
  dir: V3;
  distKm: number;
  distEarthR: number;
  /** Position 3D réelle dans le repère Terre (1 = rayon terrestre, ~56..63.8) */
  pos: V3;
  /** Fraction éclairée 0..1 */
  phaseFrac: number;
  /** Angle de phase 0..360° (0=Nouvelle, 90=1er quartier, 180=Pleine, 270=Dernier quartier) */
  phaseAngle: number;
  /** Âge approximatif de la lunaison en jours (0..29.53) */
  ageDays: number;
  phaseNameFr: string;
}

function moonPhaseNameFr(angle: number): string {
  const a = ((angle % 360) + 360) % 360;
  if (a < 14 || a >= 346) return "Nouvelle Lune";
  if (a < 76) return "Premier croissant";
  if (a < 104) return "Premier quartier";
  if (a < 166) return "Gibbeuse croissante";
  if (a < 194) return "Pleine Lune";
  if (a < 256) return "Gibbeuse décroissante";
  if (a < 284) return "Dernier quartier";
  return "Dernier croissant";
}

/** Position géocentrique réelle de la Lune (distance, inclinaison, phases) dans le repère Terre. */
export const moonOrbitAt = between<MoonOrbitState>(moonOrbitExact, (a, b, k, lat, lon) => {
  const dir = dirFromLatLon(lat, lon);
  const distKm = a.distKm + (b.distKm - a.distKm) * k;
  const distEarthR = distKm / EARTH_R_KM;
  return { ...a, lat, lon, dir, distKm, distEarthR, pos: [dir[0] * distEarthR, dir[1] * distEarthR, dir[2] * distEarthR], phaseFrac: a.phaseFrac + (b.phaseFrac - a.phaseFrac) * k };
});

function moonOrbitExact(ms: number): MoonOrbitState {
  const t = MakeTime(new Date(ms));
  const eqj = GeoVector(Body.Moon, t, true);
  const eqd = RotateVector(Rotation_EQJ_EQD(t), eqj);
  const s = SphereFromVector(eqd);
  let lon = s.lon - SiderealTime(t) * 15;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  const dir = dirFromLatLon(s.lat, lon);
  const distKm = Math.hypot(eqd.x, eqd.y, eqd.z) * AU_KM;
  const distEarthR = distKm / EARTH_R_KM;
  const phaseAngle = MoonPhase(t);
  const illum = Illumination(Body.Moon, t);
  return {
    lat: s.lat,
    lon,
    dir,
    distKm,
    distEarthR,
    pos: [dir[0] * distEarthR, dir[1] * distEarthR, dir[2] * distEarthR],
    phaseFrac: illum.phase_fraction,
    phaseAngle,
    ageDays: (phaseAngle / 360) * 29.530588,
    phaseNameFr: moonPhaseNameFr(phaseAngle),
  };
}

/**
 * Calcule le tracé de l'orbite lunaire réelle dans le repère instantané de la Terre à `ms`
 * (on fixe le temps sidéral à `ms` pour dessiner l'ellipse orbitale inertielle autour de la Terre).
 */
export function moonOrbitCurve(ms: number, samples = 128): V3[] {
  const t0 = MakeTime(new Date(ms));
  const gst0 = SiderealTime(t0) * 15;
  const siderealMs = 27.321661 * 86400000;
  const pts: V3[] = [];
  for (let i = 0; i <= samples; i++) {
    const tk = MakeTime(new Date(ms + (i / samples) * siderealMs));
    const eqd = RotateVector(Rotation_EQJ_EQD(tk), GeoVector(Body.Moon, tk, true));
    const s = SphereFromVector(eqd);
    let lon = s.lon - gst0;
    lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    const d = dirFromLatLon(s.lat, lon);
    const r = (Math.hypot(eqd.x, eqd.y, eqd.z) * AU_KM) / EARTH_R_KM;
    pts.push([d[0] * r, d[1] * r, d[2] * r]);
  }
  return pts;
}
