/* Profils · le sable (lit __sable et la mémoire des réglages) */
(function () {
  'use strict';
  const lireIci = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  PF.module('sable', {
    nom: 'Le sable',
    decouvertes: [
      { id: 'dunes', nom: 'La dune vivante', groupe: 'Les scènes', indice: 'Un filet de sable au couchant' },
      { id: 'archipel', nom: 'L’archipel suspendu', groupe: 'Les scènes', indice: 'Des plateaux, des chaînes' },
      { id: 'sculpter', nom: 'Un sillon', groupe: 'La dune', indice: 'Trace avec le doigt' },
      { id: 'digue', nom: 'La digue', groupe: 'La dune', indice: 'Retenir, un moment' },
      { id: 'mouiller', nom: 'Le sable mouillé', groupe: 'La dune', indice: 'Il tient debout, pour l’instant' },
      { id: 'souffler', nom: 'Un grand souffle', groupe: 'La dune', indice: 'Fais voler les grains' },
      { id: 'filet', nom: 'Déplacer le filet', groupe: 'La dune', indice: 'Attrape ce qui tombe' },
      { id: 'pousser', nom: 'Appuyer sur un plateau', groupe: 'L’archipel', indice: 'Il penche' },
      { id: 'arroser', nom: 'Faire pleuvoir', groupe: 'L’archipel', indice: 'Un petit nuage à soi' },
      { id: 'breche', nom: 'La grande cascade', groupe: 'L’archipel', indice: 'Le bouton qui fait basculer un plateau' },
      { id: 'avalanche', nom: 'Tout dégringole', groupe: 'La dune', indice: 'Le gros bouton' },
      { id: 'lune', nom: 'La dune sous la lune', groupe: 'Patience', indice: 'Dans les réglages, change la lumière' }
    ],
    medailles: [
      { id: 'avalanche', nom: 'Responsable de l’éboulement', texte: 'A déclenché cinq avalanches et a regardé ailleurs.' },
      { id: 'pluie', nom: 'Météorologue de poche', texte: 'A fait pleuvoir sur un désert.', secret: true },
      { id: 'neuf', nom: 'Table rase', texte: 'A demandé un nouveau paysage. L’ancien ne s’est pas vexé.', secret: true }
    ],
    suivre(S) {
      const m = window.__sable; if (!m) return;
      let avant = '', depuis = 0;
      const memo = () => lireIci('voyages-sable', {});
      S.espionner(m, 'pointeur', (r, a) => {
        if (a[0] !== 'bas' || r === false) return;
        const o = (window.SABLE_PAGE && window.SABLE_PAGE.r.outil) || memo().outil || 'sculpter'; S.vu(o);   // (la mémoire s'écrit avec retard)
        if (o === 'arroser') S.medaille('pluie');
      });
      S.espionner(m, 'action', (r, a) => { if (a[0] !== 'avalanche') return; S.vu((m.etat().scene || 'dunes') === 'archipel' ? 'breche' : 'avalanche');   // (le même bouton : « Avalanche » ou « Basculer »)
        if (S.compter('avalanches') >= 5) S.medaille('avalanche'); });
      S.touche('[data-mn="nouveau"]', () => S.medaille('neuf'));
      S.chaque(1500, () => {
        const c = memo(), sc = m.etat().scene || 'dunes';
        depuis = sc === avant ? depuis + 1 : 0; avant = sc;
        if (depuis >= 2) S.vu(sc);
        if (sc === 'dunes' && c.lumiere === 'lune') S.vu('lune');
      });
    }
  });
})();
