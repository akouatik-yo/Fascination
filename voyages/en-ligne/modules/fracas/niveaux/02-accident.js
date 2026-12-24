FC.niveaux.push({
  id: 'accident', numero: 2, nom: 'Un accident', decor: 'salon', vue: { tangage: .2 }, mur: true,
  phrase: 'Ce vase est affreux. Il faut qu’il tombe. Mais il faut que ça ait l’air d’un accident.',
  munitions: { boule: 2, mousse: 1 },
  objets: [
    { id: 'cheminee', type: 'cheminee', x: 3, z: -2.2 },
    { id: 'chapeau', type: 'carton-chapeau', x: 4.48, z: -2.2, sur: 'cheminee' },
    { id: 'vase', type: 'vase-affreux', x: 4.66, z: -2.2, sur: 'chapeau' },
    { id: 'coucou', type: 'coucou', x: 1.95, z: -2.2, sur: 'cheminee' },
    { id: 'oiseau', type: 'oiseau-coucou', x: 2.1, y: 3.1, z: -2.2 },
    { id: 'v1', type: 'coupe', x: 2.75, z: -2.5, sur: 'cheminee', taille: [.32, .42, .32] },
    { id: 'v2', type: 'coupe', x: 2.75, z: -1.9, sur: 'cheminee', taille: [.32, .42, .32] },
    { id: 'v3', type: 'coupe', x: 3.3, z: -2.5, sur: 'cheminee', taille: [.32, .42, .32] },
    { id: 'v4', type: 'coupe', x: 3.3, z: -1.9, sur: 'cheminee', taille: [.32, .42, .32] },
    { id: 'rail', type: 'etagere-rail', x: 2.5, y: 4.35, z: -2.2, rz: -6 },
    { id: 'globe', type: 'globe', x: 1.44, y: 4.74, z: -2.2 },
    { id: 'serre', type: 'serre-livres', x: 2.06, y: 4.77, z: -2.2, rz: -6 },
    { id: 'console', type: 'console', x: 5.5, y: 4.1, z: -2.3 },
    { id: 'carafe', type: 'carafe', x: 5.42, z: -2.3, sur: 'console' },
    { id: 'portrait', type: 'portrait', x: -3, y: 2.2, z: -3.9 }
  ],
  liens: [{ id: 'clou', type: 'soudure', a: 'portrait', resistance: 9 },
    { type: 'commande', a: 'coucou', b: 'oiseau' }],
  buts: [{ type: 'casser', objet: 'vase', texte: 'Casse le vase affreux' }],
  epargner: [{ objet: 'vase', sansToucher: true, temoin: 'portrait', de: [] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['v1', 'v2', 'v3', 'v4'], texte: 'Les petits verres sont intacts' }],
  evident: ['vase', 'chapeau', 'cheminee'],
  echecs: { vu: 'Tante Odette a tout vu.', munitions: 'Le vase est toujours là. Il a l’air content.' },
  blagues: ['« Un accident », dit-elle. En te tendant le balai.', 'Le vase est toujours là. Il a l’air content.'],
  bravo: '« Oh, comme c’est dommage », dit tout le monde, trop vite.',
  solutions: [
    { nom: 'Midi pile', tirs: [{ munition: 'boule', plateau: 8.7, inclinaison: 23.6, puissance: .6 }] },
    { nom: 'La géographie', tirs: [{ munition: 'boule', plateau: 9.2, inclinaison: 35, puissance: .7 }] },
    { nom: 'L’infiltration', tirs: [{ munition: 'boule', plateau: 22.6, inclinaison: 32.2, puissance: .67 }] },
    { nom: 'Pas vu, pas pris', tirs: [{ munition: 'mousse', plateau: -11.4, inclinaison: 27, puissance: .6 }, { munition: 'boule', plateau: 19.9, inclinaison: 24.6, puissance: .6 }] }
  ]
});
