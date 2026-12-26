/** Chef d'orchestre unifié (Manches 1, 2 et 3) : horloge -> éphémérides -> météo -> caméra -> rendu. */
import * as THREE from "three";
import { SimClock } from "./core/clock";
import { sunAt } from "./core/ephemeris";
import { loadTerrain, makeNoise, asset } from "./data/terrainData";
import { LayerLoader, drain, pause } from "./data/pace";
import type { TerrainSource } from "./data/sources";
import sampleWeatherData from "./data/baked/sample_weather.json";
import { Terrain } from "./planet/Terrain";
import { CloudLayer } from "./planet/clouds/CloudLayer";
import { Post } from "./planet/Post";
import { Stage } from "./stage/Stage";
import { Stars } from "./stage/Stars";
import { MobileLayer } from "./layers/MobileLayer";
import { Scatter, buildActors } from "./layers/Details";
import { CameraRig } from "./view/Controls";
import { Labels } from "./view/Labels";
import { WorldTour } from "./view/WorldTour";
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
  nightMode: boolean; // vue de nuit pure (seules les villes éclairent la planète)
  exag: number;
  quality: number; // 0 auto, sinon échelle fixe
}

/** Sous la cloche, la Lune est montrée en miniature, à cette distance moyenne (rayons terrestres). Direction, phase et inclinaison restent vraies. */
const MINI_R = 2.05;
const MINI_K = MINI_R / 60.3;

/** Ouverture particulière (depuis Astéria) : cloche levée, date imposée. */
export interface Opening {
  bell?: boolean;
  time?: number;
}

export type WeatherTool = null | "depression" | "warm" | "blow" | "storm";

const STORAGE_KEY = "terre_sous_cloche_meteo_saves_v1";

export class Engine {
  clock = new SimClock();
  settings: Settings = { clouds: true, labels: true, dof: true, bell: true, spin: true, nightMode: false, exag: 1, quality: 0 };
  rig!: CameraRig;
  labels!: Labels;
  tour = new WorldTour();

  // Météo (Manche 3)
  weatherSim!: WeatherSim;
  weatherFeed!: WeatherFeedAdapter;
  weatherMode: "simulated" | "sample" | "custom" = "simulated";
  weatherFeedDiag: WeatherFeedDiag | null = null;
  weatherVisuals!: WeatherVisuals;
  weatherTool: WeatherTool = null;
  followedStormId: string | null = null;

  // Lune & 75 ans de missions lunaires (Manche bonus)
  moon!: MoonSystem;
  selectedMissionId: string | null = null;
  private lastCamLocalMoon = new THREE.Vector3(0, 0, 5);
  private lastCamDistMoon = 5;

  onSelectionChange: () => void = () => {};
  onThunder: (distKm: number) => void = () => {};
  /** La carte graphique a rendu la main : par défaut, la page se recharge. */
  onLost: () => void = () => void setTimeout(() => location.reload(), 800);

  private renderer: THREE.WebGLRenderer;
  private camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private terrain!: Terrain;
  clouds!: CloudLayer;
  private post!: Post;
  private stage!: Stage;
  private stars = new Stars();
  /** 1 = cloche et atelier, 0 = cloche levée sur le ciel étoilé (fondu). */
  private bellK = 1;
  private mobiles = new MobileLayer();
  private scatter!: Scatter;
  private uniforms!: Record<string, THREE.IUniform>;
  private src!: TerrainSource;
  private raf = 0;
  private last = 0;
  private lastRender = 0;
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
  private shownFocus = "earth";
  private fade = 1; // la vue se rallume doucement après un saut Terre / Lune
  private earthView = { lat: 26, lon: 0 };
  /** Mesure en cours : on dessine à chaque image. */
  measuring = false;
  /** Essais de la mesure : définition imposée, détails coupés. */
  measuredScale = 0;
  details = true;
  preparationMs = 0;
  onFrame: ((renderMs: number) => void) | null = null;
  /** Miniature de la Lune à l'écran (centre, rayon en pixels, présence 0..1). */
  private moonDisc = { x: 0, y: 0, r: 0, alpha: 0, line: 0 };
  private photoCallback: ((dataUrl: string) => void) | null = null;
  stats = { fps: 60, tris: 0, scale: 1, exag: 30, lat: 0, lon: 0, dist: 5 };
  private canvas: HTMLCanvasElement;
  private box = [0, 0];
  private watch!: ResizeObserver;
  private stageKey = "";
  private inputEl: HTMLElement;

