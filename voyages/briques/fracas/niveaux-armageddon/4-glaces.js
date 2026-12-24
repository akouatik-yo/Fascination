/* Armageddon 4 · Le palais des glaces (reçu n° 74) */
FC.sinistre({ id: 'arm-glaces', nom: 'Le palais des glaces', decor: 'banquise', phrase: 'Un palais bâti en trois mois. Il tiendra bien trois tirs.',
  munitions: { braise: 3, neige: 2, boule: 3, bombe: 2, enclume: 2, rafale: 2, vortex: 1 } }, function (o) {
  [-3.4, 3.4].forEach(function (x) {
    o.tour(x, 0, -2, ['bloc-glace', 'bloc-glace', 'bloc-glace'], [.9, .9, .9]); o.pose('coupe-cristal', x, 2.7, -2);
    o.tour(x + (x < 0 ? 1.1 : -1.1), 0, -2, ['bloc-glace', 'bloc-glace'], [.9, .9]);
  });
  o.file('bloc-glace', 3, 0, 0, -2.6, .95); o.file('bloc-glace', 2, 0, .9, -2.6, .95); o.pose('couronne', 0, 1.8, -2.6, { id: 'couronne' });
  o.pose('statue', -1, 0, -1); o.pose('statue', 1, 0, -1);
  o.pose('brasero', -5.2, 0, -.2); o.pose('brasero', 5.2, 0, -.2);
  o.pose('bidon-huile', -4.3, 0, .5); o.pose('bidon-huile', 4.3, 0, .5);
  o.pose('bonhomme-neige', -2.2, 0, .3); o.pose('bonhomme-neige', 2.2, 0, .3); o.pose('bonhomme-neige', 0, 0, -.1);
  var l = o.pose('bloc-glace', 0, 3.2, -1.6, { id: 'iceberg', taille: [1.4, 1.1, 1.1] }); o.pendre(l, 0, 5.8, -1.6, 1.5);
  o.file('quille', 4, -2.6, 0, 1.3, .45); o.file('quille', 4, 2.6, 0, 1.3, .45);
  o.pose('pingouin', -1, 0, 1.2, { id: 'pingouin' }); o.pose('pingouin', 1, 0, 1.2, { id: 'pingouine' });
});
