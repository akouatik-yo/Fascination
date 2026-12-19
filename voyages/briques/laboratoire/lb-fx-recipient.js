/* Voyages — Laboratoire · moteur des réactions visuelles (B) : les récipients.
   Géométrie depuis le profil intérieur de la photo de A (section supposée circulaire), niveau par le volume sous un plan
   horizontal (le récipient peut tourner), couches non miscibles, clapotis (oscillateur amorti mû par l'accélération),
   grille de mélange en repère du récipient (fluide incompressible 2D sur le processeur : panaches, tourbillons, précipité
   qui sédimente), solides peints (poudre, cristaux, morceaux, sédiment), bulles. Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};
  var S = LBFX._S;
  var G_CM = 981;   // cm/s²

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function absorbance(hex, opacite) {   // teinte vue dans 5 cm → absorbance par cm (base e)
    var c = S.lin(hex), op = opacite || 0;
    return c.map(function (v) { return -Math.log(Math.max(v, 0.002)) / 5 * (1 - 0.8 * op); });
  }
  function graine(n) { var s = n | 0 || 1; return function () { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 8) & 0xffffff) / 16777216; }; }

  function Recipient(gl, kit, id, spec) {
    this.gl = gl; this.kit = kit; this.id = id;
    this.spec = Object.assign({ verre: 'clair', forme: 'autre', vueDessus: false }, spec);
    this.x = spec.x || 0; this.y = spec.y || 0; this.echelle = spec.echelle || 1; this.angle = spec.angle || 0;
    this.px0 = this.x; this.py0 = this.y; this.vx = 0; this.vy = 0; this.ax = 0;
    this.pente = 0; this.vpente = 0; this.onde = 0; this.agitation = 0;
    this.vol = 0; this.volVis = 0; this.couches = []; this.solides = []; this.T = 20; this.ebu = 100; this.barreau = false; this.bouche = false;
    this.bulles = []; this.sources = []; this.t = 0; this.actif = 2; this.precTotal = 0; this.precSusp = 0; this.precC = [0.9, 0.9, 0.9]; this.paillettes = 0; this.sedimente = 25;
    this.fluoC = [0, 0, 0]; this.fluoK = 0; this.lumi = null; this.osc = null; this.transition = null; this.cristal = null; this.dissol = null;
    this.dernierImpact = null; this.derniereGoutte = null; this.buee = 0; this.niv = null; this.sedH = 0;
    this.geometrie();
  }
  var P = Recipient.prototype;

  P.geometrie = function () {
    var sp = this.spec, rows = (sp.profil || []).slice().sort(function (a, b) { return a.y - b.y; });
    if (rows.length < 2) rows = [{ y: 0, xg: 0, xd: (sp.image && sp.image.l) || 10 }, { y: (sp.image && sp.image.h) || 10, xg: 0, xd: (sp.image && sp.image.l) || 10 }];
    this.rows = rows; this.L = sp.image ? sp.image.l : 100; this.H = sp.image ? sp.image.h : 100;
    this.pivot = sp.pivot || { x: this.L / 2, y: rows[rows.length - 1].y };
    this.cm = sp.cmParPx || 0.05;
    var y0 = rows[0].y, y1 = rows[rows.length - 1].y; this.y0 = y0; this.y1 = y1;
    // profil échantillonné sur 64 points
    var N = 64, d = new Float32Array(N * 2), j = 0;
    for (var i = 0; i < N; i++) {
      var y = y0 + (y1 - y0) * i / (N - 1);
      while (j < rows.length - 2 && rows[j + 1].y < y) j++;
      var a = rows[j], b = rows[j + 1], f = b.y > a.y ? clamp((y - a.y) / (b.y - a.y), 0, 1) : 0;
      d[i * 2] = a.xg + (b.xg - a.xg) * f; d[i * 2 + 1] = a.xd + (b.xd - a.xd) * f;
    }
    this.prof = d;
    var gl = this.gl;
    if (this.texProf) gl.deleteTexture(this.texProf);
    this.texProf = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.texProf);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, N, 1, 0, gl.RG, gl.FLOAT, d);
    var filt = gl.getExtension('OES_texture_float_linear') ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // grille de mélange
    var xmin = 1e9, xmax = -1e9; for (i = 0; i < N; i++) { xmin = Math.min(xmin, d[i * 2]); xmax = Math.max(xmax, d[i * 2 + 1]); }
    var w = Math.max(1, xmax - xmin), h = Math.max(1, y1 - y0);
    var GH = clamp(Math.round(Math.sqrt(1500 * h / w)), 16, 72), GW = clamp(Math.round(1500 / GH), 8, 48);
    if (this.spec.vueDessus) { GW = GH = 96; }
    this.GW = GW; this.GH = GH; this.gx0 = xmin; this.gx1 = xmax; this.cw = w / GW; this.ch = h / GH;
    var n = GW * GH; this.n = n;
    this.masque = new Uint8Array(n); this.ep = new Float32Array(n); this.aire = this.cw * this.ch * this.cm * this.cm;
    this.cx = new Float32Array(n); this.cy = new Float32Array(n);
    for (var gy = 0; gy < GH; gy++) {
      var yy = y0 + (gy + 0.5) * this.ch, k = clamp(Math.round((yy - y0) / (y1 - y0) * (N - 1)), 0, N - 1), xg = d[k * 2], xd = d[k * 2 + 1], R = (xd - xg) / 2, c = (xg + xd) / 2;
      for (var gx = 0; gx < GW; gx++) {
        var xx = xmin + (gx + 0.5) * this.cw, u = R > 0 ? (xx - c) / R : 2, id = gy * GW + gx;
        this.cx[id] = xx; this.cy[id] = yy;
        if (Math.abs(u) < 1 && R > 0.3) { this.masque[id] = 1; this.ep[id] = this.spec.vueDessus ? 1 : 2 * R * this.cm * Math.sqrt(1 - u * u); }
      }
    }
    var C = ['aR', 'aG', 'aB', 'tr', 'pr', 'fl', 'rho', 'u', 'v', 'tmp', 'p', 'dv', 'bz', 'bzv'];
    for (i = 0; i < C.length; i++) this[C[i]] = new Float32Array(n);
    this.bufA = new Float32Array(n * 4); this.bufB = new Float32Array(n * 4);
    if (this.texA) { gl.deleteTexture(this.texA); gl.deleteTexture(this.texB); }
    this.texA = this.kit.tex(GW, GH, 'rgba16f', 'lin', this.bufA); this.texB = this.kit.tex(GW, GH, 'rgba16f', 'lin', this.bufB);
    // fond de chaque colonne du dessin (pour les tas et le sédiment)
    this.capacite = 0; for (i = 0; i < n; i++) if (this.masque[i]) this.capacite += this.ep[i] * this.aire;
    if (this.spec.vueDessus) this.capacite = 0;
    // toile des solides
    var sc = Math.min(1, 220 / Math.max(this.L, this.H)); this.sc = sc;
    this.toile = document.createElement('canvas'); this.toile.width = Math.max(4, Math.round(this.L * sc)); this.toile.height = Math.max(4, Math.round(this.H * sc));
    this.ctx = this.toile.getContext('2d');
    if (this.texSol) gl.deleteTexture(this.texSol);
    this.texSol = this.kit.tex(this.toile.width, this.toile.height, 'rgba8', 'lin');
    this.solSale = true; this.graine = (Math.abs(hash(this.id)) % 100000) + 1;
  };
  function hash(s) { s = String(s); var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  /* ---------- repères ---------- */
  P.matrice = function () {
    var c = Math.cos(this.angle) * this.echelle, s = Math.sin(this.angle) * this.echelle;
    var m = [c, s, -s, c];   // colonne x, colonne y
    var tx = this.x - (m[0] * this.pivot.x + m[2] * this.pivot.y), ty = this.y - (m[1] * this.pivot.x + m[3] * this.pivot.y);
    return { m: m, t: [tx, ty] };
  };
  P.versEcran = function (ix, iy, M) { M = M || this.matrice(); return [M.m[0] * ix + M.m[2] * iy + M.t[0], M.m[1] * ix + M.m[3] * iy + M.t[1]]; };
  P.versImage = function (x, y, M) {
    M = M || this.matrice(); var dx = x - M.t[0], dy = y - M.t[1], m = M.m, det = m[0] * m[3] - m[2] * m[1];
    return [(m[3] * dx - m[2] * dy) / det, (-m[1] * dx + m[0] * dy) / det];
  };
  P.transformCSS = function () { var M = this.matrice(); return 'translate(' + M.t[0].toFixed(2) + 'px,' + M.t[1].toFixed(2) + 'px) rotate(' + this.angle.toFixed(5) + 'rad) scale(' + this.echelle.toFixed(5) + ')'; };
  P.largeur = function (iy) {   // xg, xd à la hauteur iy du dessin
    var N = 64, k = clamp(Math.round((iy - this.y0) / (this.y1 - this.y0) * (N - 1)), 0, N - 1);
    return [this.prof[k * 2], this.prof[k * 2 + 1]];
  };
  P.contient = function (x, y) {
    var q = this.versImage(x, y); if (q[1] < this.y0 - 2 || q[1] > this.y1 + 2) return false;
    var w = this.largeur(q[1]); return q[0] >= w[0] - 2 && q[0] <= w[1] + 2;
  };
  P.pxParCm = function () { return this.echelle / this.cm; };

  /* ---------- volume sous un niveau (y écran) ---------- */
  P.volumeSous = function (s, M) {
    var m = M.m, hy = 0.5 * (Math.abs(m[1]) * this.cw + Math.abs(m[3]) * this.ch), v = 0;
    for (var i = 0; i < this.n; i++) {
      if (!this.masque[i]) continue;
      var yc = m[1] * this.cx[i] + m[3] * this.cy[i] + M.t[1];
      var f = (yc + hy - s) / (2 * hy); if (f <= 0) continue; if (f > 1) f = 1;
      v += f * this.ep[i];
    }
    return v * this.aire;
  };
  P.bornesY = function (M) {
    var a = 1e9, b = -1e9;
    for (var i = 0; i < this.rows.length; i++) { var r = this.rows[i], p = this.versEcran(r.xg, r.y, M), q = this.versEcran(r.xd, r.y, M); a = Math.min(a, p[1], q[1]); b = Math.max(b, p[1], q[1]); }
    return [a - 2, b + 2];
  };
  P.niveauPour = function (V, M) {
    var bn = this.bornesY(M), lo = bn[0], hi = bn[1];
    if (V <= 0) return hi;
    for (var k = 0; k < 22; k++) { var mid = (lo + hi) / 2; if (this.volumeSous(mid, M) > V) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  // bord le plus bas (point de versement) et direction vers l'extérieur
  P.bec = function (M) {
    M = M || this.matrice();
    var r0 = this.rows[0], g = this.versEcran(r0.xg, r0.y, M), d = this.versEcran(r0.xd, r0.y, M);
    var gauche = g[1] > d[1] + 0.01 ? true : d[1] > g[1] + 0.01 ? false : this.angle < 0;
    var p = gauche ? g : d;
    if (this.spec.bec) { var b = this.versEcran(this.spec.bec.x, this.spec.bec.y, M); var cote = (this.spec.bec.x < (r0.xg + r0.xd) / 2); if (cote === gauche) p = b; }
    return { x: p[0], y: p[1], dir: gauche ? -1 : 1, larg: Math.abs(r0.xd - r0.xg) * this.cm };
  };

  /* ---------- contenu déclaratif ---------- */
  P.contenu = function (e, opts, fx) {
    e = e || {}; opts = opts || {};
    var ancien = this.couchesParPhase ? this.couchesParPhase : {}, phases = {}, ordre = [];
    var liq = e.liquides || [];
    for (var i = 0; i < liq.length; i++) {
      var l = liq[i], ph = l.phase || 'eau', v = Math.max(0, +l.volume || 0); if (v <= 0) continue;
      if (!phases[ph]) { phases[ph] = { phase: ph, vol: 0, a: [0, 0, 0], s: 0, alb: [0, 0, 0], fl: [0, 0, 0], flk: 0, dens: 0, visq: 0 }; ordre.push(ph); }
      var c = phases[ph], ab = absorbance(l.couleur || '#ffffff', l.opacite), op = clamp(l.opacite || 0, 0, 1), cl = S.lin(l.couleur || '#ffffff');
      c.vol += v; c.a[0] += ab[0] * v; c.a[1] += ab[1] * v; c.a[2] += ab[2] * v; c.s += 1.5 * op * op * v;
      for (var k = 0; k < 3; k++) c.alb[k] += cl[k] * v * (0.15 + op);
      if (l.fluo) { var fc = S.lin(l.fluo), fk = l.fluoForce == null ? 1 : l.fluoForce; for (k = 0; k < 3; k++) c.fl[k] += fc[k] * fk * v; c.flk += fk * v; }
      c.dens += (l.densite || 1) * v; c.visq += (l.visqueux || 0) * v;
    }
    var couches = ordre.map(function (ph) {
      var c = phases[ph], v = c.vol, wa = 0;
      for (var k = 0; k < 3; k++) { c.a[k] /= v; c.fl[k] /= v; } c.s /= v; c.dens /= v; c.visq /= v; c.flk /= v;
      wa = Math.max(c.alb[0], c.alb[1], c.alb[2], 1e-4); c.alb = c.alb.map(function (x) { return x / wa; });
      return c;
    });
    couches.sort(function (a, b) { return a.dens - b.dens; });   // haut → bas
    var volTot = couches.reduce(function (s, c) { return s + c.vol; }, 0);
    // la couche « aqueuse » porte la grille de mélange
    var gl = -1, big = 0; couches.forEach(function (c, i) { if (c.phase === 'eau') gl = i; if (c.vol > big && gl < 0) big = c.vol; });
    if (gl < 0) { couches.forEach(function (c, i) { if (c.vol >= big) gl = i; }); }
    var nouv = gl >= 0 ? couches[gl] : null, anc = this.coucheGrille;
    // changement de teinte de la couche mélangée : la grille garde l'ancien aspect, puis le nouveau part de la source
    if (nouv && anc && anc.vol > 0.01) {
      var d = [nouv.a[0] - anc.a[0], nouv.a[1] - anc.a[1], nouv.a[2] - anc.a[2]], ds = nouv.s - anc.s, df = nouv.flk - anc.flk;
      var amp = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) + Math.abs(ds) + Math.abs(df);
      if (amp > 1e-3) this.injecter(d, ds, df, opts.depuis, nouv.vol, anc.vol, fx);
    }
    this.couches = couches; this.coucheGrille = nouv; this.gl_ = gl; this.couchesParPhase = phases;
    this.vol = volTot;
    if (!this.dejaRempli || (this.volVis <= 0.01 && volTot > 0 && !opts.depuis)) { this.volVis = volTot; this.dejaRempli = true; }   // premier contenu : déjà là, sans montée
    this.visq = nouv ? nouv.visq : 0;
    // luminescence portée par le contenu
    this.T = e.T == null ? 20 : e.T; this.ebu = e.ebullition || 100; this.agitation = clamp(e.agite || 0, 0, 1); this.barreau = !!e.barreau; this.bouche = !!e.bouche;
    // solides
    var sol = (e.solides || []).map(function (s) { return Object.assign({}, s); }), prec = 0, precC = null, pai = 0, sed = 25;
    var ancSol = this.solides, diminue = false;
    for (i = 0; i < sol.length; i++) {
      var so = sol[i]; so.q = so.masse != null ? +so.masse : (so.volume != null ? +so.volume : 1);
      if (so.type === 'precipite') { prec += so.q; precC = precC || S.lin(so.couleur || '#eeeeee'); if (so.paillettes) pai = 1; if (so.sedimente != null) sed = so.sedimente; }
      var av = ancSol.filter(function (x) { return (x.id || x.type) === (so.id || so.type); })[0];
      if (av && av.q > so.q + 0.01 && so.type !== 'precipite') diminue = true;
    }
    if (!sol.length && ancSol.length) diminue = true;
    if (diminue && (!opts.depuis || opts.depuis === 'partout')) this.sourceForcee = 'solides';
    this.paillettes = pai; this.sedimente = pai ? Math.max(sed, 60) : sed;
    if (precC) this.precC = precC;
    var dP = prec - this.precTotal;
    if (dP > 0.001) { this.naitrePrecipite(dP, opts.depuis, fx); if (pai) this.tourbillon = 4; }
    else if (dP < -0.001) { var k2 = this.precTotal > 0 ? prec / this.precTotal : 0; for (i = 0; i < this.n; i++) this.pr[i] *= k2; this.precSusp *= k2; }
    this.precTotal = prec;
    this.solides = sol; this.solSale = true; this.actif = 2;
  };

  // où le changement arrive-t-il ? (cellules de la grille et poids)
  P.zoneSource = function (depuis, fx) {
    var M = this.matrice(), lst = [], self = this, surf = this.niv ? this.niv.s : 0;
    function blob(ix, iy, r) {
      for (var i = 0; i < self.n; i++) { if (!self.masque[i]) continue; var dx = (self.cx[i] - ix) / r, dy = (self.cy[i] - iy) / r, w = Math.exp(-(dx * dx + dy * dy)); if (w > 0.02) lst.push(i, w); }
    }
    if (this.sourceForcee === 'solides') depuis = 'fond';
    var t = this.t;
    if (depuis === 'versement' || (!depuis && this.dernierImpact && t - this.dernierImpact.t < 2)) {
      var di = this.dernierImpact; if (di) { var q = this.versImage(di.x, Math.max(di.y, surf + 2), M); blob(q[0], q[1] + 0.12 * (this.y1 - this.y0), 0.18 * (this.gx1 - this.gx0)); }
    } else if (depuis === 'goutte' && this.derniereGoutte) {
      var dg = this.derniereGoutte, q2 = this.versImage(dg.x, Math.max(dg.y, surf + 2), M); blob(q2[0], q2[1] + 0.05 * (this.y1 - this.y0), 0.1 * (this.gx1 - this.gx0));
    } else if (depuis && typeof depuis === 'object') {
      var q3 = this.versImage(depuis.x, depuis.y, M); blob(q3[0], q3[1], 0.15 * (this.gx1 - this.gx0));
    } else if (depuis === 'fond') {
      blob((this.gx0 + this.gx1) / 2, this.y1 - 0.08 * (this.y1 - this.y0), 0.3 * (this.gx1 - this.gx0));
    } else if (depuis === 'surface') {
      var q4 = this.versImage(this.x, surf + 3, M); blob(q4[0], q4[1] + 0.06 * (this.y1 - this.y0), 0.3 * (this.gx1 - this.gx0));
    }
    if (!lst.length) return null;
    return lst;
  };

  P.injecter = function (d, ds, df, depuis, vNouv, vAnc, fx) {
    var tr = this.transition; this.transition = null;
    var front = tr ? tr.front : null;
    // la grille garde l'aspect ancien : on retire d partout…
    for (var i = 0; i < this.n; i++) { if (!this.masque[i]) continue; this.aR[i] -= d[0]; this.aG[i] -= d[1]; this.aB[i] -= d[2]; this.tr[i] -= ds; this.fl[i] -= df; }
    this.actif = 2;
    if (front === 'uniforme' || depuis === 'partout' && this.sourceForcee !== 'solides' && !(this.dernierImpact && this.t - this.dernierImpact.t < 1.5)) {
      this.fondu = { t: 0, duree: tr ? Math.max(0.05, tr.duree || 0.4) : 1.6, front: front || 'uniforme' };
      return;
    }
    if (front === 'haut' || front === 'bas' || front === 'vague') { this.fondu = { t: 0, duree: tr.duree || 3, front: front }; return; }
    // …puis on rend la même quantité dans la zone d'arrivée : un panache concentré qui se mélange
    var z = this.zoneSource(depuis, fx); this.sourceForcee = null;
    if (!z) { this.fondu = { t: 0, duree: 1.6, front: 'uniforme' }; return; }
    var W = 0; for (i = 0; i < z.length; i += 2) W += z[i + 1] * this.ep[z[i]];
    var tot = 0; for (i = 0; i < this.n; i++) if (this.masque[i]) tot += this.ep[i];
    var k = tot / Math.max(W, 1e-4);
    for (i = 0; i < z.length; i += 2) {
      var c = z[i], w = z[i + 1] * k;
      this.aR[c] += d[0] * w; this.aG[c] += d[1] * w; this.aB[c] += d[2] * w; this.tr[c] += ds * w; this.fl[c] += df * w;
      this.rho[c] += 0.15 * z[i + 1];
      if (depuis === 'versement' || depuis === 'goutte') this.v[c] += 6 * z[i + 1];
    }
    this.fondu = { t: 0, duree: 40, front: 'lent' };   // filet de sécurité : tout finit par se fondre
  };

  P.naitrePrecipite = function (dP, depuis, fx) {
    if (this.paillettes) { depuis = 'partout'; this.sedimente = Math.max(this.sedimente, 60); }   // pluie d'or : le nuage occupe tout le liquide et descend très lentement
    var z = this.zoneSource(depuis || (this.dernierImpact && this.t - this.dernierImpact.t < 2 ? 'versement' : 'surface'), fx);
    var dens = clamp(1.4 * dP / Math.max(this.vol, 1), 0.02, this.paillettes ? 0.05 : 0.22);   // un nuage translucide : on doit voir les paillettes tourbillonner
    if (!z) { for (var i = 0; i < this.n; i++) if (this.masque[i]) this.pr[i] += dens * (0.6 + 0.8 * Math.random()) * (this.paillettes ? 0.5 + (1 - (i / this.GW | 0) / this.GH) : 1); }
    else {
      var W = 0, tot = 0; for (i = 0; i < z.length; i += 2) W += z[i + 1]; for (i = 0; i < this.n; i++) if (this.masque[i]) tot++;
      var k = Math.min(tot / Math.max(W, 1e-3), 6);
      for (i = 0; i < z.length; i += 2) { this.pr[z[i]] += dens * z[i + 1] * k; this.v[z[i]] += 2 * z[i + 1]; }
    }
    this.precSusp += dP; this.actif = 2;
  };

  /* ---------- pas de simulation ---------- */
  P.etape = function (dt, fx) {
    this.t += dt;
    var M = this.matrice();
    // vitesse et accélération (pour le clapotis)
    var vx = (this.x - this.px0) / dt, vy = (this.y - this.py0) / dt; this.px0 = this.x; this.py0 = this.y;
    var ax = clamp((vx - this.vx) / dt, -1e5, 1e5); this.vx = vx; this.vy = vy;
    var ppc = this.pxParCm(), axCm = ax / ppc;
    var W = Math.max(1, (this.gx1 - this.gx0) * this.cm), h = Math.max(0.3, this.niv ? this.niv.hcm : 2);
    var kk = Math.PI / W, w0 = Math.sqrt(G_CM * kk * Math.tanh(kk * h)), z = 0.08 + 0.6 * (this.visq || 0);
    var eq = clamp(-axCm / G_CM, -0.7, 0.7);
    this.vpente += (w0 * w0 * (eq - this.pente) - 2 * z * w0 * this.vpente) * dt; this.pente = clamp(this.pente + this.vpente * dt, -0.6, 0.6);
    var agitationMvt = Math.min(1, Math.abs(this.vpente) * 0.6 + (this.secousse || 0));
    this.secousse = Math.max(0, (this.secousse || 0) - dt * 1.5);
    // niveau visuel : suit le contenu, lissé (le filet met du temps à tomber)
    this.volVis += (this.vol - this.volVis) * (1 - Math.exp(-dt / 0.35));
    if (Math.abs(this.vol - this.volVis) < 0.02) this.volVis = this.vol;
    var cle = this.volVis.toFixed(2) + '|' + this.angle.toFixed(4) + '|' + this.x.toFixed(1) + '|' + this.y.toFixed(1) + '|' + this.echelle.toFixed(4) + '|' + this.couches.map(function (c) { return c.vol.toFixed(1); }).join(',');
    if (cle !== this.cleNiv && !this.spec.vueDessus) {
      this.cleNiv = cle;
      var s = this.niveauPour(this.volVis, M), levs = [], cum = 0, fr = this.vol > 0 ? this.volVis / this.vol : 0;
      for (var i = this.couches.length - 1; i >= 0; i--) { levs[i] = this.niveauPour(cum * fr, M); cum += this.couches[i].vol; }
      levs[0] = s;
      var bn = this.bornesY(M);
      this.niv = { s: s, levs: levs, hcm: Math.max(0, (bn[1] - s) / ppc) };
      // débordement : le liquide plus haut que le bord
      var b = this.bec(M);
      this.tete = (b.y - s) / ppc;  // cm au-dessus du bord (positif : ça coule)
    }
    if (this.spec.vueDessus) this.niv = { s: 0, levs: [0], hcm: 0.5 };
    // vagues de surface : clapotis, bulles, ébullition, secousses
    var bouillir = this.vol > 0.5 && this.T >= this.ebu - 0.5, fremir = this.vol > 0.5 && this.T > 65 && !bouillir;
    var cible = Math.min(4, Math.abs(this.vpente) * 3 + (bouillir ? 1.6 : 0) + (this.debitBulles || 0) * 1.2 + agitationMvt * 2);
    this.onde += (cible - this.onde) * (1 - Math.exp(-dt * 4));
    this.buee += ((this.T > 60 && !this.bouche ? clamp((this.T - 60) / 40, 0, 1) : this.T > 60 ? 1 : 0) - this.buee) * dt * 0.3;
    // bulles : effervescence demandée, ébullition, frémissement
    var debit = this.debitBulles || 0;
    if (bouillir) this.emettreBulles(dt * 40, 'grosses', 'fond');
    else if (fremir) this.emettreBulles(dt * 6 * (this.T - 65) / 35, 'fines', 'fond');
    if (debit > 0) this.emettreBulles(dt * debit * 90, this.tailleBulles || 'moyennes', this.depuisBulles || 'fond');
    this.majBulles(dt, M, fx);
    // grille
    if (this.vol > 0.05 || this.spec.vueDessus) this.simuler(dt, bouillir, fremir, agitationMvt);
    // luminescence ponctuelle
    if (this.lumi) { var L = this.lumi; L.t += dt; var env = L.t < L.montee ? L.t / Math.max(L.montee, 0.01) : (L.duree != null && L.t > L.montee + L.duree ? Math.exp(-(L.t - L.montee - L.duree) / Math.max(L.descente, 0.05)) : 1); L.env = env; if (L.duree != null && L.t > L.montee + L.duree + 5 * L.descente) this.lumi = null; }
    if (this.osc) this.oscillation(dt);
    if (this.cristal) { this.cristal.t += dt; this.solSale = true; if (this.cristal.t > this.cristal.duree + 0.5) { this.cristal.fini = true; } }
    if (this.solSale && (!this.cristal || this.t - (this.derniereToile || 0) > 0.08)) this.peindre();
  };

  P.emettreBulles = function (n, taille, depuis) {
    var ent = Math.floor(n), f = n - ent; if (Math.random() < f) ent++;
    var R = taille === 'fines' ? [0.04, 0.09] : taille === 'grosses' ? [0.15, 0.4] : [0.07, 0.17];
    for (var k = 0; k < ent && this.bulles.length < 260; k++) {
      var x, y, r = (R[0] + Math.random() * (R[1] - R[0])) / this.cm;
      if (depuis === 'partout') { var idx = (Math.random() * this.n) | 0; if (!this.masque[idx]) continue; x = this.cx[idx]; y = this.cy[idx]; }
      else if (depuis === 'solides' && this.solidesPos && this.solidesPos.length) { var sp = this.solidesPos[(Math.random() * this.solidesPos.length) | 0]; x = sp[0] + (Math.random() - 0.5) * sp[2]; y = sp[1] - Math.random() * sp[3]; }
      else if (depuis === 'point' && this.pointBulles) { x = this.pointBulles[0] + (Math.random() - 0.5) * 6; y = this.pointBulles[1]; }
      else { var yy = this.y1 - 2 - Math.random() * 3, w = this.largeur(yy); x = w[0] + r + Math.random() * Math.max(1, w[1] - w[0] - 2 * r); y = yy - r; }
      this.bulles.push({ x: x, y: y, r: r, ph: Math.random() * 6.28, vie: 0 });
    }
  };
  P.majBulles = function (dt, M, fx) {
    if (!this.bulles.length) return;
    var m = M.m, det = m[0] * m[3] - m[2] * m[1];
    var ux = (m[2] * 1) / det, uy = (-m[0] * 1) / det, ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;   // le « haut » du monde dans le dessin
    var surf = this.niv ? this.niv.s : -1e9, ppc = 1 / this.cm, out = [], pops = 0;
    for (var i = 0; i < this.bulles.length; i++) {
      var b = this.bulles[i]; b.vie += dt;
      var rcm = b.r * this.cm, vt = Math.min(30, 2 + 220 * rcm * rcm * 4) / (1 + 8 * (this.visq || 0)), v = vt * ppc;
      b.ph += dt * 9;
      b.x += (ux * v + Math.cos(b.ph) * v * 0.18) * dt; b.y += uy * v * dt;
      var w = this.largeur(b.y); if (b.x < w[0] + b.r) b.x = w[0] + b.r; if (b.x > w[1] - b.r) b.x = w[1] - b.r;
      var p = this.versEcran(b.x, b.y, M);
      var ys = surf + this.pente * 0;
      if (p[1] - b.r * this.echelle < ys + 1 || b.y < this.y0) { pops++; if (fx && Math.random() < 0.35 && rcm > 0.06) fx._embrun(p[0], ys, this); continue; }
      // la bulle entraîne le liquide
      var gx = ((b.x - this.gx0) / this.cw) | 0, gy = ((b.y - this.y0) / this.ch) | 0;
      if (gx >= 0 && gx < this.GW && gy >= 0 && gy < this.GH) this.v[gy * this.GW + gx] -= rcm * 30 * dt * 8;
      out.push(b);
    }
    this.bulles = out; this.pops = (this.pops || 0) + pops;
  };

  // fluide 2D incompressible sur la grille du récipient (repère du dessin)
  P.simuler = function (dt, bouillir, fremir, agitMvt) {
    var GW = this.GW, GH = this.GH, n = this.n, m = this.masque, u = this.u, v = this.v, i, x, y;
    if (this.tourbillon > 0) this.tourbillon = Math.max(0, this.tourbillon - dt * 0.5);
    var act = this.actif; if (act <= 0 && !bouillir && !fremir && !this.agitation && !this.debitBulles && !this.bulles.length && !this.fondu && !this.osc && this.precSusp < 0.001) return;
    var bz = this.spec.vueDessus && this.osc && this.osc.front === 'ondes';
    var sub = bz ? 0 : dt > 0.03 ? 2 : 1, h = dt / Math.max(1, sub);
    for (var st = 0; st < sub; st++) {
      // forces : panaches denses qui descendent, convection, agitateur, turbulence douce
      var A = this.agitation, t = this.t;
      for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
        i = y * GW + x; if (!m[i]) { u[i] = v[i] = 0; continue; }
        v[i] += this.rho[i] * 40 * h;
        if (bouillir || fremir) { var cxn = (x + 0.5) / GW - 0.5; v[i] += (Math.abs(cxn) < 0.18 ? -1 : 0.4) * (bouillir ? 30 : 8) * h * (y / GH); }
        if (A > 0) { u[i] += A * 26 * Math.sin(6.283 * (y / GH * 1.3 + t * 0.9)) * h; v[i] += A * 10 * Math.cos(6.283 * (x / GW + t * 0.7)) * h; }
        if (this.tourbillon > 0) { var cx2 = (x + 0.5) / GW - 0.5, cy2 = (y + 0.5) / GH - 0.55; u[i] += -cy2 * 30 * this.tourbillon * h; v[i] += cx2 * 30 * this.tourbillon * h; }
        if (agitMvt > 0) { u[i] += agitMvt * 40 * (Math.random() - 0.5) * h; v[i] += agitMvt * 40 * (Math.random() - 0.5) * h; }
        u[i] *= 0.985; v[i] *= 0.985;
      }
      this.projeter();
      this.advecter(h);
      this.rho.forEach(function (r, k, a) { a[k] = r * 0.995; });
    }
    // fondu : converge vers la teinte déclarée (les écarts de la grille s'éteignent)
    var fd = this.fondu, kmix = 1 - Math.exp(-dt * (0.012 + 0.5 * this.agitation + 0.8 * agitMvt + (bouillir ? 0.25 : 0)));
    if (fd) {
      fd.t += dt;
      if (fd.front === 'uniforme') kmix = Math.max(kmix, 1 - Math.exp(-dt * 3.5 / fd.duree));
      if (fd.front === 'haut' || fd.front === 'bas' || fd.front === 'vague') {
        var fp = fd.t / fd.duree;
        for (i = 0; i < n; i++) { if (!m[i]) continue; var gy = (i / GW | 0) / GH; var pos = fd.front === 'haut' ? gy : 1 - gy; if (fd.front === 'vague') pos = Math.abs(gy - 0.5) * 2; var kk = pos < fp ? 1 - Math.exp(-dt * 6) : 0; this.decroitre(i, kk); }
      }
      if (fd.t > fd.duree * 1.5 && fd.front !== 'lent') this.fondu = { t: 0, duree: 40, front: 'lent' };
    }
    if (!fd || fd.front === 'uniforme' || fd.front === 'lent') for (i = 0; i < n; i++) if (m[i]) this.decroitre(i, kmix);
    // précipité : sédimentation vers le fond
    if (this.precSusp > 0.0005) this.sedimenter(dt);
    // envoi
    var a = this.bufA, b = this.bufB, mx = 0;
    for (i = 0; i < n; i++) {
      a[i * 4] = this.aR[i]; a[i * 4 + 1] = this.aG[i]; a[i * 4 + 2] = this.aB[i]; a[i * 4 + 3] = this.tr[i];
      b[i * 4] = this.pr[i]; b[i * 4 + 1] = this.fl[i];
      mx = Math.max(mx, Math.abs(u[i]) + Math.abs(v[i]), Math.abs(this.aR[i]) + Math.abs(this.aG[i]) + Math.abs(this.aB[i]) + Math.abs(this.tr[i]));
    }
    // dilatation d'une rangée au-delà du masque (le filtrage linéaire ne mélange pas les bords avec du vide)
    for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
      i = y * GW + x; if (m[i]) continue;
      var j = x > 0 && m[i - 1] ? i - 1 : x < GW - 1 && m[i + 1] ? i + 1 : y < GH - 1 && m[i + GW] ? i + GW : -1;
      if (j >= 0) { for (var c = 0; c < 4; c++) { a[i * 4 + c] = a[j * 4 + c]; b[i * 4 + c] = b[j * 4 + c]; } }
    }
    var gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texA); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.FLOAT, a);
    gl.bindTexture(gl.TEXTURE_2D, this.texB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, GH, gl.RGBA, gl.FLOAT, b);
    if (mx < 0.004 && !this.fondu) this.actif -= dt; else this.actif = 2;
    if (this.fondu && this.fondu.front === 'lent' && mx < 0.004) this.fondu = null;
  };
  P.decroitre = function (i, k) {
    if (k <= 0) return; var q = 1 - k;
    this.aR[i] *= q; this.aG[i] *= q; this.aB[i] *= q; this.tr[i] *= q; this.fl[i] *= q;
  };
  P.projeter = function () {
    var GW = this.GW, GH = this.GH, m = this.masque, u = this.u, v = this.v, p = this.p, dv = this.dv, i, x, y;
    for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
      i = y * GW + x; if (!m[i]) { dv[i] = 0; p[i] = 0; continue; }
      var uR = x < GW - 1 && m[i + 1] ? u[i + 1] : -u[i], uL = x > 0 && m[i - 1] ? u[i - 1] : -u[i];
      var vB = y < GH - 1 && m[i + GW] ? v[i + GW] : -v[i], vT = y > 0 && m[i - GW] ? v[i - GW] : 0;   // surface libre en haut
      dv[i] = 0.5 * (uR - uL + vB - vT);
    }
    for (var it = 0; it < 14; it++) {
      for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
        i = y * GW + x; if (!m[i]) continue;
        var pc = p[i], s = 0;
        s += x < GW - 1 && m[i + 1] ? p[i + 1] : pc; s += x > 0 && m[i - 1] ? p[i - 1] : pc;
        s += y < GH - 1 && m[i + GW] ? p[i + GW] : pc; s += y > 0 && m[i - GW] ? p[i - GW] : 0;
        p[i] = (s - dv[i]) * 0.25;
      }
    }
    for (y = 0; y < GH; y++) for (x = 0; x < GW; x++) {
      i = y * GW + x; if (!m[i]) continue;
      var pc2 = p[i], pR = x < GW - 1 && m[i + 1] ? p[i + 1] : pc2, pL = x > 0 && m[i - 1] ? p[i - 1] : pc2, pB = y < GH - 1 && m[i + GW] ? p[i + GW] : pc2, pT = y > 0 && m[i - GW] ? p[i - GW] : 0;
      u[i] -= 0.5 * (pR - pL); v[i] -= 0.5 * (pB - pT);
    }
  };
  P.advecter = function (h) {
    var GW = this.GW, GH = this.GH, m = this.masque, u = this.u, v = this.v, tmp = this.tmp, self = this;
    function lire(f, X, Y, def) {
      X = clamp(X, 0, GW - 1.001); Y = clamp(Y, 0, GH - 1.001);
      var x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, i = y0 * GW + x0;
      var a = m[i] ? f[i] : def, b = m[i + 1] ? f[i + 1] : def, c = m[i + GW] ? f[i + GW] : def, d = m[i + GW + 1] ? f[i + GW + 1] : def;
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    }
    var champs = [this.aR, this.aG, this.aB, this.tr, this.pr, this.fl, this.rho, u, v];
    var bx = new Float32Array(this.n), by = new Float32Array(this.n);
    for (var i = 0; i < this.n; i++) { if (!m[i]) continue; var x = i % GW, y = (i / GW) | 0; bx[i] = x - h * u[i]; by[i] = y - h * v[i]; }
    for (var c = 0; c < champs.length; c++) {
      var f = champs[c];
      for (i = 0; i < this.n; i++) { if (!m[i]) { tmp[i] = 0; continue; } tmp[i] = lire(f, bx[i], by[i], f[i]); }
      // légère diffusion
      for (i = 0; i < this.n; i++) {
        if (!m[i]) continue; var x2 = i % GW, s = tmp[i] * 4, k = 4;
        if (x2 > 0 && m[i - 1]) s += tmp[i - 1]; else s += tmp[i];
        if (x2 < GW - 1 && m[i + 1]) s += tmp[i + 1]; else s += tmp[i];
        if (i >= GW && m[i - GW]) s += tmp[i - GW]; else s += tmp[i];
        if (i < this.n - GW && m[i + GW]) s += tmp[i + GW]; else s += tmp[i];
        f[i] = s / (k + 4);
      }
    }
  };
  P.sedimenter = function (dt) {
    var GW = this.GW, GH = this.GH, m = this.masque, pr = this.pr, vs = GH / Math.max(0.3, this.sedimente) * dt * (this.agitation > 0.2 || this.tourbillon > 1 ? 0.1 : 1), x, y, i, depot = 0, tot = 0;
    for (y = GH - 1; y >= 0; y--) for (x = 0; x < GW; x++) {
      i = y * GW + x; if (!m[i] || pr[i] <= 0) continue;
      var mv = pr[i] * Math.min(1, vs);
      var j = i + GW;
      if (y < GH - 1 && m[j]) { pr[j] += mv; pr[i] -= mv; }
      else { pr[i] -= mv; depot += mv; }
    }
    for (i = 0; i < this.n; i++) tot += pr[i];
    var avant = this.precSusp;
    if (tot + depot > 1e-6) this.precSusp = this.precTotal * tot / (tot + depot + this.depotCumul || 1);
    this.depotCumul = (this.depotCumul || 0) + depot;
    var frac = this.depotCumul / Math.max(1e-6, this.depotCumul + tot);
    var sedV = this.precTotal * 3 * frac;   // un précipité tassé occupe environ 3 mL par gramme
    if (Math.abs(sedV - (this.sedV || 0)) > 0.05) { this.sedV = sedV; this.solSale = true; }
    if (tot < 1e-4) this.precSusp = 0;
    this.actif = 2; return avant;
  };

  P.oscillation = function (dt) {
    var o = this.osc; o.t += dt;
    if (o.cycles != null && o.t > o.cycles * o.periode) { this.osc = null; return; }
    if (this.spec.vueDessus && o.front === 'ondes') { this.bzPas(dt); return; }
    // en volume : la couleur passe d'une étape à l'autre, d'abord en un point puis partout
    var n = o.couleurs.length, ph = (o.t / o.periode) % 1, kf = ph * n, k = Math.floor(kf), f = kf - k;
    var e = Math.min(1, f / 0.18), A = absorbance(o.couleurs[k % n]), B = absorbance(o.couleurs[(k + n - 1) % n]);
    var cc = this.coucheGrille; if (!cc) return;
    var cible = [B[0] + (A[0] - B[0]) * e, B[1] + (A[1] - B[1]) * e, B[2] + (A[2] - B[2]) * e];
    cc.a = cible; this.actif = 2;
  };
  P.bzPas = function (dt) {   // milieu excitable de Barkley : ondes concentriques et spirales (réaction de Belooussov-Jabotinski vue de dessus)
    var GW = this.GW, GH = this.GH, m = this.masque, U = this.bz, V = this.bzv, o = this.osc, i, x, y, n = this.n;
    var a = 0.8, b = 0.05, eps = 0.016, D = 0.55, h = 0.012;
    function tache(px, py, r) { for (var k = 0; k < n; k++) { var xx = k % GW, yy = (k / GW) | 0; if (m[k] && Math.hypot(xx - px, yy - py) < r) U[k] = 1; } }
    if (!o.init) {
      o.init = true;
      // une onde brisée (demi-front avec sa queue réfractaire) s'enroule en spirale ; deux centres pulsants font des cibles
      for (i = 0; i < n; i++) { x = i % GW; y = (i / GW) | 0; if (!m[i]) continue; if (y > GH * 0.45 && y < GH * 0.45 + 2 && x < GW * 0.52) U[i] = 1; if (y >= GH * 0.45 - 5 && y <= GH * 0.45 && x < GW * 0.52) V[i] = 0.9; }
      o.centres = [[GW * 0.72, GH * 0.3], [GW * 0.3, GH * 0.75]]; o.cl = 0;
    }
    o.cl += dt; if (o.cl > o.periode) { o.cl = 0; o.centres.forEach(function (c) { tache(c[0], c[1], 2.2); }); if (Math.random() < 0.25) tache(4 + Math.random() * (GW - 8), 4 + Math.random() * (GH - 8), 2); }
    var steps = Math.min(20, Math.max(1, Math.round(dt * 0.9 / h)));
    var tmp = this.tmp;
    for (var s2 = 0; s2 < steps; s2++) {
      for (i = 0; i < n; i++) {
        if (!m[i]) continue; x = i % GW;
        var c = U[i], l = x > 0 && m[i - 1] ? U[i - 1] : c, r = x < GW - 1 && m[i + 1] ? U[i + 1] : c, t = i >= GW && m[i - GW] ? U[i - GW] : c, bo = i < n - GW && m[i + GW] ? U[i + GW] : c;
        var uth = (V[i] + b) / a;
        tmp[i] = clamp(c + h * (c * (1 - c) * (c - uth) / eps + D * (l + r + t + bo - 4 * c)), 0, 1);
        V[i] += h * (c - V[i]);
      }
      for (i = 0; i < n; i++) if (m[i]) U[i] = tmp[i];
    }
    var cc = this.coucheGrille; if (!cc) return;
    var A0 = absorbance(o.couleurs[0]), A1 = absorbance(o.couleurs[1] || o.couleurs[0]);
    cc.a = A0;
    // front bleu net, queue qui pâlit (le catalyseur se réduit à nouveau)
    for (i = 0; i < n; i++) { if (!m[i]) continue; var w = clamp(Math.max(U[i] * 1.8, V[i] * 0.75 - 0.12), 0, 1); this.aR[i] = (A1[0] - A0[0]) * w; this.aG[i] = (A1[1] - A0[1]) * w; this.aB[i] = (A1[2] - A0[2]) * w; this.tr[i] = 0; this.pr[i] = 0; }
    this.fondu = null; this.actif = 2;
  };

  /* ---------- solides peints ---------- */
  P.fondDe = function (ix) {   // y du fond intérieur à l'abscisse ix (dessin)
    var y = this.y1; for (var i = this.rows.length - 1; i >= 0; i--) { var r = this.rows[i]; if (ix >= r.xg && ix <= r.xd) return r.y; }
    return y;
  };
  P.peindre = function () {
    this.solSale = false; this.derniereToile = this.t;
    var g = this.ctx, sc = this.sc, cv = this.toile, rnd = graine(this.graine), self = this;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(sc, 0, 0, sc, 0, 0);
    var cxm = (this.gx0 + this.gx1) / 2, Wd = this.gx1 - this.gx0, ppc = 1 / this.cm;
    // découpe au profil intérieur
    g.save(); g.beginPath();
    this.rows.forEach(function (r, i) { if (i === 0) g.moveTo(r.xg, r.y); else g.lineTo(r.xg, r.y); });
    for (var i = this.rows.length - 1; i >= 0; i--) g.lineTo(this.rows[i].xd, this.rows[i].y);
    g.closePath(); g.clip();
    this.solidesPos = [];
    function css(c, k) { var s = S.css(c.map(function (v) { return Math.min(1, v * (k == null ? 1 : k)); })); return s; }
    // hauteur d'un volume posé au fond (mL → px de dessin), section circulaire
    function hauteurPour(V) {
      var acc = 0, y = self.y1;
      for (var k = 0; k < 400 && y > self.y0; k++) { var w = self.largeur(y), R = (w[1] - w[0]) / 2 * self.cm; acc += Math.PI * R * R * self.cm; if (acc >= V) break; y -= 1; }
      return self.y1 - y;
    }
    // sédiment du précipité
    var hs = 0;
    if (this.sedV > 0.05) {
      hs = Math.min(hauteurPour(this.sedV), (this.y1 - this.y0) * 0.6);
      var c = this.precC, gr = g.createLinearGradient(0, this.y1 - hs, 0, this.y1);
      gr.addColorStop(0, css(c, 0.8)); gr.addColorStop(1, css(c, 0.55));
      g.fillStyle = gr; g.beginPath(); g.moveTo(this.gx0 - 2, this.y1 + 2);
      for (var x = this.gx0; x <= this.gx1; x += Wd / 24) { var yb = Math.min(this.fondDe(x), this.y1); g.lineTo(x, Math.min(yb, this.y1 - hs + Math.sin(x * 0.4) * 0.6 * ppc * 0.05)); }
      g.lineTo(this.gx1 + 2, this.y1 + 2); g.closePath(); g.fill();
      for (var k2 = 0; k2 < 60; k2++) { g.fillStyle = 'rgba(255,255,255,' + (0.08 + rnd() * 0.1) + ')'; g.fillRect(this.gx0 + rnd() * Wd, this.y1 - rnd() * hs, 0.8, 0.8); }
    }
    this.sedH = hs;
    var base = this.y1 - hs;
    this.solides.forEach(function (s, idx) {
      var col = S.lin(s.couleur || '#dddddd'), q = Math.max(0.01, s.q);
      if (s.type === 'precipite') return;
      if (s.type === 'poudre' || s.type === 'grains' || !s.type) {
        var hh = Math.min(hauteurPour(q * 1.1) * 1.2, (self.y1 - self.y0) * 0.5), larg = Math.min(Wd * 0.95, Math.max(Wd * 0.35, hh * 5));
        g.beginPath(); g.moveTo(cxm - larg / 2, base + 2);
        for (var t = 0; t <= 1.0001; t += 0.05) { var xx = cxm - larg / 2 + t * larg, bell = Math.exp(-Math.pow((t - 0.5) / 0.28, 2)); g.lineTo(xx, base - hh * bell + (rnd() - 0.5) * 0.6); }
        g.lineTo(cxm + larg / 2, base + 2); g.closePath();
        var gr2 = g.createLinearGradient(0, base - hh, 0, base); gr2.addColorStop(0, css(col, 1.05)); gr2.addColorStop(1, css(col, 0.7));
        g.fillStyle = gr2; g.fill();
        for (var k = 0; k < (s.type === 'grains' ? 90 : 160); k++) { var gx = cxm + (rnd() - 0.5) * larg * 0.9, b2 = Math.exp(-Math.pow((gx - cxm) / (larg * 0.28), 2)), gy = base - rnd() * hh * b2; g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.18)'; var sz = s.type === 'grains' ? 1.6 : 0.7; g.fillRect(gx, gy, sz, sz); }
        self.solidesPos.push([cxm, base - hh * 0.3, larg * 0.6, hh]);
        base -= hh * 0.25;
      } else if (s.type === 'morceau') {
        var r = Math.max(2, Math.cbrt(q) * 0.55 * ppc), yc = s.flotte && self.niv ? null : base - r * 0.7;
        if (yc == null) { var sIm = self.versImage(self.x, self.niv.s); yc = sIm[1] + r * 0.2; }
        var xc = cxm + (idx % 3 - 1) * r * 1.6;
        var gr3 = g.createRadialGradient(xc - r * 0.3, yc - r * 0.4, r * 0.1, xc, yc, r * 1.1); gr3.addColorStop(0, css(col, 1.3)); gr3.addColorStop(1, css(col, 0.55));
        g.fillStyle = gr3; g.beginPath(); g.ellipse(xc, yc, r * 1.15, r * 0.8, 0.1, 0, 6.283); g.fill();
        self.solidesPos.push([xc, yc, r * 2, r]);
      } else if (s.type === 'ruban') {
        g.strokeStyle = css(col, 1.1); g.lineWidth = 0.12 * ppc; g.beginPath();
        for (var t2 = 0; t2 <= 1; t2 += 0.05) { var xx2 = cxm + Math.sin(t2 * 9) * Wd * 0.15, yy2 = base - 2 - t2 * Math.min(4 * ppc, (self.y1 - self.y0) * 0.6); if (t2 === 0) g.moveTo(xx2, yy2); else g.lineTo(xx2, yy2); }
        g.stroke(); self.solidesPos.push([cxm, base - 2 * ppc, Wd * 0.3, 4 * ppc]);
      } else if (s.type === 'gel') {
        var hg = hauteurPour(q); g.fillStyle = css(col, 1) .replace('#', '#'); g.globalAlpha = 0.55; g.fillRect(self.gx0, base - hg, Wd, hg); g.globalAlpha = 1;
      } else if (s.type === 'flotte' && self.niv) {
        var sIm2 = self.versImage(self.x, self.niv.s), yf = sIm2[1];
        g.fillStyle = css(col, 1); for (var k3 = 0; k3 < 220; k3++) { var fx2 = self.gx0 + rnd() * Wd; g.fillRect(fx2, yf - 0.4 + rnd() * 1.4, 0.9, 0.9); }
      } else if (s.type === 'cristaux') {
        self.dessinerCristaux(g, s.motif || 'prismes', col, Math.min(1, Math.cbrt(q / 5)), base, rnd, 1);
      }
    });
    // front de cristallisation (effet)
    if (this.cristal) { var cr = this.cristal, pg = Math.min(1, cr.t / Math.max(0.1, cr.duree)); this.dessinerCristaux(g, cr.motif, S.lin(cr.couleur || '#f4f4f0'), 1, base, graine(this.graine + 7), pg, cr.depart); }
    g.restore();
    var gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.texSol);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  };
  // cristaux : facettes éclairées (prismes, cubes), aiguilles en gerbes, dendrites en arbre
  P.dessinerCristaux = function (g, motif, col, taille, base, rnd, prog, depart) {
    var self = this, Wd = this.gx1 - this.gx0, Hd = this.y1 - this.y0, ppc = 1 / this.cm;
    function c(k, a) { return 'rgba(' + col.map(function (v) { return Math.round(255 * Math.pow(Math.min(1, v * k), 1 / 2.2)); }).join(',') + ',' + (a == null ? 1 : a) + ')'; }
    var surfY = this.niv ? this.versImage(this.x, this.niv.s)[1] : this.y0;
    if (motif === 'aiguilles') {
      // glace chaude : depuis un germe, un éventail d'aiguilles qui se ramifient ; derrière le front, la masse devient blanche
      var gx = depart === 'surface' ? (this.gx0 + this.gx1) / 2 : depart === 'parois' ? this.gx0 + 2 : (this.gx0 + this.gx1) / 2;
      var gy = depart === 'surface' ? surfY + 2 : this.y1 - 2, Lmax = Math.hypot(Wd, this.y1 - surfY) * 1.15, front = Lmax * prog;
      var cone = depart === 'surface' ? [0.15, Math.PI - 0.15] : [-Math.PI + 0.1, -0.1];
      if (front > 0) {
        var gm = g.createRadialGradient(gx, gy, 0, gx, gy, Math.max(1, front));
        gm.addColorStop(0, c(1.15, 0.95)); gm.addColorStop(0.7, c(1.1, 0.75)); gm.addColorStop(0.92, c(1, 0.3)); gm.addColorStop(1, c(1, 0));
        g.fillStyle = gm; g.fillRect(this.gx0, surfY, Wd, this.y1 - surfY);
      }
      g.lineCap = 'round';
      var self3 = this;
      function aiguille(x0, y0, ang, L, d0, ep, prof) {
        var vis = Math.min(L, front - d0); if (vis <= 0) return;
        var x1 = x0 + Math.cos(ang) * vis, y1 = y0 + Math.sin(ang) * vis;
        g.strokeStyle = c(1.3, 0.9); g.lineWidth = ep * 1.6; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        g.strokeStyle = c(1.8, 0.5); g.lineWidth = ep * 0.35; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        if (prof < 2) for (var q = 0; q < 3; q++) { var f = 0.25 + rnd() * 0.6, sgn = rnd() < 0.5 ? -1 : 1; aiguille(x0 + Math.cos(ang) * L * f, y0 + Math.sin(ang) * L * f, ang + sgn * (0.5 + rnd() * 0.4), L * (0.3 + rnd() * 0.3), d0 + L * f, ep * 0.6, prof + 1); }
      }
      for (var k = 0; k < 26; k++) { var an = cone[0] + (cone[1] - cone[0]) * (k + rnd()) / 26; aiguille(gx, gy, an, Lmax * (0.55 + 0.45 * rnd()) * taille, 0, 0.9 + rnd() * 0.8, 0); }
    } else if (motif === 'dendrites' || motif === 'arbre') {
      // arbre de Diane : branches métalliques qui poussent vers le haut et se ramifient
      g.lineCap = 'round';
      var self2 = this;
      function branche(x, y, ang, L, ep, prof) {
        if (prof > 6 || L < 0.6) return;
        var x2 = x + Math.cos(ang) * L, y2 = y + Math.sin(ang) * L;
        var grd = g.createLinearGradient(x, y, x2, y2); grd.addColorStop(0, c(1.3)); grd.addColorStop(1, c(0.7));
        g.strokeStyle = grd; g.lineWidth = ep; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        var nb = 2 + (rnd() < 0.4 ? 1 : 0);
        for (var b = 0; b < nb; b++) branche(x2, y2, ang + (rnd() - 0.5) * 1.6, L * (0.55 + rnd() * 0.25), ep * 0.7, prof + 1);
      }
      var tiges = depart === 'point' ? 1 : 3;
      for (var t = 0; t < tiges; t++) branche(this.gx0 + Wd * (0.3 + 0.4 * rnd()), this.y1 - 1, -Math.PI / 2 + (rnd() - 0.5) * 0.5, Hd * 0.22 * prog * taille, 1.6 * taille + 0.3, 0);
    } else {
      // prismes, cubes, géodes : facettes à trois tons
      var nb2 = Math.round(14 + 20 * taille), cubes = motif === 'cubes';
      var pos = depart === 'parois' || motif === 'geode' ? 'parois' : 'fond';
      for (var i = 0; i < nb2; i++) {
        var p = Math.min(1, prog * (1 + rnd() * 0.5) - rnd() * 0.3); if (p <= 0) continue;
        var s = (0.35 + rnd() * 0.65) * (cubes ? 0.45 : 0.6) * ppc * taille * p, x, y;
        if (pos === 'parois') { var yy = this.y0 + Hd * (0.2 + 0.8 * rnd()), w = this.largeur(yy); x = rnd() < 0.5 ? w[0] + s * 0.4 : w[1] - s * 0.4; y = yy; }
        else { x = this.gx0 + Wd * (0.1 + 0.8 * rnd()); y = Math.min(this.fondDe(x), base) - s * 0.3; }
        var r = rnd() * 6.283;
        g.save(); g.translate(x, y); g.rotate(cubes ? (rnd() - 0.5) * 0.6 : r);
        if (cubes) {
          g.fillStyle = c(1.15, 0.95); g.fillRect(-s / 2, -s / 2, s, s);
          g.fillStyle = c(1.5, 0.9); g.beginPath(); g.moveTo(-s / 2, -s / 2); g.lineTo(-s / 4, -s * 0.75); g.lineTo(s * 0.75, -s * 0.75); g.lineTo(s / 2, -s / 2); g.fill();
          g.fillStyle = c(0.75, 0.95); g.beginPath(); g.moveTo(s / 2, -s / 2); g.lineTo(s * 0.75, -s * 0.75); g.lineTo(s * 0.75, s / 4); g.lineTo(s / 2, s / 2); g.fill();
        } else {
          var l = s * (1.2 + rnd()), e = s * 0.45;
          g.fillStyle = c(0.8, 0.92); g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(-l / 2 + e, -e); g.lineTo(l / 2 - e, -e); g.lineTo(l / 2, 0); g.lineTo(l / 2 - e, e); g.lineTo(-l / 2 + e, e); g.closePath(); g.fill();
          g.fillStyle = c(1.6, 0.55); g.beginPath(); g.moveTo(-l / 2, 0); g.lineTo(-l / 2 + e, -e); g.lineTo(l / 2 - e, -e); g.lineTo(l / 2, 0); g.closePath(); g.fill();
          g.strokeStyle = c(2, 0.6); g.lineWidth = 0.3; g.beginPath(); g.moveTo(-l / 2 + e, -e); g.lineTo(l / 2 - e, -e); g.stroke();
        }
        g.restore();
      }
    }
  };

  /* ---------- uniformes pour le rendu ---------- */
  P.uniformes = function (ctx) {
    var M = this.matrice(), m = M.m, niv = this.niv || { s: 0, levs: [0] }, NC = Math.min(4, this.couches.length);
    var lev = new Float32Array(4), abs = new Float32Array(16), alb = new Float32Array(16), flu = new Float32Array(16);
    for (var i = 0; i < NC; i++) {
      var c = this.couches[i]; lev[i] = niv.levs[i] != null ? niv.levs[i] : niv.s;
      abs.set([c.a[0], c.a[1], c.a[2], c.s], i * 4); alb.set([c.alb[0], c.alb[1], c.alb[2], 1], i * 4);
      flu.set([c.fl[0], c.fl[1], c.fl[2], c.flk], i * 4);
    }
    var fl = [0, 0, 0], fk = 0;
    if (this.lumi) { fl = this.lumi.c; fk = this.lumi.k * (this.lumi.env || 0); }
    var R = (this.gx1 - this.gx0) * 0.5 * this.echelle;
    var ppc = this.pxParCm();
    var verre = this.spec.verre === 'ambre' ? [0.8, 0.5, 0.22] : this.spec.verre === 'plastique' ? [0.95, 0.96, 0.95] : [0.94, 0.96, 0.95];
    return {
      uProf: this.texProf, uGA: this.texA, uGB: this.texB, uSol: this.texSol,
      uPY: [this.y0, this.y1, this.L, this.H], uGR: [this.gx0, this.y0, this.gx1, this.y1], uCm: this.cm, uEch: this.echelle,
      uSurf: [niv.s, Math.tan(this.pente), this.x, this.agitation * 0.22 * R],
      uMen: 0.12 * ppc, uCap: 0.25 * ppc, uVide: this.volVis < 0.05 && !this.spec.vueDessus ? 1 : 0, uDessus: this.spec.vueDessus ? Math.max(0.15, (this.volVis || 0) > 0 ? 0.5 : 0) : 0,
      uBuee: this.buee, uOnde: Math.min(3, this.onde) * 0.6, uNC: Math.max(1, NC), uLev: lev, uAbs: abs, uAlb: alb, uFlu: flu, uGL: this.gl_ < 0 ? 0 : this.gl_,
      uPrecC: this.precC, uPaillettes: this.paillettes, uPrecK: 5, uFluoC: fl, uFluoK: fk, uVerre: verre,
      uM: [m[0], m[1], m[2], m[3]], uTr: M.t, uTaille: [this.L, this.H], uBord: [this.gx0 - 1, this.y0 - 1, this.gx1 + 1, this.y1 + 1]
    };
  };
  P.liberer = function () { var gl = this.gl; [this.texProf, this.texA, this.texB, this.texSol].forEach(function (t) { if (t) gl.deleteTexture(t); }); };

  LBFX._Recipient = Recipient;
  LBFX._absorbance = absorbance;
})();
