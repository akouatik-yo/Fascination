/* Plan · Le grand livre des trouvailles : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('cherche', { nom: 'Le grand livre des trouvailles', famille: 'Jeux et histoires', teinte: '#f0c27a', scenes: [
  { id: 'livre', nom: 'Le grand livre', genre: 'jeu', groupe: 'Le livre', indice: 'Tous les tableaux sont là' },
  { id: 'chateau', nom: 'Le château, un jour de fête', genre: 'jeu', groupe: 'Les six grands', indice: 'Un jour de fête', decouverte: 'chateau', succes: true },
  { id: 'fourmis', nom: 'Le chantier de la fourmilière', genre: 'jeu', groupe: 'Les six grands', indice: 'Des galeries sous terre', decouverte: 'fourmis', succes: true },
  { id: 'gare', nom: 'La gare des grands départs', genre: 'jeu', groupe: 'Les six grands', indice: 'Des valises partout', decouverte: 'gare', succes: true },
  { id: 'gt-boutique', nom: 'La boutique vue en coupe', genre: 'jeu', groupe: 'Les six grands', indice: 'Une maison vue en tranche', decouverte: 'gt-boutique', succes: true },
  { id: 'mer', nom: 'La grande ville sous la mer', genre: 'jeu', groupe: 'Les six grands', indice: 'Tout au fond de l’eau', decouverte: 'mer', succes: true },
  { id: 'noel', nom: 'Le marché de Noël', genre: 'jeu', groupe: 'Les six grands', indice: 'Des lumières en hiver', decouverte: 'noel', succes: true }
] });
