/* Le phare aux trois ombres - calcul pur : un volume discret, trois projections,
   la pièce de la crique, des dessins au volume. Testable dans node. */
(function (racine) {
'use strict';
var PH = racine.PH = racine.PH || {};
var NX = 96, NY = 64, NZ = 96;
/* parties : 1 plaques du premier profil, 2 du second, 3 plaques couchées, 4 tiges, 5 pièce */
var PIECE = 5;
function idx(x, y, z) { return x + NX * (y + NY * z); }

/* ---------- formes (y vers le haut ; dessus : x vers l'est, z vers le sud) ---------- */
function raster(w, h, f) {
  var m = new Uint8Array(w * h);
  for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (f(i + 0.5, j + 0.5)) m[j * w + i] = 1;
  return m;
}
function ell(x, y, cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b <= 1; }
function poly(x, y, p) {
  var c = false;
  for (var i = 0, j = p.length - 1; i < p.length; j = i++)
    if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
function trait(x, y, ax, ay, bx, by, r0, r1) {
  var dx = bx - ax, dy = by - ay, t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= r0 + (r1 - r0) * t;
}
function chaine(x, y, pts, r0, r1) {
  var n = pts.length - 1;
  for (var i = 0; i < n; i++)
    if (trait(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n)) return true;
  return false;
}
function chat(x, y) {
  var corps = [[40, 39], [37, 34], [33, 27], [30, 19], [28.6, 11], [30.5, 5], [34, 1], [65, 1], [68, 5], [69.4, 11], [67, 20], [62, 28], [57.5, 34], [56, 39]];
  var tete = ell(x, y, 48, 47.5, 12, 10.5);
  var oreilles = poly(x, y, [[36.3, 49], [39, 64], [47.5, 56]]) || poly(x, y, [[59.7, 49], [56.5, 64], [48.5, 56]]);
  var queue = chaine(x, y, [[34, 4], [26, 3.5], [21.5, 8], [21, 15], [23.5, 23], [28.5, 30], [32.5, 36], [34, 41]], 3.6, 2.7);
  var quai = y < 2.2 && x > 16 && x < 87;
  return tete || oreilles || poly(x, y, corps) || queue || quai;
}
function voilier(z, y) {
  var coque = poly(z, y, [[4, 16], [20, 14.6], [74, 14.6], [92, 17], [83, 7], [74, 0], [22, 0], [12, 7]]);
  var mat = z > 45 && z < 49 && y > 10 && y < 63;
  var fanion = poly(z, y, [[46.5, 63.9], [32, 60.2], [46.5, 56]]);
  var grandVoile = poly(z, y, [[51, 58], [56, 49], [65, 40], [75, 30], [84, 21], [83, 19], [51, 19]]);
  var foc = poly(z, y, [[43, 55], [35, 42], [23, 29], [11, 20], [12, 19], [43, 19]]);
  var chandeliers = y > 13.5 && y < 20 && (Math.abs(z - 27) < 1.1 || Math.abs(z - 68) < 1.1);   /* ce qui relie la voilure à la coque */
  var vergue = z > 41 && z < 52 && y > 32.6 && y < 34.6;
  var beaupre = trait(z, y, 6, 17, 14, 21, 1.4, 1.4);
  return chandeliers || coque || mat || fanion || grandVoile || foc || vergue || beaupre;
}
var LAGON = { x: 47, z: 59, rx: 10.5, rz: 9.5 };   /* le port, au site attendu par l'île */
var PASSE = [[54, 57], [62, 52], [70, 46], [77, 37]];
function formeC(x, z) {
  var traits = trait(x, z, 34, 49, 21, 25, 5.6, 4.6) || trait(x, z, 40.5, 43, 34, 12, 6, 4.8) ||
    trait(x, z, 49.5, 41, 50, 8.5, 6.2, 4.8) || trait(x, z, 58.5, 43, 66, 14, 6, 4.8) ||
    chaine(x, z, [[56, 72], [71, 63], [82, 49]], 10, 5.4);
  var masse = poly(x, z, [[29, 45], [39, 37], [50, 35], [61, 38], [65, 48], [68, 58], [74, 62], [66, 74], [59, 82], [59, 92], [30, 92], [29.5, 82], [28, 66]]);
  return (traits || masse) && !ell(x, z, LAGON.x, LAGON.z, LAGON.rx, LAGON.rz);
}
function dansPasse(x, z) { return chaine(x, z, PASSE, 5, 6) && !ell(x, z, LAGON.x, LAGON.z, LAGON.rx, LAGON.rz); }

var original = {
  a: raster(NX, NY, chat),            /* a[y*96+x] */
  b: raster(NZ, NY, voilier),         /* b[y*96+z] */
  t: raster(NX, NZ, formeC),     /* t[z*96+x] */
  passe: raster(NX, NZ, dansPasse)
};

/* le plus grand morceau d'un volume */
function bloc(v) {
  var C = composantes(v), g = 0, i, out = new Uint8Array(v.length);
  for (i = 1; i < C.tailles.length; i++) if (C.tailles[i] > C.tailles[g]) g = i;
  for (i = 0; i < v.length; i++) out[i] = C.lab[i] === g + 1 ? 1 : 0;
  return out;
}

/* Accorde les trois dessins : on ôte les rares pixels qu'aucun rayon commun ne peut porter. */
(function accorder(o) {
  for (var tour = 0; tour < 4; tour++) {
    var reste = new Uint8Array(NX * NY * NZ), nt = new Uint8Array(NX * NZ), i, x, y, z;
    for (z = 0, i = 0; z < NZ; z++) for (y = 0; y < NY; y++) for (x = 0; x < NX; x++, i++)
      if (o.a[y * NX + x] && o.b[y * NZ + z] && o.t[z * NX + x]) { if (o.passe[z * NX + x]) nt[z * NX + x] = 1; else reste[i] = 1; }
    var p = projeter(bloc(reste));
    for (i = 0; i < nt.length; i++) if (p.t[i]) nt[i] = 1;
    o.a = p.a; o.b = p.b; o.t = nt;
  }
})(original);

/* ---------- construction ---------- */
function hasard(g) { var s = g >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/* Découpe un masque en éclats (Voronoï), chacun avec son plan de profondeur penché. */
function eclats(masque, w, h, nb, profMin, profMax, penteMax, rnd) {
  var px = [], i, j, k;
  for (i = 0; i < w * h; i++) if (masque[i]) px.push(i);
  if (!px.length) return null;
  var g = [px[(rnd() * px.length) | 0]];
  var d = new Float64Array(px.length).fill(1e9);
  while (g.length < nb) {
    var last = g[g.length - 1], best = 0, bv = -1;
    for (k = 0; k < px.length; k++) {
      var v = Math.hypot(px[k] % w - last % w, (px[k] / w | 0) - (last / w | 0));
      if (v < d[k]) d[k] = v;
      var s = d[k] * (0.8 + 0.4 * rnd());
      if (s > bv) { bv = s; best = k; }
    }
    g.push(px[best]);
  }
  var etage = [];
  for (k = 0; k < g.length; k++) etage.push((k + 0.5) / g.length);
  for (k = etage.length - 1; k > 0; k--) { j = (rnd() * (k + 1)) | 0; var t = etage[k]; etage[k] = etage[j]; etage[j] = t; }
  var plans = g.map(function (p, n) {
    return { x: p % w, y: p / w | 0, z: profMin + (profMax - profMin) * etage[n], sx: (rnd() - 0.5) * penteMax, sy: (rnd() - 0.5) * penteMax };
  });
  return function (u, v) {
    var b = 0, bd = 1e9;
    for (var n = 0; n < plans.length; n++) {
      var q = Math.abs(u - plans[n].x) * 0.8 + Math.abs(v - plans[n].y) * 0.5 + Math.hypot(u - plans[n].x, v - plans[n].y) * 0.5;
      if (q < bd) { bd = q; b = n; }
    }
    var P = plans[b];
    return P.z + P.sx * (u - P.x) + P.sy * (v - P.y);
  };
}

/* Pose un voxel (et son épaisseur) sur le rayon, au plus près de la profondeur voulue. */
function poser(vol, permis, n, pas, base, voulu, part, ep) {
  var best = -1, bd = 1e9;
  for (var d = 0; d < n; d++) if (permis[base + d * pas] && Math.abs(d - voulu) < bd) { bd = Math.abs(d - voulu); best = d; }
  if (best < 0) return false;
  for (var e = 0; e < ep; e++) {
    var q = best + e;
    if (q < n && permis[base + q * pas]) { if (!vol[base + q * pas]) vol[base + q * pas] = part; }
    else { q = best - e; if (q >= 0 && permis[base + q * pas] && !vol[base + q * pas]) vol[base + q * pas] = part; }
  }
  return true;
}

function composantes(vol) {
  var N = vol.length, lab = new Int32Array(N), file = new Int32Array(N), tailles = [], i;
  var XY = NX * NY;
  for (i = 0; i < N; i++) {
    if (!vol[i] || lab[i]) continue;
    var c = tailles.length + 1, a = 0, f = 0;
    file[f++] = i; lab[i] = c;
    while (a < f) {
      var p = file[a++], x = p % NX, y = (p / NX | 0) % NY, z = p / XY | 0;
      var v = [x > 0 ? p - 1 : -1, x < NX - 1 ? p + 1 : -1, y > 0 ? p - NX : -1, y < NY - 1 ? p + NX : -1, z > 0 ? p - XY : -1, z < NZ - 1 ? p + XY : -1];
      for (var k = 0; k < 6; k++) { var q = v[k]; if (q >= 0 && vol[q] && !lab[q]) { lab[q] = c; file[f++] = q; } }
    }
    tailles.push(f);
  }
  return { lab: lab, tailles: tailles };
}

/* Attache les morceaux au plus grand par des tiges courtes passant dans la matière permise. */
function attacher(vol, permis) {
  var XY = NX * NY, N = vol.length;
  for (var tour = 0; tour < 8; tour++) {
    var C = composantes(vol);
    if (C.tailles.length <= 1) return 1;
    var grand = 0;
    for (var i = 1; i < C.tailles.length; i++) if (C.tailles[i] > C.tailles[grand]) grand = i;
    var parent = new Int32Array(N).fill(-2), file = new Int32Array(N), f = 0, a = 0, atteint = {};
    for (i = 0; i < N; i++) if (C.lab[i] === grand + 1) { parent[i] = -1; file[f++] = i; }
    var relies = 0;
    while (a < f) {
      var p = file[a++], x = p % NX, y = (p / NX | 0) % NY, z = p / XY | 0;
      var c = C.lab[p];
      if (c && c !== grand + 1 && !atteint[c]) {
        atteint[c] = 1; relies++;
        for (var q = parent[p]; q >= 0 && !C.lab[q]; q = parent[q]) {
          var qx = q % NX, qy = (q / NX | 0) % NY, qz = q / XY | 0;
          var gros = [q, qx < NX - 1 ? q + 1 : q, qy < NY - 1 ? q + NX : q, qz < NZ - 1 ? q + XY : q];
          for (var g = 0; g < 4; g++) if (permis[gros[g]] && !vol[gros[g]]) vol[gros[g]] = 4;
        }
      }
      var v = [x > 0 ? p - 1 : -1, x < NX - 1 ? p + 1 : -1, y > 0 ? p - NX : -1, y < NY - 1 ? p + NX : -1, z > 0 ? p - XY : -1, z < NZ - 1 ? p + XY : -1];
      for (var k = 0; k < 6; k++) { var r = v[k]; if (r >= 0 && parent[r] === -2 && permis[r]) { parent[r] = p; file[f++] = r; } }
    }
    if (!relies) break;
  }
  return composantes(vol).tailles.length;
}

/* Réunit les morceaux de la pièce par des attaches qui restent dans la passe, ôte les miettes. */
function unePiece(vol, plein, passe) {
  var XY = NX * NY, i, v = new Uint8Array(vol.length), ok = new Uint8Array(vol.length);
  for (i = 0; i < vol.length; i++) {
    var x = i % NX, z = i / XY | 0, dans = passe[z * NX + x];
    if (vol[i] === PIECE) v[i] = PIECE;
    ok[i] = dans && plein[i] ? 1 : 0;
  }
  attacher(v, ok);
  var C = composantes(v), grand = 0;
  for (i = 1; i < C.tailles.length; i++) if (C.tailles[i] > C.tailles[grand]) grand = i;
  for (i = 0; i < vol.length; i++) if (v[i]) vol[i] = C.lab[i] === grand + 1 ? PIECE : 0;
}

/* Les trois projections d'un volume (sans = partie à ignorer). */
function projeter(vol, sans) {
  var a = new Uint8Array(NX * NY), b = new Uint8Array(NZ * NY), t = new Uint8Array(NX * NZ);
  for (var z = 0, i = 0; z < NZ; z++) for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++, i++) {
    if (vol[i] && vol[i] !== sans) { a[y * NX + x] = 1; b[y * NZ + z] = 1; t[z * NX + x] = 1; }
  }
  return { a: a, b: b, t: t };
}
function ecart(m, n) { var c = 0; for (var i = 0; i < m.length; i++) if (!m[i] !== !n[i]) c++; return c; }

/* A(x,y), B(z,y), T(x,z) -> volume. passe : masque (x,z) de la pièce (facultatif). */
function sculpter(A, B, T, passe, graine) {
  var rnd = hasard(graine || 7), x, y, z, i;
  var plein = new Uint8Array(NX * NY * NZ), reste = new Uint8Array(NX * NY * NZ);
  for (z = 0, i = 0; z < NZ; z++) for (y = 0; y < NY; y++) for (x = 0; x < NX; x++, i++)
    if (A[y * NX + x] && B[y * NZ + z] && T[z * NX + x]) { plein[i] = 1; if (!passe || !passe[z * NX + x]) reste[i] = 1; }
  var vol = new Uint8Array(NX * NY * NZ), XY = NX * NY;
  /* si le plus grand bloc suffit aux deux profils, on ne bâtit que dans lui : tout tient ensemble */
  var seul = bloc(reste), p0 = projeter(reste), p1 = projeter(seul);
  if (!ecart(p0.a, p1.a) && !ecart(p0.b, p1.b)) reste = seul;
  var fa = eclats(A, NX, NY, 17, 8, 88, 0.22, rnd);
  var fb = eclats(B, NZ, NY, 14, 8, 88, 0.22, rnd);
  var ft = eclats(T, NX, NZ, 13, 3, 52, 0.14, rnd);
  if (fa) for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (A[y * NX + x]) poser(vol, reste, NZ, XY, x + y * NX, fa(x, y), 1, 2);
  if (fb) for (y = 0; y < NY; y++) for (z = 0; z < NZ; z++) if (B[y * NZ + z]) poser(vol, reste, NX, 1, y * NX + z * XY, fb(z, y), 2, 2);
  if (ft) for (z = 0; z < NZ; z++) for (x = 0; x < NX; x++) if (T[z * NX + x] && !(passe && passe[z * NX + x])) poser(vol, reste, NY, NX, x + z * XY, ft(x, z), 3, 2);
  var morceaux = attacher(vol, reste);
  if (passe) {
    /* la hauteur de la pièce : celle où elle tient le mieux au reste */
    var meilleur = null, note = -1;
    for (var h0 = 2; h0 <= 34; h0 += 4) {
      var essai = vol.slice();
      for (z = 0; z < NZ; z++) for (x = 0; x < NX; x++) if (T[z * NX + x] && passe[z * NX + x]) poser(essai, plein, NY, NX, x + z * XY, h0 + 0.1 * (x - 62), PIECE, 5);
      unePiece(essai, plein, passe);
      var contact = 0, taille = 0;
      for (var i = 0; i < essai.length; i++) if (essai[i] === PIECE) {
        taille++;
        var v = [i - 1, i + 1, i - NX, i + NX, i - XY, i + XY];
        for (var k = 0; k < 6; k++) if (essai[v[k]] && essai[v[k]] !== PIECE) contact++;
      }
      var n = contact ? Math.min(contact, 60) * 8 + taille : 0;
      if (n > note) { note = n; meilleur = essai; }
    }
    vol = meilleur;
  }
  return { vol: vol, plein: plein, morceaux: morceaux };
}

/* L'empreinte de terre, avec le garde-fou et le socle du phare. */
var SOCLE = { x: 46, z: 82, r: 9 };
var version = 1;
function empreinte(t) {
  var c = new Uint8Array(NX * NZ), i, x, z, aire = 0;
  for (i = 0; i < c.length; i++) { c[i] = t[i] ? 1 : 0; aire += c[i]; }
  if (aire > 0.55 * c.length) {
    for (z = 0; z < NZ; z++) for (x = 0; x < NX; x++) if (Math.hypot(x - 48, z - 48) > 40 || (Math.abs(x - 30 - z * 0.3) < 4 && z < 60)) c[z * NX + x] = 0;
  }
  for (z = 0; z < NZ; z++) for (x = 0; x < NX; x++) {
    if (x < 2 || z < 2 || x > NX - 3 || z > NZ - 3) c[z * NX + x] = 0;
    if (Math.hypot(x - SOCLE.x, z - SOCLE.z) <= SOCLE.r || ell(x, z, 38, 79, 9, 10)) c[z * NX + x] = 1;   /* phare et cabane */
  }
  return { n: NX, cases: c, version: ++version, phare: { x: SOCLE.x, z: SOCLE.z } };
}

/* Où deux dessins se contredisent : des hauteurs où l'un a de l'encre et pas l'autre. */
function contradictions(A, B) {
  var bandes = [], ca = A.slice(), cb = B.slice(), y, i;
  for (y = 0; y < NY; y++) {
    var na = 0, nb = 0;
    for (i = 0; i < NX; i++) { na += A[y * NX + i]; nb += B[y * NZ + i]; }
    var qui = na && !nb ? 'b' : nb && !na ? 'a' : null;
    if (!qui) continue;
    var last = bandes[bandes.length - 1];
    if (last && last.manque === qui && last.y1 === y - 1) last.y1 = y; else bandes.push({ y0: y, y1: y, manque: qui });
  }
  /* correction proposée : un montant fin dans le dessin qui manque, au plus près de son encre */
  bandes.forEach(function (bd) {
    var m = bd.manque === 'a' ? ca : cb, orig = bd.manque === 'a' ? A : B, s = 0, n = 0;
    for (i = 0; i < orig.length; i++) if (orig[i]) { s += i % NX; n++; }
    var cx = n ? Math.round(s / n) : 48;
    var bas = bd.y0 - 1, haut = bd.y1 + 1;
    while (bas > 0 && !orig[bas * NX + cx] && orig.subarray(0, (bas + 1) * NX).some(Boolean)) bas--;
    while (haut < NY - 1 && !orig[haut * NX + cx] && orig.subarray(haut * NX).some(Boolean)) haut++;
    for (var yy = Math.max(0, bas); yy <= Math.min(NY - 1, haut); yy++) for (var d = -1; d <= 1; d++) m[yy * NX + cx + d] = 1;
    bd.x = cx;
  });
  return { bandes: bandes, a: ca, b: cb, ok: !bandes.length };
}

/* Une île pour deux dessins : contour organique, élargi là où un rayon en a besoin. */
function ileDeDessins(A, B, graine) {
  var rnd = hasard(graine || 11), x, y, z;
  var colA = [], colB = [];
  for (x = 0; x < NX; x++) { colA[x] = []; colB[x] = []; for (y = 0; y < NY; y++) { if (A[y * NX + x]) colA[x].push(y); if (B[y * NZ + x]) colB[x].push(y); } }
  var possible = new Uint8Array(NX * NZ);
  for (z = 0; z < NZ; z++) for (x = 0; x < NX; x++) if (colA[x].some(function (h) { return B[h * NZ + z]; })) possible[z * NX + x] = 1;
  var p1 = rnd() * 6.28, p2 = rnd() * 6.28, p3 = rnd() * 6.28;
  /* la côte s'inscrit dans l'emprise des deux dessins, sinon on ne verrait qu'un rectangle */
  var x0 = NX, x1 = 0, z0 = NZ, z1 = 0;
  for (z = 0; z < NZ; z++) for (x = 0; x < NX; x++) if (possible[z * NX + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); }
  var T = raster(NX, NZ, function (u, v) {
    var dx = (u - (x0 + x1) / 2) / Math.max(1, (x1 - x0) / 2), dz = (v - (z0 + z1) / 2) / Math.max(1, (z1 - z0) / 2), an = Math.atan2(dz, dx);
    var R = 0.96 + 0.17 * Math.sin(an * 3 + p1) + 0.11 * Math.sin(an * 5 + p2) + 0.07 * Math.sin(an * 11 + p3);
    var baie = Math.hypot(dx - 0.55 * Math.cos(p2), dz - 0.55 * Math.sin(p2)) < 0.24;
    return Math.hypot(dx, dz) < R && !baie;
  });
  for (var i = 0; i < T.length; i++) T[i] = T[i] && possible[i] ? 1 : 0;
  /* chaque pixel des deux dessins doit garder un rayon */
  for (y = 0; y < NY; y++) for (var u = 0; u < NX; u++) {
    if (A[y * NX + u]) {
      var ok = false, bz = -1, bd = 1e9;
      for (z = 0; z < NZ; z++) if (B[y * NZ + z]) { if (T[z * NX + u]) { ok = true; break; } var d = Math.abs(z - 50); if (d < bd) { bd = d; bz = z; } }
      if (!ok && bz >= 0) T[bz * NX + u] = 1;
    }
    if (B[y * NZ + u]) {
      var ok2 = false, bx = -1, bd2 = 1e9;
      for (x = 0; x < NX; x++) if (A[y * NX + x]) { if (T[u * NX + x]) { ok2 = true; break; } var d2 = Math.abs(x - 48); if (d2 < bd2) { bd2 = d2; bx = x; } }
      if (!ok2 && bx >= 0) T[u * NX + bx] = 1;
    }
  }
  return T;
}

/* ôte les morceaux détachés dont les ombres peuvent se passer */
function sansMiettes(vol) {
  var C = composantes(vol), n = C.tailles.length, i;
  if (n < 2) return n;
  var ordre = C.tailles.map(function (t, k) { return k; }).sort(function (p, q) { return C.tailles[p] - C.tailles[q]; });
  var na = new Int32Array(NX * NY), nb = new Int32Array(NZ * NY), listes = C.tailles.map(function () { return []; });
  for (i = 0; i < vol.length; i++) if (vol[i]) { listes[C.lab[i] - 1].push(i); na[(i % (NX * NY))]++; nb[((i / NX | 0) % NY) * NZ + (i / (NX * NY) | 0)]++; }
  var reste = n;
  ordre.slice(0, n - 1).forEach(function (k) {
    var a = {}, b = {}, libre = true;
    listes[k].forEach(function (q) { var u = q % (NX * NY), v = ((q / NX | 0) % NY) * NZ + (q / (NX * NY) | 0); a[u] = (a[u] || 0) + 1; b[v] = (b[v] || 0) + 1; });
    for (var u in a) if (na[u] <= a[u]) libre = false;
    for (var v in b) if (nb[v] <= b[v]) libre = false;
    if (!libre) return;
    listes[k].forEach(function (q) { vol[q] = 0; });
    for (u in a) na[u] -= a[u];
    for (v in b) nb[v] -= b[v];
    reste--;
  });
  return reste;
}

function depuisDessins(A, B, graine) {
  var co = contradictions(A, B), a = co.a, b = co.b;
  var T = ileDeDessins(a, b, graine);
  var S = sculpter(a, b, T, null, graine);
  S.morceaux = sansMiettes(S.vol);
  if (S.morceaux > 1) {
    /* un dessin capricieux : d'autres côtes, jusqu'à celle qui tient le mieux d'un seul bloc */
    for (var k = 1; k <= 2 && S.morceaux > 1; k++) {
      var S2 = sculpter(a, b, ileDeDessins(a, b, (graine || 11) + k * 101), null, graine);
      S2.morceaux = sansMiettes(S2.vol);
      if (S2.morceaux < S.morceaux) S = S2;
    }
  }
  var p = projeter(S.vol);
  return { vol: S.vol, a: a, b: b, t: p.t, manqueA: ecart(p.a, a), manqueB: ecart(p.b, b), contradictions: co.bandes, morceaux: S.morceaux, ecartA: ecart(p.a, A), ecartB: ecart(p.b, B) };
}

/* Couverture de chaque case par la forme (0 à 1) : c'est elle qui rend le contour des ombres lisse. */
function finement(w, h, f) {
  var m = new Float32Array(w * h);
  for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) if (f(i + (a + 0.5) / 4, j + (b + 0.5) / 4)) m[j * w + i] += 1 / 16;
  return m;
}
function adoucir(k, w, h) {
  var m = new Float32Array(w * h);
  for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
    var x = i + a, y = j + b;
    if (x >= 0 && y >= 0 && x < w && y < h && k[y * w + x]) m[j * w + i] += (a ? 1 : 2) * (b ? 1 : 2) / 16;
  }
  return m;
}
/* valeurs 0..255 pour l'ombre : pleines au-dessus de la mi-course, frange de bord en dessous */
function champ(o, vol, sans) {
  if (!o.cov) {
    o.cov = o.original
      ? { a: finement(NX, NY, chat), b: finement(NZ, NY, voilier), t: finement(NX, NZ, formeC) }
      : { a: adoucir(o.a, NX, NY), b: adoucir(o.b, NZ, NY), t: adoucir(o.t, NX, NZ) };
  }
  var C = o.cov, out = new Uint8Array(vol.length), XY = NX * NY;
  function plein(q) { return q >= 0 && q < vol.length && vol[q] && vol[q] !== sans; }
  for (var z = 0, i = 0; z < NZ; z++) for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++, i++) {
    var la = plein(i);
    if (!la && !(plein(i - 1) || plein(i + 1) || plein(i - NX) || plein(i + NX) || plein(i - XY) || plein(i + XY))) continue;
    var c = Math.min(o.a[y * NX + x] ? Math.max(0.62, C.a[y * NX + x]) : Math.min(0.42, C.a[y * NX + x]),
      o.b[y * NZ + z] ? Math.max(0.62, C.b[y * NZ + z]) : Math.min(0.42, C.b[y * NZ + z]),
      o.t[z * NX + x] ? Math.max(0.62, C.t[z * NX + x]) : 1);
    out[i] = Math.round(255 * (la ? Math.max(0.6, c) : Math.min(0.42, c)));
  }
  return out;
}

