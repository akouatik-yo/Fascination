/* Profils · Les lucioles : lit la page (lieu, boutons) et LU. */
(function () {
  'use strict';
  PF.module('lucioles', {
    nom: 'Les lucioles',
    decouvertes: [
      { id: 'vallee', nom: 'La vallée', groupe: 'Les nuits', indice: 'La première nuit' },
      { id: 'arbre', nom: 'L’arbre-phare', groupe: 'Les nuits', indice: 'Au bord de l’eau' },
      { id: 'chemin', nom: 'Le chemin', groupe: 'Les nuits', indice: 'Une lueur dans l’herbe' },
      { id: 'haie', nom: 'Derrière la haie', groupe: 'Gestes', indice: 'Écarte les feuilles' },
      { id: 'choeur', nom: 'Tous ensemble', groupe: 'Patience', indice: 'Reste un moment près de l’arbre' },
      { id: 'loin', nom: 'Les lueurs au loin', groupe: 'Patience', indice: 'Reste sur le chemin' },
      { id: 'lanterne', nom: 'La lanterne', groupe: 'Gestes', indice: 'Au bout du chemin' },
      { id: 'village', nom: 'La nuit noire', groupe: 'Gestes', indice: 'Le village brille trop' },
      { id: 'pose', nom: 'Une longue pose', groupe: 'Gestes', indice: 'Attraper les traits de lumière' }
    ],
    medailles: [
      { id: 'maire', nom: 'Arrêté municipal', texte: 'A éteint tout le village. Personne ne s’est plaint.' },
      { id: 'rallume', nom: 'J’ai peur du noir', texte: 'A tout éteint, puis rallumé une fenêtre.', secret: true },
      { id: 'allumeur', nom: 'Concurrence déloyale', texte: 'A allumé une lanterne au milieu des vers luisants.', secret: true }
    ],
    suivre(S) {
      const LU = window.LU;
      if (!LU) return;
      let avant = '', depuis = 0, noir = false;
      if (LU.sons && LU.sons.lanterne) S.espionner(LU.sons, 'lanterne', () => { S.vu('lanterne'); S.medaille('allumeur'); });
      S.chaque(1000, () => {
        const B = LU.banc;
        if (!B) return;
        const lieu = B.lieu;
        depuis = lieu === avant ? depuis + 1 : 0; avant = lieu;
        if (lieu === 'vallee' ? B.ouv >= 10 : depuis >= 3) S.vu(lieu);
        if (lieu === 'vallee' && B.V && B.V.ouverte) S.vu('haie');
        if (lieu === 'arbre' && depuis >= 20) S.vu('choeur');
        if (lieu === 'chemin' && B.C && B.C.recul >= 1) S.vu('loin');
        if (B.photo) S.vu('pose');
        const L = LU.village && LU.village.L;
        if (L) {
          const eteint = L.every((l) => !l.on);
          if (eteint) { S.vu('village'); S.medaille('maire'); noir = true; }
          else if (noir) { S.medaille('rallume'); noir = false; }
        }
      });
    }
  });
})();
