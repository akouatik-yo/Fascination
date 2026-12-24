/* La Cathédrale de poche · son, fabriqué sur place : chocs de verre, célesta, nappe discrète, réverbération de nef.
   Muet jusqu'au premier toucher. Sortie commune : brique son/sortie.js (limiteur, réverbération calculée). */
(function () {
  'use strict';
  const KC = window.KC;
  let ctx = null, entree = null, envoi = null, retourNef = null, maitre = null;
  let muet = false, voix = 0, dernierChoc = 0;
  try { muet = localStorage.getItem('voyages-kaleidoscope-muet') === '1'; } catch (e) { /* */ }
  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const PENTA = [0, 2, 4, 7, 9]; // ré pentatonique : tout ce qui tombe s'accorde
  const note = (rang) => 62 + 12 * Math.floor(rang / 5) + PENTA[((rang % 5) + 5) % 5];

  function creer() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: 0.1 });
    const S = window.SORTIE_AUDIO;
    maitre = ctx.createGain(); maitre.gain.value = muet ? 0 : 1;
    maitre.connect(S ? S.creer(ctx, {}).entree : ctx.destination);
    entree = ctx.createGain(); entree.connect(maitre);
    envoi = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = S ? S.reponse(ctx, 'cathedrale') : ctx.createBuffer(2, 64, ctx.sampleRate);
    retourNef = ctx.createGain(); retourNef.gain.value = 0.12 + 0.6 * KC.etat.recul;
    envoi.connect(conv); conv.connect(retourNef); retourNef.connect(maitre);
    creerNappe();
  }
  function creerNappe() {
    const g = ctx.createGain(); g.gain.value = 0; g.connect(entree); g.connect(envoi);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(g);
    for (const [midi, vol, lent] of [[38, 0.5, 0.043], [45, 0.34, 0.061], [50, 0.22, 0.037], [57, 0.12, 0.053], [64, 0.06, 0.029]]) {
      const v = ctx.createGain(); v.gain.value = vol; v.connect(f);
      const lfo = ctx.createOscillator(), prof = ctx.createGain(); lfo.frequency.value = lent; prof.gain.value = vol * 0.6; lfo.connect(prof); prof.connect(v.gain); lfo.start();
      for (const desaccord of [-4, 3]) { const o = ctx.createOscillator(); o.frequency.value = midiHz(midi); o.detune.value = desaccord; o.connect(v); o.start(); }
    }
    // elle n'arrive qu'après les premiers chocs
    g.gain.setValueAtTime(0, ctx.currentTime + 12);
    g.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 45);
  }
  /* partiels : [rapport, volume, durée] */
  function coup(f, vol, partiels, pan, quand, versNef) {
    if (!ctx || muet || voix > 22) return;
    const t = Math.max(ctx.currentTime, quand || 0);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = Math.max(-1, Math.min(1, pan || 0));
    p.connect(entree);
    const s = ctx.createGain(); s.gain.value = versNef == null ? 0.6 : versNef; p.connect(s); s.connect(envoi);
    let dernierOsc = null, fin = 0;
    for (const [r, v, duree] of partiels) {
      const hz = f * r; if (hz > 15000) continue;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * v), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      o.connect(g); g.connect(p); o.start(t); o.stop(t + duree + 0.02);
      if (duree > fin) { fin = duree; dernierOsc = o; }
    }
    if (dernierOsc) { voix++; dernierOsc.onended = () => { voix--; p.disconnect(); s.disconnect(); }; }
  }
  const TIMBRES = {
    verre: { base: 1500, p: [[1, 1, 0.22], [2.32, 0.5, 0.12], [3.9, 0.22, 0.06]] },
    perle: { base: 1900, p: [[1, 1, 0.5], [2.76, 0.35, 0.22], [5.4, 0.1, 0.08]] },
    metal: { base: 1100, p: [[1, 0.8, 0.35], [1.51, 0.5, 0.3], [2.44, 0.35, 0.18]] },
    or: { base: 2600, p: [[1, 0.5, 0.08], [1.7, 0.3, 0.05]] },
    huile: { base: 260, p: [[1, 0.6, 0.12]] },
    phosphore: { base: 800, p: [[1, 0.7, 0.9], [2.0, 0.2, 0.5]] }
  };
  function choc(c) {
    if (!ctx || muet) return;
    const t = ctx.currentTime, force = Math.min(1, Math.max(0, c.force || 0));
    if (force < 0.04 || t - dernierChoc < 0.035) return;
    dernierChoc = t;
    const tim = TIMBRES[c.matiere] || TIMBRES.verre;
    const f = tim.base * Math.pow(0.08 / Math.max(0.02, c.r || 0.08), 0.5) * (0.94 + Math.random() * 0.12);
    coup(f, 0.16 * Math.pow(force, 1.3), tim.p, (c.x || 0) * 0.6);
  }

  KC.son = {
    get pret() { return !!ctx; },
    get contexte() { return ctx; },
    get entree() { return entree; },
    get reverb() { return envoi; },
    get muet() { return muet; },
    basculer() {
      muet = !muet; try { localStorage.setItem('voyages-kaleidoscope-muet', muet ? '1' : '0'); } catch (e) { /* */ }
      if (maitre) maitre.gain.setTargetAtTime(muet ? 0 : 1, ctx.currentTime, 0.05);
      return muet;
    },
    celesta(midi, force, pan, quand) { coup(midiHz(midi), 0.14 * (force == null ? 0.7 : force), [[1, 1, 2.2], [2, 0.28, 1.1], [4.02, 0.16, 0.35]], pan, quand, 0.8); },
    cristal(force, pan) { coup(midiHz(note(12 + ((Math.random() * 5) | 0))), 0.12 * (force == null ? 0.7 : force), [[1, 1, 3], [2.76, 0.3, 1.2], [5.4, 0.08, 0.4]], pan, 0, 1.2); },
    accord(notes, duree) { if (!ctx) return; notes.forEach((m, i) => coup(midiHz(m), 0.07, [[1, 1, duree || 4], [2, 0.2, (duree || 4) * 0.6]], (i - (notes.length - 1) / 2) * 0.3, ctx.currentTime + i * 0.06, 1)); },
    init() {
      if (this.branche) return;
      this.branche = true;
      const ouvrir = () => { creer(); if (ctx && ctx.state === 'suspended' && !document.hidden) ctx.resume(); };
      for (const ev of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, ouvrir, { capture: true, passive: true });
      KC.bus.on('choc', choc);
      KC.bus.on('cache', () => { if (ctx) ctx.suspend(); });
      KC.bus.on('visible', () => { if (ctx) ctx.resume(); });
      KC.bus.on('tache', () => KC.son.cristal(0.8, 0));
      let rang = 0;
      KC.bus.on('vitrail', (e) => {
        if (!ctx) return;
        if (e && e.etape === 'soleil') KC.son.accord([50, 57, 62, 66, 69], 6);
        else KC.son.celesta(note((rang++ % 10) + 3), 0.5, 0, 0);
      });
      // la nef s'ouvre : la réverbération grandit avec le recul
      KC.bus.on('etat', (e) => { if (ctx && e.cles.includes('recul')) retourNef.gain.setTargetAtTime(0.12 + 0.6 * KC.etat.recul, ctx.currentTime, 0.3); });
    }
  };
})();
