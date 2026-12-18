/* Lumière — socle commun des fichiers lumiere-*.js (à charger en premier).
 *
 * Chaque fichier lumiere-*.js est un « groupe » : une fabrique enregistrée par Lumiere.definir(nom, fabrique).
 * La fabrique reçoit l'objet `interne`, où elle lit ce que publient les groupes déjà chargés
 * (interne.modele, interne.rendu, interne.donnees…) et retourne ce qu'elle publie à son tour.
 * Rien d'autre n'est ajouté à l'espace global que la variable `Lumiere`.
 *
 * Ordre de chargement :
 *   preact.min.js, lumiere-socle.js,
 *   données : lumiere-traces.js, lumiere-images.js, lumiere-notices.js, lumiere-exemples.js,
 *   groupes : bibliotheques, icones, lasers, modele, rendu, volume, affichage, programmes (base, un, deux, programmes),
 *             interface, atelier, dialogues, laser, conduite, console, catalogue, spectacles, monter.
 * Chaque groupe a un fichier lumiere-<nom>.js (programmes-base, -un, -deux : les données des spectacles).
 *
 * Le rendu de la scène tourne sur le fil principal (le gros du travail est sur le GPU, groupe « volume »).
 * creerWorker reste disponible : il reconstitue un Worker à partir du texte des fabriques (Function.prototype.toString),
 * les scripts classiques ne se relisant pas en file://.
 */
(function () {
  'use strict';
  const L = (window.Lumiere = window.Lumiere || {});
  L.donnees = L.donnees || {};
  L.groupes = {};
  L.interne = { donnees: L.donnees };

  // Enregistre un groupe et l'exécute tout de suite.
  L.definir = function (nom, fabrique) {
    L.groupes[nom] = fabrique;
    L.interne[nom] = fabrique(L.interne);
  };

  // Crée un Worker qui rejoue les groupes `noms` puis le `pilote` (fonction recevant `interne`).
  L.creerWorker = function (noms, pilote) {
    const code = [
      "'use strict';",
      'const interne = { donnees: {} };',
      ...noms.map((nom) => `interne[${JSON.stringify(nom)}] = (${L.groupes[nom].toString()})(interne);`),
      `(${pilote.toString()})(interne);`,
    ].join('\n');
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const worker = new Worker(url);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return worker;
  };
})();
