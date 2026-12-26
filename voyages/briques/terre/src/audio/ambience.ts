/**
 * Ambiance d'atelier, paysages sonores météo et musique évolutive
 * pour le Tour du Monde (WebAudio, 100 % synthétisés, aucun fichier externe).
 *
 *  - Espace : murmure du monde, résonances douces, bois de l'atelier.
 *  - Météo de près : vent modulé par la vitesse réelle, pluie en crépitement fin,
 *    tonnerre retardé selon la distance à l'éclair (vitesse du son), silence feutré de la neige,
 *    calme étrange et profond dans l'œil d'un cyclone.
 *  - Tour du monde : nappes harmoniques génératives lentes qui évoluent avec la latitude et la lumière.
 */
import type { WeatherSample } from "../weather/types";

export class Ambience {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private murmurGain!: GainNode;
  private windGain!: GainNode;
  private windFilter!: BiquadFilterNode;
  private rainGain!: GainNode;
  private rainFilter!: BiquadFilterNode;
  private musicGain!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timers: number[] = [];
  private tourMusic = false;
  private chordStep = 0;
  private lastThunderSec = -10;
  volume = 0.5;

  get on() {
    return !!this.ctx;
  }

  start() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.gain.linearRampToValueAtTime(this.volume, ctx.currentTime + 2);
    this.master.connect(ctx.destination);

