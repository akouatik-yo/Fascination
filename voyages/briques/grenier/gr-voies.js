/* La Compagnie du Grenier · les voies : du trait tremblé à la belle courbe, le graphe, les pièces spéciales. Sans DOM ni three.
   Lissage : la voie est un fil élastique posé sur le trait. À chaque tour, chaque point vote pour sa place (rester près du trait,
   garder son écart, ne pas tourner plus sec que le rayon permis), puis un système à bande met tout le monde d'accord : O(N) par tour.
   Là où le trait tourne trop sec, le fil s'allonge et la courbe s'ouvre. La courbe finale est une spline cubique C² : courbure continue. */
(function (G) {
'use strict';
const GR = G.GR = G.GR || {}, V = GR.voies = GR.voies || {};
const RMIN = V.RAYON_MIN = 14, PENTE = V.PENTE_MAX = .06, POSE = V.POSE = 1; // POSE : du sol au plan de roulement (haut du rail)
const PAS = 3.5;          // écart des points gardés dans voie.pts (cm)
const GABARIT = V.GABARIT = 8; // dénivelé pour passer dessus/dessous
const hyp = (a, b, c) => c === undefined ? Math.sqrt(a * a + b * b) : Math.sqrt(a * a + b * b + c * c), borne = (v, a, b) => v < a ? a : v > b ? b : v;
const NC = 11;            // x y z tx ty tz nx ny nz courbure devers

/* ───────── la spline C² à bouts donnés et sa table au centimètre ───────── */
function derivees(pts, t0, t1) { // dérivées aux nœuds, paramètre = corde
  const n = pts.length, h = new Float64Array(n), a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), D = [new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n - 1; i++) h[i] = Math.max(1e-6, hyp(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]));
  for (let i = 1; i < n - 1; i++) { a[i] = h[i]; b[i] = 2 * (h[i - 1] + h[i]); c[i] = h[i - 1]; }
  for (let k = 0; k < 3; k++) {
    const d = D[k], r = new Float64Array(n), cp = new Float64Array(n);
    b[0] = 1; c[0] = 0; r[0] = t0 ? t0[k] : 0; b[n - 1] = 1; a[n - 1] = 0; r[n - 1] = t1 ? t1[k] : 0;
    if (!t0) { b[0] = 2; c[0] = 1; r[0] = 3 * (pts[1][k] - pts[0][k]) / h[0]; }
    if (!t1) { b[n - 1] = 2; a[n - 1] = 1; r[n - 1] = 3 * (pts[n - 1][k] - pts[n - 2][k]) / h[n - 2]; }
    for (let i = 1; i < n - 1; i++) r[i] = 3 * (h[i] * (pts[i][k] - pts[i - 1][k]) / h[i - 1] + h[i - 1] * (pts[i + 1][k] - pts[i][k]) / h[i]);
    cp[0] = c[0] / b[0]; d[0] = r[0] / b[0];
    for (let i = 1; i < n; i++) { const m = b[i] - a[i] * cp[i - 1]; cp[i] = c[i] / m; d[i] = (r[i] - a[i] * d[i - 1]) / m; }
    for (let i = n - 2; i >= 0; i--) d[i] -= cp[i] * d[i + 1];
  }
  return { D, h };
}
V.table = function (o) { // o : { pts, td, tf, n?, plat? } → Courbe
  const pts = o.pts, n = pts.length, { D, h } = derivees(pts, o.td, o.tf);
  const SUB = 6, lon = new Float64Array((n - 1) * SUB + 1), q = [0, 0, 0], p = [0, 0, 0];
  const pos = (i, u, r) => { const hh = h[i], u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = 3 * u2 - 2 * u3, d = u3 - u2; for (let k = 0; k < 3; k++) r[k] = a * pts[i][k] + b * hh * D[k][i] + c * pts[i + 1][k] + d * hh * D[k][i + 1]; };
  const vit = (i, u) => { const hh = h[i], u2 = u * u, a = 6 * u2 - 6 * u, b = 3 * u2 - 4 * u + 1, d = 3 * u2 - 2 * u; let s = 0; for (let k = 0; k < 3; k++) { const w = a * (pts[i][k] - pts[i + 1][k]) / hh + b * D[k][i] + d * D[k][i + 1]; s += w * w; } return Math.sqrt(s) * hh; };
  for (let i = 0, k = 0; i < n - 1; i++) for (let j = 0; j < SUB; j++, k++) lon[k + 1] = lon[k] + (vit(i, j / SUB) + 4 * vit(i, (j + .5) / SUB) + vit(i, (j + 1) / SUB)) / (6 * SUB); // Simpson
  const L = lon[lon.length - 1], m = Math.max(2, Math.round(L) + 1), ds = L / (m - 1), T = new Float32Array(m * NC); let k = 0;
  for (let j = 0; j < m; j++) {
    const s = Math.min(L, j * ds); while (k < lon.length - 2 && lon[k + 1] < s) k++;
    const f = lon[k + 1] > lon[k] ? (s - lon[k]) / (lon[k + 1] - lon[k]) : 0, i = Math.floor(k / SUB), u = (k % SUB + borne(f, 0, 1)) / SUB, hh = h[i], e = j * NC;
    pos(i, u, p); let tx, ty, tz, ax, ay, az;
    { const u2 = u * u, a = (6 * u2 - 6 * u) / hh, b = 3 * u2 - 4 * u + 1, d = 3 * u2 - 2 * u, a2 = (12 * u - 6) / (hh * hh), b2 = (6 * u - 4) / hh, d2 = (6 * u - 2) / hh, w = [0, 0, 0], g = [0, 0, 0];
      for (let c = 0; c < 3; c++) { const e0 = pts[i][c] - pts[i + 1][c]; w[c] = a * e0 + b * D[c][i] + d * D[c][i + 1]; g[c] = a2 * e0 + b2 * D[c][i] + d2 * D[c][i + 1]; }
      const v = hyp(w[0], w[1], w[2]) || 1; tx = w[0] / v; ty = w[1] / v; tz = w[2] / v; const v2 = v * v; ax = g[0] / v2; ay = g[1] / v2; az = g[2] / v2; }
    let nx = 0, ny = 1, nz = 0;
    if (o.n) { const A = o.n[i], B = o.n[i + 1]; nx = A[0] + (B[0] - A[0]) * u; ny = A[1] + (B[1] - A[1]) * u; nz = A[2] + (B[2] - A[2]) * u; }
    let d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; d = hyp(nx, ny, nz) || 1; nx /= d; ny /= d; nz /= d;
    // courbure latérale signée : positive vers b = t × n (la droite du sens de marche)
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, kap = ax * bx + ay * by + az * bz;
    T[e] = p[0]; T[e + 1] = p[1]; T[e + 2] = p[2]; T[e + 3] = tx; T[e + 4] = ty; T[e + 5] = tz; T[e + 6] = nx; T[e + 7] = ny; T[e + 8] = nz; T[e + 9] = kap;
  }
  if (!o.n && !o.plat) { // dévers : la voie se penche vers l'intérieur, doucement, et redevient droite aux deux bouts
    const w = 6, R = new Float32Array(m), S = new Float32Array(m + 1); for (let j = 0; j < m; j++) S[j + 1] = S[j] + borne(T[j * NC + 9] * 2.6, -.13, .13);
    for (let j = 0; j < m; j++) { const a = Math.max(0, j - w), b = Math.min(m - 1, j + w); R[j] = (S[b + 1] - S[a]) / (b - a + 1) * borne(Math.min(j, m - 1 - j) * ds / 8, 0, 1); }
    for (let j = 0; j < m; j++) { const e = j * NC, r = R[j], c = Math.cos(r), s = Math.sin(r), tx = T[e + 3], ty = T[e + 4], tz = T[e + 5], nx = T[e + 6], ny = T[e + 7], nz = T[e + 8], bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx; T[e + 6] = nx * c + bx * s; T[e + 7] = ny * c + by * s; T[e + 8] = nz * c + bz * s; T[e + 10] = r; }
  }
  return new Courbe(T, m, L, ds);
};
class Courbe {
  constructor(T, m, L, ds) { this.T = T; this.m = m; this.longueur = L; this.ds = ds; }
  en(s, r) { const T = this.T, f = borne(s / this.ds, 0, this.m - 1), i = Math.min(this.m - 2, f | 0), u = f - i, e = i * NC, g = e + NC, w = 1 - u; r = r || {};
    r.x = T[e] * w + T[g] * u; r.y = T[e + 1] * w + T[g + 1] * u; r.z = T[e + 2] * w + T[g + 2] * u;
    r.tx = T[e + 3] * w + T[g + 3] * u; r.ty = T[e + 4] * w + T[g + 4] * u; r.tz = T[e + 5] * w + T[g + 5] * u;
    r.nx = T[e + 6] * w + T[g + 6] * u; r.ny = T[e + 7] * w + T[g + 7] * u; r.nz = T[e + 8] * w + T[g + 8] * u;
    r.courbure = T[e + 9] * w + T[g + 9] * u; r.devers = T[e + 10] * w + T[g + 10] * u; return r; }
  proche(x, y, z, r) { // le point de la voie le plus proche : { s, d }
    const T = this.T; let mi = 0, md = 1e18; const pas = 4; for (let i = 0; i < this.m; i += pas) { const e = i * NC, a = T[e] - x, b = T[e + 1] - y, c = T[e + 2] - z, d = a * a + b * b + c * c; if (d < md) { md = d; mi = i; } }
    const a = Math.max(0, mi - pas), b = Math.min(this.m - 1, mi + pas); for (let i = a; i <= b; i++) { const e = i * NC, u = T[e] - x, v = T[e + 1] - y, w = T[e + 2] - z, d = u * u + v * v + w * w; if (d < md) { md = d; mi = i; } }
    const e = mi * NC, u = (x - T[e]) * T[e + 3] + (y - T[e + 1]) * T[e + 4] + (z - T[e + 2]) * T[e + 5]; r = r || {}; const s = mi * this.ds + u, q = s - borne(s, 0, this.longueur); r.s = s - q; r.d = Math.sqrt(Math.max(0, md - u * u) + q * q); return r; }
}
V.NC = NC;
const memoire = new WeakMap(); // la table suit l'objet voie ; « voie= » qui change pts la jette
V.courbe = function (M, id) { const v = typeof id === 'object' ? id : M.voies[id]; if (!v) return null; let c = memoire.get(v); if (!c || c.pts !== v.pts) { c = { pts: v.pts, c: V.table(v) }; memoire.set(v, c); } return c.c; };

