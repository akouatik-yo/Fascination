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
 *   groupes : bibliotheques, icones, lasers, modele, moteur-v1, rendu, moteur-v2, volume, affichage, programmes,
 *             interface, atelier, dialogues, laser, conduite, console, catalogue, spectacles, monter.
 * Chaque groupe a un fichier lumiere-<nom>.js (moteur-v1 pour moteurV1, programmes-*.js pour les programmes).
 *
 * Le rendu de la scène tourne dans un Worker (OffscreenCanvas). Comme les scripts classiques ne se relisent pas
 * en file://, le code du Worker est reconstitué à partir du texte des fabriques (Function.prototype.toString) :
 * les groupes marqués « Worker » ne doivent donc toucher ni au DOM ni à Lumiere au chargement.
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
