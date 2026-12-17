# Astéria — voyage dans le cosmos (lot 6)

Ouvrir `asteria-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé, images en base64) directement en file:// : aucun accès réseau. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES : ils ne se chargent pas en file://) et marche aussi en file://.

Reconstruire le fichier autonome : `node construire.mjs` (la liste et l'ordre des scripts sont dans ce fichier).

Module reçu : une application assemblée en un seul fichier minifié (React, Tailwind CSS, three.js, Astronomy Engine), préparée par le commanditaire à partir de duels arena.ai. Analyse du premier temps : scratchpad de la session (`lot6/ANALYSE.md`).

## Étape P0 (17/12/2026) : découpage en sources, à rendu identique

Le paquet minifié a été dé-minifié et découpé, **sans amélioration** : mêmes scènes (37), même interface, même comportement. Les noms de premier niveau ont été rendus lisibles (`SceneUnivers`, `creerMoteur`…). Les noms des variables locales restent ceux du paquet (`c`, `t`, `A`…), faute de sources : à renommer au fil des retouches.

- **three.js 0.187.0** : la copie élaguée et minifiée du paquet est remplacée par le paquet officiel, assemblé en script classique (global `THREE`, `three.min.js`). Toutes les références du code (53 classes et constantes) passent par `THREE.Nom`.
- **Astronomy Engine 2.1.19** : la partie élaguée est remplacée par le fichier officiel `astronomy.min.js` (global `Astronomy`) : `HelioVector`, `GeoMoonState`, `JupiterMoons`, `RotateVector`, `Rotation_EQJ_ECL`, `Vector`, `MakeTime`, `Body`.
- **React, React DOM, Tailwind CSS, tailwind-merge retirés.** L'interface (`asteria-interface.js`) garde la forme des composants reçus, mais s'appuie sur un petit moteur d'interface écrit pour Voyages (`h()`, `rendre()` : comparaison avec l'arbre précédent, enfants appariés par clé puis par rang). Les icônes sont les tracés Lucide (ISC), dessinés en SVG sans bibliothèque.
- **CSS** (`asteria.css`) : la feuille propre au module (poste de pilotage, console, atlas, carnet) telle quelle ; un reset écrit pour Voyages à la place de celui de Tailwind ; les seules règles utilitaires employées par la console des instruments (134 règles, avec les 50 variables qu'elles lisent) recopiées en CSS simple, dans une couche `utilities`.
- **Textes (C1)** : tutoiement partout (consignes de geste « Glissez, Pincez, Touchez… » et étiquettes à l'infinitif « Glisser : … »), phrases de fabrication remplacées (« Seconde simulation de rencontre », « Seconde optique du disque d'accrétion », « Cartographie alternative des structures », « Preuve du moteur réutilisable », « Éphémérides embarquées »), carnet sans prénom ni plateforme, liste des bibliothèques livrées mise à jour (three.js, Astronomy Engine, extrait de simplex-noise, tracés Lucide), licences des outils de construction retirées. Faute corrigée : « occulation ».
- **Non fait à cette étape** : le tri des doublons 37 → 29 (C2 : chaque fusion reprend le meilleur des variantes, c'est un travail de scène, confié aux agents par famille), la réduction du poids (C5), et toute amélioration visuelle.

## Fichiers

| Fichier | Rôle | Taille |
|---|---|---|
| `index.html` | page (sources séparées) | 2 Ko |
| `asteria.css` | feuille de style, sans Tailwind | 42 Ko |
| `three.min.js` | three.js 0.187.0 (MIT, `LICENCE-three-MIT.txt`) | 750 Ko |
| `astronomy.min.js` | Astronomy Engine 2.1.19 (MIT, `LICENCE-astronomy-engine-MIT.txt`) | 116 Ko |
| `asteria-images-*.js` | images en base64 par famille : `coeur` (fonds de la transition), `cosmos` (fond diffus), `galaxies` (5 photos), `nebuleuses` (6 photos, 6 textures), `gravite` (plasma du disque), `mondes` (12 cartes, disque du Berceau), `cadre`, `vignettes` (37) | 17,1 Mo |
| `asteria-coeur.js` | outils communs, gestes, qualité adaptative, **compositeur** (transition en hublot, tirage commun), bruit simplex (extrait de simplex-noise 4.0.3, MIT, `LICENCE-simplex-noise-MIT.txt`), textures du ciel | 19 Ko |
| `asteria-scenes-photos.js` | les 11 photographies en volume | 9 Ko |
| `asteria-scenes-cosmos.js` | carte des distances, collision (et son Worker), optiques des relevés et des marées | 80 Ko |
| `asteria-scenes-galaxies.js` | morphologies, optique des disques | 35 Ko |
| `asteria-scenes-nebuleuses.js` | nébuleuse H II, volumes sur textures (Orion, Pléiades, Barnard 68, Hélice, Crabe), optique des draperies | 43 Ko |
| `asteria-scenes-gravite.js` | trou noir, vitesse de la lumière, pulsar, optiques de la traversée et de la lentille | 59 Ko |
| `asteria-scenes-mondes.js` | fabrique d'astres, Système solaire et Nyx, Berceau, éclipse, aurores, scène diverse (toile cosmique, Halley, familles stellaires) | 101 Ko |
| `asteria-son.js` | la nappe sonore | 5 Ko |
| `asteria-moteur.js` | **contrat de rendu**, catalogue des destinations et de l'itinéraire, adaptateur des optiques, boucle, voyage, API de l'interface | 25 Ko |
| `asteria-interface.js` | interface (moteur d'interface, icônes, crédits, console) | 72 Ko |
| `construire.mjs` | assemblage du fichier autonome | 2 Ko |
| `asteria-autonome.html` | tout ce qui précède dans un seul fichier | 18,4 Mo |

Ordre de chargement : three, astronomy, images, cœur, scènes, son, moteur, interface (`demarrer()` à la fin de `asteria-interface.js`). Les déclarations de premier niveau sont partagées entre scripts classiques : l'ordre compte pour ce qui s'exécute au chargement (le catalogue du moteur lit les classes des scènes).

## Le contrat de rendu (interface fixée en P0, pas encore employée)

Voir l'en-tête de `asteria-moteur.js`. Chaque scène dessine dans la cible que lui donne le moteur ; le compositeur (`creerTransition`, `asteria-coeur.js`) assemble les deux cibles et écrit à l'écran.
- `sortieLineaire` absent (les 37 scènes aujourd'hui) : cible 8 bits, la scène fait sa propre fin d'image, rendu inchangé.
- `sortieLineaire = true` : cible en demi-flottants, la scène dépose de la lumière linéaire sans courbe ; le compositeur applique `tirage()` (provisoire : épaule exponentielle neutre, uniforme `exposition`), où viendra le tirage commun (B1 : halo, persistance, AgX, grain).

**Nébuleuses à préserver** (consigne du commanditaire) : Piliers, Papillon, Lagune, Orion au télescope, Bulle, Tarentule, NGC 3603, Hélice, Crabe, La nébuleuse, Pléiades, Orion — M42. Toute retouche de leur rendu montre un avant / après et peut être refusée.

## Pour la suite : quatre agents sans fichier commun

| Agent | Fichiers |
|---|---|
| 1. Grandes structures et galaxies | `asteria-scenes-cosmos.js`, `asteria-scenes-galaxies.js`, `asteria-images-cosmos.js`, `asteria-images-galaxies.js` |
| 2. Nuages et poussières (et les photos en volume) | `asteria-scenes-nebuleuses.js`, `asteria-scenes-photos.js`, `asteria-images-nebuleuses.js` |
| 3. Lumière, gravité, mondes | `asteria-scenes-gravite.js`, `asteria-scenes-mondes.js`, `asteria-images-gravite.js`, `asteria-images-mondes.js` |
| 4. Interface, habillage, cœur, tirage, son | `index.html`, `asteria-interface.js`, `asteria.css`, `asteria-coeur.js`, `asteria-moteur.js`, `asteria-son.js`, `asteria-images-coeur.js`, `asteria-images-cadre.js`, `asteria-images-vignettes.js`, `construire.mjs` |

Points de rendez-vous : le catalogue des destinations (`DESTINATIONS_PRINCIPALES`, `DESTINATIONS_PHOTOS`, `ITINERAIRE` dans `asteria-moteur.js`) appartient à l'agent 4 ; une fusion de doublons (C2) par un agent de scène s'accompagne d'une demande à l'agent 4 pour le catalogue et les vignettes. La scène diverse `SceneDiverse` (toile cosmique, Halley, familles stellaires) est dans `asteria-scenes-mondes.js` (agent 3). Les photos des galaxies (Andromède, Tourbillon, Sombrero, Hercule, NGC 3603) passent par `ScenePhotoVolume` (agent 2) : l'agent 1 n'y touche pas sans lui.

## Vérifications de P0 (Chromium sans tête, SwiftShader)

Captures à horloge figée (temps virtuel, hasard à graine, date fixe) des 37 destinations et des écrans d'interface, avant (fichier reçu) et après (fichier autonome), en 390 × 844 et 1280 × 800 : voir le compte rendu de l'étape. Zéro erreur de page, zéro requête réseau, `index.html` et fichier autonome.

## Fragilités
- Variables locales encore minifiées ; deux classes servent plusieurs familles (`ScenePhotoVolume`, `SceneDiverse`).
- Rien n'est mesuré sur tablette ; le poids est celui du module reçu (18,4 Mo, 93 % d'images).
- Le petit moteur d'interface ne fait que ce dont la console a besoin (pas de composants à état : l'état est dans `etat`).
