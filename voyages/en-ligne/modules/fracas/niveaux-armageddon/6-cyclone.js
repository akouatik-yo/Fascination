/* Armageddon 6 · Les yeux du cyclone (reçu n° 76, la ronde) */
FC.sinistre({ id: 'arm-cyclone', nom: 'Les yeux du cyclone', decor: 'foire', phrase: 'La fête foraine attendait un courant d’air. Elle aura mieux.',
  munitions: { souffle: 3, foudre: 2, braise: 3, boule: 3, scie: 2, rafale: 2, vortex: 1 } }, function (o) {
  o.pose('brasero', 0, 0, -1.4);
  o.pose('montgolfiere', 0, 1.6, -1.4, { id: 'montgolfiere' });
  o.lien({ type: 'corde', a: 'montgolfiere', monde: [-1.6, 0, -1.4], pa: [-.4, -.3, 0], longueur: 2.6 }); o.lien({ type: 'corde', a: 'montgolfiere', monde: [1.6, 0, -1.4], pa: [.4, -.3, 0], longueur: 2.6 });
  for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 + .31; o.pose('quille', +(Math.cos(a) * 2.25).toFixed(2), 0, +(-1.4 + Math.sin(a) * 1.9).toFixed(2)); }
  [-1, 1].forEach(function (s) {
    o.pose('ventilateur', s * 4.7, 0, -.5, { ry: -s * 70, id: 'vent' + (s > 0 ? 'd' : 'g') });   // une décharge le met en route
    [0, 1, 2].forEach(function (k) { var b = o.pose('ballon-helium', s * (2.6 + k * .75), 2 + k * .35, -2.4 + k * .5, { id: 'ballon' + (s > 0 ? 'd' : 'g') + k }); o.lien({ type: 'corde', a: b, monde: [s * (2.6 + k * .75), 0, -2.4 + k * .5], pa: [0, -.5, 0], longueur: 2 + k * .35 }); });
    o.pyramide('petite-caisse', 3, s * 3.3, 0, -.1, .52, .5); o.pose('vase', s * 3.3, 1.5, -.1);
    o.pose('baril', s * 5.4, 0, -2.2); o.pose('boite-feux', s * 2.1, 0, -3.1);
  });
});
