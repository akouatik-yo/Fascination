(function () {
  var o = [], c = [], g = [];
  /* les caisses à pousser dehors, les coupes sur leurs tabourets à ne pas renverser ; une marmite ronde, au milieu, renvoie tout */
  [0, 120, 240].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = Math.sin(a) * 1.75, z = -.6 - Math.cos(a) * 1.75, x2 = Math.sin(a + 1.05) * 1.25, z2 = -.6 - Math.cos(a + 1.05) * 1.25;
    o.push({ id: 'c' + k, type: 'caisse', x: x, z: z, ry: -d, masse: 3 }); c.push('c' + k);
    o.push({ id: 't' + k, type: 'tabouret', x: x2, z: z2 });
    o.push({ id: 'f' + k, type: 'coupe', x: x2, y: .7, z: z2 }); g.push({ objet: 'f' + k, de: ['casse', 'tombe'] });
  });
  o.push({ id: 'marmite', type: 'marmite', x: 0, z: -.6, fixe: true });
  FC.agiDecor(o, [['poule', 60], ['bouilloire', 185], ['gateau', 300, { taille: [.6, .45, .6] }]], 2.1);
  FC.niveaux.push({
    id: 'ag-tabouret', nom: 'Le tabouret', decor: 'cuisine', mode: 'agilite',
    phrase: 'Les caisses dehors. Les coupes sur leurs tabourets. La poule regarde.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 2.1 }, visee: { inclinaison: 6, puissance: .75 },
    munitions: { boule: 9 }, objets: o,
    buts: c.map(function (id, k) { return { type: 'tomber', objet: id, texte: 'Caisse n° ' + (k + 1) + ' dehors' }; }), epargner: g,
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['La coupe est tombée. Elle avait cent ans.'], bravo: 'Trois caisses dehors, la poule n’a rien vu.',
    solutions: [
      { nom: 'Une par une', tirs: [{ munition: 'boule', x: -1.69, angle: 75, inclinaison: .4, puissance: .75 }, { munition: 'boule', x: 1.69, angle: 15, inclinaison: -1, puissance: .75 }, { munition: 'boule', x: 1.69, angle: 135, inclinaison: -1, puissance: .75 }] }
    ]
  });
})();