/* Surface : faces frontières à sommets partagés, adoucies (arêtes gardées franches à l'ombrage).
   filtre(part) choisit les voxels. Repère : centré, 1 unité = 1 case. */
function maillage(vol, filtre) {
  var W = NX + 1, H = NY + 1, D = NZ + 1, num = new Int32Array(W * H * D).fill(-1), pos = [], quads = [], parts = [];
  function plein(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ && filtre(vol[idx(x, y, z)]); }
  function som(x, y, z) { var k = x + W * (y + H * z); if (num[k] < 0) { num[k] = pos.length / 3; pos.push(x, y, z); } return num[k]; }
  var F = [
    [-1, 0, 0, [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0]], [1, 0, 0, [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1]],
    [0, -1, 0, [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]], [0, 1, 0, [0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0]],
    [0, 0, -1, [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0]], [0, 0, 1, [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]]];
  for (var z = 0; z < NZ; z++) for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
    if (!plein(x, y, z)) continue;
    for (var f = 0; f < 6; f++) {
      var n = F[f];
      if (plein(x + n[0], y + n[1], z + n[2])) continue;
      var c = n[3], q = [];
      for (var k = 0; k < 4; k++) q.push(som(x + c[k * 3], y + c[k * 3 + 1], z + c[k * 3 + 2]));
      quads.push(q); parts.push(vol[idx(x, y, z)]);
    }
  }
  var nv = pos.length / 3, P = new Float32Array(pos), P0 = P.slice(), Q = new Float32Array(nv * 3), nb = new Float32Array(nv), it, i, j;
  for (it = 0; it < 7; it++) {
    Q.fill(0); nb.fill(0);
    for (i = 0; i < quads.length; i++) for (j = 0; j < 4; j++) {
      var a = quads[i][j], b = quads[i][(j + 1) & 3];
      for (var d = 0; d < 3; d++) { Q[a * 3 + d] += P[b * 3 + d]; Q[b * 3 + d] += P[a * 3 + d]; }
      nb[a]++; nb[b]++;
    }
    for (i = 0; i < nv * 3; i++) {
      var v = P[i] + 0.6 * (Q[i] / nb[i / 3 | 0] - P[i]);
      P[i] = Math.max(P0[i] - 0.66, Math.min(P0[i] + 0.66, v));
    }
  }
  var out = new Float32Array(quads.length * 6 * 7), o = 0, ordre = [0, 1, 2, 0, 2, 3];
  var vn = new Float32Array(nv * 3), fn = new Float32Array(quads.length * 3);
  for (i = 0; i < quads.length; i++) {
    var A = quads[i][0] * 3, Bq = quads[i][1] * 3, C = quads[i][2] * 3, Dq = quads[i][3] * 3;
    var ux = P[C] - P[A], uy = P[C + 1] - P[A + 1], uz = P[C + 2] - P[A + 2], wx = P[Dq] - P[Bq], wy = P[Dq + 1] - P[Bq + 1], wz = P[Dq + 2] - P[Bq + 2];
    var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
    fn[i * 3] = nx / l; fn[i * 3 + 1] = ny / l; fn[i * 3 + 2] = nz / l;
    for (j = 0; j < 4; j++) { var s = quads[i][j] * 3; vn[s] += nx; vn[s + 1] += ny; vn[s + 2] += nz; }
  }
  for (it = 0; it < 3; it++) {
    var w2 = vn.slice();
    for (i = 0; i < quads.length; i++) for (j = 0; j < 4; j++) {
      var e0 = quads[i][j] * 3, e1 = quads[i][(j + 1) & 3] * 3;
      for (var d3 = 0; d3 < 3; d3++) { vn[e0 + d3] += 0.5 * w2[e1 + d3]; vn[e1 + d3] += 0.5 * w2[e0 + d3]; }
    }
  }
  for (i = 0; i < quads.length; i++) for (j = 0; j < 6; j++) {
    var s2 = quads[i][ordre[j]] * 3, mx = vn[s2], my = vn[s2 + 1], mz = vn[s2 + 2], l2 = Math.hypot(mx, my, mz) || 1;
    mx /= l2; my /= l2; mz /= l2;
    if (mx * fn[i * 3] + my * fn[i * 3 + 1] + mz * fn[i * 3 + 2] < 0.45) { mx = fn[i * 3]; my = fn[i * 3 + 1]; mz = fn[i * 3 + 2]; }
    out[o++] = P[s2] - NX / 2; out[o++] = P[s2 + 1] - NY / 2; out[o++] = P[s2 + 2] - NZ / 2;
    out[o++] = mx; out[o++] = my; out[o++] = mz; out[o++] = parts[i];
  }
  return out;
}

