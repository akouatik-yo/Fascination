# Le sable — notes de fusion (lot 3, puis lot 3 bis : l'Archipel suspendu, 08/12/2026)

> Allégée le 28/12/2026 : historique, mesures d'époque et provenance détaillée dans `../../archives/notes/sable.md` (par recherche).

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

### Fragilités

- **Les réglages sont serrés** : seuil, quille, capacité, prise du loquet, débit de vidange et du filet se répondent ; ils ont été choisis par mesures sous Node sur 10 à 20 minutes et trois graines, pas sur des heures. Un plateau du haut trop arrosé peut rester penché une dizaine de secondes (sable mouillé collé, jusqu'à ce qu'il tremble) ; un plateau qui reçoit des cascades bien centrées (P1) s'alourdit longtemps puis lâche gros, rarement.
- **Le sable tombé dans la brume** (débords par-dessus les murets pendant les grands déversements) ne fait pas de strate ; il revient par le tourbillon. Le muret plus haut ou la vitrine plus profonde réduisaient la perte mais retenaient le sable (plateaux longtemps penchés) ou montraient le dessus du bassin en bandes (la vitrine est un automate en coupe : son dessus, extrudé, faisait des toits en origami).
- **L'automate de la vitrine** reste une coupe : le dessus du sable derrière la vitre est dessiné dans l'ombre de la lèvre ; les cœurs d'entonnoir sont mêlés (réaliste, mais grenu de près).
- **Les plateaux sont petits à l'écran** en paysage (cadre serré qui glisse vers le plateau tendu : la vitrine ou le nuage sortent parfois du cadre) ; en portrait toute la pile tient.
- **L'état chaud** ne garde ni les grains en vol ni le sable en transit (quelques centièmes de m³) ; il est à recalculer si `sable-suspendu.js` change de format (`lot3bis/outils/chaud.js`).
- Les crochets de mesure (`M.debug`, `bilan()`) restent dans le noyau, inactifs hors des bancs.

## Lot 5, apports de Nimbus (17/12/2026)

Trois apports ciblés tirés de l'analyse de Nimbus (liste A, rangs A1 à A3). Sources : `sable-glsl.js`, `sable-moteur.js`, `sable-page.js`, `index.html` ; nouveaux : `suncalc-2.1.4.js` et `ciel-reel.js` (chargés en premier par `index.html`), `LICENCE-suncalc-BSD-2.txt` ; `sable-autonome.html` reconstruit (le script d'assemblage du lot 3 redonne octet pour octet le fichier d'avant).

## Lot 6, apports d'Astéria (17/12/2026)

Sources touchées : `sable-glsl.js`, `sable-moteur.js`, `ciel-reel.js` (réécrit, identique à celui d'`artifice`), `index.html` ; nouveaux : `astronomy.min.js` (Astronomy Engine 2.1.19, MIT), `lune-carte.js` (carte de la Lune), `LICENCE-astronomy-engine-MIT.txt` ; retirés : `suncalc-2.1.4.js`, `LICENCE-suncalc-BSD-2.txt`. `sable-autonome.html` reconstruit (script d'assemblage du lot 3).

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

## Réserves de livraison (23/12/2026) : bronze de l'Archipel, midi et nuit des Dunes

- **Colonnes de l'Archipel « en fûts réguliers »** : sans objet, elles ont disparu au lot 3 bis (l'Archipel suspendu).
- **Bacs et mât « maquette »** (`sable-suspendu-rendu.js`) : les bacs étaient des boîtes à faces planes d'un brun uni. Façades galbées (`galbe`), boudin poli et billes aux coins, tourillons, mât mince à bagues tournées (`bague`), colliers, épi, lest en poire. Le métal reflète enfin la nuit (`refletMetal` : ciel sombre, bande d'argent à l'horizon, lueur de la lune, mer de nuages floutée selon la rugosité, braise de l'abîme) ; vert-de-gris mat dans les creux, bronze clair le long des arêtes usées (partie décimale de la matière du sommet), fond des bacs rayé par le sable. Crénelage des bords fins inchangé (pas de lissage dans l'image HDR).
- **Midi pâle** (`lumiereDunesCiel`, `FS_LOIN`) : lumière plus rasante (19° au plus au lieu de 25°), moins de lumière diffuse, pose plus courte et voile plus léger quand le Soleil est haut ; le désert lointain porte ses ombres (cinq pas vers la lumière dans la même carte de hauteurs) et ses creux s'assombrissent.
- **Nuit plate** : la Lune éclairait jusqu'à 40° de hauteur ; elle reste entre 7° et 19°, plus vive, et les ombres sont bleues et profondes. Couchant, rasante et lune (préréglages) gardent leur lumière ; ils reçoivent seulement les ombres du désert lointain.

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## Menus communs (`sable-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Sélecteur de scène `#scenes` (touches 1, 2, flèches) | Plan (`plan/sable.js`) ; touches gardées |
| `#bPause`, case « Son », `#bPhoto`, `#bPlein` | rangée du haut |
| Barre d'outils, micro, Avalanche/Basculer, « Nouveau paysage » | rangée du bas |
| Vent, filet, pluie, lumière, Lune, promenade du filet, affichage | Réglages |
| Textes du panneau, note de la scène, ciel du jour | « Notice » (colonne de gauche) |
| Ligne d'aide sous les outils | bulle brève au choix de l'outil |

Le titre reste (il s'efface au repos). Pas de clé `manette:`.
