/**
 * Modèles 3D miniatures des 75 ans de missions lunaires (1959–2026) et balises de laiton.
 * Style maître diorama : feuille d'or froissée du LEM Apollo, Lunar Rover, Lunokhod à 8 roues,
 * Yutu/Pragyan aux panneaux bleutés, SLIM incliné sur le nez, stèles d'impacteurs.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { dirFromLatLon } from "../core/geo";
import { MOON_R_M, MOON_R_SCENE } from "../core/ephemeris";
import {
  LUNAR_MISSIONS,
  MISSION_CAT_COLOR,
  type LunarMission,
  type MissionCategory,
  type MissionModelKind,
} from "./missions";
import type { MoonData } from "./moonData";

function paint(raw: THREE.BufferGeometry, hex: number, emitHex = 0x000000, emitAmp = 0): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw;
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const e = new THREE.Color(emitHex);
  const col = new Float32Array(n * 3);
  const em = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    em[i * 3] = e.r * emitAmp;
    em[i * 3 + 1] = e.g * emitAmp;
    em[i * 3 + 2] = e.b * emitAmp;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aEmit", new THREE.BufferAttribute(em, 3));
  g.deleteAttribute("uv");
  return g;
}

const box = (w: number, h: number, l: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, l).translate(x, y, z);
const cyl = (a: number, b: number, h: number, seg: number, x = 0, y = 0, z = 0) =>
  new THREE.CylinderGeometry(a, b, h, seg).translate(x, y, z);

function buildLem(withRover: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Étage de descente octogonal en feuille d'or Apollo
  parts.push(paint(cyl(0.55, 0.58, 0.36, 8, 0, 0.38, 0), 0xe6b235, 0xffcc55, 0.35));
  // 4 jambes d'alunissage + coupelles dorées
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const leg = cyl(0.03, 0.03, 0.65, 6)
      .rotateZ(0.55)
      .translate(0.58, 0.25, 0)
      .rotateY(a);
    const pad = cyl(0.14, 0.16, 0.04, 8)
      .translate(0.84, 0.02, 0)
      .rotateY(a);
    parts.push(paint(leg, 0xd8a836), paint(pad, 0xf0c858, 0xffd268, 0.25));
  }
  // Étage de remontée gris-titane + hublots sombres + antenne parabolique
  parts.push(
    paint(box(0.54, 0.42, 0.50, 0, 0.76, 0), 0xc8ccd2, 0xffe4a8, 0.18),
    paint(box(0.30, 0.12, 0.52, 0, 0.80, 0), 0x1d232b, 0x88ccff, 0.3),
    paint(cyl(0.16, 0.03, 0.08, 10, 0.16, 1.08, 0.12), 0xe8e4da),
  );
  // Mât et petit drapeau miniature à côté du LEM
  parts.push(
    paint(cyl(0.018, 0.018, 0.56, 6, 1.25, 0.28, 0.35), 0xd8dce2),
    paint(box(0.28, 0.16, 0.02, 1.39, 0.48, 0.35), 0xf0eee8, 0xffe8bb, 0.28),
    paint(box(0.12, 0.08, 0.026, 1.31, 0.52, 0.35), 0x264b8c),
  );
  // Lunar Roving Vehicle (LRV) pour Apollo 15, 16, 17
  if (withRover) {
    parts.push(
      paint(box(0.32, 0.08, 0.54, -1.25, 0.16, 0.25), 0xd8d6ce, 0xffd47a, 0.2),
      paint(box(0.24, 0.14, 0.14, -1.25, 0.26, 0.18), 0x8f949c), // sièges
      paint(cyl(0.13, 0.02, 0.06, 10, -1.25, 0.42, 0.44), 0xf0c858, 0xffd266, 0.3), // parabole dorée
    );
    for (const sx of [-0.19, 0.19])
      for (const sz of [-0.18, 0.18]) {
        parts.push(paint(cyl(0.09, 0.09, 0.05, 8).rotateZ(Math.PI / 2).translate(-1.25 + sx, 0.09, 0.25 + sz), 0x5c6066));
      }
  }
  return mergeGeometries(parts, false)!;
}

function buildLunokhod(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Baignoire octogonale argentée + couvercle solaire incliné ouvert
  parts.push(paint(cyl(0.46, 0.38, 0.30, 8, 0, 0.32, 0), 0xd8dde4, 0xcce8ff, 0.25));
  const lid = cyl(0.44, 0.44, 0.05, 8).rotateX(-0.78).translate(0, 0.68, -0.30);
  parts.push(paint(lid, 0x1e4078, 0x4ca8ff, 0.55));
  // 8 roues caractéristiques
  for (const sx of [-0.46, 0.46])
    for (const sz of [-0.36, -0.12, 0.12, 0.36]) {
      parts.push(paint(cyl(0.11, 0.11, 0.07, 8).rotateZ(Math.PI / 2).translate(sx, 0.11, sz), 0x70757c));
    }
  parts.push(paint(cyl(0.03, 0.03, 0.38, 6, 0, 0.62, 0.25), 0xe6e8ec));
  return mergeGeometries(parts, false)!;
}

function buildYutu(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Corps doré + 2 panneaux solaires bleu-nuit + mât caméra + 6 roues
  parts.push(
    paint(box(0.44, 0.24, 0.50, 0, 0.28, 0), 0xe6b43c, 0xffcc58, 0.35),
    paint(box(0.55, 0.03, 0.36, 0.50, 0.36, 0), 0x1c4582, 0x4cb0ff, 0.6),
    paint(box(0.55, 0.03, 0.36, -0.50, 0.36, 0), 0x1c4582, 0x4cb0ff, 0.6),
    paint(cyl(0.03, 0.03, 0.38, 6, 0, 0.58, 0.12), 0xd8dce2),
    paint(box(0.22, 0.10, 0.10, 0, 0.78, 0.12), 0xebe8df, 0x88eeff, 0.45),
  );
  for (const sx of [-0.28, 0.28])
    for (const sz of [-0.20, 0, 0.20]) {
      parts.push(paint(cyl(0.08, 0.08, 0.06, 8).rotateZ(Math.PI / 2).translate(sx, 0.08, sz), 0x62666e));
    }
  return mergeGeometries(parts, false)!;
}

function buildLander(tiltedSlim = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(
    paint(cyl(0.42, 0.48, 0.44, 8, 0, 0.44, 0), 0xe0b242, 0xffcb5c, 0.32),
    paint(box(0.32, 0.18, 0.32, 0, 0.74, 0), 0xeae6dc),
    paint(cyl(0.18, 0.03, 0.08, 10, 0, 0.92, 0), 0xf4f2eb, 0xffe4aa, 0.25),
  );
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    parts.push(paint(cyl(0.028, 0.028, 0.52, 6).rotateZ(0.55).translate(0.46, 0.22, 0).rotateY(a), 0xb8bcc4));
  }
  const merged = mergeGeometries(parts, false)!;
  if (tiltedSlim) {
    // Clin d'œil historique : SLIM (JAXA 2024) s'est posé de précision… incliné sur le nez !
    merged.rotateX(1.32);
    merged.translate(0, 0.36, 0);
  }
  return merged;
}

function buildImpact(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Anneau de régolithe remué + fine stèle de laiton
  parts.push(
    paint(new THREE.TorusGeometry(0.58, 0.09, 8, 24).rotateX(Math.PI / 2).translate(0, 0.05, 0), 0x8f8c86),
    paint(cyl(0.04, 0.06, 0.72, 8, 0, 0.36, 0), 0xd8b060, 0xffcc66, 0.5),
    paint(new THREE.OctahedronGeometry(0.16, 0).translate(0, 0.80, 0), 0xf2d488, 0xffd980, 1.2),
  );
  return mergeGeometries(parts, false)!;
}

function buildBeacon(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(
    paint(new THREE.TorusGeometry(0.68, 0.06, 8, 28).rotateX(Math.PI / 2).translate(0, 0.06, 0), 0x88f2a8, 0x70f09a, 1.2),
    paint(cyl(0.04, 0.07, 0.95, 8, 0, 0.48, 0), 0xe6c878, 0xffe296, 0.6),
    paint(new THREE.OctahedronGeometry(0.20, 0).translate(0, 1.05, 0), 0x9ef8b8, 0x80ffaa, 2.2),
  );
  return mergeGeometries(parts, false)!;
}

function createLunarModelMat(sunLocal: THREE.IUniform) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { uSunLocal: sunLocal },
    vertexShader: /* glsl */ `
      in vec3 color;
      in vec3 aEmit;
      out vec3 vN;
      out vec3 vUp;
      out vec3 vCol;
      out vec3 vEmit;
      void main(){
        vN = normalize(normal);
        // L'objet est placé dans le repère de la Lune : on transforme position & normale en local Lune
        vec4 pLocal = vec4(position, 1.0);
        // On passe le repère tangent via modelMatrix (en espace caméra) -> approximation propre :
        vCol = color;
        vEmit = aEmit;
        vUp = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * pLocal;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSunLocal;
      in vec3 vN;
      in vec3 vUp;
      in vec3 vCol;
      in vec3 vEmit;
      out vec4 o;
      void main(){
        vec3 n = normalize(vN);
        float dif = max(dot(n, normalize(uSunLocal)), 0.0);
        float amb = 0.24 + 0.14 * max(dot(n, normalize(vUp)), 0.0);
        vec3 c = vCol * (dif * 2.1 + amb) + vEmit * 0.95;
        o = vec4(c, 1.0);
      }
    `,
  });
}

