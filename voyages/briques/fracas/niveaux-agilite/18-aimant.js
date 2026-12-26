(function () {
  var o = [], c = [];
  /* au centre, un gros aimant retient des boîtes de conserve ; autour, des fioles sur des piles. Tout tourne. */
  o.push({ id: 'col', type: 'socle', x: 0, z: -.6, taille: [.7, .7, .7], fixe: true });
  o.push({ id: 'aim', type: 'aimant', x: 0, y: .7, z: -.6, taille: [.7, .7, .3], fixe: true });
  [[0, .4], [0, -.4], [.6, 0], [-.6, 0], [0, 0]].forEach(function (p, i) { var id = 'bo' + i; o.push({ id: id, type: 'boite-conserve', x: p[0], y: i === 4 ? 1.42 : .9, z: -.6 + p[1] }); c.push(id); });
  [45, 135, 225, 315].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = Math.sin(a) * 1.7, z = -.6 + Math.cos(a) * 1.7, id = 'f' + k;
    o.push({ id: 'p' + k, type: 'socle', x: x, z: z, taille: [.45, .7, .45], fixe: true }); o.push({ id: id, type: 'fiole', x: x, y: .7, z: z }); c.push(id);
  });
  o.push({ id: 'ronde', type: 'porte-metal', x: 0, z: 2.3, taille: [.9, 1.1, .14], ouvre: null });
  FC.agiDecor(o, [['robot-menage', 90], ['pile', 270]], 2.0);
  FC.niveaux.push({
    id: 'ag-aimant', nom: 'La tournante aimantée', decor: 'labo', mode: 'agilite',
    phrase: 'L’aimant du savant a gardé toutes ses conserves. Il ne les rendra pas sans violence.',
    plateau: { z: -.6, rayon: 2.4, auto: 12 }, rail: { demi: 3, vitesse: 2.2, acoups: .3 }, visee: { inclinaison: 9, puissance: .75 },
    munitions: { boule: 12 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: 45, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 5, texte: 'Cinq prises : tombées ou cassées' }],
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['L’aimant s’accroche à ses conserves. Il est sentimental.'], bravo: 'Il reste un aimant. Seul. C’est triste.',
    solutions: [
      { nom: 'La démagnétisation', tirs: [{ munition: 'boule', x: -0.46, angle: 285, inclinaison: 7.6, puissance: 0.75 }, { munition: 'boule', x: -1.2, angle: 360, inclinaison: 6, puissance: 0.75 }, { munition: 'boule', x: 1.4, angle: 285, inclinaison: 6.4, puissance: 0.75 }] },
      { nom: 'Demagnetiser', tirs: [{ munition: 'boule', x: -1.07, angle: 255, inclinaison: 5.5, puissance: 0.75 }, { munition: 'boule', x: 0.09, angle: 255, inclinaison: 13.3, puissance: 0.75 }, { munition: 'boule', x: 0.77, angle: 240, inclinaison: 4.1, puissance: 0.75 }] }
    ]
  });
})();
