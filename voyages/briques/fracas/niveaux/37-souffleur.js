(function () {
  FC.niveaux.push({
    id: 'souffleur', numero: 37, nom: 'Le trou du souffleur', decor: 'theatre', vue: { tangage: .3 }, mur: true,
    phrase: 'Le souffleur a oublié son texte là-haut. Sans lui, la diva improvise. Personne ne veut ça.',
    munitions: { boule: 2 },
    objets: [
      { id: 'plateau', type: 'planche', x: 0, y: 2, z: -1.2, taille: [2.4, .12, .9], masse: 3 },
      { id: 'texte', type: 'livre', x: 0, y: 2.12, z: -1.2, masse: 1 },
      { id: 'clouG', type: 'crochet', x: -1.1, y: 3.9, z: -1.2 }, { id: 'clouD', type: 'crochet', x: 1.1, y: 3.9, z: -1.2 },
      { id: 'mur-g', type: 'butee-pierre', x: -2.55, z: -1.2, taille: [.2, .8, 1.3] },
      { id: 'mur-i', type: 'butee-pierre', x: -.85, z: -1.2, taille: [.2, .55, 1.3] },
      { id: 'mur-f', type: 'butee-pierre', x: -1.7, z: -1.95, taille: [1.9, 1.2, .2] },
      { id: 'lampe', type: 'chandelle', x: 1.8, z: -1.2, feu: 1 },
      { id: 'urne', type: 'cristal', x: 3, z: -.8 }, { id: 'urne2', type: 'cristal', x: -3.6, z: -.6 },
      { id: 'capot', type: 'gloire', x: 0, y: 3.15, z: -.55, taille: [1.5, .6, .3] },
      { id: 'c1', type: 'coulisse', x: -5.2, z: -2.2 }, { id: 'c2', type: 'coulisse', x: 5.2, z: -2.2 }, { id: 'p1', type: 'projecteur', x: -4.4, z: .4 }, { id: 'p2', type: 'projecteur', x: 4.4, z: .4 }
    ],
    liens: [
      { id: 'fg', type: 'corde', a: 'plateau', b: 'clouG', pa: [-.46, .5, 0], longueur: 1.78 },
      { id: 'fd', type: 'corde', a: 'plateau', b: 'clouD', pa: [.46, .5, 0], longueur: 1.78 }
    ],
    buts: [{ type: 'atteindre', objet: 'texte', zone: { x0: -2.45, x1: -.95, y1: .5 }, tenir: .8, texte: 'Le texte chez le souffleur' }],
    epargner: [{ objet: 'texte', de: ['casse', 'feu', 'tombe'] }, { objet: 'urne' }, { objet: 'urne2' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['urne', 'urne2'], texte: 'Le cristal n’a pas tremblé' }],
    evident: ['texte'],
    echecs: { feu: 'Le texte brûle. La diva va improviser. Courage à tous.', munitions: 'Le texte est resté dans les cintres. La diva aussi, moralement.' },
    blagues: ['Le souffleur chuchote : « plus à gauche ».'], bravo: 'Le souffleur a son texte. Il le lit à l’envers, mais il l’a.',
    solutions: []
  });
})();
