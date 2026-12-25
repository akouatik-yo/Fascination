/**
 * LE TOUR DU MONDE (Manche 3) — voyage contemplatif d'environ 12 minutes, bouclable des heures.
 *
 * Jamais deux fois exactement le même : chaque étape interroge l'état réel de la planète
 * à cet instant (terminateur d'aube, cyclone actif le plus puissant pour descendre dans son œil,
 * orage nocturne avec éclairs, aurore polaire dans la nuit arctique/australe, file de cargos
 * devant Suez, vol long-courrier suivi jusqu'à son approche finale).
 *
 * Aucun texte imposé ; le moindre geste de l'utilisateur interrompt en douceur, et un clic reprend.
 */
import { sunAt } from "../core/ephemeris";
import type { Engine } from "../engine";
import type { WeatherOverlay } from "../weather/types";

interface StageSpec {
  id: string;
  durationSec: number;
  setup: (e: Engine) => void;
  /** Mouvement lent continu pendant l'étape (dérive d'orbite, plongée douce) */
  drift?: (e: Engine, dt: number, frac: number) => void;
  cleanup?: (e: Engine) => void;
}

const wrapLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;

export class WorldTour {
  active = false;
  stageIndex = 0;
  private stageTime = 0;
  private cycle = 0;
  private stages: StageSpec[] = [];
  private trackedFlightId: string | null = null;
  private savedOverlay: WeatherOverlay = "none";

  constructor() {
    this.buildStages();
  }

