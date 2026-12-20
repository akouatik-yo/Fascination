# Coffre — sauvegarde locale, export/import, « Mes créations »

IndexedDB (base `voyages-coffre`, partagée par les modules de la même origine) avec repli `localStorage` puis mémoire : jamais d'exception, le module marche toujours. Tout est asynchrone.

```html
<link rel="stylesheet" href="../coffre/coffre.css"><script src="../socle/exporter.js"></script><script src="../coffre/coffre.js"></script>
```
```js
const K = COFFRE.creer({ cle: 'mycelium', version: 2, migrer: (donnees, ancienne) => donnees });
const id = await K.sauver(null, { colonie }, { nom: 'Ma forêt', vignette: canvas.toDataURL('image/jpeg', .7) });   // null : nouvelle création
const c = await K.lire(id);            // { id, nom, vignette, modifie, taille, donnees }
await K.liste();  await K.supprimer(id);  await K.renommer(id, 'Autre nom');
const arret = K.auto(() => etat(), 60);  // reprise automatique toutes les 60 s et quand la page se cache (création « auto »)
await K.exporter(id);                  // fichier .json lisible, passé par SOCLE.exporter (partage Android, téléchargement ailleurs) ; sans id : tout le module
const { texte, nom } = await K.paquet(id);   await K.importer(texte | File);   // refuse un fichier d'un autre module
K.ouvrirListe(E, { capturer: () => ({ donnees, nom, vignette }), ouvrir: (c) => restaurer(c.donnees) });   // feuille « Mes créations » dans l'écrin
await COFFRE.toutesLesCreations();      // résumés de tous les modules (carnet de la boutique)
```
Format d'export : `{ format: 'voyages-creation', module, version, date, creations: [{ nom, vignette, version, donnees }] }`. `COFFRE.mode()` : `'idb' | 'ls' | 'memoire'`.

**Adopteront** : Nimbus, Astéria, Arachnofolies (réglages seuls aujourd'hui), Microcosmes, Cultures, Laboratoire, Mycélium (il vieillit mais ne reprend pas), Hérisson ; Fourmilière (« garder ma colonie » : remplacer son stockage) ; Aquarêve (`.aqm`) ; le livre des biotopes ; l'évolution et l'apprentissage de la marche ; le carnet de la boutique (liste « Mes créations »).
