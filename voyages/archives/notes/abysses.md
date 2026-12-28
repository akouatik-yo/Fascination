# Abysses — plongée en bathyscaphe (lot Voyages)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/abysses/<fichier>` les rend.

Ouvrir `abysses-autonome.html` (un seul fichier : feuilles, scripts, polices et images en ligne, `</script` échappé) directement en file:// : aucun accès réseau. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES : ils ne se chargent pas en file://) et marche aussi en file://.

Reconstruire le fichier autonome : `node construire.mjs` (depuis n'importe où ; l'ordre des scripts est lu dans `index.html`, qui reste la seule liste). `node construire.mjs --surveiller` reconstruit à chaque modification d'une source (assemblage continu). `abysses-autonome.html` n'est pas versionné (`.gitignore`).

Module reçu : un seul fichier HTML (≈ 6,9 Mo), WebGL 1 écrit à la main, préparé à partir de duels arena.ai ; arena.ai est crédité dans le guide pour les duels et les images générées. P0 l'a découpé en sources à rendu identique ; P1 (quatre agents : R lumière et décors, F faune, V voyage et interface, S son et assemblage) l'a enrichi. Analyse du premier temps : `PLAN.md` dans le scratchpad de la session (`abysses/PLAN.md`).

## Fichiers (ordre de chargement, celui d'`index.html`)

Briques voisines chargées avant les images (le compositeur copie la page à son chargement : il doit rester avant tout script lourd) : `../pilotage/manettes.js`, `../pilotage/suivi.js` (voir `../pilotage/NOTES.md`), `../regie/etats.js`, `../regie/regie.js`, `../son/sortie.js`, `../son/nappe.js`, `../son/musiques.js` (voir `../son/NOTES.md`), `../artifice/compositeur.js`. La trouée (`../trouee/trouee.js`, `../trouee/NOTES.md`) est incluse par le fichier qui s'en sert : voir `index.html` pour la liste exacte.

| Fichier | Rôle | Propriétaire P1 |
|---|---|---|
| `index.html` | page (balisage du cockpit, gabarit des licences, liste ordonnée des scripts) | V |
| `abysses.css`, `abysses-polices.css` | feuille de style ; trois `@font-face` woff2 (Space Grotesk, IBM Plex Mono, Cormorant Garamond) | V |
| `abysses-images-decors.js` | `IMAGES_DECORS` (décors, planches de tableaux, tableaux ajoutés en P1 : noir habité, lac de saumure, chute de baleine, éponges de verre, fosse, surface) ; `TROUEES` | R |
| `abysses-images-cadre.js` | `IMAGES_CADRE` : les trois cadres du hublot (paysage, 3:4, 9:16) | V |
| `abysses-images-vignettes.js` | `IMAGES_VIGNETTES` : vignettes de l'atlas et des sites (recalculées par `vignettes.mjs`) | F |
| `abysses-amorce.js` | décodage des décors, repli 2D sans WebGL, gestionnaire d'erreurs unique, contexte WebGL | V |
| `abysses-outils.js` | maths, vecteurs, courant à divergence nulle, chaînes | V |
| `abysses-itineraire.js` | DONNÉES : `sets`, `sites` (15), `route` (27 escales), `rdv`, partitions des songes | V |
| `abysses-gl.js` | contexte WebGL 2 (repli 1), cibles, nuanceurs communs, lumières vivantes, halo, brume, composition et tirage tonal | R |
| `abysses-maillages.js` | `Mesh`, `Grid`, `Ribbons` | V |
| `abysses-etat.js` | horloge, caméra et suivi, neige, lueurs et étincelles, sillage, état du voyage | F |
| `abysses-son.js` | l'hydrophone (voir « Le son ») | S |
| `abysses-faune-reelle.js` | `Animal`, `Atolla`, `Beroe`, générateur `Gel`, espèces ajoutées | F |
| `abysses-decor.js` | eau, cachalots, relief, trouées du rail, descente, exposition (`DECOR`) | R |
| `abysses-rendu.js` | passes de scène et composition (`RENDU`) | R |
| `abysses-especes.js` | DONNÉES des fiches | F |
| `abysses-faune-songe.js` | faune des songes, `actor(id)`, `FAUNE` | F |
| `abysses-voyage.js` | installation des escales et des sites, scénarios, rencontres, rail, chorégraphies | V |
| `abysses-interface.js` | gestes, cockpit, dock, panneaux, pilotage, clavier, HUD | V |
| `abysses-regie.js`, `abysses-voyage-compose.js` | « Spectacle des songes » (régie) et « Mon voyage » (compositeur) | V |
| `abysses-moteur.js` | boucle, démarrage | S |
| `construire.mjs`, `vignettes.mjs`, `banc/` | assemblage, vignettes, bancs et mesures | S, F |
| `FAUNE-A3.md` | note pour Fascinations (générateur de méduses) | F |

Les noms sont ceux du fichier reçu (anglais pour le code ancien, français pour les commentaires et pour le code ajouté). Tout fichier se termine sur ses dépendances écrites en tête (« Dépend de : … »).

## Contrats entre fichiers (P1)

