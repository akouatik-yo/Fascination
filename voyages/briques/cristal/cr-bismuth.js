/* Le Cristal · le bismuth, le calcul (sans dessin).
   1. La couleur : interférences dans la pellicule d'oxyde Bi2O3 posée sur le métal. Rien n'est peint : pour chaque épaisseur
      et chaque angle, on calcule la part de lumière renvoyée à 41 longueurs d'onde (formules d'Airy, deux polarisations),
      puis la couleur vue par l'œil (fonctions CIE 1931, approximation de C. Wyman, P.-P. Sloan et P. Shirley, JCGT 2 (2), 2013, équation 4).
      Indices : bismuth, H.-J. Hagemann, W. Gudat, C. Kunz, J. Opt. Soc. Am. 65, 742 (1975), table CC0 de refractiveindex.info ;
      oxyde, loi de Cauchy n = 2,30 + 0,060/λ² (λ en µm), choisie dans la plage mesurée par ellipsométrie en lumière visible
      (moyennes 2,34 à 2,55, arXiv 1710.04815), absorption sous 0,46 µm d'après le seuil optique publié (2,5 à 2,9 eV).
   2. L'oxyde : loi parabolique (Wagner), vitesse d'Arrhenius ; l'épaisseur est l'intégrale de l'histoire de température.
      Énergie d'activation et constante RÉGLÉES pour que les teintes défilent en une minute : l'ordre des couleurs est vrai,
      pas la durée.
   3. La croissance : cristaux en trémie. Chaque couche naît sur les arêtes, court le long des quatre côtés (marche en
      spirale carrée), puis s'étale vers le creux de plus en plus lentement, car le fond de la trémie est mal nourri.
      Une direction s'arrête quand elle bute sur un voisin. */
