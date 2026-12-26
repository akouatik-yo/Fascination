(function () {
  var c = [], o = [], i;
  /* deux rangées de flûtes en équerre : on tourne pour enfiler une rangée d'une seule boule */
  [-.9, .9].forEach(function (x, k) { o.push({ id: 'ca' + k, type: 'caisse', x: x, z: -1.6 }); });
  o.push({ id: 'pl', type: 'planche', x: 0, y: .8, z: -1.6, taille: [2.8, .12, .6] });
  for (i = 0; i < 4; i++) { o.push({ id: 'f' + i, type: 'coupe', x: -.95 + .62 * i, y: .92, z: -1.6 }); c.push('f' + i); }
  [-.6, 1].forEach(function (z, k) { o.push({ id: 'cb' + k, type: 'petite-caisse', x: 1.45, z: z }); });
  o.push({ id: 'pm', type: 'planche', x: 1.45, y: .5, z: .2, ry: 90, taille: [2.1, .12, .55] });
  for (i = 0; i < 3; i++) { o.push({ id: 'g' + i, type: 'coupe', x: 1.45, y: .62, z: -.4 + .6 * i }); c.push('g' + i); }
  /* deuxième idée : une flûte emportée par deux ballons, retenue par un fil ; on crève, elle tombe */
  o.push({ id: 'poids', type: 'petite-caisse', x: -1.5, z: .2, masse: 3 });
  o.push({ id: 'bal', type: 'ballonnet', x: -1.5, y: 1.9, z: .2 });
  o.push({ id: 'h', type: 'coupe', x: -1.5, y: 1.25, z: .2 }); c.push('h');
  FC.agiDecor(o, [['nain', 320], ['canard', 40], ['gateau', 180, { taille: [.8, .55, .8] }]], 2.1);
  FC.niveaux.push({
    id: 'ag-rangee', nom: 'La rangée de flûtes', decor: 'fete', mode: 'agilite',
    phrase: 'Deux rangées de flûtes. Une boule bien enfilée en emporte plusieurs.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 1.6 }, visee: { inclinaison: 6, puissance: .75 },
    munitions: { boule: 7 }, objets: o, liens: [{ id: 'fil', type: 'corde', a: 'h', b: 'bal', pa: [0, .5, 0], pb: [0, -.5, 0], longueur: .15 }, { id: 'attache', type: 'corde', a: 'h', b: 'poids', pa: [0, -.5, 0], pb: [0, .5, 0], longueur: .75 }],
    buts: [{ type: 'casser', objets: c, texte: 'Casse les huit flûtes' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 25, texte: 'En moins de 25 secondes' }],
    blagues: ['Il en reste une. Elle te porte un toast.', 'Le traiteur est soulagé.'], bravo: 'Santé ! Enfin, par terre.',
    solutions: [
      { nom: 'Les enfilades', tirs: [{ munition: 'boule', x: 1.45, angle: 0, inclinaison: 4.3, puissance: .75 }, { munition: 'boule', x: -1, angle: 90, inclinaison: 6.6, puissance: .75 }, { munition: 'boule', x: -1.5, angle: 0, inclinaison: 10.1, puissance: .75 }] }
    ]
  });
})();