- `DECOR.trouee(i)` (la trouée d'une escale ou d'un tableau), `DECOR.fond(j)`, `DECOR.exposition(k)` (l'œil : 1 d'origine, 0,15 dans le noir ; remonte seul en 20 s phares éteints) ; `RENDU.persistance(on)` (traînées lumineuses, WebGL 2) et `RENDU.lux`.
- `FAUNE.acteur(id)`, `FAUNE.sillage(k)` (0 rien, 1 le noir habité, `null` : automatique), `FAUNE.escales` (rencontres proposées par escale), `FAUNE.groupes`, `FAUNE.alias`.
- `SON.evenement(nom, position)` (voir « Le son »).
- Les scripts classiques partagent leurs déclarations de premier niveau : **un nom déclaré deux fois casse la page** (cela est arrivé à `ALIAS` entre le son et la faune). `construire.mjs` colle tous les scripts bout à bout et refuse l'assemblage en cas de doublon. Les noms courts (`map`, `filter`, `range`, `next`, `add`, `full`, `pad`, `texture`, `buffer`, `site`, `time`…) sont visibles de tout script de la page : préfixer les ajouts.
- **Ordre des tirages de `Math.random` au chargement** (deux Atolla, deux Béroé, `runSeed`, banc `School`, quatre `Fronds`, `Shoal`) : il n'est plus celui de P0 (l'accueil tire ses nombres dans un autre ordre, la faune a changé). Le banc ne compare donc plus au pixel avec P0 ; `banc/tirages.mjs` donne la signature courante.
- **Sans WebGL** : `fallback()` puis `window.stop()` (diaporama 2D, texte sans jargon) ; l'événement `load` n'a pas lieu.

## Globales de premier niveau (générées par `node banc/globales.mjs`)

- `../pilotage/manettes.js` : 
- `../pilotage/suivi.js` : 
- `../regie/etats.js` : 
- `../regie/regie.js` : 
- `../son/sortie.js` : 
- `../son/nappe.js` : 
- `../son/musiques.js` : 
- `../artifice/compositeur.js` : 
- `../trouee/trouee.js` : TROUEE
- `abysses-images-decors.js` : IMAGES_DECORS TROUEES
- `abysses-images-cadre.js` : IMAGE_CADRE IMAGES_CADRE
- `abysses-images-vignettes.js` : IMAGES_VIGNETTES
- `abysses-amorce.js` : fallback pictures canvas glOpt gl
- `abysses-outils.js` : perspective lookAt mul4 fail flow chainStep $ PI TAU clamp sstep rnd ease f32 v3 FL
- `abysses-itineraire.js` : tint planifier sets setByName gardens songs sites score ESCALE planFaune routeDefaut resolu route legInfo routeSet routeAnnexe appointments itinerary annexe
- `abysses-gl.js` : shader program attribs colorTex makeTarget freeTarget lights giveLight mistPass bindBackdrop cheapPass es3 luxTargets resize depthExtension GL2 LUX FSH PSRD VS_T FS_T VS_P FS_P VS_Q festival ringOrigin swarmForce bioP bioL lightField FS_B HAZE_SRC HAZE_LUX pHaze FS_C FS_DOWN FS_UP FS_EMIS FS_PERS TIRAGE FS_CL LUXP LUMIERE_ABYSSES pT pP pB pC quad MAXPT ABS DPR rs rsCap T
- `abysses-maillages.js` : Grid Ribbons skipUpload
- `abysses-etat.js` : follow release headingVec camUpdate project pick rayPoint relBasis relPt relDir seedSnow snowUpdate glow spark pushGlow glowsUpdate sillageUpdate touchWater answer time lampU lampUs lampEff paused cam lampPos lampCol lampAim SUB pool animals MEET dir trim rail routeTime rideStart leg manual scatter heading turn velocity cruise keys stick wrap deltaAng pathAt AIR NS snowP snowBuf snowGL GMAX gbuf glows glowHooks glowGL SPARKC SILLAGE SILC bookmark recall site shot elapsed holdSite auto single cast passage transition speed snowAmount bloom quality clock energy illumManual mutedLamp mode hideTimer doze textures stamp shotLen
- `abysses-son.js` : sonInit soundSpace sndToggle envoyer voix oscill courbe bruitSource ping haptic cristal soundLine clic chant cachalot noteDuLieu plancton craquement bulles lieuCourant semiDuLieu fixerLieu panDe accordVerre pression declic souffle music AC master sndOn sortieSon conv wetOut bruitBlanc nappe nextCreak nextChime voixActives obscurSince lieu lieuEnd lieuPart EVG VOIX_MAX scheduleMusic vol wetBus nextWake nextVoice phrase lastPart lastEcho PENTA norme LIEU_DEFAUT LIEUX EVT ALIAS_SONS ECART dernier LIEUX_AUTO phareEteint ticChiffre ticVu SON
- `abysses-faune-reelle.js` : Animal pulse Atolla Beroe Gel getGel cap cap0 frame3 pieces pieceNormals litBy Praya Poisson Vampyro Tomopteris Enypniastes Amphipodes ATOLLA0 gelPool POISSONS profilPoisson
- `abysses-decor.js` : setOf seaColor whales drawSea texture buffer fields drawWorld model drawPod seeded rockNoise bed biome buildTile safe drawTerrain descentUpdate paletteUpdate noirStages gardenSet backdropUpdate inkFor cellUV stageMesh drawStage heatUpdate runSeed ambience fog psy pSea pod pPod modelPod blue pRock stoneTex chunks SZ setColors descent palette backdrop inkCache stageCache TR OPEN_TOP expo DECOR heat heatT
- `abysses-rendu.js` : drawMesh drawPoints drawScene blit render luxPass luxPost expoNow chaudNow drawList lastLux persOn persK RENDU
- `abysses-especes.js` : JSPEC DREAMSPEC bio reflect fant interpret extra catalog ATOLLAS AUTRES documented GROUPES byId origRow
- `abysses-faune-songe.js` : LanternTree Veil Heart grid xyz send enrich Mirage RibbonFish Urchin actor School Shoal Fronds memo ALIAS REELS fish kelp liveKelp shoal FAUNE
- `abysses-voyage.js` : pickSite direction known appliquerFaune queueSite board legOf install arrive encounter direct appelDe compte scenario sparkBurst stageZ sonar stimulate choreo liveFigures figure entrances meeting sendGuest gardensAlong lunes FUSIONS firstSet spawnClock serial nearby rideEnd curtain accueil compteA noirTir noirT0 foam ringStart impulse live
- `abysses-interface.js` : tap add toast toggleSound full display touchUI syncPlay togglePause setPower toggleLamp next panel closePanel map atlas detail slider range resume piloter switchPilot resetInput pads focused pilot photographier options guide hud awake gestes paths icon toastTimer panelMode savedFocus pad metres fmt portraits mapTab rub dureeTexte clean filter query libreDe manettes lastHud lock
- `abysses-regie.js` : padsSpectacle appliquerSpectacle creerRegie spectacle show regleSpectacle etatFigure css8
- `abysses-voyage-compose.js` : programmeDeRoute routeDeProgramme appliquerRoute routeOrigine allerA tasser vignetteEscale creerCompo embarquer choisirEscale choisirRendezVous monVoyage compo CLE_ROUTE RDV_AVANT RDV_DUREE nomEscale nomEspece pisteEscales pisteRdv TYPES_REGIE
- `abysses-moteur.js` : step frame start broken last avg ns check stable showFPS params

