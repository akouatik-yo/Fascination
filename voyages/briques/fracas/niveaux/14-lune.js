FC.niveaux.push({
  id: 'lune', numero: 14, nom: 'Le canard et la lune', decor: 'lune', vue: { tangage: .12, lacet: .27, zoom: .88, dy: .5 },
  phrase: 'Il veut y aller. On ne discute pas avec un canard.',
  munitions: { braise: 1, huile: 1, verre: 1, souffle: 2, boule: 1 },
  objets: [
    { id: 'ballon', type: 'aerostat', x: 1.1, y: .05, z: .1 },
    { id: 'canard', type: 'canard', x: 1.1, y: .14, z: .1, taille: [.5, .5, .55] },
    { id: 'lestG', type: 'lest', x: -.1, z: .1 }, { id: 'lestD', type: 'lest', x: 2.3, z: .1 },
    { id: 'lune', type: 'lune-filet', x: 1.1, y: 4.05, z: -2.2 },
    { id: 'sac', type: 'sac-contrepoids', x: 4.6, z: -1.2 }
  ],
  liens: [
    { id: 'cordeG', type: 'corde', a: 'lestG', b: 'ballon', pa: [.4, .5, 0], pb: [-.2, -.36, 0] },
    { id: 'cordeD', type: 'corde', a: 'lestD', b: 'ballon', pa: [-.4, .5, 0], pb: [.2, -.36, 0] },
    { id: 'amarre', type: 'corde', a: 'ballon', pa: [0, -.5, 0], monde: [1.1, .02, .1], longueur: 4.4, incoupable: true },
    { id: 'poulie', type: 'poulie', a: 'lune', b: 'sac', pa: [0, .5, 0], pb: [0, .5, 0], monde: [1.1, 6.4, -2.2], monde2: [4.6, 6.4, -1.2], incoupable: true }
  ],
  buts: [{ type: 'attraper', objet: 'canard', par: 'lune', texte: 'Le canard sur la lune' }],
  epargner: [{ objet: 'ballon', de: ['casse', 'feu'] }, { objet: 'canard', de: ['tombe', 'feu'] }],
  temoins: ['nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { sans: 'huile', texte: 'Sourcils intacts' }],
  evident: ['ballon', 'canard'],
  echecs: { casse: 'Pfffuit. Le canard regarde le ciel. Longtemps.', brule: 'Il a brillé. Brièvement.', munitions: 'Le ballon est monté. Le canard regarde. Ou l’inverse.' },
  blagues: ['Le vautour, cosmonaute, espérait y aller.', 'Le ballon est monté. Le canard regarde. Ou l’inverse.'],
  bravo: 'Un petit pas pour lui. Il en fait d’autres, il cherche du pain.',
  solutions: [
    { nom: 'L’aéronaute', tirs: [{ munition: 'braise', plateau: 5.8, inclinaison: 14.6, puissance: .4 }, { munition: 'boule', plateau: 0.5, inclinaison: 2.6, puissance: .5 }, { munition: 'souffle', plateau: 6, inclinaison: 38.5, puissance: .6, attendre: 14 }] },
    { nom: 'Pleins gaz', tirs: [{ munition: 'braise+huile', plateau: 5.8, inclinaison: 14.6, puissance: .4 }, { munition: 'souffle', plateau: 6, inclinaison: 38.5, puissance: .6, attendre: 10 }] },
    { nom: 'La lune descend', tirs: [{ munition: 'boule', plateau: 21.4, inclinaison: 6.7, puissance: .6 }, { munition: 'souffle', plateau: 5.9, inclinaison: 2.8, puissance: .5, attendre: 6 }] }
  ]
});
