(function () {
  var o = [], l = [], c = [];
  /* le pendule de Foucault du savant : deux boules de fer partent de travers et balaient les fioles si on les aide */
  [0, 180].forEach(function (d, k) {
    var s = d ? -1 : 1, z = -.6 - s * 1.25;
    o.push({ id: 'cro' + k, type: 'crochet', x: 0, y: 3.8, z: z });
    o.push({ id: 'pen' + k, type: 'boulet', x: s * 1.6, y: 1.55, z: z, taille: [.5, .5, .5], masse: 5 });
    l.push({ id: 'fil' + k, type: 'corde', a: 'pen' + k, b: 'cro' + k, pa: [0, .5, 0], longueur: 2.3 });
    o.push({ id: 'et' + k, type: 'socle', x: 0, z: z - s * .55, taille: [2.3, .7, .45], fixe: true });
    [-.8, -.27, .27, .8].forEach(function (x, j) { var id = 'f' + k + j; o.push({ id: id, type: 'fiole', x: x, y: .7, z: z - s * .55 }); c.push(id); });
  });
  o.push({ id: 'ronde', type: 'paravent', x: 0, z: 2.3, taille: [.8, 1.2, .14] });
  FC.agiDecor(o, [['pile', 90], ['pile', 270], ['fiole', 115], ['fiole', 245]], 2.05);
  FC.niveaux.push({
    id: 'ag-pendule', nom: 'Le pendule', decor: 'labo', mode: 'agilite',
    phrase: 'Le savant a voulu prouver que la Terre tourne. Le plateau aussi, pour le prouver deux fois.',
    plateau: { z: -.6, rayon: 2.4, auto: 7 }, rail: { demi: 3, vitesse: 1.8, pause: .2 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 4 }, objets: o, liens: l, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: -40, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 6, texte: 'Six fioles sur huit' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 25, texte: 'En moins de 25 secondes' }],
    blagues: ['La Terre tourne. Les fioles aussi, sur place.'], bravo: 'Preuve faite. Elle est en mille morceaux.',
    solutions: [
      { nom: 'Balancier', tirs: [{ munition: 'boule', x: 1.85, angle: 300, inclinaison: 3.9, puissance: 0.75 }, { munition: 'boule', x: -1.66, angle: 285, inclinaison: 8.6, puissance: 0.75 }, { munition: 'boule', x: 0.87, angle: 30, inclinaison: 2.3, puissance: 0.75 }] }
    ]
  });
})();