## La lumière et les décors (R)

- **WebGL 2** (`abysses-amorce.js` demande `webgl2`, repli `webgl` puis `experimental-webgl`) : constantes `GL2`, `LUX` (tout le chemin de lumière) et `es3` dans `abysses-gl.js`. En WebGL 1, le rendu d'origine est conservé au bit près. Cibles **demi-flottantes** (RGBA16F) et texture de profondeur native, **seconde sortie de couleur** qui ne porte que la lumière émise (elle nourrit la persistance).
- **Halo** : réduction 2:1 à **13 lectures** (Jimenez 2014), moyenne de Karis au premier palier contre le scintillement, remontée en tente 3×3 (brique `feu`) ; poids par palier dans `LUMIERE_ABYSSES.halo`.
- **Persistance** : deux tampons (τ ≈ 0,085 s et 0,5 s) au tiers de la définition, nourris par la seule lumière émise (brique `artifice`) ; seule la traînée est ajoutée à l'image. `RENDU.persistance(on)` l'active (par défaut en WebGL 2, sans effet en WebGL 1).
- **Tirage tonal** : genou et blanc réglables ; la part d'**AgX** (`nimbus-lumiere.js`, approximation adaptée de three.js, MIT) est **essayée puis laissée à 0** (`LUMIERE_ABYSSES.agx`, réglable à chaud) : la règle du lot est que la Traversée reste telle qu'elle était belle. Brume des faisceaux à pas décalés, lissée dans le temps ; netteté adaptative.
- **`RENDU`** : `persistance(on)`, `lux` (le contexte de lumière ou rien), `reglages` (= `LUMIERE_ABYSSES` : `halo`, `knee`, `blanc`, `agx`, `pers`, `expo`, `nettete`, modifiables à chaud).
- **La trouée est maintenant la brique générique** `../trouee/trouee.js` (`TROUEE`, voir `../trouee/NOTES.md`), **obligatoire** : l'ancien dessin du fichier a été retiré (le repli « REPLI-TROUEE » n'existe plus), donc `index.html` doit charger `trouee.js` avant `abysses-decor.js`. Un tableau peut avoir une propriété `eclat` (`TROUEES`) : ses points vifs brillent d'eux-mêmes.
- **`DECOR`** : `trouee(i)` (escale ou clé de tableau → `{ set, cle, case, centre, profil, vivacite, eau }`), `fond(j)` (impose la trouée j hors du rail ; `null` rend la main), `exposition(k)` (1 d'origine, 0,15 dans le noir ; remonte seule en ≈ 20 s phares éteints, jusqu'à ×1,7), `soleil()` (position, couleur et force des rayons de la descente).
- Autres apports de R : descente (surface vue d'en dessous, rayons), Plaine psychédélique accordée aux palettes des songes (plus d'arc-en-ciel), noir habité en exploration, créatures imaginaires seules dans la trouée de leur jardin, fumeurs noirs lisibles.

## La faune (F)

`FAUNE-A3.md` (note pour Fascinations : ce que le générateur de méduses apporte). `vignettes.mjs` recalcule les vignettes de l'atlas et des sites **avec le moteur lui-même** (`node vignettes.mjs` ; `--ids a,b` pour quelques-unes ; `--taille`, `--qualite`, `--page`, `--sortie`) : à relancer dès que la lumière, une espèce ou un décor change (une dizaine de secondes par vignette en rendu logiciel ; si le lot entier se bloque dans le pilote logiciel, lancer `--ids x` avec `--sortie banc/_vign/x.js` une vignette par processus et fusionner). Contrat `FAUNE` ci-dessus ; les groupes de l'atlas viennent de `FAUNE.groupes`.

