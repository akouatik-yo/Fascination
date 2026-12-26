/* La peau du ciel · sculptures : la géométrie, sans dessin (s'essaie dans Node, bu-sculpt-essais.mjs).
   Caténoïde exacte et son effondrement ; films du cube par réduction d'aire (les 120° et 109,5° en sortent tout seuls) ; hélicoïde ; deux calottes et leur robinet. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const G = BU.sculptGeo = {};

  /* ---------------- caténoïde entre deux anneaux de rayon R écartés de H ----------------
     r(y) = c·cosh(y/c) et c·cosh(H/2c) = R. Avec u = H/2c : H/R = 2u/cosh u, maximal pour u·tanh u = 1. Au-delà, plus aucune surface. */
  let U = 1.2; for (let i = 0; i < 40; i++) U -= (U * Math.tanh(U) - 1) / (Math.tanh(U) + U / Math.cosh(U) ** 2);
  G.U_LIMITE = U; G.ECART_LIMITE = 2 * U / Math.cosh(U);                   /* 1,3255 */
  /* branche stable : le col large (u petit). Renvoie c (rayon du col) ou null */
  G.col = (R, H) => {
    const k = H / R; if (k > G.ECART_LIMITE) return null;
    let a = 0, b = U; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (2 * m / Math.cosh(m) < k) a = m; else b = m; }
    const u = (a + b) / 2; return u < 1e-6 ? R : R / Math.cosh(u);
  };
  /* méridienne : n+1 points (r, y) également espacés en longueur d'arc */
  G.meridienne = (R, H, c, n, o) => {
    o = o || new Float64Array(2 * (n + 1)); const S = c * Math.sinh(H / (2 * c));
    for (let i = 0; i <= n; i++) { const s = (2 * i / n - 1) * S, y = c * Math.asinh(s / c); o[2 * i] = Math.hypot(c, s); o[2 * i + 1] = y; }
    return o;
  };
  /* effondrement : membrane à inertie, tirée par sa courbure moyenne ; les points glissent le long de la méridienne */
  G.effondrer = (m, v, R, dt) => {
    const n = m.length / 2 - 1, k = 260, F = G.effondrer.f && G.effondrer.f.length === m.length ? G.effondrer.f : (G.effondrer.f = new Float64Array(m.length));
    for (let s = 0, pas = Math.ceil(dt / 0.0008); s < pas; s++) {
      const h = dt / pas;
      for (let i = 1; i < n; i++) {
        const ar = m[2 * i - 2], ay = m[2 * i - 1], br = m[2 * i], by = m[2 * i + 1], cr = m[2 * i + 2], cy = m[2 * i + 3];
        const l1 = Math.hypot(br - ar, by - ay) || 1e-6, l2 = Math.hypot(cr - br, cy - by) || 1e-6, l = (l1 + l2) / 2;
        /* courbure du méridien */
        let fr = ((cr - br) / l2 - (br - ar) / l1) / l, fy = ((cy - by) / l2 - (by - ay) / l1) / l;
        /* courbure du parallèle : vers l'axe, projetée sur la normale */
        let tr = cr - ar, ty = cy - ay; const lt = Math.hypot(tr, ty) || 1e-6; tr /= lt; ty /= lt;
        const nr = -ty, ny = tr, q = -nr / Math.max(br, 0.03 * R); fr += nr * q; fy += ny * q;
        const dn = fr * nr + fy * ny; F[2 * i] = dn * nr; F[2 * i + 1] = dn * ny;
      }
      const am = Math.exp(-3.5 * h);
      for (let i = 1; i < n; i++) for (let j = 0; j < 2; j++) { const q = 2 * i + j; v[q] = v[q] * am + k * F[q] * h; m[q] += v[q] * h; }
      for (let i = 1; i < n; i++) m[2 * i] = Math.max(0.01 * R, m[2 * i]);
      if (s % 3 === 0) for (let i = 1; i < n; i++) {                  /* répartition tangentielle */
        const tr = m[2 * i + 2] - m[2 * i - 2], ty = m[2 * i + 3] - m[2 * i - 1], l2 = tr * tr + ty * ty || 1e-9;
        const d = (((m[2 * i + 2] + m[2 * i - 2]) / 2 - m[2 * i]) * tr + ((m[2 * i + 3] + m[2 * i - 1]) / 2 - m[2 * i + 1]) * ty) / l2;
        m[2 * i] += 0.5 * d * tr; m[2 * i + 1] += 0.5 * d * ty;
      }
    }
    let min = 1e9, ou = 0; for (let i = 0; i <= n; i++) if (m[2 * i] < min) { min = m[2 * i]; ou = i; }
    return { min, ou };
  };

  /* ---------------- films tendus sur une armature : réduction d'aire ----------------
     films : liste de contours, chacun 3 ou 4 coins ; un coin est {c:i} (sommet de l'armature, fixe) ou {s:i} (nœud libre).
     Les sommets de maille partagés par plusieurs films forment les arêtes liquides. */
  G.maillage = (coins, noeuds, films, n) => {
    const P = [], fixe = [], cle = new Map(), tris = [], film = [], uv = [];
    const pos = (q) => (q.c !== undefined ? coins[q.c] : noeuds[q.s]);
    const sommet = (poids) => {                                       /* poids : [[coin, w]] */
      const net = poids.filter((p) => p[1] > 1e-9), k = net.map(([q, w]) => (q.c !== undefined ? 'c' + q.c : 's' + q.s) + ':' + Math.round(w * n * n)).sort().join('|');
      let i = cle.get(k); if (i !== undefined) return i;
      i = P.length / 3; cle.set(k, i); const p = [0, 0, 0];
      for (const [q, w] of net) { const a = pos(q); for (let j = 0; j < 3; j++) p[j] += a[j] * w; }
      P.push(...p);
      /* fixe s'il est sur un coin ou sur un côté entre deux sommets de l'armature */
      fixe.push(net.every((x) => x[0].c !== undefined) && net.length <= 2 ? net.map(([q, w]) => [q.c, w]) : null);
      return i;
    };
    films.forEach((F, f) => {
      const g = [];
      if (F.length === 3) {
        for (let i = 0; i <= n; i++) { g.push([]); for (let j = 0; j <= n - i; j++) { const a = i / n, b = j / n; g[i].push(sommet([[F[0], 1 - a - b], [F[1], a], [F[2], b]])); uv.push([f, g[i][j], a + b / 2, b]); } }
        for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { tris.push(g[i][j], g[i + 1][j], g[i][j + 1]); film.push(f); if (j < n - i - 1) { tris.push(g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]); film.push(f); } }
      } else {
        for (let i = 0; i <= n; i++) { g.push([]); for (let j = 0; j <= n; j++) { const a = i / n, b = j / n; g[i].push(sommet([[F[0], (1 - a) * (1 - b)], [F[1], a * (1 - b)], [F[2], a * b], [F[3], (1 - a) * b]])); } }
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]];
          if ((i + j) & 1) { tris.push(q[0], q[1], q[2], q[0], q[2], q[3]); } else { tris.push(q[0], q[1], q[3], q[1], q[2], q[3]); } film.push(f, f);
        }
      }
    });
    const M = { n, nf: films.length, P: Float64Array.from(P), fixe, T: Uint16Array.from(tris), film: Uint8Array.from(film), vivant: new Uint8Array(films.length).fill(1), coins };
    G.lier(M); return M;
  };
  /* voisinage des seuls films vivants ; à refaire après chaque film crevé */
  G.lier = (M) => {
    const nv = M.P.length / 3, adj = Array.from({ length: nv }, () => new Map()), films = Array.from({ length: nv }, () => new Set()), aretes = [];
    const ar = (a, b) => { const x = Math.min(a, b), y = Math.max(a, b); let e = adj[x].get(y); if (e === undefined) { e = aretes.length; aretes.push([x, y]); adj[x].set(y, e); adj[y].set(x, e); } return e; };
    const te = new Int32Array(M.T.length);
    for (let t = 0; t < M.film.length; t++) {
      if (!M.vivant[M.film[t]]) continue; const a = M.T[3 * t], b = M.T[3 * t + 1], c = M.T[3 * t + 2];
      te[3 * t] = ar(b, c); te[3 * t + 1] = ar(c, a); te[3 * t + 2] = ar(a, b); for (const v of [a, b, c]) films[v].add(M.film[t]);
    }
    M.te = te; M.w = new Float64Array(aretes.length); M.films = films;
    M.debut = new Int32Array(nv + 1); M.vois = new Int32Array(2 * aretes.length); M.ar = new Int32Array(2 * aretes.length);
    for (let v = 0, k = 0; v < nv; v++) { M.debut[v] = k; for (const [u, e] of adj[v]) { M.vois[k] = u; M.ar[k] = e; k++; } M.debut[v + 1] = k; }
    /* bords libres (film voisin crevé) : sommets d'une arête portée par un seul triangle */
    const compte = new Int32Array(aretes.length); for (let t = 0; t < M.film.length; t++) if (M.vivant[M.film[t]]) for (let k = 0; k < 3; k++) compte[te[3 * t + k]]++;
    M.libre = new Uint8Array(nv); aretes.forEach(([a, b], e) => { if (compte[e] === 1) { M.libre[a] = 1; M.libre[b] = 1; } });
    M.pasMax = 0.12;
    /* arêtes liquides : sommets appartenant à trois films ou plus ; leurs deux voisins le long de l'arête */
    M.bord = [];
    for (let v = 0; v < nv; v++) {
      if (films[v].size < 3 || M.fixe[v]) continue; const s = [...films[v]].sort().join();
      const l = [...adj[v].keys()].filter((u) => films[u].size >= 3 && [...films[v]].filter((f) => films[u].has(f)).length >= 3);
      if (l.length === 2 && s) M.bord.push([v, l[0], l[1]]);
    }
  };
  /* un balayage (Gauss-Seidel, poids cotangente recalculés) ; rend le plus grand déplacement */
  G.tendre = (M, omega) => {
    const { P, T, w, te } = M; omega = omega || 1.5; w.fill(0);
    for (let t = 0; t < M.film.length; t++) {
      if (!M.vivant[M.film[t]]) continue;
      for (let k = 0; k < 3; k++) {
        const o = 3 * T[3 * t + k], a = 3 * T[3 * t + (k + 1) % 3], b = 3 * T[3 * t + (k + 2) % 3];
        const ux = P[a] - P[o], uy = P[a + 1] - P[o + 1], uz = P[a + 2] - P[o + 2], vx = P[b] - P[o], vy = P[b + 1] - P[o + 1], vz = P[b + 2] - P[o + 2];
        const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        w[te[3 * t + k]] += Math.max(-4, Math.min(12, (ux * vx + uy * vy + uz * vz) / (s + 1e-9)));
      }
    }
    for (let e = 0; e < w.length; e++) if (w[e] < -0.5) w[e] = -0.5;
    let grand = 0; const N = G.normales(M);
    for (let v = 0; v < P.length / 3; v++) {
      if (M.fixe[v]) continue; let x = 0, y = 0, z = 0, s = 0, ux = 0, uy = 0, uz = 0, m = 0; const i = 3 * v;
      for (let k = M.debut[v]; k < M.debut[v + 1]; k++) { const u = 3 * M.vois[k], q = w[M.ar[k]]; x += q * (P[u] - P[i]); y += q * (P[u + 1] - P[i + 1]); z += q * (P[u + 2] - P[i + 2]); s += Math.abs(q); ux += P[u] - P[i]; uy += P[u + 1] - P[i + 1]; uz += P[u + 2] - P[i + 2]; m++; }
      if (s <= 1e-9 || !m) continue; x /= s; y /= s; z /= s; ux /= m; uy /= m; uz /= m;
      const nf = M.films[v].size;
      if (nf === 1 && !M.libre[v]) {                                   /* intérieur d'un film : avancer selon la normale, glisser dans le plan */
        const nx = N[i], ny = N[i + 1], nz = N[i + 2], d = x * nx + y * ny + z * nz, t = ux * nx + uy * ny + uz * nz;
        x = d * nx + 0.3 * (ux - t * nx) / omega; y = d * ny + 0.3 * (uy - t * ny) / omega; z = d * nz + 0.3 * (uz - t * nz) / omega;
      }
      let dx = omega * x, dy = omega * y, dz = omega * z; const l = Math.hypot(dx, dy, dz); if (l > M.pasMax) { dx *= M.pasMax / l; dy *= M.pasMax / l; dz *= M.pasMax / l; }
      P[i] += dx; P[i + 1] += dy; P[i + 2] += dz; grand = Math.max(grand, Math.abs(dx) + Math.abs(dy) + Math.abs(dz));
    }
    for (const [v, a, b] of M.bord) {                                   /* le long de l'arête liquide : la tension seule en travers, les points s'espacent */
      const i = 3 * v, j = 3 * a, k = 3 * b; let tx = P[k] - P[j], ty = P[k + 1] - P[j + 1], tz = P[k + 2] - P[j + 2]; const l = Math.hypot(tx, ty, tz); if (l < 1e-6) continue; tx /= l; ty /= l; tz /= l;
      const d = (((P[j] + P[k]) / 2 - P[i]) * tx + ((P[j + 1] + P[k + 1]) / 2 - P[i + 1]) * ty + ((P[j + 2] + P[k + 2]) / 2 - P[i + 2]) * tz) * 0.6;
      P[i] += d * tx; P[i + 1] += d * ty; P[i + 2] += d * tz;
    }
    return grand;
  };
  G.normales = (M) => {
    const { P, T } = M, N = M.N || (M.N = new Float64Array(P.length)); N.fill(0);
    for (let t = 0; t < M.film.length; t++) {
      if (!M.vivant[M.film[t]]) continue; const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const i of [a, b, c]) { const s = x * N[i] + y * N[i + 1] + z * N[i + 2] < 0 ? -1 : 1; N[i] += s * x; N[i + 1] += s * y; N[i + 2] += s * z; }
    }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    return N;
  };
  /* les sommets posés sur l'armature suivent ses coins */
  G.suivre = (M) => {
    for (let v = 0; v < M.fixe.length; v++) { const f = M.fixe[v]; if (!f) continue; for (let j = 0; j < 3; j++) { let x = 0; for (const [c, q] of f) x += M.coins[c][j] * q; M.P[3 * v + j] = x; } }
  };
  G.aire = (M, f) => {
    const P = M.P, T = M.T; let s = 0;
    for (let t = 0; t < M.film.length; t++) {
      if (!M.vivant[M.film[t]] || (f !== undefined && M.film[t] !== f)) continue; const a = 3 * T[3 * t], b = 3 * T[3 * t + 1], c = 3 * T[3 * t + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    return s;
  };

  /* le cube : 8 coins, 4 nœuds (le carré central, face au spectateur), 13 films */
  G.cube = (a, n, carre) => {
    const q = (carre || 0.3) * a, coins = [], noeuds = [];
    for (let i = 0; i < 8; i++) coins.push([i & 1 ? a : -a, i & 2 ? a : -a, i & 4 ? a : -a]);
    for (let i = 0; i < 4; i++) noeuds.push([i & 1 ? q : -q, i & 2 ? q : -q, 0]);
    const C = (i) => ({ c: i }), S = (i) => ({ s: i }), films = [];
    for (let i = 0; i < 4; i++) films.push([C(i), C(i + 4), S(i)]);                               /* 4 arêtes en profondeur */
    for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { films.push([C(i + 4), C(j + 4), S(j), S(i)]); films.push([C(i), C(j), S(j), S(i)]); } /* 8 arêtes de face */
    films.push([S(0), S(1), S(3), S(2)]);                                                          /* le petit carré */
    const M = G.maillage(coins, noeuds, films, n);
    M.aretes = []; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) M.aretes.push([i, i | b]);
    M.filmCarre = films.length - 1; M.noeuds = noeuds;
    return M;
  };

  /* ---------------- deux calottes sur leurs becs de rayon a ---------------- */
  G.calotte = {
    volume: (h, a) => Math.PI * h * (3 * a * a + h * h) / 6,
    hauteur: (V, a) => { const p = 3 * a * a, q = 6 * V / Math.PI, d = Math.sqrt(q * q / 4 + p * p * p / 27); return Math.cbrt(q / 2 + d) + Math.cbrt(q / 2 - d); },
    rayon: (h, a) => (a * a + h * h) / (2 * h),
    /* surpression de Laplace, film à deux faces : 4γ/R (γ = 30 mN/m, R en cm → pascals) */
    pression: (h, a) => 4 * 0.03 / (Math.max(1e-6, (a * a + h * h) / (2 * h)) * 0.01),
    deBoule: (R, a) => R + Math.sqrt(Math.max(0, R * R - a * a))        /* hauteur d'une grosse calotte de rayon R */
  };
  /* un pas d'écoulement par le tuyau ouvert : Poiseuille, volume total conservé */
  G.robinet = (V, a, k, dt) => {
    for (let s = 0; s < 8; s++) {
      const p0 = G.calotte.pression(G.calotte.hauteur(V[0], a), a), p1 = G.calotte.pression(G.calotte.hauteur(V[1], a), a);
      let q = k * (p0 - p1) * dt / 8; q = Math.max(-V[1] * 0.2, Math.min(V[0] * 0.2, q)); V[0] -= q; V[1] += q;
    }
    return V;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = BU;
})(typeof window !== 'undefined' ? window : globalThis);
