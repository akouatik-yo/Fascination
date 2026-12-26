(function () {
  var o = [], c = [], buts = [];
  /* trois boutons de laboratoire sur leurs colonnes, tournés vers l'extérieur ; des fioles devant, qu'il faut épargner... non : qu'il faut traverser */
  [0, 120, 240].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = Math.sin(a), z = Math.cos(a);
    o.push({ id: 'col' + k, type: 'socle', x: x * 1.15, z: -.6 + z * 1.15, taille: [.5, 1, .5], fixe: true, ry: d });
    o.push({ id: 'bt' + k, type: 'cible', x: x * 1.52, y: .5, z: -.6 + z * 1.52, ry: d, taille: [.85, .14, .85] });
    o.push({ id: 'fi' + k, type: 'fiole', x: Math.sin(a + 1.05) * 1.75, z: -.6 + Math.cos(a + 1.05) * 1.75 });
    buts.push({ type: 'declencher', objet: 'bt' + k, texte: ['Le bouton rouge', 'Le bouton jaune', 'Le bouton interdit'][k] });
  });
  o.push({ id: 'mat', type: 'bobine', x: 0, z: -.6, taille: [.8, 2, .8] });
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.3, taille: [1.1, 1.6, .2], fixe: true });
  FC.agiDecor(o, [['pile', 60], ['pile', 180], ['pile', 300]], 2.1);
  FC.niveaux.push({
    id: 'ag-contacts', nom: 'Les trois boutons', decor: 'labo', mode: 'agilite',
    phrase: 'Trois boutons à presser. Une porte blindée fait les cent pas devant. Elle prend son rôle à cœur.',
    plateau: { z: -.6, rayon: 2.4, auto: 14 }, rail: { demi: 3, vitesse: 1.7 }, visee: { inclinaison: 6, puissance: .75 },
    munitions: { boule: 4 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: -35, monde: true }],
    buts: buts,
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['Le bouton interdit attend. Il aime ça.'], bravo: 'Il ne s’est rien passé. C’était le but.',
    solutions: [
      { nom: 'Trois', tirs: [{ munition: 'boule', x: -1.24, angle: 240, inclinaison: 3.3, puissance: 0.75 }, { munition: 'boule', x: -1.48, angle: 135, inclinaison: 6, puissance: 0.75 }, { munition: 'boule', x: -0.04, angle: 120, inclinaison: 8.8, puissance: 0.75 }] }
    ]
  });
})();
