/* Astéria — famille « Nuages et poussières » : la nébuleuse H II (SceneNebuleuse), les volumes sur textures
   (SceneNebuleuseVolume : Orion, Pléiades, Hélice, Crabe), Barnard 68 calculé (SceneNebuleuseVolume, mode
   « absorption ») et l'ancienne entrée des draperies (OptiqueDraperies), qui montre désormais la nébuleuse fusionnée.

   Fusion « La nébuleuse » + « Les draperies de gaz » : on garde la nébuleuse (piliers sombres, voiles, parallaxe,
   4 à 7 i/s) et on lui donne ce que les draperies avaient de mieux, les palettes de filtres : Hα · [O III]
   (bicolore) et [S II] · Hα · [O III] (la « palette Hubble ») à côté des couleurs naturelles, qui restent le
   rendu par défaut, inchangé ; et le maintien qui fait couler la matière. La marche de rayons plein écran des
   draperies (0,3 à 0,4 i/s) est retirée. */

// Fausses couleurs de filtres à bande étroite, tirées de l'image : Hα (656 nm) dans le rouge, [O III] (501 nm)
// dans le vert-bleu, [S II] (672 nm) là où le rouge domine franchement (fronts d'ionisation).
// Bicolore : R = Hα, V = B = [O III]. Palette Hubble : R = [S II], V = Hα, B = [O III] (l'or et le bleu).
const GLSL_FILTRES = `
uniform vec3 uPalette;
vec3 filtres(vec3 c){
  if (uPalette.x > 0.999) return c;
  float ha = c.r;
  float o3 = max(c.b, 0.5 * (c.g + c.b));
  float s2 = c.r * smoothstep(0.02, 0.5, c.r - 0.6 * max(c.g, c.b));
  vec3 hoo = vec3(ha * 1.08, o3 * 0.86, o3 * 1.02);
  vec3 sho = vec3(0.62 * s2 + 0.5 * ha, ha * 0.9, o3 * 1.08);
  return c * uPalette.x + hoo * uPalette.y + sho * uPalette.z;
}`;
const PALETTES_NEBULEUSE = [
  { value: "vraies", label: "Couleurs naturelles" },
  { value: "hao", label: "Hα · [O III]" },
  { value: "tri", label: "[S II] · Hα · [O III]" },
];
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
  // Filtres (reprise des draperies) : poids des trois rendus, animés vers la palette choisie
  palette = "vraies";
  uPalette = { value: new THREE.Vector3(1, 0, 0) };
  // Maintien : la matière coule plus vite (reprise des draperies) ; temps propre des voiles
  tenu = false;
  tempsVoiles = 0;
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
          uPalette: this.uPalette,
        },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        ${GLSL_FILTRES}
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
          gl_FragColor = vec4(filtres(finalCol), clamp(lum * 1.45, 0.0, 1.0) * edge * uOpacity);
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
        uniforms: {
          uMap: { value: this.wispsTex },
          uTime: { value: 0 },
          uOpacity: { value: o },
          uPalette: this.uPalette,
        },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        ${GLSL_FILTRES}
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

          gl_FragColor = vec4(filtres(color), alpha);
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
        uniforms: { uTime: { value: 0 }, uSeed: { value: u }, uOpacity: { value: o }, uPalette: this.uPalette },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
        fragmentShader: `
        ${GLSL_FILTRES}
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
          gl_FragColor = vec4(filtres(col), alpha);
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
  onHoldChange(t) {
    this.tenu = !!t;
  }
  setOption(t, A) {
    if (t === "palette") {
      PALETTES_NEBULEUSE.some((p) => p.value === A) && (this.palette = A);
      return;
    }
    t === "depthZoom" && typeof A == "number"
      ? ((this.userInteracted = true), (this.targetDepth = borne(A, 0, 1)))
      : t === "reset" &&
        ((this.targetPanX = 0),
        (this.targetPanY = 0),
        (this.targetDepth = 0.25),
        (this.userInteracted = false));
  }
  update(t, A, n) {
    // Palette : fondu d'environ une demi-seconde ; maintien : les voiles coulent 3,5 fois plus vite
    const cible = PALETTES_NEBULEUSE.findIndex((p) => p.value === this.palette),
      pal = this.uPalette.value;
    (pal.set(amortir(pal.x, cible === 0 ? 1 : 0, 7, t), amortir(pal.y, cible === 1 ? 1 : 0, 7, t), amortir(pal.z, cible === 2 ? 1 : 0, 7, t)),
      pal.x > 0.998 && cible === 0 && pal.set(1, 0, 0),
      (this.tempsVoiles += this.tenu ? t * 2.5 : 0));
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
      (u.uniforms.uTime && (u.uniforms.uTime.value = u.uniforms.uPixelRatio ? A : A + this.tempsVoiles),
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
        // Réglages génériques (même forme que les optiques) : le choix des filtres, dans les instruments
        alt: {
          status: [
            {
              label: "Couleurs :",
              value:
                this.palette === "vraies"
                  ? "naturelles, le rose de l’hydrogène (Hα, Hβ) et le vert-bleu de l’oxygène [O III]"
                  : this.palette === "hao"
                    ? "filtres en bicolore, Hα en rouge, [O III] en bleu-vert"
                    : "filtres en palette Hubble, [S II] en rouge, Hα en vert, [O III] en bleu",
            },
          ],
          actions: [],
          options: [{ type: "choice", key: "palette", label: "Filtres", value: this.palette, choices: PALETTES_NEBULEUSE }],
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
    texture: null,
    tint: [1, 1, 1],
    accent: "#d6b48a",
    colorNote: "Extinction calculée (loi de Cardelli, R_V = 3,1) sur un champ d’étoiles du bulbe galactique",
    volumeNote: "Globule de Bonnor-Ebert : colonne de poussière calculée pour chaque étoile de fond",
    mode: "absorption",
    initialDepth: 0.18,
    layers: [],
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
// ── Barnard 68 : extinction de Cardelli, Clayton et Mathis (1989), R_V = 3,1, A_λ / A_V aux longueurs d'onde
// effectives des canaux affichés : visible R 610 nm, V 550 nm, B 465 nm ; infrarouge K 2,15 µm, H 1,65 µm, J 1,25 µm
// (affichés en rouge, vert, bleu).
const EXTINCTION_VISIBLE = [0.89, 1.0, 1.234];
const EXTINCTION_INFRAROUGE = [0.118, 0.18, 0.282];
// Couleur d'un corps noir vue par l'œil : spectre de Planck × fonctions colorimétriques CIE 1931 (ajustement
// multi-lobes de Wyman, Sloan et Shirley, 2013), puis sRGB linéaire normalisé (luminance 1).
function couleurCorpsNoir(T) {
  const g = (l, m, a, b) => Math.exp(-0.5 * ((l - m) / (l < m ? a : b)) ** 2);
  let X = 0,
    Y = 0,
    Z = 0;
  for (let l = 380; l <= 780; l += 5) {
    const B = Math.pow(l, -5) / (Math.exp(1.4388e7 / (l * T)) - 1);
    ((X += B * (1.056 * g(l, 599.8, 37.9, 31) + 0.362 * g(l, 442, 16, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2))),
      (Y += B * (0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1))),
      (Z += B * (1.217 * g(l, 437, 11.8, 36) + 0.681 * g(l, 459, 26, 13.8))));
  }
  const r = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z),
    v = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z),
    b = Math.max(0, 0.0557 * X - 0.204 * Y + 1.057 * Z),
    L = 0.2126 * r + 0.7152 * v + 0.0722 * b;
  return [r / L, v / L, b / L];
}
// Colonne de poussière (A_V) traversée par le rayon de l'observateur vers un point : distance du rayon au centre
// du globule (à l'origine), rayon un peu irrégulier ; profil : cœur en exp(−3 s²) et enveloppe diffuse en exp(−1,2 s²)
// (A_V ≈ 35 au centre, ≈ 2,7 au rayon, ≈ 1 à 1,2 rayon, ≈ 0,3 à 1,5 rayon : l'anneau d'étoiles rougies).
const GLSL_GLOBULE = `
uniform vec3 uK;uniform float uAV,uIR;
float hashGlobule(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float bruitGlobule(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
 return mix(mix(hashGlobule(i),hashGlobule(i+vec2(1,0)),u.x),mix(hashGlobule(i+vec2(0,1)),hashGlobule(i+vec2(1,1)),u.x),u.y);}
float colonne(vec3 C,vec3 S){
 vec3 d=S-C;float L=length(d);d/=L;
 float tc=-dot(C,d);
 if(L<tc)return 0.;
 vec3 w=C+d*tc;
 float th=atan(w.y,w.x);
 float R=3.6*(1.+.07*sin(2.*th+.6)+.05*sin(3.*th+2.1)+.025*sin(5.*th+.4));
 float s=length(w)/R;
 float n=bruitGlobule(w.xy*1.3+7.)*.6+bruitGlobule(w.xy*3.1+2.)*.4;
 return uAV*(exp(-3.*s*s)+.115*exp(-1.2*s*s))*(.84+.32*n);
}`;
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
    if (this.cfg.mode === "absorption") return this.buildBarnard68();
    const p = new THREE.TextureLoader();
    ((this.texture = p.load(this.cfg.texture)),
      (this.texture.colorSpace = THREE.SRGBColorSpace),
      (this.texture.minFilter = THREE.LinearMipmapLinearFilter),
      (this.texture.generateMipmaps = true),
      this.scene.add(this.buildStarLayer(2300, -38, -18, 62, 0.75, 711)),
      this.scene.add(this.buildStarLayer(650, -14, 10, 28, 1, 919)),
      this.cfg.layers.forEach((l, u) => {
        const o = this.makeLayerMaterial(l.opacity, !!l.absorb, u * 1.73),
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
  /* Barnard 68 (C7) : un globule sombre ne se voit que devant un fond dense. Il est posé devant un champ
     d'étoiles du bulbe galactique (Ophiuchus) : 80 000 étoiles derrière lui, une lueur d'étoiles non
     résolues, quelques étoiles devant. Pour chaque étoile, la colonne de poussière traversée est calculée
     (distance du rayon au centre du globule, cœur et enveloppe diffuse, A_V ≈ 35 au centre comme le vrai B68),
     puis l'extinction par canal suit la loi de Cardelli, Clayton et Mathis (R_V = 3,1) : le bord du nuage rougit
     les étoiles avant de les éteindre. Au maintien (ou avec le réglage), la vue passe en infrarouge proche
     (J, H, K en bleu, vert, rouge) : l'extinction y est 5 à 8 fois plus faible, les étoiles réapparaissent,
     rougies, à travers le nuage, comme sur les vraies observations. Couleurs des étoiles : corps noir × CIE 1931. */
  buildBarnard68() {
    this.ir = false;
    this.tenu = false;
    this.uIR = { value: 0 };
    const k = { value: new THREE.Vector3(...EXTINCTION_VISIBLE) },
      av = { value: 31 };
    this.uK = k;
    const commun = { uK: k, uAV: av, uIR: this.uIR, uRes: { value: 800 } };
    this.uRes = commun.uRes;
    const o = hasardGraine(68),
      etoiles = (nb, zMin, zMax, devant) => {
        const pos = new Float32Array(nb * 3),
          coul = new Float32Array(nb * 3),
          flux = new Float32Array(nb);
        for (let i = 0; i < nb; i++) {
          const z = zMin + o() * (zMax - zMin),
            D = 18 - z;
          ((pos[i * 3] = (o() * 2 - 1) * (0.86 * D + 9)),
            (pos[i * 3 + 1] = (o() * 2 - 1) * (0.62 * D + 7)),
            (pos[i * 3 + 2] = z));
          // champ du bulbe : étoiles G et F du disque devant le bulbe, géantes K, quelques A, B et M
          const r = o(),
            T =
              r < 0.34
                ? 5200 + o() * 800
                : r < 0.6
                  ? 6000 + o() * 1500
                  : r < 0.85
                    ? 4200 + o() * 1000
                    : r < 0.95
                      ? 7500 + o() * 9000
                      : 3300 + o() * 800,
            c = couleurCorpsNoir(T);
          coul.set(c, i * 3);
          // magnitudes : beaucoup d'étoiles faibles (N(<m) ∝ 10^(0,32 m)), éclat relatif en flux
          const m = Math.min(10, 10 + Math.log10(Math.max(1e-6, o())) / 0.32);
          flux[i] = Math.pow(10, -0.4 * m) * (devant ? 600 : 900) * (1 + 0.4 * Math.exp(-((pos[i * 3 + 1] + 0.3 * pos[i * 3]) ** 2) / (2 * (0.5 * D) ** 2)));
        }
        const g = new THREE.BufferGeometry();
        (g.setAttribute("position", new THREE.BufferAttribute(pos, 3)),
          g.setAttribute("teinte", new THREE.BufferAttribute(coul, 3)),
          g.setAttribute("flux", new THREE.BufferAttribute(flux, 1)));
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: commun,
          vertexShader: `
          ${GLSL_GLOBULE}
          attribute vec3 teinte;attribute float flux;uniform float uRes;
          varying vec3 vCol;
          void main(){
            vec4 w=modelMatrix*vec4(position,1.);
            float a=colonne(cameraPosition,w.xyz);
            vec3 t=exp(-.921*a*uK);
            vec3 c=mix(teinte,mix(teinte,vec3(.9,.92,.95),.45),uIR)*flux*t;
            float l=dot(c,vec3(.3,.5,.2));
            vec4 mv=viewMatrix*w;
            gl_Position=projectionMatrix*mv;
            if(l<.004){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;vCol=vec3(0.);return;}
            float px=uRes/800.;
            float s=clamp((1.1+1.5*sqrt(l))*px,1.,8.*px);
            gl_PointSize=s;
            vCol=c/(.62*s*s);
          }`,
          fragmentShader: `
          varying vec3 vCol;
          void main(){
            vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;
            vec3 c=vCol*(exp(-d*4.5)+.06*exp(-d*2.))*1.15;
            gl_FragColor=vec4(1.-exp(-c*1.5),1.);
          }`,
        });
        const pts = new THREE.Points(g, mat);
        return ((pts.renderOrder = devant ? 6 : 1), (pts.frustumCulled = false), pts);
      };
    // lueur des étoiles non résolues du bulbe, avec ses propres bandes sombres lointaines
    const lueur = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: commun,
      vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `
      ${GLSL_GLOBULE}
      varying vec3 vW;
      void main(){
        vec2 p=vW.xy*.018;
        float f=bruitGlobule(p*2.)*.5+bruitGlobule(p*4.3+3.)*.3+bruitGlobule(p*9.1+7.)*.2;
        float bande=smoothstep(.28,.7,bruitGlobule(p*1.6+vec2(4.,1.))+.25*bruitGlobule(p*5.+1.));
        float g=(.55+.75*f)*mix(1.,.35,bande)*(.75+.5*exp(-pow((vW.y+.3*vW.x)/60.,2.)));
        vec3 c=vec3(1.,.82,.62)*g*.09;
        float a=colonne(cameraPosition,vW);
        c*=exp(-.921*a*uK);
        gl_FragColor=vec4(c,1.);
      }`,
    });
    const fond = new THREE.Mesh(new THREE.PlaneGeometry(250, 180), lueur);
    ((fond.position.z = -78), (fond.renderOrder = 0), this.scene.add(fond));
    (this.scene.add(etoiles(8e4, -76, -14, false)), this.scene.add(etoiles(700, 3, 15, true)));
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
  onHoldChange(t) {
    this.tenu = !!t;
  }
  setOption(t, A) {
    if (t === "infrarouge") return void (this.ir = !!A);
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
    let p = 20 - this.currentDepth * 12.5;
    if (this.cfg.mode === "absorption") {
      // en portrait, on recule pour garder le globule entier avec son anneau d'étoiles rougies
      p /= Math.min(1, this.camera.aspect * 1.3);
      const v = (this.uIR.value = amortir(this.uIR.value, this.ir || this.tenu ? 1 : 0, 5, t));
      (this.uK.value.set(...EXTINCTION_VISIBLE.map((k, i) => melange(k, EXTINCTION_INFRAROUGE[i], v))),
        (this.uRes.value = n.domElement.height));
    }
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
        ? (t = this.uIR.value > 0.5 ? "Étoiles rougies vues à travers le nuage" : this.currentDepth > 0.5 ? "Bord du nuage, étoiles rougies" : "Silhouette sur le bulbe galactique")
        : this.cfg.mode === "shell"
          ? (t = this.currentDepth > 0.5 ? "Filaments de la coquille interne" : "Enveloppes elliptiques")
          : this.cfg.mode === "reflection"
            ? (t = this.currentDepth > 0.5 ? "Filaments proches de Mérope" : "Poussière diffusante")
            : this.cfg.mode === "remnant"
              ? (t = this.currentDepth > 0.5 ? "Réseau de filaments & pulsar" : "Plasma diffus du rémanent")
              : (t = this.currentDepth > 0.5 ? "Parois de la cavité & piliers sombres" : "Cavité du Trapèze"),
      {
        ...(this.cfg.mode === "absorption" && {
          alt: {
            status: [
              { label: "Au centre, la poussière éteint", value: "35 magnitudes en lumière visible, 4 en infrarouge (bande K)" },
              {
                label: "vue :",
                value: this.uIR.value > 0.5 ? "infrarouge proche (J, H, K)" : "lumière visible (maintiens pour l’infrarouge)",
              },
            ],
            actions: [],
            options: [{ type: "toggle", key: "infrarouge", label: "Infrarouge", value: !!this.ir }],
          },
        }),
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
/* L'ancienne entrée « Les draperies de gaz » (catalogue : « cloud ») : en attendant son retrait du catalogue,
   elle montre la nébuleuse fusionnée, en palette bicolore (le rendu par défaut des draperies), au lieu de la
   marche de rayons plein écran. Même contrat d'optique (init, frame, options, actions, status). */
class OptiqueDraperies {
  id = "nebula";
  number = 4;
  title = "La nébuleuse";
  subtitle = "Replis éclairés, voiles ténus et poussière dense, vus à plusieurs profondeurs";
  gestures = "Glisse : se déplacer dans le nuage · Pince : avancer ou reculer · Maintiens : faire couler la matière";
  nature = "Mise en scène : nébuleuse d'émission en strates, en couleurs naturelles ou en palettes de filtres.";
  options = [{ type: "choice", key: "palette", label: "Filtres", value: "hao", choices: PALETTES_NEBULEUSE }];
  actions = [{ id: "home", label: "Recentrer" }];
  renderer;
  scene;
  w = 0;
  h = 0;
  init(t, A) {
    ((this.renderer = A), (this.scene = new SceneNebuleuse()));
  }
  frame(t) {
    const { dt: A, time: p, input: n } = t;
    (this.w
      ? (this.w !== t.width || this.h !== t.height) && this.scene.resize(t.width, t.height)
      : (this.scene.init(this.renderer, t.width, t.height),
        this.scene.setOption("palette", this.options[0].value),
        this.scene.uPalette.value.set(0, 1, 0)),
      (this.w = t.width),
      (this.h = t.height),
      (n.dx || n.dy) && this.scene.onDrag(n.dx, n.dy),
      n.pinch !== 1 && this.scene.onPinch(Math.log(n.pinch)),
      this.scene.onHoldChange(n.holding),
      this.scene.update(A, p, this.renderer));
  }
  setOption(t, A) {
    t === "palette" && ((this.options[0].value = String(A)), this.scene.setOption("palette", String(A)));
  }
  getOption(t) {
    if (t === "palette") return this.options[0].value;
  }
  action(t) {
    t === "home" && this.scene.setOption("reset", true);
  }
  status() {
    return [{ label: "Palette", value: this.options[0].value === "vraies" ? "naturelle" : "de filtres" }];
  }
  dispose() {
    this.scene.dispose();
  }
}
