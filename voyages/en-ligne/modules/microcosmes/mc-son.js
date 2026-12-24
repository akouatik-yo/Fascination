/* Microcosmes — mc-son.js : les bruits des appareils (clics du revolver, cran des molettes, pompe à vide, haute tension, ventilateur).
   Tout est synthétisé (bruit filtré + oscillateurs) ; sortie par la brique commune SORTIE_AUDIO si elle est là, sinon directement.
   Global MCSON. Aucun son avant le premier geste du doigt (règle des navigateurs) ; MCSON.muet(true) coupe tout. */
(function () {
  'use strict';
  let ctx = null, sortie = null, bruit = null, muet = false, tenus = {};
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC({ latencyHint: 0.1 });
      const maitre = ctx.createGain(); maitre.gain.value = 0.7;
      if (window.SORTIE_AUDIO) { const s = SORTIE_AUDIO.creer(ctx, { reglages: { compresseur: 20 } }); maitre.connect(s.entree); sortie = maitre; }
      else { maitre.connect(ctx.destination); sortie = maitre; }
      bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
    return ctx;
  }
  const ok = () => ctx && !muet && ctx.state !== 'suspended';
  function src(boucle) { const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = !!boucle; if (boucle) s.loopStart = Math.random(); return s; }
  function enveloppe(g, t, a, pic, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(pic, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  // un clic mécanique : bruit bref filtré + petit corps résonant
  function clic(force, ton) {
    if (!ok()) return; force = force == null ? 0.5 : force; ton = ton || 2400;
    const t = ctx.currentTime, s = src(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = ton * (0.9 + Math.random() * 0.2); f.Q.value = 3;
    s.connect(f).connect(g).connect(sortie); enveloppe(g, t, 0.001, 0.35 * force, 0.03); s.start(t, Math.random()); s.stop(t + 0.06);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.value = ton * 0.22;
    o.connect(og).connect(sortie); enveloppe(og, t, 0.002, 0.12 * force, 0.05); o.start(t); o.stop(t + 0.09);
  }
  const cran = (v) => clic(0.28 + 0.2 * (v || 0), 3300);
  const lourd = () => { clic(0.9, 900); setTimeout(() => clic(0.5, 1500), 55); };        // le revolver qui se verrouille
  function crac() {                                                                          // la lame fêlée (doux)
    if (!ok()) return; const t = ctx.currentTime, s = src(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 3500; s.connect(f).connect(g).connect(sortie); enveloppe(g, t, 0.001, 0.25, 0.09); s.start(t); s.stop(t + 0.12);
  }
  function bip(f0, d) {
    if (!ok()) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f0 || 880;
    o.connect(g).connect(sortie); enveloppe(g, t, 0.01, 0.12, d || 0.14); o.start(t); o.stop(t + (d || 0.14) + 0.05);
  }
  // sons continus : on les allume, on règle leur niveau, on les éteint
  const voulus = {};   // ce que l'appareil demande, gardé pendant que le son est coupé
  function continu(nom, fabrique) {
    const regler = (on, niveau) => {
      if (on) voulus[nom] = () => regler(true, niveau); else delete voulus[nom];
      if (!ctx) return;
      const e = tenus[nom];
      if (on && !muet) {
        if (!e) { const n = fabrique(); n.g.gain.value = 0; n.g.connect(sortie); tenus[nom] = n; }
        const n = tenus[nom]; n.g.gain.setTargetAtTime(Math.max(0, niveau == null ? 1 : niveau) * n.vol, ctx.currentTime, 0.12); if (n.regler) n.regler(niveau);
      } else if (e) {
        e.g.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
        const a = e; delete tenus[nom]; setTimeout(() => { try { a.arret.forEach((x) => x.stop()); a.g.disconnect(); } catch (er) { /* déjà arrêté */ } }, 900);
      }
    };
    return regler;
  }
  const pompe = continu('pompe', () => {                // pompe à vide : ronflement grave dont la hauteur monte quand le vide se fait
    const g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), s = src(true), f = ctx.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 46; o2.type = 'square'; o2.frequency.value = 23; f.type = 'lowpass'; f.frequency.value = 260;
    const m = ctx.createGain(); m.gain.value = 0.5; o.connect(f); o2.connect(m).connect(f); s.connect(f); f.connect(g);
    o.start(); o2.start(); s.start(); return { g, vol: 0.16, arret: [o, o2, s], regler: (n) => { o.frequency.value = 40 + 18 * (n == null ? 1 : n); f.frequency.value = 180 + 200 * (n == null ? 1 : n); } };
  });
  const bourdon = continu('ht', () => {                  // haute tension : 50 Hz et ses harmoniques, plus aigu avec les kV
    const g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter();
    o.type = 'sine'; o.frequency.value = 100; o2.type = 'triangle'; o2.frequency.value = 150; f.type = 'lowpass'; f.frequency.value = 900;
    o.connect(f); o2.connect(f); f.connect(g); o.start(); o2.start();
    return { g, vol: 0.05, arret: [o, o2], regler: (n) => { o2.frequency.value = 150 + 90 * (n || 0); } };
  });
  const ventilo = continu('ventilo', () => {
    const g = ctx.createGain(), s = src(true), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6;
    s.connect(f).connect(g); s.start(); return { g, vol: 0.05, arret: [s] };
  });
  const balayage = continu('balayage', () => {            // le grésillement du balayage du faisceau
    const g = ctx.createGain(), s = src(true), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2600;
    s.connect(f).connect(g); s.start(); return { g, vol: 0.03, arret: [s] };
  });
  window.MCSON = { init, clic, cran, lourd, crac, bip, pompe, bourdon, ventilo, balayage, muet(v) { muet = !!v; if (!muet) Object.values(voulus).forEach((f) => f()); if (muet) Object.keys(tenus).forEach((k) => { try { tenus[k].g.gain.value = 0; } catch (e) { /* rien */ } }); }, estMuet: () => muet };
})();
