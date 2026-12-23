/* Le Cristal · la pierre, croissance (voir CONTRAT.md). Aucune image ici : ce fichier marche aussi sous Node.

   Un cristal de quartz est décrit par douze faces : six de prisme (m) et six de rhomboèdre (r, plus lentes donc plus grandes, et z).
   Chaque face avance à sa propre vitesse depuis le germe. Un point x est donc atteint par le cristal i à l'instant
       T_i(x) = t0_i + max sur les faces de (n · (x - germe)) / vitesse
   et il appartient au premier arrivé. Cette seule règle donne tout : la forme (homothétique tant que rien ne la gêne), les plans de
   contact, les bandes de croissance (T constant) qui colorent l'améthyste, et la coupe, qui retrouve toujours les mêmes cristaux.
   Concurrence : quand la pointe d'un cristal entre dans un voisin déjà là, elle est bloquée et le cristal cesse de grandir
   (les germes couchés sont ainsi étouffés, Kolmogorov 1949, « sélection géométrique »). Simplifications annoncées : vitesses constantes,
   pas de transport du liquide, un cristal bloqué par la pointe est arrêté tout entier. */
(function (CR) {
  'use strict';
  const S = Math.sin(51.79 * Math.PI / 180), C = Math.cos(51.79 * Math.PI / 180);   // angle réel entre l'axe c et les rhomboèdres du quartz
  const U = [[1, 0], [0.5, Math.sqrt(3) / 2], [-0.5, Math.sqrt(3) / 2]];
  /* faces 0..5 : m à 0, 60, 120, 180, 240, 300° ; 6..11 : rhomboèdres aux mêmes azimuts (r à 0, 120, 240 ; z à 60, 180, 300) ; 12 : base */
  const NORMALES = [];
  for (let k = 0; k < 6; k++) { const s = k < 3 ? 1 : -1, u = U[k % 3]; NORMALES.push([s * u[0], s * u[1], 0]); }
  for (let k = 0; k < 6; k++) { const n = NORMALES[k]; NORMALES.push([S * n[0], S * n[1], C]); }
  NORMALES.push([0, 0, -1]);
  const MAJEUR = [1, 0, 1, 0, 1, 0];

  const alea = (graine) => { let a = graine >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const tourner = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
  const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  /* rotation qui mène z sur n, puis `tour` autour de l'axe */
  function versAxe(n, tour) {
    let q = n[2] < -0.9999 ? [1, 0, 0, 0] : [-n[1], n[0], 0, 1 + n[2]];
    const l = Math.hypot(q[0], q[1], q[2], q[3]); q = q.map((v) => v / l);
    return mulQ(q, [0, 0, Math.sin(tour / 2), Math.cos(tour / 2)]);
  }

  /* ── la pierre : rayon intérieur (la cavité) et extérieur (la roche) selon la direction ── */
  function forme(graine) {
    const r = alea(graine ^ 0x51ED27), bosses = [], ext = [];
    const axes = [0.93 + 0.12 * r(), 0.80 + 0.12 * r(), 0.86 + 0.12 * r()];
    for (let i = 0; i < 12; i++) bosses.push({ d: unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), a: (r() - 0.45) * 0.09, k: 3 + 6 * r() });
    for (let i = 0; i < 40; i++) ext.push({ d: unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), a: (r() - 0.35) * 0.055, k: 10 + 40 * r() });
    const lobes = (L, d) => { let s = 0; for (const b of L) s += b.a * Math.exp(b.k * (b.d[0] * d[0] + b.d[1] * d[1] + b.d[2] * d[2] - 1)); return s; };
    const interieur = (d) => { const e = 1 / Math.hypot(d[0] / axes[0], d[1] / axes[1], d[2] / axes[2]); return 0.80 * e * (1 + lobes(bosses, d)); };
    const croute = (d) => 0.062 + 0.03 * Math.sin(2.1 * d[0] + 1.3 * d[1]) * Math.cos(1.7 * d[2] + 0.6);
    const exterieur = (d) => interieur(d) + croute(d) + 0.085 + 0.02 * Math.sin(3 * d[1] - 2 * d[2]) + lobes(ext, d);
    return { interieur, exterieur, croute, axes };
  }

  /* un germe : position, axe, vitesses des douze faces (forme de taille 1 à τ = 1) */
  function germe(p, n, r, o) {
    o = o || {};
    const m = [], b = [], base = o.largeur || 0.5, inegal = o.inegal == null ? 1 : o.inegal, v = o.vitesse || 1;
    for (let k = 0; k < 6; k++) m.push(v * base * (1 + inegal * (r() - 0.45) * 0.62));
    const haut = v * C * (0.96 + 0.08 * r());
    for (let k = 0; k < 6; k++) b.push(haut * (MAJEUR[k] ? 1 + inegal * (r() - 0.5) * 0.30 : 1.07 + inegal * (0.05 + r() * 0.34)));
    return { p, q: versAxe(n, r() * 6.2832), n, m, b, t0: o.t0 || 0, tau: 1, graine: r(), lait: r(), teinte: r(), fissure: r(), hb: 0, tip: 1, bas: -0.35 * v, pointe: [0, 0, v] };
  }
  /* instant relatif (0..1 à la taille finale) auquel le cristal atteint le point local */
  function rel(g, x, y, z) {
    let t = -1e9;
    for (let k = 0; k < 3; k++) {
      const u = U[k][0] * x + U[k][1] * y;
      t = Math.max(t, u / g.m[k], -u / g.m[k + 3], (S * u + C * z) / g.b[k], (-S * u + C * z) / g.b[k + 3]);
    }
    return t;
  }
  const local = (g, x) => tourner([-g.q[0], -g.q[1], -g.q[2], g.q[3]], [x[0] - g.p[0], x[1] - g.p[1], x[2] - g.p[2]]);
  const arrivee = (g, x) => { const l = local(g, x); return l[2] < g.bas * g.tau ? 1e9 : g.t0 + rel(g, l[0], l[1], l[2]); };

  /* polyèdre à τ = 1 : liste de faces { k, pts } en coordonnées locales */
  function polyedre(g) {
    const plans = NORMALES.map((n, k) => ({ n, d: k < 6 ? g.m[k] : k < 12 ? g.b[k - 6] : -g.bas })), faces = [];
    for (let k = 0; k < 13; k++) {
      const { n, d } = plans[k], a = unit(Math.abs(n[2]) < 0.9 ? croix([0, 0, 1], n) : croix([1, 0, 0], n)), b = croix(n, a), R = 6;
      let P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => [n[0] * d + R * (u * a[0] + v * b[0]), n[1] * d + R * (u * a[1] + v * b[1]), n[2] * d + R * (u * a[2] + v * b[2])]);
      for (let j = 0; j < 13 && P.length; j++) {
        if (j === k) continue;
        const q = plans[j], Q = [];
        for (let i = 0; i < P.length; i++) {
          const A = P[i], B = P[(i + 1) % P.length], da = q.n[0] * A[0] + q.n[1] * A[1] + q.n[2] * A[2] - q.d, db = q.n[0] * B[0] + q.n[1] * B[1] + q.n[2] * B[2] - q.d;
          if (da <= 0) Q.push(A);
          if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); Q.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1]), A[2] + t * (B[2] - A[2])]); }
        }
        P = Q;
      }
      if (P.length > 2) faces.push({ k, pts: P });
    }
    return faces;
  }
  function mesurer(g) {
    g.faces = polyedre(g); let t = [0, 0, -9];
    for (const f of g.faces) for (const p of f.pts) if (p[2] > t[2]) t = p;
    g.pointe = t; g.tip = t[2]; let r = 0; for (const f of g.faces) for (const p of f.pts) r = Math.max(r, Math.hypot(p[0], p[1], p[2])); g.rayon = r; return g;
  }

  /* ── faire pousser une cavité ──
     o : { graine, germes, duree (longueur d'une pointe libre), ajoutes: [germe…], retires: [indices] } */
  function pousser(o) {
    o = Object.assign({ graine: 7, germes: 5200, duree: 0.17, ajoutes: [], retires: [], grands: 0.018 }, o);
    const F = forme(o.graine), r = alea(o.graine), G = [], or = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < o.germes; i++) {
      const y = 1 - 2 * (i + 0.5) / o.germes, a = i * or, h = Math.sqrt(1 - y * y), j = 1.7 / Math.sqrt(o.germes);
      const d = unit([h * Math.cos(a) + (r() - 0.5) * 2 * j, y + (r() - 0.5) * 2 * j, h * Math.sin(a) + (r() - 0.5) * 2 * j]);
      const R = F.interieur(d), p = [d[0] * R, d[1] * R, d[2] * R];
      const t1 = unit(croix(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), t2 = croix(d, t1), pen = Math.pow(r(), 0.75) * 1.05, az = r() * 6.2832;
      const n = unit([0, 1, 2].map((k) => -d[k] * Math.cos(pen) + Math.sin(pen) * (Math.cos(az) * t1[k] + Math.sin(az) * t2[k])));
      const grand = r() < o.grands;
      const g = germe(p, grand ? unit([n[0] - 1.6 * d[0], n[1] - 1.6 * d[1], n[2] - 1.6 * d[2]]) : n, r, { largeur: grand ? 0.21 + 0.10 * r() : 0.36 + 0.26 * r(), vitesse: grand ? 1.5 + 0.7 * r() : 0.72 + 0.5 * r(), t0: grand ? 0 : 0.25 * o.duree * r() * r() });
      g.id = i; g.grand = grand; G.push(g);
    }
    for (const a of o.ajoutes) { const g = germe(a.p, a.n, alea(a.graine || 1), a); g.id = G.length; g.ajoute = true; G.push(g); }
    const vivants = G.filter((g) => !o.retires.includes(g.id));
    concurrence(vivants, o.duree, F);
    const gardes = trier(vivants, o.duree);
    return { v: 1, o, forme: F, duree: o.duree, cristaux: gardes, germes: vivants.length };
  }

  /* voisins possibles de chacun jusqu'à l'instant `fin` (rayons déjà arrêtés compris) ; debut : seulement ceux que la POINTE des vivants
     peut rencontrer entre debut et fin */
  function voisins(L, fin, debut) {
    const ray = L.map((g) => g.rayon * Math.max(0, Math.min(fin, g.arret) - g.t0)), gros = [], cote = 0.08, H = new Map();
    const cle = (a, b, c) => (a + 64) * 16384 + (b + 64) * 128 + c + 64; let max = 0;
    L.forEach((g, i) => { if (ray[i] <= 0) return; if (ray[i] > 0.16) { gros.push(i); return; } max = Math.max(max, ray[i]); const k = cle(...g.p.map((v) => Math.floor(v / cote))); if (!H.has(k)) H.set(k, []); H.get(k).push(i); });
    return L.map((g, i) => {
      const V = []; let ri = ray[i], C0 = g.p; if (debut != null) { if (g.arret < fin || g.t0 >= fin) return V; const a = Math.max(0, debut - g.t0), b = fin - g.t0, m = (a + b) / 2; C0 = [g.p[0] + g.dir[0] * m, g.p[1] + g.dir[1] * m, g.p[2] + g.dir[2] * m]; ri = (b - a) / 2 * Math.hypot(...g.dir); }
      const n = Math.ceil((ri + max) / cote), c = C0.map((v) => Math.floor(v / cote));
      const voir = (j) => { if (j === i) return; const h = L[j], s = ri + ray[j], x = C0[0] - h.p[0], y = C0[1] - h.p[1], z = C0[2] - h.p[2]; if (x * x + y * y + z * z < s * s) V.push(j); };
      for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let d = -n; d <= n; d++) { const q = H.get(cle(c[0] + a, c[1] + b, c[2] + d)); if (q) for (const j of q) voir(j); }
      for (const j of gros) voir(j);
      return V;
    });
  }
  /* local + rel en une fois, sans rien créer (appelé des millions de fois) ; g.X, g.Y, g.Z : axes du cristal ; sous zmin : jamais */
  function vite(g, x, y, z, zmin) {
    x -= g.p[0]; y -= g.p[1]; z -= g.p[2];
    const lz = g.Z[0] * x + g.Z[1] * y + g.Z[2] * z; if (lz < zmin) return 1e9;
    const lx = g.X[0] * x + g.X[1] * y + g.X[2] * z, ly = g.Y[0] * x + g.Y[1] * y + g.Y[2] * z, c = C * lz, m = g.m, b = g.b, a = lx * 0.5, h = ly * 0.8660254037844386;
    let t = lx > 0 ? Math.max(lx / m[0], (S * lx + c) / b[0], (c - S * lx) / b[3]) : Math.max(-lx / m[3], (S * lx + c) / b[0], (c - S * lx) / b[3]);
    let u = a + h; t = Math.max(t, u > 0 ? u / m[1] : -u / m[4], (S * u + c) / b[1], (c - S * u) / b[4]);
    u = h - a; return Math.max(t, u > 0 ? u / m[2] : -u / m[5], (S * u + c) / b[2], (c - S * u) / b[5]);
  }
  function concurrence(L, fin, F) {
    L.forEach((g) => { mesurer(g); g.arret = fin; g.dir = tourner(g.q, g.pointe); g.X = tourner(g.q, [1, 0, 0]); g.Y = tourner(g.q, [0, 1, 0]); g.Z = tourner(g.q, [0, 0, 1]); });
    let V = null;
    const pris = (i, t) => {      // la pointe de i à l'instant t est-elle dans un voisin déjà là (ou dans la paroi d'en face) ?
      const g = L[i], s = t - g.t0, x = [g.p[0] + g.dir[0] * s, g.p[1] + g.dir[1] * s, g.p[2] + g.dir[2] * s];
      const W = V[i]; for (let e = 0; e < W.length; e++) { const h = L[W[e]]; if (h.t0 >= t) continue; if (h.t0 + vite(h, x[0], x[1], x[2], 0) < Math.min(t, h.arret) - 1e-6) return true; }
      const R = Math.hypot(x[0], x[1], x[2]); return s > 0.12 && R > F.interieur([x[0] / R, x[1] / R, x[2] / R]);
    };
    let debut = 0;
    for (const [part, pas] of [[0.06, 5], [0.14, 6], [0.28, 8], [0.5, 9], [0.75, 9], [1, 9]]) {
      const bout = fin * part; V = voisins(L, bout, debut);
      for (let k = 1; k <= pas; k++) {
        const t = debut + (bout - debut) * k / pas, avant = debut + (bout - debut) * (k - 1) / pas;
        for (let i = 0; i < L.length; i++) {
          const g = L[i]; if (g.arret < fin || g.t0 >= t || !pris(i, t)) continue;
          let a = Math.max(avant, g.t0), b = t; for (let e = 0; e < 5; e++) { const m = (a + b) / 2; if (pris(i, m)) b = m; else a = m; }
          g.arret = b;
        }
      }
      debut = bout;
    }
    V = voisins(L, fin); L.forEach((g, i) => { g.voisins = V[i].map((j) => L[j]); });
  }
  /* taille finale, ensevelis écartés, hauteur où chaque cristal se dégage de ses voisins */
  function trier(L, fin) {
    const dans = (g, x) => { for (const h of g.voisins) if (h.tauF > 0 && vite(h, x[0], x[1], x[2], h.bas * h.tauF) < h.tauF - 1e-5) return true; return false; };
    L.forEach((g) => { g.tauF = Math.max(0, g.arret - g.t0); });
    const gardes = [];
    L.forEach((g) => g.voisins.sort((a, b) => b.tauF * b.rayon - a.tauF * a.rayon));
    for (const g of L) {
      if (g.tauF < 0.004) continue;
      let vu = false; const s = g.tauF;
      for (const f of g.faces) { if (f.k === 12) continue; const c = [0, 0, 0]; f.pts.forEach((p) => { for (let k = 0; k < 3; k++) c[k] += p[k] / f.pts.length; });
        for (const p of f.pts.concat([c])) { const m = [0, 1, 2].map((k) => (p[k] * 0.98 + c[k] * 0.02) * s); if (m[2] < -0.02) continue; const w = tourner(g.q, m); if (!dans(g, [g.p[0] + w[0], g.p[1] + w[1], g.p[2] + w[2]])) { vu = true; break; } }
        if (vu) break; }
      if (!vu) continue;
      let hb = 0;
      for (let e = 9; e >= 0; e--) {
        const z = g.tip * e / 10; let libres = 0;
        for (let a = 0; a < 6; a++) { const u = NORMALES[a], R = Math.min(g.m[a], (g.b[a] - C * z) / S), w = tourner(g.q, [u[0] * R * s, u[1] * R * s, z * s]); if (!dans(g, [g.p[0] + w[0], g.p[1] + w[1], g.p[2] + w[2]])) libres++; }
        if (libres < 3) { hb = z; break; }
      }
      g.hb = hb; gardes.push(g);
    }
    /* mise à la taille finale : m, b, tip… sont maintenant des longueurs réelles ; à l'instant t, on les multiplie par (t − t0) / tau */
    for (const g of gardes) { const s = g.tauF; g.m = g.m.map((v) => v * s); g.b = g.b.map((v) => v * s); g.tip *= s; g.hb *= s; g.bas *= s; g.rayon *= s; g.faces = g.faces.map((f) => ({ k: f.k, pts: f.pts.map((p) => p.map((v) => v * s)) })); g.pointe = g.pointe.map((v) => v * s); g.tau = s; }
    for (const g of gardes) { delete g.voisins; delete g.dir; }
    return gardes;
  }
  /* rayon contre un cristal à sa taille finale : distance d'entrée, ou Infinity */
  function percer(g, o, d) {
    const L = [g.p[0] - o[0], g.p[1] - o[1], g.p[2] - o[2]], b = L[0] * d[0] + L[1] * d[1] + L[2] * d[2]; if (L[0] * L[0] + L[1] * L[1] + L[2] * L[2] - b * b > g.rayon * g.rayon) return Infinity;
    const iq = [-g.q[0], -g.q[1], -g.q[2], g.q[3]], p = tourner(iq, [-L[0], -L[1], -L[2]]), v = tourner(iq, d); let en = 0, ex = 1e9;
    for (let k = 0; k < 13; k++) { const n = NORMALES[k], e = (k < 6 ? g.m[k] : k < 12 ? g.b[k - 6] : -g.bas) - (n[0] * p[0] + n[1] * p[1] + n[2] * p[2]), c = n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; if (Math.abs(c) < 1e-9) { if (e < 0) return Infinity; continue; } const t = e / c; if (c > 0) ex = Math.min(ex, t); else en = Math.max(en, t); if (en > ex) return Infinity; }
    return en;
  }
  /* un cristal seul, dressé : pour « Glace et quartz » et la lanterne */
  function pointeSeule(graine, o) {
    o = Object.assign({ longueur: 1, largeur: 0.24 }, o); const r = alea(graine);
    const g = mesurer(germe([0, 0, 0], [0, 1, 0], r, { largeur: o.largeur, vitesse: o.longueur })); g.bas = o.bas == null ? -0.06 : o.bas; mesurer(g); g.tau = 1; g.arret = 1; g.hb = o.hb == null ? 0.12 : o.hb; g.id = 0;
    return { v: 1, o, forme: null, duree: 1, cristaux: [g], germes: 1 };
  }

  /* ── pour la carte graphique : huit texels par cristal, une grille de listes, et les sommets ── */
  const PAR = 8;
  function donnees(L) {
    const l = 512, n = L.length * PAR, h = Math.max(1, Math.ceil(n / l)), D = new Float32Array(l * h * 4);
    L.forEach((g, i) => D.set([...g.p, g.t0, ...g.q, g.m[0], g.m[1], g.m[2], g.tip, g.m[3], g.m[4], g.m[5], g.hb, g.b[0], g.b[1], g.b[2], g.tau, g.b[3], g.b[4], g.b[5], g.graine, g.lait, g.teinte, g.fissure, g.bas, g.rayon, g.grand ? 1 : 0, 0, 0], i * PAR * 4));
    return { l, h, D };
  }
  function grille(L, cote) {
    cote = cote || 22; const B = 1.02, pas = 2 * B / cote, listes = Array.from({ length: cote * cote * cote }, () => []);
    const plans = (g) => NORMALES.map((n, k) => { const w = tourner(g.q, n), d = k < 6 ? g.m[k] : k < 12 ? g.b[k - 6] : -g.bas; return [w[0], w[1], w[2], d + w[0] * g.p[0] + w[1] * g.p[1] + w[2] * g.p[2]]; });
    L.forEach((g, i) => {
      const P = plans(g), mn = [9, 9, 9], mx = [-9, -9, -9];
      for (const f of g.faces) for (const q of f.pts) { const w = tourner(g.q, q); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], w[k] + g.p[k]); mx[k] = Math.max(mx[k], w[k] + g.p[k]); } }
      const a = mn.map((v) => Math.max(0, Math.floor((v + B) / pas - 0.01))), b = mx.map((v) => Math.min(cote - 1, Math.floor((v + B) / pas + 0.01)));
      for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
        const c = [(x + 0.5) * pas - B, (y + 0.5) * pas - B, (z + 0.5) * pas - B]; let hors = false;
        for (const p of P) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] - (Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2])) * pas * 0.51 > p[3]) { hors = true; break; }
        if (!hors) listes[(z * cote + y) * cote + x].push(i);
      }
    });
    const tete = new Uint32Array(cote * cote * cote * 2), suite = []; listes.forEach((q, i) => { tete[i * 2] = suite.length; tete[i * 2 + 1] = q.length; for (const v of q) suite.push(v); });
    const lS = 1024, hS = Math.max(1, Math.ceil(suite.length / lS)), corps = new Uint16Array(lS * hS); corps.set(suite);
    return { cote, B, tete, lS, hS, corps, total: suite.length, max: Math.max(...listes.map((q) => q.length)) };
  }
  /* on ne garde pas ce qui s'enfonce à plus de 4 centièmes sous la paroi : la pierre le cache, et il ne doit pas ressortir dehors */
  function sommets(L) {
    const v = [];
    L.forEach((g, i) => {
      const R = Math.hypot(...g.p), n = R > 0.1 ? tourner([-g.q[0], -g.q[1], -g.q[2], g.q[3]], g.p.map((x) => x / R)) : null, d = (p) => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - 0.04;
      for (const f of g.faces) {
        let Q = f.pts; if (n) { Q = []; f.pts.forEach((A, k) => { const B = f.pts[(k + 1) % f.pts.length], a = d(A), b = d(B); if (a <= 0) Q.push(A); if (a * b < 0) { const t = a / (a - b); Q.push(A.map((x, j) => x + t * (B[j] - x))); } }); }
        for (let k = 1; k + 1 < Q.length; k++) for (const p of [Q[0], Q[k], Q[k + 1]]) v.push(p[0], p[1], p[2], i * 16 + f.k);
      }
    });
    return new Float32Array(v);
  }

  CR.pierreCroissance = { S, C, U, NORMALES, forme, germe, pousser, pointeSeule, polyedre, mesurer, arrivee, rel, local, tourner, mulQ, versAxe, donnees, grille, sommets, percer, alea, unit, croix, PAR };
})(typeof window !== 'undefined' ? window.CR : globalThis.CR);
