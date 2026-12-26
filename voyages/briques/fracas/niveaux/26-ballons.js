(function () {
  var o = [{ id: 'etal', type: 'etal', x: 0, y: 0, z: -1.6, taille: [5, .4, 1] }], l = [], ids = [];
  [[-2.2, 3.4], [-1.1, 2.3], [0, 3.6], [1.1, 2.5], [2.2, 3.2]].forEach(function (p, k) {
    var b = 'b' + k, w = 'w' + k; o.push({ id: w, type: 'petite-caisse', x: p[0], y: .4, z: -1.6, masse: 4, solidite: 400 }); o.push({ id: b, type: 'ballonnet', x: p[0], y: p[1], z: -1.6 });
    l.push({ id: 'f' + k, type: 'corde', a: b, b: w, pa: [0, -.5, 0], pb: [0, .5, 0], longueur: p[1] - .9 }); if (k !== 2) ids.push(b);
  });
  o.push({ id: 'lot', type: 'nounours', x: 4.5, z: -.6, fixe: true }, { id: 'gx', type: 'gateau', x: -4.6, z: -.8, fixe: true });
  FC.niveaux.push({
    id: 'ballons', numero: 26, nom: 'Le marchand de ballons', decor: 'foire', vue: { tangage: .2 }, mur: true,
    phrase: 'Crève les quatre ballons. Celui du milieu appartient à un enfant de trois ans. Il est armé.',
    munitions: { boule: 4, grappe: 2 }, objets: o, liens: l,
    buts: [{ type: 'casser', objets: ids, faut: 4, texte: 'Quatre ballons crevés' }],
    epargner: [{ objet: 'b2' }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 4, texte: 'En quatre tirs' }, { tirs: 3, texte: 'En un seul tir' }],
    evident: ['b0'],
    blagues: ['L’enfant pleure. Le marchand aussi, mais pour l’argent.'], bravo: 'Pop, pop, pop, pop.',
    solutions: [
    { nom: 'Les caisses d’abord', tirs: [{ munition: 'boule', plateau: 4.8, inclinaison: 9, puissance: .56 }, { munition: 'boule', plateau: -9.6, inclinaison: 6, puissance: .7 }, { munition: 'grappe', plateau: 9, inclinaison: 24.3, puissance: .78 }, { munition: 'grappe', plateau: 4.8, inclinaison: 20.9, puissance: .69 }, { munition: 'boule', plateau: -5.4, inclinaison: 19.9, puissance: .72 }] },
    { nom: 'Au jugé', tirs: [{ munition: 'boule', plateau: -9.4, inclinaison: 24.5, puissance: .78 }, { munition: 'boule', plateau: -5.2, inclinaison: 6.3, puissance: .76 }, { munition: 'boule', plateau: 5.8, inclinaison: 6.1, puissance: .77 }, { munition: 'grappe', plateau: 5.5, inclinaison: 19.3, puissance: .81 }, { munition: 'grappe', plateau: .3, inclinaison: 5.8, puissance: .78 }] }
  ]
});
})();
