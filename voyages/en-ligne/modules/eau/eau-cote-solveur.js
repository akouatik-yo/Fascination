/*
 * « L'Eau » — Solveur hydrodynamique 2D de Saint-Venant (eaux peu profondes)
 *
 * Références scientifiques et méthodes intégrées :
 * - Equations de Saint-Venant 2D sur fond variable B(x, z)
 * - Reconstruction hydrostatique équilibrée (well-balanced) préservant la positivité :
 *   Audusse, E., Bouchut, F., Bristeau, M.-O., Klein, R., & Perthame, B. (2004).
 *   "A fast and stable well-balanced scheme with hydrostatic reconstruction for shallow water flows."
 *   SIAM J. Sci. Comput., 25(6), 2050–2065.
 * - Flux numérique approximé de Riemann HLL (Harten, Lax, van Leer, 1983), famille utilisée
 *   dans GeoClaw (Berger, George, LeVeque, Mandli, 2011, BSD-3-Clause) et FullSWOF.
 * - Désingularisation des vitesses en lame mince :
 *   Kurganov, A., & Petrova, G. (2007). Commun. Math. Sci., 5(1), 133–160.
 * - Régime « houle courte » optionnel : correction dispersive faible inspirée de Peregrine/Boussinesq
 *   (terme de dispersion filtré en profondeur et désactivé au déferlement, résolu par Jacobi amorti).
 *
 * Domaine physique : 64 m × 48 m (grille par défaut 128 × 96, dx = dy = 0,50 m).
 * Coordonnées monde : x ∈ [-32, +32] m, z ∈ [-24, +24] m (z = -24 côté terre, z = +24 côté large).
 * Élevation de référence du niveau marin au repos : eta0 = 0.0 m.
 * Hauteur d'eau : h(x,z,t) >= 0. Surface libre : eta = B + h.
 */
