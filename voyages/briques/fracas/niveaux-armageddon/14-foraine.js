(function () {
  'use strict';
  var B = FC.disque(), i;
  /* la baraque à tout : des pyramides de boîtes, des rangées de bouteilles, des gâteaux et des lots */
  [0, 1, 2].forEach(function (e) { B.anneau('boite-conserve', 2.4, 18, e * .6, 0); });
  [0, 1, 2, 3].forEach(function (e) { B.anneau('petite-caisse', 1.4, 8, e * .5, 0); }); B.anneau('nounours', 1.4, 8, 2, 0);
  [0, 1, 2].forEach(function (e) { B.anneau('boite-conserve', .65, 5, e * .6, 0); });
  B.pose('gateau', 0, 0, -.6, { taille: [.5, .5, .5] });
  B.vague(function (V) { [0, 1, 2, 3].forEach(function (e) { V.anneau('brique', 1.9, 12, e * .3, 0); }); V.anneau('bouteille', 1.9, 12, 1.2, 0); V.anneau('gateau', 1.0, 5, 0, 0, { taille: [.6, .5, .6] }); V.anneau('gateau', 1.0, 5, .5, 0, { taille: [.5, .4, .5] }); V.anneau('coupe', 2.75, 24, 0, 3); });
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('boite-conserve', 2.2, 16, e * .6, 0); }); [0, 1, 2].forEach(function (e) { V.anneau('caisse', 1.05, 6, e * .8, 0); }); V.anneau('vase', 1.05, 6, 2.4, 0); V.pose('nounours', 0, 0, -.6); });
  FC.niveaux.push({
    id: 'ar-foraine', nom: 'La baraque à tout', decor: 'foire', mode: 'armageddon',
    phrase: 'Le forain solde son stand. Tout doit disparaître, y compris les lots.',
    armes: ['confettis', 'bazooka', 'mitraillette', 'flammes'], temps: { or: 40, argent: 52, bronze: 70 }, part: .9,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 2.1 }, visee: { inclinaison: 6 }, objets: B.objets, vagues: B.vagues,
    blagues: ['Il reste un nounours. Il a l’air traumatisé.'], bravo: 'La baraque est nette.'
  });
})();
