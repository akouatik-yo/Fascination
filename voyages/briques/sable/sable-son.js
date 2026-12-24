/* Voyages — briques/sable · le son du sable et le souffle au micro (Web Audio, tout fabriqué sur l'appareil)
   SABLE_SON.creer() → { allumer(on), maj(son, filet, stats), geste(outil, phase, vitesse), fermer(), actif }
     filet : un ruissellement de grains (mille petits clics filtrés, en boucle désordonnée), qui suit le débit ;
     coulée : bruit brun grave et froissement qui suivent la masse en mouvement ; au-delà d'un seuil, le
     « chant des dunes » (un bourdon grave vers 95 Hz qui vibre, comme les dunes qui grondent quand une
     avalanche descend) ; vent : bruit rose en bande, en rafales lentes ; un bruitage par geste.
   SABLE_SON.Souffle : détecteur de souffle au micro, repris de briques/feu (feu-son.js), demandé seulement
     sur un geste explicite, jamais renvoyé vers le haut-parleur.
   Architecture des nappes d'après briques/feu ; le bourdon des dunes d'après l'idée de s-sable3d.js
   (Fascinations), réécrit. */
(function () {
  'use strict';
  const AC = () => window.AudioContext || window.webkitAudioContext;

  function creer() {
    let c = null, maitre = null, on = false;
    let blanc = null, brun = null, rose = null, grains = null;
    let filetG = null, filetF = null, couleeG = null, couleeF = null, froisG = null, ventG = null, ventF = null, chantG = null, chantO = null, chantV = null, gesteG = null, gesteF = null, bus = null;
    let pluieG = null, pluieF = null, gouttesG = null;
    function bruit(sec, f) { const b = c.createBuffer(1, Math.round(c.sampleRate * sec), c.sampleRate), d = b.getChannelData(0); f(d); return b; }
    function boucle(buf, filtre, gain) { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(filtre); filtre.connect(gain); gain.connect(maitre); s.start(0, Math.random() * buf.duration); return s; }
    function biquad(type, f, q) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; return b; }
    function gain(v) { const g = c.createGain(); g.gain.value = v; return g; }
    function monter() {
      const A = AC(); if (!A) return false;
      c = new A({ latencyHint: 0.1 });
      const sr = c.sampleRate;
      blanc = bruit(3, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
      brun = bruit(4, (d) => { let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.035 * (Math.random() * 2 - 1)) / 1.035; d[i] = Math.max(-1, Math.min(1, b * 2.8)); } });
      rose = bruit(5, (d) => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } });
      // le ruissellement : des milliers de clics brefs, d'amplitude et de densité irrégulières (grappes)
      grains = bruit(2.6, (d) => {
        let t = 0, env = 0;
        for (let i = 0; i < d.length; i++) {
          env += ((0.6 + 0.4 * Math.sin(i / sr * 23 + Math.sin(i / sr * 5) * 2)) - env) * 0.001;
          if (Math.random() < 0.09 * env) t = (Math.random() < 0.1 ? 1 : 0.35) * (0.4 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1);
          d[i] = t; t *= -0.62;
        }
      });
      // [vague 3] la sortie commune (briques/son/sortie.js), réglages neutres ; ajustement −0,85 dB = le gain de rattrapage du compresseur
      // au repos : niveau inchangé (mesuré hors ligne, écart ≤ 0,1 dB), mais plus aucun échantillon au-delà de −0,3 dBFS
      maitre = gain(0); maitre.connect(window.SORTIE_AUDIO ? SORTIE_AUDIO.creer(c, { reglages: { ajustement: -0.85 } }).entree : c.destination);
      filetF = biquad('highpass', 1800, 0.5); filetG = gain(0); boucle(grains, filetF, filetG);
      couleeF = biquad('lowpass', 260, 0.8); couleeG = gain(0); boucle(brun, couleeF, couleeG);
      const fr = biquad('bandpass', 900, 0.6); froisG = gain(0); boucle(grains, fr, froisG);
      ventF = biquad('bandpass', 520, 0.9); ventG = gain(0); boucle(rose, ventF, ventG);
      // le chant des dunes : un bourdon grave, un peu rauque, qui vibre
      chantO = c.createOscillator(); chantO.type = 'sawtooth'; chantO.frequency.value = 95;
      chantV = c.createOscillator(); chantV.frequency.value = 6.5; const vg = gain(2.2); chantV.connect(vg); vg.connect(chantO.frequency);
      const cf = biquad('lowpass', 380, 1.2); chantG = gain(0); chantO.connect(cf); cf.connect(chantG); chantG.connect(maitre); chantO.start(); chantV.start();
      gesteF = biquad('bandpass', 1200, 0.8); gesteG = gain(0); boucle(blanc, gesteF, gesteG);
      // la pluie : un souffle aigu et des gouttes (les clics du ruissellement, plus clairsemés et plus aigus)
      pluieF = biquad('highpass', 2600, 0.6); pluieG = gain(0); boucle(rose, pluieF, pluieG);
      const gf = biquad('bandpass', 4200, 1.4); gouttesG = gain(0); boucle(grains, gf, gouttesG);
      bus = gain(0.5); bus.connect(maitre);
      return true;
    }
    function allumer(v) {
      try {
        if (v && !c && !monter()) return false;
        if (!c) return false;
        on = !!v;
        if (on && c.state === 'suspended') c.resume().catch(() => {});
        maitre.gain.setTargetAtTime(on && !document.hidden ? 0.6 : 0, c.currentTime, on ? 0.4 : 0.2);
        return on;
      } catch (e) { return false; }
    }
    document.addEventListener('visibilitychange', () => { if (c && maitre) maitre.gain.setTargetAtTime(on && !document.hidden ? 0.6 : 0, c.currentTime, 0.25); });
    function salve(g, f, dur, q, type, f2) {
      if (!on || !c) return;
      const t = c.currentTime + Math.random() * 0.02, s = c.createBufferSource(); s.buffer = blanc;
      const fl = biquad(type || 'bandpass', f, q || 1); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      const v = c.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + Math.min(0.02, dur * 0.15)); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(v); v.connect(bus); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    }
    function ton(f, dur, g, f2) {
      if (!on || !c) return;
      const t = c.currentTime, o = c.createOscillator(), v = c.createGain();
      o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(v); v.connect(bus); o.start(t); o.stop(t + dur + 0.05);
    }
    let lisseAval = 0, rafale = 0;
    function maj(son, filet, stats) {
      if (!on || !c || !son) return;
      const t = c.currentTime;
      filetG.gain.setTargetAtTime(Math.min(1.5, filet) * 0.07, t, 0.15);
      filetF.frequency.setTargetAtTime(1500 + 900 * Math.min(1.5, filet), t, 0.3);
      lisseAval += (Math.min(0.02, son.aval) / 0.02 - lisseAval) * 0.15;
      couleeG.gain.setTargetAtTime(0.03 + lisseAval * 0.22, t, 0.12);
      couleeF.frequency.setTargetAtTime(180 + lisseAval * 420, t, 0.2);
      froisG.gain.setTargetAtTime(lisseAval * 0.06, t, 0.1);
      chantG.gain.setTargetAtTime(lisseAval > 0.55 ? (lisseAval - 0.55) * 0.09 : 0, t, 0.6);
      chantO.frequency.setTargetAtTime(88 + lisseAval * 16, t, 0.8);
      rafale += ((0.5 + 0.5 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1)) - rafale) * 0.02;
      const v = Math.max(0, son.vent);
      ventG.gain.setTargetAtTime(0.012 + v * 0.03 * (0.5 + rafale), t, 0.4);
      ventF.frequency.setTargetAtTime(380 + v * 220 + rafale * 160, t, 0.6);
      // l'Archipel : la pluie
      if (son.pluie !== undefined) {
        const p = Math.min(2.5, Math.max(0, son.pluie));
        pluieG.gain.setTargetAtTime(p * 0.016, t, 0.8); pluieF.frequency.setTargetAtTime(2200 + p * 600, t, 1);
        gouttesG.gain.setTargetAtTime(Math.min(1, p) * 0.03, t, 0.8);
      }
      let n = 0;
      for (const e of son.evts || []) { if (Array.isArray(e)) { if (n++ < 6) evenement(e[0], e[1]); } else evenement(e); }
    }
    // un grincement : frottement collé-glissé (une dent de scie hachée à 25-60 Hz) dans une résonance de métal
    function grince(k) {
      if (!on || !c) return;
      const t = c.currentTime + Math.random() * 0.03, dur = 0.12 + k * 0.45 + Math.random() * 0.15, f0 = 150 + Math.random() * 120;
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * (1.1 + Math.random() * 0.3), t + dur);
      const hache = c.createGain(); hache.gain.value = 0.5;
      const l = c.createOscillator(); l.type = 'square'; l.frequency.setValueAtTime(26 + Math.random() * 30, t); l.frequency.linearRampToValueAtTime(40 + Math.random() * 30, t + dur);
      const lg = c.createGain(); lg.gain.value = 0.5; l.connect(lg); lg.connect(hache.gain);
      const bp = biquad('bandpass', 700 + Math.random() * 900, 5), bp2 = biquad('peaking', 2400, 3); bp2.gain.value = 6;
      const v = c.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.05 * (0.3 + k), t + 0.04); v.gain.setValueAtTime(0.05 * (0.3 + k), t + dur * 0.7); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(hache); hache.connect(bp); bp.connect(bp2); bp2.connect(v); v.connect(bus);
      o.start(t); l.start(t); o.stop(t + dur + 0.05); l.stop(t + dur + 0.05);
    }
    // des maillons qui s'entrechoquent
    function maillons(k, n) {
      if (!on || !c) return;
      for (let i = 0; i < n; i++) {
        const t = c.currentTime + i * (0.03 + Math.random() * 0.07), s_ = c.createBufferSource(); s_.buffer = blanc;
        const f = biquad('bandpass', 2800 + Math.random() * 2600, 9), v = c.createGain(), g = 0.035 * k * (1 - i / (n + 1));
        v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.002); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.09 + Math.random() * 0.08);
        s_.connect(f); f.connect(v); v.connect(bus); s_.start(t, Math.random() * 2); s_.stop(t + 0.2);
      }
    }
    // la butée : deux partiels inharmoniques de bronze, vite éteints
    function cloche(k) {
      if (!on || !c) return;
      const t = c.currentTime;
      [[310 + Math.random() * 40, 1, 0.9], [790 + Math.random() * 90, 0.5, 0.5], [1630, 0.25, 0.3]].forEach(([f, a, d]) => {
        const o = c.createOscillator(), v = c.createGain(); o.frequency.value = f;
        v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.05 * k * a, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(v); v.connect(bus); o.start(t); o.stop(t + d + 0.05);
      });
    }
    function evenement(n, k) {
      k = k === undefined ? 1 : Math.max(0.1, Math.min(1, k));
      switch (n) {
        case 'grince': grince(k); if (k > 0.4) maillons(k * 0.5, 2); break;
        case 'bascule': grince(1); setTimeout(() => grince(0.7), 140); maillons(1, 7); salve(0.08 * k, 300, 1.2, 0.6, 'lowpass', 120); break;
        case 'butee': cloche(k); maillons(k, 4); break;
        case 'choc': ton(58 + Math.random() * 10, 0.35, 0.12 * k, 38); salve(0.12 * k, 420, 0.7, 0.6, 'lowpass', 150); break;
        case 'cliquet': maillons(0.5, 2); salve(0.04, 2600, 0.08, 4, 'bandpass'); break;
        case 'pousse': salve(0.06, 500, 0.25, 0.8, 'lowpass', 200); maillons(0.6, 3); break;
        case 'pluie': salve(0.05, 3500, 1.5, 0.5, 'highpass', 2000); break;
        case 'breche': ton(60, 0.6, 0.3, 32); salve(0.3, 380, 1.4, 0.6, 'lowpass', 140); salve(0.12, 2200, 0.9, 0.7, 'bandpass', 900); break;
        case 'impact': ton(70, 0.4, 0.18, 40); salve(0.2, 500, 0.9, 0.6, 'lowpass', 160); break;
        case 'balai': salve(0.12, 1400, 0.35, 0.8, 'bandpass', 500); break;
        case 'eau': salve(0.08, 2600, 0.6, 0.9, 'bandpass', 900); break;
        default: break;
      }
    }
    function geste(outil, phase, v) {
      if (!on || !c) return;
      const t = c.currentTime;
      if (phase === 'haut') { gesteG.gain.setTargetAtTime(0, t, 0.08); return; }
      if (phase === 'bas') { if (outil === 'breche') evenement('breche'); else if (outil === 'mouiller') evenement('eau'); return; }
      const k = Math.min(1, v / 2);
      const reglage = { sculpter: [900 + k * 900, 0.08], digue: [500, 0.06], souffler: [600 + k * 700, 0.1], mouiller: [2400, 0.03], filet: [1800, 0.015], breche: [400, 0.05] }[outil] || [900, 0.05];
      gesteF.frequency.setTargetAtTime(reglage[0], t, 0.05);
      gesteG.gain.setTargetAtTime(reglage[1] * (0.25 + k), t, 0.05);
      clearTimeout(geste.t); geste.t = setTimeout(() => { if (c) gesteG.gain.setTargetAtTime(0, c.currentTime, 0.12); }, 120);
    }
    function fermer() { try { if (c) c.close(); } catch (e) { /* rien */ } c = null; on = false; }
    return { allumer, maj, geste, fermer, get actif() { return on; } };
  }

  /* le souffle au micro (repris de briques/feu, feu-son.js : énergie au-dessus d'un plancher de bruit adaptatif,
     pondérée par la part de souffle large bande ; attaque rapide, relâche lente) */
  function Souffle() { this.c = null; this.flux = null; this.an = null; this.t = null; this.f = null; this.lisse = 0; this.plancher = 0.018; }
  Souffle.prototype.demarrer = async function (surCoupure) {
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return { ok: false, erreur: 'Micro indisponible ici. Le geste « Souffler » reste disponible.' };
    let flux = null;
    try {
      /* la carte qui dit pourquoi, puis la fenêtre de l'appareil (briques/autorisations) */
      const r = await window.AUTORISATIONS.ouvrir({ quoi: 'micro', module: 'sable', encore: true,
        titre: 'Ton souffle sur le sable',
        raison: 'Pour qu’une rafale soulève le sable quand tu souffles, il faut que je l’entende.',
        sans: 'Sans micro : glisse avec l’outil « Souffler ».',
        contraintes: { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false },
        surCoupure: (pourquoi) => { if (this.flux !== flux) return; this.arreter(); if (surCoupure) surCoupure(pourquoi); } });
      flux = r.flux;
      if (!flux) return { ok: false, erreur: r.etat === 'sans' ? 'Sans micro : glisse avec l’outil « Souffler ».' : r.etat === 'refusee' ? 'Micro refusé. Le geste « Souffler » reste disponible.' : 'Impossible d’ouvrir le micro. Le geste « Souffler » reste disponible.' };
      const A = AC(); if (!A) { flux.getTracks().forEach((t) => t.stop()); return { ok: false, erreur: 'Pas de Web Audio sur ce navigateur.' }; }
      const c = new A(); if (c.state === 'suspended') await c.resume();
      const src = c.createMediaStreamSource(flux), an = c.createAnalyser();
      an.fftSize = 512; an.smoothingTimeConstant = 0.35; src.connect(an);   // jamais vers la sortie : aucun écho
      Object.assign(this, { c, flux, an, t: new Float32Array(an.fftSize), f: new Uint8Array(an.frequencyBinCount), lisse: 0, plancher: 0.018 });
      return { ok: true };
    } catch (e) {
      this.arreter();
      const n = e && e.name;
      if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') return { ok: false, erreur: 'Micro refusé. Le geste « Souffler » reste disponible.' };
      return { ok: false, erreur: 'Impossible d’ouvrir le micro. Le geste « Souffler » reste disponible.' };
    }
  };
  Souffle.prototype.niveau = function (dt) {
    if (!this.an) { this.lisse *= Math.exp(-8 * dt); return this.lisse; }
    this.an.getFloatTimeDomainData(this.t); this.an.getByteFrequencyData(this.f);
    let s = 0; for (let i = 0; i < this.t.length; i++) s += this.t[i] * this.t[i];
    const rms = Math.sqrt(s / this.t.length), n = this.f.length, cut = Math.floor(n * 0.22);
    let lo = 0, hi = 0;
    for (let i = 1; i < n; i++) { const v = this.f[i] / 255; if (i < cut) lo += v; else hi += v; }
    lo /= Math.max(1, cut - 1); hi /= Math.max(1, n - cut);
    if (rms < this.plancher) this.plancher += (rms - this.plancher) * Math.min(1, dt * 3);
    else if (rms < this.plancher * 1.65) this.plancher += (rms - this.plancher) * Math.min(1, dt * 0.22);
    this.plancher = Math.max(0.008, Math.min(0.08, this.plancher));
    const exces = Math.max(0, rms - this.plancher * 1.45), air = Math.min(1.35, 0.55 + (hi + lo) * 1.15);
    const brut = Math.min(1, exces * 7.2 * air);
    this.lisse += (brut - this.lisse) * (1 - Math.exp(-(brut > this.lisse ? 14 : 5.5) * dt));
    return this.lisse < 0.015 ? 0 : this.lisse;
  };
  Souffle.prototype.arreter = function () {
    try { if (this.flux) this.flux.getTracks().forEach((t) => t.stop()); } catch (e) { /* rien */ }
    try { if (this.c) this.c.close(); } catch (e) { /* rien */ }
    this.c = this.flux = this.an = null; this.lisse = 0;
  };

  window.SABLE_SON = { creer, Souffle };
})();
