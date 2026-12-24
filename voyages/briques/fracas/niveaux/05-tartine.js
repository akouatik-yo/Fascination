FC.niveaux.push({
  id: 'tartine', numero: 5, nom: 'La tartine', decor: 'cuisine', vue: { tangage: .26 }, tirs: 1,
  phrase: 'Un seul tir. Sept candidates. Le petit déjeuner est à ce prix.',
  munitions: { boule: 1, plume: 1, rebond: 1, neige: 1, eau: 1, sable: 1, retard: 1 },
  objets: [
    { id: 'grillepain', type: 'grille-pain-geant', x: -.4, z: -.3 },
    { id: 'dosseret', type: 'dosseret', x: 2, y: 1.2, z: -1.22 },
    { id: 'coupelle', type: 'coupelle', x: 2, y: 1.15, z: -.3 },
    { id: 'console', type: 'console', x: 2, y: 3.9, z: .75, taille: [1, .12, .8] },
    { id: 'farine', type: 'sac-farine', x: 2, z: .75, sur: 'console' },
    { id: 'assiette', type: 'assiette', x: -4, z: .1 }
  ],
  liens: [{ id: 'tige', type: 'glissiere', a: 'coupelle', axe: 'y', min: -.5, max: 0 }],
  buts: [{ type: 'griller', objet: 'grillepain', texte: 'Une tartine dorée. Pas noire.' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ zone: ['tartine', { x0: -5.1, x1: -2.9, y1: 1 }], texte: 'La tartine est dans l’assiette' }, { sansFusion: true, texte: 'Sans passer par le creuset' }],
  evident: ['coupelle'],
  echecs: { charbon: 'Charbon de bois, confiture d’abricot.', pale: 'Du pain tiède. Anatole mâche, par politesse.', munitions: 'Pas de tartine. Il reste des biscottes. Molles.' },
  blagues: ['Charbon de bois, confiture d’abricot.'],
  bravo: 'Dorée des deux côtés. Anatole pleure un peu.',
  solutions: [
    { nom: 'La Dormeuse', tirs: [{ munition: 'sable', plateau: 9.4, inclinaison: 24.1, puissance: .4 }] },
    { nom: 'Le Gros Glaçon', tirs: [{ munition: 'neige+eau', plateau: 9.4, inclinaison: 24.1, puissance: .4 }] },
    { nom: 'Le sac de farine', tirs: [{ munition: 'boule', plateau: 11.5, inclinaison: 36, puissance: .7 }] },
    { nom: 'Le Réveil', tirs: [{ munition: 'retard', plateau: 9.4, inclinaison: 24.1, puissance: .4 }] }
  ]
});
