/* Astéria — famille « Îles d'étoiles » : les quatre morphologies (SceneGalaxies, qui reprend des « disques
   stellaires » l'épaisseur, la vitesse et la courbe de rotation). Les photos de galaxies sont dans asteria-scenes-photos.js.
   (Le modèle d'ondes de densité de Kalnajs, essayé au lot 6, n'a pas été gardé : moins beau que ces bras à ce coût.) */
// vitesse de rotation (km/s) d'une spirale comme la Voie lactée : plate au-delà de quelques kpc (matière noire),
// contre la chute képlérienne qu'on attendrait de la seule matière visible
function courbeRotation(rKpc) {
  const plate = 228 * (1 - Math.exp(-rKpc / 2.2)),
    visible = 228 * Math.sqrt(Math.min(1, rKpc / 4.5)) * Math.pow(Math.max(1, rKpc / 4.5), -0.5);
  return { plate, keplerienne: rKpc < 4.5 ? plate : visible };
}
const MORPHOLOGIES = {
  spiral: {
    name: "Spirale (type M51 / Sc)",
    hubble: "SA(s)bc",
    dynamicsNote: "Rotation différentielle plate • Disque mince & bande de poussière",
  },
  barred: {
    name: "Spirale barrée (type NGC 1300)",
    hubble: "SB(rs)bc",
    dynamicsNote: "Barre centrale rigide • Bras attachés aux extrémités • Bulbe épais",
  },
  elliptical: {
    name: "Elliptique géante (type M87 / E3)",
    hubble: "E2–E3",
    dynamicsNote: "Dispersion de vitesses 3D • Sphéroïde triaxial sans disque ni poussière",
  },
  irregular: {
    name: "Irrégulière (type LMC / NGC 4449)",
    hubble: "IBm / Irr",
    dynamicsNote: "Cinématique turbulente • Amas jeunes O/B & régions H II asymétriques",
  },
};
let SceneGalaxies = class {
  dprMultiplier = 1;
  scene;
  camera;
  galaxyRoot;
  starPoints;
  starMat;
  dustPoints;
  dustMat;
  bgStars;
  morphology = "spiral";
  viewPreset = "free";
  targetAzimuth = 0.5;
  currentAzimuth = 0.5;
  targetElevation = 0.72;
  currentElevation = 0.72;
  targetDist = 23;
  currentDist = 23;
  userInteracted = false;
  epaisseur = 1;
  vitesse = 1;
  temps = 0;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(44, A / n, 0.1, 400)),
      (this.galaxyRoot = new THREE.Group()),
      this.scene.add(this.galaxyRoot),
      (this.bgStars = this.buildBackgroundStars()),
      this.scene.add(this.bgStars),
      this.buildMorphology(this.morphology));
  }
  buildBackgroundStars() {
    const t = hasardGraine(99123),
      A = 1800,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let o = 0; o < A; o++) {
      const i = 95 + t() * 140,
        g = t() * 2 - 1,
        d = t() * Math.PI * 2,
        O = Math.sqrt(1 - g * g);
      ((n[o * 3] = i * O * Math.cos(d)), (n[o * 3 + 1] = i * g), (n[o * 3 + 2] = i * O * Math.sin(d)));
      const I = t(),
        b = 0.35 + t() * 0.55;
      ((p[o * 3] = b * (I > 0.7 ? 1 : 0.85)),
        (p[o * 3 + 1] = b * (I > 0.7 ? 0.92 : 0.9)),
        (p[o * 3 + 2] = b * (I < 0.35 ? 1 : 0.88)));
    }
    const l = new THREE.BufferGeometry();
    (l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)));
    const u = new MateriauPointsEtoiles({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    return new THREE.Points(l, u);
  }
  clearCurrentGalaxy() {
    (this.starPoints &&
      (this.galaxyRoot.remove(this.starPoints),
      this.starPoints.geometry.dispose(),
      this.starMat?.dispose(),
      (this.starPoints = undefined),
      (this.starMat = undefined)),
      this.dustPoints &&
        (this.galaxyRoot.remove(this.dustPoints),
        this.dustPoints.geometry.dispose(),
        this.dustMat?.dispose(),
        (this.dustPoints = undefined),
        (this.dustMat = undefined)));
  }
  buildMorphology(t) {
    (this.clearCurrentGalaxy(), (this.morphology = t));
    const A = hasardGraine(t === "spiral" ? 1011 : t === "barred" ? 2022 : t === "elliptical" ? 3033 : 4044),
      n = creerBruitSimplex3D(A),
      p = () => {
        const j = Math.max(1e-6, A());
        return Math.sqrt(-2 * Math.log(j)) * Math.cos(2 * Math.PI * A());
      },
      l = 46e3,
      u = new Float32Array(l * 3),
      o = new Float32Array(l * 3),
      i = new Float32Array(l),
      g = new Float32Array(l * 4),
      d = t === "elliptical" ? 0 : t === "irregular" ? 750 : 1800,
      O = new Float32Array(d * 3),
      I = new Float32Array(d),
      b = new Float32Array(d * 2),
      H = 10.5;
    for (let j = 0; j < l; j++) {
      let T = 0,
        W = 0,
        m = 0,
        U = 1,
        V = 0.9,
        J = 0.8,
        C = 1.6,
        y = 0.2,
        K = A() * Math.PI * 2,
        P = 0,
        M = 0;
      if (t === "spiral") {
        const E = A();
        if (E < 0.2) {
          const z = Math.pow(A(), 1.9) * 2.4,
            R = A() * 2 - 1,
            Z = A() * Math.PI * 2,
            D = Math.sqrt(1 - R * R);
          ((T = z * D * Math.cos(Z)), (m = z * D * Math.sin(Z)), (W = z * R * 0.52));
          const Q = Math.exp(-z * 0.9);
          ((U = 1),
            (V = 0.84 + 0.14 * Q),
            (J = 0.56 + 0.34 * Q),
            (C = 1.7 + Q * 2.6 + A() * 1.1),
            (y = 0.45 / (0.6 + z * 0.45)),
            (M = 0));
        } else if (E < 0.93) {
          const z = A() < 0.78,
            R = z ? j % 2 : (j % 2) + 0.5,
            Z = 0.75 + Math.pow(A(), 0.88) * (H - 0.75),
            Q = R * Math.PI + Math.log(Z * 0.85 + 0.4) * 2.65,
            nt = (z ? 0.24 : 0.42) + (Z / H) * 0.22,
            et = Q + p() * nt;
          ((T = Math.cos(et) * Z), (m = Math.sin(et) * Z));
          const at = 0.13 + 0.38 * Math.exp(-Z * 0.42) + 0.06 * (Z / H);
          W = p() * at;
          const h = borne(Z / H, 0, 1);
          (A() < 0.055 && Z > 1.6 && Z < 8.8 && Math.abs(et - Q) < 0.22
            ? ((U = 1), (V = 0.34 + A() * 0.15), (J = 0.62 + A() * 0.15), (C = 2.8 + A() * 2.6))
            : ((U = 0.98 - h * 0.46), (V = 0.88 - h * 0.12), (J = 0.68 + h * 0.32), (C = 1.1 + A() * 1.9)),
            (y = 1.05 / (Z + 1.15)),
            (M = 0));
        } else {
          const z = 1 + Math.pow(A(), 1.2) * 9.5,
            R = A() * 2 - 1,
            Z = A() * Math.PI * 2,
            D = Math.sqrt(1 - R * R);
          ((T = z * D * Math.cos(Z)),
            (m = z * D * Math.sin(Z)),
            (W = z * R * 0.45),
            (U = 0.82),
            (V = 0.78),
            (J = 0.72),
            (C = 0.9 + A() * 0.9),
            (y = 0.45 / (z + 1.5)),
            (M = 0));
        }
      } else if (t === "barred") {
        const E = A(),
          z = 3.5;
        if (E < 0.28) {
          const R = (A() * 2 - 1) * z,
            Z = Math.sqrt(Math.max(0.05, 1 - (R / z) ** 2)),
            D = p() * (0.48 + 0.35 * Z),
            Q = 0.32 + 0.26 * Math.sin((Math.abs(R) / z) * Math.PI);
          ((T = R), (m = D), (W = p() * Q));
          const nt = Math.exp(-(T * T * 0.18 + m * m * 0.8));
          ((U = 1),
            (V = 0.8 + 0.16 * nt),
            (J = 0.46 + 0.36 * nt),
            (C = 1.6 + nt * 2.4 + A() * 1.1),
            (y = 0.22),
            (M = 1));
        } else if (E < 0.38) {
          const R = A() * Math.PI * 2,
            Z = z + p() * 0.36;
          ((T = Math.cos(R) * Z),
            (m = Math.sin(R) * Z * 0.84),
            (W = p() * 0.16),
            (U = 0.88),
            (V = 0.86),
            (J = 1),
            (C = 1.4 + A() * 1.6),
            (y = 0.22),
            (M = 1));
        } else {
          const R = j % 2 === 0 ? 1 : -1,
            Z = Math.pow(A(), 0.85),
            D = z * 0.95 + Z * (H - z),
            Q = R > 0 ? 0 : Math.PI,
            nt = Z * 2.95,
            et = Q + nt + p() * (0.18 + Z * 0.26);
          ((T = Math.cos(et) * D),
            (m = Math.sin(et) * D),
            (W = p() * (0.14 + 0.12 * (1 - Z))),
            A() < 0.06 && Z < 0.85
              ? ((U = 1), (V = 0.36), (J = 0.64), (C = 2.7 + A() * 2.4))
              : ((U = 0.65 + (1 - Z) * 0.28), (V = 0.82 + (1 - Z) * 0.1), (J = 1), (C = 1.15 + A() * 1.85)),
            (y = 0.22 * (1 - Z * 0.45)),
            (M = 1));
        }
      } else if (t === "elliptical")
        if (A() < 0.94) {
          const z = A(),
            R = 1.45 * Math.pow(z / Math.max(0.025, 1.02 - z), 0.56),
            Z = Math.min(R, H * 1.1),
            D = A() * 2 - 1,
            Q = Math.sqrt(1 - D * D),
            nt = A() * Math.PI * 2;
          ((T = Z * Q * Math.cos(nt) * 1.18), (W = Z * D * 0.72), (m = Z * Q * Math.sin(nt) * 0.86));
          const et = Math.exp(-Z * 0.42);
          ((U = 1),
            (V = 0.78 + 0.2 * et),
            (J = 0.5 + 0.42 * et),
            (C = 1.4 + et * 2.8 + A() * 1.2),
            (y = 0.25 + A() * 0.45),
            (P = 0.22 + A() * 0.45),
            (M = 2));
        } else {
          const z = 3.5 + A() * 8,
            R = A() * 2 - 1,
            Z = Math.sqrt(1 - R * R),
            D = A() * Math.PI * 2;
          ((T = z * Z * Math.cos(D) * 1.15),
            (W = z * R * 0.85),
            (m = z * Z * Math.sin(D) * 0.95),
            (U = 1),
            (V = 0.91),
            (J = 0.72),
            (C = 2.2 + A() * 1.8),
            (y = 0.14 + A() * 0.2),
            (P = 0.18),
            (M = 2));
        }
      else {
        const E = [
          [-2.8, 0.4, 1.4, 2.6, true],
          [1.9, -0.3, -1.6, 3.2, false],
          [-0.4, 0.1, -0.3, 3.8, false],
          [4.2, 0.8, 1.9, 2.2, true],
          [-4.8, -0.7, -2.1, 2.5, false],
          [0.8, 0.5, 3.4, 2.4, true],
          [-1.5, -0.5, -4.2, 2.1, false],
        ];
        if (A() < 0.72) {
          const R = E[Math.floor(A() * E.length)],
            Z = R[3] * (0.45 + A() * 0.55);
          ((T = R[0] + p() * Z), (W = R[1] + p() * (Z * 0.46)), (m = R[2] + p() * Z));
          const D = n(T * 0.35, W * 0.35, m * 0.35);
          if (((T += D * 0.85), (m -= D * 0.65), R[4] && A() < 0.24)) {
            const nt = A() < 0.35;
            ((U = nt ? 0.38 : 1), (V = nt ? 0.92 : 0.36), (J = nt ? 1 : 0.72), (C = 2.8 + A() * 3));
          } else {
            const nt = A() < 0.72;
            ((U = nt ? 0.62 + A() * 0.22 : 0.96),
              (V = nt ? 0.84 + A() * 0.14 : 0.84),
              (J = nt ? 1 : 0.66),
              (C = 1.2 + A() * 2.1));
          }
        } else {
          const R = A(),
            Z = R * 3.8 - 1.2,
            D = 2.5 + R * 7.8;
          ((T = Math.cos(Z) * D + p() * 1.4),
            (m = Math.sin(Z) * D * 0.75 + p() * 1.4),
            (W = p() * (0.75 + R * 0.65)),
            (U = 0.62),
            (V = 0.78),
            (J = 0.96),
            (C = 1 + A() * 1.4));
        }
        ((y = 0.12 + A() * 0.12), (P = 0.24), (M = 3));
      }
      ((u[j * 3] = T),
        (u[j * 3 + 1] = W),
        (u[j * 3 + 2] = m),
        (o[j * 3] = U),
        (o[j * 3 + 1] = V),
        (o[j * 3 + 2] = J),
        (i[j] = C),
        (g[j * 4] = y),
        (g[j * 4 + 1] = K),
        (g[j * 4 + 2] = P),
        (g[j * 4 + 3] = M));
    }
    const B = new THREE.BufferGeometry();
    if (
      (B.setAttribute("position", new THREE.BufferAttribute(u, 3)),
      B.setAttribute("aColor", new THREE.BufferAttribute(o, 3)),
      B.setAttribute("aSize", new THREE.BufferAttribute(i, 1)),
      B.setAttribute("aOrbit", new THREE.BufferAttribute(g, 4)),
      (this.starMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uThick: { value: 1 },
        },
        vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute vec4 aOrbit;

        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uThick;

        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          p.y *= uThick;
          float omega = aOrbit.x;
          float phase = aOrbit.y;
          float vOsc = aOrbit.z;
          float mode = aOrbit.w;

          if (mode < 1.5) {
            // Spiral differential rotation or barred rotation around Y axis
            float ang = uTime * omega;
            float c = cos(ang);
            float s = sin(ang);
            p.xz = mat2(c, -s, s, c) * p.xz;
          } else if (mode < 2.5) {
            // Elliptical 3D pressure-supported dispersion orbits
            float t = uTime * omega + phase;
            float drift = sin(t) * vOsc;
            float c = cos(drift * 0.45);
            float s = sin(drift * 0.45);
            p.xy = mat2(c, -s, s, c) * p.xy;
            p.yz = mat2(cos(drift * 0.3), -sin(drift * 0.3), sin(drift * 0.3), cos(drift * 0.3)) * p.yz;
          } else {
            // Irregular sheared turbulent rotation
            float ang = uTime * omega * 0.65;
            float c = cos(ang);
            float s = sin(ang);
            p.xz = mat2(c, -s, s, c) * p.xz;
            p.y += sin(uTime * 0.6 + phase) * vOsc * 0.35;
          }

          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          float dist = max(3.0, -mvPos.z);

          vColor = aColor;
          vAlpha = clamp(24.0 / (dist + 6.0), 0.32, 0.95);

          float veil=step(.73,fract(aOrbit.y*55.));
          gl_PointSize = clamp(aSize * uPixelRatio * (33.0 / dist)*(1.+veil*4.8), 1.3, 38.0);
          vAlpha*=1.-veil*.946;vColor=pow(vColor,vec3(1.74));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
        fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;
          float core = exp(-r2 * 28.0);
          float halo = exp(-r2 * 7.2) * 0.42;
          gl_FragColor = vec4(vColor * (0.9 + core * 0.65), (core + halo) * vAlpha * 0.246);
        }
      `,
      })),
      (this.starPoints = new THREE.Points(B, this.starMat)),
      (this.starPoints.renderOrder = 1),
      this.galaxyRoot.add(this.starPoints),
      d > 0)
    ) {
      for (let T = 0; T < d; T++) {
        let W = 0,
          m = 0,
          U = 0,
          V = 8,
          J = 0.2,
          C = 0.38;
        if (t === "spiral") {
          const y = T % 2,
            K = 1.2 + Math.pow(A(), 0.9) * (H * 0.88 - 1.2),
            P = y * Math.PI + Math.log(K * 0.85 + 0.4) * 2.65 - 0.16 + p() * 0.18;
          ((W = Math.cos(P) * K),
            (U = Math.sin(P) * K),
            (m = p() * 0.085),
            (V = 7.5 + A() * 8),
            (J = 1.05 / (K + 1.15)),
            (C = 0.46));
        } else if (t === "barred") {
          const y = T % 2 === 0 ? 1 : -1;
          if (A() < 0.3) ((W = A() * 3.4 * y), (U = y * 0.32 + p() * 0.14), (m = p() * 0.07), (J = 0.22));
          else {
            const P = A(),
              M = 3.4 + P * (H * 0.84 - 3.4),
              E = (y > 0 ? 0 : Math.PI) + P * 2.95 - 0.14 + p() * 0.16;
            ((W = Math.cos(E) * M), (U = Math.sin(E) * M), (m = p() * 0.085), (J = 0.22 * (1 - P * 0.45)));
          }
          ((V = 7.5 + A() * 7.5), (C = 0.44));
        } else
          ((W = p() * 3.4), (U = p() * 3.2), (m = p() * 0.55), (V = 8 + A() * 9), (J = 0.12), (C = 0.34));
        ((O[T * 3] = W),
          (O[T * 3 + 1] = m),
          (O[T * 3 + 2] = U),
          (I[T] = V),
          (b[T * 2] = J),
          (b[T * 2 + 1] = C));
      }
      const j = new THREE.BufferGeometry();
      (j.setAttribute("position", new THREE.BufferAttribute(O, 3)),
        j.setAttribute("aSize", new THREE.BufferAttribute(I, 1)),
        j.setAttribute("aDust", new THREE.BufferAttribute(b, 2)),
        (this.dustMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
            uEdgeFactor: { value: 0.5 },
            uThick: { value: 1 },
          },
          vertexShader: `
          attribute float aSize;
          attribute vec2 aDust;
          uniform float uThick;
          uniform float uTime;
          uniform float uPixelRatio;
          uniform float uEdgeFactor;
          varying float vAlpha;

          void main() {
            vec3 p = position;
            p.y *= uThick;
            float ang = uTime * aDust.x;
            float c = cos(ang);
            float s = sin(ang);
            p.xz = mat2(c, -s, s, c) * p.xz;

            vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
            float dist = max(4.0, -mvPos.z);

            // Dark dust silhouette intensifies cleanly when viewed near edge-on (profil)!
            vAlpha = aDust.y * (0.42 + 0.68 * uEdgeFactor);
            gl_PointSize = clamp(aSize * uPixelRatio * (20.0 / dist), 3.0, 44.0);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
          fragmentShader: `
          varying float vAlpha;
          void main() {
            vec2 uv = gl_PointCoord - 0.5;
            float r2 = dot(uv, uv);
            if (r2 > 0.25) discard;
            float cloud = exp(-r2 * 10.5);
            // Deep obsidian-umber dust color occluding bright stars behind it
            gl_FragColor = vec4(0.035, 0.022, 0.018, cloud * vAlpha);
          }
        `,
        })),
        (this.dustPoints = new THREE.Points(j, this.dustMat)),
        (this.dustPoints.renderOrder = 2),
        this.galaxyRoot.add(this.dustPoints));
    }
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.viewPreset = "free"),
      (this.targetAzimuth -= t * 0.0062),
      (this.targetElevation = borne(this.targetElevation + A * 0.0062, -1.52, 1.52)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDist = borne(this.targetDist * (1 - t * 0.45), 11.5, 42)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    if (t === "morphology" && typeof A == "string") {
      const n = A;
      n !== this.morphology && this.buildMorphology(n);
    } else if (t === "thick" || t === "epaisseur") this.epaisseur = borne(+A || 1, 0.4, 2.5);
    else if (t === "speed" || t === "vitesse") this.vitesse = borne(+A, 0, 3);
    else
      t === "viewPreset" &&
        typeof A == "string" &&
        ((this.userInteracted = true),
        A === "face"
          ? ((this.viewPreset = "face"), (this.targetElevation = 1.48), (this.targetDist = 23.5))
          : A === "edge" &&
            ((this.viewPreset = "edge"), (this.targetElevation = 0.045), (this.targetDist = 21.5)));
  }
  update(t, A, n) {
    (this.userInteracted
      ? this.viewPreset === "free" && (this.targetAzimuth += t * 0.03)
      : ((this.targetAzimuth += t * 0.14), (this.targetElevation = 0.89 + Math.sin(A * 0.115) * 0.6)),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 6.5, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 6, t)),
      (this.currentDist = amortir(this.currentDist, this.targetDist, 6, t)));
    // en portrait, la caméra recule pour garder la galaxie entière dans la largeur
    const p = Math.cos(this.currentElevation),
      D = this.currentDist / Math.min(1, this.camera.aspect * 1.25);
    (this.camera.position.set(
      Math.sin(this.currentAzimuth) * p * D,
      Math.sin(this.currentElevation) * D,
      Math.cos(this.currentAzimuth) * p * D,
    ),
      this.camera.lookAt(0, 0, 0));
    const l = n.domElement.height / 650;
    this.temps += t * this.vitesse;
    // temps propre de la galaxie (réglage « vitesse », repris des disques stellaires)
    for (const M of [this.starMat, this.dustMat])
      if (M) {
        const u = M.uniforms;
        ((u.uTime.value = this.temps), (u.uPixelRatio.value = l));
        ((u.uThick.value = this.epaisseur), u.uEdgeFactor && (u.uEdgeFactor.value = Math.cos(this.currentElevation)));
      }
    n.render(this.scene, this.camera);
  }
  getTelemetry() {
    const t = MORPHOLOGIES[this.morphology],
      A = Math.round(90 - (Math.abs(this.currentElevation) * 180) / Math.PI);
    return {
      galaxies: {
        morphology: this.morphology,
        morphologyName: t.name,
        hubbleClass: t.hubble,
        inclinationDeg: borne(A, 0, 90),
        viewPreset: this.viewPreset,
        dynamicsNote: t.dynamicsNote,
        thick: this.epaisseur,
        speed: this.vitesse,
        // courbe de rotation (C12) : vitesse observée, plate, et chute képlérienne attendue de la matière visible
        rotationCurve:
          this.morphology === "spiral" || this.morphology === "barred"
            ? [2, 4, 8, 12, 16, 20].map((r) => ({ rKpc: r, ...courbeRotation(r) }))
            : null,
        rotationNote:
          this.morphology === "elliptical"
            ? "Pas de rotation d’ensemble : des orbites en tous sens (dispersion des vitesses ≈ 300 km/s)"
            : this.morphology === "irregular"
              ? "Rotation lente et désordonnée (≈ 60 km/s)"
              : "Courbe de rotation plate : ≈ 220 km/s de 5 à 20 kpc, quand la seule matière visible donnerait une chute képlérienne (≈ 110 km/s à 20 kpc) : la matière noire",
      },
    };
  }
  dispose() {
    (this.clearCurrentGalaxy(), this.bgStars?.geometry.dispose(), this.bgStars?.material?.dispose());
  }
};
