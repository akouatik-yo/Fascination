(function () {
  'use strict';
  var B = FC.disque(), S = { solidite: 60 }, C = { solidite: 30 };
  /* tout doit disparaître : trois actes. La salle de bal, le trésor, puis la troupe au grand complet, avec les dragons */
  [0, 1, 2].forEach(function (e) { B.anneau('petite-caisse', 2.6, 16, e * .5, 0, S); });
  B.anneau('cristal', 2.6, 16, 1.5, 0, C);
  [0, 1, 2].forEach(function (e) { B.anneau('livre', 1.75, 13, e * .14, e * 11, C); }); B.anneau('masque', 1.75, 13, .42, 22, C);
  [0, 1].forEach(function (e) { B.anneau('brique', .9, 7, e * .3, e * 25, S); }); B.anneau('projecteur', .9, 7, .6, 25, C);
  B.anneau('lingot', .0, 1, 0, 0, S); B.anneau('cristal', 0, 1, .3, 0, C);
  B.vague(function (V) { [0, 1, 2, 3].forEach(function (e) { V.anneau('lingot', 2.2, 15, e * .3, e * 12, S); }); V.anneau('cristal', 2.2, 5, 1.2, 36, C); [0, 1, 2].forEach(function (e) { V.anneau('brique', 1.15, 9, e * .3, e * 20, S); }); V.anneau('cristal', 1.15, 9, .9, 40, C); V.anneau('gateau', 2.95, 4, 0, 0, { taille: [.55, .45, .55] }); V.anneau('tonnelet', .4, 3, 0, 0); });
  B.vague(function (V) { [0, 1, 2].forEach(function (e) { V.anneau('petite-caisse', 2.45, 16, e * .5, 0, S); }); V.anneau('mannequin', 2.45, 8, 1.5, 0, C); V.anneau('dragon', 1.45, 3, 0, 60, S); [0, 1, 2].forEach(function (e) { V.anneau('livre', 1.25, 8, 1.7 + e * .14, e * 14, C); }); V.anneau('masque', 1.25, 8, 2.12, 0, C); V.anneau('tonnelet', .45, 4, 0, 30); V.anneau('lingot', .45, 4, .7, 0, S); V.anneau('projecteur', .45, 4, 1, 0, C); });
  FC.niveaux.push({
    id: 'ar-final', nom: 'Tout doit disparaître', decor: 'theatre', mode: 'armageddon',
    phrase: 'La dernière représentation. Tout le magasin d’accessoires est sur scène. Toi, tu as tout l’arsenal.',
    armes: ['bazooka', 'grenade', 'mitraillette', 'flammes', 'foudre', 'eclairs', 'laser', 'neige', 'mousse', 'confettis', 'dynamite', 'aspirateur'],
    temps: { or: 45, argent: 65, bronze: 90 }, part: .9,
    plateau: { rayon: 3.2 }, rail: { demi: 3.4, vitesse: 2.2 }, visee: { inclinaison: 6 }, objets: B.objets, vagues: B.vagues,
    blagues: ['Le public en redemande. Il reste un accessoire.'], bravo: 'Rideau. Il ne reste vraiment rien. Même pas le canard.'
  });
})();