/* ───────── le fil élastique : système symétrique à bande 3, bouclé ou non ───────── */
function bande(N, ferme, w, we, wb, wj) {
  const A = [0, 1, 2, 3].map(() => new Float64Array(N)); // A[k][i] = (i, i+k)
  const aj = (i, j, v) => { let k = j - i; if (k < 0) k += N; if (k <= 3) A[k][i] += v; };
  for (let i = 0; i < N; i++) A[0][i] += w[i];
  const terme = (co, poids) => { const n = co.length, F = ferme ? N : N - n + 1; for (let i = 0; i < F; i++) for (let a = 0; a < n; a++) for (let b = a; b < n; b++) aj((i + a) % N, (i + b) % N, poids * co[a] * co[b]); };
  terme([-1, 1], we); terme([1, -2, 1], wb); terme([-1, 3, -3, 1], wj);
  const n = ferme ? N - 3 : N, d = new Float64Array(n), L = [null, new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) { let s = A[0][i]; for (let k = 1; k <= 3 && k <= i; k++) s -= L[k][i - k] * L[k][i - k] * d[i - k]; d[i] = s; for (let k = 1; k <= 3 && i + k < n; k++) { let t = A[k][i]; for (let q = 1; q + k <= 3 && q <= i; q++) t -= L[q][i - q] * L[q + k][i - q] * d[i - q]; L[k][i] = t / s; } }
  const res = (b) => { for (let i = 0; i < n; i++) for (let k = 1; k <= 3 && i + k < n; k++) b[i + k] -= L[k][i] * b[i]; for (let i = n - 1; i >= 0; i--) { let s = b[i] / d[i]; for (let k = 1; k <= 3 && i + k < n; k++) s -= L[k][i] * b[i + k]; b[i] = s; } };
  if (!ferme) return b => { res(b); return b; };
  const B = [], X = []; for (let c = 0; c < 3; c++) { const v = new Float64Array(n), j = n + c; for (let k = 1; k <= 3; k++) { const i = j - k; if (i >= 0 && i < n) v[i] += A[k][i]; const q = (j + k) % N; if (q < n) v[q] += A[k][j]; } B.push(v); const x = v.slice(); res(x); X.push(x); }
  const S = [[], [], []]; for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { const i = Math.min(a, c), k = Math.abs(a - c); let s = A[k][n + i]; for (let q = 0; q < n; q++) s -= B[a][q] * X[c][q]; S[a][c] = s; }
  const det = S[0][0] * (S[1][1] * S[2][2] - S[1][2] * S[2][1]) - S[0][1] * (S[1][0] * S[2][2] - S[1][2] * S[2][0]) + S[0][2] * (S[1][0] * S[2][1] - S[1][1] * S[2][0]);
  const I = [[], [], []]; for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { const a1 = (c + 1) % 3, a2 = (c + 2) % 3, c1 = (a + 1) % 3, c2 = (a + 2) % 3; I[a][c] = (S[a1][c1] * S[a2][c2] - S[a1][c2] * S[a2][c1]) / det; }
  return b => { res(b); const g = [0, 1, 2].map(c => { let s = b[n + c]; const Bc = X[c]; return s; }); // b2 - A21 A11^-1 b1
    for (let c = 0; c < 3; c++) { let s = g[c]; for (let q = 0; q < n; q++) s -= B[c][q] * b[q]; g[c] = s; }
    const y = [0, 1, 2].map(a => I[a][0] * g[0] + I[a][1] * g[1] + I[a][2] * g[2]); for (let q = 0; q < n; q++) b[q] -= X[0][q] * y[0] + X[1][q] * y[1] + X[2][q] * y[2]; b[n] = y[0]; b[n + 1] = y[1]; b[n + 2] = y[2]; return b; };
}
/* rééchantillonne une ligne [[x,z,…]] à pas constant ; n pas au moins ; ferme : le dernier point rejoint le premier (non répété) */
function reechantillonner(P, ds, ferme, nMin) {
  const Q = ferme ? P.concat([P[0]]) : P, l = [0]; for (let i = 1; i < Q.length; i++) l.push(l[i - 1] + hyp(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const L = l[l.length - 1], n = Math.max(nMin || 4, Math.round(L / ds)), R = [], m = ferme ? n : n + 1; let k = 0;
  for (let j = 0; j < m; j++) { const s = L * j / n; while (k < l.length - 2 && l[k + 1] < s) k++; const u = l[k + 1] > l[k] ? borne((s - l[k]) / (l[k + 1] - l[k]), 0, 1) : 0, A = Q[k], B = Q[k + 1]; R.push(A.map((v, c) => v + (B[c] - v) * u)); }
  R.longueur = L; return R;
}
/* o : { ferme, a:{x,z,tx,tz}|null, b:{…}|null, dedans(x,z)->[x,z] } ; P : [[x,z]…] ; rend { P, rayon } */
function fil(P, o) { // plusieurs lectures du même geste, de la plus fidèle à la plus lissée : on garde celle qui ressemble le plus au trait
  const base = reechantillonner(P, 1.5, o.ferme, 8), vrai = adoucir(base, 2 , o.ferme), nx = coupesDe(vrai, o.ferme); let mieux = null;
  for (const sig of [0, 5, 9, 15, 24]) { if (sig && base.longueur < sig * 3) break; const F = fil1(sig ? adoucir(base, sig / 1.5, o.ferme) : P, o, o.rapide ? 3 : sig ? 5 : 7); if (!F) continue;
    const X = F.X.map(p => [p[0], p[2]]), e = ecartMoyen(X, vrai) + ecartMoyen(vrai, X) + 5 * Math.max(0, coupesDe(X, false) - nx) + (F.rayon < RMIN * .985 ? 1000 : 0) + sig * .05; if (!mieux || e < mieux.cout) { mieux = F; mieux.cout = e; } if (e < (sig ? 5.5 : 3.2) || o.rapide && sig && mieux.cout < 1000) break; }
  return mieux;
}
function adoucir(P, sig, ferme) { // flou gaussien en trois passes, bouts tenus
  let A = P.map(p => [p[0], p[1]]); const n = A.length, r = Math.max(1, Math.round(sig)); for (let t = 0; t < 3; t++) { const S = [[0, 0]]; const g = i => ferme ? A[((i % n) + n) % n] : i < 0 ? [2 * A[0][0] - A[Math.min(n - 1, -i)][0], 2 * A[0][1] - A[Math.min(n - 1, -i)][1]] : i >= n ? [2 * A[n - 1][0] - A[Math.max(0, 2 * n - 2 - i)][0], 2 * A[n - 1][1] - A[Math.max(0, 2 * n - 2 - i)][1]] : A[i]; for (let i = -r; i < n + r; i++) { const q = g(i), l = S[S.length - 1]; S.push([l[0] + q[0], l[1] + q[1]]); } const B = []; for (let i = 0; i < n; i++) B.push([(S[i + 2 * r + 1][0] - S[i][0]) / (2 * r + 1), (S[i + 2 * r + 1][1] - S[i][1]) / (2 * r + 1)]); A = B; } return A; }
function ecartMoyen(A, B) { let s = 0, n = 0; const pa = Math.max(1, A.length / 60 | 0), pb = Math.max(1, B.length / 160 | 0); for (let i = 0; i < A.length; i += pa) { let m = 1e18; for (let j = 0; j < B.length; j += pb) { const u = A[i][0] - B[j][0], v = A[i][1] - B[j][1], d = u * u + v * v; if (d < m) m = d; } s += m; n++; } return Math.sqrt(s / n); }
function coupesDe(P, ferme) { const pas = Math.max(1, P.length / 90 | 0), Q = []; for (let i = 0; i < P.length; i += pas) Q.push(P[i]); let c = 0; const cr = (a, b, u) => (b[0] - a[0]) * (u[1] - a[1]) - (b[1] - a[1]) * (u[0] - a[0]); for (let i = 1; i < Q.length; i++) for (let j = i + 2; j < Q.length; j++) if (cr(Q[i - 1], Q[i], Q[j - 1]) * cr(Q[i - 1], Q[i], Q[j]) < 0 && cr(Q[j - 1], Q[j], Q[i - 1]) * cr(Q[j - 1], Q[j], Q[i]) < 0) c++; return c; }
const RP = [.3, .62, .9]; // un bout aimanté part tout droit, puis tourne de plus en plus
function fil1(P, o, TOURS) {
  const KM = 1 / (RMIN * 1.16), ferme = o.ferme; let trait = reechantillonner(P, PAS / 2, ferme, 8), ds = PAS, rayon = 0, X = P, mieux = null;
  if (ferme) { let L = trait.longueur, mini = 2 * Math.PI / KM * 1.06; if (L < mini) { const k = mini / L; let cx = 0, cz = 0; for (const p of trait) { cx += p[0]; cz += p[1]; } cx /= trait.length; cz /= trait.length; trait = trait.map(p => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]); } X = trait; }
  for (let tour = 0; tour < TOURS; tour++) {
    let Q = reechantillonner(X, ds, ferme, ferme ? 10 : 5), N = Q.length, x = Float64Array.from(Q, p => p[0]), z = Float64Array.from(Q, p => p[1]);
    const el = hyp(x[1] - x[0], z[1] - z[0]) || ds, rep = new Float64Array(N).fill(el), w = new Float64Array(N), W0 = .02 / (1 + tour * tour * .6), we = 1, wb = 5, wj = .5, PIN = 1e4, NE = ferme ? N : N - 1;
    const poids = new Float64Array(N).fill(1), a = o.a, b = o.b, qx = new Float64Array(N), qz = new Float64Array(N), bx = new Float64Array(N), bz = new Float64Array(N); let res = null, vieux = true;
    const viser = () => { // chaque point vise le trait, à son rang, en glissant un peu
      const n = trait.length, r = ferme ? n / N : (n - 1) / (N - 1), f = 10; for (let i = 0; i < N; i++) { const c = i * r; let mj = Math.round(c), md = 1e18; for (let j = Math.floor(c) - f; j <= c + f; j++) { let k = j; if (ferme) k = (j % n + n) % n; else if (j < 0 || j >= n) continue; const d = (trait[k][0] - x[i]) ** 2 + (trait[k][1] - z[i]) ** 2 + (j - c) ** 2 * .4; if (d < md) { md = d; mj = k; } } mj = ferme ? (mj % n + n) % n : borne(mj, 0, n - 1); qx[i] = trait[mj][0]; qz[i] = trait[mj][1]; if (!ferme && !a && i === 0) { qx[0] = trait[0][0]; qz[0] = trait[0][1]; } if (!ferme && !b && i === N - 1) { qx[i] = trait[n - 1][0]; qz[i] = trait[n - 1][1]; } } };
    for (let it = 0; it < 72; it++) {
      if (it % 15 === 0) viser();
      if (vieux) { for (let i = 0; i < N; i++) { w[i] = W0 * poids[i]; if (a) w[i] *= borne(i * el / 24, .02, 1) ** 2; if (b) w[i] *= borne((N - 1 - i) * el / 24, .02, 1) ** 2; if (a && i < 2 || b && i > N - 3) w[i] = PIN; } res = bande(N, ferme, w, we, wb, wj); vieux = false; }
      if (a) { qx[0] = a.x; qz[0] = a.z; qx[1] = a.x + a.tx * el; qz[1] = a.z + a.tz * el; }
      if (b) { qx[N - 1] = b.x; qz[N - 1] = b.z; qx[N - 2] = b.x - b.tx * el; qz[N - 2] = b.z - b.tz * el; }
      bx.fill(0); bz.fill(0);
      for (let i = 0; i < N; i++) { let tx = qx[i], tz = qz[i]; if (o.dedans && w[i] < PIN) { const d = o.dedans(x[i], z[i]); if (d) { const g = d[2] || 3; tx = qx[i] + (d[0] - x[i]) * g; tz = qz[i] + (d[1] - z[i]) * g; } } bx[i] = w[i] * tx; bz[i] = w[i] * tz; }
      for (let i = 0; i < NE; i++) { const j = (i + 1) % N, dx = x[j] - x[i], dz = z[j] - z[i], k = we * rep[i] / (hyp(dx, dz) || 1e-9); bx[i] -= dx * k; bz[i] -= dz * k; bx[j] += dx * k; bz[j] += dz * k; }
      let pire = 0; const F = ferme ? N : N - 2;
      for (let i = 0; i < F; i++) { const j = (i + 1) % N, k = (i + 2) % N; let cx = x[i] - 2 * x[j] + x[k], cz = z[i] - 2 * z[j] + z[k]; const r = (rep[i] + rep[j]) / 2, m = hyp(cx, cz), M = KM * r * r * (a && i < 3 ? RP[i] : b && i > N - 6 ? RP[N - 3 - i] : 1); if (m > M) { pire = Math.max(pire, m / M); cx *= M / m; cz *= M / m; if (it % 12 === 11 && m > M * 1.04) { for (let q = i - 2; q <= i + 3; q++) { const e = ferme ? (q + N) % N : q; if (e >= 0 && e < NE) rep[e] = Math.min(rep[e] * 1.035, el * 2.2); if (e >= 0 && e < N) poids[e] = Math.max(.05, poids[e] * .8); } vieux = true; } } cx *= wb; cz *= wb; bx[i] += cx; bz[i] += cz; bx[j] -= 2 * cx; bz[j] -= 2 * cz; bx[k] += cx; bz[k] += cz; }
      res(bx); res(bz); let bouge = 0; for (let i = 0; i < N; i++) { bouge = Math.max(bouge, Math.abs(bx[i] - x[i]) + Math.abs(bz[i] - z[i])); x[i] = bx[i]; z[i] = bz[i]; }
      if (it > 24 && bouge < .004 && pire < 1.01) break;
    }
    X = []; for (let i = 0; i < N; i++) X.push([x[i], z[i]]); if (a) X[0] = [a.x, a.z]; if (b) X[N - 1] = [b.x, b.z];
    // jugement sur la vraie courbe
    const F = finir(X, o); rayon = F.rayon; if (!mieux || rayon > mieux.rayon) mieux = { X: F.pts, rayon, long: F.long, td: F.td, tf: F.tf }; if (rayon >= RMIN * 1.004) break; if (tour > 2) trait = X;
  }
  return mieux;
}
function finir(X, o) { // points réguliers + tangentes des bouts ; une boucle est ouverte à son endroit le plus droit
  let R; if (o.ferme) { const n = X.length; let mi = 0, md = 9; for (let i = 0; i < n; i++) { let s = 0; for (let k = -2; k <= 2; k++) { const a = X[(i + k - 1 + n) % n], b = X[(i + k + n) % n], c = X[(i + k + 1 + n) % n]; s += hyp(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]); } if (s < md) { md = s; mi = i; } } R = []; for (let i = 0; i <= n; i++) R.push(X[(mi + i) % n].slice()); }
  else R = X;
  let pts = R.map(p => [p[0], 0, p[1]]), n = pts.length, td = null, tf = null; const uni = (x, z) => { const l = hyp(x, z) || 1; return [x / l, 0, z / l]; };
  if (o.ferme) { const a = pts[n - 2], b = pts[1]; td = tf = uni(b[0] - a[0], b[2] - a[2]); } if (o.a) td = [o.a.tx, 0, o.a.tz]; if (o.b) tf = [o.b.tx, 0, o.b.tz];
  // raccord parfait des points (écarts égaux) puis mesure
  const c = V.table({ pts, td, tf, plat: true }); let k = 0; for (let i = 0; i < c.m; i++) k = Math.max(k, Math.abs(c.T[i * NC + 9])); const g = c.en(0, {}), h = c.en(c.longueur, {});
  return { pts, td: td || [g.tx, 0, g.tz], tf: tf || [h.tx, 0, h.tz], rayon: k > 0 ? 1 / k : 1e9, long: c.longueur };
}

