/** Chef d'orchestre unifié (Manches 1, 2 et 3) : horloge -> éphémérides -> météo -> trafic -> caméra -> rendu. */
import * as THREE from "three";
import { SimClock } from "./core/clock";
import { sunAt } from "./core/ephemeris";
import { loadTerrain, makeNoise, asset } from "./data/terrainData";
import type { TerrainSource } from "./data/sources";
import sampleFeedData from "./data/baked/sample_feed.json";
import sampleWeatherData from "./data/baked/sample_weather.json";
import { Terrain } from "./planet/Terrain";
import { CloudLayer } from "./planet/clouds/CloudLayer";
import { Post } from "./planet/Post";
import { Stage } from "./stage/Stage";
import { MobileLayer } from "./layers/MobileLayer";
import { Scatter, buildActors } from "./layers/Details";
import { CameraRig } from "./view/Controls";
import { Labels } from "./view/Labels";
import { WorldTour } from "./view/WorldTour";
import { SimulatedTrafficSource } from "./traffic/SimulatedSource";
import { LiveFeedAdapter, type FeedDiagnostics } from "./traffic/LiveFeedAdapter";
import { TrafficRenderer } from "./traffic/TrafficRenderer";
import type { HubDetails, HubInfo, TrafficRecord, TrafficSource } from "./traffic/types";
import { WeatherSim, type SavedWeatherState } from "./weather/WeatherSim";
import { WeatherFeedAdapter, type WeatherFeedDiag } from "./weather/WeatherFeedAdapter";
import { WeatherVisuals } from "./weather/WeatherVisuals";
import type { StormSystem, WeatherGridSource, WeatherOverlay, WeatherSample } from "./weather/types";
import { MoonSystem } from "./moon/Moon";
import { loadMoonData, type MoonData } from "./moon/moonData";
import { LUNAR_MISSIONS, type LunarMission } from "./moon/missions";
import { latLonFromDir } from "./core/geo";
import { MOON_R_SCENE, moonOrbitAt } from "./core/ephemeris";

// Un objet caché n'a pas besoin de sa position : on n'y descend pas (ses parents bougent à chaque image, il se recale dès qu'il reparaît)
const walk = THREE.Object3D.prototype.updateMatrixWorld;
THREE.Object3D.prototype.updateMatrixWorld = function (force?: boolean) {
  if (this.visible) walk.call(this, force);
};

export interface Settings {
  clouds: boolean;
  labels: boolean;
  dof: boolean;
  bell: boolean;
  spin: boolean;
  nightMode: boolean; // vue de nuit pure (seuls villes et trafic éclairent la planète)
  exag: number;
  quality: number; // 0 auto, sinon échelle fixe
}

/** Sous la cloche, la Lune est montrée en miniature, à cette distance moyenne (rayons terrestres). Direction, phase et inclinaison restent vraies. */
const MINI_R = 2.05;
const MINI_K = MINI_R / 60.3;

export type WeatherTool = null | "depression" | "warm" | "blow" | "storm";

const STORAGE_KEY = "terre_sous_cloche_meteo_saves_v1";

export class Engine {
  clock = new SimClock();
  settings: Settings = { clouds: true, labels: true, dof: true, bell: true, spin: true, nightMode: false, exag: 1, quality: 0 };
  rig: CameraRig;
  labels: Labels;
  tour = new WorldTour();

  // Trafic (Manche 2)
  traffic: TrafficRenderer;
  simSource: SimulatedTrafficSource;
  feedSource: LiveFeedAdapter;
  sourceMode: "simulated" | "sample" | "custom" = "simulated";
  feedDiag: FeedDiagnostics | null = null;

  // Météo (Manche 3)
  weatherSim: WeatherSim;
  weatherFeed: WeatherFeedAdapter;
  weatherMode: "simulated" | "sample" | "custom" = "simulated";
  weatherFeedDiag: WeatherFeedDiag | null = null;
  weatherVisuals: WeatherVisuals;
  weatherTool: WeatherTool = null;
  followedStormId: string | null = null;

  // Lune & 75 ans de missions lunaires (Manche bonus)
  moon: MoonSystem;
  selectedMissionId: string | null = null;
  private lastCamLocalMoon = new THREE.Vector3(0, 0, 5);
  private lastCamDistMoon = 5;

  selectedVehicleId: string | null = null;
  selectedHubId: string | null = null;
  onSelectionChange: () => void = () => {};
  onThunder: (distKm: number) => void = () => {};

  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private terrain: Terrain;
  clouds: CloudLayer;
  private post: Post;
  private stage: Stage;
  private mobiles = new MobileLayer();
  private scatter: Scatter;
  private uniforms: Record<string, THREE.IUniform>;
  private src: TerrainSource;
  private raf = 0;
  private last = 0;
  private lastRender = 0;
  private scale = 0.72;
  /** Réglage de la finesse : durées d'image et de calcul cumulées, plafond retenu après un échec. */
  private pace = { n: 0, dt: 0, cpu: 0, good: 0, cap: 1, capUntil: 0, late: 0 };
  private calm = 0.72; // finesse quand la vue est immobile
  private still = 0;
  private sharp = false;
  private thrift = false;
  /** Part de chaque poste dans le calcul, en ms par image (pendant une mesure). */
  parts: Record<string, number> | null = null;
  private clockAt = 0;
  private time = 0;
  private size = [0, 0, 0];
  private volRatio = 0.5;
  private stageAlpha = 1;
  private nightAlpha = 0;
  private dirty = true;
  private lastActive = 0;
  private lostFor = 0;
  private shownFocus = "earth";
  private fade = 1; // la vue se rallume doucement après un saut Terre / Lune
  private earthView = { lat: 26, lon: 0 };
  /** Mesure en cours : on dessine à chaque image. */
  measuring = false;
  preparationMs = 0;
  onFrame: ((renderMs: number) => void) | null = null;
  /** Miniature de la Lune à l'écran (centre, rayon en pixels, présence 0..1). */
  private moonDisc = { x: 0, y: 0, r: 0, alpha: 0, line: 0 };
  private trackTimer = 0;
  private photoCallback: ((dataUrl: string) => void) | null = null;
  stats = { fps: 60, tris: 0, scale: 1, exag: 30, lat: 0, lon: 0, dist: 5, air: 0, sea: 0 };
  private canvas: HTMLCanvasElement;
  private box = [0, 0];
  private watch: ResizeObserver;
  private stageKey = "";
  private inputEl: HTMLElement;

