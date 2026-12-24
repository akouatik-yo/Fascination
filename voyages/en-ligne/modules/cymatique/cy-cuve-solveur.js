/* La Note qu'on peut ramasser — l'eau de la cuve : ondes de Faraday (calcul pur, sans affichage ; tourne dans la page, un Worker ou Node).

   Une cuve d'eau secouée de haut en bas à la fréquence F. Au-dessus d'un seuil, la surface se plisse d'elle-même et bat à F/2 (Faraday, 1831).

   1. Modes propres de la cuve (mur vertical, ligne de contact libre : ∂h/∂n = 0) : disque Jₙ(κₙₘ r)·cos/sin(nθ) avec Jₙ'(κ) = 0 ;
      carré et rectangle cos(pπx)·cos(qπy). Dispersion exacte capillaire-gravitaire : ω² = (g k + σk³/ρ)·tanh(kH).
      Amortissement : volume 2νk², film de surface de l'eau ordinaire χ·k·√(νω/8), fond k·√(νω/2)/sinh(2kH) (Miles 1967).
   2. Chaque mode suit l'équation de Mathieu ä + 2γȧ + [ω² − k·th(kH)·A·cos(2πF t)]a = 0 (Benjamin & Ursell 1954). On écrit
      a = ψ·e^{iwt} + c.c., w = πF ; l'enveloppe ψ est lente : ψ' = (−γ + i(ω − w))ψ + i f ψ*, f = k·th(kH)·A/(4w). Seuil : f² = γ² + (ω − w)².
      Cette partie est intégrée exactement (exponentielle de matrice).
   3. Non-linéarités au troisième ordre du système quasi potentiel (Zhang & Viñals, J. Fluid Mech. 336, 1997 ; développement de Craig & Sulem 1993).
      Comme les ondes excitées ont toutes |k| ≈ k₀, chaque interaction ne dépend que du module q de la somme de deux vecteurs d'onde, et tout se réduit à
        ψ' ∋ ψ*·S₂(q)[ψ²] + ψ·S₀(q)[|ψ|²]
      S₂ contient la seconde harmonique liée, donc la résonance à trois ondes (ω(q) = 2w) qui choisit carrés, hexagones ou rosaces.
      Contrôle : pour une onde progressive en eau profonde on retrouve la correction de Stokes ω₂ = ½ω(ka)².
   4. Rides de contact : le ménisque, pressé par la secousse, émet des ondes à F (pas F/2), même sous le seuil. Réponse linéaire, ajoutée à la seconde harmonique.
   Hauteur : h = 2Re(ψe^{iθ}) + 2Re((h₂ + ménisque)e^{2iθ}) + h₀, θ étant la phase choisie par l'affichage (stroboscope).
   Écart assumé : le seuil est ramené à 1 (« secousse » = accélération / accélération critique), un amortissement fort borne les crêtes au-delà de ka ≈ 0,35. */
