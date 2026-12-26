(function () {
  var o = [], l = [], c = [];
  /* les lanternes (de lourdes boules pendues) font le travail : les coupes sont derrière, sur une étagère */
  [0, 180].forEach(function (d, k) {
    var s = d ? -1 : 1, z = -.6 - s * 1.4;
    o.push({ id: 'cro' + k, type: 'crochet', x: 0, y: 3.4, z: -.6 - s * .4 });
    o.push({ id: 'lan' + k, type: 'boulet', x: 0, y: .9, z: -.6 - s * .4, masse: 4, taille: [.55, .55, .55] });
    l.push({ id: 'fil' + k, type: 'corde', a: 'lan' + k, b: 'cro' + k, pa: [0, .5, 0], longueur: 2 });
    o.push({ id: 'et' + k, type: 'socle', x: 0, z: z - s * .2, taille: [2, .8, .5], fixe: true });
    [-.65, 0, .65].forEach(function (x, j) { o.push({ id: 'f' + k + j, type: 'coupe', x: x, y: .8, z: z - s * .2 }); c.push('f' + k + j); });
  });
  o.push({ id: 'b1', type: 'paroi', x: 0, z: 1.8, taille: [.9, 1.1, .14], fixe: true });
  FC.agiDecor(o, [['bouilloire', 90], ['souris', 270], ['tonneau', 115], ['tonneau', 245]], 2.1);
  FC.niveaux.push({
    id: 'ag-carillon', nom: 'Le carillon', decor: 'cuisine', mode: 'agilite',
    phrase: 'Les lanternes pendent devant les coupes. Une planche à pain fait la ronde. Elle n’aime pas la musique.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 1.8, pause: .2 }, visee: { inclinaison: 8, puissance: .7 },
    munitions: { boule: 9 }, objets: o, liens: l, orbites: [{ objet: 'b1', rayon: 2.9, vitesse: 40, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 4, texte: 'Quatre coupes au moins' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 25, texte: 'En moins de 25 secondes' }],
    blagues: ['Dong. Rien que Dong.'], bravo: 'Le carillon a sonné la vaisselle.',
    solutions: [
      { nom: 'Dong', tirs: [{ munition: 'boule', x: -.35, angle: 300, inclinaison: 3.9, puissance: .75 }, { munition: 'boule', x: -.1, angle: 165, inclinaison: 6.1, puissance: .75 }, { munition: 'boule', x: .35, angle: 60, inclinaison: 6.3, puissance: .75 }] }
    ]
  });
})();
