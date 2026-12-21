/*
 * « L'Eau » — La Mare au Soleil, Sous l'Averse, La Fabrique de Caustiques & Goutte de rosée
 *
 * Contient :
 * 1) PondWaveField : champ d'onde 2D signé (192 × 144, Float32Array), vrais obstacles amortissants
 *    (nénuphars irréguliers), couronnes d'impact, pluie multi-doigts & météo autonome.
 * 2) Écosystème vivant :
 *    - 4 carpes koï subcarangiformes (nageoire caudale fourchue, pectorales directrices, ombre liée
 *      à la profondeur, remontée/happement sur granulés, fuite sur tap brusque).
 *    - Gyrins (Gyrinus) grégaires noirs tournant en cercles rapides.
 *    - Gerris (Gerris lacustris) patinant par poussées/glissades, chassant UNIQUEMENT à partir des
 *      signaux d'onde locaux mesurés aux 6 extrémités de ses pattes (JAMAIS les coords de la proie !).
 *    - Mouche qui se débat (génère une signature d'onde haute fréquence localisée).
 * 3) PondRenderer (Canvas 2D haute précision + champ de caustiques calculé en direct depuis ∇η) :
 *    - Vue 'top'        : plein cadre de dessus (jardin de début d'été).
 *    - Vue 'macro'      : gros plan sur un gerris (pattes articulées, fossettes, anneaux lumineux, signaux).
 *    - Vue 'underwater' : caméra sous la surface (caustiques issues des normales réelles, contraste = soleil).
 *    - Vue 'dewdrop'    : goutte de rosée au bord d'un nénuphar reflétant/réfractant la mare en direct !
 */
