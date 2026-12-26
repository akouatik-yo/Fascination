/**
 * FRONTIÈRE SOURCE <-> AFFICHAGE DU TRAFIC (Manche 2).
 *
 * L'affichage (`TrafficRenderer`) ne connaît que `TrafficSource` et `TrafficStateView`.
 * On peut brancher indifféremment :
 *  - `SimulatedTrafficSource` (simulation crédible hors ligne, par défaut) ;
 *  - `LiveFeedAdapter` alimenté par un flux ADS-B (ex. OpenSky Network) et/ou AIS ;
 *  - un fichier d'enregistrement rejoué hors ligne.
 */

export type TrafficKind = "air" | "sea";

export type AirFamily = "widebody" | "narrowbody" | "regional" | "polar";
export type SeaFamily = "container" | "tanker" | "bulk" | "ferry" | "cruise" | "fishing" | "sail" | "tug";
export type VehicleFamily = AirFamily | SeaFamily;

export type FlightPhase = "taxi" | "climb" | "cruise" | "descent" | "waiting" | "underway" | "fishing";

/** Enregistrement daté tel que fourni par une source (simulée ou flux réel ADS-B / AIS). */
export interface TrafficRecord {
  id: string;
  kind: TrafficKind;
  family: VehicleFamily;
  timestamp: number; // ms UTC
  lat: number;
  lon: number;
  alt: number; // mètres (0 pour navires)
  heading: number; // degrés vrais 0..360
  speed: number; // m/s
  name: string; // indicatif / nom du navire
  operator: string; // compagnie / armateur (inventé en simulation)
  registration: string; // immatriculation / MMSI fictif
  origin: string;
  destination: string;
  originName: string;
  destName: string;
  eta?: number; // ms UTC
  phase: FlightPhase;
  progress: number; // 0..1 sur la liaison
  story?: string; // histoire cachée éventuelle
  /** Vrai si la position affichée est interpolée entre deux relevés réels. */
  interpolated?: boolean;
  /** Vrai si la position est estimée à l'estime (perte temporaire de signal). */
  estimated?: boolean;
  /** Âge en secondes de la dernière mesure réelle reçue (flux réel). */
  signalAgeSec?: number;
  /** Impact météo actif (contournement d'orage/cyclone, attente, ferry à quai, vent arrière/face). */
  weatherNote?: string;
  /** Gain (<0) ou perte (>0) de temps en minutes due aux courants-jets ou aux vagues. */
  weatherDeltaMin?: number;
  /** Vrai si la trajectoire a été modifiée (contournement, attente, abri) par la météo. */
  weatherDiverted?: boolean;
}

/**
 * Vue mémoire plate des objets actifs, réutilisée d'une image à l'autre pour éviter
 * toute allocation GC sur tablette.
 */
export interface TrafficStateView {
  count: number;
  ids: string[];
  kind: Uint8Array; // 0 = air, 1 = sea
  family: Uint8Array; // index dans FAMILY_LIST
  dirX: Float32Array; // vecteur unitaire 3D (repère planète)
  dirY: Float32Array;
  dirZ: Float32Array;
  fwdX: Float32Array; // direction tangente unitaire (cap)
  fwdY: Float32Array;
  fwdZ: Float32Array;
  lat: Float32Array;
  lon: Float32Array;
  alt: Float32Array; // mètres
  speed: Float32Array; // m/s
  heading: Float32Array; // degrés
  colorIdx: Uint8Array; // teinte de livrée fictive
  flags: Uint8Array; // bit 0 = a histoire, bit 1 = interpolé, bit 2 = estimé, bit 3 = en attente, bit 4 = origine filtrée
  alpha: Float32Array; // 0..1 (fondu d'entrée/sortie sur perte de signal)
  /**
   * Relais lu par la carte graphique, 16 nombres par objet :
   * départ (x, y, z, altitude), arrivée (x, y, z, altitude), cap de départ (x, y, z) et date, cap d'arrivée (x, y, z) et date.
   * Les dates sont en secondes depuis `epoch`. Les champs ci-dessus décrivent l'arrivée du relais.
   */
  gpu: Float32Array;
  epoch: number;
  /** 1 : vol qui se pose pendant le relais en cours */
  dying: Uint8Array;
  /** Tranches [début, fin[ modifiées à cette image */
  changed: number[];
}

export const FAMILY_LIST: VehicleFamily[] = [
  "widebody",
  "narrowbody",
  "regional",
  "polar",
  "container",
  "tanker",
  "bulk",
  "ferry",
  "cruise",
  "fishing",
  "sail",
  "tug",
];

