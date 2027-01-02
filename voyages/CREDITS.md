# Crédits — Voyages, atelier des briques

Registre global de ce que les briques de `voyages/` doivent à d'autres. Une section par lot. Le dépôt Fascination est sous **GPL-3.0** : le code MIT qu'on y intègre reste sous MIT pour ses parties (avis de licence conservés à côté), ce qui est compatible.

## À signaler d'abord (licences douteuses ou absentes — non tranché)

- **Code de la V4 : aucune licence.** L'archive _4 ne contient ni fichier LICENSE ni mention de licence. Rien n'en est copié tel quel : la brique reprend des **idées et des nombres** (profil de la lampe Astro, choix d'un métal par palette, deux noms de palettes) et une **réécriture** du filtre One Euro. À confirmer par le commanditaire : statut des sorties d'arena.ai réutilisées.
- **Code de la V5 : « MIT, Copyright (c) 2026 Lueur contributors ».** Le titulaire est un nom collectif sans personne identifiable (sortie d'un duel arena.ai). Conservé tel quel dans `briques/lave/LICENCE-lueur-MIT.txt` ; la validité de cette déclaration n'est pas tranchée ici. **Source exacte** : fichier `LICENSE` à la racine de l'archive `photorealistic-70s-lava-lamp_5.zip`, c'est-à-dire écrit par le modèle lui-même dans le résultat du duel arena.ai ; aucune autre source. Une licence ne se déduit pas d'un résultat de modèle : cette mention n'a pas de valeur juridique établie (relevé en relecture, 07/12). Repris de la V5 en propre : le jeu de paramètres « léger » et son état chaud, la projection effilée (réécrite), le repli 2D par ellipses (réécrit en canevas), l'ambiance sonore (quelques lignes).
- **État chaud « léger »** : dérivé par la V5 de l'état amont MIT ; donc double origine MIT (amont + V5).
- **Le filtre One Euro** : algorithme publié (Casiez, Roussel, Vogel, CHI 2012) ; les implémentations de référence des auteurs sont sous BSD-3-Clause. La V4 l'attribue ainsi ; la version de `lave-moteur.js` est une réécriture courte de l'algorithme, pas une copie d'une implémentation de référence.
- **Non importés, provenance ou droits incertains** : `salon-1973.jpg` (déclarée « générée par IA » par la V5), les vidéos Pexels (`research/reference-2.mp4` et les trois séquences citées par la V5), les captures de recherche et de vérification de la V5, le HTML hors ligne de 3 Mo, les photographies Mathmos consultées par la V5, `refraction.png`. Rien de tout cela n'est dans le dépôt.
- **Non importés, licences claires mais inutiles ici** : React, React DOM, Tailwind, Lucide, fflate, vite-plugin-singlefile, simplex-noise, polices Cormorant Garamond et Manrope (OFL 1.1). La page utilise les polices du système.
- **Lot 2 (feu) — images non importées, provenance non établie (non tranché).** Aucune des images des quatre archives n'a de provenance ni de licence établie dans les archives elles-mêmes : `wood-char.jpg` et `hearth-stone.jpg` (v4 et v2, aucune mention d'origine) ; `logs.jpg` (dossier « ember » : « générée par IA pour ce projet · aucun droit tiers », déclaration du modèle lui-même) ; `hearth-stone.jpg`, `oak-bark-charred.jpg`, `split-wood-grain.jpg`, `ash-coals-bed.jpg` (dossier « neon », dans `src/assets` et `public/images` : « 4 images générées par IA »). Une déclaration écrite par le modèle dans son propre résultat n'établit ni la provenance ni les droits. **Toutes sont remplacées** par un décor peint au canevas (couleur et relief) et des matières procédurales (écorce, charbon, braises) ; rien de ces images n'est dans le dépôt.
- **Lot 2 (feu) — code des quatre archives : aucune licence.** Ni fichier LICENSE ni mention dans les archives. Rien n'est copié tel quel ; ce qui est repris (idées, formules, nombres) est détaillé dans la section du lot 2. Les briques tierces que ces archives citent (psrdnoise, webgl-noise, WebGL-Fluid-Simulation, BlackBodyRadiation, simplex-noise.js, volume-meter) ne sont pas reprises de leurs copies dans les archives ; seule psrdnoise est incluse, écrite d'après sa forme publiée sous MIT (licence et version d'après l'en-tête cité par les archives et le dépôt public de l'auteur ; non revérifiées en ligne pendant ce lot, aucun accès réseau).
- **Lot 3 (sable) — code des quatre versions (plateforme arena.ai) : aucune licence établie (non tranché).** Rien n'est copié tel quel ; idées, formules et nombres réexprimés (détail dans la section du lot 3). Les captures des archives (`docs/`, `shots/`, `arch_*.png`) ne sont pas importées. La licence de perfect-freehand (MIT) n'a pu être lue que dans le `package-lock.json` de v3, sa source n'étant pas dans l'archive ; elle n'est pas reprise.
- **Lot 4 (feux d'artifice) — code des neuf archives (plateforme arena.ai) : aucune licence établie (non tranché).** Rien n'est copié tel quel ; idées, noms et nombres réexprimés (détail dans la section du lot 4). La photographie `etang-nuit.jpg` n'était pas importée au lot 4 (paysage procédural) ; **elle l'est au lot 4 bis, avec l'autorisation du commanditaire** (image générée par IA dans un duel arena.ai, créditée à arena.ai : voir la section « Lot 4 bis »). Les 48 captures PNG d'une archive (banc d'essai, pas des décors) ne sont toujours pas importées. Les icônes Lucide (ISC) citées par une archive ne sont pas reprises.

## Lot 1 — lampe à lave (07/12/2026)

### Provenance de l'élément

| | |
|---|---|
| Origine | duel arena.ai, demande « photorealistic 70s lava lamp » |
| V4 | archive _4 — modèle : Gemini 4 néon high |
| V5 | archive _5 (« Lueur ») — modèle : GPT 6.1 sol Max |
| Fusion | `voyages/briques/lave/` (voir `briques/lave/NOTES.md`) |
| Comparée à | Fascinations, branche `app-unique` (7baeae4) : `app/js/machines/s-lave.js`, `app/js/fkrendu.js` |

### Briques open source réellement utilisées

| Nom | Version | Licence | URL | Fichiers où elle sert | Venue par |
|---|---|---|---|---|---|
| @cesarvenzac/lava (César Venzac) — simulation SPH de la cire, champ 3D, boucle en worker, format des états chauds | 1.0.0 | MIT, (c) 2026 César Venzac | https://github.com/cesarvenzac/lava · https://www.npmjs.com/package/@cesarvenzac/lava | `briques/lave/lave-noyau.js` (sim.js, field.js, loop.js, warm.js réunis, quasi verbatim), `lave-chaud.js` (état `fin` = dist/warm/lamp-busy.js), `LICENCE-lava-MIT.txt` | V5 (vendue et adaptée dans `src/vendor/lava`) ; vérifiée contre le paquet publié sur npm |
| même paquet — shaders de rendu (cire par lancer de rayons, profondeur de champ, bloom, film) et structure du moteur WebGL2 | 1.0.0 | MIT, idem | idem | `briques/lave/lave-rendu.js` (passes CIRE, NET, DOWN, UP, FILM, vue chaleur ; entrée de CIRE réécrite), `lave-moteur.js` (pilotage du worker, mélange des champs, baisse de résolution) | V5 |
| Adaptation « Lueur » de la V5 (paramètres « léger », état chaud 2 527 particules) | — | MIT déclarée, « Lueur contributors » (voir plus haut) | — | `lave-noyau.js` (`MOODS.leger`), `lave-chaud.js` (état `leger`), `LICENCE-lueur-MIT.txt` | V5 |

### Second passage : les scènes de la V4 (07/12)

Repris de la **V4** (sans licence : rien de son code n'est copié, tout est réécrit en JavaScript simple, sans React) :
- **l'idée et les noms** de trois scènes : la cire plein écran au bas de l'écran (« nappe »), la boule autour d'un cœur chaud invisible (« boule »), la scène psychédélique de lumière liquide (« psyché ») ; **la technique n'est pas reprise** (la V4 : 16 à 18 sphères déformées pilotées par bruit, minuteries et ressorts, rendues par champ de distance ; ici : la cire SPH de `@cesarvenzac/lava` dans d'autres cuves et le rendu volumique de la lampe) ;
- **des idées de comportement**, réécrites sous forme de forces sur le fluide : la nappe dont les départs viennent de partout (ici : serpentins qui se promènent), la cire chaude repoussée du cœur et la froide qui y retombe, des courants qui tournent en sens contraires, une ambiance de quelques minutes (calme, montée, plein, retour) qui module intensité, reflets en symétrie trois et torsion, le geste qui fait tourner le tourbillon et pousse l'intensité, la « prise » d'une goutte au doigt (ici un ressort amorti sur les particules touchées) ;
- **des idées de rendu**, réécrites : fond de projecteur à huile à bandes qui tournent, onde de couleur lancée par le doigt, liseré irisé, reflets tournés d'un tiers de tour ; la palette en cosinus suit la méthode publiée d'Inigo Quilez (article « palettes »), avec des coefficients choisis ici (la palette « vive » est l'arc-en-ciel classique de cette méthode) ;
- les chiffres de cadrage (boule et psyché tiennent dans l'écran, nappe posée en bas) sont choisis ici.
États chauds des trois scènes (`lave-chaud-scenes.js`) : calculés pour Voyages avec le noyau MIT ; même double origine que le noyau (MIT amont, paramètres « leger » de la V5).

Méthodes publiées réimplémentées ou citées (aucun code tiers copié en dehors du paquet ci-dessus) : relaxation de double densité (Clavet, Beaudoin, Poulin 2005) ; tension de surface (Akinci, Akinci, Teschner 2013) ; bloom par filtre descendant/montant (Jorge Jimenez, 2014) ; bokeh en une passe (Dennis Gustafsson) ; ajustement ACES (Stephen Hill) ; bruit de gradient entrelacé (Jorge Jimenez) ; filtre One Euro (Casiez et al. 2012) ; OKLab/OKLCH (Björn Ottosson) ; palettes en cosinus (Inigo Quilez).

## Lot 2 — feu (07/12/2026)

### Provenance de l'élément

| | |
|---|---|
| Origine | duel arena.ai, simulateur de feu réaliste et interactif (d'après les noms des archives) |
| v4 | archive « develop-realistic-fire-simulator_4 » — développée surtout par Opus 5.5 max, complétée par Gemini 4 néon high |
| v2 | même famille (première phase, trois scènes sans outils) — modèle : Gemini 4 hydrogen high |
| ember | archive « develop-lifelike-fire-simulator » — modèle : Muse Ember max |
| neon | archive « develop-lifelike-fire-simulator_1 » — modèle : Gemini 4 néon |
| Existant intégré | Fascinations, branche `app-unique` : `app/js/machines/s-feu.js` (GPL-3.0, même dépôt), `app/js/fkgl.js` |
| Fusion | `voyages/briques/feu/` (voir `briques/feu/NOTES.md`) |

### Briques open source réellement utilisées

| Nom | Version | Licence | URL | Fichiers où elle sert | Venue par |
|---|---|---|---|---|---|
| psrdnoise 3D (Stefan Gustavson, Ian McEwan) — bruit simplexe à gradients tournants | 2021-12-02 (en-tête du fichier publié) ; périodicité retirée | MIT, (c) 2021 Stefan Gustavson et Ian McEwan | https://github.com/stegu/psrdnoise | `briques/feu/feu-glsl.js` (constante `PSRD`, passes `inject` et `vol`), `briques/feu/LICENCE-psrdnoise-MIT.txt` | citée par v4, v2 et neon ; réécrite depuis la forme publiée |

Aucune autre bibliothèque. Non importées : React, React DOM, Tailwind, clsx, tailwind-merge, Vite, vite-plugin-singlefile, Lucide (licences claires, inutiles ici) ; simplex-noise.js (Jonas Wagner, MIT, citée par neon : inutile, le caractère du feu est calculé autrement) ; webgl-noise (Ashima Arts et Stefan Gustavson, MIT, citée par v4, v2, neon : non utilisée, les bruits simples viennent de `fkgl.js`) ; BlackBodyRadiation (zubetto, MIT, citée par v4 et v2 : remplacée par l'intégration Planck × CIE) ; WebGL-Fluid-Simulation (Pavel Dobryakov, MIT, citée par v4, v2, neon comme architecture : le solveur vient de `s-feu.js`, qui suit la même méthode publiée, sans code de ce dépôt) ; volume-meter (Chris Wilson, MIT, cité par v4 : seule l'idée d'une mesure d'énergie efficace sur un `AnalyserNode` est reprise, réécrite).

### Ce qui est repris des archives (sans licence : réécrit, rien de copié tel quel)

- **v4** : l'idée et les noms des trois scènes et des huit outils ; les sortes d'impulsions et leurs coefficients (rayons, forces, anneau du pétard et du lycopode, durées des effets différés, vitesse et arc des projectiles) ; la dynamique des sept foyers du front (bascules d'intensité et de largeur, ressort vers leur ancre) ; l'enveloppe d'accalmies et de reprises et la poche de flamme ; la géométrie de la Boule (rayon selon l'écran, coquille d'émission par deux bruits psrdnoise, cœur chaud, poussée radiale, freinage au centre) et son lancer de rayons (caméra, coquille, cœur qui bout, assombrissement au limbe) ; le retournement et le glissé des bûches (seuils, rotation, braises découvertes) ; le détecteur de souffle (plancher de bruit, part large bande, constantes d'attaque et de relâche) ; la visée en arc et son tracé. Formules et nombres réexprimés dans une autre architecture (celle de `s-feu.js`).
- **v2** : rien en propre (sous-ensemble de v4).
- **ember** : l'écriture d'une flamme procédurale (déformation de domaine, bifurcation, langues, cœur, fumée, rampe thermique, adoucissement des blancs) et l'alternance accalmie / reprise, réécrites pour le repli WebGL1 ; les mots « braise », « calme », « flambée » ; l'interface qui s'efface ; le Wake Lock.
- **neon** : le filtrage B-spline cubique en quatre lectures (technique publiée, voir plus bas) ; l'architecture du son (grondement, tirage, crépitements) ; l'idée de dériver le relief d'une matière pour l'éclairer par les flammes.

### Repris de Fascinations (même dépôt, GPL-3.0)

`s-feu.js` : les passes du fluide et de la chimie (advection, rotationnel, forces, divergence, Jacobi, gradient, injection, réaction), les étincelles en textures, l'émission (suie, CH*, sels, braises des bûches), la composition éclairée, le corps noir, le décor de la cheminée, le modèle des bûches et des essences, les crépitements ; adaptés (scènes, outils, halo, étincelles, filtrage). `fkgl.js` : la boîte à outils WebGL2 et les bruits de valeur (`hash12`, `vnoise`, `fbm`), réécrits avec trois sorties.

### Méthodes publiées réimplémentées (aucun code tiers copié)

Stable fluids (Jos Stam, SIGGRAPH 1999) ; confinement de la vorticité (Fedkiw, Stam, Jensen, SIGGRAPH 2001) ; turbulence par rotationnel d'un bruit (Bridson, Hourihan, Nordenstam, SIGGRAPH 2007) ; loi de Planck et fonctions colorimétriques CIE 1931 (ajustement analytique de Wyman, Sloan, Shirley, JCGT 2013) ; halo par réduction à 13 lectures et moyenne de Karis (Jorge Jimenez, SIGGRAPH 2014) ; bruit de gradient entrelacé (Jimenez 2014) ; ajustement ACES (Krzysztof Narkowicz, 2016) ; filtrage B-spline cubique par lectures bilinéaires (Sigg et Hadwiger, GPU Gems 2, chap. 20, 2005) ; intersection rayon-sphère (formule classique) ; raies et bandes d'émission des tests de flamme (valeurs de manuel arrondies).

## Lot 3 — sable (08/12/2026)

### Provenance de l'élément

| | |
|---|---|
| Origine | **plateforme arena.ai** : quatre versions « Dune vivante » (v0 à v3), sorties multi-modèles de la plateforme ; crédit à la seule plateforme arena.ai, comme elle le demande |
| v0 | la base : une scène Dunes (filet de sable, avalanches, vent) |
| v1 | v0 + une scène Archipel (terrasses dans le même champ) |
| v2 | v0 + une scène Archipel conçue autrement (terrasses en champs séparés) |
| v3 | v1 + gestes au doigt (sillon, balayage, digue, brèche, filet), vibrations |
| Existant comparé | Fascinations, branche `app-unique` (7baeae4) : `app/js/machines/s-sable.js`, `s-sable3d.js`, `app/js/fkrendu.js`, `bruits.js`, `fk-son.js` |
| Fusion | `voyages/briques/sable/` (voir `briques/sable/NOTES.md`) |

### Licence du code des quatre versions : aucune établie (non tranché)

Aucune des quatre archives ne contient de fichier LICENSE ; aucune licence n'est établie pour leur code. **Rien n'en est copié tel quel** : tout est réécrit en JavaScript simple (sans React, three.js ni Tailwind), dans une autre architecture (noyau en worker, rendu WebGL2 écrit pour Voyages). Ce qui est repris, ce sont des **idées, des formules et des nombres**, détaillés ci-dessous. Les images des archives (`docs/`, `shots/`, `arch_*.png`) ne sont pas importées.

### Ce qui est repris des quatre versions (réécrit, rien de copié tel quel)

- **v0** (et à travers elle v1–v3) : la simulation du champ de hauteur et ses nombres (320 × 200 cases de 4 cm ; angles 31° et ~37° avec désordre gelé de ±4° et respiration de 97 et 23 s ; entraînement dans la zone bistable ; pente isotrope ; répartition au carré de la chute ; transport de Werner, sauts de 4 cases, dépôt 0,6/0,4, ombres à 15° ; déflation gouvernée par le volume ; apport d'amont ; couche de surface de 2,5 cm qui porte la couleur ; cycle de couleur de 7 min ; rides qui repoussent, traces qui s'effacent en 75 s) ; les grains (filet en grappes, restitution 0,12–0,45, éjectas à 60°, dépôt 75/25 %, coulées, saltation) ; le pilote automatique et l'enveloppe du débit ; les idées de rendu (rides asymétriques, stries de coulée, micro-relief, éclats de quartz qui se re-tirent, minéraux sombres, ombre du filet, diffusion avant des grains, rebond chaud dans les ombres) ; les commandes (pause, balade, vent, débit, plein écran, Wake Lock).
- **v1 / v3** : l'Archipel (positions, tailles, hauteurs et teintes des neuf terrasses, échancrure et filet fin, cône presque critique), les poussières en suspension, les falaises traitées une passe sur deux. Les terrasses deviennent ici des colonnes de grès dans une mer de brume (forme et rendu écrits pour Voyages).
- **v2** : l'idée de grains qui ne s'allument qu'en traversant la lumière, et d'une lumière chaude venue d'en bas.
- **v3** : les gestes et leurs nombres (seuil de 1,25 m/s du monde entre sillon et balayage, rayons, profil du sillon et des digues latérales, digue, balayage, brèche et cascades en chaîne avec temps de chute √(2h/g)), les motifs de vibration, l'anneau du curseur coloré par outil, le bouton Avalanche/Cascade.

### Bibliothèques citées par les versions et non reprises

| Nom | Version | Licence (source consultée) | Pourquoi non reprise |
|---|---|---|---|
| three.js | r187 | MIT (déclarée dans les `CREDITS.md` des archives et leur `package-lock.json`) | rendu réécrit en WebGL2 direct ; aucune copie de la bibliothèque n'est dans les archives |
| UnrealBloomPass (exemples de three.js) | r187 | MIT (idem) | remplacé par le halo en pyramide de `briques/feu` |
| perfect-freehand (Steve Ruiz) | 1.2.3 | MIT d'après `package-lock.json` de v3 ; **sa source n'est pas dans l'archive**, la licence n'a donc pas pu être lue dans le code lui-même | remplacée par le filtre One Euro de `briques/lave` (lissage du doigt) ; aucun code repris, pas de fichier LICENCE à joindre |
| simplex-noise (Jonas Wagner) | 4.0.3 | MIT (déclarée dans les archives) | bruit de gradient écrit ici (quelques lignes) |
| alea (J. Baagøe) | 1.0.1 | MIT (déclarée dans les archives) | hasard xorshift écrit ici |
| React, React DOM, Tailwind CSS, Vite, vite-plugin-singlefile, clsx, tailwind-merge | — | MIT (déclarées dans les archives) | page en JavaScript simple ; le fichier autonome est assemblé par un script de quelques lignes |

Aucune bibliothèque tierce n'est incluse dans `briques/sable/` : il n'y a donc pas de fichier LICENCE à joindre.

### Repris des lots précédents (Voyages, même dépôt)

- `briques/lave` : le worker fabriqué depuis la source d'une fonction avec repli dans la page (`coureur`), le mélange des deux dernières images, l'état chaud compressé (gzip + base64, `DecompressionStream`), le filtre One Euro, la baisse de définition « tôt, au plus deux fois », les conventions de page.
- `briques/feu` : le halo en pyramide (réduction à 13 lectures, moyenne de Karis, remontée en tente — premier palier ramené ici à quatre lectures bilinéaires), les segments doux (étincelles) appliqués aux grains, le détecteur de souffle au micro (`Souffle`, recopié avec ses constantes), l'architecture du son (nappes + bruitages), l'interface qui s'efface, le Wake Lock.

### Repris de Fascinations (même dépôt, GPL-3.0)

- `s-sable3d.js` : l'idée du sable mouillé qui tient plus raide, sèche et cède, et de son reflet ; le souffle qui fait voler les grains de surface ; le froissement des coulées et le bourdon grave des dunes (ici réécrits : ruissellement granulaire, chant vers 95 Hz qui vibre).
- `bruits.js` : le filtre de bruit rose de Paul Kellet (coefficients publiés), même méthode.
- `fkgl.js` / les archives : le hachage `hash12` sans sinus et le bruit de valeur ; c'est la forme connue de « Hash without Sine » de David Hoskins, déclarée sous MIT par son auteur (non revérifié en ligne pendant ce lot, aucun accès réseau ; une ligne de calcul).

### Méthodes publiées réimplémentées (aucun code tiers copié)

Transport éolien par paquets (B. T. Werner, Geology 23, 1995) ; hystérésis de l'angle de talus (Bagnold ; Forterre et Pouliquen) et angle critique variable (Pelletier et al., JGR Earth Surface 2015) ; érosion thermique (Musgrave, Kolb, Mace, SIGGRAPH 1989) ; filet granulaire en grappes (Royer et al., Nature 459, 2009) ; impacts grain-lit (Mitha et al. 1986 ; Anderson et Haff ; Chen et al., JGR 2019) ; angles dynamiques et statiques (Atwood-Stone et McEwen, GRL 2013) ; chant des dunes vers 70–105 Hz (Andreotti, PRL 2004 ; Douady et al., PRL 2006) ; ombres douces par marche dans un champ de hauteur (Inigo Quilez) ; occlusion par horizon (Bavoil et Sainz 2008, simplifiée) ; fonction de phase de Henyey et Greenstein (1941) ; brouillard exponentiel en hauteur intégré analytiquement (forme classique) ; halo par réduction et moyenne de Karis (Jorge Jimenez, SIGGRAPH 2014) ; bruit de gradient entrelacé (Jimenez 2014) ; ajustement ACES (Krzysztof Narkowicz, 2016) ; micro-facettes GGX (Trowbridge-Reitz ; Walter et al. 2007) et Fresnel de Schlick ; filtre One Euro (Casiez, Roussel, Vogel, CHI 2012).

## Lot 4 — feux d'artifice (09/12/2026)

### Provenance de l'élément

| | |
|---|---|
| Origine | **plateforme arena.ai** : neuf archives d'un simulateur de feu d'artifice pour tablette (08/12), sorties de la plateforme ; crédit à la seule plateforme arena.ai |
| Famille A (matin) | `create-immersive-digital-fireworks` et `…_1` : deux bases en canevas 2D |
| Famille B (midi) | « Nocturne » (`digital-fireworks-display-creation_1`, spectacle autonome en WebGL2 ; `_2` presque vide) |
| Famille C (16 h 46) | « Étang de la Forge » (`digital-fireworks-simulator-development` et `_1`, identiques) |
| Famille D (la plus récente) | `digital-fireworks-simulator-development_2` = `_4`, puis `_3` (la plus évoluée ; `backup_round2/` = `_2`) |
| Existant comparé | Fascinations, branche `app-unique` (7baeae4) : `app/js/fkrendu.js`, `bruits.js`, `fk-son.js`, `machines/s-feu.js`, `s-ciel.js`, `s-abysses.js` (aucune machine de feu d'artifice) |
| Fusion | `voyages/briques/artifice/` (voir `briques/artifice/NOTES.md`) |

### Licence du code des neuf archives : aucune établie (non tranché)

Aucune archive ne contient de fichier LICENSE ; aucune licence n'est établie pour leur code. **Rien n'en est copié tel quel** : tout est réécrit en JavaScript simple (sans React, Vite ni Tailwind), dans une autre architecture (persistance par mélange, recettes d'étoiles, décor cuit, groupes de lumière). Ce qui est repris, ce sont des **idées, des noms et des nombres** :
- **A** : la liste classique des pièces (pivoine, chrysanthème, saule, kamuro, palmier, anneau, Saturne, cœur, crossette, comète, queue de cheval, poissons, œufs de dragon, strobe, cascade, soleil, chandelle, marron) ; la recomposition du spectacle à chaque boucle ; la persistance par voile noir (repli 2D).
- **B** : le flou de mouvement des têtes d'étoiles (quadrilatère étiré selon la vitesse) ; un catalogue en familles avec une vignette dessinée par pièce ; le spectacle qui s'ouvre déjà en cours ; le repli 2D. Les noms d'emballage et le « coffret » ne sont pas repris.
- **C** : la persistance en deux tampons, courte et longue (refaite : effacement exact par mélange, dépôt de segments) ; les barges, la jetée et les roseaux d'un lac de nuit (ici dessinés) ; le reflet en miroir autour d'une ligne d'eau ; les actes, silences et le final qui éclaire l'eau ; des pièces (cascade, chandelle, mitraille, bengale, mine, marron).
- **D** : la scène en mètres vue par une caméra fixe ; l'éclairage du décor et de la fumée par les éclats ; la fumée en bouffées éclairées ; deux lieux (sur l'eau, à sec) ; les sels par leurs raies ; les spectacles en tableaux nommés ; l'architecture du son (délai de distance, absorption de l'air, réverbération par convolution d'une réponse fabriquée par lieu, compresseur) ; les modes d'étoiles (saule qui sème des paillettes, crépitement qui claque en fin de vie, crossette en quatre, strobe, poisson, bourdon, bombe à éclats multiples).

### Non importés

- **Images** : `etang-nuit.jpg` (famille C ; déclarée « générée pour le projet » par l'archive elle-même : provenance et droits non établis) et les 48 captures PNG de la famille B (`public/v-*.png`, `t-*.png`, `f-*.png`) : **aucune image ni vidéo n'est reprise**. Le paysage est entièrement procédural.
- **Vidéos et pages citées** par la famille B (deux captations sur Wikimedia Commons, deux pages de vocabulaire des feux d'artifice) : ni consultées ni reprises (aucun accès réseau pendant ce lot).
- **Notes de reprise** de la famille C (`recovery/`) : elles décrivent un gabarit vide ; rien à reprendre.

### Bibliothèques citées par les archives et non reprises

| Nom | Licence (source consultée) | Citée par | Pourquoi non reprise |
|---|---|---|---|
| Lucide (icônes) | ISC (déclarée par B, lien vers le fichier LICENSE du dépôt ; non revérifiée en ligne) | B | les icônes de la page sont dessinées ici (quelques tracés SVG) ; **aucun tracé Lucide n'est repris**, donc pas de fichier LICENCE à joindre |
| twgl.js (aides WebGL adaptées) | MIT (déclarée par B dans un commentaire) | B | boîte à outils WebGL écrite ici |
| psrdnoise (Stefan Gustavson, Ian McEwan) | MIT (en-tête cité par C et D) | C, D | remplacé par une texture de bruit de gradient périodique calculée au démarrage ; la copie MIT déjà présente dans `briques/feu` n'est pas utilisée ici |
| One Euro Filter, portage `@david18284/one-euro-filter` 1.0.3 | BSD-3-Clause (déclarée par C) | C | les tirs au doigt sont discrets ; pas de filtre |
| vite-plugin-singlefile 2.3.0 ; React, React DOM, Tailwind CSS, Vite, clsx, tailwind-merge | MIT (déclarées dans les archives) | toutes | page en JavaScript simple ; le fichier autonome est assemblé par un script de quelques lignes |

**Aucune bibliothèque tierce n'est incluse dans `briques/artifice/`** : il n'y a pas de fichier LICENCE à joindre.

### Repris des lots précédents (Voyages, même dépôt)

- `briques/feu` : le halo en pyramide (`FS_BAS`, `FS_HAUT`, recopiés, puis complétés d'un tramage et d'un gain d'entrée pour les cibles 8 bits), les segments doux (adaptés à des instances posées par le processeur, avec l'indicateur « devant »), les listes de bandes des sels (SrCl, CuCl ; étendues : BaCl, CaCl/CaOH, K, mélanges), les conventions de page, le Wake Lock.
- `briques/lave` : la baisse de qualité « tôt, au plus N fois » (ici trois paliers), la mémoire des réglages sous `try`.

### Repris de Fascinations (même dépôt, GPL-3.0)

- `fkrendu.js` : `affichable` (une couleur hors gamme ramenée dans OkLab à teinte et clarté constantes), `courbeLottes` et `tonFilm` (courbe filmique qui blanchit les cœurs trop vifs), réécrits.
- `bruits.js` : le filtre de bruit rose de Paul Kellet (coefficients publiés), même méthode.
- `fkgl.js` : le hachage `hash12` (« Hash without Sine » de David Hoskins, déclaré sous MIT par son auteur ; non revérifié en ligne, une ligne de calcul).

### Méthodes publiées réimplémentées (aucun code tiers copié)

Fonctions colorimétriques CIE 1931 (ajustement de Wyman, Sloan et Shirley, JCGT 2013) ; loi de Planck ; OkLab (Björn Ottosson, 2020) ; raies et bandes d'émission des sels de flamme (valeurs de manuel arrondies : SrCl/SrOH, BaCl, CuCl, CaCl/CaOH, doublet D du sodium, lithium, potassium) ; halo par réduction à 13 lectures et moyenne de Karis (Jorge Jimenez, SIGGRAPH 2014) ; courbe filmique de Timothy Lottes (2016) ; fonction de phase de Henyey et Greenstein (1941) ; approximation de Fresnel de Schlick ; bruit de gradient (Perlin) périodique ; points sur la sphère par spirale de Fibonacci (angle d'or) ; courbe du cœur (forme paramétrique classique en sin³) ; bruit rose de Paul Kellet ; vitesse du son dans l'air (343 m/s à 20 °C).

## Lot 4 bis — feux d'artifice : modèle de pièce, magasin, bac à sable, décor photographique (10/12/2026)

### Provenance de l'élément

| | |
|---|---|
| Point de départ | `voyages/briques/artifice/` (lot 4) |
| Archives relues | les neuf archives du lot 4 (plateforme arena.ai) : la boutique, le « coffret » et le tir groupé de la famille B (« Nocturne », `public/spectacle.html`) ; les lieux de tir sur la photo de la famille C (« Étang de la Forge », `src/engine/places.ts`) ; les catalogues et l'emballage dessiné des pièces de la famille D |
| Fusion | `voyages/briques/artifice/` (voir `briques/artifice/NOTES.md`, sections « Lot 4 bis ») |

### L'image `etang-nuit.jpg`

| | |
|---|---|
| Ce que c'est | un lac de nuit : forêt de conifères, trois barques, un ponton de bois et sa lanterne, des roseaux ; 1672 × 941, JPEG |
| D'où elle vient | archive `digital-fireworks-simulator-development` (famille C), `src/assets/etang-nuit.jpg` |
| Origine | **image générée par IA lors d'un duel sur la plateforme arena.ai** — crédit : **arena.ai** |
| Droits | usage autorisé par le commanditaire de Voyages pour les images générées par IA des archives (crédit arena.ai) |
| Crédit affiché | dans l'application, écran « À propos » (bouton d'informations) |
| Transformations | étoiles du ciel effacées (remplacées à l'affichage par un ciel animé), réencodée en WebP qualité 82 (169 Ko) et embarquée en base64 dans `artifice-images.js` et `artifice-autonome.html` ; masques tirés de l'image (ciel, eau, premier plan, barques), en PNG, embarqués de même |
| Non importé | les 48 captures PNG de la famille B (`digital-fireworks-display-creation_1/public/*.png`) : des captures d'écran de banc d'essai, pas des décors |

### Ce qui est repris des archives (sans licence : réécrit, rien de copié tel quel)

- **B** : la boutique en familles avec un bouton d'essai par pièce ; le « coffret » (pièces posées et numérotées, un tas qu'on parcourt en touchant plusieurs fois au même endroit, tir de tout le coffret) — devenu le bac à sable, sur un sol et avec une physique.
- **C** : la photo de l'étang et l'idée d'y tirer depuis les barques et le ponton ; la lanterne qui vacille. Les masques de C (des rectangles et des pentes autour d'une ligne d'horizon) ne sont pas repris : ceux d'ici sont tirés de l'image elle-même.
- **D** : des familles et des noms de pièces (bombes de bombes, éventails, rideaux, cascades de façade).

### Briques open source

**Aucune bibliothèque tierce n'est ajoutée.** Celles qui auraient pu servir ont été écartées parce que le besoin tenait en quelques lignes écrites ici : gestes (pointeurs et deux doigts, sans dépendance), interface de réglages (sur mesure, tactile), compression (l'image est réencodée hors de l'application ; le navigateur décode WebP et PNG), géométrie (point dans un polygone, simplification d'un tracé). Les masques et le WebP sont fabriqués hors du dépôt avec Python, NumPy et Pillow, qui ne sont pas livrés.

### Méthodes publiées réimplémentées (aucun code tiers copié)

Simplification récursive d'un tracé (on garde le point le plus éloigné de la corde, méthode classique des années 1970) ; point dans un polygone par lancer de rayon (règle pair-impair) ; filtre « chapeau haut-de-forme » (luminance moins sa médiane) pour repérer les étoiles d'une photo ; moyenne normalisée (convolution du masque et de l'image masquée) pour combler le ciel ; courbes paramétriques classiques du cœur et du papillon ; balistique avec traînée quadratique ; impulsion en 1/d² d'un souffle.


## Lot 5 — Nimbus, le ciel et la foudre (17/12/2026)

### Provenance de l'élément
- **Les essais d'origine** : des duels de la plateforme **arena.ai** (sorties de plusieurs modèles, créditées à la plateforme seule, comme aux lots 3 et 4). Deux modules en sont issus : un ciel (avec un second moteur pour Belle-Île) et un théâtre de la foudre qui réunissait onze archives de duels.
- **La fusion** (un seul fichier « Nimbus ») a été préparée par le commanditaire avec un autre outil d'IA (ChatGPT d'OpenAI, d'après les crédits du fichier reçu), puis reprise ici. Les deux modules séparés ont servi de référence pour l'analyse.
- **Images** : les décors et les jouets des créations de la foudre (fête foraine, cabinet, sphère de verre, planche de jouets) et les vignettes des salles sont des images générées dans ces duels (annoncées par le fichier reçu comme produites par l'outil d'images d'OpenAI). Utilisées avec l'autorisation du commanditaire (décision du 10/12/2026), **créditées à arena.ai**. Elles sont ré-encodées en WebP qualité 80 (Pillow) pour alléger le module ; rien d'autre n'y est changé.
- **Code des duels** : aucune licence établie (non tranché, comme aux lots précédents). Le module reçu étant déjà une fusion faite pour Voyages, son code est **repris et modifié** (moteur du ciel, créations de la foudre, salle d'archive de la dernière manche) ; ce qui est écrit ici est sous GPL-3.0. La salle d'archive (`egide-archive.html`) reste l'archive d'un duel, retouchée (tutoiement, pont de réglages, courbe AgX) et non recopiée dans nos briques.

### Briques open source réellement utilisées
- **SunCalc 2.1.4** (Volodymyr Agafonkin, BSD-2-Clause) : `suncalc.js`, tel que publié sur npm (index.js), module ES devenu script classique ; avis dans `briques/nimbus/LICENCE-suncalc-BSD2.txt` et dans les notices de l'application. Remplace la copie de SunCalc 1.9.0 du module reçu.
- **three.js** (MIT) : approximation d'AgX (`tonemapping_pars_fragment`), déjà dans le module reçu ; reprise dans `nimbus-lumiere.js` et dans la salle d'archive.
- **Clouds** (Nikita Agafonov, MIT) : phase à deux lobes et échantillons du ciel, adaptés dans le moteur du ciel du module reçu.
- **webgl-noise** (Ashima Arts, Stefan Gustavson, MIT) et **psrdnoise** (Stefan Gustavson, Ian McEwan, MIT) : bruit simplex (portage JS dans le ciel ; GLSL dans la salle d'archive, avis dans son code).
- **One Euro Filter** (Casiez, Roussel, Vogel ; implémentations de référence BSD-3-Clause) : réécrit en quelques lignes pour la rotation du ciel ; la salle d'archive a sa propre réécriture.
- **mulberry32** (Tommy Ettinger, CC0 déclarée) : dans la salle d'archive.
- Notices MIT, BSD-2 et BSD-3 conservées dans l'application (Réglages → Atlas, crédits et limites du modèle → Notices des licences).

### Références (aucun code copié)
Éric Bruneton, *Precomputed Atmospheric Scattering* (BSD-3-Clause) et Sébastien Hillaire, *UnrealEngineSkyAtmosphere* (MIT, Epic Games) : coefficients de diffusion et ozone de la table de transmittance ; Orion Lawlor et Jon Genetti, *AuroraRendererUnity* (domaine public) : principe des rideaux d'aurore ; Atlas international des nuages de l'OMM ; TileableVolumeNoise, al-ro/volumetrics, Spiri0/volumetric-clouds (MIT), caleblin125/aurora (sans licence), cinematic-web (MIT), Minimal AgX, l'échantillonnage de Robert Bridson : cités par les duels, non repris.

### Repris de Fascinations et des lots précédents (même dépôt, GPL-3.0)
- Table CIE 1931 à 10 nm et interpolation de FKR (`fkrendu.js`, branche `rendu-b-encours-ciel`) : couleurs de l'éclair, des farfadets, du feu de Saint-Elme et des gaz.
- Halo en pyramide (lot 2, `feu-glsl.js`), persistance à deux constantes de temps (lot 4), reflets autour de la ligne d'eau (lot 4), son à la vraie distance (lot 4), filtre One Euro et points groupés et prédits (lots 1, 3 et lot rapide), Wake Lock.

### Méthodes publiées réimplémentées (aucun code tiers copié)
Spectres d'émission de la foudre (raies de N II et Hα ; Orville et Henderson 1984), farfadets (bandes de N₂ ; Sentman et al. 1995), décharge couronne (feu de Saint-Elme), halo de 22° par réfraction dans des prismes hexagonaux de glace, tonnerre retardé de 3 s par kilomètre et assourdi par la distance (Ribner et Roy 1982 pour le roulement), réduction à 13 lectures et moyenne de Karis pour le halo (Jimenez 2014), AgX (Sobotka).

## Images générées par l'atelier (décembre 2026)

Produites avec l'outil de génération d'images d'OpenAI (Codex, compte de l'atelier), réduites en WebP et embarquées.

| Brique | Image | Consigne résumée | Date | Fichier |
|---|---|---|---|---|
| feu (Foyer) | pierre, briques, sole, écorce | textures raccordables sous lumière uniforme : pierre de taille calcaire, briques réfractaires noircies de suie, dalles d'âtre cendrées, écorce de chêne | 17/12/2026 | `briques/feu/feu-images.js` |
| feu (Front) | lisière | lisière de forêt de pins et de chênes la nuit, vue d'une clairière d'herbe sèche, sans feu ni lumière | 17/12/2026 | `briques/feu/feu-images.js` |
| nimbus (nuit des ferrailleurs) | décor | photo de nuit : plancher de bois mouillé, village de ferrailleurs en tôle éclairé, grande roue au loin, ciel d'orage, lampadaires de cuivre | 17/12/2026 | `briques/nimbus/nimbus-images.js` |
| nimbus (nuit des ferrailleurs) | planche des neuf jouets | objets réels usés sur fond noir : canard aviateur, réveil, grille-pain, tirelire, pastèque, robot en fer-blanc, diable en boîte, pop-corn, cuvette en porcelaine | 17/12/2026 | `briques/nimbus/nimbus-images.js` |
| nimbus (Belle-Île) | phare | phare de granit sur un îlot rocheux, détouré sur fond noir | 17/12/2026 | `briques/nimbus/nimbus-images.js` |
| nimbus (marée des méduses) | méduse | méduse bioluminescente de profil sur fond noir | 17/12/2026 | `briques/nimbus/nimbus-images.js` |
| nimbus (palais de givre) | givre | plaque de glace hexagonale en macro, bulles et fêlures, sur fond noir | 17/12/2026 | `briques/nimbus/nimbus-images.js` |
| nimbus (Belle-Île) | côte | longue île basse vue de la mer, falaises basses de granit et landes rases, détourée sur fond noir, sans mer, ciel, bâtiment ni texte | 17/12/2026 | `briques/nimbus/nimbus-images.js` |
| artifice (décor « La baie ») | baie | petite ville portuaire en pierre la nuit, en bande basse au-delà d'une baie calme qui reflète ses lumières, ciel dégagé sans lune ni étoiles ; étalonnée, masques tirés par script | 17/12/2026 | `briques/artifice/artifice-images.js` |
| artifice (bac à sable) | sable | sable de plage doré vu de dessus, lumière uniforme, petits coquillages, galets, brins d'algues ; rendu raccordable | 17/12/2026 | `briques/artifice/artifice-images.js` |
| sable (Archipel) | mer de nuages | mer de nuages argentée par la lune vue de haut, horizon au tiers supérieur, trouées à lueur orangée | 17/12/2026 | `briques/sable/sable-images.js` |
| sable (Archipel) | bronze | plaque de bronze ancien patiné au vert-de-gris, vue de face, lumière uniforme ; rendu raccordable | 17/12/2026 | `briques/sable/sable-images.js` |
| sable (Dunes) | relief de l'erg | mer de dunes transverses vue de dessus en niveaux de gris, pente douce au vent, face d'avalanche courte, sans éclairage ; floutée et réduite à 512 × 512 | 17/12/2026 | `briques/sable/sable-images.js` |

Les vignettes `medusa`, `crystal`, `ile_reference`, `ile_lastray` et `fun` de Nimbus sont tirées du rendu du module avec ces images.

## Lot 6, apports d'Astéria aux autres briques (17/12/2026)

- Carte de la Lune : « Cartes des planètes, de la Lune et du Soleil • Solar System Scope, CC BY 4.0 • https://www.solarsystemscope.com/textures/ ». Réduite à 512 × 256 px et passée en niveaux de gris (`lune-carte.js`), utilisée dans `nimbus`, `artifice` et `sable`.
- Astronomy Engine 2.1.19 — Don Cross — MIT — https://github.com/cosinekitty/astronomy : positions du Soleil, de la Lune et des planètes, éclipses ; `astronomy.min.js` livré tel quel dans `nimbus`, `artifice` et `sable`. Remplace SunCalc dans ces trois briques.

## Lot 6, Astéria : images générées par l'atelier (17/12/2026)

Outil de génération d'images d'OpenAI (Codex, compte de l'atelier), retouches de l'atelier (détourage, recadrage, raccord).

| Image | Consigne résumée | Retouches |
|---|---|---|
| Cadres du poste de pilotage (téléphone, tablette portrait, paysage) | cadre de hublot de vaisseau ancien, acier bruni et laiton, boussole et astrolabe | centre rendu transparent, montants raccourcis au milieu (téléphone), recadrage |
| Boussole, astrolabe, lunette | cadran de boussole en laiton ; disque d'astrolabe à orbites turquoise ; anneau de laiton riveté | détourage en disque, reflet de verre ajouté |
| Cartes de Cinder, Pelagos, Mira (système fictif de Nyx) | carte équirectangulaire d'une planète volcanique, d'une géante gazeuse sarcelle, d'une lune de glace | raccord gauche-droite par fondu |

Les autres images d'Astéria (photos NASA/ESA, cartes Solar System Scope, images des duels arena.ai) sont créditées dans l'onglet Sources du module.

## Lot 8, Hélios, le Soleil vivant, dans Astéria (21/12/2026)

### Provenance de l'élément
- **Les essais d'origine** : trois manches de duels de la plateforme **arena.ai** (« Le Soleil réaliste », « Au cœur du Soleil », « Le Soleil à son maximum »), crédités à la plateforme seule, comme aux lots précédents. Le module reçu (« HELIOS », un fichier HTML autonome de 2,3 Mo : React, Tailwind, three.js, nuanceurs GLSL, générateur de textures) a été préparé par le commanditaire à partir de ces duels.
- **Licence du code** : le fichier déclare la licence **MIT** (texte `briques/asteria/LICENCE-helios-MIT.txt`, nom du titulaire remplacé par « Hélios, atelier Voyages » ; aucun nom de personne conservé). Le code est **repris et modifié** : nuanceurs, géométries, données des couches, moteur de coupe et d'éruptions.
- **Images** : aucune image d'archive ni photographie. Les trois cartes (granulation, couronne, fibres de plasma) sont **générées par un script** (`briques/asteria/soleil-textures.mjs`, MIT, zéro dépendance) ; la granulation a été refaite par l'atelier (granules arrondis, sillons fins). Embarquées en WebP sans perte.

### Briques et références
- **three.js 0.187.0** (MIT) et **Astronomy Engine 2.1.19** (MIT) : déjà embarqués par Astéria, rien en double. **React, Tailwind, Vite** (MIT) : présents dans le fichier reçu, **non repris**.
- **webgl-noise** (Ashima Arts, Stefan Gustavson, MIT) : bruit simplex 3D des nuanceurs. **ACES** (approximation analytique de Krzysztof Narkowicz, 2015, formule publiée). Aucun code tiers copié en dehors de ces deux.
- **NASA / SDO** (raies AIA 304 et 171 Å) et **NSF / DKIST** : cités par le fichier reçu comme inspiration des couleurs et des formes ; **aucune image reprise**.
- **Méthodes publiées réimplémentées** : angle de position, latitude et longitude de Carrington du disque solaire (Jean Meeus, *Calculs astronomiques*, ch. 29) ; loi de rotation différentielle ω = 14,713 − 2,396 sin²φ − 1,787 sin⁴φ °/jour (Snodgrass et Ulrich 1990) ; proportions du modèle solaire standard (cœur 0,25 R☉, tachocline 0,71 R☉).
- Les taches, les protubérances et les foyers d'éruption sont **d'illustration** (annoncé dans l'interface).

## Lot 7, Résonance et apports aux feux d'artifice (décembre 2026)
- Lumière, Sillage et Résonance : modules issus de duels multi-modèles, crédités à **arena.ai**.
- Figures d'artifice tirées de tracés (« Ton texte en étoiles », cœur, étoile…) : idée reprise des dessins laser de Lumière (arena.ai) ; tracés et police à traits écrits par l'atelier.
- Images générées par l'atelier pour Résonance (outil de génération d'images d'OpenAI, compte du commanditaire, 18/12/2026) : décors salle, club, théâtre, plein air, cathédrale, étang, dôme (paysage et portrait), foule, fonds nacre et papier, aurores, gobos, six pochettes, emblème (25 générations) ; fonds « prairie de nuit », « espace » et « orage » pour les visions (3 générations) ; 26 photos d’appareils du catalogue, détourées (26 générations) ; six pochettes des musiques de spectacle (6 générations). Leur intégration est précisée à la livraison du module.

## Abysses (18/12/2026)
- Module issu de duels multi-modèles, crédité à **arena.ai** (code et tableaux peints d'origine).
- psrdnoise (MIT) ; polices sous licence OFL (textes joints dans `briques/abysses/`).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 18/12/2026) : le noir habité, la surface vue d'en dessous (portrait et paysage), le lac de saumure, la chute de baleine, la forêt d'éponges de verre, la fosse, le cadre du cockpit en portrait (3:4 et 9:16) — 9 générations.

## Aquarêve (18/12/2026)
- Module issu de duels multi-modèles, crédité à **arena.ai** (code, martin-pêcheur de couverture et planche des huit outils d'origine).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 18/12/2026) : quatre outils de plus pour la planche des outils, dans son style (aquarelle sur papier coton, un objet de trois quarts sur fond blanc) — salière de verre au gros sel, vaporisateur à pompe en laiton, flacon de gomme de réserve et vieux pinceau, éponge naturelle. Post-traitement de l'atelier : détourage, mise à l'échelle dans des cases de 165 × 330, ajout sous la planche d'origine (planche 660 × 990, WebP 82). 4 générations.
- Images générées par l'atelier (même outil, même compte, 18/12/2026) pour « D'après le motif », six images de référence que le peintre réduit à ses grandes masses : la rive aux saules dans la brume du matin, un vieux moulin de pierre au bord d'un bief, des châtaigniers en automne traversés de rayons, une prairie inondée sous un ciel d'orage, des nénuphars en fleurs sur une eau sombre, un martin-pêcheur posé au-dessus de l'eau sur fond flou. Post-traitement de l'atelier : recadrage 4:3 autour du foyer, réduction, WebP. 6 générations.
- Couverture en paysage (même outil, même compte, 18/12/2026) : le martin-pêcheur de la couverture posé à gauche sur une branche de saule, la rivière qui s'ouvre à droite entre falaises calcaires et village, dans le style de la couverture d'origine ; 1600 × 900, WebP. 1 génération. Accueil en paysage (fond et page de garde).

## Arachnofolies (18/12/2026)
- Module d'origine (« Le métier de l'araignée ») issu de duels arena.ai : crédit arena.ai dans l'application (« À propos »).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 18/12/2026) : 16 générations — décors des scènes (épeire, argiope, zygielle, uloboride, hyptiote, linyphie, agélène, théridion, coupe de talus de l'atype, mare de l'argyronète, nuit de la bolas et de Deinopis, jardin du songe), planche des glandes à soie, papier de carnet ; décors néphile et fils de la Vierge générés mais non embarqués. Post-traitement de l'atelier : WebP qualité 92, recadrage par point d'intérêt et léger vignetage. Originaux gardés au scratchpad.
- Sources ouvertes : verlet-js, psrdnoise, goertzeljs, string-pluck-js (MIT), One Euro Filter (BSD-3-Clause), idées de STK ; notices dans `briques/arachnofolies/LICENCES.txt`.
- Relecture scientifique des fiches : faite par l'atelier, références dans `briques/arachnofolies/NOTES-I.md`.

## Le refuge vivant (18/12/2026)
- Module d'origine (« Nouk & Lumi · Le refuge vivant ») issu de duels arena.ai : crédit arena.ai dans l'application (coin des grands, crédits).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 18/12/2026) : 24 générations — textures de grès (paroi, alvéoles, coupe), vernis du désert, sable, argile craquelée, terre (coupe, galerie), herbe, litière de nid, galets, roche moussue, purée et peaux de fruits, chapeau de champignon, découpes (touffes, palmes, feuillage), ciels du désert (jour, crépuscule) et de la forêt (jour, nuit) ; deux non embarquées (mousse, fond d'eau). Écorce reprise des textures générées du feu. Post-traitement de l'atelier : raccord des bords, aplatissement de l'éclairage, normales déduites, détourage, WebP (qualité 74, 84 pour les découpes). Originaux gardés au scratchpad.
- Sources ouvertes : three.js 0.187.0 (MIT) ; filtre 1 € (One Euro Filter, BSD-3-Clause) repris du module d'origine ; notices dans `briques/refuge/LICENCES.txt`.
- Version 2 (21/12/2026) : moteur et rendu du module d'origine repris tels quels (pelage, corps, lumière, caméra orthographique, décalques d'ombre, atelier de pelage), dans la version adaptée à Android fournie par le commanditaire ; société, langue, interface et décors low poly de l'atelier.

## La boutique, écrin de l'application (19/12/2026)
- Conception originale de l'atelier (« L'Échoppe aux mille tiroirs », nom de travail) : 12 lieux, mises en scène des modules ; clins d'œil à la culture populaire par allusion seulement, sans personnage, titre, logo ni design repris.
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 18-19/12/2026) : 177 images embarquées (167 en style peint pour la boutique, 10 photos de maquettes pour les entrées de modules en diorama), 3 reprises, et 14 essais de style non embarqués. Post-traitement de l'atelier : agrandissement ×2 des plaques, détourage, WebP. Originaux gardés au scratchpad.
- Modules sertis : crédits propres à chaque module (sections ci-dessus), dont arena.ai pour les modules issus de duels.
- Police manuscrite des notes : Patrick Hand (Patrick Wagesreiter), SIL Open Font License 1.1, sous-ensemble latin embarqué (`boutique/polices/`, licence `LICENCE-PatrickHand-OFL.txt`).

## Microcosmes (19/12/2026)
- Module d'origine (« Laboratoire de l'infiniment petit ») issu de duels arena.ai : crédit arena.ai dans l'application.
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 19/12/2026) : 67 générations (5 appareils, 11 êtres vivants, 30 lames et 2 fonds, 6 sujets de loupe, 4 objets du tiroir, 9 images de fluorescence des cultures), détourées et converties en WebP. Photos de l'archive d'origine gardées pour les vues non refaites ; 38 liens vers des photos sous droits retirés.
- Notices relues (90) ; cellules HeLa : nom de la donneuse gardé avec une phrase de contexte.

## Cultures : moisissures, bactéries, cellules (19/12/2026)
- Construit par l'atelier ; 7 essais de duels arena.ai lus, aucun code repris (crédit arena.ai pour l'inspiration).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 19/12/2026) : 46 embarquées (8 supports, 24 textures de moisissures jeunes et sporulées, duvet, gouttes ; 4 géloses, 4 textures de colonies, flasque, incubateur, plaque, paillasse) et 3 références de comparaison non embarquées. Réutilise des images de Microcosmes sans les dupliquer.

## Laboratoire (19/12/2026)
- Construit par l'atelier ; 10 essais de duels arena.ai lus pour les idées (mousse colorée, cristaux, luminescence, listes d'expériences), aucun code repris (crédit arena.ai pour l'inspiration).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 19/12/2026) : 46 (décors des labos sérieux et du savant fou, paillasses, verrerie et appareils, objets et fond de la cuisine), détourées, profils intérieurs calculés, WebP.
- Couleurs des tests de flamme calculées depuis les raies d'émission des éléments ; méthodes publiées reprises : advection de fluide (brique feu), loi de Beer-Lambert pour la couleur des liquides, réaction de Belousov-Jabotinsky en réaction-diffusion.

## Le Hérisson liquide, ferrofluide (19/12/2026)
- Module d'origine (« Le Hérisson liquide ») issu de duels arena.ai : crédit arena.ai dans l'application (aide, section Crédits). WebGL 2 écrit à la main, sans bibliothèque.
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 19/12/2026) : 3 générations — labo caché de nuit et au matin (panoramas servant aux reflets du liquide et de la coupelle), plateau d'établi en chêne sombre. Post-traitement de l'atelier : raccord des bords, WebP (qualité 82-84). Originaux gardés au scratchpad.
- Script de mesure Cloudflare présent dans le fichier reçu (trace de la page d'export) : retiré.

## Le Mycélium (19/12/2026)
- Hyphes : moteur de l'atelier d'après le mycélium de la page d'accueil de legeekdesbois.fr (même auteur que le commanditaire, GPL v3) ; ronds de sorcières, forêt souterraine et `fk.js` repris du module de Fascinations, avec leurs références (Fleming 1928, Simard et coll. 1997, Kiers et coll. 2011, Karst et coll. 2023).
- Huit archives de duels arena.ai et leur unification « Mycorhize » (faite par un autre outil) : Souche, décor de la clairière, spectacle de la Rêverie, expériences des ronds, comportements et palettes de la Dentelle vivante, et six images de lieux générées lors des duels (crédit arena.ai dans l'application, aide du module).
- Image générée par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 19/12/2026) : 1 génération, texture de hêtre spalté de la Souche. Post-traitement : raccord des bords, WebP (qualité 84). Original gardé au scratchpad.
- Aucune bibliothèque tierce.

## La Fourmilière (20/12/2026)
- Dix archives de duels arena.ai (« interactive ant colony simulation », neuf versions et une version de base) : anatomie et démarche des fourmis de la première version (pétiole, gastre segmenté, antennes coudées, trépieds, dessus et profil, jabot et traceur visibles), noir lustré de la version concurrente pour Lasius niger, trophallaxie avec traceur et « récit de la goutte », creusement par boulettes, entrée bouchable, territoires (Lasius flavus, Atta cephalotes, Eciton burchellii), frontière entre colonies, double pont, averse, mode néon. Aucune de ces archives ne porte de licence propre : idées, nombres et structures réexprimés, rien copié tel quel. Crédit arena.ai dans l'application (aide du module).
- Grand terrain extérieur de Fascinations (fourragement, phéromones en grilles avec évaporation et diffusion, ressources qui repoussent, rencontres entre espèces, fiche jeunesse) : code du commanditaire (GPL v3), repris et refait.
- Atlas : dix-sept fiches relues, sources citées dans chaque fiche (Hölldobler et Wilson 1990 et 2011, Seifert 2018, Goss et coll. 1989, Beckers et coll. 1992, Couzin et Franks 2003, Reid et coll. 2015, Tschinkel 2015, Buffin et coll. 2009, Barbero et coll. 2009, Giraud et coll. 2002, Schultz et Brady 2008, Currie et coll. 1999, entre autres).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 19 et 20/12/2026) : 23 générations, soit 10 planches de 20 à 30 objets (graines, litière, minéral, végétation, couvain, petits et grands visiteurs, nourritures, coupe, jardin fongique), 4 sols raccordables, 3 coupes, 5 décors et 1 gravure. Post-traitement : détourage par la grille (`outils/detourer.py`), atlas transparents et WebP. Originaux gardés au scratchpad.
- Bibliothèques réécrites : One Euro Filter (Casiez, Roussel, Vogel, 2012 ; BSD-3-Clause), psrdnoise (Gustavson, McEwan, 2021 ; MIT), mulberry32 (domaine public). Aucune bibliothèque tierce embarquée.

## Plan croisé — briques communes (20/12/2026)
- **Polices** : Gelasio (The Gelasio Project Authors) et Atkinson Hyperlegible (Braille Institute of America), SIL OFL 1.1, sous-ensemble latin, licences dans `briques/socle/polices/`.
- **Astronomy Engine 2.1.19** (MIT) et **carte de la Lune** (dérivée de Solar System Scope, CC BY 4.0) : une copie identique dans `briques/ciel/`, avec licence.
- **AgX** (approximation adaptée de three.js, MIT) dans `tirage/` et `ciel/` ; **psrdnoise** (MIT) dans `flamme/src/`.
- **Méthodes publiées, réécrites** : Bates, Horritt et Fewtrell 2010, de Almeida et coll. 2012 (eau peu profonde), Wei et Kirby 1999 (houle), Jimenez 2014 et Karis (halo), Narkowicz 2015 (ACES), Bruneton et Neyret 2008, Bruneton 2017, Hillaire 2020 (ciel), Gray et Scott (réaction-diffusion), Casiez, Roussel et Vogel 2012 (One Euro).
- Les autres briques sont du code de ce dépôt (copies ou extraits des modules) ; aucune image nouvelle générée pendant le plan croisé. Les fiches de Microcosmes, Cultures et Laboratoire citent des ouvrages et organismes de référence par thème, à faire relire.

## Ruche (21/12/2026)
- Module original de l'atelier, d'après le cadre donné par le commanditaire ; inspiration générale de l'esprit des petits jeux d'incrémentation à histoire (rien repris). Textes écrits pour le module.
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 20/12/2026) : 15 générations, soit 13 planches d'objets en origami (ouvrière vue de dessus et en vol, faux-bourdons et reine, bestiaires, fleurs du catalogue, états de la fleur-bouton, pulsatille, ruches et structures, monde vu du ciel en ruines, interface, séquence de pliage) et 2 papiers (washi, kraft). Détourage et découpe : `outils/detourer.py`.
- Faits d'apiculture et de phénologie employés (danse frétillante : angle à la verticale = direction de la cible par rapport au soleil, durée du frétillement environ 1 s par km, 13 Hz ; danse en rond ; danse tremblante ; signal stop ; débat d'essaim ; vols d'orientation ; heures de froid nécessaires à la levée de dormance) : von Frisch 1967, Seeley 2010 (*Honeybee Democracy*), Nieh 2010, Utah chill model (Richardson et coll. 1974). Aucune donnée copiée.
- Soleil : Astronomy Engine 2.1.19 (MIT) par la brique `ciel`. Aquarelle : brique `aquarelle`. Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).
- Aucune bibliothèque tierce ajoutée.

## L'Eau (vagues) — 21/12/2026
- Module d'origine : produit avec le mode agent d'arena.ai (à créditer : arena.ai). Prénom du commanditaire et script injecté retirés.
- Côte et laboratoire : solveur et rendu du module reçu ; caustiques d'après WebGL Water (Evan Wallace, 2011, MIT) ; bruit psrdnoise (Gustavson et McEwan, 2021, MIT, `LICENCE-psrdnoise-MIT.txt`) ; filtre One Euro (Casiez, Roussel, Vogel, 2012, BSD-3).
- Brique `houle` : écrite par l'atelier d'après des méthodes publiées, sans code repris : Green-Naghdi à dispersion améliorée (Bonneton et al.), HLL, reconstruction hydrostatique d'Audusse, déferlement de Tissier ; fenêtre de particules FLIP d'après Zhu et Bridson (2005) ; prévision du déferlement d'après Grilli (1997) ; rubans de déferlante d'après Thürey et al. (2007) ; reflets d'après Cox et Munk (1954).
- Fiches des bassins : sources citées dans `eau-lieux.js`. (Plage et lieux célèbres retirés le 21/12.)
- Images générées (Codex, compte du commanditaire) : 39 générations le 21/12/2026 ; après le retrait de la plage (21/12), seules restent dans le module le décor du hall du bassin, le béton et le métal brossé ; liste d'origine — 10 planches d'objets (laisse de mer, rochers et récifs, oiseaux en vol et posés, plantes de dune et de lagon, poissons du récif, instruments du bassin, équipements de côte, silhouettes d'échelle, vie du lagon), 19 textures (sables, galets, basalte, granite, corail, dalle, posidonie, vase, laisse de mer, quatre écumes, béton, métal, bois flotté, rides de dune), 10 décors (dunes des Landes, falaise basque, Tahiti, Maui, Nazaré, Californie, estuaire, hall du bassin, lagon et motu, lagon lointain).


## L'Herbier de l'infini, fractales (22/12/2026, en cours)
- Module d'origine issu de duels arena.ai : crédit arena.ai dans l'application.
- Méthodes : perturbation avec orbite de référence en haute précision et rebasage (méthodes publiées par K. I. Martin, Pauldelbrot, Zhuoran, Claude Heiland-Allen) ; distance estimée ; points de Misiurewicz par la méthode de Newton. Détail et licences dans `briques/herbier/NOTES.md` et `LICENCES.txt`.

## La Cathédrale de poche, kaléidoscope (22/12/2026)
- Module d'origine issu de duels arena.ai : crédit arena.ai dans l'application.
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 22/12/2026) : 6 générations (planche de 24 petits objets, verre coulé, pierre calcaire, dallage, laiton et cuir, fond de chœur), détourées et converties en WebP ; originaux gardés au scratchpad.
- Méthodes : marbrure d'après Jaffer, puis Lu et coauteurs ; « Hash without Sine » (MIT) ; autres méthodes et licences dans `briques/kaleidoscope/NOTES.md` et `LICENCES.txt`.

## Icônes des applications séparées (22/12/2026)
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 22/12/2026) : 3 générations, soit 24 vignettes (`outils/app/icones/`), une par module ; originaux gardés au scratchpad.

## Le Graveur à deux mains (22/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire pour des duels arena.ai (aucun fichier reçu d'un duel). Idées reprises de l'harmonographe de Fascinations (code du commanditaire, GPL v3).
- Images générées par l'atelier (compte du commanditaire, 22/12/2026) : 9 matières (noyer, ronce, chêne, laiton, acier, enduit, feutre, grain de papier, tarlatane), converties en WebP ; originaux gardés au scratchpad.
- Méthodes et références : `briques/graveur/LICENCES.txt`. AgX (adapté de three.js, MIT) par la brique `tirage` ; polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1). Aucune bibliothèque tierce ajoutée.

## La Note qu'on peut ramasser, cymatique (22/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire pour des duels arena.ai (aucun fichier reçu d'un duel). Point de départ scientifique : la scène des cymatiques de Fascinations (code du commanditaire, GPL v3).
- Images générées par l'atelier (compte du commanditaire, 22/12/2026) : noyer, laiton, ardoise, acier, cuivre, converties en WebP ; originaux gardés au scratchpad.
- Aucune bibliothèque tierce. « Hash without Sine » (David Hoskins, MIT). Méthodes et références : `briques/cymatique/LICENCES.txt`. Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## L'Aquarium des lois minuscules (22/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire.
- **Lenia** : méthode de Bert Wang-Chak Chan (Complex Systems 28-3, 2019 ; ALIFE 2020). Paramètres et champs de départ des espèces repris de `github.com/Chakazul/Lenia`, révision adfc542, licence MIT, © 2018 Bert Chan.
- **Automates** : Conway (1970), HighLife (N. Thompson, 1994), Brian's Brain et WireWorld (B. Silverman). Motifs d'après LifeWiki (conwaylife.com/wiki) et copy.sh/life, auteurs nommés dans `lo-motifs.js` ; circuits classiques d'après l'article « Wireworld » de Wikipédia. Détail : `briques/lois/ORIGINES.md` et `LICENCES.txt`.
- Aucune bibliothèque tierce. Les vignettes du carnet sont des images du module lui-même (`vignettes.mjs`). Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## Le Tisserand du chaos (22/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire (aucun fichier reçu d'un duel).
- Équations publiées : Lorenz, Aizawa, Thomas, Halvorsen, Dadras et autres systèmes (`ch-systemes.js`) ; cartes itérées de la dentelle (dont Gumowski et Mira) ; Gray-Scott ; Schnakenberg. Références : `briques/chaos/LICENCES.txt`.
- Aucune bibliothèque tierce, aucune image générée : les vignettes du carnet sont des images du module lui-même (`vignettes.mjs`). Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## L'Auberge des témoins incompatibles (23/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire (aucun fichier reçu d'un duel).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 22/12/2026) : papier peint, lambris, tapis, plâtre, soie et toile à reliure, planches de cadres et d'objets (petit déjeuner, horloger, bibliothèque), trois décors vides ; détourées et converties en WebP. Les autres matières (bois, pierre, parquet, dallage) viennent aussi des images générées par l'atelier.
- Carte de la Lune : Solar System Scope, CC BY 4.0, réduite et passée en niveaux de gris (`images/au-lune.webp`).
- Illusions : redessinées d'après les phénomènes publiés (Kitaoka, Adelson, Gregory et Heard, Ebbinghaus, Kanizsa, Ames, Penrose et d'autres) ; liste dans `briques/auberge/LICENCES.txt`. Aucune bibliothèque tierce. Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## Les Îles de la casserole (23/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire. Points de départ : idées de la lave de Fascinations (code du commanditaire, GPL v3), mer et ciels de Nimbus.
- Terre : « Blue Marble Next Generation with Topography and Bathymetry » (R. Stöckli, NASA Earth Observatory) et relief « Topography » (J. Allen, données GEBCO), réduites. Lune : Solar System Scope, CC BY 4.0.
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 22/12/2026) : basalte, lave cordée, canopée, planches de végétation et d'oiseaux de mer, converties en WebP.
- Méthodes et repères (âges et altitudes d'Hawaï) : `briques/iles/LICENCES.txt` et `verif-plaque.mjs`. Aucune bibliothèque tierce. Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## La Lettre dans le sirop (23/12/2026)
- Module original de l'atelier, d'après trois missions écrites par le commanditaire (aucun fichier reçu d'un duel). Idées de départ : les écoulements de Fascinations (code du commanditaire, GPL v3).
- Calligraphies : contours de la police Ballet, version 1.100, convertis en tracés. Copyright 2020 The Ballet Project Authors, SIL Open Font License 1.1 (texte joint : `briques/sirop/LICENCE-Ballet-OFL.txt`).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 22/12/2026) : matières de bois, de laiton et de toile à reliure (`briques/sirop/images/`), converties en WebP.
- Méthodes et références : `briques/sirop/LICENCES.txt`. Aucune bibliothèque tierce. Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## Le Cristal (23/12/2026)
- Module de l'atelier, d'après un fichier reçu d'un duel (arena) et les missions écrites par le commanditaire ; rendus et simulations refaits.
- Croissance du flocon : noyau adapté de snowflake-grower, © 2026 Olivier Giulieri, licence MIT (https://github.com/evoluteur/snowflake-grower ; texte joint : `briques/cristal/LICENCES.txt`).
- Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 23/12/2026) : boiserie, objets du rebord, forêt, matières de roche (`briques/cristal/images/`), converties en WebP.
- Méthodes et références : `briques/cristal/LICENCES.txt`. Aucune bibliothèque tierce. Polices Gelasio et Atkinson Hyperlegible (SIL OFL 1.1).

## Égide, Lumière et Sillage, versions indépendantes (23/12/2026)
- Fichiers reçus du commanditaire le 17/12/2026, issus de duels (arena) fusionnés avec ChatGPT ; remis dans la boutique presque sans changement (voir les `NOTES.md` de `briques/egide`, `briques/lumiere` et `briques/sillage`).
- Leurs bibliothèques et textes de licence sont dans les fichiers eux-mêmes et, pour les parties reprises, dans les sections Nimbus et Résonance ci-dessus.

## Les maladroits (23/12/2026)
- Module recréé de zéro ; idées et noms de pensionnaires issus des duels (arena.ai) apportés par le commanditaire. Code, physique du mouvement et textes : atelier des briques, avec Claude.
- **Planck.js 1.4.2** (Ali Shakiba, d'après Box2D d'Erin Catto), MIT : corps, articulations, contacts. **three.js** (déjà présent au Refuge), MIT : rendu. Textes de licence dans `briques/maladroits/vendor/` et `LICENCES.txt`.
- Méthodes : archive de diversité inspirée de MAP-Elites (Mouret et Clune, 2015), écrite pour l'occasion.
- Images (4 planches et fonds) générées pour le module avec Codex (OpenAI).

## Écrans d’attente (`briques/attente/`)
- 27 décors et 3 planches de coureurs générés par l’atelier (outil de génération d’images d’OpenAI, compte du commanditaire, 23/12/2026). Personnages originaux.
- 24/12/2026 : deux décors de plus (La Maison Patatras, Badaboum & Fils), même origine ; coureurs découpés dans leurs planches de personnages.

## Fracas, L'Orchestre impossible, Le grand livre des trouvailles (24/12/2026)
- **Fracas** et **L'Orchestre impossible** : refaits d'après des modules issus de duels (arena.ai), réunis avec ChatGPT et apportés par le commanditaire. Code, sons, niveaux et textes : atelier des briques, avec Claude.
- **Rapier 3D 0.19.3** (Dimforge), Apache-2.0 : moteur physique de Fracas et de La Maison Patatras. **three.js** (déjà présent au Refuge), MIT.
- **MediaPipe Tasks Vision** et le modèle **Face Landmarker** (Google), Apache-2.0 : lecture du visage sur l'appareil ; l'envoi de statistiques d'usage a été retiré. Avis complets dans `briques/lutherie/vendor/visage/`.
- Polices Bangers et Lilita One, Gelasio (SIL OFL 1.1). Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 23 et 24/12/2026).
- Détails : `LICENCES.txt` de chaque module.

