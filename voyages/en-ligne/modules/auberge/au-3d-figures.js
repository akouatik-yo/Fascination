/* L'Auberge · les sculptures (AU.m3.voyageur, AU.m3.masque) : décrites par des champs de distance, puis maillées. Dessins originaux. */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {}), S = m3.S, V = m3.V, X = m3.X;

  /* ── le voyageur : redingote à pèlerine, haut-de-forme, sac et parapluie ; hauteur 1 (chapeau compris), regarde vers -y ── */
  const C = { gilet: [0.30, 0.15, 0.035], manteau: [0.016, 0.042, 0.078], cape: [0.012, 0.032, 0.062], pantalon: [0.12, 0.10, 0.085], botte: [0.028, 0.02, 0.016], echarpe: [0.42, 0.030, 0.018], peau: [0.62, 0.34, 0.22], barbe: [0.17, 0.075, 0.032], chapeau: [0.022, 0.02, 0.024], ruban: [0.45, 0.05, 0.03], sac: [0.26, 0.085, 0.025], laiton: [0.85, 0.58, 0.22], pep: [0.10, 0.035, 0.03], bois: [0.32, 0.14, 0.055], socle: [0.20, 0.085, 0.04], gant: [0.50, 0.30, 0.14], oeil: [0.02, 0.016, 0.014], blanc: [0.85, 0.80, 0.72], levre: [0.60, 0.22, 0.16] };
  const G = (x, s) => Math.exp(-(x * x) / (s * s));
  /* corps : liste de pièces { f, c (couleur), k (fondu avec les précédentes) } */
  const corps = [
    { c: 'botte', k: 0.006, f: (p) => { const x = Math.abs(p[0]) - 0.048; return Math.min(S.ellipse([x, p[1], p[2]], [0.004, -0.03, 0.045], [0.027, 0.058, 0.02]), S.capsule([x, p[1], p[2]], [0, 0.005, 0.045], [0, 0.005, 0.13], 0.024, 0.027)); } },
    { c: 'pantalon', k: 0.006, f: (p) => S.capsule([Math.abs(p[0]), p[1], p[2]], [0.047, 0.005, 0.115], [0.045, 0, 0.3], 0.03, 0.04) },
    { c: 'gilet', k: 0.004, f: (p) => S.max(S.capsule([p[0], (p[1] + 0.004) * 1.12, p[2]], [0, 0, 0.70], [0, 0, 0.36], 0.058, 0.070), 0.33 - p[2], 0.01) },
    { c: 'manteau', k: 0.006, f: (p) => {
      /* cloche plissée, ouverte devant */
      const z = p[2], t = Math.max(0, Math.min(1, (0.68 - z) / 0.5)), a = Math.atan2(p[1], p[0]), pli = Math.cos(a * 11 + Math.sin(a * 3) * 0.8) * 0.0075 * t * t;
      const rx = 0.088 + 0.052 * Math.pow(t, 1.25) - 0.012 * G(t - 0.34, 0.16) + pli, ry = rx * 0.84;
      let d = (Math.hypot(p[0] / rx, (p[1] - 0.004) / ry) - 1) * ry * 0.9; d = S.max(d, Math.max(0.17 - z, z - 0.74), 0.012);
      const f = 0.004 + 0.052 * Math.max(0, (0.44 - z) / 0.27); if (p[1] < 0) d = S.max(d, (f - Math.abs(p[0])) * 0.8, 0.012);   // pans écartés
      return S.max(d, -((Math.hypot(p[0] / (rx - 0.02), (p[1] - 0.004) / (ry - 0.02)) - 1) * ry * 0.85 + (z > 0.24 ? (z - 0.24) * 2 : 0)), 0.008);   // creux par-dessous
    } },
    { c: 'manteau', k: 0.02, f: (p) => S.capsule(p, [-0.098, 0.0, 0.70], [-0.142, -0.012, 0.545], 0.036, 0.031) },
    { c: 'manteau', k: 0.02, f: (p) => S.capsule(p, [-0.142, -0.012, 0.545], [-0.158, -0.045, 0.425], 0.031, 0.026) },
    { c: 'manteau', k: 0.02, f: (p) => S.capsule(p, [0.098, 0.0, 0.70], [0.150, -0.005, 0.565], 0.036, 0.031) },
    { c: 'manteau', k: 0.02, f: (p) => S.capsule(p, [0.150, -0.005, 0.565], [0.150, -0.105, 0.525], 0.031, 0.026) },
    { c: 'gant', k: 0.003, f: (p) => S.ellipse(p, [-0.160, -0.053, 0.392], [0.018, 0.02, 0.026]) },
    { c: 'gant', k: 0.003, f: (p) => S.ellipse(p, [0.150, -0.128, 0.522], [0.02, 0.022, 0.021]) },
    { c: 'cape', k: 0.004, f: (p) => {
      const z = p[2], t = Math.max(0, Math.min(1, (0.80 - z) / 0.225)), a = Math.atan2(p[1], p[0]), pli = Math.cos(a * 9 + 1.2) * 0.006 * t * t;
      const rx = 0.045 + 0.112 * Math.pow(t, 0.72) + 0.012 * t + pli, ry = rx * 0.80 - 0.004; let d = (Math.hypot(p[0] / rx, (p[1] - 0.002) / ry) - 1) * ry * 0.72; d = S.max(d, Math.max(0.575 - z, z - 0.80), 0.014);
      if (p[1] < 0) d = S.max(d, (0.001 + 0.018 * t - Math.abs(p[0])) * 0.8, 0.012); return d;
    } },
    { c: 'echarpe', k: 0.004, f: (p) => S.union(S.tore([p[0], p[1] + 0.004, p[2] + p[1] * 0.18], [0, 0, 0.795], 0.046, 0.0205 + 0.002 * Math.cos(Math.atan2(p[1], p[0]) * 8)), S.capsule(p, [0.012, -0.062, 0.785], [0.036, -0.112, 0.665], 0.016, 0.0185), 0.012) },
    { c: 'laiton', k: 0.001, f: (p) => { let d = 1; for (const z of [0.55, 0.50, 0.45]) d = Math.min(d, S.sphere([Math.abs(p[0]), p[1], p[2]], [0.021, -0.079 - (0.55 - z) * 0.08, z], 0.0065)); return d; } },
    /* sac de voyage */
    { c: 'sac', k: 0.003, f: (p) => { const q = [p[0] + 0.172, p[1] + 0.052, p[2] - 0.262], w = 1 - 0.28 * Math.max(0, q[2] + 0.02) / 0.09; return S.boite([q[0] / w, q[1], q[2]], [0, 0, 0], [0.034, 0.088, 0.066], 0.028) * 0.85; } },
    { c: 'laiton', k: 0.001, f: (p) => S.boite(p, [-0.172, -0.052, 0.331], [0.0105, 0.066, 0.0055], 0.004) },
    { c: 'pep', k: 0.002, f: (p) => { const q = [p[0] + 0.168, p[1] + 0.052, p[2] - 0.338]; return Math.max(Math.hypot(Math.hypot(q[1], q[2]) - 0.042, q[0]) - 0.0065, -q[2] - 0.01); } },
    { c: 'laiton', k: 0.001, f: (p) => { const y = Math.abs(p[1] + 0.052) - 0.045; return Math.max(S.boite([p[0] + 0.172, y, p[2] - 0.262], [0, 0, 0], [0.0365, 0.007, 0.0675], 0.02), 0.001); } },
    /* parapluie roulé, servant de canne */
    { c: 'pep', k: 0.002, f: (p) => S.capsule(p, [0.154, -0.139, 0.47], [0.166, -0.156, 0.085], 0.0165 + 0.002 * Math.cos(Math.atan2(p[1] + 0.147, p[0] - 0.16) * 6 + p[2] * 22), 0.0055) },
    { c: 'bois', k: 0.001, f: (p) => Math.min(S.capsule(p, [0.153, -0.137, 0.47], [0.1515, -0.133, 0.563], 0.0072), S.capsule(p, [0.166, -0.156, 0.085], [0.167, -0.158, 0.034], 0.004)) },
    { c: 'bois', k: 0.003, f: (p) => { const q = [p[0] - 0.151, p[1] + 0.110, p[2] - 0.563]; return Math.max(Math.hypot(Math.hypot(q[1], q[2]) - 0.024, q[0]) - 0.0075, -q[2] - 0.004); } }
  ];
  /* tête : 1,5 fois plus fine que le corps */
  const tete = [
    { c: 'peau', k: 0.01, f: (p) => S.ellipse(p, [0, -0.004, 0.872], [0.0485, 0.051, 0.060]) },
    { c: 'peau', k: 0.014, f: (p) => S.ellipse([Math.abs(p[0]), p[1], p[2]], [0.021, -0.041, 0.861], [0.0145, 0.0125, 0.0125]) },
    { c: 'peau', k: 0.007, f: (p) => Math.min(S.capsule(p, [0, -0.049, 0.880], [0, -0.061, 0.862], 0.0058, 0.0088), S.sphere([Math.abs(p[0]), p[1], p[2]], [0.0075, -0.056, 0.859], 0.0058)) },
    { c: 'peau', k: 0.005, f: (p) => S.ellipse([Math.abs(p[0]), p[1], p[2]], [0.0495, 0.002, 0.870], [0.0062, 0.0105, 0.0155]) },
    { c: 'blanc', k: 0.0012, f: (p) => S.sphere([Math.abs(p[0]), p[1], p[2]], [0.0185, -0.0415, 0.8825], 0.0088) },
    { c: 'oeil', k: 0.0006, f: (p) => S.sphere([Math.abs(p[0]), p[1], p[2]], [0.0180, -0.0475, 0.8825], 0.0048) },
    { c: 'barbe', k: 0.003, f: (p) => S.capsule([Math.abs(p[0]), p[1], p[2]], [0.0075, -0.0505, 0.8985], [0.0275, -0.0425, 0.8965], 0.0040, 0.0032) },
    { c: 'barbe', k: 0.004, f: (p) => { const s = 0.0014 * Math.sin(Math.atan2(p[0], -p[1]) * 24 + Math.sin(p[2] * 95) * 1.7) + 0.0007 * Math.sin(Math.atan2(p[0], -p[1]) * 43 - Math.sin(p[2] * 140) * 1.4); let d = S.ellipse(p, [0, -0.022, 0.832], [0.0445, 0.036, 0.040]); d = S.union(d, S.ellipse(p, [0, -0.036, 0.808], [0.026, 0.022, 0.034]), 0.02); d = S.union(d, S.ellipse([Math.abs(p[0]), p[1], p[2]], [0.043, -0.006, 0.858], [0.0095, 0.018, 0.030]), 0.012); return Math.max(d, -S.ellipse(p, [0, -0.0625, 0.8395], [0.0125, 0.012, 0.0042])) + s; } },
    { c: 'levre', k: 0.0015, f: (p) => S.ellipse(p, [0, -0.0525, 0.8385], [0.0115, 0.006, 0.0042]) },
    { c: 'barbe', k: 0.002, f: (p) => { const x = Math.abs(p[0]); return S.capsule([x, p[1], p[2]], [0.003, -0.0605, 0.8485], [0.0265, -0.0525, 0.8465 + 0.006 * Math.min(1, x / 0.026)], 0.0066, 0.0024) + 0.0007 * Math.sin(p[2] * 900 + x * 260); } },
    { c: 'barbe', k: 0.004, f: (p) => Math.max(S.ellipse(p, [0, 0.008, 0.872], [0.0525, 0.0535, 0.058]), -(p[1] - 0.006), p[2] - 0.915) + 0.0011 * Math.sin(Math.atan2(p[0], p[1]) * 26 + Math.sin(p[2] * 80)) },
    { c: 'chapeau', k: 0.0015, f: (p) => { const r = Math.hypot(p[0], p[1] * 0.94), z = p[2] - 0.913 - 0.9 * p[0] * p[0] + 0.02 * p[1]; return Math.max(r - 0.083, Math.abs(z) - 0.0034) * 0.85 - 0.0025; } },
    { c: 'chapeau', k: 0.007, f: (p) => { const z = p[2], t = (z - 0.913) / 0.1, r = Math.hypot(p[0], p[1] * 0.96); return Math.max(r - (0.0505 - 0.006 * Math.sin(Math.max(0, Math.min(1, t)) * 3.1) + 0.006 * Math.max(0, t)), 0.905 - z, z - 1.0) * 0.95 - 0.002; } },
    { c: 'ruban', k: 0.0008, f: (p) => { const r = Math.hypot(p[0], p[1] * 0.96); return Math.max(r - 0.0505, Math.abs(p[2] - 0.9285) - 0.0085) - 0.001; } }
  ];
  const DEVANT = { laiton: 1, or2: 1, oeil: 1, ruban: 1, levre: 1 }, MAT = { laiton: 'or', or2: 'or', chapeau: 'laque', socle: 'laque', botte: 'laque' }; for (const c of ['manteau', 'cape', 'pantalon', 'gilet', 'gilet2', 'tablier', 'chemise', 'culotte', 'toque', 'echarpe']) MAT[c] = 'drap';
  /* couleur d'un sommet : celle de la pièce la plus proche */
  const peindre = (p, L) => { let m = 9, c = L[0].c; for (const q of L) { const d = q.f(p) - (DEVANT[q.c] ? 0.0012 : 0); if (d < m) { m = d; c = q.c; } } return { mat: MAT[c] || 'peint', col: MAT[c] === 'or' ? [1, 1, 1] : C[c].map(Math.sqrt) }; };
  m3.matiere('drap', { teinte: [1, 1, 1], rug: 0.72 });
  m3.matiere('laque', { teinte: [1, 1, 1], rug: 0.24 });
  m3.figure('voyageur', function* () { return [yield* m3.sculpterPas(corps, [-0.235, -0.205, -0.01], [0.21, 0.165, 0.835], 0.0078, peindre), yield* m3.sculpterPas(tete, [-0.095, -0.1, 0.765], [0.095, 0.095, 1.012], 0.0039, peindre)]; });

  /* ── l'aubergiste : tablier, gilet, bras levés paumes au ciel ; hauteur de la tête comprise : 1 ; regarde vers -y ── */
  Object.assign(C, { chemise: [0.62, 0.55, 0.43], tablier: [0.66, 0.60, 0.50], gilet2: [0.20, 0.028, 0.022], culotte: [0.045, 0.05, 0.075], bas: [0.52, 0.46, 0.38], toque: [0.055, 0.12, 0.085], gris: [0.40, 0.36, 0.32] });
  const corps2 = [
    { c: 'botte', k: 0.004, f: (p) => S.ellipse([Math.abs(p[0]) - 0.052, p[1], p[2]], [0.004, -0.026, 0.019], [0.027, 0.056, 0.0185]) },
    { c: 'or2', k: 0.001, f: (p) => S.boite([Math.abs(p[0]) - 0.055, p[1], p[2]], [0, -0.058, 0.037], [0.011, 0.004, 0.008], 0.003) },
    { c: 'bas', k: 0.006, f: (p) => S.capsule([Math.abs(p[0]), p[1], p[2]], [0.055, 0.004, 0.03], [0.055, 0.004, 0.21], 0.019, 0.027) },
    { c: 'culotte', k: 0.006, f: (p) => S.union(S.capsule([Math.abs(p[0]), p[1], p[2]], [0.056, 0, 0.225], [0.052, 0, 0.36], 0.035, 0.05), S.ellipse(p, [0, 0, 0.40], [0.105, 0.088, 0.075]), 0.03) },
    { c: 'chemise', k: 0.012, f: (p) => S.union(S.ellipse(p, [0, -0.012, 0.50], [0.110, 0.104, 0.115]), S.ellipse(p, [0, 0.002, 0.63], [0.104, 0.074, 0.105]), 0.05) },
    { c: 'chemise', k: 0.022, f: (p) => S.capsule([Math.abs(p[0]), p[1], p[2]], [0.092, 0.0, 0.675], [0.172, -0.006, 0.795], 0.037, 0.034 + 0.003 * Math.sin(p[2] * 190)) },
    { c: 'chemise', k: 0.012, f: (p) => S.union(S.capsule([Math.abs(p[0]), p[1], p[2]], [0.172, -0.006, 0.795], [0.172, -0.02, 0.862], 0.034, 0.030), S.ellipse([Math.abs(p[0]), p[1], p[2]], [0.171, -0.021, 0.872], [0.034, 0.034, 0.012]), 0.006) },
    { c: 'peau', k: 0.004, f: (p) => S.capsule([Math.abs(p[0]), p[1], p[2]], [0.171, -0.021, 0.87], [0.158, -0.028, 1.008], 0.021, 0.0165) },
    { c: 'peau', k: 0.010, f: (p) => { const q = [Math.abs(p[0]), p[1], p[2]]; let d = S.ellipse(q, [0.146, -0.036, 1.026], [0.026, 0.024, 0.0105]); for (const [x, y, dx, dy] of [[0.128, -0.052, -0.018, -0.018], [0.138, -0.057, -0.010, -0.026], [0.150, -0.058, 0.0, -0.028], [0.161, -0.053, 0.009, -0.022]]) d = S.union(d, S.capsule(q, [x, y, 1.028], [x + dx, y + dy, 1.035], 0.0062, 0.005), 0.004); return S.union(d, S.capsule(q, [0.128, -0.028, 1.025], [0.108, -0.034, 1.034], 0.007, 0.0055), 0.005); } },
    { c: 'gilet2', k: 0.004, f: (p) => { const z = p[2]; let d = S.union(S.ellipse(p, [0, -0.010, 0.505], [0.117, 0.109, 0.112]), S.ellipse(p, [0, 0.002, 0.635], [0.102, 0.078, 0.102]), 0.05); d = S.max(d, 0.43 - z, 0.01); d = S.max(d, S.ellipse([Math.abs(p[0]), p[1], z], [0.118, 0, 0.695], [0.045, 0.09, 0.075]) * -1, 0.01); return p[1] < 0 ? S.max(d, (Math.max(0, (z - 0.56) * 0.42) - Math.abs(p[0])) * 0.85, 0.008) : d; } },
    { c: 'or2', k: 0.001, f: (p) => { let d = 1; for (let i = 0; i < 4; i++) d = Math.min(d, S.sphere(p, [0.012, -0.119 + 0.09 * i * i * 0.022 + (i === 3 ? 0.014 : 0), 0.475 + i * 0.034], 0.0062)); return d; } },
    { c: 'tablier', k: 0.002, f: (p) => { const z = p[2], a = Math.atan2(p[0], -p[1]), t = Math.max(0, Math.min(1, (0.46 - z) / 0.25)), r = Math.hypot(p[0] / 1.06, p[1]), R = 0.112 + 0.022 * t + 0.0055 * Math.cos(a * 13 + 0.8 * Math.sin(a * 4)) * t; let d = Math.abs(r - R + 0.003) - 0.0085; d = S.max(d, Math.max(0.205 + 0.0 * a - z, z - 0.462), 0.006); return S.max(d * 0.85, (Math.abs(a) - 1.32) * 0.09, 0.006); } },
    { c: 'tablier', k: 0.002, f: (p) => S.max(Math.abs(Math.hypot(p[0] / 1.06, p[1]) - 0.1145) - 0.0065, Math.abs(p[2] - 0.458) - 0.011, 0.004) }
  ];
  const tete2 = [
    { c: 'peau', k: 0.01, f: (p) => S.union(S.ellipse(p, [0, -0.006, 0.852], [0.056, 0.055, 0.060]), S.ellipse(p, [0, -0.014, 0.812], [0.050, 0.046, 0.034]), 0.03) },
    { c: 'peau', k: 0.02, f: (p) => S.capsule(p, [0, 0, 0.73], [0, 0, 0.81], 0.036) },
    { c: 'peau', k: 0.012, f: (p) => S.ellipse([Math.abs(p[0]), p[1], p[2]], [0.027, -0.044, 0.838], [0.0185, 0.0155, 0.0155]) },
    { c: 'nez', k: 0.006, f: (p) => S.union(S.ellipse(p, [0, -0.066, 0.846], [0.0125, 0.0135, 0.0115]), S.capsule(p, [0, -0.052, 0.868], [0, -0.064, 0.85], 0.005, 0.008), 0.006) },
    { c: 'peau', k: 0.005, f: (p) => S.ellipse([Math.abs(p[0]), p[1], p[2]], [0.057, 0.004, 0.850], [0.0075, 0.013, 0.018]) },
    { c: 'blanc', k: 0.0012, f: (p) => S.sphere([Math.abs(p[0]), p[1], p[2]], [0.0205, -0.0475, 0.8695], 0.0088) },
    { c: 'oeil', k: 0.0006, f: (p) => S.sphere([Math.abs(p[0]), p[1], p[2]], [0.0202, -0.0525, 0.8735], 0.0050) },
    { c: 'gris', k: 0.003, f: (p) => S.capsule([Math.abs(p[0]), p[1], p[2]], [0.009, -0.0555, 0.886], [0.031, -0.0465, 0.888], 0.0044, 0.0032) },
    { c: 'gris', k: 0.003, f: (p) => { const x = Math.abs(p[0]); return S.union(S.capsule([x, p[1], p[2]], [0.004, -0.066, 0.829], [0.032, -0.056, 0.822], 0.0088, 0.0062), S.capsule([x, p[1], p[2]], [0.032, -0.056, 0.822], [0.046, -0.050, 0.838], 0.0058, 0.0022), 0.006) + 0.0009 * Math.sin(p[0] * 520 + p[2] * 260); } },
    { c: 'levre', k: 0.0015, f: (p) => S.ellipse(p, [0, -0.0535, 0.8145], [0.015, 0.0065, 0.0042]) },
    { c: 'gris', k: 0.003, f: (p) => S.max(S.ellipse(p, [0, 0.006, 0.852], [0.0600, 0.0590, 0.056]), Math.max(-(p[1] - 0.004), p[2] - 0.886), 0.006) + 0.0012 * Math.sin(Math.atan2(p[0], p[1]) * 24 + p[2] * 60) },
    { c: 'toque', k: 0.002, f: (p) => { const q = S.ellipse(p, [0, 0.002, 0.898], [0.0595, 0.0600, 0.034]), h = S.union(S.capsule(p, [0, 0.0, 0.905], [0.022, 0.030, 0.952], 0.045, 0.024), S.capsule(p, [0.022, 0.030, 0.952], [0.060, 0.050, 0.928], 0.022, 0.010), 0.02); return S.union(q, h, 0.02) + 0.0010 * Math.sin(p[2] * 380); } },
    { c: 'toque2', k: 0.001, f: (p) => S.tore([p[0], p[1] - 0.002, p[2]], [0, 0, 0.891], 0.0555, 0.0082) },
    { c: 'toque2', k: 0.001, f: (p) => S.sphere(p, [0.066, 0.054, 0.916], 0.0125) + 0.0014 * Math.sin(p[0] * 700) * Math.sin(p[2] * 700) }
  ];
  Object.assign(C, { or2: [1, 1, 1], nez: [0.66, 0.27, 0.19], toque2: [0.62, 0.50, 0.30] });
  m3.figure('aubergiste', function* () { return [yield* m3.sculpterPas(corps2, [-0.225, -0.15, -0.008], [0.225, 0.13, 1.062], 0.0082, peindre), yield* m3.sculpterPas(tete2, [-0.085, -0.095, 0.735], [0.095, 0.085, 0.99], 0.0041, peindre)]; });

  /* ── le masque : visage souriant dans une couronne de feuilles ; une seule surface h(x, z), vue de face (bombée) ou de dos (creuse) ── */
  const ab = Math.abs;
  function visage(p) {
    const q = [ab(p[0]), p[1], p[2]]; let d = S.ellipse(p, [0, -0.022, 0.004], [0.098, 0.092, 0.142]);
    d = S.union(d, S.ellipse(p, [0, 0.012, -0.082], [0.060, 0.066, 0.056]), 0.05);
    d = S.union(d, S.ellipse(p, [0, 0.014, 0.074], [0.080, 0.068, 0.066]), 0.05);
    d = S.union(d, S.ellipse(q, [0.050, 0.047, -0.016], [0.031, 0.026, 0.026]), 0.035);               // pommettes
    d = S.moins(d, S.ellipse(q, [0.037, 0.096, 0.020], [0.028, 0.021, 0.0165]), 0.022);               // orbites
    d = S.union(d, S.capsule(q, [0.012, 0.079, 0.040], [0.040, 0.0765, 0.0505], 0.0075, 0.0070), 0.014); d = S.union(d, S.capsule(q, [0.040, 0.0765, 0.0505], [0.068, 0.054, 0.040], 0.0070, 0.0045), 0.014);
    /* yeux : globe, paupières, iris gravé */
    let g = S.sphere(q, [0.0365, 0.0585, 0.0195], 0.0185); const r = Math.hypot(q[0] - 0.0355, p[2] - 0.0200); if (p[1] > 0.06) { g += 0.0011 * G(r - 0.0083, 0.0011) + 0.0040 * G(r, 0.0036) - 0.0012 * G(Math.hypot(p[0] - Math.sign(p[0]) * 0.0355 + 0.0028, p[2] - 0.0232), 0.0014); }
    d = S.union(d, g, 0.002);
    const pau = S.sphere(q, [0.0365, 0.0583, 0.0195], 0.0212), arcH = 0.0255 - 14 * Math.pow(q[0] - 0.0355, 2), arcB = 0.0110 + 9 * Math.pow(q[0] - 0.0365, 2);
    d = S.union(d, Math.max(pau, arcH - p[2]), 0.0035); d = S.union(d, Math.max(pau + 0.0006, p[2] - arcB), 0.004);
    d = S.moins(d, S.capsule(q, [0.018, 0.083, 0.0325], [0.056, 0.0745, 0.0315], 0.0016), 0.006);     // pli de la paupière
    /* nez */
    d = S.union(d, S.capsule(p, [0, 0.0795, 0.036], [0, 0.1040, -0.020], 0.0072, 0.0115), 0.016); d = S.union(d, S.ellipse(p, [0, 0.1055, -0.0255], [0.0135, 0.0135, 0.0115]), 0.008);
    d = S.union(d, S.ellipse(q, [0.0135, 0.0915, -0.0290], [0.0085, 0.0130, 0.0085]), 0.006); d = S.moins(d, S.capsule(q, [0.0205, 0.100, -0.0225], [0.0225, 0.086, -0.034], 0.0013), 0.006);
    d = S.moins(d, S.capsule(p, [0, 0.0975, -0.0425], [0, 0.0945, -0.0545], 0.0030, 0.0036), 0.006);  // sillon sous le nez
    d = S.moins(d, S.capsule(q, [0.0235, 0.0965, -0.0320], [0.0405, 0.0785, -0.0600], 0.0030, 0.0020), 0.016);
    /* bouche */
    d = S.union(d, S.ellipse(p, [0, 0.070, -0.066], [0.040, 0.0215, 0.022]), 0.02);
    d = S.union(d, S.capsule(q, [0.0045, 0.0920, -0.0600], [0.0310, 0.0775, -0.0612], 0.0052, 0.0020), 0.004); d = S.union(d, S.capsule(q, [0, 0.0895, -0.0735], [0.0245, 0.0775, -0.0672], 0.0068, 0.0025), 0.004);
    d = S.moins(d, S.capsule(q, [0, 0.0985, -0.0662], [0.0165, 0.0930, -0.0668], 0.0017), 0.0025); d = S.moins(d, S.capsule(q, [0.0165, 0.0930, -0.0668], [0.0350, 0.0775, -0.0600], 0.0017), 0.0025); d = S.moins(d, S.sphere(q, [0.0365, 0.0795, -0.0590], 0.0034), 0.008);
    d = S.moins(d, S.capsule(p, [-0.012, 0.0880, -0.0865], [0.012, 0.0880, -0.0865], 0.0045), 0.014);
    d = S.union(d, S.ellipse(p, [0, 0.0660, -0.1060], [0.0215, 0.0195, 0.0165]), 0.022);
    return d;
  }
  /* feuilles : couronne de deux rangs, plus une collerette sous le menton ; chaque feuille : pied, direction, longueur, largeur, hauteur */
  const FE = []; (function () {
    const N1 = 17, N2 = 17, E = (a, k) => [0.094 * k * Math.sin(a), 0.004 + 0.139 * k * Math.cos(a)];
    for (let i = 0; i < N2; i++) { const a = (i + 0.5) / N2 * 6.2832; FE.push({ o: E(a, 0.96), a, L: 0.078, l: 0.026, h: 0.010, base: 0.007 }); }
    for (let i = 0; i < N1; i++) { const a = i / N1 * 6.2832, bas = Math.cos(a) < -0.55; FE.push({ o: E(a, bas ? 0.93 : 0.86), a: a + 0.12 * Math.sin(i * 2.4), L: bas ? 0.066 : 0.074, l: 0.0245, h: 0.0145, base: bas ? 0.018 : 0.024 }); }
  })();
  function feuille(f, x, z) {
    const s = Math.sin(f.a), c = Math.cos(f.a), dx = x - f.o[0], dz = z - f.o[1], u = (dx * s + dz * c) / f.L; if (u < 0 || u > 1) return -1;
    let v = (dx * c - dz * s) / f.l; v -= 0.12 * Math.sin(u * 3.1 + f.a * 3); const av = ab(v), lob = 1 - 0.20 * Math.pow(ab(Math.sin(u * 9.4 + 0.3)), 1.5) * (u < 0.92 ? 1 : 0), w = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.75) * lob; if (av >= w) return -1;
    const b = av / w, bord = Math.sqrt(1 - b * b), ner = Math.cos((u * 6.2 - av * 1.9) * 6.283);
    return f.base * (1 - u * 0.92) + f.h * (0.25 + 0.75 * bord) * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.12))) - 0.0030 * G(v, 0.09) + 0.0010 * ner * bord * (1 - G(v, 0.12)) + 0.003 * b * b * bord;
  }
  const baies = [[0, 0.150, 0.0105], [0.018, 0.146, 0.009], [-0.018, 0.146, 0.009], [0.009, 0.161, 0.008], [-0.009, 0.161, 0.008]];
  m3.relief = function (x, z, depart) {
    /* hauteur du relief au point (x, z), en mètres ; le visage, les feuilles, le plat */
    let h = 0; const e = Math.hypot(x / 0.112, (z - 0.004) / 0.156);
    if (e < 1.02) { let y = depart || 0.13; if (depart && visage([x, y, z]) < 0.002) y = 0.13; for (let i = 0; i < 46; i++) { const d = visage([x, y, z]); if (d < 0.00012) break; y -= d * 0.92; if (y < -0.002) { y = -0.002; break; } } h = Math.max(0, y); }
    for (const f of FE) { const q = feuille(f, x, z); if (q > h) h = q; }
    for (const [a, b, r] of baies) { const d = Math.hypot(x - a, z - b); if (d < r) h = Math.max(h, 0.032 + Math.sqrt(r * r - d * d)); }
    return h;
  };
  /* maillage : nappe polaire resserrée au centre ; coque mince (4 mm) : bombée d'un côté (vers -y), creuse de l'autre (vers +y) */
  m3.figure('masque', function* () {
    const NR = 126, NA = 272, pos = [], nor = [], idx = [], R = (a) => 1 + 0.030 * Math.pow(ab(Math.cos(a * 8.5)), 0.7), bx = 0.166, bz = 0.212, ep = 0.0035;
    const H = new Float32Array((NR + 1) * NA), XZ = new Float32Array((NR + 1) * NA * 2);
    for (let j = 0; j <= NR; j++) for (let i = (yield, 0); i < NA; i++) { const a = i / NA * 6.283185, t = Math.pow(j / NR, 0.86), r = t * R(a), x = bx * r * Math.sin(a), z = bz * r * Math.cos(a), k = j * NA + i; XZ[k * 2] = x; XZ[k * 2 + 1] = z; const bord = Math.max(0, (t - 0.955) / 0.045); H[k] = Math.max(m3.relief(x, z, j ? H[k - NA] + 0.012 : 0), 0.004 * (1 - bord * bord) + 0.0025 * Math.exp(-Math.pow((t - 0.94) / 0.018, 2))); }
    for (const face of [0, 1]) {
      const b = pos.length / 3;
      for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) {
        const k = j * NA + i, k0 = Math.max(0, j - 1) * NA + i, k1 = Math.min(NR, j + 1) * NA + i, ka = j * NA + (i + 1) % NA, kb = j * NA + (i + NA - 1) % NA;
        const P = (q) => [XZ[q * 2], -H[q], XZ[q * 2 + 1]]; let n = j ? V.norm(V.cx(V.sub(P(k1), P(k0)), V.sub(P(ka), P(kb)))) : [0, -1, 0]; if (n[1] > 0) n = V.mul(n, -1);
        pos.push(XZ[k * 2], -H[k] + (face ? ep : 0), XZ[k * 2 + 1]); nor.push(...(face ? V.mul(n, -1) : n));
      }
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = b + j * NA + i, c = b + j * NA + (i + 1) % NA, d = a + NA, e = c + NA; if (j) idx.push(a, c, d); idx.push(c, e, d); }
    }
    const n0 = (NR + 1) * NA, base = NR * NA, s0 = pos.length / 3;
    for (let i = 0; i < NA; i++) for (const f of [0, n0]) { const k = (base + i + f) * 3, a = i / NA * 6.283185; pos.push(pos[k], pos[k + 1], pos[k + 2]); nor.push(Math.sin(a), 0, Math.cos(a)); }
    for (let i = 0; i < NA; i++) { const a = s0 + i * 2, b = s0 + ((i + 1) % NA) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return { pos, nor: new Float32Array(nor), idx, H, XZ, NR, NA, ep };
  });
})(window.AU);
