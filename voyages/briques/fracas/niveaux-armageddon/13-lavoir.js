(function () {
  'use strict';
  var B = FC.disque(), i;
  /* la grande lessive : des tours de seaux, des piles de linge, des rangées de flacons et de cuvettes */
  [0, 1, 2].forEach(function (e) { B.anneau('seau', 2.45 - e * .12, 16 - e * 3, e * .7, e * 9); });
  [0, 1, 2, 3].forEach(function (e) { B.anneau('serviette', 1.45, 7, e * .5, e % 2 * 20); });
  B.anneau('canard-bain', 1.45, 7, 2, 0);
  [0, 1, 2].forEach(function (e) { B.anneau('petite-caisse', .55, 4, e * .5, 0); }); B.anneau('coupe', .55, 4, 1.5, 0);
  B.pose('canard-bain', 0, 0, -.6);
  B.vague(function (V) { [0, 1, 2, 3, 4].forEach(function (e) { V.anneau('brique', 1.9, 13, e * .3, e * 14); }); V.anneau('vase', 1.9, 10, 1.5, 0); V.anneau('gros-savon', .9, 6, 0, 0); V.anneau('gros-savon', .9, 6, .4, 30); V.anneau('bouteille', .9, 6, .8, 0); V.anneau('coupe', 2.7, 22, 0, 4); });
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('seau', 1.5, 9, e * .7, e * 20); }); V.anneau('canard-bain', 1.5, 9, 2.1, 0); [0, 1].forEach(function (e) { V.anneau('petite-caisse', 2.4, 12, e * .5, 7); }); V.anneau('vase', 2.4, 12, 1, 7); V.tour(0, 0, 0, [['petite-caisse', .5], ['petite-caisse', .5], ['serviette', .5], ['serviette', .5], ['coupe', .5]]); });
  FC.niveaux.push({
    id: 'ar-lavoir', nom: 'La grande lessive', decor: 'bain', mode: 'armageddon',
    phrase: 'La tante n’a pas fait de lessive depuis Noël. Lequel, on ne sait pas.',
    armes: ['mousse', 'bazooka', 'mitraillette', 'flammes'], temps: { or: 55, argent: 75, bronze: 100 }, part: .9,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 1.9 }, visee: { inclinaison: 6 }, objets: B.objets, vagues: B.vagues,
    blagues: ['Il reste une chaussette.'], bravo: 'Tout est propre. Il ne reste rien.'
  });
})();
