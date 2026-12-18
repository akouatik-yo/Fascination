# Sources ouvertes — inventaire des briques (Voyages et Fascinations)

**Inventaire du jeudi 17 décembre 2026, 13 h 57 (heure de Paris, lue par `TZ=Europe/Paris date`).**
Inventaire seul : aucun code n'a été modifié. Il sert à décider quelles briques améliorer avant l'arrivée des nouveaux modules.

## Comment lire ce document

- **[V] vérifié** : lu pendant l'inventaire dans une source primaire : en-tête ou fichier LICENSE du code, `npm view` (registre npm), historique git du dépôt d'origine (clone public en lecture seule : premier et dernier commit), deps.dev (licence, tickets ouverts, indicateur « Maintained » d'OpenSSF Scorecard, daté du 24/08/2026 donc **en retard** sur les relances récentes), données de compatibilité `@mdn/browser-compat-data` 8.1.13 (versions de Chrome Android et de la WebView Android), pages w3.org/TR (état des spécifications).
- **[D] déduit** : conclusion tirée de ce qui précède ou de connaissances générales (dates de publications scientifiques hors `CREDITS.md`, gains estimés). À confirmer avant d'engager un lot.
- **[?] inconnu** : non vérifiable pendant l'inventaire (voir « Limites »).
- **Effort** : *faible* (moins d'une demi-journée), *moyen* (un lot), *élevé* (plusieurs lots). **Gain** : pour NOS modules (image, fluidité sur tablette, robustesse), pas pour le projet d'origine.

### Limites de l'inventaire
- L'API REST de GitHub a été **refusée** (403) : pas de date de création « officielle » du dépôt, pas d'état « archivé », pas de nombre exact de tickets par l'API. Remplacés par la date du **premier commit** (clone git public) et par deps.dev quand le projet y est connu. Pour `cesarvenzac/lava`, `stegu/psrdnoise`, `pmndrs/use-gesture` et `sobotka/AgX`, deps.dev ne connaît pas le projet : tickets ouverts **[?]**.
- Shadertoy est refusé (403) : l'extrait « Hash without Sine » n'a pas pu être relu à sa source.
- Maven Central a refusé les requêtes directes (429, trop de requêtes) : les versions des outils Android viennent de deps.dev.
- **Aucune mesure sur appareil réel** n'existe encore pour les quatre briques Voyages (tous les chiffres d'images par seconde viennent de Chromium sans tête avec rendu logiciel SwiftShader). Toute recommandation de performance est donc **[D]**.

## Constat d'ensemble

Le dépôt n'a **aucun gestionnaire de paquets** : sur toutes les branches (`main`, `app-unique`, `jeunesse`, `rendu-a`, `rendu-b`, les onze `rendu-b-encours-*`, l'ancienne branche d'essai d'octobre et `voyages`), aucun `package.json`, aucun dossier `vendor/`, `lib/` ou `third_party/`, aucun fichier `.min.js`, aucun Gradle **[V]**. Presque tout est **réécrit** d'après des méthodes publiées. Le code tiers réellement livré tient en **deux bibliothèques** (dans Voyages) et **deux extraits** de quelques lignes (dans Fascinations et Voyages). S'y ajoutent quatre polices, et une chaîne de construction de l'APK qui s'appuie sur quatre archives Java téléchargées.

Conséquence : la question « une IA peut-elle améliorer des briques open source négligées ? » porte surtout sur **une seule bibliothèque vivante et décisive** (`@cesarvenzac/lava`), sur **la chaîne APK** (des pièces figées depuis 2012 et 2017) et sur **nos propres briques partagées**, qui ont été réécrites d'après des publications parfois dépassées.

| Inventaire | Nombre |
|---|---|
| Projets open source livrés dans l'application (code, extraits, polices) | 8 |
| Outils open source de construction et d'essai | 9 |
| Bibliothèques évaluées ou citées par les archives, non reprises | 22 |
| API web utilisées (ou utiles et absentes) | 22 |
| Méthodes publiées réimplémentées (lignes des tableaux, certaines en regroupent plusieurs) | 24 pour Voyages, 10 propres à Fascinations |

## 1. Projets open source livrés dans l'application