export const FAMILY_INDEX: Record<VehicleFamily, number> = Object.fromEntries(
  FAMILY_LIST.map((f, i) => [f, i]),
) as Record<VehicleFamily, number>;

export const FAMILY_LABEL_FR: Record<VehicleFamily, string> = {
  widebody: "Long-courrier",
  narrowbody: "Moyen-courrier",
  regional: "Régional / insulaire",
  polar: "Polaire",
  container: "Porte-conteneurs",
  tanker: "Pétrolier / GNL",
  bulk: "Vraquier",
  ferry: "Ferry",
  cruise: "Paquebot",
  fishing: "Chalutier",
  sail: "Voilier",
  tug: "Remorqueur",
};

export interface HubInfo {
  id: string;
  kind: TrafficKind;
  code: string; // IATA ou code port
  name: string;
  country: string;
  lat: number;
  lon: number;
  elev: number;
  runwayHdg?: number;
  rank: number;
}

export interface HubScheduleEntry {
  id: string;
  name: string;
  family: VehicleFamily;
  otherCode: string;
  otherName: string;
  direction: "dep" | "arr";
  etaMin: number; // minutes avant arrivée ou depuis départ
  status: string;
}

export interface HubDetails {
  hub: HubInfo;
  departures: HubScheduleEntry[];
  arrivals: HubScheduleEntry[];
  /** Bouquet de routes [lat, lon][][] partant de ce hub */
  rays: [number, number][][];
}

export interface StoryItem {
  id: string;
  title: string;
  tease: string;
  kind: TrafficKind;
}

export interface TrafficTrack {
  past: [number, number, number][]; // [lat, lon, altM]
  future: [number, number, number][];
}

export interface TrafficFilter {
  enabled: boolean;
  air: boolean;
  sea: boolean;
  /** Si non vide, limite aux familles cochées. */
  families: Record<VehicleFamily, boolean>;
  /** Altitude minimale en mètres (pour les avions). */
  minAltM: number;
  /** Filtrer par provenance/destination (code IATA ou nom de port, vide = tout). */
  hubFilter: string;
}

export interface TrafficSource {
  readonly id: string;
  readonly label: string;
  readonly isSimulated: boolean;
  readonly maxObjects: number;
  /** Met à jour toute la vue plate à `simMs`. */
  update(simMs: number, out: TrafficStateView): void;
  /** Variante étalée : une tranche d'objets par image, en relais (voir `TrafficStateView.gpu`). */
  step?(simMs: number, rate: number, dt: number, out: TrafficStateView, camDir: [number, number, number], hiddenDot: number, followId: string | null): void;
  /** Fiche détaillée pour un objet sélectionné (à la demande). */
  getRecord(id: string, simMs: number): TrafficRecord | null;
  /** Trajectoire passée et prévue pour l'objet sélectionné. */
  getTrack(id: string, simMs: number): TrafficTrack | null;
  /** Liste des hubs (aéroports / ports) pour affichage et sélection. */
  getHubs(): HubInfo[];
  /** Fiche d'un hub : départs, arrivées et bouquet des routes. */
  getHubDetails(hubId: string, simMs: number): HubDetails | null;
  /** Histoires cachées dans ce trafic (optionnel). */
  getStories?(): StoryItem[];
  /** Filtrage par provenance/destination : indique si l'objet d'indice `i` touche ce hub. */
  matchesHub?(index: number, hubQuery: string): boolean;
}

export function createStateView(capacity: number): TrafficStateView {
  return {
    count: 0,
    ids: new Array(capacity),
    kind: new Uint8Array(capacity),
    family: new Uint8Array(capacity),
    dirX: new Float32Array(capacity),
    dirY: new Float32Array(capacity),
    dirZ: new Float32Array(capacity),
    fwdX: new Float32Array(capacity),
    fwdY: new Float32Array(capacity),
    fwdZ: new Float32Array(capacity),
    lat: new Float32Array(capacity),
    lon: new Float32Array(capacity),
    alt: new Float32Array(capacity),
    speed: new Float32Array(capacity),
    heading: new Float32Array(capacity),
    colorIdx: new Uint8Array(capacity),
    flags: new Uint8Array(capacity),
    alpha: new Float32Array(capacity),
    gpu: new Float32Array(capacity * 16),
    epoch: 0,
    dying: new Uint8Array(capacity),
    changed: [],
  };
}
