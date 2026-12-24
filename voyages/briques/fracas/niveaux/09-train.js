FC.niveaux.push({
  id: 'train', numero: 9, nom: 'Le 8 h 47', decor: 'grenier', vue: { tangage: .16 },
  phrase: 'Il a trois ans de retard. Il ne manque qu’un feu, de l’eau et un pont.',
  munitions: { boule: 1, eau: 1, braise: 1, foudre: 1, retard: 1 },
  objets: [
    { id: 'viaduc1', type: 'viaduc', x: -3.2, z: -.6 },
    { id: 'viaduc2', type: 'viaduc', x: 4.15, z: -.6, taille: [4.7, .57, 1.5] },
    { id: 'bassine', type: 'plouf', x: .9, z: -.6 },
    { id: 'bordures', type: 'bordures', x: -5.6, y: .6, z: -.6 },
    { id: 'butoir1', type: 'butoir', x: -6.25, y: .6, z: -.6 },
    { id: 'butoir2', type: 'butoir', x: 6.35, y: .57, z: -.6 },
    { id: 'ventilo', type: 'vieux-ventilateur', x: -6.2, y: 1.6, z: -.6, ry: 90, taille: [1.1, 1.2, .5] },
    { id: 'wagon', type: 'wagon', x: -4.35, y: .6, z: -.6, attelage: { a: 'loco', d: 1.85 } },
    { id: 'loco', type: 'loco', x: -2.5, y: .6, z: -.6 },
    { id: 'voyageur', type: 'canard', x: -4.35, y: .7, z: -.6, ry: 90 },
    { id: 'pont', type: 'pont-levis', x: 1.63, y: .53, z: -.6, rz: -82 },
    { id: 'potence', type: 'potence', x: 3.6, y: 3, z: -.6 },
    { id: 'vache', type: 'vache-bois', x: 3.3, y: .57, z: -.6 }
  ],
  liens: [
    { id: 'gond', type: 'charniere', a: 'pont', pa: [.5, 0, 0], axe: 'z', min: -2, max: 82 },
    { id: 'corde', type: 'corde', a: 'pont', b: 'potence', pa: [-.48, 0, 0], pb: [-.5, 0, 0] }
  ],
  buts: [{ type: 'atteindre', objet: 'voyageur', zone: { x0: 1.9, y0: .3 }, tenir: .8, texte: 'Le voyageur arrive en gare' }],
  epargner: [{ objet: 'voyageur', plonge: 'bassine' }, { objet: 'voyageur', de: ['tombe', 'feu'] }],
  temoins: ['nain', 'vautour'],
  etoiles: [{ sans: 'retard', texte: 'Sans explosif dans les transports' }, { tirs: 2, texte: 'En deux tirs' }],
  evident: ['loco', 'voyageur'],
  echecs: { plouf: 'Suite à un incident voyageur, le voyageur est dans l’eau.', tombe: 'Il est descendu entre deux gares.', munitions: 'Train supprimé. Un autocar de remplacement, peut-être, en mars.' },
  blagues: ['Le nain siffle le départ. Personne ne part.', 'Suite à un incident voyageur, le voyageur est dans l’eau.'],
  bravo: 'À l’heure. Celle de mars, il y a trois ans.',
  solutions: [
    { nom: 'Les règles de l’art', tirs: [{ munition: 'boule', plateau: 13.1, inclinaison: 22, puissance: .6 }, { munition: 'eau', plateau: -13.8, inclinaison: 64.9, puissance: .33 }, { munition: 'braise', plateau: -14.4, inclinaison: 11.4, puissance: .5 }] },
    { nom: 'La voile', tirs: [{ munition: 'boule', plateau: 13.1, inclinaison: 22, puissance: .6 }, { munition: 'foudre', plateau: -29.3, inclinaison: 21.2, puissance: .5 }] },
    { nom: 'Le train fusée', tirs: [{ munition: 'boule', plateau: 13.1, inclinaison: 22, puissance: .6 }, { munition: 'retard', plateau: -25.8, inclinaison: 69.7, puissance: .4 }] }
  ]
});