## La Maison Patatras et Badaboum & Fils (24/12/2026)
- Modules créés de zéro d'après les idées du commanditaire (La Maison Patatras reprend l'idée d'un duel arena.ai, sans son code). Conception, code, sons et textes : atelier des briques, avec Claude.
- **Rapier 3D 0.19.3** (Dimforge), Apache-2.0 : physique de La Maison Patatras. L'effondrement de Badaboum & Fils est un moteur écrit pour lui. **three.js**, MIT.
- Polices Bangers et Lilita One (SIL OFL 1.1). Images générées par l'atelier (outil de génération d'images d'OpenAI, compte du commanditaire, 24/12/2026). Personnages originaux.

## La Compagnie du Grenier et Le Blob (24/12/2026)
- Modules créés par l'atelier des briques, avec Claude ; Le Blob reprend l'idée d'un duel arena.ai, sans son code. **three.js**, MIT.
- **Rapier 3D 0.19.3** (Dimforge), Apache-2.0 : les chutes du Grenier (partagé avec Fracas).
- La carte des chemins de fer du Blob : côtes et fleuves Natural Earth (domaine public), relief Terrain Tiles (AWS Open Data) ; attributions complètes dans `briques/blob/LICENCES.txt`.
- Six images générées avec Gemini (compte du commanditaire, d'après les demandes de l'atelier) : deux écrans d'attente, trente affiches, trente voyageurs, vingt trains impossibles (modèles pour la sculpture), la vue par la lucarne à quatre moments.

