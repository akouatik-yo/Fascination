// Résonance — le son par les briques communes (briques/son) : musiques de l'appareil (MUSIQUES), analyse d'un morceau
// (ANALYSE_SON, rendue sous la forme qu'emploient les visions et la partition), MFCC et hauteur en direct pour le moteur.
// Remplace les anciennes copies (analyse, musiques, Meyda, fft.js, Pitchy) : un seul exemplaire de chaque calcul.
(function (R) {
  "use strict";
  const M = window.MUSIQUES, A = window.ANALYSE_SON;

  // ----- musiques de l'appareil : Orbites, les cinq démos, et les six spectacles de Lumière -----
  const CATALOGUE_DEMOS = [
    ...M.DEMOS.map((d) => ({ id: d.id, name: d.nom, subtitle: d.sous, description: d.description, duration: d.duree, kind: d.genre })),
    ...M.SPECTACLES.map((s) => ({
      id: s.id,
      name: s.nom,
      subtitle: s.sous,
      description: "Musique d'un spectacle de Lumière, calculée dans le navigateur.",
      duration: s.boucle,
      kind: "Spectacle",
    })),
  ];
  const ficheDemo = (id) => CATALOGUE_DEMOS.find((d) => d.id === id) ?? CATALOGUE_DEMOS[0];
  // Orbites se calcule échantillon par échantillon (huit millions) : même calcul que la brique, dans un travailleur, sinon
  // l'image reste à dix par seconde pendant tout le calcul. Sans travailleur, il se fait dans la page, par tranches.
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
  function* calculOrbites(fe, voies) {
    let tranche = performance.now();
    const n = voies[0].length, TAU = 2 * Math.PI, sin = Math.sin;
    const BASSES = [38, 34, 41, 36, 38, 34, 36, 33], ARPEGE = [12, 19, 24, 31, 26, 24, 19, 36];
    const THEME = [69, 72, 74, 77, 76, 72, 69, 67, 65, 69, 72, 74, 72, 69, 64, 67];
    const echo = Math.round(0.375 * fe);
    for (let c = 0; c < 2; c++) {
      const s = voies[c], h = hasardGraine(120 + c);
      for (let i = 0; i < n; i++) {
        if (!(i & 2047) && performance.now() - tranche > 8) { yield; tranche = performance.now(); }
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
  }
  function orbitesAilleurs(fe, n) {
    return new Promise((ok, non) => {
      const texte = hasardGraine + ";" + calculOrbites + ";onmessage=(e)=>{const [fe,n]=e.data,v=[new Float32Array(n),new Float32Array(n)];for(const _ of calculOrbites(fe,v));postMessage(v,[v[0].buffer,v[1].buffer])}";
      const url = URL.createObjectURL(new Blob([texte], { type: "text/javascript" }));
      let w;
      const fin = () => { w?.terminate(); URL.revokeObjectURL(url); };
      try { w = new Worker(url); } catch (e) { fin(); non(e); return; }
      w.onmessage = (e) => { fin(); ok(e.data); };
      w.onerror = (e) => { e.preventDefault(); fin(); non(e); };
      w.postMessage([fe, n]);
    });
  }
  async function orbites(frequence) {
    const fe = frequence || 44100, n = Math.round(96 * fe);
    const buf = new AudioBuffer({ length: n, sampleRate: fe, numberOfChannels: 2 });
    try {
      const v = await orbitesAilleurs(fe, n);
      v.forEach((voie, c) => buf.copyToChannel(voie, c));
    } catch (e) {
      for (const _ of calculOrbites(fe, [buf.getChannelData(0), buf.getChannelData(1)])) await new Promise((ok) => setTimeout(ok, 0));
    }
    return buf;
  }
  let orbitesPrete = null;
  const genererDemo = (id) => (id === "orbites" ? (orbitesPrete ||= orbites()) : M.demo(id));

  // ----- analyse d'un morceau (hors ligne), sur le fil principal par tranches -----
  function analyserMorceau(tampon, progression, signal) {
    return A.analyser(tampon, { progression, signal }).then((a) => A.versSillage(a));
  }

  // trame d'analyse la plus proche de l'instant t (s)
  function imageDepuisTemps(analyse, t) {
    const T = analyse.frameTime;
    if (T && T.length) {
      let a = 0, b = T.length - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
      return Math.abs(T[b] - t) < Math.abs(T[a] - t) ? b : a;
    }
    return Math.max(0, Math.min(analyse.frameCount - 1, Math.round(t * analyse.fps)));
  }
  const COULEURS_CHAPITRES = ["#7d857c", "#ffb27b", "#a8eacd", "#d9c7a3", "#8ab8c8", "#c9df91", "#ff866d", "#c6a6e8", "#f2d59f", "#6fc2b0", "#e8a0b8"];

  // ----- MFCC et hauteur en direct : mêmes calculs que l'analyse (comme Meyda et Pitchy, sans les bibliothèques) -----
  const mfccs = new Map();
  const Meyda = {
    bufferSize: 1024, sampleRate: 48000, numberOfMFCCCoefficients: 13,
    extract(_genre, signal) {
      const cle = this.bufferSize + ":" + this.sampleRate;
      let f = mfccs.get(cle);
      if (!f) mfccs.set(cle, (f = A.creerMfcc(this.bufferSize, this.sampleRate, 26, this.numberOfMFCCCoefficients)));
      return f(signal);
    },
  };
  const DetecteurHauteur = {
    forFloat32Array(n) {
      const f = A.creerHauteur(n);
      return { findPitch: (x, fe) => f(x, fe) };
    },
  };

  Object.assign(R, { CATALOGUE_DEMOS, ficheDemo, genererDemo, analyserMorceau, imageDepuisTemps, COULEURS_CHAPITRES, Meyda, DetecteurHauteur });
})(window.Resonance);