    // Bruit rose doux (4 s en boucle)
    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02;
      d[i] = b * 3.5;
    }
    this.noiseBuf = noise;

    // 1. Souffle d'atelier & murmure du monde
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    this.murmurGain = ctx.createGain();
    this.murmurGain.gain.value = 0.2;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 180;
    lfo.connect(lg).connect(lp.frequency);
    src.connect(lp).connect(this.murmurGain).connect(this.master);
    src.start();
    lfo.start();

    // 2. Vent météo (filtre passe-bande qui monte en fréquence quand la tempête souffle)
    const wSrc = ctx.createBufferSource();
    wSrc.buffer = noise;
    wSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass";
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 2.4;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0001;
    wSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wSrc.start();

    // 3. Pluie fine (passe-haut doux)
    const rSrc = ctx.createBufferSource();
    rSrc.buffer = noise;
    rSrc.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = "highpass";
    this.rainFilter.frequency.value = 1450;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0001;
    rSrc.connect(this.rainFilter).connect(this.rainGain).connect(this.master);
    rSrc.start();

    // 4. Bus musique évolutive du Tour du Monde
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.0001;
    const musLp = ctx.createBiquadFilter();
    musLp.type = "lowpass";
    musLp.frequency.value = 1100;
    this.musicGain.connect(musLp).connect(this.master);

    // Progression harmonique lente et méditative (modes lydien / dorien)
    const chords = [
      [130.81, 196.0, 246.94, 293.66], // Cmaj9
      [110.0, 164.81, 220.0, 261.63], // Am9
      [146.83, 220.0, 261.63, 329.63], // Dm9
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 246.94, 293.66, 369.99], // Em9
    ];

    const playPad = () => {
      const t = ctx.currentTime;
      if (this.tourMusic) {
        const ch = chords[this.chordStep++ % chords.length];
        for (let k = 0; k < ch.length; k++) {
          const o = ctx.createOscillator();
          o.type = k === 0 ? "sine" : "triangle";
          o.frequency.value = ch[k];
          const e = ctx.createGain();
          const amp = k === 0 ? 0.075 : 0.032;
          e.gain.setValueAtTime(0.0001, t);
          e.gain.linearRampToValueAtTime(amp, t + 4.5);
          e.gain.exponentialRampToValueAtTime(0.0001, t + 13.5);
          o.connect(e).connect(this.musicGain);
          o.start(t);
          o.stop(t + 14.0);
        }
      }
      this.timers[2] = window.setTimeout(playPad, 9500);
    };

    // Résonances lointaines de l'atelier
    const chime = () => {
      const t = ctx.currentTime;
      const notes = [110, 146.8, 164.8, 220, 246.9, 329.6];
      const f = notes[Math.floor(Math.random() * notes.length)];
      for (const [mult, amp] of [[1, 0.04], [2.01, 0.014], [3.02, 0.005]]) {
        const o = ctx.createOscillator();
        o.frequency.value = f * mult;
        const e = ctx.createGain();
        e.gain.setValueAtTime(0, t);
        e.gain.linearRampToValueAtTime(amp, t + 2.5);
        e.gain.exponentialRampToValueAtTime(0.0001, t + 11);
        o.connect(e).connect(this.master);
        o.start(t);
        o.stop(t + 11.2);
      }
      this.timers[0] = window.setTimeout(chime, 7500 + Math.random() * 9500);
    };

    // Craquements de bois
    const creak = () => {
      const t = ctx.currentTime;
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const s = ctx.createBufferSource();
        s.buffer = this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 900 + Math.random() * 1500;
        bp.Q.value = 14;
        const e = ctx.createGain();
        const at = t + i * (0.05 + Math.random() * 0.09);
        e.gain.setValueAtTime(0.0001, at);
        e.gain.exponentialRampToValueAtTime(0.35, at + 0.004);
        e.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
        s.connect(bp).connect(e).connect(this.master);
        s.start(at, Math.random() * 3, 0.1);
      }
      this.timers[1] = window.setTimeout(creak, 9000 + Math.random() * 16000);
    };

    chime();
    playPad();
    this.timers[1] = window.setTimeout(creak, 3500);
  }

  /** Déclenche un grondement de tonnerre retardé selon la distance à l'éclair (vitesse du son). */
  triggerThunder(distanceKm: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastThunderSec < 3.5) return;
    this.lastThunderSec = now;
    // Retard réaliste plafonné à 3,5 s pour la maquette
    const delay = Math.min(3.5, Math.max(0.25, distanceKm / 45));
    const amp = Math.max(0.06, 0.42 * Math.exp(-distanceKm / 180));
    const at = now + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(190, at);
    lp.frequency.exponentialRampToValueAtTime(52, at + 3.2);
    const e = this.ctx.createGain();
    e.gain.setValueAtTime(0.0001, at);
    e.gain.linearRampToValueAtTime(amp, at + 0.18);
    e.gain.exponentialRampToValueAtTime(0.0001, at + 3.4);
    s.connect(lp).connect(e).connect(this.master);
    s.start(at, 0, 3.6);
  }

  /** Adapte tout le mixage sonore au lieu regardé : espace, vent, pluie, neige, œil du cyclone, Tour du Monde. */
  setContext(camDist: number, weather: WeatherSample | null, tourActive: boolean) {
    this.tourMusic = tourActive;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const closeK = Math.max(0, Math.min(1, (0.45 - camDist) / 0.35));
    const space = Math.min(1, Math.max(0, (camDist - 0.15) / 1.5));

    // Calme étrange dans l'œil d'un cyclone ou silence feutré de la neige !
    const inEye = Boolean(weather?.inEye);
    const snowSilence = Boolean(weather && weather.snow > 0.35 && weather.temp < 1);
    const quietK = inEye ? 0.18 : snowSilence ? 0.45 : 1.0;

    this.murmurGain.gain.setTargetAtTime((0.12 + space * 0.14) * (inEye ? 0.35 : 1), t, 0.35);
    this.musicGain.gain.setTargetAtTime(tourActive ? 0.65 : 0.0001, t, 1.2);

    if (weather && closeK > 0.02) {
      const wNorm = Math.min(1, weather.windSpeed / 40);
      this.windGain.gain.setTargetAtTime(Math.max(0.0001, closeK * wNorm * 0.26 * quietK), t, 0.35);
      this.windFilter.frequency.setTargetAtTime(220 + wNorm * 620, t, 0.35);
      const isRain = weather.rain > 1.2 && weather.temp >= 1.2 && !inEye;
      this.rainGain.gain.setTargetAtTime(isRain ? Math.min(0.18, closeK * (weather.rain / 25) * 0.16) : 0.0001, t, 0.35);
    } else {
      this.windGain.gain.setTargetAtTime(0.0001, t, 0.4);
      this.rainGain.gain.setTargetAtTime(0.0001, t, 0.4);
    }
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }

  /** Silence pendant que la page dort (l'ambiance reprend au réveil si elle était en marche). */
  hush(on: boolean) {
    if (on) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  stop() {
    this.timers.forEach(clearTimeout);
    void this.ctx?.close();
    this.ctx = null;
  }
}