/* ───────── le profil en long : douce pente, collines percées, vallées enjambées ───────── */
function profil(Y, ds, ferme, epingles, pmax, dur) { // Y : hauteurs voulues ; epingles : [{ i, y }]
  const n = Y.length, m = pmax * ds, lis = (A, L) => { const S = new Float64Array(n + 1), R = new Float64Array(n); for (let i = 0; i < n; i++) S[i + 1] = S[i] + A[i]; for (let i = 0; i < n; i++) { let d = L; if (!ferme) d = Math.min(L, i, n - 1 - i); let a = i - d, b = i + d + 1, s; if (a >= 0 && b <= n) s = S[b] - S[a]; else { s = S[Math.min(n, b)] - S[Math.max(0, a)]; if (a < 0) s += S[n] - S[n + a]; if (b > n) s += S[b - n]; } R[i] = s / (2 * d + 1); } return R; };
  const morpho = (A, L, f) => { const R = new Float64Array(n); for (let i = 0; i < n; i++) { let v = A[i], d = ferme ? L : Math.min(L, i, n - 1 - i); for (let k = -d; k <= d; k++) v = f(v, A[ferme ? ((i + k) % n + n) % n : i + k]); R[i] = v; } return R; };
  const demi = Math.min(Math.round(38 / ds), Math.floor(n / 2) - 1); let B = Float64Array.from(Y);
  if (demi > 1 && Math.max(...Y) - Math.min(...Y) > .3) { const O = morpho(morpho(B, demi, Math.min), demi, Math.max); for (let i = 0; i < n; i++) if (B[i] - O[i] > 5) B[i] = O[i]; const C = morpho(morpho(B, demi, Math.max), demi, Math.min); for (let i = 0; i < n; i++) if (C[i] - B[i] > 1.2) B[i] = C[i]; }
  const hull = () => { const u = Float64Array.from(B), l = Float64Array.from(B), t = ferme ? 2 * n : n; for (let i = 1; i < t; i++) { const a = i % n, b = (i - 1) % n; u[a] = Math.max(u[a], u[b] - m); l[a] = Math.min(l[a], l[b] + m); } for (let i = t - 2; i >= 0; i--) { const a = i % n, b = (i + 1) % n; u[a] = Math.max(u[a], u[b] - m); l[a] = Math.min(l[a], l[b] + m); } for (let i = 0; i < n; i++) B[i] = (u[i] + l[i]) / 2; };
  hull();
  if (dur) { const D = Float64Array.from(dur), t = ferme ? 2 * n : n; for (let i = 1; i < t; i++) D[i % n] = Math.max(D[i % n], D[(i - 1) % n] - m); for (let i = t - 2; i >= 0; i--) D[i % n] = Math.max(D[i % n], D[(i + 1) % n] - m); for (let i = 0; i < n; i++) B[i] = Math.max(B[i], D[i]); } // on ne creuse pas un meuble : la rampe part de plus loin
  for (let tour = 0; tour < 3; tour++) { B = lis(B, Math.round(10 / ds)); // vallons arrondis
    for (let i = 0; i < n; i++) { let hi = 1e9, lo = -1e9; for (const e of epingles) { let d = Math.abs(i - e.i); if (ferme) d = Math.min(d, n - d); d = Math.max(0, d - 2); hi = Math.min(hi, e.y + d * m); lo = Math.max(lo, e.y - d * m); } if (lo > hi + .02) return null; B[i] = borne(B[i], Math.min(lo, hi), Math.max(lo, hi)); } }
  B = lis(B, Math.max(1, Math.round(3.5 / ds))); for (const e of epingles) { const k = e.y - B[e.i]; const L = Math.round(8 / ds); for (let q = -L; q <= L; q++) { let i = e.i + q; if (ferme) i = (i + n) % n; if (i >= 0 && i < n) B[i] += k * (1 - Math.abs(q) / (L + 1)); } }
  return B;
}

