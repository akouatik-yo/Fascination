/* Plan · Le Blob : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('blob', { nom: 'Le Blob', famille: 'Le vivant', teinte: '#f2d94e', scenes: [
  { id: 'nourrir', nom: 'Le blob à nourrir', genre: 'experience', groupe: 'La bête', indice: 'Une seule cellule, gros appétit', decouverte: 'nourrir' },
  { id: 'labyrinthe', nom: 'Le labyrinthe', genre: 'experience', groupe: 'La bête', indice: 'Deux repas, un dédale', decouverte: 'labyrinthe' },
  { id: 'rails', nom: 'Les chemins de fer', genre: 'experience', groupe: 'La bête', indice: 'Des villes en flocons d’avoine', decouverte: 'rails' },
  { id: 'saint-flocon', nom: 'Panique à Saint-Flocon', genre: 'jeu', groupe: 'La bête', indice: 'Il est arrivé par le train', decouverte: 'saint-flocon' },
  { id: 'cinema', nom: 'Le cinéma de Saint-Flocon', genre: 'spectacle', groupe: 'La bête', indice: 'La séance du soir, quand tout est fini', decouverte: 'b-cinema', ferme: () => !(window.BL && window.BL.rejouerSeance) }
] });
