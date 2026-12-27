/* Le phare — les sons. Tout est calculé d'avance (briques/son/moteur-son.js, à charger avant) ; en direct il ne reste que de la lecture.
   Muet à l'ouverture. AUCUN bruit continu : chaque son a un début et une fin, et du silence entre deux.
   PH.sons : basculer() → allumé · actif() · jouer(nom, opt) · mesures(). Entend PH.dire : pas, cran, chat, bateau-suit, heurt. */
'use strict';
if (typeof window !== 'undefined' && window.MOTEUR_SON) {
(function () {
  const TAU = Math.PI * 2, borne = PH.borne;
  const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const normer = (L, c) => { let m = 0; for (const d of L) for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (const d of L) for (let i = 0; i < d.length; i++) d[i] *= c / m; };
  const resonance = () => { let y1 = 0, y2 = 0, x1 = 0, x2 = 0; return (x, f, q, taux) => { const w = TAU * Math.min(f, taux * 0.45) / taux, al = Math.sin(w) / (2 * q), a0 = 1 + al, y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const rec = (duree, variantes, calcul, o) => Object.assign({ duree, variantes, taux: 24000, calcul: (L, taux, i, h) => calcul(L, taux, i, h) }, o);
  /* partiels amortis : [fréquence, amplitude, temps de chute] */
  function frappe(d, taux, t0, partiels, att) { const i0 = Math.round(t0 * taux); for (const [f, a, tau] of partiels) { const n = Math.min(d.length - i0, Math.round(tau * 6 * taux)); for (let j = 0; j < n; j++) { const t = j / taux; d[i0 + j] += a * Math.sin(TAU * f * t) * Math.exp(-t / tau) * Math.min(1, t / (att || 0.0015)); } } }

  /* une lame qui se casse : le grondement monte, la crête tombe d'un coup, l'écume grésille puis se tait */
  const lame = rec(3.4, 4, (L, taux, i, h) => { const d = L[0], n = d.length, casse = h.ra(0.75, 1.05); let a = 0, b = 0, c = 0, grain = 0;
    for (let j = 0; j < n; j++) { const t = j / taux, w = h.alea() * 2 - 1, u = t - casse;
      const houle = lisse(0, casse, t) * Math.exp(-Math.max(0, u) * 2.2), choc = u < 0 ? 0 : Math.min(1, u / 0.035) * Math.exp(-u * 2.6);
      const fc = 140 + 260 * houle + 2100 * choc + 500 * (u > 0 ? Math.exp(-u * 1.4) : 0), k = 1 - Math.exp(-TAU * fc / taux);
      a += (w - a) * k; b += (a - b) * k; c += (b - c) * 0.012;
      if (u > 0.05 && h.alea() < 0.004 * Math.exp(-u * 1.1)) grain = h.ra(0.2, 0.55); grain *= 0.93;
      d[j] = (b - c) * (0.55 * houle + 1.0 * choc) * 2.2 + w * grain * 0.10 * Math.exp(-Math.max(0, u - 0.4) * 1.5); d[j] *= 1 - lisse(2.6, 3.4, t); }
    normer(L, 0.75); });
  /* le ressac dans les galets : deux respirations sourdes, loin l'une de l'autre */
  const ressac = rec(4.2, 3, (L, taux, i, h) => { const d = L[0], n = d.length; let a = 0, b = 0, c = 0, g = 0;
    for (let j = 0; j < n; j++) { const t = j / taux, e = Math.pow(Math.sin(Math.PI * borne(t / 2.6, 0, 1)), 3) + 0.4 * Math.pow(Math.sin(Math.PI * borne((t - 2.2) / 1.9, 0, 1)), 3), w = h.alea() * 2 - 1;
      a += (w - a) * (0.03 + 0.10 * e); b += (a - b) * (0.03 + 0.10 * e); c += (b - c) * 0.008; if (h.alea() < 0.0016 * e) g = h.ra(0.3, 0.7); g *= 0.965; d[j] = (b - c) * e * 2 + g * w * 0.07; }
    normer(L, 0.55); });
  /* l'horlogerie : la dent qui échappe, puis le contrecoup */
  const tic = rec(0.3, 3, (L, taux, i, h) => { const d = L[0], f = h.ra(0.94, 1.06);
    frappe(d, taux, 0.004, [[2350 * f, 0.5, 0.006], [3900 * f, 0.3, 0.004], [930 * f, 0.35, 0.012]], 0.0004);
    frappe(d, taux, 0.09 + 0.01 * i, [[1700 * f, 0.22, 0.007], [3100 * f, 0.12, 0.004]], 0.0004); normer(L, 0.5); });
  /* la corne, très loin : deux notes graves qui battent */
  const corne = rec(4.6, 2, (L, taux, i) => { const d = L[0], f = i ? 116 : 98; let p = 0, q = 0, lp = 0, l2 = 0;
    for (let j = 0; j < d.length; j++) { const t = j / taux, e = lisse(0, 0.5, t) * (1 - lisse(2.5, 4.2, t)), g = f * (1 - 0.035 * lisse(2.4, 4.2, t)); p += g / taux; q += g * 1.506 / taux;
      let v = 0; for (let k = 1; k <= 6; k++) v += Math.sin(TAU * p * k) / (k * k * 0.6 + 0.4) + 0.5 * Math.sin(TAU * q * k) / (k * k + 0.5);
      lp += (v - lp) * 0.10; l2 += (lp - l2) * 0.10; d[j] = l2 * e * (1 + 0.07 * Math.sin(TAU * 5.1 * t)); }
    normer(L, 0.6); });
  /* le bois et les cordages : le frottement accroche et lâche, de plus en plus lentement */
  const bois = rec(1.5, 4, (L, taux, i, h) => { const d = L[0], r = resonance(), s = resonance(), f = h.ra(260, 520); let ph = 0;
    for (let j = 0; j < d.length; j++) { const t = j / taux, u = t / 1.4; ph += (38 - 20 * u + 14 * Math.sin(u * 7 + i)) / taux; let x = 0; if (ph >= 1) { ph -= 1; x = h.ra(0.5, 1); }
      d[j] = (r(x, f * (1 + 0.25 * u), 14, taux) + 0.5 * s(x, f * 2.71, 18, taux)) * Math.pow(Math.sin(Math.PI * borne(u, 0, 1)), 2); }
    normer(L, 0.5); });
  /* un miaulement : une voix qui s'ouvre puis se referme (formants mouvants) */
  const miaou = rec(1.0, 3, (L, taux, i, h) => { const d = L[0], r1 = resonance(), r2 = resonance(), r3 = resonance(), dur = [0.72, 0.55, 0.9][i], base = h.ra(520, 640); let p = 0;
    for (let j = 0; j < d.length; j++) { const t = j / taux, u = borne(t / dur, 0, 1), f = base * (0.86 + 0.42 * Math.sin(Math.PI * Math.pow(u, 0.75)) - 0.12 * u * u) * (1 + 0.012 * Math.sin(TAU * 7 * t)); p += f / taux; p -= Math.floor(p);
      const src = (p * 2 - 1) * 0.8 + (h.alea() - 0.5) * 0.12, ouvre = Math.sin(Math.PI * Math.pow(u, 0.8));
      const v = r1(src, 500 + 800 * ouvre, 5, taux) + 0.7 * r2(src, 2200 - 900 * u, 7, taux) + 0.25 * r3(src, 3600, 8, taux);
      d[j] = v * lisse(0, 0.09, t) * (1 - lisse(dur * 0.6, dur, t)); }
    normer(L, 0.55); }, { taux: 32000 });
  const pierre = rec(0.8, 3, (L, taux, i, h) => { const d = L[0]; let a = 0; for (let j = 0; j < d.length; j++) { const t = j / taux; a += (h.alea() * 2 - 1 - a) * 0.22; d[j] = a * Math.exp(-t * 16) * 0.9 + a * 0.18 * Math.sin(Math.PI * borne((t - 0.05) / 0.4, 0, 1)) * (h.alea() < 0.3 ? 1 : 0.2); }
    frappe(d, taux, 0.002, [[h.ra(92, 130), 0.8, 0.07], [h.ra(210, 270), 0.3, 0.04]]); normer(L, 0.7); });
  const cuivre = rec(2.2, 3, (L, taux, i, h) => { const f = h.ra(300, 390) * (1 + i * 0.12); frappe(L[0], taux, 0.003, [[f, 0.5, 0.45], [f * 2.76, 0.32, 0.28], [f * 5.4, 0.16, 0.14], [f * 8.93, 0.07, 0.07], [f * 1.006, 0.3, 0.5]]); normer(L, 0.45); });
  /* la coque qui touche : un coup sourd de bois plein */
  const heurt = rec(0.9, 3, (L, taux, i, h) => { const d = L[0]; let a = 0; frappe(d, taux, 0.002, [[h.ra(70, 90), 1, 0.12], [h.ra(160, 210), 0.5, 0.08], [h.ra(380, 460), 0.2, 0.04]]); for (let j = 0; j < d.length; j++) { a += (h.alea() * 2 - 1 - a) * 0.15; d[j] += a * Math.exp(-j / taux * 22) * 0.7; } normer(L, 0.8); });
  /* quelques notes de verre, très douces, qui s'éteignent */
  const verre = rec(5.5, 1, (L, taux) => { const d = L[0]; [[0, 523.25], [0.55, 783.99], [1.2, 659.25], [2.0, 1046.5], [2.9, 880]].forEach(([t, f], k) => frappe(d, taux, t, [[f, 0.4 - k * 0.04, 1.0], [f * 2.003, 0.08, 0.5], [f * 1.002, 0.2, 1.1]], 0.04)); normer(L, 0.3); });

  let m = null, on = false, tLame = 1.5, tRes = 4, tCorne = 25, tBois = 6, tTic = 0, tMiaou = 20;
  const RECETTES = { lame, ressac, tic, corne, bois, miaou, pierre, cuivre, heurt, verre };
  function monter() { if (m) return m; m = window.MOTEUR_SON.page({ voix: 12, volume: 0.8, reverb: { niveau: 0.45, duree: 0.9, clarte: 0.25 } }); m.fabriquer(RECETTES); return m; }
  const jouer = (nom, o) => (on && m ? m.jouer(nom, o) : false);
  const hz = (a, b) => a + Math.random() * (b - a);
  PH.ecouter('pas', (dt) => { if (!on) return;
    const g = borne((((PH.mer && PH.mer.houle) || 1.28) - 1.28) / 0.6, 0, 1), dedans = PH.vue === 'lanterne', calme = (PH.mer && PH.mer.calme) || 0, att = dedans ? 0.25 : 1;
    if ((tLame -= dt) < 0) { tLame = hz(3.6, 8) * (1 - 0.55 * g) * (1 + 1.6 * calme); jouer('lame', { gain: (0.42 + 0.4 * g) * att * (1 - 0.6 * calme) * hz(0.6, 1), pan: hz(-0.8, 0.8), bus: dedans ? 'loin' : hz(0, 1) < 0.35 ? 'loin' : 'pres', vitesse: hz(0.85, 1.12) }); }
    if ((tRes -= dt) < 0) { tRes = hz(7, 13); jouer('ressac', { gain: 0.35 * att * (1 - 0.4 * calme), pan: hz(-0.6, 0.6), bus: dedans ? 'loin' : 'moyen', vitesse: hz(0.9, 1.1) }); }
    if ((tCorne -= dt) < 0) { tCorne = hz(55, 100); if (!dedans && calme < 0.3) jouer('corne', { gain: 0.3, pan: hz(-0.7, 0.7), bus: 'loin' }); }
    if ((tBois -= dt) < 0) { tBois = hz(5, 11) * (1 - 0.5 * g); const b = PH.bateau, d = Math.hypot(b.x, b.z); if (!dedans && b.vitesse > 0.15) jouer('bois', { gain: 0.22 * borne(1.3 - d / 22, 0.2, 1) * (1 + g), pan: borne(b.x / 14, -0.7, 0.7), bus: 'moyen', vitesse: hz(0.8, 1.15) }); }
    if ((tTic -= dt) < 0) { tTic = dedans ? 1 : 2; jouer('tic', { gain: dedans ? 0.3 : 0.035, pan: dedans ? 0.15 : 0, bus: dedans ? 'pres' : 'moyen' }); }
    if (tMiaou > 0) tMiaou -= dt; });
  PH.ecouter('cran', () => { jouer('cuivre', { gain: 0.35, vitesse: hz(0.95, 1.05) }); jouer('pierre', { gain: 0.45 }); });
  PH.ecouter('chat', () => { if (tMiaou <= 0 && Math.random() < 0.3) { tMiaou = hz(35, 70); jouer('miaou', { gain: 0.22, bus: 'moyen', delai: 0.6, vitesse: hz(0.92, 1.1) }); } });
  PH.ecouter('bateau-suit', () => jouer('bois', { gain: 0.3, bus: 'moyen', vitesse: hz(0.9, 1.2) }));
  PH.ecouter('heurt', () => { jouer('heurt', { gain: 0.6 }); jouer('lame', { gain: 0.35, vitesse: 1.3 }); });

  PH.sons = { actif: () => on, jouer,
    basculer() { const v = !on; if (v) monter(); on = m ? m.allumer(v) : false; if (on) { tLame = 0.3; tRes = 3; m.preparer(['lame', 'tic']).then(() => { if (on) tLame = Math.min(tLame, 0.2); }); } return on; },
    mesures: () => (m ? m.mesures() : null) };
})();
}
