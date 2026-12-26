(function () {
  'use strict';
  var B = FC.disque(), i, a;
  /* au centre : la pièce montée, six étages d'anneaux de caisses et de verres */
  /* une ziggourat : trois anneaux concentriques de plus en plus hauts, une flûte sur chaque caisse */
  [[1.35, 13, 3], [.8, 7, 5]].forEach(function (e, k) { for (var h = 0; h < e[2]; h++) B.anneau('petite-caisse', e[0], e[1], h * .5, k * 11); B.anneau('coupe', e[0], e[1], e[2] * .5, k * 11); });
  for (i = 0; i < 6; i++) B.pose('petite-caisse', 0, i * .5, -.6);
  B.pose('gateau', 0, 3, -.6, { taille: [.8, .6, .8] }); B.pose('gateau', 0, 3.6, -.6, { taille: [.6, .45, .6] });
  B.anneau('coupe', 2.82, 34, 0, 4);
  for (i = 0; i < 8; i++) { a = i * 45 + 10; B.tour(2.28, a, 0, [['petite-caisse', .5], ['petite-caisse', .5], ['petite-caisse', .5], ['petite-caisse', .5], ['bouteille', .75]]); B.tour(2.28, a + 22.5, 0, [['petite-caisse', .5], ['petite-caisse', .5], ['petite-caisse', .5], ['vase', .8]]); }
  B.anneau('domino', 1.85, 20, 0, 8);
  FC.niveaux.push({
    id: 'ar-piece-montee', nom: 'La pièce montée', decor: 'fete', mode: 'armageddon',
    phrase: 'Anatole a commandé grand. Très grand. Il faut que tout disparaisse avant le dessert.',
    armes: ['bazooka', 'grenade'], temps: { or: 30, argent: 55, bronze: 90 }, part: .92,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 1.8 }, visee: { inclinaison: 7 }, objets: B.objets,
    blagues: ['Il reste du dessert.'], bravo: 'La pièce montée est descendue.'
  });
})();