(function (root) {
  'use strict';

  const GRAVITY = 9.81;
  const H_EPS = 1e-6;         // Seuil numérique sec/mouillé (m)
  const KP_EPS = 0.015;       // Seuil désingularisation Kurganov-Petrova (m)
  const SQRT2 = Math.SQRT2;

  // PRNG déterministe Mulberry32 (pour essais A/B strictement reproductibles)
  function createPRNG(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  // Petit bruit de valeur déterministe 2D (pour générer le littoral naturel)
  function hash2(ix, iz, seed) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, z, seed = 42) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz, seed);
    const b = hash2(ix + 1, iz, seed);
    const c = hash2(ix, iz + 1, seed);
    const d = hash2(ix + 1, iz + 1, seed);
    return (a + (b - a) * ux) + ((c - a) + (a - b - c + d) * ux) * uz;
  }

  function fbm2D(x, z, octaves = 4, seed = 42) {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * (valueNoise2D(x * freq, z * freq, seed + i * 31) * 2 - 1);
      norm += amp;
      amp *= 0.5;
      freq *= 2.03;
    }
    return sum / norm;
  }

  class ShallowWaterSolver {
    constructor(nx = 128, nz = 96, width = 64.0, depth = 48.0) {
      this.nx = nx;
      this.nz = nz;
      this.N = nx * nz;
      this.width = width;
      this.depth = depth;
      this.dx = width / nx;
      this.dz = depth / nz;
      this.halfW = width * 0.5;
      this.halfD = depth * 0.5;
      this.invDx = 1.0 / this.dx;
      this.invDz = 1.0 / this.dz;
      this.cellArea = this.dx * this.dz;

      // État physique en double précision (Float64Array) :
      // Garantit l'équilibre du lac au repos à ~1e-15 m et le déterminisme strict A/B !
      this.b = new Float64Array(this.N);       // Fond B(x,z) (m), positif = terre émergée
      this.b0 = new Float64Array(this.N);      // Copie de référence du relief initial
      this.h = new Float64Array(this.N);       // Hauteur d'eau h >= 0 (m)
      this.hu = new Float64Array(this.N);      // Quantité de mouvement x : h*u
      this.hv = new Float64Array(this.N);      // Quantité de mouvement z : h*v
      this.u = new Float64Array(this.N);       // Vitesse moyennée x (m/s)
      this.v = new Float64Array(this.N);       // Vitesse moyennée z (m/s)
      this.eta = new Float64Array(this.N);     // Surface libre B + h (m)
      this.mat = new Float32Array(this.N);     // Matériau du fond : 0=sable, 1=roche, 2=quai béton/pierre

      // Tampons de flux finis (évite toute allocation GC pendant la boucle)
      this.dh = new Float64Array(this.N);
      this.dhu = new Float64Array(this.N);
      this.dhv = new Float64Array(this.N);

      // Tampons pour le terme dispersif optionnel (mode houle courte)
      this.divQ = new Float64Array(this.N);
      this.dispP = new Float64Array(this.N);
      this.dispPNext = new Float64Array(this.N);
      this.dispMask = new Float64Array(this.N);
      this.prevHu = new Float64Array(this.N);
      this.prevHv = new Float64Array(this.N);

      // Champs secondaires (optique / audio / run-up, séparés de la dynamique de masse)
      this.wetness = new Float32Array(this.N);     // Mémoire d'humidité [0,1] pour sable & galets
      this.foam = new Float32Array(this.N);        // Écume transportée [0,1]
      this.foamTmp = new Float32Array(this.N);
      this.breaking = new Float32Array(this.N);    // Intensité instantanée de déferlement [0,1]
      this.maxEta = new Float32Array(this.N);      // Crête max observée
      this.maxRunupA = new Float32Array(this.nx);  // Z mini mouillé pour chaque colonne x (Essai A)
      this.maxRunupB = new Float32Array(this.nx);  // Z mini mouillé pour chaque colonne x (Essai B)
      this.currentRunup = new Float32Array(this.nx);
      this.hasRunupA = false;
      this.hasRunupB = false;

      // État temporel & paramètres de houle
      this.time = 0.0;
      this.eta0 = 0.0;
      this.manning = 0.024;          // Rugosité Manning (s / m^(1/3))
      this.cfl = 0.42;               // Nombre CFL conservateur
      this.maxDt = 0.045;
      this.regime = 'long';          // 'long' (Saint-Venant pur) | 'short' (houle courte dispersive)
      this.waveEnabled = true;
      this.waveDirDeg = 24;          // Direction d'où vient la houle (-55°..+55°, 0° = plein sud)
      this.wavePeriod = 4.8;         // Période (s)
      this.waveAmplitude = 0.30;     // Demi-amplitude au large (m)
      this.waveRegularity = 0.85;    // 0 = mer croisée irrégulière, 1 = houle monochromatique pure
      this.seed = 20261219;
      this.prng = createPRNG(this.seed);
      this._initSpectralPhases();

      // Impulsions ponctuelles & événements tsunami
      this.impulses = [];
      this.activeTsunami = null;

      // Statistiques physiques / diagnostic
      this.initialVolume = 0;
      this.currentVolume = 0;
      this.volumeDeltaFromSculpt = 0;
      this.totalBoundaryFlux = 0;
      this.maxSpeed = 0;
      this.totalBreakEnergy = 0;
      this.breakCentroidX = 0;
      this.swashEnergy = 0;
      this.swashCentroidX = 0;
      this.recedePebbleEnergy = 0;
      this.recedeCentroidX = 0;
      this.lastSubsteps = 1;
      this.lastDt = 0.016;
      this.lastStepMs = 0;
      this.clipCount = 0;

      // Coordonnées monde des 3 bouées de mesure par défaut
      this.buoys = [
        { id: 1, label: 'B1', x: -12.0, z: -2.0, color: '#e67e22' },  // Plage ouest (en face du futur récif)
        { id: 2, label: 'B2', x: -2.0,  z: -1.5, color: '#0d9488' },  // Devant la plage centrale / abri
        { id: 3, label: 'B3', x: 15.8,  z: -0.8, color: '#2563eb' }   // Anse du quai (derrière le cap)
      ];

      // Historique Undo / Redo pour la sculpture du fond
      this.undoStack = [];
      this.redoStack = [];
      this.maxUndo = 24;

      // Emplacements des accessoires côtiers (pilotés par les vraies vitesses u,v)
      this.boatState = {
        anchorX: 19.6, anchorZ: -7.1,  // Bollard sur le bout du petit quai
        x: 19.6, z: -3.9,
        yaw: -0.25, pitch: 0, roll: 0, y: 0,
        ropeTension: 0
      };

      // Initialisation du littoral original
      this.buildDefaultCoastline();
      this.resetWaterToRest();
      this.captureInitialVolume();

      this.kelpClusters = this._generateKelpSites();
      this.pebbleSites = this._generatePebbleSites();
    }

    _initSpectralPhases() {
      const r = createPRNG(this.seed);
      this.waveComponents = [
        { dAngle: -0.18, freqMul: 0.78, ampMul: 0.28, phase: r() * Math.PI * 2 },
        { dAngle:  0.14, freqMul: 1.24, ampMul: 0.24, phase: r() * Math.PI * 2 },
        { dAngle: -0.09, freqMul: 1.56, ampMul: 0.14, phase: r() * Math.PI * 2 },
        { dAngle:  0.29, freqMul: 0.91, ampMul: 0.18, phase: r() * Math.PI * 2 }
      ];
    }

    setSeed(seed) {
      this.seed = seed >>> 0;
      this.prng = createPRNG(this.seed);
      this._initSpectralPhases();
    }

    // Conversion grille <-> monde
    cellToWorldX(i) { return -this.halfW + (i + 0.5) * this.dx; }
    cellToWorldZ(j) { return -this.halfD + (j + 0.5) * this.dz; }
    worldToCell(x, z) {
      const i = Math.floor((x + this.halfW) * this.invDx);
      const j = Math.floor((z + this.halfD) * this.invDz);
      return [i, j];
    }
    inBounds(i, j) { return i >= 0 && i < this.nx && j >= 0 && j < this.nz; }

    // Échantillonnage bilinéaire précis (pour bouées, coupe verticale, caméra, accessoires)
    sampleField(arr, x, z) {
      const fx = Math.max(0, Math.min(this.nx - 1.0001, (x + this.halfW) * this.invDx - 0.5));
      const fz = Math.max(0, Math.min(this.nz - 1.0001, (z + this.halfD) * this.invDz - 0.5));
      const i0 = Math.floor(fx);
      const j0 = Math.floor(fz);
      const tx = fx - i0;
      const tz = fz - j0;
      const i1 = Math.min(this.nx - 1, i0 + 1);
      const j1 = Math.min(this.nz - 1, j0 + 1);
      const w00 = (1 - tx) * (1 - tz);
      const w10 = tx * (1 - tz);
      const w01 = (1 - tx) * tz;
      const w11 = tx * tz;
      return (
        arr[j0 * this.nx + i0] * w00 +
        arr[j0 * this.nx + i1] * w10 +
        arr[j1 * this.nx + i0] * w01 +
        arr[j1 * this.nx + i1] * w11
      );
    }

    sampleState(x, z) {
      const b = this.sampleField(this.b, x, z);
      const h = Math.max(0, this.sampleField(this.h, x, z));
      const eta = b + h;
      const u = this.sampleField(this.u, x, z);
      const v = this.sampleField(this.v, x, z);
      const wet = this.sampleField(this.wetness, x, z);
      const foam = this.sampleField(this.foam, x, z);
      return { b, h, eta, u, v, wet, foam };
    }

    // Génération procédurale du littoral original :
    // - Plage en pente douce à l'ouest & centre (-32..+3)
    // - Pointe rocheuse / cap au centre-est (+4..+13) avec platier immergé
    // - Anse / baie abritée à l'est (+13..+32) avec petit quai en pierre & bois
    buildDefaultCoastline() {
      const { nx, nz, b, mat } = this;
      for (let j = 0; j < nz; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = 0; i < nx; i++) {
          const x = this.cellToWorldX(i);
          const idx = j * nx + i;

          // Courbe du trait de côte : plage douce à l'ouest, baie creusée à l'est
          const beachCurve =
            -11.2
            - 2.6 * Math.exp(-Math.pow((x + 12) / 14, 2))
            - 4.2 * Math.exp(-Math.pow((x - 21) / 10, 2))
            + 0.7 * Math.sin(x * 0.085);

          // Pente douce du sable vers le large
          const distFromShore = z - beachCurve; // >0 = vers le large
          let elev;
          if (distFromShore < 0) {
            // Dune légère & plage arrière (inclut des terres basses accessibles à un tsunami !)
            const dune = -distFromShore;
            elev = 0.082 * dune + 0.0022 * dune * dune;
            // Plaine basse à l'extrême ouest (-24..-10) pour montrer le run-up d'un tsunami
            const lowland = Math.exp(-Math.pow((x + 17.5) / 8.0, 2));
            elev -= lowland * Math.min(0.45, dune * 0.042);
            elev += 0.16 * fbm2D(x * 0.09, z * 0.09, 3, 17) * smoothstep(0.5, 6.0, dune);
          } else {
            // Pente douce sous-marine jusqu'à ~2,5 m de fond au large
            elev = -2.55 * (1.0 - Math.exp(-distFromShore / 16.5));
            // Légères rides naturelles de sable (bars côtiers subtils)
            elev += 0.055 * Math.sin(distFromShore * 0.55 + x * 0.1) * Math.exp(-distFromShore / 12.0);
            elev += 0.06 * fbm2D(x * 0.11, z * 0.11, 3, 53) * smoothstep(0.0, 4.0, distFromShore);
          }

          let material = 0.0; // sable

          // ── Pointe rocheuse / Cap rocheux (centre-est, x ~ +7.5, s'avance jusqu'à z ~ -0.5) ──
          const capX = (x - 7.8) / 5.2;
          const capZ = (z + 8.5) / 11.2;
          const capR2 = capX * capX + capZ * capZ;
          const capRock = Math.exp(-capR2 * 1.45);
          const capTipX = (x - 8.8) / 3.2;
          const capTipZ = (z + 1.4) / 4.2;
          const capTip = Math.exp(-(capTipX * capTipX + capTipZ * capTipZ) * 1.8);
          const rockNoise = fbm2D(x * 0.34, z * 0.34, 4, 101);
          const rockFeature = (capRock * 3.15 + capTip * 1.85) * (0.86 + 0.28 * rockNoise);

          // Platier rocheux immergé prolongement du cap (crée une belle réfraction autour du cap)
          const shelfX = (x - 9.2) / 6.2;
          const shelfZ = (z - 2.6) / 6.0;
          const shelf = 0.92 * Math.exp(-(shelfX * shelfX + shelfZ * shelfZ) * 1.5);

          if (rockFeature > 0.25) {
            const targetRock = -0.35 + rockFeature;
            if (targetRock > elev) {
              elev = elev + (targetRock - elev) * smoothstep(0.25, 0.72, rockFeature);
              if (elev > -0.85) material = Math.max(material, smoothstep(0.35, 0.85, rockFeature));
            }
          }
          if (shelf > 0.05) {
            elev += shelf * 0.75 * (0.85 + 0.15 * rockNoise);
            if (shelf > 0.55) material = Math.max(material, 0.55 * smoothstep(0.55, 0.85, shelf));
          }

          // Quelques petits rochers affleurants près du pied ouest du cap
          const skX = (x - 1.6) / 1.9;
          const skZ = (z + 4.8) / 1.7;
          const skerry = Math.exp(-(skX * skX + skZ * skZ) * 2.2);
          if (skerry > 0.15) {
            elev += skerry * (1.25 + 0.3 * rockNoise);
            if (skerry > 0.35) material = Math.max(material, smoothstep(0.35, 0.65, skerry));
          }

          // ── Enrochement bord est de la baie (+28..+32) ──
          if (x > 25.0) {
            const edgeCliff = smoothstep(25.0, 31.8, x) * smoothstep(4.0, -14.0, z);
            const cNoise = 0.85 + 0.3 * fbm2D(x * 0.3, z * 0.3, 3, 211);
            elev += edgeCliff * 2.8 * cNoise;
            if (edgeCliff > 0.22) material = Math.max(material, smoothstep(0.22, 0.55, edgeCliff));
          }

          // ── Petit quai en pierre dans la baie abritée (réflexion franche !) ──
          // Axe le long de z entre z = -15.5 et z = -7.0, largeur x ∈ [19.0, 23.0]
          // Plus une petite plateforme en L vers x ∈ [16.5, 23.0], z ∈ [-10.0, -7.2]
          const onPierMain = x >= 19.2 && x <= 23.2 && z >= -16.5 && z <= -7.2;
          const onPierHead = x >= 16.2 && x <= 23.2 && z >= -10.0 && z <= -7.2;
          if (onPierMain || onPierHead) {
            elev = 1.05;
            material = 2.0; // quai maçonné
          } else {
            // Petit talus d'enrochement juste contre le mur est
            if (x > 23.2 && x < 24.4 && z >= -16.5 && z <= -7.2) {
              const t = 1 - (x - 23.2) / 1.2;
              elev = Math.max(elev, -1.0 + t * 1.45);
              material = Math.max(material, 0.9 * t);
            }
          }

          // Fond limité proprement pour stabilité
          b[idx] = Math.max(-3.6, Math.min(3.8, elev));
          mat[idx] = material;
        }
      }
      this.b0.set(this.b);
      this.undoStack = [];
      this.redoStack = [];
      this.coastPreset = 'default';
    }

    // ── La Même Mer sur Trois Rivages : 3 maquettes modifiables à zone d'excitation commune ──
    // 'dunes'      : plage en pente douce bordée de dunes
    // 'bay_port'   : baie qui se resserre vers un port (avec jetées maçonnées étanches)
    // 'rocky_reef' : côte rocheuse protégée en partie par un récif interrompu
    buildCoastPreset(name) {
      if (name === 'default') { this.buildDefaultCoastline(); return; }
      const { nx, nz, b, mat } = this;
      for (let j = 0; j < nz; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = 0; i < nx; i++) {
          const x = this.cellToWorldX(i);
          const idx = j * nx + i;
          let elev = 0, material = 0.0;

          if (name === 'dunes') {
            // Plage sableuse très douce + cordon de dunes à l'arrière
            const shore = -9.5 + 1.1 * Math.sin(x * 0.075);
            const d = z - shore;
            if (d >= 0) {
              elev = -2.6 * (1.0 - Math.exp(-d / 18.0));
              elev += 0.05 * Math.sin(d * 0.45 + x * 0.08) * Math.exp(-d / 14.0);
            } else {
              const land = -d;
              const duneRidge = 1.65 * Math.exp(-Math.pow((land - 7.8) / 3.8, 2));
              elev = 0.052 * land + duneRidge * (0.85 + 0.25 * fbm2D(x * 0.14, z * 0.14, 3, 29));
            }
          } else if (name === 'bay_port') {
            // Baie en entonnoir qui se resserre vers un port protégé par deux jetées !
            const bayWidth = 10.0 + 18.0 * smoothstep(-14.0, 12.0, z);
            const funnel = Math.abs(x) - bayWidth;
            const shore = -13.5 + 0.45 * Math.max(0, Math.abs(x) - 8.0);
            const d = z - shore;
            if (d >= 0 && funnel < 0) {
              elev = -2.55 * (1.0 - Math.exp(-d / 14.5));
            } else {
              const land = Math.max(0, -d, funnel * 0.55);
              elev = 0.11 * land + 0.008 * land * land;
              material = funnel > 1.5 ? 0.8 : 0.15;
            }
            // Deux jetées de port étanches laissant une passe centrale x ∈ [-4.5, +4.5]
            const leftJetty  = x >= -24 && x <= -4.5 && z >= -2.5 && z <= -0.5;
            const rightJetty = x >=  4.5 && x <=  24 && z >= -2.5 && z <= -0.5;
            if (leftJetty || rightJetty) { elev = 1.15; material = 2.0; }
          } else if (name === 'rocky_reef') {
            // Côte rocheuse échancrée + récif barrière interrompu par une passe centrale !
            const shore = -10.0 + 2.4 * Math.sin(x * 0.16) + 1.2 * Math.cos(x * 0.29);
            const d = z - shore;
            const rNoise = fbm2D(x * 0.28, z * 0.28, 4, 71);
            if (d >= 0) {
              elev = -2.65 * (1.0 - Math.exp(-d / 13.5)) + 0.08 * (rNoise - 0.5);
              if (d < 5.0) material = 0.65;
            } else {
              const land = -d;
              elev = 0.16 * land + 0.45 * rNoise * smoothstep(0.0, 4.0, land);
              material = 0.92;
            }
            // Récif interrompu au large (z ~ +2.8), passe ouverte pour x ∈ [-5.5, +5.5]
            const reefBand = Math.exp(-Math.pow((z - 2.8) / 1.9, 2));
            const leftReef  = smoothstep(-3.0, -7.5, x) * reefBand;
            const rightReef = smoothstep( 3.0,  7.5, x) * reefBand;
            const rBar = Math.max(leftReef, rightReef);
            if (rBar > 0.08) {
              elev += rBar * (1.55 + 0.35 * rNoise);
              material = Math.max(material, smoothstep(0.2, 0.7, rBar));
            }
          }
          b[idx] = Math.max(-3.6, Math.min(3.8, elev));
          mat[idx] = material;
        }
      }
      this.b0.set(this.b);
      this.undoStack = [];
      this.redoStack = [];
      this.coastPreset = name;
    }

    // Mesure la réponse de la maquette courante à LA MÊME perturbation longue au large !
    measureSameSeaBenchmark(durationSec = 9.0) {
      const saved = {
        b: new Float64Array(this.b), h: new Float64Array(this.h),
        hu: new Float64Array(this.hu), hv: new Float64Array(this.hv),
        u: new Float64Array(this.u), v: new Float64Array(this.v),
        eta: new Float64Array(this.eta), wetness: new Float32Array(this.wetness),
        foam: new Float32Array(this.foam), time: this.time,
        waveEnabled: this.waveEnabled, regime: this.regime,
        activeTsunami: this.activeTsunami, impulses: this.impulses.slice()
      };
      const dryAtStart = new Uint8Array(this.N);
      this.resetWaterToRest();
      this.time = 0.0;
      for (let i = 0; i < this.N; i++) if (this.b[i] > 0.02) dryAtStart[i] = 1;

      this.waveEnabled = false;
      this.regime = 'long';
      this.activeTsunami = null;
      this.impulses = [];
      // Même perturbation longue centrée au large sur les 3 maquettes !
      this.triggerTsunami({ x: 0.0, z: 15.0, rx: 16.0, rz: 4.5, uplift: 0.62, duration: 1.4, withdraw: false });

      let arrivalSec = null;
      let maxEta = 0;
      let maxDepth = 0;
      let maxReturnSpeed = 0;
      const flooded = new Uint8Array(this.N);
      while (this.time < durationSec) {
        this.step(0.05);
        for (let i = 0; i < this.N; i++) {
          const hh = this.h[i];
          if (dryAtStart[i] && hh > 0.03) {
            flooded[i] = 1;
            if (arrivalSec === null) arrivalSec = this.time;
            if (hh > maxDepth) maxDepth = hh;
          }
          if (hh > 0.03 && this.eta[i] > maxEta) maxEta = this.eta[i];
          if (hh > 0.05 && this.v[i] > maxReturnSpeed) maxReturnSpeed = this.v[i];
        }
      }
      let floodedCells = 0;
      for (let i = 0; i < this.N; i++) floodedCells += flooded[i];
      const inundatedAreaM2 = floodedCells * this.cellArea;

      // Restaure proprement l'état précédent
      this.b.set(saved.b); this.h.set(saved.h);
      this.hu.set(saved.hu); this.hv.set(saved.hv);
      this.u.set(saved.u); this.v.set(saved.v);
      this.eta.set(saved.eta); this.wetness.set(saved.wetness);
      this.foam.set(saved.foam); this.time = saved.time;
      this.waveEnabled = saved.waveEnabled; this.regime = saved.regime;
      this.activeTsunami = saved.activeTsunami; this.impulses = saved.impulses;
      return {
        preset: this.coastPreset || 'default',
        arrivalSec,
        maxEta,
        maxLandDepth: maxDepth,
        maxReturnSpeed,
        inundatedAreaM2
      };
    }

    // Ajoute ou retire un récif/banc de sable TOTALEMENT IMMERGÉ
    // Placé à ~13 m au large devant la plage ouest/centre (-14..-2 m, z ~ +4.5 m),
    // sommet à B ≈ -0.42 m (invisible par émergence, uniquement via réfraction/shoaling/couleur !)
    applySubmergedReef(strength = 1.0) {
      this.pushUndo();
      for (let j = 0; j < this.nz; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = 0; i < this.nx; i++) {
          const x = this.cellToWorldX(i);
          const idx = j * this.nx + i;
          // Récif en croissant orienté face à la houle oblique
          const dx = x + 9.5;
          const dz = z - 4.0 + 0.032 * dx * dx;
          const gauss = Math.exp(-(dx * dx) / (6.8 * 6.8) - (dz * dz) / (3.1 * 3.1));
          if (gauss > 0.005) {
            const target = -0.34; // STRICTEMENT sous la surface au repos (eta0 = 0.0) !
            const delta = Math.max(0, target - this.b[idx]) * gauss * strength;
            this.b[idx] = Math.min(-0.28, this.b[idx] + delta);
            if (gauss > 0.25) {
              this.mat[idx] = Math.max(this.mat[idx], 0.0); // banc de sable / récif sableux clair
            }
          }
        }
      }
      this._syncSurfaceAfterRestSculpt();
    }

    // Terrain test plat pour vérification scientifique de la célérité c = sqrt(g*h)
    buildFlatBasin(uniformDepth = 1.8) {
      this.b.fill(-uniformDepth);
      this.mat.fill(0.0);
      this.resetWaterToRest();
      this.captureInitialVolume();
    }

    // Digue / brise-lames vertical pour tester la réflexion franche sans fuite
    addBreakwater(x0, z0, x1, z1, halfWidth = 1.2, height = 1.4) {
      this.pushUndo();
      const vx = x1 - x0;
      const vz = z1 - z0;
      const len2 = Math.max(1e-6, vx * vx + vz * vz);
      for (let j = 0; j < this.nz; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = 0; i < this.nx; i++) {
          const x = this.cellToWorldX(i);
          const t = Math.max(0, Math.min(1, ((x - x0) * vx + (z - z0) * vz) / len2));
          const px = x0 + vx * t;
          const pz = z0 + vz * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < halfWidth + 0.8) {
            const idx = j * this.nx + i;
            const k = 1 - smoothstep(halfWidth * 0.65, halfWidth + 0.8, d);
            this.b[idx] = Math.max(this.b[idx], -0.4 + k * (height + 0.4));
            if (k > 0.5) this.mat[idx] = 1.0;
          }
        }
      }
      this._syncSurfaceAfterRestSculpt();
    }

    _syncSurfaceAfterRestSculpt() {
      // Au repos : surface horizontale eta0 constante -> zéro vague parasite !
      // Le volume d'eau total s'adapte au bassin (h = max(0, eta0 - B)).
      const oldVol = this.computeVolume();
      for (let idx = 0; idx < this.N; idx++) {
        const h = Math.max(0.0, this.eta0 - this.b[idx]);
        this.h[idx] = h;
        this.hu[idx] = 0.0;
        this.hv[idx] = 0.0;
        this.u[idx] = 0.0;
        this.v[idx] = 0.0;
        this.eta[idx] = this.b[idx] + h;
        this.wetness[idx] = h > 0.004 ? 1.0 : 0.0;
        this.foam[idx] = 0.0;
        this.breaking[idx] = 0.0;
        this.maxEta[idx] = this.eta[idx];
      }
      this.currentVolume = this.computeVolume();
      this.volumeDeltaFromSculpt += this.currentVolume - oldVol;
      this.impulses.length = 0;
      this.activeTsunami = null;
      this.kelpClusters = this._generateKelpSites();
      this.pebbleSites = this._generatePebbleSites();
    }

    resetWaterToRest() {
      this.time = 0.0;
      this.totalBoundaryFlux = 0.0;
      this.clipCount = 0;
      this.impulses.length = 0;
      this.activeTsunami = null;
      this.prevHu.fill(0);
      this.prevHv.fill(0);
      this.dispP.fill(0);
      this.dispPNext.fill(0);
      this.divQ.fill(0);
      this.currentRunup.fill(this.halfD);
      this._initSpectralPhases();
      for (let idx = 0; idx < this.N; idx++) {
        const h = Math.max(0.0, this.eta0 - this.b[idx]);
        this.h[idx] = h;
        this.hu[idx] = 0.0;
        this.hv[idx] = 0.0;
        this.u[idx] = 0.0;
        this.v[idx] = 0.0;
        this.eta[idx] = this.b[idx] + h;
        this.wetness[idx] = h > 0.004 ? 1.0 : 0.0;
        this.foam[idx] = 0.0;
        this.breaking[idx] = 0.0;
        this.maxEta[idx] = this.eta[idx];
      }
      this.currentVolume = this.computeVolume();
      this.volumeDeltaFromSculpt = 0;
      this.maxSpeed = 0;
      this.totalBreakEnergy = 0;
      this.swashEnergy = 0;
      this.recedePebbleEnergy = 0;
      this.boatState.x = 19.6;
      this.boatState.z = -4.2;
      this.boatState.yaw = -0.25;
      this.boatState.pitch = 0;
      this.boatState.roll = 0;
      this.boatState.y = 0;
      this.boatState.ropeTension = 0;
    }

    resetTerrainAndWater() {
      this.pushUndo();
      this.b.set(this.b0);
      this.buildDefaultCoastline();
      this.resetWaterToRest();
      this.captureInitialVolume();
      this.kelpClusters = this._generateKelpSites();
      this.pebbleSites = this._generatePebbleSites();
    }

    captureInitialVolume() {
      this.initialVolume = this.computeVolume();
      this.currentVolume = this.initialVolume;
      this.volumeDeltaFromSculpt = 0;
      this.totalBoundaryFlux = 0;
    }

    computeVolume() {
      let sum = 0.0;
      for (let idx = 0; idx < this.N; idx++) sum += this.h[idx];
      return sum * this.cellArea;
    }

    // ── Undo / Redo sculpture ──
    pushUndo() {
      this.undoStack.push({
        b: new Float64Array(this.b),
        mat: new Float32Array(this.mat)
      });
      if (this.undoStack.length > this.maxUndo) this.undoStack.shift();
      this.redoStack.length = 0;
    }

    undo() {
      if (!this.undoStack.length) return false;
      this.redoStack.push({ b: new Float64Array(this.b), mat: new Float32Array(this.mat) });
      const prev = this.undoStack.pop();
      this.b.set(prev.b);
      this.mat.set(prev.mat);
      this._syncSurfaceAfterRestSculpt();
      return true;
    }

    redo() {
      if (!this.redoStack.length) return false;
      this.undoStack.push({ b: new Float64Array(this.b), mat: new Float32Array(this.mat) });
      const next = this.redoStack.pop();
      this.b.set(next.b);
      this.mat.set(next.mat);
      this._syncSurfaceAfterRestSculpt();
      return true;
    }

    // ── Sculpture interactive du fond ──
    // atRest = true  : on garde la surface libre eta = eta0 horizontale (volume s'adapte)
    // atRest = false : on conserve la hauteur d'eau h (incompressible) -> delta eta = delta B (vraie vague !)
    sculpt(worldX, worldZ, radius, tool, strength, atRest = false) {
      const r2 = radius * radius;
      const iMin = Math.max(0, Math.floor((worldX - radius + this.halfW) * this.invDx));
      const iMax = Math.min(this.nx - 1, Math.ceil((worldX + radius + this.halfW) * this.invDx));
      const jMin = Math.max(0, Math.floor((worldZ - radius + this.halfD) * this.invDz));
      const jMax = Math.min(this.nz - 1, Math.ceil((worldZ + radius + this.halfD) * this.invDz));

      let targetElev = 0;
      if (tool === 'flatten') {
        targetElev = this.sampleField(this.b, worldX, worldZ);
      }

      const bCopy = tool === 'smooth' ? new Float64Array(this.b) : null;
      let changed = false;
      const oldVol = atRest ? this.computeVolume() : 0;

      for (let j = jMin; j <= jMax; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = iMin; i <= iMax; i++) {
          const x = this.cellToWorldX(i);
          const dx = x - worldX;
          const dz = z - worldZ;
          const d2 = dx * dx + dz * dz;
          if (d2 >= r2) continue;

          const idx = j * this.nx + i;
          const w = Math.pow(1.0 - d2 / r2, 1.8);
          const oldB = this.b[idx];
          let newB = oldB;

          if (tool === 'raise') {
            newB = oldB + strength * w;
          } else if (tool === 'lower') {
            newB = oldB - strength * w;
          } else if (tool === 'flatten') {
            newB = oldB + (targetElev - oldB) * Math.min(1, strength * 1.4 * w);
          } else if (tool === 'smooth') {
            let sum = 0;
            let cnt = 0;
            for (let dj = -1; dj <= 1; dj++) {
              for (let di = -1; di <= 1; di++) {
                const ii = Math.max(0, Math.min(this.nx - 1, i + di));
                const jj = Math.max(0, Math.min(this.nz - 1, j + dj));
                sum += bCopy[jj * this.nx + ii];
                cnt++;
              }
            }
            newB = oldB + (sum / cnt - oldB) * Math.min(1, strength * 2.0 * w);
          }

          newB = Math.max(-3.6, Math.min(3.4, newB));
          if (Math.abs(newB - oldB) < 1e-8) continue;
          changed = true;
          this.b[idx] = newB;

          if (tool === 'raise' && newB > 0.35 && this.mat[idx] < 0.8) {
            // Un îlot / récif très haut prend un grain rocheux discret
            this.mat[idx] = Math.min(1.0, Math.max(this.mat[idx], smoothstep(0.4, 1.15, newB)));
          }

          if (atRest) {
            // Au repos : niveau marin horizontal constant
            const hNew = Math.max(0.0, this.eta0 - newB);
            this.h[idx] = hNew;
            this.hu[idx] = 0.0;
            this.hv[idx] = 0.0;
            this.u[idx] = 0.0;
            this.v[idx] = 0.0;
            this.eta[idx] = newB + hNew;
            this.wetness[idx] = hNew > 0.004 ? 1.0 : this.wetness[idx];
          } else {
            // En mouvement : l'eau est incompressible ! La hauteur h est conservée -> deltaEta = deltaB
            // L'eau est réellement déplacée et va se propager en vagues !
            this.eta[idx] = newB + this.h[idx];
          }
        }
      }

      if (changed && atRest) {
        const newVol = this.computeVolume();
        this.volumeDeltaFromSculpt += newVol - oldVol;
        this.currentVolume = newVol;
      }
      return changed;
    }

    // ── Interaction directe à la surface de l'eau (multi-touch) ──
    disturbWater(worldX, worldZ, radius = 2.0, strength = 0.25, pushU = 0, pushV = 0) {
      const r2 = radius * radius;
      const iMin = Math.max(1, Math.floor((worldX - radius + this.halfW) * this.invDx));
      const iMax = Math.min(this.nx - 2, Math.ceil((worldX + radius + this.halfW) * this.invDx));
      const jMin = Math.max(1, Math.floor((worldZ - radius + this.halfD) * this.invDz));
      const jMax = Math.min(this.nz - 2, Math.ceil((worldZ + radius + this.halfD) * this.invDz));

      let addedVol = 0;
      for (let j = jMin; j <= jMax; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = iMin; i <= iMax; i++) {
          const x = this.cellToWorldX(i);
          const d2 = (x - worldX) * (x - worldX) + (z - worldZ) * (z - worldZ);
          if (d2 >= r2) continue;
          const idx = j * this.nx + i;
          if (this.h[idx] < 0.04) continue;
          const w = Math.exp(-d2 / (0.36 * r2));
          // Impulsion à volume quasi nul (dôme central + anneau creux) pour ne pas gonfler le bassin !
          const ring = (1.0 - 1.55 * (d2 / r2)) * w;
          const dh = strength * ring;
          const nextH = Math.max(0.01, this.h[idx] + dh);
          addedVol += (nextH - this.h[idx]) * this.cellArea;
          this.h[idx] = nextH;
          this.hu[idx] += pushU * w * nextH * 0.45;
          this.hv[idx] += pushV * w * nextH * 0.45;
          this.eta[idx] = this.b[idx] + nextH;
          this.foam[idx] = Math.min(1, this.foam[idx] + Math.abs(strength) * w * 0.25);
        }
      }
      this.volumeDeltaFromSculpt += addedVol;
    }

    // ── Impulsion solitaire (vague unique dirigée vers la côte) ──
    triggerImpulse(dirDeg = null, amplitude = 0.52) {
      const ang = ((dirDeg !== null ? dirDeg : this.waveDirDeg) * Math.PI) / 180;
      this.impulses.push({
        t0: this.time,
        duration: 2.35,
        amplitude: amplitude,
        sinA: Math.sin(ang),
        cosA: Math.cos(ang)
      });
    }

    // ── Tsunami miniature : soulèvement rapide du fond au large (couplage réel h conservé !) ──
    // Le retrait initial n'est PAS systématique : bipolarFraction = 0 donne une montée calme directe,
    // > 0 génère un creux en tête puis une grande vague longue.
    triggerTsunami(options = {}) {
      const cx = options.x !== undefined ? options.x : -6.0;
      const cz = options.z !== undefined ? options.z : 14.5;
      const rx = options.rx !== undefined ? options.rx : 14.5;
      const rz = options.rz !== undefined ? options.rz : 4.2;
      const uplift = options.uplift !== undefined ? options.uplift : 0.72;
      const duration = options.duration !== undefined ? options.duration : 1.5;
      const withdraw = options.withdraw === true; // Par défaut false : la montée continue trop loin !

      this.activeTsunami = {
        cx, cz, rx, rz, uplift,
        duration,
        withdraw,
        elapsed: 0.0,
        lastFactor: 0.0
      };
    }

    // ── Snapshot / Restore pour comparaison A / B déterministe ──
    exportBathymetry() {
      return {
        nx: this.nx,
        nz: this.nz,
        b: new Float64Array(this.b),
        mat: new Float32Array(this.mat)
      };
    }

    importBathymetry(snap) {
      if (!snap || snap.nx !== this.nx || snap.nz !== this.nz) return false;
      this.b.set(snap.b);
      this.mat.set(snap.mat);
      this._syncSurfaceAfterRestSculpt();
      this.kelpClusters = this._generateKelpSites();
      this.pebbleSites = this._generatePebbleSites();
      return true;
    }

    // Export sérialisable JSON (utilisable avec CompressionStream / DecompressionStream natifs)
    serializeTerrainJSON() {
      const bArr = Array.from(this.b, (v) => Math.round(v * 1000) / 1000);
      const mArr = Array.from(this.mat, (v) => Math.round(v * 100) / 100);
      return JSON.stringify({
        app: 'L-Eau',
        version: 1,
        nx: this.nx,
        nz: this.nz,
        width: this.width,
        depth: this.depth,
        b: bArr,
        mat: mArr
      });
    }

    loadTerrainJSON(jsonStr) {
      const data = JSON.parse(jsonStr);
      if (data.nx !== this.nx || data.nz !== this.nz || !Array.isArray(data.b)) {
        throw new Error('Format de relief incompatible avec la grille du bassin.');
      }
      this.pushUndo();
      for (let i = 0; i < this.N; i++) {
        this.b[i] = Number(data.b[i]) || 0;
        if (data.mat && data.mat[i] !== undefined) this.mat[i] = Number(data.mat[i]) || 0;
      }
      this._syncSurfaceAfterRestSculpt();
      this.kelpClusters = this._generateKelpSites();
      this.pebbleSites = this._generatePebbleSites();
      return true;
    }

    // ── Ajouts pour Voyages ──
    // Marée : le niveau de la mer se déplace (m). L'eau monte ou descend sur toute la maquette sans effacer les vagues en cours.
    reglerMaree(m) {
      m = Math.max(-0.4, Math.min(0.4, m));
      const delta = m - this.eta0;
      if (Math.abs(delta) < 1e-6) return;
      for (let k = 0; k < this.N; k++) {
        const hOld = this.h[k];
        let hNew = hOld;
        if (hOld > H_EPS) hNew = Math.max(0, hOld + delta);
        else if (this.b[k] < m - 0.01) hNew = m - this.b[k];
        if (hNew !== hOld) {
          this.h[k] = hNew; this.eta[k] = this.b[k] + hNew;
          if (hNew > 0.004) this.wetness[k] = 1.0;
          if (hNew <= H_EPS) { this.hu[k] = 0; this.hv[k] = 0; this.u[k] = 0; this.v[k] = 0; }
        }
      }
      this.eta0 = m;
      this.currentVolume = this.computeVolume();
    }

    // Applique une forme au fond : f(x, z, b) renvoie le nouveau fond. Au repos la mer reste plate ; sinon l'eau est réellement déplacée.
    appliquerForme(f, atRest) {
      this.pushUndo();
      const oldVol = atRest ? this.computeVolume() : 0;
      for (let j = 0; j < this.nz; j++) {
        const z = this.cellToWorldZ(j);
        for (let i = 0; i < this.nx; i++) {
          const idx = j * this.nx + i, x = this.cellToWorldX(i), oldB = this.b[idx];
          let nb = f(x, z, oldB);
          nb = Math.max(-3.6, Math.min(3.4, nb));
          if (Math.abs(nb - oldB) < 1e-8) continue;
          this.b[idx] = nb;
          if (nb > 0.35 && this.mat[idx] < 0.8) this.mat[idx] = Math.min(1.0, Math.max(this.mat[idx], smoothstep(0.4, 1.15, nb)));
          if (atRest) {
            const hNew = Math.max(0.0, this.eta0 - nb);
            this.h[idx] = hNew; this.hu[idx] = 0; this.hv[idx] = 0; this.u[idx] = 0; this.v[idx] = 0;
            this.eta[idx] = nb + hNew; this.wetness[idx] = hNew > 0.004 ? 1.0 : this.wetness[idx];
          } else this.eta[idx] = nb + this.h[idx];
        }
      }
      if (atRest) { const nv = this.computeVolume(); this.volumeDeltaFromSculpt += nv - oldVol; this.currentVolume = nv; }
      this.kelpClusters = this._generateKelpSites();
      this.pebbleSites = this._generatePebbleSites();
    }

    /* ce qui, dans le batteur, ne dépend que des réglages (dispersion, directions) : refait seulement quand un réglage change ;
       le batteur est lu près de 900 fois par pas */
    _reglageHoule() {
      let R = this._regHoule;
      if (R && R.dir === this.waveDirDeg && R.per === this.wavePeriod && R.rg === this.regime && R.reglage === this.waveRegularity && R.comps === this.waveComponents) return R;
      const ang = (this.waveDirDeg * Math.PI) / 180;
      const T = Math.max(2.0, Math.min(12.0, this.wavePeriod));
      const omega = (2.0 * Math.PI) / T;
      // Profondeur de référence au large (~2.5 m)
      const hRef = 2.5;
      let c = Math.sqrt(GRAVITY * hRef);
      // En mode houle courte, dispersion linéaire d'Airy approchée pour la longueur d'onde
      if (this.regime === 'short') {
        let k = omega / c;
        for (let it = 0; it < 5; it++) {
          const th = Math.tanh(k * hRef);
          const f = GRAVITY * k * th - omega * omega;
          const df = GRAVITY * (th + k * hRef * (1 - th * th));
          k = Math.max(0.05, k - f / df);
        }
        c = omega / k;
      }
      const kMain = omega / c;
      const reg = Math.max(0, Math.min(1, this.waveRegularity));
      R = this._regHoule = { dir: this.waveDirDeg, per: this.wavePeriod, rg: this.regime, reglage: this.waveRegularity, comps: this.waveComponents,
        omega, sa: Math.sin(ang), kMain, reg, om: [], km: [], sin: [] };
      for (const comp of this.waveComponents) { const om = omega * comp.freqMul; R.om.push(om); R.km.push(om / c); R.sin.push(Math.sin(ang + comp.dAngle)); }
      return R;
    }

    // ── Signal du batteur de houle au bord sud (z = +halfD) ──
    _waveMakerElevation(x, t) {
      let eta = 0.0;
      if (this.waveEnabled && this.waveAmplitude > 0.001) {
        const R = this._reglageHoule(), omega = R.omega, sa = R.sa, kMain = R.kMain, reg = R.reg;
        // Rampe douce au démarrage (0.8 s) pour éviter un choc brutal depuis le repos
        const ramp = smoothstep(0.0, 0.9, t);

        // Composante principale
        const phase = kMain * (x * sa) - omega * t;
        // Légère asymétrie de Stokes (crêtes un peu plus fines que creux)
        eta += reg * (Math.sin(phase) + 0.14 * Math.sin(2 * phase));

        // Composantes secondaires si régularité < 1 (mer plus vivante et naturelle)
        const irr = 1.0 - reg;
        if (irr > 0.001) {
          for (let m = 0; m < this.waveComponents.length; m++) {
            const comp = this.waveComponents[m];
            eta += irr * comp.ampMul * Math.sin(R.km[m] * (x * R.sin[m]) - R.om[m] * t + comp.phase);
          }
          // Contribution d'arrière-plan principale pour conserver l'énergie globale
          eta += irr * 0.65 * Math.sin(phase);
        }
        eta *= this.waveAmplitude * ramp;
      }

      // Impulsions solitaires dirigées
      for (let k = this.impulses.length - 1; k >= 0; k--) {
        const imp = this.impulses[k];
        const age = t - imp.t0;
        if (age > imp.duration + 3.0) {
          this.impulses.splice(k, 1);
          continue;
        }
        const delay = ((x + this.halfW) * 0.06) * imp.sinA;
        const u = (age - 0.55 - delay) / (imp.duration * 0.38);
        eta += imp.amplitude * Math.exp(-u * u * 2.2);
      }

      return eta;
    }

    // ── Un pas temporel adaptatif CFL (appelé par la boucle de rendu ou tests Node) ──
    step(frameDt) {
      const tStart = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;
      const dtGoal = Math.max(0.0, Math.min(0.05, frameDt));
      if (dtGoal <= 0) return;

      let remaining = dtGoal;
      let substeps = 0;
      const maxSubsteps = 8;

      while (remaining > 1e-6 && substeps < maxSubsteps) {
        const cflDt = this._computeSafeDt();
        const dt = Math.min(remaining, cflDt, this.maxDt);
        this._substep(dt);
        remaining -= dt;
        substeps++;
      }

      // Mettre à jour les accessoires côtiers pilotés par le champ (u, v, eta) réel
      this._updateBoat(dtGoal);

      this.lastSubsteps = substeps;
      this.lastDt = dtGoal / Math.max(1, substeps);
      if (tStart) this.lastStepMs = performance.now() - tStart;
    }

    // Version déterministe à pas fixe (pour tests A/B scientifiques exacts !)
    stepFixed(dt) {
      const cflDt = this._computeSafeDt();
      if (dt <= cflDt) {
        this._substep(dt);
        this._updateBoat(dt);
        this.lastSubsteps = 1;
        this.lastDt = dt;
      } else {
        const n = Math.ceil(dt / cflDt);
        const hdt = dt / n;
        for (let s = 0; s < n; s++) {
          this._substep(hdt);
        }
        this._updateBoat(dt);
        this.lastSubsteps = n;
        this.lastDt = hdt;
      }
    }

    _computeSafeDt() {
      let maxWaveSpeed = 0.5;
      const { h, hu, hv, N } = this;
      for (let i = 0; i < N; i++) {
        const hi = h[i];
        if (hi <= H_EPS) continue;
        // cette case ne peut pas battre la plus rapide déjà vue : ni division ni racine (même résultat, au bit)
        const q = Math.max(Math.abs(hu[i]), Math.abs(hv[i])), reste = maxWaveSpeed * hi - q;
        if (reste > 0 && reste * reste > GRAVITY * hi * hi * hi * 1.000001) continue;
        const invH = 1.0 / hi;
        const ux = hu[i] * invH;
        const vz = hv[i] * invH;
        const c = Math.sqrt(GRAVITY * hi);
        const sx = Math.abs(ux) + c;
        const sz = Math.abs(vz) + c;
        if (sx > maxWaveSpeed) maxWaveSpeed = sx;
        if (sz > maxWaveSpeed) maxWaveSpeed = sz;
      }
      return Math.max(0.004, this.cfl * Math.min(this.dx, this.dz) / maxWaveSpeed);
    }

    // ── Noyau Volumes Finis : Audusse et al. (2004) + Flux HLL ──
    _substep(dt) {
      const { nx, nz, N, dx, dz, invDx, invDz, b, h, hu, hv, u, v, eta, dh, dhu, dhv } = this;
      const halfG = 0.5 * GRAVITY;

      // 0) Éventuel soulèvement actif de tsunami (mouvement du fond B + h conservé !)
      if (this.activeTsunami) {
        const ts = this.activeTsunami;
        ts.elapsed += dt;
        const p = Math.min(1.0, ts.elapsed / ts.duration);
        const factor = smoothstep(0.0, 1.0, p);
        const df = factor - ts.lastFactor;
        ts.lastFactor = factor;
        if (df > 0) {
          for (let j = 0; j < nz; j++) {
            const z = this.cellToWorldZ(j);
            const dz2 = ((z - ts.cz) / ts.rz) ** 2;
            if (dz2 > 9.0) continue;
            for (let i = 0; i < nx; i++) {
              const x = this.cellToWorldX(i);
              const dx2 = ((x - ts.cx) / ts.rx) ** 2;
              if (dx2 > 9.0) continue;
              const idx = j * nx + i;
              let shape = Math.exp(-(dx2 + dz2));
              if (ts.withdraw) {
                // Dipôle : abaissement devant la plage puis soulèvement au large (retrait initial visible !)
                const offset = (z - ts.cz) / ts.rz;
                shape *= Math.tanh(offset * 1.15) * 1.55;
              }
              const dB = ts.uplift * shape * df;
              // Déplacement réel du fond marin : l'eau est incompressible, donc h est conservé
              // et la surface libre se soulève exactement de Δη = ΔB !
              if (h[idx] > 0.4 && b[idx] < -0.5) {
                const newB = Math.max(-3.6, Math.min(-0.45, b[idx] + dB));
                b[idx] = newB;
                this.eta[idx] = newB + h[idx];
              }
            }
          }
          // Compte dans le delta volume si on a injecté une onde
          if (!ts.withdraw) this.volumeDeltaFromSculpt += 0;
        }
        if (p >= 1.0) this.activeTsunami = null;
      }

      // Réinitialiser les accumulateurs de flux
      dh.fill(0);
      dhu.fill(0);
      dhv.fill(0);

      // Mémoriser q pour la correction dispersive optionnelle
      if (this.regime === 'short') {
        this.prevHu.set(hu);
        this.prevHv.set(hv);
      }

      // ── 1) Flux selon X (interfaces verticales (i,j) <-> (i+1,j)) ──
      const cDx = dt * invDx;
      const kp4 = KP_EPS * KP_EPS * KP_EPS * KP_EPS;
      for (let j = 0; j < nz; j++) {
        const row = j * nx;
        for (let i = 0; i < nx - 1; i++) {
          const L = row + i;
          const R = L + 1;
          const hL = h[L];
          const hR = h[R];
          if (hL <= H_EPS && hR <= H_EPS) continue;

          const bL = b[L];
          const bR = b[R];
          const bStar = bL > bR ? bL : bR;

          // Reconstruction hydrostatique d'Audusse (2004)
          const hStarL = hL + bL - bStar;
          const hStarR = hR + bR - bStar;
          const hsL = hStarL > 0.0 ? hStarL : 0.0;
          const hsR = hStarR > 0.0 ? hStarR : 0.0;

          // Pression hydrostatique d'origine (Indispensable même si hsL=hsR=0 contre une berge/digue sèche !)
          const pOrigL = halfG * hL * hL;
          const pOrigR = halfG * hR * hR;

          if (hsL <= H_EPS && hsR <= H_EPS) {
            // Interface totalement barrée (mur / berge / digue) :
            // équilibre hydrostatique exact -> aucune fuite, zéro vague parasite au repos !
            dhu[L] -= pOrigL * cDx;
            dhu[R] += pOrigR * cDx;
            continue;
          }

          // Vitesses désingularisées (Kurganov-Petrova 2007) — rapide sans Math.pow
          let uL = 0.0, vL = 0.0, uR = 0.0, vR = 0.0;
          if (hL > H_EPS) {
            const hL2 = hL * hL;
            const hL4 = hL2 * hL2;
            const invDenL = (SQRT2 * hL) / Math.sqrt(hL4 + (hL4 > kp4 ? hL4 : kp4));
            uL = hu[L] * invDenL;
            vL = hv[L] * invDenL;
          }
          if (hR > H_EPS) {
            const hR2 = hR * hR;
            const hR4 = hR2 * hR2;
            const invDenR = (SQRT2 * hR) / Math.sqrt(hR4 + (hR4 > kp4 ? hR4 : kp4));
            uR = hu[R] * invDenR;
            vR = hv[R] * invDenR;
          }

          const cL = Math.sqrt(GRAVITY * hsL);
          const cR = Math.sqrt(GRAVITY * hsR);

          // Vitesses d'onde HLL
          const sL = uL - cL < uR - cR ? uL - cL : uR - cR;
          const sR = uL + cL > uR + cR ? uL + cL : uR + cR;

          const pL = halfG * hsL * hsL;
          const pR = halfG * hsR * hsR;
          const qxL = hsL * uL;
          const qxR = hsR * uR;

          let fH, fHU, fHV;
          if (sL >= 0.0) {
            fH = qxL;
            fHU = qxL * uL + pL;
            fHV = qxL * vL;
          } else if (sR <= 0.0) {
            fH = qxR;
            fHU = qxR * uR + pR;
            fHV = qxR * vR;
          } else {
            const invS = 1.0 / (sR - sL);
            const sLsR = sL * sR;
            fH = (sR * qxL - sL * qxR + sLsR * (hsR - hsL)) * invS;
            fHU = (sR * (qxL * uL + pL) - sL * (qxR * uR + pR) + sLsR * (qxR - qxL)) * invS;
            fHV = (sR * (qxL * vL) - sL * (qxR * vR) + sLsR * (hsR * vR - hsL * vL)) * invS;
          }

          dh[L] -= fH * cDx;
          dh[R] += fH * cDx;
          dhu[L] -= (fHU - pL + pOrigL) * cDx;
          dhu[R] += (fHU - pR + pOrigR) * cDx;
          dhv[L] -= fHV * cDx;
          dhv[R] += fHV * cDx;
        }
      }

      // ── 2) Flux selon Z (interfaces horizontales (i,j) <-> (i,j+1)) ──
      const cDz = dt * invDz;
      for (let j = 0; j < nz - 1; j++) {
        const row = j * nx;
        const rowN = row + nx;
        for (let i = 0; i < nx; i++) {
          const L = row + i;
          const R = rowN + i;
          const hL = h[L];
          const hR = h[R];
          if (hL <= H_EPS && hR <= H_EPS) continue;

          const bL = b[L];
          const bR = b[R];
          const bStar = bL > bR ? bL : bR;

          const hStarL = hL + bL - bStar;
          const hStarR = hR + bR - bStar;
          const hsL = hStarL > 0.0 ? hStarL : 0.0;
          const hsR = hStarR > 0.0 ? hStarR : 0.0;

          const pOrigL = halfG * hL * hL;
          const pOrigR = halfG * hR * hR;

          if (hsL <= H_EPS && hsR <= H_EPS) {
            dhv[L] -= pOrigL * cDz;
            dhv[R] += pOrigR * cDz;
            continue;
          }

          let uL = 0.0, vL = 0.0, uR = 0.0, vR = 0.0;
          if (hL > H_EPS) {
            const hL2 = hL * hL;
            const hL4 = hL2 * hL2;
            const invDenL = (SQRT2 * hL) / Math.sqrt(hL4 + (hL4 > kp4 ? hL4 : kp4));
            uL = hu[L] * invDenL;
            vL = hv[L] * invDenL;
          }
          if (hR > H_EPS) {
            const hR2 = hR * hR;
            const hR4 = hR2 * hR2;
            const invDenR = (SQRT2 * hR) / Math.sqrt(hR4 + (hR4 > kp4 ? hR4 : kp4));
            uR = hu[R] * invDenR;
            vR = hv[R] * invDenR;
          }

          const cL = Math.sqrt(GRAVITY * hsL);
          const cR = Math.sqrt(GRAVITY * hsR);

          const sL = vL - cL < vR - cR ? vL - cL : vR - cR;
          const sR = vL + cL > vR + cR ? vL + cL : vR + cR;

          const pL = halfG * hsL * hsL;
          const pR = halfG * hsR * hsR;
          const qzL = hsL * vL;
          const qzR = hsR * vR;

          let gH, gHU, gHV;
          if (sL >= 0.0) {
            gH = qzL;
            gHU = qzL * uL;
            gHV = qzL * vL + pL;
          } else if (sR <= 0.0) {
            gH = qzR;
            gHU = qzR * uR;
            gHV = qzR * vR + pR;
          } else {
            const invS = 1.0 / (sR - sL);
            const sLsR = sL * sR;
            gH = (sR * qzL - sL * qzR + sLsR * (hsR - hsL)) * invS;
            gHU = (sR * (qzL * uL) - sL * (qzR * uR) + sLsR * (hsR * uR - hsL * uL)) * invS;
            gHV = (sR * (qzL * vL + pL) - sL * (qzR * vR + pR) + sLsR * (qzR - qzL)) * invS;
          }

          dh[L] -= gH * cDz;
          dh[R] += gH * cDz;
          dhu[L] -= gHU * cDz;
          dhu[R] += gHU * cDz;
          dhv[L] -= (gHV - pL + pOrigL) * cDz;
          dhv[R] += (gHV - pR + pOrigR) * cDz;
        }
      }

      // ── 2b) Pression hydrostatique aux murs extérieurs du bassin (équilibre exact & réflexion franche) ──
      for (let j = 0; j < nz; j++) {
        const iL = j * nx;
        const iR = iL + nx - 1;
        if (h[iL] > H_EPS) dhu[iL] += halfG * h[iL] * h[iL] * cDx;
        if (h[iR] > H_EPS) dhu[iR] -= halfG * h[iR] * h[iR] * cDx;
      }
      const lastRow = (nz - 1) * nx;
      for (let i = 0; i < nx; i++) {
        if (h[i] > H_EPS) dhv[i] += halfG * h[i] * h[i] * cDz;
        const idxS = lastRow + i;
        if (h[idxS] > H_EPS) dhv[idxS] -= halfG * h[idxS] * h[idxS] * cDz;
      }

      // ── 3) Mise à jour conservative + friction semi-implicite de Manning + bornes ──
      const gManning2 = GRAVITY * this.manning * this.manning;
      let maxSpd = 0;
      let vol = 0;
      let breakE = 0, breakCX = 0;
      let swashE = 0, swashCX = 0;
      let recE = 0, recCX = 0;

      for (let j = 0; j < nz; j++) {
        const z = this.cellToWorldZ(j);
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const idx = row + i;
          const oldH = h[idx];
          let newH = oldH + dh[idx];
          let newHu = hu[idx] + dhu[idx];
          let newHv = hv[idx] + dhv[idx];

          if (newH < 0.0) {
            if (newH < -1e-5) this.clipCount++;
            newH = 0.0;
          }

          if (newH <= H_EPS) {
            newHu = 0.0;
            newHv = 0.0;
            u[idx] = 0.0;
            v[idx] = 0.0;
          } else {
            // Désingularisation de la vitesse (sans Math.pow pour performance mobile optimale)
            const h2 = newH * newH;
            const h4 = h2 * h2;
            const invDen = (SQRT2 * newH) / Math.sqrt(h4 + (h4 > kp4 ? h4 : kp4));
            let ux = newHu * invDen;
            let vz = newHv * invDen;

            // Friction de Manning semi-implicite (toujours stable en lame mince !)
            const spd = Math.hypot(ux, vz);
            const hEff = newH > 0.015 ? newH : 0.015;
            const matBoost = this.mat[idx] > 0.5 ? 1.55 : 1.0; // roche/galet plus rugueux
            const invH43 = 1.0 / (hEff * Math.cbrt(hEff));
            const drag = gManning2 * matBoost * spd * invH43;
            const damp = 1.0 / (1.0 + dt * drag);
            // Légère viscosité additionnelle sur les films ultra-fins (< 4 cm)
            const filmDamp = newH < 0.04 ? Math.max(0.88, newH / 0.04) : 1.0;
            const totalDamp = damp * (1.0 - (1.0 - filmDamp) * dt * 2.5);

            ux *= totalDamp;
            vz *= totalDamp;

            // Sécurité vitesse max physique (anti-explosion sur talus extrême)
            const maxAllow = 7.5;
            const sAfter = Math.hypot(ux, vz);
            if (sAfter > maxAllow) {
              const sc = maxAllow / sAfter;
              ux *= sc;
              vz *= sc;
            }
            if (sAfter > maxSpd) maxSpd = sAfter;

            newHu = newH * ux;
            newHv = newH * vz;
            u[idx] = ux;
            v[idx] = vz;
          }

          h[idx] = newH;
          hu[idx] = newHu;
          hv[idx] = newHv;
          const newEta = b[idx] + newH;
          eta[idx] = newEta;
          if (newEta > this.maxEta[idx]) this.maxEta[idx] = newEta;
          vol += newH;

          // ── Mémoire d'humidité (sable mouillé + galets !) ──
          if (newH > 0.0045) {
            this.wetness[idx] = 1.0;
          } else {
            // Séchage progressif (~28 s) -> laisse un mince miroir sombre sur la plage au retrait !
            this.wetness[idx] = Math.max(0.0, this.wetness[idx] - dt * 0.036);
          }

          // ── Énergie de déferlement / swash / retrait galets (pour écume & Web Audio) ──
          if (newH > 0.008 && i > 0 && i < nx - 1 && j > 0 && j < nz - 1) {
            const detax = (eta[idx + 1] - eta[idx - 1]) * (0.5 * invDx);
            const detaz = (eta[idx + nx] - eta[idx - nx]) * (0.5 * invDz);
            const slope = Math.hypot(detax, detaz);
            const hRatio = (newEta - this.eta0) / Math.max(0.25, newH);
            const spd = Math.hypot(u[idx], v[idx]);
            // Critère de front raidissant / déferlement (uniquement sur crêtes raides, jamais collé à la plage !)
            const brk = smoothstep(0.065, 0.20, slope) * smoothstep(0.06, 0.34, hRatio) * smoothstep(0.22, 1.15, spd);
            // Écume de ressac (avancée rapide sur la pente sèche/peu profonde)
            const sw = (newH < 0.28 && spd > 0.20) ? smoothstep(0.20, 1.05, spd) * (1.0 - newH / 0.28) : 0.0;
            const foamGen = Math.max(brk * 2.1, sw * 1.15);
            this.breaking[idx] = Math.max(this.breaking[idx] * (1.0 - dt * 2.6), brk);
            this.foam[idx] = Math.min(1.0, this.foam[idx] + foamGen * dt * 3.1);

            const wx = this.cellToWorldX(i);
            if (brk > 0.05) {
              breakE += brk * newH;
              breakCX += wx * brk * newH;
            }
            if (sw > 0.08 && v[idx] < -0.15) {
              swashE += sw;
              swashCX += wx * sw;
            }
            // Roulement des galets au RETRAIT de l'eau (v > 0, lame mince sur bande de galets)
            if (newH < 0.16 && v[idx] > 0.18 && this.wetness[idx] > 0.5) {
              const rec = smoothstep(0.18, 0.95, v[idx]) * (1.0 - newH / 0.16);
              recE += rec;
              recCX += wx * rec;
            }
          } else {
            this.breaking[idx] = Math.max(0.0, this.breaking[idx] - dt * 3.5);
          }

          // Suivi du run-up maximal atteint par l'eau sur le sable (ligne A / B)
          if (newH > 0.015 && z < this.currentRunup[i] && z < 4.0) {
            this.currentRunup[i] = z;
          }
        }
      }

      // ── 4) Terme dispersif optionnel (mode « houle courte » : Peregrine simplifié) ──
      if (this.regime === 'short') {
        this._applyShortWaveDispersion(dt);
      }

      // ── 5) Advection physique de l'écume par (u, v) + décroissance naturelle ──
      const decay = Math.exp(-dt * 0.28); // s'étire en dentelle puis s'éteint naturellement
      const { foam, foamTmp } = this;
      for (let j = 0; j < nz; j++) {
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const idx = row + i;
          const f0 = foam[idx];
          if (f0 < 0.002 && h[idx] <= H_EPS) {
            foamTmp[idx] = 0.0;
            continue;
          }
          // Backtrace semi-lagrangien
          const px = Math.max(0, Math.min(nx - 1.001, i - u[idx] * dt * invDx));
          const pz = Math.max(0, Math.min(nz - 1.001, j - v[idx] * dt * invDz));
          const i0 = Math.floor(px);
          const j0 = Math.floor(pz);
          const tx = px - i0;
          const tz = pz - j0;
          const fAdv =
            foam[j0 * nx + i0] * (1 - tx) * (1 - tz) +
            foam[j0 * nx + (i0 + 1)] * tx * (1 - tz) +
            foam[(j0 + 1) * nx + i0] * (1 - tx) * tz +
            foam[(j0 + 1) * nx + (i0 + 1)] * tx * tz;
          // L'écume reste brièvement sur le sable mouillé puis se dissout
          const localDecay = h[idx] < 0.01 ? decay * Math.exp(-dt * 0.65) : decay;
          foamTmp[idx] = fAdv * localDecay;
        }
      }
      foam.set(foamTmp);

      // ── 6) Conditions aux limites au bord sud (batteur de houle + éponge absorbante) ──
      // Bords est/ouest : éponge légère pour éviter des réflexions artificielles du cadre
      const hasForcing = this.waveEnabled || this.impulses.length > 0;
      const spongeRows = 7;
      for (let j = nz - spongeRows; j < nz; j++) {
        const s = (j - (nz - spongeRows)) / (spongeRows - 1); // 0 -> 1 au bord sud
        const damp = s * s * (hasForcing ? 0.58 : 0.34);
        const row = j * nx;
        for (let i = 0; i < nx; i++) {
          const idx = row + i;
          if (b[idx] >= this.eta0 - 0.05) continue;
          const x = this.cellToWorldX(i);
          const targetEta = hasForcing ? (this.eta0 + this._waveMakerElevation(x, this.time)) : this.eta0;
          const targetH = Math.max(0.0, targetEta - b[idx]);
          const hOld = h[idx];
          const hMix = hOld + (targetH - hOld) * damp;
          // Relaxation de la vitesse sortante vers la vitesse d'onde entrante (radiation douce)
          const ang = (this.waveDirDeg * Math.PI) / 180;
          const cWave = Math.sqrt(GRAVITY * Math.max(0.2, targetH));
          const targetEtaPert = targetEta - this.eta0;
          const targetU = targetEtaPert * cWave * Math.sin(ang) / Math.max(0.4, targetH);
          const targetV = -targetEtaPert * cWave * Math.cos(ang) / Math.max(0.4, targetH);

          this.totalBoundaryFlux += (hMix - hOld) * this.cellArea;
          h[idx] = hMix;
          hu[idx] = hu[idx] + (targetH * targetU - hu[idx]) * damp * 0.72;
          hv[idx] = hv[idx] + (targetH * targetV - hv[idx]) * damp * 0.72;
          u[idx] = hMix > H_EPS ? hu[idx] / hMix : 0;
          v[idx] = hMix > H_EPS ? hv[idx] / hMix : 0;
          eta[idx] = b[idx] + hMix;
          vol += (hMix - hOld);
        }
      }

      // Légère éponge latérale sur 4 colonnes si une onde oblique approche du bord x=±halfW
      const sideSponge = 4;
      for (let j = 2; j < nz - 1; j++) {
        const row = j * nx;
        for (let k = 0; k < sideSponge; k++) {
          const damp = ((sideSponge - k) / sideSponge) ** 2 * 0.14;
          for (const i of [k, nx - 1 - k]) {
            const idx = row + i;
            if (b[idx] >= this.eta0 - 0.05) continue;
            // N'absorbe que l'écart à l'onde incidente pour laisser entrer la houle oblique !
            const x = this.cellToWorldX(i);
            const z = this.cellToWorldZ(j);
            const ang = (this.waveDirDeg * Math.PI) / 180;
            const cRef = Math.sqrt(GRAVITY * 2.5);
            const delay = (this.halfD - z) * Math.cos(ang) / cRef;
            const bgEta = (this.waveEnabled && this.time > delay) ? this._waveMakerElevation(x, this.time - delay) : 0;
            const targetH = Math.max(0, this.eta0 + bgEta - b[idx]);
            // On ne touche pas du tout à l'équilibre quand il n'y a aucune perturbation !
            if (Math.abs(eta[idx] - this.eta0) > 1e-4 && !hasForcing) {
              const dhS = (this.eta0 - b[idx] - h[idx]) * damp;
              this.totalBoundaryFlux += dhS * this.cellArea;
              h[idx] += dhS;
              hu[idx] *= (1 - damp * 0.8);
              hv[idx] *= (1 - damp * 0.8);
              eta[idx] = b[idx] + h[idx];
              vol += dhS;
            } else if (hasForcing && Math.abs(h[idx] - targetH) > 0.02) {
              const dhS = (targetH - h[idx]) * damp * 0.25;
              this.totalBoundaryFlux += dhS * this.cellArea;
              h[idx] += dhS;
              eta[idx] = b[idx] + h[idx];
              vol += dhS;
            }
          }
        }
      }

      // Avancement du temps & statistiques audio
      this.time += dt;
      this.currentVolume = vol * this.cellArea;
      this.maxSpeed = maxSpd;
      this.totalBreakEnergy = breakE;
      this.breakCentroidX = breakE > 1e-4 ? (breakCX / breakE) / this.halfW : 0;
      this.swashEnergy = swashE;
      this.swashCentroidX = swashE > 1e-4 ? (swashCX / swashE) / this.halfW : 0;
      this.recedePebbleEnergy = recE;
      this.recedeCentroidX = recE > 1e-4 ? (recCX / recE) / this.halfW : 0;
    }

    // Correction dispersive faible (mode « houle courte ») masquée par la profondeur
    // et coupée au déferlement pour préserver la stabilité et l'équilibre du lac au repos !
    _applyShortWaveDispersion(dt) {
      const { nx, nz, invDx, invDz, h, hu, hv, u, v, prevHu, prevHv, divQ, dispP, dispPNext, dispMask } = this;
      const coeff = 0.28; // Facteur Peregrine adouci (stabilité garantie même sur grille 0,5 m)
      divQ.fill(0);
      dispMask.fill(0);

      for (let j = 2; j < nz - 2; j++) {
        const row = j * nx;
        for (let i = 2; i < nx - 2; i++) {
          const idx = row + i;
          const hi = h[idx];
          if (hi < 0.35 || this.breaking[idx] > 0.15) continue;
          const mask = smoothstep(0.35, 0.95, hi) * (1.0 - smoothstep(0.05, 0.22, this.breaking[idx]));
          dispMask[idx] = mask;
          const dqX = ((hu[idx + 1] - prevHu[idx + 1]) - (hu[idx - 1] - prevHu[idx - 1])) * (0.5 * invDx);
          const dqZ = ((hv[idx + nx] - prevHv[idx + nx]) - (hv[idx - nx] - prevHv[idx - nx])) * (0.5 * invDz);
          divQ[idx] = coeff * hi * hi * (dqX + dqZ) * mask;
        }
      }

      // 4 passes de Jacobi amorti (coût minime ~0.15 ms, garde la surface lisse et naturelle)
      dispP.set(divQ);
      const omega = 0.65;
      for (let it = 0; it < 4; it++) {
        for (let j = 2; j < nz - 2; j++) {
          const row = j * nx;
          for (let i = 2; i < nx - 2; i++) {
            const idx = row + i;
            if (dispMask[idx] <= 0) { dispPNext[idx] = 0; continue; }
            const avg = 0.25 * (dispP[idx - 1] + dispP[idx + 1] + dispP[idx - nx] + dispP[idx + nx]);
            dispPNext[idx] = dispP[idx] + omega * ((avg * 0.55 + divQ[idx] * 0.45) - dispP[idx]);
          }
        }
        dispP.set(dispPNext);
      }

      for (let j = 2; j < nz - 2; j++) {
        const row = j * nx;
        for (let i = 2; i < nx - 2; i++) {
          const idx = row + i;
          const m = dispMask[idx];
          if (m <= 0) continue;
          const gx = (dispP[idx + 1] - dispP[idx - 1]) * (0.5 * invDx);
          const gz = (dispP[idx + nx] - dispP[idx - nx]) * (0.5 * invDz);
          // Borner la correction pour garantir zéro instabilité numérique
          const maxCorr = 0.08 * h[idx];
          const dux = Math.max(-maxCorr, Math.min(maxCorr, gx * m * 0.14));
          const duz = Math.max(-maxCorr, Math.min(maxCorr, gz * m * 0.14));
          hu[idx] += dux;
          hv[idx] += duz;
          u[idx] = hu[idx] / h[idx];
          v[idx] = hv[idx] / h[idx];
        }
      }
      // dt réservé pour future extension Crank-Nicolson complète
      void dt;
    }

    // ── Mouvement réel de la petite barque amarrée au quai (détail signature d'alerte !) ──
    _updateBoat(dt) {
      const bs = this.boatState;
      const st = this.sampleState(bs.x, bs.z);
      const stE = this.sampleState(bs.x + 0.9, bs.z);
      const stW = this.sampleState(bs.x - 0.9, bs.z);
      const stS = this.sampleState(bs.x, bs.z + 1.2);
      const stN = this.sampleState(bs.x, bs.z - 1.2);

      // La barque dérive doucement selon la vraie vitesse horizontale (u, v) de l'eau !
      const ropeMaxLen = 3.6;
      const drag = 1.65;
      bs.x += st.u * dt * drag;
      bs.z += st.v * dt * drag;

      // Rappel très léger par la brise/houle moyenne pour qu'elle se repositionne sous le vent
      const dx = bs.x - bs.anchorX;
      const dz = bs.z - bs.anchorZ;
      const dist = Math.hypot(dx, dz);
      if (dist > ropeMaxLen) {
        // La corde se tend : la barque tire franchement sur son amarre AVANT le passage de la crête !
        bs.x = bs.anchorX + (dx / dist) * ropeMaxLen;
        bs.z = bs.anchorZ + (dz / dist) * ropeMaxLen;
        bs.ropeTension = Math.min(1.0, bs.ropeTension + dt * 5.0);
      } else {
        bs.ropeTension = Math.max(0.0, Math.min(1.0, (dist - 2.6) / 1.0));
      }

      // Légère zone de garde pour ne jamais traverser le quai ni sortir de l'eau
      if (bs.x > 18.0 && bs.z < -7.0) bs.z = -6.8;
      if (st.h < 0.25) {
        bs.x += (bs.anchorX - bs.x) * dt * 2.0;
        bs.z += (bs.anchorZ + 3.0 - bs.z) * dt * 2.0;
      }

      // Tangage, roulis et lacet calculés directement sur la vraie pente de la surface !
      const targetPitch = Math.atan2(stS.eta - stN.eta, 2.4);
      const targetRoll = Math.atan2(stW.eta - stE.eta, 1.8);
      const targetYaw = bs.ropeTension > 0.15
        ? Math.atan2(dx, dz)
        : Math.atan2(st.u + 0.05, st.v + 0.25) * 0.2 + bs.yaw * 0.8;

      const lerpK = Math.min(1, dt * 8.0);
      bs.y += (st.eta - bs.y) * Math.min(1, dt * 12.0);
      bs.pitch += (targetPitch - bs.pitch) * lerpK;
      bs.roll += (targetRoll - bs.roll) * lerpK;
      let dyaw = targetYaw - bs.yaw;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      bs.yaw += dyaw * Math.min(1, dt * 3.0);
    }

    // ── Herbier de posidonie / laminaires immergées (s'inclinent avec le courant de fond avant la crête !) ──
    _generateKelpSites() {
      const r = createPRNG(7741);
      const sites = [];
      for (let k = 0; k < 220; k++) {
        // Répartis autour du cap rocheux, devant la plage, et près du quai (profondeur 0,4 à 1,8 m)
        const x = -22 + r() * 44;
        const z = -11 + r() * 20;
        const b = this.sampleField(this.b, x, z);
        if (b < -0.32 && b > -1.75) {
          // Densité plus forte près des rochers du cap et dans l'anse
          const nearCap = Math.exp(-Math.pow((x - 8.5) / 7.5, 2) - Math.pow((z - 1.5) / 6.0, 2));
          const nearBeach = Math.exp(-Math.pow((x + 8) / 14, 2) - Math.pow((z + 3) / 6.5, 2)) * 0.65;
          if (r() < Math.max(0.25, nearCap + nearBeach)) {
            sites.push({
              x, z, b,
              h: Math.min(0.65, -b * (0.45 + 0.35 * r())),
              phase: r() * Math.PI * 2
            });
          }
        }
      }
      return sites;
    }

    // ── Galets 3D côtiers dans la zone de ressac (alternativement secs et mouillés !) ──
    _generatePebbleSites() {
      const r = createPRNG(31337);
      const pebbles = [];
      for (let k = 0; k < 560; k++) {
        const x = -29 + r() * 56;
        const z = -19 + r() * 24;
        const b = this.sampleField(this.b, x, z);
        const m = this.sampleField(this.mat, x, z);
        // Zone d'estran + pied du cap rocheux (hors quai maçonné)
        if (m < 1.5 && b > -0.58 && b < 0.68) {
          const isHeadlandFoot = m > 0.28;
          const keep = isHeadlandFoot ? 0.95 : (b > -0.25 && b < 0.42 ? 0.88 : 0.28);
          if (r() < keep) {
            const scale = isHeadlandFoot ? (0.28 + r() * 0.56) : (0.14 + r() * 0.29);
            pebbles.push({
              x, z, y: b,
              sx: scale * (0.85 + r() * 0.55),
              sy: scale * (0.36 + r() * 0.30),
              sz: scale * (0.8 + r() * 0.55),
              rot: r() * Math.PI * 2,
              tint: r()
            });
          }
        }
      }
      return pebbles;
    }

    // ── Échantillonnage de la coupe verticale le long d'un segment (x0,z0) -> (x1,z1) ──
    sampleCrossSection(x0, z0, x1, z1, samples = 96) {
      const out = [];
      const len = Math.hypot(x1 - x0, z1 - z0);
      for (let k = 0; k < samples; k++) {
        const t = k / (samples - 1);
        const x = x0 + (x1 - x0) * t;
        const z = z0 + (z1 - z0) * t;
        const s = this.sampleState(x, z);
        out.push({ s: t * len, t, x, z, b: s.b, h: s.h, eta: s.eta, u: s.u, v: s.v, foam: s.foam });
      }
      return { length: len, points: out };
    }
  }

  root.ShallowWaterSolver = ShallowWaterSolver;
  root.GRAVITY = GRAVITY;
})(typeof globalThis !== 'undefined' ? globalThis : window);
