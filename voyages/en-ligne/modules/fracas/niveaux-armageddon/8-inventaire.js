/* Armageddon 8 · Le grand inventaire (reçu n° 80) : tout y passe */
FC.sinistre({ id: 'arm-inventaire', nom: 'Le grand inventaire', decor: 'theatre', phrase: 'Fermeture définitive. Tout doit disparaître, et pas en soldes.',
  munitions: { boule: 4, braise: 3, bombe: 3, foudre: 2, scie: 2, rafale: 2, vortex: 2 } }, function (o) {
  o.pose('aquarium', -3.2, 0, -1.6); o.pose('statue', -3.8, 1.15, -1.6); o.pose('vase', -2.6, 1.15, -1.6);
  o.pose('chaudiere', 3.6, 0, -2.4); o.pose('brasero', 1.7, 0, -2.4);
  var p = o.pose('piano', .2, 2.9, -1.8, { id: 'piano' }); o.pendre(p, .2, 5.6, -1.8, 1.4);
  o.pyramide('coupe-cristal', 4, .2, 0, -1.8, .56, .5, ['plateau-verre', .05, .5]);
  o.pose('gateau', 3.2, 0, -.4, { id: 'gateau', taille: [1.5, .6, 1.5] });
  o.pose('gateau', 3.2, .6, -.4, { taille: [.8, .5, .8] });
  o.pose('baril', -5, 0, -.3); o.pose('baril', 5.1, 0, -1.2);
  o.pose('boite-feux', -1.5, 0, -3.3); o.pose('boite-feux', .3, 0, -3.3);
  o.pose('miroir', -5.3, 0, -2); o.pose('vitre', -1.7, 0, .2, { ry: 15 });
  o.pose('table', 1.2, 0, .5, { taille: [1.6, .8, 1] }); o.pose('bocal', .75, .8, .5); o.pose('vase', 1.6, .8, .5);
  o.pose('bidon-huile', 5.2, 0, .3); o.pose('silo', -3.9, 0, .6);
  o.file('domino', 6, -1.3, 0, 1.25, .5); o.file('carton', 2, 4.4, 0, .9, .86);
  var h = o.pose('ballon-helium', -1.9, 2.4, -.6, { id: 'ballon' }); o.lien({ type: 'corde', a: h, monde: [-1.9, 0, -.6], pa: [0, -.5, 0], longueur: 2.4 });
});
