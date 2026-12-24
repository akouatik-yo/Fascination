/* Microcosmes — les êtres vivants : agents détourés, à leur VRAIE vitesse (µm/s), avec un modèle de nage par espèce.
   Les images (WebP détouré) ont la tête vers la droite (+x). Le calque se dessine en pixels écran (RGBA transparent).
   MCVIVANT.groupe({ especes:[{cle,n}], demi_um, graine, images:{cle:Image}, population?:()=>0..1 }) → { pas(dt_s, vue), dessiner(ctx, vue), compte, agents }
   MCVIVANT.bacteries({ n, demi_um, graine, couleur?, taille_um?, D?, population? }) → même interface (bâtonnets au mouvement brownien)
   MCVIVANT.cyclose({ largeur_um, graine }) → { albedo(canvas), hauteur(canvas), pas(dt_s), dessiner(ctx, vue), w_um, compte }
   vue = { cx, cy, champ_um, px_par_um, z_um, pdc_um, ON, vitesse (1|0.25), largeur_px?, hauteur_px? } (µm de la lame, y vers le bas) */
(function (g) {
  'use strict';
  var TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var rng = function (s) { s = s >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  var gauss = function (r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); };
  var ESP = function (k) { var e = g.ESPECES_REF && g.ESPECES_REF.ESPECES[k]; return (e && e.vivant) || {}; };

  /* ---- modèles de mouvement : chacun reçoit (a, dt, r, ctx) et renvoie le coefficient de vitesse ; `a.f` = déformation de dessin ---- */
  function avance(a, dt, v, L) {
    a.x += Math.cos(a.cap) * v * dt; a.y += Math.sin(a.cap) * v * dt;
    var h = false;
    if (a.x > L) { a.x = L; a.cap = Math.PI - a.cap; h = true; } else if (a.x < -L) { a.x = -L; a.cap = Math.PI - a.cap; h = true; }
    if (a.y > L) { a.y = L; a.cap = -a.cap; h = true; } else if (a.y < -L) { a.y = -L; a.cap = -a.cap; h = true; }
    return h;
  }
  var M = {
    helice: function (a, dt, r, L, V) { // paramécie : hélice, roule sur elle-même, réaction d'évitement
      a.roll += dt * TAU * 1.1;
      if (a.mode === 'recule') { avance(a, dt, -0.3 * a.v * V, L); a.tm -= dt * V; if (a.tm <= 0) { a.mode = 'nage'; a.cap += (r() < .5 ? 1 : -1) * (0.7 + r() * 1.2); a.tm = 3 + r() * 6; } }
      else { a.cap += Math.sin(a.t * 1.4 + a.ph) * 0.9 * dt * V; if (avance(a, dt, a.v * V, L) || (a.tm -= dt * V) <= 0) { a.mode = 'recule'; a.tm = 0.35 + r() * 0.3; } }
      a.f.sy = 0.88 + 0.12 * Math.cos(a.roll); a.f.rot = Math.sin(a.t * 1.4 + a.ph) * 0.12;
    },
    flagelle: function (a, dt, r, L, V) { // euglène : nage en spirale lente, métabolie (le corps se contracte et s'allonge)
      a.cap += Math.sin(a.t * 0.8 + a.ph) * 0.6 * dt * V + (r() - .5) * 0.5 * dt * V; avance(a, dt, a.v * (0.8 + 0.2 * Math.sin(a.t * 2)) * V, L);
      var m = Math.sin(a.t * 1.2 + a.ph); a.f.sx = 1 + 0.12 * m; a.f.sy = 1 - 0.14 * m; a.f.rot = Math.sin(a.t * TAU * 1.5 * V) * 0.05;
    },
    roule: function (a, dt, r, L, V) { // volvox : roule sur lui-même en avançant doucement
      a.cap += Math.sin(a.t * 0.25 + a.ph) * 0.25 * dt * V; avance(a, dt, a.v * V, L); a.spin += dt * 0.35 * V; a.f.rot = a.spin;
    },
    couronne: function (a, dt, r, L, V) { // rotifère : nage puis s'ancre et brasse l'eau avec sa couronne
      a.tm -= dt * V;
      if (a.mode === 'nage') { a.cap += Math.sin(a.t * 1.1 + a.ph) * 0.7 * dt * V; avance(a, dt, a.v * V, L); if (a.tm <= 0) { a.mode = 'ancre'; a.tm = 2 + r() * 4; } }
      else if (a.tm <= 0) { a.mode = 'nage'; a.tm = 3 + r() * 5; a.cap += (r() - .5) * 2; }
      a.f.sx = 1 + (a.mode === 'ancre' ? 0.04 * Math.sin(a.t * 9) : 0.03 * Math.sin(a.t * 5)); a.f.skew = Math.sin(a.t * 2.2 + a.ph) * 0.08;
    },
    marche: function (a, dt, r, L, V) { // tardigrade : marche lente par à-coups
      a.tm -= dt * V;
      if (a.mode === 'pause') { if (a.tm <= 0) { a.mode = 'nage'; a.tm = 4 + r() * 8; a.cap += (r() - .5) * 1.4; } }
      else { avance(a, dt, a.v * (0.7 + 0.5 * Math.sin(a.t * TAU * 0.5)) * V, L); a.cap += (r() - .5) * 0.3 * dt; if (a.tm <= 0) { a.mode = 'pause'; a.tm = 2 + r() * 5; } }
      a.f.rot = Math.sin(a.t * TAU * 0.5 * V) * 0.06; a.f.sy = 1 + 0.02 * Math.sin(a.t * TAU * 0.5);
    },
    pedoncule: function (a, dt, r, L, V) { // vorticelle, stentor : fixé ; se rétracte en quelques ms, se redéploie en secondes
      a.tm -= dt;
      if (a.mode === 'tendu' && a.tm <= 0) { a.mode = 'retracte'; a.k = 0.35; a.tm = 0.01; }
      else if (a.mode === 'retracte') { a.tm -= dt; if (a.tm <= 0) { a.mode = 'deploie'; a.tm = a.deploie; } }
      else if (a.mode === 'deploie') { a.k = Math.min(1, a.k + dt * (1 - 0.35) / a.deploie); if (a.k >= 1) { a.mode = 'tendu'; a.tm = 6 + r() * 16; } }
      else a.k = 1;
      a.f.sx = a.k; a.f.rot = Math.sin(a.t * 0.7 + a.ph) * 0.04; a.f.ancre = true;
    },
    amiboide: function (a, dt, r, L, V) { // amibe : 1 à 2 µm/s, forme qui ondule
      a.cap += (r() - .5) * 1.2 * dt * V; avance(a, dt, a.v * (0.5 + 0.5 * Math.sin(a.t * 0.4 + a.ph)) * V, L);
      a.f.sx = 1 + 0.1 * Math.sin(a.t * 0.5 + a.ph); a.f.sy = 1 - 0.1 * Math.sin(a.t * 0.5 + a.ph); a.f.rot = Math.sin(a.t * 0.3 + a.ph) * 0.15;
    },
    saute: function (a, dt, r, L, V) { // daphnie : à-coups de ~5 Hz des antennes, cœur à ~4 Hz
      var p = Math.abs(Math.sin(a.t * TAU * 2.5 * V));
      a.cap += Math.sin(a.t * 0.5 + a.ph) * 0.8 * dt * V; avance(a, dt, a.v * (0.25 + 0.9 * p) * V, L);
      a.f.rot = Math.sin(a.t * TAU * 2.5 * V) * 0.05; a.f.sy = 1 + 0.015 * Math.sin(a.t * TAU * 4 * V);
    },
    ondule: function (a, dt, r, L, V) { // nématode : ondulation sinusoïdale, avance par l'ondulation
      a.cap += (r() - .5) * 0.8 * dt * V; avance(a, dt, a.v * V, L); a.f.onde = a.t * TAU * 1.5 * V;
    },
    brownien: function (a, dt, r, L, V) { // levures : agitation brownienne
      var s = Math.sqrt(2 * 0.15 * dt * V); a.x = clamp(a.x + gauss(r) * s, -L, L); a.y = clamp(a.y + gauss(r) * s, -L, L); a.cap += gauss(r) * 0.02;
    }
  };

  function nouvelAgent(cle, r, L) {
    var p = ESP(cle), a = { cle: cle, modele: p.modele || 'brownien', x: (r() * 2 - 1) * L, y: (r() * 2 - 1) * L, cap: r() * TAU, z: r() < 0.35 ? (r() - 0.5) * 6 : (r() - 0.5) * 80, taille_um: p.taille_um || 50, v: p.vitesse_um_s || 0,
      t: r() * 20, ph: r() * TAU, roll: r() * TAU, spin: r() * TAU, mode: 'nage', tm: 1 + r() * 5, k: 1, f: {}, deploie: p.deploiement_s || 3 };
    if (a.modele === 'pedoncule' || a.modele === 'trompette') { a.modele = 'pedoncule'; a.mode = 'tendu'; a.tm = 2 + r() * 12; a.deploie = p.deploiement_s || 4; if (cle === 'stentor') a.v = 0; }
    if (a.modele === 'marche') a.mode = r() < .5 ? 'pause' : 'nage';
    return a;
  }

  function dessinAgent(ctx, a, img, vue, W, H) {
    var s = vue.px_par_um, sx = (a.x - vue.cx) * s + W / 2, sy = (a.y - vue.cy) * s + H / 2;
    var len = a.taille_um * s; if (len < 1.2) return;
    var m = Math.max(len, 8); if (sx < -m || sx > W + m || sy < -m || sy > H + m) return;
    var f = a.f, ar = img ? img.height / img.width : 0.4, w = len * (f.sx || 1), h = len * ar * (f.sy || 1);
    var dz = Math.abs(a.z - (vue.z_um || 0)), fl = Math.max(0, dz - (vue.pdc_um || 20) / 2) * (vue.ON || 0.25) * s * 0.5; fl = Math.min(fl, 14);
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(a.cap + (f.rot || 0));
    if (fl > 0.5) ctx.filter = 'blur(' + fl.toFixed(1) + 'px)';
    if (f.skew) ctx.transform(1, 0, f.skew, 1, 0, 0);
    var ox = f.ancre ? 0 : -w / 2; if (f.ancre) ctx.translate(-len / 2, 0); // pivot sur le pied
    if (img) {
      if (f.onde !== undefined) { var N = 14, sw = img.width / N; for (var i = 0; i < N; i++) { var u = i / N, dy = Math.sin(f.onde - u * 7) * h * 0.18 * (0.4 + u); ctx.drawImage(img, i * sw, 0, sw + 1, img.height, ox + u * w, -h / 2 + dy, w / N + 1, h); } }
      else ctx.drawImage(img, ox, -h / 2, w, h);
    } else { ctx.fillStyle = 'rgba(120,150,110,.6)'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  function groupe(o) {
    var r = rng(o.graine || 1), L = o.demi_um || 1500, ag = [], imgs = o.images || {};
    (o.especes || []).forEach(function (e) { for (var i = 0; i < e.n; i++) ag.push(nouvelAgent(e.cle, r, L)); });
    var G = { agents: ag, compte: ag.length,
      pas: function (dt, vue) {
        var V = (vue && vue.vitesse) || 1; dt = Math.min(dt, 0.5);   // une image lente ne ralentit pas le vivant : on rattrape par petits pas
        var pop = o.population ? o.population() : 1, n = Math.max(1, Math.round(ag.length * pop)); G.compte = n;
        for (var np = Math.max(1, Math.ceil(dt / 0.06)), h = dt / np; np > 0; np--) for (var i = 0; i < ag.length; i++) { var a = ag[i]; a.t += h * V; (M[a.modele] || M.brownien)(a, h, r, L, V); }
      },
      dessiner: function (ctx, vue) {
        var W = vue.largeur_px || ctx.canvas.width, H = vue.hauteur_px || ctx.canvas.height;
        for (var i = 0; i < G.compte; i++) dessinAgent(ctx, ag[i], imgs[ag[i].cle], vue, W, H);
      },
      plusProche: function (x, y) { var b = null, d = 1e18; ag.forEach(function (a) { var q = (a.x - x) * (a.x - x) + (a.y - y) * (a.y - y); if (q < d) { d = q; b = a; } }); return b; } };
    return G;
  }

  /* Bactéries : petits bâtonnets (0,7 × 2 µm) en agitation brownienne (aucune nage active) */
  function bacteries(o) {
    var r = rng(o.graine || 5), L = o.demi_um || 40, N = o.n || 120, taille = o.taille_um || [0.8, 2.2], D = o.D || 0.4, col = o.couleur || [52, 74, 150], b = [];
    for (var i = 0; i < N; i++) b.push({ x: (r() * 2 - 1) * L, y: (r() * 2 - 1) * L, cap: r() * TAU, l: taille[0] + r() * (taille[1] - taille[0]), z: (r() - .5) * 2 });
    var G = { agents: b, compte: N, pas: function (dt, vue) {
        var V = (vue && vue.vitesse) || 1, s = Math.sqrt(2 * D * Math.min(dt, 0.5) * V), n = Math.max(1, Math.round(N * (o.population ? o.population() : 1))); G.compte = n;
        for (var i = 0; i < n; i++) { var a = b[i]; a.x = clamp(a.x + gauss(r) * s, -L, L); a.y = clamp(a.y + gauss(r) * s, -L, L); a.cap += gauss(r) * 0.15 * Math.sqrt(dt); }
      },
      dessiner: function (ctx, vue) {
        var W = vue.largeur_px || ctx.canvas.width, H = vue.hauteur_px || ctx.canvas.height, s = vue.px_par_um;
        ctx.lineCap = 'round';
        for (var i = 0; i < G.compte; i++) {
          var a = b[i], X = (a.x - vue.cx) * s + W / 2, Y = (a.y - vue.cy) * s + H / 2; if (X < -20 || X > W + 20 || Y < -20 || Y > H + 20) continue;
          var wd = Math.max(1, 0.75 * s), ln = a.l * s, c = Math.cos(a.cap) * (ln - wd) / 2, d = Math.sin(a.cap) * (ln - wd) / 2;
          var fl = Math.max(0, Math.abs(a.z - (vue.z_um || 0)) - (vue.pdc_um || 1) / 2) * (vue.ON || 1) * s * 0.5; if (fl > 0.5) ctx.filter = 'blur(' + Math.min(fl, 6).toFixed(1) + 'px)';
          ctx.strokeStyle = 'rgba(' + col.join(',') + ',0.82)'; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(X - c, Y - d); ctx.lineTo(X + c, Y + d); ctx.stroke(); if (fl > 0.5) ctx.filter = 'none';
        }
      }, plusProche: function () { return null; } };
    return G;
  }

  /* Cyclose de l'élodée : cellules en briques (tuile symétrique par miroir), chloroplastes qui circulent le long des parois.
     parcours 1 : une boucle autour de la vacuole ; parcours 2 : deux boucles en sens inverse (une par moitié de cellule). */
  function cyclose(o) {
    var r = rng(o.graine || 101), Lc = 110, Wc = 38, nx = 4, ny = 10, w = nx * Lc, h = ny * Wc, cells = [];
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var off = (j & 1) ? Lc / 2 : 0, x0 = i * Lc + off - w / 2, y0 = j * Wc - h / 2;
      var c = { x0: x0, y0: y0, sens: r() < .5 ? 1 : -1, v: 3.5 + r() * 5.5, parcours: r() < .5 ? 1 : 2, n: 44 + Math.floor(r() * 18), ph: r() * TAU, nx: x0 + Lc * (0.35 + r() * 0.3), ny: y0 + Wc * (0.3 + r() * 0.4) };
      cells.push(c);
    }
    var G = { w_um: w, h_um: h, compte: cells.length, parcours: 0, t: 0, cells: cells };
    // albedo / hauteur : cellules vues de dessus, parois claires, vacuole plus pâle, noyau gris, sans chloroplastes (ils bougent)
    var S = 1536, sc = S / w, al = document.createElement('canvas'); al.width = al.height = S; var x = al.getContext('2d');
    x.fillStyle = '#d9e2c2'; x.fillRect(0, 0, S, S);
    var hh = document.createElement('canvas'); hh.width = hh.height = S; var y = hh.getContext('2d'); y.fillStyle = '#404040'; y.fillRect(0, 0, S, S);
    function cellule(cx, cy) { // dessine la cellule et ses copies de bord (la tuile se raccorde)
      [-1, 0, 1].forEach(function (di) { [-1, 0, 1].forEach(function (dj) {
        var X = (cx + di * w + w / 2) * sc, Y = (cy + dj * h + h / 2) * sc;
        var rr = function (ctx, ins, col, lw) { ctx.beginPath(); var a = X + ins * sc, b = Y + ins * sc, ww = Lc * sc - 2 * ins * sc, hg = Wc * sc - 2 * ins * sc, q = 6 * sc; ctx.roundRect(a, b, ww, hg, q); if (col) { ctx.fillStyle = col; ctx.fill(); } if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = '#8a9a6e'; ctx.stroke(); } };
        rr(x, 0.8, '#e3ead0', 0); rr(x, 4, '#ecf1dd', 0); rr(x, 0.8, null, 2.2 * sc); rr(y, 0.8, '#8c8c8c', 0); rr(y, 4, '#707070', 0); rr(y, 0.8, null, 2 * sc);
      }); });
    }
    cells.forEach(function (c) { cellule(c.x0, c.y0); });
    cells.forEach(function (c) { [-1, 0, 1].forEach(function (di) { [-1, 0, 1].forEach(function (dj) { var X = (c.nx + di * w + w / 2) * sc, Y = (c.ny + dj * h + h / 2) * sc, g1 = x.createRadialGradient(X, Y, 0, X, Y, 5 * sc); g1.addColorStop(0, 'rgba(120,130,110,.85)'); g1.addColorStop(1, 'rgba(120,130,110,0)'); x.fillStyle = g1; x.beginPath(); x.arc(X, Y, 5 * sc, 0, TAU); x.fill(); }); }); });
    G.albedo = al; G.hauteur = hh;
    // trajectoire : position (µm, repère tuile) du chloroplaste k de la cellule c au temps t
    function pos(c, k, t) {
      var h1 = Math.sin(k * 12.9898 + c.ph * 78.233) * 43758.5453, ins = 3.5 + 7 * (h1 - Math.floor(h1)), A = Lc - 2 * ins, B = Wc - 2 * ins, per = 2 * (A + B), tr = G.parcours || c.parcours, u = (k / c.n * per + c.sens * c.v * t) % per; if (u < 0) u += per;
      var px, py;
      if (tr === 1) { if (u < A) { px = u; py = 0; } else if (u < A + B) { px = A; py = u - A; } else if (u < 2 * A + B) { px = A - (u - A - B); py = B; } else { px = 0; py = B - (u - 2 * A - B); } return [c.x0 + ins + px, c.y0 + ins + py]; }
      var half = A / 2, p2 = 2 * (half + B), dir = (k & 1) ? 1 : -1; u = ((k / c.n * p2 * 2 + dir * c.sens * c.v * t) % p2 + p2) % p2; var ox = (k & 1) ? half : 0, q;
      if (u < half) { px = u; py = 0; } else if (u < half + B) { px = half; py = u - half; } else if (u < 2 * half + B) { px = half - (u - half - B); py = B; } else { px = 0; py = B - (u - 2 * half - B); }
      return [c.x0 + ins + ox + px, c.y0 + ins + py];
    }
    G.pas = function (dt, vue) { G.t += Math.min(dt, 0.5) * ((vue && vue.vitesse) || 1); };
    G.dessiner = function (ctx, vue) {
      var W = vue.largeur_px || ctx.canvas.width, H = vue.hauteur_px || ctx.canvas.height, s = vue.px_par_um, hw = W / 2 / s, hhh = H / 2 / s;
      var i0 = Math.floor((vue.cx - hw + w / 2) / w), i1 = Math.floor((vue.cx + hw + w / 2) / w), j0 = Math.floor((vue.cy - hhh + h / 2) / h), j1 = Math.floor((vue.cy + hhh + h / 2) / h);
      var rad = Math.max(1, 2.7 * s) , ry = rad * 0.7, fl = Math.max(0, Math.abs(0 - (vue.z_um || 0)) - (vue.pdc_um || 20) / 2) * (vue.ON || .25) * s * .5;
      if (fl > 0.5) ctx.filter = 'blur(' + Math.min(fl, 10).toFixed(1) + 'px)';
      var nmax = 0; if (s < 0.4) return; // trop loin : les chloroplastes sont sous le pixel
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
        var mx = i & 1 ? -1 : 1, my = j & 1 ? -1 : 1;
        for (var ci = 0; ci < cells.length; ci++) {
          var c = cells[ci];
          for (var k = 0; k < c.n; k++) {
            var p = pos(c, k, G.t), X0 = p[0] + Lc * 0.0, Y0 = p[1]; // le miroir suppose des positions par rapport au centre de tuile
            if (X0 < -w / 2 || X0 > w / 2 || Y0 < -h / 2 || Y0 > h / 2) continue;
            var wx = i * w + (mx < 0 ? -X0 : X0), wy = j * h + (my < 0 ? -Y0 : Y0), X = (wx - vue.cx) * s + W / 2, Y = (wy - vue.cy) * s + H / 2;
            if (X < -rad || X > W + rad || Y < -rad || Y > H + rad) continue;
            ctx.fillStyle = 'rgba(60,128,44,.88)'; ctx.beginPath(); ctx.ellipse(X, Y, rad, ry, c.ph + k, 0, TAU); ctx.fill();
            if (rad > 3.5) { ctx.fillStyle = 'rgba(150,200,90,.55)'; ctx.beginPath(); ctx.ellipse(X - rad * .2, Y - ry * .25, rad * .45, ry * .35, 0, 0, TAU); ctx.fill(); }
            nmax++;
          }
        }
      }
      if (fl > 0.5) ctx.filter = 'none';
    };
    G.plusProche = function () { return null; };
    return G;
  }

  var API = { groupe: groupe, bacteries: bacteries, cyclose: cyclose, rng: rng, MODELES: Object.keys(M) };
  g.MCVIVANT = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
