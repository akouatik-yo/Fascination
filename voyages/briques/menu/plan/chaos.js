/* Plan · Le Tisserand du chaos : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('chaos', { nom: 'Le Tisserand du chaos', famille: 'Images et sons', teinte: '#e7a0c8', scenes: [
  { id: 'deux-fils', nom: 'Les deux fils de l’orage', genre: 'experience', groupe: 'Les fils', indice: 'Partis ensemble', decouverte: 'deux-fils' },
  { id: 'voliere', nom: 'La volière', genre: 'experience', groupe: 'Les fils', indice: 'Des trajectoires en cage', decouverte: 'voliere' },
  { id: 'traversees', nom: 'Les traversées', genre: 'experience', groupe: 'Les fils', indice: 'Des points sur une feuille', decouverte: 'traversees' },
  { id: 'turing', nom: 'Deux cuves', genre: 'experience', groupe: 'La feuille', indice: 'Des taches qui s’organisent', decouverte: 'turing' },
  { id: 'tailleur', nom: 'Le tailleur', genre: 'atelier', groupe: 'Les étoffes', indice: 'Coudre ses motifs', decouverte: 'tailleur' },
  { id: 'couplage', nom: 'Le couplage', genre: 'experience', groupe: 'Les étoffes', indice: 'Le fil et l’étoffe ensemble', decouverte: 'couplage' },
  { id: 'dentelle', nom: 'La dentelle des points', genre: 'experience', groupe: 'Les étoffes', indice: 'Très fine', decouverte: 'dentelle' }
] });
