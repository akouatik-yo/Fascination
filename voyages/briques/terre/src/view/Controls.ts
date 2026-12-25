/** Caméra « globe -> diorama » et gestes (toucher, souris, clavier). */
import * as THREE from "three";
import { D2R, R2D, dirFromLatLon, latLonFromDir } from "../core/geo";

export const HOME_DIST = 5.75;
export const MOON_HOME_DIST = 4.6; // en rayons lunaires
export const SYSTEM_DIST = 148; // vue d'ensemble complète de l'orbite Terre–Lune (en R_Terre)
export const MIN_DIST = 0.05;
export const MAX_DIST = 6;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

export class CameraRig {
  lat = 25;
  lon = 10;
  dist = HOME_DIST;
  bearing = 0;
  tiltUser = 0;
  private vLat = 0;
  private vLon = 0;
  private fly: { t: number; dur: number; from: number[]; to: number[]; arc: number } | null = null;
  autoSpin = true;
  contemplate = false;
  lastInput = 0;
  camPos = new THREE.Vector3();
  target = new THREE.Vector3();
  private pointers = new Map<number, { x: number; y: number; x0: number; y0: number; t: number; button: number }>();
  onEscape: () => void = () => {};
  /** Rayon du sol (relief exagéré) sous un point ; fourni par le moteur. */
  groundRadius: (p: THREE.Vector3) => number = () => 1;
  private lastTap = { t: 0, x: 0, y: 0 };
  private multi = 0; // nombre maximal de doigts posés pendant le geste
  private gestureStart = 0;
  private lastMove = 0;
  onActivity: () => void = () => {};
  onTap: (x: number, y: number) => void = () => {};
  onUserMove: () => void = () => {};
  focus: "earth" | "moon" | "system" = "earth";
  earthrise = false;
  followMode: "none" | "side" | "top" | "cockpit" = "none";
  dawnChaser = false;
  /** Repère courant de la Lune (mis à jour par Engine pour le pick et le mode focus="moon") */
  moonPos = new THREE.Vector3(60, 0, 0);
  moonQuat = new THREE.Quaternion();
  moonRadius = 0.2727044;
  private followPos = new THREE.Vector3();
  private followLook = new THREE.Vector3();
  private followUp = new THREE.Vector3(0, 1, 0);
  private followInit = false;
  private el: HTMLElement;
  private cam: THREE.PerspectiveCamera;

  constructor(el: HTMLElement, cam: THREE.PerspectiveCamera) {
    this.el = el;
    this.cam = cam;
    el.addEventListener("pointerdown", this.down);
    el.addEventListener("pointermove", this.move);
    el.addEventListener("pointerup", this.up);
    el.addEventListener("pointercancel", this.up);
    el.addEventListener("lostpointercapture", this.lost);
    window.addEventListener("blur", this.forget);
    el.addEventListener("wheel", this.wheel, { passive: false });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", this.key);
  }

  dispose() {
    window.removeEventListener("keydown", this.key);
    window.removeEventListener("blur", this.forget);
  }

  /** 0 = vue globale de l'astre regardé, 1 = plongé dans le diorama */
  get near() {
    if (this.focus === "system") return 0;
    return 1 - smooth(Math.log(0.12), Math.log(1.6), Math.log(this.dist));
  }
  get moving() {
    return !!this.fly || Math.abs(this.vLat) + Math.abs(this.vLon) > 0.02 || this.pointers.size > 0;
  }

  private get degPerPx() {
    const h = this.el.clientHeight;
    const arc = 2 * this.dist * Math.tan((this.cam.fov * D2R) / 2);
    return Math.min(0.28, (arc / h) * R2D * (this.dist > 1 ? 1.15 : 1));
  }

  private interrupt() {
    this.fly = null;
    this.lastInput = performance.now();
    this.onActivity();
  }

  releaseFollow(byUser = true) {
    if (this.followMode !== "none" || this.dawnChaser) {
      this.followMode = "none";
      this.dawnChaser = false;
      this.followInit = false;
      if (byUser) this.onUserMove();
    }
  }

