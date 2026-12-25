/* L'Herbier de l'infini — fr-son.js : nappe et notes. Muet au lancement ; rien n'est créé avant le premier « oui ».
   Nappe : accord tenu, un par chapitre, en fondu long, ouvert par la houle. Notes : celles que le moteur tire de
   l'orbite (évènement « note »). Petits bruits d'atelier : papier, eau, geste. Aucune ressource externe. */
(function (g) {
  'use strict';
  const H = g.HERB;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  /* un accord par chapitre (notes MIDI), tous autour de ré */
  const ACCORDS = [[38, 50, 57, 62, 66], [38, 45, 57, 61, 64], [35, 47, 54, 59, 62], [40, 52, 55, 59, 66], [43, 50, 59, 62, 69]];

  let ctx = null, sortie, nappe, filtre, echo, voix = [], actif = false, chapitre = 0, volume = H.stock.lire('volume', 0.6);
  let ecoute = null;

  /* Timbres doux : quelques harmoniques qui décroissent vite (les triangles désaccordés et un grave à 73 Hz à plein niveau
     faisaient vibrer les petits haut-parleurs ; le compresseur, très rapide, tordait ces mêmes graves). */
  let ondeNappe = null, ondeNote = null;
  function onde(partiels) {
    const re = new Float32Array(partiels.length + 1), im = new Float32Array(partiels.length + 1);
    partiels.forEach((a, i) => { im[i + 1] = a; });
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  }
  /* réverbération calculée une fois : bruit qui s'éteint et s'assombrit */
  function salle() {
    const fe = ctx.sampleRate, n = Math.round(fe * 2.6), b = ctx.createBuffer(2, n, fe);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let x = 12345 + c * 977, bas = 0, somme = 0;
      for (let i = 0; i < n; i++) {
        x = (x * 48271) % 2147483647;
        const u = i / n;
        bas += (x / 1073741823.5 - 1 - bas) * (0.45 - 0.38 * u);
        d[i] = bas * Math.pow(1 - u, 3) * Math.min(1, i / (fe * 0.02));
        somme += d[i] * d[i];
      }
      const k = 1 / Math.sqrt(somme);
      for (let i = 0; i < n; i++) d[i] *= k;
    }
    const v = ctx.createConvolver(); v.normalize = false; v.buffer = b; return v;
  }
  function creer() {
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC({ latencyHint: 0.2 }); ctx.addEventListener('statechange', () => { if (ctx && !document.hidden && actif && /suspended|interrupted/.test(ctx.state)) setTimeout(() => { if (ctx && !document.hidden && actif) ctx.resume().catch(() => {}); }, 250); });      // un arrêt non voulu : on relance
    sortie = ctx.createGain(); sortie.gain.value = 0;
    const sansGrondement = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor();
    sansGrondement.type = 'highpass'; sansGrondement.frequency.value = 90; sansGrondement.Q.value = 0.5;
    comp.threshold.value = -8; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.04; comp.release.value = 0.5;   // un garde-fou, rien de plus
    sortie.connect(sansGrondement); sansGrondement.connect(comp); comp.connect(ctx.destination);
    echo = ctx.createGain();                       // départ de la réverbération
    const rev = salle(), dosage = ctx.createGain(); dosage.gain.value = 0.55;
    echo.connect(rev); rev.connect(dosage); dosage.connect(sortie);
    filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 700; filtre.Q.value = 0.2;
    nappe = ctx.createGain(); nappe.gain.value = 0.16;
    filtre.connect(nappe); nappe.connect(sortie); nappe.connect(echo);
    ondeNappe = onde([1, 0.28, 0.1, 0.04]); ondeNote = onde([1, 0.16, 0.04]);
    voix = ACCORDS[chapitre % ACCORDS.length].map((m, i) => {
      const gain = ctx.createGain(); gain.gain.value = [0.13, 0.24, 0.2, 0.15, 0.11][i];       // la basse reste en retrait
      gain.connect(filtre);
      return [-3, 3].map((c) => {
        const o = ctx.createOscillator();
        o.setPeriodicWave(ondeNappe); o.frequency.value = hz(m); o.detune.value = c + i * 0.5;
        o.connect(gain); o.start();
        return o;
      });
    });
    return true;
  }
  function accord(i) {
    chapitre = i;
    if (!ctx) return;
    const a = ACCORDS[((i % ACCORDS.length) + ACCORDS.length) % ACCORDS.length];
    voix.forEach((paire, k) => paire.forEach((o) => o.frequency.setTargetAtTime(hz(a[k]), ctx.currentTime, 4)));
  }
  function ton(freq, force, duree, pan, type, attaque) {
    const t = ctx.currentTime + 0.01, o = ctx.createOscillator(), v = ctx.createGain(), a = Math.max(attaque || 0.02, 0.07);
    if (freq > 660) force *= Math.sqrt(660 / freq);                  // les aigus percent moins
    o.setPeriodicWave(ondeNote); o.frequency.value = freq;
    v.gain.setValueAtTime(0, t);
    v.gain.linearRampToValueAtTime(force, t + a);
    v.gain.setTargetAtTime(0, t + a, Math.max(0.05, (duree - a) / 4));
    o.connect(v);
    let fin = v;
    if (ctx.createStereoPanner) { fin = ctx.createStereoPanner(); fin.pan.value = H.borne(pan || 0, -1, 1) * 0.6; v.connect(fin); }
    fin.connect(sortie); fin.connect(echo);
    o.start(t); o.stop(t + duree * 1.5 + 0.1);
    o.onended = () => { fin.disconnect(); v.disconnect(); };
  }
  function souffle(duree, freq, force) {
    const n = (ctx.sampleRate * duree) | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const u = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * u) * (Math.random() < 0.1 ? 2 : 0.5) * (1 - u); }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; v.gain.value = force;
    s.connect(f); f.connect(v); v.connect(sortie); s.start();
  }

  H.son = {
    get actif() { return actif; },
    get volume() { return volume; },
    regler(v) { volume = H.borne(v, 0, 1); H.stock.ecrire('volume', volume); if (ctx && actif) sortie.gain.setTargetAtTime(volume, ctx.currentTime, 0.2); },
    basculer() {
      if (!ctx && !creer()) return false;
      actif = !actif;
      if (actif) ctx.resume();
      sortie.gain.setTargetAtTime(actif ? volume : 0, ctx.currentTime, actif ? 1.2 : 0.15);
      if (!actif) setTimeout(() => { if (!actif) ctx.suspend(); }, 900);
      return actif;
    },
    suspendre() { if (ctx) ctx.suspend(); },
    reprendre() { if (ctx && actif) ctx.resume(); },
    geste(type, n) {
      if (!actif) return;
      if (type === 'papier') souffle(0.35, 2600, 0.12);
      else if (type === 'eau') souffle(2.6, 700, 0.2);
      else if (type === 'gagne') [62, 66, 69, 74].forEach((m, i) => setTimeout(() => actif && ton(hz(m), 0.1, 1.6, 0, 'triangle'), i * 130));
      else ton(hz([62, 66, 69, 73][(n || 0) & 3]), 0.08, 0.9, ((n || 0) - 1.5) / 2, 'triangle');
    },
    /* branche les évènements du moteur (contrat, § 6) */
    brancher(M) {
      M.sur('chapitre', (e) => accord(e.index));
      M.sur('allure', (e) => { if (ctx && actif) filtre.frequency.setTargetAtTime(450 + 700 * (e.houle || 0) + 900 * (e.intensite || 0), ctx.currentTime, 0.6); });
      M.sur('note', (e) => { if (actif) ton(hz(H.borne(e.midi, 36, 96)), 0.1 * H.borne(e.force, 0, 1), H.borne(e.duree || 1.5, 0.1, 6), e.pan, 'sine', 0.03); });
      M.sur('raccord', () => { if (actif) ton(hz(81), 0.04, 4, 0, 'sine', 1); });
    },
    /* musique de l'appareil, en option : son énergie fait onduler l'allure du voyage */
    ecouter(fichier, M) {
      if (ecoute) { ecoute.stop(); ecoute = null; }
      if (!fichier) return;
      const a = new Audio(URL.createObjectURL(fichier));
      if (!ctx && !creer()) return;
      ctx.resume();
      const src = ctx.createMediaElementSource(a), an = ctx.createAnalyser();
      an.fftSize = 512; src.connect(an); an.connect(ctx.destination);
      const d = new Uint8Array(an.frequencyBinCount);
      let niveau = 0, moyen = 0.2;
      const id = setInterval(() => {
        an.getByteFrequencyData(d);
        let s = 0; for (let i = 1; i < 90; i++) s += d[i];
        s /= 89 * 255;
        moyen += (s - moyen) * 0.01; niveau += (s - niveau) * 0.25;
        if (M && M.voyage) M.voyage.moduler(H.borne(0.5 + (niveau - moyen) * 3, 0, 1));
      }, 33);
      a.loop = true; a.play().catch(() => {});
      nappe.gain.setTargetAtTime(0, ctx.currentTime, 1);
      ecoute = { nom: fichier.name, stop() { clearInterval(id); a.pause(); src.disconnect(); URL.revokeObjectURL(a.src); nappe.gain.setTargetAtTime(0.16, ctx.currentTime, 1); } };
    },
    get musique() { return ecoute ? ecoute.nom : null; }
  };
})(window);
