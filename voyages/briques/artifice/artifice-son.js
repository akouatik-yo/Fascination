/* Voyages — briques/artifice · le son du feu d'artifice (Web Audio, tout fabriqué sur l'appareil)
   ARTIFICE_SON.creer() → { allumer(on), actif(), volume(v), decor(nom), evenement(type, x, y, z, p, camH), fermer() }
   - chaque bruit part au moment de l'éclair, mais arrive après distance / 343 m/s (≈ 1,1 s pour un éclat
     à 380 m) ; il s'affaiblit avec la distance, perd ses aigus (absorption de l'air), se place à gauche
     ou à droite ;
   - éclat : claquement (bruit blanc bref), coup grave (sinus qui glisse de 70 à 30 Hz), roulement (bruit
     brun) ; marron : plus sec, plus fort, avec écho ; départ : le « poum » du mortier et le souffle ;
     sifflet : glissando vibré ; crépitement : une rafale de claquements de 2 à 6 ms, fabriquée une fois ;
     fontaines, roue, cascade, bengale : chuintements ; abeilles : bourdon ; poissons : frisson ;
   - réverbération à convolution : réponse fabriquée selon le décor (le lac : longue, avec le retour de la
     rive et des arbres ; la plage du bac à sable : plus sèche, plus courte) ;
   - compresseur en sortie ; nombre de voix limité ; coupé quand l'onglet se cache ;
   - depuis le lot 7 : tout passe par la sortie commune (son/sortie.js : compresseur doux, limiteur à −1,5 dBFS,
     plafond strict), avec la musique du compositeur (sortieCommune() → { contexte, destination }) : les détonations
     plus une musique ne saturent plus.
   Écrit pour Voyages ; architecture (délai de distance, absorption, convolution, compresseur) d'après
   les archives du lot 4, réécrite ; bruit rose de Paul Kellet comme dans Fascinations (bruits.js). */
