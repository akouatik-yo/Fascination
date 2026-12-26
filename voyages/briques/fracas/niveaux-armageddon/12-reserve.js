(function () {
  'use strict';
  var B = FC.disque(), i, a, k;
  /* la réserve : trois murs d'étagères en triangle (bocaux, bouteilles, caisses), un baril au milieu et des traînées qui relient tout */
  [0, 120, 240].forEach(function (d) {
    var u = d * Math.PI / 180, cx = Math.sin(u) * 1.6, cz = -.6 + Math.cos(u) * 1.6, tx = Math.cos(u), tz = -Math.sin(u);
    for (k = 0; k < 5; k++) { var q = (k - 2) * .55; [0, 1].forEach(function (e) { B.pose('petite-caisse', cx + tx * q, e * .5, cz + tz * q, { ry: d % 180 }); }); B.pose(['bouteille', 'bocal', 'bouteille', 'bocal', 'bouteille'][k], cx + tx * q, 1, cz + tz * q, { ry: d % 180 }); }
  });
  B.anneau('coupe', 2.84, 30, 0, 3);
  [60, 180, 300].forEach(function (d) { B.pol('tonneau', 1.85, d, 0); });
  B.tour(0, 0, 0, [['tonneau', 1], ['tonneau', 1]]);
  [0, 1, 2, 3, 4, 5].forEach(function (e) { B.anneau('livre', .85, 8, e * .14, 22); });
  B.anneau('brique', 2.5, 16, 0, 0); B.anneau('brique', 2.5, 16, .3, 0); B.anneau('brique', 2.5, 16, .6, 0); B.anneau('brique', 2.5, 16, .9, 0);
  FC.niveaux.push({
    id: 'ar-reserve', nom: 'La réserve de l’oncle', decor: 'cuisine', mode: 'armageddon',
    phrase: 'Quarante ans de conserves. Il dit que ça se garde. On va vérifier.',
    armes: ['mitraillette', 'flammes', 'bazooka'], temps: { or: 45, argent: 80, bronze: 125 }, part: .92,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 2 }, visee: { inclinaison: 6 }, objets: B.objets,
    blagues: ['Il reste un pot de 1987.'], bravo: 'La réserve est vide. L’oncle aussi.'
  });
})();
