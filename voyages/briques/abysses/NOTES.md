# Abysses — plongée en bathyscaphe (lot Voyages)

Ouvrir `abysses-autonome.html` (un seul fichier : feuilles, scripts, polices et images en ligne, `</script` échappé) directement en file:// : aucun accès réseau. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES : ils ne se chargent pas en file://) et marche aussi en file://.

Reconstruire le fichier autonome : `node construire.mjs` (l'ordre des scripts est lu dans `index.html`, qui reste la seule liste). `abysses-autonome.html` n'est pas versionné (`.gitignore`).

Module reçu : un seul fichier HTML (≈ 6,9 Mo), WebGL 1 écrit à la main, sans bibliothèque de rendu, sans React ni Tailwind, préparé à partir de duels arena.ai. Les dix décors, le cadre du cockpit sont des images générées sur arena.ai. Analyse du premier temps : `PLAN.md` dans le scratchpad de la session (`abysses/PLAN.md`).

## Étape P0 : découpage en sources, à rendu identique

Le script reçu (3 335 lignes, une fonction immédiate `(function(){ 'use strict'; … })()`) est découpé en 14 fichiers de code, **sans aucune amélioration visuelle ni de comportement** : mêmes scènes, même interface, même rendu au pixel près (voir « Vérification »). Les noms sont ceux du fichier reçu (anglais pour le code, français pour les commentaires).

Retouches faites, toutes sans effet sur l'image :
- **Textes (C1)** : titre de la page « Abysses » (au lieu de « Abysses III · Néréide 07 ») ; carnet du guide réduit à des crédits exacts (plus de prénom, de nom d'outil d'IA, d'« archives » ni de « branches » ; arena.ai crédité pour les duels et les images générées ; « Références des duels » retiré des repères scientifiques) ; « rechargez la page » devient « recharge la page ».
- **Licences** : le bruit d'Ashima Arts (code absent) et les crédits trompeurs « Three.js, OGL, regl, LYGIA » sont retirés ; psrdnoise (MIT) et les trois polices (SIL OFL 1.1) restent, avec leurs textes (`LICENCE-psrdnoise-MIT.txt`, `LICENCE-polices-OFL.txt`, et le gabarit `<template id="legal">` de `index.html` que le guide affiche).

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | page (balisage du cockpit, gabarit des licences, liste ordonnée des scripts) |
| `abysses.css` | feuille de style telle que reçue (12 Ko) |
| `abysses-polices.css` | trois `@font-face` woff2 en base64 (Space Grotesk, IBM Plex Mono, Cormorant Garamond) |
| `abysses-images-decors.js` | `IMAGES_DECORS` : 6 décors et 4 planches de 4 tableaux (WebP en base64, 5,95 Mo) |
| `abysses-images-cadre.js` | `IMAGE_CADRE` : le hublot (RGBA, 0,18 Mo) ; l'affecte à `<img id="cab">` |
| `abysses-images-vignettes.js` | `IMAGES_VIGNETTES` : 48 vignettes (40 fiches, 8 sites ; rendus du moteur, 0,42 Mo) |
| `abysses-amorce.js` | décodage des décors (`pictures`), repli 2D sans WebGL (`fallback`), premier gestionnaire d'erreurs, contexte WebGL (`canvas`, `gl`) |
| `abysses-outils.js` | maths, vecteurs, courant à divergence nulle (`flow`), chaînes (`chainStep`), filtre One Euro |
| `abysses-itineraire.js` | DONNÉES : `sets` (trouées), `sites`, `songs`, `gardens`, `score` (partitions), `appointments` (rendez-vous) |
| `abysses-gl.js` | compilation, cibles, nuanceurs communs (dont psrdnoise), lumières vivantes, halo, brume des faisceaux, composition |
| `abysses-maillages.js` | `Mesh`, `Grid`, `Ribbons` |
| `abysses-etat.js` | horloge, caméra et suivi, pilotage, neige, lueurs et étincelles, état du voyage (`site`, `quality`, `speed`…) |
| `abysses-son.js` | l'hydrophone : Web Audio (eau, grondement de coque, phrases par lieu, notes) |
| `abysses-faune-reelle.js` | `Animal`, `Atolla`, `Beroe`, générateur de méduses `Gel` |
| `abysses-decor.js` | eau, cachalots, relief en tuiles, trouées peintes du rail |
| `abysses-rendu.js` | passe de scène et `render()` |
| `abysses-especes.js` | DONNÉES des 40 fiches : `JSPEC`, `DREAMSPEC`, `catalog`, étiquettes de preuve |
| `abysses-faune-songe.js` | arbre-lanterne, voile, cœur, mirages, poissons-rubans, oursin, bancs, frondes, `actor(id)` |
| `abysses-voyage.js` | installation des escales et des sites, arrivées, rencontres, rail, chorégraphies, crochets de lueurs |
| `abysses-interface.js` | gestes, cockpit, dock, panneaux (carte, atlas, fiche, réglages, guide), pilotage, clavier, HUD |
| `abysses-moteur.js` | boucle (`step`, `frame`), démarrage (`start`), paramètre `?scene=` |
| `construire.mjs` | assemble `abysses-autonome.html` |
| `banc/` | banc de vérification à rendu identique (voir plus bas) |

Poids : code et feuille de style ≈ 0,23 Mo ; images 6,55 Mo (décors 5,95, cadre 0,18, vignettes 0,42) ; polices 0,07 Mo ; `abysses-autonome.html` 6,86 Mo (5,1 Mo compressé gzip). Le fichier reçu faisait 6,85 Mo : la différence vient des en-têtes de fichier.

## Ordre de chargement et pourquoi

`images-decors`, `images-cadre`, `images-vignettes`, `amorce`, `outils`, `itineraire`, `gl`, `maillages`, `etat`, `son`, `faune-reelle`, `decor`, `rendu`, `especes`, `faune-songe`, `voyage`, `interface`, `moteur`.

Les déclarations de premier niveau (`const`, `let`, `class`, `function`) sont partagées entre scripts classiques : il n'y a plus d'enveloppe, chaque fichier garde `'use strict'` (sauf `abysses-amorce.js`, qui reprend le code qui se trouvait hors de la fonction dans le fichier reçu). Seul l'ordre des instructions **exécutées au chargement** compte : les fonctions, les classes et les `let` lus plus tard n'ont pas d'ordre. Trois contraintes, à respecter si on déplace quoi que ce soit :

1. **Ordre des tirages de `Math.random` au chargement** : deux Atolla, deux Béroé (`faune-reelle`), puis `runSeed` (`decor`), puis le banc de poissons `School`, quatre `Fronds` et le `Shoal` (`faune-songe`). Cet ordre fixe les phases initiales des animaux : le changer change l'image. `banc/tirages.mjs` en donne la signature (identique à celle du fichier reçu).
2. **Ordre des crochets de lueurs** : tous les `glowHooks.push(...)` sont dans `abysses-voyage.js`, dans l'ordre d'origine (relief, mousse, sonar et sillage, banc de poissons, chorégraphie, frondes, banc, couronne de lunes). Les placer dans des fichiers différents changerait l'ordre de remplissage des lueurs.
3. **Données avant code** : `abysses-itineraire.js` (`sets`, `tint`, `score`…) ne dépend de rien et se charge tôt, car `decor` (`setColors`) et `etat` (`site=sites[0]`) la lisent au chargement.

Ce qui a été déplacé par rapport à l'ordre du fichier reçu (sans effet, vérifié) : `JSPEC` et `DREAMSPEC` vers `especes` ; `sets`, `tint`, `score`, `appointments` vers `itineraire` ; la grande déclaration `let site,shot,…` vers `etat` (avec `runSeed` retiré de la liste et déclaré dans `decor`, pour garder l'ordre des tirages) ; la musique de bord (`soundSpace`, `soundLine`, `music` et leurs variables) vers `son`, la déclaration `let scheduleMusic,broken,…,vol` étant coupée en deux (`scheduleMusic, vol` dans `son`, le reste dans `moteur`) ; les gestes du hublot (`ptr`, `tap`, écouteurs du canvas) vers `interface`.

**Sans WebGL** (contexte refusé, ou un nuanceur qui ne compile pas) : `fallback()` (diaporama 2D des décors avec neige) puis `window.stop()`, qui interrompt le chargement : les scripts suivants, qui supposent tous `gl`, ne s'exécutent pas. Conséquence : l'événement `load` n'a pas lieu dans ce cas. Le repli étire encore l'image en portrait (C16 du plan, à faire).

## Globales exposées

Tout ce qui suit est global (portée de script). Les fichiers P1 pourront les regrouper dans des objets (`DECOR`, `RENDU`, `FAUNE`, `SON`) sans toucher à l'ordre ci-dessus.

- `outils` : `$ sin cos abs pow sqrt PI TAU clamp sstep rnd ease f32 v3 perspective lookAt mul4 fail FL flow chainStep OneEuro`
- `amorce` : `pictures fallback canvas glOpt gl`
- `itineraire` : `sets tint gardens songs sites realRoute score appointments itinerary`
- `gl` : `shader program attribs depthExtension makeTarget freeTarget FSH PSRD VS_T FS_T VS_P FS_P VS_Q festival ringOrigin swarmForce bioP bioL lights giveLight lightField FS_B pHaze mistPass FS_C bindBackdrop cheapPass pT pP pB pC quad MAXPT ABS DPR rs rsCap RSMIN T resize`
- `maillages` : `skipUpload Mesh Grid Ribbons`
- `etat` : `time lampU lampUs lampEff paused cam lampPos lampCol lampAim SUB pool animals MEET dir trim rail routeTime rideStart leg manual scatter heading turn velocity cruise keys stick wrap deltaAng pathAt AIR follow release headingVec camUpdate project pick rayPoint relBasis relPt relDir NS snowP snowBuf snowGL seedSnow snowUpdate GMAX gbuf glows glowHooks nGlow sparkAcc glowGL SPARKC glow spark pushGlow glowsUpdate touchWater answer bookmark recall site shot elapsed holdSite auto single cast passage transition speed snowAmount bloom quality clock energy illumManual mutedLamp mode hideTimer doze textures stamp shotLen`
- `son` : `AC master sndOn sndToggle ping haptic scheduleMusic vol wetBus waterMotor motorPitch motorLevel motorLow propBeat stereoMotor nextWake nextVoice phrase lastPart lastEcho soundSpace soundLine music`
- `faune-reelle` : `Animal pulse Atolla Beroe Gel gelPool getGel`
- `decor` : `runSeed ambience fog psy seaColor pSea pod whales drawSea texture buffer fields drawWorld pPod model modelPod blue drawPod pRock seeded rockNoise stoneTex chunks SZ bed biome buildTile safe drawTerrain setColors inkCache stageCache inkFor cellUV stageMesh pStage drawStage`
- `rendu` : `drawList drawMesh drawPoints drawScene blit render`
- `especes` : `JSPEC DREAMSPEC bio reflect fant interpret extra catalog documented byId origRow`
- `faune-songe` : `LanternTree Veil Heart grid xyz send enrich Mirage RibbonFish Urchin memo actor School fish Shoal Fronds kelp liveKelp shoal`
- `voyage` : `pickSite direction legInfo firstSet spawnClock serial nearby rideEnd curtain queueSite board install arrive encounter direct stageZ foam foamBudget ringStart impulse sonar stimulate choreo entrances meeting sendGuest gardensAlong`
- `interface` : `ptr fx fy pinch lpT tap ptrUp paths icon add toastTimer toast toggleSound full display touchUI syncPlay togglePause setPower toggleLamp next panelMode savedFocus panel closePanel pad metres fmt portraits mapTab map clean filter query atlas detail slider range resume switchPilot resetInput pads focused pilot options guide lastHud hud lock awake`
- `moteur` : `broken last avg ns check stable showFPS step frame params start`
- images : `IMAGES_DECORS IMAGE_CADRE IMAGES_VIGNETTES`

Attention aux noms courts de premier niveau (`map`, `filter`, `range`, `next`, `add`, `full`, `pad`, `texture`, `buffer`, `site`, `time`…) : ils sont désormais visibles de tous les scripts de la page, donc de tout script ajouté plus tard.

## Repères pour la suite (P1)

Rien de ce qui suit n'est fait ; c'est ce que le découpage a rendu visible.
- Deux gestionnaires `window` pour `error` (`amorce` et `outils`) : un seul suffit (C17). Champ `img` des sites jamais lu. Notes d'espèces corrigées à l'exécution par `replace` dans `especes` et `interface` (C17).
- Petites fautes de texte non traitées (hors C1) : « observees » (Atolla vanhoeffeni), « 1000 à 4 000 m », « WebGL indisponible », « Essaie dans Chrome. » (§ 2.4 du plan).
- Le banc exige des identifiants stables (`#sites`, `#library`, `#helm`, `#view`…) ; si l'interface change, adapter `banc/run.mjs`.
- Les décors décodent tous avant le démarrage (`Promise.all(… img.decode())` dans `moteur`).

## Vérification (banc déterministe, `banc/`)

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
