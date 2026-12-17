/* Astéria — famille « Îles d'étoiles » : les quatre morphologies (SceneGalaxies, qui reprend des « disques
   stellaires » l'épaisseur, la vitesse et la courbe de rotation) et l'optique indépendante des disques (OptiqueDisques),
   gardée tant que le catalogue la sert. Les photos de galaxies sont dans asteria-scenes-photos.js.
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
const RV = {
  spiral: {
    label: "Spirale",
    hubble: "Sc, bras ouverts",
    note: "Disque mince, deux bras logarithmiques, rotation différentielle à vitesse plate.",
  },
  barred: {
    label: "Spirale barrée",
    hubble: "SBb",
    note: "Barre centrale tournant en bloc, bras qui naissent aux extrémités de la barre.",
  },
  elliptical: {
    label: "Elliptique",
    hubble: "E3, sphéroïde",
    note: "Pas de disque : étoiles en orbites aléatoires, épaisseur de la forme entière.",
  },
  irregular: {
    label: "Irrégulière",
    hubble: "Irr, type Magellan",
    note: "Amas de régions de formation d'étoiles, dérive lente et désordonnée.",
  },
};
const OT = {
  spiral: {
    thick: 0.035,
    vdisk: 0.55,
    rs: 0.22,
    arms: 2,
    k: 2.6,
    armFrac: 0.7,
    armSpread: 0.22,
    bulgeFrac: 0.1,
    barFrac: 0,
    barLen: 0,
    barWidth: 0,
    barOmega: 0,
    spin: 0,
    drift: 0,
  },
  barred: {
    thick: 0.045,
    vdisk: 0.6,
    rs: 0.2,
    arms: 2,
    k: 1.8,
    armFrac: 0.6,
    armSpread: 0.2,
    bulgeFrac: 0.05,
    barFrac: 0.22,
    barLen: 0.55,
    barWidth: 0.13,
    barOmega: 0.9,
    spin: 0,
    drift: 0,
  },
  elliptical: {
    thick: 1,
    vdisk: 0,
    rs: 1,
    arms: 0,
    k: 0,
    armFrac: 0,
    armSpread: 0,
    bulgeFrac: 0,
    barFrac: 0,
    barLen: 0,
    barWidth: 0,
    barOmega: 0,
    spin: 0.22,
    drift: 0,
  },
  irregular: {
    thick: 1,
    vdisk: 0,
    rs: 1,
    arms: 0,
    k: 0,
    armFrac: 0,
    armSpread: 0,
    bulgeFrac: 0,
    barFrac: 0,
    barLen: 0,
    barWidth: 0,
    barOmega: 0,
    spin: 0.04,
    drift: 0.035,
  },
};
const xV = `
attribute vec3 aBase;
attribute float aKind;
attribute vec2 aSeed;
attribute float aBright;
attribute vec3 aColor;
uniform float uTime;
uniform float uSpeed;
uniform float uVdisk;
uniform float uRs;
uniform float uBarOmega;
uniform float uSpin;
uniform float uDrift;
uniform float uThick;
uniform float uPointScale;
uniform float uAlpha;
varying vec3 vColor;
varying float vA;

vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}
vec3 rodrigues(vec3 v, vec3 k, float a) {
  return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
}

void main() {
  float t = uTime * uSpeed;
  vec3 p;
  if (aKind < 0.5) {
    // Disque : rotation différentielle (vitesse plate) -> bras qui s'enroulent
    float r = length(vec2(aBase.x, aBase.z));
    float phi = atan(aBase.z, aBase.x);
    float v = uVdisk * (1.0 - exp(-r / uRs));
    float om = v / max(r, 0.02);
    p = vec3(r * cos(phi + om * t), aBase.y * uThick, r * sin(phi + om * t));
  } else if (aKind < 1.5) {
    // Barre : rotation rigide à vitesse de motif
    p = rotY(vec3(aBase.x, aBase.y * uThick, aBase.z), uBarOmega * t);
  } else if (aKind < 2.5) {
    // Sphéroïde : étoiles sur des orbites aléatoires autour de la galaxie
    vec3 k = normalize(vec3(sin(aSeed.x * 37.0) + 0.1, cos(aSeed.y * 11.0) + 0.3, sin(aSeed.x * 23.0 + aSeed.y * 5.0) + 0.2) + vec3(0.001));
    float ang = t * uSpin * (0.5 + aSeed.y);
    p = rodrigues(vec3(aBase.x, aBase.y * uThick, aBase.z), k, ang);
  } else {
    // Amas irréguliers : dérive lente et tournoiement global
    vec3 w = vec3(sin(t * 0.7 + aSeed.x * 31.0), cos(t * 0.5 + aSeed.y * 17.0), sin(t * 0.6 + aSeed.x * 13.0));
    p = aBase + w * uDrift * (0.5 + aSeed.y);
    p = rotY(p, uSpin * t);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPointScale * (0.5 + aBright) / max(-mv.z, 0.05), 1.0, 10.0);
  vColor = pow(aColor,vec3(2.1));
  vA = clamp(aBright, 0.0, 1.0) * uAlpha*.58;
  if(aSeed.y>.83){gl_PointSize*=3.;vA*=.19;}
}
`;
const hV = `
varying vec3 vColor;
varying float vA;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  float a = exp(-d * 4.5) * vA;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}
`;
function PV(c, t, A) {
  const n = c();
  return -t * Math.log(1 - n * (1 - Math.exp(-1 / t)));
}
function KV(c, t, A) {
  const n = hasardGraine2(A),
    p = () => gaussien(n),
    l = OT[c],
    u = new Float32Array(t * 3),
    o = new Float32Array(t),
    i = new Float32Array(t * 2),
    g = new Float32Array(t),
    d = new Float32Array(t * 3);
  let O = 0;
  const I = (T, W, m, U, V, J) => {
      O >= t ||
        ((u[O * 3] = T),
        (u[O * 3 + 1] = W),
        (u[O * 3 + 2] = m),
        (o[O] = U),
        (i[O * 2] = n()),
        (i[O * 2 + 1] = n()),
        (g[O] = V),
        (d[O * 3] = J[0]),
        (d[O * 3 + 1] = J[1]),
        (d[O * 3 + 2] = J[2]),
        O++);
    },
    b = [1, 0.84, 0.58],
    H = [0.72, 0.85, 1],
    B = [1, 0.5, 0.72],
    j = (T, W, m) => [T[0] + (W[0] - T[0]) * m, T[1] + (W[1] - T[1]) * m, T[2] + (W[2] - T[2]) * m];
  if (c === "spiral" || c === "barred") {
    const T = Math.floor(t * l.bulgeFrac),
      W = Math.floor(t * l.barFrac);
    for (let m = 0; m < T; m++) I(p() * 0.09, p() * 0.07, p() * 0.09, 2, 0.9, b);
    for (let m = 0; m < W; m++) {
      const U = Math.sqrt(n()),
        V = n() * Math.PI * 2;
      I(l.barLen * U * Math.cos(V), p() * 0.02, l.barWidth * U * Math.sin(V), 1, 0.75, [1, 0.8, 0.5]);
    }
    for (; O < t;) {
      const m = Math.max(0.02, PV(n, 0.3)),
        U = n() < l.armFrac;
      let V;
      U
        ? (V =
            (Math.floor(n() * l.arms) * Math.PI * 2) / l.arms +
            l.k * Math.log(m / 0.1 + 1) +
            p() * l.armSpread * (0.4 + m))
        : (V = n() * Math.PI * 2);
      const J = p() * l.thick * (1 + m * 0.4),
        C = Math.exp(-m / 0.35) * 0.45 + (U ? 0.45 * Math.exp(-m / 0.9) : 0);
      let y = j(b, H, Math.min(1, m / 0.5));
      (U && n() < 0.05 && (y = B), I(m * Math.cos(V), J, m * Math.sin(V), 0, Math.min(1, C + 0.05), y));
    }
  } else if (c === "elliptical")
    for (; O < t;) {
      const T = p() * 0.3,
        W = p() * 0.2,
        m = p() * 0.3,
        U = Math.hypot(T, W, m);
      if (U > 0.95) continue;
      const V = Math.exp(-U / 0.22) * 0.8 + 0.08;
      I(T, W, m, 2, Math.min(1, V), j([1, 0.86, 0.6], [1, 0.55, 0.3], Math.min(1, U * 1.4)));
    }
  else {
    const W = [];
    for (let m = 0; m < 12; m++) {
      const U = n() * Math.PI * 2,
        V = Math.sqrt(n()) * 0.5;
      W.push({ x: V * Math.cos(U), z: V * Math.sin(U), s: 0.05 + n() * 0.07, c: n() < 0.5 ? B : H });
    }
    for (; O < t;)
      if (n() < 0.8) {
        const m = W[Math.floor(n() * 12)];
        I(m.x + p() * m.s, p() * 0.05, m.z + p() * m.s, 3, 0.55 + n() * 0.45, m.c);
      } else {
        const m = n() * Math.PI * 2,
          U = Math.sqrt(n()) * 0.9;
        I(U * Math.cos(m), p() * 0.04, U * Math.sin(m), 3, 0.25 + n() * 0.2, [0.7, 0.75, 0.95]);
      }
  }
  return { base: u, kind: o, sd: i, bright: g, col: d };
}
class bT {
  object;
  type;
  geometry;
  material;
  pointSize;
  constructor(t, A = {}) {
    this.type = t;
    const n = A.count ?? 16e3;
    this.pointSize = A.pointSize ?? 0.012;
    const p = KV(t, n, A.seed ?? 7),
      l = OT[t];
    ((this.geometry = new THREE.BufferGeometry()),
      this.geometry.setAttribute("aBase", new THREE.BufferAttribute(p.base, 3)),
      this.geometry.setAttribute("position", this.geometry.getAttribute("aBase")),
      this.geometry.setAttribute("aKind", new THREE.BufferAttribute(p.kind, 1)),
      this.geometry.setAttribute("aSeed", new THREE.BufferAttribute(p.sd, 2)),
      this.geometry.setAttribute("aBright", new THREE.BufferAttribute(p.bright, 1)),
      this.geometry.setAttribute("aColor", new THREE.BufferAttribute(p.col, 3)),
      (this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2)),
      (this.material = new THREE.ShaderMaterial({
        vertexShader: xV,
        fragmentShader: hV,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: 1 },
          uVdisk: { value: l.vdisk },
          uRs: { value: l.rs },
          uBarOmega: { value: l.barOmega },
          uSpin: { value: l.spin },
          uDrift: { value: l.drift },
          uThick: { value: 1 },
          uPointScale: { value: 300 * this.pointSize },
          uAlpha: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })),
      (this.object = new THREE.Points(this.geometry, this.material)),
      (this.object.frustumCulled = false));
  }
  setTime(t, A) {
    ((this.material.uniforms.uTime.value = t), (this.material.uniforms.uSpeed.value = A));
  }
  setThickness(t) {
    this.material.uniforms.uThick.value = t;
  }
  setBrightness(t) {
    this.material.uniforms.uAlpha.value = t;
  }
  setPixelScale(t) {
    this.material.uniforms.uPointScale.value = t * this.pointSize;
  }
  dispose() {
    (this.geometry.dispose(), this.material.dispose());
  }
}
const R2 = ["spiral", "barred", "elliptical", "irregular"];
const x2 = 40;
const ZV = {
  spiral: [-1.45, 1.05],
  barred: [1.45, 1.05],
  elliptical: [-1.45, -1.05],
  irregular: [1.45, -1.05],
};
class OptiqueDisques {
  id = "galaxies";
  number = 2;
  title = "Les galaxies";
  subtitle = "Quatre morphologies, chacune avec son épaisseur, sa lumière et son mouvement propre";
  gestures =
    "Glisse : orienter la galaxie · Pince : s'approcher · Maintiens : accélérer la rotation · En galerie, touche une galaxie pour la choisir";
  nature =
    "Mise en scène : morphologies inspirées de la classification de Hubble, rendues par nuage de particules. Dynamique : mouvements calculés en temps réel sur GPU (pas de simulation N-corps ici).";
  options = [
    {
      type: "choice",
      key: "type",
      label: "Morphologie",
      value: "spiral",
      choices: [
        { value: "spiral", label: "Spirale" },
        { value: "barred", label: "Barrée" },
        { value: "elliptical", label: "Elliptique" },
        { value: "irregular", label: "Irrégulière" },
        { value: "all", label: "Galerie" },
      ],
    },
    {
      type: "choice",
      key: "view",
      label: "Vue",
      value: "face",
      choices: [
        { value: "face", label: "De face" },
        { value: "profile", label: "De profil" },
      ],
    },
    { type: "range", key: "thick", label: "Épaisseur", min: 0.4, max: 2.5, step: 0.05, value: 1 },
    { type: "range", key: "speed", label: "Vitesse", min: 0, max: 3, step: 0.05, value: 1 },
  ];
  actions = [{ id: "reset", label: "Recentrer" }];
  renderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(x2, 1, 0.05, 100);
  pivot = new THREE.Group();
  slots = [];
  type = "spiral";
  view = "face";
  thick = 1;
  speed = 1;
  speedCur = 1;
  phase = 0;
  yaw = 0.5;
  tilt = 1.42;
  tiltGoal = 1.42;
  dist = 6;
  distGoal = 6;
  h = 1;
  time = 0;
  init(t, A) {
    ((this.renderer = A), (this.pivot.rotation.order = "YXZ"), this.scene.add(this.pivot));
    for (const n of R2) {
      const p = new bT(n, { count: 14e3, pointSize: 0.0095, seed: 21 + R2.indexOf(n) * 7 }),
        l = new THREE.Group();
      (l.add(p.object),
        l.scale.setScalar(1),
        this.pivot.add(l),
        this.slots.push({
          type: n,
          group: l,
          galaxy: p,
          alpha: 0,
          goal: 0,
          pos: new THREE.Vector3(),
          scaleGoal: 1,
        }));
    }
    this.applyLayout(true);
  }
  applyLayout(t = false) {
    const A = this.type === "all";
    this.distGoal = A ? 5.9 : 2.92;
    for (const n of this.slots) {
      const p = A || n.type === this.type,
        [l, u] = ZV[n.type];
      ((n.scaleGoal = A ? 0.5 : 1),
        n.pos.set(A ? l : 0, A ? u : 0, 0),
        (n.goal = p ? 1 : 0),
        t && (n.group.position.copy(n.pos), n.group.scale.setScalar(n.scaleGoal), (n.alpha = n.goal)));
    }
  }
  frame(t) {
    const { dt: A, input: n } = t;
    ((this.time += A),
      (this.h = t.height),
      (n.dx || n.dy) &&
        ((this.yaw += n.dx * 0.006),
        (this.tilt = borne2(this.tilt + n.dy * 0.006, -0.2, 1.7)),
        (this.tiltGoal = this.tilt)),
      n.pinch !== 1 && (this.distGoal = borne2(this.distGoal / n.pinch, 2.2, 16)));
    for (const o of n.taps) {
      if (this.type !== "all") continue;
      const i = o.x < t.width / 2,
        d = o.y < t.height / 2 ? (i ? "spiral" : "barred") : i ? "elliptical" : "irregular";
      ((this.type = d), this.applyLayout());
    }
    const p = n.holding ? (n.holdTime > 0.4 ? 5 : 2.5) : 1,
      l = this.speed * p;
    ((this.speedCur += (l - this.speedCur) * (1 - Math.exp(-A * 4))),
      (this.phase += A * this.speedCur * 0.37),
      !n.holding && !n.dx && !n.dy && (this.yaw += A * 0.05),
      (this.tilt += (this.tiltGoal - this.tilt) * (1 - Math.exp(-A * 3))),
      (this.dist += (this.distGoal - this.dist) * (1 - Math.exp(-A * 3))),
      this.pivot.rotation.set(0, 0, 0));
    for (const o of this.slots) o.group.rotation.set(this.tilt, this.yaw, 0, "XYZ");
    (this.camera.position.set(0, 0, this.dist),
      this.camera.lookAt(0, 0, 0),
      (this.camera.aspect = t.width / t.height),
      this.camera.updateProjectionMatrix());
    const u = GV(this.h * t.pixelRatio, x2);
    for (const o of this.slots) {
      o.alpha += (o.goal - o.alpha) * (1 - Math.exp(-A * 4));
      const i = 1 - Math.exp(-A * 3.5);
      (o.group.position.lerp(o.pos, i),
        o.group.scale.setScalar(o.group.scale.x + (o.scaleGoal - o.group.scale.x) * i),
        (o.group.visible = o.alpha > 0.01),
        o.galaxy.setTime(this.phase, 1),
        o.galaxy.setThickness(this.thick),
        o.galaxy.setBrightness(o.alpha),
        o.galaxy.setPixelScale(u));
    }
    (this.renderer.setClearColor(0, 0), this.renderer.render(this.scene, this.camera));
  }
  setOption(t, A) {
    t === "type"
      ? ((this.type = String(A)), this.applyLayout())
      : t === "view"
        ? ((this.view = A === "profile" ? "profile" : "face"),
          (this.tiltGoal = this.view === "face" ? 1.42 : 0))
        : t === "thick"
          ? (this.thick = Number(A))
          : t === "speed" && (this.speed = Number(A));
  }
  getOption(t) {
    if (t === "type") return this.type;
    if (t === "view") return this.view;
    if (t === "thick") return this.thick;
    if (t === "speed") return this.speed;
  }
  action(t) {
    t === "reset" &&
      ((this.yaw = 0.5),
      (this.tiltGoal = this.view === "face" ? 1.42 : 0),
      (this.tilt = this.tiltGoal),
      (this.distGoal = this.type === "all" ? 8.6 : 6));
  }
  status() {
    if (this.type === "all")
      return [
        { label: "Galerie", value: "4 morphologies, à comparer" },
        { label: "Astuce", value: "touche une galaxie pour la choisir" },
      ];
    const t = RV[this.type];
    return [
      { label: "Type", value: `${t.label} (${t.hubble})` },
      { label: "Dynamique", value: t.note },
      { label: "Épaisseur", value: `× ${this.thick.toFixed(2)}` },
    ];
  }
  dispose() {
    for (const t of this.slots) t.galaxy.dispose();
    (libererObjet(this.pivot), (this.slots = []), this.scene.clear());
  }
}
