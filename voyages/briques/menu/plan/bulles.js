/* Plan · La peau du ciel : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('bulles', { nom: 'La peau du ciel', famille: 'L’eau et le ciel', teinte: '#bfe3ff', scenes: [
  { id: 'etabli', nom: 'L’établi', genre: 'lieu', groupe: 'Les lieux', indice: 'Là où tout commence' },
  { id: 'bulle', nom: 'La grande bulle', genre: 'lieu', groupe: 'Les lieux', indice: 'Une fenêtre et du savon', decouverte: 'bulle' },
  { id: 'ville', nom: 'La ville', genre: 'lieu', groupe: 'Les lieux', indice: 'À l’établi, cherche les toits', decouverte: 'ville' },
  { id: 'gel', nom: 'Le givre', genre: 'lieu', groupe: 'Les lieux', indice: 'Il fait froid', decouverte: 'gel' },
  { id: 'geantes', nom: 'Les bulles géantes', genre: 'lieu', groupe: 'Les lieux', indice: 'Deux baguettes et une ficelle', decouverte: 'geantes' },
  { id: 'sculptures', nom: 'Les sculptures de savon', genre: 'atelier', groupe: 'Les lieux', indice: 'Des cadres à tremper', decouverte: 'sculptures' },
  { id: 'defouloir', nom: 'Le défouloir', genre: 'jeu', groupe: 'Les lieux', indice: 'Plop plop plop', decouverte: 'defouloir' }
] });
