# L'Herbier de l'infini — notes

Module fractales de Voyages. Le moteur et le grand voyage (`FR`) sont décrits dans `CONTRAT.md` ; ces notes couvrent l'interface et les ateliers (`HERB`).

## Construire et ouvrir
`node construire.mjs` écrit `herbier-autonome.html` (un seul fichier, file://, aucune requête réseau). Un fichier du moteur absent est sauté : la page ouvre alors sur les ateliers.

## Fichiers
| Fichier | Rôle |
|---|---|
| `fr-interface.js` | voyage au démarrage, habillage qui s'efface, exploration, carte de Julia, matières, lieux et épingles, réglages, aide, retour Android |
| `fr-commun.js` | gestes, mémoire, accumulation en densité logarithmique, registre des ateliers |
| `fr-fougere.js` | fougère à quatre transformations : triangles sur l'image, lignées (toucher une feuille), comparaison A/B, six préréglages |
| `fr-flammes.js` | flammes fractales : six compositions, douze variations, symétrie, mutations contrôlées, cadrage mesuré |
| `fr-papier.js` | dragon (dépliage), Koch, Hilbert, règle à inventer ; quatre matières |
| `fr-cyano.js` | planche bleue : masques calculés, pose, bain, séchage ; masques de Julia et Mandelbrot |
| `fr-livre.js` | livre des planches : pages, sommaire, retour au monde d'un motif, cahier exporté et réimporté |
| `fr-jeux.js` | la branche qui manque ; le spécimen sans étiquette |
| `fr-chou.js` | romanesco en volume |
| `fr-scenes.js` | chapitres flammes et fougère du voyage (contrat § 7) : flamme qui passe d'un génome au suivant en tournant (17 s), fougère qui pousse (20 s) puis se métamorphose (22 s) ; la densité ancienne s'efface (×0,9 à 30 i/s) ; tout suit le temps du voyage |
| `fr-son.js` | nappe, notes du moteur, bruits d'atelier, musique de l'appareil en option |

## Choix
- Romanesco : gardé. Réécrit (cônes en spirale à l'angle d'or, quatre étages de fleurons, couleurs de légume) à partir du principe de réseau sur cône de la version reçue ; ébauche pendant le geste, image fine par tranches au repos. Bouton « Plonger » : la descente sans fin.
- « Train des échelles » de la manche 3 : c'est le voyage de quinze minutes lui-même ; pas de second parcours séparé.
- Lignées de la fougère : l'adresse se lit du geste le plus récent au plus ancien (la version reçue filtrait sur le geste le plus ancien de sa fenêtre).

## Romanesco : la plongée sans fin (`FR.scenes.chou`)
Un bourgeon est le chou entier réduit (×0,148) et tourné (27,8°) : la similitude S. La caméra suit S^x autour de son point fixe ; `x` compte les étages. Au-delà de deux étages on oublie l'ancêtre le plus lointain : l'image est la même. Les repères des bourgeons sont calculés en double précision et lus dans une texture (les sinus du processeur graphique décalaient le raccord). Un étage de fleurons apparaît en fondu entre 3,5 et 14 pixels.

Pour l'intégrer comme chapitre (même forme que les scènes du contrat § 7, avec `type` propre côté voyage) :
```js
const s = FR.scenes.chou;
s.entrer({ profondeur: 0 });        // alias demarrer ; 0 = le chou entier avec ses feuilles ; false sans WebGL 2
s.dessiner(dt, { fondu, houle, intensite, allure });   // à chaque image ; allure facultative (1 = un étage en 14 s)
s.avancer(dt, allure);              // variante sans fondu
s.instantane();                     // canvas : l'image affichée, pour le raccord ; sortir() → { image }
s.liberer();                        // alias arreter
```
La scène pose son canevas dans `#fr-scenes` et règle son opacité selon `fondu`. La définition descend (jusqu'à ×0,35) si les images dépassent 30 ms et remonte sous 19 ms.

## Où va la caméra (29/12)
- Demande : choisir d'avance un point intéressant à l'écran, s'y diriger, en choisir un autre quand il déborde ; virages lissés et courbes.
- `chemins/regard.mjs`, `viser` : tous les 5 doublements (une dizaine de secondes), le plus ouvragé de ce qui est visible (sommet du nombre d'itérations comparé aux alentours), jugé sur toute la plongée vers lui (détail, noir, vide), plutôt dans le prolongement du mouvement.
- `courbe` : la caméra est une seule courbe par plongée, solution de moindres carrés (près du but, vitesse et accélération à l'écran les plus régulières possible). Elle connaît les buts suivants : elle s'incurve avant d'arriver.
- `ecart` (fr-voyage.js) : cubique passant par les nœuds. L'ancienne interpolation adoucie arrêtait la vue à chaque demi-doublement, d'où les à-coups. Accélération maximale à l'écran : 1,72 → 0,09.
- Les deux plongées profondes passent près d'une graine miniature (motifs dédoublés, bien plus denses), sans entrer dans ses vallées : il y faudrait vingt fois plus d'itérations. `miniBrot` : il manquait le 1 de β = 1 + Σ, la taille était fausse.
- À l'ouverture, la vue longe la paroi avant d'entrer dans la vallée : un quart de noir environ pendant quelques secondes, assumés (tout droit : 90 %).
- Durée du voyage : 18 min 15.

## Plongée douce et nette (23/12, après essai réel sur tablette)
Constat : trop rapide au départ (1,2 doublement par seconde à la 8e seconde, 2,1 en pointe), saccades, couches agrandies jusqu'à 9 fois qui devenaient nettes d'un coup. Règles désormais (elles remplacent, plus bas, ce qui concerne les ébauches et l'allure) :
- **Allure** (fr-voyage.js, `rythmer`) : chaque plongée a une croisière (`allure`, doublements par seconde), deux rampes et deux vitesses de bout, réglées dans `chemins/fabriquer.mjs` ; la durée s'en déduit. Houle de 17 s, la même que pour la lumière et le son. Durée : voir ci-dessus.
- **Une clé par demi-doublement** (`decouper`, `specCreneau`), toutes de la même taille, assez fines pour n'être jamais agrandies plus de 1,46 fois ; 1,9 quand la puce ne suit vraiment pas (`GROS`). Plus d'ébauches dans le voyage.
- **Retenue** : l'allure est au plus l'avance déjà calculée (en doublements) divisée par 3,4 s. Le calcul traîne : la plongée ralentit avant le flou, et ne s'arrête pas (`FILET`).
- **Fondu continu** (fr-moteur.js, `couchesVoyage`) : le poids d'une clé ne dépend que de la vue ; une clé en retard monte en 1,2 s ; son bord reste adouci tant qu'il est à l'écran.
- **Rien n'attend la carte graphique** : une clôture suit chaque envoi (`jalonner`, `relever`), d'où le temps vrai du calcul et de l'affichage. Tranches de 4 à 18 ms selon le débit mesuré et le coût connu de chaque ligne (`profil`) ; pas de nouvelle tranche tant que la précédente n'est pas finie. Textures des clés réemployées (`prendre`, fr-gl.js). La sonde qui bloquait l'image est supprimée.
- **Caméra** : elle suit le temps vrai de chaque image (`camera`, 25/12 : le pas lissé donnait des à-coups quand des images de 17 et 33 ms alternaient) ; un gel isolé est borné à 0,1 s. La position au fond se calcule depuis le bout fin (`fois`) : comptée en pas de 2^-48, elle avançait par à-coups de plusieurs pixels vers 1e-14 (retour) et 1e-21 (grande plongée).
- **Calcul très profond** : les premières itérations, communes à la clé, viennent d'une série de degré 3 ; après un retour près de zéro, un « tremplin » en saute encore jusqu'à 156 d'un coup (fr-orbite.js). 40 à 70 itérations exécutées au lieu de 300 à 900. L'orbite garde ses chiffres près de zéro : sous 1e-38, l'ancienne image était fausse.
- **Métamorphoses de Julia** : fondu de deux clés vives pendant que la troisième se calcule par tranches.
- **Carte de Julia** : miniatures calculées par tranches et relues sans attente ; intérieur coloré (`bassin`) ; un autre c repart de la vue entière.

## Cadence : la plongée ne s'arrête jamais (22/12, soir)
Défaut corrigé : le calcul perdait 15 % de son budget à chaque image de plus de 25 ms et ne le regagnait que sous 19 ms ; l'affichage seul suffisait à l'écraser au plancher (0,15 M), une clé demandait des minutes, et l'allure, liée aux clés prêtes, tombait à 5 %. Règles désormais :
- **Affichage et calcul mesurés à part** (`cadencer`, fr-moteur.js) : toutes les 2 s, quelques images sans calcul donnent le temps d'affichage ; le reste est du calcul, d'où un débit (pixels × itérations par ms) et une part de temps. Plancher : de quoi finir une ébauche par seconde. Un affichage lent baisse la définition (jusqu'à ×0,5), jamais le calcul ; si la baisse n'apporte rien, elle est annulée.
- **Deux clés par octave** (fr-voyage.js) : ébauche d'abord, sur 14 s d'avance, puis clé fine par-dessus, allégée si le débit ne permet pas de la finir à temps. Sur un appareil rapide l'ébauche n'est jamais vue.
- **Jamais de pixel sans donnée** (fr-reprojection.js, `couches`) : la clé affichée n'est plus oubliée quand son octave est passée ; la couche du fond se prolonge, floue, au-delà de son bord ; en reculant, la clé moins fine prend le relais sans fondu ; sans aucune clé, l'image précédente reste. L'ancienne version peignait alors un aplat presque noir.
- **Près de la surface** (pixel > 2e-6) : z² + c direct en float32, avec détection de cycle, deux à trois fois plus vite. Au-delà : perturbation, comme avant.
- **Lumière à l'échelle affichée** : l'effacement du relief loin de la frontière se fait à l'affichage (il était cuit dans chaque clé, d'où un rectangle visible entre deux clés). La nuit loin des filaments ne descend plus sous 20 % (6 % avant).
- **Écran bridé** (30 images par seconde) : une sonde (deux dessins attendus) distingue l'écran bridé de l'écran lent ; on ne baisse la définition que dans le second cas.
- **Grandes clés par bandes** (fr-gl.js) : calculées dans une petite surface à part, recopiée quand elle est pleine ; sur une carte graphique à tuiles, une ligne dessinée dans une surface de huit millions de pixels peut la recharger tout entière. Les clés du voyage sont colorées bande par bande et ne gardent pas leur brut (5 octets par pixel au lieu de 13).
- **Cardioïde et disque de période 2** reconnus sans itérer (l'intérieur noir coûtait le plus cher au début du voyage).
- **Replis** : travailleur muet ou refusé → orbite dans la page ; barrière muette, refusée ou tampon vide → lecture directe ; surface refusée (mémoire graphique) → clés plus petites ; heure des images figée → montre de la page ; rien d'utilisable pendant 3 s → ébauche calculée d'un coup, par le chemin de la première image ; contexte graphique repris → tout est recréé. Délais : orbite 2,5 s, lecture 0,7 s, rien d'utilisable 3 s. Tous nommés dans Réglages › Diagnostic, avec l'étape en cours, son âge et la plus longue attente de chacune.
- Contrôlé sous navigateur : affichage ralenti de 30 à 300 ms, chaque cause simulée, tablette 2000×1200 au débit choisi.

## Limites
- Planche et livre recalculent Julia et Mandelbrot en double précision : vues refusées sous 1e-11.
- Romanesco : coût par image élevé (rendu logiciel, 390×844 pleine définition : 0,9 à 1,3 s en plongée) ; fluidité sur tablette non mesurée. Des aplats sombres restent visibles au creux de certains bourgeons.
- Rien mesuré sur tablette. Son non écouté.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.

## Menus communs (`fr-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Barre du voyage : Pause / Reprendre | haut : lecture / pause |
| Explorer, Voyage, Surprends-moi, Julia, Matières, Lieux (devenu « Épingles »), À la planche | bas |
| Vue entière | haut : recentrer |
| Photo | haut : photo |
| Son, volume | haut : son |
| Ateliers et leurs onglets | gauche « Ateliers », bas « Lieux », plan |
| Outils d'un atelier, « ‹ Retour » | bas (« Retour » en tête) |
| Épingler cet endroit, planches du livre | « Garder » (l'épinglage reste aussi dans « Épingles ») |
| Allure du voyage | haut : vitesse |
| Voyager sur ma musique | gauche « Ma musique » |
| Diagnostic | gauche « Expert » |
| Miroirs, spirale sans fin, Aide | Réglages |
| Finesse, plein écran | Général, haut |

Manette : stick droit = se déplacer (voyage et exploration).
