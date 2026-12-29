/* Profils · Arachnofolies : lit l'interface publique ARI (scène, mode, réglages). */
(function () {
  'use strict';
  const SCENES = [['epeire', 'L’épeire diadème', 'La toile classique'], ['argiope', 'L’argiope frelon', 'Elle signe d’un zigzag'], ['zygielle', 'La zygielle', 'Il manque une part à sa toile'], ['uloboride', 'L’uloboride', 'De la soie sans colle'], ['hyptiote', 'L’hyptiote', 'Une toile qui se détend d’un coup'], ['linyphie', 'La linyphie', 'Un hamac'], ['agelene', 'L’agélène', 'Un labyrinthe d’herbe'], ['atype', 'L’atype', 'Une chaussette dans la terre'], ['theridion', 'Le théridion', 'Dans un coin de la maison'], ['argyronete', 'L’argyronète', 'Elle vit sous l’eau'], ['bolas', 'L’araignée à bolas', 'Elle pêche à la ligne, de nuit'], ['deinopis', 'La deinopis', 'Très grands yeux'], ['songe', 'Le songe d’Iris', 'Des toiles impossibles']];
  PF.module('arachnofolies', {
    nom: 'Arachnofolies',
    decouvertes: SCENES.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les tisseuses', indice })).concat([
      { id: 'harpe', nom: 'La harpe de rosée', groupe: 'Écouter et lire', indice: 'Une toile se joue' },
      { id: 'ecoute', nom: 'L’oreille au moyeu', groupe: 'Écouter et lire', indice: 'Au centre, on sent tout' },
      { id: 'atlas', nom: 'L’atlas', groupe: 'Écouter et lire', indice: 'Les fiches' }
    ]),
    medailles: [
      { id: 'cache', nom: 'Courage à distance', texte: 'A demandé aux araignées de sortir du champ.', secret: true },
      { id: 'harpiste', nom: 'Harpiste du matin', texte: 'A joué sur la rosée sans rien casser.' },
      { id: 'ouragan', nom: 'Ce n’était qu’un courant d’air', texte: 'A poussé le vent au maximum sur une toile neuve.' },
      { id: 'tour', nom: 'Huit pattes dans la maison', texte: 'A rendu visite à toutes les tisseuses.', secret: true }
    ],
    suivre(S) {
      const vus = new Set();
      let harpe = 0;
      /* le bouton « Fiche » ouvre la feuille de la tisseuse : son titre est son nom, pas « fiche » */
      S.touche('#ar-dock button', (b) => { if (/Fiche/.test(b.textContent)) S.vu('atlas'); });
      S.chaque(900, () => {
        if (!window.ARI_PRET) return;
        /* ARI est une constante de script : elle n'est pas sur window */
        const A = typeof ARI !== 'undefined' ? ARI : null;
        if (!A) return;
        const feuille = document.querySelector('#ar-feuille.ouverte #ar-feuille-titre');
        if (feuille && /atlas|fiche/i.test(feuille.textContent)) S.vu('atlas');
        const accueil = document.querySelector('#ar-accueil');
        if (accueil && !accueil.classList.contains('ferme') && !accueil.classList.contains('ar-cache')) return;
        const s = A.scene;
        if (!s) return;
        S.vu(s.id); vus.add(s.id);
        if (A.mode === 'harpe') { S.vu('harpe'); if (++harpe >= 20) S.medaille('harpiste'); }
        if (A.mode === 'ecouter') S.vu('ecoute');
        const R = A.reglages;
        if (R.masquer) S.medaille('cache');
        if (R.vent >= 0.98) S.medaille('ouragan');
        if (S.compter('s-' + s.id, 0) === 0) S.compter('s-' + s.id);
        if (SCENES.every(([id]) => S.compter('s-' + id, 0) > 0)) S.medaille('tour');
      });
    }
  });
})();
