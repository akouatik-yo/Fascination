# Astéria — voyage dans le cosmos (lot 6)

Ouvrir `asteria-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé, images en base64) directement en file:// : aucun accès réseau. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES : ils ne se chargent pas en file://) et marche aussi en file://.

Reconstruire le fichier autonome : `node construire.mjs` (la liste et l'ordre des scripts sont dans ce fichier).

Module reçu : une application assemblée en un seul fichier minifié (React, Tailwind CSS, three.js, Astronomy Engine), préparée par le commanditaire à partir de duels arena.ai. Analyse du premier temps : scratchpad de la session (`lot6/ANALYSE.md`).

## État final (assemblage du 17/12/2026)

**29 destinations** (37 reçues, 8 fusionnées), plus « La Fabrique » depuis le lot 10, en 5 familles, dans l'ordre de l'atlas :
1. Grandes structures : `universe` (L'Univers observable), `collision`.
2. Îles d'étoiles : `m31` Andromède, `m51` Tourbillon, `m104` Sombrero, `m13` Hercule, `cluster` NGC 3603, `galaxies`.
3. Nuages et poussières : `nebula` (La nébuleuse H II), `orion2` (Orion au télescope), `pillars`, `lagoon`, `butterfly`, `bubble`, `tarantula`, `pleiades`, `barnard68`, `helix`, `crab`.
4. Lumière et gravité : `blackhole`, `pulsar`, `stars`, `lightspeed` (La vitesse de la lumière).
5. Mondes et orbites : `protoplanet`, `fiction` (Nyx), `halley`, `solar`, `eclipse`, `aurora`.

**Itinéraire de 40 minutes** : 28 escales (toutes les destinations sauf `stars`, déjà absente de l'itinéraire reçu) : universe, m104, m51, collision, m31, galaxies, m13, cluster, blackhole, tarantula, nebula, pillars, orion2, lagoon, butterfly, bubble, barnard68, helix, crab, pulsar, pleiades, protoplanet, fiction, lightspeed, halley, eclipse, aurora, solar. Poids des escales (`DUREES_ESCALES`, 65 par défaut ; la durée réelle est proportionnelle, le total fait 2 400 s) : la somme est celle du module reçu (2 355), chaque escale fusionnée reprend la durée de ses deux sources (Univers = toile 82 + carte 90 → 172 ; vitesse de la lumière = traversée 33 + vitesse 41 → 74 ; nébuleuse = draperies 43 + nébuleuse 65 → 108) et les 65 d'Orion — M42 vont aux scènes qui ont gagné du contenu (Orion au télescope 90, galaxies 85, Barnard 68 85). Durées réelles : de 59 s (Halley) à 311 s (Système solaire), 66 s par photo.

**Fusions (C2)** : toile cosmique + grands relevés → `universe` ; marées → `collision` ; disques stellaires → `galaxies` ; lentille → `blackhole` ; traversée → `lightspeed` ; draperies → `nebula` ; Orion — M42 → `orion2` (la photo, plus belle et plus juste). Détail par agent plus bas.

**Cap des destinations** : le fond de voyage et la boussole tournent d'un angle propre à chaque destination, calculé sur son rang dans l'ancien catalogue de 37 vues (`ORDRE_DES_CAPS` dans `asteria-moteur.js`) : le fond derrière chaque scène reste celui de toujours, malgré la fusion et le nouvel ordre. C'est ce qui rend les 11 nébuleuses conservées identiques au pixel à la version précédente.

**Code supprimé à l'assemblage** : `OptiqueReleves`, `SimulationMarees`, `OptiqueMarees` et leurs données (`asteria-scenes-cosmos.js`, de 2 750 à 1 720 lignes) ; `OptiqueDisques` et ses annexes (galaxies) ; `PasserelleScene`, `OptiqueLentille`, `OptiqueTraversee` (gravité) ; `OptiqueDraperies`, `NEBULEUSES_VOLUME.orion` (et la branche « émission »), `IMG_NEB_ORION` (nébuleuses) ; la branche `web` de `SceneDiverse` (mondes) ; `AdaptateurOptique`, `OPTIQUES` (moteur) ; neuf fonctions du cœur sans emploi (`hasardGraine2`, `kelvinVersRGB`, `textureHalo`, `materiauPleinEcran`, `libererObjet`, `formatDistance`…) ; huit vignettes (web, relevés, marées, disques, Orion, draperies, lentille, traversée) ; `memeNature` (interface).

**Interface ajoutée à l'assemblage** : console de l'Univers (préréglages Voie lactée, Vierge, Laniakea, Filaments et vides, Fond diffus, Toile cosmique ; curseur « Toile » ; bouton « Loi de Hubble » ; décalage vers le rouge dans la note) ; console des galaxies (curseurs Épaisseur et Vitesse, note de rotation, petite courbe de rotation en SVG) ; collision grisée pendant le calcul du Worker ; éclipse (« Prochaine éclipse totale : … ») ; Barnard 68 (réglage Infrarouge, nouvelle vignette tirée de la scène refaite) ; nouveaux sous-titres et consignes de geste (nébuleuse, Barnard 68, trou noir, vitesse de la lumière, galaxies, collision, Univers).

**Onglet Sources** : une liste par catégorie (photographies, cartes du Système solaire, images générées, bibliothèques, données et méthodes), plus les textes de licences repliés. Les crédits des photographies sont recopiés mot pour mot ; plus d'identifiants bruts. Données dans `SOURCES_GENERALES`, `TEXTE_METHODES` et `TEXTE_LICENCES` (`asteria-interface.js`).

## Étape P0 : découpage en sources, à rendu identique

Le paquet minifié a été dé-minifié et découpé, **sans amélioration** : mêmes scènes (37), même interface, même comportement. Les noms de premier niveau ont été rendus lisibles (`SceneUnivers`, `creerMoteur`…). Les noms des variables locales restent ceux du paquet (`c`, `t`, `A`…), faute de sources : à renommer au fil des retouches.

- **three.js 0.187.0** : la copie élaguée et minifiée du paquet est remplacée par le paquet officiel, assemblé en script classique (global `THREE`, `three.min.js`). Toutes les références du code (53 classes et constantes) passent par `THREE.Nom`.
- **Astronomy Engine 2.1.19** : la partie élaguée est remplacée par le fichier officiel `astronomy.min.js` (global `Astronomy`) : `HelioVector`, `GeoMoonState`, `JupiterMoons`, `RotateVector`, `Rotation_EQJ_ECL`, `Vector`, `MakeTime`, `Body`.
- **React, React DOM, Tailwind CSS, tailwind-merge retirés.** L'interface (`asteria-interface.js`) garde la forme des composants reçus, mais s'appuie sur un petit moteur d'interface écrit pour Voyages (`h()`, `rendre()` : comparaison avec l'arbre précédent, enfants appariés par clé puis par rang). Les icônes sont les tracés Lucide (ISC), dessinés en SVG sans bibliothèque.
- **CSS** (`asteria.css`) : la feuille propre au module (poste de pilotage, console, atlas, carnet) telle quelle ; un reset écrit pour Voyages à la place de celui de Tailwind ; les seules règles utilitaires employées par la console des instruments (134 règles, avec les 50 variables qu'elles lisent) recopiées en CSS simple, dans une couche `utilities`.
- **Textes (C1)** : tutoiement partout (consignes de geste « Glissez, Pincez, Touchez… » et étiquettes à l'infinitif « Glisser : … »), phrases de fabrication remplacées (« Seconde simulation de rencontre », « Seconde optique du disque d'accrétion », « Cartographie alternative des structures », « Preuve du moteur réutilisable », « Éphémérides embarquées »), carnet sans prénom ni plateforme, liste des bibliothèques livrées mise à jour (three.js, Astronomy Engine, extrait de simplex-noise, tracés Lucide), licences des outils de construction retirées. Faute corrigée : « occulation ».
- Cette étape ne faisait ni tri des doublons, ni réduction du poids, ni amélioration visuelle : tout cela est venu ensuite (sections suivantes).

## Fichiers

| Fichier | Rôle | Taille |
|---|---|---|
| `index.html` | page (sources séparées) | 2 Ko |
| `asteria.css` | feuille de style, sans Tailwind | 28 Ko |
| `three.min.js` | three.js 0.187.0 (MIT, `LICENCE-three-MIT.txt`) | 750 Ko |
| `astronomy.min.js` | Astronomy Engine 2.1.19 (MIT, `LICENCE-astronomy-engine-MIT.txt`) | 116 Ko |
| `asteria-images-*.js` | images en base64 par famille : `coeur` (3 textures de la transition, JPEG, 2,09 Mo), `cosmos` (fond diffus, 1,08), `galaxies` (5 photos, 2,24), `nebuleuses` (6 photos, 3 textures + voiles, 4,55), `gravite` (plasma du disque, 0,40), `mondes` (12 cartes, disque du Berceau, cartes de Nyx, 1,85), `cadre` (cadre 16:9, 3 cadres générés, cadrans, instruments, 0,93), `vignettes` (29, 0,18) | 13,3 Mo |
| `asteria-coeur.js` | outils communs, gestes, qualité adaptative, **compositeur** (transition en hublot, tirage commun), bruit simplex (extrait de simplex-noise 4.0.3, MIT, `LICENCE-simplex-noise-MIT.txt`), textures du ciel | 20 Ko |
| `asteria-scenes-photos.js` | les 11 photographies en volume | 13 Ko |
| `asteria-scenes-cosmos.js` | l'Univers observable, la collision (et son Worker) | 66 Ko |
| `asteria-scenes-galaxies.js` | les morphologies | 22 Ko |
| `asteria-scenes-nebuleuses.js` | nébuleuse H II, volumes sur textures (Pléiades, Hélice, Crabe), Barnard 68 | 43 Ko |
| `asteria-scenes-gravite.js` | trou noir, vitesse de la lumière, pulsar | 45 Ko |
| `asteria-scenes-mondes.js` | fabrique d'astres, Système solaire et Nyx, Berceau, éclipse, aurores, scène diverse (Halley, familles stellaires) | 109 Ko |
| `asteria-soleil-nuanceurs.js`, `asteria-soleil-donnees.js`, `asteria-scenes-soleil.js` | **Hélios** : nuanceurs GLSL (66 Ko), données et géométries (57 Ko), scène `SceneSoleil` et surface du Soleil du système solaire (66 Ko) | 189 Ko |
| `asteria-images-soleil.js` | les 3 cartes d'Hélios, WebP sans perte | 832 Ko |
| `soleil-textures.mjs` | générateur des 3 cartes (Node, zéro dépendance) | 19 Ko |
| `LICENCE-helios-MIT.txt` | licence du code d'Hélios | 1 Ko |
| `asteria-son.js` | la nappe sonore | 8 Ko |
| `asteria-moteur.js` | **contrat de rendu**, catalogue, itinéraire, création des scènes, boucle, voyage, API de l'interface | 28 Ko |
| `asteria-interface.js` | interface (moteur d'interface, icônes, sources, console) | 78 Ko |
| `construire.mjs` | assemblage du fichier autonome | 2 Ko |
| `asteria-autonome.html` | tout ce qui précède dans un seul fichier | 15,8 Mo (avec Hélios : +1,03 Mo) |

Ordre de chargement : three, astronomy, images (dont `soleil`), cœur, scènes (nuanceurs, données et scène d'Hélios avant `mondes`), son, moteur, interface (`demarrer()` à la fin de `asteria-interface.js`). Les déclarations de premier niveau sont partagées entre scripts classiques : l'ordre compte pour ce qui s'exécute au chargement (le catalogue du moteur lit les classes des scènes).

## Le contrat de rendu (fixé en P0 ; aucune scène ne l'emploie à ce jour)

Voir l'en-tête de `asteria-moteur.js`. Chaque scène dessine dans la cible que lui donne le moteur ; le compositeur (`creerTransition`, `asteria-coeur.js`) assemble les deux cibles et écrit à l'écran.
- `sortieLineaire` absent (toutes les scènes aujourd'hui) : cible 8 bits, la scène fait sa propre fin d'image, rendu inchangé.
- `sortieLineaire = true` : cible en demi-flottants, la scène dépose de la lumière linéaire sans courbe ; le compositeur applique `tirage()` (provisoire : épaule exponentielle neutre, uniforme `exposition`), où viendra le tirage commun (B1 : halo, persistance, AgX, grain).

**Nébuleuses à préserver** (consigne du commanditaire) : Piliers, Papillon, Lagune, Orion au télescope, Bulle, Tarentule, NGC 3603, Hélice, Crabe, La nébuleuse, Pléiades (et Orion — M42, retiré à l'assemblage au profit d'Orion au télescope). Toute retouche de leur rendu montre un avant / après et peut être refusée.

## Second temps, agent 4 — interface, cadre, cœur, tirage, son

**Tirage commun (B1)** : `tirage(c, expo, nuit)` dans le compositeur (`asteria-coeur.js`) = la fin d'image du ciel de Nimbus (`develop` de `nimbus-lumiere.js` : épaule douce des pics, AgX de jour adapté de three.js, épaule neutre de nuit, gamma). API complète en tête de `asteria-moteur.js` : une scène pose `sortieLineaire = true` et, si besoin, `exposition` (défaut 1) et `nuit` (défaut 0,75) ; réglage global `exposer(v)`. Les scènes sans `sortieLineaire` sont inchangées (aucune ne déclarait la sortie linéaire à la livraison de cette étape). Le halo en pyramide et la persistance ne sont pas dans le compositeur : ils exigeraient un passage de plus pour toutes les scènes ; seuls l'AgX, l'exposition et le grain restent communs.

**Interface (C3)** : une seule commande par destination. La boussole ouvre l'atlas, l'astrolabe l'itinéraire (l'onglet « Itinéraire » de l'atlas), tous deux avec une légende visible ; le bouton « Atlas » de la barre et la marque cliquable (qui ouvrait le carnet) disparaissent. Un seul nom par destination (`NOMS_DESTINATIONS` dans `asteria-moteur.js` ; `shortTitle` = `title`). Le carnet est séparé en **Réglages** (qualité, luminosité, éclats lumineux, mouvement, son, repartir du début), **Aide**, **Sources**. Cibles ≥ 44 px et textes ≥ 12 px (mesurés à 390 et 1280, voir ci-dessous) ; curseurs de 44 px de haut ; onglets de l'atlas défilants sur téléphone ; le panneau Instruments est une feuille posée en bas sur téléphone et en portrait, une colonne à droite sur écran large en paysage (le titre n'est plus recouvert, la scène reste manipulable). Classes de sens (`puce`, `ligne`, `reglage`, `curseur`, `champ`, `cadran`, `lecture`, `frise`, `pilote`, `actions`…) à la place des classes utilitaires : la couche `utilities` (134 règles) et les variables du thème sont supprimées de `asteria.css` (42 → 27 Ko). Réglages mémorisés en local (`asteria.reglages`, sous `try`).

**Cadre (C4)** : `choisirCadre()` prend l'image du catalogue `CADRES` (`asteria-images-cadre.js`) dont le format est à 12 % près de celui de l'écran, sinon le **cadre léger** (fenêtre arrondie, filets de laiton, plaque basse, crête dorée recadrée de l'image d'origine) dessiné en CSS : plus d'étirement en portrait. Les cadrans sont détachés de l'image (redressés en disques, 224 px) : la boussole tourne avec le cap (`cap` du moteur : trajectoire de la transition + avancée), l'astrolabe tourne d'un tour pendant le voyage et un arc d'avancement l'entoure.
**B2** : Wake Lock (demandé au premier geste, au lancement du voyage et au retour sur la page) ; gestes : points groupés (`getCoalescedEvents`) passés dans le filtre One Euro, demi-avance sur le point prédit (`getPredictedEvents`), comme dans Nimbus ; **éclats lumineux** limités par un plafond de luminance doux dans le compositeur (réglage « Éclats lumineux : Normaux / Limités ») ; **mouvement réduit** (transition sans plongée ni rotation, réglage « Mouvement », suit `prefers-reduced-motion`, qui limite aussi les éclats). 
**B6** : un caractère sonore par destination (`PROFILS_SON` dans `asteria-son.js` : racine, filtre, souffle, cloches, battement) : cosmos, nébuleuses, carte des distances, trou noir (grave), vitesse lumière (montante), pulsar (battement à 1,4 Hz), aurores (aérien), éclipse (feutré), Système solaire et Nyx ; les autres destinations prennent le profil de leur famille. Un pas de plus (le vrai son des pulsars, le gazouillis des ondes gravitationnelles) reste à faire avec les scènes.
**C5** : vignettes de l'atlas ré-encodées en WebP qualité 72 (435 → 216 Ko). Les trois textures de la transition (JPEG, 1,56 Mo) sont **gardées telles quelles** : en WebP elles n'économisaient que 0,2 à 0,6 Mo avec une perte mesurable (PSNR 37 à 40 dB), et des nébuleuses (voile, poussière) et la traversée les emploient ; le WebP à qualité égale était plus lourd que le JPEG d'origine. Le cadre d'origine (224 Ko) est gardé, les cadrans détachés ajoutent 41 Ko : le gain de mes images est donc de 0,18 Mo net ; les gros poids (nébuleuses 6,6 Mo, mondes 2,8 Mo, galaxies 2,2 Mo) sont chez les agents 1 à 3.

## Second temps, agent 1 — grandes structures et galaxies

Fichiers : `asteria-scenes-cosmos.js`, `asteria-scenes-galaxies.js`, `asteria-images-cosmos.js`.

### Fusions (C2)

| Gardée | Reprend |
|---|---|
| `universe` (SceneUnivers), renommée « L'Univers observable » | la toile cosmique (`web`, ex-SceneDiverse) devient le **dernier palier** de l'échelle (scaleLog 0,89 → 1 : on sort de la sphère du fond diffus et on voit la toile de l'extérieur) ; des grands relevés (`survey`) : les **empreintes SDSS / 2dFGRS** et la zone d'évitement en couleurs, avec une légende sur la scène |
| `collision` (SceneCollision) | des marées (`tides`) : le **frottement dynamique** de Chandrasekhar entre les noyaux : ils retombent et **fusionnent** |
| `galaxies` (SceneGalaxies) | des disques (`discs`) : **épaisseur** et **vitesse** (options `thick` 0,4–2,5 et `speed` 0–3) et la **courbe de rotation** (télémétrie) |

### Ce qui a changé

- **L'Univers observable** : toile cosmique en fin d'échelle (même hasard à graine, même image ; halos des filaments un sur deux et deux fois plus lumineux : remplissage divisé par deux) ; arrivée sur la toile, dérive automatique 1 → 0,2 → 1 (ralentie sur la toile) ; empreintes des relevés : deux cônes vers les **pôles galactiques** (avant : couchés dans la zone d'évitement, ce qui était faux), cyan SDSS au nord, orangé 2dFGRS au sud, points colorés selon le cône, zone d'évitement en violet, légende (12 px, sous le bandeau, masquée en contemplation) ; **loi de Hubble** (C12) : z et vitesse de fuite par ΛCDM plat de Planck (H0 = 67,7, Ωm = 0,31 : Vierge z = 0,0037 · 1 100 km/s, Coma z = 0,023, fond diffus z ≈ 1 100) dans les libellés et la télémétrie, et une option `hubble` qui rougit les points avec la distance ; en portrait, champ vertical élargi.
- **Traits doux (B4)** : filaments, vides, coquille de CosmicFlows-4, cônes et anneau en tirets de la carte, trajectoires des noyaux de la collision : rubans au profil gaussien tracés à l'écran (fonction `creerTraitsDoux`), plus de crénelage à toute définition.
- **La collision** : frottement dynamique de Chandrasekhar (∝ M ρ v / (v² + σ²)^3/2, ρ du halo de l'autre noyau) ; premier passage, ponts et queues, retombée, **fusion** ; le temps s'accélère après le premier passage ; 12 000 étoiles (9 600), 160 images ; flambée d'étoiles qui consomme le gaz (le second passage flambe moins, la flambée s'éteint après la fusion) ; récit de la frise tiré du calcul (passage, plus grand éloignement, fusion) et temps en Ma calculé ; **couleurs des étoiles en corps noir** (Planck × CIE 1931, B3) à leur température (spirale jeune : 8 000–30 000 K, l'autre : 3 600–5 200 K, bulbes 3 700–6 000 K), saturation renforcée pour la couleur intégrée ; le Worker reçoit le **même code** (plus de copie minifiée à part) ; la scène s'ouvre tout de suite sur l'état initial et reçoit la rencontre complète du Worker (plus de calcul bloquant).
- **Les galaxies** : épaisseur et vitesse réglables, courbe de rotation (C12, plate contre képlérienne : la matière noire) en télémétrie ; en portrait, la caméra recule pour garder la galaxie entière.
- **Poids (C5)** : fond diffus en WebP qualité 80 (2880 × 1440) : 1 213 728 → 807 810 octets décodés (fichier JS 1 618 498 → 1 077 390 octets), sans différence visible à 3× (planche `p-cmb-crop.png`). Photos de galaxies laissées telles quelles (déjà en WebP 1280 px, NGC 3603 est dans les nébuleuses à préserver, et la photo en volume tire ses étoiles de l'image).

### Essayé, pas gardé
- **Galaxie de Kalnajs (B7)** dans SceneGalaxies : trois réglages essayés, toujours moins beaux que les bras actuels (centre blanc saturé en 8 bits, bras pâles sans le halo et l'AgX de Fascinations) : retiré. Collision « en direct » : pas de gain (la frise demande le pré-calcul ; il ne coûte que 1 à 3 s dans le Worker).
- **Tirage commun (B1)** : aucune de mes scènes ne passe en `sortieLineaire` : les nuages de points additifs sont réglés pour l'écran (des milliers de points faibles qui se superposent) ; en lumière linéaire, la lueur diffuse baisse (somme linéaire puis gamma) et les matériaux intégrés de three.js (étoiles de fond, halos des noyaux) changent d'éclat : pas d'avant / après meilleur sans régler chaque élément.
- Couleurs Planck dans SceneGalaxies : laissées (bulbe doré et bras appréciés tels quels).

### Cadence (SwiftShader, machine partagée par 4 agents : chiffres à comparer entre eux, pas à ANALYSE.md)
1280 × 800, même session : toile cosmique 1,3 i/s (ancienne `web`) → 1,9 à 2,1 i/s (palier toile de `universe`) ; carte à mi-échelle 4,1 → 4,8 ; collision 3,5 → 3,9 ; galaxies 2,6 → 2,5 (égal).

### Tests
Chromium sans tête, 390 × 844 et 1280 × 800, universe, collision, galaxies.

## Second temps, agent 2 — nuages et poussières, photos en volume

Fichiers : `asteria-scenes-nebuleuses.js`, `asteria-scenes-photos.js`, `asteria-images-nebuleuses.js`.

### Fusions (C2)
- **La nébuleuse + Les draperies de gaz** → `SceneNebuleuse` garde son rendu (couleurs naturelles par défaut, inchangé) et reçoit ce que les draperies avaient de mieux : les **palettes de filtres** (réglage « Filtres » dans les instruments, via la télémétrie `alt` générique : couleurs naturelles ; Hα · [O III] ; [S II] · Hα · [O III], la palette Hubble), avec un fondu d'une demi-seconde, et le **maintien qui fait couler la matière** (les voiles avancent 3,5 fois plus vite). La marche de rayons plein écran des draperies (0,6 i/s en 1280, 1,9 en 390 ici) est supprimée (17 et 33 i/s) : `OptiqueDraperies` n'est plus qu'une enveloppe légère qui montre la nébuleuse fusionnée en palette bicolore, (entrée retirée à l'assemblage).
- **Orion — M42 + Orion au télescope** → on garde la photo (`ScenePhotoVolume("orion2")`), plus belle et juste ; elle a déjà la parallaxe des voiles (ses 5 plans). La traversée au pincement d'Orion — M42 a été essayée sur la photo (pincement jusqu'à 0,12, voiles proches effacés à l'approche, caméra vers le Trapèze, quatre étoiles du Trapèze en points nets) et **écartée** : au-delà de la limite actuelle (0,25), la photo de 1 280 px n'est plus qu'un flou blanc du cœur saturé (planche `captures/2/planche-orion-traversee-refusee-1280.png`). `SceneNebuleuseVolume("orion")` et sa texture restent tant que l'entrée `orion` est au catalogue.

### Barnard 68 (C7), refait
Un globule sombre ne se voit que devant un fond dense : 80 000 étoiles du bulbe (Planck × CIE 1931), une lueur d'étoiles non résolues, 700 étoiles devant. Pour chaque étoile, colonne de poussière traversée = distance du rayon au centre (cœur en exp(−3 s²) + enveloppe en exp(−1,2 s²), A_V ≈ 35 au centre), extinction de Cardelli, Clayton et Mathis (R_V = 3,1) par canal : le bord rougit puis éteint. Maintien ou réglage « Infrarouge » : J, H, K (A/A_V = 0,28 ; 0,18 ; 0,12) affichés en bleu, vert, rouge : les étoiles réapparaissent, rougies, à travers le nuage. Plus de texture (−470 Ko). Cadence 10,9 → 20 i/s (1280), 25,5 → 44 i/s (390). En portrait, la caméra recule pour garder le globule entier.

### Photos en volume (C6, cœurs)
- Fluidité (mesurée dans Chromium sans tête, SwiftShader, une page à la fois, meilleur de deux passes) : le coût était dans le **tracé de 63 000 petits triangles** (5 plans de 89 × 71 sommets), plus que dans les pixels. Grille de relief ramenée à 33 × 27 (le relief n'a que trois octaves douces, et à l'arrêt chaque plan se projette au même endroit quelle que soit la grille) ; triangles des coins (hors du bord adouci) non tracés ; profondeur, poids, somme des poids et bord calculés aux sommets ; une lecture de la photo par pixel et par plan (deux avant) ; pixels de poids nul abandonnés. 1280 × 800 : nébuleuses 5,2–6,5 → 8,9–12,5 i/s, Hercule 5,8 → 11,3, galaxies 9,3–10,2 → 10,6–11,9 (leur coût restant est dans les 53 500 étoiles). 390 × 844 : 11,4–13,1 → 21,6–25,8 i/s.
- Cœurs : épaule douce canal par canal sur la somme des plans, seulement pour les 4 photos qui dépassent le blanc (Andromède 1,5 ; Tourbillon 1,2 ; Hercule 1,18 ; Papillon 1,2 : 99,9e centile mesuré), calibrée pour atteindre 1 au maximum. Éclat propre des étoiles par la même épaule (genou 0,55) avant l'addition. Essai écarté : mélange « écran » des étoiles (éteignait les étoiles sur le gaz brillant d'Orion).
- B1 (tirage commun) : non adopté pour ces scènes (pas de gain visible démontré, risque sur les nébuleuses à préserver) ; `sortieLineaire` reste absent.

### Poids (C5)
`asteria-images-nebuleuses.js` : 6,56 Mo → 4,89 Mo. Textures générées JPEG → WebP qualité 88, même définition (écart > 40 dB, identiques à 200 %). Photos NASA / ESA inchangées (WebP d'origine). Orion — M42 retiré à l'assemblage : `NEBULEUSES_VOLUME.orion` et `IMG_NEB_ORION` (≈ 0,33 Mo) supprimés.

## Second temps, agent 3 — lumière, gravité, mondes

Fichiers : `asteria-scenes-gravite.js`, `asteria-scenes-mondes.js`, `asteria-images-gravite.js`, `asteria-images-mondes.js`.

### Fusions (C2)
- **Trou noir + lentille** → `SceneTrouNoir` : bord intérieur du disque à 3 RS (dernière orbite stable ; 2,65 avant), profil d'émission de Novikov et Thorne (flux nul à 3 RS, maximal vers 4,1 RS), couleur de corps noir Planck × CIE décalée par g (Doppler × décalage gravitationnel), intensité en g^2,7 ; le panorama de la Voie lactée courbé autour de l'ombre (de l'ancienne lentille : le fond lentillé) ; vue « Profil rasant » à 3,4° (de l'ancienne lentille) ; focale plus courte en portrait (le disque tient dans la largeur).
- **Vitesse lumière + traversée** → `SceneVitesseLumiere` : le panorama de la traversée au repos, aberration exacte et Doppler (couleur Planck × CIE de T × D, brillance en D^2,5 bornée, extinction infrarouge) sur le panorama et les 6 000 étoiles (températures 3 000 à 25 000 K) ; rapidité jusqu'à 4,3 (0,99963 c) ; le saut se charge au-delà de 0,9995 c ; épaule douce : plus de blanc saturé ; couture du tunnel (angle ±π) supprimée ; éclat du saut réduit.
- `SceneDiverse` : branches mortes m31 / m51 / m104 / m13 retirées (ces destinations passent par `ScenePhotoVolume`) ; restent halley et stars (la branche web est retirée).

### Autres points
- C9 aurores : ovale autour du pôle géomagnétique (9,6°, tourne avec la Terre) fixé par rapport au Soleil (67° côté nuit, 77° côté jour, s'élargit avec l'intensité) ; trois arcs ; couleurs par raies selon l'altitude (frange violette N₂⁺ 427,8 / N₂ vers 100 km, vert O 557,7 à 110-150 km, rouge O 630 au-dessus de 200 km, plus fort en tempête) ; stries filtrées selon la taille du pixel (fin des marches), rideaux plus brillants vus par la tranche, éteints côté jour et derrière la Terre, épaule douce ; caméra qui recule en portrait (Terre entière).
- C10 éclipse : vue du sol ; ciel de jour qui s'éteint selon la part découverte du Soleil (aire exacte d'intersection), Lune couleur du ciel, auréole, photosphère blanche à 5 772 K avec assombrissement centre-bord, couronne cachée par le ciel clair, chromosphère et protubérances en Hα/Hβ/He (rose), grains de Baily (limbe lunaire plus accidenté), anneau de diamant ; télémétrie : phase par contact (« Avant le premier contact », « Phase partielle », « Anneau de diamant », « Grains de Baily et chromosphère », « Totalité », « Après le dernier contact »), `decouvert`, `prochaineTotale` (Astronomy Engine, SearchGlobalSolarEclipse : « Prochaine éclipse totale : 2 août 2027 »).
- B4 : orbites du Système solaire et de Nyx en segments doux (`ligneDouce`, ruban de largeur fixe en pixels, profil doux, énergie conservée) ; limbe des planètes texturées adouci (Terre des aurores comprise).
- C8 portrait : trou noir (focale), aurores (recul), comète de Halley (redressée) ; la lentille trop grande disparaît avec la fusion.
- C5 poids : `asteria-images-mondes.js` 2 820 → 1 616 Ko, `asteria-images-gravite.js` 1 099 → 397 Ko (WebP ; Mercure et Soleil 1024 × 512, nuages en gris, plasma 2048 × 1152, Berceau 1536²). Crédit Solar System Scope recopié mot pour mot dans l'en-tête de `asteria-images-mondes.js`, avec la mention « réduites ou réencodées en WebP » (modification, exigée par CC BY 4.0).
- Cartes de Nyx : intégrées à l'assemblage (voir « Images générées intégrées » plus bas) ; la surface procédurale reste le repli si une constante est vide. Cinder : fissures rougeoyantes côté nuit tirées de la carte.
- Utilitaires communs (dans `asteria-scenes-gravite.js`, chargé avant `mondes`) : `planckCieLineaire(K)`, `texturePlanck()` + `GLSL_PLANCK` (`corpsNoir(K)` dans les nuanceurs), `couleurRaies([[nm, poids]])`.

### Non fait
- B1 (tirage commun) : aucune scène passée en `sortieLineaire` (le tirage définitif de l'agent 4 n'était pas encore là pour un avant / après honnête).
- B5 : le ciel de Nimbus n'est pas importé ; l'éclipse a son propre ciel simple. Planètes visibles pendant la totalité : hors champ (le cadre fait ±1,3° au plus), non fait.
- Cartes des lunes réelles (sondes) : non faites (licence non vérifiée hors réseau).
- C12 (transit, fusion de deux trous noirs) : non fait.

## Images générées intégrées (assemblage)

Neuf images (outil de génération d'images d'OpenAI, décembre 2026, retouchées par l'atelier) ont été intégrées : trois cadres (portrait téléphone 1080 × 2340 → 720 × 1560, portrait tablette 1536 × 2048, paysage 16:10 2560 × 1600 → 1920 × 1200), boussole, astrolabe et lunette (512²), cartes de Cinder, Pelagos (1024 × 512) et Mira (512 × 256). Commandes : `python3 -I integrer-images.py asteria-images-cadre.js cadre_portrait_telephone=… cadre_portrait_tablette=… cadre_paysage_tablette=… boussole=… astrolabe=… lunette=…` et `python3 -I integrer-cartes-nyx.py` (scripts du scratchpad du lot : `lot6/work4/`, `lot6/a3/`).
- **Cadrans mesurés** sur les images (les valeurs prévues étaient fausses : les plaques basses peignent de grands cadrans) : téléphone boussole (0,2056 ; 0,9295 ; d 0,278), astrolabe (0,7944 ; …) ; tablette portrait (0,126 ; 0,93 ; d 0,159) et (0,872 ; …) ; paysage 16:10 (0,065 ; 0,88 ; d 0,119) et (0,934 ; …) ; bande basse `bas` 0,134 / 0,133 / 0,156 (paysage : fond de scène `sceneBas` 0,15). Vérifié sur captures à 390 × 844, 412 × 915, 768 × 1024 et 1280 × 800 : les disques animés recouvrent les cadrans peints, la bande de commandes tient dans la plaque. 1600 × 900 garde le cadre d'origine 16:9.
- Cartes de Nyx : la surface texturée remplace la surface procédurale ; Cinder tire ses fissures rougeoyantes côté nuit de la carte.
- Crédit dans l'onglet Sources.

## Poids (C5)

Reçu : 18,4 Mo. Maintenant : **14,64 Mo** (10,32 Mo en gzip : les images WebP ne se compressent pas), dont 13,31 Mo d'images en base64 (soit 10,0 Mo décodés). Gains : textures générées en WebP, cartes et plasma réduits (agents), Barnard 68 sans texture, Orion — M42 supprimé (−0,33 Mo), code mort supprimé (≈ −0,1 Mo), React et Tailwind retirés ; ajouts : les 6 images générées de l'habillage (+0,66 Mo) et les cartes de Nyx (+0,17 Mo). Marge restante estimée sans perte visible : de l'ordre de 0,3 Mo seulement, non prise : ré-encoder les photographies de galaxies en qualité 85 (−0,18 Mo, 37 à 43 dB), minifier les sources JS et CSS (−0,13 Mo, demande un outil de construction que le dépôt n'a pas). Les nébuleuses à préserver n'ont pas été touchées.

## Vérifications de l'assemblage (Chromium sans tête, SwiftShader)

- 29 destinations aux deux tailles (390 × 844 et 1280 × 800), atlas (5 familles + itinéraire de 28 escales), carnet (Réglages, Aide, Sources), instruments de huit destinations, voyage lancé : zéro erreur de console, zéro requête réseau.
- **Nébuleuses conservées** (La nébuleuse, Orion au télescope, Piliers, Lagune, Papillon, Bulle, Tarentule, NGC 3603, Pléiades, Hélice, Crabe) : captures à horloge pas à pas (même nombre d'images, hasard à graine) comparées à la version précédente (HEAD) : **écart nul** (0,00/255 sur la zone de la scène) à 390 et à 1280. Orion — M42, retiré, ne peut plus être comparé.
- Vitesse de la lumière, voyage accéléré ×8 : deux accélérations dans l'escale de 75 s ; la première va jusqu'au saut, la seconde jusqu'à 0,999 c.

## Fragilités
- Variables locales encore minifiées dans les scènes (le paquet reçu n'avait pas ses sources) ; deux classes servent plusieurs familles (`ScenePhotoVolume`, `SceneDiverse`).
- Rien n'est mesuré sur un vrai appareil : cadences prises sous SwiftShader (la nébuleuse H II à 4–7 i/s, les photos en volume à 9–12 i/s en 1280), à comparer entre elles ; tablette non mesurée.
- Les photos en volume chargent leur texture de façon asynchrone : sur une machine très chargée, les premières images d'une destination peuvent rester noires un instant (observé une fois en capture à 1280).
- Cap de destination : `ORDRE_DES_CAPS` garde les anciens rangs ; ne pas le « corriger » sur le nouvel ordre sans accepter que le fond derrière chaque scène change.
- `stars` (les familles stellaires) n'est pas dans l'itinéraire de 40 min (déjà le cas dans le module reçu) ; accessible par l'atlas.
- Orion — M42 : retiré ; sa traversée au pincement a été essayée sur la photo de 1 280 px et écartée (flou blanc au-delà de 0,25).
- Barnard 68 : les étoiles (80 000) sont de 1 à 3 pixels, donc carrées à densité 1 ; le rendu dépend de la définition.
- Le tirage commun (B1) n'est adopté par aucune scène : le compositeur garde ce chemin, inutilisé.
- Collision : la rencontre est calculée dans un Worker (1 à 3 s) ; la frise est grisée jusque-là. Un navigateur sans Worker en blob retomberait sur l'état initial.
- Les liens de l'onglet Sources ouvrent des pages externes dans un nouvel onglet (seule fonction qui sort du fichier, sur action explicite).
- Le petit moteur d'interface ne fait que ce dont la console a besoin (pas de composants à état : l'état est dans `etat`).
- Le fichier autonome pèse 14,6 Mo : lent à ouvrir sur un téléphone d'entrée de gamme ; les gros postes sont les nébuleuses (4,5 Mo, à préserver), les galaxies (2,2 Mo) et les textures de transition (2,1 Mo, JPEG, partagées avec les nébuleuses).

## Lot 8 — Hélios, le Soleil vivant (21/12/2026)
(Depuis le lot 10, Hélios n'est plus une destination ; ce qui suit sur l'accès, le retour et les destinations secondaires est périmé.)

**Ce qui change.** Le Soleil du système solaire n'est plus une boule orange unie : c'est la surface vivante d'Hélios (granulation, taches bipolaires, assombrissement centre-bord, frange chromosphérique, orientation et rotation réelles). Une **seconde touche sur le Soleil** approché, ou le bouton « Plonger dans le Soleil » des Instruments, ouvre **Hélios** (destination secondaire `soleil`) par la transition en hublot ; « Remonter vers le Système solaire » (ou le retour Android, `voyagesBack`) revient au Soleil sélectionné, à la même date. Hélios n'est ni dans l'atlas ni dans l'itinéraire (le Voyage de 40 minutes ne plonge pas : plongée volontaire).

**Ce que montre Hélios** : le Soleil entier (couronne, spicules, protubérances 3D, éruptions spontanées toutes les 20 à 30 s et au bouton), quatre modes de lumière en pastilles (Solaire, H-α, 304 Å, 171 Å), une approche qui va du globe plein cadre **jusqu'aux granules** (gros plan rasant : voir ci-dessous), la **coupe** en octant (cœur, zone radiative, tachocline, zone convective, raccord exact avec la surface), un guide des couches (fiches tutoyées, conventions de lecture : perceptuel, pas physique), un repère « la Terre à l'échelle (1 : 109) » sur demande, l'axe N/S, et à l'arrivée « Le Soleil à sa vraie taille : 109 Terres de large ». La nappe sonore prend le profil `soleil` (très grave, presque sans cloches) et gonfle à chaque éruption (`SonNappe.gonfler`).

**Contrat avec le moteur** (aucun changement du contrat de rendu) : `SceneSoleil` suit `init / resize / update / dispose / onDrag / onPinch / onTap / setOption / getTelemetry`, dessine dans la cible du moteur (bloom à deux échelles et ACES propres à Hélios, alpha porté par la luminance pour laisser voir le fond du voyage), n'embarque pas three.js ni Astronomy Engine. Nouveautés du moteur : `DESTINATIONS_SECONDAIRES` (`parent` : où l'on remonte), `ctrl.demande = { id, options: [[clé, valeur]…] }` (une scène demande d'aller ailleurs : touche, `cmd`), `ctrl.enTransition` (vrai pour la scène d'arrivée tant que le hublot est ouvert : bloom allégé), `ctrl.sonEclat` (0 à 1, lu par la nappe). L'interface gère les destinations secondaires (`destination()`, rang du parent, pas de « cap suivant »).

**Réglages (Instruments)** : modes, Ouvrir le Soleil / Refermer, Éruption, Échelle, Recentrer ; curseurs Coupe, Approche, Activité, Temps ; guide des couches (fiche par couche, conventions) et Flux internes ; date, axe (P) et latitude du centre du disque (B0) affichés. « Éclats lumineux : limités » atténue les éruptions (×0,62) et le halo ; « mouvement réduit » coupe le balancement et accélère la coupe.

**Orientation et temps.** Angle P, latitude B0 et longitude L0 de Carrington viennent de la date d'Astéria (Meeus ch. 29, Astronomy Engine pour la longitude du Soleil) ; la rotation du globe est la longitude L0 elle-même, le temps avance de 0,1 jour par seconde (comme le système solaire) et ralentit pendant la coupe. Rotation différentielle : seules les 8 régions actives dérivent (loi de Snodgrass et Ulrich, dérive bornée à ±12°) ; la texture, elle, tourne d'un bloc (le cisaillement cumulé rayait la surface dans le fichier reçu). Les taches sont d'illustration.

**Corrections par rapport au fichier reçu.** Granulation : la carte R (cellules de Voronoï à sillons noirs épais) est refaite en granules arrondis à sillons fins (`soleil-textures.mjs`) ; en lumière visible les filaments sombres (qui faisaient des fissures) et le réseau chromosphérique sont atténués (filaments de 0,74 à 0,26, réseau chromosphérique de 0,17 à 0,05), ils restent entiers en H-α et 304 Å. Coupe : zoom à l'ouverture 0,76 (au lieu de 0,50), fils de photons deux fois plus discrets, cœur moins brûlé. Étoiles de fond, export, fenêtre Sources, React et Tailwind : non repris.

**Gros plan (essayé, gardé, affiné).** Au-delà du plein cadre (curseur Approche de 66 à 100 %, pincement), la caméra descend de 8,3 à 1,17 rayon. Version affinée (validation du commanditaire : « de la lave craquelée » n'allait pas) : au lieu de mêler les cinq échelles de la carte (leurs sillons s'additionnaient en réseau noir), le gros plan prend **un seul granule dominant** (échelle 5,4) avec deux octaves de détail (10,9 et 22,7) ; les sillons sont amincis (`pow` 0,46) et relevés par un plancher brun-orangé (température 0,34, jamais noirs) ; des points brillants (canal G) y sont ravivés ; exposition et halo baissés. Tout ne joue que pour `uZoom` > 1 : le globe vu de loin, l'arrivée et le système solaire ne changent pas (système solaire : écart 0 ; Hélios : écart de l'ordre du bruit d'une image à l'autre, mesuré avant/avant). Planches avant/après : `helios/p3/planche/`. Limite : texture de 512², le dernier pas reste un peu doux.

**Essai de la couronne d'Hélios sur l'éclipse (avant / après) : écarté.** Carte de couronne mêlée à la couronne procédurale (0,3 à 1,0) : plus de volume mais moins de rayons fins et de bleu ; pas plus beau que l'existant, retiré (planches `helios/p2/cap/planche-eclipse*.png`).

**Textures (avant / après) : sans perte.** WebP avec perte (q 95 à 100) : granulation 20 dB, fibres de plasma 28 dB, couronne 44 dB, écarts jusqu'à 136 sur 255 (les sillons fins ne passent pas, la chroma est sous-échantillonnée) : refusé, les trois cartes sont en WebP sans perte (0,47 + 0,08 + 0,07 Mo).

**Poids.** +1,03 Mo (14,79 → 15,82 Mo) : code 189 Ko (non minifié, comme le reste d'Astéria), cartes 832 Ko en base64 (623 Ko de WebP sans perte).

**Coût d'une image pendant la transition (risque n° 1).** Sous SwiftShader, 390 × 844, qualité Auto : Système solaire sur le Soleil 65 ms par image ; Hélios 85 ms (187 ms avec la coupe ouverte) ; **pendant le hublot 93 à 98 ms** : pas de doublement (les deux scènes se dessinent, mais la qualité adaptative baisse la définition). Repli prévu et en place : la scène d'arrivée allège son bloom (une passe au lieu de deux ou trois) tant que `enTransition` est vrai ; un rendu une image sur deux de la scène d'arrivée a été essayé puis retiré (aucun gain mesuré, saccade visible). Non mesuré sur tablette.

**Vérifié** (Chromium sans tête, SwiftShader) : les 29 destinations + Hélios, 390 × 844, fichier autonome : 0 erreur, 0 requête réseau ; retour Android depuis Hélios (`voyagesBack` → Système solaire, puis `false`) ; glisser, pincer dans les deux sens, double touche (zoom) ; **écart 0** sur 12 nébuleuses, M31 et l'Univers entre la version précédente et celle-ci (horloge, `requestAnimationFrame` et `Math.random` figés, 140 images chacune) ; planche des moments clés à 390 × 844 et 1280 × 800 dans `helios/p2/planche/` (dossier de travail de la session).

**Fragilités.** Rien n'est mesuré sur un appareil réel (cadence, chaleur, perte de contexte) ; la compilation des ~20 programmes d'Hélios se fait à la première image de la scène (quelques centaines de ms au moins) ; le double touche attend 420 ms entre deux touches, une tablette très chargée peut le manquer ; le repère « la Terre » est un point de 1,4 px au plus petit ; le son n'a pas été écouté (seulement démarré sans erreur) ; la dérive des taches n'est pas reportée sur les protubérances ni les foyers d'éruption (bornée à 12° pour cela) ; les noms de classes GLSL sont ceux du fichier reçu (une partie des commentaires a été retirée des nuanceurs) ; l'overlay SVG (axe, Terre, repères des couches) est positionné en pixels de la scène et se recale à chaque redimensionnement, pas pendant une rotation d'écran en cours.

debug.checkShaderErrors = false (gain faible) ; la compilation au départ et aux escales du voyage reste à découper.

## Lot 9 — remplacé par le lot 10
La Terre sous cloche (iframe, hublot, `asteria-terre.js`, `--avec-terre`, partie Terre de l'assembleur) est supprimée. `briques/terre/` reste intact, pour une autre application. De ce lot il reste `materiauTerre` et `materiauAirTerre`, la Terre vue de loin.

## Lot 10 — Un seul système solaire, en ouverture (26/12/2026)
Demandes : `CHANTIER-SYSTEME.md` (fait foi). Astéria s'ouvre toujours sur le Système solaire ; le grand Voyage n'est pas touché.

**Fichiers.** `asteria-scene-systeme.js` (la scène : Système solaire, Nyx, Fabrique), `asteria-echelle.js` (distances), `asteria-accroche.js` (GLOBE : astres vus de près), `asteria-images-ciel.js` (vrai ciel), `asteria-globe.js` (terrain générique, Terre, Lune), `asteria-roches.js`, `asteria-geantes.js`, `asteria-fabrique.js` + `asteria-scene-fabrique.js`, `asteria-confins.js`, `asteria-missions.js`. Chacun a son mode d'emploi en tête. La scène se passe de ceux qui manquent (`MODULES_ASTRES`). Données lourdes : `asteria-*-donnees*.js`, jamais dans `index.html`, demandées après l'ouverture par `chargerDonnees(nom)` (cœur), une à la fois ; l'assembleur et `construire.mjs` les reconnaissent à leur nom.

**Échelle.** Jusqu'à Neptune, la formule de toujours ; au-delà, une courbe qui prolonge valeur et pente (`ECHELLE.scene`) : 50 ua 19,7 unités, 120 ua 25,4, 1 000 ua 57, 100 000 ua 900. Rayons exagérés (`rayonAffiche`), lunes resserrées (`ECHELLE.orbite`), anneaux aux vraies proportions. Système inventé : échelle calculée par `EchelleSysteme` (foyers emboîtés : barycentre, nœuds, étoiles).

**Le zoom, une seule variable.** `targetDistance` (= `zoomFactor` × distance de référence ; le Voyage écrit `zoomFactor`, à garder). `base` = l'astre autour duquel on tourne (null : le centre) ; `cand` = celui que le geste désigne ; `prise` (0 à 1) fait glisser la visée de l'un à l'autre entre `D0` et `D1`. Tout pas de zoom agit sur l'ALTITUDE. Près du sol (`proche`), le nord de l'astre devient le haut, la caméra tourne avec lui, s'incline (`incl`) et ne descend jamais sous `hauteur()` + 1,2 %. `tournerVers` amène du côté du jour. `reculer()` : un cran, appelé par le retour d'Android.

**Origine flottante.** `root.position` = −visée : le monde est centré sur ce qu'on regarde. Ne jamais garder une position monde d'une image à l'autre.

**Temps.** Orientation réelle des astres (Astronomy Engine, pôles UAI) ; lunes verrouillées. Le temps ralentit en approchant (4° de rotation par seconde au plus) ; si l'on choisit une vitesse près d'un astre (`libre`), le globe tourne doucement au lieu de tournoyer.

**Ouverture.** `composerOuverture()` essaie environ 2 500 places de caméra autour de Saturne (10 à 25 ms ici) et note : Saturne entière et anneaux éclairés, Soleil dans l'image, rien qui se superpose, pas de disque noir près du Soleil. Deux planètes alignées avec Saturne peuvent encore se toucher certains jours. Champ de 29°, rendu à 46° dès qu'on recule. Le ciel derrière est le vrai : pas de cœur de la Voie lactée de ce côté.

**Soleil.** `SceneSoleil` (Hélios) n'est plus une destination : la scène la crée en approchant et la pilote (`pilote` : caméra, axe, fondu) ; elle se dessine par-dessus l'image du système. Réglages dans les Instruments, clés préfixées `soleil:`. Jamais pendant le Voyage. De loin, `uEblouir` et `eclatEtoile` font l'étoile éblouissante.

**Mémoire et finesse.** `GLOBE.sobre` par défaut sur Android et écran tactile. Un seul grand terrain en mémoire (reconnu à `metres`), ou la Terre et la Lune. La Terre se prépare d'avance après 5 s de calme (`GLOBE.avance`). Seuils de fondu réglés sur la hauteur de l'écran (`GLOBE.echelle`). Sphères lointaines : 4 finesses selon la taille.

**Page d'essai.** `node construire.mjs --essai --sortie=<fichier>` ajoute `essai-mesurer.js` (bouton « Mesurer »).

**Fragile.** Aucune mesure sur la tablette. `asteria-autonome.html` est suivi par git et n'a pas été refait (il passerait de 16 à 42 Mo) : à décider. `CREDITS` : la fiche de Callisto et la licence DLR (Cérès) n'ont pas été relues.

### Finitions du lot 10 (26/12, après les mesures sur la tablette)
- Gestes : double touche comptée sur l'heure des évènements ; le pincement garde le point visé sous les doigts (`ancrer`, `pointVu`) ; la Terre se présente côté jour avec des terres.
- Anneaux : double touche ou pincement sur l'anneau → `ann` (la distance est alors comptée depuis le point visé, `rayonRepere` = 0).
- Soleil : le bruit simplex par pixel est lu dans un volume (`SOLEIL_GLSL.bruit`), pas et gain réglés sur le grain du simplex : ne pas les changer sans comparer les quatre lumières.
- Géantes : nuages livrés cuits dans `GEANTES_DONNEES.cuit` (couleur + hauteur à demi-finesse). Changer une recette de Jupiter, Saturne, Uranus ou Neptune demande de recuire (`GEANTES.forcer`), sinon rien ne change à l'écran.
- Mondes de roche vus de loin : petites cartes dans `asteria-roches.js` (`ROCHES.loin`), tirées des mêmes données.
- Définition : 36 images/s visées en mouvement, 30 au repos (`QualiteAdaptative.sample`).

**Données (26/12).** Origines et licences : `SOURCES-DONNEES.md`. Outils de cuisson copiés pour mémoire dans `outils/` (chemins absolus vers un ancien dossier de travail, données brutes non gardées). Vénus : bandes sans mesure de Magellan comblées par le voisinage.
**À régler avant toute diffusion : Cérès** (relief et carte du DLR, dont la page légale indique une licence non commerciale et sans modification) : remplacer par une source du domaine public ou retirer le relief. Phobos : même origine, à relire. Callisto : fiche de l'USGS non lue.
