/* Fracas · Armageddon sur rail : de quoi bâtir large et haut sur le disque (centre (0, −0,6), rayon 3,2). */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, D = Math.PI / 180, Z = -.6;
  FC.disque = function () {
    var o = [], n = 0;
    function pose(type, x, y, z, plus) { var d = { id: 'p' + (++n), type: type, x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3) }, k; for (k in plus || {}) d[k] = plus[k]; o.push(d); return d; }
    var B = { objets: o, pose: pose,
      /* point en coordonnées polaires : r mètres du centre, a degrés (0 : devant le canon) */
      pol: function (type, r, a, y, plus) { var p = {}, k; for (k in plus || {}) p[k] = plus[k]; return pose(type, r * Math.sin(a * D), y, Z + r * Math.cos(a * D), p); },
      /* un anneau de n pièces, tournées face au centre */
      anneau: function (type, r, nb, y, a0, plus) { for (var i = 0; i < nb; i++) { var a = (a0 || 0) + i * 360 / nb, p = { ry: a }, k; for (k in plus || {}) p[k] = plus[k]; B.pol(type, r, a, y, p); } },
      /* une tour : des types empilés, [type, hauteur] */
      tour: function (r, a, y, liste) { var h = y; liste.forEach(function (e) { B.pol(e[0], r, a, h, e[2] ? Object.assign({ ry: a }, e[2]) : { ry: a }); h += e[1]; }); return h; }
    };
    /* une vague : bâtie de la même façon, elle descendra du plafond quand le plateau sera presque vide */
    B.vagues = []; B.vague = function (batir) { var W = FC.disque(); batir(W); W.objets.forEach(function (d) { delete d.id; }); B.vagues.push(W.objets); };
    return B;
  };
})();
