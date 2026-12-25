// Résonance — moteur audio : lecture, analyseurs en temps réel, micro, clavier, chaîne de mixage (égaliseur, stéréo, écho,
// réverbération, compresseur, limiteur : briques/son/sortie.js). C'est l'objet `analyse` que reçoivent les visions de Sillage.
(function (R) {
  "use strict";
  const { COULEURS_CHAPITRES, DetecteurHauteur, Meyda, imageDepuisTemps } = R; // analyse
  const { ficheDemo, genererDemo } = R; // musiques

  const FREQUENCES_EGALISEUR = SORTIE_AUDIO.BANDES;
  const PRESETS_EGALISEUR = SORTIE_AUDIO.PRESETS;
  const MIXAGE_PAR_DEFAUT = {
    eq: PRESETS_EGALISEUR.Neutre,
    bass: 0,
    pre: 0,
    width: 100,
    echo: 0,
    space: 0,
    comp: 0,
    bypass: !1,
    norm: !1,
    delay: 345,
    room: "salle",
  };
  // Chaîne de mixage : la sortie audio commune (briques/son/sortie.js) — préampli, basses, égaliseur 10 bandes, largeur,
  // écho, réverbération calculée, compresseur, limiteur et plafond doux. Rend la fonction qui applique un mixage.
  function creerChaineMixage(contexte, entree, destination) {
    const sortie = SORTIE_AUDIO.creer(contexte, { destination, voixMax: 0 });
    entree.connect(sortie.entree);
    const appliquer = (m) =>
      sortie.regler({
        contourne: !!m.bypass, eq: m.eq, basses: m.bass, pre: m.pre, largeur: m.width, echo: m.echo, retard: m.delay,
        espace: m.space, salle: m.room || "salle", compresseur: m.comp, ajustement: m.adjust || 0,
      });
    appliquer.sortie = sortie;
    return appliquer;
  }
  const borner = (n, i = 0, r = 1) => Math.min(r, Math.max(i, n));
  const enDecibels = (n) => (n > 1e-9 ? 20 * Math.log10(n) : -180);
  const IMAGES_HISTORIQUE_PAR_SECONDE = 30;
  const TAILLE_HISTORIQUE = 360;
  const NB_BANDES_AFFICHAGE = 96;
  const FREQUENCE_MIN = 30;
  const FREQUENCE_MAX = 16e3;
  const NB_BANDES_STEREO = 32;
  function frequenceDeBande(n, i = NB_BANDES_AFFICHAGE) {
    return FREQUENCE_MIN * (FREQUENCE_MAX / FREQUENCE_MIN) ** (n / (i - 1));
  }
  const FACTEUR_MFCC = 1 / 18;
  class MoteurAudio {
    constructor(i, r) {
      ((this.onState = i), (this.onEvent = r));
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
    midBands = new Float32Array(NB_BANDES_STEREO);
    sideBands = new Float32Array(NB_BANDES_STEREO);
    mfcc = new Float32Array(12);
    pitchDetector = DetecteurHauteur.forFloat32Array(2048);
    smoothSpectrum = new Float32Array(NB_BANDES_AFFICHAGE);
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
    windowAcc = { n: 0, db: 0, flat: 0, cent: 0, harm: 0, low: 0, mfcc: new Array(12).fill(0) };
    featStats = { n: 0, mean: new Array(18).fill(0), m2: new Array(18).fill(0) };
    liveStates = [];
    liveTrail = [];
    liveTransitions = new Map();
    classSmooth = { Voix: 0.2, Musique: 0.2, Impacts: 0.2, Ambiance: 0.2, Silence: 0.2 };
    heardSeconds = 0;
    stats = { pitched: 0, active: 0, flat: 0, crest: 0, glide: 0, lastPitch: 0 };
    onsets = [];
    pauses = [];
    liveEvents = [];
    beat = { bpm: null, period: 0.5, confidence: 0, ref: 0, source: "aucune" };
    frame = this.emptyFrame();
    state = {
      status: "idle",
      isPlaying: !1,
      currentTime: 0,
      duration: 0,
      volume: 0.86,
      contextState: "closed",
    };
    history = {
      max: TAILLE_HISTORIQUE,
      count: 0,
      head: 0,
      time: new Float32Array(TAILLE_HISTORIQUE),
      levels: new Float32Array(TAILLE_HISTORIQUE),
      peaksLeft: new Float32Array(TAILLE_HISTORIQUE),
      peaksRight: new Float32Array(TAILLE_HISTORIQUE),
      low: new Float32Array(TAILLE_HISTORIQUE),
      mid: new Float32Array(TAILLE_HISTORIQUE),
      high: new Float32Array(TAILLE_HISTORIQUE),
      width: new Float32Array(TAILLE_HISTORIQUE),
      flux: new Float32Array(TAILLE_HISTORIQUE),
      centroid: new Float32Array(TAILLE_HISTORIQUE),
      flatness: new Float32Array(TAILLE_HISTORIQUE),
      pitch: new Float32Array(TAILLE_HISTORIQUE),
      roughness: new Float32Array(TAILLE_HISTORIQUE),
      loudness: new Float32Array(TAILLE_HISTORIQUE),
      spectra: new Float32Array(TAILLE_HISTORIQUE * NB_BANDES_AFFICHAGE),
      chroma: new Float32Array(TAILLE_HISTORIQUE * 12),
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
        nyquist: 24e3,
        sampleRate: 48e3,
        flatness: 0,
        width: 0,
        correlation: 1,
        zcr: 0,
        pitch: null,
        pitchConfidence: 0,
        onset: 0,
        silence: !0,
        midBands: new Float32Array(NB_BANDES_STEREO),
        sideBands: new Float32Array(NB_BANDES_STEREO),
        momentary: -70,
        shortTerm: -70,
        roughness: 0,
        mfcc: new Float32Array(12),
        time: 0,
      };
    }
    ensureContext() {
      if (this.ctx) return this.ctx;
      const i = window.AudioContext ?? window.webkitAudioContext,
        r = new i({ latencyHint: 0.08 });
      this.ctx = r;
      const o = r.createGain();
      ((o.channelCount = 2), (o.channelCountMode = "explicit"), (this.input = o));
      const l = (b, A) => {
        const M = r.createAnalyser();
        return (
          (M.fftSize = b),
          (M.smoothingTimeConstant = A),
          (M.minDecibels = -100),
          (M.maxDecibels = -10),
          M
        );
      };
      ((this.analyser = l(2048, 0.6)),
        (this.rawAnalyser = l(1024, 0)),
        (this.leftAnalyser = l(2048, 0)),
        (this.rightAnalyser = l(2048, 0)),
        (this.midAnalyser = l(2048, 0.55)),
        (this.sideAnalyser = l(2048, 0.55)),
        (this.kAnalyser = l(2048, 0)),
        (this.master = r.createGain()),
        (this.master.gain.value = this.volumeValue),
        (this.ecoute = r.createDelay(1)),
        o.connect(this.ecoute),
        this.ecoute.connect(this.analyser),
        this.ecoute.connect(this.rawAnalyser));
      const s = r.createChannelSplitter(2);
      (this.ecoute.connect(s), s.connect(this.leftAnalyser, 0), s.connect(this.rightAnalyser, 1));
      const d = r.createGain();
      ((d.channelCount = 1), (d.channelCountMode = "explicit"));
      const f = r.createGain(),
        g = r.createGain();
      ((f.gain.value = 0.5),
        (g.gain.value = 0.5),
        s.connect(f, 0),
        s.connect(g, 1),
        f.connect(d),
        g.connect(d),
        d.connect(this.midAnalyser));
      const m = r.createGain();
      ((m.channelCount = 1), (m.channelCountMode = "explicit"));
      const p = r.createGain(),
        u = r.createGain();
      ((p.gain.value = 0.5),
        (u.gain.value = -0.5),
        s.connect(p, 0),
        s.connect(u, 1),
        p.connect(m),
        u.connect(m),
        m.connect(this.sideAnalyser));
      const v = r.createBiquadFilter();
      ((v.type = "highshelf"), (v.frequency.value = 1681), (v.gain.value = 4));
      const h = r.createBiquadFilter();
      return (
        (h.type = "highpass"),
        (h.frequency.value = 38),
        (h.Q.value = 0.5),
        d.connect(v).connect(h).connect(this.kAnalyser),
        (this.fx = creerChaineMixage(r, o, this.master)),
        this.fx(this.mix),
        this.master.connect(r.destination),
        (this.freqDb = new Float32Array(this.analyser.frequencyBinCount)),
        (this.freq = new Float32Array(this.analyser.frequencyBinCount)),
        (this.rawDb = new Float32Array(this.rawAnalyser.frequencyBinCount)),
        (this.prevRaw = new Float32Array(this.rawAnalyser.frequencyBinCount)),
        (this.midDb = new Float32Array(this.midAnalyser.frequencyBinCount)),
        (this.sideDb = new Float32Array(this.sideAnalyser.frequencyBinCount)),
        (this.frame = this.emptyFrame()),
        (this.timer = window.setInterval(() => {
          this.state.isPlaying && this.buffer && this.updateState({ currentTime: this.currentTime() });
        }, 120)),
        r
      );
    }
    async initialize() {
      (this.ensureContext(),
        this.updateState({ contextState: this.ctx?.state ?? "suspended", status: "ready" }));
    }
    updateState(i) {
      ((this.state = { ...this.state, ...i }), this.onState(this.state));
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
    rate = 1;
    ended = () => {};
    mix = MIXAGE_PAR_DEFAUT;
    fx;
    dark = !1;
    pixels = 14e5;
    setRate(i) {
      const r = this.currentTime();
      ((this.rate = i), this.state.isPlaying && this.startSource(r));
    }
    repeat = !1;
    pendingPlay = !1;
    generation = 0;
    keys = 0;
    tail = 0;
    epoch = 0;
    keysLive() {
      return this.keys > 0 || (this.ctx?.currentTime ?? 0) < this.tail;
    }
    pianoBus() {
      return (this.ensureContext(), this.input);
    }
    getAudioNode() {
      return (this.ensureContext(), this.analyser);
    }
    isMic() {
      return this.state.status === "listening";
    }
    // Ce qu'on entend sort après un retard (un quart de seconde sur la tablette d'essai) : les analyseurs et l'heure donnée
    // aux images attendent d'autant, pour que l'image tombe avec le son. Au micro, rien à attendre.
    retardSortie = 0;
    caler() {
      const c = this.ctx;
      if (!c || !this.ecoute) return;
      const v = this.state.status === "listening" ? 0 : Math.min(0.4, Math.max(0, c.outputLatency || c.baseLatency || 0));
      if (Math.abs(v - this.retardSortie) > 0.02) ((this.retardSortie = v), this.ecoute.delayTime.setTargetAtTime(v, c.currentTime, 0.05));
    }
    clock() {
      this.caler();
      return this.state.status === "listening" && this.ctx
        ? this.ctx.currentTime - this.micStartedAt
        : this.keysLive() && !this.state.isPlaying && this.ctx
          ? this.offset + this.ctx.currentTime - this.epoch
          : this.state.isPlaying
            ? Math.max(0, this.currentTime() - this.retardSortie * this.rate)
            : this.currentTime();
    }
    async loadDemo(i) {
      const r = this.ensureContext(),
        o = ++this.generation;
      ((this.pendingPlay = !1),
        this.stopMic(),
        this.stopSource(),
        (this.buffer = null),
        (this.analysis = null),
        this.updateState({
          status: "loading",
          isPlaying: !1,
          currentTime: 0,
          duration: ficheDemo(i).duration,
        }));
      try {
        const l = await genererDemo(i),
          s = r.createBuffer(2, l.length, l.sampleRate);
        for (let d = 0; d < 2; d++) s.copyToChannel(l.getChannelData(Math.min(d, l.numberOfChannels - 1)), d);
        return (o !== this.generation || this.activateBuffer(s), s);
      } catch (l) {
        throw (this.updateState({ status: "ready", isPlaying: !1, currentTime: 0, duration: 0 }), l);
      }
    }
    async loadFile(i) {
      const r = this.ensureContext(),
        o = ++this.generation;
      ((this.pendingPlay = !1),
        this.stopMic(),
        this.stopSource(),
        (this.analysis = null),
        this.updateState({ status: "loading", isPlaying: !1, currentTime: 0, duration: 0 }));
      try {
        this.buffer = null;
        const l = await i.arrayBuffer(),
          s = await r.decodeAudioData(l);
        return (o !== this.generation || this.activateBuffer(s), s);
      } catch (l) {
        throw (this.updateState({ status: "ready", isPlaying: !1, currentTime: 0, duration: 0 }), l);
      }
    }
    activateBuffer(i) {
      ((this.buffer = i),
        (this.offset = 0),
        this.resetLive(),
        this.updateState({ status: "ready", isPlaying: !1, duration: i.duration, currentTime: 0 }),
        this.pendingPlay && ((this.pendingPlay = !1), this.play()));
    }
    setAnalysis(i) {
      ((this.analysis = i),
        i && (this.rebuildAt(this.currentTime()), i.tempo.bpm && this.beatFromAnalysis(this.currentTime())));
    }
    resetLive() {
      ((this.fluxRecent = []),
        (this.lastOnsetAt = -10),
        (this.lastPeakAt = -10),
        (this.onsets = []),
        (this.pauses = []),
        (this.pauseStart = -1),
        (this.localMax = []),
        (this.liveEvents = []),
        (this.history.count = 0),
        (this.history.head = 0),
        this.smoothSpectrum.fill(0),
        (this.momentaryMs = this.shortMs = 1e-9),
        (this.floorDb = -60),
        (this.liveStates = []),
        (this.liveTrail = []),
        (this.liveTransitions = new Map()),
        (this.lastStateWindow = -1),
        (this.featStats = { n: 0, mean: new Array(18).fill(0), m2: new Array(18).fill(0) }),
        (this.heardSeconds = 0),
        (this.stats = { pitched: 0, active: 0, flat: 0, crest: 0, glide: 0, lastPitch: 0 }),
        (this.classSmooth = { Voix: 0.2, Musique: 0.2, Impacts: 0.2, Ambiance: 0.2, Silence: 0.2 }),
        (this.beat = { bpm: null, period: 0.5, confidence: 0, ref: 0, source: "aucune" }),
        (this.frame = this.emptyFrame()),
        this.revision++);
    }
    async prime() {
      const i = this.ensureContext();
      i.state === "suspended" && (await i.resume().catch(() => {}));
    }
    async play() {
      !this.buffer ||
        (await this.ensureContext().resume(), this.state.isPlaying) ||
        (this.offset >= this.buffer.duration - 0.02 && ((this.offset = 0), this.rebuildAt(0)),
        this.startSource(this.offset));
    }
    startSource(i) {
      if (!this.buffer || !this.ctx || !this.input) return;
      this.stopSource(!1);
      const r = this.ctx.createBufferSource();
      ((r.buffer = this.buffer), r.connect(this.input));
      const o = ++this.token,
        l = this.ctx.currentTime + 0.012;
      ((r.playbackRate.value = this.rate),
        r.start(l, Math.min(i, this.buffer.duration - 0.01)),
        (this.source = r),
        (this.startedAt = l - i / this.rate),
        (this.offset = i),
        (r.onended = () => {
          if (o === this.token) {
            if (((this.source = null), this.repeat && this.buffer)) {
              (this.rebuildAt(0), this.startSource(0));
              return;
            }
            ((this.offset = this.buffer?.duration ?? 0),
              this.updateState({ isPlaying: !1, status: "paused", currentTime: this.offset }),
              this.ended());
          }
        }),
        this.updateState({ status: "playing", isPlaying: !0, contextState: this.ctx.state, currentTime: i }));
    }
    stopSource(i = !0) {
      if (this.source) {
        i && this.token++;
        try {
          ((this.source.onended = null), this.source.stop(), this.source.disconnect());
        } catch {}
        this.source = null;
      }
    }
    async pause() {
      if (this.state.status === "listening") return;
      const i = this.currentTime();
      (this.stopSource(),
        (this.offset = i),
        this.updateState({ isPlaying: !1, status: "paused", currentTime: i }));
    }
    async toggle() {
      if (this.state.status === "loading") {
        ((this.pendingPlay = !this.pendingPlay), await this.prime());
        return;
      }
      this.state.isPlaying ? await this.pause() : await this.play();
    }
    currentTime() {
      return this.ctx && this.state.isPlaying && this.buffer
        ? borner((this.ctx.currentTime - this.startedAt) * this.rate, 0, this.buffer.duration)
        : this.offset;
    }
    seek(i) {
      if (!this.buffer || this.state.status === "listening") return;
      const r = borner(i, 0, Math.max(0, this.buffer.duration - 0.02));
      ((this.offset = r),
        this.rebuildAt(r),
        this.state.isPlaying ? this.startSource(r) : this.updateState({ currentTime: r, status: "paused" }));
    }
    setVolume(i) {
      ((this.volumeValue = borner(i)),
        !this.isMic() &&
          this.master &&
          this.ctx &&
          this.master.gain.setTargetAtTime(this.volumeValue, this.ctx.currentTime, 0.04),
        this.updateState({ volume: this.volumeValue }));
    }
    async startMic() {
      const i = this.ensureContext();
      /* la carte qui dit pourquoi, puis la fenêtre de l'appareil (briques/autorisations) */
      const contraintes = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
      let r = null;
      if (window.AUTORISATIONS) {
        const a = await window.AUTORISATIONS.ouvrir({ quoi: 'micro', module: 'resonance', encore: true, contraintes,
          titre: 'La salle devient la source',
          raison: 'Pour que le spectacle réagisse à ce qui se joue dans la pièce, il faut que je l’entende.',
          sans: 'Sans micro : un morceau, le clavier ou la démonstration.',
          surCoupure: () => { if (this.micStream !== r) return; this.stopMic(); } });
        if (!a.flux) throw Object.assign(new Error('micro : ' + a.etat), { etat: a.etat });
        r = a.flux;
      } else r = await navigator.mediaDevices.getUserMedia(contraintes);
      (this.stopSource(),
        this.stopMic(),
        (this.buffer = null),
        (this.analysis = null),
        await i.resume(),
        this.generation++,
        (this.micStream = r),
        (this.micSource = i.createMediaStreamSource(r)),
        this.micSource.connect(this.input),
        this.master.gain.cancelScheduledValues(i.currentTime),
        this.master.gain.setValueAtTime(0, i.currentTime),
        this.resetLive(),
        (this.micStartedAt = i.currentTime),
        this.updateState({
          status: "listening",
          isPlaying: !1,
          duration: 0,
          currentTime: 0,
          contextState: i.state,
        }));
    }
    stopMic() {
      try {
        this.micSource?.disconnect();
      } catch {}
      ((this.micSource = null),
        this.micStream?.getTracks().forEach((i) => i.stop()),
        (this.micStream = null),
        this.master &&
          this.ctx &&
          this.master.gain.setTargetAtTime(this.volumeValue, this.ctx.currentTime, 0.02),
        this.state.status === "listening" && this.updateState({ status: "ready", isPlaying: !1 }));
    }
    rebuildAt(i) {
      const r = this.keysLive() && !this.state.isPlaying ? null : this.analysis,
        o = this.history;
      if (
        (this.revision++, (this.fluxRecent = []), (this.lastOnsetAt = i), this.smoothSpectrum.fill(0), !r)
      ) {
        ((o.count = 0), (o.head = 0), (this.onsets = []), (this.pauses = []), this.frameFromBuffer(i));
        return;
      }
      const l = Math.min(TAILLE_HISTORIQUE, Math.floor(i * IMAGES_HISTORIQUE_PAR_SECONDE) + 1),
        s = 1 / (quantileEchantillonne(r.fluxCurve, 0.99) || 1);
      for (let f = 0; f < l; f++) {
        const g = i - (l - 1 - f) / IMAGES_HISTORIQUE_PAR_SECONDE,
          m = imageDepuisTemps(r, g);
        ((o.time[f] = g),
          (o.levels[f] = borner(r.rmsCurve[m] * 2.2)),
          (o.peaksLeft[f] = o.peaksRight[f] = r.peaks[m]),
          (o.width[f] = r.widthCurve[m]),
          (o.flux[f] = borner(r.fluxCurve[m] * s * 0.7)),
          (o.centroid[f] = borner(r.centroidCurve[m] / 12e3)),
          (o.flatness[f] = r.flatnessCurve[m]),
          (o.pitch[f] = r.clarityCurve[m] > 0.9 ? r.pitchCurve[m] : 0),
          (o.roughness[f] = 0),
          (o.loudness[f] = enDecibels(r.rmsCurve[m]) - 3));
        let p = 0,
          u = 0,
          v = 0;
        for (let b = 0; b < NB_BANDES_AFFICHAGE; b++) {
          const A = frequenceDeBande(b),
            M = borner(Math.log(A / 40) / Math.log(16e3 / 40)) * (r.bandCount - 1),
            P = Math.floor(M),
            H = Math.min(r.bandCount - 1, P + 1),
            y =
              r.bandFrames[m * r.bandCount + P] * (1 - (M - P)) + r.bandFrames[m * r.bandCount + H] * (M - P);
          ((o.spectra[f * NB_BANDES_AFFICHAGE + b] = y), A < 250 ? (p += y) : A < 2200 ? (u += y) : (v += y));
        }
        const h = p + u + v + 1e-6;
        ((o.low[f] = p / h),
          (o.mid[f] = u / h),
          (o.high[f] = v / h),
          o.chroma.set(r.chromaCurve.subarray(m * 12, m * 12 + 12), f * 12));
      }
      ((o.count = l),
        (o.head = l % TAILLE_HISTORIQUE),
        this.beatFromAnalysis(i),
        (this.onsets = r.events
          .filter((f) => f.kind === "attack" && f.t <= i && f.t > i - 16)
          .map((f) => ({ t: f.t, strength: f.intensity, dev: this.deviation(f.t) }))),
        (this.pauses = r.pauses
          .filter((f) => f.start <= i && f.end > i - 90)
          .map((f) => ({ ...f, end: Math.min(f.end, i) }))));
      const d = r.pauses.find((f) => f.start <= i && f.end > i);
      ((this.pauseStart = d ? d.start : -1),
        (this.pauseDepth = d ? d.depth * 50 : 0),
        (this.pauseKind = d ? d.kind : "silence"),
        (this.momentaryMs = this.shortMs = 10 ** ((o.loudness[l - 1] ?? -70) / 10)),
        this.frameFromBuffer(i));
    }
    frameFromBuffer(i) {
      const r = this.buffer,
        o = this.emptyFrame();
      if (((o.time = i), r)) {
        const s = Math.max(0, Math.floor(i * r.sampleRate) - 1024),
          d = r.getChannelData(0),
          f = r.numberOfChannels > 1 ? r.getChannelData(1) : d;
        let g = 0,
          m = 0,
          p = 0,
          u = 0;
        for (let v = 0; v < 2048; v++) {
          const h = d[s + v] ?? 0,
            b = f[s + v] ?? 0;
          ((o.waveL[v] = h),
            (o.waveR[v] = b),
            (g += h * h),
            (m += b * b),
            (p = Math.max(p, Math.abs(h))),
            (u = Math.max(u, Math.abs(b))));
        }
        ((o.rmsL = Math.sqrt(g / 2048)),
          (o.rmsR = Math.sqrt(m / 2048)),
          (o.rms = (o.rmsL + o.rmsR) / 2),
          (o.peakL = p),
          (o.peakR = u),
          (o.silence = o.rms < 0.002),
          (o.sampleRate = r.sampleRate),
          (o.nyquist = r.sampleRate / 2));
      }
      const l = this.keysLive() && !this.state.isPlaying ? null : this.analysis;
      if (l) {
        const s = imageDepuisTemps(l, i);
        ((o.centroid = l.centroidCurve[s]),
          (o.flatness = l.flatnessCurve[s]),
          (o.width = l.widthCurve[s]),
          (o.pitch = l.clarityCurve[s] > 0.9 ? l.pitchCurve[s] : null),
          (o.pitchConfidence = l.clarityCurve[s]));
        const d = this.freq.length,
          f = o.nyquist;
        for (let p = 0; p < d; p++) {
          const u = Math.max(40, (p / d) * f),
            v = borner(Math.log(u / 40) / Math.log(16e3 / 40)) * (l.bandCount - 1);
          this.freq[p] = l.bandFrames[s * l.bandCount + Math.round(v)] ?? 0;
        }
        o.freq = this.freq;
        const g = this.history,
          m = (g.head - 1 + TAILLE_HISTORIQUE) % TAILLE_HISTORIQUE;
        ((o.low = g.low[m]),
          (o.mid = g.mid[m]),
          (o.high = g.high[m]),
          (o.momentary = o.shortTerm = g.loudness[m]));
      }
      this.frame = o;
    }
    aDesTemps() {
      return !!(this.analysis && this.analysis.beats && this.analysis.beats.length > 2 && !this.isMic());
    }
    beatFromAnalysis(i) {
      const r = this.keysLive() && !this.state.isPlaying ? null : this.analysis;
      if (!r || r.beats.length < 3) {
        r &&
          (this.beat = { bpm: null, period: 0.5, confidence: r.tempo.confidence, ref: 0, source: "aucune" });
        return;
      }
      let o = 0;
      for (; o < r.beats.length - 1 && r.beats[o + 1] <= i; ) o++;
      const l = Math.min(r.beats.length - 1, Math.max(1, o + 1)),
        s = r.beats[l] - r.beats[l - 1],
        d = r.tempoMap.find((g) => i >= g.start && i < g.end);
      if (
        !(Math.abs(r.beats[o] - i) < s * 4 || (r.beats[o] <= i && r.beats[r.beats.length - 1] >= i)) ||
        s <= 0.2 ||
        s > 1.4
      ) {
        this.beat = { bpm: null, period: 0.5, confidence: d?.confidence ?? 0, ref: 0, source: "aucune" };
        return;
      }
      this.beat = {
        bpm: 60 / s,
        period: s,
        confidence: d ? Math.max(d.confidence, r.tempo.confidence * 0.8) : r.tempo.confidence,
        ref: r.beats[o],
        source: "analyse",
      };
    }
    beatLive(i) {
      const r = this.onsets.filter((M) => M.t > i - 10);
      if (r.length < 6) {
        this.beat.source === "direct" &&
          i - (r[r.length - 1]?.t ?? -99) > 4 &&
          (this.beat = { ...this.beat, bpm: null, confidence: 0, source: "aucune" });
        return;
      }
      const o = new Float32Array(151);
      for (let M = 0; M < r.length; M++)
        for (let P = M + 1; P < r.length; P++) {
          const H = r[P].t - r[M].t;
          if (H > 2.6) break;
          for (const y of [1, 2, 3]) {
            const D = H / y;
            if (D < 0.3 || D > 1.2) continue;
            const z = 60 / D,
              T = (r[M].strength + r[P].strength) / y;
            for (let X = Math.max(0, Math.round(z - 3) - 50); X <= Math.min(150, Math.round(z + 3) - 50); X++)
              o[X] += T * Math.exp(-0.5 * ((X + 50 - z) / 1.5) ** 2);
          }
        }
      let l = 0;
      for (let M = 1; M < 151; M++)
        o[M] * Math.exp(-0.5 * (Math.log2((M + 50) / 120) / 0.9) ** 2) >
          o[l] * Math.exp(-0.5 * (Math.log2((l + 50) / 120) / 0.9) ** 2) && (l = M);
      const s = l + 50,
        d = 60 / s;
      let f = 0,
        g = 0,
        m = 0;
      r.forEach((M) => {
        const P = M.strength * Math.exp(-(i - M.t) / 6),
          H = (2 * Math.PI * M.t) / d;
        ((f += P * Math.cos(H)), (g += P * Math.sin(H)), (m += P));
      });
      const p = Math.sqrt(f * f + g * g) / (m || 1),
        u = ((Math.atan2(g, f) / (2 * Math.PI)) * d + d) % d,
        v = o.reduce((M, P) => M + P, 0) || 1,
        h = (o[l] * 4) / v,
        b = borner(p * 1.2 - 0.2) * borner(h * 2.5) * borner((r.length - 4) / 6),
        A = Math.floor(i / d) * d + u;
      this.beat =
        b > 0.3
          ? { bpm: s, period: d, confidence: b, ref: A, source: "direct" }
          : { bpm: null, period: d, confidence: b, ref: A, source: "aucune" };
    }
    deviation(i) {
      if (!this.beat.bpm) return null;
      const r = (i - this.beat.ref) / this.beat.period;
      return r - Math.round(r);
    }
    getBeat() {
      return this.beat;
    }
    getStateMap() {
      const i = this.keysLive() && !this.state.isPlaying ? null : this.analysis,
        r = this.clock();
      if (i && !this.isMic()) {
        const o = i.stateWindow,
          l = Math.min(i.stateSeq.length - 1, Math.floor(r / o)),
          s = [],
          d = new Map();
        for (let f = 0; f <= l; f++)
          if ((s.push({ t: f * o, s: i.stateSeq[f] }), f > 0 && i.stateSeq[f] !== i.stateSeq[f - 1])) {
            const g = `${i.stateSeq[f - 1]}>${i.stateSeq[f]}`;
            d.set(g, (d.get(g) ?? 0) + 1);
          }
        return {
          states: i.states,
          trail: s,
          current: l >= 0 ? i.stateSeq[Math.max(0, l)] : 0,
          transitions: d,
          window: o,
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
    pushWindow(i) {
      const r = this.windowAcc;
      if (!r.n) return;
      const o = r.db / r.n,
        l = o < Math.min(-48, Math.max(-62, this.floorDb + 8)) + 2;
      let s = 0;
      if (l)
        (this.liveStates.length ||
          this.liveStates.push(this.makeLiveState(0, "Silence", new Array(18).fill(0), i)),
          this.liveStates[0].count++);
      else {
        const f = this.onsets.filter((b) => b.t > i - 1.25).length / 1.25,
          g = [
            ...r.mfcc.map((b) => (b / r.n) * FACTEUR_MFCC * 6),
            o / 6,
            (r.flat / r.n) * 8,
            r.cent / r.n,
            Math.sqrt(f) * 2,
            (r.harm / r.n) * 3,
            (r.low / r.n) * 3,
          ],
          m = this.featStats;
        m.n++;
        for (let b = 0; b < 18; b++) {
          const A = g[b] - m.mean[b];
          ((m.mean[b] += A / m.n), (m.m2[b] += A * (g[b] - m.mean[b])));
        }
        const p = g.map((b, A) => (b - m.mean[A]) / (m.n > 4 ? Math.sqrt(m.m2[A] / (m.n - 1)) || 1 : 3));
        let u = -1,
          v = 1 / 0;
        if (
          (this.liveStates.forEach((b, A) => {
            if (b.id === 0) return;
            let M = 0;
            for (let H = 0; H < 18; H++) M += (p[H] - b.centroid[H]) ** 2;
            const P = Math.sqrt(M / 18);
            P < v && ((v = P), (u = A));
          }),
          u < 0 || (v > 0.95 && this.liveStates.length < 10))
        ) {
          const b = this.liveStates.length || 1;
          (this.liveStates.length ||
            this.liveStates.push(this.makeLiveState(0, "Silence", new Array(18).fill(0), i)),
            this.liveStates.push(this.makeLiveState(b, "", p, i)),
            (u = this.liveStates.length - 1));
        }
        const h = this.liveStates[u];
        h.count++;
        for (let b = 0; b < 18; b++) ((h.sum[b] += p[b]), (h.centroid[b] = h.sum[b] / h.count));
        ((h.level = (h.level * (h.count - 1) + o) / h.count),
          (h.flatness = (h.flatness * (h.count - 1) + r.flat / r.n) / h.count),
          (h.onsetRate = (h.onsetRate * (h.count - 1) + f) / h.count),
          (h.harmonic = (h.harmonic * (h.count - 1) + r.harm / r.n) / h.count),
          (h.label =
            h.onsetRate > 1.6
              ? h.level > -22
                ? "Pulsé dense"
                : "Pulsé léger"
              : h.flatness > 0.3
                ? "Grain bruité"
                : h.harmonic > 0.35
                  ? "Tenue harmonique"
                  : h.level > -22
                    ? "Masse sonore"
                    : "Fond calme"),
          (s = h.id));
      }
      const d = this.liveTrail[this.liveTrail.length - 1];
      if (d && d.s !== s) {
        const f = `${d.s}>${s}`;
        (this.liveTransitions.set(f, (this.liveTransitions.get(f) ?? 0) + 1),
          this.liveStates.find((g) => g.id === s).visits++);
      }
      (this.liveTrail.push({ t: i, s }),
        this.liveTrail.length > 600 && this.liveTrail.shift(),
        (this.windowAcc = { n: 0, db: 0, flat: 0, cent: 0, harm: 0, low: 0, mfcc: new Array(12).fill(0) }));
    }
    makeLiveState(i, r, o, l) {
      return {
        id: i,
        label: r,
        color: COULEURS_CHAPITRES[i % COULEURS_CHAPITRES.length],
        count: 0,
        centroid: o.slice(),
        sum: new Array(18).fill(0),
        level: -60,
        flatness: 0,
        onsetRate: 0,
        harmonic: 0,
        firstAt: l,
        visits: 1,
      };
    }
    getInterpretation() {
      const i = Object.entries(this.classSmooth),
        r = i.reduce((s, [, d]) => s + d, 0) || 1,
        o = i
          .map(([s, d]) => ({ label: s, confidence: Math.round((d / r) * 100), note: "" }))
          .sort((s, d) => d.confidence - s.confidence),
        l = borner(this.heardSeconds / 8);
      return { classes: o, heard: this.heardSeconds, stability: l };
    }
    updateInterpretation(i, r, o) {
      const l = Math.exp(-r / 10),
        s = o.silence ? 0 : 1;
      ((this.stats.active = this.stats.active * l + s * (1 - l)),
        (this.stats.pitched = this.stats.pitched * l + (s && o.pitchConfidence > 0.9 ? 1 : 0) * (1 - l)),
        (this.stats.flat = this.stats.flat * l + (s ? o.flatness : this.stats.flat) * (1 - l)));
      const d = s ? enDecibels(Math.max(o.peakL, o.peakR)) - enDecibels(o.rms) : this.stats.crest;
      if (
        ((this.stats.crest = this.stats.crest * l + d * (1 - l)),
        o.pitch && o.pitchConfidence > 0.9 && this.stats.lastPitch)
      ) {
        const h = Math.abs(12 * Math.log2(o.pitch / this.stats.lastPitch)) / Math.max(r, 0.008);
        this.stats.glide = this.stats.glide * l + Math.min(80, h) * (1 - l);
      }
      ((this.stats.lastPitch = o.pitch && o.pitchConfidence > 0.9 ? o.pitch : 0),
        s && (this.heardSeconds += r));
      const f = this.onsets.filter((h) => h.t > i - 8).length / 8,
        g = this.pauses.filter((h) => h.start > i - 15 && h.end - h.start < 1).length,
        m = this.beat.bpm ? this.beat.confidence : 0,
        p = this.stats.active > 0.05 ? this.stats.pitched / this.stats.active : 0,
        u = {
          Silence: borner((0.12 - this.stats.active) * 10),
          Impacts:
            borner((this.stats.crest - 12) / 12) * 0.45 +
            borner((1.5 - f) / 1.5) * 0.25 * (f > 0.05 ? 1 : 0.3) +
            borner((0.85 - this.stats.active) * 1.4) * 0.3,
          Voix: borner(g / 6) * 0.3 + borner(p * 1.6) * 0.25 + borner(this.stats.glide / 40) * 0.3 - m * 0.25,
          Musique:
            m * 0.6 +
            borner(p * 1.5) * 0.2 * borner(1 - this.stats.glide / 50) +
            borner((0.25 - this.stats.flat) * 3) * 0.1,
          Ambiance:
            borner((this.stats.flat - 0.12) / 0.25) * 0.45 +
            borner(this.stats.active * 1.2) * 0.2 +
            borner((14 - this.stats.crest) / 10) * 0.2 -
            p * 0.2,
        },
        v = 1 - Math.exp(-r / 1.5);
      Object.keys(u).forEach(
        (h) => (this.classSmooth[h] = this.classSmooth[h] * (1 - v) + Math.max(0.01, u[h]) * v),
      );
    }
    peek() {
      return this.frame;
    }
    pushEvent(i) {
      (this.liveEvents.push(i), this.liveEvents.length > 24 && this.liveEvents.shift(), this.onEvent?.(i));
    }
    sample() {
      const i = this.ctx;
      if (!i || !this.analyser || !this.leftAnalyser || !this.rightAnalyser) return this.frame;
      if (!(this.keysLive() || this.state.isPlaying || this.state.status === "listening")) return this.frame;
      const o = this.clock(),
        l = borner(o - this.lastSampleTime, 0.001, 0.1);
      this.lastSampleTime = o;
      const s = i.sampleRate,
        d = s / 2;
      (this.analyser.getFloatFrequencyData(this.freqDb),
        this.rawAnalyser.getFloatFrequencyData(this.rawDb),
        this.leftAnalyser.getFloatTimeDomainData(this.waveL),
        this.rightAnalyser.getFloatTimeDomainData(this.waveR),
        this.midAnalyser.getFloatFrequencyData(this.midDb),
        this.sideAnalyser.getFloatFrequencyData(this.sideDb),
        this.kAnalyser.getFloatTimeDomainData(this.kWave));
      const f = this.waveL.length;
      let g = 0,
        m = 0,
        p = 0,
        u = 0,
        v = 0,
        h = 0;
      for (let le = 0; le < f; le++) {
        const ue = this.waveL[le],
          ze = this.waveR[le];
        ((g += ue * ue),
          (m += ze * ze),
          (v += ue * ze),
          Math.abs(ue) > p && (p = Math.abs(ue)),
          Math.abs(ze) > u && (u = Math.abs(ze)));
        const Ee = (ue + ze) * 0.5;
        (le && Ee >= 0 != this.waveMono[le - 1] >= 0 && h++, (this.waveMono[le] = Ee));
      }
      const b = Math.sqrt(g / f),
        A = Math.sqrt(m / f),
        M = (b + A) / 2,
        P = v / (Math.sqrt(g * m) + 1e-12);
      let H = 0;
      for (let le = 0; le < this.kWave.length; le++) H += this.kWave[le] * this.kWave[le];
      ((H = (H / this.kWave.length) * 2),
        (this.momentaryMs += (H - this.momentaryMs) * (1 - Math.exp(-l / 0.4))),
        (this.shortMs += (H - this.shortMs) * (1 - Math.exp(-l / 3))));
      const y = -0.691 + 10 * Math.log10(this.momentaryMs + 1e-12),
        D = -0.691 + 10 * Math.log10(this.shortMs + 1e-12),
        z = this.freqDb.length;
      let T = 0,
        X = 0,
        S = 0,
        q = 0,
        F = 0,
        k = 0;
      for (let le = 0; le < z; le++) {
        const ue = borner((this.freqDb[le] + 92) / 86);
        this.freq[le] = ue ** 1.35;
        const ze = 10 ** (this.freqDb[le] / 10),
          Ee = (le / z) * d;
        (le > 0 && ((q += ze), (F += Ee * ze), (k += Math.log(ze + 1e-14))),
          Ee < 250 ? (T += ue) : Ee < 2200 ? (X += ue) : Ee < 14e3 && (S += ue));
      }
      const U = q > 1e-14 ? F / q : 0,
        B = borner(Math.exp(k / (z - 1)) / (q / (z - 1) + 1e-14)),
        C = T + X + S + 1e-6,
        E = this.midDb.length;
      for (let le = 0; le < NB_BANDES_STEREO; le++) {
        const ue = 40 * 400 ** (le / NB_BANDES_STEREO),
          ze = 40 * (16e3 / 40) ** ((le + 1) / NB_BANDES_STEREO),
          Ee = Math.max(1, Math.floor((ue / d) * E)),
          Ve = Math.max(Ee + 1, Math.ceil((ze / d) * E));
        let De = 0,
          Be = 0;
        for (let Re = Ee; Re < Ve && Re < E; Re++)
          ((De += 10 ** (this.midDb[Re] / 10)), (Be += 10 ** (this.sideDb[Re] / 10)));
        ((this.midBands[le] = borner((10 * Math.log10(De + 1e-14) + 95) / 80)),
          (this.sideBands[le] = borner((10 * Math.log10(Be + 1e-14) + 95) / 80)));
      }
      let L = 0;
      const R = this.rawDb.length;
      for (let le = 2; le < R - 1; le++) {
        const ue = Math.log(1 + 100 * 10 ** (this.rawDb[le] / 20)),
          ze = Math.max(this.prevRaw[le - 1], this.prevRaw[le], this.prevRaw[le + 1]);
        ((L += Math.max(0, ue - ze)), (this.prevRaw[le] = ue));
      }
      L /= R;
      const j = enDecibels(M);
      ((this.floorDb = j < this.floorDb ? j * 0.3 + this.floorDb * 0.7 : this.floorDb + l * 0.4),
        (this.floorDb = borner(this.floorDb, -100, -10)));
      const V = Math.min(-48, Math.max(-62, this.floorDb + 8)),
        W = j < V;
      (this.fluxRecent.push(L), this.fluxRecent.length > 24 && this.fluxRecent.shift());
      const N = this.fluxRecent.slice().sort((le, ue) => le - ue),
        Z = N[Math.floor(N.length / 2)] ?? 0;
      let G = 0;
      for (
        !W &&
          L > Z * 1.6 + 0.012 &&
          o - this.lastOnsetAt > 0.07 &&
          j > this.floorDb + 9 &&
          ((G = borner(L * 8)),
          (this.lastOnsetAt = o),
          // un morceau analysé donne ses temps (même avant le premier temps) ; sinon, le pouls s'estime en direct
          this.beat.source !== "analyse" && !this.aDesTemps() ? this.beatLive(o) : this.beatFromAnalysis(o),
          this.onsets.push({ t: o, strength: G, dev: this.deviation(o) }),
          this.onsets.length > 120 && this.onsets.shift(),
          this.pushEvent({
            t: o,
            kind: "attack",
            intensity: G,
            label: G > 0.45 ? "Attaque franche" : "Attaque douce",
            note: `${j.toFixed(0)} dBFS`,
          })),
          (this.beat.source === "analyse" || this.aDesTemps()) &&
            Math.floor(o * 4) !== Math.floor((o - l) * 4) &&
            this.beatFromAnalysis(o),
          Math.max(p, u) > 0.95 &&
            o - this.lastPeakAt > 0.3 &&
            ((this.lastPeakAt = o),
            this.pushEvent({
              t: o,
              kind: "peak",
              intensity: 1,
              label: "Crête à la limite",
              note: `${enDecibels(Math.max(p, u)).toFixed(1)} dBFS`,
            })),
          this.localMax.push({ t: o, v: j });
        this.localMax.length && this.localMax[0].t < o - 3;
      )
        this.localMax.shift();
      const Y = this.localMax.reduce((le, ue) => Math.max(le, ue.v), -120),
        _ = j < Y - 24 && j < V + 20,
        ne = W || _;
      (ne &&
        this.pauseStart < 0 &&
        ((this.pauseStart = o), (this.pauseDepth = 0), (this.pauseKind = W ? "silence" : "dip")),
        ne
          ? ((this.pauseDepth = Math.max(this.pauseDepth, Y - j)), W && (this.pauseKind = "silence"))
          : this.pauseStart >= 0 &&
            (o - this.pauseStart >= 0.12 &&
              (this.pauses.push({
                start: this.pauseStart,
                end: o,
                depth: borner(this.pauseDepth / 50),
                kind: this.pauseKind,
              }),
              this.pauses.length > 200 && this.pauses.shift(),
              o - this.pauseStart > 0.6 &&
                this.pushEvent({
                  t: this.pauseStart,
                  kind: "silence",
                  intensity: 0.2,
                  label: this.pauseKind === "silence" ? "Silence" : "Respiration",
                  note: `${(o - this.pauseStart).toFixed(1)} s`,
                })),
            (this.pauseStart = -1)));
      let ie = null,
        ge = 0;
      if (!W && M > 0.003) {
        const [le, ue] = this.pitchDetector.findPitch(this.waveMono, s);
        ((ge = ue), ue > 0.85 && le > 50 && le < 1500 && (ie = le));
      }
      let Xe = 0;
      if (!W) {
        const ue = [];
        let ze = 0;
        for (let De = 0; De < f; De++)
          ((ze += (Math.abs(this.waveMono[De]) - ze) * 0.08), De % 24 === 0 && ue.push(ze));
        let Ee = 0;
        (ue.forEach((De) => (Ee += De)), (Ee /= ue.length));
        let Ve = 0;
        for (let De = 2; De < ue.length; De++) Ve += Math.abs(ue[De] - 2 * ue[De - 1] + ue[De - 2]);
        Xe = borner((Ve / ue.length / (Ee + 1e-6)) * 3.2);
      }
      const Ae = {
        rms: M,
        rmsL: b,
        rmsR: A,
        peakL: p,
        peakR: u,
        freq: this.freq,
        waveL: this.waveL,
        waveR: this.waveR,
        low: T / C,
        mid: X / C,
        high: S / C,
        centroid: U,
        nyquist: d,
        sampleRate: s,
        flatness: B,
        width: borner((Math.sqrt(Math.max(0, (g + m) / 2 - v)) / (Math.sqrt((g + m) / 2) + 1e-9)) * 1.4),
        correlation: P,
        zcr: h / f,
        pitch: ie,
        pitchConfidence: ge,
        onset: G,
        silence: W,
        midBands: this.midBands,
        sideBands: this.sideBands,
        momentary: y,
        shortTerm: D,
        roughness: Xe,
        mfcc: this.mfcc,
        time: o,
      };
      ((this.frame = Ae), this.updateInterpretation(o, l, Ae));
      const Me = performance.now();
      if (Me - this.lastHistoryWall >= 1e3 / IMAGES_HISTORIQUE_PAR_SECONDE - 2) {
        this.lastHistoryWall = Me;
        const le = this.history,
          ue = le.head;
        if (!W) {
          ((Meyda.bufferSize = 1024),
            (Meyda.sampleRate = s),
            (Meyda.numberOfMFCCCoefficients = 13),
            this.mfccBuf.set(this.waveMono.subarray(f - 1024)));
          const De = Meyda.extract("mfcc", this.mfccBuf);
          if (De)
            for (let Be = 0; Be < 12; Be++) this.mfcc[Be] = Number.isFinite(De[Be + 1]) ? De[Be + 1] : 0;
        }
        ((le.time[ue] = o),
          (le.levels[ue] = borner(M * 2.2)),
          (le.peaksLeft[ue] = p),
          (le.peaksRight[ue] = u),
          (le.low[ue] = Ae.low),
          (le.mid[ue] = Ae.mid),
          (le.high[ue] = Ae.high),
          (le.width[ue] = Ae.width),
          (le.flux[ue] = borner(L * 9)),
          (le.centroid[ue] = borner(U / 12e3)),
          (le.flatness[ue] = B),
          (le.pitch[ue] = ie ?? 0),
          (le.roughness[ue] = Xe),
          (le.loudness[ue] = y));
        let ze = 0;
        le.chroma.fill(0, ue * 12, ue * 12 + 12);
        for (let De = Math.ceil((55 * z) / d); De < Math.min(z, (5200 * z) / d); De++) {
          const Be = Math.round(69 + 12 * Math.log2((De * d) / z / 440));
          let Re = this.freq[De] ** 3;
          ((le.chroma[ue * 12 + (Be % 12)] += Re), (ze += Re));
        }
        for (let De = 0; De < 12; De++) le.chroma[ue * 12 + De] /= ze + 1e-8;
        for (let De = 0; De < NB_BANDES_AFFICHAGE; De++) {
          const Be = frequenceDeBande(De - 0.5),
            Re = frequenceDeBande(De + 0.5),
            Se = Math.max(1, Math.floor((Be / d) * z)),
            Qe = Math.max(Se + 1, Math.ceil((Re / d) * z));
          let Ge = 0;
          for (let Ue = Se; Ue < Qe && Ue < z; Ue++) this.freq[Ue] > Ge && (Ge = this.freq[Ue]);
          ((this.smoothSpectrum[De] = this.smoothSpectrum[De] * 0.35 + Ge * 0.65),
            (le.spectra[ue * NB_BANDES_AFFICHAGE + De] = this.smoothSpectrum[De]));
        }
        ((le.head = (le.head + 1) % TAILLE_HISTORIQUE),
          (le.count = Math.min(TAILLE_HISTORIQUE, le.count + 1)));
        const Ee = this.windowAcc;
        (Ee.n++,
          (Ee.db += j),
          (Ee.flat += B),
          (Ee.cent += Math.log2(Math.max(50, U))),
          (Ee.harm += ge > 0.9 ? 1 : 0),
          (Ee.low += Ae.low));
        for (let De = 0; De < 12; De++) Ee.mfcc[De] += this.mfcc[De];
        const Ve = Math.floor(o / 0.5);
        Ve !== this.lastStateWindow &&
          (this.lastStateWindow >= 0 && (this.isMic() || this.keysLive() || !this.analysis)
            ? this.pushWindow(o)
            : (this.windowAcc = {
                n: 0,
                db: 0,
                flat: 0,
                cent: 0,
                harm: 0,
                low: 0,
                mfcc: new Array(12).fill(0),
              }),
          (this.lastStateWindow = Ve));
      }
      return Ae;
    }
    openPause() {
      return this.pauseStart >= 0
        ? { start: this.pauseStart, kind: this.pauseKind, depth: borner(this.pauseDepth / 50) }
        : null;
    }
    consumeEvents() {
      const i = this.liveEvents.slice();
      return ((this.liveEvents = []), i);
    }
    dispose() {
      (this.timer && window.clearInterval(this.timer),
        ++this.generation,
        (this.pendingPlay = !1),
        this.stopMic(),
        this.stopSource(),
        this.ctx?.close().catch(() => {}),
        (this.ctx = null));
    }
  }
  function quantileEchantillonne(n, i) {
    const r = Math.max(1, Math.floor(n.length / 2e3)),
      o = [];
    for (let l = 0; l < n.length; l += r) o.push(n[l]);
    return (o.sort((l, s) => l - s), o[Math.floor(i * (o.length - 1))] ?? 0);
  }

  Object.assign(R, { FREQUENCES_EGALISEUR, MIXAGE_PAR_DEFAUT, MoteurAudio, PRESETS_EGALISEUR });
})(window.Resonance);
