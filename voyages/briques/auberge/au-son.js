/* L'Auberge · petits sons d'instruments, synthétisés (Web Audio). Rien ne sonne sans un geste ; aucune boucle. */
(function (AU) {
  'use strict';
  let ac = null, sortie = null, bruit = null, actif = true;
  function pret() {
    if (!actif) return false;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C || !(navigator.userActivation ? navigator.userActivation.hasBeenActive : true)) return false;
    if (!ac) {
      ac = new C({ latencyHint: 0.06 }); ac.addEventListener('statechange', () => { if (ac && !document.hidden && actif && /suspended|interrupted/.test(ac.state)) setTimeout(() => { if (ac && !document.hidden && actif) ac.resume().catch(() => {}); }, 250); });      // un arrêt non voulu : on relance
      sortie = ac.createGain(); sortie.gain.value = 0.25; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 20; lim.attack.value = 0.003; sortie.connect(lim); lim.connect(ac.destination);
      bruit = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = bruit.getChannelData(0), alea = AU.noyau.alea(7);
      for (let i = 0; i < d.length; i++) d[i] = alea() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }
  function note(f, quand, duree, force, type, pan) {
    const t = ac.currentTime + quand, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(force, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g); let fin = g;
    if (pan && ac.createStereoPanner) { fin = ac.createStereoPanner(); fin.pan.value = pan; g.connect(fin); }
    fin.connect(sortie); o.start(t); o.stop(t + duree + 0.05);
  }
  function souffle(f, q, quand, duree, force) {
    const t = ac.currentTime + quand, s = ac.createBufferSource(), fi = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bruit; fi.type = 'bandpass'; fi.frequency.value = f; fi.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(force, t + duree * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(fi); fi.connect(g); g.connect(sortie); s.start(t, 0.1); s.stop(t + duree + 0.05);
  }
  AU.son = {
    muet(m) { actif = !m; if (m && ac) ac.suspend(); },
    jouer(genre, o) {
      if (!pret()) return;
      const f = o && o.force != null ? o.force : 0.6, p = (o && o.pan) || 0, h = (o && o.hauteur) != null ? o.hauteur : 0.5;
      if (genre === 'touche') note(900 + 500 * h, 0, 0.09, 0.12 * f, 'triangle', p);
      else if (genre === 'bois') { souffle(420, 6, 0, 0.09, 0.9 * f); note(160, 0, 0.12, 0.2 * f, 'sine', p); }
      else if (genre === 'porte') { souffle(300, 9, 0, 0.5, 0.35 * f); note(98, 0.38, 0.25, 0.25 * f); souffle(900, 3, 0.38, 0.08, 0.5 * f); }
      else if (genre === 'mecanisme') for (let i = 0; i < 4; i++) souffle(2600, 9, i * 0.055, 0.035, 0.5 * f);
      else if (genre === 'papier') { souffle(3200, 0.8, 0, 0.22, 0.25 * f); souffle(5200, 1.2, 0.06, 0.14, 0.18 * f); }
      else if (genre === 'pas') souffle(220, 3, 0, 0.11, 0.8 * f);
      else if (genre === 'marche') {
        /* note de Shepard : la même note à sept octaves, dosées par une cloche fixe sur l'échelle des hauteurs.
           `hauteur` (0..1) fait monter le demi-ton ; arrivée en haut, la gamme est retombée sans qu'on l'entende. */
        for (let o = 0; o < 7; o++) { const q = (o + h) / 7, poids = Math.exp(-Math.pow((q - 0.5) * 4.2, 2)); if (poids > 0.02) note(32.703 * Math.pow(2, o + h), 0, 0.5, 0.17 * f * poids, 'sine', p); }
      }
      else if (genre === 'revele') [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => note(n, i * 0.09, 1.1 - i * 0.1, 0.11 * f, 'sine', p));
    }
  };
})(window.AU);
