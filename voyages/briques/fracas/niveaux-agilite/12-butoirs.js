(function () {
  var o = [], c = [];
  /* les butoirs : des trampolines dressés renvoient la boule ; les vases sont derrière des murs */
  [0, 120, 240].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = Math.sin(a) * 1.55, z = -.6 - Math.cos(a) * 1.55, ux = Math.sin(a), uz = -Math.cos(a);
    o.push({ id: 'so' + k, type: 'socle', x: x, z: z, taille: [.55, .6, .55], fixe: true });
    o.push({ id: 'v' + k, type: 'vase', x: x, y: .6, z: z }); c.push('v' + k);
    o.push({ id: 'mu' + k, type: 'paroi', x: x - ux * .6, z: z - uz * .6, ry: -d, taille: [1, 1.5, .2], fixe: true });
    var b = a + 1.05; o.push({ id: 'bu' + k, type: 'trampoline-forain', x: Math.sin(b) * 1.9, z: -.6 - Math.cos(b) * 1.9, ry: -d - 60, rx: 80, y: .1, taille: [1.2, .25, 1.2], fixe: true });
  });
  FC.agiDecor(o, [['canard', 60], ['boite-conserve', 180], ['nain', 300]], .65);
  FC.niveaux.push({
    id: 'ag-butoirs', nom: 'Les butoirs', decor: 'foire', mode: 'agilite',
    phrase: 'Les vases se cachent derrière des murs. Les trampolines, eux, sont de ton côté.',
    plateau: { z: -.6, rayon: 2.4 }, rail: { demi: 3, vitesse: 2.2 }, visee: { inclinaison: 8, puissance: .75 },
    munitions: { boule: 10 }, temps: 90, objets: o,
    buts: [{ type: 'casser', objets: c, texte: 'Les trois vases' }],
    etoiles: [{ tirs: 4, texte: 'En quatre boules' }, { temps: 40, texte: 'En moins de 40 secondes' }],
    blagues: ['Boing. Raté. Boing.'], bravo: 'Trois vases, deux rebonds, zéro remords.',
    solutions: [
      { nom: 'Sans les rebonds', tirs: [{ munition: 'boule', x: -.77, angle: 30, inclinaison: 6.6, puissance: .75 }, { munition: 'boule', x: -1.5, angle: 105, inclinaison: 4.8, puissance: .75 }, { munition: 'boule', x: 1.34, angle: 0, inclinaison: 4.6, puissance: .75 }] }
    ]
  });
})();
