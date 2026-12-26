FC.niveaux.push({
  id: 'paratonnerre', numero: 33, nom: 'Le paratonnerre', decor: 'labo', vue: { tangage: .34 }, mur: true,
  phrase: 'La créature attend son coup de foudre. Le câble est coupé. Le savant, lui, est à la retraite.',
  munitions: { foudre: 1, aimant: 1, boule: 1 },
  objets: [
    { id: 'tige', type: 'paratonnerre', x: -1.6, z: -1 },
    { id: 'borne', type: 'borne', x: -.82, z: -1 },
    { id: 'capot', type: 'butee-pierre', x: -.45, z: -.05, taille: [1, 1.5, .2] },
    { id: 'toit', type: 'butee-pierre', x: -.45, y: 1.5, z: -.6, taille: [1, .2, 1.4] },
    { id: 'porte', type: 'porte-metal', x: 3, z: -1.6 },
    { id: 'momie', type: 'momie', x: 4.4, z: -1.6, fixe: true },
    { id: 'f1', type: 'fiole', x: -3.5, z: -1.2 }, { id: 'f2', type: 'fiole', x: -4, z: -1.8 }, { id: 'f3', type: 'fiole', x: -4.5, z: -1 }
  ],
  liens: [{ type: 'fil', a: 'borne', b: 'porte' }],
  buts: [{ type: 'declencher', objet: 'porte', texte: 'Ouvre le sarcophage électrique' }],
  epargner: [{ objet: 'porte', sansToucher: true, de: [] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { intacts: ['f1', 'f2', 'f3'], texte: 'Les fioles sont intactes' }],
  evident: ['porte'],
  echecs: { touche: 'On ne foudroie pas la machine. Elle a un devis.' },
  blagues: ['Le courant s’arrête au bord du trou et réfléchit.'], bravo: 'C’est vivant ! Et de très mauvaise humeur.',
  solutions: [
    { nom: 'L’aimant dans le trou, puis la foudre', tirs: [{ munition: 'aimant', plateau: -5.7, inclinaison: 8.7, puissance: .5 }, { munition: 'foudre', plateau: -7.6, inclinaison: 16.8, puissance: .6 }] },
    { nom: 'La foudre sous le capot', tirs: [{ munition: 'foudre', plateau: -6.7, inclinaison: 5.5, puissance: .71 }] }
  ]
});