| # | Projet | Licence | Créé | Dernière version | Dernier commit | État | Où, comment | Potentiel |
|---|---|---|---|---|---|---|---|---|
| L1 | **@cesarvenzac/lava** (César Venzac) | MIT [V] | 25/11/2026 [V] | 1.0.0, 28/11/2026 [V] | 28/11/2026, 4 commits [V] | très jeune, un seul auteur, silencieux depuis 3 semaines | Voyages `lave` : simulation, champ, boucle, états chauds réunis dans `lave-noyau.js` (quasi tels quels), rendu dans `lave-rendu.js`, pilotage dans `lave-moteur.js` ; copie figée en 1.0.0, **à jour** | **très fort** |
| L2 | **psrdnoise** (Stefan Gustavson, Ian McEwan) | MIT, en-tête du fichier [V] | 02/07/2021 (1er commit) [V] | fichier « Version 2021-12-02 », étiquette v1.0.0 [V] | 07/03/2023 [V] | terminé, stable (0 commit en 12 mois) | Voyages `feu` : `feu-glsl.js` (constante `PSRD`), réécrit depuis la forme publiée, périodicité retirée ; `LICENCE-psrdnoise-MIT.txt` | faible |
| L3 | **AgX minimal** (Benjamin Wrensch, d'après l'AgX de Troy Sobotka) | MIT déclarée dans le commentaire [?] | 2023 (d'après le commentaire) | — | dépôt de Sobotka : 16/02/2022 → 26/03/2025, **sans fichier de licence** [V] | extrait figé | Fascinations `app/js/fkrendu.js` (`tonAgX`), branches `app-unique`, `rendu-a`, `rendu-b`, `rendu-b-encours-*` ; pas dans Voyages | moyen (harmoniser) |
| L4 | **Hash without Sine** (David Hoskins) | MIT déclarée par l'auteur [?] (Shadertoy refusé) | 2014 [D] | — | — | extrait figé | `app/js/fkgl.js` (`hash12`) sur toutes les branches ; recopié dans les quatre briques Voyages | faible (remplacer) |
| L5 | **Space Grotesk** (Florian Karsten) | OFL-1.1 [V] | 19/12/2017 [V] | 2.0.0 ; paquet @fontsource 5.3.1, 06/12/2026 [V] | 02/09/2021 [V] | figé (police finie) | `android/fonts/` (woff2 intégrés dans l'APK) ; version web par Google Fonts | nul |
| L6 | **JetBrains Mono** | OFL-1.1 [V] | 01/03/2019 [V] | v2.304 ; @fontsource 5.3.1 [V] | 31/01/2025 [V] ; 211 tickets ouverts | ralenti | idem L5 | nul |
| L7 | **Atkinson Hyperlegible** (Braille Institute) | OFL-1.1 [V] | 10/03/2021 [V] | @fontsource 5.3.1 [V] | 29/04/2021 [V] | **dépôt archivé** (deps.dev) [V] ; successeur « Atkinson Hyperlegible Next » (@fontsource depuis le 02/03/2025) [V] | `jeunesse/polices/` (version jeunesse, toutes branches) | faible à moyen (lisibilité) |
| L8 | **Andika** (SIL International) | OFL-1.1 [V] | 05/06/2017 [V] | v7.000 [V] | 17/12/2026, 94 commits en 12 mois [V] | actif | `jeunesse/polices/` sur `app-unique`, `rendu-a`, `rendu-b`, `jeunesse` (absente de `main`) | nul |

Le jeu de paramètres « léger » de la lampe vient d'une version d'archive qui se déclare « MIT, Lueur contributors ». Ce n'est pas un projet open source identifiable, et sa validité juridique n'est pas tranchée (voir `CREDITS.md`). Il n'est pas compté ici.

## 2. Chaîne de construction et d'essai

| # | Outil | Licence | Version figée chez nous | Dernière version | Dernier commit | État | Rôle | Écart |
|---|---|---|---|---|---|---|---|---|
| O1 | **Apktool** (`apktool-cli`, fournit `aapt2` et la table du système) | Apache-2.0 [V] | 3.0.3 | 3.0.3, 19/07/2026 [V] | 14/12/2026 ; 77 tickets ouverts [V] | actif | `tools/build-apk.mjs` | à jour |
| O2 | **dx** reconditionné (`dalvik-dx`) | Apache-2.0 [V] | 16.0.1 | 16.0.1, 12/11/2025 [V] | 04/12/2026 [V] | reconditionnement actif, mais l'outil dx lui-même est remplacé par D8/R8 chez Google [D] | compile le code Dalvik | à surveiller |
| O3 | **android.jar** (`com.google.android:android`) | Apache-2.0 [D] | 4.1.1.4 (API 16) | **4.1.1.4, 24/08/2012** : plus aucune version depuis [V] | — | **abandonné** | sert à compiler `MainActivity.java`, alors que le manifeste vise l'API 34 (min. 24) | **14 ans** |
| O4 | **apksig** (signature des APK) | Apache-2.0 [V] | **2.3.0 (06/03/2017)** | 9.5.3, 25/11/2026 [V] | — | actif chez Google | signe les APK (schémas v1 et v2) | **9 ans** |
| O5 | **Playwright** | Apache-2.0 [V] | non figée (installée à part, `/opt/node22`) | 1.66.0, 10/12/2026 [V] | — | très actif | bancs `tools/*.mjs` et essais des briques Voyages (Chromium, SwiftShader) | version non épinglée |
| O6 | **actions/checkout** | MIT [D] | v7.0.1 (épinglée par empreinte) | v7.0.1 [V] | — | actif | workflow de signature | à jour |
| O7 | **actions/setup-java** | MIT [D] | v6.1.0 | v6.3.0 [V] | — | actif | idem | mineur |
| O8 | **actions/setup-node** | MIT [D] | v7.1.0 | v7.2.0 [V] | — | actif | idem | mineur |
| O9 | **Python, NumPy, Pillow** | PSF, BSD-3, MIT-CMU [D] | non figées | — | — | actifs | fabrication hors dépôt des masques et du WebP de `artifice` (non livrés) | — |

Également écrits en interne : `tools/zipalign.py` remplace l'outil zipalign du SDK, `tools/build.mjs` assemble les pages, et les fichiers autonomes de Voyages sont produits par un script de quelques lignes.

## 3. Bibliothèques évaluées ou citées, non reprises

Elles comptent pour deux raisons : ce sont les **alternatives** à nos réécritures, et c'est parmi elles que l'on cherche des projets négligés à reprendre. Licences lues dans le registre npm ou dans le fichier LICENSE du dépôt [V], sauf mention.

| Projet | Licence | Créé | Dernière version | Dernier commit | État | Citée par, pourquoi écartée |
|---|---|---|---|---|---|---|
| Hammer.js | MIT | 02/03/2012 | 2.0.10 (26/11/2026), puis 2.1.0-rc.6 (05/12/2026) | 26/11/2026 ; 45 tickets | **relancé fin novembre 2026 après 10 ans d'arrêt** (2.0.8 datait du 22/04/2016) | `artifice` (gestes) : les Pointer Events suffisent |
| @use-gesture/vanilla | MIT | 09/05/2021 (paquet) | 10.3.1 (21/03/2024) | 21/03/2024 | ralenti (0 commit en 12 mois) | `artifice` (gestes) |
| lz-string | MIT | 08/05/2013 | 1.5.0 (04/03/2023) ; 2.0.0-rc.0 étiquetée | 30/10/2026 ; 57 tickets | ralenti | `artifice` (sérialisation) |
| fflate | MIT | 28/08/2020 | 0.8.4 (07/12/2026) | 07/12/2026 | actif | `artifice` ; `CompressionStream` natif suffit |
| pako | MIT et Zlib | 25/01/2014 | 3.0.3 (26/10/2026) | 05/12/2026 | actif | alternative à fflate (non citée par les archives) |
| tweakpane | MIT | 11/05/2016 | 4.0.5 (03/11/2024) | 15/03/2026 ; 32 tickets | ralenti | interface de réglages : absente des notes du dépôt, évaluée pour cet inventaire |
| lil-gui | MIT | 30/07/2019 | 0.21.0 (12/10/2025) | 12/10/2025 ; 19 tickets | ralenti | idem |
| perfect-freehand | MIT | 16/02/2021 | 1.2.3 (01/02/2026) | 01/02/2026 ; 22 tickets | actif, lent | archive `sable` v3 (lissage du doigt) : remplacée par le filtre One Euro |
| three.js | MIT | 07/12/2012 (paquet) | 0.187.0 (30/10/2026) | — | très actif | archives `sable` : rendu réécrit en WebGL2 direct |
| simplex-noise | MIT | 07/08/2012 | 4.0.3 (26/07/2024) | 26/07/2024 | stable, inactif | archives `feu`, `sable` |
| alea | MIT | 19/10/2012 | 1.0.1 (07/09/2021) | 07/09/2021 | **abandonné** | archives `sable` |
| twgl.js | MIT | 26/03/2015 | 7.0.5 (01/12/2026) | 30/11/2026 ; 54 tickets | actif | archive `artifice` |
| webgl-noise (Ashima Arts, Stefan Gustavson) | MIT (LICENSE) | 23/02/2011 | — | 27/04/2025 (fork Gustavson) ; 15/11/2024 (Ashima) | stable, inactif | archives `feu` ; les bruits viennent de `fkgl.js` |
| glsl-noise (stackgl) | MIT | 27/09/2013 | 0.0.0 (2013) | 27/12/2015 | **abandonné** | — (alternative ancienne, à ignorer) |
| WebGL-Fluid-Simulation (Pavel Dobryakov) | MIT (LICENSE) | 04/08/2017 | — | 12/11/2024 ; **75 tickets** | inactif | archives `feu` (architecture) : le solveur vient de `s-feu.js` |
| BlackBodyRadiation (zubetto) | MIT (LICENSE) | 18/05/2021 | — | 21/04/2022 | **abandonné** | archives `feu` : remplacée par Planck × CIE |
| volume-meter (Chris Wilson) | MIT (LICENSE) | 27/01/2014 | — | 14/09/2022 | inactif | idée du détecteur de souffle |
| OneEuroFilter (Géry Casiez, implémentations de référence) | BSD-3-Clause (en-têtes) | 03/08/2023 | `1eurofilter` 1.3.0 (15/02/2026) | 18/11/2026 | actif | référence de notre réécriture |
| @david18284/one-euro-filter | BSD-3-Clause | 17/08/2020 | 1.0.3 (14/04/2023) | 14/04/2023 | inactif | archive `artifice` |
| vis-timeline | Apache-2.0 ou MIT | 16/04/2013 | 8.6.0 (06/12/2026) | 17/12/2026 ; 312 tickets | très actif | frise du compositeur : trop lourde, pas pensée pour le doigt |
| Lucide | ISC | 06/10/2020 (paquet) | 1.94.0 (17/12/2026) | — | très actif | icônes dessinées à la main |
| vite-plugin-singlefile | MIT | 09/01/2021 | 2.3.4 (17/10/2026) | 17/10/2026 | actif | pages autonomes assemblées par script |

React, React DOM, Tailwind CSS, Vite, clsx et tailwind-merge sont cités par toutes les archives et n'ont pas été interrogés : rien n'en sera repris, puisque les pages sont en JavaScript simple.

## 4. Briques technologiques : API web

Support relevé dans `@mdn/browser-compat-data` 8.1.13 [V] ; état des spécifications lu sur w3.org/TR [V]. La WebView Android compte parce que l'APK de Fascinations s'exécute dedans (minSdk 24, WebView mise à jour par le Play Store [D]).

| API | Spécification | Chrome Android / WebView | Utilisée par | Plus récent, meilleur, ou absent |
|---|---|---|---|---|
| WebGL 2 | Khronos 2017 [D] | 58 / 58 | les 4 briques ; Fascinations `fkgl.js` (un contexte partagé) | WebGPU |
| WebGL 1 | Khronos 2011 [D] | 25 / 4.4.3 | repli de `feu` (`feu-repli.js`) | — |
| Textures 3D (WebGL 2) | — | idem | `lave` (champ 40 × 100 × 40, 8 bits) | — |
| Rendu instancié | — | idem | `sable`, `artifice` ; 4 machines de `app-unique` | — |
| Cibles flottantes (`EXT_color_buffer_float`, `_half_float`) | — | 56 / 56 | les 4 briques ; `fkgl.js` | — |
| **WebGPU** | W3C, version candidate mise à jour le 16/11/2026 | **121 / 121** (Safari iOS 26) | **nulle part** | calcul sur GPU (SPH, sable, particules) ; selon l'appareil |
| Web Workers | HTML | 18 / 4.4 | `lave`, `sable` (worker fabriqué depuis la source d'une fonction, repli dans la page) ; **aucune machine de Fascinations** | OffscreenCanvas (69 / 69) pour rendre hors du fil principal |
| SharedArrayBuffer | ECMAScript | 89 / **absent de la WebView** [V] | — | rend le SPH à plusieurs workers difficile dans l'APK [D] |
| WebAssembly SIMD | WebAssembly | 91 / 91 | — | piste pour le SPH sur processeur |
| Web Audio | W3C ; prochaine version en brouillon (22/09/2026) | 35 / 37 | les 4 briques ; Fascinations (`fk-son.js`, `bruits.js`, machines Sons) | **AudioWorklet** (66 / 66) jamais utilisé |
| ConvolverNode, DynamicsCompressorNode, AnalyserNode | idem | 18 / 4.4 | réverbération et compresseur : `artifice`, `fk-son.js` ; analyse : souffle de `feu` et `sable` | — |
| getUserMedia (micro) | W3C | 53 / 53 | souffle de `feu` et `sable` ; une machine de Fascinations | — |
| Compression Streams | WHATWG | 80 / 80 (gzip, deflate) ; `deflate-raw` 103 ; **brotli et zstd absents** [V] | états chauds de `lave` et `sable` (gzip + base64) | `deflate-raw` (en-tête plus court) |
| Screen Wake Lock | W3C, brouillon du 24/11/2026 | 84 / 84 | `feu`, `sable`, `artifice` ; **absent de `lave`** [V] | — |
| Vibration | W3C, version candidate du 21/05/2026 | 32 / 4.4.3 ; **absent de Safari iOS** | `sable`, `artifice` ; 8 fichiers de Fascinations (permission dans l'APK) | — |
| Pointer Events | **niveau 3 recommandé par le W3C le 30/06/2026** | 55 / 55 | partout | `getCoalescedEvents` (58) et `getPredictedEvents` (77) **utilisés nulle part** |
| Fullscreen | WHATWG | 71 / 71 | les 4 briques | — |
| localStorage, IndexedDB | HTML, W3C | anciens | réglages de toutes les briques, programmes du compositeur ; IndexedDB dans un fichier de Fascinations | — |
| Service Worker, manifeste d'application web | W3C | 40 / 40 | Fascinations web (`app/sw.js`) | — |
| `prefers-reduced-motion` | CSS | 74 / 74 | Fascinations (CSS) et jeunesse ; **pas Voyages** (en attente de décision) | — |
| speechSynthesis | W3C (CG) | 33 / **absent de la WebView** [V] | lecture à voix haute du labo jeunesse (`app-unique`), avec détection | muet dans l'APK [D] |
| WebP (décodage) | — | ancien | photo de `artifice` (WebP en base64) | — |

## 5. Briques technologiques : méthodes publiées

Dates de publication reprises de `CREDITS.md` et des en-têtes de code ; variantes plus récentes **[D]** (de mémoire, à vérifier avant un lot).

### Utilisées par Voyages (et souvent par Fascinations)

| Méthode | Publication | Où | Variante plus récente ou meilleure [D] | Intérêt |
|---|---|---|---|---|
| SPH, relaxation de double densité | Clavet, Beaudoin, Poulin, SCA 2005 | `lave` (via L1) | PBF (Macklin, Müller 2013), DFSPH (Bender, Koschier 2015), MLS-MPM (Hu et al. 2018), toutes mieux adaptées au GPU | **fort** (coût) |
| Tension de surface | Akinci, Akinci, Teschner 2013 | `lave` | tension implicite (Jeske et al. 2023) [?] | faible |
| Fluides stables, confinement du tourbillon | Stam 1999 ; Fedkiw, Stam, Jensen 2001 | `feu` ; `s-feu.js`, `s-flux.js`, `s-eau.js` | advection MacCormack/BFECC (Selle et al. 2008), pression multigrille | **moyen** (flammes plus nettes, même définition) |
| Turbulence par rotationnel d'un bruit | Bridson, Hourihan, Nordenstam 2007 | `feu` | — | — |
| psrdnoise | Gustavson, McEwan, JCGT 2022 | `feu` | aucune ; texture de bruit précalculée (déjà dans `artifice`) | faible |
| Planck × fonctions CIE 1931 | ajustement de Wyman, Sloan, Shirley 2013 | `feu`, `artifice` | table CIE interpolée (déjà dans FKR, `fkrendu.js` : « les approximations analytiques se trompent aux extrémités ») ; fonctions CIE 2015 (CIE 170-2) | moyen (justesse des violets et des rouges) |
| Halo en pyramide (13 lectures, moyenne de Karis) | Jimenez 2014 | `feu`, `sable`, `artifice`, `lave` | filtre double de Kawase (Bjørge 2015), pensé pour les GPU mobiles | **moyen** (tablette) |
| Ajustement ACES | Narkowicz 2016 ; Hill | les 4 briques | AgX (Sobotka ; déjà dans FKR), PBR Neutral de Khronos (2024) | moyen (cohérence avec Fascinations) |
| Courbe filmique | Lottes 2016 | `artifice` ; FKR | — | — |
| Bruit de gradient entrelacé | Jimenez 2014 | les 4 briques | bruit bleu spatio-temporel (Wolfe et al. 2022) | faible |
| Hachage « sans sinus » | Hoskins 2014 | les 4 briques | hachage PCG (Jarzynski, Olano, JCGT 2020), **déjà dans FKR** | faible effort, robustesse |
| Filtre One Euro | Casiez, Roussel, Vogel, CHI 2012 | `lave`, `sable` | toujours la référence ; à combiner avec les évènements groupés et prédits des Pointer Events | moyen |
| Filtrage B-spline cubique | Sigg, Hadwiger 2005 | `feu` | — | — |
| Transport éolien par paquets | Werner 1995 | `sable` | automates de dunes (ReSCAL, Narteau et al. 2009) [?] | faible |
| Talus et hystérésis ; érosion thermique | Bagnold ; Pelletier 2015 ; Musgrave, Kolb, Mace 1989 | `sable` | érosion hydraulique sur GPU (Mei, Decaudin, Hu 2007) | moyen (`sable-suspendu` tourne sur le processeur) |
| Ombres douces dans un champ de hauteur ; occlusion par horizon | Quilez ; Bavoil, Sainz 2008 | `sable` | GTAO (Jimenez 2016) | faible |
| Micro-facettes GGX ; Fresnel | Walter et al. 2007 ; Schlick 1994 | `sable`, `artifice` | — | — |
| Fonction de phase | Henyey, Greenstein 1941 | `sable`, `artifice` ; FKR | mélange Henyey-Greenstein et Draine (Jendersie, d'Eon 2023) [?] | faible |
| OkLab / OKLCH | Ottosson 2020 | `artifice`, palettes de `lave` ; FKR | Okhsv/Okhsl (Ottosson 2021) | — |
| Palettes en cosinus | Quilez | `lave` | — | — |
| Bokeh en une passe | Gustafsson | `lave` | — | — |
| Bruit rose | Kellet (filtre publié) | `artifice` ; `bruits.js` | — | — |
| Simplification d'un tracé | Ramer 1972 ; Douglas, Peucker 1973 | `artifice` | — | — |
| Divers (physique) | Royer et al. 2009 (filet), Andreotti 2004 (chant des dunes), Atwood-Stone et McEwen 2013, balistique avec traînée, spirale de Fibonacci | `sable`, `artifice` | — | — |

### Propres aux machines de Fascinations

| Méthode | Publication [D] | Machine | Variante plus récente [D] |
|---|---|---|---|
| Réaction-diffusion de Gray-Scott | Pearson 1993 | `s-rd.js` | — |
| Lenia | Chan 2019 | `s-vie.js` | Flow-Lenia (Plantec et al. 2023) |
| Physarum | Jones 2010 | `s-blob.js` | — |
| Agrégation limitée par diffusion ; claquage diélectrique | Witten, Sander 1981 ; Niemeyer, Pietronero, Wiesmann 1984 | `s-foudre.js` | — |
| Boids | Reynolds 1987 | `s-murmu.js` | — |
| Séparation de phase (cire 2D) | Cahn, Hilliard 1958 | `s-lave.js` | — |
| Attracteurs (Lorenz 1963, Clifford, De Jong), RK4, Verlet | classiques | `s-attracteur.js`, `s-abysses.js` | — |
| Corde pincée | Karplus, Strong 1983 | `fk-son.js`, `s-harpe.js` | guides d'ondes (Smith 1992), en AudioWorklet |
| Sons de Shepard et de Risset | Shepard 1964 ; Risset | `s-sonillus.js`, `s-fractales.js` | — |
| AgX, Lottes, OkLab, PCG, Planck × CIE (table) | voir plus haut | `fkrendu.js` (FKR 1.3.0, branches `app-unique` et `rendu-*`) | — |

### Nos briques partagées (GPL-3.0, ce dépôt)

Ce ne sont pas des projets open source extérieurs, mais c'est là que le travail est le plus rentable : le code est à nous et sert déjà partout.
- **Fascinations** : `fkgl.js` (boîte à outils WebGL2), `fkrendu.js` (FKR, science des couleurs, développement HDR, bruits ; seulement sur `app-unique` et `rendu-*`), `fk-son.js`, `bruits.js`, `fk.js`.
- **Voyages** : le worker fabriqué depuis la source d'une fonction, l'état chaud compressé, le halo en pyramide, le détecteur de souffle, le filtre One Euro, la baisse de qualité « tôt, au plus N fois ».
- **Doublons constatés** [V] : Voyages recopie `hash12` alors que FKR a PCG ; Voyages utilise l'ajustement de Wyman là où FKR intègre une table CIE ; les briques terminent leur image par ACES, FKR par AgX ou Lottes.

## 6. Détails par projet

### L1 — @cesarvenzac/lava
- **Dépôt** : github.com/cesarvenzac/lava ; paquet npm `@cesarvenzac/lava`. Versions 0.1.0 (25/11), 0.2.0 et 0.3.0 (27/11), 1.0.0 (28/11/2026). TypeScript, avec des tests unitaires et une intégration continue dans le dépôt. Aucune dépendance [V].
- **Chez nous** : `lave-noyau.js` réunit `sim.js`, `field.js`, `loop.js` et `warm.js` de la 1.0.0, sans modules ES (ouverture en file://). Les ajouts « [Voyages] » sont marqués : trois cuves sans lampe, le doigt, la puissance de l'ampoule, la « colonne » qui évite de lancer des rayons dans le vide. Notre copie correspond à la **dernière version** : aucun commit en amont depuis [V].
- **Ce qui limite nos modules** : tout le SPH tourne sur **un seul cœur**. Avec 8 000 particules, il atteint 0,73 à 0,86 × le temps réel sur la machine d'essai ; il faut descendre à 2 527 particules pour le temps réel. Sur tablette, la lampe ralentira [D]. Le rendu par lancer de rayons de la passe `LAMPE` est calculé à pleine définition.
- **Améliorations envisageables** [D] :
  1. Boucle SPH en **WebAssembly SIMD** (fonctionne dans la WebView depuis la version 91, sans SharedArrayBuffer). Gain estimé ×2 à ×4 sur le processeur. Effort moyen.
  2. SPH sur **GPU**, en WebGPU (WebView 121) avec repli WebGL2, ou directement en WebGL2 par textures et tri spatial. Permettrait 20 000 à 50 000 particules ou une cuve plus fine. Effort élevé. Une variante PBF ou MLS-MPM serait plus naturelle sur GPU que la double densité.
  3. Lancer de rayons de la cire en demi-définition, puis remontée guidée par la profondeur. Effort faible à moyen.
- **Amont, fork ou remplacement** : nous avons déjà, de fait, un fork. La licence MIT est compatible avec la GPL-3.0 du dépôt, avis conservé. L'auteur est actif (quatre versions en trois jours) : les parties génériques (accélération, correctifs) peuvent lui être **proposées en amont**. Les ajouts propres à Voyages restent chez nous. Il n'existe pas d'alternative toute faite de qualité comparable pour une cire en gouttes [D].
- **Inconnu** : tickets ouverts (API GitHub refusée), intentions de l'auteur.

### L2 — psrdnoise
- **Dépôt** : github.com/stegu/psrdnoise ; article publié au JCGT (vol. 11, 2022, d'après l'adresse jcgt.org/published/0011/01/02) [D]. En-tête du fichier `psrdnoise3.glsl` : « Version 2021-12-02, published under the MIT license », (c) 2021 Stefan Gustavson et Ian McEwan [V]. Notre copie suit cette version.
- **État** : 108 commits ; le dernier (07/03/2023) ajoute des liens vers des portages HLSL [V]. Projet **terminé**, pas abandonné.
- **Améliorations** : rien à corriger [D]. Pour l'économie sur tablette, on peut remplacer le bruit calculé à chaque pixel par une texture précalculée, comme le fait déjà `artifice`. Un portage WGSL ne servirait que le jour où l'on passera à WebGPU. Gain faible : **ne pas investir**.

### L3 — AgX minimal
- Le commentaire de `fkrendu.js` attribue l'extrait à Benjamin Wrensch (2023, MIT) d'après Troy Sobotka. La source de l'extrait n'a pas été relue [?]. Le dépôt `sobotka/AgX` (16/02/2022 → 26/03/2025) **n'a pas de fichier de licence** et son README n'en mentionne pas [V] : l'extrait minimal est une réécriture des courbes, pas une copie du dépôt [D].
- **Piste** : choisir **un** opérateur de fin d'image commun à Voyages et à Fascinations (AgX, ou PBR Neutral de Khronos), pour que les briques intégrées dans Fascinations gardent les teintes de la cabine. Effort faible, gain moyen (cohérence).

### L4 — Hash without Sine
- Une ligne, recopiée dans `fkgl.js` et dans les quatre briques. Licence MIT déclarée par l'auteur [?]. FKR l'a déjà remplacé par **PCG** (Jarzynski et Olano 2020), qui reste juste loin de l'origine. **Piste** : faire de même dans Voyages. Effort faible, gain faible (pas de motif ni de grain figé sur les grandes coordonnées).

### L5 à L8 — Polices
- Toutes sous OFL-1.1, avec avis joints (`android/fonts/`, `jeunesse/polices/`) [V]. L'OFL permet de les livrer avec un logiciel GPL.
- **Atkinson Hyperlegible** : dépôt archivé ; la famille « Next » (2025) en prend la suite [V]. À évaluer pour la version jeunesse (lisibilité, chiffres, accents) : effort faible.
- La version web (`app/index.html`) charge Space Grotesk et JetBrains Mono depuis Google Fonts [V], ce que les pages construites dans `dist/` ne font pas. Intégrer les fichiers comme dans l'APK supprimerait la seule requête réseau tierce (vie privée, hors ligne). Effort faible.

### O3, O4 (et O2) — chaîne APK
- `android.jar` API 16 (2012) et `apksig` 2.3.0 (2017) sont les deux pièces les plus anciennes de tout le projet [V]. Compiler contre l'API 16 oblige à appeler par réflexion tout ce qui est plus récent (on le voit pour l'API 17 dans `MainActivity.java`). Apksig 2.3.0 ne connaît que les schémas v1 et v2 [D], alors que le manifeste vise l'API 34.
- **Piste** : passer `apksig` en 9.5.x, compiler contre un `android.jar` récent, et remplacer dx par D8. Il faudra vérifier **où** trouver un `android.jar` récent et D8 sur un dépôt joignable, puisque le script évite dl.google.com : c'est **[?]**. C'est de la **mise à jour, pas de l'amélioration par IA** : effort faible à moyen, gain en robustesse et en sécurité, rien à l'écran. Ces fichiers touchent la signature : à faire avec la personne qui garde la clé, hors de l'atelier Voyages.

## 7. Recommandations, classées par rapport gain / effort

**Avant tout (prérequis, effort faible)** : **mesurer les quatre briques sur la tablette cible**. Il suffit d'ouvrir chaque fichier autonome et de noter les images par seconde, sans rien modifier. Sans ces mesures, chacun des gains annoncés ci-dessous reste une déduction [D].

| Rang | Action | Brique | Gain | Effort | Statut |
|---|---|---|---|---|---|
| 1 | Ajouter le Wake Lock à `lave`, comme dans les trois autres briques | API | moyen (l'écran ne s'éteint plus pendant la contemplation) | faible | absence [V] |
| 2 | Lisser les gestes par les évènements groupés et prédits des Pointer Events, avant le filtre One Euro | `sable`, `lave`, `artifice` (compositeur, bac) | moyen (traits continus, moins de retard au doigt) | faible | non utilisés [V], gain [D] |
| 3 | Unifier nos briques partagées : PCG à la place de `hash12`, table CIE de FKR, un seul opérateur de fin d'image | Voyages et FKR | moyen (cohérence en vue de l'intégration dans Fascinations) | faible | doublons [V] |
| 4 | Accélérer le SPH de `@cesarvenzac/lava` en WebAssembly SIMD, puis proposer le travail en amont | L1 | **fort** (8 000 particules en temps réel, ou davantage) | moyen | goulot [V] sur SwiftShader, gain [D] |
| 5 | Halo : comparer sur la tablette le filtre double de Kawase à notre pyramide de Jimenez | `feu`, `sable`, `artifice`, `lave` | moyen sur GPU mobile | moyen | [D] |
| 6 | Advection MacCormack/BFECC dans le solveur des flammes | `feu`, puis `s-feu.js`, `s-eau.js`, `s-flux.js` | moyen (flammes plus nettes à définition égale) | moyen | [D] |
| 7 | Mettre à jour la chaîne APK (apksig 9.5.x, `android.jar` récent, D8) | O2–O4 | robustesse, sécurité | faible à moyen | retard [V], faisabilité [?] |
| 8 | Polices : évaluer Atkinson Hyperlegible Next ; intégrer les polices de la version web | L5–L7 | faible à moyen | faible | [V] |
| 9 | Chemin WebGPU pour les briques lourdes (SPH, terrain et grains de `sable`, particules d'`artifice`), avec repli WebGL2 | toutes | fort si la tablette le permet | élevé | support WebView 121 [V], appareil [?] |
| 10 | Son en AudioWorklet (crépitements, cordes, chant des dunes hors du fil principal) | `feu`, `sable`, `artifice`, `fk-son.js` | faible à moyen | moyen | [D] |

**À ne pas entreprendre** : améliorer psrdnoise, le filtre One Euro ou webgl-noise (projets finis et justes). Reprendre les bibliothèques écartées : Hammer.js revit depuis fin novembre 2026, mais les Pointer Events suffisent toujours ; lz-string et fflate ne servent à rien tant que `CompressionStream` existe. Reprendre des projets inactifs que nous n'utilisons pas (WebGL-Fluid-Simulation, BlackBodyRadiation, volume-meter, alea, glsl-noise) : un travail en amont n'y profiterait pas à nos modules.

**Où une amélioration assistée par IA rapporte vraiment** : une seule brique open source extérieure le justifie, `@cesarvenzac/lava` (jeune, sous MIT, décisive pour la lampe, limitée par le processeur). Pour le reste, le levier est dans **nos propres briques** (rangs 2, 3, 5, 6, 9, 10). Ce sont des réécritures maison de méthodes publiées entre 1941 et 2016, dont plusieurs ont depuis des variantes plus adaptées aux GPU mobiles.

**Compatibilité des licences** [V pour le LICENSE du dépôt] : le dépôt est sous GPL-3.0. MIT, BSD-3-Clause, ISC, Zlib et Apache-2.0 peuvent y être intégrés en conservant les avis. L'OFL-1.1 permet de livrer les polices. Le code des archives sans licence ne peut toujours pas être copié tel quel.

## 8. Ajout du lot 5 — Nimbus (17/12/2026, 17 h 55, heure de Paris)

Inventaire des briques open source présentes dans le module reçu (un ciel et un théâtre de la foudre, fusionnés) et de ce qui en est gardé dans `briques/nimbus/`. Mêmes conventions qu'aux sections 1 à 7 : **[V]** lu dans le registre npm (`npm view`, `npm view <paquet> time --json`, archive du paquet) ou dans un clone public en lecture seule (premier et dernier commit, fichier LICENSE) ; **[?]** déclaré par le module reçu, non vérifiable.

### 8.1 Livrées dans l'application

| # | Projet | Licence | Créé | Dernière version | Dernier commit | État | Où, comment | Potentiel |
|---|---|---|---|---|---|---|---|---|
| L9 | **SunCalc** (Volodymyr Agafonkin) | BSD-2-Clause [V] (LICENSE du paquet 2.1.4) | paquet npm le 07/12/2011, 1er commit le 25/08/2011 [V] | **2.1.4, 10/11/2026** [V] (2.0.0 le 18/06/2026 : réécriture « précision », Meeus, ΔT, réfraction, parallaxe de la Lune ; 1.9.0 datait du 07/02/2022) | 10/11/2026, 169 commits [V] | **actif, relancé en 2026** | `briques/nimbus/suncalc.js` (index.js 2.1.4 devenu script classique) + adaptateur 1.9 → 2.x dans `nimbus-ciel.js` ; utilisé aussi par une autre brique de Voyages (lot en cours, `briques/artifice/`) | nul (rien à améliorer : l'auteur vient de le refaire ; **monter de version** suffisait) |
| L10 | **three.js** — AgX seul | MIT [V] | paquet npm 07/12/2012 [V] | 0.187.0, 30/10/2026 [V] | — | très actif | fin d'image du ciel et de `nimbus-lumiere.js`, salle d'archive | nul ; confirme l'unification sur AgX (rang 3 de la section 7) |
| L11 | **Clouds** (`lightest/clouds`, Nikita Agafonov) | MIT [V] | 20/08/2021 (1er commit) [V] | — | 13/10/2025, 14 commits [V] | ralenti | phase à deux lobes et échantillons du ciel dans les nuages en volume du ciel | faible à moyen : la phase à deux lobes servirait à la fumée d'`artifice` et à la brume de `sable` |
| L12 | **webgl-noise** (Ashima Arts, Stefan Gustavson) | MIT [V] | 23/02/2011 [V] | — | 27/04/2025 [V] | stable, inactif | portage JS du simplex 2D (ciel) ; GLSL dans la salle d'archive | nul (déjà en section 3) |
| L2 | **psrdnoise** | MIT [V] | (voir L2) | | | | aussi dans la salle d'archive de Nimbus | — |

### 8.2 Références citées par le module (aucun code repris tel quel)

| Projet | Licence | Créé | Dernier commit | État | Rôle dans le module reçu |
|---|---|---|---|---|---|
| UnrealEngineSkyAtmosphere (Sébastien Hillaire, Epic Games) | MIT [V] | 02/06/2020 | 11/09/2022, 13 commits | figé | coefficients de diffusion, ozone (table de transmittance) |
| Precomputed Atmospheric Scattering (Éric Bruneton) | BSD-3-Clause [V] | 30/01/2017 | 05/10/2025, 26 commits | stable | structure de la table de transmittance |
| AuroraRendererUnity (Orion Lawlor, Jon Genetti) | domaine public (Unlicense) [V] | 10/01/2019 | 25/03/2019, 31 commits | figé | principe des rideaux d'aurore (forme et émission séparées) |
| TileableVolumeNoise (Sébastien Hillaire) | MIT [V] | 19/03/2017 | 18/06/2020, 18 commits | figé | étudié par les duels |
| al-ro/volumetrics | MIT [V] | 30/10/2024 | 10/02/2025, 15 commits | ralenti | comparaison technique |
| Spiri0/volumetric-clouds | MIT [V] | 27/05/2024 | 23/09/2024, 19 commits | inactif | comparaison technique |
| caleblin125/aurora | **aucune licence** [V] | 23/11/2026 | 24/11/2026, 12 commits | très jeune | étudié par les duels ; rien n'en est repris |
| superjiangs/cinematic-web | MIT [V] | 30/11/2026 | 01/12/2026, 10 commits | très jeune | étudié par les duels |
| seedrandom (David Bau) | MIT [V] | paquet npm 24/12/2013 | 3.0.5 et dernier commit le 17/09/2019 | **inactif depuis 7 ans** | cœur ARC4 d'une archive écartée ; nos briques ont PCG (FKR) |
| verlet-js (Sub Protocol) | MIT [V] | 06/04/2013 | 01/05/2014, 62 commits ; absent de npm | **abandonné** | référence d'une création (ferrailleurs) |
| OneEuroFilter, mulberry32, ajustement CIE de Wyman, Kelvin → RGB de Tanner Helland, ACES de Narkowicz, palettes de Quilez | voir section 3 et 5 | | | | archives ; Kelvin → RGB et Wyman moins justes que Planck × table CIE (FKR) : **à ne pas reprendre** |

### 8.3 Méthodes publiées ajoutées par le lot 5

| Méthode | Publication | Où |
|---|---|---|
| Spectre d'émission de la foudre (N II, Hα, continuum du canal) | Orville et Henderson 1984 | couleur des éclairs (`nimbus-scene.js`, `SPECTRE`) |
| Farfadets (bandes de N₂) | Sentman et al. 1995 | « L'orage lointain » |
| Roulement du tonnerre par canal tortueux | Ribner et Roy 1982 | `tonnerre` (`nimbus-scene.js`) |
| Halo de 22° par prismes hexagonaux de glace | optique atmosphérique classique | « Le palais de givre » ; le ciel (poudrin) |

### 8.4 Conclusion pour la question de départ
Aucune brique nouvelle du lot 5 ne justifie une amélioration assistée par IA : SunCalc vient d'être réécrit par son auteur (il fallait seulement monter de version et adapter les unités), les dépôts de ciel sont figés mais finis, les autres ne sont que des références. Le gain du lot est dans **nos briques** : `LUMIERE` (`briques/nimbus/nimbus-lumiere.js`) rassemble en un seul module réutilisable le halo en pyramide, la persistance, la lumière portée, les reflets et le tirage AgX, branché sur un dessin 2D inchangé (voir `BRIQUES.md`, lot 5).

## Mise à jour du 17/12/2026 (lot 6)
- Astronomy Engine 2.1.19 (MIT) : adopté dans `nimbus`, `artifice` et `sable` (+116 Ko par brique ; élagage possible).
- SunCalc 2.1.4 (BSD-2-Clause) : retiré de ces trois briques, n'est plus livré.
- Carte de la Lune de Solar System Scope (CC BY 4.0) : adoptée, dérivée en 512 × 256 px.

### Lot 7 et Abysses (18/12/2026)
- Preact 11.3.0 (MIT) : remplace React dans Résonance (hooks et compat, 26 Ko).
- butterchurn 2.6.7 et butterchurn-presets (MIT) : MilkDrop dans les visions de Sillage (allégé).
- jsmediatags (BSD-3-Clause) : étiquettes ID3 et pochettes de la musique importée.
- simplex-noise (MIT), Lucide (ISC, tracés repris), Astronomy Engine (MIT) : dans Résonance.
- psrdnoise (MIT, Gustavson et McEwan) : bruit des nuanceurs d'Abysses.
- Retirés : React, ReactDOM, Tailwind, Vite, fflate, Meyda, pitchy, Tonal, d3-ease (remplacés par Preact, `DecompressionStream` et la brique `son/`).
- Aquarêve : aucune bibliothèque tierce ; méthodes publiées reprises en code propre (Kubelka-Munk pour les mélanges de pigments).
- Arachnofolies : verlet-js (MIT, 2013, concepts réécrits en 3D), psrdnoise (MIT), goertzeljs (MIT, 2014), string-pluck-js (MIT), One Euro Filter (BSD-3-Clause, Inria), idées de STK (DelayL, Plucked) ; Delaunator retiré avec l'ancienne agélène.

## Mise à jour du 18/12/2026 (Le refuge vivant)
- three.js 0.187.0 (MIT) : même copie qu'Astéria (le module reçu embarquait r170, remplacée).
- One Euro Filter (BSD-3-Clause, Casiez, Roussel, Vogel 2012) : repris du module d'origine, notice dans `briques/refuge/LICENCES.txt`.
- Méthodes publiées utilisées sans code tiers : rendu de fourrure en coquilles, marching cubes, transmission culturelle avec biais de conformité et de prestige, jeu de dénomination (naming game) pour la dérive de la langue, filtres de formants.
