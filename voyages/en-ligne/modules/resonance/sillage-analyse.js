/* Sillage — analyse du fichier : confiée à la brique commune `briques/son/analyse-son.js` (ANALYSE_SON), dont
   la passerelle versSillage rend exactement la forme qu'attendent les visions, l'inspecteur et le moteur (sections,
   retours, tempo, temps, états, évènements…). Sillage n'embarque donc plus sa propre copie de l'analyse, ni Meyda
   ni pitchy. Reste ici : la file d'attente (une analyse à la fois) et les petits formats d'affichage. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});

  const FFT_TAILLE = 1024; // taille des trames de l'analyse (pour caler l'instant d'une trame)
  const NOMS_NOTES = ["do", "do♯", "ré", "mi♭", "mi", "fa", "fa♯", "sol", "la♭", "la", "si♭", "si"];
  const COULEURS_ETATS = [
    "#7d857c",
    "#ffb27b",
    "#a8eacd",
    "#d9c7a3",
    "#8ab8c8",
    "#c9df91",
    "#ff866d",
    "#c6a6e8",
    "#f2d59f",
    "#6fc2b0",
    "#e8a0b8",
  ];
  // analyserEnFile(tampon, progression(0..1), signal) → analyse au format de Sillage (une analyse à la fois)
  let fileAnalyses = Promise.resolve();
  function analyserEnFile(tampon, progression, signal) {
    const s = fileAnalyses.then(async () => {
      const A = window.ANALYSE_SON;
      if (!A) throw new Error("analyse indisponible (briques/son/analyse-son.js non chargé)");
      const a = await A.analyser(tampon, { progression, signal });
      return A.versSillage(a);
    });
    fileAnalyses = s.catch(() => {});
    return s;
  }
  function noteDepuisFrequence(i) {
    if (!i || i <= 0) {
      return null;
    }
    const f = Math.round(69 + Math.log2(i / 440) * 12);
    const l = Math.round(Math.log2(i / (2 ** ((f - 69) / 12) * 440)) * 1200);
    return {
      note: `${NOMS_NOTES[((f % 12) + 12) % 12]}${Math.floor(f / 12) - 1}`,
      cents: l,
    };
  }
  function formaterFrequence(i) {
    if (i >= 1000) {
      return `${(i / 1000).toFixed(1)} kHz`;
    } else {
      return `${Math.round(i)} Hz`;
    }
  }
  function indexImage(i, f) {
    return Math.max(0, Math.min(i.frameCount - 1, Math.round(f * i.fps - ((FFT_TAILLE / 2) * i.fps) / i.sampleRate)));
  }
  function formaterDuree(i, f = false) {
    if (!Number.isFinite(i) || i < 0) {
      i = 0;
    }
    const l = Math.floor(i / 60);
    const s = i - l * 60;
    const m = f ? s.toFixed(1).padStart(4, "0") : Math.floor(s).toString().padStart(2, "0");
    return `${l.toString().padStart(2, "0")}:${m}`;
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, {
    COULEURS_ETATS,
    analyserEnFile,
    formaterDuree,
    formaterFrequence,
    indexImage,
    noteDepuisFrequence,
  });
})((window.Sillage = window.Sillage || {}));
