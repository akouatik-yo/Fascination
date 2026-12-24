FC.niveaux.push({
  id: 'odette', numero: 15, nom: 'Elle arrive !', decor: 'salon', mur: true, vue: { tangage: .24, lacet: .1 }, minuteur: 90, tirs: 4,
  phrase: 'La clé tourne. Trois bêtises dans ce salon. Qu’elle n’en voie AUCUNE.',
  munitions: { boule: 2, eau: 1, neige: 1, souffle: 1, mousse: 1, colle: 1, aimant: 1 },
  objets: [
    { id: 'porte', type: 'porte-vitree', x: 4.5, z: -3.6 },
    { id: 'ferrure', type: 'ferrure', x: 3.95, y: 1.35, z: -3.46 },
    { id: 'rideau', type: 'rideau', x: 4.5, y: 3.25, z: -3.05 },
    { id: 'taquet', type: 'taquet', x: 2.7, y: 3.2, z: -3.05 },
    { id: 'corbeille', type: 'corbeille', x: -3.9, z: .2 },
    { id: 'portrait', type: 'portrait-penche', x: -1.64, y: 2.27, z: -1.9, rz: 23 },
    { id: 'chevalet', type: 'potence', x: -2, y: 4.2, z: -2.15, taille: [.3, .3, .3] },
    { id: 'pied-chevalet', type: 'piquet', x: -2, z: -2.2, taille: [.14, 4.3, .14] },
    { id: 'chapeau', type: 'chapeau-perdu', x: -2.71, y: 4.1, z: -1.62, rz: 23 },
    { id: 'canape', type: 'canape', x: -.4, z: -1.2 },
    { id: 'e1', type: 'eclat-vase', x: .3, z: .7 }, { id: 'e2', type: 'eclat-vase', x: .65, z: .5, ry: 40 }, { id: 'e3', type: 'eclat-vase', x: .1, z: .45, ry: 70 },
    { id: 'multiprise', type: 'multiprise', x: 3, z: .9 },
    { id: 'lampadaire', type: 'lustre', x: 2.4, z: -2.2 }
  ],
  liens: [
    { id: 'clou', type: 'charniere', a: 'portrait', pa: [0, .46, 0], axe: 'z' },
    { id: 'patere', type: 'soudure', a: 'chapeau', b: 'portrait', resistance: 40, decroche: 1 },
    { type: 'fil', a: 'multiprise', b: 'lampadaire' },
    { type: 'commande', a: 'taquet', b: 'rideau' }
  ],
  buts: [{ type: 'cacher', porte: 'porte', texte: 'Tante Odette n’y voit rien', betises: [{ objet: 'corbeille', repare: 'eteint', texte: 'le feu' }, { objet: 'portrait', repare: 'droit', texte: 'le portrait' }, { objets: ['e1', 'e2', 'e3'], texte: 'le vase' }] }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { reste: 45, texte: 'Bien avant qu’elle entre' }],
  evident: ['corbeille', 'portrait', 'e1'],
  echecs: { vue: 'Elle n’a rien dit. C’est pire.', munitions: 'Il reste une bêtise. Elle, elle a l’œil.' },
  blagues: ['Elle n’a rien dit. C’est pire.', 'Le canard te montre du doigt. Il n’a pas de doigt.'],
  bravo: '« C’est… propre. » Puis elle voit le canon.',
  solutions: [
    { nom: 'Le rangement', tirs: [{ munition: 'eau', plateau: -20.6, inclinaison: 7.4, puissance: .4 }, { munition: 'boule', plateau: -12.3, inclinaison: 33, puissance: .6 }, { munition: 'souffle', plateau: 2.1, inclinaison: -1.8, puissance: .5 }] },
    { nom: 'Rideau !', tirs: [{ munition: 'eau', plateau: -20.6, inclinaison: 7.4, puissance: .4 }, { munition: 'boule', plateau: 11, inclinaison: 26.9, puissance: .6 }] },
    { nom: 'Le noir', tirs: [{ munition: 'neige', plateau: -20.6, inclinaison: 7.4, puissance: .4 }, { munition: 'eau', plateau: 16.8, inclinaison: 2.6, puissance: .4 }] },
    { nom: 'Porte condamnée', tirs: [{ munition: 'aimant+colle', plateau: 15.3, inclinaison: 17, puissance: .6 }] }
  ]
});
