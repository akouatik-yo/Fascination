(function () {
  var o = [], c = [];
  /* trois marches en triangle : la vaisselle en cascade ; le coussin amortit la première marche */
  [[0, 'a'], [120, 'b'], [240, 'd']].forEach(function (p) {
    var a = p[0] * Math.PI / 180, x = Math.sin(a) * 1.5, z = -.6 - Math.cos(a) * 1.5, tx = Math.cos(a), tz = Math.sin(a);
    [[-.5, .5], [0, 1], [.5, 1.5]].forEach(function (m, j) { o.push({ id: 's' + p[1] + j, type: 'socle', x: x + tx * m[0], z: z + tz * m[0], taille: [.45, m[1], .45], fixe: true }); o.push({ id: 'v' + p[1] + j, type: j === 1 ? 'vase' : 'coupe', x: x + tx * m[0], y: m[1], z: z + tz * m[0] }); c.push('v' + p[1] + j); });
  });
  o.push({ id: 'bal', type: 'ballonnet', x: 0, y: 2.4, z: -.6 }, { id: 'poids', type: 'petite-caisse', x: 0, z: -.6, masse: 3 }, { id: 'h', type: 'coupe', x: 0, y: 1.75, z: -.6 }); c.push('h');
  FC.agiDecor(o, [['canard-bain', 60], ['seau', 180], ['serviette', 300]], 2.05);
  FC.niveaux.push({
    id: 'ag-cascade', nom: 'La cascade', decor: 'bain', mode: 'agilite',
    phrase: 'Trois escaliers de vaisselle et une flûte qui s’envole. Le plateau, lui, ne s’envole pas.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 2.1 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 11 }, objets: o, liens: [{ id: 'fil', type: 'corde', a: 'h', b: 'bal', pa: [0, .5, 0], pb: [0, -.5, 0], longueur: .15 }, { id: 'attache', type: 'corde', a: 'h', b: 'poids', pa: [0, -.5, 0], pb: [0, .5, 0], longueur: 1.25 }],
    buts: [{ type: 'casser', objets: c, faut: 7, texte: 'Sept pièces sur dix' }],
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['Il reste une tasse. Elle te regarde de haut.'], bravo: 'Une cascade de porcelaine.',
    solutions: [
      { nom: 'Les trois marches', tirs: [{ munition: 'boule', x: -1.45, angle: 345, inclinaison: 6.3, puissance: .75 }, { munition: 'boule', x: 0, angle: 195, inclinaison: 12.1, puissance: .75 }, { munition: 'boule', x: 1.45, angle: 45, inclinaison: 9, puissance: .75 }] }
    ]
  });
})();
