/* Plan · La Murmuration : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('murmuration', { nom: 'La Murmuration', famille: 'Le vivant', teinte: '#9ec7ff', scenes: [
  { id: 'marais', nom: 'Le marais', genre: 'lieu', groupe: 'Les lieux', indice: 'Le soir, au dortoir', decouverte: 'marais' },
  { id: 'plage', nom: 'La plage', genre: 'lieu', groupe: 'Les lieux', indice: 'Au-dessus de l’estran', decouverte: 'plage' },
  { id: 'verger', nom: 'Le verger de juin', genre: 'lieu', groupe: 'Les lieux', indice: 'La saison des cerises', decouverte: 'verger' },
  { id: 'pre', nom: 'Le pré d’automne', genre: 'lieu', groupe: 'Les lieux', indice: 'Ils marchent dans l’herbe', decouverte: 'pre' }
] });
