# Compositeur générique (copie sortie d'`artifice`)

`compositeur.js` est la copie, octet pour octet, du compositeur d'Artifice (déjà générique : aucune mention des feux dans le code, « éléments » sérialisables posés sur une frise à pistes, tête de lecture, tempo, musique, sections, annuler/refaire, sauvegardes, copie HTML). `briques/artifice/compositeur.js` reste inchangé pour l'instant ; Abysses, Aquarêve et Résonance pointent encore dessus et basculeront un par un vers `../compositeur/compositeur.js`.

API complète : le commentaire d'en-tête du fichier, et `briques/artifice/NOTES.md`, sections « Compositeur — API », « B1. Le compositeur générique » et « Lot 7 ». Résumé :
```js
const comp = COMPOSITEUR.creer({ hote, pistes: [{ id, nom, court }], duree(el), repere(el), jouer(el, { retard }), aller(t, actifs), nom(el), couleur(el), vignette(el), cle: 'voyages-monmodule' });
comp.maj(dt);  comp.lire();  comp.pause();  comp.ajouter(el);  comp.exporter();  comp.importer(json);  comp.sauver(nom);  comp.etatA(t, piste);   // éléments de type « état » : fondus ETATS
```
Dépendances facultatives : `../regie/etats.js` (éléments « état »), `../son/analyse-son.js`, `../son/musiques.js`. L'export de programme passe par `SOCLE.exporter` (déjà branché).

**Adopteront** : Abysses, Aquarêve, Résonance (déjà clients) ; le blob (éditeur de films : avec `capture`) ; la marche (graphes) ; tout futur module « conduite ».
