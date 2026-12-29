/* Plan · Le refuge vivant : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('refuge', { nom: 'Le refuge vivant', famille: 'Le vivant', teinte: '#f2b6a0', scenes: [
  { id: 'refuge', nom: 'Le refuge', genre: 'lieu', groupe: 'Les villages', indice: 'La maison de Nouk' },
  { id: 'desert', nom: 'Le village des grès', genre: 'lieu', groupe: 'Les villages', indice: 'Là où il fait sec', decouverte: 'desert' },
  { id: 'foret', nom: 'Le village des terriers', genre: 'lieu', groupe: 'Les villages', indice: 'Sous les arbres', decouverte: 'foret' }
] });
