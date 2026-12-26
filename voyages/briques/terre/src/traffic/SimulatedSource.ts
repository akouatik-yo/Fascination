/**
 * SOURCE DE TRAFIC SIMULÉ (Manche 2) — clairement identifiée `isSimulated = true`.
 *
 * Fondée sur des données géographiques libres (OurAirports, OpenFlights, Natural Earth,
 * Eurostat MARNET). Compagnies, indicatifs, noms de navires et immatriculations sont
 * entièrement inventés.
 */
import KDBush from "kdbush";
import { D2R, EARTH_R, R2D, dirFromLatLon, type V3 } from "../core/geo";
import type { TerrainSource } from "../data/sources";
import type { WeatherGridSource, WeatherLite } from "../weather/types";
import aviationRaw from "../data/baked/aviation.json";
import maritimeRaw from "../data/baked/maritime.json";
import { applyLateralOffset, gcAngle, headingFromTangent, slerpAndTangent, tangentFromHeading } from "./geodesy";
import {
  FAMILY_INDEX,
  FAMILY_LABEL_FR,
  type AirFamily,
  type FlightPhase,
  type HubDetails,
  type HubInfo,
  type HubScheduleEntry,
  type SeaFamily,
  type StoryItem,
  type TrafficRecord,
  type TrafficSource,
  type TrafficStateView,
  type TrafficTrack,
} from "./types";

// Compagnies et armateurs 100 % inventés (jamais un vrai vol ni un vrai navire)
const AIRLINES = [
  ["Aérolys", "LYS"],
  ["Vents du Nord", "VDN"],
  ["Méridienne", "MRD"],
  ["Alizés Air", "ALZ"],
  ["Soleil d'Orient", "SOR"],
  ["Étoile Australe", "EAU"],
  ["Pacifica", "PCF"],
  ["Azur Express", "AZR"],
  ["Caravane Air", "CRV"],
  ["Boréale", "BRL"],
  ["Ciel d'Or", "CDR"],
  ["Horizon Bleu", "HBL"],
] as const;

const SHIP_OPERATORS = [
  "Compagnie des Trois Caps",
  "Armement Brise-Mer",
  "Lignes du Levant",
  "Navigation Boréale",
  "Messageries d'Écume",
  "Flotte des Alizés",
  "Transocéanique du Sud",
  "Armement Phare d'Or",
];

const SHIP_PREFIX: Record<SeaFamily, string[]> = {
  container: ["MV Écume", "MV Méridien", "MV Alizé", "MV Horizon", "MV Solstis", "MV Cap-Vert", "MV Grand Large"],
  tanker: ["MT Ambre", "MT Sirocco", "MT Levant", "MT Harmattan", "MT Zéphyr", "MT Estran"],
  bulk: ["MV Granit", "MV Basalte", "MV Roc-Nord", "MV Estran", "MV Mistral", "MV Borée"],
  ferry: ["Ferry Mouette", "Ferry Goéland", "Ferry Cormoran", "Ferry Stern", "Ferry Détroit"],
  cruise: ["Paquebot Perle", "Paquebot Nacre", "Paquebot Aurore", "Paquebot Solstice", "Paquebot Odyssée"],
  fishing: ["Chalutier Écumeur", "Chalutier Marée", "Chalutier Brume", "Chalutier Flot", "Chalutier Banc"],
  sail: ["Voilier Éole", "Voilier Embruns", "Voilier Sillage", "Voilier Albatros", "Voilier Houle"],
  tug: ["Remorqueur Titan", "Remorqueur Phare", "Remorqueur Roc", "Remorqueur Bastion"],
};

// PRNG déterministe rapide
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Airport {
  idx: number;
  iata: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  elev: number;
  rwyHdg: number;
  tz: number;
  degree: number;
  dir: V3;
}

interface Port {
  idx: number;
  name: string;
  country: string;
  lat: number;
  lon: number;
  role: string;
  dir: V3;
}

interface FlightSlot {
  id: string;
  from: number;
  to: number;
  /** Optionnel : point de passage intermédiaire (ex. rencontre au-dessus du pôle Nord) */
  via?: V3;
  family: AirFamily;
  depMin: number; // minutes UTC depuis 00:00 (0..1440)
  durMin: number; // durée de vol en minutes
  cruiseAlt: number; // m
  cruiseSpeed: number; // m/s
  distM: number;
  omega: number; // radians
  airlineIdx: number;
  callsign: string;
  reg: string;
  colorIdx: number;
  story?: string;
  storyTitle?: string;
}

interface PolyRoute {
  name: string;
  family: SeaFamily;
  from: string;
  to: string;
  pts: [number, number][];
  dirs: V3[];
  cumDistM: Float64Array; // longueur cumulée en mètres
  totalDistM: number;
  allowTss: boolean;
}

interface ShipSlot {
  id: string;
  mode: "route" | "anchorage" | "fishing" | "tug";
  family: SeaFamily;
  routeIdx: number; // pour mode === "route"
  reverse: boolean;
  phase0: number; // 0..1
  speed: number; // m/s
  periodMs: number;
  /** Pour mouillage / pêche / remorqueur */
  centerLat: number;
  centerLon: number;
  radiusDeg: number;
  laneOffsetM: number; // décalage tribord (rails de circulation)
  name: string;
  operator: string;
  mmsi: string;
  origin: string;
  destination: string;
  colorIdx: number;
  story?: string;
  storyTitle?: string;
  delayNote?: string;
}

const TMP6 = new Float64Array(6);

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Choisit le QFU de piste (hdg ou hdg+180) le mieux aligné avec le cap d'approche. */
function bestRunwayHeading(rwyHdg: number, approachHdg: number) {
  const d1 = Math.abs((((rwyHdg - approachHdg + 540) % 360) - 180));
  const alt = (rwyHdg + 180) % 360;
  const d2 = Math.abs((((alt - approachHdg + 540) % 360) - 180));
  return d1 <= d2 ? rwyHdg : alt;
}

export class SimulatedTrafficSource implements TrafficSource {
  readonly id = "simulated";
  readonly label = "Trafic simulé (données libres)";
  readonly isSimulated = true;
  readonly maxObjects: number;

  private airports: Airport[] = [];
  private airportByIata = new Map<string, number>();
  private ports: Port[] = [];
  private portByName = new Map<string, number>();
  private hubs: HubInfo[] = [];
  private hubIndex: KDBush;
  private flights: FlightSlot[] = [];
  private polyRoutes: PolyRoute[] = [];
  private ships: ShipSlot[] = [];
  private idToSlot = new Map<string, { kind: "air" | "sea"; idx: number }>();
  private stories: StoryItem[] = [];
  private terrain?: TerrainSource;
  private weather?: WeatherGridSource;

  // Cache de l'indexation des créneaux vers la vue plate (1 slot = 1 indice fixe)
  private totalSlots: number;

  setWeatherSource(w: WeatherGridSource) {
    this.weather = w;
  }

  constructor(terrain?: TerrainSource, weather?: WeatherGridSource) {
    this.terrain = terrain;
    this.weather = weather;
    const rnd = mulberry32(20260402);

    // 1. Aéroports (OurAirports)
    for (let i = 0; i < aviationRaw.airports.length; i++) {
      const [iata, city, country, lat, lon, elev, rwyHdg, tz, degree] = aviationRaw.airports[i] as [
        string, string, string, number, number, number, number, number, number,
      ];
      const ap: Airport = { idx: i, iata, city, country, lat, lon, elev, rwyHdg, tz, degree, dir: dirFromLatLon(lat, lon) };
      this.airports.push(ap);
      this.airportByIata.set(iata, i);
      this.hubs.push({
        id: "AP:" + iata,
        kind: "air",
        code: iata,
        name: city,
        country,
        lat,
        lon,
        elev,
        runwayHdg: rwyHdg,
        rank: degree,
      });
    }

    // 2. Ports (Natural Earth / Eurostat)
    for (let i = 0; i < maritimeRaw.ports.length; i++) {
      const [name, country, lat, lon, role] = maritimeRaw.ports[i] as [string, string, number, number, string];
      const port: Port = { idx: i, name, country, lat, lon, role, dir: dirFromLatLon(lat, lon) };
      this.ports.push(port);
      this.portByName.set(name, i);
      this.hubs.push({
        id: "PT:" + name,
        kind: "sea",
        code: name.slice(0, 3).toUpperCase(),
        name,
        country,
        lat,
        lon,
        elev: 0,
        rank: role === "hub" ? 120 : role === "canal" ? 100 : 50,
      });
    }

    // Index spatial KDBush des hubs (lon, lat)
    this.hubIndex = new KDBush(this.hubs.length);
    for (const h of this.hubs) this.hubIndex.add(h.lon, h.lat);
    this.hubIndex.finish();

    // 3. Précalcul des polylignes maritimes MARNET
    for (const r of maritimeRaw.routes) {
      const pts: [number, number][] = [];
      const dirs: V3[] = [];
      for (let i = 0; i < r.pts.length; i += 2) {
        const la = r.pts[i];
        const lo = r.pts[i + 1];
        pts.push([la, lo]);
        dirs.push(dirFromLatLon(la, lo));
      }
      const cum = new Float64Array(pts.length);
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        acc += gcAngle(...dirs[i - 1], ...dirs[i]) * EARTH_R;
        cum[i] = acc;
      }
      this.polyRoutes.push({
        name: r.name,
        family: r.family as SeaFamily,
        from: r.from,
        to: r.to,
        pts,
        dirs,
        cumDistM: cum,
        totalDistM: Math.max(1, acc),
        allowTss: r.family === "container" || r.family === "tanker" || r.family === "bulk",
      });
    }

