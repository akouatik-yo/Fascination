# L'Herbier de l'infini — notes

Module fractales de Voyages. Le moteur et le voyage de quinze minutes (`FR`) sont décrits dans `CONTRAT.md` ; ces notes couvrent l'interface et les ateliers (`HERB`).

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
