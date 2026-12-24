FC.niveaux.push({
  id: 'canard', numero: 4, nom: 'Le canard surgelé', decor: 'bain', creuset: true,
  phrase: 'Le canard a voulu essayer le congélateur. Gelé, il casse. Deux boules, zéro choc.',
  munitions: { braise: 1, souffle: 1 },
  objets: [
    { id: 'p1', type: 'pilier-brique', x: -.92, z: 1.2 },
    { id: 'p2', type: 'pilier-brique', x: .92, z: 1.2 },
    { id: 'plaque', type: 'plaque-fonte', x: 0, y: 1.2, z: 1.2 },
    { id: 'bucher', type: 'bucher', x: 0, z: 1.2 },
    { id: 'bain', type: 'baignoire', x: 0, z: -1.5 },
    { id: 'mur', type: 'mur-carrele', x: 0, z: -2.7 },
    { id: 'bloc', type: 'canard-glace', x: 0, y: 1.36, z: 1.2 }
  ],
  buts: [{ type: 'etat', objet: 'canard', champ: 'delivre', min: 1, texte: 'Sors le canard de la glace' }],
  epargner: [{ objet: 'canard', de: ['casse', 'feu', 'tombe'] }],
  temoins: ['nain', 'vautour'],
  etoiles: [{ temps: 12, texte: 'En moins de douze secondes' }, { dans: ['canard', 'bain'], texte: 'Le canard finit dans le bain' }],
  evident: ['bloc'],
  blagues: ['Canard en 212 pièces. À partir de 3 ans.', 'Il fait toujours moins douze. Le canard aussi.'],
  bravo: 'Il a gardé la serviette. On n’a rien dit.',
  solutions: [
    { nom: 'Le bain', tirs: [{ munition: 'braise', plateau: 0, inclinaison: .5, puissance: .4 }, { munition: 'souffle', plateau: 0, inclinaison: 16.5, puissance: .5 }] },
    { nom: 'Le barbecue', tirs: [{ munition: 'braise', plateau: 0, inclinaison: .5, puissance: .4 }, { munition: 'souffle', plateau: 0, inclinaison: 1.5, puissance: .4, attendre: 6 }] },
    { nom: 'Le sèche-cheveux', tirs: [{ munition: 'braise+souffle', plateau: 0, inclinaison: 1, puissance: .4 }] }
  ]
});
