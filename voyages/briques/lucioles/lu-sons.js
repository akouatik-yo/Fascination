/* Les lucioles — les sons : des bruits rares et brefs, posés sur le silence. Grillons, rainettes, une chouette, l'eau sous la
   mangrove, les feuilles sous le doigt, un tintement grave quand l'arbre bat d'un seul cœur. Aucun bruit continu. Muet à l'ouverture. */
'use strict';
(function () {
  const g = typeof window !== 'undefined' ? window : globalThis;
  const fin = (t, d, a, b) => Math.max(0, Math.min(1, t / a, (d - t) / b));
  const TAU = Math.PI * 2;
  const rec = (duree, variantes, calcul) => ({ duree, variantes, calcul });
  const RECETTES = {
    /* un grillon : quelques coups d'élytres, chacun un sifflement de 4 à 5 kHz */
    grillon: rec(0.9, 4, ([d], taux, i, o) => { const f = 4200 + i * 190 + 80 * o.alea(), n = 3 + (i % 2), pas = 0.11 + 0.012 * i;
      for (let k = 0; k < n; k++) for (let j = 0, m = 0.05 * taux | 0; j < m; j++) { const t = j / taux, x = Math.round((0.02 + k * pas) * taux) + j; if (x < d.length) d[x] += 0.22 * Math.sin(TAU * f * t) * fin(t, 0.05, 0.008, 0.02) * (0.6 + 0.4 * Math.sin(TAU * 62 * t)); } }),
    /* une rainette : une roulade de coassements brefs */
    rainette: rec(1.1, 3, ([d], taux, i) => { const f = 1750 + 160 * i, n = 5 + i;
      for (let k = 0; k < n; k++) { const t0 = 0.03 + k * (0.115 + 0.004 * i); for (let j = 0, m = 0.07 * taux | 0; j < m; j++) { const t = j / taux, x = Math.round(t0 * taux) + j; if (x < d.length) d[x] += 0.2 * (Math.sin(TAU * f * t) + 0.45 * Math.sin(TAU * f * 0.52 * t)) * fin(t, 0.07, 0.01, 0.04) * (0.55 + 0.45 * Math.sin(TAU * 90 * t)) * (1 - 0.3 * k / n); } } }),
    /* la chouette hulotte, loin : un long hou, un silence, un hou chevrotant */
    chouette: rec(3.6, 2, ([d], taux, i) => { let ph = 0;
      const cri = (t0, dur, f0, f1, a, trem) => { for (let j = 0, m = dur * taux | 0; j < m; j++) { const t = j / taux, u = t / dur, x = Math.round(t0 * taux) + j; ph += TAU * (f0 + (f1 - f0) * u) / taux; if (x < d.length) d[x] += a * (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * fin(t, dur, 0.09, 0.16) * (1 - trem * (0.5 + 0.5 * Math.sin(TAU * 8.5 * t))); } };
      cri(0.05, 0.75, 430 - 20 * i, 385 - 20 * i, 0.3, 0); cri(1.5, 0.16, 400, 390, 0.16, 0); cri(1.85, 1.2, 415 - 20 * i, 355 - 20 * i, 0.3, 0.6); }),
    /* l'eau contre les racines : une goutte creuse, un petit remous */
    clapot: rec(0.5, 5, ([d], taux, i, o) => { let ph = 0, b = 0; const f = 340 + 90 * i;
      for (let j = 0; j < d.length; j++) { const t = j / taux; ph += TAU * f * (1 + 2.6 * Math.min(t, 0.09)) / taux; b += 0.09 * (o.alea() * 2 - 1 - b);
        d[j] = 0.24 * Math.sin(ph) * Math.exp(-t / 0.055) * Math.min(1, t / 0.004) + 0.3 * b * Math.exp(-t / 0.11) * Math.min(1, t / 0.02); } }),
    /* les feuilles : une poignée de froissements secs */
    feuilles: rec(0.55, 5, ([d], taux, i, o) => { let p = 0;
      for (let k = 0; k < 26; k++) { const t0 = Math.pow(o.alea(), 1.4) * 0.4, dur = 0.008 + 0.03 * o.alea(), a = 0.3 * o.alea() * (1 - t0 / 0.6);
        for (let j = 0, m = dur * taux | 0; j < m; j++) { const x = Math.round(t0 * taux) + j, w = o.alea() * 2 - 1, h = w - p; p = w; if (x < d.length) d[x] += a * (0.55 * h + 0.2 * w) * fin(j / taux, dur, 0.002, dur * 0.8); } } }),
    /* le tintement : une lame grave, à peine */
    lame: rec(1.3, 3, ([d], taux, i) => { const f = [196, 220, 261.6][i];
      for (let j = 0; j < d.length; j++) { const t = j / taux; d[j] = (0.2 * Math.sin(TAU * f * t) * Math.exp(-t / 0.34) + 0.06 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t / 0.11)) * Math.min(1, t / 0.012); } }),
    verre: rec(0.5, 1, ([d], taux) => { for (let j = 0; j < d.length; j++) { const t = j / taux; d[j] = (0.16 * Math.sin(TAU * 1320 * t) + 0.09 * Math.sin(TAU * 2030 * t)) * Math.exp(-t / 0.09) * Math.min(1, t / 0.002); } })
  };
  const att = { grillon: 1.5, rainette: 4, chouette: 22, clapot: 2 };
  let m = null, allume = false, lieu = 'vallee', haut = false, rang = 0, dernier = -9, t = 0, froisse = -9;
  const joue = (nom, p) => { if (allume && m) m.jouer(nom, Object.assign({ vitesse: 0.96 + 0.08 * Math.random() }, p)); };
  const entre = (a, b) => a + Math.random() * (b - a);
  LU.sons = {
    recettes: RECETTES,
    get actif() { return allume; },
    activer(oui) {
      if (!g.MOTEUR_SON) return false;
      if (!m) { m = g.MOTEUR_SON.page({ latence: 0.08, voix: 10, voixMin: 6, volume: 0.8, reverb: { niveau: 0.3, duree: 0.7, clarte: 0.3, envois: { pres: 0.15, moyen: 0.4, loin: 0.75 }, echos: [] } }); m.fabriquer(RECETTES); }
      allume = m.allumer(oui);
      return allume;
    },
    lieu(nom) { lieu = nom; att.clapot = 1; att.grillon = 1.2; att.rainette = 4; },
    pas(dt) {
      t += dt; if (!allume) return;
      for (const k in att) att[k] -= dt;
      if (att.grillon <= 0) { att.grillon = lieu === 'arbre' ? entre(2.5, 7) : entre(0.9, 3.8); joue('grillon', { gain: entre(0.06, 0.2), pan: entre(-0.8, 0.8), bus: Math.random() < 0.5 ? 'moyen' : 'loin' }); }
      if (att.rainette <= 0) { att.rainette = lieu === 'arbre' ? entre(3, 9) : entre(9, 24); joue('rainette', { gain: lieu === 'arbre' ? entre(0.1, 0.28) : entre(0.06, 0.14), pan: entre(-0.7, 0.7), bus: 'loin' }); }
      if (att.chouette <= 0) { att.chouette = entre(48, 100); joue('chouette', { gain: 0.3, pan: entre(-0.6, 0.6), bus: 'loin' }); }
      if (att.clapot <= 0) { att.clapot = entre(1.1, 4.2); if (lieu === 'arbre') joue('clapot', { gain: entre(0.08, 0.26), pan: entre(-0.6, 0.6), bus: 'pres' }); }
    },
    /* la lueur d'ensemble de l'arbre : un tintement grave à chaque vague, quand le chœur est formé */
    choeur(c) {
      if (c > 0.82 && !haut) { haut = true; if (t - dernier > 1.05) { dernier = t; joue('lame', { gain: 0.11, pan: 0, bus: 'moyen', vitesse: rang++ % 8 < 4 ? 1 : 0.891 }); } }
      else if (c < 0.4) haut = false;
    },
    feuilles(x) { if (t - froisse < 0.16) return; froisse = t; joue('feuilles', { gain: 0.34, pan: Math.max(-0.7, Math.min(0.7, x * 1.4 - 0.7)), bus: 'pres' }); },
    eau(f) { joue('clapot', { gain: 0.2 + 0.25 * f, pan: entre(-0.3, 0.3), bus: 'pres' }); },
    lanterne() { joue('verre', { gain: 0.25, bus: 'pres' }); }
  };
})();
