/* Fracas · le monde physique : corps Rapier, liens, tirs, chocs, casse, explosions. Sans DOM.
   Tout l'état est en données simples (photo / restaurer) ; les corps Rapier sont retrouvés par leur poignée. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, O = FC._O, DT = O.DT, borne = O.borne, RAD = O.RAD;
  var P = FC._P = {};              // méthodes ajoutées au prototype du monde
  var R = function () { return globalThis.RAPIER; };
  var AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  var tmpQ = { x: 0, y: 0, z: 0, w: 1 };

  /* ───────── création ───────── */
  P._hasard = function () { var a = this.e.rng = (this.e.rng + 0x6D2B79F5) | 0, t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  P._ha = function (a, b) { return a + (b - a) * this._hasard(); };

  P._creer = function (def) {
    var f = FC.fiche(def), mat = FC.matieres[f.matiere], t = f.taille, num = ++this.e.num;
    var o = {
      num: num, id: def.id || (f.type + '#' + num), type: f.type, matiere: f.matiere, forme: f.forme, taille: t.slice(), parts: f.parts || null,
      nom: f.nom, fixe: !!f.fixe, role: f.role || null, temoin: !!f.temoin, projectile: null, debris: !!f.debris, parent: f.parent || null, coteDebris: f.coteDebris || 0,
      x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, x0: 0, y0: 0, z0: 0, qx0: 0, qy0: 0, qz0: 0, qw0: 1, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0,
      hx: t[0] / 2, hy: t[1] / 2, hz: t[2] / 2, ex: 0, ey: 0, ez: 0, vol: Math.max(.004, t[0] * t[1] * t[2] * (f.forme === 'boite' ? 1 : .7)),
      temp: f.temp === undefined ? (f.matiere === 'glace' || f.matiere === 'neige' ? -5 : 20) : f.temp, mouille: f.mouille || 0, feu: f.feu || 0, gele: f.gele || 0, charge: 0, courant: 0, colle: f.colleInitiale || 0, huile: f.huile || 0, sable: 0, mousse: 0, savon: 0,
      vie: 1, noir: 0, affaisse: 0, hauteur: 1, large: 1, penche: { x: 0, z: 0 }, gonfle: 0, fond: 1, fele: 0, fuite: null,
      contenu: null, niveau: 0, glace: 0, marche: f.marche || 0, veut: f.marche ? 1 : 0, pression: 0, ouvert: f.ouvert || 0, meche: -1, compte: -1, brulera: f.combustible || 1, humeur: 'calme', humeurFin: 0, mort: false, parti: false, dort: false,
      masse: 0, masseBase: 0, solidite: f.solidite === undefined ? mat.solidite * borne(Math.pow(Math.max(.02, t[0] * t[1] * t[2]) / .5, .33), .3, 1.6) : f.solidite,
      frott: 0, repos: 0, chocs: 0, age: 0, declenche: false, ne: this.e.t, bati: def.bati || 0, dans: 0,
      ventx: 0, ventz: 0, pres: 0, plaque: 0, pieds: 0, surGlace: 0, surGlace0: 0, fuiteReste: 0, elan: 0, electrise: 0, commande: 0, marche0: 0, ferme: 0, touche: 0, surpoids: 0, aimantMun: 0, courantMun: 0, soleil: 0, chaleurReste: undefined, doux: 0, piece: null, effetFait: 0, groupe: 0, rebonds: 0, touches: 0, vol_: 0, reste: 0, aimanteA: 0, dernierChoc: -9, _vu: 0
    };
    // les réglages propres au rôle restent dans l'objet : données simples
    ['explose', 'souffle', 'portee', 'force', 'seuil', 'maintien', 'vitesse', 'ressort', 'debit', 'bec', 'substance', 'ouvre', 'permanent', 'portance', 'poussee', 'dure', 'litres', 'masseContenu', 'paroi', 'rond', 'laissePasser', 'ajouree', 'nage', 'etanche', 'piquant', 'ignifuge', 'airChaud', 'perce', 'secteur', 'ressortMax', 'roule', 'debout', 'libre', 'conduitQuandMeme', 'consoles', 'verrou', 'duree', 'texte', 'couleur', 'combustible', 'flotte', 'allege', 'aimante'].forEach(function (k) { o[k] = f[k] === undefined ? undefined : O.copie(f[k]); }); // toujours les mêmes champs, dans le même ordre : la machine virtuelle va deux fois plus vite
    if (typeof f.meche === 'number') o.mecheDuree = f.meche;
    if (o.combustible === null) o.combustible = Infinity;
    if (f.contenu) { o.contenu = O.copie(f.contenu); for (var s in o.contenu) o.niveau += o.contenu[s]; }
    var masse = f.masse !== undefined ? f.masse : (f.densite || mat.densite) * o.vol * (f.forme === 'compose' ? .8 : 1) * (f.forme === 'bac' ? .3 : 1);
    o.masseBase = Math.max(.02, masse);
    var ry = def.ry || 0, rx = def.rx !== undefined ? def.rx : (f.debout ? 90 : 0), q = def.q || O.quat(rx, ry, def.rz || 0);
    o.qx = q.x; o.qy = q.y; o.qz = q.z; o.qw = q.w; this._etendue(o);
    o.x = def.x || 0; o.z = def.z || 0; o.y = def.centre ? def.y : (def.y || 0) + o.ey;
    o.x0 = o.x; o.y0 = o.y; o.z0 = o.z; o.qx0 = o.qx; o.qy0 = o.qy; o.qz0 = o.qz; o.qw0 = o.qw;
    this._corps(o, def);
    this.objets.push(o); this.parNum.set(num, o); this.parId.set(o.id, o);
    return o;
  };

  P._etendue = function (o) { // demi-boîte alignée
    var x = o.qx, y = o.qy, z = o.qz, w = o.qw, a = Math.abs;
    o.ex = a(1 - 2 * (y * y + z * z)) * o.hx + a(2 * (x * y - w * z)) * o.hy + a(2 * (x * z + w * y)) * o.hz;
    o.ey = a(2 * (x * y + w * z)) * o.hx + a(1 - 2 * (x * x + z * z)) * o.hy + a(2 * (y * z - w * x)) * o.hz;
    o.ez = a(2 * (x * z - w * y)) * o.hx + a(2 * (y * z + w * x)) * o.hy + a(1 - 2 * (x * x + y * y)) * o.hz;
  };

  P._corps = function (o, def) {
    var RA = R(), w = this.w, D = o.ouvre ? RA.RigidBodyDesc.kinematicPositionBased() : (o.fixe || this._porteFixe(o)) ? RA.RigidBodyDesc.fixed() : RA.RigidBodyDesc.dynamic();
    D.setTranslation(o.x, o.y, o.z).setRotation({ x: o.qx, y: o.qy, z: o.qz, w: o.qw }).setLinearDamping(o.trainee || .04).setAngularDamping(o.forme === 'boule' ? .7 : .25);
    if (o.vx || o.vy || o.vz) D.setLinvel(o.vx, o.vy, o.vz);
    if (def.ccd) D.setCcdEnabled(true);
    if (def.gravite !== undefined) D.setGravityScale(def.gravite);
    var b = w.createRigidBody(D); o.h = b.handle; o.hc = [];
    var L = this._formes(o), i, vol = 0; for (i = 0; i < L.length; i++) vol += L[i].v;
    for (i = 0; i < L.length; i++) {
      var c = L[i].d; c.setDensity(o.masseBase / vol); this._matiereCol(o, c, def); c.setActiveEvents(RA.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(12);
      var col = w.createCollider(c, b); o.hc.push(col.handle); this.parCol.set(col.handle, o);
    }
    this.corps.set(o.num, b); o.masse = o.masseBase; this._poids(o, true);
  };
  P._porteFixe = function (o) { return o.role === 'porte' && !o.ouvre && !o.libre && !o.ouvert; };

  P._matiereCol = function (o, c, def) {
    var RA = R(), m = FC.matieres[o.matiere], f = (def && def.frottement !== undefined) ? def.frottement : (FC.types[o.type] && FC.types[o.type].frottement !== undefined) ? FC.types[o.type].frottement : m.frottement, r = (def && def.rebond !== undefined) ? def.rebond : (FC.types[o.type] && FC.types[o.type].rebond !== undefined) ? FC.types[o.type].rebond : m.rebond;
    if (o.roule) f = .04; o.frott0 = f; o.frott = f; o.rebond = r;
    c.setFriction(f).setRestitution(r).setFrictionCombineRule(f < .2 ? RA.CoefficientCombineRule.Min : RA.CoefficientCombineRule.Average).setRestitutionCombineRule(r > .7 ? RA.CoefficientCombineRule.Max : RA.CoefficientCombineRule.Average);
  };

  P._formes = function (o) {
    var CD = R().ColliderDesc, hx = o.hx, hy = o.hy, hz = o.hz, L = [];
    function boite(x, y, z, a, b, c, q) { var d = CD.cuboid(Math.max(.012, a), Math.max(.012, b), Math.max(.012, c)).setTranslation(x, y, z); if (q) d.setRotation(q); L.push({ d: d, v: 8 * a * b * c + 1e-5 }); }
    if (o.forme === 'boule') {
      if (Math.abs(hx - hy) < .02 && Math.abs(hx - hz) < .02) L.push({ d: CD.ball(hx), v: 4.19 * hx * hx * hx });
      else { var pts = [], i, j; for (i = 0; i <= 6; i++) for (j = 0; j < 10; j++) { var a = Math.PI * i / 6, b = Math.PI * 2 * j / 10; pts.push(hx * Math.sin(a) * Math.cos(b), hy * Math.cos(a), hz * Math.sin(a) * Math.sin(b)); } L.push({ d: CD.convexHull(new Float32Array(pts)), v: 4.19 * hx * hy * hz }); }
    } else if (o.forme === 'disque') {   // le grand plateau : des lames croisées, bien plus sages sous les petites pièces qu'un cylindre
      for (var q = 0; q < 8; q++) { var a2 = Math.PI * q / 8; boite(0, 0, 0, hx * .981, hy, hx * .196, { x: 0, y: Math.sin(a2 / 2), z: 0, w: Math.cos(a2 / 2) }); }
    } else if (o.forme === 'cylindre') { if (Math.abs(hx - hz) < .02) L.push({ d: CD.cylinder(hy, hx), v: 6.28 * hx * hx * hy }); else boite(0, 0, 0, hx, hy, hz); }
    else if (o.forme === 'cone') L.push({ d: CD.cone(hy, hx), v: 2.09 * hx * hx * hy });
    else if (o.forme === 'bac') {
      var e = o.paroi || .06, h = e / 2;
      boite(0, -hy + h, 0, hx, h, hz);
      if (o.rond) { // huit pans : une boule y roule, un poisson y tourne
        var n = 8, r = hx - h, cote = hx * Math.tan(Math.PI / n);
        for (var k = 0; k < n; k++) { var an = (k + .5) * 2 * Math.PI / n, qa = { x: 0, y: Math.sin(-an / 2), z: 0, w: Math.cos(-an / 2) }; boite(Math.cos(an) * r, h, Math.sin(an) * r, h, hy - h, cote, qa); }
      } else { boite(-hx + h, h, 0, h, hy - h, hz); boite(hx - h, h, 0, h, hy - h, hz); boite(0, h, -hz + h, hx - e, hy - h, h); boite(0, h, hz - h, hx - e, hy - h, h); }
      // le couvercle de glace : absent tant que l'eau est liquide
      var g = CD.cuboid(Math.max(.02, hx - e * 1.5), .04, Math.max(.02, hz - e * 1.5)).setTranslation(0, 0, 0).setEnabled(false); L.push({ d: g, v: 1e-6 });
    } else if (o.forme === 'compose' && o.parts) {
      for (var p = 0; p < o.parts.length; p++) { var s = o.parts[p], tx = s.t[0] * hx, ty = s.t[1] * hy, tz = s.t[2] * hz, X = s.x * 2 * hx, Y = s.y * 2 * hy, Z = s.z * 2 * hz;
        if (s.f === 'boule') { var rr = Math.min(ty, Math.max(tx, tz)); L.push({ d: CD.ball(rr).setTranslation(X, Y, Z), v: 4.19 * rr * rr * rr }); }
        else if (s.f === 'cylindre') L.push({ d: CD.cylinder(ty, tx).setTranslation(X, Y, Z), v: 6.28 * tx * tx * ty });
        else boite(X, Y, Z, tx, ty, tz, s.rz ? O.quat(0, 0, s.rz) : null); }
    } else boite(0, 0, 0, hx, hy, hz);
    return L;
  };

  /* le poids change : eau bue, contenu, sable dessus, plumes collées */
  P._poids = function (o, force) {
    if (o.fixe) return; var m = FC.matieres[o.matiere], k = o.masseBase * (1 + (m.absorbe || 0) * o.mouille * (m.boit ? 7 : m.mou ? 1.6 : .9)) * (o.allege || 1) * (o.fond < 1 ? Math.max(.08, o.fond * o.fond * o.fond) : 1);
    if (o.contenu) k += (o.masseContenu || o.masseBase * .5) * o.niveau; k += o.sable * 1.2; k += o.surpoids || 0;
    if (!force && Math.abs(k - o.masse) < .03 * o.masse) return;
    o.masse = k; var n = o.hc.length, dernier = o.forme === 'bac' ? n - 1 : n; for (var i = 0; i < dernier; i++) { var c = this.w.getCollider(o.hc[i]); if (c) c.setMass(k * this._part(o, i, dernier)); }
    var co = this.corps.get(o.num); if (co) co.recomputeMassPropertiesFromColliders(); // setMass seul ne change pas la masse du corps
  };
  P._part = function (o, i, n) { if (n === 1) return 1; if (o.forme === 'bac') return i === 0 ? .5 : .5 / (n - 1); if (o.parts) { var s = 0, k; for (k = 0; k < o.parts.length; k++) s += o.parts[k].t[0] * o.parts[k].t[1] * o.parts[k].t[2]; var p = o.parts[i].t; return p[0] * p[1] * p[2] / s; } return 1 / n; };

  P._friction = function (o, f) {
    f = Math.max(.01, f); if (Math.abs(f - o.frott) < .04 && (f < .2) === (o.frott < .2)) return;
    var RA = R(); o.frott = f; for (var i = 0; i < o.hc.length; i++) { var c = this.w.getCollider(o.hc[i]); if (c) { c.setFriction(f); c.setFrictionCombineRule(f < .2 ? RA.CoefficientCombineRule.Min : RA.CoefficientCombineRule.Average); } }
    var b = this.corps.get(o.num); if (b && b.isSleeping()) b.wakeUp();
  };

  /* la boîte physique change vraiment de taille (carton qui s'affaisse, éponge qui gonfle, glaçon qui fond) ; la base reste en place */
  P._redimensionner = function (o, l, h, p) {
    var hx = o.taille[0] / 2 * l, hy = o.taille[1] / 2 * h, hz = o.taille[2] / 2 * p, dy = hy - o.hy; o.hx = hx; o.hy = hy; o.hz = hz; o.hauteur = h; o.large = l;
    var b = this.corps.get(o.num); if (!b) return;
    for (var i = 0; i < o.hc.length; i++) { var c = this.w.getCollider(o.hc[i]); if (!c) continue;
      if (o.forme === 'boite' || (o.forme === 'cylindre' && Math.abs(o.taille[0] - o.taille[2]) > .04)) c.setHalfExtents(V(hx, hy, hz));
      else if (o.forme === 'cylindre') { c.setHalfHeight(hy); c.setRadius(hx); } else if (o.forme === 'boule') c.setRadius(hx); else if (o.forme === 'cone') { c.setHalfHeight(hy); c.setRadius(hx); } }
    if (!o.fixe) { var haut = 1 - 2 * (o.qx * o.qx + o.qz * o.qz); if (Math.abs(haut) > .7) { b.setTranslation(V(o.x, o.y + dy, o.z), true); o.y += dy; } else b.wakeUp(); }
    else { b.setTranslation(V(o.x, o.y + dy, o.z), true); o.y += dy; }
    this._etendue(o); this._reveil(o); this._poids(o, true);
  };
  /* réveille ce qui touche un objet (Rapier ne le sait pas quand une forme change) */
  P._reveil = function (o) { for (var i = 0; i < this.objets.length; i++) { var a = this.objets[i]; if (a.fixe || a === o) continue; if (Math.abs(a.x - o.x) < a.ex + o.ex + .12 && Math.abs(a.z - o.z) < a.ez + o.ez + .12 && Math.abs(a.y - o.y) < a.ey + o.ey + .25) { var b = this.corps.get(a.num); if (b && b.isSleeping()) b.wakeUp(); } } };

  P._retirer = function (o, raison) {
    if (o.mort) return; o.mort = true; o.raison = raison || 'casse'; this._reveil(o);
    for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (!l.coupe && (l.na === o.num || l.nb === o.num)) this._couper(l, raison, true); }
    if (o.forme === 'bac') for (i = 0; i < this.objets.length; i++) if (this.objets[i].dans === o.num) this.objets[i].dans = 0;
    var b = this.corps.get(o.num); if (b) { for (var k = 0; k < o.hc.length; k++) this.parCol.delete(o.hc[k]); this.w.removeRigidBody(b); this.corps.delete(o.num); }
    this.e.aTrier = 1;
  };

  /* ───────── liens ───────── */
  P._ancre = function (o, p) { return [p[0] * o.taille[0], p[1] * o.taille[1], p[2] * o.taille[2]]; };
  P._lier = function (d) {
    var RA = R(), a = d.a ? this.parId.get(d.a) : null, b = d.b ? this.parId.get(d.b) : null, l = { id: d.id || d.type + '#' + (++this.e.num), type: d.type, a: d.a || null, b: d.b || null, na: a ? a.num : 0, nb: b ? b.num : 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, la: null, lb: null, j: null, longueur: 0, matiere: d.matiere || (d.type === 'corde' || d.type === 'poulie' ? 'corde' : null), coupe: false, feu: 0, tendu: 0, mouille: 0, interne: false, resistance: d.resistance || 0, progres: 0 };
    ['duree', 'debit', 'inverse', 'incoupable', 'couleur', 'delai'].forEach(function (k) { if (d[k] !== undefined) l[k] = d[k]; });
    if (d.a && !a) throw new Error('Fracas : lien ' + l.id + ' vers un objet inconnu « ' + d.a + ' »'); if (d.b && !b) throw new Error('Fracas : lien ' + l.id + ' vers un objet inconnu « ' + d.b + ' »');
    var ba = a ? this.corps.get(a.num) : this.sol, bb = b ? this.corps.get(b.num) : this.sol, T = d.type, v, j;
    var pa = d.pa || (T === 'corde' || T === 'poulie' ? [0, .5, 0] : [0, 0, 0]), la = a ? this._ancre(a, pa) : (d.mondeA || [0, 0, 0]), A = a ? O.versMonde(a, la[0], la[1], la[2]).slice() : la.slice(), lb, B;
    if (b) { if (T === 'corde' || T === 'poulie' || T === 'fil' || T === 'tuyau' || T === 'meche' || T === 'commande' || d.pb) { lb = this._ancre(b, d.pb || (T === 'corde' ? [0, -.5, 0] : [0, .5, 0])); B = O.versMonde(b, lb[0], lb[1], lb[2]).slice(); } else { B = A.slice(); lb = O.local(b, A[0], A[1], A[2]).slice(); } }
    else { B = d.monde ? d.monde.slice() : A.slice(); lb = B.slice(); }
    l.la = la; l.lb = lb; l.monde = d.monde || null; l.monde2 = d.monde2 || null;
    l.ax = A[0]; l.ay = A[1]; l.az = A[2]; l.bx = B[0]; l.by = B[1]; l.bz = B[2];
    var dist = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
    if (T === 'corde') { l.longueur = d.longueur || dist * 1.005; j = RA.JointData.rope(l.longueur, V(la[0], la[1], la[2]), V(lb[0], lb[1], lb[2])); }
    else if (T === 'poulie') { // deux renvois au décor : la somme des deux brins est constante
      l.monde2 = d.monde2 || d.monde; var m1 = l.monde, m2 = l.monde2, LB = this._ancre(b, d.pb || [0, .5, 0]), Bw = O.versMonde(b, LB[0], LB[1], LB[2]).slice(); l.lb = LB; l.longueur = d.longueur || Math.hypot(A[0] - m1[0], A[1] - m1[1], A[2] - m1[2]) + Math.hypot(Bw[0] - m2[0], Bw[1] - m2[1], Bw[2] - m2[2]); l.bx = Bw[0]; l.by = Bw[1]; l.bz = Bw[2]; }
    else if (T === 'charniere' || T === 'glissiere' || T === 'axe') {
      var ax = AXES[d.axe || (T === 'glissiere' ? 'y' : 'z')];
      if (a && (b ? b.fixe && !b.ouvre && Math.abs(a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw) < .9999 : Math.abs(a.qw) < .9999)) { // l'axe est celui de a : un pivot fixe tourné comme lui
        bb = this.w.createRigidBody(RA.RigidBodyDesc.fixed().setTranslation(A[0], A[1], A[2]).setRotation({ x: a.qx, y: a.qy, z: a.qz, w: a.qw })); lb = [0, 0, 0]; }
      j = T === 'glissiere' ? RA.JointData.prismatic(V(la[0], la[1], la[2]), V(lb[0], lb[1], lb[2]), V(ax[0], ax[1], ax[2])) : RA.JointData.revolute(V(la[0], la[1], la[2]), V(lb[0], lb[1], lb[2]), V(ax[0], ax[1], ax[2])); }
    else if (T === 'soudure' || T === 'colle' || T === 'prise') {
      var qi = a ? { x: -a.qx, y: -a.qy, z: -a.qz, w: a.qw } : { x: 0, y: 0, z: 0, w: 1 }, qj = b ? { x: -b.qx, y: -b.qy, z: -b.qz, w: b.qw } : { x: 0, y: 0, z: 0, w: 1 };
      var p = d.point || A; v = a ? O.local(a, p[0], p[1], p[2]).slice() : p.slice(); var u = b ? O.local(b, p[0], p[1], p[2]).slice() : p.slice(); l.la = v; l.lb = u; l.ax = l.bx = p[0]; l.ay = l.by = p[1]; l.az = l.bz = p[2];
      j = RA.JointData.fixed(V(v[0], v[1], v[2]), qi, V(u[0], u[1], u[2]), qj); if (T !== 'soudure') l.interne = true; if (!l.resistance) l.resistance = T === 'colle' ? 60 : T === 'prise' ? 16 : 90; if (T === 'colle' && !l.porteMax) l.porteMax = d.porteMax || 300; }
    if (j) {
      var J = this.w.createImpulseJoint(j, ba, bb, true); l.j = J.handle; if (d.sansContact || T === 'prise' && b) J.setContactsEnabled(false);
      if ((T === 'charniere' || T === 'glissiere') && (d.min !== undefined || d.max !== undefined)) { var k = T === 'charniere' ? RAD : 1, mi = (d.min === undefined ? -1e3 : d.min) * k, ma = (d.max === undefined ? 1e3 : d.max) * k; J.setLimits(-ma, -mi); }
      if (T === 'charniere' && d.frein) J.configureMotorVelocity(0, d.frein);
    }
    this.liens.push(l); return l;
  };
  P._joint = function (l) { return l.j === null || l.coupe ? null : this.w.getImpulseJoint(l.j); };
  P._couper = function (l, raison, muet) {
    if (l.coupe) return; if (l.j !== null) { var J = this.w.getImpulseJoint(l.j); if (J && J.isValid()) this.w.removeImpulseJoint(J, true); } l.coupe = true; l.j = null;
    if (!l.interne && !(muet && l.type !== 'corde')) this._ev('coupe', (l.ax + l.bx) / 2, (l.ay + l.by) / 2, (l.az + l.bz) / 2, .6, { id: l.id, raison: raison });
    var a = this.parNum.get(l.na), b = this.parNum.get(l.nb); if (a && !a.mort) this._reveil(a); if (b && !b.mort) this._reveil(b);
  };
  P._lies = function (a, b) { for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (!l.coupe && l.interne && ((l.na === a && l.nb === b) || (l.na === b && l.nb === a))) return true; } return false; };
  P._coller = function (a, b, x, y, z, genre, plus) {
    if (a.mort || (b && b.mort) || (a.fixe && (!b || b.fixe))) return null; var nb = b ? b.num : 0; if (this._lies(a.num, nb)) return null; var n = 0, i; for (i = 0; i < this.liens.length; i++) if (!this.liens[i].coupe && this.liens[i].interne && (this.liens[i].na === a.num || this.liens[i].nb === a.num)) n++; if (n > 5) return null;
    var de = { type: genre === 'aimante' ? 'colle' : genre || 'colle', a: a.id, b: b ? b.id : null, point: [x, y, z] }; for (i in plus || {}) de[i] = plus[i]; var l = this._lier(de); l.genre = genre || 'colle'; if (genre === 'aimante') { this._ev('aimant', x, y, z, .6, { id: a.id, autre: b ? b.id : 'table' }); return l; }
    this._ev('colle', x, y, z, .5, { id: a.id, autre: b ? b.id : 'table', genre: genre || 'colle' }); this.regle(genre === 'prise' ? 'pris-dans-la-glace' : 'colle-fixe', x, y, z, [a.id, b ? b.id : null]); return l;
  };
  P._bouts = function () {
    for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (l.coupe) continue; var a = this.parNum.get(l.na), b = this.parNum.get(l.nb), v;
      if (a) { v = O.versMonde(a, l.la[0], l.la[1], l.la[2]); l.ax = v[0]; l.ay = v[1]; l.az = v[2]; }
      if (b) { v = O.versMonde(b, l.lb[0], l.lb[1], l.lb[2]); l.bx = v[0]; l.by = v[1]; l.bz = v[2]; }
      if (l.type === 'corde') l.tendu = Math.hypot(l.ax - l.bx, l.ay - l.by, l.az - l.bz) / l.longueur > .985 ? 1 : 0;
      else if (l.type === 'poulie') this._poulie(l, a, b); }
  };
  P._poulie = function (l, a, b) {
    var m = l.monde, n = l.monde2, dax = m[0] - l.ax, day = m[1] - l.ay, daz = m[2] - l.az, dbx = n[0] - l.bx, dby = n[1] - l.by, dbz = n[2] - l.bz, la = Math.hypot(dax, day, daz) || 1e-3, lb = Math.hypot(dbx, dby, dbz) || 1e-3, ex = la + lb - l.longueur; l.tendu = ex > -.02 ? 1 : 0; l.brinA = la; l.brinB = lb; if (ex <= 0) return;
    // vitesse d'allongement annulée par une impulsion partagée (contrainte d'inégalité à la main)
    var ba = this.corps.get(a.num), bb = this.corps.get(b.num); dax /= la; day /= la; daz /= la; dbx /= lb; dby /= lb; dbz /= lb;
    var va = -(a.vx * dax + a.vy * day + a.vz * daz), vb = -(b.vx * dbx + b.vy * dby + b.vz * dbz), ia = a.fixe ? 0 : 1 / a.masse, ib = b.fixe ? 0 : 1 / b.masse; if (!(ia + ib)) return;
    var J = (va + vb + 9.81 * DT * ((a.fixe ? 0 : day) + (b.fixe ? 0 : dby)) + Math.min(ex, .3) * 6) / (ia + ib); if (J <= 0) return; // le poids du prochain pas est compensé d'avance
    if (ia) ba.applyImpulseAtPoint(V(dax * J, day * J, daz * J), V(l.ax, l.ay, l.az), true); if (ib) bb.applyImpulseAtPoint(V(dbx * J, dby * J, dbz * J), V(l.bx, l.by, l.bz), true);
  };

  /* ───────── tir ───────── */
  P.tirer = function (r) {
    var mu = FC.munition(r.munition); if (!mu || this.e.fini === 'fermé') return null; var s = this.stock, id = mu.id;
    if (s[id] > 0) s[id]--; else if (mu.fusion && s[mu.fusion[0]] > 0 && s[mu.fusion[1]] > (mu.fusion[0] === mu.fusion[1] ? 1 : 0)) { s[mu.fusion[0]]--; s[mu.fusion[1]]--; this.e.fusions++; } else if (this.strict) return null;
    var c = this.reglages, b = O.bouche(c, r.plateau, r.inclinaison), v = c.vMin + (c.vMax - c.vMin) * borne(r.puissance, 0, 1);
    var o = this._boule(mu.id, b.x, b.y, b.z, b.dx * v, b.dy * v, b.dz * v, 1); this.e.tirs++; this.e.dernierTir = this.e.t; this.e.bouge = 0;
    this._ev('tir', b.x, b.y, b.z, borne(r.puissance, 0, 1), { id: o.id, munition: mu.id, nx: b.dx, ny: b.dy, nz: b.dz }); return o;
  };
  P._boule = function (mid, x, y, z, vx, vy, vz, part) {
    var mu = FC.munition(mid), k = part === 1 ? 1 : .72, r = mu.rayon * k, def = { id: 'tir' + (++this.e.nb), type: '_boule', x: x, y: y, z: z, centre: true, matiere: mu.matiere, masse: mu.masse * (part === 1 ? 1 : .5), taille: [r * 2, r * 2, r * 2], frottement: mu.frottement, rebond: mu.rebond, gravite: 1 - (mu.portance || 0), ccd: true };
    if (!FC.types._boule) FC.types._boule = { nom: 'boule', matiere: 'metal', forme: 'boule', taille: [.4, .4, .4], solidite: Infinity };
    var o = this._creer(def), b = this.corps.get(o.num); o.solidite = Infinity; o.projectile = mu.id; o.partMun = part; o.portanceMun = mu.portance || 0; o.vx = vx; o.vy = vy; o.vz = vz; o.neuve = 1; o.rebonds = mu.rebonds || 0; o.touches = 0; o.effetFait = 0; o.groupe = mu.grappe && part === 1 ? 1 : 0; o.piece = def.id; o.doux = mu.doux || 0;
    if (mu.trainee) b.setLinearDamping(mu.trainee); else b.setLinearDamping(0); b.setLinvel(V(vx, vy, vz), true); b.setAngvel(V(this._ha(-3, 3), this._ha(-2, 2), this._ha(-3, 3)), true);
    if (mu.feu) { o.feu = 1; o.temp = 700; o.brulera = Infinity; o.chaleurReste = mu.chaleurLongue || 6; } if (mu.froid && !mu.feu) o.temp = -40; if (mu.colle && !mu.colleApres) o.colle = 1; if (mu.explose || mu.meche) o.compte = mu.meche && !mu.colle && !mu.aimant ? mu.meche : -1; if (mu.aimant) { o.aimantMun = mu.aimant.force * (part === 1 ? 1 : .5); o.portee = mu.aimant.portee; } if (mu.elec) o.courantMun = mu.elec;
    return o;
  };
  P.eclater = function () { var n = 0; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.projectile && o.groupe && !o.mort) { this._separer(o); n++; } } return n > 0; };
  P._separer = function (o) {
    var mu = FC.munition(o.projectile), n = mu.grappe || 3, l = Math.hypot(o.vx, o.vz) || 1, px = -o.vz / l, pz = o.vx / l; o.groupe = 0;
    for (var i = 0; i < n; i++) { var a = n === 3 ? (i - 1) : 0, h = n === 3 ? (i === 1 ? .8 : -.2) : 0; if (n > 3) { var t = i / n * 6.283; a = Math.cos(t); h = Math.sin(t); } var e = this._boule(mu.id, o.x + px * a * .3, o.y + h * .22, o.z + pz * a * .3, o.vx + px * a * 1.5, o.vy + h * .9, o.vz + pz * a * 1.5, .5); e.groupe = 0; e.piece = o.piece; }
    this._ev('eclate', o.x, o.y, o.z, .5, { id: o.id, munition: mu.id }); this._retirer(o, 'separe');
  };

  /* ───────── chocs ───────── */
  P._point = function (a, b) { // point de contact approché : le centre du plus petit, ramené sur la boîte du plus grand
    var g = a, p = b, s = 1; if (!a) { g = b; p = null; } else if (b && a.vol < b.vol) { g = b; p = a; s = -1; } var r = this._pt;
    if (!p || !b) { var o = a || b; r.x = o.x; r.y = Math.max(0, o.y - o.ey); r.z = o.z; r.nx = 0; r.ny = 1; r.nz = 0; return r; }
    var v = O.local(g, p.x, p.y, p.z), x = borne(v[0], -g.hx, g.hx), y = borne(v[1], -g.hy, g.hy), z = borne(v[2], -g.hz, g.hz), w = O.versMonde(g, x, y, z); r.x = w[0]; r.y = w[1]; r.z = w[2];
    var nx = p.x - r.x, ny = p.y - r.y, nz = p.z - r.z, l = Math.hypot(nx, ny, nz); if (l < .01) { nx = -(p.vx - g.vx); ny = -(p.vy - g.vy); nz = -(p.vz - g.vz); l = Math.hypot(nx, ny, nz) || 1; } r.nx = nx / l; r.ny = ny / l; r.nz = nz / l; return r; // normale : du grand vers le petit
  };
  P._fragilite = function (o) { var m = FC.matieres[o.matiere], s = o.solidite; if (s === Infinity) return s; if (o.gele > .4 && m.gele) s *= .045; if (m.mou && o.mouille > .3) s *= o.gele > .4 ? 1.6 : 1 - .85 * Math.min(1, (o.mouille - .3) / .5); if (m.tient) s *= o.mouille > .15 ? 9 : 1; if (o.noir > 0) s *= 1 - .7 * o.noir; if (o.fele) s *= .7; return s; };

  P._chocs = function () {
    var L = this._liste, n = this._nl, i, c, calage = this.e.calage;
    for (i = 0; i < n; i++) {
      c = L[i]; var a = this.parNum.get(c.a), b = c.b ? this.parNum.get(c.b) : null, J = c.j;
      
      // la charge habituelle de CE contact (un poids posé) n'abîme rien : seul compte ce qui la dépasse
      var cle = c.a * 65536 + c.b, pa = this.paires[cle], base; if (!pa || pa[1] < this.e.n - 12) { pa = this.paires[cle] = [0, 0]; } base = pa[0]; pa[1] = this.e.n; pa[0] += (J - pa[0]) * (calage ? .3 : J > pa[0] * 3 + 1 ? .02 : .12); if (calage || (a && a.mort) || (b && b.mort)) continue;
      var x = J - 1.7 * base, ml = Math.min(a ? (a.fixe ? 1e9 : a.masse) : 1e9, b ? (b.fixe ? 1e9 : b.masse) : 1e9); if (ml > 6) x *= Math.max(.12, 6 / ml); // deux lourds qui se posent l'un sur l'autre ne se brisent pas : seule compte la vitesse
      var y = x; if (a && a.projectile && a.doux) y *= .22; if (b && b.projectile && b.doux) x *= .22; var am = Math.max(this._amorti(a, b), this._amorti(b, a)); if (am) { x *= 1 - .85 * am; y *= 1 - .85 * am; if (am > .5 && J > 1.2 && (this._dansMousse(a) || this._dansMousse(b))) this.regle('mousse-amortit', c.x, 0, 0, []); }
      var neuf = (a && a.projectile && !a.dort) || (b && b.projectile && !b.dort), gros = Math.max(x, y); if (gros < .25 && !neuf && !(a && a.colle > .4) && !(b && b.colle > .4) && !(a && a.role) && !(b && b.role)) continue;
      var p = this._point(a, b), px = p.x, py = p.y, pz = p.z, nx = p.nx, ny = p.ny, nz = p.nz, petit = (a && b && a.vol < b.vol) ? -1 : 1;
      var vr = Math.hypot((a ? a.vx : 0) - (b ? b.vx : 0), (a ? a.vy : 0) - (b ? b.vy : 0), (a ? a.vz : 0) - (b ? b.vz : 0));
      if (gros > .6 && vr > .5) this._ev('choc', px, py, pz, Math.min(1, gros / 30), { id: a ? a.id : 'table', autre: b ? b.id : 'table', matiere: a ? a.matiere : 'bois', matiere2: b ? b.matiere : 'bois', nx: nx, ny: ny, nz: nz, vitesse: vr });
      if (a) this._recoit(a, b, x, vr, px, py, pz); if (b) this._recoit(b, a, y, vr, px, py, pz);
      if (a && a.projectile && !a.mort) this._arrive(a, b, px, py, pz, J, vr); if (b && b.projectile && !b.mort) this._arrive(b, a, px, py, pz, J, vr);
      if (((a && a.colle > .4) || (b && b.colle > .4)) && a && !a.mort && (!b || !b.mort) && !(a.projectile && b && b.projectile && a.piece === b.piece)) this._coller(a, b, px, py, pz);
      else if (!a && b && b.colle > .4 && !b.mort) this._coller(b, null, px, py, pz);
    }
  };
  /* 10 fois par seconde : ce que chaque objet porte et ce qui le porte (N·s par pas). Rapier se tait quand les corps dorment : la charge, elle, demeure. */
  P._charges = function () {
    var k, i, L = this.objets, n = this.e.n, S = this.paires; for (i = 0; i < L.length; i++) L[i].chocs = 0;
    for (k in S) { var p = S[k], a = this.parNum.get(Math.floor(k / 65536)), nb = k % 65536, b = nb ? this.parNum.get(nb) : null; if (!a || (nb && !b)) { delete S[k]; continue; } if (p[1] < n - 7) { if ((a.dort || a.fixe) && (!b || b.dort || b.fixe)) p[1] = n; else { if (p[1] < n - 60) delete S[k]; continue; } } a.chocs += p[0]; if (b) b.chocs += p[0]; }
    for (i = 0; i < L.length; i++) { var o = L[i]; o.repos += (o.chocs - o.repos) * .5; o.chocs = 0; } };
  P._amorti = function (a, b) { if (!a) return 0; var m = FC.matieres[a.matiere], k = m.amortit || 0; if (a.projectile && !b) k = 0; if (this._dansMousse(a)) k = Math.max(k, .95); return k; };
  P._dansMousse = function (a) { if (!a || !this.nappe.active) return false; var j = this._case(a.x, a.z); return j >= 0 && this.nappe.mousse[j] > .12 && a.y - a.ey < this.nappe.mousse[j] + .15; };

  P._recoit = function (o, par, J, vr, x, y, z) {
    if (o.mort || J <= 0) return; var s = this._fragilite(o);
    if (par && par.projectile && !o.touche) { o.touche = 1; this._ev('touche', x, y, z, Math.min(1, J / 20), { id: o.id, autre: par.id }); }
    this._role_choc(o, par, J, vr, x, y, z); if (o.mort) return;
    if (J > 8) this._ebranle(o, J);
    if (s === Infinity || vr < .6) return;
    // le carton trempé ne se déchire que sous une boule dure : le reste l'écrase
    if (FC.matieres[o.matiere].mou && o.mouille > .3 && o.gele < .4 && !(par && par.projectile && !par.doux)) { o.affaisse = Math.min(.8, o.affaisse + Math.min(.02, .004 * J / s)); return; }
    if (J > s) return this._casser(o, x, y, z, J / s, par);
    if (J > .3 * s) { o.vie -= .55 * (J - .3 * s) / s; if (o.vie <= 0) return this._casser(o, x, y, z, 1, par); if (o.contenu && o.niveau > .02 && o.matiere !== 'metal' && !o.fele && J > .42 * s) this._feler(o, x, y, z, J / s); }
    else if (o.forme === 'bac' && o.matiere === 'verre' && J > .22 * s && !o.fele) this._feler(o, x, y, z, J / s);
  };
  P._ebranle = function (o, J) { // un grand choc rompt colle, glace et soudures
    for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (!l.coupe && l.resistance && (l.na === o.num || l.nb === o.num) && J > l.resistance) { this._couper(l, 'choc'); this._ev('decolle', l.ax, l.ay, l.az, .5, { id: o.id }); } } };
  P._feler = function (o, x, y, z, k) {
    var v = O.local(o, x, y, z), hx = o.hx, hy = o.hy, hz = o.hz, ax = Math.abs(v[0] / hx), ay = Math.abs(v[1] / hy), az = Math.abs(v[2] / hz), nx = 0, ny = 0, nz = 0; if (ax >= az && ax >= ay * .8) { nx = v[0] < 0 ? -1 : 1; v[0] = nx * hx; } else { nz = v[2] < 0 ? -1 : 1; v[2] = nz * hz; }
    if (o.forme === 'cylindre') { var l = Math.hypot(v[0], v[2]) || 1; nx = v[0] / l; nz = v[2] / l; v[0] = nx * hx; v[2] = nz * hx; }
    o.fele = borne(.3 + k * .6, .3, 1); o.fuite = { x: v[0], y: borne(v[1], -hy * .92, hy * .85), z: v[2], nx: nx, ny: ny, nz: nz }; this._ev('fuite', x, y, z, .6, { id: o.id, matiere: o.matiere }); this.regle(o.contenu && o.contenu.sable ? 'sable-coule' : 'verre-fuit', x, y, z, [o.id]);
  };

  var DEBRIS = { planches: 5, eclats: 4, dechire: 3, miettes: 5, cabosse: 0, coule: 0, eclabousse: 0 };
  P._casser = function (o, x, y, z, force, par) {
    if (o.mort) return; var m = FC.matieres[o.matiere], genre = m.casse; if (o.gele > .4 && m.gele) { genre = 'eclats'; this.regle('froid-cassant', o.x, o.y, o.z, [o.id]); }
    if (o.role === 'explosif' && o.mouille < .4) { this._sauter(o); return; }
    if (genre === 'cabosse') { o.vie = .5; o.solidite *= 1.6; if (o.contenu && o.niveau > .02) this._feler(o, x, y, z, 1); this._ev('casse', x, y, z, .3, { id: o.id, matiere: o.matiere, genre: genre, cabosse: true }); return; }
    if (!genre && o.solidite === Infinity) return;
    var vx = o.vx, vy = o.vy, vz = o.vz, t = o.taille;
    this._ev('casse', o.x, o.y, o.z, Math.min(1, .35 + force * .25), { id: o.id, quoi: o.type, matiere: o.matiere, genre: genre, taille: t.slice(), qx: o.qx, qy: o.qy, qz: o.qz, qw: o.qw, px: x, py: y, pz: z, vx: vx, vy: vy, vz: vz, par: par ? par.id : null });
    if (o.matiere === 'verre') this.regle('verre-brise', o.x, o.y, o.z, [o.id]); if (genre === 'coule') this.regle('sable-coule', o.x, o.y, o.z, [o.id]);
    this._vider(o); this._retirer(o, 'casse');
    if (o.matiere === 'baudruche') { this._ev('eclate', o.x, o.y, o.z, .5, { id: o.id }); this.regle('feu-ballon', o.x, o.y, o.z, [o.id]); return; }
    if (genre === 'eclats' && o.vol > .01) this._eclats(o.x, o.y, o.z, .35 + o.hx, 6);
    if (genre === 'coule') { this._gerbe('sable', o.x, o.y, o.z, Math.round(o.litres || 50 * o.vol), 1.5, o.hx, o.hy, o.hz, vx, vy, vz); return; }
    if (o.debris) return; var n = Math.min(DEBRIS[genre] || 0, o.vol < .06 ? 3 : 9), max = 24, i, vivants = 0; for (i = 0; i < this.objets.length; i++) if (this.objets[i].debris && !this.objets[i].mort) vivants++; n = Math.min(n, max - vivants);
    for (i = 0; i < n; i++) {
      var k = genre === 'planches' ? [t[0] * .9, Math.max(.05, t[1] * .12), t[2] * .26] : genre === 'dechire' ? [t[0] * .6, .05, t[2] * .5] : [t[0] * .34, t[1] * .3, t[2] * .34]; if (t[1] > t[0] * 2 && genre === 'planches') k = [Math.max(.06, t[0] * .4), t[1] * .5, Math.max(.05, t[2] * .4)];
      k = k.map(function (v) { return Math.max(.05, Math.min(1.3, v)); });
      var u = [this._ha(-.5, .5) * (t[0] - k[0]), (n > 1 ? (i + .5) / n - .5 : 0) * Math.max(.02, t[1] - k[1]), this._ha(-.5, .5) * (t[2] - k[2])]; if (o.ecarte) { var fa = i % 4; u[0] = fa === 0 ? t[0] / 2 + k[0] * .6 : fa === 1 ? -t[0] / 2 - k[0] * .6 : u[0]; u[2] = fa === 2 ? t[2] / 2 + k[2] * .6 : fa === 3 ? -t[2] / 2 - k[2] * .6 : u[2]; } var w = O.versMonde(o, u[0], u[1], u[2]);
      if (!FC.types._debris) FC.types._debris = { nom: 'morceau', matiere: 'bois', forme: 'boite', taille: [.3, .1, .3], debris: true };
      var d = this._creer({ id: o.id + '~' + (i + 1), type: '_debris', matiere: o.matiere, taille: k, x: w[0], y: Math.max(k[1] / 2 + .01, w[1]), z: w[2], centre: true, q: { x: o.qx, y: o.qy, z: o.qz, w: o.qw }, masse: Math.max(.08, o.masseBase * .8 / n), solidite: Infinity, debris: true, parent: o.type, mouille: o.mouille, temp: Math.min(o.temp, 200), feu: o.feu * .8, gele: o.gele });
      d.noir = o.noir; d.brulera = .5; var dx = w[0] - x, dy = w[1] - y, dz = w[2] - z, l = Math.hypot(dx, dy, dz) || 1, e = Math.min(5, 1 + force * 1.2) * (genre === 'dechire' ? .5 : 1), bd = this.corps.get(d.num);
      bd.setLinvel(V(vx * .8 + dx / l * e, vy * .8 + dy / l * e + .8, vz * .8 + dz / l * e), true); bd.setAngvel(V(this._ha(-4, 4), this._ha(-4, 4), this._ha(-4, 4)), true);
    }
  };
  /* des éclats : ils coupent les cordes proches et crèvent les ballons */
  P._eclats = function (x, y, z, r, n) {
    this._gerbe('grele', x, y, z, n, 3.5, .1, .1, .1, 0, 1, 0); var i, l;
    for (i = 0; i < this.liens.length; i++) { l = this.liens[i]; if (l.coupe || l.matiere !== 'corde' || l.incoupable) continue; if (this._distCorde(l, x, y, z) < r) { this._couper(l, 'eclat'); this.regle('eclat-coupe', x, y, z, [l.id]); } }
    for (i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.mort && o.matiere === 'baudruche' && !o.projectile && this._distBoite(o, x, y, z) < r) { this.regle('eclat-coupe', o.x, o.y, o.z, [o.id]); this._casser(o, x, y, z, 1); } }
  };
  P._distSeg = function (ax, ay, az, bx, by, bz, x, y, z) { var ux = bx - ax, uy = by - ay, uz = bz - az, L = ux * ux + uy * uy + uz * uz, t = L > 1e-9 ? borne(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / L, 0, 1) : 0; return Math.hypot(ax + ux * t - x, ay + uy * t - y, az + uz * t - z); };
  P._distCorde = function (l, x, y, z) { if (l.type === 'poulie') { var m = l.monde, n = l.monde2; return Math.min(this._distSeg(l.ax, l.ay, l.az, m[0], m[1], m[2], x, y, z), this._distSeg(m[0], m[1], m[2], n[0], n[1], n[2], x, y, z), this._distSeg(l.bx, l.by, l.bz, n[0], n[1], n[2], x, y, z)); } return this._distSeg(l.ax, l.ay, l.az, l.bx, l.by, l.bz, x, y, z); };
  P._distBoite = function (o, x, y, z) { var v = O.local(o, x, y, z), dx = Math.max(0, Math.abs(v[0]) - o.hx), dy = Math.max(0, Math.abs(v[1]) - o.hy), dz = Math.max(0, Math.abs(v[2]) - o.hz); return Math.sqrt(dx * dx + dy * dy + dz * dz); };

  /* rayon maison contre les boîtes : premier obstacle entre deux points, ou null */
  P._obstacle = function (ax, ay, az, bx, by, bz, sauf, sauf2, lourd) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, me = null, mt = 1, L = this.objets;
    for (var i = 0; i < L.length; i++) { var o = L[i]; if (o.mort || o === sauf || o === sauf2 || o.laissePasser || o.ajouree || o.debris || o.projectile || (lourd && !o.fixe && o.masse < lourd)) continue;
      if (Math.min(ax, bx) > o.x + o.ex || Math.max(ax, bx) < o.x - o.ex || Math.min(ay, by) > o.y + o.ey || Math.max(ay, by) < o.y - o.ey || Math.min(az, bz) > o.z + o.ez || Math.max(az, bz) < o.z - o.ez) continue;
      var p = O.local(o, ax, ay, az), px = p[0], py = p[1], pz = p[2], d = O.detourne(o, dx, dy, dz), t0 = 0, t1 = 1, k, P0 = [px, py, pz], D = [d[0], d[1], d[2]], H = [o.hx, o.hy, o.hz], ok = true;
      for (k = 0; k < 3; k++) { if (Math.abs(D[k]) < 1e-9) { if (Math.abs(P0[k]) > H[k]) { ok = false; break; } } else { var a = (-H[k] - P0[k]) / D[k], b = (H[k] - P0[k]) / D[k]; if (a > b) { var c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) { ok = false; break; } } }
      if (ok && t0 < mt) { mt = t0; me = o; } }
    return me;
  };

  /* ───────── explosion ───────── */
  P._explose = function (x, y, z, force, rayon, opt) {
    opt = opt || {}; this._ev('explose', x, y, z, Math.min(1, force / 14), { rayon: rayon, doux: !!opt.doux, artifice: !!opt.artifice, source: opt.source || null }); var L = this.objets.slice(), i;
    for (i = 0; i < L.length; i++) {
      var o = L[i]; if (o.mort || o === opt.sauf) continue; var d = this._distBoite(o, x, y, z); if (d > rayon) continue; var k = 1 - d / rayon; k = k * (2 - k); var ab = this._obstacle(x, y + .05, z, o.x, o.y, o.z, o, opt.sauf, 14); if (ab) k *= ab.fixe ? .015 : .35;
      var dx = o.x - x, dy = o.y - y + .25, dz = o.z - z, l = Math.hypot(dx, dy, dz) || 1, dv = force * k * Math.min(1, Math.sqrt(9 / Math.max(1, o.masse))) * .8, b = this.corps.get(o.num);
      if (!o.fixe && b && !this._porteFixe(o)) { b.applyImpulse(V(dx / l * dv * o.masse, dy / l * dv * o.masse, dz / l * dv * o.masse), true); b.applyTorqueImpulse(V(this._ha(-1, 1) * dv * o.masse * .06 * o.hy, this._ha(-1, 1) * dv * o.masse * .04 * o.hy, this._ha(-1, 1) * dv * o.masse * .06 * o.hy), true); }
      if (o.role === 'bougie' && o.feu > 0) this._eteindre(o, 'vent-bougie');
      if (!opt.doux) { var J = force * k * 7; this._ebranle(o, J); this._role_choc(o, null, J * .5, 5, x, y, z); if (o.mort) continue;
        if (o.role === 'explosif' && o.mouille < .4 && k > .25) { if (o.meche < 0 || o.meche > .3) { o.meche = .12 + d * .06; this.regle('chaine', o.x, o.y, o.z, [o.id]); } continue; }
        var s = this._fragilite(o); if (J > s) this._casser(o, x, y, z, J / s); else if (J > .3 * s) { o.vie -= .6 * J / s; if (o.vie <= 0) this._casser(o, x, y, z, 1); else if (o.contenu && o.niveau > .02 && !o.fele && o.matiere !== 'metal') this._feler(o, x, y, z, .6); }
        if (o.projectile && !o.mort && !o.effetFait && FC.munition(o.projectile).explose && (o.compte < 0 || o.compte > .3)) { o.compte = .12 + d * .06; this.regle('chaine', o.x, o.y, o.z, [o.id]); }
        if (!o.mort && FC.matieres[o.matiere].explose) o.temp += 300 * k; }
    }
    if (!opt.doux) for (i = 0; i < this.liens.length; i++) { var c = this.liens[i]; if (!c.coupe && c.matiere === 'corde' && !c.incoupable && this._distCorde(c, x, y, z) < rayon * .55) this._couper(c, 'explosion'); }
    var S = this.substances; for (i = 0; i < S.n; i++) { var ax = S.x[i] - x, ay = S.y[i] - y, az = S.z[i] - z, q = Math.hypot(ax, ay, az) || 1; if (q < rayon * 1.3) { var f = force * (1 - q / rayon / 1.3); S.vx[i] += ax / q * f; S.vy[i] += ay / q * f + f * .3; S.vz[i] += az / q * f; } }
    if (!opt.doux) this._gerbe('etincelle', x, y, z, opt.artifice ? 26 : 12, force * .6, .1, .1, .1, 0, 1.5, 0);
    this._nappeSouffle(x, z, rayon * .7); this._ajoutVent({ genre: 'souffle', x: x, y: y, z: z, dx: 0, dy: 1, dz: 0, force: force, portee: rayon * 1.5, rayon: rayon * 1.5, reste: .15, fait: 1 });
  };
  P._sauter = function (o) { // un explosif
    if (o.mort) return; var e = o.explose || { force: 14, rayon: 2 }; this.regle('feu-poudre', o.x, o.y, o.z, [o.id]); var x = o.x, y = o.y, z = o.z; this._ev('casse', x, y, z, 1, { id: o.id, quoi: o.type, matiere: o.matiere, genre: 'explose', taille: o.taille.slice(), qx: o.qx, qy: o.qy, qz: o.qz, qw: o.qw, px: x, py: y, pz: z, vx: o.vx, vy: o.vy, vz: o.vz }); this._retirer(o, 'explose'); this._explose(x, y, z, e.force, e.rayon, { artifice: e.artifice, source: o.id });
  };

  /* ───────── l'effet des munitions ───────── */
  P._arrive = function (o, cible, x, y, z, J, vr) {
    var mu = FC.munition(o.projectile); if (o.effetFait === 1 && !o.rebonds) return; var vl = Math.hypot(o.vx, o.vy, o.vz); if (vl > 1 && !(o.touches && mu.meche)) { o.dirx = o.vx / vl; o.diry = o.vy / vl; o.dirz = o.vz / vl; } if (o.groupe && this.e.t - o.ne > .05) { this._separer(o); return; }
    if (cible && cible.projectile && cible.piece === o.piece) return; if (this.e.t - (o.dernierChoc || -9) < .09) return; o.dernierChoc = this.e.t; o.touches++; o.neuve = 0;
    if (mu.alourdit && !o.surpoids) { o.surpoids = mu.alourdit; this._poids(o, true); var b = this.corps.get(o.num); b.setGravityScale(1, true); b.setLinearDamping(.05); this._ev('effet', x, y, z, .6, { id: o.id, munition: mu.id, quoi: 'alourdit' }); }
    if (mu.colleApres && o.touches >= mu.colleApres) o.colle = 1;
    if (mu.colle && o.colle > .4 && !o.etale) { o.etale = 1; this._collerAutour(o, x, y, z, mu.rayonEffet || .75); if (cible) { cible.colle = Math.max(cible.colle, .35); if (mu.allege && !cible.allege && !cible.fixe) { cible.allege = mu.allege * .5; this._poids(cible, true); } } }
    if (mu.aimant && cible && !o.accroche && FC.matieres[cible.matiere].aimante && cible.aimante !== 0 && !mu.colle) { o.accroche = 1; this._coller(o, cible, x, y, z, 'aimante', { porteMax: 60, resistance: 30 }); }
    if (mu.meche) { if (o.compte < 0) { o.compte = mu.meche; this._ev('effet', x, y, z, .3, { id: o.id, munition: mu.id, quoi: 'meche' }); } return; }
    if (mu.fragile) return this._effet(o, mu, x, y, z, 1, cible);
    if (mu.rebonds && (mu.explose || mu.verse || mu.elec || mu.feu || mu.froid || mu.eclats)) { if (o.rebonds > 0 && vr > 1.2) { o.rebonds--; this._effet(o, mu, x, y, z, .45, cible, true); if (!o.rebonds && !o.mort) o.effetFait = 1; } return; }
    if (mu.feu && cible) this._chauffe(cible, 260); if (mu.elec && !o.effetFait) { o.effetFait = 1; this._decharge(cible, x, y, z, mu.elec); if (mu.aimant) o.courantMun = mu.elec; }
    if (mu.froid && mu.matiere === 'glace' && !o.effetFait) { o.effetFait = 1; this._givre(x, y, z, .8, .7, o); } if (mu.soleil && !o.soleil && !o.mort) { o.soleil = mu.rayonEffet; this.corps.get(o.num).setLinearDamping(3); this.corps.get(o.num).setAngularDamping(9); this._ev('effet', x, y, z, 1, { id: o.id, munition: mu.id, quoi: 'soleil' }); }
  };
  /* k : part de l'effet (grappe, rebonds) ; garde : la boule survit */
  P._effet = function (o, mu, x, y, z, k, cible, garde) {
    k *= o.partMun === 1 ? 1 : .6; o.effetFait = garde ? 0 : 1; var ve = mu.vent, dx = o.dirx || 0, dy = o.diry || 0, dz = o.dirz === undefined ? -1 : o.dirz, pe = ve && ve.elan ? 5 : 0; var r = (mu.rayonEffet || 1) * (k < 1 ? .5 + k * .5 : 1), s, y1 = Math.max(.12, y + .06);
    this._ev('effet', x, y, z, k, { id: o.id, munition: mu.id, quoi: 'effet', cible: cible ? cible.id : null, rayon: r }); if (!garde) this._retirer(o, 'effet');
    if (mu.explose) this._explose(x, y1, z, mu.explose.force * (k < 1 ? .6 + .4 * k : 1), mu.explose.rayon * (k < 1 ? .65 + .35 * k : 1), { doux: mu.explose.doux, sauf: garde ? o : null, source: o.id });
    if (mu.verse) for (s in mu.verse) this._gerbe(s, x, y1, z, Math.max(3, Math.round(mu.verse[s] * k)), mu.explose ? 5 : 2.2 + r, .16, .12, .16, o.vx * .12 + dx * pe, 1.2 + dy * pe * .5, o.vz * .12 + dz * pe);
    if (mu.feu) this._feuAutour(x, y, z, r, k); if (mu.froid) this._givre(x, y, z, r, k); if (mu.elec) this._decharge(cible, x, y, z, mu.elec * k); if (mu.eclats) this._eclats(x, y, z, r, 14);
    if (mu.savon) this._savonne(x, y, z, r + .2); if (ve && ve.elan) this._ajoutVent({ genre: 'bouffee', x: x - dx * .35, y: Math.max(.1, y - dy * .35), z: z - dz * .35, dx: dx, dy: dy, dz: dz, elan: ve.elan * (k < 1 ? .4 + .6 * k : 1), force: ve.force, rayon: ve.rayon, portee: ve.portee || 2.4, dure: ve.dure, reste: ve.dure, chaud: ve.chaud || 0 });
    else if (mu.vent) this._ajoutVent({ genre: mu.vent.tourne ? 'tourbillon' : 'jet', x: x, y: Math.max(.02, y - .2), z: z, dx: 0, dy: 1, dz: 0, force: mu.vent.force, portee: mu.vent.tourne ? 4 : 3, rayon: mu.vent.rayon, reste: mu.vent.dure });
    if (mu.verse && mu.verse.colle) this._collerAutour(null, x, y, z, r); if (mu.bati && !garde) { var c = this._creer({ id: 'pate' + (++this.e.nb), type: mu.bati, x: x, z: z, y: Math.max(0, y - .1), taille: [.85, .62, .75], mouille: .5, bati: 1 }); c.age = 0; }
  };
  P._collerAutour = function (o, x, y, z, r) {
    var L = this.objets, i, pris = []; for (i = 0; i < L.length; i++) { var a = L[i]; if (a.mort || a === o || (a.projectile && o && a.piece === o.piece)) continue; if (this._distBoite(a, x, y, z) < r * .6) { a.colle = Math.max(a.colle, .35); pris.push(a); } }
    for (i = 0; i < pris.length && i < 5; i++) for (var j = i + 1; j < pris.length && j < 5; j++) if (this._distBoite(pris[j], pris[i].x, pris[i].y, pris[i].z) < Math.max(pris[i].hx, pris[i].hy) + .12 && Math.abs(pris[i].y - pris[j].y) < pris[i].ey + pris[j].ey + .06) this._coller(pris[i], pris[j], x, y, z);
    if (y < .35) { this._nappePose('colle', x, z, .8, .45); for (i = 0; i < pris.length; i++) if (!pris[i].fixe && pris[i].y - pris[i].ey < .06) this._coller(pris[i], null, pris[i].x, .02, pris[i].z); }
  };
})();
