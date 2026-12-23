/* Cherche et trouve · ct-son.js : les petits bruits (moteur commun ../son/moteur-son.js, tout est fabriqué d'avance).
   Muet tant que rien n'est touché ; le choix « sans le son » est gardé. Chaque trouvaille a son bruit (selon son geste)
   et sa hauteur (selon son rang). */
(function (g) {
  'use strict';
  const CT = (g.CT = g.CT || {});
  const TAU = Math.PI * 2;
  // une note : partiels qui s'éteignent, attaque de 3 ms
  function note(d, taux, debut, f, chute, gain, partiels) {
    const n0 = Math.round(debut * taux);
    for (const [r, a, c] of partiels) {
      const w = (TAU * f * r) / taux;
      for (let n = n0; n < d.length; n++) { const t = (n - n0) / taux; d[n] += gain * a * Math.sin(w * (n - n0)) * Math.exp(-t / (chute * c)) * Math.min(1, t / 0.003); }
    }
  }
  const LAME = [[1, 1, 1], [2.76, 0.28, 0.35], [5.4, 0.1, 0.18]]; // boîte à musique
  const BOIS = [[1, 1, 1], [3.9, 0.3, 0.3]];
  const CLOCHE = [[1, 1, 1], [2, 0.35, 0.7], [3, 0.15, 0.5], [4.2, 0.1, 0.3]];
  const recette = (duree, calcul, variantes) => ({ duree, variantes: variantes || 1, calcul: (T, taux, i, o) => calcul(T[0], taux, i, o) });
  // bruit passé dans un filtre à une pôle, fréquence qui glisse
  function souffle(d, taux, o, debut, duree, f0, f1, gain) {
    let a = 0, b = 0;
    for (let n = Math.round(debut * taux), k = 0; n < d.length && k < duree * taux; n++, k++) {
      const u = k / (duree * taux), f = f0 + (f1 - f0) * u, c = 1 - Math.exp((-TAU * f) / taux), c2 = 1 - Math.exp((-TAU * f * 0.35) / taux);
      a += c * (o.alea() * 2 - 1 - a); b += c2 * (a - b);
      d[n] += gain * (a - b) * Math.sin(Math.PI * u) ** 2;
    }
  }
  const RECETTES = {
    'ct-saute': recette(0.6, (d, taux) => { // boing : la note monte, retombe, rebondit
      let p = 0;
      for (let n = 0; n < d.length; n++) { const t = n / taux, f = 220 + 420 * Math.abs(Math.sin(t * 9)) * Math.exp(-t * 3) + 260 * Math.min(1, t * 6); p += (TAU * f) / taux; d[n] = 0.42 * Math.sin(p) * Math.exp(-t / 0.2) * Math.min(1, t / 0.004); }
    }),
    'ct-tourne': recette(1.1, (d, taux) => { [0, 4, 7, 12, 16].forEach((k, i) => note(d, taux, i * 0.075, 523.25 * 2 ** (k / 12), 0.28, 0.2, LAME)); }),
    'ct-tremble': recette(0.6, (d, taux, i, o) => { for (let k = 0; k < 8; k++) note(d, taux, k * 0.052 + o.alea() * 0.008, k % 2 ? 392 : 466, 0.035, 0.34 * (1 - k / 11), BOIS); }),
    'ct-cligne': recette(1.0, (d, taux) => { note(d, taux, 0, 1318.5, 0.2, 0.22, CLOCHE); note(d, taux, 0.13, 1760, 0.34, 0.24, CLOCHE); }),
    'ct-souffle': recette(0.9, (d, taux, i, o) => { souffle(d, taux, o, 0, 0.55, 700, 5200, 0.9); note(d, taux, 0.34, 987.8, 0.22, 0.16, LAME); note(d, taux, 0.42, 1480, 0.26, 0.12, LAME); }),
    'ct-gagne': recette(1.4, (d, taux) => { [[0, 659.3], [0.09, 830.6], [0.18, 987.8]].forEach(([t, f]) => note(d, taux, t, f, 0.45, 0.15, CLOCHE)); }),
    'ct-pose': recette(0.14, (d, taux, i, o) => { souffle(d, taux, o, 0, 0.07, 2600, 900, 1.1); note(d, taux, 0, 190, 0.03, 0.4, BOIS); }, 2),
    'ct-rate': recette(0.2, (d, taux) => { note(d, taux, 0, 176, 0.045, 0.34, BOIS); }),
    'ct-tic': recette(0.08, (d, taux) => { note(d, taux, 0, 1250, 0.012, 0.2, BOIS); }),
    'ct-indice': recette(1.3, (d, taux) => { let p = 0, q = 0; for (let n = 0; n < d.length; n++) { const t = n / taux, f = 330 + 110 * Math.min(1, t / 0.9); p += (TAU * f) / taux; q += (TAU * f * 1.503) / taux; d[n] = (0.16 * Math.sin(p) + 0.08 * Math.sin(q)) * Math.min(1, t / 0.25) * Math.exp(-Math.max(0, t - 0.5) / 0.22); } }),
    'ct-page': recette(0.55, (d, taux, i, o) => { souffle(d, taux, o, 0, 0.42, 1500, 5200, 1.3); souffle(d, taux, o, 0.3, 0.16, 3000, 800, 1.2); }, 3),
    'ct-fin': recette(2.6, (d, taux) => { [0, 4, 7, 12, 7, 12, 16, 19].forEach((k, i) => note(d, taux, i * 0.14, 523.25 * 2 ** (k / 12), i === 7 ? 0.8 : 0.3, 0.17, i > 5 ? CLOCHE : LAME)); }),
  };
  CT.RECETTES = RECETTES;
  const GAMME = [0, 2, 4, 7, 9, 12, 14, 16];
  let M = null, fait = null;
  const S = (CT.son = {
    muet: false,
    /* à appeler sur un vrai toucher */
    eveiller() {
      if (S.muet || !g.MOTEUR_SON) return;
      if (!M) M = g.MOTEUR_SON.page({ voix: 10, latence: 0.08 });
      M.allumer(true);
      if (!fait) fait = M.fabriquer(RECETTES).catch(() => {});
    },
    jouer(nom, p) { if (!S.muet && M) M.jouer(nom, Object.assign({ bus: 'pres' }, p)); },
    trouvaille(geste, rang) {
      S.jouer('ct-' + geste, { vitesse: 2 ** (GAMME[rang % GAMME.length] / 24), gain: 0.95 });
      S.jouer('ct-gagne', { vitesse: 2 ** (GAMME[rang % GAMME.length] / 24), gain: 0.55, delai: 0.22 });
    },
    couper(oui) { S.muet = !!oui; if (M) M.allumer(!S.muet); if (!S.muet) S.eveiller(); },
  });
})(typeof window !== 'undefined' ? window : globalThis);
