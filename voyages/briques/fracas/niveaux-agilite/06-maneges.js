(function () {
  var o = [], c = [];
  /* une colonne à trois étages, deux boucliers qui tournent en sens contraire */
  [0, .9, 1.8].forEach(function (y, k) {
    o.push({ id: 'et' + k, type: 'socle', x: 0, y: y, z: -.6, taille: [1.5 - .3 * k, .35, 1.5 - .3 * k], fixe: true });
  });
  [0, 1, 2].forEach(function (k) {
    var a = k * 2.09, r = .55 - .1 * k, id = 'v' + k; o.push({ id: id, type: 'vase', x: Math.sin(a) * r, y: .35 + .9 * k, z: -.6 + Math.cos(a) * r }); c.push(id);
  });
  o.push({ id: 'b1', type: 'paroi', x: 0, z: 1.3, taille: [1.2, 1.3, .2], fixe: true });
  o.push({ id: 'b2', type: 'paroi', x: 0, y: 1.3, z: -2.5, taille: [1.2, 1.3, .2], fixe: true });
  FC.agiDecor(o, [['chat', 40], ['caisse', 205], ['domino', 250], ['domino', 270], ['domino', 290]], 2.2);
  FC.niveaux.push({
    id: 'ag-maneges', nom: 'Le plateau à étages', decor: 'cuisine', mode: 'agilite',
    phrase: 'La pièce montée a des gardes du corps. Ils tournent. Pas dans le même sens.',
    plateau: { z: -.6, rayon: 2.4, auto: 5 }, rail: { demi: 3, vitesse: 2.3 }, visee: { inclinaison: 10, puissance: .75 },
    munitions: { boule: 10 }, objets: o, orbites: [{ objet: 'b1', rayon: 1.45, vitesse: 45, phase: 0, monde: true }, { objet: 'b2', rayon: 1.45, vitesse: -35, phase: 180, y: 1.3, monde: true }],
    buts: [{ type: 'casser', objets: c, texte: 'Les trois vases' }],
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['Le garde du corps encaisse. Il est payé pour.'], bravo: 'La pièce montée est démontée.',
    solutions: [
      { nom: 'Étage par étage', tirs: [{ munition: 'boule', x: .21, angle: 30, inclinaison: 10, puissance: .75 }, { munition: 'boule', x: -.03, angle: 0, inclinaison: 1.1, puissance: .75 }, { munition: 'boule', x: -.3, angle: 0, inclinaison: 18.8, puissance: .75 }] }
    ]
  });
})();
