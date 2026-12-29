/* Plan · Le ferrofluide : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('ferrofluide', { nom: 'Le ferrofluide', famille: 'Le feu et la matière', teinte: '#c6cbd8', scenes: [
  { id: 'dipole', nom: 'Le dipôle', genre: 'experience', groupe: 'Les scènes', indice: 'Un plus et un moins', decouverte: 'dipole' },
  { id: 'foret', nom: 'La forêt de pointes', genre: 'experience', groupe: 'Les scènes', indice: 'Cinq aimants d’un coup', decouverte: 'foret' },
  { id: 'herisson', nom: 'Le hérisson géant', genre: 'experience', groupe: 'Les scènes', indice: 'Il pique, de loin', decouverte: 'herisson' },
  { id: 'damier', nom: 'Le damier', genre: 'experience', groupe: 'Les scènes', indice: 'Des plus, des moins, bien rangés', decouverte: 'damier' },
  { id: 'calme', nom: 'La mer calme', genre: 'lieu', groupe: 'Les scènes', indice: 'Rien ne bouge encore' },
  { id: 'pointe', nom: 'La première pointe', genre: 'experience', groupe: 'Les scènes', indice: 'Une seule suffit' },
  { id: 'couronne', nom: 'La couronne', genre: 'experience', groupe: 'Les scènes', indice: 'Sept en rond' },
  { id: 'ballet', nom: 'Le ballet', genre: 'spectacle', groupe: 'Les scènes', indice: 'Les aimants dansent seuls', decouverte: 'ballet' }
] });
