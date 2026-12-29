/* Les Îles de la casserole · ce qu'on garde : une île, un archipel, une casserole, à rouvrir (brique coffre, feuille « Garder » des menus). */
(function (IL) {
  'use strict';
  let coffre = null;
  IL.carnet = {
    coffre: () => coffre || (coffre = window.COFFRE.creer({ cle: 'iles', version: 1 })),
    async capturer(app) {
      const id = app.banc(), inst = app.instance();
      if (!inst) return null;
      let vignette = null, etat = null;
      try { vignette = (await inst.photo(320)).toDataURL('image/jpeg', 0.72); etat = inst.etat(); } catch (e) { console.warn(e); }
      const nom = app.def(id).nom + (inst.legende ? ' · ' + inst.legende().split(' · ')[0] : '');
      return etat ? { nom, vignette, donnees: { banc: id, etat } } : null;
    },
    rouvrir(app, c) {
      const d = c.donnees || c; if (!d || !d.banc) return;
      app.ouvrir(d.banc).inst.restaurer(d.etat);
      app.majBarre();
    }
  };
})(window.IL);
