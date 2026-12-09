# Le feu d'artifice — notes de fusion (lot 4, 09/12/2026)

Ouvrir `index.html` (scripts séparés) ou `artifice-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police, aucune image. JavaScript simple (pas de modules ES), dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `artifice-couleurs.js` | la couleur par la physique : sels (raies et bandes d'émission + continuum, ramenés dans la gamme par OkLab), corps noir (Planck × CIE) en table | 9 Ko |
| `artifice-glsl.js` | tous les nuanceurs : segments doux, effacement de la persistance, somme, fumée, halo, décor cuit, composition | 27 Ko |
| `artifice-sim.js` | la simulation, sans DOM : étoiles (tableaux typés), recettes, bombes, émetteurs, groupes de lumière, fumée, ce que voit l'œil | 29 Ko |
| `artifice-catalogue.js` | les 37 pièces (cinq familles) et leurs recettes d'étoiles | 40 Ko |
| `artifice-spectacle.js` | le spectacle automatique sans fin (tableaux tirés, respirations, final, silence) | 11 Ko |
| `artifice-son.js` | le son, fabriqué sur l'appareil, avec le retard de la distance | 13 Ko |
| `artifice-moteur.js` | la vue, le rendu WebGL2, le régulateur de qualité, le repli 2D ; API `ARTIFICE.creer(hôte, réglages)` | 30 Ko |
| `artifice-page.js` | la page : décors, catalogue et vignettes, gestes, réglages, son au premier geste, interface qui s'efface | 19 Ko |
| `index.html` | la page et sa feuille de style | 12 Ko |
| `artifice-autonome.html` | tout ce qui précède dans un seul fichier | 186 Ko |

Aucune bibliothèque tierce n'est incluse (pas de fichier LICENCE à joindre). Paramètres d'essai : `?decor=remparts`, `?spectacle=0`, `?prechauffe=0`, `?qualite=legere|normale|fine`, `?rendu=2d` (force le repli). Pour les bancs : `window.__artifice.M` (`etat()`, `tirer(id, x, y)`, `tirerMonde(id, o)`, `regler(o)`, `sim`, `spectacle`, `_decor(x, y)` : le décor cuit en un pixel ; `sim._dbg()` : les tableaux des étoiles), crochets inactifs hors des bancs. Crédits et provenance : `voyages/CREDITS.md`, section « Lot 4 — feux d'artifice ».

## Inventaire des neuf archives (avant fusion)

Lu dans le code de chaque archive (moteurs, nuanceurs, catalogues, partitions, son). Toutes viennent de la plateforme arena.ai ; aucune n'a de licence.

### Famille A (matin) — deux bases en canevas 2D

| | `create-immersive-digital-fireworks` | `…_1` |
|---|---|---|
| Rendu | canevas 2D : dégradé de ciel, 180 étoiles, crête de montagnes, éclairs en dégradés radiaux, traînées en `lineTo` de l'historique des positions, plan d'eau avec reflets des éclairs écrasés (ellipses) et des étoiles | canevas 2D en mode `lighter`, persistance par un voile noir translucide à chaque image, étoiles en disques, traînées en lignes |
| Pièces | 20 aux noms longs : pivoines (rubis, cobalt et émeraude), chrysanthème à pistil, grand palmier, saule kamuro, Saturne et cœur perlé, double anneau, cœur, crossette diamant, comète diadème, queue de cheval, serpents siffleurs, fontaine volcanique, cascade, soleil tournant, chandelle romaine, marron d'air, œufs de dragon, poissons d'argent, strobe, étoiles fantômes « aurore » | 20 : pivoine, chrysanthème, saule, palmier, anneau, cœur, crossette, comète, comète dorée, sirène, cascade, fontaine, soleil, chandelle, pétard, rafale, crépitement, tourbillon de braises |
| Spectacle | partition en actes nommés (« L'Étoile solitaire et le Saule millénaire », « L'Éveil terrestre »…) | spectacle recomposé à chaque boucle avec de nouvelles positions, silences et salves |
| Son | synthèse : départ, éclat, crépitement | idem, plus simple |
| Réglages | modales (réglages, crédits, catalogue) | catalogue, crédits |
| Beau | le récit en actes ; la recomposition à chaque boucle | la persistance par voile (simple, efficace en 2D) |
| Raté | points et disques, pas de halo, couleurs à la main, eau plate | idem ; traînées anguleuses |

### Famille B (midi) — « Nocturne » (`digital-fireworks-display-creation_1`, `_2` presque vide)

`public/spectacle.html`, 78 Ko autonome : WebGL2 (aides adaptées de twgl.js, MIT), étincelles en quadrilatères **étirés selon la vitesse** (flou de mouvement, cœur et corps gaussiens), fumée en bouffées au bruit de valeur éclairées par 8 lumières, décor peint une fois au canevas (dégradé, 190 étoiles, lune, rive, lumières de la ville et leurs reflets, berges) et posé en texture ; l'eau : bandes scintillantes et traînée de lune. **36 « boîtes »** en six familles (sphériques, saules, anneaux et figures, palmiers et comètes, sol et eau, pétards) avec noms d'emballage et vignettes dessinées ; spectacle de 84 à 92 s en boucle avec barre de progression et chapitres ; **« coffret »** : on pose des pièces dans le ciel (marqueurs), on les tire ensemble ; régulateur de qualité ; repli 2D ; icônes Lucide (ISC) ; son synthétisé.
- Beau : le flou de mouvement des étincelles ; la boutique (vignettes, familles) ; l'ouverture « déjà en cours » ; le soin de l'interface.
- Raté : pas de halo, image 8 bits, couleurs choisies à la main, aucune persistance au-delà du flou, eau en bandes.

### Famille C (16 h 46) — « Étang de la Forge » (`digital-fireworks-simulator-development` et `_1`, identiques)

WebGL2, `engine.ts` 1 207 l., `catalog.ts` 1 181 l. : étoiles en `gl.POINTS` (cœur, halo, **aigrettes en croix**), **deux tampons de persistance** (court et long) effacés par un voile noir, halo à trois niveaux (réductions à 5 lectures), composition sur **une photo** (`etang-nuit.jpg`, non reprise) éclairée par six éclairs, reflet dans l'eau en miroir autour de l'horizon avec ondes (psrdnoise), fumée en points, tremblement de caméra sur les gros éclats ; lieux : trois barges, jetée, roseaux ; **46 effets** (dont rideau, éclair de bassin, mitraillette, chapelet, diadème, araignée, brocart, spirale) ; spectacle de 214 s en sept actes (La veille, L'appel, Retombées, Le rivage, Figures, Ampleur, Braises) ; Planck × CIE à 20 nm, sels Sr, Ca, Na, Ba, Cu, K, Mg, Ti ; One Euro pour la visée ; Wake Lock, vibration ; livrable HTML.
- Beau : la persistance en deux vitesses (la vraie persistance rétinienne) ; les barges et la jetée ; le rythme en actes ; le catalogue très riche.
- Raté : points carrés possibles et tailles de points limitées sur mobile, traînées en pointillés dès que la cadence baisse (des points, pas des segments), effacement par voile qui laisse des fantômes en 8 bits, tout repose sur une photo.

### Famille D (la plus récente) — « Ciel d'artifice » (`…_2` = `…_4`, puis `…_3`, la plus évoluée ; `backup_round2/` = `_2`)

Moteur « 3D » à caméra fixe (perspective `CAM_DIST`, `CAM_Y`) : 6 800 particules en tableaux typés, traînées = **historique de 10 positions** échantillonnées, rubans construits sur le processeur (jusqu'à 26 000 segments × 6 sommets × 12 flottants envoyés à chaque image), têtes en sprites gaussiens, fumée en bouffées éclairées par 16 lumières (psrdnoise par pixel), **décor procédural en un nuanceur** (« La Baie des Remparts » : mer, pont à cinq arches, citadelle, village, montagnes ; `_3` ajoute « L'Amphithéâtre minéral » : carrière, gradins, piliers, pins, sol de sable), eau en miroir écran avec déformation empirique et reflets des lumières, halo en pyramide à 13 lectures avec moyenne de Karis, ACES, exposition automatique, Planck × CIE et raies des sels. **50 effets** en `_3` (dont super-nova, salamandres, perles opalines, candélabres, éventail minéral, tempête de sable, cascade de falaise, brasier antique, mitraille de granit, apothéose) ; deux spectacles d'environ 160 s en six tableaux ; **son très travaillé** (délai par la distance, absorption, convolution procédurale par lieu, compresseur, vibrations) ; tiroir de catalogue avec emballages en SVG ; export HTML.
- Beau : l'éclairage du décor et de la fumée par les éclats ; les deux lieux ; le son ; la variété des modes d'étoiles (strobe, feuille, poisson, bourdon, crépitement, crossette, rebond, saule qui sème des paillettes) ; les chapitres.
- Raté : traînées en lignes brisées à 10 sommets (anguleuses, et lourdes à envoyer), plafond de 6 800 particules (un final maigre), délai du son de 0,1 à 0,45 s pour des éclats à plusieurs centaines de mètres, psrdnoise par pixel de fumée (coûteux), miroir d'eau empirique.

## Ce qui vient d'où

Le code des archives n'a pas de licence : rien n'en est copié tel quel ; tout est réécrit en JavaScript simple, dans une autre architecture. Ce qui est repris, ce sont des idées, des noms et des nombres (détail dans `CREDITS.md`).

- **De D** : la scène en mètres vue par une caméra fixe en perspective ; l'idée d'éclairer le décor et la fumée par les éclats ; la fumée en bouffées éclairées ; deux lieux, l'un sur l'eau, l'autre à sec ; les sels par leurs raies ; les spectacles en tableaux nommés ; l'architecture du son (délai, absorption, convolution procédurale par lieu, compresseur) ; les modes d'étoiles et leurs gestes (saule qui sème, crépitant qui claque en fin de vie, crossette en quatre, strobe, poisson, bourdon, bombe à éclats multiples).
- **De C** : la persistance en deux tampons (courte et longue) — reprise comme idée et refaite ; les barges, la jetée, les roseaux (ici dessinés, pas photographiés) ; le miroir autour d'une ligne d'eau ; les actes, les silences, le final qui éclaire l'eau ; le catalogue (cascade, chandelles, mitraille, marron, bengale, mine).
- **De B** : le flou de mouvement des têtes d'étoiles ; la boutique devenue catalogue à vignettes dessinées par famille ; l'ouverture déjà en cours ; le repli 2D.
- **De A** : la liste classique des pièces ; la recomposition du programme à chaque boucle ; la persistance par voile pour le repli 2D.

## Briques réutilisées

- **`briques/feu`** : le halo en pyramide (`FS_BAS`, `FS_HAUT` repris : 13 lectures, moyenne de Karis, remontée en tente ; ajoutés ici : un tramage et un gain d'entrée quand les cibles sont en 8 bits), les segments doux (profil gaussien ramené à zéro au bord, largeur minimale, énergie étalée sur la longueur — ici posés par le processeur), les listes de bandes des sels (SrCl/SrOH, CuCl), étendues ici (BaCl, CaCl/CaOH, potassium, mélanges), les conventions de page (titre, pilules, panneau, bulle, interface qui s'efface), le Wake Lock.
- **`briques/lave`** : la baisse de qualité « tôt, au plus N fois », désactivée sous automate ; la mémoire des réglages sous `try`.
- **Fascinations** (`app-unique`, 7baeae4) : `FKR.couleur.affichable` (gamme ramenée dans OkLab, réécrite), `FKR.courbeLottes` et `tonFilm` (courbe filmique qui blanchit les cœurs trop vifs, réécrites), le bruit rose de Paul Kellet (`bruits.js`), le hachage sans sinus (`fkgl.js`).

## Ce qui est écrit ici (les nouvelles briques)

**La persistance rétinienne par le mélange.** Deux tampons HDR (τ ≈ 0,085 s et 0,5 s, réglables). À chaque image, l'effacement se fait par le mélange seul (`dst × e^(−dt/τ) − ε`, équation `REVERSE_SUBTRACT`, facteur `CONSTANT_COLOR`) : pas de lecture, exact à toute cadence, et le −ε empêche les fantômes qui restent collés en 8 bits. Chaque étoile y dépose le **segment parcouru depuis l'image précédente**, d'énergie `dt/τ` étalée sur sa longueur : une étoile immobile atteint son éclat, une étoile rapide trace une traînée continue — sans historique de positions et quelle que soit la cadence (là où C déposait des points et D des lignes brisées à dix sommets). Les têtes nettes sont dessinées par-dessus, avec un flou de mouvement court (idée de B).

**Les étoiles et leurs recettes.** Une simulation en mètres (traînée linéaire + quadratique, pesanteur, vent qui forcit avec l'altitude et entraîne d'autant plus que l'étoile est lente), 30 000 étoiles au plus, retirées par échange (aucun parcours de cases mortes). Une recette dit tout d'une sorte d'étoile : persistance courte ou longue, **sillage d'étincelles semées le long du segment parcouru** (continu même à 6 i/s), paillettes à retard (elles s'allument un instant après avoir été semées), scintillement, stroboscope, poisson, abeille, refroidissement du charbon selon le corps noir (l'or rougit et pâlit), fin en crépitement (un éclat blanc, trois grains, un claquement) ou en crossette. Au-delà de 40 % du plafond, les étincelles de sillage s'éclaircissent progressivement (au carré), au-delà de 85 % elles ne naissent presque plus, et la fumée s'éclaircit au-delà de 60 % du sien : le final reste fluide. Les étincelles de sillage n'ont pas de tête : elles ne sont déposées que dans la persistance longue (elles bougent à peine), ce qui divise presque par deux le remplissage au final.

**La lumière des éclats.** Chaque bombe est un groupe ; sa lumière est la somme de ses étoiles qui brûlent (barycentre, étendue, couleur) plus l'éclair bref de la charge. Les douze groupes les plus lumineux éclairent le décor (normale cuite, éclairage enveloppant, à contre-jour pour ce qui est devant les feux), l'eau (colonnes de scintillement) et la fumée ; le halo très large (1/16 de la définition) sert de lumière ambiante au ciel, aux nuages et au paysage. Un saule éclaire le lac en or pendant ses cinq secondes, un marron l'illumine d'un coup.

**La fumée.** Des bouffées qui grandissent, montent un peu et dérivent avec le vent (10 à 25 s) ; un éclat laisse un nuage de la forme de sa gerbe. L'éclairage est calculé sur le processeur (lumières des groupes, diffusion de Henyey-Greenstein : la fumée devant une lumière s'illumine) et comprimé pour qu'elle ne devienne jamais un nuage blanc ; dessinée à mi-définition, bord doux, texture de bruit périodique avec sa pente (pour un côté éclairé).

**Le décor cuit.** Une passe à deux sorties, une fois par taille d'écran : couleur sous la lune et occultation ; normale, émission, nature. Les couches sont placées à leur distance réelle et projetées par la même caméra que les feux (montagnes à 6 km, collines boisées à 1,8 km, rive et village à 760 m, barges à 350–430 m ; remparts à 300 m, prairie, foule) ; la jetée est trouvée par rayons (planches, pieux, lanterne), son reflet aussi.

**L'eau.** Les feux sont reflétés en miroir autour de la **ligne d'eau de leur profondeur** (exact pour un objet à la distance des barges : un plan d'eau réfléchit selon la profondeur de l'objet, pas selon l'horizon), le ciel et le paysage autour de la rive ; ondes en perspective (deux lectures d'une texture de bruit selon la distance), quatre lectures verticales pour l'allongement, Fresnel selon l'angle, colonnes de scintillement de chaque lumière sur les crêtes, colonnes des fenêtres du village et de la lune.

**Devant ou derrière, sans profondeur.** Les pièces posées sur les remparts sont devant le mur, les bombes derrière. Le signe de la largeur de chaque segment dit « devant » ; le nuanceur l'accumule dans l'alpha des tampons de lumière (effacé comme le reste) ; à la composition, le décor proche ne cache que la lumière qui n'est pas « devant ».

**Le spectacle sans fin.** Ouverture, cinq tableaux tirés parmi sept (dialogue gauche-droite, jardins d'or, géométries, nuit de couleurs, crépitements, rivière d'étoiles, embrasement de l'eau ou des remparts), deux respirations (une seule grande pièce), le bouquet final en quatre vagues (accélération ; batteries, bouquet et paires ; rideau de sept kamuros, crossettes et marrons ; le dôme final), puis neuf secondes de silence où la fumée dérive ; chaque cycle est un autre programme (jamais le même ordre deux fois de suite). Le spectacle s'ouvre déjà commencé (deux secondes jouées sans bruit).

**Le son.** Le retard réel de la distance (d / 343 m/s : environ 1,1 s pour un éclat à 380 m), l'affaiblissement et la perte des aigus avec la distance, le panoramique ; claquement, coup grave, roulement ; départ du mortier et sifflet ; crépitement fabriqué une fois ; chuintements des pièces au sol ; réverbération par convolution d'une réponse fabriquée pour chaque décor (le lac : retour de la rive et des montagnes ; les remparts : échos rapprochés) ; ambiance très basse (clapotis ou murmure) ; il s'allume au premier geste.

## Ce qui est mieux que dans les archives les plus récentes (famille D)

- **Les traînées** : continues et lisses à toute cadence (persistance par dépôt du segment parcouru), au lieu de lignes brisées à dix sommets échantillonnées toutes les 30 ms ; et 30 000 étoiles au lieu de 6 800, avec un budget qui garde le final fluide au lieu d'un plafond qui l'appauvrit.
- **Les saules et kamuros** : des étincelles semées tout le long du chemin parcouru, qui pendent 3 s et refroidissent du jaune à l'orange sombre ; ils retombent en voile au lieu de lâcher des grains épars.
- **La lumière** : chaque gerbe éclaire le paysage, la fumée et l'eau tant que ses étoiles brûlent (un saule dore le lac cinq secondes) ; la fumée garde la forme de la gerbe et s'allume quand une bombe éclate derrière elle.
- **L'eau** : reflets exacts pour la distance des tirs, longues colonnes de scintillement, reflets des fenêtres, de la lune et de la lanterne de la jetée ; dans D, un miroir à déformation empirique.
- **Le son** : le vrai retard de la distance (≈ 1,1 s) au lieu de 0,1 à 0,45 s, qui donne l'échelle du spectacle.
- **Le spectacle** : sans fin, un autre programme à chaque cycle, des respirations et un final en quatre vagues ; D jouait deux partitions fixes.
- **Les replis** : WebGL2 sans tampons flottants (8 bits), canevas 2D, contexte perdu puis rétabli ; D supposait les tampons flottants.
- **Ce que D faisait mieux et qui n'est pas repris** : un deuxième lieu « minéral » plus foisonnant (gradins, piliers, pins) et des pièces de fantaisie (salamandres, perles opalines, tempête de sable) ; ici deux décors plus sobres et des pièces classiques.

## Choix visuels

- Les couleurs : celles des sels, sans retouche à la main (raies et bandes + un peu de continuum, gamme ramenée dans OkLab) ; l'or, l'argent, le blanc du magnésium et les braises suivent le corps noir. Le bleu du cuivre est réellement peu lumineux : son éclat est un peu relevé.
- La courbe filmique de FKR (Lottes) blanchit les cœurs trop vifs sans virer de teinte : un rouge très lumineux pâlit vers le blanc comme sur une photographie, sans devenir orange.
- Les gerbes : environ 120 m de diamètre pour une bombe de 100 mm, de 150 à 200 m pour les grandes ; les saules et kamuros tombent lentement (vitesse limite de 6 à 9 m/s) et leurs étincelles pendent 3 s.
- Le cadrage : en portrait, la caméra cadre ±130 m à la distance des barges et monte un peu les éclats (jusqu'à ×1,35) ; en paysage, la focale vaut 1,15 fois la hauteur de l'écran (un éclat de 150 m au tiers haut). L'horizon est aux trois quarts (paysage) ou aux deux tiers (portrait, pour de longs reflets).
- Le halo est réglé bas (0,5) : il enveloppe sans noyer ; c'est la courbe filmique qui fait les cœurs blancs.

## Mesures

Mesuré dans Chromium sans tête avec **rendu GPU logiciel SwiftShader** (4 cœurs), `artifice-autonome.html` en file://, densité de pixels 1, qualité « normale », baisse automatique désactivée sous automate ; images par seconde comptées par `requestAnimationFrame`. Bancs dans le bloc-notes de la session (hors dépôt, `lot4/outils/`) : `pieces.js` (chaque pièce seule, capture à l'instant voulu, simulation en pause), `ui.js` (parcours par les vrais boutons), `tenue.js`, `cadence.js`, `moments.js`, `replis.js`, `sim-node.js`, `final-node.js`, `assembler.js` ; captures dans `lot4/captures/`.

**Cadence** (mesuré, SwiftShader) :

| | 390 × 844 | 1280 × 800 |
|---|---|---|
| Ciel calme (décor, ciel, eau, halo) | 20,8 i/s | 6,7 i/s |
| Spectacle courant | 13 à 19 i/s | — |
| Bouquet final, le lac : moyenne / minimum | 12,7 / 9,2 i/s | 4,4 / 3,5 i/s |
| Au pic du final (≈ 21 500 étoiles) | 9,6 i/s | 3,6 i/s |
| Bouquet final, les remparts : moyenne / minimum | 17,5 / 11,5 i/s | — |

Ces chiffres classent les scènes entre elles et avec les lots précédents (feu 5,2–12,8 i/s, sable 3,4–10,5 i/s sur le même banc) ; ils ne disent rien d'une tablette, dont la carte graphique fait en un instant ce que SwiftShader calcule sur le processeur. À cadence basse, la simulation est subdivisée (pas de 1/50 s au plus) et les traînées restent continues : on voit moins d'images, pas des pointillés.

**Simulation** (mesuré sous Node, un cœur) : une pièce seule coûte 0,004 à 0,6 ms par pas (kamuro : 12 000 étoiles avec ses paillettes) ; le bouquet final entier (spectacle + simulation + projection + lumières + fumée) : **1,35 ms par image en moyenne, 13 ms au pire** (l'instant où partent les sept kamuros), 21 500 étoiles au plus. Avant le resserrement du budget, le final montait à 32 000 étoiles et 8 i/s (390 × 844) ; avec les sillages éclaircis au-delà de 40 % du plafond (30 000), 21 500 au plus.

**Le catalogue** (mesuré) : les 37 pièces tirées seules et capturées aux deux tailles (`cat-390-*.png`, `cat-1280-*.png`, planches `planche-390-*.png`, `planche-1280-*.png`) ; par l'interface (catalogue → famille → carte, qui tire un essai, puis toucher le ciel), **73 tirs sur 73** aux deux tailles et dans les deux décors (au doigt à 390 × 844, à la souris à 1280 × 800 ; la bombe sur l'eau est indisponible sur les remparts, comme voulu). Garder le doigt : une salve (5 à 6 bombes en l’air après 2,5 s). Fichiers séparés (`index.html`) et fichier autonome : mêmes résultats, aucune erreur, aucune requête.

**Tenue** (mesuré) : à 390 × 844, 5 min réelles, deux cycles de spectacle (ouverture, cinq tableaux, respirations, final, silence, puis un autre programme) : aucune erreur, aucune requête ; les émetteurs et actions différées reviennent à zéro après chaque tableau ; les étoiles retombent à quelques dizaines entre deux tableaux ; la fumée reste sous 1 500 bouffées ; le son actif sans erreur, au plus 73 voix. Avec le code final : à 390 × 844, 4 min (un cycle complet et le début du suivant) : 14 à 19 i/s dans les tableaux, **10,3 i/s au plus bas du final** (21 400 étoiles), aucune erreur, aucune requête, fumée au plus 1 108 bouffées ; à 1 280 × 800 sur les remparts, 3 min : 6,9 à 9,1 i/s du début à la fin (la simulation suit alors environ 0,8 fois le temps réel), 15 300 étoiles au plus, aucune erreur. Le régulateur n'a pas baissé la qualité (il est désactivé sous automate).

**Page** (mesuré, aux deux tailles) : aucune erreur console, aucune requête réseau (le seul message est l'avertissement « GPU stall due to ReadPixels » du pilote, provoqué par les captures du banc, déjà présent aux lots 1 à 3) ; le son s'allume au premier geste (au doigt, au relâcher : le navigateur ne l'autorise pas plus tôt) ; pause : le temps s'arrête, l'image se fige sans s'effacer ; onglet caché : le temps reste figé ; l'interface s'efface après 6 s ; aller au final, autre programme, réglages : vérifiés.

**Replis** (mesuré, 390 × 844) : `?rendu=2d` et WebGL2 refusé : canevas 2D (traînées additives, voile, reflet), 34–38 i/s, aucune erreur ; sans `EXT_color_buffer_float` : tampons 8 bits, lumière divisée par six, halo tramé, 15–18 i/s, aucune erreur (`repli-*.png`).

**Contexte perdu** (mesuré, `WEBGL_lose_context`) : le rendu s'arrête, puis tout est reconstruit au retour (extensions redemandées, cibles, décor recuit) ; une pièce tirée ensuite s'affiche, aucune erreur.

**Captures** (bloc-notes, `lot4/captures/`) : les meilleures sont `moment-lac-1280-28.png` (rideau de kamuros au-dessus de la cascade, le lac doré), `moment-lac-1280-16.png` (couleurs et fumée éclairée), `moment-lac-390-22.png`, `moment-remparts-1280-22.png`, `cat-390-kamuro.png`, `cat-390-saule.png`, `cat-1280-coeur.png`, `cat-1280-saturne.png`, `cat-390-coeur.png`, `cat-1280-cascade.png` ; planches `planche-390-a.png`, `planche-1280-a.png`, `planche-1280-b.png`.

**Supposé, non mesuré** : la fluidité sur une vraie tablette Android ; le son à l'oreille ; la perte du contexte provoquée par le système (mise en arrière-plan) plutôt que par l'extension.

## Ce qui reste fragile

- **Aucune mesure sur tablette.** SwiftShader calcule tout sur le processeur : les chiffres classent les scènes entre elles, ils ne prédisent pas un Android réel. Le coût qui grandit au final est le remplissage des segments (un quadrilatère par étoile, deux fois pour les têtes) et la simulation sur le fil principal (30 000 étoiles au plus) ; sur une tablette modeste, le régulateur baisse la définition et la densité, tôt, au plus trois fois.
- **Le reflet des feux est exact pour la distance des barges seulement** : un éclat plus proche ou plus lointain se reflète un peu trop haut ou trop bas (quelques pixels) ; les ondes le cachent. Les objets proches (jetée) ont leur reflet cuit à part.
- **« Devant » sans profondeur** : une étoile « devant » laisse aussi passer ce qui est derrière elle au même pixel (rare : une bombe qui éclaterait juste derrière une fontaine posée sur un mur).
- **Sans tampons flottants** (`EXT_color_buffer_float` absent), la lumière est stockée divisée par six en 8 bits, avec un tramage du halo : vérifié sans erreur, un peu plus grenu et un peu plus jaune dans les ombres.
- **Le son n'a pas été écouté** (banc sans sortie audio) : vérifié qu'il s'allume au premier geste (au doigt, au relâcher), que les voix restent sous 70, sans erreur. Le délai réel (≈ 1,1 s) est voulu ; il peut surprendre au premier toucher.
- **Les figures (cœur, étoile)** sont planes et tournées vers l'œil (±20°) : vues de biais, elles se déforment comme dans le ciel.
- **Le budget du final** : au-delà de 40 % du plafond, les sillages s'éclaircissent ; un final très dense est donc un peu moins pailleté que les mêmes pièces tirées seules.
- **Le contexte WebGL perdu** est reconstruit au retour (vérifié par l'extension `WEBGL_lose_context`) ; les traînées en cours sont perdues ; non éprouvé sur un appareil réel.
- **Le repli 2D** (sans WebGL2) est simple : traînées en lignes additives, voile pour la persistance, reflet en miroir, silhouette de collines ; pas de décor détaillé ni de fumée.

## Pour l'adapter plus tard à Fascinations (non fait dans ce lot)

`ARTIFICE.creer(hôte, réglages)` rend `{ tirer(id, x, y), tirerMonde(id, o), regler(o), etat(), vue(), sim, spectacle, son, detruire() }`. Une machine ferait : `make(env)` → un `<div>` hôte ; `down` → `tirer(pièce, x, y)` ; `ui()` → `regler(...)` ; `dispose()` → `detruire()`. Mieux : déposer les segments dans `FKR.cabine` (lueurs) et la persistance dans `phosphore()` corrigé (−ε, deux constantes de temps, dépôt en `dt/τ`), passer par `FKR.couleur` pour les sels (ajouter les bandes BaCl, CuCl, CaCl/CaOH à `MELANGES`), brancher `FKR.veille` — voir `voyages/BRIQUES.md`, lot 4.
