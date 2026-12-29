/* Plan · L’Herbier de l’infini : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('herbier', { nom: 'L’Herbier de l’infini', famille: 'Images et sons', teinte: '#8fd1a0', scenes: [
  { id: 'voyage', nom: 'Le grand voyage', genre: 'spectacle', groupe: 'Plonger', indice: 'Laisse-toi porter', decouverte: 'voyage' },
  { id: 'explorer', nom: 'Explorer', genre: 'lieu', groupe: 'Plonger', indice: 'Prends la barre', decouverte: 'explorer' },
  { id: 'julia', nom: 'La carte de Julia', genre: 'experience', groupe: 'Plonger', indice: 'Chaque point est un monde', decouverte: 'julia' },
  { id: 'fougere', nom: 'La fougère', genre: 'atelier', groupe: 'Les ateliers', indice: 'Quatre gestes', decouverte: 'fougere' },
  { id: 'flamme', nom: 'Les flammes', genre: 'atelier', groupe: 'Les ateliers', indice: 'De la lumière accumulée', decouverte: 'flamme' },
  { id: 'papier', nom: 'La papeterie', genre: 'atelier', groupe: 'Les ateliers', indice: 'Des plis', decouverte: 'papier' },
  { id: 'cyano', nom: 'La planche bleue', genre: 'atelier', groupe: 'Les ateliers', indice: 'Le soleil imprime', decouverte: 'cyano' },
  { id: 'livre', nom: 'Le livre', genre: 'atelier', groupe: 'Les ateliers', indice: 'Tes planches reliées', decouverte: 'livre' },
  { id: 'chou', nom: 'Le romanesco', genre: 'atelier', groupe: 'Les ateliers', indice: 'Un légume sans fin', decouverte: 'chou' },
  { id: 'jeux', nom: 'Les jeux', genre: 'jeu', groupe: 'Les ateliers', indice: 'Observer', decouverte: 'jeux' }
] });
