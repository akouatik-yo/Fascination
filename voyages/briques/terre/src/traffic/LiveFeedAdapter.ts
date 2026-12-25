/**
 * PRISE POUR LES VRAIS FLUX : ADS-B (OpenSky Network) et AIS (navires).
 *
 * Implémente le même contrat `TrafficSource` que la simulation : l'affichage ne sait pas
 * (et n'a pas besoin de savoir) d'où viennent les positions.
 *
 * Tolère la réalité des flux radio :
 *  - positions rares, irrégulières ou en retard (triées par timestamp) ;
 *  - doublons supprimés par (id, timestamp) ;
 *  - champs manquants (null/NaN) comblés par le relevé précédent ou la géodésie ;
 *  - trous de signal au milieu de l'océan : estimation à l'estime (dead-reckoning)
 *    sur grand cercle puis fondu progressif, jamais de téléportation.
 *
 * Aucun appel réseau par défaut, aucune clé d'accès dans ce fichier.
 * Pour brancher un flux réel en ligne (voir aussi README.md) :
 *  - OpenSky (https://opensky-network.org/api/states/all) : requiert un compte gratuit OAuth2
 *    ou un relais serveur (CORS + quotas ~400-4000 crédits/jour, licence OpenSky non commerciale).
 *  - AIS (ex. relais WebSocket vers flux AIS NMEA/JSON ou fournisseur commercial) : clé API côté
 *    relais, jamais dans le HTML autonome.
 */
import { dirFromLatLon, R2D } from "../core/geo";
import { gcAngle, headingFromTangent, slerpAndTangent, stepGreatCircle, tangentFromHeading } from "./geodesy";
import {
  FAMILY_INDEX,
  type HubDetails,
  type HubInfo,
  type TrafficKind,
  type TrafficRecord,
  type TrafficSource,
  type TrafficStateView,
  type TrafficTrack,
  type VehicleFamily,
} from "./types";

export interface RawObservation {
  id: string;
  kind: TrafficKind;
  timestamp: number; // ms UTC
  lat: number;
  lon: number;
  alt?: number | null; // m
  heading?: number | null; // degrés vrais
  speed?: number | null; // m/s
  name?: string | null;
  operator?: string | null;
  registration?: string | null;
  family?: VehicleFamily;
  origin?: string | null;
  destination?: string | null;
}

interface TrackSample {
  t: number;
  lat: number;
  lon: number;
  alt: number;
  speed: number;
  heading: number;
}

interface TrackedObject {
  id: string;
  kind: TrafficKind;
  family: VehicleFamily;
  name: string;
  operator: string;
  registration: string;
  origin: string;
  destination: string;
  colorIdx: number;
  samples: TrackSample[]; // triés par t croissant
}

export interface FeedDiagnostics {
  ingested: number;
  duplicatesDropped: number;
  invalidDropped: number;
  objectsCount: number;
  timeStart: number;
  timeEnd: number;
}

const TMP6 = new Float64Array(6);

/** Parse un snapshot ou tableau de snapshots OpenSky `/api/states/all`. */
export function parseOpenSkyJson(input: unknown): { obs: RawObservation[]; invalid: number } {
  const snapshots = Array.isArray(input) ? input : [input];
  const obs: RawObservation[] = [];
  let invalid = 0;
  for (const snap of snapshots) {
    if (!snap || typeof snap !== "object") continue;
    const s = snap as { time?: number; states?: unknown[] };
    const snapTimeMs = (typeof s.time === "number" ? s.time : Date.now() / 1000) * 1000;
    if (!Array.isArray(s.states)) continue;
    for (const row of s.states) {
      if (!Array.isArray(row) || row.length < 11) {
        invalid++;
        continue;
      }
      const icao24 = String(row[0] ?? "").trim();
      const lon = row[5];
      const lat = row[6];
      if (!icao24 || typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
        invalid++;
        continue;
      }
      const timePos = typeof row[3] === "number" ? row[3] * 1000 : snapTimeMs;
      const callsign = String(row[1] ?? "").trim() || icao24.toUpperCase();
      const country = String(row[2] ?? "Flux ADS-B").trim();
      const baroAlt = typeof row[7] === "number" ? row[7] : typeof row[13] === "number" ? row[13] : null;
      const onGround = Boolean(row[8]);
      const vel = typeof row[9] === "number" ? row[9] : null;
      const track = typeof row[10] === "number" ? row[10] : null;
      const altM = onGround ? 0 : baroAlt;
      const fam: VehicleFamily = (altM ?? 0) > 10200 ? "widebody" : (altM ?? 0) > 6500 ? "narrowbody" : "regional";
      obs.push({
        id: "ADSB-" + icao24,
        kind: "air",
        timestamp: timePos,
        lat,
        lon,
        alt: altM,
        speed: vel,
        heading: track,
        name: callsign,
        operator: country,
        registration: "ICAO " + icao24.toUpperCase(),
        family: fam,
      });
    }
  }
  return { obs, invalid };
}

