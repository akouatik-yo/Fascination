/* Le Tisserand du chaos · le son : facultatif, coupé au départ, tiré de ce que les calculs mesurent.
     · une nappe de trois voix, dont le filtre s'ouvre avec l'activité du champ (part du temps passé à calculer, écart à l'uni) ;
     · une note par traversée nouvelle (cinq au plus par seconde), sur une gamme pentatonique ;
     · un souffle bref sous le doigt.
   Aucune bibliothèque ; la sortie passe par `SORTIE_AUDIO` (limiteur et réverbération communs) quand elle est là. */
(function (CH) {
  'use strict';
  const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  CH.son = {
    creer() {
      let ac = null, sortie = null, nappe = null, filtre = null, gain = null, souffle = null, actif = false;
      let total = 0, note = 0, dernier = 0, activite = 0;
      function monter() {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
        ac = new A({ latencyHint: 0.1 });
        let entree = ac.destination;
        if (window.SORTIE_AUDIO) { const s = window.SORTIE_AUDIO.creer(ac); s.regler({ espace: 45, salle: 'cathedrale' }); entree = s.entree; }
        sortie = ac.createGain(); sortie.gain.value = 0.5; sortie.connect(entree);
        filtre = ac.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 320; filtre.Q.value = 0.7;
        gain = ac.createGain(); gain.gain.value = 0; filtre.connect(gain); gain.connect(sortie);
        nappe = [110, 164.81, 220.6].map((f, i) => { const o = ac.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = i * 4 - 4; o.connect(filtre); o.start(); return o; });
        const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let g = 1;
        for (let i = 0; i < d.length; i++) { g = (g * 16807) % 2147483647; d[i] = g / 1073741823.5 - 1; }
        souffle = b;
        return true;
      }
      function pincer(k, force) {
        const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = 440 * Math.pow(2, GAMME[k % GAMME.length] / 12);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07 * force, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + 1.6);
        o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 1.7);
      }
      return {
        actif(oui) {
          actif = !!oui;
          if (actif && !ac && !monter()) { actif = false; return; }
          if (!ac) return;
          if (actif) ac.resume().catch(() => {});
          else { gain.gain.setTargetAtTime(0, ac.currentTime, 0.05); ac.suspend().catch(() => {}); }
        },
        jouer(genre, o) {
          if (!actif || !ac) return;
          const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), force = (o && o.force) || 0.4;
          s.buffer = souffle; f.type = 'bandpass'; f.frequency.value = genre === 'efface' ? 500 : 1800; f.Q.value = 1.2;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 * force, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.28);
          s.connect(f); f.connect(g); g.connect(sortie); s.start(t, (t * 7.3) % 0.6, 0.3);
        },
        mesure(source, v) {
          if (!actif || !ac) return;
          const t = ac.currentTime;
          if (v.total !== undefined) {
            const neuf = v.total - total; total = v.total;
            if (neuf > 0 && neuf < 400 && t - dernier > 0.2) { dernier = t; note = (note * 5 + 3 + (neuf % 7)) % 10; pincer(note, Math.min(1, 0.4 + neuf / 12)); }
          }
          if (v.activite !== undefined) activite += (Math.max(0, Math.min(1, v.activite)) - activite) * 0.1;
          gain.gain.setTargetAtTime(0.035, t, 1.5); filtre.frequency.setTargetAtTime(260 + 900 * activite, t, 0.8);
        },
        silence() { if (ac && actif) gain.gain.setTargetAtTime(0, ac.currentTime, 0.2); },
        reprendre() { if (ac && actif) ac.resume().catch(() => {}); },
        suspendre() { if (ac) ac.suspend().catch(() => {}); }
      };
    }
  };
})(window.CH);
