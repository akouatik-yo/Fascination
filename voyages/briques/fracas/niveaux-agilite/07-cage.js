(function () {
  var o = [], c = [];
  /* deux cages de chêne : quatre pieds, un toit ; la flûte est prisonnière. Il faut entrer par la porte ou démolir */
  [0, 180].forEach(function (d, k) {
    var s = d ? -1 : 1, cz = -.6 - s * 1.45, i = 0;
    [-.55, .55].forEach(function (dx) { [-.4, .4].forEach(function (dz) { o.push({ id: 'p' + k + (i++), type: 'poutre', x: dx, z: cz + dz, taille: [.22, 1.1, .22], masse: 3 }); }); });
    [-.4, .4].forEach(function (dz, j) { o.push({ id: 't' + k + j, type: 'planche', x: 0, y: 1.1, z: cz + dz, taille: [1.4, .12, .22] }); });
    o.push({ id: 'v' + k, type: 'vase', x: 0, z: cz }); c.push('v' + k);
    o.push({ id: 'h' + k, type: 'coupe', x: 0, y: 1.22, z: cz - .4 }); c.push('h' + k);
  });
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.3, taille: [.9, .8, .2], fixe: true });
  FC.agiDecor(o, [['bassine', 90], ['seau', 270], ['canard-bain', 65], ['serviette', 245]], 2.0);
  FC.niveaux.push({
    id: 'ag-cage', nom: 'La cage', decor: 'bain', mode: 'agilite',
    phrase: 'Les vases se croient à l’abri. Ils ont un toit. Pas de porte.',
    plateau: { z: -.6, rayon: 2.4, auto: 6 }, rail: { demi: 3, vitesse: 2, pause: .2 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 9 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: 45, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 3, texte: 'Trois pièces sur quatre' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['Le vase fait le malin derrière ses barreaux.'], bravo: 'Évasion spectaculaire. En morceaux.',
    solutions: [
      { nom: 'La porte dérobée', tirs: [{ munition: 'boule', x: 0, angle: 0, inclinaison: 2.2, puissance: .75 }] }
    ]
  });
})();
