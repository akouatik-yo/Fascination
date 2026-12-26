/* Astéria — le son : une nappe Web Audio pour tout le module (trois oscillateurs, bruit filtré,
   notes de cloche au hasard), modulée par l'avancée du voyage, et teintée par la destination (B6) :
   chaque destination a un caractère (racine, filtre, souffle, cloches, éventuellement un battement), choisi dans
   PROFILS_SON par son identifiant, à défaut par sa famille. Les changements glissent (constantes de temps de 2 à 3 s). */
const PROFILS_SON = {
  // racine : fréquence de base (Hz) ; filtre : coupure moyenne ; souffle : bruit ; cloches : rapports et densité ; gain : niveau
  cosmos: { racine: 55, filtre: 0, souffle: 1, cloches: [3, 4, 4.5, 6, 8, 9, 12], densite: 1, gain: 1 },
  nebula: { racine: 49, filtre: -60, souffle: 1.25, cloches: [3, 4, 5, 6, 7.5, 10], densite: 0.8, gain: 1 },
  universe: { racine: 46, filtre: -80, souffle: 0.9, cloches: [4, 6, 8, 12], densite: 0.5, gain: 0.95 },
  blackhole: { racine: 36.7, filtre: -140, souffle: 1.4, cloches: [2, 3], densite: 0.35, gain: 1.05 },
  lightspeed: { racine: 73.4, filtre: 220, souffle: 2.2, cloches: [4, 6, 8, 9], densite: 0.7, gain: 1 },
  pulsar: { racine: 41.2, filtre: -40, souffle: 0.7, cloches: [6, 9], densite: 0.3, gain: 0.95, battement: 1.4 },
  aurora: { racine: 65.4, filtre: 120, souffle: 1.8, cloches: [6, 8, 9, 12, 16], densite: 1.5, gain: 0.95 },
  eclipse: { racine: 43.7, filtre: -120, souffle: 0.45, cloches: [3, 4.5], densite: 0.25, gain: 0.85 },
  solar: { racine: 58.3, filtre: 40, souffle: 0.9, cloches: [3, 4, 5, 6, 8], densite: 1.2, gain: 1 },
  // Hélios : une nappe très grave, presque sans cloches (le Soleil ne sonne pas, il gronde doucement)
  soleil: { racine: 32.7, filtre: -150, souffle: 0.75, cloches: [2, 3, 4], densite: 0.22, gain: 0.95 },
  fiction: { racine: 61.7, filtre: 60, souffle: 0.9, cloches: [3, 4, 4.5, 6, 9], densite: 1.1, gain: 1 },
};
class SonNappe {
  profil = PROFILS_SON.cosmos;
  lieu = "";
  prochainBattement = 0;
  ctx = null;
  master = null;
  filter = null;
  oscillators = [];
  noiseGain = null;
  enabled = false;
  baseFreq = 55;
  muted = false;
  lastNote = 0;
  get active() {
    return this.enabled;
  }
  start() {
    if (this.enabled) return;
    try {
      const g = window.AudioContext || window.webkitAudioContext;
      this.ctx = new g({ latencyHint: 0.1 });
    } catch {
      return;
    }
    const t = this.ctx;
    ((this.master = t.createGain()),
      (this.master.gain.value = 0),
      this.master.connect(window.SORTIE_AUDIO ? SORTIE_AUDIO.creer(t, { reglages: { ajustement: -0.85 } }).entree : t.destination),
      (this.filter = t.createBiquadFilter()),
      (this.filter.type = "lowpass"),
      (this.filter.frequency.value = 320),
      (this.filter.Q.value = 0.6),
      this.filter.connect(this.master));
    const A = [55, 82.41, 110.2],
      n = [0.16, 0.1, 0.05];
    A.forEach((g, d) => {
      const O = t.createOscillator();
      ((O.type = d === 2 ? "triangle" : "sine"), (O.frequency.value = g));
      const I = t.createGain();
      I.gain.value = n[d];
      const b = t.createOscillator();
      ((b.type = "sine"), (b.frequency.value = 0.05 + d * 0.03));
      const H = t.createGain();
      ((H.gain.value = n[d] * 0.45),
        b.connect(H),
        H.connect(I.gain),
        O.connect(I),
        I.connect(this.filter),
        O.start(),
        b.start(),
        this.oscillators.push(O, b));
    });
    const p = t.sampleRate * 3,
      l = t.createBuffer(1, p, t.sampleRate),
      u = l.getChannelData(0);
    let o = 0;
    for (let g = 0; g < p; g++) {
      const d = Math.random() * 2 - 1;
      ((o = o * 0.97 + d * 0.03), (u[g] = o * 2.4));
    }
    const i = t.createBufferSource();
    ((i.buffer = l),
      (i.loop = true),
      (this.noiseGain = t.createGain()),
      (this.noiseGain.gain.value = 0.05),
      i.connect(this.noiseGain),
      this.noiseGain.connect(this.filter),
      i.start(),
      (this.muted = false),
      (this.lastNote = 0),
      (this.enabled = true),
      this.master.gain.cancelScheduledValues(t.currentTime),
      this.master.gain.setValueAtTime(0, t.currentTime),
      this.master.gain.linearRampToValueAtTime(0.5, t.currentTime + 6));
  }
  // la destination courante : choisit le profil (identifiant, sinon famille donnée par le moteur)
  lieuCourant(id, famille) {
    if (id === this.lieu) return;
    this.lieu = id;
    this.profil = PROFILS_SON[id] || PROFILS_SON[famille] || PROFILS_SON.cosmos;
    if (this.ctx && this.master && !this.muted)
      this.master.gain.setTargetAtTime(0.5 * (this.profil.gain ?? 1), this.ctx.currentTime, 2);
  }
  // un battement sourd et régulier (pulsar) : une courte note grave qui retombe
  battre(n) {
    const l = this.ctx,
      u = l.createGain(),
      o = l.createOscillator();
    ((o.type = "sine"),
      o.frequency.setValueAtTime(96, n),
      o.frequency.exponentialRampToValueAtTime(38, n + 0.18),
      u.gain.setValueAtTime(1e-4, n),
      u.gain.exponentialRampToValueAtTime(0.16, n + 0.012),
      u.gain.exponentialRampToValueAtTime(1e-4, n + 0.26),
      o.connect(u),
      u.connect(this.master),
      o.start(n),
      o.stop(n + 0.3),
      (o.onended = () => {
        (o.disconnect(), u.disconnect());
      }));
  }
  tint(t, A) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const n = this.ctx.currentTime,
      P = this.profil;
    if (P.battement && !this.muted) {
      const pas = 1 / P.battement;
      if (this.prochainBattement < n - 1) this.prochainBattement = n + 0.05;
      while (this.prochainBattement < n + 0.3) {
        this.battre(this.prochainBattement);
        this.prochainBattement += pas;
      }
    }
    if (!this.muted && n >= this.lastNote && this.master) {
      const l = this.ctx,
        u = l.createGain(),
        o = l.createOscillator(),
        i = l.createStereoPanner(),
        g = P.cloches[Math.floor(Math.random() * P.cloches.length)];
      ((o.frequency.value = this.baseFreq * g),
        (i.pan.value = Math.sin(n * 0.73) * 0.66),
        u.gain.setValueAtTime(1e-5, n),
        u.gain.exponentialRampToValueAtTime(0.026, n + 1.35),
        u.gain.exponentialRampToValueAtTime(1e-5, n + 11),
        o.connect(u),
        u.connect(i),
        i.connect(this.master),
        o.start(),
        o.stop(n + 11.1),
        (o.onended = () => {
          (o.disconnect(), u.disconnect(), i.disconnect());
        }),
        (this.lastNote = n + (3.1 + Math.random() * 5) / P.densite));
    }
    const p = P.racine * Math.pow(1.5, t * 0.8);
    ((this.baseFreq += (p - this.baseFreq) * 0.2),
      this.oscillators.forEach((l, u) => {
        if (l.type === "sine" || l.type === "triangle") {
          const o = [1, 1.5, 2],
            i = Math.floor(u / 2);
          u % 2 === 0 && l.frequency.setTargetAtTime(this.baseFreq * (o[i] ?? 1), n, 2.5);
        }
      }),
      this.filter?.frequency.setTargetAtTime(Math.max(120, 240 + P.filtre + A * 900 + t * 300 + (this.gonflement || 0) * 520), n, 3),
      this.noiseGain?.gain.setTargetAtTime((0.03 + A * 0.06 + (this.gonflement || 0) * 0.11) * P.souffle, n, 3));
  }
  // gonflement du souffle et du filtre quand la scène le demande (éruption d'Hélios) : v de 0 à 1 ; appliqué par tint(),
  // dont les constantes de temps (3 s) adoucissent la montée et la retombée
  gonfler(v) {
    this.gonflement = Math.max(0, Math.min(1, +v || 0));
  }
  // la page Terre a son propre son : la nappe s'éteint en fondu, puis le contexte s'arrête
  dormir() {
    this.setMuted(true);
    this.endormi = true;
    clearTimeout(this.arret);
    this.arret = setTimeout(() => this.endormi && this.ctx?.suspend().catch(() => {}), 5000);
  }
  reveiller() {
    if (!this.endormi) return;
    this.endormi = false;
    clearTimeout(this.arret);
    this.ctx?.state === "suspended" && this.ctx.resume().catch(() => {});
    this.setMuted(false);
  }
  setMuted(t) {
    this.endormi ||
      !this.ctx ||
      !this.master ||
      this.muted === t ||
      ((this.muted = t),
      this.master.gain.cancelAndHoldAtTime?.(this.ctx.currentTime),
      this.master.gain.setTargetAtTime(t ? 0 : 0.5 * (this.profil.gain ?? 1), this.ctx.currentTime, 1.2));
  }
  stop() {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx;
    this.master?.gain.setTargetAtTime(0, t.currentTime, 1.5);
    const A = this.oscillators;
    (window.setTimeout(() => {
      (A.forEach((n) => {
        try {
          n.stop();
        } catch {}
      }),
        t.close().catch(() => {}));
    }, 2200),
      (this.ctx = null),
      (this.master = null),
      (this.filter = null),
      (this.oscillators = []),
      (this.noiseGain = null),
      (this.enabled = false));
  }
}
