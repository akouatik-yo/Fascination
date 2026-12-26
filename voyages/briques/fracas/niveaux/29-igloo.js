(function () {
  var o = [], k = 0;
  /* le mur de devant et les côtés de l'igloo : des blocs de neige qu'un tir tendu démolit */
  [[-1.3, 0], [-.66, 0], [0, 0], [.66, 0], [1.3, 0], [-.98, .46], [-.33, .46], [.33, .46], [.98, .46]].forEach(function (p) { o.push({ id: 'm' + (k++), type: 'brique-neige', x: 2 + p[0], y: p[1], z: -.3 }); });
  [-1, 1].forEach(function (s) { [0, .46, .92].forEach(function (y) { o.push({ id: 'n' + (k++), type: 'brique-neige', x: 2 + s * 1.62, y: y, z: -1.2, ry: 90 }); }); });
  o.push({ id: 'sauna', type: 'foyer', x: 1.7, z: -1.3, taille: [1.2, .5, 1.2], fixe: true, feu: 0 });
  o.push({ id: 'ping', type: 'pingouin', x: 3.15, z: -1.7 });
  o.push({ id: 'fond', type: 'socle', x: 2, z: -2.3, taille: [3.4, 1.4, .3], fixe: true });
  o.push({ id: 'b1', type: 'bonhomme-neige', x: -3.4, z: -1.2 });
  o.push({ id: 'c1', type: 'brique-neige', x: -5.2, z: -1.8, fixe: true }, { id: 'c2', type: 'pingouin', x: -4.7, z: .2, fixe: true });
  FC.niveaux.push({
    id: 'igloo', numero: 29, nom: 'Le sauna du pingouin', decor: 'banquise', vue: { tangage: .52 }, mur: true,
    phrase: 'Il a payé pour un sauna. Dans un igloo. Personne n’a rien dit sur le moment.',
    munitions: { braise: 2, boule: 1 },
    objets: o,
    buts: [{ type: 'allumer', objet: 'sauna', texte: 'Allume le sauna' }],
    epargner: [{ objets: ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'], faut: 9 }, { objet: 'ping', de: ['tombe'] }],
    temoins: ['canard', 'nain', 'vautour'],
    etoiles: [{ tirs: 1, texte: 'En un seul tir' }, { tirs: 2, texte: 'En deux tirs' }],
    evident: ['sauna'],
    echecs: { casse: 'Le mur a fondu. L’igloo est devenu une véranda.' },
    blagues: ['Le pingouin se frotte avec de la neige, en attendant.'], bravo: 'Quarante degrés. Le pingouin transpire pour la première fois.',
    solutions: [
      { nom: 'Par le toit', tirs: [{ munition: 'braise', plateau: 9.4, inclinaison: 59.5, puissance: .25 }] },
      { nom: 'Par la lucarne', tirs: [{ munition: 'braise', plateau: 9.3, inclinaison: 14.9, puissance: .46 }] }
    ]
  });
})();
