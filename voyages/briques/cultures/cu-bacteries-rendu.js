/* Voyages — Cultures : rendu photoréaliste d'une boîte de Petri (Canvas 2D, coordonnées en millimètres de gélose).
   CUB_RENDU.creer(canvas, P, { img: { 'gel-sang': Image, 'col-creme': Image… } }) → { dessiner(vue), mm(px,py) → [x,y], px(x,y) }
   vue = { cx, cy, z } : centre (mm) et zoom (1 = boîte entière). Ordre : photo de la gélose, séchage, pigments, zones d'hémolyse, essaims,
   nappes (avec trous d'antibiotiques), colonies (ombre, matière, lumière en dôme), disques, moisissure de l'air, reflet du couvercle. */
(function (g) {
  'use strict';
  var TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, lerp = function (a, b, t) { return a + (b - a) * t; };
  var ESP = function () { return g.CUB_SIM.ESP; }, RP = 42, PXMM0 = 0.43 * 768 / 42, IMG_MM = 768 / PXMM0;
  function rgb(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + (a == null ? 1 : a) + ')'; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function h1(seed, k) { var s = (seed ^ (k * 2654435761)) >>> 0; s = Math.imul(s ^ (s >>> 15), 2246822507); s = Math.imul(s ^ (s >>> 13), 3266489909); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; }

  function creer(canvas, P, o) {
    o = o || {}; var C = canvas.getContext('2d'), I = o.img || {}, W = canvas.width, H = canvas.height, pat = {}, lawnC = document.createElement('canvas'), L = lawnC.getContext('2d');
    lawnC.width = W; lawnC.height = H;
    function pattern(k) { if (!I[k]) return null; if (!pat[k]) { pat[k] = C.createPattern(I[k], 'repeat'); var m = new DOMMatrix(); m.scaleSelf(14 / 512, 14 / 512); pat[k].setTransform(m); } return pat[k]; }
    var vue = { cx: 0, cy: 0, z: 1 };
    function tf(ctx) { var s = W / 768 * PXMM0 * vue.z; ctx.setTransform(s, 0, 0, s, W / 2 - vue.cx * s, H / 2 - vue.cy * s); return s; }
    function couleur(c) {
      var s = ESP()[c.sp], age = P.t - c.t0, col = s.couleur, mac = P.milieu === 'macconkey';
      if (c.sp === 'ecoli' && mac) col = [208, 44, 92];
      else if (mac && ['pseudomonas', 'serratia', 'proteus'].indexOf(c.sp) >= 0) col = [228, 214, 190];
      else if (c.sp === 'staph') col = mix(col, [232, 188, 74], clamp((age - 20) / 70, 0, 1) * .85);
      else if (c.sp === 'serratia') col = mix([236, 196, 196], [214, 28, 48], clamp((P.T_C - 33) / -5, 0, 1) * clamp(1.3 - (P.T_C - 28) / 8, 0, 1));
      else if (c.sp === 'pseudomonas') col = mix(col, [120, 190, 140], clamp((age - 20) / 50, 0, 1) * .7);
      if (age > 150) col = mix(col, [176, 140, 84], clamp((age - 150) / 500, 0, .5)); // vieillissement : la colonie se dessèche et brunit
      return col;
    }
    function contour(c, r, irreg) {
      var n = irreg > 0.05 ? 48 : 24, p1 = h1(c.seed, 1) * TAU, p2 = h1(c.seed, 2) * TAU, p3 = h1(c.seed, 3) * TAU, k2 = irreg > .15 ? 4 : 3;
      C.beginPath();
      for (var i = 0; i <= n; i++) { var a = i / n * TAU, rr = r * (1 + irreg * (Math.sin(k2 * a + p1) * .55 + Math.sin((k2 + 3) * a + p2) * .3 + Math.sin(9 * a + p3) * .15) + 0.012 * Math.sin(5 * a + p1)); var x = c.x + Math.cos(a) * rr, y = c.y + Math.sin(a) * rr; i ? C.lineTo(x, y) : C.moveTo(x, y); }
      C.closePath();
    }
    var crowd = null;
    function colonie(c) {
      var s = ESP()[c.sp], r = c.r; if (r < 0.04) return; var col = couleur(c), irr = s.irreg || (c.sp === 'ecoli' ? 0.035 : c.sp === 'serratia' ? 0.03 : c.r > 0.5 ? 0.015 : 0), age = P.t - c.t0, mort = c.mort;
      // ombre de contact
      var sh = C.createRadialGradient(c.x + r * .1, c.y + r * .16, r * .55, c.x + r * .1, c.y + r * .16, r * 1.3); sh.addColorStop(0, 'rgba(20,10,0,.34)'); sh.addColorStop(1, 'rgba(20,10,0,0)'); C.fillStyle = sh; C.beginPath(); C.arc(c.x + r * .1, c.y + r * .16, r * 1.3, 0, TAU); C.fill();
      var cr = crowd ? clamp((crowd[(Math.floor((c.x + 45) / 3) + 30 * Math.floor((c.y + 45) / 3)) | 0] || 0) - 2, 0, 8) / 8 : 0, plat0 = 1 - 0.75 * cr; var alpha = clamp(.5 + r / 0.9, .5, 1) * (s.translucide ? .8 : 1); if (c.sp === 'strepto') alpha = .72; if (c.sp === 'ecoli' && P.milieu === 'macconkey') alpha = .95;
      contour(c, r, irr); C.fillStyle = rgb(col, alpha); C.fill();
      if (r > 0.3) { C.save(); contour(c, r, irr); C.clip(); var p = pattern('col-' + s.texture); if (p) { C.globalCompositeOperation = 'soft-light'; C.globalAlpha = s.texture === 'ridee' ? .95 : .85; C.fillStyle = p; C.fillRect(c.x - r * 1.3, c.y - r * 1.3, r * 2.6, r * 2.6); C.globalAlpha = 1; C.globalCompositeOperation = 'source-over'; } C.restore(); }
      // dôme : lumière venant du haut à gauche
      C.save(); contour(c, r, irr); C.clip();
      var dg = C.createRadialGradient(c.x - r * .3, c.y - r * .34, r * .04, c.x, c.y, r * 1.02);
      var plat = (c.sp === 'bacillus' || c.sp === 'pseudomonas' ? .6 : 1) * plat0;
      dg.addColorStop(0, 'rgba(255,255,255,' + (.55 * plat) + ')'); dg.addColorStop(.42, 'rgba(255,255,255,' + (.1 * plat) + ')'); dg.addColorStop(.82, 'rgba(0,0,0,' + (.07 * plat) + ')'); dg.addColorStop(1, 'rgba(30,15,0,' + (.34 * plat) + ')');
      C.fillStyle = dg; C.fillRect(c.x - r * 1.3, c.y - r * 1.3, r * 2.6, r * 2.6);
      if (s.texture === 'muqueuse' && r > .35) { C.fillStyle = 'rgba(255,255,255,.65)'; C.beginPath(); C.ellipse(c.x - r * .36, c.y - r * .4, r * .22, r * .12, -.6, 0, TAU); C.fill(); C.fillStyle = 'rgba(255,255,255,.3)'; C.beginPath(); C.arc(c.x + r * .35, c.y + r * .3, r * .08, 0, TAU); C.fill(); }
      if (mort) { C.fillStyle = 'rgba(60,40,20,.18)'; C.fillRect(c.x - r, c.y - r, r * 2, r * 2); }
      C.restore();
      if (cr < .5) { C.lineWidth = r * .16; C.strokeStyle = 'rgba(255,250,235,.22)'; contour(c, r * .93, irr); C.stroke(); C.fillStyle = 'rgba(255,255,255,.55)'; C.beginPath(); C.ellipse(c.x - r * .34, c.y - r * .4, r * .17, r * .08, -.7, 0, TAU); C.fill(); }
      C.lineWidth = Math.max(r * .05, .02); C.strokeStyle = 'rgba(255,255,255,.35)'; C.beginPath(); C.arc(c.x, c.y, r * .985, Math.PI * 1.05, Math.PI * 1.65); C.stroke();
    }
    function moisissure(m) {
      var age = P.t - m.t; if (age <= 0) return; var r = Math.min(13, 0.3 + age * 0.11), n = Math.min(260, 30 + Math.floor(r * 22)), sp = clamp((age - 55) / 90, 0, 1);
      C.save(); C.translate(m.x, m.y);
      var ha = C.createRadialGradient(0, 0, r * .4, 0, 0, r * 1.25); ha.addColorStop(0, 'rgba(250,250,245,.55)'); ha.addColorStop(1, 'rgba(250,250,245,0)'); C.fillStyle = ha; C.beginPath(); C.arc(0, 0, r * 1.25, 0, TAU); C.fill();
      for (var i = 0; i < n; i++) { var a = h1(7, i) * TAU, d = Math.sqrt(h1(8, i)) * r, l = (0.35 + h1(9, i) * .5) * r * .35; C.strokeStyle = 'rgba(255,255,252,' + (.18 + h1(10, i) * .3) + ')'; C.lineWidth = .1 + h1(11, i) * .12; C.beginPath(); C.moveTo(Math.cos(a) * d, Math.sin(a) * d); C.lineTo(Math.cos(a + .3) * (d + l), Math.sin(a + .3) * (d + l)); C.stroke(); }
      var cc = C.createRadialGradient(0, 0, 0, 0, 0, r * .7); cc.addColorStop(0, rgb(mix([240, 240, 235], [96, 130, 110], sp), .75)); cc.addColorStop(1, rgb([240, 240, 235], 0)); C.fillStyle = cc; C.beginPath(); C.arc(0, 0, r * .7, 0, TAU); C.fill(); C.restore();
    }
    function disque(d) {
      var r = 3, a = (d.jit * 6) % TAU; C.save(); C.translate(d.x, d.y);
      var sh = C.createRadialGradient(.3, .5, r * .7, .3, .5, r * 1.35); sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = sh; C.beginPath(); C.arc(.3, .5, r * 1.35, 0, TAU); C.fill();
      var gr = C.createRadialGradient(-r * .3, -r * .3, .3, 0, 0, r); gr.addColorStop(0, '#fbfaf5'); gr.addColorStop(1, '#dcd8cb'); C.fillStyle = gr; C.beginPath(); C.arc(0, 0, r, 0, TAU); C.fill();
      C.strokeStyle = 'rgba(120,110,90,.5)'; C.lineWidth = .12; C.stroke(); C.rotate(a); C.fillStyle = '#4a4638'; C.font = 'bold 1.45px sans-serif'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.fillText(g.CUB_SIM.ANTIBIOS[d.ab].code, 0, 0); C.restore();
    }

    function dessiner(v) {
      if (v) vue = v; var s = tf(C); C.save(); C.clearRect(0, 0, W, H); C.fillStyle = '#16120d'; C.fillRect(-1e3, -1e3, 3e3, 3e3); // fond de paillasse
      tf(C); var base = I['gel-' + P.milieu] || I['gel-nutritive'];
      C.imageSmoothingQuality = 'high'; if (base) C.drawImage(base, -IMG_MM / 2, -IMG_MM / 2, IMG_MM, IMG_MM);
      // relief éclairé (cu-bacteries-lumiere.js) ; sinon, peinture 2D ci-dessous
      var lum = !!(g.CUB_LUM && base && g.CUB_LUM.dessiner(C, W, H, vue, s, P, base, IMG_MM, couleur));
      // gélose : on ne dessine qu'à l'intérieur de la boîte
      C.save(); C.beginPath(); C.arc(0, 0, RP - .3, 0, TAU); C.clip();
      if (!lum) {
      // séchage de la gélose : bord plus sombre, teinte qui jaunit
      if (P.sec > 0.04) { var dg = C.createRadialGradient(0, 0, RP * .55, 0, 0, RP); dg.addColorStop(0, 'rgba(120,80,20,0)'); dg.addColorStop(.8, 'rgba(110,70,20,' + P.sec * .2 + ')'); dg.addColorStop(1, 'rgba(60,35,10,' + P.sec * .6 + ')'); C.fillStyle = dg; C.fillRect(-RP, -RP, RP * 2, RP * 2);
        if (P.sec > 0.55) { C.strokeStyle = 'rgba(40,25,10,' + (P.sec - .5) * .5 + ')'; C.lineWidth = .12; for (var q = 0; q < 14; q++) { var a = h1(P.graine, q) * TAU, l = 3 + h1(P.graine, q + 50) * 7; C.beginPath(); C.moveTo(Math.cos(a) * (RP - .4), Math.sin(a) * (RP - .4)); C.lineTo(Math.cos(a + .05) * (RP - l * .7), Math.sin(a + .05) * (RP - l * .7) + 0.4 * Math.sin(q)); C.stroke(); } } }
      // pigments qui diffusent dans la gélose
      P.colonies.forEach(function (c) { var e = ESP()[c.sp]; if (!e.pigment || c.r < .5) return; var age = P.t - c.t0, R = c.r + clamp((age - 14) * .14, 0, 12), al = clamp((age - 14) / 40, 0, .4); if (al <= 0) return; var pg = C.createRadialGradient(c.x, c.y, c.r * .8, c.x, c.y, R); pg.addColorStop(0, rgb(e.pigment, al)); pg.addColorStop(1, rgb(e.pigment, 0)); C.fillStyle = pg; C.beginPath(); C.arc(c.x, c.y, R, 0, TAU); C.fill(); });
      // précipité rose autour des colonies qui digèrent le lactose, hémolyse sur gélose au sang
      if (P.milieu === 'macconkey') P.colonies.forEach(function (c) { if (c.sp !== 'ecoli' || c.r < .4) return; var pg = C.createRadialGradient(c.x, c.y, c.r, c.x, c.y, c.r + 2); pg.addColorStop(0, 'rgba(170,20,70,.3)'); pg.addColorStop(1, 'rgba(170,20,70,0)'); C.fillStyle = pg; C.beginPath(); C.arc(c.x, c.y, c.r + 2, 0, TAU); C.fill(); });
      if (P.milieu === 'sang') P.colonies.forEach(function (c) { var hz = P.hemolyse(c); if (!hz) return; var R = c.r + hz * .9, hg = C.createRadialGradient(c.x, c.y, c.r * .6, c.x, c.y, R); hg.addColorStop(0, 'rgba(238,176,96,.85)'); hg.addColorStop(.78, 'rgba(236,170,92,.7)'); hg.addColorStop(1, 'rgba(236,170,92,0)'); C.fillStyle = hg; C.beginPath(); C.arc(c.x, c.y, R, 0, TAU); C.fill(); });
      // essaims de Proteus : film mat, terrasses aux bords ondulants
      var nes = 0; P.colonies.forEach(function (c) { var e = P.essaim(c); if (!e || nes++ >= 2) return; C.save(); C.beginPath(); C.arc(0, 0, RP - .3, 0, TAU); C.clip();
        function bord(R, k) { C.beginPath(); for (var i = 0; i <= 72; i++) { var a = i / 72 * TAU, w = 1 + .07 * Math.sin(3 * a + k * 1.7 + c.seed % 7) + .045 * Math.sin(7 * a + k * 2.9) + .025 * Math.sin(13 * a + k); var x = c.x + Math.cos(a) * R * w, y = c.y + Math.sin(a) * R * w; i ? C.lineTo(x, y) : C.moveTo(x, y); } C.closePath(); }
        for (var k = e.cycles; k >= 1; k--) { var rk = k === e.cycles ? e.R : Math.min(k * 8.2 + 2, e.R); if (rk < .5) continue; bord(rk, k);
          C.fillStyle = 'rgba(232,224,204,.06)'; C.fill(); C.lineWidth = 1.5; C.strokeStyle = 'rgba(70,50,20,.10)'; C.stroke(); C.lineWidth = .7; C.strokeStyle = 'rgba(250,244,228,' + (k === e.cycles ? .3 : .17) + ')'; C.stroke(); }
        C.restore(); });
      // nappes (étalement) avec les zones d'inhibition des disques
      if (P.lawns.length) {
        L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, W, H); tf(L); var lc = C; C = L;
        P.lawns.forEach(function (lw) {
          var e = ESP()[lw.sp], f = Math.max(g.CUB_SIM.facteurT(P.T_C, e), 0), age = (P.t - lw.t0 - e.lag) * f * lw.vit; var al = 1 / (1 + Math.exp(-(age - 9) / 2.6)); if (al < .01) return;
          var col = couleur({ sp: lw.sp, t0: lw.t0, seed: lw.seed, x: 0, y: 0 });
          C.fillStyle = rgb(mix(col, [246, 240, 224], .45), .9 * al); C.fillRect(-RP, -RP, RP * 2, RP * 2);
          var p = pattern('col-' + e.texture); if (p) { C.globalCompositeOperation = 'soft-light'; C.globalAlpha = .6 * al; C.fillStyle = p; C.fillRect(-RP, -RP, RP * 2, RP * 2); C.globalAlpha = 1; C.globalCompositeOperation = 'source-over'; }
          if (e.pigment) { C.fillStyle = rgb(e.pigment, .22 * al); C.fillRect(-RP, -RP, RP * 2, RP * 2); }
          // zones d'inhibition
          C.globalCompositeOperation = 'destination-out';
          P.discs.forEach(function (d) { var zr = P.zoneDisque(d, lw.sp) / 2; var rr = Math.max(zr, 3.2); if (zr <= 3.1) rr = 3.2; var hg = C.createRadialGradient(d.x, d.y, rr - 0.4, d.x, d.y, rr + 0.7); hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = hg; C.beginPath(); C.arc(d.x, d.y, rr + .7, 0, TAU); C.fill(); });
          C.globalCompositeOperation = 'source-over';
        });
        C = lc; C.save(); C.setTransform(1, 0, 0, 1, 0, 0); C.drawImage(lawnC, 0, 0); C.restore(); tf(C);
      }
      // nappes continues des stries (premier tronçon) : film d'épaisseur variable, bord festonné
      P.films.forEach(function (f) {
        var e = ESP()[f.sp], ff = Math.max(g.CUB_SIM.facteurT(P.T_C, e), 0), age = (P.t - f.t0 - f.lag / Math.max(ff, .2)) * ff * f.vit, gr = clamp(age / 14, 0, 1); if (gr <= 0.02) return;
        var L = [], Rr = [], n = f.pts.length; if (n < 2) return;
        for (var i = 0; i < n; i++) { var a = f.pts[Math.max(0, i - 1)], b = f.pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, p = f.pts[i], w = p[2] * gr * (e.rmax > 1 ? 1.15 : .8) * (1 + .12 * Math.sin(i * 1.9 + f.seed % 5)); L.push([p[0] + nx * w, p[1] + ny * w]); Rr.push([p[0] - nx * w, p[1] - ny * w]); }
        function chemin(dx0, dy0) { C.beginPath(); L.forEach(function (q, i) { i ? C.lineTo(q[0] + dx0, q[1] + dy0) : C.moveTo(q[0] + dx0, q[1] + dy0); }); for (var j = Rr.length - 1; j >= 0; j--) C.lineTo(Rr[j][0] + dx0, Rr[j][1] + dy0); C.closePath(); }
        C.lineJoin = 'round'; chemin(.15, .3); C.fillStyle = 'rgba(25,12,0,.28)'; C.fill(); C.strokeStyle = 'rgba(25,12,0,.18)'; C.lineWidth = .5; C.stroke();
        var col = couleur({ sp: f.sp, t0: f.t0, seed: f.seed, x: 0, y: 0 }); chemin(0, 0); C.fillStyle = rgb(col, .93); C.fill();
        C.save(); chemin(0, 0); C.clip(); var pt = pattern('col-' + e.texture); if (pt) { C.globalCompositeOperation = 'soft-light'; C.globalAlpha = .9; C.fillStyle = pt; C.fillRect(-RP, -RP, RP * 2, RP * 2); C.globalAlpha = 1; C.globalCompositeOperation = 'source-over'; }
        C.strokeStyle = 'rgba(255,255,255,.4)'; C.lineWidth = .5; C.beginPath(); L.forEach(function (q, i) { i ? C.lineTo(q[0], q[1]) : C.moveTo(q[0], q[1]); }); C.stroke();
        C.strokeStyle = 'rgba(40,20,0,.22)'; C.lineWidth = .6; C.beginPath(); Rr.forEach(function (q, i) { i ? C.lineTo(q[0], q[1]) : C.moveTo(q[0], q[1]); }); C.stroke();
        C.fillStyle = 'rgba(255,255,255,.14)'; chemin(-.1, -.15); C.fill(); C.restore();
      });
      // colonies : les grandes d'abord
      crowd = new Float32Array(900); P.colonies.forEach(function (c) { if (c.r > .15) { var q = (Math.floor((c.x + 45) / 3) + 30 * Math.floor((c.y + 45) / 3)) | 0; if (q >= 0 && q < 900) crowd[q]++; } });
      var cs = P.colonies.slice().sort(function (a, b) { return b.r - a.r; }); cs.forEach(colonie);
      // mutants résistants qui s'installent dans les zones d'inhibition
      P.discs.forEach(function (d) { P.lawns.forEach(function (lw) { var z = P.zoneDisque(d, lw.sp); if (z <= 6 || P.t - lw.t0 < 34 || h1(d.jit * 1e6 | 0, 3) > .6) return; var n = 1 + Math.floor(h1(d.jit * 1e6 | 0, 4) * 3), e = ESP()[lw.sp]; for (var i = 0; i < n; i++) { var a = h1(d.jit * 1e6 | 0, 10 + i) * TAU, rr = z / 2 * (.45 + h1(d.jit * 1e6 | 0, 20 + i) * .4), rad = clamp((P.t - lw.t0 - 34) * .02, 0, .55); colonie({ sp: lw.sp, x: d.x + Math.cos(a) * rr, y: d.y + Math.sin(a) * rr, r: rad, t0: lw.t0, seed: (d.jit * 1e9 | 0) + i }); } }); });
      if (P.contam) moisissure(P.contam);
      }
      P.discs.forEach(disque);
      // traces de la strie, très pâles, qui s'effacent
      var tr = P.traces; if (tr.length) { C.lineCap = 'round'; C.lineJoin = 'round'; tr.forEach(function (t) { var al = clamp(1 - (P.t - t.t) / 2.5, 0, 1) * .32; if (al <= 0.01) return; C.strokeStyle = 'rgba(255,250,235,' + al + ')'; C.lineWidth = .35; C.beginPath(); t.pts.forEach(function (p, i) { i ? C.lineTo(p[0], p[1]) : C.moveTo(p[0], p[1]); }); C.stroke(); }); }
      C.restore();
      var mg = C.createRadialGradient(0, 0, RP - 3.2, 0, 0, RP); mg.addColorStop(0, 'rgba(255,255,255,0)'); mg.addColorStop(.55, 'rgba(255,245,220,.12)'); mg.addColorStop(.85, 'rgba(0,0,0,.18)'); mg.addColorStop(1, 'rgba(0,0,0,.3)'); C.save(); C.beginPath(); C.arc(0, 0, RP - .2, 0, TAU); C.clip(); C.fillStyle = mg; C.fillRect(-RP, -RP, RP * 2, RP * 2); C.restore();
      // reflet du couvercle
      var gl = C.createLinearGradient(-RP, -RP, RP * .4, RP * .6); gl.addColorStop(0, 'rgba(255,255,255,.11)'); gl.addColorStop(.35, 'rgba(255,255,255,.03)'); gl.addColorStop(.5, 'rgba(255,255,255,0)'); C.save(); C.beginPath(); C.arc(0, 0, RP + 1.5, 0, TAU); C.clip(); C.fillStyle = gl; C.fillRect(-RP - 2, -RP - 2, RP * 2 + 4, RP * 2 + 4); C.restore();
      C.restore();
    }
    return { dessiner: dessiner, mm: function (px, py) { var s = W / 768 * PXMM0 * vue.z; return [(px - W / 2) / s + vue.cx, (py - H / 2) / s + vue.cy]; }, px_par_mm: function () { return W / 768 * PXMM0 * vue.z; }, vue: function () { return vue; } };
  }
  g.CUB_RENDU = { creer: creer };
})(typeof window !== 'undefined' ? window : globalThis);
