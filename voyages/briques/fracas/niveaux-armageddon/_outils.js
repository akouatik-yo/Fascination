/* Fracas · Armageddon : la boîte à outils des huit sinistres. Sans DOM.
   FC.sinistre({ id, nom, ... }, (o) => { o.pose(...); o.pyramide(...); }) range le niveau dans FC.armageddon.
   Pas de but : on casse tant qu'il reste des boules, puis le vautour présente la facture (fc-armageddon.js). */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};
  FC.armageddon = FC.armageddon || [];
  FC.sinistre = function (def, batir) {
    var objets = [], liens = [], n = 0;
    var o = {
      /* pose(type, x, y (base), z, plus) → id */
      pose: function (type, x, y, z, plus) { var d = { type: type, x: x, y: y || 0, z: z }, k; for (k in plus || {}) d[k] = plus[k]; if (!d.id) d.id = type.slice(0, 3) + (++n); objets.push(d); return d.id; },
      /* une file : n objets espacés de pas en x */
      file: function (type, nb, x, y, z, pas, plus) { var ids = []; for (var i = 0; i < nb; i++) ids.push(o.pose(type, x + (i - (nb - 1) / 2) * pas, y, z, plus)); return ids; },
      /* une pyramide : base de nb objets ; h = hauteur d'un objet ; planche = [type, hauteur, profondeur] entre les étages */
      pyramide: function (type, nb, x, y, z, pas, h, planche, plus) { var base = y; for (var m = nb; m > 0; m--) { o.file(type, m, x, base, z, pas, plus); base += h; if (planche && m > 1) { o.pose(planche[0], x, base, z, { taille: [(m - 1) * pas + pas * .15, planche[1], planche[2]] }); base += planche[1]; } } return base; },
      /* une tour : la liste des types, empilés ; rend le sommet */
      tour: function (x, y, z, types, hauteurs) { var base = y; for (var i = 0; i < types.length; i++) { o.pose(types[i], x, base, z); base += hauteurs[i]; } return base; },
      lien: function (l) { liens.push(l); },
      /* un crochet fixe et une corde jusqu'à l'objet id, qui pend */
      pendre: function (id, x, haut, z, longueur) { var k = o.pose('crochet', x, haut, z); liens.push({ type: 'corde', a: id, b: k, longueur: longueur, pa: [0, .5, 0] }); return k; }
    };
    batir(o);
    def.objets = objets; def.liens = liens; def.armageddon = true; def.sansJuge = true; def.buts = []; def.temoins = def.temoins || ['canard', 'nain', 'vautour'];
    FC.armageddon.push(def);
    return def;
  };
})();
