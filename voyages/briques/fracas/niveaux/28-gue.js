FC.niveaux.push({
  id: 'banquise-pont', numero: 28, nom: 'Le gué', decor: 'banquise', vue: { tangage: .3 }, mur: true,
  phrase: 'Le courrier part. Il est retenu par une ficelle, et séparé de la poste par un trou.',
  munitions: { neige: 1, boule: 2 },
  objets: [
    { id: 'rive', type: 'banc-glace', x: -2.9, y: .26, z: -.8, rz: -11, taille: [3.4, .3, 1.4] },
    { id: 'quai', type: 'banc-glace', x: 2.9, y: .1, z: -.8, taille: [3.4, .3, 1.4] },
    { id: 'butee', type: 'socle', x: 4.75, z: -.8, taille: [.3, 1.5, 2], fixe: true },
    { id: 'mare', type: 'trou-eau', x: 0, y: -.1, z: -.8, taille: [2.4, .55, 1.5] },
    { id: 'luge', type: 'traineau', x: -3.2, y: .87, z: -.8, rz: -11 },
    { id: 'piquet', type: 'piquet', x: -4.5, y: 1.1, z: -.8, fixe: true },
    { id: 'poste', type: 'brique-neige', x: 3.4, y: .5, z: -1.4, fixe: true },
    { id: 'c1', type: 'bonhomme-neige', x: -5.2, z: -1.4, fixe: true },
    { id: 'c2', type: 'pingouin', x: 5.4, z: -2, fixe: true },
    { id: 'c3', type: 'brique-neige', x: -4.9, y: 0, z: .6, fixe: true }
  ],
  liens: [{ id: 'amarre', type: 'corde', a: 'luge', b: 'piquet', pa: [-.5, .3, 0], pb: [0, .5, 0] }],
  buts: [{ type: 'atteindre', objet: 'luge', zone: { x0: 1.0, y0: .4 }, tenir: .8, texte: 'Le courrier à la poste' }],
  epargner: [{ objet: 'luge', plonge: 'mare' }, { objet: 'luge', de: ['tombe'] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { temps: 25, texte: 'Avant la levée' }],
  evident: ['luge'],
  echecs: { plouf: 'Les cartes postales sont en train de lire.' },
  blagues: ['Cachet de la poste : mouillé.'], bravo: 'Le facteur est vexé : il a mis trois ans à pied.',
  solutions: [
    { nom: 'La patinoire postale', tirs: [{ munition: 'neige', plateau: 0, inclinaison: 6.7, puissance: .5 }, { munition: 'boule', plateau: -18.9, inclinaison: 15.3, puissance: .6 }] },
    { nom: 'Geler de biais', tirs: [{ munition: 'neige', plateau: -3, inclinaison: 6.7, puissance: .5 }, { munition: 'boule', plateau: -18.9, inclinaison: 15.3, puissance: .6 }] }
  ]
});
