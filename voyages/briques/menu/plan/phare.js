/* Plan · Le phare aux trois ombres : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('phare', { nom: 'Le phare aux trois ombres', famille: 'Jeux et histoires', teinte: '#ffd98a', scenes: [
  { id: 'mer', nom: 'La mer', genre: 'lieu', groupe: 'Le phare', indice: 'Le voilier suit ta lumière', decouverte: 'barre' },
  { id: 'lanterne', nom: 'La chambre des ombres', genre: 'lieu', groupe: 'Le phare', indice: 'Monte voir', decouverte: 'lanterne' }
] });
