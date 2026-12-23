/* La Note qu'on peut ramasser — modes propres de plaques minces (global CY.modes, utilisable aussi sous Node et dans un worker).
   Équation : D ∇⁴w = ρh ω² w (Kirchhoff, plaque mince, bords LIBRES). Fréquence réduite : λ = ω a² √(ρh / D).
   Trois calculs, aucune table de figures :
   - rectangle : Rayleigh-Ritz sur les produits de polynômes de Legendre normalisés (les bords libres sont des conditions
     naturelles : rien à imposer) ; les quatre familles de parité se séparent, chacune est un petit problème symétrique ;
   - disque libre : solution exacte w = [J_n(kr) + C I_n(kr)] cos nθ, racines du déterminant des deux conditions de bord ;
   - contour quelconque en étoile r(θ) (violon, étoile, feuille…) : Ritz sur des polynômes orthonormés sur la forme elle-même,
     fabriqués par récurrence (« Vandermonde with Arnoldi », Brubeck, Nakatsukasa, Trefethen 2021), points de Gauss en polaire.
   Vis centrale : ressort très raide réparti sur la rondelle (rayon fini : un appui ponctuel ne retiendrait pas la pente).
   Références : Leissa, « Vibration of Plates », NASA SP-160 (1969), et J. Sound Vib. 31 (1973) ; Ritz 1909.
   Diagonalisation : tridiagonalisation de Householder puis QL implicite (EISPACK tred2/tql2, domaine public). */
