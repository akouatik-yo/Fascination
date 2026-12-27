FC.niveaux.push({
  id: 'robot', numero: 32, nom: 'Le robot de ménage', decor: 'labo', vue: { tangage: .4 }, mur: true,
  phrase: 'Le robot refuse de rentrer à sa station. Il a un faible pour tout ce qui brille.',
  munitions: { aimant: 2, boule: 1 },
  objets: [
    { id: 'robot', type: 'robot-menage', x: -1.2, z: -1 },
    { id: 'poteau', type: 'poteau', x: 2.2, z: -1 },
    { id: 'tapis', type: 'dalle-danger', x: .9, z: -2.4, taille: [2, .06, .6] },
    { id: 'f1', type: 'fiole', x: -2.6, z: -.6 }, { id: 'f2', type: 'fiole', x: -2, z: -2.7 }, { id: 'f3', type: 'fiole', x: .7, z: -3.4 },
    { id: 'c1', type: 'bobine', x: -5, z: -2 }, { id: 'c2', type: 'pile', x: 4.6, z: -2 }
  ],
  buts: [{ type: 'atteindre', objet: 'robot', zone: { x0: 1, x1: 3 }, tenir: .8, texte: 'Le robot à sa station' }],
  epargner: [{ objet: 'robot', de: ['tombe'] }, { objet: 'f1' }, { objet: 'f2' }, { objet: 'f3' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { sans: 'boule', texte: 'Sans un coup de boule' }],
  evident: ['robot'],
  blagues: ['Le robot ronronne. Sur place.'], bravo: 'Il est rentré. Il boude, branché.',
  solutions: [
    { nom: 'La chaîne d’aimants', tirs: [{ munition: 'aimant', plateau: .5, inclinaison: 8.3, puissance: .54 }, { munition: 'aimant', plateau: 10.1, inclinaison: 11.8, puissance: .39 }] },
    { nom: 'En deux bonds', tirs: [{ munition: 'aimant', plateau: 0, inclinaison: 8.6, puissance: .5 }, { munition: 'aimant', plateau: 8.5, inclinaison: 7.4, puissance: .5 }] }
  ]
});
