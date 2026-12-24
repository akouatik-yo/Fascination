/* Fracas · les réactions : particules, nappe, chaleur, froid, courant, aimants, vent, eau, machines. Sans DOM.
   Chaque réaction appliquée ici porte un nom de FC.regles (this.regle). Aucune ne regarde l'identité d'un niveau. */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {}, O = FC._O, P = FC._P, DT = O.DT, borne = O.borne;
  var MAXP = 500; FC.MAX_PARTICULES = MAXP;
  function V(x, y, z) { return { x: x, y: y, z: z }; }
  var EAU = 0, HUILE = 1, SABLE = 2, MOUSSE = 3, VAPEUR = 4, ETINCELLE = 5, SAVON = 6, COLLE = 7, FLAMME = 8, NEIGE = 9, GRELE = 10;
  var CODE = { eau: 0, huile: 1, sable: 2, mousse: 3, vapeur: 4, etincelle: 5, savon: 6, colle: 7, flamme: 8, neige: 9, grele: 10 };
  var NOMS = Object.keys(CODE);
  var DUREE = [5, 5, 5, 6, 2.6, 1.1, 5, 4, 1.4, 4, 1.2], GRAV = [1, 1, 1, .45, -.32, .8, 1, 1, -.25, .55, 1], FREIN = [.05, .1, .05, 1.1, 1.3, .6, .1, .3, 1.6, .7, .2], POIDS = [.55, .45, .8, .06, .06, .01, .2, .3, .02, .15, .05];

  P._neufSubstances = function () { var F = function () { return new Float32Array(MAXP); }; return { n: 0, coule: F(), x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), type: new Uint8Array(MAXP), vie: F(), age: F() }; };
  P._neufNappe = function (t) { var pas = .25, nx = Math.round((t.x1 - t.x0) / pas), nz = Math.round((t.z1 - t.z0) / pas), F = function () { return new Float32Array(nx * nz); }; return { nx: nx, nz: nz, pas: pas, x0: t.x0, z0: t.z0, eau: F(), huile: F(), sable: F(), mousse: F(), savon: F(), colle: F(), gel: F(), feu: F(), charge: F(), version: 0, active: 0, humide: 0, brule: 0 }; };

  /* ───────── particules ───────── */
  P._goutte = function (type, x, y, z, vx, vy, vz) { var S = this.substances, i = S.n; if (i >= MAXP) return false; S.n++; S.type[i] = type; S.x[i] = x; S.y[i] = y; S.z[i] = z; S.vx[i] = vx; S.vy[i] = vy; S.vz[i] = vz; S.vie[i] = 1; S.age[i] = 0; S.coule[i] = -9; return true; };
  P._gerbe = function (nom, x, y, z, n, v, hx, hy, hz, vx, vy, vz) {
    var c = CODE[nom], reste = 0, garde = c <= SABLE ? 0 : 60; if (c === undefined || n <= 0) return;
    for (var i = 0; i < n; i++) { var a = this._ha(0, 6.283), h = this._ha(-.2, 1), r = Math.sqrt(Math.max(0, 1 - h * h * .8)), s = v * (.35 + .65 * this._hasard()); if (this.substances.n >= MAXP - garde || !this._goutte(c, x + this._ha(-hx, hx), Math.max(.03, y + this._ha(-hy, hy)), z + this._ha(-hz, hz), (vx || 0) + Math.cos(a) * r * s, (vy || 0) + h * s, (vz || 0) + Math.sin(a) * r * s)) reste++; }
    if (reste) this._nappePose(nom, x, z, reste * QTE[c], .3 + hx); if (c <= MOUSSE || c === SAVON) this._ev('eclabousse', x, y, z, Math.min(1, n / 60), { substance: nom, nombre: n });
  };
  /* ce qu'une particule ajoute à la nappe, en couches (mousse, sable : mètres) */
  var QTE = [.42, .4, .016, .12, 0, 0, .3, .3, 0, 0, 0];

  P._particules = function () {
    var S = this.substances, T = this.table, L = this.solides, nL = L.length, i = 0, vents = this.vents, c, o, k; if (!S.n) return;
    var g = this.reglages.g * DT, N = this.nappe, BB = this._bb, j6; // boîtes à plat : presque toutes les gouttes s'arrêtent à ce test
    if (!BB || BB.length < nL * 6) BB = this._bb = new Float32Array(nL * 6 + 60); for (k = 0; k < nL; k++) { o = L[k]; j6 = k * 6; var mg = o.feu > .05 ? .3 : 0; BB[j6] = o.x - o.ex - mg; BB[j6 + 1] = o.x + o.ex + mg; BB[j6 + 2] = o.y - o.ey; BB[j6 + 3] = o.y + o.ey + (mg ? .8 : 0); BB[j6 + 4] = o.z - o.ez - mg; BB[j6 + 5] = o.z + o.ez + mg; }
    while (i < S.n) {
      c = S.type[i]; S.age[i] += DT; var f = 1 - FREIN[c] * DT, x = S.x[i], y = S.y[i], z = S.z[i], vx = S.vx[i] * f, vy = S.vy[i] * f - g * GRAV[c], vz = S.vz[i] * f, mort = S.age[i] > DUREE[c] || y < -5;
      if (c === VAPEUR || c === MOUSSE || c === FLAMME || c === NEIGE || c === ETINCELLE) for (k = 0; k < vents.length; k++) { var w = this._souffleEn(vents[k], x, y, z); if (w) { var q = (c === VAPEUR || c === FLAMME) ? .12 : .06; vx += (w[0] - vx) * q; vy += (w[1] - vy) * q; vz += (w[2] - vz) * q; } }
      x += vx * DT; y += vy * DT; z += vz * DT;
      if (c !== GRELE && !mort) for (k = 0; k < nL; k++) {
        j6 = k * 6; if (x < BB[j6] || x > BB[j6 + 1] || y < BB[j6 + 2] || y > BB[j6 + 3] || z < BB[j6 + 4] || z > BB[j6 + 5]) continue; o = L[k]; if (o.feu > .05 && c <= MOUSSE && !o.mort && vy < -.8 && Math.abs(x - o.x) < o.ex + .3 && Math.abs(z - o.z) < o.ez + .3 && y > o.y - o.ey && y < o.y + o.ey + .8) { // au travers des flammes
          if (c === EAU && o.huile < .4) { o.feu -= .006 / (.25 + Math.min(1.2, o.vol)); if (this._hasard() < .03) this._goutte(VAPEUR, x, y, z, 0, 1.4, 0); if (o.feu <= .06) this._eteindre(o, 'eau-eteint'); } else if (c === SABLE) this._etouffer(o, .01, 'sable-etouffe'); else if (c === MOUSSE) this._etouffer(o, .012, 'mousse-etouffe'); }
        if (o.mort || x < o.x - o.ex || x > o.x + o.ex || y < o.y - o.ey || y > o.y + o.ey || z < o.z - o.ez || z > o.z + o.ez) continue;
        var p = O.local(o, x, y, z), px = p[0], py = p[1], pz = p[2]; if (Math.abs(px) > o.hx || Math.abs(py) > o.hy || Math.abs(pz) > o.hz) continue;
        if (o.forme === 'cylindre' || o.forme === 'cone' || o.rond) { if (px * px + pz * pz > o.hx * o.hx) continue; } else if (o.forme === 'boule' && (px * px) / (o.hx * o.hx) + (py * py) / (o.hy * o.hy) + (pz * pz) / (o.hz * o.hz) > 1) continue;
        var e = o.paroi || .06, cx = 0, cy = 0, cz = 0, bx = o.hx, by = o.hy, bz = o.hz;
        if (o.forme === 'compose' && o.parts) { // seules les pièces arrêtent l'eau, pas le vide entre elles
          var tr = false; for (var pi = 0; pi < o.parts.length; pi++) { var P1 = o.parts[pi], X = P1.x * 2 * o.hx, Y = P1.y * 2 * o.hy, Z = P1.z * 2 * o.hz; if (P1.rz) continue; if (Math.abs(px - X) < P1.t[0] * o.hx && Math.abs(py - Y) < P1.t[1] * o.hy && Math.abs(pz - Z) < P1.t[2] * o.hz) { cx = X; cy = Y; cz = Z; bx = P1.t[0] * o.hx; by = P1.t[1] * o.hy; bz = P1.t[2] * o.hz; tr = true; break; } } if (!tr) continue; px -= cx; py -= cy; pz -= cz; }
        if (o.forme === 'bac') { // dans la cuve : elle se remplit, ou la vapeur passe
          if (c === VAPEUR || c === FLAMME || c === ETINCELLE) { if (Math.abs(px) < o.hx - e && Math.abs(pz) < o.hz - e && py > -o.hy + e) continue; }
          else if (Math.abs(px) < o.hx - e && Math.abs(pz) < o.hz - e && py > -o.hy + e) { if (S.age[i] < .06 && !o.glace) { continue; } if (!o.glace) { if (py < -o.hy + e + o.niveau * (o.hy * 2 - e) + .1 || py < -o.hy + e + .1) { this._remplir(o, c); mort = true; break; } continue; } }
        }
        // un vrai contact mouille ; une goutte qui ruisselle ne mouille qu'un peu, et ne se perd presque pas
        var choc = !(S.age[i] - S.coule[i] < .1); S.coule[i] = S.age[i]; if (choc || this._hasard() < .07) mort = this._mouche(o, c, vx, vy, vz, x, y, z, !choc);
        // repoussée à la face la plus proche, elle glisse
        var ax = bx - Math.abs(px), ay = by - Math.abs(py), az = bz - Math.abs(pz), nx = 0, ny = 0, nz = 0; if (ay <= ax && ay <= az) { ny = py < 0 ? -1 : 1; py = ny * (by + .008); } else if (ax <= az) { nx = px < 0 ? -1 : 1; px = nx * (bx + .008); } else { nz = pz < 0 ? -1 : 1; pz = nz * (bz + .008); }
        var m = O.versMonde(o, px + cx, py + cy, pz + cz); x = m[0]; y = m[1]; z = m[2]; m = O.tourne(o, nx, ny, nz); var vn = vx * m[0] + vy * m[1] + vz * m[2]; if (vn < 0) { var rb = c === SABLE ? 1 : 1.18; vx -= m[0] * vn * rb; vy -= m[1] * vn * rb; vz -= m[2] * vn * rb; }
        if (m[1] > .6 && c <= COLLE) { S.age[i] -= DT * .75; S.coule[i] -= DT * .75; }
        if (m[1] > .9985) { // sur un dessus plat : elle file vers le bord ; en pente, son poids suffit
          var lx = x - o.x, lz = z - o.z, ll = Math.hypot(lx, lz) || 1, s = c === SABLE ? .1 : .35; vx = vx * .8 + lx / ll * s; vz = vz * .8 + lz / ll * s; }
        break;
      }
      if (!mort && y < .03 && x > T.x0 && x < T.x1 && z > T.z0 && z < T.z1) {
        if (c === VAPEUR) { vy = Math.abs(vy); y = .03; } else if (c === ETINCELLE || c === GRELE) { y = .03; vy = Math.abs(vy) * .35; vx *= .6; vz *= .6; if (c === ETINCELLE) { var j = this._case(x, z); if (N.huile[j] > .12 && N.feu[j] < .1) { N.feu[j] = .4; N.active = 1; this.regle('feu-huile', x, 0, z, []); } } }
        else { if (c === FLAMME) { var h = this._case(x, z); if (N.huile[h] > .1) N.feu[h] = Math.max(N.feu[h], .4); N.active = 1; if (vy < 0) vy = .4; } else if (c === NEIGE) { this._gelCase(this._case(x, z), .12); mort = true; } else { this._depose(c, x, z, QTE[c]); mort = true; } }
      }
      if (mort) { var d = --S.n; if (i < d) { S.x[i] = S.x[d]; S.y[i] = S.y[d]; S.z[i] = S.z[d]; S.vx[i] = S.vx[d]; S.vy[i] = S.vy[d]; S.vz[i] = S.vz[d]; S.type[i] = S.type[d]; S.vie[i] = S.vie[d]; S.age[i] = S.age[d]; S.coule[i] = S.coule[d]; } continue; }
      S.x[i] = x; S.y[i] = y; S.z[i] = z; S.vx[i] = vx; S.vy[i] = vy; S.vz[i] = vz; S.vie[i] = 1 - S.age[i] / DUREE[c]; i++;
    }
  };
  P._remplir = function (o, c) { if (c === MOUSSE || c === NEIGE) return; var n = NOMS[c]; if (!o.contenu) o.contenu = {}; var plein = 1 - o.niveau, d = Math.min(plein, 1 / (o.litres || 60)); o.contenu[n] = (o.contenu[n] || 0) + d; o.niveau += d; if (c === EAU && o.feu > 0) this._eteindre(o, 'eau-eteint'); this._poids(o); };

  /* une particule touche un objet ; rend vrai si elle y reste */
  P._mouche = function (o, c, vx, vy, vz, x, y, z, ruisselle) {
    var vol = .18 + Math.min(2.4, o.vol), m = FC.matieres[o.matiere], b;
    if (!o.fixe && !o.dortDur && (c === EAU || c === SABLE || c === VAPEUR || c === HUILE)) { var v2 = vx * vx + vy * vy + vz * vz; if (v2 > 2.5) { b = this.corps.get(o.num); if (b && b.isDynamic()) { var k = POIDS[c] * (c === VAPEUR ? .9 : .4); b.applyImpulseAtPoint(V(vx * k, vy * k * .6, vz * k), V(x, y, z), true); } } }
    if (c === EAU) { if (o.secteur && o.marche > .3) this._disjoncter(o, x, y, z); this._mouiller(o, (ruisselle ? .035 : .05) / vol, x, y, z); return this._hasard() < (ruisselle ? (m.absorbe > .6 && o.mouille < 1 && !o.etanche ? .12 : .004) : m.absorbe > .6 && !o.etanche ? .22 : .03); }
    if (c === HUILE) { o.huile = Math.min(1, o.huile + .06 / vol); if (o.feu > .3 || o.temp > 220) { o.feu = Math.max(o.feu, .5); this._goutte(FLAMME, x, y, z, 0, 1.2, 0); } return this._hasard() < .3; }
    if (c === SABLE) { if (o.feu > 0) this._etouffer(o, .09 / vol, 'sable-etouffe'); if (o.huile > 0) o.huile = Math.max(0, o.huile - .06); if (vy < 0 && o.sable < 14 && this._hasard() < .12) { o.sable += .8; this._poids(o); return true; } return false; }
    if (c === MOUSSE) { if (o.feu > 0) this._etouffer(o, .14 / vol, 'mousse-etouffe'); this._savonner(o, .1 / vol); return this._hasard() < .5; }
    if (c === SAVON) { this._savonner(o, .2 / vol); return this._hasard() < .3; }
    if (c === COLLE) { o.colle = Math.min(1, o.colle + .06 / vol); return this._hasard() < .5; }
    if (c === NEIGE) { this._refroidir(o, .05 / vol); return true; }
    if (c === FLAMME) { this._chauffe(o, 26); return false; }
    if (c === ETINCELLE) { if (m.brule && o.mouille < .2 && (m.explose || o.huile > .2 || o.matiere === 'baudruche' || (m.brule.a < 160 && this._hasard() < .1))) this._chauffe(o, m.brule.a + 40); return this._hasard() < .2; }
    if (c === VAPEUR) { this.regle('vapeur-pousse', x, y, z, [o.id]); if (o.gele > 0 || m.fond) this._chauffe(o, 3); return false; }
    return false;
  };

  /* ───────── gestes de matière ───────── */
  P._mouiller = function (o, d, x, y, z) {
    if (o.etanche) return; var m = FC.matieres[o.matiere], avant = o.mouille; if (o.temp > 130 && o.feu <= 0) { this.regle('eau-vapeur', o.x, o.y, o.z, [o.id]); if (this._hasard() < .5) this._goutte(VAPEUR, x, y + .1, z, 0, 1.4, 0); }
    if (o.feu > 0 && !o.etancheAuFeu) { if (o.huile < .4) { o.feu -= d * 3.2; if (this._hasard() < .4) this._goutte(VAPEUR, x, y + .1, z, this._ha(-.4, .4), 1.6, this._ha(-.4, .4)); if (o.feu <= .06) this._eteindre(o, 'eau-eteint'); } }
    o.temp += ((o.temp > 20 ? 18 : o.temp) - o.temp) * Math.min(.5, d * 2.2); if (o.gele > 0 || o.temp < -4) { o.gele = Math.min(1, Math.max(o.gele, .4)); }
    o.mouille = Math.min(1, o.mouille + d * (m.absorbe > .6 ? 1.5 : 1)); if (m.absorbe > .2 && avant < .5 && o.mouille >= .5) this._mouille(o); if (o.meche >= 0 && o.mouille > .3) { o.meche = -1; this._ev('eteint', o.x, o.y, o.z, .4, { id: o.id }); this.regle('eau-poudre', o.x, o.y, o.z, [o.id]); }
  };
  P._mouille = function (o) { var m = FC.matieres[o.matiere], r = m.boit ? 'eponge-boit' : m.tient ? 'sable-mouille' : m.explose || o.role === 'explosif' ? 'eau-poudre' : m.mou ? null : m.absorbe > .2 ? 'trempe' : null; if (r) this.regle(r, o.x, o.y, o.z, [o.id]); this._poids(o); this._ev('mouille', o.x, o.y, o.z, .5, { id: o.id }); };
  P._savonner = function (o, d) { o.savon = Math.min(1, o.savon + d); if (o.colle > 0 && o.savon > .25) this._decoller(o); };
  P._decoller = function (o) { o.colle = 0; var n = 0; for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (!l.coupe && l.type === 'colle' && (l.na === o.num || l.nb === o.num)) { this._couper(l, 'savon'); n++; } } if (n) { this._ev('decolle', o.x, o.y, o.z, .5, { id: o.id }); this.regle('savon-decolle', o.x, o.y, o.z, [o.id]); } };
  P._savonne = function (x, y, z, r) { for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (!o.mort && this._distBoite(o, x, y, z) < r) { o.savon = Math.max(o.savon, .6); if (o.feu > 0) this._etouffer(o, .5, 'mousse-etouffe'); this._decoller(o); } } this._nappePose('savon', x, z, .6, r); };
  P._etouffer = function (o, d, regle) { if (o.feu <= 0) return; o.feu -= d * 2.4; if (o.feu <= .06) this._eteindre(o, regle); };
  P._eteindre = function (o, regle) { if (o.feu <= 0 && o.meche < 0) return; var f = o.feu; o.feu = 0; o.meche = -1; o.temp = Math.min(o.temp, 85); if (o.projectile) { o.brulera = 0; o.chaleurReste = 0; o.temp = 20; } this._ev('eteint', o.x, o.y + o.ey, o.z, Math.min(1, .3 + f * .6), { id: o.id, par: regle }); if (regle) this.regle(regle, o.x, o.y, o.z, [o.id]); };
  P._chauffe = function (o, d) { // d : °C apportés ; l'eau part d'abord
    if (o.mort) return; var m = FC.matieres[o.matiere]; if (o.gele > 0) { o.gele = Math.max(0, o.gele - d / 260); if (!o.gele) this._ev('degel', o.x, o.y, o.z, .4, { id: o.id }); }
    if (o.mouille > .02 && !(m.fond)) { if (o.temp < 98) o.temp = Math.min(98, o.temp + d); if (o.temp > 85) { var a = o.mouille; o.mouille = Math.max(0, o.mouille - d / 1100); if (a > .3 && o.mouille <= .3) { this.regle('feu-seche', o.x, o.y, o.z, [o.id]); this._poids(o); } if (this._hasard() < d / 60) this._goutte(VAPEUR, o.x + this._ha(-o.ex, o.ex), o.y + o.ey + .05, o.z + this._ha(-o.ez, o.ez), 0, .8, 0); } if (o.mouille > .22) return; }
    o.temp = Math.min(900, o.temp + d); if (m.brule && !o.ignifuge && o.feu <= 0 && o.brulera > 0 && o.temp >= m.brule.a * (o.huile > .3 ? .6 : 1)) this._allumer(o);
  };
  P._allumer = function (o) {
    if (o.feu > 0 || o.mort || o.mousse > .5 || o.meche >= 0 || o.vol_) return; var m = FC.matieres[o.matiere]; o.feu = o.role === 'bougie' ? 1 : .25; this._ev('feu', o.x, o.y + o.ey, o.z, .6, { id: o.id, matiere: o.matiere });
    if (o.matiere === 'baudruche') { this.regle('feu-ballon', o.x, o.y, o.z, [o.id]); this._casser(o, o.x, o.y, o.z, 1); return; }
    if (o.role === 'fusee') { o.feu = 0; if (o.meche < 0) { o.meche = .7; this.regle('feu-meche', o.x, o.y, o.z, [o.id]); } return; }
    if (o.role === 'explosif' || m.explose) { o.feu = 0; if (o.mouille > .35) return; if (o.mecheDuree && !this.e.rafale) { if (o.meche < 0) { o.meche = o.mecheDuree; this.regle('feu-meche', o.x, o.y, o.z, [o.id]); } } else if (o.role === 'meche') { o.feu = 1; o.brulera = .06; this.regle('feu-meche', o.x, o.y, o.z, [o.id]); } else this._sauter(o); return; }
    if (this.e.t > 1) this.regle(o.huile > .3 ? 'feu-huile' : 'feu-propage', o.x, o.y, o.z, [o.id]);
  };
  P._refroidir = function (o, k) {
    if (o.mort || o.role === 'soleil') return; var m = FC.matieres[o.matiere]; if (o.feu > 0) { o.feu -= k * 2.2; if (o.feu <= .06) this._eteindre(o, 'froid-eteint'); else return; }
    o.temp = Math.max(-40, o.temp - 90 * k); var a = o.gele; if (o.temp < 0) o.gele = Math.min(1, o.gele + k * 1.4); if (a < .5 && o.gele >= .5) { this._ev('gel', o.x, o.y, o.z, .6, { id: o.id, matiere: o.matiere }); if (o.mouille > .3 && m.mou) this.regle('froid-solide', o.x, o.y, o.z, [o.id]); }
    if (o.contenu && o.contenu.eau > .05 && o.gele > .55 && !o.glace && o.role !== 'chaudiere') this._glacer(o); if (o.meche >= 0) this._eteindre(o, 'froid-eteint');
  };
  P._glacer = function (o) {
    if (o.forme === 'bac' && FC.matieres[o.matiere].casse === 'eclats' && o.niveau > .25) { // l'eau gelée prend plus de place : le verre éclate, le bloc reste
      var e = o.paroi || .06, H = (o.hy * 2 - e) * Math.min(1, o.niveau * 1.06), t = [o.hx * 2 - e * 2, H, o.hz * 2 - e * 2], c0 = O.versMonde(o, 0, -o.hy + e + H / 2, 0).slice(), pris = this.objets.filter(function (p) { return p.dans === o.num && !p.mort && !p.fixe; }), v = [o.vx, o.vy, o.vz], q = { x: o.qx, y: o.qy, z: o.qz, w: o.qw }, ma = (o.masseContenu || o.masseBase * .5) * o.niveau, id = o.id; this.regle('glace-eclate', o.x, o.y, o.z, [id]);
      for (var n = 0; n < pris.length; n++) pris[n].dans = 0; o.contenu = {}; o.niveau = 0; o.ecarte = 1; this._casser(o, o.x, o.y, o.z, .4);
      var g = this._creer({ id: id + '-glace', type: 'bloc-glace', taille: t, x: c0[0], y: c0[1], z: c0[2], centre: true, q: q, masse: ma, gele: 1, solidite: 95 }); g.temp = -12; g.prison = 1; this.corps.get(g.num).setLinvel(V(v[0], v[1], v[2]), true);
      for (n = 0; n < pris.length; n++) { pris[n].gele = 1; pris[n].temp = -10; pris[n].prisDans = g.num; this._coller(pris[n], g, pris[n].x, pris[n].y, pris[n].z, 'prise', { resistance: 1e6, sansContact: true }); } this._ev('gel', g.x, g.y, g.z, 1, { id: g.id, bloc: true, de: id }); return; }
    o.glace = 1; o.fuite = null; this.regle('eau-gele', o.x, o.y, o.z, [o.id]); this._ev('gel', o.x, o.y, o.z, 1, { id: o.id, contenu: true }); if (o.forme === 'bac') { var c = this.w.getCollider(o.hc[o.hc.length - 1]); c.setTranslationWrtParent(V(0, -o.hy + (o.paroi || .06) + o.niveau * (o.hy * 2 - (o.paroi || .06)) - .03, 0)); c.setFriction(.03); c.setEnabled(true); for (var i = 0; i < this.objets.length; i++) { var p = this.objets[i]; if (p.dans === o.num && !p.fixe && !p.mort) { p.gele = Math.max(p.gele, .6); this._coller(p, o, p.x, p.y, p.z, 'prise', { resistance: 1e6 }); } } } };
  P._degeler = function (o) { o.glace = 0; this._ev('degel', o.x, o.y, o.z, .7, { id: o.id, contenu: true }); this.regle('feu-fond', o.x, o.y, o.z, [o.id]); if (o.forme === 'bac') { this.w.getCollider(o.hc[o.hc.length - 1]).setEnabled(false); for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (!l.coupe && l.type === 'prise' && (l.na === o.num || l.nb === o.num)) this._couper(l, 'fonte'); } this._reveil(o); } };

  P._feuAutour = function (x, y, z, r, k) { for (var i = 0, L = this.objets.slice(); i < L.length; i++) { var o = L[i]; if (o.mort) continue; var d = this._distBoite(o, x, y, z); if (d < r) this._chauffe(o, 420 * k * (1 - .6 * d / r)); } if (y < r) this._nappeFeu(x, z, r); };
  P._givre = function (x, y, z, r, k, sauf) { for (var i = 0, L = this.objets.slice(); i < L.length; i++) { var o = L[i]; if (o.mort || o === sauf) continue; var d = this._distBoite(o, x, y, z); if (d < r) this._refroidir(o, .95 * k * (1 - .45 * d / r)); } if (y < r) this._nappeGel(x, z, r, k); };
  P._decharge = function (o, x, y, z, s) { // le courant entre par l'objet touché, par ses voisins, ou par la flaque
    this._ev('arc', x, y, z, 1, { id: o ? o.id : null, duree: s }); var L = this.objets, i, n = 0; for (i = 0; i < L.length; i++) { var a = L[i]; if (a.mort || a.projectile) continue; if ((a === o || this._distBoite(a, x, y, z) < .55) && (this._conducteur(a) || a.temoin || FC.matieres[a.matiere].explose || a.huile > .3 || (FC.matieres[a.matiere].mou && a.mouille < .2))) { a.courant = Math.max(a.courant, this._conducteur(a) ? s : .35); n++; } }
    if (y < .5) { var N = this.nappe; for (var dz = -2; dz <= 2; dz++) for (var dx = -2; dx <= 2; dx++) { var j = this._case(x + dx * .25, z + dz * .25); if (j >= 0 && ((N.eau[j] > .2 && N.gel[j] < .5) || N.huile[j] > .12)) { this.e.prises.push({ x: x + dx * .25, z: z + dz * .25, reste: s }); dz = dx = 9; } } } this.e.elec = 1; };

  /* ───────── nappe : ce qui est étalé sur la table ───────── */
  P._case = function (x, z) { var N = this.nappe, i = Math.floor((x - N.x0) / N.pas), k = Math.floor((z - N.z0) / N.pas); return i < 0 || k < 0 || i >= N.nx || k >= N.nz ? -1 : i + k * N.nx; };
  P._depose = function (c, x, z, q) { var N = this.nappe, j = this._case(x, z); if (j < 0) return; N.active = 1; N.version++;
    if (c === EAU) { if (N.gel[j] > .5) { N.eau[j] = Math.min(4, N.eau[j] + q * .5); return; } N.eau[j] += q; N.humide = 1; } else if (c === HUILE) { N.huile[j] += q; if (N.eau[j] > .2) this.regle('huile-flotte', x, 0, z, []); } else if (c === SABLE) { N.sable[j] += q; if (N.feu[j] > 0) { N.feu[j] = 0; this.regle('sable-etouffe', x, 0, z, []); } if (N.huile[j] > .05) { N.huile[j] = Math.max(0, N.huile[j] - .3); this.regle('sable-boit', x, 0, z, []); } }
    else if (c === MOUSSE) { N.mousse[j] += q; if (N.feu[j] > 0) { N.feu[j] = 0; this.regle('mousse-etouffe', x, 0, z, []); } } else if (c === SAVON) { N.savon[j] = Math.min(1, N.savon[j] + q); N.colle[j] = 0; } else if (c === COLLE) { N.colle[j] = Math.min(1, N.colle[j] + q); } };
  P._nappePose = function (nom, x, z, q, r) { var c = CODE[nom]; if (c === undefined || c > MOUSSE && c !== SAVON && c !== COLLE) return; var n = Math.max(1, Math.round(r * r * 50)), i, k = c === SAVON || c === COLLE ? q : q / n; for (i = 0; i < n; i++) { var a = i * 2.399, d = r * Math.sqrt((i + .5) / n); this._depose(c, x + Math.cos(a) * d, z + Math.sin(a) * d, k); } };
  P._parCases = function (x, z, r, f) { var N = this.nappe, i0 = Math.max(0, Math.floor((x - r - N.x0) / N.pas)), i1 = Math.min(N.nx - 1, Math.floor((x + r - N.x0) / N.pas)), k0 = Math.max(0, Math.floor((z - r - N.z0) / N.pas)), k1 = Math.min(N.nz - 1, Math.floor((z + r - N.z0) / N.pas)); for (var k = k0; k <= k1; k++) for (var i = i0; i <= i1; i++) { var dx = N.x0 + (i + .5) * N.pas - x, dz = N.z0 + (k + .5) * N.pas - z; if (dx * dx + dz * dz <= r * r) f.call(this, i + k * N.nx, N); } };
  P._nappeFeu = function (x, z, r) { this._parCases(x, z, r, function (j, N) { if (N.huile[j] > .1 && N.mousse[j] < .1) { if (!N.feu[j]) this.regle('feu-huile', x, 0, z, []); N.feu[j] = Math.max(N.feu[j], .5); N.active = 1; } if (N.gel[j] > 0) N.gel[j] = Math.max(0, N.gel[j] - .8); }); };
  P._gelCase = function (j, k) { if (j < 0) return; var N = this.nappe; if (N.feu[j] > 0) N.feu[j] = Math.max(0, N.feu[j] - k); if (N.eau[j] > .12) { var a = N.gel[j]; N.gel[j] = Math.min(1, a + k); N.active = 1; if (a < .5 && N.gel[j] >= .5) { N.version++; this.e.gele = 1; } } };
  P._nappeGel = function (x, z, r, k) { // le froid court dans toute la flaque voisine
    var n = 0; this._parCases(x, z, r, function (j, N) { if (N.eau[j] > .12) n++; this._gelCase(j, k); }); if (n) { this.e.frontGel = 3; this.regle('eau-gele', x, 0, z, []); this._ev('gel', x, .02, z, Math.min(1, n / 20), { flaque: true }); } };
  P._nappeSouffle = function (x, z, r) { this._parCases(x, z, r, function (j, N) { N.eau[j] *= .4; N.mousse[j] *= .2; N.sable[j] *= .5; N.active = 1; }); };

  P._etaler = function () { // tous les 2 pas
    var N = this.nappe; if (!N.active) return; var nx = N.nx, nz = N.nz, i, k, j, a, b, d, bouge = 0, hum = 0, bru = 0, E = N.eau, H = N.huile, S = N.sable, M = N.mousse, G = N.gel, F = N.feu, pair = (this.e.n >> 1) & 1;
    function coule(T, j, q, seuil, taux) { var x = T[j], y = T[q], e = x - y; if (e > seuil) { e = (e - seuil * .5) * taux; T[j] = x - e; T[q] = y + e; return e; } if (-e > seuil) { e = (-e - seuil * .5) * taux; T[q] = y - e; T[j] = x + e; return e; } return 0; }
    for (k = 0; k < nz; k++) for (i = 0; i < nx; i++) { j = i + k * nx; var bord = i === 0 || k === 0 || i === nx - 1 || k === nz - 1; a = E[j]; b = H[j];
      if (a > 0 || b > 0 || S[j] > 0 || M[j] > 0 || (i < nx - 1 && (E[j + 1] > 0 || H[j + 1] > 0 || S[j + 1] > 0 || M[j + 1] > 0)) || (k < nz - 1 && (E[j + nx] > 0 || H[j + nx] > 0 || S[j + nx] > 0 || M[j + nx] > 0))) {
        for (d = 0; d < 2; d++) { var q = d === (pair ? 0 : 1) ? j + 1 : j + nx; if (d === (pair ? 0 : 1) ? i === nx - 1 : k === nz - 1) continue; var g = G[j] > .5 || G[q] > .5;
          if (!g && (E[j] > .3 || E[q] > .3)) bouge += coule(E, j, q, .1, .22); if (H[j] > .3 || H[q] > .3) bouge += coule(H, j, q, .12, .1); if (S[j] > .1 || S[q] > .1) bouge += coule(S, j, q, .13, .2); if (M[j] > .02 || M[q] > .02) bouge += coule(M, j, q, .07, .16); }
        if (bord && !this.bords) { E[j] *= .9; H[j] *= .97; }
        if (M[j] > 0) M[j] = Math.max(0, M[j] - .00012 - M[j] * .0002); if (E[j] > .2 && G[j] < .5) hum = 1;
      }
      if (F[j] > 0) { bru = 1; if (H[j] <= .03 || M[j] > .12 || S[j] > .05) { F[j] = Math.max(0, F[j] - .06); } else { F[j] = Math.min(1, F[j] + .03); H[j] = Math.max(0, H[j] - .0022); G[j] = Math.max(0, G[j] - .02); if (F[j] > .55) { if (i > 0 && H[j - 1] > .08 && F[j - 1] <= 0) F[j - 1] = .06; if (i < nx - 1 && H[j + 1] > .08 && F[j + 1] <= 0) F[j + 1] = .06; if (k > 0 && H[j - nx] > .08 && F[j - nx] <= 0) F[j - nx] = .06; if (k < nz - 1 && H[j + nx] > .08 && F[j + nx] <= 0) F[j + nx] = .06; } } }
      if (G[j] > 0) { if (this.e.frontGel > 0 && G[j] > .6 && ((this.e.n + j) % 6 < 2)) { if (i > 0 && E[j - 1] > .15 && G[j - 1] < .6) this._gelCase(j - 1, .5); if (i < nx - 1 && E[j + 1] > .15 && G[j + 1] < .6) this._gelCase(j + 1, .5); if (k > 0 && E[j - nx] > .15 && G[j - nx] < .6) this._gelCase(j - nx, .5); if (k < nz - 1 && E[j + nx] > .15 && G[j + nx] < .6) this._gelCase(j + nx, .5); } if (E[j] < .05) G[j] = 0; else if (G[j] < 1) G[j] = Math.max(0, G[j] - (G[j] > .5 ? .0001 : .004)); } }
    if (this.e.frontGel > 0) this.e.frontGel -= DT * 2; N.humide = hum; N.brule = bru; this.e.coule = bouge; if (bouge > .02 || bru) N.version++;
    if (!bru && bouge < 1e-4 && !(this.e.frontGel > 0)) { d = 0; for (j = 0; j < M.length; j++) if (M[j] > 0) { d = 1; break; } if (!d) N.active = 0; }
  };

  /* ce que la nappe fait aux objets posés dessus, et l'inverse (10 fois par seconde) */
  P._pieds = function (dt) {
    var N = this.nappe, L = this.objets, i, a, b, mo = 0;
    for (i = 0; i < L.length; i++) { var o = L[i]; if (o.mort || o.dans) continue; var bas = o.y - o.ey; o.mousse = Math.max(0, o.mousse - dt * 2); if (bas > 1.3) continue; var m = FC.matieres[o.matiere];
      var na = Math.max(1, Math.min(4, Math.round(o.ex * 2 / .3))), nb = Math.max(1, Math.min(4, Math.round(o.ez * 2 / .3))), eau = 0, hu = 0, sa = 0, co = 0, ge = 0, fe = 0, n = 0, sous = 0; mo = 0;
      for (a = 0; a < na; a++) for (b = 0; b < nb; b++) { var j = this._case(o.x + ((a + .5) / na - .5) * o.ex * 1.9, o.z + ((b + .5) / nb - .5) * o.ez * 1.9); if (j < 0) continue; n++; mo += N.mousse[j]; if (N.feu[j] > .3) fe++; if (bas > .09) continue; sous += N.eau[j]; eau += N.gel[j] > .5 ? 0 : N.eau[j]; ge += N.gel[j] > .5 ? 1 : 0; hu += N.huile[j]; sa += N.savon[j]; co += N.colle[j];
        if (m.boit && N.eau[j] > .02 && N.gel[j] < .5 && o.mouille < 1) { var p = Math.min(N.eau[j], .5); N.eau[j] -= p; N.active = 1; N.version++; o.mouille = Math.min(1, o.mouille + p * .016 / Math.max(.15, o.vol)); if (o.mouille > .2) this.regle('eponge-boit', o.x, o.y, o.z, [o.id]); } }
      if (!n) continue; eau /= n; hu /= n; sa /= n; co /= n; ge /= n; mo /= n; fe /= n; var pieds0 = o.pieds || 0; o.pieds = sous / n; o.surGlace = ge;
      if (mo > .1 && bas < mo) { o.mousse = 1; o.savon = Math.min(1, o.savon + dt); if (o.colle > .05) this._decoller(o); if (o.feu > 0 && mo > .2) this._etouffer(o, .25, 'mousse-etouffe'); var bo = this.corps.get(o.num); if (bo && !o.fixe && !bo.isSleeping()) { var fr = Math.exp(-dt * 7 * borne((mo - bas) / Math.max(.2, o.ey * 2), 0, 1)), v = bo.linvel(), w = bo.angvel(); bo.setLinvel(V(v.x * fr, v.y > 0 ? v.y * fr : v.y * Math.min(1, fr + .2), v.z * fr), false); bo.setAngvel(V(w.x * fr, w.y * fr, w.z * fr), false); } }
      if (bas > .09) { if (fe && bas < 1) this._chauffe(o, 160 * dt * fe / n * (1 - bas * .7)); continue; }
      if (eau > .15 && m.absorbe > .3 && !m.boit && !o.etanche && o.mouille < 1) { var w0 = o.mouille; o.mouille = Math.min(1, o.mouille + dt * .16 * m.absorbe * Math.min(1, eau)); if (w0 < .5 && o.mouille >= .5) this._mouille(o); }
      else if (eau > .15 && o.mouille < .6) o.mouille = Math.min(.6, o.mouille + dt * .1);
      if (o.feu > 0 && eau > .85 && bas < .05 && o.hy < .32 && o.huile < .4) this._etouffer(o, .12, 'eau-eteint');
      if (hu > .15) { o.huile = Math.max(o.huile, Math.min(.6, hu)); } if (fe) { this._chauffe(o, 340 * dt * Math.min(1, fe * 2)); }
      if (o.feu > .3 && hu > .1) this._nappeFeu(o.x, o.z, Math.max(o.ex, o.ez) + .15); if (o.feu > .3 && ge) this._nappeFeu(o.x, o.z, o.ex + .1);
      var f = o.frott0; if (!o.fixe) { if (hu > .12 || o.huile > .3) { f *= .07; if (hu > .12 && Math.hypot(o.vx, o.vz) > .4) this.regle('huile-glisse', o.x, 0, o.z, [o.id]); } if (sa > .15 || o.savon > .4) f *= .15; if (ge > .3) f = Math.min(f, .05); if (co > .2) f = 1.6; this._friction(o, f);
        if (co > .3 && !this._lies(o.num, 0) && Math.hypot(o.vx, o.vy, o.vz) < 2) this._coller(o, null, o.x, .01, o.z); if (ge > .35 && pieds0 > .12 && !o.surGlace0 && Math.hypot(o.vx, o.vz) < .6 && !o.projectile && !this._lies(o.num, 0)) this._coller(o, null, o.x, .01, o.z, 'prise'); }
      o.surGlace0 = ge > .35 ? 1 : 0;
    }
    this.e.gele = 0;
    for (i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (l.coupe || l.type !== 'prise' || l.nb) continue; var ob = this.parNum.get(l.na), c = this._case(l.ax, l.az); if (ob && ob.surGlace !== undefined && ob.surGlace < .15 && (c < 0 || N.gel[c] < .3)) this._couper(l, 'fonte'); }
  };

  /* ───────── chaleur (10 fois par seconde) ───────── */
  P._chaleur = function (dt) {
    var L = this.objets, i, k, o, S = [], N = this.nappe;
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue; if (o.projectile && o.chaleurReste !== undefined && o.feu > 0) { o.chaleurReste -= dt; if (o.chaleurReste <= 0) { o.feu = 0; o.temp = 60; o.brulera = 0; o.soleil = 0; this._ev('eteint', o.x, o.y, o.z, .3, { id: o.id }); } } if (o.feu <= .12 && o.temp > 90 && o.matiere === 'metal' && o.role !== 'resistance' && !o.projectile) o.plaque = 1; else if (o.plaque) o.plaque = 0;
      if (o.feu > .12 || o.plaque || o.soleil || (o.role === 'resistance' && o.marche > .5)) S.push(o); }
    for (i = 0; i < S.length; i++) { var s = S[i], pu = s.plaque ? Math.min(1, (s.temp - 60) / 260) : s.soleil ? 1.3 : s.role === 'bougie' ? .42 : s.role === 'resistance' ? .8 : s.feu * (s.projectile ? .8 : .55 + Math.min(.6, s.vol)), haut = s.plaque ? .12 : s.soleil ? 1.8 : s.role === 'bougie' ? .75 : .5 + 1.15 * pu, cote = s.plaque ? .05 : s.soleil ? s.soleil : s.role === 'bougie' ? .1 : .14 + .22 * pu, vx = s.ventx || 0, vz = s.ventz || 0;
      for (k = 0; k < L.length; k++) { o = L[k]; if (o === s || o.mort || o.dans) continue; if (o.temp > 850 || (o.fixe && !FC.matieres[o.matiere].brule && !FC.matieres[o.matiere].fond && !o.contenu && o.matiere !== 'metal')) continue; if (s.plaque && s.temp < o.temp + 15) continue; var co = FC.matieres[o.matiere].fond ? cote * 2.2 : cote;
        var gx = Math.max(0, Math.abs(o.x - s.x - vx * .5) - o.ex - s.ex - Math.abs(vx) * .5), gz = Math.max(0, Math.abs(o.z - s.z - vz * .5) - o.ez - s.ez - Math.abs(vz) * .5), gh = (o.y - o.ey) - (s.y + s.ey), gb = (s.y - s.ey) - (o.y + o.ey), g = Math.hypot(gx, gz), q;
        if (g > co || gh > haut || gb > (s.soleil || .12)) continue; q = (1 - g / (co + .001)) * (gh > 0 ? 1 - .75 * gh / haut : 1); if (q <= .02) continue; if (!s.plaque && gh > .1 && this._obstacle(s.x, s.y + s.ey + .02, s.z, o.x, o.y - o.ey + .02, o.z, o, s)) continue;
        var m = FC.matieres[o.matiere], q2 = 230 * pu * q * dt / (.5 + Math.min(2.2, o.vol) * .8 + (o.contenu && o.contenu.eau ? 1.2 * o.niveau : 0)); if (o.matiere === 'metal') q2 *= .7; this._chauffe(o, q2); if (o.mort) continue; o.pres = 1; if (s.plaque && q > .3) this.regle('metal-chaud', o.x, o.y, o.z, [s.id, o.id]); if (m.leger && o.masse < .6 && gh > -.2 && !o.fixe) { var b = this.corps.get(o.num); b.applyImpulse(V(0, o.masse * 9.81 * dt * 1.25, 0), true); this.regle('grand-air', o.x, o.y, o.z, [o.id]); }
      }
      if (s.feu > .3) for (k = 0; k < this.liens.length; k++) { var l = this.liens[k]; if (l.coupe) continue; if (l.type === 'meche') { if (!l.allume && (l.na === s.num || this._distSeg(l.ax, l.ay, l.az, l.ax, l.ay, l.az, s.x, s.y, s.z) < s.ex + .3)) { l.allume = 1; this.regle('feu-meche', l.ax, l.ay, l.az, [l.id]); } continue; } if (l.matiere !== 'corde' || l.incoupable) continue;
          var y1 = s.y + s.ey + haut * .45; if (this._distCorde(l, s.x, s.y + s.ey * .5, s.z) < Math.max(.12, Math.min(s.ex, s.ez)) + .14 || this._distCorde(l, s.x, y1, s.z) < .28 || ((l.na === s.num || l.nb === s.num) && s.feu > .6 && s.role !== 'foyer')) { l.feu += dt * (l.mouille > .3 ? .2 : .75) * (s.role === 'bougie' ? .7 : 1); if (l.feu >= 1) { this.regle('feu-corde', l.ax, l.ay, l.az, [l.id]); this._couper(l, 'feu'); } } } }
    // chaque objet vit sa température
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue; var ma = FC.matieres[o.matiere];
      if (o.feu > 0) { if (o.role !== 'bougie') o.feu = Math.min(1, o.feu + dt * .3 * (o.huile > .3 ? 2 : 1)); o.temp = Math.max(o.temp, 300 + 350 * o.feu); if (o.mouille > 0) o.mouille = Math.max(0, o.mouille - dt * .1);
        if (o.combustible !== Infinity && ma.brule && !o.projectile) { var du = ma.brule.dure * borne(Math.sqrt(o.vol / .4), .45, 1.7); o.brulera -= dt / du * (.4 + .6 * o.feu); o.noir = Math.min(1, 1 - o.brulera); if (o.brulera <= 0) { this._consumer(o); continue; } } if (o.huile > 0) o.huile = Math.max(0, o.huile - dt * .06); }
      else { o.temp += ((o.froidure || 20) - o.temp) * dt * (o.gele > 0 ? .012 : o.airChaud ? .32 : .16); if (o.gele > 0 && o.temp > -2) { o.gele = Math.max(0, o.gele - dt * .06); if (!o.gele) this._ev('degel', o.x, o.y, o.z, .3, { id: o.id }); } }
      if (ma.fond && o.temp > ma.fond.a && !(o.matiere === 'glace' || o.matiere === 'neige' ? !o.pres && o.temp < 19 : false)) this._fondre(o, ma, dt); if ((o.matiere === 'glace' || o.matiere === 'neige') && !o.pres && o.feu <= 0) o.temp = Math.min(o.temp, o.projectile ? 8 : -3); 
      if (o.glace && o.gele < .3) this._degeler(o);
      if (o.contenu && o.contenu.eau > .02 && !o.glace) this._bouillir(o, dt); else if (o.pression > 0) o.pression = Math.max(0, o.pression - dt);
      if (o.role === 'chaudiere' && o.pression > .5) this._ajoutJet(o, dt); if (ma.mou || ma.boit) this._tenue(o, ma, dt); if (o.pres) o.pres = 0; }
    // la nappe en feu réchauffe, et rallume les mèches
    if (N.brule && this._hasard() < .9) { for (k = 0; k < 6; k++) { var j = Math.floor(this._hasard() * N.feu.length); if (N.feu[j] > .4) this._goutte(FLAMME, N.x0 + (j % N.nx + .5) * N.pas, .08, N.z0 + (Math.floor(j / N.nx) + .5) * N.pas, 0, this._ha(.6, 1.6), 0); } }
    for (i = 0; i < this.liens.length; i++) { var c = this.liens[i]; if (c.type === 'meche' && c.allume && !c.coupe) { c.progres += dt / (c.duree || 2); if (c.progres >= 1) { c.coupe = true; var cb = this.parNum.get(c.nb); if (cb && !cb.mort && cb.mouille < .4) { this._chauffe(cb, 600); if (!cb.mort && cb.meche < 0 && cb.feu <= 0) this._allumer(cb); } } } }
  };
  P._consumer = function (o) { this._ev('consume', o.x, o.y, o.z, .7, { id: o.id, quoi: o.type, matiere: o.matiere, taille: o.taille.slice() }); this._vider(o); this._retirer(o, 'brule'); };
  P._fondre = function (o, ma, dt) { if (o.fixe && o.role === 'bougie') return; var v = dt / (ma.fond.dure * borne(Math.sqrt(o.vol / .4), .3, 1.8)) * borne((o.temp - ma.fond.a) / 60, .15, 1.6); if (o.role === 'bougie') return; var a = o.fond; o.fond -= v; this.regle('feu-fond', o.x, o.y, o.z, [o.id]);
    if (ma.fond.en && this._hasard() < v * (30 + o.vol * 60)) this._goutte(CODE[ma.fond.en], o.x + this._ha(-o.ex, o.ex), Math.max(.05, o.y - o.ey * .5), o.z + this._ha(-o.ez, o.ez), 0, 0, 0);
    if (o.fond <= .42) { this._ev('fonte', o.x, o.y, o.z, .6, { id: o.id, matiere: o.matiere }); if (ma.fond.en) this._nappePose(ma.fond.en, o.x, o.z, 4 * Math.min(1, o.vol * 1.5), .4); this._vider(o); this._retirer(o, 'fondu'); return; }
    if (Math.floor(a * 24) !== Math.floor(o.fond * 24)) this._redimensionner(o, .35 + .65 * o.fond, o.fond, .35 + .65 * o.fond); };
  P._bouillir = function (o, dt) {
    if (o.gele > 0) { if (o.temp > 0) o.gele = Math.max(0, o.gele - dt * .1); return; } if (o.temp > 92) { o.pression = Math.min(1, o.pression + dt * .7); this.regle(o.role === 'chaudiere' ? 'feu-vapeur' : 'eau-vapeur', o.x, o.y, o.z, [o.id]); var d = dt * (o.role === 'chaudiere' ? .012 : .02); o.contenu.eau = Math.max(0, o.contenu.eau - d); o.niveau = Math.max(0, o.niveau - d); this._poids(o); if (o.role !== 'chaudiere' && this._hasard() < .8) this._goutte(VAPEUR, o.x + this._ha(-o.hx, o.hx) * .7, o.y + o.hy, o.z + this._ha(-o.hz, o.hz) * .7, 0, 1.3, 0); } else o.pression = Math.max(0, o.pression - dt * .5); };
  P._ajoutJet = function (o, dt) { var b = o.bec || [0, .5, 0], p = O.versMonde(o, b[0] * o.taille[0], b[1] * o.taille[1], b[2] * o.taille[2]).slice(), l = Math.hypot(b[0], b[1], b[2]) || 1, d = O.tourne(o, b[0] / l, b[1] / l, b[2] / l).slice(); this._ajoutVent({ genre: 'jet', x: p[0], y: p[1], z: p[2], dx: d[0], dy: d[1], dz: d[2], force: 13 * o.pression, portee: 3, rayon: .5, reste: dt * 1.6, de: o.id, cle: 'jet' + o.num, fait: 1 }); for (var i = 0; i < 2; i++) this._goutte(VAPEUR, p[0], p[1], p[2], d[0] * 5 + this._ha(-.5, .5), d[1] * 5 + this._ha(-.3, .7), d[2] * 5 + this._ha(-.5, .5)); if (this.e.n % 60 < 6) this._ev('vapeur', p[0], p[1], p[2], o.pression, { id: o.id }); };
  /* carton, papier, gâteau : la tenue s'en va avec l'eau ; l'éponge gonfle */
  P._tenue = function (o, m, dt) {
    if (m.boit) { var g = o.mouille * .55; if (Math.abs(g - o.gonfle) > .035) { o.gonfle = g; this._redimensionner(o, 1 + g * .7, 1 + g, 1 + g * .7); this._ev('gonfle', o.x, o.y, o.z, g, { id: o.id }); } return; }
    var fuite = (o.mouille - .3) / .5 * (o.gele > .4 ? 0 : 1) * m.mou; if (fuite <= 0 || o.affaisse >= .8 || o.debris) return; var charge = borne(o.repos / (o.masse * .1635 + .02) - 1.05, 0, 6), a = o.affaisse; o.affaisse = Math.min(.8, o.affaisse + dt * Math.min(1, fuite) * (.12 + .09 * charge) * (1.05 - o.affaisse));
    if (!o.penche.x && !o.penche.z) { var an = this._ha(0, 6.283); o.penche.x = Math.cos(an) * .5; o.penche.z = Math.sin(an) * .5; }
    if (Math.floor(a * 40) !== Math.floor(o.affaisse * 40)) { this.regle('eau-carton', o.x, o.y, o.z, [o.id]); this._redimensionner(o, 1 + .16 * o.affaisse, 1 - .92 * o.affaisse, 1 + .16 * o.affaisse); if (a < .3 && o.affaisse >= .3) this._ev('affaisse', o.x, o.y, o.z, .7, { id: o.id }); // le mou penche : ce qui est dessus glisse d'un côté
      var b = this.corps.get(o.num); if (b && !o.fixe && b.isDynamic()) b.applyTorqueImpulse(V(o.penche.z * o.masse * .02, 0, -o.penche.x * o.masse * .02), true); } };

  /* ───────── contenus : fuites, débordements, flotteurs (chaque pas) ───────── */
  P._vider = function (o) { if (!o.contenu || o.niveau <= .01) return; if (o.glace) { o.contenu = {}; return; } for (var s in o.contenu) { var n = Math.round((o.litres || 40) * o.contenu[s]); if (n > 0) this._gerbe(s, o.x, o.y, o.z, n, 1.6, o.hx * .85, o.hy * .7, o.hz * .85, o.vx * .5, .2, o.vz * .5); } o.contenu = {}; o.niveau = 0; };
  P._contenus = function () {
    for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.mort || !o.contenu || o.niveau <= .005 || o.glace) continue; var s, q, H = o.hy * 2 - (o.paroi || 0), haut = 1 - 2 * (o.qx * o.qx + o.qz * o.qz);
      if (o.fuite) { var sab = o.contenu.sable > 0, surf = sab ? 1 : (-o.hy + (o.paroi || 0) + o.niveau * H) - o.fuite.y; if (!sab && o.forme !== 'bac' && o.niveau > 0) surf = Math.max(surf, .02); if (surf > 0) { var d = (sab ? 14 : 20 * Math.sqrt(surf + .02)) * (.5 + o.fele) * DT; o.fuiteReste = (o.fuiteReste || 0) + d; while (o.fuiteReste >= 1) { o.fuiteReste--; for (s in o.contenu) if (o.contenu[s] > .001) break; var p = O.versMonde(o, o.fuite.x * 1.03, o.fuite.y, o.fuite.z * 1.03).slice(), n = O.tourne(o, o.fuite.nx, 0, o.fuite.nz).slice(), v = sab ? .5 : 1.2 + 3 * Math.sqrt(Math.max(0, surf)); this._goutte(CODE[s], p[0] + n[0] * .06, p[1], p[2] + n[2] * .06, n[0] * v + this._ha(-.15, .15) + o.vx, n[1] * v + this._ha(-.1, .1), n[2] * v + this._ha(-.15, .15) + o.vz); q = 1 / (o.litres || 40); o.contenu[s] = Math.max(0, o.contenu[s] - q); o.niveau = Math.max(0, o.niveau - q); this._poids(o); } } }
      if (o.perce && haut > .3) { o.fuiteReste = (o.fuiteReste || 0) + o.perce * DT; while (o.fuiteReste >= 1 && o.niveau > .001) { o.fuiteReste--; for (s in o.contenu) if (o.contenu[s] > .001) break; var pb = O.versMonde(o, this._ha(-.3, .3) * o.hx, -o.hy - .03, this._ha(-.3, .3) * o.hz).slice(); this._goutte(CODE[s], pb[0], pb[1], pb[2], o.vx, -.6, o.vz); q = 1 / (o.litres || 40); o.contenu[s] = Math.max(0, o.contenu[s] - q); o.niveau = Math.max(0, o.niveau - q); } this._poids(o); }
      if (o.forme === 'bac' && !o.fixe && haut < .995) { var tan = Math.sqrt(Math.max(0, 1 - haut * haut)) / Math.max(.05, haut), dep = haut <= .1 ? 1 : (o.niveau * H + tan * o.hx * .9 - H) / H; if (dep > 0 && o.niveau > .01) { o.fuiteReste = (o.fuiteReste || 0) + Math.min(4, 1 + dep * 6) * (o.litres || 40) / 60 * .7; var up = O.tourne(o, 0, 1, 0).slice(), hl = Math.hypot(up[0], up[2]) || 1; while (o.fuiteReste >= 1 && o.niveau > .001) { o.fuiteReste--; for (s in o.contenu) if (o.contenu[s] > .001) break; var bx = o.x + up[0] / hl * o.hx * .95 + up[0] * o.hy, by = o.y + up[1] * o.hy - (1 - Math.max(0, haut)) * o.hx * .6, bz = o.z + up[2] / hl * o.hz * .95 + up[2] * o.hy; this._goutte(CODE[s], bx + this._ha(-.12, .12), Math.max(.05, by), bz + this._ha(-.12, .12), up[0] * 1.6 + o.vx, .2, up[2] * 1.6 + o.vz); q = 1 / (o.litres || 40); o.contenu[s] = Math.max(0, o.contenu[s] - q); o.niveau = Math.max(0, o.niveau - q); } this._poids(o); } } }
  };
  P._flotter = function () { // dans une cuve : poussée, frein, et l'humeur du poisson
    for (var i = 0; i < this.objets.length; i++) { var c = this.objets[i]; if (c.mort || c.forme !== 'bac') continue; var e = c.paroi || .06, H = c.hy * 2 - e, surf = -c.hy + e + c.niveau * H, eau = c.contenu ? (c.contenu.eau || 0) + (c.contenu.savon || 0) + (c.contenu.huile || 0) : 0;
      for (var k = 0; k < this.objets.length; k++) { var o = this.objets[k]; if (o === c || o.mort || o.fixe || o.vol > c.vol) continue; if (Math.abs(o.x - c.x) > c.ex || Math.abs(o.z - c.z) > c.ez || Math.abs(o.y - c.y) > c.ey + .1) { if (o.dans === c.num) o.dans = 0; continue; }
        var p = O.local(c, o.x, o.y, o.z), px = p[0], py = p[1], pz = p[2]; if (Math.abs(px) > c.hx - e * .5 || Math.abs(pz) > c.hz - e * .5 || py < -c.hy || py > c.hy + .05) { if (o.dans === c.num) o.dans = 0; continue; } o.dans = c.num;
        if (eau < .04 || c.glace) continue; var sub = borne((surf - (py - o.hy)) / (o.hy * 2), 0, 1); if (sub <= 0) continue; if (o.nage && sub > .3) { this._nage(o, c, surf, px, py, pz); continue; }
        var b = this.corps.get(o.num); if (b.isSleeping()) continue; var m = FC.matieres[o.matiere], fl = o.flotte || m.flotte, F = o.masse * 9.81 * fl * sub * DT; b.applyImpulse(V(-o.vx * o.masse * .05 * sub, F - o.vy * o.masse * .07 * sub, -o.vz * o.masse * .05 * sub), true); b.applyTorqueImpulse(V(-o.wx * o.masse * .004, -o.wy * o.masse * .004, -o.wz * o.masse * .004), true); if (this.e.n % 6 === 0) { if (!o.mouille || o.mouille < .6) this._mouiller(o, .06, o.x, o.y, o.z); if (o.feu > 0) this._eteindre(o, 'eau-eteint'); } if (fl > 1 && this.e.t > .5 && (o.projectile || sub < .98)) this.regle('flotte', o.x, o.y, o.z, [o.id]); } }
  };
  P._nage = function (o, c, surf, px, py, pz) { var t = this.e.t * .7 + o.num, R1 = c.hx * .55, cx = Math.cos(t) * R1, cz = Math.sin(t) * (c.hz * .4), cy = Math.min(surf - o.hy - .05, -c.hy + (surf + c.hy) * .5 + Math.sin(t * 1.7) * .08), v = O.tourne(c, (cx - px) * 1.6, (cy - py) * 1.6, (cz - pz) * 1.6), b = this.corps.get(o.num), k = .08; b.applyImpulse(V((v[0] - o.vx) * o.masse * k, (v[1] - o.vy) * o.masse * k + o.masse * 9.81 * DT, (v[2] - o.vz) * o.masse * k), true); var a = Math.atan2(-o.vz, o.vx) , yaw = 2 * Math.atan2(o.qy, o.qw), da = a - yaw; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; var up = O.tourne(o, 0, 1, 0); b.setAngvel(V(-up[2] * 6, borne(da * 4, -5, 5), up[0] * 6), true); };

  /* ───────── vent (chaque pas) ───────── */
  P._ajoutVent = function (v) { if (v.cle) for (var i = 0; i < this.vents.length; i++) if (this.vents[i].cle === v.cle) { this.vents[i] = v; return; } if (this.vents.length < 14) this.vents.push(v); };
  var _w = [0, 0, 0];
  P._souffleEn = function (v, x, y, z) {
    var dx = x - v.x, dy = y - v.y, dz = z - v.z, s, r, f;
    if (v.genre === 'tourbillon') { r = Math.hypot(dx, dz); if (r > v.rayon || dy < -.3 || dy > v.portee) return null; f = v.force * (1 - .5 * r / v.rayon); var q = r > .05 ? 1 / r : 0; _w[0] = (-dz * q * .8 - dx * q * .35) * f; _w[1] = f * .75; _w[2] = (dx * q * .8 - dz * q * .35) * f; return _w; }
    if (v.genre === 'souffle') { r = Math.hypot(dx, dy, dz); if (r > v.rayon) return null; f = v.force * (1 - r / v.rayon) / (r || 1); _w[0] = dx * f; _w[1] = dy * f; _w[2] = dz * f; return _w; }
    s = dx * v.dx + dy * v.dy + dz * v.dz; if (s < -.15 || s > v.portee) return null; var ex = dx - s * v.dx, ey = dy - s * v.dy, ez = dz - s * v.dz; r = Math.hypot(ex, ey, ez); if (r > v.rayon * (1 + .22 * s)) return null; f = v.force * (1 - .75 * s / v.portee); _w[0] = v.dx * f; _w[1] = v.dy * f; _w[2] = v.dz * f; return _w;
  };
  P._venter = function () {
    var i, k, v, o, L = this.objets, cinq = this.e.n % 6 === 0; if (cinq) for (k = 0; k < L.length; k++) { L[k].ventx = 0; L[k].ventz = 0; }
    for (i = this.vents.length - 1; i >= 0; i--) { v = this.vents[i]; if (v.reste !== undefined) { v.reste -= DT; if (v.reste <= 0) { this.vents.splice(i, 1); continue; } }
      if (v.genre === 'souffle') continue;
      if (v.elan) { for (k = 0; k < L.length; k++) { o = L[k]; if (o.mort) continue; var u = borne((o.x - v.x) * v.dx + (o.y - v.y) * v.dy + (o.z - v.z) * v.dz, 0, v.portee), X = borne(v.x + v.dx * u, o.x - o.ex, o.x + o.ex), Y = borne(v.y + v.dy * u, o.y - o.ey, o.y + o.ey), Z = borne(v.z + v.dz * u, o.z - o.ez, o.z + o.ez), s1 = (X - v.x) * v.dx + (Y - v.y) * v.dy + (Z - v.z) * v.dz, r1 = Math.hypot(X - v.x - s1 * v.dx, Y - v.y - s1 * v.dy, Z - v.z - s1 * v.dz); if (s1 < -.4 || s1 > v.portee || r1 > v.rayon) continue; var ob1 = this._obstacle(v.x, v.y, v.z, X, Y, Z, o, null, 5); if (ob1 && Math.hypot(X - v.x, Y - v.y, Z - v.z) > .4) continue;
          if (cinq) { o.ventx = v.dx; o.ventz = v.dz; if (o.feu > 0) { if (o.role === 'bougie' || o.feu < .35) this._eteindre(o, 'vent-bougie'); else if (o.role !== 'foyer') o.feu = Math.min(1, o.feu + .1); } if (v.chaud) { o.pres = 1; this._chauffe(o, 34 * (1 - .5 * s1 / v.portee)); } }
          if (o.fixe) continue; var bb = this.corps.get(o.num); if (!bb || !bb.isDynamic()) continue; var AA = Math.min(1, (Math.abs(v.dx) * o.ey * o.ez + Math.abs(v.dy) * o.ex * o.ez + Math.abs(v.dz) * o.ex * o.ey) * 4 / .45), JJ = v.elan * DT / v.dure * AA * (1 - .4 * s1 / v.portee), vd = o.vx * v.dx + o.vy * v.dy + o.vz * v.dz; JJ = Math.min(JJ, Math.max(0, v.force - vd) * o.masse * .35); if (JJ <= 0) continue; bb.applyImpulse(V(v.dx * JJ, v.dy * JJ, v.dz * JJ), true); this.regle('vent-pousse', o.x, o.y, o.z, [o.id]); }
        continue; }
      for (k = 0; k < L.length; k++) { o = L[k]; if (o.mort || o.id === v.de) continue; var R1 = v.rayon + v.portee * .25 + 1; if (Math.abs(o.x - v.x) > v.portee + o.ex + 1 || Math.abs(o.z - v.z) > v.portee + o.ez + 1 || Math.abs(o.y - v.y) > v.portee + o.ey + R1) continue;
        // le souffle passe-t-il ? (un mur l'arrête)
        var t = borne((o.x - v.x) * v.dx + (o.y - v.y) * v.dy + (o.z - v.z) * v.dz, 0, v.portee), qx = borne(v.x + v.dx * t, o.x - o.ex, o.x + o.ex), qy = borne(v.y + v.dy * t, o.y - o.ey, o.y + o.ey), qz = borne(v.z + v.dz * t, o.z - o.ez, o.z + o.ez), w = v.genre === 'tourbillon' ? this._souffleEn(v, o.x, o.y, o.z) : this._souffleEn(v, qx, qy, qz); if (!w) continue; var wx = w[0], wy = w[1], wz = w[2];
        if (v.genre !== 'tourbillon') { var ob = this._obstacle(v.x + v.dx * .2, v.y + v.dy * .2, v.z + v.dz * .2, qx, qy, qz, o, this.parId.get(v.de), 5); if (ob) continue; }
        var f = Math.hypot(wx, wy, wz); if (cinq) { o.ventx = Math.max(-1, Math.min(1, wx * .08)); o.ventz = Math.max(-1, Math.min(1, wz * .08)); if (o.feu > 0 && f > 2.5) { if (o.role === 'bougie' || (o.feu < .35 && o.role !== 'foyer')) this._eteindre(o, 'vent-bougie'); else { o.feu = Math.min(1, o.feu + .06); this.regle('vent-attise', o.x, o.y, o.z, [o.id]); } } }
        if (o.fixe) continue; var b = this.corps.get(o.num); if (!b || !b.isDynamic()) continue; var A = Math.min(1.8, Math.abs(v.dx) * o.ey * o.ez * 4 + Math.abs(v.dy) * o.ex * o.ez * 4 + Math.abs(v.dz) * o.ex * o.ey * 4), rx = wx - o.vx, ry = wy - o.vy, rz = wz - o.vz, rl = Math.hypot(rx, ry, rz), F = .55 * A * rl; F = Math.min(F, o.masse / DT * .5); if (F * rl < o.masse * .8 && b.isSleeping()) continue;
        if (o.role === 'moulin' || o.role === 'engrenage') b.applyImpulseAtPoint(V(rx * F * DT, ry * F * DT, rz * F * DT), V(qx + (v.dy ? 0 : 0), qy, qz), true); else b.applyImpulse(V(rx * F * DT, ry * F * DT, rz * F * DT), true);
        if (F * rl > o.masse * 3) this.regle(v.genre === 'jet' ? 'vapeur-pousse' : 'vent-pousse', o.x, o.y, o.z, [o.id]); }
    }
  };

  /* ───────── aimants (chaque pas) ───────── */
  P._aimanter = function () {
    var L = this.objets, i, k; for (i = 0; i < L.length; i++) { var a = L[i]; if (a.mort) continue; var F = a.aimantMun || (a.role === 'aimant' && a.marche > .5 ? a.force : 0); if (!F) continue; if (a.aimantMun && !a.touches) F *= 2.2; if (a.gele > .9 && a.projectile) continue; var po = a.portee || 2.5, ba = this.corps.get(a.num);
      for (k = 0; k < L.length; k++) { var o = L[k]; if (o === a || o.mort || !FC.matieres[o.matiere].aimante || o.aimante === 0 || (o.projectile && a.piece === o.piece)) continue; if (o.fixe && a.fixe) continue; var d = this._distBoite(o, a.x, a.y, a.z) - Math.min(a.hx, a.hy, a.hz); if (d > po) continue; d = Math.max(0, d); var u = 1 - d / po, f = F * (u * u * .75 + (d < .12 ? .25 : 0)), v = O.local(o, a.x, a.y, a.z), w = O.versMonde(o, borne(v[0], -o.hx, o.hx), borne(v[1], -o.hy, o.hy), borne(v[2], -o.hz, o.hz)), dx = a.x - w[0], dy = a.y - w[1], dz = a.z - w[2], l = Math.hypot(dx, dy, dz) || 1; if (l < .05) continue;
        var bo = this.corps.get(o.num); if (!o.fixe && bo.isDynamic()) { var fm = Math.min(f, o.masse * 70), J = fm * DT; if (fm > o.masse * 1.5) { bo.applyImpulse(V(dx / l * J, dy / l * J, dz / l * J), true); if (d > .2) this.regle('aimant-attire', o.x, o.y, o.z, [o.id, a.id]); if (d < .15 && !o.aimanteA) { o.aimanteA = 1; this._ev('aimant', w[0], w[1], w[2], .6, { id: o.id, autre: a.id }); } } }
        if (!a.fixe && ba.isDynamic()) { var g = Math.min(f, a.masse * 60) * DT; ba.applyImpulse(V(-dx / l * g, -dy / l * g, -dz / l * g), true); } } } };

  /* ───────── courant (10 fois par seconde) ───────── */
  P._conducteur = function (o) { var m = FC.matieres[o.matiere]; if (o.role === 'bouton' || o.role === 'levier') return o.ferme ? 1 : 0; return (m.conduit >= 1 || o.conduitQuandMeme) ? 1 : (o.mouille > .5 && o.gele < .5) ? .5 : 0; };
  P._courant = function (dt) {
    var L = this.objets, i, k, j, o, N = this.nappe, src = [], actif = false, prises = this.e.prises; this.arcs.length = 0;
    for (i = prises.length - 1; i >= 0; i--) { prises[i].reste -= dt; if (prises[i].reste <= 0) prises.splice(i, 1); }
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue; if (o.courant > 0) o.courant -= dt; if (o.courant > 0 || (o.role === 'source' && o.marche > .3) || (o.role === 'bobine' && o.veut && !o.commande && o.marche > .3) || (o.role === 'moulin' && o.marche > .5) || (o.courantMun && o.effetFait && o.aimantMun)) src.push(o); }
    if (!src.length && !prises.length) { if (this.e.elec) { this.e.elec = 0; N.charge.fill(0); N.version++; for (i = 0; i < L.length; i++) if (L[i].charge) L[i].charge = 0; } return; }
    this.e.elec = 1; N.charge.fill(0); for (i = 0; i < L.length; i++) { L[i]._vu = 0; }
    var file = [], self = this, fil = this.liens; function met(a, de, f) { if (a._vu || a.mort) return; a._vu = 1; file.push({ o: a }); if (de) self.arcs.push({ x: de.x, y: de.y, z: de.z, x2: a.x, y2: a.y, z2: a.z, de: de.id || 'flaque', vers: a.id, force: f || .6 }); }
    function flaque(j0, x, z) { if (j0 < 0 || N.charge[j0] > 0 || N.eau[j0] <= .2 || N.gel[j0] > .5) return false; var pile = [j0], nx = N.nx, nz = N.nz; N.charge[j0] = 1; while (pile.length) { var c = pile.pop(), a = c % nx, b = (c - a) / nx, V4 = [a > 0 ? c - 1 : -1, a < nx - 1 ? c + 1 : -1, b > 0 ? c - nx : -1, b < nz - 1 ? c + nx : -1]; for (var q = 0; q < 4; q++) { var d = V4[q]; if (d >= 0 && N.charge[d] <= 0 && N.eau[d] > .2 && N.gel[d] < .5) { N.charge[d] = 1; pile.push(d); } } } file.push({ f: 1, x: x, y: .02, z: z, id: 'flaque' }); return true; }
    for (i = 0; i < src.length; i++) met(src[i], null); for (i = 0; i < prises.length; i++) flaque(this._case(prises[i].x, prises[i].z), prises[i].x, prises[i].z);
    for (k = 0; k < file.length; k++) { var c = file[k];
      if (c.f) { for (i = 0; i < L.length; i++) { o = L[i]; if (o._vu || o.mort || o.y - o.ey > .12) continue; var ok = false; for (j = 0; j < 5 && !ok; j++) { var q = this._case(o.x + (j === 1 ? o.ex * .8 : j === 2 ? -o.ex * .8 : 0), o.z + (j === 3 ? o.ez * .8 : j === 4 ? -o.ez * .8 : 0)); if (q >= 0 && N.charge[q] > 0) ok = true; } if (ok) { this.regle('eau-conduit', o.x, 0, o.z, [o.id]); if (this._conducteur(o)) met(o, { x: o.x, y: .02, z: o.z, id: 'flaque' }, .5); else this._secousse(o); } } continue; }
      var a = c.o; a.charge = 1; if (a.y - a.ey < .12 && N.humide) for (j = 0; j < 5; j++) { var xx = a.x + (j === 1 ? a.ex * .8 : j === 2 ? -a.ex * .8 : 0), zz = a.z + (j === 3 ? a.ez * .8 : j === 4 ? -a.ez * .8 : 0); if (flaque(this._case(xx, zz), xx, zz)) break; }
      for (i = 0; i < fil.length; i++) { var l = fil[i]; if (l.coupe || (l.type !== 'fil' && l.type !== 'colle' && l.type !== 'soudure' && l.type !== 'charniere')) continue; var au = l.na === a.num ? this.parNum.get(l.nb) : l.nb === a.num ? this.parNum.get(l.na) : null; if (au && !au._vu && !au.mort && (l.type === 'fil' ? true : this._conducteur(au))) { if (l.type === 'fil' && !this._conducteur(au)) { if (au.role !== 'bouton' && au.role !== 'levier') met(au, null); } else met(au, l.type === 'fil' ? null : a, .4); } }
      var tesla = a.role === 'bobine' && a.marche > .3 ? a.portee : 0; for (i = 0; i < L.length; i++) { o = L[i]; if (o._vu || o.mort || o === a) continue; var gx = Math.abs(o.x - a.x) - o.ex - a.ex, gy = Math.abs(o.y - a.y) - o.ey - a.ey, gz = Math.abs(o.z - a.z) - o.ez - a.ez, T = tesla || .07; if (gx > T || gy > T || gz > T) continue; var dist = Math.hypot(Math.max(0, gx), Math.max(0, gy), Math.max(0, gz)); if (dist > T) continue; if (!tesla && this._distBoite(o, a.x, a.y, a.z) > Math.max(a.hx, a.hy, a.hz) * 1.25 + .07 && this._distBoite(a, o.x, o.y, o.z) > Math.max(o.hx, o.hy, o.hz) * 1.25 + .07) continue;
        if (this._conducteur(o)) { this.regle('courant-metal', o.x, o.y, o.z, [o.id]); met(o, a, tesla ? 1 : .5); } else this._secousse(o); } }
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue; if (o._vu) { if (!o.projectile) this._secousse(o); } else o.charge = Math.max(0, o.charge - dt * 4); o._vu = 0; }
    if (N.huile) for (k = 0; k < 20; k++) { j = Math.floor(this._hasard() * N.charge.length); if (N.charge[j] > 0 && N.huile[j] > .1 && !N.feu[j]) { N.feu[j] = .5; N.active = 1; this.regle('courant-allume', 0, 0, 0, []); } } for (i = 0; i < prises.length; i++) { j = this._case(prises[i].x, prises[i].z); if (j >= 0 && N.huile[j] > .1 && !N.feu[j]) { N.feu[j] = .5; N.active = 1; this.regle('courant-allume', prises[i].x, 0, prises[i].z, []); } }
    N.version++;
  };
  P._disjoncter = function (o, x, y, z) { o.marche = 0; o.veut = 0; o.disjoncte = 1; this._ev('court-circuit', o.x, o.y, o.z, 1, { id: o.id }); this.regle('court-circuit', o.x, o.y, o.z, [o.id]); this._gerbe('etincelle', x, y, z, 14, 3, .05, .05, .05, 0, 1, 0); };
  P._secousse = function (o) { var m = FC.matieres[o.matiere]; o.charge = Math.max(o.charge, .6); if ((m.explose || o.huile > .3 || (m.leger && m.brule)) && o.mouille < .2 && m.brule) { this.regle('courant-allume', o.x, o.y, o.z, [o.id]); this._chauffe(o, m.brule.a + 100); } if (o.temoin) { this.regle('courant-bestiole', o.x, o.y, o.z, [o.id]); o.electrise = 1.2; } };

  /* ───────── machines ───────── */
  P._declencher = function (o, x) { if (o.mort) return; if (!o.declenche) { o.declenche = true; this._ev('declenche', o.x, o.y, o.z, .8, { id: o.id, role: o.role, marche: true }); } for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (l.type === 'commande' && !l.coupe && l.na === o.num && !l.passe) { l.passe = 1; var b = this.parNum.get(l.nb); if (b && !b.mort) { if (l.inverse) { b.veut = 0; b.commande = -1; } else { b.veut = 1; b.commande = 1; } } } } };
  P._relacher = function (o) { o.declenche = false; this._ev('declenche', o.x, o.y, o.z, .4, { id: o.id, role: o.role, marche: false }); for (var i = 0; i < this.liens.length; i++) { var l = this.liens[i]; if (l.type === 'commande' && !l.coupe && l.na === o.num && l.passe) { l.passe = 0; var b = this.parNum.get(l.nb); if (b) b.commande = l.inverse ? 1 : 0; } } };
  P._role_choc = function (o, par, J, vr, x, y, z) {
    var r = o.role; if (!r) return; if (r === 'bouton' && J > 2.2 && !o.maintien) { if (!o.ferme) { o.ferme = 1; o.marche = 1; this._declencher(o); } }
    else if ((r === 'levier' || r === 'cible') && J > 1.2) { if (!o.ferme) { o.ferme = 1; o.marche = 1; this._declencher(o); } } else if (r === 'cloche' && J > 1.5) { this._ev('sonne', o.x, o.y, o.z, Math.min(1, J / 12), { id: o.id }); this._declencher(o); } else if (r === 'piano' && J > 5) this._ev('sonne', o.x, o.y, o.z, Math.min(1, J / 40), { id: o.id, piano: true }); else if (r === 'coffre' && o.serrure !== undefined) { }
    else if (r === 'ressort' && par && !par.fixe && !par.mort && vr > 1.2) { var n = O.tourne(o, 0, 1, 0).slice(), b = this.corps.get(par.num), vn = par.vx * n[0] + par.vy * n[1] + par.vz * n[2]; if (vn < -1) { var s = o.ressort || 1.1, v = Math.min(16, -vn * s) - vn; b.setLinvel(V(par.vx + n[0] * v, par.vy + n[1] * v, par.vz + n[2] * v), true); this._ev('ressort', x, y, z, Math.min(1, -vn / 10), { id: o.id, autre: par.id }); this.regle('ressort-lance', x, y, z, [o.id]); } } };
  P._machines = function (dt) { // 10 fois par seconde : marche suit le courant ou la commande
    var L = this.objets, i, o; for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue; if (o.meche >= 0) { o.meche -= dt; if (o.meche < 0) { o.meche = -1; if (o.role === 'fusee') { o.vol_ = 1; o.reste = o.dure || 1.6; this._ev('fusee', o.x, o.y, o.z, 1, { id: o.id }); } else this._sauter(o); continue; } }
      if (!o.role) continue; var r = o.role;
      if (r === 'bouton') { var kg = o.repos * 60 / 9.81; if (kg >= (o.seuil || 14)) { if (!o.ferme) { o.ferme = 1; o.marche = 1; this._declencher(o); } } else if (o.maintien && o.ferme && kg < (o.seuil || 14) * .7) { o.ferme = 0; o.marche = 0; this._relacher(o); } continue; }
      if (r === 'moulin') { var w = Math.hypot(o.wx, o.wy, o.wz); o.elan = (o.elan || 0) + (w - (o.elan || 0)) * .2; if (o.elan > 1.6) { o.marche = 1; this._declencher(o); } else if (o.marche && o.elan < .8) { o.marche = 0; this._relacher(o); } continue; }
      if (r === 'source' || r === 'foyer' || r === 'bougie' || r === 'explosif' || r === 'meche' || r === 'balance' || r === 'ressort' || r === 'levier' || r === 'cible' || r === 'cage' || r === 'piano') { if (o.commande === 1 && (r === 'foyer' || r === 'bougie') && o.feu <= 0) { o.feu = r === 'bougie' ? 1 : .6; o.commande = 0; } if (o.commande === 1 && r === 'explosif') { o.commande = 0; this._sauter(o); } continue; }
      if (r === 'coffre' && o.ressortMax) { o.porte = Math.max(0, (o.repos * 60 / 9.81 - o.masse) / 2); if (o.porte < o.ressortMax && this.e.t > .4) { o.soulage = (o.soulage || 0) + dt; if (o.soulage > .5) o.commande = 1; } else o.soulage = 0; }
      if (o.commande === -1) { o.veut = 0; } var veut = o.permanent || o.charge > .5 || o.commande === 1 || (o.veut && !o.commande) ? 1 : 0; if (o.commande === -1) veut = 0; if (o.gele > .7 && r !== 'aimant') veut = 0; if ((r === 'porte' || r === 'coffre' || r === 'ascenseur') && o.ouvert > .02 && o.verrou !== false) veut = 1;
      if (veut && !o.marche0) { if (this.e.t > .2) { if (o.charge > .5) this.regle('courant-marche', o.x, o.y, o.z, [o.id]); this._declencher(o); } o.marche0 = 1; } else if (!veut && o.marche0) { o.marche0 = 0; this._relacher(o); }
      o.marche = borne(o.marche + (veut ? dt * 2.5 : -dt * 1.6), 0, 1); if (r === 'electro' || r === 'aimant') { if (!veut && o.aimantAvant) this._reveilTout(); o.aimantAvant = veut; }
      if ((r === 'porte' || r === 'ascenseur' || r === 'coffre') && o.marche > .3 && o.ouvert < 1) this._ouvrir(o, dt); else if ((r === 'porte' || r === 'ascenseur') && o.verrou === false && !veut && o.ouvert > 0) o.ouvert = Math.max(0, o.ouvert - dt);
      if (r === 'ventilateur' && o.marche > .2) { var d = O.tourne(o, 0, 0, 1).slice(); this._ajoutVent({ genre: 'ventilateur', cle: 'v' + o.num, de: o.id, x: o.x + d[0] * o.hz, y: o.y + d[1] * o.hz, z: o.z + d[2] * o.hz, dx: d[0], dy: d[1], dz: d[2], force: (o.souffle || 14) * o.marche, portee: o.portee || 5, rayon: o.hx * .95, reste: dt * 1.6 }); }
      if (r === 'robinet' && o.marche > .3) { var b = o.bec || [0, -.5, 0], p = O.versMonde(o, b[0] * o.taille[0], b[1] * o.taille[1] - .05, b[2] * o.taille[2]).slice(), n = Math.round((o.debit || 40) * dt); for (var k = 0; k < n; k++) this._goutte(CODE[o.substance || 'eau'], p[0] + this._ha(-.05, .05), p[1] - this._ha(0, .15), p[2] + this._ha(-.05, .05), 0, -.5, 0); }
      if (r === 'resistance' && o.marche > .6) o.temp = Math.max(o.temp, 300); if (r === 'confettis' && o.marche > .3 && !o.tire) { o.tire = 1; this._ev('confettis', o.x, o.y + o.ey, o.z, 1, { id: o.id }); } }
  };
  P._reveilTout = function () { this.corps.forEach(function (b) { if (b.isDynamic()) b.wakeUp(); }); };
  P._ouvrir = function (o, dt) { var a = o.ouvert; o.ouvert = Math.min(1, o.ouvert + dt / (o.duree || 1)); if (a === 0) this._ev('ouvre', o.x, o.y, o.z, .6, { id: o.id }); if (o.role === 'porte' && !o.ouvre && a === 0) this._gonds(o); if (o.role === 'coffre' && o.ouvert >= 1 && !o.tresor) { o.tresor = 1; this._ev('tresor', o.x, o.y + o.ey, o.z, 1, { id: o.id }); } };
  /* une porte fermée est un mur ; ouverte, elle tourne sur ses gonds (trappe : elle pend) */
  P._gonds = function (o) { if (o.fixe) { return; } var b = this.corps.get(o.num), RA = globalThis.RAPIER, vert = o.taille[1] < o.taille[0] * .4; b.setBodyType(RA.RigidBodyType.Dynamic, true); this._poids(o, true); var l = this._lier({ type: 'charniere', a: o.id, pa: [-.5, vert ? .5 : 0, 0], axe: vert ? 'z' : 'y' }); l.gonds = 1; if (!vert) { this._joint(l).configureMotorVelocity(1.8, o.masse * 1.2); b.setAngvel(V(0, 1.6, 0), true); } this._reveil(o); };
  P._mecanique = function () { // chaque pas : ce qui se déplace
    var L = this.objets, i, o, b; for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort) continue;
      if (o.ouvre && o.origine) { b = this.corps.get(o.num); var u = o.ouvert * o.ouvert * (3 - 2 * o.ouvert); if (u !== o.uAvant) { o.uAvant = u; b.setNextKinematicTranslation(V(o.origine[0] + o.ouvre[0] * u, o.origine[1] + o.ouvre[1] * u, o.origine[2] + o.ouvre[2] * u)); this._reveil(o); } }
      if (o.role === 'tapis' && o.marche > .1) { var d = O.tourne(o, 1, 0, 0).slice(), v = (o.vitesse || 1.5) * o.marche; for (var k = 0; k < L.length; k++) { var p = L[k]; if (p.fixe || p.mort || Math.abs(p.x - o.x) > o.ex || Math.abs(p.z - o.z) > o.ez || Math.abs((p.y - p.ey) - (o.y + o.ey)) > .08) continue; b = this.corps.get(p.num); var e = v - (p.vx * d[0] + p.vz * d[2]); e = borne(e, -.25, .25); b.applyImpulse(V(d[0] * e * p.masse, 0, d[2] * e * p.masse), true); } }
      if (o.role === 'moteur') { var w = (o.vitesse || 3) * o.marche; if (w !== o.wAvant) { o.wAvant = w; for (var q = 0; q < this.liens.length; q++) { var l = this.liens[q]; if (!l.coupe && l.type === 'axe' && (l.na === o.num || l.nb === o.num)) { var J = this._joint(l); if (J) J.configureMotorVelocity(l.na === o.num ? -w : w, w ? 400 : 4); var au = this.parNum.get(l.na === o.num ? l.nb : l.na); if (au) { b = this.corps.get(au.num); if (b) b.wakeUp(); } } } } }
      if (o.role === 'ballon' && !o.fixe) { b = this.corps.get(o.num); b.applyImpulse(V(0, ((o.portance || 8) + o.masse * 9.81) * DT * (o.gele > .5 ? .3 : 1), 0), !b.isSleeping()); if (o.vy > 3) b.applyImpulse(V(0, -(o.vy - 3) * o.masse * .3, 0), true); if (o.y > 11) this._retirer(o, 'envole'); }
      if (o.airChaud && !o.fixe) { // la toile chauffée par-dessous porte : tout à 130 °C, rien à 30 °C
        var ch = borne((o.temp - 30) / 100, 0, 1); o.gonfle = ch; if (ch > .02) { b = this.corps.get(o.num); b.applyImpulse(V(0, o.airChaud * ch * DT, 0), true); if (o.vy > 1.6) b.applyImpulse(V(0, -(o.vy - 1.6) * o.masse * .6, 0), true); if (ch > .5) this.regle('air-chaud', o.x, o.y, o.z, [o.id]); } if (o.temp > 130) o.temp = 130; }
      if (o.vol_ && o.reste > 0) { o.reste -= DT; b = this.corps.get(o.num); var n = O.tourne(o, 0, 1, 0), pu = (o.poussee || 60) * DT; b.applyImpulse(V(n[0] * pu, n[1] * pu, n[2] * pu), true); b.setAngvel(V(o.wx * .9, o.wy * .9, o.wz * .9), true); if (this.e.n % 3 === 0) this._goutte(FLAMME, o.x - n[0] * o.hy, o.y - n[1] * o.hy, o.z - n[2] * o.hy, -n[0] * 3, -n[1] * 3, -n[2] * 3); if (o.reste <= 0) { this._explose(o.x, o.y, o.z, 7, 1.6, { artifice: true, source: o.id }); this._retirer(o, 'explose'); } }
      if (o.projectile) { if (o.compte >= 0) { o.compte -= DT; if (o.compte < 0) { o.compte = -1; if (!o.effetFait) this._effet(o, FC.munition(o.projectile), o.x, o.y, o.z, 1, null); } } if (o.groupe && this.e.t - o.ne > .34) this._separer(o); if (!o.mort && FC.munition(o.projectile).pluie && !o.effetFait) { o.pluie = (o.pluie || 0) + DT; if (o.pluie > .45 && this.e.n % 2 === 0) this._goutte(EAU, o.x + this._ha(-.2, .2), o.y - .2, o.z + this._ha(-.2, .2), o.vx * .5, -1, o.vz * .5); } } }
    // une boule lourde et rapide traverse les cordes
    for (i = 0; i < L.length; i++) { o = L[i]; if (o.mort || !o.projectile || o.masse < .4) continue; var s = Math.hypot(o.vx, o.vy, o.vz); if (s < 5) continue; for (k = 0; k < this.liens.length; k++) { l = this.liens[k]; if (l.coupe || l.matiere !== 'corde' || l.incoupable || l.na === o.num || l.nb === o.num) continue; if (this._distCorde(l, o.x, o.y, o.z) < o.hx + .04 + s * DT * .35) { this._couper(l, 'boule'); b = this.corps.get(o.num); b.setLinvel(V(o.vx * .85, o.vy * .85, o.vz * .85), true); } } }
  };

  /* la colle porte une charge continue (300 N ; un aimant, 60 N) : au-delà elle s'étire six secondes, puis lâche */
  P._suspend = function (n, sauf) { for (var k = 0; k < this.liens.length; k++) { var q = this.liens[k]; if (q !== sauf && !q.coupe && (q.na === n || q.nb === n) && (q.type === 'colle' || q.type === 'corde' || q.type === 'soudure')) { var u = this.parNum.get(q.na === n ? q.nb : q.na); if (!u || u.fixe) return true; } } return false; };
  var MUETS = { fil: 1, commande: 1, tuyau: 1, meche: 1, poulie: 1 };
  P._etirer = function (dt) {
    for (var i = 0; i < this.liens.length; i++) {
      var l = this.liens[i]; if (l.coupe || l.type !== 'colle') continue; var A = this.parNum.get(l.na), B = l.nb ? this.parNum.get(l.nb) : null; if (!A) continue;
      // qui pend au bout ? celui des deux qui n'est ni fixe ni retenu par ailleurs, avec tout ce qu'il porte
      var bout = A.fixe || (B && !B.fixe && this._suspend(A.num, l) && !this._suspend(B.num, l)) ? l.nb : l.na; if (!bout) continue;
      var vus = {}, file = [bout], charge = 0, tenu = 0, autres = 0, k, q; vus[bout] = 1;
      while (file.length) { var n = file.pop(), o = this.parNum.get(n); if (!o || o.mort) continue; if (o.fixe) { autres++; continue; } charge += o.masse * 9.81; tenu += o.repos * 60;
        for (k = 0; k < this.liens.length; k++) { q = this.liens[k]; if (q === l || q.coupe || MUETS[q.type] || (q.na !== n && q.nb !== n) || (q.type === 'corde' && !q.tendu)) continue; var u = q.na === n ? q.nb : q.na; if (!u) { autres++; continue; } if (!vus[u]) { vus[u] = 1; file.push(u); } } }
      var N = Math.max(0, charge - tenu) / (1 + autres), max = l.porteMax || 300; l.charge = N;
      if (l.genre === 'colle') for (k = 0; k < this.objets.length; k++) { q = this.objets[k]; if (q.aimantMun && !q.mort && Math.hypot(q.x - l.ax, q.y - l.ay, q.z - l.az) < .8) max += 60; }
      if (N > max) {
        l.etire = (l.etire || 0) + dt / (l.genre === 'aimante' ? .3 : 6); if (l.etire > .15 && l.genre === 'colle') this.regle('colle-etire', l.ax, l.ay, l.az, [l.id]);
        var J = this._joint(l), porteur = bout === l.na ? B : A; if (J && l.genre === 'colle') { var bas = l.etire * l.etire * .5, p = bout === l.na ? l.lb : l.la, g = porteur ? O.detourne(porteur, 0, -bas, 0) : [0, -bas, 0], w = V(p[0] + g[0], p[1] + g[1], p[2] + g[2]); if (bout === l.na) J.setAnchor2(w); else J.setAnchor1(w); var bb = this.corps.get(bout); if (bb) bb.wakeUp(); }
        if (l.etire >= 1) { this._couper(l, 'etire'); this._ev('decolle', l.ax, l.ay, l.az, 1, { id: l.a, etire: true }); } }
      else if (l.etire > 0 && l.etire < .5) l.etire = Math.max(0, l.etire - dt * .1); } };

  /* ───────── humeur des témoins (10 fois par seconde) ───────── */
  P._humeurs = function (dt) {
    for (var i = 0; i < this.objets.length; i++) { var o = this.objets[i]; if (o.mort || !o.temoin) continue; var h = 'calme', v = Math.hypot(o.vx, o.vy, o.vz), t = this.e.t; if (o.electrise > 0) o.electrise -= dt;
      if (o.electrise > 0) h = 'electrise'; else if (o.feu > 0 || o.temp > 110) h = 'brule'; else if (o.gele > .4) h = 'gele'; else if (o.nage && !o.dans) h = 'peur'; else if (v > 3) h = 'peur'; else if (o.repos * 60 / 9.81 > o.masse * 2.5 + 4) h = 'sonne'; else if (o.mouille > .35 && !o.nage) h = 'trempe'; else if (this.e.bruit > t - 1.6) h = 'peur'; else if (this.e.dernierTir > t - 2.2) h = 'curieux'; else if (this.e.fini === 'gagne') h = 'content';
      if (h !== o.humeur && (t > o.humeurFin || h === 'electrise' || h === 'brule' || h === 'gele')) { o.humeur = h; o.humeurFin = t + .7; this._ev('humeur', o.x, o.y + o.ey, o.z, .5, { id: o.id, humeur: h, quoi: o.type }); } }
  };
})();
