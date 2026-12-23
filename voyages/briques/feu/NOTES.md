# Le feu — notes de fusion (lot 2, 07/12/2026)

Ouvrir `index.html` (scripts séparés) ou `feu-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police, aucune image. JavaScript simple (pas de modules ES, refusés en file://), dans cet ordre :

| Fichier | Rôle |
|---|---|
| `feu-spectre.js` | couleur par la physique : table du corps noir (Planck × CIE 1931) et couleurs des sels calculées depuis leurs raies et bandes d'émission |
| `feu-glsl.js` | tous les shaders : fluide, combustion, étincelles, boule en volume, émission, halo, composition |
| `feu-son.js` | son du feu fabriqué sur l'appareil, et détecteur de souffle au micro |
| `feu-repli.js` | repli sans WebGL2 : flamme procédurale WebGL1, sinon canevas 2D |
| `feu-moteur.js` | le moteur : GPU, scènes, bûches, outils, projectiles, cadence, pause ; API `FEU.creer(hote, réglages)` |
| `feu-page.js` | la page : sélecteur de scène, barre d'outils, réglages, micro, immersion, mémoire des réglages |
| `LICENCE-psrdnoise-MIT.txt` | licence du seul code tiers inclus |

## Ce qui vient d'où

Le cœur est le feu de Fascinations (`s-feu.js`, branche `app-unique`), le plus beau des cinq ; les trois scènes et les huit outils viennent de v4 ; le reste est pris là où il était le meilleur. Le code des archives n'a pas de licence : rien n'en est copié tel quel, tout est réécrit en JavaScript simple (sans React ni Tailwind) ; ce qui est repris, ce sont des idées, des formules et des nombres (détail dans `CREDITS.md`).

**De `s-feu.js` (Fascinations)** — la physique et la lumière :
- le fluide sur la carte graphique (stable fluids de Stam, confinement de la vorticité, turbulence par rotationnel d'un bruit, haut et côtés ouverts, sol) ;
- la chimie : combustible, chaleur, suie, vapeur, part pré-mélangée, oxygène, seuil d'allumage, rayonnement en T⁴, suie qui brûle au sommet ; la lumière jaune vient de la suie par la loi de Planck, la base bleue des radicaux CH* et C₂*, les couleurs des sels de leurs raies ;
- la table du corps noir Planck × CIE (réécrite dans `feu-spectre.js`) ;
- les bûches : essences (chêne, pin, bouleau), masse, charbon, humidité, allumage par les voisines, langues de gaz au-dessus du bois, craquelures de braise qui respirent (cellules de Voronoï), effondrements dans une gerbe d'étincelles, éclats de résine, « le feu s'entretient seul » ;
- la cheminée peinte au canevas (manteau de pierre, contrecœur de briques, sole, cendres, chenets) éclairée par des lumières ponctuelles qui suivent les flammes et par le halo ;
- les étincelles sur la carte graphique (16 384, état en textures), portées par le fluide ;
- les crépitements en processus de Poisson, le grondement qui suit la puissance ; les réglages gravité et oxygène.

**De v4** — l'interactif :
- les trois scènes, « Le Foyer », « Front de feu » (sept foyers mobiles qui s'intensifient, se creusent et fusionnent), « Boule de feu » (poussée radiale sans pesanteur, coquille d'éruptions, boule en volume par lancer de rayons, cœur qui bout) ;
- les huit outils et leurs effets : souffle tactile et au micro ; eau (la flamme recule, panache de vapeur) ; essence (flambée et vague latérale) ; pétard (mèche qui grésille, onde de choc, gerbe) ; sels (deux éclaboussures, gerbe teintée) ; lycopode (le nuage flotte puis s'embrase en anneau tourbillonnant) ; comète (cœur blanc qui glisse en semant des étincelles) ; bûches (glisser pour déplacer et découvrir les braises, toucher pour retourner la face rougeoyante vers le haut, ajouter une bûche fraîche qui s'allume progressivement, réinitialiser) ;
- la visée en arc parabolique depuis le bas, les projectiles avec traînée, la mèche, le nuage de spores (tracés par-dessus, en 2D) ; la direction locale de propagation (vers le haut et le vent, ou radiale sur la boule, y compris dessous) ;
- le caractère du feu : respiration lente, accalmies puis reprises, poche de flamme qui se déplace ; les réglages intensité et tirage ; les touches 1 à 3 ;
- le détecteur de souffle (énergie efficace au-dessus d'un plancher de bruit adaptatif, part de souffle large bande ; réécrit).

**De v2** — même famille que v4, dont elle est la première phase (trois scènes, sans outils) ; son moteur est un sous-ensemble de celui de v4, à une lueur près des bouts de bûches. Elle a les **deux mêmes défauts** (le halo à trous et le bruit qui glisse de direction × temps) : ils datent de la première phase. Rien d'autre à reprendre.

**De la version « Braise / Calme / Flambée »** (dossier `ember`, voir `CREDITS.md`) :
- la flamme procédurale en un seul shader (bruit fractal à domaine déformé, flamme qui se fend en deux, petites langues brèves, cœur blanc) : réécrite comme **repli WebGL1**, déclinée pour les trois scènes ;
- l'alternance accalmie / flambée, le scintillement, les braises en canevas 2D (repli) ;
- les mots de l'intensité (braise → flambée) et du tirage (calme → tempête), l'interface qui s'efface, l'écran gardé allumé (Wake Lock).

**De la version « Âtre de pierre »** (dossier `neon`) :
- le filtrage **B-spline cubique** des champs du fluide en quatre lectures bilinéaires : la grille ne se voit plus en losanges quand on l'agrandit (passe `emit`) ;
- l'architecture du son (grondement brun passe-bas, souffle du tirage en bande, salves de crépitements) ;
- l'idée du relief des matières éclairé par les flammes : ici une carte de hauteur peinte avec le décor, dérivée en normales dans la composition (et non des photos) ;
- les crédits qu'elle cite (psrdnoise) ; ses images ne sont pas reprises.

**Écrit pour cette fusion** :
- le halo en pyramide (13 lectures, moyenne de Karis, remontée en tente) et les étincelles en segments doux : correction du défaut (a) ;
- la boule en volume dont le motif coule par la phase des gradients : correction du défaut (b) ;
- les couleurs des sels calculées depuis leurs raies (`feu-spectre.js`), six sels (les quatre de v4, plus sodium et lithium de Fascinations) et « Tous » : un éventail des six ;
- le front de feu stable : parois latérales et frottement au sol (sans eux, le confinement de la vorticité nourrit un vent latéral qui s'emballe sur toute la largeur), chaleur injectée avec le combustible, langues séparées ;
- l'advection Runge-Kutta d'ordre 2 (de v4, appliquée aussi à la chaleur et aux sels), un garde-fou de vitesse ;
- le lit de braises du foyer (cellules qui rougeoient, braises découvertes qui entretiennent les flammes), les bûches qui freinent l'air ;
- le repli, la pause, l'arrêt réel d'une scène quittée, le micro sur geste seulement.

## Ce qui est repris de la brique lave
- Les conventions de page de `briques/lave/` : titre en haut à gauche, sélecteur de scène en pilule (boutons de 44 px, rôle « radio », touches 1 à 3, flèches), panneau de réglages, bulle de message, interface qui s'efface après quelques secondes sans geste, réglages mémorisés (`localStorage` sous `try`), polices du système, variables de couleur.
- L'idée de l'état préchauffé : ici, pas d'état stocké (le fluide vit sur la carte graphique et prend en deux secondes) mais 50 à 66 pas calculés avant la première image ; le feu s'ouvre déjà pris, et chaque changement de scène repart d'un feu pris.
- Le worker n'est pas repris : tout le calcul est sur la carte graphique, le fil principal ne fait que piloter (quelques dizaines d’objets, aucune boucle sur les cellules du fluide).
- La baisse de qualité « tôt, au plus deux fois », désactivée sous automate.

## Les deux défauts de v4

Reproduits isolément (code écrit pour l'essai, d'après leurs formules) : `repro-halo-zoom-x3.png`, `repro-rayons-v4.png` (t = 1 s, 60 s, 400 s), `repro-rayons-fusion.png`, dans le dossier des captures du lot (bloc-notes de la session, hors dépôt).

**(a) Petits carrés derrière les étincelles.** Le halo de v4 est calculé au quart de la définition : l'image HDR est lue **en un seul point bilinéaire par texel** (pas de vraie réduction), puis floutée par un flou gaussien à 5 lectures conçu pour un pas d'un texel mais employé au pas de **1,8 texel** (`uDirection = 1.8 / largeur`). Une étincelle de 2 px tombe dans un seul texel du quart (ou dans aucun : elle clignote) ; le flou à trous la recopie en une grille de 5 × 5 taches séparées ; le passage à pleine taille par filtrage bilinéaire fait de chaque tache une pyramide à contours **carrés** de 4 à 8 px. D'où des carreaux qui suivent chaque étincelle. Correction : réduction en pyramide (1/2 … 1/32) avec le filtre à 13 lectures de Jimenez, **moyenne de Karis** au premier palier (un point minuscule et très vif ne domine plus son texel), remontée en tente 3 × 3 ; valeurs non finies écartées. Les étincelles elles-mêmes sont des segments arrondis au profil gaussien **ramené à zéro au bord** du quadrilatère, d'au moins 1,5 px de large dans l'image du halo, et leur énergie s'étale sur la traînée. L'effet voulu (un halo doux autour de chaque étincelle) est gardé.

**(b) Rayons qui partent du centre.** Dans la Boule de feu, v4 anime ses bruits en retranchant au domaine **la direction radiale × le temps** (`advP * 11 - radDir2d * uTime * 2.1`, `fine = snoise(advP * 22 - radDir2d * uTime * 4.2 …)`, et dans le volume `- nSpin * (t * …)`). La direction est un vecteur unitaire qui ne dépend que de l'angle : multiplié par le temps, il fait croître sans fin la **fréquence angulaire** du bruit (environ 120 cycles par radian au bout d'une minute) ; au-delà de la résolution, le motif se replie en traits radiaux qui convergent vers le centre, d'autant plus visibles que la flamme est claire. Le défaut n'apparaît donc qu'après un moment, « sous certains éclairages ». Correction : le domaine du bruit ne glisse plus ; c'est la **phase de rotation des gradients** de psrdnoise qui dépend du temps et du rayon (alpha = t·k − r·k′), ce qui fait couler le motif vers l'extérieur à fréquence constante ; la couronne 2D n'emploie plus ce bruit, elle vient du fluide lui-même (poussée radiale). Aucune lecture radiale (flou ou rayons divins) n'existe dans la fusion.

## La fonction « psychédélique »

Introuvable dans les quatre archives : aucun libellé, aucun mode caché, aucun raccourci (les seules touches de v4 sont 1, 2, 3 pour les scènes), aucun cycle de teintes. La chose la plus proche est l'outil **Sels** de v4 : flammes colorées par quatre sels (cuivre, potassium, strontium, bore), qui passait au sel suivant à chaque lancer et teintait aussi la lumière sur les pierres. Considéré comme tel. Dans la fusion : six sels à couleurs calculées, la lumière du décor prend leur couleur par le halo, et le choix **« Tous »** lance les six en éventail (flamme arc-en-ciel). Le passage automatique au sel suivant n'est pas repris : il changeait le choix sous le doigt ; « Tous » le remplace.

## Mesures

Mesuré (Chromium sans tête, rendu GPU logiciel SwiftShader sur 4 cœurs, `feu-autonome.html` en file://, densité de pixels 1, qualité « normale », baisse automatique désactivée sous automate ; images par seconde comptées par `requestAnimationFrame` pendant 4 s) :

| | 390 × 844 | 1280 × 800 |
|---|---|---|
| Le Foyer | 11,2 i/s | 5,2 i/s |
| Front de feu | 12,8 i/s | 7,3 i/s |
| Boule de feu | 10,8 i/s | 5,6 i/s |

Grilles en « normale » : vitesses 74 × 160 et chaleur 170 × 368 à 390 × 844 ; 139 × 87 et 320 × 200 à 1280 × 800 ; 16 384 étincelles possibles. À cadence basse, la simulation ralentit (pas plafonné à 0,07 s par image) au lieu de sauter.

Vérifié aux deux tailles, pour chaque scène et chaque outil (doigt simulé par événements tactiles à 390 × 844, souris à 1280 × 800, en passant par les vrais boutons de l'interface) :
- **aucune erreur console, aucune requête réseau** (le seul message du pilote, « GPU stall due to ReadPixels », vient des lectures de contrôle du banc lui-même) ;
- **un effet mesuré dans le fluide** autour du point visé, avant et après le geste (moyennes sur un disque de 60 à 70 px, après 0,7 à 0,95 s de temps simulé) : souffle, la vitesse change de 19 à 87 cellules/s ; eau, la chaleur baisse (foyer 0,85 → 0,36) et la vapeur monte (jusqu'à 0,78) ; essence, combustible et chaleur montent (foyer 1 280 : T 0,47 → 1,30) ; pétard, souffle de l'onde (boule : 22 → 59) et suie ; sels, colorant présent (0 → 0,015 à 2,2 selon que le flux l'emporte vite ou non) ; lycopode, combustible multiplié par 2 à 9 ; comète, chaleur ou colorant blanc ; bûches, une bûche glissée de 70 px découvre 2 plaques de braises, une bûche touchée se retourne (face rougeoyante 0,96), « + Bûche » en ajoute une ; détail dans `mesures-outils.txt` du dossier des captures du lot (bloc-notes de la session, hors dépôt) ;
- **une scène quittée s'arrête** : en changeant de scène pendant une comète en vol, projectiles et effets différés tombent à zéro dans la même image ; la génération de scène change, les bûches disparaissent hors du foyer ;
- **onglet caché** : le temps simulé reste figé (2,48 s → 2,48 s pendant 1,5 s cachée) et repart au retour ; le micro est coupé ;
- **micro** : aucune demande avant le geste (compteur d'appels à `getUserMedia` à 0) ; un seul appel au toucher du bouton ; sans périphérique (cas du banc), message « Impossible d'ouvrir le micro… », le feu continue ;
- **repli** : sans WebGL2, sans aucun WebGL, et sans cibles flottantes : les trois scènes s'affichent (WebGL1 ou canevas 2D), aucune erreur ;
- **les deux défauts** : agrandissements des étincelles (×4, foyer, front, boule) sans carreaux ; la boule après 56 s de temps simulé, sans rayons (`zoom-boule-56s-centre-x4.png`).

Supposé, non mesuré : la tenue sur une vraie tablette. SwiftShader calcule tout sur le processeur ; une carte graphique de tablette est d'un à deux ordres de grandeur plus rapide sur ces passes. La qualité baisse d'elle-même, tôt et au plus deux fois (normale → légère), si la cadence reste sous 38 i/s.

## Ce qui reste fragile

- **Aucune mesure sur tablette.** Les chiffres SwiftShader classent les scènes entre elles ; ils ne disent rien d'un Android réel. La Boule (lancer de rayons, 14 pas × 2 bruits psrdnoise) est la plus coûteuse par pixel.
- **Le front de feu est un réglage fin.** La chimie a un seuil d'allumage : trop peu de combustible et le front s'éteint, trop et l'air chaud remplit l'écran. Réglé à l'œil et par mesures sur 6 s aux deux tailles ; un écran très large ou très étroit peut le décaler. En portrait, le pied du front passe sous la barre d'outils tant qu'elle est visible (elle s'efface après 6 s).
- **Le micro n'a pas été essayé avec un vrai micro** : sous automate, il n'y a pas de périphérique ; seul le chemin d'erreur est vérifié (message, rien ne casse, aucune demande avant le geste). En file://, certains navigateurs refusent le micro : le message le dit et le souffle tactile reste.
- Changer d'orientation reconstruit les ressources (les bûches sont replacées à l'échelle, les projectiles en vol sont abandonnés).
- Les couleurs des sels viennent de listes de raies et de bandes arrondies (valeurs de manuel) et d'une approximation analytique des fonctions CIE : justes en teinte, pas en intensité relative.
- La boule en volume est une coquille procédurale (bruit), pas une simulation 3D ; elle ne réagit aux outils que par la teinte des sels et la vapeur du fluide 2D.
- Les bûches sont des capsules (bouts arrondis), sans fente ni écorce en relief.
- Sans WebGL2, le repli WebGL1 est une flamme procédurale sans fluide : les outils n'y ont qu'un effet simple.
- La dérive fine des étincelles dépend d'un bruit pseudo-aléatoire par image : à cadence très basse, leurs traînées s'allongent (plafonnées à 7 fois leur largeur).

## Retouches du lot rapide (17/12/2026)

Sources : `feu-glsl.js`, `feu-spectre.js` ; `feu-autonome.html` reconstruit. (Le Wake Lock y était déjà ; les gestes ne sont pas touchés, la brique n'était pas dans la liste.)

- **Hachage PCG** (`feu-glsl.js`) : `hash12` remplacé par `alea` (PCG, Jarzynski et Olano 2020, comme `fkgl.js`) : scintillement des flammes, bruit blanc du pas de rayon, cellules, tramage final. `precision highp int` y était déjà. Aspect des flammes et du mur inchangé à l'œil (bruit de haute fréquence 1,17 → 1,14 sur le mur).
- **Courbes CIE** (`feu-spectre.js`) : l'ajustement de Wyman, Sloan et Shirley 2013 est remplacé par la table officielle CIE 1931 (tous les 10 nm, Catmull-Rom) de `fkrendu.js`. Écart mesuré en OkLab (×100) : corps noir 600 à 2 200 K, moyen 0,59 et au plus 0,82 ; sels : cuivre 0,01, bore 0,06, strontium 0,46, sodium 0,59, lithium 0,86, potassium 1,93 (le lilas passe de `#d772ff` à `#d06bff`, la table étant plus juste vers 400 nm). Seuil de perception de l'ordre de 2 : jugé équivalent.
- **Laissé tel quel** : l'opérateur de fin d'image (ACES).