  private buildStages() {
    // 10 chapitres × ~70 s = ~11 min 40 s par boucle, renouvelés dynamiquement à chaque tour
    this.stages = [
      // 1. Ouverture sous la cloche : la Terre entière qui respire
      {
        id: "cloche",
        durationSec: 55,
        setup: (e) => {
          e.clearSelection();
          e.weatherVisuals.setOverlay("none");
          e.settings.nightMode = false;
          e.settings.bell = true;
          e.settings.spin = true;
          e.clock.setRate(180); // 3 min/s : nuages et poussières d'avions vivent doucement
          const s = sunAt(e.clock.time);
          e.rig.flyTo(22, wrapLon(s.lon + 55), 5.65, 0, 5.0);
        },
        drift: (e, dt) => {
          e.rig.lon = wrapLon(e.rig.lon - dt * 1.4);
        },
      },

      // 2. Aube rasante sur l'un des grands massifs qui entre dans la lumière (Himalaya, Alpes, Andes ou Rift)
      {
        id: "aube",
        durationSec: 70,
        setup: (e) => {
          const s = sunAt(e.clock.time);
          const dawnLon = wrapLon(s.lon - 82);
          const candidates = [
            { lat: 28.2, lon: 86.6, dist: 0.14, bearing: -12 }, // Himalaya
            { lat: 45.5, lon: 7.4, dist: 0.13, bearing: 10 }, // Alpes
            { lat: -32.8, lon: -70.3, dist: 0.15, bearing: 55 }, // Andes
            { lat: -3.0, lon: 36.3, dist: 0.15, bearing: -15 }, // Grand Rift
            { lat: 35.4, lon: 138.9, dist: 0.12, bearing: -25 }, // Mont Fuji
          ];
          // Choisit le massif le plus proche du terminateur d'aube (ou fait tourner)
          let best = candidates[this.cycle % candidates.length];
          let bestD = 999;
          for (const c of candidates) {
            const d = Math.abs(wrapLon(c.lon - dawnLon));
            if (d < bestD) { bestD = d; best = c; }
          }
          e.clock.setRate(60);
          e.rig.flyTo(best.lat, best.lon, best.dist, best.bearing, 6.0);
        },
        drift: (e, dt) => {
          e.rig.bearing += dt * 1.1;
        },
      },

      // 3. Le Cyclone — approche puis descente lente jusqu'au cœur de l'œil !
      {
        id: "cyclone",
        durationSec: 85,
        setup: (e) => {
          const storms = e.activeWeather.getStorms();
          const trop = storms.filter((s) => s.tropical).sort((a, b) => b.maxWindMs - a.maxWindMs)[0] ?? storms[0];
          e.clock.setRate(180);
          if (trop) {
            e.rig.flyTo(trop.lat, trop.lon, 0.72, 15, 5.5);
          } else {
            e.rig.flyTo(16, 134, 0.65, 10, 5.5);
          }
        },
        drift: (e, dt, frac) => {
          const storms = e.activeWeather.getStorms();
          const trop = storms.filter((s) => s.tropical).sort((a, b) => b.maxWindMs - a.maxWindMs)[0] ?? storms[0];
          if (trop && frac > 0.15) {
            // Suit le centre du cyclone et plonge progressivement dans l'œil (dist 0.72 -> 0.085)
            const k = 1 - Math.exp(-dt * 0.9);
            e.rig.lat += (trop.lat - e.rig.lat) * k;
            e.rig.lon = wrapLon(e.rig.lon + wrapLon(trop.lon - e.rig.lon) * k);
            const targetDist = frac < 0.72 ? 0.72 - ((frac - 0.15) / 0.57) * 0.635 : 0.085 + ((frac - 0.72) / 0.28) * 0.35;
            e.rig.dist += (targetDist - e.rig.dist) * Math.min(1, dt * 0.6);
            e.rig.bearing += dt * 1.4;
          }
        },
      },

      // 4. File de cargos devant le canal de Suez et mer Rouge
      {
        id: "suez",
        durationSec: 65,
        setup: (e) => {
          e.clock.setRate(90);
          e.rig.flyTo(31.2, 32.35, 0.12, -25, 5.5);
        },
        drift: (e, dt) => {
          e.rig.bearing += dt * 0.9;
        },
      },

      // 5. Le Grand Souffle — vue des vents en filets de particules (courants-jets & alizés)
      {
        id: "vents",
        durationSec: 65,
        setup: (e) => {
          e.weatherVisuals.setOverlay("wind");
          e.clock.setRate(300);
          e.rig.flyTo(38, -28, 2.25, 0, 5.0);
        },
        drift: (e, dt) => {
          e.rig.lon = wrapLon(e.rig.lon + dt * 2.2);
        },
        cleanup: (e) => {
          e.weatherVisuals.setOverlay("none");
        },
      },

      // 6. Orages silencieux de nuit (Congo ou cellule la plus pluvieuse côté nuit)
      {
        id: "orage",
        durationSec: 70,
        setup: (e) => {
          e.clock.setRate(60);
          const s = sunAt(e.clock.time);
          const nightLon = wrapLon(s.lon + 175);
          // Cherche un foyer orageux dans l'hémisphère nuit, sinon bassin du Congo
          const g = e.activeWeather.getGrid();
          let bestLat = -1.5, bestLon = 21.5, bestRain = 0;
          for (let j = 10; j < g.height - 10; j++) {
            const lat = 90 - ((j + 0.5) / g.height) * 180;
            for (let i = 0; i < g.width; i++) {
              const lon = -180 + ((i + 0.5) / g.width) * 360;
              if (Math.abs(wrapLon(lon - nightLon)) > 82) continue;
              const rn = g.rain[j * g.width + i];
              if (rn > bestRain) { bestRain = rn; bestLat = lat; bestLon = lon; }
            }
          }
          e.rig.flyTo(bestLat, bestLon, 0.22, 12, 5.5);
        },
        drift: (e, dt) => {
          e.rig.bearing += dt * 0.8;
        },
      },

      // 7. Suivi d'un avion (accompagnement doux au-dessus des mers / montagnes)
      {
        id: "vol",
        durationSec: 85,
        setup: (e) => {
          // Sélectionne un vol actif proche de sa descente ou une belle histoire aérienne
          const st = e.traffic.state;
          let pick = "STORY-POLE-1";
          let bestScore = -1;
          for (let i = 0; i < st.count; i++) {
            if (st.kind[i] !== 0 || st.alpha[i] < 0.5) continue;
            const rec = e.activeSource.getRecord(st.ids[i], e.clock.time);
            if (!rec) continue;
            // Privilégier un vol en croisière avancée ou descente pour le voir se poser !
            const sc = rec.progress > 0.65 && rec.progress < 0.94 ? 10 + rec.progress : rec.weatherDiverted ? 9 : 1;
            if (sc > bestScore) { bestScore = sc; pick = st.ids[i]; }
          }
          this.trackedFlightId = pick;
          e.clock.setRate(35);
          e.selectVehicle(pick, false);
          e.setFollowMode("side");
        },
        drift: (e, _dt, frac) => {
          // Passe brièvement au poste de pilotage au milieu puis revient sur le côté pour l'atterrissage
          if (frac > 0.42 && frac < 0.68 && e.rig.followMode !== "cockpit") e.setFollowMode("cockpit");
          else if (frac >= 0.68 && e.rig.followMode !== "side") e.setFollowMode("side");
        },
        cleanup: (e) => {
          e.clearSelection();
          this.trackedFlightId = null;
        },
      },

      // 8. Aurores boréales / australes dans la nuit polaire
      {
        id: "aurores",
        durationSec: 65,
        setup: (e) => {
          const s = sunAt(e.clock.time);
          const nightLon = wrapLon(s.lon + 180);
          const north = e.clock.season < 0.5;
          e.clock.setRate(60);
          e.rig.flyTo(north ? 67 : -67, nightLon, 0.95, north ? 0 : 180, 5.5);
        },
        drift: (e, dt) => {
          e.rig.lon = wrapLon(e.rig.lon + dt * 1.6);
        },
      },

      // 9. Le Pouls de la Planète — vue symphonique de nuit
      {
        id: "pouls",
        durationSec: 65,
        setup: (e) => {
          e.settings.nightMode = true;
          e.weatherVisuals.setOverlay("pulse");
          e.clock.setRate(240);
          e.rig.flyTo(26, 20, 2.55, 0, 5.5);
        },
        drift: (e, dt) => {
          e.rig.lon = wrapLon(e.rig.lon - dt * 2.0);
        },
        cleanup: (e) => {
          e.settings.nightMode = false;
          e.weatherVisuals.setOverlay("none");
        },
      },

      // 10. Détroit de Gibraltar ou Hawaï — retour à la tendresse de la maquette
      {
        id: "maquette",
        durationSec: 60,
        setup: (e) => {
          e.clock.setRate(60);
          if (this.cycle % 2 === 0) e.rig.flyTo(36.0, -5.45, 0.095, 10, 5.5);
          else e.rig.flyTo(20.2, -156.4, 0.11, -15, 5.5);
        },
        drift: (e, dt) => {
          e.rig.bearing += dt * 1.0;
        },
      },

      // 11. Escapade lunaire : survol de la Mer de la Tranquillité puis Lever de Terre !
      {
        id: "lune",
        durationSec: 70,
        setup: (e) => {
          e.clock.setRate(60);
          e.rig.setFocus("moon", 0.674, 23.473, 1.85);
          e.rig.flyTo(0.674, 23.473, 0.16, 15, 6.0);
        },
        drift: (e, dt, frac) => {
          if (frac > 0.62 && !e.rig.earthrise) e.rig.earthrise = true;
          else if (!e.rig.earthrise) e.rig.bearing += dt * 1.2;
        },
        cleanup: (e) => {
          e.rig.setFocus("earth");
        },
      },
    ];
  }

