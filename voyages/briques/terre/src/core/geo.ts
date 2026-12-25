/**
 * REPÈRE GÉOGRAPHIQUE UNIQUE (toute position du projet passe par ici).
 *  - Scène « planète » : rayon terrestre = 1 ; +Y = pôle Nord ; +Z = méridien 0 ; +X = 90° Est.
 *  - La Terre est fixe dans ce repère : c'est le Soleil qui tourne (précision + simplicité).
 *  - Altitudes en mètres ; l'exagération verticale est appliquée uniquement ici et dans les shaders.
 *  - Grille : cube équi-angulaire à 6 faces (ni pôles pincés, ni couture à 180°).
 * Rendu « relatif à la caméra » : le groupe monde est translaté de -caméra (calcul en double),
 * ce qui supprime le tremblement des coordonnées à fort grossissement.
 */
export const EARTH_R = 6371000;
export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export type V3 = [number, number, number];

export const dirFromLatLon = (lat: number, lon: number): V3 => {
  const c = Math.cos(lat * D2R);
  return [c * Math.sin(lon * D2R), Math.sin(lat * D2R), c * Math.cos(lon * D2R)];
};
export const latLonFromDir = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return { lat: Math.asin(y / l) * R2D, lon: Math.atan2(x, z) * R2D };
};
/** (latitude, longitude, altitude m) -> position dans la scène. */
export const geoToScene = (lat: number, lon: number, altM: number, exag: number): V3 => {
  const d = dirFromLatLon(lat, lon);
  const r = 1 + (altM * exag) / EARTH_R;
  return [d[0] * r, d[1] * r, d[2] * r];
};

/** Faces du cube : [F, R, U] avec R×U = F. Doit rester identique à tools/bake.py et aux shaders. */
export const FACES: [V3, V3, V3][] = [
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
];
export const faceDir = (f: number, s: number, t: number): V3 => {
  const [F, R, U] = FACES[f];
  const a = Math.tan((s * Math.PI) / 4);
  const b = Math.tan((t * Math.PI) / 4);
  const x = F[0] + R[0] * a + U[0] * b;
  const y = F[1] + R[1] * a + U[1] * b;
  const z = F[2] + R[2] * a + U[2] * b;
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
export const dirToFace = (x: number, y: number, z: number) => {
  let f = 0;
  let best = -2;
  for (let i = 0; i < 6; i++) {
    const F = FACES[i][0];
    const d = F[0] * x + F[1] * y + F[2] * z;
    if (d > best) {
      best = d;
      f = i;
    }
  }
  const [, R, U] = FACES[f];
  const s = (Math.atan((R[0] * x + R[1] * y + R[2] * z) / best) * 4) / Math.PI;
  const t = (Math.atan((U[0] * x + U[1] * y + U[2] * z) / best) * 4) / Math.PI;
  return { f, s, t };
};
