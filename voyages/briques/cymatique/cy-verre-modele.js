/* La Note qu'on peut ramasser — les verres : formes, hauteur de note, frottement, rides (calcul pur, sans affichage ; Node ou page).

   Hauteur : A. P. French, « In vino veritas: a study of wineglass acoustics », Am. J. Phys. 51, 688 (1983). Mode à quatre lobes (n = 2) :
     f₀ = (1/2π)·√(3E/5ρv)·(a/R²)·√(1 + (4/3)(R/H)⁴) ;   avec de l'eau jusqu'à d : (f₀/f)² = 1 + (α/5)·(ρe R)/(ρv a)·(d/H)⁴, α ≈ 1,25.
     E, ρv : module et masse volumique du cristal ; a : épaisseur au bord ; R : rayon ; H : hauteur du calice.
   Frottement : le doigt colle et glisse ; l'amplitude du bord monte jusqu'à ce que sa vitesse égale celle du doigt, puis décroît en τ = Q/(πf).
     Le doigt est sur un nœud du mouvement radial : les quatre lobes tournent avec lui.
   Son venu d'ailleurs : réponse d'oscillateur à chaque composante, courbe de résonance élargie (Q ramené à 45, dit dans les notes) pour être trouvée au doigt.
   Rides du liquide : 1) forcées à f par la paroi, h = C(r)·cos 2θ, C(r) = J₂(κr)/J₂(κR), κ complexe (dispersion capillaire-gravitaire et amortissement) ;
     2) ondes de bord à f/2, de Faraday, quand l'accélération de la paroi dépasse un seuil : enveloppe complexe sur le pourtour,
        B' = −γB + g|sin 2θ|B* + D ∂²B/∂s² − β|B|²B. Elles forment les quatre couronnes striées que l'on voit sur les photographies. */