  start(e: Engine) {
    this.savedOverlay = e.weatherVisuals.overlay;
    this.active = true;
    this.stageIndex = 0;
    this.stageTime = 0;
    this.stages[0].setup(e);
  }

  stop(e: Engine) {
    if (!this.active) return;
    this.stages[this.stageIndex]?.cleanup?.(e);
    e.weatherVisuals.setOverlay(this.savedOverlay);
    e.settings.nightMode = false;
    this.active = false;
  }

  next(e: Engine) {
    if (!this.active) return;
    this.stages[this.stageIndex]?.cleanup?.(e);
    this.stageIndex = (this.stageIndex + 1) % this.stages.length;
    if (this.stageIndex === 0) this.cycle++;
    this.stageTime = 0;
    this.stages[this.stageIndex].setup(e);
  }

  update(e: Engine, dt: number) {
    if (!this.active) return;
    const st = this.stages[this.stageIndex];
    this.stageTime += dt;
    const frac = Math.min(1, this.stageTime / st.durationSec);
    st.drift?.(e, dt, frac);
    if (this.stageTime >= st.durationSec) {
      this.next(e);
    }
  }

  get currentStageId() {
    return this.stages[this.stageIndex]?.id ?? "";
  }

  get currentTrackedFlight() {
    return this.trackedFlightId;
  }
}
