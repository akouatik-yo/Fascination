/* Voyages — L'Eau : le son de l'eau (global EAU_SON). Brique du rendu (B). Nature seule (choix 5 du commanditaire) :
   ressac, déferlement, nappe qui monte et resac, vent, oiseaux ; muet à l'ouverture (le son ne part qu'avec activer(true),
   appelé depuis un geste). Tout est calculé (aucun fichier) :
   - le grondement du large : bruit brun filtré (300 à 900 Hz) dont le niveau suit l'énergie dissipée par les lames ;
   - le claquement d'une lèvre (événement « claque-levre ») : coup sourd (50 à 70 Hz) et souffle large qui décroît en 1,5 à 3 s ;
     retardé de d / 343 s et assourdi par la distance (l'air mange les aigus : coupure ≈ 14 kHz / (1 + d / 60 m)) ;
     placé à gauche ou à droite selon sa direction vue de la caméra ;
   - la nappe qui monte et le resac (« swash », « resac ») : chuintement (2 à 6 kHz) qui enfle puis s'étire ;
   - le vent : bruit coloré par un filtre passe-bande, rafales lentes ; les oiseaux : sternes au lagon, goélands sur
     l'Atlantique, rares et discrets (choix 3).
   Sortie : la sortie commune `son/sortie.js` (SORTIE_AUDIO, salle « plein air ») si elle est chargée, sinon les haut-parleurs.
   Événements (CONTRAT.md § 5) : { type: 'deferle'|'claque-levre'|'swash'|'resac'|'galets'|'tsunami', x, y, energie (0..1), distance (m), t }.
   Écrit pour Voyages (GPL-3.0).

   const S = EAU_SON.creer()
   S.activer(true | false)                    // depuis un geste (politique des navigateurs) ; false : tout se tait en 0,6 s
   S.ambiance({ vent: m/s, oiseaux: 'sternes' | 'goelands' | null, large: 0..1 })   // le fond sonore du lieu
   S.evenement(EV) ; S.evenements([EV])         // ponctuels
   S.niveau({ deferle: 0..1, swash: 0..1, azimut: −1..1 })   // continus, à chaque image (par exemple depuis R.sons())
   S.volume(0..1)  S.actif  S.detruire() */
