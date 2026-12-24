/* Le Blob · la maille du corps : points irréguliers (disques de Poisson) reliés par Delaunay.
 * Une maille irrégulière évite les escaliers et les angles à 45° d'une grille : les veines prennent la direction qu'elles veulent.
 * Script classique, sans DOM (page, travailleur, Node). Écrit pour ce module. */
(function (fabrique, racine) { fabrique(racine); racine.BL.fabriques = racine.BL.fabriques || {}; racine.BL.fabriques.maille = fabrique; })(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};

  BL.hasard = function (graine) {                       // mulberry32, avec état lisible (photo / reprise)
    const h = { etat: graine >>> 0 };
    h.f = function () {
      let t = (h.etat = (h.etat + 0x6D2B79F5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return h;
  };
  function hache(x, y, z, g) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1131) ^ Math.imul(g, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
  /* bruit de valeur 3D lissé, 0..1 */
  BL.bruit = function (x, y, z, g) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    let s = 0;
    for (let k = 0; k < 2; k++) {
      const a = hache(xi, yi, zi + k, g), b = hache(xi + 1, yi, zi + k, g), c = hache(xi, yi + 1, zi + k, g), d = hache(xi + 1, yi + 1, zi + k, g);
      const f = (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
      s += f * (k ? w : 1 - w);
    }
    return s;
  };

  /* Points à distance minimale r, par grille (Bridson). */
  function poisson(l, p, r, rnd) {
    const c = r / Math.SQRT2, gx = Math.ceil(l / c), gz = Math.ceil(p / c), g = new Int32Array(gx * gz).fill(-1);
    const X = [], Z = [], vifs = [];
    const poser = (x, z) => { g[((z / c) | 0) * gx + ((x / c) | 0)] = X.length; vifs.push(X.length); X.push(x); Z.push(z); };
    poser(l * rnd(), p * rnd());
    const r2 = r * r;
    while (vifs.length) {
      const k = (rnd() * vifs.length) | 0, i = vifs[k]; let mis = false;
      const a0 = rnd() * 6.2831853;
      for (let t = 0; t < 14; t++) {
        const a = a0 + t * 0.4488 , d = r * (1.0005 + 0.12 * rnd()), x = X[i] + Math.cos(a) * d, z = Z[i] + Math.sin(a) * d;
        if (x < 0 || z < 0 || x >= l || z >= p) continue;
        const cx = (x / c) | 0, cz = (z / c) | 0; let ok = true;
        for (let zz = Math.max(0, cz - 2); ok && zz <= Math.min(gz - 1, cz + 2); zz++) for (let xx = Math.max(0, cx - 2); xx <= Math.min(gx - 1, cx + 2); xx++) {
          const j = g[zz * gx + xx]; if (j >= 0) { const ex = X[j] - x, ez = Z[j] - z; if (ex * ex + ez * ez < r2) { ok = false; break; } }
        }
        if (ok) { poser(x, z); mis = true; break; }
      }
      if (!mis) { vifs[k] = vifs[vifs.length - 1]; vifs.pop(); }
    }
    // points rangés par bandes : deux voisins sur le plateau sont voisins en mémoire (la simulation y gagne un tiers)
    const cle = (i) => { const b = (Z[i] / (3 * r)) | 0; return b * 1e6 + (b & 1 ? l - X[i] : X[i]) * 1000; }, o = X.map((_, i) => i).sort((a, b) => cle(a) - cle(b));
    return { X: o.map((i) => X[i]), Z: o.map((i) => Z[i]) };
  }

  /* Delaunay par insertion (marche + bascule de Lawson). Rend les triangles et leurs voisins. */
  function delaunay(X, Z, n, l, p) {
    const x = new Float64Array(n + 3), z = new Float64Array(n + 3); for (let i = 0; i < n; i++) { x[i] = X[i]; z[i] = Z[i]; }
    const G = 40 * Math.max(l, p); x[n] = -G; z[n] = -G; x[n + 1] = G * 2.2; z[n + 1] = -G * 0.9; x[n + 2] = -G * 0.8; z[n + 2] = G * 2.3;
    const T = new Int32Array(6 * (n + 3)), V = new Int32Array(6 * (n + 3)); let nt = 1; T[0] = n; T[1] = n + 1; T[2] = n + 2; V[0] = V[1] = V[2] = -1;
    const ori = (a, b, px, pz) => (x[b] - x[a]) * (pz - z[a]) - (z[b] - z[a]) * (px - x[a]);
    // V[3t+k] : triangle en face du sommet k
    const pile = [];
    function change(t, de, vers) { if (t < 0) return; for (let k = 0; k < 3; k++) if (V[3 * t + k] === de) { V[3 * t + k] = vers; return; } }
    function legaliser(t, d) {
      pile.push(t, d);
      while (pile.length) {
        d = pile.pop(); t = pile.pop();
        let k = 0; while (T[3 * t + k] !== d) k++;
        const u = V[3 * t + k]; if (u < 0) continue;
        const a = T[3 * t + (k + 1) % 3], b = T[3 * t + (k + 2) % 3];
        let m = 0; while (T[3 * u + m] === a || T[3 * u + m] === b) m++;
        const e = T[3 * u + m];
        const ax = x[a] - x[e], az = z[a] - z[e], bx = x[b] - x[e], bz = z[b] - z[e], dx = x[d] - x[e], dz = z[d] - z[e];
        const A = ax * ax + az * az, B = bx * bx + bz * bz, D = dx * dx + dz * dz;
        const det = dx * (az * B - bz * A) - dz * (ax * B - bx * A) + D * (ax * bz - az * bx);
        if (det <= 1e-12) continue;
        // t = (d,a,b), u = (e,b,a)  ->  (d,a,e) et (d,e,b)
        const ta = V[3 * t + (k + 1) % 3], tb = V[3 * t + (k + 2) % 3];            // en face de a, en face de b
        let ua = 0; while (T[3 * u + ua] !== a) ua++; let ub = 0; while (T[3 * u + ub] !== b) ub++;
        const va = V[3 * u + ua], vb = V[3 * u + ub];                              // en face de a (côté e-b), en face de b (côté e-a)
        T[3 * t] = d; T[3 * t + 1] = a; T[3 * t + 2] = e; V[3 * t] = vb; V[3 * t + 1] = u; V[3 * t + 2] = tb;
        T[3 * u] = d; T[3 * u + 1] = e; T[3 * u + 2] = b; V[3 * u] = va; V[3 * u + 1] = ta; V[3 * u + 2] = t;
        change(vb, u, t); change(ta, t, u);
        pile.push(t, d, u, d);
      }
    }
    // ordre d'insertion par bandes : la marche reste courte
    const ordre = Array.from({ length: n }, (_, i) => i), b = Math.max(1, Math.sqrt(n) | 0) / p;
    ordre.sort((i, j) => { const bi = (Z[i] * b * 0.5) | 0, bj = (Z[j] * b * 0.5) | 0; return bi - bj || (bi & 1 ? X[j] - X[i] : X[i] - X[j]); });
    let t = 0;
    for (const i of ordre) {
      const px = x[i], pz = z[i];
      for (let garde = 0; garde < 100000; garde++) {
        let k = 0; for (; k < 3; k++) { const a = T[3 * t + (k + 1) % 3], c = T[3 * t + (k + 2) % 3]; if (ori(a, c, px, pz) < 0) break; }
        if (k === 3) break; t = V[3 * t + k];
      }
      const a = T[3 * t], c = T[3 * t + 1], d = T[3 * t + 2], va = V[3 * t], vc = V[3 * t + 1], vd = V[3 * t + 2], t1 = nt++, t2 = nt++;
      T[3 * t] = i; T[3 * t + 1] = c; T[3 * t + 2] = d; V[3 * t] = va; V[3 * t + 1] = t1; V[3 * t + 2] = t2;
      T[3 * t1] = i; T[3 * t1 + 1] = d; T[3 * t1 + 2] = a; V[3 * t1] = vc; V[3 * t1 + 1] = t2; V[3 * t1 + 2] = t;
      T[3 * t2] = i; T[3 * t2 + 1] = a; T[3 * t2 + 2] = c; V[3 * t2] = vd; V[3 * t2 + 1] = t; V[3 * t2 + 2] = t1;
      change(vc, t, t1); change(vd, t, t2);
      legaliser(t, i); legaliser(t1, i); legaliser(t2, i);
    }
    return { T, V, nt, n };
  }

  /* La maille entière : points centrés, arêtes, voisins (CSR), et pour chaque case de grille ses trois points et leurs poids. */
  BL.maille = function (l, p, esp, nx, nz, graine) {
    const h = BL.hasard(graine), P = poisson(l, p, esp * 0.86, h.f), n = P.X.length, D = delaunay(P.X, P.Z, n, l, p);
    const x = new Float32Array(n), z = new Float32Array(n); for (let i = 0; i < n; i++) { x[i] = P.X[i] - l / 2; z[i] = P.Z[i] - p / 2; }
    const A = [], B = [], T = D.T, lim = esp * 3;
    for (let t = 0; t < D.nt; t++) for (let k = 0; k < 3; k++) {
      const a = T[3 * t + k], b = T[3 * t + (k + 1) % 3]; if (a >= n || b >= n) continue;
      const u = D.V[3 * t + (k + 2) % 3]; let bord = u < 0; if (!bord) { bord = T[3 * u] >= n || T[3 * u + 1] >= n || T[3 * u + 2] >= n; }
      if (a < b || bord) { if (Math.hypot(x[a] - x[b], z[a] - z[b]) < lim) { A.push(Math.min(a, b)); B.push(Math.max(a, b)); } }
    }
    const ne = A.length, ea = Int32Array.from(A), eb = Int32Array.from(B), deb = new Int32Array(n + 1);
    for (let e = 0; e < ne; e++) { deb[ea[e] + 1]++; deb[eb[e] + 1]++; }
    for (let i = 0; i < n; i++) deb[i + 1] += deb[i];
    const pl = deb.slice(), vois = new Int32Array(2 * ne), ar = new Int32Array(2 * ne);
    for (let e = 0; e < ne; e++) { const a = ea[e], b = eb[e]; vois[pl[a]] = b; ar[pl[a]++] = e; vois[pl[b]] = a; ar[pl[b]++] = e; }
    for (let i = 0; i < n; i++) {                        // voisins rangés en tournant autour du point (test de continuité du corps)
      const L = []; for (let k = deb[i]; k < deb[i + 1]; k++) L.push([Math.atan2(z[vois[k]] - z[i], x[vois[k]] - x[i]), vois[k], ar[k]]);
      L.sort((u, v) => u[0] - v[0]); L.forEach((u, k) => { vois[deb[i] + k] = u[1]; ar[deb[i] + k] = u[2]; });
    }
    const cel = new Int32Array(3 * nx * nz).fill(-1), poids = new Float32Array(3 * nx * nz), cx = l / nx, cz = p / nz;
    for (let t = 0; t < D.nt; t++) {
      const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2]; if (a >= n || b >= n || c >= n) continue;
      const ax = P.X[a], az = P.Z[a], bx = P.X[b], bz = P.Z[b], ex = P.X[c], ez = P.Z[c], S = (bx - ax) * (ez - az) - (bz - az) * (ex - ax);
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, ex) / cx - 0.5)), x1 = Math.min(nx - 1, Math.ceil(Math.max(ax, bx, ex) / cx));
      const z0 = Math.max(0, Math.floor(Math.min(az, bz, ez) / cz - 0.5)), z1 = Math.min(nz - 1, Math.ceil(Math.max(az, bz, ez) / cz));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const px = (i + 0.5) * cx, pz = (j + 0.5) * cz;
        const wa = ((bx - px) * (ez - pz) - (bz - pz) * (ex - px)) / S, wb = ((ex - px) * (az - pz) - (ez - pz) * (ax - px)) / S, wc = 1 - wa - wb;
        if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
        const o = 3 * (j * nx + i); cel[o] = a; cel[o + 1] = b; cel[o + 2] = c; poids[o] = wa; poids[o + 1] = wb; poids[o + 2] = wc;
      }
    }
    // les bords hors de l'enveloppe : le point le plus proche de la case voisine
    for (let passe = 0; passe < 6; passe++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const o = 3 * (j * nx + i); if (cel[o] >= 0) continue;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const q = 3 * (J * nx + I); if (cel[q] >= 0) { for (let k = 0; k < 3; k++) { cel[o + k] = cel[q + k]; poids[o + k] = poids[q + k]; } break; } }
    }
    for (let o = 0; o < cel.length; o++) if (cel[o] < 0) { cel[o] = 0; poids[o] = 0; }
    return { n, ne, x, z, ea, eb, deb, vois, ar, cel, poids };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BL;
}, typeof globalThis !== 'undefined' ? globalThis : this);
