/* Plan · Lumière : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('lumiere', { nom: 'Lumière', famille: 'Images et sons', teinte: '#ffe08a', scenes: [
  { id: 'atelier', nom: 'L’atelier', genre: 'atelier', groupe: 'Les postes', indice: 'Là où l’on règle les appareils' },
  { id: 'console', nom: 'La console', genre: 'atelier', groupe: 'Les postes', indice: 'Des curseurs sous la main', decouverte: 'console' },
  { id: 'score', nom: 'La conduite', genre: 'atelier', groupe: 'Les postes', indice: 'Un spectacle, ligne par ligne', decouverte: 'conduite' },
  { id: 'laser', nom: 'L’atelier laser', genre: 'atelier', groupe: 'Les postes', indice: 'Des motifs de lumière fine', decouverte: 'laser' },
  { id: 'catalogue', nom: 'Le catalogue des projecteurs', genre: 'lieu', groupe: 'Les postes', indice: 'Chaque appareil a sa fiche', decouverte: 'catalogue' },
  { id: 'spectacles', nom: 'Les spectacles', genre: 'spectacle', groupe: 'Les postes', indice: 'Assieds-toi dans la salle', decouverte: 'spectacles' }
] });
