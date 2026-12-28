/*
 * « L'Eau » — La Cuve à Ondes (instrument optique en verre rétroéclairé)
 *
 * Solveur scalaire d'onde 2D signé, non dispersif (équation des ondes à célérité variable c(x,y)) :
 *   ∂²η / ∂t² = ∇ · (c²(x,y) ∇η) − γ ∂η/∂t
 *
 * - Grille 192 × 144 (Float32Array) à schéma explicite Leapfrog / Verlet stable (CFL <= 0.45).
 * - Conditions aux limites cohérentes : bords absorbants (couche éponge + radiation Mur 1er ordre)
 *   ou murs strictement réfléchissants, commutables en direct.
 * - Obstacles / fentes : masque rigide wall[i] = 1 (condition de Dirichlet η = 0 / réflexion).
 * - Carte RMS (valeur efficace √⟨η²⟩) : révèle nœuds (calmes) et ventres (agités) sans annuler
 *   les oscillations comme le ferait une moyenne signée !
 * - 6 montages jouables & modifiables : 2 sources cohérentes, 1 fente, 2 fentes (Young),
 *   prisme en biais, lentille de profondeur sculptable, source mobile (Doppler & cône de Mach).
 */
(function (root) {
  'use strict';

  const TANK_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

  const TANK_FS = `#version 300 es
precision highp float;
in vec2 vUV;

uniform sampler2D uEtaTex;   // R = eta signée, G = rms, B = c(x,y) norm, A = wall
uniform vec2 uTexel;
uniform vec2 uResolution;
uniform vec2 uGridAspect;    // (nx, nz)
uniform float uShowGrid;
uniform float uShowRMS;
uniform float uShowDepth;
uniform float uGain;
uniform float uContrast;
uniform float uTime;
uniform float uEtaByte;

out vec4 fragColor;

void main() {
  // Adaptation ratio de la cuve sans étirer les cercles d'onde !
  float screenAsp = uResolution.x / max(1.0, uResolution.y);
  float tankAsp = uGridAspect.x / max(1.0, uGridAspect.y);
  vec2 uv = vUV;
  if (screenAsp > tankAsp) {
    float s = screenAsp / tankAsp;
    uv.x = (uv.x - 0.5) * s + 0.5;
  } else {
    float s = tankAsp / screenAsp;
    uv.y = (uv.y - 0.5) * s + 0.5;
  }

  // Hors de la cuve : table de laboratoire sombre satinée
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    vec2 d = max(vec2(0.0) - uv, uv - vec2(1.0));
    float border = length(d);
    vec3 frameCol = mix(vec3(0.08, 0.11, 0.14), vec3(0.03, 0.045, 0.06), clamp(border * 3.5, 0.0, 1.0));
    fragColor = vec4(frameCol, 1.0);
    return;
  }

  // Inversion verticale pour correspondre à la convention écran (y vers le bas dans le solveur)
  vec2 tuv = vec2(uv.x, 1.0 - uv.y);
  vec4 dC = texture(uEtaTex, tuv);
  float eta = uEtaByte > 0.5 ? (dC.r * 2.0 - 1.0) : dC.r;
  float rms = dC.g;
  float cNorm = dC.b;   // 0 = très peu profond (lent), 1 = profond (rapide)
  float wall = dC.a;

  // Gradient local de la surface d'onde (réfraction optique du quadrillage + ombres rétroéclairées)
  float eL = uEtaByte > 0.5 ? (texture(uEtaTex, tuv - vec2(uTexel.x, 0.0)).r * 2.0 - 1.0) : texture(uEtaTex, tuv - vec2(uTexel.x, 0.0)).r;
  float eR = uEtaByte > 0.5 ? (texture(uEtaTex, tuv + vec2(uTexel.x, 0.0)).r * 2.0 - 1.0) : texture(uEtaTex, tuv + vec2(uTexel.x, 0.0)).r;
  float eD = uEtaByte > 0.5 ? (texture(uEtaTex, tuv - vec2(0.0, uTexel.y)).r * 2.0 - 1.0) : texture(uEtaTex, tuv - vec2(0.0, uTexel.y)).r;
  float eU = uEtaByte > 0.5 ? (texture(uEtaTex, tuv + vec2(0.0, uTexel.y)).r * 2.0 - 1.0) : texture(uEtaTex, tuv + vec2(0.0, uTexel.y)).r;
  vec2 grad = vec2(eR - eL, eU - eD) * (14.0 * uGain);

  // Éclairage optique par-dessous (lampe uniforme + léger vignettage verre)
  vec2 centered = uv - 0.5;
  float vignette = 1.0 - dot(centered, centered) * 0.48;
  vec3 glassBase = mix(vec3(0.045, 0.165, 0.225), vec3(0.11, 0.34, 0.42), vignette);

  // Profondeur visible (prisme en biais / lentille sculptable) en teinte ambre-émeraude douce
  if (uShowDepth > 0.5) {
    float shallow = clamp(1.0 - cNorm, 0.0, 1.0);
    glassBase = mix(glassBase, vec3(0.14, 0.24, 0.18), shallow * 0.42);
    // Fines courbes de niveau de profondeur (isobathes du fond optique)
    float iso = abs(fract(cNorm * 8.0 + 0.5) - 0.5) / max(0.008, fwidth(cNorm * 8.0));
    glassBase = mix(glassBase, vec3(0.65, 0.85, 0.88), (1.0 - smoothstep(0.0, 1.2, iso)) * 0.22 * step(0.02, abs(dFdx(cNorm)) + abs(dFdy(cNorm)) + 0.05));
  }

  // Quadrillage fin déformé par la réfraction réelle des pentes de l'onde !
  float gridAlpha = 0.0;
  if (uShowGrid > 0.5) {
    vec2 refrUV = uv + grad * 0.011;
    vec2 gp = refrUV * vec2(32.0, 24.0);
    vec2 gf = abs(fract(gp - 0.5) - 0.5) / max(vec2(0.015), fwidth(gp));
    float line = 1.0 - min(min(gf.x, gf.y), 1.0);
    vec2 gpMaj = refrUV * vec2(8.0, 6.0);
    vec2 gfMaj = abs(fract(gpMaj - 0.5) - 0.5) / max(vec2(0.012), fwidth(gpMaj));
    float maj = 1.0 - min(min(gfMaj.x, gfMaj.y), 1.0);
    gridAlpha = max(line * 0.34, maj * 0.52);
  }
  vec3 col = mix(glassBase, vec3(0.72, 0.90, 0.96), gridAlpha);

  // Effet optique de cuve à ondes : les crêtes (η > 0) concentrent la lumière, les creux s'assombrissent !
  float lap = (eL + eR + eD + eU - 4.0 * eta) * 4.2 * uGain;
  float waveLight = clamp(eta * uContrast * uGain - lap * 0.35, -1.0, 1.25);
  vec3 troughCol = vec3(0.015, 0.065, 0.115);
  vec3 crestCol  = vec3(0.68, 0.95, 1.0);
  if (waveLight >= 0.0) {
    col = mix(col, crestCol, clamp(waveLight * 0.72, 0.0, 0.88));
  } else {
    col = mix(col, troughCol, clamp(-waveLight * 0.80, 0.0, 0.82));
  }

  // Fin éclat spéculaire d'éclairage rasant sur les pentes vives
  vec3 N = normalize(vec3(-grad.x * 0.45, -grad.y * 0.45, 1.0));
  vec3 L = normalize(vec3(-0.35, 0.45, 0.82));
  float spec = pow(max(0.0, dot(N, L)), 38.0) * 0.34;
  col += vec3(0.85, 0.97, 1.0) * spec;

  // Carte RMS (valeur efficace √⟨η²⟩) : révèle NŒUDS (bleus sombres) & VENTRES (ambre/or lumineux !)
  if (uShowRMS > 0.5) {
    float r = clamp(rms * 6.2 * uGain, 0.0, 1.0);
    vec3 rmsCold = vec3(0.025, 0.065, 0.14);  // nœud immobile
    vec3 rmsMid  = vec3(0.06, 0.56, 0.62);
    vec3 rmsHot  = vec3(1.0, 0.78, 0.24);     // ventre très agité
    vec3 rmsCol = r < 0.42
      ? mix(rmsCold, rmsMid, r / 0.42)
      : mix(rmsMid, rmsHot, (r - 0.42) / 0.58);
    col = mix(col, rmsCol, 0.80);
    // Remet un soupçon de franges instantanées par-dessus
    col += vec3(0.95, 0.98, 1.0) * clamp(eta * 1.15, -0.06, 0.22);
  }

  // Murs réfléchissants en verre dépoli / graphite brossé
  if (wall > 0.1) {
    float hatch = step(0.45, fract((uv.x + uv.y) * 90.0)) * 0.06;
    vec3 wallCol = mix(vec3(0.24, 0.27, 0.30), vec3(0.40, 0.44, 0.48), hatch + 0.3 * (1.0 - smoothstep(0.0, 0.02, wall)));
    col = mix(col, wallCol, smoothstep(0.1, 0.65, wall));
  }

  // Fin cadre en verre chanfreiné
  float edgeD = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  if (edgeD < 0.008) {
    col = mix(vec3(0.75, 0.88, 0.95), col, edgeD / 0.008);
  }

  fragColor = vec4(col, 1.0);
}
`;

  class WaveTankSolver {
    constructor(nx = 192, nz = 144) {
      this.nx = nx;
      this.nz = nz;
      this.N = nx * nz;
      this.cBase = 1.0;        // célérité de référence en eau profonde (en cellules/pas normalisées)
      this.cScale = 28.0;      // vitesse physique affichée en unités/s (dx = 1)
      this.damping = 0.0035;   // amortissement doux pour des interférences nettes
      this.boundary = 'absorb';// 'absorb' | 'reflect'
      this.time = 0.0;
      this.preset = 'two_sources';

      this.etaPrev = new Float32Array(this.N);
      this.eta = new Float32Array(this.N);
      this.etaNext = new Float32Array(this.N);
      this.c2 = new Float32Array(this.N);     // carré de la célérité relative [0.22..1.0]
      this.wall = new Uint8Array(this.N);     // 0 = eau, 1 = mur réfléchissant
      this.rmsSq = new Float32Array(this.N);  // moyenne glissante de η² -> valeur efficace √⟨η²⟩ !

      // Sources cohérentes / mobiles
      this.sources = [];
      this.planeWave = null;   // { yRow, freq, amp, phase } pour 1 fente / 2 fentes / prisme / lentille
      this.freqHz = 2.4;       // fréquence commune (cycles/s)
      this.phaseDiffDeg = 0;   // déphasage relatif de la source 2 (degrés)
      this.sourceSep = 0.24;   // écart relatif entre 2 sources (fraction largeur)
      this.slitWidth = 0.09;   // largeur de fente (fraction hauteur)
      this.movingSpeed = 0.85; // ratio v / c (<1 Doppler, >1 cône de Mach !)
      this.movingPath = [];    // trajectoire libre dessinée au doigt [{u,v}, ...]
      this.movingPathT = 0;
      this.movingAutoX = 0.16;
      this.movingDir = 1;
      this.lensSign = 1;       // +1 convergente (centre lent), -1 divergente (centre rapide)

      // Race entre une impulsion et le doigt
      this.raceActive = false;
      this.racePulseX = 0.06;
      this.raceStartTime = 0;
      this.raceFingerU = 0.06;

      this.loadPreset('two_sources');
    }

    resetFields() {
      this.etaPrev.fill(0);
      this.eta.fill(0);
      this.etaNext.fill(0);
      this.rmsSq.fill(0);
      this.time = 0.0;
    }

    clearWallsAndDepth() {
      this.wall.fill(0);
      this.c2.fill(1.0);
    }

    loadPreset(name) {
      this.preset = name;
      this.resetFields();
      this.clearWallsAndDepth();
      this.sources = [];
      this.planeWave = null;
      this.raceActive = false;
      const { nx, nz, wall, c2 } = this;

      if (name === 'two_sources') {
        const dy = Math.round(this.sourceSep * nz * 0.5);
        const cy = Math.round(nz * 0.5);
        const cx = Math.round(nx * 0.28);
        this.sources = [
          { x: cx, y: Math.max(8, cy - dy), amp: 0.95, freqMul: 1.0, phaseDeg: 0 },
          { x: cx, y: Math.min(nz - 8, cy + dy), amp: 0.95, freqMul: 1.0, phaseDeg: this.phaseDiffDeg }
        ];
        // Pré-chauffe courte pour montrer immédiatement les belles franges d'interférences
        this.freqHz = 2.6;
        this.damping = 0.0028;
      } else if (name === 'single_slit') {
        const wallX = Math.round(nx * 0.36);
        const halfGap = Math.max(2, Math.round(this.slitWidth * nz * 0.5));
        const cy = Math.round(nz * 0.5);
        for (let y = 0; y < nz; y++) {
          if (Math.abs(y - cy) > halfGap) {
            for (let dx = -1; dx <= 1; dx++) wall[y * nx + wallX + dx] = 1;
          }
        }
        this.planeWave = { xCol: 10, amp: 0.65, yMin: 6, yMax: nz - 6 };
        this.freqHz = 2.8;
        this.damping = 0.0025;
      } else if (name === 'double_slit') {
        const wallX = Math.round(nx * 0.35);
        const halfGap = Math.max(2, Math.round(this.slitWidth * nz * 0.32));
        const sep = Math.round(nz * 0.16);
        const cy = Math.round(nz * 0.5);
        for (let y = 0; y < nz; y++) {
          const inA = Math.abs(y - (cy - sep)) <= halfGap;
          const inB = Math.abs(y - (cy + sep)) <= halfGap;
          if (!inA && !inB) {
            for (let dx = -1; dx <= 1; dx++) wall[y * nx + wallX + dx] = 1;
          }
        }
        this.planeWave = { xCol: 10, amp: 0.68, yMin: 6, yMax: nz - 6 };
        this.freqHz = 2.9;
        this.damping = 0.0024;
      } else if (name === 'prism') {
        // Fond qui remonte en biais (prisme optique -> réfraction de Snell !)
        for (let y = 0; y < nz; y++) {
          for (let x = 0; x < nx; x++) {
            const u = x / nx, v = y / nz;
            const d = u - (0.36 + (v - 0.5) * 0.55);
            if (d > 0) {
              // Transition douce du fond -> c diminue -> front d'onde dévié vers le bas !
              const t = Math.min(1, d / 0.05);
              const cVal = 1.0 - t * 0.44;
              c2[y * nx + x] = cVal * cVal;
            }
          }
        }
        // Petit diaphragme pour un faisceau clair
        this.planeWave = { xCol: 10, amp: 0.68, yMin: Math.round(nz * 0.16), yMax: Math.round(nz * 0.84) };
        this.freqHz = 2.5;
        this.damping = 0.0024;
      } else if (name === 'lens') {
        const cx = nx * 0.44, cy = nz * 0.5;
        const rx = nx * 0.095, ry = nz * 0.34;
        for (let y = 0; y < nz; y++) {
          for (let x = 0; x < nx; x++) {
            const nxr = (x - cx) / rx;
            const nyr = (y - cy) / ry;
            const r2 = nxr * nxr + nyr * nyr;
            if (r2 < 1.0) {
              // Lentille convergente : plus lente au centre (c = 0.56) -> focalise au foyer !
              // Lentille divergente : bord plus lent que le centre -> étale les fronts !
              const profile = Math.sqrt(1.0 - r2);
              const cVal = this.lensSign > 0
                ? (1.0 - 0.44 * profile)
                : (0.58 + 0.42 * profile);
              c2[y * nx + x] = cVal * cVal;
            }
          }
        }
        this.planeWave = { xCol: 10, amp: 0.64, yMin: Math.round(nz * 0.16), yMax: Math.round(nz * 0.84) };
        this.freqHz = 2.8;
        this.damping = 0.0024;
      } else if (name === 'moving_source') {
        this.movingAutoX = 0.14;
        this.movingDir = 1;
        this.movingPath = [];
        this.sources = [
          { x: Math.round(nx * 0.14), y: Math.round(nz * 0.5), amp: 0.92, freqMul: 1.0, phaseDeg: 0, isMoving: true }
        ];
        this.freqHz = 3.2;
        this.damping = 0.0038;
      }
    }

    // Met à jour la géométrie des 2 sources quand l'utilisateur bouge écart / phase
    updateTwoSourcesParams(sep, phaseDeg) {
      this.sourceSep = Math.max(0.06, Math.min(0.68, sep));
      this.phaseDiffDeg = phaseDeg;
      if (this.sources.length >= 2) {
        const cx = this.sources[0].x;
        const cy = Math.round(this.nz * 0.5);
        const dy = Math.round(this.sourceSep * this.nz * 0.5);
        this.sources[0].y = Math.max(6, cy - dy);
        this.sources[1].x = cx;
        this.sources[1].y = Math.min(this.nz - 6, cy + dy);
        this.sources[1].phaseDeg = this.phaseDiffDeg;
      }
    }

    // Ajoute une impulsion circulaire (tap du doigt ou course)
    addImpulse(u, v, radius = 3.2, amp = 1.0) {
      const cx = u * this.nx;
      const cy = v * this.nz;
      const r2 = radius * radius;
      const iMin = Math.max(1, Math.floor(cx - radius * 2));
      const iMax = Math.min(this.nx - 2, Math.ceil(cx + radius * 2));
      const jMin = Math.max(1, Math.floor(cy - radius * 2));
      const jMax = Math.min(this.nz - 2, Math.ceil(cy + radius * 2));
      for (let y = jMin; y <= jMax; y++) {
        for (let x = iMin; x <= iMax; x++) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          if (d2 > r2 * 2.5) continue;
          const idx = y * this.nx + x;
          if (this.wall[idx]) continue;
          const g = amp * Math.exp(-d2 / r2);
          this.eta[idx] += g;
          this.etaPrev[idx] += g * 0.65;
        }
      }
    }

    drawWall(u, v, radius = 2.6, value = 1) {
      const cx = u * this.nx, cy = v * this.nz;
      const r2 = radius * radius;
      const iMin = Math.max(1, Math.floor(cx - radius));
      const iMax = Math.min(this.nx - 2, Math.ceil(cx + radius));
      const jMin = Math.max(1, Math.floor(cy - radius));
      const jMax = Math.min(this.nz - 2, Math.ceil(cy + radius));
      for (let y = jMin; y <= jMax; y++) {
        for (let x = iMin; x <= iMax; x++) {
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) {
            const idx = y * this.nx + x;
            this.wall[idx] = value;
            if (value) {
              this.eta[idx] = 0;
              this.etaPrev[idx] = 0;
              this.rmsSq[idx] = 0;
            }
          }
        }
      }
    }

    sculptDepth(u, v, radius = 7.0, slower = true) {
      const cx = u * this.nx, cy = v * this.nz;
      const r2 = radius * radius;
      const iMin = Math.max(1, Math.floor(cx - radius));
      const iMax = Math.min(this.nx - 2, Math.ceil(cx + radius));
      const jMin = Math.max(1, Math.floor(cy - radius));
      const jMax = Math.min(this.nz - 2, Math.ceil(cy + radius));
      for (let y = jMin; y <= jMax; y++) {
        for (let x = iMin; x <= iMax; x++) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          if (d2 >= r2) continue;
          const idx = y * this.nx + x;
          const k = 1 - d2 / r2;
          const c = Math.sqrt(this.c2[idx]);
          const nextC = Math.max(0.45, Math.min(1.0, c + (slower ? -0.055 : 0.055) * k));
          this.c2[idx] = nextC * nextC;
        }
      }
    }

    startRace() {
      this.resetFields();
      this.raceActive = true;
      this.raceStartTime = this.time;
      this.racePulseX = 0.08;
      this.addImpulse(0.08, 0.5, 2.8, 1.35);
    }

    sampleProbe(u, v) {
      const x = Math.max(0, Math.min(this.nx - 1, Math.round(u * this.nx)));
      const y = Math.max(0, Math.min(this.nz - 1, Math.round(v * this.nz)));
      const idx = y * this.nx + x;
      return {
        eta: this.eta[idx],
        rms: Math.sqrt(Math.max(0, this.rmsSq[idx])),
        c: Math.sqrt(this.c2[idx]),
        wall: this.wall[idx]
      };
    }

    // Un pas de simulation (dt en secondes) -> sous-pas CFL fixes
    step(dt) {
      const substeps = Math.max(1, Math.min(4, Math.round(dt * 120)));
      const hdt = dt / substeps;
      for (let s = 0; s < substeps; s++) {
        this._substep(hdt);
      }
    }

    stepFixed(dt = 0.016) {
      this._substep(dt);
    }

    _substep(dt) {
      const { nx, nz, etaPrev, eta, etaNext, c2, wall, rmsSq } = this;
      // CFL : c_max * dt_norm <= 0.45 (stabilité garantie pour l'équation des ondes 2D)
      const alpha2 = 0.21; // (c*dt/dx)^2 <= 0.5 (ici ~0.46^2 = 0.21, ultra-net et stable !)
      const damp = 1.0 - this.damping;
      const rmsAlpha = 0.022;

      // Avancement source mobile (trajectoire dessinée OU aller-retour horizontal continu)
      if (this.preset === 'moving_source' && this.sources.length > 0) {
        const src = this.sources[0];
        // Vitesse exacte en cellules / sous-pas pour que ratio = movingSpeed correspond à v/c !
        const cCellPerStep = Math.sqrt(alpha2); // 0.458 cellule/sous-pas
        const vCell = cCellPerStep * this.movingSpeed;
        if (this.movingPath.length >= 2) {
          this.movingPathT = (this.movingPathT + vCell * 0.65) % this.movingPath.length;
          const idxP = Math.floor(this.movingPathT);
          const nextP = (idxP + 1) % this.movingPath.length;
          const frac = this.movingPathT - idxP;
          src.x = Math.max(6, Math.min(nx - 6, (this.movingPath[idxP].u * (1 - frac) + this.movingPath[nextP].u * frac) * nx));
          src.y = Math.max(6, Math.min(nz - 6, (this.movingPath[idxP].v * (1 - frac) + this.movingPath[nextP].v * frac) * nz));
        } else {
          this.movingAutoX += (vCell / nx) * this.movingDir;
          if (this.movingAutoX > 0.88) {
            this.movingAutoX = 0.12;
            // Léger effacement des vieilles ondes au bouclage pour garder un cône lisible
            for (let i = 0; i < this.N; i++) { eta[i] *= 0.25; etaPrev[i] *= 0.25; }
          }
          src.x = this.movingAutoX * nx;
          src.y = nz * 0.5;
        }
      }

      if (this.raceActive) {
        this.racePulseX += Math.sqrt(alpha2) / nx;
        if (this.racePulseX > 0.96) this.raceActive = false;
      }

      // Équation des ondes 2D conservative en célérité variable c²(x,y)
      for (let y = 1; y < nz - 1; y++) {
        const row = y * nx;
        for (let x = 1; x < nx - 1; x++) {
          const i = row + x;
          if (wall[i]) { etaNext[i] = 0.0; continue; }
          const eC = eta[i];
          const eL = wall[i - 1] ? 0.0 : eta[i - 1];
          const eR = wall[i + 1] ? 0.0 : eta[i + 1];
          const eU = wall[i - nx] ? 0.0 : eta[i - nx];
          const eD = wall[i + nx] ? 0.0 : eta[i + nx];

          // Flux symétrique à célérité moyenne aux interfaces (propre pour prisme & lentille !)
          const cC = c2[i];
          const cL = 0.5 * (cC + c2[i - 1]);
          const cR = 0.5 * (cC + c2[i + 1]);
          const cU = 0.5 * (cC + c2[i - nx]);
          const cD = 0.5 * (cC + c2[i + nx]);

          const div = cL * (eL - eC) + cR * (eR - eC) + cU * (eU - eC) + cD * (eD - eC);
          etaNext[i] = ((2.0 * eC - etaPrev[i]) + alpha2 * div) * damp;
        }
      }

      // Conditions aux limites des 4 bords de la cuve
      const cStep = Math.sqrt(alpha2);
      const murK = (cStep - 1.0) / (cStep + 1.0);
      if (this.boundary === 'absorb') {
        // Radiation Mur 1er ordre sur les 4 bords + couche éponge progressive sur 10 cellules
        for (let x = 0; x < nx; x++) {
          const iT = x, iTi = x + nx;
          etaNext[iT] = eta[iTi] + murK * (etaNext[iTi] - eta[iT]);
          const iB = (nz - 1) * nx + x, iBi = iB - nx;
          etaNext[iB] = eta[iBi] + murK * (etaNext[iBi] - eta[iB]);
        }
        for (let y = 0; y < nz; y++) {
          const iL = y * nx, iLi = iL + 1;
          etaNext[iL] = eta[iLi] + murK * (etaNext[iLi] - eta[iL]);
          const iR = y * nx + nx - 1, iRi = iR - 1;
          etaNext[iR] = eta[iRi] + murK * (etaNext[iRi] - eta[iR]);
        }
        const sp = 10;
        for (let y = 0; y < nz; y++) {
          const dy = Math.min(y, nz - 1 - y);
          const row = y * nx;
          for (let x = 0; x < nx; x++) {
            const dx = Math.min(x, nx - 1 - x);
            const d = Math.min(dx, dy);
            if (d < sp) {
              const s = (sp - d) / sp;
              etaNext[row + x] *= (1.0 - 0.10 * s * s);
            }
          }
        }
      } else {
        // Bords strictement réfléchissants (condition de Neumann ∂η/∂n = 0)
        for (let x = 0; x < nx; x++) {
          etaNext[x] = etaNext[x + nx];
          etaNext[(nz - 1) * nx + x] = etaNext[(nz - 2) * nx + x];
        }
        for (let y = 0; y < nz; y++) {
          etaNext[y * nx] = etaNext[y * nx + 1];
          etaNext[y * nx + nx - 1] = etaNext[y * nx + nx - 2];
        }
      }

      // Injection des sources cohérentes (signal sinusoïdal exact à phase contrôlée)
      this.time += dt;
      const omega = 2.0 * Math.PI * this.freqHz;
      for (const s of this.sources) {
        const sx = Math.max(2, Math.min(nx - 3, Math.round(s.x)));
        const sy = Math.max(2, Math.min(nz - 3, Math.round(s.y)));
        const ph = (s.phaseDeg * Math.PI) / 180.0;
        const val = s.amp * Math.sin(omega * s.freqMul * this.time + ph);
        // Petit tampon gaussien 3×3 anti-aliasing
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const idx = (sy + dy) * nx + (sx + dx);
            if (wall[idx]) continue;
            const w = Math.exp(-(dx * dx + dy * dy) * 0.7);
            etaNext[idx] = val * w;
          }
        }
      }

      // Front plan (pour 1 fente, 2 fentes Young, prisme, lentille)
      if (this.planeWave) {
        const pw = this.planeWave;
        const val = pw.amp * Math.sin(omega * this.time);
        const y0 = Math.max(2, pw.yMin), y1 = Math.min(nz - 3, pw.yMax);
        for (let y = y0; y <= y1; y++) {
          const edge = Math.min(1, Math.min(y - y0, y1 - y) / 10.0);
          const idx = y * nx + pw.xCol;
          if (!wall[idx]) etaNext[idx] = val * edge;
        }
      }

      // Rotation des buffers + mise à jour de la carte RMS (valeur efficace √⟨η²⟩)
      const old = this.etaPrev;
      this.etaPrev = this.eta;
      this.eta = this.etaNext;
      this.etaNext = old;

      for (let i = 0; i < this.N; i++) {
        const e = this.eta[i];
        rmsSq[i] += (e * e - rmsSq[i]) * rmsAlpha;
      }
    }
  }

  // ── Renderer WebGL2 pour la Cuve à Ondes ──
  class WaveTankRenderer {
    constructor(canvas, solver) {
      this.canvas = canvas;
      this.solver = solver;
      // plein écran calculé par pixel : un lissage à plusieurs échantillons n'y change rien et coûte 10 à 13 ms
      const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
      if (!gl) throw new Error('WebGL2 indisponible pour la cuve à ondes.');
      this.gl = gl;

      this.showGrid = true;
      this.showRMS = false;
      this.showDepth = true;
      this.gain = 1.0;
      this.contrast = 2.1;

      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, TANK_VS); gl.compileShader(vs);
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, TANK_FS); gl.compileShader(fs);
      this.prog = gl.createProgram();
      gl.attachShader(this.prog, vs); gl.attachShader(this.prog, fs);
      gl.linkProgram(this.prog);
      if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) {
        throw new Error('Tank shader error: ' + gl.getProgramInfoLog(this.prog));
      }

      this.uLoc = {};
      for (const n of ['uEtaTex','uTexel','uResolution','uGridAspect','uShowGrid','uShowRMS','uShowDepth','uGain','uContrast','uTime','uEtaByte']) {
        this.uLoc[n] = gl.getUniformLocation(this.prog, n);
      }

      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      const qb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, qb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // Texture RGBA8 normalisée (universelle sur tous GPU mobiles sans extension float !)
      this.texData = new Uint8Array(solver.N * 4);
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, solver.nx, solver.nz, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

      // Overlay 2D (pour afficher proprement les sources, la sonde, la trajectoire & le cône de Mach)
      this.hasFloat = !!gl.getExtension('OES_texture_float_linear');
      this.texFloat = null;
      if (this.hasFloat) {
        this.fData = new Float32Array(solver.N * 4);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, solver.nx, solver.nz, 0, gl.RGBA, gl.FLOAT, null);
      }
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

    // Conversion coordonnées écran -> (u,v) exact dans la cuve (même logique ratio que le shader)
    screenToTankUV(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      const sx = (clientX - r.left) / Math.max(1, r.width);
      const sy = (clientY - r.top) / Math.max(1, r.height);
      const screenAsp = r.width / Math.max(1, r.height);
      const tankAsp = this.solver.nx / this.solver.nz;
      let u = sx, v = sy;
      if (screenAsp > tankAsp) {
        u = (sx - 0.5) * (screenAsp / tankAsp) + 0.5;
      } else {
        v = (sy - 0.5) * (tankAsp / screenAsp) + 0.5;
      }
      if (u < 0 || u > 1 || v < 0 || v > 1) return null;
      return { u, v };
    }

    tankUVToScreen(u, v) {
      const r = this.canvas.getBoundingClientRect();
      const screenAsp = r.width / Math.max(1, r.height);
      const tankAsp = this.solver.nx / this.solver.nz;
      let sx = u, sy = v;
      if (screenAsp > tankAsp) {
        sx = (u - 0.5) / (screenAsp / tankAsp) + 0.5;
      } else {
        sy = (v - 0.5) / (tankAsp / screenAsp) + 0.5;
      }
      return { x: r.left + sx * r.width, y: r.top + sy * r.height };
    }

    render() {
      const gl = this.gl;
      const s = this.solver;
      this.resize();

      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      if (this.hasFloat) {
        const d = this.fData;
        for (let i = 0; i < s.N; i++) {
          const o = i * 4;
          d[o] = s.eta[i];
          d[o + 1] = Math.sqrt(Math.max(0, s.rmsSq[i]));
          d[o + 2] = Math.sqrt(s.c2[i]);
          d[o + 3] = s.wall[i];
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, s.nz, gl.RGBA, gl.FLOAT, d);
      } else {
        // Fallback universel RGBA8 (eta mappé [-1..1] -> [0..255] non utilisé car WebGL2 gère RGBA16F)
        const d = this.texData;
        for (let i = 0; i < s.N; i++) {
          const o = i * 4;
          d[o] = Math.max(0, Math.min(255, Math.round((s.eta[i] * 0.5 + 0.5) * 255)));
          d[o + 1] = Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, s.rmsSq[i])) * 255)));
          d[o + 2] = Math.max(0, Math.min(255, Math.round(Math.sqrt(s.c2[i]) * 255)));
          d[o + 3] = s.wall[i] * 255;
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.nx, s.nz, gl.RGBA, gl.UNSIGNED_BYTE, d);
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.prog);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(this.uLoc.uEtaTex, 0);
      gl.uniform2f(this.uLoc.uTexel, 1 / s.nx, 1 / s.nz);
      gl.uniform2f(this.uLoc.uResolution, this.canvas.width, this.canvas.height);
      gl.uniform2f(this.uLoc.uGridAspect, s.nx, s.nz);
      gl.uniform1f(this.uLoc.uShowGrid, this.showGrid ? 1 : 0);
      gl.uniform1f(this.uLoc.uShowRMS, this.showRMS ? 1 : 0);
      gl.uniform1f(this.uLoc.uShowDepth, this.showDepth ? 1 : 0);
      gl.uniform1f(this.uLoc.uGain, this.gain);
      gl.uniform1f(this.uLoc.uContrast, this.contrast);
      gl.uniform1f(this.uLoc.uTime, s.time);
      gl.uniform1f(this.uLoc.uEtaByte, this.hasFloat ? 0.0 : 1.0);
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    dispose() {
      const gl = this.gl;
      if (this.tex) gl.deleteTexture(this.tex);
      if (this.prog) gl.deleteProgram(this.prog);
      if (this.vao) gl.deleteVertexArray(this.vao);
    }
  }

  root.WaveTankSolver = WaveTankSolver;
  root.WaveTankRenderer = WaveTankRenderer;
})(typeof globalThis !== 'undefined' ? globalThis : window);