(function () {
  'use strict';
  const AC = () => window.AudioContext || window.webkitAudioContext;
  const C_SON = 343;

  function creer() {
    let c = null, maitre = null, sec = null, envoi = null, conv = null, comp = null, on = false, vol = 0.8, decorNom = 'lac';
    let blanc = null, rose = null, brun = null, crep = null, voix = 0, ambG = null, ambSrc = null, sortie = null, busMusique = null;
    const R = {};
    function bruits() {
      const sr = c.sampleRate;
      const mk = (sec, f) => { const b = c.createBuffer(1, Math.round(sr * sec), sr); f(b.getChannelData(0), sr); return b; };
      blanc = mk(3, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
      rose = mk(4, (d) => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } });
      brun = mk(4, (d) => { let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.03 * (Math.random() * 2 - 1)) / 1.03; d[i] = b * 3.2; } });
      // 2,5 s de crépitements : des claquements brefs, en grappes, de hauteurs variées
      crep = mk(2.5, (d, sr) => { let t = 0;
        while (t < d.length) { t += Math.round(sr * (0.004 + Math.random() * 0.03) * (Math.random() < 0.2 ? 3 : 1));
          const L = Math.round(sr * (0.002 + Math.random() * 0.005)), a = 0.4 + Math.random() * 0.6, f = 0.2 + Math.random() * 0.6; let y = 0;
          for (let k = 0; k < L && t + k < d.length; k++) { y = y * f + (Math.random() * 2 - 1) * (1 - f); d[t + k] += y * a * Math.exp(-k / (L * 0.3)) * 2.2; } } });
    }
    // réponse impulsionnelle : bruit qui décroît, et des échos selon le décor
    function reponse(nom) {
      const sr = c.sampleRate, lac = nom !== 'plage', dur = lac ? 3.6 : 2.4;
      const b = c.createBuffer(2, Math.round(sr * dur), sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch); let lp = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          let e = Math.exp(-t / (lac ? 0.9 : 0.45)) * (t < 0.02 ? t / 0.02 : 1);
          if (lac) e += 0.55 * Math.exp(-Math.pow((t - 0.62 - ch * 0.03) / 0.09, 2)) + 0.35 * Math.exp(-Math.pow((t - 1.35 - ch * 0.05) / 0.25, 2)) + 0.18 * Math.exp(-Math.pow((t - 2.3) / 0.4, 2));
          else e += 0.7 * Math.exp(-Math.pow((t - 0.11 - ch * 0.02) / 0.012, 2)) + 0.5 * Math.exp(-Math.pow((t - 0.23 + ch * 0.02) / 0.02, 2)) + 0.3 * Math.exp(-Math.pow((t - 0.41) / 0.05, 2));
          lp += ((Math.random() * 2 - 1) - lp) * (lac ? 0.25 : 0.4);      // la queue perd ses aigus
          d[i] = lp * e * 0.9;
        }
      }
      return b;
    }
    function monter() {
      const A = AC(); if (!A) return false;
      c = new A({ latencyHint: 'interactive' });
      bruits();
      comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      maitre = c.createGain(); maitre.gain.value = 0;
      sec = c.createGain(); sec.gain.value = 0.9;
      envoi = c.createGain(); envoi.gain.value = 0.5;
      conv = c.createConvolver(); conv.buffer = reponse(decorNom);
      const lpr = c.createBiquadFilter(); lpr.type = 'lowpass'; lpr.frequency.value = 3200;
      sec.connect(comp); envoi.connect(conv); conv.connect(lpr); lpr.connect(comp); comp.connect(maitre);
      // la sortie commune : les feux (après leur volume) et la musique, ensemble dans le limiteur
      busMusique = c.createGain(); busMusique.gain.value = 1;
      if (window.SORTIE_AUDIO) {
        sortie = window.SORTIE_AUDIO.creer(c, { reglages: { compresseur: 25, espace: 0, echo: 0 } });
        maitre.connect(sortie.entree); busMusique.connect(sortie.entree);
      } else { maitre.connect(c.destination); busMusique.connect(c.destination); }
      ambiance();
      return true;
    }
    // l'ambiance : l'eau qui clapote (l'étang) ou le ressac et le vent (la plage), très bas
    function ambiance() {
      if (!c) return;
      if (ambSrc) { try { ambSrc.stop(); } catch (e) { /* déjà arrêté */ } }
      const s = c.createBufferSource(); s.buffer = decorNom === 'plage' ? rose : brun; s.loop = true;
      const f = c.createBiquadFilter(); f.type = decorNom === 'plage' ? 'bandpass' : 'lowpass'; f.frequency.value = decorNom === 'plage' ? 320 : 260; f.Q.value = 0.7;
      ambG = c.createGain(); ambG.gain.value = decorNom === 'plage' ? 0.04 : 0.05;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.21; const lg = c.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(ambG.gain); lfo.start();
      s.connect(f); f.connect(ambG); ambG.connect(sec); s.start(); ambSrc = s;
    }
    function allumer(v) {
      try {
        if (v && !c && !monter()) return false;
        if (!c) return false;
        on = !!v;
        if (on && c.state === 'suspended') c.resume().catch(() => {});
        maitre.gain.setTargetAtTime(on && !document.hidden ? vol : 0, c.currentTime, 0.15);
        return on;
      } catch (e) { return false; }
    }
    document.addEventListener('visibilitychange', () => { if (c && maitre) maitre.gain.setTargetAtTime(on && !document.hidden ? vol : 0, c.currentTime, 0.2); });

    // une chaîne pour un bruit venu de (x, y, z) : panoramique, absorption, gain, envoi en réverbération
    function chaine(x, y, z, camH, gain, rev) {
      const d = Math.hypot(x, y - camH, z), at = 1 / (1 + d / 220);
      const g = c.createGain(); g.gain.value = gain * at;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(900, 16000 * Math.exp(-d / 420)); lp.Q.value = 0.5;
      const pan = c.createStereoPanner ? c.createStereoPanner() : null;
      g.connect(lp);
      let fin = lp;
      if (pan) { pan.pan.value = Math.max(-0.9, Math.min(0.9, x / Math.max(80, d) * 1.6)); lp.connect(pan); fin = pan; }
      fin.connect(sec);
      const r = c.createGain(); r.gain.value = rev; fin.connect(r); r.connect(envoi);
      return { entree: g, delai: d / C_SON, d };
    }
    function bruit(buf, dest, t, dur, type, f0, f1, q, a, b, att, dec, off) {
      const s = c.createBufferSource(); s.buffer = buf;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); fl.Q.value = q || 0.7;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(dest);
      s.start(t, off != null ? off : Math.random() * (buf.duration - dur - 0.05 > 0 ? buf.duration - dur - 0.05 : 0), dur + 0.05);
      voix++; s.onended = () => { voix--; };
    }
    function ton(dest, t, dur, type, f0, f1, a, att) {
      const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
      voix++; o.onended = () => { voix--; };
      return o;
    }

    function evenement(type, x, y, z, p, camH) {
      if (!on || !c || document.hidden) return;
      p = p || {};
      if (voix > 70 && type !== 'marron' && type !== 'eclat') return;
      const now = c.currentTime;
      if (type === 'eclat' || type === 'petit' || type === 'marron') {
        const k = type === 'marron' ? 1.6 : type === 'petit' ? 0.45 : Math.min(1.6, p.force || 1);
        const ch = chaine(x, y, z, camH, 0.95, type === 'marron' ? 0.9 : 0.6), t = now + ch.delai;
        bruit(blanc, ch.entree, t, type === 'marron' ? 0.32 : 0.18, 'highpass', 600, 0, 0.5, 0.9 * k, 0, 0.002, 0);
        bruit(blanc, ch.entree, t, 0.5 * Math.sqrt(k), 'lowpass', 3800, 300, 0.6, 0.5 * k, 0, 0.004, 0);
        ton(ch.entree, t, 0.75 * Math.sqrt(k), 'sine', 72 + Math.random() * 14, 28, 0.85 * k, 0.006);
        bruit(brun, ch.entree, t, (type === 'marron' ? 2.6 : 1.6) * Math.sqrt(k), 'lowpass', 420, 90, 0.6, 0.55 * k, 0, 0.05, 0);
      } else if (type === 'depart' || type === 'salve') {
        const ch = chaine(x, 1, z, camH, p.discret ? 0.35 : 0.6, 0.35), t = now + ch.delai;
        ton(ch.entree, t, 0.22, 'sine', 120, 45, 0.7, 0.004);
        bruit(blanc, ch.entree, t, type === 'salve' ? 0.35 : 0.5, 'bandpass', 900, 400, 0.8, 0.35, 0, 0.01);
        if (p.siffle) {   // le sifflet : il part du mortier et monte, en vibrant
          const dur = p.siffle * 0.95;
          const o = ton(ch.entree, t + 0.05, dur, 'sawtooth', 1150 + Math.random() * 200, 2700 + Math.random() * 400, 0.06, 0.2);
          const lfo = c.createOscillator(); lfo.frequency.value = 9 + Math.random() * 5; const lg = c.createGain(); lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
          bruit(blanc, ch.entree, t + 0.05, dur, 'bandpass', 2600, 4200, 6, 0.05, 0, 0.2);
        }
      } else if (type === 'pop' || type === 'crepite') {
        const n = p.n || 1, ch = chaine(x, y, z, camH, 0.55, 0.4);
        if (type === 'pop') {
          if (R.pop && now - R.pop < 0.05) return; R.pop = now;
          const t = now + ch.delai, dur = Math.min(0.35, 0.05 + n * 0.02);
          bruit(crep, ch.entree, t, dur, 'highpass', 1500, 0, 0.5, Math.min(1.2, 0.35 + Math.sqrt(n) * 0.2), 0, 0.002);
        } else {
          const t = now + ch.delai + (p.t0 || 1) * 0.85, dur = Math.max(0.3, (p.t1 || 2) - (p.t0 || 1)) + 0.4;
          bruit(crep, ch.entree, t, Math.min(2.3, dur), 'highpass', 1200, 0, 0.5, Math.min(1.1, 0.3 + Math.sqrt(n) * 0.06), 0, 0.03);
        }
      } else if (type === 'fontaine') {
        const ch = chaine(x, y, z, camH, 0.5, 0.3), t = now + ch.delai, dur = p.duree || 8;
        const s = c.createBufferSource(); s.buffer = p.bengale || p.rideau ? rose : blanc; s.loop = true;
        const fl = c.createBiquadFilter(); fl.type = p.bengale ? 'lowpass' : 'bandpass'; fl.frequency.value = p.bengale ? 500 : p.rideau ? 1800 : p.fort ? 2200 : 3400; fl.Q.value = 0.6;
        const g = c.createGain(); const pk = p.fort ? 0.4 : p.rideau ? 0.45 : 0.28;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + 0.5); g.gain.setValueAtTime(pk, t + dur - 1); g.gain.linearRampToValueAtTime(0.0001, t + dur);
        if (p.roue) { const l = c.createOscillator(); l.frequency.setValueAtTime(3, t); l.frequency.linearRampToValueAtTime(12, t + dur); const lg = c.createGain(); lg.gain.value = pk * 0.6; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur); }
        s.connect(fl); fl.connect(g); g.connect(ch.entree); s.start(t, Math.random()); s.stop(t + dur + 0.1);
        voix++; s.onended = () => { voix--; };
      } else if (type === 'petard') {
        // le pétard : sec, aigu, sans le roulement des bombes ; proche, donc presque sans délai
        const k = Math.min(1.6, p.force || 1), ch = chaine(x, y, z, camH, 0.9, 0.3), t = now + ch.delai;
        bruit(blanc, ch.entree, t, 0.09, 'highpass', 1400, 0, 0.6, 1.1 * k, 0, 0.001, 0);
        bruit(blanc, ch.entree, t, 0.22, 'bandpass', 2400, 700, 0.9, 0.45 * k, 0, 0.002, 0);
        ton(ch.entree, t, 0.12, 'sine', 160, 60, 0.5 * k, 0.002);
      } else if (type === 'meche') {
        // la mèche qui grésille
        const ch = chaine(x, y, z, camH, 0.35, 0.1), t = now + ch.delai, dur = Math.max(0.4, p.duree || 2);
        bruit(blanc, ch.entree, t, dur, 'bandpass', 4200, 3000, 1.6, 0.16, 0, 0.05);
      } else if (type === 'bourdon' || type === 'frisson') {
        const ch = chaine(x, y, z, camH, 0.4, 0.3), t = now + ch.delai, dur = p.duree || 2;
        if (type === 'bourdon') {
          for (let k = 0; k < 3; k++) { const o = ton(ch.entree, t + k * 0.1, dur, 'sawtooth', 180 + k * 70, 320 + k * 90, 0.045, 0.2);
            const l = c.createOscillator(); l.frequency.value = 7 + k * 3; const lg = c.createGain(); lg.gain.value = 40; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
        } else bruit(blanc, ch.entree, t, dur, 'bandpass', 5200, 7000, 2, 0.18, 0, 0.1);
      }
    }
    return {
      allumer, actif: () => on && !!c && c.state === 'running',
      volume(v) { vol = v; if (c && maitre && on) maitre.gain.setTargetAtTime(vol, c.currentTime, 0.1); },
      decor(nom) { if (nom === decorNom) return; decorNom = nom; if (c) { conv.buffer = reponse(nom); ambiance(); } },
      evenement,
      voix: () => voix,
      contexte: () => { if (!c) monter(); return c; },
      sortieCommune: () => { if (!c && !monter()) return null; return { contexte: c, destination: busMusique, sortie }; },
      mesures: () => (sortie ? sortie.mesures() : null),
      fermer() { try { if (c) c.close(); } catch (e) { /* rien */ } c = null; on = false; },
    };
  }
  window.ARTIFICE_SON = { creer };
})();
