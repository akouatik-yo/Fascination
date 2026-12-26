FC.niveaux.push({
  id: 'chat', numero: 17, nom: 'Le chat sur le buffet', decor: 'fete', vue: { tangage: .2 }, mur: true,
  phrase: 'Le chat est monté. Il ne sait pas descendre. Et il déteste qu’on le bouscule.',
  munitions: { boule: 2, mousse: 1, souffle: 2 },
  objets: [
    { id: 'armoire', type: 'armoire', x: -.6, z: -1.6, taille: [1.7, 2.6, 1.2] },
    { id: 'planche', type: 'planche', x: .22, y: 2.62, z: -1.6, solidite: 4000, taille: [2.4, .14, 1] },
    { id: 'chat', type: 'chat-buffet', x: 1, y: 2.74, z: -1.6 },
    { id: 'contrepoids', type: 'petite-caisse', x: -.8, y: 2.74, z: -1.6, solidite: 400 },
    { id: 'panier', type: 'panier-linge', x: 2.3, z: -1.6 },
    { id: 'vase', type: 'vase', x: .8, z: -.6 },
    { id: 'v2', type: 'vase', x: -2.2, z: -1.2 },
    { id: 'd1', type: 'table', x: 4.7, z: -2.6, fixe: true },
    { id: 'd2', type: 'gateau', x: 4.4, y: 1, z: -2.6, fixe: true, taille: [.8, .6, .8] },
    { id: 'd3', type: 'bouteille', x: 5.1, y: 1, z: -2.5, fixe: true },
    { id: 'd4', type: 'coupe', x: 5.35, y: 1, z: -2.3, fixe: true },
    { id: 'd5', type: 'ballonnet', x: -4.6, y: 2.7, z: -3, fixe: true },
    { id: 'd6', type: 'ballonnet', x: 4.2, y: 2.9, z: -3.2, fixe: true },
    { id: 'd7', type: 'poule', x: -4.2, z: -1.4, fixe: true },
    { id: 'd8', type: 'souris', x: 3.9, z: .9, fixe: true },
    { id: 'd9', type: 'chaise', x: -3.7, z: -2.6, fixe: true }
  ],
  liens: [{ id: 'pivot', type: 'charniere', a: 'planche', pa: [.014, 0, 0], axe: 'z', min: -40, max: 2, frein: .5, bascule: true }],
  buts: [{ type: 'atteindre', objet: 'chat', dans: 'panier', tenir: 1, texte: 'Le chat dans le panier à linge' }],
  epargner: [{ objet: 'chat', sansToucher: true, de: ['tombe'] }, { objet: 'vase' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['v2'], texte: 'L’autre vase aussi' }],
  evident: ['chat'],
  echecs: { vu: 'Le chat a été touché. Il s’en souviendra toute sa vie.' },
  blagues: ['Il est toujours là-haut. Il se lave.'],
  bravo: 'Il est descendu. Il remonte.',
  solutions: [
    { nom: 'Le contrepoids', tirs: [{ munition: 'boule', plateau: -3.7, inclinaison: 21.8, puissance: .7 }] },
    { nom: 'Le courant d’air', tirs: [{ munition: 'souffle', plateau: -3.7, inclinaison: 21.8, puissance: .7 }] }
  ]
});
