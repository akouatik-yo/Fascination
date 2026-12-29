/* Plan · Nimbus : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('nimbus', { nom: 'Nimbus', famille: 'L’eau et le ciel', teinte: '#a8d4ff', scenes: [
  { id: 'dream', nom: 'Le bestiaire du vent', genre: 'jeu', groupe: 'Les ciels', indice: 'Des bêtes dans les nuages', decouverte: 'dream' },
  { id: 'bow', nom: 'Après la pluie', genre: 'lieu', groupe: 'Les ciels', indice: 'Deux arcs', decouverte: 'bow' },
  { id: 'aurora', nom: 'Les aurores', genre: 'lieu', groupe: 'Les ciels', indice: 'Tout en haut de la carte', decouverte: 'aurora' },
  { id: 'meteors', nom: 'La nuit des Perséides', genre: 'lieu', groupe: 'Les ciels', indice: 'Fais un vœu', decouverte: 'meteors' },
  { id: 'eclipse', nom: 'Une éclipse', genre: 'experience', groupe: 'Les ciels', indice: 'La prochaine est déjà calculée', decouverte: 'eclipse' },
  { id: 'polar_song', nom: 'Les harpes du Nord', genre: 'spectacle', groupe: 'Les nuits', indice: 'Des cordes de lumière', decouverte: 'harpes' },
  { id: 'medusa', nom: 'La marée des méduses', genre: 'spectacle', groupe: 'Les nuits', indice: 'Elles montent de la mer', decouverte: 'meduses' },
  { id: 'orchard', nom: 'Le verger des fées', genre: 'spectacle', groupe: 'Les nuits', indice: 'Des arbres qui s’allument', decouverte: 'verger' },
  { id: 'genesis', nom: 'Naissance d’un géant', genre: 'spectacle', groupe: 'Les nuits', indice: 'Un nuage qui grandit', decouverte: 'geant' },
  { id: 'crystal', nom: 'Le palais de givre', genre: 'spectacle', groupe: 'Les nuits', indice: 'Des prismes qui tournent', decouverte: 'givre' },
  { id: 'farfadets', nom: 'L’orage lointain', genre: 'spectacle', groupe: 'Les nuits', indice: 'Très loin, sur la mer', decouverte: 'loin' },
  { id: 'fun', nom: 'La nuit des ferrailleurs', genre: 'jeu', groupe: 'La foudre', indice: 'Neuf jouets, un éclair', decouverte: 'fun' },
  { id: 'ball', nom: 'La sphère captive', genre: 'experience', groupe: 'La foudre', indice: 'Le plasma suit les doigts', decouverte: 'ball' },
  { id: 'lab', nom: 'Le cabinet des arcs', genre: 'experience', groupe: 'La foudre', indice: 'Deux électrodes', decouverte: 'lab' },
  { id: 'iris', nom: 'L’iris électrique', genre: 'atelier', groupe: 'La foudre', indice: 'Écarte deux doigts', decouverte: 'iris' }
] });
