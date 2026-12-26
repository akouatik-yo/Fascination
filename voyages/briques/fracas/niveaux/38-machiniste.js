(function () {
  FC.niveaux.push({
    id: 'machiniste', numero: 38, nom: 'Les cintres', decor: 'theatre', vue: { tangage: .22 }, mur: true,
    phrase: 'La diva descend du ciel dans sa nacelle. Aujourd’hui, c’est son urne en cristal qui répète. Doucement, donc.',
    munitions: { boule: 2 },
    objets: [
      { id: 'nacelle', type: 'gondole', x: 1.2, y: 2.3, z: -1.2 },
      { id: 'urne', type: 'cristal', x: 1.2, y: 2.6, z: -1.2 },
      { id: 'bouton', type: 'bouton', x: 1.2, z: -1.2, taille: [1.6, .16, 1.1], seuil: 5 },
      { id: 'tabouret', type: 'tabouret', x: -2.6, z: -1.2, taille: [1.3, .9, 1.3], fixe: true },
      { id: 'sac', type: 'sac-lest', x: -2.6, y: .9, z: -1.2 },
      { id: 'ecran', type: 'coulisse', x: -2.6, z: -.25, taille: [1.7, 1.65, .16] },
      { id: 'rideau', type: 'rideau', x: 4.6, y: 0, z: -2.9 },
      { id: 'etoile', type: 'gloire', x: -.8, y: 3.4, z: -2.2 },
      { id: 'c1', type: 'coulisse', x: -5.3, z: -2 }, { id: 'p1', type: 'projecteur', x: -4.4, z: .5 }, { id: 'p2', type: 'projecteur', x: 4.6, z: .5 },
      { id: 'masque', type: 'masque', x: 3.4, z: -1.8 }, { id: 'cheval', type: 'cheval-bascule', x: -4.4, z: -1.6 }
    ],
    liens: [
      { id: 'corde', type: 'poulie', a: 'nacelle', b: 'sac', pa: [0, .5, 0], pb: [0, .5, 0], monde: [1.2, 4.6, -1.2], monde2: [-2.6, 4.6, -1.2] },
      { type: 'commande', a: 'bouton', b: 'rideau' }
    ],
    buts: [{ type: 'atteindre', objet: 'nacelle', zone: { y1: .4 }, tenir: .8, texte: 'La nacelle au plancher' }],
    epargner: [{ objet: 'urne' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['urne', 'masque'], texte: 'Pas une rayure' }],
    evident: ['nacelle', 'corde'],
    echecs: { casse: 'La diva de cristal s’est éparpillée. L’autre diva fait pareil.' },
    blagues: ['La nacelle reste dans les nuages. Comme le metteur en scène.'], bravo: 'Arrivée céleste. Le rideau se lève, personne n’est prêt.',
    solutions: [
      { nom: 'Le sablier', tirs: [{ munition: 'boule', plateau: -12, inclinaison: 14.4, puissance: 0.7 }] }
    ]
  });
})();