(function (g) {
  'use strict';

  function CY_MODES_NOYAU() {
    /* ── algèbre ── */
    // a : matrice symétrique n×n (Float64Array par lignes), détruite ; rend { d (croissant), vec(j) }
    function propres(a, n) {
      const V = a, d = new Float64Array(n), e = new Float64Array(n);
      for (let j = 0; j < n; j++) d[j] = V[(n - 1) * n + j];
      for (let i = n - 1; i > 0; i--) {
        let scale = 0, h = 0;
        for (let k = 0; k < i; k++) scale += Math.abs(d[k]);
        if (scale === 0) {
          e[i] = d[i - 1];
          for (let j = 0; j < i; j++) { d[j] = V[(i - 1) * n + j]; V[i * n + j] = 0; V[j * n + i] = 0; }
        } else {
          for (let k = 0; k < i; k++) { d[k] /= scale; h += d[k] * d[k]; }
          let f = d[i - 1], gg = Math.sqrt(h); if (f > 0) gg = -gg;
          e[i] = scale * gg; h -= f * gg; d[i - 1] = f - gg;
          for (let j = 0; j < i; j++) e[j] = 0;
          for (let j = 0; j < i; j++) {
            f = d[j]; V[j * n + i] = f; gg = e[j] + V[j * n + j] * f;
            for (let k = j + 1; k <= i - 1; k++) { gg += V[k * n + j] * d[k]; e[k] += V[k * n + j] * f; }
            e[j] = gg;
          }
          f = 0;
          for (let j = 0; j < i; j++) { e[j] /= h; f += e[j] * d[j]; }
          const hh = f / (h + h);
          for (let j = 0; j < i; j++) e[j] -= hh * d[j];
          for (let j = 0; j < i; j++) {
            f = d[j]; gg = e[j];
            for (let k = j; k <= i - 1; k++) V[k * n + j] -= f * e[k] + gg * d[k];
            d[j] = V[(i - 1) * n + j]; V[i * n + j] = 0;
          }
        }
        d[i] = h;
      }
      for (let i = 0; i < n - 1; i++) {
        V[(n - 1) * n + i] = V[i * n + i]; V[i * n + i] = 1;
        const h = d[i + 1];
        if (h !== 0) {
          for (let k = 0; k <= i; k++) d[k] = V[k * n + i + 1] / h;
          for (let j = 0; j <= i; j++) {
            let gg = 0;
            for (let k = 0; k <= i; k++) gg += V[k * n + i + 1] * V[k * n + j];
            for (let k = 0; k <= i; k++) V[k * n + j] -= gg * d[k];
          }
        }
        for (let k = 0; k <= i; k++) V[k * n + i + 1] = 0;
      }
      for (let j = 0; j < n; j++) { d[j] = V[(n - 1) * n + j]; V[(n - 1) * n + j] = 0; }
      V[(n - 1) * n + n - 1] = 1; e[0] = 0;
      // QL ; les vecteurs sont rangés par lignes (transposés) pour rester dans le cache
      const Z = new Float64Array(n * n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) Z[j * n + i] = V[i * n + j];
      for (let i = 1; i < n; i++) e[i - 1] = e[i]; e[n - 1] = 0;
      let f = 0, tst1 = 0; const eps = 2.22e-16;
      for (let l = 0; l < n; l++) {
        tst1 = Math.max(tst1, Math.abs(d[l]) + Math.abs(e[l]));
        let m = l; while (m < n - 1 && Math.abs(e[m]) > eps * tst1) m++;
        if (m > l) {
          let it = 0;
          do {
            it++;
            let gg = d[l], p = (d[l + 1] - gg) / (2 * e[l]), r = Math.hypot(p, 1); if (p < 0) r = -r;
            d[l] = e[l] / (p + r); d[l + 1] = e[l] * (p + r);
            const dl1 = d[l + 1]; let h = gg - d[l];
            for (let i = l + 2; i < n; i++) d[i] -= h;
            f += h; p = d[m];
            let c = 1, c2 = 1, c3 = 1; const el1 = e[l + 1]; let s = 0, s2 = 0;
            for (let i = m - 1; i >= l; i--) {
              c3 = c2; c2 = c; s2 = s; gg = c * e[i]; h = c * p; r = Math.hypot(p, e[i]);
              e[i + 1] = s * r; s = e[i] / r; c = p / r; p = c * d[i] - s * gg; d[i + 1] = h + s * (c * gg + s * d[i]);
              const A = i * n, B = A + n;
              for (let k = 0; k < n; k++) { const z1 = Z[B + k], z0 = Z[A + k]; Z[B + k] = s * z0 + c * z1; Z[A + k] = c * z0 - s * z1; }
            }
            p = -s * s2 * c3 * el1 * e[l] / dl1; e[l] = s * p; d[l] = c * p;
          } while (Math.abs(e[l]) > eps * tst1 && it < 60);
        }
        d[l] += f; e[l] = 0;
      }
      const ordre = Array.from(d.keys()).sort((x, y) => d[x] - d[y]);
      return { d: Float64Array.from(ordre, (i) => d[i]), vec: (j) => Z.subarray(ordre[j] * n, ordre[j] * n + n) };
    }
    // points et poids de Gauss-Legendre sur [-1, 1]
    function gauss(n) {
      const x = new Float64Array(n), w = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let z = Math.cos(Math.PI * (i + 0.75) / (n + 0.5)), pp = 0;
        for (let it = 0; it < 60; it++) {
          let p1 = 1, p2 = 0;
          for (let j = 0; j < n; j++) { const p3 = p2; p2 = p1; p1 = ((2 * j + 1) * z * p2 - j * p3) / (j + 1); }
          pp = n * (z * p1 - p2) / (z * z - 1); const dz = p1 / pp; z -= dz; if (Math.abs(dz) < 1e-15) break;
        }
        x[i] = z; w[i] = 2 / ((1 - z * z) * pp * pp);
      }
      return { x, w };
    }
    // polynômes de Legendre normalisés (∫p² = 1) et leurs deux dérivées, degrés 0…N
    function legendre(N, t) {
      const p = new Float64Array(N + 1), d1 = new Float64Array(N + 1), d2 = new Float64Array(N + 1);
      p[0] = 1; if (N > 0) { p[1] = t; d1[1] = 1; }
      for (let n = 1; n < N; n++) {
        p[n + 1] = ((2 * n + 1) * t * p[n] - n * p[n - 1]) / (n + 1);
        d1[n + 1] = d1[n - 1] + (2 * n + 1) * p[n]; d2[n + 1] = d2[n - 1] + (2 * n + 1) * d1[n];
      }
      for (let n = 0; n <= N; n++) { const c = Math.sqrt((2 * n + 1) / 2); p[n] *= c; d1[n] *= c; d2[n] *= c; }
      return [p, d1, d2];
    }
    // points d'appui sur la rondelle (deux couronnes et le centre) : [x, y, poids]
    function rondelle(r) {
      const L = [[0, 0, 0.2]];
      for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; L.push([r * Math.cos(t), r * Math.sin(t), 0.6 / 12]); if (i < 6) L.push([0.55 * r * Math.cos(2 * t), 0.55 * r * Math.sin(2 * t), 0.2 / 6]); }
      return L;
    }
    const RAIDE = 3e8;   // raideur réduite de la vis, très au-dessus des λ² utiles (≈ 2·10⁶)

    /* ── rectangle : largeur 1, hauteur b ── (modes normés : moyenne de φ² sur la plaque = 1) */
    function rectangle(o) {
      const nu = o.nu, b = o.b || 1, N = o.degre || 27, G = o.grille || 160, max = o.max || 120, dom = o.demi;   // dom : demi-côté de la grille carrée, en largeurs
      const q = gauss(N + 3), M = N + 1, mat = () => new Float64Array(M * M), e22 = mat(), e11 = mat(), e02 = mat();
      for (let k = 0; k < q.x.length; k++) {
        const [p, d1, d2] = legendre(N, q.x[k]), w = q.w[k];
        for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const m = i * M + j; e22[m] += w * d2[i] * d2[j]; e11[m] += w * d1[i] * d1[j]; e02[m] += w * p[i] * d2[j]; }
      }
      const sx = 2, sy = 2 / b, modes = [];
      const vis = o.vis ? rondelle(o.vis).map(([x, y, w]) => ({ w, px: legendre(N, x * sx)[0], py: legendre(N, y * sy)[0] })) : null;
      for (let px = 0; px < 2; px++) for (let py = 0; py < 2; py++) {
        const I = []; for (let i = px; i <= N; i += 2) for (let j = py; j <= N; j += 2) if (i + j <= N + 6) I.push([i, j]);
        const n = I.length, K = new Float64Array(n * n);
        for (let A = 0; A < n; A++) {
          const [i, j] = I[A];
          for (let B = A; B < n; B++) {
            const [k, l] = I[B]; let v = 0;
            if (j === l) v += sx ** 4 * e22[i * M + k];
            if (i === k) v += sy ** 4 * e22[j * M + l];
            v += sx * sx * sy * sy * (nu * (e02[k * M + i] * e02[j * M + l] + e02[i * M + k] * e02[l * M + j]) + 2 * (1 - nu) * e11[i * M + k] * e11[j * M + l]);
            if (vis) for (const s of vis) v += RAIDE * s.w * 4 * s.px[i] * s.py[j] * s.px[k] * s.py[l];
            K[A * n + B] = K[B * n + A] = v;
          }
        }
        const r = propres(K, n);
        for (let m = 0; m < n && r.d[m] < 1e8; m++) modes.push({ lam: Math.sqrt(Math.max(0, r.d[m])), c: Float64Array.from(r.vec(m)), I, py });
      }
      modes.sort((x, y) => x.lam - y.lam); modes.length = Math.min(modes.length, max);
      // évaluation sur la grille (hors plaque : prolongée depuis le bord)
      const bx = [], by = [];
      for (let i = 0; i < G; i++) { const u = ((i + 0.5) / G * 2 - 1) * dom; bx.push(legendre(N, Math.max(-1, Math.min(1, u * sx)))[0]); by.push(legendre(N, Math.max(-1, Math.min(1, u * sy)))[0]); }
      const phi = new Float32Array(modes.length * G * G), lam = new Float64Array(modes.length);
      modes.forEach((md, m) => {
        lam[m] = md.lam; const tmp = new Float64Array(G * M), base = m * G * G;
        for (let A = 0; A < md.I.length; A++) { const [i, j] = md.I[A], c = md.c[A] * 2; for (let x = 0; x < G; x++) tmp[x * M + j] += c * bx[x][i]; }   // ∫φ² = 1 sur [-1,1]² → moyenne 1 : facteur 2
        for (let y = 0; y < G; y++) { const Y = by[y]; for (let x = 0; x < G; x++) { let v = 0; for (let j = md.py; j < M; j += 2) v += tmp[x * M + j] * Y[j]; phi[base + y * G + x] = v; } }
      });
      return { lam, phi, grille: G, demi: dom };
    }

    /* ── disque libre, rayon 0,5 : solution exacte ── */
    function besselJI(n, x) {   // J_n(x), et I_n(x)·e^(−x) ; intégrales périodiques : le trapèze converge géométriquement
      const M = Math.ceil(x * 0.75) + (n >> 1) + 16; let j = 0, i = 0;
      for (let k = 0; k < 2 * M; k++) { const t = Math.PI * (k + 0.5) / M; j += Math.cos(n * t - x * Math.sin(t)); i += Math.exp(x * (Math.cos(t) - 1)) * Math.cos(n * t); }
      return [j / (2 * M), i / (2 * M)];
    }
    // conditions de bord libre (r = 1), écrites avec ΔJ = −k²J et ΔI = +k²I
    function bord(n, k, nu) {
      const [J, I] = besselJI(n, k), [J1, I1] = besselJI(n + 1, k);
      const dJ = n / k * J - J1, dI = n / k * I + I1;       // dérivées par rapport à kr
      // moment : Δw − (1−ν)(w'/r + w_θθ/r²) = 0 ; effort tranchant de Kirchhoff : (Δw)' + (1−ν)/r² ∂θθ(w' − w/r) = 0
      const mJ = -k * k * J - (1 - nu) * (k * dJ - n * n * J), mI = k * k * I - (1 - nu) * (k * dI - n * n * I);
      const vJ = -k * k * k * dJ - (1 - nu) * n * n * (k * dJ - J), vI = k * k * k * dI - (1 - nu) * n * n * (k * dI - I);
      return { det: mJ * vI - mI * vJ, C: -mJ / mI };
    }
    function disque(o) {
      const nu = o.nu, G = o.grille || 160, max = o.max || 120, dom = o.demi, R = 0.5, L = [];
      const kmax = Math.sqrt((o.lamMax || 1500) * R * R);
      for (let n = 0; n <= kmax + 2; n++) {
        let k0 = 0.4 + n * 0.45, d0 = bord(n, k0, nu).det;
        for (let k = k0 + 0.2; k <= kmax; k += 0.2) {
          const d = bord(n, k, nu).det;
          if (d * d0 < 0) {
            let a = k - 0.2, b = k, da = d0;
            for (let it = 0; it < 40; it++) { const m = (a + b) / 2, dm = bord(n, m, nu).det; if (dm * da <= 0) b = m; else { a = m; da = dm; } }
            const kk = (a + b) / 2; L.push({ n, k: kk, lam: kk * kk / (R * R), C: bord(n, kk, nu).C });
          }
          d0 = d;
        }
      }
      L.sort((a, b) => a.lam - b.lam);
      const modes = [{ rigide: 0, lam: 0, n: 0 }, { rigide: 1, lam: 0, n: 1 }, { rigide: 2, lam: 0, n: 1 }];   // mouvements d'ensemble, puis chaque mode à diamètres en deux orientations
      const rang = {};
      for (const m of L) { m.s = (rang[m.n] = (rang[m.n] || 0) + 1) - (m.n < 2 ? 0 : 1); modes.push(Object.assign({ o: 0 }, m)); if (m.n) modes.push(Object.assign({ o: 1 }, m)); }
      modes.length = Math.min(modes.length, max);
      const phi = new Float32Array(modes.length * G * G), lam = new Float64Array(modes.length), noms = [];
      modes.forEach((md, m) => {
        lam[m] = md.lam; noms.push(md.rigide == null ? [md.n, md.s] : null);
        const T = 320, prof = new Float64Array(T + 2); let som = 0, poids = 0;
        for (let i = 0; i <= T + 1; i++) {
          const r = Math.min(1, i / T); let v;
          if (md.rigide === 0) v = 1; else if (md.rigide) v = r;
          else { const [J, I] = besselJI(md.n, md.k * r); v = J + md.C * I * Math.exp(md.k * (r - 1)); }
          prof[i] = v; if (i <= T) { const w = (i === 0 || i === T ? 0.5 : 1) * r; som += w * v * v; poids += w; }
        }
        const s = 1 / Math.sqrt(som / poids * (md.n ? 0.5 : 1)), so = md.rigide === 2 || md.o === 1;
        for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
          const X = ((x + 0.5) / G * 2 - 1) * dom / R, Y = ((y + 0.5) / G * 2 - 1) * dom / R, r = Math.min(1, Math.hypot(X, Y)), th = Math.atan2(Y, X);
          const t = r * T, i = t | 0, v = prof[i] + (prof[i + 1] - prof[i]) * (t - i);
          phi[m * G * G + y * G + x] = s * v * (md.n ? (so ? Math.sin(md.n * th) : Math.cos(md.n * th)) : 1);
        }
      });
      return { lam, phi, grille: G, demi: dom, noms };
    }

    /* ── contour en étoile r(θ), donné par un tableau de rayons (largeur 1), symétrique ou non en x ── */
    function contour(o) {
      const nu = o.nu, G = o.grille || 160, max = o.max || 120, dom = o.demi, N = o.degre || 28, ray = o.rayons, nT = ray.length, sym = !!o.symetrique;
      const rTh = (t) => { let u = t / (2 * Math.PI) * nT; u = ((u % nT) + nT) % nT; const i = u | 0, f = u - i, a = ray[(i + nT - 1) % nT], b = ray[i], c = ray[(i + 1) % nT], d = ray[(i + 2) % nT]; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };
      const gr = gauss(N + 4), nTh = o.angles || 300, X = [], Y = [], Wq = [];
      let aire = 0;
      for (let i = 0; i < nTh; i++) {
        const t = (i + 0.5) / nTh * 2 * Math.PI, R = rTh(t), c = Math.cos(t), s = Math.sin(t);
        if (sym && c < 0) continue;
        for (let k = 0; k < gr.x.length; k++) { const r = R * (gr.x[k] + 1) / 2, w = gr.w[k] * R / 2 * r * 2 * Math.PI / nTh * (sym ? 2 : 1); X.push(r * c); Y.push(r * s); Wq.push(w); aire += w; }
      }
      const Q = X.length, w = Float64Array.from(Wq, (v) => v / aire);
      const vis = o.vis ? rondelle(o.vis) : [], nv = vis.length;
      const gu = [], gv = [], gi = [], pas = 2 * dom / G;   // points utiles de la grille ; juste dehors : ramenés au bord ; x < 0 : déduit par symétrie
      for (let j = 0; j < G; j++) for (let i = sym ? G >> 1 : 0; i < G; i++) {
        let u = ((i + 0.5) / G * 2 - 1) * dom, v = ((j + 0.5) / G * 2 - 1) * dom; const r = Math.hypot(u, v), R = rTh(Math.atan2(v, u));
        if (r > R + 4 * pas) continue;
        if (r > R) { u *= R / r; v *= R / r; }
        gu.push(u); gv.push(v); gi.push(j * G + i);
      }
      const ng = gi.length, nt = Q + nv + ng, tx = new Float64Array(nt), ty = new Float64Array(nt);   // on suit d'un coup quadrature, rondelle et grille
      tx.set(X); ty.set(Y); vis.forEach((p, i) => { tx[Q + i] = p[0]; ty[Q + i] = p[1]; }); tx.set(gu, Q + nv); ty.set(gv, Q + nv);
      const modes = [];
      for (let par = 0; par < (sym ? 2 : 1); par++) {
        // base : monômes x^i y^j rangés par degré ; chaque nouveau = x² (ou x) ou y fois un ancien, puis orthonormalisé
        const B = [], deg = [], idx = {};
        for (let d = 0; d <= N; d++) for (let i = 0; i <= d; i++) {
          const j = d - i; if (sym && (i & 1) !== par) continue;
          const F = [new Float64Array(nt), new Float64Array(Q), new Float64Array(Q), new Float64Array(Q), new Float64Array(Q), new Float64Array(Q)];   // f, fx, fy, fxx, fxy, fyy
          let parent = null, axe = 'y';
          if (j > 0) parent = idx[i + ',' + (j - 1)]; else if (sym && i >= 2) { parent = idx[(i - 2) + ',0']; axe = 'xx'; } else if (!sym && i > 0) { parent = idx[(i - 1) + ',0']; axe = 'x'; }
          if (parent == null) {
            if (i === 0) F[0].fill(1); else { F[0].set(tx); F[1].fill(1); }
          } else {
            const [f, fx, fy, fxx, fxy, fyy] = B[parent];
            if (axe === 'y') { for (let k = 0; k < nt; k++) F[0][k] = ty[k] * f[k]; for (let k = 0; k < Q; k++) { const t = ty[k]; F[1][k] = t * fx[k]; F[2][k] = t * fy[k] + f[k]; F[3][k] = t * fxx[k]; F[4][k] = t * fxy[k] + fx[k]; F[5][k] = t * fyy[k] + 2 * fy[k]; } }
            else if (axe === 'x') { for (let k = 0; k < nt; k++) F[0][k] = tx[k] * f[k]; for (let k = 0; k < Q; k++) { const t = tx[k]; F[1][k] = t * fx[k] + f[k]; F[2][k] = t * fy[k]; F[3][k] = t * fxx[k] + 2 * fx[k]; F[4][k] = t * fxy[k] + fy[k]; F[5][k] = t * fyy[k]; } }
            else { for (let k = 0; k < nt; k++) F[0][k] = tx[k] * tx[k] * f[k]; for (let k = 0; k < Q; k++) { const t = tx[k], u = t * t; F[1][k] = u * fx[k] + 2 * t * f[k]; F[2][k] = u * fy[k]; F[3][k] = u * fxx[k] + 4 * t * fx[k] + 2 * f[k]; F[4][k] = u * fxy[k] + 2 * t * fy[k]; F[5][k] = u * fyy[k]; } }
          }
          const dMin = d - (axe === 'xx' ? 4 : 2);   // récurrence courte : le produit est déjà orthogonal aux degrés plus bas
          for (let rep = 0; rep < 2; rep++) for (let b = B.length - 1; b >= 0; b--) {
            if (deg[b] < dMin - 2 * rep) break;
            const P = B[b]; let s = 0; const a0 = F[0], p0 = P[0];
            for (let k = 0; k < Q; k++) s += w[k] * a0[k] * p0[k];
            if (Math.abs(s) < 1e-16) continue;
            for (let k = 0; k < nt; k++) a0[k] -= s * p0[k];
            for (let c = 1; c < 6; c++) { const u = F[c], v = P[c]; for (let k = 0; k < Q; k++) u[k] -= s * v[k]; }
          }
          let nn = 0; for (let k = 0; k < Q; k++) nn += w[k] * F[0][k] * F[0][k]; nn = 1 / Math.sqrt(nn);
          for (const u of F) for (let k = 0; k < u.length; k++) u[k] *= nn;
          idx[i + ',' + j] = B.length; B.push(F); deg.push(d);
        }
        const n = B.length, K = new Float64Array(n * n), PA = new Float64Array(Q), PB = new Float64Array(Q), PC = new Float64Array(Q);
        for (let a = 0; a < n; a++) {   // énergie de flexion
          const [f, , , fxx, fxy, fyy] = B[a];
          for (let k = 0; k < Q; k++) { PA[k] = w[k] * (fxx[k] + nu * fyy[k]); PB[k] = w[k] * (fyy[k] + nu * fxx[k]); PC[k] = 2 * (1 - nu) * w[k] * fxy[k]; }
          for (let b = a; b < n; b++) {
            const H = B[b], hx = H[3], hm = H[4], hy = H[5]; let s = 0;
            for (let k = 0; k < Q; k++) s += PA[k] * hx[k] + PB[k] * hy[k] + PC[k] * hm[k];
            for (let v = 0; v < nv; v++) s += RAIDE * vis[v][2] * f[Q + v] * H[0][Q + v];
            K[a * n + b] = K[b * n + a] = s;
          }
        }
        const r = propres(K, n), o0 = Q + nv;
        for (let m = 0; m < Math.min(n, max); m++) {
          const lam = Math.sqrt(Math.max(0, r.d[m])); if (lam > (o.lamMax || 1500) / aire) break;
          const c = r.vec(m), t = new Float64Array(ng), T = new Float32Array(G * G);
          for (let a = 0; a < n; a++) { const f = B[a][0], ca = c[a]; if (Math.abs(ca) < 1e-9) continue; for (let k = 0; k < ng; k++) t[k] += ca * f[o0 + k]; }
          for (let k = 0; k < ng; k++) { const q = gi[k]; T[q] = t[k]; if (sym) T[q - (q % G) + G - 1 - (q % G)] = par ? -t[k] : t[k]; }
          modes.push({ lam, t: T });
        }
      }
      modes.sort((a, b) => a.lam - b.lam); modes.length = Math.min(modes.length, max);
      const phi = new Float32Array(modes.length * G * G), lam = new Float64Array(modes.length);
      modes.forEach((m, i) => { lam[i] = m.lam; phi.set(m.t, i * G * G); });
      return { lam, phi, grille: G, demi: dom, aire };
    }

    function calculer(o) { return o.type === 'rect' ? rectangle(o) : o.type === 'disque' && !o.vis ? disque(o) : contour(o); }
    return { calculer, rectangle, disque, contour, gauss, legendre, propres, besselJI };
  }

  /* ── hors du fil de la page : un worker fabriqué depuis la source ci-dessus, repli dans la page ── */
  let ouvrier = null, num = 0, noyau = null, veille = 0, pret = false; const attente = new Map();
  // worker en panne ou muet : les plaques attendues se calculent dans la page
  function sansOuvrier() { clearTimeout(veille); if (ouvrier) ouvrier.terminate(); ouvrier = false; const l = [...attente.values()]; attente.clear(); setTimeout(() => { for (const f of l) f.ok(direct(f.o)); }, 0); }
  // 8 s sans un mot au départ, ou 45 s sans réponse ensuite (une plaque fine est longue à calculer)
  function guetter() { clearTimeout(veille); if (ouvrier && attente.size) veille = setTimeout(() => { if (typeof document !== 'undefined' && document.hidden) guetter(); else sansOuvrier(); }, pret ? 45000 : 8000); }
  function direct(o) { noyau = noyau || CY_MODES_NOYAU(); return noyau.calculer(o); }
  const memoire = new Map();   // les dernières plaques calculées, pour revenir sans attendre
  function calculer(o) {
    const cle = JSON.stringify(o, (k, v) => (k === 'rayons' && v ? Array.from(v, (r) => +r.toFixed(5)).join() : v));
    if (memoire.has(cle)) return memoire.get(cle);
    const p = new Promise((ok) => {
      if (ouvrier === null && typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
        try {
          const src = CY_MODES_NOYAU.toString() + ';const N=CY_MODES_NOYAU();postMessage({pret:1});onmessage=(e)=>{const r=N.calculer(e.data.o);postMessage({id:e.data.id,r},[r.phi.buffer]);};';
          ouvrier = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
          ouvrier.onmessage = (e) => { pret = true; if (e.data.pret) { guetter(); return; } const f = attente.get(e.data.id); attente.delete(e.data.id); guetter(); if (f) f.ok(e.data.r); };
          ouvrier.onerror = sansOuvrier;
        } catch (e) { ouvrier = false; }
      }
      if (ouvrier) { const id = ++num; attente.set(id, { ok, o }); ouvrier.postMessage({ id, o }); if (attente.size === 1) guetter(); } else setTimeout(() => ok(direct(o)), 0);
    });
    memoire.set(cle, p); if (memoire.size > 5) memoire.delete(memoire.keys().next().value);
    return p;
  }

  const CY = (g.CY = g.CY || {});
  CY.modes = { NOYAU: CY_MODES_NOYAU, calculer, direct };
})(typeof window !== 'undefined' ? window : globalThis);
