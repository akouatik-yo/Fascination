FC.niveaux.push({
  id: 'piano', numero: 10, nom: 'Le piano de Damoclès', decor: 'labo', vue: { tangage: .2 },
  phrase: 'L’aimant tient le piano. L’auge tient le courant. L’auge fuit.',
  munitions: { enclume: 1, boule: 1, colle: 1, aimant: 1, neige: 1 }, minuteur: 90, tenirJusquau: true,
  objets: [
    { id: 'pile', type: 'pile', x: -4.6, z: .4 },
    { id: 'tableau', type: 'tableau-electrique', x: -2, z: -.1 },
    { id: 'auge', type: 'auge', x: -2, z: .55 },
    { id: 'k1', type: 'contact', x: -2.43, y: .12, z: .55, rz: -40 },
    { id: 'k2', type: 'contact', x: -1.57, y: .12, z: .55, rz: 40 },
    { id: 'rail', type: 'rail-grue', x: 2.4, y: 5.25, z: -1.9 },
    { id: 'aimant', type: 'chariot-aimant', x: 2.4, y: 4.75, z: 0 },
    { id: 'piano', type: 'piano-queue', x: 2.4, y: 3.7, z: 0 },
    { id: 'matelas', type: 'matelas-livre', x: 2.4, z: -2.9 },
    { id: 'gueridon', type: 'petite-table', x: 2.4, z: 0 },
    { id: 'c1', type: 'coupe-cristal', x: 1.47, y: 0.35, z: 0 },
    { id: 'c2', type: 'coupe-cristal', x: 2.09, y: 0.35, z: 0 },
    { id: 'c3', type: 'coupe-cristal', x: 2.71, y: 0.35, z: 0 },
    { id: 'c4', type: 'coupe-cristal', x: 3.33, y: 0.35, z: 0 },
    { id: 'p1', type: 'plateau-verre', x: 2.4, y: 0.85, z: 0, taille: [2.48, .05, .55] },
    { id: 'c5', type: 'coupe-cristal', x: 1.78, y: 0.90, z: 0 },
    { id: 'c6', type: 'coupe-cristal', x: 2.40, y: 0.90, z: 0 },
    { id: 'c7', type: 'coupe-cristal', x: 3.02, y: 0.90, z: 0 },
    { id: 'p2', type: 'plateau-verre', x: 2.4, y: 1.40, z: 0, taille: [1.86, .05, .55] },
    { id: 'c8', type: 'coupe-cristal', x: 2.09, y: 1.45, z: 0 },
    { id: 'c9', type: 'coupe-cristal', x: 2.71, y: 1.45, z: 0 },
    { id: 'p3', type: 'plateau-verre', x: 2.4, y: 1.95, z: 0, taille: [1.24, .05, .55] },
    { id: 'c10', type: 'coupe-cristal', x: 2.40, y: 2.00, z: 0 }
  ],
  liens: [
    { type: 'fil', a: 'pile', b: 'k1' }, { type: 'fil', a: 'k2', b: 'aimant' },
    { id: 'glisse', type: 'glissiere', a: 'aimant', axe: 'z', min: -2.9, max: .1 },
    { id: 'prise', type: 'soudure', a: 'piano', b: 'aimant', pa: [0, .525, 0], resistance: 1e9, tantQue: 'aimant' }
  ],
  buts: [{ type: 'tenirJusquAuBout', danger: 'piano', cuve: 'auge', pont: ['k1', 'k2'], texte: 'Qu’il n’arrive rien' }],
  epargner: [{ objets: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'], faut: 9 }, { objet: 'piano', de: ['casse', 'feu'] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'], texte: 'Les dix coupes sont debout' }],
  evident: ['auge', 'piano'],
  blagues: ['Do. Ré. Mi. Fa. Sol. Au sol, surtout.', 'Le silence qui suit est encore de Mozart.'],
  bravo: 'Le vautour referme le piano. Il voulait juste s’exercer.',
  solutions: [
    { nom: 'Le fusible de fonte', tirs: [{ munition: 'enclume', plateau: -10.4, inclinaison: 12.5, puissance: .5 }] },
    { nom: 'La Fusionnelle', tirs: [{ munition: 'aimant+colle', plateau: 13.2, inclinaison: 37, puissance: .6 }] },
    { nom: 'Le déménageur', tirs: [{ munition: 'enclume', plateau: 13.1, inclinaison: 32.4, puissance: .8 }] }
  ]
});
