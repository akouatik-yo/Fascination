/* Fracas · agilité : les figurants des plateaux (témoins et décor de table, posés au bord ; on ne les compte pas). */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};
  FC.agiDecor = function (o, liste, rayon) { // liste de types, posés en couronne tout au bord, derrière les enjeux
    liste.forEach(function (d, k) { var a = (d[1] === undefined ? 60 + 90 * k : d[1]) * Math.PI / 180, r = rayon || 2.2, obj = { id: 'fig' + k, type: d[0], x: Math.sin(a) * r, z: -.6 - Math.cos(a) * r }, p; for (p in d[2] || {}) obj[p] = d[2][p]; o.push(obj); });
  };
  if (!FC.types.ballonnet) FC.types.ballonnet = { nom: 'ballon', matiere: 'baudruche', forme: 'cylindre', taille: [.6, .75, .6], role: 'ballon', masse: .1, solidite: .5 };
})();
