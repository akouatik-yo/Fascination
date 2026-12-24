/* La Maison Patatras · le moteur des réactions en chaîne, posé sur celui de Fracas (FC). Sans DOM, tourne dans Node.
   Se charge après ../fracas/fc-mecanismes.js, avant mp-pieces.js. Tout l'état vit dans m.e.mp, o.mp et m.liens : photo / restaurer de FC le rendent à l'identique.
   Le principe : une pièce armée est TENUE (corps fixe) ; sa détente (touche, angle, poids, ficelle tirée, feu…) la libère d'un coup. Rien ne dépend d'un millimètre. */
(function () {
  'use strict';
  var FC = globalThis.FC, O = FC._O, DT = O.DT, borne = O.borne, RAD = O.RAD, M = FC.Monde.prototype, enveloppe = FC._MEC.enveloppe;
  var MP = globalThis.MP = globalThis.MP || {};
  MP.machines = MP.machines || []; MP.pieces = MP.pieces || {}; MP.DT = DT;
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  var RA = function () { return globalThis.RAPIER; };
  function mulq(a, b) { return { x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z }; }
  function tq(q, v) { var tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]); return [v[0] + q.w * tx + q.y * tz - q.z * ty, v[1] + q.w * ty + q.z * tx - q.x * tz, v[2] + q.w * tz + q.x * ty - q.y * tx]; }
  function conj(q) { return { x: -q.x, y: -q.y, z: -q.z, w: q.w }; }
  MP._q = { mul: mulq, tourne: tq, conj: conj };

  /* ───────── déplier une machine : pièces → objets et liens de Fracas ───────── */
  var NEUTRE = { x: 0, y: 0, z: 0 };
  MP.attache = function (nom, ctx) { // 'piece.attache' ou 'objet' → { objet, pa }
    var t = ctx.attaches[nom]; if (t) return t; if (ctx.parId[nom]) return { o: nom, pa: [0, .5, 0] };
    throw new Error('Patatras : attache inconnue « ' + nom + ' » (possibles : ' + Object.keys(ctx.attaches).join(', ') + ')'); };
  MP.deplier = function (machine, opt) {
    opt = opt || {}; var bruit = opt.bruit || 0, rng = (opt.graine || 1) * 2654435761 % 4294967296; function ha() { rng = (rng * 1664525 + 1013904223) % 4294967296; return rng / 2147483648 - 1; } ha(); ha();
    var niv = { id: machine.id, patatras: true, montage: machine.montage || 'libre', objets: [], liens: [], buts: [], table: machine.table || { x0: -7, x1: 7, z0: -3, z1: 3 }, calage: machine.calage === undefined ? 30 : machine.calage, decor: machine.decor, sansTable: machine.sansTable, bords: machine.bords, mur: machine.mur }, ctx = { attaches: {}, parId: {}, pieces: {} };
    function pose(def, P) { // def en repère de pièce : c = centre ; P = pose de la pièce
      var q = O.quat(def.rx, def.ry, def.rz), w = P ? mulq(P.q, q) : q, d = {}, k, t = def.taille || FC.types[def.type].taille; for (k in def) d[k] = def[k]; delete d.rx; delete d.ry; delete d.rz; delete d.c; var c = def.c, v = P ? tq(P.q, c) : c;
      d.x = v[0] + (P ? P.x : 0); d.y = v[1] + (P ? P.y : 0); d.z = v[2] + (P ? P.z : 0); d.centre = true; d.q = w; d.qLocal = q; d.cLocal = c.slice(); d.taille = t.slice(); return d; }
    function locale(d, p) { var v = tq(conj(d.qLocal), [p[0] - d.cLocal[0], p[1] - d.cLocal[1], p[2] - d.cLocal[2]]); return [v[0] / d.taille[0], v[1] / d.taille[1], v[2] / d.taille[2]]; }
    (machine.pieces || []).forEach(function (p) {
      var fam = MP.pieces[p.piece]; if (!fam) throw new Error('Patatras : pièce inconnue « ' + p.piece + ' » (' + p.id + ')'); if (ctx.pieces[p.id]) throw new Error('Patatras : deux pièces s’appellent « ' + p.id + ' »');
      var r = {}, k; (fam.reglages || []).forEach(function (g) { r[g.id] = g.val; }); for (k in p) if (p[k] !== undefined) r[k] = p[k];
      var P = { x: (p.x || 0) + bruit * .002 * ha(), y: (p.y || 0) + bruit * .001 * (1 + ha()), z: (p.z || 0) + (niv.montage === 'libre' ? bruit * .002 * ha() : 0), q: O.quat(0, p.ry || 0, 0) }, f = fam.fabrique(r, machine), loc = {};
      ctx.pieces[p.id] = { p: p, fam: fam };
      f.objets.forEach(function (def) { if (bruit && def.libre) { def.c = [def.c[0] + bruit * .002 * ha(), def.c[1], def.c[2] + (niv.montage === 'libre' ? bruit * .002 * ha() : 0)]; def.ry = (def.ry || 0) + bruit * .4 * ha() * (niv.montage === 'libre' ? 1 : 0); }
        var d = pose(def, P); d.id = p.id + '.' + def.id; loc[def.id] = d; d.mp = O.copie(def.mp || {}); d.mp.piece = p.id; d.mp.genre = p.piece; d.mp.qp = [P.q.x, P.q.y, P.q.z, P.q.w]; d.mp.org = [P.x, P.y, P.z]; d.mp.c0 = d.cLocal.slice();
        (d.mp.detentes || []).forEach(function (t) { t.fait = (t.fait || []).map(function (a) { a = a.slice(); if (typeof a[1] === 'string' && a[1][0] !== '/') a[1] = p.id + '.' + a[1]; else if (a[1]) a[1] = a[1].slice(1); return a; }); }); (d.mp.detentes || []).forEach(function (t) { if (t.de) t.de = p.id + '.' + t.de; }); if (d.mp.trajet && d.mp.trajet.fait) d.mp.trajet.fait.forEach(function (q) { q[1] = q[1].map(function (a) { a = a.slice(); if (typeof a[1] === 'string') a[1] = a[1][0] === '/' ? a[1].slice(1) : p.id + '.' + a[1]; return a; }); }); if (d.mp.suit) d.mp.suit.de = p.id + '.' + d.mp.suit.de; if (d.mp.ressort && d.mp.ressort.lien) d.mp.ressort.lien = p.id + '.' + d.mp.ressort.lien; ['engrene', 'treuilDe', 'porte'].forEach(function (n) { if (d.mp[n]) d.mp[n] = p.id + '.' + d.mp[n]; });
        if (bruit && d.masse && !d.fixe) d.masse *= 1 + bruit * .01 * ha(); niv.objets.push(d); ctx.parId[d.id] = d; });
      (f.liens || []).forEach(function (l) { var d = {}; for (k in l) d[k] = l[k]; d.id = p.id + '.' + l.id; if (l.a) d.a = p.id + '.' + l.a; if (l.b) d.b = p.id + '.' + l.b;
        if (l.en) { d.pa = locale(loc[l.a], l.en); if (l.b) d.pb = locale(loc[l.b], l.en); delete d.en; } if (l.enA) { d.pa = locale(loc[l.a], l.enA); delete d.enA; } if (l.enB) { d.pb = locale(loc[l.b], l.enB); delete d.enB; }
        function mo(v) { var w = tq(P.q, v); return [w[0] + P.x, w[1] + P.y, w[2] + P.z]; } if (l.monde) d.monde = mo(l.monde); if (l.renvois) d.renvois = l.renvois.map(mo); niv.liens.push(d); });
      for (k in f.attaches || {}) { var a = f.attaches[k]; ctx.attaches[p.id + '.' + k] = { o: p.id + '.' + a.o, pa: locale(loc[a.o], a.en) }; } });
    (machine.objets || []).forEach(function (o) { var d = {}; for (var k in o) d[k] = o[k]; d.mp = O.copie(o.mp || {}); niv.objets.push(d); ctx.parId[o.id] = d; });
    (machine.liens || []).forEach(function (l) { niv.liens.push(O.copie(l)); });
    (machine.ficelles || []).forEach(function (f, i) { var A = MP.attache(f.de, ctx), d = { id: f.id || 'ficelle' + (i + 1), type: 'poulie', a: A.o, pa: A.pa, renvois: O.copie(f.par || []), mou: f.mou === undefined ? .03 : f.mou, ficelle: true, treuil: f.treuil || null, incoupable: f.incoupable };
      if (Array.isArray(f.vers)) { var pit = { id: d.id + '-piton', type: 'mp-piton', x: f.vers[0], y: f.vers[1], z: f.vers[2], centre: true, fixe: true, fantome: true, mp: { decor: 1 } }; niv.objets.push(pit); ctx.parId[pit.id] = pit; d.b = pit.id; d.pb = [0, 0, 0]; } else { var B = MP.attache(f.vers, ctx); d.b = B.o; d.pb = B.pa; } niv.liens.push(d); });
    niv.ctx = ctx; return niv; };

  /* ───────── création : corps tenus, fantômes, verrous, plan du mur ───────── */
  enveloppe('_formes', function (avant, o) { // un composé dont une part est tournée dans l'espace
    if (o.forme !== 'compose' || !o.parts || !o.parts.some(function (s) { return s.rx || s.ry || s.f === 'cylindre' && s.rz; })) return avant.call(this, o); var CD = RA().ColliderDesc, L = [];
    o.parts.forEach(function (s) { var tx = Math.max(.012, s.t[0] * o.hx), ty = Math.max(.012, s.t[1] * o.hy), tz = Math.max(.012, s.t[2] * o.hz), d, v; if (s.f === 'boule') { var r = Math.min(ty, Math.max(tx, tz)); d = CD.ball(r); v = 4.19 * r * r * r; } else if (s.f === 'cylindre') { d = CD.cylinder(ty, tx); v = 6.28 * tx * tx * ty; } else { d = CD.cuboid(tx, ty, tz); v = 8 * tx * ty * tz; }
      d.setTranslation(s.x * 2 * o.hx, s.y * 2 * o.hy, s.z * 2 * o.hz); if (s.rx || s.ry || s.rz) d.setRotation(O.quat(s.rx, s.ry, s.rz)); L.push({ d: d, v: v }); }); return L; });
  enveloppe('_creer', function (avant, def) {
    var o = avant.call(this, def); if (!this.niveau.patatras) return o; var b = this.corps.get(o.num), p = o.mp = O.copie(def.mp || {}), i; p.q0 = [o.qx, o.qy, o.qz, o.qw]; p.p0 = [o.x, o.y, o.z]; o.nom = def.nom || o.nom;
    if (def.fantome) { o.laissePasser = true; for (i = 0; i < o.hc.length; i++) this.w.getCollider(o.hc[i]).setCollisionGroups(0); }
    if (p.frein) { b.setLinearDamping(p.frein[0]); b.setAngularDamping(p.frein[1]); }
    if (o.fixe || o.ouvre) return o;
    if (this.niveau.montage !== 'libre' && !p.libre3d) { b.setEnabledTranslations(true, true, false, false); b.setEnabledRotations(false, false, true, false); }
    if (p.verrou === 'y') { b.setEnabledTranslations(false, true, false, false); b.setEnabledRotations(false, false, false, false); } else if (p.verrou === 'x') { b.setEnabledTranslations(true, false, false, false); b.setEnabledRotations(false, false, false, false); } else if (p.verrou === 'xy') { b.setEnabledTranslations(true, true, false, false); b.setEnabledRotations(false, false, false, false); } else if (p.verrou === 'droit') b.setEnabledRotations(false, false, false, false);
    if (p.tenu) { b.setBodyType(RA().RigidBodyType.Fixed, false); }
    return o; });
  enveloppe('_lier', function (avant, d) {
    if (!d.renvois && !d.ficelle || d.type !== 'poulie') { if (this.niveau.patatras && this.niveau.montage !== 'libre' && (d.type === 'charniere' || d.type === 'glissiere')) { var bl = this.corps.get(this.parId.get(d.a).num); bl.setEnabledTranslations(true, true, true, false); bl.setEnabledRotations(true, true, true, false); } // le gond tient déjà la pièce dans le plan ; le verrou du mur en plus bloquerait tout (Rapier)
      var l0 = avant.call(this, d); if (d.moteur) this._joint(l0).configureMotorModel(RA().MotorModel.ForceBased); if (d.moteur) this._joint(l0).configureMotorPosition(-d.moteur.cible * RAD, d.moteur.k, d.moteur.d); if (d.ficelle) { l0.ficelle = 1; l0.longueur += d.mou || 0; } return l0; }
    var c = {}, k, R = d.renvois || []; for (k in d) c[k] = d[k]; c.monde = R[0] || [0, 0, 0]; c.monde2 = R[R.length - 1] || c.monde; var l = avant.call(this, c); l.ficelle = 1; l.renvois = O.copie(R); l.monde = R[0] || null; l.monde2 = R[R.length - 1] || null; l.tension = 0; l.tire = 0; l.treuil = d.treuil ? O.copie(d.treuil) : null; l.milieu = 0; for (k = 1; k < R.length; k++) l.milieu += Math.hypot(R[k][0] - R[k - 1][0], R[k][1] - R[k - 1][1], R[k][2] - R[k - 1][2]);
    var P = R.length ? Math.hypot(R[0][0] - l.ax, R[0][1] - l.ay, R[0][2] - l.az) + l.milieu + Math.hypot(l.bx - l.monde2[0], l.by - l.monde2[1], l.bz - l.monde2[2]) : Math.hypot(l.ax - l.bx, l.ay - l.by, l.az - l.bz); l.longueur = l.L0 = d.longueur || P + (d.mou || 0); return l; });

  /* ───────── la ficelle : tension à la main, vitesse des points d'attache et inertie comprises ───────── */
  function mobilite(m, o, rx, ry, rz, dx, dy, dz) { if (!o || o.fixe || o.ouvre || o.mp && (o.mp.tenu || o.mp.cine)) return 0; var k = 1 / o.masse, v = o.mp && o.mp.verrou; if (v === 'y') return dy * dy * k; if (v === 'x') return dx * dx * k; if (v) return k;
    var cx = ry * dz - rz * dy, cy = rz * dx - rx * dz, cz = rx * dy - ry * dx, I = o.masse * (o.hx * o.hx + o.hy * o.hy + o.hz * o.hz) / 3; if (m.niveau.montage !== 'libre') { cx = cy = 0; } return k + (cx * cx + cy * cy + cz * cz) / I; }
  enveloppe('_poulie', function (avant, l, a, b) {
    if (!l.renvois) return avant.call(this, l, a, b); var n = l.renvois.length, R0 = n ? l.renvois[0] : [l.bx, l.by, l.bz], R1 = n ? l.renvois[n - 1] : [l.ax, l.ay, l.az];
    var dax = R0[0] - l.ax, day = R0[1] - l.ay, daz = R0[2] - l.az, dbx = R1[0] - l.bx, dby = R1[1] - l.by, dbz = R1[2] - l.bz, la = Math.hypot(dax, day, daz) || 1e-3, lb = Math.hypot(dbx, dby, dbz) || 1e-3; l.brinA = la; l.brinB = lb;
    if (l.treuil) { var t = this.parId.get(l.treuil.objet); if (t && t.mp) { l.enroule = Math.max(l.enroule || 0, l.treuil.rayon * Math.max(0, (t.mp.tour || 0) * (l.treuil.sens || 1))); l.longueur = l.L0 - Math.min(l.treuil.max || 9, l.enroule); } }
    var ex = (n ? la + lb + l.milieu : la) - l.longueur; l.tendu = ex > -.02 ? 1 : 0; l.tire = 0; if (ex <= -.005) { l.tension *= .8; return; } dax /= la; day /= la; daz /= la; dbx /= lb; dby /= lb; dbz /= lb;
    var ax = l.ax - a.x, ay = l.ay - a.y, az = l.az - a.z, bx = l.bx - b.x, by = l.by - b.y, bz = l.bz - b.z, ka = mobilite(this, a, ax, ay, az, dax, day, daz), kb = mobilite(this, b, bx, by, bz, dbx, dby, dbz);
    var va = (a.vx + a.wy * az - a.wz * ay) * dax + (a.vy + a.wz * ax - a.wx * az) * day + (a.vz + a.wx * ay - a.wy * ax) * daz, vb = (b.vx + b.wy * bz - b.wz * by) * dbx + (b.vy + b.wz * bx - b.wx * bz) * dby + (b.vz + b.wx * by - b.wy * bx) * dbz;
    if (!(ka + kb)) { l.tension += (200 - l.tension) * .3; l.tire = ex > .004 ? 1 : 0; return; }
    var J = (-va - vb + 9.81 * DT * ((ka ? day : 0) + (kb ? dby : 0)) + Math.min(ex, .25) * (ex > .01 ? 8 : 4)) / (ka + kb); if (J <= 0) { l.tension *= .8; return; } var mx = Math.min(ka ? 1 / ka : 1e9, kb ? 1 / kb : 1e9) * 14; J = Math.min(J, mx); l.tension += (J / DT - l.tension) * .5; l.tire = 1;
    if (ka) this.corps.get(a.num).applyImpulseAtPoint(V(dax * J, day * J, daz * J), V(l.ax, l.ay, l.az), true); if (kb) this.corps.get(b.num).applyImpulseAtPoint(V(dbx * J, dby * J, dbz * J), V(l.bx, l.by, l.bz), true); });
  enveloppe('_distCorde', function (avant, l, x, y, z) { if (!l.renvois) return avant.call(this, l, x, y, z); var p = [l.ax, l.ay, l.az], d = 9, i, R = l.renvois.concat([[l.bx, l.by, l.bz]]); for (i = 0; i < R.length; i++) { d = Math.min(d, this._distSeg(p[0], p[1], p[2], R[i][0], R[i][1], R[i][2], x, y, z)); p = R[i]; } return d; });

  /* ───────── gestes : libérer, armer, mettre en marche ───────── */
  MP._gestes = {
    lache: function (m, o) { if (!o || !o.mp || !o.mp.tenu) return; var b = m.corps.get(o.num); o.mp.tenu = 0; o.mp.libre = 1; o.mp.t = 0; b.setBodyType(RA().RigidBodyType.Dynamic, true); m._poids(o, true); b.setLinvel(V(0, 0, 0), true); b.setAngvel(V(0, 0, 0), true); o.dort = false; m._reveil(o); if (o.mp.elan) { var e = o.mp.elan, v = O.tourne(m._reperePiece(o), e[0], e[1], e[2] || 0).slice(); b.setLinvel(V(v[0], v[1], v[2]), true); var w = O.tourne(m._reperePiece(o), 0, 0, e[3] || 0); b.setAngvel(V(w[0], w[1], w[2]), true); o.vx = v[0]; o.vy = v[1]; o.vz = v[2]; o.wx = w[0]; o.wy = w[1]; o.wz = w[2]; } if (o.mp.ressort) MP._gestes.arme(m, o); m._ev('libere', o.x, o.y, o.z, .7, { id: o.id, piece: o.mp.piece }); },
    arme: function (m, o) { var r = o.mp.ressort, l = r && m.liens.find(function (x) { return x.id === r.lien; }), J = l && m._joint(l); if (!J) return; if (o.mp.tenu) return MP._gestes.lache(m, o); var s = l.type === 'glissiere' ? 1 : RAD; if (r.vitesse !== undefined) J.configureMotorVelocity(-r.vitesse * s, r.d || 50); else J.configureMotorPosition(-r.cible * s, r.k, r.d); o.mp.detendu = 1; m._ev('ressort', o.x, o.y, o.z, .8, { id: o.id, piece: o.mp.piece }); },
    marche: function (m, o) { if (!o) return; o.veut = 1; o.commande = 1; o.mp.marche = 1; if (o.role === 'bougie' && o.feu <= 0) { o.feu = 1; o.temp = 500; } },
    arrete: function (m, o) { if (!o) return; o.veut = 0; o.commande = -1; o.mp.marche = 0; },
    tire: function (m, o) { if (!o) return; m._ev('declenche', o.x, o.y, o.z, .8, { id: o.id, piece: o.mp.piece, quand: 'main', marche: true }); (o.mp.detentes || []).some(function (t) { if (t.fini) return false; t.fini = t.encore || 1; if (t.delai) m.e.mp.file.push({ t: t.delai, de: o.id, fait: t.fait }); else m._faire(o, t.fait); return true; }); }, // la main tire : comme si sa ficelle ou sa pédale l'avait fait
    coupe: function (m, o, id) { var l = m.liens.find(function (x) { return x.id === id; }); if (l) m._couper(l, 'ciseaux'); },
    sonne: function (m, o) { if (!o) return; o.mp.sonne = 1; o.mp.t = 0; o.declenche = true; m._ev('sonne', o.x, o.y, o.z, 1, { id: o.id, piece: o.mp.piece }); }
  };
  M._reperePiece = function (o) { var q = o.mp.qp || [0, 0, 0, 1]; return { qx: q[0], qy: q[1], qz: q[2], qw: q[3] }; };
  M._faire = function (de, L) { for (var i = 0; i < L.length; i++) { var a = L[i], g = MP._gestes[a[0]]; if (!g) throw new Error('Patatras : geste inconnu ' + a[0]); g(this, a[1] ? this.parId.get(a[1]) : de, a[1]); } };
  /* l'angle dont un objet a tourné autour de son axe z local depuis le départ (degrés, sens direct vu de face) ; `axe` 0 1 2 */
  M._angle = function (o, axe) { var p = o.mp.q0, q = mulq({ x: -p[0], y: -p[1], z: -p[2], w: p[3] }, { x: o.qx, y: o.qy, z: o.qz, w: o.qw }), a = 2 * Math.atan2(axe === 1 ? q.y : axe === 0 ? q.x : q.z, q.w) / RAD; while (a > 180) a -= 360; while (a < -180) a += 360; return a; };

  /* la ficelle emporte la goupille : elle ne retient plus ce qu'elle a libéré */
  M._goupille = function (id, num) { var l = this.liens.find(function (x) { return x.id === id; }); if (!l || l.coupe || l.goupille) return; var a = l.nb !== num, g = this._creer({ id: id + '-goupille', type: 'mp-goupille', x: a ? l.ax : l.bx, y: a ? l.ay : l.by, z: a ? l.az : l.bz, centre: true, mp: { decor: 1 }, fantome: true }); l.goupille = g.id; if (a) { l.na = g.num; l.a = g.id; l.la = [0, 0, 0]; } else { l.nb = g.num; l.b = g.id; l.lb = [0, 0, 0]; } };

  function zoneTouchee(m, o, t) { // un corps mobile d'une autre pièce entre dans la zone (boîte en mètres, repère de l'objet) ; le premier trouvé
    var z = t.zone, c = O.versMonde(o, z[0], z[1], z[2]).slice(), R = Math.hypot(z[3], z[4], z[5]) / 2, L = m.objets, vm = t.vmin === undefined ? .1 : t.vmin;
    for (var i = 0; i < L.length; i++) { var a = L[i]; if (a === o || a.fixe || a.dort || a.mort || a.debris || !a.mp || a.mp.tenu || a.mp.discret || (a.mp.piece === o.mp.piece && !t.memePiece) || a.ouvre) continue; if (t.type && a.type !== t.type) continue; if (t.masse && a.masse < t.masse) continue; if (a.x === undefined || Math.abs(a.x - c[0]) > a.ex + R || Math.abs(a.y - c[1]) > a.ey + R || Math.abs(a.z - c[2]) > a.ez + R) continue; if (Math.hypot(a.vx, a.vy, a.vz) + Math.hypot(a.wx, a.wy, a.wz) * a.hy < vm) continue;
      var v = O.local(a, c[0], c[1], c[2]), x = v[0], y = v[1], zz = v[2]; if (a.forme === 'boule') { var l = Math.hypot(x, y, zz) || 1, k = Math.min(1, a.hx / l); x *= k; y *= k; zz *= k; } else { x = borne(x, -a.hx, a.hx); y = borne(y, -a.hy, a.hy); zz = borne(zz, -a.hz, a.hz); }
      var w = O.versMonde(a, x, y, zz).slice(), p = O.local(o, w[0], w[1], w[2]); if (Math.abs(p[0] - z[0]) <= z[3] / 2 && Math.abs(p[1] - z[1]) <= z[4] / 2 && Math.abs(p[2] - z[2]) <= z[5] / 2) return a; }
    return null; }
  MP._zoneTouchee = zoneTouchee; MP.detentes = {}; // les pièces ajoutent les leurs : quand → fonction (m, o, t)
  function detente(m, o, t) {
    switch (t.quand) {
      case 'touche': return !!zoneTouchee(m, o, t);
      case 'angle': var a = m._angle(o, t.axe); return t.min !== undefined ? a >= t.min : a <= t.max;
      case 'bouge': var p = o.mp.p0; return Math.hypot(o.x - p[0], o.y - p[1], o.z - p[2]) >= t.d;
      case 'niveau': return t.min !== undefined ? o.niveau >= t.min : o.niveau <= t.max;
      case 'tire': for (var i = 0; i < m.liens.length; i++) { var l = m.liens[i]; if (l.ficelle && !l.coupe && (l.nb === o.num || l.na === o.num) && l.tire && l.tension > (t.seuil || 3)) { if (t.goupille) t.lien = l.id; return true; } } return false;
      case 'coupee': for (i = 0; i < m.liens.length; i++) { l = m.liens[i]; if (l.ficelle && l.coupe && (l.nb === o.num || l.na === o.num)) return true; } return false;
      case 'feu': return o.feu > .3;
      case 'chaud': return o.temp > (t.min || 60);
      case 'tourne': return Math.abs(o.mp.tour || 0) >= (t.tours || 1) * 6.283;
      case 'libre': return !!o.mp.libre;
      case 'apres': var q = m.parId.get(t.de); return !!q && !!(q.mp.libre || q.mp.detendu);
      case 'compte': var kg = 0, z = t.zone, qz = m.objets; for (i = 0; i < qz.length; i++) { a = qz[i]; if (a === o || a.fixe || a.ouvre || a.mort || a.laissePasser || !a.mp || a.mp.tenu) continue; p = O.local(o, a.x, a.y, a.z); if (Math.abs(p[0] - z[0]) <= z[3] / 2 && Math.abs(p[1] - z[1]) <= z[4] / 2 && Math.abs(p[2] - z[2]) <= z[5] / 2) kg += a.masse; } o.mp.charge = kg; return kg >= t.kg;
      case 'marche': return !!o.mp.marche;
      case 'etat': a = o.mp[t.champ] !== undefined ? o.mp[t.champ] : o[t.champ]; return t.min !== undefined ? a >= t.min : a <= t.max;
    } if (MP.detentes[t.quand]) return MP.detentes[t.quand](m, o, t); throw new Error('Patatras : détente inconnue ' + t.quand); }

  /* ───────── mécanismes, à chaque pas ───────── */
  MP._pas = []; // les pièces en ajoutent : fonction (m, o, dt) pour chaque objet qui a mp[cle]
  MP.mecanisme = function (cle, f) { MP._pas.push({ cle: cle, f: f }); };
  FC.mecanismes.push({ id: 'patatras', preparer: function (m) { if (!m.niveau.patatras) return; m.e.mp = { file: [], etape: 0, lance: 0, t0: 0, tEtape: 0, vus: [], temps: [], pichenettes: 0, panne: null, reussi: 0, arret: 0, actif: null }; for (var i = 0; i < m.objets.length; i++) { var o = m.objets[i]; if (!o.mp) continue; if (!o.mp.tenu) { o.mp.q0 = [o.qx, o.qy, o.qz, o.qw]; o.mp.p0 = [o.x, o.y, o.z]; } } },
    pas: function (m, dt) {
      var e = m.e.mp; if (!e) return; var L = m.objets, i, k, o, t, p, n;
      for (i = e.file.length - 1; i >= 0; i--) { e.file[i].t -= dt; if (e.file[i].t <= 0) { t = e.file.splice(i, 1)[0]; o = m.parId.get(t.de); if (o) m._faire(o, t.fait); } }
      for (i = 0; i < L.length; i++) { o = L[i]; p = o.mp; if (!p || o.mort) continue; if (p.t !== undefined) p.t += dt;
        if (p.detentes) for (k = 0; k < p.detentes.length; k++) { t = p.detentes[k]; if (t.fini) { if (t.encore && e.lance && (t.fini -= dt) <= 0) t.fini = 0; continue; } if (!e.lance && !t.toujours || t.goupille && p.libre) continue; if (detente(m, o, t)) { t.tenue = (t.tenue || 0) + dt; if (t.tenue < (t.tenir || 0)) continue; t.tenue = 0; t.fini = t.encore || 1; if (t.lien) { m._goupille(t.lien, o.num); t.lien = null; } m._ev('declenche', o.x, o.y, o.z, .8, { id: o.id, piece: p.piece, quand: t.quand, marche: true }); if (t.delai) e.file.push({ t: t.delai, de: o.id, fait: t.fait }); else m._faire(o, t.fait); } else t.tenue = 0; }
        for (k = 0; k < MP._pas.length; k++) { n = MP._pas[k]; if (p[n.cle] !== undefined) n.f(m, o, dt, p[n.cle]); } } } });

  /* le nombre de tours faits autour de l'axe local z (roues, treuils) */
  MP.mecanisme('tour', function (m, o, dt) { var a = O.tourne(o, 0, 0, 1); o.mp.tour += (o.wx * a[0] + o.wy * a[1] + o.wz * a[2]) * dt; });
  /* m._place(o, [x,y,z]) : un point du repère de la pièce, dans le monde */
  M._place = function (o, p) { var v = O.tourne(this._reperePiece(o), p[0], p[1], p[2] || 0), g = o.mp.org || o.mp.p0; return [v[0] + g[0], v[1] + g[1], v[2] + g[2]]; };
  /* un retour au départ, à la main de personne : remonté par une came (machines sans fin). retour:{apres, duree} */
  MP.mecanisme('retour', function (m, o, dt, r) { var p = o.mp, b; if (!p.libre) return; r.t = (r.t || 0) + dt; if (r.t < r.apres) return; b = m.corps.get(o.num); if (!r.de) { r.de = [o.x, o.y, o.z, m._angle(o)]; b.setBodyType(RA().RigidBodyType.KinematicPositionBased, true); var l = p.ressort && m.liens.find(function (x) { return x.id === p.ressort.lien; }), J = l && m._joint(l); if (J) J.configureMotorPosition(0, 0, 0); }
    var u = borne((r.t - r.apres) / (r.duree || 1), 0, 1), s = u * u * (3 - 2 * u), c = p.p0, q = p.q0, a = r.de[3] * (1 - s), Q = mulq({ x: q[0], y: q[1], z: q[2], w: q[3] }, { x: 0, y: 0, z: Math.sin(a * RAD / 2), w: Math.cos(a * RAD / 2) }), g = m.liens.find(function (x) { return !x.coupe && x.type === 'charniere' && x.na === o.num; }), X = [r.de[0] + (c[0] - r.de[0]) * s, r.de[1] + (c[1] - r.de[1]) * s, r.de[2] + (c[2] - r.de[2]) * s];
    if (g) { var v0 = tq({ x: q[0], y: q[1], z: q[2], w: q[3] }, g.la), v1 = tq(Q, g.la); X = [c[0] + v0[0] - v1[0], c[1] + v0[1] - v1[1], c[2] + v0[2] - v1[2]]; } b.setNextKinematicTranslation(V(X[0], X[1], X[2])); b.setNextKinematicRotation(Q);
    if (u >= 1) { r.t = 0; r.de = null; p.libre = 0; p.tenu = 1; p.detendu = 0; b.setTranslation(V(c[0], c[1], c[2]), true); b.setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }, true); b.setBodyType(RA().RigidBodyType.Fixed, true); (p.detentes || []).forEach(function (t) { t.fini = 0; }); m._ev('rearme', o.x, o.y, o.z, .3, { id: o.id, piece: p.piece }); } });

  /* mouvement imposé (came) : l'objet tourne de `a` degrés autour de `pivot` (repère de la pièce) en `duree` s, quoi qu'il porte ; geste ['came']. `rebours` : il revient après tant de secondes, et se réarme.
     `cumule` : chaque coup ajoute `a` (roue à crans). etat : 0 repos, 1 va, 2 attend, 3 revient */
  MP._gestes.came = function (m, o) { var c = o.mp.came, b = m.corps.get(o.num); if (!c || c.etat === 1 || c.etat === 3) return; b.setBodyType(RA().RigidBodyType.KinematicPositionBased, true); o.mp.tenu = 0; o.mp.libre = 1; o.mp.cine = 1; c.etat = 1; c.t = 0; c.base = c.base || 0; m._ev('came', o.x, o.y, o.z, .7, { id: o.id, piece: o.mp.piece }); };
  MP.mecanisme('came', function (m, o, dt, c) { if (!c.etat) return; var p = o.mp, b = m.corps.get(o.num), u, th; c.t += dt; if (c.etat === 2) { if (c.t < c.rebours) return; c.etat = 3; c.t = 0; b.setBodyType(RA().RigidBodyType.KinematicPositionBased, true); } u = borne(c.t / (c.etat === 3 ? c.dureeRetour || c.duree : c.duree), 0, 1); u = u * u * (3 - 2 * u); th = c.etat === 3 ? c.base + c.a * (1 - u) : c.base + c.a * u; p.angle = th;
    var qp = m._reperePiece(o), Q = { x: qp.qx, y: qp.qy, z: qp.qz, w: qp.qw }, l0 = mulq(conj(Q), { x: p.q0[0], y: p.q0[1], z: p.q0[2], w: p.q0[3] }), h = th * RAD / 2, rz = { x: 0, y: 0, z: Math.sin(h), w: Math.cos(h) }, d = tq(rz, [p.c0[0] - c.pivot[0], p.c0[1] - c.pivot[1], 0]), w = m._place(o, [c.pivot[0] + d[0], c.pivot[1] + d[1], p.c0[2]]); b.setNextKinematicTranslation(V(w[0], w[1], w[2])); b.setNextKinematicRotation(mulq(mulq(Q, rz), l0));
    if (c.t < (c.etat === 3 ? c.dureeRetour || c.duree : c.duree) + dt) return; b.setBodyType(RA().RigidBodyType.Fixed, true); if (c.etat === 1 && c.cumule) { c.base += c.a; c.etat = 0; } else if (c.etat === 1) { c.etat = c.rebours === undefined ? 0 : 2; c.t = 0; if (c.rebours === undefined) return; } else { c.etat = 0; } if (c.etat === 0) { p.libre = 0; p.tenu = 1; (p.detentes || []).forEach(function (t) { t.fini = 0; }); m._ev('rearme', o.x, o.y, o.z, .3, { id: o.id, piece: p.piece }); } });

  /* ───────── monter une machine : le monde enrichi ───────── */
  var evs = { sonne: 1, declenche: 1, choc: 1, coupe: 1, feu: 1, eteint: 1, libere: 1, ressort: 1, eclabousse: 1, vapeur: 1, casse: 1, aimant: 1, eclate: 1, rearme: 1, souffle: 1, jet: 1, verse: 1, beurre: 1, came: 1, note: 1, entend: 1, bulle: 1, pic: 1, mousse: 1, etouffe: 1, cran: 1, gagne: 1, silence: 1 }; MP.evs = evs;
  function etapeVue(m, s) { var i, E = m.evenements, e, o;
    if (evs[s.evenement]) { for (i = 0; i < E.length; i++) { e = E[i]; if (e.type === s.evenement && (e.id === s.objet || e.autre === s.objet || e.piece === s.objet) && (!s.par || e.autre === s.par || e.id === s.par) && (e.type !== 'declenche' || e.marche !== false)) return true; } return false; }
    o = m.parId.get(s.objet); if (!o) return false; var p = o.mp && o.mp.p0 || [o.x, o.y, o.z];
    switch (s.evenement) {
      case 'bouge': return !(o.mp && o.mp.tenu) && (Math.hypot(o.x - p[0], o.y - p[1], o.z - p[2]) > (s.d || .06) || Math.abs(m._angle(o, s.axe)) > (s.a || 6));
      case 'arrive': var z = s.zone; return (z.x0 === undefined || o.x >= z.x0) && (z.x1 === undefined || o.x <= z.x1) && (z.y0 === undefined || o.y >= z.y0) && (z.y1 === undefined || o.y <= z.y1) && (z.z0 === undefined || o.z >= z.z0) && (z.z1 === undefined || o.z <= z.z1);
      case 'niveau': return o.niveau >= s.min;
      case 'angle': var a = m._angle(o, s.axe); return s.min !== undefined ? a >= s.min : a <= s.max;
      case 'tourne': return Math.abs(o.mp.tour || 0) > (s.tours || .5) * 6.283;
      case 'etat': return (o.mp[s.champ] !== undefined ? o.mp[s.champ] : o[s.champ]) >= s.min;
    } throw new Error('Patatras : événement d’étape inconnu ' + s.evenement); }
  MP.etapeVue = etapeVue;
  function chercher(m, id) { var o = m.parId.get(id); if (o) return o; for (var i = 0; i < m.objets.length; i++) if (m.objets[i].mp && m.objets[i].mp.piece === id && !m.objets[i].fixe) return m.objets[i]; for (i = 0; i < m.objets.length; i++) if (m.objets[i].mp && m.objets[i].mp.piece === id) return m.objets[i]; var l = m.liens.find(function (x) { return x.id === id; }); return l ? { x: (l.ax + l.bx) / 2, y: (l.ay + l.by) / 2, z: (l.az + l.bz) / 2, vx: 0, vy: 0, vz: 0, hx: .3, hy: .3, hz: .3 } : null; }
  function pousser(m, o, x, y, z, dx, dy, dz) { var b = m.corps.get(o.num); if (!b || o.fixe || o.mp && o.mp.tenu) return false; b.applyImpulseAtPoint(V(dx * o.masse, dy * o.masse, dz * o.masse), V(x, y, z), true); return true; }

  var ENR = {
    lancer: function () { var e = this.e.mp, d = this.machine.depart, o; if (e.lance) return false; e.lance = 1; e.t0 = e.tEtape = this.e.t; if (!d) return true; o = chercher(this, d.objet); if (!o || !o.id) throw new Error('Patatras : départ introuvable ' + d.objet); var k = (d.force || 1) * (1 + (this.bruit ? .01 * (this._hasard() * 2 - 1) : 0));
      var ge = { lacher: 'lache', sonner: 'sonne', armer: 'arme', tirer: 'tire' }[d.geste] || d.geste; if (MP._gestes[ge]) MP._gestes[ge](this, o); else if (d.geste === 'allumer') { o.feu = 1; o.temp = 500; this._ev('feu', o.x, o.y, o.z, .6, { id: o.id }); } else if (d.geste === 'tourner') this.corps.get(o.num).applyTorqueImpulse(V((d.dx || 0) * k, (d.dy || 0) * k, (d.dz || 0) * k), true); else pousser(this, o, o.x, o.y + o.ey * .8, o.z, (d.dx === undefined ? 1 : d.dx) * k, (d.dy || 0) * k, (d.dz || 0) * k); return true; },
    pichenette: function (x, y, z, dx, dy, dz) { var me = null, md = .5, i, o, d; for (i = 0; i < this.objets.length; i++) { o = this.objets[i]; if (o.fixe || o.ouvre || o.mort || o.mp && o.mp.tenu || o.laissePasser) continue; d = this._distBoite(o, x, y, z); if (d < md) { md = d; me = o; } } if (!me) return null; var l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1.6, l) / l; pousser(this, me, x, y, z, dx * k, dy * k, dz * k); this.e.mp.pichenettes++; this.e.mp.panne = null; this.e.mp.tEtape = this.e.t; this._ev('pichenette', x, y, z, .4, { id: me.id }); this._synchro(); return me.id; },
    revenir: function (n) { var i = Math.min(n === undefined ? this.e.mp.etape : n, this.photos.length - 1), k = this.e.mp.pichenettes; while (i > 0 && !this.photos[i]) i--; if (!this.photos[i]) return false; this.restaurer(this.photos[i]); this.e.mp.pichenettes = k; this.photos.length = i + 1; this._synchro(); return true; },
    _synchro: function () { var e = this.e.mp; this.etape = e.etape; this.panne = e.panne; this.pichenettes = e.pichenettes; this.reussi = !!e.reussi; this.lance = !!e.lance; this.actif = e.actif; },
    _agite: function () { var L = this.objets, i, o; for (i = 0; i < L.length; i++) { o = L[i]; if (o.fixe || o.dort || o.ouvre || o.mp && (o.mp.tenu || o.mp.decor)) continue; if (Math.hypot(o.vx, o.vy, o.vz) + Math.hypot(o.wx, o.wy, o.wz) * .3 > .12) return true; } for (i = 0; i < L.length; i++) { o = L[i]; if (o.role === 'robinet' && o.marche > .3 && (o.mp.reste === undefined || o.mp.reste > 0) || o.mp && (o.mp.coule || o.mp.occupe || o.mp.came && o.mp.came.etat && o.mp.came.etat !== 2)) return true; } for (i = 0; i < this.liens.length; i++) if (!this.liens[i].coupe && this.liens[i].feu > .02) return true; return this.e.mp.file.length > 0; },
    _suivre: function () {
      var e = this.e.mp, S = this.machine.etapes || [], i, s, t = this.e.t; if (!e.lance) { this._synchro(); return; }
      for (i = e.etape; i < Math.min(S.length, e.etape + 6); i++) { if (e.vus[i]) continue; var vu = etapeVue(this, S[i]); if (e.neuf && e.neuf[i]) { if (vu && !evs[S[i].evenement]) continue; e.neuf[i] = 0; } if (vu) e.vus[i] = t; } // sans fin : au tour suivant, un état doit d'abord avoir cessé
      if (e.etape < S.length && !e.vus[e.etape] && this.e.n % 6 === 0) { s = S[e.etape]; if (s.ferme) { /* une étape fermée ne se saute jamais */ } else if (!this.parId.has(s.objet) && !this.e.finis[s.objet] && !this.liens.some(function (l) { return l.id === s.objet; })) e.vus[e.etape] = -1; else for (i = e.etape + 1; i < e.etape + 6; i++) if (e.vus[i] > 0 && t - e.vus[i] > 2.5) { e.vus[e.etape] = -1; break; } } // une réparation différente saute des étapes
      while (e.etape < S.length && e.vus[e.etape]) { e.temps[e.etape] = +(t - e.tEtape).toFixed(2); e.etape++; e.tEtape = t; e.panne = null; e.arret = 0; if (S[e.etape - 1].evenement !== undefined) this._ev('etape', this.actif ? this.actif.x : 0, this.actif ? this.actif.y : 0, this.actif ? this.actif.z : 0, .5, { etape: e.etape - 1, nom: S[e.etape - 1].nom, id: S[e.etape - 1].objet }); if (this.garderPhotos) this._aPhotographier = e.etape;
        if (this.machine.sansFin && e.etape >= S.length) { e.etape = 0; e.vus = []; e.neuf = S.map(function () { return 1; }); e.tours = (e.tours || 0) + 1; } }
      if (!e.reussi && this.buts.length && this.e.n % 6 === 0) { var f = 0; for (i = 0; i < this.buts.length; i++) { var bi = this.buts[i], g = bi.type === 'mp' ? (function (o) { return o && o.mp && o.mp[bi.champ] >= (bi.min === undefined ? 1 : bi.min) ? 1 : 0; })(this.parId.get(bi.objet)) : this._progres(bi, i); this.but.liste[i].progres = g; this.but.liste[i].fait = g >= 1; if (g >= 1) f++; } this.but.fait = f; if (f === this.buts.length) { e.reussi = 1; e.tFin = t - e.t0; this.but.gagne = true; e.panne = null; var a = this.actif; this._ev('gagne', a ? a.x : 0, a ? a.y : 0, a ? a.z : 0, 1, {}); } }
      s = S[e.etape]; var att = t - e.tEtape; if (s && !e.reussi && this.e.n % 6 === 0) { e.arret = this._agite() ? 0 : e.arret + .1; if (!e.panne && (att > (s.avant || 6) && e.arret > .6 || att > (s.avant || 6) * 1.6 + 4)) { var o = s.fautif && chercher(this, s.fautif) || chercher(this, s.objet) || e.actif || { x: 0, y: 1, z: 0 }; e.panne = { etape: e.etape, objet: s.fautif || s.objet, x: o.x, y: o.y, z: o.z, indice: s.indice || s.nom || '' }; this._ev('panne', o.x, o.y, o.z, 1, { id: s.objet, etape: e.etape }); } }
      // où regarder : ce qui bouge (ou la dernière pièce partie), et la suivante
      var c = s ? chercher(this, s.objet) : null, d = s && s.suit ? chercher(this, s.suit) : null, h = S[e.etape - 1] ? chercher(this, S[e.etape - 1].objet) : null, u = d || h || c; if (u) { c = c || u; var A = e.actif || (e.actif = { x: u.x, y: u.y, z: u.z, r: 1, sx: c.x, sy: c.y, sz: c.z }); A.x = u.x; A.y = u.y; A.z = u.z; A.sx = c.x; A.sy = c.y; A.sz = c.z; A.objet = u.id || null; A.suivant = c.id || null; A.r = borne(.7 + Math.hypot(u.x - c.x, u.y - c.y, u.z - c.z) * .5, .8, 3.2); A.v = Math.hypot(u.vx || 0, u.vy || 0, u.vz || 0); }
      this._synchro(); }
  };
  MP.monter = function (machine, graine, opt) {
    if (typeof machine === 'string') machine = MP.machines.find(function (x) { return x.id === machine; }); if (typeof machine === 'string' || !machine) throw new Error('Patatras : machine inconnue');
    opt = opt || {}; var niv = MP.deplier(machine, { bruit: opt.bruit || 0, graine: graine || 1 }), m = FC.monde(niv, graine || 1), k; m.machine = machine; m.ctx = niv.ctx; m.bruit = opt.bruit || 0; m.buts = machine.but ? [].concat(machine.but) : []; m.but.liste = m.buts.map(function (b) { return { texte: b.texte || '', fait: false, progres: 0 }; }); m.but.total = m.buts.length; m.but.texte = machine.tache || ''; m._juger = function () {}; m.photos = []; m.garderPhotos = opt.photos !== false;
    for (k in ENR) m[k] = ENR[k]; var pas = m.pas; m.pas = function () { pas.call(m); if (!m.w) return m; m._suivre(); if (m._aPhotographier !== undefined) { var n = m._aPhotographier; m._aPhotographier = undefined; m.photos[n] = m.photo(); } return m; };
    m._synchro(); if (m.garderPhotos) m.photos[0] = m.photo(); return m; };

  /* reprendre après avoir déplacé, ôté ou ajouté des pièces : le monde neuf reçoit l'état de l'ancien pour tout ce qui n'a pas été touché.
     Rend un monde à l'étape voulue (approché : les cliquets et vitesses sont repris tels quels). Une pièce déjà partie garde son ancienne place. */
  MP.reprendre = function (machine, m, etape) {
    if (etape !== undefined && etape !== m.e.mp.etape) m.revenir(etape); var neuf = MP.monter(machine, m.graine), avant = {}, ap = {}, k; function cle(p) { var r = {}; for (var c in p) r[c] = p[c]; return JSON.stringify(r); }
    (m.machine.pieces || []).forEach(function (p) { avant[p.id] = cle(p); }); (machine.pieces || []).forEach(function (p) { ap[p.id] = cle(p); }); var FIXE = RA().RigidBodyType.Fixed, DYN = RA().RigidBodyType.Dynamic;
    neuf.objets.slice().forEach(function (o) { if (o.mp && o.mp.piece && avant[o.mp.piece] !== ap[o.mp.piece]) return; var a = m.parId.get(o.id); if (!a) { if (m.e.finis[o.id] || avant[o.mp && o.mp.piece]) neuf._retirer(o, 'casse'); return; } if (o.fixe) { ['marche', 'veut', 'commande', 'feu', 'temp', 'declenche', 'marche0'].forEach(function (c) { o[c] = a[c]; }); o.mp = O.copie(a.mp); return; } var b = neuf.corps.get(o.num), num = o.num, h = o.h, hc = o.hc; for (k in a) o[k] = O.copie(a[k]); o.num = num; o.h = h; o.hc = hc; if (o.ouvre) { b.setTranslation(V(o.x, o.y, o.z), true); return; } b.setBodyType(o.mp.tenu ? FIXE : o.mp.cine ? (o.mp.kin || o.mp.came && (o.mp.came.etat === 1 || o.mp.came.etat === 3) ? RA().RigidBodyType.KinematicPositionBased : FIXE) : DYN, true); b.setTranslation(V(o.x, o.y, o.z), true); b.setRotation({ x: o.qx, y: o.qy, z: o.qz, w: o.qw }, true); if (!o.mp.tenu && !o.mp.cine) { b.setLinvel(V(o.vx, o.vy, o.vz), true); b.setAngvel(V(o.wx, o.wy, o.wz), true); if (a.dort) b.sleep(); } neuf._poids(o, true); if (o.mp.detendu) { o.mp.detendu = 0; MP._gestes.arme(neuf, o); } });
    neuf.liens.forEach(function (l) { var a = m.liens.find(function (x) { return x.id === l.id; }); if (!a) return; if (a.coupe && !l.coupe) neuf._couper(l, 'reprise', true); else { l.feu = a.feu; if (a.goupille) neuf._goupille(l.id, neuf.parId.get(l.b) && a.nb === (m.parId.get(a.goupille) || {}).num ? l.nb : l.na); if (l.enroule !== undefined || a.enroule) { l.enroule = a.enroule; } } });
    k = O.copie(m.e.mp); k.panne = null; k.arret = 0; neuf.e.mp = k; neuf.e.t = m.e.t; neuf.e.mp.tEtape = m.e.t; neuf.photos = m.photos.slice(0, k.etape); for (var q in m.substances) if (ArrayBuffer.isView(m.substances[q])) neuf.substances[q].set(m.substances[q]); else neuf.substances[q] = m.substances[q]; for (q in m.nappe) if (ArrayBuffer.isView(m.nappe[q]) && neuf.nappe[q].length === m.nappe[q].length) neuf.nappe[q].set(m.nappe[q]); neuf.nappe.active = m.nappe.active; neuf.evenements.length = 0; neuf.photos[k.etape] = neuf.photo(); neuf._synchro(); return neuf; };

  /* réparer, saboter : des machines dérivées, jamais la machine d'origine modifiée. Une solution = [ {piece, x, y…} | {ficelle:{de, vers, par}} | {ote:'id'} … ] */
  function clone(m) { var r = {}; for (var k in m) r[k] = m[k]; r.pieces = (m.pieces || []).map(function (p) { return O.copie(p); }); r.ficelles = (m.ficelles || []).map(function (f) { return O.copie(f); }); return r; }
  MP.copie = clone;
  MP.sans = function (machine, ids) { var m = clone(machine); m.pieces = m.pieces.filter(function (p) { return ids.indexOf(p.id) < 0; }); m.ficelles = m.ficelles.filter(function (f) { return ![f.de, f.vers].some(function (a) { return typeof a === 'string' && ids.indexOf(a.split('.')[0]) >= 0; }); }); return m; };
  MP.avec = function (machine, ajouts) { var m = clone(machine), n = 0; ajouts.forEach(function (a) { if (a.ficelle) { var f = O.copie(a.ficelle); f.id = f.id || 'pose-f' + (++n); m.ficelles = m.ficelles.filter(function (x) { return x.id !== f.id; }); m.ficelles.push(f); } else if (a.ote) m.pieces = m.pieces.filter(function (p) { return p.id !== a.ote; }); else { var p = O.copie(a); p.id = p.id || 'pose' + (++n); m.pieces = m.pieces.filter(function (x) { return x.id !== p.id; }); m.pieces.push(p); } }); return m; };
  MP.aReparer = function (machine) { return MP.sans(machine, machine.reparer.manquent); };
  MP.reparee = function (machine, i) { return MP.avec(MP.aReparer(machine), machine.reparer.solutions[i].poses || machine.reparer.solutions[i]); };
  MP.sabotee = function (machine, i) { var s = machine.saboter[i], m = clone(machine), p = m.pieces.find(function (x) { return x.id === s.deplacer; }); if (!p) throw new Error('Patatras : sabotage de « ' + s.deplacer + ' », inconnu'); for (var k in s.vers) p[k] = s.vers[k]; return m; };

  /* n essais avec de petites perturbations ; suivi(i, r) facultatif */
  MP.essai = function (machine, graine, bruit, limite) { var m = MP.monter(machine, graine, { bruit: bruit, photos: false }), S = m.machine.etapes || [], max = limite || m.machine.limite || S.reduce(function (s, e) { return s + (e.avant || 6); }, 10), n = 0; m.lancer(); var tp = 1e9; while (m.e.t < max && !m.reussi && !(m.panne && (m.e.mp.arret > 1.2 || m.e.t - tp > 6))) { m.pas(); n++; if (!m.panne) tp = 1e9; else if (tp > 1e8) tp = m.e.t; if (!m.but.total && m.etape >= S.length || machine.sansFin && (m.e.mp.tours || 0) >= (machine.toursEssai || 3)) break; } var r = { graine: graine, reussi: machine.sansFin ? (m.e.mp.tours || 0) >= (machine.toursEssai || 3) : m.but.total ? m.reussi : m.etape >= S.length, duree: +(m.e.t).toFixed(2), etape: m.etape, temps: m.e.mp.temps.slice(), panne: m.panne, pas: n, objets: m.objets.length }; m.liberer(); return r; };
  MP.eprouver = function (machine, n, opt) { opt = opt || {}; if (typeof machine === 'string') machine = MP.machines.find(function (x) { return x.id === machine; }); var R = [], i, ok = 0, S = (machine.etapes || []).map(function (s) { return { nom: s.nom, objet: s.objet, min: 1e9, max: 0, vus: 0 }; }), d = 0, h = Date.now(), pas = 0; n = n || 20;
    for (i = 1; i <= n; i++) { var r = MP.essai(machine, i, opt.bruit === undefined ? 1 : opt.bruit, opt.limite); R.push(r); pas += r.pas; if (r.reussi) { ok++; d += r.duree; } r.temps.forEach(function (t, k) { if (!S[k]) return; S[k].min = Math.min(S[k].min, t); S[k].max = Math.max(S[k].max, t); S[k].vus++; }); if (opt.suivi) opt.suivi(i, r); }
    return { reussites: ok, essais: n, duree: ok ? +(d / ok).toFixed(1) : 0, etapes: S, ratees: R.filter(function (r) { return !r.reussi; }).map(function (r) { return { graine: r.graine, etape: r.etape, objet: r.panne ? r.panne.objet : null, t: r.duree }; }), msParPas: +((Date.now() - h) / pas).toFixed(3), essaisDetail: R }; };
  /* ───────── plusieurs mondes à la suite (la grande chaîne) : `salles:[{ machine, sortie?:{…comme une étape}, delai? }]`. Quand la sortie d'une salle est vue (à défaut, sa dernière étape), la salle suivante est lancée :
     son geste de départ rend une bille recalée (le sas), donc aucune erreur ne se cumule. Deux mondes vivants au plus ; la salle suivante est montée d'avance, dès que la précédente a dépassé `prepare` étapes avant la fin.
     g.m : le monde à regarder ; g.i : la salle ; g.pas() ; g.evenement 'salle' dans g.evenements ; g.reussi, g.panne ; g.revenir(etape) dans la salle courante. */
  MP.enchainer = function (grande, graine, opt) {
    var g = { salles: grande.salles, i: 0, m: null, suivant: null, ancien: null, reussi: false, panne: null, temps: 0, evenements: [], durees: [] }, S = grande.salles; opt = opt || {};
    function def(k) { var d = S[k].machine; if (typeof d === 'string') d = MP.machines.find(function (x) { return x.id === d_(k); }); if (!d) throw new Error('Patatras : salle inconnue ' + d_(k)); return d; } function d_(k) { return S[k].machine; }
    g.m = MP.monter(def(0), graine || 1, opt); g.lancer = function () { return g.m.lancer(); };
    g.preparer = function () { if (!g.suivant && S[g.i + 1]) g.suivant = MP.monter(def(g.i + 1), (graine || 1) + g.i + 1, opt); return g.suivant; };
    g.pas = function () { g.evenements.length = 0; if (g.ancien) { g.ancien.pas(); g.resteAncien -= DT; if (g.resteAncien <= 0) { g.ancien.liberer(); g.ancien = null; } } g.m.pas(); g.temps += DT; g.panne = g.m.panne; var E = g.m.machine.etapes || [], s = S[g.i].sortie, fin = s ? etapeVue(g.m, s) : g.m.reussi || !g.m.but.total && g.m.etape >= E.length;
      if (!g.suivant && S[g.i + 1] && g.m.etape >= E.length - (S[g.i].prepare || 3)) g.preparer();
      if (fin && !g.vu) { g.vu = 1; g.attend = S[g.i].delai || 0; } if (!g.vu) return g; if ((g.attend -= DT) > 0) return g; g.vu = 0; g.durees.push(+g.m.e.t.toFixed(1));
      if (!S[g.i + 1]) { g.reussi = true; return g; } var n = g.preparer(); if (g.ancien) g.ancien.liberer(); g.ancien = g.m; g.resteAncien = S[g.i].traine === undefined ? 3 : S[g.i].traine; g.m = n; g.suivant = null; g.i++; g.m.lancer(); g.evenements.push({ type: 'salle', i: g.i, id: g.m.machine.id, t: g.temps }); return g; };
    g.revenir = function (e) { return g.m.revenir(e); }; g.liberer = function () { [g.m, g.suivant, g.ancien].forEach(function (x) { if (x) x.liberer(); }); };
    return g; };
  MP.catalogue = function () { var r = {}; for (var k in MP.pieces) { var p = MP.pieces[k], f = p.fabrique((p.reglages || []).reduce(function (s, g) { s[g.id] = g.val; return s; }, {}), { montage: 'libre' }); r[k] = { nom: p.nom, famille: p.famille, sens: p.sens, reglages: p.reglages || [], montage: p.montage || 'partout', attaches: Object.keys(f.attaches || {}), objets: f.objets.map(function (o) { return { id: o.id, type: o.type, taille: o.taille || FC.types[o.type].taille, c: o.c, rz: o.rz || 0, fixe: !!(o.fixe || FC.types[o.type].fixe), parts: o.parts || FC.types[o.type].parts || null, tenu: !!(o.mp && o.mp.tenu) }; }) }; } return r; };
})();
