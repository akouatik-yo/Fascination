/* Plan · Résonance : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('resonance', { nom: 'Résonance', famille: 'Images et sons', teinte: '#ff9ccf', scenes: [
  { id: 'ecouter', nom: 'Écouter', genre: 'lieu', groupe: 'Les espaces', indice: 'Le gros bouton rond', decouverte: 'ecouter' },
  { id: 'eclairer', nom: 'Éclairer', genre: 'atelier', groupe: 'Les espaces', indice: 'L’autre côté de la scène', decouverte: 'eclairer' },
  { id: 'jouer', nom: 'Jouer', genre: 'lieu', groupe: 'Les espaces', indice: 'Six portes à pousser' },
  { id: 'spectacle', nom: 'Ta musique en spectacle', genre: 'spectacle', groupe: 'Les expériences', indice: 'La première carte', decouverte: 'spectacle' },
  { id: 'salle', nom: 'La salle t’écoute', genre: 'jeu', groupe: 'Les expériences', indice: 'Il faut un micro', decouverte: 'salle' },
  { id: 'regie', nom: 'La régie', genre: 'atelier', groupe: 'Les expériences', indice: 'Les scènes sous les doigts', decouverte: 'regie' },
  { id: 'clavier', nom: 'Le clavier', genre: 'jeu', groupe: 'Les expériences', indice: 'Plusieurs instruments', decouverte: 'clavier' },
  { id: 'atelier', nom: 'L’atelier d’écoute', genre: 'atelier', groupe: 'Les expériences', indice: 'Le sillage de chaque son', decouverte: 'atelier' },
  { id: 'observatoire', nom: 'L’observatoire', genre: 'experience', groupe: 'Les expériences', indice: 'Les instruments de mesure', decouverte: 'observatoire' }
] });