var cache = null;
PH.volume = {
  NX: NX, NY: NY, NZ: NZ, PIECE: PIECE, SOCLE: SOCLE, original: original,
  sculpter: sculpter, projeter: projeter, ecart: ecart, composantes: composantes, contradictions: contradictions,
  depuisDessins: depuisDessins, empreinte: empreinte, maillage: maillage, champ: champ,
  /* la sculpture d'origine, calculée une fois */
  oeuvre: function () {
    if (!cache) { var S = sculpter(original.a, original.b, original.t, original.passe, 7); cache = { vol: S.vol, a: original.a, b: original.b, t: (original.t = projeter(S.vol).t), morceaux: S.morceaux, original: true }; }
    return cache;
  }
};
/* dans la page : l'île est là dès le chargement (le dessin appliqué, sinon l'original) */
if (typeof document !== 'undefined') {
  var g = null;
  try { g = JSON.parse(localStorage.getItem('phare.dessins')); } catch (e) { g = null; }
  var dec = function (s) { var m = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) m[i] = s[i] === '1' ? 1 : 0; return m; };
  var o0 = g && g.applique && g.a && g.b ? depuisDessins(dec(g.a), dec(g.b)) : PH.volume.oeuvre();
  PH.empreinte = empreinte(projeter(o0.vol).t);
}
if (typeof module !== 'undefined' && module.exports && racine === globalThis && typeof document === 'undefined') module.exports = PH.volume;
})(typeof window !== 'undefined' ? window : globalThis);
