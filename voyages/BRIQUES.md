# Briques — catalogue des techniques réutilisables

Ce que les lots de Voyages apportent de réutilisable, et où cela servirait. Les comparaisons avec Fascinations sont faites sur la branche `app-unique` (7baeae4, FKR 1.3.0). Coûts mesurés dans Chromium sans tête avec rendu GPU logiciel (SwiftShader) sauf mention : ils classent les briques entre elles, ils ne prédisent pas une tablette.

## Lot 1 — lampe à lave (`briques/lave/`)

### 1. Fluide de particules SPH en 3D, en worker
- **Ce qu'elle fait** : une matière visqueuse en particules (relaxation de double densité, Clavet et al. 2005) avec température par particule, poussée d'Archimède, tension de surface (Akinci et al. 2013), cols qui s'amincissent puis cèdent en perles, gouttes qui se pressent et ne fusionnent qu'après un temps de drainage, courants lents du milieu.
- **Coût** : tout sur le processeur, dans un worker. 8 000 particules : ~0,8 × le temps réel sur un cœur de la machine d'essai ; 2 527 : temps réel. Pas de coût GPU.
- **Fichier** : `briques/lave/lave-noyau.js` (`LAVE_NOYAU().loopOf`). **Licence** : MIT (César Venzac), avis dans `LICENCE-lava-MIT.txt`.
- **Où la réutiliser** : `s-lave.js` (remplacer la cire 2D de la scène Lampe par celle-ci, en gardant Bénard et Soleil, qui y sont bien faits). Les autres fluides de Fascinations (`s-feu.js`, `s-flux.js`, `s-eau.js`) sont des grilles sur GPU, mieux adaptées à leur sujet : **Fascinations a déjà mieux pour les fluides continus**. Ce SPH ne vaut que pour une matière en gouttes qui se séparent et se recollent (cire, peut-être des gouttes d'huile dans `s-bulles.js`).

### 2. Lancer de rayons dans un champ 3D (texture 3D 8 bits), éclairé par en dessous
- **Ce qu'elle fait** : rend une densité 3D comme une matière translucide : surface trouvée par marche le long du rayon, normale par gradient, lumière qui traverse la matière (dessous illuminés, dessus dans l'ombre, bords minces qui s'allument), plis assombris, peau satinée, brume en profondeur. Champ envoyé 20 fois par seconde, deux champs mélangés à l'affichage.
- **Coût** : GPU, proportionnel aux pixels de l'image de cire (jusqu'à 80 pas × 2 lectures + ~30 lectures d'ombrage) ; 57 000 pixels pour la lampe entière à 390 × 844 et densité de pixels 1. La profondeur de champ ajoute jusqu'à 90 lectures par pixel.
- **Fichier** : `briques/lave/lave-rendu.js` (passes `CIRE` et `NET`). **Licence** : MIT (César Venzac).
- **Où la réutiliser** : `s-quantique.js` (orbitales de l'hydrogène : |ψ|² en vrai volume, au lieu d'une coupe) ; `s-abysses.js` (corps translucides des méduses, s'ils passent un jour en volume) ; `s-ciel.js` (nuages en volume). Fascinations n'a aucune texture 3D aujourd'hui.

### 3. Worker fabriqué depuis la source d'une fonction, avec repli dans la page
- **Ce qu'elle fait** : `new Worker(URL.createObjectURL(new Blob([fn.toString() + amorce])))` : la même fonction tourne dans un worker ou, s'il est refusé, dans la page par tranches de quelques millisecondes. Marche en file:// (vérifié dans Chromium), sans fichier séparé ni étape de construction. Les champs reviennent par transfert de tampons (sans copie).
- **Coût** : nul ; libère le fil principal pour le rendu.
- **Fichier** : `briques/lave/lave-moteur.js` (`coureur`). **Licence** : idée et structure MIT (César Venzac), réécrites.
- **Où la réutiliser** : les machines dont la simulation tourne au processeur et freine l'affichage : `s-fourmis.js`, `s-murmu.js`, `s-sable3d.js`, `s-myce.js`, `s-myce-reseau.js`, `s-blob.js`. Aucune machine de Fascinations n'utilise de worker aujourd'hui.

### 4. État chaud pré-calculé (démarrer « vivant »)
- **Ce qu'elle fait** : un état de simulation déjà en régime, compressé (positions et températures en 16 bits, gzip, base64), décompressé au démarrage par `DecompressionStream`. La lampe s'ouvre en pleine convection au lieu d'une à deux heures de chauffe (minutes en accéléré).
- **Coût** : 92 Ko pour 8 000 particules, 31 Ko pour 2 527 ; quelques millisecondes à décompresser.
- **Fichier** : `briques/lave/lave-chaud.js`, lecture dans `lave-noyau.js` (`unzip`, `unpackLamp` ; `pack` pour en fabriquer). **Licence** : MIT.
- **Où la réutiliser** : partout où le régime établi est ce qu'on veut montrer et met longtemps à venir : `s-lave.js` (Bénard déjà en rouleaux), `s-myce-ronds.js` (prairie avec ses ronds déjà formés), `s-sable3d.js` (dunes formées), `s-fourmis.js` (pistes établies), `s-galaxie.js` (collision déjà engagée), `s-rd.js` (motifs déjà installés). Rien d'équivalent dans Fascinations.

### 5. Mélanger les deux derniers états d'une simulation lente
- **Ce qu'elle fait** : la simulation envoie des états à son rythme ; l'affichage glisse de l'avant-dernier au dernier sur la durée mesurée entre eux. Sur un appareil lent, le phénomène **ralentit** au lieu de saccader.
- **Coût** : deux textures au lieu d'une.
- **Fichier** : `briques/lave/lave-moteur.js` (réception des champs, `blend`). **Licence** : MIT.
- **Où la réutiliser** : avec la brique 3, pour `s-murmu.js`, `s-fourmis.js`, `s-sable3d.js`.

### 6. Surfaces de révolution résolues par pixel (lampe et pièce sans maillage)
- **Ce qu'elle fait** : pour chaque pixel, la face avant d'un objet tourné (profil r(y)) vu d'un œil à une hauteur donnée, en 4 itérations de point fixe : bords elliptiques vus d'au-dessus ou d'en dessous, normale exacte, bord adouci d'un pixel ; plusieurs solides triés par profondeur. Métal brossé avec environnement réduit, verre avec Fresnel et liseré, table vernie avec reflet.
- **Coût** : GPU, une passe plein écran (~3 solides × 5 évaluations du profil par pixel dans la bande de la lampe, rien ailleurs).
- **Fichier** : `briques/lave/lave-rendu.js` (passe `LAMPE`, `front`, `lampAt`). **Licence** : écrite pour Voyages (dépôt GPL-3.0).
- **Où la réutiliser** : `s-sable.js` (le sablier : verre en double cône), `s-cymatiques.js` (tube de Rubens), `s-bulles.js` (anneaux et caténoïde), `s-pendules.js` (billes), `s-kaleido.js` (le tube). `s-lave.js` a déjà une version frontale plus simple (`FS_LAMP_HDR`, cônes droits, fentes d'aération éclairées — une bonne idée que cette brique n'a pas).

### 7. Le doigt filtré « One Euro »
- **Ce qu'elle fait** : un passe-bas dont la coupure monte avec la vitesse (Casiez, Roussel, Vogel 2012) : le doigt immobile ne tremble plus, le geste rapide ne traîne pas. Ici : remuer, chauffer, refroidir la cire, lire sa température.
- **Coût** : négligeable. **Fichier** : `briques/lave/lave-moteur.js` (`unEuro`). **Licence** : algorithme publié, réécriture.
- **Où la réutiliser** : `s-harpe.js` (pincer), `s-flux.js` (remuer), `s-sable.js` (verser), `s-moire.js` (glisser un transparent), `s-kaleido.js` (tourner le tube). Fascinations n'a pas de filtre de ce genre ; le shell transmet les positions brutes.

### 8. Vue « chaleur » : une grandeur invisible en couche désignée
- **Ce qu'elle fait** : les particules elles-mêmes, colorées par température (bleu froid → couleur chaude de la cire), à la place de la cire ; présentée comme telle dans l'interface. Conforme à la règle du brief de rendu sur les grandeurs invisibles.
- **Fichier** : `briques/lave/lave-rendu.js` (`DOTS_*`). **Licence** : MIT.
- **Où la réutiliser** : `s-lave.js` (la scène Lampe n'a pas de vue température ; Bénard en a une).

### 9. La même cire dans d'autres cuves, sous d'autres forces (scènes Nappe, Boule, Psyché)
- **Ce qu'elle fait** : le fluide SPH de la brique 1 avec une cuve de n'importe quelle largeur et profondeur, une forme de départ (bassin, boule, gouttes), et des forces ajoutées sans toucher aux équations : serpentins mobiles sous un fond « mouillé » (nappe plein écran), poussée radiale autour d'un cœur chaud avec coquille froide (boule), anneaux de courant contrarotatifs dont la force suit une ambiance lente (psyché, la température y porte une teinte qui se mélange au contact). Le doigt tire la cire par un ressort amorti. États chauds fabriqués sous Node avec le noyau lui-même.
- **Coût** : processeur, comme la brique 1 : 2 000 à 7 000 particules, temps réel sauf la nappe large (×0,75). Le rendu est celui de la brique 2 en plein écran (voir la brique 10).
- **Fichier** : `briques/lave/lave-noyau.js` (`MOODS`, `coilsAt`, `liquidRadial`, `ambiance`), `lave-chaud-scenes.js`, rendu `lave-rendu.js` (`uMode`, passe `VIDE`). **Licence** : noyau MIT (César Venzac), ajouts écrits pour Voyages ; idée des trois scènes reprise de la V4 (sans licence, rien de son code).
- **Où la réutiliser** : `s-lave.js` (une scène « nappe » à côté de Lampe et Bénard ; la scène `pointchaud`, panache du manteau, est de la géologie en coupe 2D, juste et documentée : la boule ne la remplace pas, elle n'en a ni l'échelle ni le propos) ; `s-bulles.js` (gouttes d'huile dans l'eau, sans gravité, avec la poussée radiale à zéro) ; `s-abysses.js` (méduses molles ?). **Fascinations n'a rien de comparable** pour une matière en gouttes libres : `s-blob.js` simule le Physarum par agents qui suivent des traces (modèle de Jones), c'est un réseau, pas un fluide en gouttes, et il est très bien pour son sujet.

### 10. Sauter les colonnes vides d'un volume (masque 2D envoyé avec le champ)
- **Ce qu'elle fait** : avec chaque champ 3D, le maximum le long de la profondeur, élargi d'une cellule, en texture 2D ; le lancer de rayons ne marche pas là où ce maximum est sous le seuil. Prudent : l'image est identique à l'œil, seule la vitesse change. Lampe entière à 390 × 844 : 8,3 → 11,7–12,7 i/s (SwiftShader) ; scènes plein écran : la plupart des pixels sont du vide.
- **Coût** : un octet par colonne, deux lectures de texture par pixel.
- **Fichier** : `lave-noyau.js` (fin de `fieldOf`), `lave-rendu.js` (début de `CIRE`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute marche de rayons dans un volume en grande partie vide : `s-quantique.js` et `s-ciel.js` si elles passent au volume (brique 2), `s-sable3d.js`.

### 11. Ambiance lente et kaléidoscope d'image (Psyché)
- **Ce qu'elle fait** : une intensité qui monte et redescend sur ~200 s (trois respirations incommensurables), qui pilote la force du courant, une palette en cosinus calme puis vive, la torsion d'un fond à bandes de projecteur à huile et, au plus fort, deux reflets de l'image tournés de ±120° ; le doigt y ajoute élan et tournoiement, qui s'éteignent en douceur ; il lance aussi une onde de couleur.
- **Coût** : trois lectures de l'image par pixel dans une passe plein écran.
- **Fichier** : `lave-noyau.js` (`ambiance`), `lave-rendu.js` (`GLSL_TEINTE`, passe `VIDE`). **Licence** : écrite pour Voyages, idées reprises de la V4.
- **Où la réutiliser** : l'enveloppe d'ambiance dans toute machine contemplative qui doit varier sans se répéter (`s-spirales.js`, `s-flux.js`, `s-tunnel.js` en mode démoscène). **Fascinations a mieux pour le reste** : `s-kaleido.js` replie chaque pixel par réflexions successives sur deux ou trois miroirs avec perte de lumière (un vrai kaléidoscope ; ici trois copies tournées, un effet) ; `s-bulles.js` calcule la couleur des films minces longueur d'onde par longueur d'onde (`filmMince` de FKR), bien plus juste que la palette en cosinus du liseré irisé de Psyché ; pour une intégration, remplacer ce liseré par `filmMince`.

### Ce que Fascinations a déjà en mieux (ne pas importer)
- **Développement de l'image** (halo, courbe filmique, vignettage, grain) : `FKR.cabine` (`app/js/fkrendu.js`) est la chaîne commune, plus complète (courbe de Lottes avec passage au blanc, saturation dans OkLab, vignetage cos⁴, éclairage du décor par ses lumières) que les passes `DOWN`/`UP`/`FILM` reprises ici. Pour une intégration, passer par `FKR.cabine`.
- **Résolution adaptative et repli** : le régulateur de `shell.js` (densité de pixels baissée d'un palier et mémorisée par machine) et `FKR.veille` (repli 2D mémorisé sous un seuil de cadence) couvrent mieux l'application que la baisse « tôt, au plus deux fois » de cette brique (utile seulement pour la page autonome). La baisse continue à la hausse et à la baisse de la V4 n'est pas reprise : elle change la netteté en pleine contemplation.
- **Couleurs et palettes** : `FKR.couleur` / `FKR.palette` (couleurs physiques, rampes OkLab) ; les palettes de la lampe sont des choix d'objet, pas de la physique.
- **Son** : `bruits.js` (bruits blanc, rose, brun…) et `fk-son.js` font mieux que l'ambiance de quelques lignes reprise de la V5.
- **Lampe à lave scientifique** : `s-lave.js` garde ce que la brique n'a pas : cellules de Bénard (nombre de Rayleigh) et granulation du Soleil.

## Lot 2 — feu (`briques/feu/`)

Le cœur de cette brique **est déjà dans Fascinations** : `s-feu.js` (fluide sur GPU, chimie de combustion, corps noir, bûches, étincelles en textures). Ce qui suit est ce que le lot ajoute ou corrige, et où le reporter. Coûts mesurés comme au lot 1 (SwiftShader, voir `briques/feu/NOTES.md`).

### 1. Halo sans carreaux : pyramide à 13 lectures, moyenne de Karis, remontée en tente
- **Ce qu'elle fait** : réduit l'image lumineuse de 1/2 à 1/32 avec le filtre de Jimenez (2014) et la moyenne de Karis au premier palier, puis remonte en tente 3 × 3 en ajoutant chaque palier. Un point minuscule et très vif (une étincelle) donne un halo rond et stable ; ni clignotement ni carreaux. Corrige le défaut (a) de v4 (halo lu en un point au quart, flou à trous au pas de 1,8 texel).
- **Coût** : 9 passes plein écran de taille décroissante (≈ 1,4 × la surface de l'image d'émission, 13 lectures par pixel à la descente, 9 à la remontée).
- **Fichier** : `briques/feu/feu-glsl.js` (`FS.down`, `FS.up`), pilotage dans `feu-moteur.js` (`rendu`). **Licence** : écrite pour Voyages (dépôt GPL-3.0), méthode publiée.
- **Où la réutiliser** : **Fascinations a déjà mieux** : `FKR.cabine` (`fkrendu.js`, `FS_BAS` / `FS_HAUT`) fait la même chose, avec seuil doux et chaîne de tirage commune. À faire plutôt : brancher `s-feu.js` sur `FKR.cabine` à la place de ses trois flous séparables (`blur` au pas de 1,5 texel : mêmes trous que v4, en plus doux parce qu'appliqués à une image déjà réduite). Idem pour toute machine qui flouterait encore à la main : `s-foudre.js` (arcs très fins), `s-lucioles.js`.

### 2. Étincelles en segments doux (au lieu de lignes ou de carrés)
- **Ce qu'elle fait** : chaque étincelle est un quadrilatère construit dans le shader de sommets depuis son état (texelFetch), allongé selon sa vitesse ; le fragment calcule la distance au segment et un profil gaussien **ramené à zéro au bord du quadrilatère** ; largeur minimale 0,85 à 1,5 px ; l'énergie s'étale sur la traînée (une étincelle rapide est plus longue, pas plus vive) ; traînée plafonnée à 7 fois la largeur. Deux tracés : un dans l'image du halo, un net à pleine définition après le tirage.
- **Coût** : 6 sommets par étincelle (16 384 × 6 = 98 304 sommets) et quelques pixels chacune.
- **Fichier** : `feu-glsl.js` (`VS_SPARK`, `FS_SPARK`), `feu-moteur.js` (`etincelles`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-feu.js` (remplace ses `GL_LINES` d'un pixel, crénelées) ; `s-foudre.js` (gerbes au point d'impact) ; `s-galaxie.js` si ses étoiles passent en traînées ; `s-lucioles.js`. La forme « lueur » de `FKR` (`VS_LUEUR` / `FS_LUEUR`) suit déjà le même principe pour des segments posés par le processeur : **pour des particules qui vivent sur le GPU, cette brique ; sinon `FKR`**.

### 3. Sels spectraux : couleur d'une flamme depuis ses raies et bandes
- **Ce qu'elle fait** : six sels (cuivre, potassium, strontium, bore, sodium, lithium) décrits par leurs raies atomiques et leurs **bandes moléculaires avec largeur** (CuCl, SrCl/SrOH, BO₂) ; somme sur les fonctions CIE, passage en sRGB, juste assez de blanc pour entrer dans la gamme. Les couleurs ne sont plus choisies à la main.
- **Coût** : nul à l'affichage (calcul au chargement, quelques millisecondes).
- **Fichier** : `briques/feu/feu-spectre.js` (`SELS`, `raies`). **Licence** : écrite pour Voyages ; données de manuel.
- **Où la réutiliser** : `s-feu.js` (ses `SELS` ont des couleurs fixées à la main) — **mais avec la chaîne de `FKR`, meilleure** : `FKR.spectre` (table CIE 1931 à 10 nm interpolée, gamme ramenée dans OkLab) et `FKR.RAIES` / `MELANGES`. Ce qu'apporte ce lot, ce sont les **listes de bandes** à ajouter à `MELANGES` (SrCl, BO₂, CuCl), qui donnent le carmin du strontium et le vert du bore mieux qu'une raie seule. Ailleurs : `s-quantique.js` (couleur des raies émises), `s-ciel.js` (aurores, déjà sur `FKR`).

### 4. Détecteur de souffle au micro
- **Ce qu'elle fait** : énergie efficace d'un `AnalyserNode` au-dessus d'un plancher de bruit qui descend vite et remonte lentement, pondérée par la part de souffle large bande ; attaque rapide, relâche lente. Rien n'est renvoyé au haut-parleur. Demandé seulement sur un geste explicite ; refus, absence de micro ou file:// refusé : message, et rien d'autre ne change ; coupé quand l'onglet se cache.
- **Coût** : une FFT de 512 points par image, sur le processeur (négligeable).
- **Fichier** : `briques/feu/feu-son.js` (`FEU_SON.Souffle`). **Licence** : écrite pour Voyages ; idée d'après v4 (sans licence) et volume-meter (Chris Wilson, MIT), réécrite.
- **Où la réutiliser** : `s-feu.js` (outil « souffle » au micro), `s-bulles.js` (souffler des bulles), `s-sable.js` et `s-flux.js` (souffler sur la matière), `s-lucioles.js` (les éteindre d'un souffle). `s-spectre.js` ouvre déjà le micro pour son spectrogramme : y prendre la gestion des autorisations commune, et cette brique seulement pour la mesure du souffle.

### 5. Bruit radial qui coule sans rayons
- **Ce qu'elle fait** : pour animer un motif qui s'éloigne d'un centre, faire tourner la phase des gradients de psrdnoise avec `alpha = t·k − r·k′` au lieu de translater le domaine de « direction × temps ». La fréquence angulaire reste constante ; plus de traits radiaux qui apparaissent au bout d'une minute (défaut (b) de v4).
- **Coût** : celui du bruit (aucun surcoût).
- **Fichier** : `feu-glsl.js` (`FS.vol`, fonction `plume`). **Licence** : écrite pour Voyages ; psrdnoise MIT.
- **Où la réutiliser** : partout où un motif rayonne : `s-tunnel.js` (défilement en profondeur), `s-spirales.js`, `s-galaxie.js` (bulbe), `s-cymatiques.js` (ondes depuis un centre), la scène Boule de `briques/lave` (son fond « projecteur à huile »). Vérifier dans ces machines qu'aucune coordonnée de bruit n'est de la forme `dir * temps`.

### 6. Boule de feu en volume
- **Ce qu'elle fait** : lancer de rayons dans une coquille procédurale autour d'un cœur sphérique qui bout (deux bruits psrdnoise par pas, 10 à 18 pas selon la qualité, jitter réduit), teinte des sels prise dans le fluide 2D, composée avec un fluide 2D à poussée radiale sans pesanteur.
- **Coût** : le plus cher de la brique : jusqu'à 18 × 2 évaluations de psrdnoise par pixel dans le disque de la boule, à la moitié de la définition (390 × 844 : ≈ 11 i/s sous SwiftShader, contre ≈ 12 pour le foyer).
- **Fichier** : `feu-glsl.js` (`FS.vol`), `feu-moteur.js` (scène `boule`). **Licence** : écrite pour Voyages, d'après la scène de v4 (réécrite).
- **Où la réutiliser** : une « étoile » ou un « soleil » (Fascinations n'en a pas ; `s-ciel.js` a le Soleil comme astre lointain, et la granulation solaire est dans `s-lave.js`) ; `s-galaxie.js` (bulbe en volume) ; la scène Boule de `briques/lave` partage l'idée (cœur chaud, coquille), pas la technique : la cire y est un vrai fluide, mieux pour elle.

### 7. Front de feu sur toute la largeur
- **Ce qu'elle fait** : une source linéaire large, stable : parois latérales (pression de Neumann) et frottement au sol, sinon le confinement de la vorticité nourrit sur toute la largeur un vent latéral qui s'emballe (couche cisaillée) ; chaleur injectée avec le combustible (l'allumage ne dépend plus d'un mélange fragile) ; langues séparées par un bruit qui glisse ; sept foyers mobiles (v4).
- **Coût** : celui du fluide (aucun surcoût).
- **Fichier** : `feu-glsl.js` (`force`, `div`, `jacobi`, `grad` avec `uWall = 2`, `inject` scène 1). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-feu.js` (une scène « feu de broussailles » ou « ligne de feu ») ; `s-eau.js` et `s-flux.js` dès qu'une source couvre toute la largeur (même emballement possible) ; `s-foudre.js` (incendie au sol après l'impact).

### 8. Filtrage B-spline cubique d'un champ agrandi
- **Ce qu'elle fait** : lit une grille grossière (le fluide) à la définition de l'écran en quatre lectures bilinéaires pondérées : plus de losanges de la grille, des flammes lisses. Idée de la version « neon », méthode publiée (Sigg et Hadwiger 2005).
- **Coût** : 4 lectures au lieu d'une.
- **Fichier** : `feu-glsl.js` (`BSPLINE`, utilisé dans `emit`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-feu.js` (passe `emit`), `s-eau.js`, `s-flux.js`, `s-rd.js`, `s-quantique.js` — toute machine qui affiche un champ simulé à basse définition.

### 9. Décor peint avec sa carte de hauteur, éclairé par les flammes
- **Ce qu'elle fait** : le décor de `s-feu.js` est peint deux fois : en couleur, et en relief (moellons bombés, joints creux, briques, carreaux, cendres) ; la composition en tire une normale et la tourne vers la somme des lumières des flammes : les pierres accrochent la lumière rasante.
- **Coût** : 4 lectures de plus par pixel du décor.
- **Fichier** : `feu-moteur.js` (`peindreFoyer`), `feu-glsl.js` (`comp`). **Licence** : GPL-3.0 (décor de Fascinations, relief ajouté ici).
- **Où la réutiliser** : `s-feu.js` (toutes ses scènes peintes : cheminée, nuit, labo, table, station) ; la pièce de `briques/lave` (passe `LAMPE`, déjà mieux : surfaces de révolution exactes) ; `s-lave.js` (`FS_LAMP_HDR`).

### 10. Flamme procédurale WebGL1, comme repli
- **Ce qu'elle fait** : une flamme entière dans un shader (bruit fractal à domaine déformé, bifurcation, langues, cœur, fumée, accalmies et reprises), pour les trois scènes, quand WebGL2 ou les cibles flottantes manquent ; canevas 2D si WebGL manque aussi.
- **Coût** : une passe plein écran, 5 octaves de bruit × 6 à 8 évaluations par pixel.
- **Fichier** : `briques/feu/feu-repli.js`. **Licence** : écrite pour Voyages, d'après la version « ember » (réécrite).
- **Où la réutiliser** : `s-feu.js` (son repli `legacy` en canevas 2D est plus pauvre) ; le repli 2D de `briques/lave`. Sans lien avec `FKR.veille`, qui décide **quand** replier ; celle-ci dit **quoi** montrer.

### 11. Son du feu et du geste
- **Ce qu'elle fait** : grondement brun qui suit la puissance, souffle du tirage, crépitements en processus de Poisson, un bruitage par outil (sifflement de l'eau, embrasement, détonation, grésillement des sels).
- **Fichier** : `briques/feu/feu-son.js`. **Licence** : écrite pour Voyages, d'après `s-feu.js` et la version « neon ».
- **Où la réutiliser** : **Fascinations a mieux pour les nappes de bruit** (`bruits.js`, `fk-son.js`) ; ne prendre ici que les bruitages ponctuels (`evenement`) pour `s-feu.js` (eau, sels) et `s-foudre.js` (crépitement d'un arc).

### Ce que Fascinations a déjà en mieux (ne pas importer)
- **La chaîne de tirage** (`FKR.cabine` : halo, courbe filmique, saturation OkLab, vignetage, grain) : préférable aux passes `down` / `up` / ACES de cette brique pour une intégration.
- **Les couleurs spectrales** (`FKR.spectre`, `FKR.RAIES`, gamme OkLab) : plus justes que l'approximation analytique de `feu-spectre.js` ; n'en garder que les listes de bandes des sels.
- **Le régulateur de définition et le repli** (`shell.js`, `FKR.veille`).
- **La science du feu** dans `s-feu.js` : bougie de Faraday, tests de flamme au bec Bunsen, apesanteur, mesure de température au doigt, textes de l'observateur. La brique ne les reprend pas : elle n'a gardé que la cheminée, au service des trois scènes de v4.
