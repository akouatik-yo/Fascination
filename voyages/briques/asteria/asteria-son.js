/* Astéria — le son : une nappe Web Audio pour tout le module (trois oscillateurs, bruit filtré,
   notes de cloche au hasard), modulée par l'avancée du voyage. */
class SonNappe {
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
      this.ctx = new g();
    } catch {
      return;
    }
    const t = this.ctx;
    ((this.master = t.createGain()),
      (this.master.gain.value = 0),
      this.master.connect(t.destination),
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
  tint(t, A) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const n = this.ctx.currentTime;
    if (!this.muted && n >= this.lastNote && this.master) {
      const l = this.ctx,
        u = l.createGain(),
        o = l.createOscillator(),
        i = l.createStereoPanner(),
        g = [3, 4, 4.5, 6, 8, 9, 12][Math.floor(Math.random() * 7)];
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
        (this.lastNote = n + 3.1 + Math.random() * 5));
    }
    const p = 55 * Math.pow(1.5, t * 0.8);
    ((this.baseFreq += (p - this.baseFreq) * 0.2),
      this.oscillators.forEach((l, u) => {
        if (l.type === "sine" || l.type === "triangle") {
          const o = [1, 1.5, 2],
            i = Math.floor(u / 2);
          u % 2 === 0 && l.frequency.setTargetAtTime(this.baseFreq * (o[i] ?? 1), n, 2.5);
        }
      }),
      this.filter?.frequency.setTargetAtTime(240 + A * 900 + t * 300, n, 3),
      this.noiseGain?.gain.setTargetAtTime(0.03 + A * 0.06, n, 3));
  }
  setMuted(t) {
    !this.ctx ||
      !this.master ||
      this.muted === t ||
      ((this.muted = t),
      this.master.gain.cancelAndHoldAtTime?.(this.ctx.currentTime),
      this.master.gain.setTargetAtTime(t ? 0 : 0.5, this.ctx.currentTime, 1.2));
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
