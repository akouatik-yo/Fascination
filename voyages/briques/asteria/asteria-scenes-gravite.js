/* Astéria — famille « Lumière et gravité » : le trou noir (SceneTrouNoir, qui reprend la vue rasante de l'ancienne
   lentille), la vitesse de la lumière (SceneVitesseLumiere, qui reprend le panorama de l'ancienne traversée) et le
   pulsar (ScenePulsar). OptiqueLentille et OptiqueTraversee ne sont plus que des passerelles vers ces deux scènes,
   le temps que le catalogue retire les doublons « lens » et « warp ». Les familles stellaires sont dans
   asteria-scenes-mondes.js (SceneDiverse). */

/* Couleur d'un corps noir : spectre de Planck intégré sur les fonctions colorimétriques CIE 1931 (approximation
   analytique à lobes gaussiens de Wyman, Sloan et Shirley, 2013), puis XYZ → sRGB linéaire (D65), normalisée au
   canal le plus fort. Sert au disque du trou noir, aux étoiles de la vitesse de la lumière et aux familles stellaires. */
function planckCieLineaire(kelvin) {
  const lobe = (x, m, s1, s2) => {
    const t = (x - m) / (x < m ? s1 : s2);
    return Math.exp(-0.5 * t * t);
  };
  let X = 0,
    Y = 0,
    Z = 0;
  for (let nm = 380; nm <= 780; nm += 5) {
    const l = nm * 1e-9,
      B = 1 / (Math.pow(l * 1e6, 5) * (Math.exp(1.4387769e-2 / (l * kelvin)) - 1));
    X += B * (1.056 * lobe(nm, 599.8, 37.9, 31.0) + 0.362 * lobe(nm, 442.0, 16.0, 26.7) - 0.065 * lobe(nm, 501.1, 20.4, 26.2));
    Y += B * (0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1));
    Z += B * (1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8));
  }
  const r = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z),
    g = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z),
    b = Math.max(0, 0.0557 * X - 0.204 * Y + 1.057 * Z),
    m = Math.max(r, g, b, 1e-30);
  return [r / m, g / m, b / m];
}
/* Couleur d'un mélange de raies d'émission [[nm, poids], …] : mêmes fonctions CIE, XYZ → sRGB linéaire, ramenée
   dans la gamme par ajout de blanc puis normalisée (comme les couleurs de Nimbus). Sert aux aurores et à l'éclipse. */
