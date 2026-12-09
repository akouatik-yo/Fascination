/* Voyages — briques/artifice · le spectacle automatique, sans fin
   ARTIFICE_SPECTACLE.creer({ tirer(id, o), sim, decor(), vue() }) → { maj(dt), chapitre(), recommencer(), final(), programme() }
   Un cycle = ouverture, quatre à six tableaux tirés au hasard (jamais deux fois le même ordre), des
   respirations, le bouquet final en quatre vagues, puis un silence où la fumée dérive ; le cycle suivant
   est un autre programme. Les positions sont données en fraction de la demi-largeur visible (u ∈ [−1, 1]),
   les altitudes en mètres (le moteur les agrandit un peu en portrait).
   Rythme repris des partitions des archives (dialogue gauche/droite, géométries, jardins d'or, final
   qui éclaire l'eau, silence) ; l'écriture en tableaux tirés est propre à cette brique. */
(function () {
  'use strict';
  const rnd = Math.random, ra = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0];
  const VIVES = ['rouge', 'vert', 'bleu', 'violet', 'orange', 'turquoise', 'pourpre', 'citron', 'rose'];
  const PAIRES = [['rouge', 'vert'], ['bleu', 'citron'], ['violet', 'or'], ['turquoise', 'rouge'], ['pourpre', 'argent'], ['orange', 'bleu'], ['rose', 'turquoise'], ['vert', 'argent']];
  const Z = () => ra(360, 470);

  // chaque tableau renvoie { nom, duree, cues: [[t, id, o], …] }
  const T = {
    ouverture() {
      const c = [];
      c.push([0, 'marron', { u: -0.35, h: 170 }], [0.7, 'marron', { u: 0.35, h: 175 }]);
      c.push([2.2, 'eventail', { u: -0.7 }], [2.6, 'eventail', { u: 0.7 }]);
      c.push([5.5, 'comete', { u: 0 }]);
      c.push([8, 'brocart', { u: -0.45, h: 150 }], [8.2, 'brocart', { u: 0.45, h: 150 }]);
      c.push([12, 'kamuro', { u: 0, h: 175, echelle: 1.25 }]);
      c.push([16.5, 'pivoine-pistil', { u: -0.6, h: 140 }], [16.9, 'pivoine-pistil', { u: 0.6, h: 140 }]);
      c.push([19, 'chrysantheme', { u: 0, h: 160, c: 'or' }]);
      return { nom: 'Ouverture', duree: 24, cues: c };
    },
    dialogue() {
      const c = []; const [a, b] = pick(PAIRES); let t = 0;
      for (let i = 0; i < 10; i++) {
        const g = i % 2 ? 1 : -1, id = pick(['pivoine', 'pivoine', 'pivoine-pistil', 'chrysantheme', 'dahlia']);
        c.push([t, id, { u: g * ra(0.35, 0.7), h: ra(125, 165), c: i % 2 ? a : b, c2: i % 2 ? b : a }]);
        t += i < 6 ? 1.7 : 1.1;
      }
      c.push([t + 0.6, 'double-anneau', { u: 0, h: 170, c: a, c2: b }]);
      c.push([t + 2.8, 'changeante', { u: -0.4, h: 150, c: a, c2: b }], [t + 3.0, 'changeante', { u: 0.4, h: 150, c: b, c2: a }]);
      return { nom: 'Dialogue', duree: t + 7, cues: c };
    },
    jardin() {
      const c = [];
      c.push([0, 'fontaine', { u: -0.6 }], [0.3, 'fontaine', { u: 0.6 }], [0.6, 'fontaine', { u: 0, c: 'argent' }]);
      c.push([2.5, 'saule', { u: -0.4, h: 165 }], [6, 'saule', { u: 0.4, h: 170 }]);
      c.push([10, 'queue-cheval', { u: -0.65, h: 150 }], [10.6, 'queue-cheval', { u: 0.65, h: 150 }]);
      c.push([13.5, 'palmier', { u: 0, h: 150 }]);
      c.push([17.5, 'kamuro', { u: -0.3, h: 175 }], [18.5, 'kamuro', { u: 0.3, h: 180 }]);
      c.push([23, 'pluie-or', { u: 0, h: 185, echelle: 1.2 }]);
      return { nom: 'Les jardins d’or', duree: 30, cues: c };
    },
    geometrie() {
      const c = []; let t = 0;
      const figs = ['anneau', 'saturne', 'coeur', 'etoile', 'double-anneau', 'anneau', 'coeur', 'saturne'];
      for (let i = 0; i < figs.length; i++) {
        c.push([t, figs[i], { u: (i % 3 - 1) * 0.55 + ra(-0.1, 0.1), h: ra(135, 175) }]);
        if (i % 2) c.push([t + 0.5, 'pivoine', { u: -(i % 3 - 1) * 0.5, h: ra(110, 130), echelle: 0.7 }]);
        t += ra(2.2, 3);
      }
      c.push([t + 0.5, 'anneau', { u: -0.45, h: 160 }], [t + 0.5, 'anneau', { u: 0.45, h: 160 }], [t + 1.1, 'coeur', { u: 0, h: 175, echelle: 1.2 }]);
      return { nom: 'Géométries célestes', duree: t + 6, cues: c };
    },
    couleurs() {
      const c = []; let t = 0;
      for (let i = 0; i < 9; i++) {
        const id = pick(['changeante', 'dahlia', 'chrysantheme', 'paillettes', 'pivoine-pistil', 'multi']);
        c.push([t, id, { u: ra(-0.7, 0.7), h: ra(130, 175), c: pick(VIVES), c2: pick(VIVES) }]);
        t += ra(1.6, 2.6);
      }
      c.push([t, 'chrysantheme', { u: -0.5, h: 160, c: 'rouge' }], [t + 0.25, 'chrysantheme', { u: 0, h: 175, c: 'argent' }], [t + 0.5, 'chrysantheme', { u: 0.5, h: 160, c: 'bleu' }]);
      return { nom: 'Nuit de couleurs', duree: t + 6, cues: c };
    },
    crepitements() {
      const c = [];
      c.push([0, 'crepitant', { u: 0, h: 160 }], [3, 'strobe', { u: -0.5, h: 150 }], [3.4, 'strobe', { u: 0.5, h: 150 }]);
      c.push([6.5, 'crossette', { u: -0.35, h: 150 }], [7.2, 'crossette', { u: 0.35, h: 155 }]);
      c.push([10, 'poissons', { u: 0, h: 150 }], [12, 'abeilles', { u: -0.5, h: 130 }], [12.4, 'abeilles', { u: 0.5, h: 130 }]);
      c.push([15, 'batterie', { u: 0 }], [16, 'sifflante', { u: -0.6, h: 150 }], [16.6, 'sifflante', { u: 0.6, h: 150 }]);
      c.push([20.5, 'crepitant', { u: -0.4, h: 170 }], [20.8, 'crepitant', { u: 0.4, h: 170 }]);
      return { nom: 'Crépitements', duree: 26, cues: c };
    },
    departs() {
      const c = [];
      c.push([0, 'chandelle', { u: -0.6 }], [2.2, 'chandelle', { u: 0.6 }]);
      c.push([5.5, 'eventail', { u: 0 }], [7.5, 'sifflante', { u: -0.3, h: 140 }], [8.1, 'sifflante', { u: 0.3, h: 140 }]);
      c.push([10.5, 'comete', { u: -0.7, c: 'argent' }], [10.8, 'comete', { u: 0.7, c: 'argent' }], [11.2, 'comete', { u: 0 }]);
      c.push([14, 'bouquet', { u: 0, h: 160 }]);
      c.push([18.5, 'chandelle', { u: -0.3 }], [18.5, 'chandelle', { u: 0.3 }], [20, 'mine', { u: 0 }]);
      return { nom: 'Rivière d’étoiles', duree: 26, cues: c };
    },
    respiration() {
      const id = pick(['saule', 'kamuro', 'pluie-or']);
      return { nom: 'Respiration', duree: 13, cues: [[0.5, id, { u: ra(-0.15, 0.15), h: 185, echelle: 1.45 }]] };
    },
    eau() {
      const c = [];
      c.push([0, 'bengale', { u: -0.6, c: 'rouge' }], [0.4, 'bengale', { u: 0.6, c: 'vert' }]);
      c.push([1.5, 'cascade', {}]);
      c.push([4, 'demi-bombe', { u: -0.4, c: 'turquoise' }], [5.5, 'demi-bombe', { u: 0.4, c: 'or' }], [8, 'demi-bombe', { u: 0, c: 'rouge' }]);
      c.push([10, 'mine', { u: -0.6 }], [10.4, 'mine', { u: 0.6 }], [12.5, 'saule', { u: 0, h: 160 }]);
      return { nom: 'Embrasement de l’eau', duree: 20, cues: c };
    },
    remparts() {
      const c = [];
      c.push([0, 'bengale', { u: -0.5, c: 'rouge' }], [0.2, 'bengale', { u: 0.5, c: 'rouge' }], [0.4, 'bengale', { u: 0, c: 'rose' }]);
      c.push([1.5, 'cascade', {}]);
      c.push([3, 'fontaine', { u: -0.7 }], [3.3, 'fontaine', { u: 0.7 }], [5, 'volcan', { u: -0.3 }], [5.3, 'volcan', { u: 0.3 }]);
      c.push([8, 'soleil', { u: -0.55 }], [8.5, 'soleil', { u: 0.55 }], [12, 'mine', { u: 0 }], [13.5, 'saule', { u: 0, h: 170 }]);
      return { nom: 'Embrasement des remparts', duree: 22, cues: c };
    },
    final() {
      const c = []; let t = 0;
      // 1. l'accélération
      for (let i = 0; i < 16; i++) { c.push([t, pick(['pivoine', 'chrysantheme', 'pivoine-pistil', 'changeante', 'dahlia']), { u: ra(-0.8, 0.8), h: ra(120, 175), c: pick(VIVES), c2: pick(VIVES) }]); t += Math.max(0.3, 0.85 - i * 0.04); }
      // 2. les batteries, le bouquet, les paires
      c.push([t, 'batterie', { u: -0.55 }], [t + 0.3, 'batterie', { u: 0.55 }], [t + 1, 'bouquet', { u: 0, h: 150 }]);
      for (let i = 0; i < 18; i++) { const g = i % 2 ? 1 : -1, cl = pick(VIVES); c.push([t + 1.5 + i * 0.35, pick(['pivoine', 'crepitant', 'chrysantheme', 'paillettes']), { u: g * ra(0.2, 0.8), h: ra(130, 180), c: cl }]); }
      t += 8.5;
      c.push([t, 'cascade', {}], [t + 0.2, 'eventail', { u: -0.6 }], [t + 0.4, 'eventail', { u: 0.6 }]);
      // 3. le rideau de kamuros et les marrons
      t += 2.5;
      for (let i = 0; i < 7; i++) c.push([t + i * 0.22, 'kamuro', { u: -0.84 + i * 0.28, h: 160 + 15 * Math.sin(i * 0.9), echelle: 0.8 }]);
      for (let i = 0; i < 6; i++) c.push([t + 2 + i * 0.38, 'crossette', { u: ra(-0.7, 0.7), h: ra(150, 185), c: 'or', c2: 'argent' }]);
      for (let i = 0; i < 8; i++) c.push([t + 4.5 + i * 0.28, 'marron', { u: ra(-0.8, 0.8), h: ra(150, 200) }]);
      // 4. le dôme final
      t += 8.5;
      c.push([t, 'kamuro', { u: 0, h: 190, echelle: 1.45 }], [t + 0.15, 'brocart', { u: -0.55, h: 170, echelle: 1.1 }], [t + 0.3, 'brocart', { u: 0.55, h: 170, echelle: 1.1 }]);
      c.push([t + 1.8, 'marron', { u: -0.3, h: 200 }], [t + 2.05, 'marron', { u: 0.3, h: 200 }], [t + 2.3, 'marron', { u: 0, h: 215 }]);
      return { nom: 'Bouquet final', duree: t + 9, cues: c, final: true };
    },
    silence() { return { nom: 'Silence', duree: 9, cues: [] }; },
  };

  function creer(M) {
    let file = [], tT = 0, cour = null, prog = [], idx = 0, cycle = 0, dernierOrdre = '';
    function composer() {
      const lac = M.decor() === 'lac';
      const pool = ['dialogue', 'jardin', 'geometrie', 'couleurs', 'crepitements', 'departs', lac ? 'eau' : 'remparts'];
      let ordre;
      for (let k = 0; k < 8; k++) {
        const p = pool.slice().sort(() => rnd() - 0.5);
        ordre = p.slice(0, 5);
        if (ordre.join() !== dernierOrdre) break;
      }
      dernierOrdre = ordre.join();
      // une respiration au milieu, l'autre avant le final
      ordre.splice(2, 0, 'respiration');
      prog = ['ouverture'].concat(ordre, ['respiration', 'final', 'silence']);
      idx = 0; cycle++;
    }
    function lancerTableau() {
      if (idx >= prog.length) composer();
      const nom = prog[idx++];
      cour = T[nom](); cour.cle = nom; tT = 0;
      file = cour.cues.slice().sort((a, b) => a[0] - b[0]);
    }
    composer(); lancerTableau();
    const api = {
      maj(dt) {
        tT += dt;
        while (file.length && file[0][0] <= tT) {
          const [, id, o] = file.shift();
          const q = Object.assign({}, o);
          if (q.z == null) q.z = Z();
          if (q.u != null) q.u = Math.max(-0.95, Math.min(0.95, q.u));
          M.tirer(id, q);
        }
        if (tT >= cour.duree) lancerTableau();
      },
      chapitre: () => ({ nom: cour.nom, cle: cour.cle, t: tT, duree: cour.duree, cycle, prog: prog.slice(), idx }),
      recommencer() { composer(); lancerTableau(); },
      final() { prog = ['final', 'silence']; idx = 0; lancerTableau(); },
      suivant() { lancerTableau(); },
      TABLEAUX: T,
    };
    return api;
  }
  window.ARTIFICE_SPECTACLE = { creer };
})();