/* rejoindre une voie : arcs et droite les plus courts entre deux poses (R fixé), pour entrer dans l'axe sans jamais tourner trop sec */
function chemin(a, b, R) { let mieux = null; const P2 = 2 * Math.PI, mod = v => ((v % P2) + P2) % P2; for (const s of [1, -1]) for (const e of [1, -1]) { // s, e : +1 tourne vers (−tz, tx)
    const ax = a.x - a.tz * R * s, az = a.z + a.tx * R * s, bx = b.x - b.tz * R * e, bz = b.z + b.tx * R * e, dx = bx - ax, dz = bz - az, D = hyp(dx, dz), th = Math.atan2(dz, dx); let dir; if (s === e) dir = D < 1e-6 ? Math.atan2(a.tz, a.tx) : th; else { if (D < 2 * R) continue; dir = th + s * Math.asin(2 * R / D); }
    const u = mod(s * (dir - Math.atan2(a.tz, a.tx))), w = mod(e * (Math.atan2(b.tz, b.tx) - dir)), l = s === e ? D : Math.sqrt(D * D - 4 * R * R), u1 = u > P2 - 1e-3 ? 0 : u, w1 = w > P2 - 1e-3 ? 0 : w, L = R * (u1 + w1) + l; if (!mieux || L < mieux.L) mieux = { L, s, e, u: u1, w: w1, l, dir }; }
  if (!mieux) return null; const m = mieux, pts = [[a.x, a.z]]; let x = a.x, z = a.z, t = Math.atan2(a.tz, a.tx); const arc = (g, s) => { const n = Math.ceil(g * R / 2); for (let i = 0; i < n; i++) { const h = g / n; x += 2 * R * Math.sin(h / 2) * Math.cos(t + s * h / 2); z += 2 * R * Math.sin(h / 2) * Math.sin(t + s * h / 2); t += s * h; pts.push([x, z]); } }; arc(m.u, m.s); const n = Math.max(1, Math.ceil(m.l / 2)); for (let i = 0; i < n; i++) { x += Math.cos(t) * m.l / n; z += Math.sin(t) * m.l / n; pts.push([x, z]); } arc(m.w, m.e); m.pts = pts; return m; }
