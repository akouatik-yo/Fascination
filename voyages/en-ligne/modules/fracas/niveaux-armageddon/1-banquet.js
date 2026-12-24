/* Armageddon 1 · Banquet à volonté (reçu n° 71, la pyramide de verres) */
FC.sinistre({ id: 'arm-banquet', nom: 'Banquet à volonté', decor: 'chateau', phrase: 'Trois cents invités attendus. Aucune assiette ne les verra.',
  munitions: { boule: 4, bombe: 2, braise: 2, enclume: 2, rafale: 2, scie: 2, vortex: 1 } }, function (o) {
  o.pyramide('coupe-cristal', 5, 0, 0, -1.6, .56, .5, ['plateau-verre', .05, .5]);
  var g = o.pose('boulet', 0, 4.3, -1.6, { id: 'lustre' }); o.pendre(g, 0, 6.2, -1.6, 1.2);
  [-1, 1].forEach(function (s) {
    o.pose('table', s * 3.2, 0, -.6, { taille: [1.8, .9, 1.1] });
    o.pose('vase', s * 3.2 - .5, .9, -.6); o.pose('bouteille', s * 3.2, .9, -.6); o.pose('bouteille', s * 3.2 + .4, .9, -.6); o.pose('coupe', s * 3.2 + .75, .9, -.6);
    o.pose('jarre-huile', s * 4.8, 0, -1.6);
    o.pose('bougie', s * 2.05, 0, .1);
  });
  o.pose('gateau', 0, 0, .7, { id: 'piece-montee', taille: [1.4, .8, 1.4] });
  o.pose('gateau', 0, .8, .7, { taille: [.9, .6, .9] });
  o.file('quille', 3, -1.8, 0, 1.1, .5); o.file('quille', 3, 1.8, 0, 1.1, .5);
  o.pose('statue', -4.9, 0, .6); o.pose('statue', 4.9, 0, .6);
});
