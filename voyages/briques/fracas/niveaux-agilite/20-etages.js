(function () {
  var o = [], c = [];
  /* deux buffets à deux étages sur des béquilles : un étage tombe, tout le reste suit */
  [0, 180].forEach(function (d, k) {
    var s = d ? -1 : 1, cz = -.6 - s * 1.15, i = 'e' + k;
    [-.95, .95].forEach(function (dx, j) { o.push({ id: i + 'q' + j, type: 'quille', x: dx, z: cz, taille: [.26, .95, .26], masse: 1.2, matiere: 'bois' }); });
    o.push({ id: i + 'p', type: 'planche', x: 0, y: .95, z: cz, taille: [2.3, .14, .65], masse: 4 });
    o.push({ id: i + 'h', type: 'cristal', x: -.45, y: 1.09, z: cz }); c.push(i + 'h');
    o.push({ id: i + 'v', type: 'vase', x: .5, y: 1.09, z: cz }); c.push(i + 'v');
    o.push({ id: i + 'b', type: 'boite-chapeaux', x: -.35, z: cz }); o.push({ id: i + 'w', type: 'valise', x: .4, z: cz, taille: [.6, .34, .5] });
  });
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.3, taille: [.8, .9, .18], fixe: true });
  FC.agiDecor(o, [['mannequin', 90], ['cheval-bascule', 270], ['phono', 60], ['valise', 245]], 2.05);
  FC.niveaux.push({
    id: 'ag-etages', nom: 'Les deux étages', decor: 'grenier', mode: 'agilite',
    phrase: 'Les cristaux habitent au premier. Les béquilles, elles, sont au rez-de-chaussée, et fatiguées.',
    plateau: { z: -.6, rayon: 2.4, auto: 8 }, rail: { demi: 3, vitesse: 2.1, pause: .2 }, visee: { inclinaison: 8, puissance: .72 },
    munitions: { boule: 5 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.85, vitesse: -35, monde: true }],
    buts: [{ type: 'casser', objets: c, texte: 'Les deux cristaux et les deux vases' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['Le vase te regarde. De haut.'], bravo: 'Il n’y a plus qu’un seul étage.',
    solutions: [
      { nom: 'Les béquilles', tirs: [{ munition: 'boule', x: 0.1, angle: 165, inclinaison: 6, puissance: 0.72 }] }
    ]
  });
})();
