/* Voyages — musiques de l'appareil (brique générique, Web Audio, aucun fichier, aucune requête réseau)
   Tout est synthétisé sur l'appareil :
   - LE SÉQUENCEUR À SIX STYLES de Lumière (arena, intime, cathédrale, house, techno, cosmique) : grosse caisse,
     caisse claire, charleston, basse, nappe, arpège, accords, avec des COUCHES qui s'allument selon le moment
     (une fonction du temps), en direct ou rendu hors ligne en un AudioBuffer ;
   - LES SIX SPECTACLES de Lumière (Émergence, Clair-Obscur, Cathédrale Laser, La Traversée, Pression Basse,
     Nébuleuse) : un style, un tempo, une boucle et leurs couches ;
   - LES DÉMOS de Sillage (Aube minérale, Pluie sur le zinc, Trois matières, Voix témoin, Pièce vide) et ORBITES
     de Résonance (synthwave 120 BPM calculée échantillon par échantillon) ;
   - LE CLAVIER POLYPHONIQUE (Piano doux, Cristal, Brume, Orgue ; dix voix ; cinq gammes ; improvisation).
   Interface complète : NOTES.md.

   MUSIQUES.STYLES  MUSIQUES.SPECTACLES  MUSIQUES.DEMOS  MUSIQUES.GAMMES  MUSIQUES.TIMBRES
   const seq = MUSIQUES.sequenceur(contexte, destination)
     seq.jouer({ style, bpm, couches(s) → { kick, snare, hat, bass, pad, arp, stab, energy }, boucle, depart })
     seq.jouerSpectacle(id, depart?)  seq.aller(t)  seq.pause(on)  seq.arreter()  seq.temps()  seq.enLecture()
   MUSIQUES.rendre({ style | spectacle, bpm, couches, boucle, duree, frequence, depart }) → Promise<AudioBuffer>
   MUSIQUES.demo(id) → Promise<AudioBuffer>     (id : 'aube' | 'pluie' | 'impacts' | 'voix' | 'piece' | 'orbites' | un spectacle)
   const clavier = MUSIQUES.clavier(contexte, destination)
     clavier.timbre(i)  .appuyer(cle, midi, force?)  .relacher(cle)  .toutRelacher()  .improviser(on, { gamme, octave })  .actives()
*/
(function () {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  // ───── 1. le séquenceur à six styles (d'après le synthétiseur de Lumière) ─────
  // Banques d'accords (fréquences en Hz) et fondamentales de basse, quatre mesures par style.
  const BANQUES = {
    arena: { chords: [[110, 130.81, 164.81], [87.31, 110, 130.81], [130.81, 164.81, 196], [98, 123.47, 146.83]], roots: [55, 43.65, 65.41, 49] },          // la m, fa, do, sol
    intime: { chords: [[146.83, 174.61, 220, 261.63], [116.54, 146.83, 174.61, 220], [130.81, 164.81, 196, 246.94], [110, 130.81, 164.81, 196]], roots: [73.42, 58.27, 65.41, 55] },
    cathedral: { chords: [[130.81, 155.56, 196], [103.83, 130.81, 155.56], [116.54, 146.83, 174.61], [98, 123.47, 146.83]], roots: [65.41, 51.91, 58.27, 49] },
    house: { chords: [[110, 130.81, 164.81, 196], [87.31, 110, 130.81, 164.81], [98, 123.47, 146.83, 174.61], [110, 130.81, 164.81, 196]], roots: [55, 43.65, 49, 55] },
    techno: { chords: [[82.41, 98, 123.47], [82.41, 98, 130.81], [82.41, 110, 123.47], [73.42, 98, 116.54]], roots: [41.2, 41.2, 41.2, 36.71] },
    cosmic: { chords: [[123.47, 146.83, 185, 220], [98, 123.47, 146.83, 185], [110, 138.59, 164.81, 196], [92.5, 110, 138.59, 164.81]], roots: [61.74, 49, 55, 46.25] },
  };
  const STYLES = [
    { id: 'arena', nom: 'Arena rock', bpm: 96 }, { id: 'intime', nom: 'Intime', bpm: 74 },
    { id: 'cathedral', nom: 'Électro-symphonique', bpm: 118 }, { id: 'house', nom: 'House mélodique', bpm: 126 },
    { id: 'techno', nom: 'Techno', bpm: 136 }, { id: 'cosmic', nom: 'Disco cosmique', bpm: 112 },
  ];
  const TOUT = { kick: true, snare: true, hat: true, bass: true, pad: true, arp: true, stab: true, energy: 0.7 };
  const entre = (s, a, b) => s >= a && s < b;

  // Les six spectacles de Lumière : couches allumées selon la seconde dans la boucle.
  const SPECTACLES = [
    { id: 'emergence', nom: 'Émergence', sous: 'Arena rock · 96 BPM', style: 'arena', bpm: 96, boucle: 72,
      couches: (s) => { const on = entre(s, 14, 26) || entre(s, 38, 50) || entre(s, 57, 66); return { pad: true, kick: entre(s, 8, 26) || entre(s, 38, 50) || entre(s, 57, 66), snare: on, hat: entre(s, 12, 26) || entre(s, 38, 50) || entre(s, 57, 66), bass: on, arp: entre(s, 18, 50), stab: false, energy: entre(s, 38, 50) ? 0.95 : 0.55 }; } },
    { id: 'clairobscur', nom: 'Clair-Obscur', sous: 'Intime et cinématique · 74 BPM', style: 'intime', bpm: 74, boucle: 68,
      couches: (s) => ({ pad: s < 26.5 || s >= 31, kick: entre(s, 12, 26) || entre(s, 44, 58), snare: false, hat: false, bass: entre(s, 14, 26) || entre(s, 44, 58), arp: s < 26 || entre(s, 33, 60), stab: false, energy: entre(s, 44, 58) ? 0.65 : 0.3 }) },
    { id: 'cathedrale', nom: 'Cathédrale Laser', sous: 'Électro-symphonique · 118 BPM', style: 'cathedral', bpm: 118, boucle: 72,
      couches: (s) => { const on = entre(s, 14, 42) || entre(s, 44, 62); return { pad: s < 42 || s >= 44, kick: on, snare: entre(s, 28, 42) || entre(s, 44, 62), hat: on, bass: on, arp: s < 42 || entre(s, 44, 64), stab: entre(s, 44, 62), energy: entre(s, 44, 62) ? 1 : s >= 28 ? 0.8 : 0.45 }; } },
    { id: 'traversee', nom: 'La Traversée', sous: 'House mélodique · 126 BPM', style: 'house', bpm: 126, boucle: 72,
      couches: (s) => { const on = entre(s, 10, 36) || entre(s, 45, 62); return { pad: true, kick: on, snare: entre(s, 14, 36) || entre(s, 45, 62), hat: on, bass: on, arp: false, stab: entre(s, 22, 36) || entre(s, 45, 62), energy: entre(s, 45, 62) ? 0.92 : 0.6 }; } },
    { id: 'pression', nom: 'Pression Basse', sous: 'Techno · 136 BPM', style: 'techno', bpm: 136, boucle: 72,
      couches: (s) => { const on = entre(s, 12, 38) || entre(s, 41, 60), haut = entre(s, 24, 38) || entre(s, 41, 60); return { pad: s < 38, kick: on, snare: haut, hat: on, bass: on, arp: haut, stab: entre(s, 41, 60), energy: entre(s, 41, 60) ? 1 : clamp((s - 12) / 26, 0.2, 0.9) }; } },
    { id: 'nebuleuse', nom: 'Nébuleuse', sous: 'Disco cosmique · 112 BPM', style: 'cosmic', bpm: 112, boucle: 68,
      couches: (s) => ({ pad: true, kick: entre(s, 14, 59), snare: entre(s, 20, 59), hat: entre(s, 14, 59), bass: entre(s, 14, 59), arp: s < 62, stab: false, energy: entre(s, 46, 59) ? 0.88 : 0.55 }) },
  ];
  const spectacle = (id) => SPECTACLES.find((x) => x.id === id);

  // Une « voix » : les sons élémentaires, écrits pour un contexte et une sortie donnés (direct ou hors ligne).
  function voix(ctx, sortie) {
    const len = Math.floor(ctx.sampleRate * 0.5), bruit = ctx.createBuffer(1, len, ctx.sampleRate), d = bruit.getChannelData(0);
    const h = hasardGraine(7);
    for (let i = 0; i < len; i++) d[i] = h() * 2 - 1;
    return {
      ton(freq, t, dur, type, coupure, vol, q = 1.2) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = coupure; f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.025, dur * 0.25));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f); f.connect(g); g.connect(sortie);
        o.start(t); o.stop(t + dur + 0.05);
      },
      nappe(accord, t, dur, vol, coupure = 900) {
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = coupure;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + Math.min(1, dur * 0.3));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        f.connect(g); g.connect(sortie);
        for (const freq of accord) for (const desaccord of [-5, 5]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = desaccord;
          o.connect(f); o.start(t); o.stop(t + dur + 0.05);
        }
      },
      grosseCaisse(t, vol, f0 = 150, f1 = 42) {
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.11);
        const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 0.38);
      },
      caisseClaire(t, vol, decalage) {
        const s = ctx.createBufferSource(); s.buffer = bruit;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
        const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        s.connect(f); f.connect(g); g.connect(sortie); s.start(t, decalage * 0.2); s.stop(t + 0.18);
      },
      charleston(t, vol, decalage) {
        const s = ctx.createBufferSource(); s.buffer = bruit;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7200;
        const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
        s.connect(f); f.connect(g); g.connect(sortie); s.start(t, decalage * 0.3); s.stop(t + 0.07);
      },
    };
  }

  // Un pas de double croche : ce que joue chaque style (la partition même de Lumière).
  function jouerPas(v, cfg, pas, t, dur, hasard) {
    const L = Object.assign({}, TOUT, cfg.couches ? cfg.couches((pas * dur) % (cfg.boucle || 72)) : {});
    const s16 = pas % 16, mesure = Math.floor(pas / 16) % 4;
    const banque = BANQUES[cfg.style] || BANQUES.arena, accord = banque.chords[mesure], fond = banque.roots[mesure];
    const e = L.energy == null ? 0.6 : L.energy;
    if (s16 === 0 && L.pad) v.nappe(accord, t, 16 * dur, cfg.style === 'intime' ? 0.05 : 0.042, 550 + e * 950);
    switch (cfg.style) {
      case 'arena':
        if ((s16 === 0 || s16 === 8 || s16 === 14) && L.kick) v.grosseCaisse(t, 0.55, 130, 42);
        if ((s16 === 4 || s16 === 12) && L.snare) v.caisseClaire(t, 0.14, hasard());
        if (s16 % 2 === 0 && L.hat) v.charleston(t, s16 % 4 === 2 ? 0.055 : 0.03, hasard());
        if ((s16 === 0 || s16 === 8) && L.bass) v.ton(fond, t, 7 * dur, 'sawtooth', 360 + e * 300, 0.12);
        if (pas % 2 === 0 && L.arp) v.ton(accord[(pas / 2) % accord.length] * 2, t, dur * 1.8, 'triangle', 2600, 0.04);
        break;
      case 'intime':       // battement lent et accords cristallins suspendus
        if ((s16 === 0 || s16 === 3) && L.kick) v.grosseCaisse(t, s16 === 0 ? 0.34 : 0.18, 85, 36);
        if ((s16 === 0 || s16 === 6 || s16 === 10) && L.arp) v.ton(accord[(s16 + mesure) % accord.length] * (s16 === 10 ? 4 : 2), t, dur * 5.5, 'sine', 2400, 0.048);
        if (s16 === 0 && L.bass) v.ton(fond, t, 14 * dur, 'sine', 200, 0.12);
        break;
      case 'cathedral':
        if (s16 % 4 === 0 && L.kick) v.grosseCaisse(t, 0.72, 155, 44);
        if ((s16 === 4 || s16 === 12) && L.snare) v.caisseClaire(t, 0.15, hasard());
        if (s16 % 2 === 1 && L.hat) v.charleston(t, 0.07, hasard());
        if (L.arp) v.ton(accord[pas % accord.length] * (pas % 8 < 4 ? 2 : 4), t, dur * 0.9, 'sawtooth', 750 + e * 2400, 0.045);
        if ((s16 === 0 || s16 === 6 || s16 === 12) && L.bass) v.ton(fond, t, 3 * dur, 'sawtooth', 420 + e * 450, 0.14);
        if (s16 === 0 && L.stab) for (const f of accord) v.ton(f * 2, t, 5 * dur, 'sawtooth', 1600, 0.024);
        break;
      case 'house':
        if (s16 % 4 === 0 && L.kick) v.grosseCaisse(t, 0.85, 150, 44);
        if ((s16 === 4 || s16 === 12) && L.snare) v.caisseClaire(t, 0.13, hasard());
        if (s16 % 4 === 2 && L.hat) v.charleston(t, 0.1, hasard());
        if ([0, 3, 6, 8, 11, 14].includes(s16) && L.bass) v.ton(fond * (s16 === 6 || s16 === 14 ? 1.5 : 1), t, dur * 1.4, 'sawtooth', 520 + e * 320, 0.15);
        if ((s16 === 4 || s16 === 10 || s16 === 14) && L.stab) for (const f of accord) v.ton(f * 2, t, dur * 1.8, 'triangle', 2000, 0.028);
        break;
      case 'techno':
        if (s16 % 4 === 0 && L.kick) v.grosseCaisse(t, 0.96, 175, 38);
        if (L.hat) v.charleston(t, s16 % 4 === 2 ? 0.11 : 0.035, hasard());
        if ((s16 === 4 || s16 === 12) && L.snare) v.caisseClaire(t, 0.11, hasard());
        if (s16 % 2 === 1 && L.bass) v.ton(fond, t, dur * 1.6, 'sawtooth', 240 + e * 240, 0.17);
        if (L.arp && [0, 2, 3, 6, 8, 10, 11, 14].includes(s16)) {      // séquence acide filtrée
          const acide = [1, 1, 1.5, 1.189, 1, 2, 1.5, 1.335];
          v.ton(fond * 2 * acide[pas % acide.length], t, dur * 0.85, 'sawtooth', 420 + e * 2600, 0.065, 7);
        }
        if (s16 === 0 && L.stab) for (const f of accord) v.ton(f * 2, t, dur * 2.2, 'square', 1400, 0.025);
        break;
      case 'cosmic':
        if (s16 % 4 === 0 && L.kick) v.grosseCaisse(t, 0.62, 125, 45);
        if ((s16 === 4 || s16 === 12) && L.snare) v.caisseClaire(t, 0.09, hasard());
        if (s16 % 2 === 0 && L.hat) v.charleston(t, s16 % 4 === 2 ? 0.065 : 0.025, hasard());
        if ([0, 2, 4, 7, 8, 10, 12, 14].includes(s16) && L.bass) v.ton(fond * (s16 % 4 === 2 ? 2 : 1), t, dur * 1.3, 'triangle', 620, 0.14);
        if ((s16 === 0 || s16 === 6 || s16 === 12) && L.arp) v.ton(accord[(s16 / 2) % accord.length] * 4, t, dur * 2.6, 'sine', 3400, 0.032);
        break;
    }
  }
  function configDe(c) {
    if (typeof c === 'string') c = spectacle(c) || { style: c };
    const sp = c.spectacle ? spectacle(c.spectacle) : null;
    const base = Object.assign({}, sp || {}, c);
    const st = STYLES.find((x) => x.id === base.style) || STYLES[0];
    return { style: st.id, bpm: base.bpm || st.bpm, couches: base.couches || null, boucle: base.boucle || 72 };
  }

  // En direct : planification en avance (200 ms) toutes les 25 ms, sur l'horloge audio.
  function sequenceur(ctx, destination) {
    const sortie = ctx.createGain(); sortie.gain.value = 0.48; sortie.connect(destination || ctx.destination);
    let v = null, cfg = null, pas = 0, prochain = 0, minuteur = 0, debutT = 0, debutCtx = 0, pause = false;
    const hasard = hasardGraine(11);
    function tic() {
      if (!cfg || pause) return;
      const dur = 60 / cfg.bpm / 4;
      while (prochain < ctx.currentTime + 0.2) { jouerPas(v, cfg, pas, prochain, dur, hasard); prochain += dur; pas++; }
    }
    function caler(t) {
      const dur = 60 / cfg.bpm / 4;
      pas = Math.ceil(t / dur - 1e-6);
      prochain = ctx.currentTime + 0.06 + (pas * dur - t);
      debutT = t; debutCtx = ctx.currentTime;
    }
    return {
      sortie,
      jouer(c) {
        cfg = configDe(c); v = v || voix(ctx, sortie);
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        pause = false; caler(c.depart || 0);
        clearInterval(minuteur); minuteur = setInterval(tic, 25); tic();
      },
      jouerSpectacle(id, depart) { this.jouer({ spectacle: id, depart: depart || 0 }); },
      aller(t) { if (cfg) caler(t); },
      pause(on) { if (!cfg) return; if (on && !pause) { debutT = this.temps(); pause = true; } else if (!on && pause) { pause = false; caler(debutT); } },
      arreter() { clearInterval(minuteur); cfg = null; sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.05); const g = sortie; setTimeout(() => { g.disconnect(); }, 400); },
      temps() { return cfg ? (pause ? debutT : debutT + ctx.currentTime - debutCtx) : 0; },
      enLecture: () => !!cfg && !pause,
      volume(x) { sortie.gain.setTargetAtTime(x, ctx.currentTime, 0.05); },
    };
  }

  // Hors ligne : la même partition rendue d'un coup (pour l'analyser, la caler dans le compositeur…).
  // depart (s) : ne rendre qu'un morceau, de depart à depart + duree (plus 1,2 s de queue) ; les morceaux
  // posés bout à bout, queues superposées, redonnent le rendu d'un seul tenant (les voix s'additionnent)
  async function rendre(c) {
    const cfg = configDe(c || {}), fe = c.frequence || 44100;
    const duree = c.duree || (cfg.couches ? cfg.boucle : 32);
    const ctx = new OfflineAudioContext(2, Math.ceil((duree + 1.2) * fe), fe);
    const sortie = ctx.createGain(); sortie.gain.value = 0.48; sortie.connect(ctx.destination);
    const v = voix(ctx, sortie), dur = 60 / cfg.bpm / 4, hasard = hasardGraine(11);
    const depart = Math.max(0, c.depart || 0), pas0 = Math.ceil(depart / dur - 1e-6);
    for (let pas = pas0, t = 0.02 + pas0 * dur - depart; t < duree; pas++, t += dur) jouerPas(v, cfg, pas, t, dur, hasard);
    return ctx.startRendering();
  }

  // ───── 2. les démos de Sillage (rendues hors ligne, 44,1 kHz) ─────
  // Code repris tel quel du moteur de Sillage (noms locaux d'origine), fonctions renommées.
  function hasardGraine(i) {
    let f = i >>> 0;
    return () => {
      f += 1831565813;
      let l = f;
      return (
        (l = Math.imul(l ^ (l >>> 15), l | 1)),
        (l ^= l + Math.imul(l ^ (l >>> 7), l | 61)),
        ((l ^ (l >>> 14)) >>> 0) / 4294967296
      );
    };
  }
  function bruitStereo(i, f = 2.2, l = 3) {
    const s = Math.floor(i.sampleRate * f),
      m = i.createBuffer(2, s, i.sampleRate);
    for (let r = 0; r < 2; r++) {
      const b = m.getChannelData(r),
        h = hasardGraine(l + r * 19);
      for (let v = 0; v < s; v++) b[v] = h() * 2 - 1;
    }
    return m;
  }
  async function demoAube() {
    const l = new OfflineAudioContext(2, Math.ceil(1940400), 44100),
      s = l.createGain();
    (s.gain.setValueAtTime(1e-4, 0),
      s.gain.exponentialRampToValueAtTime(0.72, 2.5),
      s.gain.setValueAtTime(0.72, 39.5),
      s.gain.exponentialRampToValueAtTime(1e-4, 43.8));
    const m = l.createDynamicsCompressor();
    ((m.threshold.value = -16),
      (m.ratio.value = 3),
      s.connect(m),
      m.connect(l.destination));
    const r = l.createDelay(2);
    r.delayTime.value = 0.39;
    const b = l.createGain();
    b.gain.value = 0.3;
    const h = l.createBiquadFilter();
    ((h.type = "lowpass"), (h.frequency.value = 2350));
    const v = l.createGain();
    ((v.gain.value = 0.24),
      r.connect(h).connect(b).connect(r),
      r.connect(v).connect(s));
    const p = bruitStereo(l, 2.4, 8),
      A = (q, w = 0.22, C = 1) => {
        if (C > 0) {
          const S = l.createGain();
          ((S.gain.value = C), q.connect(S).connect(s));
        }
        if (w > 0) {
          const S = l.createGain();
          ((S.gain.value = w), q.connect(S).connect(r));
        }
      },
      u = (q, w, C, S = 0.04) => {
        q.forEach((U, k) => {
          const G = l.createOscillator();
          ((G.type = k % 3 === 0 ? "triangle" : "sine"),
            (G.frequency.value = U),
            (G.detune.value = (k - 1) * 4));
          const X = l.createBiquadFilter();
          ((X.type = "lowpass"),
            X.frequency.setValueAtTime(480, w),
            X.frequency.linearRampToValueAtTime(1700, w + C * 0.55),
            X.frequency.linearRampToValueAtTime(520, w + C),
            (X.Q.value = 0.7));
          const H = l.createGain();
          (H.gain.setValueAtTime(1e-4, w),
            H.gain.exponentialRampToValueAtTime(S, w + Math.min(2.8, C * 0.3)),
            H.gain.setValueAtTime(S, w + C * 0.72),
            H.gain.exponentialRampToValueAtTime(1e-4, w + C));
          const Y = l.createStereoPanner();
          ((Y.pan.value = -0.55 + (k / Math.max(1, q.length - 1)) * 1.1),
            G.connect(X).connect(H).connect(Y),
            A(Y, 0.32, 0.8),
            G.start(w),
            G.stop(w + C + 0.1));
        });
      },
      c = (q, w, C = 0.095, S = 0) => {
        const U = l.createOscillator();
        ((U.type = "triangle"), (U.frequency.value = q));
        const k = l.createOscillator();
        ((k.type = "sine"), (k.frequency.value = q * 2.01));
        const G = l.createBiquadFilter();
        ((G.type = "lowpass"),
          G.frequency.setValueAtTime(4200, w),
          G.frequency.exponentialRampToValueAtTime(680, w + 1.8),
          (G.Q.value = 1.5));
        const X = l.createGain();
        (X.gain.setValueAtTime(1e-4, w),
          X.gain.exponentialRampToValueAtTime(C, w + 0.012),
          X.gain.exponentialRampToValueAtTime(1e-4, w + 2.5));
        const H = l.createGain();
        H.gain.value = 0.22;
        const Y = l.createStereoPanner();
        ((Y.pan.value = S),
          U.connect(G),
          k.connect(H).connect(G),
          G.connect(X).connect(Y),
          A(Y, 0.36, 0.75),
          U.start(w),
          k.start(w),
          U.stop(w + 2.7),
          k.stop(w + 2.7));
      },
      o = (q, w, C = 0.055, S = 0) => {
        [1, 2.01, 2.72, 4.08].forEach((U, k) => {
          const G = l.createOscillator();
          ((G.type = "sine"), (G.frequency.value = q * U));
          const X = l.createGain();
          (X.gain.setValueAtTime(1e-4, w),
            X.gain.exponentialRampToValueAtTime(C / (k + 1.2), w + 0.01),
            X.gain.exponentialRampToValueAtTime(1e-4, w + 3.8 / (k * 0.45 + 1)));
          const H = l.createStereoPanner();
          ((H.pan.value = S + k * 0.05),
            G.connect(X).connect(H),
            A(H, 0.42, 0.65),
            G.start(w),
            G.stop(w + 4.2));
        });
      },
      g = (q, w = 0.24) => {
        const C = l.createOscillator();
        ((C.type = "sine"),
          C.frequency.setValueAtTime(122, q),
          C.frequency.exponentialRampToValueAtTime(44, q + 0.28));
        const S = l.createGain();
        (S.gain.setValueAtTime(1e-4, q),
          S.gain.exponentialRampToValueAtTime(w, q + 0.004),
          S.gain.exponentialRampToValueAtTime(1e-4, q + 0.46),
          C.connect(S),
          A(S, 0.06, 1),
          C.start(q),
          C.stop(q + 0.55));
      },
      y = (q, w = 0.026, C = 0.26) => {
        const S = l.createBufferSource();
        S.buffer = p;
        const U = l.createBiquadFilter();
        ((U.type = "highpass"), (U.frequency.value = 7200));
        const k = l.createGain();
        (k.gain.setValueAtTime(w, q),
          k.gain.exponentialRampToValueAtTime(1e-4, q + 0.065));
        const G = l.createStereoPanner();
        ((G.pan.value = C),
          S.connect(U).connect(k).connect(G),
          A(G, 0.08, 0.85),
          S.start(q, 0.1, 0.09));
      },
      E = (q, w, C, S = 0.13) => {
        const U = l.createOscillator();
        ((U.type = "sawtooth"), (U.frequency.value = q));
        const k = l.createBiquadFilter();
        ((k.type = "lowpass"),
          k.frequency.setValueAtTime(170, w),
          k.frequency.exponentialRampToValueAtTime(520, w + 0.2),
          k.frequency.exponentialRampToValueAtTime(150, w + C),
          (k.Q.value = 3));
        const G = l.createGain();
        (G.gain.setValueAtTime(1e-4, w),
          G.gain.exponentialRampToValueAtTime(S, w + 0.025),
          G.gain.exponentialRampToValueAtTime(1e-4, w + C),
          U.connect(k).connect(G),
          A(G, 0.04, 1),
          U.start(w),
          U.stop(w + C + 0.05));
      },
      N = l.createBufferSource();
    ((N.buffer = p), (N.loop = !0));
    const L = l.createBiquadFilter();
    ((L.type = "bandpass"),
      L.frequency.setValueAtTime(900, 0),
      L.frequency.linearRampToValueAtTime(2400, 12),
      L.frequency.linearRampToValueAtTime(500, 26),
      L.frequency.linearRampToValueAtTime(3e3, 39),
      L.frequency.linearRampToValueAtTime(900, 44),
      (L.Q.value = 0.55));
    const M = l.createGain();
    (M.gain.setValueAtTime(1e-4, 0),
      M.gain.exponentialRampToValueAtTime(0.016, 3),
      M.gain.exponentialRampToValueAtTime(0.007, 20),
      M.gain.exponentialRampToValueAtTime(0.026, 26),
      M.gain.exponentialRampToValueAtTime(0.004, 36.5),
      M.gain.exponentialRampToValueAtTime(1e-4, 37.8),
      M.gain.exponentialRampToValueAtTime(0.009, 40),
      M.gain.exponentialRampToValueAtTime(1e-4, 43.6),
      N.connect(L).connect(M),
      A(M, 0.1, 0.85),
      N.start(0),
      u([110, 164.81, 220, 246.94, 329.63], 1.2, 22, 0.031),
      u([82.41, 123.47, 196], 0.4, 9, 0.022),
      o(659.25, 5.1, 0.042, -0.25),
      c(440, 7.2, 0.075, -0.22));
    const D = [440, 523.25, 659.25, 523.25, 587.33, 440, 392, 523.25];
    [
      8.6, 9.35, 10.3, 11.1, 12.15, 13.05, 14.1, 15.05, 16.25, 17.2, 18.1, 19.3,
      20.05,
    ].forEach((q, w) =>
      c(D[w % D.length], q, 0.06 + (w % 3) * 0.01, w % 2 ? 0.3 : -0.32),
    );
    for (let q = 8; q < 21.5; q += 0.44)
      (g(q, q % 1.76 < 0.01 ? 0.19 : 0.08),
        Math.round((q - 8) / 0.44) % 2 === 1 && y(q, 0.022));
    ([110, 82.41, 110, 98, 82.41, 110].forEach((q, w) =>
      E(q, 9 + w * 1.76, 0.6, 0.1),
    ),
      u([146.83, 220, 293.66, 349.23], 14, 9, 0.023),
      o(880, 19.4, 0.026, 0.4),
      c(392, 23.5, 0.052, -0.1),
      c(587.33, 25.2, 0.045, 0.16),
      o(493.88, 24.1, 0.033, -0.35));
    const R = l.createBufferSource();
    R.buffer = p;
    const _ = l.createBiquadFilter();
    ((_.type = "bandpass"),
      (_.Q.value = 1.1),
      _.frequency.setValueAtTime(400, 23.6),
      _.frequency.exponentialRampToValueAtTime(6800, 27.2));
    const P = l.createGain();
    (P.gain.setValueAtTime(1e-4, 23.6),
      P.gain.exponentialRampToValueAtTime(0.04, 26.2),
      P.gain.exponentialRampToValueAtTime(1e-4, 27.35),
      R.connect(_).connect(P),
      A(P, 0.2, 0.8),
      R.start(23.6, 0, 4),
      g(27.5, 0.31),
      y(27.62, 0.055, -0.24),
      u([110, 164.81, 261.63, 329.63], 27.7, 8.2, 0.036),
      [
        27.9, 28.36, 28.82, 29.28, 29.74, 30.2, 30.66, 31.12, 31.58, 32.04,
      ].forEach((q, w) =>
        c(D[(w * 3) % D.length], q, 0.058, w % 2 ? -0.35 : 0.35),
      ));
    for (let q = 27.9; q < 32.3; q += 0.46) (g(q, 0.15), y(q + 0.23, 0.03, 0.3));
    for (let q = 0; q < 5; q++)
      E([110, 82.41, 98, 110, 73.42][q], 28.1 + q * 0.92, 0.42, 0.095);
    o(1174.66, 31.2, 0.027, 0.3);
    const W = l.createBufferSource();
    ((W.buffer = p), (W.loop = !0));
    const j = l.createBiquadFilter();
    ((j.type = "bandpass"), (j.frequency.value = 1800), (j.Q.value = 0.5));
    const F = l.createGain();
    return (
      F.gain.setValueAtTime(1e-4, 33),
      F.gain.exponentialRampToValueAtTime(0.0035, 34.3),
      F.gain.exponentialRampToValueAtTime(1e-4, 38.9),
      W.connect(j).connect(F).connect(s),
      W.start(33),
      u([110, 164.81, 220, 277.18, 329.63], 39.4, 4.3, 0.042),
      o(880, 40, 0.036, 0),
      l.startRendering()
    );
  }
  async function demoPluie() {
    const l = new OfflineAudioContext(2, Math.ceil(1323e3), 44100),
      s = l.createGain();
    (s.gain.setValueAtTime(1e-4, 0),
      s.gain.exponentialRampToValueAtTime(0.6, 2.2),
      s.gain.setValueAtTime(0.6, 27),
      s.gain.exponentialRampToValueAtTime(1e-4, 29.6),
      s.connect(l.destination));
    const m = bruitStereo(l, 3.2, 22),
      r = l.createBufferSource();
    ((r.buffer = m), (r.loop = !0));
    const b = l.createBiquadFilter();
    ((b.type = "highpass"), (b.frequency.value = 680));
    const h = l.createBiquadFilter();
    ((h.type = "lowpass"),
      h.frequency.setValueAtTime(8200, 0),
      h.frequency.linearRampToValueAtTime(4200, 13),
      h.frequency.linearRampToValueAtTime(9e3, 22));
    const v = l.createGain();
    (v.gain.setValueAtTime(1e-4, 0),
      v.gain.exponentialRampToValueAtTime(0.055, 2.6),
      v.gain.linearRampToValueAtTime(0.075, 12),
      v.gain.linearRampToValueAtTime(0.05, 21),
      v.gain.linearRampToValueAtTime(0.082, 24),
      v.gain.exponentialRampToValueAtTime(1e-4, 29.5),
      r.connect(b).connect(h).connect(v).connect(s),
      r.start(0));
    const p = hasardGraine(91),
      A = 320;
    for (let g = 0; g < A; g++) {
      const y = 0.5 + p() * 28.2,
        E = p() * 2 - 1,
        N = 900 + p() * 5200,
        L = l.createBufferSource();
      L.buffer = m;
      const M = l.createBiquadFilter();
      ((M.type = "bandpass"),
        (M.frequency.value = N),
        (M.Q.value = 5 + p() * 15));
      const D = l.createGain(),
        O = 0.006 + p() * 0.028;
      (D.gain.setValueAtTime(1e-4, y),
        D.gain.exponentialRampToValueAtTime(O, y + 0.002),
        D.gain.exponentialRampToValueAtTime(1e-4, y + 0.025 + p() * 0.11));
      const R = l.createStereoPanner();
      ((R.pan.value = E),
        L.connect(M).connect(D).connect(R).connect(s),
        L.start(y, p(), 0.15));
    }
    [6.2, 11.4, 11.55, 17.8, 23.2, 26.1].forEach((g, y) => {
      const E = l.createOscillator();
      ((E.type = "sine"),
        E.frequency.setValueAtTime(520 + y * 94, g),
        E.frequency.exponentialRampToValueAtTime(260 + y * 31, g + 0.3));
      const N = l.createGain();
      (N.gain.setValueAtTime(1e-4, g),
        N.gain.exponentialRampToValueAtTime(0.035, g + 0.005),
        N.gain.exponentialRampToValueAtTime(1e-4, g + 0.6));
      const L = l.createStereoPanner();
      ((L.pan.value = -0.7 + y * 0.28),
        E.connect(N).connect(L).connect(s),
        E.start(g),
        E.stop(g + 0.7));
    });
    const u = l.createBufferSource();
    u.buffer = m;
    const c = l.createBiquadFilter();
    ((c.type = "lowpass"), (c.frequency.value = 130), (c.Q.value = 1.5));
    const o = l.createGain();
    return (
      o.gain.setValueAtTime(1e-4, 13.2),
      o.gain.exponentialRampToValueAtTime(0.21, 14.1),
      o.gain.exponentialRampToValueAtTime(1e-4, 19.4),
      u.connect(c).connect(o).connect(s),
      u.start(13.2, 0, 7),
      l.startRendering()
    );
  }
  async function demoImpacts() {
    const l = new OfflineAudioContext(2, Math.ceil(705600), 44100),
      s = l.createGain();
    s.gain.value = 0.7;
    const m = l.createDynamicsCompressor();
    ((m.threshold.value = -12),
      (m.ratio.value = 4),
      s.connect(m).connect(l.destination));
    const r = bruitStereo(l, 2.4, 41),
      b = l.createBufferSource();
    ((b.buffer = r), (b.loop = !0));
    const h = l.createBiquadFilter();
    ((h.type = "lowpass"), (h.frequency.value = 380));
    const v = l.createGain();
    ((v.gain.value = 0.0032), b.connect(h).connect(v).connect(s), b.start(0));
    const p = (A, u) => {
      const c = l.createStereoPanner();
      if (
        ((c.pan.value = u === "bois" ? -0.32 : u === "metal" ? 0.34 : 0.04),
        c.connect(s),
        u === "bois")
      ) {
        const o = l.createOscillator();
        ((o.type = "sine"),
          o.frequency.setValueAtTime(330, A),
          o.frequency.exponentialRampToValueAtTime(146, A + 0.19));
        const g = l.createGain();
        (g.gain.setValueAtTime(1e-4, A),
          g.gain.exponentialRampToValueAtTime(0.62, A + 0.003),
          g.gain.exponentialRampToValueAtTime(1e-4, A + 0.38),
          o.connect(g).connect(c),
          o.start(A),
          o.stop(A + 0.5));
        const y = l.createBufferSource();
        y.buffer = r;
        const E = l.createBiquadFilter();
        ((E.type = "bandpass"), (E.frequency.value = 1250), (E.Q.value = 1.8));
        const N = l.createGain();
        (N.gain.setValueAtTime(0.3, A),
          N.gain.exponentialRampToValueAtTime(1e-4, A + 0.055),
          y.connect(E).connect(N).connect(c),
          y.start(A, 0.2, 0.08));
      } else if (u === "metal") {
        [2.1, 3.42, 5.17, 7.63, 10.1].forEach((E, N) => {
          const L = l.createOscillator();
          ((L.type = "sine"), (L.frequency.value = 392 * E));
          const M = l.createGain();
          (M.gain.setValueAtTime(1e-4, A),
            M.gain.exponentialRampToValueAtTime(0.2 / (N + 1), A + 0.002),
            M.gain.exponentialRampToValueAtTime(1e-4, A + 3.4 / (N * 0.4 + 1)),
            L.connect(M).connect(c),
            L.start(A),
            L.stop(A + 3.6));
        });
        const o = l.createBufferSource();
        o.buffer = r;
        const g = l.createBiquadFilter();
        ((g.type = "highpass"), (g.frequency.value = 2800));
        const y = l.createGain();
        (y.gain.setValueAtTime(0.42, A),
          y.gain.exponentialRampToValueAtTime(1e-4, A + 0.14),
          o.connect(g).connect(y).connect(c),
          o.start(A, 0.3, 0.16));
      } else {
        const o = l.createOscillator();
        ((o.type = "sine"),
          o.frequency.setValueAtTime(94, A),
          o.frequency.exponentialRampToValueAtTime(52, A + 0.24));
        const g = l.createGain();
        (g.gain.setValueAtTime(1e-4, A),
          g.gain.exponentialRampToValueAtTime(0.54, A + 0.004),
          g.gain.exponentialRampToValueAtTime(1e-4, A + 0.52),
          o.connect(g).connect(c),
          o.start(A),
          o.stop(A + 0.6));
        const y = l.createBufferSource();
        y.buffer = r;
        const E = l.createBiquadFilter();
        ((E.type = "lowpass"), (E.frequency.value = 1900));
        const N = l.createGain();
        (N.gain.setValueAtTime(0.26, A),
          N.gain.exponentialRampToValueAtTime(1e-4, A + 0.22),
          y.connect(E).connect(N).connect(c),
          y.start(A, 0.6, 0.24));
      }
    };
    return (
      p(1.2, "bois"),
      p(5.15, "metal"),
      p(10.1, "pierre"),
      p(13.45, "metal"),
      l.startRendering()
    );
  }
  async function demoVoix() {
    const l = new OfflineAudioContext(2, Math.ceil(793800), 44100),
      s = l.createGain();
    (s.gain.setValueAtTime(1e-4, 0),
      s.gain.exponentialRampToValueAtTime(0.7, 0.6),
      s.gain.setValueAtTime(0.7, 15.8),
      s.gain.exponentialRampToValueAtTime(1e-4, 17.7));
    const m = l.createDynamicsCompressor();
    s.connect(m).connect(l.destination);
    const r = l.createDelay(1);
    r.delayTime.value = 0.19;
    const b = l.createGain();
    b.gain.value = 0.22;
    const h = l.createGain();
    ((h.gain.value = 0.12), r.connect(b).connect(r), r.connect(h).connect(s));
    const v = bruitStereo(l, 2.5, 65);
    return (
      [
        { at: 1.1, dur: 0.52, f0: 136, vowel: [720, 1180, 2500] },
        { at: 1.75, dur: 0.38, f0: 150, vowel: [390, 1990, 2550] },
        { at: 2.3, dur: 0.74, f0: 126, vowel: [590, 880, 2440] },
        { at: 3.5, dur: 0.31, f0: 155, vowel: [430, 1100, 2380] },
        { at: 3.95, dur: 0.58, f0: 140, vowel: [720, 1290, 2490] },
        { at: 5.25, dur: 0.9, f0: 119, vowel: [320, 2200, 2700] },
        { at: 6.55, dur: 0.42, f0: 146, vowel: [640, 1040, 2400] },
        { at: 7.15, dur: 0.68, f0: 132, vowel: [470, 1560, 2520] },
        { at: 8.45, dur: 0.5, f0: 121, vowel: [760, 1200, 2450] },
        { at: 9.25, dur: 0.86, f0: 143, vowel: [400, 1900, 2600] },
        { at: 11.1, dur: 0.61, f0: 130, vowel: [660, 1120, 2360] },
        { at: 12.3, dur: 1.1, f0: 116, vowel: [350, 2130, 2660] },
      ].forEach((A, u) => {
        const { at: c, dur: o, f0: g, vowel: y } = A,
          E = l.createOscillator();
        ((E.type = "sawtooth"),
          E.frequency.setValueAtTime(g, c),
          E.frequency.linearRampToValueAtTime(
            g * (u % 2 ? 0.955 : 1.045),
            c + o,
          ));
        const N = l.createOscillator();
        N.frequency.value = 4.6;
        const L = l.createGain();
        ((L.gain.value = 2.2), N.connect(L).connect(E.detune));
        const M = l.createGain();
        (M.gain.setValueAtTime(1e-4, c),
          M.gain.exponentialRampToValueAtTime(0.13, c + 0.045),
          M.gain.setValueAtTime(0.12, c + o * 0.65),
          M.gain.exponentialRampToValueAtTime(1e-4, c + o));
        const D = l.createGain();
        (y.forEach((W, j) => {
          const F = l.createBiquadFilter();
          ((F.type = "bandpass"),
            (F.frequency.value = W),
            (F.Q.value = 7 + j * 3));
          const q = l.createGain();
          ((q.gain.value = j === 0 ? 1 : j === 1 ? 0.53 : 0.24),
            E.connect(F).connect(q).connect(D));
        }),
          E.connect(D));
        const O = l.createBufferSource();
        O.buffer = v;
        const R = l.createBiquadFilter();
        ((R.type = "bandpass"), (R.frequency.value = 2800), (R.Q.value = 0.8));
        const _ = l.createGain();
        (_.gain.setValueAtTime(1e-4, c),
          _.gain.exponentialRampToValueAtTime(0.018, c + 0.04),
          _.gain.exponentialRampToValueAtTime(1e-4, c + o),
          O.connect(R).connect(_).connect(D));
        const P = l.createStereoPanner();
        ((P.pan.value = Math.sin(u * 1.7) * 0.22), D.connect(M).connect(P));
        const B = l.createGain();
        ((B.gain.value = 0.2),
          P.connect(s),
          P.connect(B).connect(r),
          E.start(c),
          E.stop(c + o + 0.05),
          N.start(c),
          N.stop(c + o + 0.05),
          O.start(c, 0.1, o + 0.02));
      }),
      [4.75, 8.1, 10.45, 13.8].forEach((A, u) => {
        const c = l.createBufferSource();
        c.buffer = v;
        const o = l.createBiquadFilter();
        ((o.type = "bandpass"),
          (o.frequency.value = 1600 + u * 160),
          (o.Q.value = 0.6));
        const g = l.createGain();
        (g.gain.setValueAtTime(1e-4, A),
          g.gain.exponentialRampToValueAtTime(0.023, A + 0.09),
          g.gain.exponentialRampToValueAtTime(1e-4, A + 0.4),
          c.connect(o).connect(g).connect(s),
          c.start(A, u * 0.2, 0.5));
      }),
      l.startRendering()
    );
  }
  async function demoPiece() {
    const l = new OfflineAudioContext(2, Math.ceil(882e3), 44100),
      s = bruitStereo(l, 3, 77),
      m = l.createBufferSource();
    ((m.buffer = s), (m.loop = !0));
    const r = l.createBiquadFilter();
    ((r.type = "lowpass"), (r.frequency.value = 900));
    const b = l.createGain();
    (b.gain.setValueAtTime(1e-4, 0),
      b.gain.exponentialRampToValueAtTime(0.0016, 1.5),
      b.gain.setValueAtTime(0.0016, 18.5),
      b.gain.exponentialRampToValueAtTime(1e-4, 19.9),
      m.connect(r).connect(b).connect(l.destination),
      m.start(0));
    const h = l.createOscillator();
    ((h.type = "sawtooth"),
      h.frequency.setValueAtTime(180, 9),
      h.frequency.linearRampToValueAtTime(140, 9.6));
    const v = l.createBiquadFilter();
    ((v.type = "bandpass"), (v.frequency.value = 1200), (v.Q.value = 6));
    const p = l.createGain();
    (p.gain.setValueAtTime(1e-4, 9),
      p.gain.exponentialRampToValueAtTime(0.006, 9.15),
      p.gain.exponentialRampToValueAtTime(1e-4, 9.7));
    const A = l.createStereoPanner();
    return (
      (A.pan.value = -0.6),
      h.connect(v).connect(p).connect(A).connect(l.destination),
      h.start(9),
      h.stop(9.8),
      l.startRendering()
    );
  }

  // ───── 3. Orbites (Résonance) : synthwave 120 BPM, 96 s, calculée échantillon par échantillon ─────
  // Nappe à quatre partiels, grosse caisse et basse saturée (mesures 4 à 22 et 28 à 45), arpège, et un thème
  // au « lead » FM (mesures 12 à 19 et 28 à 43) ; écho de 375 ms ; le bruit est tiré d'une graine (rendu stable) ;
  // −1 dB par rapport à l'original, dont les crêtes dépassaient 0 dBFS.
  function orbites(frequence) {
    const fe = frequence || 44100, n = Math.round(96 * fe), TAU = 2 * Math.PI, sin = Math.sin;
    const buf = new AudioBuffer({ length: n, sampleRate: fe, numberOfChannels: 2 });
    const BASSES = [38, 34, 41, 36, 38, 34, 36, 33], ARPEGE = [12, 19, 24, 31, 26, 24, 19, 36];
    const THEME = [69, 72, 74, 77, 76, 72, 69, 67, 65, 69, 72, 74, 72, 69, 64, 67];
    const echo = Math.round(0.375 * fe);
    for (let c = 0; c < 2; c++) {
      const s = buf.getChannelData(c), h = hasardGraine(120 + c);
      for (let i = 0; i < n; i++) {
        const t = i / fe, croche = Math.floor(t * 4), mesure = croche >> 3;
        const tNoire = t % 0.5, tCroche = t % 0.25, tBlanche = t % 2;
        const note = BASSES[mesure % 8], w = 440 * 2 ** ((note - 69) / 12) * TAU;
        const rythme = (mesure >= 4 && mesure < 23) || (mesure >= 28 && mesure < 46);
        const theme = (mesure >= 12 && mesure < 20) || (mesure >= 28 && mesure < 44);
        // nappe
        let x = (sin(w * t * 2) + sin(w * t * 3.001) + sin(w * t * (note === 38 ? 2.3784 : 2.51984) + c * 0.6) + sin(w * t * 4.006)) * 0.052 * Math.min(1, tBlanche * 5, (2 - tBlanche) * 4);
        if (rythme) {
          x += 0.45 * sin(288 * tNoire + 23 * (1 - Math.exp(-45 * tNoire))) * Math.exp(-12 * tNoire);                                  // grosse caisse
          x += 0.22 * Math.tanh(1.7 * sin(w * (croche % 8 === 7 ? 2 : 1) * tCroche)) * Math.min(1, tCroche * 44, (0.25 - tCroche) * 28) * Math.min(1, tNoire * 12);  // basse
          x += (h() - 0.5) * (0.16 * Math.exp(-62 * tCroche) + (croche % 4 === 2 ? 0.37 * Math.exp(-23 * tCroche) : 0));             // charleston, caisse claire
        }
        if (mesure > 1 && mesure < 46) {                                                                                                // arpège
          const wa = w * 2 ** (ARPEGE[(croche + (theme ? 3 : 0)) % 8] / 12);
          x += (sin(wa * tCroche + c * 0.3) + 0.29 * sin(2.01 * wa * tCroche)) * 0.142 * Math.exp(-9 * tCroche) * Math.min(1, tCroche * 250, (0.25 - tCroche) * 100);
        }
        if (theme) {                                                                                                                    // thème
          const tn = t % 1, wt = TAU * 440 * 2 ** ((THEME[Math.floor(t) % 16] - 69) / 12);
          x += 0.12 * (sin(wt * tn + 0.8 * sin(34 * tn)) + sin(wt * tn * (1.003 - c * 0.006))) * Math.min(1, tn * 27, (1 - tn) * 6) * Math.exp(-1.5 * tn);
        }
        s[i] = (x + (i > echo ? s[i - echo] * 0.26 : 0)) * Math.min(1, t * 0.7, (96 - t) * 0.48) * 0.89;
      }
    }
    return buf;
  }

  const DEMOS = [
    { id: 'orbites', nom: 'Orbites', sous: 'Synthwave · 120 BPM', duree: 96, genre: 'Musique', description: 'Une nappe, un pouls synthétique, un arpège qui tourne et un thème qui revient deux fois.' },
    { id: 'aube', nom: 'Aube minérale', sous: 'Étude de motif · 44 s', duree: 44, genre: 'Musique générative', description: 'Une nappe s’ouvre, un motif de bois revient, le pouls se déplace, puis tout s’interrompt. Un peu de silence avant la dernière résonance.' },
    { id: 'pluie', nom: 'Pluie sur le zinc', sous: 'Ambiance · 30 s', duree: 30, genre: 'Sons du quotidien', description: 'Une texture presque immobile, des gouttes aléatoires et un grondement lointain. Le tempo et la hauteur restent volontairement indéterminés.' },
    { id: 'impacts', nom: 'Trois matières', sous: 'Percussions · 16 s', duree: 16, genre: 'Impacts isolés', description: 'Bois, métal, pierre. Trois attaques très brèves séparées par de longs silences : le cas idéal pour regarder les crêtes et les traînées.' },
    { id: 'voix', nom: 'Voix témoin', sous: 'Voix de synthèse · 18 s', duree: 18, genre: 'Voix', description: 'Une voix fabriquée de formants, avec souffle, vibrato et respirations. Elle teste la reconnaissance de la parole quand le modèle n’est qu’heuristique.' },
    { id: 'piece', nom: 'Pièce vide', sous: 'Silence habité · 20 s', duree: 20, genre: 'Silence', description: 'Le souffle d’une pièce à −66 dB, un craquement lointain vers 9 s, rien d’autre. Tout doit rester indéterminé, sauf la présence du silence.' },
  ];
  async function demo(id) {
    switch (id) {
      case 'orbites': return orbites();
      case 'aube': return demoAube();
      case 'pluie': return demoPluie();
      case 'impacts': return demoImpacts();
      case 'voix': return demoVoix();
      case 'piece': return demoPiece();
      default:
        if (spectacle(id) || STYLES.some((s) => s.id === id)) return rendre({ spectacle: spectacle(id) ? id : undefined, style: spectacle(id) ? undefined : id });
        return demoAube();
    }
  }

  // ───── 4. le clavier polyphonique (Sillage, Résonance) ─────
  // Quatre timbres en partiels additifs [rapport, amplitude], dix voix au plus, panoramique selon la hauteur.
  const TIMBRES = [
    { nom: 'Piano doux', partiels: [[1, 1], [2, 0.29], [3, 0.12], [4.01, 0.07]], gain: 0.124, attaque: 0.009, tenue: 0.29 },
    { nom: 'Cristal', partiels: [[1, 1], [2.01, 0.34], [3.99, 0.23], [5.41, 0.2]], gain: 0.092, attaque: 0.009, tenue: 0.04 },
    { nom: 'Brume', partiels: [[0.5, 0.4], [1, 1], [1.004, 0.55], [2, 0.18], [3, 0.1]], gain: 0.081, attaque: 0.16, tenue: 0.74 },
    { nom: 'Orgue', partiels: [[1, 1], [2, 0.6], [3, 0.42], [4, 0.3], [5, 0.19], [6, 0.1]], gain: 0.077, attaque: 0.009, tenue: 0.5 },
  ];
  // Cinq gammes (classes de hauteur) pour improviser.
  const GAMMES = [
    { nom: 'Ré pentatonique mineure', notes: [2, 5, 7, 9, 0] },
    { nom: 'Do majeur', notes: [0, 2, 4, 5, 7, 9, 11] },
    { nom: 'Fa lydien', notes: [5, 7, 9, 11, 0, 2, 4] },
    { nom: 'La mineur', notes: [9, 11, 0, 2, 4, 5, 7] },
    { nom: 'Mi dorien', notes: [4, 6, 7, 9, 11, 1, 2] },
  ];
  function clavier(ctx, destination) {
    const sortie = destination || ctx.destination;
    const voixActives = new Map();
    let timbre = 0, impro = null;
    const hasard = hasardGraine(25);
    function relacher(cle) {
      const v = voixActives.get(cle);
      if (!v) return;
      voixActives.delete(cle);
      const t = ctx.currentTime;
      if (v.g.gain.cancelAndHoldAtTime) v.g.gain.cancelAndHoldAtTime(t); else v.g.gain.cancelScheduledValues(t);
      v.g.gain.setTargetAtTime(0, t, 0.115);
      v.os.forEach((o) => o.stop(t + 0.8));
      setTimeout(() => { try { v.p.disconnect(); } catch (e) { /* déjà débranché */ } }, 1000);
    }
    function appuyer(cle, midi, force) {
      if (voixActives.get(cle) && voixActives.get(cle).n === midi) return;
      relacher(cle);
      if (voixActives.size >= 10) relacher(voixActives.keys().next().value);
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const T = TIMBRES[timbre], t = ctx.currentTime, f0 = 440 * 2 ** ((midi - 69) / 12);
      const g = ctx.createGain(), p = ctx.createStereoPanner();
      p.pan.value = clamp((midi - 60) / 34, -0.63, 0.63);
      g.connect(p); p.connect(sortie);
      const P = (force == null ? 0.8 : force) * T.gain;
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(P, t + T.attaque);
      g.gain.setTargetAtTime(P * T.tenue, t + 0.19, 0.46);
      const os = T.partiels.map(([r, a]) => {
        const o = ctx.createOscillator(), ga = ctx.createGain();
        o.frequency.value = f0 * r; ga.gain.value = a;
        o.connect(ga); ga.connect(g); o.start(t);
        return o;
      });
      voixActives.set(cle, { g, p, os, n: midi });
    }
    function toutRelacher() { [...voixActives.keys()].forEach(relacher); }
    // improvisation : une phrase de seize pas sur la gamme, une basse toutes les huit notes
    function improviser(on, opt) {
      if (impro) { impro.fin = true; impro.minuteurs.forEach(clearTimeout); [...voixActives.keys()].filter((k) => typeof k === 'string' && k.startsWith('impro')).forEach(relacher); impro = null; }
      if (!on) return;
      const o = opt || {}, g = GAMMES[o.gamme || 0], oct = o.octave == null ? 3 : o.octave;
      const notes = g.notes.map((pc) => 12 * (oct + 1) + pc);
      const etat = { fin: false, minuteurs: [], E: 0 };
      impro = etat;
      (function pas() {
        if (etat.fin) return;
        const E = etat.E;
        const D = [0, 2, 4, 7, 5, 4, 2, Math.floor(hasard() * 9), 3, 5, 7, 9, 7, 5, 4, 2][E % 16];
        const fond = notes[(Math.floor(E / 16) * 3) % notes.length], cle = 'impro-mel' + E;
        appuyer(cle, notes[D % notes.length] + 12 * Math.floor(D / notes.length), 0.4 + hasard() * 0.32);
        etat.minuteurs.push(setTimeout(() => relacher(cle), 670));
        if (E % 8 === 0) { relacher('impro-basse'); appuyer('impro-basse', fond - 12, 0.62); }
        etat.E++;
        etat.minuteurs.push(setTimeout(pas, etat.E % 8 === 0 ? 810 : 270 * (etat.E % 2 ? 1.14 : 0.86)));
        if (etat.minuteurs.length > 20) etat.minuteurs.splice(0, 10);
      })();
    }
    return {
      timbre: (i) => { if (i != null) timbre = clamp(i | 0, 0, TIMBRES.length - 1); return timbre; },
      appuyer, relacher, toutRelacher, improviser,
      actives: () => voixActives.size,
    };
  }

  const MUSIQUES = { STYLES, SPECTACLES, DEMOS, TIMBRES, GAMMES, sequenceur, rendre, demo, orbites, clavier, hasardGraine };
  if (typeof window !== 'undefined') window.MUSIQUES = MUSIQUES;
})();
