/* La Note qu'on peut ramasser — les plaques : contours, dimensions, matières (global CY.formes).
   Largeur 1 = côté (ou diamètre, ou plus grande dimension) réel en millimètres. Les contours libres sont des rayons r(θ) lisses. */
(function (g) {
  'use strict';
  const CY = (g.CY = g.CY || {}), TAU = Math.PI * 2, NR = 720;
  function rayons(f) { const r = new Float64Array(NR); let m = 0; for (let i = 0; i < NR; i++) { r[i] = f(i / NR * TAU); m = Math.max(m, r[i]); } for (let i = 0; i < NR; i++) r[i] *= 0.5 / m; return r; }
  // contour donné par sa demi-largeur aux hauteurs −1…1 (courbe lisse par les points), puis arrondi : on ne garde que 40 harmoniques de r(θ)
  function profil(pts) {
    const X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), n = X.length, m = Y.map((_, i) => (i === 0 || i === n - 1 ? 0 : (Y[i + 1] - Y[i - 1]) / (X[i + 1] - X[i - 1])));
    const w2 = (y) => { if (y <= X[0] || y >= X[n - 1]) return 0; let i = 0; while (y > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (y - X[i]) / h, u = 1 - t; return Math.max(0, u * u * ((1 + 2 * t) * Y[i] + t * h * m[i]) + t * t * ((3 - 2 * t) * Y[i + 1] - u * h * m[i + 1])); };   // carré de la demi-largeur : les bouts sont ronds
    const r = new Float64Array(NR); for (let i = 0; i < NR; i++) { const t = i / NR * TAU, c = Math.abs(Math.cos(t)), s = Math.sin(t); let lo = 0, hi = 1.5; for (let k = 0; k < 40; k++) { const q = (lo + hi) / 2; if ((c * q) ** 2 < w2(s * q)) lo = q; else hi = q; } r[i] = lo; }
    const o = new Float64Array(NR); for (let k = 0; k <= 40; k++) { let A = 0, B = 0; for (let i = 0; i < NR; i++) { A += r[i] * Math.cos(k * i / NR * TAU); B += r[i] * Math.sin(k * i / NR * TAU); } const f = (k ? 2 : 1) / NR * Math.exp(-((k / 36) ** 4)); for (let i = 0; i < NR; i++) o[i] += f * (A * Math.cos(k * i / NR * TAU) + B * Math.sin(k * i / NR * TAU)); }
    return (t) => o[Math.round(t / TAU * NR) % NR];
  }
  const carres = (L) => L.map(([y, w]) => [y, w * w]);
  // violon : grand ventre en bas, taille en C, épaules ; proportions d'un violon (largeurs 0,58, 0,31 et 0,47 de la hauteur)
  const violon = profil(carres([[-1, 0], [-.98, .25], [-.90, .43], [-.76, .55], [-.55, .59], [-.36, .565], [-.25, .53], [-.17, .39], [-.03, .315], [.11, .312], [.23, .36], [.30, .435], [.42, .465], [.58, .475], [.76, .435], [.89, .33], [.97, .18], [1, 0]]));
  const etoile = (t) => 1 + 0.165 * Math.cos(5 * (t - Math.PI / 2)) + 0.022 * Math.cos(10 * (t - Math.PI / 2));
  // feuille : large en bas, effilée vers le haut
  const feuille = profil(carres([[-1, 0], [-.92, .22], [-.76, .42], [-.5, .56], [-.2, .575], [.12, .49], [.42, .345], [.68, .20], [.88, .085], [1, 0]]));

  const FORMES = {
    carre: { nom: 'Carré', type: 'rect', b: 1, phrase: 'La plaque de Chladni.' },
    rectangle: { nom: 'Rectangle', type: 'rect', b: 1.35, phrase: 'Un côté plus long : les notes se dédoublent.' },
    disque: { nom: 'Disque', type: 'disque', phrase: 'Des cercles et des rayons.' },
    violon: { nom: 'Violon', type: 'contour', f: violon, symetrique: true, phrase: 'Les luthiers règlent leurs tables ainsi.' },
    etoile: { nom: 'Étoile', type: 'contour', f: etoile, symetrique: true, phrase: 'Cinq branches, des rosaces à cinq pétales.' },
    feuille: { nom: 'Feuille', type: 'contour', f: feuille, symetrique: true, phrase: 'Des nervures que personne n’a dessinées.' },
  };
  for (const k in FORMES) { const F = FORMES[k]; F.id = k; if (F.type === 'contour') F.rayons = rayons(F.f); if (F.type === 'disque') { F.rayons = new Float64Array(NR).fill(0.5); F.symetrique = true; } }

  // constantes d'élasticité usuelles : E (Pa), ρ (kg/m³), ν ; ep : épaisseur (mm) ; zeta : amortissement modal
  const MATIERES = {
    ardoise: { nom: 'Ardoise', E: 50e9, rho: 2750, nu: 0.25, ep: 0.9, zeta: 0.007 },
    acier: { nom: 'Acier', E: 200e9, rho: 7850, nu: 0.3, ep: 1.0, zeta: 0.004 },
    cuivre: { nom: 'Cuivre', E: 120e9, rho: 8940, nu: 0.34, ep: 1.2, zeta: 0.006 },
    laiton: { nom: 'Laiton', E: 100e9, rho: 8500, nu: 0.34, ep: 1.2, zeta: 0.005 },
  };
  // hertz pour une fréquence réduite λ = 1 : f = λ / (2π a²) · √(D / ρh)
  function hertz(mat, tailleMm) { const h = mat.ep / 1000, a = tailleMm / 1000; return Math.sqrt(mat.E * h * h / (12 * mat.rho * (1 - mat.nu * mat.nu))) / (TAU * a * a); }

  // distance signée (négative dedans, en largeurs) ; b : hauteur du rectangle
  function distance(F, b) {
    if (F.type === 'rect') { const hx = 0.5, hy = b / 2, r = 0.012; return (x, y) => { const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; }; }
    if (F.type === 'disque') return (x, y) => Math.hypot(x, y) - 0.5;
    const n = NR, P = new Float64Array(n * 2); for (let i = 0; i < n; i++) { const t = i / n * TAU; P[2 * i] = F.rayons[i] * Math.cos(t); P[2 * i + 1] = F.rayons[i] * Math.sin(t); }
    return (x, y) => {
      let m = 1e9, k = 0; for (let i = 0; i < n; i += 4) { const d = (x - P[2 * i]) ** 2 + (y - P[2 * i + 1]) ** 2; if (d < m) { m = d; k = i; } }
      m = 1e9; for (let j = k - 5; j <= k + 5; j++) { const a = ((j % n) + n) % n, c = (a + 1) % n, ax = P[2 * a], ay = P[2 * a + 1], ex = P[2 * c] - ax, ey = P[2 * c + 1] - ay; const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); const d = (x - ax - t * ex) ** 2 + (y - ay - t * ey) ** 2; if (d < m) m = d; }
      let u = Math.atan2(y, x) / TAU * n; u = (u + n) % n; const i = Math.min(n - 1, u | 0), R = F.rayons[i] + (F.rayons[(i + 1) % n] - F.rayons[i]) * (u - i);
      return Math.sqrt(m) * (Math.hypot(x, y) < R ? -1 : 1);
    };
  }
  // paramètres pour CY.modes.calculer ; demi : demi-côté du carré de travail (un peu plus grand que la plaque)
  function demande(id, o) {
    const F = FORMES[id], b = F.type === 'rect' ? (o.b || F.b) : 1;
    const d = { type: F.type, nu: o.nu, vis: o.vis ? 0.028 : 0, grille: o.grille || 160, max: o.max || 120, demi: 0.54 };
    if (F.type === 'rect') { d.b = b; d.demi *= Math.max(1, b); } else { d.rayons = F.rayons; d.symetrique = !!F.symetrique; }
    return d;
  }
  CY.formes = { FORMES, MATIERES, hertz, distance, demande };
})(typeof window !== 'undefined' ? window : globalThis);
