/* Plan · Paillasse & Compagnie : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('paillasse', { nom: 'Paillasse & Compagnie', famille: 'Machines et curiosités', teinte: '#8fe0d0', scenes: [
  { id: 'piece', nom: 'La pièce', genre: 'lieu', groupe: 'Les coins', indice: 'La grande salle vue d’ensemble' },
  { id: 'paillasse', nom: 'La paillasse', genre: 'lieu', groupe: 'Les coins', indice: 'Le grand plan de travail', decouverte: 'lieu-paillasse' },
  { id: 'microscopes', nom: 'Le coin des microscopes', genre: 'lieu', groupe: 'Les coins', indice: 'Pour voir très petit', decouverte: 'lieu-microscopes' },
  { id: 'console', nom: 'La console', genre: 'lieu', groupe: 'Les coins', indice: 'Des boutons et un siège qui tourne', decouverte: 'lieu-console' },
  { id: 'etuve', nom: 'L’étuve', genre: 'lieu', groupe: 'Les coins', indice: 'Il y fait bon', decouverte: 'lieu-etuve' },
  { id: 'hotte', nom: 'La hotte', genre: 'lieu', groupe: 'Les coins', indice: 'Pour ce qui sent fort', decouverte: 'lieu-hotte' },
  { id: 'cuisine', nom: 'La cuisine', genre: 'lieu', groupe: 'Les coins', indice: 'Derrière un battant', decouverte: 'lieu-cuisine' },
  { id: 'bibliotheque', nom: 'La bibliothèque', genre: 'lieu', groupe: 'Les coins', indice: 'Un livre n’est pas comme les autres', decouverte: 'lieu-bibliotheque' },
  { id: 'galerie', nom: 'La galerie', genre: 'lieu', groupe: 'Les coins', indice: 'Lève la tête', decouverte: 'lieu-galerie' },
  { id: 'repaire', nom: 'Le repaire', genre: 'experience', groupe: 'Les coins', indice: 'Derrière la bibliothèque', decouverte: 'lieu-repaire' }
] });
