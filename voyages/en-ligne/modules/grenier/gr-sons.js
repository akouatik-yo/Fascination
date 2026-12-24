/* La Compagnie du Grenier · gr-sons.js : tout ce qu'on entend.
 * À charger après ../son/moteur-son.js. Globale : GR.sons(R, M, V, options?) → S
 *   S.pas(dt)            à chaque image, après R.pas(dt)
 *   S.muet(false)        depuis un toucher (muet tant qu'on ne l'a pas appelé) ; S.muet() dit l'état
 *   S.volume             0..1
 *   S.sifflet(idTrain)   · S.objet(idObjet) (toucher, carte « musique ») · S.jouer('pose'|'clic'|'cloche'|'choc'|'sifflet')
 *   S.indicatif(fichier|null) → promesse(bool) : « Ton indicatif » (10 s, gardé sur l'appareil) ; null = revenir au nôtre
 *   S.surAnnonce(({ texte, duree }) => sous-titre)   (aussi : évènement window « grenier:annonce », e.detail)
 *   S.detruire()
 * L'annonce de gare vient toute seule : 15 min de jeu au moins, une fois par heure au plus.
 * Tout est calculé d'avance (moteur commun) ; en direct : de la lecture. 17 voix + 7 nappes = 24 au plus.
 * Tout ce qui chante est dans la même gamme (DO RÉ MI SOL LA) : sifflets, lames, verres, cloches ne sont jamais faux ensemble. */
