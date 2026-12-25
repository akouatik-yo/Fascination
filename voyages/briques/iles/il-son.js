/* Les Îles de la casserole · le son : tout est fabriqué ici (bruit filtré, pépiements), aucun fichier.
   C'est une mise en scène : une coulée d'un million d'années ne « sonne » pas. Coupé tant qu'on ne le demande pas. */
(function (IL) {
  'use strict';
  /* un petit haut-parleur de tablette ne rend presque rien sous 250 Hz : chaque nappe garde une part de son au-dessus */
  const NAPPES = {
    mer: { type: 'lowpass', f: 950, q: 0.4, g: 0.50, houle: 0.11, creux: 0.45 }, vent: { type: 'bandpass', f: 520, q: 0.6, g: 0.42, houle: 0.07, creux: 0.4 },
    lave: { type: 'bandpass', f: 260, q: 0.5, g: 0.85, houle: 0.19, creux: 0.3 }, vapeur: { type: 'highpass', f: 2600, q: 0.5, g: 0.16, houle: 0.31, creux: 0.3 },
    feu: { type: 'bandpass', f: 430, q: 0.7, g: 0.60, houle: 0.23, creux: 0.4 }, eau: { type: 'bandpass', f: 760, q: 0.9, g: 0.50, houle: 0.43, creux: 0.5 },
    profond: { type: 'bandpass', f: 230, q: 0.8, g: 1.1, houle: 0.06, creux: 0.45 }
  };
  IL.son = {
    creer() {
      let ac = null, sortie = null, bruit = null, actif = false, couches = {}, cibles = {}, dernier = 0, prochainOiseau = 0, prochaineBulle = 0, prochaineBraise = 0;
      function monter() {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
        ac = new AC({ latencyHint: 0.1 }); ac.addEventListener('statechange', () => { if (ac && !document.hidden && actif && /suspended|interrupted/.test(ac.state)) setTimeout(() => { if (ac && !document.hidden && actif) ac.resume().catch(() => {}); }, 250); });      // un arrêt non voulu : on relance
        sortie = ac.createGain(); sortie.gain.value = 0.8;
        const comp = ac.createDynamicsCompressor(); sortie.connect(comp); comp.connect(ac.destination);
        bruit = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
        const d = bruit.getChannelData(0); let b = 0;
        for (let i = 0; i < d.length; i++) { const x = Math.random() * 2 - 1; b = (b + 0.04 * x) / 1.04; d[i] = 0.5 * x * 0.35 + b * 3; }
        for (const nom in NAPPES) {
          const n = NAPPES[nom], s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), h = ac.createGain(), o = ac.createOscillator(), a = ac.createGain();
          s.buffer = bruit; s.loop = true; f.type = n.type; f.frequency.value = n.f; f.Q.value = n.q; v.gain.value = 0; h.gain.value = 1;
          o.frequency.value = n.houle; a.gain.value = n.creux; o.connect(a); a.connect(h.gain);
          s.connect(f); f.connect(h); h.connect(v); v.connect(sortie); s.start(ac.currentTime, Math.random() * 3); o.start();
          couches[nom] = v;
        }
        return true;
      }
      function note(f0, f1, duree, vol, pan, type) {
        const o = ac.createOscillator(), v = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null, t = ac.currentTime;
        o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + duree);
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + duree * 0.15); v.gain.exponentialRampToValueAtTime(0.0001, t + duree);
        o.connect(v); if (p) { p.pan.value = pan || 0; v.connect(p); p.connect(sortie); } else v.connect(sortie);
        o.start(t); o.stop(t + duree + 0.05);
      }
      function souffle(f, duree, vol, pan) {
        const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime;
        s.buffer = bruit; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 1.1;
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(vol, t + 0.02); v.gain.exponentialRampToValueAtTime(0.0001, t + duree);
        s.connect(fl); fl.connect(v); v.connect(sortie); s.start(t, Math.random() * 2); s.stop(t + duree + 0.05);
      }
      const S = {
        actif: () => actif,
        basculer() {
          actif = !actif;
          if (actif && !ac && !monter()) actif = false;
          if (ac) (actif ? ac.resume() : ac.suspend());
          return actif;
        },
        suspendre() { if (ac) ac.suspend(); }, reprendre() { if (ac && actif) ac.resume(); },
        jouer(genre, o) {
          if (!actif || !ac) return; o = o || {};
          const force = o.force != null ? o.force : 0.6, h = o.hauteur != null ? o.hauteur : 0.5, pan = o.pan || 0;
          if (genre === 'goutte' || genre === 'eau') note(500 + 900 * h, 1200 + 1400 * h, 0.12, 0.12 * force, pan);
          else if (genre === 'vapeur') souffle(3500 + 2000 * h, 0.7, 0.12 * force, pan);
          else if (genre === 'roche') { souffle(180 + 300 * h, 0.35, 0.5 * force, pan); note(90, 45, 0.3, 0.2 * force, pan); }
          else if (genre === 'lave') { souffle(170 + 160 * h, 1.1, 0.9 * force, pan); souffle(620 + 500 * h, 0.7, 0.35 * force, pan); }
          else if (genre === 'oiseau') { const f = 2200 + 900 * h; note(f, f * 1.35, 0.13, 0.05 * force, pan, 'triangle'); setTimeout(() => actif && note(f * 1.2, f * 0.85, 0.2, 0.04 * force, pan, 'triangle'), 170); }
          else if (genre === 'mer') souffle(500, 1.8, 0.25 * force, pan);
        },
        ambiance(genre, force) { cibles[genre] = { f: force, t: performance.now() }; },
        suivre() {
          if (!actif || !ac) return;
          const m = performance.now(); if (m - dernier < 120) return; dernier = m;
          for (const nom in couches) { const c = cibles[nom], v = c && m - c.t < 1600 ? c.f * NAPPES[nom].g : 0; couches[nom].gain.setTargetAtTime(v, ac.currentTime, 0.6); }
          const de = (g) => { const c = cibles[g]; return c && m - c.t < 1600 ? c.f : 0; }, eau = de('eau'), feu = de('feu');
          if (eau > 0 && m > prochaineBulle) { prochaineBulle = m + 60 + Math.random() * 420 / (0.3 + eau); const f = 380 + 900 * Math.random(); note(f, f * (1.5 + Math.random()), 0.05 + 0.06 * Math.random(), 0.05 * (0.3 + eau), Math.random() * 1.2 - 0.6); }   // des bulles qui montent
          if (feu > 0 && m > prochaineBraise) { prochaineBraise = m + 50 + Math.random() * 700 / (0.2 + feu); souffle(900 + 2600 * Math.random(), 0.03 + 0.05 * Math.random(), 0.30 * (0.3 + feu) * Math.random(), Math.random() * 1.4 - 0.7); }   // la croûte qui craque
          const o = cibles.oiseaux;
          if (o && m - o.t < 1600 && o.f > 0 && m > prochainOiseau) { prochainOiseau = m + 700 + Math.random() * 3500 / (o.f + 0.1); S.jouer('oiseau', { force: o.f, hauteur: Math.random(), pan: Math.random() * 1.6 - 0.8 }); }
        }
      };
      return S;
    }
  };
})(window.IL);