## Paillasse & Compagnie (`briques/paillasse/`, 25/12/2026)
- Images fournies par le commanditaire, générées par lui pour le labo : les murs peints (fond, droit, cuisine, repaire), la verrière et les planches d’affiches, d’étiquettes, de traces et de créatures, détourées et converties en WebP. Les vues d’ensemble qu’il a fournies servent de cible et ne sont pas embarquées.
- Image d’attente (`briques/attente/images/at-paillasse.webp`) : gagnée par le commanditaire dans un duel sur **arena.ai**.
- Moteurs repris de Microcosmes, Cultures et Laboratoire (leurs sections plus haut), avec leurs images chargées à la demande.

## Paillasse & Compagnie (photographies au microscope)
Photographies réelles, domaine public, Centers for Disease Control and Prevention, Public Health Image Library (PHIL), https://wwwn.cdc.gov/phil/ (source gratuite). Recadrées au carré. Détail et licences : `briques/paillasse/LICENCES-etuve.txt`.
- CDC/ Lucille Georg — Public Health Image Library, #8397
- CDC/ Dr. Hilliard F. Hardin — Public Health Image Library, #23077
- CDC/ Dr. Libero Ajello — Public Health Image Library, #25202
- CDC/ Dr. Lucille K. Georg — Public Health Image Library, #22834
- CDC/ Lucille K. Georg — Public Health Image Library, #25597
- CDC/ Dr. Lucille K. Georg — Public Health Image Library, #3967
- CDC/ Dr. Hardin — Public Health Image Library, #15887
- CDC/ Dr. Hilliard F. Hardin — Public Health Image Library, #23085
- CDC/ Dr. W.A. Clark — Public Health Image Library, #19261
- CDC/ Dr. Richard Facklam — Public Health Image Library, #2297
- CDC/ Dr. Hardin — Public Health Image Library, #22984
- CDC/ Robert Simmons ; photo : Janice Haney Carr — Public Health Image Library, #13367
- CDC/ Robert Simmons ; photo : Janice Haney Carr — Public Health Image Library, #202

