(function () {
  FC.niveaux.push({
    id: 'souffleur', numero: 37, nom: 'Le trou du souffleur', decor: 'theatre', vue: { tangage: .3 }, mur: true,
    phrase: 'Le souffleur a oublié son texte là-haut. Sans lui, la diva improvise. Personne ne veut ça.',
    munitions: { boule: 2 },
    objets: [
      { id: 'plateau', type: 'planche', x: 0, y: 2, z: -1.2, taille: [2.4, .12, .9], masse: 3 },
      { id: 'texte', type: 'livre', x: 0, y: 2.12, z: -1.2, masse: 1 },
      { id: 'grille', type: 'grille', x: .05, y: 1.95, z: -.62, taille: [.8, .65, .08] },
      { id: 'clouG', type: 'crochet', x: -1.1, y: 3.9, z: -1.2 }, { id: 'clouD', type: 'crochet', x: 1.1, y: 3.9, z: -1.2 },
      { id: 'trou', type: 'souffleur', x: -.35, z: -2.15, taille: [1.5, .7, .6] },
      { id: 'bord', type: 'cale', x: -1.05, z: -1.2, taille: [.14, .3, 1.1], fixe: true },
      { id: 'lampe', type: 'chandelle', x: .75, z: -1.2, feu: 1 },
      { id: 'urne', type: 'cristal', x: 3.2, z: -.8 }, { id: 'urne2', type: 'cristal', x: -3.8, z: -.6 },
      { id: 'nuage', type: 'gloire', x: .2, y: 3.35, z: -1.3, taille: [1.4, .6, .3] },
      { id: 'c1', type: 'coulisse', x: -5.2, z: -2.2 }, { id: 'c2', type: 'coulisse', x: 5.2, z: -2.2 }, { id: 'p1', type: 'projecteur', x: -4.4, z: .4 }, { id: 'p2', type: 'projecteur', x: 4.4, z: .4 }
    ],
    liens: [
      { id: 'fg', type: 'corde', a: 'plateau', b: 'clouG', pa: [-.46, .5, 0], longueur: 1.78 },
      { id: 'fd', type: 'corde', a: 'plateau', b: 'clouD', pa: [.46, .5, 0], longueur: 1.78 }
    ],
    buts: [{ type: 'atteindre', objet: 'texte', zone: { x0: -1, x1: .15, y1: .5 }, tenir: .8, texte: 'Le texte chez le souffleur' }],
    epargner: [{ objet: 'texte', de: ['casse', 'feu', 'tombe'] }, { objet: 'urne' }, { objet: 'urne2' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['urne', 'urne2'], texte: 'Le cristal n’a pas tremblé' }],
    evident: ['texte'],
    echecs: { feu: 'Le texte brûle. La diva va improviser. Courage à tous.', munitions: 'Le texte est resté dans les cintres. La diva aussi, moralement.' },
    blagues: ['Le souffleur chuchote : « plus à gauche ».'], bravo: 'Le souffleur a son texte. Il le lit à l’envers, mais il l’a.',
    solutions: [
      { nom: 'La bonne corde', tirs: [{ munition: 'boule', plateau: -5.1, inclinaison: 23, puissance: 0.64 }] },
      { nom: 'La cloche', tirs: [{ munition: 'boule', plateau: 0.6, inclinaison: 62.9, puissance: 0.31 }] }
    ]
  });
})();
