/* chapitre 6 : le matériel du laboratoire */
(function () {
  var T = FC.types;
  T['barre-cuivre'] = { nom: 'barre de cuivre', matiere: 'metal', forme: 'boite', taille: [1.8, .16, .36], masse: 4, solidite: Infinity, aimante: 0 };
  T.borne = { nom: 'borne électrique', matiere: 'metal', forme: 'boite', taille: [.45, .5, .6], fixe: true, solidite: Infinity };
  T['robot-menage'] = { nom: 'robot de ménage', matiere: 'metal', forme: 'boite', taille: [.62, .72, .55], masse: 5, solidite: Infinity, frottement: .25 };
  T.poteau = { nom: 'poteau de charge', matiere: 'metal', forme: 'boite', taille: [.3, 1.1, .5], fixe: true, solidite: Infinity };
  T['dalle-danger'] = { nom: 'dalle rayée', matiere: 'pierre', forme: 'boite', taille: [2, .06, .6], fixe: true, solidite: Infinity, frottement: .04 };
  T.paratonnerre = { nom: 'paratonnerre', matiere: 'metal', forme: 'boite', taille: [.3, 2.4, .3], fixe: true, solidite: Infinity, aimante: 0 };
  T.fiole = { nom: 'fiole', matiere: 'verre', forme: 'cylindre', taille: [.42, .66, .42], masse: .7, solidite: 2.4 };
})();
FC.niveaux.push({
  id: 'circuit', numero: 31, nom: 'Le court-circuit', decor: 'labo', vue: { tangage: .34 }, mur: true,
  phrase: 'La porte du coffre à biscuits est électrique. Le circuit a un trou. Le savant, une faim.',
  munitions: { boule: 2, eau: 1 },
  objets: [
    { id: 'pile', type: 'pile', x: -3.2, z: -1 },
    { id: 'k1', type: 'borne', x: -.7, z: -1 },
    { id: 'k2', type: 'borne', x: .7, z: -1 },
    { id: 'porte', type: 'porte-metal', x: 3, z: -1.2 },
    { id: 'barre', type: 'barre-cuivre', x: 0, y: 2.1, z: -1 },
    { id: 'cro', type: 'crochet', x: 0, y: 4.2, z: -1 },
    { id: 'c1', type: 'fiole', x: -4.4, z: -1.6 }, { id: 'c2', type: 'fiole', x: -3.9, z: -1.9 },
    { id: 'ecran', type: 'paravent', x: 3, z: -.3, taille: [1.8, 1.5, .1] },
    { id: 'c3', type: 'bobine', x: 4.9, z: -2 }
  ],
  liens: [
    { type: 'fil', a: 'pile', b: 'k1' }, { type: 'fil', a: 'k2', b: 'porte' },
    { id: 'suspente', type: 'corde', a: 'barre', b: 'cro', pa: [0, .5, 0] }
  ],
  buts: [{ type: 'declencher', objet: 'porte', texte: 'Ouvre le coffre à biscuits' }],
  temoins: ['canard', 'nain', 'vautour'],
  etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['ecran'], texte: 'La vitre de sécurité est intacte' }],
  evident: ['porte'],
  blagues: ['La porte attend du courant. Elle n’est pas pressée.'], bravo: 'Biscuits ! Ils datent du siècle dernier.',
  solutions: [
    { nom: 'La barre de cuivre', tirs: [{ munition: 'boule', plateau: .2, inclinaison: 27.1, puissance: .52 }] },
    { nom: 'La flaque conductrice', tirs: [{ munition: 'eau', plateau: .9, inclinaison: 1.7, puissance: .57 }] }
  ]
});
