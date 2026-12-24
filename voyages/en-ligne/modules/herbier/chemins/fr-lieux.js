/* L'Herbier de l'infini — chemins/fr-lieux.js : lieux nommés de la galerie (FR.LIEUX, contrat § 5).
   Coordonnées complètes en chaînes ; chaque lieu est contrôlé (part d'intérieur et de vide) par le banc du moteur. */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});
  const M = (id, nom, note, cx, cy, h, matiere, angle) => ({ id, nom, note, vue: { fam: 'M', cx, cy, h, angle: angle || 0, c: null, matiere, phase: 0 } });
  const J = (id, nom, note, cr, ci, h, matiere) => ({ id, nom, note, vue: { fam: 'J', cx: '0', cy: '0', h, angle: 0, c: [cr, ci], matiere, phase: 0 } });
  FR.LIEUX = [
    M('graine', 'La graine entière', 'tout l\u2019ensemble de Mandelbrot', '-0.62', '0', 3.1, 'herbier'),
    M('vallee', 'La vallée des hippocampes', 'spirales doubles', '-0.743643887037151', '0.131825904205330', 0.0035, 'emaux'),
    M('spirale', 'La spirale sans fin', 'point de Misiurewicz M(24,1)', '-0.77568376800905381', '0.13646736829469011', 2e-4, 'joyaux'),
    M('mini', 'La graine dans la graine', 'un mini-Mandelbrot', '-1.7499', '0', 0.0016, 'verre'),
    M('antenne', 'L\u2019arbre de l\u2019antenne', 'filaments ramifiés', '-1.9990', '0', 0.004, 'encre'),
    M('elephants', 'La vallée des éléphants', 'trompes enroulées', '0.2832', '0.0105', 0.012, 'herbier'),
    M('etoile', 'L\u2019étoile de mer', 'bras qui se ramifient', '-0.1011', '0.9563', 0.02, 'phospho'),
    M('profond', 'Le cœur de la spirale', 'coup de cœur · plongée à 1e-22', '-0.77568376800905381', '0.13646736829469011', 1e-22, 'joyaux'),
    J('lievre', 'Le lapin de Douady', 'c = −0,1226 + 0,7449i', '-0.1226', '0.7449', 3.0, 'emaux'),
    J('basilique', 'La basilique en spirale', 'c = −0,75 + 0,11i', '-0.75', '0.11', 2.6, 'verre'),
    J('corail', 'Le corail', 'dendrite · c = 0,285 + 0,01i', '0.285', '0.01', 2.8, 'herbier'),
    J('poussiere', 'La poussière d\u2019étoiles', 'ensemble de Cantor · c = −0,4 + 0,6i', '-0.4', '0.6', 2.6, 'phospho'),
    J('dendrite', 'La dendrite', 'c = i', '0', '1', 3.0, 'encre'),
    J('dentelle', 'La dentelle', 'c = −0,54 + 0,54i', '-0.54', '0.54', 2.6, 'taille-douce'),
    J('bouquet', 'Le bouquet de l\u2019herbier', 'coup de cœur · c = −0,7269 + 0,1889i', '-0.7269', '0.1889', 2.2, 'joyaux')
  ];
  FR.lieux = FR.LIEUX;
})(typeof window !== 'undefined' ? window : globalThis);
