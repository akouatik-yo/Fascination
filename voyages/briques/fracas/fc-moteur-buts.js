/* Fracas · les buts, ce qu'il faut épargner, les étoiles. Sans DOM. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, O = FC._O, P = FC._P, borne = O.borne;
  function liste(v) { return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]; }
  function dans(z, o, m) {
    if (typeof z === 'string') return null; if (z.r !== undefined) return Math.hypot(o.x - z.x, o.y - (z.y === undefined ? o.y : z.y), o.z - (z.z === undefined ? o.z : z.z)) <= z.r;
    return (z.x0 === undefined || o.x >= z.x0) && (z.x1 === undefined || o.x <= z.x1) && (z.y0 === undefined || o.y - o.ey >= z.y0 - .02) && (z.y1 === undefined || o.y - o.ey <= z.y1) && (z.z0 === undefined || o.z >= z.z0) && (z.z1 === undefined || o.z <= z.z1);
  }
  /* un objet disparu : comment ? (raison de _retirer) */
  P._etat = function (id) { return this.parId.get(id) || null; };
  P._fin = function (id) { return this.e.finis[id] || null; };
  P._penche = function (o) { return 1 - 2 * (o.qx * o.qx + o.qz * o.qz); };

  /* progrès 0..1 d'un but */
  P._progres = function (b, i) {
    var o, id = b.objet, f, n, L, k, s = this, t = b.type, etat = this.e.buts[i] || (this.e.buts[i] = { tenu: 0 });
    function un(id) { o = s._etat(id); f = s._fin(id);
      switch (t) {
        case 'casser': return f ? 1 : o ? (o.affaisse > .55 && FC.matieres[o.matiere].mou ? 1 : borne(1 - o.vie, 0, .9)) : 0;
        case 'toucher': return o ? (o.touche ? 1 : 0) : f ? 1 : 0;
        case 'declencher': return o && (o.declenche || (o.role && o.marche > .8 && !o.permanent && o.role !== 'source')) ? 1 : 0;
        case 'eteindre': return !o || o.feu <= 0 ? 1 : 1 - Math.min(1, o.feu);
        case 'allumer': return (o && o.feu > .3) || (f === 'brule' || f === 'explose') ? 1 : o ? borne((o.temp - 20) / 250, 0, .9) : 0;
        case 'mouiller': return o ? borne(o.mouille / .5, 0, 1) : 0;
        case 'geler': return o ? borne(Math.max(o.gele / .5, o.glace), 0, 1) : 0;
        case 'fondre': return f === 'fondu' || (o && o.fond < .35) ? 1 : o ? borne((1 - o.fond) / .65, 0, .95) : (f ? 1 : 0);
        case 'renverser': return f ? 1 : o ? borne((1 - s._penche(o)) / .5, 0, 1) : 0;
        case 'tomber': return f ? (f === 'tombe' || b.oubien ? 1 : 0) : 0;
        case 'exploser': return f === 'explose' ? 1 : 0;
        case 'remplir': return o ? borne((b.contenu ? (o.contenu && o.contenu[b.contenu] || 0) : o.niveau) / (b.niveau || .5), 0, 1) : 0;
        case 'vider': return !o || o.niveau <= (b.niveau || .08) ? 1 : 1 - o.niveau;
        case 'atteindre': if (!o) return 0; if (typeof b.zone === 'string' || b.dans) { var c = s._etat(b.dans || b.zone); if (!c) return 0; if (o.dans === c.num) return 1; var p = O.local(c, o.x, o.y, o.z), sur = b.sur ? (Math.abs(p[0]) < c.hx + .05 && Math.abs(p[2]) < c.hz + .05 && p[1] > 0 && p[1] - o.ey < c.hy + .25) : (Math.abs(p[0]) < c.hx && Math.abs(p[1]) < c.hy + .15 && Math.abs(p[2]) < c.hz); return sur ? 1 : borne(1 - Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z) / 8, 0, .9); } return dans(b.zone, o, s) ? 1 : 0;
        case 'liberer': return s._libre(b, o, id);
        case 'decouvrir': return o ? borne(s._visible(o) / (b.part || .7), 0, 1) : 0;
        case 'etat': if (!o) return 0; var v = +o[b.champ] || 0; if (b.max !== undefined) return v <= b.max ? 1 : borne(1 - (v - b.max) / Math.max(1, Math.abs(b.max)), 0, .9); return borne(v / (b.min || 1), 0, 1);
      } return 0; }
    if (t === 'couper') { L = liste(b.liens || b.lien); n = 0; for (k = 0; k < L.length; k++) for (var q = 0; q < this.liens.length; q++) if (this.liens[q].id === L[k] && this.liens[q].coupe) n++; return n / Math.max(1, b.faut || L.length); }
    L = b.objets ? liste(b.objets) : liste(id); if (b.quoi) { L = this.e.census[b.quoi] || []; } if (!L.length) return 0; n = 0; for (k = 0; k < L.length; k++) { var u = un(L[k]); n += u >= 1 ? 1 : b.objets || b.quoi ? 0 : u; } return borne(n / (b.faut || L.length), 0, 1);
  };
  P._libre = function (b, o, id) { // chaque gardien est cassé, affaissé, ouvert ou éloigné
    if (!o) return 0; var L = liste(b.de), n = 0, i, d = b.dist === undefined ? .7 : b.dist; if (!L.length) return this._visible(o) > .7 ? 1 : 0; for (i = 0; i < L.length; i++) { var g = this._etat(L[i]); if (!g || g.affaisse > .5 || g.ouvert > .8) { n++; continue; } var p = this.e.depart[L[i]], bou = p ? Math.hypot(g.x - p[0], g.y - p[1], g.z - p[2]) : 0, ecart = Math.max(Math.abs(g.x - o.x) - g.ex - o.ex, Math.abs(g.y - o.y) - g.ey - o.ey, Math.abs(g.z - o.z) - g.ez - o.ez); if (bou > d || ecart > d) n++; } return n / L.length; };
  /* part d'un objet que l'on voit depuis le canon (neuf rayons) */
  P._visible = function (o) { var c = this.reglages, n = 0, x = c.cx, y = 2.6, z = c.cz + 1, i, j; for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) if (!this._obstacle(x, y, z, o.x + i * o.ex * .75, o.y + j * o.ey * .75, o.z + o.ez * .9, o)) n++; return n / 9; };

  P._juger = function (dt) {
    var B = this.niveau.buts || [], i, n = 0, e = this.e, but = this.but, ok = true;
    for (i = 0; i < B.length; i++) { var b = B[i], et = e.buts[i] || (e.buts[i] = { tenu: 0 }), p = et.acquis ? 1 : this._progres(b, i); if (p >= 1 && !et.acquis) { et.tenu += dt; if (et.tenu >= (b.tenir || (b.type === 'atteindre' ? .4 : 0))) { if (b.maintenir === undefined || !b.maintenir) et.acquis = 1; } else p = .95; } else if (p < 1) et.tenu = 0; but.liste[i].progres = p; but.liste[i].fait = p >= 1; if (p >= 1) n++; else ok = false; }
    but.fait = n; but.total = B.length; if (e.fini) return;
    var E = this.niveau.epargner || []; for (i = 0; i < E.length; i++) { var x = E[i], id = typeof x === 'string' ? x : x.objet, de = typeof x === 'string' ? ['casse', 'feu', 'explose'] : x.de || ['casse', 'feu', 'explose'], o = this._etat(id), f = this._fin(id), r = null;
      if (f) { if (de.indexOf('casse') >= 0 || (f === 'tombe' && de.indexOf('tombe') >= 0) || (f === 'brule' && de.indexOf('feu') >= 0) || (f === 'explose' && de.indexOf('explose') >= 0) || (f === 'fondu' && de.indexOf('fonte') >= 0)) r = f; } else if (o) { if (de.indexOf('feu') >= 0 && (o.feu > .5 && o.role !== 'bougie' && o.role !== 'foyer' || (o.temoin && o.temp > 160))) r = 'brule'; else if (de.indexOf('eau') >= 0 && o.mouille > .5) r = 'trempe'; else if (de.indexOf('gel') >= 0 && o.gele > .6) r = 'gele'; else if (de.indexOf('renverse') >= 0 && this._penche(o) < .4) r = 'renverse'; else if (de.indexOf('choc') >= 0 && o.vie < .75) r = 'abime'; else if (de.indexOf('courant') >= 0 && o.electrise > 0) r = 'electrise'; }
      if (r) { but.rate = true; but.raison = r; but.objet = id; e.fini = 'perdu'; this._ev('perdu', o ? o.x : 0, o ? o.y : 1, o ? o.z : 0, 1, { raison: r, id: id }); return; } }
    if (B.length && ok) { but.gagne = true; e.fini = 'gagne'; e.tempsGagne = e.t; this.etoiles = this._etoiles(); this._ev('gagne', 0, 1, 0, 1, { etoiles: this.etoiles, tirs: e.tirs }); return; }
    if (this.niveau.munitions && this.calme && e.tirs > 0) { var reste = 0; for (var k in this.stock) reste += this.stock[k]; if (!reste) { e.sec += dt; if (e.sec > .5) { but.rate = true; but.raison = 'munitions'; e.fini = 'perdu'; this._ev('perdu', 0, 1, 0, 1, { raison: 'munitions' }); } } } else e.sec = 0;
  };
  P._etoiles = function () { // une étoile pour la réussite, une par condition remplie (3 au plus)
    var L = this.niveau.etoiles || [], n = 1, e = this.e, s = this; L.forEach(function (c) { var ok = true; if (c.tirs !== undefined) ok = ok && e.tirs <= c.tirs; if (c.temps !== undefined) ok = ok && e.t <= c.temps; if (c.sansFusion) ok = ok && !e.fusions; if (c.avecFusion) ok = ok && e.fusions > 0; if (c.decouvertes !== undefined) ok = ok && Object.keys(e.vues).length >= c.decouvertes; if (c.intacts) ok = ok && liste(c.intacts).every(function (id) { var o = s._etat(id); return o && o.vie > .7 && o.feu <= 0; }); if (c.casses) ok = ok && liste(c.casses).every(function (id) { return s._fin(id); }); if (c.sans) ok = ok && !e.munis[c.sans]; if (ok) n++; }); return Math.min(3, n); };
})();
