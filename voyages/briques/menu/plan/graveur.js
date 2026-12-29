/* Plan · Le Graveur à deux mains : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('graveur', { nom: 'Le Graveur à deux mains', famille: 'Images et sons', teinte: '#d8b48c', scenes: [
  { id: 'pendules', nom: 'L’harmonographe', genre: 'atelier', groupe: 'Les machines', indice: 'Trois pendules', decouverte: 'pendules' },
  { id: 'compas', nom: 'Le compas à roues', genre: 'atelier', groupe: 'Les machines', indice: 'Des dents et des cercles', decouverte: 'compas' },
  { id: 'fils', nom: 'La table aux deux fils', genre: 'atelier', groupe: 'Les machines', indice: 'Deux poignées', decouverte: 'fils' },
  { id: 'cuivre', nom: 'Le cuivre et la presse', genre: 'atelier', groupe: 'Les machines', indice: 'Graver un dessin', decouverte: 'cuivre' },
  { id: 'bal', nom: 'Le bal des machines', genre: 'spectacle', groupe: 'Spectacle', indice: 'Elles dansent ensemble', decouverte: 'bal' }
] });