function greffe(Q, g, part) { // on rejoint le trait là où le détour est le plus petit
  const l = [0]; for (let i = 1; i < Q.length; i++) l.push(l[i - 1] + hyp(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const L = l[l.length - 1]; let m = null, mk = 0, mc = 1e9; for (let k = 2; k < Q.length - 3; k += 2) { if (l[k] < 12 || l[k] > Math.max(24, L * part)) continue; const u = Q[k - 2], v = Q[k + 2], h = hyp(v[0] - u[0], v[1] - u[1]) || 1, c = chemin(g, { x: Q[k][0], z: Q[k][1], tx: (v[0] - u[0]) / h, tz: (v[1] - u[1]) / h }, RMIN * 1.2); if (!c) continue; const e = Math.max(0, c.L - l[k]) + l[k] * .12; if (e < mc) { mc = e; m = c; mk = k; } } return m ? m.pts.concat(Q.slice(mk + 1)) : [[g.x, g.z], [g.x + g.tx * 5, g.z + g.tz * 5]].concat(Q.slice(4)); }

/* ───────── tracer ───────── */
const DROLE = {
  meuble: q => 'Il y a un meuble en travers' + (q ? ' (' + q + ')' : '') + '. Il ne bougera pas : contourne-le.',
  place: 'Pas la place ici : il y a un meuble, ou un mur.',
  fond: 'On toucherait le fond de la table : passe plutôt dessus.',
  bois: 'On ne creuse pas dans le bois : passe plutôt dessus, ou surélève l’autre voie.',
  court: 'Trop court, même pour une souris : continue ton trait.',
  serre: 'Ça tourne trop sec : la locomotive se mordrait la queue. Ouvre un peu.',
  raide: q => 'Trop raide : il manque ' + (q >= 100 ? (q / 100).toFixed(1).replace('.', ',') + ' m' : Math.ceil(q / 10) * 10 + ' cm') + ' d’élan. Une hélice ferait l’affaire !',
  dehors: 'Là-bas, c’est le voisin. On reste dans le grenier.',
  aiguille: 'Pas la place pour un aiguillage ici : décale-toi un peu.',
  pieds: 'Cette voie marche sur les pieds de sa voisine. Écarte-la d’un doigt.',
  biais: 'Les deux voies se frôlent sans se croiser franchement : traverse plus droit.',
};
V.phrases = DROLE;
function boutsLibres(M) { const L = []; for (const id in M.voies) { const v = M.voies[id]; if (v.sansAccroche) continue; for (const b of [0, 1]) { const n = b ? v.fin : v.debut, N = n && M.noeuds[n]; if (!N || N.genre === 'butoir' || N.genre === 'joint' && N.voies.length < 2) L.push({ voie: id, bout: b }); } } return L; }
V.boutsLibres = boutsLibres;
V.bout = function (M, voie, bout) { const c = V.courbe(M, voie), p = c.en(bout ? c.longueur : 0, {}); if (bout && M.voies[voie].leve) p.y += M.voies[voie].leve; if (!bout) { p.tx = -p.tx; p.ty = -p.ty; p.tz = -p.tz; } return p; }; // tangente vers l'extérieur
function accroche(M, p, dir, arrive, o) { // cherche où s'aimanter ; dir : direction du trait en s'éloignant de ce bout
  const ab = o.aimant || 6, af = o.aimantFlanc || 4; let m = null;
  for (const b of boutsLibres(M)) { if (o.sauf && o.sauf === b.voie + b.bout) continue; const q = V.bout(M, b.voie, b.bout), d = hyp(q.x - p.x, q.z - p.z); if (d < ab && Math.abs(q.y - p.y) < 12 && q.tx * dir[0] + q.tz * dir[1] > -.5 && (!m || d < m.d)) m = { genre: 'bout', voie: b.voie, bout: b.bout, d, x: q.x, y: q.y, z: q.z, tx: q.tx, ty: q.ty, tz: q.tz, k: q.courbure }; }
  if (m) return m;
  for (const id in M.voies) { const v = M.voies[id]; if (v.sansAccroche || v.n || v.genre === 'canon') continue; const c = V.courbe(M, id), q = c.proche(p.x, p.y, p.z), g = c.en(q.s, {}), d = hyp(g.x - p.x, g.z - p.z); if (d > af || Math.abs(g.y - p.y) > 12 || m && m.d <= d) continue; m = { genre: 'flanc', voie: id, s: q.s, d }; }
  if (!m) return null; const s0 = m.s, premiere = flanc(M, m, s0, dir, 1, 1.25); if (premiere.refus) return premiere; premiere.autres = [flanc(M, m, s0, dir, 1, 2), flanc(M, m, s0, dir, -1, 1.25), flanc(M, m, s0, dir, 1, .5)].filter(q => !q.refus); return premiere;
}
function flanc(M, m0, s0, dir, k, elan) { // quitter une voie par le côté : dans le sens du trait (k = 1) ou à contresens, plus ou moins tôt
  const m = { genre: 'flanc', voie: m0.voie, s: s0, d: m0.d };
  const c = V.courbe(M, m.voie); let g = c.en(m.s, {}), ps = g.tx * dir[0] + g.tz * dir[1], sig = (ps >= 0 ? 1 : -1) * k, phi = Math.acos(borne(ps * sig, -.6, 1)); // on part plus tôt le long de la voie, pour s'écarter en douceur
  if (c.longueur < 12) return { refus: DROLE.aiguille };
  m.s = borne(m.s - sig * Math.min(40, RMIN * elan * Math.tan(phi / 2)), 6, c.longueur - 6); g = c.en(m.s, {}); m.sens = sig; m.x = g.x; m.y = g.y; m.z = g.z; m.tx = g.tx * sig; m.ty = g.ty * sig; m.tz = g.tz * sig; return m;
}
V.tracer = function (M, trait, o) {
  o = o || {}; const non = (raison, plus) => Object.assign({ ok: false, pts: [], s: 0, morceaux: [], rayonMin: 0, penteMax: 0, accroches: { debut: null, fin: null }, raison }, plus);
  let T = trait.filter(p => p && isFinite(p.x + p.z)), i; if (T.length < 2) return non(DROLE.court);
  let P = [[T[0].x, T[0].z, T[0].y]]; const sup = [T[0].support]; for (const p of T) { const q = P[P.length - 1]; if (hyp(p.x - q[0], p.z - q[1]) > .4) { P.push([p.x, p.z, p.y]); sup.push(p.support); } }
  let L = 0; for (i = 1; i < P.length; i++) L += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (L < 8 || P.length < 3) return non(DROLE.court);
  const dirDe = (d) => { let k = d > 0 ? 0 : P.length - 1, a = P[k], j = k, l = 0; while (j + d >= 0 && j + d < P.length && l < 12) { l += hyp(P[j + d][0] - P[j][0], P[j + d][1] - P[j][1]); j += d; } const x = P[j][0] - a[0], z = P[j][1] - a[1], h = hyp(x, z) || 1; return [x / h, z / h]; };
  // accroches
  let A = null, B = null, ferme = false; const pt = k => ({ x: P[k][0], z: P[k][1], y: P[k][2] });
  if (o.debut !== false) A = accroche(M, pt(0), dirDe(1), false, o); if (o.fin !== false) B = accroche(M, pt(P.length - 1), dirDe(-1), true, Object.assign({}, o, { sauf: A && A.genre === 'bout' ? A.voie + A.bout : null }));
  if (A && A.refus || B && B.refus) return non((A && A.refus) || B.refus);
  // boucle fermée : les deux bouts du trait se retrouvent
  if (!A && !B && L > 45 && o.ferme !== false) { const m = P.length, k = Math.max(2, Math.floor(m * .18)); let md = 1e9, mi = 0, mj = 0; for (let a = 0; a < k; a++) for (let b = m - k; b < m; b++) { const d = hyp(P[a][0] - P[b][0], P[a][1] - P[b][1]) + (a + m - 1 - b) * .02; if (d < md) { md = d; mi = a; mj = b; } }
    if (md < borne(L * .09, 6, 18) || o.ferme) { const u = P[mi + 1], v = P[mj - 1], t1 = [u[0] - P[mi][0], u[1] - P[mi][1]], t2 = [P[mj][0] - v[0], P[mj][1] - v[1]]; if (o.ferme || mj - mi > 4) { ferme = true; P = P.slice(mi, mj + 1); sup.splice(0, sup.length, ...sup.slice(mi, mj + 1)); } } }
  const fin2 = g => g && { x: g.x, z: g.z, tx: g.tx / (hyp(g.tx, g.tz) || 1), tz: g.tz / (hyp(g.tx, g.tz) || 1) };
  // rester sur la table si le trait y est resté
  const seul = sup.every(s => s && s === sup[0]) && M.supports[sup[0]] || null; let dedans = null;
  if (seul && o.libre !== true) { const S = seul, c = Math.cos(S.ry || 0), s = Math.sin(S.ry || 0), mg = 4; dedans = (x, z) => { const dx = x - S.x, dz = z - S.z, u = c * dx - s * dz, w = s * dx + c * dz, U = borne(u, -S.l / 2 + mg, S.l / 2 - mg), W = borne(w, -S.p / 2 + mg, S.p / 2 - mg); return U === u && W === w ? null : [S.x + c * U + s * W, S.z - s * U + c * W]; }; }
  // les petits obstacles (pieds de table, livres) se contournent : la courbe est poussée du côté où elle déborde déjà
  if (seul && seul.envers) return non('Pour rouler au plafond, pends une voie sous une poutre.');
  if (o.traverse !== true && GR.PIECE && GR.PIECE.solides) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); y0 = Math.min(y0, p[2]); y1 = Math.max(y1, p[2]); } const G0 = 5, S = GR.PIECE.solides.filter(d => !d.trou && !d.mou && d.x1 - d.x0 < 40 && d.z1 - d.z0 < 40 && d.x1 > x0 - 9 && d.x0 < x1 + 9 && d.z1 > z0 - 9 && d.z0 < z1 + 9 && d.y1 > y0 + 1.6 && d.y0 < y1 + 7);
    if (S.length) { const bord = dedans; dedans = (x, z) => { const r = bord && bord(x, z); for (const d of S) if (x > d.x0 - G0 && x < d.x1 + G0 && z > d.z0 - G0 && z < d.z1 + G0) { const a = x - d.x0 + G0, b = d.x1 + G0 - x, c = z - d.z0 + G0, e = d.z1 + G0 - z, m = Math.min(a, b, c, e); return m === a ? [x - a - .6, z, 22] : m === b ? [x + b + .6, z, 22] : m === c ? [x, z - c - .6, 22] : [x, z + e + .6, 22]; } return r || null; }; } }
  const Q0 = P.map(p => [p[0], p[1]]), doux = A || B ? adoucir(reechantillonner(Q0, 1.5, false, 8), Math.min(4, L / 12), false) : Q0;
  let F = null, mc = 1e9; const va = [A].concat(A && A.autres || []), vb = [B].concat(B && B.autres || []), essais = []; for (let i = 0; i < va.length; i++) for (let j = 0; j < vb.length; j++) essais.push([i + j, va[i], vb[j]]); essais.sort((x, y) => x[0] - y[0]); if (o.rapide) essais.length = Math.min(2, essais.length);
  for (const [rang, a1, b1] of essais) { const a = fin2(a1), b0 = fin2(b1), b = b0 && { x: b0.x, z: b0.z, tx: -b0.tx, tz: -b0.tz }; let Q = doux; if (a) Q = greffe(Q, a, b ? .5 : .85); if (b) Q = greffe(Q.slice().reverse(), b0, a ? .7 : .85).reverse(); if (a && b) { const d = chemin(a, b, RMIN * 1.16); if (d && d.L < L * 1.1 && ecartMoyen(d.pts, Q0) < ecartMoyen(Q, Q0) + 3) Q = d.pts; } const f = fil(Q, { ferme, a, b, dedans, rapide: o.rapide || rang > 0 }); if (!f) continue; const cout = (f.rayon < RMIN * .985 ? 1e3 - f.rayon * 10 : 0) + f.cout % 1000 + ecartMoyen(f.X.map(p => [p[0], p[2]]), Q0) + Math.max(0, f.long / (L + 20) - 1) * 40 + rang * .7; if (cout < mc) { mc = cout; F = f; A = a1; B = b1; } if (mc < 9 || rang > 2 && mc < 60) break; }
  // le lasso : le trait vient toucher son propre dos, une aiguille naît là
  let soi = null; if (F && F.rayon > RMIN * .985 && !ferme && !B && o.lasso !== false) { const C = V.table({ pts: F.X, td: F.td, tf: F.tf, plat: true }), q = C.en(C.longueur, {}); let ms = -1, md = 6.5; for (let s = 8; s < C.longueur - 80; s += 1) { const e = C.en(s, {}), d = hyp(e.x - q.x, e.z - q.z); if (d < md) { md = d; ms = s; } }
    if (ms > 0) { let best = null; const dir = [-q.tx, -q.tz]; for (const k of [1, -1]) for (const el of [1.25, 2, .6]) { const g0 = C.en(ms, {}), sig = (g0.tx * dir[0] + g0.tz * dir[1] >= 0 ? 1 : -1) * k, phi = Math.acos(borne((g0.tx * dir[0] + g0.tz * dir[1]) * sig, -.6, 1)), s1 = borne(ms - sig * Math.min(40, RMIN * el * Math.tan(phi / 2)), 7, C.longueur - 70), g = C.en(s1, {}); for (const re of [30, 48, 66]) { const sm = C.longueur - re; if (sm < s1 + 24) continue; const a = C.en(sm, {}), b = { x: g.x, z: g.z, tx: -g.tx * sig, tz: -g.tz * sig }, d = chemin(a, b, RMIN * 1.16); if (!d) continue; const f = fil1(d.pts, { ferme: false, a, b }, 4); if (!f || f.rayon < RMIN) continue; const cout = f.long - re + re * .1 + (k < 0 ? 4 : 0); if (!best || cout < best.cout) best = { cout, f, sm, s1, sig, g }; } }
      if (best && best.cout < 45) { const X = []; for (const p of F.X) { const u = C.proche(p[0], 0, p[2]); if (X.length === F.X.indexOf(p) && plusLoin(C, p, X.length ? X[X.length - 1][3] : 0) < best.sm - 1.5) X.push([p[0], 0, p[2], plusLoin(C, p, X.length ? X[X.length - 1][3] : 0)]); void u; } const N = X.map(p => [p[0], 0, p[2]]).concat(best.f.X), t = V.table({ pts: N, td: F.td, tf: best.f.tf, plat: true }); let k = 0; for (let i = 0; i < t.m; i++) k = Math.max(k, Math.abs(t.T[i * NC + 9])); if (1 / k > RMIN * .985) { F = { X: N, td: F.td, tf: best.f.tf, rayon: 1 / k }; soi = { genre: 'flanc', voie: 'soi', s: best.s1, sens: best.sig, x: best.g.x, z: best.g.z, tx: best.g.tx * best.sig, ty: 0, tz: best.g.tz * best.sig }; } } } }
  if (!F || F.rayon < RMIN * .985) return non(DROLE.serre, { rayonMin: F ? F.rayon : 0 });
  let pts = F.X; const n = pts.length; for (const p of pts) if (!GR.dansSupport(M.supports.sol || { x: 0, z: 0, l: 1e6, p: 1e6 }, p[0], p[2], 3)) return non(DROLE.dehors);
  // hauteurs : chaque point prend le support du trait le plus proche
  const c0 = V.table({ pts, td: F.td, tf: F.tf, plat: true }), dsv = 2, nv = Math.max(4, Math.round(c0.longueur / dsv)), Y = new Float64Array(ferme ? nv : nv + 1), e = {}; let dern = 0;
  const dur = new Float64Array(Y.length).fill(-1e9), cote = [], TT = P; for (i = 0; i < Y.length; i++) { c0.en(i * c0.longueur / nv, e); let md = 1e18, mk = dern; const w = ferme ? P.length : 40; for (let k = 0; k < TT.length; k++) { const d = (TT[k][0] - e.x) ** 2 + (TT[k][1] - e.z) ** 2 + (k / TT.length - i / Y.length) ** 2 * 900; if (d < md) { md = d; mk = k; } } dern = mk; const sid = sup[mk]; let S = sid && M.supports[sid]; if (S && !GR.dansSupport(S, e.x, e.z)) { const S2 = GR.supportSous(M, e.x, S.y + 1, e.z); cote.push(S2 ? S2.id : null); Y[i] = S.y + POSE; } else { if (S) { const S2 = GR.supportSous(M, e.x, S.y, e.z, 2.5); if (S2 && S2.y > S.y) S = S2; } cote.push(sid || null); Y[i] = (S ? S.relief ? GR.hauteurSol(M, S.id, e.x, e.z) : S.y : TT[mk][2]) + POSE; if (S && !S.relief) dur[i] = Y[i]; } }
  if (ferme && Y.length > 3) { /* la couture suit d'elle-même : profil bouclé */ }
  const dsr = c0.longueur / nv, ep = []; if (A) ep.push({ i: 0, y: A.y }); if (B) ep.push({ i: Y.length - 1, y: B.y });
  // croisements avec l'existant
  if (soi) { const i = Math.round(soi.s / dsr); ep.push({ i, y: Y[i] }, { i: Y.length - 1, y: Y[i] }); soi.y = Y[i]; }
  const X = croisements(M, c0, Y, dsr, soi ? Object.assign({ soi: soi.s }, o) : o, A, B), croix = []; for (const x of X) { if (x.niveau) { if (x.angle < .35) { if (x.bout) continue; return non(DROLE.biais); } ep.push({ i: Math.min(Y.length - 1, Math.round(x.s / dsr)), y: x.y }); croix.push(x); } else if (x.force !== undefined && x.sous && seul && x.force < seul.y + POSE - (seul.relief ? -seul.relief.min - .6 : .4)) return non(seul && seul.relief ? DROLE.fond : DROLE.bois); else if (x.force !== undefined) ep.push({ i: Math.round(x.s / dsr), y: x.force }); }
  const pm = o.pente || (o.style === 'cremaillere' ? .28 : PENTE), H = profil(Y, dsr, ferme, ep, pm * .93, sup.some(q => q !== sup[0]) ? dur : null);
  if (!H) { let man = 0; for (const u of ep) for (const w of ep) man = Math.max(man, Math.abs(u.y - w.y) / pm - Math.abs(u.i - w.i) * dsr); return non(DROLE.raide(Math.max(10, man)), { suggestion: 'helice' }); }
  // supports trop différents pour la longueur : la pente a mangé le dénivelé, les bouts flottent
  if (!ferme) { const d0 = A ? 0 : H[0] - Y[0], d1 = B ? 0 : H[Y.length - 1] - Y[Y.length - 1], m = Math.max(Math.abs(d0), Math.abs(d1)); if (m > 2.5) return non(DROLE.raide((Math.abs(d0) + Math.abs(d1)) / pm), { suggestion: Math.abs(Y[0] - Y[Y.length - 1]) > 30 ? 'helice' : 'rampe' }); }
  const l = []; let ac = 0; for (i = 0; i < n; i++) { if (i) { const q = c0.proche(pts[i][0], 0, pts[i][2]); ac = i === n - 1 ? c0.longueur : Math.max(ac, plusLoin(c0, pts[i], ac)); } l.push(ac); }
  const hy = s => { const f = s / dsr, k = Math.floor(f), u = f - k, g = j => ferme ? H[((j % nv) + nv) % nv] : H[borne(j, 0, nv)]; return g(k) * (1 - u) + g(k + 1) * u; };
  pts = pts.map((p, j) => [arr(p[0]), arr(hy(l[j])), arr(p[2])]); if (A) pts[0] = [A.x, A.y, A.z]; if (B) pts[n - 1] = [B.x, B.y, B.z]; if (soi) pts[n - 1] = [soi.x, soi.y, soi.z]; if (ferme) pts[n - 1] = pts[0].slice();
  const pen = (s, t, g, k) => { let ty = g ? g.ty * k : (hy(Math.min(c0.longueur, s + 2)) - hy(Math.max(0, s - 2))) / (Math.min(c0.longueur, s + 2) - Math.max(0, s - 2)); if (ferme) ty = (hy(2) - hy(-2)) / 4; ty = borne(ty, -.95, .95); const h = Math.sqrt(1 - ty * ty); return [t[0] * h, ty, t[2] * h]; };
  const R = { ok: true, genre: 'libre', pts, td: pen(0, F.td, A, 1), tf: pen(c0.longueur, F.tf, B, -1), s: 0, ferme, support: sup[0] || null, morceaux: [], rayonMin: F.rayon, penteMax: 0, accroches: { debut: nu(A), fin: nu(B || soi) }, croisements: croix, raison: '' };
  const c = V.table(R); R.s = c.longueur; let kM = 0, pM = 0; for (i = 0; i < c.m; i++) { kM = Math.max(kM, Math.abs(c.T[i * NC + 9])); pM = Math.max(pM, Math.abs(c.T[i * NC + 4])); } R.rayonMin = Math.min(1 / Math.max(kM, 1e-9), 1e6); R.penteMax = pM;
  if (!o.colle && V.pieds(M, c, A, B)) return non(DROLE.pieds);
  const ob = o.traverse ? null : V.obstacle(c); if (ob) return non(DROLE.meuble(ob.qui), { obstacle: ob }); R.morceaux = V.morceaux(M, R); return R;
};
/* un meuble en travers ? (le gabarit d'un wagon, tous les 4 cm) */
V.obstacle = function (c, marge) { const P = GR.PIECE; if (!P || !P.libre) return null; const e = {}; const m = marge || 0, b = (p, n, r) => { const a = Math.min(n * .6, n * 6), z = Math.max(n * .6, n * 6), w = r * (1 - Math.abs(n)); return [p + a - w, p + z + w]; }; for (let s = 0; s <= c.longueur; s += 4) { c.en(s, e); const X = b(e.x, e.nx, 1.9 + m), Y = b(e.y, e.ny, 1.9), Z = b(e.z, e.nz, 1.9 + m), d = P.libre(X[0], X[1], Y[0], Y[1], Z[0], Z[1]); if (d && !d.mou) return { qui: d.qui, x: e.x, y: e.y, z: e.z }; } return null; };
const nu = g => { if (!g) return null; const r = Object.assign({}, g); delete r.autres; return r; };
const arr = v => Math.round(v * 1e4) / 1e4;
function plusLoin(c, p, s0) { let ms = s0, md = 1e18; const a = Math.floor(s0 / c.ds), b = Math.min(c.m - 1, a + 14); for (let i = a; i <= b; i++) { const e = i * NC, u = c.T[e] - p[0], w = c.T[e + 2] - p[2], d = u * u + w * w; if (d < md) { md = d; ms = i * c.ds + (p[0] - c.T[e]) * c.T[e + 3] + (p[2] - c.T[e + 2]) * c.T[e + 5]; } } return ms; }
/* où la nouvelle courbe coupe-t-elle les anciennes, et elle-même ? */
function croisements(M, c, Y, dsr, o, A, B) {
  const R = [], pas = 3, n = Math.floor((c.m - 1) / pas), P = []; for (let i = 0; i <= n; i++) { const k = Math.min(c.m - 1, i * pas), e = k * NC; P.push([c.T[e], c.T[e + 2], k * c.ds]); } { const e = (c.m - 1) * NC; if (P[P.length - 1][2] < c.longueur - .01) P.push([c.T[e], c.T[e + 2], c.longueur]); }
  const coupe = (a, b, u, v) => { const d1x = b[0] - a[0], d1z = b[1] - a[1], d2x = v[0] - u[0], d2z = v[1] - u[1], det = d1x * d2z - d1z * d2x; if (Math.abs(det) < 1e-6) return null; const ex = u[0] - a[0], ez = u[1] - a[1], p = (ex * d2z - ez * d2x) / det, q = (ex * d1z - ez * d1x) / det; return p >= 0 && p < 1 && q >= 0 && q < 1 ? { p, q, angle: Math.asin(Math.min(1, Math.abs(det) / (hyp(d1x, d1z) * hyp(d2x, d2z)))) } : null; };
  const ys = s => Y[Math.min(Y.length - 1, Math.round(s / dsr))];
  for (const id in M.voies) { const v = M.voies[id], q = V.courbe(M, id), Q = []; for (let k = 0; ; k += pas) { const kk = Math.min(q.m - 1, k), e = kk * NC; Q.push([q.T[e], q.T[e + 2], kk * q.ds, q.T[e + 1]]); if (kk === q.m - 1) break; }
    for (let j = 1; j < Q.length; j++) for (let i = 1; i < P.length; i++) { if (Math.abs(P[i][0] - Q[j][0]) > 7 || Math.abs(P[i][1] - Q[j][1]) > 7) continue; const x = coupe(P[i - 1], P[i], Q[j - 1], Q[j]); if (!x) continue;
      const s = P[i - 1][2] + (P[i][2] - P[i - 1][2]) * x.p, sq = Q[j - 1][2] + (Q[j][2] - Q[j - 1][2]) * x.q, y = q.en(sq, {}).y, d = ys(s) - y;
      const bout = A && A.voie === id && s < 14 || B && B.voie === id && s > c.longueur - 14; if (bout) continue;
      if (o.passage === 'dessus' && d < GABARIT) { R.push({ s, voie: id, sv: sq, force: y + GABARIT + .5 }); continue; } if (o.passage === 'dessous' && d > -GABARIT) { R.push({ s, voie: id, sv: sq, force: y - GABARIT - .5, sous: true }); continue; }
      if (Math.abs(d) >= GABARIT) continue; R.push({ s, voie: id, sv: sq, y, angle: x.angle, niveau: true, bout: !!(A && A.voie === id && s < 50 || B && B.voie === id && s > c.longueur - 50) }); } }
  for (let i = 1; i < P.length; i++) for (let j = i + 4; j < P.length; j++) { if (Math.abs(P[i][0] - P[j][0]) > 7 || Math.abs(P[i][1] - P[j][1]) > 7) continue; const x = coupe(P[i - 1], P[i], P[j - 1], P[j]); if (!x) continue; const s = P[i - 1][2] + (P[i][2] - P[i - 1][2]) * x.p, t = P[j - 1][2] + (P[j][2] - P[j - 1][2]) * x.q; if (s < .5 && t > c.longueur - .5 || o.soi !== undefined && t > c.longueur - 50 && Math.abs(s - o.soi) < 50 && x.angle < .6) continue; const ya = ys(s), yb = ys(t);
      if (o.passage === 'dessus') { R.push({ s, soi: true, force: ya }); R.push({ s: t, soi: true, force: ya + GABARIT + .5 }); } else if (Math.abs(ya - yb) < GABARIT) { const y = (ya + yb) / 2; R.push({ s, sv: t, voie: null, soi: true, y, angle: x.angle, niveau: true }); R.push({ s: t, sv: s, voie: null, soi: true, double: true, y, angle: x.angle, niveau: true }); } }
  return R;
}
/* longue marche côte à côte à moins de 4,4 cm : refus */
V.pieds = function (M, c, A, B) { for (const id in M.voies) { const q = V.courbe(M, id), r = {}, e = {}, f = {}; let l = 0; for (let s = 0; s < c.longueur; s += 4) { c.en(s, e); q.proche(e.x, e.y, e.z, r); q.en(r.s, f); if (r.d < 4.4 && Math.abs(e.tx * f.tx + e.tz * f.tz) > .85) { l += 4; const pres = A && A.voie === id && s < 40 || B && B.voie === id && s > c.longueur - 40; if (l > (pres ? 60 : 26)) return true; } else l = 0; } } return false; };
V.morceaux = function (M, v) { // sol | remblai | tranchee | pont | tunnel
  if (v.genre === 'canon') return [{ genre: 'sol', de: 0, a: v.cache || 14 }]; if (v.genre === 'plafond') return [{ genre: 'sol', de: 0, a: V.courbe(M, v).longueur }]; if (v.saut && v.saut.suspendu) return [{ genre: 'sol', de: 0, a: v.saut.de }]; if (v.genre === 'vol' && v.saut) return [{ genre: 'pont', de: v.saut.a, a: V.courbe(M, v).longueur }];
  const c = v.T ? v : V.table(v), R = [], e = {}, S = v.support; let g0 = null, a = 0; const pas = 2, n = Math.max(1, Math.round(c.longueur / pas)), L = [];
  for (let i = 0; i <= n; i++) { c.en(i * c.longueur / n, e); let h; const st = S && M.supports[S], sous = GR.supportSous(M, e.x, e.y, e.z, 8); let id = st && GR.dansSupport(st, e.x, e.z) && Math.abs(st.y - e.y) < 60 && (!sous || sous.y <= st.y + .1) ? S : sous && sous.id; h = id ? GR.hauteurSol(M, id, e.x, e.z) : -1e3; const d = e.y - POSE - h, eau = id && M._relief && M._relief.eau ? M._relief.eau(id, e.x, e.z) : null; L.push(eau !== null && eau < e.y ? 'pont' : d > 3 ? 'pont' : d > .5 ? 'remblai' : d > -.5 ? 'sol' : d > -6 ? 'tranchee' : 'tunnel'); }
  for (let i = 1; i < L.length - 1; i++) if (L[i] !== L[i - 1] && L[i] !== L[i + 1]) L[i] = L[i - 1];
  for (let i = 0; i <= n; i++) if (L[i] !== g0) { if (g0) R.push({ genre: g0, de: a, a: i * c.longueur / n }); g0 = L[i]; a = i * c.longueur / n; } R.push({ genre: g0, de: a, a: c.longueur }); return R; };

