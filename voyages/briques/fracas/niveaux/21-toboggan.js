FC.niveaux.push({
  id: 'bonde', numero: 21, nom: 'Le grand toboggan', decor: 'bain', vue: { tangage: .22 }, mur: true,
  phrase: 'Le savon prend son bain. Il n’est pas encore au courant. Les flacons de parfum non plus.',
  munitions: { boule: 2, mousse: 1 },
  objets: [
    { id: 'pied', type: 'pilier-brique', x: -3.6, z: -1, taille: [.3, 1.6, 1] },
    { id: 'pente', type: 'pente-bain', x: -2.5, y: 1.7, z: -1, rz: -16 },
    { id: 'butoir', type: 'cale', x: -1.7, y: 1.58, z: -1, rz: -16, taille: [.24, .75, .9] },
    { id: 'savon', type: 'gros-savon', x: -2.6, y: 2.02, z: -1, rz: -16 },
    { id: 'vitre', type: 'paravent', x: -1.7, z: -.1, taille: [1.1, 1.3, .1] },
    { id: 'bain', type: 'bac-bain', x: 0.4, z: -1 },
    { id: 'parfum', type: 'bouteille', x: -0.4, z: .4 },
    { id: 'p2', type: 'bouteille', x: -4.6, z: -.6 },
    { id: 'c1', type: 'canard-bain', x: 4.4, z: -1.6, fixe: true },
    { id: 'c2', type: 'seau', x: -5, z: -2.6 },
    { id: 'c3', type: 'serviette', x: 4.2, z: .1, fixe: true }
  ],
  liens: [{ id: 'clou', type: 'soudure', a: 'butoir', b: 'pente', resistance: 14 }],
  buts: [{ type: 'atteindre', objet: 'savon', dans: 'bain', tenir: .8, texte: 'Le savon à la baignoire' }],
  epargner: [{ objet: 'parfum' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['p2'], texte: 'L’autre flacon aussi' }],
  evident: ['savon'],
  blagues: ['Le savon reste sec. Il jubile.'], bravo: 'Plouf. Il mousse déjà d’indignation.',
  solutions: [
    { nom: 'La cale sautée', tirs: [{ munition: 'boule', plateau: -8.1, inclinaison: 13.1, puissance: .85 }] }
  ]
});
