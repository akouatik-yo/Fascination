/* Plan · Le Mycélium : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('mycelium', { nom: 'Le Mycélium', famille: 'Le vivant', teinte: '#b4e6a0', scenes: [
  { id: 'colonisation', nom: 'La colonisation', genre: 'experience', groupe: 'Les lieux', indice: 'L’écran prend le frais', decouverte: 'colonisation' },
  { id: 'combat', nom: 'Le combat', genre: 'experience', groupe: 'Les lieux', indice: 'Quatre champignons, une place', decouverte: 'combat' },
  { id: 'prairie', nom: 'Les ronds de sorcières', genre: 'lieu', groupe: 'Les lieux', indice: 'Des cercles dans l’herbe', decouverte: 'prairie' },
  { id: 'foret', nom: 'La forêt souterraine', genre: 'lieu', groupe: 'Les lieux', indice: 'Des arbres qui s’entraident', decouverte: 'foret' },
  { id: 'souche', nom: 'La souche', genre: 'lieu', groupe: 'Les lieux', indice: 'Du bois dessiné de traits noirs', decouverte: 'souche' },
  { id: 'reverie', nom: 'La rêverie', genre: 'spectacle', groupe: 'Les lieux', indice: 'Une clairière la nuit', decouverte: 'reverie' }
] });