## Lot 5, apports de Nimbus (17/12/2026)

Sources : `feu-moteur.js`, `feu-page.js`, `index.html` ; `feu-autonome.html` reconstruit (outil d'assemblage commun du lot 5, qui redonne octet pour octet le fichier d'avant).

- **A1 — Lune et Soleil réels : sans objet ici.** Le Foyer est une cheminée, le Front de feu et la Boule de feu sont des fonds noirs : aucun ciel, aucune lumière du jour. (Un feu de camp sous la Lune réelle serait une nouvelle scène, pas un réglage.) SunCalc n'est donc pas embarqué dans cette brique.
- **Photo sans les commandes (A2).** Un bouton « appareil photo » est posé **immédiatement avant le bouton Réglages** dans les quatre briques (même icône, même info-bulle « Photo : enregistrer la scène seule, sans les commandes (P) ») et la touche **P** fait la même chose (sans Ctrl ni Cmd). L'image est le canevas de la scène seul : les commandes sont des éléments HTML posés par-dessus, elles n'y sont jamais. La copie est prise **dans la même tâche que le dessin** (le tampon WebGL n'est pas gardé), à la définition du canevas affiché (celle que l'appareil a retenue : densité de pixels plafonnée, baisse automatique de définition comprise). Fichier PNG nommé `voyages-<brique>-<scène>-AAAA-MM-JJ-HHhMM.png` (date et heure de l'appareil, aucune donnée personnelle) par un lien `download` ; message « Image enregistrée » dans la bulle de la page. En pause, la scène est redessinée à l'état courant avant la copie. Comparé à Nimbus : même idée (copie du canevas du ciel et de sa couche d'effets, PNG nommé lieu-date-heure) ; le double toucher de Nimbus qui masque l'interface n'est pas repris, parce que le toucher sert ici aux gestes (les commandes s'effacent déjà seules après quelques secondes de calme). La pilule de droite passe de un à deux boutons ; le `max-width` du `.titre` est resserré (marge à droite 230 → 284 px, 216 → 270 px sous 420 px) pour que le sous-titre ne passe pas sous la pilule. Ici : `FEU.creer(...).photo()` (promesse : redessine l'état courant, puis copie le canevas de la scène ; le HUD de visée, de projectiles et de souffle est un second canevas, il n'y est pas) ; le nom dit la scène (`foyer`, `front`, `boule`).
- **A3 — Phase à deux lobes : sans objet** (ni fumée éclairée ni brume dans cette brique).

**Vérification** : `verif.js` (le Foyer, le Front de feu et la Boule de feu, 390 × 844 et 1280 × 800, photo en marche et en pause) : **zéro erreur console, zéro requête réseau**, l'image enregistrée n'a ni titre, ni barre, ni bulle. Poids : +2 Ko (158 679 → 160 783 octets).

## Images générées (décembre 2026)

Sources : `feu-images.js` (nouveau, produit par un script : cinq images WebP en base64), `feu-moteur.js`, `feu-glsl.js`, `index.html` (le nouveau script est chargé avant le moteur) ; `feu-autonome.html` reconstruit (assemblage habituel : scripts en ligne, `</script` échappé). Le fichier autonome contient désormais des images, toujours sans aucune requête réseau. Les flammes, la fumée, les étincelles et la boule restent entièrement calculées : aucune image n'y touche.

Images (outil de génération d'images, 17/12/2026, 1254 px de côté ou 1672 × 941, réduites puis compressées en WebP qualité 70–72) :

| Clé | Image | Usage | Consigne résumée |
|---|---|---|---|
| `pierre` | 512 × 512, 49 Ko | manteau et mur autour (assombri) du Foyer | pierres de taille calcaires anciennes en assises, joints creusés, raccordable, lumière uniforme |
| `briques` | 512 × 512, 49 Ko | contrecœur | briques réfractaires rouge sombre noircies de suie, raccordable, lumière uniforme |
| `sole` | 512 × 512, 38 Ko | sole devant l'âtre | grandes dalles de pierre grise saupoudrées de cendre et de charbon, raccordable, vue de dessus |
| `ecorce` | 256 × 256, 20 Ko | écorce des bûches de chêne et de pin | écorce de chêne crevassée, sillons horizontaux, raccordable |
| `lisiere` | 1280 × 720, 18 Ko | fond du Front de feu | lisière de forêt de pins et de chênes la nuit vue d'une clairière d'herbe sèche, sans feu ni lumière |

**Le décor reste éclairé par les flammes.** Les matières du Foyer ne remplacent que la peinture : chaque image est ramenée, au chargement, à la teinte moyenne du décor peint d'avant (pierre un peu plus claire, briques un peu plus vives), et sa luminance donne la carte de hauteur (relief autour d'une hauteur moyenne propre à chaque matière). La composition en tire les normales comme avant, et les lumières ponctuelles qui suivent les flammes, le halo et l'occlusion par la hauteur agissent sur ces matières exactement comme sur la peinture. Pour les briques, le relief est inversé (les joints clairs de l'image sont des creux) et les joints sont un peu noircis (suie) ; sans cela ils luisaient comme des fils orange. Les motifs sont posés en tuiles répétées (`createPattern`, calées sur l'axe du foyer) aux mêmes échelles que la peinture (une tuile ≈ 6 assises de pierre, 12 rangs de briques ; la sole écrasée en hauteur pour la perspective). La suie du contrecœur, les joues en biais, le tas de cendres et les chenets restent peints par-dessus.

**Bûches** : l'écorce est lue dans la composition (texture répétée avec mipmaps), les sillons suivent l'axe de la bûche et s'enroulent sur sa rondeur (`asin` de la position dans l'épaisseur), décalée par bûche ; teintée chêne ou pin. Le charbon, le bois mouillé, le liseré et les craquelures de braise sont inchangés. Le bouleau garde son écorce procédurale (blanche à marques noires), qu'une écorce de chêne aurait trahie.

