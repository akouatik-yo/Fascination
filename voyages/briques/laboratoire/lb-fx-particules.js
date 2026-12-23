/* Voyages — Laboratoire · moteur des réactions visuelles (B) : particules, mousse, arcs, filets, flaques.
   Étincelles en segments doux étirés par la vitesse, couleur du corps noir qui refroidit, rebond sur la paillasse (briques/feu,
   briques/artifice) ; mousse en boules collantes (voisinage par grille de hachage, viscosité XSPH) dessinée comme une surface
   continue ; arcs électriques par déplacement du point milieu avec ramifications ; filet de liquide balistique dont la section
   suit la conservation du débit, qui se rompt en gouttes quand il s'amincit. Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};
  var S = LBFX._S;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // table du corps noir pour le processeur (1 000 → 3 600 K)
  var CN = []; for (var i = 0; i < 53; i++) { var T = 1000 + i * 50, c = S.cn(T), lum = Math.pow(T / 1800, 3.2); CN.push([c[0] * lum, c[1] * lum, c[2] * lum]); }
  function corpsNoir(T, out) { var f = clamp((T - 1000) / 50, 0, 51.999), k = f | 0, t = f - k, a = CN[k], b = CN[k + 1]; out[0] = a[0] + (b[0] - a[0]) * t; out[1] = a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t; }
  LBFX._corpsNoir = corpsNoir;

  /* ---------- particules libres ---------- */
  LBFX._Particules = function (cap) {
    cap = cap || 9000;
    var A = {}, n = 0, champs = ['x', 'y', 'vx', 'vy', 'vie', 'vie0', 'taille', 'sorte', 'r', 'g', 'b', 'k', 'frein', 'grav', 'temp', 'refroid', 'rebond', 'rot', 'vrot', 'etire', 'solo'];
    champs.forEach(function (c) { A[c] = new Float32Array(cap); });
    var tmp = [0, 0, 0];
    var self = { A: A, get n() { return n; } };
    self.ajouter = function (o) {
      if (n >= cap) return -1; var i = n++;
      A.x[i] = o.x; A.y[i] = o.y; A.vx[i] = o.vx || 0; A.vy[i] = o.vy || 0; A.vie[i] = A.vie0[i] = o.vie || 1; A.taille[i] = o.taille || 1.5; A.sorte[i] = o.sorte || 0;
      var c = o.c || [1, 1, 1]; A.r[i] = c[0]; A.g[i] = c[1]; A.b[i] = c[2]; A.k[i] = o.k == null ? 1 : o.k;
      A.frein[i] = o.frein || 0; A.grav[i] = o.grav == null ? 1 : o.grav; A.temp[i] = o.temp || 0; A.refroid[i] = o.refroid || 0; A.rebond[i] = o.rebond || 0;
      A.rot[i] = o.rot || 0; A.vrot[i] = o.vrot || 0; A.etire[i] = o.etire == null ? 1 : o.etire; A.solo[i] = o.solo != null ? o.solo : Math.random() * Math.random() * 40;   // la paillasse a une profondeur : chacun retombe à sa distance
      return i;
    };
    self.etape = function (dt, g, sol) {
      for (var i = 0; i < n; i++) {
        A.vie[i] -= dt;
        if (A.vie[i] <= 0) { n--; for (var c = 0; c < champs.length; c++) A[champs[c]][i] = A[champs[c]][n]; i--; continue; }
        var fr = Math.exp(-A.frein[i] * dt);
        A.vx[i] *= fr; A.vy[i] = A.vy[i] * fr + g * A.grav[i] * dt;
        A.x[i] += A.vx[i] * dt; A.y[i] += A.vy[i] * dt; A.rot[i] += A.vrot[i] * dt;
        if (sol != null && A.y[i] > sol + A.solo[i] && A.vy[i] > 0) {
          if (A.rebond[i] > 0) { A.y[i] = sol + A.solo[i]; A.vy[i] *= -A.rebond[i]; A.vx[i] *= 0.7; A.vrot[i] *= 0.5; if (Math.abs(A.vy[i]) < 20) { A.vy[i] = 0; A.grav[i] = 0; A.frein[i] = Math.max(A.frein[i], 6); if (A.sorte[i] === 0) A.vie[i] = Math.min(A.vie[i], 0.35 + 0.4 * Math.random()); } }
          else if (A.sorte[i] === 2) { A.vie[i] = Math.min(A.vie[i], 0.05); }
        }
        if (A.refroid[i] > 0) { A.temp[i] -= A.refroid[i] * dt * (A.temp[i] / 2000); corpsNoir(A.temp[i], tmp); A.r[i] = tmp[0]; A.g[i] = tmp[1]; A.b[i] = tmp[2]; }
      }
    };
    // instances : 12 flottants (a, b, c) ; deux listes : lumière ajoutée, matière posée
    var bufAdd = new Float32Array(cap * 12), bufOver = new Float32Array(cap * 12);
    self.remplir = function (extraAdd, extraOver) {
      var na = 0, no = 0;
      function pousser(buf, j, x, y, s, so, ex, ey, rot, vie, r, g, b, k) { var o = j * 12; buf[o] = x; buf[o + 1] = y; buf[o + 2] = s; buf[o + 3] = so; buf[o + 4] = ex; buf[o + 5] = ey; buf[o + 6] = rot; buf[o + 7] = vie; buf[o + 8] = r; buf[o + 9] = g; buf[o + 10] = b; buf[o + 11] = k; }
      for (var i = 0; i < n; i++) {
        var so = A.sorte[i], f = A.vie[i] / A.vie0[i], k = A.k[i];
        var ex = 0, ey = 0;
        if (so === 0) { var e = A.etire[i] / 40; ex = A.vx[i] * e; ey = A.vy[i] * e; var L = Math.hypot(ex, ey), mx = A.taille[i] * 9; if (L > mx) { ex *= mx / L; ey *= mx / L; } k *= Math.min(1, f * 3); }
        if (so === 4) k *= Math.min(1, f * 2.5);
        if (so === 2 || so === 3) k *= Math.min(1, f * 4);
        if (so === 6) { ex = A.vx[i]; ey = 0; k = Math.min(1, f * 3) * A.k[i]; }
        if (so === 5 && A.etire[i] !== 1) { ex = Math.cos(A.rot[i]) * A.taille[i] * A.etire[i]; ey = Math.sin(A.rot[i]) * A.taille[i] * A.etire[i]; }
        if (so === 0 || so === 4) { if (na < cap) pousser(bufAdd, na++, A.x[i], A.y[i], A.taille[i], so, ex, ey, A.rot[i], A.vie[i], A.r[i], A.g[i], A.b[i], k); }
        else if (no < cap) pousser(bufOver, no++, A.x[i], A.y[i], A.taille[i], so, ex, ey, A.rot[i], A.vie[i], A.r[i], A.g[i], A.b[i], k);
      }
      (extraAdd || []).forEach(function (p) { if (na < cap) pousser(bufAdd, na++, p[0], p[1], p[2], p[3], p[4], p[5], 0, 1, p[6], p[7], p[8], p[9]); });
      (extraOver || []).forEach(function (p) { if (no < cap) pousser(bufOver, no++, p[0], p[1], p[2], p[3], p[4], p[5], p[10] || 0, 1, p[6], p[7], p[8], p[9]); });
      return { add: bufAdd.subarray(0, na * 12), nAdd: na, over: bufOver.subarray(0, no * 12), nOver: no };
    };
    var bufSeul = new Float32Array(64 * 12);
    self.seuls = function (lst) {   // instances posées par le processeur seulement (suie…)
      var k = Math.min(64, lst.length);
      for (var j = 0; j < k; j++) { var p = lst[j], o = j * 12; bufSeul.set([p[0], p[1], p[2], p[3], p[4], p[5], p[10] || 0, 1, p[6], p[7], p[8], p[9]], o); }
      return bufSeul.subarray(0, k * 12);
    };
    self.vider = function () { n = 0; };
    return self;
  };

  /* ---------- mousse ---------- */
  LBFX._Mousse = function (cap) {
    cap = cap || 1400;
    var M = { sortie: new Uint8Array(cap), nb: new Float32Array(cap), x: new Float32Array(cap), y: new Float32Array(cap), px: new Float32Array(cap), py: new Float32Array(cap), vx: new Float32Array(cap), vy: new Float32Array(cap), r: new Float32Array(cap), r0: new Float32Array(cap), c: new Float32Array(cap * 3), age: new Float32Array(cap), tenue: new Float32Array(cap), rig: new Uint8Array(cap), src: new Int32Array(cap) };
    var n = 0, self = { M: M, get n() { return n; } };
    self.ajouter = function (o) {
      if (n >= cap) return -1; var i = n++;
      M.x[i] = o.x; M.y[i] = o.y; M.vx[i] = o.vx || 0; M.vy[i] = o.vy || 0; M.r[i] = M.r0[i] = o.r; M.c[i * 3] = o.c[0]; M.c[i * 3 + 1] = o.c[1]; M.c[i * 3 + 2] = o.c[2];
      M.age[i] = 0; M.tenue[i] = o.tenue || 20; M.rig[i] = o.rigide ? 1 : 0; M.src[i] = o.src || 0; M.sortie[i] = 0; return i;
    };
    var grille = new Map();
    // obstacles : fonction (x, y, r) → [x, y] corrigés (parois des récipients, paillasse)
    self.etape = function (dt, g, obstacles, poussee) {
      if (!n) return;
      var sub = 3, h = dt / sub, i, j;
      for (var st = 0; st < sub; st++) {
        var cell = 0; for (i = 0; i < n; i++) { cell = Math.max(cell, M.r[i]); M.px[i] = M.x[i]; M.py[i] = M.y[i]; } cell = Math.max(2, cell * 2.2);
        grille.clear();
        for (i = 0; i < n; i++) { var k = ((M.x[i] / cell) | 0) + ',' + ((M.y[i] / cell) | 0); var l = grille.get(k); if (!l) grille.set(k, l = []); l.push(i); }
        for (i = 0; i < n; i++) {
          if (M.rig[i] && M.age[i] > 0.25) continue;
          var gx = (M.x[i] / cell) | 0, gy = (M.y[i] / cell) | 0, ax = 0, ay = 0, svx = 0, svy = 0, sw = 0;
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
            var lst = grille.get((gx + dx) + ',' + (gy + dy)); if (!lst) continue;
            for (var q = 0; q < lst.length; q++) {
              j = lst[q]; if (j === i) continue;
              var ddx = M.x[i] - M.x[j], ddy = M.y[i] - M.y[j], d2 = ddx * ddx + ddy * ddy, R = (M.r[i] + M.r[j]) * 0.92;
              if (d2 > R * R * 1.8 || d2 < 1e-6) continue;
              var d = Math.sqrt(d2);
              if (d < R) { var push = (R - d) / d * 0.5; ax += ddx * push; ay += ddy * push; }
              else { var att = (d - R) / d * 0.22; ax -= ddx * att; ay -= ddy * att; }
              var w = 1 - d / (R * 1.35); if (w > 0) { svx += (M.vx[j] - M.vx[i]) * w; svy += (M.vy[j] - M.vy[i]) * w; sw += w; }
            }
          }
          M.nb[i] = sw;
          M.x[i] += ax * 0.8; M.y[i] += ay * 0.8;
          M.vx[i] += ax * 0.8 / h * 0.25; M.vy[i] += ay * 0.8 / h * 0.25;
          if (sw > 0) { M.vx[i] += svx / sw * 0.6; M.vy[i] += svy / sw * 0.6; }
        }
        for (i = 0; i < n; i++) {
          M.age[i] += h;
          if (M.rig[i]) { if (M.age[i] > 0.25) { M.vx[i] = 0; M.vy[i] = 0; } }
          else { var soutien = Math.min(1, M.nb[i] / 3.5); M.vy[i] += g * h * (0.4 - 0.34 * soutien); M.vx[i] *= 0.97; M.vy[i] *= 0.97; }   // une mousse serrée se tient (seuil d'écoulement)
          if (poussee && poussee[M.src[i]] && M.rig[i]) { var pu = poussee[M.src[i]]; M.y[i] -= pu.dy * h; M.x[i] += (pu.dx + (pu.amp || 0) * Math.cos(M.age[i] * (pu.w || 1) + (pu.ph || 0))) * h; }   // le serpent se tortille : chaque tranche (même âge) dérive ensemble
          var ox = M.px[i], oy = M.py[i];
          M.x[i] += M.vx[i] * h; M.y[i] += M.vy[i] * h;
          if (obstacles) { var p = obstacles(M.x[i], M.y[i], M.r[i], ox, oy, M.rig[i]); if (p) { var nx = p[0] - M.x[i], ny = p[1] - M.y[i]; M.x[i] = p[0]; M.y[i] = p[1]; if (nx || ny) { M.vx[i] *= 0.6; M.vy[i] *= 0.6; if (Math.abs(ny) > Math.abs(nx) && ny < 0 && M.vy[i] > 0) M.vy[i] = 0; } } }
          // la mousse vieillit : elle retombe (les bulles crèvent), sauf le serpent de carbone qui reste
          if (!M.rig[i] && M.age[i] > M.tenue[i]) M.r[i] -= M.r0[i] * h / 6;
        }
      }
      for (i = 0; i < n; i++) if (M.r[i] < M.r0[i] * 0.3) { n--; for (var c in M) { if (c === 'c') { M.c[i * 3] = M.c[n * 3]; M.c[i * 3 + 1] = M.c[n * 3 + 1]; M.c[i * 3 + 2] = M.c[n * 3 + 2]; } else M[c][i] = M[c][n]; } i--; }
    };
    var buf = new Float32Array(cap * 8);
    self.remplir = function () { for (var i = 0; i < n; i++) { var o = i * 8; buf[o] = M.x[i]; buf[o + 1] = M.y[i]; buf[o + 2] = M.r[i]; buf[o + 3] = 0; buf[o + 4] = M.c[i * 3]; buf[o + 5] = M.c[i * 3 + 1]; buf[o + 6] = M.c[i * 3 + 2]; buf[o + 7] = 1; } return buf.subarray(0, n * 8); };
    self.plusHaut = function (src) { var y = 1e9, x = 0; for (var i = 0; i < n; i++) if (M.src[i] === src && M.y[i] < y) { y = M.y[i]; x = M.x[i]; } return y < 1e9 ? [x, y] : null; };
    self.compte = function (src) { var k = 0; for (var i = 0; i < n; i++) if (M.src[i] === src) k++; return k; };
    self.vider = function () { n = 0; };
    return self;
  };

  /* ---------- mousse en colonne : une corde épaisse (Verlet, contraintes de longueur et de raideur, contacts avec elle-même) ----------
     La colonne sort du col comme un dentifrice : nœuds émis au col, poussés vers le haut ; elle tient debout par sa raideur,
     ploie sous son poids, se plie en boudins qui s'empilent sur la paillasse. Dessinée comme une union serrée de sphères
     (surface lisse) et des couloirs de couleur parallèles (rayures continues). */
  LBFX._Corde = function (o) {
    var c = { n: [], R: o.R, L0: o.R * 0.55, v: o.v, mur: o.mur, fini: false, ancre: !!o.ancre, age: 0, tenue: o.tenue || 25, R0: o.R };
    c.etape = function (dt, g, axe, col, emettre, obstacle, sol, solide, penche) {
      var n = c.n, L0 = c.L0, R = c.R, i, j, it;
      c.age += dt;
      if (c.age > c.tenue) c.R = Math.max(c.R0 * 0.55, c.R - c.R0 * dt / 25);   // les bulles crèvent : elle s'affaisse un peu
      // émission : la base reste au col et monte ; un nouveau nœud naît dès qu'elle s'en est éloignée de L0
      if (emettre) {
        var base = n[n.length - 1];
        if (!base || col[1] - base.y >= L0) { if (base) { base.libre = true; base.px = base.x; base.py = base.y + c.v * dt * (c.ancre ? 1 / 3 : 1); } n.push({ x: axe, y: col[1], px: axe, py: col[1] + c.v * dt, libre: false }); }
        base = n[n.length - 1]; base.y -= c.v * dt; base.x = axe; base.px = axe; base.py = base.y + c.v * dt;
      } else if (n.length && !n[n.length - 1].libre && !c.ancre) n[n.length - 1].libre = true;   // ancre : le pied reste au fond du récipient (serpent)
      var sub = 3, h = dt / sub;
      for (var st = 0; st < sub; st++) {
        for (i = 0; i < n.length; i++) {
          var q = n[i]; if (!q.libre) continue;
          var vx = (q.x - q.px) * 0.985, vy = (q.y - q.py) * 0.993;
          q.px = q.x; q.py = q.y; q.x += vx + (q.bru || (q.bru = (Math.random() - 0.5) * 0.02)) * R * h * 60 * 0.05; q.y += vy + g * h * h; if (penche) q.x += penche * R * Math.max(0, 1 - i / 60);   // une petite dissymétrie : la colonne finit par ployer
          // dans le col et juste au-dessus : la colonne est guidée (le goulot la serre)
          if (q.y > col[1] - 2.5 * R && Math.abs(q.x - axe) < 3 * R && q.y < col[1] + 4 * R) q.x += (axe - q.x) * 0.5;
        }
        for (it = 0; it < 4; it++) {
          for (i = 0; i < n.length - 1; i++) lien(n[i], n[i + 1], L0, 1);
          for (i = 0; i < n.length - 2; i++) lien(n[i], n[i + 2], L0 * 1.94, 0.45, true);
          for (i = 0; i < n.length - 4; i++) lien(n[i], n[i + 4], L0 * 3.5, 0.08, true);
          // contacts avec elle-même (les boudins s'empilent)
          var cell = 2 * R, hsh = new Map();
          for (i = 0; i < n.length; i++) { var k = ((n[i].x / cell) | 0) + ',' + ((n[i].y / cell) | 0); var l = hsh.get(k); if (!l) hsh.set(k, l = []); l.push(i); }
          for (i = 0; i < n.length; i++) {
            var a = n[i], gx = (a.x / cell) | 0, gy = (a.y / cell) | 0;
            for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
              var ls = hsh.get((gx + dx) + ',' + (gy + dy)); if (!ls) continue;
              for (var m = 0; m < ls.length; m++) { j = ls[m]; if (j <= i + 3) continue; var b = n[j]; var ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey), mn = 1.75 * R; if (d < mn && d > 1e-3) { var f = (mn - d) / d * 0.5; if (a.libre) { a.x -= ex * f; a.y -= ey * f; } if (b.libre) { b.x += ex * f; b.y += ey * f; } } }
            }
          }
          for (i = 0; i < n.length; i++) {
            var q2 = n[i]; if (!q2.libre) continue;
            if (obstacle) { var pr = obstacle(q2.x, q2.y, R * 0.9, q2.px, q2.py); if (pr) { q2.x = pr[0]; q2.y = pr[1]; q2.px += (q2.x - q2.px) * 0.6; } }
            if (sol != null && q2.y > sol - R * 0.9 && !(solide && solide(q2.x, q2.y))) { q2.y = sol - R * 0.9; q2.px = q2.x - (q2.x - q2.px) * 0.3; q2.py = q2.y; }
          }
        }
      }
      function lien(a, b, L, k, min) {
        var ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey) || 1e-3; if (min && d >= L) return;
        var f = (d - L) / d * 0.5 * k, wa = a.libre ? 1 : 0, wb = b.libre ? 1 : 0, ws = wa + wb; if (!ws) return;
        a.x += ex * f * 2 * wa / ws; a.y += ey * f * 2 * wa / ws; b.x -= ex * f * 2 * wb / ws; b.y -= ey * f * 2 * wb / ws;
      }
    };
    return c;
  };

  /* ---------- arcs électriques ---------- */
  LBFX._arc = function (x0, y0, x1, y1, rug, branches, rnd) {
    rnd = rnd || Math.random;
    function chemin(ax, ay, bx, by, prof, amp) {
      var pts = [[ax, ay], [bx, by]];
      for (var p = 0; p < prof; p++) {
        var nv = [pts[0]];
        for (var i = 0; i < pts.length - 1; i++) {
          var a = pts[i], b = pts[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
          var off = (rnd() - 0.5) * L * amp; nv.push([mx - dy / (L || 1) * off, my + dx / (L || 1) * off], b);
        }
        pts = nv; amp *= 0.62;
      }
      return pts;
    }
    var principal = chemin(x0, y0, x1, y1, 6, rug), res = [{ pts: principal, w: 1 }];
    var nb = Math.round(branches * 4 * rnd());
    for (var b = 0; b < nb; b++) {
      var k = 4 + ((rnd() * (principal.length - 8)) | 0), p = principal[k], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) * (0.15 + 0.3 * rnd()), ang = Math.atan2(dy, dx) + (rnd() - 0.5) * 2.2;
      res.push({ pts: chemin(p[0], p[1], p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L, 4, rug * 1.2), w: 0.45 });
    }
    return res;
  };
})();