  private pan(dx: number, dy: number) {
    const k = this.degPerPx;
    const b = this.heading;
    const east = -dx * Math.cos(b) + dy * Math.sin(b);
    const north = dx * Math.sin(b) + dy * Math.cos(b);
    const dLon = (east * k) / Math.max(0.25, Math.cos(this.lat * D2R));
    const dLat = north * k;
    this.lon = wrap(this.lon + dLon);
    this.lat = clamp(this.lat + dLat, -88, 88);
    return [dLat, dLon];
  }

  /** point de l'astre focalisé (Terre ou Lune) sous un pixel */
  pick(x: number, y: number) {
    const r = this.el.getBoundingClientRect();
    const v = new THREE.Vector3(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1, 0.5).unproject(this.cam).normalize();
    if (this.focus === "moon") {
      const invQ = this.moonQuat.clone().invert();
      const o = this.camPos.clone().sub(this.moonPos).applyQuaternion(invQ).divideScalar(this.moonRadius);
      const vl = v.clone().applyQuaternion(invQ).normalize();
      const b = o.dot(vl);
      const h = b * b - o.lengthSq() + 1;
      if (h < 0) return null;
      const p = o.addScaledVector(vl, -b - Math.sqrt(h));
      return latLonFromDir(p.x, p.y, p.z);
    }
    const o = this.camPos;
    const b = o.dot(v);
    const h = b * b - o.lengthSq() + 1;
    if (h < 0) return null;
    const p = o.clone().addScaledVector(v, -b - Math.sqrt(h));
    return latLonFromDir(p.x, p.y, p.z);
  }

  private get maxDistForFocus() {
    return this.focus === "system" ? 185 : this.focus === "moon" ? 9 : MAX_DIST;
  }
  private get minDistForFocus() {
    return this.focus === "system" ? 18 : this.focus === "moon" ? 0.045 : this.followMode !== "none" ? 0.024 : MIN_DIST;
  }

  zoom(f: number, x?: number, y?: number) {
    this.earthrise = false;
    const before = x !== undefined && y !== undefined && f < 1 && this.focus !== "system" ? this.pick(x, y) : null;
    const old = this.dist;
    this.dist = clamp(this.dist * f, this.minDistForFocus, this.maxDistForFocus);
    if (before && this.dist < 2.5) {
      const k = clamp(1 - this.dist / old, 0, 1);
      this.lon = wrap(this.lon + wrap(before.lon - this.lon) * k);
      this.lat = clamp(this.lat + (before.lat - this.lat) * k, -88, 88);
    }
  }

  flyTo(lat: number, lon: number, dist: number, bearing = 0, dur?: number) {
    const a = new THREE.Vector3(...dirFromLatLon(this.lat, this.lon));
    const ang = a.angleTo(new THREE.Vector3(...dirFromLatLon(lat, lon)));
    this.vLat = this.vLon = 0;
    this.fly = {
      t: 0,
      dur: dur ?? 1.8 + ang * 1.1 + Math.abs(Math.log(dist / this.dist)) * 0.35,
      from: [this.lat, this.lon, Math.log(this.dist), this.bearing, this.tiltUser],
      to: [lat, this.lon + wrap(lon - this.lon), Math.log(dist), this.bearing + wrap(bearing - this.bearing), 0],
      arc: Math.max(0, Math.log(Math.min(3, ang * 2.2 + 0.05) / Math.max(dist, this.dist))),
    };
    this.lastInput = performance.now();
  }

  home() {
    this.earthrise = false;
    if (this.focus === "moon") {
      this.flyTo(clamp(this.lat, -25, 25), this.lon, MOON_HOME_DIST, 0);
    } else if (this.focus === "system") {
      this.flyTo(38, this.lon, SYSTEM_DIST, 0);
    } else {
      this.flyTo(clamp(this.lat, -30, 35), this.lon, HOME_DIST, 0);
    }
  }

