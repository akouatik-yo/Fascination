/* Fracas · le monde : FC.monde(niveau, graine). Un pas fixe de 1/60 s, déterministe, sans DOM.
   Tout ce qui varie est en données simples dans this.e, objets, liens, nappe, substances… : photo() copie, restaurer() rend à l'identique. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, O = FC._O, P = FC._P, DT = O.DT;
  var calme0 = 40; // pas consécutifs sans mouvement
  FC.niveaux = FC.niveaux || [];
  /* mécanismes ajoutés : { id, preparer(m), pas(m, dt), photo(m) → données simples, restaurer(m, données) } ; ce qu'ils rangent dans m.e est photographié d'office */
  FC.mecanismes = FC.mecanismes || [];
  var RA = globalThis.RAPIER;
  FC.pret = (function () { if (!RA) return Promise.reject(new Error('Fracas : vendor/rapier3d.js manque')); var w = console.warn; console.warn = function () {}; return Promise.resolve(RA.init()).then(function () { console.warn = w; FC.estPret = true; return FC; }, function (e) { console.warn = w; throw e; }); })();
  if (FC.pret.catch) FC.pret.catch(function () {});

  function Monde(niveau, graine) {
    if (!FC.estPret) throw new Error('Fracas : attendre FC.pret avant FC.monde');
    this.niveau = niveau; this.graine = graine || 1; var k, i, L;
    this.reglages = {}; for (k in FC.CANON) this.reglages[k] = FC.CANON[k]; for (k in niveau.canon || {}) this.reglages[k] = niveau.canon[k];
    var c = this.reglages, self = this; this.canon = function (plateau, inclinaison) { return O.bouche(c, plateau, inclinaison); }; for (k in c) this.canon[k] = c[k];
    var t = this.table = { x0: -6.5, x1: 6.5, z0: -4, z1: 3.6 }; for (k in niveau.table || {}) t[k] = niveau.table[k]; this.bords = !!niveau.bords;
    this.e = { t: 0, n: 0, num: 0, nb: 0, rng: (this.graine * 7919 + 13) | 0, tirs: 0, fusions: 0, dernierTir: -99, fini: null, calage: 1, bouge: 0, vues: {}, munis: {}, finis: {}, depart: {}, buts: [], census: {}, prises: [], elec: 0, frontGel: 0, gele: 0, bruit: -9, sec: 0, coule: 0, aTrier: 0, feuActif: 0 };
    this.objets = []; this.liens = []; this.arcs = []; this.vents = []; this.evenements = []; this.stock = {}; for (k in niveau.munitions || {}) this.stock[k] = niveau.munitions[k]; this.strict = false; this.etoiles = 0; this.calme = false;
    this.but = { texte: niveau.phrase || '', fait: 0, total: (niveau.buts || []).length, gagne: false, rate: false, raison: null, objet: null, liste: (niveau.buts || []).map(function (b) { return { texte: b.texte || '', fait: false, progres: 0 }; }) };
    this.parNum = new Map(); this.parId = new Map(); this.parCol = new Map(); this.corps = new Map(); this.solides = []; this._pt = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0 }; this._liste = []; this._nl = 0; this.paires = {};
    var w = this.w = new RA.World({ x: 0, y: -c.g, z: 0 }); w.timestep = DT; this.file = new RA.EventQueue(true);
    var s = this.sol = w.createRigidBody(RA.RigidBodyDesc.fixed()), lx = (t.x1 - t.x0) / 2, lz = (t.z1 - t.z0) / 2, mx = (t.x1 + t.x0) / 2, mz = (t.z1 + t.z0) / 2; this.e.sol = s.handle;
    function bloc(x, y, z, a, b, d) { w.createCollider(RA.ColliderDesc.cuboid(a, b, d).setTranslation(x, y, z).setFriction(.7).setRestitution(.12), s); }
    if (!niveau.sansTable) bloc(mx, -.4, mz, lx, .4, lz); if (niveau.mur || niveau.bords) bloc(mx, 3, t.z0 - .3, lx + .6, 6, .3); if (niveau.bords) { bloc(t.x0 - .3, 3, mz, .3, 6, lz); bloc(t.x1 + .3, 3, mz, .3, 6, lz); }
    this.substances = this._neufSubstances(); this.nappe = this._neufNappe(t);
    L = (niveau.objets || []).concat((niveau.temoins || []).filter(function (o) { return typeof o === 'object' && o.type && FC.types[o.type]; }));
    for (i = 0; i < L.length; i++) { var d = {}; for (k in L[i]) d[k] = L[i][k]; var o; if (this.parId.has(d.id)) throw new Error('Fracas : deux objets portent le nom « ' + d.id + ' »');
      if (d.sur) { var p = this.parId.get(d.sur); if (!p) throw new Error('Fracas : ' + d.id + ' est posé sur « ' + d.sur + ' », inconnu (le déclarer avant)'); if (d.x === undefined) d.x = p.x; if (d.z === undefined) d.z = p.z; d.y = p.y + p.ey + (d.y || 0); }
      if (d.dans) { var q = this.parId.get(d.dans); if (!q) throw new Error('Fracas : ' + d.id + ' est dans « ' + d.dans + ' », inconnu'); if (d.x === undefined) d.x = q.x; if (d.z === undefined) d.z = q.z; d.y = q.y - q.ey + (q.paroi || .06) + (d.y || .03) + (FC.types[d.type].nage ? q.ey * .5 : 0); delete d.dans; }
      o = this._creer(d); if (o.ouvre) o.origine = [o.x, o.y, o.z]; if (d.feu === undefined && o.feu) o.temp = 500; (this.e.census[o.type] = this.e.census[o.type] || []).push(o.id); }
    L = niveau.liens || []; for (i = 0; i < L.length; i++) this._lier(L[i]);
    for (i = 0; i < this.objets.length; i++) { o = this.objets[i]; if (o.fixe) continue; if ((o.role === 'balance' || o.role === 'moulin' || o.role === 'engrenage') && !o.libre && !this.liens.some(function (l) { return (l.type === 'charniere' || l.type === 'axe') && (l.na === o.num || l.nb === o.num); })) { var h = this._lier({ type: 'charniere', a: o.id, axe: o.debout ? 'y' : 'z', frein: o.role === 'moulin' ? .15 : .4 }); h.interne = false; h.pivot = 1; if (o.role === 'balance' && o.butee !== 0) this._joint(h).setLimits(-.42, .42); } }
    this._solides(); var n = niveau.calage === undefined ? 24 : niveau.calage; for (i = 0; i < n; i++) this._avance(true);
    this.e.calage = 0; this.e.t = 0; this.e.n = 0; for (k in this.paires) this.paires[k][1] = 0; this.evenements.length = 0; for (i = 0; i < this.objets.length; i++) { o = this.objets[i]; o.ne = 0; this.e.depart[o.id] = [o.x, o.y, o.z]; } FC.mecanismes.forEach(function (x) { if (x.preparer) x.preparer(self); }); this._pieds(.1); this._humeurs(.1); this._juger(0); this._bouts(); this.temps = 0; this.tirs = 0;
  }
  Object.keys(P).forEach(function (k) { Monde.prototype[k] = P[k]; });
  var M = Monde.prototype;

  M._ev = function (type, x, y, z, force, plus) { if (this.e.calage) return; var e = { type: type, t: this.e.t, x: x, y: y, z: z, force: force }; if (plus) for (var k in plus) e[k] = plus[k]; if (type === 'explose' || (type === 'casse' && force > .5)) this.e.bruit = this.e.t; if (this.evenements.length < 160 || type === 'gagne' || type === 'perdu' || type === 'declenche') this.evenements.push(e); };
  /* une réaction de la table a lieu : la première fois, on la découvre */
  M.regle = function (id, x, y, z, ids) { if (this.e.vues[id] || this.e.calage) return; var r = FC.regle[id]; if (!r) throw new Error('Fracas : règle inconnue ' + id); this.e.vues[id] = this.e.t || .001; this._ev('decouverte', x, y, z, 1, { regle: id, nom: r.nom, phrase: r.phrase, ids: ids || [] }); };
  M._solides = function () { var S = this.solides; S.length = 0; for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.mort && !o.laissePasser && !o.ajouree && !(o.debris && o.vol < .02)) S.push(o); } };

  M.pas = function () { this.evenements.length = 0; if (this.e.fini === 'fermé') return; this._avance(false); return this; };
  M._avance = function (calage) {
    var e = this.e, L = this.objets, i, o, b, p, w = this.w, n = e.n;
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.fixe && !o.ouvre) continue; o.x0 = o.x; o.y0 = o.y; o.z0 = o.z; o.qx0 = o.qx; o.qy0 = o.qy; o.qz0 = o.qz; o.qw0 = o.qw; }
    this._venter(); this._aimanter(); this._flotter(); this._mecanique(); this._bouts();
    w.step(this.file); this._lire();
    // poses et vitesses AVANT le choc sont encore dans les objets : les dégâts se jugent là-dessus
    this._chocs();
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort || o.fixe && !o.ouvre) continue; b = this.corps.get(o.num); if (!b) continue; if (b.isSleeping()) { if (!o.dort) { o.vx = o.vy = o.vz = o.wx = o.wy = o.wz = 0; o.dort = true; } continue; } o.dort = false;
      p = b.translation();
      // le solveur perd parfois un tout petit éclat (position non finie) : on le retire avant qu'il n'emporte le monde
      if (!(Number.isFinite(p.x + p.y + p.z))) { this._retirer(o, 'tombe'); continue; }
      o.x = p.x; o.y = p.y; o.z = p.z; p = b.rotation(); o.qx = p.x; o.qy = p.y; o.qz = p.z; o.qw = p.w; p = b.linvel(); o.vx = p.x; o.vy = p.y; o.vz = p.z; p = b.angvel(); o.wx = p.x; o.wy = p.y; o.wz = p.z; this._etendue(o);
      if (!o.projectile) { p = Math.hypot(o.vx, o.vy, o.vz); if (p > 22) { p = 22 / p; o.vx *= p; o.vy *= p; o.vz *= p; b.setLinvel({ x: o.vx, y: o.vy, z: o.vz }, true); } } // rien n'est catapulté par un simple chevauchement
      if (o.y < (this.plateau ? -1.25 : -5) || Math.abs(o.x) > 40 || o.z < -40) { o.parti = true; this._ev('tombe', o.x, o.y, o.z, Math.min(1, o.masse / 20), { id: o.id, quoi: o.type }); this._retirer(o, 'tombe'); } }
    if (n % 6 === 4) this._charges(); this._contenus(); this._particules();
    if (!calage) { if (n % 2 === 0) this._etaler(); if (n % 6 === 1) this._pieds(.1); if (n % 6 === 3) this._chaleur(.1); if (n % 6 === 5) { this._courant(.1); this._machines(.1); this._etirer(.1); } }
    if (!calage) for (i = 0; i < FC.mecanismes.length; i++) if (FC.mecanismes[i].pas) FC.mecanismes[i].pas(this, DT);
    if (e.aTrier) { e.aTrier = 0; for (i = 0; i < L.length; i++) if (L[i].mort) { o = L[i]; this.parNum.delete(o.num); if (this.parId.get(o.id) === o) this.parId.delete(o.id); if (!o.debris && !o.projectile) e.finis[o.id] = o.raison; } this.objets = L = L.filter(function (a) { return !a.mort; }); if (this.liens.length > 60) this.liens = this.liens.filter(function (l) { return !(l.coupe && l.interne); }); this._solides(); }
    else if (n % 30 === 0) this._solides();
    e.n++; e.t = calage ? 0 : e.t + DT; if (calage) return;
    this._repos(); if (n % 6 === 2) { this._humeurs(.1); this._juger(.1); } this.temps = e.t; this.tirs = e.tirs;
  };
  M._lire = function () { var L = this._liste, k = 0, self = this; this.file.drainContactForceEvents(function (ev) { var a = self.parCol.get(ev.collider1()), b = self.parCol.get(ev.collider2()); if (!a && !b) return; if (!a) { a = b; b = null; } var j = ev.totalForceMagnitude() * DT, c = L[k]; if (!c) c = L[k] = { a: 0, b: 0, j: 0, x: 0 }; c.a = a.num; c.b = b ? b.num : 0; c.j = j; k++; }); this._nl = k;
    // l'ordre des événements ne doit pas dépendre d'autre chose que du monde : paires fusionnées puis triées
    if (k > 1) { var T = L.slice(0, k).sort(function (x, y) { return x.a - y.a || x.b - y.b || x.j - y.j; }), m = 0, i; for (i = 0; i < k; i++) { if (m && T[m - 1].a === T[i].a && T[m - 1].b === T[i].b) T[m - 1].j += T[i].j; else { var t = T[m]; T[m] = T[i]; T[i] = t; m++; } } for (i = 0; i < k; i++) L[i] = T[i]; this._nl = m; } };

  /* calme : rien ne bouge, ne coule, ne brûle vers une fin, n'attend une mèche */
  M._repos = function () { var e = this.e, L = this.objets, i, o, b = false; for (i = 0; i < L.length && !b; i++) { o = L[i]; if (o.compte >= 0 || o.meche >= 0 || o.groupe) b = true; else if (!o.dort && !o.fixe && !o.nage && Math.hypot(o.vx, o.vy, o.vz) + Math.hypot(o.wx, o.wy, o.wz) * .3 > (o.projectile ? .35 : .22) && o.role !== 'moulin' && o.role !== 'ballon' && o.role !== 'engrenage') b = true; else if (o.feu > 0 && !o.projectile && o.combustible !== Infinity) b = true; else if (o.projectile && o.chaleurReste > 0) b = true; else if (o.fuite && o.niveau > .02 && !o.glace && (o.contenu.sable || o.niveau * (o.hy * 2) - o.hy > o.fuite.y)) b = true; else if (o.courant > 0) b = true; else if (o.ouvert > 0 && o.ouvert < 1) b = true; else if (FC.matieres[o.matiere].mou && o.mouille > .32 && o.affaisse < .75 && !o.debris && o.gele < .4) b = true; }
    var S = this.substances; if (!b) for (i = 0; i < S.n; i++) if (S.type[i] !== 4 && S.type[i] !== 5 && S.type[i] !== 8) { b = true; break; } if (!b && this.nappe.brule) b = true; if (!b && this.liens.some(function (l) { return l.type === 'meche' && l.allume && !l.coupe; })) b = true;
    e.bouge = b ? 0 : e.bouge + 1; this.calme = e.bouge >= calme0 || (e.t - e.dernierTir > 25 && e.t > 25); };

  M.viser = function (r, n) { return O.trajectoire(this.reglages, r, FC.munition(r.munition || 'boule'), n || 90); };
  M.pointer = function (x, y, z, puissance, haut, munition) { return O.pointer(this.reglages, x, y, z, puissance === undefined ? .7 : puissance, haut, FC.munition(munition || 'boule')); };
  M.fusionner = function (a, b) { var id = FC.fusion(a, b), s = this.stock; if (!id) { this._ev('fusion', 0, 0, 0, .2, { a: a, b: b, ratee: true, phrase: FC.fusionRatee(a, b) }); return null; } if (this.strict && (!(s[a] > 0) || !(s[b] > (a === b ? 1 : 0)))) return null; s[a] = Math.max(0, (s[a] || 0) - 1); s[b] = Math.max(0, (s[b] || 0) - 1); s[id] = (s[id] || 0) + 1; this.e.fusions++; this._ev('fusion', 0, 0, 0, 1, { a: a, b: b, munition: id }); return id; };

  /* ───────── photo : l'état entier. Le monde repart lui-même de sa photo, pour que les deux suites soient identiques au bit près. */
  var CLES = ['e', 'paires', 'liens', 'arcs', 'vents', 'stock', 'but', 'etoiles', 'calme', 'substances', 'nappe', 'temps', 'tirs'];
  M.photo = function () { var p = { rapier: this.w.takeSnapshot(), objets: O.copie(this.objets), evenements: [] }; for (var i = 0; i < CLES.length; i++) p[CLES[i]] = O.copie(this[CLES[i]]); p.mec = {}; for (i = 0; i < FC.mecanismes.length; i++) if (FC.mecanismes[i].photo) p.mec[FC.mecanismes[i].id] = O.copie(FC.mecanismes[i].photo(this)); this._rebrancher(p.rapier); return p; };
  M.restaurer = function (p) { if (!p) return false; var i, k, self = this, avant = this.parNum, neufs = [];
    for (i = 0; i < CLES.length; i++) { k = CLES[i]; if ((k === 'substances' || k === 'nappe') && this[k]) { for (var q in p[k]) if (ArrayBuffer.isView(p[k][q])) this[k][q].set(p[k][q]); else this[k][q] = p[k][q]; } else this[k] = O.copie(p[k]); } this.nappe.version = (this.nappe.version || 0) + 1000; this.evenements.length = 0;
    for (i = 0; i < p.objets.length; i++) { var s = p.objets[i], o = avant.get(s.num); if (o) { for (k in o) if (!(k in s)) delete o[k]; for (k in s) o[k] = O.copie(s[k]); } else o = O.copie(s); neufs.push(o); } this.objets = neufs; this.parNum = new Map(); this.parId = new Map(); neufs.forEach(function (o) { self.parNum.set(o.num, o); self.parId.set(o.id, o); });
    this._rebrancher(p.rapier); this._solides(); for (i = 0; i < FC.mecanismes.length; i++) if (FC.mecanismes[i].restaurer) FC.mecanismes[i].restaurer(this, O.copie(p.mec && p.mec[FC.mecanismes[i].id])); return true; };
  M._rebrancher = function (octets) { var v = this.w, i, k; this.w = RA.World.restoreSnapshot(octets); this.w.timestep = DT; v.free(); this.file.free(); this.file = new RA.EventQueue(true); this.sol = this.w.getRigidBody(this.e.sol); this.corps = new Map(); this.parCol = new Map(); for (i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.mort) continue; this.corps.set(o.num, this.w.getRigidBody(o.h)); for (k = 0; k < o.hc.length; k++) this.parCol.set(o.hc[k], o); } };
  M.liberer = function () { if (!this.w) return; this.w.free(); this.file.free(); this.w = null; this.e.fini = 'fermé'; };
  /* une empreinte de l'état, pour prouver l'identité */
  M.empreinte = function () { var h = 2166136261, f = new Float32Array(1), u = new Uint32Array(f.buffer); function a(v) { f[0] = v; h = Math.imul(h ^ u[0], 16777619) >>> 0; } this.objets.forEach(function (o) { a(o.num); a(o.x); a(o.y); a(o.z); a(o.qx); a(o.qy); a(o.qz); a(o.vx); a(o.vy); a(o.vz); a(o.temp); a(o.mouille); a(o.feu); a(o.gele); a(o.vie); a(o.niveau); a(o.affaisse); }); var S = this.substances; a(S.n); for (var i = 0; i < S.n; i++) { a(S.x[i]); a(S.y[i]); a(S.z[i]); } var N = this.nappe; for (i = 0; i < N.eau.length; i++) { a(N.eau[i]); a(N.huile[i]); a(N.mousse[i]); a(N.gel[i]); a(N.feu[i]); } a(this.e.rng); a(this.e.t); return h; };

  /* à lancer pendant un écran d'attente : fait passer le moteur par tous ses chemins, pour que le premier tir ne hoquète pas. Rend une promesse ; tranches courtes. */
  FC.prechauffer = function () {
    return FC.pret.then(function () { return new Promise(function (fini) {
      var L = [{ id: 's', type: 'etagere', x: 0, z: -1, y: 1.5 }, { id: 'a', type: 'aquarium', sur: 's' }, { id: 'p', type: 'poisson', dans: 'a' }, { id: 'f', type: 'foyer', x: 0, z: -1 }, { id: 'c', type: 'carton', x: 1, z: 0 }, { id: 'k', type: 'caisse', x: 2, z: 0 }, { id: 'b', type: 'baril', x: 3, z: 0 }, { id: 'v', type: 'ventilateur', x: -2, z: 0, marche: 1 }, { id: 'n', type: 'nain', x: -3, z: 0 }];
      var m = FC.monde({ objets: L, liens: [{ type: 'corde', a: 'n', monde: [-3, 3, 0] }] }, 1), T = ['bombe', 'eau', 'neige', 'foudre', 'braise+huile', 'colle', 'mousse'], i = 0, tard = typeof setTimeout === 'function' ? setTimeout : function (f) { f(); };
      (function tranche() { var h = Date.now(); while (Date.now() - h < 12 && i < 420) { if (i % 60 === 5) m.tirer({ munition: T[Math.floor(i / 60)], plateau: (i / 60 - 3) * 3, inclinaison: 8, puissance: .7 }); if (i === 200) m.restaurer(m.photo()); m.pas(); i++; } if (i < 420) tard(tranche, 0); else { m.liberer(); fini(true); } })(); }); });
  };
  FC.Monde = Monde;
  FC.monde = function (niveau, graine) { return new Monde(niveau, graine); };
})();
