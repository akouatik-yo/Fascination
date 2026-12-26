(function () {
  var o = [], c = [], l = [];
  /* deux ponts de glace sur des piliers de blocs : casse un pilier, le pont descend avec toute sa vaisselle */
  [1.25, -1.25].forEach(function (dz, k) {
    var z = -.6 + dz;
    [-1.05, 1.05].forEach(function (x, j) { o.push({ id: 'p' + k + j + 'a', type: 'socle', x: x, z: z, taille: [.4, .6, .4], fixe: true }, { id: 'p' + k + j + 'b', type: 'bloc-glace', x: x, y: .6, z: z, taille: [.4, .4, .4], solidite: 26 }); });
    o.push({ id: 'pl' + k, type: 'planche', x: 0, y: 1, z: z, taille: [2.7, .14, .6], matiere: 'glace', masse: 3 });
    [-.9, -.3, .3, .9].forEach(function (x, j) { var id = 'f' + k + j; o.push({ id: id, type: j % 2 ? 'bouteille' : 'coupe', x: x, y: 1.14, z: z }); c.push(id); });
  });
  o.push({ id: 'ronde', type: 'brique-neige', x: 0, z: 2.3, taille: [.9, 1.2, .3], fixe: true });
  FC.agiDecor(o, [['bonhomme-neige', 90], ['pingouin', 270]], 2.05);
  FC.niveaux.push({
    id: 'ag-pont-glace', nom: 'Le pont de glace', decor: 'banquise', mode: 'agilite',
    phrase: 'Deux ponts, huit fragiles, quatre piliers. L’architecte est parti au chaud.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 2.2 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 5 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: 55, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 7, texte: 'Sept pièces sur huit' }],
    etoiles: [{ tirs: 2, texte: 'En deux boules' }, { temps: 25, texte: 'En moins de 25 secondes' }],
    blagues: ['Le pont tient. L’architecte revient fâché.'], bravo: 'Les ponts, c’est fait pour tomber.',
    solutions: [
      { nom: 'Les piliers', tirs: [{ munition: 'boule', x: -0.4, angle: 345, inclinaison: 11.1, puissance: 0.75 }, { munition: 'boule', x: -0.44, angle: 105, inclinaison: 2.9, puissance: 0.75 }] }
    ]
  });
})();
