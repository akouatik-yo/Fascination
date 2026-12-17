/* Astéria — famille « Grandes structures » : la carte des distances (SceneUnivers), la toile cosmique
   (dans asteria-scenes-mondes.js, SceneDiverse « web »), la collision (problème restreint de Toomre, calculé dans un
   Worker), et deux optiques indépendantes : les grands relevés (OptiqueReleves) et les marées (OptiqueMarees). */
const CATALOGUE_UNIVERS = [
  {
    id: "mw",
    name: "Voie lactée",
    kind: "galaxy",
    posMpc: [0, 0, 0],
    distMpc: 0,
    minLog: 0,
    maxLog: 0.42,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.05,
    color: [0.65, 0.88, 1],
  },
  {
    id: "m31",
    name: "Andromède (M31)",
    kind: "galaxy",
    posMpc: [0.68, -0.35, 0.16],
    distMpc: 0.78,
    minLog: 0,
    maxLog: 0.22,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.07,
    color: [0.78, 0.9, 1],
  },
  {
    id: "cena",
    name: "Centaurus A",
    kind: "galaxy",
    posMpc: [-3.2, 1.8, -0.4],
    distMpc: 3.8,
    minLog: 0.04,
    maxLog: 0.3,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.4,
    color: [1, 0.85, 0.65],
  },
  {
    id: "m81",
    name: "Groupe M81 / M82",
    kind: "galaxy",
    posMpc: [3.1, 1.6, 0.9],
    distMpc: 3.6,
    minLog: 0.04,
    maxLog: 0.28,
    survey: "Groupe Local / 2MRS",
    radiusMpc: 0.35,
    color: [0.72, 0.88, 1],
  },
  {
    id: "virgo",
    name: "Amas de la Vierge",
    kind: "cluster",
    posMpc: [-3.4, 16, -0.7],
    distMpc: 16.5,
    minLog: 0.14,
    maxLog: 0.56,
    survey: "CosmicFlows-4",
    radiusMpc: 3.2,
    color: [1, 0.88, 0.62],
  },
  {
    id: "fornax",
    name: "Amas du Fourneau",
    kind: "cluster",
    posMpc: [-2.1, -15.4, -10.8],
    distMpc: 19,
    minLog: 0.16,
    maxLog: 0.48,
    survey: "CosmicFlows-4",
    radiusMpc: 2.5,
    color: [1, 0.84, 0.64],
  },
  {
    id: "local-void",
    name: "Vide local",
    kind: "void",
    posMpc: [18, -2, 24],
    distMpc: 30,
    minLog: 0.2,
    maxLog: 0.52,
    survey: "Zone reconstituée (ZoA)",
    radiusMpc: 19,
    color: [0.35, 0.62, 0.92],
  },
  {
    id: "perseus-pisces",
    name: "Superamas Persée-Poissons",
    kind: "supercluster",
    posMpc: [67, -33, -44],
    distMpc: 86,
    minLog: 0.3,
    maxLog: 0.72,
    survey: "CosmicFlows-4",
    radiusMpc: 24,
    color: [0.98, 0.78, 0.48],
  },
  {
    id: "laniakea",
    name: "Grand Attracteur (Laniakea)",
    kind: "supercluster",
    posMpc: [-88, -11, 55],
    distMpc: 104,
    minLog: 0.28,
    maxLog: 0.74,
    survey: "Zone reconstituée (ZoA)",
    radiusMpc: 28,
    color: [1, 0.72, 0.42],
  },
  {
    id: "coma",
    name: "Amas de Coma (Abell 1656)",
    kind: "cluster",
    posMpc: [1, 99, 3],
    distMpc: 99,
    minLog: 0.32,
    maxLog: 0.72,
    survey: "SDSS / BOSS",
    radiusMpc: 14,
    color: [1, 0.87, 0.58],
  },
  {
    id: "sculptor-void",
    name: "Vide du Sculpteur",
    kind: "void",
    posMpc: [33, -155, -23],
    distMpc: 160,
    minLog: 0.42,
    maxLog: 0.76,
    survey: "CosmicFlows-4",
    radiusMpc: 48,
    color: [0.32, 0.68, 0.98],
  },
  {
    id: "bootes-void",
    name: "Vide du Bouvier",
    kind: "void",
    posMpc: [-44, 178, 12],
    distMpc: 185,
    minLog: 0.44,
    maxLog: 0.8,
    survey: "SDSS / BOSS",
    radiusMpc: 52,
    color: [0.38, 0.72, 1],
  },
  {
    id: "shapley",
    name: "Superamas de Shapley",
    kind: "supercluster",
    posMpc: [-201, 88, -23],
    distMpc: 220,
    minLog: 0.42,
    maxLog: 0.82,
    survey: "CosmicFlows-4",
    radiusMpc: 42,
    color: [1, 0.68, 0.38],
  },
  {
    id: "sloan-wall",
    name: "Grand Mur de Sloan",
    kind: "wall",
    posMpc: [-110, 290, -55],
    distMpc: 315,
    minLog: 0.5,
    maxLog: 0.85,
    survey: "SDSS / BOSS",
    radiusMpc: 75,
    color: [0.95, 0.82, 0.6],
  },
  {
    id: "boss-wall",
    name: "Grand Mur BOSS",
    kind: "wall",
    posMpc: [240, 195, 110],
    distMpc: 328,
    minLog: 0.54,
    maxLog: 0.86,
    survey: "SDSS / BOSS",
    radiusMpc: 85,
    color: [0.85, 0.78, 1],
  },
  {
    id: "cmb",
    name: "Fond diffus cosmologique (z ≈ 1089)",
    kind: "horizon",
    posMpc: [0, 0, 0],
    distMpc: 13800,
    minLog: 0.84,
    maxLog: 1,
    survey: "Planck CMB",
    radiusMpc: 13800,
    color: [0.45, 0.78, 1],
  },
];
const s2 = [
  ["mw", "virgo"],
  ["mw", "fornax"],
  ["virgo", "laniakea"],
  ["virgo", "coma"],
  ["laniakea", "shapley"],
  ["fornax", "perseus-pisces"],
  ["coma", "sloan-wall"],
  ["coma", "boss-wall"],
  ["shapley", "sloan-wall"],
  ["perseus-pisces", "boss-wall"],
];
function creerToileCosmique(c = 24e3) {
  const t = hasardGraine(42071),
    A = creerBruitSimplex3D(t),
    n = new Float32Array(c * 3),
    p = new Float32Array(c * 3),
    l = new Float32Array(c),
    u = new Float32Array(c),
    o = new Float32Array(c),
    i = new Map(CATALOGUE_UNIVERS.map((U) => [U.id, U])),
    g = CATALOGUE_UNIVERS.filter((U) => U.kind === "void");
  let d = 0;
  const O = (U, V, J, C, y, K, P, M) => {
      if (d >= c) return;
      ((n[d * 3] = U), (n[d * 3 + 1] = V), (n[d * 3 + 2] = J));
      const E = Math.hypot(U, V, J) + 1e-4,
        z = Math.abs((0.18 * U - 0.12 * V + 0.97 * J) / E),
        R = E > 20 && z < 0.14 ? 1 : 0;
      ((p[d * 3] = R > 0.5 ? C * 0.75 + 0.12 : C),
        (p[d * 3 + 1] = R > 0.5 ? y * 0.8 + 0.12 : y),
        (p[d * 3 + 2] = R > 0.5 ? Math.min(1, K * 0.95 + 0.22) : K),
        (l[d] = P),
        (u[d] = M),
        (o[d] = R),
        d++);
    },
    I = () => {
      const U = Math.max(1e-6, t()),
        V = t();
      return Math.sqrt(-2 * Math.log(U)) * Math.cos(2 * Math.PI * V);
    },
    b = Math.floor(c * 0.12),
    H = CATALOGUE_UNIVERS.filter((U) => U.distMpc <= 22 && U.kind !== "void");
  for (let U = 0; U < b; U++)
    if (t() < 0.62) {
      const J = H[Math.floor(t() * H.length)],
        C = Math.max(0.35, J.radiusMpc * 1.1),
        y = J.posMpc[0] + I() * C,
        K = J.posMpc[1] + I() * C,
        P = J.posMpc[2] + I() * C * 0.65,
        M = J.color;
      O(y, K, P, M[0], M[1], M[2], 1.4 + t() * 2.2, 0);
    } else {
      const J = 1.5 + Math.pow(t(), 1.3) * 24,
        C = t() * Math.PI * 2,
        y = Math.cos(C) * J,
        K = Math.sin(C) * J,
        P = I() * (1.2 + J * 0.12);
      O(y, K, P, 0.72, 0.84, 1, 1 + t() * 1.4, 0);
    }
  const B = Math.floor(c * 0.13),
    j = CATALOGUE_UNIVERS.filter(
      (U) => U.kind === "cluster" || U.kind === "supercluster" || U.kind === "wall",
    );
  for (let U = 0; U < B; U++) {
    const V = j[Math.floor(t() * j.length)],
      J = V.radiusMpc * (V.kind === "wall" ? 0.85 : 0.55),
      C = V.kind === "wall" ? J * 1.8 : J,
      y = V.kind === "wall" ? J * 0.65 : J,
      K = J * 0.75,
      P = V.posMpc[0] + I() * C,
      M = V.posMpc[1] + I() * y,
      E = V.posMpc[2] + I() * K,
      z = Math.exp(-Math.hypot(P - V.posMpc[0], M - V.posMpc[1], E - V.posMpc[2]) / (J + 1)),
      R = Math.min(1, V.color[0] * (0.8 + 0.35 * z)),
      Z = Math.min(1, V.color[1] * (0.78 + 0.32 * z)),
      D = Math.min(1, V.color[2] * (0.82 + 0.25 * z));
    O(P, M, E, R, Z, D, 1.5 + z * 2.4 + t() * 1.2, 1);
  }
  const T = Math.floor(c * 0.14);
  for (let U = 0; U < T; U++) {
    const [V, J] = s2[Math.floor(t() * s2.length)],
      C = i.get(V),
      y = i.get(J),
      K = t();
    let P = C.posMpc[0] + (y.posMpc[0] - C.posMpc[0]) * K,
      M = C.posMpc[1] + (y.posMpc[1] - C.posMpc[1]) * K,
      E = C.posMpc[2] + (y.posMpc[2] - C.posMpc[2]) * K;
    const z = Math.sin(K * Math.PI),
      R = A(P * 0.008, M * 0.008, E * 0.008),
      Z = A(P * 0.008 + 13.7, M * 0.008, E * 0.008),
      D = A(P * 0.008, M * 0.008 + 29.3, E * 0.008),
      Q = 5 + z * 14;
    ((P += R * 18 * z + I() * Q),
      (M += Z * 18 * z + I() * Q),
      (E += D * 18 * z + I() * Q),
      O(P, M, E, 0.92, 0.8, 0.62, 1.1 + t() * 1.5, 1));
  }
  const W = d + Math.floor(c * 0.36);
  let m = 0;
  for (; d < W && m < c * 16;) {
    m++;
    const U = 70 + Math.pow(t(), 0.72) * 1050,
      V = t() * 2 - 1,
      J = t() * Math.PI * 2,
      C = Math.sqrt(1 - V * V),
      y = U * C * Math.cos(J),
      K = U * C * Math.sin(J),
      P = U * V;
    let M = false;
    for (const h of g)
      if (Math.hypot(y - h.posMpc[0], K - h.posMpc[1], P - h.posMpc[2]) < h.radiusMpc * 0.88 && t() < 0.94) {
        M = true;
        break;
      }
    if (M) continue;
    const E = 0.0042,
      z = Math.abs(A(y * E, K * E, P * E)),
      R = Math.abs(A(y * E + 41.2, K * E - 19.8, P * E + 7.4)),
      Z = z * z + R * R;
    if (Z > 0.095) continue;
    const D = Math.max(0, 1 - Z / 0.095),
      Q = D > 0.78,
      nt = Q ? 1 : 0.62 + 0.34 * D,
      et = Q ? 0.86 : 0.72 + 0.16 * D,
      at = Q ? 0.6 : 0.95 - 0.25 * D;
    O(y, K, P, nt, et, at, Q ? 2.2 + t() * 1.6 : 1 + t() * 1.1, 2);
  }
  for (m = 0; d < c && m < c * 12;) {
    m++;
    const U = 850 + Math.pow(t(), 0.78) * 6800,
      V = t() * 2 - 1,
      J = t() * Math.PI * 2,
      C = Math.sqrt(1 - V * V),
      y = U * C * Math.cos(J),
      K = U * C * Math.sin(J),
      P = U * V,
      M = 68e-5,
      E = Math.abs(A(y * M + 102, K * M, P * M)),
      z = Math.abs(A(y * M, K * M + 88, P * M - 31)),
      R = E * E + z * z;
    if (R > 0.15) continue;
    const Z = Math.max(0, 1 - R / 0.15);
    O(y, K, P, 0.58 + 0.38 * Z, 0.66 + 0.22 * Z, 0.92 - 0.18 * Z, 1 + Z * 1.5, 3);
  }
  return { positions: n, colors: p, sizes: l, lodBands: u, surveyFlags: o };
}
const i2 = 2;
const kJ = 16500;
function echelleUnivers(c) {
  return i2 * Math.pow(kJ / i2, borne(c, 0, 1));
}
class SceneUnivers {
  dprMultiplier = 1;
  scene;
  camera;
  universeRoot;
  pointsMat;
  cmbMesh;
  cmbMat;
  cmbTexture;
  mwGroup;
  surveyGroup;
  voidRingsGroup;
  filamentLines;
  targetScaleLog = 0.36;
  currentScaleLog = 0.24;
  autoDriftDir = 1;
  userInteracted = false;
  targetAzimuth = 0.62;
  currentAzimuth = 0.62;
  targetElevation = 0.38;
  currentElevation = 0.38;
  showSurveys = true;
  projectedLabels = [];
  tmpVec = new THREE.Vector3();
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(48, A / n, 0.08, 1200)),
      this.camera.position.set(0, 0, 26),
      (this.universeRoot = new THREE.Group()),
      this.scene.add(this.universeRoot));
    const p = creerToileCosmique(45e3),
      l = new THREE.BufferGeometry();
    (l.setAttribute("position", new THREE.BufferAttribute(p.positions, 3)),
      l.setAttribute("aColor", new THREE.BufferAttribute(p.colors, 3)),
      l.setAttribute("aSize", new THREE.BufferAttribute(p.sizes, 1)),
      l.setAttribute("aBand", new THREE.BufferAttribute(p.lodBands, 1)),
      l.setAttribute("aZoa", new THREE.BufferAttribute(p.surveyFlags, 1)),
      (this.pointsMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uScaleLog: { value: this.currentScaleLog },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uShowSurveys: { value: 1 },
          uTime: { value: 0 },
        },
        vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aBand;
        attribute float aZoa;

        uniform float uScaleLog;
        uniform float uPixelRatio;
        uniform float uShowSurveys;
        uniform float uTime;

        varying vec3 vColor;
        varying float vAlpha;

        float bandWeight(float band, float s) {
          if (band < 0.5) {
            // Local Group / Local Volume (0.0 -> 0.42)
            return 1.0 - smoothstep(0.24, 0.48, s);
          } else if (band < 1.5) {
            // Laniakea / CosmicFlows-4 (0.14 -> 0.80)
            return smoothstep(0.08, 0.24, s) * (1.0 - smoothstep(0.68, 0.88, s));
          } else if (band < 2.5) {
            // SDSS/BOSS Cosmic Web Filaments & Voids (0.30 -> 0.90)
            return smoothstep(0.26, 0.44, s) * (1.0 - smoothstep(0.80, 0.94, s));
          } else {
            // Deep Cosmological Web (0.58 -> 0.98)
            return smoothstep(0.55, 0.72, s) * (1.0 - smoothstep(0.90, 0.99, s));
          }
        }

        void main() {
          float w = bandWeight(aBand, uScaleLog);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.2, -mvPosition.z);

          // Highlight reconstructed Zone of Avoidance gently if surveys overlay is on
          vec3 col = aColor;
          if (aZoa > 0.5 && uShowSurveys > 0.5) {
            col = mix(col, vec3(0.42, 0.78, 1.0), 0.52);
          }

          // Subtle organic twinkle for local galaxies
          float pulse = 1.0 + 0.05 * sin(uTime * 1.4 + position.x * 0.2 + position.y * 0.3);

          vColor = col;
          vAlpha = w * clamp(34.0 / (dist + 10.0), 0.16, 1.0) * (1.0 - 0.35 * aZoa * uShowSurveys);

          float ptSize = aSize * 1.65 * uPixelRatio * pulse * clamp(32.0 / dist, 0.75, 4.2);
          gl_PointSize = w > 0.01 ? clamp(ptSize, 1.2, 22.0) : 0.0;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
        fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          if (vAlpha < 0.01) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;

          float core = exp(-r2 * 30.0);
          float halo = exp(-r2 * 7.5) * 0.45;
          float intensity = core + halo;

          gl_FragColor = vec4(vColor * (0.95 + core * 0.55), intensity * vAlpha);
        }
      `,
      })));
    const u = new THREE.Points(l, this.pointsMat);
    (this.universeRoot.add(u),
      (this.mwGroup = this.buildMilkyWayMarker()),
      this.universeRoot.add(this.mwGroup),
      (this.filamentLines = this.buildFilamentSpines()),
      this.universeRoot.add(this.filamentLines),
      (this.voidRingsGroup = this.buildVoidRings()),
      this.universeRoot.add(this.voidRingsGroup),
      (this.surveyGroup = this.buildSurveyFootprints()),
      this.universeRoot.add(this.surveyGroup));
    const o = new THREE.TextureLoader();
    ((this.cmbTexture = o.load(IMG_FOND_DIFFUS)),
      (this.cmbTexture.colorSpace = THREE.SRGBColorSpace),
      (this.cmbTexture.wrapS = THREE.RepeatWrapping),
      (this.cmbTexture.wrapT = THREE.ClampToEdgeWrapping),
      (this.cmbTexture.minFilter = THREE.LinearFilter),
      (this.cmbTexture.magFilter = THREE.LinearFilter),
      (this.cmbTexture.generateMipmaps = false));
    const i = new THREE.SphereGeometry(13800, 64, 48);
    ((this.cmbMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { uMap: { value: this.cmbTexture }, uOpacity: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;

        void main() {
          if (uOpacity < 0.005) discard;
          vec2 uv = vec2(fract(vUv.x + uTime * 0.002), vUv.y);
          vec3 tex = texture2D(uMap, uv).rgb;
          // Deepen contrast for observatory dark-sky aesthetic
          tex = pow(tex, vec3(1.18)) * 1.08;
          // Subtle spherical fresnel rim glow around the observable horizon
          float ndv = abs(dot(normalize(vNormalDir), normalize(vViewDir)));
          float rim = pow(1.0 - ndv, 2.2) * 0.65;
          vec3 col = tex + vec3(0.28, 0.58, 0.95) * rim;
          gl_FragColor = vec4(col, uOpacity * (0.78 + 0.22 * rim));
        }
      `,
    })),
      (this.cmbMesh = new THREE.Mesh(i, this.cmbMat)),
      this.universeRoot.add(this.cmbMesh));
  }
  buildMilkyWayMarker() {
    const t = new THREE.Group(),
      A = 900,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let o = 0; o < A; o++) {
      const i = o % 2,
        g = Math.pow(Math.random(), 1.4) * 0.24,
        d = g * 14 + i * Math.PI + (Math.random() - 0.5) * 0.45;
      ((n[o * 3] = Math.cos(d) * g),
        (n[o * 3 + 1] = Math.sin(d) * g),
        (n[o * 3 + 2] = (Math.random() - 0.5) * 0.025 * Math.exp(-g * 6)));
      const O = Math.exp(-g * 10);
      ((p[o * 3] = 0.65 + 0.35 * O), (p[o * 3 + 1] = 0.85 + 0.12 * O), (p[o * 3 + 2] = 1 - 0.15 * O));
    }
    const l = new THREE.BufferGeometry();
    (l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)));
    const u = new MateriauPointsEtoiles({
      size: 0.28,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return (t.add(new THREE.Points(l, u)), t);
  }
  buildFilamentSpines() {
    const t = [
        ["mw", "virgo"],
        ["virgo", "laniakea"],
        ["virgo", "coma"],
        ["laniakea", "shapley"],
        ["fornax", "perseus-pisces"],
        ["coma", "sloan-wall"],
        ["coma", "boss-wall"],
        ["shapley", "sloan-wall"],
      ],
      A = new Map(CATALOGUE_UNIVERS.map((u) => [u.id, u])),
      n = [];
    for (const [u, o] of t) {
      const i = A.get(u),
        g = A.get(o);
      !i || !g || n.push(...i.posMpc, ...g.posMpc);
    }
    const p = new THREE.BufferGeometry();
    p.setAttribute("position", new THREE.Float32BufferAttribute(n, 3));
    const l = new THREE.LineBasicMaterial({
      color: 16498468,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.LineSegments(p, l);
  }
  buildVoidRings() {
    const t = new THREE.Group(),
      A = CATALOGUE_UNIVERS.filter((n) => n.kind === "void");
    for (const n of A) {
      const p = new THREE.RingGeometry(n.radiusMpc * 0.96, n.radiusMpc, 48),
        l = new THREE.EdgesGeometry(new THREE.SphereGeometry(n.radiusMpc, 16, 12)),
        u = new THREE.LineBasicMaterial({
          color: 3718648,
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
        }),
        o = new THREE.LineSegments(l, u);
      (o.position.set(...n.posMpc), p.dispose(), t.add(o));
    }
    return t;
  }
  buildSurveyFootprints() {
    const t = new THREE.Group(),
      A = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(220, 2)),
        new THREE.LineBasicMaterial({ color: 8246268, transparent: true, opacity: 0.11, depthWrite: false }),
      );
    ((A.name = "cf4-shell"), t.add(A));
    const n = new THREE.ConeGeometry(420, 620, 24, 1, true),
      p = new THREE.EdgesGeometry(n),
      l = new THREE.LineBasicMaterial({
        color: 10980346,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
      u = new THREE.LineSegments(p, l);
    (u.position.set(0, 310, 0), (u.rotation.x = Math.PI), t.add(u));
    const o = new THREE.LineSegments(p.clone(), l.clone());
    (o.position.set(0, -310, 0), t.add(o), n.dispose());
    const i = [],
      g = 360;
    for (let I = 0; I <= 72; I++) {
      const b = (I / 72) * Math.PI * 2;
      i.push(new THREE.Vector3(Math.cos(b) * g, Math.sin(b) * g, 0));
    }
    const d = new THREE.BufferGeometry().setFromPoints(i),
      O = new THREE.Line(
        d,
        new THREE.LineDashedMaterial({
          color: 3718648,
          dashSize: 18,
          gapSize: 12,
          transparent: true,
          opacity: 0.34,
        }),
      );
    return (O.computeLineDistances(), O.rotation.set(0.18, 0.12, 0), t.add(O), t);
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.0052),
      (this.targetElevation = borne(this.targetElevation + A * 0.0052, -1.35, 1.35)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetScaleLog = borne(this.targetScaleLog - t * 0.22, 0, 1)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "scaleLog" && typeof A == "number"
      ? ((this.userInteracted = true), (this.targetScaleLog = borne(A, 0, 1)))
      : t === "showSurveys" && typeof A == "boolean" && (this.showSurveys = A);
  }
  update(t, A, n) {
    (this.userInteracted
      ? (this.targetAzimuth += t * 0.022)
      : ((this.targetAzimuth += t * 0.085),
        (this.targetScaleLog += t * 0.028 * this.autoDriftDir),
        this.targetScaleLog > 0.72 && (this.autoDriftDir = -1),
        this.targetScaleLog < 0.2 && (this.autoDriftDir = 1)),
      (this.currentScaleLog = amortir(this.currentScaleLog, this.targetScaleLog, 5.5, t)),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 7, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 7, t)));
    const l = 16 / echelleUnivers(this.currentScaleLog);
    this.universeRoot.scale.setScalar(l);
    const u = 28,
      o = Math.cos(this.currentElevation);
    (this.camera.position.set(
      Math.sin(this.currentAzimuth) * o * u,
      Math.sin(this.currentElevation) * u,
      Math.cos(this.currentAzimuth) * o * u,
    ),
      this.camera.lookAt(0, 0, 0),
      (this.pointsMat.uniforms.uScaleLog.value = this.currentScaleLog),
      (this.pointsMat.uniforms.uPixelRatio.value = n.domElement.height / 690),
      (this.pointsMat.uniforms.uShowSurveys.value = this.showSurveys ? 1 : 0),
      (this.pointsMat.uniforms.uTime.value = A),
      (this.mwGroup.visible = this.currentScaleLog < 0.45),
      (this.mwGroup.rotation.z = A * 0.12));
    const i =
      lisseEntre(0.18, 0.34, this.currentScaleLog) * (1 - lisseEntre(0.68, 0.84, this.currentScaleLog));
    this.filamentLines.material.opacity = i * (this.showSurveys ? 0.24 : 0.09);
    const g =
      lisseEntre(0.28, 0.45, this.currentScaleLog) * (1 - lisseEntre(0.76, 0.88, this.currentScaleLog));
    ((this.voidRingsGroup.visible = this.showSurveys && g > 0.01),
      this.voidRingsGroup.children.forEach((b) => {
        const H = b;
        H.material.opacity = g * 0.14;
      }));
    const d =
      lisseEntre(0.22, 0.36, this.currentScaleLog) * (1 - lisseEntre(0.78, 0.9, this.currentScaleLog));
    ((this.surveyGroup.visible = this.showSurveys && d > 0.01),
      this.surveyGroup.children.forEach((b) => {
        const H = b.material;
        H && (H.opacity = d * (b.type === "Line" ? 0.34 : 0.13));
      }));
    const O = lisseEntre(0.74, 0.94, this.currentScaleLog);
    ((this.cmbMesh.visible = O > 0.005),
      (this.cmbMat.uniforms.uOpacity.value = O * 0.94),
      (this.cmbMat.uniforms.uTime.value = A),
      this.universeRoot.updateMatrixWorld(true),
      this.camera.updateMatrixWorld(true));
    const I = [];
    for (const b of CATALOGUE_UNIVERS) {
      const H = lisseEntre(b.minLog - 0.04, b.minLog + 0.06, this.currentScaleLog),
        B = 1 - lisseEntre(b.maxLog - 0.07, b.maxLog + 0.04, this.currentScaleLog),
        j = H * B;
      if (j < 0.08) continue;
      if (b.kind === "horizon") {
        I.push({
          id: b.id,
          name: b.name,
          kind: b.kind,
          survey: b.survey,
          x: 0.5,
          y: 0.22,
          opacity: j,
          distanceLabel: "13 800 Mpc",
        });
        continue;
      }
      if (
        (this.tmpVec.set(b.posMpc[0] * l, b.posMpc[1] * l, b.posMpc[2] * l),
        this.tmpVec.project(this.camera),
        this.tmpVec.z > 1 || this.tmpVec.z < -1)
      )
        continue;
      const T = (this.tmpVec.x + 1) * 0.5,
        W = (1 - this.tmpVec.y) * 0.5;
      T < 0.06 ||
        T > 0.94 ||
        W < 0.12 ||
        W > 0.84 ||
        I.push({
          id: b.id,
          name: b.name,
          kind: b.kind,
          survey: b.survey,
          x: T,
          y: W,
          opacity: j,
          distanceLabel:
            b.distMpc < 1
              ? b.distMpc === 0
                ? "Origine"
                : `${Math.round(b.distMpc * 1e3)} kpc`
              : `${Math.round(b.distMpc)} Mpc`,
        });
    }
    ((this.projectedLabels = I), n.render(this.scene, this.camera));
  }
  getTelemetry() {
    const t = echelleUnivers(this.currentScaleLog);
    let A;
    t < 10
      ? (A = `${t.toFixed(1)} Mpc`)
      : t < 1e3
        ? (A = `${Math.round(t)} Mpc`)
        : (A = `${(t / 1e3).toFixed(2)} Gpc`);
    let n = "Voisinage de la Voie lactée";
    const p = [];
    return (
      this.currentScaleLog < 0.22
        ? ((n = "Groupe Local & Feuille Locale"), p.push("Groupe Local / 2MRS"))
        : this.currentScaleLog < 0.48
          ? ((n = "Superamas Laniakea & Amas proches"),
            p.push("CosmicFlows-4", "2MRS", "Zone reconstituée (ZoA)"))
          : this.currentScaleLog < 0.78
            ? ((n = "Toile cosmique : Filaments, Murs & Vides"),
              p.push("SDSS / BOSS", "CosmicFlows-4", "Zone reconstituée (ZoA)"))
            : ((n = "Horizon cosmologique & Fond diffus (CMB)"),
              p.push("Planck CMB (ESA)", "Toile profonde extrapolée")),
      {
        universe: {
          scaleLog: this.currentScaleLog,
          distanceMpc: t,
          scaleLabel: A,
          regimeName: n,
          activeSurveys: p,
          showSurveys: this.showSurveys,
          labels: this.projectedLabels,
        },
      }
    );
  }
  dispose() {
    (this.cmbTexture?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
}
const oe = 9600;
const Jr = 140;
const bJ = 3;
const Ya = 0.068;
const lS = 1;
const q0 = 1.35;
const Nr = 12;
const Ur = 9.2;
function calculerCollision() {
  const c = hasardGraine(197201),
    t = () => {
      const at = Math.max(1e-6, c());
      return Math.sqrt(-2 * Math.log(at)) * Math.cos(2 * Math.PI * c());
    };
  let A = -10.6,
    n = -1.1,
    p = 5.3,
    l = 0.84,
    u = 0.08,
    o = -0.08,
    i = 13.2,
    g = 1.4,
    d = -6.5,
    O = -1.06,
    I = -0.1,
    b = 0.1;
  const H = Nr + Ur,
    B = (Nr * l + Ur * O) / H,
    j = (Nr * u + Ur * I) / H,
    T = (Nr * o + Ur * b) / H;
  ((l -= B), (u -= j), (o -= T), (O -= B), (I -= j), (b -= T));
  const W = new Float32Array(oe),
    m = new Float32Array(oe),
    U = new Float32Array(oe),
    V = new Float32Array(oe),
    J = new Float32Array(oe),
    C = new Float32Array(oe),
    y = new Float32Array(oe * 3),
    K = new Float32Array(oe),
    P = new Float32Array(oe),
    M = 5400,
    E = oe - M,
    z = (at, h, tt, kt, f, ct, st, Ct, Bt, v, Zt, Dt, Mt) => {
      const Ft = Math.cos(Zt),
        ft = Math.sin(Zt),
        sA = Math.cos(Dt),
        iA = Math.sin(Dt);
      for (let EA = 0; EA < h; EA++) {
        const Yt = at + EA,
          RA = EA < h * 0.16,
          TA = RA ? Math.pow(c(), 1.8) * (v * 0.25) : 0.45 + Math.pow(c(), 0.78) * (v - 0.45),
          la = c() * Math.PI * 2,
          Na = Math.cos(la) * TA,
          Ua = Math.sin(la) * TA,
          $ = RA ? t() * 0.35 : t() * (0.09 + 0.12 * Math.exp(-TA * 0.4)),
          ya = Math.sqrt((lS * Bt * TA * TA) / Math.pow(TA * TA + q0, 1.5)),
          xA = -Math.sin(la) * ya + t() * (RA ? 0.22 : 0.04),
          MA = Math.cos(la) * ya + t() * (RA ? 0.22 : 0.04),
          Gt = t() * (RA ? 0.18 : 0.025),
          Aa = (qt, ht, bt) => {
            const Tt = qt * sA - ht * iA,
              Jt = qt * iA + ht * sA,
              L = Jt * Ft - bt * ft,
              jt = Jt * ft + bt * Ft;
            return [Tt, L, jt];
          },
          [AA, cA, w] = Aa(Na, $, Ua),
          [G, rt, yt] = Aa(xA, Gt, MA);
        ((W[Yt] = tt + AA),
          (m[Yt] = kt + cA),
          (U[Yt] = f + w),
          (V[Yt] = ct + G),
          (J[Yt] = st + rt),
          (C[Yt] = Ct + yt));
        const dt = borne(TA / v, 0, 1);
        (Mt === "blue"
          ? ((y[Yt * 3] = RA ? 1 : 0.56 + (1 - dt) * 0.4),
            (y[Yt * 3 + 1] = RA ? 0.86 : 0.78 + (1 - dt) * 0.14),
            (y[Yt * 3 + 2] = RA ? 0.62 : 1))
          : ((y[Yt * 3] = RA ? 1 : 0.98 - dt * 0.22),
            (y[Yt * 3 + 1] = RA ? 0.82 : 0.76 + dt * 0.12),
            (y[Yt * 3 + 2] = RA ? 0.52 : 0.62 + dt * 0.35)),
          (K[Yt] = RA ? 1.9 + c() * 1.6 : 1.15 + c() * 1.55));
      }
    };
  (z(0, M, A, n, p, l, u, o, Nr, 6.2, 0.24, 0.18, "blue"),
    z(M, E, i, g, d, O, I, b, Ur, 5.1, -0.34, -0.22, "gold"));
  const R = [],
    Z = [],
    D = new Float32Array(Jr * 3),
    Q = new Float32Array(Jr * 3);
  let nt = 1 / 0,
    et = 35;
  for (let at = 0; at < Jr; at++) {
    const h = new Float32Array(oe * 3),
      tt = new Float32Array(oe);
    for (let f = 0; f < oe; f++)
      ((h[f * 3] = W[f]), (h[f * 3 + 1] = m[f]), (h[f * 3 + 2] = U[f]), (tt[f] = P[f]));
    (R.push(h),
      Z.push(tt),
      (D[at * 3] = A),
      (D[at * 3 + 1] = n),
      (D[at * 3 + 2] = p),
      (Q[at * 3] = i),
      (Q[at * 3 + 1] = g),
      (Q[at * 3 + 2] = d));
    const kt = Math.hypot(i - A, g - n, d - p);
    kt < nt && at < Jr * 0.65 && ((nt = kt), (et = at));
    for (let f = 0; f < bJ; f++) {
      const ct = i - A,
        st = g - n,
        Ct = d - p,
        Bt = ct * ct + st * st + Ct * Ct + q0 * 2.2,
        v = 1 / (Bt * Math.sqrt(Bt)),
        Zt = lS * Ur * v,
        Dt = lS * Nr * v,
        Mt = Math.sqrt(Bt),
        Ft = Mt < 13 ? 0.016 * Math.exp(-Mt * 0.16) : 0,
        ft = l - O,
        sA = u - I,
        iA = o - b;
      ((l += (ct * Zt - ft * Ft) * Ya),
        (u += (st * Zt - sA * Ft) * Ya),
        (o += (Ct * Zt - iA * Ft) * Ya),
        (O += (-ct * Dt + ft * Ft) * Ya),
        (I += (-st * Dt + sA * Ft) * Ya),
        (b += (-Ct * Dt + iA * Ft) * Ya),
        (A += l * Ya),
        (n += u * Ya),
        (p += o * Ya),
        (i += O * Ya),
        (g += I * Ya),
        (d += b * Ya));
      const EA = borne(1 - (Mt - 4) / 14, 0, 1);
      for (let Yt = 0; Yt < oe; Yt++) {
        const RA = W[Yt],
          TA = m[Yt],
          la = U[Yt],
          Na = A - RA,
          Ua = n - TA,
          $ = p - la,
          ya = Na * Na + Ua * Ua + $ * $ + q0,
          xA = (lS * Nr) / (ya * Math.sqrt(ya)),
          MA = i - RA,
          Gt = g - TA,
          Aa = d - la,
          AA = MA * MA + Gt * Gt + Aa * Aa + q0,
          cA = (lS * Ur) / (AA * Math.sqrt(AA)),
          w = Na * xA + MA * cA,
          G = Ua * xA + Gt * cA,
          rt = $ * xA + Aa * cA;
        ((V[Yt] += w * Ya),
          (J[Yt] += G * Ya),
          (C[Yt] += rt * Ya),
          (W[Yt] = RA + V[Yt] * Ya),
          (m[Yt] = TA + J[Yt] * Ya),
          (U[Yt] = la + C[Yt] * Ya));
        const yt = Math.min(xA, cA) / (Math.max(xA, cA) + 1e-4),
          dt = EA * yt * 1.4;
        P[Yt] = Math.max(0, Math.min(1, P[Yt] * 0.988 + dt * 0.065));
      }
    }
  }
  return { frames: R, bursts: Z, core1: D, core2: Q, baseColors: y, sizes: K, pericenterFrame: et };
}
const SOURCE_TRAVAILLEUR_COLLISION = `(function(){"use strict";function Pt(l){let a=l>>>0;return function(){a|=0,a=a+1831565813|0;let n=Math.imul(a^a>>>15,1|a);return n=n+Math.imul(n^n>>>7,61|n)^n,((n^n>>>14)>>>0)/4294967296}}function vt(l,a,n){return Math.max(a,Math.min(n,l))}const r=9600,W=140,Ct=3,s=.068,k=1,Y=1.35,y=12,u=9.2;function Nt(){const l=Pt(197201),a=()=>{const e=Math.max(1e-6,l());return Math.sqrt(-2*Math.log(e))*Math.cos(2*Math.PI*l())};let n=-10.6,A=-1.1,F=5.3,d=.84,w=.08,S=-.08,b=13.2,q=1.4,T=-6.5,_=-1.06,g=-.1,E=.1;const et=y+u,pt=(y*d+u*_)/et,zt=(y*w+u*g)/et,At=(y*S+u*E)/et;d-=pt,w-=zt,S-=At,_-=pt,g-=zt,E-=At;const $=new Float32Array(r),tt=new Float32Array(r),st=new Float32Array(r),lt=new Float32Array(r),it=new Float32Array(r),Mt=new Float32Array(r),f=new Float32Array(r*3),Ft=new Float32Array(r),ht=new Float32Array(r),yt=5400,Rt=r-yt,dt=(e,m,ct,rt,c,P,C,N,B,R,I,D,G)=>{const M=Math.cos(I),O=Math.sin(I),Q=Math.cos(D),X=Math.sin(D);for(let U=0;U<m;U++){const t=e+U,o=U<m*.16,i=o?Math.pow(l(),1.8)*(R*.25):.45+Math.pow(l(),.78)*(R-.45),h=l()*Math.PI*2,Z=Math.cos(h)*i,j=Math.sin(h)*i,H=o?a()*.35:a()*(.09+.12*Math.exp(-i*.4)),J=Math.sqrt(k*B*i*i/Math.pow(i*i+Y,1.5)),v=-Math.sin(h)*J+a()*(o?.22:.04),K=Math.cos(h)*J+a()*(o?.22:.04),L=a()*(o?.18:.025),V=(Tt,_t,gt)=>{const It=Tt*Q-_t*X,Et=Tt*X+_t*Q,Dt=Et*M-gt*O,Ut=Et*O+gt*M;return[It,Dt,Ut]},[at,p,ut]=V(Z,H,j),[xt,ft,mt]=V(v,L,K);$[t]=ct+at,tt[t]=rt+p,st[t]=c+ut,lt[t]=P+xt,it[t]=C+ft,Mt[t]=N+mt;const z=vt(i/R,0,1);G==="blue"?(f[t*3]=o?1:.56+(1-z)*.4,f[t*3+1]=o?.86:.78+(1-z)*.14,f[t*3+2]=o?.62:1):(f[t*3]=o?1:.98-z*.22,f[t*3+1]=o?.82:.76+z*.12,f[t*3+2]=o?.52:.62+z*.35),Ft[t]=o?1.9+l()*1.6:1.15+l()*1.55}};dt(0,yt,n,A,F,d,w,S,y,6.2,.24,.18,"blue"),dt(yt,Rt,b,q,T,_,g,E,u,5.1,-.34,-.22,"gold");const wt=[],St=[],nt=new Float32Array(W*3),ot=new Float32Array(W*3);let bt=1/0,qt=35;for(let e=0;e<W;e++){const m=new Float32Array(r*3),ct=new Float32Array(r);for(let c=0;c<r;c++)m[c*3]=$[c],m[c*3+1]=tt[c],m[c*3+2]=st[c],ct[c]=ht[c];wt.push(m),St.push(ct),nt[e*3]=n,nt[e*3+1]=A,nt[e*3+2]=F,ot[e*3]=b,ot[e*3+1]=q,ot[e*3+2]=T;const rt=Math.hypot(b-n,q-A,T-F);rt<bt&&e<W*.65&&(bt=rt,qt=e);for(let c=0;c<Ct;c++){const P=b-n,C=q-A,N=T-F,B=P*P+C*C+N*N+Y*2.2,R=1/(B*Math.sqrt(B)),I=k*u*R,D=k*y*R,G=Math.sqrt(B),M=G<13?.016*Math.exp(-G*.16):0,O=d-_,Q=w-g,X=S-E;d+=(P*I-O*M)*s,w+=(C*I-Q*M)*s,S+=(N*I-X*M)*s,_+=(-P*D+O*M)*s,g+=(-C*D+Q*M)*s,E+=(-N*D+X*M)*s,n+=d*s,A+=w*s,F+=S*s,b+=_*s,q+=g*s,T+=E*s;const U=vt(1-(G-4)/14,0,1);for(let t=0;t<r;t++){const o=$[t],i=tt[t],h=st[t],Z=n-o,j=A-i,H=F-h,J=Z*Z+j*j+H*H+Y,v=k*y/(J*Math.sqrt(J)),K=b-o,L=q-i,V=T-h,at=K*K+L*L+V*V+Y,p=k*u/(at*Math.sqrt(at)),ut=Z*v+K*p,xt=j*v+L*p,ft=H*v+V*p;lt[t]+=ut*s,it[t]+=xt*s,Mt[t]+=ft*s,$[t]=o+lt[t]*s,tt[t]=i+it[t]*s,st[t]=h+Mt[t]*s;const mt=Math.min(v,p)/(Math.max(v,p)+1e-4),z=U*mt*1.4;ht[t]=Math.max(0,Math.min(1,ht[t]*.988+z*.065))}}}return{frames:wt,bursts:St,core1:nt,core2:ot,baseColors:f,sizes:Ft,pericenterFrame:qt}}const x=Nt();self.postMessage(x,{transfer:[...x.frames,...x.bursts,x.core1,x.core2,x.baseColors,x.sizes].map(l=>l.buffer)})})();
`;
const BLOB_TRAVAILLEUR_COLLISION =
  typeof self < "u" &&
  self.Blob &&
  new Blob(
    ["(self.URL || self.webkitURL).revokeObjectURL(self.location.href);", SOURCE_TRAVAILLEUR_COLLISION],
    { type: "text/javascript;charset=utf-8" },
  );
function TravailleurCollision(c) {
  let t;
  try {
    if (
      ((t =
        BLOB_TRAVAILLEUR_COLLISION &&
        (self.URL || self.webkitURL).createObjectURL(BLOB_TRAVAILLEUR_COLLISION)),
      !t)
    )
      throw "";
    const A = new Worker(t, { name: c?.name });
    return (
      A.addEventListener("error", () => {
        (self.URL || self.webkitURL).revokeObjectURL(t);
      }),
      A
    );
  } catch {
    return new Worker(
      "data:text/javascript;charset=utf-8," + encodeURIComponent(SOURCE_TRAVAILLEUR_COLLISION),
      { name: c?.name },
    );
  }
}
let collisionPrete = null;
let travailleurCollision;
function lancerCalculCollision() {
  if (!collisionPrete && !travailleurCollision)
    try {
      ((travailleurCollision = new TravailleurCollision()),
        (travailleurCollision.onmessage = ({ data: c }) => {
          ((collisionPrete = c), travailleurCollision.terminate(), (travailleurCollision = null));
        }),
        (travailleurCollision.onerror = () => {
          (travailleurCollision?.terminate(), (travailleurCollision = null));
        }));
    } catch {}
}
let SceneCollision = class {
  dprMultiplier = 1;
  scene;
  camera;
  sim;
  starGeom;
  starMat;
  posAttr;
  burstAttr;
  coreGlow1;
  coreGlow2;
  coreTex;
  bgStars;
  progress = 0.22;
  playing = true;
  speed = 1;
  targetAzimuth = 0.35;
  currentAzimuth = 0.35;
  targetElevation = 0.88;
  currentElevation = 0.88;
  targetDist = 32;
  currentDist = 32;
  userInteracted = false;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(44, A / n, 0.1, 500)),
      (this.sim = collisionPrete ?? calculerCollision()),
      (collisionPrete = null),
      (this.starGeom = new THREE.BufferGeometry()));
    const p = new Float32Array(this.sim.frames[0]),
      l = new Float32Array(this.sim.bursts[0]);
    ((this.posAttr = new THREE.BufferAttribute(p, 3)),
      (this.burstAttr = new THREE.BufferAttribute(l, 1)),
      this.starGeom.setAttribute("position", this.posAttr),
      this.starGeom.setAttribute("aColor", new THREE.BufferAttribute(this.sim.baseColors, 3)),
      this.starGeom.setAttribute("aSize", new THREE.BufferAttribute(this.sim.sizes, 1)),
      this.starGeom.setAttribute("aBurst", this.burstAttr),
      (this.starMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) } },
        vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aBurst;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = max(6.0, -mvPos.z);

          // Blend base stellar color toward magenta-pink H-II starburst where tidal compression occurs
          vec3 starburstCol = vec3(1.0, 0.38, 0.72);
          vColor = mix(aColor*mix(vec3(.33,.66,1.),vec3(1.,.51,.24),step(4800.,float(gl_VertexID))), starburstCol, aBurst * 0.78);
          vAlpha = clamp(42.0 / (dist + 12.0), 0.32, 0.94) * (0.76 + aBurst * 0.35);

          float s = aSize * (1.0 + aBurst * 0.85);
          float veil=step(.74,fract(aSize*1122.));
          gl_PointSize = clamp(s * uPixelRatio * (52.0 / dist)*(1.+veil*4.8), 1.35, 40.0);
          vAlpha*=1.-veil*.931;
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
          float core = exp(-r2 * 26.0);
          float halo = exp(-r2 * 7.0) * 0.45;
          gl_FragColor = vec4(vColor * (0.95 + core * 0.6), (core + halo) * vAlpha * 0.47);
        }
      `,
      })));
    const u = new THREE.Points(this.starGeom, this.starMat);
    this.scene.add(u);
    const o = (d, O) => {
      const I = new THREE.BufferGeometry();
      I.setAttribute("position", new THREE.BufferAttribute(d, 3));
      const b = new THREE.LineBasicMaterial({
        color: O,
        transparent: true,
        opacity: 0.04,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      return new THREE.Line(I, b);
    };
    (this.scene.add(o(this.sim.core1, 8246268)),
      this.scene.add(o(this.sim.core2, 16498468)),
      (this.coreTex = this.createNucleusGlowTexture()));
    const i = new THREE.SpriteMaterial({
        map: this.coreTex,
        color: 14412542,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      g = new THREE.SpriteMaterial({
        map: this.coreTex,
        color: 16639626,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    ((this.coreGlow1 = new THREE.Sprite(i)),
      this.coreGlow1.scale.set(5.4, 5.4, 1),
      (this.coreGlow2 = new THREE.Sprite(g)),
      this.coreGlow2.scale.set(4.5, 4.5, 1),
      this.scene.add(this.coreGlow1, this.coreGlow2),
      (this.bgStars = this.buildBackgroundStars()),
      this.scene.add(this.bgStars),
      this.sampleFrame(this.progress));
  }
  createNucleusGlowTexture() {
    const t = document.createElement("canvas");
    ((t.width = 128), (t.height = 128));
    const A = t.getContext("2d"),
      n = A.createRadialGradient(64, 64, 0, 64, 64, 64);
    (n.addColorStop(0, "rgba(255,255,255,1)"),
      n.addColorStop(0.18, "rgba(255,245,225,0.72)"),
      n.addColorStop(0.45, "rgba(255,220,180,0.2)"),
      n.addColorStop(1, "rgba(0,0,0,0)"),
      (A.fillStyle = n),
      A.fillRect(0, 0, 128, 128));
    const p = new THREE.CanvasTexture(t);
    return ((p.needsUpdate = true), p);
  }
  buildBackgroundStars() {
    const t = hasardGraine(88312),
      A = 1400,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let u = 0; u < A; u++) {
      const o = 130 + t() * 170,
        i = t() * 2 - 1,
        g = t() * Math.PI * 2,
        d = Math.sqrt(1 - i * i);
      ((n[u * 3] = o * d * Math.cos(g)), (n[u * 3 + 1] = o * i), (n[u * 3 + 2] = o * d * Math.sin(g)));
      const O = 0.35 + t() * 0.5;
      ((p[u * 3] = O), (p[u * 3 + 1] = O * 0.96), (p[u * 3 + 2] = O * 1.05));
    }
    const l = new THREE.BufferGeometry();
    return (
      l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)),
      new THREE.Points(
        l,
        new MateriauPointsEtoiles({
          size: 0.55,
          vertexColors: true,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      )
    );
  }
  sampleFrame(t) {
    const A = borne(t, 0, 1) * (Jr - 1),
      n = Math.floor(A),
      p = Math.min(Jr - 1, n + 1),
      l = A - n,
      u = this.sim.frames[n],
      o = this.sim.frames[p],
      i = this.sim.bursts[n],
      g = this.sim.bursts[p],
      d = this.posAttr.array,
      O = this.burstAttr.array;
    for (let H = 0; H < oe * 3; H++) d[H] = u[H] + (o[H] - u[H]) * l;
    for (let H = 0; H < oe; H++) O[H] = i[H] + (g[H] - i[H]) * l;
    ((this.posAttr.needsUpdate = true), (this.burstAttr.needsUpdate = true));
    const I = this.sim.core1,
      b = this.sim.core2;
    (this.coreGlow1.position.set(
      I[n * 3] + (I[p * 3] - I[n * 3]) * l,
      I[n * 3 + 1] + (I[p * 3 + 1] - I[n * 3 + 1]) * l,
      I[n * 3 + 2] + (I[p * 3 + 2] - I[n * 3 + 2]) * l,
    ),
      this.coreGlow2.position.set(
        b[n * 3] + (b[p * 3] - b[n * 3]) * l,
        b[n * 3 + 1] + (b[p * 3 + 1] - b[n * 3 + 1]) * l,
        b[n * 3 + 2] + (b[p * 3 + 2] - b[n * 3 + 2]) * l,
      ));
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.0055),
      (this.targetElevation = borne(this.targetElevation + A * 0.0055, -1.42, 1.42)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDist = borne(this.targetDist * (1 - t * 0.45), 16, 82)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "progress" && typeof A == "number"
      ? ((this.progress = borne(A, 0, 1)), this.sampleFrame(this.progress))
      : t === "playing" && typeof A == "boolean"
        ? (this.playing = A)
        : t === "speed" && typeof A == "number" && (this.speed = A);
  }
  update(t, A, n) {
    (this.playing &&
      ((this.progress += (t / 24) * this.speed),
      this.progress > 1 && (this.progress -= 1),
      this.progress < 0 && (this.progress += 1),
      this.sampleFrame(this.progress)),
      this.userInteracted ? (this.targetAzimuth += t * 0.018) : (this.targetAzimuth += t * 0.075),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 6, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 6, t)),
      (this.currentDist = amortir(this.currentDist, this.targetDist, 6, t)));
    const p = (this.coreGlow1.position.x + this.coreGlow2.position.x) * 0.5,
      l = (this.coreGlow1.position.y + this.coreGlow2.position.y) * 0.5,
      u = (this.coreGlow1.position.z + this.coreGlow2.position.z) * 0.5,
      o = this.coreGlow1.position.distanceTo(this.coreGlow2.position),
      i = (this.currentDist * (0.53 + Math.min(1.4, o / 29))) / Math.min(1, this.camera.aspect * 0.8),
      g = Math.cos(this.currentElevation);
    (this.camera.position.set(
      p + Math.sin(this.currentAzimuth) * g * i,
      l + Math.sin(this.currentElevation) * i,
      u + Math.cos(this.currentAzimuth) * g * i,
    ),
      this.camera.lookAt(p, l, u),
      (this.starMat.uniforms.uPixelRatio.value = n.domElement.height / 680),
      n.render(this.scene, this.camera));
  }
  getTelemetry() {
    const t = this.sim.pericenterFrame / (Jr - 1),
      A = Math.round((this.progress - t) * 760),
      n = this.coreGlow1.position.distanceTo(this.coreGlow2.position),
      p = Math.round(n * 3.8);
    let l = "Approche gravitationnelle";
    return (
      A > -35 && A < 45
        ? (l = "Premier péricentre — Choc de marée")
        : A >= 45 && A < 260
          ? (l = "Pont & queues de marée (Toomre)")
          : A >= 260 && A < 440
            ? (l = "Ralentissement & flambée d’étoiles")
            : A >= 440 && (l = "Second rapprochement & fusion"),
      {
        collision: {
          progress: this.progress,
          timeMyr: A,
          playing: this.playing,
          speed: this.speed,
          phaseLabel: l,
          separationKpc: p,
        },
      }
    );
  }
  dispose() {
    (this.coreTex?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
};
const fp = [
  {
    name: "Andromède (M31)",
    kind: "galaxie",
    ra: 10.68,
    dec: 41.27,
    d: 0.78,
    radius: 0.09,
    labelFrom: 0.1,
    note: "Grande spirale voisine, ~0,78 Mpc",
  },
  {
    name: "Triangle (M33)",
    kind: "galaxie",
    ra: 23.46,
    dec: 30.66,
    d: 0.84,
    radius: 0.04,
    labelFrom: 0.1,
    note: "Spirale du Groupe local",
  },
  {
    name: "Grand Nuage de Magellan",
    kind: "galaxie",
    ra: 80.89,
    dec: -69.76,
    d: 0.05,
    radius: 0.01,
    labelFrom: 0.02,
    note: "Galaxie satellite irrégulière",
  },
  {
    name: "Centaure A",
    kind: "galaxie",
    ra: 201.37,
    dec: -43.02,
    d: 3.8,
    radius: 0.03,
    labelFrom: 0.5,
    note: "Galaxie elliptique active",
  },
  {
    name: "M81",
    kind: "galaxie",
    ra: 148.89,
    dec: 69.07,
    d: 3.6,
    radius: 0.03,
    labelFrom: 0.5,
    note: "Spirale de Bode",
  },
  {
    name: "Groupe local (centre)",
    kind: "groupe",
    ra: 0,
    dec: 0,
    d: 0,
    radius: 1.2,
    labelFrom: 0.5,
    note: "Voie lactée, Andromède, M33 et leurs compagnes",
  },
  {
    name: "Amas de la Vierge",
    kind: "amas",
    ra: 187.7,
    dec: 12.39,
    d: 16.5,
    radius: 2.5,
    labelFrom: 5,
    note: "Amas dense riche de galaxies elliptiques",
  },
  {
    name: "Amas du Fourneau",
    kind: "amas",
    ra: 54.62,
    dec: -35.45,
    d: 19,
    radius: 2.2,
    labelFrom: 6,
    note: "Amas dans l'hémisphère sud",
  },
  {
    name: "Amas de Centaure",
    kind: "amas",
    ra: 192.2,
    dec: -41.3,
    d: 45,
    radius: 3,
    labelFrom: 12,
    note: "Amas massif, proche du Grand Attracteur",
  },
  {
    name: "Grand Attracteur",
    kind: "zone",
    ra: 228,
    dec: -43,
    d: 70,
    radius: 10,
    labelFrom: 20,
    note: "Zone de convergence des vitesses, reconstituée",
  },
  {
    name: "Amas de Persée",
    kind: "amas",
    ra: 49.95,
    dec: 41.51,
    d: 73,
    radius: 3.5,
    labelFrom: 20,
    note: "Amas très massif, gaz chaud",
  },
  {
    name: "Amas de Coma",
    kind: "amas",
    ra: 194.95,
    dec: 27.98,
    d: 100,
    radius: 4,
    labelFrom: 25,
    note: "Amas de la Chevelure de Bérénice",
  },
  {
    name: "Superamas de Shapley",
    kind: "superamas",
    ra: 201,
    dec: -31,
    d: 190,
    radius: 25,
    labelFrom: 50,
    note: "Concentration massive de galaxies, position approximative",
  },
  {
    name: "Vide de Boötes",
    kind: "vide",
    ra: 217.5,
    dec: 34.2,
    d: 200,
    radius: 22,
    labelFrom: 60,
    note: "Région presque vide de galaxies, diamètre ~40 Mpc",
  },
];
function zp(c) {
  const t = (c.ra * Math.PI) / 180,
    A = (c.dec * Math.PI) / 180;
  return [c.d * Math.cos(A) * Math.cos(t), c.d * Math.cos(A) * Math.sin(t), c.d * Math.sin(A)];
}
const Uk = {
  SDSS: { label: "SDSS (empreinte schématique)", color: [0.45, 0.85, 1] },
  "2dF": { label: "2dFGRS (empreinte schématique)", color: [1, 0.72, 0.35] },
  reconstitue: { label: "Zone reconstituée (hors relevé)", color: [0.6, 0.5, 0.95] },
  local: { label: "Voisinage local (catalogue embarqué)", color: [1, 1, 1] },
};
function dT(c, t) {
  return t > -5 && c > 120 && c < 260 ? "SDSS" : t < -10 && (c > 300 || c < 60) ? "2dF" : "reconstitue";
}
function qV(c = 42) {
  const t = hasardGraine2(c),
    A = ["SDSS", "2dF", "reconstitue", "local"],
    n = (I) => A.indexOf(I),
    p = [
      ...fp.filter((I) => I.kind === "vide").map((I) => ({ center: zp(I), radius: I.radius, name: I.name })),
    ];
  for (let I = 0; I < 9; I++) {
    const b = [gaussien(t), gaussien(t), gaussien(t)],
      H = Math.hypot(b[0], b[1], b[2]) || 1,
      B = 40 + t() * 160;
    p.push({ center: [(b[0] / H) * B, (b[1] / H) * B, (b[2] / H) * B], radius: 12 + t() * 14 });
  }
  const l = (I, b, H) =>
      p.some(
        (B) => (I - B.center[0]) ** 2 + (b - B.center[1]) ** 2 + (H - B.center[2]) ** 2 < B.radius * B.radius,
      ),
    u = [],
    o = [],
    i = [],
    g = (I, b, H, B, j, T = 1) => {
      if (l(I, b, H)) return;
      u.push(I, b, H);
      const W = dT(B, j),
        m = Uk[W].color;
      (o.push(m[0] * T, m[1] * T, m[2] * T), i.push(n(W)));
    },
    d = (I, b, H) => {
      const B = Math.hypot(I, b, H) || 1e-6,
        j = (Math.asin(H / B) * 180) / Math.PI;
      let T = (Math.atan2(b, I) * 180) / Math.PI;
      return (T < 0 && (T += 360), { ra: T, dec: j });
    },
    O = fp
      .filter((I) => I.kind !== "vide" && I.name !== "Groupe local (centre)")
      .map((I) => ({ a: I, p: zp(I) }));
  for (const { a: I, p: b } of O) {
    const H = I.kind === "superamas" ? 500 : I.kind === "amas" ? 260 : 140,
      B = I.kind === "superamas" ? 14 : Math.max(1.2, I.radius * 0.45);
    for (let j = 0; j < H; j++) {
      const T = b[0] + gaussien(t) * B,
        W = b[1] + gaussien(t) * B,
        m = b[2] + gaussien(t) * B,
        { ra: U, dec: V } = d(T, W, m);
      g(T, W, m, U, V);
    }
  }
  for (let I = 0; I < O.length; I++) {
    const b = O[I].p,
      H = O.map((B, j) => ({ j, d: Math.hypot(B.p[0] - b[0], B.p[1] - b[1], B.p[2] - b[2]) }))
        .filter((B) => B.j !== I)
        .sort((B, j) => B.d - j.d)
        .slice(0, 2);
    for (const B of H) {
      const j = O[B.j].p,
        T = B.d,
        W = Math.max(40, Math.round(T * 4));
      for (let m = 0; m < W; m++) {
        const U = t(),
          V = 3.2,
          J = b[0] + (j[0] - b[0]) * U + gaussien(t) * V,
          C = b[1] + (j[1] - b[1]) * U + gaussien(t) * V,
          y = b[2] + (j[2] - b[2]) * U + gaussien(t) * V,
          { ra: K, dec: P } = d(J, C, y);
        g(J, C, y, K, P, 0.8);
      }
    }
  }
  for (let I = 0; I < 1400; I++) {
    const b = t(),
      H = 260 * Math.cbrt(b),
      B = t() * Math.PI * 2,
      j = 2 * t() - 1,
      T = Math.sqrt(1 - j * j),
      W = H < 40 ? 0.35 : 1,
      m = H * T * Math.cos(B),
      U = H * T * Math.sin(B),
      V = H * j * W,
      { ra: J, dec: C } = d(m, U, V);
    g(m, U, V, J, C, 0.45);
  }
  for (let I = 0; I < 500; I++) {
    const b = t() * Math.PI * 2,
      H = Math.sqrt(t()) * 8,
      B = H * Math.cos(b),
      j = H * Math.sin(b),
      T = gaussien(t) * 0.6;
    (u.push(B, j, T), o.push(1, 1, 1), i.push(n("local")));
  }
  return {
    pos: new Float32Array(u),
    color: new Float32Array(o),
    survey: new Uint8Array(i),
    keys: A,
    voids: p,
  };
}
const oS = -2.6;
const D0 = 4.1;
const DV = 14e3;
const q2 = 55;
const MV = `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const QV = `
uniform float uOpacity;
varying vec3 vDir;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float t = fbm(d * 3.5) * 0.8 + fbm(d * 9.0 + 7.0) * 0.35;
  vec3 c1 = vec3(0.03, 0.06, 0.32);
  vec3 c2 = vec3(0.12, 0.42, 0.92);
  vec3 c3 = vec3(0.95, 0.92, 0.78);
  vec3 c4 = vec3(0.92, 0.38, 0.14);
  vec3 col = mix(c1, c2, smoothstep(0.25, 0.5, t));
  col = mix(col, c3, smoothstep(0.52, 0.62, t));
  col = mix(col, c4, smoothstep(0.7, 0.86, t));
  gl_FragColor = vec4(col * uOpacity, uOpacity);
}`;
class OptiqueReleves {
  id = "univers";
  number = 1;
  title = "L'Univers observable";
  subtitle = "Du voisinage de la Voie lactée au fond diffus cosmologique";
  gestures =
    "Glisse : tourner · Pince : changer d'échelle · Maintiens immobile : s'éloigner · Touche un libellé : s'y rendre";
  nature =
    "Observation : positions approximatives de structures réelles (littérature générale). Reconstitution : filaments et vides procéduraux. Mise en scène : carte du fond diffus simulée.";
  options = [
    { type: "toggle", key: "surveys", label: "Couleurs des relevés", value: true },
    { type: "toggle", key: "voids", label: "Vides et zones reconstituées", value: true },
    { type: "toggle", key: "labels", label: "Libellés", value: true },
    { type: "toggle", key: "tour", label: "Voyage automatique", value: false },
  ];
  actions = [
    { id: "mw", label: "Voie lactée" },
    { id: "cosmos", label: "Vue cosmique" },
  ];
  renderer;
  cmb;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(q2, 1, 1e-6, 1e5);
  disposables = [];
  overlays = [];
  galaxy;
  web;
  webMat;
  webColorAttr;
  webOn;
  webOff;
  local;
  localMat;
  sprites = [];
  voids = [];
  cmbMat;
  cmbLabel;
  legend;
  labels = [];
  logD = Math.log10(105);
  logGoal = Math.log10(105);
  yaw = 0.6;
  pitch = 0.35;
  target = new THREE.Vector3();
  targetGoal = new THREE.Vector3();
  opts = { surveys: true, voids: true, labels: true, tour: false };
  time = 0;
  w = 1;
  h = 1;
  centerName = "Voisinage galactique";
  centerSurvey = "";
  init(t, A) {
    this.renderer = A;
    const n = textureHalo(64);
    (this.disposables.push(n),
      (this.cmbMat = new THREE.ShaderMaterial({
        vertexShader: MV,
        fragmentShader: QV,
        uniforms: { uOpacity: { value: 0 } },
        side: THREE.BackSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })),
      (this.cmb = new THREE.Mesh(new THREE.SphereGeometry(DV, 72, 40), this.cmbMat)),
      (this.cmb.renderOrder = -2),
      this.scene.add(this.cmb),
      (this.galaxy = new bT("spiral", { count: 9e3, pointSize: 0.012, seed: 3 })),
      this.galaxy.object.scale.setScalar(0.015),
      (this.galaxy.object.rotation.x = 0.95),
      (this.galaxy.object.renderOrder = 2),
      this.scene.add(this.galaxy.object),
      this.disposables.push(this.galaxy));
    const p = fp.filter((H) => H.kind === "galaxie"),
      l = new Float32Array(p.length * 3),
      u = new Float32Array(p.length * 3);
    p.forEach((H, B) => {
      const j = zp(H);
      (l.set(j, B * 3), u.set([1, 0.9, 0.7], B * 3));
    });
    const o = new THREE.BufferGeometry();
    (o.setAttribute("position", new THREE.BufferAttribute(l, 3)),
      o.setAttribute("color", new THREE.BufferAttribute(u, 3)),
      (this.localMat = new THREE.PointsMaterial({
        size: 10,
        sizeAttenuation: false,
        map: n,
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })),
      (this.local = new THREE.Points(o, this.localMat)),
      (this.local.renderOrder = 3),
      this.scene.add(this.local),
      this.disposables.push(o, this.localMat));
    const i = qV(42),
      g = new THREE.BufferGeometry();
    (g.setAttribute("position", new THREE.BufferAttribute(i.pos, 3)),
      (this.webOn = i.color),
      (this.webOff = new Float32Array(i.pos.length).fill(0.85)),
      (this.webColorAttr = new THREE.BufferAttribute(this.webOn, 3)),
      g.setAttribute("color", this.webColorAttr),
      (this.webMat = new THREE.PointsMaterial({
        size: 3.85,
        sizeAttenuation: false,
        map: n,
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.9,
      })),
      (this.web = new THREE.Points(g, this.webMat)),
      (this.web.renderOrder = 1),
      this.scene.add(this.web),
      this.disposables.push(g, this.webMat));
    const d = { amas: [1, 0.75, 0.45], superamas: [0.6, 0.8, 1], zone: [0.75, 0.55, 1] };
    for (const H of fp) {
      if (!d[H.kind]) continue;
      const B = new THREE.SpriteMaterial({
          map: n,
          color: new THREE.Color(...d[H.kind]),
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0,
        }),
        j = new THREE.Sprite(B);
      (j.position.set(...zp(H)),
        j.scale.setScalar(H.radius * 5),
        (j.renderOrder = 4),
        this.scene.add(j),
        this.sprites.push({ s: j, anchor: H }),
        this.disposables.push(B));
    }
    for (const H of i.voids) {
      const B = new THREE.MeshBasicMaterial({
          color: 8023295,
          wireframe: true,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
        j = new THREE.Mesh(new THREE.SphereGeometry(H.radius, 22, 12), B);
      (j.position.set(...H.center),
        (j.renderOrder = 2),
        this.scene.add(j),
        this.voids.push({ m: j, mat: B, zone: false }),
        this.disposables.push(j.geometry, B));
    }
    const O = fp.find((H) => H.kind === "zone");
    if (O) {
      const H = new THREE.MeshBasicMaterial({
          color: 13798399,
          wireframe: true,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
        B = new THREE.Mesh(new THREE.SphereGeometry(O.radius, 22, 12), H);
      (B.position.set(...zp(O)),
        this.scene.add(B),
        this.voids.push({ m: B, mat: H, zone: true }),
        this.disposables.push(B.geometry, H));
    }
    const I = [
      ...fp.filter((H) => H.kind !== "vide" && H.name !== "Groupe local (centre)"),
      {
        name: "Voie lactée (ici)",
        kind: "groupe",
        ra: 0,
        dec: 0,
        d: 0,
        radius: 0.02,
        labelFrom: 0.02,
        note: "",
      },
    ];
    for (const H of I) {
      const B = document.createElement("div");
      ((B.textContent = H.name),
        Object.assign(B.style, {
          position: "absolute",
          transform: "translate(-50%, -140%)",
          pointerEvents: "none",
          whiteSpace: "nowrap",
          fontSize: "11px",
          letterSpacing: "0.02em",
          color: "rgba(230,236,255,0.9)",
          textShadow: "0 0 6px rgba(0,0,0,0.9)",
          padding: "2px 6px",
          borderRadius: "6px",
          background: "rgba(4,8,20,0.45)",
          display: "none",
        }),
        t.appendChild(B));
      const j = H.d === 0 ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(...zp(H));
      this.labels.push({
        el: B,
        pos: j,
        from: Math.max(0.01, H.labelFrom),
        radius: H.radius,
        name: H.name,
        sx: 0,
        sy: 0,
        shown: false,
      });
    }
    (this.overlays.push(...this.labels.map((H) => H.el)),
      (this.cmbLabel = document.createElement("div")),
      (this.cmbLabel.textContent =
        "Fond diffus cosmologique · lumière émise ~380 000 ans après le Big Bang · carte simulée"),
      Object.assign(this.cmbLabel.style, {
        position: "absolute",
        right: "12px",
        bottom: "120px",
        maxWidth: "58%",
        textAlign: "right",
        fontSize: "11px",
        color: "rgba(255,240,220,0.85)",
        pointerEvents: "none",
        opacity: "0",
        transition: "opacity .3s",
      }),
      t.appendChild(this.cmbLabel),
      this.overlays.push(this.cmbLabel),
      (this.legend = document.createElement("div")),
      Object.assign(this.legend.style, {
        position: "absolute",
        left: "12px",
        top: "19%",
        maxWidth: "28%",
        fontSize: "11px",
        lineHeight: "1.5",
        color: "rgba(230,236,255,0.9)",
        background: "rgba(4,8,20,0.55)",
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: "10px",
        padding: "8px 10px",
        pointerEvents: "none",
        backdropFilter: "blur(4px)",
      }));
    const b = Object.entries(Uk)
      .map(([, H]) => {
        const [B, j, T] = H.color,
          W = `rgb(${Math.round(B * 255)},${Math.round(j * 255)},${Math.round(T * 255)})`;
        return `<div><span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;background:${W};box-shadow:0 0 6px ${W}"></span>${H.label}</div>`;
      })
      .join("");
    ((this.legend.innerHTML = `${b}<div style="opacity:.6;margin-top:4px">Relevés schématiques · positions approximatives · filaments et vides reconstitués</div>`),
      t.appendChild(this.legend),
      this.overlays.push(this.legend),
      this.resetCamera(),
      (this.logGoal = this.logD));
  }
  resetCamera() {
    (this.target.set(0, 0, 0), this.targetGoal.set(0, 0, 0));
  }
  flyTo(t, A) {
    (this.targetGoal.copy(t), (this.logGoal = borne2(Math.log10(Math.max(0.2, A * 6)), oS, D0)));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    ((this.time += A),
      (this.w = t.width),
      (this.h = t.height),
      (n.dx || n.dy) &&
        ((this.yaw -= n.dx * 0.005), (this.pitch = borne2(this.pitch + n.dy * 0.005, -1.4, 1.4))),
      n.pinch !== 1 && (this.logGoal = borne2(this.logGoal - Math.log10(n.pinch), oS, D0)),
      n.holding &&
        n.holdTime > 0.5 &&
        Math.abs(n.dx) + Math.abs(n.dy) < 2 &&
        (this.logGoal = borne2(this.logGoal + A * 0.7, oS, D0)));
    for (const j of n.taps) {
      const T = this.labels.find((W) => W.shown && Math.hypot(W.sx - j.x, W.sy - j.y) < 34);
      T && this.flyTo(T.pos, T.radius);
    }
    if (this.opts.tour) {
      if (n.pinch === 1) {
        const j = (1 - Math.cos(this.time * 0.09)) / 2;
        this.logGoal = oS + (D0 - oS) * j;
      }
      ((this.yaw += A * 0.025), this.targetGoal.set(0, 0, 0));
    }
    const p = 1 - Math.exp(-A * 3.2);
    ((this.logD += (this.logGoal - this.logD) * p), this.target.lerp(this.targetGoal, p));
    const l = Math.pow(10, this.logD),
      u = new THREE.Vector3(
        Math.cos(this.pitch) * Math.sin(this.yaw),
        Math.sin(this.pitch),
        Math.cos(this.pitch) * Math.cos(this.yaw),
      );
    (this.camera.position.copy(this.target).addScaledVector(u, l),
      this.camera.lookAt(this.target),
      (this.camera.aspect = this.w / this.h),
      (this.camera.near = Math.max(1e-6, l * 0.01)),
      (this.camera.far = Math.max(6e4, l * 6)),
      this.camera.updateProjectionMatrix());
    const o = this.logD,
      i = _e(borne2((o + 1.1) / 0.8, 0, 1)) * (1 - _e(borne2((o - 2.5) / 0.7, 0, 1)));
    ((this.webMat.opacity = 0.65 * i),
      (this.galaxy.object.visible = o < 0.6),
      this.galaxy.setBrightness(1),
      this.galaxy.setPixelScale(l * 180),
      this.galaxy.setTime(this.time, 0.6),
      (this.localMat.opacity = 0.9 * (1 - 0.6 * _e(borne2((o - 0.5) / 1.5, 0, 1)))));
    const g = _e(borne2((o - 2) / 0.9, 0, 1));
    ((this.cmbMat.uniforms.uOpacity.value = g), (this.cmbLabel.style.opacity = String(g > 0.4 ? g : 0)));
    for (const { s: j, anchor: T } of this.sprites) {
      const W = Math.log10(T.labelFrom),
        m = _e(borne2((o - (W - 0.3)) / 0.6, 0, 1)) * (1 - _e(borne2((o - (W + 1.8)) / 0.7, 0, 1)));
      j.material.opacity = (this.opts.surveys ? 0.5 : 0.35) * m * (this.opts.voids ? 1 : 0.6);
    }
    for (const j of this.voids) {
      const T = j.zone ? 0.35 : 0.22;
      j.mat.opacity = this.opts.voids
        ? T * 0.23 * _e(borne2((o - 0.9) / 0.6, 0, 1)) * (1 - _e(borne2((o - 3.4) / 0.4, 0, 1)))
        : 0;
    }
    const d = this.opts.surveys ? this.webOn : this.webOff;
    (this.webColorAttr.array !== d && ((this.webColorAttr.array = d), (this.webColorAttr.needsUpdate = true)),
      (this.legend.style.opacity = this.opts.surveys ? "1" : "0.45"));
    const O = new THREE.Vector3();
    let I = null;
    const b = this.target.length();
    for (const j of this.labels) {
      (O.copy(j.pos).project(this.camera),
        (j.sx = ((O.x + 1) / 2) * this.w),
        (j.sy = ((1 - O.y) / 2) * this.h));
      const T = o >= Math.log10(j.from) - 0.4 && o <= Math.log10(j.from) + 2.3,
        W = O.z < 1 && j.sx > -60 && j.sx < this.w + 60 && j.sy > -30 && j.sy < this.h + 30;
      ((j.shown = this.opts.labels && T && W),
        (j.el.style.display = j.shown ? "block" : "none"),
        j.shown && ((j.el.style.left = `${j.sx}px`), (j.el.style.top = `${j.sy}px`)));
      const m = this.target.distanceTo(j.pos);
      m < Math.max(j.radius * 2.5, 0.2) && (!I || m < I.d) && (I = { name: j.name, d: m, radius: j.radius });
    }
    this.centerName = I ? I.name : b < 1e-6 ? "Voie lactée" : "Espace intergalactique";
    const H = (Math.atan2(this.target.y, this.target.x) * 180) / Math.PI,
      B = (Math.asin(this.target.z / Math.max(1e-9, this.target.length())) * 180) / Math.PI;
    ((this.centerSurvey = Uk[dT(H < 0 ? H + 360 : H, B)].label),
      this.renderer.setClearColor(0, 0),
      this.renderer.render(this.scene, this.camera));
  }
  setOption(t, A) {
    t in this.opts && ((this.opts[t] = !!A), t === "tour" && !A && (this.logGoal = this.logD));
  }
  action(t) {
    t === "mw"
      ? (this.targetGoal.set(0, 0, 0), (this.logGoal = Math.log10(0.05)))
      : t === "cosmos" && (this.targetGoal.set(0, 0, 0), (this.logGoal = Math.log10(1500)));
  }
  status() {
    const t = Math.pow(10, this.logD);
    return [
      { label: "Échelle", value: formatDistance(t) },
      { label: "Champ de vue", value: formatDistance(2 * t * Math.tan((q2 / 2) * (Math.PI / 180))) },
      { label: "Au centre", value: this.centerName },
      { label: "Relevé visé", value: this.centerSurvey || "—" },
    ];
  }
  dispose() {
    for (const t of this.overlays) t.remove();
    ((this.overlays = []), libererObjet(this.scene));
    for (const t of this.disposables) t.dispose();
    ((this.disposables = []), (this.sprites = []), (this.voids = []), (this.labels = []), this.scene.clear());
  }
}
const Mp = 0.004;
class SimulationMarees {
  n;
  pos;
  vel;
  owner;
  core;
  mass = [2, 1.6];
  soft = [0.25, 0.2];
  diskRadius = 3.2;
  friction;
  t = 0;
  accP;
  accC;
  constructor(t) {
    const A = hasardGraine2(t.seed);
    ((this.n = t.particlesPerGalaxy * 2),
      (this.pos = new Float32Array(this.n * 3)),
      (this.vel = new Float32Array(this.n * 3)),
      (this.owner = new Uint8Array(this.n)),
      (this.core = new Float64Array(12)),
      (this.friction = t.friction),
      (this.accP = new Float64Array(this.n * 3)),
      (this.accC = new Float64Array(6)));
    const n = this.mass[0] + this.mass[1],
      p = t.separation,
      l = t.pericentre,
      u = (p + l) / 2,
      o = Math.sqrt(n * (2 / p - 1 / u)),
      i = [p, 0, 0],
      g = [0, o, 0];
    for (let I = 0; I < 2; I++) {
      const b = I === 0 ? -this.mass[1] / n : this.mass[0] / n;
      for (let H = 0; H < 3; H++) ((this.core[I * 6 + H] = b * i[H]), (this.core[I * 6 + 3 + H] = b * g[H]));
    }
    const d = [
        { inc: 0.5, node: 0.3 },
        { inc: 1.25, node: 1.9 },
      ],
      O = t.particlesPerGalaxy;
    for (let I = 0; I < 2; I++) {
      const { inc: b, node: H } = d[I],
        B = [Math.sin(b) * Math.cos(H), Math.sin(b) * Math.sin(H), Math.cos(b)],
        j = [-Math.sin(H), Math.cos(H), 0],
        T = [B[1] * j[2] - B[2] * j[1], B[2] * j[0] - B[0] * j[2], B[0] * j[1] - B[1] * j[0]],
        W = this.mass[I],
        m = this.soft[I];
      for (let U = 0; U < O; U++) {
        const V = I * O + U,
          J = A(),
          C = -0.8 * Math.log(1 - J * (1 - Math.exp(-this.diskRadius / 0.8))) + 0.2,
          y = A() * Math.PI * 2,
          K = Math.cos(y),
          P = Math.sin(y),
          M = Math.sqrt((W * C * C) / Math.pow(C * C + m * m, 1.5)),
          E = gaussien(A) * 0.04;
        for (let z = 0; z < 3; z++)
          ((this.pos[V * 3 + z] = C * K * j[z] + C * P * T[z] + E * B[z] + this.core[I * 6 + z]),
            (this.vel[V * 3 + z] = M * (-P * j[z] + K * T[z]) + this.core[I * 6 + 3 + z]));
        this.owner[V] = I;
      }
    }
    this.computeAcc();
  }
  computeAcc() {
    const t = this.core,
      A = t[0] - t[6],
      n = t[1] - t[7],
      p = t[2] - t[8],
      l = A * A + n * n + p * p + 0.01,
      u = 1 / (l * Math.sqrt(l));
    for (let b = 0; b < 2; b++) {
      const H = 1 - b,
        B = b === 0 ? 1 : -1,
        j = -1 * this.mass[H] * u * B,
        T = t[b * 6 + 3] - t[H * 6 + 3],
        W = t[b * 6 + 4] - t[H * 6 + 4],
        m = t[b * 6 + 5] - t[H * 6 + 5],
        U = T * T + W * W + m * m + 0.25,
        V = (-this.friction * this.mass[H]) / (U * Math.sqrt(U));
      ((this.accC[b * 3] = j * A + V * T - Mp * t[b * 6]),
        (this.accC[b * 3 + 1] = j * n + V * W - Mp * t[b * 6 + 1]),
        (this.accC[b * 3 + 2] = j * p + V * m - Mp * t[b * 6 + 2]));
    }
    const o = this.soft[0] * this.soft[0],
      i = this.soft[1] * this.soft[1],
      g = this.mass[0],
      d = this.mass[1],
      O = this.pos,
      I = this.accP;
    for (let b = 0; b < this.n; b++) {
      const H = b * 3,
        B = O[H],
        j = O[H + 1],
        T = O[H + 2],
        W = B - t[0],
        m = j - t[1],
        U = T - t[2],
        V = W * W + m * m + U * U + o,
        J = (-1 * g) / (V * Math.sqrt(V)),
        C = B - t[6],
        y = j - t[7],
        K = T - t[8],
        P = C * C + y * y + K * K + i,
        M = (-1 * d) / (P * Math.sqrt(P));
      ((I[H] = J * W + M * C - Mp * B),
        (I[H + 1] = J * m + M * y - Mp * j),
        (I[H + 2] = J * U + M * K - Mp * T));
    }
  }
  step(t) {
    const A = t / 2,
      n = this.core,
      p = this.n * 3,
      l = this.vel,
      u = this.pos,
      o = this.accP;
    for (let i = 0; i < p; i++) l[i] += o[i] * A;
    for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) n[i * 6 + 3 + g] += this.accC[i * 3 + g] * A;
    for (let i = 0; i < p; i++) u[i] += l[i] * t;
    for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) n[i * 6 + g] += n[i * 6 + 3 + g] * t;
    this.computeAcc();
    for (let i = 0; i < p; i++) l[i] += o[i] * A;
    for (let i = 0; i < 2; i++) for (let g = 0; g < 3; g++) n[i * 6 + 3 + g] += this.accC[i * 3 + g] * A;
    this.t += t;
  }
  advance(t, A = 0.04, n = 60) {
    const p = t < 0 ? -1 : 1;
    let l = Math.abs(t),
      u = 0;
    for (; l > 1e-9 && u < n;) {
      const o = this.separation(),
        i = Math.min(l, A * Math.min(1, Math.max(0.15, o / 3)));
      (this.step(p * i), (l -= i), u++);
    }
    return u;
  }
  separation() {
    const t = this.core;
    return Math.hypot(t[0] - t[6], t[1] - t[7], t[2] - t[8]);
  }
  escapedCount(t = 5.5) {
    let A = 0;
    const n = this.core;
    for (let p = 0; p < this.n; p++) {
      const l = this.owner[p],
        u = this.pos[p * 3] - n[l * 6],
        o = this.pos[p * 3 + 1] - n[l * 6 + 1],
        i = this.pos[p * 3 + 2] - n[l * 6 + 2];
      Math.hypot(u, o, i) > t && A++;
    }
    return A;
  }
}
const zV = 4200;
const _g = 10;
const LV = 2.4;
const FV = 0.0015;
const $g = new THREE.Color(0.62, 0.86, 1);
const tk = new THREE.Color(1, 0.72, 0.42);
class OptiqueMarees {
  id = "collision";
  number = 3;
  title = "La collision";
  subtitle = "Approche, périastre, ponts et queues de marée, en temps accéléré";
  gestures =
    "Glisse : tourner autour · Pince : zoomer · Maintiens : accélérer le temps · Curseur négatif : remonter la séquence";
  nature =
    "Simulation : restreinte à deux noyaux et à des particules test (type Toomre & Toomre 1972), friction dynamique simplifiée. Mise en scène : couleurs et rendu.";
  options = [
    { type: "range", key: "speed", label: "Temps (négatif = retour)", min: -3, max: 3, step: 0.05, value: 1 },
    { type: "toggle", key: "cores", label: "Noyaux", value: true },
    { type: "toggle", key: "tidal", label: "Matière arrachée", value: true },
  ];
  actions = [
    { id: "restart", label: "Recommencer" },
    { id: "top", label: "Vue de dessus" },
    { id: "side", label: "Vue de côté" },
  ];
  renderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
  sim;
  geom = new THREE.BufferGeometry();
  colors = new Float32Array(0);
  colorAttr;
  posAttr;
  points;
  pointsMat;
  coreSprites = [];
  coreMats = [];
  glow;
  speed = 1;
  speedCur = 1;
  cores = true;
  tidal = true;
  yaw = 0.4;
  pitch = 0.9;
  pitchGoal = 0.9;
  dist = 16;
  distGoal = 16;
  center = new THREE.Vector3();
  prevSep = _g;
  phase = "Approche";
  time = 0;
  init(t, A) {
    ((this.renderer = A),
      (this.glow = textureHalo(64)),
      this.buildSim(),
      (this.pointsMat = new THREE.PointsMaterial({
        size: 0.17,
        sizeAttenuation: true,
        map: this.glow,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.62,
      })),
      (this.points = new THREE.Points(this.geom, this.pointsMat)),
      this.scene.add(this.points));
    for (const [n, p] of [
      [$g, 3.6],
      [tk, 3.6],
    ]) {
      const l = new THREE.SpriteMaterial({
          map: this.glow,
          color: n,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
        u = new THREE.Sprite(l);
      (u.scale.setScalar(p), this.scene.add(u), this.coreSprites.push(u), this.coreMats.push(l));
    }
  }
  buildSim() {
    this.sim = new SimulationMarees({
      particlesPerGalaxy: zV,
      separation: _g,
      pericentre: LV,
      friction: FV,
      seed: 11,
    });
    const t = this.sim.n;
    ((this.colors = new Float32Array(t * 3)),
      this.geom.dispose(),
      (this.geom = new THREE.BufferGeometry()),
      (this.posAttr = new THREE.BufferAttribute(this.sim.pos, 3)),
      this.posAttr.setUsage(THREE.DynamicDrawUsage),
      (this.colorAttr = new THREE.BufferAttribute(this.colors, 3)),
      this.colorAttr.setUsage(THREE.DynamicDrawUsage),
      this.geom.setAttribute("position", this.posAttr),
      this.geom.setAttribute("color", this.colorAttr),
      (this.geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80)),
      this.points && (this.points.geometry = this.geom),
      (this.prevSep = _g),
      (this.phase = "Approche"),
      (this.time = 0));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    ((this.time += A),
      (n.dx || n.dy) &&
        ((this.yaw -= n.dx * 0.005), (this.pitchGoal = borne2(this.pitchGoal + n.dy * 0.005, 0.02, 1.5))),
      n.pinch !== 1 && (this.distGoal = borne2(this.distGoal / n.pinch, 14, 130)));
    const p = n.holding ? (n.holdTime > 0.4 ? 4 : 2) : 1;
    this.speedCur += (this.speed * p - this.speedCur) * (1 - Math.exp(-A * 5));
    const l = borne2(A * this.speedCur * 1, -0.5, 0.5);
    Math.abs(l) > 1e-6 && this.sim.advance(l);
    const u = this.sim.core,
      o = (u[0] * 2 + u[6] * 1.6) / 3.6,
      i = (u[1] * 2 + u[7] * 1.6) / 3.6,
      g = (u[2] * 2 + u[8] * 1.6) / 3.6;
    (this.center.lerp(new THREE.Vector3(o, i, g), 1 - Math.exp(-A * 4)),
      (this.pitch += (this.pitchGoal - this.pitch) * (1 - Math.exp(-A * 3))),
      (this.dist += (this.distGoal - this.dist) * (1 - Math.exp(-A * 3))),
      n.holding || (this.yaw += A * 0.02));
    const d = new THREE.Vector3(
      Math.cos(this.pitch) * Math.sin(this.yaw),
      Math.sin(this.pitch),
      Math.cos(this.pitch) * Math.cos(this.yaw),
    );
    (this.camera.position.copy(this.center).addScaledVector(d, this.dist),
      this.camera.lookAt(this.center),
      (this.camera.aspect = t.width / t.height),
      this.camera.updateProjectionMatrix(),
      this.updateColors(),
      (this.posAttr.needsUpdate = true),
      (this.colorAttr.needsUpdate = true));
    const O = this.coreSprites[0],
      I = this.coreSprites[1];
    (O.position.set(u[0], u[1], u[2]),
      I.position.set(u[6], u[7], u[8]),
      (O.visible = I.visible = this.cores));
    const b = 1 + 0.06 * Math.sin(this.time * 3);
    (O.scale.setScalar(3.4 * b), I.scale.setScalar(3.4 * b));
    const H = this.sim.separation(),
      B = H < this.prevSep;
    ((this.prevSep = H),
      H > 6.5
        ? (this.phase = "Approche")
        : H < 3.2
          ? (this.phase = B ? "Périastre" : "Éloignement après le passage")
          : (this.phase = B ? "Rapprochement" : "Séparation"),
      this.renderer.setClearColor(0, 0),
      this.renderer.render(this.scene, this.camera));
  }
  updateColors() {
    const t = this.sim.n,
      A = this.sim.core,
      n = this.sim.pos,
      p = this.sim.owner;
    for (let l = 0; l < t; l++) {
      const u = p[l],
        o = 1 - u,
        i = n[l * 3],
        g = n[l * 3 + 1],
        d = n[l * 3 + 2],
        O = Math.hypot(i - A[u * 6], g - A[u * 6 + 1], d - A[u * 6 + 2]),
        I = Math.hypot(i - A[o * 6], g - A[o * 6 + 1], d - A[o * 6 + 2]),
        b = this.tidal ? _e(borne2((O - I) / 4 + 0.25, 0, 1)) : 0,
        H = u === 0 ? $g : tk,
        B = u === 0 ? tk : $g,
        j = b * 0.8,
        T = this.tidal ? 0.85 + 0.25 * b : 1;
      ((this.colors[l * 3] = (H.r * (1 - j) + B.r * j) * T),
        (this.colors[l * 3 + 1] = (H.g * (1 - j) + B.g * j) * T),
        (this.colors[l * 3 + 2] = (H.b * (1 - j) + B.b * j) * T));
    }
  }
  setOption(t, A) {
    t === "speed"
      ? (this.speed = Number(A))
      : t === "cores"
        ? (this.cores = !!A)
        : t === "tidal" && (this.tidal = !!A);
  }
  getOption(t) {
    if (t === "speed") return this.speed;
    if (t === "cores") return this.cores;
    if (t === "tidal") return this.tidal;
  }
  action(t) {
    t === "restart"
      ? (this.buildSim(), (this.speed = 1), (this.speedCur = 1), this.center.set(0, 0, 0))
      : t === "top"
        ? (this.pitchGoal = 1.5)
        : t === "side" && (this.pitchGoal = 0.08);
  }
  status() {
    const t = this.sim.separation();
    return [
      { label: "Phase", value: this.phase },
      { label: "Temps simulé", value: `${this.sim.t.toFixed(1)} u.s.` },
      { label: "Distance des noyaux", value: `${t.toFixed(2)} (rayon disque ≈ 3,2)` },
      { label: "Matière arrachée", value: `${this.sim.escapedCount(5.5)} particules` },
    ];
  }
  dispose() {
    (this.geom.dispose(), this.pointsMat.dispose());
    for (const t of this.coreMats) t.dispose();
    (this.glow.dispose(), this.scene.clear(), (this.coreSprites = []), (this.coreMats = []));
  }
}
