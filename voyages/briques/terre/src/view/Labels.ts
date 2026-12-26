/** Noms (Natural Earth, en français) dessinés sur un calque 2D net, sans chevauchement. */
import * as THREE from "three";
import { dirFromLatLon } from "../core/geo";
import data from "../data/baked/labels.json";
import { LUNAR_LABELS, LUNAR_MISSIONS, MISSION_CAT_COLOR, type MissionCategory } from "../moon/missions";

const moonGeoLabels = LUNAR_LABELS.map(([name, lat, lon, rank, kind]) => ({
  name,
  dir: new THREE.Vector3(...dirFromLatLon(lat, lon)),
  rank,
  kind,
}));
const moonMissionLabels = LUNAR_MISSIONS.map((m) => ({
  mission: m,
  dir: new THREE.Vector3(...dirFromLatLon(m.lat, m.lon)),
  color: "#" + MISSION_CAT_COLOR[m.category].toString(16).padStart(6, "0"),
}));

type Kind = "mer" | "mont" | "region" | "iles" | "ville" | "sommet";
const all = (data as [string, number, number, number, Kind][]).map(([name, lat, lon, rank, kind]) => ({
  name,
  dir: new THREE.Vector3(...dirFromLatLon(lat, lon)),
  rank,
  kind,
  alpha: 0,
  dx: 0,
  aim: 0,
  flip: false,
  want: false,
  px: 0,
  py: 0,
  size: 13,
}));
const order: Record<Kind, number> = { mer: 0, sommet: 1.5, mont: 1, iles: 1.2, region: 2, ville: 3 };
all.sort((a, b) => a.rank + order[a.kind] * 0.8 - (b.rank + order[b.kind] * 0.8));

function visibleRank(kind: Kind, rank: number, d: number) {
  switch (kind) {
    case "mer":
      return d > 2 ? rank <= 0 : d > 0.7 ? rank <= 1 : d > 0.15 ? rank <= 3 : false;
    case "mont":
      return d > 2 ? rank <= 1 : d > 0.7 ? rank <= 2 : d > 0.2 ? rank <= 4 : rank <= 6;
    case "iles":
      return d > 2 ? rank <= 1 : d > 0.5 ? rank <= 3 : true;
    case "region":
      return d > 2 ? false : d > 0.7 ? rank <= 2 : d > 0.15 ? rank <= 4 : false;
    case "sommet":
      return d < 0.6;
    default:
      return d > 2 ? false : d > 1 ? rank <= 1 : d > 0.45 ? rank <= 2 : d > 0.2 ? rank <= 5 : true;
  }
}

type Label = (typeof all)[number];
const STRIP_W = 1200;
type Sprite = { sheet: HTMLCanvasElement; x: number; w: number; cw: number };

