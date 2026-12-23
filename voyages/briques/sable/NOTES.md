# Le sable — notes de fusion (lot 3, puis lot 3 bis : l'Archipel suspendu, 08/12/2026)

Ouvrir `index.html` (scripts séparés) ou `sable-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police ; deux images embarquées en base64 depuis décembre 2026 (voir « Images générées (décembre 2026) »). JavaScript simple (pas de modules ES), dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `sable-noyau.js` | la simulation des Dunes, sans DOM : champ de hauteur 320 × 200, avalanches, vent, grains, gestes, état chaud ; la boucle du worker (commune aux deux scènes) ; une seule fonction `SABLE_NOYAU`, lancée dans un worker (sa source) ou dans la page (repli) | 58 Ko |
| `sable-suspendu.js` | la simulation de l'Archipel suspendu (lot 3 bis), sans DOM : plateaux à loquet, sable et eau sur chaque plateau, bassin à strates, tourbillon, pluie, gestes, état chaud ; fonction `SABLE_SUSPENDU`, ajoutée à la source du worker | 76 Ko |
| `sable-chaud.js` | deux états déjà formés (Dunes : 1 min de sable ; Archipel : l'instant le plus tendu entre 8 et 11 min de sable), compressés | 214 Ko |
| `sable-images.js` | [déc. 2026] deux images générées en base64 pour l'Archipel : la mer de nuages (WebP 1280 × 720, 38 Ko) et le bronze patiné (WebP 512 × 512 raccordable, 35 Ko) | 97 Ko |
| `sable-glsl.js` | tous les nuanceurs : relief, terrain, désert lointain, ciel, grains, air, halo, composition | 30 Ko |
| `sable-son.js` | le son du sable, fabriqué sur l'appareil, et le souffle au micro | 16 Ko |
| `sable-repli.js` | sans WebGL2 : les Dunes vues de dessus, l'Archipel vu de côté, en canevas 2D | 9 Ko |
| `sable-suspendu-rendu.js` | le rendu de l'Archipel suspendu : maillages du mât, des bras, des plateaux, des anses et des quilles, maillons en instances, sable des plateaux, vitrine, verre, grains | 42 Ko |
| `sable-moteur.js` | le moteur : worker, images, rendu WebGL2, doigt, caméra ; API `SABLE.creer(hôte, réglages)` | 53 Ko |
| `sable-page.js` | la page : scènes, outils, réglages, son, micro, immersion, mémoire des réglages | 12 Ko |
| `index.html` | la page et sa feuille de style | 14 Ko |
| `sable-autonome.html` | tout ce qui précède dans un seul fichier | 522 Ko |

Une seule bibliothèque tierce depuis le lot 6 : Astronomy Engine 2.1.19, pour le Soleil, la Lune et les planètes (MIT, `LICENCE-astronomy-engine-MIT.txt`, voir « Lot 6, apports d'Astéria » ; elle a remplacé SunCalc) ; aucune autre. Pour les essais : `window.__sable` (état, cases du champ, projection à l'écran) et un paramètre de diagnostic `?sans=terrain,halo,air,grains,relief,loin,ciel,compo,envoi,calcul` qui saute des passes pour mesurer leur coût ; `?scene=archipel` et `?lumiere=rasante|lune` ouvrent directement une scène ou une lumière. Crédits et provenance : `voyages/CREDITS.md`, section « Lot 3 — sable ».

## Inventaire des quatre versions (avant fusion)

Lu dans `App.tsx`, `sim/`, `render/`, `scenes/`, `interaction/` de chaque version. Toutes sont en React + three.js + Tailwind, construites par Vite en un seul fichier.

| | v0 | v1 | v2 | v3 |
|---|---|---|---|---|
| Scène **Dunes** (couchant) | ✔ (la base) | ✔ | ✔ | ✔ |
| Scène **Archipel** (nuit) | — | ✔ 9 terrasses dans le même champ | ✔ autre conception : 5 terrasses en champs séparés | ✔ celle de v1 |
| Outils au doigt | glisser = déplacer le filet | idem | idem (dunes) ; aucun (archipel) | Sculpter (lent = sillon + digues, vif = balayage), Digue, Brèche, Filet ; bouton Avalanche/Cascade |
| Retour au toucher | — | — | — | vibrations (sillon, balayage, digue, brèche) |
| Commandes | pause, balade auto, vent (calme/brise/vent), débit (fin/moyen/généreux), infos/crédits, plein écran + Wake Lock, télécharger le HTML | + changer de scène | + changer de scène | + palette d'outils |

**Simulation commune (v0, reprise par v1–v3)** : champ de hauteur 320 × 200 (cases de 4 cm du monde) sur un socle ; hystérésis de l'angle de talus (lâche vers 37° avec un désordre gelé de ±4° qui « respire » sur 97 et 23 s, s'arrête à 31°) ; coulée qui entraîne ses voisines dans la zone bistable ; pente isotrope (différences centrées) ; transport éolien de Werner (paquets, sauts de 4 cases, dépôt 0,6/0,4, ombres à 15°) ; corniche ; déflation gouvernée par le volume total ; apport d'amont si le paysage s'appauvrit ; sable qui sort par les bords ; couleur du filet sur un cycle de 7 min (couches) ; rides qui repoussent en quelques minutes, traces de coulée qui s'effacent (constante 75 s) ; grains : filet en grappes (1 500 grains/s), impacts (restitution 0,12–0,45, éjectas lents à 60°, dépôt 75 % à l'impact), coulées, saltation ; balade automatique ; enveloppe lente du débit (calmes) ; pré-roulage de 500 pas à l'ouverture.

**Rendu commun** : maillage de 64 000 sommets déplacé par texture ; ombres douces par marche dans le champ (44 pas **par pixel**) ; ombre du filet ; rides éoliennes asymétriques procédurales ; stries de coulée ; micro-relief ; éclats de quartz qui se re-tirent quand la surface bouge ; minéraux sombres ; sable remanié plus sombre ; grains en points sphériques avec diffusion avant et flou de profondeur ; bokeh dans le ciel ; ACES, vignetage ; résolution adaptative.

**En propre** :
- **v1** : la scène Archipel dans le même champ (terrasses superelliptiques de 0,45 à 2,5 de haut, chacune sa teinte ; échancrure dans la corniche de la terrasse haute, par où passe un filet fin ; cône presque critique au départ), ciel étoilé, cône de projecteur, poussières en suspension, halo (UnrealBloomPass), falaises traitées une passe sur deux.
- **v2** : un Archipel conçu autrement (5 terrasses « nid, passe, fil, grand, bassin », chacune son champ 90 × 60, débordements par les bords vides, grains qui passent d'une terrasse à l'autre, boucle fermée par un réservoir, trois lumières ponctuelles colorées, caméra en orbite lente, grains visibles surtout dans les faisceaux).
- **v3** : `GestureController` (seuil 1,25 m/s du monde entre sillon et balayage, rayons 0,26–0,45, trait interpolé tous les 4 cm, lissage par perfect-freehand), sillon conservatif (le sable retiré monte en deux digues), digue compacte, balayage (gerbe de 12 à 38 grains, sable poussé de 8 à 24 cm vers l'aval, coulée forcée), brèche avec cascades en chaîne (temps de chute √(2h/g), trois étapes au plus, intensité décroissante), vibrations, anneau du curseur coloré par outil, 18 000 grains.

## Ce qui vient d'où

**Des quatre versions (arena.ai, sans licence : réécrit en JavaScript simple, rien de copié tel quel)** :
- de **v0** : toute la physique du sable et ses nombres (voir l'inventaire), le pilote automatique, les idées de rendu (rides asymétriques, stries, micro-relief, éclats, minéraux, ombre du filet, diffusion avant des grains), les commandes ;
- de **v1/v3** : l'Archipel (positions, hauteurs et teintes des neuf terrasses, échancrure, filet fin, cône presque critique), les poussières en suspension, le traitement des falaises une passe sur deux ;
- de **v2** : l'idée des grains qui s'allument en traversant la lumière, et d'une lumière chaude venue d'en bas ; sa conception en champs séparés n'est **pas** reprise (un seul champ se prête aux gestes et à la brèche) ;
- de **v3** : les quatre gestes, leurs nombres, la brèche et ses cascades, les vibrations, l'anneau du curseur, le bouton Avalanche/Cascade. Le lissage par perfect-freehand est remplacé par le filtre One Euro (voir plus bas).

**De `briques/lave` (lot 1)** : le worker fabriqué depuis la source d'une fonction, avec repli dans la page par tranches de 8 ms ; le mélange des deux dernières images (le relief glisse de l'une à l'autre : sur un appareil lent, le sable ralentit au lieu de saccader) ; l'état chaud compressé (gzip + base64, `DecompressionStream`) ; le filtre One Euro sur le doigt ; la baisse de définition « tôt, au plus deux fois », désactivée sous automate ; les conventions de page (titre, sélecteur en pilule, panneau, bulle, mémoire des réglages sous `try`).

**De `briques/feu` (lot 2)** : le halo en pyramide (Jimenez, moyenne de Karis, remontée en tente ; premier palier ramené ici à quatre lectures bilinéaires) ; les segments doux des étincelles, appliqués aux grains (profil gaussien ramené à zéro au bord, énergie étalée sur la traînée) ; le détecteur de souffle au micro (`Souffle`, recopié) ; l'architecture du son (nappes + bruitages, coupure quand l'onglet se cache) ; l'interface qui s'efface ; le Wake Lock ; le repli quand WebGL2 manque.

**De Fascinations (`app-unique`, 7baeae4)** : de `s-sable3d.js`, l'idée du sable mouillé qui tient plus raide, sèche et s'effondre, et de son reflet ; le souffle qui fait voler les grains ; le froissement des coulées et le bourdon des dunes (réécrits) ; de `bruits.js`, le filtre de bruit rose de Paul Kellet ; de `fkgl.js`, le hachage sans sinus et le bruit de valeur. Leur rendu (jugé laid) n'est pas repris : `s-sable3d.js` marche 40 pas d'ombre par pixel, sans occlusion, sans air, sans grains filés, sans halo.

## Ce qui est écrit ici

**La lumière (rendu WebGL2 écrit pour Voyages, sans three.js)** :
- **Passe « relief »** à la définition du champ (64 000 texels, deux sorties) : pente lissée sur les parois raides, ombre douce au soleil, occlusion du ciel par horizon (six directions), courbure, et la **hauteur d'ombre** de chaque colonne. Le terrain, les grains et l'air la lisent : un grain en vol sait s'il est au soleil d'une seule lecture.
- **Terrain** : rides asymétriques, stries de coulée sur les traces fraîches (plus marquées que dans v0), micro-relief, éclats de quartz (seulement là où une facette couvre un pixel ; très vifs, ils naissent dans le halo), sable remanié plus sombre, **sable mouillé** (sombre, saturé, reflet GGX du soleil et du ciel), ombre du filet, rebond chaud dans les ombres, bord des crêtes qui s'allume à contre-jour, curseur posé sur le relief, perspective aérienne.
- **Désert lointain** jusqu'à 85 m : cordons transverses qui naissent hors du champ, maillage à pas croissant.
- **Grains filés** : segments doux étirés par la vitesse (1/75 s de pose) ; le filet devient un fil continu, les gerbes des traits fins, la poussière des bouffées molles qui gonflent ; diffusion avant de Henyey-Greenstein, forte à contre-jour ; chaque grain est « rembobiné » le long de sa vitesse jusqu'à l'instant affiché, pour rester d'accord avec le relief qui glisse entre deux images.
- **Air** (au tiers de la définition) : la poussière basse diffuse le soleil là où elle est au-dessus de la hauteur d'ombre ; les crêtes y découpent des pans d'ombre.
- **Composition** : halo, profondeur de champ douce (le flou vient du premier palier du halo ; la mise au point suit l'impact du filet), ACES, vignetage, tramage.
- **L'Archipel refait** (lot 3, **remplacé au lot 3 bis**, voir plus bas) : les terrasses deviennent des **colonnes de grès lissé** (strates fines et souples, rebord arrondi, pied évasé, un épaulement plus bas qui recueille le sable) qui montent d'une **mer de nuages** argentée par la lune, avec une lueur chaude dans les trouées ; la brume est intégrée exactement le long du rayon (densité exponentielle en hauteur) et le fond y tend vers la même couleur, si bien que le bord du champ disparaît ; ciel étoilé, voie lactée diffuse, lune. Les terrasses en blocs de v1/v3 posées sur un socle commun ne sont pas gardées : vues de profil elles faisaient un plateau de jeu.

**Le sable (noyau)** :
- **mouiller** : +1,45 de tangente (le sable tient à ~65°), l'eau suit le sable qui coule et se dilue sous le sable sec ; elle sèche en ~85 s et la forme s'effondre ;
- **souffler** : paquets soulevés et redéposés en aval, rides qui naissent, saltation, poussière ; au micro, une rafale générale ;
- **poussière** en bouffées (impact du filet, coulées, balayage, brèche) ;
- **nappe** : la déflation laisse au moins 5 cm de sable partout (sans elle, le socle se dénudait et les gestes ne faisaient rien hors des tas) ;
- **reptation** : une diffusion conservative faible, sans seuil, efface en quelques secondes les bosses d'une ou deux cases que laisse le vent (sans elle, la surface se criblait d'empreintes ; un seuil, essayé, faisait des gradins) ;
- restitution plus faible pour les grains du filet (gerbe plus dense, moins « feu d'artifice ») ;
- **contre-pression** : le worker n'envoie pas plus de trois images d'avance ; la page ne garde que la plus récente et ne l'envoie au GPU qu'une fois par image affichée ; les tableaux reviennent au worker, qui les réutilise.

**Le son** : ruissellement granulaire qui suit le débit, coulée (bruit brun et froissement) qui suit la masse en mouvement, chant des dunes au-delà d'un seuil (bourdon vers 95 Hz qui vibre), vent en rafales, un bruitage par geste. Coupé par défaut ; il démarre sur un geste (case « Son »).

**La page** : deux scènes (touches 1 et 2, flèches), six outils (Sculpter, Digue, Brèche — Archipel —, Mouiller, Souffler, Filet), bouton Avalanche/Cascade, micro dans l'outil Souffler ; réglages : vent (calme, brise, vent), filet (arrêt, fin, moyen, large), lumière des Dunes (couchant, rasante, lune), balade automatique, son, halo, poussière, flou de profondeur, éclats du quartz, pause, plein écran, nouveau paysage (relief neuf, sans état chaud). En portrait, la caméra regarde le champ dans sa longueur (la petite dimension du champ occupe la largeur de l'écran).

## Mesures

Mesuré dans Chromium sans tête avec **rendu GPU logiciel SwiftShader** (4 cœurs), `sable-autonome.html` en file://, densité de pixels 1, baisse automatique de définition désactivée sous automate ; images par seconde comptées par `requestAnimationFrame` pendant 4 s. Bancs dans le bloc-notes de la session (hors dépôt) : `lot3/outils/` (essais, cadence, tenue, repli, son, extensions, endurance sous Node, fabrication des états chauds, assemblage du fichier autonome) ; captures dans `lot3/captures/`.

**Cadence** (mesuré) :

| | 390 × 844 | 1280 × 800 |
|---|---|---|
| Dune vivante | 7,4 i/s (6,0 pendant les essais) | 3,7 i/s |
| Archipel | 5,8 i/s (5,1) | 3,4 i/s |

Où passe le temps à 1280 × 800 (Dunes, en sautant une passe à la fois) : terrain ~115 ms, halo ~27 ms, composition et présentation du canevas ~27 ms, le reste (relief, air, grains, ciel, désert, envois au GPU) ~100 ms. Ce qui a compté : tracer le champ de l'avant vers l'arrière (Archipel 1,8 → 3,6 i/s avec la sortie anticipée dans la brume ; Dunes 2,6 → 3,9) ; ce qui n'a presque rien changé : remplacer les bruits calculés par une texture, compiler une variante par scène. Ces chiffres classent les scènes entre elles et avec les lots 1 et 2 (lave 2,4–12,7 i/s, feu 5,2–12,8 i/s sur le même banc) ; ils ne disent rien d'une tablette.

**Simulation** (mesuré) : 2,7 à 3,6 ms par pas de 1/60 s sous Node (un cœur), ~5 ms avec la reptation ; dans le navigateur, le worker suit le temps réel (300 s de sable pour 300 s réelles) ; il envoie au plus trois images d'avance et la page n'en envoie qu'une au GPU par image affichée.

**Gestes** (mesuré, doigt simulé par événements tactiles à 390 × 844, souris à 1280 × 800, par les vrais boutons ; effet lu dans le dernier champ reçu, sommes de hauteurs sur le trait) : sillon, le centre baisse (−0,34) et les digues montent (+0,72) ; balayage, une gerbe et +20 à +250 déclenchements ; digue, +0,6 à +2,3 le long du trait (+0,97 sur une terrasse de l'Archipel) ; mouiller, humidité 0 → 0,98–1,00 ; souffler, la surface baisse sous le geste (−0,03 à −0,17) et 300 à 600 grains se lèvent ; filet, le point de chute va où le doigt l'emmène ; brèche, la terrasse perd du sable (−0,09 à −0,18) et +70 à +440 déclenchements en cascade ; boutons Avalanche et Cascade, +3 à +98 déclenchements. Certaines mesures dépendent du lieu choisi (un sillon tracé sur une pente fait aussi couler ses bords) : chaque geste a donné un effet du bon signe au moins aux deux tailles ou dans un essai ciblé.

**Tenue** (mesuré) : sous Node, 20 min de sable : volume entre 16,0 et 18,2 (cible 18,3), avalanches dans chaque fenêtre de 30 s, relief qui change dans chaque fenêtre ; Archipel 12 min : volume entre 2,7 et 3,6 (avant les colonnes) puis, dans le navigateur, 1,2 à 1,8 sur 4 min (cible 1,74), des milliers de déclenchements ; Dunes dans le navigateur, 5 min depuis l'état chaud : volume entre 15,0 et 15,7 (cible 16,6), +426 déclenchements, aucune erreur. Le paysage ne se vide ni ne sature.

**Page** (mesuré, aux deux tailles) : aucune erreur console, aucune requête réseau (le seul message est l'avertissement « GPU stall due to ReadPixels » du pilote, déjà présent aux lots 1 et 2) ; worker actif ; pause : le temps du sable s'arrête ; onglet caché : le temps reste figé et repart au retour ; filet « arrêt » : plus de grains émis ; son : actif sans erreur ; micro : aucune demande avant le geste, une seule au toucher, message clair sans périphérique (cas du banc) ; sans WebGL2 : vue de dessus en canevas 2D, sillon mesuré, aucune erreur ; sans `EXT_color_buffer_float` : même repli ; sans `OES_texture_float_linear` : le relief s'interpole à la main, rendu identique à l'œil ; sans worker : la simulation tourne dans la page.

**Supposé, non mesuré** : la tenue et la fluidité sur une vraie tablette. SwiftShader calcule tout sur le processeur ; une carte graphique de tablette est d'un à deux ordres de grandeur plus rapide sur ces passes, mais la définition y est aussi plus grande (densité de pixels plafonnée à 1,6). Le son n'a pas été écouté (banc sans sortie audio) ; les vibrations ne sont pas vérifiables sous automate.

## Ce qui reste fragile

- **Aucune mesure sur tablette.** Le terrain est la passe la plus chère par pixel ; sur un GPU modeste en haute densité, la baisse « tôt, au plus deux fois » (×0,8) est le seul garde-fou.
- **L'Archipel** : voir les fragilités de l'Archipel suspendu, plus bas.
- **L'évolution à long terme des Dunes** : le filet bâtit des cônes, le vent les étire lentement en dunes ; il faut des dizaines de minutes pour qu'une vraie dune de vent se forme, et les grands cônes montrent un peu l'anisotropie de la grille (arêtes en pyramide). L'état chaud ne dure qu'une minute, pour garder les cordons sinueux du départ ; « Nouveau paysage » repart d'un relief neuf.
- **Les réglages du sable sont fins** : nappe de 5 cm, reptation faible, gouvernance de la déflation, restitution du filet ; ils ont été choisis par mesures sous Node sur 8 à 20 min et à l'œil, pas sur des heures.
- **Les grains** : 16 000 au plus (au-delà, les nouveaux ne naissent pas) ; à cadence très basse, leur traînée suit la vitesse au moment de l'image reçue.
- **La première touche** sur une interface effacée la réveille et agit aussi sur le sable (même convention que le feu).
- **`DecompressionStream`** est nécessaire pour l'état chaud ; sans lui, le paysage part du relief procédural (cordons), ce qui reste joli.
- Le worker « blob » en file:// marche dans Chromium ; ailleurs, la simulation passe dans la page (vérifié : elle tourne, plus lentement).
- `sable-chaud.js` est à recalculer si le noyau change de socle ou de format (outil `chaud.js` du lot, hors dépôt) ; un état chaud au mauvais format est ignoré sans erreur.

## L'Archipel suspendu (lot 3 bis)

L'Archipel du lot 3 (colonnes de grès sur une mer de nuages) était beau mais n'avait rien à attendre : des plateaux espacés, un sable qui coule sans événement. Il est remplacé par une machine à suspense, dans la même nuit (lune, étoiles, mer de nuages, lueur chaude des trouées). Le chemin des Dunes n'est pas touché : la scène a son propre noyau (`sable-suspendu.js`, lancé dans le même worker que `sable-noyau.js`) et son propre rendu (`sable-suspendu-rendu.js`) ; le moteur ne fait qu'aiguiller. L'ancien socle en terrasses reste dans `sable-noyau.js` (fonction `Monde('archipel')`), inutilisé, pour ne pas modifier le chemin des Dunes.

### Ce qu'on voit

Un mât de bronze sort de la mer de nuages. Cinq **plateaux** y pendent, chacun par une chaîne accrochée au bout d'un bras, les uns sous les autres, en quinconce (deux colonnes). Chaque plateau est un bac de bronze patiné (rebords de 7 cm devant et derrière, murets de 5 cm aux bouts percés d'un **bec** de 36 cm), qui pivote sur l'axe de son **anse** ; une **quille** (un lest poli au bout d'une tige) pend dessous. Un **filet** de sable tombe sur le plateau du haut ; un **nuage** dérive au-dessus et **arrose** ; en bas, une **vitrine** mince (deux verres, 4,5 m × 1,9 m) recueille ce qui tombe et le garde en **strates** colorées ; elle se vide lentement par deux orifices, et un **tourbillon** de sable lumineux remonte en hélice autour du mât, puis s'élance en arc jusqu'au point de chute du filet.

### Comment le suspense est construit

- **Un loquet à friction** retient chaque plateau. Tant qu'il tient, le moment du sable (calculé case par case, eau comprise : la pluie alourdit) lutte contre une friction de Coulomb (statique, puis cinétique à 60 %) et un ressort raide : le plateau **penche à petits coups** d'un demi-degré (glissement collé). Chaque coup grince, fait frémir la chaîne et secoue le sable : quelques grains filent vers le bord bas. Plus la charge monte, plus les coups sont fréquents et forts.
- **Le moment et le côté restent incertains** : le seuil du loquet **respire** (deux sinus de 41 et 17 s, ±20 %) ; le filet se promène sur le plateau du haut (et s'approche parfois d'un bec) ; les rideaux venus d'en haut arrivent où le plateau supérieur a basculé ; une charge trop lourde (capacité de 0,14 à 0,25 m³ selon le plateau, elle aussi respirante) **écrase** le loquet et le plateau part d'un côté tiré au hasard (pondéré par le déséquilibre).
- **Le basculement** : quille faible (70 % du seuil), le plateau relâché part jusqu'à la butée (53°), choc et rebond, la chaîne se tend puis rebondit quand la charge s'en va ; le sable glisse vers le bas, s'entasse contre le muret et sort **par le bec en filet épais** pendant 3 à 8 s ; une couche mince glisse sur le bronze lisse dès ~20°, même mouillée. Vidé, le plateau remonte et le loquet le rattrape sous 26° ; s'il reste penché avec du sable mouillé collé, il tremble sur sa chaîne jusqu'à se vider.
- **Les cascades en chaîne** : le filet d'un bec tombe sur un plateau plus bas, souvent loin de son axe, qui peut céder à son tour (chaînes mesurées jusqu'à 5 plateaux en quelques secondes), ou dans la vitrine.
- **La caméra** suit le plateau le plus tendu (mise au point en portrait, cadrage qui glisse en paysage).

### L'eau

Le nuage arrose à débit variable : réglage « non, lente, moyenne, averse, auto » (auto : accalmies et averses de 35 à 105 s) ; un toucher avec l'outil Arroser lance une averse de quelques secondes et le nuage suit le doigt. L'eau s'infiltre dans la peau du sable (6 cm) ; la cohésion monte avec l'humidité (tangente +2,3 : ~72°), plafonne, puis tombe quand le sable est gorgé (boue, ~17°). Saturé, le sable laisse ruisseler l'eau, qui creuse des ravines et repart du bec en gouttes chargées de sable : elles bâtissent des **tours en gouttes** au même endroit du plateau du dessous. Le sable sèche en ~80 s et s'effondre. Dans la vitrine, l'eau descend en fronts humides (plus sombres), le sable humide tient en parois et en surplombs que la vidange creuse en caves, jusqu'à l'effondrement ; noyé, il glisse en lobes.

### Le bassin à strates et la boucle

Chaque plateau teinte en ~7 s le sable qu'il porte d'une couleur de la palette (ivoire, ocre, terre cuite, prune, gris d'ardoise, olive), qui dérive lentement (un tour en ~22 min) : chaque basculement dépose dans la vitrine une couche de la couleur de son plateau, mêlée de ce qu'il venait de recevoir. L'automate en coupe (256 × 106 cases de 1,76 cm, 80 cm de volume par case en profondeur) fait les talus, les drapés, les roulements. La vidange (débit constant, réglé sur le niveau de la vitrine, ~7 cases par seconde) envoie pour chaque case vidée un vide qui remonte d'un coup le long d'une marche au hasard (diffusion des vides) : les couches se plient en entonnoirs sans se brouiller. Deux orifices alternent toutes les 2 à 4 minutes. Le sable vidé (et celui tombé dans la brume) remonte par le tourbillon en 9 à 14 s, rejoint une réserve, et le filet en coule à `Q = 0,0048 · R / (R + 0,18)` m³/s, modulé par une enveloppe lente : rien ne se vide, rien ne déborde, sans remise à zéro.

### Gestes

| Outil | Archipel |
|---|---|
| Pousser (nouveau) | toucher un plateau : il plonge du côté touché et oscille (±5 à 10°) ; sur un plateau déjà tendu (au-delà de 55 % du seuil), l'appui le provoque : il bascule ; glisser : le plateau se balance au bout de sa chaîne |
| Arroser (nouveau) | le nuage suit le doigt ; un toucher lance une averse |
| Sculpter, Mouiller, Souffler | sur le sable du plateau touché (sillon et digues, balayage ; mouiller : cohésion ; souffler : le sable vole, une partie tombe par-dessus bord et le plateau s'écarte un peu) |
| Filet | déplace le point de chute du filet (au-delà du plateau du haut, le filet tombe sur ceux du dessous) |
| bouton « Basculer » | le plateau le plus chargé lâche |

Digue et Brèche n'ont plus de sens dans l'Archipel (plus de terrasses) ; ils restent dans les Dunes.

### Son

Grincement du loquet et de l'anse (une dent de scie hachée à 25–60 Hz, comme un frottement collé-glissé, dans une résonance de métal), cliquetis de maillons, choc de bronze à la butée (partiels inharmoniques), coup sourd quand une cascade arrive sur un plateau, petit déclic du loquet, pluie (souffle aigu et gouttes) ; la coulée et le ruissellement du filet viennent du son des Dunes. Discret, coupé par défaut. Non écouté (banc sans sortie audio) ; vérifié : il s'allume et tourne sans erreur.

### Réglages principaux (`sable-suspendu.js`)

| | |
|---|---|
| Plateaux (x, y, largeur, seuil du loquet en m³·m, capacité en m³) | (0, 5,55, 1,6, 0,0165, 0,14) ; (−0,75, 4,3, 1,9, 0,016, 0,17) ; (1,0, 3,05, 1,9, 0,016, 0,17) ; (−0,8, 1,8, 2,1, 0,021, 0,21) ; (0,6, 0,7, 2,2, 0,026, 0,25) ; profondeur = 38/62 de la largeur |
| Quille, loquet | quille 0,7 × seuil ; ressort du loquet seuil / 0,075 rad ; friction statique 0,02 × masse (en m), cinétique 60 % ; réenclenchement sous 26° quand le moment est sous 45 % du seuil |
| Sable | 64 × 40 cases par plateau ; talus 37° ± (désordre), arrêt 31° ; couche mince sur bronze 20° ; cohésion +2,3 ; boue −0,3 ; séchage ~80 s |
| Grains | 1,6·10⁻⁵ m³ par grain de rideau ; filet ~950 grains/s ; pluie 420 gouttes/s au niveau 1 |
| Vitrine | 256 × 106 cases ; vidange 6,8 cases/s × enveloppe × niveau ; marche des vides : 11 % à gauche, 11 % à droite par rang |

### Mesures

Mesuré sous Node (un cœur), bancs dans le bloc-notes (`lot3bis/outils/` : `endu.js`, `mouille.js`, `bassin.js`, `chaud.js`), et dans Chromium sans tête avec rendu GPU logiciel **SwiftShader**, comme au lot 3 (`gestes.js`, `tenue.js`, `cadence.js`, `sequence.js`, `repli.js`).

- **Basculements** (Node, 10 min, trois graines, pluie automatique) : 27, 29 et 32 basculements, soit un toutes les 18 à 21 s ; en comptant une chaîne comme un seul épisode, un épisode toutes les ~30 à 35 s (premier intervalle maximal 84 à 137 s, minimal 1 s à l'intérieur d'une chaîne) ; tous les plateaux basculent (par plateau : 10–11, 4, 2–4, 4–7, 1–7) ; chaînes de 3 à 5 plateaux ; P0, sous le filet, reste penché ~22 % du temps, les autres 2 à 7 %.
- **Eau** (Node, `mouille.js`) : sous l'averse, pentes humides de 62 à 70° contre 29 à 37° au sec ; jusqu'à 106 cases humides tenues à plus de 50°, des tours de 25 à 39 cm d'épaisseur qui montent et s'écroulent plusieurs fois en 3 minutes (le nombre de cases raides passe de 106 à 43, à 0, puis 51…) ; la pluie arrêtée, tout est retombé en 45 s.
- **Bassin et boucle** (Node) : niveau de la vitrine entre 47 et 52 % sur 10 min ; bilan exact du sable (plateaux, eau chargée, vitrine, réserve, transit, grains en vol) : 0,4 % d'écart en 6 min ; ce qui tombe dans la brume (débord par-dessus les murets) : 0,5 à 0,6 m³ en 10 min contre 0,65 à 0,84 m³ dans la vitrine.
- **Simulation** : 1,0 à 1,9 ms par pas de 1/60 s sous Node (le noyau des Dunes : 2,7 à 5 ms).
- **Cadence** (SwiftShader, `sable-autonome.html`, rAF sur 4 s) : Archipel 10,5 i/s à 390 × 844 et 5,1 i/s à 1280 × 800 (l'ancien Archipel : 5,8 et 3,4) ; Dunes, inchangées, 8,9 et 4,1 i/s le même jour. À 1280 × 800, la scène elle-même coûte ~45 ms ; le reste est la composition et la présentation du canevas (en sautant la composition : 60 i/s).
- **Tenue dans le navigateur** (390 × 844, 5 min réelles depuis l'état chaud, pluie automatique) : 14 basculements, tous les plateaux (6, 2, 2, 2, 2), chaînes jusqu'à 3, vitrine entre 60 et 63 %, réserve entre 0,09 et 0,23 m³, 2 600 à 4 900 grains, 10 i/s du début à la fin, aucune erreur, aucune requête. Captures `lot3bis/captures/tenue390-*.png`. Séquences d'un basculement naturel (`bascule.js`) : en portrait P0 → P2 → P4 (trois plateaux, le dernier verse dans la vitrine), en paysage P0 → P1.
- **Démarrage** : l'état chaud est pris à l'instant le plus tendu (deux plateaux au-delà de 85 % de leur seuil) : le premier basculement arrive dans les premières secondes.
- **Dunes intactes** : même banc qu'au lot 3 sur le fichier autonome (sillon, balayage, digue, mouiller, souffler, filet, avalanche, pause, onglet caché) : mêmes effets, aucune erreur ; capture identique à celle d'avant les changements (`lot3bis/captures/dunes-avant-apres.png`).
- **Gestes** (événements tactiles à 390 × 844, souris à 1280 × 800, par les vrais boutons) : pousser, le plateau plonge à −10/−11° puis, tendu, bascule ; glisser le fait balancer (18 px à l'écran en portrait) ; arroser, le nuage va où le doigt l'emmène (−0,85 → 1,50 pour 1,5 visé) et la pluie passe de 0,55 à 1,05–1,20 ; filet, 0,61 → −0,45 pour −0,45 visé ; mouiller, humidité 0,15 → 0,97–0,98 ; sculpter, le sable baisse sous le trait en portrait (paysage : une cascade arrivait pendant le geste, la somme a monté) ; souffler, des grains se lèvent ; bouton Basculer, +1 basculement ; réglage de la pluie suivi ; aller-retour Dunes ↔ Archipel sans erreur.
- **Repli** : sans WebGL2, l'Archipel vu de côté en canevas 2D (plateaux inclinés avec le profil de leur sable, chaînes, quilles, vitrine, grains), sans erreur ; sans worker, la simulation tourne dans la page, sans erreur.

**Supposé, non mesuré** : la fluidité sur une vraie tablette (même remarque qu'au lot 3 : SwiftShader calcule tout sur le processeur) ; le son à l'oreille.

### Fragilités

- **Les réglages sont serrés** : seuil, quille, capacité, prise du loquet, débit de vidange et du filet se répondent ; ils ont été choisis par mesures sous Node sur 10 à 20 minutes et trois graines, pas sur des heures. Un plateau du haut trop arrosé peut rester penché une dizaine de secondes (sable mouillé collé, jusqu'à ce qu'il tremble) ; un plateau qui reçoit des cascades bien centrées (P1) s'alourdit longtemps puis lâche gros, rarement.
- **Le sable tombé dans la brume** (débords par-dessus les murets pendant les grands déversements) ne fait pas de strate ; il revient par le tourbillon. Le muret plus haut ou la vitrine plus profonde réduisaient la perte mais retenaient le sable (plateaux longtemps penchés) ou montraient le dessus du bassin en bandes (la vitrine est un automate en coupe : son dessus, extrudé, faisait des toits en origami).
- **L'automate de la vitrine** reste une coupe : le dessus du sable derrière la vitre est dessiné dans l'ombre de la lèvre ; les cœurs d'entonnoir sont mêlés (réaliste, mais grenu de près).
- **Les plateaux sont petits à l'écran** en paysage (cadre serré qui glisse vers le plateau tendu : la vitrine ou le nuage sortent parfois du cadre) ; en portrait toute la pile tient.
- **L'état chaud** ne garde ni les grains en vol ni le sable en transit (quelques centièmes de m³) ; il est à recalculer si `sable-suspendu.js` change de format (`lot3bis/outils/chaud.js`).
- Les crochets de mesure (`M.debug`, `bilan()`) restent dans le noyau, inactifs hors des bancs.

## Pour l'adapter plus tard à Fascinations (non fait dans ce lot)

`SABLE.creer(hôte, réglages)` rend `{ pointeur(phase, x, y), regler(o), action(nom), detruire() }`. Une machine ferait : `make(env)` → un `<div>` de la taille de `env.w × env.h` comme hôte ; `down/move/up` → `pointeur('bas'|'bouge'|'haut', x, y)` avec `regler({ outil: env.tool })` ; `ui()` → `regler(...)` ; `dispose()` → `detruire()`. Mieux : remplacer halo et ACES par `FKR.cabine`, brancher `FKR.veille`, et porter dans `s-sable3d.js` les briques qui lui manquent (relief à la définition du champ, air, grains filés, désert lointain, gestes, état chaud) plutôt que d'ajouter une machine de plus — voir `voyages/BRIQUES.md`, lot 3.

## Retouches du lot rapide (17/12/2026)

Sources : `sable-page.js`, `sable-moteur.js`, `sable-noyau.js`, `sable-suspendu.js`, `sable-glsl.js`, `sable-suspendu-rendu.js` ; `sable-autonome.html` reconstruit. (Le Wake Lock y était déjà.)

- **Gestes plus fins** : `sable-page.js` donne à `m.pointeur(phase, x, y, ex)` les points groupés du navigateur (`getCoalescedEvents()`, `ex.avant`) et, seulement pour l'anneau du curseur affiché, le dernier point prévu (`getPredictedEvents()`, `ex.predit`). Le moteur passe les points groupés dans le filtre One Euro, dans l'ordre et à leur heure, avant le point d'arrivée, puis les envoie avec le geste (`chemin`). Dans les Dunes, `trait()` (`sable-noyau.js`) suit alors ce chemin au lieu de couper en ligne droite (sillon lent, digue, brèche : mêmes pas de 4 cm, même plafond de 12 points par évènement) ; dans l'Archipel, le sillon lent du `sculpter` fait de même dans le repère du plateau (`sable-suspendu.js`). Les outils qui n'agissent qu'une fois par évènement (balayage, souffle, mouiller) ne reçoivent rien de plus : **leur intensité ne dépend donc pas du nombre de points reçus** (seuils, outils et sens inchangés). Le point prévu ne déplace que le curseur, d'au plus 0,5 m. Sans ces méthodes : exactement l'ancien chemin.
- **Hachage PCG** (`sable-glsl.js`, partagé avec `sable-suspendu-rendu.js`) : `hash12` et `hash13` remplacés par `alea` et `alea3` (PCG, Jarzynski et Olano 2020, comme `fkgl.js`). `precision highp int` y était déjà. Grain du sable, éclats, bruit des nuages : de même nature (bruit de haute fréquence mesuré 1,29 → 1,37 en bas des Dunes à 390 × 844) ; seul le tirage change.
- **Laissé tel quel** : ACES (Narkowicz) en fin d'image ; pas de courbes CIE dans cette brique.

## Lot 5, apports de Nimbus (17/12/2026)

Trois apports ciblés tirés de l'analyse de Nimbus (liste A, rangs A1 à A3). Sources : `sable-glsl.js`, `sable-moteur.js`, `sable-page.js`, `index.html` ; nouveaux : `suncalc-2.1.4.js` et `ciel-reel.js` (chargés en premier par `index.html`), `LICENCE-suncalc-BSD-2.txt` ; `sable-autonome.html` reconstruit (le script d'assemblage du lot 3 redonne octet pour octet le fichier d'avant).

### A1 — Soleil et Lune réels (SunCalc 2.1.4, remplacé au lot 6 par Astronomy Engine : voir « Lot 6, apports d'Astéria »)

**Licence de SunCalc, vérifiée dans le paquet** (`npm pack suncalc@2.1.4`, version publiée le 10/11/2026, vérifiée le 17/12/2026) : le `package.json` du paquet ne porte **pas** de champ `license` ; le fichier `LICENSE` du paquet commence par la ligne « Copyright (c) 2026, Volodymyr Agafonkin » suivie de « All rights reserved. », puis reprend le texte BSD 2 clauses (conserver l'avis dans le code source redistribué, le reproduire dans la documentation en cas de redistribution binaire, exclusion de garantie « THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" … »). Le texte complet est dans `LICENCE-suncalc-BSD-2.txt` et en tête de `suncalc-2.1.4.js` (donc aussi dans le fichier autonome), et un avis figure dans le panneau d'informations de la page.

**Changements d'unités de SunCalc 1.9 → 2.x** (README et notes de la 2.0 lus avant d'écrire une ligne) : les angles sont en **degrés** (radians en 1.9) ; l'azimut est compté **depuis le nord, dans le sens des aiguilles d'une montre** (depuis le sud, vers l'ouest en 1.9) ; la hauteur est **apparente** (réfraction comprise) ; `getMoonIllumination` donne `fraction`, `phase`, `angle` (angle de position du bord éclairé, vers l'est depuis le nord) et `waxing` ; `getMoonPosition` ajoute `parallacticAngle` (le bord éclairé, vu du sol, est à `angle` − `parallacticAngle` du zénith, dans le sens antihoraire). `getTimes` et `getMoonTimes` prennent un `utcOffset` facultatif (jour calendaire local) : on passe celui de l'appareil. Contrôle : le 17/12/2026 à 19 h (heure de Paris), SunCalc donne un premier quartier (fraction 0,55, phase 0,267) à 46° au sud, éclairé du côté ouest, ce qui est bien le ciel de ce soir-là.

**Ce qui est fait.** `ciel-reel.js` (identique à celui d'`artifice`) donne Soleil et Lune pour l'instant de l'appareil (ou `?date=…`) et le **centre de la France** (46,6° N, 2,0° E ; la position de la personne n'est jamais demandée).
- **Dunes, Lumière « à l'heure »** (nouveau 4ᵉ choix, **choix par défaut** ; `couchant`, `rasante` et `lune` restent tels quels) : la direction, l'éclat, les couleurs du ciel et la brume suivent le Soleil du moment (hauteur, azimut) ; le crépuscule glisse vers la nuit entre −9° et −3° de hauteur du Soleil ; la nuit, la Lune (si elle est levée) éclaire comme l'ancien préréglage `lune`, à l'éclat de sa phase. Le sous-titre dit « sous la lune » la nuit et « en plein jour » au-dessus de 14°.
- **Archipel, La Lune « réelle »** (nouveau réglage, par défaut ; « d'origine » rend l'image d'avant) : la Lune est **dessinée dans le ciel** avec sa vraie phase (terminateur, mers, lumière cendrée, halo, face tournée de l'angle parallactique) quand elle est levée ; l'éclat de la lumière sur les plateaux suit la phase (55 à 100 % de l'éclat d'origine ; 70 % si elle est couchée, pour que la scène reste lisible). Avant, la Lune de l'Archipel était derrière la caméra, jamais visible.
- Une note sous le réglage dit ce que montre le ciel (régime, hauteur et direction du Soleil, phase et position de la Lune, lever si elle est couchée).

**Arbitrages beau / réel** (le beau prime) :
- **Hauteur du Soleil compressée dans [3°, 25°]** (`3 + 22 (1 − e^(−h/22°))`) : un midi de juillet à 62° donnerait un sol plat sans ombre ; ici il garde les ombres longues de la rasante. Sous l'horizon le Soleil descend vers 0,5° pendant le crépuscule, puis c'est la nuit.
- **Azimut replié** : de −39° (soleil du soir, à gauche, comme l'ancien couchant) à +39° (soleil du matin, à droite), droit devant à midi (`39° × borné((180° − azimut)/60°)`), jamais derrière la caméra. Le ciel n'est pas dans le cadre des Dunes (la caméra regarde le sol, l'horizon est en haut de l'image) : seuls comptent l'ombre, la couleur et l'éclat. Aucun saut à midi (la fonction est continue).
- **Couleurs** : du couchant (soleil bas) à la rasante (soleil plus haut), sans « midi blanc » inventé : les deux préréglages existent déjà et sont beaux.
- **Nuit** : Lune levée → hauteur dans [10°, 30°] et éclat de `0,35 + 0,65 × fraction`, atténué près de l'horizon ; **Lune couchée** → le préréglage `lune` d'origine à moitié d'éclat (lumière d'étoiles) : **la scène reste lisible** (capture du 9/12, nouvelle Lune) ; la nouvelle Lune garde 35 % de l'éclat.
- **Archipel** : la direction de la lumière du décor **n'est pas** celle de la Lune réelle ; la Lune dessinée est placée à l'écran (azimut replié, hauteur compressée au-dessus de l'horizon de l'image ; elle suit le cadre, la caméra ne faisant que dériver doucement autour de la pile : une Lune tenue fixe dans le monde sauterait à chaque recalcul), la lumière garde la direction qui montre le mieux les plateaux (avant gauche). Disque de 1,7° de rayon (le vrai serait trois fois plus petit).
- **Écarté** : un disque solaire dans les Dunes (jamais dans le cadre) ; l'orientation réelle de la caméra ; la parallaxe au-delà de ce que donne SunCalc.

### A2 — Photo sans les commandes

- **Photo sans les commandes (A2).** Un bouton « appareil photo » est posé **immédiatement avant le bouton Réglages** dans les quatre briques (même icône, même info-bulle « Photo : enregistrer la scène seule, sans les commandes (P) ») et la touche **P** fait la même chose (sans Ctrl ni Cmd). L'image est le canevas de la scène seul : les commandes sont des éléments HTML posés par-dessus, elles n'y sont jamais. La copie est prise **dans la même tâche que le dessin** (le tampon WebGL n'est pas gardé), à la définition du canevas affiché (celle que l'appareil a retenue : densité de pixels plafonnée, baisse automatique de définition comprise). Fichier PNG nommé `voyages-<brique>-<scène>-AAAA-MM-JJ-HHhMM.png` (date et heure de l'appareil, aucune donnée personnelle) par un lien `download` ; message « Image enregistrée » dans la bulle de la page. En pause, la scène est redessinée à l'état courant avant la copie. Comparé à Nimbus : même idée (copie du canevas du ciel et de sa couche d'effets, PNG nommé lieu-date-heure) ; le double toucher de Nimbus qui masque l'interface n'est pas repris, parce que le toucher sert ici aux gestes (les commandes s'effacent déjà seules après quelques secondes de calme). Ici : `SABLE.creer(...).photo()` (promesse, résolue dans `image()` juste après `dessiner`), `bPhoto` dans la pilule de droite ; l'anneau de l'outil est effacé le temps de l'image ; le nom dit la scène (`dunes`, `archipel`). Le `max-width` du titre est resserré pour laisser la place du bouton à 390 px.

### A3 — Phase à deux lobes pour la poussière et la brume : **écartée**

**Essai** : la poussière éclairée (`FS_AIR`) et le voile de perspective aérienne (`voile`) utilisent un Henyey-Greenstein simple (g = 0,72). J'ai remplacé la phase par celle de Nimbus (lobes 0,76 et −0,26 plus un second couple, `p / (p + 0,25)`, d'après `lightest/clouds`, MIT) derrière un uniforme, et comparé **le même instant figé** à trois réglages (avant ; échelle 1 ; échelle 2) avec la poussière à 160 %, au couchant réel à contre-jour (16 h 30) et en lumière rasante (`cmp-ph1.png` et `cmp-ph2.png` du bloc-notes du lot 5). **Résultat** : à contre-jour le lobe avant (0,76 contre 0,72) est quasi identique, et le lobe arrière ne sert qu'avec le Soleil du côté de l'œil, que le cadrage évite ; à l'échelle 1 le lointain devient plus gris et perd le dégradé chaud de l'horizon, à l'échelle 2 un voile blanchâtre couvre tout. Pas visiblement meilleur : **non intégré**, code retiré (`sable-glsl.js` n'a plus que le disque de lune et sa lumière).

### Vérification

`verif.js` (Dunes et Archipel, 390 × 844 et 1280 × 800, photo en marche et en pause) : **zéro erreur console, zéro requête réseau**. Instants essayés : 17/12 à 16 h 30 (couchant), à 12 h, à 8 h 45 (matin) et à 19 h 30 (nuit, premier quartier) ; 9/12 à 20 h (nouvelle Lune couchée) ; 14/07 à 13 h (plein été) ; Archipel les 17/12 (46°), 24/12 (12°, presque pleine) et 9/12 (couchée), en paysage et en portrait. Poids : +35 Ko au fichier autonome (538 603 → 573 985 octets). Les Dunes en `couchant`, `rasante` ou `lune` restent comme avant. **Supposé, non mesuré** : la fluidité sur tablette ; l'orientation de la face lunaire dans l'hémisphère sud.

## Images générées (décembre 2026)

Sources : `sable-images.js` (nouveau, chargé avant `sable-glsl.js` par `index.html`), `sable-glsl.js`, `sable-suspendu-rendu.js`, `sable-moteur.js` ; `sable-autonome.html` reconstruit (script d'assemblage du lot 3). Images faites avec l'outil de génération d'images d'OpenAI (voir `voyages/IMAGES-GENEREES.md`), regardées une à une, puis retravaillées hors du dépôt (scripts du bloc-notes `images-sable-artifice/outils/`).

**Ce qui change (Archipel suspendu seulement)**
- **La mer de nuages** (`mer`) : une vue de haut d'une mer de nuages sous la lune, horizon au tiers de l'image, trouées à lueur orangée. Elle remplace le bruit de la brume **au fond seulement** (`merFond`, appelée par `ciel(d, true)` : le ciel dessiné derrière tout, et les flaques) : l'azimut est porté en largeur (≈ 162° par largeur, en miroir au-delà), la hauteur sous l'horizon en hauteur ; elle dérive très lentement ; teintée par la couleur de la lumière (`uSunCol`) et un peu de la lueur de l'abîme (`uGlow`). Les reflets sur le bronze et le voile de distance gardent la brume calculée (avec l'image partout : −20 % d'images par seconde). La Lune réelle, les étoiles et le ciel restent calculés.
- **Le bronze patiné** (`bronze`) : une plaque de bronze au vert-de-gris, rendue raccordable (mélange avec sa copie décalée d'une demi-taille), projetée sur trois plans (`bronzeTex`, une plaque ≈ 0,7 m) pour le mât, les bras, le cadre de la vitrine et les flancs des plateaux, et en plan pour leur fond sous le sable ; la rugosité suit la clarté de la plaque. La quille polie, le fer des chaînes, le sable, les strates de la vitrine, l'eau et les grains restent calculés.
- `uMerK` et `uBronzeK` valent 0 tant que l'image n'est pas décodée : on retrouve le rendu d'avant.

**Écartées ou laissées en temps réel**
- **Les Dunes, ciel et horizon** : pas d'image. Le ciel n'est presque jamais dans le cadre et la lumière suit quatre régimes (à l'heure, couchant, rasante, lune) : un horizon photographié serait faux trois fois sur quatre. Une première carte de hauteurs d'erg n'était qu'un réseau de lignes claires sur fond noir (pas un relief) : **écartée** (voir plus bas la seconde, intégrée).
- **Les strates de la vitrine** et le sable des plateaux : simulés et vivants, gardés.

**Le relief du désert lointain des Dunes** (`erg`, ajouté le même jour, seconde demande) : une carte de hauteurs d'une mer de dunes transverses (pente douce au vent, face d'avalanche courte), en gris, floutée (4 px), ramenée à 512 × 512, WebP 12 Ko. Elle n'est pas rendue raccordable : le mélange avec sa copie décalée doublait les crêtes ; elle couvre 110 m (en miroir au-delà, vers les bords et l'horizon). Elle remplace les cordons calculés dans `loin()` (le maillage du désert lointain, lu dans le nuanceur de sommets ; `uErgK` = 0 tant qu'elle n'est pas décodée), durcie (puissance 1,5, × 2,4) pour que les crêtes se lisent de loin ; l'éclairage reste calculé, donc juste aux quatre lumières. Les quelques crêtes enroulées « en vague » de l'image sont adoucies par le flou et, à cette distance, ne se voient pas. Gain : de longs corps de dunes à faces d'avalanche au lieu des cordons en dents de scie répétées (très visibles sous la lune). Planches : bloc-notes `images-sable-artifice/captures/planche-erg-1280.jpg` et `planche-erg-390.jpg`. Vérifié aux deux tailles, quatre lumières (`?date=2026-12-17T16:30:00+01:00` pour « à l'heure ») : zéro erreur, zéro requête ; cadence des Dunes (390 × 844, au couchant) 7,2–7,3 avant, 6,8–6,9 après (une lecture de texture par sommet, cinq sommets par point).

**Poids** : `sable-autonome.html` 573 835 → 676 802 octets (+103 Ko, +18 %) ; puis, avec le relief de l'erg (et sur la base enrichie entre-temps par Astronomy Engine), 828 859 → 845 835 octets (+17 Ko).

**Vérifié** (Chromium sans tête, SwiftShader, 390 × 844 et 1280 × 800, autonome et `index.html`) : Dunes (couchant, lune) et Archipel, zéro erreur console, zéro requête réseau ; les Dunes sont inchangées (écart moyen 1,7 à 3,7 niveaux sur 255 entre deux captures : l'animation). Cadence de l'Archipel (390 × 844, passages alternés) : 6,8–6,9 avant, 6,2–6,8 après. Captures et planches : bloc-notes `images-sable-artifice/captures/`. **Supposé, non mesuré** : la fluidité sur tablette.

## Lot 6, apports d'Astéria (17/12/2026)

Sources touchées : `sable-glsl.js`, `sable-moteur.js`, `ciel-reel.js` (réécrit, identique à celui d'`artifice`), `index.html` ; nouveaux : `astronomy.min.js` (Astronomy Engine 2.1.19, MIT), `lune-carte.js` (carte de la Lune), `LICENCE-astronomy-engine-MIT.txt` ; retirés : `suncalc-2.1.4.js`, `LICENCE-suncalc-BSD-2.txt`. `sable-autonome.html` reconstruit (script d'assemblage du lot 3).

### A1 — Astronomy Engine à la place de SunCalc, et les planètes
- **Une seule bibliothèque d'éphémérides** (détail, écarts mesurés et interface : `artifice/NOTES.md`, « Lot 6, apports d'Astéria »). Le Soleil et la Lune des **Dunes** (lumière « à l'heure ») et la Lune de l'**Archipel** viennent d'Astronomy Engine : écart avec SunCalc ≤ 0,014° dès 1° de hauteur, phase identique à 3 × 10⁻⁵ près. Les Dunes en `couchant`, `rasante` et `lune` restent comme avant. L'avis de SunCalc et son fichier de licence sont retirés ; la page cite Astronomy Engine (MIT).
- **Planètes dans l'Archipel** : Mercure, Vénus, Mars, Jupiter, Saturne, placées comme la Lune (azimut replié, hauteur compressée dans le ciel du cadre, qui suit la caméra qui dérive), en **points fixes et nets** (ni scintillement ni aigrettes) à la teinte de chacune, plus vifs que les étoiles de l'Archipel sans crier (éclat compressé d'après la magnitude : Vénus 1,9 contre 1,6 pour les plus brillantes étoiles), ternis près de l'horizon ; jamais sur le disque de la Lune (repoussées à 3,4 rayons). Le réglage « La Lune et les planètes : réelle / d'origine » les montre ou les retire.
- **Dunes la nuit : pas de planète dessinée.** Le ciel n'est pas dans le cadre des Dunes (la caméra regarde le sol ; en haut de l'image il ne reste qu'une bande de brume de quelques degrés, sans étoiles) : y poser Vénus ou Jupiter serait un point dans la poussière, à la hauteur de l'horizon. Les Dunes ne gagnent donc que la bibliothèque unique, et une Lune de la nuit calculée par Astronomy Engine.

### A2 — Lune aux vraies mers
- La Lune de l'Archipel lit la **carte réelle** `lune-carte.js` (512 × 256, niveaux de gris, mipmaps) au lieu des neuf taches gaussiennes. La matrice qui passe de l'écran (x à droite, y vers le zénith, z vers l'œil) au repère lunaire vient du pôle et du méridien d'origine IAU d'Astronomy Engine (libration et axe exacts) ; la direction du Soleil dans ce repère donne la phase et le bord éclairé (plus d'angle parallactique). Albédo `0,1 + 1,05 t^1,25`.
- Crédit, mot pour mot : « Cartes des planètes, de la Lune et du Soleil • Solar System Scope, CC BY 4.0 • https://www.solarsystemscope.com/textures/ » ; carte dérivée (réduite, niveaux de gris), ce que dit la page.

### Poids et vérification
- `sable-autonome.html` : **676 802 → 828 859 octets (+152 Ko)** : Astronomy Engine +116 Ko, carte de la Lune +47 Ko, code +3 Ko, moins SunCalc (19 Ko).
- Chromium sans tête (SwiftShader), fichier autonome, 390 × 844 et 1280 × 800 : Dunes et Archipel avec `?date=2028-03-28T22:30:00+02:00` (Vénus, Jupiter, croissant) : **zéro erreur ou avertissement console, zéro requête réseau**. Captures avant / après : `apports-asteria/captures/` du bloc-notes (hors dépôt).
- Non vérifié : la cadence sur tablette ; l'orientation de la face lunaire dans l'hémisphère sud.

## Plan croisé, vagues 2 et 3 (20/12/2026) : le ciel de Nimbus, la sortie son commune, le juge de qualité commun

Sources touchées : `sable-glsl.js`, `sable-moteur.js`, `sable-son.js`, `sable-page.js`, `index.html` ; retirés (doublons des briques) : `astronomy.min.js`, `lune-carte.js`, `ciel-reel.js`, `LICENCE-astronomy-engine-MIT.txt`, désormais lus dans `../ciel/` (mêmes octets, `ciel-reel.js` en est la version augmentée) ; nouveaux chargements : `../gl/gl.js`, `../ciel/ciel-gl.js`, `../qualite/qualite.js`, `../son/sortie.js`. Avant/après : bloc-notes `croise/v2/Y/`.

### Le ciel des Dunes (vague 2, n° 8)
- **Le voile beige est remplacé par le ciel de Nimbus** (brique `ciel`, `CIEL.creer` sur le même contexte WebGL : `VGL.creer` sur ce canevas rend le contexte déjà ouvert ; une seule garde de perte de contexte, celle du sable). Rendu en lumière linéaire à la définition de l'image, avec la caméra des Dunes, au début de chaque image ; il passe ensuite par le halo, la profondeur de champ et le tirage du sable (ACES), comme le reste. Soleil, Lune (carte, phase, libration), étoiles et planètes réels, à l'heure de l'appareil.
- **Le regard se relève** (préréglages `camCiel`, utilisés seulement quand le ciel est là) : le ciel occupe le haut de l'image (un cinquième environ) ; sans la brique, l'ancien cadrage.
- **Orientation** : le monde des Dunes tourne d'un cap `psi` pour que le Soleil (la Lune la nuit) tombe où le cadrage le voulait (±39°, jamais derrière la caméra) ; le ciel ne tourne jamais d'un coup (3° par seconde au plus, par exemple au passage du jour à la nuit lunaire).
- **La lumière est lue dans le ciel** (`mesurerCiel`, toutes les 10 s : quatre petits rendus 8 × 8 en flottants, zénith, horizon côté Soleil et à l'opposé, disque du Soleil) : couleur du Soleil (racine de sa luminance pour que le couchant garde sa teinte sans éteindre les Dunes), ciel des faces tournées vers le haut, horizon, ombres qui reçoivent la lueur de l'horizon quand le Soleil est bas, rebond chaud. La nuit garde la lumière de lune d'origine, un peu plus bleue et moins exposée (0,86 au lieu de 1,35) ; une vision de nuit désature le sable vers le bleu sans toucher au ciel (`uNuit`, dans la composition).
- **Hauteur de la lumière** : celle du Soleil vrai jusqu'à 12° (relevée à 4° au ras de l'horizon), puis infléchie vers 25° (les ombres longues sans midi plat) ; le Soleil n'est dans le cadre que bas sur l'horizon, où les deux hauteurs se confondent ; couché, il éclaire encore à ras quelques minutes (jusqu'à −4°).
- **Le voile** prend la couleur du ciel de Nimbus à l'horizon dans la même direction (`voileF`, lue dans le rendu du ciel au même pixel : sous l'horizon, la brique rend la couleur de l'horizon) ; deux fois et demie moins dense ; le bout du désert lointain (42 à 84 m) s'y fond. Le désert proche reçoit des **mégarides** (λ ≈ 2,4 m, gauchies, effacées sous le pixel) : le plat entre le champ et les cordons n'est plus une nappe uniforme. Air du désert : turbidité 1,25.
- **Couchant, rasante, lune** gardent leur lumière d'origine et reçoivent un ciel accordé (Soleil à 1,5°, à 6,5°, nuit avec une Lune gibbeuse à la place de la lumière).
- Coût : un passage plein écran de plus (le ciel), sous SwiftShader 390 × 844 sans écart mesurable sur la cadence (bruit de mesure ±30 %). Non mesuré sur tablette.

### Son (vague 3)
- `sable-son.js` passe par `SORTIE_AUDIO` (réglages neutres, ajustement −0,85 dB, le rattrapage du compresseur au repos). Mesure hors ligne (bruit rose et sinus de −30 à −4 dB) : **écart ≤ 0,05 dB** tant que le son direct ne dépasse pas 0 dBFS ; au-delà, le limiteur coupe ce qui aurait écrêté (crête +3,8 → −0,6 dBFS, −1,1 dB efficace). Le son n'a pas été écouté.

### Qualité (vague 3)
- Le juge d'origine (baisse tôt, au plus deux fois, jamais de remontée) est remplacé par `QUALITE` (baisse **et** remonte, mémoire par appareil). Niveaux du sable : définition 1 (beau), 0,8 (normal), 0,64 (éco), puis la brique baisse encore jusqu'à ×0,8. Départ prudent sur téléphone (normal). Sous automate, pas de jugement (`?qualite=essai` le force) : vu descendre de normal à éco puis ×0,8 sous SwiftShader (11 i/s).

### Vérifié
- Chromium sans tête (SwiftShader), autonome, 390 × 844 et 1280 × 800 : Dunes aux quatre lumières (`?date=2026-12-20T09:25`, `12:45`, `16:45`, `21:30`), les trois préréglages, Archipel, réglages, photo, geste : 0 erreur, 0 requête réseau ; perte de contexte forcée puis retour : le ciel revient.

## Réserves de livraison (23/12/2026) : bronze de l'Archipel, midi et nuit des Dunes

- **Colonnes de l'Archipel « en fûts réguliers »** : sans objet, elles ont disparu au lot 3 bis (l'Archipel suspendu).
- **Bacs et mât « maquette »** (`sable-suspendu-rendu.js`) : les bacs étaient des boîtes à faces planes d'un brun uni. Façades galbées (`galbe`), boudin poli et billes aux coins, tourillons, mât mince à bagues tournées (`bague`), colliers, épi, lest en poire. Le métal reflète enfin la nuit (`refletMetal` : ciel sombre, bande d'argent à l'horizon, lueur de la lune, mer de nuages floutée selon la rugosité, braise de l'abîme) ; vert-de-gris mat dans les creux, bronze clair le long des arêtes usées (partie décimale de la matière du sommet), fond des bacs rayé par le sable. Crénelage des bords fins inchangé (pas de lissage dans l'image HDR).
- **Midi pâle** (`lumiereDunesCiel`, `FS_LOIN`) : lumière plus rasante (19° au plus au lieu de 25°), moins de lumière diffuse, pose plus courte et voile plus léger quand le Soleil est haut ; le désert lointain porte ses ombres (cinq pas vers la lumière dans la même carte de hauteurs) et ses creux s'assombrissent.
- **Nuit plate** : la Lune éclairait jusqu'à 40° de hauteur ; elle reste entre 7° et 19°, plus vive, et les ombres sont bleues et profondes. Couchant, rasante et lune (préréglages) gardent leur lumière ; ils reçoivent seulement les ombres du désert lointain.
