/* La Cathédrale de poche · lancement (dernier script). La reprise est lue avant de peupler la chambre. */
(function () {
  'use strict';
  const KC = window.KC;
  const reprise = KC.sauvegarde && KC.sauvegarde.lire ? KC.sauvegarde.lire() : Promise.resolve(null);
  const delai = new Promise((ok) => setTimeout(() => ok(null), 800));
  Promise.race([reprise, delai]).catch(() => null).then((c) => {
    if (c) KC.sauvegarde.appliquerEtat(c);
    KC.reprise = !!(c && c.pieces && c.pieces.reglage && Array.isArray(c.pieces.pieces)); // ses positions seront reposées : inutile de faire tomber
    const p = KC.demarrer();
    if (p && c) p.then(() => KC.sauvegarde.appliquerScene(c));
  });
})();
