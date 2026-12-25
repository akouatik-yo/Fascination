/* La Note qu'on peut ramasser — le son. Il écoute la note du noyau et ne la modifie jamais.
   Muet à l'ouverture ; doux et rond au premier geste sur un instrument ; s'éteint seul après quelques secondes sans
   geste (la vibration simulée continue). Le micro n'est jamais rejoué ; la musique de l'appareil se joue elle-même. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const noyau = CY.noyau;
  const REPOS = 7;                 // secondes sans geste avant que la note se taise
  const VOIX = 8;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  let cx = null, entree = null, maitre = null, voix = [], frotte = null, ondes = null;
  let muet = false, volume = 0.6, visible = true, dernier = -1e9;
  // le repos se compte à l'horloge : des images lentes ne doivent pas retarder le silence
  const silence = () => (performance.now() - dernier) / 1000;
  const eveiller = (avance) => { dernier = Math.max(dernier, performance.now() - (avance || 0) * 1000); };
  const attente = [];
  const bruits = { verse: 0, balaie: 0, frottement: 0 };
  let gouttes = 0;

  function onde(partiels) {
    const re = new Float32Array(partiels.length + 1), im = new Float32Array(partiels.length + 1);
    partiels.forEach((a, i) => { im[i + 1] = a; });
    return cx.createPeriodicWave(re, im, { disableNormalization: true });
  }
  function monter() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    cx = new AC({ latencyHint: 0.06 });
    entree = cx.createGain();
    if (window.SORTIE_AUDIO) {
      const s = window.SORTIE_AUDIO.creer(cx, { reglages: { espace: 16, salle: 'salle', largeur: 130 } });
      entree.connect(s.entree);
    } else {
      const lim = cx.createDynamicsCompressor();
      lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
      entree.connect(lim).connect(cx.destination);
    }
    maitre = cx.createGain(); maitre.gain.value = 0; maitre.connect(entree);
    ondes = { pur: onde([1, 0.04]), doux: onde([1, 0.11, 0.025]), verre: onde([1, 0.02]) };   // ronds : presque pas d'harmoniques
    voix = [];
    for (let i = 0; i < VOIX; i++) {
      const o = cx.createOscillator(), g = cx.createGain();
      o.setPeriodicWave(ondes.pur); g.gain.value = 0; o.connect(g).connect(maitre); o.start();
      // deux compagnons discrets : un à peine désaccordé (battement lent), un à l'octave dessous (chaleur) pour les notes hautes
      const [bat, sous] = [0, 0].map(() => { const oc = cx.createOscillator(), gc = cx.createGain(); oc.setPeriodicWave(ondes.pur); gc.gain.value = 0; oc.connect(gc).connect(g); oc.start(); return { o: oc, g: gc }; });
      voix.push({ o, g, bat, sous, id: null, timbre: 'pur', freq: 0, depuis: 0 });
    }
    // un souffle filtré pour le sable versé, le balai, le doigt sur le verre
    const tampon = cx.createBuffer(1, cx.sampleRate, cx.sampleRate), d = tampon.getChannelData(0);
    for (let i = 0, x = 22222; i < d.length; i++) { x = (Math.imul(x, 48271) >>> 0) % 2147483647; d[i] = x / 1073741824 - 1; }
    const src = cx.createBufferSource(), filtre = cx.createBiquadFilter(), g = cx.createGain();
    src.buffer = tampon; src.loop = true; filtre.type = 'bandpass'; filtre.Q.value = 0.8; g.gain.value = 0;
    src.connect(filtre).connect(g).connect(entree); src.start();
    frotte = { filtre, g, tampon };
    for (const fn of attente.splice(0)) fn(cx, entree);
    return true;
  }
  function reveiller() {
    if (muet || !visible) return;
    if (!cx && !monter()) return;
    if (cx.state === 'suspended') cx.resume().catch(() => {});
  }

  // les graves s'entendent moins, les aigus percent : on égalise un peu
  const niveau = (f) => borne(Math.pow(260 / f, 0.65), 0.3, 1.7) * (f < 45 ? f / 45 : 1);
  // tenue, la note se retire : pleine quand elle change (ou quand on touche), puis un bon tiers en quelques secondes
  const retrait = (age) => 0.38 + 0.62 * Math.exp(-age / 2.5);
  let touche = false;

  function image(dt) {
    if (!cx) return;
    const t = cx.currentTime;
    const audible = !muet && silence() < REPOS;
    maitre.gain.setTargetAtTime(audible ? volume : 0, t, audible ? 0.12 : 1.1);
    const comps = noyau.note.sources.filter((s) => !/^(micro|musique|nature)/.test(s.id));      // ce qu'on écoute se fait déjà entendre
    // chaque source garde sa voix : pas de saut de hauteur d'un oscillateur à l'autre
    for (const v of voix) if (v.id && !comps.some((s) => s.id === v.id)) v.id = null;
    for (const s of comps) {
      if (voix.some((v) => v.id === s.id)) continue;
      const libre = voix.find((v) => !v.id && v.g.gain.value < 0.004) || voix.find((v) => !v.id);
      if (libre) {
        libre.id = s.id; libre.depuis = t; libre.freq = s.freq;
        for (const [o, f] of [[libre.o, s.freq], [libre.bat.o, s.freq + 0.7], [libre.sous.o, s.freq / 2]]) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(f, t); }
      }
    }
    for (const v of voix) {
      const s = v.id && comps.find((c) => c.id === v.id);
      if (s) {
        const timbre = s.timbre === 'pur' ? 'doux' : s.timbre in ondes ? s.timbre : 'pur';
        if (timbre !== v.timbre) { v.timbre = timbre; v.o.setPeriodicWave(ondes[timbre]); }
        v.o.frequency.setTargetAtTime(s.freq, t, 0.03);
        v.bat.o.frequency.setTargetAtTime(s.freq + 0.7, t, 0.03); v.sous.o.frequency.setTargetAtTime(s.freq / 2, t, 0.03);
        if (touche || Math.abs(s.freq - v.freq) > 0.01 * v.freq) { v.depuis = t; v.freq = s.freq; }
        const cristal = timbre === 'verre';                // le verre frotté s'entretient lui-même : tel quel
        v.bat.g.gain.setTargetAtTime(cristal ? 0 : 0.22, t, 0.1);
        v.sous.g.gain.setTargetAtTime(cristal ? 0 : borne((s.freq - 220) / 220, 0, 1) * 0.35, t, 0.1);
        v.g.gain.setTargetAtTime(0.19 * Math.pow(s.amplitude, 1.3) * niveau(s.freq) * (cristal ? 1 : retrait(t - v.depuis)), t, 0.06);
      } else v.g.gain.setTargetAtTime(0, t, 0.08);
    }
    touche = false;
    const b = Math.max(bruits.verse * 0.09, bruits.balaie * 0.07, bruits.frottement * 0.025);
    frotte.filtre.frequency.setTargetAtTime(bruits.verse > bruits.balaie ? 5200 : bruits.frottement > bruits.balaie ? 2600 : 1600, t, 0.05);
    frotte.g.gain.setTargetAtTime(muet ? 0 : b, t, 0.05);
    for (const k in bruits) bruits[k] *= Math.exp(-dt / 0.07);
    gouttes *= Math.exp(-dt / 0.1);
  }

  // une frappe : les partiels calculés par la plaque au point frappé, chacun avec son amortissement
  function frappe(d) {
    if (!cx || muet) return;
    const t = cx.currentTime + 0.005, force = borne(d.force == null ? 0.7 : d.force, 0, 1);
    const somme = (d.partiels || []).reduce((s, p) => s + (p.amplitude || 0), 0) || 1;
    for (const p of (d.partiels || []).slice(0, 12)) {
      if (!(p.freq > 30 && p.freq < 8000)) continue;
      const o = cx.createOscillator(), g = cx.createGain(), tau = borne(p.tau || 0.5, 0.05, 4);
      o.frequency.value = p.freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime((0.45 * force * p.amplitude) / Math.max(1, somme * 0.8), t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.006, tau / 2);
      o.connect(g).connect(entree); o.start(t); o.stop(t + tau * 4);
    }
    clic(t, 0.14 * force, 2400);
  }
  function clic(t, fort, f) {
    const s = cx.createBufferSource(), fi = cx.createBiquadFilter(), g = cx.createGain();
    s.buffer = frotte.tampon; fi.type = 'bandpass'; fi.frequency.value = f; fi.Q.value = 1.2;
    g.gain.setValueAtTime(fort, t); g.gain.setTargetAtTime(0, t, 0.012);
    s.connect(fi).connect(g).connect(entree); s.start(t, Math.random() * 0.8, 0.12);
  }
  // un doigt dans l'eau : de petites bulles
  function eau(d) {
    if (!cx || muet || gouttes > 0.3) return;
    gouttes += 1;
    const t = cx.currentTime, o = cx.createOscillator(), g = cx.createGain(), f = 420 + Math.random() * 900;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.07);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * borne(d.intensite == null ? 0.6 : d.intensite, 0, 1), t + 0.008);
    g.gain.setTargetAtTime(0, t + 0.012, 0.025);
    o.connect(g).connect(entree); o.start(t); o.stop(t + 0.2);
  }

  noyau.sur('geste', () => { touche = true; eveiller(); reveiller(); });
  noyau.sur('frappe', (d) => { eveiller(REPOS - 2); frappe(d); });
  noyau.sur('eau', eau);
  for (const k of ['verse', 'balaie', 'frottement']) noyau.sur(k, (d) => { eveiller(); bruits[k] = Math.max(bruits[k], borne(d.intensite == null ? 0.5 : d.intensite, 0, 1)); });
  // sur écran tactile, seuls le lever du doigt et le clic autorisent le son
  for (const e of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, () => { if (silence() < REPOS && noyau.touche) reveiller(); }, true);

  CY.son = {
    get muet() { return muet; },
    set muet(v) { this.regler({ muet: v }); },
    get contexte() { return cx; },
    get entree() { return entree; },
    get repos() { return silence() >= REPOS; },
    quandPret(fn) { if (cx) fn(cx, entree); else attente.push(fn); },
    reveiller, image,
    // pour l'écoute (micro, musique) : ouvre le contexte même si la note est coupée ; à appeler dans un geste
    ouvrir() { if (!cx && !monter()) return null; if (cx.state === 'suspended') cx.resume().catch(() => {}); return { contexte: cx, entree }; },
    regler(p) {
      if (p.volume != null) volume = borne(+p.volume, 0, 1);
      if (p.muet != null) {
        muet = !!p.muet;
        if (cx && muet) { maitre.gain.setTargetAtTime(0, cx.currentTime, 0.05); frotte.g.gain.setTargetAtTime(0, cx.currentTime, 0.05); }
        if (!muet) { eveiller(); if (noyau.touche) reveiller(); }
      }
    },
    actif(oui) { visible = !!oui; if (!cx) return; if (oui) cx.resume().catch(() => {}); else cx.suspend().catch(() => {}); },
    // essais
    sonde: () => ({ etat: cx ? cx.state : 'absent', gain: maitre ? maitre.gain.value : 0, silence: silence(), voix: voix.filter((v) => v.id).map((v) => ({ id: v.id, freq: v.o.frequency.value, g: v.g.gain.value })) }),
  };
})();
