/* Plan · La Maison Patatras : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('patatras', { nom: 'La Maison Patatras', famille: 'Jeux et histoires', teinte: '#ff9f6e', scenes: [
  { id: 'maison', nom: 'La maison en coupe', genre: 'lieu', groupe: 'La maison', indice: 'Toutes les pièces d’un coup' },
  { id: 'placard', nom: 'Derrière la porte', genre: 'spectacle', groupe: 'La maison', indice: 'Près de la sortie', decouverte: 'placard' },
  { id: 'cuisine', nom: 'La Tartine', genre: 'spectacle', groupe: 'La maison', indice: 'Dans la cuisine', decouverte: 'cuisine' },
  { id: 'bonne-nuit', nom: 'Bonne nuit', genre: 'spectacle', groupe: 'La maison', indice: 'Près de la porte d’entrée', decouverte: 'bonne-nuit' },
  { id: 'presque', nom: 'Presque', genre: 'spectacle', groupe: 'La maison', indice: 'Au salon', decouverte: 'presque' },
  { id: 'chapitre-deux', nom: 'Chapitre deux', genre: 'spectacle', groupe: 'La maison', indice: 'Dans la bibliothèque', decouverte: 'chapitre-deux' },
  { id: 'bulle', nom: 'Une bulle', genre: 'spectacle', groupe: 'La maison', indice: 'Dans la salle de bains', decouverte: 'bulle' },
  { id: 'debout', nom: 'Debout !', genre: 'spectacle', groupe: 'La maison', indice: 'Dans la chambre', decouverte: 'debout' },
  { id: 'promenade', nom: 'La Promenade', genre: 'spectacle', groupe: 'La maison', indice: 'Au grenier', decouverte: 'promenade' },
  { id: 'clair-de-lune', nom: 'Clair de lune', genre: 'spectacle', groupe: 'La maison', indice: 'À l’observatoire', decouverte: 'clair-de-lune' },
  { id: 'marguerite', nom: 'La Marguerite', genre: 'spectacle', groupe: 'La maison', indice: 'Dans la serre', decouverte: 'marguerite' },
  { id: 'chaussette', nom: 'La Chaussette', genre: 'spectacle', groupe: 'La maison', indice: 'À la cave', decouverte: 'chaussette' },
  { id: 'souris', nom: 'La Souris', genre: 'spectacle', groupe: 'La maison', indice: 'Dans la cabane', decouverte: 'souris' },
  { id: 'atelier', nom: 'L’atelier', genre: 'atelier', groupe: 'L’atelier', indice: 'Fabrique ta propre machine', decouverte: 'gardee' }
] });
