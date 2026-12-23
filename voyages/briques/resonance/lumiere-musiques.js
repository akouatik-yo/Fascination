/* Lumière — Musiques de synthèse Web Audio des spectacles (6 styles, deuxième collection, théâtres graphiques).
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('musiques', function (interne) {
// ---------------------------------------------------------------------------
// src/lib/audio (d'origine) — musiques de synthèse des 6 grands spectacles
// ---------------------------------------------------------------------------
// Synthétiseur musical Web Audio autonome (aucun fichier audio externe).
// 6 styles distincts liés aux phrases, entrées, montées, ruptures et silences de chaque tableau.
const CHORD_BANK = {
    arena: {
        chords: [[110, 130.81, 164.81], [87.31, 110, 130.81], [130.81, 164.81, 196], [98, 123.47, 146.83]], // Am F C G
        roots: [55, 43.65, 65.41, 49],
    },
    intime: {
        chords: [[146.83, 174.61, 220, 261.63], [116.54, 146.83, 174.61, 220], [130.81, 164.81, 196, 246.94], [110, 130.81, 164.81, 196]], // Dm7 Bbmaj7 Cmaj7 Am7
        roots: [73.42, 58.27, 65.41, 55],
    },
    cathedral: {
        chords: [[130.81, 155.56, 196], [103.83, 130.81, 155.56], [116.54, 146.83, 174.61], [98, 123.47, 146.83]], // Cm Ab Bb G
        roots: [65.41, 51.91, 58.27, 49],
    },
    house: {
        chords: [[110, 130.81, 164.81, 196], [87.31, 110, 130.81, 164.81], [98, 123.47, 146.83, 174.61], [110, 130.81, 164.81, 196]],
        roots: [55, 43.65, 49, 55],
    },
    techno: {
        chords: [[82.41, 98, 123.47], [82.41, 98, 130.81], [82.41, 110, 123.47], [73.42, 98, 116.54]], // Em sombre tendu
        roots: [41.2, 41.2, 41.2, 36.71],
    },
    cosmic: {
        chords: [[123.47, 146.83, 185, 220], [98, 123.47, 146.83, 185], [110, 138.59, 164.81, 196], [92.5, 110, 138.59, 164.81]], // Bm7 Gmaj7 A7 F#m7
        roots: [61.74, 49, 55, 46.25],
    },
};
class Music {
    ctx = null;
    master = null;
    noise = null;
    timer;
    step = 0;
    next = 0;
    cfg = null;
    muted = false;
    ensure() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC)
                return null;
            this.ctx = new AC({ latencyHint: 0.1 });
            this.master = this.ctx.createGain();
            this.master.gain.value = this.muted ? 0 : 0.48;
            this.master.connect(this.ctx.destination);
            const len = Math.floor(this.ctx.sampleRate * 0.5);
            const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < len; i++)
                d[i] = Math.random() * 2 - 1;
            this.noise = buf;
        }
        return this.ctx;
    }
    start(style, bpm, layers, loop = 72, offset = 0) {
        const ctx = this.ensure();
        if (!ctx)
            return;
        this.stopTimer();
        ctx.resume().catch(() => undefined);
        this.cfg = { style, bpm, layers, loop };
        this.step = Math.floor(offset * bpm / 15);
        this.next = ctx.currentTime + 0.12;
        this.timer = window.setInterval(() => this.tick(), 25);
    }
    seek(t) { if (this.cfg && this.ctx) {
        this.step = Math.floor(t * this.cfg.bpm / 15);
        this.next = this.ctx.currentTime + .12;
    } }
    stop() {
        this.stopTimer();
        this.cfg = null;
        if (this.ctx) {
            this.ctx.close().catch(() => undefined);
            this.ctx = null;
            this.master = null;
        }
    }
    setPaused(p) {
        if (!this.ctx)
            return;
        if (p)
            this.ctx.suspend().catch(() => undefined);
        else
            this.ctx.resume().catch(() => undefined);
    }
    setMuted(m) {
        this.muted = m;
        if (this.master && this.ctx)
            this.master.gain.setTargetAtTime(m ? 0 : 0.48, this.ctx.currentTime, 0.05);
    }
    stopTimer() {
        if (this.timer !== undefined) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
    }
    tick() {
        const ctx = this.ctx;
        const c = this.cfg;
        if (!ctx || !c)
            return;
        const dur = 60 / c.bpm / 4; // double-croche
        while (this.next < ctx.currentTime + 0.2) {
            this.schedule(this.step, this.next, dur, c);
            this.next += dur;
            this.step++;
        }
    }
    schedule(step, time, dur, c) {
        const L = c.layers((step * dur) % c.loop);
        const s16 = step % 16;
        const bar = Math.floor(step / 16) % 4;
        const bank = CHORD_BANK[c.style];
        const chord = bank.chords[bar];
        const root = bank.roots[bar];
        const energy = L.energy ?? 0.6;
        if (s16 === 0 && L.pad) {
            const cut = 550 + energy * 950;
            this.pad(chord, time, 16 * dur, c.style === 'intime' ? 0.05 : 0.042, cut);
        }
        switch (c.style) {
            case 'arena': {
                if ((s16 === 0 || s16 === 8 || s16 === 14) && L.kick)
                    this.kick(time, 0.55, 130, 42);
                if ((s16 === 4 || s16 === 12) && L.snare)
                    this.snare(time, 0.14);
                if (s16 % 2 === 0 && L.hat)
                    this.hat(time, s16 % 4 === 2 ? 0.055 : 0.03);
                if ((s16 === 0 || s16 === 8) && L.bass)
                    this.tone(root, time, 7 * dur, 'sawtooth', 360 + energy * 300, 0.12);
                if (step % 2 === 0 && L.arp)
                    this.tone(chord[(step / 2) % chord.length] * 2, time, dur * 1.8, 'triangle', 2600, 0.04);
                break;
            }
            case 'intime': {
                // Battement cardiaque lent & accords cristallins suspendus
                if ((s16 === 0 || s16 === 3) && L.kick)
                    this.kick(time, s16 === 0 ? 0.34 : 0.18, 85, 36);
                if ((s16 === 0 || s16 === 6 || s16 === 10) && L.arp) {
                    const note = chord[(s16 + bar) % chord.length] * (s16 === 10 ? 4 : 2);
                    this.tone(note, time, dur * 5.5, 'sine', 2400, 0.048);
                }
                if (s16 === 0 && L.bass)
                    this.tone(root, time, 14 * dur, 'sine', 200, 0.12);
                break;
            }
            case 'cathedral': {
                if (s16 % 4 === 0 && L.kick)
                    this.kick(time, 0.72, 155, 44);
                if ((s16 === 4 || s16 === 12) && L.snare)
                    this.snare(time, 0.15);
                if (s16 % 2 === 1 && L.hat)
                    this.hat(time, 0.07);
                if (L.arp) {
                    const note = chord[step % chord.length] * (step % 8 < 4 ? 2 : 4);
                    this.tone(note, time, dur * 0.9, 'sawtooth', 750 + energy * 2400, 0.045);
                }
                if ((s16 === 0 || s16 === 6 || s16 === 12) && L.bass)
                    this.tone(root, time, 3 * dur, 'sawtooth', 420 + energy * 450, 0.14);
                if (s16 === 0 && L.stab)
                    for (const f of chord)
                        this.tone(f * 2, time, 5 * dur, 'sawtooth', 1600, 0.024);
                break;
            }
            case 'house': {
                if (s16 % 4 === 0 && L.kick)
                    this.kick(time, 0.85, 150, 44);
                if ((s16 === 4 || s16 === 12) && L.snare)
                    this.snare(time, 0.13);
                if (s16 % 4 === 2 && L.hat)
                    this.hat(time, 0.1);
                if ([0, 3, 6, 8, 11, 14].includes(s16) && L.bass) {
                    const mult = s16 === 6 || s16 === 14 ? 1.5 : 1;
                    this.tone(root * mult, time, dur * 1.4, 'sawtooth', 520 + energy * 320, 0.15);
                }
                if ((s16 === 4 || s16 === 10 || s16 === 14) && L.stab) {
                    for (const f of chord)
                        this.tone(f * 2, time, dur * 1.8, 'triangle', 2000, 0.028);
                }
                break;
            }
            case 'techno': {
                if (s16 % 4 === 0 && L.kick)
                    this.kick(time, 0.96, 175, 38);
                if (L.hat)
                    this.hat(time, s16 % 4 === 2 ? 0.11 : 0.035);
                if ((s16 === 4 || s16 === 12) && L.snare)
                    this.snare(time, 0.11);
                if (s16 % 2 === 1 && L.bass)
                    this.tone(root, time, dur * 1.6, 'sawtooth', 240 + energy * 240, 0.17);
                // Séquence acide filtrée
                if (L.arp && [0, 2, 3, 6, 8, 10, 11, 14].includes(s16)) {
                    const acidNotes = [1, 1, 1.5, 1.189, 1, 2, 1.5, 1.335];
                    const n = root * 2 * acidNotes[step % acidNotes.length];
                    this.tone(n, time, dur * 0.85, 'sawtooth', 420 + energy * 2600, 0.065, 7);
                }
                if (s16 === 0 && L.stab)
                    for (const f of chord)
                        this.tone(f * 2, time, dur * 2.2, 'square', 1400, 0.025);
                break;
            }
            case 'cosmic': {
                if (s16 % 4 === 0 && L.kick)
                    this.kick(time, 0.62, 125, 45);
                if ((s16 === 4 || s16 === 12) && L.snare)
                    this.snare(time, 0.09);
                if (s16 % 2 === 0 && L.hat)
                    this.hat(time, s16 % 4 === 2 ? 0.065 : 0.025);
                if ([0, 2, 4, 7, 8, 10, 12, 14].includes(s16) && L.bass) {
                    const oct = s16 % 4 === 2 ? 2 : 1;
                    this.tone(root * oct, time, dur * 1.3, 'triangle', 620, 0.14);
                }
                if ((s16 === 0 || s16 === 6 || s16 === 12) && L.arp) {
                    this.tone(chord[(s16 / 2) % chord.length] * 4, time, dur * 2.6, 'sine', 3400, 0.032);
                }
                break;
            }
        }
    }
    out(ctx) {
        return this.master ?? ctx.destination;
    }
    tone(freq, time, dur, type, cut, vol, q = 1.2) {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cut;
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(vol, time + Math.min(0.025, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        o.connect(f);
        f.connect(g);
        g.connect(this.out(ctx));
        o.start(time);
        o.stop(time + dur + 0.05);
    }
    pad(chord, time, dur, vol, cut = 900) {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cut;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(vol, time + Math.min(1.0, dur * 0.3));
        g.gain.linearRampToValueAtTime(0.0001, time + dur);
        f.connect(g);
        g.connect(this.out(ctx));
        for (const freq of chord) {
            for (const detune of [-5, 5]) {
                const o = ctx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = freq;
                o.detune.value = detune;
                o.connect(f);
                o.start(time);
                o.stop(time + dur + 0.05);
            }
        }
    }
    kick(time, vol, fStart = 150, fEnd = 42) {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(fStart, time);
        o.frequency.exponentialRampToValueAtTime(fEnd, time + 0.11);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
        o.connect(g);
        g.connect(this.out(ctx));
        o.start(time);
        o.stop(time + 0.38);
    }
    snare(time, vol) {
        const ctx = this.ctx;
        if (!ctx || !this.noise)
            return;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1800;
        f.Q.value = 0.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
        src.connect(f);
        f.connect(g);
        g.connect(this.out(ctx));
        src.start(time, Math.random() * 0.2);
        src.stop(time + 0.18);
    }
    hat(time, vol) {
        const ctx = this.ctx;
        if (!ctx || !this.noise)
            return;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 7200;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
        src.connect(f);
        f.connect(g);
        g.connect(this.out(ctx));
        src.start(time, Math.random() * 0.3);
        src.stop(time + 0.07);
    }
}

// ---------------------------------------------------------------------------
// src/second/audio (d'origine) — musiques de synthèse de la deuxième collection
// ---------------------------------------------------------------------------
// Pulsation synthétisée (Web Audio, sans fichier audio) : pads, kick, hi-hats, basse et stabs.
// Chaque spectacle choisit ses couches ; la couche suit la section en cours.
const CHORDS = [
    [110, 130.81, 164.81], // Am
    [87.31, 110, 130.81], // F
    [130.81, 164.81, 196], // C
    [98, 123.47, 146.83], // G
];
const ROOTS = [55, 43.65, 65.41, 49];
class MusiqueSeconde {
    ctx = null;
    master = null;
    noise = null;
    timer;
    step = 0;
    next = 0;
    cfg = null;
    muted = false;
    ensure() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC)
                return null;
            this.ctx = new AC({ latencyHint: 0.1 });
            this.master = this.ctx.createGain();
            this.master.gain.value = this.muted ? 0 : 0.5;
            this.master.connect(this.ctx.destination);
            const len = Math.floor(this.ctx.sampleRate * 0.5);
            const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < len; i++)
                d[i] = Math.random() * 2 - 1;
            this.noise = buf;
        }
        return this.ctx;
    }
    start(style, bpm, layers, loop = 60) {
        const ctx = this.ensure();
        if (!ctx)
            return;
        this.stopTimer();
        ctx.resume().catch(() => undefined);
        this.cfg = { style, bpm, layers, loop };
        this.step = 0;
        this.next = ctx.currentTime + 0.12;
        this.timer = window.setInterval(() => this.tick(), 25);
    }
    stop() {
        this.stopTimer();
        this.cfg = null;
        if (this.ctx) {
            this.ctx.close().catch(() => undefined);
            this.ctx = null;
            this.master = null;
        }
    }
    setPaused(p) {
        if (!this.ctx)
            return;
        if (p)
            this.ctx.suspend().catch(() => undefined);
        else
            this.ctx.resume().catch(() => undefined);
    }
    setMuted(m) {
        this.muted = m;
        if (this.master && this.ctx)
            this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
    stopTimer() {
        if (this.timer !== undefined) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
    }
    tick() {
        const ctx = this.ctx;
        const c = this.cfg;
        if (!ctx || !c)
            return;
        const dur = 60 / c.bpm / 4; // double-croche
        while (this.next < ctx.currentTime + 0.2) {
            this.schedule(this.step, this.next, dur, c);
            this.next += dur;
            this.step++;
        }
    }
    schedule(step, time, dur, c) {
        const L = c.layers((step * dur) % c.loop);
        const s16 = step % 16;
        const bar = Math.floor(step / 16) % 4;
        const chord = CHORDS[bar];
        if (s16 === 0 && L.pad)
            this.pad(chord, time, 16 * dur, c.style === 'club' ? 0.035 : 0.06);
        if (c.style === 'concert') {
            if ((s16 === 0 || s16 === 8) && L.kick)
                this.kick(time, 0.45);
            if ((s16 === 4 || s16 === 12) && L.hat)
                this.hat(time, 0.05);
            if (s16 === 0 && L.bass)
                this.tone(ROOTS[bar], time, 8 * dur, 'sawtooth', 320, 0.1);
            if (step % 2 === 0 && L.arp)
                this.tone(chord[(step / 2) % 3] * 2, time, dur * 1.6, 'triangle', 3000, 0.035);
        }
        else {
            if (s16 % 4 === 0 && L.kick)
                this.kick(time, 0.9);
            if (s16 % 4 === 2 && L.hat)
                this.hat(time, 0.1);
            if ([0, 3, 6, 8, 11, 14].includes(s16) && L.bass)
                this.tone(ROOTS[bar], time, dur * 1.5, 'sawtooth', 480, 0.16);
            if ((s16 === 4 || s16 === 12) && L.stab)
                for (const f of chord)
                    this.tone(f * 2, time, dur * 2, 'square', 1800, 0.02);
        }
    }
    out(ctx) {
        return this.master ?? ctx.destination;
    }
    tone(freq, time, dur, type, cut, vol) {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cut;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(vol, time + Math.min(0.03, dur * 0.3));
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        o.connect(f);
        f.connect(g);
        g.connect(this.out(ctx));
        o.start(time);
        o.stop(time + dur + 0.05);
    }
    pad(chord, time, dur, vol) {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 900;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(vol, time + 0.8);
        g.gain.linearRampToValueAtTime(0.0001, time + dur);
        f.connect(g);
        g.connect(this.out(ctx));
        for (const freq of chord) {
            for (const detune of [-6, 6]) {
                const o = ctx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = freq;
                o.detune.value = detune;
                o.connect(f);
                o.start(time);
                o.stop(time + dur + 0.05);
            }
        }
    }
    kick(time, vol) {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(150, time);
        o.frequency.exponentialRampToValueAtTime(42, time + 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.35);
        o.connect(g);
        g.connect(this.out(ctx));
        o.start(time);
        o.stop(time + 0.4);
    }
    hat(time, vol) {
        const ctx = this.ctx;
        if (!ctx || !this.noise)
            return;
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 7000;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
        src.connect(f);
        f.connect(g);
        g.connect(this.out(ctx));
        src.start(time, Math.random() * 0.3);
        src.stop(time + 0.06);
    }
}

// ---------------------------------------------------------------------------
// src/retro/audio (d'origine) — musique des théâtres graphiques
// ---------------------------------------------------------------------------
// Moteur audio synthétisé — Web Audio API, aucun fichier externe (100% hors-ligne)
// Club : kick 128 BPM, hats, basse pulsée, pad mineur
// Concert : tempo lent, pad Am-F-C-G, kick doux, arpège
class AudioEngine {
    ctx = null;
    master = null;
    timer = null;
    mode = 'club';
    playing = false;
    step = 0;
    nextTime = 0;
    ensure() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AC({ latencyHint: 0.1 });
            this.master = this.ctx.createGain();
            this.master.gain.value = 0.5;
            this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended')
            this.ctx.resume();
    }
    start(mode) {
        this.ensure();
        this.mode = mode;
        this.playing = true;
        this.step = 0;
        this.nextTime = this.ctx.currentTime + 0.1;
        if (this.timer)
            window.clearInterval(this.timer);
        this.timer = window.setInterval(() => this.schedule(), 25);
    }
    stop() {
        this.playing = false;
        if (this.timer)
            window.clearInterval(this.timer);
        this.timer = null;
    }
    setMode(mode) {
        this.mode = mode;
        this.step = 0;
    }
    schedule() {
        if (!this.ctx || !this.playing)
            return;
        const bpm = this.mode === 'club' ? 128 : 72;
        const spb = 60 / bpm / 2; // croches
        while (this.nextTime < this.ctx.currentTime + 0.12) {
            this.playStep(this.step, this.nextTime, bpm);
            this.nextTime += spb;
            this.step++;
        }
    }
    kick(t, vol = 0.9) {
        if (!this.ctx || !this.master)
            return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(150, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.3);
    }
    hat(t, vol = 0.15, open = false) {
        if (!this.ctx || !this.master)
            return;
        const len = open ? 0.18 : 0.05;
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++)
            d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 7000;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(f);
        f.connect(g);
        g.connect(this.master);
        src.start(t);
    }
    bass(t, freq, vol = 0.25, dur = 0.22) {
        if (!this.ctx || !this.master)
            return;
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(600, t);
        f.frequency.exponentialRampToValueAtTime(120, t + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(f);
        f.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + dur + 0.05);
    }
    pad(t, freqs, dur, vol = 0.08) {
        if (!this.ctx || !this.master)
            return;
        const ctx = this.ctx;
        const master = this.master;
        freqs.forEach(fr => {
            const o = ctx.createOscillator();
            o.type = 'triangle';
            o.frequency.value = fr;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.4);
            g.gain.setValueAtTime(vol, t + dur - 0.4);
            g.gain.linearRampToValueAtTime(0, t + dur);
            const f = ctx.createBiquadFilter();
            f.type = 'lowpass';
            f.frequency.value = 1200;
            o.connect(f);
            f.connect(g);
            g.connect(master);
            o.start(t);
            o.stop(t + dur + 0.1);
        });
    }
    pluck(t, freq, vol = 0.12) {
        if (!this.ctx || !this.master)
            return;
        const ctx = this.ctx;
        const master = this.master;
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 2000;
        o.connect(f);
        f.connect(g);
        g.connect(master);
        o.start(t);
        o.stop(t + 0.2);
    }
    playStep(step, t, _bpm) {
        if (this.mode === 'club') {
            const bar = Math.floor(step / 8) % 4;
            const inBar = step % 8;
            // Kick sur les temps
            if (inBar % 2 === 0)
                this.kick(t, 0.85);
            // Hats offbeat
            if (inBar % 2 === 1)
                this.hat(t, 0.12, inBar === 7);
            // Basse pulsée Am
            const bassNotes = [55, 55, 65.4, 49]; // A1, A1, C2, G1
            if (inBar % 2 === 0)
                this.bass(t, bassNotes[bar], 0.22, 0.2);
            // Pad toutes les 2 mesures
            if (step % 16 === 0) {
                const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7], [164.8, 196, 246.9]];
                this.pad(t, chords[bar], 3.6, 0.05);
            }
            // Arpège léger en montée (bar 2-3)
            if (bar >= 2 && inBar % 2 === 1)
                this.pluck(t, [440, 523.25, 659.25, 523.25][inBar % 4], 0.05);
        }
        else {
            // Concert lent
            const bar = Math.floor(step / 8) % 4;
            const inBar = step % 8;
            if (inBar === 0 || inBar === 4)
                this.kick(t, 0.5);
            if (inBar === 2 || inBar === 6)
                this.hat(t, 0.06);
            const chords = [
                [110, 164.8, 220, 261.6], // Am
                [87.3, 130.8, 174.6, 220], // F
                [98, 146.8, 196, 246.9], // G? C approx
                [98, 146.8, 196, 293.7], // G
            ];
            if (inBar === 0)
                this.pad(t, chords[bar], 3.2, 0.09);
            // Arpège doux
            if (inBar % 2 === 0) {
                const arp = [220, 261.6, 329.6, 440, 329.6, 261.6, 220, 196];
                this.pluck(t, arp[inBar] * (bar === 1 ? 0.87 : bar === 3 ? 0.89 : 1), 0.06);
            }
            if (inBar % 2 === 0)
                this.bass(t, [55, 43.65, 49, 49][bar], 0.18, 0.4);
        }
    }
}
const audioEngine = new AudioEngine();

return {
  Music,
  MusiqueSeconde,
  AudioEngine,
};
});