(function (racine) {
  'use strict';
  function SOLVEUR() {
    'use strict';
    const PI = Math.PI, G = 9.81;
    const LIQUIDES = {
      eau: { rho: 998, sigma: 0.0728, nu: 1.0e-6, film: 0.75 },
      alcool: { rho: 789, sigma: 0.0223, nu: 1.5e-6, film: 0 },
      huile: { rho: 950, sigma: 0.0206, nu: 1.0e-5, film: 0 },
      mercure: { rho: 13534, sigma: 0.485, nu: 1.15e-7, film: 0.9 },
    };

    /* ── Bessel : Jₙ(x) pour tous les n ≤ N, récurrence descendante de Miller ── */
    function besselTous(N, x, out) {
      if (x < 1e-12) { out.fill(0, 0, N + 1); out[0] = 1; return out; }
      const M = 2 * Math.ceil((Math.max(N, x) + 14 + Math.sqrt(40 * Math.max(N, x))) / 2);
      let bp = 0, b = 1e-30, s = 0;
      for (let k = M; k > 0; k--) {
        const bm = (2 * k / x) * b - bp; bp = b; b = bm;
        if (Math.abs(b) > 1e200) { b *= 1e-200; bp *= 1e-200; s *= 1e-200; for (let j = k; j <= N; j++) out[j] *= 1e-200; }
        if (k - 1 <= N) out[k - 1] = b;
        if ((k - 1) % 2 === 0) s += (k - 1 === 0 ? 1 : 2) * b;
      }
      for (let j = 0; j <= N; j++) out[j] /= s;
      return out;
    }
    /* Gauss-Legendre sur [0, 1] */
    function gauss(n) {
      const x = new Float64Array(n), w = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let z = Math.cos(PI * (i + 0.75) / (n + 0.5)), pp = 1;
        for (let it = 0; it < 60; it++) {
          let p1 = 1, p2 = 0;
          for (let j = 0; j < n; j++) { const p3 = p2; p2 = p1; p1 = ((2 * j + 1) * z * p2 - j * p3) / (j + 1); }
          pp = n * (z * p1 - p2) / (z * z - 1); const dz = p1 / pp; z -= dz; if (Math.abs(dz) < 1e-15) break;
        }
        x[i] = (1 - z) / 2; w[i] = 1 / ((1 - z * z) * pp * pp);
      }
      return { x, w };
    }
    /* transformée de Fourier complexe en place, base 2 ; signe +1 : Σ c_n e^{+inθ} (sans facteur) */
    function fft(n) {
      const rev = new Uint32Array(n), c = new Float64Array(n / 2), s = new Float64Array(n / 2);
      let L = 0; while ((1 << L) < n) L++;
      for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < L; b++) if (i & (1 << b)) r |= 1 << (L - 1 - b); rev[i] = r; }
      for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * PI * i / n); s[i] = Math.sin(2 * PI * i / n); }
      return function (re, im, o, signe) {
        for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[o + i]; re[o + i] = re[o + j]; re[o + j] = t; t = im[o + i]; im[o + i] = im[o + j]; im[o + j] = t; } }
        for (let len = 1; len < n; len <<= 1) {
          const pas = n / (2 * len);
          for (let k = 0; k < len; k++) {
            const wr = c[k * pas], wi = signe * s[k * pas];
            for (let i = o + k; i < o + n; i += 2 * len) {
              const j = i + len, xr = re[j] * wr - im[j] * wi, xi = re[j] * wi + im[j] * wr;
              re[j] = re[i] - xr; im[j] = im[i] - xi; re[i] += xr; im[i] += xi;
            }
          }
        }
      };
    }

    /* ── bases de modes : spectre réel (cos et sin séparés) ↔ grille de calcul, et grille d'affichage ──
       K1 : modes de l'onde elle-même (κ ≤ K1) ; K2 : modes des produits (κ ≤ K2). Les K1 sont rangés en tête. */
    function baseDisque(K1, K2) {
      const Ng = 72, Nt = 256, DR = 160, DT = 512;
      const nMax = Math.floor(K2), paires = [];
      const J = new Float64Array(nMax + 3);
      const der = (n, x) => { besselTous(nMax + 1, x, J); return n === 0 ? -J[1] : J[n - 1] - (n / x) * J[n]; };
      // zéros de Jₙ' : balayage par pas de 0,4 sur une table commune, puis dichotomie
      const pas = 0.4, nx = Math.ceil((K2 + 1) / pas), tab = [];
      for (let i = 1; i <= nx; i++) tab.push(Float64Array.from(besselTous(nMax + 1, i * pas, J)));
      const derT = (n, i) => (n === 0 ? -tab[i][1] : tab[i][n - 1] - (n / ((i + 1) * pas)) * tab[i][n]);
      paires.push({ n: 0, m: 0, k: 0 });
      for (let n = 0; n <= nMax; n++) {
        let m = 0;
        for (let i = 0; i < nx - 1; i++) {
          if ((i + 2) * pas < n * 0.98) continue;
          let a = derT(n, i), b = derT(n, i + 1); if (a * b > 0) continue;
          let xa = (i + 1) * pas, xb = xa + pas;
          for (let it = 0; it < 38; it++) { const xm = (xa + xb) / 2, c = der(n, xm); if (a * c > 0) { xa = xm; a = c; } else xb = xm; }
          const k = (xa + xb) / 2; if (k > K2) break;
          paires.push({ n, m: ++m, k });
        }
      }
      paires.sort((a, b) => (a.k > K1) - (b.k > K1) || a.n - b.n || a.k - b.k);
      const modes = [];
      for (const p of paires) { p.i = modes.length; modes.push({ n: p.n, m: p.m, k: p.k, s: 0 }); if (p.n) modes.push({ n: p.n, m: p.m, k: p.k, s: 1 }); }
      const N1 = modes.findIndex((q) => q.k > K1), nP1 = paires.findIndex((q) => q.k > K1);
      const Q = gauss(Ng), rg = Q.x.map(Math.sqrt);
      const Bg = new Float64Array(paires.length * Ng), Bd = new Float32Array(paires.length * DR), bord = new Float64Array(paires.length);
      function besselUn(n, x) { // un seul ordre
        if (n > 12 && x < n - 12 - 3 * Math.cbrt(n)) return 0;
        return besselTous(n, x, J)[n];
      }
      paires.forEach((p, ip) => {
        const jk = p.k === 0 ? 1 : besselTous(nMax + 1, p.k, J)[p.n];
        const norme = p.k === 0 ? 1 : (p.n ? Math.SQRT2 : 1) / Math.sqrt((1 - (p.n * p.n) / (p.k * p.k)) * jk * jk);
        p.norme = norme; bord[ip] = norme * jk;
        for (let i = 0; i < Ng; i++) Bg[ip * Ng + i] = norme * besselUn(p.n, p.k * rg[i]);
        for (let i = 0; i < DR; i++) Bd[ip * DR + i] = norme * besselUn(p.n, p.k * i / (DR - 1));
      });
      const Fg = fft(Nt), Fd = fft(DT);
      const re = new Float64Array(Math.max(Ng * Nt, DR * DT)), im = new Float64Array(re.length);
      // champ complexe a + i b, a et b réels donnés par leurs spectres (b facultatif)
      function synth(a, b, np, B, NR, NT, F) {
        re.fill(0, 0, NR * NT); im.fill(0, 0, NR * NT);
        for (let ip = 0; ip < np; ip++) {
          const p = paires[ip], i0 = p.i, n = p.n, o = ip * NR; if (p.vu === false) continue;
          const ac = a[i0], bc = b ? b[i0] : 0;
          if (n === 0) { if (ac === 0 && bc === 0) continue; for (let i = 0; i < NR; i++) { const v = B[o + i]; re[i * NT] += ac * v; im[i * NT] += bc * v; } continue; }
          const as = a[i0 + 1], bs = b ? b[i0 + 1] : 0;
          if (ac === 0 && as === 0 && bc === 0 && bs === 0) continue;
          // (ac cos + as sin) + i(bc cos + bs sin) = c₊e^{inθ} + c₋e^{−inθ}
          const pr = (ac + bs) / 2, pi = (bc - as) / 2, mr = (ac - bs) / 2, mi = (bc + as) / 2;
          for (let i = 0, j = n; i < NR; i++, j += NT) { const v = B[o + i]; if (v === 0) continue; re[j] += pr * v; im[j] += pi * v; re[j + NT - 2 * n] += mr * v; im[j + NT - 2 * n] += mi * v; }
        }
        for (let i = 0; i < NR; i++) F(re, im, i * NT, 1);
      }
      return {
        forme: 'disque', modes,
        limite(k) { for (const p of paires) p.vu = p.k <= k || p.k <= K1; }, paires, N: modes.length, N1, n: Ng * Nt, aire: PI, rg, gw: Q.w, Ng, Nt,
        versGrille(a, b, x, y, tous) { synth(a, b, tous ? paires.length : nP1, Bg, Ng, Nt, Fg); x.set(re.subarray(0, Ng * Nt)); if (y) y.set(im.subarray(0, Ng * Nt)); },
        versSpectre(x, y, a, b, tous) {
          re.set(x); if (y) im.set(y); else im.fill(0, 0, Ng * Nt);
          for (let i = 0; i < Ng; i++) Fg(re, im, i * Nt, -1);
          const np = tous ? paires.length : nP1;
          for (let ip = 0; ip < np; ip++) {
            const p = paires[ip], n = p.n, i0 = p.i, o = ip * Ng; if (p.vu === false) { a[i0] = 0; if (n) a[i0 + 1] = 0; if (b) { b[i0] = 0; if (n) b[i0 + 1] = 0; } continue; } let pr = 0, pi = 0, mr = 0, mi = 0;
            if (n === 0) { for (let i = 0; i < Ng; i++) { const v = Bg[o + i] * Q.w[i]; pr += re[i * Nt] * v; pi += im[i * Nt] * v; } a[i0] = pr / Nt; if (b) b[i0] = pi / Nt; continue; }
            for (let i = 0, j = n; i < Ng; i++, j += Nt) { const v = Bg[o + i] * Q.w[i]; pr += re[j] * v; pi += im[j] * v; const l = j + Nt - 2 * n; mr += re[l] * v; mi += im[l] * v; }
            a[i0] = (pr + mr) / 2 / Nt; a[i0 + 1] = (mi - pi) / 2 / Nt;
            if (b) { b[i0] = (pi + mi) / 2 / Nt; b[i0 + 1] = (pr - mr) / 2 / Nt; }
          }
        },
        // affichage : DR rayons (0 … 1) × DT angles
        lx: DT, ly: DR + 3,
        // trois lignes de garde sous le centre (r < 0 = l'autre côté) : l'interpolation passe le centre sans pli
        vue(a, b, out, canal, tous, pasT) {
          synth(a, b, tous ? paires.length : nP1, Bd, DR, DT, Fd);
          for (let l = -3; l < DR; l++) {
            const src = Math.abs(l) * DT, dec = l < 0 ? DT / 2 : 0; let j = (l + 3) * DT * pasT + canal;
            for (let i = 0; i < DT; i++, j += pasT) { const q = src + ((i + dec) & (DT - 1)); out[j] = re[q]; if (b) out[j + 1] = im[q]; }
          }
        },
        evaluer(im_, x, y) { const r = Math.min(1, Math.hypot(x, y)), t = Math.atan2(y, x), q = modes[im_], p = paires.find((u) => u.i === im_ - q.s); return p.norme * besselTous(nMax + 1, q.k * r, J)[q.n] * (q.s ? Math.sin(q.n * t) : Math.cos(q.n * t)); },
        // projection d'une goutte gaussienne (largeur s) posée en (x, y)
        goutte(x, y, s, out) {
          const r = Math.min(0.995, Math.hypot(x, y)), t = Math.atan2(y, x);
          for (let ip = 0; ip < nP1; ip++) {
            const p = paires[ip], f = 2 * s * s * Math.exp(-0.5 * p.k * p.k * s * s);
            const v = p.k === 0 ? 0 : f * p.norme * (f > 1e-9 ? besselTous(nMax + 1, p.k * r, J)[p.n] : 0);
            out[p.i] = v * Math.cos(p.n * t); if (p.n) out[p.i + 1] = v * Math.sin(p.n * t);
          }
        },
        // le mur : moyenne de φ sur le bord (forçage du ménisque), nulle sauf pour n = 0
        mur: modes.map((q) => (q.n === 0 && q.k > 0 ? bord[paires.findIndex((u) => u.n === 0 && u.k === q.k)] * 2 : 0)),
      };
    }
    // rectangle [−ax, ax] × [−ay, ay], ax·ay = 1 : même échelle κ = k·R que le disque
    function baseRect(K1, K2, rapport) {
      const ax = Math.sqrt(rapport), ay = 1 / ax, NX = Math.ceil((K2 + 1.3 * K1) * ax / PI) + 6, NY = Math.ceil((K2 + 1.3 * K1) * ay / PI) + 6;
      const DX = Math.round(256 * Math.min(1.35, ax)), DY = Math.round(256 * Math.min(1.35, ay));
      const kx = PI / (2 * ax), ky = PI / (2 * ay), modes = [];
      const PX = Math.floor(K2 / kx), PY = Math.floor(K2 / ky);
      for (let q = 0; q <= PY; q++) for (let p = 0; p <= PX; p++) { const k = Math.hypot(p * kx, q * ky); if (k <= K2) modes.push({ n: p, m: q, k, s: 0 }); }
      modes.sort((a, b) => (a.k > K1) - (b.k > K1) || a.m - b.m || a.n - b.n);
      const N1 = modes.findIndex((q) => q.k > K1);
      const c = (p) => (p ? Math.SQRT2 : 1);
      const tabl = (P, N, d) => { const T = new Float64Array((P + 1) * N); for (let p = 0; p <= P; p++) for (let i = 0; i < N; i++) T[p * N + i] = c(p) * Math.cos(p * PI * (d ? i / (N - 1) : (i + 0.5) / N)); return T; };
      const Cx = tabl(PX, NX), Cy = tabl(PY, NY), Dx = tabl(PX, DX, 1), Dy = tabl(PY, DY, 1);
      const tmp = new Float64Array((PY + 1) * Math.max(NX, DX)), acc = new Float64Array(Math.max(DX * DY, NX * NY));
      function synth(a, nm, X, NXx, Y, NYy) {
        tmp.fill(0, 0, (PY + 1) * NXx); let qMax = 0;
        for (let i = 0; i < nm; i++) { const v = a[i]; if (v === 0) continue; const m = modes[i], o = m.m * NXx, u = m.n * NXx; if (m.m > qMax) qMax = m.m; for (let j = 0; j < NXx; j++) tmp[o + j] += v * X[u + j]; }
        acc.fill(0, 0, NXx * NYy);
        for (let q = 0; q <= qMax; q++) { const u = q * NYy, o = q * NXx; for (let l = 0; l < NYy; l++) { const y = Y[u + l], d = l * NXx; for (let j = 0; j < NXx; j++) acc[d + j] += y * tmp[o + j]; } }
      }
      function analyse(x, a, nm, tous) {
        const Q = tous ? PY : Math.min(PY, Math.floor(K1 / ky)); tmp.fill(0, 0, (Q + 1) * NX);
        for (let q = 0; q <= Q; q++) { const u = q * NY, o = q * NX; for (let l = 0; l < NY; l++) { const y = Cy[u + l] / NY, d = l * NX; for (let j = 0; j < NX; j++) tmp[o + j] += y * x[d + j]; } }
        for (let i = 0; i < nm; i++) { const m = modes[i]; if (m.k > kmax && i >= N1) { a[i] = 0; continue; } const o = m.m * NX, u = m.n * NX; let s = 0; for (let j = 0; j < NX; j++) s += tmp[o + j] * Cx[u + j]; a[i] = s / NX; }
      }
      const phi = (q, x, y) => c(q.n) * Math.cos(q.n * PI * (x + ax) / (2 * ax)) * c(q.m) * Math.cos(q.m * PI * (y + ay) / (2 * ay));
      let kmax = K2;
      return {
        forme: 'rect', modes, limite(k) { kmax = k; }, N: modes.length, N1, n: NX * NY, aire: 4, ax, ay, NX, NY,
        versGrille(a, b, x, y, tous) { const nm = tous ? modes.length : N1; synth(a, nm, Cx, NX, Cy, NY); x.set(acc.subarray(0, NX * NY)); if (y) { synth(b, nm, Cx, NX, Cy, NY); y.set(acc.subarray(0, NX * NY)); } },
        versSpectre(x, y, a, b, tous) { const nm = tous ? modes.length : N1; analyse(x, a, nm, tous); if (y) analyse(y, b, nm, tous); },
        lx: DX, ly: DY,
        vue(a, b, out, canal, tous, pasT) { const nm = tous ? modes.length : N1, L = DX * DY; synth(a, nm, Dx, DX, Dy, DY); for (let i = 0, j = canal; i < L; i++, j += pasT) out[j] = acc[i]; if (b) { synth(b, nm, Dx, DX, Dy, DY); for (let i = 0, j = canal + 1; i < L; i++, j += pasT) out[j] = acc[i]; } },
        evaluer(i, x, y) { return phi(modes[i], x, y); },
        goutte(x, y, s, out) { for (let i = 0; i < N1; i++) { const q = modes[i]; out[i] = q.k === 0 ? 0 : (2 * PI * s * s / 4) * Math.exp(-0.5 * q.k * q.k * s * s) * phi(q, x, y); } },
        mur: modes.map((q) => { const u = (q.m === 0 && q.n > 0 && q.n % 2 === 0) ? 1 / ax : 0, v = (q.n === 0 && q.m > 0 && q.m % 2 === 0) ? 1 / ay : 0; return Math.SQRT2 * (u + v); }),
      };
    }

    const bases = {};
    function base(forme, K1, K2) {
      const cle = forme + K1 + '/' + K2;
      return bases[cle] || (bases[cle] = forme === 'disque' ? baseDisque(K1, K2) : baseRect(K1, K2, forme === 'rect' ? 1.55 : 1));
    }

    /* ── la cuve ── */
    function creer(o) {
      o = o || {};
      const K1 = o.K1 || 50, K2 = o.K2 || 96;
      const P = Object.assign({ forme: 'disque', liquide: 'eau', rayon: 0.06, profondeur: 0.02, freq: 40, secousse: 0, menisque: 1, visco: 1, tension: 1, bruit: 1, autres: [] }, o.params || {});
      let B = base(P.forme, K1, K2), graine = (o.graine || 1) >>> 0;
      const alea = () => { graine = (graine + 0x6D2B79F5) >>> 0; let t = graine; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      let ar, ai, L, C, F, dtL = 0, temps = 0, ampVue = 0;
      const phys = {}, voix = [];
      function memoire() {
        const N = B.N, n = B.n; ar = new Float64Array(N); ai = new Float64Array(N);
        L = { a: new Float64Array(B.N1), b: new Float64Array(B.N1), c: new Float64Array(B.N1) };   // exponentielle linéaire
        C = {}; for (const k of ['s2r', 's2i', 's0i', 'rr', 'ri', 'r0', 'mr', 'mi', 'pr', 'pi', 'qr', 'q0', 'tr', 'ti', 'vr', 'vi', 'g']) C[k] = new Float64Array(N);
        F = {}; for (const k of ['r', 'i', 'ur', 'ui', 'u0', 'wr', 'wi']) F[k] = new Float64Array(n);
      }
      memoire();
      const liq = () => LIQUIDES[P.liquide] || LIQUIDES.eau;
      function omega2(k) { const l = liq(), s = l.sigma * P.tension / l.rho; return (G * k + s * k * k * k) * Math.tanh(k * P.profondeur); }
      function kDe(w) { let a = 1, b = 1e5; for (let i = 0; i < 60; i++) { const m = Math.sqrt(a * b); if (omega2(m) < w * w) a = m; else b = m; } return Math.sqrt(a * b); }
      function gamma(k, w) { const l = liq(), nu = l.nu * P.visco; if (k <= 0) return 0.5; const kh = 2 * k * P.profondeur; return 2 * nu * k * k + l.film * k * Math.sqrt(nu * w / 8) + (kh < 40 ? k * Math.sqrt(nu * w / 2) / Math.sinh(kh) : 0); }
      // tout ce qui dépend de la fréquence, de l'eau et de la cuve
      function regler(np) {
        const neuf = np && np.forme && np.forme !== P.forme; if (np) Object.assign(P, np);
        if (neuf) { B = base(P.forme, K1, K2); memoire(); }
        const R = P.rayon, w = PI * P.freq, k0 = kDe(w), l = liq(), sg = l.sigma * P.tension / l.rho, H = P.profondeur;
        const Lam = (k) => k * Math.tanh(k * H), L0 = Lam(k0), g0 = gamma(k0, w), Om = 2 * w;
        // seuil : le mode le plus facile à réveiller
        let ac = 1e9, best = 0;
        for (let i = 0; i < B.N1; i++) { const k = B.modes[i].k / R; if (k <= 0) continue; const f1 = Lam(k) / (4 * w), d = Math.sqrt(omega2(k)) - w, a = Math.hypot(gamma(k, w), d) / f1; if (a < ac) { ac = a; best = i; } }
        const acc = P.secousse * ac;
        // plusieurs notes à la fois (micro, musique) : chaque mode suit celle qui le réveille le mieux, dans son propre repère
        voix.length = 0; voix.push({ w, acc }); let kf = k0;
        for (const v of P.autres || []) if (v.freq > 0 && v.secousse > 0.02) { const wv = PI * v.freq, kv = kDe(wv); voix.push({ w: wv, acc: v.secousse * 4 * wv * gamma(kv, wv) / Lam(kv) }); if (v.secousse > 1) kf = Math.max(kf, kv); }
        phys.kf = kf; // la plus fine des ondes entretenues : c'est elle qui se brise la première
        Object.assign(phys, { k0, w, lambda: 2 * PI / k0, gamma: g0, seuil: ac, acc, mode: best, kR: k0 * R, couverte: k0 * R <= K1 * 0.985 });
        phys.f = L0 * acc / (4 * w);
        // interactions : S₂(q), S₀(q), réponse liée h₂(q), h₀(q), ménisque
        const men = P.menisque * 0.0005 * Math.min(1, 0.0324 / R) * R; // hauteur efficace du ménisque
        for (let i = 0; i < B.N; i++) {
          const q = B.modes[i].k / R, Lq = Lam(q), Gq = G + sg * q * q, c = k0 * k0 - q * q / 2;
          C.g[i] = gamma(q, w);
          const gq = gamma(q, Om) + 0.005 * w, sr = gq, si = Om; // s = 2iw + γ
          const n1 = w * (q * q / (2 * L0) - Lq), n2 = (w * w / 2) * (-1 + c / (L0 * L0)); // N1 = i·n1, N2 réel
          const dr = sr * sr - si * si + Lq * Gq, di = 2 * sr * si, dd = dr * dr + di * di;
          // R_h = (s·i n1 + Lq n2)/D ; R_φ = (s n2 − Gq i n1)/D
          let hr = -si * n1 + Lq * n2, hi = sr * n1, pr = sr * n2, pi = si * n2 - Gq * n1;
          let t = (hr * dr + hi * di) / dd; hi = (hi * dr - hr * di) / dd; hr = t;
          t = (pr * dr + pi * di) / dd; pi = (pi * dr - pr * di) / dd; pr = t;
          if (q === 0) { hr = hi = pr = pi = 0; }
          C.rr[i] = hr; C.ri[i] = hi;
          const r0 = q === 0 ? 0 : w * w * (1 - c / (L0 * L0)) / Gq; C.r0[i] = r0;
          const c1 = c - L0 * L0, c2 = q * q / 2 - L0 * Lq, c3 = -c2, cap = sg * c * c;
          // S₂ = ½{ c1·R_h·(−iw/L0) + c2·R_φ + i w L0 Lq − (iL0/w)[ c3·(−iw/L0)·R_φ − w²Lq + cap/2 ] }
          C.s2r[i] = (c1 * hi * w / L0 + c2 * pr - c3 * pr) / 2;
          C.s2i[i] = (-c1 * hr * w / L0 + c2 * pi - c3 * pi + 2 * w * L0 * Lq - L0 * cap / (2 * w)) / 2;
          C.s0i[i] = 0.5 * (c1 * r0 * w / L0 - L0 * cap / w) - w * k0 * k0;
          // ménisque : mur soumis à F
          const er = Lq * Gq - Om * Om, ei = 2 * gamma(q, Om) * Om, ee = er * er + ei * ei, fm = B.mur[i] * men * Lq * acc * 0.5;
          C.mr[i] = q === 0 ? 0 : fm * er / ee; C.mi[i] = q === 0 ? 0 : -fm * ei / ee;
        }
        dtL = 0; prete = false; B.limite(2.04 * k0 * R + 1); return phys;
      }
      function lineaire(dt) {
        if (dt === dtL) return; dtL = dt; const R = P.rayon, w = phys.w;
        for (let i = 0; i < B.N1; i++) {
          const k = B.modes[i].k / R; if (k === 0) { L.a[i] = 0; L.b[i] = L.c[i] = 0; continue; }
          const om = Math.sqrt(omega2(k)), Lk = k * Math.tanh(k * P.profondeur);
          let d = om - w, f = Lk * phys.acc / (4 * w);
          if (voix.length > 1) { let m = f - Math.hypot(C.g[i], d); for (let v = 1; v < voix.length; v++) { const dv = om - voix[v].w, fv = Lk * voix[v].acc / (4 * voix[v].w), mv = fv - Math.hypot(C.g[i], dv); if (mv > m) { m = mv; d = dv; f = fv; } } }
          const s2 = f * f - d * d, e = Math.exp(-C.g[i] * dt);
          let ch, sh; if (s2 > 1e-12) { const s = Math.sqrt(s2); ch = Math.cosh(s * dt); sh = Math.sinh(s * dt) / s; } else if (s2 < -1e-12) { const s = Math.sqrt(-s2); ch = Math.cos(s * dt); sh = Math.sin(s * dt) / s; } else { ch = 1; sh = dt; }
          L.a[i] = e * ch; L.b[i] = e * sh * (f - d); L.c[i] = e * sh * (f + d);   // x' = a x + b y ; y' = c x + a y
        }
      }
      function appliquerL() { const N1 = B.N1; for (let i = 0; i < N1; i++) { const x = ar[i], y = ai[i]; ar[i] = L.a[i] * x + L.b[i] * y; ai[i] = L.c[i] * x + L.a[i] * y; } }
      // terme non linéaire en (xr, xi) → (nr, ni) ; garde les spectres liés pour l'affichage
      function nonLin(xr, xi, nr, ni) {
        const n = B.n, N = B.N, N1 = B.N1, k2 = phys.kf * phys.kf;
        B.versGrille(xr, xi, F.r, F.i, false);
        for (let j = 0; j < n; j++) { const r = F.r[j], i = F.i[j]; F.ur[j] = r * r - i * i; F.ui[j] = 2 * r * i; F.u0[j] = r * r + i * i; }
        B.versSpectre(F.ur, F.ui, C.pr, C.pi, true); B.versSpectre(F.u0, null, C.q0, null, true);
        for (let i = 0; i < N; i++) { const a = C.pr[i], b = C.pi[i]; C.tr[i] = C.s2r[i] * a - C.s2i[i] * b; C.ti[i] = C.s2r[i] * b + C.s2i[i] * a; C.vi[i] = C.s0i[i] * C.q0[i]; }
        B.versGrille(C.tr, C.ti, F.wr, F.wi, true); B.versGrille(C.vi, null, F.ur, null, true);
        const visq = phys.gamma * 0.9 * k2, casse = phys.w * 2.4 * k2 * k2;
        for (let j = 0; j < n; j++) {
          const r = F.r[j], i = F.i[j], a = F.wr[j], b = F.wi[j], v = F.ur[j], u = F.u0[j], am = u * visq + u * u * casse;
          F.wr[j] = r * a + i * b - i * v - am * r; F.wi[j] = r * b - i * a + r * v - am * i;
        }
        B.versSpectre(F.wr, F.wi, nr, ni, false);
        for (let i = N1; i < N; i++) nr[i] = ni[i] = 0;
      }
      const n1r = new Float64Array(8192), n1i = new Float64Array(8192), yr = new Float64Array(8192), yi = new Float64Array(8192), gt = new Float64Array(8192);
      let prete = false;
      function pas(dt) {
        const N1 = B.N1;
        lineaire(dt);
        // facteur intégrant exact pour la partie raide, Adams-Bashforth d'ordre 2 pour l'autre : une seule évaluation par pas
        nonLin(ar, ai, n1r, n1i);
        const c1 = prete ? 1.5 * dt : dt, c0 = prete ? -0.5 * dt : 0;
        for (let i = 0; i < N1; i++) {
          const x0 = yr[i], y0 = yi[i]; // E·N(n−1)
          const x = ar[i] + c1 * n1r[i] + c0 * x0, y = ai[i] + c1 * n1i[i] + c0 * y0;
          ar[i] = L.a[i] * x + L.b[i] * y; ai[i] = L.c[i] * x + L.a[i] * y;
          yr[i] = L.a[i] * n1r[i] + L.b[i] * n1i[i]; yi[i] = L.c[i] * n1r[i] + L.a[i] * n1i[i];
        }
        prete = true;
        // l'agitation minuscule de l'air et de la table : le germe d'où naît la figure
        const b = P.bruit * 4e-5 * P.rayon * Math.sqrt(dt);
        let e = 0;
        for (let i = 1; i < N1; i++) { ar[i] += b * (alea() - 0.5); ai[i] += b * (alea() - 0.5); e += ar[i] * ar[i] + ai[i] * ai[i]; }
        if (!(e < 1e6)) { ar.fill(0); ai.fill(0); e = 0; prete = false; }
        ampVue = Math.sqrt(e); temps += dt;
      }
      // une perturbation (doigt, goutte) : creux gaussien, x, y en rayons de cuve, hauteur en mètres
      function goutte(x, y, s, h, phase) {
        B.goutte(x, y, s, gt); const c = 0.5 * h * Math.cos(phase || 0), d = -0.5 * h * Math.sin(phase || 0);
        for (let i = 1; i < B.N1; i++) { ar[i] += c * gt[i]; ai[i] += d * gt[i]; }
      }
      // les champs à afficher, divisés par le rayon : A = (Re ψ, Im ψ, Re H₂, Im H₂) ; Z = h₀ (une valeur par point)
      function vue(A, Z) {
        const N = B.N, u = 1 / P.rayon;
        nonLin(ar, ai, n1r, n1i); // C.pr, C.pi, C.q0 à jour
        for (let i = 0; i < N; i++) {
          const a = C.pr[i], b = C.pi[i];
          C.tr[i] = u * (C.rr[i] * a - C.ri[i] * b + C.mr[i]); C.ti[i] = u * (C.rr[i] * b + C.ri[i] * a + C.mi[i]); C.vi[i] = u * C.r0[i] * C.q0[i];
          C.vr[i] = u * ar[i]; C.qr[i] = u * ai[i];
        }
        B.vue(C.vr, C.qr, A, 0, false, 4); B.vue(C.tr, C.ti, A, 2, true, 4); if (Z) B.vue(C.vi, null, Z, 0, true, 1);
      }
      // accélération critique à la fréquence F, et celle d'une cuve sans bords (accord parfait) : leur rapport dit si une figure est « juste »
      function seuil(freq) {
        const w = PI * freq, k0 = kDe(w), R = P.rayon; let ac = 1e9, im = 0;
        for (let i = 0; i < B.N1; i++) { const k = B.modes[i].k / R; if (k <= 0 || Math.abs(k / k0 - 1) > 0.25) continue; const a = 4 * w * Math.hypot(gamma(k, w), Math.sqrt(omega2(k)) - w) / (k * Math.tanh(k * P.profondeur)); if (a < ac) { ac = a; im = i; } }
        return { ac, ideal: 4 * w * gamma(k0, w) / (k0 * Math.tanh(k0 * P.profondeur)), mode: im };
      }
      regler();
      return {
        seuil, P, phys, regler, pas, goutte, vue, gamma, omega2, kDe,
        get B() { return B; }, get ar() { return ar; }, get ai() { return ai; }, get temps() { return temps; }, get rms() { return ampVue; },
        effacer() { ar.fill(0); ai.fill(0); }, coefs: () => C,
        charger(r, i) { ar.fill(0); ai.fill(0); for (let j = 0; j < Math.min(r.length, B.N1); j++) { ar[j] = r[j]; ai[j] = i[j]; } },
        // phase θ où la surface est la plus haute : −½ arg Σψ²
        crete() { let a = 0, b = 0; for (let i = 0; i < B.N1; i++) { a += ar[i] * ar[i] - ai[i] * ai[i]; b += 2 * ar[i] * ai[i]; } return -0.5 * Math.atan2(b, a); },
        // les modes les plus forts
        dominants(n) { const t = []; for (let i = 0; i < B.N1; i++) t.push([Math.hypot(ar[i], ai[i]), i]); t.sort((a, b) => b[0] - a[0]); return t.slice(0, n || 4).map(([a, i]) => ({ n: B.modes[i].n, m: B.modes[i].m, k: B.modes[i].k, a })); },
      };
    }

    /* ── service : un message, une réponse (le même code dans le Worker et, à défaut, dans la page) ──
       { params?, charger?: {r, i}, effacer?, n, dt, gouttes: [[x, y, largeur, hauteur, phase]], A?, Z? (tampons rendus), courbe? } */
    function serveur() {
      let c = null, cle = '';
      return function (m) {
        if (!c) c = creer({ graine: m.graine || 1, params: m.params }); else if (m.params) c.regler(m.params);
        if (m.effacer) c.effacer();
        if (m.charger) c.charger(m.charger.r, m.charger.i);
        if (m.semer) { const g = m.semer.g, k = m.semer.c * 1e-5 * c.P.rayon; for (let i = 0; i < g.length; i += 3) if (g[i] < c.B.N1) { c.ar[g[i]] += g[i + 1] * k; c.ai[g[i]] += g[i + 2] * k; } }
        const g = m.gouttes || [], n = m.n || 0;
        for (let i = 0; i < n; i++) { for (let j = 0; j < g.length; j++) if (Math.floor(j * n / g.length) === i) c.goutte(...g[j]); c.pas(m.dt); }
        const B = c.B, L = B.lx * B.ly, A = m.A && m.A.length === L * 4 ? m.A : new Float32Array(L * 4), Z = m.Z && m.Z.length === L ? m.Z : new Float32Array(L);
        c.vue(A, Z);
        const r = { A, Z, lx: B.lx, ly: B.ly, forme: B.forme === 'disque' ? 'disque' : c.P.forme, ax: B.ax || 1, ay: B.ay || 1, r: Float32Array.from(c.ar.subarray(0, B.N1)), i: Float32Array.from(c.ai.subarray(0, B.N1)), pente: c.rms * 2 * c.phys.k0, crete: c.crete(), phys: Object.assign({}, c.phys), dominants: c.dominants(4), marque: m.marque };
        // courbe de réponse sur la plage (accord avec un mode de la cuve), recalculée quand la cuve change
        const k = [c.P.forme, c.P.liquide, c.P.rayon, c.P.profondeur, c.P.tension, c.P.visco, m.courbe].join();
        if (m.courbe && k !== cle) {
          cle = k; const q = 480, [a, b] = m.courbe, f = new Float32Array(q), v = new Float32Array(q), mo = [];
          for (let i = 0; i < q; i++) { f[i] = a * Math.pow(b / a, i / (q - 1)); const s = c.seuil(f[i]); v[i] = Math.min(1, s.ideal / s.ac); mo.push(B.modes[s.mode].n, B.modes[s.mode].m); }
          r.courbe = { f, v, mo };
        }
        return r;
      };
    }
    return { creer, serveur, LIQUIDES, besselTous, base };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = SOLVEUR; return; }
  const CY = (racine.CY = racine.CY || {}); CY.CUVE_SOLVEUR = SOLVEUR;
})(typeof window !== 'undefined' ? window : globalThis);
