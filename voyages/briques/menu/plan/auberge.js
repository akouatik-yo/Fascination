/* Plan · L’Auberge des témoins incompatibles : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('auberge', { nom: 'L’Auberge des témoins incompatibles', famille: 'Jeux et histoires', teinte: '#d9b48a', scenes: [
  { id: 'vestibule', nom: 'Le vestibule', genre: 'lieu', groupe: 'Les chambres', indice: 'L’entrée de l’auberge' },
  { id: 'voyageurs', nom: 'Les deux voyageurs', genre: 'experience', groupe: 'Les chambres', indice: 'Regarde par l’œilleton, puis ailleurs', decouverte: 'voyageurs' },
  { id: 'photographe', nom: 'Le photographe', genre: 'experience', groupe: 'Les chambres', indice: 'Fais un pas de côté', decouverte: 'photographe' },
  { id: 'escalier', nom: 'L’escalier', genre: 'experience', groupe: 'Les chambres', indice: 'Regarde-le d’un autre endroit', decouverte: 'escalier' },
  { id: 'masque', nom: 'Le masque', genre: 'experience', groupe: 'Les chambres', indice: 'Un visage de plâtre, à contourner', decouverte: 'masque' },
  { id: 'miroir', nom: 'La table aux miroirs', genre: 'experience', groupe: 'Les chambres', indice: 'Un reflet de trop', decouverte: 'miroir' },
  { id: 'oubli', nom: 'La galerie qui oublie', genre: 'experience', groupe: 'Les chambres', indice: 'Un rideau passe', decouverte: 'oubli' },
  { id: 'silhouettes', nom: 'Les silhouettes', genre: 'experience', groupe: 'Les chambres', indice: 'Treize lanternes en mouvement', decouverte: 'silhouettes' },
  { id: 'galerie', nom: 'La galerie', genre: 'lieu', groupe: 'Les chambres', indice: 'Des tableaux qui trompent les yeux', decouverte: 'g-echiquier' },
  { id: 'atelier', nom: 'Mon tour à moi', genre: 'atelier', groupe: 'Les chambres', indice: 'Là où l’on fabrique ses propres tours', decouverte: 'tour' },
  { id: 'bal', nom: 'Le bal des apparences', genre: 'spectacle', groupe: 'Les chambres', indice: 'Laisse-toi conduire depuis l’entrée', decouverte: 'bal' }
] });
