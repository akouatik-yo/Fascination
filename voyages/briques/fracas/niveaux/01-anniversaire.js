FC.niveaux.push({
  id: 'anniversaire', numero: 1, nom: 'Joyeux anniversaire, Anatole', decor: 'fete', vue: { tangage: .2 },
  phrase: 'L’oncle Anatole a cent deux ans et plus beaucoup de souffle. Aide-le.',
  munitions: { boule: 1, souffle: 2 },
  objets: [
    { id: 'table', type: 'table-roulante', x: 0, z: .3 },
    { id: 'gateau', type: 'gateau-anniversaire', x: 0, y: .82, z: .3 },
    { id: 'cloche', type: 'cloche-verre', x: 0, y: 2.7, z: .3, rx: 180 },
    { id: 'tabouret', type: 'tabouret', x: -3.4, z: .3, taille: [1.3, .9, 1.3], fixe: true },
    { id: 'sac', type: 'sac-lest', x: -3.4, z: .3, sur: 'tabouret' },
    { id: 'coussin', type: 'bourrelet', x: 0, z: -3.6 }
  ],
  liens: [
    { id: 'glacage', type: 'soudure', a: 'gateau', b: 'table', resistance: 1e9 },
    { id: 'frein', type: 'soudure', a: 'table', resistance: 8, cale: true },
    { id: 'corde', type: 'poulie', a: 'cloche', b: 'sac', pa: [0, -.5, 0], pb: [0, .5, 0], monde: [0, 6, .3], monde2: [-3.4, 6, .3] }
  ],
  buts: [{ type: 'soufflerTout', objet: 'gateau', texte: 'Souffle les douze bougies' }],
  epargner: [{ objet: 'gateau', de: ['casse', 'renverse', 'tombe', 'eau'] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['cloche'], texte: 'La cloche est intacte' }],
  evident: ['gateau'],
  blagues: ['Il reste du gâteau. Sur le mur.', 'Anatole souffle encore. Une bougie a bougé.'],
  bravo: 'Cent deux ans, et pas une dent sur le glaçage.',
  solutions: [
    { nom: 'La cloche', tirs: [{ munition: 'boule', plateau: -18.4, inclinaison: 12.5, puissance: .55 }] },
    { nom: 'Les deux joues', tirs: [{ munition: 'souffle', plateau: -2.9, inclinaison: 13.5, puissance: .4 }, { munition: 'souffle', plateau: 2.9, inclinaison: 13.5, puissance: .4, attendre: 1.2 }] },
    { nom: 'Le gâteau fusée', tirs: [{ munition: 'boule', plateau: 0, inclinaison: -1.9, puissance: .9 }] }
  ]
});
