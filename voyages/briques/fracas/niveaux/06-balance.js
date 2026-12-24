FC.niveaux.push({
  id: 'balance', numero: 6, nom: 'La balance ment', decor: 'bazar', vue: { tangage: .2 }, poids: true, calage: 60,
  phrase: 'Le marchand jure que l’oie d’or pèse exactement le reste. Prouve qu’il a raison, quitte à tricher.',
  munitions: { enclume: 2, eau: 1, braise: 1 },
  objets: [
    { id: 'pied', type: 'pied-balance', x: 0, z: -.7, taille: [.5, 4.9, .5] },
    { id: 'fleau', type: 'fleau', x: .152, y: 2.656, z: 0, rz: 14 },
    { id: 'gauche', type: 'plateau-oie', x: -2.017, y: 1.05, z: 0 },
    { id: 'droite', type: 'plateau-poids', x: 2.64, y: 2.08, z: 0 },
    { id: 'glacon', type: 'glacon-16', x: -2.5, y: 1.19, z: 0 },
    { id: 'eponge', type: 'eponge-seche', x: 2.64, y: 2.15, z: 0 }
  ],
  liens: [
    { id: 'pivot', type: 'charniere', a: 'fleau', pa: [0, .42, 0], axe: 'z', min: -28, max: 0, frein: 90 },
    { id: 'anseG', type: 'charniere', a: 'gauche', b: 'fleau', pa: [0, 1.0618, 0], axe: 'z', frein: 260 },
    { id: 'anseD', type: 'charniere', a: 'droite', b: 'fleau', pa: [0, 3.2, 0], axe: 'z', frein: 260 }
  ],
  buts: [{ type: 'etat', objet: 'fleau', champ: 'ecart', max: 6, tenir: 1.6, texte: 'Mets le fléau à l’horizontale' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { enHaut: ['glacon', .9], texte: 'Le glaçon n’est tombé sur personne' }],
  evident: ['droite', 'eponge'],
  blagues: ['L’aiguille ricane.', 'Le marchand te vend le reste au poids.'],
  bravo: 'Le marchand recompte. Trois fois.',
  solutions: [
    { nom: 'Alléger', tirs: [{ munition: 'braise', plateau: -13, inclinaison: 67.6, puissance: .264 }, { munition: 'enclume', plateau: 13.4, inclinaison: 63.8, puissance: .28 }] },
    { nom: 'L’éponge menteuse', tirs: [{ munition: 'eau', plateau: 14.5, inclinaison: 66.5, puissance: .28 }, { munition: 'enclume', plateau: 13.4, inclinaison: 63.8, puissance: .28 }] },
    { nom: 'Le croche-pied', tirs: [{ munition: 'enclume', plateau: -13.3, inclinaison: 13, puissance: .55 }, { munition: 'enclume', plateau: 13.6, inclinaison: 62.8, puissance: .258 }] }
  ]
});
