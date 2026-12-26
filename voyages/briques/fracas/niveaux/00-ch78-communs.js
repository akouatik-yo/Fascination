/* Fracas · les objets et le mécanisme des chapitres 7 (le grenier) et 8 (le théâtre). Sans DOM. Modèles : fc-objets-ch78.js. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, T = FC.types;
  function type(id, nom, matiere, forme, taille, plus) { var t = { nom: nom, matiere: matiere, forme: forme, taille: taille }, k; for (k in plus || {}) t[k] = plus[k]; T[id] = t; }
  /* 7 · le grenier */
  type('traine', 'traînée de poudre', 'poudre', 'boite', [.5, .05, .3], { role: 'meche', masse: .4, solidite: Infinity, fixe: true });
  type('tonnelet', 'tonnelet de poudre', 'poudre', 'cylindre', [.55, .7, .55], { role: 'explosif', explose: { force: 15, rayon: 1.8 }, masse: 5, solidite: 42 });
  type('buste', 'buste de plâtre', 'platre', 'boite', [.55, .8, .45], { masse: 4, solidite: 14 });
  type('comtoise', 'horloge comtoise', 'bois', 'boite', [.8, 2.4, .55], { fixe: true, solidite: Infinity });
  type('gong', 'gong de l’horloge', 'metal', 'boite', [.7, .7, .16], { role: 'cloche', fixe: true, solidite: Infinity });
  type('malle', 'malle aux secrets', 'bois', 'boite', [1.7, 1, 1], { role: 'coffre', masse: 24, solidite: 200, ressort: 9, fixe: true });
  type('boite-chapeaux', 'boîte à chapeaux', 'carton', 'cylindre', [.7, .45, .7], { masse: .8 });
  type('cheval-bascule', 'cheval à bascule', 'bois', 'boite', [1.1, .95, .45], { masse: 4, solidite: 40 });
  type('mannequin', 'mannequin de couturière', 'tissu', 'cylindre', [.6, 1.45, .55], { masse: 4 });
  type('valise', 'vieille valise', 'carton', 'boite', [.9, .34, .6], { masse: 1.6 });
  type('phono', 'phonographe', 'bois', 'boite', [.7, .85, .7], { masse: 4, solidite: 20 });
  /* 8 · le théâtre */
  type('projecteur', 'projecteur', 'metal', 'cylindre', [.55, .6, .55], { masse: 3, solidite: 12 });
  type('dragon', 'dragon en carton ignifugé', 'carton', 'boite', [2.2, 1.7, .7], { masse: 6, solidite: 40, ignifuge: true });
  type('coulisse', 'portant de coulisse', 'bois', 'boite', [1.2, 2.2, .2], { fixe: true, solidite: Infinity, ignifuge: true });
  type('souffleur', 'trou du souffleur', 'bois', 'boite', [1.5, .6, .9], { fixe: true, solidite: Infinity, ignifuge: true });
  type('princesse', 'princesse en tulle', 'tissu', 'cylindre', [.8, 1.45, .7], { masse: 4 });
  type('lingot', 'bloc d’or', 'or', 'boite', [.5, .3, .4], { masse: 7 });
  type('cristal', 'urne de cristal', 'verre', 'cylindre', [.45, .65, .45], { masse: 1.4, solidite: 5 });
  type('masque', 'masque de théâtre', 'platre', 'boite', [.6, .7, .25], { masse: 1.2, solidite: 9 });
  type('tole', 'tôle à tonnerre', 'metal', 'boite', [1.2, 1.5, .1], { role: 'cloche', fixe: true, solidite: Infinity });
  type('gondole', 'nacelle des cintres', 'bois', 'boite', [2, .3, 1], { masse: 7, solidite: 300 });
  type('gloire', 'nuage en carton', 'carton', 'boite', [1.4, .7, .4], { fixe: true, solidite: Infinity, ignifuge: true });

  /* ───────── la traînée de poudre : le feu court d'un grain à l'autre, lentement, à la vue de tous.
     Un grain mouillé arrête tout. Il allume ce qu'il touche (papier, bois, tonnelet, début de mèche). ───────── */
  FC.TRAINE = .22; /* secondes entre deux grains */
  var PM = FC.Monde && FC.Monde.prototype;
  if (PM) { var allumer0 = PM._allumer; PM._allumer = function (o) { var r = allumer0.apply(this, arguments), T = this.e.traine; if (T && o.type === 'traine' && o.feu > 0 && !T[o.num]) T[o.num] = { t: FC.TRAINE, x: o.x, y: o.y, z: o.z, r: o.hx }; return r; }; }
  if (FC.mecanismes) FC.mecanismes.push({ id: 'traine',
    preparer: function (m) { m.e.traine = {}; },
    pas: function (m) {
      var L = m.objets, T = m.e.traine || (m.e.traine = {}), dt = 1 / 60, i, j, o, k, q;
      for (k in T) { q = T[k]; if (q.t < 0) continue; q.t -= dt; m.calme = false; m.e.bouge = 0; if (q.t > 0) continue; q.t = -1;
        for (j = 0; j < L.length; j++) { o = L[j]; if (o.mort || o.temoin || o.num === +k) continue;
          if (o.type === 'traine') { if (!T[o.num] && Math.abs(o.y - q.y) < .3 && Math.hypot(o.x - q.x, o.z - q.z) < q.r + o.hx + .14) m._allumer(o); continue; }
          if (m._distBoite(o, q.x, q.y + .1, q.z) < q.r + .05) { if (o.role === 'explosif' && o.mouille < .35) m._chauffe(o, 900); else if (FC.matieres[o.matiere].brule) m._chauffe(o, 500); } }
        for (j = 0; j < m.liens.length; j++) { var l = m.liens[j]; if (l.type === 'meche' && !l.allume && !l.coupe && Math.hypot(l.ax - q.x, l.az - q.z) < q.r + .3) l.allume = 1; } }
    }
  });
  /* une traînée le long d'une ligne brisée [[x, z], …] : rend les objets ; y = hauteur de la base */
  FC.traine = function (o, prefixe, points, y, pas) {
    var n = 0, i, k;
    for (i = 0; i + 1 < points.length; i++) { var a = points[i], b = points[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(L / (pas || .46))), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      for (k = i ? 1 : 0; k <= m; k++) o.push({ id: prefixe + (n++), type: 'traine', x: +(a[0] + (b[0] - a[0]) * k / m).toFixed(2), y: y || 0, z: +(a[1] + (b[1] - a[1]) * k / m).toFixed(2), ry: Math.round(ry) }); }
    return n;
  };
})();
