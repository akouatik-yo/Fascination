/**
 * Géodésie sphérique en vecteurs 3D unitaires (repère identique à src/core/geo.ts) :
 *  - +Y = pôle Nord, +Z = méridien 0, +X = 90° Est.
 *  - Aucune singularité aux pôles ni couture au méridien 180°.
 */
import { D2R, EARTH_R, R2D, dirFromLatLon, type V3 } from "../core/geo";

export function dot3(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  return ax * bx + ay * by + az * bz;
}

/** Distance orthodromique en radians entre deux vecteurs unitaires. */
export function gcAngle(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  return Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz)));
}

/**
 * Interpolation orthodromique (SLERP) + tangente unitaire de déplacement (fwd),
 * sans allocation d'objet. Gère les pôles et le méridien 180° sans aucune discontinuité.
 */
export function slerpAndTangent(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  omega: number,
  t: number,
  out: Float64Array, // [px, py, pz, fx, fy, fz]
) {
  if (omega < 1e-6) {
    out[0] = ax;
    out[1] = ay;
    out[2] = az;
    out[3] = 0;
    out[4] = 1;
    out[5] = 0;
    return;
  }
  const so = Math.sin(omega);
  const w1 = Math.sin((1 - t) * omega) / so;
  const w2 = Math.sin(t * omega) / so;
  let px = w1 * ax + w2 * bx;
  let py = w1 * ay + w2 * by;
  let pz = w1 * az + w2 * bz;
  const pl = Math.hypot(px, py, pz) || 1;
  px /= pl;
  py /= pl;
  pz /= pl;

  // dérivée exacte de slerp par rapport à t -> vecteur tangent unitaire
  const dw1 = (-Math.cos((1 - t) * omega) * omega) / so;
  const dw2 = (Math.cos(t * omega) * omega) / so;
  let fx = dw1 * ax + dw2 * bx;
  let fy = dw1 * ay + dw2 * by;
  let fz = dw1 * az + dw2 * bz;
  // orthogonalise par rapport à p
  const dp = fx * px + fy * py + fz * pz;
  fx -= px * dp;
  fy -= py * dp;
  fz -= pz * dp;
  const fl = Math.hypot(fx, fy, fz) || 1;
  out[0] = px;
  out[1] = py;
  out[2] = pz;
  out[3] = fx / fl;
  out[4] = fy / fl;
  out[5] = fz / fl;
}

/**
 * Calcule le cap vrai (0..360°, 0 = Nord, 90 = Est) à partir de la position et de la tangente 3D.
 * Près des pôles (|y| > 0.9999), retourne un cap continu basé sur le méridien local.
 */
export function headingFromTangent(px: number, py: number, pz: number, fx: number, fy: number, fz: number) {
  // Est = norm(Y × P) = norm(pz, 0, -px)
  let ex = pz;
  let ez = -px;
  const el = Math.hypot(ex, ez);
  if (el < 1e-5) {
    // au pôle exact : on utilise +Z comme référence
    return ((Math.atan2(fx, fz) * R2D) % 360 + 360) % 360;
  }
  ex /= el;
  ez /= el;
  // Nord = P × Est
  const nx = -py * ez;
  const ny = pz * ex - px * ez;
  const nz = py * ex;
  const eastComp = fx * ex + fz * ez;
  const northComp = fx * nx + fy * ny + fz * nz;
  return ((Math.atan2(eastComp, northComp) * R2D) % 360 + 360) % 360;
}

/** Direction tangente 3D unitaire à partir de (lat, lon) et d'un cap vrai en degrés. */
export function tangentFromHeading(lat: number, lon: number, hdgDeg: number): V3 {
  const [px, py, pz] = dirFromLatLon(lat, lon);
  let ex = pz;
  let ez = -px;
  const el = Math.hypot(ex, ez);
  if (el < 1e-5) {
    const h = hdgDeg * D2R;
    return [Math.sin(h), 0, Math.cos(h)];
  }
  ex /= el;
  ez /= el;
  const nx = -py * ez;
  const ny = pz * ex - px * ez;
  const nz = py * ex;
  const h = hdgDeg * D2R;
  const c = Math.cos(h);
  const s = Math.sin(h);
  return [nx * c + ex * s, ny * c, nz * c + ez * s];
}

/**
 * Avance de `distM` mètres sur un grand cercle depuis (lat, lon) au cap `hdgDeg`.
 * Utilisé pour l'estimation à l'estime (dead-reckoning) des flux réels ADS-B / AIS.
 */
export function stepGreatCircle(lat: number, lon: number, hdgDeg: number, distM: number) {
  const [px, py, pz] = dirFromLatLon(lat, lon);
  const [fx, fy, fz] = tangentFromHeading(lat, lon, hdgDeg);
  const ang = distM / EARTH_R;
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const nx = px * ca + fx * sa;
  const ny = py * ca + fy * sa;
  const nz = pz * ca + fz * sa;
  const nfx = -px * sa + fx * ca;
  const nfy = -py * sa + fy * ca;
  const nfz = -pz * sa + fz * ca;
  const newLat = Math.asin(Math.max(-1, Math.min(1, ny))) * R2D;
  const newLon = Math.atan2(nx, nz) * R2D;
  const newHdg = headingFromTangent(nx, ny, nz, nfx, nfy, nfz);
  return { lat: newLat, lon: newLon, heading: newHdg, dir: [nx, ny, nz] as V3, fwd: [nfx, nfy, nfz] as V3 };
}

/**
 * Décalage latéral tribord (à droite de la marche) en mètres : crée les rails de circulation
 * maritimes montants/descendants (Manche, Gibraltar, Malacca, Ormuz) sans quitter la sphère.
 */
export function applyLateralOffset(out: Float64Array, meters: number) {
  if (Math.abs(meters) < 1) return;
  const px = out[0], py = out[1], pz = out[2];
  const fx = out[3], fy = out[4], fz = out[5];
  // tribord (droite en regardant devant depuis le dessus) = fwd × up
  const rx = fy * pz - fz * py;
  const ry = fz * px - fx * pz;
  const rz = fx * py - fy * px;
  const ang = meters / EARTH_R;
  const nx = px + rx * ang;
  const ny = py + ry * ang;
  const nz = pz + rz * ang;
  const l = Math.hypot(nx, ny, nz) || 1;
  out[0] = nx / l;
  out[1] = ny / l;
  out[2] = nz / l;
}