export class LunarMissionLayer {
  group = new THREE.Group();
  visibleCats: Record<MissionCategory, boolean> = {
    apollo: true,
    rover: true,
    sample: true,
    lander: true,
    pioneer: true,
    future: true,
  };
  maxYear = 2026;
  showMarkers = true;

  private items: {
    mission: LunarMission;
    dir: [number, number, number];
    heightM: number;
    modelObj: THREE.Mesh;
    markerRing: THREE.Mesh;
    markerDot: THREE.Mesh;
  }[] = [];
  private selectRing: THREE.Mesh;
  private tmpV = new THREE.Vector3();

  constructor(moonData: MoonData, sunWorldUniform: THREE.IUniform) {
    const geoms: Record<MissionModelKind, THREE.BufferGeometry> = {
      lem: buildLem(false),
      lem_rover: buildLem(true),
      lunokhod: buildLunokhod(),
      yutu: buildYutu(),
      lander: buildLander(false),
      slim: buildLander(true),
      impact: buildImpact(),
      beacon: buildBeacon(),
    };
    const modelMat = createLunarModelMat(sunWorldUniform);
    const ringGeo = new THREE.RingGeometry(0.62, 0.95, 24).rotateX(-Math.PI / 2);
    const dotGeo = new THREE.CircleGeometry(0.32, 16).rotateX(-Math.PI / 2);

    for (const m of LUNAR_MISSIONS) {
      const dir = dirFromLatLon(m.lat, m.lon);
      const heightM = moonData.sampleHeight(m.lat, m.lon);
      const col = MISSION_CAT_COLOR[m.category];

      const modelObj = new THREE.Mesh(geoms[m.model], modelMat);
      modelObj.frustumCulled = false;
      modelObj.renderOrder = 5;

      const markerRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }),
      );
      markerRing.renderOrder = 6;
      const markerDot = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({ color: 0xfff6dd, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }),
      );
      markerDot.renderOrder = 6;

      this.group.add(modelObj, markerRing, markerDot);
      this.items.push({ mission: m, dir, heightM, modelObj, markerRing, markerDot });
    }

    this.selectRing = new THREE.Mesh(
      new THREE.RingGeometry(1.25, 1.38, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffe494, side: THREE.DoubleSide, transparent: true, opacity: 0.58, depthWrite: false }),
    );
    this.selectRing.visible = false;
    this.selectRing.renderOrder = 7;
    this.group.add(this.selectRing);
  }

  private orientOnMoon(obj: THREE.Object3D, dir: [number, number, number], r: number, scale: number) {
    const up = new THREE.Vector3(dir[0], dir[1], dir[2]);
    let east = new THREE.Vector3(dir[2], 0, -dir[0]);
    if (east.lengthSq() < 1e-6) east.set(1, 0, 0);
    else east.normalize();
    const north = new THREE.Vector3().crossVectors(up, east);
    const m = new THREE.Matrix4().makeBasis(east, up, north);
    m.scale(new THREE.Vector3(scale, scale, scale));
    m.setPosition(up.multiplyScalar(r));
    obj.matrixAutoUpdate = false;
    obj.matrix.copy(m);
    obj.matrixWorldNeedsUpdate = true;
  }

  /** Met à jour échelles, altitudes LOLA exagérées et visibilité selon la distance caméra->Lune. */
  update(camDistMoon: number, moonExag: number, selectedId: string | null) {
    const showModels = camDistMoon < 0.42;
    // Maquettes miniatures bien lisibles de près (LEM doré, drapeau, Lunar Rover, Lunokhod, Yutu)
    const modelScale = Math.max(0.0026, Math.min(0.012, camDistMoon * 0.062));
    const markerScale = Math.max(0.0045, Math.min(0.026, camDistMoon * 0.013));
    let selFound = false;

    for (const it of this.items) {
      const active = this.visibleCats[it.mission.category] && it.mission.year <= this.maxYear;
      const rSurf = 1 + (it.heightM * moonExag) / MOON_R_M;

      it.modelObj.visible = active && showModels;
      if (it.modelObj.visible) {
        this.orientOnMoon(it.modelObj, it.dir, rSurf, modelScale);
      }

      // Les balises de repérage s'effacent dès qu'on est tout près pour laisser admirer la maquette !
      const showMk = active && this.showMarkers && camDistMoon < 2.9 && camDistMoon > 0.22;
      it.markerRing.visible = showMk;
      it.markerDot.visible = showMk;
      if (showMk) {
        this.orientOnMoon(it.markerRing, it.dir, rSurf + 0.0014, markerScale);
        this.orientOnMoon(it.markerDot, it.dir, rSurf + 0.0017, markerScale);
      }

      if (active && it.mission.id === selectedId) {
        selFound = true;
        this.selectRing.visible = true;
        this.orientOnMoon(this.selectRing, it.dir, rSurf + 0.0016, showMk ? markerScale * 1.3 : modelScale * 1.55);
      }
    }
    if (!selFound) this.selectRing.visible = false;
  }

  /** Sélection tactile précise d'une mission sur la Lune (en coordonnées monde relatives à la caméra). */
  pickAt(
    clientX: number,
    clientY: number,
    el: HTMLElement,
    cam: THREE.PerspectiveCamera,
    moonGroup: THREE.Group,
    camPosLocal: THREE.Vector3,
    moonExag: number,
  ): LunarMission | null {
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const W = rect.width;
    const H = rect.height;

    let best: LunarMission | null = null;
    let bestPx = 30;
    const v = this.tmpV;
    const camLen = camPosLocal.length();

    for (const it of this.items) {
      if (!this.visibleCats[it.mission.category] || it.mission.year > this.maxYear) continue;
      // Face visible par la caméra ?
      const dot = (it.dir[0] * camPosLocal.x + it.dir[1] * camPosLocal.y + it.dir[2] * camPosLocal.z) / Math.max(1e-5, camLen);
      if (dot < 0.08) continue;
      const rSurf = 1 + (it.heightM * moonExag) / MOON_R_M;
      v.set(it.dir[0] * rSurf, it.dir[1] * rSurf, it.dir[2] * rSurf);
      v.applyMatrix4(moonGroup.matrixWorld);
      v.project(cam);
      if (v.z > 1 || v.z < -1) continue;
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      const dp = Math.hypot(sx - px, sy - py);
      if (dp < bestPx) {
        bestPx = dp;
        best = it.mission;
      }
    }
    return best;
  }
}

export { MOON_R_SCENE };
