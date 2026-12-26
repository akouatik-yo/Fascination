FC.niveaux.push({
  id: 'soupe', numero: 19, nom: 'La soupe est froide', decor: 'cuisine', vue: { tangage: .22 }, mur: true,
  phrase: 'L’oncle aime sa soupe brûlante. Le feu est sous la marmite, la mèche est sous vitrine. Logique.',
  munitions: { braise: 1, boule: 1, eau: 1 },
  objets: [
    { id: 'trepied', type: 'trepied', x: 2.2, z: -1.4 },
    { id: 'feu', type: 'bucher', x: 2.2, z: -1.4, taille: [1.2, .45, 1.2] },
    { id: 'marmite', type: 'grosse-marmite', x: 2.2, y: .62, z: -1.4 },
    { id: 'ecran', type: 'butee-pierre', x: 2.2, z: -.45, taille: [2.2, .95, .3] },
    { id: 'console', type: 'console', x: -2.2, y: .9, z: -1.8 },
    { id: 'amorce', type: 'amorce', x: -2.2, y: 1.02, z: -1.8 },
    { id: 'vitre', type: 'paravent', x: -2.2, z: -.9, taille: [1.6, 2, .1] }
  ],
  liens: [{ id: 'meche', type: 'meche', a: 'amorce', b: 'feu', duree: 3 }],
  buts: [{ type: 'etat', objet: 'marmite', champ: 'temp', min: 60, texte: 'Une soupe bien chaude' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['vitre'], texte: 'La vitrine est intacte' }],
  evident: ['marmite', 'feu'],
  blagues: ['La soupe est froide. L’oncle aussi.', 'Gaspacho. Voilà. C’est un gaspacho.'],
  bravo: 'Brûlante ! L’oncle souffle dessus depuis midi.',
  solutions: [
    { nom: 'La vitrine traversée', tirs: [{ munition: 'braise', plateau: -8.7, inclinaison: 21.5, puissance: .32 }] },
    { nom: 'D’abord la vitre', tirs: [{ munition: 'boule', plateau: -10.5, inclinaison: 10.5, puissance: .55 }, { munition: 'braise', plateau: -9.8, inclinaison: 13.3, puissance: .55 }] }
  ]
});
