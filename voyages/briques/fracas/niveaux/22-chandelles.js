FC.niveaux.push({
  id: 'rasoir', numero: 22, nom: 'Le bain aux chandelles', decor: 'bain', vue: { tangage: .24 }, mur: true,
  phrase: 'Trois chandelles, deux paravents, une serviette de soie. Passe par-dessus, ne mouille rien.',
  munitions: { eau: 1, mousse: 1, souffle: 1 },
  objets: [
    { id: 'bain', type: 'bac-bain', x: 0, z: -1.2 },
    { id: 'g', type: 'socle', x: -2.6, z: -.8, taille: [.8, .7, .8] },
    { id: 'd', type: 'socle', x: 2.6, z: -.8, taille: [.8, .7, .8] },
    { id: 'b1', type: 'chandelle', x: -2.6, y: .7, z: -.8 },
    { id: 'b2', type: 'chandelle', x: 2.6, y: .7, z: -.8 },
    { id: 'colonne', type: 'socle', x: 0, z: -2.5, taille: [.8, 2.6, .5] },
    { id: 'b3', type: 'chandelle', x: 0, y: 2.6, z: -2.5 },
    { id: 'ecran', type: 'paravent', x: 0, y: 2.4, z: -1.7, taille: [1.4, .9, .1], solidite: 4000 },
    { id: 'ecranG', type: 'paravent', x: -2.6, z: .25, taille: [1.5, 2.1, .1], fixe: true, solidite: Infinity },
    { id: 'ecranD', type: 'paravent', x: 2.6, z: -.15, taille: [1.5, 1.9, .1], fixe: true, solidite: Infinity },
    { id: 'soie', type: 'serviette', x: 2.6, y: 0, z: .5, fixe: true },
    { id: 'c1', type: 'canard-bain', x: -.6, y: 1, z: -1.2, fixe: true },
    { id: 'seau', type: 'seau', x: -4.4, z: -1.6 },
    { id: 'p1', type: 'bouteille', x: 4.2, z: -1.6 }
  ],
  liens: [{ id: 'clou', type: 'soudure', a: 'ecran', resistance: 200 }],
  buts: [{ type: 'eteindre', objet: 'b1', texte: 'Chandelle de gauche' }, { type: 'eteindre', objet: 'b2', texte: 'Chandelle de droite' }, { type: 'eteindre', objet: 'b3', texte: 'Chandelle d’en haut' }],
  epargner: [{ objet: 'soie', de: ['eau', 'feu'] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ temps: 40, texte: 'Avant que l’eau refroidisse' }, { intacts: ['p1'], texte: 'Le flacon est intact' }],
  evident: ['b1', 'b2', 'b3'],
  blagues: ['La soie est trempée. Anatole aussi.'], bravo: 'Le noir complet. On entend un canard.',
  solutions: [
    { nom: 'Eau à gauche, en cloche', tirs: [{ munition: 'eau', plateau: -11.8, inclinaison: 58.6, puissance: 0.25 }, { munition: 'mousse', plateau: 12.9, inclinaison: 19.7, puissance: 0.41 }, { munition: 'souffle', plateau: -0.5, inclinaison: 30.5, puissance: 0.5 }] },
    { nom: 'L’eau tout en haut', tirs: [{ munition: 'souffle', plateau: -11.4, inclinaison: 13, puissance: 0.44 }, { munition: 'mousse', plateau: 12.9, inclinaison: 19.7, puissance: 0.41 }, { munition: 'eau', plateau: -0.6, inclinaison: 22.9, puissance: 0.63 }] }
  ]
});
