FC.niveaux.push({
  id: 'pharaon', numero: 13, nom: 'La sieste du pharaon', decor: 'tombeau', vue: { tangage: .2, lacet: .17 },
  phrase: 'Il dort sur son sable depuis quatre mille ans. Descends-le. À plat.',
  munitions: { colle: 2, retard: 2, eau: 1, braise: 1 },
  objets: [
    { id: 'piedG', type: 'pied-pierre', x: -1.5, z: -.4 },
    { id: 'piedD', type: 'pied-pierre', x: 1.5, z: -.4 },
    { id: 'caisse', type: 'caisse-sable', x: 0, y: 1.25, z: -.4, tas: { x0: -1.55, x1: 1.55, fond: .15, haut: 1.9, trous: [{ x: 0, par: 'cire', debit: .22 }, { x: -1, y: .3, z: .7, par: 'bondeG', debit: .09 }, { x: 1, y: .3, z: .7, par: 'bondeD', debit: .09 }] } },
    { id: 'sarcophage', type: 'sarcophage', x: 0, y: 3.3, z: -.4, repose: 'caisse' },
    { id: 'bondeG', type: 'bonde', x: -1, y: 1.6, z: .38, rx: 90 },
    { id: 'bondeD', type: 'bonde', x: 1, y: 1.6, z: .38, rx: 90 },
    { id: 'cire', type: 'bouchon-cire', x: 0, y: .87, z: -.4 },
    { id: 'lampe', type: 'lampe-tombeau', x: 0, z: -.4 },
    { id: 'marche', type: 'socle', x: 0, z: .75, taille: [2.6, .3, .25] },
    { id: 'momie', type: 'momie', x: -4.3, z: .2 },
    { id: 'v1', type: 'canope', x: -3, z: .3 }, { id: 'v2', type: 'canope', x: -2.5, z: -.3 },
    { id: 'v3', type: 'canope', x: 2.5, z: -.3 }, { id: 'v4', type: 'canope', x: 3, z: .3 }
  ],
  buts: [{ type: 'atteindre', objet: 'sarcophage', zone: { y1: 2.74 }, tenir: 1, texte: 'Le sarcophage descendu, bien à plat' }],
  epargner: [{ objet: 'sarcophage', penche: 15 }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['v1', 'v2', 'v3', 'v4'], texte: 'Les quatre vases sont intacts' }],
  evident: ['bondeG', 'bondeD', 'sarcophage'],
  echecs: { penche: 'Quatre mille ans de sommeil. Il est de mauvais poil.', munitions: 'Il ronfle. Là-haut.' },
  blagues: ['La momie ouvre un œil. Un seul, l’autre est dans un vase.', 'Quatre mille ans de sommeil. Il est de mauvais poil.'],
  bravo: 'Il s’est retourné. Il a dit « encore cinq siècles ».',
  solutions: [
    { nom: 'La veilleuse', tirs: [{ munition: 'braise', plateau: 0, inclinaison: 7.2, puissance: .5 }] },
    { nom: 'Les deux Pots-de-colle', tirs: [{ munition: 'colle+retard', plateau: -5.4, inclinaison: 16.4, puissance: .5 }, { munition: 'colle+retard', plateau: 5.4, inclinaison: 16.4, puissance: .5, attendre: 3.6 }] },
    { nom: 'Le bricolage', tirs: [{ munition: 'colle+retard', plateau: -5.4, inclinaison: 16.4, puissance: .5 }, { munition: 'eau', plateau: -5.4, inclinaison: 21, puissance: .5, attendre: 7 }, { munition: 'colle+retard', plateau: 5.4, inclinaison: 16.4, puissance: .5, attendre: 2 }] }
  ]
});
