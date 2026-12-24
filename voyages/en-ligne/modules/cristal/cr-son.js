/* Le Cristal · le son : facultatif, coupé au départ, entièrement synthétisé (aucun enregistrement).
   son.jouer(genre, {force, pan, hauteur}) pour un événement ; son.continu(nom, 0..1) pour un bruit qui dure.
   La sortie passe par `SORTIE_AUDIO` (limiteur et réverbération communs) quand elle est là. */
(function (CR) {
  'use strict';
  /* [partiels (rapports de fréquence), fréquence de base, durée, volume, bruit (fréquence, part)] */
  const GENRES = {
    touche: [[1], 620, 0.08, 0.05],
    germe: [[1, 2.76], 1480, 0.9, 0.05],
    tinte: [[1, 2.32, 4.25], 1960, 1.4, 0.05],
    verre: [[1, 2.71, 5.1], 880, 1.8, 0.07],
    eau: [[1, 1.5], 420, 0.25, 0.07, [900, 0.3]],
    clic: [[1, 3.9], 2400, 0.07, 0.12, [3200, 1]],
    pierre: [[1, 1.47, 2.09], 92, 0.55, 0.22, [260, 0.8]],
    ouvre: [[1, 1.62], 68, 0.9, 0.2, [420, 1]],
    metal: [[1, 1.51, 2.67, 3.9], 520, 1.6, 0.06],
    bois: [[1, 2.4], 190, 0.16, 0.16, [700, 0.5]],
    plaque: [[1, 3.1], 310, 0.22, 0.12, [1500, 1]],
    papier: [[1], 90, 0.3, 0.0, [2600, 1]]
  };
  /* bruits continus : [type de filtre, fréquence, q, volume] */
  const CONTINUS = { souffle: ['bandpass', 620, 0.6, 0.16], essuie: ['bandpass', 1900, 2.2, 0.1], front: ['highpass', 4200, 0.7, 0.07], feu: ['lowpass', 260, 0.8, 0.12], vent: ['bandpass', 340, 1.4, 0.1], crepite: ['highpass', 2600, 0.8, 0.08] };
  CR.son = {
    creer() {
      let ac = null, sortie = null, bruit = null, actif = false;
      const voix = {};
      function monter() {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
        try {
          ac = new A();
          let entree = ac.destination;
          if (window.SORTIE_AUDIO) { const s = window.SORTIE_AUDIO.creer(ac); s.regler({ espace: 30, salle: 'studio' }); entree = s.entree; }
          sortie = ac.createGain(); sortie.gain.value = 0.8; sortie.connect(entree);
          bruit = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
          const d = bruit.getChannelData(0); let g = 1, f = 0;
          for (let i = 0; i < d.length; i++) { g = (g * 16807) % 2147483647; const b = g / 1073741823.5 - 1; f = f * 0.4 + b * 0.6; d[i] = f; }
        } catch (e) { ac = null; return false; }
        return true;
      }
      function placer(noeud, pan) {
        if (!ac.createStereoPanner || !pan) { noeud.connect(sortie); return; }
        const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); noeud.connect(p); p.connect(sortie);
      }
      return {
        actif(oui) {
          actif = !!oui;
          if (actif && !ac && !monter()) { actif = false; return; }
          if (!ac) return;
          if (actif) ac.resume().catch(() => {}); else { this.silence(); ac.suspend().catch(() => {}); }
        },
        jouer(genre, o) {
          if (!actif || !ac) return;
          o = o || {};
          const G = GENRES[genre] || GENRES.touche, t = ac.currentTime;
          const force = o.force === undefined ? 0.6 : Math.max(0, Math.min(1, o.force));
          const base = G[1] * Math.pow(2, ((o.hauteur === undefined ? 0.5 : o.hauteur) - 0.5) * 1.2);
          if (G[3] > 0) G[0].forEach((r, k) => {
            const os = ac.createOscillator(), g = ac.createGain();
            os.type = 'sine'; os.frequency.value = base * r;
            g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(G[3] * force / (1 + k), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0002, t + G[2] / (1 + k * 0.6));
            os.connect(g); placer(g, o.pan); os.start(t); os.stop(t + G[2] + 0.05);
          });
          if (G[4]) {
            const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
            s.buffer = bruit; f.type = 'bandpass'; f.frequency.value = G[4][0]; f.Q.value = 1.1;
            const d = genre === 'papier' || genre === 'ouvre' ? G[2] : Math.min(0.12, G[2]);
            g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * G[4][1] * force, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + d);
            s.connect(f); f.connect(g); placer(g, o.pan); s.start(t, (t * 3.7) % 1.2, d + 0.05);
          }
        },
        continu(nom, niveau) {
          const C = CONTINUS[nom]; if (!C || !ac) return;
          let v = voix[nom];
          const n = actif ? Math.max(0, Math.min(1, niveau || 0)) : 0;
          if (!v) {
            if (!n) return;
            const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
            s.buffer = bruit; s.loop = true; f.type = C[0]; f.frequency.value = C[1]; f.Q.value = C[2]; g.gain.value = 0;
            s.connect(f); f.connect(g); g.connect(sortie); s.start();
            v = voix[nom] = { g };
          }
          v.g.gain.setTargetAtTime(C[3] * n, ac.currentTime, 0.08);
        },
        silence() { if (ac) for (const k in voix) voix[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.04); },
        reprendre() { if (ac && actif) ac.resume().catch(() => {}); },
        suspendre() { if (ac) ac.suspend().catch(() => {}); }
      };
    }
  };
})(window.CR);
