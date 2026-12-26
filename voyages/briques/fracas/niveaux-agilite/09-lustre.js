(function () {
  var o = [], l = [], c = [], keep = [];
  /* les cloches de cristal sur leur table ; les deux lanternes, elles, restent pendues */
  [0, 180].forEach(function (d, k) {
    var s = d ? -1 : 1, cz = -.6 - s * 1.35;
    o.push({ id: 'ta' + k, type: 'socle', x: 0, z: cz, taille: [1.3, .7, .9], fixe: true });
    o.push({ id: 'cl' + k, type: 'cloche', x: -.3, y: .7, z: cz, matiere: 'verre', solidite: 4 }); c.push('cl' + k);
    o.push({ id: 'vv' + k, type: 'vase', x: .35, y: .7, z: cz }); c.push('vv' + k);
    [-1, 1].forEach(function (q, j) { var id = 'lan' + k + j; o.push({ id: 'cr' + k + j, type: 'crochet', x: q * 1.45, y: 3, z: cz }); o.push({ id: id, type: 'boulet', x: q * 1.45, y: .9, z: cz, taille: [.36, .36, .36], masse: 3 }); l.push({ id: 'f' + k + j, type: 'corde', a: id, b: 'cr' + k + j, pa: [0, .5, 0], longueur: 1.7 }); keep.push({ objet: id, sansToucher: true, de: [] }); });
  });
  FC.agiDecor(o, [['gros-savon', 90], ['canard-bain', 270], ['seau', 115], ['serviette', 245]], 1.95);
  FC.niveaux.push({
    id: 'ag-lustre', nom: 'Le lustre', decor: 'bain', mode: 'agilite',
    phrase: 'Les cloches et les vases sont entre quatre lanternes. Elles se balancent au moindre effleurement.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 1.7, pause: .3 }, visee: { inclinaison: 7, puissance: .75 },
    munitions: { boule: 12 }, objets: o, liens: l,
    buts: [{ type: 'casser', objets: c, texte: 'Les deux cloches et les deux vases' }],
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['La lanterne a tout pris. Elle est contente.'], bravo: 'Les lanternes oscillent encore.',
    solutions: [
      { nom: 'Sous le lustre', tirs: [{ munition: 'boule', x: -0.15, angle: 345, inclinaison: 8.5, puissance: 0.75 }, { munition: 'boule', x: -1.02, angle: 45, inclinaison: 7.6, puissance: 0.75 }] },
      { nom: 'Entre les lanternes', tirs: [{ munition: 'boule', x: -1.02, angle: 120, inclinaison: 4.9, puissance: .75 }, { munition: 'boule', x: .74, angle: 45, inclinaison: 4.7, puissance: .75 }] }
    ]
  });
})();
