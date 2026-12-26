(function () {
  var o = [], c = [];
  /* trois mèches, trois tonnelets ; au milieu, la porcelaine qu'on n'a pas le droit de casser */
  [0, 120, 240].forEach(function (d, k) {
    var a = d * Math.PI / 180, r = 1.75, dire = function (da, rr) { var b = a + da; return [+(Math.sin(b) * (rr || r)).toFixed(2), +(-.6 + Math.cos(b) * (rr || r)).toFixed(2)]; };
    FC.traine(o, 't' + k, [dire(-.75), dire(-.4), dire(0)]);
    var p = dire(.32); o.push({ id: 'ton' + k, type: 'tonnelet', x: p[0], z: p[1], explose: { force: 9, rayon: 1.1 }, solidite: 400 }); c.push('ton' + k);
  });
  o.push({ id: 'socle', type: 'socle', x: 0, z: -.6, taille: [.6, .5, .6], fixe: true }, { id: 'urne', type: 'cristal', x: 0, y: .5, z: -.6 });
  o.push({ id: 'ronde', type: 'paroi', x: 0, z: 2.2, taille: [1, .8, .18], fixe: true });
  FC.agiDecor(o, [['mannequin', 60], ['valise', 180], ['boite-chapeaux', 300]], 2.2);
  FC.niveaux.push({
    id: 'ag-poudriere', nom: 'La poudrière', decor: 'grenier', mode: 'agilite',
    phrase: 'Trois mèches, trois tonnelets, une urne de cristal. Allume les premières, épargne la dernière.',
    plateau: { z: -.6, rayon: 2.4, auto: 9 }, rail: { demi: 3, vitesse: 2 }, visee: { inclinaison: 1, puissance: .45 }, commandes: ['inclinaison'],
    munitions: { braise: 4 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.8, vitesse: 45, monde: true }],
    buts: [{ type: 'casser', objets: c, texte: 'Les trois tonnelets' }],
    epargner: [{ objet: 'urne' }],
    etoiles: [{ tirs: 2, texte: 'En deux braises' }, { temps: 35, texte: 'En moins de 35 secondes' }],
    blagues: ['La mèche fume, hésite, et renonce.'], bravo: 'Le grenier est aéré.',
    solutions: [
      { nom: 'Deux mèches bien placées', tirs: [{ munition: 'braise', x: 1.68, angle: 345, inclinaison: 1, puissance: 0.45 }, { munition: 'braise', x: 1.52, angle: 165, inclinaison: 1, puissance: 0.45 }] }
    ]
  });
})();
