# Boutique — notes du moteur

## Fichiers
`index.html` · `boutique.css` · `bt-noyau.js` (horloge unique, interpolations, mémoire locale) · `bt-scenes.js` (adaptateur SCENES.json) · `bt-son.js` · `bt-ambiance.js` + `bt-effets2.js` (effets Canvas 2D) ·
`bt-vue.js` (calques, caméra, parallaxe, points chauds, transitions) · `bt-modules.js` (ouverture des modules) · `bt-etapes.js` (étapes d'entrée/retour) · `bt-interface.js` (retour, révéler, plan, son) · `bt-calage.js` ·
`empaqueter.mjs` · `scenes/` · `donnees.js` (produit). Outils : `voyages/outils/app/` (assembler-app.mjs, construire-apk.mjs, alignement.py, android/).

## Choix
- **Module dans une iframe** plutôt que par navigation : la boutique garde son état et le retour revient à l'objet ; un module = une page isolée ; à la fermeture l'iframe est vidée (about:blank) puis retirée, la boutique est cachée (display:none) et son horloge et son son arrêtés pendant l'ouverture.
- **Rendu** : calques DOM (img + transformations GPU, parallaxe par translate3d) et un seul canevas 2D pour les effets ; une horloge unique ; la qualité des effets baisse d'un cran si la cadence moyenne reste mauvaise.
- **Réutilisé** : `briques/son/sortie.js` (réverbération, compresseur, limiteur). Non réutilisé : la lumière commune, le halo et les particules des briques sont couplés à leur WebGL ; le moteur a son sprite de halo (Canvas 2D).
- **Entrées profondes** : `nimbus/index.html#egide` ouvre la cour aux éclairs (la salle d'archive d'Égide, `ouvrirSalle('a6-1')`) ; `resonance/index.html#lumiere` ouvre Éclairer ; `#sillage` ouvre l'atelier d'écoute de Sillage (Jouer). Une ligne chacun (nimbus-scene.js, resonance-espaces.js) ; l'espace mémorisé de Résonance n'est pas modifié. Les pages autonomes ne sont pas reconstruites.
- **Retour** : `window.voyagesRetour()` (retour d'Android, Échap) : module d'abord (Nimbus rend son propre `nimbusBack` quand il sait revenir d'un cran), puis plan, recoin, lieu précédent ; faux = l'application se ferme.

## Fragile / non vérifié
- Aucune image de la conception n'existait encore : testé avec 176 images factices (hors dépôt). Fond manquant = teinte sourde, objet manquant = invisible. À refaire avec les vraies images (zones, calage, poids : les plaques ×2 sont lourdes pour la mémoire d'une tablette).
- Pas de carnet (la progression est gardée : lieux, objets touchés, éveillés, endormis, drapeaux ; l'interface du carnet et de la clé étoile reste à faire), pas de porte à sept serrures ni de flèches de lien dessinées, pas de pluie « sur la vitre », pas de `tic`, pas de `regard`/`clignement`/`pivot` 3D (repli : pulsation).
- Le son n'a pas été écouté. Les performances sont mesurées en rendu logiciel seulement (16,7 ms par image, effets compris, boutique provisoire).
- Ne sont pas faits : crochets sur mesure par module (les étapes génériques suffisent), vraie déformation par lentille (filtre CSS : flou, teinte, échelle, masque).
- Aquarêve : « enregistrer une copie autonome de l'atelier » n'a plus sa source dans l'application (aq-sources.js non copié, voulu).
- Le micro des modules est demandé à Android au premier besoin (permission RECORD_AUDIO) ; l'API Wake Lock des modules est refusée en file:// (l'application garde l'écran allumé par elle-même).
