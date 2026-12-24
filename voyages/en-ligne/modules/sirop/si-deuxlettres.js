/* La Lettre dans le sirop · deux cuves jumelles : même dessin, mêmes tours, une seule différence (voir si-lettre.js pour la mécanique).
   Ouverture : une bielle de laiton couple les deux manivelles ; deux tours, un petit dérangement dans la deuxième cuve, deux tours à l'envers.
   La première retrouve son mot, la deuxième garde la cicatrice. Ensuite : volet, carte d'écart, manivelles libres, diffusion d'un seul côté. */
(function (SI) {
  'use strict';
  SI.bancs['deux-lettres'] = { programmes: () => SI.couronne.programmes(true), toile: { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' }, id: 'deux-lettres', nom: 'Deux lettres', phrase: 'Deux cuves jumelles, les mêmes tours, une seule différence.', creer: (hote, ctx) => SI.couronne.creer(hote, ctx, true) };
})(window.SI);
