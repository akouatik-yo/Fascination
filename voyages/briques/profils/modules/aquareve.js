/* Profils · Aquarêve : lit la feuille (variables de script, lues par leur nom). */
(function () {
  'use strict';
  const PRINTEMPS = ['isle', 'martin', 'wood', 'heron'], ETUDES = ['blue', 'leaves', 'finger'];
  const image = () => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#f3ecdd"/><circle cx="24" cy="28" r="15" fill="#2f6f9f" opacity=".6"/><circle cx="40" cy="36" r="15" fill="#d9a441" opacity=".6"/></svg>');
  PF.module('aquareve', {
    nom: 'Aquarêve',
    decouvertes: [
      { id: 'libre', nom: 'Ta première tache', groupe: 'Peindre', indice: 'Une feuille vierge t’attend' },
      { id: 'tableau', nom: 'Un tableau fini', groupe: 'Regarder', indice: 'Laisse le peintre aller au bout' },
      { id: 'etude', nom: 'Une étude', groupe: 'Regarder', indice: 'Apprendre un geste' },
      { id: 'motif', nom: 'D’après nature', groupe: 'Regarder', indice: 'Le peintre a un modèle' },
      { id: 'prisme', nom: 'Le prisme', groupe: 'Regarder', indice: 'La peinture devient lumière' },
      { id: 'sel', nom: 'Le sel', groupe: 'Les outils', indice: 'Des fleurs qui ne se plantent pas' },
      { id: 'vaporisateur', nom: 'La petite pluie', groupe: 'Les outils', indice: 'De l’eau en gouttes fines' },
      { id: 'gomme', nom: 'La réserve', groupe: 'Les outils', indice: 'Garder du blanc' },
      { id: 'eponge', nom: 'L’éponge', groupe: 'Les outils', indice: 'Reprendre la couleur' },
      { id: 'pente', nom: 'La feuille penche', groupe: 'Les outils', indice: 'L’eau suit la pente' },
      { id: 'chutes', nom: 'Les chutes de papier', groupe: 'Curiosités', indice: 'Ne rien jeter' },
      { id: 'comparer', nom: 'Deux versions', groupe: 'Curiosités', indice: 'Garde une feuille humide, puis compare' }
    ],
    medailles: [
      { id: 'sel', nom: 'Trop salé', texte: 'A assaisonné un paysage.' },
      { id: 'gris', nom: 'Gris souris', texte: 'A mélangé tant de couleurs qu’il n’en reste qu’une.', secret: true },
      { id: 'deluge', nom: 'Aquarelle sans aquarelle', texte: 'A vaporisé de l’eau claire avec beaucoup de conviction.' },
      { id: 'patience', nom: 'Sage comme une image', texte: 'A regardé sécher la peinture jusqu’au bout.', secret: true }
    ],
    suivre(S) {
      const OUTILS = { salt: 'sel', spray: 'vaporisateur', gum: 'gomme', sponge: 'eponge' };
      let sel = 0, pluie = 0, touche = 0;
      /* rouvrir un tableau gardé : « Mon tableau », avec ce programme chargé */
      if (S.demande) {
        const nom = String(S.demande).slice(String(S.demande).indexOf(':p:') + 3);
        const stop = S.chaque(900, () => {
          if (typeof seanceOuvrir !== 'function' || typeof engine === 'undefined' || !engine) return;
          stop();
          try { document.querySelector('#c-cover').classList.add('closed'); seanceOuvrir(); if (seance.comp) seance.comp.charger(nom); } catch (e) { /* la feuille reste comme elle est */ }
          S.fini();
        });
      }
      /* l'outil ne compte que si l'on a posé le doigt sur la feuille avec lui */
      document.addEventListener('pointerdown', (e) => {
        if (!e.target || e.target.tagName !== 'CANVAS' || typeof state === 'undefined' || !state.opened) return;
        touche++;
        const id = OUTILS[state.tool];
        if (id) { S.vu(id); if (id === 'sel' && ++sel >= 5) S.medaille('sel'); if (id === 'vaporisateur' && ++pluie >= 5) S.medaille('deluge'); }
        if (CARNET.active === null && !Psy.active) S.vu('libre');
      }, true);
      S.chaque(1200, () => {
        if (typeof state === 'undefined') return;
        const id = CARNET.active, e = state.study;
        const fini = !!(id && e && e.progress && e.progress() >= 0.99);
        if (fini && PRINTEMPS.concat(['river', 'rain', 'unplanned', 'sky']).includes(id)) S.vu('tableau');
        if (fini && id && !id.startsWith('motif') && !ETUDES.includes(id)) S.vu('tableau');
        if (fini && ETUDES.includes(id)) S.vu('etude');
        if (fini && id.startsWith('motif')) { S.vu('motif'); }
        if (fini && state.drying) S.medaille('patience');
        if (Psy.active) S.vu('prisme');
        if (touche && (Math.abs(state.userTiltX) > 0.1 || Math.abs(state.userTiltY) > 0.1)) S.vu('pente');
        const c = document.querySelector('#chutes-bg');
        if (c && !c.classList.contains('hidden')) S.vu('chutes');
        if (CARNET.compare.active) S.vu('comparer');
        if (state.wells.some((w) => w.v.filter((x) => x > 0.04).length >= 5)) S.medaille('gris');
      });
    },
    async creations(lire) {
      const cle = 'voyages-aquareve-tableau';
      return [].concat(lire(cle + ':liste') || []).map((nom) => ({ cle: cle + ':p:' + nom, nom, genre: 'objet', vignette: image(), date: null }));
    }
  });
})();
