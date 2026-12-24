/* Cultures / moisissures : la simulation de croissance (CPU, grille N×N).
   Front de colonie de type Eden (probabiliste, par espèce, au rythme de la croissance radiale réelle), biomasse, mycélium aérien,
   sporulation (la couleur change), exsudat, compétition aux frontières, zones d'inhibition (antibiotique), nutriments, eau, température, lumière.
   Le temps est en heures simulées. Aucun rendu ici : S.emballer() remplit les tableaux envoyés au nuanceur. */
window.CUM_SIM = (function () {
  'use strict';
  var ESP = CUM_ESPECES.liste, K_FRONT = 1.0;
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var lis = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function cardinale(T, a, o, b) { if (T <= a || T >= b) return 0; var x = T < o ? (T - a) / (o - a) : (b - T) / (b - o); return Math.pow(x, 0.7); }
  function hash(i, j, g) { var h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(g, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function bruit(x, y, g) { var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var a = hash(i, j, g), b = hash(i + 1, j, g), c = hash(i, j + 1, g), d = hash(i + 1, j + 1, g); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
  var VOIS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

  function creer(o) {
    var N = o.N || 256, NN = N * N, sup = o.support, rs = (o.graine || 12345) >>> 0;
    function rnd() { rs = (rs + 0x6D2B79F5) | 0; var t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    var mmCell = sup.taille_mm / N;
    var sp = new Uint8Array(NN), bio = new Float32Array(NN), age = new Float32Array(NN), spo = new Float32Array(NN), aer = new Float32Array(NN),
      nut = new Float32Array(NN), stain = new Float32Array(NN), drop = new Float32Array(NN), inh = new Float32Array(NN), arr = new Float32Array(NN), hue = new Float32Array(NN), stainSp = new Uint8Array(NN), base = new Float32Array(NN), vig = new Float32Array(NN), peau = new Float32Array(NN);
    var fl = new Int32Array(NN), nf = 0, cl = new Int32Array(NN), ncl = 0, enFl = new Uint8Array(NN);
    var S = { N: N, sp: sp, f3: new Uint8Array(NN * 4), t: 0, sup: sup, eau: sup.eau0, cond: { eau: 'humide', T: 24, lumiere: true, couvert: false }, f1: new Uint8Array(NN * 4), f2: new Uint8Array(NN * 4), sale: true, dernierInhH: -99 };

    // ---- le support : où l'on peut pousser, avec quelle richesse ----
    (function () {
      var g = (o.graine || 1) & 0xffff;
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
        var u = (i + 0.5) / N, v = (j + 0.5) / N, c = j * N + i, m = sup.forme(u, v);
        var n1 = bruit(i / 14, j / 14, g), n2 = bruit(i / 4, j / 4, g + 7);
        var r = 1;
        if (sup.type === 'pain') { var d = Math.min(u, v, 1 - u, 1 - v); r = d < 0.03 + sup.croute ? 0.38 + 0.15 * n1 : 0.82 + 0.18 * n1 - 0.25 * (n2 > 0.78 ? 1 : 0); }
        else if (sup.type === 'agrume') r = 0.42 + 0.2 * n1;
        else if (sup.type === 'fruit') r = 0.62 + 0.25 * n1;
        else if (sup.type === 'fromage') r = 0.75 + 0.2 * n1;
        else r = 0.95 + 0.05 * n1;
        base[c] = m ? clamp(r * sup.nut / Math.max(sup.nut, 0.001) * (0.7 + 0.3 * sup.nut + 0.3), 0, 1.2) : 0; if (m) base[c] = clamp(r, 0.15, 1);
        nut[c] = m ? base[c] : 0; peau[c] = m ? 1 : 0;
        vig[c] = 0.3 + 1.35 * (0.55 * bruit(i / 34, j / 34, g + 3) + 0.45 * bruit(i / 9, j / 9, g + 5));
      }
      if (sup.type === 'agrume' || sup.type === 'fruit') { // blessures et pores : les moisissures commencent là
        for (var k = 0; k < 7; k++) { var cx = (0.25 + 0.5 * rnd()) * N, cy = (0.25 + 0.5 * rnd()) * N, rr = 2 + rnd() * 3; for (var y = Math.floor(cy - rr - 1); y <= cy + rr + 1; y++) for (var x = Math.floor(cx - rr - 1); x <= cx + rr + 1; x++) { if (x < 0 || y < 0 || x >= N || y >= N) continue; var cc = y * N + x; if (!base[cc]) continue; var dd = Math.hypot(x - cx, y - cy); if (dd < rr) { base[cc] = Math.min(1, base[cc] + 0.55); nut[cc] = base[cc]; } } }
      }
    })();

    // ---- ensemencement ----
    function poser(c, s, delai) {
      if (!base[c] || sp[c]) return false;
      sp[c] = s; bio[c] = 0.045; age[c] = -delai; spo[c] = 0; aer[c] = 0; arr[c] = S.t + delai; hue[c] = rnd(); ncl = ncl; cl[ncl++] = c; if (!enFl[c]) { enFl[c] = 1; fl[nf++] = c; } return true;
    }
    S.semer = function (u, v, id, n) {
      var e = ESP[id - 1], k = 0, ci = u * N, cj = v * N; n = n || 9;
      for (var q = 0; q < n * 3 && k < n; q++) {
        var a = rnd() * 6.283, r = Math.pow(rnd(), 0.7) * (3 + n * 0.6), c = Math.round(cj + Math.sin(a) * r) * N + Math.round(ci + Math.cos(a) * r);
        var x = c % N, y = (c / N) | 0; if (x < 0 || y < 0 || x >= N || y >= N || c < 0 || c >= NN) continue;
        if (poser(c, id, e.germ[0] + rnd() * (e.germ[1] - e.germ[0]))) k++;
      }
      S.sale = true; return k;
    };
    S.inoculum = function (n, distinct) { // les spores déjà présentes sur le support, acquises à la boulangerie, au marché, dans l'air
      var cle = sup.id === 'pain-mie' ? 'pain' : sup.id === 'pain-complet' ? 'complet' : sup.id;
      function place(s, plus) { for (var t = 0; t < 60; t++) { var c = ((rnd() * N) | 0) * N + ((rnd() * N) | 0); if (base[c] > 0.3 && !sp[c]) { var e = ESP[s]; poser(c, s + 1, e.germ[0] + rnd() * (e.germ[1] - e.germ[0]) + (plus || 0)); return true; } } return false; }
      if (distinct) { // un tableau : des espèces colorées d'abord, et peut-être un duvet gris qui arrive plus tard et recouvre tout
        var colore = ['penicillium', 'niger', 'flavus', 'cladosporium', 'serratia', 'rhodotorula', 'fusarium', 'bacillus'].map(function (id) { return CUM_ESPECES.par[id].num - 1; }).filter(function (k) { return (ESP[k].aff[cle] || 0.3) >= 0.4; });
        for (var i = colore.length - 1; i > 0; i--) { var j = (rnd() * (i + 1)) | 0, x = colore[i]; colore[i] = colore[j]; colore[j] = x; }
        for (var q = 0; q < Math.min(n - 1, colore.length); q++) { place(colore[q], rnd() * 20); if (rnd() < 0.5) place(colore[q], 10 + rnd() * 30); }
        if (rnd() < 0.25) { var gris = ['rhizopus', 'mucor', 'botrytis', 'neurospora'].map(function (id) { return CUM_ESPECES.par[id].num - 1; }).filter(function (k) { return (ESP[k].aff[cle] || 0.3) >= 0.3; }); if (gris.length) place(gris[(rnd() * gris.length) | 0], 150 + rnd() * 70); }
        S.sale = true; return;
      }
      var tot = 0, poids = ESP.map(function (e) { var p = e.air * (e.aff[cle] || 0.3) + 0.02; tot += p; return p; });
      for (var k = 0; k < n; k++) { var r = rnd() * tot, s = 0; while (s < poids.length - 1 && r > poids[s]) { r -= poids[s]; s++; } place(s, rnd() * 24); }
      S.sale = true;
    };

    // ---- inhibition (zone claire autour des colonies qui sécrètent un antibiotique) ----
    var tmp = new Float32Array(NN);
    function recalculerInh() {
      var any = false; for (var c = 0; c < ncl && !any; c++) { var s = sp[cl[c]]; if (s && ESP[s - 1].antibio > 0 && bio[cl[c]] > 0.6) any = true; }
      if (!any) { inh.fill(0); return; }
      tmp.fill(0); for (var i = 0; i < ncl; i++) { var c2 = cl[i], s2 = sp[c2]; if (s2 && age[c2] > 0) tmp[c2] = ESP[s2 - 1].antibio * bio[c2] * (0.5 + 0.5 * spo[c2]); }
      var R = Math.max(3, Math.round(4.5 / mmCell * 1.6)), d = 2 * R + 1;
      for (var j = 0; j < N; j++) { var acc = 0, row = j * N; for (var x = -R; x <= R; x++) acc += x >= 0 ? tmp[row + x] : 0; for (var x2 = 0; x2 < N; x2++) { inh[row + x2] = acc / d; var a = x2 + R + 1, b = x2 - R; if (a < N) acc += tmp[row + a]; if (b >= 0) acc -= tmp[row + b]; } }
      for (var i2 = 0; i2 < N; i2++) { var acc2 = 0; for (var y = -R; y <= R; y++) acc2 += y >= 0 ? inh[y * N + i2] : 0; for (var y2 = 0; y2 < N; y2++) { tmp[y2 * N + i2] = acc2 / d; var a2 = y2 + R + 1, b2 = y2 - R; if (a2 < N) acc2 += inh[a2 * N + i2]; if (b2 >= 0) acc2 -= inh[b2 * N + i2]; } }
      inh.set(tmp);
    }

    // ---- un pas d'au plus une heure simulée ----
    var gOK = new Float32Array(ESP.length + 1), vc = new Float32Array(ESP.length + 1);
    S.pas = function (dt) {
      var C = S.cond, T = C.T; S.t += dt;
      // eau du support : se perd à l'air sec, se garde sous couvercle ou en milieu humide
      var cible = C.eau === 'humide' ? 1 : 0.2, taux = (C.couvert ? 0.004 : 0.05) * (1 - 0.85 * sup.eauRetient);
      if (C.eau === 'humide' && C.couvert) cible = 1; else if (C.couvert) cible = 0.65;
      S.eau += (cible - S.eau) * clamp(taux * dt, 0, 1);
      var aw = 0.72 + 0.27 * S.eau, lum = C.lumiere ? 1 : 0;
      for (var s = 1; s <= ESP.length; s++) { var e = ESP[s - 1]; gOK[s] = cardinale(T, e.T[0], e.T[1], e.T[2]) * lis((aw - e.awMin) / 0.07 + 0.1); var raw = e.vmm * gOK[s] / 24 / mmCell; raw *= sup.vit || 1; vc[s] = raw * (2.1 + 0.3 * Math.min(raw, 1)) * K_FRONT; }
      // spores de l'air : seulement à l'air libre
      if (!C.couvert) { var lam = 0.02 * dt; while (lam > 0) { if (rnd() < Math.min(lam, 1)) { var tot = 0, w = ESP.map(function (e2) { var p = e2.air * (e2.aff[sup.id === 'pain-mie' ? 'pain' : sup.id === 'pain-complet' ? 'complet' : sup.id] || 0.3); tot += p; return p; }); var r = rnd() * tot, q = 0; while (q < w.length - 1 && r > w[q]) { r -= w[q]; q++; } for (var t = 0; t < 20; t++) { var c0 = ((rnd() * N) | 0) * N + ((rnd() * N) | 0); if (base[c0] > 0.3 && !sp[c0]) { poser(c0, q + 1, ESP[q].germ[0] + rnd() * 24); break; } } } lam -= 1; } }
      var mouille = lis((S.eau - 0.55) / 0.4);
      // vie des cellules colonisées
      for (var i = 0; i < ncl; i++) {
        var c = cl[i], si = sp[c], ei = ESP[si - 1];
        if (age[c] < 0) { if (gOK[si] > 0.12) age[c] += dt * (0.3 + gOK[si]); continue; } // spore qui attend de bonnes conditions
        age[c] += dt; var g = gOK[si];
        if (bio[c] < 1 && nut[c] > 0.002) { var db = (1 - bio[c]) * 0.3 * g * dt * (0.4 + 0.6 * Math.min(1, base[c] + 0.2)); bio[c] += db; nut[c] -= db * 0.05 * ei.appetit; if (nut[c] < 0) nut[c] = 0; }
        else if (bio[c] > 0.3 && g < 0.05 && S.eau < 0.3) bio[c] -= 0.0004 * dt;
        else if (nut[c] <= 0.002) nut[c] -= 0; 
        if (ei.duvet > 0 && age[c] > 10) { var at = ei.duvet * Math.pow(bio[c], 1.4) * (0.25 + 0.75 * mouille) * (nut[c] > 0.05 ? 1 : 0.85); aer[c] += (at - aer[c]) * Math.min(1, 0.07 * g * dt + (at < aer[c] ? 0.01 * dt : 0)); }
        if (age[c] > ei.spoDelay * (0.7 + 0.6 * (1 - g))) {
          var lf = 1 - ei.lumiere + ei.lumiere * (lum ? 1 : 0.16), taux2 = ei.spoRate * (0.55 + 0.9 * vig[c] * 0.7) * lf * Math.pow(g, 0.5) * (nut[c] < 0.3 ? 1.4 : 1);
          if (ei.coupeChaud && T > ei.coupeChaud) taux2 *= 0.05;
          spo[c] = Math.min(1, spo[c] + taux2 * dt);
        }
        if (ei.exsud) { if (spo[c] > 0.45 && S.eau > 0.65) drop[c] = Math.min(1, drop[c] + 0.03 * dt * g); else if (S.eau < 0.45) drop[c] = Math.max(0, drop[c] - 0.04 * dt); }
        if (stain[c] < bio[c] * 0.9) { stain[c] += 0.02 * dt * bio[c]; stainSp[c] = si; }
      }
      // halo : le support se teinte autour du front (toutes les 2 h)
      if (Math.floor(S.t / 2) !== Math.floor((S.t - dt) / 2)) { for (var hf = 0; hf < nf; hf++) { var ch = fl[hf]; if (bio[ch] < 0.3 || age[ch] < 0) continue; var hx = ch % N, hy = (ch / N) | 0, shh = sp[ch]; for (var dy2 = -3; dy2 <= 3; dy2++) for (var dx2 = -3; dx2 <= 3; dx2++) { var d2 = dx2 * dx2 + dy2 * dy2; if (d2 > 10) continue; var xx2 = hx + dx2, yy2 = hy + dy2; if (xx2 < 0 || yy2 < 0 || xx2 >= N || yy2 >= N) continue; var c4 = yy2 * N + xx2; if (!base[c4]) continue; var v4 = 0.3 * (1 - Math.sqrt(d2) / 4); if (stain[c4] < v4) { stain[c4] = v4; if (!sp[c4]) stainSp[c4] = shh; } } } }
      // colonies satellites : des spores dispersées à quelques millimètres d'une colonie mûre
      for (var sa = 0; sa < 5; sa++) { var cs = cl[(rnd() * ncl) | 0]; if (ncl && spo[cs] > 0.55 && age[cs] > 0 && ESP[sp[cs] - 1].genre === 'moisissures' && rnd() < 0.05 * dt * (C.couvert ? 0.4 : 1)) { var an = rnd() * 6.283, di = 5 + rnd() * rnd() * 30, cx2 = Math.round((cs % N) + Math.cos(an) * di), cy2 = Math.round(((cs / N) | 0) + Math.sin(an) * di); if (cx2 >= 0 && cy2 >= 0 && cx2 < N && cy2 < N) { var c3 = cy2 * N + cx2; if (base[c3] > 0.3 && !sp[c3]) { poser(c3, sp[cs], 8 + rnd() * 30); hue[c3] = hue[cs]; stainSp[c3] = sp[cs]; } } } }
      // avancée du front
      var seuil = 0.1, ids = 0;
      for (var f = 0; f < nf; f++) {
        var c1 = fl[f], s1 = sp[c1];
        if (age[c1] < 0 || bio[c1] < seuil) continue;
        var e1 = ESP[s1 - 1], att = vc[s1] * dt * vig[c1] * 1.0, na = Math.floor(att) + (rnd() < att - Math.floor(att) ? 1 : 0), x1 = c1 % N, y1 = (c1 / N) | 0;
        while (na-- > 0) {
          var d = VOIS[(rnd() * 8) | 0]; if (d[0] && d[1] && rnd() < 0.3) continue;
          var jm = att > 2 ? clamp(Math.floor(att * 0.55), 1, 5) : 1, jd = 1 + ((rnd() * jm) | 0); var xx = x1 + d[0] * jd, yy = y1 + d[1] * jd; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; var n = yy * N + xx; if (!base[n]) continue;
          if (!sp[n]) {
            var aff = e1.aff[sup.id === 'pain-mie' ? 'pain' : sup.id === 'pain-complet' ? 'complet' : sup.id]; if (aff == null) aff = 0.4;
            var pc = clamp(0.25 + 0.75 * aff, 0.2, 1) * clamp(nut[n] * 1.3, 0.05, 1) * (1 - clamp(inh[n] * 4 * (1 - e1.resist), 0, 0.97));
            if (rnd() < pc) { sp[n] = s1; bio[n] = 0.05; age[n] = 0; arr[n] = S.t; hue[n] = clamp(hue[c1] + (rnd() - 0.5) * 0.04, 0, 1); stainSp[n] = s1; cl[ncl++] = n; if (!enFl[n]) { enFl[n] = 1; fl[nf++] = n; } for (var q = 0; q < 8; q++) { var xn = xx + VOIS[q][0], yn = yy + VOIS[q][1]; if (xn >= 0 && yn >= 0 && xn < N && yn < N) { var cn = yn * N + xn; if (stain[cn] < 0.15) { stain[cn] = 0.15; stainSp[cn] = s1; } } } }
          } else if (sp[n] !== s1 && age[n] >= 0) {
            var eo = ESP[sp[n] - 1], pi = 0.05 * e1.compet / (eo.compet + 0.1) * (1 - 0.7 * bio[n]) * (1 - clamp(inh[n] * 4 * (1 - e1.resist), 0, 0.97)) * (nut[n] > 0.1 ? 1 : 1.5);
            if (rnd() < pi * 0.5) { sp[n] = s1; bio[n] = Math.max(0.1, bio[n] * 0.4); age[n] = Math.min(age[n], 6); spo[n] *= 0.3; aer[n] *= 0.4; }
          }
        }
      }
      // on retire de la liste du front les cellules sans voisin libre ni autre espèce
      if ((ids = (Math.floor(S.t) !== Math.floor(S.t - dt)) ? 1 : 0)) {
        var m = 0; for (var f2 = 0; f2 < nf; f2++) { var c2 = fl[f2], x2 = c2 % N, y2 = (c2 / N) | 0, garde = false; for (var q2 = 0; q2 < 8; q2++) { var xn2 = x2 + VOIS[q2][0], yn2 = y2 + VOIS[q2][1]; if (xn2 < 0 || yn2 < 0 || xn2 >= N || yn2 >= N) continue; var cn2 = yn2 * N + xn2; if (base[cn2] && sp[cn2] !== sp[c2]) { garde = true; break; } } if (garde) fl[m++] = c2; else enFl[c2] = 0; } nf = m;
      }
      aureoles(dt);
      if (S.t - S.dernierInhH >= 6) { S.dernierInhH = S.t; recalculerInh(); }
      S.sale = true;
    };

    // ---- pigments et enzymes qui diffusent dans le support (auréoles) : vraie diffusion, un pas par heure, grille au demi-pas ----
    var M = N >> 1, MM = M * M, au = new Float32Array(MM * 4), au2 = new Float32Array(MM * 4), libre = new Uint8Array(MM), dAu = 0;
    for (var am = 0; am < MM; am++) { var ax = (am % M) * 2, ay = ((am / M) | 0) * 2; libre[am] = base[ay * N + ax] && base[ay * N + ax + 1] && base[(ay + 1) * N + ax] && base[(ay + 1) * N + ax + 1] ? 1 : 0; }
    S.f4 = new Uint8Array(MM * 4); S.M = M;
    function aureoles(h) {
      for (dAu += h * 2; dAu >= 1; dAu--) {
        for (var y = 1; y < M - 1; y++) for (var x = 1; x < M - 1; x++) {
          var i = y * M + x; if (!libre[i]) continue; var k = i * 4, c = 2 * y * N + 2 * x, v = stain[c], kd = 0.23;
          var g = libre[i - 1], d = libre[i + 1], t = libre[i - M], b = libre[i + M];
          for (var q = 0; q < 4; q++) { var z = au[k + q]; au2[k + q] = (z + kd * ((g ? au[k - 4 + q] - z : 0) + (d ? au[k + 4 + q] - z : 0) + (t ? au[k - M * 4 + q] - z : 0) + (b ? au[k + M * 4 + q] - z : 0))) * 0.999; }
          if (v > 0.05 && stainSp[c]) { var gb = ESP[stainSp[c] - 1].genre === 'moisissures' ? 1 : 0.3, dv = Math.min(0.09, Math.max(0, v * gb - au2[k + 3])); // prodigiosine et carotènes ne se dissolvent pas : ils restent près de la colonie
            if (dv > 0) { var hc = ESP[stainSp[c] - 1].halo || [0.85, 0.8, 0.6]; au2[k] += hc[0] * dv; au2[k + 1] += hc[1] * dv; au2[k + 2] += hc[2] * dv; au2[k + 3] += dv; } }
        }
        var ech = au; au = au2; au2 = ech;
      }
    }

    // ---- paquets pour le nuanceur ----
    S.emballer = function () {
      var f1 = S.f1, f2 = S.f2;
      for (var c = 0; c < NN; c++) {
        var s = sp[c], k = c * 4;
        if (s) { var e = ESP[s - 1], b = age[c] < 0 ? 0.04 : bio[c];
          f1[k] = b * 255; f1[k + 1] = spo[c] * 255; f1[k + 2] = aer[c] * 255; f1[k + 3] = clamp((b * e.relief * (0.72 + 0.28 * spo[c]) + aer[c] * 0.3) * 255, 0, 255); }
        else { f1[k] = 0; f1[k + 1] = 0; f1[k + 2] = 0; f1[k + 3] = 0; }
        f2[k] = clamp(stain[c], 0, 1) * 255; f2[k + 1] = clamp(inh[c] * 4, 0, 1) * 255; f2[k + 2] = stainSp[c]; f2[k + 3] = drop[c] * 255;
        var f3 = S.f3, ph = (S.t - arr[c]) / 24 * 6.2832 * -1; if (s && age[c] >= 0) { f3[k] = (0.5 + 0.5 * Math.sin((arr[c] / 24) * 6.2832)) * 255; f3[k + 1] = (0.5 + 0.5 * Math.cos((arr[c] / 24) * 6.2832)) * 255; f3[k + 2] = clamp(age[c] / 480, 0, 1) * 255; f3[k + 3] = hue[c] * 255; } else { f3[k] = 128; f3[k + 1] = 128; f3[k + 2] = 0; f3[k + 3] = 128; }
      }
      for (var a4 = 0; a4 < MM * 4; a4++) S.f4[a4] = au[a4] > 1 ? 255 : au[a4] * 255;
      S.sale = false;
    };

    // ---- sondage, bilan, instantanés ----
    S.sonder = function (u, v) {
      var ci = Math.floor(u * N), cj = Math.floor(v * N), best = null, bd = 99;
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var x = ci + dx, y = cj + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; var c = y * N + x; if (sp[c] && age[c] >= 0 && bio[c] > 0.2) { var d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = c; } } }
      if (best == null) return null; return { esp: ESP[sp[best] - 1], bio: bio[best], spo: spo[best], ageH: age[best], aer: aer[best] };
    };
    S.bilan = function () { var par = {}, tot = 0, surface = 0; for (var c = 0; c < NN; c++) { if (base[c]) surface++; if (sp[c] && age[c] >= 0 && bio[c] > 0.25) { par[sp[c]] = (par[sp[c]] || 0) + 1; tot++; } } var cm2 = mmCell * mmCell / 100; return { par: par, couverture: tot / Math.max(surface, 1), cm2: tot * cm2, surfaceCm2: surface * cm2 }; };
    S.rayonMm = function (id) { var xs = [], n = 0, sx = 0, sy = 0; for (var c = 0; c < NN; c++) if (sp[c] === id && age[c] >= 0 && bio[c] > 0.25) { sx += c % N; sy += (c / N) | 0; n++; } return n ? Math.sqrt(n / Math.PI) * mmCell : 0; };
    var q8 = function (a) { var o2 = new Uint8Array(NN); for (var i = 0; i < NN; i++) o2[i] = clamp(a[i], 0, 1) * 255 + 0.5; return o2; };
    var d8 = function (src, dst) { for (var i = 0; i < NN; i++) dst[i] = src[i] / 255; };
    S.instantane = function () {
      var ag = new Int16Array(NN); for (var i = 0; i < NN; i++) ag[i] = clamp(age[i] * 4, -32000, 32000);
      return { arr: arr.slice(), hue: q8(hue), stainSp: stainSp.slice(), sp: sp.slice(), bio: q8(bio), spo: q8(spo), aer: q8(aer), nut: q8(nut), stain: q8(stain), drop: q8(drop), au: S.f4.slice(), age: ag, t: S.t, eau: S.eau, rs: rs, inhH: S.dernierInhH };
    };
    S.restaurer = function (o2) {
      sp.set(o2.sp); arr.set(o2.arr); d8(o2.hue, hue); stainSp.set(o2.stainSp); d8(o2.bio, bio); d8(o2.spo, spo); d8(o2.aer, aer); d8(o2.nut, nut); d8(o2.stain, stain); d8(o2.drop, drop); for (var i = 0; i < NN; i++) age[i] = o2.age[i] / 4;
      if (o2.au) for (var ka = 0; ka < MM * 4; ka++) au[ka] = o2.au[ka] / 255; else au.fill(0); S.t = o2.t; S.eau = o2.eau; rs = o2.rs; S.dernierInhH = o2.inhH - 100; ncl = 0; nf = 0; enFl.fill(0);
      for (var c = 0; c < NN; c++) if (sp[c]) { cl[ncl++] = c; fl[nf++] = c; enFl[c] = 1; }
      recalculerInh(); S.sale = true;
    };
    S.surfaceMm = sup.taille_mm; S.mmCell = mmCell;
    return S;
  }
  return { creer: creer, cardinale: cardinale, reglerFront: function (k) { K_FRONT = k; }, front: function () { return K_FRONT; } };
})();
