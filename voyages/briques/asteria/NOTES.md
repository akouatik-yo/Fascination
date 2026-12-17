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

## Agent 4 — interface, cadre, cœur, tirage, son (second temps, 17/12/2026)

**Tirage commun (B1)** : `tirage(c, expo, nuit)` dans le compositeur (`asteria-coeur.js`) = la fin d'image du ciel de Nimbus (`develop` de `nimbus-lumiere.js` : épaule douce des pics, AgX de jour adapté de three.js, épaule neutre de nuit, gamma). API complète en tête de `asteria-moteur.js` : une scène pose `sortieLineaire = true` et, si besoin, `exposition` (défaut 1) et `nuit` (défaut 0,75) ; réglage global `exposer(v)`. Les scènes sans `sortieLineaire` sont inchangées (aucune ne déclarait la sortie linéaire à la livraison de cette étape). Le halo en pyramide et la persistance ne sont pas dans le compositeur : ils exigeraient un passage de plus pour toutes les scènes ; seuls l'AgX, l'exposition et le grain restent communs.

**Interface (C3)** : une seule commande par destination. La boussole ouvre l'atlas, l'astrolabe l'itinéraire (l'onglet « Itinéraire » de l'atlas), tous deux avec une légende visible ; le bouton « Atlas » de la barre et la marque cliquable (qui ouvrait le carnet) disparaissent. Un seul nom par destination (`NOMS_DESTINATIONS` dans `asteria-moteur.js` ; `shortTitle` = `title`). Le carnet est séparé en **Réglages** (qualité, luminosité, éclats lumineux, mouvement, son, repartir du début), **Aide**, **Sources**. Cibles ≥ 44 px et textes ≥ 12 px (mesurés à 390 et 1280, voir ci-dessous) ; curseurs de 44 px de haut ; onglets de l'atlas défilants sur téléphone ; le panneau Instruments est une feuille posée en bas sur téléphone et en portrait, une colonne à droite sur écran large en paysage (le titre n'est plus recouvert, la scène reste manipulable). Classes de sens (`puce`, `ligne`, `reglage`, `curseur`, `champ`, `cadran`, `lecture`, `frise`, `pilote`, `actions`…) à la place des classes utilitaires : la couche `utilities` (134 règles) et les variables du thème sont supprimées de `asteria.css` (42 → 27 Ko). Réglages mémorisés en local (`asteria.reglages`, sous `try`).

**Cadre (C4)** : `choisirCadre()` prend l'image du catalogue `CADRES` (`asteria-images-cadre.js`) dont le format est à 12 % près de celui de l'écran, sinon le **cadre léger** (fenêtre arrondie, filets de laiton, plaque basse, crête dorée recadrée de l'image d'origine) dessiné en CSS : plus d'étirement en portrait. Les cadrans sont détachés de l'image (redressés en disques, 224 px) : la boussole tourne avec le cap (`cap` du moteur : trajectoire de la transition + avancée), l'astrolabe tourne d'un tour pendant le voyage et un arc d'avancement l'entoure.
- **Images à intégrer** (arrivent dans `scratchpad/codex/images/asteria/`) : après `finir.py` (cadre : centre transparent ; instruments : disque / anneau), lancer `python3 -I integrer-images.py asteria-images-cadre.js cadre_portrait_telephone=… cadre_portrait_tablette=… cadre_paysage_tablette=… boussole=… astrolabe=… lunette=…` (script dans le scratchpad du lot, `lot6/work4/integrer-images.py` : réduit, encode en WebP, définit `IMG_CADRE_PORTRAIT_TELEPHONE`, `IMG_CADRE_PORTRAIT_TABLETTE`, `IMG_CADRE_PAYSAGE_TABLETTE`, `IMG_INSTRUMENT_BOUSSOLE`, `IMG_INSTRUMENT_ASTROLABE`, `IMG_INSTRUMENT_LUNETTE`). Le catalogue les prend aussitôt ; **à vérifier ensuite sur une capture** : la position et le diamètre des cadrans peints (`boussole`, `astrolabe` : x, y, d du catalogue) et la bande basse (`bas`) des trois nouveaux cadres sont des valeurs prévues d'après la commande d'images, pas mesurées.

**B2** : Wake Lock (demandé au premier geste, au lancement du voyage et au retour sur la page) ; gestes : points groupés (`getCoalescedEvents`) passés dans le filtre One Euro, demi-avance sur le point prédit (`getPredictedEvents`), comme dans Nimbus ; **éclats lumineux** limités par un plafond de luminance doux dans le compositeur (réglage « Éclats lumineux : Normaux / Limités ») ; **mouvement réduit** (transition sans plongée ni rotation, réglage « Mouvement », suit `prefers-reduced-motion`, qui limite aussi les éclats). 
**B6** : un caractère sonore par destination (`PROFILS_SON` dans `asteria-son.js` : racine, filtre, souffle, cloches, battement) : cosmos, nébuleuses, carte des distances, trou noir (grave), vitesse lumière (montante), pulsar (battement à 1,4 Hz), aurores (aérien), éclipse (feutré), Système solaire et Nyx ; les autres destinations prennent le profil de leur famille. Un pas de plus (le vrai son des pulsars, le gazouillis des ondes gravitationnelles) reste à faire avec les scènes.
**C5** : vignettes de l'atlas ré-encodées en WebP qualité 72 (435 → 216 Ko). Les trois textures de la transition (JPEG, 1,56 Mo) sont **gardées telles quelles** : en WebP elles n'économisaient que 0,2 à 0,6 Mo avec une perte mesurable (PSNR 37 à 40 dB), et des nébuleuses (voile, poussière) et la traversée les emploient ; le WebP à qualité égale était plus lourd que le JPEG d'origine. Le cadre d'origine (224 Ko) est gardé, les cadrans détachés ajoutent 41 Ko : le gain de mes images est donc de 0,18 Mo net ; les gros poids (nébuleuses 6,6 Mo, mondes 2,8 Mo, galaxies 2,2 Mo) sont chez les agents 1 à 3.

## Fragilités
- Variables locales encore minifiées ; deux classes servent plusieurs familles (`ScenePhotoVolume`, `SceneDiverse`).
- Rien n'est mesuré sur tablette ; le poids est celui du module reçu (18,4 Mo, 93 % d'images).
- Le petit moteur d'interface ne fait que ce dont la console a besoin (pas de composants à état : l'état est dans `etat`).