  static async create(canvas: HTMLCanvasElement, labelCanvas: HTMLCanvasElement, input: HTMLElement, onProgress: (p: number) => void, opening: Opening = {}) {
    const e = new Engine(canvas, input);
    await pause(true);
    const gpu = new LayerLoader(e.renderer);
    const src = await loadTerrain(gpu, (p) => onProgress(p * 0.72));
    const moonData = await loadMoonData(gpu, (p) => onProgress(0.72 + p * 0.12));
    await e.build(labelCanvas, src, moonData, opening, async (p) => {
      onProgress(0.84 + p * 0.16);
      await pause(true);
    });
    return e;
  }

  private constructor(canvas: HTMLCanvasElement, input: HTMLElement) {
    this.canvas = canvas;
    this.inputEl = input;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(1);
    this.renderer.autoClear = true;
  }

  /** Monte la maquette, une pièce à la fois. */
  private async build(labelCanvas: HTMLCanvasElement, src: TerrainSource, moonData: MoonData, opening: Opening, step: (p: number) => Promise<void>) {
    const { canvas, inputEl: input } = this;
    canvas.style.visibility = labelCanvas.style.visibility = "hidden"; // le navigateur n'attend pas la carte graphique pour composer la page
    this.src = src;
    // Horloge commune : rythme de départ fascinant ×60 (1 min/s)
    if (opening.time !== undefined) this.clock.set(opening.time);
    this.clock.setRate(60);
    if (opening.bell === false) this.settings.bell = false;
    this.bellK = this.stageAlpha = this.settings.bell ? 1 : 0;

    const noise = await makeNoise();
    this.renderer.initTexture(noise);
    await step(0.05);
    this.clouds = new CloudLayer(noise);

    // Météo vivante (Manche 3)
    this.weatherSim = new WeatherSim(src, 20260714, this.clock.time, true);
    await step(0.1);
    await this.weatherSim.prepare(this.clock.time, this.clock.season, pause);
    await step(0.25);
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
      uFlashOn: { value: 0 },
      uExag: { value: 30 },
      uCloudAlt: { value: 0.02 },
      uSeason: { value: 0.5 },
      uAutumn: { value: 0 },
      uTime: { value: 0 },
      uNear: { value: 0 },
      uFill: { value: 0.03 },
    };

    this.terrain = new Terrain(src, this.uniforms);
    await step(0.3);
    this.scatter = new Scatter(src, this.uniforms);
    await step(0.35);
    await buildActors(this.mobiles, src, this.uniforms, pause);
    await step(0.4);

    this.weatherVisuals = new WeatherVisuals(this.uniforms);
    await step(0.45);

    this.moon = new MoonSystem(moonData, this.uniforms);
    await step(0.5);
    await this.moon.prepare(pause);
    await step(0.55);
    this.world.add(this.terrain.group, this.scatter.group, this.mobiles.group, this.weatherVisuals.group, this.moon.orbitLine);
    this.scene.add(this.world, this.moon.group, this.stars.points);
    // décor d'atelier, déplié à part puis donné tout prêt à la carte graphique
    const text = atob(asset("atelier").split(",")[1]);
    const image = await createImageBitmap(new Blob([Uint8Array.from(text, (c) => c.charCodeAt(0))], { type: "image/webp" }), { imageOrientation: "flipY", colorSpaceConversion: "none" });
    const room = new THREE.Texture(image);
    room.flipY = false;
    room.needsUpdate = true;
    this.renderer.initTexture(room);
    this.post = new Post(this.uniforms, room);
    await step(0.6);
    this.stage = new Stage();
    await this.stage.prepare(this.renderer, pause);
    await step(0.65);
    this.rig = new CameraRig(input, this.camera);
    this.labels = new Labels(labelCanvas);

