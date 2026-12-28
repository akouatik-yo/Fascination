# Aquarêve — l'atelier du martin-pêcheur (lot Voyages)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/aquareve/<fichier>` les rend.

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
| `../artifice/compositeur.js` | brique : le compositeur générique (frise de « Mon tableau ») ; chargé avant tout script qui touche au DOM | — |
| `../son/sortie.js`, `../son/nappe.js` | briques : sortie audio commune (limiteur, plein air), nappe d'eau de la rivière | — |
| `../son/analyse-son.js`, `../son/musiques.js` | briques : analyse en direct (Prisme sur la musique), musiques de l'appareil | — |
| `../regie/etats.js`, `../regie/regie.js` | briques : la régie en direct de Prisme | — |
| `../inclinaison/inclinaison.js` | brique : la pente au capteur et au doigt (A2, tirée d'ici) | — |
| `aq-son.js` | `Sound` (pinceau, gouttes, sel, vaporisateur, gomme) par la sortie commune ; `Ambience` : la rivière (coupée par défaut) | briques son, état (à l'exécution) |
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
| `aq-accueil.js` | album, liste des pages, `launch`, icônes, onglets, dock, tiroirs, guide, défis, `edition()`, `front()`, parole du peintre, page tournée | scènes, images |
| `aq-seance.js` | « Mon tableau » : la séance notée, posée sur la frise du compositeur, rejouée | compositeur, atelier |
| `aq-demarrage.js` | instantané du document (pour « Enregistrer ce HTML autonome ») puis `boot()` | tous |
| `construire.mjs` | assemblage et contrôles | — |
| `banc/` | banc de rendu identique (voir plus bas) | — |

Les noms sont ceux du fichier reçu (anglais pour le code, français pour l'interface). Le code n'a plus d'enveloppe : les déclarations de premier niveau sont **globales** et partagées. Les noms courts (`$`, `P`, `M`, `state`, `cur`, `mode`, `pid`, `nav`, `ch`, `cc`, `fx`, `fy`, `mark`, `look`, `stroke`, `poly`, `tab`, `step`, `front`, `early`, `answer`, `prism`) sont visibles de tout script de la page : **préfixer les ajouts**, et renommer ces noms avant de charger une brique voisine qui les utiliserait (`../regie`, `../son`, `../pilotage`…). Un nom déclaré deux fois casse la page : `construire.mjs` colle les scripts bout à bout et refuse l'assemblage en cas de doublon.

## Pour les deux agents suivants

- **M (moteur et tableaux)** : `aq-nuanceurs.js`, `aq-moteur.js`, `aq-pigments.js`, `aq-scenes.js`, `aq-etudes.js`, `aq-etudes-donnees.js`, `aq-carnet.js` (peintres), `vignettes.mjs` à écrire (les vignettes de `aq-images.js` sont des rendus du moteur).
- **I (interface, son, spectacle)** : `index.html`, `aquareve.css`, `aq-accueil.js`, `aq-atelier.js`, `aq-gestes.js`, `aq-prisme.js`, `aq-son.js`, `aq-chutes.js`, `aq-boucle.js`.
- Le code est dense et peu commenté dans sa seconde moitié (`aq-scenes.js`, `aq-accueil.js`) : lignes très longues, plusieurs instructions par ligne.
- `IS_MOBILE` (dans `aq-atelier.js`) lisait le user-agent : un iPad récent se déclare « Macintosh » et prenait les grilles de bureau (448 / 608). Corrigé au lot I (voir plus bas).
- Les compositions de scène sont en coordonnées normalisées 0-1 sans tenir compte du format : en portrait, soleil, lune et héron deviennent des ovales verticaux. Non corrigé en P0.
- « Enregistrer ce HTML autonome » (`notes-save`) clone `savedDocument` pris avant `boot()` ; depuis `index.html`, il passe par `aq-sources.js` (lot I, voir plus bas) : le fichier est complet dans les deux cas.
- Les tirages de `Math.random` se font dans l'ordre d'exécution (graines des actions et des peintres) : changer l'ordre des fichiers ou des appels change les tirages donc les images.

## Banc de rendu identique (`banc/`)

Banc déterministe : `Math.random` à graine, faux `requestAnimationFrame`, `performance.now`, `Date.now`, `setTimeout` et `setInterval` à pas fixe (`init.js`), transitions CSS coupées, gestes simulés par événements pointeur horodatés avec l'horloge simulée. Playwright préinstallé (`require('playwright')`, `chromium.launch()` sans option).

- `node banc/run.mjs <ref|new|auto> <m|t> <dossier> [pages|libre|defis|panneaux|long|tout] [k/n]` : `m` = 390×844, `t` = 1280×800. `ref` lit `banc/_ref/aquareve-ref.html` (le fichier reçu, à copier ; ignoré par git), `new` lit `index.html`, `auto` lit l'autonome.
- `banc/tout.sh <ref|new|auto> <dossier>` : tout, quatre processus en parallèle, deux formats.
- `python3 -I banc/comparer.py <avant> <après> [sortie.tsv]` : écart de pixels de chaque capture et empreinte du canvas de la feuille.
- Cas : les 22 pages peintes à 6 s et 20 s du peintre (images simulées à 10 i/s) et, en 1280, 60 s sur quatre pages ; atelier libre (traits, pipette, séchage) ; les six pages du guide et les trois défis pas à pas ; panneaux (onglets de l'accueil, trois tiroirs, Atelier et ses quatre réglages, notes, chutes, pente, A / B, panneaux de Prisme).
- `node banc/globales.mjs` : liste des déclarations globales (section suivante, générée).

## Globales de premier niveau (générées par `node banc/globales.mjs`)

Les briques (`../…`) sont enveloppées : elles ne posent que leur global (`COMPOSITEUR`, `SORTIE_AUDIO`, `NAPPE`, `ANALYSE_SON`, `MUSIQUES`, `ETATS`, `REGIE`, `INCLINAISON`).

- `aq-simplify.js` : 
- `aq-images.js` : samples AQ_MOTIFS
- `aq-nuanceurs.js` : VERT PSRD FS_PAPER FS_BLUR FS_COPY FS_BRUSH FS_VEL FS_ADV FS_WATER SETTLE_TEMPLATE FS_OPTICS FS_PROBE FS_POINT FS_RENDER FS_RUB FS_PSY
- `aq-pigments.js` : $ STEP_HZ SIM_RATE DT_SIM PIG_RAW s2l l2s hexLin kmReflect fitK PIGMENTS cssLin mixCss PIG_CSS PIG_CSS_DARK KM_MATS PROP OneEuro pfStrokePoints
- `../artifice/compositeur.js` : 
- `../son/sortie.js` : 
- `../son/nappe.js` : 
- `../son/analyse-son.js` : 
- `../son/musiques.js` : 
- `../regie/etats.js` : 
- `../regie/regie.js` : 
- `../inclinaison/inclinaison.js` : 
- `aq-son.js` : Sound Ambience
- `aq-moteur.js` : qualiteAppareil AQ_APPAREIL Engine
- `aq-atelier.js` : IS_MOBILE engine sound state clamp vibrate loadNew vecDist unitVec selectWater selectPig wakePan refreshPans wellCss refreshWells refreshTools refreshUI panGrad buildBox interactPan addPartToWell addWaterToWell onWellTap TOOLNAMES setTool syncSlider closeMenus tiltEl updateBead inclin flatTilt stopSensor startSensor interruptForTilt fillPigTable fmt updateDiag openNotes closeNotes nettoyerClone chargerSources enLigneDepuisSources enregistrerAutonome toastTimer toastCb toast ask download stamp headerMeta applyHeader syncSeg chutes chutesEngine openChutes closeChutes
- `aq-etudes.js` : canvas CYCLE capT captionShow paperOf maxDimFor sheetOptions cellRef ZERO12 combineLoad enq buildLeafMask createBlueStudy createLeavesStudy createFingerStudy startNextCycle interruptStudy startBlank startStudy requestStudy
- `aq-gestes.js` : pointers mode pid swallowPid deferT deferOrigin cur nav panPt fx fy liftPx brushRadiusCells absorbRadius pipetteRadius absorbCmd startStroke advanceStroke finishStroke startNav onUp OUTILS_NEUFS outilPas moteurOutil outilNeuf frotterGomme
- `aq-chutes.js` : cc ch chPid chBandGeom chEmit chUp
- `aq-carnet.js` : CARNET CARNET_WORKS cClose cOpen cSay peintreDit cStatus cProgress updateCarnetUI startWork cGuard pausePainter takeHand toggleProtect makePainter AQ_PAROLES aqParoles AQ_SOMMAIRE cSaveWet cVersion cCompare cSplit cQuitCompare cResume cContemplate startNextCarnet initCarnet
- `aq-prisme.js` : PSY_CHARGES PSY_NAMES PSY_POST_DEFAULT Psy psyCharge psyOptions psyStatus psyShowStatus psySay psyProgress psyPost psyButtons psyEnq psyStroke psyRect psyDrop psyAbsorb psyTilt buildPsyTableau1 buildPsyTableau2 buildPsyTableau3 psyOpenPanel startPsyShow startPsyAtelier togglePsyPause psyNext psyPrev setPsyCharge togglePsyFx initPsy psyVolet psyReplier psyEnPlace psyRegieObj psyRegieNiveau PSY_ECLAIRAGES PSY_GESTES psyRegie psyRegieActif psyRegieClavier psyMod psyMusique PSY_STYLES initPsyMusique psyMusiqueArreter psyMusiqueSource psyVivant psyGarde
- `aq-boucle.js` : lastNow lastDiag probeT sleepCount cUiT frame qualiteT qualiteDit qualiteVeille showFallback boot
- `aq-etudes-donnees.js` : evalCubic makeStrokeAction makeDropAction makeTiltAction makeDryAction STUDIES P M
- `aq-scenes.js` : colorMask aqFlouAlpha poly pathFill ellipseMask aqPoseSousBois sceneMasks wash stroke makeSpringScene psychedelicMasks hueLoad spiralPoints startPsyScene AQ_FORMAT_REF aqIso aqIsoAt aqTraceurs AQ_ENCRES aqCharge aqPartition AQ_HERON aqHeronPose riverBook aqPolaire aqRond aqMap aqGoutte aqSouleve aqCielRenverse aqFleurDeFeu embellish prism aqRepere aqChemin aqMartin aqAverse aqCourant AQ_PAGES_NEUVES aqMotifImages aqImageMotif aqNuancierCache aqNuancier aqLab aqMelangePour aqNomTeinte aqMotif aqMotifPartition aqEtudeMinutee aqTableau
- `aq-accueil.js` : album savingPlate rememberPlate grandTour autoStart nature touched rainbow marks hideLater wakeLock PAGES_REPLI PRISME_FX pages look resetScene mark applyShield answer early unveil changePage choose launch pendingPage autoClock task drawerKey readyUI findAll marksSVG ico stopCountdown startCountdown tab toolnames OUTILS_ORDRE how sprite syncDock fold openDrawer cleanupUI helpPages experiments guidePage showHelp step onGesture edition front paroleOn paroleDerniere paroleT parolePeintre syncParole pageTournee majDockH motifRef
- `aq-seance.js` : seance SEANCE_PISTES SEANCE_MAX seanceCompacter seanceDecompacter seanceMaintenant seanceAjouter seanceDebutGeste seanceNoter seanceFinGeste seanceNouvelle seanceDuree seanceArreterMinuteries seanceJouer seanceAller seanceCreer seanceOuvrir seanceFermer mtMaj initSeance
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


## Lot I — interface, son, spectacle

**Entrées réunies (C3)** : le menu Études (quatre entrées) est supprimé, le bouton Études ouvre l'onglet Études du carnet ; « Ma feuille » n'apparaît qu'une fois une feuille ouverte (une seule entrée vers la feuille vierge : « Peindre librement ») ; le couvercle mort (« La boîte en fer ») est retiré du balisage, du code et de l'instantané. Pages en double retirées de la liste : « L'Isle, carnet de rive » (fondue dans l'Isle au petit matin), « Les poches d'eau » (dans le trait bleu), « Pinceau iridescent » (devenu la charge **Iridescent** de l'atelier). Prisme garde huit pages : six tableaux, **l'Atelier de lumière** et **La lumière en direct** (régie et musique). La liste vient du sommaire du moteur (`AQ_SOMMAIRE`, aq-carnet.js) plus les cinq pages fx de Prisme ; un quatrième onglet, **Motifs**, montre « D'après le motif » (vignette : l'image de référence). Toute page peinte se lance par `aqTableau(id)` (repli sur l'ancien aiguillage si elle manque). Printemps 9, Études 6, Prisme 8, Motifs 6 : 29 pages. `banc/run.mjs` lit désormais la liste des pages dans la page elle-même.

**Prisme (C7, B3, B4)** : le panneau a trois volets (Lumière, Régie, Musique) ; en portrait c'est un tiroir bas posé au-dessus de la boîte (46 % de la hauteur au plus), **repliable** en une bande (toucher la feuille le replie au lieu de le fermer). Le bouton Prisme **pose la lumière sur la feuille en cours** (`psyEnPlace()` : rien n'est effacé, le peintre continue s'il peignait) au lieu de renvoyer à l'accueil.
- **Régie** (`../regie/regie.js`) : huit éclairages (le nœud, la rivière, le jardin, l'eau nue, néon, rosace, marée, braises : réglages du post-traitement mélangés en fondu par `etats.js`, bascules pour kaléidoscope, miroir, flux et côtés) et quatre gestes (gouttes de cristal, auréoles, une vague de couleur, coulure) ; niveau général (multiplie l'intensité), noir général (voile noir en 0,8 s), Prise et Rejouer, clavier (1–9, A–Z, espace, B ; seulement quand le volet Régie est ouvert : sinon les touches restent celles de l'atelier), MIDI et apprentissage. Couleurs de la brique (pensée pour un fond sombre) reprises par variables sur le papier clair.
- **Musique** : musique de l'appareil (`musiques.js`, quatre styles : Intime, Disco cosmique, Électro-symphonique, House mélodique), un fichier de l'appareil, ou le micro (écouté, jamais renvoyé aux haut-parleurs). Analyse en direct (`analyse-son.js`, 30 trames/s) : les graves gonflent la pulsation, les attaques font flamber le halo et avancer le temps de la lumière, les aigus ouvrent les franges ; sur les temps forts, une goutte de cristal tombe (une toutes les 0,45 s au plus, case à cocher) ; curseur Réaction ; pouls et tempo affichés. La musique s'arrête et le noir se lève en quittant Prisme.

**Son (B1, B2)** : tout passe par la sortie commune (plein air discret, espace 14 %, compresseur 28, limiteur à −1,5 dBFS, plafond strict). La **rivière** remplace l'ancienne ambiance : nappe d'eau (`nappe.js`, réglée en surface) qui suit le débit mesuré par la sonde (eau mobile, plus le peintre qui travaille), glouglous (bulles qui montent, plus nombreuses quand l'eau coule), averse fine qui monte quand une goutte tombe (« plic » à chaque goutte du peintre, de la pipette, du vaporisateur ; une toutes les 60 ms au plus), oiseaux en courtes phrases, papier qui craque. Quatre profils : rivière claire (Isle, héron, pages par défaut), sous-bois (plus sourd, plus d'oiseaux), averse (ciel), Prisme (eau profonde, sans oiseaux). **Toujours coupée par défaut** (Atelier → Confort → Ambiance). Sons nouveaux : sel (grains qui tintent), vaporisateur (souffle), gomme frottée.
Mesuré hors ligne (`node banc/son.mjs`, 14 s, `OfflineAudioContext`) : Isle −24,2 LUFS, crête −10,1 dBFS ; sous-bois −27,4 ; averse −25,5 ; Prisme −29,2 ; avec pinceau, sel, vaporisateur, gomme et clics −24,1 LUFS, crête −10,0 ; **zéro échantillon écrêté**, aucune valeur non numérique ; le débit s'entend (+3 à +4 LU de 4 à 9 s, quand l'eau coule). Doux, comme voulu ; **non écouté**.

**Outils neufs (C8, côté interface)** : Sel, Vaporisateur, Gomme de réserve, Éponge dans le tiroir des outils (planche 4 × 3 : quatre images neuves dans le style de la planche d'origine) ; « Frotter la gomme » quand la gomme est choisie. Les gestes appellent le moteur (`engine.sel`, `engine.vaporiser`, `engine.gomme`, `engine.frotterGomme`) ; à défaut, le vaporisateur pose de fines gouttes d'eau claire et l'éponge une absorption large (commandes existantes).

**Le peintre qui parle** : à toutes les pages, chaque phrase du peintre (événement `aq-peintre` de `peintreDit`, et à défaut le journal : `cSay` → `state.study.log`, `psySay` → `Psy.log`) s'affiche en une ligne en bas de la feuille et s'efface (3 à 9 s selon sa longueur) ; rien pendant un geste ; désactivable (Atelier → Confort → « Le peintre parle », gardé sur l'appareil).

**Contemplation (C13)** : compte à rebours de la couverture en bandeau lisible avec une barre qui se vide (« Le carnet se feuillette tout seul dans 12 s · Rester ici ») ; en lecture en boucle, la page suivante arrive comme une page tournée (glissé et rotation de 1,4 s), sans écran vide.

**Qualité adaptative (C2, côté interface)** : qualité de départ « Fluide » si `AQ_APPAREIL.niveau` le conseille (téléphone modeste) ou en rendu logiciel ; si la feuille peine (moins de 22 images/s pendant 5 s de travail, `AQ_APPAREIL.conseil`), une seule proposition de passer en « Fluide » (grille légère dès la feuille suivante).

**Accueil en paysage** : la couverture large (`--bird-paysage`, 1600 × 900) en fond de l'accueil et en page de garde au-delà de 900 px de large. **D'après le motif** : la vignette « Le motif » (en haut à gauche) montre l'image de référence (`state.study.motif.src`) ; la toucher l'agrandit ou la replie.

**Divers** : Notes sans diagnostic tant qu'aucune feuille n'est peinte (C15) ; « Photo sans les commandes (H) » (B8) ; pente par la brique `../inclinaison/` (A2) ; `IS_MOBILE` prend `qualiteAppareil()` du moteur quand elle existe, sinon le user-agent **et** l'écran tactile d'un « Macintosh » (iPad récent) (C2).

**Enregistrer ce HTML autonome** donne un fichier complet même depuis `index.html` : `construire.mjs` écrit aussi `aq-sources.js` (la page assemblée sous forme de chaîne, non versionnée), que `index.html` charge à la demande ; sans lui, en http, les feuilles et scripts sont relus et mis en ligne ; en file:// sans assemblage, un message dit de lancer `node construire.mjs`. Vérifié : 1,56 Mo, aucun `<script src>`, aucune feuille liée, le fichier enregistré s'ouvre seul sans erreur ni requête.

**Mon tableau (B5)** — `aq-seance.js` : pendant que tu peins, chaque geste (commandes du moteur compactées, à leur heure), chaque pente lâchée, chaque séchage est noté (400 gestes au plus ; remis à zéro à chaque page) ; Atelier → Fichiers → « Mon tableau » ouvre un tiroir bas sombre avec la frise du compositeur générique (pistes Traits, Gouttes et outils, Pente, Séchage) : déplacer, étirer, dupliquer, supprimer, annuler ; **Rejouer** repart d'une feuille neuve et rejoue la séance à son heure ; le programme est gardé sur l'appareil (clé `voyages-aquareve-tableau`). Les grains de sel (posés par `engine.sel`, hors file de commandes) et « Frotter la gomme » sont notés et rejoués aussi.

**Vérifier** : `node banc/vues.mjs <new|auto> <m|t> <dossier>` (quinze vues : couverture, onglet Prisme, outils, vaporisateur, Atelier, Prisme sur place, parole sur l'Isle, Prisme et ses trois volets, replié, notes, Mon tableau et sa séance rejouée) ; `node banc/son.mjs` (mesures du son).

## Lot M — moteur et tableaux (18/12/2026)

**Composer dans le format réel** (fin des ovales en portrait). Les tableaux étaient dessinés pour une feuille 1,6:1 en coordonnées 0-1. Désormais les *positions* restent relatives à la feuille (bandes de ciel, d’eau, de rive) et les *formes* (soleil, lune, héron, feuille de chêne, cristal, fleur, spirales, galets…) gardent leurs proportions physiques, à une taille relative au petit côté : `aqIso(eng)` (facteurs `fx`/`fy`, identité en 1,6:1, et `rx`/`ry` du cercle vrai), `aqIsoAt(g, iso, ax, ay, s, fn, bx, by)` (place un dessin 1,6:1 ailleurs, à ses proportions), `aqTraceurs(eng)` (les gestes de masque du peintre, corrigés : `oval`, `line`, `curve`, `cloud`, `taper`, `twig`, `waves`, `speckle`, `at`, `cutout`), `aqPolaire`, `aqRond`, `aqMap` (mêmes transformations pour les traits au pinceau), `aqRepere` (repère local d’une figure). En 1,6:1 le rendu des pages d’origine est inchangé. Le post-traitement Prisme (`FS_PSY`) travaille dans un repère isotrope : le kaléidoscope reste rond en portrait.

**Partitions** : `aqPartition(id, passes, o)` généralise la technique de « L’Isle au petit matin » (un masque par passe, couleur posée par bandes qui balaient la feuille). Passe : `{ name, color (nom d’AQ_ENCRES ou [pigment, part…]), fn(g, T), water, sec, tilt, dit, devant, pr, flou, dir, bandes, apres(q, e, T) }` ; option `reserve(g, i, n, q)` (réserves communes, sauf passes `devant`), `chaque(S, dt)`, `fin`. `colorMask(eng, dessin, flou)` adoucit un masque (flou de boîte, pour le mouillé sur mouillé). `riverBook` (Isle, héron, Après la pluie) est réécrit dessus.

**Point d’entrée unique** : `aqTableau(id)` crée le tableau de toute page peinte (la feuille étant prête), avec embellissements, paroles et progression ; `makeSpringScene`, `makePainter` délèguent (les anciens « peintres parlants » isle/wood, code mort, sont supprimés : leurs phrases sont passées dans les partitions). `AQ_SOMMAIRE` (aq-carnet.js) liste les pages par onglet. Alias : `river` → `isle`, `s0` → `blue`.

**Pages** : l’Isle reprend les reflets brisés en traits du « carnet de rive » (doublon fondu) ; le héron est magnifié (silhouette posée selon le format et plus élancée en portrait, ombre du plumage côté opposé à la lumière, dessous de l’aile, reflet tremblé réservé dans l’eau, joncs devant les pattes, bec et pattes dorés) ; « Le ciel renversé » est refait (une mare vue d’en haut : ciel bleu au fond de l’eau, nuages soulevés à l’éponge, soleil réservé, cimes et troncs renversés, ronds dans l’eau, feuilles flottantes et leur ombre) ; « La fleur de feu » est refaite (nuit d’outremer granuleuse, étoiles réservées et soulevées au doigt, rive lointaine, eau noire et colonne de lune, fleur mouillé sur mouillé du jaune au rouge, cœur sombre, braises réservées) ; « Le sous-bois » place sa feuille, son quartz et son escargot ; « Le trait bleu » reprend les poches d’eau et la pente des « Poches d’eau » (doublon fondu) ; Prisme p0-p2 en cercles vrais, plus grands en portrait. **Nouvelles** : « Le martin-pêcheur » (`martin`), « L’averse » (`averse` : vaporisateur, gouttes en chaîne, éclaircie, arc), « Le courant » (`courant` : galets à la gomme de réserve, pigments qui coulent sur une pente qui oscille, sel, gomme frottée à la fin), et **« D’après le motif »** : six pages `motif-rive`, `motif-moulin`, `motif-sous-bois`, `motif-prairie`, `motif-nenuphars`, `motif-martin` (`aqMotif` : l’image de référence `AQ_MOTIFS` est recadrée autour de son foyer, réduite à ses grandes masses, découpée en cinq valeurs du clair au foncé et en familles de couleurs ; chaque glacis est un mélange de deux godets choisi en Kubelka-Munk pour donner, posé sur les précédents, la couleur du motif ; séchage entre les valeurs ; détails au pinceau fin le long des contours sombres).

**Le peintre qui parle** : `peintreDit(texte)` (aq-carnet.js) écrit dans le journal (`cSay`, que l’interface affiche) et émet l’événement `aq-peintre` (`detail : { texte, page }`). Les partitions parlent par le champ `dit` ; les autres pages par `AQ_PAROLES[id]` (lignes minutées) et `aqParoles(scène, lignes)`.

**Moteur** : trois outils de matière. Gomme de réserve (mode 5 : pellicule dans le canal alpha de l’eau, l’eau n’est plus bue dessous, rendu crème brillant en relief ; `FS_RUB` la retire avec toute la couleur posée dessus) ; sel (mode 6 : étoile qui boit l’eau et chasse le pigment mobile vers ses bords, six temps par grain sur le temps simulé) ; vaporisateur (gouttes fines). API : `engine.sel(x, y, { rayon, graine, force })`, `engine.vaporiser(x, y, { rayon, eau, graine, charge, pig })`, `engine.gomme(x0, y0, x1, y1, { rayon })`, `engine.frotterGomme()` (cellules de grille, y vers le haut). `qualiteAppareil()` détecte l’appareil par ses capacités (points tactiles, pointeur grossier, petit côté de l’écran ; un iPad récent qui se déclare « Macintosh » est bien une tablette) ; `AQ_APPAREIL.grille(qualité)` et `.pixels(qualité)` servent `maxDimFor()` et le rendu ; `.conseil(ips)` propose de descendre d’un cran.

**Vignettes** : `node vignettes.mjs [id …] [--processus 4]` peint chaque page jusqu’au bout dans un Chromium sans tête et réécrit la ligne `const samples=` d’aq-images.js (192 × 120, WebP).

**Brique générique** : `../aquarelle/` (moteur, pigments, outils et partitions, sans rien du module ; banc et NOTES).

**Fragile** : les tirages de `Math.random` ont changé d’ordre (le rendu identique de P0 ne vaut plus, par construction) ; les masques adoucis (`flou`) coûtent quelques millisecondes à la création d’une passe ; « D’après le motif » analyse l’image au premier pas (une fois l’image décodée) ; le sel n’agit que sur un lavis « humide mat » ; la gomme se frotte sur papier sec.


## Moteur et pigments : la brique `aquarelle` (20/12, vague 3)
`../aquarelle/aquarelle.js` est chargée avant `aq-nuanceurs.js` (l. de `index.html`) et fournit le moteur de la feuille, les douze nuanceurs de simulation et de rendu, le bruit psrdnoise et les pigments (≈ 34 Ko de code qui étaient recopiés, 36 % de la brique). Ce qui reste ici :
- `aq-moteur.js` : `qualiteAppareil`, `AQ_APPAREIL` et `class Engine extends AQUARELLE.Moteur`, qui branche les crochets propres à Aquarêve (qualité, protection du carnet, repères, pause des études, restauration) et le post-traitement `renderPsy` du Prisme ;
- `aq-nuanceurs.js` : seulement `FS_PSY` ;
- `aq-pigments.js` : `$`, `OneEuro`, port de perfect-freehand ; les godets viennent de `AQUARELLE.pigments`.
Avant/après (banc déterministe, graine 777, `CAS=isle,heron,blue,fx0 node banc/run.mjs new <m|t> <dossier> pages`, puis `comparer.py`) : 4 pages peintes (Isle, Héron, Bleu, Prisme 0) à 6 s et 20 s, en 390×844 et 1280×800, soit 16 captures : **16 identiques au pixel**, empreintes du canvas identiques, 0 message console. Variable `CAS` : n'exécute que les pages listées. Les globales `VERT`, `FS_*`, `PIG_RAW`, `cssLin`, `hexLin` ne sont plus déclarées : aucun autre fichier ne les utilisait.

Téléphone couché (`max-height:480px`, paysage) : carnet sur un écran (liste en deux colonnes), décompte posé dans l'en-tête, couleurs repliées dès qu'on touche la feuille (chevron pour les rouvrir). Décompte avant le peintre : 5 s (au lieu de 15), « Rester ici » l'annule.