function couleurRaies(raies) {
  const lobe = (x, m, s1, s2) => {
    const t = (x - m) / (x < m ? s1 : s2);
    return Math.exp(-0.5 * t * t);
  };
  let X = 0,
    Y = 0,
    Z = 0;
  for (const [nm, w] of raies) {
    X += w * (1.056 * lobe(nm, 599.8, 37.9, 31.0) + 0.362 * lobe(nm, 442.0, 16.0, 26.7) - 0.065 * lobe(nm, 501.1, 20.4, 26.2));
    Y += w * (0.821 * lobe(nm, 568.8, 46.9, 40.5) + 0.286 * lobe(nm, 530.9, 16.3, 31.1));
    Z += w * (1.217 * lobe(nm, 437.0, 11.8, 36.0) + 0.681 * lobe(nm, 459.0, 26.0, 13.8));
  }
  let c = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
  const m = Math.min(...c);
  m < 0 && (c = c.map((v) => v - m));
  const M = Math.max(...c) || 1;
  return c.map((v) => v / M);
}
/* Table de 256 températures (1 000 K à 40 000 K, pas logarithmique), en texture : corpsNoir(K) dans les nuanceurs. */
const PLANCK_TABLE = (() => {
  const d = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const c = planckCieLineaire(1000 * Math.pow(40, i / 255));
    d.set([Math.round(c[0] * 255), Math.round(c[1] * 255), Math.round(c[2] * 255), 255], i * 4);
  }
  return d;
})();
function texturePlanck() {
  const t = new THREE.DataTexture(PLANCK_TABLE, 256, 1, THREE.RGBAFormat);
  ((t.magFilter = THREE.LinearFilter), (t.minFilter = THREE.LinearFilter), (t.needsUpdate = true));
  return t;
}
const GLSL_PLANCK = `
uniform sampler2D uPlanck;
vec3 corpsNoir(float K) {
  float u = clamp(log(max(K, 1.0) / 1000.0) / log(40.0), 0.0, 1.0);
  return texture2D(uPlanck, vec2((u * 255.0 + 0.5) / 256.0, 0.5)).rgb;
}
`;
let SceneTrouNoir = class {
  dprMultiplier = 0.85;
  scene;
  camera;
  material;
  quad;
  plasmaTex;
  targetAzimuth = 0.3;
  currentAzimuth = 0.3;
  targetElevation = 0.13;
  currentElevation = 0.13;
  targetDist = 23.5;
  currentDist = 23.5;
  viewMode = "profile";
  userInteracted = false;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()), (this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)));
    const p = new THREE.TextureLoader();
    ((this.plasmaTex = p.load(IMG_PLASMA_DISQUE)),
      (this.plasmaTex.wrapS = THREE.RepeatWrapping),
      (this.plasmaTex.wrapT = THREE.RepeatWrapping),
      (this.plasmaTex.minFilter = THREE.LinearFilter),
      (this.plasmaTex.magFilter = THREE.LinearFilter),
      (this.plasmaTex.generateMipmaps = false),
      (this.plasmaTex.colorSpace = THREE.SRGBColorSpace),
      (this.material = new THREE.ShaderMaterial({
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uResolution: { value: new THREE.Vector2(A, n) },
          uTime: { value: 0 },
          uCamPos: { value: new THREE.Vector3(0, 2.4, 17.3) },
          uPlasma: { value: this.plasmaTex },
          uPlanck: { value: (this.planckTex = texturePlanck()) },
          uPano: { value: (this.panoTex = new THREE.Texture()) },
          uPanoOn: { value: 0 },
          uFocal: { value: 1.18 },
        },
        vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
        fragmentShader: `
        precision highp float;

        uniform vec2 uResolution;
        uniform float uTime;
        uniform vec3 uCamPos;
        uniform sampler2D uPlasma;
        uniform sampler2D uPano;
        uniform float uPanoOn;
        uniform float uFocal;
        ${GLSL_PLANCK}

        varying vec2 vUv;

        const float RS = 1.0;          // rayon de Schwarzschild
        const float DISK_IN = 3.0;     // bord intérieur : dernière orbite circulaire stable (3 RS)
        const float DISK_OUT = 11.4;   // Outer accretion disk radius
        const float PI = 3.14159265359;

        // Hash for crisp lensed background stars
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        // Gravitationally lensed deep-space celestial sphere sampled along final bent ray direction
        vec3 sampleSky(vec3 dir) {
          vec3 d = normalize(dir);
          vec3 col = vec3(0.006, 0.009, 0.016);

          // Panorama de la Voie lactée (celui de la vitesse de la lumière), courbé par le trou noir
          vec2 tuv = vec2(atan(d.x, -d.z) / (2.0 * PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5);
          col += texture2D(uPano, tuv).rgb * uPanoOn * 0.12;

          // Faint tilted galactic band for subtle lensing warp readability
          float band = exp(-pow(abs(dot(d, normalize(vec3(0.28, 0.88, -0.38)))) * 4.5, 2.0));
          float dustWave = sin(d.x * 7.0 + d.z * 5.0) * 0.5 + 0.5;
          col += vec3(0.032, 0.044, 0.072) * band * (0.55 + 0.45 * dustWave);

          // Multi-scale crisp pinpoint stars on spherical grid cells
          vec3 grid1 = floor(d * 170.0);
          vec3 f1 = fract(d * 170.0) - 0.5;
          float h1 = hash31(grid1);
          if (h1 > 0.968) {
            float star = exp(-dot(f1, f1) * 44.0);
            float temp = fract(h1 * 137.5);
            vec3 sCol = mix(vec3(1.0, 0.82, 0.64), vec3(0.72, 0.88, 1.0), temp);
            col += sCol * star * (0.65 + 0.85 * fract(h1 * 53.1));
          }

          vec3 grid2 = floor(d * 85.0);
          vec3 f2 = fract(d * 85.0) - 0.5;
          float h2 = hash31(grid2 + 19.7);
          if (h2 > 0.986) {
            float star = exp(-dot(f2, f2) * 58.0);
            vec3 sCol = mix(vec3(1.0, 0.88, 0.72), vec3(0.76, 0.90, 1.0), fract(h2 * 91.3));
            col += sCol * star * 1.45;
          }

          return col;
        }

        // Evaluate relativistic accretion disk emission + opacity at equatorial crossing hit
        vec4 evalDisk(vec3 hit, vec3 rayDir) {
          float r = length(hit.xz);
          if (r < DISK_IN || r > DISK_OUT) return vec4(0.0);

          float radialNorm = (r - DISK_IN) / (DISK_OUT - DISK_IN);
          // Profil de Novikov et Thorne : flux nul à 3 RS, maximal vers 4,1 RS (normalisé à 1)
          float xin = DISK_IN / r;
          float fNT = max(0.0, 1.0 - sqrt(xin)) * xin * xin * xin / 0.0567;
          float innerFade = smoothstep(DISK_IN, DISK_IN + 0.3, r) * pow(fNT, 0.3);
          float outerFade = pow(clamp(1.0 - radialNorm, 0.0, 1.0), 1.65);

          // Keplerian differential angular velocity: inner rings whip faster than outer rings!
          float omega = 1.95 / pow(r, 1.35);
          float angle = atan(hit.z, hit.x);
          float shearedAngle = angle + uTime * omega + 4.8 / pow(r, 0.65);

          // Sample generated accretion-plasma.jpg seamlessly along polar sheared coordinates
          vec2 uv1 = vec2(shearedAngle / (2.0 * PI), radialNorm * 1.35);
          vec2 uv2 = vec2(shearedAngle / (2.0 * PI) * 2.0 - uTime * 0.035, radialNorm * 2.2 + 0.3);

          vec3 tex1 = texture2D(uPlasma, uv1).rgb;
          vec3 tex2 = texture2D(uPlasma, uv2).rgb;
          float filaments = dot(tex1, vec3(0.35, 0.45, 0.20)) * 0.72 + dot(tex2, vec3(0.3, 0.4, 0.3)) * 0.48;

          // Concentric magneto-rotational ring structure
          float rings = 0.68 + 0.32 * sin(r * 4.6 - uTime * 0.55 + filaments * 3.0);
          float density = innerFade * outerFade * (0.28 + 0.95 * filaments) * rings;

          // Relativistic Keplerian orbital velocity & Doppler beaming
          float beta = sqrt(0.5 * RS / max(r, 2.2));
          float gamma = inversesqrt(max(0.08, 1.0 - beta * beta));
          // Counter-clockwise orbital tangent in XZ plane
          vec3 orbDir = normalize(vec3(-hit.z, 0.0, hit.x));
          // Photon travels along rayDir (from camera to disk), so photon approaching camera has direction -rayDir
          float mu = dot(normalize(-rayDir), orbDir);
          float doppler = 1.0 / (gamma * max(0.22, 1.0 - beta * mu));
          // Gravitational redshift near horizon
          float gravRedshift = sqrt(max(0.12, 1.0 - RS / max(r, 1.05)));
          float gFactor = clamp(doppler * gravRedshift, 0.25, 2.35);

          // Température émise ∝ flux^1/4 (5 000 K au maximum du profil, choix de lisibilité), vue décalée par g ;
          // intensité bolométrique ∝ g^4, adoucie en g^2,7 pour que le côté qui s'éloigne reste lisible
          float boost = pow(gFactor, 2.7);
          float tObs = 5000.0 * pow(fNT, 0.25) * gFactor;
          vec3 body = corpsNoir(tObs);
          vec3 col = body * (.8 + .63 * tex1) * density * boost * 4.2;
          col += corpsNoir(2600.0 * gFactor) * outerFade * innerFade * .2;

          // Liseré au maximum d'émission (vers 4,1 RS), là où le gaz est le plus chaud
          float iscoGlow = exp(-pow(abs(r - 4.1) * 1.6, 2.0)) * 0.45 * boost;
          col += corpsNoir(tObs * 1.15) * iscoGlow;

          float alpha = clamp(density * 1.45, 0.0, 0.96);
          return vec4(col, alpha);
        }

        void main() {
          vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);

          // Construct camera basis looking at black hole origin (0,0,0)
          vec3 ro = uCamPos;
          vec3 forward = normalize(-ro);
          vec3 worldUp = vec3(0.0, 1.0, 0.0);
          vec3 right = normalize(cross(forward, worldUp));
          vec3 up = cross(right, forward);

          // Ray direction calibrated so full 11.4 RS accretion disk frames gracefully on both portrait and landscape tablets
          vec3 rd = normalize(forward * uFocal + right * uv.x + up * uv.y);

          // Conserved photon angular momentum squared: h^2 = |r x v|^2
          vec3 angMom = cross(ro, rd);
          float h2 = dot(angMom, angMom);

          vec3 pos = ro;
          vec3 vel = rd;

          vec3 accumLight = vec3(0.0);
          float transmittance = 1.0;
          bool captured = false;
          float minR = 1e6;

          // Schwarzschild null geodesic Leapfrog / RK2 integration (96 adaptive steps)
          for (int i = 0; i < 96; i++) {
            float r = length(pos);
            minR = min(minR, r);

            if (r < RS * 1.02) {
              captured = true;
              break;
            }
            if (r > 46.0 && dot(pos, vel) > 0.0) {
              break;
            }

            // Adaptive geodesic step: fine near photon sphere, larger far away
            float dt = clamp(r * 0.108, 0.06, 1.12);
            // Refine step when approaching equatorial disk plane y = 0
            if (r < DISK_OUT + 2.5 && abs(pos.y) < 1.2) {
              dt = min(dt, max(0.12 + r*.027, abs(pos.y) * 0.56 + 0.08));
            }

            // RK2 midpoint geodesic step: d2x/dl2 = -1.5 * RS * h2 * x / r^5
            float r2 = r * r;
            vec3 acc1 = (-1.5 * RS * h2 / (r2 * r2 * r)) * pos;
            vec3 midPos = pos + vel * (dt * 0.5);
            vec3 midVel = vel + acc1 * (dt * 0.5);
            float mr = length(midPos);
            float mr2 = mr * mr;
            vec3 acc2 = (-1.5 * RS * h2 / (mr2 * mr2 * mr)) * midPos;

            vec3 nextPos = pos + midVel * dt;
            vec3 nextVel = vel + acc2 * dt;

            // Detect exact crossing of equatorial accretion disk plane (y = 0)
            if (pos.y * nextPos.y <= 0.0 && i > 0) {
              float frac = abs(pos.y) / max(1e-5, abs(pos.y - nextPos.y));
              vec3 hit = mix(pos, nextPos, frac);
              vec4 diskSample = evalDisk(hit, vel);
              accumLight += diskSample.rgb * transmittance;
              transmittance *= (1.0 - diskSample.a * 0.72);
              if (transmittance < 0.02) {
                break;
              }
            }

            // Subtle volumetric hot corona glow hugging the photon sphere (r ~ 1.5 RS)
            if (r < 4.5 && r > 1.05) {
              float corona = exp(-pow(abs(r - 1.52) * 3.8, 2.0)) * 0.011 * dt;
              accumLight += vec3(1.0, 0.74, 0.44) * corona * transmittance;
            }

            pos = nextPos;
            vel = nextVel;
          }

          // Background gravitationally lensed stars & galactic band for escaped photons
          if (!captured) {
            accumLight += sampleSky(vel) * transmittance;

            // Crisp thin photon ring at impact parameter b_crit = sqrt(27)/2 * RS (~2.598 RS)
            // Photons grazing r_min ~ 1.5 RS produce an intense razor-thin lensed ring!
            float ringGlow = exp(-pow(abs(minR - 1.505) * 14.0, 2.0)) * 0.95;
            accumLight += vec3(1.0, 0.86, 0.68) * ringGlow * transmittance;
          }

          // Filmic ACES-like tone mapping: preserves deep shadow black AND bright Doppler highlights!
          float delta=abs(sqrt(h2)-2.598*RS);
          float beam=(exp(-delta*15.)*.19+exp(-delta*2.)*.065)*transmittance;
          accumLight+=vec3(1.,.62,.31)*beam;
          vec3 col = accumLight;
          col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
          col = pow(clamp(col, 0.0, 1.0), vec3(0.96));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      })),
      (this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material)),
      this.scene.add(this.quad));
    typeof IMG_TRANSITION_VOIE_LACTEE == "string" &&
      new THREE.TextureLoader().load(IMG_TRANSITION_VOIE_LACTEE, (q) => {
        if (!this.material) return;
        ((this.panoTex.image = q.image),
          (this.panoTex.colorSpace = THREE.SRGBColorSpace),
          (this.panoTex.wrapS = THREE.RepeatWrapping),
          (this.panoTex.generateMipmaps = false),
          (this.panoTex.minFilter = THREE.LinearFilter),
          (this.panoTex.needsUpdate = true),
          (this.material.uniforms.uPanoOn.value = 1),
          q.dispose());
      });
    this.resize(A, n);
  }
  resize(t, A) {
    // En portrait, focale plus courte : le disque entier tient dans la largeur
    (this.material.uniforms.uResolution.value.set(t, A),
      (this.material.uniforms.uFocal.value = 1.18 * (t < A ? Math.max(0.84, t / A + 0.3) : 1)));
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.viewMode = "free"),
      (this.targetAzimuth -= t * 0.006),
      (this.targetElevation = borne(this.targetElevation + A * 0.006, -1.42, 1.42)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDist = borne(this.targetDist * (1 - t * 0.42), 13, 36)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "viewMode" &&
      typeof A == "string" &&
      ((this.userInteracted = true),
      A === "profile"
        ? ((this.viewMode = "profile"), (this.targetElevation = 0.06), (this.targetDist = 23))
        : A === "oblique"
          ? ((this.viewMode = "oblique"), (this.targetElevation = 0.36), (this.targetDist = 24))
          : A === "polar" &&
            ((this.viewMode = "polar"), (this.targetElevation = 1.38), (this.targetDist = 26.5)));
  }
  update(t, A, n) {
    (this.userInteracted ||
      ((this.targetAzimuth += t * 0.11), (this.targetElevation = 0.13 + Math.sin(A * 0.24) * 0.12)),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 6, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 5.5, t)),
      (this.currentDist = amortir(this.currentDist, this.targetDist, 6, t)));
    const p = Math.cos(this.currentElevation);
    this.material.uniforms.uCamPos.value.set(
      Math.sin(this.currentAzimuth) * p * this.currentDist,
      Math.sin(this.currentElevation) * this.currentDist,
      Math.cos(this.currentAzimuth) * p * this.currentDist,
    );
    const u = new THREE.Vector2();
    (n.getDrawingBufferSize(u),
      this.material.uniforms.uResolution.value.copy(u),
      (this.material.uniforms.uTime.value = A),
      n.render(this.scene, this.camera));
  }
  getTelemetry() {
    const t = borne(Math.round(90 - (Math.abs(this.currentElevation) * 180) / Math.PI), 0, 90),
      A = ((Math.round((this.currentAzimuth * 180) / Math.PI) % 360) + 360) % 360,
      n = Math.sin((t * Math.PI) / 180),
      p = 0.41,
      u = 1 / ((1 / Math.sqrt(1 - p * p)) * (1 - p * n));
    return {
      blackhole: {
        inclinationDeg: t,
        azimuthDeg: A,
        viewMode: this.viewMode,
        iscoSpeedC: 0.41,
        dopplerBoostMax: Number(Math.pow(u, 3).toFixed(1)),
      },
    };
  }
  dispose() {
    (this.plasmaTex?.dispose(),
      this.planckTex?.dispose(),
      this.panoTex?.dispose(),
      this.quad?.geometry.dispose(),
      this.material?.dispose(),
      (this.material = null));
  }
};
/* La vitesse de la lumière (fusion de « Vitesse lumière » et de « La traversée de la Voie lactée ») : le panorama
   de la Voie lactée au repos, puis l'aberration relativiste exacte (le ciel se resserre vers l'avant) et l'effet
   Doppler (couleur de corps noir décalée, Planck × CIE ; brillance qui monte à l'avant, s'éteint à l'arrière).
   Au-delà de 0,9995 c, maintenir encore déclenche le saut hyperspatial (fiction), qui débouche sur un autre ciel. */
let SceneVitesseLumiere = class {
  dprMultiplier = 1;
  scene;
  camera;
  bgQuadScene;
  bgCamera;
  bgMat;
  starMat;
  starPoints;
  planckTex;
  panoTex;
  isHolding = false;
  manualThrust = null;
  speedParam = 0;
  beta = 0;
  gamma = 1;
  sfPhase = 0;
  sfActive = false;
  sfHoldCharge = 0;
  sectorIndex = 1;
  sectorSeed = 0;
  targetYaw = 0;
  targetPitch = 0;
  currentYaw = 0;
  currentPitch = 0;
  init(t, A, n) {
    ((this.planckTex = texturePlanck()), (this.panoTex = new THREE.Texture()));
    typeof IMG_TRANSITION_VOIE_LACTEE == "string" &&
      new THREE.TextureLoader().load(IMG_TRANSITION_VOIE_LACTEE, (q) => {
        if (!this.bgMat) return;
        ((this.panoTex.image = q.image),
          (this.panoTex.colorSpace = THREE.SRGBColorSpace),
          (this.panoTex.wrapS = THREE.RepeatWrapping),
          (this.panoTex.generateMipmaps = false),
          (this.panoTex.minFilter = THREE.LinearFilter),
          (this.panoTex.needsUpdate = true),
          (this.bgMat.uniforms.uPanoOn.value = 1),
          q.dispose());
      });
    ((this.bgQuadScene = new THREE.Scene()),
      (this.bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)),
      (this.bgMat = new THREE.ShaderMaterial({
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uResolution: { value: new THREE.Vector2(A, n) },
          uTime: { value: 0 },
          uBeta: { value: 0 },
          uGamma: { value: 1 },
          uSfPhase: { value: 0 },
          uCharge: { value: 0 },
          uSectorSeed: { value: 0 },
          uLook: { value: new THREE.Vector2(0, 0) },
          uTanHalf: { value: Math.tan((31 * Math.PI) / 180) },
          uPano: { value: this.panoTex },
          uPanoOn: { value: 0 },
          uPlanck: { value: this.planckTex },
        },
        vertexShader: `
        void main() {
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
        fragmentShader: `
        precision highp float;
        uniform vec2 uResolution;
        uniform float uTime;
        uniform float uBeta;
        uniform float uGamma;
        uniform float uSfPhase;
        uniform float uCharge;
        uniform float uSectorSeed;
        uniform vec2 uLook;
        uniform float uTanHalf;
        uniform sampler2D uPano;
        uniform float uPanoOn;
        ${GLSL_PLANCK}

        const float PI = 3.14159265359;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        vec2 tourne(vec2 v, float a) {
          float c = cos(a), s = sin(a);
          return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
        }

        void main() {
          vec2 ndc = gl_FragCoord.xy / uResolution * 2.0 - 1.0;
          float aspect = uResolution.x / uResolution.y;
          // Direction observée, dans le repère du vaisseau (qui file vers -z), regard tourné comme la caméra des étoiles
          vec3 o = normalize(vec3(ndc.x * uTanHalf * aspect, ndc.y * uTanHalf, -1.0));
          o.yz = tourne(o.yz, uLook.y);
          o.xz = tourne(o.xz, -uLook.x);

          // Aberration inverse : d'où vient vraiment la lumière vue dans la direction o
          float cT = -o.z;
          float cS = clamp((cT - uBeta) / (1.0 - uBeta * cT), -1.0, 1.0);
          float sS = sqrt(max(0.0, 1.0 - cS * cS));
          float sT = sqrt(max(1e-6, 1.0 - cT * cT));
          vec3 s = vec3(o.x / sT * sS, o.y / sT * sS, -cS);
          // Facteur Doppler de la direction observée
          float D = 1.0 / (uGamma * (1.0 - uBeta * cT));

          // Ciel du secteur courant (il change après chaque saut, comme les étoiles)
          s.yz = tourne(s.yz, uSectorSeed * 1.1);
          s.xz = tourne(s.xz, uSectorSeed * 1.9 + uTime * 0.008);
          vec2 tuv = vec2(atan(s.x, -s.z) / (2.0 * PI) + 0.5, asin(clamp(s.y, -1.0, 1.0)) / PI + 0.5);
          vec3 col = texture2D(uPano, tuv).rgb * uPanoOn * 0.8 + vec3(0.004, 0.006, 0.012);

          // Doppler : la lumière d'un ciel à ~5 500 K vue à 5 500 K × D (Planck × CIE), brillance ∝ D^2,5 (bornée)
          vec3 ref = corpsNoir(5500.0);
          vec3 dec = corpsNoir(5500.0 * D) / ref;
          float vis = smoothstep(700.0, 1600.0, 5500.0 * D);
          col *= dec * vis * clamp(pow(D, 2.5), 0.0, 14.0);

          vec2 centered = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y) - uLook * 0.25;
          float r = length(centered);
          float angle = atan(centered.y, centered.x);

          // Tension avant le saut : un anneau qui se resserre
          if (uCharge > 0.01 && uSfPhase < 0.01) {
            float ringR = mix(0.42, 0.15, uCharge);
            float ring = exp(-pow((r - ringR) * 26.0, 2.0)) * uCharge;
            col += vec3(0.55, 0.85, 1.0) * ring * 0.7;
          }

          // Saut hyperspatial (fiction) : onde prismatique, tunnel replié, puis émergence dans un autre ciel
          if (uSfPhase > 0.001) {
            float snapT = clamp(uSfPhase / 0.28, 0.0, 1.0);
            float shockR = snapT * 1.45;
            float ringR = exp(-pow((r - shockR * 1.04) * 24.0, 2.0));
            float ringG = exp(-pow((r - shockR * 1.00) * 26.0, 2.0));
            float ringB = exp(-pow((r - shockR * 0.96) * 24.0, 2.0));
            col += vec3(ringR * 1.1, ringG * 0.95, ringB * 1.35) * sin(snapT * PI) * 1.1;

            float tunnelEnv = smoothstep(0.10, 0.28, uSfPhase) * (1.0 - smoothstep(0.72, 0.92, uSfPhase));
            if (tunnelEnv > 0.001) {
              float invR = 1.0 / max(r, 0.045);
              float flow = uTime * 3.8 + uSfPhase * 18.0;
              float twist = angle + invR * 0.28 * sin(uSfPhase * PI);
              float meridians = pow(0.5 + 0.5 * cos(twist * 12.0 + sin(invR * 1.5 - flow) * 1.2), 6.0);
              // bruit pris sur le cercle (cos, sin) : pas de couture à l'angle ±π
              vec2 dirA = vec2(cos(angle), sin(angle));
              float ripples = 0.5 + 0.5 * sin(invR * 3.2 - flow * 2.2 + noise(dirA * 2.6 + invR * 0.6) * 3.5);
              float fineStreaks = noise(dirA * 8.0 + vec2(invR * 1.4 - flow * 2.8));
              vec3 foldCol = mix(vec3(0.06, 0.34, 0.88), vec3(0.18, 0.86, 0.96), ripples);
              foldCol = mix(foldCol, vec3(0.72, 0.42, 0.98), smoothstep(0.45, 0.9, fineStreaks));
              foldCol += vec3(1.0, 0.80, 0.44) * meridians * (0.45 + 0.55 * ripples);
              float wallMask = smoothstep(0.03, 0.26, r) * (1.0 - smoothstep(0.16, 1.35, r));
              float centerCore = exp(-r * r * 36.0) * 1.1;
              col = mix(col, vec3(0.01, 0.02, 0.05), tunnelEnv * 0.85);
              col += foldCol * wallMask * (0.55 + 0.85 * fineStreaks) * tunnelEnv * 1.2;
              col += vec3(0.78, 0.94, 1.0) * centerCore * tunnelEnv;
            }
            float emergeT = clamp((uSfPhase - 0.76) / 0.24, 0.0, 1.0);
            if (emergeT > 0.0) {
              float flash = sin(emergeT * PI);
              float iris = exp(-pow((r - emergeT * 1.2) * 10.0, 2.0));
              col += vec3(0.75, 0.92, 1.0) * (flash * 0.25 * exp(-r * 1.5) + iris * flash * 0.6);
            }
          }

          // Épaule douce : l'avant éblouit sans que tout l'écran tourne au blanc
          col = 1.0 - exp(-col * 1.2);
          gl_FragColor = vec4(pow(col, vec3(1.0 / 1.15)), 1.0);
        }
      `,
      })),
      this.bgQuadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bgMat)),
      (this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(62, A / n, 0.1, 400)),
      this.camera.position.set(0, 0, 0),
      this.buildStarfield());
  }
  buildStarfield() {
    const t = hasardGraine(299792458),
      A = 6e3,
      n = new Float32Array(A * 3),
      p = new Float32Array(A),
      l = new Float32Array(A),
      u = new Float32Array(A);
    for (let i = 0; i < A; i++) {
      const g = t() * 2 - 1,
        d = t() * Math.PI * 2,
        O = Math.sqrt(1 - g * g);
      ((n[i * 3] = O * Math.cos(d)), (n[i * 3 + 1] = O * Math.sin(d)), (n[i * 3 + 2] = g));
      // température de surface (K) : beaucoup de naines K et M, quelques étoiles chaudes
      const I = t();
      ((p[i] = I < 0.45 ? 3000 + t() * 1800 : I < 0.85 ? 4800 + t() * 2400 : 7200 + Math.pow(t(), 2) * 18000),
        (l[i] = 1.0 + Math.pow(t(), 3) * 3.4),
        (u[i] = t() * 6.283));
    }
    const o = new THREE.BufferGeometry();
    (o.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      o.setAttribute("aTemp", new THREE.BufferAttribute(p, 1)),
      o.setAttribute("aSize", new THREE.BufferAttribute(l, 1)),
      o.setAttribute("aPhase", new THREE.BufferAttribute(u, 1)),
      (this.starMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uBeta: { value: 0 },
          uGamma: { value: 1 },
          uSfPhase: { value: 0 },
          uSectorSeed: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uPlanck: { value: this.planckTex },
        },
        vertexShader: `
        attribute float aTemp;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uBeta;
        uniform float uGamma;
        uniform float uSfPhase;
        uniform float uSectorSeed;
        uniform float uPixelRatio;
        ${GLSL_PLANCK}
        varying vec3 vColor;
        varying float vAlpha;
        varying float vStreak;

        void main() {
          vec3 d = normalize(position);
          float rotY = uSectorSeed * 1.9 + uTime * 0.008;
          float rotX = uSectorSeed * 1.1;
          float cy = cos(rotY), sy = sin(rotY);
          d.xz = mat2(cy, -sy, sy, cy) * d.xz;
          float cx = cos(rotX), sx = sin(rotX);
          d.yz = mat2(cx, -sx, sx, cx) * d.yz;

          // Aberration relativiste exacte (le vaisseau file vers -z)
          float cosTheta = -d.z;
          vec2 xy = d.xy;
          float sinTheta = length(xy);
          vec2 xyDir = sinTheta > 1e-4 ? xy / sinTheta : vec2(1.0, 0.0);
          float denom = max(0.001, 1.0 + uBeta * cosTheta);
          float cosPrime = (cosTheta + uBeta) / denom;
          float sinPrime = sinTheta / (uGamma * denom);
          vec3 obsDir = normalize(vec3(xyDir * sinPrime, -cosPrime));

          // Effet Doppler : D = γ (1 + β cos θ), température vue = T × D, couleur de corps noir (Planck × CIE)
          float doppler = uGamma * denom;
          float tVue = aTemp * doppler;
          float boost = clamp(pow(doppler, 1.35), 0.12, 3.2);
          float visible = smoothstep(900.0, 1800.0, tVue); // trop rougies : dans l'infrarouge
          vec3 starCol = corpsNoir(tVue);

          float sfTunnel = smoothstep(0.12, 0.30, uSfPhase) * (1.0 - smoothstep(0.72, 0.90, uSfPhase));
          if (sfTunnel > 0.01) {
            float radialFlow = fract(aPhase / 6.283 + uTime * 1.65);
            vec3 tunnelPos = vec3(xyDir * (6.0 + sinPrime * 34.0), mix(-140.0, -4.0, radialFlow));
            obsDir = normalize(tunnelPos);
            starCol = mix(starCol, vec3(0.58, 0.92, 1.0), 0.65 * sfTunnel);
          }

          float twinkle = 0.94 + 0.06 * sin(uTime * 2.4 + aPhase * 7.0);
          vColor = starCol * twinkle;
          vAlpha = clamp(0.62 * boost * visible, 0.0, 1.0);
          vStreak = sfTunnel;

          vec4 mvPos = modelViewMatrix * vec4(obsDir * 120.0, 1.0);
          float ptSize = aSize * uPixelRatio * (0.85 + 0.42 * min(boost, 2.2)) * (1.0 + sfTunnel * 1.3);
          gl_PointSize = clamp(ptSize, 1.2, 18.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
        fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vStreak;
        void main() {
          if (vAlpha < 0.01) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float r2 = dot(uv, uv);
          if (r2 > 0.25) discard;
          float core = exp(-r2 * 44.0);
          float halo = exp(-r2 * 10.0) * (0.34 + vStreak * 0.45);
          gl_FragColor = vec4(vColor * (1.0 + core * 0.5), (core + halo) * vAlpha);
        }
      `,
      })),
      (this.starPoints = new THREE.Points(o, this.starMat)),
      (this.starPoints.frustumCulled = false),
      this.scene.add(this.starPoints));
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)),
      this.camera.updateProjectionMatrix(),
      this.bgMat.uniforms.uResolution.value.set(t, A));
  }
  onDrag(t, A) {
    ((this.targetYaw = borne(this.targetYaw - t * 0.0022, -0.52, 0.52)),
      (this.targetPitch = borne(this.targetPitch - A * 0.0022, -0.38, 0.38)));
  }
  onPinch(t) {}
  onHoldChange(t) {
    ((this.isHolding = t), t && (this.manualThrust = null));
  }
  setOption(t, A) {
    t === "holdAccelerate" && typeof A == "boolean"
      ? ((this.isHolding = A), A && (this.manualThrust = null))
      : t === "thrust" && typeof A == "number"
        ? ((this.manualThrust = borne(A, 0, 1)), A >= 0.99 && !this.sfActive && this.triggerSciFiJump())
        : t === "triggerJump"
          ? this.triggerSciFiJump()
          : t === "brake" &&
            ((this.isHolding = false),
            (this.manualThrust = null),
            (this.sfActive = false),
            (this.sfPhase = 0),
            (this.sfHoldCharge = 0),
            (this.speedParam = 0));
  }
  triggerSciFiJump() {
    this.sfActive ||
      ((this.sfActive = true), (this.sfPhase = 0.001), (this.sfHoldCharge = 1), (this.speedParam = 1));
  }
  update(t, A, n) {
    if (
      ((this.isHolding || this.sfActive) &&
        ((this.targetYaw = amortir(this.targetYaw, 0, 2.5, t)),
        (this.targetPitch = amortir(this.targetPitch, 0, 2.5, t))),
      (this.currentYaw = amortir(this.currentYaw, this.targetYaw, 5.5, t)),
      (this.currentPitch = amortir(this.currentPitch, this.targetPitch, 5.5, t)),
      this.sfActive)
    ) {
      const o = this.sfPhase;
      if (
        ((this.sfPhase += t / 5.2),
        o < 0.72 && this.sfPhase >= 0.72 && (this.sectorIndex++, (this.sectorSeed += 1.6180339)),
        this.sfPhase > 0.76)
      ) {
        const i = (this.sfPhase - 0.76) / 0.24;
        this.speedParam = Math.max(0, 1 - i * i);
      } else this.speedParam = 1;
      this.sfPhase >= 1 &&
        ((this.sfPhase = 0),
        (this.sfActive = false),
        (this.sfHoldCharge = 0),
        (this.speedParam = 0),
        (this.manualThrust = null));
    } else
      this.isHolding
        ? ((this.speedParam = borne(this.speedParam + t * 0.22, 0, 1)),
          // au-delà de 0,9995 c (rapidité 4,15), maintenir encore charge le saut
          this.speedParam > 0.965 &&
            ((this.sfHoldCharge = borne(this.sfHoldCharge + t * 0.92, 0, 1)),
            this.sfHoldCharge >= 1 && this.triggerSciFiJump()))
        : this.manualThrust !== null
          ? ((this.speedParam = amortir(this.speedParam, this.manualThrust, 4.5, t)),
            (this.sfHoldCharge = amortir(this.sfHoldCharge, 0, 5, t)))
          : ((this.speedParam = Math.max(0, this.speedParam - t * 0.26)),
            (this.sfHoldCharge = Math.max(0, this.sfHoldCharge - t * 1.4)));
    // rapidité η = 4,3 × poussée : β = tanh η (jusqu'à 0,99963 c), γ = cosh η
    const p = this.speedParam * 4.3;
    ((this.beta = Math.tanh(p)),
      (this.gamma = Math.cosh(p)),
      (this.camera.rotation.order = "YXZ"),
      (this.camera.rotation.y = this.currentYaw),
      (this.camera.rotation.x = this.currentPitch));
    const l = new THREE.Vector2(),
      b = this.bgMat.uniforms,
      s = this.starMat.uniforms;
    (n.getDrawingBufferSize(l),
      b.uResolution.value.copy(l),
      (b.uTime.value = A),
      (b.uBeta.value = this.beta),
      (b.uGamma.value = this.gamma),
      (b.uSfPhase.value = this.sfPhase),
      (b.uCharge.value = this.sfHoldCharge),
      (b.uSectorSeed.value = this.sectorSeed),
      b.uLook.value.set(this.currentYaw, this.currentPitch),
      (s.uTime.value = A),
      (s.uBeta.value = this.beta),
      (s.uGamma.value = this.gamma),
      (s.uSfPhase.value = this.sfPhase),
      (s.uSectorSeed.value = this.sectorSeed),
      (s.uPixelRatio.value = n.getPixelRatio()));
    const u = n.autoClear;
    ((n.autoClear = false),
      n.clear(),
      n.render(this.bgQuadScene, this.bgCamera),
      n.clearDepth(),
      n.render(this.scene, this.camera),
      (n.autoClear = u));
  }
  getTelemetry() {
    let t = "calm";
    return (
      this.sfActive
        ? this.sfPhase < 0.25
          ? (t = "caustic")
          : this.sfPhase < 0.78
            ? (t = "hyperspace")
            : (t = "emergence")
        : this.beta > 0.04 && (t = "relativistic"),
      {
        lightspeed: {
          beta: this.beta,
          gamma: this.gamma,
          dopplerAvant: Math.sqrt((1 + this.beta) / (1 - this.beta)),
          isAccelerating: this.isHolding || this.sfActive,
          sfPhase: this.sfPhase,
          sfState: t,
          sectorIndex: this.sectorIndex,
        },
      }
    );
  }
  dispose() {
    (this.starPoints?.geometry.dispose(),
      this.starMat?.dispose(),
      this.planckTex?.dispose(),
      this.panoTex?.dispose(),
      this.bgQuadScene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }),
      (this.bgMat = null));
  }
};
class ScenePulsar {
  dprMultiplier = 1;
  scene;
  camera;
  beamGroup;
  beamMat;
  ringMats = [];
  wispMat;
  glowTex;
  flash = 0;
  targetAzimuth = 0.4;
  currentAzimuth = 0.4;
  targetElevation = 0.35;
  currentElevation = 0.35;
  targetApproach = 0.2;
  currentApproach = 0.2;
  userInteracted = false;
  beamAngle = 0;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(46, A / n, 0.1, 300)),
      (this.glowTex = this.makeGlowTexture()),
      this.scene.add(this.buildStars()));
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 32, 22),
      new THREE.MeshBasicMaterial({ color: 16055295 }),
    );
    this.scene.add(p);
    const l = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 12577279,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    (l.scale.set(7.5, 7.5, 1),
      this.scene.add(l),
      (this.beamGroup = new THREE.Group()),
      (this.beamGroup.rotation.z = 0.62),
      (this.beamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } },
        vertexShader:
          "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `
        uniform float uTime; uniform float uFlash; varying vec2 vUv;
        void main(){
          float core = .45+.21*sin(vUv.x*100.53+sin(vUv.y*7.+uTime))+.20*sin(vUv.x*62.83-uTime);
          float fade = pow(vUv.y, 1.3);
          float pulse = 0.75 + 0.25*sin(uTime*9.0 + vUv.y*14.0);
          vec3 col = mix(vec3(0.45,0.85,1.0), vec3(0.95,0.98,1.0), core);
          gl_FragColor = vec4(col, core*fade*0.5*pulse*(1.0+uFlash*1.6));
        }`,
      })));
    for (const O of [1, -1]) {
      const I = new THREE.Mesh(new THREE.ConeGeometry(1.15, 13, 24, 1, true), this.beamMat);
      ((I.position.y = O * 7), O > 0 && (I.rotation.z = Math.PI), this.beamGroup.add(I));
    }
    this.scene.add(this.beamGroup);
    for (let O = 0; O < 3; O++) {
      const I = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uSeed: { value: O * 2.1 } },
        vertexShader:
          "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `
          uniform float uTime; uniform float uSeed; varying vec2 vUv;
          void main(){
            float r = length(vUv - 0.5)*2.0;
            float band = exp(-pow(abs(r-.88)*18.,2.));
            float ripple = 0.6 + 0.4*sin(atan(vUv.y-0.5, vUv.x-0.5)*14.0 + uTime*1.4 + uSeed);
            vec3 col = mix(vec3(0.35,0.8,1.0), vec3(0.65,0.5,1.0), fract(uSeed*0.37));
            gl_FragColor = vec4(col, band*ripple*0.62);
          }`,
      });
      this.ringMats.push(I);
      const b = new THREE.Mesh(new THREE.RingGeometry(2.6 + O * 1.7, 3.4 + O * 1.7, 96), I);
      ((b.rotation.x = -Math.PI / 2 + 0.12), (b.renderOrder = 2), this.scene.add(b));
    }
    const u = hasardGraine(1054),
      o = 9e3,
      i = new Float32Array(o * 3),
      g = new Float32Array(o * 3);
    for (let O = 0; O < o; O++) {
      const I = u() * Math.PI * 2,
        b = 4 + Math.pow(u(), 1.4) * 9;
      ((i[O * 3] = Math.cos(I) * b),
        (i[O * 3 + 1] = (u() - 0.5) * (1.2 + b * 0.22)),
        (i[O * 3 + 2] = Math.sin(I) * b));
      const H = u() > 0.5,
        B = 0.25 + u() * 0.5;
      ((g[O * 3] = B * (H ? 0.5 : 1)), (g[O * 3 + 1] = B * (H ? 0.75 : 0.45)), (g[O * 3 + 2] = B));
    }
    const d = new THREE.BufferGeometry();
    (d.setAttribute("position", new THREE.BufferAttribute(i, 3)),
      d.setAttribute("color", new THREE.BufferAttribute(g, 3)),
      (this.wispMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
        vertexShader: `
        attribute vec3 color; varying vec3 vC;
        uniform float uPixelRatio; uniform float uTime;
        void main(){
          vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(4.1*uPixelRatio*(20.0/max(4.0,-mv.z)), 1.0, 9.0);
          gl_Position = projectionMatrix*mv;
        }`,
        fragmentShader: `
        varying vec3 vC;
        void main(){
          vec2 uv = gl_PointCoord - 0.5;
          float d = exp(-dot(uv,uv)*22.0);
          gl_FragColor = vec4(vC, d*0.55);
        }`,
      })),
      this.scene.add(new THREE.Points(d, this.wispMat)));
  }
  buildStars() {
    const t = hasardGraine(302),
      A = 1500,
      n = new Float32Array(A * 3);
    for (let l = 0; l < A; l++) {
      const u = 100 + t() * 140,
        o = t() * 2 - 1,
        i = t() * Math.PI * 2,
        g = Math.sqrt(1 - o * o);
      ((n[l * 3] = u * g * Math.cos(i)), (n[l * 3 + 1] = u * o), (n[l * 3 + 2] = u * g * Math.sin(i)));
    }
    const p = new THREE.BufferGeometry();
    return (
      p.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      new THREE.Points(
        p,
        new MateriauPointsEtoiles({
          size: 0.5,
          color: 13624575,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
    );
  }
  makeGlowTexture() {
    const t = document.createElement("canvas");
    t.width = t.height = 128;
    const A = t.getContext("2d"),
      n = A.createRadialGradient(64, 64, 0, 64, 64, 64);
    return (
      n.addColorStop(0, "rgba(255,255,255,1)"),
      n.addColorStop(0.3, "rgba(190,230,255,0.35)"),
      n.addColorStop(1, "rgba(0,0,0,0)"),
      (A.fillStyle = n),
      A.fillRect(0, 0, 128, 128),
      new THREE.CanvasTexture(t)
    );
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.006),
      (this.targetElevation = borne(this.targetElevation + A * 0.006, -1.2, 1.2)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetApproach = borne(this.targetApproach + t * 0.4, 0, 1)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "approach" &&
      typeof A == "number" &&
      ((this.userInteracted = true), (this.targetApproach = borne(A, 0, 1)));
  }
  update(t, A, n) {
    (this.userInteracted || (this.targetAzimuth += t * 0.12),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 5, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 5, t)),
      (this.currentApproach = amortir(this.currentApproach, this.targetApproach, 4, t)),
      (this.beamAngle += t * 0.82),
      (this.beamGroup.rotation.order = "YZX"),
      (this.beamGroup.rotation.y = this.beamAngle));
    const p = Math.atan2(Math.sin(this.currentAzimuth), Math.cos(this.currentAzimuth)),
      l = Math.abs((((this.beamAngle - p) % Math.PI) + Math.PI) % Math.PI),
      u = Math.exp(-Math.pow(l * 6, 2));
    this.flash = amortir(this.flash, u, 10, t);
    const o = 19 - this.currentApproach * 11,
      i = Math.cos(this.currentElevation);
    (this.camera.position.set(
      Math.sin(this.currentAzimuth) * i * o,
      Math.sin(this.currentElevation) * o,
      Math.cos(this.currentAzimuth) * i * o,
    ),
      this.camera.lookAt(0, 0.6, 0),
      (this.beamMat.uniforms.uTime.value = A),
      (this.beamMat.uniforms.uFlash.value = this.flash));
    for (const g of this.ringMats) g.uniforms.uTime.value = A;
    ((this.wispMat.uniforms.uTime.value = A),
      (this.wispMat.uniforms.uPixelRatio.value = n.getPixelRatio()),
      n.render(this.scene, this.camera));
  }
  getTelemetry() {
    return {
      pulsar: {
        approach: this.currentApproach,
        spinHz: 30.2,
        beamPhase: (this.beamAngle % (Math.PI * 2)) / (Math.PI * 2),
      },
    };
  }
  dispose() {
    (this.glowTex?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
}
/* Passerelles : les anciennes destinations « lens » (la lentille) et « warp » (la traversée) ouvrent désormais la
   scène fusionnée, tant que le catalogue (asteria-moteur.js) garde ces deux entrées. À retirer avec elles. */
class PasserelleScene {
  options = [];
  actions = [];
  constructor(scene) {
    this.s = scene;
  }
  init(el, renderer) {
    ((this.r = renderer), this.s.init(renderer, 1, 1));
  }
  frame(f) {
    const s = this.s,
      e = f.input;
    ((f.width !== this.w || f.height !== this.h) && ((this.w = f.width), (this.h = f.height), s.resize(f.width, f.height)),
      (e.dx || e.dy) && s.onDrag(e.dx, e.dy),
      e.pinch !== 1 && s.onPinch(Math.log(e.pinch)),
      e.holding !== this.tenu && s.onHoldChange((this.tenu = e.holding)),
      s.update(f.dt, f.time, this.r));
  }
  status() {
    return [];
  }
  setOption(k, v) {
    this.s.setOption(k, v);
  }
  getOption() {}
  action() {}
  dispose() {
    this.s.dispose();
  }
}
class OptiqueLentille extends PasserelleScene {
  gestures = "Glisse autour de l’ombre pour observer la lumière courbée · Pince pour approcher";
  actions = [
    { id: "profile", label: "Profil rasant" },
    { id: "oblique", label: "Oblique" },
    { id: "polar", label: "Vue polaire" },
  ];
  constructor() {
    super(new SceneTrouNoir());
  }
  init(el, r) {
    (super.init(el, r), this.s.setOption("viewMode", "profile"));
  }
  action(id) {
    this.s.setOption("viewMode", id);
  }
  status() {
    const b = this.s.getTelemetry().blackhole;
    return [
      { label: "Inclinaison", value: `${b.inclinationDeg}°` },
      { label: "Disque", value: "de 3 à 11 rayons de Schwarzschild" },
    ];
  }
}
class OptiqueTraversee extends PasserelleScene {
  gestures = "Maintiens pour accélérer · Relâche pour freiner · Au-delà de 0,9995 c, maintiens encore pour le saut";
  actions = [
    { id: "brake", label: "Revenir au calme" },
    { id: "triggerJump", label: "Saut hyperspatial" },
  ];
  constructor() {
    super(new SceneVitesseLumiere());
  }
  action(id) {
    this.s.setOption(id, true);
  }
  status() {
    const v = this.s.getTelemetry().lightspeed;
    return [
      { label: "Vitesse", value: `${v.beta.toFixed(v.beta > 0.99 ? 5 : 3)} c` },
      { label: "Facteur γ", value: v.gamma.toFixed(v.gamma > 100 ? 0 : 2) },
      { label: "Décalage avant", value: `× ${v.dopplerAvant.toFixed(1)} (bleu)` },
    ];
  }
}
