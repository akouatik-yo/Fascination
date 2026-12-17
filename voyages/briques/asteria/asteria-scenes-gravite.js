/* Astéria — famille « Lumière et gravité » : le trou noir (SceneTrouNoir), la vitesse de la lumière
   (SceneVitesseLumiere), le pulsar (ScenePulsar), et les optiques indépendantes de la traversée (OptiqueTraversee)
   et de la lentille (OptiqueLentille). Les familles stellaires sont dans asteria-scenes-mondes.js (SceneDiverse). */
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

        varying vec2 vUv;

        const float RS = 1.0;          // Schwarzschild radius
        const float DISK_IN = 2.65;    // Inner edge near ISCO (3 RS visual glow tail)
        const float DISK_OUT = 11.4;   // Outer accretion disk radius
        const float PI = 3.14159265359;

        // Hash for crisp lensed background stars
        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        // Physical blackbody approximation (T in normalized [0.15..1.6])
        vec3 blackbody(float t) {
          vec3 c;
          c.r = smoothstep(0.05, 0.45, t);
          c.g = smoothstep(0.24, 0.92, t);
          c.b = smoothstep(0.58, 1.38, t);
          // Incandescent core lift
          c += vec3(0.18, 0.24, 0.36) * smoothstep(1.05, 1.65, t);
          return c;
        }

        // Gravitationally lensed deep-space celestial sphere sampled along final bent ray direction
        vec3 sampleSky(vec3 dir) {
          vec3 d = normalize(dir);
          vec3 col = vec3(0.006, 0.009, 0.016);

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
          // Smooth inner ISCO falloff & outer exponential taper
          float innerFade = smoothstep(DISK_IN, DISK_IN + 0.65, r);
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

          // Relativistic bolometric intensity boost (~g^3.1) and spectral temperature shift
          float boost = pow(gFactor, 2.45);
          float baseTemp = mix(1.18, 0.32, pow(radialNorm, 0.72));
          float shiftedTemp = baseTemp * pow(gFactor, 1.25);

          vec3 body=mix(vec3(1.,.26,.084),vec3(1.,.82,.54),smoothstep(.19,1.05,shiftedTemp));
          body=mix(body,vec3(1.,.97,1.),smoothstep(1.,1.62,shiftedTemp));
          vec3 col = body * (.8 + .63 * tex1) * density * boost * 4.65;
          col+=vec3(.89,.27,.12)*outerFade*innerFade*.23;

          // Crisp hot inner ISCO rim highlight
          float iscoGlow = exp(-pow(abs(r - (DISK_IN + 0.45)) * 2.1, 2.0)) * 0.65 * boost;
          col += blackbody(1.35 * gFactor) * iscoGlow;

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
          vec3 rd = normalize(forward * 1.18 + right * uv.x + up * uv.y);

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
  }
  resize(t, A) {
    this.material.uniforms.uResolution.value.set(t, A);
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
        ? ((this.viewMode = "profile"), (this.targetElevation = 0.085), (this.targetDist = 23))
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
    (this.plasmaTex?.dispose(), this.quad?.geometry.dispose(), this.material?.dispose());
  }
};
let SceneVitesseLumiere = class {
  dprMultiplier = 1;
  scene;
  camera;
  bgQuadScene;
  bgCamera;
  bgMat;
  starMat;
  starPoints;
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
    ((this.bgQuadScene = new THREE.Scene()),
      (this.bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)),
      (this.bgMat = new THREE.ShaderMaterial({
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uResolution: { value: new THREE.Vector2(A, n) },
          uTime: { value: 0 },
          uBeta: { value: 0 },
          uSfPhase: { value: 0 },
          uCharge: { value: 0 },
          uSectorSeed: { value: 0 },
          uLook: { value: new THREE.Vector2(0, 0) },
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
        uniform float uBeta;
        uniform float uSfPhase;
        uniform float uCharge;
        uniform float uSectorSeed;
        uniform vec2 uLook;
        varying vec2 vUv;

        const float PI = 3.14159265359;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
          vec2 centered = p - uLook * 0.25;
          float r = length(centered);
          float angle = atan(centered.y, centered.x);

          // 1. Deep serene cosmic night sky with subtle sector-tinted galactic dust band
          vec3 col = vec3(0.007, 0.010, 0.018);

          // Sector palette shifts gently after each hyperspace emergence!
          vec3 sectorA = mix(vec3(0.05, 0.08, 0.16), vec3(0.03, 0.12, 0.15), sin(uSectorSeed * 1.7) * 0.5 + 0.5);
          vec3 sectorB = mix(vec3(0.11, 0.05, 0.12), vec3(0.14, 0.08, 0.04), cos(uSectorSeed * 2.3) * 0.5 + 0.5);

          float rot = uSectorSeed * 0.9 + 0.45;
          vec2 bandP = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * centered;
          // Relativistic aberration contracts the galactic glow toward the center as beta -> 1!
          float compress = 1.0 + uBeta * 2.6;
          float milky = exp(-pow(bandP.y * 2.4 * compress, 2.0)) * (0.5 + 0.5 * noise(bandP * 3.5 + uSectorSeed));
          col += mix(sectorA, sectorB, smoothstep(-0.6, 0.6, bandP.x)) * milky * (1.0 - uBeta * 0.55);

          // 2. Relativistic blueshifted CMB / forward headlight corona as beta approaches 0.99c
          float headlight = smoothstep(0.62, 0.99, uBeta);
          float forwardHalo = exp(-r * r * (6.0 + uBeta * 12.0));
          vec3 cherenkovBlue = vec3(0.32, 0.68, 1.0);
          col += cherenkovBlue * forwardHalo * headlight * (0.34 + uCharge * 0.55);

          // Pre-jump relativistic focal ring tension (right before SF breach)
          if (uCharge > 0.01 && uSfPhase < 0.01) {
            float ringR = mix(0.42, 0.15, uCharge);
            float ring = exp(-pow((r - ringR) * 26.0, 2.0)) * uCharge;
            col += vec3(0.55, 0.85, 1.0) * ring * 0.95;
          }

          // 3. SCI-FI PASSAGE: Prismatic Caustic Collapse -> Non-Euclidean Folded Metric Tunnel -> Emergence
          if (uSfPhase > 0.001) {
            // Stage A (0.0 -> 0.28): Expanding prismatic chromatic shock-ring
            float snapT = clamp(uSfPhase / 0.28, 0.0, 1.0);
            float shockR = snapT * 1.45;
            float ringR = exp(-pow((r - shockR * 1.04) * 24.0, 2.0));
            float ringG = exp(-pow((r - shockR * 1.00) * 26.0, 2.0));
            float ringB = exp(-pow((r - shockR * 0.96) * 24.0, 2.0));
            float snapFade = sin(snapT * PI);
            col += vec3(ringR * 1.1, ringG * 0.95, ringB * 1.35) * snapFade * 1.4;

            // Stage B (0.14 -> 0.86): Folded Spacetime Cathedral (non-Euclidean hyperbolic geodesic sheets)
            float tunnelEnv = smoothstep(0.10, 0.28, uSfPhase) * (1.0 - smoothstep(0.72, 0.92, uSfPhase));
            if (tunnelEnv > 0.001) {
              float invR = 1.0 / max(r, 0.045);
              float flow = uTime * 3.8 + uSfPhase * 18.0;

              // Curved metric meridians twisting subtly around the flight axis
              float twist = angle + invR * 0.28 * sin(uSfPhase * PI);
              float meridians = pow(0.5 + 0.5 * cos(twist * 12.0 + sin(invR * 1.5 - flow) * 1.2), 6.0);
              float ripples = 0.5 + 0.5 * sin(invR * 3.2 - flow * 2.2 + noise(vec2(angle * 3.0, invR * 0.6)) * 3.5);
              float fineStreaks = noise(vec2(angle * 9.0, invR * 1.4 - flow * 2.8));

              // Iridescent Cherenkov-prismatic interference palette (sapphire, turquoise, pearl-violet, gold)
              vec3 c1 = vec3(0.06, 0.34, 0.88);
              vec3 c2 = vec3(0.18, 0.86, 0.96);
              vec3 c3 = vec3(0.72, 0.42, 0.98);
              vec3 c4 = vec3(1.0, 0.80, 0.44);

              vec3 foldCol = mix(c1, c2, ripples);
              foldCol = mix(foldCol, c3, smoothstep(0.45, 0.9, fineStreaks));
              foldCol += c4 * meridians * (0.45 + 0.55 * ripples);

              // Deep abyssal black focal singularity at center, luminous folded walls around
              float wallMask = smoothstep(0.03, 0.26, r) * (1.0-smoothstep(0.16, 1.35, r));
              float centerCore = exp(-r * r * 36.0) * 1.35;

              col = mix(col, vec3(0.01, 0.02, 0.05), tunnelEnv * 0.85);
              col += foldCol * wallMask * (0.55 + 0.85 * fineStreaks) * tunnelEnv * 1.35;
              col += vec3(0.78, 0.94, 1.0) * centerCore * tunnelEnv;
            }

            // Stage C (0.76 -> 1.0): Crystalline iris bloom emergence into new sector
            float emergeT = clamp((uSfPhase - 0.76) / 0.24, 0.0, 1.0);
            if (emergeT > 0.0) {
              float flash = sin(emergeT * PI);
              float iris = exp(-pow((r - emergeT * 1.2) * 10.0, 2.0));
              col += vec3(0.75, 0.92, 1.0) * (flash * 0.38 * exp(-r * 1.5) + iris * flash * 0.75);
            }
          }

          gl_FragColor = vec4(col, 1.0);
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
      const I = t();
      (I < 0.28
        ? (p[i] = 0.56 + t() * 0.22)
        : I < 0.72
          ? (p[i] = 0.82 + t() * 0.34)
          : (p[i] = 1.2 + t() * 0.95),
        (l[i] = 1.15 + Math.pow(t(), 3) * 3.8),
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

        varying vec3 vColor;
        varying float vAlpha;
        varying float vStreak;

        // Smooth blackbody + UV/IR Doppler perceptual mapping
        vec3 tempToRGB(float t) {
          // t < 0.45: deep crimson/IR redshift
          // t ~ 1.0: crisp solar white
          // t > 1.8: electric sapphire -> violet-UV blueshift
          vec3 col;
          if (t < 0.55) {
            float k = clamp((t - 0.15) / 0.40, 0.0, 1.0);
            col = mix(vec3(0.55, 0.05, 0.03), vec3(1.0, 0.48, 0.22), k);
          } else if (t < 1.05) {
            float k = (t - 0.55) / 0.50;
            col = mix(vec3(1.0, 0.48, 0.22), vec3(1.0, 0.97, 0.92), k);
          } else if (t < 2.2) {
            float k = (t - 1.05) / 1.15;
            col = mix(vec3(1.0, 0.97, 0.92), vec3(0.48, 0.78, 1.0), k);
          } else {
            float k = clamp((t - 2.2) / 2.6, 0.0, 1.0);
            col = mix(vec3(0.48, 0.78, 1.0), vec3(0.68, 0.52, 1.0), k);
          }
          return col;
        }

        void main() {
          // Rotate star sphere deterministically for each new emerged star sector!
          vec3 d = normalize(position);
          float rotY = uSectorSeed * 1.9 + uTime * 0.008;
          float rotX = uSectorSeed * 1.1;
          float cy = cos(rotY), sy = sin(rotY);
          d.xz = mat2(cy, -sy, sy, cy) * d.xz;
          float cx = cos(rotX), sx = sin(rotX);
          d.yz = mat2(cx, -sx, sx, cx) * d.yz;

          // Ship travels along -Z axis. Forward angle cosine in rest frame:
          float cosTheta = -d.z;
          vec2 xy = d.xy;
          float sinTheta = length(xy);
          vec2 xyDir = sinTheta > 1e-4 ? xy / sinTheta : vec2(1.0, 0.0);

          // EXACT SPECIAL-RELATIVISTIC ABERRATION:
          // cos(theta') = (cos(theta) + beta) / (1 + beta * cos(theta))
          // sin(theta') = sin(theta) / (gamma * (1 + beta * cos(theta)))
          float denom = max(0.001, 1.0 + uBeta * cosTheta);
          float cosPrime = (cosTheta + uBeta) / denom;
          float sinPrime = sinTheta / (uGamma * denom);

          vec3 obsDir = normalize(vec3(xyDir * sinPrime, -cosPrime));

          // EXACT SPECIAL-RELATIVISTIC DOPPLER SHIFT:
          // D = gamma * (1 + beta * cos(theta))
          float doppler = uGamma * denom;
          float shiftedTemp = aTemp * doppler;

          // Relativistic searchlight brightness boost (gently tone-compressed for crisp highlights)
          float headlightBoost = clamp(pow(doppler, 1.35), 0.12, 3.2);
          float irFade = smoothstep(0.14, 0.42, shiftedTemp); // Deeply redshifted rear stars fade into IR
          float uvTint = smoothstep(3.5, 8.0, shiftedTemp);

          vec3 starCol = tempToRGB(shiftedTemp);
          // During sci-fi hyperspace fold, tint passing stars into luminous spectral prisms
          float sfTunnel = smoothstep(0.12, 0.30, uSfPhase) * (1.0 - smoothstep(0.72, 0.90, uSfPhase));
          if (sfTunnel > 0.01) {
            // Pull stars dynamically along the tunnel flow during SF jump
            float radialFlow = fract(aPhase / 6.283 + uTime * 1.65);
            float tunnelZ = mix(-140.0, -4.0, radialFlow);
            float tunnelR = 6.0 + sinPrime * 34.0;
            vec3 tunnelPos = vec3(xyDir * tunnelR, tunnelZ);
            obsDir = normalize(tunnelPos);
            starCol = mix(starCol, vec3(0.58, 0.92, 1.0), 0.65 * sfTunnel);
          }

          float twinkle = 0.94 + 0.06 * sin(uTime * 2.4 + aPhase * 7.0);
          vColor = starCol * (1.0 + uvTint * 0.25) * twinkle;
          vAlpha = clamp(0.65 * headlightBoost * irFade, 0.0, 1.0);
          vStreak = sfTunnel;

          vec3 worldPos = obsDir * 120.0;
          vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
          float ptSize = aSize * uPixelRatio * (0.85 + 0.42 * min(headlightBoost, 2.2)) * (1.0 + sfTunnel * 1.3);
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
          float halo = exp(-r2 * 10.0) * (0.38 + vStreak * 0.45);
          gl_FragColor = vec4(vColor * (1.0 + core * 0.65), (core + halo) * vAlpha);
        }
      `,
      })),
      (this.starPoints = new THREE.Points(o, this.starMat)),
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
        ? ((this.speedParam = borne(this.speedParam + t * 0.24, 0, 1)),
          this.speedParam > 0.94 &&
            ((this.sfHoldCharge = borne(this.sfHoldCharge + t * 0.92, 0, 1)),
            this.sfHoldCharge >= 1 && this.triggerSciFiJump()))
        : this.manualThrust !== null
          ? ((this.speedParam = amortir(this.speedParam, this.manualThrust, 4.5, t)),
            (this.sfHoldCharge = amortir(this.sfHoldCharge, 0, 5, t)))
          : ((this.speedParam = Math.max(0, this.speedParam - t * 0.26)),
            (this.sfHoldCharge = Math.max(0, this.sfHoldCharge - t * 1.4)));
    const p = this.speedParam * 2.75;
    ((this.beta = Math.tanh(p)),
      (this.gamma = 1 / Math.sqrt(Math.max(1e-5, 1 - this.beta * this.beta))),
      (this.camera.rotation.order = "YXZ"),
      (this.camera.rotation.y = this.currentYaw),
      (this.camera.rotation.x = this.currentPitch));
    const l = new THREE.Vector2();
    (n.getDrawingBufferSize(l),
      this.bgMat.uniforms.uResolution.value.copy(l),
      (this.bgMat.uniforms.uTime.value = A),
      (this.bgMat.uniforms.uBeta.value = this.beta),
      (this.bgMat.uniforms.uSfPhase.value = this.sfPhase),
      (this.bgMat.uniforms.uCharge.value = this.sfHoldCharge),
      (this.bgMat.uniforms.uSectorSeed.value = this.sectorSeed),
      this.bgMat.uniforms.uLook.value.set(this.currentYaw, this.currentPitch),
      (this.starMat.uniforms.uTime.value = A),
      (this.starMat.uniforms.uBeta.value = this.beta),
      (this.starMat.uniforms.uGamma.value = this.gamma),
      (this.starMat.uniforms.uSfPhase.value = this.sfPhase),
      (this.starMat.uniforms.uSectorSeed.value = this.sectorSeed),
      (this.starMat.uniforms.uPixelRatio.value = n.getPixelRatio()));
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
      this.bgQuadScene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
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
const Lc = 3600;
const h2 = 70;
const X0 = Math.PI;
const CS = 512;
const Ak = (() => {
  const c = new Float32Array(CS * 3);
  for (let t = 0; t < CS; t++) {
    const A = 1e3 * Math.pow(40, t / (CS - 1)),
      n = kelvinVersRGB(A);
    c.set(n, t * 3);
  }
  return c;
})();
function $V(c, t, A) {
  const n = borne2(Math.round((Math.log(c / 1e3) / Math.log(40)) * (CS - 1)), 0, CS - 1) * 3;
  ((t[A] = Ak[n]), (t[A + 1] = Ak[n + 1]), (t[A + 2] = Ak[n + 2]));
}
const tG = `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTanHalf;
uniform float uAspect;
uniform float uBeta;
uniform float uGamma;
uniform float uFold;
uniform float uWarp;
uniform float uFlash;
uniform float uInvert;
uniform float uPano;
uniform float uTime;

float hash11(float n) { return fract(sin(n) * 43758.5453); }

void main() {
  vec2 uv = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 o = normalize(vec3(uv.x * uTanHalf * uAspect, uv.y * uTanHalf, -1.0));
  // Pli hyperspatial : rotation du ciel autour de l'axe vertical (fiction)
  float a = PI_CONST * uFold;
  o = vec3(cos(a) * o.x + sin(a) * o.z, o.y, -sin(a) * o.x + cos(a) * o.z);

  float cT = -o.z;                          // angle observé par rapport à l'avant
  float cS = clamp((cT - uBeta) / (1.0 - uBeta * cT), -1.0, 1.0); // aberration inverse
  float sS = sqrt(max(0.0, 1.0 - cS * cS));
  float sT = sqrt(max(1e-6, 1.0 - cT * cT));
  vec3 s = vec3(o.x / sT * sS, o.y / sT * sS, -cS);

  float D = 1.0 / (uGamma * (1.0 - uBeta * cT));

  float lon = atan(s.x, -s.z);
  float lat = asin(clamp(s.y, -1.0, 1.0));
  vec2 tuv = vec2(lon / (2.0 * PI_CONST) + 0.5, lat / PI_CONST + 0.5);
  vec3 col = texture(uTex, tuv).rgb * uPano;

  // Brillance compressée (D² au lieu de D³ pour rester lisible) et teinte Doppler
  col *= clamp(D * D, 0.02, 16.0);
  col *= vec3(clamp(pow(D, -0.6), 0.2, 3.0), 1.0, clamp(pow(D, 0.6), 0.2, 3.0));

  // Passage hyperspatial : stries radiales et anneaux de compression
  float ang = atan(uv.y, uv.x);
  float rr = length(uv);
  float streak = pow(hash11(floor(ang * 260.0)), 10.0) * smoothstep(0.02, 0.8, rr);
  float rings = 0.5 + 0.5 * sin(log(rr + 0.001) * 18.0 - uTime * 30.0);
  col += uWarp * (vec3(0.55, 0.85, 1.0) * streak * 2.6 + vec3(0.1, 0.2, 0.42) * rings * 0.3 * smoothstep(0.1, 0.9, rr));
  col += uFlash * vec3(0.75, 0.9, 1.0);
  col = mix(col, 1.0 - col, uInvert * 0.55);

  col = 1.0 - exp(-col * 1.3);
  gl_FragColor = vec4(col, 1.0);
}
`.replace(/PI_CONST/g, X0.toFixed(8));
class OptiqueTraversee {
  id = "lightspeed";
  number = 6;
  title = "Vitesse de la lumière";
  subtitle = "Du ciel calme au passage relativiste, puis au saut hyperspatial";
  gestures =
    "Maintiens : accélérer (la rapidité augmente) · Relâche : freiner · Au-delà de 0,9995 c, maintiens encore pour déclencher le saut";
  nature =
    "Simulation : aberration et Doppler relativistes exacts (formules du mouvement uniforme). Image : panorama de la Voie lactée généré par IA, redirigé par la physique. Le saut hyperspatial est une fiction.";
  options = [
    { type: "toggle", key: "stars", label: "Étoiles nettes", value: true },
    { type: "toggle", key: "pano", label: "Voie lactée en fond", value: true },
    { type: "range", key: "rate", label: "Accélération (η/s)", min: 0.2, max: 1.6, step: 0.05, value: 0.9 },
  ];
  actions = [
    { id: "stop", label: "Revenir au calme" },
    { id: "jump", label: "Saut hyperspatial" },
  ];
  renderer;
  pass;
  pano;
  glow;
  scene3 = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(h2, 1, 0.01, 20);
  starGeom = new THREE.BufferGeometry();
  starMat;
  starPts;
  starCos = new Float32Array(Lc);
  starPhi = new Float32Array(Lc);
  starT = new Float32Array(Lc);
  starBright = new Float32Array(Lc);
  starPos = new Float32Array(Lc * 3);
  starCol = new Float32Array(Lc * 3);
  rnd = hasardGraine2(77);
  eta = 0;
  holdAccum = 0;
  phase = "calme";
  jumpT = 0;
  jumpReseeded = false;
  jumpCount = 0;
  rate = 0.9;
  showStars = true;
  showPano = true;
  time = 0;
  stateText = "Ciel calme";
  init(t, A) {
    ((this.renderer = A),
      (this.glow = textureHalo(64)),
      (this.pano = new THREE.Texture()),
      new THREE.TextureLoader().load(IMG_TRANSITION_VOIE_LACTEE, (n) => {
        ((this.pano.image = n.image),
          (this.pano.wrapS = THREE.RepeatWrapping),
          (this.pano.needsUpdate = true),
          n.dispose());
      }),
      (this.pass = materiauPleinEcran(tG, {
        uTex: { value: this.pano },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTanHalf: { value: Math.tan((h2 * X0) / 360) },
        uAspect: { value: 1 },
        uBeta: { value: 0 },
        uGamma: { value: 1 },
        uFold: { value: 0 },
        uWarp: { value: 0 },
        uFlash: { value: 0 },
        uInvert: { value: 0 },
        uPano: { value: 1 },
        uTime: { value: 0 },
      })),
      this.reseedStars(),
      this.starGeom.setAttribute(
        "position",
        new THREE.BufferAttribute(this.starPos, 3).setUsage(THREE.DynamicDrawUsage),
      ),
      this.starGeom.setAttribute(
        "color",
        new THREE.BufferAttribute(this.starCol, 3).setUsage(THREE.DynamicDrawUsage),
      ),
      (this.starMat = new THREE.PointsMaterial({
        size: 3.2,
        sizeAttenuation: false,
        map: this.glow,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })),
      (this.starPts = new THREE.Points(this.starGeom, this.starMat)),
      this.scene3.add(this.starPts));
  }
  reseedStars() {
    const t = this.rnd;
    for (let A = 0; A < Lc; A++)
      ((this.starCos[A] = 2 * t() - 1),
        (this.starPhi[A] = t() * Math.PI * 2),
        (this.starT[A] = 3e3 + 11e3 * Math.pow(t(), 1.6) + (t() < 0.02 ? 15e3 * t() : 0)),
        (this.starBright[A] = 0.35 + 0.65 * Math.pow(t(), 3)));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    this.time += A;
    const p = this.showStars;
    if (
      ((this.starPts.visible = p),
      this.phase === "calme" || this.phase === "accélération" || this.phase === "retour")
    ) {
      if (n.holding && this.phase !== "retour") {
        const g = n.holdTime > 0.6 ? 1.6 : 1;
        ((this.eta += this.rate * g * A), (this.holdAccum += A), (this.phase = "accélération"));
      } else
        ((this.eta = Math.max(0, this.eta - 1.4 * A)),
          this.eta < 0.001
            ? (this.phase = "calme")
            : this.phase === "accélération" && (this.phase = "accélération"),
          (this.holdAccum = 0));
      this.phase === "accélération" &&
        this.beta() > 0.9995 &&
        n.holding &&
        this.holdAccum > 0.5 &&
        this.startJump();
    }
    (this.phase === "saut" && this.updateJump(A),
      this.phase === "retour" &&
        ((this.eta = Math.max(0, this.eta - 2.5 * A)), this.eta < 0.001 && (this.phase = "calme")));
    const l = this.beta(),
      u = Math.cosh(this.eta),
      o = this.pass.material.uniforms;
    ((o.uBeta.value = l),
      (o.uGamma.value = u),
      (o.uPano.value = this.showPano ? 1 : 0),
      (o.uTime.value = this.time),
      o.uRes.value.set(t.width * t.pixelRatio, t.height * t.pixelRatio),
      (o.uAspect.value = t.width / t.height),
      this.updateStars(l, u, o.uFold.value),
      this.renderer.setClearColor(0, 1),
      (this.renderer.autoClear = true),
      this.renderer.render(this.pass.scene, this.pass.camera),
      (this.renderer.autoClear = false),
      this.renderer.render(this.scene3, this.camera),
      (this.renderer.autoClear = true));
    const i = {
      calme: "Ciel calme",
      accélération: l > 0.99 ? "Vitesse relativiste" : "Accélération",
      saut: "Saut hyperspatial (fiction)",
      retour: "Retour au calme",
    };
    this.stateText = i[this.phase];
  }
  beta() {
    return Math.tanh(this.eta);
  }
  startJump() {
    ((this.phase = "saut"), (this.jumpT = 0), (this.jumpReseeded = false));
  }
  updateJump(t) {
    this.jumpT += t;
    const A = this.jumpT,
      n = this.pass.material.uniforms;
    if (A < 1.6)
      ((n.uWarp.value = _e(A / 1.6)), (n.uFold.value = 0), (n.uFlash.value = 0), (n.uInvert.value = 0));
    else if (A < 2.9) {
      const p = (A - 1.6) / 1.3;
      ((n.uWarp.value = 1),
        (n.uFold.value = _e(p)),
        (n.uInvert.value = Math.sin(X0 * borne2(p, 0, 1)) * 0.9),
        (n.uFlash.value = Math.exp(-Math.pow((A - 2.25) / 0.22, 2)) * 0.9),
        !this.jumpReseeded && A > 2.25 && (this.reseedStars(), (this.jumpReseeded = true)));
    } else if (A < 4.5) {
      const p = _e((A - 2.9) / 1.6);
      ((n.uWarp.value = 1 - p), (n.uFold.value = 1 + p), (n.uInvert.value = 0), (n.uFlash.value = 0));
    } else
      ((n.uWarp.value = 0),
        (n.uFold.value = 0),
        (n.uInvert.value = 0),
        (n.uFlash.value = 0),
        this.jumpCount++,
        (this.phase = "retour"));
  }
  updateStars(t, A, n) {
    const p = X0 * n,
      l = Math.cos(p),
      u = Math.sin(p),
      o = this.starPos,
      i = this.starCol,
      g = this.showStars;
    for (let d = 0; d < Lc; d++) {
      const O = this.starCos[d],
        I = this.starPhi[d],
        b = (O + t) / (1 + t * O),
        H = Math.sqrt(Math.max(0, 1 - b * b)),
        B = 1 / (A * (1 - t * b));
      let j = H * Math.cos(I);
      const T = H * Math.sin(I);
      let W = -b;
      const m = l * j + u * W,
        U = -u * j + l * W;
      ((j = m), (W = U), (o[d * 3] = j * 6), (o[d * 3 + 1] = T * 6), (o[d * 3 + 2] = W * 6));
      const V = borne2(B * B, 0.02, 16) * this.starBright[d],
        J = this.starT[d] * borne2(B, 0.3, 4);
      ($V(J, i, d * 3),
        (i[d * 3] *= V),
        (i[d * 3 + 1] *= V),
        (i[d * 3 + 2] *= V),
        g || ((i[d * 3] = 0), (i[d * 3 + 1] = 0), (i[d * 3 + 2] = 0)));
    }
    ((this.starGeom.getAttribute("position").needsUpdate = true),
      (this.starGeom.getAttribute("color").needsUpdate = true));
  }
  setOption(t, A) {
    t === "stars"
      ? (this.showStars = !!A)
      : t === "pano"
        ? (this.showPano = !!A)
        : t === "rate" && (this.rate = Number(A));
  }
  getOption(t) {
    if (t === "stars") return this.showStars;
    if (t === "pano") return this.showPano;
    if (t === "rate") return this.rate;
  }
  action(t) {
    t === "stop"
      ? (this.phase = "retour")
      : t === "jump" && this.beta() > 0.99 && this.phase !== "saut" && this.startJump();
  }
  status() {
    const t = this.beta(),
      A = Math.cosh(this.eta),
      n = 1 / (A * (1 - t));
    return [
      { label: "Phase", value: this.stateText },
      { label: "Vitesse", value: `${t.toFixed(t > 0.99 ? 6 : 4)} c` },
      { label: "Facteur γ", value: A.toFixed(A > 100 ? 0 : 2) },
      { label: "Décalage avant", value: `× ${n.toFixed(1)} (bleu)` },
      { label: "Temps à bord", value: `1 s ≈ ${A.toFixed(1)} s sur Terre` },
    ];
  }
  dispose() {
    (this.pass.mesh.geometry.dispose(),
      this.pass.material.dispose(),
      this.pano.dispose(),
      this.glow.dispose(),
      this.starGeom.dispose(),
      this.starMat.dispose(),
      this.scene3.clear());
  }
}
const aG = 50;
const eG = `
uniform vec2 uRes;
uniform vec3 uCamPos;
uniform vec3 uFwd;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uTanHalf;
uniform float uAspect;
uniform float uTime;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

// Fond : étoiles ponctuelles et bande lactée diffuse (direction du rayon sortant)
vec3 skyColor(vec3 d) {
  vec3 col = vec3(0.0);
  float band = exp(-pow(d.y * 2.6, 2.0)) * 0.10;
  col += vec3(0.55, 0.5, 0.45) * band * (0.6 + 0.4 * hash13(floor(d * 90.0)));
  vec3 c = floor(d * 230.0);
  float h = hash13(c);
  if (h > 0.9968) {
    float b = pow((h - 0.9968) / 0.0032, 1.4);
    col += mix(vec3(1.0, 0.8, 0.6), vec3(0.7, 0.82, 1.0), hash13(c + 7.0)) * b * 1.8;
  }
  return col;
}

// Couleur approchée d'un corps noir selon une température relative
vec3 tempColor(float t) {
  vec3 red = vec3(1.0, 0.32, 0.06);
  vec3 yel = vec3(1.0, 0.82, 0.55);
  vec3 wht = vec3(0.86, 0.93, 1.0);
  vec3 blu = vec3(0.55, 0.72, 1.0);
  vec3 c = mix(red, yel, smoothstep(0.5, 0.9, t));
  c = mix(c, wht, smoothstep(0.9, 1.15, t));
  c = mix(c, blu, smoothstep(1.15, 1.6, t));
  return c;
}

// Émission du disque mince, décalée par effet Doppler relativiste et redshift gravitationnel
vec3 diskEmission(vec3 hp, vec3 v) {
  float rr = length(hp.xz);
  float phi = atan(hp.z, hp.x);
  // Profil de flux de disque de Novikov-Thorne (forme simplifiée)
  float flux = max(0.0, 1.0 - sqrt(3.0 / rr)) * pow(3.0 / rr, 3.0) * 18.0;
  // Structures turbulentes en rotation képlérienne
  float om = sqrt(0.5 / (rr * rr * rr));
  float ph = phi - uTime * om * 4.0;
  float spokes = 0.62 + 0.38 * sin(5.0 * ph + 3.0 * log(rr)) * (0.6 + 0.4 * sin(11.0 * ph - 2.0 * rr + 1.0));
  // Vitesse orbitale et décalage Doppler (la photon se dirige vers la caméra : n = -v)
  vec3 tdir = normalize(vec3(-hp.z, 0.0, hp.x));
  float vo = sqrt(0.5 / rr);
  float gam = 1.0 / sqrt(1.0 - vo * vo);
  vec3 n = -v;
  float g = 1.0 / (gam * (1.0 - vo * dot(tdir, n)));
  float gtot = g * sqrt(max(0.05, 1.0 - 1.0 / rr));
  float I = flux * spokes * pow(gtot, 3.0);
  float tcol = pow(3.0 / rr, 0.75) * gtot;
  return tempColor(tcol) * I;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 rd = normalize(uFwd + (uv.x * uAspect * uRight + uv.y * uUp) * uTanHalf);

  vec3 p = uCamPos;
  vec3 v = rd;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);

  vec3 col = vec3(0.0);
  float trans = 1.0;
  int crossings = 0;
  bool captured = false;

  for (int i = 0; i < 230; i++) {
    float r = length(p);
    if (r < 1.0) { captured = true; break; }
    if (r > 90.0 && dot(p, v) > 0.0) break;
    float dt = clamp(0.07 * r, 0.03, 0.6);
    float r2 = r * r;
    vec3 acc = -1.5 * h2 * p / (r2 * r2 * r);
    vec3 pn = p + v * dt;
    v = normalize(v + acc * dt);
    // Traversée du plan du disque : contribution lumineuse à chaque passage
    if (crossings < 3 && p.y * pn.y < 0.0) {
      float s = p.y / (p.y - pn.y);
      vec3 hp = mix(p, pn, s);
      float rr = length(hp.xz);
      if (rr > 3.0 && rr < 13.0) {
        col += trans * diskEmission(hp, v);
        trans *= 0.2;
        crossings++;
        if (trans < 0.01) break;
      }
    }
    p = pn;
  }

  if (!captured) col += trans * skyColor(normalize(v));

  col = 1.0 - exp(-col * 1.25);
  gl_FragColor = vec4(col, 1.0);
}
`;
class OptiqueLentille {
  id = "blackhole";
  number = 5;
  title = "Le trou noir";
  subtitle = "Un disque d'accrétion, une ombre et une lumière courbée autour d'elle";
  gestures =
    "Glisse : tourner autour · Pince : s'approcher ou s'éloigner · Maintiens : accélérer le disque";
  nature =
    "Simulation : tracé de rayons géodésiques en métrique de Schwarzschild (sans rotation), Doppler et redshift du disque. Mise en scène : palette et turbulence du disque.";
  options = [
    { type: "range", key: "incl", label: "Inclinaison (°)", min: 5, max: 175, step: 1, value: 84 },
    { type: "range", key: "disk", label: "Vitesse du disque", min: 0, max: 3, step: 0.05, value: 1 },
    { type: "toggle", key: "orbit", label: "Rotation automatique", value: true },
  ];
  actions = [
    { id: "profile", label: "Vue de profil" },
    { id: "face", label: "Vue de face" },
  ];
  renderer;
  pass;
  yaw = 0.6;
  incl = (84 * Math.PI) / 180;
  inclGoal = this.incl;
  dist = 22;
  distGoal = 22;
  diskSpeed = 1;
  diskCur = 1;
  orbit = true;
  simTime = 0;
  init(t, A) {
    ((this.renderer = A),
      (this.pass = materiauPleinEcran(eG, {
        uRes: { value: new THREE.Vector2(1, 1) },
        uCamPos: { value: new THREE.Vector3() },
        uFwd: { value: new THREE.Vector3(0, 0, -1) },
        uRight: { value: new THREE.Vector3(1, 0, 0) },
        uUp: { value: new THREE.Vector3(0, 1, 0) },
        uTanHalf: { value: Math.tan((aG * Math.PI) / 360) },
        uAspect: { value: 1 },
        uTime: { value: 0 },
      })));
  }
  frame(t) {
    const { dt: A, input: n } = t;
    ((n.dx || n.dy) &&
      ((this.yaw -= n.dx * 0.006),
      (this.inclGoal = borne2(this.inclGoal + n.dy * 0.005, 0.09, Math.PI - 0.09)),
      (this.incl = this.inclGoal)),
      n.pinch !== 1 && (this.distGoal = borne2(this.distGoal / n.pinch, 6, 70)),
      this.orbit && !n.holding && !n.dx && !n.dy && (this.yaw += A * 0.08));
    const p = n.holding ? (n.holdTime > 0.4 ? 4 : 2) : 1;
    ((this.diskCur += (this.diskSpeed * p - this.diskCur) * (1 - Math.exp(-A * 4))),
      (this.simTime += A * this.diskCur),
      (this.incl += (this.inclGoal - this.incl) * (1 - Math.exp(-A * 3))),
      (this.dist += (this.distGoal - this.dist) * (1 - Math.exp(-A * 3))));
    const l = Math.sin(this.incl),
      u = new THREE.Vector3(
        l * Math.cos(this.yaw),
        Math.cos(this.incl),
        l * Math.sin(this.yaw),
      ).multiplyScalar(this.dist),
      o = u.clone().multiplyScalar(-1).normalize(),
      i = new THREE.Vector3().crossVectors(o, new THREE.Vector3(0, 1, 0)).normalize(),
      g = new THREE.Vector3().crossVectors(i, o).normalize(),
      d = this.pass.material.uniforms;
    (d.uCamPos.value.copy(u),
      d.uFwd.value.copy(o),
      d.uRight.value.copy(i),
      d.uUp.value.copy(g),
      (d.uAspect.value = t.width / t.height),
      (d.uTime.value = this.simTime),
      d.uRes.value.set(t.width * t.pixelRatio, t.height * t.pixelRatio),
      this.renderer.setClearColor(0, 1),
      this.renderer.render(this.pass.scene, this.pass.camera));
  }
  setOption(t, A) {
    t === "incl"
      ? (this.inclGoal = (Number(A) * Math.PI) / 180)
      : t === "disk"
        ? (this.diskSpeed = Number(A))
        : t === "orbit" && (this.orbit = !!A);
  }
  getOption(t) {
    if (t === "incl") return Math.round((this.incl * 180) / Math.PI);
    if (t === "disk") return this.diskSpeed;
    if (t === "orbit") return this.orbit;
  }
  action(t) {
    t === "profile"
      ? (this.inclGoal = (88 * Math.PI) / 180)
      : t === "face" && (this.inclGoal = (14 * Math.PI) / 180);
  }
  status() {
    return [
      { label: "Inclinaison", value: `${Math.round((this.incl * 180) / Math.PI)}°` },
      { label: "Distance", value: `${this.dist.toFixed(0)} rayons de Schwarzschild` },
      { label: "Ombre", value: "rayon critique ≈ 2,6 rayons" },
      { label: "Disque", value: "de 3 à 13 rayons (dans le plan)" },
    ];
  }
  dispose() {
    (this.pass.mesh.geometry.dispose(), this.pass.material.dispose());
  }
}
