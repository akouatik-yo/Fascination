/* Les Îles de la casserole · le carnet : garder une île, un archipel, une casserole, et les rouvrir (brique coffre). */
(function (IL) {
  'use strict';
  let coffre = null;
  IL.carnet = {
    async ouvrir(app) {
      if (!window.COFFRE) { app.toast('Le carnet n’est pas disponible ici.'); return; }
      coffre = coffre || window.COFFRE.creer({ cle: 'iles', version: 1 });
      const id = app.banc(), inst = app.instance();
      let vignette = null, etat = null;
      try { vignette = (await inst.photo(320)).toDataURL('image/jpeg', 0.72); etat = inst.etat(); } catch (e) { console.warn(e); }
      const nom = app.def(id).nom + (inst.legende ? ' · ' + inst.legende().split(' · ')[0] : '');
      coffre.ouvrirListe(app.E, {
        capturer: etat ? () => ({ nom, vignette, donnees: { banc: id, etat } }) : null,
        ouvrir: (c) => {
          const d = c.donnees || c; if (!d || !d.banc) return;
          app.E.fermerFeuille();
          app.ouvrir(d.banc).inst.restaurer(d.etat);
          app.majBarre();
        }
      });
    }
  };
})(window.IL);
