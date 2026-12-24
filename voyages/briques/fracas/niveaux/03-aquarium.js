FC.niveaux.push({
  id: 'aquarium', numero: 3, nom: 'L’aquarium de tante Odette', decor: 'theatre',
  phrase: 'Le coffre est derrière la vaisselle, la vaisselle est sous l’aquarium, l’aquarium est près du feu. Bonne chance.',
  munitions: { boule: 1, eau: 1, neige: 1 },
  objets: [
    { id: 'pied', type: 'pied-fer', x: -4.66, y: 0, z: .35, taille: [.2, 3.1, 1.6] },
    { id: 'estrade', type: 'estrade', x: 1.6, z: -.6 },
    { id: 'coffre', type: 'coffre-ressort', x: 1.6, z: -.6, sur: 'estrade' },
    { id: 'A', type: 'carton-vaisselle', x: 1.6, z: .8, taille: [1.5, 1.3, 1.4], mouille: .27 },
    { id: 'B', type: 'carton-vaisselle', x: 1.6, z: .8, sur: 'A', taille: [1.5, 1.3, 1.4], mouille: .27 },
    { id: 'C', type: 'carton-vaisselle', x: -.3, z: 1.9 },
    { id: 'etagere', type: 'etagere-ciree', x: -1.05, y: 2.526, z: .35, rz: -5 },
    { id: 'aquarium', type: 'aquarium-odette', x: -2, y: 2.94, z: -.2, rz: -5 },
    { id: 'poisson', type: 'poisson', dans: 'aquarium' },
    { id: 'feu', type: 'brasero-haut', x: 4, z: -.15 },
    { id: 'parefeu', type: 'pare-feu', x: 4.15, z: -.15 }
  ],
  liens: [{ id: 'gond', type: 'charniere', a: 'etagere', pa: [-.5, 0, 0], axe: 'z', max: 3 }],
  buts: [{ type: 'eteindre', objet: 'feu', texte: 'Éteins le brasero' }, { type: 'etat', objet: 'coffre', champ: 'ouvert', min: 1, texte: 'Ouvre le coffre' }],
  epargner: [{ objets: ['A', 'B', 'C'], champ: 'dedans', faut: 2 }, { objet: 'poisson', au_sec: 15, de: ['tombe'] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { pleins: ['A', 'B', 'C'], texte: 'Pas une assiette cassée' }],
  evident: ['feu', 'B', 'coffre', 'A'],
  blagues: ['Service de douze. Il en reste un.', 'Tante Odette comptera les assiettes. Elle les compte toujours.', 'Le poisson a tout vu.'],
  bravo: 'Dans le coffre : une boîte de nourriture pour poisson.',
  solutions: [
    { nom: 'La petite fuite', tirs: [{ munition: 'boule', plateau: -10.8, inclinaison: 40, puissance: .34 }] },
    { nom: 'Arroser la gouttière', tirs: [{ munition: 'eau', plateau: 2, inclinaison: 30.4, puissance: .41 }] },
    { nom: 'Le poisson pané', tirs: [{ munition: 'neige', plateau: -10.8, inclinaison: 36, puissance: .41 }, { munition: 'eau', plateau: 2, inclinaison: 30.4, puissance: .41, attendre: { evenement: 'eteint', id: 'feu' } }] },
    { nom: 'Le bourrin organisé', tirs: [{ munition: 'boule', plateau: -10.8, inclinaison: 28.5, puissance: .8 }, { munition: 'eau', plateau: 2, inclinaison: 30.4, puissance: .41, attendre: 2 }] }
  ]
});