/* ───────── le graphe : nœuds, coupes, poses et retraits ───────── */
const faire = (M, op) => { op.brut = true; const r = M.faire(op); if (!r.ok) throw new Error(r.raison); return r; };
function attacher(M, id, bout, noeud) { faire(M, { op: 'voie=', id, champs: bout ? { fin: noeud } : { debut: noeud } }); }
V.couper = function (M, id, s) { // rend { a, b } : deux voies de même courbe exacte
  const v = M.voies[id], c = V.courbe(M, id), P = v.pts, e = c.en(s, {}), l = [0]; let ac = 0; for (let i = 1; i < P.length; i++) { ac = i === P.length - 1 ? c.longueur : Math.max(ac, projeter(c, P[i], ac)); l.push(ac); }
  let k = 0; while (k < l.length - 1 && l[k] <= s) k++; // premier point au-delà
  const pc = [e.x, e.y, e.z], tc = [e.tx, e.ty, e.tz], nc = [e.nx, e.ny, e.nz], g = P.slice(0, k), d = P.slice(k), ng = v.n && v.n.slice(0, k), nd = v.n && v.n.slice(k);
  if (g.length > 1 && s - l[k - 1] < 1.2) { g.pop(); ng && ng.pop(); } if (d.length > 1 && l[k] - s < 1.2) { d.shift(); nd && nd.shift(); }
  g.push(pc); d.unshift(pc.slice()); if (ng) { ng.push(nc); nd.unshift(nc.slice()); }
  const base = {}; for (const q in v) if (!['id', 'pts', 'n', 'td', 'tf', 'debut', 'fin', 'morceaux', 'ferme', 'saut', 'elan', 'leve'].includes(q)) base[q] = GR.copie(v[q]);
  const A = Object.assign(GR.copie(base), { id: M.neuf('voie'), pts: g, td: v.td, tf: tc, debut: v.debut || null, fin: null }), B = Object.assign(GR.copie(base), { id: M.neuf('voie'), pts: d, td: tc.slice(), tf: v.tf, debut: null, fin: v.fin || null }); if (ng) { A.n = ng; B.n = nd; }
  A.morceaux = V.morceaux(M, A); B.morceaux = V.morceaux(M, B);
  faire(M, { op: 'voie-', id }); faire(M, { op: 'voie+', voie: A, issue: id }); faire(M, { op: 'voie+', voie: B, issue: id });
  for (const n of Object.values(M.noeuds)) if (n.voies.some(q => q.id === id)) faire(M, { op: 'noeud=', id: n.id, champs: { voies: n.voies.map(q => q.id !== id ? q : q.s !== undefined ? q.s < s ? { id: A.id, s: q.s } : { id: B.id, s: q.s - s } : { id: q.bout ? B.id : A.id, bout: q.bout }) } });
  for (const ob of Object.values(M.objets)) if (ob.voie === id) faire(M, { op: 'objet=', id: ob.id, champs: ob.s < s ? { voie: A.id } : { voie: B.id, s: ob.s - s } });
  return { a: A.id, b: B.id };
};
function projeter(c, p, s0) { let ms = s0, md = 1e18; const a = Math.floor(s0 / c.ds), b = Math.min(c.m - 1, a + 30); for (let i = a; i <= b; i++) { const e = i * NC, u = c.T[e] - p[0], v = c.T[e + 1] - p[1], w = c.T[e + 2] - p[2], d = u * u + v * v + w * w; if (d < md) { md = d; ms = i * c.ds - (u * c.T[e + 3] + v * c.T[e + 4] + w * c.T[e + 5]); } } return ms; }
/* joindre des bouts : le tronc d'abord, puis les branches (toutes du même côté) */
function joindre(M, L, pos) { return faire(M, { op: 'noeud+', noeud: { id: M.neuf('noeud'), genre: L.length > 2 ? 'aiguille' : 'joint', position: pos, voies: L, etat: 1 } }).id; }
function brancher(M, acc, neuve, bout, decal) { // raccorde un bout de la voie neuve à l'accroche ; decal : { voie: [morceaux…] } après coupes
  if (acc.genre === 'bout') { let id = acc.voie, b = acc.bout; const r = decal[id]; if (r) id = b ? r[r.length - 1].id : r[0].id; const w = M.voies[id], an = b ? w.fin : w.debut; if (an && M.noeuds[an]) faire(M, { op: 'noeud-', id: an }); const n = joindre(M, [{ id, bout: b }, { id: neuve, bout }], [acc.x, acc.y, acc.z]); attacher(M, id, b, n); attacher(M, neuve, bout, n); return n; }
  let id = acc.voie, s = acc.s; const r = decal[id]; if (r) for (const q of r) if (s >= q.de - .01 && s <= q.a + .01) { id = q.id; s -= q.de; break; }
  const c = V.courbe(M, id); if (s < 4 || s > c.longueur - 4) throw new Error(DROLE.aiguille);
  const lon = c.longueur, k = V.couper(M, id, s), R = decal[acc.voie] = r || [{ id, de: 0, a: lon }], i = R.findIndex(q => q.id === id), de = R[i].de; R.splice(i, 1, { id: k.a, de, a: de + s }, { id: k.b, de: de + s, a: de + lon }); if (neuve === id) neuve = bout ? k.b : k.a;
  const tronc = acc.sens > 0 ? { id: k.a, bout: 1 } : { id: k.b, bout: 0 }, suite = acc.sens > 0 ? { id: k.b, bout: 0 } : { id: k.a, bout: 1 }, n = joindre(M, [tronc, suite, { id: neuve, bout }], [acc.x, acc.y, acc.z]);
  attacher(M, tronc.id, tronc.bout, n); attacher(M, suite.id, suite.bout, n); attacher(M, neuve, bout, n); return n;
}
V.deplier = function (M, op) { // appelée par M.faire pour les commandes riches « voie+ » et « voie- »
  try {
    if (op.op === 'voie-') { if (!M.voies[op.id]) return { ok: false, id: null, raison: 'Cette voie n’est plus là.' }; retirer(M, op.id); return { ops: [], id: op.id }; }
    let t = op.trace || op.piece; if (!t) { const v = op.voie || op; if (v.sur || !v.pts && V.pieces[v.genre]) { const q = V.piece(M, v.genre, v); if (!q.ok) return q; t = q; } else { const w = Object.assign({ genre: 'libre', debut: null, fin: null }, GR.copie(v)); delete w.op; delete w.brut; if (!w.pts || w.pts.length < 2) return { ok: false, id: null, raison: DROLE.court }; if (!w.id) w.id = M.neuf('voie'); if (!w.morceaux) w.morceaux = V.morceaux(M, w); return { brut: { op: 'voie+', voie: w } }; } }
    if (!t.ok) return { ok: false, id: null, raison: t.raison || DROLE.court };
    if (t.executer) { const id = t.executer(M, op); return { ops: [], id }; }
    return { ops: [], id: poser(M, t, op) };
  } catch (e) { if (e instanceof TypeError || e instanceof RangeError || e instanceof ReferenceError) throw e; return { ok: false, id: null, raison: e.message }; }
};
function poser(M, t, op) {
  const id = op.id || M.neuf('voie'), v = { id, genre: t.genre || 'libre', support: t.support || null, pts: t.pts, td: t.td, tf: t.tf, debut: null, fin: null, style: op.style || t.style || null, vitesseMax: op.vitesseMax || t.vitesseMax || null, morceaux: t.morceaux }; for (const k of ['n', 'saut', 'elan', 'tracte', 'cable', 'cache', 'tir', 'sansAccroche', 'reglages', 'leve', 'etat', 'ferme']) if (t[k] !== undefined) v[k] = GR.copie(t[k]);
  faire(M, { op: 'voie+', voie: v }); const A = t.accroches && t.accroches.debut, B = t.accroches && t.accroches.fin, decal = {};
  if (t.ferme) { const n = joindre(M, [{ id, bout: 1 }, { id, bout: 0 }], t.pts[0].slice()); attacher(M, id, 0, n); attacher(M, id, 1, n); }
  if (A) brancher(M, A, id, 0, decal); if (B && B.voie === 'soi') { const c = V.courbe(M, id), q = c.proche(B.x, B.y, B.z); brancher(M, Object.assign({}, B, { voie: id, s: Math.abs(q.s - B.s) < 6 ? q.s : B.s, x: B.x }), id, 1, decal); } else if (B) brancher(M, B, id, 1, decal);
  for (const x of t.croisements || []) { if (x.double) continue; let vo = x.voie || id, s = x.sv, vn = id, sn = x.s; const rn = decal[id]; if (rn) for (const q of rn) if (sn >= q.de && sn <= q.a) { vn = q.id; sn -= q.de; break; } const r = decal[vo]; if (r) for (const q of r) if (s >= q.de && s <= q.a) { vo = q.id; s -= q.de; break; } const e = V.courbe(M, vn).en(sn, {}); faire(M, { op: 'noeud+', noeud: { id: M.neuf('noeud'), genre: 'croix', position: [e.x, e.y, e.z], voies: [{ id: vn, s: sn }, { id: vo, s }], etat: 0 } }); }
  return id;
}
function detacher(M, idN, idV, bout) { const n = M.noeuds[idN]; if (!n) return; const reste = n.voies.filter(q => !(q.id === idV && (bout === undefined || q.bout === bout))), tronc = n.voies[0].id === idV && (bout === undefined || n.voies[0].bout === bout);
  if (n.genre === 'aiguille' && !tronc && reste.length >= 2) { faire(M, { op: 'noeud=', id: idN, champs: { voies: reste, genre: reste.length > 2 ? 'aiguille' : 'joint', etat: 1 } }); return; }
  for (const q of reste) if (M.voies[q.id] && q.id !== idV) attacher(M, q.id, q.bout, null); faire(M, { op: 'noeud-', id: idN }); }
