/* Plan · La Lettre dans le sirop : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('sirop', { nom: 'La Lettre dans le sirop', famille: 'L’eau et le ciel', teinte: '#e6a4e0', scenes: [
  { id: 'lettre', nom: 'La lettre', genre: 'experience', groupe: 'Les cuves', indice: 'Une manivelle', decouverte: 'lettre' },
  { id: 'deux-lettres', nom: 'Les deux lettres', genre: 'experience', groupe: 'Les cuves', indice: 'Une seule différence', decouverte: 'deux-lettres' },
  { id: 'sillage', nom: 'L’allée de tourbillons', genre: 'experience', groupe: 'Les cuves', indice: 'Un galet dans le courant', decouverte: 'sillage' },
  { id: 'rivieres', nom: 'Les deux rivières', genre: 'experience', groupe: 'Les cuves', indice: 'Elles s’enroulent', decouverte: 'rivieres' },
  { id: 'champignons', nom: 'Les champignons d’encre', genre: 'experience', groupe: 'Les cuves', indice: 'Le lourd tombe', decouverte: 'champignons' },
  { id: 'aquarium', nom: 'L’aquarium', genre: 'atelier', groupe: 'Les cuves', indice: 'Une goutte', decouverte: 'aquarium' },
  { id: 'presse', nom: 'La presse', genre: 'atelier', groupe: 'Les cuves', indice: 'Du papier sur l’instant', decouverte: 'presse' }
] });
