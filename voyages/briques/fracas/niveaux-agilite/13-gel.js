(function () {
  var o = [], c = [], keep = [];
  /* trois colonnes de blocs de glace coiffées de flûtes ; des stalactites pendent : coupe le fil, elles font le ménage */
  [0, 120, 240].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = Math.sin(a) * 1.55, z = -.6 - Math.cos(a) * 1.55, tx = Math.cos(a), tz = Math.sin(a);
    [-.45, .45].forEach(function (q, j) {
      var id = 'b' + k + j; o.push({ id: id, type: 'bloc-glace', x: x + tx * q, z: z + tz * q, ry: -d, taille: [.55, .8, .55] });
      o.push({ id: 'f' + k + j, type: 'coupe', x: x + tx * q, y: .8, z: z + tz * q }); c.push('f' + k + j);
    });
  });
  var l = [];
  o.push({ id: 'cro', type: 'crochet', x: 0, y: 3.6, z: -.6 }, { id: 'st', type: 'stalactite', x: 0, y: 1.6, z: -.6, taille: [.6, 1.2, .6], masse: 9 });
  l.push({ id: 'fil', type: 'corde', a: 'st', b: 'cro', pa: [0, .5, 0] });
  o.push({ id: 'vg', type: 'vase', x: 0, z: -.6 }); c.push('vg');
  FC.agiDecor(o, [['pingouin', 60], ['brique-neige', 180], ['pingouin', 300]], 2.1);
  FC.niveaux.push({
    id: 'ag-gel', nom: 'Le premier gel', decor: 'banquise', mode: 'agilite',
    phrase: 'La vaisselle est posée sur la glace. Une stalactite surveille le vase. De trop près.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 1.7 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 9 }, objets: o, liens: l,
    buts: [{ type: 'casser', objets: c, faut: 5, texte: 'Cinq pièces sur sept' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 25, texte: 'En moins de 25 secondes' }],
    blagues: ['La flûte a froid. Elle ne tombera pas.'], bravo: 'Dégel complet de la verrerie.',
    solutions: [
      { nom: 'Au dégel', tirs: [{ munition: 'boule', x: 1.05, angle: 330, inclinaison: 5.9, puissance: 0.75 }, { munition: 'boule', x: 1.06, angle: 225, inclinaison: 9.8, puissance: 0.75 }, { munition: 'boule', x: 1.46, angle: 15, inclinaison: 6.8, puissance: 0.75 }] }
    ]
  });
})();
