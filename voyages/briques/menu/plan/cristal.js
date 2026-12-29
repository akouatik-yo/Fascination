/* Plan · Le Cristal : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('cristal', { nom: 'Le Cristal', famille: 'Le feu et la matière', teinte: '#cfe8ff', scenes: [
  { id: 'rebord', nom: 'La cabane', genre: 'lieu', groupe: 'Autour de la fenêtre', indice: 'Tout est posé sur le rebord', decouverte: 'rebord' },
  { id: 'flocon', nom: 'Le flocon', genre: 'experience', groupe: 'Autour de la fenêtre', indice: 'Il pousse', decouverte: 'flocon' },
  { id: 'vitre', nom: 'La vitre', genre: 'experience', groupe: 'Autour de la fenêtre', indice: 'Le givre gagne', decouverte: 'vitre' },
  { id: 'cuve', nom: 'La cuve', genre: 'experience', groupe: 'Autour de la fenêtre', indice: 'Plus froid que la glace, et liquide', decouverte: 'cuve' },
  { id: 'pierre', nom: 'Les pierres', genre: 'experience', groupe: 'Autour de la fenêtre', indice: 'Un caillou fermé', decouverte: 'pierre' },
  { id: 'jardin', nom: 'Le jardin de cristaux', genre: 'atelier', groupe: 'Autour de la fenêtre', indice: 'Des verres et un germe', decouverte: 'jardin' },
  { id: 'lanterne', nom: 'La lanterne', genre: 'spectacle', groupe: 'Autour de la fenêtre', indice: 'Des plaques sur le mur', decouverte: 'lanterne' }
] });
