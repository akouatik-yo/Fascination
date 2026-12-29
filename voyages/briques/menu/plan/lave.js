/* Plan · La lampe à lave : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('lave', { nom: 'La lampe à lave', famille: 'Le feu et la matière', teinte: '#ff8a8a', scenes: [
  { id: 'lampe', nom: 'La lampe de 1973', genre: 'lieu', groupe: 'Les scènes', indice: 'Elle chauffe doucement', decouverte: 'lampe' },
  { id: 'nappe', nom: 'La nappe', genre: 'lieu', groupe: 'Les scènes', indice: 'La cire sans sa bouteille', decouverte: 'nappe' },
  { id: 'boule', nom: 'La boule', genre: 'lieu', groupe: 'Les scènes', indice: 'Un cœur chaud au milieu', decouverte: 'boule' },
  { id: 'psyche', nom: 'Psyché', genre: 'spectacle', groupe: 'Les scènes', indice: 'Ça tourne, ça se mélange', decouverte: 'psyche' }
] });
