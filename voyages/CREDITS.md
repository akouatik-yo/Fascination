# Crédits — Voyages, atelier des briques

Registre global de ce que les briques de `voyages/` doivent à d'autres. Une section par lot. Le dépôt Fascination est sous **GPL-3.0** : le code MIT qu'on y intègre reste sous MIT pour ses parties (avis de licence conservés à côté), ce qui est compatible.

## À signaler d'abord (licences douteuses ou absentes — non tranché)

- **Code de la V4 : aucune licence.** L'archive _4 ne contient ni fichier LICENSE ni mention de licence. Rien n'en est copié tel quel : la brique reprend des **idées et des nombres** (profil de la lampe Astro, choix d'un métal par palette, deux noms de palettes) et une **réécriture** du filtre One Euro. À confirmer par Yoann : statut des sorties d'arena.ai réutilisées.
- **Code de la V5 : « MIT, Copyright (c) 2026 Lueur contributors ».** Le titulaire est un nom collectif sans personne identifiable (sortie d'un duel arena.ai). Conservé tel quel dans `briques/lave/LICENCE-lueur-MIT.txt` ; la validité de cette déclaration n'est pas tranchée ici. **Source exacte** : fichier `LICENSE` à la racine de l'archive `photorealistic-70s-lava-lamp_5.zip`, c'est-à-dire écrit par le modèle lui-même dans le résultat du duel arena.ai ; aucune autre source. Une licence ne se déduit pas d'un résultat de modèle : cette mention n'a pas de valeur juridique établie (relevé par Kurt, 07/12). Repris de la V5 en propre : le jeu de paramètres « léger » et son état chaud, la projection effilée (réécrite), le repli 2D par ellipses (réécrit en canevas), l'ambiance sonore (quelques lignes).
- **État chaud « léger »** : dérivé par la V5 de l'état amont MIT ; donc double origine MIT (amont + V5).
- **Le filtre One Euro** : algorithme publié (Casiez, Roussel, Vogel, CHI 2012) ; les implémentations de référence des auteurs sont sous BSD-3-Clause. La V4 l'attribue ainsi ; la version de `lave-moteur.js` est une réécriture courte de l'algorithme, pas une copie d'une implémentation de référence.
- **Non importés, provenance ou droits incertains** : `salon-1973.jpg` (déclarée « générée par IA » par la V5), les vidéos Pexels (`research/reference-2.mp4` et les trois séquences citées par la V5), les captures de recherche et de vérification de la V5, le HTML hors ligne de 3 Mo, les photographies Mathmos consultées par la V5, `refraction.png`. Rien de tout cela n'est dans le dépôt.
- **Non importés, licences claires mais inutiles ici** : React, React DOM, Tailwind, Lucide, fflate, vite-plugin-singlefile, simplex-noise, polices Cormorant Garamond et Manrope (OFL 1.1). La page utilise les polices du système.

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
