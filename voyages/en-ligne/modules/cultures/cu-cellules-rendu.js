/* Voyages — Cultures : rendu des cellules en culture, en contraste de phase (halo clair, corps sombre) ou en fluorescence.
   CUC_RENDU.creer(canvas, sim, { mode:'phase'|'fluo' }) → { dessiner(tReel_s, opts), px_par_um, deplacer(...) }
   Principe du contraste de phase : on dessine l'épaisseur optique T (corps des cellules) puis une version floue B ;
   l'image est  fond × (1 − 0,55 T + 0,9 B (1 − T)) : le corps est sombre, le pourtour clair (halo).
   Pas de WebGL : Canvas 2D à résolution réduite puis agrandissement doux, suffisant pour des champs de 100 à 600 µm. */
(function (g) {
  'use strict';
  var TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function mulberry(s) { s >>>= 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function creer(canvas, sim, o) {
    o = o || {};
    var type = sim.type, W = sim.w_um, H = sim.h_um, tore = type === 'fibroblastes' || type === 'cardiomyocytes' || type === 'levures';
    var ECH = { fibroblastes: 0.8, cicatrisation: 0.7, neurones: 0.8, cardiomyocytes: 1.0, levures: 5 }[type];
    var res = o.resolution || 1; // 1 = normal ; 0,7 = qualité réduite
    var pw = Math.round(W * ECH * res), ph = Math.round(H * ECH * res), k = pw / W;
    canvas.width = Math.round(W * (type === 'levures' ? 5 : 1.3)); canvas.height = Math.round(H * (type === 'levures' ? 5 : 1.3));
    var ctxO = canvas.getContext('2d'), mode = o.mode || 'phase';
    var T = cv(pw, ph), cT = T.getContext('2d', { willReadFrequently: true }), Bc = cv(pw, ph), cB = Bc.getContext('2d', { willReadFrequently: true });
    var Hc = cv(pw, ph), cH = Hc.getContext('2d', { willReadFrequently: true }), Sm = cv(pw, ph), cS = Sm.getContext('2d'), img = cS.createImageData(pw, ph);
    // bruit de fond fixe (poussière, grain de plastique) calculé une fois
    var R = mulberry(777), bruit = new Float32Array(pw * ph), lisse = new Float32Array(pw * ph);
    for (var i = 0; i < bruit.length; i++) bruit[i] = R() - .5;
    for (var y = 1; y < ph - 1; y++) for (var x = 1; x < pw - 1; x++) { var j = y * pw + x; lisse[j] = (bruit[j] * 2 + bruit[j - 1] + bruit[j + 1] + bruit[j - pw] + bruit[j + pw]) / 6; }
    var tache = []; for (i = 0; i < 26; i++) tache.push([R() * pw, R() * ph, 3 + R() * 9, R()]);
    var st = { tReel: 0, mode: mode, vue: { x: 0, y: 0, z: 1 } };

    function copies(a, marge, fn) { // dessine le même objet décalé de ±W/±H s'il approche d'un bord (champ périodique)
      fn(a.x, a.y); if (!tore) return;
      var dx = a.x < marge ? W : a.x > W - marge ? -W : 0, dy = a.y < marge ? H : a.y > H - marge ? -H : 0;
      if (dx) fn(a.x + dx, a.y); if (dy) fn(a.x, a.y + dy); if (dx && dy) fn(a.x + dx, a.y + dy);
    }
    function fuseau(c, x, y, L, w, ang, pointe) { // forme en fuseau, pointes effilées
      var ca = Math.cos(ang), sa = Math.sin(ang), hl = L / 2, hw = w / 2;
      function P(u, v) { return [x + (ca * u - sa * v) * k, y + (sa * u + ca * v) * k]; }
      var p0 = P(-hl, 0), p1 = P(-hl * .35, -hw * 1.15), p2 = P(hl * .35, -hw * 1.1), p3 = P(hl, 0), p4 = P(hl * .35, hw * 1.1), p5 = P(-hl * .35, hw * 1.15);
      c.beginPath(); c.moveTo(p0[0], p0[1]); c.bezierCurveTo(p1[0], p1[1], p1[0], p1[1], (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2); c.bezierCurveTo(p2[0], p2[1], p2[0], p2[1], p3[0], p3[1]);
      c.bezierCurveTo(p4[0], p4[1], p4[0], p4[1], (p4[0] + p5[0]) / 2, (p4[1] + p5[1]) / 2); c.bezierCurveTo(p5[0], p5[1], p5[0], p5[1], p0[0], p0[1]); c.closePath();
    }

    /* ---------- dessin de l'épaisseur selon le type ---------- */
    function dessinerT(t) {
      cT.globalCompositeOperation = 'source-over'; cT.fillStyle = '#000'; cT.fillRect(0, 0, pw, ph); cH.clearRect(0, 0, pw, ph);
      cT.globalCompositeOperation = 'lighter';
      var c = cT;
      if (type === 'fibroblastes') sim.cells.forEach(function (a) {
        var r = a.rond || (a.mt >= 0 ? a.rond : 0);
        copies(a, a.L, function (x, y) {
          x *= k; y *= k;
          if (r > 0.02) { // cellule qui s'arrondit (mitose) : plus épaisse, anneau brillant
            var rr = (a.mt >= 32 && a.mt < 45 ? 12 : 9.5) * (0.65 + 0.35 * r), el = a.mt >= 32 ? 1 + 0.65 * Math.min(1, (a.mt - 32) / 6) * (a.mt > 38 ? 1 - (a.mt - 38) / 7 : 1) : 1;
            var gr = c.createRadialGradient(x, y, 0, x, y, rr * k * 1.1); gr.addColorStop(0, 'rgba(255,255,255,' + (0.5 + 0.5 * r) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
            c.save(); c.translate(x, y); c.rotate(a.axe || a.ang); c.scale(el, 1 / Math.sqrt(el)); c.translate(-x, -y); c.fillStyle = gr; c.beginPath(); c.arc(x, y, rr * k * 1.1, 0, TAU); c.fill(); c.restore();
            cH.strokeStyle = 'rgba(255,255,255,' + 0.6 * r + ')'; cH.lineWidth = 2.2 * k; cH.beginPath(); cH.ellipse(x, y, rr * k * el * .95, rr * k / Math.sqrt(el) * .95, a.axe || a.ang, 0, TAU); cH.stroke();
          } else {
            var L = a.L, w = a.Wd; fuseau(c, x, y, L, w, a.ang);
            var gr2 = c.createLinearGradient(x - Math.sin(a.ang) * w * k * .5, y + Math.cos(a.ang) * w * k * .5, x + Math.sin(a.ang) * w * k * .5, y - Math.cos(a.ang) * w * k * .5);
            gr2.addColorStop(0, 'rgba(255,255,255,.35)'); gr2.addColorStop(.5, 'rgba(255,255,255,.55)'); gr2.addColorStop(1, 'rgba(255,255,255,.35)'); c.fillStyle = gr2; c.fill();
            // noyau (plus épais) et nucléoles
            var ca = Math.cos(a.ang), sa = Math.sin(a.ang);
            c.save(); c.translate(x - ca * L * .04 * k, y - sa * L * .04 * k); c.rotate(a.ang); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(0, 0, 13 * k, 7 * k, 0, 0, TAU); c.fill();
            c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(-3 * k, -1.5 * k, 1.6 * k, 0, TAU); c.arc(2.5 * k, 1.8 * k, 1.3 * k, 0, TAU); c.fill(); c.restore();
            // lamellipode à l'avant : voile fin
            c.save(); c.translate(x + ca * L * .46 * k, y + sa * L * .46 * k); c.rotate(a.ang + Math.sin(a.ph + t * .4) * .15); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.moveTo(0, -w * .35 * k); c.quadraticCurveTo(w * .85 * k, -w * .5 * k, w * 1.1 * k, 0); c.quadraticCurveTo(w * .85 * k, w * .5 * k, 0, w * .35 * k); c.fill(); c.restore();
          }
        });
      });
      else if (type === 'cicatrisation') {
        sim.cells.forEach(function (a) {
          var x = a.x * k, y = a.y * k, r = a.r * k * 0.96, lead = a.lead || 0;
          c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(x, y, r * 1.28, 0, TAU); c.fill();
          var gr = c.createRadialGradient(x, y, r * .1, x, y, r * 1.05); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(.8, 'rgba(255,255,255,.42)'); gr.addColorStop(1, 'rgba(255,255,255,.1)');
          c.fillStyle = gr; c.beginPath(); c.arc(x, y, r * 1.05, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(x + (a.nuc - .5) * 2 * k, y, r * .46, r * .38, a.nuc * 3, 0, TAU); c.fill();
          if (lead > 0.35) { // cellule de front : voile de migration vers l'espace libre
            var dir = a.x < W / 2 ? 1 : -1, L2 = r * (1.2 + lead * 1.6);
            c.fillStyle = 'rgba(255,255,255,' + (0.1 + 0.12 * lead) + ')'; c.beginPath(); c.moveTo(x, y - r * .8); c.quadraticCurveTo(x + dir * L2, y - r * .9, x + dir * L2 * 1.05, y + Math.sin(a.nuc * 9) * r * .3); c.quadraticCurveTo(x + dir * L2, y + r * .9, x, y + r * .8); c.fill();
          }
          cH.strokeStyle = 'rgba(255,255,255,.55)'; cH.lineWidth = 1.1 * k + .3; cH.beginPath(); cH.arc(x, y, r * 1.0, 0, TAU); cH.stroke();
        });
      } else if (type === 'neurones') {
        var cj = Math.round(Math.max(1.2, k * 1.7));
        sim.cells.forEach(function (n) {
          if (n.stade < 1 && sim.age_s - n.t0 < 0) { /* pas encore posé */ }
          var x = n.x * k, y = n.y * k, age = sim.age_s - n.t0, r = n.r * k * (age < 3600 ? .78 + .22 * (age / 3600) : 1);
          n.neurites.forEach(function (p) {
            if (p.pts.length < 2) return; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,' + (p.rol === 'axone' ? .5 : .62) + ')'; c.lineWidth = Math.max(1, p.ep * k * 1.3); c.beginPath();
            c.moveTo(p.pts[0][0] * k, p.pts[0][1] * k); for (var i = 1; i < p.pts.length; i++) c.lineTo(p.pts[i][0] * k, p.pts[i][1] * k); c.stroke();
            if (p.rol === 'axone' && p.pts.length > 30) { c.fillStyle = 'rgba(255,255,255,.35)'; for (i = 12; i < p.pts.length; i += 11) { c.beginPath(); c.arc(p.pts[i][0] * k, p.pts[i][1] * k, 1.5 * k, 0, TAU); c.fill(); } } // varicosités
            if (p.tip && !p.fini) { var q = p.pts[p.pts.length - 1], x2 = q[0] * k, y2 = q[1] * k, a = p.ang; // cône de croissance et filopodes
              c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.moveTo(x2 - Math.cos(a - 1.57) * 2.2 * k, y2 - Math.sin(a - 1.57) * 2.2 * k); c.lineTo(x2 + Math.cos(a) * 5 * k, y2 + Math.sin(a) * 5 * k); c.lineTo(x2 + Math.cos(a - 1.57) * 2.2 * k, y2 + Math.sin(a - 1.57) * 2.2 * k); c.fill();
              c.lineWidth = Math.max(.8, .7 * k); c.strokeStyle = 'rgba(255,255,255,.45)'; for (var f = -1; f <= 1; f++) { var af = a + f * .6 + Math.sin(t * 3 + p.pts.length + f) * .18; c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 + Math.cos(af) * (5 + 3 * Math.abs(f)) * k, y2 + Math.sin(af) * (5 + 3 * Math.abs(f)) * k); c.stroke(); } }
          });
          var gr = c.createRadialGradient(x, y, 0, x, y, r * 1.2); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.8, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gr; c.beginPath(); c.arc(x, y, r * 1.2, 0, TAU); c.fill();
          cH.strokeStyle = 'rgba(255,255,255,.4)'; cH.lineWidth = 1.2 * k; cH.beginPath(); cH.arc(x, y, r, 0, TAU); cH.stroke();
        });
      } else if (type === 'cardiomyocytes') {
        var ex = sim.age_s / 86400, etal = 0.45 + 0.55 * clamp(ex / 2, 0, 1), vo = o.vitOnde || 30;
        sim.cells.forEach(function (a) {
          var co = sim.contraction(a, t, vo), L = a.L * etal, w = a.Wd * etal * (1 + .1 * co); L *= 1 - 0.13 * co;
          copies(a, L, function (x, y) {
            x *= k; y *= k; c.globalCompositeOperation = 'lighten'; fuseau(c, x, y, L * 1.04, w * 1.05, a.ang);
            var gv = Math.round(105 + 40 * co + a.stri * 22); c.fillStyle = 'rgb(' + gv + ',' + gv + ',' + gv + ')'; c.fill();
            fuseau(cH, x, y, L * 1.04, w * 1.05, a.ang); cH.strokeStyle = 'rgba(255,255,255,.5)'; cH.lineWidth = 1.1; cH.stroke();
            c.save(); c.translate(x, y); c.rotate(a.ang); c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = .7; c.beginPath(); // stries des sarcomères
            for (var u = -L * .45; u < L * .45; u += 5.5 * (1 - .13 * co)) { c.moveTo(u * k, -w * .33 * k); c.lineTo(u * k, w * .33 * k); } c.stroke();
            c.fillStyle = 'rgb(165,165,165)'; c.beginPath(); c.ellipse(0, 0, 10 * k * etal, 5.5 * k * etal, 0, 0, TAU); c.fill(); c.restore();
          });
        });
      }
    }

    function fluo(t) { // fluorescence : fond noir ; noyaux bleus (DAPI), corps verts (GFP), calcium en flash
      var c = ctxO, w = canvas.width, h = canvas.height; c.save(); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#02030a'; c.fillRect(0, 0, w, h);
      var sx = w / W, sy = h / H; c.scale(sx, sy); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(' + (1.2 / sx).toFixed(2) + 'px)';
      var glow = function (x, y, r, col) { var gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
      if (type === 'neurones') {
        sim.cells.forEach(function (n) {
          var fl = Math.exp(-(t - n.spike) / 0.7) * (t >= n.spike ? 1 : 0);
          n.neurites.forEach(function (p) { if (p.pts.length < 2) return; c.strokeStyle = 'rgba(60,200,90,' + (.55 + .4 * fl) + ')'; c.lineWidth = p.ep * (1 + fl * .5); c.lineCap = 'round'; c.beginPath(); c.moveTo(p.pts[0][0], p.pts[0][1]); for (var i = 1; i < p.pts.length; i++) c.lineTo(p.pts[i][0], p.pts[i][1]); c.stroke(); });
          glow(n.x, n.y, n.r * 2.1, 'rgba(' + Math.round(70 + 185 * fl) + ',' + Math.round(210 + 45 * fl) + ',' + Math.round(100 + 120 * fl) + ',' + (.85) + ')'); glow(n.x, n.y, n.r * .7, 'rgba(30,60,255,.55)');
        });
        (sim.influx || []).forEach(function (f) { var n = sim.cells[f.de], p = n && n.neurites[f.ni]; if (!p) return; var i = Math.min(p.pts.length - 1, Math.floor(f.x / 4)); if (i >= 0) glow(p.pts[i][0], p.pts[i][1], 9, 'rgba(180,255,190,.9)'); });
      } else if (type === 'cardiomyocytes') {
        var vo = o.vitOnde || 30; sim.cells.forEach(function (a) { var co = sim.contraction(a, t, vo), L = a.L * (.45 + .55 * clamp(sim.age_s / 172800, 0, 1)); var ca = Math.cos(a.ang), sa = Math.sin(a.ang);
          c.save(); c.translate(a.x, a.y); c.rotate(a.ang); c.scale(1, .3); glow(0, 0, L * .55, 'rgba(' + Math.round(20 + 220 * co) + ',' + Math.round(150 + 105 * co) + ',' + Math.round(50 + 130 * co) + ',.85)'); c.restore(); glow(a.x, a.y, 10, 'rgba(60,90,255,.9)'); });
      } else if (type === 'cicatrisation') {
        sim.cells.forEach(function (a) { glow(a.x, a.y, a.r * 1.25, 'rgba(60,200,100,.75)'); glow(a.x + (a.nuc - .5) * 2, a.y, a.r * .72, 'rgba(70,100,255,1)'); });
      } else if (type === 'fibroblastes') {
        sim.cells.forEach(function (a) { copies(a, a.L, function (x, y) {
          if (a.mt >= 0) { var an = a.mt >= 32 ? clamp((a.mt - 32) / 6, 0, 1) * 7 : 0, ca = Math.cos(a.axe || 0), sa = Math.sin(a.axe || 0); // chromosomes condensés : plaque puis deux masses
            glow(x, y, 11, 'rgba(40,120,60,.5)'); glow(x + ca * an, y + sa * an, 4.2, 'rgba(110,150,255,1)'); if (an > 0) glow(x - ca * an, y - sa * an, 4.2, 'rgba(110,150,255,1)'); return; }
          c.save(); c.translate(x, y); c.rotate(a.ang); c.scale(1, a.Wd / a.L * 1.6); glow(0, 0, a.L * .5, 'rgba(60,220,100,.8)'); c.restore(); glow(x, y, 10, 'rgba(70,100,255,1)');
        }); });
      }
      c.restore();
    }

    function levures(t, plat) { // fond clair en contraste de phase, direct à fort grossissement
      var c = ctxO, w = canvas.width, h = canvas.height, s = w / W; c.save(); c.fillStyle = '#8f908a'; c.fillRect(0, 0, w, h);
      if (!plat) { var gr0 = c.createRadialGradient(w / 2, h / 2, h * .2, w / 2, h / 2, w * .75); gr0.addColorStop(0, 'rgba(255,255,255,.1)'); gr0.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = gr0; c.fillRect(0, 0, w, h); } // plat : tuile raccordable, sans vignettage
      var cellule = function (x, y, r, ang, vac, bud) {
        x *= s; y *= s; r *= s; var gl = c.createRadialGradient(x, y, r * .9, x, y, r * 1.5); gl.addColorStop(0, 'rgba(255,255,255,.7)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gl; c.beginPath(); c.arc(x, y, r * 1.5, 0, TAU); c.fill();
        var gr = c.createRadialGradient(x - r * .2, y - r * .25, r * .1, x, y, r); gr.addColorStop(0, '#d9dad2'); gr.addColorStop(.7, '#aeb0a8'); gr.addColorStop(.93, '#5e605a'); gr.addColorStop(1, '#3d3f3b');
        c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, r * 1.08, r, ang, 0, TAU); c.fill();
        c.fillStyle = 'rgba(70,75,70,.22)'; c.beginPath(); c.arc(x + r * .25 * Math.cos(vac * 6), y + r * .25 * Math.sin(vac * 6), r * .36, 0, TAU); c.fill(); // vacuole
        c.fillStyle = 'rgba(40,40,40,.4)'; c.beginPath(); c.arc(x - r * .3, y + r * .1, r * .13, 0, TAU); c.fill(); // noyau/granule
      };
      sim.cells.forEach(function (a) { copies(a, 12, function (x, y) {
        if (a.bud) { var bx = x + Math.cos(a.bud.th) * (a.r + a.bud.r * .65), by = y + Math.sin(a.bud.th) * (a.r + a.bud.r * .65); cellule(bx, by, a.bud.r, a.bud.th, a.vac, null); }
        cellule(x, y, a.r, a.ang, a.vac);
        if (a.cicatrices > 1) { c.strokeStyle = 'rgba(240,240,235,.55)'; c.lineWidth = 1.2; for (var q = 0; q < Math.min(a.cicatrices - 1, 4); q++) { var th = a.ang + 2.2 + q * 1.3; c.beginPath(); c.arc((x + Math.cos(th) * a.r * .98) * s, (y + Math.sin(th) * a.r * .98) * s, a.r * s * .18, 0, TAU); c.stroke(); } } // cicatrices de bourgeonnement
      }); });
      c.restore();
    }

    function dessiner(tReel, opt) {
      var t = tReel; st.tReel = t; opt = opt || {}; var m = opt.mode || st.mode; st.mode = m;
      if (type === 'levures' && m !== 'fluo') { levures(t, opt.plat); return; }
      if (m === 'fluo' && type !== 'levures') { fluo(t); finition(m); return; }
      if (type === 'levures') { levures(t); return; }
      dessinerT(t);
      cB.globalCompositeOperation = 'copy'; cB.filter = 'blur(' + Math.max(2, 7 * k * (type === 'cicatrisation' ? 1.25 : 1.5)).toFixed(1) + 'px)'; cB.drawImage(T, 0, 0); cB.filter = 'none';
      var d1 = cT.getImageData(0, 0, pw, ph).data, d2 = cB.getImageData(0, 0, pw, ph).data, d3 = cH.getImageData(0, 0, pw, ph).data, out = img.data;
      var base = type === 'cardiomyocytes' ? 0.58 : 0.6, oh = type === 'neurones' ? 1.0 : type === 'cicatrisation' ? 0.5 : 0.8, oc = type === 'neurones' ? 0.5 : .6, fx = (opt.focus == null ? 1 : opt.focus);
      for (var j = 0, p = 0; j < pw * ph; j++, p += 4) {
        var tt = Math.min(1.15, d1[p] / 255), bb = Math.min(1, d2[p] / 255), hh = d3[p] / 255 * 0.5;
        var n = lisse[j] * 0.05, I = base * (1 - oc * tt * fx + oh * bb * (1 - Math.min(1, tt)) * (1.15 - .3 * (1 - fx)) + hh * .55) + n + 0.18;
        I = I < 0 ? 0 : I > 1 ? 1 : I;
        out[p] = I * 236; out[p + 1] = I * 241; out[p + 2] = I * 226; out[p + 3] = 255;
      }
      cS.putImageData(img, 0, 0);
      tache.forEach(function (q) { cS.fillStyle = 'rgba(40,40,30,' + (.05 + q[3] * .07) + ')'; cS.beginPath(); cS.arc(q[0], q[1], q[2], 0, TAU); cS.fill(); });
      ctxO.imageSmoothingEnabled = true; ctxO.imageSmoothingQuality = 'high'; ctxO.drawImage(Sm, 0, 0, canvas.width, canvas.height);
      finition(m);
    }
    function finition(m) { // lueur douce de l'optique + vignettage
      var c = ctxO, w = canvas.width, h = canvas.height, gr = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .72);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, m === 'fluo' ? 'rgba(0,0,0,.55)' : 'rgba(10,12,8,.38)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    }
    return { dessiner: dessiner, px_par_um: function () { return canvas.width / W; }, canvas: canvas, mode: function (m) { st.mode = m; } };
  }
  g.CUC_RENDU = { creer: creer };
})(typeof window !== 'undefined' ? window : globalThis);
