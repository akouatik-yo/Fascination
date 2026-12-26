(function () {
  var o = [], c = [];
  /* deux tables en équilibre sur leur pivot : ôte le lest d'un côté, tout le couvert part de l'autre */
  [0, 180].forEach(function (d, k) {
    var s = d ? -1 : 1, cz = -.6 - s * 1.2;
    o.push({ id: 'pv' + k, type: 'socle', x: 0, z: cz, taille: [.56, .8, .6] });
    o.push({ id: 'pl' + k, type: 'planche', x: 0, y: .8, z: cz, taille: [2.7, .12, .7], masse: 5 });
    [-1, 1].forEach(function (q, j) {
      var a = 'a' + k + j, v = 'v' + k + j;
      o.push({ id: a, type: 'valise', x: q * .82, y: .92, z: cz, taille: [.6, .48, .66], masse: 3 });
      o.push({ id: v, type: j === k ? 'coupe' : 'vase', x: q * 1.24, y: .92, z: cz, taille: j === k ? [.44, .62, .44] : [.4, .7, .4], masse: .6 }); c.push(v);
    });
  });
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.3, taille: [.7, .8, .18], fixe: true });
  FC.agiDecor(o, [['mannequin', 90], ['phono', 270], ['valise', 60], ['boite-chapeaux', 245]], 2.05);
  FC.niveaux.push({
    id: 'ag-banquet', nom: 'Le banquet en équilibre', decor: 'grenier', mode: 'agilite',
    phrase: 'Deux planches, deux pivots, un service de famille. Ne pousse surtout rien. Enfin, si.',
    plateau: { z: -.6, rayon: 2.4, auto: 6 }, rail: { demi: 3, vitesse: 1.6, pause: .2 }, visee: { inclinaison: 11, puissance: .72 },
    munitions: { boule: 4 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: 40, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 4, texte: 'Les quatre verres' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['La planche tient. Elle a de l’entraînement.'], bravo: 'Le couvert est mis. Par terre.',
    solutions: [
      { nom: 'La table qui verse', tirs: [{ munition: 'boule', x: 0.86, angle: 180, inclinaison: 4, puissance: 0.72 }, { munition: 'boule', x: 1.83, angle: 330, inclinaison: 4, puissance: 0.72 }] }
    ]
  });
})();
