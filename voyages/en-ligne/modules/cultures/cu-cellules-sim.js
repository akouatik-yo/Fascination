/* Voyages — Cultures : simulation des cellules en culture (fibroblastes, cicatrisation, neurones, cellules cardiaques, levures).
   Chaque simulation avance en secondes SIMULÉES (âge de la culture) ; la dynamique rapide (battements, calcium, agitation) suit l'horloge réelle.
   CUC_SIM.creer(type, { graine, T_C, age_s }) → sim
     sim.avancer(dS)            fait vieillir la culture de dS secondes simulées (pas internes bornés)
     sim.reglage                { T_C, nutriments (0..1), CO2 (0..1), ... } modifiable à tout moment
     sim.stats()                → { n, confluence, mitoses, trou_um, ph, ... } (pour les petits relevés à l'écran)
     sim.age_s, sim.w_um, sim.h_um, sim.cells, sim.evenements
   Vitesses de référence : migration des fibroblastes ~ 0,4 µm/min ; fermeture d'une blessure d'épithélium ~ 8 µm/h par bord ;
   axone en culture ~ 30 µm/h ; mitose ~ 45 min ; battement ~ 1 Hz, front d'activation ~ 3 cm/s ; bourgeonnement de la levure : cycle ~ 90 min à 30 °C. */
