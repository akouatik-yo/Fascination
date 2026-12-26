FC.niveaux.push({
  id: 'flottille', numero: 23, nom: 'La flottille', decor: 'bain', vue: { tangage: .22 }, mur: true,
  phrase: 'Trois canards sur l’étagère. La baignoire attend. La trappe aussi.',
  munitions: { boule: 2, plume: 1 },
  objets: [
    { id: 'etagere', type: 'planche', x: -.6, y: 2.6, z: -1.4, taille: [3, .14, .9], solidite: 4000, frottement: .08 },
    { id: 'cale', type: 'cale', x: .65, y: 2.0, z: -1.4, taille: [.3, .6, .9] },
    { id: 'poteau', type: 'fil-etendoir', x: -2.3, z: -1.9, taille: [.2, 3.6, .2] },
    { id: 'k1', type: 'canard-bain', x: -1.6, y: 2.74, z: -1.4 },
    { id: 'k2', type: 'canard-bain', x: -.7, y: 2.74, z: -1.4 },
    { id: 'k3', type: 'canard-bain', x: .2, y: 2.74, z: -1.4 },
    { id: 'bain', type: 'bac-bain', x: 1.9, z: -1.4, taille: [3.4, .9, 1.8] },
    { id: 'parfum', type: 'bouteille', x: .2, z: -.2 },
    { id: 'c4', type: 'serviette', x: -4.6, z: -.6, fixe: true },
    { id: 'c5', type: 'seau', x: 4.8, z: .2 }
  ],
  liens: [{ id: 'gond', type: 'charniere', a: 'etagere', pa: [-.5, 0, 0], axe: 'z', min: -30, max: 1, frein: .15 },
    { id: 'clou', type: 'soudure', a: 'cale', resistance: 7 }],
  buts: [{ type: 'atteindre', objets: ['k1', 'k2', 'k3'], faut: 3, dans: 'bain', tenir: .8, texte: 'Les trois canards au bain' }],
  epargner: [{ objet: 'parfum' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['parfum'], texte: 'Le parfum sent encore bon' }],
  evident: ['k1', 'k2', 'k3'],
  blagues: ['Un canard est resté sec. Il est le chef.'], bravo: 'Toute la flotte est à flot.',
  solutions: [
    { nom: 'La trappe', tirs: [{ munition: 'boule', plateau: 3, inclinaison: 19.1, puissance: .6 }] }
  ]
});
