FC.niveaux.push({
  id: 'chevalier', numero: 12, nom: 'Le chevalier de mauvaise foi', decor: 'chateau', vue: { tangage: .2, lacet: .12 }, mur: true, tirs: 2,
  phrase: 'Il ne se bat que de face. Derrière un bouclier. En deux passes.',
  munitions: { boule: 1, braise: 1, enclume: 1, rebond: 1, neige: 1 },
  objets: [
    { id: 'chevalier', type: 'chevalier', x: 0, z: -.1, tient: 'bouclier' },
    { id: 'bouclier', type: 'bouclier', x: 0, y: .2, z: .42 },
    { id: 'tromblon', type: 'tromblon', x: 1.75, z: -2.5, ry: -36 },
    { id: 'cage', type: 'petite-cage', x: -1.9, z: -.6 },
    { id: 'princesse', type: 'canard', x: -1.9, y: .05, z: -.6, taille: [.4, .4, .44], masse: .5 }
  ],
  liens: [{ id: 'poigne', type: 'soudure', a: 'bouclier', b: 'chevalier', resistance: 1e9 }],
  buts: [{ type: 'desarmer', objet: 'bouclier', de: 'chevalier', texte: 'Fais-lui perdre son bouclier' }],
  epargner: [{ objet: 'princesse', de: ['casse', 'feu', 'tombe'] }],
  temoins: ['nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['cage'], texte: 'La cage est intacte' }],
  evident: ['bouclier', 'chevalier'],
  blagues: ['Il réclame une revanche. De face.', 'GONG. Il n’a même pas cligné.'],
  bravo: 'La princesse bâille. C’est un canard.',
  solutions: [
    { nom: 'Retour à l’envoyeur', tirs: [{ munition: 'boule+braise', plateau: 7.4, inclinaison: 57.2, puissance: .3 }] },
    { nom: 'Le Kangourou', tirs: [{ munition: 'enclume+rebond', plateau: 0, inclinaison: 21.5, puissance: .6 }] },
    { nom: 'Le grand froid', tirs: [{ munition: 'neige', plateau: 0, inclinaison: 13, puissance: .5 }, { munition: 'enclume', plateau: 0, inclinaison: 10, puissance: .8 }] }
  ]
});
