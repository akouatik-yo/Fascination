/* Le Graveur à deux mains · les bruits de l'atelier, fabriqués à la volée (aucun fichier son). Global GV.son.
   API pour les bancs (CONTRAT §7) : coup(type, force, {hauteur, pan}) ; frotter(type, force, pan) à chaque image tant que ça frotte.
   Rien ne sonne avant le premier geste ; la coquille peut couper (muet). */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  GV.son = {
    creer() {
      let c = null, sortie = null, bruit = null, muet = false, accordOn = false;
      const frottes = new Map(), dernier = new Map();
      function ouvrir() {
        if (c) { if (c.state === 'suspended' && !muet) c.resume(); return true; }
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return false;
        try {
          c = new AC({ latencyHint: 0.06 });
          let dest = c.destination;
          if (globalThis.SORTIE_AUDIO) dest = SORTIE_AUDIO.creer(c, { reglages: { ajustement: -0.85 } }).entree;
          sortie = c.createGain(); sortie.gain.value = muet ? 0 : 0.8; sortie.connect(dest);
          const n = c.sampleRate * 2; bruit = c.createBuffer(1, n, c.sampleRate);
          const d = bruit.getChannelData(0); let s = 7, b = 0;
          for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const w = s / 1073741823.5 - 1; b = 0.5 * b + 0.5 * w; d[i] = w * 0.6 + b * 0.4; }
          return true;
        } catch (e) { c = null; return false; }
      }
      const vers = (pan, noeud) => {
        if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); noeud.connect(p); p.connect(sortie); } else noeud.connect(sortie);
      };
      /* un éclat de bruit filtré : f Hz, q, durée s, gain */
      function eclat(t, f, q, duree, gain, pan, type = 'bandpass') {
        const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
        s.buffer = bruit; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0004, t + duree);
        s.connect(fl); fl.connect(g); vers(pan, g); s.start(t, Math.random() * 1.5, duree + 0.05);
      }
      function note(t, f, duree, gain, pan, forme = 'sine') {
        const o = c.createOscillator(), g = c.createGain(); o.type = forme; o.frequency.value = f;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, t + duree);
        o.connect(g); vers(pan, g); o.start(t); o.stop(t + duree + 0.05);
      }
      const COUPS = {
        dent: (t, f, o) => { eclat(t, 3200 + Math.random() * 500, 7, 0.028, 0.09 * f, o.pan); note(t, 1900, 0.02, 0.012 * f, o.pan); },
        corde: (t, f, o) => { const h = o.hauteur || 196; note(t, h, 0.9, 0.07 * f, o.pan, 'triangle'); note(t, h * 2.01, 0.4, 0.02 * f, o.pan); eclat(t, 1400, 2, 0.04, 0.05 * f, o.pan); },
        butee: (t, f, o) => { eclat(t, 420, 3, 0.09, 0.3 * f, o.pan); note(t, 130, 0.1, 0.09 * f, o.pan); },
        poids: (t, f, o) => { eclat(t, 240, 1.6, 0.16, 0.22 * f, o.pan); note(t, 72, 0.28, 0.13 * f, o.pan); note(t, 612, 0.35, 0.012 * f, o.pan); },
        tampon: (t, f, o) => { eclat(t, 520, 0.9, 0.11, 0.2 * f, o.pan, 'lowpass'); },
        roue: (t, f, o) => { eclat(t, 1500, 5, 0.05, 0.14 * f, o.pan); note(t, 320, 0.08, 0.04 * f, o.pan, 'triangle'); },
        papier: (t, f, o) => { for (let i = 0; i < 6; i++) eclat(t + i * 0.045 + Math.random() * 0.02, 2600 + Math.random() * 2600, 0.7, 0.14, 0.05 * f, o.pan); },
      };
      /* frottements : [fréquence, résonance, gain, type de filtre] */
      const FROTTES = { plume: [4200, 1.1, 0.04, 'bandpass'], balancier: [260, 0.8, 0.09, 'lowpass'], essuyage: [1500, 0.6, 0.09, 'bandpass'], presse: [150, 2.5, 0.2, 'lowpass'], manivelle: [900, 3, 0.05, 'bandpass'] };
      function frotte(type) {
        let v = frottes.get(type); if (v) return v;
        const def = FROTTES[type]; if (!def) return null;
        const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
        s.buffer = bruit; s.loop = true; fl.type = def[3]; fl.frequency.value = def[0]; fl.Q.value = def[1]; g.gain.value = 0;
        s.connect(fl); fl.connect(g); if (p) { g.connect(p); p.connect(sortie); } else g.connect(sortie); s.start(0, Math.random());
        v = { s, fl, g, p, def, fin: 0 }; frottes.set(type, v); return v;
      }
      /* l'accord des deux pendules, très doux, transposé dans la tessiture audible */
      let accords = null;
      function accord(f1, f2, force = 1) {
        if (!c || !accordOn || muet || !f1 || !f2 || force <= 0) { if (accords) accords.g.gain.setTargetAtTime(0, c.currentTime, 0.3); return; }
        if (!accords) {
          const g = c.createGain(), o1 = c.createOscillator(), o2 = c.createOscillator(); g.gain.value = 0;
          o1.connect(g); o2.connect(g); g.connect(sortie); o1.start(); o2.start(); accords = { g, o1, o2 };
        }
        const k = 220 / Math.min(f1, f2), t = c.currentTime;
        accords.o1.frequency.setTargetAtTime(f1 * k, t, 0.05); accords.o2.frequency.setTargetAtTime(f2 * k, t, 0.05);
        accords.g.gain.setTargetAtTime(0.018 * Math.min(1, force), t, 0.4);
      }
      const premier = () => { ouvrir(); };
      addEventListener('pointerdown', premier, { once: true, capture: true });
      return {
        coup(type, force = 1, o = {}) {
          if (muet || !c || c.state !== 'running' || !COUPS[type]) return;
          const t = c.currentTime; if (t - (dernier.get(type) || 0) < 0.018) return; dernier.set(type, t);
          COUPS[type](t + 0.005, Math.max(0, Math.min(1, force)), o);
        },
        frotter(type, force = 0, pan = 0) {
          if (muet || !c || c.state !== 'running') return;
          const v = frotte(type); if (!v) return;
          const t = c.currentTime, f = Math.max(0, Math.min(1, force));
          v.g.gain.setTargetAtTime(v.def[2] * f, t, 0.05); v.g.gain.setTargetAtTime(0, t + 0.12, 0.08);
          v.fl.frequency.setTargetAtTime(v.def[0] * (0.75 + 0.5 * f), t, 0.08);
          if (v.p) v.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, 0.1);
        },
        accord,
        ecouterAccord(oui) { accordOn = !!oui; if (!oui && accords) accords.g.gain.setTargetAtTime(0, c.currentTime, 0.2); },
        muet(oui) { muet = !!oui; if (sortie) sortie.gain.setTargetAtTime(muet ? 0 : 0.8, c.currentTime, 0.05); },
        suspendre() { if (c && c.state === 'running') c.suspend(); },
        reprendre() { if (c && !muet) c.resume(); },
        get contexte() { return c; },
      };
    },
  };
})();