## Reprise de V (après les autres agents)

`pickSite(id)` rend le premier lieu d'exploration qui rencontre l'espèce, sinon l'escale du rail seul qui l'accueille, vue depuis son lieu libre le plus proche (`libreDe`) ; les filtres de l'atlas sont tirés de `FAUNE.groupes` (seuls les groupes ayant une fiche s'affichent) ; la note d'une espèce s'affiche telle quelle (plus de remplacement de « ; » à l'exécution).

## Le son (S, B4, C18, A9)

Non écouté : tout est vérifié par analyse (rendu hors ligne `OfflineAudioContext`, crêtes, écrêtage, sonie, spectres).

**Graphe** (`abysses-son.js`, créé au premier `sndToggle`, muet au départ) : sources → `master` (gain : volume et silence) → **sortie audio commune** `SORTIE_AUDIO` (`../son/sortie.js` : compresseur réglé à 50, ajustement −3 dB, limiteur −1,5 dBFS, plafond doux à −0,3 dBFS ; repli sur le compresseur d'origine si la brique manque) → haut-parleurs. La réverbération est la réponse calculée **« Sous la mer »** de la sortie (5,6 s, prédélai de 85 ms, aigus éteints presque aussitôt) en convolution, avec un départ par voix (`wetBus` ; l'ancienne paire de retards réinjectés disparaît). Le **lit** est la brique `../son/nappe.js` : eau (bruit brun filtré dont la coupure descend de 400 à 170 Hz avec la profondeur `dir.depth`/6 000 m), souffle du courant (bande balayée en 24 s, panoramique qui se promène), pression (trois sinus sur la note du lieu : les harmoniques 2 et 3 s'entendent sur une tablette), grondement de poussée (vitesse et virage). Quand le contexte est coupé depuis 3,5 s, il est suspendu (batterie) ; `sndToggle` le réveille.

**Voix ajoutées** : gouttes de verre (`cristal`, fondamentale + partiel 2,7565 + pointe) pour le plancton, en gamme pentatonique de la note du lieu, plus nombreuses quand l'eau est vivante (`dir.sparkRate`), qu'on va vite et surtout phares éteints ; craquements de coque (bruit en bande très étroite, de plus en plus fréquents avec la profondeur) ; cachalots : trois codas de clics (rythmes différents) suivies de deux chants longs (triangle voilé, vibrato, glissé) et de la présence grave d'avant, spatialisés selon la position à l'écran. `ping(f, v, position?)` garde sa signature (note de verre : un partiel de plus).

**`SON.evenement(nom, position)`** rend `true` si le son part (muet, pause, nom inconnu ou répétition trop proche : `false`). `position` : nombre −1..1 (panoramique), `[x, y]` en fractions d'écran, point du monde `[x, y, z]` (projeté), ou objet à champ `pos`, `p` ou `x`. Noms (`SON.noms`) : `surface`, `descente` (52 s : l'eau se referme, le bruit clair s'éteint, pression qui monte, craquements), `phares-eteints`, `phares-allumes`, `tic` (compte à rebours), `sonar`, `alarme`, `plancton`, `etincelles`, `cachalot`, `pic`, `arrivee`, `bulles`, `craquement`, et les quatre lieux : `saumure` (bourdon dense à battement de 0,6 Hz, suintements), `chute-baleine` (long chant qui s'éloigne, poids, os qui travaillent), `eponges` (harmoniques 4 à 9 d'une note, attaque de 3 s, coups de verre), `fosse` (grondement, grincement). Alias acceptés (`lac`, `baleine`, `eponge`, `extinction`, `plongee`…). Les quatre lieux et la descente fixent aussi l'**ambiance** (`SON.lieu(nom, durée)` : coupure de l'eau, niveau, pression, note) pendant 75 s.

**Rien à câbler côté expérience** : `music()` déclenche seul le lieu à l'arrivée d'une escale dont le **nom** contient descente, saumure, baleine, éponges ou fosse ; les phares (`lampEff` sous 0,25 puis au-dessus de 0,5) ; le compte à rebours (`#count`, de 5 à 1). Les appels directs restent permis (écart minimal entre deux jouées d'un même nom, `ECART`). La note du lieu vient de `site.son.semi` si l'escale la donne, sinon de la table d'origine (15 degrés).

**Mesures** (`SON_ANCIEN=<index.html d'avant P1, tiré du commit précédent par git archive> node banc/son-essai.mjs nouveau|ancien <scénario>` ; `courant` joue l'application telle quelle ; `SANS=bed,breath,drone,moteur,phrases`, `PLANCHE=fichier.png` pour le spectrogramme ; le « nouveau » est le son courant greffé sur l'application d'avant P1, l'« ancien » l'application d'avant P1 telle quelle) :

| Scénario (44,1 kHz ; « avant » ne joue que ses notes et son lit : il n'a aucun évènement) | Crête avant → après | Écrêtés | Sonie avant → après | Niveau de la bande audible sur tablette (> 250 Hz) |
|---|---|---|---|---|
| Calme (40 s, immobile à 556 m) | -12.61 → -8.69 dBFS | 0 → 0 | -25.2 → -22.3 LUFS | -35.4 → -32.8 dB |
| Traversée (70 s : surface, descente, cachalots, alarme, phares éteints puis rallumés, sonar) | -11.33 → -6.8 dBFS | 0 → 0 | -23.7 → -20.6 LUFS | -34 → -30.4 dB |
| Les quatre lieux (100 s) | -11.66 → -5.56 dBFS | 0 → 0 | -24.3 → -23.2 LUFS | -34.6 → -34.8 dB |
| Songe (60 s, 5 800 m) | -11.5 → -11.82 dBFS | 0 → 0 | -24.7 → -24.6 LUFS | -35.1 → -39 dB |
| Pire cas (30 s, tout à la fois, volume 100 %) | -4.47 → -0.65 dBFS | 0 → 0 | -16.4 → -12.4 LUFS | -26.5 → -21.5 dB |

Le « pire » (tous les évènements en 3 s, volume 100 %, vitesse maximale) tient sous −0,6 dBFS grâce au limiteur. Un défaut trouvé et corrigé : un gain qu'on automatise sans fixer sa valeur de départ vaut 1 avant son premier évènement, ce qui faisait claquer les sons très brefs (relais) ; `courbe()` fixe maintenant le départ. La planche `p1/S/planche-traversee.png` du scratchpad (spectrogramme d'une traversée de 70 s avec ses évènements) montre le lit grave et les évènements aigus bien séparés. À écouter par l'atelier : l'équilibre entre le lit, les phrases et les évènements (réglé ici par mesure seulement : `EVG` dans `abysses-son.js` multiplie le niveau des évènements) ; les timbres de cachalot et de saumure.

## L'assemblage et les mesures (S)

- `construire.mjs` : contrôle que tout fichier cité existe, que chaque script est syntaxiquement valide, que les scripts bout à bout ne redéclarent aucun nom, qu'aucun `<!--` ne traîne, que `</script` est échappé, qu'aucune référence réseau ne subsiste et qu'aucun nom d'outil d'IA ni prénom du carnet n'apparaît (hors images) ; affiche poids et poids gzip. `--sortie f.html` écrit ailleurs ; `--surveiller` assemble en continu (dossier du module et briques voisines).
- `banc/parcours.mjs <auto|new|url> <m|t> <dossier>` : parcours complet en temps réel (accueil et descente à 2, 8, 16, 30 s ; chaque escale à 30 s dans l'escale ; chaque site ; l'atlas, toutes les fiches ; carte, guide, réglages ; le son et tous ses évènements) en 390×844 (m) puis 1280×800 (t) : cadence comptée dans la page, définition du rendu, console (hors messages du pilote graphique), requêtes réseau, démarrage ; écrit `NN-nom.jpg`, `rapport.md`, `rapport.json`. `banc/planches.sh <dossier>/m` fabrique les planches-contact. Cadence : rendu logiciel, quatre cœurs partagés avec d'autres travaux : **indicative seulement**.
- `banc/son-essai.mjs` (son, ci-dessus), `banc/globales.mjs` (liste des globales), `banc/reel.mjs` (ouverture en temps réel).

**Parcours final** (`auto` reconstruit après la reprise des trois autres agents ; 97 étapes : 4 d'accueil, 27 escales, 10 sites, 47 fiches, panneaux, son) comparé à celui d'avant P1 (85 étapes), même machine, quatre cœurs, rendu logiciel, donc **indicatif** :

| Taille | Démarrage | Cadence médiane (min–max) avant → après | Console | Réseau | Contexte |
|---|---|---|---|---|---|
| 390×844 | 754 → 577 ms | 15 (3,1–42) → 15,6 (9,2–30,9) i/s | 0 → 0 | 0 → 0 | WebGL 2 (`LUX` actif) |
| 1280×800 | 1 051 → 559 ms | 5,5 (2,2–21) → 6 (3,6–15,2) i/s | 0 → 0 | 0 → 0 | WebGL 2 |

La définition automatique descend à 0,52 (203×439 en portrait, 666×416 en paysage) dans les escales chargées de la Traversée (15 à 17, 24) : c'est le plancher du réglage, atteint aussi en P0. Le son : les 17 évènements répondent `true`, aucune exception. Les 55 vignettes (47 fiches, 8 sites) sont recalculées avec la lumière WebGL 2 et la nouvelle Plaine (`vignettes.mjs`, un navigateur par vignette : un navigateur gardé ouvert sur toute la liste se bloque parfois dans le pilote logiciel). Captures, rapports et planches-contact (`planches-m/`, `planches-t/`) : scratchpad `p1/S/final-parcours/` ; ceux d'avant : `p1/S/avant-parcours/`.


## P1 : voyage et interface (V)


### Ordre de chargement ajouté

`../pilotage/manettes.js`, `../pilotage/suivi.js`, `../regie/etats.js`, `../regie/regie.js`, `../son/sortie.js`, `../son/musiques.js`, `../artifice/compositeur.js` (tous **avant** les images : le compositeur prend une copie de la page à son chargement, qu'elle soit encore légère), puis les fichiers d'Abysses comme avant, avec `abysses-regie.js` et `abysses-voyage-compose.js` après `abysses-interface.js`.

### La route (C9, C12, C14)

`abysses-itineraire.js` : `route` est la liste ordonnée des escales du rail, chacune `{ s, i, k, rdv }` — `s` indice du tableau dans `sets`, `i` le lieu (`sites`), `k` le plan de rencontres du lieu, `rdv` les rendez-vous `[seconde dans l'escale, espèce]`. Une escale dure `ESCALE` = 64 s. `legInfo(n)` rend l'entrée (n quelconque, repris modulo la longueur), `routeSet(n)` son tableau, `annexe` donne `{ songe, reel, duree }` (premier songe, dernière escale « réelle », durée d'un tour), `planifier()` recalcule `appointments` et `itinerary` après tout changement de route. `routeDefaut()` est la traversée d'origine.

Route par défaut (27 escales, 28 min 48) : **La descente** (nouvelle) · Jardin pélagique · Peignes de lumière · **Le noir habité** (son propre tableau) · Les grandes profondeurs · Lost City · **Les éponges de verre** · Les fumeurs noirs · **Le lac de saumure** · **La chute de baleine** · Plaine abyssale · **La fosse** · les quinze songes. Les rendez-vous d'origine sont gardés (même seconde dans la même escale) ; ceux des escales ajoutées viennent de `FAUNE.escales` quand la faune les propose (`appliquerFaune()`, qui ne garde que les espèces ayant une fiche), sinon d'une liste de repli.

- **Tableaux ajoutés** : `sets` gagne `surface`, `saumure`, `baleine`, `eponges`, `fosse` (indices 22 et suivants, dans cet ordre, centre et profil mesurés sur l'image puis lissés à la main) et `sets[2]` devient `noir`. Les clés sont celles d'`IMAGES_DECORS` : une escale dont l'image manque est **sautée** (la route se réduit), rien ne casse.
- **Lieux** : `sites` passe à 15 (`rail: true` pour 10 à 14 : escales du rail seulement, pas d'exploration libre) ; le champ `img` (jamais lu) est retiré (C17). `sites[10].ramp = [.03, .96]` : la profondeur affichée monte pendant toute la descente (défaut d'une escale : de 44 % à 100 %).
- **Accueil** (C9) : le premier `install()` du chargement, sans `?scene=`, embarque la traversée à l'escale 0 (la descente). `?scene=dream|lantern|atolla|…` garde l'exploration (le banc de comparaison en dépend).
- **Espèces fondues** : `known(id)` rend l'identifiant existant (alias de la faune, ou `bentho` ↔ `benthocodon`) ; `arrive`, `sendGuest`, `meeting` s'en servent.
- La traversée d'origine reste reconnaissable (planches `p1/V/planche-avant-apres-*.jpg` : 22 escales avant/après). Les vues ne sont plus identiques au pixel (parité du lacet de la caméra qui dépend de l'indice de l'escale, rendez-vous reclassés, accueil qui tire les nombres au hasard dans un autre ordre).

### Scénarios (C3, C12) — `scenario(low, t, progress, dt)` dans `abysses-voyage.js`

- **La descente** : les phares s'allument à mesure que le jour s'éteint (`sstep(.3, .85, progression)`) ; la profondeur monte de 3 à 96 % de l'escale.
- **Le noir habité** (sur le rail, 64 s) : phares allumés jusqu'à 8,5 s, **compte à rebours** 5-4-3-2-1 au centre (`#count`, de 4 à 8,5 s), extinction (le niveau tombe à 0,02) ; `DECOR.exposition` : 1 → 0,15 à l'extinction, puis remonte en 20 s (R ajoute son adaptation propre) ; `FAUNE.sillage` : de 0 à 1 de 9 à 22 s, retombe à 57 s ; pluie de lueurs sur tout le champ à l'extinction ; le siphonophore s'allume en chaîne à 33 s, l'Atolla donne l'alarme à 52 s (avec la lueur lointaine qui répond) ; les phares reviennent de 56 à 63,5 s. En **plongée libre** (site 3) : mêmes 8,5 s allumées avec le compte à rebours, puis noir définitif, sillage 1, exposition à 1.
- Hors de ces deux lieux `FAUNE.sillage(null)` : le réglage automatique de la faune.

### Interface (C10, C11, C16, C17, B7)

- Le bouton **Piloter** n'a qu'un sens (prendre / rendre les commandes, plongée libre) : depuis la traversée il plonge dans le lieu où l'on est (`libreDe(i)`), depuis une fiche en 3D il revient d'abord à la plongée. « Retour » est dans la ligne d'identité (« Reprendre la plongée »). Le poste de bord (phares, visée) s'ouvre par le sondeur ; le bouton « Explorer ce site librement » (ou « ce jardin ») est dans le bloc d'identité sur le rail.
- Onglets « La traversée » / « Plongée libre » ; la carte est lue dans `route` (miniature du tableau de chaque escale) ; « Composer mon voyage », « Spectacle », « Revenir à la traversée d'origine » (si un voyage composé est gardé).
- Guide en rubriques (icône du dock + deux lignes), raccourcis repliés, notes du naturaliste complétées (les quatre nouveaux lieux sont des tableaux composés).
- **Clavier** : `C` piloter, `P` photo du hublot sans instruments (`photographier()` : `render()` puis `canvas.toBlob`, PNG daté), `G` spectacle ; les autres touches comme avant. Pendant le spectacle, les touches vont à la régie (1–9, A–Z, espace, B = noir, flèches).
- **Lisibilité** : dock à 11 px au moins (vérifié à 320, 390, 820 et 1280 px de large, aucun libellé tronqué), légendes des manettes à 11 px, radar et sondeur proportionnels à la largeur (100 px à 210 px), toast sous la ligne d'en-tête.
- **Cadre du cockpit** : trois cadres (`IMAGES_CADRE` : paysage d'origine, 3:4 et 9:16 générés, hublot détouré par remplissage depuis le centre sur le noir pur, bord adouci ; 34 et 27 Ko). `choisirCadre()` choisit selon le format et à chaque redimensionnement ; le cadre remplit la fenêtre.
- **Repli sans WebGL** (C16) : diaporama des tableaux (cases des planches comprises) cadrés « cover » sans déformation, texte sans jargon (« Ton appareil ne peut pas afficher la plongée en relief »). Un seul gestionnaire d'erreurs (celui de l'amorce, qui ignore l'avertissement bénin « ResizeObserver loop »).
- **Gestes et manettes** passent par les briques `pilotage/suivi.js` (toucher, appui long, glissé filtré, pincement, molette) et `manettes.js` ; le filtre One Euro quitte `abysses-outils.js`.

### La régie « Spectacle des songes » (B2) — `abysses-regie.js`

La brique `regie/` posée sur le voyage : quinze pads = les quinze figures (`figure(m, t, w, couleurA, couleurB, x0, Y, Z, gain, taille)` extraite de `choreo`, avec la palette de la partition) ; cinq pads d'action (sonar, pluie d'étincelles, appel d'une créature, jardin suivant, jardin précédent) ; le **niveau général** règle les phares (× la lumière du jardin), le **noir général** les éteint (les figures brillent seules) ; fondus, style, scène B, A/B, MIDI, Prise de la brique. L'état d'un pad est `{ figures: [{ id, fig, niveau, a, b }], lumiere }` ; règles `figures` = collection à fondu croisé d'opacité (`niveau`). Les figures du direct (`live`) sont dessinées devant le hublot (`liveFigures`, ×3 de présence, points ×1,8) ; la couronne de sept lunes (`lunes(f, t, z0)`, extraite de son crochet) joue aussi. La feuille de la régie occupe le bas de l'écran en portrait (58 % de la hauteur, la scène est raccourcie au-dessus) et une colonne à droite en paysage. La Prise devient un programme du compositeur : « Retoucher la prise » l'ouvre dans « Mon voyage ».

### Mon voyage (B3) — `abysses-voyage-compose.js`

Le compositeur générique en feuille sous le hublot : piste **Escales** (64 s chacune, bout à bout : on les réordonne, on en retire, on en ajoute — elles se retassent après chaque geste), piste **Rendez-vous** (une espèce qui entre 32 s avant son passage, placé sur la frise), plus les pistes de la régie (États, Actions, Niveau général…) pour une prise. « Embarquer » met le programme à la place de la traversée (`appliquerRoute`, gardé en local seulement s'il diffère de l'origine) et le lit ; l'horloge du compositeur est celle du voyage (`comp.maj(dt)` au début de `direct`) ; les gestes de la régie d'une prise sont rejoués par `regie.jouerElement`. La musique de l'appareil (`son/musiques.js`) vient du menu du compositeur.

### Vérifié

Chromium sans tête, rendu logiciel, `index.html` assemblé à partir des dernières versions validées des autres agents + mes fichiers : 390 × 844, 820 × 1180, 1280 × 800 ; zéro erreur console, zéro requête réseau ; les 22 escales d'origine avant/après, les huit gestes du banc, seize états d'interface du banc, la descente (0, 16, 32, 48, 62 s), le noir habité (2, 6, 9,5, 14, 25, 60 s, et le compte à rebours en temps réel), les quatre nouvelles escales, la régie (figures, noir, prise → programme → relecture), Mon voyage (retirer, réordonner, embarquer, retour à l'origine), la photo, le repli sans WebGL, la brique pilotage et son banc.

**Fragile / non vérifié** : le son (analyse seulement, pas d'écoute) ; un vrai écran tactile (pincement à deux doigts, appui long, disques) ; la cadence sur tablette (rendu logiciel mesuré : 4 à 8 i/s en 390 × 844, sans rapport avec un GPU) ; MIDI ; la régie en paysage à très petite hauteur.

## Vérification d'origine (P0)

### Le banc déterministe (P0), et ce qu'il vaut depuis P1

Le banc ouvre une page neuve par cas dans Chromium sans tête (rendu logiciel SwiftShader), remplace `Math.random` par un générateur à graine, `requestAnimationFrame`, `performance.now`, `Date.now` et les minuteries par une horloge simulée (pas fixe de 1/30 s), désactive les transitions CSS, puis joue un scénario et prend une capture (après un aller-retour de taille de fenêtre qui refait la rastérisation du DOM). Le canvas WebGL de deux exécutions du même code est toujours identique au bit près.

```
node banc/preparer-ref.mjs <abysses-recu.html>          # le fichier reçu + l'objet window.__ab, dans banc/_ref/
node banc/run.mjs ref m banc/_sortie/avant-m all        # « avant », 390×844 (t = 1280×800)
node banc/run.mjs new m banc/_sortie/apres-m all        # « après » : index.html (auto = abysses-autonome.html)
python3 banc/comparer.py banc/_sortie/avant-m banc/_sortie/apres-m banc/_sortie/ecarts-m.tsv
node banc/tirages.mjs <url> signature.txt               # ordre des tirages de Math.random au chargement
node banc/repli.mjs                                      # repli sans WebGL, nuanceur cassé
node banc/reel.mjs new m                                 # ouverture en temps réel : console, requêtes, démarrage (≈ 1,4 s)
banc/tout.sh ref banc/_sortie/avant                      # tous les cas, deux tailles, deux tranches en parallèle
```

Cas joués (73 en 390×844, 68 en 1280×800) : 22 escales de la Traversée (départ à 30 s dans l'escale, 2 s simulées), 8 sites de l'Exploration, 14 fiches de l'atlas (toutes les classes d'animaux : Atolla, Béroé, générateur Gel, arbre-lanterne, voile, cœur, poisson-ruban, oursin, siphonophore…), 16 états d'interface (carte, atlas, recherche, filtre, fiche, réglages, guide, pilotage, vues, phares, sonar, suivant, songe, pause), 8 gestes à la souris (toucher pour suivre, approcher, tourner, appui long, toucher l'eau, molette, étincelles du songe, toucher sur le rail) et, en 390×844 seulement, 5 parcours longs (8 s simulées).

Deux mesures par cas :
- **canvas WebGL** : empreinte de tous les pixels du dernier tableau (`gl.readPixels` dans la tâche du dernier dessin) ;
- **page** : capture PNG entière (WebGL + DOM), comparée pixel à pixel.

Résultats de l'assemblage (index.html contre le fichier reçu) :

| Taille | Canvas WebGL identique | Page identique au pixel | Reste de page | Messages de console |
|---|---|---|---|---|
| 390×844 | 73 / 73 | 37 / 73 | ≤ 57 pixels (0,017 %), ≤ 6/255 (14 pour la pause) | 0 |
| 1280×800 | 68 / 68 | 67 / 68 | pause : 7 pixels, 15/255 | 0 |

Le reste de page, ce sont des pixels d'antialiasing du DOM (anneaux des boutons ronds, traits des icônes du dock) : le navigateur rastérise le DOM de façon asynchrone et selon l'historique des couches, et le fichier reçu comparé à lui-même diffère de la même façon (deux passages du banc, sans la normalisation de capture : 23 cas sur 65 en 390×844 et 46 sur 60 en 1280×800, jusqu'à 86 pixels et 56/255). Sur l'escale 12 en 1280×800, les rectangles de tous les éléments à identifiant (4 décimales), l'arbre DOM et les styles calculés sont identiques. `abysses-autonome.html` donne le même canvas (73 / 73 en 390×844). Aucune requête réseau, aucun message de console (les avertissements du pilote graphique « GPU stall due to ReadPixels » viennent des lectures du banc et sont ignorés).

Vérifications statiques : chacune des 322 instructions de premier niveau du fichier reçu se retrouve mot pour mot dans les nouveaux fichiers, sauf les 9 modifiées volontairement (contexte WebGL de l'amorce, les deux `return fallback()`, la déclaration d'état coupée en deux, `portraits`, le guide, la déclaration du son coupée en deux, la boucle de décodage des décors) ; la feuille de style, le balisage du cockpit et le gabarit des licences (moins la ligne d'Ashima Arts) sont identiques.

Les captures et le tableau détaillé de la livraison d'origine sont dans le scratchpad de la session (`abysses/p0/` : `avant/`, `apres/`, `ecarts.md`, `ecarts-m.tsv`, `ecarts-t.tsv`).

## Poissons et siphonophore refaits (23/12)

- **Poissons** (`Poisson`, `POISSONS` dans `abysses-faune-reelle.js`) : corps tiré d'une table de profil par espèce (dos, ventre, largeur), nageoires impaires à rayons, pectorales qui battent, yeux en dômes, barbillons et pelviennes en filaments. Matière dans `FS_T` : motif 20 (peau : chair translucide à muscles en chevrons, écailles imbriquées, peau nue à mucus et pores), 21 (œil), 22 (nageoire), 23 (viscères). `mat.emis` sert de repère de bouche au motif 20, qui n'émet jamais.
- **Aucun photophore** : aucune de ces cinq espèces n'en porte (le grenadier *C. armatus* n'a pas d'organe lumineux). Leur lumière est celle des phares. Dorsale de *Synaphobranchus kaupii* bien en arrière de l'anus et plus basse que l'anale, pectorale à deux lobes de *Pseudoliparis swirei*, d'après les clés de la FAO et la description d'origine.
- **Bractées du siphonophore** (motif 24) : capuchons limpides, la lumière tient dans le bord, le canal et les nervures ; elle sature doucement (`lu`), une crête d'onde reste bleue en grand format.
- `FINESSE(x)` : `fwidth` en WebGL 2, 0 en WebGL 1 ; efface rayons et écailles plus fins qu'un pixel.
- Contrôle : les fiches de méduses donnent la même empreinte de pixels avant et après.

Ouverture : aucun état de nuanceur interrogé à la création (contrôle au premier uniforme) ; les trois tableaux du départ sont préparés en ImageBitmap.
