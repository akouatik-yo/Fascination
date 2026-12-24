FC.niveaux.push({
  id: 'corneille', numero: 11, nom: 'La corneille et la cruche', decor: 'cabinet', vue: { tangage: .2, lacet: .15 },
  phrase: 'Le canard est au fond du tube. Il ne sait pas grimper. Il sait flotter.',
  munitions: { enclume: 3, boule: 3, retard: 2, sable: 1, mousse: 1, braise: 1 },
  objets: [
    { id: 'trepied', type: 'trepied', x: -.3, z: -.6 },
    { id: 'tubes', type: 'tubes-musee', x: -.3, y: .62, z: -.6 },
    { id: 'rechaud', type: 'rechaud', x: -.3, z: -.6 },
    { id: 'canard', type: 'canard', x: .6, y: 1.9, z: -.6, taille: [.46, .46, .5], flotteDans: 'tubes', ry: 90 },
    { id: 'toboggan', type: 'toboggan', x: 1.85, y: 1.2, z: -.6, taille: [1.9, .3, .9], rz: -32 },
    { id: 'bassine', type: 'bassine', x: 3.5, z: -.6, taille: [2, .6, 1.6], fixe: true, contenu: { eau: .6 } },
    { id: 'mat', type: 'mat-tonneau', x: -5.5, z: -1.2 },
    { id: 'tonneau', type: 'tonneau-pluie', x: -5.5, y: 3.1, z: -1.2 },
    { id: 'bonde', type: 'bonde-tonneau', x: -5.4, y: 3.35, z: -.35, rx: 90 },
    { id: 'gouttiere', type: 'gouttiere', x: -3.32, y: 3.75, z: 0.32, ry: -38 }
  ],
  liens: [{ id: 'pivot', type: 'charniere', a: 'gouttiere', pa: [-.5, 0, 0], axe: 'y', min: 0, max: 38, frein: .3 }],
  buts: [{ type: 'atteindre', objet: 'canard', dans: 'bassine', texte: 'Le canard dans sa bassine' }],
  epargner: [{ objet: 'tubes', de: ['casse'] }],
  temoins: ['nain', 'vautour'],
  etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { sans: 'mousse', texte: 'Sans repeindre le plafond' }],
  evident: ['tubes', 'canard'],
  echecs: { casse: 'Le tube avait trois cents ans. Avait.', munitions: 'Il flotte. Il attend. Il a apporté un livre.' },
  blagues: ['Le vautour récite la fable. De travers.', 'Le tube avait trois cents ans. Avait.'],
  bravo: '« Rien ne sert de courir », dit le vautour. Ce n’est pas la bonne.',
  solutions: [
    { nom: 'La corneille', tirs: [{ munition: 'enclume', plateau: -5.9, inclinaison: 70.4, puissance: .4 }, { munition: 'enclume', plateau: -5.9, inclinaison: 70.4, puissance: .4 }, { munition: 'enclume', plateau: -5.9, inclinaison: 70.4, puissance: .4 }, { munition: 'retard', plateau: -5.9, inclinaison: 70.4, puissance: .4 }, { munition: 'boule', plateau: -5.9, inclinaison: 70.4, puissance: .4 }] },
    { nom: 'La pluie', tirs: [{ munition: 'boule', plateau: -13.3, inclinaison: 32.1, puissance: .6 }, { munition: 'boule', plateau: -25.7, inclinaison: 27.9, puissance: .6 }] },
    { nom: 'La cafetière', tirs: [{ munition: 'mousse', plateau: -5.9, inclinaison: 70.4, puissance: .4 }, { munition: 'braise', plateau: -1.5, inclinaison: 4.2, puissance: .5 }] }
  ]
});
