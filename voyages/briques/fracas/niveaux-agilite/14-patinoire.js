(function () {
  var o = [], c = [], keep = [];
  /* la patinoire : des bouteilles en rond, trois patineurs qu'il ne faut pas envoyer hors piste, un bloc qui fait la ronde */
  for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; var id = 'q' + i; o.push({ id: id, type: i % 2 ? 'bouteille' : 'coupe', x: Math.sin(a) * 1.7, y: .3, z: -.6 - Math.cos(a) * 1.7 }); c.push(id); o.push({ id: 's' + i, type: 'brique-neige', x: Math.sin(a) * 1.7, z: -.6 - Math.cos(a) * 1.7, taille: [.4, .3, .4] }); }
  [0, 120, 240].forEach(function (d, k) { var a = (d + 22) * Math.PI / 180, id = 'p' + k; o.push({ id: id, type: 'pingouin', x: Math.sin(a) * .8, z: -.6 - Math.cos(a) * .8 }); keep.push({ objet: id, de: ['tombe'] }); });
  o.push({ id: 'ronde', type: 'brique-neige', x: 0, z: 2.3, taille: [1, .8, .4], fixe: true });
  FC.niveaux.push({
    id: 'ag-patinoire', nom: 'La patinoire', decor: 'banquise', mode: 'agilite',
    phrase: 'Trois pingouins patinent. Des bouteilles traînent sur la piste. Le règlement est clair : on vise les bouteilles.',
    plateau: { z: -.6, rayon: 2.4, auto: 11 }, rail: { demi: 3, vitesse: 2, pause: .2 }, visee: { inclinaison: 6, puissance: .75 },
    munitions: { boule: 9 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: -50, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 5, texte: 'Cinq bouteilles ou verres' }],
    epargner: keep,
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['Le pingouin fait un triple axel. Il vient de loin.'], bravo: 'Dix sur dix de la part du jury.',
    solutions: [
      { nom: 'La piste dégagée', tirs: [{ munition: 'boule', x: -1.24, angle: 240, inclinaison: 3.3, puissance: 0.75 }, { munition: 'boule', x: -1.16, angle: 0, inclinaison: 2.4, puissance: 0.75 }, { munition: 'boule', x: -0.24, angle: 300, inclinaison: 2.3, puissance: 0.75 }] }
    ]
  });
})();
