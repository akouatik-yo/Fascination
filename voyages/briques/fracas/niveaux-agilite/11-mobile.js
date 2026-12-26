(function () {
  var o = [], l = [], c = [];
  /* le grand mobile : des lanternes de verre pendent à toutes les hauteurs, des balanciers de plomb au milieu */
  [0, 60, 120, 180, 240, 300].forEach(function (d, k) {
    var a = d * Math.PI / 180, r = 1.35, x = Math.sin(a) * r, z = -.6 - Math.cos(a) * r, h = .9 + (k % 3) * .55, id = 'v' + k;
    o.push({ id: 'cr' + k, type: 'crochet', x: x, y: 3.6, z: z });
    o.push({ id: id, type: 'vase', x: x, y: h, z: z, taille: [.45, .7, .45] }); c.push(id);
    l.push({ id: 'f' + k, type: 'corde', a: id, b: 'cr' + k, pa: [0, .5, 0], longueur: 3.6 - h - .7 });
  });
  o.push({ id: 'cm', type: 'crochet', x: 0, y: 3.6, z: -.6 }, { id: 'pb', type: 'boulet', x: 0, y: 1.2, z: -.6, masse: 5, taille: [.6, .6, .6] });
  l.push({ id: 'fm', type: 'corde', a: 'pb', b: 'cm', pa: [0, .5, 0], longueur: 1.8 });
  FC.agiDecor(o, [['canard', 30], ['nain', 150], ['boite-conserve', 210], ['caisse', 330]], 2.1);
  FC.niveaux.push({
    id: 'ag-mobile', nom: 'Le grand mobile', decor: 'foire', mode: 'agilite',
    phrase: 'Six lanternes à toutes les hauteurs. Le plomb du milieu peut finir le travail pour toi.',
    plateau: { z: -.6, rayon: 2.4, auto: 12 }, rail: { demi: 3, vitesse: 2, pause: .2 }, visee: { inclinaison: 10, puissance: .75 },
    munitions: { boule: 10 }, objets: o, liens: l,
    buts: [{ type: 'casser', objets: c, texte: 'Les six lanternes' }],
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['Une lanterne se balance. Elle te nargue.'], bravo: 'Silence sur la foire.',
    solutions: [
      { nom: 'Les lanternes en file', tirs: [{ munition: 'boule', x: 1.17, angle: 240, inclinaison: 17, puissance: .75 }, { munition: 'boule', x: -1.17, angle: 300, inclinaison: 12.5, puissance: .75 }, { munition: 'boule', x: -1.17, angle: 120, inclinaison: 12.5, puissance: .75 }, { munition: 'boule', x: 1.17, angle: 60, inclinaison: 17, puissance: .75 }] }
    ]
  });
})();
