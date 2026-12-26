(function () {
  'use strict';
  var B = FC.disque(), i, a;
  /* le glacier : un mur d'igloo tout autour, des tours de glaces et de sorbets, un iceberg de caisses au milieu */
  B.anneau('coupe', 2.82, 22, 0, 3);
  [0, 1].forEach(function (e) { B.anneau('brique-neige', 2.3, 20, e * .46, e * 9); }); B.anneau('coupe', 2.3, 20, .92, 4);
  for (i = 0; i < 6; i++) { a = i * 60 + 15; B.tour(1.6, a, 0, [['bloc-glace', .7, { taille: [.6, .7, .6] }], ['bloc-glace', .7, { taille: [.6, .7, .6] }], ['bloc-glace', .7, { taille: [.6, .7, .6] }], ['bouteille', .75]]); B.tour(1.6, a + 30, 0, [['petite-caisse', .5], ['petite-caisse', .5], ['petite-caisse', .5], ['vase', .8]]); }
  [0, 1, 2, 3].forEach(function (e) { B.anneau('petite-caisse', .7, 6, e * .5, e * 14); }); B.anneau('coupe', .7, 6, 2, 0);
  B.pose('gateau', 0, 0, -.6, { taille: [.7, .5, .7] });
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('brique-neige', 2.0, 16, e * .46, e * 11); }); V.anneau('vase', 2.0, 10, 1.4, 0); [0, 1, 2, 3].forEach(function (e) { V.anneau('brique', .9, 8, e * .3, e * 22); }); V.anneau('bouteille', .9, 8, 1.2, 0); V.anneau('coupe', 2.8, 16, 0, 0); });
  B.vague(function (V) { [[1.9, 12, 1], [1.3, 8, 2], [.7, 5, 3]].forEach(function (e, k) { for (var h = 0; h < e[2]; h++) V.anneau('bloc-glace', e[0], e[1], h * .6, k * 9, { taille: [.55, .6, .55] }); V.anneau('coupe', e[0], e[1], e[2] * .6, k * 9); }); V.anneau('domino', 2.6, 12, 0, 6); });
  FC.niveaux.push({
    id: 'ar-glacier', nom: 'Le glacier', decor: 'banquise', mode: 'armageddon',
    phrase: 'Le glacier a tout livré d’un coup. Il faut tout faire disparaître avant le redoux.',
    armes: ['bazooka', 'mitraillette', 'flammes', 'neige', 'grenade'], temps: { or: 48, argent: 68, bronze: 95 }, part: .9,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 1.8 }, visee: { inclinaison: 7 }, objets: B.objets, vagues: B.vagues,
    blagues: ['Il reste une boule à la vanille. Elle te nargue.'], bravo: 'Plus une seule boule. Plus une seule cuillère.'
  });
})();