(function (root) {
  'use strict';

  // ── Bruit périodique léger pour les reflets de nuages poussés par la brise ──
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return (a + (b - a) * ux) + ((c - a) + (a - b - c + d) * ux) * uy;
  }
  function fbm(x, y) {
    return vnoise(x, y) * 0.55 + vnoise(x * 2.03 + 11.4, y * 2.01 + 4.7) * 0.30 + vnoise(x * 4.1 + 3.2, y * 4.05 + 9.1) * 0.15;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 1) CHAMP D'ONDE 2D SIGNÉ DE LA MARE (192 × 144)
  // ──────────────────────────────────────────────────────────────────────────
  class PondWaveField {
    constructor(nx = 192, nz = 144) {
      this.nx = nx;
      this.nz = nz;
      this.N = nx * nz;
      this.etaPrev = new Float32Array(this.N);
      this.eta = new Float32Array(this.N);
      this.etaNext = new Float32Array(this.N);
      // 0 = eau libre, (0..1] = amortissement fort sous/dans les nénuphars (vrai obstacle!)
      this.padMask = new Float32Array(this.N);
      this.damping = 0.009;    // réglable (slider Amortissement)
      this.time = 0.0;
      this.rainNoiseLevel = 0.0; // énergie moyenne d'onde due à la pluie (diagnostique)
    }

    reset() {
      this.etaPrev.fill(0);
      this.eta.fill(0);
      this.etaNext.fill(0);
      this.rainNoiseLevel = 0;
    }

    rebuildPadMask(lilyPads) {
      this.padMask.fill(0);
      const { nx, nz, padMask } = this;
      for (const pad of lilyPads) {
        if (pad.removed) continue;
        const rMax = pad.r * 1.12;
        const iMin = Math.max(0, Math.floor((pad.u - rMax) * nx));
        const iMax = Math.min(nx - 1, Math.ceil((pad.u + rMax) * nx));
        const jMin = Math.max(0, Math.floor((pad.v - rMax * (nx / nz)) * nz));
        const jMax = Math.min(nz - 1, Math.ceil((pad.v + rMax * (nx / nz)) * nz));
        const aspect = nx / nz;
        for (let y = jMin; y <= jMax; y++) {
          const pv = y / nz;
          for (let x = iMin; x <= iMax; x++) {
            const pu = x / nx;
            const dx = (pu - pad.u);
            const dy = (pv - pad.v) / aspect;
            const dist = Math.hypot(dx, dy);
            const ang = Math.atan2(dy, dx) - pad.rot;
            // Encoche caractéristique du nénuphar (sinus d'angle)
            let dAng = Math.atan2(Math.sin(ang), Math.cos(ang));
            const inNotch = Math.abs(dAng) < pad.notchHalf;
            const irrR = pad.r * (1.0 + 0.055 * Math.sin(ang * 5 + pad.seed) + 0.03 * Math.cos(ang * 9));
            if (!inNotch && dist < irrR * 0.96) {
              const edge = Math.min(1, (irrR * 0.96 - dist) / (irrR * 0.22));
              padMask[y * nx + x] = Math.max(padMask[y * nx + x], 0.92 * edge + 0.08);
            }
          }
        }
      }
    }

    // Ajoute une goutte / onde locale (taille = rayon normalisé en cellules)
    addRipple(u, v, amp = 0.85, radius = 2.1, subtractCenter = true) {
      const cx = u * this.nx;
      const cy = v * this.nz;
      const r2 = radius * radius;
      const iMin = Math.max(2, Math.floor(cx - radius * 2.5));
      const iMax = Math.min(this.nx - 3, Math.ceil(cx + radius * 2.5));
      const jMin = Math.max(2, Math.floor(cy - radius * 2.5));
      const jMax = Math.min(this.nz - 3, Math.ceil(cy + radius * 2.5));
      for (let y = jMin; y <= jMax; y++) {
        for (let x = iMin; x <= iMax; x++) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          if (d2 > r2 * 4.0) continue;
          const idx = y * this.nx + x;
          // L'impact est amorti si sous un nénuphar !
          const pass = 1.0 - this.padMask[idx] * 0.9;
          const ring = subtractCenter
            ? amp * (Math.exp(-d2 / (r2 * 0.85)) - 0.32 * Math.exp(-d2 / (r2 * 2.1)))
            : amp * Math.exp(-d2 / r2);
          this.eta[idx] += ring * pass;
          this.etaPrev[idx] += ring * pass * 0.25;
        }
      }
    }

    sampleEta(u, v) {
      const fx = Math.max(1, Math.min(this.nx - 2.001, u * this.nx));
      const fy = Math.max(1, Math.min(this.nz - 2.001, v * this.nz));
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const r0 = y0 * this.nx, r1 = r0 + this.nx;
      const a = this.eta[r0 + x0], b = this.eta[r0 + x0 + 1];
      const c = this.eta[r1 + x0], d = this.eta[r1 + x0 + 1];
      return (a + (b - a) * tx) + ((c - a) + (a - b - c + d) * tx) * ty;
    }

    sampleGrad(u, v) {
      const du = 1 / this.nx, dv = 1 / this.nz;
      return {
        gx: (this.sampleEta(u + du, v) - this.sampleEta(u - du, v)) * 0.5,
        gy: (this.sampleEta(u, v + dv) - this.sampleEta(u, v - dv)) * 0.5
      };
    }

    isBlocked(u, v) {
      const x = Math.max(0, Math.min(this.nx - 1, Math.round(u * this.nx)));
      const y = Math.max(0, Math.min(this.nz - 1, Math.round(v * this.nz)));
      return this.padMask[y * this.nx + x] > 0.35;
    }

    step(dt = 0.016) {
      const { nx, nz, etaPrev, eta, etaNext, padMask } = this;
      const alpha2 = 0.20;
      const baseDamp = 1.0 - this.damping;
      let energy = 0;

      for (let y = 1; y < nz - 1; y++) {
        const row = y * nx;
        for (let x = 1; x < nx - 1; x++) {
          const i = row + x;
          const pm = padMask[i];
          // Les nénuphars bloquent/amortissent fortement les ondes (vrais obstacles !)
          const localDamp = pm > 0.01 ? baseDamp * (1.0 - pm * 0.52) : baseDamp;
          const eC = eta[i];
          const lap = (eta[i - 1] + eta[i + 1] + eta[i - nx] + eta[i + nx] - 4.0 * eC);
          // Réduction locale de célérité sous la feuille -> légère diffraction / ombre calme
          const locA = alpha2 * (1.0 - pm * 0.72);
          const v = ((2.0 * eC - etaPrev[i]) + locA * lap) * localDamp;
          etaNext[i] = Math.max(-2.2, Math.min(2.2, v));
          energy += v * v;
        }
      }

      // Bords absorbants doux (pas de murs carrés artificiels dans la mare naturelle)
      const sp = 8;
      for (let y = 0; y < nz; y++) {
        const dy = Math.min(y, nz - 1 - y);
        const row = y * nx;
        for (let x = 0; x < nx; x++) {
          const dx = Math.min(x, nx - 1 - x);
          const d = Math.min(dx, dy);
          if (d < sp) {
            const s = (sp - d) / sp;
            etaNext[row + x] *= (1.0 - 0.14 * s * s);
          }
        }
      }

      const old = this.etaPrev;
      this.etaPrev = this.eta;
      this.eta = this.etaNext;
      this.etaNext = old;
      this.time += dt;
      this.rainNoiseLevel = Math.sqrt(energy / this.N);
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2) ÉCOSYSTÈME VIVANT DE LA MARE (koï, gyrins, gerris honnête, mouche, météo)
  // ──────────────────────────────────────────────────────────────────────────
  class PondSimulation {
    constructor(audio = null) {
      this.field = new PondWaveField(192, 144);
      this.audio = audio;
      this.time = 0;
      this.slowMo = false;
      this.view = 'top'; // 'top' | 'macro' | 'underwater' | 'dewdrop'

      // Paramètres utilisateur (sliders + 4 presets : Miroir, Grand vent, Ciel couvert, Flaque)
      this.breeze = 0.25;      // [0..1]
      this.sun = 0.85;         // [0..1] (contraste des caustiques & chaleur solaire !)
      this.reflections = 0.62; // [0..1]
      this.depth = 0.65;       // [0..1] (influence la distance ombre <-> koï !)
      this.damping = 0.009;    // [0.003..0.035]
      this.autoWeather = false;
      this.showGerrisSignals = true;

      // État météo autonome
      this.weatherPhase = 0;
      this.cloudOffset = 0;
      this.cloudShadowPos = -0.3;
      this.autoRainIntensity = 0;
      this.lastDropTimer = 0;
      this.activeShowers = new Map(); // pointerId -> {u, v, timer}

      // Expérience partagée avec la Cuve à Ondes (« Énigme : l'ombre du calme »)
      this.calmShadowMode = false;
      this.calmTimer = 0;

      // Décor naturel (galets, tiges immergées, nénuphars irréguliers, pétales)
      this.pebbles = [];
      this.stems = [];
      this.lilyPads = [];
      this.petals = [];
      this.crowns = [];  // couronnes d'impact éphémères {u,v,age,maxAge,size}
      this.pellets = []; // granulés alimentaires {u,v,age,eaten}

      // Faune vivante
      this.koi = [];
      this.whirligigs = [];
      this.gerris = [];
      this.fly = null;   // {u, v, phase, alive, struggle, timer}

      this._initWorld();
    }

    _initWorld() {
      // Galets clairs & vase ensoleillée
      let rng = 42;
      const rand = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };

      for (let i = 0; i < 68; i++) {
        this.pebbles.push({
          u: 0.03 + rand() * 0.94,
          v: 0.04 + rand() * 0.92,
          r: 0.008 + rand() * 0.022,
          rot: rand() * Math.PI,
          aspect: 0.62 + rand() * 0.32,
          hue: 28 + rand() * 28,
          sat: 12 + rand() * 14,
          lit: 38 + rand() * 24
        });
      }

      // Tiges submergées doucement ondulantes
      for (let i = 0; i < 18; i++) {
        this.stems.push({
          u: 0.08 + rand() * 0.84,
          v: 0.08 + rand() * 0.84,
          len: 0.08 + rand() * 0.14,
          ang: rand() * Math.PI * 2,
          phase: rand() * Math.PI * 2
        });
      }

      // Nénuphars irréguliers (vrais obstacles d'onde !)
      this.lilyPads = [
        { u: 0.17, v: 0.24, r: 0.088, rot: 0.65, notchHalf: 0.23, seed: 1.2, hasFlower: true, flowerAng: 2.2 },
        { u: 0.27, v: 0.17, r: 0.056, rot: 2.1, notchHalf: 0.20, seed: 3.4, hasFlower: false },
        { u: 0.82, v: 0.22, r: 0.078, rot: 3.5, notchHalf: 0.22, seed: 5.1, hasFlower: true, flowerAng: 1.1 },
        { u: 0.77, v: 0.77, r: 0.092, rot: -1.1, notchHalf: 0.24, seed: 2.3, hasFlower: false },
        { u: 0.16, v: 0.79, r: 0.074, rot: 0.2, notchHalf: 0.22, seed: 4.7, hasFlower: false },
        // Feuille mobile du milieu (on peut la glisser pour tester le blocage d'onde devant le gerris !)
        { u: 0.50, v: 0.42, r: 0.052, rot: 1.5, notchHalf: 0.22, seed: 7.3, movable: true, removed: false }
      ];
      this.field.rebuildPadMask(this.lilyPads);

      // Pétales flottants portés par la brise
      for (let i = 0; i < 14; i++) {
        this.petals.push({
          u: 0.1 + rand() * 0.8,
          v: 0.1 + rand() * 0.8,
          rot: rand() * Math.PI * 2,
          vrot: (rand() - 0.5) * 0.3,
          col: i % 3 === 0 ? '#ffdbe5' : (i % 3 === 1 ? '#fff7e8' : '#ffe8c6')
        });
      }

      // 4 carpes koï reconnaissables (motifs Kohaku, Sanke, Yamabuki, Showa)
      this.koi = [
        { u: 0.36, v: 0.58, ang: 0.25, speed: 0.048, targetSpeed: 0.048, len: 0.115, depth: 0.38, swimPhase: 0.0, turnRate: 0, fleeTimer: 0, style: 'kohaku' },
        { u: 0.62, v: 0.36, ang: 2.85, speed: 0.042, targetSpeed: 0.042, len: 0.102, depth: 0.62, swimPhase: 2.1, turnRate: 0, fleeTimer: 0, style: 'yamabuki' },
        { u: 0.44, v: 0.72, ang: -0.65, speed: 0.036, targetSpeed: 0.036, len: 0.095, depth: 0.72, swimPhase: 4.0, turnRate: 0, fleeTimer: 0, style: 'sanke' },
        { u: 0.68, v: 0.62, ang: -2.2, speed: 0.045, targetSpeed: 0.045, len: 0.108, depth: 0.45, swimPhase: 1.4, turnRate: 0, fleeTimer: 0, style: 'showa' }
      ];

      // Groupe grégaire de gyrins noirs (Gyrinidae) tournant en cercles rapides !
      const gcx = 0.64, gcy = 0.25;
      for (let i = 0; i < 9; i++) {
        this.whirligigs.push({
          cx: gcx + (rand() - 0.5) * 0.08,
          cy: gcy + (rand() - 0.5) * 0.07,
          r: 0.014 + rand() * 0.022,
          ang: rand() * Math.PI * 2,
          omega: (rand() > 0.5 ? 1 : -1) * (4.2 + rand() * 2.5),
          u: gcx, v: gcy
        });
      }

      // Gerris (punaise d'eau patineuse) avec capteurs strictement locaux aux 6 extrémités des pattes !
      this.gerris = [
        this._makeGerris(0.32, 0.42, 0.15, true),
        this._makeGerris(0.56, 0.66, -1.8, false)
      ];
    }

    _makeGerris(u, v, ang, isHero) {
      return {
        u, v, vx: 0, vy: 0, ang, isHero,
        stridePhase: 0,
        burstTimer: 0.4,
        resting: true,
        // 6 signaux d'énergie d'onde mesurés UNIQUEMENT sur PondWaveField.sampleEta aux pattes !
        // Ordre : [AvG, AvD, MedG, MedD, ArG, ArD]
        legSignals: new Float32Array(6),
        legHistory: [0, 0, 0, 0, 0, 0],
        lastTurnDir: 0,
        huntingState: 'patrouille', // 'patrouille' | 'alerte' | 'bruit_pluie' | 'capture'
        targetTurnBias: 0
      };
    }

    // Calcule les 6 coordonnées monde des extrémités de pattes (tarses) d'un gerris
    getGerrisTarsi(g, scale = 1.0) {
      const ca = Math.cos(g.ang), sa = Math.sin(g.ang);
      const asp = 192 / 144;
      // Positions locales normalisées (avant = +x, droite = +y)
      const local = [
        [ 0.022, -0.011], [ 0.022,  0.011], // Avant G / D
        [-0.001, -0.036], [-0.001,  0.036], // Médianes G / D (longues rameuses !)
        [-0.032, -0.024], [-0.032,  0.024]  // Arrière G / D (gouvernails)
      ];
      return local.map(([lx, ly]) => ({
        u: g.u + (lx * ca - ly * sa) * scale,
        v: g.v + (lx * sa + ly * ca) * scale * asp
      }));
    }

    applyPreset(name) {
      if (name === 'mirror') {
        this.breeze = 0.04; this.sun = 0.94; this.reflections = 0.88; this.depth = 0.72; this.damping = 0.006;
        this.autoWeather = false; this.autoRainIntensity = 0;
      } else if (name === 'wind') {
        this.breeze = 0.92; this.sun = 0.72; this.reflections = 0.50; this.depth = 0.65; this.damping = 0.011;
        this.autoWeather = true; this.autoRainIntensity = 0.08;
      } else if (name === 'overcast') {
        this.breeze = 0.28; this.sun = 0.16; this.reflections = 0.66; this.depth = 0.65; this.damping = 0.010;
        this.autoWeather = false; this.autoRainIntensity = 0.20;
      } else if (name === 'puddle') {
        this.breeze = 0.14; this.sun = 0.82; this.reflections = 0.78; this.depth = 0.22; this.damping = 0.018;
        this.autoWeather = false; this.autoRainIntensity = 0;
      }
      this.field.damping = this.damping;
    }

    // Goutte unique (« plic » + couronne d'impact)
    drop(u, v, size = 1.0, onLeaf = false) {
      const hitPad = onLeaf || this.field.isBlocked(u, v);
      this.field.addRipple(u, v, 0.9 * size, 1.9 + size * 0.9, true);
      this.crowns.push({ u, v, age: 0, maxAge: 0.55 + size * 0.2, size, onLeaf: hitPad });
      if (this.audio) this.audio.triggerDrop(size, (u - 0.5) * 1.4, hitPad);
    }

    dropPellet(u, v) {
      this.pellets.push({ u, v, age: 0, eaten: false });
      this.field.addRipple(u, v, 0.48, 1.5, true);
      if (this.audio) this.audio.triggerDrop(0.55, (u - 0.5) * 1.2, false);
    }

    // Tap brusque qui fait fuir les koï !
    startleAt(u, v) {
      this.drop(u, v, 1.35, false);
      for (const k of this.koi) {
        const du = k.u - u, dv = k.v - v;
        const d = Math.hypot(du, dv);
        if (d < 0.36) {
          k.ang = Math.atan2(dv, du);
          k.fleeTimer = 1.45;
          k.targetSpeed = 0.185;
          k.depth = Math.min(0.92, k.depth + 0.18);
          this.field.addRipple(k.u, k.v, 0.65, 2.4, true);
        }
      }
    }

    // Pose une mouche qui se débat — le gerris devra la trouver uniquement par ses 6 pattes !
    dropFly(u, v) {
      this.fly = { u, v, phase: 0, alive: true, struggle: 1.0, timer: 0 };
      this.field.addRipple(u, v, 0.85, 2.0, true);
      if (this.audio) this.audio.triggerDrop(0.65, (u - 0.5) * 1.3, false);
    }

    toggleCenterPad() {
      const p = this.lilyPads.find(x => x.movable);
      if (p) {
        p.removed = !p.removed;
        this.field.rebuildPadMask(this.lilyPads);
      }
      return p ? !p.removed : false;
    }

    // Positionne le nénuphar central mobile (pour bloquer les ondes devant le gerris !)
    moveCenterPad(u, v) {
      const p = this.lilyPads.find(x => x.movable);
      if (p) {
        p.u = Math.max(0.12, Math.min(0.88, u));
        p.v = Math.max(0.12, Math.min(0.88, v));
        p.removed = false;
        this.field.rebuildPadMask(this.lilyPads);
      }
    }

    step(rawDt) {
      const dtScale = this.slowMo ? 0.25 : 1.0;
      const dt = Math.min(0.05, rawDt) * dtScale;
      this.time += dt;
      this.cloudOffset += dt * (0.015 + this.breeze * 0.08);
      this.field.damping = this.damping;

      // Météo autonome : rafales, nuage qui passe, averse qui monte/descend, dernière goutte
      let currentRain = this.autoRainIntensity;
      if (this.autoWeather) {
        this.weatherPhase += dt * 0.14;
        const swell = Math.max(0, Math.sin(this.weatherPhase * 0.85) - 0.15);
        currentRain = Math.min(1.0, swell * 0.92 + this.autoRainIntensity * 0.5);
        this.cloudShadowPos = ((this.weatherPhase * 0.35) % 1.8) - 0.4;
        // Dernière grosse goutte tombant du bord d'un nénuphar quand l'averse se calme
        if (swell < 0.08 && this.lastDropTimer <= 0) {
          const pad = this.lilyPads[0];
          this.drop(pad.u + pad.r * 0.85, pad.v + pad.r * 0.2, 1.45, false);
          this.lastDropTimer = 3.2;
        }
        this.lastDropTimer -= dt;
      }

      // Averses autonomes & multi-doigts
      const dropProb = currentRain * dt * 22.0;
      if (Math.random() < dropProb) {
        this.drop(0.06 + Math.random() * 0.88, 0.06 + Math.random() * 0.88, 0.38 + Math.random() * 0.52, false);
      }
      // Rides de brise sur la mare (très fines, jamais rigides)
      if (this.breeze > 0.08 && Math.random() < this.breeze * dt * 14.0) {
        const bu = 0.04 + Math.random() * 0.92;
        const bv = 0.04 + Math.random() * 0.92;
        this.field.addRipple(bu, bv, 0.16 * this.breeze, 2.8, false);
      }
      // Multi-touch : chaque doigt maintenu génère sa propre averse localisée !
      for (const sh of this.activeShowers.values()) {
        sh.timer += dt;
        if (sh.timer > 0.065) {
          sh.timer = 0;
          const ru = sh.u + (Math.random() - 0.5) * 0.065;
          const rv = sh.v + (Math.random() - 0.5) * 0.065;
          this.drop(ru, rv, 0.42 + Math.random() * 0.38, false);
        }
      }

      // Expérience partagée Mare ↔ Cuve (« Énigme : l'ombre du calme »)
      if (this.calmShadowMode) {
        this.calmTimer += dt;
        if (this.calmTimer > 0.38) {
          this.calmTimer = 0;
          this.field.addRipple(0.36, 0.52, 0.85, 2.2, true);
          this.field.addRipple(0.64, 0.52, 0.85, 2.2, true);
        }
      }

      // Mouche qui se débat -> émet une onde périodique caractéristique (1.5-2.5 Hz visuelle)
      if (this.fly && this.fly.alive) {
        this.fly.timer += dt;
        this.fly.phase += dt * 18.0;
        if (this.fly.timer > 0.055) {
          this.fly.timer = 0;
          this.field.addRipple(this.fly.u, this.fly.v, 0.55 * this.fly.struggle, 1.85, true);
        }
      }

      // Mise à jour du champ d'onde 2D
      this.field.step(dt);

      // Couronnes d'impact éphémères
      for (let i = this.crowns.length - 1; i >= 0; i--) {
        this.crowns[i].age += dt;
        if (this.crowns[i].age >= this.crowns[i].maxAge) this.crowns.splice(i, 1);
      }

      // Pétales dérivant doucement avec la brise
      for (const p of this.petals) {
        p.u = (p.u + dt * (0.004 + this.breeze * 0.025) + 1) % 1;
        p.v = (p.v + dt * (0.002 + Math.sin(this.time * 0.7 + p.rot) * 0.005) + 1) % 1;
        p.rot += p.vrot * dt;
      }

      // Koï : nage subcarangiforme, attraction vers les granulés, fuite si tap brusque
      for (const k of this.koi) {
        k.fleeTimer = Math.max(0, k.fleeTimer - dt);
        if (k.fleeTimer <= 0) k.targetSpeed = 0.036 + 0.012 * Math.sin(this.time * 0.5 + k.swimPhase * 0.2);

        // Recherche du granulé le plus proche
        let targetPel = null, bestD = 0.38;
        for (const p of this.pellets) {
          if (p.eaten) continue;
          const d = Math.hypot(p.u - k.u, p.v - k.v);
          if (d < bestD) { bestD = d; targetPel = p; }
        }
        if (targetPel && k.fleeTimer <= 0) {
          const desired = Math.atan2(targetPel.v - k.v, targetPel.u - k.u);
          let diff = Math.atan2(Math.sin(desired - k.ang), Math.cos(desired - k.ang));
          k.ang += diff * Math.min(1, dt * 3.8);
          k.depth += (0.08 - k.depth) * Math.min(1, dt * 1.8); // elle remonte vers la surface !
          k.targetSpeed = Math.min(0.085, 0.04 + bestD * 0.14);
          if (bestD < 0.035) {
            targetPel.eaten = true;
            this.field.addRipple(targetPel.u, targetPel.v, 0.55, 1.9, true);
            if (this.audio) this.audio.triggerGulp((k.u - 0.5) * 1.1);
          }
        } else {
          // Évitement doux des bords de la mare
          const margin = 0.11;
          let steer = Math.sin(this.time * 0.65 + k.len * 40) * 0.35;
          if (k.u < margin) steer += 1.6 * (margin - k.u) / margin * (Math.sin(k.ang) >= 0 ? -1 : 1);
          if (k.u > 1 - margin) steer += 1.6 * (k.u - (1 - margin)) / margin * (Math.sin(k.ang) >= 0 ? 1 : -1);
          if (k.v < margin) steer += 1.6 * (margin - k.v) / margin * (Math.cos(k.ang) >= 0 ? 1 : -1);
          if (k.v > 1 - margin) steer += 1.6 * (k.v - (1 - margin)) / margin * (Math.cos(k.ang) >= 0 ? -1 : 1);
          k.ang += steer * dt;
          k.depth += (0.52 - k.depth) * Math.min(1, dt * 0.45);
        }

        k.speed += (k.targetSpeed - k.speed) * Math.min(1, dt * 4.2);
        k.u = Math.max(0.05, Math.min(0.95, k.u + Math.cos(k.ang) * k.speed * dt));
        k.v = Math.max(0.06, Math.min(0.94, k.v + Math.sin(k.ang) * k.speed * dt));
        // Fréquence d'ondulation caudale couplée à la vitesse réelle
        k.swimPhase += dt * (2.6 + k.speed * 78.0);
        // Léger sillage si la koï nage vite ou en surface
        if ((k.fleeTimer > 0 || k.depth < 0.25) && Math.random() < dt * 9.0) {
          this.field.addRipple(k.u - Math.cos(k.ang) * 0.04, k.v - Math.sin(k.ang) * 0.04, 0.19, 1.8, false);
        }
      }
      // Nettoyage granulés mangés
      for (let i = this.pellets.length - 1; i >= 0; i--) {
        this.pellets[i].age += dt;
        if (this.pellets[i].eaten || this.pellets[i].age > 18) this.pellets.splice(i, 1);
      }

      // Gyrins : tours rapides grégaires en surface
      for (const w of this.whirligigs) {
        w.ang += w.omega * dt;
        w.u = w.cx + Math.cos(w.ang) * w.r;
        w.v = w.cy + Math.sin(w.ang) * w.r * 0.85;
        if (Math.random() < dt * 4.5) this.field.addRipple(w.u, w.v, 0.11, 1.4, false);
      }

      // Gerris : CHASSE STRICTEMENT AVEUGLE aux coordonnées de la mouche !
      // Ne lit QUE PondWaveField.sampleEta() aux 6 tarses !
      for (const g of this.gerris) {
        const tarsi = this.getGerrisTarsi(g, 1.15);
        let sumSig = 0;
        for (let i = 0; i < 6; i++) {
          const val = Math.abs(this.field.sampleEta(tarsi[i].u, tarsi[i].v));
          // Filtrage passe-haut / enveloppe lissée de la vibration tarsale
          g.legSignals[i] = g.legSignals[i] * 0.84 + val * 0.16;
          sumSig += g.legSignals[i];
        }

        const leftSig  = g.legSignals[0] + g.legSignals[2] * 1.35 + g.legSignals[4] * 0.85;
        const rightSig = g.legSignals[1] + g.legSignals[3] * 1.35 + g.legSignals[5] * 0.85;
        const frontSig = g.legSignals[0] + g.legSignals[1];
        const backSig  = g.legSignals[4] + g.legSignals[5];

        const rainBruit = this.field.rainNoiseLevel;
        const threshold = 0.018 + rainBruit * 1.6;
        g.burstTimer -= dt;

        // Détection HONNÊTE : comparaison signal gauche/droite & avant/arrière !
        if (rainBruit > 0.075) {
          g.huntingState = 'bruit_pluie';
          if (g.burstTimer <= 0) {
            g.ang += (Math.random() - 0.5) * 1.4;
            g.burstTimer = 0.6 + Math.random() * 0.6;
          }
        } else if (sumSig > threshold) {
          g.huntingState = 'alerte';
          // Différentiel purement local G/D (principe Murphey 1971 !)
          const asym = (rightSig - leftSig) / Math.max(0.004, rightSig + leftSig);
          const fbBias = backSig > frontSig * 1.25 ? 0.55 : 0.0;
          g.ang += (asym * 3.8 + fbBias) * dt;
          if (g.burstTimer <= 0) {
            // Poussée / glissade caractéristique (burst-and-glide)
            const kick = 0.085;
            g.vx += Math.cos(g.ang) * kick;
            g.vy += Math.sin(g.ang) * kick;
            g.stridePhase = 1.0;
            g.burstTimer = 0.38;
            // Sillage des pattes médianes
            this.field.addRipple(tarsi[2].u, tarsi[2].v, 0.16, 1.5, true);
            this.field.addRipple(tarsi[3].u, tarsi[3].v, 0.16, 1.5, true);
          }
        } else {
          g.huntingState = 'patrouille';
          if (g.burstTimer <= 0) {
            g.ang += (Math.random() - 0.5) * 0.9;
            g.vx += Math.cos(g.ang) * 0.032;
            g.vy += Math.sin(g.ang) * 0.032;
            g.stridePhase = 0.65;
            g.burstTimer = 1.0 + Math.random() * 1.1;
          }
        }

        // Glissade sur le film d'eau + rebond doux des bords
        g.vx *= Math.pow(0.22, dt);
        g.vy *= Math.pow(0.22, dt);
        g.u += g.vx * dt;
        g.v += g.vy * dt;
        g.stridePhase = Math.max(0, g.stridePhase - dt * 2.4);

        if (g.u < 0.08 || g.u > 0.92) { g.ang = Math.PI - g.ang; g.vx *= -0.5; g.u = Math.max(0.08, Math.min(0.92, g.u)); }
        if (g.v < 0.08 || g.v > 0.92) { g.ang = -g.ang; g.vy *= -0.5; g.v = Math.max(0.08, Math.min(0.92, g.v)); }

        // Évite de traverser le cœur des nénuphars
        if (this.field.isBlocked(g.u, g.v)) {
          g.ang += Math.PI * 0.65;
          g.vx = -g.vx * 0.6;
          g.vy = -g.vy * 0.6;
        }

        // Capture naturelle seulement par contact physique direct après poursuite !
        if (this.fly && this.fly.alive && Math.hypot(g.u - this.fly.u, g.v - this.fly.v) < 0.035) {
          this.fly.alive = false;
          g.huntingState = 'capture';
          this.drop(this.fly.u, this.fly.v, 0.72, false);
        }
      }

      // Mise à jour audio de la mare (frémissement pluie + brise)
      if (this.audio) {
        this.audio.updatePond(Math.min(1, currentRain * 0.9 + this.activeShowers.size * 0.25), this.breeze);
      }
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3) RENDERER MULTIVUES DE LA MARE (top / macro / underwater / dewdrop)
  // ──────────────────────────────────────────────────────────────────────────
  class PondRenderer {
    constructor(canvas, sim) {
      this.canvas = canvas;
      this.sim = sim;
      this.ctx = canvas.getContext('2d');
      // Tampon basse-res de la couche d'eau + caustiques calculé directement depuis ∇η !
      this.waterCanvas = document.createElement('canvas');
      this.waterCanvas.width = 192;
      this.waterCanvas.height = 144;
      this.waterCtx = this.waterCanvas.getContext('2d');
      this.waterImg = this.waterCtx.createImageData(192, 144);
      // Tampon miniature pour la goutte de rosée réfractive en direct !
      this.dewSceneCanvas = document.createElement('canvas');
      this.dewSceneCanvas.width = 256;
      this.dewSceneCanvas.height = 192;
      this.dewSceneCtx = this.dewSceneCanvas.getContext('2d');
      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const r = this.canvas.getBoundingClientRect();
      const w = Math.max(2, Math.floor(r.width * dpr));
      const h = Math.max(2, Math.floor(r.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    render() {
      this.resize();
      const ctx = this.ctx;
      const W = this.canvas.width, H = this.canvas.height;
      const v = this.sim.view;
      if (v === 'top') this._renderTopDown(ctx, W, H, false);
      else if (v === 'macro') this._renderMacroGerris(ctx, W, H);
      else if (v === 'underwater') this._renderUnderwater(ctx, W, H);
      else if (v === 'dewdrop') this._renderDewdrop(ctx, W, H);
    }

    _updateCausticsTexture(isUnderwater) {
      const { nx, nz, eta } = this.sim.field;
      const data = this.waterImg.data;
      const sun = this.sim.sun;
      const refl = this.sim.reflections;
      const t = this.sim.cloudOffset;
      const shadowX = this.sim.cloudShadowPos;

      for (let y = 0; y < nz; y++) {
        const yU = Math.max(0, y - 1), yD = Math.min(nz - 1, y + 1);
        const row = y * nx;
        const v = y / nz;
        for (let x = 0; x < nx; x++) {
          const xL = Math.max(0, x - 1), xR = Math.min(nx - 1, x + 1);
          const i = row + x;
          const eC = eta[i];
          const gx = (eta[row + xR] - eta[row + xL]);
          const gy = (eta[yD * nx + x] - eta[yU * nx + x]);
          // Divergence des rayons réfractés -> caustiques RÉELLES issues de la courbure de l'eau !
          const curv = (eta[row + xL] + eta[row + xR] + eta[yU * nx + x] + eta[yD * nx + x] - 4.0 * eC);
          const caust = Math.max(0, -curv * 4.4);

          // Ombre de nuage passant (baisse le contraste localement)
          const u = x / nx;
          let cloudShade = 1.0;
          if (this.sim.autoWeather) {
            const dC = Math.abs(u - shadowX);
            cloudShade = 0.58 + 0.42 * Math.min(1, dC / 0.28);
          }

          const o = i * 4;
          if (isUnderwater) {
            // Sous l'eau : contraste des filets de lumière directement gouverné par uSun !
            const bright = Math.min(1, caust * sun * 1.45 * cloudShade);
            data[o]     = Math.round(115 + bright * 140);
            data[o + 1] = Math.round(188 + bright * 67);
            data[o + 2] = Math.round(190 + bright * 65);
            data[o + 3] = Math.round(Math.min(220, bright * 215 + 16));
          } else {
            // Vu de dessus : subtil éclat des rides + reflets de nuages poussés par la brise
            const spec = Math.max(0, (gx * -0.5 + gy * 0.65) * 4.2 + caust * 0.45) * (0.45 + sun * 0.65) * cloudShade;
            const nCloud = fbm(u * 3.8 + t + gx * 0.35, v * 2.9 + t * 0.45 + gy * 0.35);
            const cloudMix = Math.max(0, nCloud - 0.46) * 1.85 * refl;
            data[o]     = Math.round(Math.min(255, 195 + spec * 60 + cloudMix * 52));
            data[o + 1] = Math.round(Math.min(255, 224 + spec * 31 + cloudMix * 30));
            data[o + 2] = Math.round(Math.min(255, 232 + spec * 23 + cloudMix * 22));
            data[o + 3] = Math.round(Math.min(195, cloudMix * 98 + spec * 112));
          }
        }
      }
      this.waterCtx.putImageData(this.waterImg, 0, 0);
    }

    _drawSubcarangiformKoi(ctx, k, W, H, shadowAlpha = 0.28) {
      const x = k.u * W, y = k.v * H;
      const L = k.len * Math.min(W, H) * 1.18;
      // Profondeur réelle : plus la koï est profonde (k.depth proche de 1), plus son ombre se rapproche d'elle !
      const elev = (1.0 - k.depth) * this.sim.depth;
      const shOffX = L * 0.24 * elev + 3;
      const shOffY = L * 0.32 * elev + 4;

      const palette = {
        kohaku:   { body: '#f7f3eb', blotch: '#d94126', blotch2: null, fin: 'rgba(255,250,242,0.72)' },
        yamabuki: { body: '#f0b844', blotch: '#ffd978', blotch2: null, fin: 'rgba(255,232,165,0.68)' },
        sanke:    { body: '#f4efe6', blotch: '#cf3824', blotch2: '#232020', fin: 'rgba(250,245,238,0.70)' },
        showa:    { body: '#232528', blotch: '#e04f32', blotch2: '#f2ece2', fin: 'rgba(235,230,225,0.58)' }
      }[k.style];

      const drawBody = (isShadow) => {
        ctx.save();
        ctx.translate(isShadow ? x + shOffX : x, isShadow ? y + shOffY : y);
        ctx.rotate(k.ang);

        const segs = 10;
        const ptsL = [], ptsR = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs; // 0 = nez, 1 = pédoncule caudal
          const px = (0.42 - t) * L;
          // Profil subcarangiforme : moitié avant rigide, ondulation croissante vers l'arrière !
          const amp = L * (0.015 + 0.145 * Math.pow(t, 2.2));
          const wave = Math.sin(k.swimPhase - t * 5.2) * amp;
          const halfW = L * (Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.165 + (t > 0.75 ? 0.018 : 0));
          ptsL.push([px, wave - halfW]);
          ptsR.push([px, wave + halfW]);
        }

        // Pectorales en pagaie (se replient quand la koï accélère !)
        const fold = Math.min(0.65, k.speed * 4.0);
        const drawPec = (side) => {
          ctx.beginPath();
          ctx.moveTo(L * 0.14, side * L * 0.12);
          ctx.quadraticCurveTo(L * (0.02 - fold * 0.08), side * L * (0.31 - fold * 0.11), -L * (0.09 + fold * 0.05), side * L * (0.24 - fold * 0.09));
          ctx.quadraticCurveTo(-L * 0.04, side * L * 0.14, L * 0.04, side * L * 0.11);
          ctx.fillStyle = isShadow ? `rgba(12, 24, 18, ${shadowAlpha * 0.7})` : palette.fin;
          ctx.fill();
        };
        drawPec(-1); drawPec(1);

        // Nageoire caudale fourchue à deux lobes
        const tailBaseX = -0.58 * L;
        const tailWave = Math.sin(k.swimPhase - 5.2) * L * 0.16;
        const tailTipWave = Math.sin(k.swimPhase - 6.3) * L * 0.21;
        ctx.beginPath();
        ctx.moveTo(tailBaseX, tailWave);
        ctx.quadraticCurveTo(tailBaseX - L * 0.16, tailTipWave - L * 0.16, tailBaseX - L * 0.28, tailTipWave - L * 0.14);
        ctx.quadraticCurveTo(tailBaseX - L * 0.14, tailTipWave, tailBaseX - L * 0.28, tailTipWave + L * 0.14);
        ctx.quadraticCurveTo(tailBaseX - L * 0.16, tailTipWave + L * 0.16, tailBaseX, tailWave);
        ctx.fillStyle = isShadow ? `rgba(12, 24, 18, ${shadowAlpha * 0.8})` : palette.fin;
        ctx.fill();

        // Corps principal
        ctx.beginPath();
        ctx.moveTo(ptsL[0][0], ptsL[0][1]);
        for (let i = 1; i <= segs; i++) ctx.lineTo(ptsL[i][0], ptsL[i][1]);
        for (let i = segs; i >= 0; i--) ctx.lineTo(ptsR[i][0], ptsR[i][1]);
        ctx.closePath();
        ctx.fillStyle = isShadow ? `rgba(12, 24, 18, ${shadowAlpha})` : palette.body;
        ctx.fill();

        if (!isShadow) {
          // Taches caractéristiques (motif Kohaku/Sanke/Showa)
          ctx.save(); ctx.clip();
          ctx.fillStyle = palette.blotch;
          ctx.beginPath(); ctx.ellipse(L * 0.12, Math.sin(k.swimPhase - 1.2) * L * 0.03, L * 0.18, L * 0.10, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-L * 0.22, Math.sin(k.swimPhase - 3.2) * L * 0.07, L * 0.14, L * 0.08, -0.1, 0, Math.PI * 2); ctx.fill();
          if (palette.blotch2) {
            ctx.fillStyle = palette.blotch2;
            ctx.beginPath(); ctx.ellipse(-L * 0.04, Math.sin(k.swimPhase - 2.0) * L * 0.04 - L * 0.04, L * 0.10, L * 0.06, 0.3, 0, Math.PI * 2); ctx.fill();
          }
          // Reflet doux dorsal
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = Math.max(1.2, L * 0.025);
          ctx.beginPath();
          ctx.moveTo(L * 0.25, 0);
          ctx.quadraticCurveTo(0, Math.sin(k.swimPhase - 2.1) * L * 0.04, -L * 0.42, Math.sin(k.swimPhase - 4.4) * L * 0.10);
          ctx.stroke();
          ctx.restore();
          // Petits yeux noirs
          ctx.fillStyle = '#181414';
          ctx.beginPath(); ctx.arc(L * 0.31, -L * 0.08, Math.max(1.3, L * 0.022), 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(L * 0.31, L * 0.08, Math.max(1.3, L * 0.022), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      };

      drawBody(true);
      ctx.globalAlpha = 1.0 - k.depth * 0.24;
      drawBody(false);
      ctx.globalAlpha = 1.0;
    }

    _drawLilyPad(ctx, p, W, H) {
      if (p.removed) return;
      const x = p.u * W, y = p.v * H;
      const R = p.r * Math.min(W, H);
      // Ombre sous la feuille
      ctx.save();
      ctx.translate(x + R * 0.14, y + R * 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.96, p.rot + p.notchHalf, p.rot + Math.PI * 2 - p.notchHalf);
      ctx.lineTo(0, 0); ctx.closePath();
      ctx.fillStyle = 'rgba(10, 26, 18, 0.34)';
      ctx.fill();
      ctx.restore();

      // Feuille irrégulière veinée
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      const steps = 40;
      ctx.moveTo(0, 0);
      for (let i = 0; i <= steps; i++) {
        const a = p.notchHalf + (i / steps) * (Math.PI * 2 - p.notchHalf * 2);
        const rr = R * (1.0 + 0.055 * Math.sin(a * 5 + p.seed) + 0.03 * Math.cos(a * 9));
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      const grad = ctx.createRadialGradient(-R * 0.22, -R * 0.22, R * 0.08, 0, 0, R);
      grad.addColorStop(0, '#5a9448');
      grad.addColorStop(0.65, '#3b6d34');
      grad.addColorStop(1, '#264d24');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(162, 204, 128, 0.36)';
      ctx.lineWidth = Math.max(1, R * 0.025);
      ctx.stroke();

      // Nervures radiales fines
      ctx.strokeStyle = 'rgba(155, 198, 118, 0.24)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 14; k++) {
        const a = p.notchHalf + 0.16 + (k / 13) * (Math.PI * 2 - p.notchHalf * 2 - 0.32);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9); ctx.stroke();
      }
      // Liseré subtil si c'est la feuille mobile
      if (p.movable) {
        ctx.strokeStyle = 'rgba(245, 224, 130, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, R * 1.06, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      // Fleur de nénuphar rose-crème !
      if (p.hasFlower) {
        const fx = Math.cos(p.flowerAng) * R * 0.38;
        const fy = Math.sin(p.flowerAng) * R * 0.38;
        const fR = R * 0.28;
        ctx.translate(fx, fy);
        for (let ring = 0; ring < 2; ring++) {
          const nPet = ring === 0 ? 8 : 6;
          for (let i = 0; i < nPet; i++) {
            ctx.save();
            ctx.rotate((i / nPet) * Math.PI * 2 + ring * 0.35);
            ctx.beginPath();
            ctx.ellipse(fR * (ring === 0 ? 0.58 : 0.38), 0, fR * (ring === 0 ? 0.52 : 0.34), fR * 0.18, 0, 0, Math.PI * 2);
            ctx.fillStyle = ring === 0 ? '#f7dce4' : '#fff5f7';
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.fillStyle = '#f2be42';
        ctx.beginPath(); ctx.arc(0, 0, fR * 0.22, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    _drawGerris(ctx, g, W, H, scale = 1.0, showSignals = false) {
      const cx = g.u * W, cy = g.v * H;
      const S = Math.min(W, H) * 0.042 * scale;
      const row = Math.sin(g.stridePhase * Math.PI) * 0.28;

      const joints = [
        // [coxa, tibia/femur, tarse] — 6 pattes fines articulées !
        [[ 0.25, -0.10], [ 0.48, -0.22], [ 0.62, -0.30]], // Av G
        [[ 0.25,  0.10], [ 0.48,  0.22], [ 0.62,  0.30]], // Av D
        [[ 0.02, -0.12], [-0.14 - row * 0.4, -0.68], [-0.36 - row * 0.9, -1.10]], // Med G
        [[ 0.02,  0.12], [-0.14 - row * 0.4,  0.68], [-0.36 - row * 0.9,  1.10]], // Med D
        [[-0.24, -0.09], [-0.62, -0.45], [-0.95, -0.78]], // Ar G
        [[-0.24,  0.09], [-0.62,  0.45], [-0.95,  0.78]]  // Ar D
      ];

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(g.ang);

      // 1) Ombres caractéristiques au fond : fossette concave = lentille divergente ->
      //    tache sombre CERNÉE D'UN ANNEAU LUMINEUX doré/blanc ! (Wayne Knox)
      const shX = S * 0.42 * (0.6 + this.sim.depth * 0.5);
      const shY = S * 0.52 * (0.6 + this.sim.depth * 0.5);
      ctx.save();
      ctx.translate(shX, shY);
      for (let i = 0; i < 6; i++) {
        const tip = joints[i][2];
        const r = (i < 2 ? 0.14 : 0.22) * S;
        const px = tip[0] * S, py = tip[1] * S;
        const ringGrad = ctx.createRadialGradient(px, py, r * 0.35, px, py, r * 1.45);
        ringGrad.addColorStop(0.0, 'rgba(10, 20, 18, 0.56)');
        ringGrad.addColorStop(0.55, 'rgba(10, 20, 18, 0.32)');
        ringGrad.addColorStop(0.76, `rgba(255, 248, 205, ${0.42 + this.sim.sun * 0.45})`);
        ringGrad.addColorStop(1.0, 'rgba(255, 248, 205, 0.0)');
        ctx.fillStyle = ringGrad;
        ctx.beginPath(); ctx.arc(px, py, r * 1.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // 2) Petites fossettes (ménisques concaves) sur le film d'eau sous chaque patte
      for (let i = 0; i < 6; i++) {
        const tip = joints[i][2];
        const px = tip[0] * S, py = tip[1] * S;
        ctx.strokeStyle = 'rgba(215, 248, 255, 0.52)';
        ctx.lineWidth = Math.max(1, S * 0.032);
        ctx.beginPath(); ctx.ellipse(px, py, S * 0.16, S * 0.12, 0, 0, Math.PI * 2); ctx.stroke();

        // Au ralenti / en macro : révèle EXACTEMENT le signal d'onde capté par cette patte !
        if (showSignals) {
          const sig = Math.min(1, g.legSignals[i] * 6.0);
          if (sig > 0.05) {
            ctx.strokeStyle = i % 2 === 0 ? `rgba(110, 240, 255, ${0.32 + sig * 0.58})` : `rgba(255, 204, 92, ${0.32 + sig * 0.58})`;
            ctx.lineWidth = Math.max(1.4, S * 0.042);
            ctx.beginPath();
            ctx.arc(px, py, S * (0.18 + sig * 0.28), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // 3) Pattes articulées fines (hydrophobes, reflets cuivrés)
      ctx.strokeStyle = '#1e1b18';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1.1, S * 0.046);
      for (const j of joints) {
        ctx.beginPath();
        ctx.moveTo(j[0][0] * S, j[0][1] * S);
        ctx.lineTo(j[1][0] * S, j[1][1] * S);
        ctx.lineTo(j[2][0] * S, j[2][1] * S);
        ctx.stroke();
      }

      // 4) Corps fuselé brun-bronze du gerris + antennes
      ctx.fillStyle = '#25211c';
      ctx.beginPath();
      ctx.ellipse(-S * 0.06, 0, S * 0.38, S * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a3d2f';
      ctx.beginPath();
      ctx.ellipse(0.08 * S, -S * 0.02, S * 0.19, S * 0.042, 0, 0, Math.PI * 2);
      ctx.fill();
      // Antennes
      ctx.strokeStyle = '#25211c';
      ctx.lineWidth = Math.max(1, S * 0.026);
      ctx.beginPath(); ctx.moveTo(S * 0.30, -S * 0.03); ctx.lineTo(S * 0.46, -S * 0.14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(S * 0.30,  S * 0.03); ctx.lineTo(S * 0.46,  S * 0.14); ctx.stroke();

      ctx.restore();
    }

    _renderTopDown(ctx, W, H, minimalForDew) {
      // 1) Fond de mare ensoleillé (vase claire + galets + tiges submergées)
      const sun = this.sim.sun;
      const bg = ctx.createRadialGradient(W * 0.45, H * 0.38, W * 0.06, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      const lit = 0.52 + sun * 0.48;
      bg.addColorStop(0, `rgb(${Math.round(78 * lit)}, ${Math.round(128 * lit)}, ${Math.round(104 * lit)})`);
      bg.addColorStop(0.65, `rgb(${Math.round(44 * lit)}, ${Math.round(86 * lit)}, ${Math.round(74 * lit)})`);
      bg.addColorStop(1, `rgb(${Math.round(24 * lit)}, ${Math.round(52 * lit)}, ${Math.round(46 * lit)})`);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Galets clairs
      for (const p of this.sim.pebbles) {
        ctx.save();
        ctx.translate(p.u * W, p.v * H);
        ctx.rotate(p.rot);
        ctx.fillStyle = `hsla(${p.hue}, ${p.sat}%, ${Math.round(p.lit * lit)}%, 0.62)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * W, p.r * W * p.aspect, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Tiges immergées ondulantes
      ctx.strokeStyle = `rgba(38, 78, 42, ${0.42 + sun * 0.16})`;
      ctx.lineWidth = Math.max(1.5, W * 0.003);
      for (const st of this.sim.stems) {
        const sway = Math.sin(this.sim.time * 0.8 + st.phase) * 0.012 * (1 + this.sim.breeze * 2);
        const sx = st.u * W, sy = st.v * H;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + Math.cos(st.ang) * st.len * W * 0.5 + sway * W, sy + Math.sin(st.ang) * st.len * H * 0.5,
          sx + Math.cos(st.ang) * st.len * W, sy + Math.sin(st.ang) * st.len * H);
        ctx.stroke();
      }

      // 2) Carpes koï subcarangiformes
      for (const k of this.sim.koi) this._drawSubcarangiformKoi(ctx, k, W, H, 0.30);

      // 3) Couche d'eau dynamique : reflets de nuages + rides/caustiques calculés depuis ∇η !
      this._updateCausticsTexture(false);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(this.waterCanvas, 0, 0, W, H);
      ctx.restore();

      // 4) Granulés flottants
      for (const p of this.sim.pellets) {
        ctx.fillStyle = '#8b5728';
        ctx.beginPath(); ctx.arc(p.u * W, p.v * H, Math.max(3, W * 0.005), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,235,190,0.45)'; ctx.lineWidth = 1; ctx.stroke();
      }

      // 5) Nénuphars irréguliers (vrais obstacles d'onde !)
      for (const pad of this.sim.lilyPads) this._drawLilyPad(ctx, pad, W, H);

      // 6) Pétales flottants
      for (const pt of this.sim.petals) {
        ctx.save();
        ctx.translate(pt.u * W, pt.v * H);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.col;
        ctx.beginPath(); ctx.ellipse(0, 0, W * 0.007, W * 0.004, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 7) Mouche qui se débat (audit macro : tête, yeux composés, thorax, abdomen rayé, ailes nervurées !)
      if (this.sim.fly && this.sim.fly.alive) {
        const fx = this.sim.fly.u * W, fy = this.sim.fly.v * H;
        const wing = Math.sin(this.sim.fly.phase) * 0.42;
        ctx.save();
        ctx.translate(fx, fy);
        // Micro-sillage vibrant autour de la mouche
        ctx.strokeStyle = 'rgba(220, 248, 255, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(0, 0, 9.5 + Math.abs(wing) * 7, 0, Math.PI * 2); ctx.stroke();
        // Ailes translucides nervurées
        const drawWing = (side) => {
          ctx.save();
          ctx.rotate(side * (0.58 + wing * 0.6));
          ctx.fillStyle = 'rgba(235, 250, 255, 0.62)';
          ctx.strokeStyle = 'rgba(130, 165, 180, 0.55)';
          ctx.lineWidth = 0.7;
          ctx.beginPath(); ctx.ellipse(side * 6.5, -1.5, 7.5, 3.0, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -1.5); ctx.lineTo(side * 12, -1.5); ctx.stroke();
          ctx.restore();
        };
        drawWing(-1); drawWing(1);
        // Fines pattes
        ctx.strokeStyle = '#181412'; ctx.lineWidth = 0.85;
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(s * 2, -1); ctx.lineTo(s * 7.5, -4.5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(s * 2, 1.5); ctx.lineTo(s * 8, 2.5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(s * 1.5, 4); ctx.lineTo(s * 6, 8); ctx.stroke();
        }
        // Abdomen rayé ambre/noir
        ctx.fillStyle = '#33291e';
        ctx.beginPath(); ctx.ellipse(0, 3.8, 3.6, 5.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#9c7d48'; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(-3.0, 2.6); ctx.lineTo(3.0, 2.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-2.7, 5.0); ctx.lineTo(2.7, 5.0); ctx.stroke();
        // Thorax sombre brillant
        ctx.fillStyle = '#1c2026';
        ctx.beginPath(); ctx.ellipse(0, -1.4, 3.1, 3.3, 0, 0, Math.PI * 2); ctx.fill();
        // Tête & gros yeux composés brun-rouge
        ctx.fillStyle = '#201c1a';
        ctx.beginPath(); ctx.arc(0, -5.2, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7e2a22';
        ctx.beginPath(); ctx.arc(-1.6, -5.4, 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc( 1.6, -5.4, 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 8) Gyrins noirs vernissés (Gyrinidae) — audit macro : reflets bleutés, micro-pattes & sillage !
      for (const w of this.sim.whirligigs) {
        ctx.save();
        ctx.translate(w.u * W, w.v * H);
        ctx.rotate(w.ang + Math.PI * 0.5);
        // Petit sillage double en V derrière le gyrin
        ctx.strokeStyle = 'rgba(220, 248, 255, 0.34)';
        ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(-10, -4.5); ctx.moveTo(-3, 1); ctx.lineTo(-10, 4.5); ctx.stroke();
        // Pattes nageuses
        ctx.strokeStyle = '#1b2024'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, -2.5); ctx.lineTo(-2, -4.8); ctx.moveTo(0, 2.5); ctx.lineTo(-2, 4.8); ctx.stroke();
        // Carapace ovale vernissée
        const cg = ctx.createRadialGradient(1.2, -0.8, 0.4, 0, 0, 5.2);
        cg.addColorStop(0, '#3e5d73');
        cg.addColorStop(0.45, '#121920');
        cg.addColorStop(1, '#05080b');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.ellipse(0, 0, 5.2, 2.9, 0, 0, Math.PI * 2); ctx.fill();
        // Éclat spéculaire de ciel sur la carapace
        ctx.fillStyle = 'rgba(210, 240, 255, 0.78)';
        ctx.beginPath(); ctx.ellipse(1.5, -0.9, 1.9, 0.65, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 9) Gerris patineurs (signaux colorés uniquement au ralenti ou en macro pour préserver le naturel !)
      for (const g of this.sim.gerris) {
        this._drawGerris(ctx, g, W, H, 1.0, !minimalForDew && this.sim.slowMo && this.sim.showGerrisSignals);
      }

      // 10) Couronnes d'impact éphémères (1er toucher = belle goutte qui s'ouvre !)
      for (const cr of this.sim.crowns) {
        const p = cr.age / cr.maxAge;
        const R = (0.012 + p * 0.055 * cr.size) * Math.min(W, H);
        ctx.save();
        ctx.strokeStyle = `rgba(240, 252, 255, ${(1 - p) * 0.78})`;
        ctx.lineWidth = Math.max(1.2, (1 - p) * 3.2 * cr.size);
        ctx.beginPath(); ctx.arc(cr.u * W, cr.v * H, R, 0, Math.PI * 2); ctx.stroke();
        if (p > 0.14) {
          ctx.strokeStyle = `rgba(218, 246, 255, ${(1 - p) * 0.44})`;
          ctx.lineWidth = Math.max(0.8, (1 - p) * 1.6 * cr.size);
          ctx.beginPath(); ctx.arc(cr.u * W, cr.v * H, R * 0.62, 0, Math.PI * 2); ctx.stroke();
        }
        if (p < 0.35 && !cr.onLeaf) {
          // Petit jet central de rebond de la goutte !
          const jet = Math.sin((p / 0.35) * Math.PI);
          ctx.fillStyle = `rgba(255,255,255,${jet * 0.85})`;
          ctx.beginPath(); ctx.arc(cr.u * W, cr.v * H, Math.max(2, 5.5 * jet * cr.size), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // 11) Repère subtil « Énigme : l'ombre du calme »
      if (!minimalForDew && this.sim.calmShadowMode) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,222,128,0.65)';
        ctx.setLineDash([5, 5]); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0.36 * W, 0.52 * H, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0.64 * W, 0.52 * H, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Gros plan saisissant sur le gerris héroïque : 6 pattes articulées, fossettes, anneaux lumineux, signaux !
    _renderMacroGerris(ctx, W, H) {
      const hero = this.sim.gerris[0];
      const sun = this.sim.sun;
      const lit = 0.58 + sun * 0.42;
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.04, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, `rgb(${Math.round(88 * lit)}, ${Math.round(146 * lit)}, ${Math.round(118 * lit)})`);
      bg.addColorStop(1, `rgb(${Math.round(32 * lit)}, ${Math.round(64 * lit)}, ${Math.round(58 * lit)})`);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Fond caustiques très doux au ralenti
      this._updateCausticsTexture(true);
      ctx.save();
      ctx.globalAlpha = 0.25 + sun * 0.35;
      ctx.drawImage(this.waterCanvas, 0, 0, W, H);
      ctx.restore();

      // Dessine le gerris centré à grande échelle (6.2×)
      const proxy = { ...hero, u: 0.5, v: 0.5 };
      this._drawGerris(ctx, proxy, W, H, 6.2, true);

      // Pastille lisible en haut à gauche (signaux locaux captés uniquement !)
      ctx.save();
      const labels = ['AvG','AvD','MedG','MedD','ArG','ArD'];
      const summary = labels.map((l, i) => `${l}:${(hero.legSignals[i] * 100).toFixed(0)}`).join(' · ');
      const txt = `Gerris (${hero.huntingState}) — Signaux tarses : ${summary}`;
      const fs = Math.max(12, Math.round(W * 0.0115));
      ctx.font = `600 ${fs}px 'Voyages Sans', system-ui, sans-serif`;
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(10, 26, 28, 0.72)';
      ctx.beginPath();
      ctx.roundRect(14, 68, Math.min(W - 28, tw + 24), fs + 16, 10);
      ctx.fill();
      ctx.fillStyle = 'rgba(232,250,248,0.95)';
      ctx.fillText(txt, 26, 68 + fs + 4);
      ctx.restore();
    }

    // Caméra sous l'eau : La Fabrique de Caustiques (réfraction Snell + normals de PondWaveField !)
    _renderUnderwater(ctx, W, H) {
      const sun = this.sim.sun;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, `rgb(${Math.round(38 + sun * 72)}, ${Math.round(122 + sun * 78)}, ${Math.round(140 + sun * 75)})`);
      g.addColorStop(0.68, `rgb(${Math.round(28 + sun * 44)}, ${Math.round(78 + sun * 48)}, ${Math.round(80 + sun * 38)})`);
      g.addColorStop(1, `rgb(${Math.round(38 + sun * 36)}, ${Math.round(58 + sun * 32)}, ${Math.round(44 + sun * 22)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // Galets du fond
      for (const p of this.sim.pebbles) {
        ctx.fillStyle = `hsla(${p.hue}, ${p.sat + 6}%, ${Math.round(p.lit * (0.55 + sun * 0.55))}%, 0.78)`;
        ctx.beginPath();
        ctx.ellipse(p.u * W, H * 0.35 + p.v * H * 0.65, p.r * W * 1.15, p.r * W * p.aspect * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Koï vue entre deux eaux
      for (const k of this.sim.koi) {
        const kk = { ...k, v: 0.25 + k.v * 0.62 };
        this._drawSubcarangiformKoi(ctx, kk, W, H, 0.22);
      }

      // Réseau de caustiques directement calculé depuis les pentes de la surface !
      this._updateCausticsTexture(true);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22 + sun * 0.78;
      ctx.drawImage(this.waterCanvas, 0, 0, W, H);
      ctx.restore();
    }

    // Goutte de rosée au bord d'un nénuphar — reflète/réfracte la mare vivante en direct !
    _renderDewdrop(ctx, W, H) {
      // 1) Rend d'abord la vraie mare en direct dans un tampon hors-écran
      this._renderTopDown(this.dewSceneCtx, this.dewSceneCanvas.width, this.dewSceneCanvas.height, true);

      // 2) Gros plan sur le bord de la feuille de nénuphar verte
      const bg = ctx.createRadialGradient(W * 0.35, H * 0.45, W * 0.05, W * 0.5, H * 0.5, W * 0.75);
      bg.addColorStop(0, '#5a9448');
      bg.addColorStop(0.6, '#2d5c2b');
      bg.addColorStop(1, '#11291e');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Nervures macro
      ctx.strokeStyle = 'rgba(170,212,135,0.22)'; ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        ctx.beginPath(); ctx.moveTo(-20, H * (0.1 + i * 0.12)); ctx.quadraticCurveTo(W * 0.45, H * (0.28 + i * 0.08), W * 1.1, H * (0.14 + i * 0.1)); ctx.stroke();
      }

      // 3) Goutte sphérique de rosée au centre : ombre + réfraction inversée + Fresnel !
      const cx = W * 0.52, cy = H * 0.50;
      const R = Math.min(W, H) * 0.29;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 22, 14, 0.48)';
      ctx.beginPath(); ctx.ellipse(cx + R * 0.16, cy + R * 0.20, R * 1.02, R * 0.90, 0.2, 0, Math.PI * 2); ctx.fill();

      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
      // Image inversée de la mare VIVANTE (koï / gouttes / gerris visibles DEDANS !)
      ctx.translate(cx, cy);
      ctx.scale(-1.12, -1.12);
      ctx.drawImage(this.dewSceneCanvas, -R, -R, R * 2, R * 2);
      ctx.restore();

      // Bord de Fresnel & double reflet de ciel
      const rim = ctx.createRadialGradient(cx, cy, R * 0.62, cx, cy, R);
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(0.84, 'rgba(215,245,255,0.28)');
      rim.addColorStop(1, 'rgba(255,255,255,0.72)');
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

      // Reflets doux façon vraie goutte de rosée macro (pas de disque plat !)
      ctx.save();
      ctx.translate(cx - R * 0.34, cy - R * 0.34);
      ctx.rotate(-0.68);
      const specG = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.24);
      specG.addColorStop(0.0, 'rgba(255,255,255,0.92)');
      specG.addColorStop(0.55, 'rgba(255,255,255,0.48)');
      specG.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = specG;
      ctx.scale(1.0, 0.56);
      ctx.beginPath(); ctx.arc(0, 0, R * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const spec2 = ctx.createRadialGradient(cx + R * 0.32, cy + R * 0.34, 0, cx + R * 0.32, cy + R * 0.34, R * 0.11);
      spec2.addColorStop(0, 'rgba(220,248,255,0.62)');
      spec2.addColorStop(1, 'rgba(220,248,255,0.0)');
      ctx.fillStyle = spec2;
      ctx.beginPath(); ctx.arc(cx + R * 0.32, cy + R * 0.34, R * 0.11, 0, Math.PI * 2); ctx.fill();
    }
  }

  root.PondWaveField = PondWaveField;
  root.PondSimulation = PondSimulation;
  root.PondRenderer = PondRenderer;
})(typeof globalThis !== 'undefined' ? globalThis : window);
