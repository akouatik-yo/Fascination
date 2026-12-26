(function () {
  'use strict';
  var B = FC.disque(), i, a;
  /* la centrale : des cuves de fioles, des piles de conserves, des bobines qui ne demandent que la foudre */
  [0, 1].forEach(function (e) { B.anneau('boite-conserve', 2.3, 20, e * .6, e * 9); }); B.anneau('fiole', 2.3, 20, 1.2, 9);
  for (i = 0; i < 6; i++) { a = i * 60 + 15; B.tour(1.6, a, 0, [['petite-caisse', .5], ['petite-caisse', .5], ['petite-caisse', .5], ['coupe', .5]]); B.tour(1.6, a + 30, 0, [['boite-conserve', .6], ['boite-conserve', .6], ['boite-conserve', .6], ['fiole', .66]]); }
  [0, 1, 2, 3].forEach(function (e) { B.anneau('petite-caisse', .7, 6, e * .5, e * 14); }); B.anneau('fiole', .7, 6, 2, 0);
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('brique', 1.9, 14, e * .3, e * 13); }); V.anneau('fiole', 1.9, 14, .9, 26); [0, 1, 2, 3].forEach(function (e) { V.anneau('boite-conserve', 1.0, 9, e * .6, e * 20); }); V.anneau('vase', 1.0, 6, 2.4, 0); V.anneau('domino', 2.6, 16, 0, 5); });
  B.vague(function (V) { [[1.9, 12, 1], [1.3, 8, 2], [.7, 5, 3]].forEach(function (e, k) { for (var h = 0; h < e[2]; h++) V.anneau('petite-caisse', e[0], e[1], h * .5, k * 9); V.anneau('fiole', e[0], e[1], e[2] * .5, k * 9); }); V.anneau('boite-conserve', 2.6, 12, 0, 0); V.anneau('coupe', 2.6, 12, .6, 0); V.pose('gateau', 0, 0, -.6, { taille: [.6, .6, .6] }); });
  FC.niveaux.push({
    id: 'ar-centrale', nom: 'La centrale', decor: 'labo', mode: 'armageddon',
    phrase: 'Le savant appelle ça sa réserve. Le voisinage appelle ça un problème.',
    armes: ['foudre', 'eclairs', 'flammes', 'mitraillette', 'bazooka', 'laser'], temps: { or: 45, argent: 62, bronze: 85 }, part: .9,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 1.8 }, visee: { inclinaison: 7 }, objets: B.objets, vagues: B.vagues,
    blagues: ['Il reste un courant d’air électrique.'], bravo: 'Panne générale. Le savant applaudit dans le noir.'
  });
})();