export class Labels {
  private g: CanvasRenderingContext2D;
  enabled = true;
  /** Zones occupées par l'interface (pixels écran) : aucun nom ne passe dessous. */
  reserved: number[][] = [];
  private canvas: HTMLCanvasElement;
  private box = [0, 0];
  private dpr = 0;
  private wait = 0;
  private lit: Label[] = [];
  private fading = false;
  private last = NaN;
  private seen = new THREE.Vector4();
  /** Noms déjà dessinés, rangés sur des bandes : un nom neuf ne touche que la dernière. */
  private sprites = new Map<string, Sprite>();
  private strip: CanvasRenderingContext2D | null = null;
  private pen = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d")!;
    new ResizeObserver(() => (this.box = [canvas.clientWidth, canvas.clientHeight])).observe(canvas);
    this.box = [canvas.clientWidth, canvas.clientHeight];
  }

  private fit() {
    const c = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [W, H] = this.box;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr) || dpr !== this.dpr) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      this.dpr = dpr;
      this.strip = null;
      this.sprites.clear();
      this.last = NaN;
      this.wait = 0;
    }
    return this.box;
  }

  /** Bande où il reste `cw` points de large. */
  private room(cw: number) {
    if (!this.strip || this.pen + cw > STRIP_W) {
      const c = document.createElement("canvas");
      c.width = STRIP_W * this.dpr;
      c.height = 30 * this.dpr;
      this.strip = c.getContext("2d")!;
      this.strip.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.pen = 0;
    }
    return this.strip;
  }

  /** Nom dessiné une fois pour toutes (contour et remplissage), puis simplement reposé à chaque image. */
  private sprite(l: Label) {
    const key = l.name + l.size;
    let s = this.sprites.get(key);
    if (s) return s;
    if (this.sprites.size > 400) this.sprites.clear();
    const { kind, size } = l;
    const spaced = kind === "mer" || kind === "mont" || kind === "region";
    const text = kind === "mont" || kind === "region" ? l.name.toUpperCase() : l.name;
    let g = this.room(0);
    const style = () => {
      g.font =
        kind === "mer" ? `italic ${size}px Georgia, 'Noto Serif', serif` : kind === "ville" ? `500 ${size}px system-ui, sans-serif` : `${kind === "sommet" ? "" : "600 "}${size}px Georgia, 'Noto Serif', serif`;
      g.letterSpacing = spaced ? "0.14em" : "0px";
    };
    style();
    const w = g.measureText(text).width;
    const cw = Math.ceil(w + 14);
    if (this.pen + cw > STRIP_W) {
      g = this.room(cw);
      style();
    }
    const x = this.pen;
    this.pen += cw;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 3.2;
    g.strokeStyle = "rgba(6,10,18,0.72)";
    g.fillStyle = kind === "mer" ? "#bcd8e8" : kind === "ville" ? "#fff6e4" : "#f3ddb0";
    g.strokeText(text, x + 6, 15);
    g.fillText(text, x + 6, 15);
    s = { sheet: g.canvas, x, w, cw };
    this.sprites.set(key, s);
    return s;
  }

  /** Point (ville) ou triangle (sommet) devant le nom. */
  private pin(kind: Kind) {
    let s = this.sprites.get("·" + kind);
    if (s) return s;
    const g = this.room(16);
    const x = this.pen;
    this.pen += 16;
    g.lineJoin = "round";
    g.lineWidth = 3.2;
    g.strokeStyle = "rgba(6,10,18,0.72)";
    g.fillStyle = kind === "ville" ? "#fff6e4" : "#f3ddb0";
    g.beginPath();
    if (kind === "sommet") {
      g.moveTo(x + 8, 4);
      g.lineTo(x + 12, 11);
      g.lineTo(x + 4, 11);
      g.closePath();
    } else g.arc(x + 8, 8, 2.6, 0, 7);
    g.stroke();
    g.fill();
    s = { sheet: g.canvas, x, w: 16, cw: 16 };
    this.sprites.set("·" + kind, s);
    return s;
  }

  private p = new THREE.Vector3();
  private toCam = new THREE.Vector3();
  /** Place le nom à l'écran (px, py) ; faux s'il est caché ou hors du cadre. */
  private project(l: Label, cam: THREE.PerspectiveCamera, camPos: THREE.Vector3, lift: number, min: number) {
    const p = this.p.copy(l.dir).multiplyScalar(l.kind === "mer" ? 1 : lift);
    const facing = this.toCam.copy(camPos).sub(p).normalize().dot(l.dir);
    p.sub(camPos).project(cam);
    l.px = (p.x * 0.5 + 0.5) * this.box[0];
    l.py = (-p.y * 0.5 + 0.5) * this.box[1];
    return !(facing < min || p.z > 1 || l.px < 20 || l.px > this.box[0] - 20 || l.py < 20 || l.py > this.box[1] - 20);
  }

  /** Choix des noms et de leur place : quelques fois par seconde suffisent. */
  private choose(cam: THREE.PerspectiveCamera, camPos: THREE.Vector3, dist: number, lift: number, disc: { x: number; y: number; r: number } | null, moon: { x: number; y: number; r: number; alpha: number } | null) {
    const W = this.box[0];
    const boxes: number[][] = this.reserved.map((b) => [...b]);
    if (moon && moon.alpha > 0) boxes.push([moon.x - moon.r, moon.y - moon.r, moon.x + moon.r, moon.y + moon.r + 22]);
    const small = disc ? Math.max(0.76, Math.min(1, disc.r / 215)) : 1; // petit globe (téléphone) : noms plus petits
    let n = 0;
    let fresh = 0;
    for (const l of all) {
      l.want = this.enabled && n < 28 && visibleRank(l.kind, l.rank, dist) && this.project(l, cam, camPos, lift, disc ? 0.34 : 0.22);
      if (!l.want) continue;
      const { px: x, py: y } = l;
      l.size = Math.round((l.kind === "mer" ? (l.rank === 0 ? 17 : 14) : l.kind === "ville" ? (l.rank < 3 ? 13.5 : 12.5) : 13.5) * small * 4) / 4;
      // Quelques noms neufs à la fois : leur dessin ne se voit pas dans la cadence
      if (!this.sprites.has(l.name + l.size) && ++fresh > 2) {
        l.want = false;
        this.wait = 0.03;
        continue;
      }
      const w = this.sprite(l).w + 12;
      const pin = l.kind === "ville" || l.kind === "sommet";
      // Le nom entier tient dans l'écran, et sur le globe quand il est sous la cloche : on le décale un peu, sinon on y renonce
      let lo = 6;
      let hi = W - 6;
      if (disc) {
        const hy = Math.abs(y - disc.y) + 10;
        const hx = Math.sqrt(Math.max(0, disc.r * disc.r - hy * hy));
        lo = Math.max(lo, disc.x - hx);
        hi = Math.min(hi, disc.x + hx);
      }
      l.flip = pin && x + w + 4 > hi;
      let nudge = 0;
      if (!pin) nudge = x - w / 2 < lo ? lo - (x - w / 2) : x + w / 2 > hi ? hi - (x + w / 2) : 0;
      l.aim = nudge;
      if (l.alpha <= 0.05) l.dx = nudge;
      const cut = pin ? (l.flip ? x - w - 4 < lo : false) : Math.abs(nudge) > (l.kind === "mer" ? Math.min(54, (disc?.r ?? 300) * 0.16) : 12) || w > hi - lo;
      const bx = x + l.dx;
      const box = pin ? (l.flip ? [x - w - 4, y - 10, x + 6, y + 10] : [x - 6, y - 10, x + w + 4, y + 10]) : [bx - w / 2, y - 11, bx + w / 2, y + 11];
      if (cut || boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) l.want = false;
      else {
        boxes.push(box);
        n++;
      }
    }
    this.lit = all.filter((l) => l.want || l.alpha > 0);
  }

  /** disc : contour du globe à l'écran quand il tient sous la cloche ; moon : miniature de la Lune à nommer. */
  draw(
    cam: THREE.PerspectiveCamera,
    camPos: THREE.Vector3,
    dist: number,
    dt: number,
    exag: number,
    disc: { x: number; y: number; r: number } | null = null,
    moon: { x: number; y: number; r: number; alpha: number } | null = null,
  ) {
    const [W, H] = this.fit();
    const g = this.g;
    const lift = 1 + (2500 * exag) / 6371000;
    if ((this.wait -= dt) <= 0) {
      this.wait = 0.12;
      this.choose(cam, camPos, dist, lift, disc, moon);
    }
    const o = this.canvas.style;
    const op = this.enabled || this.fading ? "1" : "0";
    if (o.opacity !== op) o.opacity = op;

    // La vue bouge : positions au plus juste ; immobile : calées sur les points de l'écran, donc nettes
    const s = this.seen;
    const still = Math.abs(s.x - camPos.x) + Math.abs(s.y - camPos.y) + Math.abs(s.z - camPos.z) < 1e-6 * dist;
    s.set(camPos.x, camPos.y, camPos.z, 0);
    const d = this.dpr;
    const snap = (v: number) => (still ? Math.round(v * d) / d : v);
    let sig = W + H * 3 + this.lit.length + (still ? 0.5 : 0);
    this.fading = false;
    for (const l of this.lit) {
      if (!this.project(l, cam, camPos, lift, disc ? 0.34 : 0.22)) l.want = false;
      l.alpha = Math.max(0, Math.min(1, l.alpha + (l.want && this.enabled ? dt : -dt) * 4));
      l.dx += (l.aim - l.dx) * Math.min(1, dt * 8);
      if (l.alpha > 0.02 && l.alpha < 0.98) this.fading = true;
      sig = sig * 1.0000019 + l.px * 1.7 + l.py * 2.3 + l.alpha * 31 + l.dx;
    }
    const m = moon && moon.alpha > 0.02 && this.enabled ? moon : null;
    if (m) sig += m.x * 1.3 + m.y * 2.9 + m.r + m.alpha * 17;
    if (sig === this.last) return; // rien n'a bougé
    this.last = sig;

    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const l of this.lit) {
      if (l.alpha <= 0) continue;
      g.globalAlpha = l.alpha;
      const q = this.sprite(l);
      const w = q.w;
      const pin = l.kind === "ville" || l.kind === "sommet";
      if (pin) {
        const s = this.pin(l.kind);
        g.drawImage(s.sheet, s.x * d, 0, 16 * d, 16 * d, snap(l.px - 8), snap(l.py - 8), 16, 16);
      }
      const x = pin ? (l.flip ? l.px - 8 - w : l.px + 8) : l.px + l.dx - w / 2;
      g.drawImage(q.sheet, q.x * d, 0, q.cw * d, 30 * d, snap(x - 6), snap(l.py - 15), q.cw, 30);
    }
    if (m) {
      g.globalAlpha = m.alpha * 0.8;
      g.font = "italic 13px Georgia, 'Noto Serif', serif";
      g.letterSpacing = "0.14em";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#e6dcc6";
      g.fillText("la Lune", m.x, m.y + m.r + 13);
    }
    g.globalAlpha = 1;
  }

  /** Calque 2D net pour la Lune : mers, cratères, montagnes et 75 ans de missions. */
  drawMoon(
    cam: THREE.PerspectiveCamera,
    moonGroup: THREE.Group,
    camLocal: THREE.Vector3,
    camDistMoon: number,
    visibleCats: Record<MissionCategory, boolean>,
    maxYear: number,
    selectedMissionId: string | null,
  ) {
    const [W, H] = this.fit();
    const dpr = this.dpr;
    this.last = NaN;
    this.wait = 0;
    const g = this.g;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!this.enabled) return;

    const boxes: number[][] = [];
    const p = new THREE.Vector3();
    const camDir = camLocal.clone().normalize();
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = 3.2;
    g.strokeStyle = "rgba(6,8,14,0.82)";

    // Contour de la Lune à l'écran : vue en entier, aucun nom ne déborde de son bord
    p.setFromMatrixPosition(moonGroup.matrixWorld);
    const far = p.length();
    p.project(cam);
    const mx = (p.x * 0.5 + 0.5) * W;
    const my = (-p.y * 0.5 + 0.5) * H;
    const ang = Math.asin(Math.min(1, 1 / camLocal.length()));
    const mr = far > 0 ? (Math.tan(ang) / Math.tan((cam.fov * Math.PI) / 360)) * (H / 2) : 0;
    const whole = mr < Math.max(W, H) * 0.62;
    /** Demi-largeur de la Lune à cette hauteur. */
    const chord = (y: number) => (whole ? Math.sqrt(Math.max(0, mr * mr - (Math.abs(y - my) + 9) ** 2)) : 1e5);

    const place = (x: number, y: number, w: number, leftAlign: boolean) => {
      const box = leftAlign ? [x - 6, y - 10, x + w + 6, y + 10] : [x - w / 2, y - 10, x + w / 2, y + 10];
      if (boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return false;
      boxes.push(box);
      return true;
    };

    // 1. Missions historiques prioritaires (surtout celle sélectionnée, puis Apollo & missions visibles)
    const sortedMissions = [...moonMissionLabels].sort((a, b) => {
      if (a.mission.id === selectedMissionId) return -1;
      if (b.mission.id === selectedMissionId) return 1;
      const pa = a.mission.category === "apollo" ? 0 : 1;
      const pb = b.mission.category === "apollo" ? 0 : 1;
      return pa - pb || a.mission.year - b.mission.year;
    });
    for (const item of sortedMissions) {
      const m = item.mission;
      if (!visibleCats[m.category] || m.year > maxYear) continue;
      if (camDir.dot(item.dir) < 0.30) continue;
      p.copy(item.dir).multiplyScalar(1.006).applyMatrix4(moonGroup.matrixWorld).project(cam);
      const x = (p.x * 0.5 + 0.5) * W;
      const y = (-p.y * 0.5 + 0.5) * H;
      if (p.z > 1 || p.z < -1 || x < 24 || x > W - 24 || y < 24 || y > H - 24) continue;
      const isSel = m.id === selectedMissionId;
      const text = isSel || camDistMoon < 1.1 ? `${m.name} (${m.year})` : m.name;
      g.font = `${isSel ? "600 13.5px" : "500 12px"} system-ui, sans-serif`;
      g.letterSpacing = "0px";
      const w = g.measureText(text).width + 14;
      const over = x + w - 4 > mx + chord(y);
      const flip = over && x - w + 4 > mx - chord(y); // au bord droit, le nom passe à gauche de son point
      if (over && !flip && !isSel) continue;
      if (!place(flip ? x - w : x, y, w, true) && !isSel) continue;
      g.fillStyle = isSel ? "#fff6d6" : item.color;
      g.textAlign = flip ? "right" : "left";
      g.beginPath();
      g.arc(x, y, isSel ? 3.2 : 2.3, 0, Math.PI * 2);
      g.stroke();
      g.fill();
      g.strokeText(text, x + (flip ? -8 : 8), y);
      g.fillText(text, x + (flip ? -8 : 8), y);
    }

    // 2. Toponymes sélénographiques (mers, cratères, chaînes)
    for (const l of moonGeoLabels) {
      const want =
        l.kind === "mer"
          ? camDistMoon > 2.0 ? l.rank <= 0 : camDistMoon > 0.65 ? l.rank <= 1 : l.rank <= 2
          : camDistMoon > 2.5 ? l.rank <= 0 : camDistMoon > 0.9 ? l.rank <= 1 : true;
      if (!want || camDir.dot(l.dir) < 0.40) continue;
      p.copy(l.dir).multiplyScalar(1.004).applyMatrix4(moonGroup.matrixWorld).project(cam);
      let x = (p.x * 0.5 + 0.5) * W;
      const y = (-p.y * 0.5 + 0.5) * H;
      if (p.z > 1 || p.z < -1 || x < 24 || x > W - 24 || y < 24 || y > H - 24) continue;
      const size = l.kind === "mer" ? (l.rank === 0 ? 15 : 13) : 12.5;
      g.font = l.kind === "mer" ? `italic ${size}px Georgia, serif` : `600 ${size}px Georgia, serif`;
      g.letterSpacing = l.kind === "mer" || l.kind === "mont" ? "0.11em" : "0.04em";
      const text = l.kind === "mont" ? l.name.toUpperCase() : l.name;
      const w = g.measureText(text).width + 12;
      const over = Math.max(0, x + w / 2 - mx - chord(y)) - Math.max(0, mx - chord(y) - x + w / 2);
      if (Math.abs(over) > 34 || w > chord(y) * 2) continue;
      x -= over;
      if (!place(x, y, w, false)) continue;
      g.fillStyle = l.kind === "mer" ? "#c2ced8" : "#e9dec4";
      g.textAlign = "center";
      g.strokeText(text, x, y);
      g.fillText(text, x, y);
    }
  }

  /** Repères discrets en vue Système Terre–Lune (échelle réelle 1:1). */
  drawSystem(cam: THREE.PerspectiveCamera, camPos: THREE.Vector3, moonPos: THREE.Vector3, distKm: number, phaseNameFr: string) {
    const c = this.canvas;
    const [W, H] = this.fit();
    const dpr = this.dpr;
    this.last = NaN;
    this.wait = 0;
    const g = this.g;
    c.style.opacity = this.enabled ? "1" : "0";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!this.enabled) return;

    const mark = (worldPt: THREE.Vector3, title: string, sub: string, col: string) => {
      const p = worldPt.clone().sub(camPos).project(cam);
      if (p.z > 1 || p.z < -1) return;
      const x = (p.x * 0.5 + 0.5) * W;
      const y = (-p.y * 0.5 + 0.5) * H;
      g.strokeStyle = col;
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(x, y, 10, 0, Math.PI * 2);
      g.stroke();
      const flip = x > W - 190;
      const dx = flip ? -16 : 16;
      g.textAlign = flip ? "right" : "left";
      g.textBaseline = "middle";
      g.lineWidth = 3;
      g.strokeStyle = "rgba(5,7,14,0.85)";
      g.font = "600 13px Georgia, serif";
      g.letterSpacing = "0.14em";
      g.fillStyle = col;
      g.strokeText(title, x + dx, y - 6);
      g.fillText(title, x + dx, y - 6);
      g.font = "11px system-ui, sans-serif";
      g.letterSpacing = "0px";
      g.fillStyle = "rgba(240,234,220,0.72)";
      g.strokeText(sub, x + dx, y + 10);
      g.fillText(sub, x + dx, y + 10);
    };
    // Assure la visibilité du canvas 2D en mode Système
    c.style.opacity = this.enabled ? "1" : "0";
    // Point lumineux subtil sur la Lune (à l'échelle 1:1 à 148 R_Terre, 0,27 R_Terre fait ~3 px)
    const mp = moonPos.clone().sub(camPos).project(cam);
    if (mp.z >= -1 && mp.z <= 1) {
      const mx = (mp.x * 0.5 + 0.5) * W;
      const my = (-mp.y * 0.5 + 0.5) * H;
      g.fillStyle = "#f4e5c0";
      g.beginPath();
      g.arc(mx, my, 4.2, 0, Math.PI * 2);
      g.fill();
    }
    mark(new THREE.Vector3(0, 0, 0), "TERRE", "Rayon 6 371 km", "#a8d8ff");
    mark(moonPos, "LUNE", `${Math.round(distKm).toLocaleString("fr-FR")} km · ${phaseNameFr}`, "#f4dfb0");
  }

  animating() {
    return this.fading;
  }
}
