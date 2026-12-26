(function () {
  FC.niveaux.push({
    id: 'malle', numero: 36, nom: 'La malle aux secrets', decor: 'grenier', vue: { tangage: .26 }, mur: true,
    phrase: 'La malle s’ouvre toute seule dès qu’on la soulage. Grand-père a posé un sac de sable dessus, et pendu son portrait devant pour le garder.',
    munitions: { boule: 3 },
    objets: [
      { id: 'malle', type: 'malle', x: 0, z: -1.2 },
      { id: 'sac', type: 'sac-lest', x: 0, y: 1, z: -1.35, taille: [1.05, 1.1, .9] },
      { id: 'garde1', type: 'pilier-brique', x: -1.05, z: -1.2, taille: [.24, 1.85, 1.1] },
      { id: 'garde2', type: 'pilier-brique', x: 1.05, z: -1.2, taille: [.24, 1.85, 1.1] },
      { id: 'portrait', type: 'portrait', x: 0, y: .9, z: -.35, taille: [1.7, 1.5, .14] },
      { id: 'clouG', type: 'crochet', x: -.7, y: 3.7, z: -.35 }, { id: 'clouD', type: 'crochet', x: .7, y: 3.7, z: -.35 },
      { id: 'buste', type: 'buste', x: -2.3, z: -1.2 }, { id: 'buste2', type: 'buste', x: 2.3, z: -1.2 },
      { id: 'cheval', type: 'cheval-bascule', x: -4.2, z: -1.6 }, { id: 'mannequin', type: 'mannequin', x: 4.4, z: -2.2 },
      { id: 'v1', type: 'valise', x: -4.8, z: .4, ry: 15 }, { id: 'v2', type: 'valise', x: 4.8, z: .2, ry: -20 }
    ],
    liens: [
      { id: 'fg', type: 'corde', a: 'portrait', b: 'clouG', pa: [-.4, .5, 0], longueur: 1.3 },
      { id: 'fd', type: 'corde', a: 'portrait', b: 'clouD', pa: [.4, .5, 0], longueur: 1.3 }
    ],
    buts: [{ type: 'etat', objet: 'malle', champ: 'ouvert', min: .9, texte: 'La malle est ouverte' }],
    epargner: [{ objet: 'buste' }, { objet: 'buste2' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['portrait'], texte: 'Grand-père n’a pas un pli' }],
    evident: ['portrait'],
    blagues: ['La malle reste fermée. Elle garde ses secrets et sa dignité.', 'Le sable est lourd. Très. Philosophiquement aussi.'],
    bravo: 'Elle s’ouvre : quarante ans de cartes postales et un dentier.',
    solutions: [
      { nom: 'Les deux cordes', tirs: [{ munition: 'boule', plateau: -3.4, inclinaison: 23.2, puissance: 0.7 }, { munition: 'boule', plateau: 2.8, inclinaison: 21.7, puissance: 0.78 }, { munition: 'boule', plateau: 0.1, inclinaison: 14.8, puissance: 0.59 }] },
      { nom: 'Par-dessus grand-père', tirs: [{ munition: 'boule', plateau: -0.2, inclinaison: 70, puissance: 0.39 }] }
    ]
  });
})();
