(function () {
  FC.niveaux.push({
    id: 'souris', numero: 35, nom: 'La souris et l’horloge', decor: 'grenier', vue: { tangage: .22 }, mur: true,
    phrase: 'La souris veut descendre. La trappe attend le coup de gong. Le foyer, lui, attend la souris.',
    munitions: { boule: 2, eau: 1, sable: 1 },
    objets: [
      { id: 'horloge', type: 'comtoise', x: 0, z: -1.7 },
      { id: 'gong', type: 'gong', x: -.48, y: .8, z: -1.6, ry: 90 },
      { id: 'ecran', type: 'paroi', x: -.9, z: -.75, taille: [1.5, 1.9, .14], fixe: true },
      { id: 'balancier', type: 'boulet', x: -2.3, y: 1.8, z: -1.6, masse: 6 },
      { id: 'pivot', type: 'crochet', x: -.35, y: 3.55, z: -1.6 },
      { id: 'attache', type: 'crochet', x: -4.6, y: 2.15, z: -1.6 },
      { id: 'trappe', type: 'trappe', x: 1.75, y: 2.2, z: -1.6, taille: [1.2, .12, 1] },
      { id: 'mur1', type: 'pilier-brique', x: 2.5, z: -1.6, taille: [.3, 2.32, 1.1] },
      { id: 'mimi', type: 'souris', x: 1.75, y: 2.32, z: -1.6 },
      { id: 'grille', type: 'grille', x: 1.75, y: 2.32, z: -1.02, taille: [1.35, .75, .08] },
      { id: 'toit', type: 'etagere', x: 1.8, y: 3.07, z: -1.55, taille: [1.7, .14, 1.3] },
      { id: 'foyer', type: 'foyer', x: 1.82, z: -1.6, taille: [1.25, .34, 1.1], feu: 1 },
      { id: 'dosseret', type: 'butee-pierre', x: 1.82, z: -.9, taille: [1.3, .4, .2] },
      { id: 'phono', type: 'phono', x: -5, z: .2 }, { id: 'malles', type: 'valise', x: 4.6, z: -1.8 }, { id: 'malles2', type: 'valise', x: 4.55, y: .34, z: -1.8, ry: -12 },
      { id: 'buste', type: 'buste', x: 3.8, z: -.4 }, { id: 'ch', type: 'boite-chapeaux', x: -4, z: -2.6 }
    ],
    liens: [
      { id: 'tige', type: 'corde', a: 'balancier', b: 'pivot', pa: [0, .5, 0], longueur: 2.15 },
      { id: 'retient', type: 'corde', a: 'balancier', b: 'attache', pa: [-.5, 0, 0], longueur: 2.05 },
      { type: 'commande', a: 'gong', b: 'trappe' }
    ],
    buts: [{ type: 'declencher', objet: 'gong', texte: 'L’horloge sonne' }, { type: 'atteindre', objet: 'mimi', zone: { y1: 1.3 }, tenir: .8, texte: 'La souris est descendue' }],
    epargner: [{ objet: 'mimi', de: ['feu'] }, { objet: 'buste' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { intacts: ['buste'], texte: 'Le buste n’a rien vu' }],
    evident: ['gong', 'mimi'],
    echecs: { brule: 'Souris flambée. La recette n’était pas prévue.' },
    blagues: ['La souris regarde l’heure. Elle soupire.', 'Le gong n’a pas entendu parler de toi.'],
    bravo: 'Dong. La souris atterrit dans la cendre froide. Elle éternue.',
    solutions: [
      { nom: 'D’abord le foyer', tirs: [{ munition: 'eau', plateau: 8.2, inclinaison: 7.2, puissance: 0.5 }, { munition: 'boule', plateau: -15.8, inclinaison: 18.2, puissance: 0.6, attendre: 2 }] },
      { nom: 'Le marchand de sable', tirs: [{ munition: 'sable', plateau: 8.2, inclinaison: 7.5, puissance: 0.5 }, { munition: 'boule', plateau: -15.8, inclinaison: 18.2, puissance: 0.6, attendre: 2 }] }
    ]
  });
})();
