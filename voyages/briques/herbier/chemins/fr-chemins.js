/* L'Herbier de l'infini — chemins/fr-chemins.js : le rail du voyage (données lues par fr-voyage.js).
   Segments : « plonge » (de → vers, hauteurs de vue, angle de départ et d'arrivée, houle = nombre d'ondulations de la vitesse,
   doux = départ/arrivée adoucis), « morphe » (Julia dont c suit un chemin, vue entière). Un segment plonge de Mandelbrot qui
   porte « raccord » finit exactement sur un point de Misiurewicz c0 (preperiode k, periode p) : le segment suivant, en Julia,
   part du même point, à la hauteur |λ|·h et à l'angle + arg λ (calculés par fr-voyage.js).
   Les points de Misiurewicz sont trouvés par Newton (fr-pilote.js) ; c0 ci-dessous : M(24,1), au fond de la vallée des hippocampes.
   État au point de contrôle 1 : la première minute (graine → spirale → bascule en Julia → remontée → métamorphoses). */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});
  const C0 = ['-0.77568376800905381', '0.13646736829469011'];
  FR.CHEMINS = {
    voyage: [
      { type: 'plonge', fam: 'M', duree: 36, de: { cx: '-0.62', cy: '0', h: 3.1 }, vers: { cx: C0[0], cy: C0[1], h: 3e-7 },
        angle: [0, 0.35], houle: 2, amplitude: 0.45, doux: [true, true], matiere: 'herbier', raccord: { c0: C0, k: 24, p: 1 } },
      { type: 'plonge', fam: 'J', duree: 22, c: C0, de: { cx: C0[0], cy: C0[1], h: 1.3e-6 }, vers: { cx: '0', cy: '0', h: 3.3 },
        angle: [0, 0], houle: 1, amplitude: 0.3, doux: [true, true], matiere: 'joyaux' },
      { type: 'morphe', duree: 8, centre: ['0', '0'], h: 3.3, angle: 0, matiere: 'emaux',
        cs: [C0, ['-0.75', '0.11'], ['-0.7269', '0.1889'], ['-0.8', '0.156']] }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