(function (g) {
  'use strict';
  var TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, lerp = function (a, b, t) { return a + (b - a) * t; };
  function rng(s) { s = s >>> 0; var f = function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.etat = function (v) { if (v !== undefined) s = v >>> 0; return s; }; return f; }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(TAU * r()); }
  /* Facteur de vitesse du vivant selon la température : 0 sous T_min, ~1 à T_opt, déclin puis mort au-delà de T_max. -1 = létal. */
  function facteurT(T, c) {
    if (T <= c.T_min) return 0; if (T >= c.T_max) return -1;
    if (T <= c.T_opt) return Math.pow(2, (T - c.T_opt) / 10) * clamp((T - c.T_min) / 4, 0, 1);
    return clamp(1 - (T - c.T_opt) / (c.T_max - c.T_opt) * 0.7, 0.3, 1);
  }
  var CROIS = { // d'après ESPECES_REF (doublement_min, T_*), repris ici pour ne pas dépendre de l'ordre de chargement
    fibroblastes: { dbl: 1440, T_min: 32, T_opt: 37, T_max: 41 }, cicatrisation: { dbl: 1080, T_min: 32, T_opt: 37, T_max: 41 },
    neurones: { dbl: 0, T_min: 31, T_opt: 37, T_max: 41 }, cardiomyocytes: { dbl: 0, T_min: 30, T_opt: 37, T_max: 41 },
    levures: { dbl: 90, T_min: 5, T_opt: 30, T_max: 45 }
  };
  var CHAMP = { fibroblastes: [520, 330], cicatrisation: [640, 400], neurones: [560, 350], cardiomyocytes: [420, 280], levures: [96, 60] };

  /* ---------- grille de voisinage (hachage spatial) ---------- */
  function Grille(w, h, pas, tore) {
    var nx = Math.max(1, Math.ceil(w / pas)), ny = Math.max(1, Math.ceil(h / pas)), c = new Array(nx * ny);
    return {
      nx: nx, ny: ny, pas: pas,
      vider: function () { for (var i = 0; i < c.length; i++) c[i] = null; },
      ajouter: function (a) { var i = clamp(Math.floor(a.x / pas), 0, nx - 1) + clamp(Math.floor(a.y / pas), 0, ny - 1) * nx; (c[i] || (c[i] = [])).push(a); },
      voisins: function (a, fn) {
        var ix = Math.floor(a.x / pas), iy = Math.floor(a.y / pas);
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var jx = ix + dx, jy = iy + dy;
          if (tore) { jx = (jx + nx) % nx; jy = (jy + ny) % ny; } else if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
          var L = c[jx + jy * nx]; if (L) for (var k = 0; k < L.length; k++) if (L[k] !== a) fn(L[k]);
        }
      }
    };
  }
  function dtore(a, b, W, H) { var dx = b.x - a.x, dy = b.y - a.y; if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W; if (dy > H / 2) dy -= H; else if (dy < -H / 2) dy += H; return [dx, dy]; }
  function enroule(a, W, H) { if (a.x < 0) a.x += W; else if (a.x >= W) a.x -= W; if (a.y < 0) a.y += H; else if (a.y >= H) a.y -= H; }

  /* ================= FIBROBLASTES : se déplacent, s'alignent, se divisent, s'inhibent au contact ================= */
  function fibroblastes(S, R) {
    var W = S.w_um, H = S.h_um, G = Grille(W, H, 90, true), n0 = 15;
    var nouvelle = function (x, y, ang) { return { x: x, y: y, ang: ang, L: 95 + R() * 45, Wd: 13 + R() * 6, cycle: R(), mt: -1, ph: R() * TAU, v: 0.3 + R() * 0.2, rond: 0, nuc: R() }; };
    for (var i = 0; i < n0; i++) S.cells.push(nouvelle(R() * W, R() * H, R() * TAU));
    S.pas = function (dt) {
      var T = S.reglage.T_C, f = facteurT(T, CROIS.fibroblastes), nut = S.reglage.nutriments;
      var aire = 0; S.cells.forEach(function (a) { aire += a.L * a.Wd * 0.65; }); S.conf = clamp(aire / (W * H), 0, 1.4);
      S.ph = clamp(7.4 - 0.9 * S.conf - 0.5 * (1 - nut) + (S.reglage.CO2 - 0.05) * -4, 6.4, 7.8);
      if (f < 0) { S.mort = clamp((S.mort || 0) + dt / 1200, 0, 1); }
      G.vider(); S.cells.forEach(function (a) { G.ajouter(a); });
      var nouv = [], dm = dt / 60;
      S.cells.forEach(function (a) {
        if (f < 0) return;
        if (a.mt >= 0) { // mitose : 0-22 prophase/arrondi, 22-32 métaphase, 32-38 anaphase, 38-45 cytodiérèse
          a.mt += dm * Math.max(f, 0.2);
          a.rond = a.mt < 22 ? a.mt / 22 : a.mt < 38 ? 1 : 1 - (a.mt - 38) / 7 * 0.2;
          if (a.mt >= 45) { // deux filles qui se réétalent
            var ca = Math.cos(a.axe), sa = Math.sin(a.axe), b = nouvelle(a.x + ca * 9, a.y + sa * 9, a.ang + (R() - .5) * 1.2);
            a.x -= ca * 9; a.y -= sa * 9; a.mt = -1; a.cycle = 0; a.rond = 0.8; a.L = 40; a.Wd = 20; b.rond = 0.8; b.L = 40; b.Wd = 20; b.cycle = 0; nouv.push(b); S.nMitoses = (S.nMitoses || 0) + 1;
            S.evenements.push({ t: S.age_s, quoi: 'mitose', x: a.x, y: a.y });
          }
          return;
        }
        if (a.rond > 0) { a.rond = Math.max(0, a.rond - dm / 70); a.L = Math.min(a.L + dm * 1.6, 115); a.Wd = Math.max(a.Wd - dm * 0.1, 14); }
        var fn = f > 0 ? f : 0, vx = 0, vy = 0, nv = 0, al = 0, rx = 0, ry = 0;
        G.voisins(a, function (b) {
          var d = dtore(a, b, W, H), dd = Math.hypot(d[0], d[1]) + 1e-6; if (dd > 100) return;
          nv++; var dang = Math.sin(2 * (b.ang - a.ang)); al += dang * clamp(1 - dd / 100, 0, 1);
          var s = (a.L + b.L) * 0.28; if (dd < s) { var p = (s - dd) / s; rx -= d[0] / dd * p; ry -= d[1] / dd * p; }
        });
        a.ang += (al * 0.05 + gauss(R) * 0.04) * dm * 0.25; // alignement nématique, un peu de diffusion rotationnelle
        var vit = a.v * fn * (1 - clamp(S.conf, 0, 1) * 0.55) * (0.6 + 0.4 * nut);
        a.x += (Math.cos(a.ang) * vit + rx * 0.9) * dm; a.y += (Math.sin(a.ang) * vit + ry * 0.9) * dm; enroule(a, W, H);
        if (R() < 0.0006 * dm) a.ang += Math.PI; // inversion de polarité
        // cycle cellulaire : inhibé par le contact, ralenti si pH bas / manque de nutriments
        var dens = clamp(1 - Math.pow(S.conf / 1.05, 3), 0, 1);
        a.cycle += dm / (CROIS.fibroblastes.dbl * 0.0007 * 60 / 60 * 1) * 0; // (voir ci-dessous)
        a.cycle += dm / (CROIS.fibroblastes.dbl * 0.93) * fn * dens * clamp(nut * 1.2, 0, 1) * (S.ph < 6.9 ? 0.4 : 1);
        if (a.cycle >= 1 && a.rond <= 0.05 && R() < 0.02 * dm) { a.mt = 0; a.axe = a.ang + Math.PI / 2 * 0 + (R() - .5) * 0.2; a.axe = a.ang; a.cycle = 0; }
      });
      S.cells = S.cells.concat(nouv);
      S.nutr_conso = (S.nutr_conso || 0);
    };
    S.stats = function () { return { n: S.cells.length, confluence: clamp(S.conf || 0, 0, 1), mitoses: S.cells.filter(function (c) { return c.mt >= 0; }).length, ph: S.ph, total_mitoses: S.nMitoses || 0, mort: S.mort || 0 }; };
  }

  /* ================= CICATRISATION : épithélium (MDCK) blessé, les bords avancent ================= */
  function cicatrisation(S, R) {
    var W = S.w_um, H = S.h_um, r0 = 12.5, G = Grille(W, H, 40, false);
    var gx0 = W * 0.5 - 115, gx1 = W * 0.5 + 115; S.gap = [gx0, gx1]; S.griffe = { x0: gx0, x1: gx1 };
    var cree = function (x, y) { return { x: x, y: y, r: r0 * (0.85 + R() * 0.3), cycle: R() * 0.8, ang: R() * TAU, mt: -1, lead: 0, nuc: R(), vx: 0, vy: 0 }; };
    // empilement quasi hexagonal, bruité
    var dx = r0 * 1.78, dy = r0 * 1.54, row = 0;
    for (var y = r0; y < H; y += dy, row++) for (var x = r0 + (row % 2) * dx / 2; x < W; x += dx) if (x < gx0 || x > gx1) S.cells.push(cree(x + gauss(R) * 1.5, y + gauss(R) * 1.5));
    S.griffer = function (xa, ya, xb, yb, rayon) { // coup de pointe : retire les cellules le long d'un trait
      rayon = rayon || 26; var n0 = S.cells.length, vx = xb - xa, vy = yb - ya, L2 = vx * vx + vy * vy || 1;
      S.cells = S.cells.filter(function (c) { var t = clamp(((c.x - xa) * vx + (c.y - ya) * vy) / L2, 0, 1), px = xa + vx * t - c.x, py = ya + vy * t - c.y; return px * px + py * py > rayon * rayon; });
      S.evenements.push({ t: S.age_s, quoi: 'blessure', x: xb, y: yb }); return n0 - S.cells.length;
    };
    S.pas = function (dt) {
      var f = facteurT(S.reglage.T_C, CROIS.cicatrisation), nut = S.reglage.nutriments, dm = dt / 60; if (f < 0) { S.mort = clamp((S.mort || 0) + dt / 1200, 0, 1); return; }
      G.vider(); S.cells.forEach(function (a) { G.ajouter(a); });
      var rho = {}, nouv = [], v0 = 0.15 * f * (0.6 + 0.4 * nut);
      S.cells.forEach(function (a) {
        var gx = 0, gy = 0, nv = 0, rx = 0, ry = 0;
        G.voisins(a, function (b) {
          var ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey) + 1e-6, s = a.r + b.r;
          if (d < 55) { nv++; gx += ex / d * clamp(1 - d / 55, 0, 1); gy += ey / d * clamp(1 - d / 55, 0, 1); }
          if (d < s * 0.98) { var p = (s * 0.98 - d) / s; rx -= ex / d * p; ry -= ey / d * p; }
        });
        a.nv = nv; var g2 = Math.hypot(gx, gy); // direction de l'espace libre = opposé du gradient de voisinage
        var libre = clamp(g2 / 2.2, 0, 1); a.lead = lerp(a.lead, libre, 0.2);
        var mx = g2 > 0.05 ? -gx / g2 * libre : 0, my = g2 > 0.05 ? -gy / g2 * libre : 0;
        var bruit = 0.03 * v0 * 6;
        a.x += (mx * v0 * (1 + 0.8 * libre) + rx * 1.4 + gauss(R) * bruit) * dm; a.y += (my * v0 * (1 + 0.8 * libre) + ry * 1.4 + gauss(R) * bruit) * dm;
        a.x = clamp(a.x, 4, W - 4); a.y = (a.y + H) % H;
        var ddens = clamp((nv - 2.5) / 3, 0, 1); // un peu plus de division près du front, inhibée au contact complet
        a.cycle += dm / (CROIS.cicatrisation.dbl * 1.0) * f * clamp(1.3 - ddens * 1.1, 0.15, 1.2) * nut;
        if (a.cycle >= 1) { a.cycle = 0; if (nv < 7.5 && S.cells.length + nouv.length < 1500) { var b = cree(a.x + gauss(R) * 6, a.y + gauss(R) * 6); b.r = a.r * 0.8; a.r *= 0.88; b.cycle = 0; nouv.push(b); S.nMitoses = (S.nMitoses || 0) + 1; } }
        if (a.r < r0) a.r = Math.min(r0 * (0.85 + (a.nuc) * 0.3), a.r + dm * 0.03);
      });
      S.cells = S.cells.concat(nouv);
      // réservoir : les bords du champ sont reliés au reste de la boîte (les cellules y sont réapprovisionnées)
      var zone = 38; for (var k = 0; k < 2; k++) {
        var xs = k ? W - zone : 0, c = S.cells.filter(function (a) { return a.x >= xs && a.x < xs + zone; }).length, cible = zone * H / (Math.PI * r0 * r0 * 1.15) * 0.78;
        for (var m = c; m < cible && m < c + 3; m++) S.cells.push(cree(k ? W - 3 - R() * 8 : 3 + R() * 8, R() * H));
      }
      // élimination des cellules qui s'empilent
      if (S.cells.length > 1600) S.cells.length = 1600;
    };
    S.trou = function () { // largeur de la zone libre au milieu du champ (µm) : médiane sur des bandes horizontales
      var bandes = 10, res = [];
      for (var b = 0; b < bandes; b++) {
        var y0 = b * H / bandes, y1 = (b + 1) * H / bandes, xl = 0, xr = W;
        S.cells.forEach(function (c) { if (c.y < y0 || c.y >= y1) return; if (c.x < W / 2) xl = Math.max(xl, c.x + c.r * 0.5); else xr = Math.min(xr, c.x - c.r * 0.5); });
        res.push(Math.max(0, xr - xl));
      } res.sort(function (a, b) { return a - b; }); return res[bandes >> 1];
    };
    S.stats = function () { var t = S.trou(); S.trou0 = S.trou0 || 230; return { n: S.cells.length, trou_um: t, ferme: clamp(1 - t / S.trou0, 0, 1), total_mitoses: S.nMitoses || 0, mort: S.mort || 0 }; };
    S.trou0 = 230;
  }

  /* ================= NEURONES : prolongements qui poussent, se ramifient, se connectent ================= */
  function neurones(S, R) {
    var W = S.w_um, H = S.h_um, N = 11;
    for (var i = 0; i < N; i++) {
      var ok = false, x, y, tries = 0;
      while (!ok && tries++ < 80) { x = 40 + R() * (W - 80); y = 40 + R() * (H - 80); ok = S.cells.every(function (c) { return Math.hypot(c.x - x, c.y - y) > 110; }); }
      S.cells.push({ x: x, y: y, r: 6.5 + R() * 2.2, ph: R() * TAU, neurites: [], axone: null, t0: R() * 5400, spike: -9, taux: 0.06 + R() * 0.12, stade: 0, nuc: R(), conn: [] });
    }
    S.liens = []; // synapses : { a, b, pts } ; trajet d'un influx
    var jour = 86400;
    S.pas = function (dt) {
      var f = facteurT(S.reglage.T_C, CROIS.neurones), nut = S.reglage.nutriments, dh = dt / 3600; if (f < 0) { S.mort = clamp((S.mort || 0) + dt / 1200, 0, 1); return; }
      var age = S.age_s;
      S.cells.forEach(function (c, ci) {
        var t = age - c.t0; if (t < 0) return;
        c.stade = t < 3 * 3600 ? 1 : t < 1.3 * jour ? 2 : t < 3 * jour ? 3 : 4; // 1 lamellipodes, 2 neurites mineurs, 3 axone, 4 dendrites + connexions
        if (c.neurites.length < 3 + (ci % 3) && t > 3600 * (1 + c.neurites.length * 1.5)) { // de nouveaux neurites naissent autour du soma
          var a0 = R() * TAU; c.neurites.push({ pts: [[c.x + Math.cos(a0) * c.r, c.y + Math.sin(a0) * c.r]], ang: a0, tip: true, rol: c.neurites.length === 0 && ci % 1 === 0 ? 'mineur' : 'mineur', v: 3 + R() * 4, ep: 1.6, sol: 0, ram: 0, cible: -1, fini: false });
        }
        if (t > 1.2 * jour && !c.axone && c.neurites.length) { // le plus long devient l'axone
          var mx = c.neurites.reduce(function (m, n) { return n.pts.length > m.pts.length ? n : m; }, c.neurites[0]); mx.rol = 'axone'; mx.v = 28 + R() * 14; mx.ep = 1.1; c.axone = mx;
        }
        if (t > 3 * jour) c.neurites.forEach(function (n) { if (n.rol === 'mineur') { n.rol = 'dendrite'; n.v = 9 + R() * 6; n.ep = 2.2; } });
        c.neurites.forEach(function (n) {
          if (!n.tip || n.fini) return;
          var v = n.v * f * (0.5 + 0.5 * nut), dist = v * dh; if (n.rol === 'mineur' && n.pts.length > 12) dist *= 0.02; // les mineurs font des allers-retours courts
          if (n.rol === 'dendrite' && n.pts.length > 40) dist *= 0.25;
          var pas = 4, k = Math.max(1, Math.round(dist / pas)); if (dist < 0.4) return;
          for (var u = 0; u < k; u++) {
            var p = n.pts[n.pts.length - 1];
            // chimiotactisme faible vers le soma voisin le plus proche (pour l'axone) ; évite les bords
            if (n.rol === 'axone' || n.rol === 'dendrite') { if (n.cible < 0) { var best = 1e9; S.cells.forEach(function (o, oi) { if (o === c) return; var d = Math.hypot(o.x - c.x, o.y - c.y); if (d < best && d > 60 && c.conn.indexOf(oi) < 0) { best = d; n.cible = oi; } }); } }
            var o = n.cible >= 0 ? S.cells[n.cible] : null;
            if (o) { var da = Math.atan2(o.y - p[1], o.x - p[0]) - n.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); n.ang += da * (n.rol === 'axone' ? 0.09 : 0.03); }
            n.ang += gauss(R) * (n.rol === 'axone' ? 0.05 : n.rol === 'mineur' ? 0.14 : 0.07);
            var nx = p[0] + Math.cos(n.ang) * pas, ny = p[1] + Math.sin(n.ang) * pas;
            if (nx < 8 || nx > W - 8) n.ang = Math.PI - n.ang; if (ny < 8 || ny > H - 8) n.ang = -n.ang;
            nx = clamp(nx, 8, W - 8); ny = clamp(ny, 8, H - 8); n.pts.push([nx, ny]);
            if (n.rol !== 'mineur' && R() < 0.012 && n.pts.length > 14 && n.ram < (n.rol === 'axone' ? 3 : 4) && c.neurites.length < 13) { // branche collatérale
              n.ram++; var a1 = n.ang + (R() < .5 ? 1 : -1) * (0.8 + R() * 0.5);
              c.neurites.push({ pts: [[nx, ny]], ang: a1, tip: true, rol: 'dendrite', v: 6 + R() * 5, ep: 1.1, sol: 0, ram: 3, cible: -1, fini: false });
            }
            if (n.rol !== 'mineur' && !(o && n.rol === 'axone') && (u & 3) === 0) { // une branche qui touche le soma d'un voisin : synapse
              var q = null; for (var oi2 = 0; oi2 < S.cells.length; oi2++) { var o2 = S.cells[oi2]; if (o2 !== c && Math.hypot(o2.x - nx, o2.y - ny) < o2.r + 6 && c.conn.indexOf(oi2) < 0) { q = oi2; break; } }
              if (q !== null) { n.fini = true; n.tip = false; c.conn.push(q); S.liens.push({ de: ci, vers: q, ni: c.neurites.indexOf(n) }); S.evenements.push({ t: age, quoi: 'synapse', x: nx, y: ny }); break; }
            }
            if (o) { // contact : synapse
              var d = Math.hypot(o.x - nx, o.y - ny); if (d < o.r + 5) { n.fini = true; n.tip = false; c.conn.push(n.cible); S.liens.push({ de: ci, vers: n.cible, ni: c.neurites.indexOf(n) }); S.evenements.push({ t: age, quoi: 'synapse', x: o.x, y: o.y }); break; }
            }
          }
          if (n.rol === 'axone' && n.pts.length > 190) { n.fini = true; } if (n.rol !== 'axone' && n.pts.length > (n.rol === 'dendrite' ? 60 : 16)) n.fini = true;
        });
      });
    };
    /* Activité spontanée (à l'horloge réelle) : après ~5 jours en culture, bouffées de calcium qui se propagent le long des axones. */
    S.tick = function (dtReal, tReel) {
      var age = S.age_s, act = clamp((age / jour - 4.5) / 3, 0, 1); if (!S.influx) S.influx = [];
      S.influx = S.influx.filter(function (i) { i.x += dtReal * i.v; return i.x < i.L + 40; });
      if (act <= 0) return;
      S.cells.forEach(function (c, ci) {
        if (R() < c.taux * act * dtReal) {
          c.spike = tReel; S.liens.forEach(function (l) { if (l.de === ci) { var pts = S.cells[l.de].neurites[l.ni].pts, L = (pts.length - 1) * 4; S.influx.push({ de: l.de, ni: l.ni, x: 0, v: 420, L: L, vers: l.vers }); } });
        }
      });
      S.influx.forEach(function (i) { if (!i.arrive && i.x >= i.L) { i.arrive = true; var o = S.cells[i.vers]; if (o && R() < 0.55 * act) o.spike = tReel; } });
    };
    S.stats = function () { var L = 0, ax = 0, dd = 0; S.cells.forEach(function (c) { c.neurites.forEach(function (n) { var l = (n.pts.length - 1) * 4; L += l; if (n.rol === 'axone') ax = Math.max(ax, l); else if (n.rol === 'dendrite') dd++; }); });
      return { n: S.cells.length, longueur_um: L, axone_max_um: ax, synapses: S.liens.length, jour: S.age_s / 86400, mort: S.mort || 0 }; };
  }

  /* ================= CELLULES CARDIAQUES : un tapis qui se met à battre, puis bat d'un seul coeur ================= */
  function cardiomyocytes(S, R) {
    var W = S.w_um, H = S.h_um, jour = 86400, G = Grille(W, H, 60, true);
    var nc = 96; for (var i = 0; i < nc; i++) S.cells.push({ x: R() * W, y: R() * H, ang: gauss(R) * 0.35 + 0.3, L: 62 + R() * 30, Wd: 17 + R() * 7, ph: R() * TAU, pm: 0, d: 0, nuc: R(), stri: R() });
    S.pm = []; for (i = 0; i < 12; i++) S.pm.push({ x: R() * W, y: R() * H, per: 0.85 + R() * 0.55, off: R() * 2, actif: false });
    S.pm.sort(function (a, b) { return a.per - b.per; });
    // les cellules se placent comme un tapis aligné (relaxation lente) pendant les premiers jours
    S.pas = function (dt) {
      var f = facteurT(S.reglage.T_C, CROIS.cardiomyocytes), dm = dt / 60; if (f < 0) { S.mort = clamp((S.mort || 0) + dt / 600, 0, 1); }
      G.vider(); S.cells.forEach(function (a) { G.ajouter(a); });
      S.cells.forEach(function (a) {
        var rx = 0, ry = 0, al = 0; G.voisins(a, function (b) {
          var d = dtore(a, b, W, H), dd = Math.hypot(d[0], d[1]) + 1e-6; if (dd > 70) return;
          var s = (a.Wd + b.Wd) * 0.62 + 6; if (dd < s) { var p = (s - dd) / s; rx -= d[0] / dd * p; ry -= d[1] / dd * p; } al += Math.sin(2 * (b.ang - a.ang)) * clamp(1 - dd / 70, 0, 1);
        });
        a.x += rx * 0.8 * dm * f; a.y += ry * 0.8 * dm * f; a.ang += al * 0.02 * dm * f; enroule(a, W, H);
      });
    };
    S.activer = function () { // nombre de centres de rythme actifs selon l'âge : plusieurs ilots hors-phase, puis un seul coeur
      var j = S.age_s / jour, n = j < 2 ? 0 : Math.round(lerp(12, 1, clamp((j - 2.5) / 3, 0, 1)));
      S.pm.forEach(function (p, i) { p.actif = i < n; }); return n;
    };
    /* contraction de chaque cellule à l'instant réel t (s) : onde partie du centre de rythme le plus proche, ~3 cm/s */
    S.contraction = function (c, t, vitOnde) {
      var best = null, bd = 1e9; S.pm.forEach(function (p) { if (!p.actif) return; var d = dtore(c, p, W, H), dd = Math.hypot(d[0], d[1]); if (dd < bd) { bd = dd; best = p; } });
      if (!best) return 0; var per = S.pm[0].actif && S.pm.filter(function (p) { return p.actif; }).length === 1 ? best.per : best.per, ft = facteurT(S.reglage.T_C, CROIS.cardiomyocytes); per = per / clamp(ft + 0.25, 0.3, 1.25);
      var tau = ((t - best.off - bd / (vitOnde * 1000)) % per + per) % per; // µm / (µm/ms) -> ms ; ici vitOnde en mm/s
      return tau < 0.07 ? tau / 0.07 : Math.exp(-(tau - 0.07) / 0.17);
    };
    S.stats = function () { var n = S.activer(); var P = S.pm.filter(function (p) { return p.actif; })[0]; var ft = facteurT(S.reglage.T_C, CROIS.cardiomyocytes);
      return { n: S.cells.length, centres: n, bpm: n ? Math.round(60 / (P.per / clamp(ft + 0.25, 0.3, 1.25))) : 0, jour: S.age_s / jour, mort: S.mort || 0 }; };
  }

  /* ================= LEVURES : bourgeonnement ================= */
  function levures(S, R) {
    var W = S.w_um, H = S.h_um, G = Grille(W, H, 14, true);
    var nouvelle = function (x, y, r) { return { x: x, y: y, r: r || 2.6 + R() * 0.5, ang: R() * TAU, cycle: R() * 0.5, bud: null, cicatrices: 0, ph: R() * TAU, vac: R() }; };
    for (var i = 0; i < 6; i++) S.cells.push(nouvelle(R() * W, R() * H));
    S.pas = function (dt) {
      var f = facteurT(S.reglage.T_C, CROIS.levures), nut = S.reglage.nutriments, dm = dt / 60; if (f < 0) { S.mort = clamp((S.mort || 0) + dt / 300, 0, 1); return; }
      var dens = S.cells.length * Math.PI * 9 / (W * H); G.vider(); S.cells.forEach(function (a) { G.ajouter(a); });
      var nouv = [];
      S.cells.forEach(function (a) {
        var rx = 0, ry = 0; G.voisins(a, function (b) { var d = dtore(a, b, W, H), dd = Math.hypot(d[0], d[1]) + 1e-6, s = a.r + b.r + (a.bud ? a.bud.r : 0) + (b.bud ? b.bud.r : 0) * 0.6; if (dd < s) { var p = (s - dd) / s; rx -= d[0] / dd * p; ry -= d[1] / dd * p; } });
        a.x += (rx * 3 + gauss(R) * 0.05) * Math.min(dm, 3); a.y += (ry * 3 + gauss(R) * 0.05) * Math.min(dm, 3); enroule(a, W, H);
        var tx = (0.9 - clamp(dens * 0.6, 0, 0.8)) * f * nut; a.cycle += dm / (CROIS.levures.dbl) * tx * (1 + 0.1 * (R() - 0.5));
        if (a.cycle >= 0.3 && !a.bud) { var th = a.ang; a.bud = { r: 0.5, th: th }; a.cicatrices++; }
        if (a.bud) { a.bud.r = lerp(0.5, a.r * 0.88, clamp((a.cycle - 0.3) / 0.62, 0, 1)); a.bud.th += gauss(R) * 0.004;
          if (a.cycle >= 1) { // séparation : la fille devient une cellule
            var th2 = a.bud.th, d2 = a.r + a.bud.r * 0.9, b = nouvelle(a.x + Math.cos(th2) * d2, a.y + Math.sin(th2) * d2, a.bud.r); b.cycle = 0.02; b.ang = th2 + (R() - .5); a.bud = null; a.cycle = 0.08; a.ang += (R() - .5) * 0.8; a.r *= 1.01; nouv.push(b); S.nMitoses = (S.nMitoses || 0) + 1; } }
      });
      S.cells = S.cells.concat(nouv); if (S.cells.length > 700) S.cells.length = 700;
    };
    S.stats = function () { return { n: S.cells.length, bourgeons: S.cells.filter(function (c) { return c.bud; }).length, total_mitoses: S.nMitoses || 0, mort: S.mort || 0 }; };
  }

  var FAB = { fibroblastes: fibroblastes, cicatrisation: cicatrisation, neurones: neurones, cardiomyocytes: cardiomyocytes, levures: levures };
  function creer(type, o) {
    o = o || {}; if (!FAB[type]) throw new Error('Culture inconnue : ' + type);
    var ch = o.champ || CHAMP[type], gr = o.graine == null ? 12345 : o.graine, R = rng(gr);
    var S = { type: type, graine: gr, w_um: ch[0], h_um: ch[1], cells: [], evenements: [], age_s: 0, reglage: Object.assign({ T_C: 37, nutriments: 1, CO2: 0.05 }, o.reglage), rng: R };
    if (type === 'levures') S.reglage.T_C = (o.reglage && o.reglage.T_C) || 30;
    FAB[type](S, R);
    var CLES = ['cells', 'evenements', 'age_s', 'nMitoses', 'mort', 'conf', 'ph', 'liens', 'influx', 'trou0', 'griffe'];
    S.instantane = function () { var o = { rng: R.etat() }; CLES.forEach(function (k) { if (S[k] !== undefined) o[k] = S[k]; }); return JSON.parse(JSON.stringify(o)); };
    S.restaurer = function (o) { o = JSON.parse(JSON.stringify(o)); R.etat(o.rng); CLES.forEach(function (k) { if (o[k] !== undefined) S[k] = o[k]; }); if (S.activer) S.activer(); return S; };
    S.avancer = function (dS, max) {
      max = max || (type === 'levures' ? 120 : type === 'neurones' ? 600 : 180); var rest = dS, n = 0;
      while (rest > 1e-6 && n++ < 6000) { var d = Math.min(rest, max); S.age_s += d; S.pas(d); rest -= d; }
      if (rest > 1e-6) { S.age_s += rest; }
      return S;
    };
    if (type === 'cardiomyocytes') S.activer();
    if (o.age_s) S.avancer(o.age_s, type === 'neurones' ? 900 : 300);
    if (type === 'cardiomyocytes') S.activer();
    return S;
  }
  g.CUC_SIM = { creer: creer, facteurT: facteurT, rng: rng, gauss: gauss, CHAMP: CHAMP, CROIS: CROIS, TYPES: Object.keys(FAB) };
  if (typeof module !== 'undefined') module.exports = g.CUC_SIM;
})(typeof window !== 'undefined' ? window : globalThis);
