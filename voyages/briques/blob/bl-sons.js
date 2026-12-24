/* Le Blob · les bruits (moteur commun ../son/moteur-son.js) : tout est fabriqué d'avance, rien n'est enregistré.
 * BL.sons : recettes ; une scène peut en ajouter avant le premier son (BL.sons['bl-sifflet'] = {duree, variantes, calcul(T, taux, i, o)}).
 * s = BL.son() ; s.allumer(bool) ; s.jouer('bloup', {gain, pan, vitesse}) ; muet tant que rien ne l'allume. */
(function (g) {
  'use strict';
  const BL = g.BL = g.BL || {}, TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  /* bulle : une note qui monte (ou descend) et s'éteint, avec un fond de bruit mouillé */
  const bulle = (duree, f0, f1, chute, mouille, seconde) => ({ duree, variantes: 4, calcul(T, taux, i, o) { const d = T[0], k = 1 + (i - 1.5) * 0.09; let p = 0, a = 0, b = 0; for (let n = 0; n < d.length; n++) { const t = n / taux, u = Math.min(1, t / (duree * 0.7)), f = (f0 + (f1 - f0) * u * u) * k; p += TAU * f / taux; const w = o.alea() * 2 - 1; a += 0.10 * (w - a); b += 0.02 * (a - b); let s = Math.sin(p) * Math.exp(-t / chute) * Math.min(1, t / 0.006); if (seconde && t > seconde) { const q = t - seconde; s += 0.6 * Math.sin(p * 1.5) * Math.exp(-q / (chute * 0.6)) * Math.min(1, q / 0.005); } d[n] = 0.6 * s + mouille * (a - b) * Math.exp(-t / (chute * 1.4)) * Math.min(1, t / 0.01); } } });
  const grains = (duree, nb, fc, etale) => ({ duree, variantes: 3, calcul(T, taux, i, o) { const d = T[0]; for (let q = 0; q < nb; q++) { const n0 = Math.floor(o.alea() * etale * taux), f = fc * (0.7 + 0.7 * o.alea()), a = 0.12 + 0.3 * o.alea(), ch = 0.004 + 0.006 * o.alea(); for (let n = 0; n < 0.05 * taux && n0 + n < d.length; n++) { const t = n / taux; d[n0 + n] += a * Math.sin(TAU * f * t) * Math.exp(-t / ch); } } } });
  BL.sons = Object.assign({
    'bl-bloup': bulle(0.32, 150, 330, 0.09, 0.5), 'bl-gloup': bulle(0.5, 240, 85, 0.16, 0.8, 0.14), 'bl-plop': bulle(0.18, 330, 720, 0.04, 0.25), 'bl-splosh': bulle(0.9, 120, 52, 0.3, 1.5, 0.2), 'bl-leve': bulle(1.1, 60, 210, 0.42, 0.9, 0.35),
    'bl-avoine': grains(0.25, 7, 1900, 0.09), 'bl-sel': grains(0.4, 46, 5200, 0.3),
    'bl-clic': grains(0.08, 2, 1500, 0.004), 'bl-clac': { duree: 0.22, variantes: 2, calcul(T, taux, i, o) { const d = T[0]; for (const [t0, f, a] of [[0, 3100, 0.3], [0.075, 2300, 0.45]]) { let y = 0; for (let n = 0; n < 0.12 * taux; n++) { const t = n / taux, q = Math.floor(t0 * taux) + n; if (q >= d.length) break; y += 0.5 * (o.alea() * 2 - 1 - y); d[q] += a * (Math.sin(TAU * f * t) * 0.4 + y * 0.8) * Math.exp(-t / 0.014); } } } },
    'bl-etire': { duree: 0.7, variantes: 3, calcul(T, taux, i, o) { const d = T[0]; let a = 0, b = 0, p = 0; for (let n = 0; n < d.length; n++) { const t = n / taux, u = t / 0.7, w = o.alea() * 2 - 1, fc = 0.03 + 0.10 * u; a += fc * (w - a); b += 0.015 * (a - b); p += TAU * (90 + 130 * u + 14 * Math.sin(t * 60 + i)) / taux; const e = Math.sin(Math.PI * Math.min(1, u)); d[n] = e * (1.6 * (a - b) * (0.6 + 0.4 * Math.sin(t * (38 + 9 * i))) + 0.12 * Math.sin(p)); } } },
  }, BL.sons);
  BL.son = function () {
    let M = null, on = false, fait = null; const der = {};
    return {
      actif: () => on,
      allumer(b) { on = !!b; if (!g.MOTEUR_SON) return Promise.resolve(false); if (on && !M) M = g.MOTEUR_SON.page({ voix: 16 }); if (!M) return Promise.resolve(false); M.allumer(on); if (on && !fait) fait = M.fabriquer(BL.sons); return (fait || Promise.resolve()).then(() => on); },
      jouer(nom, p = {}) { if (!on || !M) return false; const t = performance.now(), n = nom.startsWith('bl-') ? nom : 'bl-' + nom; if (!BL.sons[n] || t - (der[n] || 0) < 55) return false; der[n] = t; return M.jouer(n, Object.assign({ bus: 'pres', groupe: 0, gain: 0.5, vitesse: 0.92 + Math.random() * 0.16 }, p, { pan: borne(p.pan || 0, -0.8, 0.8) })); },
      moteur: () => M,
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
