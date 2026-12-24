/* Les Îles de la casserole · convection du manteau (IL.manteau).
   Une couronne à deux dimensions aux proportions de la Terre (noyau à 3480 km, surface à 6371 km). Le manteau est de la
   roche SOLIDE qui flue : inertie nulle (nombre de Prandtl infini), équations de Stokes, approximation de Boussinesq.

     0 = −∇p + ∇·(2 η(r) ε) + Ra T r̂        ∇·u = 0        ∂T/∂t + u·∇T = ∇²T + Q

   La viscosité ne dépend que de la profondeur (litosphère raide, asthénosphère molle, manteau inférieur plus visqueux) :
   chaque harmonique en angle se résout seule, exactement (différences finies à cinq diagonales, factorisées une fois).
   Limites : surfaces glissantes, T = 1 au contact du noyau, T = 0 en surface. Transport semi-lagrangien bicubique,
   diffusion radiale implicite. Longueurs en épaisseurs de manteau (2891 km), temps en d²/κ (265 milliards d'années).
   Approximations assumées : deux dimensions, pas de plaques rigides, pas de changements de phase, viscosité sans effet
   latéral de la température. Le noyau n'est pas calculé. */
(function (IL) {
  'use strict';
  const RI = 3480 / 2891, RO = 6371 / 2891, AN = 265e9;   // d²/κ avec κ = 1e-6 m²/s

  /* transformée de Fourier rapide, base 2, en place */
  function fft(n) {
    const co = new Float64Array(n / 2), si = new Float64Array(n / 2), rev = new Uint32Array(n), b = Math.log2(n);
    for (let i = 0; i < n / 2; i++) { co[i] = Math.cos(2 * Math.PI * i / n); si[i] = Math.sin(2 * Math.PI * i / n); }
    for (let i = 0; i < n; i++) { let r = 0; for (let j = 0; j < b; j++) if (i >> j & 1) r |= 1 << (b - 1 - j); rev[i] = r; }
    return function (re, im, inv) {
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let m = 2; m <= n; m <<= 1) { const h = m >> 1, p = n / m; for (let i = 0; i < n; i += m) for (let j = 0, k = 0; j < h; j++, k += p) { const c = co[k], s = inv ? si[k] : -si[k], a = i + j, d = a + h, x = re[d] * c - im[d] * s, y = re[d] * s + im[d] * c; re[d] = re[a] - x; im[d] = im[a] - y; re[a] += x; im[a] += y; } }
      if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
    };
  }

  function creer(o) {
    o = Object.assign({ nt: 1024, nr: 81, serre: 0.72 }, o);
    const nt = o.nt, nr = o.nr, n = nr - 1, F = fft(nt), KM = nt / 2 - 1;
    /* rayon ↔ indice : mailles serrées près des deux limites */
    const rDe = (s) => RI + s - o.serre * Math.sin(2 * Math.PI * s) / (2 * Math.PI);
    const r = new Float64Array(nr), rm = new Float64Array(n), h = new Float64Array(n);
    for (let i = 0; i < nr; i++) r[i] = rDe(i / n); for (let i = 0; i < n; i++) { rm[i] = 0.5 * (r[i] + r[i + 1]); h[i] = r[i + 1] - r[i]; }
    const NS = 2048, inv = new Float32Array(NS + 1); { let s = 0; for (let i = 0; i <= NS; i++) { const c = RI + i / NS; while (s < 1 && rDe(s) < c) s += 1e-5; inv[i] = Math.min(1, s) * n; } }
    const M = { nt, nr, r, RI, RO, T: new Float32Array(nt * nr), ur: new Float32Array(nt * nr), ut: new Float32Array(nt * nr), temps: 0, pas: 0, loi: { Ra: 6e6, Q: 9, litho: 6, astheno: 0.12, bas: 4 }, vmax: 0, rDe, indice: inv, dt: 0 };
    const T2 = new Float32Array(nt * nr);
    let LU = null;

    function viscosite(x) { // x : rayon ; profondeurs réelles 100 km, 660 km
      const L = M.loi; if (L.uniforme) return 1; const p = (RO - x) * 2891, d = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
      let e = Math.log(L.litho); e += (Math.log(L.astheno) - e) * d(70, 170, p); e += (Math.log(1) - e) * d(300, 420, p); e += (Math.log(L.bas) - e) * d(600, 720, p); e += (Math.log(L.bas * 0.25) - e) * d(2650, 2850, p);
      return Math.exp(e);
    }
    /* opérateur d'une harmonique k, par élimination de la vitesse tangentielle et de la pression ; inconnues U_1 … U_{n−1} */
    function preparer() {
      const en = Array.from(r, viscosite), em = Array.from(rm, viscosite); LU = new Float64Array((KM + 1) * nr * 5);
      const V = new Float64Array(n * 2), Sg = new Float64Array(nr * 3), P = new Float64Array(n * 4);
      for (let k = 1; k <= KM; k++) {
        // V(i+½) = a U_i + b U_{i+1}
        for (let i = 0; i < n; i++) { V[i * 2] = -r[i] / (k * h[i]); V[i * 2 + 1] = r[i + 1] / (k * h[i]); }
        // σ_i = η (V' − V/r + k U/r) aux nœuds intérieurs, coefficients sur U_{i−1}, U_i, U_{i+1}
        Sg.fill(0);
        for (let i = 1; i < n; i++) { const H = rm[i] - rm[i - 1], a = (r[i] - rm[i - 1]) / H, cp = 1 / H - a / r[i], cm = -1 / H - (1 - a) / r[i]; Sg[i * 3] = en[i] * cm * V[i * 2 - 2]; Sg[i * 3 + 1] = en[i] * (cm * V[i * 2 - 1] + cp * V[i * 2] + k / r[i]); Sg[i * 3 + 2] = en[i] * cp * V[i * 2 + 1]; }
        // P(i+½) = (1/(k r)) (r²σ)' + 2η (U − kV)/r, coefficients sur U_{i−1} … U_{i+2}
        P.fill(0);
        for (let i = 0; i < n; i++) { const c = 1 / (k * rm[i] * h[i]), a1 = r[i + 1] * r[i + 1] * c, a0 = r[i] * r[i] * c; for (let j = 0; j < 3; j++) { P[i * 4 + 1 + j] += a1 * Sg[(i + 1) * 3 + j]; P[i * 4 + j] -= a0 * Sg[i * 3 + j]; } const g = 2 * em[i] / rm[i]; P[i * 4 + 1] += g * (0.5 - k * V[i * 2]); P[i * 4 + 2] += g * (0.5 - k * V[i * 2 + 1]); }
        const B = k * nr * 5;
        for (let i = 1; i < n; i++) {
          const w = B + i * 5, H = rm[i] - rm[i - 1], c = [0, 0, 0, 0, 0];
          const dp = 2 * em[i] * rm[i] / (h[i] * H * r[i]), dm = 2 * em[i - 1] * rm[i - 1] / (h[i - 1] * H * r[i]); c[3] += dp; c[2] -= dp + dm; c[1] += dm;
          for (let j = 0; j < 3; j++) c[1 + j] -= k * Sg[i * 3 + j] / r[i];
          const g = 2 * en[i] / (r[i] * r[i]), a = (r[i] - rm[i - 1]) / H; c[2] -= g; c[2] += g * k * (a * V[i * 2] + (1 - a) * V[i * 2 - 1]); c[3] += g * k * a * V[i * 2 + 1]; c[1] += g * k * (1 - a) * V[i * 2 - 2];
          for (let j = 0; j < 4; j++) { c[1 + j] -= P[i * 4 + j] / H; c[j] += P[(i - 1) * 4 + j] / H; }
          for (let j = 0; j < 5; j++) LU[w + j] = c[j];
          if (i === 1) { LU[w] = LU[w + 1] = 0; } if (i === 2) LU[w] = 0; if (i === n - 1) { LU[w + 3] = LU[w + 4] = 0; } if (i === n - 2) LU[w + 4] = 0;
        }
        // factorisation en bande, sans pivot
        for (let i = 1; i < n; i++) { const w = B + i * 5; for (let q = 1; q <= 2; q++) { if (i + q >= n) break; const z = B + (i + q) * 5, m = LU[z + 2 - q] / LU[w + 2]; LU[z + 2 - q] = m; for (let j = 1; j <= 2; j++) LU[z + 2 - q + j] -= m * LU[w + 2 + j]; } }
      }
    }
    M.preparer = preparer; M.viscosite = viscosite;

    /* vitesses exactes pour la température présente ; travaille par morceaux (générateur) pour ne jamais bloquer l'image */
    const Re = new Float64Array(nt * nr), Im = new Float64Array(nt * nr), re = new Float64Array(nt), im = new Float64Array(nt);
    const VR = new Float64Array(nt * nr), VI = new Float64Array(nt * nr);
    function* vitesses() {
      if (!LU) preparer();
      for (let i = 1; i < n; i++) { const b = i * nt; for (let j = 0; j < nt; j++) { re[j] = M.T[b + j]; im[j] = 0; } F(re, im, false); for (let k = 0; k <= KM; k++) { Re[k * nr + i] = -M.loi.Ra * re[k]; Im[k * nr + i] = -M.loi.Ra * im[k]; } if ((i & 15) === 0) yield; }
      for (let k = 1; k <= KM; k++) {
        const B = k * nr * 5, a = k * nr;
        for (const X of [Re, Im]) {
          X[a] = 0; X[a + n] = 0;
          for (let i = 1; i < n; i++) { const w = B + i * 5; let s = X[a + i]; if (i > 1) s -= LU[w + 1] * X[a + i - 1]; if (i > 2) s -= LU[w] * X[a + i - 2]; X[a + i] = s; }
          for (let i = n - 1; i > 0; i--) { const w = B + i * 5; let s = X[a + i]; if (i < n - 1) s -= LU[w + 3] * X[a + i + 1]; if (i < n - 2) s -= LU[w + 4] * X[a + i + 2]; X[a + i] = s / LU[w + 2]; }
        }
        // u_θ = i V : V aux milieux ramené aux nœuds
        for (let i = 0; i <= n; i++) {
          let vr, vi; const m = (j, X) => (r[j + 1] * X[a + j + 1] - r[j] * X[a + j]) / (k * h[j]);
          if (i === 0) { vr = m(0, Re) * r[0] / rm[0]; vi = m(0, Im) * r[0] / rm[0]; } else if (i === n) { vr = m(n - 1, Re) * r[n] / rm[n - 1]; vi = m(n - 1, Im) * r[n] / rm[n - 1]; }
          else { const t = (r[i] - rm[i - 1]) / (rm[i] - rm[i - 1]); vr = (1 - t) * m(i - 1, Re) + t * m(i, Re); vi = (1 - t) * m(i - 1, Im) + t * m(i, Im); }
          VR[a + i] = -vi; VI[a + i] = vr;
        }
        if ((k & 63) === 0) yield;
      }
      let vm = 0;
      for (let i = 0; i <= n; i++) {
        // deux transformées réelles en une : u_r + i u_θ
        re.fill(0); im.fill(0);
        for (let k = 1; k <= KM; k++) { const a = k * nr + i, ar = Re[a], ai = Im[a], br = VR[a], bi = VI[a]; re[k] = ar - bi; im[k] = ai + br; re[nt - k] = ar + bi; im[nt - k] = -ai + br; }
        F(re, im, true); const b = i * nt; for (let j = 0; j < nt; j++) { M.ur[b + j] = re[j]; M.ut[b + j] = im[j]; const v = re[j] * re[j] + im[j] * im[j]; if (v > vm) vm = v; }
        if ((i & 15) === 0) yield;
      }
      M.vmax = Math.sqrt(vm);
    }
    const cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const ind = (x) => { const q = Math.max(0, Math.min(NS - 1e-3, (x - RI) * NS)), i = q | 0; return inv[i] + (inv[i + 1] - inv[i]) * (q - i); };
    const bas = new Float64Array(nr), dia = new Float64Array(nr), hau = new Float64Array(nr);
    /* un pas de temps complet, par morceaux */
    M.avance = function* (cfl) {
      yield* vitesses();
      const dth = 2 * Math.PI / nt, dt = M.dt = Math.min(2.2e-5, (cfl || 1.6) * dth * 1.7 / Math.max(M.vmax, 1)), T = M.T, Q = M.loi.Q;
      for (let i = 1; i < n; i++) {
        const b = i * nt, ri = r[i], kt = dt / (ri * ri * dth * dth);
        for (let j = 0; j < nt; j++) {
          let x = ri - 0.5 * dt * M.ur[b + j], y = j - 0.5 * dt * M.ut[b + j] / (ri * dth);
          let p = ind(x), a = Math.min(n - 1, p | 0), f = p - a, c = Math.floor(y), g = y - c, j0 = (c + nt) & (nt - 1), j1 = (j0 + 1) & (nt - 1), q = a * nt;
          const w00 = (1 - f) * (1 - g), w01 = (1 - f) * g, w10 = f * (1 - g), w11 = f * g;
          const vr = M.ur[q + j0] * w00 + M.ur[q + j1] * w01 + M.ur[q + nt + j0] * w10 + M.ur[q + nt + j1] * w11, vt = M.ut[q + j0] * w00 + M.ut[q + j1] * w01 + M.ut[q + nt + j0] * w10 + M.ut[q + nt + j1] * w11;
          y = j - dt * vt / (x * dth); x = ri - dt * vr;
          p = ind(x); a = Math.min(n - 1, p | 0); f = p - a; c = Math.floor(y); g = y - c; j0 = (c + nt) & (nt - 1); j1 = (j0 + 1) & (nt - 1); const jm = (j0 - 1 + nt) & (nt - 1), j2 = (j0 + 2) & (nt - 1);
          const q1 = a * nt, q2 = q1 + nt, q0 = a > 0 ? q1 - nt : q1, q3 = a < n - 1 ? q2 + nt : q2;
          const L0 = cub(T[q0 + jm], T[q0 + j0], T[q0 + j1], T[q0 + j2], g), L1 = cub(T[q1 + jm], T[q1 + j0], T[q1 + j1], T[q1 + j2], g), L2 = cub(T[q2 + jm], T[q2 + j0], T[q2 + j1], T[q2 + j2], g), L3 = cub(T[q3 + jm], T[q3 + j0], T[q3 + j1], T[q3 + j2], g);
          let v = cub(L0, L1, L2, L3, f); const mi = Math.min(T[q1 + j0], T[q1 + j1], T[q2 + j0], T[q2 + j1]), ma = Math.max(T[q1 + j0], T[q1 + j1], T[q2 + j0], T[q2 + j1]); v = v < mi ? mi : v > ma ? ma : v;
          T2[b + j] = v + kt * (T[b + ((j + 1) & (nt - 1))] - 2 * T[b + j] + T[b + ((j - 1) & (nt - 1))]) + dt * Q;
        }
        if ((i & 7) === 0) yield;
      }
      // diffusion radiale implicite (Thomas), limites à température fixée
      for (let i = 1; i < n; i++) { const H = rm[i] - rm[i - 1], a = dt * rm[i - 1] / (h[i - 1] * H * r[i]), c = dt * rm[i] / (h[i] * H * r[i]); bas[i] = -a; hau[i] = -c; dia[i] = 1 + a + c; }
      const cp = new Float64Array(nr); let m = dia[1]; for (let i = 1; i < n; i++) { if (i > 1) m = dia[i] - bas[i] * cp[i - 1]; cp[i] = hau[i] / m; dia[i] = m; }
      for (let j = 0; j < nt; j++) { T2[j] = 1; T2[n * nt + j] = 0; }
      for (let i = 1; i < n; i++) { const b = i * nt, d = 1 / dia[i], a = bas[i]; for (let j = 0; j < nt; j++) T2[b + j] = (T2[b + j] - a * T2[b - nt + j]) * d; }
      for (let i = n - 1; i > 0; i--) { const b = i * nt, c = cp[i]; for (let j = 0; j < nt; j++) T2[b + j] -= c * T2[b + nt + j]; }
      M.T.set(T2); M.temps += dt; M.pas++;
    };
    M.pasEntier = function (k, cfl) { for (let i = 0; i < (k || 1); i++) for (const _ of M.avance(cfl)); };
    M.vitesses = () => { for (const _ of vitesses()); };
    M.neuf = function (graine, T0) { const al = IL.noyau.alea(graine || 3), ph = Array.from({ length: 24 }, () => [al() * 6.283, al()]); const onde = new Float64Array(nt); for (let j = 0; j < nt; j++) { const th = j / nt * 6.2831853; for (let k = 0; k < 24; k++) onde[j] += ph[k][1] * Math.cos((k + 2) * th + ph[k][0]); }
      for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) { const s = r[i] - RI, e = onde[j]; const b = Math.exp(-s / 0.05), c = Math.exp(-(1 - s) / 0.05), T = T0 != null ? T0 : 0.5; M.T[i * nt + j] = i === 0 ? 1 : i === n ? 0 : T + (1 - T) * b - T * c + 0.012 * e * Math.sin(Math.PI * s); } M.temps = 0; M.pas = 0; };
    /* tache de chaleur (ou de froid) : t angle, x rayon (unités du manteau) */
    M.tache = function (t, x, l, d) { for (let i = 1; i < n; i++) for (let j = 0; j < nt; j++) { let a = j / nt * 6.2831853 - t; a = Math.atan2(Math.sin(a), Math.cos(a)); const e = (a * r[i]) ** 2 + (r[i] - x) ** 2; if (e < l * l * 7) { const k = i * nt + j; M.T[k] = Math.max(0, Math.min(1.1, M.T[k] + d * Math.exp(-e / (l * l)))); } } };
    M.flux = function () { let a = 0, b = 0; for (let j = 0; j < nt; j++) { a += (1 - M.T[nt + j]) / h[0]; b += M.T[(n - 1) * nt + j] / h[n - 1]; } const ref = 1 / Math.log(RO / RI); return { noyau: a / nt * RI / ref, surface: b / nt * RO / ref }; };
    M.annees = () => M.temps * AN;
    M.neuf(3);
    return M;
  }
  IL.manteau = { creer, RI, RO, AN };
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);
