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
  const genererDemo = (id) => M.demo(id);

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
