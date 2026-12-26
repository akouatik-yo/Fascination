FC.niveaux.push({
  id: 'pinata', numero: 16, nom: 'La piñata', decor: 'fete', vue: { tangage: .2 }, mur: true,
  phrase: 'Anatole veut ses bonbons. La piñata est pendue au-dessus du service en cristal. Évidemment.',
  munitions: { boule: 2, mousse: 1, souffle: 1 },
  objets: [
    { id: 'chariot', type: 'table-roulante', x: 0, z: -.4 },
    { id: 'c1', type: 'coupe-cristal', x: -.9, y: .82, z: -.4 },
    { id: 'c2', type: 'coupe-cristal', x: 0, y: .82, z: -.4 },
    { id: 'c3', type: 'coupe-cristal', x: .9, y: .82, z: -.4 },
    { id: 'clou', type: 'crochet', x: 0, y: 6, z: -.4 },
    { id: 'pinata', type: 'bonbons', x: 0, y: 3.4, z: -.4 },
    { id: 'd1', type: 'table', x: -4.6, z: -2.6, fixe: true },
    { id: 'd2', type: 'gateau', x: -4.9, y: 1, z: -2.6, fixe: true, taille: [.8, .6, .8] },
    { id: 'd3', type: 'bouteille', x: -4.1, y: 1, z: -2.5, fixe: true },
    { id: 'd4', type: 'coupe', x: -3.9, y: 1, z: -2.3, fixe: true },
    { id: 'd5', type: 'ballonnet', x: -5.4, y: 2.9, z: -3, fixe: true },
    { id: 'd6', type: 'ballonnet', x: -4.8, y: 3.4, z: -3.2, fixe: true, couleur: 'bleu' },
    { id: 'd7', type: 'ballonnet', x: 5.3, y: 3.1, z: -3, fixe: true },
    { id: 'd8', type: 'poule', x: 4.4, z: -1.9, fixe: true },
    { id: 'd9', type: 'souris', x: -2.6, z: 1.7, fixe: true },
    { id: 'd10', type: 'carton', x: 4.9, z: -2.4, fixe: true },
    { id: 'd11', type: 'chapeau', x: 4.9, y: .7, z: -2.4, fixe: true }
  ],
  liens: [
    { id: 'ficelle', type: 'corde', a: 'pinata', b: 'clou', pa: [0, .5, 0], longueur: 1.6 },
    { id: 'frein', type: 'soudure', a: 'chariot', resistance: 6, cale: true }
  ],
  buts: [{ type: 'casser', objet: 'pinata', texte: 'Crève la piñata' }],
  epargner: [{ objet: 'c1' }, { objet: 'c2' }, { objet: 'c3' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['c1', 'c2', 'c3'], texte: 'Pas une rayure' }],
  evident: ['pinata'],
  blagues: ['Le cristal aussi, on l’entend venir de loin.'],
  bravo: 'Il pleut des bonbons. Anatole n’a pas de dents.',
  solutions: [
    { nom: 'Le chariot, puis le clou', tirs: [{ munition: 'boule', plateau: 1.4, inclinaison: -0.5, puissance: 0.51 }, { munition: 'mousse', plateau: -0.1, inclinaison: 42.9, puissance: 0.59 }] },
    { nom: 'Coup de vent', tirs: [{ munition: 'boule', plateau: 3.2, inclinaison: 3.6, puissance: 0.55 }, { munition: 'souffle', plateau: -0.2, inclinaison: 44.2, puissance: 0.57 }] }
  ]
});
