FC.niveaux.push({
  id: 'curling', numero: 8, nom: 'Curling de salon', decor: 'buanderie', vue: { tangage: .42, z: -.3 },
  phrase: 'Le nain a mis sa pierre dans la maison. Il en est insupportable.',
  munitions: { boule: 1, neige: 1, enclume: 1, bombe: 1 },
  creux: [{ x0: -.75, x1: .75, z0: -3.25, z1: 2.5 }], maison: { x: 0, z: -1.8, r: 1.2 },
  objets: [
    { id: 'paillasson', type: 'paillasson', x: 0, z: 3.05 },
    { id: 'pierre', type: 'pierre-curling', x: 0, y: .05, z: 3.02 },
    { id: 'pierre-nain', type: 'pierre-curling', x: 0, z: -2.88, couleur: 'bleu' },
    { id: 'bordG', type: 'rail-piste', x: -.76, z: -.4 },
    { id: 'bordD', type: 'rail-piste', x: .76, z: -.4 },
    { id: 't1', type: 'tabouret', x: -2, z: .2, taille: [1.1, .8, 1.1], fixe: true },
    { id: 'bonbonne', type: 'bonbonne', x: -2, z: .2, sur: 't1' },
    { id: 't2', type: 'tabouret', x: 2, z: .2, taille: [1.1, .8, 1.1], fixe: true },
    { id: 'jarre', type: 'jarre-huile', x: 2, z: .2, sur: 't2' }
  ],
  buts: [{ type: 'plusPres', objet: 'pierre', que: 'pierre-nain', x: 0, z: -1.8, r: 1.2, texte: 'Ta pierre plus près que celle du nain' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 3, texte: 'En trois tirs' }, { intacts: ['jarre'], texte: 'Sans une goutte d’huile' }],
  evident: ['pierre', 'pierre-nain'],
  blagues: ['Le nain fait un tour d’honneur. Il est long, il a de petites jambes.', 'Zéro point. Le canard a été généreux.'],
  bravo: 'Le nain demande à revoir le ralenti.',
  solutions: [
    { nom: 'Dans les règles', tirs: [{ munition: 'boule', plateau: -11, inclinaison: 13, puissance: .5 }, { munition: 'neige', plateau: 0, inclinaison: 8, puissance: .35 }, { munition: 'enclume', plateau: 0, inclinaison: -5, puissance: .6 }] },
    { nom: 'Le salon de coiffure', tirs: [{ munition: 'boule', plateau: 11, inclinaison: 12.5, puissance: .5 }, { munition: 'enclume', plateau: 0, inclinaison: -5, puissance: .6 }] },
    { nom: 'La pierre flambée', tirs: [{ munition: 'boule', plateau: 11, inclinaison: 12.5, puissance: .5 }, { munition: 'bombe', plateau: 0, inclinaison: -7.5, puissance: .4 }] }
  ]
});
