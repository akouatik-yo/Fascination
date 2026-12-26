(function () {
  var o = [];
  FC.traine(o, 'a', [[-4.3, 1], [-2, 1], [-.9, 0], [-.45, -.7], [-.3, -1.3]]);
  FC.traine(o, 'b', [[1.15, -1.45], [3.6, -1.45]]);
  o.push({ id: 'feux', type: 'boite-feux', x: 4.2, z: -1.45 },
    { id: 'toit', type: 'socle', x: 3.05, y: .66, z: -1.5, taille: [4.1, .16, 1.6] },
    { id: 'jupe', type: 'butee-pierre', x: 3.05, z: -.75, taille: [4.1, .4, .14] },
    { id: 'fond', type: 'butee-pierre', x: 3.05, z: -2.25, taille: [4.1, .66, .14] },
    { id: 'etagere', type: 'console', x: .55, y: 1.15, z: -.75, taille: [.7, .12, .45] },
    { id: 'bordure', type: 'cale', x: .98, z: -1.5, taille: [.14, .28, 1.4], fixe: true },
    { id: 'arret', type: 'butee-pierre', x: .4, z: -1.95, taille: [1.7, 1.7, .14] },
    { id: 'chapeaux', type: 'boite-chapeaux', x: .55, y: 1.27, z: -.8, taille: [1.15, .6, .85] },
    { id: 'buste', type: 'buste', x: -3.2, z: -1.6 }, { id: 'phono', type: 'phono', x: 5.4, z: .4 },
    { id: 'v1', type: 'valise', x: -5, z: -1.8 }, { id: 'v2', type: 'valise', x: -5, y: .34, z: -1.8, ry: 20 },
    { id: 'cheval', type: 'cheval-bascule', x: 1.6, z: -3 });
  FC.niveaux.push({
    id: 'meche', numero: 34, nom: 'La mèche lente', decor: 'grenier', vue: { tangage: .34 }, mur: true,
    phrase: 'Les feux du mariage de 1971 attendent toujours. La traînée de poudre a un trou. Le mariage aussi en avait.',
    munitions: { braise: 1, boule: 2 }, objets: o,
    buts: [{ type: 'exploser', objet: 'feux', texte: 'Les feux de 1971 partent enfin' }],
    epargner: [{ objet: 'buste' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { tirs: 1, texte: 'En un seul tir' }],
    evident: ['feux', 'a0'],
    blagues: ['Pschitt. La poudre s’arrête au trou. Elle ne saute pas.', 'Cinquante ans d’attente. Encore un petit effort.'],
    bravo: 'Boum ! La mariée de 1971 est enfin satisfaite.',
    solutions: [
      { nom: 'Le carton en flammes', tirs: [{ munition: 'braise', plateau: 2.6, inclinaison: 22.6, puissance: 0.47 }] },
      { nom: 'La mèche lente', tirs: [{ munition: 'boule', plateau: 2.6, inclinaison: 21.9, puissance: 0.32 }, { munition: 'braise', plateau: -21.3, inclinaison: 5.4, puissance: 0.37, attendre: 3 }] }
    ]
  });
})();
