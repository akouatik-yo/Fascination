/* Armageddon 3 · Radio panique (reçu n° 73) : tout ce qui est mouillé est branché */
FC.sinistre({ id: 'arm-radio', nom: 'Radio panique', decor: 'labo', phrase: 'Au programme ce soir : de l’eau, des fils nus et aucune précaution.',
  munitions: { foudre: 3, eau: 3, boule: 3, bombe: 2, rafale: 2, scie: 1, vortex: 1 } }, function (o) {
  o.pose('bobine', -3.9, 0, -2.4, { marche: 1 }); o.pose('bobine', 3.9, 0, -2.4, { marche: 1 });
  o.pose('pile', -1.9, 0, -2.6); o.pose('pile', 1.9, 0, -2.6);
  o.pose('aquarium', 0, 0, -1.4);
  o.pose('bassine', -3, 0, .2, { contenu: { eau: .8 } }); o.pose('bassine', 3, 0, .2, { contenu: { eau: .8 } });
  o.file('ampoule', 3, -1.9, 0, -.3, .42); o.file('ampoule', 3, 1.9, 0, -.3, .42);
  [-1, 1].forEach(function (s) {
    o.pyramide('petite-caisse', 3, s * 3.3, 0, -1, .52, .5);
    o.pose('robot', s * 3.3, 1.5, -1, { id: 'robot' + (s > 0 ? 'd' : 'g') });
    o.pose('vase', s * 1.8, 0, .5); o.pose('bouteille', s * 1.4, 0, .9);
    o.pose('miroir', s * 5.2, 0, -1.2, { ry: -s * 30 });
    o.pose('boite-feux', s * 5.2, 0, .6);
  });
  var e = o.pose('enclume', 0, 3.6, -1.4, { id: 'enclume-pendue' }); o.pendre(e, 0, 5.8, -1.4, 1.6);
  o.file('domino', 5, 0, 0, .9, .55);
});