(function (CR) {
  'use strict';

  /* ── 1. la couleur ── */
  const BI = [[0.3542, 1.541, 1.85], [0.4133, 1.556, 2.27], [0.4959, 1.865, 2.67], [0.6199, 2.244, 3.10], [0.8266, 2.861, 3.89]];
  function indiceBi(l) {
    let i = 0; while (i < BI.length - 2 && l > BI[i + 1][0]) i++;
    const a = BI[i], b = BI[i + 1], f = (l - a[0]) / (b[0] - a[0]);
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  const indiceOxyde = (l) => [2.30 + 0.060 / (l * l), l < 0.46 ? 0.10 * Math.pow((0.46 - l) / 0.06, 1.5) : 0];
  const bosse = (x, a, m, s1, s2) => { const t = (x - m) * (x < m ? s1 : s2); return a * Math.exp(-0.5 * t * t); };
  const cie = (n) => [
    bosse(n, 1.056, 599.8, 0.0264, 0.0323) + bosse(n, 0.362, 442.0, 0.0624, 0.0374) + bosse(n, -0.065, 501.1, 0.0490, 0.0382),
    bosse(n, 0.821, 568.8, 0.0213, 0.0247) + bosse(n, 0.286, 530.9, 0.0613, 0.0322),
    bosse(n, 1.217, 437.0, 0.0845, 0.0278) + bosse(n, 0.681, 459.0, 0.0385, 0.0725)];
  // nombres complexes réduits au nécessaire
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1]], moins = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const rac = (a) => { const m = Math.hypot(a[0], a[1]), r = Math.sqrt(Math.max(0, (m + a[0]) / 2)); return [r, (a[1] < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (m - a[0]) / 2))]; };
  /* part de lumière renvoyée : l en µm, d en nm, c = cosinus de l'angle d'arrivée ; convention n + ik */
  function reflet(l, d, c) {
    const n1 = indiceOxyde(l), n2 = indiceBi(l), s2 = 1 - c * c;
    const c1 = rac(moins([1, 0], div([s2, 0], mul(n1, n1)))), c2 = rac(moins([1, 0], div([s2, 0], mul(n2, n2))));
    const ph = mul(mul(n1, c1), [4 * Math.PI * d / (l * 1000), 0]), e = Math.exp(-ph[1]), X = [e * Math.cos(ph[0]), e * Math.sin(ph[0])];
    const n0 = [1, 0], c0 = [c, 0]; let R = 0;
    for (let p = 0; p < 2; p++) {
      const g = p ? (n, k, m, q) => { const a = mul(m, k), b = mul(n, q); return div(moins(a, b), plus(a, b)); }     // p
        : (n, k, m, q) => { const a = mul(n, k), b = mul(m, q); return div(moins(a, b), plus(a, b)); };               // s
      const r01 = g(n0, c0, n1, c1), r12 = mul(g(n1, c1, n2, c2), X);
      const r = div(plus(r01, r12), plus([1, 0], mul(r01, r12)));
      R += 0.5 * (r[0] * r[0] + r[1] * r[1]);
    }
    return R;
  }
  const versRVB = (X, Y, Z) => [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.2040 * Y + 1.0570 * Z];
  const LAMBDAS = []; for (let n = 380; n <= 780; n += 10) LAMBDAS.push([n, cie(n)]);
  const BLANC = versRVB(...LAMBDAS.reduce((s, a) => s.map((v, i) => v + a[1][i]), [0, 0, 0]));
  /* couleur d'une épaisseur (linéaire, blanc = 1, 1, 1) */
  /* Les indices de 1975, relevés tous les 80 nm, donnent un métal nu un peu jaune ; l'œil le voit argent rosé. On corrige le
     métal NU d'après cette observation ; la correction s'éteint dès 20 nm d'oxyde et ne touche donc pas aux couleurs. */
  const ROSE = [1.05, 0.97, 1.27];
  function couleur(d, c) {
    const s = [0, 0, 0];
    for (const [n, m] of LAMBDAS) { const R = reflet(n / 1000, d, c); s[0] += R * m[0]; s[1] += R * m[1]; s[2] += R * m[2]; }
    const nu = Math.exp(-Math.pow(d / 11, 2)), v = versRVB(...s).map((x, i) => x / BLANC[i] * (1 + (ROSE[i] - 1) * nu)), bas = Math.min(v[0], v[1], v[2]);
    if (bas < 0) { const g = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], k = g / (g - bas); return v.map((x) => g + (x - g) * k); }
    return v;
  }
  const FILM = { l: 256, h: 24, dMax: 320 };
  let filmDonnees = null;
  function* filmPeuAPeu() {   // la même table, une ligne à la fois (0,6 s d'un coup sur un téléphone)
    if (filmDonnees) return filmDonnees;
    const o = new Float32Array(FILM.l * FILM.h * 4);
    for (let j = 0; j < FILM.h; j++) for (let i = 0; i < FILM.l; i++) {
      if (!(i & 31)) yield;
      const v = couleur(i / (FILM.l - 1) * FILM.dMax, Math.max(0.02, (j + 0.5) / FILM.h)), k = (j * FILM.l + i) * 4;
      o[k] = v[0]; o[k + 1] = v[1]; o[k + 2] = v[2]; o[k + 3] = 1;
    }
    return (filmDonnees = o);
  }
  function film() { const g = filmPeuAPeu(); let s; do s = g.next(); while (!s.done); return s.value; }

  /* ── 2. l'oxyde ── J(x) = ∫0..x de la vitesse relative, x = temps / τ, la température passant de 271,5 °C à 20 °C en e^(−x) */
  const T0 = 544.7, TA = 293, QR = 5200;       // kelvins
  const JN = 256, JMAX = 6;
  const J = new Float32Array(JN * 4);
  (function () {
    let s = 0; const v = (x) => Math.exp(-QR * (1 / (TA + (T0 - TA) * Math.exp(-x)) - 1 / T0));
    for (let i = 0; i < JN; i++) { const x = i / (JN - 1) * JMAX, h = JMAX / (JN - 1); if (i) s += 0.5 * h * (v(x) + v(x - h)); J[i * 4] = s; J[i * 4 + 3] = 1; }
  })();
  const jDe = (x) => J[4 * Math.max(0, Math.min(JN - 1, Math.round(x / JMAX * (JN - 1))))];
  const KOX = 3000;                              // nm² par seconde à la température de fusion (réglé, voir plus haut)
  const epaisseur = (tau, t) => 2 + Math.sqrt(KOX * tau * jDe(Math.max(0, t) / tau));

  /* ── 3. la croissance ── */
  const E = 10, L = 12;                          // étalement final d'une couche (en marches) et nombre de marches pour l'atteindre
  function rot(q) {
    const [x, y, z, w] = q;
    return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
  }
  const qAxe = (a, t) => { const l = Math.hypot(...a) || 1, s = Math.sin(t / 2) / l; return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; };
  const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];

  const NC = 32, CREUSET = 2.72;                  // cristaux au plus ; rayon intérieur du creuset
  class Amas {
    constructor(graine) {
      this.graine = graine >>> 0; const al = CR.noyau.alea(this.graine);
      this.cristaux = []; this.n = 0;
      const un = (o) => {
        const c = { pos: o.pos, q: o.q, M: rot(o.q), h: o.h, cible: o.cible, depart: o.depart || 0, vit: o.vit || 1, g: o.g || [1, 1, 1], n: 0, stop: [999, 999, 999, 999, 999, 999], chi: [], P: null, bruit: null, mere: o.mere == null ? this.cristaux.length : o.mere,
          chaleur: o.chaleur || (al() < 0.24 ? 0.11 + 0.10 * al() : 0.75 + 0.6 * al()) };
        const N = Math.ceil(o.cible) + 3;
        c.P = [0, 1, 2].map(() => new Float32Array(N)); c.bruit = new Float32Array(6 * N * 4); c.N = N; c.seg = [];
        // marches inégales : de longues contremarches, puis des paquets de petites
        let r = 1; for (let k = 1; k < N; k++) { r = 0.5 * r + 0.5 * (al() < 0.22 ? 1.9 : 0.45 + 0.75 * al()); for (let a = 0; a < 3; a++) c.P[a][k] = c.P[a][k - 1] + c.h * c.g[a] * r * (0.94 + 0.12 * al()); }
        for (let f = 0; f < 6; f++) {
          c.chi.push(al() < 0.5 ? 0 : 1);
          const phase = al() * 6, ph2 = al() * 6, amp = 1.2 + 1.5 * al();
          for (let k = 0; k < N; k++) for (let s = 0; s < 4; s++) c.bruit[(f * N + k) * 4 + s] = amp * (Math.sin(k * 0.71 + phase + s * 0.9) * 0.8 + Math.sin(k * 1.7 + ph2 + s * 1.9) * 0.55) + (al() - 0.5) * 1.5 + 2.4 * Math.sin(phase * 3 + s * 1.57 + f);
          /* chaque côté est fait de tronçons qui n'ont pas avancé ensemble : retraits, hauteurs, bords ébréchés */
          for (let s = 0; s < 4; s++) {
            const m = al() < 0.25 ? 1 : al() < 0.6 ? 2 : 3, t = [];
            for (let i = 0; i < m; i++) t.push({ fin: i === m - 1 ? 9 : (-0.75 + 1.5 * (i + 0.25 + 0.5 * al()) / m) * o.cible * c.h, creux: (al() - 0.5) * (m > 1 ? 2.6 : 0), haut: al() * 0.35, manque: al() < 0.5 ? 0 : Math.floor(1 + 3.2 * al() * al()) });
            c.seg.push(t);
          }
        }
        this.cristaux.push(c); return c;
      };
      /* une trémie et ses sœurs soudées : même maille, donc angles francs, mais d'autres centres et d'autres tailles */
      const famille = (o, m) => {
        const im = this.cristaux.length, c = un(o), R = o.h * o.cible, axes = c.M; let quart = Math.floor(al() * 4);
        for (let i = 0; i < m && this.cristaux.length < NC; i++) {
          const t = 0.34 + 0.30 * al(), coin = quart++ & 3, u = (coin === 0 || coin === 3 ? 1 : -1) * (0.60 + 0.32 * al()), v = (coin < 2 ? 1 : -1) * (0.60 + 0.32 * al()), z = -0.25 + 0.75 * al();
          const l = [u * R * c.g[0], z * R * c.g[1], v * R * c.g[2]];
          un({ pos: [0, 1, 2].map((k) => o.pos[k] + l[0] * axes[0][k] + l[1] * axes[1][k] + l[2] * axes[2][k]), q: o.q, h: o.h * (0.72 + 0.4 * al()), cible: Math.max(6, o.cible * t * 1.1), depart: (o.depart || 0) + (o.cible * Math.max(Math.abs(u), Math.abs(v), Math.abs(z)) + 0.6) / (o.vit || 1),   /* elle naît sur une arête déjà là */ vit: o.vit || 1, mere: im, g: [0.85 + 0.4 * al(), 0.8 + 0.7 * al(), 0.85 + 0.4 * al()], chaleur: c.chaleur * (0.7 + 0.7 * al()) });
        }
        return c;
      };
      // la maîtresse trémie, un creux tourné vers nous, de trois quarts ; autour, un tas qui monte
      const bascule = qMul(qAxe([1, 0, 0], 0.60 + 0.10 * al()), qMul(qAxe([0, 0, 1], -0.30 + 0.12 * al()), qAxe([0, 1, 0], 0.62 + 0.22 * al())));
      famille({ pos: [0.02, 0.98, 0.0], q: bascule, h: 0.042, cible: 25.5, g: [1.10, 0.96, 0.92], chaleur: 0.95 }, 5);
      const places = [[-1.30, 0.42, 0.35, 15, 2], [1.36, 0.36, 0.20, 14, 2], [0.62, 0.05, 1.42, 12, 1], [-0.62, 0.02, 1.52, 11, 1], [-0.85, 0.62, -1.05, 15, 1], [0.95, 0.58, -1.05, 14, 1], [1.95, -0.05, 0.95, 9, 0], [-1.95, -0.05, 1.02, 9, 0], [0.05, -0.12, 2.12, 8, 0], [-2.1, 0.0, -0.5, 10, 0], [2.12, 0.0, -0.55, 9, 0], [1.25, -0.12, 1.85, 7, 0], [-1.28, -0.12, 1.88, 7, 0]];
      places.forEach((p, i) => {
        const ax = [al() - 0.5, (al() - 0.5) * 0.5, al() - 0.5];
        const q = qMul(qAxe(ax, 0.30 + 0.55 * al()), qAxe([0, 1, 0], al() * 1.57));
        famille({ pos: [p[0] + (al() - 0.5) * 0.2, p[1] + (al() - 0.5) * 0.1, p[2] + (al() - 0.5) * 0.2], q, h: 0.038 + 0.014 * al(), cible: p[3] * 1.18 + 3 * al(), depart: 0.6 + 0.5 * i + 1.6 * al(), vit: 0.8 + 0.3 * al(), g: [0.8 + 0.5 * al(), 0.9 + 0.7 * al(), 0.8 + 0.5 * al()] }, p[4]);
      });
      this.version = 0;
    }
    get fini() { return this.cristaux.every((c) => c.n >= c.cible); }
    get part() { const c = this.cristaux[0]; return c.n / c.cible; }
    /* avance de dn marches (de la maîtresse trémie) */
    avancer(dn) {
      let bouge = false;
      while (dn > 1e-6) {
        const p = Math.min(0.25, dn); dn -= p; this.n += p;
        for (const c of this.cristaux) {
          if (this.n < c.depart || c.n >= c.cible) continue;
          const avant = Math.floor(c.n); c.n = Math.min(c.cible, c.n + p * c.vit); bouge = true;
          if (Math.floor(c.n) > avant && avant >= 2) this.buter(c, Math.floor(c.n) + 1);
        }
      }
      if (bouge) this.version++;
      return bouge;
    }
    bord(c, f, k) { return c.P[f >> 1][Math.max(0, Math.min(k, c.stop[f], c.N - 1))]; }
    dans(c, w, marge) {      // le point w est-il dans la boîte du cristal c ?
      const d = [w[0] - c.pos[0], w[1] - c.pos[1], w[2] - c.pos[2]], k = Math.floor(c.n);
      for (let a = 0; a < 3; a++) { const v = d[0] * c.M[a][0] + d[1] * c.M[a][1] + d[2] * c.M[a][2]; if (v > this.bord(c, a * 2, k) - marge || v < -this.bord(c, a * 2 + 1, k) + marge) return false; }
      return true;
    }
    buter(c, k) {            // une direction dont les deux tiers du front sont pris par un voisin s'arrête
      for (let f = 0; f < 6; f++) {
        if (c.stop[f] < k) continue;
        const a = f >> 1, b = (a + 1) % 3, d = (a + 2) % 3, s = f & 1 ? -1 : 1, z = s * this.bord(c, f, k);
        let pris = 0;
        for (let i = 0; i < 9; i++) {
          const u = (i % 3) - 1, v = Math.floor(i / 3) - 1, l = [0, 0, 0];
          l[a] = z; l[b] = u * 0.85 * this.bord(c, u < 0 ? b * 2 + 1 : b * 2, k); l[d] = v * 0.85 * this.bord(c, v < 0 ? d * 2 + 1 : d * 2, k);
          const w = [0, 1, 2].map((j) => c.pos[j] + l[0] * c.M[0][j] + l[1] * c.M[1][j] + l[2] * c.M[2][j]);
          if (this.cristaux.some((o) => o.mere !== c.mere && o.n > 3 && this.dans(o, w, 0.12))) pris++;
          if (Math.hypot(w[0], w[2]) > CREUSET - 0.12) pris = 9;                  // la paroi du creuset
        }
        if (pris >= 2) c.stop[f] = k - 1;
      }
    }
    /* les barres visibles → rappel(tableau de 12 nombres, bord extérieur visible). Repère d'une face : u, v dans le plan, z sortant.
       [cristal, face + 6·miroir, côté, graine | dedans, dehors, début, fin | dessus, dessous, τ, âge] */
    barres(rappel) {
      const b = new Float32Array(12);
      this.cristaux.forEach((c, ic) => {
        if (c.n < 1) return;
        const nMax = Math.floor(c.n), frac = c.n - nMax, bas = Math.max(6, Math.floor(c.cible));
        for (let f = 0; f < 6; f++) {
          const a = f >> 1, ax = [(a + 1) % 3, (a + 2) % 3], mir = c.chi[f], sens = f & 1 ? -1 : 1;
          if (c.M[a][1] * sens < -0.55) continue;                          // une face tournée vers le bain
          const cote = [[ax[0], 0], [ax[1], 0], [ax[0], 1], [ax[1], 1]];  // côtés +u +v −u −v
          if (mir) { const t = cote[0]; cote[0] = cote[2]; cote[2] = t; }
          const kHaut = Math.min(nMax + 1, c.stop[f]), cadres = [];
          let prec = [-1, -1, -1, -1];
          for (let k = 1; k <= kHaut; k++) {
            const ins = [], outs = [], age = c.n - k;
            for (let s = 0; s < 4; s++) {
              const [axe, neg] = cote[s], P = c.P[axe], pas = c.h * c.g[axe], libre = P[Math.min(k, c.N - 1)], out = this.bord(c, axe * 2 + neg, k);
              let v = libre - pas * (1 + E * (1 - Math.exp(-Math.max(0, age) / L)) * 1.15 - Math.min(1, Math.max(0, age) / 5) * c.bruit[(f * c.N + Math.min(k, c.N - 1)) * 4 + s] * Math.min(1, Math.max(0, k - 2) / 5));
              v = Math.max(v, prec[s] + 0.14 * pas); v = Math.min(v, out - 0.55 * pas); ins.push(Math.max(v, 0)); outs.push(out);
            }
            prec = ins; cadres.push({ k, ins, outs });
          }
          let k0 = 0; cadres.forEach((d, i) => { if (Math.min(...d.ins) <= 0.0001) k0 = i; });
          for (let i = k0; i < cadres.length; i++) {
            const { k, ins, outs } = cadres[i], neuf = k === nMax + 1, av = i ? cadres[i - 1].ins : ins, ap = i + 1 < cadres.length ? cadres[i + 1].ins : outs;
            const zk = c.P[a][Math.min(k, c.N - 1)], z0 = c.P[a][Math.max(0, k - 1)], zm = c.P[a][Math.max(0, k - 3)], tour = Math.min(1, Math.max(0, (c.n - k) / 7)), prof = Math.max(0, Math.min(1.2, (c.n - k) / 15));
            for (let s = 0; s < 4; s++) {
              const pas = c.h * c.g[cote[s][0]]; let fin = outs[(s + 1) & 3], deb = -ins[(s + 3) & 3];
              if (neuf) { const p = Math.max(0, Math.min(1, frac * 2.2 - s * 0.4)); if (p <= 0.001) continue; const e = p * p * (3 - 2 * p); fin = deb + (fin - deb) * e; }
              const T = c.seg[f * 4 + s], calme = Math.min(1, i - k0) * Math.min(1, (kHaut - k) / 3 + 0.35); let t0 = deb;
              for (let j = 0; j < T.length; j++) {
                const q = T[j], t1 = Math.min(fin, q.fin), dernier = j === T.length - 1 || q.fin >= fin; if (t1 - t0 < pas * 0.8 && !dernier) continue; if (t1 <= t0) break;
                const manque = k > bas - q.manque && !neuf && T.length > 1 && i > k0;
                if (!manque) {
                  b[0] = ic; b[1] = f + (mir ? 6 : 0); b[2] = s; b[3] = ((ic * 37 + f * 101 + k * 17 + s * 5 + j * 53) % 997) / 997;
                  // un tronçon en retrait ne passe ni la marche du dessous ni celle du dessus
                  b[4] = i === k0 ? ins[s] : Math.min(outs[s] - 0.4 * pas, Math.max(av[s] * 0.35 + ins[s] * 0.65, Math.min(ap[s] * 0.55 + ins[s] * 0.45, ins[s] + q.creux * pas * calme)));
                  b[5] = outs[s]; b[6] = t0; b[7] = t1; b[8] = zk - (zk - z0) * Math.min(0.85, 0.2 * s * tour + q.haut * calme); b[9] = zm;
                  b[10] = 12 * c.chaleur * (0.8 + 2.4 * prof) * (0.86 + 0.28 * b[3]); b[11] = k / c.cible;
                  rappel(b, k >= kHaut - 1 || (k > bas - 4 && T.length > 1) || c.stop[cote[s][0] * 2 + cote[s][1]] < 900);
                }
                t0 = t1; if (dernier) break;
              }
            }
          }
        }
      });
    }
    /* un doigt sème : le prochain cristal en attente naît là (x, z dans le bain) */
    semer(x, z) {
      const r = Math.hypot(x, z); if (r > CREUSET - 0.35) return false;
      const i = this.cristaux.findIndex((c, k) => c.n === 0 && c.mere === k); if (i < 0) return false;
      const c = this.cristaux[i], dx = x - c.pos[0], dz = z - c.pos[2]; this.cristaux.forEach((o) => { if (o.mere === i) { o.pos[0] += dx; o.pos[2] += dz; o.depart += this.n - c.depart; } }); this.version++; return true;
    }
    etat() { return { graine: this.graine, n: this.n, c: this.cristaux.map((c) => [+c.n.toFixed(4), c.stop.map((s) => (s > 900 ? -1 : s)), c.pos.map((v) => +v.toFixed(4)), +c.depart.toFixed(3)]) }; }
    static de(e) {
      const a = new Amas(e.graine || 1); a.n = e.n || 0;
      (e.c || []).forEach((v, i) => { const c = a.cristaux[i]; if (c) { c.n = Math.min(v[0], c.cible); c.stop = v[1].map((s) => (s < 0 ? 999 : s)); if (v[2]) c.pos = v[2].slice(); if (v[3] != null) c.depart = v[3]; } });
      return a;
    }
  }

  CR.bismuth = { Amas, NC, CREUSET, film, filmPeuAPeu, FILM, J, JN, JMAX, KOX, couleur, reflet, epaisseur, indiceBi, indiceOxyde, rot, qAxe, qMul };
})(typeof window !== 'undefined' ? window.CR : globalThis.CR);