(function () {
  'use strict';

  function bruit(ctx, secondes, couleur) {
    const n = Math.floor(ctx.sampleRate * secondes), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let last = 0, b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (couleur === 'brun') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else if (couleur === 'rose') { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
        else d[i] = w * 0.5;
      }
    }
    return b;
  }

  function creer(opts) {
    opts = opts || {};
    let ctx = null, sortie = null, maitre = null, actif = false, vol = opts.volume != null ? opts.volume : 0.8;
    let bufBrun = null, bufRose = null, bufBlanc = null;
    const N = {};   // nœuds continus
    let amb = { vent: 5, oiseaux: null, large: 0.6 }, minuterieOiseaux = 0, dernier = 0;

    function construire() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      maitre = ctx.createGain(); maitre.gain.value = 0;
      if (window.SORTIE_AUDIO) {
        sortie = SORTIE_AUDIO.creer(ctx, { reglages: { salle: 'plein-air', espace: 14, compresseur: 30, basses: 1 } });
        maitre.connect(sortie.entree);
      } else maitre.connect(ctx.destination);
      bufBrun = bruit(ctx, 6, 'brun'); bufRose = bruit(ctx, 6, 'rose'); bufBlanc = bruit(ctx, 3, 'blanc');
      const boucle = (buf, f, q, type) => {
        const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * 3);
        const fi = ctx.createBiquadFilter(); fi.type = type || 'lowpass'; fi.frequency.value = f; fi.Q.value = q || 0.7;
        const g = ctx.createGain(); g.gain.value = 0;
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        s.connect(fi); fi.connect(g); if (p) { g.connect(p); p.connect(maitre); } else g.connect(maitre);
        return { s, fi, g, p };
      };
      N.large = boucle(bufBrun, 520, 0.5);           // le grondement du large
      N.deferle = boucle(bufRose, 900, 0.6);         // le déferlement proche
      N.swash = boucle(bufBlanc, 3800, 0.9, 'bandpass');   // chuintement de la nappe
      N.vent = boucle(bufRose, 700, 0.8, 'bandpass');      // le vent
      return true;
    }

    function activer(v) {
      if (v && !ctx && !construire()) return false;
      if (!ctx) return false;
      actif = !!v;
      if (actif && ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      maitre.gain.cancelScheduledValues(t); maitre.gain.setTargetAtTime(actif ? vol : 0, t, actif ? 0.8 : 0.2);
      return actif;
    }

    function niveau(o) {
      if (!ctx || !actif) return;
      const t = ctx.currentTime, d = Math.min(0.25, t - dernier); dernier = t;
      const lisse = (param, v, tau) => param.setTargetAtTime(v, t, tau || 0.4);
      const def = Math.max(0, Math.min(1, (o && o.deferle) || 0)), sw = Math.max(0, Math.min(1, (o && o.swash) || 0));
      lisse(N.large.g.gain, 0.12 + 0.3 * amb.large + 0.25 * def, 1.5);
      lisse(N.large.fi.frequency, 380 + 380 * def, 1.2);
      lisse(N.deferle.g.gain, 0.5 * def * def, 0.3);
      lisse(N.deferle.fi.frequency, 600 + 1800 * def, 0.4);
      if (N.deferle.p && o && o.azimut != null) lisse(N.deferle.p.pan, Math.max(-0.8, Math.min(0.8, o.azimut)), 0.5);
      lisse(N.swash.g.gain, 0.22 * sw, 0.25);
      lisse(N.swash.fi.frequency, 2200 + 3000 * sw, 0.3);
      // vent : rafales lentes
      const rafale = 0.6 + 0.4 * Math.sin(t * 0.21) * Math.sin(t * 0.077 + 1.3);
      lisse(N.vent.g.gain, Math.min(0.35, amb.vent / 30) * rafale, 1.2);
      lisse(N.vent.fi.frequency, 300 + amb.vent * 55 * rafale, 1.5);
      // oiseaux : rares
      minuterieOiseaux -= d;
      if (amb.oiseaux && minuterieOiseaux <= 0) { minuterieOiseaux = 7 + Math.random() * 16; oiseau(amb.oiseaux); }
    }

    // une lèvre qui claque, un ressaut qui frappe : coup sourd + souffle, retardé et assourdi par la distance
    function evenement(ev) {
      if (!ctx || !actif || !ev) return;
      const dist = Math.max(1, ev.distance || 30), E = Math.max(0, Math.min(1, ev.energie == null ? 0.6 : ev.energie));
      const t0 = ctx.currentTime + Math.min(3, dist / 343);
      const att = Math.min(1, 40 / (dist + 10)) * E;
      if (att < 0.01) return;
      const coupe = 14000 / (1 + dist / 60);
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) pan.pan.value = Math.max(-0.8, Math.min(0.8, ev.azimut || 0));
      const sortieEv = pan || maitre; if (pan) pan.connect(maitre);
      if (ev.type === 'claque-levre' || ev.type === 'deferle' || ev.type === 'tsunami') {
        const s = ctx.createBufferSource(); s.buffer = bufRose; s.start(t0, Math.random() * 4);
        const fi = ctx.createBiquadFilter(); fi.type = 'lowpass'; fi.frequency.setValueAtTime(coupe, t0); fi.frequency.exponentialRampToValueAtTime(Math.max(200, coupe * 0.25), t0 + 2.5);
        const g = ctx.createGain(); const dur = 1.5 + 1.5 * E;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.9 * att, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        s.connect(fi); fi.connect(g); g.connect(sortieEv); s.stop(t0 + dur + 0.1);
        // le coup sourd de la lèvre qui tombe (et le grondement du tsunami)
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(ev.type === 'tsunami' ? 38 : 68, t0); o.frequency.exponentialRampToValueAtTime(34, t0 + 0.6);
        const go = ctx.createGain(); go.gain.setValueAtTime(0, t0); go.gain.linearRampToValueAtTime(0.7 * att, t0 + 0.02); go.gain.exponentialRampToValueAtTime(0.001, t0 + (ev.type === 'tsunami' ? 4 : 0.9));
        o.connect(go); go.connect(sortieEv); o.start(t0); o.stop(t0 + 4.2);
      } else if (ev.type === 'swash' || ev.type === 'resac' || ev.type === 'galets') {
        const s = ctx.createBufferSource(); s.buffer = bufBlanc; s.start(t0, Math.random() * 2);
        const fi = ctx.createBiquadFilter(); fi.type = 'bandpass'; fi.Q.value = ev.type === 'galets' ? 3 : 0.8;
        fi.frequency.setValueAtTime(ev.type === 'resac' ? 5200 : 2600, t0); fi.frequency.linearRampToValueAtTime(ev.type === 'resac' ? 2400 : 4800, t0 + 2.2);
        const g = ctx.createGain(); const dur = ev.type === 'resac' ? 3.5 : 2.2;
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.35 * att, t0 + (ev.type === 'resac' ? 0.6 : 0.25)); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        s.connect(fi); fi.connect(g); g.connect(sortieEv); s.stop(t0 + dur + 0.1);
      }
    }

    // un cri d'oiseau : sterne (« kirrr » aigu, roulé) ou goéland (« kia-kia » qui glisse vers le bas)
    function oiseau(genre) {
      const t0 = ctx.currentTime + 0.05, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(maitre); }
      const n = genre === 'goelands' ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) {
        const t = t0 + k * (genre === 'goelands' ? 0.34 : 0.22);
        const o = ctx.createOscillator(); o.type = genre === 'goelands' ? 'sawtooth' : 'triangle';
        const f0 = genre === 'goelands' ? 1250 + Math.random() * 200 : 3300 + Math.random() * 500;
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (genre === 'goelands' ? 0.62 : 0.85), t + (genre === 'goelands' ? 0.28 : 0.16));
        const fi = ctx.createBiquadFilter(); fi.type = 'bandpass'; fi.frequency.value = f0; fi.Q.value = 2.5;
        const tr = ctx.createOscillator(); tr.frequency.value = genre === 'goelands' ? 9 : 38; const trg = ctx.createGain(); trg.gain.value = f0 * 0.04; tr.connect(trg); trg.connect(o.frequency);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + (genre === 'goelands' ? 0.3 : 0.18));
        o.connect(fi); fi.connect(g); g.connect(pan || maitre); o.start(t); tr.start(t); o.stop(t + 0.4); tr.stop(t + 0.4);
      }
    }

    return {
      activer, niveau, evenement, evenements(l) { (l || []).forEach(evenement); },
      ambiance(o) { amb = Object.assign(amb, o || {}); },
      volume(v) { vol = v; if (ctx && actif) maitre.gain.setTargetAtTime(vol, ctx.currentTime, 0.3); },
      get actif() { return actif; },
      detruire() { try { if (sortie) sortie.detruire(); if (ctx) ctx.close(); } catch (e) { /* déjà fermé */ } ctx = null; actif = false; },
    };
  }

  window.EAU_SON = { creer };
})();
