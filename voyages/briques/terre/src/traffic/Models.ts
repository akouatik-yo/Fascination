/**
 * Modèles miniatures originaux du maître diorama (sans livrée ni logo réels).
 * Convention d'axe (cohérente avec `surfaceMatrix`) :
 *   +Z = avant (nez / étrave), +Y = haut, +X = bâbord (feu rouge), -X = tribord (feu vert).
 *
 * Chaque sommet porte :
 *   - `color`  (vec3) : peinture de base ;
 *   - `aEmit`  (vec4) : rgb = lueur nocturne (feux, hublots, ponts), a = 1 pour stroboscope ;
 *   - `aTint`  (float): 0 = garde sa peinture, 1 = teinté par `instanceColor` (dérive / coque).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { VehicleFamily } from "./types";

function paint(
  raw: THREE.BufferGeometry,
  hex: number,
  emitHex = 0x000000,
  emitAmp = 0,
  strobe = 0,
  tint = 0,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw;
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const e = new THREE.Color(emitHex);
  const col = new Float32Array(n * 3);
  const em = new Float32Array(n * 4);
  const ti = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    em[i * 4] = e.r * emitAmp;
    em[i * 4 + 1] = e.g * emitAmp;
    em[i * 4 + 2] = e.b * emitAmp;
    em[i * 4 + 3] = strobe;
    ti[i] = tint;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aEmit", new THREE.BufferAttribute(em, 4));
  g.setAttribute("aTint", new THREE.BufferAttribute(ti, 1));
  // Supprime uv pour que mergeGeometries soit uniforme
  g.deleteAttribute("uv");
  return g;
}

const box = (w: number, h: number, l: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, l).translate(x, y, z);

/** Aile en flèche triangulaire/trapézoïdale symétrique (deux côtés). */
function sweptWings(span: number, rootChord: number, tipChord: number, sweep: number, y: number, z0: number, thick: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape();
    sh.moveTo(0, z0 + rootChord * 0.5);
    sh.lineTo(s * span * 0.5, z0 - sweep + tipChord * 0.5);
    sh.lineTo(s * span * 0.5, z0 - sweep - tipChord * 0.5);
    sh.lineTo(0, z0 - rootChord * 0.5);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false });
    // ExtrudeGeometry dessine dans XY et extrude en +Z ; on bascule vers XZ (y=haut)
    g.rotateX(Math.PI / 2);
    g.translate(0, y + thick * 0.5, 0);
    // Corrige le sens des normales si miroir
    if (s < 0) {
      const p = g.attributes.position;
      const nm = g.attributes.normal;
      for (let i = 0; i < p.count; i += 3) {
        for (const attr of [p, nm]) {
          const x1 = attr.getX(i + 1), y1 = attr.getY(i + 1), z1 = attr.getZ(i + 1);
          attr.setXYZ(i + 1, attr.getX(i + 2), attr.getY(i + 2), attr.getZ(i + 2));
          attr.setXYZ(i + 2, x1, y1, z1);
        }
      }
    }
    parts.push(g);
  }
  return parts;
}

