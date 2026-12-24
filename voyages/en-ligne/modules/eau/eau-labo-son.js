/*
 * « L'Eau » — Synthèse sonore spatialisée Web Audio API (100 % hors ligne)
 *
 * Voix physiques par scène :
 * 1) Bassin maritime : déferlement grave, chuintement d'écume, roulement des galets (muet au repos).
 * 2) Mare au soleil : « plic » de gouttes (résonance bulle de Minnaert), pluie feutrée sur feuilles,
 *    gobages d'aspiration des koïs, discret frémissement de brise.
 * 3) Cuve à ondes : sonde acoustique optionnelle dont l'amplitude suit la valeur efficace (RMS)
 *    locale — presque silencieuse sur un nœud, claire sur un ventre !
 */
(function (root) {
  'use strict';

  class SurfAudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.initialized = false;
      this.scene = 'ocean'; // 'ocean' | 'pond' | 'tank' | 'reversal' | 'piano' | 'cross'
      this.masterGain = null;
      this.compressor = null;
      this.oceanBus = null;
      this.pondBus = null;
      this.tankBus = null;
      this.reversalBus = null;
      this.pianoBus = null;
      this._activePianoVoices = 0;
      this._maxPianoVoices = 8;

      // Océan
      this.breakGain = null;
      this.breakFilter = null;
      this.breakPan = null;
      this.swashGain = null;
      this.swashFilter = null;
      this.swashPan = null;
      this.pebbleGain = null;
      this.pebbleFilter = null;
      this.pebblePan = null;
      this._pebbleTimer = 0;

      // Mare
      this.rainGain = null;
      this.rainFilter = null;
      this.leafRainGain = null;
      this.leafRainFilter = null;
      this.lastDropSnd = 0;

      // Cuve à ondes (sonde)
      this.probeOsc = null;
      this.probeGain = null;
      this.probeEnabled = false;
    }

    _ensureInit() {
      if (this.initialized) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC({ latencyHint: 0.1 });
        // un arrêt non voulu : on relance
        this.ctx.addEventListener('statechange', () => { if (this.enabled && !document.hidden && this.ctx.state !== 'running' && this.ctx.state !== 'closed') setTimeout(() => { if (this.enabled && !document.hidden) this.ctx.resume().catch(() => {}); }, 250); });
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.0;
        // Limiteur / compresseur doux anti-écrêtage pour protéger l'écoute tablette
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.oceanBus = this.ctx.createGain();
        this.pondBus = this.ctx.createGain();
        this.tankBus = this.ctx.createGain();
        this.reversalBus = this.ctx.createGain();
        this.pianoBus = this.ctx.createGain();
        this.oceanBus.gain.value = this.scene === 'ocean' ? 1 : 0;
        this.pondBus.gain.value = this.scene === 'pond' ? 1 : 0;
        this.tankBus.gain.value = this.scene === 'tank' ? 1 : 0;
        this.reversalBus.gain.value = this.scene === 'reversal' ? 1 : 0;
        this.pianoBus.gain.value = (this.scene === 'piano' || this.scene === 'cross') ? 1 : 0;
        this.oceanBus.connect(this.masterGain);
        this.pondBus.connect(this.masterGain);
        this.tankBus.connect(this.masterGain);
        this.reversalBus.connect(this.masterGain);
        this.pianoBus.connect(this.masterGain);

        const sr = this.ctx.sampleRate;
        const len = sr * 3;
        const pinkBuf = this.ctx.createBuffer(1, len, sr);
        const pink = pinkBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        }
        const whiteBuf = this.ctx.createBuffer(1, len, sr);
        const white = whiteBuf.getChannelData(0);
        for (let i = 0; i < len; i++) white[i] = (Math.random() * 2 - 1) * 0.28;

        const makePan = () => (this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null);

        // ── Bus Océan ──
        const srcBreak = this.ctx.createBufferSource();
        srcBreak.buffer = pinkBuf; srcBreak.loop = true;
        this.breakFilter = this.ctx.createBiquadFilter();
        this.breakFilter.type = 'lowpass'; this.breakFilter.frequency.value = 260; this.breakFilter.Q.value = 0.7;
        this.breakGain = this.ctx.createGain(); this.breakGain.gain.value = 0;
        this.breakPan = makePan();
        srcBreak.connect(this.breakFilter); this.breakFilter.connect(this.breakGain);
        if (this.breakPan) { this.breakGain.connect(this.breakPan); this.breakPan.connect(this.oceanBus); }
        else { this.breakGain.connect(this.oceanBus); }
        srcBreak.start();

        const srcSwash = this.ctx.createBufferSource();
        srcSwash.buffer = pinkBuf; srcSwash.loop = true;
        this.swashFilter = this.ctx.createBiquadFilter();
        this.swashFilter.type = 'bandpass'; this.swashFilter.frequency.value = 1850; this.swashFilter.Q.value = 0.55;
        this.swashGain = this.ctx.createGain(); this.swashGain.gain.value = 0;
        this.swashPan = makePan();
        srcSwash.connect(this.swashFilter); this.swashFilter.connect(this.swashGain);
        if (this.swashPan) { this.swashGain.connect(this.swashPan); this.swashPan.connect(this.oceanBus); }
        else { this.swashGain.connect(this.oceanBus); }
        srcSwash.start();

        const srcPeb = this.ctx.createBufferSource();
        srcPeb.buffer = whiteBuf; srcPeb.loop = true;
        this.pebbleFilter = this.ctx.createBiquadFilter();
        this.pebbleFilter.type = 'bandpass'; this.pebbleFilter.frequency.value = 2900; this.pebbleFilter.Q.value = 2.4;
        this.pebbleGain = this.ctx.createGain(); this.pebbleGain.gain.value = 0;
        this.pebblePan = makePan();
        srcPeb.connect(this.pebbleFilter); this.pebbleFilter.connect(this.pebbleGain);
        if (this.pebblePan) { this.pebbleGain.connect(this.pebblePan); this.pebblePan.connect(this.oceanBus); }
        else { this.pebbleGain.connect(this.oceanBus); }
        srcPeb.start();

        // ── Bus Mare (pluie diffuse eau + crépitement mat sur feuilles de nénuphar) ──
        const srcRain = this.ctx.createBufferSource();
        srcRain.buffer = pinkBuf; srcRain.loop = true;
        this.rainFilter = this.ctx.createBiquadFilter();
        this.rainFilter.type = 'bandpass'; this.rainFilter.frequency.value = 1450; this.rainFilter.Q.value = 0.45;
        this.rainGain = this.ctx.createGain(); this.rainGain.gain.value = 0;
        srcRain.connect(this.rainFilter); this.rainFilter.connect(this.rainGain); this.rainGain.connect(this.pondBus);
        srcRain.start();

        const srcLeaf = this.ctx.createBufferSource();
        srcLeaf.buffer = whiteBuf; srcLeaf.loop = true;
        this.leafRainFilter = this.ctx.createBiquadFilter();
        this.leafRainFilter.type = 'bandpass'; this.leafRainFilter.frequency.value = 3400; this.leafRainFilter.Q.value = 1.6;
        this.leafRainGain = this.ctx.createGain(); this.leafRainGain.gain.value = 0;
        srcLeaf.connect(this.leafRainFilter); this.leafRainFilter.connect(this.leafRainGain); this.leafRainGain.connect(this.pondBus);
        srcLeaf.start();

        // ── Bus Cuve à ondes (sonde nodale) ──
        this.probeOsc = this.ctx.createOscillator();
        this.probeOsc.type = 'sine';
        this.probeOsc.frequency.value = 320;
        this.probeGain = this.ctx.createGain();
        this.probeGain.gain.value = 0.0;
        this.probeOsc.connect(this.probeGain);
        this.probeGain.connect(this.tankBus);
        this.probeOsc.start();

        this.initialized = true;
        return true;
      } catch (e) {
        console.warn('Audio indisponible:', e);
        return false;
      }
    }

    setScene(name) {
      this.scene = name;
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      this.oceanBus.gain.setTargetAtTime(name === 'ocean' ? 1 : 0, now, 0.14);
      this.pondBus.gain.setTargetAtTime(name === 'pond' ? 1 : 0, now, 0.14);
      this.tankBus.gain.setTargetAtTime(name === 'tank' ? 1 : 0, now, 0.14);
      this.reversalBus.gain.setTargetAtTime(name === 'reversal' ? 1 : 0, now, 0.14);
      this.pianoBus.gain.setTargetAtTime((name === 'piano' || name === 'cross') ? 1 : 0, now, 0.14);
    }

    setProbeEnabled(on) {
      this.probeEnabled = !!on;
      if (!on && this.initialized && this.probeGain) {
        this.probeGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
    }

    async setEnabled(on) {
      this.enabled = !!on;
      if (this.enabled) {
        if (!this._ensureInit()) {
          this.enabled = false;
          return false;
        }
        if (this.ctx.state === 'suspended') {
          try { await this.ctx.resume(); } catch (_) {}
        }
        this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.12);
      } else if (this.initialized) {
        this.masterGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.12);
      }
      return this.enabled;
    }

    update(solver, dt, cameraYaw = 0) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      if (this.scene !== 'ocean') return;
      const now = this.ctx.currentTime;

      const breakLevel = Math.min(1.0, Math.sqrt(Math.max(0, solver.totalBreakEnergy) * 0.18));
      const swashLevel = Math.min(1.0, Math.sqrt(Math.max(0, solver.swashEnergy) * 0.055));
      const recedeLevel = Math.min(1.0, Math.sqrt(Math.max(0, solver.recedePebbleEnergy) * 0.045));

      const gBreak = breakLevel < 0.015 ? 0.0 : breakLevel * 0.65;
      const gSwash = swashLevel < 0.015 ? 0.0 : swashLevel * 0.34;
      const gPebble = recedeLevel < 0.025 ? 0.0 : recedeLevel * 0.24;

      const cosY = Math.cos(cameraYaw);
      const clampPan = (v) => Math.max(-0.85, Math.min(0.85, v * cosY));

      this.breakGain.gain.setTargetAtTime(gBreak, now, 0.14);
      this.breakFilter.frequency.setTargetAtTime(180 + breakLevel * 480, now, 0.18);
      if (this.breakPan) this.breakPan.pan.setTargetAtTime(clampPan(solver.breakCentroidX), now, 0.2);

      this.swashGain.gain.setTargetAtTime(gSwash, now, 0.12);
      this.swashFilter.frequency.setTargetAtTime(1150 + swashLevel * 2200, now, 0.16);
      if (this.swashPan) this.swashPan.pan.setTargetAtTime(clampPan(solver.swashCentroidX), now, 0.2);

      this._pebbleTimer += dt;
      const rattle = gPebble > 0.01 ? (0.45 + 0.55 * Math.sin(this._pebbleTimer * 29.0) * Math.sin(this._pebbleTimer * 13.7)) : 0;
      const pebbleInst = Math.max(0, gPebble * (0.65 + 0.35 * Math.abs(rattle)));
      this.pebbleGain.gain.setTargetAtTime(pebbleInst, now, 0.07);
      this.pebbleFilter.frequency.setTargetAtTime(2200 + Math.abs(rattle) * 2600, now, 0.08);
      if (this.pebblePan) this.pebblePan.pan.setTargetAtTime(clampPan(solver.recedeCentroidX), now, 0.18);
    }

    // ── Voix Mare : ambiance pluie/brise ──
    updatePond(rainIntensity, windIntensity, onLeafFraction = 0.28) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      if (this.scene !== 'pond') return;
      const now = this.ctx.currentTime;
      const r = Math.max(0, Math.min(1, rainIntensity));
      const w = Math.max(0, Math.min(1, windIntensity));
      const gWater = r < 0.03 ? w * 0.025 : r * 0.28 + w * 0.02;
      const gLeaf = r < 0.08 ? 0 : r * onLeafFraction * 0.36;
      this.rainGain.gain.setTargetAtTime(gWater, now, 0.18);
      this.rainFilter.frequency.setTargetAtTime(900 + r * 1400 + w * 500, now, 0.22);
      this.leafRainGain.gain.setTargetAtTime(gLeaf, now, 0.15);
      this.leafRainFilter.frequency.setTargetAtTime(2600 + r * 1600, now, 0.18);
    }

    // ── « Plic » de goutte d'eau (balayage ascendant inspiré de la résonance de Minnaert) ──
    triggerDrop(size = 0.5, panX = 0, onLeaf = false) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - this.lastDropSnd < 0.032) return;
      this.lastDropSnd = now;

      const s = Math.max(0.15, Math.min(1.4, size));
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = Math.max(-0.85, Math.min(0.85, panX));
        pan.connect(this.pondBus);
      }
      const dest = pan || this.pondBus;

      if (onLeaf) {
        // Impact mat et souple sur feuille de nénuphar
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const f0 = 320 + (1 - Math.min(1, s)) * 280;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.45, now + 0.065);
        g.gain.setValueAtTime(0.09 * Math.min(1, s), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(g); g.connect(dest);
        osc.start(now); osc.stop(now + 0.085);
      } else {
        // Résonance de bulle d'air : fréquence inversement proportionnelle au rayon !
        const fStart = Math.max(280, Math.min(1850, 980 / (0.45 + s * 0.72) + (Math.random() - 0.5) * 140));
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(fStart, now);
        osc.frequency.exponentialRampToValueAtTime(fStart * 2.15, now + 0.085);
        const amp = Math.min(0.16, 0.055 + s * 0.075);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        osc.connect(g); g.connect(dest);
        osc.start(now); osc.stop(now + 0.14);
      }
    }

    // ── Gobage d'aspiration d'une carpe koï ──
    triggerGulp(panX = 0) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = Math.max(-0.8, Math.min(0.8, panX)); pan.connect(this.pondBus); }
      const dest = pan || this.pondBus;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.15);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      osc.connect(g); g.connect(dest);
      osc.start(now); osc.stop(now + 0.18);
    }

    // ── Sonde acoustique de la Cuve à Ondes (muette sur un nœud, claire sur un ventre !) ──
    updateTankProbe(rmsLevel, freqHz = 2.5) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (this.scene !== 'tank' || !this.probeEnabled) {
        this.probeGain.gain.setTargetAtTime(0, now, 0.05);
        return;
      }
      const amp = Math.min(0.18, Math.max(0.0, (rmsLevel - 0.015) * 0.48));
      const pitch = 190 + Math.min(5, Math.max(0.5, freqHz)) * 46;
      this.probeOsc.frequency.setTargetAtTime(pitch, now, 0.04);
      this.probeGain.gain.setTargetAtTime(amp, now, 0.04);
    }

    triggerSplash(intensity = 0.5) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190 + intensity * 120, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.16);
      gain.gain.setValueAtTime(0.06 * Math.min(1, intensity), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.oceanBus);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // ── Piano des Marées : synthèse feutrée / marimba chaleureux, polyphonie bornée (≤ 8 voix) ──
    triggerPianoNote(freqHz, velocity = 0.6, pan = 0.0) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      if (this._activePianoVoices >= this._maxPianoVoices) return;
      const now = this.ctx.currentTime;
      const vel = Math.max(0.08, Math.min(1.0, velocity));
      this._activePianoVoices++;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.16 * vel, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 1.45 + vel * 0.6);

      const lpf = this.ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(900 + vel * 1800, now);
      lpf.frequency.exponentialRampToValueAtTime(340 + freqHz * 0.8, now + 1.1);

      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

      // Fondamental + 2e harmonique feutrée + 3e très douce (effet piano feutré / marimba d'eau)
      const o1 = this.ctx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(freqHz, now);
      const o2 = this.ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freqHz * 2.0, now);
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.24 * vel;
      const o3 = this.ctx.createOscillator();
      o3.type = 'sine';
      o3.frequency.setValueAtTime(freqHz * 3.98, now); // légère inharmonicité façon lamelle / verre
      const g3 = this.ctx.createGain();
      g3.gain.value = 0.05 * vel;

      o1.connect(lpf);
      o2.connect(g2); g2.connect(lpf);
      o3.connect(g3); g3.connect(lpf);
      lpf.connect(env);
      if (panner) { env.connect(panner); panner.connect(this.pianoBus); }
      else env.connect(this.pianoBus);

      const endT = now + 2.1;
      o1.start(now); o2.start(now); o3.start(now);
      o1.stop(endT); o2.stop(endT); o3.stop(endT);
      o1.onended = () => { this._activePianoVoices = Math.max(0, this._activePianoVoices - 1); };
    }

    // ── La Goutte Retrouvée : son discret proportionnel à la force réelle du foyer mesuré ──
    triggerFocusChime(strength = 0.5, pan = 0.0) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const s = Math.max(0.05, Math.min(1.0, strength));
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440 + s * 180, now);
      osc.frequency.exponentialRampToValueAtTime(360 + s * 140, now + 0.7);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime((440 + s * 180) * 1.5, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11 * s, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) { panner.pan.value = Math.max(-0.85, Math.min(0.85, pan)); }
      osc.connect(g); osc2.connect(g);
      if (panner) { g.connect(panner); panner.connect(this.reversalBus); } else g.connect(this.reversalBus);
      osc.start(now); osc2.start(now);
      osc.stop(now + 1.0); osc2.stop(now + 1.0);
    }

    // Léger clic capteur lorsque la goutte est enregistrée ou réémise
    triggerSensorTick(pan = 0, strength = 0.4) {
      if (!this.initialized || !this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760 + Math.abs(pan) * 280, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.045);
      g.gain.setValueAtTime(0.032 * Math.min(1, strength), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(g); g.connect(this.reversalBus);
      osc.start(now); osc.stop(now + 0.055);
    }
  }

  root.SurfAudioEngine = SurfAudioEngine;
})(typeof globalThis !== 'undefined' ? globalThis : window);
