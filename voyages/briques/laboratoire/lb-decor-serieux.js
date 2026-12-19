/* Voyages — Laboratoire sérieux : paillasse noire, mur carrelé, hotte, étagères. */
(function () {
  'use strict';
  window.LB.decors.serieux = {
    nom: 'Le laboratoire', fond: 'fond-serieux', paillasse: 'paillasse-serieuse', couleur: '#cfd3d6', paillasseCouleur: '#1b1d20',
    banc: 0.7, bancP: 0.72, imgBanc: 0.72, cx: 0.3,
    hotte: { x: 0.03, y: 0.14, l: 0.36, h: 0.24 },       // fraction de la photo de fond : l'ouverture de la hotte
    accessoires: [],
    // le matériel présent au départ (x : fraction de la largeur ; l'appareil se place sur la paillasse)
    depart: [{ type: 'agitateur', x: 0.2, prof: 0.08 }, { type: 'bunsen', x: 0.42, prof: 0.08 }, { type: 'balance', x: 0.74, prof: 0.08 }],
    departP: [{ type: 'agitateur', x: 0.27, prof: 0.05 }, { type: 'bunsen', x: 0.78, prof: 0.05 }],
    ambiance: function (g, L, t) { g.save(); g.globalAlpha = 0.04 + 0.01 * Math.sin(t * 100); g.fillStyle = '#fff'; g.fillRect(0, 0, L.w, L.yb * 0.15); g.restore(); }
  };
})();
