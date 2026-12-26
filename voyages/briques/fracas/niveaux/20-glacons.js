FC.niveaux.push({
  id: 'glacons', numero: 20, nom: 'Trois glaçons, un sirop', decor: 'cuisine', vue: { tangage: .25 }, mur: true,
  phrase: 'Trois glaçons au sirop. L’oncle veut du sirop. Sans les glaçons.',
  munitions: { braise: 2, boule: 2 },
  objets: [
    { id: 'p1', type: 'pilier-brique', x: -1.6, z: -1 },
    { id: 'p2', type: 'pilier-brique', x: 1.6, z: -1 },
    { id: 'gril', type: 'gril', x: 0, y: 1.2, z: -1 },
    { id: 'feu', type: 'bucher', x: 0, z: -1, taille: [1.5, .7, 1.1] },
    { id: 'g1', type: 'bloc-sirop', x: -.8, y: 1.36, z: -1 },
    { id: 'g2', type: 'bloc-sirop', x: .5, y: 1.36, z: -1 },
    { id: 'pente', type: 'pente', x: -2.75, y: 1.62, z: -1, rz: -11 },
    { id: 'cale', type: 'cale', x: -1.95, y: 1.55, z: -1, rz: -11 },
    { id: 'g3', type: 'bloc-sirop', x: -3, y: 1.85, z: -1, rz: -11 }
  ],
  liens: [{ id: 'clou', type: 'soudure', a: 'cale', b: 'pente', resistance: 12 }],
  buts: [{ type: 'fondre', objet: 'g1', texte: 'Premier glaçon' }, { type: 'fondre', objet: 'g2', texte: 'Deuxième glaçon' }, { type: 'fondre', objet: 'g3', texte: 'Troisième glaçon' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { temps: 25, texte: 'Avant que l’oncle s’impatiente' }],
  evident: ['g1', 'g2', 'g3'],
  blagues: ['Le sirop est toujours sous la banquise.', 'Un glaçon survivant. Il nargue.'],
  bravo: 'Du sirop chaud. Personne n’avait demandé ça.',
  solutions: [
    { nom: 'La descente', tirs: [{ munition: 'boule', plateau: -10.5, inclinaison: 11.5, puissance: .92 }, { munition: 'braise', plateau: -2.1, inclinaison: 10, puissance: .5 }] },
    { nom: 'Le gril d’abord', tirs: [{ munition: 'braise', plateau: 2.9, inclinaison: 7.8, puissance: .51 }, { munition: 'boule', plateau: -9.1, inclinaison: 12.1, puissance: .83 }] }
  ]
});
