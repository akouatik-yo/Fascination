/* Plan · L’Aquarium des lois minuscules : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('lois', { nom: 'L’Aquarium des lois minuscules', famille: 'Le vivant', teinte: '#9fe0b0', scenes: [
  { id: 'menagerie', nom: 'La ménagerie', genre: 'experience', groupe: 'Les aquariums', indice: 'Des bêtes rondes', decouverte: 'menagerie' },
  { id: 'jardin', nom: 'Le jardin', genre: 'experience', groupe: 'Les aquariums', indice: 'Des motifs qui poussent', decouverte: 'jardin' },
  { id: 'damier', nom: 'Le damier', genre: 'experience', groupe: 'Les aquariums', indice: 'Des circuits de cuivre', decouverte: 'damier' },
  { id: 'destins', nom: 'Deux destins', genre: 'experience', groupe: 'Les aquariums', indice: 'Une seule cellule de différence', decouverte: 'destins' }
] });
