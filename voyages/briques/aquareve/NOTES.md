# Aquarêve — l'atelier du martin-pêcheur (lot Voyages)

Simulation d'aquarelle en WebGL 2 écrite à la main (grille MAC, douze pigments réels en trois couches rendues en Kubelka-Munk, trois papiers), avec un peintre automatique qui peint 22 pages en direct sur la vraie simulation, un atelier libre, trois défis guidés, trois chutes de papier, une comparaison A / B humide et le mode Prisme (spectacles de lumière).

Ouvrir `aquareve-autonome.html` (un seul fichier : feuilles, scripts et images en ligne, `</script` échappé) directement en file:// : aucun accès réseau. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES : ils ne se chargent pas en file://) et marche aussi en file://.

Reconstruire le fichier autonome : `node construire.mjs` (depuis n'importe où ; l'ordre des scripts et des feuilles est lu dans `index.html`, qui reste la seule liste). `node construire.mjs --surveiller` reconstruit à chaque modification. `aquareve-autonome.html` n'est pas versionné (`.gitignore`).

Module reçu : un seul fichier HTML (1,22 Mo), une IIFE de 4 450 lignes, préparé à partir de duels arena.ai ; arena.ai est crédité dans les notes du module pour son origine et ses images. **P0 (cette étape) l'a découpé en sources à rendu identique** : aucune amélioration, seulement le découpage, le tutoiement partout, le titre « Aquarêve », le retrait des textes de fabrication (prénom d'auteur, historique des versions, mentions de manches et de branches, pistes « des duels », nom de l'outil qui a généré les illustrations) et le crédit arena.ai. Analyse du premier temps et plan des lots suivants (M moteur et tableaux, I interface, son et spectacle) : `PLAN.md` dans le scratchpad de la session (`aquareve/PLAN.md`).

## Fichiers (ordre de chargement, celui d'`index.html`)

L'ordre est **celui du fichier d'origine** : les tirages de `Math.random` faits au chargement (seeds des peintres) restent dans le même ordre, ce qui garantit le rendu identique. Seuls `samples` (les vignettes) et `Ambience` (un simple objet) ont été déplacés plus tôt, sans effet.

