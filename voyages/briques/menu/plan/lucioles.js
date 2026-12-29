/* Plan · Les lucioles : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('lucioles', { nom: 'Les lucioles', famille: 'Le vivant', teinte: '#d6f27a', scenes: [
  { id: 'vallee', nom: 'La vallée', genre: 'lieu', groupe: 'Les nuits', indice: 'La première nuit', decouverte: 'vallee' },
  { id: 'arbre', nom: 'L’arbre-phare', genre: 'lieu', groupe: 'Les nuits', indice: 'Au bord de l’eau', decouverte: 'arbre' },
  { id: 'chemin', nom: 'Le chemin', genre: 'lieu', groupe: 'Les nuits', indice: 'Une lueur dans l’herbe', decouverte: 'chemin' }
] });
