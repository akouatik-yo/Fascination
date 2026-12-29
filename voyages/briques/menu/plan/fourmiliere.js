/* Plan · La Fourmilière : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('fourmiliere', { nom: 'La Fourmilière', famille: 'Le vivant', teinte: '#d9a066', scenes: [
  { id: 'jardin', nom: 'Le jardin', genre: 'lieu', groupe: 'Les lieux', indice: 'Une goutte de sucre', decouverte: 'jardin' },
  { id: 'prairie', nom: 'La prairie', genre: 'lieu', groupe: 'Les lieux', indice: 'Un dôme d’herbe', decouverte: 'prairie' },
  { id: 'canopee', nom: 'La canopée', genre: 'lieu', groupe: 'Les lieux', indice: 'Des feuilles en voiles', decouverte: 'canopee' },
  { id: 'bivouac', nom: 'Le bivouac', genre: 'lieu', groupe: 'Les lieux', indice: 'Un nid fait de fourmis', decouverte: 'bivouac' },
  { id: 'pont', nom: 'Le double pont', genre: 'experience', groupe: 'Les lieux', indice: 'Deux chemins', decouverte: 'pont' },
  { id: 'frontiere', nom: 'La frontière', genre: 'experience', groupe: 'Les lieux', indice: 'Deux voisins', decouverte: 'frontiere' },
  { id: 'europe', nom: 'La pelouse d’Europe', genre: 'lieu', groupe: 'Les lieux', indice: 'Un grand terrain tempéré', decouverte: 'europe' },
  { id: 'tropiques', nom: 'Les tropiques', genre: 'lieu', groupe: 'Les lieux', indice: 'Un grand terrain chaud', decouverte: 'tropiques' },
  { id: 'rencontres', nom: 'Les rencontres', genre: 'experience', groupe: 'Les lieux', indice: 'Des voisins improbables', decouverte: 'rencontres' }
] });
