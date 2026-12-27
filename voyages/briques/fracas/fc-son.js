/* Fracas — fc-son.js : les bruits des matières (moteur commun ../son/moteur-son.js, tout est fabriqué d'avance).
 *  FC.son → { allumer(on), actif(), evenement(e, monde), commande(nom, p), image(monde, dt), taire() }
 *  Muet tant que rien n'est touché ; un son par évènement, bornés (6 par pas au plus, chocs faibles ignorés). */
(function (g) {
  'use strict';
  const FC = (g.FC = g.FC || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  // des modes qui s'éteignent + un grain de bruit filtré
  const coup = (duree, modes, grain, variantes) => ({
    duree, variantes: variantes || 3,
    calcul(T, taux, i, o) {
      const d = T[0], k = 1 + (i - 1) * 0.08 + o.ra(-0.02, 0.02);
      for (const [f, chute, a, retard] of modes) { const w = TAU * f * k / taux, ph = o.ra(0, 1), n0 = Math.round((retard || 0) * taux); for (let n = n0; n < d.length; n++) { const t = (n - n0) / taux; d[n] += a * Math.sin(w * n + ph) * Math.exp(-t / chute) * Math.min(1, t / 0.0008); } }
      if (grain) { const [a, chute, fc, haut] = grain, c = 1 - Math.exp(-TAU * fc / taux), c2 = haut ? 1 - Math.exp(-TAU * haut / taux) : 0; let y = 0, z = 0; for (let n = 0; n < d.length; n++) { const t = n / taux; y += c * (o.alea() * 2 - 1 - y); let v = y; if (c2) { z += c2 * (y - z); v = y - z; } d[n] += a * v * Math.exp(-t / chute) * Math.min(1, t / 0.0006); } }
    },
  });
  // des grains épars (éclats, crépitement, gouttes, froissement)
  const grains = (duree, nb, f0, f1, chute, ampl, chuteTout, variantes) => ({
    duree, variantes: variantes || 3,
    calcul(T, taux, i, o) {
      const d = T[0];
      for (let k = 0; k < nb; k++) {
        const t0 = Math.pow(o.alea(), 1.6) * duree * 0.85, n0 = Math.round(t0 * taux), f = o.ra(f0, f1), a = ampl * o.ra(0.3, 1) * Math.exp(-t0 / chuteTout), c = o.ra(0.6, 1.4) * chute;
        for (let n = n0; n < Math.min(d.length, n0 + Math.round(c * 6 * taux)); n++) { const t = (n - n0) / taux; d[n] += a * Math.sin(TAU * f * t * (1 + t * 3)) * Math.exp(-t / c) * Math.min(1, t / 0.0005); }
      }
    },
  });
  // un souffle : bruit dont le filtre glisse
  const souffle = (duree, f0, f1, q, a, attaque, variantes, type) => ({
    duree, variantes: variantes || 2,
    faire(c, s, i, o) { o.bruit(o.blanc, 0, duree, type || 'bandpass', f0 * (1 + i * 0.07), f1, q, a, attaque, s); },
  });

  const RECETTES = {
    'fc-bois': coup(0.22, [[260, 0.045, 0.45], [610, 0.025, 0.3], [1180, 0.01, 0.15]], [0.6, 0.008, 3200, 250]),
    'fc-verre': coup(0.5, [[1740, 0.13, 0.3], [2620, 0.09, 0.22], [4180, 0.05, 0.1]], [0.3, 0.004, 9000, 2500]),
    'fc-metal': coup(0.8, [[310, 0.24, 0.3], [846, 0.19, 0.22], [1383, 0.12, 0.16], [2210, 0.07, 0.1]], [0.5, 0.006, 6000, 800]),
    'fc-carton': coup(0.16, [[120, 0.035, 0.4]], [1.3, 0.025, 1500, 120]),
    'fc-pierre': coup(0.16, [[1850, 0.012, 0.3], [640, 0.02, 0.2]], [1, 0.012, 4200, 500]),
    'fc-mou': coup(0.2, [[150, 0.05, 0.6], [290, 0.02, 0.15]], [0.3, 0.012, 900]),
    'fc-casse-verre': { duree: 0.9, variantes: 3, calcul(T, taux, i, o) { grains(0.9, 60, 1800, 7800, 0.025, 0.26, 0.35).calcul(T, taux, i, o); coup(0.9, [], [0.8, 0.03, 9000, 1500]).calcul(T, taux, i, o); } },
    'fc-casse-bois': { duree: 0.5, variantes: 3, calcul(T, taux, i, o) { grains(0.5, 26, 180, 900, 0.012, 0.35, 0.2).calcul(T, taux, i, o); coup(0.5, [[170, 0.06, 0.4]], [1, 0.05, 2500, 200]).calcul(T, taux, i, o); } },
    'fc-froisse': grains(0.7, 160, 500, 3200, 0.004, 0.16, 0.45),
    'fc-eclabousse': { duree: 0.7, variantes: 3, calcul(T, taux, i, o) { grains(0.7, 34, 500, 1800, 0.014, 0.2, 0.3).calcul(T, taux, i, o); coup(0.7, [], [0.9, 0.11, 3400, 600]).calcul(T, taux, i, o); } },
    'fc-goutte': coup(0.14, [[900, 0.03, 0.35], [1500, 0.018, 0.2, 0.018]]),
    'fc-pschit': souffle(0.85, 5200, 1500, 0.8, 0.6, 0.015),
    'fc-vapeur': souffle(1.1, 1800, 4800, 1.4, 0.5, 0.12),
    'fc-feu-depart': souffle(0.7, 300, 1600, 0.7, 0.8, 0.08, 2, 'lowpass'),
    'fc-crepite': { duree: 2.4, variantes: 1, boucle: 0.3, calcul(T, taux, i, o) { const d = T[0]; let b = 0, l = 0; for (let n = 0; n < d.length; n++) { b += 0.02 * (o.alea() * 2 - 1 - b); l += 0.18 * (b - l); d[n] = l * 0.9 * (1 + 0.35 * Math.sin(TAU * 5.1 * n / taux) * Math.sin(TAU * 1.7 * n / taux)); if (o.alea() < 14 / taux) { const a = o.ra(0.12, 0.5), f = o.ra(900, 4200); for (let j = 0; j < 260 && n + j < d.length; j++) d[n + j] += a * (o.alea() * 2 - 1) * Math.exp(-j / 40) * Math.sin(TAU * f * j / taux + 1); } } } },
    'fc-boum': { duree: 1.3, variantes: 3, faire(c, s, i, o) { o.ton(0, 0.6, 'sine', 120 - i * 12, 32, 0.9, 0.004, s); o.bruit(o.brun, 0, 1.2, 'lowpass', 1400, 120, 0.6, 1.0, 0.004, s); o.bruit(o.blanc, 0, 0.14, 'bandpass', 2400, 900, 0.7, 0.45, 0.002, s); } },
    'fc-tir': { duree: 0.8, variantes: 3, faire(c, s, i, o) { o.ton(0, 0.32, 'sine', 210 - i * 14, 46, 0.85, 0.003, s); o.bruit(o.brun, 0, 0.45, 'lowpass', 2600, 300, 0.7, 0.8, 0.003, s); o.bruit(o.blanc, 0.02, 0.45, 'bandpass', 700, 2600, 2, 0.18, 0.08, s); o.ton(0.03, 0.2, 'triangle', 620, 180, 0.14, 0.004, s); } },
    'fc-arc': { duree: 0.45, variantes: 4, calcul(T, taux, i, o) { const d = T[0]; let v = 0, c = 0; for (let n = 0; n < d.length; n++) { const t = n / taux; if (c-- <= 0) { c = Math.round(o.ra(20, 220)); v = o.ra(-1, 1); } const p = ((t * (110 + i * 17)) % 1) * 2 - 1; d[n] = (0.3 * p + 0.45 * v * (o.alea() > 0.5 ? 1 : 0.2)) * Math.exp(-t / 0.16) * Math.min(1, t / 0.002); } } },
    'fc-gel': grains(0.9, 70, 3200, 8200, 0.012, 0.13, 0.6),
    'fc-fonte': grains(0.8, 12, 600, 1500, 0.02, 0.22, 0.7),
    'fc-colle': { duree: 0.4, variantes: 3, faire(c, s, i, o) { o.bruit(o.rose, 0, 0.18, 'lowpass', 1400 + i * 200, 220, 3, 0.9, 0.004, s); o.ton(0.06, 0.24, 'sine', 260, 90, 0.4, 0.01, s); } },
    'fc-clunk': coup(0.45, [[190, 0.07, 0.45], [520, 0.05, 0.25], [1500, 0.12, 0.16, 0.09]], [0.7, 0.01, 3500, 300]),
    'fc-tac': coup(0.12, [[1200, 0.012, 0.4]], [0.8, 0.005, 6000, 1000]),
    'fc-cran': coup(0.05, [[2300, 0.006, 0.3], [3600, 0.004, 0.2]], [0.5, 0.002, 7000, 1800]),
    'fc-pose': coup(0.3, [[420, 0.06, 0.35], [1260, 0.05, 0.2]], [0.5, 0.006, 4000, 500]),
    'fc-bouillon': { duree: 1.2, variantes: 2, faire(c, s, i, o) { for (let k = 0; k < 22; k++) { const t = o.alea() * 1.05, f = o.ra(180, 620) * (1 + t * 0.5); o.ton(t, 0.07, 'sine', f, f * 2.1, 0.2, 0.01, s); } o.bruit(o.brun, 0, 1.2, 'lowpass', 500, 900, 0.8, 0.3, 0.2, s); } },
    'fc-magie': { duree: 0.9, variantes: 2, faire(c, s, i, o) { [523, 659, 784, 1047, 1319].forEach((f, k) => o.ton(k * 0.065, 0.4, 'triangle', f, f * 1.01, 0.22, 0.006, s)); o.bruit(o.blanc, 0, 0.3, 'highpass', 3000, 7000, 0.5, 0.2, 0.02, s); } },
    'fc-page': { duree: 1.0, variantes: 2, faire(c, s, i, o) { o.bruit(o.blanc, 0, 0.22, 'bandpass', 2600, 900, 1, 0.45, 0.05, s); [880, 1320, 1760].forEach((f, k) => o.ton(0.2 + k * 0.09, 0.6, 'sine', f, f, 0.2, 0.004, s)); } },
    'fc-gagne': { duree: 1.9, variantes: 1, faire(c, s, i, o) { const n = [[0, 392], [0.14, 523], [0.28, 659], [0.42, 784], [0.66, 659], [0.8, 784]]; for (const [t, f] of n) { o.ton(t, t > 0.7 ? 1.0 : 0.22, 'sawtooth', f, f, 0.14, 0.012, s); o.ton(t, t > 0.7 ? 1.0 : 0.22, 'square', f / 2, f / 2, 0.08, 0.012, s); } } },
    'fc-perdu': { duree: 1.9, variantes: 1, faire(c, s, i, o) { [[0, 233], [0.36, 220], [0.72, 208]].forEach(([t, f]) => o.ton(t, 0.34, 'sawtooth', f, f * 0.97, 0.2, 0.05, s)); const x = o.ton(1.08, 0.8, 'sawtooth', 196, 150, 0.22, 0.05, s); o.lfo(x.source.frequency, 6, 7, 1.08, 0.8); } },
    'fc-non': { duree: 0.25, variantes: 1, faire(c, s, i, o) { o.ton(0, 0.09, 'square', 180, 170, 0.18, 0.006, s); o.ton(0.11, 0.12, 'square', 130, 120, 0.18, 0.006, s); } },
    'fc-coin': { duree: 0.25, variantes: 3, faire(c, s, i, o) { const x = o.ton(0, 0.2, 'sawtooth', 620 + i * 60, 420, 0.2, 0.015, s); o.lfo(x.source.frequency, 38, 60, 0, 0.2); } },
    'fc-oh': { duree: 0.4, variantes: 3, faire(c, s, i, o) { o.ton(0, 0.36, 'triangle', 300 + i * 40, 430 + i * 30, 0.28, 0.05, s); o.ton(0, 0.36, 'sine', 600 + i * 80, 860, 0.08, 0.05, s); } },
    'fc-hourra': { duree: 0.5, variantes: 3, faire(c, s, i, o) { [440, 554, 659].forEach((f, k) => o.ton(k * 0.09, 0.22, 'triangle', f * (1 + i * 0.05), f * 1.06, 0.22, 0.02, s)); } },
  };

  const CHOC = { bois: 'fc-bois', poudre: 'fc-bois', verre: 'fc-verre', ceramique: 'fc-verre', glace: 'fc-verre', metal: 'fc-metal', or: 'fc-metal', carton: 'fc-carton', papier: 'fc-carton', pierre: 'fc-pierre', platre: 'fc-pierre', sable: 'fc-mou', neige: 'fc-mou', tissu: 'fc-mou', caoutchouc: 'fc-mou', gelee: 'fc-mou', mousse: 'fc-mou', eponge: 'fc-mou', savon: 'fc-mou', vivant: 'fc-mou', plume: 'fc-mou', baudruche: 'fc-mou' };

  let moteur = null, prets = false, voulu = true, crepite = null, budget = 0, dernier = {};
  function monter() {
    if (moteur || !g.MOTEUR_SON) return;
    moteur = g.MOTEUR_SON.page({ voix: 18, latence: 0.08 });
    moteur.fabriquer(RECETTES).then(() => { prets = true; }, () => {});
  }
  const pan = (x) => borne((x || 0) / 7, -0.8, 0.8);
  function jouer(nom, p) { if (!moteur || !voulu) return; moteur.jouer(nom, p); }
  // pas deux fois le même bruit dans un souffle
  function rare(nom, ms, p) { const t = performance.now(); if (t - (dernier[nom] || 0) < ms) return; dernier[nom] = t; jouer(nom, p); }

  FC.son = {
    // à appeler au premier toucher
    allumer(on) { voulu = on !== false; monter(); if (moteur) moteur.allumer(voulu); if (!voulu) crepite = null; return voulu; },
    /* les bruits se fabriquent (hors ligne, sans rien faire entendre) pendant l'affiche : au premier toucher, leur calcul hachait le premier tir */
    preparer() { if (voulu) monter(); },
    voulu: () => voulu,
    actif: () => !!moteur && moteur.actif(),
    taire() { if (moteur && moteur.taire) moteur.taire(0.05); if (crepite) crepite.regler({ gain: 0 }, 0.1); },
    commande(nom, p) {
      p = p || {};
      if (nom === 'cran') rare('fc-cran', 28, { gain: 0.35, vitesse: p.nom === 'puissance' ? 0.7 + p.v * 0.7 : p.nom === 'inclinaison' ? 1.15 : 0.9, pan: 0.6 });
      else if (nom === 'prise') jouer('fc-tac', { gain: 0.3, pan: 0.6, vitesse: 0.7 });
      else if (nom === 'clac') jouer('fc-tac', { gain: 0.55, pan: 0.6 });
      else if (nom === 'charge') jouer('fc-pose', { gain: 0.5, pan: 0.6, vitesse: 1.2 });
      else if (nom === 'pose') jouer('fc-pose', { gain: 0.55, pan: 0.6, vitesse: 0.85 + (p.i || 0) * 0.2 });
      else if (nom === 'levier') { jouer('fc-clunk', { gain: 0.55, pan: 0.5 }); jouer('fc-pschit', { gain: 0.2, delai: 0.08, vitesse: 1.4 }); }
      else if (nom === 'bouillon') jouer('fc-bouillon', { gain: 0.7, pan: 0.6 });
      else if (nom === 'fusion') { jouer('fc-magie', { gain: 0.6, pan: 0.5 }); jouer('fc-pschit', { gain: 0.35, pan: 0.6 }); }
      else if (nom === 'rate') { jouer('fc-pschit', { gain: 0.4 }); jouer('fc-non', { gain: 0.5, delai: 0.2 }); }
      else if (nom === 'non') rare('fc-non', 250, { gain: 0.4, pan: 0.5 });
      else if (nom === 'gagne') jouer('fc-gagne', { gain: 0.6 });
      else if (nom === 'perdu') jouer('fc-perdu', { gain: 0.55 });
      else if (nom === 'page') jouer('fc-page', { gain: 0.5, pan: -0.5 });
    },
    // un évènement du monde → un bruit
    evenement(e) {
      if (!moteur || !voulu || budget > 6) return;
      const f = e.force == null ? 0.5 : borne(e.force, 0, 1), p = pan(e.x);
      const j = (nom, gain, o) => { budget++; jouer(nom, Object.assign({ gain, pan: p, bus: e.z < -1 ? 'moyen' : 'pres' }, o)); };
      switch (e.type) {
        case 'tir': j('fc-tir', 0.9, { pan: 0 }); break;
        case 'choc': if (f > 0.07) j(CHOC[e.matiere] || 'fc-bois', borne(0.12 + f * 0.75, 0, 0.8), { vitesse: 0.85 + Math.random() * 0.3 }); break;
        case 'casse': j(e.matiere === 'verre' || e.matiere === 'ceramique' || e.matiere === 'glace' ? 'fc-casse-verre' : e.matiere === 'carton' || e.matiere === 'papier' ? 'fc-froisse' : 'fc-casse-bois', 0.55 + f * 0.35); break;
        case 'eclate': j('fc-mou', 0.8, { vitesse: 1.4 }); j('fc-eclabousse', 0.45); break;
        case 'eclabousse': rare('fc-eclabousse', 120, { gain: 0.3 + f * 0.45, pan: p }); budget++; break;
        case 'fuite': j('fc-eclabousse', 0.55, { vitesse: 0.8 }); break;
        case 'explose': j('fc-boum', 0.7 + f * 0.3, {}); break;
        case 'feu': rare('fc-feu-depart', 250, { gain: 0.5, pan: p }); break;
        case 'eteint': rare('fc-pschit', 220, { gain: 0.55, pan: p }); break;
        case 'vapeur': rare('fc-vapeur', 500, { gain: 0.3, pan: p }); break;
        case 'consume': rare('fc-froisse', 250, { gain: 0.25, pan: p, vitesse: 0.7 }); break;
        case 'arc': rare('fc-arc', 160, { gain: 0.3 + f * 0.3, pan: p }); break;
        case 'gel': rare('fc-gel', 300, { gain: 0.45, pan: p }); break;
        case 'degel': case 'fonte': rare('fc-fonte', 400, { gain: 0.35, pan: p }); break;
        case 'colle': rare('fc-colle', 180, { gain: 0.55, pan: p }); break;
        case 'decolle': rare('fc-colle', 180, { gain: 0.3, pan: p, vitesse: 1.6 }); break;
        case 'declenche': j('fc-clunk', 0.55); break;
        case 'reveille': rare('fc-oh', 600, { gain: 0.6, pan: p, vitesse: 0.5 }); break;
        case 'tic': break;
        /* les armes */
        case 'arme': j(e.arme === 'bazooka' ? 'fc-tir' : 'fc-tac', 0.8, { vitesse: e.arme === 'bazooka' ? 0.7 : 0.6 }); break;
        case 'balle': rare('fc-tac', 70, { gain: 0.5, vitesse: 1.7 + Math.random() * 0.2 }); break;
        case 'flamme': rare('fc-feu-depart', 190, { gain: 0.5 }); break;
        case 'neige': rare('fc-pschit', 150, { gain: 0.35, vitesse: 1.6 }); break;
        case 'mousse': rare('fc-pschit', 150, { gain: 0.4, vitesse: 0.8 }); break;
        case 'confettis': j('fc-mou', 0.7, { vitesse: 2 }); j('fc-hourra', 0.3, { vitesse: 1.3 }); break;
        case 'foudre': j('fc-arc', 0.9, { vitesse: 0.6 }); j('fc-boum', 0.7, {}); break;
        case 'eclair': rare('fc-arc', 90, { gain: 0.55, vitesse: 1.2 }); break;
        case 'laser': rare('fc-arc', 130, { gain: 0.25, vitesse: 2.4 }); break;
        case 'aspire': rare('fc-vapeur', 220, { gain: 0.45, vitesse: 0.7 }); break;
        case 'gobe': rare('fc-mou', 90, { gain: 0.5, vitesse: 1.8 }); break;
        case 'coupe': j('fc-tac', 0.7, { vitesse: 0.8 }); break;
        case 'affaisse': rare('fc-froisse', 500, { gain: 0.5, pan: p, vitesse: 0.6 }); break;
        case 'tombe': rare('fc-mou', 150, { gain: 0.2, pan: p, vitesse: 0.6 }); break;
        case 'touche': rare('fc-clunk', 300, { gain: 0.3, pan: p, vitesse: 1.5 }); break;
        case 'humeur': if (e.humeur === 'content') rare('fc-hourra', 900, { gain: 0.3, pan: p }); else if (e.humeur === 'peur' || e.humeur === 'curieux') rare('fc-oh', 1400, { gain: 0.25, pan: p }); else if (e.humeur === 'trempe' || e.humeur === 'sonne' || e.humeur === 'vexe') rare('fc-coin', 800, { gain: 0.3, pan: p }); break;
        default: break;
      }
    },
    // une fois par image : le crépitement suit ce qui brûle
    image(m) {
      budget = 0;
      if (!moteur || !voulu || !m || !prets) return;
      let feu = 0, x = 0;
      for (const o of m.objets) if (o.feu > 0.05) { feu += o.feu; x += o.x * o.feu; }
      if (m.nappe && m.nappe.feu && m.nappe.version !== this._v) { let s = 0; const a = m.nappe.feu; for (let i = 0; i < a.length; i += 3) s += a[i]; this._v = m.nappe.version; this._nf = Math.min(1.5, s * 0.08); }
      feu += this._nf || 0;
      if (!crepite && feu > 0) crepite = moteur.boucle('fc-crepite', { gain: 0, bus: 'moyen' });
      if (crepite) crepite.regler({ gain: feu > 0 ? borne(0.12 + Math.sqrt(feu) * 0.2, 0, 0.6) : 0, pan: feu > 0 ? pan(x / Math.max(0.01, feu)) : 0 }, 0.25);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
