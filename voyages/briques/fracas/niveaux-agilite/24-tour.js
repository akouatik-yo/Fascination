(function () {
  var o = [], c = [];
  /* la tour du rideau final : or en bas, cristal au sommet, deux portants qui tournent */
  [0, 1].forEach(function (k) {
    var s = k ? -1 : 1, x = s * .75;
    o.push({ id: 'b' + k, type: 'petite-caisse', x: x, z: -.6 }, { id: 'h' + k, type: 'petite-caisse', x: x, y: .5, z: -.6 });
    o.push({ id: 'm' + k, type: 'masque', x: x, y: 1, z: -.6 }); c.push('m' + k);
  });
  o.push({ id: 'pont', type: 'planche', x: 0, y: 1.7, z: -.6, taille: [2.1, .14, .7] });
  [-.55, .55].forEach(function (x, k) { o.push({ id: 'u' + k, type: 'cristal', x: x, y: 1.84, z: -.6 }); c.push('u' + k); });
  o.push({ id: 'ct', type: 'petite-caisse', x: 0, z: -.6 }, { id: 'ct2', type: 'lingot', x: 0, y: .5, z: -.6 });
  o.push({ id: 'r1', type: 'coulisse', x: 0, z: 1.2, taille: [.8, 1.2, .18] }, { id: 'r2', type: 'coulisse', x: 0, z: -2.4, taille: [.8, 1.2, .18] });
  FC.agiDecor(o, [['projecteur', 90], ['mannequin', 270], ['phono', 45], ['cheval-bascule', 225]], 2.15);
  FC.niveaux.push({
    id: 'ag-tour', nom: 'La tour finale', decor: 'theatre', mode: 'agilite',
    phrase: 'La pièce se termine en apothéose : une arche, deux masques, deux urnes. Le décorateur est sur le toit.',
    plateau: { z: -.6, rayon: 2.4, auto: 8 }, rail: { demi: 3, vitesse: 2, pause: .2 }, visee: { inclinaison: 12, puissance: .72 },
    munitions: { boule: 4 }, objets: o, orbites: [{ objet: 'r1', rayon: 1.9, vitesse: 38, monde: true }, { objet: 'r2', rayon: 1.9, vitesse: 38, phase: 180, monde: true }],
    buts: [{ type: 'casser', objets: c, texte: 'Les deux masques et les deux urnes' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['La tour tient. Le décorateur aussi.'], bravo: 'Rideau !',
    solutions: [
      { nom: 'Les deux faces', tirs: [{ munition: 'boule', x: 0.82, angle: 180, inclinaison: 8, puissance: 0.72 }, { munition: 'boule', x: 0.58, angle: 0, inclinaison: 8, puissance: 0.72 }] }
    ]
  });
})();