## Les bulles, « La peau du ciel » (26/12/2026)
Images générées par l’outil en ligne de commande d’OpenAI (compte du commanditaire) : `briques/bulles/images/fenetre.webp` (atelier au premier rayon du matin), `t2-ombre.jpg` (détail de la même), `f2-lumiere.webp` (jardin clair et flou), `panorama.webp` (atelier à 360 degrés, pour les reflets), `etabli`, `sculptures`, `givre`, `bain` ; écran d’attente `briques/attente/images/at-bulles.webp`. Module créé par l’atelier des briques d’après l’idée d’un duel arena.ai, sans son code. Couleurs du film : fonctions CIE 1931 approchées d’après Wyman, Sloan et Shirley (JCGT, 2013).

## La Murmuration (26/12/2026)
Module parti d’une page reçue d’une comparaison sur arena.ai (nuée, musée, laboratoire, néon), gardée et améliorée. Bibliothèques incluses dans son code, sous licence MIT (textes conservés dans `briques/murmuration/mu-moteur.js`) : three.js r170 (three.js authors), fflate (Arjun Barrett), Tween.js (Tween.js authors, équations de Robert Penner). Images générées par l’outil en ligne de commande d’OpenAI (compte du commanditaire) : voir `IMAGES-GENEREES.md`. Sons calculés par le code.

