/* Sillage — noyau : constantes et petits outils partagés (échelles de l'historique, bandes de fréquence, bornage),
   et alias vers Preact (éléments, crochets) utilisés par toute l'interface. Chargé après preact.min.js. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});

  const { h: elem, Fragment, render } = preact;
  const { useState, useRef, useEffect, useCallback } = preactHooks;
  // Assemble des noms de classes CSS en ignorant les valeurs vides
  function classes(...parties) {
    return parties.filter(Boolean).join(" ");
  }

  const borner = (i, f = 0, l = 1) => Math.min(l, Math.max(f, i));
  const versDb = (i) => (i > 1e-9 ? Math.log10(i) * 20 : -180);
  const HISTORIQUE_PAR_SECONDE = 30;
  const HISTORIQUE_TAILLE = 360;
  const BANDES_SPECTRE = 96;
  const FREQ_MIN = 30;
  const FREQ_MAX = 16000;
  const BANDES_STEREO = 32;
  function frequenceDeBande(i, f = BANDES_SPECTRE) {
    return FREQ_MIN * (FREQ_MAX / FREQ_MIN) ** (i / (f - 1));
  }
  const ECHELLE_MFCC = 1 / 18;

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, {
    BANDES_SPECTRE,
    BANDES_STEREO,
    ECHELLE_MFCC,
    FREQ_MAX,
    FREQ_MIN,
    Fragment,
    HISTORIQUE_PAR_SECONDE,
    HISTORIQUE_TAILLE,
    borner,
    classes,
    elem,
    frequenceDeBande,
    render,
    useCallback,
    useEffect,
    useRef,
    useState,
    versDb,
  });
})((window.Sillage = window.Sillage || {}));
