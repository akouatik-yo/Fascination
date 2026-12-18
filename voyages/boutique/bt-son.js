/* Voyages · boutique — le son : ambiance par lieu (couches calculées, aucun fichier) et petits bruits au toucher.
   Tout passe par la sortie commune (briques/son/sortie.js : réverbération calculée, compresseur, limiteur) quand elle est chargée.
   Le contexte audio démarre au premier geste ; dans la WebView de l'application, le son n'attend aucun geste. */
(function () {
  'use strict';
  const BT = window.BT;
  const S = (BT.son = { actif: BT.stock.lire('son', true), ctx: null, maitre: null, sortie: null, couches: [], lieu: null });
  let bruitBlanc = null, bruitBrun = null;

  function contexte() {
    if (S.ctx) return S.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { S.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
    const c = S.ctx;
    S.maitre = c.createGain(); S.maitre.gain.value = S.actif ? 0.9 : 0;
    if (window.SORTIE_AUDIO) {
      S.sortie = SORTIE_AUDIO.creer(c, { reglages: { salle: 'salle', espace: 18, compresseur: 35, basses: 1 } });
      S.maitre.connect(S.sortie.entree); S.sortie.sortie.connect(c.destination);
    } else S.maitre.connect(c.destination);
    const n = c.sampleRate * 3;
    bruitBlanc = c.createBuffer(1, n, c.sampleRate); bruitBrun = c.createBuffer(1, n, c.sampleRate);
    const b = bruitBlanc.getChannelData(0), r = bruitBrun.getChannelData(0); let dernier = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b[i] = w; dernier = (dernier + 0.02 * w) / 1.02; r[i] = dernier * 3.5; }
    // les bouts des boucles se raccordent : fondu sur 20 ms
    const f = Math.floor(c.sampleRate * 0.02);
    for (const d of [b, r]) for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
    return c;
  }
  // appelé au premier geste (ou tout de suite dans l'application)
  S.eveiller = () => { const c = contexte(); if (c && c.state === 'suspended') c.resume().catch(() => {}); return c; };
  S.basculer = () => {
    S.actif = !S.actif; BT.stock.ecrire('son', S.actif);
    const c = contexte(); if (c && S.maitre) { S.eveiller(); S.maitre.gain.setTargetAtTime(S.actif ? 0.9 : 0, c.currentTime, 0.15); }
    return S.actif;
  };
  S.suspendre = (oui) => { const c = S.ctx; if (!c) return; if (oui) c.suspend().catch(() => {}); else if (S.actif) c.resume().catch(() => {}); };

  const boucle = (c, buf, fc, q, type) => {
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = 0.05; s.loopEnd = buf.duration - 0.05;
    const f = c.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = fc; f.Q.value = q || 0.7;
    s.connect(f); s.start(0, Math.random() * 2); return { src: s, filtre: f, sortie: f };
  };

  /* couches d'ambiance : chacune rend { sortie, arreter() } ; certaines planifient des évènements au hasard */
  const COUCHES = {
    bruit(c, p) { // vent, pluie lointaine, souffle de la boutique
      const b = boucle(c, p.couleur === 'brun' ? bruitBrun : bruitBlanc, p.filtre || 400, p.q, p.passe);
      if (p.souffle) { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = p.souffle; g.gain.value = (p.filtre || 400) * 0.35; l.connect(g); g.connect(b.filtre.frequency); l.start(); b.lfo = l; }
      return { sortie: b.sortie, arreter() { try { b.src.stop(); if (b.lfo) b.lfo.stop(); } catch (e) { /* */ } } };
    },
    bourdon(c, p) { // un fond grave et vivant
      const g = c.createGain(), o = [], f = p.freq || 55;
      for (const d of [-0.4, 0, 0.5]) { const x = c.createOscillator(); x.type = p.onde || 'sine'; x.frequency.value = f; x.detune.value = d * 9; x.connect(g); x.start(); o.push(x); }
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = p.lent || 0.07; lg.gain.value = 0.35; l.connect(lg); lg.connect(g.gain); g.gain.value = 0.65; l.start(); o.push(l);
      const filtre = c.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = p.filtre || 220; g.connect(filtre);
      return { sortie: filtre, arreter() { o.forEach((x) => { try { x.stop(); } catch (e) { /* */ } }); } };
    },
    hasard(c, p) { // évènements espacés : crépitement, goutte, grincement, tintement, tic-tac…
      const g = c.createGain(); let vivant = true, id = 0;
      const prochain = () => { if (!vivant) return; id = setTimeout(() => { if (S.actif && c.state === 'running') S.jouer(p.son, { niveau: (p.niveauSon || 0.5) * (0.6 + Math.random() * 0.8), vers: g }); prochain(); }, (1000 / (p.cadence || 0.3)) * (0.4 + Math.random() * 1.2)); };
      prochain();
      return { sortie: g, arreter() { vivant = false; clearTimeout(id); } };
    },
  };

  /* l'ambiance d'un lieu : { couches:[{type:'bruit'|'bourdon'|'hasard', niveau, …}] } ; fondu enchaîné avec la précédente */
  S.ambiance = (def, nom) => {
    if (S.lieu === nom) return; S.lieu = nom;
    const c = contexte(); if (!c) return;
    const t = c.currentTime;
    for (const k of S.couches) { k.gain.gain.cancelScheduledValues(t); k.gain.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => { try { k.couche.arreter(); k.gain.disconnect(); } catch (e) { /* */ } }, 2600); }
    S.couches = [];
    for (const p of (def && def.couches) || []) {
      const f = COUCHES[p.type]; if (!f) continue;
      const couche = f(c, p), gain = c.createGain(); gain.gain.value = 0; couche.sortie.connect(gain); gain.connect(S.maitre);
      gain.gain.setTargetAtTime(p.niveau == null ? 0.1 : p.niveau, t, 0.9);
      S.couches.push({ couche, gain });
    }
  };

  /* bruits ponctuels, synthétisés. S.jouer('cloche', { niveau, hauteur, vers }) */
  const SONS = {
    pop(c, d, o) { const x = c.createOscillator(), g = c.createGain(); x.frequency.setValueAtTime(420 * o.h, c.currentTime); x.frequency.exponentialRampToValueAtTime(90 * o.h, c.currentTime + 0.09); g.gain.setValueAtTime(o.n, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12); x.connect(g).connect(d); x.start(); x.stop(c.currentTime + 0.14); },
    tic(c, d, o) { const x = c.createOscillator(), g = c.createGain(); x.type = 'square'; x.frequency.value = 1600 * o.h; g.gain.setValueAtTime(o.n * 0.25, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.025); x.connect(g).connect(d); x.start(); x.stop(c.currentTime + 0.04); },
    cloche(c, d, o) { [1, 2.76, 5.4, 8.9].forEach((m, i) => { const x = c.createOscillator(), g = c.createGain(); x.frequency.value = 520 * o.h * m; g.gain.setValueAtTime(o.n * 0.4 / (i + 1), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + 2.4 / (i + 1)); x.connect(g).connect(d); x.start(); x.stop(c.currentTime + 2.6); }); },
    tintement(c, d, o) { const f = [1, 1.5, 2, 2.5, 3][Math.floor(Math.random() * 5)]; [1, 3.02].forEach((m, i) => { const x = c.createOscillator(), g = c.createGain(); x.frequency.value = 1100 * f * o.h * m; g.gain.setValueAtTime(o.n * 0.25 / (i + 1), c.currentTime); g.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + 1.1); x.connect(g).connect(d); x.start(); x.stop(c.currentTime + 1.2); }); },
    goutte(c, d, o) { const x = c.createOscillator(), g = c.createGain(); const f = (700 + Math.random() * 900) * o.h; x.frequency.setValueAtTime(f, c.currentTime); x.frequency.exponentialRampToValueAtTime(f * 1.9, c.currentTime + 0.06); g.gain.setValueAtTime(o.n * 0.5, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0005, c.currentTime + 0.35); x.connect(g).connect(d); x.start(); x.stop(c.currentTime + 0.4); },
    glou(c, d, o) { const x = c.createOscillator(), g = c.createGain(); x.frequency.setValueAtTime(180 * o.h, c.currentTime); x.frequency.exponentialRampToValueAtTime(420 * o.h, c.currentTime + 0.12); x.frequency.exponentialRampToValueAtTime(140 * o.h, c.currentTime + 0.3); g.gain.setValueAtTime(o.n * 0.6, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.33); x.connect(g).connect(d); x.start(); x.stop(c.currentTime + 0.36); },
    crepitement(c, d, o) { const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = bruitBlanc; f.type = 'bandpass'; f.frequency.value = (1500 + Math.random() * 2500) * o.h; f.Q.value = 1.5; const t = c.currentTime + i * (0.015 + Math.random() * 0.05); g.gain.setValueAtTime(o.n * (0.3 + Math.random() * 0.5), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); s.connect(f).connect(g).connect(d); s.start(t, Math.random()); s.stop(t + 0.04); } },
    grincement(c, d, o) { const x = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); x.type = 'sawtooth'; const t = c.currentTime, f0 = (180 + Math.random() * 80) * o.h; x.frequency.setValueAtTime(f0, t); x.frequency.linearRampToValueAtTime(f0 * 1.5, t + 0.5); x.frequency.linearRampToValueAtTime(f0 * 0.9, t + 0.9); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.n * 0.25, t + 0.2); g.gain.linearRampToValueAtTime(0, t + 0.95); x.connect(f).connect(g).connect(d); x.start(); x.stop(t + 1); },
    porte(c, d, o) { SONS.grincement(c, d, { n: o.n * 1.2, h: 0.8 }); const x = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.85; x.frequency.setValueAtTime(90, t); x.frequency.exponentialRampToValueAtTime(40, t + 0.2); g.gain.setValueAtTime(o.n, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); x.connect(g).connect(d); x.start(t); x.stop(t + 0.3); },
    toc(c, d, o) { for (let i = 0; i < 3; i++) { const x = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.17; x.frequency.setValueAtTime(150 * o.h, t); x.frequency.exponentialRampToValueAtTime(70, t + 0.08); g.gain.setValueAtTime(o.n * 0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); x.connect(g).connect(d); x.start(t); x.stop(t + 0.12); } },
    ronfle(c, d, o) { const x = c.createOscillator(), g = c.createGain(), t = c.currentTime; x.type = 'triangle'; x.frequency.setValueAtTime(110 * o.h, t); x.frequency.linearRampToValueAtTime(80 * o.h, t + 0.9); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.n * 0.4, t + 0.35); g.gain.linearRampToValueAtTime(0, t + 1); x.connect(g).connect(d); x.start(); x.stop(t + 1.05); },
    eclat(c, d, o) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime; s.buffer = bruitBlanc; f.type = 'highpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.5); g.gain.setValueAtTime(o.n * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55); s.connect(f).connect(g).connect(d); s.start(t, Math.random()); s.stop(t + 0.6); },
    souffle(c, d, o) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime; s.buffer = bruitBrun; f.type = 'bandpass'; f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + 0.6); f.Q.value = 1.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.n * 0.9, t + 0.3); g.gain.linearRampToValueAtTime(0, t + 0.9); s.connect(f).connect(g).connect(d); s.start(t, Math.random()); s.stop(t + 1); },
    tictac(c, d, o) { SONS.tic(c, d, { n: o.n, h: 0.8 }); setTimeout(() => { if (S.ctx) SONS.tic(S.ctx, d, { n: o.n * 0.7, h: 0.65 }); }, 500); },
    froisse(c, d, o) { const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), t = c.currentTime; s.buffer = bruitBlanc; f.type = 'highpass'; f.frequency.value = 2500 * o.h; g.gain.setValueAtTime(0, t); for (let i = 0; i < 5; i++) { g.gain.linearRampToValueAtTime(o.n * (0.15 + Math.random() * 0.25), t + i * 0.05 + 0.01); g.gain.linearRampToValueAtTime(0.01, t + i * 0.05 + 0.045); } s.connect(f).connect(g).connect(d); s.start(t, Math.random()); s.stop(t + 0.3); },
    dort(c, d, o) { SONS.ronfle(c, d, { n: o.n * 0.8, h: 0.7 }); },
  };
  S.jouer = (nom, o) => {
    if (!S.actif) return;
    const c = S.eveiller(); if (!c || c.state === 'closed') return;
    const f = SONS[nom]; if (!f) return;
    o = o || {};
    try { f(c, o.vers || S.maitre, { n: o.niveau == null ? 0.5 : o.niveau, h: o.hauteur || 1 }); } catch (e) { /* son impossible : tant pis */ }
  };
  S.noms = Object.keys(SONS);
})();
