/* Le phare — les sculptures de la chambre des ombres : catalogue et fabrication (calcul pur, testable dans node après ph-volume.js).
   Chaque volume porte sa taille (o.taille) ; les silhouettes sont dans ph-silhouettes.js. */
(function (racine) {
'use strict';
var PH = racine.PH = racine.PH || {};
var V = PH.volume, NX = 128, NY = 96, NZ = 128, XY = NX * NY, N = XY * NZ, TA = [NX, NY, NZ];
var TAILLES = { a: [NX, NY], b: [NZ, NY], t: [NX, NZ] };

function masque(o) {
  var t = TAILLES[o.plan], m = new Uint8Array(t[0] * t[1]), s = atob(o.m), p = 0, i = 0, v = 0;
  while (p < s.length) { var n = s.charCodeAt(p++); if (n & 128) n = (n & 127) << 8 | s.charCodeAt(p++); if (v) m.fill(1, i, i + n); i += n; v ^= 1; }
  return m;
}
function hasard(g) { var s = g >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

/* le masque découpé en éclats (Voronoï), chacun avec sa profondeur et son plan penché ; rend la profondeur voulue en (u,v) */
function eclats(m, w, h, nb, pmin, pmax, pente, rnd) {
  var px = [], i, k;
  for (i = 0; i < w * h; i++) if (m[i]) px.push(i);
  var g = [px[(rnd() * px.length) | 0]], d = new Float64Array(px.length).fill(1e9);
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
  var etage = g.map(function (p, n) { return (n + 0.5) / g.length; });
  for (k = etage.length - 1; k > 0; k--) { var j = (rnd() * (k + 1)) | 0, t = etage[k]; etage[k] = etage[j]; etage[j] = t; }
  var P = g.map(function (p, n) { return [p % w, p / w | 0, pmin + (pmax - pmin) * etage[n], (rnd() - 0.5) * pente, (rnd() - 0.5) * pente]; });
  return function (u, v) {
    var b = P[0], bd = 1e9;
    for (var n = 0; n < P.length; n++) {
      var x = u - P[n][0], y = v - P[n][1], q = Math.abs(x) * 0.8 + Math.abs(y) * 0.5 + Math.sqrt(x * x + y * y) * 0.5;
      if (q < bd) { bd = q; b = P[n]; }
    }
    return b[2] + b[3] * (u - b[0]) + b[4] * (v - b[1]);
  };
}
/* une case (épaisse de ep) sur le rayon, au plus près de la profondeur voulue */
function poser(vol, ok, n, pas, base, voulu, part, ep) {
  var c = Math.max(0, Math.min(n - 1, Math.round(voulu))), best = -1;
  for (var r = 0; r < n && best < 0; r++) { if (c - r >= 0 && ok[base + (c - r) * pas]) best = c - r; else if (c + r < n && ok[base + (c + r) * pas]) best = c + r; }
  if (best < 0) return;
  for (var e = 0; e < ep; e++) {
    var q = best + e;
    if (!(q < n && ok[base + q * pas])) q = best - e;
    if (q >= 0 && ok[base + q * pas] && !vol[base + q * pas]) vol[base + q * pas] = part;
  }
}
/* tiges courtes, dans la matière permise, qui relient les morceaux au plus grand */
function* attacher(vol, ok) {
  for (var tour = 0; tour < 4; tour++) {
    var C = V.composantes(vol, TA), lab = C.lab, grand = 0, i; yield;
    if (C.tailles.length <= 1) return;
    for (i = 1; i < C.tailles.length; i++) if (C.tailles[i] > C.tailles[grand]) grand = i;
    var parent = new Int32Array(N).fill(-2), file = new Int32Array(N), f = 0, a = 0, atteint = new Uint8Array(C.tailles.length + 1), relies = 0;
    for (i = 0; i < N; i++) if (lab[i] === grand + 1) { parent[i] = -1; file[f++] = i; }
    yield;
    while (a < f && relies < C.tailles.length - 1) {
      var p = file[a++], x = p % NX, y = (p / NX | 0) % NY, z = p / XY | 0, c = lab[p];
      if ((a & 131071) === 0) yield;
      if (c && c !== grand + 1 && !atteint[c]) {
        atteint[c] = 1; relies++;
        for (var q = parent[p]; q >= 0 && !lab[q]; q = parent[q]) {
          var gros = [q, q % NX < NX - 1 ? q + 1 : q, (q / NX | 0) % NY < NY - 1 ? q + NX : q, q + XY < N ? q + XY : q];
          for (var g = 0; g < 4; g++) if (ok[gros[g]] && !vol[gros[g]]) vol[gros[g]] = 4;
        }
      }
      if (x > 0 && parent[p - 1] === -2 && ok[p - 1]) { parent[p - 1] = p; file[f++] = p - 1; }
      if (x < NX - 1 && parent[p + 1] === -2 && ok[p + 1]) { parent[p + 1] = p; file[f++] = p + 1; }
      if (y > 0 && parent[p - NX] === -2 && ok[p - NX]) { parent[p - NX] = p; file[f++] = p - NX; }
      if (y < NY - 1 && parent[p + NX] === -2 && ok[p + NX]) { parent[p + NX] = p; file[f++] = p + NX; }
      if (z > 0 && parent[p - XY] === -2 && ok[p - XY]) { parent[p - XY] = p; file[f++] = p - XY; }
      if (z < NZ - 1 && parent[p + XY] === -2 && ok[p + XY]) { parent[p + XY] = p; file[f++] = p + XY; }
    }
    yield;
    if (!relies) return;
  }
}
/* les miettes dont les deux ou trois ombres peuvent se passer */
function sansMiettes(vol, avecT) {
  var C = V.composantes(vol, TA), n = C.tailles.length, i, k;
  if (n < 2) return n;
  var na = new Int32Array(XY), nb = new Int32Array(NZ * NY), nt = new Int32Array(NX * NZ), listes = C.tailles.map(function () { return []; });
  var ia = function (q) { return q % XY; }, ib = function (q) { return ((q / NX | 0) % NY) * NZ + (q / XY | 0); }, it = function (q) { return (q / XY | 0) * NX + q % NX; };
  for (i = 0; i < N; i++) if (vol[i]) { listes[C.lab[i] - 1].push(i); na[ia(i)]++; nb[ib(i)]++; nt[it(i)]++; }
  var grand = Math.max.apply(null, C.tailles), reste = n;
  C.tailles.forEach(function (taille, k) {
    if (taille === grand) return;
    var L = listes[k], libre = [[ia, na], [ib, nb]].concat(avecT ? [[it, nt]] : []).every(function (d) {
      var c = new Map(); L.forEach(function (q) { var u = d[0](q); c.set(u, (c.get(u) || 0) + 1); });
      var ok = true; c.forEach(function (v, u) { if (d[1][u] <= v) ok = false; }); return ok;
    });
    if (!libre) return;
    L.forEach(function (q) { vol[q] = 0; na[ia(q)]--; nb[ib(q)]--; nt[it(q)]--; });
    reste--;
  });
  return reste;
}
function adoucir(k, w, h) {
  var m = new Float32Array(w * h);
  for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) if (k[j * w + i]) for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
    var x = i + a, y = j + b;
    if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] += (a ? 1 : 2) * (b ? 1 : 2) / 16;
  }
  return m;
}

