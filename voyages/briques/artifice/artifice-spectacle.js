/* Voyages — briques/artifice · le spectacle automatique, sans fin
   ARTIFICE_SPECTACLE.creer({ tirer(piece, o), sim, decor(), vue() }) → { maj(dt), chapitre(), recommencer(), final(), suivant(), TABLEAUX }
   Un cycle = ouverture, cinq tableaux tirés parmi huit (jamais deux fois le même ordre), deux respirations,
   le bouquet final en quatre vagues, puis un silence où la fumée dérive ; le cycle suivant est un autre programme.
   Chaque « cue » est [t (s), identifiant d'une pièce du magasin, placement] ; le placement est celui du modèle
   de pièce : { u (−1 à 1 sur la largeur visible), couleurs: [noms], calibre, hauteur, poste: 'ciel'|'barque'|'barge' }.
   C'est exactement la forme qu'écrira le compositeur (phase B). */
(function () {
  'use strict';
  const rnd = Math.random, ra = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0];
  const VIVES = ['rouge', 'vert', 'bleu', 'violet', 'orange', 'turquoise', 'pourpre', 'citron', 'rose'];
  const PAIRES = [['rouge', 'vert'], ['bleu', 'citron'], ['violet', 'or'], ['turquoise', 'rouge'], ['pourpre', 'argent'], ['orange', 'bleu'], ['rose', 'turquoise'], ['vert', 'argent']];
  const Z = () => ra(530, 630);
  const cs = (a, b) => (b ? [a, b] : [a]);

  // chaque tableau renvoie { nom, duree, cues: [[t, id, placement], …] }
  const T = {
    ouverture() {
      const c = [];
      c.push([0, 'marron', { u: -0.35 }], [0.7, 'marron', { u: 0.35 }]);
      c.push([2.2, 'eventail-cometes', { u: -0.6, poste: 'barge' }], [2.6, 'eventail-cometes', { u: 0.6, poste: 'barge' }]);
      c.push([4.5, 'fontaine', { u: 0 }]);
      c.push([7.5, 'brocart', { u: -0.45 }], [7.7, 'brocart', { u: 0.45 }]);
      c.push([11.5, 'kamuro', { u: 0, calibre: 150 }]);
      c.push([16, 'pivoine-pistil', { u: -0.6 }], [16.4, 'pivoine-pistil', { u: 0.6 }]);
      c.push([19, 'chrysantheme', { u: 0, calibre: 125 }]);
      return { nom: 'Ouverture', duree: 24, cues: c };
    },
    dialogue() {
      const c = []; const [a, b] = pick(PAIRES); let t = 0;
      for (let i = 0; i < 10; i++) {
        const g = i % 2 ? 1 : -1, id = pick(['pivoine', 'pivoine', 'pivoine-pistil', 'chrysantheme-couleur', 'dahlia']);
        c.push([t, id, { u: g * ra(0.35, 0.7), calibre: pick([75, 100, 100, 125]), couleurs: i % 2 ? cs(a, b) : cs(b, a) }]);
        t += i < 6 ? 1.7 : 1.1;
      }
      c.push([t + 0.6, 'double-anneau', { u: 0, calibre: 125, couleurs: cs(a, b) }]);
      c.push([t + 2.8, 'changeante', { u: -0.4, couleurs: cs(a, b) }], [t + 3.0, 'changeante', { u: 0.4, couleurs: cs(b, a) }]);
      return { nom: 'Dialogue', duree: t + 7, cues: c };
    },
    jardin() {
      const c = [];
      c.push([0, 'fontaine', { u: -0.6 }], [0.3, 'fontaine', { u: 0.6 }], [0.6, 'fontaine-argent', { u: 0 }]);
      c.push([2.5, 'saule', { u: -0.4 }], [6, 'saule', { u: 0.4, calibre: 150 }]);
      c.push([10, 'queue-cheval', { u: -0.65 }], [10.6, 'queue-cheval', { u: 0.65 }]);
      c.push([13.5, 'palmier', { u: 0 }]);
      c.push([17.5, 'kamuro', { u: -0.3 }], [18.5, 'kamuro-argent', { u: 0.3, calibre: 150 }]);
      c.push([23, 'pluie-or', { u: 0, calibre: 150 }]);
      return { nom: 'Les jardins d’or', duree: 30, cues: c };
    },
    geometrie() {
      const c = []; let t = 0;
      const figs = ['anneau', 'saturne', 'coeur', 'etoile', 'smiley', 'double-anneau', 'papillon', 'trefle', 'coeur', 'saturne'];
      for (let i = 0; i < figs.length; i++) {
        c.push([t, figs[i], { u: (i % 3 - 1) * 0.55 + ra(-0.1, 0.1), calibre: pick([100, 125]), couleurs: [pick(VIVES), pick(VIVES)] }]);
        if (i % 2) c.push([t + 0.5, 'pivoine', { u: -(i % 3 - 1) * 0.5, calibre: 75 }]);
        t += ra(2.2, 3);
      }
      c.push([t + 0.5, 'anneau', { u: -0.45 }], [t + 0.5, 'anneau', { u: 0.45 }], [t + 1.1, 'coeur-double', { u: 0, calibre: 150 }]);
      return { nom: 'Géométries célestes', duree: t + 6, cues: c };
    },
    couleurs() {
      const c = []; let t = 0;
      for (let i = 0; i < 9; i++) {
        const id = pick(['changeante', 'dahlia', 'chrysantheme-couleur', 'paillettes', 'pivoine-pistil', 'multi', 'multi-petales', 'pivoine-arcenciel', 'double-changement']);
        c.push([t, id, { u: ra(-0.7, 0.7), couleurs: [pick(VIVES), pick(VIVES), pick(VIVES)] }]);
        t += ra(1.6, 2.6);
      }
      c.push([t, 'chrysantheme-couleur', { u: -0.5, couleurs: ['rouge'] }], [t + 0.25, 'chrysantheme-argent', { u: 0, calibre: 150 }], [t + 0.5, 'chrysantheme-couleur', { u: 0.5, couleurs: ['bleu'] }]);
      return { nom: 'Nuit de couleurs', duree: t + 6, cues: c };
    },
    crepitements() {
      const c = [];
      c.push([0, 'crepitant', { u: 0 }], [3, 'strobe', { u: -0.5 }], [3.4, 'strobe-couleur', { u: 0.5, couleurs: ['vert'] }]);
      c.push([6.5, 'crossette', { u: -0.35 }], [7.2, 'crossette-couleur', { u: 0.35 }]);
      c.push([10, 'poissons', { u: 0 }], [12, 'abeilles', { u: -0.5 }], [12.4, 'abeilles', { u: 0.5 }]);
      c.push([15, 'batterie', { u: 0, poste: 'barge' }], [16, 'sifflante', { u: -0.6 }], [16.6, 'sifflante', { u: 0.6 }]);
      c.push([20.5, 'bombettes-crepitantes', { u: -0.4 }], [20.8, 'crepitant', { u: 0.4 }]);
      return { nom: 'Crépitements', duree: 26, cues: c };
    },
    departs() {
      const c = [];
      c.push([0, 'chandelle', { u: -0.6 }], [2.2, 'chandelle', { u: 0.6 }]);
      c.push([5.5, 'eventail', { u: 0 }], [7.5, 'fusee-sifflante', { u: -0.3 }], [8.1, 'fusee-sifflante', { u: 0.3 }]);
      c.push([10.5, 'comete-argent', { u: -0.7 }], [10.8, 'comete-argent', { u: 0.7 }], [11.2, 'comete-eclat', { u: 0 }]);
      c.push([14, 'bouquet', { u: 0 }]);
      c.push([18.5, 'chandelle-bombettes', { u: -0.3 }], [18.5, 'chandelle-bombettes', { u: 0.3 }], [20, 'mine', { u: 0 }]);
      return { nom: 'Rivière d’étoiles', duree: 26, cues: c };
    },
    batteries() {
      const c = [];
      c.push([0, 'batterie-z', { u: -0.5 }], [0.4, 'batterie-z', { u: 0.5 }]);
      c.push([6, 'batterie-w', { u: 0 }]);
      c.push([10.5, 'batterie-saule', { u: -0.4 }], [11, 'batterie-kamuro', { u: 0.4 }]);
      c.push([17, 'salve-eventail', { u: 0 }], [19, 'compact-final', { u: 0 }]);
      return { nom: 'Les batteries', duree: 28, cues: c };
    },
    respiration() {
      const id = pick(['saule', 'kamuro', 'pluie-or', 'saule-pointes', 'kamuro-argent']);
      return { nom: 'Respiration', duree: 13, cues: [[0.5, id, { u: ra(-0.15, 0.15), calibre: 200, couleurs: [pick(VIVES)] }]] };
    },
    eau() {
      const c = [];
      c.push([0, 'bengale', { u: -0.6, couleurs: ['rouge'] }], [0.4, 'bengale', { u: 0.6, couleurs: ['vert'] }]);
      c.push([1.5, 'cascade-facade', {}]);
      c.push([4, 'demi-bombe', { u: -0.4, couleurs: ['turquoise'] }], [5.5, 'demi-bombe', { u: 0.4, couleurs: ['or'] }], [8, 'demi-bombe', { u: 0, couleurs: ['rouge'] }]);
      c.push([10, 'mine', { u: -0.6 }], [10.4, 'mine-comete', { u: 0.6 }], [12.5, 'saule', { u: 0 }]);
      return { nom: 'Embrasement de l’eau', duree: 22, cues: c };
    },
    sol() {
      const c = [];
      c.push([0, 'lance-coeur', { u: 0, couleurs: ['rouge'] }]);
      c.push([1, 'soleil', { u: -0.5 }], [1.4, 'soleil-couleur', { u: 0.5 }]);
      c.push([4, 'rideau', { u: 0 }], [6, 'volcan', { u: -0.3 }], [6.3, 'volcan', { u: 0.3 }]);
      c.push([10, 'mine-crepitante', { u: 0 }], [12, 'saule-pointes', { u: 0 }]);
      return { nom: 'Les feux de l’eau', duree: 22, cues: c };
    },
    final() {
      const c = []; let t = 0;
      for (let i = 0; i < 16; i++) { c.push([t, pick(['pivoine', 'chrysantheme', 'pivoine-pistil', 'changeante', 'dahlia', 'multi-petales']), { u: ra(-0.8, 0.8), calibre: pick([75, 100, 125]), couleurs: [pick(VIVES), pick(VIVES)] }]); t += Math.max(0.3, 0.85 - i * 0.04); }
      c.push([t, 'batterie', { u: -0.55 }], [t + 0.3, 'batterie', { u: 0.55 }], [t + 1, 'bouquet', { u: 0 }]);
      for (let i = 0; i < 18; i++) { const g = i % 2 ? 1 : -1; c.push([t + 1.5 + i * 0.35, pick(['pivoine', 'crepitant', 'chrysantheme', 'paillettes']), { u: g * ra(0.2, 0.8), calibre: pick([100, 125]), couleurs: [pick(VIVES)] }]); }
      t += 8.5;
      c.push([t, 'cascade-facade', {}], [t + 0.2, 'eventail-cometes', { u: -0.6, poste: 'barge' }], [t + 0.4, 'eventail-cometes', { u: 0.6, poste: 'barge' }]);
      t += 2.5;
      for (let i = 0; i < 7; i++) c.push([t + i * 0.22, 'kamuro', { u: -0.84 + i * 0.28, calibre: 100 }]);
      for (let i = 0; i < 6; i++) c.push([t + 2 + i * 0.38, 'crossette', { u: ra(-0.7, 0.7), couleurs: ['or', 'argent'] }]);
      for (let i = 0; i < 8; i++) c.push([t + 4.5 + i * 0.28, 'marron', { u: ra(-0.8, 0.8) }]);
      t += 8.5;
      c.push([t, 'kamuro', { u: 0, calibre: 200 }], [t + 0.15, 'brocart', { u: -0.55, calibre: 125 }], [t + 0.3, 'brocart', { u: 0.55, calibre: 125 }]);
      c.push([t + 1.8, 'marron', { u: -0.3, calibre: 125 }], [t + 2.05, 'marron', { u: 0.3, calibre: 125 }], [t + 2.3, 'marron-titane', { u: 0, calibre: 150 }]);
      return { nom: 'Bouquet final', duree: t + 9, cues: c, final: true };
    },
    silence() { return { nom: 'Silence', duree: 9, cues: [] }; },
  };

  function creer(M) {
    let file = [], tT = 0, cour = null, prog = [], idx = 0, cycle = 0, dernierOrdre = '';
    function composer() {
      const pool = ['dialogue', 'jardin', 'geometrie', 'couleurs', 'crepitements', 'departs', 'batteries', 'eau', 'sol'];
      let ordre;
      for (let k = 0; k < 8; k++) {
        const p = pool.slice().sort(() => rnd() - 0.5);
        ordre = p.slice(0, 5);
        if (ordre.join() !== dernierOrdre) break;
      }
      dernierOrdre = ordre.join();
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
    return {
      maj(dt) {
        tT += dt;
        while (file.length && file[0][0] <= tT) {
          const [, id, o] = file.shift();
          const q = Object.assign({}, o);
          if (q.z == null && (!q.poste || q.poste === 'ciel')) q.z = Z();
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
  }
  // un cycle entier mis à plat, pour le compositeur : { sections: [{ nom, cle, debut, fin }], cues: [[t, id, placement]] }
  // (mêmes tableaux, même ordre tiré au hasard ; la profondeur des éclats est fixée ici pour être gardée)
  function programme() {
    const pool = ['dialogue', 'jardin', 'geometrie', 'couleurs', 'crepitements', 'departs', 'batteries', 'eau', 'sol'].sort(() => rnd() - 0.5);
    const ordre = ['ouverture'].concat(pool.slice(0, 2), ['respiration'], pool.slice(2, 5), ['respiration', 'final']);
    const sections = [], cues = []; let t = 0;
    for (const cle of ordre) {
      const tab = T[cle]();
      sections.push({ nom: tab.nom, cle, debut: t, fin: t + tab.duree });
      for (const [tc, id, o] of tab.cues) {
        const q = Object.assign({}, o);
        if (q.z == null && (!q.poste || q.poste === 'ciel')) q.z = Math.round(Z());
        if (q.u != null) q.u = Math.max(-0.95, Math.min(0.95, +q.u.toFixed(3)));
        cues.push([+(t + tc).toFixed(2), id, q]);
      }
      t += tab.duree;
    }
    return { sections, cues, duree: t };
  }
  window.ARTIFICE_SPECTACLE = { creer, programme, TABLEAUX: T };
})();