function buildPlane(wide: boolean, regional: boolean, polar: boolean): THREE.BufferGeometry {
  const len = wide ? 1.35 : regional ? 0.85 : 1.05;
  const rad = wide ? 0.105 : regional ? 0.068 : 0.082;
  const span = wide ? 1.32 : regional ? 0.96 : 1.02;
  const sweep = regional || polar ? 0.04 : wide ? 0.36 : 0.25;
  const parts: THREE.BufferGeometry[] = [];

  // Fuselage cylindrique + nez effilé + cône de queue
  const body = new THREE.CylinderGeometry(rad, rad, len * 0.68, 8).rotateX(Math.PI / 2);
  const nose = new THREE.ConeGeometry(rad, len * 0.18, 8).rotateX(Math.PI / 2).translate(0, 0, len * 0.43);
  const tail = new THREE.ConeGeometry(rad, len * 0.22, 8).rotateX(-Math.PI / 2).translate(0, 0, -len * 0.45);
  const bodyColor = polar ? 0xe86424 : 0xf2eee5; // orange polaire pour le quadrimoteur antarctique !
  parts.push(paint(body, bodyColor, 0xffd28a, 0.35), paint(nose, bodyColor), paint(tail, bodyColor));

  // Bande hublots / cockpit
  parts.push(paint(box(rad * 1.4, rad * 0.55, len * 0.07, 0, rad * 0.45, len * 0.34), 0x1c2836, 0x99ccff, 0.4));

  // Ailes + empennage horizontal
  for (const w of sweptWings(span, len * 0.24, len * 0.08, sweep, -rad * 0.1, len * 0.05, rad * 0.24)) {
    parts.push(paint(w, polar ? 0xe5e0d4 : 0xd8dce2));
  }
  for (const w of sweptWings(span * 0.38, len * 0.12, len * 0.05, sweep * 0.45, rad * 0.25, -len * 0.42, rad * 0.18)) {
    parts.push(paint(w, 0xd8dce2));
  }

  // Dérive verticale (teintée par la compagnie fictive)
  const fin = box(rad * 0.22, rad * 2.5, len * 0.18, 0, rad * 1.4, -len * 0.41);
  parts.push(paint(fin, 0xffffff, 0xffddaa, 0.25, 0, 1));

  // Réacteurs / moteurs sous les ailes
  const engPos = wide || polar ? [0.22, 0.4] : [0.24];
  for (const ex of engPos) {
    for (const s of [-1, 1]) {
      const eng = new THREE.CylinderGeometry(rad * 0.34, rad * 0.38, len * 0.13, 6)
        .rotateX(Math.PI / 2)
        .translate(s * span * ex, -rad * 0.52, len * 0.05 - sweep * ex * 0.7);
      parts.push(paint(eng, 0x4b525c));
    }
  }

  // Feux de position (+X bâbord = rouge, -X tribord = vert) + stroboscopes en bout d'aile
  const tipZ = len * 0.05 - sweep;
  parts.push(
    paint(box(0.05, 0.04, 0.06, span * 0.5, 0, tipZ), 0xff3322, 0xff3322, 4.5, 0),
    paint(box(0.05, 0.04, 0.06, -span * 0.5, 0, tipZ), 0x22ff66, 0x22ff66, 4.5, 0),
    paint(box(0.055, 0.055, 0.055, span * 0.49, 0.03, tipZ - 0.03), 0xffffff, 0xffffff, 7.5, 1),
    paint(box(0.055, 0.055, 0.055, -span * 0.49, 0.03, tipZ - 0.03), 0xffffff, 0xffffff, 7.5, 1),
    paint(box(0.045, 0.045, 0.05, 0, rad * 2.55, -len * 0.45), 0xff5533, 0xff4422, 5.0, 1),
  );

  return mergeGeometries(parts, false)!;
}

/** Coque de navire pointue à l'avant (+Z). */
function hull(w: number, h: number, l: number, color: number, deckColor: number, tintHull = 0) {
  const parts: THREE.BufferGeometry[] = [];
  parts.push(paint(box(w, h, l * 0.74, 0, h * 0.5, -l * 0.08), color, 0, 0, 0, tintHull));
  // Étrave effilée (+Z)
  const bow = new THREE.ConeGeometry(w * 0.56, l * 0.28, 4)
    .rotateY(Math.PI / 4)
    .rotateX(Math.PI / 2)
    .scale(1, h / (w * 0.8), 1)
    .translate(0, h * 0.5, l * 0.43);
  parts.push(paint(bow, color, 0, 0, 0, tintHull));
  // Pont
  parts.push(paint(box(w * 0.9, h * 0.14, l * 0.72, 0, h + h * 0.05, -l * 0.08), deckColor));
  // Feux de navigation (rouge bâbord, vert tribord)
  parts.push(
    paint(box(0.04, 0.04, 0.04, w * 0.52, h * 1.15, l * 0.1), 0xff3322, 0xff3322, 3.5),
    paint(box(0.04, 0.04, 0.04, -w * 0.52, h * 1.15, l * 0.1), 0x22ff66, 0x22ff66, 3.5),
  );
  return parts;
}