    // 4. Construction des vols simulés (~3 500 créneaux)
    this.buildFlights(rnd);

    // 5. Construction des navires simulés (~2 150 navires)
    this.buildShips(rnd);

    // 6. Histoires minuscules cachées (remplacent ou s'ajoutent en tête pour être toujours actives)
    this.injectStories();

    this.totalSlots = this.flights.length + this.ships.length;
    this.maxObjects = this.totalSlots;
    for (let i = 0; i < this.flights.length; i++) this.idToSlot.set(this.flights[i].id, { kind: "air", idx: i });
    for (let i = 0; i < this.ships.length; i++) this.idToSlot.set(this.ships[i].id, { kind: "sea", idx: i });
  }

  /** Tire une heure de départ locale réaliste (0..1440 min), avec vague transatlantique. */
  private sampleDepartureLocalMin(from: Airport, to: Airport, rnd: () => number): number {
    // Détection couloir Atlantique Nord
    const fromNA = from.lon < -50 && from.lat > 24;
    const toEU = to.lon > -15 && to.lon < 35 && to.lat > 34;
    const fromEU = from.lon > -15 && from.lon < 35 && from.lat > 34;
    const toNA = to.lon < -50 && to.lat > 24;
    if (fromNA && toEU && rnd() < 0.78) {
      // vague vers l'Est : départs le soir local US (17h-23h)
      return (17 * 60 + rnd() * 6 * 60) % 1440;
    }
    if (fromEU && toNA && rnd() < 0.78) {
      // retour vers l'Ouest : départs de jour Europe (09h-16h30)
      return (9 * 60 + rnd() * 7.5 * 60) % 1440;
    }
    // Courbe diurne classique : calme profond entre 00h et 05h30, pics matin (07h-10h) et soir (16h-21h)
    for (let tries = 0; tries < 8; tries++) {
      const h = rnd() * 24;
      const activity =
        h < 5.2
          ? 0.09
          : h < 7.0
            ? 0.35 + (h - 5.2) * 0.35
            : h < 11.0
              ? 0.98
              : h < 15.5
                ? 0.78
                : h < 21.0
                  ? 0.95
                  : Math.max(0.15, 0.95 - (h - 21) * 0.27);
      if (rnd() < activity) return h * 60;
    }
    return (7 + rnd() * 14) * 60;
  }

  private buildFlights(rnd: () => number) {
    let seq = 1;
    for (const [aIdx, bIdx, weight] of aviationRaw.routes as [number, number, number][]) {
      const apA = this.airports[aIdx];
      const apB = this.airports[bIdx];
      const omega = gcAngle(...apA.dir, ...apB.dir);
      const distM = omega * EARTH_R;
      if (distM < 35000) continue;

      const family: AirFamily =
        distM > 3600000 ? "widebody" : distM > 680000 ? "narrowbody" : "regional";

      // Nombre de créneaux quotidiens sur cette paire (pondéré par densité OpenFlights + durée)
      const baseSpeed = family === "widebody" ? 248 : family === "narrowbody" ? 225 : 155; // m/s
      const durMin = Math.max(22, distM / baseSpeed / 60 + 18); // +18 min montée/approche
      // Plus le vol est long, moins il faut de départs pour maintenir des avions en l'air simultanément
      // Nombre de vols calibré pour obtenir ~2 000 à 2 700 avions simultanés en l'air
      const rawPerDir = Math.max(1, Math.round(Math.pow(weight, 0.78) * (distM > 3600000 ? 0.95 : 1.55)));
      const perDir = Math.min(family === "widebody" ? 10 : 14, rawPerDir);

      for (const dirFlag of [0, 1]) {
        const fromIdx = dirFlag === 0 ? aIdx : bIdx;
        const toIdx = dirFlag === 0 ? bIdx : aIdx;
        const from = this.airports[fromIdx];
        const to = this.airports[toIdx];
        for (let k = 0; k < perDir; k++) {
          if (this.flights.length >= 4350) return;
          const localMin = this.sampleDepartureLocalMin(from, to, rnd);
          const depMin = ((localMin - from.tz * 60) % 1440 + 1440) % 1440;
          const airlineIdx = Math.floor(rnd() * AIRLINES.length);
          const [, code] = AIRLINES[airlineIdx];
          const num = 100 + ((seq * 37) % 890);
          const cruiseSpeed = baseSpeed * (0.94 + rnd() * 0.12);
          const cruiseAlt =
            family === "widebody"
              ? 10600 + Math.round(rnd() * 6) * 300
              : family === "narrowbody"
                ? 9400 + Math.round(rnd() * 5) * 300
                : Math.min(7600, 3800 + Math.round((distM / 700000) * 3200));
          const regLetter = String.fromCharCode(65 + (seq % 26)) + String.fromCharCode(65 + ((seq * 7) % 26));
          this.flights.push({
            id: `AIR-${seq}`,
            from: fromIdx,
            to: toIdx,
            family,
            depMin,
            durMin: durMin * (0.96 + rnd() * 0.08),
            cruiseAlt,
            cruiseSpeed,
            distM,
            omega,
            airlineIdx,
            callsign: `${code} ${num}`,
            reg: `Z-${regLetter}${String(seq % 99).padStart(2, "0")}`,
            colorIdx: airlineIdx,
          });
          seq++;
        }
      }
    }
  }

  private buildShips(rnd: () => number) {
    let seq = 1;
    // A. Navires sur les 58 grandes routes MARNET
    for (let rIdx = 0; rIdx < this.polyRoutes.length; rIdx++) {
      const r = this.polyRoutes[rIdx];
      const rawWeight = maritimeRaw.routes[rIdx].weight;
      // Densité réaliste proportionnelle au poids + longueur de la route
      const count = Math.max(
        r.family === "sail" ? 2 : 6,
        Math.min(76, Math.round(rawWeight * (r.totalDistM > 6000000 ? 3.2 : r.family === "ferry" ? 1.4 : 2.1))),
      );
      for (let k = 0; k < count; k++) {
        if (this.ships.length >= 1650) break;
        const reverse = k % 2 === 1;
        const baseKts =
          r.family === "container"
            ? 18 + rnd() * 4
            : r.family === "tanker"
              ? 13 + rnd() * 3
              : r.family === "bulk"
                ? 12 + rnd() * 2.5
                : r.family === "cruise"
                  ? 19 + rnd() * 3
                  : r.family === "ferry"
                    ? 21 + rnd() * 4
                    : 8 + rnd() * 4;
        const speed = baseKts * 0.514444; // m/s
        // Pour que les navires avancent de façon crédible à la vitesse réelle et fascinent en accéléré :
        const periodMs = (r.totalDistM / speed) * 1000;
        const prefixes = SHIP_PREFIX[r.family];
        const name = `${prefixes[seq % prefixes.length]} ${["I", "II", "III", "IV", "V", "VI", "VII", "Nord", "Sud", "Est"][seq % 10]}`;
        this.ships.push({
          id: `SEA-${seq}`,
          mode: "route",
          family: r.family,
          routeIdx: rIdx,
          reverse,
          phase0: (k + rnd() * 0.85) / count,
          speed,
          periodMs,
          centerLat: 0,
          centerLon: 0,
          radiusDeg: 0,
          laneOffsetM: r.allowTss ? 2400 + rnd() * 1400 : 0,
          name,
          operator: SHIP_OPERATORS[seq % SHIP_OPERATORS.length],
          mmsi: String(900000000 + seq * 137),
          origin: reverse ? r.to : r.from,
          destination: reverse ? r.from : r.to,
          colorIdx: seq % 10,
        });
        seq++;
      }
    }

    const pickWaterPoint = (baseLat: number, baseLon: number, spreadLat: number, spreadLon: number) => {
      for (let tries = 0; tries < 14; tries++) {
        const la = baseLat + (rnd() - 0.5) * spreadLat;
        const lo = baseLon + (rnd() - 0.5) * spreadLon;
        if (!this.terrain || !this.terrain.isLand(la, lo)) return [la, lo] as const;
      }
      return [baseLat, baseLon] as const;
    };

    // B. Files d'attente devant canaux et grands ports (tous garantis en mer)
    for (const [label, lat, lon, count] of maritimeRaw.anchorages as [string, number, number, number, string][]) {
      const [safeLat, safeLon] = pickWaterPoint(lat, lon, 0.04, 0.04);
      for (let k = 0; k < count; k++) {
        const fam: SeaFamily = k % 3 === 0 ? "tanker" : k % 3 === 1 ? "container" : "bulk";
        const prefixes = SHIP_PREFIX[fam];
        const [cLat, cLon] = pickWaterPoint(safeLat, safeLon, 0.16, 0.2);
        this.ships.push({
          id: `SEA-${seq}`,
          mode: "anchorage",
          family: fam,
          routeIdx: -1,
          reverse: false,
          phase0: k / count,
          speed: 0.4 + rnd() * 0.6,
          periodMs: 3600000 * (3 + rnd() * 3),
          centerLat: cLat,
          centerLon: cLon,
          radiusDeg: 0.025 + rnd() * 0.03,
          laneOffsetM: 0,
          name: `${prefixes[seq % prefixes.length]} · File #${k + 1}`,
          operator: SHIP_OPERATORS[seq % SHIP_OPERATORS.length],
          mmsi: String(910000000 + seq * 97),
          origin: "En approche",
          destination: label,
          colorIdx: seq % 10,
        });
        seq++;
      }
    }

    // C. Flottilles de pêche sur les hauts-fonds (tous garantis en mer)
    for (const [label, lat, lon, rad, count] of maritimeRaw.fishing as [string, number, number, number, number][]) {
      for (let k = 0; k < count; k++) {
        const prefixes = SHIP_PREFIX.fishing;
        const [cLat, cLon] = pickWaterPoint(lat, lon, rad * 0.85, rad * 1.0);
        this.ships.push({
          id: `SEA-${seq}`,
          mode: "fishing",
          family: "fishing",
          routeIdx: -1,
          reverse: k % 2 === 1,
          phase0: rnd(),
          speed: 3.5 + rnd() * 2.5,
          periodMs: 3600000 * (4 + rnd() * 6),
          centerLat: cLat,
          centerLon: cLon,
          radiusDeg: 0.12 + rnd() * 0.18,
          laneOffsetM: 0,
          name: `${prefixes[seq % prefixes.length]} ${seq % 90}`,
          operator: "Coopérative Maritime",
          mmsi: String(920000000 + seq * 83),
          origin: label,
          destination: label,
          colorIdx: seq % 10,
        });
        seq++;
      }
    }

    // D. Remorqueurs autour des grands ports et canaux
    for (const port of this.ports) {
      if (port.role !== "hub" && port.role !== "canal") continue;
      for (let k = 0; k < 2; k++) {
        this.ships.push({
          id: `SEA-${seq}`,
          mode: "tug",
          family: "tug",
          routeIdx: -1,
          reverse: k === 1,
          phase0: rnd(),
          speed: 5.5 + rnd() * 2,
          periodMs: 3600000 * (1.5 + rnd()),
          centerLat: port.lat,
          centerLon: port.lon,
          radiusDeg: 0.06 + rnd() * 0.04,
          laneOffsetM: 0,
          name: `Remorqueur ${port.name} ${k + 1}`,
          operator: `Pilotage de ${port.name}`,
          mmsi: String(930000000 + seq * 71),
          origin: port.name,
          destination: port.name,
          colorIdx: 8,
        });
        seq++;
      }
    }
  }

  /** Injecte 11 histoires minuscules cachées dans le trafic, toutes actives et trouvables. */
  private injectStories() {
    const addStoryFlight = (
      id: string,
      fromIata: string,
      toIata: string,
      family: AirFamily,
      depMin: number,
      durMin: number,
      cruiseAlt: number,
      cruiseSpeed: number,
      callsign: string,
      reg: string,
      airlineIdx: number,
      title: string,
      story: string,
      via?: V3,
    ) => {
      const f = this.airportByIata.get(fromIata);
      const t = this.airportByIata.get(toIata);
      if (f === undefined || t === undefined) return;
      const apF = this.airports[f];
      const apT = this.airports[t];
      const omega = gcAngle(...apF.dir, ...apT.dir);
      const slot: FlightSlot = {
        id,
        from: f,
        to: t,
        via,
        family,
        depMin,
        durMin,
        cruiseAlt,
        cruiseSpeed,
        distM: omega * EARTH_R,
        omega,
        airlineIdx,
        callsign,
        reg,
        colorIdx: airlineIdx,
        story,
        storyTitle: title,
      };
      this.flights.push(slot);
      this.stories.push({ id, title, tease: story.slice(0, 74) + "…", kind: "air" });
    };

    // 1 & 2. La rencontre au-dessus du pôle Nord (se croisent chaque jour vers 12h00 UTC près de 89° N)
    const northPoleVia = dirFromLatLon(89.2, 40);
    addStoryFlight(
      "STORY-POLE-1", "CDG", "HND", "widebody", 360, 720, 11800, 255, "AURORE 01", "Z-PN001", 0,
      "Rencontre au pôle Nord (Aurore 01)",
      "Chaque jour à midi UTC, Aurore 01 (Paris–Tokyo) et Boréal 02 (New York–Séoul) se croisent au-dessus du 89e parallèle et échangent un salut de stroboscopes dans le silence arctique.",
      northPoleVia,
    );
    addStoryFlight(
      "STORY-POLE-2", "JFK", "ICN", "widebody", 330, 780, 11400, 255, "BORÉAL 02", "Z-PN002", 9,
      "Rencontre au pôle Nord (Boréal 02)",
      "Jumeau polaire d'Aurore 01 : parti de New York vers Séoul, il passe le toit du monde à 12h00 UTC, mille pieds sous son voisin venu de Paris.",
      northPoleVia,
    );

    // 3. L'avion solitaire vers l'Antarctique
    addStoryFlight(
      "STORY-ANTARCTIC", "CHC", "MCM", "polar", 0, 440, 8200, 165, "BRISE AUSTRALE 7", "Z-AQ007", 5,
      "L'avion solitaire de l'Antarctique",
      "Quadrimoteur polaire ravitailleur entre Christchurch et la base de McMurdo : quatre heures au-dessus des icebergs de l'océan Austral, seul sur la fréquence.",
    );

    // 4. L'ultra-long-courrier des antipodes (traverse le méridien 180°)
    addStoryFlight(
      "STORY-ULR", "SIN", "JFK", "widebody", 120, 1120, 12200, 260, "MÉRIDIEN 99", "Z-UL099", 4,
      "Méridien 99, l'ultra-long-courrier",
      "Dix-huit heures sans escale de Singapour à New York en franchissant la ligne de changement de date : les passagers vivent deux levers de soleil dans la même journée.",
    );

    // 5. Le petit saut de puce insulaire d'Hawaï (croise les baleines)
    addStoryFlight(
      "STORY-HAWAII", "HNL", "OGG", "regional", 0, 38, 3400, 125, "TI-OISEAU 4", "Z-HW004", 3,
      "Le saut de puce d'Hawaï",
      "Un petit bimoteur insulaire entre Honolulu et Maui qui vole assez bas pour que le pilote annonce les baleines à bosse au micro de la cabine.",
    );

    // 6. Le courrier des Andes (frôle l'Aconcagua)
    addStoryFlight(
      "STORY-ANDES", "SCL", "MDZ", "regional", 15, 42, 6400, 145, "CONDOR 12", "Z-AN012", 10,
      "Le courrier de la Cordillère",
      "Quarante minutes entre Santiago et Mendoza, juste assez haut pour passer l'épaule enneigée de l'Aconcagua sous le vent des Andes.",
    );

    // 7. Le ferry toujours en retard (Calais <-> Douvres)
    const calaisRoute = this.polyRoutes.findIndex((r) => r.from === "Calais" && r.to === "Douvres");
    if (calaisRoute >= 0) {
      const s: ShipSlot = {
        id: "STORY-FERRY",
        mode: "route",
        family: "ferry",
        routeIdx: calaisRoute,
        reverse: false,
        phase0: 0.25,
        speed: 10.2,
        periodMs: 5400000,
        centerLat: 0,
        centerLon: 0,
        radiusDeg: 0,
        laneOffsetM: 0,
        name: "L'Albatros de 18h15",
        operator: "Traversées du Détroit",
        mmsi: "999181500",
        origin: "Calais",
        destination: "Douvres",
        colorIdx: 2,
        storyTitle: "Le ferry toujours en retard",
        story: "Depuis douze ans, L'Albatros de 18h15 part systématiquement à 18h32 — toujours un dernier camion récalcitrant sur la rampe. Les mouettes connaissent son horaire mieux que le panneau du port.",
        delayNote: "+17 min de retard (comme toujours)",
      };
      this.ships.push(s);
      this.stories.push({ id: s.id, title: s.storyTitle!, tease: s.story!.slice(0, 74) + "…", kind: "sea" });
    }

    // 8. Le voilier qui fait le tour du monde (route des Trois Caps)
    const rtwRoute = this.polyRoutes.findIndex((r) => r.name.includes("Trois Caps"));
    if (rtwRoute >= 0) {
      const r = this.polyRoutes[rtwRoute];
      const s: ShipSlot = {
        id: "STORY-RTW",
        mode: "route",
        family: "sail",
        routeIdx: rtwRoute,
        reverse: false,
        phase0: 0.14,
        speed: 8.5, // ~16.5 nds moyenne de course au large
        periodMs: (r.totalDistM / 8.5) * 1000,
        centerLat: 0,
        centerLon: 0,
        radiusDeg: 0,
        laneOffsetM: 0,
        name: "Vent d'Écume (Tour du monde)",
        operator: "Solitaire des Trois Caps",
        mmsi: "999000360",
        origin: "Les Sables-d'Olonne",
        destination: "Les Sables-d'Olonne",
        colorIdx: 0,
        storyTitle: "Le voilier du tour du monde",
        story: "Parti des Sables-d'Olonne sans escale, Vent d'Écume laisse Bonne-Espérance, Leeuwin et le Cap Horn à bâbord. À bord, une bouilloire, trois cirés et quarante mille milles de houle.",
      };
      this.ships.push(s);
      this.stories.push({ id: s.id, title: s.storyTitle!, tease: s.story!.slice(0, 74) + "…", kind: "sea" });
    }

    // 9. Le vieux cargo qui attend Suez depuis trois jours
    const sSuez: ShipSlot = {
      id: "STORY-SUEZ",
      mode: "anchorage",
      family: "bulk",
      routeIdx: -1,
      reverse: false,
      phase0: 0.1,
      speed: 0.35,
      periodMs: 14400000,
      centerLat: 31.46,
      centerLon: 32.36,
      radiusDeg: 0.045,
      laneOffsetM: 0,
      name: "MV Lenteur",
      operator: "Compagnie des Vieux Bassins",
      mmsi: "999333001",
      origin: "Le Pirée",
      destination: "Canal de Suez (convoi sud)",
      colorIdx: 5,
      storyTitle: "En attente devant Suez",
      story: "Troisième jour au mouillage devant Port-Saïd. L'équipage a repeint le bastingage deux fois et joue aux cartes en regardant passer les géants porte-conteneurs.",
    };
    this.ships.push(sSuez);
    this.stories.push({ id: sSuez.id, title: sSuez.storyTitle!, tease: sSuez.story!.slice(0, 74) + "…", kind: "sea" });

    // 10. Le paquebot illuminé de Méditerranée
    const medCruise = this.polyRoutes.findIndex((r) => r.name.includes("Croisière Méditerranée"));
    if (medCruise >= 0) {
      const r = this.polyRoutes[medCruise];
      const s: ShipSlot = {
        id: "STORY-CRUISE",
        mode: "route",
        family: "cruise",
        routeIdx: medCruise,
        reverse: false,
        phase0: 0.42,
        speed: 10.0,
        periodMs: (r.totalDistM / 10.0) * 1000,
        centerLat: 0,
        centerLon: 0,
        radiusDeg: 0,
        laneOffsetM: 0,
        name: "Étoile de Nacre",
        operator: "Croisières du Levant",
        mmsi: "999777888",
        origin: "Marseille",
        destination: "Le Pirée",
        colorIdx: 1,
        storyTitle: "Le paquebot illuminé",
        story: "La nuit, on reconnaît Étoile de Nacre à dix milles : trois rangées de hublots dorés et un orchestre qui joue encore sur le pont supérieur quand le phare de Corse s'efface.",
      };
      this.ships.push(s);
      this.stories.push({ id: s.id, title: s.storyTitle!, tease: s.story!.slice(0, 74) + "…", kind: "sea" });
    }

    // 11. Le chalutier obstiné du Dogger Bank
    const sFish: ShipSlot = {
      id: "STORY-DOGGR",
      mode: "fishing",
      family: "fishing",
      routeIdx: -1,
      reverse: false,
      phase0: 0.3,
      speed: 4.1,
      periodMs: 18000000,
      centerLat: 54.88,
      centerLon: 2.55,
      radiusDeg: 0.19,
      laneOffsetM: 0,
      name: "L'Écumeur du Dogger",
      operator: "Armement Artisanal de la Mer du Nord",
      mmsi: "999444222",
      origin: "Hauts-fonds du Dogger Bank",
      destination: "Rotterdam",
      colorIdx: 3,
      storyTitle: "Le chalutier du Dogger Bank",
      story: "Jour et nuit, L'Écumeur dessine de grands huit patients au-dessus des bancs de sable immergés de la mer du Nord, escorté par un nuage de mouettes.",
    };
    this.ships.push(sFish);
    this.stories.push({ id: sFish.id, title: sFish.storyTitle!, tease: sFish.story!.slice(0, 74) + "…", kind: "sea" });
  }

  getStories() {
    return this.stories;
  }

  /** Météo au point donné, version légère quand la source la propose. */
  private wx(lat: number, lon: number): WeatherLite {
    const w = this.weather!;
    return w.sampleLite ? w.sampleLite(lat, lon) : w.sample(lat, lon);
  }

  getHubs() {
    return this.hubs;
  }

  /** Évalue un vol à l'instant `simMs` en intégrant vents (courants-jets), contournements d'orages/cyclones et attentes. */
  private evalFlight(fl: FlightSlot, simMs: number, brief = false): {
    active: boolean;
    dir: V3;
    fwd: V3;
    lat: number;
    lon: number;
    alt: number;
    speed: number;
    heading: number;
    phase: FlightPhase;
    progress: number;
    eta: number;
    weatherNote?: string;
    weatherDeltaMin?: number;
    weatherDiverted?: boolean;
    tailwindMs?: number;
  } {
    const apF = this.airports[fl.from];
    const apT = this.airports[fl.to];
    // Un avion court/moyen-courrier assure plusieurs rotations dans sa plage diurne
    // (ex. 3 à 4 rotations entre le matin et le soir local), tout en dormant la nuit locale !
    const isStoryLoop = fl.id.startsWith("STORY-") && fl.durMin < 500;
    const isTransatl =
      (apF.lon < -50 && apF.lat > 24 && apT.lon > -15 && apT.lon < 35 && apT.lat > 34) ||
      (apF.lon > -15 && apF.lon < 35 && apF.lat > 34 && apT.lon < -50 && apT.lat > 24);
    const rotations = isStoryLoop ? 1 : isTransatl || fl.durMin > 360 ? 1 : fl.durMin > 160 ? 3 : 5;
    const cycleMin = isStoryLoop ? fl.durMin + 14 : 1440;
    const dayMin = ((simMs / 60000) % cycleMin + cycleMin) % cycleMin;
    const spacing = fl.durMin + 42; // durée de vol + 42 min d'escale au sol
    let elapsed = -1;
    for (let rot = 0; rot < rotations; rot++) {
      const start = (fl.depMin + rot * spacing) % cycleMin;
      let e = dayMin - start;
      if (e < 0) e += cycleMin;
      if (e <= fl.durMin + 2.5) {
        // Pour les multi-rotations, respecter le calme nocturne local de l'aéroport de départ (00h30-05h00)
        const localStartH = (((start / 60 + apF.tz) % 24) + 24) % 24;
        if (rot > 0 && localStartH > 0.4 && localStartH < 5.0) continue;
        elapsed = e;
        break;
      }
    }
    if (elapsed < 0) {
      return {
        active: false,
        dir: apF.dir,
        fwd: [0, 1, 0],
        lat: apF.lat,
        lon: apF.lon,
        alt: apF.elev,
        speed: 0,
        heading: apF.rwyHdg,
        phase: "taxi",
        progress: 0,
        eta: simMs,
      };
    }

    const progress = Math.max(0, Math.min(1, elapsed / fl.durMin));

    // Position orthodromique (ou en 2 arcs via le pôle Nord pour la rencontre polaire)
    if (fl.via) {
      if (progress < 0.5) {
        const om = gcAngle(...apF.dir, ...fl.via);
        slerpAndTangent(...apF.dir, ...fl.via, om, progress * 2, TMP6);
      } else {
        const om = gcAngle(...fl.via, ...apT.dir);
        slerpAndTangent(...fl.via, ...apT.dir, om, (progress - 0.5) * 2, TMP6);
      }
    } else {
      slerpAndTangent(...apF.dir, ...apT.dir, fl.omega, progress, TMP6);
    }

    let weatherNote: string | undefined;
    let weatherDeltaMin = 0;
    let weatherDiverted = false;
    let tailwindMs = 0;

    let px = TMP6[0], py = TMP6[1], pz = TMP6[2];
    let fx = TMP6[3], fy = TMP6[4], fz = TMP6[5];
    let lat = Math.asin(Math.max(-1, Math.min(1, py))) * R2D;
    let lon = Math.atan2(px, pz) * R2D;
    let hdg = headingFromTangent(px, py, pz, fx, fy, fz);

    // ---- Réponse réelle du vol à la météo ----
    if (this.weather) {
      const w = this.wx(lat, lon);
      // 1. Courants-jets : composante du vent sur la route (en altitude ≈ 1,45× vent surface)
      const hRad = hdg * D2R;
      tailwindMs = (w.u * Math.sin(hRad) + w.v * Math.cos(hRad)) * 1.45;
      const effSpeed = Math.max(95, fl.cruiseSpeed + tailwindMs);
      weatherDeltaMin = Math.round((fl.distM / effSpeed - fl.distM / fl.cruiseSpeed) / 60);

      // 2. Contournement doux d'un cyclone tropical ou d'un fort orage convectif
      let offsetM = 0;
      const endFade = smoothstep(0.03, 0.12, progress) * smoothstep(0.03, 0.12, 1 - progress);
      if (endFade > 0.05) {
        for (const st of this.weather.getStorms()) {
          if (!st.tropical || st.maxWindMs < 28) continue;
          const cosL = Math.max(0.2, Math.cos(st.lat * D2R));
          let dl = lon - st.lon;
          if (dl > 180) dl -= 360;
          if (dl < -180) dl += 360;
          const dxKm = dl * cosL * 111.32;
          const dyKm = (lat - st.lat) * 111.32;
          const rKm = Math.hypot(dxKm, dyKm);
          const safeKm = st.radiusKm * 0.72;
          if (rKm < safeKm) {
            // Décaler vers le bord le plus dégagé (perpendiculairement au cap)
            const side = dxKm * Math.cos(hRad) - dyKm * Math.sin(hRad) >= 0 ? 1 : -1;
            const push = (safeKm - rKm) * 1000 * endFade;
            offsetM = side * Math.min(420000, push);
            weatherDiverted = true;
            weatherNote = `Contournement du cyclone ${st.name} (vents ${Math.round(st.maxWindMs * 3.6)} km/h)`;
            weatherDeltaMin += Math.round(Math.abs(offsetM) / 14000);
            break;
          }
        }
        if (!weatherDiverted && w.rain > 14.5 && w.cloudHigh > 0.5) {
          offsetM = 115000 * endFade * (fl.airlineIdx % 2 === 0 ? 1 : -1);
          weatherDiverted = true;
          weatherNote = `Contournement d'une cellule orageuse (${Math.round(w.rain)} mm/h)`;
          weatherDeltaMin += 9;
        }
      }

      if (Math.abs(offsetM) > 1000) {
        applyLateralOffset(TMP6, offsetM);
        px = TMP6[0]; py = TMP6[1]; pz = TMP6[2];
        lat = Math.asin(Math.max(-1, Math.min(1, py))) * R2D;
        lon = Math.atan2(px, pz) * R2D;
      }

      if (!brief && !weatherNote && Math.abs(weatherDeltaMin) >= 8) {
        weatherNote =
          weatherDeltaMin < 0
            ? `Porté par le courant-jet (${Math.abs(weatherDeltaMin)} min gagnées)`
            : `Vent de face soutenu (+${weatherDeltaMin} min)`;
      }
    }

    const eta = simMs + Math.max(0, (fl.durMin - elapsed + weatherDeltaMin) * 60000);

    // Profil d'altitude réaliste : montée, croisière, descente (jamais d'apparition en plein ciel)
    const distDone = progress * fl.distM;
    const distLeft = (1 - progress) * fl.distM;
    const climbLen = Math.min(fl.distM * 0.34, 165000);
    const descLen = Math.min(fl.distM * 0.38, 195000);

    let alt = fl.cruiseAlt;
    let speed = Math.max(90, fl.cruiseSpeed + tailwindMs);
    let phase: FlightPhase = "cruise";

    // 3. Aéroport de destination fermé (tempête / blizzard) -> circuit d'attente !
    if (this.weather && distLeft < 130000 && distLeft > 8000) {
      const wDest = this.wx(apT.lat, apT.lon);
      if (wDest.windSpeed > 25 || wDest.rain > 22) {
        const holdAng = ((simMs / 90000) % (Math.PI * 2));
        const rDeg = 0.28;
        const cosL = Math.max(0.25, Math.cos(lat * D2R));
        lat += Math.sin(holdAng) * rDeg;
        lon += (Math.cos(holdAng) * rDeg) / cosL;
        [px, py, pz] = dirFromLatLon(lat, lon);
        hdg = ((Math.atan2(-Math.sin(holdAng), Math.cos(holdAng)) * R2D) % 360 + 360) % 360;
        [fx, fy, fz] = tangentFromHeading(lat, lon, hdg);
        alt = apT.elev + 3200;
        speed = 135;
        phase = "waiting";
        weatherDiverted = true;
        weatherNote = `Attente — ${apT.city} fermé (${wDest.temp < 1 ? "blizzard" : "orage violent"})`;
      }
    }

    if (phase !== "waiting") {
      if (distDone < climbLen) {
        const k = smoothstep(0, 1, distDone / climbLen);
        alt = apF.elev + (fl.cruiseAlt - apF.elev) * Math.pow(k, 0.78);
        speed = Math.max(85, (fl.cruiseSpeed + tailwindMs * 0.5) * (0.36 + 0.64 * k));
        phase = distDone < 6000 ? "taxi" : "climb";
        if (distDone < 45000) {
          const rwy = bestRunwayHeading(apF.rwyHdg, hdg);
          const blend = 1 - smoothstep(4000, 45000, distDone);
          const diff = (((rwy - hdg + 540) % 360) - 180) * blend;
          hdg = (hdg + diff + 360) % 360;
          const [tfx, tfy, tfz] = tangentFromHeading(lat, lon, hdg);
          fx = tfx; fy = tfy; fz = tfz;
        }
      } else if (distLeft < descLen) {
        const k = smoothstep(0, 1, distLeft / descLen);
        alt = apT.elev + (fl.cruiseAlt - apT.elev) * Math.pow(k, 0.85);
        speed = Math.max(78, (fl.cruiseSpeed + tailwindMs * 0.5) * (0.32 + 0.68 * k));
        phase = distLeft < 5000 ? "taxi" : "descent";
        if (distLeft < 55000) {
          const rwy = bestRunwayHeading(apT.rwyHdg, hdg);
          const blend = 1 - smoothstep(4000, 55000, distLeft);
          const diff = (((rwy - hdg + 540) % 360) - 180) * blend;
          hdg = (hdg + diff + 360) % 360;
          const [tfx, tfy, tfz] = tangentFromHeading(lat, lon, hdg);
          fx = tfx; fy = tfy; fz = tfz;
        }
      } else {
        alt = fl.cruiseAlt;
      }
    }

    return {
      active: true,
      dir: [px, py, pz],
      fwd: [fx, fy, fz],
      lat,
      lon,
      alt,
      speed,
      heading: hdg,
      phase,
      progress,
      eta,
      weatherNote,
      weatherDeltaMin,
      weatherDiverted,
      tailwindMs,
    };
  }

  /** Évalue un navire en tenant compte des vagues, tempêtes (ralentissement, abri, ferry à quai). */
  private evalShip(sh: ShipSlot, simMs: number, brief = false): {
    dir: V3;
    fwd: V3;
    lat: number;
    lon: number;
    speed: number;
    heading: number;
    phase: FlightPhase;
    progress: number;
    eta: number;
    weatherNote?: string;
    weatherDiverted?: boolean;
  } {
    if (sh.mode === "route") {
      const r = this.polyRoutes[sh.routeIdx];
      const rawPhase = ((simMs / sh.periodMs + sh.phase0) % 1 + 1) % 1;
      // Pour les ferries : aller-retour continu (0..0.5 aller, 0.5..1 retour)
      let progress = rawPhase;
      let rev = sh.reverse;
      if (sh.family === "ferry") {
        if (rawPhase < 0.5) {
          progress = rawPhase * 2;
        } else {
          progress = (rawPhase - 0.5) * 2;
          rev = !rev;
        }
      }
      const u = rev ? 1 - progress : progress;
      const targetD = u * r.totalDistM;
      // Recherche binaire dans cumDistM
      let lo = 0;
      let hi = r.cumDistM.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (r.cumDistM[mid] <= targetD) lo = mid;
        else hi = mid;
      }
      const segLen = Math.max(1, r.cumDistM[hi] - r.cumDistM[lo]);
      const t = (targetD - r.cumDistM[lo]) / segLen;
      const a = r.dirs[lo];
      const b = r.dirs[hi];
      const om = gcAngle(...a, ...b);
      if (rev) slerpAndTangent(...b, ...a, om, 1 - t, TMP6);
      else slerpAndTangent(...a, ...b, om, t, TMP6);

      // Rails de circulation (décalage tribord doux loin des extrémités/canaux, vérifié eau !)
      if (sh.laneOffsetM > 0) {
        const edgeFade = smoothstep(0.02, 0.08, progress) * smoothstep(0.02, 0.08, 1 - progress);
        if (edgeFade > 0.05) {
          const sx = TMP6[0], sy = TMP6[1], sz = TMP6[2];
          applyLateralOffset(TMP6, sh.laneOffsetM * edgeFade);
          const testLat = Math.asin(Math.max(-1, Math.min(1, TMP6[1]))) * R2D;
          const testLon = Math.atan2(TMP6[0], TMP6[2]) * R2D;
          if (this.terrain && this.terrain.isLand(testLat, testLon)) {
            // sécurité absolue : si le rail tribord frôlait la côte, rester dans l'axe central MARNET !
            TMP6[0] = sx; TMP6[1] = sy; TMP6[2] = sz;
          }
        }
      }
      let lat = Math.asin(Math.max(-1, Math.min(1, TMP6[1]))) * R2D;
      let lon = Math.atan2(TMP6[0], TMP6[2]) * R2D;
      const heading = headingFromTangent(TMP6[0], TMP6[1], TMP6[2], TMP6[3], TMP6[4], TMP6[5]);
      let effSpeed = sh.speed;
      let phase: FlightPhase = "underway";
      let weatherNote: string | undefined;
      let weatherDiverted = false;

      if (this.weather) {
        const w = this.wx(lat, lon);
        // Ferry bloqué à quai si forte tempête sur le détroit
        if (sh.family === "ferry" && (w.windSpeed > 18 || w.waves > 4.2)) {
          const pDock = rev ? r.pts[r.pts.length - 1] : r.pts[0];
          lat = pDock[0];
          lon = pDock[1];
          const dd = dirFromLatLon(lat, lon);
          TMP6[0] = dd[0]; TMP6[1] = dd[1]; TMP6[2] = dd[2];
          effSpeed = 0;
          phase = "waiting";
          weatherDiverted = true;
          weatherNote = `Resté à quai — avis de coup de vent (creux ${w.waves.toFixed(1)} m)`;
        } else if (w.waves > 3.2) {
          // Les cargos ralentissent dans la grosse mer (et évitent le cœur des cyclones)
          const slowK = Math.max(0.45, 1 - (w.waves - 3.0) * 0.065);
          effSpeed = sh.speed * slowK;
          weatherNote = brief
            ? undefined
            : w.stormName
            ? `Allure réduite — évitement de ${w.stormName} (vagues ${w.waves.toFixed(1)} m)`
            : `Allure réduite dans la houle (vagues ${w.waves.toFixed(1)} m)`;
          if (w.stormName) {
            // Léger décalage au large si la mer le permet
            const sx = TMP6[0], sy = TMP6[1], sz = TMP6[2];
            applyLateralOffset(TMP6, 55000);
            const tLat = Math.asin(Math.max(-1, Math.min(1, TMP6[1]))) * R2D;
            const tLon = Math.atan2(TMP6[0], TMP6[2]) * R2D;
            if (!this.terrain || !this.terrain.isLand(tLat, tLon)) {
              lat = tLat; lon = tLon; weatherDiverted = true;
            } else {
              TMP6[0] = sx; TMP6[1] = sy; TMP6[2] = sz;
            }
          }
        }
      }

      const speedRatio = Math.max(0.35, effSpeed / Math.max(0.5, sh.speed));
      const eta = simMs + ((1 - progress) * (sh.family === "ferry" ? sh.periodMs * 0.5 : sh.periodMs)) / speedRatio;
      return {
        dir: [TMP6[0], TMP6[1], TMP6[2]],
        fwd: [TMP6[3], TMP6[4], TMP6[5]],
        lat,
        lon,
        speed: effSpeed,
        heading,
        phase,
        progress,
        eta,
        weatherNote,
        weatherDiverted,
      };
    }

    // Mouillage (file d'attente), pêche (courbe en 8) ou remorqueur (boucle portuaire)
    const ang = ((simMs / sh.periodMs + sh.phase0) * Math.PI * 2) * (sh.reverse ? -1 : 1);
    const cosL = Math.max(0.25, Math.cos(sh.centerLat * D2R));
    let dLat: number, dLon: number, vLat: number, vLon: number;
    if (sh.mode === "fishing") {
      // figure en huit (Lissajous) sur les hauts-fonds
      dLat = Math.sin(ang) * sh.radiusDeg;
      dLon = (Math.sin(ang * 2) * 0.65 * sh.radiusDeg) / cosL;
      vLat = Math.cos(ang);
      vLon = Math.cos(ang * 2) * 1.3;
    } else if (sh.mode === "anchorage") {
      // lent évitage au mouillage en file
      dLat = Math.sin(ang) * sh.radiusDeg * 0.35;
      dLon = (Math.cos(ang) * sh.radiusDeg * 0.35) / cosL;
      vLat = Math.cos(ang);
      vLon = -Math.sin(ang);
    } else {
      dLat = Math.sin(ang) * sh.radiusDeg;
      dLon = (Math.cos(ang) * sh.radiusDeg) / cosL;
      vLat = Math.cos(ang);
      vLon = -Math.sin(ang);
    }
    let lat = sh.centerLat + dLat;
    let lon = sh.centerLon + dLon;
    if (this.terrain && this.terrain.isLand(lat, lon)) {
      lat = sh.centerLat;
      lon = sh.centerLon;
      // Si même le centre effleurait la côte, décaler au large
      if (this.terrain.isLand(lat, lon)) {
        for (const [dl, do_] of [[0, 0.12], [0, -0.12], [0.12, 0], [-0.12, 0], [0.15, 0.15], [-0.15, -0.15]]) {
          if (!this.terrain.isLand(lat + dl, lon + do_)) {
            lat += dl; lon += do_; break;
          }
        }
      }
    }
    const hdg = ((Math.atan2(vLon, vLat) * R2D) % 360 + 360) % 360;
    const dir = dirFromLatLon(lat, lon);
    const fwd = tangentFromHeading(lat, lon, hdg);
    return {
      dir,
      fwd,
      lat,
      lon,
      speed: sh.speed,
      heading: hdg,
      phase: sh.mode === "anchorage" ? "waiting" : sh.mode === "fishing" ? "fishing" : "underway",
      progress: ((simMs / sh.periodMs + sh.phase0) % 1 + 1) % 1,
      eta: simMs + 3600000,
    };
  }

  private cursor = 0;
  private pass = 0;
  private refresh = 0;
  private snap = true;
  private lastMs = NaN;
  private lastRate = 0;
  private followSlot = -1;

  /** Avance entière à l'instant demandé (remise à neuf complète). */
  update(simMs: number, out: TrafficStateView) {
    out.count = this.totalSlots;
    for (let i = 0; i < this.totalSlots; i++) this.evalSlot(i, simMs, simMs, out, true);
    out.changed.push(0, this.totalSlots);
  }

  /**
   * Trafic par relais : à chaque image, une tranche des objets reçoit sa position EXACTE à une date un peu
   * en avance ; entre deux relais, la carte graphique glisse de l'une à l'autre. L'objet suivi reste exact à chaque image.
   */
  step(simMs: number, rate: number, dt: number, out: TrafficStateView, camDir: [number, number, number], hiddenDot: number, followId: string | null) {
    const N = this.totalSlots;
    out.count = N;
    out.changed.length = 0;
    const gap = simMs - this.lastMs;
    if (!(gap >= -1 && gap < 6000 + rate * 600)) {
      this.refresh = N;
      this.snap = true;
    } else if (rate !== this.lastRate) this.refresh = N;
    this.lastMs = simMs;
    this.lastRate = rate;
    if (Math.abs(simMs - out.epoch) > 1e8) {
      const d = (out.epoch - simMs) / 1000;
      const g = out.gpu;
      for (let i = 0; i < N; i++) {
        g[i * 16 + 11] += d;
        g[i * 16 + 15] += d;
      }
      out.epoch = simMs;
      out.changed.push(0, N);
    }

    const period = rate <= 600 ? 0.6 : Math.max(0.1, 360 / rate);
    const n = Math.min(N, rate > 20000 ? N : this.refresh > 0 ? Math.ceil(N / 4) : Math.ceil(N * Math.min(0.5, (dt / period) * 1.06)));
    // À un jour par seconde un vol ne dure que quelques images : plus de relais, la position exacte à chacune
    const ahead = rate > 20000 ? 0 : period * 1000 * rate * 1.15;
    const [cx, cy, cz] = camDir;
    const from = this.cursor;
    for (let q = 0; q < n; q++) {
      const i = this.cursor;
      if (++this.cursor >= N) {
        this.cursor = 0;
        this.pass++;
      }
      // Face cachée ou hors de l'horizon : un relais sur quatre, quatre fois plus long
      let far = 1;
      if (this.refresh <= 0 && out.dirX[i] * cx + out.dirY[i] * cy + out.dirZ[i] * cz < hiddenDot) {
        if ((i + this.pass) % 4 !== 0) continue;
        far = 4;
      }
      this.evalSlot(i, simMs, simMs + ahead * far, out, this.snap || ahead === 0);
    }
    if (from + n <= N) out.changed.push(from, from + n);
    else out.changed.push(from, N, 0, from + n - N);
    if (this.refresh > 0 && (this.refresh -= n) <= 0) this.snap = false;

    if (followId) {
      if (this.followSlot < 0 || out.ids[this.followSlot] !== followId) {
        const s = this.idToSlot.get(followId);
        this.followSlot = s ? (s.kind === "air" ? s.idx : this.flights.length + s.idx) : -1;
      }
      const i = this.followSlot;
      if (i >= 0) {
        this.evalSlot(i, simMs, simMs, out, true);
        out.changed.push(i, i + 1);
      }
    }
  }

  /** Écrit l'état de l'objet i à la date `t` ; le relais part de la position affichée à `now`. */
  private evalSlot(i: number, now: number, t: number, out: TrafficStateView, snap: boolean) {
    const nAir = this.flights.length;
    const air = i < nAir;
    const g = out.gpu;
    const o = i * 16;
    const was = out.alpha[i] > 0;
    let fx = 0;
    let fy = 0;
    let fz = 0;
    if (air) {
      const fl = this.flights[i];
      const ev = this.evalFlight(fl, t, true);
      if (!ev.active && was && !snap && out.dying[i] === 0) {
        // Il se pose pendant ce relais : il finit sa course, puis s'efface au suivant
        out.dying[i] = 1;
        if (this.glide(g, o, now, out.epoch) >= 1) for (let c = 0; c < 8; c++) g[o + 4 + c + (c > 3 ? 4 : 0)] = g[o + c + (c > 3 ? 4 : 0)];
        g[o + 11] = (now - out.epoch) / 1000;
        g[o + 15] = Math.max(g[o + 15], g[o + 11] + 0.01);
        return;
      }
      out.dying[i] = 0;
      out.ids[i] = fl.id;
      out.kind[i] = 0;
      out.family[i] = FAMILY_INDEX[fl.family];
      out.dirX[i] = ev.dir[0];
      out.dirY[i] = ev.dir[1];
      out.dirZ[i] = ev.dir[2];
      fx = ev.fwd[0];
      fy = ev.fwd[1];
      fz = ev.fwd[2];
      out.lat[i] = ev.lat;
      out.lon[i] = ev.lon;
      out.alt[i] = ev.alt;
      out.speed[i] = ev.speed;
      out.heading[i] = ev.heading;
      out.colorIdx[i] = fl.colorIdx;
      // bit 5 (32) = détourné par la météo, bit 6 (64) = vent arrière fort, bit 7 (128) = vent de face fort
      const tw = ev.tailwindMs ?? 0;
      out.flags[i] = (fl.story ? 1 : 0) | (ev.weatherDiverted ? 32 : 0) | (tw > 12 ? 64 : tw < -12 ? 128 : 0);
      out.alpha[i] = ev.active ? 1 : 0;
      if (!ev.active) return;
    } else {
      const sh = this.ships[i - nAir];
      const ev = this.evalShip(sh, t, true);
      out.ids[i] = sh.id;
      out.kind[i] = 1;
      out.family[i] = FAMILY_INDEX[sh.family];
      out.dirX[i] = ev.dir[0];
      out.dirY[i] = ev.dir[1];
      out.dirZ[i] = ev.dir[2];
      fx = ev.fwd[0];
      fy = ev.fwd[1];
      fz = ev.fwd[2];
      out.lat[i] = ev.lat;
      out.lon[i] = ev.lon;
      out.alt[i] = 0;
      out.speed[i] = ev.speed;
      out.heading[i] = ev.heading;
      out.colorIdx[i] = sh.colorIdx;
      out.flags[i] = (sh.story ? 1 : 0) | (sh.mode === "anchorage" ? 8 : 0);
      out.alpha[i] = 1;
    }
    out.fwdX[i] = fx;
    out.fwdY[i] = fy;
    out.fwdZ[i] = fz;
    const x = out.dirX[i];
    const y = out.dirY[i];
    const z = out.dirZ[i];
    // Chemin attendu pendant le relais, en rayons terrestres
    const way = (out.speed[i] * (t - now)) / 1000 / EARTH_R;
    let hop = snap || !was || t <= now;
    if (!hop) {
      this.glide(g, o, now, out.epoch);
      const dx = x - g[o];
      const dy = y - g[o + 1];
      const dz = z - g[o + 2];
      const max = way * 2 + 0.08;
      hop = dx * dx + dy * dy + dz * dz > max * max;
    }
    if (hop) {
      const w = Math.min(0.2, way);
      g[o] = x - fx * w;
      g[o + 1] = y - fy * w;
      g[o + 2] = z - fz * w;
      g[o + 3] = out.alt[i];
      g[o + 8] = fx;
      g[o + 9] = fy;
      g[o + 10] = fz;
    }
    g[o + 4] = x;
    g[o + 5] = y;
    g[o + 6] = z;
    g[o + 7] = out.alt[i];
    g[o + 11] = (now - out.epoch) / 1000;
    g[o + 12] = fx;
    g[o + 13] = fy;
    g[o + 14] = fz;
    g[o + 15] = (t - out.epoch) / 1000;
  }

  /** Remplace le départ du relais par la position affichée à `now`. */
  private glide(g: Float32Array, o: number, now: number, epoch: number) {
    const k = Math.max(0, Math.min(1.3, ((now - epoch) / 1000 - g[o + 11]) / Math.max(1e-3, g[o + 15] - g[o + 11])));
    let l = 0;
    for (let c = 0; c < 3; c++) {
      g[o + c] += (g[o + 4 + c] - g[o + c]) * k;
      l += g[o + c] * g[o + c];
      g[o + 8 + c] += (g[o + 12 + c] - g[o + 8 + c]) * k;
    }
    l = 1 / Math.sqrt(l || 1);
    for (let c = 0; c < 3; c++) g[o + c] *= l;
    g[o + 3] += (g[o + 7] - g[o + 3]) * k;
    return k;
  }

  matchesHub(index: number, hubQuery: string): boolean {
    if (!hubQuery) return true;
    const q = hubQuery.toUpperCase();
    const nAir = this.flights.length;
    if (index < nAir) {
      const fl = this.flights[index];
      const a = this.airports[fl.from];
      const b = this.airports[fl.to];
      return a.iata === q || b.iata === q || a.city.toUpperCase().includes(q) || b.city.toUpperCase().includes(q);
    }
    const sh = this.ships[index - nAir];
    return sh.origin.toUpperCase().includes(q) || sh.destination.toUpperCase().includes(q);
  }

  getRecord(id: string, simMs: number): TrafficRecord | null {
    const slot = this.idToSlot.get(id);
    if (!slot) return null;
    if (slot.kind === "air") {
      const fl = this.flights[slot.idx];
      const ev = this.evalFlight(fl, simMs);
      const apF = this.airports[fl.from];
      const apT = this.airports[fl.to];
      return {
        id: fl.id,
        kind: "air",
        family: fl.family,
        timestamp: simMs,
        lat: ev.lat,
        lon: ev.lon,
        alt: ev.alt,
        heading: ev.heading,
        speed: ev.speed,
        name: fl.callsign,
        operator: AIRLINES[fl.airlineIdx][0],
        registration: fl.reg,
        origin: apF.iata,
        destination: apT.iata,
        originName: apF.city,
        destName: apT.city,
        eta: ev.eta,
        phase: ev.phase,
        progress: ev.progress,
        story: fl.story,
        weatherNote: ev.weatherNote,
        weatherDeltaMin: ev.weatherDeltaMin,
        weatherDiverted: ev.weatherDiverted,
      };
    }
    const sh = this.ships[slot.idx];
    const ev = this.evalShip(sh, simMs);
    return {
      id: sh.id,
      kind: "sea",
      family: sh.family,
      timestamp: simMs,
      lat: ev.lat,
      lon: ev.lon,
      alt: 0,
      heading: ev.heading,
      speed: ev.speed,
      name: sh.name,
      operator: sh.operator,
      registration: "MMSI " + sh.mmsi,
      origin: sh.origin,
      destination: sh.destination,
      originName: sh.origin,
      destName: sh.delayNote ? `${sh.destination} (${sh.delayNote})` : sh.destination,
      eta: ev.eta,
      phase: ev.phase,
      progress: ev.progress,
      story: sh.story,
      weatherNote: ev.weatherNote,
      weatherDiverted: ev.weatherDiverted,
    };
  }

  getTrack(id: string, simMs: number): TrafficTrack | null {
    const slot = this.idToSlot.get(id);
    if (!slot) return null;
    const past: [number, number, number][] = [];
    const future: [number, number, number][] = [];
    if (slot.kind === "air") {
      const fl = this.flights[slot.idx];
      const evNow = this.evalFlight(fl, simMs);
      const apF = this.airports[fl.from];
      const apT = this.airports[fl.to];
      const N = 64;
      for (let k = 0; k <= N; k++) {
        const p = k / N;
        if (fl.via) {
          if (p < 0.5) slerpAndTangent(...apF.dir, ...fl.via, gcAngle(...apF.dir, ...fl.via), p * 2, TMP6);
          else slerpAndTangent(...fl.via, ...apT.dir, gcAngle(...fl.via, ...apT.dir), (p - 0.5) * 2, TMP6);
        } else {
          slerpAndTangent(...apF.dir, ...apT.dir, fl.omega, p, TMP6);
        }
        const lat = Math.asin(Math.max(-1, Math.min(1, TMP6[1]))) * R2D;
        const lon = Math.atan2(TMP6[0], TMP6[2]) * R2D;
        const dDone = p * fl.distM;
        const dLeft = (1 - p) * fl.distM;
        const cLen = Math.min(fl.distM * 0.34, 165000);
        const dLen = Math.min(fl.distM * 0.38, 195000);
        const alt =
          dDone < cLen
            ? apF.elev + (fl.cruiseAlt - apF.elev) * Math.pow(smoothstep(0, 1, dDone / cLen), 0.78)
            : dLeft < dLen
              ? apT.elev + (fl.cruiseAlt - apT.elev) * Math.pow(smoothstep(0, 1, dLeft / dLen), 0.85)
              : fl.cruiseAlt;
        if (p <= evNow.progress) past.push([lat, lon, alt]);
        if (p >= evNow.progress) future.push([lat, lon, alt]);
      }
      past.push([evNow.lat, evNow.lon, evNow.alt]);
      future.unshift([evNow.lat, evNow.lon, evNow.alt]);
      return { past, future };
    }

    const sh = this.ships[slot.idx];
    const evNow = this.evalShip(sh, simMs);
    if (sh.mode === "route") {
      const r = this.polyRoutes[sh.routeIdx];
      const rawPhase = ((simMs / sh.periodMs + sh.phase0) % 1 + 1) % 1;
      let rev = sh.reverse;
      if (sh.family === "ferry" && rawPhase >= 0.5) rev = !rev;
      const pts = rev ? [...r.pts].reverse() : r.pts;
      const cutD = evNow.progress * r.totalDistM;
      let acc = 0;
      for (let i = 0; i < pts.length; i++) {
        if (i > 0) acc += gcAngle(...dirFromLatLon(...pts[i - 1]), ...dirFromLatLon(...pts[i])) * EARTH_R;
        if (acc <= cutD) past.push([pts[i][0], pts[i][1], 0]);
        else future.push([pts[i][0], pts[i][1], 0]);
      }
      past.push([evNow.lat, evNow.lon, 0]);
      future.unshift([evNow.lat, evNow.lon, 0]);
      return { past, future };
    }
    // Boucle de pêche / mouillage
    for (let k = -24; k <= 24; k++) {
      const e = this.evalShip(sh, simMs + k * (sh.periodMs / 48));
      if (k <= 0) past.push([e.lat, e.lon, 0]);
      if (k >= 0) future.push([e.lat, e.lon, 0]);
    }
    return { past, future };
  }

  /** Recherche spatiale rapide d'un hub proche de (lat, lon) grâce à KDBush. */
  findNearbyHubs(lat: number, lon: number, radiusDeg: number): HubInfo[] {
    const cosL = Math.max(0.2, Math.cos(lat * D2R));
    const dLon = radiusDeg / cosL;
    const ids = this.hubIndex.range(lon - dLon, lat - radiusDeg, lon + dLon, lat + radiusDeg);
    return ids.map((i) => this.hubs[i]);
  }

  getHubDetails(hubId: string, simMs: number): HubDetails | null {
    const hub = this.hubs.find((h) => h.id === hubId);
    if (!hub) return null;
    const departures: HubScheduleEntry[] = [];
    const arrivals: HubScheduleEntry[] = [];
    const rays: [number, number][][] = [];
    const seenRay = new Set<string>();

    if (hub.kind === "air") {
      const apIdx = this.airportByIata.get(hub.code);
      if (apIdx === undefined) return null;
      const ap = this.airports[apIdx];
      for (const fl of this.flights) {
        if (fl.from !== apIdx && fl.to !== apIdx) continue;
        const other = this.airports[fl.from === apIdx ? fl.to : fl.from];
        if (!seenRay.has(other.iata) && rays.length < 36) {
          seenRay.add(other.iata);
          const arc: [number, number][] = [];
          const om = gcAngle(...ap.dir, ...other.dir);
          for (let k = 0; k <= 24; k++) {
            slerpAndTangent(...ap.dir, ...other.dir, om, k / 24, TMP6);
            arc.push([Math.asin(Math.max(-1, Math.min(1, TMP6[1]))) * R2D, Math.atan2(TMP6[0], TMP6[2]) * R2D]);
          }
          rays.push(arc);
        }
        const ev = this.evalFlight(fl, simMs);
        if (!ev.active) continue;
        const remMin = Math.round((ev.eta - simMs) / 60000);
        const entry: HubScheduleEntry = {
          id: fl.id,
          name: fl.callsign,
          family: fl.family,
          otherCode: other.iata,
          otherName: other.city,
          direction: fl.from === apIdx ? "dep" : "arr",
          etaMin: remMin,
          status:
            fl.from === apIdx
              ? ev.phase === "climb" || ev.phase === "taxi"
                ? "Décollage"
                : "En vol"
              : ev.phase === "descent"
                ? "Approche"
                : `Dans ${remMin} min`,
        };
        if (fl.from === apIdx) departures.push(entry);
        else arrivals.push(entry);
      }
    } else {
      for (const sh of this.ships) {
        const isDep = sh.origin === hub.name;
        const isArr = sh.destination === hub.name;
        if (!isDep && !isArr) continue;
        if (sh.mode === "route" && !seenRay.has(String(sh.routeIdx)) && rays.length < 18) {
          seenRay.add(String(sh.routeIdx));
          rays.push(this.polyRoutes[sh.routeIdx].pts);
        }
        const ev = this.evalShip(sh, simMs);
        const remMin = Math.round((ev.eta - simMs) / 60000);
        const entry: HubScheduleEntry = {
          id: sh.id,
          name: sh.name,
          family: sh.family,
          otherCode: FAMILY_LABEL_FR[sh.family],
          otherName: isDep ? sh.destination : sh.origin,
          direction: isDep ? "dep" : "arr",
          etaMin: remMin,
          status: sh.mode === "anchorage" ? "En attente" : isArr ? `ETA ${Math.max(1, Math.round(remMin / 60))} h` : "Appareillé",
        };
        if (isDep) departures.push(entry);
        else arrivals.push(entry);
      }
    }

    departures.sort((a, b) => a.etaMin - b.etaMin);
    arrivals.sort((a, b) => a.etaMin - b.etaMin);
    return {
      hub,
      departures: departures.slice(0, 10),
      arrivals: arrivals.slice(0, 10),
      rays,
    };
  }
}
