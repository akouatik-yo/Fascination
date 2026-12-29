/* Profils · la lampe à lave (lit les réglages du moteur, __lave) */
(function () {
  'use strict';
  PF.module('lave', {
    nom: 'La lampe à lave',
    decouvertes: [
      { id: 'lampe', nom: 'La lampe de 1973', groupe: 'Les scènes', indice: 'Elle chauffe doucement' },
      { id: 'nappe', nom: 'La nappe', groupe: 'Les scènes', indice: 'La cire sans sa bouteille' },
      { id: 'boule', nom: 'La boule', groupe: 'Les scènes', indice: 'Un cœur chaud au milieu' },
      { id: 'psyche', nom: 'Psyché', groupe: 'Les scènes', indice: 'Ça tourne, ça se mélange' },
      { id: 'remuer', nom: 'Un doigt dans la cire', groupe: 'Gestes', indice: 'Remue, elle suit' },
      { id: 'chauffer', nom: 'Un petit coup de chaud', groupe: 'Gestes', indice: 'Choisis « chauffer » et touche' },
      { id: 'refroidir', nom: 'Un courant d’air', groupe: 'Gestes', indice: 'Ce qui refroidit retombe' },
      { id: 'lire', nom: 'Prendre la température', groupe: 'Gestes', indice: 'Le doigt qui ne fait que regarder' },
      { id: 'chaleur', nom: 'Voir la chaleur', groupe: 'Gestes', indice: 'Dans les réglages, une autre façon de voir' },
      { id: 'noir', nom: 'Ampoule éteinte', groupe: 'Patience', indice: 'Et si on éteignait ?' },
      { id: 'gros', nom: 'Le nez sur le verre', groupe: 'Patience', indice: 'Change de cadrage' }
    ],
    medailles: [
      { id: 'frileux', nom: 'Bouillotte inversée', texte: 'A refroidi une lampe à lave. Exprès.' },
      { id: 'veilleur', nom: 'Veilleur de nuit', texte: 'A regardé monter la cire pendant dix minutes. Elle montait toujours.', secret: true },
      { id: 'panne', nom: 'Plus de courant', texte: 'A éteint la lampe puis l’a rallumée, pour vérifier.', secret: true }
    ],
    suivre(S) {
      const m = window.__lave; if (!m) return;
      let avant = '', depuis = 0, eteinte = false;
      S.espionner(m, 'pointeur', (r, a) => {
        if (a[0] !== 'bas') return;
        const o = m.reglages.outil || 'remuer';
        S.vu(o === 'observer' ? 'lire' : o);
        if (o === 'refroidir') S.medaille('frileux');
      });
      // la bascule du menu : l'état n'est changé qu'après ce toucher
      S.touche('[data-mn="allumee"]', () => setTimeout(() => { if (window.LAVE_PAGE && window.LAVE_PAGE.r.allumee === false) { eteinte = true; S.vu('noir'); } else if (eteinte) S.medaille('panne'); }, 0));
      S.chaque(2000, () => {
        const c = m.reglages, sc = c.scene || 'lampe';
        depuis = sc === avant ? depuis + 1 : 0; avant = sc;
        if (depuis >= 2) S.vu(sc);
        if (c.vue === 'chaleur') S.vu('chaleur');
        if (c.cadrage === 'gros' && sc === 'lampe') S.vu('gros');
        if (S.compter('tops') >= 300) S.medaille('veilleur');
      });
    }
  });
})();
