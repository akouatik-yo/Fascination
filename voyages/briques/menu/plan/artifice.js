/* Plan · Les feux d’artifice : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('artifice', { nom: 'Les feux d’artifice', famille: 'Le feu et la matière', teinte: '#ffb86b', scenes: [
  { id: 'spectacle', nom: 'Le spectacle sur l’étang', genre: 'spectacle', groupe: 'Sur l’étang', indice: 'Regarde le ciel jusqu’au bout', decouverte: 'final' },
  { id: 'magasin', nom: 'Le magasin', genre: 'lieu', groupe: 'Les lieux', indice: 'Toutes les pièces sont rangées là', decouverte: 'magasin' },
  { id: 'bac', nom: 'Le bac à sable', genre: 'atelier', groupe: 'Les lieux', indice: 'Une plage pour installer soi-même', decouverte: 'bac' },
  { id: 'compositeur', nom: 'Le compositeur', genre: 'atelier', groupe: 'Les lieux', indice: 'Écrire son spectacle', decouverte: 'compositeur' },
  { id: 'regie', nom: 'La régie', genre: 'jeu', groupe: 'Les lieux', indice: 'Des gros boutons partout', decouverte: 'regie' }
] });