/* A(x,y) sur z, B(z,y) sur x, T(x,z) sur y (facultatif) -> volume, en tranches */
function* sculpter(A, B, T, graine, nb, pente) {
  nb = nb || 19; pente = pente || 0.25;
  var rnd = hasard(graine), plein = new Uint8Array(N), vol = new Uint8Array(N), x, y, z, i;
  for (z = 0, i = 0; z < NZ; z++) {
    for (y = 0; y < NY; y++) { var b = B[y * NZ + z]; for (x = 0; x < NX; x++, i++) if (b && A[y * NX + x] && (!T || T[z * NX + x])) plein[i] = 1; }
    if (z % 32 === 31) yield;
  }
  var fa = eclats(A, NX, NY, nb, 8, 118, pente, rnd); yield;
  var fb = eclats(B, NZ, NY, nb - 2, 8, 118, pente, rnd); yield;
  for (y = 0; y < NY; y++) { for (x = 0; x < NX; x++) if (A[y * NX + x]) poser(vol, plein, NZ, XY, x + y * NX, fa(x, y), 1, 3); if (y % 16 === 15) yield; }
  for (y = 0; y < NY; y++) { for (z = 0; z < NZ; z++) if (B[y * NZ + z]) poser(vol, plein, NX, 1, y * NX + z * XY, fb(z, y), 2, 3); if (y % 16 === 15) yield; }
  if (T) {
    var ft = eclats(T, NX, NZ, 15, 8, 86, 0.2, rnd); yield;
    for (z = 0; z < NZ; z++) { for (x = 0; x < NX; x++) if (T[z * NX + x]) poser(vol, plein, NY, NX, x + z * XY, ft(x, z), 3, 3); if (z % 16 === 15) yield; }
  }
  yield* attacher(vol, plein);
  var morceaux = sansMiettes(vol, !!T); yield;
  return { vol: vol, morceaux: morceaux };
}

