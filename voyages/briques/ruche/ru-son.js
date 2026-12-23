/* Ruche — le son (coupable dans les réglages). Un seul contexte Web Audio, créé au premier geste, qui passe par la sortie commune ../son/sortie.js.
   Bourdonnement qui suit la taille de la colonie, chant des reines (« tût » montants puis « couac », comme les vraies), bip du signal stop à 380 Hz,
   grave du frelon, pluie, vent, froissement de papier pour l'interface, et le silence de l'hiver et du geste final.
   Synthétisé, doux par construction, jamais écouté ici : vérifié par l'absence d'exception. API : RUSON.activer(bool), RUSON.jouer(nom). */
(function (g) {
  'use strict';
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
  const S = { ctx: null, maitre: null, sortie: null, on: true, bourdon: null, pluie: null, vent: null, bruit: null, silence: false, dernierClic: 0 };
  function creer() {
    if (S.ctx) return true; const AC = g.AudioContext || g.webkitAudioContext; if (!AC) return false;
    try { S.ctx = new AC({ latencyHint: 'playback' }); } catch (e) { S.ctx = null; return false; }
    const c = S.ctx; S.maitre = c.createGain(); S.maitre.gain.value = 0.0;
    if (g.SORTIE_AUDIO) { S.sortie = g.SORTIE_AUDIO.creer(c, { destination: c.destination, reglages: { salle: 'plein-air', espace: 10, compresseur: 28, largeur: 110 } }); S.maitre.connect(S.sortie.entree); } else S.maitre.connect(c.destination);
    const sr = c.sampleRate | 0, b = c.createBuffer(1, sr * 2, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; S.bruit = b;
    // bourdonnement : deux dents de scie légèrement désaccordées, filtrées, modulées
    const mk = (f, type) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
    const o1 = mk(112, 'sawtooth'), o2 = mk(224.7, 'sawtooth'), lfo = mk(5.5, 'sine'), lg = c.createGain(); lg.gain.value = 3.5; lfo.connect(lg); lg.connect(o1.frequency);
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 260; f.Q.value = 1.2; const gb = c.createGain(); gb.gain.value = 0;
    o1.connect(f); o2.connect(f); f.connect(gb); gb.connect(S.maitre); S.bourdon = { g: gb, f };
    const bruit = (hp, lp, niveau) => { const s = c.createBufferSource(); s.buffer = S.bruit; s.loop = true; const a = c.createBiquadFilter(); a.type = 'highpass'; a.frequency.value = hp; const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; const gg = c.createGain(); gg.gain.value = 0; s.connect(a); a.connect(l); l.connect(gg); gg.connect(S.maitre); s.start(); return gg; };
    S.pluie = bruit(900, 7000); S.vent = bruit(120, 700);
    return true;
  }
  const lisser = (p, v, s) => { if (p && S.ctx) p.setTargetAtTime(v, S.ctx.currentTime, s || 0.4); };
  function activer(b) {
    S.on = b !== false; if (!S.on) { if (S.maitre) lisser(S.maitre.gain, 0, 0.1); return false; }
    if (!creer()) return false; if (S.ctx.state === 'suspended') S.ctx.resume(); lisser(S.maitre.gain, S.silence ? 0 : 0.9, 0.3); return true;
  }
  function note(f0, f1, dur, niv, type, t0, filtre) {
    const c = S.ctx, t = (t0 || c.currentTime), o = c.createOscillator(), gn = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(niv, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    let n = o; if (filtre) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = filtre; o.connect(q); n = q; } n.connect(gn); gn.connect(S.maitre); o.start(t); o.stop(t + dur + 0.05);
  }
  function souffle(dur, bp, niv, t0) {
    const c = S.ctx, t = t0 || c.currentTime, s = c.createBufferSource(); s.buffer = S.bruit; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = bp; f.Q.value = 0.8; const gn = c.createGain();
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(niv, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(gn); gn.connect(S.maitre); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  const SONS = {
    'chant-reine'() { const t = S.ctx.currentTime; for (let i = 0; i < 6; i++) note(420 + i * 8, 470 + i * 8, i < 5 ? 0.42 : 1.1, 0.07, 'sawtooth', t + i * 0.62, 1400); for (let i = 0; i < 5; i++) note(300, 260, 0.14, 0.06, 'sawtooth', t + 4.3 + i * 0.2, 900); },
    stop() { note(380, 380, 0.16, 0.12, 'sine'); },
    frelon() { const t = S.ctx.currentTime; for (let i = 0; i < 8; i++) note(92, 96, 0.5, 0.05, 'sawtooth', t + i * 0.45, 500); },
    pliage() { for (let i = 0; i < 6; i++) souffle(0.09, 2800 + i * 400, 0.05, S.ctx.currentTime + i * 0.07); },
    clic() { souffle(0.05, 3200, 0.025); },
    carte() { souffle(0.16, 1800, 0.05); },
    ouvre() { souffle(0.22, 1400, 0.045); },
    cloche() { note(880, 880, 0.9, 0.04, 'sine'); note(1318, 1318, 0.7, 0.025, 'sine'); },
  };
  function jouer(n) { if (!S.on || !S.ctx || S.ctx.state !== 'running') return; if (n === 'silence') { S.silence = true; lisser(S.maitre.gain, 0, 2.5); return; } if (n === 'pluie' || n === 'vent') { lisser((n === 'pluie' ? S.pluie : S.vent).gain, 0.09, 0.3); setTimeout(() => lisser((n === 'pluie' ? S.pluie : S.vent).gain, 0, 3), 9000); return; } if (SONS[n]) try { SONS[n](); } catch (e) { /* son refusé */ } }
  function maj() {
    const e = g.RU && RU.etat; if (!e || !S.ctx || !S.on) return;
    const hiver = e.saison === 'hiver' && e.acte >= 2, gesteAttente = e.choixEnCours && e.choixEnCours.mode === 'attente';
    const temps = (g.RUSCENE && RUSCENE.S.meteo) || e.meteo; const jour = RU.soleil().alt > -4; const n = Math.max(0, Math.log10(1 + e.pop)); let niv = cl(n / 5, 0, 1) * 0.16 * (jour ? 1 : 0.35) * (hiver ? 0.15 : 1);
    if (temps === 'pluie') niv *= 0.5; if (gesteAttente || e.fin) { S.silence = !!gesteAttente; } if (!gesteAttente && !e.fin) S.silence = false;
    lisser(S.bourdon.g.gain, S.silence ? 0 : niv, 0.6); S.bourdon.f.frequency.setTargetAtTime(220 + n * 35, S.ctx.currentTime, 0.8);
    lisser(S.pluie.gain, temps === 'pluie' ? 0.05 : 0, 1.2); lisser(S.vent.gain, temps === 'vent' || hiver ? 0.025 : 0, 1.5);
    lisser(S.maitre.gain, S.silence ? 0 : 0.9, S.silence ? 2 : 0.5);
  }
  function brancher() {
    RU.on('son', jouer); RU.on('essaimage', () => jouer('chant-reine'));
    RU.on('choisi', () => jouer('carte')); RU.on('achat', () => jouer('ouvre')); RU.on('clic', () => { const t = performance.now(); if (t - S.dernierClic > 90) { S.dernierClic = t; jouer('clic'); } });
    RU.on('danse', (d) => { if (d.genre === 'stop') jouer('stop'); }); RU.on('nouvelle', () => jouer('pliage'));
    setInterval(maj, 500);
    const premier = () => { if (RU.reglage('son') !== false) activer(true); removeEventListener('pointerdown', premier); }; addEventListener('pointerdown', premier);
  }
  g.RUSON = { activer, jouer, brancher, actif: () => S.on && !!S.ctx };
})(window);
