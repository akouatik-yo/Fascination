/* Profils · Les abysses : lit l'état du bathyscaphe (variables de script, hors de window : lues par leur nom). */
(function () {
  'use strict';
  const LIEUX = [['l10', 'La descente', 'Du soleil au noir'], ['l0', 'Le jardin pélagique', 'La ronde des ombrelles'], ['l1', 'Les peignes de lumière', 'Des couleurs qui courent'], ['l2', 'La plaine psychédélique', 'Des vagues de prisme'], ['l3', 'Le noir habité', 'Plus de soleil du tout'], ['l4', 'Les grandes profondeurs', 'Le ballet des couronnes'], ['l5', 'Les tours blanches', 'Une cité de carbonate'], ['l6', 'Les fumeurs noirs', 'Ça chauffe en bas'], ['l7', 'La plaine abyssale', 'Tout au fond, à plat'], ['songes', 'Les jardins des songes', 'Ce que la mer rêve'], ['l11', 'Le lac sous la mer', 'Une rive au fond de l’eau'], ['l12', 'La chute de baleine', 'Un festin très lent'], ['l13', 'La forêt de verre', 'Des éponges en treillis'], ['l14', 'La fosse', 'Au bord du vide']];
  const image = () => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#04121f"/><circle cx="32" cy="26" r="13" fill="#5fd0c8" opacity=".8"/><path d="M24 34q-3 12 2 22M32 36v22M40 34q4 12-2 22" stroke="#8fe8e0" fill="none" stroke-width="2"/></svg>');
  const PROGRAMMES = [['voyages-abysses-voyage', 'Mon voyage'], ['voyages-abysses', 'Mon spectacle']];
  PF.module('abysses', {
    nom: 'Les abysses',
    decouvertes: LIEUX.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les profondeurs', indice })).concat([
      { id: 'suivre', nom: 'Un compagnon de route', groupe: 'À bord', indice: 'Touche quelqu’un dans le hublot' },
      { id: 'fiche', nom: 'Faire les présentations', groupe: 'À bord', indice: 'Les fiches, dans le menu du bas' },
      { id: 'noir', nom: 'Phares éteints', groupe: 'À bord', indice: 'On voit mieux sans lumière' },
      { id: 'piloter', nom: 'Aux commandes', groupe: 'À bord', indice: 'Prends le manche' }
    ]),
    medailles: [
      { id: 'noir', nom: 'Qui a éteint ?', texte: 'A coupé les phares dans le noir complet, exprès.' },
      { id: 'vampire', nom: 'Pas même peur', texte: 'A demandé ses papiers à un calmar vampire.', secret: true },
      { id: 'baleine', nom: 'Bon appétit', texte: 'S’est invité au repas, très poliment.' },
      { id: 'chut', nom: 'Toc, toc', texte: 'A sonné cinq fois au sonar pour voir qui répond.', secret: true }
    ],
    records: [{ id: 'fond', nom: 'La plongée la plus profonde', unite: 'm', sens: 'plus' }],
    suivre(S) {
      let haut = 0, quand = 0;
      /* le fil des annonces est court : un record au plus toutes les 15 s */
      const record = (id, v) => { if (v > haut && Date.now() - quand > 15000) { haut = v; quand = Date.now(); S.record(id, v); } };
      let sonars = 0, posee = 0;
      /* une création rouverte : le voyage composé (itinéraire ou programme nommé) ou la régie du spectacle */
      if (S.demande) {
        const d = String(S.demande), nom = d.includes(':p:') ? d.slice(d.indexOf(':p:') + 3) : null, regie = d.startsWith('voyages-abysses:p:');
        let fait = false;
        S.chaque(900, () => {
          if (fait || typeof monVoyage !== 'function' || typeof site === 'undefined' || !site) return;
          fait = true;
          try {
            if (regie) spectacle(true);
            else { monVoyage(); if (nom && compo.comp) compo.comp.charger(nom); }
          } catch (e) { /* le module reste à la surface */ }
          S.fini();
        });
      }
      S.touche('[data-mn="sonar"]', () => { if (++sonars >= 5) S.medaille('chut'); });
      S.chaque(1000, () => {
        if (typeof site === 'undefined' || !site) return;
        /* le lieu ne compte qu'après quelques secondes passées là */
        const cle = site.dream ? 'songes' : 'l' + site.i;
        posee = S._lieu === cle ? posee + 1 : 0; S._lieu = cle;
        if (posee >= 3) {
          S.vu(cle);
          if (site.i === 12) S.medaille('baleine');
          if (typeof dir !== 'undefined' && !single && dir.depth > 0) record('fond', Math.round(dir.depth));
        }
        if (cam.follow) S.vu('suivre');
        if (lampU < 0.05) { S.vu('noir'); if (site.i === 3) S.medaille('noir'); }
        if (manual) S.vu('piloter');
        const fiche = document.querySelector('#plate[data-fiche]');
        if (fiche) { S.vu('fiche'); if (/vampire/i.test(fiche.dataset.fiche)) S.medaille('vampire'); }
        if (single) S.vu('fiche');
      });
    },
    async creations(lire) {
      const l = [];
      if (lire('voyages-abysses:route')) l.push({ cle: 'route', nom: 'Mon itinéraire de plongée', genre: 'objet', vignette: image(), date: null });
      for (const [cle, quoi] of PROGRAMMES) for (const nom of [].concat(lire(cle + ':liste') || [])) l.push({ cle: cle + ':p:' + nom, nom: nom === quoi ? nom : quoi + ' · ' + nom, genre: 'objet', vignette: image(), date: null });
      return l;
    }
  });
})();
