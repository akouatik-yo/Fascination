/**
 * LA LUNE DE MAÎTRE DIORAMA (Manche bonus).
 *
 * - Quadtree CDLOD 6 faces (zéro pince polaire, zéro couture à 180°, relief LOLA réel).
 * - Positionnée sur sa vraie orbite géocentrique calculée par `astronomy-engine`
 *   (distance ~56–63,8 R_Terre, inclinaison réelle, verrouillage par marée avec vraie libration !).
 * - Rendue en coordonnées relatives à la caméra (`group.position = moonPos - camPos`) :
 *   aucune vibration des coordonnées même à 50 km au-dessus d'Apollo 11 !
 */
import * as THREE from "three";
import { faceDir, type V3 } from "../core/geo";
import { MOON_R_M, MOON_R_SCENE, moonOrbitAt, moonOrbitCurve, type MoonOrbitState } from "../core/ephemeris";
import { loadMoonData, type MoonData } from "./moonData";
import { MOON_FRAG, MOON_VERT } from "./moonShaders";
import { LunarMissionLayer } from "./MoonModels";

const SEG = 32;
const MAX_LEVEL = 6;
const SPLIT = 3.2;

interface MoonNode {
  face: number;
  level: number;
  s0: number;
  t0: number;
  size: number;
  center: V3;
  radius: number;
  angle: number;
  mesh?: THREE.Mesh;
  kids?: MoonNode[];
  used: number;
}

