(function () {
  var o = [], c = [];
  /* la banquise du décor a été livrée en vrai : des urnes perchées sur des blocs de glace */
  [0, 120, 240].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = +(Math.sin(a) * 1.5).toFixed(2), z = +(-.6 + Math.cos(a) * 1.5).toFixed(2);
    o.push({ id: 'gl' + k, type: 'bloc-glace', x: x, z: z, taille: [.7, .8, .7] });
    o.push({ id: 'u' + k, type: 'cristal', x: x, y: .8, z: z }); c.push('u' + k);
  });
  o.push({ id: 'cen', type: 'socle', x: 0, z: -.6, taille: [.6, 1.3, .6], fixe: true }, { id: 'dv', type: 'masque', x: 0, y: 1.3, z: -.6 }); c.push('dv');
  o.push({ id: 'ronde', type: 'coulisse', x: 0, z: 2.3, taille: [.85, 1.2, .18] });
  FC.agiDecor(o, [['projecteur', 60], ['mannequin', 180], ['phono', 300]], 2.15);
  FC.niveaux.push({
    id: 'ag-degel', nom: 'Le grand dégel', decor: 'theatre', mode: 'agilite',
    phrase: 'Le metteur en scène voulait de la vraie glace. La braise, elle, veut un dégel.',
    plateau: { z: -.6, rayon: 2.4, auto: 8 }, rail: { demi: 3, vitesse: 2, pause: .2 }, visee: { inclinaison: 8, puissance: .7 },
    munitions: { braise: 8, boule: 3 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.85, vitesse: -40, monde: true }],
    buts: [{ type: 'casser', objets: c, texte: 'Les trois urnes et le masque' }],
    etoiles: [{ tirs: 4, texte: 'En quatre tirs' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['La glace transpire. Elle tient bon.'], bravo: 'Tout a fondu, sauf la susceptibilité du metteur en scène.',
    solutions: [
      { nom: 'Le dégel', tirs: [{ munition: 'braise', x: -1.22, angle: 75, inclinaison: 9, puissance: 0.7 }, { munition: 'braise', x: 1.63, angle: 0, inclinaison: 9, puissance: 0.7 }, { munition: 'braise', x: -0.27, angle: 315, inclinaison: 13, puissance: 0.7 }, { munition: 'boule', x: -1.76, angle: 270, inclinaison: 9, puissance: 0.7 }] }
    ]
  });
})();
