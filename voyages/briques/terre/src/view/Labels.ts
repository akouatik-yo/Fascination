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
  flip: false,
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

export class Labels {
  private g: CanvasRenderingContext2D;
  enabled = true;
  /** Zones occupées par l'interface (pixels écran) : aucun nom ne passe dessous. */
  reserved: number[][] = [];
  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d")!;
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
    const c = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = c.clientWidth;
    const H = c.clientHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    const g = this.g;
    c.style.opacity = this.enabled || this.animating() ? "1" : "0";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const boxes: number[][] = this.reserved.map((b) => [...b]);
    if (moon && moon.alpha > 0) boxes.push([moon.x - moon.r, moon.y - moon.r, moon.x + moon.r, moon.y + moon.r + 22]);
    const p = new THREE.Vector3();
    const toCam = new THREE.Vector3();
    const lift = 1 + (2500 * exag) / 6371000;
    const small = disc ? Math.max(0.76, Math.min(1, disc.r / 215)) : 1; // petit globe (téléphone) : noms plus petits
    let n = 0;
    for (const l of all) {
      let want = this.enabled && n < 28 && visibleRank(l.kind, l.rank, dist);
      let x = 0;
      let y = 0;
      if (want || l.alpha > 0) {
        p.copy(l.dir).multiplyScalar(l.kind === "mer" ? 1 : lift);
        const facing = toCam.copy(camPos).sub(p).normalize().dot(l.dir);
        p.sub(camPos).project(cam);
        x = (p.x * 0.5 + 0.5) * W;
        y = (-p.y * 0.5 + 0.5) * H;
        if (facing < (disc ? 0.34 : 0.22) || p.z > 1 || x < 20 || x > W - 20 || y < 20 || y > H - 20) want = false;
      }
      const size = (l.kind === "mer" ? (l.rank === 0 ? 17 : 14) : l.kind === "ville" ? (l.rank < 3 ? 13.5 : 12.5) : 13.5) * small;
      const font =
        l.kind === "mer" ? `italic ${size}px Georgia, 'Noto Serif', serif` : l.kind === "ville" ? `500 ${size}px system-ui, sans-serif` : `${l.kind === "sommet" ? "" : "600 "}${size}px Georgia, 'Noto Serif', serif`;
      const spaced = l.kind === "mer" || l.kind === "mont" || l.kind === "region";
      const text = l.kind === "mont" || l.kind === "region" ? l.name.toUpperCase() : l.name;
      if (want) {
        g.font = font;
        g.letterSpacing = spaced ? "0.14em" : "0px";
        const w = g.measureText(text).width + 12;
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
        l.dx += (nudge - l.dx) * (l.alpha > 0.05 ? Math.min(1, dt * 8) : 1);
        const cut = pin ? (l.flip ? x - w - 4 < lo : false) : Math.abs(nudge) > (l.kind === "mer" ? Math.min(54, (disc?.r ?? 300) * 0.16) : 12) || w > hi - lo;
        const bx = x + l.dx;
        const box = pin ? (l.flip ? [x - w - 4, y - 10, x + 6, y + 10] : [x - 6, y - 10, x + w + 4, y + 10]) : [bx - w / 2, y - 11, bx + w / 2, y + 11];
        if (cut || boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) want = false;
        else {
          boxes.push(box);
          n++;
        }
      }
      l.alpha = Math.max(0, Math.min(1, l.alpha + (want ? dt : -dt) * 4));
      if (l.alpha <= 0 || !x) continue;
      g.globalAlpha = l.alpha;
      g.font = font;
      g.letterSpacing = spaced ? "0.14em" : "0px";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.lineWidth = 3.2;
      g.strokeStyle = "rgba(6,10,18,0.72)";
      g.fillStyle = l.kind === "mer" ? "#bcd8e8" : l.kind === "ville" ? "#fff6e4" : "#f3ddb0";
      let tx = x;
      if (l.kind === "ville" || l.kind === "sommet") {
        g.textAlign = l.flip ? "right" : "left";
        g.beginPath();
        if (l.kind === "sommet") {
          g.moveTo(x, y - 4);
          g.lineTo(x + 4, y + 3);
          g.lineTo(x - 4, y + 3);
          g.closePath();
        } else g.arc(x, y, 2.6, 0, 7);
        g.stroke();
        g.fill();
        tx = x + (l.flip ? -8 : 8);
      } else {
        g.textAlign = "center";
        tx = x + l.dx;
      }
      g.strokeText(text, tx, y);
      g.fillText(text, tx, y);
    }
    if (moon && moon.alpha > 0.02 && this.enabled) {
      g.globalAlpha = moon.alpha * 0.8;
      g.font = "italic 13px Georgia, 'Noto Serif', serif";
      g.letterSpacing = "0.14em";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#e6dcc6";
      g.fillText("la Lune", moon.x, moon.y + moon.r + 13);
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
    const c = this.canvas;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = c.clientWidth;
    const H = c.clientHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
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
      if (!isSel && !place(x, y, w, true)) continue;
      if (isSel) place(x, y, w, true);
      g.fillStyle = isSel ? "#fff6d6" : item.color;
      g.textAlign = "left";
      g.beginPath();
      g.arc(x, y, isSel ? 3.2 : 2.3, 0, Math.PI * 2);
      g.stroke();
      g.fill();
      g.strokeText(text, x + 8, y);
      g.fillText(text, x + 8, y);
    }

    // 2. Toponymes sélénographiques (mers, cratères, chaînes)
    for (const l of moonGeoLabels) {
      const want =
        l.kind === "mer"
          ? camDistMoon > 2.0 ? l.rank <= 0 : camDistMoon > 0.65 ? l.rank <= 1 : l.rank <= 2
          : camDistMoon > 2.5 ? l.rank <= 0 : camDistMoon > 0.9 ? l.rank <= 1 : true;
      if (!want || camDir.dot(l.dir) < 0.40) continue;
      p.copy(l.dir).multiplyScalar(1.004).applyMatrix4(moonGroup.matrixWorld).project(cam);
      const x = (p.x * 0.5 + 0.5) * W;
      const y = (-p.y * 0.5 + 0.5) * H;
      if (p.z > 1 || p.z < -1 || x < 24 || x > W - 24 || y < 24 || y > H - 24) continue;
      const size = l.kind === "mer" ? (l.rank === 0 ? 15 : 13) : 12.5;
      g.font = l.kind === "mer" ? `italic ${size}px Georgia, serif` : `600 ${size}px Georgia, serif`;
      g.letterSpacing = l.kind === "mer" || l.kind === "mont" ? "0.11em" : "0.04em";
      const text = l.kind === "mont" ? l.name.toUpperCase() : l.name;
      const w = g.measureText(text).width + 12;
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
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = c.clientWidth;
    const H = c.clientHeight;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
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
    return all.some((l) => l.alpha > 0.02 && l.alpha < 0.98);
  }
}
