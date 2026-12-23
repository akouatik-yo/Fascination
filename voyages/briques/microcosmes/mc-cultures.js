/* Microcosmes — mc-cultures.js : les cultures VIVANTES du microscope inversé.
   La matière reste la photo de la lame ; la vie vient de la simulation du module Cultures (CUC_SIM, ../cultures/cu-cellules-sim.js, chargée telle quelle).
   Un « champ de vie » de 96 × 96 cases (déplacement x, y en µm ; présence 0..1 ; éclat) est lu par le nuanceur : il glisse, révèle ou éclaire la photo.
     cicatrisation : les deux tapis avancent jusqu'aux fronts calculés ; neurones : les prolongements se découvrent autour des corps, puis le calcium les allume ;
     cardiomyocytes : la contraction de chaque cellule tire sur le tapis ; fibroblastes : chaque cellule simulée porte une cellule détourée dans la photo ;
     les autres : un frémissement lent, qu'on ne voit qu'en film accéléré (c'est la vérité : à l'oeil, une cellule ne bouge presque pas).
   MCCULTURES.creer({ cle, echantillon, photo, fluo, w_um }) → { pas(dtFilm_s, dtReel_s, vue), version, champ, N, ampl, source, albedo?, fluoToile?, texte(), etat() } */
(function (g) {
  'use strict';
  var N = 96, NN = N * N, TAU = Math.PI * 2, clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; }, lis = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  var AGE = { cicatrisation: 3, neurones: 60, cardiomyocytes: 144, fibroblastes: 66, levures: 8 }, MAXH = { levures: 30, cicatrisation: 48, neurones: 336, cardiomyocytes: 240, fibroblastes: 192 };
  var CLAIR = { organoide: 1, yaourt: 1, levures: 1 }; // images en champ clair ; les autres photos sont déjà en contraste de phase
  function toile(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function hash(i, j) { var h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function bruit(x, y) { var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); var a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
  function gris(img, n, canal) { var c = toile(n), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n); var d = x.getImageData(0, 0, n, n).data, o = new Float32Array(n * n); for (var i = 0; i < o.length; i++) o[i] = canal === 'max' ? Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) / 255 : (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; return o; }
  function flou(a, n, r) { var t = new Float32Array(n * n), o = new Float32Array(n * n), d = 2 * r + 1, i, j, k; for (j = 0; j < n; j++) { var s = 0; for (k = -r; k <= r; k++) s += a[j * n + clamp(k, 0, n - 1)]; for (i = 0; i < n; i++) { t[j * n + i] = s / d; s += a[j * n + Math.min(n - 1, i + r + 1)] - a[j * n + Math.max(0, i - r)]; } } for (i = 0; i < n; i++) { var q = 0; for (k = -r; k <= r; k++) q += t[clamp(k, 0, n - 1) * n + i]; for (j = 0; j < n; j++) { o[j * n + i] = q / d; q += t[Math.min(n - 1, j + r + 1) * n + i] - t[Math.max(0, j - r) * n + i]; } } return o; }
  /* « il y a de la matière ici » : écart local à la moyenne (phase) ou clarté (fluo) */
  function matiere(img, n, fluo, r) { var a = gris(img, n, fluo ? 'max' : null); if (fluo) return flou(a, n, r); var m = flou(a, n, r + 2), e = new Float32Array(n * n); for (var i = 0; i < e.length; i++) e[i] = Math.abs(a[i] - m[i]); return flou(e, n, r); }
  function mediane(a) { var b = Array.prototype.slice.call(a, 0).sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }

  /* fronts de la plaie sur une image : pour chaque rangée, bornes du couloir vide (en part de la largeur) */
  function fronts(img, fluo) {
    var n = 192, e = matiere(img, n, fluo, 2), G = new Float32Array(N), D = new Float32Array(N), i, j, seuil = 0, ref = 0;
    for (j = 0; j < n; j++) for (i = 0; i < n * 0.25; i++) ref += e[j * n + i]; ref /= n * n * 0.25; seuil = ref * 0.42;
    var g0 = new Float32Array(n), d0 = new Float32Array(n);
    for (j = 0; j < n; j++) { var bon = 0, bi = n / 2, de = -1; for (i = Math.floor(n * 0.15); i < n * 0.9; i++) { if (e[j * n + i] < seuil) { if (de < 0) de = i; if (i - de > bon) { bon = i - de; bi = de; } } else de = -1; } g0[j] = bi / n; d0[j] = (bi + bon) / n; }
    for (j = 0; j < N; j++) { var a = 0, b = 0, p = 0, y = j / N * n; for (i = -9; i <= 9; i++) { var q = clamp(Math.round(y + i), 0, n - 1), w = 1 - Math.abs(i) / 10; a += g0[q] * w; b += d0[q] * w; p += w; } G[j] = a / p; D[j] = b / p; }
    return [G, D];
  }
  /* corps cellulaires des neurones : maxima de matière, espacés */
  function corps(img, fluo, w_um) {
    var n = 160, e = matiere(img, n, fluo, 2), pris = [], L = [], i, mu = 0; for (i = 0; i < e.length; i++) mu += e[i]; mu /= e.length;
    for (i = 0; i < e.length; i++) if (e[i] > mu * 1.9) L.push(i); L.sort(function (a, b) { return e[b] - e[a]; }); var dm = 34 / w_um * n;
    for (i = 0; i < L.length && pris.length < 40; i++) { var x = L[i] % n, y = (L[i] / n) | 0; if (pris.every(function (p) { return Math.hypot(p[0] - x, p[1] - y) > dm; })) pris.push([x, y]); }
    return pris.map(function (p) { return [(p[0] + 0.5) / n * w_um, (p[1] + 0.5) / n * w_um]; });
  }
  /* cellules détourées dans la photo : [{ toile, L (µm), l (µm) }], grand axe à l'horizontale */
  function detourer(img, fluo, w_um, lmin, lmax) { // plusieurs seuils : on garde celui qui isole le plus de cellules entières
    var best = []; (fluo ? [0.10, 0.16, 0.22, 0.29, 0.36] : [0.8, 0.95, 1.15, 1.35]).forEach(function (s) { var l = detourerA(img, fluo, w_um, lmin, lmax, s); if (l.length > best.length) best = l; }); return best;
  }
  function detourerA(img, fluo, w_um, lmin, lmax, sr) {
    var n = 256, e = matiere(img, n, fluo, 2), i, m = 0; for (i = 0; i < e.length; i++) m += e[i]; m /= e.length; var seuil = fluo ? sr : m * sr, vu = new Uint8Array(n * n), out = [], k = w_um / n, im = img.naturalWidth || img.width;
    for (var s = 0; s < n * n; s++) {
      if (vu[s] || e[s] < seuil) continue; var pile = [s], P = [], bord = false; vu[s] = 1;
      while (pile.length) { var c = pile.pop(), x = c % n, y = (c / n) | 0; P.push(c); if (x < 2 || y < 2 || x > n - 3 || y > n - 3) bord = true; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var X = x + d[0], Y = y + d[1]; if (X < 0 || Y < 0 || X >= n || Y >= n) return; var q = Y * n + X; if (!vu[q] && e[q] >= seuil) { vu[q] = 1; pile.push(q); } }); }
      if (bord || P.length * k * k < 170) continue; var cx = 0, cy = 0; P.forEach(function (q) { cx += q % n; cy += (q / n) | 0; }); cx /= P.length; cy /= P.length; var xx = 0, yy = 0, xy = 0; P.forEach(function (q) { var a = q % n - cx, b = ((q / n) | 0) - cy; xx += a * a; yy += b * b; xy += a * b; });
      var ang = 0.5 * Math.atan2(2 * xy, xx - yy), ca = Math.cos(ang), sa = Math.sin(ang), u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; P.forEach(function (q) { var a = q % n - cx, b = ((q / n) | 0) - cy, u = a * ca + b * sa, v = -a * sa + b * ca; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); });
      var Lu = (u1 - u0) * k, Lv = (v1 - v0) * k; if (Lu < lmin || Lu > lmax || Lv > Lu * 0.85) continue;
      var mq = toile(n), mx = mq.getContext('2d'), md = mx.createImageData(n, n); P.forEach(function (q) { md.data[q * 4 + 3] = 255; }); mx.putImageData(md, 0, 0);
      var ech = 3.4, mg = 5, W = Math.ceil((Lu + 2 * mg) * ech), H = Math.ceil((Lv + 2 * mg) * ech), t = toile(W, H), tx = t.getContext('2d'), pose = function (src, taille) { tx.save(); tx.translate((-u0 * k + mg) * ech, (-v0 * k + mg) * ech); tx.rotate(-ang); tx.scale(k * ech, k * ech); tx.translate(-cx, -cy); tx.drawImage(src, 0, 0, n, n); tx.restore(); };
      tx.filter = 'blur(' + (1.3 * ech).toFixed(1) + 'px)'; pose(mq); pose(mq); pose(mq); tx.filter = 'none'; tx.globalCompositeOperation = 'source-in'; pose(img); out.push({ toile: t, L: Lu, l: Lv, mg: mg });
    }
    return out;
  }

  /* mitose : l'image de fluorescence couvre 45 µm, la photo 125. On recompose le champ : le fuseau dans la cellule qui se divise, un noyau au repos dans chaque voisine. */
  function mitose(photo, fluo, w) {
    var T = 1536, t = toile(T), c = t.getContext('2d'), S = T / w, k = fluo.naturalWidth || fluo.width, pris = corps(photo, false, w).filter(function (p) { return Math.hypot(p[0] - w * 0.485, p[1] - w * 0.5) > 13; }), V = [[0.885, 0.12], [0.16, 0.91], [0.75, 0.93], [0.90, 0.60]];
    c.fillStyle = '#000'; c.fillRect(0, 0, T, T); c.globalCompositeOperation = 'lighter';
    function pose(u, v, r, x, y, d, a) { var q = toile(400), z = q.getContext('2d'); z.translate(200, 200); z.rotate(a); z.drawImage(fluo, (u - r) * k, (v - r) * k, 2 * r * k, 2 * r * k, -200, -200, 400, 400); z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'destination-in'; var gr = z.createRadialGradient(200, 200, 90, 200, 200, 198); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)'); z.fillStyle = gr; z.fillRect(0, 0, 400, 400); c.drawImage(q, (x - d / 2) * S, (y - d / 2) * S, d * S, d * S); }
    pris.forEach(function (p, i) { var q = V[i % 4]; pose(q[0], q[1], 0.19, p[0], p[1], 27, hash(i, 4) * TAU); }); pose(0.5, 0.5, 0.33, w * 0.485, w * 0.5, 29, 0.55); return t;
  }

  /* pavage sans miroir : la même image, droite ou tournée d'un demi-tour (le sens des fibres est gardé), bords fondus l'un dans l'autre */
  function paver(img, n, T) {
    var t = toile(T), c = t.getContext('2d'), k = img.naturalWidth || img.width, d = T / n, m = 0.16, D = d * (1 + 2 * m), q = toile(Math.ceil(D)), z = q.getContext('2d'), u0 = z.createLinearGradient(0, 0, D, 0); [[0, 0], [m * 0.9, 1], [1 - m * 0.9, 1], [1, 0]].forEach(function (s) { u0.addColorStop(s[0], 'rgba(0,0,0,' + s[1] + ')'); });
    var v0 = z.createLinearGradient(0, 0, 0, D); [[0, 0], [m * 0.9, 1], [1 - m * 0.9, 1], [1, 0]].forEach(function (s) { v0.addColorStop(s[0], 'rgba(0,0,0,' + s[1] + ')'); }); c.drawImage(img, 0, 0, T, T);
    for (var j = -1; j <= n; j++) for (var i = -1; i <= n; i++) { var a = hash(i * 5 + 1, j * 3 + 2) < 0.5 ? Math.PI : 0; z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'source-over'; z.clearRect(0, 0, D, D); z.translate(D / 2, D / 2); z.rotate(a); z.drawImage(img, 0, 0, k, k, -D / 2, -D / 2, D, D); z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'destination-in'; z.fillStyle = u0; z.fillRect(0, 0, D, D); z.fillStyle = v0; z.fillRect(0, 0, D, D); c.drawImage(q, (i + (hash(i, j) - 0.5) * 0.12) * d - d * m, j * d - d * m); }
    return t;
  }

  function creer(o) {
    var cle = o.cle, w = o.w_um, e = o.echantillon || {}, cu = e.vue && e.vue.culture, C = g.CUC_SIM, type = C && C.TYPES.indexOf(cle) >= 0 ? cle : null;
    var V = { N: N, champ: new Float32Array(NN * 4), ampl: 1, version: 1, source: CLAIR[cle] ? 0 : 1, cle: cle, fond: 0.53, heures: 0 }, t = 0, tR = 0, film = 0, sim = null, F = {}, dern = -1, mode = 'phase';
    for (var i0 = 0; i0 < NN; i0++) { V.champ[i0 * 4 + 2] = 1; V.champ[i0 * 4 + 3] = 1; }
    try { V.fond = mediane(gris(o.photo, 48)); } catch (x) { return null; }  // image illisible : la photo restera fixe
    if (cle === 'cardiomyocytes' && o.fluo) { try { V.fluoImage = o.fluo = paver(o.fluo, 2.6, 1536); } catch (x) { V.fluoEchelle = 2.6; } }   // cette image a été prise à un plus fort grossissement : on la ramène à l'échelle
    if (cle === 'yaourt') { try { V.albedo = paver(o.photo, 4, 1536); V.w_um = w * 4; } catch (x) { /* la photo se répétera en miroir */ } }
    if (cle === 'mitose' && o.fluo) { try { V.fluoImage = o.fluo = mitose(o.photo, o.fluo, w); } catch (x) { /* image d'origine */ } }
    if (type) {
      var age = AGE[type], reg = { T_C: 37, nutriments: 1, CO2: 0.05 }, gr = 4242;
      if (cu && cu.type === type) { reg = Object.assign(reg, cu.reglage); gr = cu.graine || gr; age = Math.max(cu.ageH || 0, e.vivant ? (Date.now() - e.vivant.depuis) / 3.6e6 : 0); }   // rangée hier : elle a continué de pousser
      age = Math.min(age, MAXH[type]); sim = C.creer(type, { graine: gr, reglage: reg }); sim.avancer(age * 3600, type === 'neurones' ? 900 : 300); if (sim.activer) sim.activer(); V.sim = sim;
    }
    function image(m) { return m === 'fluo' && o.fluo ? o.fluo : o.photo; }
    function prepa(m) { // mesures faites une fois par image
      if (F[m]) return F[m]; var im = image(m), fl = m === 'fluo' && !!o.fluo, r = {};
      if (type === 'cicatrisation') r.fr = fronts(im, fl); if (type === 'neurones') { r.corps = corps(im, fl, w); r.d = new Float32Array(NN); r.qui = new Uint8Array(NN); for (var k = 0; k < NN; k++) { var x = (k % N + 0.5) / N * w, y = (((k / N) | 0) + 0.5) / N * w, b = 1e9; r.corps.forEach(function (c, j) { var d = Math.hypot(c[0] - x, c[1] - y); if (d < b) { b = d; r.qui[k] = j; } }); r.d[k] = b; } }
      return (F[m] = r);
    }
    /* ---- fibroblastes : le tapis est recomposé, cellule par cellule ---- */
    var pieces = null, pl = null;
    if (type === 'fibroblastes') { try { pieces = { phase: detourer(o.photo, false, w, 44, 150), fluo: o.fluo ? detourer(o.fluo, true, w, 30, 190) : [] }; } catch (x) { pieces = null; } if (!pieces || pieces.phase.length < 3) { pieces = null; sim = V.sim = null; type = null; } }
    if (pieces) { V.gain = 1.75; V.w_um = 640; pl = { phase: toile(1536), fluo: toile(1536) }; V.albedo = pl.phase; V.fluoToile = pieces.fluo.length > 2 ? pl.fluo : null; V.atelier = pieces; }
    // levures : la simulation dessine elle-même ses cellules qui bourgeonnent (rendu du module Cultures), répétées bord à bord
    var lev = null; if (type === 'levures') { if (!g.CUC_RENDU) return null; lev = { c: toile(2), pl: toile(1080) }; lev.r = g.CUC_RENDU.creer(lev.c, sim, {}); V.w_um = 180; V.albedo = lev.pl; V.fond = 0.54; }
    function tapis(m) {
      if (lev) { lev.r.dessiner(tR, { plat: true }); var cl = lev.pl.getContext('2d'), sl = 6, d = lev.c.width / sim.w_um; for (var a = 0; a < 2; a++) for (var b = 0; b < 3; b++) cl.drawImage(lev.c, a * sim.w_um * sl, b * sim.h_um * sl, sim.w_um * sl + 0.5, sim.h_um * sl + 0.5); return; }
      var c = pl[m].getContext('2d'), fl = m === 'fluo', S = 1536 / 640, L = pieces[m]; if (!L.length) return; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; var b = Math.round(V.fond * 255); c.fillStyle = fl ? '#000' : 'rgb(' + b + ',' + b + ',' + b + ')'; c.fillRect(0, 0, 1536, 1536);
      if (!fl && o.fondImage) { c.globalAlpha = 0.6; c.globalCompositeOperation = 'soft-light'; c.drawImage(o.fondImage, 0, 0, 1536, 1536); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } if (fl) c.globalCompositeOperation = 'lighter';
      var W = sim.w_um, H = sim.h_um, liste = [];
      sim.cells.forEach(function (a, i) { for (var ty = 0; ty < 3; ty++) for (var tx = 0; tx < 2; tx++) { var x = a.x + tx * W, y = a.y + ty * H; if (x < 700 && y < 700) liste.push([a, i, tx, ty, x, y]); if (tx === 0 && a.x > W - 60) liste.push([a, i, 0, ty, a.x - W, y]); if (ty === 0 && a.y > H - 60) liste.push([a, i, tx, 0, x, a.y - H]); } });
      liste.sort(function (p, q) { return hash(p[1], p[2] * 7 + p[3]) - hash(q[1], q[2] * 7 + q[3]); });
      liste.forEach(function (p) {
        var a = p[0], q = L[Math.floor(hash(p[1] * 13 + 5, p[2] * 7 + p[3]) * L.length)], rond = clamp(a.rond || 0, 0, 1), k = clamp(a.L * 1.3 / q.L, 0.8, 1.5), av = 1 + 0.05 * Math.sin((a.ph || 0) + film / 900);
        c.save(); c.translate(p[4] * S, p[5] * S); c.rotate(a.ang + (hash(p[1], 3) < 0.5 ? Math.PI : 0)); if (hash(p[1], 9) < 0.5) c.scale(1, -1);
        var sx = k * av, sy = Math.max(k, 0.8) / av; if (rond > 0.02) { var but = 19 / q.L; sx = sx + (but - sx) * rond; sy = sy + (19 / q.l - sy) * rond; if (a.mt >= 34) sx *= 1 + 0.5 * lis(34, 42, a.mt); }
        c.scale(sx * S / 3.4, sy * S / 3.4); if (rond > 0.02) c.globalAlpha = 0.95; c.drawImage(q.toile, -q.toile.width / 2, -q.toile.height / 2);
        c.restore();
        if (rond > 0.2 && !fl) { // une cellule qui se divise devient une bille : coeur gris, couronne très claire (halo du contraste de phase) ; puis deux
          var ec = a.mt >= 34 ? 9 * lis(34, 42, a.mt) : 0, ax = a.axe || 0; [-1, 1].forEach(function (sg) { if (!ec && sg > 0) return; var X = (p[4] + Math.cos(ax) * ec * sg) * S, Y = (p[5] + Math.sin(ax) * ec * sg) * S, rr = (ec ? 8.5 : 10.5) * S, gr = c.createRadialGradient(X, Y, 0, X, Y, rr * 1.35); gr.addColorStop(0, 'rgba(118,118,118,' + rond + ')'); gr.addColorStop(0.52, 'rgba(150,150,150,' + rond + ')'); gr.addColorStop(0.70, 'rgba(245,245,245,' + rond + ')'); gr.addColorStop(0.80, 'rgba(90,90,90,' + rond * 0.8 + ')'); gr.addColorStop(1, 'rgba(120,120,120,0)'); c.fillStyle = gr; c.beginPath(); c.arc(X, Y, rr * 1.35, 0, TAU); c.fill(); }); }
      });
    }

    function fremir(A) { // déplacement lent, même en l'absence de simulation
      var c = V.champ, f = film / 1400; for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var k = (j * N + i) * 4; c[k] += (bruit(i * 0.21 + f, j * 0.21) - bruit(i * 0.21 + 40, j * 0.21 + f * 0.8)) * A; c[k + 1] += (bruit(i * 0.21 + 90, j * 0.21 - f) - bruit(i * 0.21 - f * 0.7, j * 0.21 + 70)) * A; }
    }
    function calculer(m) {
      var c = V.champ, k, i, j, r = prepa(m); for (k = 0; k < NN; k++) { c[k * 4] = 0; c[k * 4 + 1] = 0; c[k * 4 + 2] = 1; c[k * 4 + 3] = 1; }
      if (type === 'cicatrisation') {
        var H = sim.h_um, gx = new Float32Array(48), dx = new Float32Array(48), cnt = 48; gx.fill(-1); dx.fill(1e9); sim.cells.forEach(function (a) { for (var q = -2; q <= 2; q++) { var b = Math.floor((a.y + q * 5) / H * cnt); if (b < 0 || b >= cnt) continue; if (a.x < sim.w_um / 2) gx[b] = Math.max(gx[b], a.x + a.r * 0.9); else dx[b] = Math.min(dx[b], a.x - a.r * 0.9); } });
        for (i = 0; i < cnt; i++) { if (gx[i] < 0) gx[i] = 205; if (dx[i] > 1e8) dx[i] = 435; if (dx[i] < gx[i] + 1) { var mi = (gx[i] + dx[i]) / 2; gx[i] = mi - 0.5; dx[i] = mi + 0.5; } }
        for (j = 0; j < N; j++) { // la simulation fait 400 µm de haut, la photo 640 : on la prolonge en miroir
          var y = (j + 0.5) / N * w, yy = y % (2 * H); if (yy > H) yy = 2 * H - yy; var a = 0, b = 0, p = 0, z = yy / H * cnt - 0.5; for (i = -3; i <= 3; i++) { var q2 = clamp(Math.round(z + i), 0, cnt - 1), pw = 1 - Math.abs(i) / 4; a += gx[q2] * pw; b += dx[q2] * pw; p += pw; } a /= p; b /= p; var pg = r.fr[0][j] * w, pd = r.fr[1][j] * w, amp = 640 / sim.w_um; a *= amp; b *= amp;
          for (i = 0; i < N; i++) { var x = (i + 0.5) / N * w, src = x < a ? x - (a - pg) : x > b ? x - (b - pd) : pg + (x - a) / Math.max(b - a, 1e-3) * (pd - pg); c[(j * N + i) * 4] = src - x; } }
        fremir(2.2);
      } else if (type === 'neurones') {
        var jour = sim.age_s / 86400, R = 9 + 13 * Math.pow(jour, 1.15), st = sim.stats ? sim.cells : [];
        for (k = 0; k < NN; k++) { var d = r.d[k] + (bruit((k % N) * 0.33, ((k / N) | 0) * 0.33) - 0.5) * 34; c[k * 4 + 2] = lis(R + 12, R - 10, d); var s = st.length ? st[r.qui[k] % st.length] : null, fl = s && tR >= s.spike ? Math.exp(-(tR - s.spike) / 0.7) : 0; c[k * 4 + 3] = m === 'fluo' ? 0.72 + 1.5 * fl * Math.exp(-r.d[k] / 46) : 1; }
        fremir(1.4);
      } else if (type === 'cardiomyocytes') {
        var W = sim.w_um, Hh = sim.h_um, co = new Float32Array(NN), po = new Float32Array(NN), rg = 30, pasG = w / N; sim.cells.forEach(function (a) { var v = sim.contraction(a, t, 30); for (var ty = 0; ty * Hh < w + rg; ty++) for (var tx = 0; tx * W < w + rg; tx++) { var X = (a.x + tx * W) / pasG, Y = (a.y + ty * Hh) / pasG, q = Math.ceil(rg / pasG); for (var jj = Math.max(0, Math.floor(Y - q)); jj < Math.min(N, Y + q); jj++) for (var ii = Math.max(0, Math.floor(X - q)); ii < Math.min(N, X + q); ii++) { var dd = Math.hypot(ii - X, jj - Y) / q; if (dd >= 1) continue; var pp = (1 - dd * dd); pp *= pp; co[jj * N + ii] += v * pp; po[jj * N + ii] += pp; } } });
        for (k = 0; k < NN; k++) co[k] = po[k] ? co[k] / po[k] : 0; co = flou(co, N, 5); var moy = 0; for (k = 0; k < NN; k++) moy += co[k]; moy /= NN; V.battement = moy;
        for (j = 0; j < N; j++) for (i = 0; i < N; i++) { k = j * N + i; var gxx = co[j * N + Math.min(N - 1, i + 1)] - co[j * N + Math.max(0, i - 1)], gyy = co[Math.min(N - 1, j + 1) * N + i] - co[Math.max(0, j - 1) * N + i], ph = i * 0.33 + bruit(i * 0.3, j * 0.3) * 5; c[k * 4] = clamp(-gxx * 30, -3, 3) + co[k] * 3.4 * Math.sin(ph) + co[k] * 2.6; c[k * 4 + 1] = clamp(-gyy * 30, -3, 3) + co[k] * 1.3 * Math.cos(ph * 0.8) + co[k] * 1.1; c[k * 4 + 3] = m === 'fluo' ? 0.62 + 0.95 * co[k] : 1 - 0.07 * co[k]; }
        fremir(0.8);
      } else fremir(cle === 'macrophages' ? 3.2 : cle === 'organoide' ? 1.2 : 1.6);
      var mx = 0; for (k = 0; k < NN; k++) mx = Math.max(mx, Math.abs(c[k * 4]), Math.abs(c[k * 4 + 1])); V.ampl = mx; V.version++;
    }
    var attente = 0, attTapis = 0;
    V.pas = function (dtFilm, dtReel, vue) {
      var m = vue && vue.mode === 'fluo' ? 'fluo' : 'phase', change = m !== mode; mode = m; film += dtFilm; tR += dtReel; t += dtReel; attente += dtReel; attTapis += dtReel;
      if (sim) { if (vue && vue.temperature_C != null && !V.temperatureFixe) sim.reglage.T_C = vue.temperature_C; if (sim.age_s < MAXH[type] * 3600) sim.avancer(dtFilm, type === 'neurones' ? 900 : 300); if (sim.tick) sim.tick(dtReel, tR); if (sim.activer) sim.activer(); V.heures = sim.age_s / 3600; }
      if ((pieces || lev) && (change || dern < 0 || (dtFilm > dtReel * 2 && attTapis > 0.22))) { attTapis = 0; tapis(m); dern = film; V.toileVersion = (V.toileVersion || 0) + 1; }
      var rapide = type === 'cardiomyocytes' || (type === 'neurones' && m === 'fluo'), bouge = rapide || dtFilm > dtReel * 2;
      if (change || V.version === 1 || (bouge && attente > (rapide ? 0.033 : 0.06))) { attente = 0; calculer(m); return true; }
      return change;
    };
    V.texte = function () {
      if (!sim) return ''; var h = sim.age_s / 3600, s = sim.stats(), a = h < 48 ? Math.round(h) + ' h' : 'jour ' + Math.floor(h / 24); if (s.mort > 0.5) return a + ' · trop chaud, elles meurent';
      return a + (type === 'cicatrisation' ? ' · plaie ' + Math.round(s.trou_um) + ' µm' : type === 'neurones' ? (h > 108 ? ' · le réseau s’allume' : ' · le réseau pousse') : type === 'cardiomyocytes' ? (s.centres ? (s.centres > 1 ? ' · ' + s.centres + ' foyers' : ' · ' + s.bpm + ' battements/min') : ' · pas encore de battement') : type === 'levures' ? ' · ' + s.n + ' cellules, ' + s.bourgeons + ' bourgeons' : ' · ' + Math.round(s.confluence * 100) + ' % du fond');
    };
    V.etat = function () { return sim ? { type: type, graine: sim.graine, ageH: sim.age_s / 3600, reglage: Object.assign({}, sim.reglage) } : null; };
    try { V.pas(0, 0, null); } catch (x) { if (g.console) console.warn('culture vivante', cle, x.message); return null; }
    return V;
  }
  g.MCCULTURES = { creer: creer, detourer: detourer, fronts: fronts, corps: corps };
})(typeof window !== 'undefined' ? window : globalThis);
