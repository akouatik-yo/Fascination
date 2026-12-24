FC.niveaux.push({
  id: 'chut', numero: 7, nom: 'Chut !', decor: 'chambre', vue: { tangage: .2 }, bruit: true, minuteur: 120,
  phrase: 'L’ours dort. Le réveil sonne à midi. Il est midi moins deux.',
  munitions: { eau: 1, mousse: 1, boule: 1 },
  objets: [
    { id: 'lit', type: 'lit', x: -3.9, z: -.1 },
    { id: 'ours', type: 'ours', x: -4, z: -.1, sur: 'lit' },
    { id: 'armoire', type: 'armoire', x: 2.3, z: -.9 },
    { id: 'planche', type: 'planche-cire', x: 2.3, y: 4.77, z: -.5 },
    { id: 'balai', type: 'balai', x: .4, y: .02, z: -.5 },
    { id: 'reveil', type: 'gros-reveil', x: .55, y: 4.9, z: -.5 },
    { id: 'eponge', type: 'eponge-pendue', x: 3.7, y: 3.2, z: -.1 },
    { id: 'panier', type: 'panier-linge', x: 5.3, z: -.4 }
  ],
  liens: [
    { id: 'pivot', type: 'charniere', a: 'planche', pa: [0, 0, 0], axe: 'z', min: -22, max: 16, frein: 6, bascule: true },
    { id: 'ficelle', type: 'corde', a: 'eponge', b: 'planche', pa: [0, .5, -.3], pb: [.2727, -.5, .2] }
  ],
  buts: [{ type: 'faireTaire', objet: 'reveil', texte: 'Fais taire le réveil' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { bruitMax: .04, texte: 'À peine un murmure' }],
  evident: ['reveil'],
  echecs: { bruit: '« Il est midi MOINS UNE », dit l’ours. Il a mis son bonnet.', temps: 'Dring. L’ours aussi.', munitions: 'Le réveil ricane. Tic. Tac.' },
  blagues: ['« Il est midi MOINS UNE », dit l’ours.'],
  bravo: 'Mmmf mmmf. L’ours sourit dans son sommeil.',
  solutions: [
    { nom: 'L’éponge', tirs: [{ munition: 'eau', plateau: 19.3, inclinaison: 40.2, puissance: .3 }] },
    { nom: 'Le balai', tirs: [{ munition: 'mousse', plateau: -5.6, inclinaison: 10.4, puissance: .3 }, { munition: 'eau', plateau: 2, inclinaison: 36, puissance: .33 }] },
    { nom: 'Les boules Quies', tirs: [{ munition: 'mousse', plateau: -20.9, inclinaison: 18.6, puissance: .33 }, { munition: 'boule', plateau: 2.8, inclinaison: 38.3, puissance: .7 }] }
  ]
});
