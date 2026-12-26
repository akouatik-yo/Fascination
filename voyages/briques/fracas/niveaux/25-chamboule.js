(function () {
  var o = [{ id: 'etal', type: 'etal', x: 0, y: 1.1, z: -1.6, taille: [3.2, .3, .9] }, { id: 'm1', type: 'pilier-brique', x: -1.3, z: -1.6, taille: [.3, 1.1, .8] }, { id: 'm2', type: 'pilier-brique', x: 1.3, z: -1.6, taille: [.3, 1.1, .8] }], ids = [], k = 0;
  [[3, 0], [2, .6], [1, 1.2]].forEach(function (r) { for (var i = 0; i < r[0]; i++) { var id = 'b' + (k++); o.push({ id: id, type: 'boite-conserve', x: -.27 * (r[0] - 1) + i * .54, y: 1.4 + r[1], z: -1.6 }); ids.push(id); } });
  [[-.55, 2], [.55, 2]].forEach(function () { });
  o.push({ id: 'lot', type: 'nounours', x: 3.2, y: 0, z: -1.6 }, { id: 'p1', type: 'bouteille', x: -3.2, z: -1 }, { id: 'p2', type: 'bouteille', x: -3.7, z: -1.4 });
  FC.niveaux.push({
    id: 'force', numero: 25, nom: 'Le chamboule-tout', decor: 'foire', vue: { tangage: .22 }, mur: true,
    phrase: 'Six boîtes. Trois boules. Le forain les a collées au plomb, il dit que non.',
    munitions: { boule: 1, grappe: 1, rebond: 1 },
    objets: o,
    buts: [{ type: 'atteindre', objets: ids, faut: 6, zone: { y1: .5 }, tenir: .5, texte: 'Les six boîtes par terre' }],
    epargner: [{ objet: 'lot' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 2, texte: 'En deux tirs' }, { intacts: ['p1', 'p2'], texte: 'Les bouteilles sont intactes' }],
    evident: ['b0'],
    blagues: ['Il en reste une. Celle du fond. Toujours.'], bravo: 'Le forain cherche ses plombs.',
    solutions: [
    { nom: 'La grappe et le ressort', tirs: [{ munition: 'grappe', plateau: -.4, inclinaison: 13.4, puissance: .72 }, { munition: 'rebond', plateau: -3.4, inclinaison: 23.9, puissance: .39 }] },
    { nom: 'Deux grappes du Ressort', tirs: [{ munition: 'grappe', plateau: 2.1, inclinaison: 18.5, puissance: .51 }, { munition: 'grappe', plateau: -.5, inclinaison: 31.6, puissance: .39 }] }
  ]
});
})();
