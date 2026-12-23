FC.niveaux.push({
  id: 'balance', numero: 6, nom: 'La balance ment', decor: 'bazar', poids: true, calage: 60,
  phrase: 'Le marchand jure que l’oie d’or pèse exactement le reste. Prouve qu’il a raison, quitte à tricher.',
  munitions: { enclume: 2, eau: 1, braise: 1 },
  objets: [
    { id: 'pied', type: 'pied-balance', x: 0, z: -.7, taille: [.5, 4.9, .5] },
    { id: 'fleau', type: 'fleau', x: .152, y: 2.656, z: 0, rz: 14 },
    { id: 'gauche', type: 'plateau-oie', x: -2.017, y: 1.05, z: 0 },
    { id: 'droite', type: 'plateau-poids', x: 2.64, y: 2.08, z: 0 },
    { id: 'glacon', type: 'glacon-16', x: -2.017, y: 1.19, z: .45 },
    { id: 'eponge', type: 'eponge-seche', x: 2.64, y: 2.15, z: .1 }
  ],
  liens: [
    { id: 'pivot', type: 'charniere', a: 'fleau', pa: [0, .42, 0], axe: 'z', min: -28, max: 0, frein: 90 },
    { id: 'anseG', type: 'charniere', a: 'gauche', b: 'fleau', pa: [0, 1.0618, 0], axe: 'z', frein: 260 },
    { id: 'anseD', type: 'charniere', a: 'droite', b: 'fleau', pa: [0, 3.2, 0], axe: 'z', frein: 260 }
  ],
  buts: [{ type: 'etat', objet: 'fleau', champ: 'ecart', max: 5, tenir: 2, texte: 'Mets le fléau à l’horizontale' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { sansTomber: ['glacon'], texte: 'Le glaçon n’a touché personne' }],
  evident: ['droite', 'eponge'],
  blagues: ['L’oie d’or est tombée. C’était du chocolat.', 'L’aiguille ricane.'],
  bravo: 'Le marchand recompte. Trois fois.',
  solutions: [
    { nom: 'Alléger', tirs: [{ munition: 'braise', plateau: -12, inclinaison: 64, puissance: .28 }, { munition: 'enclume', plateau: 12, inclinaison: 64.5, puissance: .28 }] },
    { nom: 'L’éponge menteuse', tirs: [{ munition: 'eau', plateau: 11.5, inclinaison: 64.5, puissance: .28 }, { munition: 'enclume', plateau: 12, inclinaison: 64.5, puissance: .28 }] },
    { nom: 'Le croche-pied', tirs: [{ munition: 'enclume', plateau: -10.4, inclinaison: 14, puissance: .6 }, { munition: 'enclume', plateau: 12, inclinaison: 64.5, puissance: .28 }] }
  ]
});
