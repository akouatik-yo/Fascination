(function () {
  var o = [], c = [], keep = [];
  /* trois ponts de chêne en triangle : les flûtes tombent, les piles restent */
  [[0, -1.7, 0], [1.45, .1, 120], [-1.45, .1, 240]].forEach(function (p, k) {
    var a = p[2] * Math.PI / 180, ux = Math.cos(a), uz = -Math.sin(a);
    [-.6, .6].forEach(function (d, j) { var id = 'pi' + k + j; o.push({ id: id, type: 'poutre', x: p[0] + ux * d, z: p[1] + uz * d, taille: [.34, 1.05, .34], masse: 14, frottement: 1 }); keep.push({ objet: id, de: ['tombe', 'renverse', 'casse'] }); });
    o.push({ id: 'po' + k, type: 'planche', x: p[0], y: 1.05, z: p[1], ry: p[2], taille: [1.6, .12, .45] });
    [-.38, .38].forEach(function (d, j) { var id = 'f' + k + j; o.push({ id: id, type: 'coupe', x: p[0] + ux * d, y: 1.17, z: p[1] + uz * d }); c.push(id); });
  });
  /* deuxième idée : le canard fait sa ronde entre les ponts ; le toucher, c'est perdu */
  o.push({ id: 'colv', type: 'canard', x: 0, z: 1.6 });
  o.push({ id: 'cierge', type: 'socle', x: 0, z: -.6, taille: [.45, 1.5, .45], fixe: true });
  FC.agiDecor(o, [['caisse', 60], ['caisse', 180], ['caisse', 300]], 2.2);
  FC.niveaux.push({
    id: 'ag-pont', nom: 'Le pont de chêne', decor: 'fete', mode: 'agilite',
    phrase: 'Fais tomber les flûtes. Les piliers restent debout, et personne ne touche le canard qui fait sa ronde.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 2, pause: .3 }, visee: { inclinaison: 10, puissance: .75 },
    munitions: { boule: 8 }, objets: o,
    buts: [{ type: 'casser', objets: c, texte: 'Les six flûtes par terre' }], orbites: [{ objet: 'colv', rayon: 2.75, vitesse: 30, monde: true }], epargner: keep.concat([{ objet: 'colv', sansToucher: true, de: [] }]),
    etoiles: [{ tirs: 2, texte: 'En deux boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['Un pilier à terre. Toute la famille fait la tête.'], bravo: 'Les ponts tiennent. Le service, non.',
    solutions: [
      { nom: 'Les deux enfilades', tirs: [{ munition: 'boule', x: -.51, angle: 45, inclinaison: 9.5, puissance: .75 }, { munition: 'boule', x: 1.95, angle: 30, inclinaison: 6.8, puissance: .75 }] }
    ]
  });
})();
