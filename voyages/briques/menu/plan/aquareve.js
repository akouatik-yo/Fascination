/* Plan · Aquarêve : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('aquareve', { nom: 'Aquarêve', famille: 'Images et sons', teinte: '#8fc3ea', scenes: [
  { id: 'blank', nom: 'La feuille blanche', genre: 'atelier', groupe: 'Peindre', indice: 'Rien n’y est encore peint', decouverte: 'libre' },
  { id: 'chutes', nom: 'Les chutes de papier', genre: 'experience', groupe: 'Peindre', indice: 'Ne rien jeter', decouverte: 'chutes' },
  { id: 'isle', nom: 'L’Isle au petit matin', genre: 'spectacle', groupe: 'Le printemps', indice: 'Brume et saules' },
  { id: 'martin', nom: 'Le martin-pêcheur', genre: 'spectacle', groupe: 'Le printemps', indice: 'Un éclair turquoise' },
  { id: 'heron', nom: 'Le guetteur blanc', genre: 'spectacle', groupe: 'Le printemps', indice: 'Un grand oiseau immobile' },
  { id: 'sky', nom: 'Le ciel renversé', genre: 'spectacle', groupe: 'Le printemps', indice: 'Une mare vue d’en haut' },
  { id: 'blue', nom: 'Le trait bleu', genre: 'experience', groupe: 'Les études', indice: 'Le papier à demi mouillé', decouverte: 'etude' },
  { id: 'leaves', nom: 'Trois feuilles de chêne', genre: 'experience', groupe: 'Les études', indice: 'Mélanger et superposer' },
  { id: 'p0', nom: 'Sève des aurores', genre: 'spectacle', groupe: 'Le prisme', indice: 'Une spirale de lumière', decouverte: 'prisme' },
  { id: 'fxFree', nom: 'Atelier de lumière', genre: 'atelier', groupe: 'Le prisme', indice: 'Peindre avec ce qui brille' },
  { id: 'motif-rive', nom: 'La rive aux saules', genre: 'atelier', groupe: 'D’après le motif', indice: 'Un modèle au bord de l’eau', decouverte: 'motif' },
  { id: 'motif-nenuphars', nom: 'Les nénuphars', genre: 'atelier', groupe: 'D’après le motif', indice: 'Des fleurs sur l’eau sombre' }
] });