(function (racine) {
  'use strict';
  const FORMES = new Map();
  function MODELE() {
    const PI = Math.PI, U = 0.05; // une unité de scène = 5 cm
    const CRISTAL = { E: 6.2e10, rho: 3000, Q: 1900 }, EAU = { rho: 998, sigma: 0.0728, nu: 1e-6, alpha: 1.25 };
    /* formes en unités de scène : contour extérieur du pied au bord, puis intérieur du bord au fond */
    const VERRES = [
      { id: 'ballon', nom: 'Le ballon', x: -1.22, z: -0.25, a: 1.35, niveau: 0.42, facettes: 0,
        dehors: [[0.02, 0.0], [0.62, 0.0], [0.66, 0.018], [0.64, 0.045], [0.40, 0.085], [0.16, 0.16], [0.085, 0.30], [0.068, 0.60], [0.066, 1.00], [0.085, 1.36], [0.16, 1.52], [0.42, 1.66], [0.74, 1.94], [0.915, 2.36], [0.925, 2.78], [0.83, 3.20], [0.745, 3.50]],
        dedans: [[0.718, 3.50], [0.803, 3.20], [0.898, 2.78], [0.888, 2.37], [0.715, 1.98], [0.42, 1.73], [0.20, 1.645], [0.0, 1.625]] },
      { id: 'tulipe', nom: 'La tulipe', x: 1.08, z: 0.10, a: 1.4, niveau: 0.62, facettes: 0,
        dehors: [[0.02, 0.0], [0.56, 0.0], [0.60, 0.018], [0.58, 0.045], [0.34, 0.085], [0.14, 0.16], [0.075, 0.32], [0.058, 0.62], [0.058, 1.05], [0.075, 1.42], [0.15, 1.58], [0.40, 1.74], [0.66, 2.02], [0.775, 2.40], [0.755, 2.80], [0.70, 3.12], [0.672, 3.36]],
        dedans: [[0.645, 3.36], [0.673, 3.12], [0.728, 2.80], [0.748, 2.41], [0.635, 2.06], [0.40, 1.82], [0.19, 1.72], [0.0, 1.70]] },
      { id: 'coupe', nom: 'Le verre taillé', x: -0.10, z: 1.05, a: 1.9, niveau: 0.34, facettes: 10,
        dehors: [[0.02, 0.0], [0.60, 0.0], [0.64, 0.02], [0.62, 0.06], [0.36, 0.12], [0.17, 0.22], [0.12, 0.40], [0.15, 0.58], [0.19, 0.70], [0.13, 0.84], [0.11, 1.10], [0.15, 1.34], [0.36, 1.50], [0.60, 1.78], [0.715, 2.16], [0.745, 2.60], [0.755, 3.02], [0.765, 3.22]],
        dedans: [[0.728, 3.22], [0.718, 3.02], [0.705, 2.60], [0.668, 2.18], [0.54, 1.86], [0.33, 1.66], [0.16, 1.60], [0.0, 1.59]] },
      { id: 'flute', nom: 'La flûte', x: 2.02, z: -0.75, a: 1.25, niveau: 0.70, facettes: 6,
        dehors: [[0.02, 0.0], [0.50, 0.0], [0.54, 0.018], [0.52, 0.045], [0.30, 0.085], [0.12, 0.17], [0.07, 0.34], [0.055, 0.66], [0.06, 1.05], [0.10, 1.34], [0.22, 1.66], [0.36, 2.10], [0.46, 2.66], [0.505, 3.24], [0.515, 3.74], [0.50, 4.10]],
        dedans: [[0.475, 4.10], [0.49, 3.74], [0.48, 3.24], [0.433, 2.67], [0.33, 2.14], [0.19, 1.74], [0.09, 1.56], [0.0, 1.52]] },
    ];
    // courbe lisse par les points (Catmull-Rom centripète), n segments
    function lisser(p, n) {
      const o = [], P = [[2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]], ...p, [2 * p[p.length - 1][0] - p[p.length - 2][0], 2 * p[p.length - 1][1] - p[p.length - 2][1]]], m = p.length - 1;
      const dt = (a, b) => Math.max(1e-4, Math.pow(Math.hypot(a[0] - b[0], a[1] - b[1]), 0.5));
      for (let i = 0; i < m; i++) {
        const [a, b, c, d] = [P[i], P[i + 1], P[i + 2], P[i + 3]], t0 = 0, t1 = dt(a, b), t2 = t1 + dt(b, c), t3 = t2 + dt(c, d), k = Math.ceil(n / m);
        for (let j = 0; j < k; j++) {
          const t = t1 + (t2 - t1) * j / k, q = [0, 1].map((e) => {
            const A1 = (t1 - t) / (t1 - t0) * a[e] + (t - t0) / (t1 - t0) * b[e], A2 = (t2 - t) / (t2 - t1) * b[e] + (t - t1) / (t2 - t1) * c[e], A3 = (t3 - t) / (t3 - t2) * c[e] + (t - t2) / (t3 - t2) * d[e];
            const B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3;
            return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2;
          });
          o.push([Math.max(0, q[0]), q[1]]);
        }
      }
      o.push(p[m].slice()); return o;
    }
    // champ de distance signé du profil (r, y), et intérieur du calice ; tableau RGBA (d, cavité, 0, 1)
    function profil(V, W, H) { const g = tracer(V, W, H); let r; do r = g.next(); while (!r.done); return r.value; }
    function* tracer(V, W, H) {
      const de = lisser(V.dehors, 260), di = lisser(V.dedans, 170), haut = V.dehors[V.dehors.length - 1][1], bord = V.dehors[V.dehors.length - 1][0], ri = V.dedans[0][0];
      let rm = 0; for (const p of de) rm = Math.max(rm, p[0]);
      const Rb = rm + 0.06, Ht = haut + 0.06, y0 = -0.03;
      // la lèvre : demi-cercle entre dehors et dedans
      const rl = (bord - ri) / 2, levre = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI; levre.push([bord - rl + Math.cos(a) * rl, haut + Math.sin(a) * rl]); }
      const chaines = [de.concat(levre.slice(0, 6)), levre.slice(5).concat(di), [[0, 0], [0.02, 0]].concat(de.slice(0, 2))];
      const contour = de.concat(levre, di);
      const ligne = (pts, y) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if ((a[1] - y) * (b[1] - y) <= 0 && Math.abs(a[1] - b[1]) > 1e-9) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return -1; };
      const T = new Float32Array(W * H * 4), fondY = V.dedans[V.dedans.length - 1][1];
      // chaque chaîne : sommets à plat ; recherche grossière (un sommet sur cinq), puis exacte autour du plus proche, seulement près de la matière
      const Q = chaines.map((c) => Float64Array.from(c.flat()));
      for (let j = 0; j < H; j++) {
        const y = y0 + (j + 0.5) / H * (Ht - y0), xs = []; // croisements de la ligne avec le contour, pour le signe
        for (let i = 1; i < contour.length; i++) { const a = contour[i - 1], b = contour[i]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
        const rInt = y > fondY && y < haut ? Math.max(0, ligne(di, y)) : 0;
        for (let i = 0; i < W; i++) {
          const x = (i + 0.5) / W * Rb; let d2 = 1e9;
          for (const c of Q) {
            const nc = c.length >> 1; let m = 1e9, k = 0; for (let q = 0; q < nc; q += 5) { const u = x - c[2 * q], v = y - c[2 * q + 1], e = u * u + v * v; if (e < m) { m = e; k = q; } }
            if (m > 0.09 && m > d2) continue;
            for (let q = Math.max(1, k - 6), f = Math.min(nc - 1, k + 7); q <= f; q++) { const ax = c[2 * q - 2], ay = c[2 * q - 1], ux = c[2 * q] - ax, uy = c[2 * q + 1] - ay, px = x - ax, py = y - ay; let t = (px * ux + py * uy) / (ux * ux + uy * uy + 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - ux * t, v = py - uy * t, e = u * u + v * v; if (e < d2) d2 = e; }
          }
          let n = 0; for (const u of xs) if (u > x) n++;
          const o = (j * W + i) * 4, d = Math.sqrt(d2); T[o] = n & 1 ? -d : d; T[o + 1] = x < rInt ? 1 : 0; T[o + 3] = 1;
        }
        yield;
      }
      return { T, W, H, Rb, Ht, y0, haut, bord, fondY, interieur: (y) => Math.max(0, ligne(di, y)) };
    }
    /* hauteur de la note ; V.a en mm, remplissage 0..1 du calice */
    function mesure(V, G) {
      const R = Math.max(...V.dehors.map((p) => p[1] > G.fondY ? p[0] : 0)) * U, H = (G.haut - G.fondY) * U, a = V.a / 1000;
      const f0 = Math.sqrt(3 * CRISTAL.E / (5 * CRISTAL.rho)) / (2 * PI) * a / (R * R) * Math.sqrt(1 + 4 / 3 * Math.pow(R / H, 4));
      return { R, H, a, f0, f: (n) => f0 / Math.sqrt(1 + EAU.alpha / 5 * EAU.rho * R / (CRISTAL.rho * a) * Math.pow(Math.max(0, Math.min(1, n)), 4)) };
    }
    const omega = (k) => Math.sqrt(9.81 * k + EAU.sigma / EAU.rho * k * k * k);
    function kDe(w) { let a = 1, b = 1e5; for (let i = 0; i < 60; i++) { const m = Math.sqrt(a * b); if (omega(m) < w) a = m; else b = m; } return a; }
    const amorti = (k, w) => 2 * EAU.nu * k * k + 0.75 * k * Math.sqrt(EAU.nu * w / 8);
    // C(r) = J₂(κr)/J₂(κR) à argument complexe (récurrence descendante) ; r de 0 à R, n points ; paires (re, im)
    function rides(f, R, n) {
      const w = 2 * PI * f, k = kDe(w), g = amorti(k, w), cg = (9.81 + 3 * EAU.sigma / EAU.rho * k * k) / (2 * w), al = g / cg, o = new Float32Array(n * 4);
      const J2 = (zr, zi) => { const m2 = zr * zr + zi * zi; if (m2 < 1e-10) return [0, 0];
        const N = 2 * Math.ceil((Math.sqrt(m2) + 20 + 3 * Math.cbrt(m2)) / 2), ir = 2 * zr / m2, ii = -2 * zi / m2; let pr = 0, pi = 0, br = 1e-30, bi = 0, sr = 0, si = 0, r2 = 0, i2 = 0;
        for (let q = N; q > 0; q--) { const cr = q * ir, ci = q * ii, mr = cr * br - ci * bi - pr, mi = cr * bi + ci * br - pi; pr = br; pi = bi; br = mr; bi = mi; if (Math.abs(br) + Math.abs(bi) > 1e150) { const e = 1e-150; br *= e; bi *= e; pr *= e; pi *= e; sr *= e; si *= e; r2 *= e; i2 *= e; } if (q - 1 === 2) { r2 = br; i2 = bi; } if ((q - 1) % 2 === 0) { const c = q - 1 === 0 ? 1 : 2; sr += c * br; si += c * bi; } }
        const d = sr * sr + si * si; return [(r2 * sr + i2 * si) / d, (i2 * sr - r2 * si) / d]; };
      const e = J2(k * R, -al * R), d = e[0] * e[0] + e[1] * e[1];
      for (let i = 0; i < n; i++) { const r = R * i / (n - 1), v = J2(k * r, -al * r); o[4 * i] = (v[0] * e[0] + v[1] * e[1]) / d; o[4 * i + 1] = (v[1] * e[0] - v[0] * e[1]) / d; }
      const kb = kDe(w / 2), gb = amorti(kb, w / 2);
      return { t: o, n, k, lambda: 2 * PI / k, portee: 1 / al, kb, gb, cgb: (9.81 + 3 * EAU.sigma / EAU.rho * kb * kb) / w };
    }
    /* la forme de chaque verre ne change jamais : calculée une fois, d'avance par tranches si on en a le temps */
    function forme(i, W, H) { const c = i + ':' + W + 'x' + H; return FORMES.get(c) || (FORMES.set(c, profil(VERRES[i], W, H)), FORMES.get(c)); }
    function* preparer(W, H) {
      for (let i = 0; i < VERRES.length; i++) { const c = i + ':' + W + 'x' + H; if (FORMES.has(c)) continue; const g = tracer(VERRES[i], W, H); let r; while (!(r = g.next()).done) { if (FORMES.has(c)) break; yield; } if (r.done && !FORMES.has(c)) FORMES.set(c, r.value); }
    }
    /* un verre vivant */
    function creer(i, W, H) {
      const V = VERRES[i], G = forme(i, W || 192, H || 640), M = mesure(V, G), NB = 192;
      const v = { V, G, M, niveau: V.niveau, x: 0, theta: PI / 5, B: new Float32Array(NB * 4), NB, f: 0, R: null, y: 0, ri: 0, frotte: 0, force: 0, vitesse: 0 };
      let cle = '', gr = 12345; const alea = () => { gr = (gr * 1664525 + 1013904223) >>> 0; return gr / 4294967296 - 0.5; };
      v.remplir = (n) => { v.niveau = Math.max(0, Math.min(0.92, n)); v.f = M.f(v.niveau); v.y = G.fondY + (G.haut - G.fondY) * v.niveau; v.ri = v.niveau > 0.01 ? G.interieur(v.y) : 0; const c = v.niveau.toFixed(3); if (c !== cle && v.ri > 0.02) { cle = c; v.R = rides(v.f, v.ri * U, 512); v.neuf = true; } v.tau = CRISTAL.Q / (PI * v.f) * (1 - 0.35 * v.niveau); };
      v.remplir(V.niveau);
      v.gain = (f, Q) => { const r = f / v.f, q = Q || 45; return 1 / Math.sqrt(q * q * (1 - r * r) * (1 - r * r) + r * r); };
      // dt : secondes ; frotte : vitesse du doigt (m/s, 0 : aucun), angle du doigt ; sons : composantes venues d'ailleurs
      v.pas = (dt, doigt, sons) => {
        let but = 0, tau = v.tau;
        if (doigt) { const s = doigt.vitesse, prise = Math.min(1, s / 0.16) * (s > 0.012 ? 1 : 0) / (1 + Math.pow(s / 1.1, 4)); but = prise * (doigt.appui || 1); tau = but > v.x ? 0.32 : v.tau; let d = doigt.angle + PI / 4 - v.theta; d = Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2; v.theta += d * (1 - Math.exp(-dt / 0.08)); v.frotte = but; } else v.frotte = 0;
        let s2 = 0; if (sons) for (const s of sons) { const g = v.gain(s.freq) * s.amplitude; s2 += g * g; } const s = 0.85 * Math.sqrt(s2); if (s > but) { but = s; if (!doigt) tau = but > v.x ? 0.5 : v.tau; }
        v.x += (but - v.x) * (1 - Math.exp(-dt / tau));
        // couronnes de bord
        if (v.R && v.ri > 0.02) {
          const B = v.B, N = NB, g = v.R.gb, ds = 2 * PI * v.ri * U / N, D = 0.5 * v.R.cgb / v.R.kb * 0.12, F = g * 1.9 * v.x, n = Math.max(1, Math.ceil(dt / 0.004)), h = Math.min(dt, 0.05) / n, L = h * D / (ds * ds);
          for (let q = 0; q < n; q++) { let a = B[4 * (N - 1)], b = B[4 * (N - 1) + 1]; const a0 = B[0], b0 = B[1];
            for (let j = 0; j < N; j++) { const x = B[4 * j], y = B[4 * j + 1], xn = j < N - 1 ? B[4 * j + 4] : a0, yn = j < N - 1 ? B[4 * j + 5] : b0, th = j / N * 2 * PI - v.theta, p = F * Math.abs(Math.cos(2 * th)), m = x * x + y * y, am = -g * (1 + 1.4 * m);
              B[4 * j] = x + h * (am * x + p * x) + L * (a - 2 * x + xn) + 2e-3 * alea() * h * 40; B[4 * j + 1] = y + h * (am * y - p * y) + L * (b - 2 * y + yn) + 2e-3 * alea() * h * 40; a = x; b = y; } }
        }
      };
      return v;
    }
    return { VERRES, U, CRISTAL, EAU, creer, preparer, profil, mesure, rides, kDe, omega };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = MODELE; return; }
  const CY = (racine.CY = racine.CY || {}); CY.VERRE_MODELE = MODELE;
  // après l'ouverture, 7 ms à la fois entre les images : entrer dans « Verres » ou au concert ne fige plus (mesuré près d'une seconde)
  if (racine.addEventListener) racine.addEventListener('load', () => setTimeout(() => {
    const g = MODELE().preparer(192, 640);
    const tranche = () => { const t = performance.now(); let r; do r = g.next(); while (!r.done && performance.now() - t < 7); if (!r.done) setTimeout(tranche, 24); };
    tranche();
  }, 2500));
})(typeof window !== 'undefined' ? window : globalThis);
