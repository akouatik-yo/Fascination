FC.niveaux.push({
  id: 'artifice', numero: 18, nom: 'Le bouquet final', decor: 'fete', vue: { tangage: .22 }, mur: true,
  phrase: 'Le feu d’artifice est prêt. La mèche n’est pas allumée. Anatole, lui, a du vieux papier.',
  munitions: { boule: 2, souffle: 1 },
  objets: [
    { id: 'brasero', type: 'brasero-fixe', x: -2.3, z: -.6 },
    { id: 'journaux', type: 'gros-journal', x: -1.05, z: .9 },
    { id: 'amorce', type: 'amorce', x: -.15, z: -.6 },
    { id: 'bouquet', type: 'bouquet', x: 2.9, z: -.6 },
    { id: 'butee', type: 'butee-pierre', x: -.9, z: -1.25 },
    { id: 'gateau', type: 'gateau', x: -4.6, z: -.6 }
  ],
  liens: [{ id: 'meche', type: 'meche', a: 'amorce', b: 'bouquet', duree: 3 }],
  buts: [{ type: 'exploser', objet: 'bouquet', texte: 'Allume le bouquet final' }],
  epargner: [{ objet: 'gateau' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['gateau'], texte: 'Le gâteau n’a rien vu' }],
  evident: ['bouquet'],
  blagues: ['La mèche attend. Elle a la patience d’Anatole.'],
  bravo: 'Boum. Le nain a perdu son bonnet, il est ravi.',
  solutions: [
    { nom: 'Les vieux journaux', tirs: [{ munition: 'boule', plateau: -5.9, inclinaison: 3, puissance: .42 }] },
    { nom: 'Le courant d’air', tirs: [{ munition: 'souffle', plateau: -5.9, inclinaison: 2.7, puissance: .4 }] }
  ]
});