| Fichier | Rôle | Dépend de |
|---|---|---|
| `index.html` | page : balisage de l'accueil, du dock, des tiroirs, des menus, de l'atelier, des notes, du guide ; licence MIT des briques en commentaire ; liste ordonnée des feuilles et des scripts | — |
| `aquareve-images.css` | deux images en base64 : `--bird` (martin-pêcheur de couverture, 1122×1402, 503 Ko) et `--kit` (planche des huit outils, 660×660) | — |
| `aquareve.css` | feuille de style unique (jetons de couleur, interface, carnet, tiroirs, Prisme), polices système | images.css |
| `aq-simplify.js` | Simplify.js 1.2.4 (BSD-2), réduction des polylignes des spirales ; pose `self.simplify` | — |
| `aq-images.js` | `samples` : 20 vignettes 192×120 (rendus du moteur), par identifiant de page | — |
| `aq-nuanceurs.js` | 13 programmes GLSL ES 3.00 (chaînes `VERT`, `FS_*`) et le bruit psrdnoise (MIT) | — |
| `aq-pigments.js` | `$`, pas de temps, 12 pigments, Kubelka-Munk (`fitK`, `mixCss`), filtre 1 € (`OneEuro`), port de perfect-freehand (`pfStrokePoints`) | — |
| `aq-son.js` | `Sound` (frottement du pinceau, gouttes, clics) et `Ambience` (rivière, averse, oiseaux ; coupée par défaut) | état (à l'exécution) |
| `aq-moteur.js` | `Engine` : simulation, rendu, annulation, sauvegarde .aqm, sonde | nuanceurs, pigments |
| `aq-atelier.js` | état `state`, boîte et godets, outils, pente et capteur, notes, fichiers, papiers, ouverture des chutes | moteur, pigments, son |
| `aq-etudes.js` | cadrage de la feuille, trois études construites en code, cycle des études, `startBlank`, `startStudy` | atelier |
| `aq-gestes.js` | pointeurs, trait, navigation à deux doigts, clavier | études |
| `aq-chutes.js` | trois chutes de papier (second moteur) | atelier |
| `aq-carnet.js` | `CARNET`, peintres (`makePainter`), versions A / B humides, contemplation, `initCarnet` | gestes, études |
| `aq-prisme.js` | `Psy` : spectacle de trois tableaux de lumière et atelier libre | carnet |
| `aq-boucle.js` | boucle d'image `frame`, repli sans WebGL, `boot()` | tous (appelé en fin) |
| `aq-etudes-donnees.js` | actions minutées (`makeStrokeAction`…), `STUDIES`, `SPRING`, charges `P` et `M` | — |
| `aq-scenes.js` | masques de scène, `wash`, `stroke`, partitions du printemps (`riverBook`, `makeSpringScene`), masques et spirales de Prisme, `embellish`, `prism()` | études-données |
| `aq-accueil.js` | album, liste des pages, `launch`, icônes, onglets, dock, tiroirs, guide, défis, `edition()`, `front()` | scènes, images |
| `aq-demarrage.js` | instantané du document (pour « Enregistrer ce HTML autonome ») puis `boot()` | tous |
| `construire.mjs` | assemblage et contrôles | — |
| `banc/` | banc de rendu identique (voir plus bas) | — |

Les noms sont ceux du fichier reçu (anglais pour le code, français pour l'interface). Le code n'a plus d'enveloppe : les déclarations de premier niveau sont **globales** et partagées. Les noms courts (`$`, `P`, `M`, `state`, `cur`, `mode`, `pid`, `nav`, `ch`, `cc`, `fx`, `fy`, `mark`, `look`, `stroke`, `poly`, `tab`, `step`, `front`, `early`, `answer`, `prism`) sont visibles de tout script de la page : **préfixer les ajouts**, et renommer ces noms avant de charger une brique voisine qui les utiliserait (`../regie`, `../son`, `../pilotage`…). Un nom déclaré deux fois casse la page : `construire.mjs` colle les scripts bout à bout et refuse l'assemblage en cas de doublon.

## Pour les deux agents suivants

- **M (moteur et tableaux)** : `aq-nuanceurs.js`, `aq-moteur.js`, `aq-pigments.js`, `aq-scenes.js`, `aq-etudes.js`, `aq-etudes-donnees.js`, `aq-carnet.js` (peintres), `vignettes.mjs` à écrire (les vignettes de `aq-images.js` sont des rendus du moteur).
- **I (interface, son, spectacle)** : `index.html`, `aquareve.css`, `aq-accueil.js`, `aq-atelier.js`, `aq-gestes.js`, `aq-prisme.js`, `aq-son.js`, `aq-chutes.js`, `aq-boucle.js`.
- Le code est dense et peu commenté dans sa seconde moitié (`aq-scenes.js`, `aq-accueil.js`) : lignes très longues, plusieurs instructions par ligne.
- `IS_MOBILE` (dans `aq-atelier.js`) lit le user-agent : un iPad récent se déclare « Macintosh » et prend les grilles de bureau (448 / 608), les plus lourdes. Défaut connu, non corrigé en P0.
- Les compositions de scène sont en coordonnées normalisées 0-1 sans tenir compte du format : en portrait, soleil, lune et héron deviennent des ovales verticaux. Non corrigé en P0.
- « Enregistrer ce HTML autonome » (`notes-save`) clone `savedDocument` pris avant `boot()` : avec `index.html` le fichier enregistré garde des `<script src>` ; avec `aquareve-autonome.html` il est complet.
- Les tirages de `Math.random` se font dans l'ordre d'exécution (graines des actions et des peintres) : changer l'ordre des fichiers ou des appels change les tirages donc les images.

## Banc de rendu identique (`banc/`)

Banc déterministe : `Math.random` à graine, faux `requestAnimationFrame`, `performance.now`, `Date.now`, `setTimeout` et `setInterval` à pas fixe (`init.js`), transitions CSS coupées, gestes simulés par événements pointeur horodatés avec l'horloge simulée. Playwright préinstallé (`require('playwright')`, `chromium.launch()` sans option).

- `node banc/run.mjs <ref|new|auto> <m|t> <dossier> [pages|libre|defis|panneaux|long|tout] [k/n]` : `m` = 390×844, `t` = 1280×800. `ref` lit `banc/_ref/aquareve-ref.html` (le fichier reçu, à copier ; ignoré par git), `new` lit `index.html`, `auto` lit l'autonome.
- `banc/tout.sh <ref|new|auto> <dossier>` : tout, quatre processus en parallèle, deux formats.
- `python3 -I banc/comparer.py <avant> <après> [sortie.tsv]` : écart de pixels de chaque capture et empreinte du canvas de la feuille.
- Cas : les 22 pages peintes à 6 s et 20 s du peintre (images simulées à 10 i/s) et, en 1280, 60 s sur quatre pages ; atelier libre (traits, pipette, séchage) ; les six pages du guide et les trois défis pas à pas ; panneaux (onglets de l'accueil, trois tiroirs, Atelier et ses quatre réglages, notes, chutes, pente, A / B, panneaux de Prisme).
- `node banc/globales.mjs` : liste des déclarations globales (section suivante, générée).

## Globales de premier niveau (générées par `node banc/globales.mjs`)

- `aq-simplify.js` : 
- `aq-images.js` : samples
- `aq-nuanceurs.js` : VERT PSRD FS_PAPER FS_BLUR FS_COPY FS_BRUSH FS_VEL FS_ADV FS_WATER SETTLE_TEMPLATE FS_OPTICS FS_PROBE FS_POINT FS_RENDER FS_PSY
- `aq-pigments.js` : $ STEP_HZ SIM_RATE DT_SIM PIG_RAW s2l l2s hexLin kmReflect fitK PIGMENTS cssLin mixCss PIG_CSS PIG_CSS_DARK KM_MATS PROP OneEuro pfStrokePoints
- `aq-son.js` : Sound Ambience
- `aq-moteur.js` : Engine
- `aq-atelier.js` : IS_MOBILE engine sound state clamp vibrate loadNew vecDist unitVec selectWater selectPig wakePan refreshPans wellCss refreshWells refreshTools refreshUI panGrad buildBox interactPan addPartToWell addWaterToWell onWellTap TOOLNAMES setTool syncSlider closeMenus tiltEl updateBead flatTilt tiltDrag lastTiltTap tiltFromPointer tiltUp sensor sensorEvent stopSensor startSensor interruptForTilt fillPigTable fmt updateDiag openNotes closeNotes toastTimer toastCb toast ask download stamp headerMeta applyHeader syncSeg chutes chutesEngine openChutes closeChutes
- `aq-etudes.js` : canvas CYCLE capT captionShow paperOf maxDimFor sheetOptions cellRef ZERO12 combineLoad enq buildLeafMask createBlueStudy createLeavesStudy createFingerStudy startNextCycle interruptStudy startBlank startStudy requestStudy
- `aq-gestes.js` : pointers mode pid swallowPid deferT deferOrigin cur nav panPt fx fy liftPx brushRadiusCells absorbRadius pipetteRadius absorbCmd startStroke advanceStroke finishStroke startNav onUp
- `aq-chutes.js` : cc ch chPid chBandGeom chEmit chUp
- `aq-carnet.js` : CARNET CARNET_WORKS cClose cOpen cSay cStatus cProgress updateCarnetUI startWork cGuard pausePainter takeHand toggleProtect makePainter cSaveWet cVersion cCompare cSplit cQuitCompare cResume cContemplate startNextCarnet initCarnet
- `aq-prisme.js` : PSY_CHARGES PSY_NAMES PSY_POST_DEFAULT Psy psyCharge psyOptions psyStatus psyShowStatus psySay psyProgress psyPost psyButtons psyEnq psyStroke psyRect psyDrop psyAbsorb psyTilt buildPsyTableau1 buildPsyTableau2 buildPsyTableau3 psyOpenPanel startPsyShow startPsyAtelier togglePsyPause psyNext psyPrev setPsyCharge togglePsyFx initPsy
- `aq-boucle.js` : lastNow lastDiag probeT sleepCount cUiT frame showFallback boot
- `aq-etudes-donnees.js` : evalCubic makeStrokeAction makeDropAction makeTiltAction makeDryAction STUDIES SPRING P M
- `aq-scenes.js` : colorMask poly pathFill ellipseMask sceneMasks wash stroke makeSpringScene psychedelicMasks hueLoad spiralPoints startPsyScene riverBook embellish prism
- `aq-accueil.js` : album savingPlate rememberPlate grandTour autoStart nature touched rainbow marks hideLater wakeLock pages look resetScene mark applyShield answer early unveil changePage choose launch pendingPage autoClock task drawerKey readyUI findAll marksSVG ico stopCountdown startCountdown tab toolnames how sprite syncDock fold openDrawer cleanupUI helpPages experiments guidePage showHelp step onGesture edition front
- `aq-demarrage.js` : savedDocument

## Licences des briques open source repérées

Aucune bibliothèque d'affichage, aucune police embarquée (polices système). Les notices sont dans le code et dans la fenêtre « Notes » du module.

| Brique | Licence | Où | Suite |
|---|---|---|---|
| psrdnoise2 (S. Gustavson, I. McEwan, 2021) | MIT | `aq-nuanceurs.js` (notice en commentaire), `index.html` | bruit du papier et des fibres |
| Simplify.js 1.2.4 (V. Agafonkin) | BSD-2 | `aq-simplify.js` (notice en tête) | réduction des polylignes des spirales |
| perfect-freehand (Stephen Ruiz Ltd, 2021) | MIT | `aq-pigments.js` (`pfStrokePoints`, notice en commentaire), `index.html` | interpolation des points du tracé |
| Filtre 1 € (Casiez, Roussel, Vogel, CHI 2012) | algorithme réécrit (références BSD) | `aq-pigments.js` (`OneEuro`) | lissage du doigt, aucune licence de code à joindre |
| Wet Edge (lambentLogic) | MIT (dépôt à vérifier) | méthode adaptée, notice dans `index.html` | MAC, jamming, ménisque : créditer la méthode |
| Curtis et coll., SIGGRAPH 1997 | article | modèle à couches, Kubelka-Munk | citer |

`LICENCES.txt` rassemble les textes (MIT du commentaire d'`index.html`, BSD-2 de Simplify.js).

## Contrôle de P0

Avant / après pixel à pixel, ancien fichier reçu (`banc/_ref`) contre `index.html`, puis contre `aquareve-autonome.html` :

- **Découpage seul** (avant les retouches de texte) : 182 captures par format (`m` 390×844 et `t` 1280×800 cumulés : 22 pages peintes à 6 s et 20 s, 4 pages à 60 s, atelier libre, guide, trois défis, panneaux). Empreinte du canvas de la feuille identique partout où elle est lue ; pixels de la page identiques sauf un bruit de rastérisation du navigateur (≤ 0,07 % des pixels, écart ≤ 27 sur 255, bords des éléments arrondis, présent aussi entre deux exécutions du même code, sans lien avec le code).
- **Après les retouches de texte** : les seuls écarts au-delà de ce bruit sont les zones de texte changées (légende de l'atelier psychédélique, fenêtre des chutes, panneau A / B, note du menu des études) : le canvas de la feuille reste identique.
- **Fichier autonome** : identique à `index.html` (libre ; 60 s sur isle, trait bleu, Prisme I, héron).
- Zéro erreur et zéro avertissement console (hors messages du pilote GPU logiciel), zéro requête réseau.
- Tableaux et captures : scratchpad de la session, `aquareve/p0/` (`t1` = découpage seul, `t2` = après textes, `t3` = autonome).

