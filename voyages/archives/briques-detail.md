# Briques — détail des techniques (l’index est dans `../BRIQUES.md`)

Ce que les lots de Voyages apportent de réutilisable, et où cela servirait. Les comparaisons avec Fascinations sont faites sur la branche `app-unique` (7baeae4, FKR 1.3.0). Coûts mesurés dans Chromium sans tête avec rendu GPU logiciel (SwiftShader) sauf mention : ils classent les briques entre elles, ils ne prédisent pas une tablette.

## Lot 1 — lampe à lave (`briques/lave/`)

### 1. Fluide de particules SPH en 3D, en worker
- **Ce qu'elle fait** : une matière visqueuse en particules (relaxation de double densité, Clavet et al. 2005) avec température par particule, poussée d'Archimède, tension de surface (Akinci et al. 2013), cols qui s'amincissent puis cèdent en perles, gouttes qui se pressent et ne fusionnent qu'après un temps de drainage, courants lents du milieu.
- **Coût** : tout sur le processeur, dans un worker. Depuis le 17/12/2026, le pas et le champ tournent en WebAssembly SIMD (`lave-sph.c`, résultat du pas identique bit à bit au JS, repli JS sans SIMD) : environ ×2 à 8 000 particules, ×2,5 à 2 527 (mesuré sur processeur de bureau, pas sur tablette ; voir `briques/lave/NOTES.md`). Pas de coût GPU.
- **Fichier** : `briques/lave/lave-noyau.js` (`LAVE_NOYAU(wasm).loopOf`), cœur wasm `lave-sph.c` → `lave-wasm.js` (`construire-wasm.sh`). **Licence** : MIT (César Venzac), avis dans `LICENCE-lava-MIT.txt`.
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
- **Depuis le lot rapide (17/12/2026)** : les points groupés du navigateur (`getCoalescedEvents()`) passent dans le filtre, dans l'ordre, avant lui ; les points prévus (`getPredictedEvents()`) ne servent qu'à dessiner un trait en cours, jamais à une action. Repli sur l'évènement seul si les méthodes manquent. Faits dans `lave`, `sable` et `artifice` (bac à sable, compositeur, salve du ciel).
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

## Lot 3 — sable (`briques/sable/`)

Le sable de Fascinations existe déjà en deux machines : `s-sable.js` (automate cellulaire 2D : sablier, tableau de sable, château, fourmilions) et `s-sable3d.js` (relief 3D : dunes de Werner, fourmilions, tas, château avec la mer, cinq sables, sable mouillé, outils verser/eau/pierre/secouer/souffle/gomme). Ce lot apporte surtout du **rendu** et des **gestes** ; pour la science et la variété des sables, **Fascinations a déjà mieux** (voir la fin de cette section). Coûts mesurés comme aux lots 1 et 2 (Chromium sans tête, rendu logiciel SwiftShader), voir `briques/sable/NOTES.md`.

### 1. Passe « relief » à la définition du champ (une seule passe, deux sorties)
- **Ce qu'elle fait** : pour chaque case d'un champ de hauteur (ici 320 × 200), en une passe à deux sorties : la pente (lissée sur 3 × 3 cases là où elle est forte, ce qui efface l'escalier de la grille sur les falaises), l'**ombre douce au soleil** (marche vers le soleil, pénombre à la Quilez), l'**occlusion du ciel** (horizon dans six directions), la courbure, et surtout la **hauteur d'ombre** : l'altitude sous laquelle l'air de cette colonne est à l'ombre. Le terrain, les grains (un grain en vol sait s'il est au soleil par une seule lecture) et l'air (rayons d'ombre des crêtes dans la poussière) s'en servent.
- **Coût** : 64 000 texels × (~30 pas d'ombre + 18 lectures d'horizon), quelle que soit la taille de l'écran.
- **Fichier** : `briques/sable/sable-glsl.js` (`FS_RELIEF`), pilotage dans `sable-moteur.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable3d.js`, qui fait sa marche d'ombre (40 pas) **pour chaque pixel** de l'écran : la ramener à la définition du champ, puis lire l'ombre ; `s-cristal.js` et `s-rd.js` s'ils éclairent un jour un relief en vue rasante.

