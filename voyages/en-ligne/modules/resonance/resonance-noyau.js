// Résonance — noyau : espace de noms, raccourcis Preact, état partagé, stockage local, fabrique d'icônes.
// Tous les fichiers resonance-*.js sont des scripts classiques ; chacun s'enveloppe dans une fonction et
// échange ses éléments publics par l'objet `window.Resonance` (aucune variable globale en plus).
window.Resonance = window.Resonance || {};
(function (R) {
  "use strict";
  const { h, Fragment, render } = preact;
  const { useState, useRef, useEffect, useMemo, useCallback } = preactHooks;
  // memo vient de la couche de compatibilité ; sans elle, on rend à chaque fois
  const memo = (window.preactCompat && preactCompat.memo) || ((composant) => composant);

  // État du lecteur (anciennes variables de module). Les champs sont créés dans resonance-bibliotheque.js.
  const etat = {};

  // Demande un nouveau rendu de l'interface (le composant Application s'enregistre dans R.majInterface).
  R.majInterface = () => {};
  function redessiner() {
    R.majInterface();
  }

  // Stockage local (préfixe « res. ») : toujours protégé, l'interface fonctionne sans.
  const lireStockage = (cle, defaut) => {
    try {
      return JSON.parse(localStorage.getItem("res." + cle) || "null") ?? defaut;
    } catch {
      return defaut;
    }
  };
  const ecrireStockage = (cle, valeur) => {
    try {
      localStorage.setItem("res." + cle, JSON.stringify(valeur));
      return true;
    } catch {
      return false;
    }
  };
  const formaterDuree = (secondes) =>
    Math.floor((secondes || 0) / 60) + ":" + String(Math.floor((secondes || 0) % 60)).padStart(2, "0");
  const borner01 = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

  // Fabrique d'icône : tracés Lucide (ISC) en SVG, même balisage que la bibliothèque d'origine.
  function icone(nom, noeuds) {
    const classe = "lucide lucide-" + nom.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
    return function Icone() {
      return h(
        "svg",
        {
          xmlns: "http://www.w3.org/2000/svg",
          width: 24,
          height: 24,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": 2,
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          class: classe,
        },
        noeuds.map(([balise, attributs]) => h(balise, attributs)),
      );
    };
  }

  Object.assign(R, {
    h, Fragment, render, memo, useState, useRef, useEffect, useMemo, useCallback,
    etat, redessiner, lireStockage, ecrireStockage, formaterDuree, borner01, icone,
  });
})(window.Resonance);
