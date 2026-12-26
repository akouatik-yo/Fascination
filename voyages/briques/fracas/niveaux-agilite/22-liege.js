(function () {
  var o = [], c = [];
  /* quatre urnes perchées sur des colonnes, des coussins en dessous : il faut l'envoyer au-delà du coussin */
  [0, 90, 180, 270].forEach(function (d, k) {
    var a = d * Math.PI / 180, x = +(Math.sin(a) * 1.45).toFixed(2), z = +(-.6 + Math.cos(a) * 1.45).toFixed(2);
    o.push({ id: 'col' + k, type: 'socle', x: x, z: z, taille: [.45, .9, .45], fixe: true });
    o.push({ id: 'u' + k, type: k % 2 ? 'masque' : 'cristal', x: x, y: .9, z: z, ry: d }); c.push('u' + k);
    o.push({ id: 'cou' + k, type: 'coussin', x: +(Math.sin(a) * 2).toFixed(2), z: +(-.6 + Math.cos(a) * 2).toFixed(2), ry: d, taille: [.9, .3, .55] });
  });
  o.push({ id: 'or1', type: 'lingot', x: 0, z: -.6 }, { id: 'or2', type: 'lingot', x: 0, y: .3, z: -.6, ry: 45 }, { id: 'or3', type: 'lingot', x: 0, y: .6, z: -.6 }, { id: 'proj', type: 'projecteur', x: 0, y: .9, z: -.6 });
  o.push({ id: 'ronde', type: 'coulisse', x: 0, z: 2.3, taille: [.8, 1.3, .18] });
  FC.agiDecor(o, [['mannequin', 45], ['phono', 135], ['cheval-bascule', 225], ['boite-chapeaux', 315]], 2.15);
  FC.niveaux.push({
    id: 'ag-liege', nom: 'Le coussin de liège', decor: 'theatre', mode: 'agilite',
    phrase: 'Les accessoires ont des coussins au pied. Le régisseur est prudent. Toi, moins.',
    plateau: { z: -.6, rayon: 2.4, auto: 9 }, rail: { demi: 3, vitesse: 2.1, pause: .2 }, visee: { inclinaison: 7, puissance: .72 },
    munitions: { boule: 4 }, objets: o, orbites: [{ objet: 'ronde', rayon: 2.9, vitesse: 40, monde: true }],
    buts: [{ type: 'casser', objets: c, faut: 3, texte: 'Trois accessoires sur quatre' }],
    etoiles: [{ tirs: 3, texte: 'En trois boules' }, { temps: 30, texte: 'En moins de 30 secondes' }],
    blagues: ['Rebond sur coussin. Le régisseur salue.'], bravo: 'Le régisseur démissionne, ému.',
    solutions: [
      { nom: 'Au-delà du coussin', tirs: [{ munition: 'boule', x: -0.96, angle: 60, inclinaison: 10.5, puissance: 0.72 }, { munition: 'boule', x: 0.34, angle: 135, inclinaison: 9, puissance: 0.72 }] }
    ]
  });
})();