/** Traduit un code de type de navire AIS (0..99) vers nos familles miniatures. */
function aisShipTypeToFamily(code?: number): VehicleFamily {
  if (!code) return "container";
  if (code >= 80 && code <= 89) return "tanker";
  if (code >= 60 && code <= 69) return code === 69 ? "cruise" : "ferry";
  if (code === 30) return "fishing";
  if (code === 36 || code === 37) return "sail";
  if (code === 31 || code === 32 || code === 52) return "tug";
  if (code === 71 || code === 72) return "container";
  return "bulk";
}

/** Parse une liste de messages AIS JSON (format PositionReport / ShipStaticData). */
export function parseAisJson(input: unknown): { obs: RawObservation[]; invalid: number } {
  const list = Array.isArray(input) ? input : [input];
  const staticByMmsi = new Map<string, { name?: string; family?: VehicleFamily; dest?: string }>();
  const obs: RawObservation[] = [];
  let invalid = 0;

  // Premier passage : métadonnées statiques (ShipStaticData)
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const msg = item as Record<string, unknown>;
    if (msg.MessageType === "ShipStaticData") {
      const meta = (msg.MetaData ?? {}) as Record<string, unknown>;
      const data = ((msg.Message as Record<string, unknown>)?.ShipStaticData ?? {}) as Record<string, unknown>;
      const mmsi = String(meta.MMSI ?? data.UserID ?? "").trim();
      if (mmsi) {
        staticByMmsi.set(mmsi, {
          name: String(data.Name ?? meta.ShipName ?? "").trim() || undefined,
          family: aisShipTypeToFamily(typeof data.Type === "number" ? data.Type : undefined),
          dest: String(data.Destination ?? "").trim() || undefined,
        });
      }
    }
  }

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const msg = item as Record<string, unknown>;
    if (msg.MessageType !== "PositionReport") continue;
    const meta = (msg.MetaData ?? {}) as Record<string, unknown>;
    const rep = ((msg.Message as Record<string, unknown>)?.PositionReport ?? {}) as Record<string, unknown>;
    const mmsi = String(meta.MMSI ?? rep.UserID ?? "").trim();
    const lat = (rep.Latitude ?? meta.latitude ?? meta.Latitude) as number;
    const lon = (rep.Longitude ?? meta.longitude ?? meta.Longitude) as number;
    if (!mmsi || typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      invalid++;
      continue;
    }
    const rawTime = String(meta.time_utc ?? "");
    const parsedTime = rawTime ? Date.parse(rawTime.replace(" +0000 UTC", "Z").replace(" ", "T")) : NaN;
    const timestamp = Number.isFinite(parsedTime) ? parsedTime : Date.now();
    const sogKts = typeof rep.Sog === "number" && rep.Sog < 102 ? rep.Sog : null;
    const cog = typeof rep.Cog === "number" && rep.Cog < 360 ? rep.Cog : null;
    const th = typeof rep.TrueHeading === "number" && rep.TrueHeading < 360 ? rep.TrueHeading : null;
    const st = staticByMmsi.get(mmsi);
    obs.push({
      id: "AIS-" + mmsi,
      kind: "sea",
      timestamp,
      lat,
      lon,
      alt: 0,
      speed: sogKts !== null ? sogKts * 0.514444 : null,
      heading: th ?? cog,
      name: st?.name || String(meta.ShipName ?? "").trim() || `Navire ${mmsi}`,
      operator: "Flux AIS",
      registration: "MMSI " + mmsi,
      family: st?.family ?? "container",
      destination: st?.dest ?? "Route AIS",
    });
  }
  return { obs, invalid };
}

