/* Plan · Les maladroits : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('maladroits', { nom: 'Les maladroits', famille: 'Jeux et histoires', teinte: '#f5a5a5', scenes: [
  { id: 'table', nom: 'La table', genre: 'lieu', groupe: 'La maison', indice: 'Huit petits sur huit pistes', decouverte: 'fratrie' },
  { id: 'atelier', nom: 'L’atelier', genre: 'atelier', groupe: 'La maison', indice: 'Là où l’on colle des pattes et des yeux', decouverte: 'atelier' },
  { id: 'salon', nom: 'Le salon', genre: 'jeu', groupe: 'La maison', indice: 'Un voyage semé d’embûches ménagères', decouverte: 'salon' },
  { id: 'cousines', nom: 'Les cousines', genre: 'experience', groupe: 'La maison', indice: 'Deux familles, le même départ', decouverte: 'cousines' },
  { id: 'cinema', nom: 'La séance', genre: 'spectacle', groupe: 'La maison', indice: 'Il suffit de regarder', decouverte: 'cinema' }
] });
