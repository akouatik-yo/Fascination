/* Plan · La Cathédrale de poche : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('kaleidoscope', { nom: 'La Cathédrale de poche', famille: 'Images et sons', teinte: '#c79bff', scenes: [
  { id: 'eclats', nom: 'Le verre coulé', genre: 'atelier', groupe: 'La verrerie', indice: 'Des éclats', decouverte: 'eclats' },
  { id: 'perles', nom: 'Les perles', genre: 'atelier', groupe: 'La verrerie', indice: 'Des billes et des cabochons', decouverte: 'perles' },
  { id: 'huile', nom: 'L’huile', genre: 'atelier', groupe: 'La verrerie', indice: 'Des gouttes lentes', decouverte: 'huile' },
  { id: 'doreur', nom: 'Le doreur', genre: 'atelier', groupe: 'La verrerie', indice: 'Feuille et métal', decouverte: 'doreur' },
  { id: 'phosphore', nom: 'Le phosphore', genre: 'atelier', groupe: 'La verrerie', indice: 'Cela luit', decouverte: 'phosphore' },
  { id: 'nef', nom: 'La nef', genre: 'lieu', groupe: 'Les espaces', indice: 'Recule', decouverte: 'nef' },
  { id: 'lanterne', nom: 'La lanterne', genre: 'lieu', groupe: 'Les espaces', indice: 'Une lumière portée', decouverte: 'lanterne' },
  { id: 'nuit', nom: 'La nuit des verriers', genre: 'spectacle', groupe: 'Les espaces', indice: 'Un spectacle en cinq temps', decouverte: 'nuit' },
  { id: 'bain', nom: 'Le bain marbré', genre: 'atelier', groupe: 'Les espaces', indice: 'Des encres qui flottent', decouverte: 'bain' },
  { id: 'neon', nom: 'Le néon', genre: 'lieu', groupe: 'Les espaces', indice: 'Électrique', decouverte: 'neon' },
  { id: 'orgue', nom: 'L’orgue', genre: 'jeu', groupe: 'Les espaces', indice: 'Les couleurs ont des notes', decouverte: 'orgue' }
] });
