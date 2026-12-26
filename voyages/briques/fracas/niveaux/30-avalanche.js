(function () {
  var o = [
    { id: 'pied', type: 'pilier-brique', x: -4.4, z: -1, taille: [.3, 2.2, 1] },
    { id: 'pente', type: 'banc-glace', x: -2.55, y: 1.34, z: -1, rz: -17, taille: [3.8, .22, 1.4] },
    { id: 'cale', type: 'cale-rouge', x: -1.0, y: 1.63, z: -1, rz: -17, taille: [.2, .4, 1.3] },
    { id: 'bouton', type: 'bouton', x: .6, z: -1, taille: [1.5, .16, 1.4], maintien: true, seuil: 14 },
    { id: 'joue', type: 'socle', x: 1.75, z: -1, taille: [.3, 1.6, 1.6], fixe: true },
    { id: 'devant', type: 'paravent', x: .6, z: -.12, taille: [1.9, 1.1, .1] },
    { id: 'c1', type: 'bonhomme-neige', x: 3.8, z: -1.4, fixe: true },
    { id: 'c2', type: 'pingouin', x: -5.3, z: -1.8, fixe: true },
    { id: 'c3', type: 'brique-neige', x: 4.8, z: -.8, fixe: true }
  ];
  [[-3.75, 2.42], [-3.10, 2.22], [-2.45, 2.02], [-1.80, 1.83]].forEach(function (p, i) { o.push({ id: 's' + i, type: 'brique-neige', x: p[0], y: p[1], z: -1, rz: -17, taille: [.62, .5, .9], masse: 5 }); });
  FC.niveaux.push({
    id: 'avalanche', numero: 30, nom: 'L’avalanche', decor: 'banquise', vue: { tangage: .26 }, mur: true,
    phrase: 'La sonnette du refuge ne sonne que sous le poids d’un yéti. Pas de yéti disponible.',
    munitions: { boule: 2 },
    objets: o,
    liens: [{ id: 'clou', type: 'soudure', a: 'cale', b: 'pente', resistance: 6 }],
    buts: [{ type: 'declencher', objet: 'bouton', texte: 'Fais sonner le refuge' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { intacts: ['devant'], texte: 'La vitre du refuge est intacte' }],
    evident: ['bouton'],
    blagues: ['La sonnette a senti une mouche.'], bravo: 'Dring ! Le gardien arrive avec la soupe. Trois mètres sous la neige.',
    solutions: [
      { nom: 'La cale', tirs: [{ munition: 'boule', plateau: -5.2, inclinaison: 13.8, puissance: .8 }] },
      { nom: 'La boule de neige en cloche', tirs: [{ munition: 'boule', plateau: -4.5, inclinaison: 71, puissance: .39 }] }
    ]
  });
})();
