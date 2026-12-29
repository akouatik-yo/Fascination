/* Plan · Le feu : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('feu', { nom: 'Le feu', famille: 'Le feu et la matière', teinte: '#ff9a5c', scenes: [
  { id: 'foyer', nom: 'Le foyer', genre: 'lieu', groupe: 'Les scènes', indice: 'Les bûches et la pierre', decouverte: 'foyer' },
  { id: 'front', nom: 'Le feu dans l’herbe', genre: 'lieu', groupe: 'Les scènes', indice: 'Il court, la nuit', decouverte: 'front' },
  { id: 'boule', nom: 'La boule de feu', genre: 'lieu', groupe: 'Les scènes', indice: 'Sur fond noir', decouverte: 'boule' }
] });