function retirer(M, id) { for (const n of Object.values(M.noeuds)) if (n.genre === 'croix' && n.voies.some(q => q.id === id)) faire(M, { op: 'noeud-', id: n.id }); const v = M.voies[id]; if (v.debut) detacher(M, v.debut, id, v.debut === v.fin ? undefined : 0); if (v.fin && M.noeuds[v.fin]) detacher(M, v.fin, id, v.debut === v.fin ? undefined : 1); for (const o of Object.values(M.objets)) if (o.voie === id) faire(M, { op: 'objet-', id: o.id }); faire(M, { op: 'voie-', id }); if (v.paire && M.voies[v.paire]) retirer(M, v.paire); }

/* la suite au bout d'une voie. sens +1 : on sort par la fin. choix : rang de branche voulu (1, 2…) */
V.suivante = function (M, id, sens, choix) {
  const v = M.voies[id]; if (!v) return null; const nid = sens > 0 ? v.fin : v.debut, n = nid && M.noeuds[nid]; if (!n || n.genre === 'butoir') return null; const bout = sens > 0 ? 1 : 0; let i = -1; for (let k = 0; k < n.voies.length; k++) if (n.voies[k].id === id && n.voies[k].bout === bout) { i = k; break; } if (i < 0) return null;
  let q; if (n.voies.length < 2) return null; if (n.voies.length === 2) q = n.voies[1 - i]; else if (i > 0) q = n.voies[0]; else q = n.voies[choix || n.etat || 1] || n.voies[1];
  if (v.genre === 'vol' && sens < 0 || M.voies[q.id] && M.voies[q.id].genre === 'vol' && q.bout) return null; // le vol est à sens unique
  return { voie: q.id, sens: q.bout ? -1 : 1, noeud: nid, branche: n.voies.length > 2 && i === 0 ? (choix || n.etat || 1) : 0, venant: n.voies.length > 2 && i > 0 ? i : 0 };
};
V.longueurTotale = M => { let l = 0; for (const id in M.voies) l += V.courbe(M, id).longueur; return l; };
V._ = { chemin, greffe, fil, fil1, finir, joindre, attacher, faire, reechantillonner, poser, retirer, arr };
V.pieces = V.pieces || {};
})(globalThis);
