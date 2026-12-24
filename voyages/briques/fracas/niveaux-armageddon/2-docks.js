/* Armageddon 2 · Les docks en toc (reçu n° 72) */
FC.sinistre({ id: 'arm-docks', nom: 'Les docks en toc', decor: 'bazar', phrase: 'La marchandise est assurée. Par quelqu’un qui ne le sait pas encore.',
  munitions: { boule: 3, bombe: 2, braise: 3, enclume: 2, rafale: 2, scie: 2, vortex: 1 } }, function (o) {
  o.pyramide('caisse', 3, -3, 0, -1.6, .84, .8);
  o.pyramide('tonneau', 3, 3, 0, -1.6, .86, 1);
  o.pose('baril', -.9, 0, -2.2); o.pose('baril', .9, 0, -2.2); o.pose('baril', 4.9, 0, .2);
  o.pose('poudre-trainee', -.3, 0, -2.2); o.pose('poudre-trainee', .3, 0, -2.2);
  o.pose('bidon-huile', -4.9, 0, -.2); o.pose('bidon-huile', 1.7, 0, -.2); o.pose('bidon-huile', -1.6, 0, .2);
  o.pose('brasero', 0, 0, -.4);
  var p = o.pose('piano', 0, 3.4, -1.2, { id: 'piano' }); o.pendre(p, 0, 6, -1.2, 1.4);
  o.pose('petite-caisse', -4.6, 0, -2.6); o.pose('petite-caisse', -4.6, .5, -2.6); o.pose('petite-caisse', 4.6, 0, -2.6); o.pose('petite-caisse', 4.6, .5, -2.6);
  o.pose('boite-feux', -1.9, 0, -2.9); o.pose('boite-feux', 1.9, 0, -2.9);
  o.file('carton', 3, -3.2, 0, .9, .86); o.file('carton', 2, 3, 0, 1, .86);
});
