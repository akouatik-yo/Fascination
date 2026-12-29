/* Le refuge vivant — rf-son.js (agent L ; après rf-outils.js ; avant rf-voix.js ; ../son/sortie.js chargé avant si possible)
   Le son du village, entièrement synthétisé (Web Audio, aucun fichier, aucune requête) :
   contexte et bus (voix, effets, ambiance) → sortie commune de Voyages (SORTIE_AUDIO : compresseur, limiteur,
   plafond doux, réverbération calculée « plein air » au village, « studio » dans les niches et les terriers) ;
   sans elle, un compresseur-limiteur de repli. Spatialisation simple autour du point regardé par la caméra.
   Ambiances : vent du désert en rafales et sable qui siffle, tourterelle ; ruisseau qui babille, feuillage et
   oiseaux de la forêt (merle, mésange, pinson, coucou lointain) ; la nuit, grillons et vent tombé ; pluie douce.
   Bruits : poser, rouler, frôler, sable, terre, feuilles, éclaboussure, fruit qui tombe, fruit écrasé, purée…
   Évènements : fusion (chœur de ronrons qui se rejoignent), mitose (étirement puis petits « plop »),
   pierre qui chante. Petits sons d'interface.

   RF.son.activer(oui?) → Promise<bool>   (à appeler dans un geste de l'utilisateur ; sans argument : bascule)
   RF.son.actif() · RF.son.pause(bool) · RF.son.volume(0..1) · RF.son.contexte()
   RF.son.demarrer({ contexte, brut?, sansSortie? }) : branche un contexte donné (OfflineAudioContext pour les bancs ;
       brut : sans aucun traitement de sortie, pour mesurer les niveaux propres)
   RF.son.ecouteur({ x, z, rayon, mode })   mode : 'village' | 'coupe' | 'famille' | 'suivre' | 'refuge' ; rayon ≈ demi-largeur vue (unités)
   RF.son.ambiance({ village: 'desert'|'foret'|'refuge'|null, nuit 0..1, vent 0..1, pluie 0..1, dedans 0..1, ruisseau 0..1 })
       à appeler environ dix fois par seconde (l'appel fait aussi vivre les oiseaux, les grillons, les gouttes)
   RF.son.choc(type, x, z, force 0..1, taille?)   types : pose, assise, frole, heurt, roule, craque, rebond, eclabousse,
       feuilles, sable, terre, pierre, fruit, ecrase, puree (alias anglais de l'ancien module acceptés)
   RF.son.evenement(type, x, z, options)   'fusion' { duree, membres }, 'mitose' { petits }, 'pierre-chante', 'naissance'
   RF.son.tic(type)   'tic' | 'ouvre' | 'ferme' | 'page' | 'oui'
   Pour rf-voix.js : RF.son.bus.voix / effets / ambiance, RF.son.bruit(), RF.son.spatial(x, z, bus), RF.son.audibilite(x, z)
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;
  let H = 0x2f6b1d;   // hasard local (mulberry32)
  const alea = () => { H = (H + 0x6d2b79f5) | 0; let t = H; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const entre = (a, b) => a + (b - a) * alea();

  const S = {
    ctx: null, sortie: null, maitre: null, porte: null, bus: {}, active: false, enPause: false, vol: 0.9, revision: 0,
    ecoute: { x: 0, z: 0, rayon: 8, mode: 'village' }, amb: null, bruitBuf: null, bruitStereo: null, salle: null,
  };

  // ───────────────────────── contexte et chaîne ─────────────────────────
  function demarrer(o) {
    o = o || {};
    if (S.ctx && !o.contexte) return S.ctx;
    const C = o.contexte || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 0.1 });
    S.ctx = C; S.amb = null; S.salle = null; S.hors = !!o.contexte;
    const g = (v) => { const n = C.createGain(); n.gain.value = v; return n; };
    S.maitre = g(S.vol);
    S.porte = g(o.contexte ? 1 : 0);
    S.bus.voix = g(1); S.bus.effets = g(0.9); S.bus.ambiance = g(1);
    // l'ambiance passe par un filtre « dedans » (assourdie dans les niches et les terriers)
    S.dedansFiltre = C.createBiquadFilter(); S.dedansFiltre.type = 'lowpass'; S.dedansFiltre.frequency.value = 18000; S.dedansFiltre.Q.value = 0.5;
    S.bus.ambiance.connect(S.dedansFiltre).connect(S.maitre);
    S.bus.voix.connect(S.maitre); S.bus.effets.connect(S.maitre);
    S.maitre.connect(S.porte);
    if (o.brut) { S.porte.connect(o.destination || C.destination); S.sortie = null; }   // bancs : sans traitement
    else if (window.SORTIE_AUDIO && !o.sansSortie) {
      S.sortie = window.SORTIE_AUDIO.creer(C, { destination: o.destination || C.destination, reglages: { compresseur: 30, espace: 10, salle: 'plein-air', largeur: 110 } });
      S.porte.connect(S.sortie.entree);
    } else {
      // repli : compresseur doux puis limiteur (l'ancien module)
      const comp = C.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.2;
      const lim = C.createDynamicsCompressor();
      lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.1;
      S.porte.connect(comp).connect(lim).connect(o.destination || C.destination);
      S.sortie = null;
    }
    S.bruitBuf = fabriquerBruit(C, 3, 9017, true);
    S.bruitStereo = fabriquerBruitStereo(C, 4.5);
    if (o.contexte) S.active = true;
    regleSalle(true);
    return C;
  }
  async function activer(oui) {
    const voulu = oui == null ? !S.active : !!oui, rev = ++S.revision;
    S.active = voulu;
    if (voulu) {
      try { demarrer(); await S.ctx.resume(); } catch (e) { if (rev === S.revision) S.active = false; }
    }
    if (rev === S.revision) porte();
    if (RF.emit) RF.emit('son:etat', { actif: S.active });
    return S.active;
  }
  function porte() {
    if (!S.porte) return;
    S.porte.gain.setTargetAtTime(S.active && !S.enPause ? 1 : 0, S.ctx.currentTime, 0.03);
  }
  const actif = () => !!(S.active && !S.enPause && S.ctx && (S.hors || S.ctx.state === 'running'));
  function pause(p) { S.enPause = !!p; porte(); }
  function volume(v) { S.vol = clamp(v); if (S.maitre) S.maitre.gain.setTargetAtTime(S.vol, S.ctx.currentTime, 0.05); return S.vol; }
  // la salle suit la caméra : plein air au village, petite pièce dans les niches et les terriers
  function regleSalle(force) {
    if (!S.sortie) return;
    const dedans = S.ecoute.mode === 'coupe' || S.ecoute.mode === 'famille' || S.ecoute.mode === 'refuge';
    const salle = dedans ? 'studio' : 'plein-air';
    if (salle === S.salle && !force) return;
    S.salle = salle;
    S.sortie.regler({ salle, espace: dedans ? 16 : 10 });
  }

  // bruit « doux » de l'ancien module (brun + adouci + blanc), mono
  function fabriquerBruit(C, duree, graine, doux) {
    const b = C.createBuffer(1, Math.ceil(duree * C.sampleRate), C.sampleRate), a = b.getChannelData(0);
    let n = graine >>> 0; const r = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
    let brun = 0, mou = 0;
    for (let i = 0; i < a.length; i++) { const w = r() * 2 - 1; brun = brun * 0.95 + w * 0.05; mou = mou * 0.36 + w * 0.64; a[i] = doux ? brun * 1.22 + mou * 0.48 + w * 0.14 : w; }
    return b;
  }
  // bruit blanc stéréo décorrélé (vent, pluie, feuillage)
  function fabriquerBruitStereo(C, duree) {
    const b = C.createBuffer(2, Math.ceil(duree * C.sampleRate), C.sampleRate);
    for (let c = 0; c < 2; c++) {
      const a = b.getChannelData(c); let n = (4211 + c * 7919) >>> 0;
      for (let i = 0; i < a.length; i++) { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; a[i] = n / 2147483648 - 1; }
      const f = Math.floor(C.sampleRate * 0.05);   // raccord de boucle sans clic
      for (let i = 0; i < f; i++) { const k = i / f; a[a.length - f + i] = a[a.length - f + i] * (1 - k) + a[i] * k; }
    }
    return b;
  }

  // ───────────────────────── écoute et spatialisation ─────────────────────────
  function ecouteur(e) {
    if (!e) return S.ecoute;
    Object.assign(S.ecoute, e);
    S.ecoute.rayon = Math.max(0.8, S.ecoute.rayon || 8);
    regleSalle();
    return S.ecoute;
  }
  // gain d'une source selon sa distance au point regardé (1 tout près, ≈ 0,4 au bord de la vue, puis s'éteint)
  function audibilite(x, z) {
    const E = S.ecoute, d = Math.hypot((x || 0) - E.x, (z || 0) - E.z) / E.rayon;
    return 1 / (1 + 1.5 * d * d);
  }
  function panDe(x) { return clamp(((x || 0) - S.ecoute.x) / (S.ecoute.rayon * 1.1), -0.75, 0.75); }
  function spatial(x, z, bus) {
    const C = S.ctx, niveau = C.createGain(), pan = C.createStereoPanner ? C.createStereoPanner() : null, lp = C.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.4;
    const regler = (x2, z2, lisse) => {
      const a = audibilite(x2, z2), t = C.currentTime;
      const f = 2200 + 17000 * a * a;
      if (lisse) { niveau.gain.setTargetAtTime(a, t, 0.06); lp.frequency.setTargetAtTime(f, t, 0.06); if (pan) pan.pan.setTargetAtTime(panDe(x2), t, 0.06); }
      else { niveau.gain.value = a; lp.frequency.value = f; if (pan) pan.pan.value = panDe(x2); }
      return a;
    };
    regler(x, z, false);
    niveau.connect(lp);
    if (pan) lp.connect(pan).connect(bus); else lp.connect(bus);
    return { entree: niveau, pan, regler, liberer() { try { niveau.disconnect(); lp.disconnect(); if (pan) pan.disconnect(); } catch (e) { /* déjà fait */ } } };
  }

  // ───────────────────────── petites briques de synthèse ─────────────────────────
  // rappel à l'heure AUDIO (et non à l'horloge murale : les rendus hors ligne vont plus vite ou plus lentement)
  function apres(t, fn) {
    const C = S.ctx, c = C.createConstantSource(), z = C.createGain(); z.gain.value = 0;
    c.connect(z).connect(S.bus.effets); c.start(); c.stop(t);
    c.onended = () => { c.disconnect(); z.disconnect(); fn(); };
  }
  function souffle(sortie, at, len, freq, amount, attaque, q, type) {
    const C = S.ctx, n = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain();
    n.buffer = S.bruitBuf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 0.59;
    n.connect(f).connect(g).connect(sortie);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amount), at + len * (attaque || 0.13));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    n.start(at, alea() * 1.85, len + 0.02);
    n.onended = () => { n.disconnect(); f.disconnect(); g.disconnect(); };
    return f;
  }
  function ton(sortie, at, len, f0, f1, amount, type, attaque) {
    const C = S.ctx, o = C.createOscillator(), g = C.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, at);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + len);
    o.connect(g).connect(sortie);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amount), at + Math.max(0.003, len * (attaque || 0.08)));
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.start(at); o.stop(at + len + 0.02);
    o.onended = () => { o.disconnect(); g.disconnect(); };
    return o;
  }

  // ───────────────────────── bruits de surface ─────────────────────────
  // l'ancien module : durée, corps (Hz), grain (Hz), choc sourd, frottement
  const SURFACES = {
    pose: { length: 0.21, body: 155, grain: 580, thud: 0.13, rustle: 0.21 },
    assise: { length: 0.17, body: 202, grain: 700, thud: 0.043, rustle: 0.16 },
    frole: { length: 0.16, body: 253, grain: 1020, thud: 0.018, rustle: 0.25 },
    heurt: { length: 0.18, body: 187, grain: 855, thud: 0.077, rustle: 0.27 },
    roule: { length: 0.23, body: 150, grain: 665, thud: 0.046, rustle: 0.2 },
    craque: { length: 0.37, body: 310, grain: 435, thud: 0.048, rustle: 0.2 },
    rebond: { length: 0.18, body: 259, grain: 810, thud: 0.116, rustle: 0.11 },
    eclabousse: { length: 0.29, body: 185, grain: 1890, thud: 0.021, rustle: 0.34 },
    feuilles: { length: 0.31, body: 205, grain: 1560, thud: 0.012, rustle: 0.21 },
    sable: { length: 0.26, body: 140, grain: 3200, thud: 0.07, rustle: 0.16, q: 0.35 },
    terre: { length: 0.2, body: 120, grain: 520, thud: 0.11, rustle: 0.14 },
    pierre: { length: 0.12, body: 420, grain: 2400, thud: 0.06, rustle: 0.09, q: 1.6 },
    fruit: { length: 0.16, body: 170, grain: 900, thud: 0.12, rustle: 0.08 },
  };
  const ALIAS = { land: 'pose', settle: 'assise', brush: 'frole', bump: 'heurt', roll: 'roule', creak: 'craque', ball: 'rebond', splash: 'eclabousse', leaves: 'feuilles' };
  function choc(type, x, z, force, taille) {
    if (!actif()) return false;
    type = ALIAS[type] || type;
    const a = audibilite(x, z); if (a < 0.04) return false;
    if (type === 'ecrase') return ecrase(x, z, force, taille);
    if (type === 'puree') return puree(x, z, force, taille);
    const R = SURFACES[type] || SURFACES.pose;
    const C = S.ctx, at = C.currentTime + 0.006, sp = spatial(x, z, S.bus.effets);
    const f = 0.18 + clamp(force == null ? 0.5 : force) * 0.82, len = R.length * entre(0.86, 1.14);
    const note = R.body * entre(0.89, 1.11) / Math.pow(taille || 1, 0.48);
    const o = C.createOscillator(), g = C.createGain(), lp = C.createBiquadFilter();
    o.type = 'triangle'; o.frequency.setValueAtTime(note, at); o.frequency.exponentialRampToValueAtTime(note * 0.57, at + len * 0.7);
    lp.type = 'lowpass'; lp.frequency.value = 640;
    o.connect(lp).connect(g).connect(sp.entree);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(R.thud * f, at + 0.013); g.gain.exponentialRampToValueAtTime(0.0001, at + len * 0.85);
    souffle(sp.entree, at, len, R.grain * entre(0.9, 1.12), R.rustle * f, 0.085, R.q);
    o.start(at); o.stop(at + len + 0.03);
    o.onended = () => { o.disconnect(); g.disconnect(); lp.disconnect(); sp.liberer(); };
    return true;
  }
  // fruit écrasé par un petit qui rebondit : choc mou, giclée humide qui descend, petites bulles
  function ecrase(x, z, force, taille) {
    const C = S.ctx, at = C.currentTime + 0.006, sp = spatial(x, z, S.bus.effets), f = 0.3 + 0.7 * clamp(force == null ? 0.6 : force);
    const k = Math.pow(taille || 1, -0.3);
    ton(sp.entree, at, 0.11, 130 * k, 62 * k, 0.16 * f, 'sine', 0.06);
    const filtre = souffle(sp.entree, at + 0.005, 0.22, 1900 * k, 0.2 * f, 0.05, 1.4);
    filtre.frequency.setValueAtTime(2100 * k, at); filtre.frequency.exponentialRampToValueAtTime(380 * k, at + 0.2);
    for (let i = 0; i < 3; i++) { const t = at + 0.04 + alea() * 0.18, b = entre(500, 1300); ton(sp.entree, t, 0.035, b, b * 1.7, 0.03 * f, 'sine', 0.2); }
    apres(at + 0.6, () => sp.liberer());
    return true;
  }
  // se rouler dans la purée : clapotis gras et bulles
  function puree(x, z, force, taille) {
    const C = S.ctx, at = C.currentTime + 0.006, sp = spatial(x, z, S.bus.effets), f = 0.3 + 0.7 * clamp(force == null ? 0.5 : force);
    const len = 0.42, k = Math.pow(taille || 1, -0.25);
    const filtre = souffle(sp.entree, at, len, 620 * k, 0.16 * f, 0.25, 1.6);
    filtre.frequency.setValueAtTime(520 * k, at); filtre.frequency.linearRampToValueAtTime(820 * k, at + len * 0.5); filtre.frequency.linearRampToValueAtTime(450 * k, at + len);
    for (let i = 0; i < 4; i++) { const t = at + alea() * len, b = entre(280, 800) * k; ton(sp.entree, t, 0.05, b, b * 1.9, 0.035 * f, 'sine', 0.25); }
    apres(at + 0.8, () => sp.liberer());
    return true;
  }

  // ───────────────────────── l'aire de jeux : doux, jamais plus fort que le reste ─────────────────────────
  const JEUX = {
    // bois qui claque : un choc sec et court
    bois(s, at, f) { ton(s, at, 0.09, 310, 150, 0.05 + 0.08 * f, 'triangle', 0.03); souffle(s, at, 0.07, 1500, 0.03 + 0.05 * f, 0.04, 1.4); },
    // la catapulte : claquement grave, planche qui vibre, petite envolée
    catapulte(s, at, f) { ton(s, at, 0.16, 210, 80, 0.14 + 0.05 * f, 'triangle', 0.03); souffle(s, at, 0.09, 1200, 0.09, 0.04, 1.2); ton(s, at + 0.05, 0.4, 130, 95, 0.05, 'sine', 0.1); ton(s, at + 0.12, 0.5, 320, 760, 0.025, 'sine', 0.3); },
    // chaîne qui tinte : trois petits anneaux de métal ou de bois
    chaine(s, at, f) { for (let i = 0; i < 3; i++) { const t = at + i * entre(0.04, 0.09), n = entre(1500, 2600); ton(s, t, 0.12, n, n * 0.99, 0.01 + 0.014 * f, 'sine', 0.02); ton(s, t, 0.06, n * 2.4, n * 2.38, 0.006 * f, 'sine', 0.02); } },
    // corde qui grince
    corde(s, at, f) { const g = souffle(s, at, 0.32, 420, 0.02 + 0.03 * f, 0.4, 9); g.frequency.setValueAtTime(380, at); g.frequency.linearRampToValueAtTime(560, at + 0.28); },
    glisse(s, at, f) { const g = souffle(s, at, 1.0, 700, 0.035 + 0.035 * f, 0.3, 0.9); g.frequency.setValueAtTime(500, at); g.frequency.exponentialRampToValueAtTime(1500, at + 0.9); },
    plouf(s, at, f, taille) { const k = Math.pow(taille, -0.4); souffle(s, at, 0.3, 2400 * k, 0.04 + 0.05 * f, 0.08, 0.5); ton(s, at, 0.12, 130 * k, 70 * k, 0.07 * f + 0.02, 'sine', 0.05); },
    // le souffle du plané
    plane(s, at) { const g = souffle(s, at, 1.3, 900, 0.028, 0.45, 0.7); g.frequency.setValueAtTime(650, at); g.frequency.linearRampToValueAtTime(1250, at + 0.7); g.frequency.linearRampToValueAtTime(600, at + 1.3); },
    tube(s, at, f) { ton(s, at, 0.5, 150, 230, 0.03 + 0.02 * f, 'sine', 0.3); },
    plop(s, at, f) { ton(s, at, 0.09, 240, 820, 0.08 + 0.04 * f, 'sine', 0.12); souffle(s, at, 0.06, 1300, 0.03, 0.1, 1.2); },
  };

  // ───────────────────────── évènements ─────────────────────────
  let ondeRonron = null;
  function ondeRonronDe(C) {
    if (ondeRonron && ondeRonron.ctx === C) return ondeRonron.w;
    const im = Float32Array.from([0, 0.34, 0.31, 0.18, 0.06, 0.11, 0.05, 0.03, 0.02]);
    const w = C.createPeriodicWave(new Float32Array(im.length), im); ondeRonron = { ctx: C, w }; return w;
  }
  function evenement(type, x, z, o) {
    if (!actif()) return false;
    o = o || {};
    const C = S.ctx, at = C.currentTime + 0.02;
    if (type === 'fusion') {
      // chœur de ronrons qui se rejoignent, puis une lueur aiguë très douce qui respire
      const n = clamp(o.membres || 2, 2, 6), duree = clamp(o.duree || 6, 2, 14), sp = spatial(x, z, S.bus.effets);
      const commun = o.note || 64, env = C.createGain(); env.connect(sp.entree);
      env.gain.setValueAtTime(0.0001, at); env.gain.exponentialRampToValueAtTime(1, at + duree * 0.25);
      env.gain.setValueAtTime(1, at + duree * 0.8); env.gain.exponentialRampToValueAtTime(0.0001, at + duree);
      for (let i = 0; i < n; i++) {
        const o1 = C.createOscillator(), am = C.createGain(), lfo = C.createOscillator(), prof = C.createGain(), g = C.createGain();
        o1.setPeriodicWave(ondeRonronDe(C));
        const depart = commun * Math.pow(2, (i - (n - 1) / 2) * 3 / 12);
        o1.frequency.setValueAtTime(depart, at); o1.frequency.exponentialRampToValueAtTime(commun * (1 + 0.004 * i), at + duree * 0.6);
        lfo.frequency.setValueAtTime(14 + i * 2.3, at); lfo.frequency.linearRampToValueAtTime(17, at + duree * 0.6);
        prof.gain.value = 0.45; am.gain.value = 0.55; g.gain.value = 0.2 / Math.sqrt(n);
        lfo.connect(prof).connect(am.gain); o1.connect(am).connect(g).connect(env);
        o1.start(at); lfo.start(at); o1.stop(at + duree + 0.05); lfo.stop(at + duree + 0.05);
        o1.onended = () => { o1.disconnect(); am.disconnect(); lfo.disconnect(); prof.disconnect(); g.disconnect(); };
      }
      for (const [m, a] of [[8, 0.012], [12, 0.008], [16, 0.006]]) {
        const s = C.createOscillator(), g = C.createGain(), tr = C.createOscillator(), tp = C.createGain();
        s.frequency.value = commun * m; tr.frequency.value = 0.4 + m * 0.03; tp.gain.value = a * 0.6;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(a, at + duree * 0.5);
        tr.connect(tp).connect(g.gain); s.connect(g).connect(env);
        s.start(at); tr.start(at); s.stop(at + duree + 0.05); tr.stop(at + duree + 0.05);
        s.onended = () => { s.disconnect(); g.disconnect(); tr.disconnect(); tp.disconnect(); };
      }
      apres(at + duree + 0.3, () => { env.disconnect(); sp.liberer(); });
      return true;
    }
    if (type === 'mitose') {
      // étirement (glissé descendant doux) puis un « plop » rond par petit
      const k = clamp(o.petits || 1, 1, 5), sp = spatial(x, z, S.bus.effets);
      const o1 = ton(sp.entree, at, 0.9, 210, 140, 0.05, 'triangle', 0.4);
      const vib = C.createOscillator(), vp = C.createGain(); vib.frequency.value = 5; vp.gain.value = 6; vib.connect(vp).connect(o1.frequency); vib.start(at); vib.stop(at + 0.95);
      for (let i = 0; i < k; i++) {
        const t = at + 0.85 + i * entre(0.22, 0.34);
        ton(sp.entree, t, 0.07, 260, 950, 0.11, 'sine', 0.15);
        souffle(sp.entree, t, 0.06, 1400, 0.035, 0.1, 1.2);
      }
      apres(at + 2.8, () => { vib.disconnect(); vp.disconnect(); sp.liberer(); });
      return true;
    }
    if (JEUX[type]) { const sp = spatial(x, z, S.bus.effets); JEUX[type](sp.entree, at, clamp(o.force == null ? 0.5 : o.force), o.taille || 1); apres(at + 1.4, () => sp.liberer()); return true; }
    if (type === 'pierre-chante') {
      const sp = spatial(x, z, S.bus.effets), f = o.note || 523;
      for (const [m, a, d] of [[1, 0.09, 2.6], [2.51, 0.045, 1.8], [4.09, 0.025, 1.1], [6.3, 0.012, 0.6]]) ton(sp.entree, at, d, f * m, f * m * 0.998, a, 'sine', 0.004);
      apres(at + 3, () => sp.liberer());
      return true;
    }
    if (type === 'naissance') {
      const sp = spatial(x, z, S.bus.effets);
      [0, 0.12, 0.24].forEach((t, i) => ton(sp.entree, at + t, 0.5, [784, 988, 1175][i], [784, 988, 1175][i], 0.03, 'sine', 0.02));
      apres(at + 1, () => sp.liberer());
      return true;
    }
    return false;
  }

  // ───────────────────────── interface ─────────────────────────
  function tic(type) {
    if (!actif()) return;
    const C = S.ctx, at = C.currentTime + 0.004, b = S.bus.effets;
    if (type === 'ouvre') { ton(b, at, 0.12, 660, 660, 0.05, 'sine', 0.05); ton(b, at + 0.07, 0.16, 880, 880, 0.045, 'sine', 0.05); }
    else if (type === 'ferme') { ton(b, at, 0.12, 880, 880, 0.045, 'sine', 0.05); ton(b, at + 0.07, 0.16, 660, 660, 0.04, 'sine', 0.05); }
    else if (type === 'page') { const f = souffle(b, at, 0.22, 2500, 0.06, 0.3, 0.8); f.frequency.setValueAtTime(1800, at); f.frequency.exponentialRampToValueAtTime(4200, at + 0.2); }
    else if (type === 'oui') { ton(b, at, 0.14, 587, 587, 0.045, 'triangle', 0.05); ton(b, at + 0.1, 0.22, 880, 880, 0.045, 'triangle', 0.05); }
    else { ton(b, at, 0.05, 950, 700, 0.07, 'sine', 0.05); souffle(b, at, 0.03, 3000, 0.02, 0.1, 1); }
  }

  // ───────────────────────── ambiances ─────────────────────────
  // ruisseau : bulles de Minnaert (fréquence qui monte en s'éteignant) sur un fond d'eau filtré ; boucle de 6 s
  function fabriquerRuisseau(C) {
    const fe = C.sampleRate, n = Math.floor(fe * 6.4), fondu = Math.floor(fe * 0.4), L = n - fondu;
    const b = C.createBuffer(2, L, fe);
    let s = 77; const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let c = 0; c < 2; c++) {
      const a = new Float32Array(n);
      let lp = 0, lp2 = 0, mod = 0.5;
      for (let i = 0; i < n; i++) {
        if (i % 512 === 0) mod += (r() - 0.5) * 0.25, mod = clamp(mod, 0.25, 1);
        const w = r() * 2 - 1; lp += 0.14 * (w - lp); lp2 += 0.02 * (lp - lp2);
        a[i] = (lp - lp2) * 0.5 * mod;
      }
      const bulles = Math.floor(6.4 * 260);
      for (let k = 0; k < bulles; k++) {
        const t0 = Math.floor(r() * n), f0 = 380 * Math.pow(9, r()), tau = 0.004 + 3 / f0 + r() * 0.012, amp = 0.05 + 0.14 * r() * r();
        const len = Math.min(n - t0, Math.floor(tau * 5 * fe)); let ph = 0;
        for (let i = 0; i < len; i++) { const t = i / fe, f = f0 * (1 + 0.9 * t / tau * 0.25); ph += TAU * f / fe; a[t0 + i] += Math.sin(ph) * amp * Math.exp(-t / tau) * Math.min(1, i / 24); }
      }
      const d = b.getChannelData(c);
      for (let i = 0; i < L; i++) d[i] = a[i];
      for (let i = 0; i < fondu; i++) { const k = i / fondu; d[i] = a[i] * k + a[L + i] * (1 - k); }   // raccord en fondu
    }
    return b;
  }
  function creerAmbiance() {
    const C = S.ctx, A = { prochain: {}, rafale: 0.5, cible: 0.5, prochaineRafale: 0, p: { village: null, nuit: 0, vent: 0.5, pluie: 0, dedans: 0, ruisseau: 0.6 } };
    const couche = (filtres, niveau0) => {
      const src = C.createBufferSource(); src.buffer = S.bruitStereo; src.loop = true;
      let d = src; const fs = filtres.map(([type, f, q]) => { const x = C.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; d.connect(x); d = x; return x; });
      const g = C.createGain(); g.gain.value = niveau0 || 0; d.connect(g).connect(S.bus.ambiance);
      src.start(C.currentTime, alea() * 4);
      return { src, fs, g };
    };
    A.vent = couche([['bandpass', 450, 0.7], ['lowpass', 1400, 0.5]]);
    A.sable = couche([['highpass', 3800, 0.6], ['lowpass', 9000, 0.5]]);
    A.feuilles = couche([['bandpass', 2900, 0.45]]);
    A.pluie = couche([['highpass', 420, 0.5], ['lowpass', 3200, 0.4]]);
    const r = C.createBufferSource(); r.buffer = fabriquerRuisseau(C); r.loop = true;
    const rl = C.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 7000;
    const rg = C.createGain(); rg.gain.value = 0; r.connect(rl).connect(rg).connect(S.bus.ambiance); r.start(C.currentTime);
    A.ruisseau = { src: r, g: rg, fs: [rl] };
    return A;
  }
  function ambiance(p) {
    if (!S.ctx || !S.active) return;
    if (!S.amb) S.amb = creerAmbiance();
    const A = S.amb, C = S.ctx, now = C.currentTime;
    Object.assign(A.p, p || {});
    const P = A.p, des = P.village === 'desert' ? 1 : 0, for_ = P.village === 'foret' || P.village === 'refuge' ? 1 : 0;
    const nuit = clamp(P.nuit), vent = clamp(P.vent == null ? 0.5 : P.vent), pluie = clamp(P.pluie), dedans = clamp(P.dedans);
    const refuge = P.village === 'refuge' ? 0.45 : 1;
    // rafales : marche au hasard lente
    if (now >= A.prochaineRafale) { A.cible = entre(0.15, 1); A.prochaineRafale = now + entre(2.5, 8); }
    A.rafale += (A.cible - A.rafale) * 0.06;
    const g = A.rafale, vNuit = 1 - 0.45 * nuit;
    const T = 0.25;
    A.vent.g.gain.setTargetAtTime(refuge * vent * vNuit * (des ? 0.16 : 0.07) * (0.35 + 0.65 * g), now, T);
    A.vent.fs[0].frequency.setTargetAtTime((des ? 380 : 320) + 420 * g, now, T);
    A.sable.g.gain.setTargetAtTime(des * vent * vNuit * 0.03 * g * g, now, T);
    A.feuilles.g.gain.setTargetAtTime(for_ * refuge * vent * vNuit * 0.022 * (0.25 + 0.75 * g), now, T);
    A.pluie.g.gain.setTargetAtTime(pluie * 0.028, now, 0.5);
    A.ruisseau.g.gain.setTargetAtTime(for_ * refuge * clamp(P.ruisseau == null ? 0.6 : P.ruisseau) * 0.09, now, 0.4);
    S.dedansFiltre.frequency.setTargetAtTime(18000 - 17200 * Math.pow(dedans, 0.5), now, 0.15);
    S.bus.ambiance.gain.setTargetAtTime(1 - 0.5 * dedans, now, 0.15);
    // évènements vivants
    const jour = 1 - nuit;
    const quand = (cle, min, max) => { if (A.prochain[cle] == null) A.prochain[cle] = now + entre(0.5, max); if (now >= A.prochain[cle]) { A.prochain[cle] = now + entre(min, max); return true; } return false; };
    if (for_ && jour > 0.3 && pluie < 0.5 && quand('oiseau', 2.5, 8) && alea() < jour * refuge) oiseau();
    if (des && jour > 0.4 && quand('tourterelle', 9, 22) && alea() < jour) tourterelle();
    if (nuit > 0.5 && pluie < 0.4 && quand('grillon', 1.2, des ? 6 : 3.5) && alea() < nuit) grillon(des ? 0.5 : 1);
    if (des && vent > 0.3 && quand('coulee', 6, 18) && g > 0.6) coulee();
    if (pluie > 0.05) { const n = Math.min(5, Math.floor(pluie * 6 + alea())); for (let i = 0; i < n; i++) goutte(now + alea() * 0.1, pluie); }
  }
  // chant d'oiseau : notes [t, durée, f0, f1, amplitude] (sinus et un peu d'harmonique), éloigné et placé au hasard
  function chant(notes, loin, harm) {
    const C = S.ctx, at = C.currentTime + 0.05, pan = C.createStereoPanner ? C.createStereoPanner() : null, g = C.createGain(), lp = C.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 9000 - 5000 * loin; g.gain.value = 0.55 * (1 - 0.7 * loin);
    if (pan) { pan.pan.value = entre(-0.85, 0.85); g.connect(lp).connect(pan).connect(S.bus.ambiance); } else g.connect(lp).connect(S.bus.ambiance);
    let fin = 0;
    for (const [t, d, f0, f1, a] of notes) {
      ton(g, at + t, d, f0, f1, a, 'sine', 0.12);
      if (harm) ton(g, at + t, d, f0 * 2, f1 * 2, a * harm, 'sine', 0.12);
      fin = Math.max(fin, t + d);
    }
    apres(at + fin + 0.5, () => { g.disconnect(); lp.disconnect(); if (pan) pan.disconnect(); });
  }
  function oiseau() {
    const r = alea(), loin = entre(0.2, 0.9), N = [];
    if (r < 0.35) {   // merle : phrase flûtée
      let t = 0; const n = 4 + Math.floor(alea() * 4), base = entre(1300, 1900);
      for (let i = 0; i < n; i++) { const d = entre(0.08, 0.22), f = base * Math.pow(2, Math.floor(entre(-3, 9)) / 12); N.push([t, d, f, f * entre(0.92, 1.12), 0.05]); t += d + entre(0.02, 0.08); }
      chant(N, loin, 0.15);
    } else if (r < 0.65) {   // mésange : « ti-tu ti-tu »
      const a = entre(4000, 4600), b = a * entre(0.72, 0.8), n = 3 + Math.floor(alea() * 3);
      for (let i = 0; i < n; i++) { N.push([i * 0.23, 0.07, a, a * 1.03, 0.03]); N.push([i * 0.23 + 0.09, 0.09, b, b * 0.98, 0.028]); }
      chant(N, loin, 0);
    } else if (r < 0.9) {    // pinson : trille qui accélère et descend, puis la fioriture
      let t = 0, f = entre(3600, 4100);
      for (let i = 0; i < 10; i++) { const d = 0.07 - i * 0.003; N.push([t, d, f, f * 0.9, 0.025]); t += d + 0.03 - i * 0.002; f *= 0.97; }
      N.push([t + 0.02, 0.12, 2600, 3400, 0.03]); N.push([t + 0.16, 0.18, 3800, 2100, 0.028]);
      chant(N, loin, 0.05);
    } else {                 // coucou, au loin
      for (let i = 0; i < 3; i++) { N.push([i * 0.75, 0.2, 700, 690, 0.06]); N.push([i * 0.75 + 0.28, 0.28, 585, 570, 0.06]); }
      chant(N, 0.85, 0.08);
    }
  }
  function tourterelle() {   // roucoulement doux « hou-hoûu-hou »
    const f = entre(470, 540), N = [[0, 0.24, f, f * 0.97, 0.05], [0.34, 0.42, f * 1.12, f * 1.02, 0.06], [0.86, 0.3, f * 0.96, f * 0.9, 0.045]];
    chant(N, entre(0.4, 0.8), 0.25);
  }
  function grillon(densite) {   // un grillon chante quelques secondes : trains de 3 ou 4 impulsions à ~4,5 kHz
    const C = S.ctx, at = C.currentTime + 0.05, o = C.createOscillator(), g = C.createGain(), pan = C.createStereoPanner ? C.createStereoPanner() : null;
    o.frequency.value = entre(4300, 4900); g.gain.value = 0;
    const duree = entre(2.5, 6), periode = entre(0.38, 0.55), puls = 3 + (alea() < 0.5 ? 1 : 0), a = 0.012 * densite * entre(0.5, 1);
    for (let t = 0; t < duree; t += periode) for (let k = 0; k < puls; k++) {
      const t0 = at + t + k * 0.03;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(a, t0 + 0.006); g.gain.linearRampToValueAtTime(0, t0 + 0.02);
    }
    if (pan) { pan.pan.value = entre(-0.9, 0.9); o.connect(g).connect(pan).connect(S.bus.ambiance); } else o.connect(g).connect(S.bus.ambiance);
    o.start(at); o.stop(at + duree + 0.1);
    o.onended = () => { o.disconnect(); g.disconnect(); if (pan) pan.disconnect(); };
  }
  function coulee() {   // un filet de sable qui coule le long de la paroi
    const C = S.ctx, at = C.currentTime + 0.05, len = entre(1.2, 2.6);
    const f = souffle(S.bus.ambiance, at, len, 5200, 0.012, 0.3, 0.9);
    f.frequency.setValueAtTime(6000, at); f.frequency.linearRampToValueAtTime(4200, at + len);
  }
  function goutte(at, pluie) {
    const C = S.ctx, n = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(), pan = C.createStereoPanner ? C.createStereoPanner() : null;
    n.buffer = S.bruitBuf; f.type = 'bandpass'; f.frequency.value = entre(1800, 5200); f.Q.value = 5;
    const a = 0.035 * pluie * entre(0.3, 1);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(a, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
    if (pan) { pan.pan.value = entre(-0.9, 0.9); n.connect(f).connect(g).connect(pan).connect(S.bus.ambiance); } else n.connect(f).connect(g).connect(S.bus.ambiance);
    n.start(at, alea() * 2, 0.04);
    n.onended = () => { n.disconnect(); f.disconnect(); g.disconnect(); if (pan) pan.disconnect(); };
  }

  RF.son = {
    activer, actif, pause, volume, demarrer, ecouteur, ambiance, choc, evenement, tic,
    contexte: () => S.ctx, bus: S.bus, bruit: () => S.bruitBuf, spatial, audibilite, souffle, ton, apres,
    sortie: () => S.sortie, SURFACES, ALIAS,
    graine(g) { H = g | 0; },
  };
})();
