/* L'Herbier de l'infini — fr-pilote.js : où plonger.
   1. Choix d'une destination dans un champ calculé (itérations, distance estimée) : un point proche de la frontière
      (distance < 1,5 px) dont la fenêtre suivante a la plus grande variété, sans intérieur, pas trop loin du centre.
   2. Points de Misiurewicz (c dont l'orbite critique tombe sur un cycle répulsif, preperiode k, periode p) par Newton, et
      la similitude de Tan Lei (1990) : près de c0, l'ensemble de Mandelbrot ressemble à l'ensemble de Julia J(c0) près de
      z = c0, à un facteur complexe λ près : z = c0 + λ (c − c0). C'est le raccord invisible du voyage.
   Le même code sert dans la page (champs lus sur le GPU) et sous Node (construction des chemins, champs calculés au CPU). */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});

  // ---------- complexes en double ----------
  const C = (r, i) => ({ r, i });
  const mul = (a, b) => C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r);
  const add = (a, b) => C(a.r + b.r, a.i + b.i);
  const sub = (a, b) => C(a.r - b.r, a.i - b.i);
  const div = (a, b) => { const d = b.r * b.r + b.i * b.i; return C((a.r * b.r + a.i * b.i) / d, (a.i * b.r - a.r * b.i) / d); };
  const mod = (a) => Math.hypot(a.r, a.i);

  // z_n(c) et dz_n/dc avec z_1 = c (z_0 = 0)
  function orbiteD(c, n) {
    const z = [C(0, 0)], dz = [C(0, 0)];
    for (let j = 1; j <= n; j++) {
      dz.push(add(mul(C(2, 0), mul(z[j - 1], dz[j - 1])), C(1, 0)));
      z.push(add(mul(z[j - 1], z[j - 1]), c));
    }
    return { z, dz };
  }

  // Newton sur F(c) = z_{k+p}(c) − z_k(c) ; renvoie c ou null
  function misiurewicz(r, i, k, p) {
    let c = C(r, i);
    for (let it = 0; it < 80; it++) {
      const o = orbiteD(c, k + p), F = sub(o.z[k + p], o.z[k]), dF = sub(o.dz[k + p], o.dz[k]);
      if (!isFinite(F.r) || mod(dF) === 0) return null;
      const d = div(F, dF);
      c = sub(c, d);
      if (mod(d) < 1e-17 * Math.max(1, mod(c))) break;
    }
    const o = orbiteD(c, k + p);
    if (mod(sub(o.z[k + p], o.z[k])) > 1e-9) return null;
    // preperiode et periode exactes (pas plus petites)
    const pp = preperiode(c, k + p + 4);
    return pp && pp.k === k && pp.p === p ? c : (pp ? Object.assign(c, { k: pp.k, p: pp.p, autre: true }) : null);
  }
  function preperiode(c, nmax) {
    const { z } = orbiteD(c, nmax + 8);
    for (let k = 1; k <= nmax; k++) for (let p = 1; p <= 8 && k + p < z.length; p++)
      if (mod(sub(z[k + p], z[k])) < 1e-8 * Math.max(1, mod(z[k]))) return { k, p };
    return null;
  }

  // λ : z = c0 + λ (c − c0). λ = [d/dc (z_k(c) − α(c))] / [∏_{j=1}^{k−1} 2 z_j(c0)], α : point périodique suivi
  function lambda(c0, k, p) {
    const o = orbiteD(c0, k + p), z = o.z;
    // dα/dc = (∂f^p/∂c) / (1 − ∂f^p/∂z) en α = z_k
    let w = z[k], dzp = C(1, 0), dcp = C(0, 0);
    for (let j = 0; j < p; j++) { dcp = add(mul(C(2, 0), mul(w, dcp)), C(1, 0)); dzp = mul(C(2, 0), mul(w, dzp)); w = add(mul(w, w), c0); }
    const dalpha = div(dcp, sub(C(1, 0), dzp));
    const Dc = sub(o.dz[k], dalpha);
    let Dz = C(1, 0);
    for (let j = 1; j <= k - 1; j++) Dz = mul(Dz, mul(C(2, 0), z[j]));
    const l = div(Dc, Dz);
    return { lr: l.r, li: l.i, module: mod(l), angle: Math.atan2(l.i, l.r), multiplicateur: mod(dzp) };
  }

  // ---------- choix dans un champ ----------
  // champ : { n: Float32Array (−1 = intérieur), de: Float32Array (px), W, H } ; o : { R (demi-fenêtre en px du champ), pas }
  function choisir(f, o) {
    o = o || {};
    const W = f.W, H = f.H, R = o.R || Math.round(W / 8), pas = o.pas || 2;
    const v = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) v[i] = f.n[i] < 0 ? -1 : Math.log(f.n[i] + 1);
    let best = null;
    for (let y = R; y < H - R; y += pas) for (let x = R; x < W - R; x += pas) {
      const i = y * W + x;
      if (v[i] < 0 || f.de[i] > 1.5) continue;
      let n = 0, inside = 0, s = 0, s2 = 0, near = 0;
      const st = Math.max(1, Math.round(R / 6));
      for (let a = -R; a <= R; a += st) for (let b = -R; b <= R; b += st) {
        const j = i + a * W + b; n++;
        if (v[j] < 0) inside++; else { s += v[j]; s2 += v[j] * v[j]; if (f.de[j] < 1) near++; }
      }
      const m = n - inside; if (m < 4) continue;
      const sd = Math.sqrt(Math.max(0, s2 / m - (s / m) ** 2));
      const dist = Math.hypot(x - W / 2, y - H / 2) / W;
      const alea = o.hasard ? o.hasard() * (o.alea || 0.3) : 0;
      const score = Math.min(sd, 0.6) * 2 + Math.min(near / n, 0.4) - 4 * inside / n - (o.eloignement || 0.8) * dist + alea;
      if (!best || score > best.score) best = { score, x, y, sd, interieur: inside / n, pres: near / n };
    }
    return best;
  }

  FR.pilote = { misiurewicz, preperiode, lambda, choisir, orbiteD };
})(typeof window !== 'undefined' ? window : globalThis);
