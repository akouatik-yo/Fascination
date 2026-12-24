/* La Maison Patatras · mp-son.js : les bruits des matières, le petit orchestre à trois temps, l'oie et la souris.
 * Moteur commun ../son/moteur-son.js (à charger avant) : tout est fabriqué d'avance, un seul AudioContext, 24 voix au plus, limiteur.
 * MP.son → { allumer(on), lancer(m), evenement(e, m), image(m, dt, ralenti), commande(nom, p), pause(b), suspense(b),
 *            oie(genre), souris(genre), taire(), voulu(), actif(), etat() }. Muet tant qu'allumer n'a pas été appelé (depuis un toucher). */
(function (g) {
  'use strict';
  const MP = (g.MP = g.MP || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const Hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  /* ═══ petite lutherie hors ligne : corps frappés (modes propres), cordes pincées (guide d'onde), voix (impulsions et formants) ═══ */
  // modes [fréquence, durée d'extinction, amplitude, instant] excités par un contact de `ct` secondes
  function modes(d, taux, liste, ct, gain) {
    const nc = Math.max(2, Math.round((ct || 0.0006) * taux));
    for (const [f, tau, a, t0] of liste) {
      if (f > taux * 0.45) continue;
      const w = TAU * f / taux, r = Math.exp(-1 / (tau * taux)), A = 2 * r * Math.cos(w), B = -r * r, n0 = Math.round((t0 || 0) * taux);
      const norme = a * (gain || 1) * Math.sin(w) * 2 / nc; let u = 0, v = 0;
      for (let n = n0; n < d.length; n++) { const k = n - n0, e = k < nc ? Math.sin(Math.PI * k / nc) * norme * 1.57 : 0, y = A * u + B * v + e; v = u; u = y; d[n] += y; if (k > nc && Math.abs(u) + Math.abs(v) < 1e-6) break; }
    }
  }
  // bouffée de bruit filtrée (passe-bas `fb`, passe-haut `fh`)
  function grain(d, taux, o, t0, a, att, chute, fb, fh) {
    const n0 = Math.round(t0 * taux), c = 1 - Math.exp(-TAU * fb / taux), c2 = fh ? 1 - Math.exp(-TAU * fh / taux) : 0, n1 = Math.min(d.length, n0 + Math.round((att + chute * 7) * taux));
    let y = 0, z = 0;
    for (let n = n0; n < n1; n++) { const t = (n - n0) / taux; y += c * (o.alea() * 2 - 1 - y); let v = y; if (c2) { z += c2 * (y - z); v = y - z; } d[n] += a * v * (t < att ? t / att : Math.exp(-(t - att) / chute)); }
  }
  // corde pincée : retard bouclé, adouci à chaque tour
  function corde(d, taux, o, t0, f, a, tenue, eclat) {
    const P = taux / f - 0.5, N = Math.floor(P), fr = P - N, L = new Float32Array(N + 2), r = Math.pow(0.001, 1 / (tenue * f));
    let lp = 0; for (let i = 0; i < N; i++) { lp += (eclat || 0.5) * (o.alea() * 2 - 1 - lp); L[i] = lp; }
    let moy = 0; for (let i = 0; i < N; i++) moy += L[i] / N; for (let i = 0; i < N; i++) L[i] -= moy;
    let i = 0, av = 0, ap = 0, x = 0, y = 0; const c = (1 - fr) / (1 + fr);
    for (let n = Math.round(t0 * taux); n < d.length; n++) { const s = L[i]; const m = (s + av) * 0.5 * r; av = s; y = c * m + x - c * y; x = m; L[i] = y; i = (i + 1) % N; ap += 0.6 * (s - ap); d[n] += a * ap * 1.8; }
  }
  // voix : impulsions à hauteur dessinée, passées dans des formants [f, q, gain]
  function voix(d, taux, o, t0, dur, hauteur, formants, a, souffle, rauque) {
    const n0 = Math.round(t0 * taux), n = Math.min(d.length - n0, Math.round(dur * taux)), x = new Float32Array(n);
    let ph = 0, j = 1, prec = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n; ph += hauteur(u) * j / taux;
      if (ph >= 1) { ph -= 1; j = 1 + (o.alea() - 0.5) * (rauque || 0.04); }
      const gl = ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) * Math.sin(Math.PI * ph / 0.6) : 0; x[i] = (gl - prec) * 14 + (o.alea() * 2 - 1) * (souffle || 0.02); prec = gl;
    }
    const s = new Float32Array(n);
    for (const [f, q, k] of formants) {
      let y1 = 0, y2 = 0, x1 = 0, x2 = 0, a1 = 0, a2 = 0, b0 = 0;
      for (let i = 0; i < n; i++) {
        if ((i & 63) === 0) { const ff = typeof f === 'function' ? f(i / n) : f, w = TAU * ff / taux, al = Math.sin(w) / (2 * q), a0 = 1 + al; b0 = al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0; }
        const y = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; s[i] += y * k;
      }
    }
    let cr = 1e-6; for (let i = 0; i < n; i++) cr = Math.max(cr, Math.abs(s[i]));
    for (let i = 0; i < n; i++) { const u = i / n, e = Math.min(1, i / (0.025 * taux)) * Math.min(1, (1 - u) / 0.2); d[n0 + i] += s[i] * e * a / cr; }
  }
  const norme = (d, c) => { let m = 1e-9; for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > m) m = x; } const k = c / m; for (let i = 0; i < d.length; i++) d[i] *= k; };
  const R = (duree, f, crete, variantes, plus) => Object.assign({ duree, variantes: variantes || 1, calcul(T, taux, i, o) { f(T[0], taux, o, i, 1 + (i - ((variantes || 1) - 1) / 2) * 0.06); norme(T[0], crete); } }, plus);
  const corps = (f, rapports, durees, amps) => rapports.map((r, k) => [f * r, durees[k], amps[k]]);
  const BOIS = [1, 2.57, 4.9, 7.8], LAITON = [1, 2.32, 3.9, 5.8, 8.1], VERRE = [1, 2.32, 4.25, 6.63], CLOCHE = [0.5, 1, 1.183, 1.506, 2, 2.514, 3.011], LAME = [1, 3.96, 9.2], ACIER = [1, 2.756, 5.404, 8.933];

  /* ═══ les recettes ═══ */
  const RECETTES = {
    'mp-bois': R(0.3, (d, t, o, i, k) => { modes(d, t, corps(330 * k, BOIS, [0.05, 0.03, 0.016, 0.008], [1, 0.6, 0.35, 0.15]), 0.0009); grain(d, t, o, 0, 0.5, 0.0004, 0.004, 5000, 700); }, 0.6, 4),
    'mp-biscuit': R(0.22, (d, t, o, i, k) => { modes(d, t, corps(720 * k, [1, 1.7, 2.9], [0.012, 0.008, 0.005], [1, 0.6, 0.4]), 0.0005); for (let j = 0; j < 9; j++) grain(d, t, o, o.ra(0, 0.05), o.ra(0.2, 0.9), 0.0003, 0.0025, 7000, 1800); }, 0.5, 4),
    'mp-bille': R(0.35, (d, t, o, i, k) => { modes(d, t, corps(2100 * k, [1, 1.51, 2.4], [0.035, 0.02, 0.012], [1, 0.6, 0.3]), 0.0002); modes(d, t, corps(420 * k, [1, 2.57], [0.045, 0.02], [0.8, 0.3]), 0.001); }, 0.55, 4),
    'mp-laiton': R(0.9, (d, t, o, i, k) => { modes(d, t, corps(520 * k, LAITON, [0.28, 0.18, 0.1, 0.06, 0.03], [1, 0.55, 0.35, 0.2, 0.1]), 0.0006); grain(d, t, o, 0, 0.2, 0.0002, 0.003, 8000, 1500); }, 0.5, 3),
    'mp-fonte': R(1.0, (d, t, o, i, k) => { modes(d, t, corps(210 * k, [1, 2.76, 4.1, 5.4, 8.9], [0.3, 0.16, 0.1, 0.07, 0.03], [1, 0.6, 0.4, 0.3, 0.15]), 0.0012); grain(d, t, o, 0, 0.6, 0.001, 0.015, 1200); }, 0.65, 2),
    'mp-cloche': R(3.2, (d, t, o) => { modes(d, t, corps(640, CLOCHE, [1.3, 1.0, 0.7, 0.5, 0.6, 0.3, 0.2], [0.4, 0.8, 0.35, 0.2, 0.7, 0.2, 0.25]), 0.0005); modes(d, t, [[641.8, 0.9, 0.4], [1283, 0.4, 0.2]], 0.0005); }, 0.62),
    'mp-verre': R(1.1, (d, t, o, i, k) => { modes(d, t, corps(1320 * k, VERRE, [0.32, 0.18, 0.09, 0.05], [1, 0.5, 0.3, 0.15]), 0.0003); modes(d, t, [[1327 * k, 0.28, 0.5]], 0.0003); }, 0.45, 3),
    'mp-mou': R(0.3, (d, t, o, i, k) => { modes(d, t, [[140 * k, 0.05, 1], [265 * k, 0.025, 0.4]], 0.006); grain(d, t, o, 0, 0.5, 0.004, 0.02, 900); }, 0.55, 3),
    'mp-carton': R(0.2, (d, t, o, i, k) => { modes(d, t, [[170 * k, 0.03, 0.7], [390 * k, 0.015, 0.4]], 0.002); grain(d, t, o, 0, 1.2, 0.001, 0.018, 2200, 200); }, 0.5, 3),
    'mp-pierre': R(0.2, (d, t, o, i, k) => { modes(d, t, corps(1500 * k, [1, 1.43, 2.71], [0.012, 0.02, 0.008], [1, 0.6, 0.4]), 0.0003); grain(d, t, o, 0, 0.7, 0.0003, 0.008, 5000, 600); }, 0.5, 3),
    'mp-lame': R(1.6, (d, t, o) => { modes(d, t, corps(523.25, LAME, [0.42, 0.09, 0.03], [1, 0.3, 0.12]), 0.0011); grain(d, t, o, 0, 0.12, 0.0003, 0.003, 4000, 800); }, 0.62),
    'mp-ficelle': R(0.8, (d, t, o, i, k) => { corde(d, t, o, 0, 147 * k, 0.8, 0.55, 0.85); corde(d, t, o, 0.004, 148.6 * k, 0.5, 0.4, 0.6); grain(d, t, o, 0, 0.15, 0.03, 0.05, 2000, 500); }, 0.55, 3),
    'mp-grince': R(0.7, (d, t, o) => { let s = 0.02; while (s < 0.6) { modes(d, t, [[430 + 260 * s + o.ra(-30, 30), 0.012, 0.7, s], [1150 + 300 * s, 0.008, 0.4, s]], 0.0006); s += o.ra(0.012, 0.022) * (1.4 - s); } }, 0.3, 2),
    'mp-snap': R(0.25, (d, t, o) => { grain(d, t, o, 0, 1, 0.0002, 0.01, 9000, 1500); corde(d, t, o, 0.002, 233, 0.5, 0.12, 0.9); }, 0.55),
    'mp-clic': R(0.09, (d, t, o, i, k) => { modes(d, t, [[2400 * k, 0.006, 1], [3900 * k, 0.004, 0.6], [2600 * k, 0.005, 0.5, 0.018]], 0.0002); grain(d, t, o, 0, 0.5, 0.0002, 0.002, 8000, 2000); }, 0.4, 3),
    'mp-tac': R(0.14, (d, t, o, i, k) => { modes(d, t, [[950 * k, 0.014, 1], [1900 * k, 0.008, 0.5]], 0.0004); grain(d, t, o, 0, 0.5, 0.0003, 0.004, 5000, 900); }, 0.45, 3),
    'mp-cran': R(0.1, (d, t, o, i, k) => { modes(d, t, [[1700 * k, 0.009, 1], [2900 * k, 0.006, 0.7], [610, 0.012, 0.5]], 0.0003); }, 0.45, 3),
    'mp-ressort': R(0.9, (d, t, o, i, k) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t, f = 230 * k * (1 + 0.45 * Math.exp(-s / 0.22) * Math.sin(TAU * 17 * s)) * (1 + 0.5 * s); ph += TAU * f / t; d[n] += (Math.sin(ph) + 0.35 * Math.sin(2.76 * ph)) * Math.exp(-s / 0.22) * Math.min(1, s / 0.002); } modes(d, t, corps(900 * k, ACIER, [0.1, 0.07, 0.05, 0.03], [0.3, 0.2, 0.1, 0.05]), 0.0003); }, 0.5, 2),
    'mp-toc-ressort': R(0.3, (d, t, o, i, k) => { modes(d, t, corps(760 * k, ACIER, [0.07, 0.05, 0.03, 0.02], [1, 0.5, 0.3, 0.2]), 0.0004); }, 0.4, 2),
    'mp-seau': R(1.1, (d, t, o) => { modes(d, t, [[176, 0.32, 1], [293, 0.2, 0.6], [511, 0.16, 0.4], [868, 0.09, 0.3], [1340, 0.05, 0.2]], 0.002); grain(d, t, o, 0, 0.3, 0.001, 0.02, 1800, 100); }, 0.55, 2),
    'mp-goutte': R(0.16, (d, t, o, i, k) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t, f = 620 * k * (1 + s * 16); ph += TAU * f / t; d[n] += Math.sin(ph) * Math.exp(-s / 0.025) * Math.min(1, s / 0.001); } }, 0.45, 4),
    'mp-eau': R(0.8, (d, t, o) => { grain(d, t, o, 0, 0.9, 0.02, 0.13, 3600, 600); for (let j = 0; j < 26; j++) { const t0 = o.alea() * 0.5, f = o.ra(500, 1700); modes(d, t, [[f, 0.016, o.ra(0.2, 0.7) * (1 - t0), t0]], 0.004, 3); } }, 0.5, 3),
    'mp-robinet': R(2.0, (d, t, o) => { grain(d, t, o, 0, 0.001, 2.2, 1, 2600, 700); norme(d, 0.25); for (let j = 0; j < 130; j++) modes(d, t, [[o.ra(350, 1500), 0.012, o.ra(0.05, 0.3), o.alea() * 2.0]], 0.003, 1); }, 0.4, 1, { boucle: 0.3 }),
    'mp-sable': R(1.4, (d, t, o) => { for (let j = 0; j < 500; j++) { const t0 = o.alea() * 1.2; grain(d, t, o, t0, o.ra(0.1, 0.6) * Math.sin(Math.PI * t0 / 1.25), 0.0003, 0.003, 7000, 2000); } }, 0.35),
    'mp-deferle': R(2.0, (d, t, o) => { for (let j = 0; j < 90; j++) { const t0 = Math.pow(o.alea(), 1.3) * 1.6, k = o.ra(0.85, 1.2), a = o.ra(0.2, 1) * (1 - t0 / 2); modes(d, t, [[2100 * k, 0.015, a * 0.5, t0], [430 * k, 0.03, a, t0], [190 * k, 0.05, a * 0.7, t0]], 0.0008); } grain(d, t, o, 0, 0.5, 0.4, 0.35, 500); }, 0.62),
    'mp-reveil': R(1.3, (d, t, o) => { for (let k = 0; k < 28; k++) { const t0 = k / 23, f = k % 2 ? 2093 : 1976; modes(d, t, [[f, 0.07, 0.7, t0], [f * 2.32, 0.035, 0.35, t0], [f * 4.2, 0.012, 0.15, t0], [520, 0.02, 0.3, t0]], 0.0002); } }, 0.45),
    'mp-vapeur': R(1.4, (d, t, o) => { grain(d, t, o, 0, 1, 0.12, 0.3, 7500, 1800); }, 0.42, 2),
    'mp-sifflet': R(2.2, (d, t, o) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t, f = 1500 * (1 + 0.28 * Math.min(1, s / 0.6)) * (1 + 0.008 * Math.sin(TAU * 7 * s)); ph += TAU * f / t; const e = Math.min(1, s / 0.35) * Math.min(1, (2.2 - s) / 0.5); d[n] += (Math.sin(ph) + 0.18 * Math.sin(2 * ph) + 0.12 * (o.alea() * 2 - 1)) * e; } }, 0.28),
    'mp-souffle': R(0.6, (d, t, o) => { grain(d, t, o, 0, 1, 0.08, 0.1, 1100, 120); }, 0.45, 3),
    'mp-vent': R(2.0, (d, t, o) => { grain(d, t, o, 0, 1, 0.001, 9, 600, 90); for (let n = 0; n < d.length; n++) d[n] *= 0.8 + 0.2 * Math.sin(TAU * 1.5 * n / t); }, 0.35, 1, { boucle: 0.4 }),
    'mp-feu': R(0.8, (d, t, o) => { grain(d, t, o, 0, 0.8, 0.12, 0.14, 1300); for (let j = 0; j < 30; j++) grain(d, t, o, o.ra(0.05, 0.7), o.ra(0.2, 0.7), 0.0002, 0.002, 6000, 900); }, 0.42, 2),
    'mp-fume': R(2.0, (d, t, o) => { for (let j = 0; j < 80; j++) grain(d, t, o, o.alea() * 2, o.ra(0.1, 1), 0.0002, 0.0025, 5000, 700); grain(d, t, o, 0, 0.12, 0.001, 9, 2500, 900); }, 0.35, 1, { boucle: 0.25 }),
    'mp-beurre': R(0.9, (d, t, o) => { for (let k = 0; k < 2; k++) grain(d, t, o, k * 0.42, 0.8, 0.14, 0.05, 2400, 700); for (let j = 0; j < 60; j++) grain(d, t, o, o.ra(0, 0.7), 0.3, 0.0003, 0.002, 6000, 2500); }, 0.4),
    'mp-bulle': R(0.12, (d, t, o) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t; ph += TAU * (400 + s * 9000) / t; d[n] += Math.sin(ph) * Math.exp(-s / 0.018) * Math.min(1, s / 0.001); } }, 0.5),
    'mp-aimant': R(0.45, (d, t, o) => { modes(d, t, corps(880, ACIER, [0.11, 0.07, 0.04, 0.02], [1, 0.4, 0.25, 0.1]), 0.0004); modes(d, t, [[190, 0.04, 0.7]], 0.001); }, 0.45),
    'mp-poum': R(0.7, (d, t, o) => { modes(d, t, [[92, 0.16, 1], [147, 0.1, 0.6], [231, 0.06, 0.3]], 0.008); grain(d, t, o, 0, 0.4, 0.002, 0.03, 600); }, 0.65),
    // le roulement : un grondement de bosses dans le corps de ce qui porte la bille
    'mp-roule-bois': R(1.6, (d, t, o) => roule(d, t, o, [[170, 0.012, 1], [390, 0.008, 0.8], [760, 0.005, 0.4]], 11, 900), 0.45, 1, { boucle: 0.25 }),
    'mp-roule-laiton': R(1.6, (d, t, o) => roule(d, t, o, [[540, 0.02, 0.8], [1250, 0.016, 0.7], [2550, 0.01, 0.35]], 14, 2600), 0.36, 1, { boucle: 0.25 }),
    'mp-roule-verre': R(1.6, (d, t, o) => roule(d, t, o, [[1320, 0.025, 0.8], [3060, 0.018, 0.5]], 9, 4000), 0.3, 1, { boucle: 0.25 }),
    // l'oie, très blasée
    'mp-oie': R(0.75, (d, t, o, i) => { voix(d, t, o, 0.02, 0.62 - i * 0.05, (u) => 300 - 70 * u + (u < 0.1 ? (u - 0.1) * 500 : 0) - i * 12, [[520, 5, 1], [1180, 8, 0.9], [2650, 10, 0.45]], 0.8, 0.05, 0.12); }, 0.5, 3),
    'mp-oie-soupir': R(1.7, (d, t, o) => { grain(d, t, o, 0, 0.5, 0.35, 0.16, 1400, 300); norme(d, 0.12); voix(d, t, o, 0.72, 0.9, (u) => 250 - 105 * u, [[(u) => 650 - 250 * u, 4, 1], [1050, 7, 0.5], [2400, 8, 0.2]], 0.6, 0.14, 0.1); }, 0.48),
    'mp-oie-ronfle': R(2.2, (d, t, o) => { voix(d, t, o, 0.05, 0.9, () => 62, [[300, 3, 1], [900, 5, 0.4]], 0.5, 0.25, 0.3); grain(d, t, o, 1.15, 0.6, 0.35, 0.14, 900, 200); }, 0.35),
    'mp-souris': R(0.5, (d, t, o, i) => { const n = 2 + (i % 2); for (let k = 0; k < n; k++) voix(d, t, o, k * 0.13, 0.085, (u) => 1900 + 700 * Math.sin(Math.PI * u) + k * 140, [[2600, 3, 1], [4300, 4, 0.5]], 0.7, 0.01, 0.01); }, 0.3, 3),
    /* l'orchestre : une note de base par instrument, transposée à la lecture */
    'mp-i-basse': R(0.9, (d, t, o) => { corde(d, t, o, 0, Hz(43), 0.9, 0.9, 0.25); modes(d, t, [[Hz(43), 0.18, 0.5], [Hz(55), 0.12, 0.3]], 0.006); }, 0.6),
    'mp-i-pizz': R(0.6, (d, t, o) => { corde(d, t, o, 0, Hz(67), 0.8, 0.45, 0.45); }, 0.5),
    'mp-i-boite': R(1.5, (d, t) => { modes(d, t, [[Hz(79), 0.45, 1], [Hz(79) * 2.76, 0.09, 0.25], [Hz(79) * 5.4, 0.03, 0.1]], 0.0004); }, 0.5),
    'mp-i-clarinette': R(1.5, (d, t, o) => { let lp = 0; for (let n = 0; n < d.length; n++) { const s = n / t, ph = TAU * Hz(67) * s + 0.35 * Math.min(1, s / 0.5) * Math.sin(TAU * 5.2 * s); lp += 0.02 * (o.alea() * 2 - 1 - lp); d[n] = (Math.sin(ph) + 0.33 * Math.sin(3 * ph) + 0.14 * Math.sin(5 * ph) + 0.07 * Math.sin(7 * ph) + lp * 0.3) * Math.min(1, s / 0.07) * Math.min(1, (1.5 - s) / 0.25) * (1 - 0.3 * s / 1.5); } }, 0.34),
    'mp-i-bloc': R(0.15, (d, t, o) => { modes(d, t, [[1180, 0.022, 1], [2650, 0.01, 0.4]], 0.0005); }, 0.34),
    'mp-i-tuba': R(0.7, (d, t) => { let lp = 0, lp2 = 0; for (let n = 0; n < d.length; n++) { const s = n / t, f = Hz(43) * (1 - 0.05 * Math.exp(-s / 0.03)), x = ((s * f) % 1) * 2 - 1, c = 1 - Math.exp(-TAU * (180 + 650 * Math.exp(-s / 0.12)) / t); lp += c * (x - lp); lp2 += c * (lp - lp2); d[n] = lp2 * Math.min(1, s / 0.025) * Math.exp(-s / 0.3) * Math.min(1, (0.7 - s) / 0.05); } }, 0.5),
    'mp-i-carillon': R(2.0, (d, t) => { modes(d, t, [[Hz(91), 0.55, 1], [Hz(91) * 2.01, 0.25, 0.3], [Hz(91) * 3.01, 0.12, 0.15]], 0.0003); }, 0.3),
    'mp-i-accordeon': R(2.0, (d, t) => { const f = Hz(67); let lp = 0; for (let n = 0; n < d.length; n++) { const s = n / t, x = ((s * f * 0.997) % 1) - ((s * f * 1.004) % 1) * -1 - 1; lp += 0.16 * (x - lp); d[n] = lp * Math.min(1, s / 0.18) * Math.min(1, (2 - s) / 0.35); } }, 0.24),
    'mp-i-tremolo': R(3.0, (d, t) => { for (let n = 0; n < d.length; n++) { const s = n / t; d[n] = (Math.sin(TAU * Hz(50) * s) + 0.5 * Math.sin(TAU * Hz(57) * s) + 0.2 * Math.sin(TAU * Hz(62) * s)) * (0.6 + 0.4 * Math.sin(TAU * 7.5 * s)); } }, 0.2, 1, { boucle: 0.4 }),
  };
  // calculées moins finement là où l'oreille n'y perd rien : sur tablette, aucune ne doit figer l'image
  for (const n in RECETTES) if (/oie|tremolo|clarinette|accordeon|tuba|basse|vent|souffle|poum|mou|feu/.test(n)) RECETTES[n].taux = 22050; else if (/sable|sifflet|vapeur|eau|robinet|deferle|cloche|reveil|roule-bois/.test(n)) RECETTES[n].taux = 32000;
  function roule(d, t, o, mod, hz, clarte) {
    let s = 0; while (s < d.length / t - 0.03) { const a = o.ra(0.25, 1); modes(d, t, mod.map(([f, tau, k]) => [f * o.ra(0.92, 1.08), tau, k * a, s]), 0.002); s += o.ra(0.5, 1.5) / (hz * 3.2); }
    grain(d, t, o, 0, 0.6 * (clarte / 3000), 0.001, 9, clarte * 0.4, 100);
  }

  /* ═══ la musique : valse originale en sol, seize mesures ═══ */
  const TEMPO = 126, TPS = 60 / TEMPO;
  // accord : basse, puis les deux notes du « poum-TCHAC-TCHAC »
  const A = { G: [43, 59, 62], Em: [40, 59, 64], C: [48, 60, 64], D: [38, 57, 60], B7: [47, 57, 63], Am: [45, 60, 64], Bm: [47, 59, 62] };
  const GRILLE = ['G', 'Em', 'C', 'D', 'G', 'B7', 'C', 'D', 'Em', 'Bm', 'C', 'G', 'Am', 'D', 'G', 'D'];
  // la mélodie : [temps dans la mesure, note, durée en temps] ; elle trébuche exprès à la sixième mesure
  const AIR = [
    [[0, 74, 1], [1, 79, 0.5], [1.5, 78, 0.5], [2, 74, 1]], [[0, 76, 2], [2, 71, 1]], [[0, 72, 0.5], [0.5, 76, 0.5], [1, 79, 1], [2, 81, 1]], [[0, 78, 1.5], [2, 74, 1]],
    [[0, 74, 1], [1, 79, 0.5], [1.5, 81, 0.5], [2, 83, 1]], [[0, 81, 0.5], [0.75, 75, 0.25], [1, 78, 1.5]], [[0, 76, 1], [1, 72, 1], [2, 76, 1]], [[0, 74, 2]],
    [[0, 83, 1], [1, 81, 0.5], [1.5, 79, 0.5], [2, 76, 1]], [[0, 78, 2], [2, 74, 1]], [[0, 76, 0.5], [0.5, 79, 0.5], [1, 84, 1], [2, 83, 1]], [[0, 79, 1.5], [2, 74, 1]],
    [[0, 81, 1], [1, 76, 1], [2, 72, 1]], [[0, 74, 0.5], [0.5, 78, 0.5], [1, 81, 1], [2, 84, 1]], [[0, 83, 1], [1, 79, 1]], [[1, 69, 0.5], [1.5, 71, 0.5], [2, 72, 0.5], [2.5, 73, 0.5]],
  ];
  const BASE = { basse: 43, pizz: 67, boite: 79, clarinette: 67, tuba: 43, carillon: 91, accordeon: 67 };
  const ORCHESTRE = ['basse', 'pizz', 'boite', 'bloc', 'clarinette', 'tuba', 'accordeon', 'carillon', 'contrechant'];

  let moteur = null, prets = false, voulu = true, horloge = null;
  const etat = { joue: false, fin: false, suspense: false, force: false, pause: false, couches: 0, mesure: 0, t: 0, etape: 0, total: 1, silence: false, ralenti: 1 };
  let dernier = {}, boucles = {}, liens = new Map(), niveaux = new Map(), sonneries = new Map(), matieres = new Map(), budget = 0, tPrev = 0, nbEtapes = 0;

  function monter() {
    if (moteur || !g.MOTEUR_SON) return !!moteur;
    moteur = MP.sonMoteur || g.MOTEUR_SON.page({ voix: 17, latence: 0.08 });
    moteur.fabriquer(RECETTES).then(() => { prets = true; }, () => {});
    return true;
  }
  const maintenant = () => (moteur ? moteur.maintenant() : 0);
  const pan = (x) => borne((x || 0) / 8, -0.75, 0.75);
  const vr = () => 0.55 + 0.45 * etat.ralenti;      // au ralenti, tout descend
  function jouer(nom, p) { if (!moteur || !voulu || etat.silence) return false; p = Object.assign({}, p); p.vitesse = (p.vitesse || 1) * (p.musique ? 1 : vr()); return moteur.jouer(nom, p); }
  function rare(cle, s, nom, p) { const t = maintenant(); if (dernier[cle] != null && t - dernier[cle] < s && t >= dernier[cle]) return false; dernier[cle] = t; return nom ? jouer(nom, p) : true; }

  /* ─── l'orchestre ─── */
  // les notes attendent ici leur heure : le moteur ne compte que ce qui sonne, neuf voix de musique au plus
  let attente = [], sonnent = [];
  function note(inst, midi, quand, gain, duree, plus) {
    attente.push({ t: maintenant() + quand, nom: 'mp-i-' + inst, long: duree || { bloc: 0.15, tuba: 0.7, boite: 1.2 }[inst] || 1.5, p: Object.assign({ musique: true, gain, vitesse: midi == null ? 1 : Math.pow(2, (midi - BASE[inst]) / 12), duree, chute: duree ? 0.08 : 0, priorite: 0.4, groupe: 0, pan: { basse: -0.15, pizz: 0.3, boite: -0.35, bloc: 0.45, clarinette: 0.15, tuba: -0.45, accordeon: 0.05, carillon: 0.55 }[inst] || 0 }, plus) });
  }
  function servirNotes() {
    if (!attente.length) return; const t = maintenant(), reste = [];
    sonnent = sonnent.filter((f) => f > t && f < t + 8);
    for (const n of attente) { if (n.t > t + 0.05) reste.push(n); else if (sonnent.length < 9 && n.t > t - 0.3) { if (jouer(n.nom, Object.assign(n.p, { delai: Math.max(0, n.t - t) }))) sonnent.push(t + n.long); } }
    attente = reste;
  }
  function mesure(m, quand) {
    const i = m % 16, ac = A[GRILLE[i]], n = etat.couches, T = TPS;
    const a = (k) => ORCHESTRE.indexOf(k) < n;
    note('basse', ac[0], quand, 0.3, 0.85);
    if (a('pizz')) for (const k of [1, 2]) { note('pizz', ac[1], quand + k * T, 0.12, 0.4); note('pizz', ac[2], quand + k * T + 0.012, 0.1, 0.4); }
    if (a('boite')) for (const [b, midi, l] of AIR[i]) note('boite', midi, quand + b * T, 0.2, Math.min(1.3, l * T + 0.45));
    if (a('bloc')) { note('bloc', null, quand + T, 0.11); note('bloc', null, quand + 2 * T, 0.08); if (i % 4 === 3) note('bloc', null, quand + 2.5 * T, 0.11); }
    if (a('clarinette')) note('clarinette', ac[2], quand, 0.14, 3 * T);
    if (a('tuba')) { note('tuba', ac[0] + (ac[0] < 44 ? 12 : 0), quand, 0.2, 0.55); note('tuba', ac[0] + (ac[0] < 44 ? 19 : 7), quand + 2 * T, 0.12, 0.3); }
    if (a('accordeon')) note('accordeon', ac[1], quand, 0.1, 3 * T + 0.1);
    if (a('carillon') && i % 2 === 0) note('carillon', AIR[i][0][1] + 12, quand, 0.1, 1.6);
    if (a('contrechant')) { note('clarinette', ac[1] + 12, quand + T, 0.07, T); note('clarinette', ac[2] + 12, quand + 2 * T, 0.07, T); }
  }
  function orchestrer() {
    if (!etat.joue || etat.fin || etat.pause || !prets || !voulu) return;
    const t = maintenant();
    if (etat.suspense || etat.force) { horloge = null; attente.length = 0; return; }
    if (horloge == null || horloge < t - 0.3) horloge = t + 0.05;
    while (horloge < t + 0.1) { mesure(etat.mesure++, Math.max(0, horloge - t)); horloge += 3 * TPS / Math.max(0.6, vr()); }
  }
  function conclure() {
    if (etat.fin || !etat.joue) return; etat.fin = true; attente = []; sonnent = []; const T = TPS;
    // la dominante, un petit élan, et la tonique avec tout ce qu'on a
    [62, 66, 69, 72].forEach((n, k) => note('boite', n + 12, k * T / 2, 0.22, 0.7));
    note('basse', 38, 0, 0.34, 0.8); note('pizz', 57, T, 0.14, 0.4); note('pizz', 60, T, 0.12, 0.4);
    const q = 2.2 * T;
    note('basse', 43, q, 0.4, 0.9); [59, 62, 67, 71].forEach((n, k) => note('pizz', n, q + k * 0.035, 0.14, 0.6));
    note('boite', 91, q, 0.24, 1.5); note('carillon', 91, q + 0.18, 0.18, 2); note('clarinette', 71, q, 0.16, 1.4); note('accordeon', 62, q, 0.12, 1.6); note('tuba', 55, q, 0.24, 0.7);
  }
  function degonfler() {
    if (etat.fin || !etat.joue) return; etat.fin = true; attente = []; sonnent = [];
    const p = { vitesse: Math.pow(2, (62 - 67) / 12), vitesseFin: 0.3 };
    note('accordeon', null, 0, 0.2, 1.9, p); note('clarinette', null, 0.05, 0.16, 1.5, { vitesse: 1, vitesseFin: 0.55 });
    note('tuba', null, 0.1, 0.3, 0.7, { vitesse: 1.2, vitesseFin: 0.9 }); note('tuba', null, 0.75, 0.3, 0.7, { vitesse: 0.9, vitesseFin: 0.6 });
    jouer('mp-souffle', { gain: 0.25, delai: 1.3, vitesse: 0.6 }); jouer('mp-oie-soupir', { gain: 0.55, delai: 1.9, pan: -0.4, groupe: 0 });
  }
  function couches() {
    // un instrument de plus par étape ; au-delà de neuf étapes, on les répartit
    const k = Math.min(1, 8 / Math.max(1, etat.total - 1));
    etat.couches = borne(1 + Math.ceil(etat.etape * k - 1e-9), 1, ORCHESTRE.length);
  }

  /* ─── les matières ─── */
  const METAUX = /cloche|timbre|cymbale/, FONTE = /poids|fonte|boulon|marteau|boule$/, LAITONS = /pedale|godet|plateau|eteignoir|trompe|entonnoir|cran|goupille|equerre|levier|manette|girouette|pan|cuiller/;
  function matiereDe(e, o) {
    const ty = String((o && o.type) || e.otype || ''), mat = e.matiere || (o && o.matiere) || '', id = String(e.id || '');
    if (/biscuit/.test(id)) return 'mp-biscuit';
    if (METAUX.test(ty)) return 'mp-cloche';
    if (/lame/.test(ty)) return 'mp-bois';      // la note vient de l'évènement « sonne », juste
    if (/verre/.test(ty) || mat === 'verre' || mat === 'glace' || mat === 'ceramique') return 'mp-verre';
    if (/seau/.test(ty)) return 'mp-seau';
    if (/tambour|caisse/.test(ty)) return 'mp-poum';
    if (/bille|globe/.test(ty)) return 'mp-bille';
    if (FONTE.test(ty)) return 'mp-fonte';
    if (mat === 'metal' || mat === 'or') return LAITONS.test(ty) ? 'mp-laiton' : 'mp-laiton';
    if (mat === 'carton' || mat === 'papier') return 'mp-carton';
    if (mat === 'pierre' || mat === 'platre') return 'mp-pierre';
    if (/tissu|caoutchouc|mousse|eponge|gelee|savon|vivant|plume|sable|neige|baudruche/.test(mat)) return 'mp-mou';
    return 'mp-bois';
  }
  function choc(e, m) {
    const o = m && e.id && objet(m, e.id), a = m && e.autre && objet(m, e.autre), f = borne(e.force == null ? 0.3 : e.force, 0, 1), v = e.vitesse == null ? 2 * Math.sqrt(f) + 0.5 : e.vitesse;
    if (o && /bille|boule/.test(o.type)) matieres.set(e.id, e.matiere2 || (a && a.matiere) || 'bois');
    if (a && /bille|boule/.test(a.type)) matieres.set(e.autre, e.matiere || (o && o.matiere) || 'bois');
    const gain = borne(0.07 + v * 0.11 + Math.sqrt(f) * 0.45, 0.06, 0.75); if (v < 0.25 && f < 0.02) return;
    const nom = matiereDe(e, o), cle = e.id + '|' + e.autre;
    const domino = o && /domino/.test(o.type), rang = domino && o.mp ? (o.mp.rang || 0) : 0;
    if (dernier.choc != null && maintenant() - dernier.choc < 0.045 && maintenant() >= dernier.choc && gain < 0.4) return; dernier.choc = maintenant();
    if (nom === 'mp-bille' && !rare('bille', 0.11, null)) return;
    if (!rare(cle, 0.09, nom, { gain, pan: pan(e.x), vitesse: domino ? 0.92 + rang * 0.025 : 0.94 + Math.random() * 0.12 })) return;
    budget++;
    // ce qui reçoit répond aussi, plus doucement
    if (a && budget < 4) { const n2 = matiereDe({ id: e.autre, matiere: e.matiere2 }, a); if (n2 !== nom) { jouer(n2, { gain: gain * 0.6, pan: pan(e.x) }); budget++; } }
  }
  let index = null, indexDe = null, indexN = 0;
  function objet(m, id) { if (m !== indexDe || (m.objets && m.objets.length !== indexN)) { indexDe = m; indexN = m.objets.length; index = new Map(); for (const o of m.objets) index.set(o.id, o); } return index.get(id); }

  // lames et notes : pentatonique de sol, pour que tout chante juste avec l'orchestre
  const PENTA = [0, 2, 4, 7, 9];
  const lame = (n) => 67 + 12 * Math.floor(n / 5) + PENTA[((n % 5) + 5) % 5];

  function evenement(e, m) {
    if (!moteur || !voulu || !e) return;
    const o = m && e.id ? objet(m, e.id) : null, ty = String((o && o.type) || ''), piece = String(e.piece || (o && o.mp && o.mp.piece) || ''), p = pan(e.x), T = piece + ' ' + ty + ' ' + (e.id || '');
    switch (e.type) {
      case 'choc': if (budget < 5) choc(e, m); break;
      case 'etape': etat.etape = (e.etape || 0) + 1; etat.suspense = false; couches(); jouer('mp-i-carillon', { gain: 0.06, pan: p, vitesse: Math.pow(2, (lame(etat.etape % 8) - 79) / 12), musique: true }); if (etat.etape % 6 === 4) souris('cri', 0.35, p); break;
      case 'gagne': conclure(); jouer('mp-oie', { gain: 0.45, delai: 2.6, vitesse: 0.85, pan: -0.4, groupe: 0 }); jouer('mp-souris', { gain: 0.5, delai: 1.7, pan: 0.4 }); break;
      case 'panne': degonfler(); break;
      case 'sonne':
        if (/reveil/.test(T)) { sonneries.set(e.id, { jusqu: maintenant() + 6, prochain: maintenant(), p }); }
        else if (/lame|marche/.test(T) || (e.note != null && /pq-|gauche|droite/.test(T))) jouer('mp-lame', { gain: 0.55, pan: p, vitesse: Math.pow(2, (lame(e.note | 0) - 72) / 12), groupe: 0 });
        else if (/cloche/.test(T)) jouer('mp-cloche', { gain: 0.65 * (e.force || 1), pan: p });
        else if (/bouilloire/.test(T)) jouer('mp-sifflet', { gain: 0.5, pan: p });
        else if (/tambour|caisse/.test(T)) jouer('mp-poum', { gain: 0.7, pan: p });
        else if (/corne|trompe|phono/.test(T)) jouer('mp-i-tuba', { gain: 0.55, pan: p, vitesse: 1.5, duree: 0.7 });
        else jouer('mp-cloche', { gain: 0.35, pan: p, vitesse: 1.6 });
        break;
      case 'note': { const hz = e.hz || Hz(lame(e.note | 0)); const verre = /verre/.test(T); jouer(verre ? 'mp-verre' : 'mp-cloche', { gain: 0.25 + 0.3 * (e.fort || e.force || 0.6), pan: p, vitesse: borne(hz / (verre ? 1320 : 640), 0.35, 3), groupe: 0 }); break; }
      case 'entend': jouer('mp-ficelle', { gain: 0.2, pan: p, vitesse: 2.2 }); jouer('mp-clic', { gain: 0.35, pan: p }); break;
      case 'declenche': if (/dominos/.test(T)) break; rare('d' + e.id, 0.1, e.quand === 'tire' ? 'mp-tac' : 'mp-clic', { gain: e.quoi ? 0.15 : 0.45 * borne(e.force || 0.8, 0.2, 1), pan: p }); break;
      case 'ressort':
        if (/taquet|perchoir|bille\./.test(T)) rare('r', 0.08, 'mp-toc-ressort', { gain: 0.4, pan: p });
        else if (/grille|botte|catapulte|arbalete|boite-ressort|tremplin|parapluie/.test(T)) { jouer('mp-ressort', { gain: 0.65, pan: p, vitesse: /catapulte|botte/.test(T) ? 0.8 : 1.15 }); jouer('mp-tac', { gain: 0.5, pan: p }); if (/parapluie/.test(T)) jouer('mp-souffle', { gain: 0.5, pan: p }); }
        else rare('r', 0.08, 'mp-toc-ressort', { gain: 0.45, pan: p, vitesse: 0.8 });
        break;
      case 'libere': if (/seau/.test(T)) { jouer('mp-grince', { gain: 0.55, pan: p }); jouer('mp-seau', { gain: 0.45, pan: p, delai: 0.08 }); } else if (/grille|tartine/.test(T)) jouer('mp-ressort', { gain: 0.55, pan: p, vitesse: 1.3 }); else rare('l', 0.08, 'mp-tac', { gain: 0.35, pan: p }); break;
      case 'rearme': rare('re', 0.2, 'mp-cran', { gain: 0.3, pan: p, vitesse: 0.8 }); break;
      case 'came': rare('came', 0.25, /bielle/.test(T) ? 'mp-vapeur' : 'mp-grince', { gain: /bielle/.test(T) ? 0.3 : 0.25, pan: p, vitesse: /bielle/.test(T) ? 1.3 : 1.2 }); if (/bielle/.test(T)) jouer('mp-fonte', { gain: 0.25, pan: p }); break;
      case 'cran': rare('cran' + e.id, 0.05, 'mp-cran', { gain: 0.45, pan: p }); break;
      case 'verse':
        if (/godet|roue|plateau|ascenseur|tirelire|pq-/.test(T)) jouer('mp-deferle', { gain: 0.6, pan: p });
        else if (/sable/.test(T)) jouer('mp-sable', { gain: 0.7, pan: p });
        else { jouer('mp-eau', { gain: 0.65, pan: p }); jouer('mp-eau', { gain: 0.45, pan: p, delai: 0.35, vitesse: 0.7, groupe: 0 }); }
        break;
      case 'eclabousse': rare('ecl', 0.15, 'mp-eau', { gain: 0.45, pan: p }); break;
      case 'eclate': jouer('mp-bulle', { gain: 0.8, pan: p }); jouer('mp-goutte', { gain: 0.3, pan: p, delai: 0.09 }); break;
      case 'souffle': rare('souf', 0.2, 'mp-souffle', { gain: 0.5, pan: p }); break;
      case 'jet': rare('jet', 0.3, 'mp-vapeur', { gain: 0.6, pan: p }); if (/bouilloire/.test(T)) jouer('mp-sifflet', { gain: 0.4, pan: p }); break;
      case 'vapeur': rare('vap', 0.5, 'mp-vapeur', { gain: 0.4, pan: p }); break;
      case 'feu': rare('feu', 0.4, 'mp-feu', { gain: 0.5, pan: p }); break;
      case 'eteint': rare('et', 0.3, 'mp-vapeur', { gain: 0.3, pan: p, vitesse: 1.7 }); break;
      case 'aimant': rare('aim', 0.1, 'mp-aimant', { gain: 0.5, pan: p }); break;
      case 'beurre': jouer('mp-beurre', { gain: 0.6, pan: p }); break;
      case 'hesite': etat.suspense = true; jouer('mp-grince', { gain: 0.3, pan: p, vitesse: 1.5 }); break;
      case 'etouffe': sonneries.clear(); jouer('mp-mou', { gain: 0.8, pan: p, vitesse: 0.6 }); jouer('mp-souffle', { gain: 0.6, pan: p, vitesse: 0.5 }); break;
      case 'silence': taire(); etat.silence = true; etat.fin = false; etat.muetJusqu = maintenant() + 3; break;      // la surprise : plus rien, d'un coup
      case 'casse': jouer(e.matiere === 'verre' || e.matiere === 'ceramique' ? 'mp-verre' : 'mp-carton', { gain: 0.6, pan: p }); break;
      case 'pichenette': etat.fin = false; jouer('mp-tac', { gain: 0.5, pan: p, vitesse: 1.6 }); break;
      case 'tombe': rare('tb', 0.2, 'mp-mou', { gain: 0.25, pan: p }); break;
      case 'salle': liens.clear(); niveaux.clear(); sonneries.clear(); break;
      default: break;
    }
  }

  /* ─── à chaque image : ce qui dure (roulement, ficelles, eau, sonneries, flamme) et l'orchestre ─── */
  function nappe(cle, nom, gain, plus) {
    let b = boucles[cle];
    if (!b) { if (!(gain > 0.001)) return; b = boucles[cle] = { h: moteur.boucle(nom, { gain: 0, bus: 'pres' }) }; }
    b.h.regler(Object.assign({ gain }, plus), 0.05);
  }
  function image(m, dt, ralenti) {
    budget = 0;
    if (!moteur || !voulu || !m) return;
    etat.ralenti = ralenti == null ? 1 : borne(ralenti, 0.2, 1);
    if (etat.silence && maintenant() > (etat.muetJusqu || 0)) etat.silence = false;
    const actif = !etat.pause && !etat.silence, t = maintenant();
    // ce qui roule : une nappe par matière (bois, laiton, verre), menée par la bille la plus rapide sur cette matière
    const R3 = { bois: null, laiton: null, verre: null };
    if (actif && m.objets) for (const o of m.objets) {
      if (!/bille|boule|wagonnet|chariot|globe/.test(o.type || '') || /quille|pedale/.test(o.type) || (o.mp && (o.mp.tenu || o.mp.cine)) || o.dort || o.mort) continue;
      const vx = o.vx || 0, vy = o.vy || 0, v = Math.hypot(vx, vy, o.vz || 0);
      if (v <= 0.12 || Math.abs(vy) >= 1.1) continue;
      const sur = /wagonnet|chariot/.test(o.type) ? 'metal' : matieres.get(o.id) || 'bois', q = o.matiere === 'verre' || sur === 'verre' ? 'verre' : sur === 'metal' ? 'laiton' : 'bois';
      if (!R3[q] || v > R3[q].v) R3[q] = { o, v };
    }
    for (const k in R3) {
      const q = R3[k];
      if (!q) { nappe('r' + k, 'mp-roule-' + k, 0); continue; }
      const gros = /boule|globe/.test(q.o.type) ? 0.7 : 1;
      nappe('r' + k, 'mp-roule-' + k, borne(0.04 + q.v * 0.1, 0, 0.32), { pan: pan(q.o.x), vitesse: borne((0.55 + q.v * 0.3) * gros * vr(), 0.3, 2) });
    }
    // les ficelles qui se tendent, fument, cassent
    let fume = 0, fx = 0;
    if (m.liens) for (const l of m.liens) {
      if (!l.ficelle) continue;
      let s = liens.get(l.id); const tendu = l.tendu ? 1 : 0, coupe = l.coupe ? 1 : 0, x = l.ax != null ? (l.ax + l.bx) / 2 : 0;
      if (!s) { liens.set(l.id, { tendu, coupe, t: -9, lache: t }); continue; }
      if (tendu && !s.tendu && actif && t - s.t > 0.5 && t - s.lache > 0.12) { s.t = t; const L = l.longueur || 3; jouer('mp-ficelle', { gain: borne(0.2 + (l.tension || 10) / 120, 0.2, 0.55), pan: pan(x), vitesse: borne(Math.pow(3 / L, 0.5), 0.6, 1.8) * 0.9, vitesseFin: borne(Math.pow(3 / L, 0.5), 0.6, 1.8) * 1.12 * vr(), duree: 0.7, chute: 0.1 }); }
      if (!tendu && s.tendu) s.lache = t;
      if (coupe && !s.coupe && actif) jouer('mp-snap', { gain: 0.6, pan: pan(x) });
      s.tendu = tendu; s.coupe = coupe;
      if (l.feu > 0.02 && !coupe) { fume = Math.max(fume, l.feu); fx = x; }
    }
    nappe('fume', 'mp-fume', actif ? borne(fume * 0.6, 0, 0.45) : 0, { pan: pan(fx) });
    // l'eau, le sable : le niveau qui monte fait des gouttes de plus en plus hautes ; un robinet ouvert coule
    let eau = 0, ex = 0, vent = 0;
    if (m.objets) for (const o of m.objets) {
      if (/robinet/.test(o.type || '') && o.marche > 0.3) { eau = 0.3; ex = o.x; }
      if (/ventilateur/.test(o.type || '') && o.marche > 0.3) vent = 0.25;
      if (o.niveau == null || /sable/.test(o.type || '')) continue;
      const av = niveaux.get(o.id); niveaux.set(o.id, o.niveau);
      if (av != null && o.niveau > av + 0.002 && actif) rare('g' + o.id, 0.11 + Math.random() * 0.08, 'mp-goutte', { gain: 0.35, pan: pan(o.x), vitesse: 0.75 + o.niveau * 0.9 });
      else if (av != null && o.niveau > av) niveaux.set(o.id, av);
    }
    nappe('eau', 'mp-robinet', actif ? eau : 0, { pan: pan(ex), vitesse: vr() });
    nappe('vent', 'mp-vent', actif ? vent : 0, {});
    // les réveils sonnent tant qu'ils sonnent
    let ri = 0;
    for (const [id, s] of sonneries) {
      const o = objet(m, id);
      if (t > s.jusqu || (o && o.mp && o.mp.sonne === 0)) { sonneries.delete(id); continue; }
      if (actif && t >= s.prochain && ri++ < 2) { jouer('mp-reveil', { gain: 0.36 / Math.sqrt(Math.max(1, sonneries.size)), pan: s.p, groupe: 0 }); s.prochain = t + 1.18; }
    }
    // le suspense : la suite se fait attendre
    if (m.e && m.e.mp && m.machine && m.machine.etapes && !m.machine.sansFin) {
      const S = m.machine.etapes, et = S[m.etape], depuis = m.e.mp.tEtape != null ? m.e.t - m.e.mp.tEtape : 0;
      etat.total = S.length;
      if (et && et.avant && depuis > Math.max(3, et.avant * 0.8) && !m.reussi) etat.suspense = true;
    }
    nappe('tremolo', 'mp-i-tremolo', actif && etat.joue && !etat.fin && (etat.suspense || etat.force) ? 0.16 : 0, {});
    orchestrer(); servirNotes();
  }

  function arreterBoucles() { for (const k in boucles) boucles[k].h.arreter(0.04); boucles = {}; }
  function lancer(m) {
    monter(); arreterBoucles(); liens.clear(); niveaux.clear(); sonneries.clear(); matieres.clear(); dernier = {};
    Object.assign(etat, { joue: true, fin: false, suspense: false, force: false, pause: false, silence: false, mesure: 0, etape: m && m.etape ? m.etape : 0, total: (m && m.machine && m.machine.etapes && m.machine.etapes.length) || 8, ralenti: 1 });
    horloge = null; attente = []; sonnent = []; couches();
  }
  function taire() { if (!moteur) return; moteur.taire(); arreterBoucles(); sonneries.clear(); attente.length = 0; etat.fin = true; }
  function oie(genre, gain, p) { return jouer(genre === 'soupir' ? 'mp-oie-soupir' : genre === 'ronfle' || genre === 'dort' ? 'mp-oie-ronfle' : 'mp-oie', { gain: gain == null ? 0.5 : gain, pan: p == null ? -0.4 : p, vitesse: genre === 'sursaut' ? 1.35 : 1, groupe: 0 }); }
  function souris(genre, gain, p) { return jouer('mp-souris', { gain: gain == null ? 0.45 : gain, pan: p == null ? 0.4 : p, groupe: 0 }); }

  MP.son = {
    RECETTES,
    allumer(on) { voulu = on !== false; if (voulu) monter(); if (moteur) { moteur.allumer(voulu); if (voulu) moteur.volume(1.25); } if (!voulu) { arreterBoucles(); sonneries.clear(); } return voulu; },
    voulu: () => voulu,
    actif: () => !!moteur && moteur.actif(),
    lancer, evenement, image, taire, oie, souris,
    pause(b) { etat.pause = b !== false; horloge = null; attente.length = 0; if (etat.pause && moteur) { moteur.taire(); for (const k in boucles) boucles[k].h.regler({ gain: 0 }, 0.03); } },
    suspense(b) { etat.force = !!b; },
    reussite: conclure, panne: degonfler,
    etat: () => Object.assign({}, etat),
    // les bruits de l'interface : mêmes noms que FC.son.commande
    commande(nom, p) {
      p = p || {};
      if (nom === 'cran') rare('c', 0.03, 'mp-cran', { gain: 0.3, vitesse: 0.8 + (p.v || 0.5) * 0.5, pan: 0.5 });
      else if (nom === 'prise') jouer('mp-tac', { gain: 0.3, vitesse: 0.8 });
      else if (nom === 'clac') jouer('mp-tac', { gain: 0.4 });
      else if (nom === 'pose' || nom === 'charge') jouer('mp-bois', { gain: 0.45, vitesse: 0.8 });
      else if (nom === 'levier') { jouer('mp-cran', { gain: 0.5 }); jouer('mp-fonte', { gain: 0.3, delai: 0.06 }); }
      else if (nom === 'page') jouer('mp-carton', { gain: 0.35, vitesse: 1.4 });
      else if (nom === 'non') rare('non', 0.3, 'mp-oie', { gain: 0.35, vitesse: 1.15 });
      else if (nom === 'gagne') { if (etat.joue && !etat.fin) conclure(); else if (!etat.joue) [79, 83, 86, 91].forEach((n, k) => note('boite', n, k * 0.12, 0.25, 1)); }
      else if (nom === 'perdu' || nom === 'rate') { if (etat.joue && !etat.fin) degonfler(); else oie('soupir', 0.45); }
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