### 2. Rayons dans la poussière à partir de la hauteur d'ombre
- **Ce qu'elle fait** : à un tiers de la définition, 10 pas le long du rayon de vue ; à chaque pas, la poussière (densité exponentielle en hauteur) diffuse le soleil selon Henyey-Greenstein si elle est au-dessus de la hauteur d'ombre de sa colonne. Les crêtes découpent des pans d'ombre dans l'air à contre-jour ; la nuit, la lune fait de même dans la brume.
- **Coût** : 10 lectures par pixel au tiers de la définition (≈ 1/9 des pixels).
- **Fichier** : `sable-glsl.js` (`FS_AIR`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable3d.js` (Dunes), `s-ciel.js` (rayons sous les nuages, si une hauteur d'ombre des nuages est calculée), `s-abysses.js` (rais de lumière sous la surface).

### 3. Grains d'une simulation en worker, filés et « rembobinés » à l'instant affiché
- **Ce qu'elle fait** : le worker envoie les grains (position, vitesse, sorte) 30 fois par seconde ; l'affichage, qui fait glisser le relief de l'avant-dernière image à la dernière (brique 5 du lot 1), recule chaque grain le long de sa vitesse (et de la pesanteur s'il vole) jusqu'à l'instant réellement montré : grains et relief restent d'accord. Chaque grain est un segment doux (brique 2 du lot 2) étiré par sa vitesse pendant 1/75 s : le filet devient un fil continu, les gerbes des traits fins ; poussière en bouffées molles ; diffusion avant marquée à contre-jour.
- **Coût** : 6 sommets par grain, ~5 000 à 9 000 grains.
- **Fichier** : `sable-glsl.js` (`VS_GRAIN`, `FS_GRAIN`), `sable-moteur.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute machine dont les particules viennent d'une simulation au processeur : `s-fourmis.js`, `s-murmu.js`, `s-abeilles.js`, `s-lucioles.js` ; `s-sable3d.js` (ses grains qui volent sous le souffle).

### 4. Tampons rendus au worker (pas de déchets à chaque image)
- **Ce qu'elle fait** : les tableaux transférés du worker (relief, attributs, grains) sont renvoyés au worker après envoi au GPU, qui les réutilise ; ni copie, ni allocation à chaque image.
- **Fichier** : `sable-noyau.js` (`boucle`, `prendre`), `sable-moteur.js` (`rendre`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : avec la brique 3 du lot 1 (`coureur`), partout où un worker envoie de gros tableaux à chaque image (`s-murmu.js`, `s-fourmis.js`), et dans `briques/lave` (qui alloue un champ neuf à chaque envoi).

### 5. Gestes sur un champ de hauteur
- **Ce qu'elle fait** : selon la vitesse du doigt (filtré One Euro), un **sillon** conservatif (le sable retiré monte en deux digues latérales) ou un **balayage** (la surface est projetée vers l'aval en gerbe, une coulée part) ; **digue** ; **brèche** (une corniche cède, les impacts se succèdent sur les terrasses du dessous au temps de chute √(2h/g)) ; **mouiller** (cohésion : +1,45 de tangente, le sable sombre tient à ~65°, sèche en ~85 s et s'effondre) ; **souffler** (paquets soulevés et redéposés en aval, saltation, poussière ; au micro, une rafale générale) ; **déplacer le filet**. Chaque geste est tracé tous les 4 cm.
- **Fichier** : `sable-noyau.js` (`sillon`, `digue`, `balaye`, `breche`, `mouille`, `souffle`), gestes dans `sable-moteur.js`. **Licence** : écrite pour Voyages, d'après v3 (sans licence, réécrit).
- **Où la réutiliser** : `s-sable3d.js` — **Fascinations a déjà** verser, eau, pierre, secouer, souffle, gomme et un sable mouillé qui sèche (château qui s'effondre) ; ce qui manque là-bas : le sillon conservatif avec ses digues, le balayage selon la vitesse, la brèche en cascade, le filtre One Euro.

### 6. Brume de hauteur analytique et « mer de nuages »
- **Ce qu'elle fait** : l'épaisseur de brume entre l'œil et un point est intégrée exactement pour une densité exponentielle en hauteur ; la surface de la brume, vue d'en haut, ondule (deux bruits qui dérivent), s'argente sous la lune et laisse passer une lueur chaude dans ses trouées. Le fond et le terrain y tendent vers la même couleur : le bord du champ disparaît.
- **Coût** : quelques opérations et trois lectures d'une texture de bruit par pixel.
- **Fichier** : `sable-glsl.js` (`brumeEp`, `merBrume`, `voile`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-ciel.js` (mer de nuages vue d'avion, vallées dans la brume), `s-abysses.js` (turbidité en profondeur).

### 7. Désert procédural jusqu'à l'horizon
- **Ce qu'elle fait** : un maillage de 150 × 150 sommets dont le pas grandit avec la distance (de quelques centimètres au bord du champ à plusieurs mètres à 85 m), soulevé en cordons de dunes transverses au vent qui naissent doucement hors du champ simulé ; ombré comme le sable, noyé dans la perspective aérienne.
- **Fichier** : `sable-glsl.js` (`VS_LOIN`, `FS_LOIN`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable3d.js` (Dunes : le relief s'arrête aujourd'hui au bord de la carte).

### 8. Son du sable
- **Ce qu'elle fait** : un ruissellement fait de milliers de clics brefs en grappes, filtré selon le débit du filet ; une coulée (bruit brun et froissement) qui suit la masse en mouvement ; au-delà d'un seuil, le chant des dunes (bourdon vers 95 Hz qui vibre) ; vent en rafales ; un bruitage par geste. Tout est fabriqué sur l'appareil.
- **Fichier** : `briques/sable/sable-son.js`. **Licence** : écrite pour Voyages (détecteur de souffle repris de `briques/feu`).
- **Où la réutiliser** : `s-sable3d.js` (qui a un froissement et un bourdon plus simples), `s-sable.js` (le sablier : le ruissellement granulaire suit le débit au goulot). **Fascinations a mieux pour les nappes de bruit** (`bruits.js`).

### 9. État chaud d'un champ de hauteur, compressé par différences
- **Ce qu'elle fait** : l'extension de la brique 4 du lot 1 à un relief : sable en 16 bits et couleur en **différences le long des lignes**, rides, traces et humidité en 4 bits, gzip, base64 ; 384 Ko bruts → environ 120 Ko par scène. Le socle se refait depuis la graine.
- **Fichier** : `sable-noyau.js` (`emballer`, `deballer`), `sable-chaud.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable3d.js` (des dunes déjà formées : il fait aujourd'hui 220 pas de vent avant le premier regard), `s-myce-ronds.js`, `s-rd.js`.

### 10. Une variante de nuanceur par scène (rendu logiciel)
- **Constat mesuré** : sous SwiftShader, tracer le champ de l'avant vers l'arrière (deux ordres d'indices selon la direction de la caméra) et sortir tôt d'un pixel noyé dans la brume a doublé la cadence de l'Archipel ; remplacer des bruits calculés par une texture de bruit mip-mappée, ou compiler une variante par scène, n'a presque rien changé. Les branches uniformes n'étaient donc pas le problème ; le surtracé l'était.
- **Où la réutiliser** : `s-sable3d.js` (son maillage est tracé dans l'ordre des lignes), toute machine qui trace un relief en vue rasante.

### Ce que Fascinations a déjà en mieux (ne pas importer)
- **La science et la variété du sable** : `s-sable3d.js` a cinq sables réels (quartz, basalte, rose, olivine, gravier) avec leurs angles, les fourmilions et les fourmis, la mer et le château, le tas qui montre la criticité ; `s-sable.js` a le sablier, le tableau de sable et l'automate granulaire 2D avec ponts capillaires, bulles et tri par secousses. Ce lot n'a que deux paysages et un seul sable par scène.
- **La chaîne de tirage** : `FKR.cabine` (halo, courbe filmique, saturation OkLab, vignetage, grain) plutôt que les passes halo et ACES de cette brique, pour une intégration.
- **Le régulateur de définition et le repli** : `shell.js` et `FKR.veille`. Le repli de cette brique (vue de dessus en canevas 2D) n'est utile que pour la page autonome.
- **Les nappes de bruit** : `bruits.js` (couleurs du bruit, houle) et `fk-son.js`.

## Lot 3 bis — l'Archipel suspendu (`briques/sable/`, scène Archipel refaite)

Cinq plateaux de bronze pendus à un mât, qui se chargent de sable, penchent, grincent et basculent en cascade ; un nuage qui arrose ; une vitrine où chaque basculement s'inscrit en strate ; un tourbillon qui remonte le sable. Noyau `sable-suspendu.js` (dans le même worker que le sable des Dunes), rendu `sable-suspendu-rendu.js`. Mesures et réglages : `briques/sable/NOTES.md`, section « L'Archipel suspendu ». Aucune de ces briques n'a d'équivalent dans Fascinations, sauf l'automate de sable en coupe (voir la fin de la section).

### 1. Plateau suspendu à loquet : le suspense d'un basculement
- **Ce qu'elle fait** : un plateau pivote sur l'axe de son anse ; une quille faible le rappelle, un **loquet à friction** le retient. Tant que le loquet tient, le moment du sable (calculé case par case, l'eau comprise) affronte une friction de Coulomb à deux niveaux (statique, cinétique) contre un ressort raide : le plateau **penche à petits coups** (glissement collé, un demi-degré par coup, de plus en plus fréquents), chaque coup lance un grincement, un frisson de la chaîne et une secousse qui fait filer quelques grains au bord bas. Le loquet cède quand le moment dépasse un seuil **qui respire lentement** (deux sinus de 41 et 17 s) ou quand la charge l'écrase (le côté est alors tiré au hasard, pondéré par le déséquilibre) : inertie, butée à 53° avec rebond et choc, vidange par le bec, retour, réenclenchement près de l'horizontale. Resté penché avec du sable mouillé collé, le plateau tremble jusqu'à se vider. Pendule de la chaîne (balancement), ressort vertical (la chaîne s'étire sous la charge et rebondit quand le plateau se vide).
- **Coût** : quatre sous-pas par pas de 1/60 s, un parcours des 2 560 cases pour le moment ; négligeable.
- **Fichier** : `sable-suspendu.js` (`mecanique`, `couples`). **Licence** : écrite pour Voyages (friction de Coulomb, glissement collé : méthodes classiques).
- **Où la réutiliser** : `s-sable.js` (un sablier à augets, une roue à augets sous le filet), `s-pendules.js` (des pendules qui se chargent et basculent : le rythme naît au lieu d'être réglé), `s-eau.js` (augets basculeurs de pluviomètre, fontaine japonaise *shishi-odoshi*), toute machine qui veut une **attente lisible** : un seuil qui respire + des signes avant-coureurs (coups, grincements, frisson) + une hystérésis franche.

### 2. Un champ de hauteur dans un repère qui tourne
- **Ce qu'elle fait** : le sable d'un plateau reste un champ de hauteur dans le repère du plateau ; l'inclinaison entre dans les avalanches et le ruissellement par une hauteur effective `h + x·tan θ`. Le rendu tourne le maillage avec le plateau ; les grains qui tombent sont testés dans le repère de chaque plateau (traversée de la surface entre deux pas) et y déposent leur volume, leur couleur et leur humidité, en rendant leur quantité de mouvement au plateau.
- **Fichier** : `sable-suspendu.js` (`avalanchePl`, `versLocal`, `touchePlateau`), `sable-suspendu-rendu.js` (`VS_PL`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable3d.js` (un plateau qu'on incline au doigt, le « secouer » devenu « pencher »), `s-eau.js` (une flaque dans un bac qu'on penche).

### 3. Le sable mouillé : cohésion en cloche, fond lisse, secousse qui brise les ponts
- **Ce qu'elle fait** : l'humidité est la fraction des pores remplie dans la peau du sable (6 cm). La cohésion monte avec elle (tangente +2,3 : la pente tient à ~72°), plafonne, puis s'effondre quand le sable est gorgé (boue : la pente ne tient plus que ~17°) — d'après les mesures de cohésion capillaire (Hornbaker et al. 1997 ; Pakpour et al. 2012). Une couche mince glisse sur le fond de bronze dès ~20°, même mouillée (le bronze retient moins que le sable) ; une secousse (coup du loquet, butée, tremblement) défait les ponts capillaires le temps d'un frisson. Le sable sèche en ~80 s et s'écroule.
- **Mesuré** : sous l'averse, des pentes humides de 62 à 70° (le sec plafonne à 29–37°), des tours de 25 à 39 cm d'épaisseur qui montent et s'écroulent plusieurs fois en trois minutes ; la pluie arrêtée, plus rien à plus de 50° après 45 s.
- **Fichier** : `sable-suspendu.js` (`coh`, `avalanchePl`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable3d.js` — **Fascinations a déjà** un sable mouillé qui tient et sèche (château qui s'effondre) ; ce qui manque là-bas : la cloche (trop d'eau = boue), le fond lisse, la secousse ; `s-sable.js` (ses ponts capillaires sont binaires).

### 4. Ruissellement, ravines et tours en gouttes
- **Ce qu'elle fait** : l'eau de pluie s'infiltre dans la peau ; au-delà, elle ruisselle vers les voisins plus bas (surface de l'eau, inclinaison comprise), arrache le sable gorgé (capacité de transport qui croît avec le débit et la pente) et le redépose quand elle ralentit : des ravines. Arrivée au bord, elle part en gouttes chargées de ce sable, qui retombent toujours au même endroit du plateau du dessous et y bâtissent des **tours en gouttes** (drip castles) de sable humide.
- **Fichier** : `sable-suspendu.js` (`eauPlateau`, `debords`). **Licence** : écrite pour Voyages (érosion hydraulique simplifiée, d'après le principe des modèles à capacité de transport).
- **Où la réutiliser** : `s-sable3d.js` (la marée et la pluie sur la plage), `s-eau.js`.

### 5. Bassin à strates : automate en coupe, vidange par marche des vides
- **Ce qu'elle fait** : une vitrine vue en coupe, automate granulaire de 256 × 106 cases (chute, glissement diagonal, roulement de deux cases qui ramène l'angle vers 30°) ; chaque case garde la couleur du plateau qui l'a versée ; le sable humide tient en parois et en **surplombs** (il ne tombe que si ses voisins ne le tiennent plus, et s'émiette en séchant) ; noyé, il s'étale en **lobes**. La vidange par le fond est à débit constant (Beverloo) et **chaque case vidée envoie un vide qui remonte d'un coup le long d'une marche au hasard** (modèle de diffusion des vides de Litwiniszyn) : seules les cases du chemin descendent d'un cran, si bien que les couches se plient en entonnoirs **sans se brouiller** (un premier essai où chaque case choisissait seule sa diagonale donnait un « sel et poivre » sans couches). Sous du sable humide, le vide s'arrête : une cave se forme, puis s'effondre. Deux orifices alternent toutes les 2 à 4 minutes. Un pré-remplissage procédural (couches ondulées, anciens entonnoirs) donne une histoire dès le départ.
- **Coût** : un parcours de 27 000 cases par pas, une marche de ~100 cases par case vidée (7 par seconde).
- **Fichier** : `sable-suspendu.js` (`bassinPas`, `remonteVide`, `vidange`, `humidite`), rendu `FS_BAS` dans `sable-suspendu-rendu.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-sable.js` (son sablier et son tableau de sable : la marche des vides garderait les couches au lieu de les mêler sous le goulot) ; **Fascinations a déjà mieux** pour la variété du sable en coupe (cinq sables, bulles, tri par secousses dans `s-sable.js`).

### 6. Une boucle fermée et gouvernée (rien ne se vide, rien ne déborde)
- **Ce qu'elle fait** : vidange → transit (9 à 14 s) → réserve → filet, avec un débit de filet en `Q·R/(R + R₀)` et une vidange réglée sur le niveau de la vitrine ; ce qui tombe dans la brume rejoint la réserve. Le volume de sable se conserve (bilan exact mesuré : 0,4 % d'écart en 6 min, les grains en vol compris). Visible : un tourbillon de trois bras autour du mât, aux couleurs du sable qui vient d'être vidé, puis un arc vers le point de chute du filet.
- **Fichier** : `sable-suspendu.js` (`emetFilet`, `vidange`, `emetVortex`, `majVortex`, `bilan`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute machine à flux qui doit tourner des heures (`s-lave.js` : la cire qui remonte, `s-sable.js` : le sablier qui se retourne seul).

### 7. Chaîne en maillons, qui frémit
- **Ce qu'elle fait** : un maillon (anneau étiré : deux demi-cercles et deux droites, 240 triangles) tracé en instances, tourné d'un quart de tour un sur deux, le long du segment crochet → anse ; le frisson (coups du loquet, chocs, tension proche du seuil) fait courir une petite onde transverse.
- **Fichier** : `sable-suspendu-rendu.js` (`maillon`, `chaines`, `VS_MET`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-pendules.js` (des pendules à chaîne), `s-harpe.js`, toute suspension.

### 8. Ombres de rectangles inclinés, analytiques
- **Ce qu'elle fait** : chaque plateau fait écran à la lune ; un point est à l'ombre si le rayon vers la lune traverse un rectangle incliné, avec une pénombre qui grandit avec la distance. Sert au sable, au métal, aux grains et à l'air (des pans d'ombre dans la brume sous chaque plateau) ; plus une ombre propre du sable par marche vers la lune dans le champ du plateau.
- **Fichier** : `sable-glsl.js` (`ombrePl`), `sable-suspendu-rendu.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute scène à quelques grands objets plats (`s-pendules.js`, `s-ciel.js` pour des nuages en nappes).

### 9. Viser des plateaux inclinés au doigt
- **Ce qu'elle fait** : le rayon du doigt est marché dans le repère de chaque plateau ; un contact n'est accepté que si le rayon traverse la surface **par le dessus** (sinon un rayon qui entre dans la colonne d'un plateau sous sa tôle était pris pour un contact avec lui). Le plateau touché reste celui du geste jusqu'au lever du doigt ; le doigt glisse ensuite sur le plan du plateau.
- **Fichier** : `sable-moteur.js` (`viserSuspendu`, `pointeurSuspendu`). **Licence** : écrite pour Voyages.

### Ce que Fascinations a déjà en mieux (ne pas importer)
- **L'automate de sable en coupe** (`s-sable.js` : cinq sables, eau, bulles, tri) est plus riche que celui de la vitrine ; seule la vidange par marche des vides et l'inscription des événements en strates sont nouvelles.
- **Le son programmé à l'avance** de `s-pendules.js` (instants des notes calculés exactement) est plus précis que les bruitages déclenchés à la réception des images ici.

## Lot 4 — feux d'artifice (`briques/artifice/`)

Fascinations n'a **aucune machine de feu d'artifice**. Les briques ci-dessous serviraient à en faire une, et plusieurs valent ailleurs. Coûts mesurés comme aux lots précédents (Chromium sans tête, rendu logiciel SwiftShader), voir `briques/artifice/NOTES.md`.

### 1. Persistance rétinienne par le mélange (deux constantes de temps, dépôt du segment parcouru)
- **Ce qu'elle fait** : deux tampons HDR (τ ≈ 0,085 s et 0,5 s) effacés à chaque image par le seul mélange (`dst × e^(−dt/τ) − ε` : équation `FUNC_REVERSE_SUBTRACT`, facteur `CONSTANT_COLOR`), sans lecture ni double tampon, exact à toute cadence ; le −ε tue les fantômes qui restent collés en 8 bits. Chaque particule y dépose le segment parcouru depuis l'image précédente, d'énergie `dt/τ` étalée sur sa longueur : une particule immobile atteint son éclat, une rapide trace une traînée continue, sans historique de positions. En pause, rien n'est effacé ni déposé : l'image se fige.
- **Coût** : deux passes plein écran (mélange seul) et un quadrilatère par particule.
- **Fichier** : `briques/artifice/artifice-moteur.js` (`fondu`, `dessinerSeg`, `rendreGL`), `artifice-glsl.js` (`FS_FONDU`, `VS_SEG`). **Licence** : écrite pour Voyages ; idée des deux tampons d'après une archive arena.ai (sans licence, refaite).
- **Où la réutiliser** : `s-lucioles.js` (traînées des lucioles), `s-foudre.js` (l'éclair qui s'éteint en 0,1 s et sa rémanence), `s-attracteur.js`, `s-harmono.js`, `s-pendules.js` (traces), `s-galaxie.js` (étoiles filées en mode « pose longue »). **Fascinations a déjà** la même idée dans `FKR.cabine` (`phosphore()` : une cible effacée par `blendColor`, rémanence par image ramenée à 60 i/s) : ce qui manque là-bas, c'est le −ε (sans lui, une trace faible ne s'éteint jamais en 8 bits), la seconde constante de temps et le dépôt du segment en `dt/τ` (sans lui, la trace dépend de la cadence). À reporter dans `phosphore()` plutôt que d'importer le moteur.

### 2. Recettes d'étoiles et sillage semé le long du segment
- **Ce qu'elle fait** : une simulation de particules en mètres (tableaux typés, retrait par échange, 30 000 au plus) où chaque sorte d'étoile est une recette : traînée linéaire + quadratique, pesanteur, vent selon l'altitude, persistance courte ou longue, **étincelles de sillage semées à des positions tirées le long du segment parcouru** (le saule reste un fil continu même à 6 i/s), paillettes à retard, scintillement, stroboscope, poisson, abeille, refroidissement du charbon selon le corps noir, fin en crépitement ou en crossette ; budget : au-delà de 40 % du plafond, les sillages s'éclaircissent progressivement ; les étincelles de sillage n'ont pas de tête (persistance seule).
- **Coût** : processeur, sous Node (un cœur) : 0,004 à 0,6 ms par pas pour une pièce seule (jusqu'à 12 000 étoiles) ; tout le bouquet final (simulation, projection, lumières, fumée) 1,35 ms par image en moyenne, 13 ms au pire, 21 500 étoiles au plus. Au rendu, un quadrilatère par étoile ; à 390 × 844 sous SwiftShader, 20,8 i/s au calme, 9,2 i/s au plus bas du final.
- **Fichier** : `artifice-sim.js`, recettes dans `artifice-catalogue.js`. **Licence** : écrite pour Voyages ; modes d'étoiles d'après les archives (sans licence, réécrits).
- **Où la réutiliser** : `s-feu.js` (étincelles des bûches qui sèment des braises), `s-foudre.js` (gerbes au point d'impact), `s-lucioles.js` ; toute gerbe d'étincelles.

### 3. La lumière des éclats : groupes de particules devenus lumières
- **Ce qu'elle fait** : les particules d'une même gerbe forment un groupe ; à chaque image, sa lumière est la somme de ses particules visibles (barycentre, étendue, couleur) plus un éclair bref ; les douze groupes les plus lumineux éclairent le décor, l'eau et la fumée. Le halo le plus large (1/16 de la définition) sert en plus de lumière ambiante.
- **Coût** : une addition par particule ; douze lumières dans la composition.
- **Fichier** : `artifice-sim.js` (`groupe`, `flash`, `lumieres`), `artifice-glsl.js` (`decor` dans `FS_COMPO`). **Licence** : écrite pour Voyages ; idée d'éclairer le décor par les éclats d'après une archive (réécrite).
- **Où la réutiliser** : `s-lucioles.js` (un essaim qui éclaire l'herbe), `s-abysses.js` (bioluminescence qui éclaire la neige marine), `s-foudre.js`. **Fascinations a mieux** pour l'éclairage d'un décor par ses lumières dans la chaîne commune (`FKR.cabine`, éclairage du décor au tirage) ; ce qui manque là-bas, c'est le regroupement automatique des particules en lumières.

### 4. Fumée éclairée sur le processeur
- **Ce qu'elle fait** : des bouffées (1 500 au plus) qui grandissent, montent et dérivent avec le vent, éclairées sur le processeur par les lumières des groupes avec la fonction de phase de Henyey-Greenstein (la fumée devant une lumière s'illumine), lumière comprimée pour ne jamais blanchir ; dessinées à mi-définition, bord doux, texture de bruit avec sa pente pour un côté éclairé. Un éclat laisse un nuage de la forme de sa gerbe.
- **Coût** : 12 lumières × bouffées sur le processeur ; une lecture de texture et quelques opérations par pixel couvert, à mi-définition.
- **Fichier** : `artifice-sim.js` (`fumee`, `construireFumee`), `artifice-glsl.js` (`VS_FUM`, `FS_FUM`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-feu.js` (la fumée au-dessus du foyer, éclairée par les flammes), `s-foudre.js` (nuages éclairés de l'intérieur), `s-sable3d.js` (poussière). La version de l'archive (bruit calculé par pixel) est plus chère.

### 5. Reflets d'un plan d'eau autour de la ligne d'eau de la profondeur des sources
- **Ce qu'elle fait** : pour des sources lumineuses à une distance connue (les barges), le miroir exact autour de la projection de la ligne d'eau à cette distance (pas autour de l'horizon) ; ciel et paysage autour de la rive ; ondes en perspective, allongement vertical en quatre lectures, Fresnel, colonnes de scintillement de chaque lumière sur les crêtes, colonnes des fenêtres et de la lune ; reflets des objets proches (jetée) cuits avec le décor.
- **Coût** : une quinzaine de lectures par pixel d'eau.
- **Fichier** : `artifice-glsl.js` (branche `nat == 6.` de `FS_COMPO`, `jetee` dans `FS_DECOR`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : une machine de feu d'artifice ; `s-lucioles.js` (un étang) ; `s-foudre.js` (orage sur la mer). **Fascinations a mieux** pour le reflet du ciel : `s-ciel.js` (le lac) reflète par le rayon réfléchi, avec Fresnel diélectrique et un chemin de lumière de Beckmann ; la méthode d'ici ne vaut que pour des lumières mobiles à une profondeur connue, quand on n'a pas de scène 3D à re-rendre.

### 6. Décor cuit à deux sorties, projeté par la caméra des feux
- **Ce qu'elle fait** : une passe à deux sorties, une fois par taille d'écran : couleur sous la lune + occultation ; normale + émission + nature. Couches placées à leur vraie distance (montagnes, collines boisées, rive et village aux fenêtres allumées, barges, remparts à tours et donjon, prairie, foule, roseaux, jetée trouvée par rayons) ; à la composition, éclairage enveloppant par les lumières, à contre-jour pour ce qui est devant les feux.
- **Coût** : la cuisson seule est chère (boucles par pixel), une fois ; à chaque image, deux lectures.
- **Fichier** : `artifice-glsl.js` (`FS_DECOR`), `artifice-moteur.js` (`cuireDecor`). **Licence** : écrite pour Voyages ; lieux d'après les archives (sans licence, redessinés sans photographie).
- **Où la réutiliser** : `briques/feu` (son décor peint au canevas pourrait cuire ainsi sa normale) ; toute machine à décor fixe éclairé par des lumières mobiles (`s-lucioles.js`, `s-foudre.js`).

### 7. « Devant » sans tampon de profondeur
- **Ce qu'elle fait** : le signe de la largeur d'un segment dit s'il est devant le décor proche ; le nuanceur l'accumule dans l'alpha des tampons de lumière (effacé avec eux) ; à la composition, le décor proche ne cache que la lumière qui n'est pas « devant ». Les pièces posées sur les remparts passent devant le mur, les bombes restent derrière.
- **Coût** : nul (un canal déjà présent).
- **Fichier** : `artifice-glsl.js` (`VS_SEG`, `FS_SEG`, `FS_SOMME`, `occ` dans `FS_COMPO`), `artifice-sim.js` (`zDevant`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute machine qui dessine de la lumière additive devant et derrière un même décor 2D (`s-lucioles.js`, `briques/feu` : étincelles devant ou derrière le manteau).

### 8. Spectacle sans fin en tableaux tirés
- **Ce qu'elle fait** : ouverture, cinq tableaux tirés parmi sept (jamais le même ordre deux fois de suite), deux respirations, un final en quatre vagues, un silence ; positions en fraction de la largeur visible, altitudes en mètres (montées en portrait).
- **Fichier** : `artifice-spectacle.js`. **Licence** : écrite pour Voyages ; rythme d'après les partitions des archives.
- **Où la réutiliser** : le mode démonstration de toute machine (`s-cymatiques.js`, `s-harpe.js` : une partition qui se renouvelle) ; à rapprocher de l'enveloppe d'ambiance de `briques/lave` (brique 11).

### 9. Son à la vraie distance
- **Ce qu'elle fait** : chaque bruit part avec l'éclair et arrive après d / 343 m/s (≈ 1,1 s à 380 m), affaibli et assourdi selon la distance, placé à gauche ou à droite ; réverbération par convolution d'une réponse fabriquée par lieu (retour de la rive et des montagnes, échos des murs) ; crépitement fabriqué une fois ; compresseur ; il s'allume au premier geste.
- **Fichier** : `artifice-son.js`. **Licence** : écrite pour Voyages ; architecture d'après une archive (réécrite), bruit rose de Kellet comme `bruits.js`.
- **Où la réutiliser** : `s-foudre.js` (le tonnerre à 3 s par kilomètre : c'est le même calcul), `s-feu.js` (crépitements). **Fascinations a mieux** pour les nappes de bruit (`bruits.js`, `fk-son.js`) ; prendre ici le délai, l'absorption et la réponse par lieu.

### 10. Couleurs des sels avec continuum
- **Ce qu'elle fait** : l'extension de la brique 3 du lot 2 : baryum (BaCl), cuivre (CuCl, le bleu), calcium (CaCl/CaOH), potassium, mélanges (violet, pourpre, turquoise, citron), plus une part de continuum de corps noir vers 3 000 K (une vraie étoile n'est jamais une raie pure), ramenés dans la gamme par OkLab.
- **Fichier** : `artifice-couleurs.js`. **Licence** : écrite pour Voyages ; données de manuel.
- **Où la réutiliser** : comme au lot 2 — **avec la chaîne de `FKR`, meilleure** (`FKR.couleur.melange`) ; n'en prendre que les listes de bandes à ajouter à `MELANGES` (BaCl, CuCl, CaCl/CaOH) pour `s-feu.js` (tests de flamme).

### Ce que Fascinations a déjà en mieux (ne pas importer)
- **La chaîne de tirage** (`FKR.cabine` : halo, courbe filmique, saturation OkLab, vignetage, grain) et ses **lueurs** (`lot().trainee`, `segment`) : le même principe que les segments doux d'ici, en plus complet ; une machine de feu d'artifice dans Fascinations devrait déposer ses segments dans `FKR.cabine` et sa persistance dans `phosphore()` corrigé (brique 1).
- **Les couleurs spectrales** (`FKR.couleur`) : table CIE et gamme OkLab plus justes que l'ajustement analytique d'ici.
- **Le reflet du ciel dans un lac** (`s-ciel.js`) : voir la brique 5.
- **Le régulateur et le repli** (`shell.js`, `FKR.veille`) : la baisse « tôt, au plus trois fois » d'ici ne sert qu'à la page autonome.

## Lot 4 bis — feux d'artifice : modèle de pièce, magasin, bac à sable, photo re-éclairée (`briques/artifice/`)

Ce lot ajoute au feu d'artifice du lot 4 des briques qui valent bien au-delà de lui : un **bac à sable générique**, un **graphe d'allumage avec propagation physique**, le **re-éclairage d'une photo par des masques**, un **modèle de pièces piloté par les données**. Coûts mesurés comme aux lots précédents (SwiftShader), détail dans `briques/artifice/NOTES.md`.

### 1. Le bac à sable générique : poser, arranger, relier, allumer
- **Ce qu'elle fait** : une scène d'objets posés sur un sol, sans rien savoir de ce qu'ils sont : poser au doigt ou à la souris, choisir (toucher, lasso), déplacer, pivoter à deux doigts, incliner par une poignée, dupliquer, supprimer, empiler en tas, ranger selon une forme (ligne, arc, cercle, grille, V, cœur, tracé libre), tracer des liens (mèches), numéroter un ordre ; annuler et refaire (instantanés JSON), remettre l'état d'avant la mise à feu, sauvegarde locale et sauvegardes nommées, export JSON. L'hôte fournit `projeter`, `versSol`, `gabarit` et `declencher` ; le module dessine son interface sur un calque 2D.
- **Coût** : négligeable (quelques dizaines d'objets ; la physique fait des sous-pas de 1/120 s et teste les paires).
- **Fichier** : `briques/artifice/bac-a-sable.js` (`BAC_A_SABLE.creer`), interface documentée dans `NOTES.md` ; exemple d'hôte : `artifice-bac.js`. **Licence** : écrite pour Voyages ; l'idée du « coffret » (pièces posées, numérotées, tas parcouru au toucher) vient d'une archive arena.ai (sans licence, refaite).
- **Où la réutiliser** : partout où l'on dispose des choses sur un plan avant de lancer une expérience : `briques/feu` (poser les bûches, et la propagation du feu de l'une à l'autre), `briques/sable` (poser des obstacles, des sources), `s-fourmis.js` (nourriture et obstacles), `s-abeilles.js` (fleurs et sources), `s-eau.js` et `s-cymatiques.js` (sources et obstacles), `s-pendules.js` (pendules posés et reliés), `s-vie.js` (poser des motifs, les ranger en ligne ou en cercle), `s-feu.js` (bûches). **Fascinations n'a rien de comparable** : chaque machine gère ses propres gestes, sans sélection, sans formes ni annulation.

### 2. Graphe d'allumage et propagation physique (chaleur, souffle, bascule)
- **Ce qu'elle fait** : un objet allumé part après son retard ; les liens brûlent à une vitesse donnée et allument leur bout ; une **grille de chaleur au sol** (cases de 0,5 m) reçoit l'énergie des particules qui passent près du sol ou y tombent, et s'éteint en 0,2 s : chaque objet prêt prend feu avec une probabilité `1 − exp(−énergie × exposition × dt × k)` ; une **explosion** pousse les voisins (impulsion en E / (d² + ε) divisée par la masse), les soulève, les fait basculer, les fait tomber de leur support, et peut les allumer ; un tir fait **reculer** sa pièce. Un tas part entièrement de proche en proche (12 sur 12 en ≈ 9 s), une ligne serrée s'allume pièce après pièce, une pièce renversée tire de travers.
- **Coût** : une addition par particule près du sol (la grille), quelques lectures de grille par objet et par image.
- **Fichier** : `bac-a-sable.js` (`maj`, `evenement`, `physique`), `artifice-sim.js` (`activerGrille`, `chaleurEn`), `artifice-pieces.js` (le `rapport` des évènements). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `s-feu.js` et `briques/feu` (un feu qui gagne de bûche en bûche), `s-foudre.js` (un impact qui allume l'herbe), une machine de dominos ou de réactions en chaîne ; la grille de chaleur, pour toute particule qui doit « toucher » un objet sans test par paire.

### 3. Une photo re-éclairée par des lumières mobiles (masques, profondeur déduite, occlusion au dépôt)
- **Ce qu'elle fait** : une photo devient un décor vivant : des **masques tirés de l'image** (ciel relié au bord haut, eau, premier plan, objets ; étoiles effacées) disent où sont les choses ; une **passe cuite par cadrage** écrit la visibilité des sources lointaines et proches ; **la lumière est multipliée par cette visibilité** quand les tampons de persistance sont sommés (la tête des étoiles dès son dépôt) (un feu passe derrière les arbres, son halo ne déborde pas sur eux, et son reflet est caché par le reflet des arbres) ; une **profondeur grossière** par nature de pixel et une normale par nature suffisent à éclairer la scène en vrai 3D, en quart de définition, appliqué à un **albédo estimé** (la couleur sans le bleu de la lune) ; l'eau de la photo ondule et reflète les sources autour de leur ligne d'eau ; la flamme d'une lanterne vacille.
- **Coût** : la cuisson une fois par cadrage ; une passe d'éclairage en quart de définition (8 lumières) ; à la composition, une quinzaine de lectures par pixel d'eau. 6,4 i/s au calme à 1280 × 800, 20,4 à 390 × 844 (SwiftShader), comme les décors procéduraux du lot 4.
- **Fichier** : `artifice-glsl.js` (`FS_CUIRE`, `FS_LUMI`, `FS_COMPO`, `FS_SEG`), `artifice-moteur.js` (`cadrerPhoto`, `placement`), le script des masques hors du dépôt (décrit dans `NOTES.md`). **Licence** : écrite pour Voyages ; photo générée par IA (arena.ai, voir `CREDITS.md`).
- **Où la réutiliser** : toute machine qui pose des lumières mobiles sur une image : `s-lucioles.js` (des lucioles devant une prairie photographiée), `s-foudre.js` (un orage sur un paysage), `s-ciel.js` (aurores au-dessus d'une photo), `s-abysses.js` (une lueur qui éclaire un fond photographié). **Fascinations a mieux** pour un ciel et un lac entièrement calculés (`s-ciel.js`) ; cette brique vaut quand on veut garder une image réelle (ou générée) et la faire réagir.

### 4. Cadrer une photo en portrait et en paysage, et prolonger son ciel
- **Ce qu'elle fait** : remplir toute la largeur, poser l'horizon à une fraction voulue de la hauteur, descendre jusqu'en bas sans couper ce qui compte, choisir en portrait une fenêtre centrée sur une zone repérée ; au-dessus de la photo, prolonger son ciel (couleur de la rangée du haut, foncée vers le zénith) ; une caméra perspective déduite de la photo (focale, hauteur de l'œil d'après des objets de taille connue) pour que des objets 3D s'y posent juste.
- **Fichier** : `artifice-moteur.js` (`cadrerPhoto`, `calculerVue`), `artifice-glsl.js` (`cielHaut`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute page Voyages ou machine qui affiche une photo de paysage sur un écran de proportions quelconques.

### 5. Un modèle de pièce piloté par les données
- **Ce qu'elle fait** : une pièce d'artifice est une description JSON (type de tir, calibre, hauteur, mèche, couches d'étoiles et d'effets, couleurs et changements, éventail, jet, corps) ; un interprète unique la fait tirer, en lisant à chaque coup la pose vivante de la pièce ; les durées et l'instant du premier éclat en découlent. Le magasin (127 pièces), le spectacle, le bac à sable et le futur compositeur partagent ces données.
- **Fichier** : `artifice-pieces.js`, `artifice-magasin.js` ; schéma dans `NOTES.md`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : une machine de feu d'artifice dans Fascinations (avec `FKR.cabine` pour le rendu, voir le lot 4) ; tout catalogue d'effets de particules réglables (`s-feu.js` : des sels et des bûches décrits en données).

### 6. Des vignettes rendues par un second moteur, pas à pas
- **Ce qu'elle fait** : un petit moteur hors écran (160 × 160, sans son) tire l'effet, avance la simulation sans dessiner jusqu'à une seconde avant l'instant voulu, dessine les dernières images (la persistance en a besoin), et copie le résultat dans la carte ; une à la fois, à la demande, gardée par réglage ; le même moteur anime l'aperçu de la fiche.
- **Fichier** : `artifice-page.js` (`V`), `artifice-moteur.js` (`manuel`, `pas`, `avancer`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : le sélecteur de machines de Fascinations (des vignettes rendues par la machine elle-même plutôt que des images figées) ; tout catalogue d'états ou de motifs (`s-vie.js`, `s-rd.js`, `s-cristal.js`).

### Ce que Fascinations a déjà en mieux (ne pas importer)
- Comme au lot 4 : la chaîne de tirage `FKR.cabine`, les couleurs `FKR.couleur`, le régulateur de `shell.js`. Le bac à sable, la propagation et la photo re-éclairée n'y ont pas d'équivalent.


## Lot 4 bis, phase B — le compositeur de spectacles (`briques/artifice/`)

La phase B ajoute un **compositeur générique** (une frise du temps qui ne sait rien de ce qu'elle déclenche) et sa liaison aux feux, et retouche le décor du bac à sable. Détail, interface et mesures : `briques/artifice/NOTES.md`, « Lot 4 bis, phase B ». Coûts mesurés comme aux lots précédents (SwiftShader).

### 1. Le compositeur générique : une frise du temps à plusieurs pistes, au doigt d'abord
- **Ce qu'elle fait** : des « éléments » (des données de l'hôte) posés à des instants sur des pistes ; tête de lecture, lecture, pause, zone jouée une fois ou en boucle ; zoom et défilement au pincement (et à la molette), inertie ; aimant sur une grille de temps ou de **temps musicaux** (tempo, mesure, « taper le tempo », métronome), sur la tête, les marqueurs, les sections et les autres éléments ; sélection au toucher, au rectangle (appui long, mode « plusieurs » ou souris), par piste ; déplacer en bloc (dans le temps, et en hauteur dans la piste : une position latérale de l'hôte), copier, coller, dupliquer, **étirer un groupe** par une poignée, **motifs répétés** (salve de N éléments espacés, gauche → droite, droite → gauche, symétrique depuis le centre ou les bords, au hasard) ; sections nommées par genre (ouverture, tableau, respiration, final) qu'on déplace avec leur contenu, marqueurs ; annuler et refaire ; sauvegarde locale, sauvegardes nommées, export et import d'un fichier JSON, texte à copier ; musique tirée d'un fichier de l'appareil (forme d'onde, aucune requête réseau). L'hôte fournit la durée et le **temps fort** de chaque élément, sait le jouer, le dessiner en vignette, et fait avancer l'horloge.
- **Coût** : négligeable pour la logique ; le dessin de la frise (canevas 2D, seulement quand quelque chose change, 30 fois par seconde en lecture) prend 1,4 à 1,5 ms pour une minute d'un final et 2,3 à 3,6 ms pour un programme entier de 183 éléments (mesuré, Chromium sans tête).
- **Fichier** : `briques/artifice/compositeur.js` (`COMPOSITEUR.creer`), interface et format dans `NOTES.md` (B1) ; exemple d'hôte : `artifice-compo.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : partout où l'on veut **écrire une suite d'évènements dans le temps** plutôt que les déclencher à la main : `briques/feu` (un feu qu'on alimente selon un programme : bûches, sels, souffle), `briques/lave` (une « ambiance » de Psyché écrite à l'avance, les serpentins de la nappe en rythme), `briques/sable` (l'Archipel : quels plateaux basculent, quand ; des vagues de vent sur les dunes), et le son de chaque brique (caler ses évènements sur une musique) ; dans Fascinations, un **mode spectacle ou visite guidée** de n'importe quelle machine (une suite de réglages et de gestes rejouée), `s-galaxie.js` (lancer les collisions à des instants choisis), `s-vie.js` et `s-rd.js` (semer des motifs en rythme), `s-cymatiques.js` et `s-harpe.js` (une partition de fréquences). **Fascinations n'a rien de comparable** : aucune frise, aucune séquence enregistrée (vérifié sur `app-unique`) ; ses scénarios (`s-galaxie.js`) sont des réglages de départ, pas des programmes dans le temps.

### 2. Caler un temps fort plutôt qu'un départ (l'hôte connaît la latence de l'évènement)
- **Ce qu'elle fait** : un élément peut être ancré à son **début** ou à son **temps fort** (ici l'éclat, que l'hôte calcule avec le vrai temps de vol de la pièce dans la vue actuelle) ; il part alors d'autant plus tôt, et changer d'ancre ne le déplace pas. Si la vue change (rotation de l'écran : les bombes montent plus haut en portrait), les départs se recalent, les éclats restent à leur instant. Mesuré : 154 éclats d'un spectacle de 4 min à 3 ms en moyenne de l'instant voulu, et 59 d'un second de 2 min 40 à 2 à 3 ms (85 ms au pire : une salve dont chaque coup varie de ±5 %).
- **Fichier** : `compositeur.js` (`ancre`, `debut`, `repere`), `artifice-compo.js` (`g`), `artifice-pieces.js` (`premierEffet`, `hEff`, `volFusee`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : tout évènement dont l'effet arrive après la commande et qu'on veut synchroniser sur une musique ou un autre évènement : une chute (`s-pendules.js`, `s-sable.js`), une onde qui doit atteindre un point (`s-eau.js`, `s-cymatiques.js`), un éclair et son tonnerre (`s-foudre.js`).

### 3. Une horloge tenue par la simulation, des départs placés dans le pas
- **Ce qu'elle fait** : le compositeur n'a pas d'horloge à lui : l'hôte l'appelle à chaque pas **avant** d'avancer son monde, et chaque élément part avec un **retard inférieur au pas** que la simulation range à son sous-pas (1/50 s). Le programme est donc exact quelle que soit la cadence d'affichage (vérifié en avançant pas à pas et en temps réel à 5 et 12 i/s) ; sur un appareil lent, il ralentit au lieu de sauter des pièces.
- **Fichier** : `compositeur.js` (`maj`, `tirerJusque`), `artifice-sim.js` (`plusTard`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute machine pilotée par une suite d'évènements (brique 1) dont la simulation fait des sous-pas : `briques/lave` et `briques/sable` (workers : le retard part avec la commande).

### 4. Revenir en arrière dans une simulation qu'on ne sait pas rembobiner
- **Ce qu'elle fait** : quand la tête de lecture saute, la scène est vidée, les éléments partis dans les dernières secondes sont rejoués **sans bruit** en avançant la simulation sans dessiner, et ceux qui durent (fontaines, cascades, bengales) partis plus tôt sont rallumés pour le temps qui leur reste. On voit donc, en sautant au milieu d'un final, le ciel tel qu'il serait.
- **Coût** : la simulation des 8 dernières secondes, sans rendu : 13 à 171 ms mesurés (SwiftShader, jusqu'à 19 000 étoiles reconstruites au plus fort d'un final).
- **Fichier** : `artifice-compo.js` (`reconstruire`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute frise sur une simulation sans état sérialisable (particules, fluides) ; un « revenir 10 s en arrière » dans `s-feu.js` ou `s-galaxie.js`.

### 5. Une musique de l'appareil, calée sur l'image ou sur le bruit
- **Ce qu'elle fait** : un fichier audio choisi par l'utilisateur est décodé sur place (`decodeAudioData`, rien n'est envoyé), dessiné en forme d'onde sur la frise et joué avec la tête de lecture ; on choisit de caler la musique sur ce qu'on **voit** (les éclats sur le temps) ou sur ce qu'on **entend** (la musique retardée du trajet du son des détonations, ≈ 1,7 s à 580 m) ; décalage et volume réglables.
- **Fichier** : `compositeur.js` (`chargerMusique`, `decalMusique`, `musiqueJouer`). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : toute machine qui danse sur une musique (`s-cymatiques.js`, `s-harpe.js`, `s-lucioles.js`), et le son des briques qui ont un retard de propagation (`briques/feu` : le crépitement ; `s-foudre.js` : le tonnerre).

### 6. Garnir un décor calculé avec des morceaux d'une photo (la rive d'en face, un objet découpé par son masque)
- **Ce qu'elle fait** : la berge du bac à sable est calculée (sable, vague, écume), mais la **rive d'en face** est la forêt de la photo de l'étang, découpée par le masque de son ciel, ramenée à une distance choisie et répétée en miroir au-delà d'une largeur ; l'étang la reflète. Une **barque de la photo**, découpée par son masque (petits trous bouchés par un maximum 3 × 3), est posée sur la berge comme un panneau. Le bac à sable et le spectacle ont ainsi le même paysage.
- **Coût** : trois à quatre lectures de texture par pixel de rive ou de reflet ; neuf pour la barque, dans son seul rectangle.
- **Fichier** : `artifice-glsl.js` (`riveEnFace`, `cielPlage`, `barquePlage`, mode 1 de `FS_COMPO`). **Licence** : écrite pour Voyages ; photo générée par IA (arena.ai, voir `CREDITS.md`).
- **Où la réutiliser** : partout où un décor procédural a un lointain trop pauvre et où une photo du même lieu existe : `briques/sable` (une ligne d'horizon photographiée derrière le désert calculé), `s-ciel.js` (une silhouette de paysage réelle sous un ciel calculé). **Fascinations a mieux** pour un lointain entièrement procédural et cohérent (`s-ciel.js`) ; la brique vaut pour raccorder une scène calculée à une photo.

### 7. La lumière reçue par la fumée : pleine dans la gerbe, au carré de la distance au-delà
- **Ce qu'elle fait** : une bouffée reçoit toute la lumière d'une source dans un rayon de ≈ 30 m (sa propre gerbe), puis selon le carré de la distance ; une source au sol n'éclaire que sa fumée proche ; la fumée chaude née au ras de l'eau monte en panache. C'est ce qui a fait disparaître les « halos » orangés au pied des arbres (des nuages de fumée des barges, éclairés à 500 m par les éclats).
- **Fichier** : `artifice-sim.js` (`construireFumee`, `fumee`, avancée de la fumée). **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `briques/feu` et `s-feu.js` (fumée éclairée par les flammes), tout nuage de particules éclairé par des sources ponctuelles.

### Ce que Fascinations a déjà en mieux (ne pas importer)
- Rien pour la frise du temps. Pour le rendu, comme aux lots précédents : `FKR.cabine`, `FKR.couleur`, le régulateur de `shell.js`.

## Lot 5 — Nimbus, le ciel et la foudre (`briques/nimbus/`)

Le module reçu était déjà une fusion (un ciel en volume et un théâtre de la foudre) ; le lot l'a unifié et a mis tous ses éléments à la même lumière. Fascinations a `s-ciel.js` (optique atmosphérique calculée : Rayleigh et Mie, arc d'Airy, halos par lancer de rayons) et `s-foudre.js` (claquage diélectrique, arcs en retour, farfadets, 3 s par km) : **plus justes** sur ces points ; Nimbus apporte surtout les **nuages**, les **lieux et le temps réels** et la **lumière commune**. Coûts mesurés comme aux lots précédents (SwiftShader), voir `briques/nimbus/NOTES.md`.

### 1. LUMIERE : le même éclat pour tout ce qui brille, sans réécrire le dessin
- **Ce qu'elle fait** : un contexte 2D « double » aiguille chaque tracé d'un code de dessin existant : mode `lighter` → calque d'émission, sinon → calque de matière (silhouettes, objets) ; l'émission devient une lumière ×6, gardée dans deux persistances (0,085 s et 0,5 s), passée dans le halo en pyramide (13 lectures, Karis, tente, 6 paliers) ; les paliers larges servent de **lumière portée** (ils éclairent une photo de décor et ses objets, ou la mer et le sol sous l'horizon) ; **reflets** sur l'eau autour de la ligne d'horizon (rides, étirement, Fresnel) ; tirage par la courbe du ciel (AgX de jour, épaule neutre de nuit). Deux sorties : un calque posé en « screen » sur une autre image (le noir ne change rien), ou une image opaque (photo éclairée).
- **Coût** : un envoi de texture du calque d'émission (≈ 0,36 Mpx) par image, 2 passes de persistance, 12 passes de pyramide, une composition plein écran ; rien quand rien n'émet (le calque se cache).
- **Fichier** : `briques/nimbus/nimbus-lumiere.js` (`LUMIERE.creer`, `LUMIERE.doubleContexte`). **Licence** : écrite pour Voyages ; AgX d'après three.js (MIT).
- **Où la réutiliser** : toute brique dont les lueurs sont dessinées au canevas 2D : les créations de la foudre (fait), `briques/artifice` (le magasin et le bac à sable dessinent des vignettes 2D), `briques/feu` (son repli 2D), et dans Fascinations les machines encore en 2D (`s-lucioles.js`, le repli de `s-foudre.js`). **Fascinations a mieux** pour une machine WebGL : `FKR.cabine` (même halo, même persistance) ; LUMIERE ne vaut que pour garder un dessin 2D existant.

### 2. Une photo éclairée par ses propres éclats
- **Ce qu'elle fait** : la photo du décor est décodée en linéaire et multipliée par (ambiance + lumière portée) ; la lumière portée, c'est le halo très large de l'émission : un éclair près d'un objet éclaire le décor autour, sans liste de lumières ; hors du cadre de la photo (portrait), la photo se prolonge floue (niveau de mipmap 5) et assombrie au lieu de bandes noires.
- **Fichier** : `nimbus-lumiere.js` (nuanceur `photo`), `nimbus-foudre.js`. **Licence** : écrite pour Voyages.
- **Où la réutiliser** : `briques/artifice` (la photo de l'étang : aujourd'hui ré-éclairée par des lumières explicites, plus juste mais plus chère) ; tout décor photographique d'une prochaine brique.

### 3. L'éclair complet, avec sa distance
- **Ce qu'elle fait** : traceur (30 ms), arc en retour, 0 à 4 arcs subséquents sur le même canal (40 à 120 ms d'écart), branches qui s'éteignent avant le canal, perles du canal qui refroidit ; éclair au sol exactement sous le doigt, éclair dans le nuage si l'on touche le ciel, super-éclair chargé au doigt maintenu ; couleur par les raies de l'azote ionisé et de l'hydrogène ; distance d'après l'angle sous l'horizon ; tonnerre à `d / 343 m/s`, claquement sous 2,5 km, roulement en morceaux, grondement, amplitude en `1 / (1 + d / 2,2)`, écho par lieu (convolution) ; carnet d'orage (distance, compte à rebours) ; farfadets au-dessus d'un orage à 250 km.
- **Fichier** : `nimbus-scene.js` (`stageFX`, `SPECTRE`). **Licence** : écrite pour Voyages, d'après le module reçu.
- **Où la réutiliser** : `briques/artifice` (son « à la vraie distance » : même calcul, ajouter l'écho par lieu) ; dans Fascinations, `s-foudre.js` a déjà le DBM et les 3 s par km : lui prendre seulement l'**écho par lieu**, la **couleur par raies** (avec `FKR.couleur`) et le **carnet d'orage** ; `s-ciel.js` pourrait recevoir les farfadets au-dessus d'un orage lointain.

### 4. Un ciel au vrai lieu et à la vraie heure (SunCalc 2.1.4)
- **Ce qu'elle fait** : positions apparentes du Soleil et de la Lune (réfraction et parallaxe comprises), phase, levers et couchers du jour civil du lieu ; un adaptateur garde l'interface de SunCalc 1.9 (radians, azimut depuis le sud) pour un moteur écrit pour elle.
- **Fichier** : `suncalc.js` (BSD-2-Clause, avis dans `LICENCE-suncalc-BSD2.txt`), adaptateur en tête de `nimbus-ciel.js`.
- **Où la réutiliser** : `briques/artifice` (la Lune du spectacle) et `briques/sable` (le Soleil du désert) : fait en parallèle par un autre lot ; dans Fascinations, `s-ciel.js` (« le ciel d'aujourd'hui, ici »).

### 5. Nuages en volume et atlas de l'OMM (du module reçu)
- **Ce qu'elle fait** : les dix genres de nuages sur trois étages (espèces, variétés, particularités), treize hydrométéores, cumulus cuits en cartes de relief et d'éclairage, couches basses intégrées en volume (16 à 28 pas) et lissées d'une image à l'autre ; table de transmittance (Bruneton, Hillaire), aurores en rideaux, lac miroir, qualité adaptative à damier.
- **Fichier** : `nimbus-ciel.js`. **Licence** : code des duels (aucune licence établie, voir `CREDITS.md`), modifié ici.
- **Où la réutiliser** : `s-ciel.js` de Fascinations, qui n'a qu'une couche de nuages stylisés à 7 km : c'est le plus gros apport du lot à Fascinations. **À surveiller** : le lissage temporel des volumes ne tient que si le champ des nuages bouge peu d'une image à l'autre (une accélération du vent fait réapparaître la trame : voir `NOTES.md`, C2).

### Ce que Fascinations a déjà en mieux (ne pas importer)
- L'optique de `s-ciel.js` (Airy, halos par lancer de rayons, diffusion calculée) et la foudre de `s-foudre.js` (claquage diélectrique) sont plus justes que les phénomènes interprétés de Nimbus.
- `FKR.cabine` et `FKR.couleur` pour une machine WebGL (LUMIERE n'est qu'un pont pour du dessin 2D).

### Lot 5, apports de Nimbus aux autres briques
- **SunCalc 2.1.4** (V. Agafonkin, BSD-2-Clause, 10/11/2026) : Soleil et Lune réels à l'heure de l'appareil, lieu par défaut au centre de la France. Utilisé par `artifice` (Lune réelle : phase, bord éclairé, chemin de lune) et `sable` (lumière des Dunes à l'heure, Lune de l'Archipel). Copie sans modification, avis dans chaque brique. Pas dans `lave` ni `feu` (intérieurs).
- **Photo sans les commandes** (idée de Nimbus) : bouton juste avant « Réglages » et touche P dans `lave`, `feu`, `sable`, `artifice`.
- **Phase à deux lobes** (lightest/clouds, MIT, via Nimbus) : essayée sur la fumée d'artifice et la poussière du sable, non retenue (pas de gain visible à contre-jour).

### Lot 6, apports d'Astéria
- `nimbus`, `artifice`, `sable` : Astronomy Engine remplace SunCalc (une seule bibliothèque d'éphémérides, écart < 0,1° astre levé) ; planètes réelles à l'œil nu dans les ciels de nuit (points fixes, teinte et éclat d'après la magnitude) ; Lune aux vraies mers (carte Solar System Scope), libration et axe exacts.
- `nimbus` : deux scènes « La prochaine éclipse » (Soleil, Lune), recherchées par Astronomy Engine à l'ouverture depuis la date de l'appareil.

### Lot 7 (Résonance) et Abysses — nouvelles briques génériques (18/12/2026)
- `regie/` : régie en direct (`regie.js` : pads, fondus, A/B, groupes, noir général, Prise → programme du compositeur, clavier physique, Web MIDI) et `etats.js` (mélange d'états, six styles de transition, chorégraphies). Utilisée par Résonance, les feux d'artifice (espace Régie) et Abysses (Spectacle des songes).
- `son/` : `analyse-son.js` (tempo, temps, sections, retours, classes, hauteur, MFCC, en direct et hors ligne), `musiques.js` (12 musiques de l'appareil, clavier), `sortie.js` (égaliseur, compresseur, limiteur, réverbérations calculées dont « Sous la mer »), `nappe.js` (ambiance sous-marine).
- `pilotage/` : manettes au pouce (`manettes.js`) et caméra de suivi (`suivi.js`), d'après Abysses.
- `trouee/` : la trouée peinte (un tableau creusé en tunnel), avec banc et éditeur de profil, d'après Abysses.
- `artifice/compositeur.js` enrichi : vue liste « conduite », éléments `etat` à fondu, copie HTML avec programme ; `bac-a-sable.js` : miroir et palette.
- Modules : `resonance/` (Lumière + Sillage + lecteur, un seul module, Preact 11) ; `abysses/` (Traversée de 27 escales, Exploration, atlas de 47 fiches, lumière WebGL 2).

### Aquarêve — nouvelles briques génériques (18/12/2026)
- `aquarelle/` : simulation d'aquarelle en WebGL 2 (`aquarelle.js`, global `AQUARELLE`) : eau mobile, diffusion et Marangoni, granulation, douze pigments mélangés en Kubelka-Munk, trois papiers, outils sel, vaporisateur, gomme de réserve et éponge. Copie du moteur d'Aquarêve : toute correction est à reporter dans les deux.
- `inclinaison/` : inclinaison au capteur (`inclinaison.js`) avec calibrage, repli par disque au doigt et rotation selon l'orientation de l'écran ; pour le sable, la lave, Abysses. Capteur réel non essayé.
- Module : `aquareve/` (27 pages peintes en direct, Prisme avec régie et musique, « D'après le motif », « Mon tableau » sur le compositeur, peintre qui parle, ambiance rivière par la sortie commune).

### Arachnofolies (18/12/2026)
- Module `arachnofolies/` : 13 scènes (épeire, argiope, zygielle, uloboride, hyptiote, linyphie, agélène, théridion, atype, argyronète, bolas, Deinopis, songe d'Iris), chantier en 8 étapes, écoute des vibrations, harpe de rosée, atlas de 38 fiches relues, voyage par la régie, « Masquer les araignées ».
- Réutilisable : réseau de fils 3D en ressorts (`ar-physique.js`, XPBD-Verlet), générateur d'orbe paramétré par espèce (`ar-orbe.js`), soie plus fine que le pixel avec reflets selon l'orientation du fil (`ar-soie.js`), rosée réfractive en colliers de Plateau-Rayleigh (`ar-rosee.js`), cadrage photo par point d'intérêt (`ar-cadrage.js`).

## Le refuge vivant (`briques/refuge/`, 18/12/2026)
Simulateur de créatures à fourrure sans organes ni membres, en micro-société, pour enfants. Deux villages en 3D texturée vus en coupe (grès à niches, talus à terriers) et un coin intime (le Refuge).
- **Rendu** (`rf-rendu.js`, `rf-fourrure.js`, `rf-corps.js`) : three.js 0.187, AgX, lumière commune décor + créatures, fourrure en trois niveaux (mèches de près, coquilles instanciées, velours), 12 formes du corps, contacts, fusion N → 1 et mitose 1 → 1 + (N − 1), qualité automatique, vues Village / Dedans / Famille / Suivre / Bauge / Refuge.
- **Kit de décor générique** (`rf-kit-decor.js`) : matériaux triplanaires, maillage de creux par champs de distance avec coupe, peau dissoluble, bauge, réservoir de fruits, eau, graphe de déplacement, ciel et ambiances. Réutilisable pour tout décor à voir en coupe.
- **Décors** : `rf-decor-desert.js` (grès, 16 niches, Refuge), `rf-decor-foret.js` (13 terriers, ruisseau, verger).
- **Esprit et société** (`rf-esprit.js`, `rf-societe.js`, `rf-culture.js`, `rf-mouvement.js`) : besoins, relations typées, cycle de vie, voyous, spécialités, règles du village, festin de la bauge, fusion permanente, rites et découvertes transmis avec mutation, voyageurs. Population constante.
- **Langue et son** (`rf-langue.js`, `rf-voix.js`, `rf-son.js`) : langue de couinements, soupirs, ronrons et grognements, 42 mots, grammaire minimale, dérive cumulative par village ; voix à la taille ; ambiances ; branché sur `son/sortie.js`. Aucune traduction affichée.
- **Interface** (`index.html`, `rf-interface.js`, `rf-carnet.js`, `rf-etat.js`, `rf-outils.js`) : interface enfant à pictogrammes, carnet (chronique, arbre des fusions, coutumes en images, trouvailles), coin des grands, sauvegarde v4 avec migration.
- Assemblage : `node construire.mjs` (et `--images` pour régénérer `rf-images.js`).

## Le Mycélium (`briques/mycelium/`, 19/12/2026)
- `moteur/` : moteur de colonisation réutilisable (`window.MYC` : `creer`, `pas`, `dessiner`, `semer`, `nourrir`, `tracer`, `gratter`, `onde`, `regler`, `etat`, `redimensionner`, `photo`, `exporter`/`importer`, événements). Pointes simulées sur le processeur, accumulation persistante en flottant 16 bits + âge par pixel, courbe de couverture `cible(t)` (plein écran à `duree`), coût par image constant (mesuré de 1 à 20 min en rendu logiciel), bords en miroir, trois ambiances. Banc : `moteur/myc-banc.html`.
- Scènes 2D à interface commune `(env) → {frame, down, move, up, ui}` (ronds de sorcières, forêt souterraine, souche spaltée avec placages, rêverie et son spectacle de 13 min 30) ; `construire.mjs --brancher` produit l'autonome.
- Réutilisable : le moteur pour Cultures (moisissures), la boutique (mur moisi), toute expérience de croissance ; le décor de clairière et son spectacle.

## La Fourmilière (`briques/fourmiliere/`, 20/12/2026)
- Coquille et contenu : `index.html` + `fo.css` (chrome serif, médaillon, dock, tiroirs, feuilles, comme Arachnofolies, en tons de terre et d'ambre), `fo-interface.js` (accueil, dock Regarder / Outils / Expériences / Écouter / Fiche, légende vivante, journal du terrain, « Ma fourmi », réglages, voyage et régie par `../regie`, clavier, interface discrète), `fo-scenes.js` (neuf lieux en données : trois grands terrains, six biotopes, parcours du voyage de 25 min), `fo-experiences.js` (19 expériences guidées au-dessus de l'API du moteur), `fo-fiches.js` (atlas de 17 fiches avec planches composées par le code : sols photographiés, objets détourés, fourmis dessinées), `fo-son.js` (ambiance et « écoute amplifiée » par `../son/sortie.js`), `fo-images.js` (généré), `fo-bouchon.js` (moteur provisoire, retiré de l'autonome dès que le vrai moteur est complet).
- `construire.mjs` : `node construire.mjs --images <dossier des PNG>` convertit (sols, coupes, décors, gravure) et détoure (planches), puis écrit `fo-images.js` ; `node construire.mjs` produit `fourmiliere-autonome.html` (syntaxe, déclarations en double, accès réseau, noms interdits vérifiés).
- `voyages/outils/detourer.py` (réutilisable) : planche d'objets sur fond uni + grille connue, atlas transparent WebP et boîtes serrées ; `images/fo-planches.json` donne les noms et la taille réelle de chacun des 240 objets.
- Contrat avec le moteur : en tête de `fo-outils.js` (`FOU.creer`, `inst.vue/camera/outil/regler/monde…`). Réutilisable : le détourage de planches (toute brique à objets isolés), l'atlas à planches composées, la visite guidée en étapes (`FOU.experiences`).

## Plan croisé — briques communes et adoptions (20/12/2026)
Plan : `PLAN-CROISE.md`. Chaque brique a son `NOTES.md` (API, exemple, adoptants) et une page de démonstration.
- **`socle/`** : garde de contexte WebGL (`SOCLE.gardeGL`), veille (Wake Lock, plein écran, interface qui s'efface, pause onglet caché), retour (`window.voyagesBack`), export (`SOCLE.exporter` : pont Android `VoyagesAndroid`, partage, téléchargement), polices Voyages Serif (Gelasio) et Voyages Sans (Atkinson Hyperlegible). Adopté par les 17 modules.
- **Techniques** : `gl/` (socle WebGL d'après la Fourmilière), `tirage/` (halo en pyramide, AgX de Nimbus, épaule d'Abysses, ACES ; essai A/B), `qualite/` (juge qui baisse et remonte), `ciel/` (ciel de Nimbus, Lune réelle, éphémérides uniques), `capteurs/` (micro, inclinaison, mouvement, pression, MIDI), `ondes/` (eau peu profonde sur GPU, côte qui se mouille, batteur, tsunami), `goutte/` (rosée d'Arachnofolies, vitre de pluie), `travailleur/` (simulation en travailleur, doigt filtré One Euro ; plan d'adoption lave, sable dans son NOTES).
- **Expérience** : `ecrin/` (coquille d'interface, trois peaux, cadre peint accepté), `atlas/` (fiches illustrées ; `atlas-feuille` pour une `<dialog>`), `coffre/` (sauvegarde, export/import, mes créations), `voyage/` (barre de voyage ; `media.js` pour la Media Session), `compositeur/` et `bac/` (copies génériques d'Artifice, + `bac-surface.js`), `insectes/` (fourmis cuites de la Fourmilière, araignées d'Arachnofolies, insectes des planches), `flamme/` (moteur du Feu, teinte des sels), `fumee/` (fumée d'Artifice), `coupe-de-sol/` (coupe de la Fourmilière, réextraite au 10414b7), `capture/` (vidéo d'un canvas). `aquarelle/` passe en 1.1 avec Aquarêve pour premier consommateur (rendu identique au pixel).
- **Adoptions réalisées** : insectes → Arachnofolies (proies) ; flamme → Laboratoire (bec Bunsen ; la fumée d'origine est gardée, moitié moins dense, la brique fumée y reste désactivée car moins belle) ; atlas → Microcosmes, Cultures, Laboratoire ; son/sortie → lave, feu, Astéria, Mycélium, Hérisson ; voyage/media → Arachnofolies, Astéria ; planches de la Fourmilière → forêt du Refuge ; relief de Sable → sol de la Fourmilière ; contre-jour de l'araignée → fourmi.
- **Dette** : les `src/` des briques sont des copies ; à l'adoption, supprimer la copie du module et pointer vers la source unique. `regie/regie.js` garde deux textes à 11 px.

## Ruche (`briques/ruche/`, 21/12/2026)
Clicker narratif de 2 à 3 h, écran unique sans défilement. Moteur, récit et vues séparés : `ru-recit.js` (données et textes, contrat dans `CONTRAT.md`), `ru-moteur.js` (état, économie à pas fixe, interpréteur de conditions et d'effets, sauvegarde par `coffre`, printemps suivant), `ru-vols.js` (vols et danses des abeilles), `ru-scene.js` (paysage en aquarelle vivante par la brique `aquarelle`, origamis, soleil du jeu par `ciel`), `ru-sprites.js` (atlas détourés), `ru-son.js` (par `son/sortie.js`), `ru-interface.js`, `ru-dieu.js` (god mode isolé, un seul bloc balisé), `ru-simu.mjs` (simulation sans tête), `construire.mjs` (`ruche-autonome.html`, `--images <dossier>`, `--sans-dieu`).
- **Briques employées** : `aquarelle` (telle quelle), `ciel` (`CIEL_REEL` : azimut et hauteur du soleil à la date et à l'heure du jeu, latitude du centre de la France), `coffre`, `socle` (retour, exporter, polices), `son/sortie`, `qualite` (grille de l'aquarelle), `outils/detourer.py`.
- **À reprendre ailleurs** (apports de Ruche) : l'interpréteur de conditions et d'effets en données (futur module narratif `recit`), les sprites en deux pièces corps + ailes et les danses (futur `vols` : lucioles, murmurations, Fourmilière), le pliage animé par planche de séquence (futur `origami`).
- Boutique : entrée de catalogue seulement (le registre des essais du comptoir ouvre Ruche) ; le décor de la serre n'est pas modifié.

## houle (21/12/2026)
- `briques/houle/` : noyau de houle générique en C compilé en WebAssembly (`houle.c`, `houle-wasm.js`), repli JS identique au bit (`houle-repli.js`, produit par wasm2js), pilote en travailleur (`houle.js`), fond marin commun (`houle-fond.js` : formes prêtes, pinceaux, éboulement, coupe 1D, export).
- 1D (bassin) : Green-Naghdi à dispersion améliorée, HLL, reconstruction d'Audusse ordre 2, estran, déferlement de Tissier ; batteurs (houle, spectre, groupe focalisé, solitaire, onde en N, impulsion, soulèvement). Banc `banc/banc-1d.mjs` 27/27 (onde solitaire, Airy, Green, Synolakis, Favre, familles de déferlement).
- 2D (plage) : eaux peu profondes ordre 2, houle JONSWAP étalée, suivi des crêtes (LAMES : H, h, pente, âge, peel, famille) ; pas de dispersion en 2D (à faire : Lannes et Marche 2015).
- `houle-recu.js` : accélère le solveur de la côte reçue (écart nul, pas 6× plus rapide).
- Utilisé par : `eau` (côte, plage, bassin). À réutiliser : mer de Nimbus, baie des feux d'artifice, futurs îles de la casserole, phare.

## Le Graveur à deux mains (`briques/graveur/`)
- **Matières d'atelier** (`gv-matieres.js`) : un seul nuanceur pour noyer verni (bois et vernis), laiton poli ou brossé (reflet étiré dans le sens du tour), acier, papier, plancher et mur ; la pièce cuite dans un cube de reflets, un soleil bas découpé par une fenêtre à petits bois. Reprise : `microcosmes` (laiton des appareils), `refuge`, `capteurs`, tout meuble ou instrument.
- **Pièces en volume** (`gv-machines.js`) : formes tournées et moulurées, dalles, roues à dents en développante, corps rigides placés par une matrice, ombres douces. `gv-camera.js` : vues nommées, main qui tourne autour, promenade lente.
- **Trait** (`gv-trait.js`, `gv-papier.js`) : encre sans perle ni couture (intégrale exacte du pinceau le long du segment), accumulation aux croisements, cinq rendus (ivoire, lumière sur noir, cuivre, aquarelle, gravure), SVG, photo haute définition par tuiles ; papiers calculés fibre par fibre. Reprise : `aquarelle`, `sable`, tout module qui trace.
- **Cuivre et presse** (`gv-cuivre.js`, `gv-presse.js`, `gv-cuivre-banc.js`) : sillons dont le reflet file dans les tailles (LEAN), encrage, essuyage au doigt, feuille et lange développables, feuille qu'on soulève. Reprise : monnaies, sceaux, reliure, estampes.
- **Œuvre recalculable** (`gv-noyau.js`, `gv-cinematique.js`) : une feuille gardée pèse moins d'un kilo-octet (hors vignette) parce que la trajectoire se recalcule de ses réglages.
- **Deux mains rejouées** (`gv-deux.js`, contrat § 9) : enregistrer deux commandes, boucler un passage, improviser avec l'autre ; vaut pour tout module à deux commandes.
- **Comparer à un réglage près** (`gv-comparer.js`) et **spectacle par le contrat des bancs** avec fondu enchaîné, sans noir entre les actes (`gv-bal.js`, sur la brique `voyage`).

## La Note qu'on peut ramasser (`briques/cymatique/`, 22/12/2026)
- **Une note commune à plusieurs expériences** (`cy-noyau.js`, `CONTRAT.md`) : composantes, transposition par octaves exactes dite à l'écran, retard par instrument, banc seul prêt à l'emploi (`CY.seul`). Reprise : tout module à plusieurs instruments pilotés ensemble.
- **Molette de note** (`cy-interface.js`) : échelle logarithmique avec courbe de réponse, crans doux aux résonances, élan. Reprise : lutherie, pendules, tout réglage continu à valeurs remarquables.
- **Rideau de feu et laiton poli** (`cy-flammes.js`) : flammes qui fondent entre voisines, métal qui ne montre que ce qu'il reflète, rendu détouré. Reprise : `feu`, `refuge`, appareils de laboratoire.
- **Empreinte qu'on soulève** (`cy-carnet.js`, brique `coffre`) : appui long, feuille qui s'envole vers un carnet, état serré (gzip), planche exportable qui rouvre l'expérience. Reprise : tous les modules à « garder ce que je vois ».
- **Salle commune** (`cy-salle.js`, `cy-concert.js`) : des instruments détourés posés sur une table peinte en 2D, lumière partagée, vague qui court de l'un à l'autre.
- **Écoute** (`cy-ecoute.js`) : micro, fichier ou sons de nature synthétisés, ramenés à quelques composantes suivies d'une image à l'autre.
- **Gestes rejoués** (`cy-console.js`) : événements de pointeur enregistrés en fractions de la scène et renvoyés au banc ; le spectacle s'en sert pour dessiner une plaque sous les yeux.
- **Plaques de forme libre** (`cy-plaque-modes.js`) : modes propres calculés pour un contour tracé au doigt. **Ondes de Faraday** (`cy-cuve-solveur.js`) et **verres à pied en cristal** (`cy-verre-rendu.js`) : reprises possibles dans `eau`, `goutte`, `kaleidoscope`.

## L'Aquarium des lois minuscules (`briques/lois/`, 22/12/2026)
- **Moteur Lenia sur carte graphique** (`lo-lenia.js`, `lo-verre.js`) : plusieurs canaux et plusieurs lois, anneaux pondérés, relecture et instantanés exacts ; matière « verre et gelée » tirée du champ. Reprise : créatures, matières vivantes.
- **Automates exacts au bit** (`lo-automate.js`, `lo-automate-gl.js`) : 32 cellules par texel en entiers, référence JavaScript jumelle, RLE (`lo-rle.js`). Reprise : tout jeu sur grille.
- **Traces et âge sans toucher au calcul** (`lo-matieres.js`) : la mémoire du dessin vit à part du moteur ; phosphorescence, verre, encre, broderie, microscope.
- **Banc des deux destins** (`lo-destins.js`) : un monde et sa copie, une seule différence, l'écart calculé et montré en lueur. Reprise : tout module déterministe (« et si ? »).
- **Le couvercle** (`lo-interface.js`) : soulever pour voir la règle à l'endroit même où elle agit, avec les vraies valeurs. Reprise : `regie`, tous les modules à une loi simple.
- **Veilleur d'image et vue de secours** (`lo-interface.js`, `lo-noyau.js`) : une image noire alors que le monde vit, ou un nuanceur refusé, donne une vue simple et un avis au lieu d'un écran muet. Reprise : tous les modules WebGL ; à faire entrer dans `socle`.
- **Historique à rejeu exact** (`lo-noyau.js`) : points de contrôle en mémoire bornée, gestes compris. Reprise : tout calcul déterministe.

## Le Tisserand du chaos (`briques/chaos/`, 22/12/2026)
- Trois familles : les fils (deux fils, volière d'attracteurs, dentelle), la feuille (traversées, couplage), les étoffes (tailleur, deux cuves, carte des règles, jumelles, vase). Spectacle « Le défilé des matières », 12 min.
- Réutilisable : `ch-fils.js` (rubans de milliers de fils, cinq matières), `ch-dentelle.js` (accumulation de millions de points), `ch-tailleur.js` et `ch-etoffes.js` (réaction-diffusion et matières de tissu ou d'émail), `ch-vase.js` (motif enroulé sur un objet de révolution, tracé rayon par rayon).
- Brique `voyage` : l'horloge des spectacles rattrape jusqu'à 0,5 s par image (0,1 s avant), pour ne plus prendre de retard sur un appareil lent.

## L'Auberge des témoins incompatibles (`briques/auberge/`, 23/12/2026)
- Vestibule en 3D qui sert de menu, neuf pièces (six en 3D), 25 tableaux peints, atelier et défi à deux, « Le bal des apparences » (7 à 13 min).
- **Pièces en 3D à lumière cuite** (`au-3d*.js`, `cuire-3d.mjs`) : une carte par groupe de flammes, dosée en direct (le vacillement ne coûte presque rien) ; matières dans une petite texture, donc sans limite d'uniformes sur mobile. Reprise : la boutique, tout intérieur éclairé.
- **Peinture à l'huile en travailleur** (`au-galerie-peinture.js`) : aplats exacts pour l'illusion, décor peint autour. Reprise : cadres, vignettes, livres.
- **Révéler sans toucher à ce qu'on compare**, pipette et règle qui lisent les vrais pixels. Reprise : fiches et démonstrations.

## Les Îles de la casserole (`briques/iles/`, 23/12/2026)
- L'île qui naît, le temps qui l'use, l'archipel, la Terre ouverte, la casserole, Bénard, les orgues ; « Le grand voyage des îles », 12 min.
- **Île volcanique** (`il-rendu*.js`, `il-lave.js`) : terrain, lave qui coule et se fige, panaches, végétation, mer ; roche et canopée cuites en textures, définition réduite pendant un geste puis image fine. Reprise : tout paysage.
- **Érosion et plaque** (`il-plaque.js`, `il-temps-ages.js`) : âges et altitudes calés sur Hawaï.
- **Convection** (`il-convection*.js`) : la même physique pour la casserole, les cellules et le manteau.
- **Passages de matière** (`il-spectacle.js`) : lave, vapeur, écume entre deux scènes, sans coupure. Reprise : spectacles, portes de la boutique.

## La Lettre dans le sirop (`briques/sirop/`, 23/12/2026)
- La lettre qui se défait et revient, deux lettres, quatre cuves (sillage, rivières, champignons, aquarium), presse et petit livre ; « Le grand spectacle des encres », 10 min.
- **Eau en direct** (`si-fluide*.js`) : fluide 2D avec obstacles posés ou dessinés, encres soustractives très fines, nacre ; paliers de qualité, un pas pour deux images. Reprise : toute eau vue à plat, fumées, marbrures.
- **État compressé fidèle** (`si-fluide-codec.js`) : une cuve entière en 0,5 Mo environ, encre à moins de 5 % d'écart. Reprise : carnets et coffre.
- **Écoulement réversible** (`si-taylor.js`, `si-lettre.js`) et **tracés de calligraphie** (`si-plume*.js`).
- **Presse et monotype** (`si-presse*.js`, `si-livre.js`) : l'image devient une feuille qu'on lève et qu'on range. Reprise : photo des autres modules.

## Journal d'essai (`briques/journal/`, 23/12/2026)
- Relevé local par module (fluidité, gels, image figée ou noire, erreurs, contexte perdu, touchers, captures), pastille « Signaler », export en un fichier HTML. Injecté seulement à l'assemblage avec `VOYAGES_JOURNAL=1` ; rien ne quitte l'appareil. Détails : `NOTES.md`.

## Le Cristal (`briques/cristal/`, 23/12/2026)
- Une cabane et son rebord de fenêtre : flocon, vitre givrée, eau surfondue et chaufferette, cailloux à ouvrir, bismuth et jardin de cristaux.
- **Croissance du flocon** (`cr-flocon-sim.js`) : forme selon température et humidité. **Givre** (`cr-vitre-sim.js`) : même état de départ, mêmes fougères ; deux vitres jumelles comparables au pixel près. Reprise : vitres de la boutique, hiver de Nimbus.
- **Cristaux en concurrence** (`cr-pierre-croissance.js`) : les germes mal orientés sont étouffés ; coupe libre au doigt. **Quartz** (`cr-quartz-*.js`) : absorption, voiles et dispersion. Reprise : Kaléidoscope, boutique.
- **Bismuth et sels** (`cr-bismuth*.js`, `cr-jardin*.js`) : trémies, irisation par couche mince. Reprise : métaux de Ferrofluide.

## Les maladroits (`briques/maladroits/`, 23/12/2026)
- **Yeux autocollants** (`ml-yeux.js`, utilisable seul) : capsule bombée, pastille libre simulée à pas fixe, paupière de feutre ; donne un regard à n'importe quel objet. **Où la réutiliser** : objets de la boutique, Refuge, tout module qui veut une présence sans personnage complet.
- **Créatures de profil, rendu en relief** (`ml-monde.js`, `ml-figurines.js`) : un même plan JSON pour la physique et l'image ; toute photo détourée devient un volume, tout dessin fermé devient du feutre rembourré et cousu.
- **Apprentissage par générations** (`ml-lignee.js`) : reproductible au bit près entre travailleur et page, archive de diversité, arbre familial, relecture. **Où la réutiliser** : essaims (murmurations), insectes, tout ce qui doit apprendre à bouger.
- **Cadreur** (`ML.cadreur`, dans `ml-arbre.js`) : garde les vedettes entières à l'écran, anticipe leur course, sinon coupe franchement de l'une à l'autre. **Où le réutiliser** : tous les spectacles automatiques.

## Fracas (`briques/fracas/`, 24/12/2026)
- **Encre** (`fc-rendu-encre.js`) : matériau de bande dessinée en volume (contour, trames, vraie lumière), pièces fixes fondues en deux appels de dessin. **Repris par** La Maison Patatras et Badaboum & Fils.
- **Règles de matières** (`fc-regles.js`, `fc-moteur-*.js`, Rapier 3D) : eau, feu, glace, colle, électricité, sable, vapeur ; une seule table valable partout, photo et retour exacts.
- **Décor peint habité** (`fc-rendu-decor.js`) : une image peinte devient un sol et un fond, avec sa lumière.
- **Sélecteur de fichiers Android** (`MainActivity.onShowFileChooser`) : utile à tout module qui importe un fichier.

## L'Orchestre impossible (`briques/lutherie/`, 24/12/2026)
- **Synthèse par modèles physiques** (cordes, cloches, verres, cuivres, voix) en AudioWorklet, et **partition** (`lu-partition.js`) : un concert où le joueur prend la place d'un musicien.
- **Visage** (`vendor/visage`) : mouvements du visage par la caméra, sur l'appareil, sans envoi. **Où le réutiliser** : les maladroits, Refuge, ombres chinoises.

## Cherche et trouve, attente, autorisations (24/12/2026)
- `cherche` : tableaux, devinettes, zoom borné, toucher tolérant. `attente` : coureur sur la piste d'un décor peint. `autorisations` : une carte d'explication par autorisation, à la première utilisation.

## La Maison Patatras (`briques/patatras/`, 24/12/2026)
- **Pièces fiables** (`mp-pieces*.js`) et `MP.eprouver` : seuils francs, butées, sas ; une machine est jouée 200 fois avec de petites perturbations. **Où la réutiliser** : train miniature, pendule aux vrais rouages, Fracas (nouveaux niveaux).
- **Mondes enchaînés** (`MP.enchainer`) : une longue simulation coupée en petits mondes reliés par des passages exacts.
- **Caméra d'action** (`mp-rendu.js`) : anticipe ce qui va être touché, ralentis. **Figures peintes animées** (`mp-betes.js`) : une planche de poses devient un personnage dans la scène.

## Badaboum & Fils (`briques/badaboum/`, 24/12/2026)
- **Film calculé d'avance** (`bf-travail.js`) : un travailleur simule pendant le compte à rebours, l'écran lit le film ; ralenti, retour en arrière et caméras gratuits. **Où le réutiliser** : tsunamis, volcans, feux d'artifice, toute simulation lourde.
- **Effondrement** (`bf-moteur.js`) : graphe de liens qui plient, fatiguent et cassent.
- **Poussière sculptée** (`bf-poussiere.js`) : petit fluide enregistré, volutes encrées, relisible dans les deux sens. **Où la réutiliser** : Les Îles (nuées), Nimbus en version dessinée.

## La Compagnie du Grenier (`briques/grenier/`, 24/12/2026)
- **Solides à couleurs par sommet** (`gr-forme.js`, sans three ni DOM) : marche aussi dans Node ; la boutique s'en sert pour dessiner son petit train (`boutique/conception/train-rendu.js`).
- **Voies au doigt** (`gr-voies.js`) : trait lissé en courbes, raccords aimantés, ponts et tunnels automatiques. **Où les réutiliser** : routes, rivières, circuits de billes.
- **Déraillements** (`gr-crash.js`), **cartes « Quand… alors… »** (`gr-cartes.js`), petit peuple et chat : programmer sans lire une notice.
- **Dessin animé sans moteur** (boutique) : une suite de vues montrées à tour de rôle par les jouets de `bt-vue.js`.

## Le Blob (`briques/blob/`, 24/12/2026)
- **Vivarium** (`bl-vivarium.js`) : une matière vivante à poser dans une scène, simulée en travailleur (`bl-corps.js`). **Où la réutiliser** : mycélium, moisissures, cultures.
- **Gélatine** (`bl-gel.js`, WebAssembly) : masse molle qu'on malaxe au doigt, qui coule et se divise.
- **Bande-annonce tirée de la partie** (`bl-cinema.js`) : 25 secondes montées avec ce que le joueur a fait. **Où la réutiliser** : Badaboum, Fracas, Grenier.

## Paillasse & Compagnie (`briques/paillasse/`, 25/12/2026)
Un labo en 3D dessiné au trait, en un seul contexte WebGL. Il remplace dans la boutique Microcosmes, Laboratoire et Cultures, dont il reprend les moteurs.
- **Verre** (`pc-verres.js`) : vraie verrerie transparente à partir d’un profil `[rayon, hauteur]`, liquides, trait et reflets, sans copie d’écran ; couches immobiles gardées. **Où le réutiliser** : Ruche, sirop, Aquarêve, toute cloche ou bocal.
- **Nappe** (`pc-nappe.js`) : le moteur de réactions 2D du Laboratoire (liquides, mousses, flammes, fumées, arcs) dans un rectangle à fond transparent posé dans une scène 3D ; ne coûte rien quand rien ne vit. **Où la réutiliser** : Fracas, Orchestre, tout décor 3D qui veut un effet 2D.
- **Toile prêtée** (`pc-prise.js`) : un moteur écrit pour son propre canevas WebGL dessine dans une texture de la scène, sans le savoir ; compilation sans figer. **Où la réutiliser** : faire entrer n’importe quel ancien module dans un décor 3D.
- **Étuve** (`pc-etuve.js`, `pc-cultures.js`) : portes vitrées, clayettes, temps accéléré, cultures calculées en travailleur et pièces déjà à leur âge dès la première image (`cuire-etuve.mjs`). **Où la réutiliser** : serre, cave d’affinage, couveuse.
- **Commandes au doigt** (`pc-commandes.js`) : prendre un point d’une pièce 3D (molette, manche, boule, tirette) et la tourner, quelle que soit la vue. **Où les réutiliser** : appareils du Graveur, cadrans, tableaux de bord.

## La Murmuration (`briques/murmuration/`)
- **Étourneau en volume** (`mu-etourneau.js`) : peau modelée sur des silhouettes peintes, trois plumages, gestes (marche, picore, chante, vol, atterrit), instancié. **Où le réutiliser** : tout oiseau proche d’une scène de nature.
- **Nuée en grains** (`mu-soie.js`) : quatre accompagnateurs par oiseau simulé, 28 000 points lus comme une soie. **Où la réutiliser** : bancs de poissons, essaims.
- **Voler avec eux et spectacle** (`mu-vol.js`, `mu-journee.js`) : caméra portée par un oiseau (lacet borné, roulis de 12° au plus, escorte), spectacle daté par étapes. **Où le réutiliser** : toute simulation de groupe à visiter de l’intérieur.
- **Imitations d’étourneau** (`mu-sons.js`, sur `briques/son/moteur-son.js`).

## Les lucioles (`briques/lucioles/`)
- **Nuit éclairée par des points** (`lu-nuit.js`) : lumière accumulée par plans de profondeur puis multipliée par une matière peinte à la lumière neutre. **Où la réutiliser** : toute scène de nuit à lanternes, bougies, braises.
- **Chœur synchronisé** (`lu-arbre.js`, `LU.choeur`, testable dans node) : désordre, îlots puis accord ; un toucher trouble une région qui se raccorde de proche en proche. **Où le réutiliser** : grenouilles, applaudissements, guirlandes.
- **Eau noire et reflets en traînées** (`lu-arbre.js`) : miroir brisé par des rides en perspective, ronds sous le doigt. **Où les réutiliser** : ports, lacs, lanternes flottantes.
- **Longue pose** (`lu-pose.js`) : moyenne et maximum des images rendues, quel que soit le dessin ; export PNG. **Où la réutiliser** : tout module aux points mobiles (feux d’artifice, étoiles, essaims).

## Le phare aux trois ombres (`briques/phare/`)
- **Lumière d’une seule lampe avec mémoire** (`ph-lumiere.js`) : faisceau en volume, ombres portées, et une rémanence rangée par direction autour de la lampe, donc accrochée aux surfaces. Réutilisable pour toute scène éclairée par une torche ou une lanterne.
- **Volume à plusieurs silhouettes** (`ph-volume.js`, calcul pur) : des dessins au doigt vers une sculpture dont les ombres les redonnent.
- **Film à l’heure** (`ph-film.js`) : tout l’état se déduit du temps écoulé ; on saute à un instant, un toucher rend la main, on reprend.
- **Carte postale à plusieurs poses** (`ph-carte.js`) : la même vue rendue trois fois et superposée en gardant le plus clair, bord, timbre et cachet dessinés.

## Le Temps des rouages (`briques/rouages/`, 27/12/2026)
Format et partage des fichiers : `briques/rouages/CONTRAT.md`. Globale `RO`, WebGL 2 sans bibliothèque.
- **Moteur de mécanismes** (`ro-moteur.js`, calcul pur, testable dans Node) : arbres, roues, liaisons ; rapports en fractions exactes, blocages, pièces retirées ou changées. **Où le réutiliser** : tout jeu d’engrenages, d’horlogerie ou de machine à manivelle.
- **Métal et lumière de studio** (`ro-metal.js`, avec la géométrie pure de `ro-formes.js`) : laiton, acier bleui, émail, rubis, reflets brossés, ombres, profondeur de champ. **Où les réutiliser** : bijoux, instruments, tout objet montré seul sur fond sombre.
- **Horloge astronomique en données** (`ro-horloge.js`) : l’heure, la lune et le ciel sont le résultat des rouages. **Vue éclatée en marche** (`ro-eclate.js`) et **caméra qui ne traverse pas la matière** (`ro-voyage.js`) : utiles pour visiter toute machine.
- **Automate à cames** (`ro-automate.js`) : un dessin au doigt devient des cames, et la plume ne suit que ce qu’elles lisent. **Où le réutiliser** : boîtes à musique, figurines animées.
- **Serrures au toucher et à l’oreille** (`ro-serrures.js`, calcul pur séparé) : goupilles, cadenas, gorges, coffre. **Où les réutiliser** : énigmes de la boutique, porte aux sept serrures.
- **Bac à sable mécanique** (`ro-etabli.js`) : courroies, bielles, cames, échappement, coincements pour de vrai.
