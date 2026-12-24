/*
 * « L'Eau » — La Goutte Retrouvée (retournement temporel d'ondes de surface)
 *
 * Inspiré de : Przadka, Feat, Petitjeans, Pagneux, Maurel & Fink,
 * « Time Reversal of Water Waves », Phys. Rev. Lett. 109, 064501 (2012),
 * DOI: https://doi.org/10.1103/PhysRevLett.109.064501
 *
 * - Solveur 2D linéaire faiblement dissipatif (160 × 120, Float32Array).
 * - Cavité réverbérante à bords strictement réfléchissants + obstacles asymétriques
 *   brisant les symétries (labyrinthe / mur déplaçable / porte ouvrable).
 * - Couronne de 24 capteurs-émetteurs sur horloge commune : enregistrement STRICTEMENT
 *   local et signé η(x_k, y_k, t). AUCUN recalage de pic, AUCUNE lecture des coordonnées
 *   de la goutte lors du retournement temporel !
 * - Réémission physique en source douce (monopôle transparent) : les signaux inversés
 *   dans le temps sont normalisés par la seule énergie RMS des capteurs actifs.
 * - Mesure honnête du foyer loin des capteurs (Peak-to-Noise Ratio, PNR) sur la fenêtre
 *   finale de convergence.
 */
