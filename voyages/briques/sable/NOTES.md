# Le sable — notes de fusion (lot 3, 08/12/2026)

Ouvrir `index.html` (scripts séparés) ou `sable-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police, aucune image. JavaScript simple (pas de modules ES), dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `sable-noyau.js` | la simulation, sans DOM : champ de hauteur 320 × 200, avalanches, vent, grains, gestes, état chaud ; une seule fonction `SABLE_NOYAU`, lancée dans un worker (sa source) ou dans la page (repli) | 58 Ko |
| `sable-chaud.js` | deux paysages déjà formés (Dunes : 1 min de sable, Archipel : 5 min), compressés | 259 Ko |
| `sable-glsl.js` | tous les nuanceurs : relief, terrain, désert lointain, ciel, grains, air, halo, composition | 29 Ko |
| `sable-son.js` | le son du sable, fabriqué sur l'appareil, et le souffle au micro | 12 Ko |
| `sable-repli.js` | sans WebGL2 : le même sable vu de dessus, en canevas 2D | 4 Ko |
| `sable-moteur.js` | le moteur : worker, images, rendu WebGL2, doigt, caméra ; API `SABLE.creer(hôte, réglages)` | 38 Ko |
| `sable-page.js` | la page : scènes, outils, réglages, son, micro, immersion, mémoire des réglages | 12 Ko |
| `index.html` | la page et sa feuille de style | 13 Ko |
| `sable-autonome.html` | tout ce qui précède dans un seul fichier | 424 Ko |

Aucune bibliothèque tierce n'est incluse (pas de fichier LICENCE à joindre). Pour les essais : `window.__sable` (état, cases du champ, projection à l'écran) et un paramètre de diagnostic `?sans=terrain,halo,air,grains,relief,loin,ciel,compo,envoi,calcul` qui saute des passes pour mesurer leur coût ; `?scene=archipel` et `?lumiere=rasante|lune` ouvrent directement une scène ou une lumière. Crédits et provenance : `voyages/CREDITS.md`, section « Lot 3 — sable ».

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
- **L'Archipel refait** : les terrasses deviennent des **colonnes de grès lissé** (strates fines et souples, rebord arrondi, pied évasé, un épaulement plus bas qui recueille le sable) qui montent d'une **mer de nuages** argentée par la lune, avec une lueur chaude dans les trouées ; la brume est intégrée exactement le long du rayon (densité exponentielle en hauteur) et le fond y tend vers la même couleur, si bien que le bord du champ disparaît ; ciel étoilé, voie lactée diffuse, lune. Les terrasses en blocs de v1/v3 posées sur un socle commun ne sont pas gardées : vues de profil elles faisaient un plateau de jeu.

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
- **L'Archipel est moins abouti que les Dunes.** Les colonnes de grès et la mer de nuages forment une nuit cohérente, mais les colonnes restent un peu régulières (des fûts, surtout en portrait où la caméra voit leurs flancs éclairés par la lune) ; leur forme vient d'un socle procédural, pas d'une érosion.
- **L'évolution à long terme des Dunes** : le filet bâtit des cônes, le vent les étire lentement en dunes ; il faut des dizaines de minutes pour qu'une vraie dune de vent se forme, et les grands cônes montrent un peu l'anisotropie de la grille (arêtes en pyramide). L'état chaud ne dure qu'une minute, pour garder les cordons sinueux du départ ; « Nouveau paysage » repart d'un relief neuf.
- **Les réglages du sable sont fins** : nappe de 5 cm, reptation faible, gouvernance de la déflation, restitution du filet ; ils ont été choisis par mesures sous Node sur 8 à 20 min et à l'œil, pas sur des heures.
- **Les grains** : 16 000 au plus (au-delà, les nouveaux ne naissent pas) ; à cadence très basse, leur traînée suit la vitesse au moment de l'image reçue.
- **La première touche** sur une interface effacée la réveille et agit aussi sur le sable (même convention que le feu).
- **`DecompressionStream`** est nécessaire pour l'état chaud ; sans lui, le paysage part du relief procédural (cordons), ce qui reste joli.
- Le worker « blob » en file:// marche dans Chromium ; ailleurs, la simulation passe dans la page (vérifié : elle tourne, plus lentement).
- `sable-chaud.js` est à recalculer si le noyau change de socle ou de format (outil `chaud.js` du lot, hors dépôt) ; un état chaud au mauvais format est ignoré sans erreur.

## Pour l'adapter plus tard à Fascinations (non fait dans ce lot)

`SABLE.creer(hôte, réglages)` rend `{ pointeur(phase, x, y), regler(o), action(nom), detruire() }`. Une machine ferait : `make(env)` → un `<div>` de la taille de `env.w × env.h` comme hôte ; `down/move/up` → `pointeur('bas'|'bouge'|'haut', x, y)` avec `regler({ outil: env.tool })` ; `ui()` → `regler(...)` ; `dispose()` → `detruire()`. Mieux : remplacer halo et ACES par `FKR.cabine`, brancher `FKR.veille`, et porter dans `s-sable3d.js` les briques qui lui manquent (relief à la définition du champ, air, grains filés, désert lointain, gestes, état chaud) plutôt que d'ajouter une machine de plus — voir `voyages/BRIQUES.md`, lot 3.
