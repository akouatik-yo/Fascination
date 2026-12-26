/* Fracas · les deux modes ajoutés, sans DOM : agilité (canon sur rail, plateau tournant) et Armageddon (armes, on vide la table).
   Tout ce qui varie est dans m.e, les objets et m.but : « annuler » le rend à l'identique. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, O = FC._O, P = FC.Monde && FC.Monde.prototype, RAD = Math.PI / 180, DT = 1 / 60;
  if (!P) return;
  var borne = function (x, a, b) { return x < a ? a : x > b ? b : x; };

  /* ───────── le rail ───────── */
  FC.RAIL = { demi: 3, vitesse: 2, pause: 0, acoups: 0, phase: 0, z: 5.6, y: .9, tube: 1.3 };
  FC.PLATEAU = { x: 0, z: -.6, rayon: 2.4, angle: 0, auto: 0 };
  FC.rail = function (r) { var o = {}, k; for (k in FC.RAIL) o[k] = FC.RAIL[k]; for (k in r || {}) o[k] = r[k]; return o; };
  FC.railX = function (rail, t) {
    var r = rail.tube ? rail : FC.rail(rail), T = 2 * r.demi / Math.max(.05, r.vitesse), demi = T + r.pause, u = (((t / (2 * demi) + r.phase) % 1) + 1) % 1, s = u * 2 * demi, retour = s >= demi; if (retour) s -= demi;
    var f = Math.min(1, s / T); if (r.acoups) f += r.acoups * Math.sin(6 * Math.PI * f) / (6 * Math.PI);
    f += .45 * ((1 - Math.cos(Math.PI * f)) / 2 - f);        // les bouts s'arrondissent un peu
    var x = -r.demi + 2 * r.demi * f; return retour ? -x : x;
  };
  /* monde (ce qu'on voit) ↔ plateau (où la physique a lieu) : rotation autour de l'axe du plateau */
  function tourne(x, z, p, a) { var c = Math.cos(a * RAD), s = Math.sin(a * RAD), dx = x - p.x, dz = z - p.z; return [p.x + dx * c + dz * s, p.z - dx * s + dz * c]; }
  FC.tourne = tourne;

  if (!FC.types._platine) FC.types._platine = { ignifuge: true, combustible: Infinity, nom: 'plateau', matiere: 'bois', forme: 'disque', taille: [4.8, .4, 4.8], fixe: true, solidite: Infinity };
  var surRail = FC.surRail = function (n) { return !!n && (n.mode === 'agilite' || n.mode === 'armageddon'); };
  var neufMonde = FC.monde;
  FC.monde = function (niveau, graine) {
    if (!surRail(niveau)) return neufMonde(niveau, graine);
    var p = {}, k, n = {}; for (k in FC.PLATEAU) p[k] = FC.PLATEAU[k]; if (niveau.mode === 'armageddon') p.rayon = 3.2; for (k in niveau.plateau || {}) p[k] = niveau.plateau[k];
    for (k in niveau) n[k] = niveau[k];
    n.sansTable = true; n.plateau = p; n.temoins = []; n.mur = n.bords = false;
    n.objets = [{ id: 'platine', type: '_platine', x: p.x, z: p.z, y: -.4, taille: [p.rayon * 2, .4, p.rayon * 2] }].concat(niveau.objets || []);
    return neufMonde(n, graine);
  };

  var tirer0 = P.tirer, viser0 = P.viser, juger0 = P._juger;
  function origine(m, r) { var R = m.rail, x = r && r.x !== undefined ? r.x : FC.railX(R, m.e.t), i = borne(r && r.inclinaison || 0, -8, 72) * RAD, dy = Math.sin(i), dz = -Math.cos(i); return { x: x, y: R.y + R.tube * dy, z: R.z + R.tube * dz, dx: 0, dy: dy, dz: dz }; }
  FC.origine = origine;

  /* le plateau tourne : tout ce qui est posé dessus est emporté d'un bloc (les appuis ne voient rien) ; une boule qui n'a encore rien touché file droit */
  function tournerMonde(m, da) {
    if (!da) return; var p = m.plateau, c = Math.cos(da * RAD / 2), s = Math.sin(da * RAD / 2), i, o, b, q, v;
    function pt(o2, kx, kz) { var r = tourne(o2[kx], o2[kz], p, da); o2[kx] = r[0]; o2[kz] = r[1]; }
    function dir(o2, kx, kz) { var r = tourne(p.x + o2[kx], p.z + o2[kz], p, da); o2[kx] = r[0] - p.x; o2[kz] = r[1] - p.z; }
    function quat(o2, x, y, z, w) { var X = o2[x], Y = o2[y], Z = o2[z], W = o2[w]; o2[x] = c * X + s * Z; o2[y] = c * Y + s * W; o2[z] = c * Z - s * X; o2[w] = c * W - s * Y; }
    for (i = 0; i < m.objets.length; i++) { o = m.objets[i]; if (o.mort || (o.projectile && !o.touches)) continue; b = m.corps.get(o.num); if (!b) continue;
      pt(o, 'x', 'z'); pt(o, 'x0', 'z0'); quat(o, 'qx', 'qy', 'qz', 'qw'); quat(o, 'qx0', 'qy0', 'qz0', 'qw0');
      var dort = b.isSleeping(); b.setTranslation({ x: o.x, y: o.y, z: o.z }, false); b.setRotation({ x: o.qx, y: o.qy, z: o.qz, w: o.qw }, false);
      if (!dort && !o.fixe) { dir(o, 'vx', 'vz'); dir(o, 'wx', 'wz'); b.setLinvel({ x: o.vx, y: o.vy, z: o.vz }, false); b.setAngvel({ x: o.wx, y: o.wy, z: o.wz }, false); } }
    // le sol invisible porte les attaches « au décor » : il tourne avec
    b = m.sol; q = b.translation(); v = tourne(q.x, q.z, p, da); b.setTranslation({ x: v[0], y: q.y, z: v[1] }, false); var r0 = b.rotation(), R = { x: r0.x, y: r0.y, z: r0.z, w: r0.w }; quat(R, 'x', 'y', 'z', 'w'); b.setRotation(R, false);
    for (i = 0; i < m.liens.length; i++) { var l = m.liens[i]; if (l.monde) pt(l.monde, 0, 2); if (l.monde2 && l.monde2 !== l.monde) pt(l.monde2, 0, 2); }
    var S = m.substances; for (i = 0; i < S.n; i++) { var t = tourne(S.x[i], S.z[i], p, da); S.x[i] = t[0]; S.z[i] = t[1]; var u = tourne(p.x + S.vx[i], p.z + S.vz[i], p, da); S.vx[i] = u[0] - p.x; S.vz[i] = u[1] - p.z; }
    for (i = 0; i < m.vents.length; i++) { pt(m.vents[i], 'x', 'z'); dir(m.vents[i], 'dx', 'dz'); }
    m._bouts();
  }
  P.poserAngle = function (a) { if (!this.plateau) return; var da = a - this.e.angle; this.e.angle = this.angle = a; this.e.omega = this.plateau.auto; tournerMonde(this, da); };

  P.tirer = function (r) {
    if (!surRail(this.niveau)) return tirer0.call(this, r);
    var mu = FC.munition(r.munition); if (!mu || this.e.fini === 'fermé') return null; var s = this.stock;
    if (s[mu.id] > 0) s[mu.id]--; else if (mu.fusion && s[mu.fusion[0]] > 0 && s[mu.fusion[1]] > (mu.fusion[0] === mu.fusion[1] ? 1 : 0)) { s[mu.fusion[0]]--; s[mu.fusion[1]]--; this.e.fusions++; } else if (this.strict) return null;
    if (r.angle !== undefined) this.poserAngle(r.angle);
    var b = origine(this, r), c = this.reglages, v = c.vMin + (c.vMax - c.vMin) * borne(r.puissance === undefined ? .7 : r.puissance, 0, 1);
    var o = this._boule(mu.id, b.x, b.y, b.z, 0, b.dy * v, b.dz * v, 1); this.e.tirs++; this.e.dernierTir = this.e.t; this.e.bouge = 0;
    if (this.e.t0 === undefined) this.e.t0 = this.e.t;
    this._ev('tir', b.x, b.y, b.z, v / c.vMax, { id: o.id, munition: mu.id, nx: 0, ny: b.dy, nz: b.dz }); return o;
  };
  function courbe(m, b, v, portance, trainee, n) {
    var x = b.x, y = b.y, z = b.z, vx = b.dx * v, vy = b.dy * v, vz = b.dz * v, g = m.reglages.g * (1 - portance), f = 1 / (1 + DT * trainee), h = DT / 4, t = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) { t[i * 3] = x; t[i * 3 + 1] = y; t[i * 3 + 2] = z; for (var k = 0; k < 4; k++) { vy -= g * h; x += vx * h; y += vy * h; z += vz * h; } vx *= f; vy *= f; vz *= f; }
    return t;
  }
  P.viser = function (r, n) {
    if (!surRail(this.niveau)) return viser0.call(this, r, n);
    var mun = FC.munition(r.munition || 'boule'), c = this.reglages;
    return courbe(this, origine(this, r), c.vMin + (c.vMax - c.vMin) * borne(r.puissance, 0, 1), mun && mun.portance || 0, mun && mun.trainee || 0, n || 90);
  };
  P.tourner = function (deg) { this.e.aTourner = (this.e.aTourner || 0) + deg; this.e.tenu = 1; this.e.omega = borne(this.e.omega * .5 + deg / DT * .5, -240, 240); };
  P.lacher = function () { this.e.tenu = 0; };

  function pasRail(m) {
    var e = m.e, p = m.plateau, da = e.aTourner || 0; e.aTourner = 0;
    if (!e.tenu) { e.omega += (p.auto - e.omega) * Math.min(1, DT * 2.2); da += e.omega * DT; } else e.omega *= .85;
    if (Math.abs(da) > 1e-4) { e.angle += da; e.bouge = 0; tournerMonde(m, da); } m.angle = e.angle;
    var orb = m.niveau.orbites || [], i, o, b;
    for (i = 0; i < orb.length; i++) { var k = orb[i]; o = m.parId.get(k.objet); if (!o || o.mort) continue; b = m.corps.get(o.num); if (!b) continue;
      var an = (k.phase || 0) + (k.vitesse || 0) * e.t + (k.monde ? 0 : e.angle), r = k.rayon === undefined ? p.rayon + .5 : k.rayon;
      o.x0 = o.x; o.y0 = o.y; o.z0 = o.z; o.qx0 = o.qx; o.qy0 = o.qy; o.qz0 = o.qz; o.qw0 = o.qw;
      o.x = p.x + r * Math.sin(an * RAD); o.z = p.z + r * Math.cos(an * RAD); o.y = (k.y || 0) + o.hy; o.qx = o.qz = 0; o.qy = Math.sin(an * RAD / 2); o.qw = Math.cos(an * RAD / 2); m._etendue(o);
      b.setTranslation({ x: o.x, y: o.y, z: o.z }, false); b.setRotation({ x: 0, y: o.qy, z: 0, w: o.qw }, false); }
    if (m.niveau.mode === 'agilite' && m.niveau.temps) { m.restant = e.t0 === undefined ? m.niveau.temps : Math.max(0, m.niveau.temps - (e.t - e.t0)); if (m.restant <= 0 && !m.but.gagne && !m.but.rate) { m.but.rate = true; m.but.raison = 'temps'; m._ev('perdu', 0, 1, 0, 1, { raison: 'temps' }); } }
  }

  /* ───────── les armes ───────── */
  FC.AFFUT = { x: 0, y: 1.25, z: 6.1, tube: 1.0 };
  var ARMES = FC.armes = {
    bazooka: { nom: 'Le Bazooka', cadence: 1.7, texte: 'Brique et bois : oui. Verre : il s’en moque.' },
    grenade: { nom: 'Les Grenades', cadence: 1.15, texte: 'Métal et bois. Le verre hausse les épaules.' },
    mitraillette: { nom: 'La Mitraillette', cadence: .12, texte: 'Verre et vaisselle. La brique ricane.' },
    flammes: { nom: 'Le Lance-flammes', cadence: .09, texte: 'Carton, papier, gâteau. La pierre bâille.', continu: 1 },
    foudre: { nom: 'Le Lance-foudre', cadence: .95, texte: 'Le ciel tombe où tu poses le doigt.' },
    eclairs: { nom: 'Le Lance-éclairs', cadence: .22, texte: 'Ça saute d’une pièce à l’autre.', continu: 1 },
    laser: { nom: 'Le Laser', cadence: .05, texte: 'Traverse tout. Coupe les cordes. Sans bruit.', continu: 1 },
    neige: { nom: 'Le Canon à neige', cadence: .11, texte: 'Gelé, tout casse comme du verre.', continu: 1 },
    mousse: { nom: 'La Lance à mousse', cadence: .08, texte: 'Ça glisse. Ça glisse beaucoup.', continu: 1 },
    confettis: { nom: 'Le Canon à confettis', cadence: .55, texte: 'Une fête qui décoiffe les meubles.' },
    dynamite: { nom: 'La Dynamite', cadence: 1.3, texte: 'Pose. Recule. Admire.' },
    aspirateur: { nom: 'L’Aspirateur d’Odette', cadence: DT, texte: 'Ce qui entre ne ressort pas.', continu: 1 }
  };
  var ALIAS = { grenades: 'grenade', mitrailleuse: 'mitraillette', 'lance-flammes': 'flammes', 'lance-mousse': 'mousse', 'lance-confettis': 'confettis', 'lance-neige': 'neige', 'lance-éclairs': 'eclairs', 'lance-foudre': 'foudre', givre: 'neige' };
  FC.arme = function (id) { return ALIAS[id] || id; };
  if (FC.munitions) {
    var obus = { roquette: { nom: 'roquette', matiere: 'metal', masse: 2.2, rayon: .16, rebond: 0, frottement: .5, portance: 1, fragile: 1, explose: { force: 9.5, rayon: 1.05 }, couleur: '#d8202c' },
      grenade: { nom: 'grenade', matiere: 'metal', masse: 1.4, rayon: .17, rebond: .45, frottement: .7, meche: 1.25, explose: { force: 9, rayon: 1.15 }, couleur: '#4f7a35' },
      dynamite: { nom: 'dynamite', matiere: 'carton', masse: 2, rayon: .2, rebond: .05, frottement: 1, meche: 1.6, explose: { force: 20, rayon: 2.6 }, couleur: '#c22d22' } };
    for (var k0 in obus) FC.munitions['arme-' + k0] = Object.assign({ id: 'arme-' + k0, arme: 1 }, obus[k0]);
  }

  /* chaque arme a ses matières : au-dessus de 1 elle y excelle, près de 0 elle n'y peut rien (il faut en changer) */
  var EFFET = FC.effetArmes = {
    bazooka: { verre: .18, ceramique: .22, papier: .3, gateau: .5, pierre: 1.3, metal: .7, savon: .5 },
    grenade: { verre: .3, ceramique: .35, papier: .5, pierre: .7, bois: 1.15, metal: 1.3 },
    mitraillette: { verre: 1.4, ceramique: 1.4, carton: 1, bois: .22, pierre: .04, metal: .12, caoutchouc: .1 },
    flammes: { bois: 1.3, carton: 2.5, papier: 3, gateau: 1.6, tissu: 2, verre: .06, ceramique: .06, pierre: 0, metal: 0 },
    foudre: { metal: 2, verre: 1.2, bois: .7, pierre: .3 }, eclairs: { metal: 3, verre: 1, bois: .4, pierre: .1 },
    laser: { bois: 1.2, verre: .3, pierre: .1 }, dynamite: { pierre: 1.5, verre: .3 }
  };
  var fragile0 = P._fragilite;
  P._fragilite = function (o) { var s = fragile0.call(this, o), T = this._coup && EFFET[this._coup]; if (!T) return s; var k = T[o.matiere]; return k === undefined ? s : s / Math.max(.001, k); };
  var effet0 = P._effet;
  P._effet = function (o) { var avant = this._coup; if (typeof o.arme === 'string') this._coup = o.arme; var r = effet0.apply(this, arguments); this._coup = avant; return r; };
  var sauter0 = P._sauter; // un baril qui saute abîme tout, quelle que soit l'arme qui l'a allumé
  P._sauter = function (o) { var avant = this._coup; this._coup = null; var r = sauter0.call(this, o); this._coup = avant; return r; };

  function cible(a) { return !a.mort && !a.fixe && !a.temoin && !a.projectile && !a.debris; }
  /* coup porté : J comparable à un choc ; assez fort, ça casse ; sinon ça s'use et ça bouge */
  P._abime = function (o, J, x, y, z, dx, dy, dz, pousse) {
    if (o.mort || o.temoin) return; var b = this.corps.get(o.num);
    if (b && !o.fixe && pousse) { var k = pousse * Math.min(1, 4 / Math.max(.3, o.masse)) * o.masse; b.applyImpulse({ x: dx * k, y: dy * k + k * .15, z: dz * k }, true); o.dort = false; }
    if (o.fixe || o.debris || o.solidite === Infinity) return; var s = this._fragilite(o);
    if (o.role === 'explosif' && o.mouille < .4 && J > 1) { this._sauter(o); return; }
    o.vie -= J / Math.max(1, s); if (o.vie <= 0) this._casser(o, x, y, z, Math.min(3, 1 + J / s));
  };
  /* le premier obstacle droit devant le canon, et le point touché ; rien : le point à la hauteur du centre du plateau */
  function viseeArme(m, b) {
    var L = 14, o = m._obstacle(b.x, b.y, b.z, b.x + b.dx * L, b.y + b.dy * L, b.z + b.dz * L);
    if (!o || o.type === '_platine') { var t = Math.max(1, (b.z - m.plateau.z) / Math.max(.2, -b.dz)); if (b.dy < -1e-3) t = Math.min(t, Math.max(0, b.y) / -b.dy); return { o: null, x: b.x + b.dx * t, y: b.y + b.dy * t, z: b.z + b.dz * t }; }
    var a = 0, c = L; for (var i = 0; i < 12; i++) { var q = (a + c) / 2, x = b.x + b.dx * q, y = b.y + b.dy * q, z = b.z + b.dz * q; if (m._distBoite(o, x, y, z) < .04 || q > Math.hypot(o.x - b.x, o.y - b.y, o.z - b.z)) c = q; else a = q; }
    return { o: o, x: b.x + b.dx * c, y: b.y + b.dy * c, z: b.z + b.dz * c };
  }
  function autour(m, x, y, z, r, f) { var L = m.objets.slice(); for (var i = 0; i < L.length; i++) { var o = L[i]; if (o.mort || o.temoin || o.projectile) continue; var d = m._distBoite(o, x, y, z); if (d < r) f(o, 1 - d / r); } }
  var JETS = FC.jets = { bazooka: ['arme-roquette', 17, 0], grenade: ['arme-grenade', 11.5, 4], dynamite: ['arme-dynamite', 9.5, 10] };
  function lancer(m, id, b) { var J = JETS[id], o = m._boule(J[0], b.x, b.y, b.z, b.dx * J[1], b.dy * J[1], b.dz * J[1], 1); o.arme = 1; return o; }
  /* ce que l'on montre avant de tirer : la courbe des jets, la droite des autres */
  P.viserArme = function (id, r) {
    id = FC.arme(id); var J = JETS[id], mu = J && FC.munitions[J[0]];
    if (J) return courbe(this, origine(this, { x: r && r.x, inclinaison: (r && r.inclinaison || 0) + J[2] }), J[1], mu.portance || 0, 0, 110);
    var b = origine(this, r), h = viseeArme(this, b), t = new Float32Array(40 * 3); for (var i = 0; i < 40; i++) { var k = i / 39; t[i * 3] = b.x + (h.x - b.x) * k; t[i * 3 + 1] = b.y + (h.y - b.y) * k; t[i * 3 + 2] = b.z + (h.z - b.z) * k; } return t;
  };
  /* la détente tenue : à appeler à chaque pas ; l'arme part du chariot, droit devant, à la hauteur demandée */
  P.arme = function (id, r) { var avant = this._coup; this._coup = FC.arme(id); var t = this._tirArme(id, r); this._coup = avant; return t; };
  P._tirArme = function (id, r) {
    id = FC.arme(id); var a = ARMES[id], e = this.e; if (!a || this.but.gagne || !this.plateau) return false;
    if (e.t < (e.armes && e.armes[id] || 0) - 1e-6) return false;
    if (!e.armes) e.armes = {};
    if (r && r.angle !== undefined) this.poserAngle(r.angle);
    e.armes[id] = e.t + a.cadence; e.dernierTir = e.t; e.bouge = 0; if (e.t0 === undefined) e.t0 = e.t;
    var J = JETS[id], b = origine(this, { x: r && r.x, inclinaison: (r && r.inclinaison || 0) + (J ? J[2] : 0) }), self = this, h;
    var ev = function (type, px, py, pz, plus) { var p = { arme: id, ox: b.x, oy: b.y, oz: b.z }; for (var k in plus || {}) p[k] = plus[k]; self._ev(type, px, py, pz, 1, p); };
    if (J) { lancer(this, id, b); e.tirs++; ev('arme', b.x, b.y, b.z); }
    else if (id === 'mitraillette') { b.dx += this._ha(-.028, .028); b.dy += this._ha(-.022, .022); h = viseeArme(this, b); ev('balle', h.x, h.y, h.z, { touche: !!h.o }); if (h.o) this._abime(h.o, 16, h.x, h.y, h.z, b.dx, b.dy, b.dz, 1.6); }
    else if (id === 'flammes') { b.dx += this._ha(-.03, .03); b.dy += this._ha(-.02, .03); h = viseeArme(this, b); ev('flamme', h.x, h.y, h.z); autour(this, h.x, h.y, h.z, 1.05, function (o, k) { self._chauffe(o, 340 * k); self._abime(o, 4.5 * k, o.x, o.y, o.z, b.dx, b.dy, b.dz, .12); }); }
    else if (id === 'neige') { b.dx += this._ha(-.04, .04); b.dy += this._ha(-.03, .04); h = viseeArme(this, b); ev('neige', h.x, h.y, h.z); autour(this, h.x, h.y, h.z, .8, function (o, k) { self._refroidir(o, .4 * k); self._abime(o, 3 * k * (o.gele > .4 ? 3 : 1), o.x, o.y, o.z, b.dx, b.dy, b.dz, .25); }); }
    else if (id === 'mousse') { b.dx += this._ha(-.05, .05); b.dy += this._ha(-.02, .04); h = viseeArme(this, b); ev('mousse', h.x, h.y, h.z); autour(this, h.x, h.y, h.z, .7, function (o, k) { o.savon = 1; self._friction(o, .03); self._abime(o, 0, h.x, h.y, h.z, b.dx, .25, b.dz, 1.9 * k); }); this._nappePose('savon', h.x, h.z, .5, .6); }
    else if (id === 'confettis') { h = viseeArme(this, b); ev('confettis', h.x, h.y, h.z); autour(this, h.x, h.y, h.z, 1.5, function (o, k) { var dx = o.x - h.x, dz = o.z - h.z, l = Math.hypot(dx, dz) || 1; self._abime(o, 14 * k, o.x, o.y, o.z, dx / l * .6 + b.dx * .5, .7, dz / l * .6 + b.dz * .5, 4.5 * k); }); }
    else if (id === 'foudre') { h = viseeArme(this, b); ev('foudre', h.x, h.y, h.z); this._explose(h.x, h.y + .1, h.z, 12, 1.5, { source: 'foudre' }); this._feuAutour(h.x, h.y, h.z, .9, .8); this._decharge(h.o && !h.o.mort ? h.o : null, h.x, h.y, h.z, 1.2);
      // la foudre court d'objet en objet, en se ramifiant
      var br = [], pris = [], file = [{ x: h.x, y: h.y, z: h.z, n: 0 }];
      while (file.length && br.length < 14) { var f = file.shift(); if (f.n > 3) continue; var prox = []; for (var i2 = 0; i2 < this.objets.length; i2++) { var q2 = this.objets[i2]; if (!cible(q2) || pris.indexOf(q2) >= 0) continue; var d3 = Math.hypot(q2.x - f.x, q2.y - f.y, q2.z - f.z); if (d3 < 1.5 && d3 > .2) prox.push([d3 + this._ha(0, .6), q2]); }
        prox.sort(function (a, b) { return a[0] - b[0]; });
        for (var j2 = 0; j2 < Math.min(2, prox.length) && br.length < 14; j2++) { var t2 = prox[j2][1]; pris.push(t2); br.push([[f.x, f.y, f.z], [t2.x, t2.y, t2.z], f.n]); file.push({ x: t2.x, y: t2.y, z: t2.z, n: f.n + 1 }); t2.courant = Math.max(t2.courant, 1); this._chauffe(t2, 120); this._abime(t2, 16 - f.n * 3, t2.x, t2.y, t2.z, this._ha(-.6, .6), .8, this._ha(-.6, .6), 2.2); } }
      ev('branches', h.x, h.y, h.z, { br: br }); }
    else if (id === 'eclairs') { h = viseeArme(this, b); var pts = [[b.x, b.y, b.z], [h.x, h.y, h.z]], vus = [], c = { x: h.x, y: h.y, z: h.z }, o0 = h.o && cible(h.o) ? h.o : null;
      for (var n = 0; n < 6; n++) { var me = n === 0 ? o0 : null, md = 1.25; if (!me) for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!cible(o) || vus.indexOf(o) >= 0) continue; var d = Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z); if (d < md) { md = d; me = o; } } if (!me) break; vus.push(me); c = { x: me.x, y: me.y, z: me.z }; pts.push([c.x, c.y, c.z]); me.courant = Math.max(me.courant, 1); this._abime(me, 13 - n * 1.4, c.x, c.y, c.z, this._ha(-.5, .5), .6, this._ha(-.5, .5), 1.2); }
      ev('eclair', h.x, h.y, h.z, { pts: pts }); }
    else if (id === 'laser') { h = viseeArme(this, b); var X = b.x + b.dx * 13, Y = b.y + b.dy * 13, Z = b.z + b.dz * 13; var marques = [], L = this.objets.slice(), d2 = Math.hypot(X - b.x, Y - b.y, Z - b.z), pas = Math.ceil(d2 / .2);
      for (var j = 0; j < L.length; j++) { var q = L[j]; if (!cible(q)) continue; var tt = borne(((q.x - b.x) * (X - b.x) + (q.y - b.y) * (Y - b.y) + (q.z - b.z) * (Z - b.z)) / (d2 * d2), 0, 1), qx = b.x + (X - b.x) * tt, qy = b.y + (Y - b.y) * tt, qz = b.z + (Z - b.z) * tt; if (this._distBoite(q, qx, qy, qz) < .07) { marques.push([qx, qy, qz + q.ez * .9]); this._chauffe(q, 90); this._abime(q, 10, qx, qy, qz, b.dx, 0, b.dz, .08); } }
      ev('laser', X, Y, Z, { marques: marques });
      for (j = 0; j < this.liens.length; j++) { var l = this.liens[j]; if (l.coupe || l.matiere !== 'corde' || l.incoupable) continue; for (var s = 0; s <= pas; s++) if (this._distCorde(l, b.x + (X - b.x) * s / pas, b.y + (Y - b.y) * s / pas, b.z + (Z - b.z) * s / pas) < .1) { this._couper(l, 'laser'); this._ev('coupe', l.ax, l.ay, l.az, .8, { id: l.id }); break; } } }
    else if (id === 'aspirateur') { h = viseeArme(this, b); if (!(e.aspi > e.t)) { ev('aspire', h.x, h.y, h.z); e.aspi = e.t + .12; }
      var L2 = this.objets.slice(); for (var u = 0; u < L2.length; u++) { var w = L2[u]; if (w.mort || w.fixe || w.temoin || w.projectile) continue; var near = Math.hypot(w.x - h.x, w.y - h.y, w.z - h.z); if (!w.aspire && near > 1.15) continue; w.aspire = 1; var ax = b.x - w.x, ay = b.y - w.y, az = b.z - w.z, al = Math.hypot(ax, ay, az) || 1; if (al < 1.7) { this._ev('gobe', w.x, w.y, w.z, .6, { id: w.id }); this._retirer(w, 'effet'); continue; } var bd = this.corps.get(w.num); if (!bd) continue; bd.setLinvel({ x: ax / al * 7, y: ay / al * 7 + 1.6, z: az / al * 7 }, true); w.dort = false; } }
    return true;
  };
  P.reste = function () { var n = 0, L = this.objets, C = this.e.cibles || {}; for (var i = 0; i < L.length; i++) if (!L[i].mort && C[L[i].num]) n++; var V = this.niveau.vagues || []; for (i = this.e.vague || 0; i < V.length; i++) n += V[i].length; return n; };
  function debout(m) { var n = 0, L = m.objets, C = m.e.cibles || {}; for (var i = 0; i < L.length; i++) if (!L[i].mort && C[L[i].num]) n++; return n; }
  /* quand le plateau est presque vide, la montagne suivante descend du plafond, posée en douceur */
  FC.CHUTE = { haut: 5, duree: 1.7 };
  function pasVagues(m) {
    var e = m.e, V = m.niveau.vagues, i, o, b, R = g.RAPIER; if (!V) return;
    var D = e.descente;
    if (D) { D.t += DT; var k = Math.min(1, D.t / FC.CHUTE.duree), dy = FC.CHUTE.haut * (1 - k) * (1 - k);
      for (i = 0; i < D.pieces.length; i++) { var q = D.pieces[i]; o = m.parNum.get(q.n); if (!o || o.mort) continue; b = m.corps.get(o.num); if (!b) continue; o.y = q.y + dy; b.setTranslation({ x: o.x, y: o.y, z: o.z }, true); if (k >= 1 && !o.fixe) { b.setBodyType(R.RigidBodyType.Dynamic, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); } }
      if (k >= 1) e.descente = null; return; }
    if (e.vague >= V.length || debout(m) > e.seuil) return;
    var liste = V[e.vague], pieces = [];
    for (i = 0; i < liste.length; i++) { var def = {}, c; for (c in liste[i]) def[c] = liste[i][c]; def.id = 'v' + e.vague + '-' + i; o = m._creer(def); b = m.corps.get(o.num);
      var at = tourne(o.x, o.z, m.plateau, e.angle); o.x = o.x0 = at[0]; o.z = o.z0 = at[1]; var a = e.angle * RAD / 2, cs = Math.cos(a), sn = Math.sin(a), X = o.qx, Y = o.qy, Z = o.qz, W = o.qw; o.qx = o.qx0 = cs * X + sn * Z; o.qy = o.qy0 = cs * Y + sn * W; o.qz = o.qz0 = cs * Z - sn * X; o.qw = o.qw0 = cs * W - sn * Y; b.setRotation({ x: o.qx, y: o.qy, z: o.qz, w: o.qw }, false);
      pieces.push({ n: o.num, y: o.y }); o.y = o.y0 = o.y + FC.CHUTE.haut; if (!o.fixe) b.setBodyType(R.RigidBodyType.KinematicPositionBased, true); b.setTranslation({ x: o.x, y: o.y, z: o.z }, true); e.cibles[o.num] = 1; }
    e.seuil = Math.max(10, Math.round(liste.length * .2)); e.vague++; e.descente = { t: 0, pieces: pieces }; m._solides();
    m._ev('vague', m.plateau.x, 1.9, m.plateau.z + 1, 1, { n: e.vague + 1, sur: V.length + 1 });
  }

  function pasArmes(m) {
    var e = m.e, L = m.objets, i, o;
    if (e.n % 6 !== 0) return;
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue; if (o.arme && o.projectile && e.t - o.ne > 5) m._retirer(o, 'effet'); else if (o.feu > .4 && !o.fixe && !o.temoin && !o.debris && !o.projectile) m._abime(o, m._fragilite(o) * .035, o.x, o.y, o.z, 0, 1, 0, 0); }
  }
  var g = typeof globalThis !== 'undefined' ? globalThis : this;
  function jugerArmes(m) {
    var b = m.but, total = m.total || 1, fait = total - m.reste(), part = m.niveau.part || .92, faut = Math.ceil(total * part);
    b.fait = fait; b.total = faut; b.liste = [{ texte: 'Vide le plateau', fait: fait >= faut, progres: Math.min(1, fait / faut) }];
    m.chrono = e0(m);
    if (!b.gagne && fait >= faut && (m.e.vague || 0) >= (m.niveau.vagues || []).length) { b.gagne = true; var t = m.niveau.temps || { or: 45, argent: 75, bronze: 120 }; m.e.tFin = m.e.t; m.chrono = e0(m); m.etoiles = m.chrono <= t.or ? 3 : m.chrono <= t.argent ? 2 : 1; m._ev('gagne', 0, 1.5, 0, 1, {}); }
  }
  function e0(m) { var e = m.e; return e.t0 === undefined ? 0 : (e.tFin !== undefined ? e.tFin : e.t) - e.t0; }
  P._juger = function (dt) { if (this.niveau.mode === 'armageddon') return jugerArmes(this); return juger0.call(this, dt); };

  FC.mecanismes.push({ id: 'modes',
    preparer: function (m) {
      if (!surRail(m.niveau)) return;
      m.plateau = m.niveau.plateau; m.rail = FC.rail(m.niveau.rail); if (m.niveau.mode === 'armageddon') m.rail.demi = Math.min(m.rail.demi, 2.5); m.e.angle = m.angle = 0; m.e.omega = m.plateau.auto; m.e.tenu = 0; m.restant = m.niveau.temps;
      m.canon = function (p, i) { return origine(m, { inclinaison: i, x: 0 }); }; var k; for (k in m.reglages) m.canon[k] = m.reglages[k];
      if (m.plateau.angle) m.poserAngle(m.plateau.angle);
      pasRail(m);
      if (m.niveau.mode === 'armageddon') { var C = m.e.cibles = {}, n = 0; for (var i = 0; i < m.objets.length; i++) { var o = m.objets[i]; if (!o.fixe && !o.temoin && !o.debris) { C[o.num] = 1; n++; } } m.e.vague = 0; m.e.descente = null; m.e.seuil = Math.max(10, Math.round(n * .2)); (m.niveau.vagues || []).forEach(function (v) { n += v.length; }); m.total = n; m.chrono = 0; }
    },
    pas: function (m) { if (!surRail(m.niveau)) return; pasRail(m); if (m.niveau.mode === 'armageddon') { pasArmes(m); pasVagues(m); } }
  });
})();
