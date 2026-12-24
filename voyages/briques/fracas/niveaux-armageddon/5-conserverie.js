/* Armageddon 5 · La conserverie (reçu n° 77) : les chaudières crachent leurs geysers */
FC.sinistre({ id: 'arm-conserves', nom: 'La conserverie', decor: 'cuisine', phrase: 'La chaudière est vérifiée tous les cent ans. Il en reste onze.',
  munitions: { braise: 3, boule: 3, bombe: 2, huile: 2, enclume: 2, scie: 2, rafale: 2, vortex: 1 } }, function (o) {
  o.pose('bucher', -3.4, 0, -2.2); o.pose('bucher', 0, 0, -2.2); o.pose('bucher', 3.4, 0, -2.2);
  o.pose('chaudiere', -3.4, .5, -2.2, { solidite: 60 }); o.pose('bouilloire', 0, .5, -2.2); o.pose('chaudiere', 3.4, .5, -2.2, { solidite: 60 });
  [-1, 1].forEach(function (s) {
    o.pyramide('seau', 3, s * 4.4, 0, -.4, .74, .7);
    o.pose('marmite', s * 2.5, 0, -.6); o.pose('bocal', s * 2.5, .7, -.6);
    o.pose('table', s * 1, 0, .2, { taille: [1.5, .8, 1] }); o.pose('bocal', s * 1 - .38, .8, .2); o.pose('vase', s * 1 + .4, .8, .2);
    o.pose('bidon-huile', s * 5.3, 0, -2.4);
    o.pose('boite-feux', s * 1.7, 0, -3.2);
  });
  var c = o.pose('cloche', 0, 3, -.8, { id: 'cloche-midi' }); o.pendre(c, 0, 5.4, -.8, 1.6);
  o.file('quille', 5, 0, 0, 1.3, .5);
});