## Les lucioles (27/12/2026)
Module recréé à partir d’idées relevées dans des pages reçues d’une comparaison sur arena.ai ; aucun code ni image n’en est repris. Images générées par l’outil en ligne de commande d’OpenAI (compte du commanditaire), détourées, recadrées et mises en nuit par le code : `briques/lucioles/images/` et l’écran d’attente `briques/attente/images/at-lucioles.webp`. Sons calculés par le code (`lu-sons.js`, sur `briques/son/moteur-son.js`) : aucun enregistrement.

## Le phare aux trois ombres (27/12/2026)
Module parti d’une page reçue d’une comparaison sur arena.ai, dont on garde l’idée et le calcul du volume ; l’image est refaite. Aucune bibliothèque externe. Images générées par l’outil en ligne de commande d’OpenAI (compte du commanditaire) : voir `IMAGES-GENEREES.md`. Sons calculés par le code (moteur commun `briques/son/moteur-son.js`).

## Bords lissés en une passe (28/12/2026)
D'après l'algorithme FXAA (Timothy Lottes, NVIDIA, 2009), réécrit en version courte pour Ferrofluide, L'Eau, le Kaléidoscope, Fracas, Patatras et Badaboum. Aucun code repris.

## Profils (29/12/2026)
Images générées par l'outil en ligne de commande d'OpenAI (compte du commanditaire), consignes résumées : `briques/profils/images/av/` (seize têtes, huit coiffes, huit accessoires de visage, huit habits, peints sur fond uni puis détourés), `registre.webp` (registre des visiteurs sur son lutrin), `fond-atelier.webp` (atelier du portraitiste), `fonds/` (six fonds de portrait) et `medailles/` (neuf médailles).

## La vitrine (`briques/vitrine`, regarder une merveille de près)
- **three.js 0.187.0** (MIT), celui du Refuge ; `GLTFLoader` et `MeshoptDecoder` (meshoptimizer, MIT) de la même version, assemblés en script classique dans `vt-gltf.js`. Licence : `briques/refuge/vendor/LICENCE-three-MIT.txt`.
- Tableaux et cartes : les images originales des pièces du manoir. Cadres, parchemin et plaque : dessinés par le code. Sons : synthétisés.
