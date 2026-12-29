/* Profils · Le Tisserand du chaos (__ch, coffre « chaos ») */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#181320"/><path d="M48 48C20 8 6 70 40 66S90 14 70 26 40 92 78 70" fill="none" stroke="#f0c878" stroke-width="3"/></svg>');
  async function fiches(coffre, module, genre) {
    try { return (await coffre.liste(module)).filter((c) => c.id !== 'auto').map((c) => ({ cle: 'coffre:' + c.id, nom: c.nom, genre: genre || 'image', vignette: c.vignette || vignette, date: c.modifie })); }
    catch (e) { return []; }
  }
  /* la fiche demandée par le cabinet : lue dans le coffre du module, rendue à « ouvrir » */
  async function reprendre(S, module, ouvrir) {
    const d = String(S.demande || '');
    if (d.indexOf('coffre:') !== 0 || !window.COFFRE) return;
    try { const c = await window.COFFRE.creer({ cle: module, version: 1 }).lire(d.slice(7)); if (c && c.donnees) await ouvrir(c.donnees, c); }
    catch (e) { console.warn('profils', e); }
    S.fini();
  }
  PF.module('chaos', {
    nom: 'Le Tisserand du chaos',
    decouvertes: [
      { id: 'deux-fils', nom: 'Les deux fils de l’orage', groupe: 'Les fils', indice: 'Partis ensemble' },
      { id: 'voliere', nom: 'La volière', groupe: 'Les fils', indice: 'Des trajectoires en cage' },
      { id: 'dentelle', nom: 'La dentelle des points', groupe: 'Les fils', indice: 'Très fine' },
      { id: 'traversees', nom: 'Les traversées', groupe: 'La feuille', indice: 'Des points sur une feuille' },
      { id: 'couplage', nom: 'Le couplage', groupe: 'La feuille', indice: 'Le fil et l’étoffe ensemble' },
      { id: 'tailleur', nom: 'Le tailleur', groupe: 'Les étoffes', indice: 'Coudre ses motifs' },
      { id: 'turing', nom: 'Deux cuves', groupe: 'Les étoffes', indice: 'Des taches qui s’organisent' },
      { id: 'matiere', nom: 'Changer de matière', groupe: 'Gestes', indice: 'Soie, verre, or' },
      { id: 'carnet', nom: 'Feuilleter le carnet', groupe: 'Voyages', indice: 'Des compositions toutes prêtes' },
      { id: 'defile', nom: 'Le défilé des matières', groupe: 'Voyages', indice: 'En haut à droite' },
      { id: 'garde', nom: 'Mon étoffe', groupe: 'Créations', indice: 'Dans « Mes créations »' }
    ],
    medailles: [
      { id: 'papillon', nom: 'Coupable du battement d’aile', texte: 'A regardé deux fils se séparer. Il jure n’avoir rien touché.' },
      { id: 'mercerie', nom: 'Mercerie ouverte', texte: 'A gardé cinq étoffes. Il ne reste plus un tiroir.', secret: true },
      { id: 'tout', nom: 'Sept métiers', texte: 'A visité les sept bancs sans s’emmêler les fils. Presque.', secret: true }
    ],
    async deja(S, lire, coffre) {
      if ((await coffre.liste('chaos')).some((c) => c.id !== 'auto')) S.vu('garde');
    },
    async creations(lire, coffre) { return fiches(coffre, 'chaos', 'image'); },
    suivre(S) {
      const C = window.__ch; if (!C) return;
      S.touche('.coffre-actions button', (el) => { if (/^Garder/.test(el.textContent)) { S.vu('garde'); if (S.compter('gardes') >= 5) S.medaille('mercerie'); } });
      S.touche('[data-mn="carnet"]', () => S.vu('carnet'));
      S.touche('[data-mn="voyage"]', () => S.vu('defile'));
      let avant = '', depuis = 0, matiere = null;
      S.chaque(1500, () => {
        const b = C.id; depuis = b === avant ? depuis + 1 : 0; if (b !== avant) matiere = null; avant = b;
        if (!b) return;
        if (depuis >= 2) { S.vu(b); if (S.compter('b-' + b) === 1 && S.compter('bancs') >= 7) S.medaille('tout'); }
        if (b === 'deux-fils' && depuis >= 40) S.medaille('papillon');
        const i = C.instance, r = i && i.reglages && i.reglages().find((q) => q.cle === 'matiere');
        if (r) { if (matiere !== null && r.valeur !== matiere) S.vu('matiere'); matiere = r.valeur; }
      });
      reprendre(S, 'chaos', (d) => { if (d.banc && d.etat) { C.ouvrir(d.banc); C.instance.restaurer(d.etat); } });
    }
  });
})();
