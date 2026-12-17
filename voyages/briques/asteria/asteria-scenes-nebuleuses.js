/* Astéria — famille « Nuages et poussières » : la nébuleuse H II (SceneNebuleuse), les volumes sur textures
   (SceneNebuleuseVolume : Orion, Pléiades, Barnard 68, Hélice, Crabe) et l'optique des draperies (OptiqueDraperies). */
let SceneNebuleuse = class {
  dprMultiplier = 1;
  scene;
  camera;
  wispsTex;
  veilTex;
  animatedMats = [];
  targetPanX = 0;
  targetPanY = 0;
  currentPanX = 0;
  currentPanY = 0;
  targetDepth = 0.25;
  currentDepth = 0.25;
  userInteracted = false;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(48, A / n, 0.2, 220)),
      this.camera.position.set(0, 0, 22));
    const p = new THREE.TextureLoader();
    ((this.wispsTex = p.load(IMG_VOILES_NEBULEUSE)),
      (this.wispsTex.colorSpace = THREE.SRGBColorSpace),
      (this.wispsTex.minFilter = THREE.LinearFilter),
      (this.wispsTex.generateMipmaps = false),
      (this.veilTex = p.load(IMG_TRANSITION_VOILE)),
      (this.veilTex.colorSpace = THREE.SRGBColorSpace),
      (this.veilTex.minFilter = THREE.LinearFilter),
      (this.veilTex.generateMipmaps = false),
      this.scene.add(this.buildStarLayer(2200, -44, -24, 52, 0.85, 1101, false)),
      this.addVeilPlane(-21.5, 42, 34, 0, 0.22, new THREE.Vector3(0.45, 0.92, 1.05), 0.78, 1),
      this.addVeilPlane(-15, 34, 28, 2.35, -0.3, new THREE.Vector3(1.05, 0.56, 0.74), 0.62, 2),
      this.scene.add(this.buildStarLayer(850, -17.5, -8.5, 28, 1.15, 2202, false)),
      this.addPillarStratum(-9.8, 28, 28, 0, 0, 0, 0.92, 3),
      this.addPillarStratum(-4.2, 21.5, 21.5, -1.2, -0.4, 0.14, 0.88, 5),
      this.addDarkDustStratum(-1.6, 20, 14, -4.6, -2.2, 1.7, 0.88, 6),
      this.addDarkDustStratum(2.4, 18, 13, 4.9, -2.5, 4.2, 0.86, 8),
      this.addDarkDustStratum(5.2, 16, 11, -3.5, 3.2, 7.9, 0.74, 10),
      this.scene.add(this.buildStarLayer(520, -6.5, 9.5, 22, 1.35, 3303, true)),
      this.addVeilPlane(7.6, 22, 16, -0.42, 0.6, new THREE.Vector3(0.62, 0.96, 1), 0.34, 12));
  }
  addVeilPlane(t, A, n, p, l, u, o, i) {
    const g = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uMap: { value: this.veilTex },
          uTime: { value: 0 },
          uPhase: { value: l },
          uTint: { value: u },
          uOpacity: { value: o },
        },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uPhase;
        uniform vec3 uTint;
        uniform float uOpacity;
        varying vec2 vUv;

        void main() {
          vec2 centered = vUv - 0.5;
          // Gentle organic billowing drift
          vec2 drift = vec2(
            sin(uTime * 0.14 + vUv.y * 3.5 + uPhase) * 0.012,
            cos(uTime * 0.11 + vUv.x * 3.2 + uPhase) * 0.010
          );
          vec3 col = texture2D(uMap, clamp(vUv + drift, 0.0, 1.0)).rgb;

          // Smooth elliptical edge vignette so quad borders never show
          float edge = (1.0-smoothstep(0.18, 0.5, length(centered)));
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 finalCol = pow(col, vec3(1.12)) * uTint * 1.15;
          gl_FragColor = vec4(finalCol, clamp(lum * 1.45, 0.0, 1.0) * edge * uOpacity);
        }
      `,
      }),
      d = new THREE.Mesh(new THREE.PlaneGeometry(A, n), g);
    (d.position.set(0, 0, t),
      (d.rotation.z = p),
      (d.renderOrder = i),
      this.animatedMats.push(g),
      this.scene.add(d));
  }
  addPillarStratum(t, A, n, p, l, u, o, i) {
    const g = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: { uMap: { value: this.wispsTex }, uTime: { value: 0 }, uOpacity: { value: o } },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;

        void main() {
          vec2 c = vUv - 0.5;
          float radial = length(c);
          float vignette = (1.0-smoothstep(0.24, 0.49, radial));
          if (vignette < 0.005) discard;

          vec2 uv = vUv + vec2(sin(uTime * 0.12 + vUv.y * 4.0) * 0.004, cos(uTime * 0.10 + vUv.x * 4.0) * 0.004);
          vec3 tex = texture2D(uMap, clamp(uv, 0.0, 1.0)).rgb;

          float lum = dot(tex, vec3(0.299, 0.587, 0.114));

          // Preserve BOTH luminous ionized rims AND dense dark dust cores inside the central pillars!
          float centralMask = (1.0-smoothstep(0.08, 0.36, radial));
          float darkPillarAlpha = centralMask * (1.0-smoothstep(0.03, 0.18, lum)) * 0.82;
          float brightGasAlpha = smoothstep(0.035, 0.28, lum) * 0.96;

          float alpha = max(brightGasAlpha, darkPillarAlpha) * vignette * uOpacity;

          // Rich HDR-like contrast: deep velvety blacks, crisp golden-rose rim highlights
          vec3 color = pow(tex, vec3(1.06)) * 1.18;
          // Slight golden rim enhancement on bright folds
          float rim = smoothstep(0.32, 0.72, lum);
          color += vec3(0.14, 0.09, 0.04) * rim;

          gl_FragColor = vec4(color, alpha);
        }
      `,
      }),
      d = new THREE.Mesh(new THREE.PlaneGeometry(A, n), g);
    (d.position.set(p, l, t),
      (d.rotation.z = u),
      (d.renderOrder = i),
      this.animatedMats.push(g),
      this.scene.add(d));
  }
  addDarkDustStratum(t, A, n, p, l, u, o, i) {
    const g = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: { uTime: { value: 0 }, uSeed: { value: u }, uOpacity: { value: o } },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c * vec2(1.0, 1.25));
          float mask = (1.0-smoothstep(0.12, 0.48, r));
          if (mask < 0.01) discard;

          vec2 p = vUv * 4.2 + vec2(uSeed, uSeed * 0.7) + vec2(uTime * 0.012, -uTime * 0.008);
          float q = fbm(p);
          float density = fbm(p + vec2(q * 1.4, -q * 1.1)) * mask;

          // Dense opaque dust core + thin sunlit ionization rim around the dust edge!
          float core = smoothstep(0.32, 0.56, density);
          float rimBand = smoothstep(0.24, 0.34, density) * (1.0 - smoothstep(0.34, 0.48, density));

          // Deep soot-umber dark dust + warm backlit amber/cyan rim
          vec3 dustColor = vec3(0.024, 0.018, 0.022);
          vec3 rimColor = mix(vec3(0.88, 0.55, 0.28), vec3(0.35, 0.78, 0.92), smoothstep(0.2, 0.8, vUv.y));

          vec3 col = dustColor + rimColor * rimBand * 0.85;
          float alpha = clamp(core * 0.94 + rimBand * 0.52, 0.0, 1.0) * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      }),
      d = new THREE.Mesh(new THREE.PlaneGeometry(A, n), g);
    (d.position.set(p, l, t), (d.renderOrder = i), this.animatedMats.push(g), this.scene.add(d));
  }
  buildStarLayer(t, A, n, p, l, u, o) {
    const i = hasardGraine(u),
      g = new Float32Array(t * 3),
      d = new Float32Array(t * 3),
      O = new Float32Array(t),
      I = new Float32Array(t);
    for (let j = 0; j < t; j++) {
      ((g[j * 3] = (i() - 0.5) * p),
        (g[j * 3 + 1] = (i() - 0.5) * p * 0.75),
        (g[j * 3 + 2] = A + i() * (n - A)));
      const T = i();
      let W = 1,
        m = 1,
        U = 1;
      T < 0.35
        ? ((W = 0.68), (m = 0.86), (U = 1))
        : T < 0.72
          ? ((W = 0.98), (m = 0.97), (U = 1))
          : ((W = 1), (m = 0.78), (U = 0.52));
      const V = 0.45 + Math.pow(i(), 2.4) * 0.75;
      ((d[j * 3] = W * V), (d[j * 3 + 1] = m * V), (d[j * 3 + 2] = U * V));
      const J = o && i() < 0.032;
      ((O[j] = J ? (6.5 + i() * 5) * l : (0.9 + Math.pow(i(), 2.8) * 2.8) * l), (I[j] = J ? 1 : 0));
    }
    const b = new THREE.BufferGeometry();
    (b.setAttribute("position", new THREE.BufferAttribute(g, 3)),
      b.setAttribute("aColor", new THREE.BufferAttribute(d, 3)),
      b.setAttribute("aSize", new THREE.BufferAttribute(O, 1)),
      b.setAttribute("aSpike", new THREE.BufferAttribute(I, 1)));
    const H = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }, uTime: { value: 0 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSpike;
        uniform float uPixelRatio;
        uniform float uTime;
        varying vec3 vColor;
        varying float vSpike;
        varying float vAlpha;

        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.5, -mvPos.z);
          float twinkle = 0.94 + 0.06 * sin(uTime * 2.1 + position.x * 3.0 + position.y * 5.0);
          vColor = aColor * twinkle;
          vSpike = aSpike;
          // Fade softly if camera passes right next to a foreground star
          vAlpha = smoothstep(1.2, 4.5, dist);
          gl_PointSize = clamp(aSize * uPixelRatio * (22.0 / dist), 1.3, 46.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vSpike;
        varying float vAlpha;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv);
          if (r > 0.5) discard;
          float core = exp(-r * r * 68.0);
          float halo = exp(-r * r * 14.0) * 0.42;

          // Crisp 4-point telescope diffraction spikes for brightest ionizing OB stars
          float spike = 0.0;
          if (vSpike > 0.5) {
            float sx = exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 4.5);
            float sy = exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 4.5);
            spike = (sx + sy) * 0.65;
          }

          float lum = core + halo + spike;
          gl_FragColor = vec4(vColor * (1.0 + core * 0.8), clamp(lum, 0.0, 1.0) * vAlpha);
        }
      `,
    });
    this.animatedMats.push(H);
    const B = new THREE.Points(b, H);
    return ((B.renderOrder = n < -20 ? 0 : n < 0 ? 4 : 11), B);
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetPanX = borne(this.targetPanX - t * 0.015, -6.5, 6.5)),
      (this.targetPanY = borne(this.targetPanY + A * 0.015, -4.2, 4.2)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDepth = borne(this.targetDepth + t * 0.35, 0, 1)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "depthZoom" && typeof A == "number"
      ? ((this.userInteracted = true), (this.targetDepth = borne(A, 0, 1)))
      : t === "reset" &&
        ((this.targetPanX = 0),
        (this.targetPanY = 0),
        (this.targetDepth = 0.25),
        (this.userInteracted = false));
  }
  update(t, A, n) {
    (this.userInteracted ||
      ((this.targetPanX = Math.sin(A * 0.24) * 3.8),
      (this.targetPanY = Math.sin(A * 0.16) * 1.9),
      (this.targetDepth = 0.28 + Math.sin(A * 0.13) * 0.18)),
      (this.currentPanX = amortir(this.currentPanX, this.targetPanX, 4.5, t)),
      (this.currentPanY = amortir(this.currentPanY, this.targetPanY, 4.5, t)),
      (this.currentDepth = amortir(this.currentDepth, this.targetDepth, 4.5, t)));
    const p = 23 - this.currentDepth * 14.5;
    (this.camera.position.set(this.currentPanX, this.currentPanY, p),
      this.camera.lookAt(this.currentPanX * 0.18, this.currentPanY * 0.18, -6.5));
    const l = n.getPixelRatio();
    for (const u of this.animatedMats)
      (u.uniforms.uTime && (u.uniforms.uTime.value = A),
        u.uniforms.uPixelRatio && (u.uniforms.uPixelRatio.value = l));
    n.render(this.scene, this.camera);
  }
  getTelemetry() {
    let t = "Vue d’ensemble • Cavité H II";
    return (
      this.currentDepth > 0.65
        ? (t = "Cœur des piliers & globules de Bok")
        : this.currentDepth > 0.32 && (t = "Front d’ionisation & replis éclairés"),
      {
        nebula: {
          depthZoom: this.currentDepth,
          parallaxX: this.currentPanX,
          parallaxY: this.currentPanY,
          layerFocus: t,
        },
      }
    );
  }
  dispose() {
    (this.wispsTex?.dispose(),
      this.veilTex?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
};
const NEBULEUSES_VOLUME = {
  orion: {
    id: "orion",
    name: "Orion — M42",
    catalog: "M42 / NGC 1976",
    type: "Nébuleuse en émission & région H II",
    distance: "≈ 1 344 années-lumière",
    texture: IMG_NEB_ORION,
    tint: [0.92, 1.06, 1.12],
    accent: "#67e8f9",
    colorNote: "Couleurs d’observation remappées (Hα / O III)",
    volumeNote: "Volume gazeux reconstitué en strates 3D",
    mode: "emission",
    initialDepth: 0.32,
    layers: [
      { z: -8.5, scale: 1.08, x: 0.4, y: 0.1, rot: -0.06, opacity: 0.58 },
      { z: -3.8, scale: 1, x: -0.2, y: 0.2, rot: 0.04, opacity: 0.88 },
      { z: 1.2, scale: 1.12, x: 0.5, y: -0.35, rot: -0.03, opacity: 0.46, absorb: true },
      { z: 5.2, scale: 0.86, x: -1.8, y: -1.3, rot: 0.12, opacity: 0.92, absorb: true },
    ],
  },
  pleiades: {
    id: "pleiades",
    name: "Voiles des Pléiades",
    catalog: "Autour de Mérope (Melotte 22)",
    type: "Nébuleuse par réflexion",
    distance: "≈ 440 années-lumière",
    texture: IMG_NEB_PLEIADES,
    tint: [0.72, 0.9, 1.25],
    accent: "#93c5fd",
    colorNote: "Couleurs d’observation remappées (lumière diffusée B−V)",
    volumeNote: "Filaments de poussière reconstitués en 3D",
    mode: "reflection",
    initialDepth: 0.24,
    layers: [
      { z: -9, scale: 1.16, x: -0.5, y: 0.4, rot: 0.08, opacity: 0.48 },
      { z: -4, scale: 1, x: 0.1, y: 0, rot: -0.04, opacity: 0.84 },
      { z: 1.8, scale: 0.92, x: -0.7, y: -0.3, rot: 0.02, opacity: 0.44 },
      { z: 6.5, scale: 0.7, x: 1.2, y: 0.7, rot: -0.1, opacity: 0.28 },
    ],
  },
  barnard68: {
    id: "barnard68",
    name: "Barnard 68",
    catalog: "Barnard 68 / LDN 57",
    type: "Globule sombre — nuage moléculaire absorbant",
    distance: "≈ 410 années-lumière",
    texture: IMG_NEB_BARNARD68,
    tint: [0.75, 0.58, 0.44],
    accent: "#d6b48a",
    colorNote: "Occultation observée — étoiles de fond masquées",
    volumeNote: "Épaisseur et contours du volume reconstitués",
    mode: "absorption",
    initialDepth: 0.18,
    layers: [
      { z: -5.5, scale: 1.05, x: 0, y: 0, rot: 0, opacity: 0.84, absorb: true },
      { z: -1.2, scale: 1, x: 0.18, y: -0.08, rot: -0.025, opacity: 0.96, absorb: true },
      { z: 3.4, scale: 0.96, x: -0.12, y: 0.08, rot: 0.035, opacity: 0.76, absorb: true },
      { z: 7.2, scale: 0.78, x: 0.6, y: -0.2, rot: -0.05, opacity: 0.4, absorb: true },
    ],
  },
  helix: {
    id: "helix",
    name: "Hélice — NGC 7293",
    catalog: "NGC 7293 / Caldwell 63",
    type: "Nébuleuse planétaire",
    distance: "≈ 655 années-lumière",
    texture: IMG_NEB_HELICE,
    tint: [0.9, 1.12, 1.1],
    accent: "#5eead4",
    colorNote: "Couleurs d’observation remappées (O III / Hα)",
    volumeNote: "Enveloppes ellipsoïdales & filaments 3D reconstitués",
    mode: "shell",
    initialDepth: 0.3,
    layers: [
      { z: -6, scale: 1.12, x: 0, y: 0, rot: 0.02, opacity: 0.58 },
      { z: -1, scale: 1, x: 0, y: 0, rot: -0.02, opacity: 0.92 },
      { z: 4, scale: 0.94, x: 0, y: 0, rot: 0.03, opacity: 0.56 },
    ],
  },
  crab: {
    id: "crab",
    name: "Le Crabe — M1",
    catalog: "M1 / NGC 1952",
    type: "Rémanent de supernova",
    distance: "≈ 6 500 années-lumière",
    texture: IMG_NEB_CRABE,
    tint: [1.08, 0.94, 1.02],
    accent: "#fca5a5",
    colorNote: "Couleurs d’observation remappées (Hα / O III)",
    volumeNote: "Plasma diffus & réseau de filaments 3D reconstitués",
    mode: "remnant",
    initialDepth: 0.27,
    layers: [
      { z: -7.5, scale: 1.14, x: -0.2, y: 0.2, rot: 0.05, opacity: 0.54 },
      { z: -2, scale: 1, x: 0.1, y: 0, rot: -0.03, opacity: 0.9 },
      { z: 3.5, scale: 0.96, x: -0.3, y: -0.2, rot: 0.04, opacity: 0.55 },
      { z: 7, scale: 0.72, x: 0.8, y: 0.4, rot: -0.08, opacity: 0.26 },
    ],
  },
};
class SceneNebuleuseVolume {
  dprMultiplier = 0.95;
  cfg;
  scene;
  camera;
  root;
  materials = [];
  texture;
  starSprite;
  animatedGroups = [];
  targetPanX = 0;
  targetPanY = 0;
  currentPanX = 0;
  currentPanY = 0;
  targetDepth;
  currentDepth;
  userInteracted = false;
  constructor(t) {
    ((this.cfg = NEBULEUSES_VOLUME[t]),
      (this.targetDepth = this.cfg.initialDepth),
      (this.currentDepth = this.cfg.initialDepth));
  }
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(46, A / n, 0.1, 160)),
      this.camera.position.set(0, 0, 19),
      (this.root = new THREE.Group()),
      this.scene.add(this.root));
    const p = new THREE.TextureLoader();
    if (
      ((this.texture = p.load(this.cfg.texture)),
      (this.texture.colorSpace = THREE.SRGBColorSpace),
      (this.texture.minFilter = THREE.LinearMipmapLinearFilter),
      (this.texture.generateMipmaps = true),
      this.cfg.mode === "absorption")
    ) {
      this.scene.add(this.buildStarLayer(17e3, -40, -10, 47, 0.88, 167));
      const l = this.makeLayerMaterial(0.86, false, 1.73),
        u = new THREE.Mesh(new THREE.PlaneGeometry(33, 33), l);
      ((u.position.z = -7), (u.renderOrder = 1), this.root.add(u));
    }
    (this.scene.add(this.buildStarLayer(2300, -38, -18, 62, 0.75, 711)),
      this.scene.add(this.buildStarLayer(650, -14, 10, 28, 1, 919)),
      this.cfg.layers.forEach((l, u) => {
        const o = this.makeLayerMaterial(
            l.opacity * (this.cfg.mode === "absorption" ? 0.62 : 1),
            !!l.absorb,
            u * 1.73,
          ),
          i = new THREE.Mesh(new THREE.PlaneGeometry(19 * l.scale, 19 * l.scale), o);
        (i.position.set(l.x, l.y, l.z),
          (i.rotation.z = l.rot),
          (i.renderOrder = l.absorb ? 8 + u : 2 + u),
          this.root.add(i));
      }),
      this.cfg.mode === "shell" && this.buildHelixVolume(),
      this.cfg.mode === "remnant" && this.buildCrabFilaments(),
      this.cfg.mode === "reflection" && this.addBeacon(3.8, 1.2, -3, 12575743, 2.4),
      this.cfg.mode === "emission" &&
        (this.addBeacon(0, 0.1, -2, 14742270, 1.15), this.addBeacon(-2.8, -1.4, 2.8, 16766629, 0.48)),
      this.cfg.mode === "shell" && this.addBeacon(0, 0, 0.8, 16777215, 0.68),
      this.cfg.mode === "remnant" && this.addBeacon(0.35, -0.15, 1.2, 14412542, 0.52));
  }
  makeLayerMaterial(t, A, n) {
    const p = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: A ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: {
        uMap: { value: this.texture },
        uTime: { value: 0 },
        uOpacity: { value: t },
        uAbsorb: { value: A ? 1 : 0 },
        uPhase: { value: n },
        uTint: { value: new THREE.Vector3(...this.cfg.tint) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uAbsorb;
        uniform float uPhase;
        uniform vec3 uTint;
        varying vec2 vUv;

        void main() {
          vec2 c = vUv - 0.5;
          float mask = (1.0-smoothstep(0.20, 0.50, length(c)));
          if (mask < 0.004) discard;

          vec2 drift = vec2(
            sin(uTime * 0.11 + vUv.y * 4.0 + uPhase) * 0.006,
            cos(uTime * 0.09 + vUv.x * 3.6 + uPhase) * 0.005
          );
          vec3 tex = texture2D(uMap, clamp(vUv + drift * .42, 0.0, 1.0), abs(uPhase-1.73)<.1 ? 0. : 2.4).rgb;
          float lum = dot(tex, vec3(0.299, 0.587, 0.114));

          vec3 col;
          float alpha;
          if (uAbsorb > 0.5) {
            // True absorption: dark cloud blocks the independent 3D background starfield.
            float silhouette = 1.0 - smoothstep(0.018, 0.14, lum);
            float rim = smoothstep(0.055, 0.24, lum) * (1.0 - silhouette);
            col = mix(vec3(0.012, 0.009, 0.010), vec3(0.46, 0.28, 0.14), rim * 0.62);
            alpha = max(silhouette * 0.98, rim * 0.44) * mask * uOpacity;
          } else {
            col = pow(tex, vec3(0.73)) * uTint * (abs(uPhase-1.73)<.1 ? 1.13 : .46);
            alpha = smoothstep(0.004, 0.10, lum) * mask * uOpacity;
          }

          if (alpha < 0.006) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
    });
    return (this.materials.push(p), p);
  }
  buildStarLayer(t, A, n, p, l, u) {
    const o = hasardGraine(u),
      i = new Float32Array(t * 3),
      g = new Float32Array(t * 3);
    for (let I = 0; I < t; I++) {
      ((i[I * 3] = (o() - 0.5) * p),
        (i[I * 3 + 1] = (o() - 0.5) * p * 0.72),
        (i[I * 3 + 2] = A + o() * (n - A)));
      const b = o(),
        H = 0.35 + Math.pow(o(), 2) * 0.75;
      ((g[I * 3] = H * (b < 0.25 ? 1 : 0.8)),
        (g[I * 3 + 1] = H * (b < 0.25 ? 0.72 : 0.9)),
        (g[I * 3 + 2] = H * (b > 0.72 ? 1 : 0.88)));
    }
    const d = new THREE.BufferGeometry();
    (d.setAttribute("position", new THREE.BufferAttribute(i, 3)),
      d.setAttribute("color", new THREE.BufferAttribute(g, 3)));
    const O = new THREE.Points(
      d,
      new MateriauPointsEtoiles({
        size: l,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    return ((O.renderOrder = 0), O);
  }
  addBeacon(t, A, n, p, l) {
    this.starSprite || (this.starSprite = this.makeStarTexture());
    const u = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.starSprite,
        color: p,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    (u.position.set(t, A, n), u.scale.set(l, l, 1), (u.renderOrder = 5), this.root.add(u));
  }
  makeStarTexture() {
    const t = document.createElement("canvas");
    t.width = t.height = 128;
    const A = t.getContext("2d"),
      n = A.createRadialGradient(64, 64, 0, 64, 64, 64);
    return (
      n.addColorStop(0, "rgba(255,255,255,1)"),
      n.addColorStop(0.12, "rgba(255,255,255,0.9)"),
      n.addColorStop(0.34, "rgba(210,235,255,0.25)"),
      n.addColorStop(1, "rgba(0,0,0,0)"),
      (A.fillStyle = n),
      A.fillRect(0, 0, 128, 128),
      new THREE.CanvasTexture(t)
    );
  }
  buildHelixVolume() {
    for (let u = 0; u < 2; u++) {
      const o = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uShell: { value: u } },
        vertexShader: `
          varying vec3 vP;
          varying vec3 vN;
          void main() {
            vP = position;
            vN = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uShell;
          varying vec3 vP;
          varying vec3 vN;
          void main() {
            float r = length(vP.xy);
            float a = atan(vP.y, vP.x) + .043*sin(6.7*vP.z+sin(vP.x*4.))+.024*sin(vP.y*12.3);
            float spokes = pow(0.5 + 0.5 * cos(a * 42.0 + sin(r * 1.7) * 1.8 + uTime * 0.08), 12.0);
            float shell = smoothstep(3.2, 5.0, r) * (1.0 - smoothstep(6.4, 7.3, r));
            float rim = pow(1.0 - abs(vN.z), 1.5);
            vec3 col = mix(vec3(0.95, 0.28, 0.30), vec3(0.18, 0.92, 0.82), smoothstep(-1.0, 3.0, vP.y));
            float alpha = shell * (0.009 + spokes * 0.045 + rim * 0.013) * (uShell > 0.5 ? 0.7 : 1.0);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      this.materials.push(o);
      const i = new THREE.Mesh(new THREE.SphereGeometry(6.8, 48, 28), o);
      (i.scale.set(1.22, 0.94, 0.58 + u * 0.22),
        (i.rotation.x = 0.16),
        (i.renderOrder = 4 + u),
        this.root.add(i),
        this.animatedGroups.push(i));
    }
    const t = hasardGraine(7293),
      A = [],
      n = [];
    for (let u = 0; u < 220; u++) {
      const o = t() * Math.PI * 2,
        i = 4 + t() * 1,
        g = 6.3 + t() * 1.2,
        d = (t() - 0.5) * 1.7;
      A.push(
        Math.cos(o) * i * 1.2,
        Math.sin(o) * i * 0.92,
        d,
        Math.cos(o + 0.025) * g * 1.2,
        Math.sin(o + 0.025) * g * 0.92,
        d * 0.7,
      );
      const O = t() > 0.35;
      n.push(O ? 0.25 : 0.95, O ? 0.85 : 0.35, O ? 0.82 : 0.32);
    }
    const p = new THREE.BufferGeometry();
    (p.setAttribute("position", new THREE.Float32BufferAttribute(A, 3)),
      p.setAttribute("color", new THREE.Float32BufferAttribute(n, 3)));
    const l = new THREE.LineSegments(
      p,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.026,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ((l.rotation.x = 0.16), this.root.add(l), this.animatedGroups.push(l));
  }
  buildCrabFilaments() {
    const t = hasardGraine(1952),
      A = [],
      n = [];
    for (let i = 0; i < 180; i++) {
      const g = t() * Math.PI * 2,
        d = Math.acos(t() * 2 - 1),
        O = 1 + t() * 2.2,
        I = 4.8 + t() * 3;
      let b = Math.sin(d) * Math.cos(g),
        H = Math.cos(d),
        B = Math.sin(d) * Math.sin(g);
      for (let j = 0; j < 4; j++) {
        const T = j / 4,
          W = (j + 1) / 4,
          m = O + (I - O) * T,
          U = O + (I - O) * W;
        A.push(b * m * 1.15, H * m * 0.84, B * m * 0.78, b * U * 1.15, H * U * 0.84, B * U * 0.78);
        const V = t() > 0.55;
        n.push(V ? 0.35 : 1, V ? 0.62 : 0.4, V ? 1 : 0.22);
      }
    }
    const p = new THREE.BufferGeometry();
    (p.setAttribute("position", new THREE.Float32BufferAttribute(A, 3)),
      p.setAttribute("color", new THREE.Float32BufferAttribute(n, 3)));
    const l = new THREE.LineSegments(
      p,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.022,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    (this.root.add(l), this.animatedGroups.push(l));
    const u = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader:
        "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: `
        uniform float uTime; varying vec3 vP;
        void main(){
          float r=length(vP);
          float n=sin(vP.x*2.1+sin(vP.y*1.7)+uTime*0.12)*sin(vP.z*2.4-vP.y*1.2);
          float shell=smoothstep(2.0,4.0,r)*(1.0-smoothstep(6.0,7.5,r));
          vec3 col=mix(vec3(0.95,0.30,0.16),vec3(0.36,0.48,1.0),smoothstep(-0.4,0.7,n));
          gl_FragColor=vec4(col,shell*(0.018+0.025*(n*0.5+0.5)));
        }
      `,
    });
    this.materials.push(u);
    const o = new THREE.Mesh(new THREE.SphereGeometry(7, 40, 24), u);
    (o.scale.set(1.2, 0.86, 0.8), this.root.add(o), this.animatedGroups.push(o));
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetPanX = borne(this.targetPanX - t * 0.018, -6.5, 6.5)),
      (this.targetPanY = borne(this.targetPanY + A * 0.018, -4.2, 4.2)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDepth = borne(this.targetDepth + t * 0.38, 0, 1)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "depthZoom" && typeof A == "number"
      ? ((this.userInteracted = true), (this.targetDepth = borne(A, 0, 1)))
      : t === "reset" &&
        ((this.targetPanX = 0),
        (this.targetPanY = 0),
        (this.targetDepth = this.cfg.initialDepth),
        (this.userInteracted = false));
  }
  update(t, A, n) {
    (this.userInteracted ||
      ((this.targetPanX = Math.sin(A * 0.2) * (this.cfg.mode === "absorption" ? 1.8 : 2.5)),
      (this.targetPanY = Math.sin(A * 0.14) * 1),
      (this.targetDepth = this.cfg.initialDepth + Math.sin(A * 0.12) * 0.08)),
      (this.currentPanX = amortir(this.currentPanX, this.targetPanX, 4, t)),
      (this.currentPanY = amortir(this.currentPanY, this.targetPanY, 4, t)),
      (this.currentDepth = amortir(this.currentDepth, this.targetDepth, 4, t)));
    const p = 20 - this.currentDepth * 12.5;
    (this.camera.position.set(this.currentPanX * 1.15, this.currentPanY, p),
      this.camera.lookAt(this.currentPanX * 0.12, this.currentPanY * 0.12, -2));
    for (const l of this.materials) l.uniforms.uTime && (l.uniforms.uTime.value = A);
    (this.animatedGroups.forEach((l, u) => {
      l.rotation.z = Math.sin(A * 0.08 + u) * 0.018;
    }),
      n.render(this.scene, this.camera));
  }
  getTelemetry() {
    let t = "Vue d’ensemble";
    return (
      this.cfg.mode === "absorption"
        ? (t = this.currentDepth > 0.5 ? "Bord du nuage & étoiles occultées" : "Silhouette absorbante")
        : this.cfg.mode === "shell"
          ? (t = this.currentDepth > 0.5 ? "Filaments de la coquille interne" : "Enveloppes elliptiques")
          : this.cfg.mode === "reflection"
            ? (t = this.currentDepth > 0.5 ? "Filaments proches de Mérope" : "Poussière diffusante")
            : this.cfg.mode === "remnant"
              ? (t = this.currentDepth > 0.5 ? "Réseau de filaments & pulsar" : "Plasma diffus du rémanent")
              : (t = this.currentDepth > 0.5 ? "Parois de la cavité & piliers sombres" : "Cavité du Trapèze"),
      {
        nebulaGallery: {
          objectId: this.cfg.id,
          name: this.cfg.name,
          catalog: this.cfg.catalog,
          objectType: this.cfg.type,
          distanceLabel: this.cfg.distance,
          depthZoom: this.currentDepth,
          parallaxX: this.currentPanX,
          parallaxY: this.currentPanY,
          layerFocus: t,
          colorNote: this.cfg.colorNote,
          volumeNote: this.cfg.volumeNote,
        },
      }
    );
  }
  dispose() {
    (this.texture?.dispose(),
      this.starSprite?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
}
const XV = 64;
function vV(c = 5) {
  const t = hasardGraine2(c),
    A = XV,
    n = [4, 8, 16],
    p = [0.5, 0.3, 0.2],
    l = n.map((I) => {
      const b = new Float32Array(I * I * I);
      for (let H = 0; H < b.length; H++) b[H] = t();
      return b;
    }),
    u = new Float32Array(A * A * A);
  let o = 1 / 0,
    i = -1 / 0;
  const g = (I) => I * I * (3 - 2 * I);
  for (let I = 0; I < A; I++)
    for (let b = 0; b < A; b++)
      for (let H = 0; H < A; H++) {
        let B = 0;
        for (let j = 0; j < n.length; j++) {
          const T = n[j],
            W = l[j],
            m = (H / A) * T,
            U = (b / A) * T,
            V = (I / A) * T,
            J = Math.floor(m),
            C = Math.floor(U),
            y = Math.floor(V),
            K = g(m - J),
            P = g(U - C),
            M = g(V - y),
            E = (et, at, h) => W[((h % T) * T + (at % T)) * T + (et % T)],
            z = E(J, C, y) * (1 - K) + E(J + 1, C, y) * K,
            R = E(J, C + 1, y) * (1 - K) + E(J + 1, C + 1, y) * K,
            Z = E(J, C, y + 1) * (1 - K) + E(J + 1, C, y + 1) * K,
            D = E(J, C + 1, y + 1) * (1 - K) + E(J + 1, C + 1, y + 1) * K,
            Q = z * (1 - P) + R * P,
            nt = Z * (1 - P) + D * P;
          B += p[j] * (Q * (1 - M) + nt * M);
        }
        ((u[(I * A + b) * A + H] = B), (o = Math.min(o, B)), (i = Math.max(i, B)));
      }
  const d = new Uint8Array(u.length);
  for (let I = 0; I < u.length; I++) d[I] = Math.round(((u[I] - o) / (i - o)) * 255);
  const O = new THREE.Data3DTexture(d, A, A, A);
  return (
    (O.format = THREE.RedFormat),
    (O.type = THREE.UnsignedByteType),
    (O.minFilter = THREE.LinearFilter),
    (O.magFilter = THREE.LinearFilter),
    (O.wrapS = THREE.RepeatWrapping),
    (O.wrapT = THREE.RepeatWrapping),
    (O.wrapR = THREE.RepeatWrapping),
    (O.unpackAlignment = 1),
    (O.needsUpdate = true),
    O
  );
}
const _V = `
uniform sampler3D uNoise;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec3 uCam;
uniform float uFocal;
uniform float uTime;
uniform float uFlow;
uniform float uPalette;
uniform float uStars;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float nfbm(vec3 p) {
  return 0.5 * texture(uNoise, p).r + 0.3 * texture(uNoise, p * 2.03 + 0.37).r + 0.2 * texture(uNoise, p * 4.1 + 0.71).r;
}

float envelope(vec3 p) {
  float radial = smoothstep(30.0, 4.0, length(p.xy * vec2(0.8, 1.0)));
  float front = smoothstep(-4.0, -14.0, p.z);
  float back = smoothstep(-84.0, -64.0, p.z);
  return radial * front * back;
}

float density(vec3 p) {
  float env = envelope(p);
  if (env < 0.002) return 0.0;
  vec3 q = p * 0.045;
  vec3 w = vec3(
    nfbm(q + vec3(0.0, uTime * 0.004 * uFlow, 0.0)),
    nfbm(q + vec3(5.2, 1.3, 2.8)),
    nfbm(q + vec3(1.7, 9.2, 4.1))
  );
  float f = nfbm(q + (w - 0.5) * 1.8);
  return env * smoothstep(0.5, 0.8, f);
}

float dust(vec3 p) {
  float env = envelope(p);
  if (env < 0.002) return 0.0;
  vec3 q = p * 0.07 + vec3(3.1, 0.7, 1.2);
  vec3 w = vec3(nfbm(q * 1.7), nfbm(q * 1.7 + 4.0), 0.0);
  float f = nfbm(q + 0.7 * (w - 0.5));
  return env * smoothstep(0.56, 0.82, f);
}

vec3 palette(vec3 p) {
  float h = nfbm(p * 0.03 + 9.0);
  vec3 ha = vec3(1.0, 0.2, 0.26);
  vec3 oiii = vec3(0.16, 0.9, 0.78);
  vec3 sii = vec3(0.8, 0.1, 0.08);
  if (uPalette < 0.5) return mix(ha, oiii, smoothstep(0.42, 0.7, h));
  return mix(mix(sii, ha, smoothstep(0.4, 0.6, h)), oiii, smoothstep(0.6, 0.82, h));
}

// Trois plans d'étoiles à des profondeurs différentes : leur parallaxe révèle la profondeur
vec3 stars(vec3 ro, vec3 rd) {
  vec3 col = vec3(0.0);
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float zPlane = ro.z - (12.0 + 18.0 * fl);
    float tt = (zPlane - ro.z) / rd.z;
    vec3 hit = ro + rd * tt;
    float scale = 12.0 + fl * 6.0;
    vec2 g = hit.xy * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash21(id + fl * 17.0);
    if (h > 0.6) {
      vec2 off = vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5;
      float dd = length(f - off * 0.55);
      float size = mix(0.035, 0.07, hash21(id + 11.0)) * (1.0 + fl * 0.4);
      float s = 1.0-smoothstep(size*.25,size,dd);
      float bright = pow(hash21(id + 2.0), 2.5) * (1.3 - 0.3 * fl);
      vec3 c = mix(vec3(1.0, 0.86, 0.7), vec3(0.72, 0.86, 1.0), hash21(id + 5.0));
      col += c * s * bright;
    }
  }
  return col;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = uCam;
  vec3 rd = normalize(vec3(uv * uFocal, -1.0));

  vec3 acc = vec3(0.0);
  float T = 1.0;
  float t = 0.5;
  float dt = 1.9;
  for (int i = 0; i < 44; i++) {
    vec3 p = ro + rd * t;
    float d = density(p);
    vec2 gap=uv-vec2(.13*cos(ro.z*.07),.1*sin(ro.z*.05));
    float sweep=gap.y-.38*gap.x-.145*sin(5.*gap.x+ro.x*.15+t*.037);
    float ridge=exp(-11.*sweep*sweep);
    d*=.072+1.35*ridge;
    float du = dust(p)*(.36+.72*ridge);
    if (d > 0.003 || du > 0.003) {
      float ab = du * 2.2 + d * 0.22;
      acc += T * palette(p) * d * 2.4 * dt;
      // Poussière éclairée par les étoiles voisines : lueur bleutée discrète
      acc += T * vec3(0.22, 0.32, 0.6) * du * 0.07 * dt;
      T *= exp(-ab * dt);
      if (T < 0.015) break;
    }
    t += dt;
  }

  // Fond : texture nébuleuse générée, très discrète, derrière le volume
  float tt = (ro.z - 70.0 - ro.z) / rd.z;
  vec3 hit = ro + rd * tt;
  vec3 backdrop = texture(uTex, fract(hit.xy * 0.012 + 0.5)).rgb * 0.22;
  vec3 starLayer = uStars > 0.5 ? stars(ro, rd) : vec3(0.0);
  vec3 col = (backdrop + starLayer) * T + acc;
  col+=starLayer*1.6;
  col=mix(col*vec3(1.34,.73,.68),col.bgr*vec3(.61,1.08,1.56),smoothstep(-.4,.42,uv.x+.14*sin(7.*uv.y+ro.x*.22)));
  for(int i=0;i<7;i++){
    float a=float(i);
    vec2 diff=uv-vec2(.57*sin(9.4*a+1.),.29*cos(26.*a))+.0025*ro.xy;
    float d=length(diff);
    float glow=exp(-d*19.)*.76+exp(-d*123.)*9.+exp(-d*45.-min(abs(diff.x),abs(diff.y))*600.)*3.;
    col+=mix(vec3(1.,.58,.22),vec3(.32,.68,1.),.5+.5*cos(a*7.))*glow;
  }

  // Compression douce : garde des noirs profonds et des hautes lumières lisibles
  col = 1.0 - exp(-col * 0.145);
  col = pow(col, vec3(0.95));
  gl_FragColor = vec4(col, 1.0);
}
`;
class OptiqueDraperies {
  id = "nebula";
  number = 4;
  title = "La nébuleuse";
  subtitle = "Replis éclairés, voiles ténus et poussière dense, vus à plusieurs profondeurs";
  gestures =
    "Glisse : se déplacer dans le nuage · Pince : avancer ou reculer · Maintiens : faire couler la matière";
  nature =
    "Mise en scène : nébuleuse d'émission de type Orion, en fausses couleurs ; volume raymarché sur GPU. Texture d'appoint générée par IA.";
  options = [
    {
      type: "choice",
      key: "palette",
      label: "Palette",
      value: "hao",
      choices: [
        { value: "hao", label: "Hα · OIII" },
        { value: "tri", label: "SII · Hα · OIII" },
      ],
    },
    { type: "range", key: "flow", label: "Écoulement", min: 0, max: 3, step: 0.05, value: 1 },
    { type: "toggle", key: "stars", label: "Étoiles en plans", value: true },
    { type: "toggle", key: "drift", label: "Dérive lente", value: true },
  ];
  actions = [{ id: "home", label: "Recentrer" }];
  renderer;
  pass;
  noise;
  tex;
  cam = new THREE.Vector3(0, 0, 0);
  camGoal = new THREE.Vector3(0, 0, 0);
  focal = 0.9;
  focalGoal = 0.9;
  time = 0;
  palette = "hao";
  flow = 1;
  showStars = true;
  drift = true;
  phase = 0;
  init(t, A) {
    ((this.renderer = A),
      (this.noise = vV(5)),
      (this.tex = new THREE.Texture()),
      new THREE.TextureLoader().load(IMG_TRANSITION_POUSSIERE, (n) => {
        ((n.needsUpdate = true), (this.tex.image = n.image), (this.tex.needsUpdate = true));
      }),
      (this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping),
      (this.pass = materiauPleinEcran(_V, {
        uNoise: { value: this.noise },
        uTex: { value: this.tex },
        uRes: { value: new THREE.Vector2(1, 1) },
        uCam: { value: this.cam },
        uFocal: { value: this.focal },
        uTime: { value: 0 },
        uFlow: { value: this.flow },
        uPalette: { value: 0 },
        uStars: { value: 1 },
      })));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    this.time += A;
    const p = this.pass.material.uniforms;
    if (n.dx || n.dy) {
      const g = this.focal * 0.012;
      ((this.camGoal.x = borne2(this.camGoal.x - n.dx * g, -14, 14)),
        (this.camGoal.y = borne2(this.camGoal.y + n.dy * g, -10, 10)));
    }
    n.pinch !== 1 && (this.camGoal.z = borne2(this.camGoal.z - Math.log(n.pinch) * 14, -10, 16));
    const l = n.holding ? (n.holdTime > 0.3 ? 3.5 : 1.8) : 1;
    ((this.phase += A * this.flow * l),
      this.drift &&
        ((this.camGoal.x += Math.sin(this.time * 0.07) * A * 0.25),
        (this.camGoal.y += Math.cos(this.time * 0.05) * A * 0.15)));
    const u = 1 - Math.exp(-A * 3);
    (this.cam.lerp(this.camGoal, u),
      (this.focal += (this.focalGoal - this.focal) * u),
      (p.uCam.value = this.cam),
      (p.uFocal.value = this.focal),
      (p.uTime.value = this.phase),
      (p.uFlow.value = 1),
      (p.uPalette.value = this.palette === "tri" ? 1 : 0),
      (p.uStars.value = this.showStars ? 1 : 0));
    const o = t.width * t.pixelRatio,
      i = t.height * t.pixelRatio;
    (p.uRes.value.set(o, i),
      this.renderer.setClearColor(0, 1),
      this.renderer.render(this.pass.scene, this.pass.camera));
  }
  setOption(t, A) {
    t === "palette"
      ? (this.palette = String(A))
      : t === "flow"
        ? (this.flow = Number(A))
        : t === "stars"
          ? (this.showStars = !!A)
          : t === "drift" && (this.drift = !!A);
  }
  getOption(t) {
    if (t === "palette") return this.palette;
    if (t === "flow") return this.flow;
    if (t === "stars") return this.showStars;
    if (t === "drift") return this.drift;
  }
  action(t) {
    t === "home" && (this.camGoal.set(0, 0, 0), (this.focalGoal = 0.9));
  }
  status() {
    return [
      { label: "Profondeur de l'observateur", value: `${(Math.abs(this.cam.z) + 12).toFixed(0)} unités` },
      { label: "Plans d'étoiles", value: "à 12, 30 et 48 unités" },
      { label: "Lecture", value: "les étoiles proches glissent plus vite que le fond" },
    ];
  }
  dispose() {
    (this.pass.mesh.geometry.dispose(),
      this.pass.material.dispose(),
      this.noise.dispose(),
      this.tex.dispose());
  }
}