    // Méridien de départ : crépuscule vivant dès la première image
    this.overture();
    window.addEventListener("resize", this.onResize);
    this.box = [canvas.clientWidth, canvas.clientHeight];
    this.watch = new ResizeObserver(() => {
      this.box = [canvas.clientWidth, canvas.clientHeight];
      this.poke();
    });
    this.watch.observe(canvas);
    this.rig.onEscape = () => this.back();
    this.rig.onUserMove = () => {
      if (this.tour.active) this.tour.stop(this);
      this.followedStormId = null;
      this.onSelectionChange();
    };

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.onLost();
    });
    await this.warm(step);
    // Premières images dessinées à l'abri, la carte graphique tenue au pas : aucune ne se fera attendre ensuite
    this.last = this.lastRender = performance.now();
    this.weatherSim.update(this.clock.time, 0, this.clock.season);
    for (let k = 0; k < 6; k++) {
      this.clouds.update(this.renderer, this.weatherSim, this.clock.days, performance.now() / 1000, 1);
      await drain(this.renderer);
      await step(0.9 + k * 0.01);
    }
    for (let k = 0; k < 2; k++) {
      this.post.shown = k > 0;
      if (k) canvas.style.visibility = labelCanvas.style.visibility = "";
      this.frame(performance.now(), 0.016, true);
      await drain(this.renderer);
      await step(0.97 + k * 0.03);
    }
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private onResize = () => this.poke();

  /** Prépare tous les nuanceurs avant la première image, même ceux des maquettes vues de près ; la carte les traduit à côté. */
  private async warm(step: (p: number) => Promise<void>) {
    const r = this.renderer;
    r.debug.checkShaderErrors = false;
    // un objet à la fois : chaque nuanceur demandé dans son propre morceau
    const seen = new Set<string>();
    const queue: [THREE.Object3D, THREE.Scene, THREE.Camera, THREE.WebGLRenderTarget][] = [];
    for (const [scene, cam, target] of [[this.scene, this.camera, this.post.scene], [this.stage.scene, this.stage.camera, this.post.stage]] as const)
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (!m || seen.has(m.uuid)) return;
        seen.add(m.uuid);
        queue.push([o, scene, cam, target]);
      });
    for (const [o, scene, cam, target] of queue) {
      r.setRenderTarget(target);
      const kids = o.children;
      o.children = [];
      r.compile(o, cam, scene);
      o.children = kids;
      await pause();
    }
    await step(0.7);
    for (const one of this.post.warm(r)) {
      one();
      await pause();
    }
    this.clouds.warm(r);
    r.setRenderTarget(null);
    // on attend les traductions sans bloquer, puis chaque nuanceur livre la liste de ses réglages
    const programs = (r.info.programs ?? []) as unknown as { isReady(): boolean; getUniforms(): unknown }[];
    let n = 0;
    await drain(r);
    for (const p of programs) {
      for (let k = 0; k < 600 && !p.isReady(); k++) await new Promise((ok) => setTimeout(ok, 16));
      p.getUniforms();
      if (n % 6 === 5) await drain(r);
      await step(0.72 + (0.18 * ++n) / programs.length);
    }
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
    // Quarante images par seconde pour la planète, trente au ras du relief, où chaque point coûte bien plus
    const slow = moving ? (this.view === 1 ? 35 : 26) : 44;
    const quick = moving ? (this.view === 1 ? 29 : 20.5) : 36;
    let next = cur;
    if (image > slow && calcul < image * 0.62) {
      next = Math.max(0.48, cur * Math.max(0.7, Math.min(0.94, Math.sqrt((slow * 0.92) / image))));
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

  /** Chaque sorte de vue garde sa finesse : la planète (0), le relief de près (1), la Lune et le système (2). */
  private scales = [0.67, 0.5, 0.72];
  private view = 0;
  private get scale() {
    return this.scales[this.view];
  }
  private set scale(v: number) {
    this.scales[this.view] = v;
  }
  private sortView() {
    const n = this.rig.near;
    const v = this.rig.focus !== "earth" ? 2 : n > (this.view === 1 ? 0.35 : 0.45) ? 1 : 0;
    if (v === this.view) return;
    this.view = v;
    Object.assign(this.pace, { n: 0, dt: 0, cpu: 0, good: 0, cap: 1, capUntil: 0 });
    this.thrift = false;
  }

  /** Méridien d’ouverture (64° du Soleil au plus : toujours côté jour ; même borne dans Astéria, vueTerre) : jour et nuit partagés, et la Lune visible à côté du globe si la cloche est levée. */
  private openingLon(sunLon: number) {
    const m = moonOrbitAt(this.clock.time);
    const mp = new THREE.Vector3(...m.dir).multiplyScalar(m.distEarthR * MINI_K);
    let best = sunLon + 62;
    let score = -1e9;
    for (const side of [1, -1])
      for (let d = 34; d <= 64; d += 6) {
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
        const s = -Math.abs(d - 50) * 0.012 + (side > 0 ? 0.15 : 0) + (this.settings.bell ? 0 : Math.min(Math.abs(px), 1.75) * 2 - Math.max(0, Math.abs(py) - 0.85) * 2 - (px < 0 && py > 0.4 ? 0.4 : 0));
        if (s > score) {
          score = s;
          best = lon;
        }
      }
    return ((((best + 180) % 360) + 360) % 360) - 180;
  }

  /** Un cran en arrière : tour, chasse à l'aube, mission, puis Lune ou système vers la Terre. */
  back() {
    if (this.tour.active) this.tour.stop(this);
    else if (this.rig.dawnChaser) this.clearSelection();
    else if (this.selectedMissionId) this.selectMission(null);
    else if (this.rig.focus !== "earth") this.focusBody("earth");
    else {
      this.followedStormId = null;
      this.rig.home();
    }
    this.poke();
  }

  get activeWeather(): WeatherGridSource {
    return this.weatherMode === "simulated" ? this.weatherSim : this.weatherFeed;
  }

  /** Vrai s'il reste un niveau à remonter avant de quitter la Terre entière. */
  get deeper() {
    return this.tour.active || this.rig.dawnChaser || !!this.selectedMissionId || this.rig.focus !== "earth" || this.rig.aim < 3.6;
  }

  /** Dort : plus aucun dessin. */
  sleep() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  /** Se réveille à la date donnée, dans la vue d'ouverture. */
  wake(time?: number) {
    if (time !== undefined) {
      this.clock.set(time);
      this.clock.setRate(60);
      this.overture(false);
    }
    this.last = this.lastRender = performance.now();
    this.poke();
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }
  /** Vue d'ouverture : planète entière, jour et nuit partagés ; elle reste posée un instant avant de tourner. */
  overture(bell = this.settings.bell) {
    this.settings.bell = bell;
    this.bellK = this.stageAlpha = bell ? 1 : 0;
    this.selectedMissionId = this.followedStormId = null;
    this.rig.setFocus("earth", 26, this.openingLon(sunAt(this.clock.time).lon));
    this.shownFocus = "earth";
    this.fade = 1;
  }

  /** Bascule de source météo (simulée, exemple GFS/ICON ou JSON local). */
  useWeatherSource(mode: "simulated" | "sample" | "custom", customJson?: unknown) {
    this.followedStormId = null;
    this.weatherMode = mode;
    if (mode === "simulated") {
      this.weatherFeedDiag = null;
    } else {
      this.weatherFeedDiag = this.weatherFeed.loadBundle(mode === "sample" ? sampleWeatherData : customJson);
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

  /** Sélectionne une mission lunaire ou un astre. */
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
    return false;
  }

  clearSelection() {
    this.rig.releaseChase(false);
    this.poke();
    this.onSelectionChange();
  }

  setDawnChaser(on: boolean) {
    if (this.tour.active) this.tour.stop(this);
    if (on) {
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

  /** Échantillon météo au point visé par la caméra (pour la sonde locale et le son). */
  getCameraWeather(): WeatherSample {
    return this.activeWeather.sample(this.rig.lat, this.rig.lon);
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
    return `${this.post.scene.width}×${this.post.scene.height}`;
  }
  /** Part de la pleine définition employée à cet instant. */
  get scaleNow() {
    return this.size[2];
  }
  /** Halo et flou des bords, coupés le temps d'un essai. */
  set effects(on: boolean) {
    this.post.effects = on;
  }
  get gpuName() {
    const gl = this.renderer.getContext();
    const x = gl.getExtension("WEBGL_debug_renderer_info");
    return x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "carte graphique inconnue";
  }

  private resize(forceFull = false) {
    this.sortView();
    const [w, h] = this.box;
    const dpr = forceFull ? Math.min(2, window.devicePixelRatio || 1.5) : Math.min(1.5, window.devicePixelRatio || 1);
    const auto = this.still > 0.9 ? Math.max(this.scale, this.calm) : this.scale;
    const scale = forceFull || this.sharp ? 1 : this.measuredScale || this.settings.quality || auto;
    const thrift = this.thrift && !forceFull && !this.sharp;
    // Les nuages gardent leur propre finesse quand celle du décor monte : ils sont doux par nature
    const full = forceFull || this.sharp;
    const base = this.rig.near < 0.25 ? 0.96 : 0.55;
    const vol = forceFull ? 1 : (full ? base : THREE.MathUtils.clamp((base * 0.48) / scale, base * 0.62, base)) * (thrift ? 0.75 : 1);
    this.post.volume.uniforms.uStepsF.value = thrift ? 8 : 11;
    if (!forceFull && w === this.size[0] && h === this.size[1] && scale === this.size[2] && vol === this.volRatio) return;
    this.size = [w, h, scale];
    this.volRatio = vol;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) this.renderer.setSize(W, H, false);
    this.post.setSize(W, H, scale, vol);
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.weatherSim.scrubIndex === null) this.clock.tick(dt);
    this.rig.autoSpin = this.settings.spin && !this.rig.dawnChaser && !this.tour.active && !this.followedStormId;

    const running = this.clock.rate !== 0 || this.clock.realtime;
    const spinning = this.rig.autoSpin && this.rig.dist > 2.2;
    const active =
      this.measuring ||
      this.rig.moving ||
      this.rig.dawnChaser ||
      this.tour.active ||
      this.weatherVisuals.overlay === "wind" ||
      this.weatherVisuals.overlay === "pulse" ||
      this.dirty ||
      this.settling ||
      this.scatter.busy ||
      !!this.photoCallback ||
      now - this.rig.lastInput < 700 ||
      this.labels.animating();
    const alive = this.mobiles.visibleCount > 0; // baleines, phares, montgolfières
    // Tout est en pause et plus aucun fondu ne court : on ne dessine plus du tout
    if (!running && !spinning && !alive && !active) {
      // Dernière image avant le repos : nette, en pleine définition
      if (!this.sharp && !this.settings.quality) {
        this.sharp = true;
        this.lastRender = now;
        this.frame(now, 0.016, false);
        this.dirty = false;
      }
      return;
    }
    this.sharp = false;
    const interval = active ? 0 : spinning || alive || this.uniforms.uFlashOn.value > 0 ? 28 : this.pause;
    if (now - this.lastRender < interval) return;
    const frameDt = Math.min(0.1, (now - this.lastRender) / 1000);
    this.lastRender = now;
    this.dirty = false;
    this.frame(now, frameDt, active, interval);
  };

  /** Un fondu est en cours (arrivée sur un astre, cloche, nuit, carte des nuages). */
  private get settling() {
    const s = this.settings;
    const stage = this.rig.focus === "earth" && s.bell ? THREE.MathUtils.smoothstep(this.rig.dist, 2.6, 4.6) : 0;
    return (
      this.fade < 1 ||
      this.bellK !== (s.bell ? 1 : 0) ||
      Math.abs(this.stageAlpha - stage) > 0.004 ||
      Math.abs(this.nightAlpha - (s.nightMode ? 1 : 0)) > 0.004 ||
      this.clouds.pending
    );
  }

  /** Vue immobile, temps qui passe : on ne redessine qu'à la vitesse où les ombres avancent (un demi-point d'écran) ; la houle, plus lente encore, suit. */
  private get pause() {
    const px = ((Math.max(1, Math.abs(this.clock.rate)) / 86400) * 2 * Math.PI * this.box[1] * 0.45) / Math.max(0.5, this.rig.dist / 2.5);
    return THREE.MathUtils.clamp(500 / px, 28, 110);
  }

  /** Cloche levée : la miniature de la Lune se tient près du globe quand on le voit en entier ; elle s'efface si l'on plonge ou si elle passe devant. Sous la cloche, aucune Lune. */
  private miniMoon(orb: { dir: readonly number[]; distEarthR: number }, H: number, W: number) {
    const rig = this.rig;
    const md = this.moonDisc;
    if (rig.focus !== "earth" || this.settings.bell || rig.dist < 2.6) {
      md.alpha = md.line = 0;
      return { k: 1, size: rig.focus === "earth" && this.settings.bell ? 0 : 1 };
    }
    const p = new THREE.Vector3(...(orb.dir as [number, number, number])).multiplyScalar(orb.distEarthR * MINI_K);
    const view = rig.camPos.clone().normalize();
    const depth = p.dot(view);
    const off = Math.sqrt(Math.max(0, p.lengthSq() - depth * depth));
    const front = depth > 0 ? THREE.MathUtils.smoothstep(off, 1.12, 1.5) : 1;
    md.line = THREE.MathUtils.smoothstep(rig.dist, 2.7, 4.2) * (1 - THREE.MathUtils.smoothstep(this.bellK, 0, 0.5));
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

  private air = { key: "", at: 0, marks: Array.from({ length: 5 }, () => ({ p: new THREE.Vector3(), x: 0, y: 0 })) };
  /** Les nuages et l'air ne se recalculent que si cinq repères posés sur le globe ont bougé d'un tiers de point à l'écran, ou si le temps a passé. */
  private airMoved(cam: THREE.PerspectiveCamera, pos: THREE.Vector3, flash: boolean) {
    const a = this.air;
    const v = this.post.volume.uniforms;
    const { width, height } = this.post.scene;
    const key = `${width}|${this.volRatio}|${cam.fov.toFixed(3)}|${v.uCloudOn.value}|${this.nightAlpha.toFixed(3)}|${v.uC0.value.toFixed(5)}|${v.uNear.value.toFixed(3)}|${this.clouds.map.value.id}`;
    const stale = (this.time - a.at) * Math.max(1, Math.abs(this.clock.rate) / 60) > 0.5;
    const q = this.vtmp;
    const see = (m: { p: THREE.Vector3 }) => q.copy(m.p).sub(pos).project(cam);
    let moved = flash || stale || key !== a.key || this.rig.focus !== "earth";
    for (const m of a.marks) {
      if (moved) break;
      see(m);
      moved = Math.hypot((q.x - m.x) * width, (q.y - m.y) * height) > 0.7;
    }
    if (!moved) return false;
    a.key = key;
    a.at = this.time;
    const c = pos.clone().normalize();
    const east = new THREE.Vector3(c.z, 0, -c.x).normalize();
    const north = new THREE.Vector3().crossVectors(c, east);
    const w = Math.min(0.9, Math.max(0.03, this.rig.dist * 0.4));
    a.marks.forEach((m, i) => {
      m.p.copy(c);
      if (i) m.p.addScaledVector(east, i & 1 ? w : -w).addScaledVector(north, i & 2 ? w : -w).normalize();
      see(m);
      m.x = q.x;
      m.y = q.y;
    });
    return true;
  }
  private vtmp = new THREE.Vector3();

  private frame(now: number, dt: number, active: boolean, interval = 0) {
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
    let lit = 0;
    for (let i = 0; i < 6; i++) {
      const fl = flashes[i];
      if (fl) {
        const age = (this.time - fl.bornTime) / Math.max(0.05, fl.duration);
        const env = age >= 0 && age <= 1 ? Math.sin(age * Math.PI) * fl.intensity : 0;
        uFl[i].set(fl.dir[0], fl.dir[1], fl.dir[2], env);
        if (env > 0.01) lit = 1;
        if (age >= 0 && age < 0.12 && rig.dist < 0.35) {
          const dKm = Math.hypot((fl.lat - rig.lat) * 111, (fl.lon - rig.lon) * 111 * Math.cos((rig.lat * Math.PI) / 180));
          if (dKm < 420) this.onThunder(dKm);
        }
      } else {
        uFl[i].set(0, 1, 0, 0);
      }
    }

    u.uFlashOn.value = lit;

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

    // Caméra : navigation Terre / Lune / Système
    if (rig.focus === "moon") {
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
      rig.earthrise
        ? 24
        : aspect < 1
          ? 2 * Math.atan(Math.tan((15 * Math.PI) / 180) / Math.pow(aspect, 0.8)) * (180 / Math.PI)
          : 30;
    const stageK = rig.focus === "earth" && this.settings.bell ? THREE.MathUtils.smoothstep(rig.dist, 2.6, 4.6) : 0;
    cam.setViewOffset(W, H, 0, H * 0.038 * stageK, W, H);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.world.position.copy(rig.camPos).negate();

    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.mark("divers");
    this.terrain.update(rig.camPos, frustum, exag);
    this.mark("relief");
    if (rig.focus === "earth") {
      if (this.details) this.scatter.update(rig.target, rig.dist, exag);
      else this.scatter.group.visible = false;
      this.mark("relief");
      this.mobiles.group.visible = this.details;
      this.mobiles.update({ time: this.time, simMs: this.clock.time, exag, sun: u.uSun.value, camPos: rig.camPos, camDist: rig.dist });
    } else {
      this.scatter.group.visible = false;
    }
    this.mark("divers");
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

    const bell = this.settings.bell ? 1 : 0;
    this.bellK += (bell - this.bellK) * Math.min(1, dt * 5);
    if (Math.abs(bell - this.bellK) < 0.004) this.bellK = bell;
    this.stars.update((1 - this.bellK) * (1 - near), this.clock.days, this.post.scene.height);

    r.setRenderTarget(this.post.scene);
    r.setClearColor(0x000000, 0);
    r.render(this.scene, cam);
    this.stats.tris = r.info.render.triangles;

    this.stageAlpha += ((stageK > 0 ? stageK : 0) - this.stageAlpha) * Math.min(1, dt * 8);
    const f = this.post.grade.uniforms;
    this.post.final.uniforms.uStage.value = this.stageAlpha * THREE.MathUtils.smoothstep(this.fade, 0, 1);
    f.uBgMix.value = rig.focus === "earth" ? (1 - THREE.MathUtils.smoothstep(near, 0.05, 0.75)) * this.bellK : 0;
    f.uDof.value =
      this.settings.dof && !rig.earthrise && rig.focus !== "system"
        ? THREE.MathUtils.smoothstep(near, 0.55, 0.95)
        : 0;
    const mu = (rig.camPos.x * sun.dir[0] + rig.camPos.y * sun.dir[1] + rig.camPos.z * sun.dir[2]) / rig.camPos.length();
    const low = THREE.MathUtils.smoothstep(0.65 - mu, 0, 0.45);
    f.uExpo.value = rig.focus === "earth" ? 1 + near * low * (mu > -0.05 ? 0.6 : 0.4) * (1 - this.nightAlpha * 0.5) : 1.04;
    f.uExpo.value *= THREE.MathUtils.smoothstep(this.fade, 0, 1);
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
    this.post.render(r, takingPhoto || this.airMoved(cam, rig.camPos, lit > 0));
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
    this.labels.enabled = this.settings.labels && !this.tour.active && !rig.earthrise;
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
      if (rig.dist > 2.2) {
        const c = new THREE.Vector3().sub(rig.camPos).project(cam);
        const ang = Math.asin(Math.min(1, 1.0 / rig.camPos.length()));
        disc = { x: (c.x * 0.5 + 0.5) * W, y: (-c.y * 0.5 + 0.5) * H, r: (Math.tan(ang) / Math.tan((cam.fov * Math.PI) / 360)) * (H / 2) };
      }
      this.labels.draw(cam, rig.camPos, rig.dist, dt, exag, disc, this.moonDisc);
    }

    this.mark("noms");

    // résolution adaptative
    this.stats.fps += (1 / Math.max(dt, 1e-3) - this.stats.fps) * 0.05;
    if (!this.settings.quality && !this.measuredScale && !takingPhoto && !this.sharp && interval < 30 && (active || this.still > 0.9)) this.tune(dt, performance.now() - start, active);
    this.onFrame?.(performance.now() - start);
    Object.assign(this.stats, {
      scale: this.size[2],
      exag,
      lat: rig.lat,
      lon: rig.lon,
      dist: rig.dist,
    });
  }
}
