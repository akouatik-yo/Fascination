# Crédits — Voyages, atelier des briques

Registre global de ce que les briques de `voyages/` doivent à d'autres. Une section par lot. Le dépôt Fascination est sous **GPL-3.0** : le code MIT qu'on y intègre reste sous MIT pour ses parties (avis de licence conservés à côté), ce qui est compatible.

## À signaler d'abord (licences douteuses ou absentes — non tranché)

- **Code de la V4 : aucune licence.** L'archive _4 ne contient ni fichier LICENSE ni mention de licence. Rien n'en est copié tel quel : la brique reprend des **idées et des nombres** (profil de la lampe Astro, choix d'un métal par palette, deux noms de palettes) et une **réécriture** du filtre One Euro. À confirmer par Yoann : statut des sorties d'arena.ai réutilisées.
- **Code de la V5 : « MIT, Copyright (c) 2026 Lueur contributors ».** Le titulaire est un nom collectif sans personne identifiable (sortie d'un duel arena.ai). Conservé tel quel dans `briques/lave/LICENCE-lueur-MIT.txt` ; la validité de cette déclaration n'est pas tranchée ici. **Source exacte** : fichier `LICENSE` à la racine de l'archive `photorealistic-70s-lava-lamp_5.zip`, c'est-à-dire écrit par le modèle lui-même dans le résultat du duel arena.ai ; aucune autre source. Une licence ne se déduit pas d'un résultat de modèle : cette mention n'a pas de valeur juridique établie (relevé par Kurt, 07/12). Repris de la V5 en propre : le jeu de paramètres « léger » et son état chaud, la projection effilée (réécrite), le repli 2D par ellipses (réécrit en canevas), l'ambiance sonore (quelques lignes).
- **État chaud « léger »** : dérivé par la V5 de l'état amont MIT ; donc double origine MIT (amont + V5).
- **Le filtre One Euro** : algorithme publié (Casiez, Roussel, Vogel, CHI 2012) ; les implémentations de référence des auteurs sont sous BSD-3-Clause. La V4 l'attribue ainsi ; la version de `lave-moteur.js` est une réécriture courte de l'algorithme, pas une copie d'une implémentation de référence.
- **Non importés, provenance ou droits incertains** : `salon-1973.jpg` (déclarée « générée par IA » par la V5), les vidéos Pexels (`research/reference-2.mp4` et les trois séquences citées par la V5), les captures de recherche et de vérification de la V5, le HTML hors ligne de 3 Mo, les photographies Mathmos consultées par la V5, `refraction.png`. Rien de tout cela n'est dans le dépôt.
- **Non importés, licences claires mais inutiles ici** : React, React DOM, Tailwind, Lucide, fflate, vite-plugin-singlefile, simplex-noise, polices Cormorant Garamond et Manrope (OFL 1.1). La page utilise les polices du système.
- **Lot 2 (feu) — images non importées, provenance non établie (non tranché).** Aucune des images des quatre archives n'a de provenance ni de licence établie dans les archives elles-mêmes : `wood-char.jpg` et `hearth-stone.jpg` (v4 et v2, aucune mention d'origine) ; `logs.jpg` (dossier « ember » : « générée par IA pour ce projet · aucun droit tiers », déclaration du modèle lui-même) ; `hearth-stone.jpg`, `oak-bark-charred.jpg`, `split-wood-grain.jpg`, `ash-coals-bed.jpg` (dossier « neon », dans `src/assets` et `public/images` : « 4 images générées par IA »). Une déclaration écrite par le modèle dans son propre résultat n'établit ni la provenance ni les droits. **Toutes sont remplacées** par un décor peint au canevas (couleur et relief) et des matières procédurales (écorce, charbon, braises) ; rien de ces images n'est dans le dépôt.
- **Lot 2 (feu) — code des quatre archives : aucune licence.** Ni fichier LICENSE ni mention dans les archives. Rien n'est copié tel quel ; ce qui est repris (idées, formules, nombres) est détaillé dans la section du lot 2. Les briques tierces que ces archives citent (psrdnoise, webgl-noise, WebGL-Fluid-Simulation, BlackBodyRadiation, simplex-noise.js, volume-meter) ne sont pas reprises de leurs copies dans les archives ; seule psrdnoise est incluse, écrite d'après sa forme publiée sous MIT (licence et version d'après l'en-tête cité par les archives et le dépôt public de l'auteur ; non revérifiées en ligne pendant ce lot, aucun accès réseau).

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
