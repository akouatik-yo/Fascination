/* Plan · Les Îles de la casserole : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('iles', { nom: 'Les Îles de la casserole', famille: 'Le feu et la matière', teinte: '#ff8f70', scenes: [
  { id: 'ile', nom: 'L’île qui naît', genre: 'experience', groupe: 'Les bancs', indice: 'La première', decouverte: 'ile' },
  { id: 'temps', nom: 'La mer reprend son île', genre: 'experience', groupe: 'Les bancs', indice: 'Des millions d’années', decouverte: 'temps' },
  { id: 'archipel', nom: 'L’archipel', genre: 'experience', groupe: 'Les bancs', indice: 'La plaque avance', decouverte: 'archipel' },
  { id: 'terre', nom: 'La Terre ouverte', genre: 'experience', groupe: 'Les bancs', indice: 'Une grosse tranche', decouverte: 'terre' },
  { id: 'casserole', nom: 'La casserole', genre: 'experience', groupe: 'Les bancs', indice: 'Retour à la cuisine', decouverte: 'casserole' },
  { id: 'benard', nom: 'Les deux plaques', genre: 'experience', groupe: 'Les bancs', indice: 'Sous le bouton « Plus »', decouverte: 'benard' },
  { id: 'orgues', nom: 'Le palais des orgues', genre: 'lieu', groupe: 'Les bancs', indice: 'Des colonnes de pierre', decouverte: 'orgues' }
] });