function buildShip(family: VehicleFamily): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  switch (family) {
    case "container": {
      parts.push(...hull(0.24, 0.12, 1.35, 0x263547, 0x3b4958, 0.35));
      // Piles de conteneurs multicolores !
      const stackColors = [0xc9422c, 0x266b96, 0xd89b2b, 0x2f7d52, 0x8f3a4f, 0x456b8c];
      for (let k = 0; k < 5; k++) {
        const z = -0.34 + k * 0.17;
        const h = 0.09 + ((k * 3) % 3) * 0.03;
        parts.push(paint(box(0.19, h, 0.14, 0, 0.13 + h * 0.5, z), stackColors[k % stackColors.length]));
      }
      // Château arrière blanc + passerelle illuminée la nuit
      parts.push(
        paint(box(0.22, 0.22, 0.14, 0, 0.24, -0.49), 0xedeae0, 0xffd288, 1.4),
        paint(box(0.06, 0.12, 0.06, 0, 0.38, -0.51), 0xb83828),
      );
      break;
    }
    case "tanker": {
      parts.push(...hull(0.27, 0.12, 1.42, 0x1e242b, 0x7c2d23, 0.2));
      // Tuyauterie centrale argentée + cuves
      parts.push(
        paint(box(0.06, 0.05, 0.92, 0, 0.15, 0.02), 0xb8bcc2),
        paint(box(0.22, 0.20, 0.16, 0, 0.23, -0.53), 0xefeae0, 0xffcc77, 1.3),
        paint(box(0.07, 0.12, 0.07, 0, 0.36, -0.56), 0xd2852a),
      );
      break;
    }
    case "bulk": {
      parts.push(...hull(0.25, 0.12, 1.24, 0x3b2c25, 0x585d63, 0.25));
      for (let k = 0; k < 4; k++) {
        parts.push(paint(box(0.17, 0.04, 0.16, 0, 0.15, -0.25 + k * 0.20), 0x7c828a));
      }
      parts.push(paint(box(0.20, 0.19, 0.14, 0, 0.22, -0.46), 0xeae5da, 0xffcb78, 1.2));
      break;
    }
    case "ferry": {
      parts.push(...hull(0.24, 0.10, 0.95, 0x1e4b7a, 0xdedbd2, 0.5));
      parts.push(
        paint(box(0.22, 0.14, 0.68, 0, 0.18, -0.05), 0xf4f2eb, 0xffe2a2, 2.2),
        paint(box(0.20, 0.07, 0.56, 0, 0.28, -0.03), 0x2a5f96, 0xffe2a2, 1.8),
        paint(box(0.07, 0.10, 0.08, 0, 0.36, -0.18), 0xc84028),
      );
      break;
    }
    case "cruise": {
      parts.push(...hull(0.28, 0.13, 1.32, 0xf2f0ea, 0xe2dfd5));
      // 3 étages de ponts avec hublots allumés très lumineux la nuit !
      parts.push(
        paint(box(0.26, 0.10, 0.98, 0, 0.19, -0.05), 0xf7f5ef, 0xffd785, 3.6),
        paint(box(0.24, 0.09, 0.86, 0, 0.29, -0.06), 0xfaf8f3, 0xffe099, 4.2),
        paint(box(0.20, 0.08, 0.70, 0, 0.38, -0.07), 0xf4f2ec, 0xffe8b0, 3.8),
        paint(box(0.08, 0.13, 0.12, 0, 0.48, -0.22), 0x245588, 0xffcc77, 1.2, 0, 0.6),
      );
      break;
    }
    case "fishing": {
      parts.push(...hull(0.20, 0.09, 0.56, 0x8e2d24, 0x4b565e, 0.6));
      parts.push(
        paint(box(0.14, 0.12, 0.16, 0, 0.16, 0.06), 0xf0ece0, 0xffd98a, 2.0),
        // Portique arrière de chalutier
        paint(box(0.16, 0.14, 0.03, 0, 0.16, -0.20), 0xd4a438),
      );
      break;
    }
    case "sail": {
      parts.push(...hull(0.14, 0.07, 0.52, 0xf2efe8, 0xb88b58, 0.45));
      // Mât + grand-voile + foc triangulaires blancs !
      parts.push(paint(box(0.018, 0.52, 0.018, 0, 0.33, 0.02), 0xd0d4dc));
      const mainSail = new THREE.Shape();
      mainSail.moveTo(0, 0.09);
      mainSail.lineTo(-0.26, 0.11);
      mainSail.lineTo(0, 0.58);
      mainSail.closePath();
      const gMain = new THREE.ExtrudeGeometry(mainSail, { depth: 0.012, bevelEnabled: false });
      gMain.rotateY(Math.PI / 2);
      gMain.translate(-0.006, 0, 0.01);
      parts.push(paint(gMain, 0xfaf7ef, 0xffe6b8, 0.4));
      const jib = new THREE.Shape();
      jib.moveTo(0, 0.10);
      jib.lineTo(0.22, 0.09);
      jib.lineTo(0, 0.52);
      jib.closePath();
      const gJib = new THREE.ExtrudeGeometry(jib, { depth: 0.012, bevelEnabled: false });
      gJib.rotateY(Math.PI / 2);
      gJib.translate(-0.006, 0, 0.03);
      parts.push(paint(gJib, 0xf5f0e2, 0xffe6b8, 0.35));
      break;
    }
    default: {
      // tug (remorqueur trapu)
      parts.push(...hull(0.22, 0.10, 0.48, 0xb83a22, 0x353b42, 0.3));
      parts.push(
        paint(box(0.16, 0.14, 0.18, 0, 0.17, 0.02), 0xf2efe6, 0xffd27a, 2.2),
        paint(box(0.05, 0.10, 0.05, 0, 0.28, -0.04), 0x22252a),
      );
      break;
    }
  }
  return mergeGeometries(parts, false)!;
}

