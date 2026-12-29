/* Plan · Égide : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('egide', { nom: 'Égide', famille: 'Le feu et la matière', teinte: '#b9a2ff', scenes: [
  { id: 'fun', nom: 'La nuit des ferrailleurs', genre: 'jeu', groupe: 'Créations', indice: 'Des jouets et la foudre', decouverte: 'ferrailleurs' },
  { id: 'ball', nom: 'La sphère captive', genre: 'experience', groupe: 'Créations', indice: 'Pose tes doigts dessus', decouverte: 'sphere' },
  { id: 'lab', nom: 'Le cabinet des arcs', genre: 'experience', groupe: 'Créations', indice: 'Deux électrodes', decouverte: 'arcs' },
  { id: 'iris', nom: 'L’iris électrique', genre: 'atelier', groupe: 'Créations', indice: 'Un kaléidoscope', decouverte: 'iris' },
  { id: 'a3-2', nom: 'Voûte de lumière', genre: 'spectacle', groupe: 'Spectacles', indice: 'Des fleurs qui montent', decouverte: 'spectacles' },
  { id: 'a6-3', nom: 'Spectre', genre: 'spectacle', groupe: 'Spectacles', indice: 'Des rosaces qui chantent' },
  { id: 'a6-4', nom: 'Prisme', genre: 'spectacle', groupe: 'Spectacles', indice: 'Des cristaux qui cognent' },
  { id: 'a6-5', nom: 'La régie libre', genre: 'jeu', groupe: 'Spectacles', indice: 'Huit touches et des secrets', decouverte: 'regie' },
  { id: 'a6-0', nom: 'La grande araignée', genre: 'spectacle', groupe: 'Orages', indice: 'Un grand orage à charger', decouverte: 'orages' },
  { id: 'a1-0', nom: 'La vallée s’éveille', genre: 'spectacle', groupe: 'Orages', indice: 'Un carnet d’orage' },
  { id: 'a0-0', nom: 'Nuit d’orage', genre: 'spectacle', groupe: 'Orages', indice: 'Une première nuit sur le lac' },
  { id: 'a3-0', nom: 'Sous la voûte', genre: 'spectacle', groupe: 'Orages', indice: 'Sous un plafond de nuages' },
  { id: 'a6-1', nom: 'La cour aux éclairs', genre: 'atelier', groupe: 'Ateliers', indice: 'Sept machines', decouverte: 'ateliers' },
  { id: 'a6-2', nom: 'Le globe 3D', genre: 'atelier', groupe: 'Ateliers', indice: 'Quatre gaz sous verre' },
  { id: 'a3-1', nom: 'La sculpture', genre: 'atelier', groupe: 'Ateliers', indice: 'Lampes, sable et onde' },
  { id: 'coulisses', nom: 'Les coulisses', genre: 'lieu', groupe: 'Coulisses', indice: 'Les brouillons, tout au bout', decouverte: 'coulisses' }
] });
