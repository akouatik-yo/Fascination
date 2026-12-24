/* Armageddon 7 · Les tours infernales (reçu n° 79) */
FC.sinistre({ id: 'arm-tours', nom: 'Les tours infernales', decor: 'grenier', phrase: 'Trois tours, beaucoup de poudre et un architecte injoignable.',
  munitions: { boule: 4, braise: 3, bombe: 2, scie: 3, enclume: 2, rafale: 2 }, etoile3: { part: .97, tirs: 2 } }, function (o) {
  [-3.5, 0, 3.5].forEach(function (x, i) {
    var z = i === 1 ? -2.4 : -1.4, y = 0, k, etages = 3;
    for (k = 0; k < etages; k++) {
      o.pose('brique', x - .55, y, z); o.pose('brique', x + .55, y, z);
      if (k === 1) o.pose('dynamite', x, y, z, { taille: [.3, .3, .3], meche: -1 });
      y += .3;
      o.pose('planche', x, y, z, { taille: [1.9, .12, .7] }); y += .12;
    }
    o.pose(i === 1 ? 'fusee' : 'tonneau', x, y, z, { id: 'sommet' + i });
  });
  o.pose('baril', -1.75, 0, -2); o.pose('baril', 1.75, 0, -2);
  [-2.9, -2.35, -1.2, -.65, .65, 1.2, 2.35, 2.9].forEach(function (x) { o.pose('poudre-trainee', x, 0, -1.9); });
  [-1, 1].forEach(function (s) {
    o.pose('statue', s * 1.75, 0, -.5);
    o.pose('vase', s * 3.2, 0, .5);
  });
  o.pose('couronne', 0, 0, -.3, { id: 'couronne' });
  o.pose('bougie', -5, 0, .4); o.pose('bougie', 5, 0, .4);
  o.pose('bidon-huile', -4.9, 0, -.6); o.pose('bidon-huile', 4.9, 0, -.6);
});