  static async create(canvas: HTMLCanvasElement, labelCanvas: HTMLCanvasElement, input: HTMLElement, onProgress: (p: number) => void) {
    const src = await loadTerrain((p) => onProgress(p * 0.8));
    const moonData = await loadMoonData((p) => onProgress(0.8 + p * 0.2));
    return new Engine(canvas, labelCanvas, input, src, moonData);
  }

  private constructor(canvas: HTMLCanvasElement, labelCanvas: HTMLCanvasElement, input: HTMLElement, src: TerrainSource, moonData: MoonData) {
    this.canvas = canvas;
    this.inputEl = input;
    this.src = src;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;
    if (!this.renderer.extensions.has("EXT_color_buffer_float") && !this.renderer.extensions.has("EXT_color_buffer_half_float"))
      for (const t of [src.heights, src.patchHeights, moonData.heights]) {
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
      }

    // Horloge commune : rythme de départ fascinant ×60 (1 min/s)
    this.clock.setRate(60);

    const noise = makeNoise();
    this.clouds = new CloudLayer(noise);

    // Météo vivante (Manche 3)
    this.weatherSim = new WeatherSim(src, 20260714, this.clock.time);
    this.weatherFeed = new WeatherFeedAdapter();

    this.uniforms = {
      uNoise: { value: noise },
      uSun: { value: new THREE.Vector3(1, 0, 0) },
      uMoon: { value: new THREE.Vector3(0, 0, 1) },
      uNightMode: { value: 0 },
      uCloudMap: this.clouds.map,
      uWeatherA: { value: this.clouds.weatherA },
      uWeatherB: { value: this.clouds.weatherB },
      uFlashes: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 0, 0)) },
      uExag: { value: 30 },
      uCloudAlt: { value: 0.02 },
      uSeason: { value: 0.5 },
      uAutumn: { value: 0 },
      uTime: { value: 0 },
      uNear: { value: 0 },
      uFill: { value: 0.03 },
    };

    this.terrain = new Terrain(src, this.uniforms);
    this.scatter = new Scatter(src, this.uniforms);
    buildActors(this.mobiles, src, this.uniforms);

    // Trafic couplé à la météo (Manches 2 & 3)
    this.simSource = new SimulatedTrafficSource(src, this.weatherSim);
    this.feedSource = new LiveFeedAdapter("sample-feed", "Rejeu ADS-B / AIS (exemple fabriqué)");
    this.traffic = new TrafficRenderer(this.simSource, src, this.uniforms);
    this.weatherVisuals = new WeatherVisuals(this.uniforms);

    this.moon = new MoonSystem(moonData, this.uniforms);
    this.world.add(this.terrain.group, this.scatter.group, this.mobiles.group, this.traffic.group, this.weatherVisuals.group, this.moon.orbitLine);
    this.scene.add(this.world, this.moon.group);
    this.post = new Post(this.uniforms, asset("atelier"));
    this.stage = new Stage(this.renderer);
    this.rig = new CameraRig(input, this.camera);
    this.labels = new Labels(labelCanvas);

    // Méridien de départ : crépuscule vivant dès la première image
    const s = sunAt(this.clock.time);
    this.rig.lon = this.openingLon(s.lon);
    this.rig.lat = 26;
    window.addEventListener("resize", this.onResize);
    this.box = [canvas.clientWidth, canvas.clientHeight];
    this.watch = new ResizeObserver(() => {
      this.box = [canvas.clientWidth, canvas.clientHeight];
      this.poke();
    });
    this.watch.observe(canvas);
    this.rig.onEscape = () => this.back();
    this.rig.groundRadius = (p) => {
      const g = latLonFromDir(p.x / p.length(), p.y / p.length(), p.z / p.length());
      return 1 + (Math.max(0, src.sample(g.lat, g.lon).height) * this.stats.exag) / 6371000;
    };

    this.rig.onUserMove = () => {
      if (this.tour.active) this.tour.stop(this);
      this.followedStormId = null;
      this.onSelectionChange();
    };

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      setTimeout(() => location.reload(), 800);
    });
    this.warm();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private onResize = () => this.poke();

  /** Prépare tous les nuanceurs avant la première image, même ceux des maquettes vues de près. */
  private warm() {
    const r = this.renderer;
    r.debug.checkShaderErrors = false;
    r.setRenderTarget(this.post.scene);
    r.compile(this.scene, this.camera);
    this.post.warm(r);
    this.clouds.warm(r);
    r.setRenderTarget(this.post.stage);
    r.compile(this.stage.scene, this.stage.camera);
    r.setRenderTarget(null);
    for (const p of (r.info.programs ?? []) as unknown as { getUniforms(): unknown }[]) p.getUniforms();
  }

  /** Durée réelle du dessin dans la carte graphique, si le navigateur sait la donner (pendant une mesure). */
  gpu = { ms: 0, n: 0 };
  private timers: WebGLQuery[] = [];
  private timer: WebGLQuery | null = null;
  private gpuClock(on: boolean) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const x = this.parts || this.timer ? gl.getExtension("EXT_disjoint_timer_query_webgl2") : null;
    if (!x) return;
    if (!on) {
      if (this.timer) gl.endQuery(x.TIME_ELAPSED_EXT);
      if (this.timer) this.timers.push(this.timer);
      this.timer = null;
      return;
    }
    while (this.timers.length && gl.getQueryParameter(this.timers[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.timers.shift()!;
      if (!gl.getParameter(x.GPU_DISJOINT_EXT)) {
        this.gpu.ms += (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
        this.gpu.n++;
      }
      gl.deleteQuery(q);
    }
    if (this.timers.length < 8 && (this.timer = gl.createQuery())) gl.beginQuery(x.TIME_ELAPSED_EXT, this.timer);
  }

  /** Impute au poste `nom` le temps écoulé depuis la marque précédente. */
  private mark(nom: string) {
    if (!this.parts) return;
    const t = performance.now();
    this.parts[nom] = (this.parts[nom] ?? 0) + t - this.clockAt;
    this.clockAt = t;
  }

  /**
   * Finesse automatique. Une image lente n'est pas forcément la faute de la carte graphique : on ne réduit la
   * définition que si le calcul, lui, tient largement dans l'image. Une définition qui a échoué n'est retentée qu'après 20 s.
   */
  private tune(dt: number, cpu: number, moving: boolean) {
    const p = this.pace;
    if (dt > 0.095 && ++p.late < 5) return; // reprise après une pause ou un à-coup isolé
    if (dt <= 0.095) p.late = 0;
    p.n++;
    p.dt += dt;
    p.cpu += cpu;
    if (p.n < 24) return;
    const image = (p.dt / p.n) * 1000;
    const calcul = p.cpu / p.n;
    p.n = p.dt = p.cpu = 0;
    const now = performance.now();
    if (now > p.capUntil) p.cap = 1;
    const cur = moving ? this.scale : Math.max(this.scale, this.calm);
    const slow = moving ? 27 : 44;
    const quick = moving ? 20.5 : 36;
    let next = cur;
    if (image > slow && calcul < image * 0.62) {
      next = Math.max(0.48, cur - (image > slow * 1.5 ? 0.14 : 0.07));
      if (p.good > 0) {
        p.cap = next;
        p.capUntil = now + 20000;
      }
      p.good = 0;
      if (moving && cur <= 0.48) this.thrift = true; // dernier recours : des nuages un peu moins fouillés
    } else if (image < quick && this.thrift) this.thrift = false;
    else if (image < quick && ++p.good % (moving ? 3 : 2) === 0) next = Math.min(p.cap, cur + 0.07);
    if (moving) this.scale = next;
    else this.calm = next;
  }

  /** Méridien d'ouverture : jour et nuit partagés, et la Lune visible à côté du globe. */
  private openingLon(sunLon: number) {
    const m = moonOrbitAt(this.clock.time);
    const mp = new THREE.Vector3(...m.dir).multiplyScalar(m.distEarthR * MINI_K);
    let best = sunLon + 62;
    let score = -1e9;
    for (const side of [1, -1])
      for (let d = 34; d <= 100; d += 6) {
        const lon = ((((sunLon + side * d + 180) % 360) + 360) % 360) - 180;
        const la = (26 * Math.PI) / 180;
        const lo = (lon * Math.PI) / 180;
        const up = new THREE.Vector3(Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la));
        const east = new THREE.Vector3(Math.cos(lo), 0, -Math.sin(lo));
        const north = new THREE.Vector3().crossVectors(up, east);
        const ax = (-23.44 * Math.PI) / 180; // l'axe penché de la vue sous cloche
        const px = mp.dot(east) * Math.cos(ax) - mp.dot(north) * Math.sin(ax);
        const py = mp.dot(north) * Math.cos(ax) + mp.dot(east) * Math.sin(ax);
        // à côté du globe, ni sous le titre ni coupée en haut ou en bas
        const s = -Math.abs(d - 50) * 0.012 + (side > 0 ? 0.15 : 0) + Math.min(Math.abs(px), 1.75) * 2 - Math.max(0, Math.abs(py) - 0.85) * 2 - (px < 0 && py > 0.4 ? 0.4 : 0);
        if (s > score) {
          score = s;
          best = lon;
        }
      }
    return ((((best + 180) % 360) + 360) % 360) - 180;
  }

  /** Un cran en arrière : suivi, sélection, puis Lune ou système vers la Terre. */
  back() {
    if (this.tour.active) this.tour.stop(this);
    else if (this.rig.followMode !== "none" || this.rig.dawnChaser || this.selectedVehicleId || this.selectedHubId) this.clearSelection();
    else if (this.selectedMissionId) this.selectMission(null);
    else if (this.rig.focus !== "earth") this.focusBody("earth");
    else this.rig.home();
    this.poke();
  }

  get activeWeather(): WeatherGridSource {
    return this.weatherMode === "simulated" ? this.weatherSim : this.weatherFeed;
  }

  get activeSource(): TrafficSource {
    return this.traffic.getSource();
  }

  /** Bascule de source trafic (simulée, exemple ADS-B/AIS ou JSON local). */
  useSource(mode: "simulated" | "sample" | "custom", customJson?: unknown) {
    this.clearSelection();
    this.sourceMode = mode;
    if (mode === "simulated") {
      this.traffic.setSource(this.simSource);
      this.feedDiag = null;
      this.clock.setRate(60);
    } else {
      this.feedSource.clear();
      this.feedDiag = this.feedSource.loadBundle(mode === "sample" ? sampleFeedData : customJson);
      this.traffic.setSource(this.feedSource);
      if (Number.isFinite(this.feedDiag.timeStart)) {
        this.clock.set(this.feedDiag.timeStart + 25000);
        this.clock.setRate(6);
      }
      this.rig.flyTo(44.5, 4.0, 0.55, 0, 1.8);
    }
    this.poke();
    this.onSelectionChange();
  }

  /** Bascule de source météo (simulée, exemple GFS/ICON ou JSON local). */
  useWeatherSource(mode: "simulated" | "sample" | "custom", customJson?: unknown) {
    this.followedStormId = null;
    this.weatherMode = mode;
    if (mode === "simulated") {
      this.weatherFeedDiag = null;
      this.simSource.setWeatherSource(this.weatherSim);
    } else {
      this.weatherFeedDiag = this.weatherFeed.loadBundle(mode === "sample" ? sampleWeatherData : customJson);
      this.simSource.setWeatherSource(this.weatherFeed);
      if (Number.isFinite(this.weatherFeedDiag.timeStart)) {
        this.clock.set(this.weatherFeedDiag.timeStart + 3600_000 * 3);
        this.clock.setRate(600); // 10 min/s pour voir l'advection entre échéances de 6 h !
      }
    }
    this.clouds.invalidate();
    this.poke();
    this.onSelectionChange();
  }

  setWeatherOverlay(mode: WeatherOverlay) {
    this.weatherVisuals.setOverlay(mode);
    this.traffic.pulseColoring = mode === "pulse";
    this.poke();
    this.onSelectionChange();
  }

  /** Applique l'outil météo actif (« Les doigts dans les nuages ») sous un clic/toucher écran. */
  applyWeatherToolAt(clientX: number, clientY: number): string | null {
    if (!this.weatherTool) return null;
    const pt = this.rig.pick(clientX, clientY);
    if (!pt) return null;
    if (this.weatherMode !== "simulated") this.useWeatherSource("simulated");
    this.weatherSim.scrubIndex = null;
    let msg = "";
    if (this.weatherTool === "depression") {
      const st = this.weatherSim.spawnDepression(pt.lat, pt.lon);
      msg = `${st.tropical ? "Cyclone" : "Dépression"} « ${st.name} » créé (${Math.round(st.pressureHpa)} hPa)`;
    } else if (this.weatherTool === "warm") {
      this.weatherSim.warmOcean(pt.lat, pt.lon, 4.5);
      msg = `Océan réchauffé (+4,5 °C) près de ${pt.lat.toFixed(1)}°, ${pt.lon.toFixed(1)}°`;
    } else if (this.weatherTool === "blow") {
      this.weatherSim.blowFront(pt.lat, pt.lon, 26, 12);
      msg = `Souffle d'ouest appliqué sur le front`;
    } else if (this.weatherTool === "storm") {
      this.weatherSim.seedStorm(pt.lat, pt.lon);
      msg = `Cellule orageuse semée (${pt.lat.toFixed(1)}°, ${pt.lon.toFixed(1)}°)`;
    }
    this.clouds.invalidate();
    this.poke();
    return msg;
  }

  resetWeather() {
    this.weatherTool = null;
    this.followedStormId = null;
    this.weatherSim.resetInterventions(this.clock.time, this.clock.season);
    this.clouds.invalidate();
    this.poke();
    this.onSelectionChange();
  }

  /** À mi-hauteur la vue penche : on vise un peu plus loin pour garder le cyclone au milieu. */
  private stormLift(dist: number) {
    return THREE.MathUtils.clamp((dist - 0.12) * 8.5, 0, 3.6) * (1 - THREE.MathUtils.smoothstep(dist, 0.9, 1.8));
  }

  /** Suit un cyclone ou plonge directement dans son œil. */
  flyToStorm(storm: StormSystem, intoEye = false) {
    this.clearSelection();
    if (this.tour.active) this.tour.stop(this);
    this.followedStormId = storm.id;
    this.rig.flyTo(storm.lat + (intoEye ? 0 : this.stormLift(0.42)), storm.lon, intoEye ? 0.085 : 0.42, intoEye ? 25 : 0, 2.2);
    this.poke();
    this.onSelectionChange();
  }

  /** Sauvegarde / liste / recharge une situation météo dans `localStorage`. */
  listSavedWeather(): SavedWeatherState[] {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]") as SavedWeatherState[];
    } catch {
      return [];
    }
  }

  saveWeatherSituation(name: string) {
    const list = this.listSavedWeather().slice(0, 7);
    const saved = this.weatherSim.exportState(name || `Situation ${new Date(this.clock.time).toLocaleDateString("fr-FR")}`);
    list.unshift(saved);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // quota ignoré silencieusement
    }
    return saved;
  }

  loadWeatherSituation(saved: SavedWeatherState) {
    this.useWeatherSource("simulated");
    this.clock.set(saved.timeMs);
    this.weatherSim.importState(saved);
    this.clouds.invalidate();
    this.poke();
    this.onSelectionChange();
  }

  /** Mode photo haute définition (sans interface, qualité maximale). */
  capturePhotoHD(onDone: (dataUrl: string) => void) {
    this.photoCallback = onDone;
    this.dirty = true;
  }

  /** Bascule de focus entre Terre, Lune et Système Terre–Lune. */
  focusBody(target: "earth" | "moon" | "system") {
    if (this.tour.active) this.tour.stop(this);
    this.clearSelection();
    this.weatherTool = null;
    this.followedStormId = null;
    if (target !== "moon") this.selectedMissionId = null;
    if (this.rig.focus === "earth" && target !== "earth") this.earthView = { lat: this.rig.lat, lon: this.rig.lon };
    if (target === "earth" && this.rig.focus !== "earth") {
      // On retrouve la Terre là où on l'avait laissée
      this.rig.setFocus("earth", THREE.MathUtils.clamp(this.earthView.lat, -30, 35), this.earthView.lon);
    } else if (target === "moon") {
      // On arrive du côté où le Soleil éclaire le relief
      const o = moonOrbitAt(this.clock.time);
      this.syncMoonQuat(o.dir);
      const sl = new THREE.Vector3(...sunAt(this.clock.time).dir).applyQuaternion(this.rig.moonQuat.clone().invert());
      const jour = latLonFromDir(sl.x, sl.y, sl.z).lon;
      // Pleine Lune : on se décale pour garder un bord d'ombre, sans quoi le relief s'aplatit
      this.rig.setFocus("moon", 8, Math.abs(jour) < 60 ? jour - (jour < 0 ? -38 : 38) : jour * 0.5);
    } else if (target === "system") {
      // Cadrage automatique qui met toujours la Terre, la Lune ET toute l'orbite inclinée dans l'écran
      const orb = moonOrbitAt(this.clock.time);
      this.rig.setFocus("system", 32, orb.lon - 68, 148);
    } else {
      this.rig.setFocus(target);
    }
    this.poke();
    this.onSelectionChange();
  }

  private syncMoonQuat(dir: readonly number[]) {
    const toE = new THREE.Vector3(-dir[0], -dir[1], -dir[2]).normalize();
    const upA = new THREE.Vector3(0.02, 0.999, 0.015).normalize();
    const ea = new THREE.Vector3().crossVectors(upA, toE).normalize();
    const no = new THREE.Vector3().crossVectors(toE, ea).normalize();
    this.rig.moonQuat.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ea, no, toE));
  }

  /** Vue spectaculaire « Lever de Terre » depuis le limbe lunaire. */
  enterEarthrise() {
    if (this.tour.active) this.tour.stop(this);
    this.clearSelection();
    if (this.rig.focus === "earth") this.earthView = { lat: this.rig.lat, lon: this.rig.lon };
    this.rig.setFocus("moon");
    this.rig.earthrise = true;
    this.poke();
    this.onSelectionChange();
  }

  /** Sélectionne une mission lunaire et plonge optionnellement sur sa maquette miniature. */
  selectMission(id: string | null, fly = false) {
    this.selectedMissionId = id;
    if (id && fly) {
      const m = LUNAR_MISSIONS.find((x) => x.id === id);
      if (m) {
        if (this.tour.active) this.tour.stop(this);
        this.clearSelection();
        if (this.rig.focus === "earth") this.earthView = { lat: this.rig.lat, lon: this.rig.lon };
        if (this.rig.focus !== "moon") this.rig.setFocus("moon", m.lat, m.lon, 2.4);
        this.rig.earthrise = false;
        this.rig.flyTo(m.lat, m.lon, 0.14, 0, 1.9);
      }
    }
    this.poke();
    this.onSelectionChange();
  }

  getSelectedMission(): LunarMission | null {
    return this.selectedMissionId ? LUNAR_MISSIONS.find((m) => m.id === this.selectedMissionId) ?? null : null;
  }

  /** Sélectionne une mission lunaire, un astre (en vue Système), un véhicule ou un hub. */
  pickAt(clientX: number, clientY: number): boolean {
    if (this.tour.active) this.tour.stop(this);
    if (this.rig.focus === "moon") {
      const m = this.moon.missions.pickAt(
        clientX,
        clientY,
        this.inputEl,
        this.camera,
        this.moon.group,
        this.lastCamLocalMoon,
        this.moon.currentExag,
      );
      if (m) {
        this.selectMission(m.id, false);
        return true;
      }
      return false;
    }
    if (this.rig.focus === "system") {
      // Toucher la Lune ou la Terre en vue Système y plonge directement !
      const rect = this.inputEl.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const proj = (pt: THREE.Vector3) => {
        const v = pt.clone().sub(this.rig.camPos).project(this.camera);
        return [(v.x * 0.5 + 0.5) * rect.width, (-v.y * 0.5 + 0.5) * rect.height];
      };
      const [mx, my] = proj(this.moon.position);
      if (Math.hypot(mx - px, my - py) < 38) {
        this.focusBody("moon");
        return true;
      }
      const [ex, ey] = proj(new THREE.Vector3(0, 0, 0));
      if (Math.hypot(ex - px, ey - py) < 38) {
        this.focusBody("earth");
        return true;
      }
      return false;
    }
    const md = this.moonDisc;
    const box = this.inputEl.getBoundingClientRect();
    if (md.alpha > 0.5 && Math.hypot(clientX - box.left - md.x, clientY - box.top - md.y) < Math.max(26, md.r + 8)) {
      this.focusBody("moon");
      return true;
    }
    const hit = this.traffic.pickAt(clientX, clientY, this.inputEl, this.camera, this.rig.camPos, this.stats.exag);
    if (!hit) return false;
    if (hit.type === "vehicle") this.selectVehicle(hit.id, false);
    else this.selectHub(hit.hub);
    return true;
  }

  selectVehicle(id: string, fly = false) {
    this.selectedHubId = null;
    this.followedStormId = null;
    this.selectedVehicleId = id;
    this.traffic.clearHubRays();
    const rec = this.activeSource.getRecord(id, this.clock.time);
    if (rec) {
      const track = this.activeSource.getTrack(id, this.clock.time);
      this.traffic.showTrack(track, rec.kind === "sea", this.stats.exag);
      if (fly) {
        this.rig.releaseFollow(false);
        this.rig.flyTo(rec.lat, rec.lon, rec.kind === "air" ? 0.14 : 0.095, 0, 1.8);
      }
    }
    this.poke();
    this.onSelectionChange();
  }

  /** Suit une histoire ; si son avion est au sol, l'horloge avance jusqu'à son prochain vol. Renvoie l'heure atteinte, ou null. */
  followStory(id: string): number | null {
    if (this.sourceMode !== "simulated") this.useSource("simulated");
    if (this.rig.focus !== "earth") this.focusBody("earth");
    let jump: number | null = null;
    const flying = (t: number) => {
      const r = this.simSource.getRecord(id, t);
      return !r || r.kind === "sea" || (r.speed > 60 && r.progress > 0.04 && r.progress < 0.8);
    };
    if (!flying(this.clock.time))
      for (let k = 1; k <= 288; k++)
        if (flying(this.clock.time + k * 600_000)) {
          jump = this.clock.time + k * 600_000;
          this.clock.set(jump);
          if (this.clock.rate === 0) this.clock.setRate(60);
          break;
        }
    this.selectVehicle(id);
    this.setFollowMode("side");
    this.fade = 0;
    return jump;
  }

  selectHub(hub: HubInfo, fly = false) {
    this.selectedVehicleId = null;
    this.followedStormId = null;
    this.rig.releaseFollow();
    this.selectedHubId = hub.id;
    this.traffic.clearTrack();
    const details = this.activeSource.getHubDetails(hub.id, this.clock.time);
    this.traffic.showHubRays(details, this.stats.exag);
    if (fly) this.rig.flyTo(hub.lat, hub.lon, 0.35, 0, 1.6);
    this.poke();
    this.onSelectionChange();
  }

  clearSelection() {
    this.selectedVehicleId = null;
    this.selectedHubId = null;
    this.rig.releaseFollow(false);
    this.traffic.clearTrack();
    this.poke();
    this.onSelectionChange();
  }

  setFollowMode(mode: "none" | "side" | "top" | "cockpit") {
    if (!this.selectedVehicleId && mode !== "none") return;
    this.rig.dawnChaser = false;
    this.rig.followMode = mode;
    if (mode === "side") this.rig.dist = 0.036;
    else if (mode === "top") this.rig.dist = 0.09;
    else if (mode === "cockpit") this.rig.dist = 0.052;
    this.poke();
    this.onSelectionChange();
  }

  setDawnChaser(on: boolean) {
    if (this.tour.active) this.tour.stop(this);
    if (on) {
      this.rig.followMode = "none";
      this.rig.dawnChaser = true;
      this.settings.spin = false;
    } else {
      this.rig.dawnChaser = false;
    }
    this.poke();
    this.onSelectionChange();
  }

  toggleTour() {
    if (this.tour.active) this.tour.stop(this);
    else this.tour.start(this);
    this.poke();
    this.onSelectionChange();
  }

  getSelectedRecord(): TrafficRecord | null {
    return this.selectedVehicleId ? this.activeSource.getRecord(this.selectedVehicleId, this.clock.time) : null;
  }

  getSelectedHubDetails(): HubDetails | null {
    return this.selectedHubId ? this.activeSource.getHubDetails(this.selectedHubId, this.clock.time) : null;
  }

  /** Échantillon météo au point visé par la caméra (pour la sonde locale et le son). */
  getCameraWeather(): WeatherSample {
    return this.activeWeather.sample(this.rig.lat, this.rig.lon);
  }

  isNearPort(): boolean {
    if (this.rig.dist > 0.28) return false;
    for (const h of this.simSource.getHubs()) {
      if (h.kind === "sea" && Math.abs(h.lat - this.rig.lat) < 2.2 && Math.abs(h.lon - this.rig.lon) < 2.6) return true;
    }
    return false;
  }

  poke() {
    this.dirty = true;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    this.watch.disconnect();
    this.rig.dispose();
    this.renderer.dispose();
  }

  /** Définition réelle du décor, en points. */
  get definition() {
    return `${this.post.scene.width} × ${this.post.scene.height}`;
  }
  get gpuName() {
    const gl = this.renderer.getContext();
    const x = gl.getExtension("WEBGL_debug_renderer_info");
    return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "carte graphique inconnue";
  }

  private resize(forceFull = false) {
    const [w, h] = this.box;
    const dpr = forceFull ? Math.min(2, window.devicePixelRatio || 1.5) : Math.min(1.5, window.devicePixelRatio || 1);
    const scale = forceFull || this.sharp ? 1 : this.settings.quality || (this.still > 0.9 ? Math.max(this.scale, this.calm) : this.scale);
    const thrift = this.thrift && !forceFull && !this.sharp;
    const vol = (forceFull ? 1.0 : this.rig.near < 0.25 ? 0.96 : 0.55) * (thrift ? 0.75 : 1);
    this.post.volume.uniforms.uStepsF.value = thrift ? 8 : 11;
    if (!forceFull && w === this.size[0] && h === this.size[1] && scale === this.size[2] && vol === this.volRatio) return;
    this.size = [w, h, scale];
    this.volRatio = vol;
    this.renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
    this.post.setSize(Math.round(w * dpr), Math.round(h * dpr), scale, vol);
    this.dirty = true;
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.weatherSim.scrubIndex === null) this.clock.tick(dt);
    this.rig.autoSpin = this.settings.spin && this.rig.followMode === "none" && !this.rig.dawnChaser && !this.tour.active && !this.followedStormId;

    const trafficMoving = this.traffic.filter.enabled && (this.clock.rate !== 0 || this.clock.realtime);
    const active =
      this.measuring ||
      this.rig.moving ||
      (this.rig.followMode !== "none" && trafficMoving) ||
      this.rig.dawnChaser ||
      this.tour.active ||
      this.weatherVisuals.overlay === "wind" ||
      this.weatherVisuals.overlay === "pulse" ||
      this.dirty ||
      this.scatter.busy ||
      this.fade < 1 ||
      !!this.photoCallback ||
      now - this.rig.lastInput < 1500 ||
      this.labels.animating();
    const frozen = !trafficMoving && !(this.settings.spin && this.rig.dist > 2.2) && this.mobiles.visibleCount === 0 && !this.tour.active;
    if (active) this.lastActive = now;
    // Tout est en pause et l'on ne touche à rien : on laisse les fondus finir, puis on ne dessine plus du tout
    if (frozen && !active && now - this.lastActive > 1600) {
      // Dernière image avant le repos : nette, en pleine définition
      if (!this.sharp && !this.settings.quality) {
        this.sharp = true;
        this.lastRender = now;
        this.frame(now, 0.016, false);
        this.dirty = false; // le changement de définition ne doit pas relancer le dessin
      }
      return;
    }
    this.sharp = false;
    const interval = active ? 0 : 28;
    if (now - this.lastRender < interval) return;
    const frameDt = Math.min(0.1, (now - this.lastRender) / 1000);
    this.lastRender = now;
    this.dirty = false;
    this.frame(now, frameDt, active);
  };

  /** Place la miniature de la Lune près du globe, seulement quand on le voit en entier ; elle s'efface si l'on plonge ou si elle passe devant. */
  private miniMoon(orb: { dir: readonly number[]; distEarthR: number }, H: number, W: number) {
    const rig = this.rig;
    const md = this.moonDisc;
    if (rig.focus !== "earth" || rig.followMode !== "none" || rig.dist < 2.6) {
      md.alpha = md.line = 0;
      return { k: 1, size: 1 };
    }
    const p = new THREE.Vector3(...(orb.dir as [number, number, number])).multiplyScalar(orb.distEarthR * MINI_K);
    const view = rig.camPos.clone().normalize();
    const depth = p.dot(view);
    const off = Math.sqrt(Math.max(0, p.lengthSq() - depth * depth));
    const front = depth > 0 ? THREE.MathUtils.smoothstep(off, 1.12, 1.5) : 1;
    md.line = THREE.MathUtils.smoothstep(rig.dist, 2.7, 4.2);
    const size = md.line * front;
    const rel = p.clone().sub(rig.camPos);
    const d = rel.length();
    rel.project(this.camera);
    md.x = (rel.x * 0.5 + 0.5) * W;
    md.y = (-rel.y * 0.5 + 0.5) * H;
    md.r = ((MOON_R_SCENE * size) / d / Math.tan((this.camera.fov * Math.PI) / 360)) * (H / 2);
    // cachée derrière le globe : ni nom ni toucher
    md.alpha = size * (depth < 0 ? THREE.MathUtils.smoothstep(off, 1.0, 1.28) : 1);
    return { k: MINI_K, size };
  }

  private frame(now: number, dt: number, active: boolean) {
    const takingPhoto = !!this.photoCallback;
    const start = (this.clockAt = performance.now());
    this.still = active ? 0 : this.still + dt;
    this.resize(takingPhoto);
    if (!this.size[0]) return;
    this.time = now / 1000;
    const rig = this.rig;
    const u = this.uniforms;

    // 1. Météo vivante (mise à jour sur l'horloge commune)
    const wSrc = this.activeWeather;
    wSrc.update(this.clock.time, this.time, this.clock.season);

    this.mark("météo");

    // Suivi doux d'un cyclone si actif
    if (this.followedStormId && !rig.moving) {
      const st = wSrc.getStorms().find((s) => s.id === this.followedStormId);
      if (st) {
        const k = 1 - Math.exp(-dt * 2.0);
        rig.lat += (st.lat + this.stormLift(rig.dist) * Math.cos((rig.bearing * Math.PI) / 180) - rig.lat) * k;
        let dl = st.lon - rig.lon;
        if (dl > 180) dl -= 360;
        if (dl < -180) dl += 360;
        rig.lon = ((((rig.lon + dl * k + 180) % 360) + 360) % 360) - 180;
      } else {
        this.followedStormId = null;
      }
    }

    // Tour du Monde automatique
    if (this.tour.active) this.tour.update(this, dt);

    // Éclairs -> uniforme GPU + tonnerre retardé si proche
    const flashes = wSrc.getFlashes();
    const uFl = u.uFlashes.value as THREE.Vector4[];
    for (let i = 0; i < 6; i++) {
      const fl = flashes[i];
      if (fl) {
        const age = (this.time - fl.bornTime) / Math.max(0.05, fl.duration);
        const env = age >= 0 && age <= 1 ? Math.sin(age * Math.PI) * fl.intensity : 0;
        uFl[i].set(fl.dir[0], fl.dir[1], fl.dir[2], env);
        if (age >= 0 && age < 0.12 && rig.dist < 0.35) {
          const dKm = Math.hypot((fl.lat - rig.lat) * 111, (fl.lon - rig.lon) * 111 * Math.cos((rig.lat * Math.PI) / 180));
          if (dKm < 420) this.onThunder(dKm);
        }
      } else {
        uFl[i].set(0, 1, 0, 0);
      }
    }

    this.nightAlpha += ((this.settings.nightMode ? 1 : 0) - this.nightAlpha) * Math.min(1, dt * 4);
    u.uNightMode.value = this.nightAlpha;

    if (rig.focus !== this.shownFocus) {
      this.shownFocus = rig.focus;
      this.fade = 0;
    } else this.fade = Math.min(1, this.fade + dt * 1.9);
    const near = rig.near;
    const earthNear = rig.focus === "earth" ? near : 0;
    const exag = THREE.MathUtils.lerp(30, 9, Math.pow(earthNear, 0.8)) * this.settings.exag;
    u.uExag.value = exag;
    const sun = sunAt(this.clock.time);
    const moonOrb = moonOrbitAt(this.clock.time);
    u.uSun.value.set(...sun.dir);
    u.uMoon.value.set(...moonOrb.dir);
    u.uSeason.value = this.clock.season;
    u.uAutumn.value = this.clock.autumn;
    u.uTime.value = this.time % 600;
    u.uNear.value = earthNear;
    u.uFill.value = 0.035 * (1 - earthNear * 0.6) * (1 - this.nightAlpha * 0.8);
    // De loin la couche descend et s'amincit : elle épouse le globe au lieu de flotter en tranches sur son bord
    const c0 = 1 + (exag * THREE.MathUtils.lerp(3400, 6200, earthNear)) / 6371000;
    const c1 = c0 + Math.max(0.006, (exag * THREE.MathUtils.lerp(3400, 4400, earthNear)) / 6371000);
    u.uCloudAlt.value = c0 + (c1 - c0) * 0.3 - 1;

    // Synchroniser l'orbite & le verrouillage par marée de la Lune AVANT le calcul de la caméra
    rig.moonPos.set(...moonOrb.pos);
    this.syncMoonQuat(moonOrb.dir);

    // Caméra : suivi fluide d'un véhicule ou navigation Terre / Lune / Système
    const followPose =
      rig.focus === "earth" && this.selectedVehicleId && rig.followMode !== "none"
        ? this.traffic.getVehiclePose(this.selectedVehicleId)
        : null;
    // Vol posé ou disparu : la vue se libère, la fiche reste
    if (rig.followMode !== "none" && !followPose) {
      if ((this.lostFor += dt) > 1.2) {
        rig.releaseFollow(false);
        this.onSelectionChange();
      }
    } else this.lostFor = 0;
    if (followPose) {
      rig.updateFollow(dt, followPose);
    } else if (rig.focus === "moon") {
      const mGround = near > 0 ? this.moon.data.sampleHeight(rig.lat, rig.lon) : 0;
      rig.update(dt, mGround, this.moon.currentExag, sun.lon);
    } else {
      const ground = earthNear > 0 ? this.src.sample(rig.lat, rig.lon).height : 0;
      rig.update(dt, ground, exag, sun.lon);
    }

    const cam = this.camera;
    const W = this.size[0];
    const H = this.size[1];
    const aspect = W / H;
    cam.aspect = aspect;
    cam.fov =
      rig.followMode === "cockpit"
        ? 42
        : rig.earthrise
          ? 24
          : aspect < 1
            ? 2 * Math.atan(Math.tan((15 * Math.PI) / 180) / Math.pow(aspect, 0.8)) * (180 / Math.PI)
            : 30;
    const stageK = rig.focus === "earth" && this.settings.bell && rig.followMode === "none" ? THREE.MathUtils.smoothstep(rig.dist, 2.6, 4.6) : 0;
    // pendant un suivi, la fiche occupe la droite : on décale la vue pour que la pièce suivie reste dégagée
    const side = rig.followMode === "side" || rig.followMode === "top" ? Math.min(150, W * 0.13) : 0;
    cam.setViewOffset(W, H, side, H * 0.038 * stageK, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.world.position.copy(rig.camPos).negate();

    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.mark("divers");
    this.terrain.update(rig.camPos, frustum, exag);
    this.mark("relief");
    if (rig.focus === "earth") {
      this.scatter.update(rig.target, rig.dist, exag);
      this.mark("relief");
      this.mobiles.update({ time: this.time, simMs: this.clock.time, exag, sun: u.uSun.value, camPos: rig.camPos, camDist: rig.dist });
      this.traffic.update(this.clock.time, this.clock.realtime ? 1 : this.clock.rate, dt, rig.camPos, rig.dist, exag, u.uSun.value, frustum, this.selectedVehicleId, H);
    } else {
      this.scatter.group.visible = false;
    }
    this.mark("trafic");
    const cmpGrid = this.weatherMode === "simulated" ? this.weatherSim.getCompareGrid() : null;
    this.weatherVisuals.update(wSrc, cmpGrid, dt, this.time, rig.camPos, rig.focus === "earth" ? rig.dist : 6, exag);

    this.mark("météo");

    // Mise à jour de la Lune (relief LOLA CDLOD + 75 ans de missions + orbite réelle)
    const moonRes = this.moon.update(
      this.clock.time,
      rig.camPos,
      u.uSun.value,
      frustum,
      this.settings.exag,
      this.selectedMissionId,
      rig.focus === "system" || (rig.focus === "earth" && this.moonDisc.line > 0.05),
      this.miniMoon(moonOrb, H, W),
    );
    (this.moon.orbitLine.material as THREE.LineBasicMaterial).opacity = rig.focus === "system" ? 0.36 : 0.2 * this.moonDisc.line;
    this.lastCamLocalMoon.copy(moonRes.camLocal);
    this.lastCamDistMoon = moonRes.camDistMoon;

    if (this.selectedVehicleId && (this.trackTimer += dt) > 0.45) {
      this.trackTimer = 0;
      const rec = this.activeSource.getRecord(this.selectedVehicleId, this.clock.time);
      if (rec) this.traffic.showTrack(this.activeSource.getTrack(this.selectedVehicleId, this.clock.time), rec.kind === "sea", exag);
    }

    const r = this.renderer;
    this.mark("divers");
    this.gpuClock(true);
    this.clouds.update(r, wSrc, this.clock.days, this.time);
    this.mark("météo");

    const v = this.post.volume.uniforms;
    v.uInvProj.value.copy(cam.projectionMatrixInverse);
    v.uCamWorld.value.copy(cam.matrixWorld);
    v.uCam.value.copy(rig.camPos);
    v.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, this.post.volHeight);
    v.uC0.value = c0;
    v.uC1.value = c1;
    // Lorsqu'une couche d'analyse météo est affichée (vent, pression, pouls…), on allège les nuages pour une lisibilité parfaite
    const ovDim = this.weatherVisuals.overlay === "none" ? 1.0 : this.weatherVisuals.overlay === "wind" || this.weatherVisuals.overlay === "pulse" ? 0.42 : 0.35;
    v.uCloudOn.value = this.settings.clouds ? ovDim : 0;
    v.uDriftT.value = (this.clock.days * 0.9) % 64;

    r.setRenderTarget(this.post.scene);
    r.setClearColor(0x000000, 0);
    r.render(this.scene, cam);
    this.stats.tris = r.info.render.triangles;

    this.stageAlpha += ((stageK > 0 ? stageK : 0) - this.stageAlpha) * Math.min(1, dt * 8);
    const f = this.post.final.uniforms;
    f.uStage.value = this.stageAlpha;
    f.uBgMix.value = rig.focus === "earth" ? 1 - THREE.MathUtils.smoothstep(near, 0.05, 0.75) : 0;
    f.uDof.value =
      this.settings.dof && rig.followMode !== "cockpit" && !rig.earthrise && rig.focus !== "system"
        ? THREE.MathUtils.smoothstep(near, 0.55, 0.95) * (rig.followMode === "none" ? 1 : 0.55)
        : 0;
    const mu = (rig.camPos.x * sun.dir[0] + rig.camPos.y * sun.dir[1] + rig.camPos.z * sun.dir[2]) / rig.camPos.length();
    const low = THREE.MathUtils.smoothstep(0.65 - mu, 0, 0.45);
    f.uExpo.value = rig.focus === "earth" ? 1 + near * low * (mu > -0.05 ? 0.6 : 0.4) * (1 - this.nightAlpha * 0.5) : 1.04;
    f.uExpo.value *= THREE.MathUtils.smoothstep(this.fade, 0, 1);
    f.uStage.value *= THREE.MathUtils.smoothstep(this.fade, 0, 1);
    if (this.stageAlpha > 0.003) {
      // Le socle et la cloche ne bougent pas : on ne les redessine que si l'on zoome ou si l'écran change
      const key = `${rig.camPos.length().toFixed(5)}|${cam.fov.toFixed(4)}|${cam.view?.offsetX}|${cam.view?.offsetY.toFixed(3)}|${this.post.stage.width}x${this.post.stage.height}`;
      if (key !== this.stageKey) {
        this.stageKey = key;
        this.stage.sync(cam, rig.camPos.length());
        r.setRenderTarget(this.post.stage);
        r.setClearColor(0x000000, 0);
        r.render(this.stage.scene, this.stage.camera);
      }
    }
    this.post.render(r);
    this.gpuClock(false);

    // Mode Photo HD : capture directe du canvas WebGL avant de revenir à la résolution normale
    if (takingPhoto && this.photoCallback) {
      const cb = this.photoCallback;
      this.photoCallback = null;
      try {
        cb(this.canvas.toDataURL("image/png"));
      } catch {
        cb("");
      }
      this.size = [0, 0, 0]; // force retour à la résolution adaptative à la trame suivante
    }

    this.mark("dessin");
    this.labels.enabled = this.settings.labels && rig.followMode !== "cockpit" && !this.tour.active && !rig.earthrise;
    if (rig.focus === "moon") {
      this.labels.drawMoon(
        cam,
        this.moon.group,
        this.lastCamLocalMoon,
        this.lastCamDistMoon,
        this.moon.missions.visibleCats,
        this.moon.missions.maxYear,
        this.selectedMissionId,
      );
    } else if (rig.focus === "system") {
      this.labels.drawSystem(cam, rig.camPos, this.moon.position, this.moon.orbit.distKm, this.moon.orbit.phaseNameFr);
    } else {
      let disc: { x: number; y: number; r: number } | null = null;
      if (rig.dist > 2.2 && rig.followMode === "none") {
        const c = new THREE.Vector3().sub(rig.camPos).project(cam);
        const ang = Math.asin(Math.min(1, 1.0 / rig.camPos.length()));
        disc = { x: (c.x * 0.5 + 0.5) * W, y: (-c.y * 0.5 + 0.5) * H, r: (Math.tan(ang) / Math.tan((cam.fov * Math.PI) / 360)) * (H / 2) };
      }
      this.labels.draw(cam, rig.camPos, rig.dist, dt, exag, disc, this.moonDisc);
    }

    this.mark("noms");

    // résolution adaptative
    this.stats.fps += (1 / Math.max(dt, 1e-3) - this.stats.fps) * 0.05;
    if (!this.settings.quality && !takingPhoto && !this.sharp && (active || this.still > 0.9)) this.tune(dt, performance.now() - start, active);
    this.onFrame?.(performance.now() - start);
    Object.assign(this.stats, {
      scale: this.size[2],
      exag,
      lat: rig.lat,
      lon: rig.lon,
      dist: rig.dist,
      air: this.traffic.activeCount.air,
      sea: this.traffic.activeCount.sea,
    });
  }
}
