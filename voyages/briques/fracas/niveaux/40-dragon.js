(function () {
  FC.niveaux.push({
    id: 'dragon', numero: 40, nom: 'Le dragon en carton', decor: 'theatre', vue: { tangage: .22 }, mur: true,
    phrase: 'Terrasser le dragon, c’est écrit dans la pièce. Épargner la princesse aussi. Le pompier a ignifugé le dragon.',
    munitions: { boule: 1, braise: 1 },
    objets: [
      { id: 'dragon', type: 'dragon', x: 1.3, z: -1.6 },
      { id: 'socleP', type: 'socle', x: -1.3, z: -1.6, taille: [.9, .55, .8], fixe: true },
      { id: 'princesse', type: 'princesse', x: -1.3, y: .55, z: -1.6 },
      { id: 'barriere', type: 'butee-pierre', x: 0, z: -.5, taille: [4.4, 1.15, .2] },
      { id: 'poidsD', type: 'boulet', x: 1.3, y: 2.9, z: -1.6, masse: 14 },
      { id: 'poidsP', type: 'boulet', x: -1.3, y: 2.9, z: -1.6, masse: 14 },
      { id: 'pitonD', type: 'crochet', x: -3.3, y: .7, z: -1.6 }, { id: 'pitonP', type: 'crochet', x: 3.3, y: .7, z: -1.6 },
      { id: 'gueule', type: 'chandelle', x: 2.9, z: -1.6, feu: 1 },
      { id: 'c1', type: 'coulisse', x: -5.2, z: -2.2 }, { id: 'c2', type: 'coulisse', x: 5.2, z: -2.2 }, { id: 'p1', type: 'projecteur', x: -4.4, z: .5 }, { id: 'p2', type: 'projecteur', x: 4.4, z: .5 },
      { id: 'urne', type: 'cristal', x: -3.6, z: -.8 }, { id: 'or', type: 'lingot', x: 3.7, z: -.4 }
    ],
    liens: [
      { id: 'fd', type: 'poulie', a: 'poidsD', b: 'pitonD', pa: [0, .5, 0], pb: [0, .5, 0], monde: [1.3, 4.5, -1.6], monde2: [-3.3, 3.9, -1.6] },
      { id: 'fp', type: 'poulie', a: 'poidsP', b: 'pitonP', pa: [0, .5, 0], pb: [0, .5, 0], monde: [-1.3, 4.5, -1.6], monde2: [3.3, 3.9, -1.6] }
    ],
    buts: [{ type: 'casser', objet: 'dragon', texte: 'Le dragon est terrassé' }],
    epargner: [{ objet: 'princesse' }, { objet: 'urne' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['urne'], texte: 'Le cristal n’a pas tremblé' }],
    evident: ['dragon', 'poidsP'],
    echecs: { casse: 'Tu as terrassé la princesse. La critique sera sévère.' },
    blagues: ['Le dragon bâille. En carton, ça fait un bruit de boîte.'], bravo: 'Le dragon est plat. La princesse applaudit, du bout des gants.',
    solutions: [
      { nom: 'La bonne ficelle', tirs: [{ munition: 'braise', plateau: -14.4, inclinaison: 7.2, puissance: 0.77 }] }
    ]
  });
})();
