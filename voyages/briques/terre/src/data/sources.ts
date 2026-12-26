/**
 * INTERFACE DONNÉES <-> AFFICHAGE.
 * L'affichage (terrain, nuages, détails) ne connaît que ces contrats ; on peut remplacer
 * une source sans toucher au rendu.
 *  - TerrainSource : textures GPU + échantillonnage CPU (implémentation : data/terrainData.ts).
 *  - WeatherSource : couverture nuageuse + systèmes tourbillonnaires. La manche 3 fournira
 *    sa météo simulée en implémentant ce contrat (voir planet/clouds/ProceduralWeather.ts).
 *  - Objets mobiles : voir layers/MobileLayer.ts (manche 2 : avions, navires).
 */
import type * as THREE from "three";

export interface GroundSample {
  height: number; // m (négatif = fond marin)
  land: boolean;
  lights: number; // 0..1
  forest: number; // 0..1
  conifer: number; // part de résineux dans la forêt
  sand: number;
  ice: number;
}

export interface PatchInfo {
  id: string;
  lat0: number;
  lat1: number;
  lon0: number;
  lon1: number;
}

export interface TerrainSource {
  heights: THREE.DataArrayTexture; // relief en mètres (R16F)
  patchHeights: THREE.DataArrayTexture;
  global: THREE.DataArrayTexture; // R teinte rouge des sols, G côte (SDF), B fleuves, A lumières
  matA: THREE.DataArrayTexture; // tropical, résineux, feuillus, herbes
  matB: THREE.DataArrayTexture; // sable, glace, neige janvier, neige juillet
  patch: THREE.DataArrayTexture; // encarts : (R libre), G côte, B fleuves, A lumières
  patches: PatchInfo[];
  sample(lat: number, lon: number): GroundSample;
  /** Versions légères de `sample`, sans allocation : altitude (m) ou terre ferme seulement. */
  ground(lat: number, lon: number): number;
  isLand(lat: number, lon: number): boolean;
}

export interface Cyclone {
  dir: [number, number, number];
  radius: number; // radians
  strength: number; // 0..1
  tropical: boolean;
}

export interface WeatherSource {
  /** temps en jours (horloge commune) */
  cyclones(days: number): Cyclone[];
  /** Fragment GLSL définissant `vec2 weather(vec3 dir)` : R = nuages bas, G = cirrus. */
  glsl: string;
}
