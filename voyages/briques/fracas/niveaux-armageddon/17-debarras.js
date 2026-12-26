(function () {
  'use strict';
  var B = FC.disque(), S = { solidite: 70 }, C = { solidite: 34 }, P = { solidite: 26 };
  /* le grand débarras : des murailles de malles-cabines, des piles de boîtes à chapeaux, et deux tonnelets oubliés dedans */
  [0, 1, 2, 3].forEach(function (e) { B.anneau('valise', 2.5, 15, e * .34, e * 12, C); });
  [0, 1, 2].forEach(function (e) { B.anneau('boite-chapeaux', 1.55, 9, e * .45, e % 2 * 20, P); });
  B.anneau('mannequin', 1.55, 4, 1.35, 10, C);
  [0, 1].forEach(function (e) { B.anneau('brique', .8, 6, e * .3, e * 30, S); });
  B.anneau('buste', .8, 4, .6, 0, S); B.pose('phono', 0, 0, -.6, C);
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('brique', 2.15, 15, e * .3, e * 12, S); }); V.anneau('buste', 2.15, 10, .9, 0, S); [0, 1, 2].forEach(function (e) { V.anneau('boite-chapeaux', 1.05, 6, e * .45, 0, P); }); V.anneau('phono', 1.05, 6, 1.35, 0, C); V.anneau('vase', 2.85, 16, 0, 0, P); V.anneau('tonnelet', 0.35, 2, 0, 90); [0, 1, 2].forEach(function (e) { V.anneau('livre', 2.15, 12, 1.7 + e * .14, e * 9, C); }); });
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('valise', 2.3, 13, e * .34, e * 14, S); }); V.anneau('mannequin', 2.3, 8, 1.02, 0, C); [0, 1, 2, 3].forEach(function (e) { V.anneau('petite-caisse', 1.3, 8, e * .5, 0, S); }); V.anneau('cheval-bascule', 1.3, 4, 2, 45, S); V.anneau('tonnelet', .45, 2, 0, 0); V.anneau('buste', .45, 3, .7, 0, S); });
  FC.niveaux.push({
    id: 'ar-demenagement', nom: 'Le grand débarras', decor: 'grenier', mode: 'armageddon',
    phrase: 'Cent ans de bazar, et le déménageur ne vient pas. Tant mieux, tu as de la dynamite.',
    armes: ['dynamite', 'bazooka', 'flammes', 'mitraillette'], temps: { or: 45, argent: 60, bronze: 85 }, part: .93,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 2 }, visee: { inclinaison: 6 }, objets: B.objets, vagues: B.vagues,
    blagues: ['Il reste un chapeau. Personne ne sait à qui.'], bravo: 'Le grenier n’a jamais été aussi vide. Grand-père non plus.'
  });
})();
