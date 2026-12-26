(function () {
  var o = [], c = [];
  /* les canards de faïence sont derrière des paravents de pierre : on tourne jusqu'à les découvrir */
  [[0, -2.0, 0, 'a'], [1.5, .2, 120, 'b'], [-1.5, .2, 240, 'd']].forEach(function (p) {
    var a = p[2] * Math.PI / 180, ux = Math.sin(a), uz = Math.cos(a);
    o.push({ id: 'soc' + p[3], type: 'socle', x: p[0], z: p[1], taille: [.6, .7, .6], fixe: true });
    o.push({ id: 'v' + p[3], type: 'vase', x: p[0], y: .7, z: p[1] }); c.push('v' + p[3]);
    o.push({ id: 'mur' + p[3], type: 'mur', x: p[0] - ux * .65, z: p[1] - uz * .65, ry: p[2], taille: [1.3, 1.7, .25] });
  });
  o.push({ id: 'tour', type: 'poutre', x: 0, z: -.6, taille: [.5, 1.6, .5], fixe: true });
  /* deuxième idée : un gâteau fait la ronde et sert de bouclier */
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.3, taille: [.8, 1.2, .2], fixe: true });
  FC.agiDecor(o, [['nain', 60], ['canard', 180], ['caisse', 300]], 2.05);
  FC.niveaux.push({
    id: 'ag-cachette', nom: 'Cache-cache', decor: 'fete', mode: 'agilite',
    phrase: 'Trois vases, trois paravents. Ils ne se cachent que d’un côté. Et un paravent fait la ronde.',
    plateau: { z: -.6, rayon: 2.4, auto: 8 }, rail: { demi: 3, vitesse: 2.2 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 8 }, temps: 90, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: -50, monde: true }],
    buts: [{ type: 'casser', objets: c, texte: 'Les trois vases' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['Trouvé ! Non, pas trouvé.'], bravo: 'Vus, pris, cassés.',
    solutions: [
      { nom: 'Le tour du plateau', tirs: [{ munition: 'boule', x: -.99, angle: 45, inclinaison: 6.9, puissance: .75 }, { munition: 'boule', x: .8, angle: 90, inclinaison: 7.3, puissance: .75 }, { munition: 'boule', x: -1.24, angle: 165, inclinaison: 5.2, puissance: .75 }] }
    ]
  });
})();
