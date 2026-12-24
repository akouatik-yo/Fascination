/* Badaboum & Fils · bf-son.js : la masse d'un immeuble qui descend, les charges à voix, le pigeon, le film au ralenti et à l'envers.
 * Moteur commun ../son/moteur-son.js (à charger avant) : tout est fabriqué d'avance, un seul AudioContext, 24 voix au plus, limiteur.
 * BF.son → { allumer(on), film(film), image(t, vitesse), compte(n), sifflet(fois), voix(type, p), bruit(n), commande(nom, p), taire(), voulu(), actif() }
 * Muet tant qu'allumer(true) n'a pas été appelé (depuis un toucher). Aucun son n'imite un explosif réel : tout est cartoon. */
(function (g) {
  'use strict';
  const BF = (g.BF = g.BF || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  /* ═══ petite lutherie hors ligne ═══ */
  function modes(d, taux, liste, ct) {
    const nc = Math.max(2, Math.round((ct || 0.0006) * taux));
    for (const [f, tau, a, t0] of liste) {
      if (f > taux * 0.45) continue;
      const w = TAU * f / taux, r = Math.exp(-1 / (tau * taux)), A = 2 * r * Math.cos(w), B = -r * r, n0 = Math.round((t0 || 0) * taux), norme = a * Math.sin(w) * 3.14 / nc; let u = 0, v = 0;
      for (let n = n0; n < d.length; n++) { const k = n - n0, y = A * u + B * v + (k < nc ? Math.sin(Math.PI * k / nc) * norme : 0); v = u; u = y; d[n] += y; if (k > nc && Math.abs(u) + Math.abs(v) < 1e-6) break; }
    }
  }
  function grain(d, taux, o, t0, a, att, chute, fb, fh) {
    const n0 = Math.round(t0 * taux), c = 1 - Math.exp(-TAU * fb / taux), c2 = fh ? 1 - Math.exp(-TAU * fh / taux) : 0, n1 = Math.min(d.length, n0 + Math.round((att + chute * 7) * taux)); let y = 0, z = 0;
    for (let n = n0; n < n1; n++) { const t = (n - n0) / taux; y += c * (o.alea() * 2 - 1 - y); let v = y; if (c2) { z += c2 * (y - z); v = y - z; } d[n] += a * v * (t < att ? t / att : Math.exp(-(t - att) / chute)); }
  }
  // un ton qui glisse (le corps d'un « boum » de dessin animé, un caillou, un ressort)
  function ton(d, taux, t0, dur, f0, f1, a, att, chute) {
    const n0 = Math.round(t0 * taux), n = Math.min(d.length - n0, Math.round(dur * taux)); let ph = 0;
    for (let i = 0; i < n; i++) { const u = i / n, t = i / taux; ph += TAU * f0 * Math.pow(f1 / f0, u) / taux; d[n0 + i] += a * Math.sin(ph) * Math.min(1, t / (att || 0.003)) * Math.exp(-t / (chute || dur / 3)) * Math.min(1, (1 - u) / 0.1); }
  }
  function voix(d, taux, o, t0, dur, hauteur, formants, a, souffle, rauque) {
    const n0 = Math.round(t0 * taux), n = Math.min(d.length - n0, Math.round(dur * taux)), x = new Float32Array(n); let ph = 0, j = 1, prec = 0;
    for (let i = 0; i < n; i++) { const u = i / n; ph += hauteur(u) * j / taux; if (ph >= 1) { ph -= 1; j = 1 + (o.alea() - 0.5) * (rauque || 0.03); } const gl = ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) ** 2 : 0; x[i] = (gl - prec) * 14 + (o.alea() * 2 - 1) * (souffle || 0.02); prec = gl; }
    const s = new Float32Array(n);
    for (const [f, q, k] of formants) {
      let y1 = 0, y2 = 0, x1 = 0, x2 = 0, a1 = 0, a2 = 0, b0 = 0;
      for (let i = 0; i < n; i++) { if ((i & 63) === 0) { const ff = typeof f === 'function' ? f(i / n) : f, w = TAU * ff / taux, al = Math.sin(w) / (2 * q), a0 = 1 + al; b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; } const y = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; s[i] += y * k; }
    }
    let cr = 1e-6; for (let i = 0; i < n; i++) cr = Math.max(cr, Math.abs(s[i]));
    for (let i = 0; i < n; i++) { const u = i / n; d[n0 + i] += s[i] * a / cr * Math.min(1, i / (0.02 * taux)) * Math.min(1, (1 - u) / 0.2); }
  }
  const norme = (d, c) => { let m = 1e-9; for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > m) m = x; } const k = c / m; for (let i = 0; i < d.length; i++) d[i] *= k; };
  const R = (duree, f, crete, variantes, plus) => Object.assign({ duree, variantes: variantes || 1, calcul(T, taux, i, o) { f(T[0], taux, o, i, 1 + (i - ((variantes || 1) - 1) / 2) * 0.09); norme(T[0], crete); } }, plus);
  // voyelles (deux formants qui comptent, un troisième pour la présence)
  const V = { a: [800, 1200, 2600], e: [500, 1800, 2500], i: [300, 2300, 3000], o: [480, 850, 2500], ou: [320, 800, 2300], un: [600, 1050, 2400] };
  const F = (v) => V[v].map((f, k) => [f, [6, 9, 10][k], [1, 0.7, 0.3][k]]);
  const G = (v, w) => V[v].map((f, k) => [(u) => f + (V[w][k] - f) * u, [6, 9, 10][k], [1, 0.7, 0.3][k]]);
  const syllabes = (liste) => (d, t, o) => { for (const [t0, dur, f0, f1, v, w, a, souffle, rauque, vib] of liste) voix(d, t, o, t0, dur, (u) => f0 + (f1 - f0) * u + (vib ? vib * Math.sin(TAU * 6 * u * dur) * Math.min(1, u * 3) : 0), G(v, w || v), a || 0.8, souffle, rauque); };

  /* ═══ les bruits de la chute ═══ */
  const craque = (d, t, o, i, k) => { let s = 0; for (let j = 0; j < 6; j++) { grain(d, t, o, s, o.ra(0.5, 1), 0.0002, o.ra(0.004, 0.014), 6000, 300); modes(d, t, [[o.ra(180, 420) * k, 0.03, 0.8, s], [o.ra(700, 1500) * k, 0.012, 0.5, s]], 0.0005); s += o.ra(0.008, 0.07); } };
  const masse = (d, t, o, i, k) => { ton(d, t, 0, 0.8, 95 * k, 34, 0.9, 0.006, 0.22); modes(d, t, [[112 * k, 0.16, 0.7], [178 * k, 0.11, 0.5], [263 * k, 0.07, 0.35]], 0.009); grain(d, t, o, 0, 2.2, 0.006, 0.22, 520); grain(d, t, o, 0, 0.6, 0.002, 0.07, 2800, 300); for (let j = 0; j < 30; j++) modes(d, t, [[o.ra(220, 900), 0.018, o.ra(0.05, 0.3), o.ra(0.03, 0.8)]], 0.002); };
  const verre = (d, t, o) => { for (let j = 0; j < 70; j++) { const s = Math.pow(o.alea(), 1.5) * 0.9, f = o.ra(2200, 6500); modes(d, t, [[f, o.ra(0.015, 0.09), o.ra(0.2, 1) * (1 - s), s], [f * 2.32, 0.012, 0.3 * (1 - s), s]], 0.00025); } grain(d, t, o, 0, 0.8, 0.002, 0.05, 9000, 2500); };
  const gravats = (d, t, o) => { for (let j = 0; j < 150; j++) { const s = o.alea() * (d.length / t - 0.05), f = o.ra(150, 1100); modes(d, t, [[f, o.ra(0.006, 0.03), o.ra(0.1, 1), s], [f * 2.7, 0.006, 0.3, s]], 0.0008); grain(d, t, o, s, o.ra(0.1, 0.7), 0.0003, 0.006, 3500, 300); } };
  const brique = (d, t, o, i, k) => { for (let j = 0; j < 14; j++) { const s = Math.pow(o.alea(), 1.4) * 0.45; modes(d, t, [[o.ra(600, 1300) * k, 0.016, o.ra(0.3, 1), s], [o.ra(1600, 2600), 0.008, 0.5, s]], 0.0004); grain(d, t, o, s, 0.6, 0.0003, 0.008, 4000, 500); } };
  const acier = (d, t, o, i, k) => { modes(d, t, [[143 * k, 0.5, 1], [394 * k, 0.35, 0.7], [772 * k, 0.22, 0.5], [1277 * k, 0.12, 0.35], [1906 * k, 0.07, 0.2]], 0.0015); grain(d, t, o, 0, 0.5, 0.001, 0.03, 3000, 200); };
  const pierreux = (d, t, o, i, k) => { modes(d, t, [[1250 * k, 0.02, 1], [2900 * k, 0.012, 0.5], [610 * k, 0.03, 0.6]], 0.0004); grain(d, t, o, 0, 0.5, 0.0002, 0.008, 6000, 1000); };
  // la même chose à l'envers, pour le rembobinage
  const envers = (f) => (d, t, o, i, k) => { f(d, t, o, i, k); d.reverse(); };

  const RECETTES = {
    'bf-crac': R(0.6, craque, 0.55, 4),
    'bf-fissure': R(0.12, (d, t, o, i, k) => { grain(d, t, o, 0, 1, 0.0002, 0.006, 7000, 900); modes(d, t, [[900 * k, 0.008, 0.6]], 0.0003); }, 0.4, 4),
    'bf-masse': R(1.3, masse, 0.75, 4),
    'bf-choc': R(0.5, (d, t, o, i, k) => { modes(d, t, [[130 * k, 0.07, 1], [310 * k, 0.04, 0.6], [690 * k, 0.02, 0.3]], 0.003); grain(d, t, o, 0, 1.4, 0.002, 0.06, 1400, 80); }, 0.55, 4),
    'bf-verre': R(1.2, verre, 0.4, 3),
    'bf-brique': R(0.7, brique, 0.5, 3),
    'bf-acier': R(1.3, acier, 0.5, 2),
    'bf-caillou': R(0.9, (d, t, o) => { for (const [s, a, f] of [[0, 1, 1], [0.27, 0.55, 1.12], [0.42, 0.3, 1.2], [0.5, 0.16, 1.27]]) { modes(d, t, [[1500 * f, 0.018, a, s], [3300 * f, 0.01, a * 0.5, s], [720 * f, 0.025, a * 0.6, s]], 0.0004); grain(d, t, o, s, a * 0.4, 0.0002, 0.005, 7000, 1200); } }, 0.45),
    'bf-gronde': R(3.0, (d, t, o) => { grain(d, t, o, 0, 3, 0.001, 9, 170); grain(d, t, o, 0, 1.3, 0.001, 9, 480, 70); for (let j = 0; j < 60; j++) modes(d, t, [[o.ra(55, 190), o.ra(0.04, 0.12), o.ra(0.02, 0.12), o.alea() * 2.8]], 0.006); for (let n = 0; n < d.length; n++) d[n] *= 0.78 + 0.22 * Math.sin(TAU * 5.3 * n / t) * Math.sin(TAU * 1.7 * n / t + 1); }, 0.7, 1, { boucle: 0.5 }),
    'bf-gravats': R(2.0, gravats, 0.45, 1, { boucle: 0.3 }),
    'bf-poussiere': R(3.0, (d, t, o) => { grain(d, t, o, 0, 1, 0.001, 20, 3200, 700); for (let j = 0; j < 90; j++) grain(d, t, o, o.alea() * 2.9, o.ra(0.2, 0.9), 0.0004, 0.004, 5000, 1500); }, 0.3, 1, { boucle: 0.6 }),
    'bf-rembobine': R(1.0, (d, t, o) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t; ph += TAU * (760 + 180 * Math.sin(TAU * 11 * s)) / t; d[n] = 0.25 * Math.sin(ph) + 0.1 * Math.sin(2.7 * ph); } for (let k = 0; k < 24; k++) { modes(d, t, [[2600, 0.004, 0.5, k / 24]], 0.0003); grain(d, t, o, k / 24, 0.4, 0.015, 0.006, 4000, 1000); } }, 0.3, 1, { boucle: 0.15 }),
    'bf-inv-masse': R(1.3, envers(masse), 0.55, 2),
    'bf-inv-crac': R(0.6, envers(craque), 0.45, 2),
    'bf-inv-verre': R(1.2, envers(verre), 0.3, 2),
    'bf-inv-gravats': R(0.9, envers((d, t, o) => { gravats(d, t, o); for (let n = 0; n < d.length; n++) d[n] *= Math.exp(-3 * n / d.length); }), 0.4, 2),
    /* les charges qui partent : des bruits de théâtre */
    'bf-pop': R(0.35, (d, t, o, i, k) => { ton(d, t, 0, 0.14, 520 * k, 130, 1, 0.001, 0.04); grain(d, t, o, 0, 0.9, 0.001, 0.02, 4000, 500); }, 0.6, 3),
    'bf-boum': R(1.3, (d, t, o, i, k) => { ton(d, t, 0, 0.6, 210 * k, 42, 1, 0.003, 0.17); grain(d, t, o, 0, 2.4, 0.004, 0.17, 700); grain(d, t, o, 0, 1, 0.001, 0.04, 3600, 500); }, 0.75, 3),
    'bf-gel': R(1.6, (d, t, o) => { for (let j = 0; j < 90; j++) { const s = Math.pow(o.alea(), 0.7) * 1.3; modes(d, t, [[o.ra(3000, 7500), o.ra(0.01, 0.06), o.ra(0.1, 0.8), s]], 0.0002); } grain(d, t, o, 0, 0.4, 0.5, 0.3, 8000, 3000); }, 0.35),
    'bf-pouet': R(1.1, (d, t) => { for (const [t0, dur, f] of [[0, 0.22, 349], [0.26, 0.72, 466]]) { let lp = 0; const n0 = Math.round(t0 * t); for (let i = 0; i < dur * t; i++) { const s = i / t, x = ((s * f * (1 + 0.025 * Math.sin(TAU * 9 * s) + (t0 ? -0.04 * s : 0))) % 1) * 2 - 1; lp += 0.28 * (x - lp); d[n0 + i] += lp * Math.min(1, s / 0.02) * Math.min(1, (dur - s) / 0.06); } } }, 0.4),
    'bf-gonfle': R(2.4, (d, t, o) => { grain(d, t, o, 0, 0.7, 1.8, 0.1, 1200, 200); for (let s = 0.2; s < 2.0; s += 0.11 + s * 0.04) { modes(d, t, [[220 + s * 190 + o.ra(-30, 30), 0.03, 0.35, s], [800 + s * 300, 0.012, 0.2, s]], 0.002); } }, 0.45),
    'bf-ronfle': R(2.4, (d, t, o) => { voix(d, t, o, 0.02, 1.0, () => 58, F('o'), 0.9, 0.2, 0.35); voix(d, t, o, 1.25, 0.9, (u) => 330 - 90 * u, F('ou'), 0.35, 0.4, 0.05); }, 0.45, 1, { boucle: 0.2 }),
    /* une voix brève par charge, sans un mot */
    'bf-voix-timide': R(0.6, syllabes([[0, 0.12, 430, 470, 'i', 'e', 0.6, 0.15], [0.17, 0.28, 400, 320, 'e', 'i', 0.5, 0.2]]), 0.34),
    'bf-voix-diva': R(1.35, syllabes([[0, 1.3, 988, 1047, 'o', 'a', 1, 0.01, 0.01, 26]]), 0.42),
    'bf-voix-costaude': R(0.6, syllabes([[0, 0.16, 105, 120, 'un', 'o', 1, 0.08, 0.2], [0.2, 0.3, 135, 85, 'a', 'o', 1, 0.08, 0.15]]), 0.55),
    'bf-voix-retardataire': R(0.7, syllabes([[0, 0.13, 250, 240, 'ou', 'i', 0.7, 0.05], [0.16, 0.13, 250, 240, 'ou', 'i', 0.7, 0.05], [0.36, 0.3, 230, 390, 'e', 'i', 0.8, 0.1]]), 0.42),
    'bf-voix-grignoteuse': R(0.75, (d, t, o) => { syllabes([[0, 0.14, 330, 260, 'a', 'un', 0.8], [0.2, 0.14, 310, 240, 'a', 'un', 0.8], [0.44, 0.28, 300, 380, 'un', 'i', 0.6]])(d, t, o); for (const s of [0.12, 0.33]) for (let j = 0; j < 8; j++) grain(d, t, o, s + o.ra(0, 0.05), 0.5, 0.0003, 0.004, 5000, 900); }, 0.45),
    'bf-voix-ronfleuse': R(0.9, syllabes([[0, 0.85, 95, 75, 'o', 'ou', 1, 0.3, 0.35]]), 0.45),
    'bf-voix-glaciale': R(0.8, syllabes([[0, 0.7, 290, 270, 'ou', 'o', 0.6, 0.9, 0.02]]), 0.3),
    'bf-voix-moelleuse': R(0.9, syllabes([[0, 0.85, 215, 250, 'ou', 'o', 0.9, 0.12, 0.02, 4]]), 0.38),
    'bf-voix-farceuse': R(0.75, syllabes([[0, 0.09, 420, 520, 'i', 'i', 0.8, 0.1], [0.13, 0.09, 470, 570, 'i', 'i', 0.8, 0.1], [0.26, 0.09, 520, 620, 'i', 'i', 0.9, 0.1], [0.39, 0.3, 620, 360, 'a', 'e', 0.8, 0.1]]), 0.4),
    'bf-voix-gonflable': R(1.0, syllabes([[0, 0.9, 150, 320, 'a', 'i', 0.5, 0.9, 0.02]]), 0.34),
    'bf-voix-jumelle': R(0.7, syllabes([[0, 0.3, 350, 520, 'o', 'ou', 0.8], [0.06, 0.34, 440, 660, 'o', 'ou', 0.8], [0.45, 0.2, 520, 500, 'i', 'i', 0.5]]), 0.42),
    'bf-voix-patronne': R(0.6, syllabes([[0, 0.14, 200, 210, 'un', 'e', 1, 0.03, 0.05], [0.18, 0.34, 240, 150, 'o', 'a', 1, 0.03, 0.05]]), 0.55),
    /* le pigeon, le compte à rebours, le bureau */
    'bf-sifflet': R(0.45, (d, t, o) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t, f = 2400 + 150 * Math.sin(TAU * 31 * s) + 250 * Math.min(1, s / 0.05); ph += TAU * f / t; d[n] = (Math.sin(ph) + 0.25 * (o.alea() * 2 - 1) * Math.abs(Math.sin(ph / 2))) * Math.min(1, s / 0.012) * Math.min(1, (0.42 - Math.min(s, 0.42)) / 0.06); } }, 0.34),
    'bf-compte': R(0.5, (d, t, o) => { modes(d, t, [[196, 0.14, 1], [392, 0.09, 0.5], [587, 0.06, 0.3]], 0.002); grain(d, t, o, 0, 0.3, 0.001, 0.015, 3000, 300); }, 0.55),
    'bf-clic': R(0.09, (d, t, o, i, k) => { modes(d, t, [[1400 * k, 0.008, 1], [2900 * k, 0.005, 0.5]], 0.0003); grain(d, t, o, 0, 0.3, 0.0003, 0.003, 6000, 1000); }, 0.4, 3),
    'bf-tic': R(0.12, (d, t) => { modes(d, t, [[1050, 0.018, 1], [2100, 0.008, 0.4]], 0.0004); }, 0.35),
    'bf-pose': R(0.3, (d, t, o, i, k) => { ton(d, t, 0, 0.2, 320 * k, 130, 1, 0.002, 0.06); grain(d, t, o, 0.02, 0.8, 0.002, 0.025, 2600, 700); }, 0.5, 3),
    'bf-levier': R(0.55, (d, t, o) => { let s = 0; for (let j = 0; j < 7; j++) { modes(d, t, [[900 + j * 60, 0.008, 0.6, s], [2300, 0.005, 0.3, s]], 0.0003); s += 0.035; } modes(d, t, [[110, 0.08, 1.4, 0.28], [380, 0.06, 0.7, 0.28], [940, 0.1, 0.3, 0.28]], 0.002); grain(d, t, o, 0.28, 0.8, 0.001, 0.03, 1800); }, 0.6),
    'bf-petit': R(0.35, (d, t, o, i, k) => { ton(d, t, 0, 0.16, 420 * k, 140, 1, 0.002, 0.05); grain(d, t, o, 0, 0.7, 0.002, 0.05, 3200, 800); }, 0.45, 3),
    'bf-tampon': R(0.4, (d, t, o) => { ton(d, t, 0, 0.3, 170, 62, 1, 0.002, 0.07); grain(d, t, o, 0, 1, 0.001, 0.02, 1800); modes(d, t, [[480, 0.03, 0.4]], 0.001); }, 0.65),
    'bf-rate': R(1.2, syllabes([[0, 0.3, 190, 180, 'ou', 'un', 0.8, 0.05], [0.34, 0.75, 170, 100, 'ou', 'o', 0.8, 0.08]]), 0.4),
    'bf-bravo': R(1.5, (d, t) => { [523, 659, 784, 1047].forEach((f, k) => modes(d, t, [[f, 0.3, 1, k * 0.13], [f * 2.76, 0.06, 0.2, k * 0.13]], 0.0006)); modes(d, t, [[1047, 0.4, 0.6, 0.62], [784, 0.4, 0.5, 0.62], [262, 0.3, 0.6, 0.62]], 0.001); }, 0.5),
  };

  // calculées moins finement là où l'oreille n'y perd rien : sur tablette, aucune ne doit figer l'image
  for (const n in RECETTES) if (/voix|ronfle|gronde|rate|gonfle|pouet|masse|boum/.test(n)) RECETTES[n].taux = 22050; else if (/poussiere|gravats|brique|sifflet|bravo/.test(n)) RECETTES[n].taux = 32000;

  /* ═══ le direct ═══ */
  let moteur = null, prets = false, voulu = true, boucles = {}, dernier = {};
  function monter() {
    if (moteur || !g.MOTEUR_SON) return !!moteur;
    moteur = BF.sonMoteur || g.MOTEUR_SON.page({ voix: 19, latence: 0.08 });
    moteur.fabriquer(RECETTES).then(() => { prets = true; }, () => {});
    return true;
  }
  const maintenant = () => (moteur ? moteur.maintenant() : 0);
  const pan = (x) => borne((x || 0) / 30, -0.7, 0.7);
  const jouer = (nom, p) => (moteur && voulu ? moteur.jouer(nom, p) : false);
  function rare(cle, s, nom, p) { const t = maintenant(); if (dernier[cle] != null && t >= dernier[cle] && t - dernier[cle] < s) return false; dernier[cle] = t; return jouer(nom, p); }
  function nappe(nom, gain, vitesse, x) {
    let b = boucles[nom];
    if (!b) { if (!(gain > 0.002) || !moteur) return; b = boucles[nom] = moteur.boucle(nom, { gain: 0, bus: 'pres' }); }
    b.regler({ gain, vitesse: vitesse || 1, pan: pan(x) }, 0.07);
  }
  function arreterBoucles() { for (const k in boucles) boucles[k].arreter(0.05); boucles = {}; }

  /* ─── l'étude du film : où est la masse, à quelle vitesse, quand elle s'arrête ─── */
  const PAS = 0.05;
  let E = null;
  const vol = (m) => Math.max(0.001, m.taille[0] * m.taille[1] * m.taille[2]);
  function neuf(film) {
    let total = 0; for (const m of film.morceaux || []) if (!m.ne) total += vol(m);
    const vitres = (film.morceaux || []).some((m) => m.matiere === 'verre' || m.genre === 'facade' && m.matiere !== 'brique');
    return { film, vitres, total: Math.max(20, total), k: 1, chute: [], coups: [], debit: [], vit: [], dernierCoup: -9, iev: 0, nev: 0, liste: [], ronfle: [], t: null, fin: false, dernierT: null, poussiere: 0, silence: 0, bruit: 6, tCalme: null, caillou: false };
  }
  // avance l'étude jusqu'à ce que le film a déjà calculé (il peut être encore en cours)
  function etudier(max) {
    const f = E.film, pas = f.pas || 1 / 30, M = f.morceaux, I = f.images || [];
    let fait = 0;
    for (; E.k < I.length && fait < max; E.k++, fait++) {
      const a = I[E.k - 1], b = I[E.k], t = E.k * pas, n = Math.min(a.length, b.length) / 7; let ch = 0, frappe = 0, cx = 0;
      for (let i = 0; i < n; i++) {
        const m = M[i]; if (!m || (m.mort > 0 && m.mort <= t) || m.ne > t - pas) continue;
        const o = i * 7, dx = b[o] - a[o], dy = b[o + 1] - a[o + 1], dz = b[o + 2] - a[o + 2], vy = dy / pas, v = Math.min(30, Math.hypot(dx, dy, dz) / pas), w = vol(m), av = E.vit[i] || 0;
        if (v > 0.6) ch += w * v;
        if (av < -2.5 && vy - av > 2) { const c = w * Math.min(25, vy - av); frappe += c; cx += c * b[o]; }
        E.vit[i] = vy;
      }
      const j = Math.round(t / PAS); E.chute[j] = E.chute[j + 1] = Math.sqrt(borne(ch / (E.total * 7), 0, 1));
      // un paquet d'étages qui touche : un grand coup
      const force = Math.sqrt(borne(frappe / (E.total * 2.2), 0, 1));
      if (force > 0.07 && (t - E.dernierCoup > 0.16 || force > 0.5 && t - E.dernierCoup > 0.08)) { E.liste.push({ t, genre: 'masse', force, x: cx / (frappe || 1) }); E.dernierCoup = t; }
    }
    const ev = f.evenements || [], avantN = E.liste.length;
    for (; E.nev < ev.length; E.nev++) {
      const e = ev[E.nev];
      if (e.type === 'poussiere') { const j = Math.round(e.t / PAS); E.debit[j] = (E.debit[j] || 0) + e.force; continue; }
      if (e.type === 'fissure' && E.nev % 7) continue;
      if (e.type === 'calme') E.tCalme = e.t;
      E.liste.push(Object.assign({ genre: e.type }, e));
      if (e.type === 'charge' && e.charge === 'ronfleuse') E.ronfle.push([e.t, e.t + 4]);
    }
    if (E.liste.length !== avantN) E.liste.sort((a, b) => a.t - b.t);
    const b = f.bilan && f.bilan.bruit; E.bruit = b != null ? b : E.prevu != null ? E.prevu : 6;
  }
  // bruit prévu (0..10) → volume de toute la chute : chaque point s'entend
  const volume = () => 0.22 + 0.78 * Math.pow(borne(E.bruit / 9, 0, 1), 1.3);
  const sourdine = (t) => (E.ronfle.some(([a, b]) => t >= a && t < b) ? 0.45 : 1);

  const MATIERES = { verre: 'bf-verre', brique: 'bf-brique', pierre: 'bf-brique', acier: 'bf-acier', metal: 'bf-acier', bois: 'bf-crac', beton: 'bf-choc' };
  const DEPART = { timide: ['bf-pop', 0.3, 1.4], diva: ['bf-boum', 0.75, 1.35], costaude: ['bf-boum', 0.95, 0.75], retardataire: ['bf-boum', 0.65, 1.05], grignoteuse: ['bf-brique', 0.45, 1.2], ronfleuse: null, glaciale: ['bf-gel', 0.5, 1], moelleuse: ['bf-gonfle', 0.5, 1.5], farceuse: ['bf-pouet', 0.6, 1], gonflable: ['bf-gonfle', 0.6, 0.85], jumelle: ['bf-acier', 0.4, 2.1], patronne: ['bf-tampon', 0.7, 0.8] };

  function declenche(e, v, x) {
    const k = volume() * sourdine(e.t), p = pan(e.x), r = Math.pow(borne(v, 0.1, 1.5), 0.55), f = e.force == null ? 0.5 : borne(e.force, 0, 1), g0 = (nom, gain, o) => jouer(nom, Object.assign({ gain: gain * k, pan: p, vitesse: r * (0.92 + Math.random() * 0.16), groupe: 0 }, o));
    const rr = (cle, s, nom, gain, o) => rare(cle, s, nom, Object.assign({ gain: gain * k, pan: p, vitesse: r * (0.9 + Math.random() * 0.2), groupe: 0 }, o));
    switch (e.genre) {
      case 'charge': {
        const q = DEPART[e.charge];
        if (q) rr('d' + e.charge, 0.05, q[0], q[1] / k * (0.55 + 0.45 * k), { vitesse: q[2] * r, priorite: 2 });
        rr('v' + e.charge, 0.6, 'bf-voix-' + e.charge, 0.5 / k, { vitesse: r, priorite: 2.5 });      // la voix reste audible quel que soit le bruit
        break;
      }
      case 'masse': g0('bf-masse', 0.55 + 0.9 * e.force, { priorite: 2, vitesse: r * (1.2 - 0.4 * e.force) }); if (E.vitres && e.force > 0.09) rr('pv', 0.55, 'bf-verre', 0.25 + 0.7 * e.force, { delai: 0.14 / r }); if (e.force > 0.35) rr('gr', 0.25, 'bf-brique', 0.35 * e.force, { delai: 0.07 / r }); break;
      case 'rompt': if (f > 0.15) rr('cr', 0.09, 'bf-crac', 0.35 + 0.6 * f); break;
      case 'fissure': rr('fi', 0.07, 'bf-fissure', 0.14 + 0.2 * f); break;
      case 'choc': if (f > 0.05) rr('ch', 0.08, 'bf-choc', 0.3 + 0.7 * f); break;
      case 'debris': if (f > 0.08) rr('de' + e.matiere, e.matiere === 'verre' ? 0.14 : 0.11, MATIERES[e.matiere] || 'bf-choc', 0.2 + 0.5 * f); break;
      case 'touche-voisin': if (f > 0.03) { rr('tv', 0.3, 'bf-verre', 0.3 + 0.5 * f); rr('tv2', 0.3, 'bf-choc', 0.3 + 0.4 * f); } break;
      case 'givre': g0('bf-gel', 0.55); break;
      case 'confettis': g0('bf-pouet', 0.45, { delai: 0.2 }); break;
      case 'farce': rr('fa', 0.4, 'bf-pouet', 0.3); break;
      case 'charge-va': rr('va', 0.3, 'bf-voix-grignoteuse', 0.35); break;
      default: break;
    }
  }
  function aLEnvers(e, v) {
    const k = volume() * 0.8, p = pan(e.x), r = borne(Math.pow(Math.abs(v), 0.35), 0.7, 1.5);
    if (e.genre === 'masse') rare('im', 0.18, 'bf-inv-masse', { gain: 0.6 * k * e.force + 0.1, pan: p, vitesse: r });
    else if (e.genre === 'rompt' || e.genre === 'charge') rare('ic', 0.16, 'bf-inv-crac', { gain: 0.35 * k, pan: p, vitesse: r });
    else if (e.genre === 'debris') rare(e.matiere === 'verre' ? 'iv' : 'ig', 0.25, e.matiere === 'verre' ? 'bf-inv-verre' : 'bf-inv-gravats', { gain: 0.35 * k, pan: p, vitesse: r });
  }

  /* film(f) : à donner dès qu'il existe (même inachevé). image(t, vitesse) à chaque image dessinée :
     t = instant du film (s) ; vitesse = secondes de film par seconde réelle (1, .25, 0 en pause, négatif en arrière). */
  function film(f, options) {
    monter(); arreterBoucles(); dernier = {};
    E = f ? neuf(f) : null;
    if (E && options && options.bruit != null) E.prevu = options.bruit;
    if (E) etudier(E.film.fini === false ? 30 : 1e6);
  }
  function image(t, vitesse) {
    if (!moteur || !voulu || !E) return;
    etudier(60);
    const av = E.t, maint = maintenant(), dtr = E.reel == null ? 0 : borne(maint - E.reel, 0, 0.25);
    E.t = t; E.reel = maint;
    if (av == null) return;
    const d = t - av, v = vitesse != null ? vitesse : dtr > 0 ? d / dtr : 0, duree = E.film.duree, auBout = t >= duree - 0.1 && E.film.fini !== false && v >= 0;
    if (d < -1.5 || d < -0.001 && v >= 0 && d < -0.5) { E.iev = 0; while (E.iev < E.liste.length && E.liste[E.iev].t < t) E.iev++; E.caillou = false; arreterBoucles(); moteur.taire(); E.poussiere = 0; return; }      // on revient au début : silence net
    const arriere = d < -0.001 && v < 0;
    if (arriere) {
      let n = 0;
      for (let i = E.liste.length - 1; i >= 0 && n < 4; i--) { const e = E.liste[i]; if (e.t > av) continue; if (e.t <= t) break; aLEnvers(e, v); n++; }
      E.caillou = false;
      const j = Math.round(t / PAS), c = E.chute[j] || 0, k = volume();
      nappe('bf-rembobine', borne(0.12 + Math.abs(v) * 0.12, 0, 0.35), borne(0.55 + Math.abs(v) * 0.45, 0.5, 2));
      nappe('bf-gronde', c * k * 0.35, borne(0.8 + Math.abs(v) * 0.3, 0.6, 1.6)); nappe('bf-gravats', c * k * 0.25, 1.4); nappe('bf-poussiere', 0, 1);
      E.poussiere *= 0.9;
      return;
    }
    nappe('bf-rembobine', 0, 1);
    if (d > 0.0005 && d < 1.2) {
      let lo = 0, hi = E.liste.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E.liste[m].t <= av) lo = m + 1; else hi = m; }
      const L = []; for (let i = lo; i < E.liste.length && E.liste[i].t <= t; i++) L.push(E.liste[i]);
      // les voix et les grands coups passent d'abord
      L.sort((a, b) => (b.genre === 'charge') - (a.genre === 'charge') || (b.genre === 'masse') - (a.genre === 'masse') || (b.force || 0) - (a.force || 0));
      for (const e of L.slice(0, 40)) declenche(e, v);
    }
    const joue = Math.abs(d) > 0.0005, j = Math.round(t / PAS), c = joue ? E.chute[j] || 0 : 0, k = volume() * sourdine(t), r = Math.pow(borne(v || 0.25, 0.1, 1.5), 0.55);
    // la poussière monte avec ce qui tombe, puis met du temps à redescendre
    let apport = 0; if (joue) for (let q = Math.max(0, Math.round(av / PAS)) + 1; q <= j; q++) apport += E.debit[q] || 0;
    const tf = joue ? Math.max(0, d) : auBout ? dtr : 0;
    E.poussiere = Math.min(1.5, E.poussiere * Math.exp(-tf / 2.6) + apport * 0.05);
    nappe('bf-gronde', borne(c * 1.5, 0, 1) * k * 1.5, r * (0.78 + 0.22 * (1 - c)));
    nappe('bf-gravats', borne(c * 1.1, 0, 1) * k * 0.75, r);
    nappe('bf-poussiere', (joue || auBout) ? borne(E.poussiere, 0, 1) * k * 0.3 : 0, r);
    nappe('bf-ronfle', joue && sourdine(t) < 1 ? 0.28 : 0, r);
    // le dernier caillou
    const tc = E.tCalme != null ? E.tCalme : E.film.bilan ? E.film.bilan.duree : null;
    if (tc != null && !E.caillou && t >= Math.min(duree - 0.05, tc + 0.7)) { E.caillou = true; jouer('bf-caillou', { gain: 0.85, pan: 0.2, delai: Math.max(0.5, (tc + 0.9 - t) / Math.max(0.25, v || 1)), priorite: 3 }); }
  }

  const NOMS = { clic: ['bf-clic', 0.6], pose: ['bf-pose', 0.6], tic: ['bf-tic', 0.5], sifflet: ['bf-sifflet', 0.6], levier: ['bf-levier', 0.7], petit: ['bf-petit', 0.55], boum: ['bf-boum', 0.6], choc: ['bf-choc', 0.6], gronde: ['bf-masse', 0.5], verre: ['bf-verre', 0.5], tampon: ['bf-tampon', 0.75], diva: ['bf-voix-diva', 0.55], rate: ['bf-rate', 0.6], bravo: ['bf-bravo', 0.6] };

  BF.son = {
    RECETTES,
    allumer(on) { voulu = on !== false; if (voulu) monter(); if (moteur) { moteur.allumer(voulu); if (voulu) moteur.volume(1.15); } if (!voulu) arreterBoucles(); return voulu; },
    voulu: () => voulu,
    actif: () => !!moteur && moteur.actif(),
    pret: () => prets,
    commande(nom, p) { const q = NOMS[nom]; if (!q) return; p = p || {}; jouer(q[0], Object.assign({}, p, { gain: q[1] * (p.gain == null ? 1 : p.gain) })); },
    // le pigeon siffle (trois fois avant le tir : sifflet(3))
    sifflet(fois) { for (let i = 0; i < (fois || 1); i++) jouer('bf-sifflet', { gain: 0.55, delai: i * 0.55, vitesse: i === (fois || 1) - 1 && fois > 1 ? 1.12 : 1, groupe: 0 }); },
    // compte(3), compte(2), compte(1) puis compte(0) : « on descend »
    compte(n) { if (n > 0) { jouer('bf-compte', { gain: 0.45, vitesse: 1 + (3 - n) * 0.12 }); jouer('bf-sifflet', { gain: 0.34, delai: 0.04, vitesse: 1 + (3 - n) * 0.05 }); } else { jouer('bf-levier', { gain: 0.7 }); jouer('bf-compte', { gain: 0.6, delai: 0.25, vitesse: 0.5 }); } },
    voix(type, p) { p = p || {}; rare('p' + type, 0.25, 'bf-voix-' + type, { gain: 0.55 * (p.gain == null ? 1 : p.gain), pan: p.pan || 0, vitesse: p.vitesse || 1 }); },
    // le bruit prévu, 0 à 10, donné à entendre : un coup d'autant plus fort, plus grave et plus long
    bruit(n) { n = borne(n || 0, 0, 10); if (E) E.prevu = n; const k = n / 10; if (n < 0.5) return jouer('bf-tic', { gain: 0.08 }); rare('br', 0.2, n < 3 ? 'bf-petit' : n < 6 ? 'bf-choc' : 'bf-masse', { gain: 0.08 + 0.85 * k * k, vitesse: 1.35 - 0.55 * k }); if (n >= 8) jouer('bf-verre', { gain: (n - 7) * 0.14, delai: 0.12 }); },
    film, image,
    taire() { if (!moteur) return; moteur.taire(); arreterBoucles(); if (E) { E.t = null; E.poussiere = 0; } },
    etude: () => E,
  };
})(typeof window !== 'undefined' ? window : globalThis);
