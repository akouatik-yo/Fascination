/* Le domaine — volumes simples d'une maquette de carton. Repère de plans.js : x est, y SUD, h hauteur ; three.js reçoit (x, h, y).
   V = new DM.Volumes() ; V.boite(...)… ; V.groupe() rend un THREE.Group : un maillage par matière, et les arêtes en traits fins. */
(function () {
  'use strict';
  const DM = (window.DM = window.DM || {}), T = window.THREE;
  DM.lieux = DM.lieux || {}; DM.finies = DM.finies || {};
  DM.lieu = (id, d) => { DM.lieux[id] = Object.assign({ id, sol: 0, voir: [], vues: [], passages: [], modules: [] }, d); };
  /* matières : couleur, et opacité s'il le faut */
  DM.MATIERES = { carton: 0xe9e1d3, mur: 0xdcd3c4, sol: 0xc9bda9, bois: 0xb08f6c, sombre: 0x6d6258, toit: 0x7d8597, pierre: 0xa8a39b, herbe: 0xa9b58a, feuille: 0x7f9a72,
    sable: 0xe3cc98, eau: [0x7fb3bd, .82], verre: [0xbfe0e6, .28], or: 0xd9a441, feu: 0xe58a4a, rouge: 0xb5645a, bleu: 0x7f97b8, vert: 0x8fa98a, rose: 0xd3a3a8, violet: 0x9b8ab0, nuit: 0x3f4661 };
  const mats = {};
  const matiere = (n) => mats[n] || (mats[n] = (() => { const c = DM.MATIERES[n] === undefined ? DM.MATIERES.carton : DM.MATIERES[n], t = Array.isArray(c);
    return new T.MeshLambertMaterial({ color: t ? c[0] : c, transparent: t, opacity: t ? c[1] : 1, depthWrite: !t, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); })());
  const trait = () => mats._trait || (mats._trait = new T.LineBasicMaterial({ color: 0x5b5148, transparent: true, opacity: .42 }));
  class Volumes {
    constructor() { this.g = {}; this.a = []; }
    /* pose une géométrie three.js (centrée) ; o : { mat, tour (degrés, sens des aiguilles vu du ciel), aretes } */
    pose(geo, x, y, h, o = {}) {
      const m = new T.Matrix4().makeRotationY(-(o.tour || 0) * Math.PI / 180).setPosition(x, h, y); geo.applyMatrix4(m);
      const q = geo.index ? geo.toNonIndexed() : geo; q.computeVertexNormals(); (this.g[o.mat || 'carton'] = this.g[o.mat || 'carton'] || []).push(q.attributes.position.array, q.attributes.normal.array);
      if (o.aretes !== false) this.a.push(new T.EdgesGeometry(geo, 28).attributes.position.array); return this;
    }
    /* boîte : x, y = centre ; h = dessous ; l (est-ouest), p (nord-sud), e (hauteur) */
    boite(x, y, h, l, p, e, o) { return this.pose(new T.BoxGeometry(l, e, p), x, y, h + e / 2, o); }
    /* cylindre ou cône : r bas, e hauteur, o.r2 rayon du haut, o.cotes */
    rond(x, y, h, r, e, o = {}) { return this.pose(new T.CylinderGeometry(o.r2 === undefined ? r : o.r2, r, e, o.cotes || 20, 1, !!o.ouvert), x, y, h + e / 2, o); }
    boule(x, y, h, r, o = {}) { return this.pose(new T.SphereGeometry(r, 16, 10), x, y, h, Object.assign({ aretes: false }, o)); }
    dome(x, y, h, r, o = {}) { return this.pose(new T.SphereGeometry(r, 20, 8, 0, 2 * Math.PI, 0, Math.PI / 2), x, y, h, o); }
    /* dalle d'après un contour [[x, y], …] : h = dessous, e = épaisseur ; o.trous : contours percés */
    dalle(pts, h, e, o = {}) {
      const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, -y))); for (const t of o.trous || []) s.holes.push(new T.Path(t.map(([x, y]) => new T.Vector2(x, -y))));
      return this.pose(new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }).rotateX(-Math.PI / 2), 0, 0, h, o);
    }
    /* mur droit de a à b, percé : portes = [{ a (mètres depuis a, axe), l, e (hauteur), bas }] ; ep = épaisseur */
    mur(a, b, h, e, portes = [], o = {}) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = new T.Shape([[0, 0], [L, 0], [L, e], [0, e]].map((p) => new T.Vector2(...p))), ep = o.ep || .3;
      for (const q of portes) { const u = q.a - q.l / 2, v = q.a + q.l / 2, z = (q.bas || 0) + .002, t = (q.bas || 0) + q.e; s.holes.push(new T.Path([[u, z], [u, t], [v, t], [v, z]].map((p) => new T.Vector2(...p)))); }
      const g = new T.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false }).translate(0, 0, -ep / 2);
      return this.pose(g, a[0], a[1], h, Object.assign({ mat: 'mur', tour: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI }, o));
    }
    /* murs d'un contour fermé ; portes : { indice du côté: [portes] } ; saute : côtés absents */
    murs(pts, h, e, portes = {}, o = {}) { pts.forEach((a, i) => { if (!(o.saute || []).includes(i)) this.mur(a, pts[(i + 1) % pts.length], h, e, portes[i] || [], o); }); return this; }
    /* toit à deux pans : faîtage est-ouest (ou nord-sud avec o.ns) */
    toit(x, y, h, l, p, e, o = {}) {
      const a = o.ns ? l / 2 : p / 2, n = o.ns ? p : l, s = new T.Shape([[-a, 0], [a, 0], [0, e]].map((q) => new T.Vector2(...q)));
      const g = new T.ExtrudeGeometry(s, { depth: n, bevelEnabled: false }).translate(0, 0, -n / 2); if (!o.ns) g.rotateY(Math.PI / 2);
      return this.pose(g, x, y, h, Object.assign({ mat: 'toit' }, o));
    }
    /* marches de a [x, y, h] à b [x, y, h], de largeur l */
    marches(a, b, l, o = {}) { const n = Math.max(2, Math.round(Math.abs(b[2] - a[2]) / .2)), d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
      for (let i = 0; i < n; i++) { const k = (i + .5) / n; this.boite(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * (i + 1) / n - .2, d / n + .05, l, .2, Object.assign({ tour: t, mat: 'bois' }, o)); } return this; }
    arbre(x, y, h, e = 7, o = {}) { this.rond(x, y, h, e * .04 + .08, e * .45, { mat: 'bois', cotes: 7, aretes: false }); return this.boule(x, y, h + e * .66, e * .34, Object.assign({ mat: 'feuille' }, o)); }
    /* silhouette de 1,70 m, pour l'échelle */
    personne(x, y, h) { (this.gens = this.gens || []).push([x, y, h]); this.rond(x, y, h, .24, 1.35, { r2: .13, cotes: 10, mat: 'rouge', aretes: false }); return this.boule(x, y, h + 1.54, .16, { mat: 'rouge' }); }
    groupe() {
      const G = new T.Group(), joindre = (L) => { const r = new Float32Array(L.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of L) { r.set(x, k); k += x.length; } return r; };
      for (const n in this.g) { const b = new T.BufferGeometry(), L = this.g[n]; b.setAttribute('position', new T.BufferAttribute(joindre(L.filter((_, i) => i % 2 === 0)), 3)); b.setAttribute('normal', new T.BufferAttribute(joindre(L.filter((_, i) => i % 2)), 3)); const m = new T.Mesh(b, matiere(n)); m.name = n; G.add(m); }
      if (this.a.length) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(joindre(this.a), 3)); G.add(new T.LineSegments(b, trait())); }
      return G;
    }
  }
  DM.Volumes = Volumes;
  /* contours utiles */
  DM.rect = (x, y, l, p) => [[x, y], [x + l, y], [x + l, y + p], [x, y + p]];
  DM.cercle = (x, y, r, n = 24) => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  DM.octogone = (x, y, r) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
  DM.lumieres = (scene) => { scene.add(new T.HemisphereLight(0xfff3e0, 0xc4b8ae, 2.1)); const s = new T.DirectionalLight(0xffdcae, 1.9); s.position.set(-.55, .8, .6); scene.add(s); };
})();