**Front de feu** : la lisière est posée « en couvrir » et calée en bas (en portrait, le centre de l'image). Elle n'est presque pas éclairée d'elle-même (× 0,55, déjà une photo de nuit) ; la lueur du front (le halo) l'éclaire en plus, si bien que l'herbe et le pied des arbres prennent la lumière du feu. La Boule de feu reste sur le noir.

**Repli** : sans `feu-images.js`, ou si une image ne se décode pas, le décor peint et l'écorce procédurale d'avant reviennent tels quels (et le Front brûle sur le noir) ; le repli WebGL1 / 2D n'est pas concerné. Les images se décodent après la première image : le Foyer est repeint dès qu'elles sont prêtes (une fraction de seconde).

**Écartées** : deux images pour la lampe à lave (voir `../lave/NOTES.md`).

**Poids** : `feu-autonome.html` 160 783 → 403 871 octets (+243 Ko, dont 236 Ko d'images en base64).

**Vérification** : Chromium sans tête, 390 × 844 et 1280 × 800, les trois scènes, photo en marche et en pause : zéro erreur console, zéro requête réseau ; captures avant/après regardées scène par scène.

## Réserves de livraison traitées (23/12/2026)

- **Le Front ne s'éteint plus et n'envahit plus l'écran** (`feu-glsl.js`, `feu-moteur.js`). La ligne de feu est remontée dans l'herbe (`uSol` : hauteur de la ligne, au-dessus de la barre d'outils ; hauteur visée des flammes ; rapport de l'écran), sous elle l'air est immobile. La somme des sept foyers reste dans une plage (ils gardent chacun leur train, mais jamais tous au creux ni tous au plus fort) ; au-dessus de la hauteur visée, l'air frais dilue ce qui n'a pas brûlé (plus de nuage de feu détaché) ; les flammes ne grimpent plus le long des bords. Sur un écran large, les foyers s'élargissent et l'herbe entre eux brûle plus haut. L'herbe et les arbres prennent la lumière du pied des flammes, des brins passent devant en silhouette.
- **La Boule** : la coquille en volume se calcule aux trois quarts de la définition, avec 10 pas au lieu de 14 et un fondu avec l'image d'avant (45 ms) ; les échantillons presque vides sont sautés. Passe du volume 26,5 → 12,0 ms par image à 390 × 844 (rendu logiciel), même aspect.
- **Temps réel jusqu'à 300 ms par image** : la simulation rattrape son retard (avant : ralentie au-delà de 70 ms) ; `essaiPas` y renonce si ce sont les pas eux-mêmes qui coûtent.
- Vérifié à 390 × 844 (intensité 0,15, 0,65 et 1) et 1280 × 800 sur 24 à 60 s simulées : jamais éteint. Non vérifié : la tablette.

