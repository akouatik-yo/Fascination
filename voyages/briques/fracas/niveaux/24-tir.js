FC.niveaux.push({
  id: 'manege', numero: 24, nom: 'Le tir forain', decor: 'foire', vue: { tangage: .22 }, mur: true,
  phrase: 'Trois cibles, trois boules et un forain malhonnête. Il a mis des bâches devant.',
  munitions: { grappe: 1, rebond: 1, boule: 1 },
  objets: [
    { id: 'c1', type: 'cible-foraine', x: -3, y: .9, z: -2.2 },
    { id: 'c2', type: 'cible-foraine', x: 0, y: 1.1, z: -3 },
    { id: 'c3', type: 'cible-foraine', x: 3, y: .9, z: -2.2 },
    { id: 'p1', type: 'poteau-foire', x: -3, z: -2.4 }, { id: 'p2', type: 'poteau-foire', x: 3, z: -2.4 },
    { id: 'bache', type: 'bache-foraine', x: 0, z: -1.2 },
    { id: 'tr', type: 'trampoline-forain', x: 0, z: .3 },
    { id: 'lot', type: 'nounours', x: 5, z: -1 }
  ],
  buts: [{ type: 'toucher', objet: 'c1', texte: 'Cible de gauche' }, { type: 'toucher', objet: 'c2', texte: 'Cible cachée' }, { type: 'toucher', objet: 'c3', texte: 'Cible de droite' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { intacts: ['lot'], texte: 'Le gros lot est intact' }],
  evident: ['c2'],
  blagues: ['Le forain rit. Il a un système.'], bravo: 'Le forain remballe, en pleurant un peu.',
  solutions: [
    { nom: 'Par-dessus la bâche', tirs: [{ munition: 'boule', plateau: 0.2, inclinaison: 16.5, puissance: .66 }, { munition: 'grappe', plateau: 10, inclinaison: 10.7, puissance: .84 }, { munition: 'rebond', plateau: -12.4, inclinaison: 14.2, puissance: .53 }] }
  ]
});