(function (root) {
  'use strict';

  class TimeReversalSolver {
    constructor(nx = 160, nz = 120) {
      this.nx = nx;
      this.nz = nz;
      this.N = nx * nz;
      this.alpha2 = 0.22;     // CFL stable (<= 0.5)
      this.damping = 0.00075; // faible dissipation -> belle réverbération de cavité

      this.etaPrev = new Float32Array(this.N);
      this.eta = new Float32Array(this.N);
      this.etaNext = new Float32Array(this.N);
      this.wall = new Uint8Array(this.N);

      // Configuration du labyrinthe / mur déplaçable / porte
      this.wallOffset = 0.0;   // décalage vertical du mur interne après enregistrement
      this.doorOpen = false;   // ouvrir une porte supplémentaire dans le mur central

      // Paramètres d'expérience
      this.recDurationSteps = 440; // ~2.8 s de temps simulé (traversées + rebonds multiples)
      this.halfSensors = false;    // désactiver 1 capteur sur 2
      this.listenFraction = 1.0;   // 1.0 | 0.6 | 0.35 (raccourcir la durée d'écoute)
      this.autoSlowMo = true;      // ralenti au moment attendu de la convergence
      this.silentControl = false;  // essai témoin sans réémission

      // État courant
      this.phase = 'idle'; // 'idle' | 'recording' | 'ready' | 'replaying' | 'revealed'
      this.tick = 0;
      this.playSteps = 0;
      this.lastDrop = null;        // { u, v } — utilisé UNIQUEMENT pour la révélation finale !
      this.userGuess = null;       // { u, v }
      this.sensors = [];
      this.recordedSignals = null; // Array<Float32Array> (24 capteurs)
      this.recordedLength = 0;
      this.measuredFocus = null;   // { u, v, amp, bgRms, pnr, peakTick }
      this.peakTracker = null;
      this.focusChimePlayed = false;

      // Énergie visuelle subtile (aucun flash plein écran)
      this.time = 0;

      this._buildSensors();
      this.rebuildWalls();
    }

    _buildSensors() {
      this.sensors = [];
      const padX = 14, padY = 12;
      const x0 = padX, x1 = this.nx - 1 - padX;
      const y0 = padY, y1 = this.nz - 1 - padY;
      // 24 capteurs-émetteurs en couronne autour de la cavité (7 haut, 7 bas, 5 gauche, 5 droite)
      for (let i = 0; i < 7; i++) {
        this.sensors.push({ x: Math.round(x0 + (i / 6) * (x1 - x0)), y: y0, active: true, lastVal: 0 });
      }
      for (let i = 1; i < 6; i++) {
        this.sensors.push({ x: x1, y: Math.round(y0 + (i / 6) * (y1 - y0)), active: true, lastVal: 0 });
      }
      for (let i = 6; i >= 0; i--) {
        this.sensors.push({ x: Math.round(x0 + (i / 6) * (x1 - x0)), y: y1, active: true, lastVal: 0 });
      }
      for (let i = 5; i >= 1; i--) {
        this.sensors.push({ x: x0, y: Math.round(y0 + (i / 6) * (y1 - y0)), active: true, lastVal: 0 });
      }
      this._applySensorMask();
    }

    _applySensorMask() {
      for (let i = 0; i < this.sensors.length; i++) {
        this.sensors[i].active = this.halfSensors ? (i % 2 === 0) : true;
      }
    }

    setHalfSensors(on) {
      this.halfSensors = !!on;
      this._applySensorMask();
    }

    rebuildWalls() {
      this.wall.fill(0);
      const { nx, nz, wall } = this;
      const dy = Math.round(this.wallOffset * 20);

      // Obstacles asymétriques (comme la cavité chaotique de Przadka et al. 2012 !)
      // 1) Cloison verticale centrale gauche avec deux ouvertures (labyrinthe)
      const wx1 = Math.round(nx * 0.44);
      for (let y = 18; y < nz - 18; y++) {
        const ySh = y - dy;
        const gap1 = (ySh > 32 && ySh < 50);
        const gap2 = (ySh > 70 && ySh < 86);
        const extraDoor = this.doorOpen && (ySh > 52 && ySh < 68);
        if (!gap1 && !gap2 && !extraDoor) {
          wall[y * nx + wx1] = 1;
          wall[y * nx + wx1 + 1] = 1;
        }
      }
      // 2) Petit déflecteur oblique à droite brisant la symétrie gauche/droite
      for (let i = 0; i < 24; i++) {
        const x = Math.round(nx * 0.68 + i * 0.45);
        const y = Math.round(nz * 0.30 + i * 0.65);
        if (x > 2 && x < nx - 3 && y > 2 && y < nz - 3) {
          wall[y * nx + x] = 1;
          wall[y * nx + x + 1] = 1;
        }
      }
      // 3) Pilier asymétrique bas-droite
      const px = Math.round(nx * 0.64), py = Math.round(nz * 0.72);
      for (let yy = -4; yy <= 4; yy++) {
        for (let xx = -5; xx <= 5; xx++) {
          if (xx * xx * 0.8 + yy * yy <= 18) wall[(py + yy) * nx + (px + xx)] = 1;
        }
      }
    }

    clearWater() {
      this.etaPrev.fill(0);
      this.eta.fill(0);
      this.etaNext.fill(0);
      for (const s of this.sensors) s.lastVal = 0;
    }

    isWall(u, v) {
      const x = Math.max(0, Math.min(this.nx - 1, Math.round(u * this.nx)));
      const y = Math.max(0, Math.min(this.nz - 1, Math.round(v * this.nz)));
      return this.wall[y * this.nx + x] > 0;
    }

    // Lâche une seule goutte brève et démarre l'enregistrement sur l'horloge commune
    dropAndRecord(u, v) {
      this.clearWater();
      this.rebuildWalls();
      const x = Math.max(18, Math.min(this.nx - 19, Math.round(u * this.nx)));
      const y = Math.max(16, Math.min(this.nz - 17, Math.round(v * this.nz)));
      if (this.wall[y * this.nx + x]) return false;

      // Impulsion gaussienne brève centrée (rayon 2.3 cellules)
      const r2 = 2.3 * 2.3;
      for (let yy = Math.max(1, y - 6); yy <= Math.min(this.nz - 2, y + 6); yy++) {
        for (let xx = Math.max(1, x - 6); xx <= Math.min(this.nx - 2, x + 6); xx++) {
          const d2 = (xx - x) ** 2 + (yy - y) ** 2;
          if (d2 > r2 * 4.5) continue;
          const idx = yy * this.nx + xx;
          if (this.wall[idx]) continue;
          const val = 1.65 * Math.exp(-d2 / r2);
          this.eta[idx] += val;
          this.etaPrev[idx] += val * 0.94;
        }
      }

      this.lastDrop = { u: x / this.nx, v: y / this.nz }; // uniquement pour comparaison finale !
      this.userGuess = null;
      this.measuredFocus = null;
      this.focusChimePlayed = false;
      this.recordedSignals = this.sensors.map(() => new Float32Array(this.recDurationSteps));
      this.recordedLength = this.recDurationSteps;
      this.tick = 0;
      this.phase = 'recording';
      return true;
    }

    // Vide la cuve et prépare la réémission inversée (en conservant murs et enregistrements !)
    prepareReplay() {
      if (!this.recordedSignals) return false;
      this.clearWater();
      this.rebuildWalls();
      this.tick = 0;
      this.playSteps = Math.max(40, Math.round(this.recordedLength * this.listenFraction));
      this.phase = 'ready';
      this.measuredFocus = null;
      this.peakTracker = null;
      this.focusChimePlayed = false;
      return true;
    }

    // Lance la réémission physique inversée dans le temps depuis la couronne de capteurs !
    startReplay(silentControl = false) {
      if (!this.recordedSignals) return false;
      this.silentControl = !!silentControl;
      this.prepareReplay();
      this.phase = 'replaying';
      // Calcul de la normalisation énergétique (STRICTEMENT à partir des capteurs actifs !)
      let sumSq = 0, count = 0;
      for (let k = 0; k < this.sensors.length; k++) {
        if (!this.sensors[k].active) continue;
        const sig = this.recordedSignals[k];
        for (let t = 0; t < this.playSteps; t++) {
          sumSq += sig[t] * sig[t];
          count++;
        }
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 1;
      // Facteur de gain borné et indépendant de la position de la goutte
      this._replayGain = rms > 1e-6 ? Math.min(2.4, 0.045 / rms) : 0.0;
      this._startIdx = this.recordedLength - this.playSteps; // on garde la partie finale/utile si raccourci ?
      // Pour raccourcir l'écoute à partir de la goutte : on prend [0 .. playSteps-1]
      // ainsi couper à 35% supprime réellement les échos tardifs des murs !
      this._replayEnd = this.playSteps - 1;
      this.peakTracker = { maxAmp: 0, maxX: this.nx / 2, maxY: this.nz / 2, peakTick: 0, energySum: 0, energyCount: 0 };
      return true;
    }

    setUserGuess(u, v) {
      this.userGuess = { u, v };
    }

    revealResult() {
      this.phase = 'revealed';
      return {
        drop: this.lastDrop,
        focus: this.measuredFocus,
        guess: this.userGuess,
        errFocusCells: (this.lastDrop && this.measuredFocus)
          ? Math.hypot((this.measuredFocus.u - this.lastDrop.u) * this.nx, (this.measuredFocus.v - this.lastDrop.v) * this.nz)
          : null,
        errGuessCells: (this.lastDrop && this.userGuess)
          ? Math.hypot((this.userGuess.u - this.lastDrop.u) * this.nx, (this.userGuess.v - this.lastDrop.v) * this.nz)
          : null
      };
    }

    // Est-on dans la fenêtre de ralenti automatique juste avant/pendant la convergence ?
    isInSlowMoWindow() {
      if (!this.autoSlowMo || this.phase !== 'replaying' || this.playSteps <= 0) return false;
      const p = this.tick / this.playSteps;
      return p >= 0.78 && p <= 1.0;
    }

    stepOnce() {
      const { nx, nz, etaPrev, eta, etaNext, wall, alpha2 } = this;
      const damp = 1.0 - this.damping;

      // 1) Équation des ondes 2D linéaire à murs strictement réfléchissants (Dirichlet η=0 sur obstacles, Neumann sur cadre)
      for (let y = 1; y < nz - 1; y++) {
        const row = y * nx;
        for (let x = 1; x < nx - 1; x++) {
          const i = row + x;
          if (wall[i]) { etaNext[i] = 0; continue; }
          const eC = eta[i];
          const lap = (eta[i - 1] + eta[i + 1] + eta[i - nx] + eta[i + nx] - 4.0 * eC);
          etaNext[i] = (2.0 * eC - etaPrev[i] + alpha2 * lap) * damp;
        }
      }
      // Bords extérieurs réfléchissants (cavité réverbérante !)
      for (let x = 0; x < nx; x++) {
        etaNext[x] = etaNext[x + nx];
        etaNext[(nz - 1) * nx + x] = etaNext[(nz - 2) * nx + x];
      }
      for (let y = 0; y < nz; y++) {
        etaNext[y * nx] = etaNext[y * nx + 1];
        etaNext[y * nx + nx - 1] = etaNext[y * nx + nx - 2];
      }

      // 2) Logique de phase (horloge commune)
      if (this.phase === 'recording') {
        for (let k = 0; k < this.sensors.length; k++) {
          const s = this.sensors[k];
          const v = etaNext[s.y * nx + s.x];
          s.lastVal = v;
          this.recordedSignals[k][this.tick] = v;
        }
        this.tick++;
        if (this.tick >= this.recordedLength) {
          this.prepareReplay();
        }
      } else if (this.phase === 'replaying') {
        // Réémission inversée dans le temps depuis les capteurs actifs (AUCUN accès à lastDrop !)
        const srcIdx = this._replayEnd - this.tick;
        if (srcIdx >= 0 && !this.silentControl) {
          // Fenêtre douce aux extrémités (évite les chocs parasites de début/fin d'enregistrement)
          const fade = Math.min(1, this.tick / 18, srcIdx / 18);
          for (let k = 0; k < this.sensors.length; k++) {
            const s = this.sensors[k];
            if (!s.active) { s.lastVal = 0; continue; }
            const val = this.recordedSignals[k][srcIdx] * this._replayGain * fade;
            s.lastVal = val;
            const idx = s.y * nx + s.x;
            // Source douce monopôle transparente (n'écrase pas les ondes qui passent !)
            etaNext[idx] += val;
          }
        }

        // Mesure honnête du foyer LOIN des capteurs sur la fenêtre finale de convergence
        const progress = this.tick / Math.max(1, this.playSteps);
        if (progress >= 0.72) {
          const marginX = 20, marginY = 18;
          let frameEnergy = 0, frameCnt = 0;
          for (let y = marginY; y < nz - marginY; y += 2) {
            for (let x = marginX; x < nx - marginX; x += 2) {
              const idx = y * nx + x;
              if (wall[idx]) continue;
              const a = Math.abs(etaNext[idx]);
              frameEnergy += a * a;
              frameCnt++;
              if (a > this.peakTracker.maxAmp) {
                this.peakTracker.maxAmp = a;
                this.peakTracker.maxX = x;
                this.peakTracker.maxY = y;
                this.peakTracker.peakTick = this.tick;
              }
            }
          }
          this.peakTracker.energySum += frameEnergy;
          this.peakTracker.energyCount += frameCnt;
        }

        this.tick++;
        if (this.tick >= this.playSteps) {
          const bgRms = this.peakTracker.energyCount > 0
            ? Math.sqrt(this.peakTracker.energySum / this.peakTracker.energyCount)
            : 0.001;
          const maxAmp = this.peakTracker.maxAmp;
          this.measuredFocus = {
            u: this.peakTracker.maxX / nx,
            v: this.peakTracker.maxY / nz,
            amp: maxAmp,
            bgRms,
            pnr: (maxAmp * maxAmp) / Math.max(1e-8, bgRms * bgRms),
            peakTick: this.peakTracker.peakTick
          };
          this.phase = 'revealed';
        }
      }

      // Rotation des buffers
      const old = this.etaPrev;
      this.etaPrev = this.eta;
      this.eta = this.etaNext;
      this.etaNext = old;
      this.time += 0.016;
    }

    // Avance la simulation selon le rythme d'image (ralenti automatique autour du foyer !)
    stepFrame(dt, audio = null) {
      if (this.phase === 'ready') return;
      // temps réel à toute cadence : 150 pas par seconde (40 au ralenti), rattrapés, bornés à 0,3 s de retard
      this._reste = Math.min(45, (this._reste || 0) + dt * (this.isInSlowMoWindow() ? 40 : 150));
      const nSteps = Math.floor(this._reste); this._reste -= nSteps;
      const prevPhase = this.phase;
      for (let i = 0; i < nSteps; i++) this.stepOnce();
      if (prevPhase === 'replaying' && this.phase === 'revealed' && this.measuredFocus && audio && !this.focusChimePlayed) {
        this.focusChimePlayed = true;
        // Son discret proportionnel à la force réelle du foyer mesuré !
        const strength = Math.min(1.0, Math.max(0.05, (this.measuredFocus.pnr - 2.0) / 38.0));
        if (this.measuredFocus.amp > 0.004) {
          audio.triggerFocusChime(strength, (this.measuredFocus.u - 0.5) * 1.4);
        }
      }
    }
  }

  // ── Renderer optique + oscillogrammes des signaux enregistrés ──
  class TimeReversalRenderer {
    constructor(canvas, solver) {
      this.canvas = canvas;
      this.solver = solver;
      this.ctx = canvas.getContext('2d');
      this.off = document.createElement('canvas');
      this.off.width = solver.nx;
      this.off.height = solver.nz;
      this.offCtx = this.off.getContext('2d');
      this.img = this.offCtx.createImageData(solver.nx, solver.nz);
      this.showSignals = false;
      this.gl = null; this.echelle = 1;   // la cuve éclairée (eau-labo-eau.js) ; sans WebGL 2, le dessin 2D
      try { this.gl = root.EAU_LABO_GL ? root.EAU_LABO_GL.goutte(solver) : null; } catch (e) { this.gl = null; }
      this.resize();
    }

    detruire() { if (this.gl) { this.gl.detruire(); this.gl = null; } }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const r = this.canvas.getBoundingClientRect();
      const w = Math.max(2, Math.floor(r.width * dpr));
      const h = Math.max(2, Math.floor(r.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
      }
    }

    getTankRect() {
      const W = this.canvas.width, H = this.canvas.height;
      const asp = this.solver.nx / this.solver.nz;
      let tw = W * 0.94, th = tw / asp;
      if (th > H * 0.78) { th = H * 0.78; tw = th * asp; }
      return { x: (W - tw) * 0.5, y: (H - th) * 0.5 - H * 0.02, w: tw, h: th };
    }

    screenToUV(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      if (this.gl) return this.gl.uv(clientX - r.left, clientY - r.top);
      const dpr = this.canvas.width / Math.max(1, r.width);
      const px = (clientX - r.left) * dpr;
      const py = (clientY - r.top) * dpr;
      const tr = this.getTankRect();
      const u = (px - tr.x) / tr.w;
      const v = (py - tr.y) / tr.h;
      if (u < 0 || u > 1 || v < 0 || v > 1) return null;
      return { u, v };
    }

    render() {
      this.resize();
      const ctx = this.ctx;
      const W = this.canvas.width, H = this.canvas.height;
      const s = this.solver;

      const dpr = this.canvas.width / Math.max(1, this.canvas.getBoundingClientRect().width);
      let tr = this.getTankRect(), ou = (u, v) => ({ x: tr.x + u * tr.w, y: tr.y + v * tr.h });
      if (this.gl) {
        const t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000, dt = this._t ? t - this._t : 0.016; this._t = t;
        if (!this.gl.dessiner(W / dpr, H / dpr, this.echelle, dt)) return;   // contexte perdu : la dernière image reste
        ctx.imageSmoothingQuality = 'high'; ctx.drawImage(this.gl.cv, 0, 0, W, H);
        ou = (u, v) => { const e = this.gl.ecranUV(u, v); return { x: e.px * dpr, y: e.py * dpr }; };
        const c0 = [ou(0, 0), ou(1, 0), ou(0, 1), ou(1, 1)], xs = c0.map((p) => p.x), ys = c0.map((p) => p.y);
        tr = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
        this._capteurs(ctx, dpr);
      } else this._dessin2D(ctx, W, H, tr);

      // Devinette utilisateur (pendant le replay ou après révélation)
      if (s.userGuess) {
        const gx = ou(s.userGuess.u, s.userGuess.v).x;
        const gy = ou(s.userGuess.u, s.userGuess.v).y;
        ctx.strokeStyle = 'rgba(145, 235, 255, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(gx, gy, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx - 15, gy); ctx.lineTo(gx + 15, gy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx, gy - 15); ctx.lineTo(gx, gy + 15); ctx.stroke();
      }

      // Révélation sobre (point initial + foyer mesuré — halo sombre lisible, AUCUN flash plein écran !)
      if (s.phase === 'revealed') {
        const tag = (txt, x, y, col) => {
          ctx.font = '600 12.5px \'Voyages Sans\', system-ui, sans-serif';
          const tw = ctx.measureText(txt).width;
          if (x + tw + 10 > W) x = Math.max(10, x - tw - 44);   // près du bord droit : l'étiquette passe de l'autre côté
          ctx.fillStyle = 'rgba(8, 18, 26, 0.80)';
          ctx.beginPath(); ctx.roundRect(x - 6, y - 14, tw + 12, 20, 6); ctx.fill();
          ctx.fillStyle = col;
          ctx.fillText(txt, x, y);
        };
        if (s.lastDrop) {
          const dx = ou(s.lastDrop.u, s.lastDrop.v).x;
          const dy = ou(s.lastDrop.u, s.lastDrop.v).y;
          ctx.strokeStyle = 'rgba(255, 222, 128, 0.95)';
          ctx.setLineDash([5, 4]); ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(dx, dy, 16, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          tag('Goutte initiale', dx + 22, dy - 6, '#ffde80');
        }
        if (s.measuredFocus && s.measuredFocus.amp > 0.005) {
          const fx = ou(s.measuredFocus.u, s.measuredFocus.v).x;
          const fy = ou(s.measuredFocus.u, s.measuredFocus.v).y;
          ctx.strokeStyle = '#ff8b66';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(fx, fy, 10, 0, Math.PI * 2); ctx.stroke();
          tag(`Foyer mesuré (contraste ${s.measuredFocus.pnr.toFixed(1).replace('.', ',')})`, fx + 22, fy + 18, '#ffb59e');
        }
      }

      // Affichage facultatif des signaux signés enregistrés (horloge commune !)
      if (this.showSignals && s.recordedSignals) {
        this._drawSignalsPanel(ctx, tr);
      }

      // Petite pastille d'état en haut à gauche
      ctx.save();
      const statusText = {
        idle: 'Touche la cuve pour laisser tomber une goutte',
        recording: `Écoute en cours… ${s.tick}/${s.recordedLength}`,
        ready: 'Cuve vidée. Prête à rejouer à l’envers.',
        replaying: `Retournement temporel ${s.isInSlowMoWindow() ? '(ralenti !)' : ''} · ${s.tick}/${s.playSteps}`,
        revealed: s.silentControl
          ? 'Essai témoin : la cuve est restée calme'
          : (s.measuredFocus ? `Révélé — contraste du foyer : ${s.measuredFocus.pnr.toFixed(1).replace('.', ',')}` : 'Terminé')
      }[s.phase];
      ctx.font = '600 13px \'Voyages Sans\', system-ui, sans-serif';
      const tw = ctx.measureText(statusText).width;
      ctx.fillStyle = 'rgba(10, 22, 30, 0.78)';
      ctx.beginPath(); ctx.roundRect(14, 62, Math.min(W - 28, tw + 24), 30, 9); ctx.fill();
      ctx.fillStyle = '#e5f6fa';
      ctx.fillText(statusText, 26, 82);
      ctx.restore();
    }

    // les 24 capteurs-émetteurs : des perles de verre sur une tige de laiton, qui luisent selon leur signal (ambre : crête, bleu : creux)
    _capteurs(ctx, dpr) {
      const s = this.solver;
      ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const c of s.sensors) {
        const p = this.gl.ecranUV(c.x / s.nx, c.y / s.nz, 0.03), b = this.gl.ecranUV(c.x / s.nx, c.y / s.nz, -0.02); if (!p || !b) continue;
        const R = Math.max(3, 0.0125 * p.e), n = c.active ? Math.min(1, Math.abs(c.lastVal) * (s.phase === 'replaying' ? 9 : 5)) : 0, t = c.lastVal >= 0 ? '255,186,92' : '96,206,255';
        ctx.fillStyle = 'rgba(2,14,20,0.35)'; ctx.beginPath(); ctx.ellipse(b.px + R * 1.2, b.py + R * 0.9, R * 1.25, R * 0.8, 0.5, 0, Math.PI * 2); ctx.fill();
        if (n > 0.02) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p.px, p.py, 0, p.px, p.py, R * 6); g.addColorStop(0, 'rgba(' + t + ',' + (0.55 * n).toFixed(3) + ')'); g.addColorStop(0.35, 'rgba(' + t + ',' + (0.16 * n).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + t + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.px, p.py, R * 6, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        const l = ctx.createLinearGradient(p.px - R, p.py - R, p.px + R, p.py + R); l.addColorStop(0, '#f3d79a'); l.addColorStop(0.45, '#a97c38'); l.addColorStop(1, '#3c2a12');
        ctx.fillStyle = l; ctx.beginPath(); ctx.arc(p.px, p.py, R, 0, Math.PI * 2); ctx.fill();
        const v = ctx.createRadialGradient(p.px - R * 0.25, p.py - R * 0.3, 0, p.px, p.py, R * 0.72);
        if (!c.active) { v.addColorStop(0, '#4a565d'); v.addColorStop(1, '#141b20'); } else { v.addColorStop(0, 'rgba(255,255,255,' + (0.55 + 0.45 * n).toFixed(2) + ')'); v.addColorStop(0.35, 'rgba(' + t + ',' + (0.55 + 0.45 * n).toFixed(2) + ')'); v.addColorStop(1, 'rgba(' + (n > 0.15 ? t : '28,56,66') + ',0.95)'); }
        ctx.fillStyle = v; ctx.beginPath(); ctx.arc(p.px, p.py, R * 0.70, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // le dessin sans WebGL 2
    _dessin2D(ctx, W, H, tr) {
      const s = this.solver;
      // Table sombre optique satinée
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, W * 0.05, W * 0.5, H * 0.5, Math.max(W, H) * 0.7);
      bg.addColorStop(0, '#13222b');
      bg.addColorStop(1, '#070e13');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Remplissage champ d'onde rétroéclairé — compression tanh() douce : AUCUNE saturation ni flash !
      const data = this.img.data;
      const { nx, nz, eta, wall } = s;
      const kGain = s.phase === 'replaying' || s.phase === 'revealed' ? 3.1 : 2.6;
      for (let y = 0; y < nz; y++) {
        const yU = Math.max(0, y - 1), yD = Math.min(nz - 1, y + 1);
        const row = y * nx;
        for (let x = 0; x < nx; x++) {
          const xL = Math.max(0, x - 1), xR = Math.min(nx - 1, x + 1);
          const i = row + x;
          const o = i * 4;
          if (wall[i]) {
            data[o] = 178; data[o + 1] = 158; data[o + 2] = 122; data[o + 3] = 255;
            continue;
          }
          const e = eta[i];
          const gx = (eta[row + xR] - eta[row + xL]);
          const gy = (eta[yD * nx + x] - eta[yU * nx + x]);
          // Compression tanh -> toutes les fines rides restent nettes même quand le pic monte à 1.1 !
          const val = Math.tanh(e * kGain + (gy - gx) * 0.9);
          if (val >= 0) {
            const k = val;
            data[o]     = Math.round(16 + k * 92 + Math.pow(k, 3.0) * 142);
            data[o + 1] = Math.round(48 + k * 148 + Math.pow(k, 3.0) * 44);
            data[o + 2] = Math.round(70 + k * 145 - Math.pow(k, 3.5) * 48);
          } else {
            const k = -val;
            data[o]     = Math.round(16 - k * 13);
            data[o + 1] = Math.round(48 - k * 34);
            data[o + 2] = Math.round(70 - k * 42);
          }
          data[o + 3] = 255;
        }
      }
      this.offCtx.putImageData(this.img, 0, 0);

      // Cadre en verre optique chanfreiné
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#09151c';
      ctx.fillRect(tr.x - 4, tr.y - 4, tr.w + 8, tr.h + 8);
      ctx.restore();

      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.off, tr.x, tr.y, tr.w, tr.h);

      // Fin quadrillage de laboratoire
      ctx.strokeStyle = 'rgba(180, 232, 240, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 1; gx < 16; gx++) {
        const px = tr.x + (gx / 16) * tr.w;
        ctx.beginPath(); ctx.moveTo(px, tr.y); ctx.lineTo(px, tr.y + tr.h); ctx.stroke();
      }
      for (let gy = 1; gy < 12; gy++) {
        const py = tr.y + (gy / 12) * tr.h;
        ctx.beginPath(); ctx.moveTo(tr.x, py); ctx.lineTo(tr.x + tr.w, py); ctx.stroke();
      }

      // Bordure verre
      ctx.strokeStyle = 'rgba(180, 224, 235, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tr.x, tr.y, tr.w, tr.h);

      // Couronne des 24 capteurs-émetteurs (s'illuminent doucement selon leur signal local !)
      for (let k = 0; k < s.sensors.length; k++) {
        const sr = s.sensors[k];
        const px = tr.x + (sr.x / nx) * tr.w;
        const py = tr.y + (sr.y / nz) * tr.h;
        const lvl = Math.min(1, Math.abs(sr.lastVal) * 6.0);
        if (!sr.active) {
          ctx.strokeStyle = 'rgba(140,155,165,0.28)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.stroke();
          continue;
        }
        ctx.fillStyle = sr.lastVal >= 0
          ? `rgba(255, 210, 108, ${0.42 + lvl * 0.58})`
          : `rgba(98, 228, 255, ${0.42 + lvl * 0.58})`;
        ctx.beginPath(); ctx.arc(px, py, 4.5 + lvl * 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

    }

    _drawSignalsPanel(ctx, tr) {
      const s = this.solver;
      const pw = Math.min(340, tr.w * 0.46), ph = Math.min(180, tr.h * 0.44);
      const px = tr.x + 14, py = tr.y + tr.h - ph - 14;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 18, 26, 0.88)';
      ctx.strokeStyle = 'rgba(140, 215, 232, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cdecf5'; ctx.font = '600 12px \'Voyages Sans\', system-ui, sans-serif';
      ctx.fillText('Signaux signés (horloge commune — 8 capteurs représentés)', px + 10, py + 15);
      const rows = 8;
      for (let r = 0; r < rows; r++) {
        const k = r * 3;
        const sig = s.recordedSignals[k];
        if (!sig) continue;
        const active = s.sensors[k].active;
        const ry = py + 28 + (r / rows) * (ph - 36);
        const midY = ry + 6;
        ctx.strokeStyle = active ? 'rgba(105, 230, 255, 0.85)' : 'rgba(150, 160, 170, 0.25)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        const stepX = Math.max(1, Math.floor(s.recordedLength / (pw - 24)));
        for (let t = 0; t < s.recordedLength; t += stepX) {
          const sx = px + 12 + (t / s.recordedLength) * (pw - 24);
          const sy = midY - Math.max(-6, Math.min(6, sig[t] * 18));
          if (t === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      // Curseur de lecture / réémission inversée
      if (s.phase === 'replaying') {
        const curT = s._replayEnd - s.tick;
        const cx = px + 12 + (curT / s.recordedLength) * (pw - 24);
        ctx.strokeStyle = '#ffcb6b'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(cx, py + 22); ctx.lineTo(cx, py + ph - 8); ctx.stroke();
      }
      ctx.restore();
    }
  }

  root.TimeReversalSolver = TimeReversalSolver;
  root.TimeReversalRenderer = TimeReversalRenderer;
})(typeof globalThis !== 'undefined' ? globalThis : window);
