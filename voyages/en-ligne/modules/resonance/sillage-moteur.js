/* Sillage — moteur audio : lecture (démo, fichier, micro, clavier), sept analyseurs Web Audio, mesures en direct à 30 Hz
   (sonie K, attaques, tempo, hauteur, stéréo, états du son), historique circulaire lu par les visions.
   Option `audio` { contexte, entree } : si elle est fournie (par Résonance), le moteur s'accroche à ce contexte
   et à ce nœud au lieu de créer le sien et de jouer lui-même les sons. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const {
    BANDES_SPECTRE,
    BANDES_STEREO,
    ECHELLE_MFCC,
    HISTORIQUE_PAR_SECONDE,
    HISTORIQUE_TAILLE,
    borner,
    frequenceDeBande,
    versDb,
  } = interne;
  // depuis sillage-analyse.js
  const { COULEURS_ETATS, indexImage } = interne;
  // depuis sillage-demos.js
  const { synthDemo, trouverDemo } = interne;

  class MoteurAudio {
    // options.audio = { contexte, entree } : contexte et nœud d'entrée fournis par l'hôte (Résonance)
    constructor(f, l, options = {}) {
      this.onState = f;
      this.onEvent = l;
      this.audioExterne = options.audio ?? null;
    }
    onState;
    onEvent;
    ctx = null;
    input = null;
    analyser = null;
    rawAnalyser = null;
    leftAnalyser = null;
    rightAnalyser = null;
    midAnalyser = null;
    sideAnalyser = null;
    kAnalyser = null;
    master = null;
    buffer = null;
    analysis = null;
    source = null;
    micStream = null;
    micSource = null;
    micStartedAt = 0;
    token = 0;
    offset = 0;
    startedAt = 0;
    timer = null;
    volumeValue = 0.86;
    freqDb = new Float32Array(1024);
    rawDb = new Float32Array(512);
    prevRaw = new Float32Array(512);
    midDb = new Float32Array(1024);
    sideDb = new Float32Array(1024);
    kWave = new Float32Array(2048);
    waveL = new Float32Array(2048);
    waveR = new Float32Array(2048);
    waveMono = new Float32Array(2048);
    mfccBuf = new Float32Array(1024);
    freq = new Float32Array(1024);
    midBands = new Float32Array(BANDES_STEREO);
    sideBands = new Float32Array(BANDES_STEREO);
    mfcc = new Float32Array(12);
    // hauteur (méthode de McLeod) et MFCC : ceux de la brique commune ANALYSE_SON (briques/son/analyse-son.js)
    pitchDetector = (() => {
      const f = window.ANALYSE_SON ? window.ANALYSE_SON.creerHauteur(2048) : null;
      return { findPitch: (x, fe) => (f ? f(x, fe) : [0, 0]) };
    })();
    mfccCalcul = null;
    mfccFrequence = 0;
    smoothSpectrum = new Float32Array(BANDES_SPECTRE);
    fluxRecent = [];
    lastOnsetAt = -10;
    lastPeakAt = -10;
    momentaryMs = 1e-9;
    shortMs = 1e-9;
    floorDb = -60;
    localMax = [];
    pauseStart = -1;
    pauseDepth = 0;
    pauseKind = "silence";
    lastSampleTime = 0;
    lastHistoryWall = 0;
    lastStateWindow = -1;
    windowAcc = {
      n: 0,
      db: 0,
      flat: 0,
      cent: 0,
      harm: 0,
      low: 0,
      mfcc: new Array(12).fill(0),
    };
    featStats = {
      n: 0,
      mean: new Array(18).fill(0),
      m2: new Array(18).fill(0),
    };
    liveStates = [];
    liveTrail = [];
    liveTransitions = new Map();
    classSmooth = {
      Voix: 0.2,
      Musique: 0.2,
      Impacts: 0.2,
      Ambiance: 0.2,
      Silence: 0.2,
    };
    heardSeconds = 0;
    stats = {
      pitched: 0,
      active: 0,
      flat: 0,
      crest: 0,
      glide: 0,
      lastPitch: 0,
    };
    onsets = [];
    pauses = [];
    liveEvents = [];
    beat = {
      bpm: null,
      period: 0.5,
      confidence: 0,
      ref: 0,
      source: "aucune",
    };
    frame = this.emptyFrame();
    state = {
      status: "idle",
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 0.86,
      contextState: "closed",
    };
    history = {
      max: HISTORIQUE_TAILLE,
      count: 0,
      head: 0,
      time: new Float32Array(HISTORIQUE_TAILLE),
      levels: new Float32Array(HISTORIQUE_TAILLE),
      peaksLeft: new Float32Array(HISTORIQUE_TAILLE),
      peaksRight: new Float32Array(HISTORIQUE_TAILLE),
      low: new Float32Array(HISTORIQUE_TAILLE),
      mid: new Float32Array(HISTORIQUE_TAILLE),
      high: new Float32Array(HISTORIQUE_TAILLE),
      width: new Float32Array(HISTORIQUE_TAILLE),
      flux: new Float32Array(HISTORIQUE_TAILLE),
      centroid: new Float32Array(HISTORIQUE_TAILLE),
      flatness: new Float32Array(HISTORIQUE_TAILLE),
      pitch: new Float32Array(HISTORIQUE_TAILLE),
      roughness: new Float32Array(HISTORIQUE_TAILLE),
      loudness: new Float32Array(HISTORIQUE_TAILLE),
      spectra: new Float32Array(HISTORIQUE_TAILLE * BANDES_SPECTRE),
      chroma: new Float32Array(HISTORIQUE_TAILLE * 12),
    };
    revision = 0;
    emptyFrame() {
      return {
        rms: 0,
        rmsL: 0,
        rmsR: 0,
        peakL: 0,
        peakR: 0,
        freq: this.freq ?? new Float32Array(1024),
        waveL: new Float32Array(2048),
        waveR: new Float32Array(2048),
        low: 0,
        mid: 0,
        high: 0,
        centroid: 0,
        nyquist: 24000,
        sampleRate: 48000,
        flatness: 0,
        width: 0,
        correlation: 1,
        zcr: 0,
        pitch: null,
        pitchConfidence: 0,
        onset: 0,
        silence: true,
        midBands: new Float32Array(BANDES_STEREO),
        sideBands: new Float32Array(BANDES_STEREO),
        momentary: -70,
        shortTerm: -70,
        roughness: 0,
        mfcc: new Float32Array(12),
        time: 0,
      };
    }
    ensureContext() {
      if (this.ctx) {
        return this.ctx;
      }
      const f = window.AudioContext ?? window.webkitAudioContext;
      const l =
        this.audioExterne?.contexte ??
        new f({
          latencyHint: 0.08,
        });
      this.ctx = l;
      const s = l.createGain();
      s.channelCount = 2;
      s.channelCountMode = "explicit";
      this.input = s;
      const m = (g, y) => {
        const E = l.createAnalyser();
        E.fftSize = g;
        E.smoothingTimeConstant = y;
        E.minDecibels = -100;
        E.maxDecibels = -10;
        return E;
      };
      this.analyser = m(2048, 0.6);
      this.rawAnalyser = m(1024, 0);
      this.leftAnalyser = m(2048, 0);
      this.rightAnalyser = m(2048, 0);
      this.midAnalyser = m(2048, 0.55);
      this.sideAnalyser = m(2048, 0.55);
      this.kAnalyser = m(2048, 0);
      this.master = l.createGain();
      this.master.gain.value = this.volumeValue;
      s.connect(this.analyser);
      s.connect(this.rawAnalyser);
      const r = l.createChannelSplitter(2);
      s.connect(r);
      r.connect(this.leftAnalyser, 0);
      r.connect(this.rightAnalyser, 1);
      const b = l.createGain();
      b.channelCount = 1;
      b.channelCountMode = "explicit";
      const h = l.createGain();
      const v = l.createGain();
      h.gain.value = 0.5;
      v.gain.value = 0.5;
      r.connect(h, 0);
      r.connect(v, 1);
      h.connect(b);
      v.connect(b);
      b.connect(this.midAnalyser);
      const p = l.createGain();
      p.channelCount = 1;
      p.channelCountMode = "explicit";
      const A = l.createGain();
      const u = l.createGain();
      A.gain.value = 0.5;
      u.gain.value = -0.5;
      r.connect(A, 0);
      r.connect(u, 1);
      A.connect(p);
      u.connect(p);
      p.connect(this.sideAnalyser);
      const c = l.createBiquadFilter();
      c.type = "highshelf";
      c.frequency.value = 1681;
      c.gain.value = 4;
      const o = l.createBiquadFilter();
      o.type = "highpass";
      o.frequency.value = 38;
      o.Q.value = 0.5;
      b.connect(c).connect(o).connect(this.kAnalyser);
      this.analyser.connect(this.master);
      if (this.audioExterne) {
        // le son est déjà joué par l'hôte : on se contente d'écouter son entrée.
        // La sortie muette tire le graphe (sans elle, l'analyseur principal n'est pas calculé).
        this.audioExterne.entree.connect(this.input);
        const muet = l.createGain();
        muet.gain.value = 0;
        this.master.connect(muet).connect(l.destination);
      } else {
        this.master.connect(l.destination);
      }
      this.freqDb = new Float32Array(this.analyser.frequencyBinCount);
      this.freq = new Float32Array(this.analyser.frequencyBinCount);
      this.rawDb = new Float32Array(this.rawAnalyser.frequencyBinCount);
      this.prevRaw = new Float32Array(this.rawAnalyser.frequencyBinCount);
      this.midDb = new Float32Array(this.midAnalyser.frequencyBinCount);
      this.sideDb = new Float32Array(this.sideAnalyser.frequencyBinCount);
      this.frame = this.emptyFrame();
      this.timer = window.setInterval(() => {
        if (this.state.isPlaying && this.buffer) {
          this.updateState({
            currentTime: this.currentTime(),
          });
        }
      }, 120);
      return l;
    }
    async initialize() {
      this.ensureContext();
      if (this.audioExterne) {
        // entrée de l'hôte : écoute en direct, comme le micro
        this.resetLive();
        this.micStartedAt = this.ctx.currentTime;
        this.updateState({ contextState: this.ctx.state, status: "listening" });
        return;
      }
      this.updateState({
        contextState: this.ctx?.state ?? "suspended",
        status: "ready",
      });
    }
    updateState(f) {
      this.state = {
        ...this.state,
        ...f,
      };
      this.onState(this.state);
    }
    getState() {
      return this.state;
    }
    getBuffer() {
      return this.buffer;
    }
    getAnalysis() {
      return this.analysis;
    }
    getAudioContext() {
      return this.ensureContext();
    }
    repeat = false;
    pendingPlay = false;
    generation = 0;
    keys = 0;
    tail = 0;
    epoch = 0;
    keysLive() {
      return this.keys > 0 || (this.ctx?.currentTime ?? 0) < this.tail;
    }
    pianoBus() {
      this.ensureContext();
      return this.input;
    }
    getAudioNode() {
      this.ensureContext();
      return this.analyser;
    }
    isMic() {
      return this.state.status === "listening";
    }
    clock() {
      if (this.state.status === "listening" && this.ctx) {
        return this.ctx.currentTime - this.micStartedAt;
      } else if (this.keysLive() && !this.state.isPlaying && this.ctx) {
        return this.offset + this.ctx.currentTime - this.epoch;
      } else {
        return this.currentTime();
      }
    }
    async loadDemo(f) {
      const l = this.ensureContext();
      const s = ++this.generation;
      this.pendingPlay = false;
      this.stopMic();
      this.stopSource();
      this.buffer = null;
      this.analysis = null;
      this.updateState({
        status: "loading",
        isPlaying: false,
        currentTime: 0,
        duration: trouverDemo(f).duration,
      });
      try {
        const m = await synthDemo(f);
        const r = l.createBuffer(2, m.length, m.sampleRate);
        for (let b = 0; b < 2; b++) {
          r.copyToChannel(m.getChannelData(Math.min(b, m.numberOfChannels - 1)), b);
        }
        if (s === this.generation) {
          this.activateBuffer(r);
        }
        return r;
      } catch (m) {
        this.updateState({
          status: "ready",
          isPlaying: false,
          currentTime: 0,
          duration: 0,
        });
        throw m;
      }
    }
    async loadFile(f) {
      const l = this.ensureContext();
      const s = ++this.generation;
      this.pendingPlay = false;
      this.stopMic();
      this.stopSource();
      this.analysis = null;
      this.updateState({
        status: "loading",
        isPlaying: false,
        currentTime: 0,
        duration: 0,
      });
      try {
        const m = await f.arrayBuffer();
        const r = await l.decodeAudioData(m.slice(0));
        if (s === this.generation) {
          this.activateBuffer(r);
        }
        return r;
      } catch (m) {
        this.updateState({
          status: "ready",
          isPlaying: false,
          currentTime: 0,
          duration: 0,
        });
        throw m;
      }
    }
    activateBuffer(f) {
      this.buffer = f;
      this.offset = 0;
      this.resetLive();
      this.updateState({
        status: "ready",
        isPlaying: false,
        duration: f.duration,
        currentTime: 0,
      });
      if (this.pendingPlay) {
        this.pendingPlay = false;
        this.play();
      }
    }
    setAnalysis(f) {
      this.analysis = f;
      if (f) {
        this.rebuildAt(this.currentTime());
        if (f.tempo.bpm) {
          this.beatFromAnalysis(this.currentTime());
        }
      }
    }
    resetLive() {
      this.fluxRecent = [];
      this.lastOnsetAt = -10;
      this.lastPeakAt = -10;
      this.onsets = [];
      this.pauses = [];
      this.pauseStart = -1;
      this.localMax = [];
      this.liveEvents = [];
      this.history.count = 0;
      this.history.head = 0;
      this.smoothSpectrum.fill(0);
      this.momentaryMs = this.shortMs = 1e-9;
      this.floorDb = -60;
      this.liveStates = [];
      this.liveTrail = [];
      this.liveTransitions = new Map();
      this.lastStateWindow = -1;
      this.featStats = {
        n: 0,
        mean: new Array(18).fill(0),
        m2: new Array(18).fill(0),
      };
      this.heardSeconds = 0;
      this.stats = {
        pitched: 0,
        active: 0,
        flat: 0,
        crest: 0,
        glide: 0,
        lastPitch: 0,
      };
      this.classSmooth = {
        Voix: 0.2,
        Musique: 0.2,
        Impacts: 0.2,
        Ambiance: 0.2,
        Silence: 0.2,
      };
      this.beat = {
        bpm: null,
        period: 0.5,
        confidence: 0,
        ref: 0,
        source: "aucune",
      };
      this.frame = this.emptyFrame();
      this.revision++;
    }
    async prime() {
      const f = this.ensureContext();
      if (f.state === "suspended") {
        await f.resume().catch(() => {});
      }
    }
    async play() {
      if (!!this.buffer && !(await this.ensureContext().resume(), this.state.isPlaying)) {
        if (this.offset >= this.buffer.duration - 0.02) {
          this.offset = 0;
          this.rebuildAt(0);
        }
        this.startSource(this.offset);
      }
    }
    startSource(f) {
      if (!this.buffer || !this.ctx || !this.input) {
        return;
      }
      this.stopSource(false);
      const l = this.ctx.createBufferSource();
      l.buffer = this.buffer;
      l.connect(this.input);
      const s = ++this.token;
      const m = this.ctx.currentTime + 0.012;
      l.start(m, Math.min(f, this.buffer.duration - 0.01));
      this.source = l;
      this.startedAt = m - f;
      this.offset = f;
      l.onended = () => {
        if (s === this.token) {
          this.source = null;
          if (this.repeat && this.buffer) {
            this.rebuildAt(0);
            this.startSource(0);
            return;
          }
          this.offset = this.buffer?.duration ?? 0;
          this.updateState({
            isPlaying: false,
            status: "paused",
            currentTime: this.offset,
          });
        }
      };
      this.updateState({
        status: "playing",
        isPlaying: true,
        contextState: this.ctx.state,
        currentTime: f,
      });
    }
    stopSource(f = true) {
      if (this.source) {
        if (f) {
          this.token++;
        }
        try {
          this.source.onended = null;
          this.source.stop();
          this.source.disconnect();
        } catch {}
        this.source = null;
      }
    }
    async pause() {
      if (this.state.status === "listening") {
        return;
      }
      const f = this.currentTime();
      this.stopSource();
      this.offset = f;
      this.updateState({
        isPlaying: false,
        status: "paused",
        currentTime: f,
      });
    }
    async toggle() {
      if (this.state.status === "loading") {
        this.pendingPlay = !this.pendingPlay;
        await this.prime();
        return;
      }
      if (this.state.isPlaying) {
        await this.pause();
      } else {
        await this.play();
      }
    }
    currentTime() {
      if (this.ctx && this.state.isPlaying && this.buffer) {
        return borner(this.ctx.currentTime - this.startedAt, 0, this.buffer.duration);
      } else {
        return this.offset;
      }
    }
    seek(f) {
      if (!this.buffer || this.state.status === "listening") {
        return;
      }
      const l = borner(f, 0, Math.max(0, this.buffer.duration - 0.02));
      this.offset = l;
      this.rebuildAt(l);
      if (this.state.isPlaying) {
        this.startSource(l);
      } else {
        this.updateState({
          currentTime: l,
          status: "paused",
        });
      }
    }
    setVolume(f) {
      this.volumeValue = borner(f);
      if (!this.isMic() && this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.volumeValue, this.ctx.currentTime, 0.04);
      }
      this.updateState({
        volume: this.volumeValue,
      });
    }
    async startMic(surCoupure) {
      const f = this.ensureContext();
      /* la carte qui dit pourquoi, puis la fenêtre de l'appareil (briques/autorisations) */
      const contraintes = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
      let l = null;
      if (window.AUTORISATIONS) {
        const a = await window.AUTORISATIONS.ouvrir({ quoi: 'micro', module: 'sillage', encore: true, contraintes,
          titre: 'Le monde comme source',
          raison: 'Pour peindre ce que tu chantes ou ce qui joue près de toi, il faut que je l’entende.',
          sans: 'Sans micro : un fichier ou la démonstration.',
          surCoupure: () => { if (this.micStream !== l) return; this.stopMic(); if (surCoupure) surCoupure(); } });
        if (!a.flux) throw Object.assign(new Error('micro : ' + a.etat), { etat: a.etat });
        l = a.flux;
      } else l = await navigator.mediaDevices.getUserMedia(contraintes);
      this.stopSource();
      this.stopMic();
      this.buffer = null;
      this.analysis = null;
      await f.resume();
      this.generation++;
      this.micStream = l;
      this.micSource = f.createMediaStreamSource(l);
      this.micSource.connect(this.input);
      this.master.gain.cancelScheduledValues(f.currentTime);
      this.master.gain.setValueAtTime(0, f.currentTime);
      this.resetLive();
      this.micStartedAt = f.currentTime;
      this.updateState({
        status: "listening",
        isPlaying: false,
        duration: 0,
        currentTime: 0,
        contextState: f.state,
      });
    }
    stopMic() {
      try {
        this.micSource?.disconnect();
      } catch {}
      this.micSource = null;
      this.micStream?.getTracks().forEach((f) => f.stop());
      this.micStream = null;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.volumeValue, this.ctx.currentTime, 0.02);
      }
      if (this.state.status === "listening") {
        this.updateState({
          status: "ready",
          isPlaying: false,
        });
      }
    }
    rebuildAt(f) {
      const l = this.keysLive() && !this.state.isPlaying ? null : this.analysis;
      const s = this.history;
      this.revision++;
      this.fluxRecent = [];
      this.lastOnsetAt = f;
      this.smoothSpectrum.fill(0);
      if (!l) {
        s.count = 0;
        s.head = 0;
        this.onsets = [];
        this.pauses = [];
        this.frameFromBuffer(f);
        return;
      }
      const m = Math.min(HISTORIQUE_TAILLE, Math.floor(f * HISTORIQUE_PAR_SECONDE) + 1);
      const r = 1 / (centile(l.fluxCurve, 0.99) || 1);
      for (let h = 0; h < m; h++) {
        const v = f - (m - 1 - h) / HISTORIQUE_PAR_SECONDE;
        const p = indexImage(l, v);
        s.time[h] = v;
        s.levels[h] = borner(l.rmsCurve[p] * 2.2);
        s.peaksLeft[h] = s.peaksRight[h] = l.peaks[p];
        s.width[h] = l.widthCurve[p];
        s.flux[h] = borner(l.fluxCurve[p] * r * 0.7);
        s.centroid[h] = borner(l.centroidCurve[p] / 12000);
        s.flatness[h] = l.flatnessCurve[p];
        s.pitch[h] = l.clarityCurve[p] > 0.9 ? l.pitchCurve[p] : 0;
        s.roughness[h] = 0;
        s.loudness[h] = versDb(l.rmsCurve[p]) - 3;
        let A = 0;
        let u = 0;
        let c = 0;
        for (let g = 0; g < BANDES_SPECTRE; g++) {
          const y = frequenceDeBande(g);
          const E = borner(Math.log(y / 40) / Math.log(400)) * (l.bandCount - 1);
          const N = Math.floor(E);
          const L = Math.min(l.bandCount - 1, N + 1);
          const M = l.bandFrames[p * l.bandCount + N] * (1 - (E - N)) + l.bandFrames[p * l.bandCount + L] * (E - N);
          s.spectra[h * BANDES_SPECTRE + g] = M;
          if (y < 250) {
            A += M;
          } else if (y < 2200) {
            u += M;
          } else {
            c += M;
          }
        }
        const o = A + u + c + 0.000001;
        s.low[h] = A / o;
        s.mid[h] = u / o;
        s.high[h] = c / o;
        s.chroma.set(l.chromaCurve.subarray(p * 12, p * 12 + 12), h * 12);
      }
      s.count = m;
      s.head = m % HISTORIQUE_TAILLE;
      this.beatFromAnalysis(f);
      this.onsets = l.events
        .filter((h) => h.kind === "attack" && h.t <= f && h.t > f - 16)
        .map((h) => ({
          t: h.t,
          strength: h.intensity,
          dev: this.deviation(h.t),
        }));
      this.pauses = l.pauses
        .filter((h) => h.start <= f && h.end > f - 90)
        .map((h) => ({
          ...h,
          end: Math.min(h.end, f),
        }));
      const b = l.pauses.find((h) => h.start <= f && h.end > f);
      this.pauseStart = b ? b.start : -1;
      this.pauseDepth = b ? b.depth * 50 : 0;
      this.pauseKind = b ? b.kind : "silence";
      this.momentaryMs = this.shortMs = 10 ** ((s.loudness[m - 1] ?? -70) / 10);
      this.frameFromBuffer(f);
    }
    frameFromBuffer(f) {
      const l = this.buffer;
      const s = this.emptyFrame();
      s.time = f;
      if (l) {
        const r = Math.max(0, Math.floor(f * l.sampleRate) - 1024);
        const b = l.getChannelData(0);
        const h = l.numberOfChannels > 1 ? l.getChannelData(1) : b;
        let v = 0;
        let p = 0;
        let A = 0;
        let u = 0;
        for (let c = 0; c < 2048; c++) {
          const o = b[r + c] ?? 0;
          const g = h[r + c] ?? 0;
          s.waveL[c] = o;
          s.waveR[c] = g;
          v += o * o;
          p += g * g;
          A = Math.max(A, Math.abs(o));
          u = Math.max(u, Math.abs(g));
        }
        s.rmsL = Math.sqrt(v / 2048);
        s.rmsR = Math.sqrt(p / 2048);
        s.rms = (s.rmsL + s.rmsR) / 2;
        s.peakL = A;
        s.peakR = u;
        s.silence = s.rms < 0.002;
        s.sampleRate = l.sampleRate;
        s.nyquist = l.sampleRate / 2;
      }
      const m = this.keysLive() && !this.state.isPlaying ? null : this.analysis;
      if (m) {
        const r = indexImage(m, f);
        s.centroid = m.centroidCurve[r];
        s.flatness = m.flatnessCurve[r];
        s.width = m.widthCurve[r];
        s.pitch = m.clarityCurve[r] > 0.9 ? m.pitchCurve[r] : null;
        s.pitchConfidence = m.clarityCurve[r];
        const b = this.freq.length;
        const h = s.nyquist;
        for (let A = 0; A < b; A++) {
          const u = Math.max(40, (A / b) * h);
          const c = borner(Math.log(u / 40) / Math.log(400)) * (m.bandCount - 1);
          this.freq[A] = m.bandFrames[r * m.bandCount + Math.round(c)] ?? 0;
        }
        s.freq = this.freq;
        const v = this.history;
        const p = (v.head - 1 + HISTORIQUE_TAILLE) % HISTORIQUE_TAILLE;
        s.low = v.low[p];
        s.mid = v.mid[p];
        s.high = v.high[p];
        s.momentary = s.shortTerm = v.loudness[p];
      }
      this.frame = s;
    }
    beatFromAnalysis(f) {
      const l = this.keysLive() && !this.state.isPlaying ? null : this.analysis;
      if (!l || l.beats.length < 3) {
        if (l) {
          this.beat = {
            bpm: null,
            period: 0.5,
            confidence: l.tempo.confidence,
            ref: 0,
            source: "aucune",
          };
        }
        return;
      }
      let s = 0;
      while (s < l.beats.length - 1 && l.beats[s + 1] <= f) {
        s++;
      }
      const m = Math.min(l.beats.length - 1, Math.max(1, s + 1));
      const r = l.beats[m] - l.beats[m - 1];
      const b = l.tempoMap.find((v) => f >= v.start && f < v.end);
      if (
        (!(Math.abs(l.beats[s] - f) < r * 4) && (!(l.beats[s] <= f) || !(l.beats[l.beats.length - 1] >= f))) ||
        r <= 0.2 ||
        r > 1.4
      ) {
        this.beat = {
          bpm: null,
          period: 0.5,
          confidence: b?.confidence ?? 0,
          ref: 0,
          source: "aucune",
        };
        return;
      }
      this.beat = {
        bpm: 60 / r,
        period: r,
        confidence: b ? Math.max(b.confidence, l.tempo.confidence * 0.8) : l.tempo.confidence,
        ref: l.beats[s],
        source: "analyse",
      };
    }
    beatLive(f) {
      const l = this.onsets.filter((E) => E.t > f - 10);
      if (l.length < 6) {
        if (this.beat.source === "direct" && f - (l[l.length - 1]?.t ?? -99) > 4) {
          this.beat = {
            ...this.beat,
            bpm: null,
            confidence: 0,
            source: "aucune",
          };
        }
        return;
      }
      const s = new Float32Array(151);
      for (let E = 0; E < l.length; E++) {
        for (let N = E + 1; N < l.length; N++) {
          const L = l[N].t - l[E].t;
          if (L > 2.6) {
            break;
          }
          for (const M of [1, 2, 3]) {
            const D = L / M;
            if (D < 0.3 || D > 1.2) {
              continue;
            }
            const O = 60 / D;
            const R = (l[E].strength + l[N].strength) / M;
            for (let _ = Math.max(0, Math.round(O - 3) - 50); _ <= Math.min(150, Math.round(O + 3) - 50); _++) {
              s[_] += R * Math.exp(((_ + 50 - O) / 1.5) ** 2 * -0.5);
            }
          }
        }
      }
      let m = 0;
      for (let E = 1; E < 151; E++) {
        if (
          s[E] * Math.exp((Math.log2((E + 50) / 120) / 0.9) ** 2 * -0.5) >
          s[m] * Math.exp((Math.log2((m + 50) / 120) / 0.9) ** 2 * -0.5)
        ) {
          m = E;
        }
      }
      const r = m + 50;
      const b = 60 / r;
      let h = 0;
      let v = 0;
      let p = 0;
      l.forEach((E) => {
        const N = E.strength * Math.exp(-(f - E.t) / 6);
        const L = (Math.PI * 2 * E.t) / b;
        h += N * Math.cos(L);
        v += N * Math.sin(L);
        p += N;
      });
      const A = Math.sqrt(h * h + v * v) / (p || 1);
      const u = ((Math.atan2(v, h) / (Math.PI * 2)) * b + b) % b;
      const c = s.reduce((E, N) => E + N, 0) || 1;
      const o = (s[m] * 4) / c;
      const g = borner(A * 1.2 - 0.2) * borner(o * 2.5) * borner((l.length - 4) / 6);
      const y = Math.floor(f / b) * b + u;
      this.beat =
        g > 0.3
          ? {
              bpm: r,
              period: b,
              confidence: g,
              ref: y,
              source: "direct",
            }
          : {
              bpm: null,
              period: b,
              confidence: g,
              ref: y,
              source: "aucune",
            };
    }
    deviation(f) {
      if (!this.beat.bpm) {
        return null;
      }
      const l = (f - this.beat.ref) / this.beat.period;
      return l - Math.round(l);
    }
    getBeat() {
      return this.beat;
    }
    getStateMap() {
      const f = this.keysLive() && !this.state.isPlaying ? null : this.analysis;
      const l = this.clock();
      if (f && !this.isMic()) {
        const s = f.stateWindow;
        const m = Math.min(f.stateSeq.length - 1, Math.floor(l / s));
        const r = [];
        const b = new Map();
        for (let h = 0; h <= m; h++) {
          r.push({
            t: h * s,
            s: f.stateSeq[h],
          });
          if (h > 0 && f.stateSeq[h] !== f.stateSeq[h - 1]) {
            const v = `${f.stateSeq[h - 1]}>${f.stateSeq[h]}`;
            b.set(v, (b.get(v) ?? 0) + 1);
          }
        }
        return {
          states: f.states,
          trail: r,
          current: m >= 0 ? f.stateSeq[Math.max(0, m)] : 0,
          transitions: b,
          window: s,
          source: "analyse",
        };
      }
      return {
        states: this.liveStates,
        trail: this.liveTrail,
        current: this.liveTrail[this.liveTrail.length - 1]?.s ?? 0,
        transitions: this.liveTransitions,
        window: 0.5,
        source: "direct",
      };
    }
    pushWindow(f) {
      const l = this.windowAcc;
      if (!l.n) {
        return;
      }
      const s = l.db / l.n;
      const m = s < Math.min(-48, Math.max(-62, this.floorDb + 8)) + 2;
      let r = 0;
      if (m) {
        if (!this.liveStates.length) {
          this.liveStates.push(this.makeLiveState(0, "Silence", new Array(18).fill(0), f));
        }
        this.liveStates[0].count++;
      } else {
        const h = this.onsets.filter((g) => g.t > f - 1.25).length / 1.25;
        const v = [
          ...l.mfcc.map((g) => (g / l.n) * ECHELLE_MFCC * 6),
          s / 6,
          (l.flat / l.n) * 8,
          l.cent / l.n,
          Math.sqrt(h) * 2,
          (l.harm / l.n) * 3,
          (l.low / l.n) * 3,
        ];
        const p = this.featStats;
        p.n++;
        for (let g = 0; g < 18; g++) {
          const y = v[g] - p.mean[g];
          p.mean[g] += y / p.n;
          p.m2[g] += y * (v[g] - p.mean[g]);
        }
        const A = v.map((g, y) => (g - p.mean[y]) / (p.n > 4 ? Math.sqrt(p.m2[y] / (p.n - 1)) || 1 : 3));
        let u = -1;
        let c = Infinity;
        this.liveStates.forEach((g, y) => {
          if (g.id === 0) {
            return;
          }
          let E = 0;
          for (let L = 0; L < 18; L++) {
            E += (A[L] - g.centroid[L]) ** 2;
          }
          const N = Math.sqrt(E / 18);
          if (N < c) {
            c = N;
            u = y;
          }
        });
        if (u < 0 || (c > 0.95 && this.liveStates.length < 10)) {
          const g = this.liveStates.length || 1;
          if (!this.liveStates.length) {
            this.liveStates.push(this.makeLiveState(0, "Silence", new Array(18).fill(0), f));
          }
          this.liveStates.push(this.makeLiveState(g, "", A, f));
          u = this.liveStates.length - 1;
        }
        const o = this.liveStates[u];
        o.count++;
        for (let g = 0; g < 18; g++) {
          o.sum[g] += A[g];
          o.centroid[g] = o.sum[g] / o.count;
        }
        o.level = (o.level * (o.count - 1) + s) / o.count;
        o.flatness = (o.flatness * (o.count - 1) + l.flat / l.n) / o.count;
        o.onsetRate = (o.onsetRate * (o.count - 1) + h) / o.count;
        o.harmonic = (o.harmonic * (o.count - 1) + l.harm / l.n) / o.count;
        o.label =
          o.onsetRate > 1.6
            ? o.level > -22
              ? "Pulsé dense"
              : "Pulsé léger"
            : o.flatness > 0.3
              ? "Grain bruité"
              : o.harmonic > 0.35
                ? "Tenue harmonique"
                : o.level > -22
                  ? "Masse sonore"
                  : "Fond calme";
        r = o.id;
      }
      const b = this.liveTrail[this.liveTrail.length - 1];
      if (b && b.s !== r) {
        const h = `${b.s}>${r}`;
        this.liveTransitions.set(h, (this.liveTransitions.get(h) ?? 0) + 1);
        this.liveStates.find((v) => v.id === r).visits++;
      }
      this.liveTrail.push({
        t: f,
        s: r,
      });
      if (this.liveTrail.length > 600) {
        this.liveTrail.shift();
      }
      this.windowAcc = {
        n: 0,
        db: 0,
        flat: 0,
        cent: 0,
        harm: 0,
        low: 0,
        mfcc: new Array(12).fill(0),
      };
    }
    makeLiveState(f, l, s, m) {
      return {
        id: f,
        label: l,
        color: COULEURS_ETATS[f % COULEURS_ETATS.length],
        count: 0,
        centroid: s.slice(),
        sum: new Array(18).fill(0),
        level: -60,
        flatness: 0,
        onsetRate: 0,
        harmonic: 0,
        firstAt: m,
        visits: 1,
      };
    }
    getInterpretation() {
      const f = Object.entries(this.classSmooth);
      const l = f.reduce((r, [, b]) => r + b, 0) || 1;
      const s = f
        .map(([r, b]) => ({
          label: r,
          confidence: Math.round((b / l) * 100),
          note: "",
        }))
        .sort((r, b) => b.confidence - r.confidence);
      const m = borner(this.heardSeconds / 8);
      return {
        classes: s,
        heard: this.heardSeconds,
        stability: m,
      };
    }
    updateInterpretation(f, l, s) {
      const m = Math.exp(-l / 10);
      const r = s.silence ? 0 : 1;
      this.stats.active = this.stats.active * m + r * (1 - m);
      this.stats.pitched = this.stats.pitched * m + (r && s.pitchConfidence > 0.9 ? 1 : 0) * (1 - m);
      this.stats.flat = this.stats.flat * m + (r ? s.flatness : this.stats.flat) * (1 - m);
      const b = r ? versDb(Math.max(s.peakL, s.peakR)) - versDb(s.rms) : this.stats.crest;
      this.stats.crest = this.stats.crest * m + b * (1 - m);
      if (s.pitch && s.pitchConfidence > 0.9 && this.stats.lastPitch) {
        const o = Math.abs(Math.log2(s.pitch / this.stats.lastPitch) * 12) / Math.max(l, 0.008);
        this.stats.glide = this.stats.glide * m + Math.min(80, o) * (1 - m);
      }
      this.stats.lastPitch = s.pitch && s.pitchConfidence > 0.9 ? s.pitch : 0;
      if (r) {
        this.heardSeconds += l;
      }
      const h = this.onsets.filter((o) => o.t > f - 8).length / 8;
      const v = this.pauses.filter((o) => o.start > f - 15 && o.end - o.start < 1).length;
      const p = this.beat.bpm ? this.beat.confidence : 0;
      const A = this.stats.active > 0.05 ? this.stats.pitched / this.stats.active : 0;
      const u = {
        Silence: borner((0.12 - this.stats.active) * 10),
        Impacts:
          borner((this.stats.crest - 12) / 12) * 0.45 +
          borner((1.5 - h) / 1.5) * 0.25 * (h > 0.05 ? 1 : 0.3) +
          borner((0.85 - this.stats.active) * 1.4) * 0.3,
        Voix: borner(v / 6) * 0.3 + borner(A * 1.6) * 0.25 + borner(this.stats.glide / 40) * 0.3 - p * 0.25,
        Musique:
          p * 0.6 +
          borner(A * 1.5) * 0.2 * borner(1 - this.stats.glide / 50) +
          borner((0.25 - this.stats.flat) * 3) * 0.1,
        Ambiance:
          borner((this.stats.flat - 0.12) / 0.25) * 0.45 +
          borner(this.stats.active * 1.2) * 0.2 +
          borner((14 - this.stats.crest) / 10) * 0.2 -
          A * 0.2,
      };
      const c = 1 - Math.exp(-l / 1.5);
      Object.keys(u).forEach((o) => (this.classSmooth[o] = this.classSmooth[o] * (1 - c) + Math.max(0.01, u[o]) * c));
    }
    peek() {
      return this.frame;
    }
    pushEvent(f) {
      this.liveEvents.push(f);
      if (this.liveEvents.length > 24) {
        this.liveEvents.shift();
      }
      this.onEvent?.(f);
    }
    sample() {
      const f = this.ctx;
      if (!f || !this.analyser || !this.leftAnalyser || !this.rightAnalyser) {
        return this.frame;
      }
      if (!this.keysLive() && !this.state.isPlaying && this.state.status !== "listening") {
        return this.frame;
      }
      const s = this.clock();
      const m = borner(s - this.lastSampleTime, 0.001, 0.1);
      this.lastSampleTime = s;
      const r = f.sampleRate;
      const b = r / 2;
      this.analyser.getFloatFrequencyData(this.freqDb);
      this.rawAnalyser.getFloatFrequencyData(this.rawDb);
      this.leftAnalyser.getFloatTimeDomainData(this.waveL);
      this.rightAnalyser.getFloatTimeDomainData(this.waveR);
      this.midAnalyser.getFloatFrequencyData(this.midDb);
      this.sideAnalyser.getFloatFrequencyData(this.sideDb);
      this.kAnalyser.getFloatTimeDomainData(this.kWave);
      const h = this.waveL.length;
      let v = 0;
      let p = 0;
      let A = 0;
      let u = 0;
      let c = 0;
      let o = 0;
      for (let re = 0; re < h; re++) {
        const ue = this.waveL[re];
        const Oe = this.waveR[re];
        v += ue * ue;
        p += Oe * Oe;
        c += ue * Oe;
        if (Math.abs(ue) > A) {
          A = Math.abs(ue);
        }
        if (Math.abs(Oe) > u) {
          u = Math.abs(Oe);
        }
        const Ue = (ue + Oe) * 0.5;
        if (re && Ue >= 0 != this.waveMono[re - 1] >= 0) {
          o++;
        }
        this.waveMono[re] = Ue;
      }
      const g = Math.sqrt(v / h);
      const y = Math.sqrt(p / h);
      const E = (g + y) / 2;
      const N = c / (Math.sqrt(v * p) + 1e-12);
      let L = 0;
      for (let re = 0; re < this.kWave.length; re++) {
        L += this.kWave[re] * this.kWave[re];
      }
      L = (L / this.kWave.length) * 2;
      this.momentaryMs += (L - this.momentaryMs) * (1 - Math.exp(-m / 0.4));
      this.shortMs += (L - this.shortMs) * (1 - Math.exp(-m / 3));
      const M = -0.691 + Math.log10(this.momentaryMs + 1e-12) * 10;
      const D = -0.691 + Math.log10(this.shortMs + 1e-12) * 10;
      const O = this.freqDb.length;
      let R = 0;
      let _ = 0;
      let P = 0;
      let B = 0;
      let W = 0;
      let j = 0;
      for (let re = 0; re < O; re++) {
        const ue = borner((this.freqDb[re] + 92) / 86);
        this.freq[re] = ue ** 1.35;
        const Oe = 10 ** (this.freqDb[re] / 10);
        const Ue = (re / O) * b;
        if (re > 0) {
          B += Oe;
          W += Ue * Oe;
          j += Math.log(Oe + 1e-14);
        }
        if (Ue < 250) {
          R += ue;
        } else if (Ue < 2200) {
          _ += ue;
        } else if (Ue < 14000) {
          P += ue;
        }
      }
      const F = B > 1e-14 ? W / B : 0;
      const q = borner(Math.exp(j / (O - 1)) / (B / (O - 1) + 1e-14));
      const w = R + _ + P + 0.000001;
      const C = this.midDb.length;
      for (let re = 0; re < BANDES_STEREO; re++) {
        const ue = 400 ** (re / BANDES_STEREO) * 40;
        const Oe = 400 ** ((re + 1) / BANDES_STEREO) * 40;
        const Ue = Math.max(1, Math.floor((ue / b) * C));
        const Xe = Math.max(Ue + 1, Math.ceil((Oe / b) * C));
        let Ie = 0;
        let qe = 0;
        for (let Ge = Ue; Ge < Xe && Ge < C; Ge++) {
          Ie += 10 ** (this.midDb[Ge] / 10);
          qe += 10 ** (this.sideDb[Ge] / 10);
        }
        this.midBands[re] = borner((Math.log10(Ie + 1e-14) * 10 + 95) / 80);
        this.sideBands[re] = borner((Math.log10(qe + 1e-14) * 10 + 95) / 80);
      }
      let S = 0;
      const U = this.rawDb.length;
      for (let re = 2; re < U - 1; re++) {
        const ue = Math.log(1 + 10 ** (this.rawDb[re] / 20) * 100);
        const Oe = Math.max(this.prevRaw[re - 1], this.prevRaw[re], this.prevRaw[re + 1]);
        S += Math.max(0, ue - Oe);
        this.prevRaw[re] = ue;
      }
      S /= U;
      const k = versDb(E);
      this.floorDb = k < this.floorDb ? k * 0.3 + this.floorDb * 0.7 : this.floorDb + m * 0.4;
      this.floorDb = borner(this.floorDb, -100, -10);
      const G = Math.min(-48, Math.max(-62, this.floorDb + 8));
      const X = k < G;
      this.fluxRecent.push(S);
      if (this.fluxRecent.length > 24) {
        this.fluxRecent.shift();
      }
      const H = this.fluxRecent.slice().sort((re, ue) => re - ue);
      const Y = H[Math.floor(H.length / 2)] ?? 0;
      let K = 0;
      if (!X && S > Y * 1.6 + 0.012 && s - this.lastOnsetAt > 0.07 && k > this.floorDb + 9) {
        K = borner(S * 8);
        this.lastOnsetAt = s;
        if (this.beat.source !== "analyse") {
          this.beatLive(s);
        } else {
          this.beatFromAnalysis(s);
        }
        this.onsets.push({
          t: s,
          strength: K,
          dev: this.deviation(s),
        });
        if (this.onsets.length > 120) {
          this.onsets.shift();
        }
        this.pushEvent({
          t: s,
          kind: "attack",
          intensity: K,
          label: K > 0.45 ? "Attaque franche" : "Attaque douce",
          note: `${k.toFixed(0)} dBFS`,
        });
      }
      if (this.beat.source === "analyse" && Math.floor(s * 4) !== Math.floor((s - m) * 4)) {
        this.beatFromAnalysis(s);
      }
      if (Math.max(A, u) > 0.95 && s - this.lastPeakAt > 0.3) {
        this.lastPeakAt = s;
        this.pushEvent({
          t: s,
          kind: "peak",
          intensity: 1,
          label: "Crête à la limite",
          note: `${versDb(Math.max(A, u)).toFixed(1)} dBFS`,
        });
      }
      this.localMax.push({
        t: s,
        v: k,
      });
      while (this.localMax.length && this.localMax[0].t < s - 3) {
        this.localMax.shift();
      }
      const Z = this.localMax.reduce((re, ue) => Math.max(re, ue.v), -120);
      const J = k < Z - 24 && k < G + 20;
      const oe = X || J;
      if (oe && this.pauseStart < 0) {
        this.pauseStart = s;
        this.pauseDepth = 0;
        this.pauseKind = X ? "silence" : "dip";
      }
      if (oe) {
        this.pauseDepth = Math.max(this.pauseDepth, Z - k);
        if (X) {
          this.pauseKind = "silence";
        }
      } else if (this.pauseStart >= 0) {
        if (s - this.pauseStart >= 0.12) {
          this.pauses.push({
            start: this.pauseStart,
            end: s,
            depth: borner(this.pauseDepth / 50),
            kind: this.pauseKind,
          });
          if (this.pauses.length > 200) {
            this.pauses.shift();
          }
          if (s - this.pauseStart > 0.6) {
            this.pushEvent({
              t: this.pauseStart,
              kind: "silence",
              intensity: 0.2,
              label: this.pauseKind === "silence" ? "Silence" : "Respiration",
              note: `${(s - this.pauseStart).toFixed(1)} s`,
            });
          }
        }
        this.pauseStart = -1;
      }
      let te = null;
      let de = 0;
      if (!X && E > 0.003) {
        const [re, ue] = this.pitchDetector.findPitch(this.waveMono, r);
        de = ue;
        if (ue > 0.85 && re > 50 && re < 1500) {
          te = re;
        }
      }
      let Se = 0;
      if (!X) {
        const ue = [];
        let Oe = 0;
        for (let Ie = 0; Ie < h; Ie++) {
          Oe += (Math.abs(this.waveMono[Ie]) - Oe) * 0.08;
          if (Ie % 24 === 0) {
            ue.push(Oe);
          }
        }
        let Ue = 0;
        ue.forEach((Ie) => (Ue += Ie));
        Ue /= ue.length;
        let Xe = 0;
        for (let Ie = 2; Ie < ue.length; Ie++) {
          Xe += Math.abs(ue[Ie] - ue[Ie - 1] * 2 + ue[Ie - 2]);
        }
        Se = borner((Xe / ue.length / (Ue + 0.000001)) * 3.2);
      }
      const Ae = {
        rms: E,
        rmsL: g,
        rmsR: y,
        peakL: A,
        peakR: u,
        freq: this.freq,
        waveL: this.waveL,
        waveR: this.waveR,
        low: R / w,
        mid: _ / w,
        high: P / w,
        centroid: F,
        nyquist: b,
        sampleRate: r,
        flatness: q,
        width: borner((Math.sqrt(Math.max(0, (v + p) / 2 - c)) / (Math.sqrt((v + p) / 2) + 1e-9)) * 1.4),
        correlation: N,
        zcr: o / h,
        pitch: te,
        pitchConfidence: de,
        onset: K,
        silence: X,
        midBands: this.midBands,
        sideBands: this.sideBands,
        momentary: M,
        shortTerm: D,
        roughness: Se,
        mfcc: this.mfcc,
        time: s,
      };
      this.frame = Ae;
      this.updateInterpretation(s, m, Ae);
      const Te = performance.now();
      if (Te - this.lastHistoryWall >= 1000 / HISTORIQUE_PAR_SECONDE - 2) {
        this.lastHistoryWall = Te;
        const re = this.history;
        const ue = re.head;
        if (!X) {
          if (this.mfccFrequence !== r && window.ANALYSE_SON) {
            this.mfccCalcul = window.ANALYSE_SON.creerMfcc(1024, r);
            this.mfccFrequence = r;
          }
          this.mfccBuf.set(this.waveMono.subarray(h - 1024));
          const Ie = this.mfccCalcul ? this.mfccCalcul(this.mfccBuf) : null;
          if (Ie) {
            for (let qe = 0; qe < 12; qe++) {
              this.mfcc[qe] = Number.isFinite(Ie[qe + 1]) ? Ie[qe + 1] : 0;
            }
          }
        }
        re.time[ue] = s;
        re.levels[ue] = borner(E * 2.2);
        re.peaksLeft[ue] = A;
        re.peaksRight[ue] = u;
        re.low[ue] = Ae.low;
        re.mid[ue] = Ae.mid;
        re.high[ue] = Ae.high;
        re.width[ue] = Ae.width;
        re.flux[ue] = borner(S * 9);
        re.centroid[ue] = borner(F / 12000);
        re.flatness[ue] = q;
        re.pitch[ue] = te ?? 0;
        re.roughness[ue] = Se;
        re.loudness[ue] = M;
        let Oe = 0;
        re.chroma.fill(0, ue * 12, ue * 12 + 12);
        for (let Ie = Math.ceil((O * 55) / b); Ie < Math.min(O, (O * 5200) / b); Ie++) {
          const qe = Math.round(69 + Math.log2((Ie * b) / O / 440) * 12);
          let Ge = this.freq[Ie] ** 3;
          re.chroma[ue * 12 + (qe % 12)] += Ge;
          Oe += Ge;
        }
        for (let Ie = 0; Ie < 12; Ie++) {
          re.chroma[ue * 12 + Ie] /= Oe + 1e-8;
        }
        for (let Ie = 0; Ie < BANDES_SPECTRE; Ie++) {
          const qe = frequenceDeBande(Ie - 0.5);
          const Ge = frequenceDeBande(Ie + 0.5);
          const tt = Math.max(1, Math.floor((qe / b) * O));
          const mt = Math.max(tt + 1, Math.ceil((Ge / b) * O));
          let vt = 0;
          for (let Mt = tt; Mt < mt && Mt < O; Mt++) {
            if (this.freq[Mt] > vt) {
              vt = this.freq[Mt];
            }
          }
          this.smoothSpectrum[Ie] = this.smoothSpectrum[Ie] * 0.35 + vt * 0.65;
          re.spectra[ue * BANDES_SPECTRE + Ie] = this.smoothSpectrum[Ie];
        }
        re.head = (re.head + 1) % HISTORIQUE_TAILLE;
        re.count = Math.min(HISTORIQUE_TAILLE, re.count + 1);
        const Ue = this.windowAcc;
        Ue.n++;
        Ue.db += k;
        Ue.flat += q;
        Ue.cent += Math.log2(Math.max(50, F));
        Ue.harm += de > 0.9 ? 1 : 0;
        Ue.low += Ae.low;
        for (let Ie = 0; Ie < 12; Ie++) {
          Ue.mfcc[Ie] += this.mfcc[Ie];
        }
        const Xe = Math.floor(s / 0.5);
        if (Xe !== this.lastStateWindow) {
          if (this.lastStateWindow >= 0 && (this.isMic() || this.keysLive() || !this.analysis)) {
            this.pushWindow(s);
          } else {
            this.windowAcc = {
              n: 0,
              db: 0,
              flat: 0,
              cent: 0,
              harm: 0,
              low: 0,
              mfcc: new Array(12).fill(0),
            };
          }
          this.lastStateWindow = Xe;
        }
      }
      return Ae;
    }
    openPause() {
      if (this.pauseStart >= 0) {
        return {
          start: this.pauseStart,
          kind: this.pauseKind,
          depth: borner(this.pauseDepth / 50),
        };
      } else {
        return null;
      }
    }
    consumeEvents() {
      const f = this.liveEvents.slice();
      this.liveEvents = [];
      return f;
    }
    dispose() {
      if (this.timer) {
        window.clearInterval(this.timer);
      }
      ++this.generation;
      this.pendingPlay = false;
      this.stopMic();
      this.stopSource();
      if (this.audioExterne) {
        try {
          this.audioExterne.entree.disconnect(this.input);
        } catch {}
      } else {
        this.ctx?.close().catch(() => {});
      }
      this.ctx = null;
    }
  }
  function centile(i, f) {
    const l = Math.max(1, Math.floor(i.length / 2000));
    const s = [];
    for (let m = 0; m < i.length; m += l) {
      s.push(i[m]);
    }
    s.sort((m, r) => m - r);
    return s[Math.floor(f * (s.length - 1))] ?? 0;
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { MoteurAudio });
})((window.Sillage = window.Sillage || {}));