/* ---------- le catalogue ---------- */
function graineDe(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
/* une orientation de départ brouillée : aucune vue utile à moins de 35° d'une lampe (un des trois axes) */
function depart(id, objets) {
  var rnd = hasard(graineDe(id));
  for (var k = 0; ; k++) {
    var u = rnd(), a = 6.2832 * rnd(), b = 6.2832 * rnd(), r = Math.sqrt(1 - u), s = Math.sqrt(u);
    var q = [r * Math.sin(a), r * Math.cos(a), s * Math.sin(b), s * Math.cos(b)];
    if (k > 300 || objets.every(function (o) { return Math.max.apply(null, tourner(q, o.axe).map(Math.abs)) < 0.82; })) return q.map(function (v) { return Math.round(v * 1e4) / 1e4; });
  }
}
function tourner(q, v) {
  var x = q[0], y = q[1], z = q[2], w = q[3];
  var tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}
var SIL = PH.SILHOUETTES || [];
var origine = { id: 'origine', nom: 'La première', objets: [{ id: 'chat', nom: 'Le chat', axe: [0, 0, -1], haut: [0, 1, 0] }, { id: 'voilier', nom: 'Le voilier', axe: [1, 0, 0], haut: [0, 1, 0] }] };
var liste = [origine].concat(SIL.map(function (s) { return { id: s.id, nom: s.nom, objets: s.objets.map(function (o) { return { id: o.id, nom: o.nom, axe: o.axe, haut: o.haut }; }) }; }));
liste.forEach(function (s) { s.depart = depart(s.id, s.objets); });
var cache = {}, ordre = [];

function* fabriquerPas(id) {
  if (id === 'origine') return V.oeuvre();
  if (cache[id]) return cache[id];
  var s = SIL.filter(function (s) { return s.id === id; })[0]; if (!s) return null;
  var M = {}; s.objets.forEach(function (o) { M[o.plan] = masque(o); }); yield;
  var S = yield* sculpter(M.a, M.b, M.t || null, graineDe(id) + (s.g || 0), s.n, s.p);
  var p = V.projeter(S.vol, 0, TA); yield;
  var doux = { a: adoucir(p.a, NX, NY), b: adoucir(p.b, NZ, NY) }; yield; doux.t = adoucir(p.t, NX, NZ);
  var o = { id: id, vol: S.vol, a: p.a, b: p.b, t: p.t, morceaux: S.morceaux, original: false, taille: TA.slice(), ombres: doux, cible: M };
  cache[id] = o; ordre.push(id); if (ordre.length > 2) delete cache[ordre.shift()];   /* 1,6 Mo par volume : on n'en garde que deux */
  return o;
}
function fabriquer(id) { var g = fabriquerPas(id), r; do r = g.next(); while (!r.done); return r.value; }

/* la silhouette d'un objet, redressée, en image (pour les plaques de la galerie) */
function vignette(id, objet, cote, couleur) {
  var m, t, angle, miroir = 0;
  if (id === 'origine') {
    t = objet === 'chat' ? [V.NX, V.NY] : [V.NZ, V.NY]; m = objet === 'chat' ? V.original.a : V.original.b; angle = 0;
  } else {
    var s = SIL.filter(function (s) { return s.id === id; })[0], o = s.objets.filter(function (o) { return o.id === objet; })[0];
    t = TAILLES[o.plan]; m = masque(o); miroir = o.miroir;
    var h = o.haut; angle = o.plan === 'a' ? Math.atan2(h[0], h[1]) : o.plan === 'b' ? Math.atan2(h[2], h[1]) : Math.atan2(h[0], -h[2]);
  }
  var bas = !(id !== 'origine' && m.length === NX * NZ);   /* a, b : ligne 0 en bas ; t : ligne 0 en haut */
  var x0 = t[0], x1 = 0, y0 = t[1], y1 = 0, i, j;
  for (j = 0; j < t[1]; j++) for (i = 0; i < t[0]; i++) if (m[j * t[0] + i]) { x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); var y = bas ? t[1] - 1 - j : j; y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  var src = document.createElement('canvas'), c = src.getContext('2d'); src.width = x1 - x0; src.height = y1 - y0; c.fillStyle = couleur || '#ffd98a';
  for (j = 0; j < t[1]; j++) for (i = 0; i < t[0]; i++) if (m[j * t[0] + i]) c.fillRect(i - x0, (bas ? t[1] - 1 - j : j) - y0, 1, 1);
  var out = document.createElement('canvas'), d = out.getContext('2d'); out.width = out.height = cote || 96;
  var k = Math.abs(Math.cos(angle)), q = Math.abs(Math.sin(angle)), e = out.width * 0.94 / Math.max(src.width * k + src.height * q, src.width * q + src.height * k);
  if (angle && k > 0.1 && q > 0.1) e = out.width * 0.94 / Math.max(src.width, src.height);   /* penché (la clé) */
  d.translate(out.width / 2, out.height / 2); if (miroir) d.scale(-1, 1); d.rotate(-angle); d.scale(e, e); d.drawImage(src, -src.width / 2, -src.height / 2);
  return out.toDataURL();
}

/* ---------- ce qui est trouvé se garde sur l'appareil ---------- */
var CLE = 'phare.sculptures', garde = {};
try { garde = JSON.parse(localStorage.getItem(CLE)).trouves || {}; } catch (e) { garde = {}; }
function trouves(id) { return new Set(garde[id] || []); }
if (PH.ecouter) PH.ecouter('trouve', function (x) {
  var l = garde[x.sculpture] || (garde[x.sculpture] = []);
  if (l.indexOf(x.objet) >= 0) return;
  l.push(x.objet);
  try { localStorage.setItem(CLE, JSON.stringify({ trouves: garde })); } catch (e) { /* mémoire pleine ou interdite */ }
});

PH.sculptures = { liste: liste, fabriquer: fabriquer, fabriquerPas: fabriquerPas, vignette: vignette, tourner: tourner, taille: TA, courante: 'origine', trouves: trouves };
if (typeof module !== 'undefined' && module.exports && racine === globalThis && typeof document === 'undefined') module.exports = PH.sculptures;
})(typeof window !== 'undefined' ? window : globalThis);
