(function () {
  var o = [], c = [];
  /* la table des fragiles : deux pyramides de flûtes et un socle de chêne ; une ceinture de quilles tourne autour */
  [0, 180].forEach(function (d, k) {
    var z = -.6 - (d ? -1 : 1) * 1.1, i;
    o.push({ id: 's' + k, type: 'socle', x: 0, z: z, taille: [2.1, .6, .7], fixe: true });
    [[4, .6], [3, 1.1], [2, 1.6], [1, 2.1]].forEach(function (r) { for (i = 0; i < r[0]; i++) { var id = 'f' + k + r[0] + i; o.push({ id: id, type: 'coupe', x: -.26 * (r[0] - 1) + i * .52, y: r[1], z: z }); c.push(id); } });
  });
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.4, taille: [.8, 1, .2], fixe: true });
  FC.agiDecor(o, [['nain', 90], ['canard', 270], ['ballonnet', 60, { y: 1.6 }], ['boite-conserve', 300]], 2.05);
  FC.niveaux.push({
    id: 'ag-pyramide', nom: 'La table des fragiles', decor: 'foire', mode: 'agilite',
    phrase: 'Vingt flûtes en deux pyramides. Une planche fait la ronde. La foire, quoi.',
    plateau: { z: -.6, rayon: 2.4, auto: 9 }, rail: { demi: 3, vitesse: 2.3, acoups: .4 }, visee: { inclinaison: 9, puissance: .75 },
    munitions: { boule: 7 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: -55, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 14, texte: 'Quatorze flûtes sur vingt' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['La dernière flûte sourit.'], bravo: 'Vingt au plancher.',
    solutions: [
      { nom: 'Les deux pointes', tirs: [{ munition: 'boule', x: -0.62, angle: 150, inclinaison: 11.8, puissance: 0.75 }, { munition: 'boule', x: 0.58, angle: 30, inclinaison: 10.3, puissance: 0.75 }] },
      { nom: 'Une boule par pyramide', tirs: [{ munition: 'boule', x: 1.26, angle: 255, inclinaison: 4.3, puissance: .75 }, { munition: 'boule', x: 1.04, angle: 165, inclinaison: 2.9, puissance: .75 }] }
    ]
  });
})();