export class LiveFeedAdapter implements TrafficSource {
  readonly id: string;
  readonly label: string;
  readonly isSimulated = false;
  readonly maxObjects = 4096;

  private objects = new Map<string, TrackedObject>();
  private ordered: TrackedObject[] = [];
  diagnostics: FeedDiagnostics = {
    ingested: 0,
    duplicatesDropped: 0,
    invalidDropped: 0,
    objectsCount: 0,
    timeStart: Infinity,
    timeEnd: -Infinity,
  };
  /** En mode rejeu, boucle sur la fenêtre enregistrée [timeStart, timeEnd + marge]. */
  loopReplay = true;
  /** Durée maximale d'estimation à l'estime (secondes) avant fondu progressif. */
  maxStaleAirSec = 180;
  maxStaleSeaSec = 900;

  constructor(id = "live-feed", label = "Flux enregistré (ADS-B + AIS)") {
    this.id = id;
    this.label = label;
  }

  clear() {
    this.objects.clear();
    this.ordered = [];
    this.diagnostics = { ingested: 0, duplicatesDropped: 0, invalidDropped: 0, objectsCount: 0, timeStart: Infinity, timeEnd: -Infinity };
  }

  /** Charge un fichier mixte (format `terre-sous-cloche-feed-v1`), un JSON OpenSky ou un JSON AIS. */
  loadBundle(json: unknown): FeedDiagnostics {
    if (!json || typeof json !== "object") return this.diagnostics;
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.opensky)) {
      const r = parseOpenSkyJson(obj.opensky);
      this.diagnostics.invalidDropped += r.invalid;
      this.ingest(r.obs);
    } else if (Array.isArray(obj.states)) {
      const r = parseOpenSkyJson(obj);
      this.diagnostics.invalidDropped += r.invalid;
      this.ingest(r.obs);
    }
    if (Array.isArray(obj.ais)) {
      const r = parseAisJson(obj.ais);
      this.diagnostics.invalidDropped += r.invalid;
      this.ingest(r.obs);
    } else if (Array.isArray(json)) {
      const r = parseAisJson(json);
      this.diagnostics.invalidDropped += r.invalid;
      this.ingest(r.obs);
    }
    return this.diagnostics;
  }

  /** Ingère un lot d'observations datées avec déduplication et tri chronologique. */
  ingest(list: RawObservation[]) {
    for (const o of list) {
      if (!Number.isFinite(o.lat) || !Number.isFinite(o.lon) || !Number.isFinite(o.timestamp)) {
        this.diagnostics.invalidDropped++;
        continue;
      }
      let tr = this.objects.get(o.id);
      if (!tr) {
        tr = {
          id: o.id,
          kind: o.kind,
          family: o.family ?? (o.kind === "air" ? "narrowbody" : "container"),
          name: o.name || o.id,
          operator: o.operator || (o.kind === "air" ? "Flux ADS-B" : "Flux AIS"),
          registration: o.registration || o.id,
          origin: o.origin || "Inconnue (flux)",
          destination: o.destination || "Inconnue (flux)",
          colorIdx: this.ordered.length % 10,
          samples: [],
        };
        this.objects.set(o.id, tr);
        this.ordered.push(tr);
      } else {
        if (o.name) tr.name = o.name;
        if (o.destination) tr.destination = o.destination;
        if (o.family) tr.family = o.family;
      }
      // Déduplication par timestamp exact (tolérance 500 ms)
      if (tr.samples.some((s) => Math.abs(s.t - o.timestamp) < 500)) {
        this.diagnostics.duplicatesDropped++;
        continue;
      }
      const prev = tr.samples[tr.samples.length - 1];
      const alt = o.alt ?? prev?.alt ?? (o.kind === "air" ? 9500 : 0);
      const speed = o.speed ?? prev?.speed ?? (o.kind === "air" ? 220 : 8);
      const heading = o.heading ?? prev?.heading ?? 90;
      tr.samples.push({ t: o.timestamp, lat: o.lat, lon: o.lon, alt, speed, heading });
      // Tri (gère les paquets arrivés dans le désordre)
      tr.samples.sort((a, b) => a.t - b.t);
      // Si la vitesse ou le cap manquait sur le point inséré, on le déduit du point voisin
      if (tr.samples.length >= 2 && (o.heading == null || o.speed == null)) {
        const idx = tr.samples.findIndex((s) => s.t === o.timestamp);
        const a = tr.samples[Math.max(0, idx - 1)];
        const b = tr.samples[Math.min(tr.samples.length - 1, idx + 1)];
        const dt = (b.t - a.t) / 1000;
        if (dt > 1) {
          const da = dirFromLatLon(a.lat, a.lon);
          const db = dirFromLatLon(b.lat, b.lon);
          const om = gcAngle(...da, ...db);
          if (om > 1e-6) {
            slerpAndTangent(...da, ...db, om, 0.5, TMP6);
            if (o.heading == null) tr.samples[idx].heading = headingFromTangent(TMP6[0], TMP6[1], TMP6[2], TMP6[3], TMP6[4], TMP6[5]);
            if (o.speed == null) tr.samples[idx].speed = (om * 6371000) / dt;
          }
        }
      }
      if (tr.samples.length > 64) tr.samples.shift();
      this.diagnostics.ingested++;
      if (o.timestamp < this.diagnostics.timeStart) this.diagnostics.timeStart = o.timestamp;
      if (o.timestamp > this.diagnostics.timeEnd) this.diagnostics.timeEnd = o.timestamp;
    }
    this.diagnostics.objectsCount = this.ordered.length;
  }

  /** Horloge effective (repliée sur la fenêtre de rejeu si `loopReplay` est actif). */
  effectiveTime(simMs: number) {
    if (!this.loopReplay || !Number.isFinite(this.diagnostics.timeStart)) return simMs;
    const span = Math.max(60000, this.diagnostics.timeEnd - this.diagnostics.timeStart + 45000);
    const offset = ((simMs - this.diagnostics.timeStart) % span + span) % span;
    return this.diagnostics.timeStart + offset;
  }

  /** Évalue un objet suivi à l'instant `t` : interpolation SLERP ou estimation dead-reckoning + fondu. */
  private evaluate(tr: TrackedObject, t: number) {
    const s = tr.samples;
    if (!s.length) return null;
    // Avant le premier relevé : invisible (pas d'extrapolation rétroactive)
    if (t < s[0].t - 2000) return null;

    // 1. Cas nominal : interpolation entre deux relevés datés s[i] <= t <= s[i+1]
    if (t <= s[s.length - 1].t) {
      let i = 0;
      while (i + 1 < s.length && s[i + 1].t < t) i++;
      const a = s[i];
      const b = s[Math.min(s.length - 1, i + 1)];
      const dt = Math.max(1, b.t - a.t);
      const u = Math.max(0, Math.min(1, (t - a.t) / dt));
      const da = dirFromLatLon(a.lat, a.lon);
      const db = dirFromLatLon(b.lat, b.lon);
      const om = gcAngle(...da, ...db);
      slerpAndTangent(...da, ...db, om, u, TMP6);
      const lat = Math.asin(Math.max(-1, Math.min(1, TMP6[1]))) * R2D;
      const lon = Math.atan2(TMP6[0], TMP6[2]) * R2D;
      const heading = om > 1e-5 ? headingFromTangent(TMP6[0], TMP6[1], TMP6[2], TMP6[3], TMP6[4], TMP6[5]) : a.heading;
      const fwd = om > 1e-5 ? ([TMP6[3], TMP6[4], TMP6[5]] as [number, number, number]) : tangentFromHeading(lat, lon, heading);
      const gapSec = dt / 1000;
      // Si l'écart entre deux relevés dépasse 20 s, on signale clairement l'interpolation
      return {
        dir: [TMP6[0], TMP6[1], TMP6[2]] as [number, number, number],
        fwd,
        lat,
        lon,
        alt: a.alt + (b.alt - a.alt) * u,
        speed: a.speed + (b.speed - a.speed) * u,
        heading,
        interpolated: u > 0.02 && u < 0.98,
        estimated: gapSec > 35 && u > 0.15 && u < 0.85,
        signalAgeSec: (t - a.t) / 1000,
        alpha: Math.min(1, (t - s[0].t + 2000) / 3000),
      };
    }

    // 2. Au-delà du dernier relevé : estimation à l'estime (dead-reckoning orthodromique) + fondu
    const last = s[s.length - 1];
    const ageSec = (t - last.t) / 1000;
    const maxStale = tr.kind === "air" ? this.maxStaleAirSec : this.maxStaleSeaSec;
    if (ageSec > maxStale + 30) return null;
    const step = stepGreatCircle(last.lat, last.lon, last.heading, last.speed * ageSec);
    const alpha = ageSec <= maxStale ? 1 : Math.max(0, 1 - (ageSec - maxStale) / 30);
    return {
      dir: step.dir,
      fwd: step.fwd,
      lat: step.lat,
      lon: step.lon,
      alt: last.alt,
      speed: last.speed,
      heading: step.heading,
      interpolated: false,
      estimated: true,
      signalAgeSec: ageSec,
      alpha,
    };
  }

  update(simMs: number, out: TrafficStateView) {
    const t = this.effectiveTime(simMs);
    let n = 0;
    for (const tr of this.ordered) {
      const ev = this.evaluate(tr, t);
      if (!ev || ev.alpha <= 0.01) continue;
      out.ids[n] = tr.id;
      out.kind[n] = tr.kind === "air" ? 0 : 1;
      out.family[n] = FAMILY_INDEX[tr.family];
      out.dirX[n] = ev.dir[0];
      out.dirY[n] = ev.dir[1];
      out.dirZ[n] = ev.dir[2];
      out.fwdX[n] = ev.fwd[0];
      out.fwdY[n] = ev.fwd[1];
      out.fwdZ[n] = ev.fwd[2];
      out.lat[n] = ev.lat;
      out.lon[n] = ev.lon;
      out.alt[n] = ev.alt;
      out.speed[n] = ev.speed;
      out.heading[n] = ev.heading;
      out.colorIdx[n] = tr.colorIdx;
      out.flags[n] = (ev.interpolated ? 2 : 0) | (ev.estimated ? 4 : 0);
      out.alpha[n] = ev.alpha;
      n++;
    }
    out.count = n;
  }

  getRecord(id: string, simMs: number): TrafficRecord | null {
    const tr = this.objects.get(id);
    if (!tr) return null;
    const t = this.effectiveTime(simMs);
    const ev = this.evaluate(tr, t);
    if (!ev) return null;
    return {
      id: tr.id,
      kind: tr.kind,
      family: tr.family,
      timestamp: t,
      lat: ev.lat,
      lon: ev.lon,
      alt: ev.alt,
      heading: ev.heading,
      speed: ev.speed,
      name: tr.name,
      operator: tr.operator,
      registration: tr.registration,
      origin: tr.origin,
      destination: tr.destination,
      originName: tr.origin,
      destName: tr.destination,
      phase: tr.kind === "air" ? (ev.alt > 7000 ? "cruise" : "climb") : "underway",
      progress: 0.5,
      interpolated: ev.interpolated,
      estimated: ev.estimated,
      signalAgeSec: Math.round(ev.signalAgeSec),
    };
  }

  getTrack(id: string, simMs: number): TrafficTrack | null {
    const tr = this.objects.get(id);
    if (!tr) return null;
    const t = this.effectiveTime(simMs);
    const ev = this.evaluate(tr, t);
    if (!ev) return null;
    const past: [number, number, number][] = tr.samples.filter((s) => s.t <= t).map((s) => [s.lat, s.lon, s.alt]);
    past.push([ev.lat, ev.lon, ev.alt]);
    // Projection future à l'estime sur 15 minutes (signalée comme prévision)
    const future: [number, number, number][] = [[ev.lat, ev.lon, ev.alt]];
    for (let m = 1; m <= 12; m++) {
      const p = stepGreatCircle(ev.lat, ev.lon, ev.heading, ev.speed * m * 90);
      future.push([p.lat, p.lon, ev.alt]);
    }
    return { past, future };
  }

  getHubs(): HubInfo[] {
    return [];
  }
  getHubDetails(_hubId: string, _simMs: number): HubDetails | null {
    return null;
  }
}