export function buildAllModels(): Record<VehicleFamily, THREE.BufferGeometry> {
  return {
    widebody: buildPlane(true, false, false),
    narrowbody: buildPlane(false, false, false),
    regional: buildPlane(false, true, false),
    polar: buildPlane(false, false, true),
    container: buildShip("container"),
    tanker: buildShip("tanker"),
    bulk: buildShip("bulk"),
    ferry: buildShip("ferry"),
    cruise: buildShip("cruise"),
    fishing: buildShip("fishing"),
    sail: buildShip("sail"),
    tug: buildShip("tug"),
  };
}

/** Matériau miniature partagé par toutes les familles : éclairage solaire, nuit pure, stroboscopes et hublots. */
export function createModelMaterial(uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    uniforms: {
      uSun: uniforms.uSun,
      uMoon: uniforms.uMoon,
      uNightMode: uniforms.uNightMode,
      uTime: uniforms.uTime,
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      in vec3 color;
      in vec4 aEmit;
      in float aTint;
      uniform float uTime;
      out vec3 vN;
      out vec3 vUp;
      out vec3 vCol;
      out vec4 vEmit;
      out float vPhase;
      void main(){
        mat4 m = modelMatrix * instanceMatrix;
        vec4 w = m * vec4(position, 1.0);
        vN = normalize(mat3(m) * normal);
        vUp = normalize(mat3(m) * vec3(0.0, 1.0, 0.0));
        #ifdef USE_INSTANCING_COLOR
          vCol = mix(color, color * instanceColor, aTint);
        #else
          vCol = color;
        #endif
        vEmit = aEmit;
        // phase unique par instance pour désynchroniser les stroboscopes
        vPhase = fract(float(gl_InstanceID) * 0.6180339);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSun;
      uniform vec3 uMoon;
      uniform float uNightMode;
      uniform float uTime;
      uniform float uOpacity;
      in vec3 vN;
      in vec3 vUp;
      in vec3 vCol;
      in vec4 vEmit;
      in float vPhase;
      out vec4 o;
      void main(){
        vec3 n = normalize(vN);
        vec3 up = normalize(vUp);
        float mu = mix(dot(up, uSun), -0.35, uNightMode);
        float am = 1.0 / (max(mu, 0.0) + 0.07);
        vec3 sun = exp(-vec3(0.030, 0.066, 0.130) * am) * smoothstep(-0.08, 0.08, mu) * 2.8;
        vec3 amb = mix(vec3(0.045, 0.065, 0.12), vec3(0.26, 0.34, 0.48), smoothstep(-0.15, 0.30, mu));
        float dif = max(dot(n, uSun), 0.0);
        vec3 lit = vCol * (sun * dif + amb * (0.65 + 0.35 * dot(n, up)));
        // feux de position, hublots, ponts illuminés dès le crépuscule
        float nightK = smoothstep(0.08, -0.06, mu);
        float strobe = 1.0;
        if (vEmit.a > 0.5) {
          float cyc = fract(uTime * 0.85 + vPhase);
          strobe = (cyc < 0.07 || (cyc > 0.14 && cyc < 0.21)) ? 1.0 : 0.05;
        }
        lit += vEmit.rgb * strobe * mix(0.18, 1.0, nightK);
        o = vec4(lit, uOpacity);
      }
    `,
  });
}

/** Palette restreinte et élégante pour les dérives / coques (harmonieuse de jour comme de nuit). */
export const LIVERY_PALETTE = [
  0xd99b38, // or ambré
  0x347ca8, // bleu outremer
  0xc84b31, // rouge brique
  0x3a8c6e, // vert émeraude
  0x8e569c, // prune doux
  0xd66b2c, // ocre corail
  0x4b778d, // ardoise marine
  0xb8864b, // bronze
  0x5f8f54, // sauge
  0x9e3e4d, // bordeaux
  0xc7a75b, // sable doré
  0x3d638c, // indigo
].map((hex) => new THREE.Color(hex));
