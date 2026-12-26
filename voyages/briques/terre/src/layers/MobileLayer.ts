/**
 * COUCHE DES OBJETS ANIMÉS (baleines, phares, volcans, montgolfières, pistes).
 * Chaque acteur est ancré en (lat, lon, altitude) via le repère unique et animé par
 * l'horloge commune. Pour des milliers d'objets : ajouter un InstancedMesh comme un seul
 * acteur et remplir ses matrices avec `surfaceMatrix` (positions relatives à une ancre).
 */
import * as THREE from "three";
import { EARTH_R, dirFromLatLon } from "../core/geo";

export interface FrameContext {
  time: number; // secondes réelles (animations)
  simMs: number; // horloge commune
  exag: number;
  sun: THREE.Vector3;
  camPos: THREE.Vector3; // repère planète
  camDist: number; // distance à la cible
}

export interface Actor {
  object: THREE.Object3D;
  lat: number;
  lon: number;
  /** altitude en mètres (sera exagérée comme le relief) */
  alt: number;
  /** invisible au-delà de cette distance caméra (rayons terrestres) */
  maxDist: number;
  update?(ctx: FrameContext, actor: Actor): void;
}

const Y = new THREE.Vector3(0, 1, 0);

/** Oriente un objet : +Y local = verticale, +Z local = cap (degrés depuis le Nord). */
export function surfaceMatrix(out: THREE.Matrix4, lat: number, lon: number, altM: number, exag: number, heading: number, scale: number) {
  const up = new THREE.Vector3(...dirFromLatLon(lat, lon));
  const east = new THREE.Vector3().crossVectors(Y, up).normalize();
  const north = new THREE.Vector3().crossVectors(up, east);
  const h = (heading * Math.PI) / 180;
  const fwd = north.multiplyScalar(Math.cos(h)).addScaledVector(east, Math.sin(h));
  const right = new THREE.Vector3().crossVectors(up, fwd);
  out.makeBasis(right, up, fwd);
  out.scale(new THREE.Vector3(scale, scale, scale));
  out.setPosition(up.multiplyScalar(1 + (altM * exag) / EARTH_R));
  return out;
}

export class MobileLayer {
  group = new THREE.Group();
  private actors: Actor[] = [];
  private tmp = new THREE.Matrix4();
  visibleCount = 0;

  add(a: Actor, heading = 0, scale = 1) {
    a.object.userData.heading = heading;
    a.object.userData.scale = scale;
    a.object.matrixAutoUpdate = false;
    a.object.visible = false;
    this.actors.push(a);
    this.group.add(a.object);
    return a;
  }

  update(ctx: FrameContext) {
    this.visibleCount = 0;
    const p = new THREE.Vector3();
    for (const a of this.actors) {
      p.set(...dirFromLatLon(a.lat, a.lon));
      const d = p.distanceTo(ctx.camPos);
      a.object.visible = d < a.maxDist && p.dot(ctx.camPos) > 0.9;
      if (!a.object.visible) continue;
      this.visibleCount++;
      a.update?.(ctx, a);
      surfaceMatrix(this.tmp, a.lat, a.lon, a.alt, ctx.exag, a.object.userData.heading, a.object.userData.scale);
      a.object.matrix.copy(this.tmp);
      a.object.matrixWorldNeedsUpdate = true;
    }
  }
}