function makeIndex() {
  const idx: number[] = [];
  const n = SEG + 1;
  for (let j = 0; j < SEG; j++)
    for (let i = 0; i < SEG; i++) {
      const a = j * n + i;
      idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const border: number[] = [];
  for (let i = 0; i < SEG; i++) border.push(i);
  for (let j = 0; j < SEG; j++) border.push(j * n + SEG);
  for (let i = SEG; i > 0; i--) border.push(SEG * n + i);
  for (let j = SEG; j > 0; j--) border.push(j * n);
  const base = n * n;
  for (let k = 0; k < border.length; k++) {
    const k2 = (k + 1) % border.length;
    idx.push(border[k], base + k, border[k2], border[k2], base + k, base + k2);
  }
  return { index: new THREE.Uint16BufferAttribute(idx, 1), border };
}

export class MoonSystem {
  /** Groupe transformé dans le repère de la Lune (rayon unitaire × MOON_R_SCENE) */
  group = new THREE.Group();
  /** Tracé fin de l'orbite réelle autour de la Terre (dans le groupe monde de la Terre) */
  orbitLine: THREE.Line;
  missions: LunarMissionLayer;
  data: MoonData;
  orbit: MoonOrbitState;
  /** Quaternion de verrouillage par marée (local Lune -> repère Terre) */
  quaternion = new THREE.Quaternion();
  private invQuat = new THREE.Quaternion();
  /** Position 3D réelle du centre de la Lune dans le repère Terre (1 = R_Terre) */
  position = new THREE.Vector3();
  showOrbit = true;
  currentExag = 7;

  private terrainGroup = new THREE.Group();
  private material: THREE.ShaderMaterial;
  private roots: MoonNode[] = [];
  private live: MoonNode[] = [];
  private shared = makeIndex();
  private frame = 0;
  private built = 0;
  private lastOrbitCurveMs = -1e15;
  private tmpMat = new THREE.Matrix4();
  private tmpV1 = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
  private tmpV3 = new THREE.Vector3();
  private sunWorldUniform = { value: new THREE.Vector3(1, 0, 0) };

  static async create(sharedUniforms: Record<string, THREE.IUniform>, onProgress?: (p: number) => void) {
    const data = await loadMoonData(onProgress);
    return new MoonSystem(data, sharedUniforms);
  }

  constructor(data: MoonData, sharedUniforms: Record<string, THREE.IUniform>) {
    this.data = data;
    this.orbit = moonOrbitAt(Date.now());

    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: MOON_VERT,
      fragmentShader: MOON_FRAG,
      uniforms: {
        ...sharedUniforms,
        uMoonH: { value: data.heights },
        uMoonA: { value: data.albedo },
        uFace: { value: 0 },
        uMoonExag: { value: 7 },
        uSunLocal: { value: new THREE.Vector3(1, 0, 0) },
        uEarthLocal: { value: new THREE.Vector3(0, 0, 1) },
        uCamLocal: { value: new THREE.Vector3(0, 0, 5) },
        uEarthshine: { value: 0.5 },
        uAtelier: { value: 0 },
        uMoonNear: { value: 0 },
        uMorph: { value: new THREE.Vector2(1e5, 2e5) },
        uLod: { value: 0 },
        uSkirt: { value: 0.01 },
      },
    });

    this.missions = new LunarMissionLayer(data, this.sunWorldUniform);
    this.group.add(this.terrainGroup, this.missions.group);
    this.group.scale.setScalar(MOON_R_SCENE);

    // 6 faces racines (niveau 0 -> niveau 1 préconstruit)
    for (let f = 0; f < 6; f++) this.roots.push(this.node(f, 0, -1, -1, 2));
    for (const r of this.roots) {
      this.build(r);
      for (const k of this.children(r)) this.build(k);
    }

    // Tracé élégant de l'orbite lunaire réelle
    this.orbitLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xd8bd82, transparent: true, opacity: 0.36 }),
    );
    this.orbitLine.frustumCulled = false;
    this.orbitLine.visible = false;
  }

  private node(face: number, level: number, s0: number, t0: number, size: number): MoonNode {
    const c = faceDir(face, s0 + size / 2, t0 + size / 2);
    let angle = 0;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const d = faceDir(face, s0 + a * size, t0 + b * size);
      angle = Math.max(angle, Math.acos(Math.min(1, d[0] * c[0] + d[1] * c[1] + d[2] * c[2])));
    }
    return { face, level, s0, t0, size, center: c, angle, radius: 2 * Math.sin(angle / 2), used: 0 };
  }

  private children(n: MoonNode) {
    if (!n.kids) {
      const h = n.size / 2;
      n.kids = [
        this.node(n.face, n.level + 1, n.s0, n.t0, h),
        this.node(n.face, n.level + 1, n.s0 + h, n.t0, h),
        this.node(n.face, n.level + 1, n.s0, n.t0 + h, h),
        this.node(n.face, n.level + 1, n.s0 + h, n.t0 + h, h),
      ];
    }
    return n.kids;
  }

  private build(n: MoonNode) {
    const N = SEG + 1;
    const total = N * N + this.shared.border.length;
    const pos = new Float32Array(total * 3);
    const dir = new Float32Array(total * 3);
    const fuv = new Float32Array(total * 2);
    const m = new Float32Array(total * 3);
    const mf = new Float32Array(total * 2);
    const skirt = new Float32Array(total);
    const D: V3[] = [];
    const UV: [number, number][] = [];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const s = n.s0 + (i / SEG) * n.size;
        const t = n.t0 + (j / SEG) * n.size;
        D.push(faceDir(n.face, s, t));
        UV.push([s, t]);
      }
    const put = (k: number, src: number, sk: number) => {
      const i = src % N;
      const j = Math.floor(src / N);
      const par = (j - (j % 2)) * N + (i - (i % 2));
      const d = D[src];
      const q = D[par];
      for (let c = 0; c < 3; c++) {
        pos[k * 3 + c] = d[c] - n.center[c];
        dir[k * 3 + c] = d[c];
        m[k * 3 + c] = q[c] - d[c];
      }
      fuv[k * 2] = UV[src][0];
      fuv[k * 2 + 1] = UV[src][1];
      mf[k * 2] = UV[par][0] - UV[src][0];
      mf[k * 2 + 1] = UV[par][1] - UV[src][1];
      skirt[k] = sk;
    };
    for (let k = 0; k < N * N; k++) put(k, k, 0);
    this.shared.border.forEach((b, k) => put(N * N + k, b, 1));

    const g = new THREE.BufferGeometry();
    g.setIndex(this.shared.index);
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aFuv", new THREE.BufferAttribute(fuv, 2));
    g.setAttribute("aM", new THREE.BufferAttribute(m, 3));
    g.setAttribute("aMf", new THREE.BufferAttribute(mf, 2));
    g.setAttribute("aSkirt", new THREE.BufferAttribute(skirt, 1));

    const mesh = new THREE.Mesh(g, this.material);
    mesh.position.set(...n.center);
    mesh.frustumCulled = false;
    mesh.visible = false;
    const arc = (Math.PI / 4) * n.size;
    const texel = (Math.PI / 2) / 1023;
    const lod = Math.max(0, Math.log2(arc / SEG / texel));
    const skirtD = Math.min(0.02, arc * 0.045); // assez profond pour boucher les fentes entre deux finesses
    const morph = n.level <= 1 ? [1e5, 2e5] : [arc * 2 * SPLIT * 0.78 * MOON_R_SCENE, arc * 2 * SPLIT * 1.04 * MOON_R_SCENE];

    mesh.onBeforeRender = () => {
      const u = this.material.uniforms;
      u.uFace.value = n.face;
      u.uLod.value = lod;
      u.uSkirt.value = skirtD;
      (u.uMorph.value as THREE.Vector2).set(morph[0], morph[1]);
      this.material.uniformsNeedUpdate = true;
    };
    n.mesh = mesh;
    this.terrainGroup.add(mesh);
    this.live.push(n);
    this.built++;
  }

  /** Convertit un vecteur direction du repère propre lunaire vers le repère Terre (1 = R_Terre). */
  localPointToWorld(dir: V3, heightM = 0): THREE.Vector3 {
    const r = MOON_R_SCENE * (1 + (heightM * this.currentExag) / MOON_R_M);
    return new THREE.Vector3(dir[0] * r, dir[1] * r, dir[2] * r).applyQuaternion(this.quaternion).add(this.position);
  }

  /** Met à jour l'orbite réelle, le verrouillage par marée, le LOD lunaire et les maquettes de missions. */
  update(
    simMs: number,
    camPosWorld: THREE.Vector3,
    sunWorld: THREE.Vector3,
    frustum: THREE.Frustum,
    exagMult: number,
    selectedMissionId: string | null,
    showOrbitNow: boolean,
    /** Miniature près du globe : distance multipliée par k, taille par size (1 et 1 = échelle vraie) */
    mini: { k: number; size: number } = { k: 1, size: 1 },
  ) {
    // 1. Orbite réelle via astronomy-engine
    this.orbit = moonOrbitAt(simMs);
    this.position.set(...this.orbit.pos).multiplyScalar(mini.k);
    this.group.visible = mini.size > 0.02;
    this.group.scale.setScalar(MOON_R_SCENE * Math.max(0.02, mini.size));
    this.orbitLine.scale.setScalar(mini.k);
    this.material.uniforms.uAtelier.value = mini.k < 1 ? 1 : 0;

    // 2. Verrouillage par marée réaliste : +Z_local (méridien 0° Sinus Medii) pointe vers la Terre (-moonDir)
    const toEarth = this.tmpV3.set(-this.orbit.dir[0], -this.orbit.dir[1], -this.orbit.dir[2]).normalize();
    // Pôle Nord lunaire ≈ pôle écliptique / +Y légèrement incliné (obliquité réelle ~1,54° sur l'écliptique)
    const upApprox = this.tmpV2.set(0.02, 0.999, 0.015).normalize();
    const east = this.tmpV1.crossVectors(upApprox, toEarth).normalize();
    const north = new THREE.Vector3().crossVectors(toEarth, east).normalize();
    this.tmpMat.makeBasis(east, north, toEarth);
    this.quaternion.setFromRotationMatrix(this.tmpMat);
    this.invQuat.copy(this.quaternion).invert();

    // 3. Position relative à la caméra (zéro tremblement à 384 400 km !)
    this.group.position.copy(this.position).sub(camPosWorld);
    this.group.quaternion.copy(this.quaternion);
    if (this.group.visible) this.group.updateMatrixWorld(true);

    // Caméra dans le repère propre de la Lune (en rayons lunaires)
    const camLocal = camPosWorld.clone().sub(this.position).applyQuaternion(this.invQuat).divideScalar(MOON_R_SCENE);
    const camDistMoon = Math.max(0.01, camLocal.length() - 1);
    const moonNear = 1 - THREE.MathUtils.smoothstep(Math.log(camDistMoon), Math.log(0.14), Math.log(1.8));

    // Exagération verticale adaptative : forte de loin (~×9), mesurée en plongée (~×3,2)
    const exag = THREE.MathUtils.lerp(9.0, 3.2, Math.pow(moonNear, 0.8)) * exagMult;
    this.currentExag = exag;
    this.orbitLine.visible = this.showOrbit && showOrbitNow;
    if (!this.group.visible && !this.orbitLine.visible) return { camLocal, camDistMoon };

    // Éclairage dans le repère propre de la Lune
    const sunLocal = sunWorld.clone().applyQuaternion(this.invQuat).normalize();
    const earthLocal = toEarth.clone().applyQuaternion(this.invQuat).normalize();
    this.sunWorldUniform.value.copy(sunWorld);

    const u = this.material.uniforms;
    u.uMoonExag.value = exag;
    (u.uSunLocal.value as THREE.Vector3).copy(sunLocal);
    (u.uEarthLocal.value as THREE.Vector3).copy(earthLocal);
    (u.uCamLocal.value as THREE.Vector3).copy(camLocal);
    // Clair de Terre maximum quand la Lune est nouvelle (la Terre est « pleine » vue de la Lune)
    u.uEarthshine.value = 1 - this.orbit.phaseFrac;
    u.uMoonNear.value = moonNear;

    // 4. Mise à jour du quadtree CDLOD
    this.frame++;
    this.built = 0;
    for (const n of this.live) n.mesh!.visible = false;

    const camLen = camLocal.length();
    // Si on est loin (depuis la Terre à 60 R_Terre), les 6 faces niveau 0 suffisent largement !
    if (camLen > 12) {
      for (const r of this.roots) if (r.mesh) r.mesh.visible = true;
    } else {
      const cx = camLocal.x / camLen;
      const cy = camLocal.y / camLen;
      const cz = camLocal.z / camLen;
      const horizon = Math.acos(Math.min(1, 0.996 / Math.max(1.001, camLen))) + 0.14;
      const sphere = new THREE.Sphere();
      const bump = (11000 * exag) / MOON_R_M;

      const visit = (n: MoonNode) => {
        n.used = this.frame;
        const a = Math.acos(Math.max(-1, Math.min(1, n.center[0] * cx + n.center[1] * cy + n.center[2] * cz)));
        if (a - n.angle > horizon) return;
        // Test frustum en coordonnées monde relatives à la caméra
        sphere.center
          .set(n.center[0], n.center[1], n.center[2])
          .multiplyScalar(MOON_R_SCENE)
          .applyQuaternion(this.quaternion)
          .add(this.group.position);
        sphere.radius = (n.radius * 1.45 + bump * 3.0) * MOON_R_SCENE;
        if (!frustum.intersectsSphere(sphere)) return;
        const arc = (Math.PI / 4) * n.size;
        const dist = Math.max(0, camLocal.distanceTo(new THREE.Vector3(...n.center)) - n.radius * 0.85);
        if (n.level < 1 || (n.level < MAX_LEVEL && dist < arc * SPLIT)) {
          const kids = this.children(n);
          let ready = true;
          for (const k of kids) {
            k.used = this.frame;
            if (!k.mesh) {
              if (this.built < 18) this.build(k);
              else ready = false;
            }
          }
          if (ready) {
            kids.forEach(visit);
            return;
          }
        }
        if (n.mesh) n.mesh.visible = true;
      };
      for (const r of this.roots) visit(r);
    }

    // Libération bornée des tuiles lunaires anciennes
    if (this.live.length > 260) {
      this.live.sort((a, b) => b.used - a.used);
      while (this.live.length > 200) {
        const n = this.live[this.live.length - 1];
        if (n.used === this.frame || n.level <= 1) break;
        this.live.pop();
        this.terrainGroup.remove(n.mesh!);
        n.mesh!.geometry.setIndex(null);
        n.mesh!.geometry.dispose();
        n.mesh = undefined;
      }
    }

    // 5. Maquettes & balises des 75 ans de missions
    this.missions.update(camDistMoon, exag, selectedMissionId);

    // 6. Anneau orbital réel (recalculé seulement si la date a changé de > 10 min)
    if (this.orbitLine.visible && Math.abs(simMs - this.lastOrbitCurveMs) > 600_000) {
      this.lastOrbitCurveMs = simMs;
      const pts = moonOrbitCurve(simMs, 128).map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      // l'orbite réelle ne se referme pas tout à fait (précession) : on répartit l'écart pour un anneau sans coupure
      const gap = pts[0].clone().sub(pts[pts.length - 1]);
      pts.forEach((p, i) => p.addScaledVector(gap, i / (pts.length - 1)));
      this.orbitLine.geometry.dispose();
      this.orbitLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    }
    return { camLocal, camDistMoon };
  }
}
