(function () {
  FC.niveaux.push({
    id: 'orage', numero: 39, nom: 'L’orage en coulisses', decor: 'theatre', vue: { tangage: .26 }, mur: true,
    phrase: 'Acte III : l’orage. Le bruiteur est parti manger. Il te faut le tonnerre, la pluie et le vent.',
    munitions: { boule: 1, eau: 1, souffle: 1 },
    objets: [
      { id: 'tole', type: 'tole', x: -3, y: .7, z: -2.6 },
      { id: 'portant', type: 'coulisse', x: -2.6, z: -.9, taille: [1.9, 2.1, .18] },
      { id: 'socleH', type: 'socle', x: .3, z: -1.9, taille: [.8, .5, .7], fixe: true },
      { id: 'heros', type: 'mannequin', x: .3, y: .5, z: -1.9 },
      { id: 'rempart', type: 'butee-pierre', x: .3, z: -.7, taille: [2, .85, .25] },
      { id: 'estrade', type: 'etagere', x: 3.2, y: 1, z: -1.4, taille: [2.4, .14, .8] },
      { id: 'f1', type: 'boite-chapeaux', x: 2.45, y: 1.14, z: -1.4, taille: [.34, .85, .34], masse: .15 },
      { id: 'f2', type: 'boite-chapeaux', x: 3.2, y: 1.14, z: -1.4, taille: [.34, .85, .34], masse: .15 },
      { id: 'f3', type: 'boite-chapeaux', x: 3.95, y: 1.14, z: -1.4, taille: [.34, .85, .34], masse: .15 },
      { id: 'diva', type: 'cristal', x: -5.6, z: -.2 }, { id: 'nuage', type: 'gloire', x: .3, y: 3.1, z: -2.4, taille: [2, .9, .4] },
      { id: 'p1', type: 'projecteur', x: -4.8, z: .6 }, { id: 'p2', type: 'projecteur', x: -5.4, z: -1.8 }, { id: 'masque', type: 'masque', x: 5.4, z: -2 }
    ],
    buts: [
      { type: 'declencher', objet: 'tole', texte: 'Le tonnerre' },
      { type: 'mouiller', objet: 'heros', texte: 'La pluie sur le héros' },
      { type: 'compter', objets: ['f1', 'f2', 'f3'], faut: 2, but: 'tomber', type: 'renverser', texte: 'Le vent emporte les rouleaux' }
    ],
    epargner: [{ objet: 'diva' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 3, texte: 'En trois tirs' }, { intacts: ['diva', 'masque'], texte: 'La loge n’a rien senti' }],
    evident: ['tole', 'heros'],
    blagues: ['L’orage est un peu timide ce soir.', 'Un coup de tonnerre sans pluie. Le public réclame.'], bravo: 'Quel orage ! La salle ouvre ses parapluies.',
    solutions: [
      { nom: 'Les trois effets', tirs: [{ munition: 'boule', plateau: -12.4, inclinaison: 61.8, puissance: 0.35 }, { munition: 'eau', plateau: 1.3, inclinaison: 68.9, puissance: 0.4 }, { munition: 'souffle', plateau: 14.5, inclinaison: 18.4, puissance: 0.45 }] }
    ]
  });
})();