  setFocus(next: "earth" | "moon" | "system", lat?: number, lon?: number, dist?: number) {
    this.focus = next;
    this.earthrise = false;
    this.releaseFollow(false);
    this.fly = null;
    this.vLat = this.vLon = 0;
    this.tiltUser = 0;
    this.bearing = 0;
    if (next === "moon") {
      this.lat = lat ?? 8;
      this.lon = lon ?? 12; // Face visible (Mer de la Tranquillité / Tycho / Copernic)
      this.dist = dist ?? MOON_HOME_DIST;
    } else if (next === "system") {
      this.lat = lat ?? 36;
      this.lon = lon ?? 25;
      this.dist = dist ?? SYSTEM_DIST;
    } else {
      this.lat = lat ?? 24;
      this.lon = lon ?? this.lon;
      this.dist = dist ?? HOME_DIST;
    }
    this.lastInput = performance.now();
  }

  /** Un doigt dont le lever s'est perdu (appel, geste système) ne doit pas bloquer les suivants. */
  private lost = (e: PointerEvent) => void this.pointers.delete(e.pointerId);
  private forget = () => {
    this.pointers.clear();
    this.vLat = this.vLon = 0;
  };

  private down = (e: PointerEvent) => {
    if (e.isPrimary) this.pointers.clear();
    this.el.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, button: e.button });
    if (this.pointers.size === 1) {
      this.multi = 1;
      this.gestureStart = this.lastMove = e.timeStamp;
    } else this.multi = Math.max(this.multi, this.pointers.size);
    this.vLat = this.vLon = 0;
    this.interrupt();
  };

  private move = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === "mouse" && (Math.abs(e.movementX) + Math.abs(e.movementY) > 2)) this.onActivity();
      return;
    }
    const before = [...this.pointers.values()].map((q) => ({ x: q.x, y: q.y }));
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    this.lastInput = performance.now();
    if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 10) {
      this.earthrise = false;
      this.releaseFollow();
    }
    if (this.pointers.size === 1) {
      if (p.button === 2 || e.shiftKey) {
        this.bearing += dx * 0.25;
        this.tiltUser = clamp(this.tiltUser - dy * 0.25, -55, 25);
      } else {
        const [a, b] = this.pan(dx, dy);
        // vitesse indépendante de la cadence des événements
        const dt = Math.max(0.012, (e.timeStamp - this.lastMove) / 1000);
        this.lastMove = e.timeStamp;
        const max = this.degPerPx * 2600;
        this.vLat = this.vLat * 0.4 + clamp(a / dt, -max, max) * 0.6;
        this.vLon = this.vLon * 0.4 + clamp(b / dt, -max, max) * 0.6;
      }
    } else if (this.pointers.size === 2) {
      const now = [...this.pointers.values()];
      const d0 = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y);
      const d1 = Math.hypot(now[0].x - now[1].x, now[0].y - now[1].y);
      const a0 = Math.atan2(before[1].y - before[0].y, before[1].x - before[0].x);
      const a1 = Math.atan2(now[1].y - now[0].y, now[1].x - now[0].x);
      let da = (a1 - a0) * R2D;
      da = wrap(da);
      const mx = (now[0].x + now[1].x) / 2;
      const my = (now[0].y + now[1].y) / 2;
      const mdy = my - (before[0].y + before[1].y) / 2;
      if (d0 > 10 && d1 > 10) this.zoom(Math.pow(d0 / d1, 1.15), mx, my);
      if (d0 > 60) this.bearing -= da;
      // deux doigts parallèles vers le haut/bas : inclinaison
      if (Math.abs(d1 - d0) < 3 && Math.abs(da) < 1.2) this.tiltUser = clamp(this.tiltUser - mdy * 0.2, -55, 25);
    }
  };

  private up = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (!p) return;
    const now = performance.now();
    this.lastInput = now;
    const still = Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 14;
    const stamp = e.timeStamp;
    if (this.multi === 1 && still && stamp - p.t < 320) {
      this.vLat = this.vLon = 0;
      if (stamp - this.lastTap.t < 420 && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 44) {
        const g = this.pick(e.clientX, e.clientY);
        this.earthrise = false;
        this.releaseFollow();
        if (g) this.flyTo(g.lat, g.lon, Math.max(MIN_DIST * 1.3, this.dist * (this.dist > 1.5 ? 0.2 : 0.36)), this.bearing, 1.6);
        else this.home();
        this.lastTap.t = -1e9;
      } else {
        this.lastTap = { t: stamp, x: e.clientX, y: e.clientY };
        this.onTap(e.clientX, e.clientY);
      }
      return;
    }
    // doigt immobile avant le lever : pas d'élan
    if (stamp - this.lastMove > 160 || this.multi > 1) this.vLat = this.vLon = 0;
    // toucher bref à trois doigts : retour à la planète
    if (this.pointers.size === 0 && this.multi >= 3 && stamp - this.gestureStart < 600) this.home();
  };

  private wheel = (e: WheelEvent) => {
    e.preventDefault();
    this.interrupt();
    if (this.followMode === "cockpit") this.releaseFollow();
    this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), e.clientX, e.clientY);
  };

  private key = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === "INPUT") return;
    const s = 60;
    if (e.key === "ArrowLeft") this.pan(s, 0);
    else if (e.key === "ArrowRight") this.pan(-s, 0);
    else if (e.key === "ArrowUp") this.pan(0, s);
    else if (e.key === "ArrowDown") this.pan(0, -s);
    else if (e.key === "+" || e.key === "=") this.zoom(0.8);
    else if (e.key === "-") this.zoom(1.25);
    else if (e.key === "Escape") this.onEscape();
    else if (e.key === "Home" || e.key === "h") this.home();
    else return;
    this.lastInput = performance.now();
    this.onActivity();
  };

  /** cap écran effectif : inclinaison de l'axe terrestre (23,4°) dans la vue sous cloche uniquement */
  private get heading() {
    const axial = this.focus === "earth" ? 23.44 * smooth(1.6, 4.2, this.dist) : 0;
    return (this.bearing - axial) * D2R;
  }

  /** Applique une caméra de suivi fluide autour d'un avion ou d'un navire. */
  updateFollow(
    dt: number,
    pose: { kind: "air" | "sea"; lat: number; lon: number; heading: number; dir: [number, number, number]; fwd: [number, number, number]; radius: number },
  ) {
    const up = new THREE.Vector3(...pose.dir);
    const fwd = new THREE.Vector3(...pose.fwd).normalize();
    const right = new THREE.Vector3().crossVectors(up, fwd).normalize(); // +X = bâbord
    const veh = up.clone().multiplyScalar(pose.radius);

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    const desiredUp = new THREE.Vector3();

    if (this.followMode === "cockpit") {
      // Poste de pilotage / passerelle : regard dégagé vers l'horizon et les reliefs
      const lift = pose.kind === "air" ? 0.0065 : 0.0032;
      desiredPos.copy(veh).addScaledVector(up, lift).addScaledVector(fwd, 0.0025);
      desiredLook.copy(veh).addScaledVector(fwd, 0.14).addScaledVector(up, pose.kind === "air" ? -0.018 : -0.002);
      desiredUp.copy(up);
      this.dist = 0.052;
    } else if (this.followMode === "top") {
      const h = clamp(this.dist, 0.04, 0.4);
      desiredPos.copy(veh).addScaledVector(up, h).addScaledVector(fwd, -h * 0.32);
      desiredLook.copy(veh);
      desiredUp.copy(fwd);
    } else {
      // À côté : accompagnement 3/4 proche pour admirer la maquette peinte et le décor qui défile
      const d = clamp(this.dist, 0.024, 0.28);
      desiredPos.copy(veh).addScaledVector(up, d * 0.46).addScaledVector(fwd, -d * 0.78).addScaledVector(right, d * 0.52);
      desiredLook.copy(veh).addScaledVector(fwd, d * 0.12);
      desiredUp.copy(up);
    }

    // La caméra reste au-dessus du relief exagéré, au lieu d'entrer dans la montagne
    if (this.followMode !== "cockpit") {
      const floor = this.groundRadius(desiredPos) + 0.004;
      if (desiredPos.length() < floor) desiredPos.setLength(floor);
    }

    // Si on change de véhicule loin du précédent, on se cale directement sans traverser la Terre
    const jump = this.followInit && this.followPos.distanceTo(desiredPos) > 0.35;
    const k = this.followInit && !jump ? 1 - Math.exp(-dt * 5.2) : 1;
    this.followInit = true;
    this.fly = null; // un vol en attente ne reprend pas après le suivi
    this.followPos.lerp(desiredPos, k);
    this.followLook.lerp(desiredLook, k);
    this.followUp.lerp(desiredUp, k).normalize();

    this.lat = pose.lat;
    this.lon = pose.lon;
    this.bearing = pose.heading;
    this.camPos.copy(this.followPos);
    this.target.copy(this.followLook);
    this.cam.position.set(0, 0, 0);
    this.cam.up.copy(this.followUp);
    this.cam.lookAt(this.target.x - this.camPos.x, this.target.y - this.camPos.y, this.target.z - this.camPos.z);
    this.cam.near = Math.max(0.0005, Math.min((this.camPos.length() - 1.001) * 0.22, this.camPos.distanceTo(veh) * 0.3, Math.max(0.0008, this.camPos.length() - this.groundRadius(this.camPos)) * 0.5));
    this.cam.far = Math.max(this.camPos.length() + 85, 160);
  }

  update(dt: number, groundHeight: number, exag: number, sunLon?: number) {
    // Mode inédit « Chasseur d'Aube » : la caméra glisse sur la ligne de l'aube (Soleil - 90°)
    if (this.dawnChaser && sunLon !== undefined) {
      const targetLon = wrap(sunLon - 86);
      const targetLat = 32 + Math.sin(performance.now() * 0.00008) * 18;
      const k = 1 - Math.exp(-dt * 1.8);
      this.lon = wrap(this.lon + wrap(targetLon - this.lon) * k);
      this.lat = clamp(this.lat + (targetLat - this.lat) * k, -65, 65);
      this.dist += (0.58 - this.dist) * k;
      this.bearing += wrap(55 - this.bearing) * k;
      this.fly = null;
    } else if (this.fly) {
      const f = this.fly;
      f.t = Math.min(1, f.t + dt / f.dur);
      const k = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10);
      // en s'éloignant d'abord, on voyage puis on plonge
      const goingIn = f.to[2] < f.from[2];
      const kp = smooth(0, 1, goingIn ? Math.min(1, k * 1.35) : Math.max(0, k * 1.35 - 0.35));
      this.lat = f.from[0] + (f.to[0] - f.from[0]) * kp;
      this.lon = wrap(f.from[1] + (f.to[1] - f.from[1]) * kp);
      this.dist = clamp(
        Math.exp(f.from[2] + (f.to[2] - f.from[2]) * k + f.arc * Math.sin(Math.PI * k)),
        this.minDistForFocus,
        this.maxDistForFocus,
      );
      this.bearing = f.from[3] + (f.to[3] - f.from[3]) * k;
      this.tiltUser = f.from[4] * (1 - k);
      if (f.t >= 1) this.fly = null;
    } else if (this.pointers.size === 0) {
      this.lon = wrap(this.lon + this.vLon * dt);
      this.lat = clamp(this.lat + this.vLat * dt, -88, 88);
      const d = Math.exp(-dt * 3.2);
      this.vLat *= d;
      this.vLon *= d;
      // la planète tourne lentement quand on la contemple
      if (this.autoSpin && this.dist > 2.2 && performance.now() - this.lastInput > 2500) this.lon = wrap(this.lon - dt * 2.2);
    }

    // en contemplation rapprochée, la caméra fait lentement le tour du paysage
    if (this.contemplate && this.dist <= 2.2 && !this.fly && this.pointers.size === 0) this.bearing += dt * 0.9;

    // Mode spécial « Lever de Terre » (Earthrise, hommage à Apollo 8) :
    // Caméra en orbite basse à 108° E (face au limbe Est lunaire, vers Mare Crisium / Mare Smythii),
    // le limbe sculpté dans le tiers inférieur et la vraie Terre vivante suspendue dans le noir !
    if (this.focus === "moon" && this.earthrise) {
      // Sur la Lune, +Z = face vers la Terre (0°), +X = 90° E.
      // Depuis (x=1.08, y=0.22, z=-0.32)*R : la tangente vers +Z (Terre) effleure le limbe lunaire à ~90° E !
      const camLocal = new THREE.Vector3(1.10, 0.22, -0.34).multiplyScalar(this.moonRadius);
      const camWorld = camLocal.applyQuaternion(this.moonQuat).add(this.moonPos);
      const toEarth = this.moonPos.clone().negate().normalize();
      const upRim = new THREE.Vector3(1.0, 0.18, 0.0).normalize().applyQuaternion(this.moonQuat).normalize();
      const look = camWorld.clone().addScaledVector(toEarth, 24).addScaledVector(upRim, -1.8);
      this.camPos.copy(camWorld);
      this.target.copy(look);
      this.cam.position.set(0, 0, 0);
      this.cam.up.copy(upRim);
      this.cam.lookAt(this.target.x - this.camPos.x, this.target.y - this.camPos.y, this.target.z - this.camPos.z);
      this.cam.near = 0.002;
      this.cam.far = Math.max(120, this.camPos.length() + 20);
      return;
    }

    const tiltAuto = this.focus === "system" ? 0 : 52 * (1 - smooth(Math.log(0.09), Math.log(1.1), Math.log(this.dist)));
    const tilt = clamp(tiltAuto + this.tiltUser * this.near, 0, 68) * D2R;
    const up = new THREE.Vector3(...dirFromLatLon(this.lat, this.lon));
    const east = new THREE.Vector3(Math.cos(this.lon * D2R), 0, -Math.sin(this.lon * D2R));
    const north = new THREE.Vector3().crossVectors(up, east);
    const b = this.heading;
    const fwd = north.multiplyScalar(Math.cos(b)).addScaledVector(east, Math.sin(b));

    if (this.focus === "moon") {
      const lift = (groundHeight * exag) / 1737400;
      const localCam = up
        .clone()
        .multiplyScalar(1 + lift * this.near + Math.cos(tilt) * this.dist)
        .addScaledVector(fwd, -Math.sin(tilt) * this.dist);
      const localTarget = up.clone().multiplyScalar(this.near * (1 + lift));
      const localUp = fwd.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt));
      // Transforme en repère monde Terre (1 = R_Terre)
      this.camPos.copy(localCam).multiplyScalar(this.moonRadius).applyQuaternion(this.moonQuat).add(this.moonPos);
      this.target.copy(localTarget).multiplyScalar(this.moonRadius).applyQuaternion(this.moonQuat).add(this.moonPos);
      const worldUp = localUp.applyQuaternion(this.moonQuat).normalize();
      this.cam.position.set(0, 0, 0);
      this.cam.up.copy(worldUp);
      this.cam.lookAt(this.target.x - this.camPos.x, this.target.y - this.camPos.y, this.target.z - this.camPos.z);
      const altScene = Math.max(0.002, (localCam.length() - 1.03) * this.moonRadius);
      this.cam.near = Math.max(0.0006, Math.min(altScene * 0.4, this.dist * this.moonRadius * 0.04));
      this.cam.far = Math.max(120, this.camPos.length() + 18);
      return;
    }

    const lift = (Math.max(0, groundHeight) * exag) / 6371000;
    this.camPos
      .copy(up)
      .multiplyScalar(1 + lift * this.near + Math.cos(tilt) * this.dist)
      .addScaledVector(fwd, -Math.sin(tilt) * this.dist);
    this.target.copy(up).multiplyScalar(this.near * (1 + lift));
    const screenUp = fwd.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt));
    this.cam.position.set(0, 0, 0);
    this.cam.up.copy(screenUp);
    this.cam.lookAt(this.target.x - this.camPos.x, this.target.y - this.camPos.y, this.target.z - this.camPos.z);
    this.cam.near = this.focus === "system" ? 0.5 : Math.max(0.0015, (this.camPos.length() - 1.06) * 0.5, this.dist * 0.04);
    this.cam.far = Math.max(this.camPos.length() + 85, 190);
  }
}
