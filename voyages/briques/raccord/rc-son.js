/* Voyages — briques/raccord · le son discret d'un poste : le souffle du dehors, le clic d'une lame ou d'une tourelle, le frottement d'une molette. Tout est fabriqué sur l'appareil.
   RACCORD.son() → { allumer(oui), actif, clic(force), frotte(angle), lieu(dedans) } ; à allumer sur un geste. */
(function (racine) {
  'use strict';
  const RACCORD = racine.RACCORD = racine.RACCORD || {};
  RACCORD.son = () => {
    let c = null, maitre = null, souffle = null, sourd = null, frot = null, bruit = null, on = false, dedans = false, dernier = 0, cran = 0;
    const monter = () => {
      const AC = racine.AudioContext || racine.webkitAudioContext; if (!AC) return false;
      c = new AC(); maitre = c.createGain(); maitre.gain.value = 0;
      maitre.connect(racine.SORTIE_AUDIO ? racine.SORTIE_AUDIO.creer(c, { reglages: { ajustement: -0.85 } }).entree : c.destination);
      bruit = c.createBuffer(1, c.sampleRate * 4, c.sampleRate); const d = bruit.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = b + (Math.random() * 2 - 1) * 0.04; }
      const boucle = () => { const s = c.createBufferSource(); s.buffer = bruit; s.loop = true; s.start(0, Math.random() * 3); return s; };
      /* le souffle de la nuit contre les vitres : il enfle et retombe lentement */
      sourd = c.createBiquadFilter(); sourd.type = 'lowpass'; sourd.frequency.value = 520; souffle = c.createGain(); souffle.gain.value = 0.11;
      boucle().connect(sourd); sourd.connect(souffle); souffle.connect(maitre);
      const lent = c.createOscillator(), ampl = c.createGain(); lent.frequency.value = 0.09; ampl.gain.value = 0.05; lent.connect(ampl); ampl.connect(souffle.gain); lent.start();
      /* la molette : un grain serré, muet tant qu'on ne tourne pas */
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 1.4; frot = c.createGain(); frot.gain.value = 0; boucle().connect(f); f.connect(frot); frot.connect(maitre);
      return true;
    };
    const toc = (freq, force, duree) => {
      if (!on || !c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.55, t + duree);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(force, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + duree); o.connect(g); g.connect(maitre); o.start(t); o.stop(t + duree + 0.02);
    };
    const S = {
      get actif() { return on; },
      allumer(oui) { if (oui && !c && !monter()) return; on = !!oui; if (!c) return; if (on && c.resume) c.resume(); maitre.gain.setTargetAtTime(on && !document.hidden ? 0.5 : 0, c.currentTime, 0.4); },
      clic(force = 1) { toc(2600, 0.16 * force, 0.035); setTimeout(() => toc(1500, 0.1 * force, 0.06), 45); },
      frotte(angle) { if (!on || !c) return; const t = c.currentTime, v = Math.min(1, Math.abs(angle) * 7); frot.gain.cancelScheduledValues(t); frot.gain.setTargetAtTime(0.16 * v, t, 0.015); frot.gain.setTargetAtTime(0, t + 0.07, 0.05);
        cran += Math.abs(angle); if (cran > 0.22 && t - dernier > 0.03) { cran = 0; dernier = t; toc(3400, 0.028, 0.012); } },
      /* l'œil à l'oculaire : le dehors s'étouffe */
      lieu(d) { if (d === dedans || !c) return; dedans = d; sourd.frequency.setTargetAtTime(d ? 190 : 520, c.currentTime, 0.5); souffle.gain.setTargetAtTime(d ? 0.05 : 0.11, c.currentTime, 0.5); },
    };
    document.addEventListener('visibilitychange', () => { if (c) maitre.gain.setTargetAtTime(on && !document.hidden ? 0.5 : 0, c.currentTime, 0.2); });
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
