/* Voyages — Laboratoire · moteur des réactions visuelles (B) : l'air de la pièce.
   Un fluide 2D sur le GPU à la définition réduite (fumées, gaz colorés, vapeur, brouillard lourd, flammes, chaleur),
   « stable fluids » avec advection de Runge-Kutta 2 et confinement de la vorticité, comme briques/feu ; combustion simplifiée
   (combustible → chaleur → suie), couleur des flammes par les sels, aspiration de la hotte, plan de travail infranchissable.
   Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};

  LBFX._Fluide = function (kit, G) {
    var gl = kit.gl, F = G.F;
    var P = { advect: kit.prog(F.advect), advect3: kit.prog(F.advect3), curl: kit.prog(F.curl), force: kit.prog(F.force), div: kit.prog(F.div), jacobi: kit.prog(F.jacobi), grad: kit.prog(F.grad) };
    var self = { N: [1, 1], cellPx: 8, iters: 18 };
    var V, Sm, Fh, C, curl, div, pr;
    var bufSA = new Float32Array(64), bufSB = new Float32Array(64), bufSC = new Float32Array(64), bufSD = new Float32Array(64);

    self.taille = function (wCss, hCss, cellPx) {
      var nx = Math.max(16, Math.round(wCss / cellPx)), ny = Math.max(16, Math.round(hCss / cellPx));
      if (V && nx === self.N[0] && ny === self.N[1]) return;
      [V, Sm, Fh, C, curl, div, pr].forEach(function (t) { kit.liberer(t); });
      self.N = [nx, ny]; self.cellPx = cellPx; self.w = wCss; self.h = hCss;
      V = kit.double(nx, ny, 'rgba16f'); Sm = kit.double(nx, ny, 'rgba16f'); Fh = kit.double(nx, ny, 'rgba16f'); C = kit.double(nx, ny, 'rgba16f');
      curl = kit.cible(nx, ny, 'rgba16f'); div = kit.cible(nx, ny, 'rgba16f'); pr = kit.double(nx, ny, 'rgba16f');
      self.vide = true;
    };
    // sources : [{x, y (px CSS), r (px), sorte, vx, vy (px/s), fumee, chaleur, couleur [rgb], combustible, flamme [rgb], part}]
    self.etape = function (dt, sources, o) {
      var nx = self.N[0], ny = self.N[1], tx = [1 / nx, 1 / ny], k = 1 / self.cellPx, ns = Math.min(16, sources.length);
      if (!ns && self.vide) return;
      self.vide = false;
      for (var i = 0; i < 16; i++) {
        var s = sources[i] || {};
        bufSA.set([(s.x || 0) * k, (s.y || 0) * k, Math.max(0.7, (s.r || 8) * k), s.sorte || 0], i * 4);
        bufSB.set([(s.vx || 0) * k, (s.vy || 0) * k, s.fumee || 0, s.chaleur || 0], i * 4);   // y écran (vers le bas) : le nuanceur retourne
        var c = s.couleur || [0.8, 0.8, 0.8]; bufSC.set([c[0], c[1], c[2], s.combustible || 0], i * 4);
        var f = s.flamme || [0, 0, 0]; bufSD.set([f[0], f[1], f[2], s.part || 0], i * 4);
      }
      var srcU = { uNS: ns, uSA: bufSA, uSB: bufSB, uSC: bufSC, uSD: bufSD };
      var sol = o.sol != null ? o.sol * k : ny + 10;
      var hot = o.hotte ? [o.hotte.x * k, o.hotte.y * k, o.hotte.l * k, o.hotte.h * k] : [0, 0, 0, 0];
      kit.plein(P.curl, curl, { uVel: V.a, uTx: tx });
      kit.plein(P.force, V.b, Object.assign({ uVel: V.a, uCurl: curl, uF: Fh.a, uS: Sm.a, uTx: tx, uN: [nx, ny], uDt: dt, uVort: 14, uFlot: 55, uLourd: 22, uSol: sol, uT: o.t, uTurb: 28, uHotte: hot, uAsp: o.hotte ? (o.hotte.aspiration == null ? 0.8 : o.hotte.aspiration) : 0 }, srcU));
      V.swap();
      kit.plein(P.div, div, { uVel: V.a, uTx: tx });
      for (i = 0; i < self.iters; i++) { kit.plein(P.jacobi, pr.b, { uP: pr.a, uD: div, uTx: tx }); pr.swap(); }
      kit.plein(P.grad, V.b, { uP: pr.a, uVel: V.a, uTx: tx }); V.swap();
      kit.plein(P.advect, V.b, { uVel: V.a, uSrc: V.a, uTx: tx, uDt: dt, uKeep: 0.995 }); V.swap();
      kit.plein(P.advect3, [Sm.b, Fh.b, C.b], Object.assign({ uVel: V.a, uS: Sm.a, uF: Fh.a, uC: C.a, uTx: tx, uN: [nx, ny], uDt: dt, uSol: sol, uT: o.t, uKeep: [0.9965, 0.965, 0.985, 0.975] }, srcU));
      Sm.swap(); Fh.swap(); C.swap();
    };
    self.textures = function () { return { S: Sm.a, F: Fh.a, C: C.a, N: self.N }; };
    self.vider = function () { [V, Sm, Fh, C, pr].forEach(function (d) { kit.vider(d.a); kit.vider(d.b); }); self.vide = true; };
    self.liberer = function () { [V, Sm, Fh, C, curl, div, pr].forEach(function (t) { kit.liberer(t); }); };
    return self;
  };
})();
