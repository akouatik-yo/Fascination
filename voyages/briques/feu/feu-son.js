/* Voyages — briques/feu · le son du feu et le souffle au micro (Web Audio, tout fabriqué sur l'appareil)
   FEU_SON.creer() → { allumer(on), maj(puissance, tirage, dt, attise), evenement(nom, …), fermer() }
     grondement : bruit brun passe-bas qui suit la puissance du feu ; tirage : bruit blanc en bande, qui
     monte avec le courant d'air ; crépitements : salves brèves filtrées, en processus de Poisson ;
     un bruitage par outil (eau qui siffle, essence qui s'embrase, pétard, sels qui grésillent…).
   FEU_SON.Souffle : détecteur de souffle au micro, demandé seulement sur un geste explicite.
     Énergie efficace (RMS) au-dessus d'un plancher de bruit qui s'adapte, pondérée par la part de souffle
     large bande. Aucun son n'est renvoyé vers le haut-parleur (pas d'écho). Refus ou absence de micro :
     la promesse renvoie { ok: false, erreur } et rien d'autre ne change. */
(function () {
  'use strict';
  const AC = () => window.AudioContext || window.webkitAudioContext;

  function creer() {
    let niveau = 1, c = null, maitre = null, gr = null, grF = null, ti = null, tiF = null, bus = null, brun = null, blanc = null, on = false;
    function monter() {
      const A = AC(); if (!A) return false;
      c = new A({ latencyHint: 0.1 });
      const sr = c.sampleRate;
      brun = c.createBuffer(1, sr * 4, sr);
      let b = 0; const d = brun.getChannelData(0);
      for (let i = 0; i < d.length; i++) { b = (b + 0.035 * (Math.random() * 2 - 1)) / 1.035; d[i] = Math.max(-1, Math.min(1, b * 2.8)); }
      blanc = c.createBuffer(1, sr * 3, sr);
      const w = blanc.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
      maitre = c.createGain(); maitre.gain.value = 0; maitre.connect(window.SORTIE_AUDIO ? SORTIE_AUDIO.creer(c, { reglages: { ajustement: -0.85 } }).entree : c.destination);   // sortie commune (brique son/sortie.js), réglages neutres, ajustement −0,85 dB = le gain de rattrapage du compresseur au repos : niveau inchangé
      const s1 = c.createBufferSource(); s1.buffer = brun; s1.loop = true;
      grF = c.createBiquadFilter(); grF.type = 'lowpass'; grF.frequency.value = 110; grF.Q.value = 0.8;
      gr = c.createGain(); gr.gain.value = 0.2;
      s1.connect(grF); grF.connect(gr); gr.connect(maitre); s1.start();
      const s2 = c.createBufferSource(); s2.buffer = blanc; s2.loop = true;
      tiF = c.createBiquadFilter(); tiF.type = 'bandpass'; tiF.frequency.value = 340; tiF.Q.value = 1.4;
      ti = c.createGain(); ti.gain.value = 0.01;
      s2.connect(tiF); tiF.connect(ti); ti.connect(maitre); s2.start();
      bus = c.createGain(); bus.gain.value = 0.5; bus.connect(maitre);
      return true;
    }
    function allumer(v) {
      try {
        if (v && !c && !monter()) return false;
        if (!c) return false;
        on = !!v;
        if (on && c.state === 'suspended') c.resume().catch(() => {});
        maitre.gain.setTargetAtTime(on && !document.hidden ? 0.5 * niveau : 0, c.currentTime, on ? 0.35 : 0.2);
        return on;
      } catch (e) { return false; }
    }
    document.addEventListener('visibilitychange', () => { if (c && maitre) maitre.gain.setTargetAtTime(on && !document.hidden ? 0.5 * niveau : 0, c.currentTime, 0.25); });
    function salve(gain, f, dur, q, type, f2) {
      if (!on || !c) return;
      const t = c.currentTime + Math.random() * 0.02;
      const s = c.createBufferSource(); s.buffer = blanc;
      const fl = c.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q || 1.1;
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.01, dur * 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(bus);
      s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    }
    function ton(f, dur, gain, f2, type) {
      if (!on || !c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
    }
    function crepite(g) { salve(g || 0.1, 1800 + Math.random() * 4200, 0.006 + Math.random() * 0.025, 2 + Math.random() * 2); }
    let tic = 0;
    function maj(pw, tirage, dt, attise) {
      if (!on || !c) return;
      const t = c.currentTime, e = Math.max(0, Math.min(1.6, pw * 0.35));
      gr.gain.setTargetAtTime(0.1 + e * 0.22, t, 0.25);
      grF.frequency.setTargetAtTime(75 + e * 90 + Math.abs(tirage) * 35 + (attise || 0) * 60, t, 0.2);
      ti.gain.setTargetAtTime(0.006 + Math.abs(tirage) * 0.045 + (attise || 0) * 0.01, t, 0.2);
      tiF.frequency.setTargetAtTime(240 + Math.abs(tirage) * 320, t, 0.2);
      tic -= dt;
      if (tic <= 0) { tic = (0.12 + Math.random() * 1.6) / (1.5 + e * 4); crepite(0.05 + Math.random() * 0.12); }
    }
    function evenement(n, a) {
      if (!on || !c) return;
      switch (n) {
        case 'crepite': crepite(a); break;
        /* les objets du tiroir */
        case 'craque': salve(0.1 + 0.2 * (a || 0.5), 1400 + Math.random() * 2600, 0.035, 3); ton(180 + Math.random() * 260, 0.04, 0.05, 90, 'triangle'); break;
        case 'corde': { const f = a || 330; [1, 2.01, 3.02, 4.05].forEach((h, i) => ton(f * h, 1.5 / (1 + i * 0.7), 0.16 / (1 + i * 1.3), f * h * 0.985, i ? 'sine' : 'triangle')); salve(0.12, 3200, 0.025, 2); break; }
        case 'tong': ton(a || 82, 2.2, 0.34, (a || 82) * 0.8, 'triangle'); ton((a || 82) * 2.76, 1.3, 0.12, (a || 82) * 2.4); salve(0.22, 700, 0.09, 1.5); break;
        case 'popcorn': ton(520 + Math.random() * 460, 0.06, 0.2, 140, 'triangle'); salve(0.2, 1900 + Math.random() * 1500, 0.025, 1.5); break;
        case 'pop': ton(420, 0.1, 0.3, 110); salve(0.2, 1500, 0.05, 1); break;
        case 'siffle': { const d = Math.max(0.2, a || 2); ton(900, d, 0.06, 2900, 'sawtooth'); ton(907, d, 0.035, 2940); salve(0.09, 2600, d, 4, 'bandpass', 6500); break; }
        case 'pschit': salve(0.2, 4200, Math.max(0.08, a || 0.5), 0.8, 'highpass', 2600); break;
        case 'boum': { const f = a || 1; ton(92, 0.6, 0.55 * Math.min(1.2, f), 26, 'triangle'); salve(0.6 * Math.min(1.2, f), 1600, 0.55, 0.4, 'lowpass', 90); salve(0.25, 3400, 0.1, 1, 'highpass'); salve(0.18, 240, 1.3, 0.7, 'lowpass', 80); break; }
        case 'wouf': { const f = Math.min(2, a || 1); salve(0.2 + 0.14 * f, 180, 0.5 + 0.3 * f, 0.5, 'lowpass', 1300); ton(46, 0.4 + 0.25 * f, 0.1 + 0.1 * f, 34); break; }
        case 'paf': salve(0.6, 2400, 0.07, 0.5, 'bandpass', 700); ton(230, 0.09, 0.3, 60, 'square'); break;
        case 'pouf': salve(0.32, 700, 0.3 + 0.12 * (a || 1), 0.5, 'lowpass', 140); ton(70, 0.2, 0.14, 40); break;
        case 'sable': for (let k = 0; k < 14; k++) setTimeout(() => salve(0.07, 2500 + Math.random() * 3000, 0.03, 1.5), k * 22 + Math.random() * 30); break;
        case 'implose': ton(1400, 0.09, 0.12, 90); salve(0.45, 260, 0.2, 0.7, 'lowpass'); setTimeout(() => salve(0.4, 3800, 0.09, 1.2, 'highpass'), 60); break;
        case 'verre': for (let k = 0; k < 9; k++) setTimeout(() => ton(2600 + Math.random() * 3600, 0.08 + Math.random() * 0.2, 0.05, 2200 + Math.random() * 2000), k * 18 + Math.random() * 40); salve(0.2, 6000, 0.12, 1, 'highpass'); break;
        case 'gresil': { const g = a || 0.6; for (let k = 0; k < 9; k++) setTimeout(() => salve(0.03 + 0.07 * g * Math.random(), 3200 + Math.random() * 4800, 0.008 + Math.random() * 0.03, 2), Math.random() * 420); salve(0.035 * g, 5200, 0.45, 0.8, 'highpass'); break; }
        case 'chuinte': salve(0.09 * (a || 0.7), 5200, 0.8, 0.7, 'highpass', 3000); break;
        case 'floc': ton(150 + Math.random() * 90, 0.12, 0.1, 62); salve(0.08 * (a || 0.5) * 2, 500, 0.08, 1, 'lowpass'); break;
        case 'bulle': ton(380 + Math.random() * 500, 0.06, 0.05, 1100 + Math.random() * 500); break;
        case 'tic': ton(2400 + Math.random() * 2200, 0.05, 0.05); break;
        case 'page': salve(0.08, 3600, 0.22, 0.6, 'bandpass', 1400); break;
        case 'eclat': salve(0.32, 900 + Math.random() * 700, 0.05); salve(0.14, 2500, 0.03); break;
        case 'effondre': salve(0.35, 500, 0.8, 0.8, 'lowpass'); for (let k = 0; k < 6; k++) crepite(0.18); break;
        case 'buche': ton(68, 0.4, 0.22, 40); salve(0.25, 420, 0.3, 0.9, 'lowpass'); break;
        case 'retourne': ton(90, 0.25, 0.15, 55); for (let k = 0; k < 5; k++) crepite(0.14); break;
        case 'braises': for (let k = 0; k < 3; k++) crepite(0.1); break;
        case 'souffle': salve(0.06, 700, 0.45, 0.6, 'bandpass', 300); break;
        case 'lance': salve(0.04, 1500, 0.18, 0.7, 'bandpass', 600); break;
        case 'eau': salve(0.16, 5000, 1.1, 0.7, 'highpass', 2500); ton(120, 0.2, 0.08, 60); break;
        case 'eteint': salve(0.1, 5000, 0.9, 0.7, 'highpass'); break;
        case 'essence': salve(0.4, 300, 0.9, 0.6, 'lowpass', 1200); ton(55, 0.7, 0.2, 35); break;
        case 'meche': for (let k = 0; k < 8; k++) setTimeout(() => crepite(0.08), k * 35); break;
        case 'petard': ton(80, 0.35, 0.6, 30, 'triangle'); salve(0.7, 900, 0.35, 0.5, 'lowpass', 120); salve(0.3, 3000, 0.12, 1, 'highpass'); break;
        case 'sel': for (let k = 0; k < 10; k++) setTimeout(() => crepite(0.06), k * 25); break;
        case 'lycopode': salve(0.05, 2400, 0.2, 1); break;
        case 'lycoFeu': salve(0.45, 260, 0.9, 0.5, 'lowpass', 900); ton(48, 0.8, 0.25, 32); break;
        case 'comete': salve(0.2, 4200, 1.5, 3, 'bandpass', 2600); break;
        /* l'homme de bois : les tambours du camp et la foule */
        case 'tambour': { const f = a || 62; ton(f, 0.55, 0.5, f * 0.55, 'sine'); ton(f * 1.55, 0.22, 0.16, f * 0.9, 'triangle'); salve(0.16, 320, 0.09, 0.8, 'lowpass'); break; }
        case 'foule': { const g = a || 1; for (let k = 0; k < 26; k++) setTimeout(() => { const f = 220 + Math.random() * 520; ton(f, 0.5 + Math.random() * 1.2, 0.012 * g, f * (1.1 + Math.random() * 0.5), 'sawtooth'); if (k % 3 === 0) salve(0.05 * g, 900 + Math.random() * 1400, 0.9, 0.7, 'bandpass'); }, Math.random() * 900); break; }
        case 'fusee': salve(0.07, 1800, 0.9, 6, 'bandpass', 5200); break;
        default: break;
      }
    }
    function fermer() { try { if (c) c.close(); } catch (e) { /* rien */ } c = null; on = false; }
    /* volume : 1 = celui du module ; plus bas pour un feu entendu de loin */
    function volume(v) { if (Math.abs(v - niveau) < 0.01) return; niveau = v; if (c && maitre) maitre.gain.setTargetAtTime(on && !document.hidden ? 0.5 * niveau : 0, c.currentTime, 0.5); }
    return { allumer, maj, evenement, fermer, volume, get actif() { return on; } };
  }

  /* le souffle au micro */
  function Souffle() {
    this.c = null; this.flux = null; this.an = null; this.t = null; this.f = null; this.lisse = 0; this.plancher = 0.018;
  }
  Souffle.prototype.demarrer = async function (surCoupure) {
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return { ok: false, erreur: 'Micro indisponible ici. Le geste « Souffler » reste disponible.' };
    let flux = null;
    try {
      /* la carte qui dit pourquoi, puis la fenêtre de l'appareil (briques/autorisations) */
      const r = await window.AUTORISATIONS.ouvrir({ quoi: 'micro', module: 'feu', encore: true,
        titre: 'Ton souffle sur les braises',
        raison: 'Pour que la flamme se couche quand tu souffles, il faut que j’entende ton souffle.',
        sans: 'Sans micro : le geste « Souffler » au doigt fait la même chose.',
        contraintes: { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false },
        surCoupure: (pourquoi) => { if (this.flux !== flux) return; this.arreter(); if (surCoupure) surCoupure(pourquoi); } });
      flux = r.flux;
      if (!flux) return { ok: false, erreur: r.etat === 'sans' ? 'Sans micro : le geste « Souffler » au doigt fait la même chose.' : r.etat === 'refusee' ? 'Micro refusé. Le geste « Souffler » reste disponible.' : 'Impossible d’ouvrir le micro. Le geste « Souffler » reste disponible.' };
      const A = AC(); if (!A) { flux.getTracks().forEach((t) => t.stop()); return { ok: false, erreur: 'Pas de Web Audio sur ce navigateur.' }; }
      const c = new A();
      if (c.state === 'suspended') await c.resume();
      const src = c.createMediaStreamSource(flux), an = c.createAnalyser();
      an.fftSize = 512; an.smoothingTimeConstant = 0.35;
      src.connect(an);   // jamais vers c.destination : aucun écho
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
    const rms = Math.sqrt(s / this.t.length);
    const n = this.f.length, cut = Math.floor(n * 0.22);
    let lo = 0, hi = 0;
    for (let i = 1; i < n; i++) { const v = this.f[i] / 255; if (i < cut) lo += v; else hi += v; }
    lo /= Math.max(1, cut - 1); hi /= Math.max(1, n - cut);
    // le plancher du bruit de la pièce descend vite, remonte lentement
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

  window.FEU_SON = { creer, Souffle };
})();