(function (G) {
  'use strict';
  const GR = G.GR = G.GR || {}, TAU = Math.PI * 2, PI = Math.PI;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const TX = 32000;

  /* ───────── la gamme : demi-tons de DO majeur pentatonique, DO4 = 261,63 ───────── */
  const DEMI = [0, 2, 4, 7, 9];
  const note = (degre) => 261.63 * Math.pow(2, (Math.floor(degre / 5) * 12 + DEMI[((degre % 5) + 5) % 5]) / 12);   // degré 0 = DO4, 5 = DO5
  const REF = note(5);                                                      // tous les sons chantants sont fabriqués en DO5
  const vit = (degre) => note(degre) / REF;

  /* ═════════ lutherie : on calcule les échantillons ═════════ */
  const norme = (d, c) => { let m = 1e-9; for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > m) m = x; } const k = c / m; for (let i = 0; i < d.length; i++) d[i] *= k; };
  // bruit filtré avec enveloppe (attaque droite, chute exponentielle)
  function grain(d, tx, o, t0, a, att, chute, fb, fh) {
    const n0 = Math.round(t0 * tx), c = 1 - Math.exp(-TAU * fb / tx), c2 = fh ? 1 - Math.exp(-TAU * fh / tx) : 0, n1 = Math.min(d.length, n0 + Math.round((att + chute * 6) * tx));
    let y = 0, z = 0;
    for (let n = n0; n < n1; n++) { const t = (n - n0) / tx; y += c * (o.alea() * 2 - 1 - y); let v = y; if (c2) { z += c2 * (y - z); v = y - z; } d[n] += a * v * (t < att ? t / att : Math.exp(-(t - att) / chute)); }
  }
  // modes propres : [fréquence, extinction (s), amplitude]
  function modes(d, tx, t0, liste, att) {
    const n0 = Math.round(t0 * tx);
    for (const [f, tau, a] of liste) {
      if (f > tx * 0.42) continue;
      const w = TAU * f / tx, r = Math.exp(-1 / (tau * tx)), A = 2 * r * Math.cos(w), B = -r * r, na = Math.max(1, Math.round((att || 0.002) * tx));
      let y1 = 0, y2 = -Math.sin(w) / r;
      for (let n = n0, k = 0; n < d.length && k < tau * tx * 7; n++, k++) { const y = A * y1 + B * y2; y2 = y1; y1 = y; d[n] += a * y * (k < na ? k / na : 1); }
    }
  }
  // glissade d'une sinusoïde
  function glisse(d, tx, t0, dur, f0, f1, a, att, chute, harm) {
    const n0 = Math.round(t0 * tx), n = Math.round(dur * tx); let ph = 0;
    for (let i = 0; i < n && n0 + i < d.length; i++) { const u = i / n, f = f0 * Math.pow(f1 / f0, u); ph += TAU * f / tx; const e = Math.min(1, i / ((att || 0.005) * tx)) * Math.min(1, (n - i) / ((chute || 0.03) * tx)); d[n0 + i] += (Math.sin(ph) + (harm || 0) * Math.sin(2 * ph)) * a * e; }
  }
  // échos serrés d'une voûte (tunnel) : quelques retards rebouclés, assombris
  function voute(d, tx) {
    for (const [t, k] of [[0.023, 0.5], [0.037, 0.42], [0.061, 0.34]]) { const n = Math.round(t * tx); let z = 0; for (let i = n; i < d.length; i++) { z += 0.35 * (d[i - n] - z); d[i] += z * k; } }
  }
  const son = (duree, f, crete, variantes, plus) => Object.assign({ duree, variantes: variantes || 1, taux: TX, calcul(T, tx, i, o) { f(T[0], tx, o, i, 1 + (i - ((variantes || 1) - 1) / 2) * 0.05); norme(T[0], crete); } }, plus);

  // voix chantée tenue (sifflet, trompe, orgue) : harmoniques, vibrato, souffle
  function tenue(d, tx, o, f, harmoniques, o2) {
    const n = d.length, att = o2.att || 0.04, fin = o2.fin || 0.12, vib = o2.vib || 0.004, fv = o2.fv || 5.5; let ph = 0, y = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const t = i / tx, e = Math.min(1, t / att) * Math.min(1, (n - i) / (fin * tx));
      const fi = f * (1 - (o2.monte || 0) * Math.exp(-t / 0.05)) * (1 + vib * Math.sin(TAU * fv * t));
      ph += TAU * fi / tx; let v = 0; for (let h = 0; h < harmoniques.length; h++) v += harmoniques[h] * Math.sin(ph * (h + 1));
      y += 0.5 * (o.alea() * 2 - 1 - y); z += 0.09 * (y - z);
      d[i] = (v + (y - z) * (o2.souffle || 0) * (1 + 0.5 * Math.sin(ph))) * e;
    }
  }

  const R = {
    /* ── l'échappement ── */
    'gr-tchouf': son(0.2, (d, t, o, i, k) => { grain(d, t, o, 0, 1, 0.008, 0.032, 1900 * k, 260); grain(d, t, o, 0, 0.6, 0.012, 0.05, 480 * k); }, 0.5, 4),
    'gr-tchouf-lourd': son(0.34, (d, t, o, i, k) => { grain(d, t, o, 0, 1, 0.012, 0.06, 1500 * k, 180); grain(d, t, o, 0, 1.3, 0.014, 0.085, 330 * k); modes(d, t, 0, [[78 * k, 0.05, 0.05]], 0.01); }, 0.62, 3),
    'gr-tchouf-t': son(0.6, (d, t, o, i, k) => { grain(d, t, o, 0, 1, 0.01, 0.04, 1300 * k, 200); grain(d, t, o, 0, 0.8, 0.012, 0.06, 400 * k); voute(d, t); }, 0.5, 3),
    'gr-pschh': son(1.3, (d, t, o) => { grain(d, t, o, 0, 1, 0.12, 0.26, 3600, 1100); }, 0.22, 2),
    /* ── roulement et joints ── */
    'gr-joint': son(0.12, (d, t, o, i, k) => { modes(d, t, 0, [[182 * k, 0.018, 1], [430 * k, 0.012, 0.5], [1250 * k, 0.006, 0.2]], 0.0015); grain(d, t, o, 0, 0.5, 0.001, 0.007, 2600, 300); }, 0.55, 4),
    'gr-joint-t': son(0.45, (d, t, o, i, k) => { modes(d, t, 0, [[182 * k, 0.03, 1], [430 * k, 0.02, 0.5]], 0.0015); grain(d, t, o, 0, 0.5, 0.001, 0.008, 2000, 300); voute(d, t); }, 0.5, 2),
    'gr-pont-bois': son(0.3, (d, t, o, i, k) => { modes(d, t, 0, [[104 * k, 0.06, 1], [268 * k, 0.035, 0.55], [610 * k, 0.015, 0.2]], 0.003); grain(d, t, o, 0, 0.3, 0.002, 0.012, 1600); }, 0.55, 3),
    'gr-pont-pierre': son(0.45, (d, t, o, i, k) => { modes(d, t, 0, [[150 * k, 0.03, 1], [920 * k, 0.012, 0.3]], 0.002); grain(d, t, o, 0, 0.7, 0.001, 0.014, 3000, 400); voute(d, t); }, 0.5, 3),
    'gr-pont-metal': son(0.7, (d, t, o, i, k) => { modes(d, t, 0, [[196 * k, 0.12, 1], [523, 0.16, 0.35], [1175, 0.08, 0.15]], 0.002); grain(d, t, o, 0, 0.4, 0.001, 0.008, 4000, 500); }, 0.45, 2),
    'gr-roul': son(2.4, (d, t, o) => { grain(d, t, o, 0, 1, 0.001, 1e9, 320); for (let i = 0; i < d.length; i++) d[i] *= 1 + 0.25 * Math.sin(TAU * 7.5 * i / t) * Math.sin(TAU * 0.8333 * i / t); }, 0.4, 1, { boucle: 0.3 }),
    'gr-dedans': son(2.4, (d, t, o) => { grain(d, t, o, 0, 1, 0.001, 1e9, 150); grain(d, t, o, 0, 0.12, 0.001, 1e9, 2400, 900); for (let j = 0; j < 14; j++) modes(d, t, o.ra(0, 2.2), [[o.ra(380, 900), 0.02, 0.03]], 0.001); }, 0.45, 1, { boucle: 0.3 }),
    'gr-crisse': son(0.9, (d, t, o, i, k) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t; ph += TAU * (note(17) * k + 25 * Math.sin(TAU * 13 * s) + 40 * o.alea()) / t; d[n] = (Math.sin(ph) + 0.3 * Math.sin(ph * 2.01)) * Math.sin(PI * s / 0.9) ** 2 * (0.6 + 0.4 * Math.sin(TAU * 6 * s)); } }, 0.16, 2),
    'gr-frein': son(0.8, (d, t, o) => { grain(d, t, o, 0, 1, 0.05, 0.2, 6000, 2600); let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t; ph += TAU * note(16) * (1 - 0.05 * s) / t; d[n] += Math.sin(ph) * 0.07 * Math.sin(PI * Math.min(1, s / 0.8)) ** 2; } }, 0.24, 2),
    'gr-attelage': son(0.25, (d, t, o, i, k) => { modes(d, t, 0, [[880 * k, 0.025, 0.6], [2090 * k, 0.015, 0.35], [240 * k, 0.02, 1]], 0.0008); grain(d, t, o, 0, 0.3, 0.0005, 0.004, 5000, 900); }, 0.4, 3),
    'gr-aiguille': son(0.3, (d, t, o) => { for (const [a, k] of [[0, 1], [0.085, 0.8]]) { modes(d, t, a, [[290 * k, 0.02, 1], [1600 * k, 0.008, 0.4]], 0.0008); grain(d, t, o, a, 0.5, 0.0005, 0.004, 4000, 700); } }, 0.4),
    /* ── les autres moteurs (boucles) ── */
    'gr-halete': son(2, (d, t, o) => { for (let j = 0; j < 24; j++) grain(d, t, o, j / 12, j % 4 ? 0.7 : 1, 0.012, 0.022, 1300, 250); }, 0.4, 1, { boucle: 0.05 }),
    'gr-diesel': son(2.2, (d, t, o) => { const f = note(-10); let y = 0; for (let n = 0; n < d.length; n++) { const s = n / t; y += 0.06 * (o.alea() * 2 - 1 - y); d[n] = (Math.sin(TAU * f * s) + 0.55 * Math.sin(TAU * 2 * f * s) + 0.25 * Math.sin(TAU * 3 * f * s) + y * 1.4) * (0.7 + 0.3 * Math.sin(TAU * f / 4 * s)); } }, 0.42, 1, { boucle: 0.2 }),
    'gr-elec': son(2.2, (d, t) => { const f = note(5); for (let n = 0; n < d.length; n++) { const s = n / t; d[n] = (Math.sin(TAU * f / 2 * s) + 0.4 * Math.sin(TAU * f * s) + 0.12 * Math.sin(TAU * f * 3 / 2 * s)) * (0.85 + 0.15 * Math.sin(TAU * 4 * s)); } }, 0.25, 1, { boucle: 0.2 }),
    'gr-ressort-clef': son(2, (d, t, o) => { for (let j = 0; j < 20; j++) { modes(d, t, j / 10, [[j % 2 ? 2350 : 1900, 0.006, 1], [610, 0.01, 0.4]], 0.0003); } }, 0.3, 1, { boucle: 0.02 }),
    'gr-trotte': son(2, (d, t, o) => { for (let j = 0; j < 32; j++) grain(d, t, o, j / 16 + o.ra(0, 0.012), o.ra(0.4, 1), 0.001, 0.005, 3500, 1200); glisse(d, t, 0.7, 0.07, note(20), note(21), 0.12); }, 0.3, 1, { boucle: 0.02 }),
    'gr-souffle': son(2.2, (d, t, o) => { grain(d, t, o, 0, 1, 0.001, 1e9, 1100, 200); for (let n = 0; n < d.length; n++) d[n] *= 0.75 + 0.25 * Math.sin(TAU * 14 * n / t); }, 0.3, 1, { boucle: 0.2 }),
    'gr-bulles': son(2, (d, t, o) => { for (let j = 0; j < 18; j++) { const f = note(3 + (o.alea() * 8 | 0)); glisse(d, t, j / 9 + o.ra(0, 0.05), 0.06, f, f * 1.5, o.ra(0.3, 1)); } }, 0.3, 1, { boucle: 0.02 }),
    /* ── sifflets (DO5 ; la hauteur vient de la vitesse de lecture) ── */
    'gr-sif-vapeur': son(1, (d, t, o) => tenue(d, t, o, REF, [1, 0.22, 0.12], { souffle: 0.9, monte: 0.07, att: 0.05, fin: 0.2 }), 0.4),
    'gr-sif-theiere': son(1, (d, t, o) => tenue(d, t, o, REF * 2, [1, 0.05], { souffle: 0.7, monte: 0.25, att: 0.14, fin: 0.15, vib: 0.009, fv: 8 }), 0.26),
    'gr-sif-clairon': son(1, (d, t, o) => tenue(d, t, o, REF / 2, [1, 0.7, 0.45, 0.25, 0.12], { souffle: 0.05, att: 0.03, vib: 0.0015 }), 0.38),
    'gr-sif-elec': son(1, (d, t, o) => tenue(d, t, o, REF, [1, 0, 0.3, 0, 0.1], { att: 0.015, vib: 0, fin: 0.1 }), 0.32),
    'gr-sif-trompe': son(1, (d, t, o) => tenue(d, t, o, REF / 2, [1, 0.45, 0.15], { att: 0.12, monte: 0.12, fin: 0.3, vib: 0.01, fv: 4, souffle: 0.15 }), 0.38),
    'gr-sif-orgue': son(1, (d, t, o) => tenue(d, t, o, REF, [1, 0.6, 0, 0.3, 0, 0.12], { att: 0.07, fin: 0.25, vib: 0.006 }), 0.32),
    'gr-sif-couic': son(0.35, (d, t) => { glisse(d, t, 0, 0.3, REF * 1.682, REF * 2, 1, 0.02, 0.08, 0.15); }, 0.24),
    'gr-piano': son(1.4, (d, t) => { modes(d, t, 0, [[REF, 0.45, 1], [REF * 2.001, 0.22, 0.4], [REF * 3.004, 0.12, 0.2], [REF * 4.01, 0.07, 0.1]], 0.004); }, 0.4),
    'gr-bulle': son(0.3, (d, t) => { glisse(d, t, 0, 0.14, REF * 0.6, REF, 1, 0.01, 0.04); glisse(d, t, 0.14, 0.14, REF, REF * 1.5, 0.7, 0.01, 0.06); }, 0.36),
    /* ── musique du réseau ── */
    'gr-lame': son(1.5, (d, t, o) => { modes(d, t, 0, [[REF, 0.42, 1], [REF * 3.93, 0.07, 0.22], [REF * 9.2, 0.02, 0.07]], 0.002); grain(d, t, o, 0, 0.08, 0.0005, 0.003, 3500, 700); }, 0.45),
    'gr-verre': son(2, (d, t) => { modes(d, t, 0, [[REF * 2, 0.5, 1], [REF * 2.008, 0.45, 0.5], [REF * 4.64, 0.15, 0.2]], 0.002); }, 0.3),
    'gr-cloche': son(2.6, (d, t) => { modes(d, t, 0, [[REF / 2, 0.9, 0.35], [REF, 0.75, 1], [REF * 1.2, 0.3, 0.12], [REF * 1.5, 0.45, 0.3], [REF * 2, 0.35, 0.4], [REF * 3, 0.14, 0.15], [REF * 1.003, 0.6, 0.35]], 0.001); }, 0.42),
    'gr-boite': son(1.1, (d, t) => { modes(d, t, 0, [[REF * 2, 0.3, 1], [REF * 6.01, 0.06, 0.2]], 0.001); }, 0.28),
    'gr-casserole': son(0.5, (d, t, o) => { modes(d, t, 0, [[note(-5), 0.09, 1], [note(-2), 0.06, 0.5], [note(5), 0.05, 0.3]], 0.001); grain(d, t, o, 0, 0.4, 0.001, 0.015, 3000, 300); }, 0.42),
    'gr-tchik': son(0.16, (d, t, o) => grain(d, t, o, 0, 1, 0.001, 0.022, 9000, 3500), 0.24),
    'gr-gong': son(3, (d, t) => { modes(d, t, 0, [[note(-5), 1.1, 1], [note(-5) * 1.006, 0.9, 0.7], [note(-2), 0.7, 0.4], [note(3), 0.4, 0.25], [note(8), 0.2, 0.1]], 0.03); }, 0.45),
    /* ── le lieu ── */
    'gr-brouhaha': son(2.6, (d, t, o) => { for (let j = 0; j < 36; j++) { const a = o.ra(0, 2.2), f = o.ra(170, 420), du = o.ra(0.08, 0.2); let ph = 0, l = 0; const n0 = a * t | 0, n = du * t | 0; for (let i = 0; i < n && n0 + i < d.length; i++) { ph += f * (1 + 0.15 * Math.sin(PI * i / n)) / t; if (ph > 1) ph -= 1; l += 0.16 * (ph * 2 - 1 - l); d[n0 + i] += l * Math.sin(PI * i / n) ** 2 * o.ra(0.9, 1.1); } } for (let i = 0; i < d.length; i++) d[i] *= Math.sin(PI * i / d.length); }, 0.2, 2),
    'gr-riviere': son(3, (d, t, o) => { grain(d, t, o, 0, 0.5, 0.001, 1e9, 1400, 350); for (let j = 0; j < 90; j++) { const f = o.ra(500, 1500); glisse(d, t, o.ra(0, 3), o.ra(0.015, 0.05), f, f * 1.4, o.ra(0.02, 0.09)); } }, 0.3, 1, { boucle: 0.5 }),
    'gr-moulin': son(0.7, (d, t, o) => { grain(d, t, o, 0.05, 0.8, 0.1, 0.09, 2400, 600); modes(d, t, 0, [[210, 0.03, 0.4], [520, 0.015, 0.2]], 0.002); }, 0.3, 3),
    'gr-grenier': son(4, (d, t, o) => { grain(d, t, o, 0, 1, 0.001, 1e9, 260, 60); }, 0.2, 1, { boucle: 0.8 }),
    'gr-craque': son(0.7, (d, t, o) => { let s = 0.03; while (s < 0.4) { modes(d, t, s, [[o.ra(180, 300), 0.014, o.ra(0.4, 1)], [o.ra(600, 900), 0.008, 0.3]], 0.001); s += o.ra(0.02, 0.09); } }, 0.25, 3),
    'gr-grillon': son(0.7, (d, t) => { for (let j = 0; j < 3; j++) for (let k = 0; k < 4; k++) glisse(d, t, j * 0.2 + k * 0.028, 0.018, note(23), note(23), 1, 0.004, 0.006); }, 0.1, 2),
    'gr-treuil': son(1.4, (d, t, o) => { for (let j = 0; j < 22; j++) modes(d, t, j * 0.058, [[1300 + j * 14, 0.008, 1], [430, 0.012, 0.5]], 0.0004); }, 0.3),
    'gr-clic': son(0.08, (d, t) => modes(d, t, 0, [[1700, 0.008, 1], [2900, 0.005, 0.5]], 0.0003), 0.3),
    'gr-pose': son(0.18, (d, t, o) => { glisse(d, t, 0, 0.1, note(5), note(10), 1, 0.004, 0.05); grain(d, t, o, 0, 0.3, 0.001, 0.008, 2000, 200); }, 0.3),
    /* ── n'importe quoi ── */
    'gr-bonk': son(0.35, (d, t, o, i, k) => { glisse(d, t, 0, 0.12, 320 * k, 130 * k, 1, 0.003, 0.05); modes(d, t, 0, [[500 * k, 0.04, 0.5], [1230 * k, 0.02, 0.2]], 0.001); grain(d, t, o, 0, 0.5, 0.001, 0.012, 2000, 200); }, 0.55, 3),
    'gr-paf': son(0.4, (d, t, o, i, k) => { grain(d, t, o, 0, 1, 0.002, 0.045, 2200 * k, 120); modes(d, t, 0, [[120 * k, 0.07, 0.3]], 0.003); }, 0.55, 3),
    'gr-degringole': son(1.8, (d, t, o) => { let s = 0; for (let j = 0; j < 14; j++) { const f = note(10 - j + (j % 3)) * o.ra(0.99, 1.01), a = 1 - j / 18; modes(d, t, s, [[f / 2, 0.06, a], [f * 1.38, 0.03, a * 0.3]], 0.001); grain(d, t, o, s, a * 0.6, 0.001, 0.014, 3200, 250); s += 0.04 + j * 0.008 + o.ra(0, 0.03); } }, 0.5, 2),
    'gr-boing': son(1, (d, t) => { let ph = 0; for (let n = 0; n < d.length; n++) { const s = n / t, f = note(0) * (1 + 0.45 * Math.exp(-s / 0.25) * Math.sin(TAU * 15 * s)) * (1 + 0.4 * s); ph += TAU * f / t; d[n] = (Math.sin(ph) + 0.3 * Math.sin(2.76 * ph)) * Math.exp(-s / 0.25) * Math.min(1, s / 0.004); } }, 0.4),
    'gr-roue-seule': son(2.3, (d, t, o) => { let s = 0, p = 0.2, a = 1; while (s < 1.8) { modes(d, t, s, [[760, 0.025, a], [1780, 0.014, a * 0.35]], 0.001); s += p; p *= 0.88; if (p < 0.035) p = 0.035; a *= 0.95; } modes(d, t, s + 0.12, [[190, 0.05, 0.9], [760, 0.1, 0.35]], 0.002); }, 0.36),
    'gr-envol': son(0.9, (d, t) => glisse(d, t, 0, 0.85, note(3), note(15), 1, 0.05, 0.2, 0.08), 0.28),
    'gr-pouf': son(0.45, (d, t, o) => { grain(d, t, o, 0, 1, 0.012, 0.07, 650); modes(d, t, 0, [[90, 0.07, 0.15]], 0.008); }, 0.5, 2),
    'gr-plouf': son(1, (d, t, o) => { glisse(d, t, 0, 0.14, 620, 150, 0.7, 0.004, 0.06); grain(d, t, o, 0.05, 1, 0.05, 0.12, 2600, 300); for (let j = 0; j < 7; j++) { const f = o.ra(500, 1100); glisse(d, t, 0.2 + j * 0.08 + o.ra(0, 0.04), 0.04, f, f * 1.7, 0.2); } }, 0.48, 2),
    'gr-parachute': son(0.8, (d, t, o) => { grain(d, t, o, 0, 1, 0.06, 0.09, 900, 100); for (let j = 0; j < 4; j++) grain(d, t, o, 0.22 + j * 0.13, 0.3, 0.02, 0.025, 1500, 300); }, 0.35, 2)
  };
  GR.sons_recettes = R;

  /* ───────── les sifflets : une signature par locomotive ───────── */
  const SPECIAUX = { theiere: 'theiere', tortillard: 'theiere', bouillotte: 'theiere', soupiere: 'theiere', 'piano-queue': 'piano', piano: 'piano', escargot: 'trompe', 'sous-marin': 'trompe', crocodile: 'trompe', citrouille: 'orgue', fantome: 'orgue', lune: 'orgue', 'horloge-loco': 'cloche', souriciere: 'couic', chaussure: 'couic', baignoire: 'bulle', gaufre: 'clairon', canape: 'trompe', 'grille-pain': 'cloche' };
  const MOTIFS = [[[0, 0.75]], [[0, 0.22], [0.3, 0.7]], [[0, 0.3], [0.38, 0.3]], [[0, 0.16], [0.21, 0.16], [0.42, 0.55]]];   // [départ, durée]

  /* ═════════ l'annonce de gare ═════════
     Indicatif ORIGINAL (LA4 DO5 SOL4 MI5 RÉ5, chœur « dou dou da dou dou ») : il n'imite celui d'aucune compagnie réelle. */
  const INDICATIF = [[-3, 0, 0.2, 'ou'], [0, 0.24, 0.2, 'ou'], [-5, 0.48, 0.5, 'a'], [4, 1.14, 0.22, 'ou'], [2, 1.42, 0.85, 'ou']];   // [demi-tons depuis DO5, départ, durée, voyelle]
  const VOYELLES = { ou: [[320, 90, 1], [800, 120, 0.35], [2300, 300, 0.04]], a: [[760, 120, 1], [1200, 140, 0.6], [2700, 300, 0.12]], o: [[480, 90, 1], [900, 120, 0.5], [2500, 300, 0.06]], e: [[450, 90, 1], [1800, 200, 0.4], [2600, 300, 0.1]], i: [[300, 80, 1], [2200, 250, 0.3], [3000, 350, 0.1]] };
  // une voix : harmoniques pesées par les formants de la voyelle (fv(t) donne les formants)
  function chante(d, tx, t0, dur, f0, fv, a, att, fin) {
    const n0 = Math.round(t0 * tx), n = Math.min(d.length - n0, Math.round(dur * tx)); let ph = 0, amp = [], nh = 0;
    for (let i = 0; i < n; i++) {
      const t = i / tx, f = f0(t);
      if (i % 128 === 0) { const F = fv(t); nh = Math.min(40, Math.floor(3600 / f)); amp = []; for (let h = 1; h <= nh; h++) { let g = 0; for (const [fc, l, k] of F) { const x = (h * f - fc) / l; g += k / (1 + x * x); } amp.push(g / Math.sqrt(h)); } }
      ph += TAU * f / tx; const c = 2 * Math.cos(ph); let s0 = 0, s1 = Math.sin(ph), v = 0;
      for (let h = 0; h < nh; h++) { v += amp[h] * s1; const s2 = c * s1 - s0; s0 = s1; s1 = s2; }
      d[n0 + i] += v * a * Math.min(1, t / att) * Math.min(1, (n - i) / (fin * tx));
    }
  }
  function indicatif(d, tx) {
    for (const [dt, t0, du, v] of INDICATIF) for (const [des, ret, a] of [[1, 0, 1], [1.006, 0.012, 0.6], [0.994, 0.022, 0.6], [0.5, 0.008, 0.4]]) {
      const f = REF * Math.pow(2, dt / 12) * des;
      chante(d, tx, t0 + ret, du + 0.05, (t) => f * (1 - 0.03 * Math.exp(-t / 0.035)) * (1 + 0.007 * Math.sin(TAU * 5.3 * t + des * 40) * Math.min(1, t / 0.2)), () => VOYELLES[v], a, 0.035, du > 0.4 ? 0.3 : 0.07);
    }
  }
  // le haut-parleur : des syllabes nasales qui ne veulent rien dire, un grésillement, et le larsen
  function parleur(d, tx, o) {
    const V_ = ['a', 'a', 'o', 'e', 'ou', 'i']; let t = 0.15, phrase = 0;
    while (t < 3.9) {
      const du = o.ra(0.11, 0.23), v = VOYELLES[V_[o.alea() * V_.length | 0]], f = 185 * Math.pow(2, o.ra(-3, 3) / 12) * (1 - 0.035 * phrase), glisse_ = o.ra(-0.12, 0.14);
      chante(d, tx, t, du, (u) => f * (1 + glisse_ * u / du), (u) => { const k = Math.min(1, u / (du * 0.45)), m = VOYELLES.ou; return [[260 + (v[0][0] - 260) * k, 110, 1], [m[1][0] + (v[1][0] - m[1][0]) * k, 160, v[1][2]], [1150, 90, 0.5 * (1.3 - k)], [2500, 200, 0.18]]; }, o.ra(0.7, 1), 0.02, 0.03);
      t += du + o.ra(0, 0.025); phrase++;
      if (phrase > 5 && o.alea() < 0.25) { t += o.ra(0.2, 0.35); phrase = 0; }
    }
    norme(d, 1);
    let y = 0, z = 0;      // le pavillon : ni graves ni aigus, un peu saturé
    for (let i = 0; i < d.length; i++) { y += 0.45 * (Math.tanh(d[i] * 2.2) - y); z += 0.07 * (y - z); d[i] = y - z; }
    for (let j = 0; j < 260; j++) grain(d, tx, o, o.ra(0, 4.2), o.ra(0.02, 0.16), 0.0003, 0.0015, 6000, 1500);
    grain(d, tx, o, 0, 0.018, 0.05, 1e9, 4000, 1200);
    for (let i = Math.round(4.1 * tx); i < d.length; i++) { const u = i / tx - 4.1; d[i] += 0.3 * Math.sin(TAU * (2150 * u + 90 * u * u)) * Math.min(1, u / 0.45) ** 2 * Math.min(1, (0.85 - u) / 0.12); }
    for (let i = 0; i < Math.round(0.01 * tx); i++) d[d.length - 1 - i] *= i / (0.01 * tx);
  }
  const RA = {
    'gr-indicatif': { duree: 2.5, variantes: 1, taux: 24000, calcul(T, tx) { indicatif(T[0], tx); norme(T[0], 0.5); } },
    'gr-parleur': { duree: 4.95, variantes: 2, taux: 16000, calcul(T, tx, i, o) { parleur(T[0], tx, o); norme(T[0], 0.45); } }
  };
  GR.sons_annonce = RA;
  const ANNONCES = [
    'Le train de 15 h 12 partira quand le chat le voudra bien.',
    'En raison d\'une sieste sur les voies, le trafic est ronronnant.',
    'Le wagon-restaurant informe qu\'il ne reste qu\'une miette.',
    'Les voyageurs pour la malle sont priés de soulever le couvercle.',
    'Attention à la marche : elle est en carton.',
    'Le train en provenance de sous le lit arrive avec de la poussière.',
    'La Compagnie rappelle qu\'il est interdit de chatouiller la locomotive.',
    'Un parapluie a été oublié au quai 1. Il mesure huit millimètres.',
    'Correspondance pour l\'étagère du haut assurée par ascenseur, ou par miracle.',
    'Le conducteur cherche sa casquette. Départ retardé d\'une casquette.',
    'En raison de la neige dans le globe, prévoir des moufles.',
    'Le train de marchandises de biscuits est arrivé vide. Une enquête est ouverte.',
    'Messieurs les pigeons sont priés de descendre du signal.',
    'Le passage à niveau reste fermé le temps qu\'une coccinelle traverse.',
    'La vache du pré est priée de ne pas monter en première classe.',
    'Ce train dessert toutes les chaussettes, sauf la gauche.',
    'Objet trouvé : un géant. Merci de ne pas le réveiller.',
    'Le tunnel est temporairement occupé par une pantoufle.',
    'La tasse à café roule avec un sucre de retard.',
    'Les passagers en parachute sont priés de composter à l\'atterrissage.',
    'Le service vous remercie de votre patience et ne la rendra pas.',
    'Prochain arrêt : la table. Tout le monde à table.',
    'Le chef de gare a avalé son sifflet. Veuillez imaginer le signal.',
    'Mesdames, messieurs, mwa mwa mwa. Merci de votre compréhension.'
  ];
  GR.annonces = ANNONCES;

  /* la règle : pas avant un quart d'heure de jeu réel dans CETTE séance, et une fois par heure au plus, même après fermeture */
  const CLE = 'voyages.grenier.annonce', ATTENDRE = 900, HEURE = 3600e3;
  GR.regleAnnonce = function (stock, horloge) {
    const maintenant = horloge || (() => Date.now()); let e = { jeu: 0, dernier: 0 };
    try { const q = JSON.parse(stock.getItem(CLE)); if (q) e.dernier = +q.dernier || 0; } catch (x) { /* rien de gardé */ }
    const garder = () => { try { stock.setItem(CLE, JSON.stringify({ dernier: e.dernier })); } catch (x) { /* stockage refusé */ } };
    if (e.dernier > maintenant() + HEURE) { e.dernier = maintenant(); garder(); }      // horloge reculée
    return {
      jouer(dt) { if (dt > 0) e.jeu += dt; },
      due: () => e.jeu >= ATTENDRE && (!e.dernier || maintenant() - e.dernier >= HEURE),
      faite() { e.dernier = maintenant(); garder(); }, garder, etat: () => ({ jeu: e.jeu, dernier: e.dernier })
    };
  };

  /* « Ton indicatif » : dix secondes d'un fichier de l'appareil, gardées sur l'appareil, jamais envoyées */
  function base(mode, f) {
    return new Promise((ok) => {
      try {
        const q = G.indexedDB.open('voyages.grenier.sons', 1);
        q.onupgradeneeded = () => q.result.createObjectStore('sons');
        q.onerror = () => ok(null);
        q.onsuccess = () => { try { const tr = q.result.transaction('sons', mode), rq = f(tr.objectStore('sons')); tr.oncomplete = () => { q.result.close(); ok(rq.result === undefined ? true : rq.result); }; tr.onerror = tr.onabort = () => { q.result.close(); ok(null); }; } catch (x) { ok(null); } };
      } catch (x) { ok(null); }
    });
  }

  const K = 3.8;      // niveau général, réglé sur les mesures hors ligne

  GR.sons = function (Rm, M, V, opt) {
    opt = opt || {};
    const Mt = G.MOTEUR_SON; if (!Mt) return { pas() {}, muet: () => true, volume: 0, sifflet() {}, objet() {}, jouer() {}, detruire() {}, moteur: null };
    const horsLigne = !!opt.contexte;
    const m = (horsLigne ? Mt.creer : Mt.page)({ voix: 17, voixMin: 8, latence: 0.1, volume: 0.8, contexte: opt.contexte || null, reverb: { niveau: 0.35, duree: 0.5, clarte: 0.25, envois: { pres: 0.18, moyen: 0.35, loin: 0.55 } } });
    let muet = true, vol = 0.8, fabrique = null, t = 0;
    const attente = {}, T = new Map(), nappes = {};
    const libre = (cle, s) => { if (t < (attente[cle] || 0)) return false; attente[cle] = t + s; return true; };

    /* ── l'annonce ── */
    const regle = horsLigne ? null : GR.regleAnnonce((() => { try { return G.localStorage; } catch (x) { return null; } })());
    const ecouteursAnnonce = [];
    let pretes = null, perso = null, nPerso = 0, bruitA = -99, enAnnonce = -99, dernierTexte = -1, verif = 0;
    const preparerAnnonce = () => pretes || (pretes = m.fabriquer(RA));
    function poserPerso(q) {      // q = { taux, pcm: Float32Array }
      const nom = 'gr-perso-' + (++nPerso), pcm = q.pcm;
      return m.fabriquer({ [nom]: { duree: pcm.length / q.taux, taux: q.taux, calcul(T) { T[0].set(pcm.subarray(0, T[0].length)); } } }).then(() => { perso = { nom, duree: pcm.length / q.taux }; return true; });
    }
    if (!horsLigne) base('readonly', (s) => s.get('indicatif')).then((q) => { if (q && q.pcm && !perso) poserPerso(q); });
    async function choisirIndicatif(fichier) {
      if (!fichier) { perso = null; await base('readwrite', (s) => s.delete('indicatif')); return true; }
      try {
        if (fichier.size > 30e6) return false;
        const c = m.contexte(); if (!c) return false;
        const b = await c.decodeAudioData(await fichier.arrayBuffer());
        const n = Math.min(b.length, Math.floor(10 * b.sampleRate)); if (n < 100) return false;
        const pcm = new Float32Array(n); for (let k = 0; k < b.numberOfChannels; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) pcm[i] += d[i] / b.numberOfChannels; }
        norme(pcm, 0.45); const nf = Math.min(n >> 1, Math.round(0.15 * b.sampleRate)); for (let i = 0; i < nf; i++) pcm[n - 1 - i] *= i / nf;
        const q = { taux: b.sampleRate, pcm }; await poserPerso(q); await base('readwrite', (s) => s.put(q, 'indicatif')); return true;
      } catch (x) { return false; }
    }
    function lancerAnnonce() {
      if (muet || !m.pret('gr-parleur') || (!perso && !m.pret('gr-indicatif'))) return null;
      let i = Math.random() * ANNONCES.length | 0; if (i === dernierTexte) i = (i + 1) % ANNONCES.length;
      const ind = perso || { nom: 'gr-indicatif', duree: 2.4 }, apres = ind.duree + 0.3, texte = ANNONCES[i];
      if (!m.jouer(ind.nom, { gain: 1.4, bus: 'moyen', priorite: 3, groupe: 0 })) return null;
      m.jouer('gr-parleur', { gain: 1.05, bus: 'moyen', delai: apres, priorite: 3, groupe: 0 });
      dernierTexte = i; enAnnonce = t + apres + 5;
      const detail = { texte, duree: apres + 5, voixApres: apres };
      for (const f of ecouteursAnnonce) try { f(detail); } catch (x) { /* la page */ }
      try { G.dispatchEvent(new G.CustomEvent('grenier:annonce', { detail })); } catch (x) { /* hors navigateur */ }
      return texte;
    }
    const GARES = /^(gare|grande-gare|halte)$/;
    function veillerAnnonce(dt) {
      if (!regle || (G.document && G.document.hidden)) return;
      regle.jouer(dt); if ((verif -= dt) > 0) return; verif = 2;
      if (!regle.due() || t < enAnnonce) return;
      if (M.reglages.protege === false || t - bruitA < 12 || (Rm.debris && Rm.debris.length)) return;
      if (!Object.values(Rm.trains).some((q) => !q.hors && !q.pleine)) return;
      if (!Object.values(M.objets).some((o) => GARES.test(o.modele)) && !Object.values(M.voies).some((v) => v.genre === 'gare')) return;
      if (!m.pret('gr-parleur') || (!perso && !m.pret('gr-indicatif'))) { preparerAnnonce(); return; }
      if (lancerAnnonce()) regle.faite();
    }

    /* ── l'oreille : la caméra ── */
    const O = { x: 0, y: 160, z: 200, rx: 1, rz: 0, fx: 0, fy: 80, fz: 0, bord: null };
    function ecouterCamera() {
      const c = V && V.camera; O.bord = null; if (!c || !c.oeil) return;
      const e = c.oeil, r = c.regard || e; O.x = e.x; O.y = e.y; O.z = e.z; O.fx = r.x; O.fy = r.y; O.fz = r.z;
      const dx = r.x - e.x, dz = r.z - e.z, l = Math.hypot(dx, dz) || 1; O.rx = -dz / l; O.rz = dx / l;
      if (c.suivi && (c.mode === 'cabine' || c.mode === 'fenetre' || (c.mode === 'promenade' && Math.hypot(dx, r.y - e.y, dz) > 18 && Math.hypot(dx, r.y - e.y, dz) < 40 && c.three && c.three.fov > 52))) O.bord = c.suivi;
    }
    // où est ce bruit ? → { g, pan, bus } ; on écoute entre l'œil et ce qu'il regarde
    function lieu(x, y, z) {
      if (x == null) return { g: 0.6, pan: 0, bus: 'pres', d: 200 };
      const de = Math.hypot(x - O.x, y - O.y, z - O.z), df = Math.hypot(x - O.fx, y - O.fy, z - O.fz), d = 0.6 * de + 0.4 * df;
      return { g: borne(110 / (45 + d), 0.06, 1.25), pan: borne(((x - O.x) * O.rx + (z - O.z) * O.rz) / (de + 20), -0.85, 0.85), bus: d < 140 ? 'pres' : d < 330 ? 'moyen' : 'loin', d };
    }
    function joue(nom, L, gain, o) {
      o = o || {}; return m.jouer(nom, { gain: K * gain * L.g, pan: L.pan, bus: o.bus || L.bus, vitesse: o.vitesse, delai: o.delai, duree: o.duree, chute: o.chute, attaque: o.attaque, priorite: o.priorite || borne(L.g, 0.2, 1.2), groupe: o.groupe == null ? 0.025 : o.groupe });
    }
    function nappe(cle, nom, gain, pan, vitesse, bus) {
      let n = nappes[cle];
      if (n && n.nom !== nom) { n.h.arreter(0.2); n = null; delete nappes[cle]; }
      if (!n) { if (!nom || gain < 0.002) return; n = nappes[cle] = { nom, h: m.boucle(nom, { gain: 0, bus: bus || 'pres', pan: pan || 0, vitesse: vitesse || 1 }) }; }
      n.h.regler({ gain: nom ? K * gain : 0, pan: pan || 0, vitesse: vitesse || 1 }, 0.18);
    }

    /* ── qui est ce train ? ── */
    function fiche(id) {
      const tr = M.trains[id]; if (!tr) return null;
      const d = tr.vehicules && tr.vehicules[0] || {}, cat = GR.catalogue, ident = String(d.modele || d.loco || '').replace(/^[lw]:/, '');
      const rang = cat ? cat.locomotives.findIndex((l) => l.id === ident) : -1, a = d.assemblage || (rang >= 0 ? cat.locomotives[rang].assemblage : null);
      let md = null; try { md = GR.vehicule ? GR.vehicule(d) : null; } catch (e) { /* modèle absent */ }
      let rayon = 0; if (md && md.parties) for (const k in md.parties) { const p = md.parties[k]; if (p.genre === 'roue' && p.rayon > rayon) rayon = p.rayon; }
      let f = null; try { f = GR.mecanique ? GR.mecanique(d) : null; } catch (e) { /* idem */ }
      const long = (f && f.long) || 14, emp = (f && f.empattement) || long * 0.58;
      let h = 0; for (const c of ident || id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      const n = rang >= 0 ? rang : h % 97;
      const moteur = a ? a.moteur : /piano|canape|gaufre|chaussure|crocodile|citrouille|escargot/.test(ident) ? 'ressort' : 'vapeur';
      const timbre = SPECIAUX[ident] || (moteur === 'diesel' ? 'clairon' : moteur === 'electrique' ? 'elec' : moteur === 'souris' ? 'couic' : moteur === 'souffle' ? 'orgue' : moteur === 'fusee' ? 'clairon' : a && a.cheminee === 'entonnoir' ? 'bulle' : 'vapeur');
      // taille → registre : les grosses parlent grave
      const base = long >= 17 ? 0 : long >= 14 ? 3 : 5;
      return { id, ident, moteur, timbre, long, emp, cle: a ? JSON.stringify(a) : ident, motif: MOTIFS[Math.floor(n / 5) % MOTIFS.length], degre: base + (n % 5), ecart: 2 + (Math.floor(n / 20) % 2), pas: borne(TAU * (rayon || 1.6) / 4, 1.7, 6), bulles: !!a && a.cheminee === 'entonnoir' };
    }
    function train(id) {
      let e = T.get(id); const tr = M.trains[id]; if (!tr) return null;
      if (!e || e.ref !== tr.vehicules) { const f = fiche(id); if (!f) return null; e = { ref: tr.vehicules, f, beat: null, v: 0, vAvant: 0, tVit: 0, tens: 0, tunnel: 0, pont: null, courbe: 0, tSol: 0, L: { g: 0, pan: 0, bus: 'loin', d: 1e9 }, joint: 0, arche: 0 }; T.set(id, e); }
      return e;
    }

    function sifflet(id, o) {
      o = o || {}; const e = train(id), etat = Rm.trains[id]; if (!e || !etat || !etat.vehicules[0] || (!o.force && t < enAnnonce)) return;
      if (!o.force && (!libre('sif', 1.6) || !libre('sif:' + id, o.repos || 9))) return;
      const w = etat.vehicules[0], L = lieu(w.x, w.y, w.z), f = e.f, g = (o.gain || 0.5) * (O.bord === id ? 1.1 : 1), bus = e.tunnel > t ? 'loin' : null, p = { bus, priorite: 1.3, groupe: 0 };
      if (O.bord === id) { L.g = 0.8; L.pan = 0; L.bus = 'pres'; }
      const jouer = (nom, degre, gain, delai, duree) => joue(nom, L, gain, Object.assign({ vitesse: vit(degre), delai, duree, chute: duree ? 0.09 : undefined }, p));
      if (f.timbre === 'piano') { for (let i = 0; i < 4; i++) jouer('gr-piano', f.degre + [0, 2, 3, 5][i], g * 0.8, i * 0.13); }
      else if (f.timbre === 'cloche') { jouer('gr-cloche', f.degre, g * 0.8, 0); jouer('gr-cloche', f.degre + 2, g * 0.6, 0.35); }
      else if (f.timbre === 'bulle') { for (let i = 0; i < 3; i++) jouer('gr-bulle', f.degre + i * 2, g, i * 0.17); }
      else if (f.timbre === 'couic') { jouer('gr-sif-couic', 5 + (f.degre % 5), g, 0); jouer('gr-sif-couic', 7 + (f.degre % 5), g, 0.19); }
      else for (const [d0, du] of f.motif) { const nom = 'gr-sif-' + f.timbre, long = f.timbre === 'trompe' ? du * 1.4 : du; jouer(nom, f.degre, g, d0, long); if (f.timbre !== 'theiere') jouer(nom, f.degre + f.ecart, g * 0.55, d0, long); }
    }

    /* ── les pièces qui font du bruit (au passage, au toucher, par une carte) ── */
    let chef = false;
    const cale = () => (chef ? Math.ceil(t / 0.25) * 0.25 - t : 0);
    const AIRS = { 'boite-musique': [10, 12, 13, 12, 10, 8, 10, 7, 8, 10], phono: [5, 7, 8, 10, 8, 7, 8, 5], fanfare: [5, 5, 8, 8, 10, 10, 13] };
    const LAMES = { 'xylo-do': 5, 'xylo-re': 6, 'xylo-mi': 7, 'xylo-sol': 8, 'xylo-la': 9 };
    function objet(idObj, force, passage) {
      const o = M.objets[idObj]; if (!o) return; const S = M.supports && M.supports[o.support], L = lieu(o.x, o.y != null ? o.y : S ? S.y : 0, o.z), md = o.modele, F = force == null ? 0.6 : 0.45 + 0.4 * force;
      const n = (nom, deg, g, delai, pr) => joue(nom, L, g, { vitesse: deg == null ? undefined : vit(deg), delai: cale() + (delai || 0), priorite: pr || 1.2, groupe: 0.02 });
      if (!libre('obj:' + idObj, passage ? 0.25 : 0.1)) return;
      if (md in LAMES) n('gr-lame', LAMES[md], passage ? F * 0.42 : F);
      else if (md === 'verre') n('gr-verre', o.etat && o.etat.plein ? 2 : 7, F * 0.8);
      else if (md === 'clochettes') [10, 12, 13, 15].forEach((d, i) => n('gr-boite', d, F * 0.5, i * 0.07));
      else if (md === 'peigne') for (let i = 0; i < 6; i++) n('gr-boite', 5 + i, F * 0.5, i * 0.055);
      else if (md === 'boite-rythme') for (let i = 0; i < 6; i++) { n(i % 3 ? 'gr-tchik' : 'gr-casserole', null, F * 0.8, i * 0.25); }
      else if (md === 'triangle') n('gr-verre', 10, F * 0.6);
      else if (md === 'tuyau') [0, 3, 5].forEach((d, i) => joue('gr-sif-orgue', L, F * 0.4, { vitesse: vit(d), delai: cale() + i * 0.06, groupe: 0 }));
      else if (md === 'piano-jouet') [5, 7, 8].forEach((d, i) => n('gr-piano', d, F * 0.6, i * 0.1));
      else if (AIRS[md]) { if (libre('air', 7)) AIRS[md].forEach((d, i) => n(md === 'fanfare' ? 'gr-sif-clairon' : 'gr-boite', d, F * (md === 'fanfare' ? 0.35 : 0.55), i * 0.28)); }
      else if (md === 'guirlande') [5, 7, 9].forEach((d, i) => n('gr-boite', d, F * 0.45, i * 0.12));
      else if (md === 'cloche-gare' || md === 'clocher' || md === 'mairie' || md === 'grande-gare') { if (md !== 'grande-gare' || !passage) { n('gr-cloche', md === 'clocher' ? 0 : 5, F * 0.7); n('gr-cloche', md === 'clocher' ? 3 : 8, F * 0.5, 0.55); } }
      else if (md === 'gong') n('gr-gong', null, F);
      else if (md === 'reveil') for (let i = 0; i < 8; i++) n('gr-boite', i % 2 ? 12 : 10, F * 0.4, i * 0.09);
      else if (md === 'corne') { n('gr-sif-trompe', 0, F * 0.8); }
      else if (md === 'theiere') joue('gr-sif-theiere', L, 0.3, { vitesse: vit(5) });
      else if (md === 'arche' || md === 'tunnel-livre') { /* la voûte : réglée dans la boucle */ }
      else if (md === 'matelas' || md === 'banane') n('gr-boing', null, F * 0.6);
      else if (md === 'gelee') n('gr-pouf', null, F * 0.7);
      else if (md === 'mur-carton' || md === 'confettis') n('gr-paf', null, F * 0.6);
      else if (md === 'globe-neige' || md === 'tasse-tour') n('gr-verre', 12, F * 0.35);
      else if (/^grue/.test(md)) n('gr-treuil', null, F * 0.6);
      else if (/pedale|bouton|levier|interrupteur|semaphore|cellule|domino|piege|memoire|relais|de-geant/.test(md)) n('gr-clic', null, F * (passage ? 0.45 : 0.8));
      else if (!passage) n('gr-clic', null, 0.6);
    }

    /* ── les évènements de la marche ── */
    let barriere = null;
    function evenement(ev) {
      if (muet) return;
      const g = ev.genre, L = lieu(ev.x, ev.y, ev.z), f = ev.force == null ? 0.5 : ev.force, ids = ev.ids || [];
      if (/^(deraille|choc|plouf|envol|atterrit|sifflet|grue|decroche|parachute)$/.test(g)) bruitA = t;
      if (g === 'joint') {
        // un seul véhicule par train donne le « ta-dam » : un rythme, pas une grêle
        const e = T.get(ids[0]); if (!e || !e.rythme) return; const etat = Rm.trains[ids[0]]; if (!etat) return;
        const n = etat.vehicules.length, ref = ids[0] + ':' + Math.min(1, n - 1); if (ids[1] !== ref) return;
        const v = Math.abs(etat.v); if (v < 6 || !libre('j:' + ids[0], 0.16)) return;
        const bord = O.bord === ids[0], gain = (bord ? 0.55 : 0.3) * borne(0.45 + v / 80, 0.45, 1), l = bord ? { g: 1, pan: 0, bus: 'pres' } : L;
        const nom = e.tunnel > t ? 'gr-joint-t' : e.pont ? 'gr-pont-' + e.pont : 'gr-joint', dt = borne(e.f.emp / v, 0.05, 0.3), d0 = 0.03 + m.latence();
        joue(nom, l, gain, { delai: d0, groupe: 0 }); joue(nom, l, gain * 0.75, { delai: d0 + dt, vitesse: 1.07, groupe: 0 });
      }
      else if (g === 'capteur') { const tr = T.get(ids[1]), o = M.objets[ids[0]]; if (o && tr && (o.modele === 'arche' || o.modele === 'tunnel-livre')) tr.tunnel = t + 1.6; if (ev.tete && o) objet(ids[0], f, true); }
      else if (g === 'barriere') { if (ev.ferme) barriere = { id: ids[0], x: ev.x, y: ev.y, z: ev.z, fin: t + 3.4, n: 0, t }; else if (barriere && barriere.id === ids[0]) barriere = null; }
      else if (g === 'gare') { if (libre('gare:' + ids[0], 6)) { joue('gr-cloche', L, 0.28, { vitesse: vit(8) }); joue('gr-cloche', L, 0.2, { vitesse: vit(5), delai: 0.42 }); joue('gr-brouhaha', L, 0.4, { delai: 0.6 }); joue('gr-pschh', L, 0.4, { delai: 0.15 }); } }
      else if (g === 'depart') {
        const id = ids[1], e = train(id); if (!e) return; sifflet(id, { gain: 0.38, repos: 14 });
        const etat = Rm.trains[id]; if (etat && libre('att:' + id, 3)) for (let i = 1; i < Math.min(6, etat.vehicules.length); i++) joue('gr-attelage', L, 0.22, { delai: 0.35 + i * 0.11, vitesse: 1 - i * 0.025, groupe: 0 });
      }
      else if (g === 'sifflet') sifflet(ids[0], { force: libre('sifm:' + ids[0], 0.35), gain: 0.6, repos: 0 });
      else if (g === 'aiguille') { if (libre('aig:' + ids[0], 1)) joue('gr-aiguille', L, 0.35); }
      else if (g === 'demi-tour') { if (libre('demi', 1)) joue('gr-attelage', L, 0.3); }
      else if (g === 'ascenseur') { if (libre('asc', 1.5)) joue('gr-treuil', L, 0.45); }
      else if (g === 'grue') { if (libre('grue', 1.2)) { joue('gr-treuil', L, 0.4); joue('gr-boite', L, 0.3, { vitesse: vit(8), delai: 1.3 }); joue('gr-boite', L, 0.3, { vitesse: vit(10), delai: 1.45 }); } }
      else if (g === 'deraille') { if (libre('der', 0.7)) { joue('gr-degringole', L, 0.6, { priorite: 1.6 }); joue('gr-boing', L, 0.4, { delai: 0.12 }); if (libre('roue', 2.5)) joue('gr-roue-seule', L, 0.55, { delai: 0.7, priorite: 1.4 }); } }
      else if (g === 'choc') { if (libre('choc', 0.07)) joue(ev.ressort ? 'gr-boing' : f > 0.45 ? 'gr-paf' : 'gr-bonk', L, 0.2 + 0.5 * f, { vitesse: 1.15 - 0.3 * f }); }
      else if (g === 'envol') { if (libre('envol', 0.6)) joue('gr-envol', L, 0.5); }
      else if (g === 'atterrit') { if (libre('atter', 0.2)) joue('gr-pouf', L, 0.35 + 0.35 * f); }
      else if (g === 'plouf') { if (libre('plouf', 0.15)) joue('gr-plouf', L, 0.35 + 0.4 * f); }
      else if (g === 'parachute') { if (libre('para', 0.35)) joue('gr-parachute', L, 0.5); }
      else if (g === 'decroche') { if (libre('dec', 0.2)) { joue('gr-attelage', L, 0.6); joue('gr-verre', L, 0.25, { vitesse: vit(12), delai: 0.04 }); } }
    }
    const debrancher = Rm.ecouter ? Rm.ecouter(evenement) : null;

    /* ── le paysage sonore : eau, moulin, grenier ── */
    let lents = 0, eaux = [], moulins = [], nRel = -1;
    function inventaire() {
      moulins = []; chef = false; for (const id in M.objets) { const o = M.objets[id]; if (o.modele === 'moulin-eau') moulins.push(o); else if (o.modele === 'chef') chef = true; }
      const rl = M.reliefs || []; if (rl.length !== nRel) { nRel = rl.length; eaux = []; for (const c of rl) if ((c.genre === 'riviere' || c.genre === 'lac') && c.trait) { const S = M.supports[c.support]; if (S) for (let i = 0; i < c.trait.length && eaux.length < 200; i++) eaux.push([S.x + c.trait[i][0], S.y, S.z + c.trait[i][1]]); } }
    }
    let prochainCraque = 8, prochainGrillon = 3, prochaineValse = 25, prochainMoulin = 0;
    function paysage() {
      if ((lents -= 1) <= 0) { lents = 6; inventaire(); }
      let gEau = 0, pEau = 0; for (const [x, y, z] of eaux) { const L = lieu(x, y, z); const g = L.d < 260 ? L.g * (1 - L.d / 260) : 0; if (g > gEau) { gEau = g; pEau = L.pan; } }
      nappe('eau', eaux.length ? 'gr-riviere' : null, gEau * 0.3 * (O.bord ? 0.5 : 1), pEau);
      nappe('grenier', 'gr-grenier', 0.07);
      if (t > prochainMoulin && moulins.length) { prochainMoulin = t + 0.9; const o = moulins[0], L = lieu(o.x, o.y != null ? o.y : 76, o.z); if (L.d < 240) joue('gr-moulin', L, 0.22 * (1 - L.d / 300)); }
      const h = M.reglages && M.reglages.heure, nuit = h != null && (h >= 20 || h < 6);
      if (t > prochainCraque) { prochainCraque = t + 22 + Math.random() * 40; m.jouer('gr-craque', { gain: K * 0.14, pan: Math.random() * 1.4 - 0.7, bus: 'loin', vitesse: 0.8 + Math.random() * 0.4 }); }
      if (nuit && t > prochainGrillon) { prochainGrillon = t + 1.5 + Math.random() * 5; m.jouer('gr-grillon', { gain: K * 0.2, pan: -0.7, bus: 'moyen' }); }
      if (nuit && t > prochaineValse) { prochaineValse = t + 45 + Math.random() * 40; [10, 13, 13, 12, 15, 15, 13, 12, 10].forEach((d, i) => m.jouer('gr-boite', { gain: K * 0.08, bus: 'loin', vitesse: vit(d), delai: i * 0.55, groupe: 0 })); }
    }

    /* ── les trains, à chaque image ── */
    const BOUCLE = { diesel: 'gr-diesel', electrique: 'gr-elec', ressort: 'gr-ressort-clef', souris: 'gr-trotte', souffle: 'gr-souffle', fusee: 'gr-souffle' };
    const tri = [], ech = {};
    function sol(e, etat) {      // pont, tunnel, courbe : 6 fois par seconde
      e.pont = null; e.courbe = 0; const v = M.voies[etat.voie]; if (!v) return;
      const s = etat.s;
      for (const q of v.morceaux || []) { if (s < Math.min(q.de, q.a) || s > Math.max(q.de, q.a)) continue; if (q.genre === 'tunnel') { if (e.tunnel <= t - 1) sifflerTunnel(e); e.tunnel = t + 0.4; } else if (q.genre === 'pont') e.pont = v.style === 'pierre' ? 'pierre' : v.style === 'regle' || v.style === 'metal' ? 'metal' : 'bois'; }
      try { GR.voies.courbe(M, etat.voie).en(s, ech); e.courbe = Math.abs(ech.courbure); } catch (x) { /* voie en retouche */ }
    }
    const sifflerTunnel = (e) => { if (e.rythme && Math.random() < 0.35) sifflet(e.f.id, { gain: 0.3, repos: 30 }); };
    function pas(dt) {
      if (muet || !(dt > 0)) return; dt = Math.min(dt, 0.25); t += dt; ecouterCamera();
      tri.length = 0;
      for (const id in Rm.trains) { const etat = Rm.trains[id], w = etat.vehicules && etat.vehicules[0]; const e = train(id); if (!e) continue; e.rythme = false; if (!w || w.etat === 'range') continue;
        e.L = lieu(w.x, w.y, w.z); if (O.bord === id) e.L = { g: 1, pan: 0, bus: 'pres', d: 0 }; else if (O.bord) { e.L.g *= 0.45; if (e.L.bus === 'pres') e.L.bus = 'moyen'; }
        e.v = Math.abs(etat.v); tri.push(e); }
      for (const [id] of T) if (!Rm.trains[id]) T.delete(id);
      // priorité au proche, avec une prime à ce qui roule (et à ceux qu'on écoute déjà)
      for (const e of tri) e.note = e.L.g * (e.v > 2 ? 1 : 0.3) * (e.entendu ? 1.15 : 1);
      tri.sort((a, b) => b.note - a.note);
      let roulPres = 0, panPres = 0, roulLoin = 0, panLoin = 0, vPres = 0, mot = 0;
      for (let i = 0; i < tri.length; i++) {
        const e = tri[i], id = e.f.id, etat = Rm.trains[id], w = etat.vehicules[0], v = e.v, L = e.L, f = e.f;
        e.entendu = i < 3; e.rythme = i < 2;
        const en = w.etat === 'rail' && etat.vehicules.length;
        if ((e.tSol -= dt) <= 0) { e.tSol = 0.16; if (en) sol(e, etat); }
        const r = L.g * borne(v / 45, 0, 1) * (1 + 0.08 * Math.min(8, etat.vehicules.length)) * (e.tunnel > t ? 1.6 : 1);
        if (i < 2) { if (r > roulPres) { panPres = L.pan; vPres = v; } roulPres = Math.hypot(roulPres, r); } else { roulLoin = Math.hypot(roulLoin, r); panLoin = L.pan; }
        // freinage : la vitesse tombe nettement
        if ((e.tVit -= dt) <= 0) { if (e.entendu && e.vAvant - v > 11 && v > 5 && etat.effort < -0.1 && libre('frein', 2.5) && libre('frein:' + id, 9)) joue('gr-frein', L, 0.35); if (e.entendu && e.vAvant < 1 && v >= 1 && libre('dem:' + id, 5)) joue('gr-pschh', L, 0.3); e.vAvant = v; e.tVit = 0.5; }
        // attelages qui se tendent
        if (e.entendu && en) { const q = etat.vehicules[1], x = q ? Math.abs(q.tension || 0) : 0; if (x > 0.45 && e.tens <= 0.45 && libre('tens:' + id, 2.5)) joue('gr-attelage', L, 0.2); e.tens = x; }
        // courbe serrée
        if (e.entendu && e.courbe > 0.055 && v > 24 && libre('crisse', 3.5) && libre('crisse:' + id, 8)) joue('gr-crisse', L, 0.3 * borne(v / 50, 0.4, 1), { vitesse: 0.94 + Math.random() * 0.12 });
        // la Pipelette et les bavardes : un coup de sifflet en croisant un autre train
        if (i === 0) for (let k = 1; k < tri.length; k++) { const u = Rm.trains[tri[k].f.id].vehicules[0]; if (v > 8 && tri[k].v > 8 && Math.abs(u.y - w.y) < 8 && Math.hypot(u.x - w.x, u.z - w.z) < 16 && libre('croise:' + id, 25)) { sifflet(id, { gain: 0.3 }); break; } }
        if (f.timbre === 'theiere' && etat.vapeur > 0.8 && e.entendu) sifflet(id, { gain: 0.25, repos: 24 });
        // ── l'échappement : quatre coups par tour de roue, programmés un peu en avance ──
        let boucle = null, gb = 0, vb = 1;
        if (f.moteur === 'vapeur' && en && w.etat === 'rail') {
          const tour = v / f.pas;      // quarts de tour par seconde
          e.saut = tour > (e.saut === 2 ? 7.5 : 9) ? 2 : 1;          // au-delà, l'oreille ne les sépare plus : deux coups par tour
          const cadence = tour / e.saut, continu = borne((cadence - 10) / 4, 0, 1);
          if (v > 0.6 && i < 3 && continu < 1) {
            const roues = w.roues * (etat.sensMarche || 1), beat = Math.floor((roues + v * 0.06) / f.pas);   // calé sur les bielles qu'on voit
            if (e.beat == null || beat > e.beat + 3 || beat < e.beat - 1) e.beat = beat;
            else if (beat > e.beat && beat % e.saut === 0) {
              e.beat = beat;
              const effort = borne(etat.effort, 0, 1), lourd = effort > 0.55 && v < 22, doux = 1 / (1 + Math.max(0, cadence - 3) / 7);
              const temps = ((beat % 4) + 4) % 4, gain = (0.34 + 0.45 * effort) * doux * (temps ? 1 : 1.3) * (1 - continu) * (i ? 0.7 : 1);
              const eta = borne((beat * f.pas - roues) / v, 0, 0.12), nom = e.tunnel > t ? 'gr-tchouf-t' : lourd ? 'gr-tchouf-lourd' : 'gr-tchouf';
              joue(nom, L, gain, { delai: eta + 0.02 + m.latence(), vitesse: (temps ? 1 : 0.94) * (f.long >= 17 ? 0.86 : f.long < 13 ? 1.14 : 1) * (e.tunnel > t ? 1 : borne(0.95 + cadence / 60, 0.95, 1.12)), groupe: 0 });
              if (f.bulles && !temps) joue('gr-bulle', L, 0.18, { vitesse: vit(5 + (((beat / 4) % 3) + 3) % 3) });
            }
          } else e.beat = null;
          if (continu > 0) { boucle = 'gr-halete'; gb = 0.26 * continu * (0.6 + 0.4 * borne(etat.effort, 0, 1)); vb = borne(cadence / 12, 0.85, 1.35);  }
        } else if (v > 0.6) {
          boucle = BOUCLE[f.moteur] || null; const k = borne(v / 50, 0, 1.4), eff = borne(etat.effort, 0, 1);
          if (f.moteur === 'diesel') { gb = 0.16 + 0.12 * eff; vb = 0.9 + 0.45 * k; }
          else if (f.moteur === 'electrique') { gb = 0.05 + 0.1 * k * (0.4 + eff); vb = 0.55 + 0.8 * k; }
          else if (f.moteur === 'ressort') { gb = 0.14; vb = 0.55 + 0.9 * k; }
          else if (f.moteur === 'souris') { gb = 0.14; vb = 0.7 + 0.6 * k; }
          else { gb = 0.1 + 0.2 * k; vb = 0.8 + 0.6 * k; }
        } else if (f.moteur === 'diesel' && en) { boucle = 'gr-diesel'; gb = 0.08; vb = 0.75; }
        if (boucle && mot < 2 && i < 3) { nappe('mot' + mot, boucle, gb * L.g, L.pan, vb); mot++; }
      }
      while (mot < 2) nappe('mot' + mot++, null, 0);
      nappe('roul', O.bord ? 'gr-dedans' : 'gr-roul', Math.min(0.3, roulPres * (O.bord ? 0.3 : 0.17)), panPres, 0.8 + borne(vPres / 90, 0, 0.8));
      nappe('loin', 'gr-roul', Math.min(0.14, roulLoin * 0.1), panLoin, 0.7, 'loin');
      // la cloche du passage à niveau
      if (barriere) { if (t > barriere.fin) barriere = null; else if (t >= barriere.t) { barriere.t = t + 0.5; const L = lieu(barriere.x, barriere.y, barriere.z); joue('gr-cloche', L, 0.085 * (1 - barriere.n * 0.08), { vitesse: vit(barriere.n++ % 2 ? 7 : 8), duree: 0.7, chute: 0.3, groupe: 0 }); } }
      paysage(); veillerAnnonce(dt);
    }

    const DIRECTS = { pose: ['gr-pose', 0.5], clic: ['gr-clic', 0.5], cloche: ['gr-cloche', 0.3], choc: ['gr-bonk', 0.4], joint: ['gr-joint', 0.2] };
    const S = {
      indicatif: choisirIndicatif,
      surAnnonce(f) { ecouteursAnnonce.push(f); return () => { const i = ecouteursAnnonce.indexOf(f); if (i >= 0) ecouteursAnnonce.splice(i, 1); }; },
      annonce: lancerAnnonce, preparerAnnonce,      // pour le banc : sans la règle
      moteur: m, pas, sifflet: (id) => sifflet(id, { force: true, gain: 0.6 }), objet: (id) => objet(id),
      jouer(quoi) { if (muet) return; if (quoi === 'sifflet') { const id = O.bord || Object.keys(Rm.trains)[0]; if (id) sifflet(id, { gain: 0.45, repos: 1 }); return; } const q = DIRECTS[quoi] || [R[quoi] ? quoi : 'gr-clic', 0.4]; m.jouer(q[0], { gain: K * q[1], priorite: 1.5 }); },
      muet(b) {
        if (b === undefined) return muet; muet = !!b;
        if (!muet && !fabrique) fabrique = m.fabriquer(R);
        m.allumer(!muet); if (!muet) m.volume(vol); else for (const k in nappes) nappes[k].h.regler({ gain: 0 }, 0.05);
        return muet;
      },
      get volume() { return vol; }, set volume(v) { if (v === v) { vol = borne(+v, 0, 1); m.volume(vol); } },
      preparer() { if (!fabrique) fabrique = m.fabriquer(R); return fabrique; },
      detruire() { if (regle) regle.garder(); if (debrancher) debrancher(); for (const k in nappes) { nappes[k].h.arreter(0.05); delete nappes[k]; } m.taire(); }
    };
    return S;
  };
})(typeof window !== 'undefined' ? window : globalThis);
