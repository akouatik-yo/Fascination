# L'Aquarium des lois minuscules : notes

`CONTRAT.md` fait foi pour les moteurs, matières et bancs ; `ORIGINES.md` dit d'où viennent les motifs et les circuits.

## Fabriquer et contrôler
```
node voyages/briques/lois/vignettes.mjs [banc/départ…]   # cuit images/*.webp (vignettes du carnet), à refaire si un départ change
node voyages/briques/lois/construire.mjs     # index.html et lois-autonome.html ; refuse réseau, mot interdit, fichier ou image absents
node voyages/briques/lois/banc.mjs [390x844] [dossier] [--voyage-entier] [--sans-spectacle] [--doigt | --sans-doigt]
node voyages/briques/lois/verif-automates.mjs [--vite]      # règles, motifs, circuits, grands tableaux, moteurs GPU
node voyages/briques/lois/verif-lenia.mjs [--long [pas]]    # moteur Lenia contre référence, tenue des espèces
```
`banc.mjs` commence « au vrai doigt » : chaque bouton visé en son centre doit être sous le doigt, au repos, éveillé, couvercle ouvert, dans les feuilles et le voyage. Il échoue sur une image noire ou uniforme et vérifie aussi : 20 s après un toucher rien n'a disparu, retour exact dans le temps après un geste dans chacun des quatre mondes, export et import du carnet, RLE, rotation, perte de contexte, greffon, son, les six actes, et avec `--voyage-entier` une image toutes les 30 s de chaque acte et la mémoire de la carte graphique sur deux tours. En rendu logiciel, le contrôle complet prend plusieurs dizaines de minutes ; sans `--voyage-entier`, environ six.

## Fichiers
| Fichier | Rôle |
|---|---|
| `lo-noyau.js` | globale `LO`, codage des états, hasard à graine, toile, lumière d'une image, nuanceurs ratés, historique, `ctx`, `LO.seul` |
| `lo-interface.js` | `LO.demarrer` : boucle unique, onglets, trois actions, feuille « Plus », couvercle, copie, veilleur d'image et vue de secours |
| `lo-automate.js`, `lo-automate-gl.js` | règles (neuf univers et toute loi B/S/C), référence en JavaScript, moteurs `automate` et `wireworld` sur la carte graphique |
| `lo-matieres.js` | matières des automates (phosphorescence, verre, encre, broderie, microscope) et du cuivre |
| `lo-automate-banc.js`, `lo-automate-jardin.js`, `lo-automate-damier.js` | jardin (dix grands tableaux, cousins, horlogers, graines) et damier (ville, additionneurs, portes) |
| `lo-motifs.js`, `lo-rle.js`, `lo-circuits.js` | motifs documentés, format RLE, circuits et mécanismes |
| `lo-destins.js` | banc des deux destins ; moteur `bs-simple` (secours) ; l'écart et sa lueur |
| `lo-carnet.js` | départs préparés (vignettes cuites, `images/`), découvertes gardées et photographiées (brique `coffre`), export et import |
| `lo-son.js` | ligne de lecture et notes (brique `son/sortie.js`) ; muet à l'ouverture |
| `lo-spectacle.js` | « Le grand aquarium de nuit », six actes, 11 min (brique `voyage`) |
| `lois.css` | habillage |

## Comportement
- **Au repos** : le monde seul et la poignée « Soulever le couvercle ». **Au toucher** : les onglets (Ménagerie, Jardin, Damier, Destins, Carnet) et trois actions (Couvercle, Copier ou Rejumeler, Pause), puis « ⋯ » (Dessiner, Le greffon, Un pas, Départs, Réglages, Son, voyage, aide). La colonne d'outils ne sort qu'avec « Dessiner », la ligne du temps qu'en pause ou en tirant le bouton Pause vers la gauche.
- **Couvercle** : met le monde en pause, encadre une cellule (ou un disque de rayon R pour Lenia), ouvre sa carte de voisinage. Valeurs de `moteur.verite` et `moteur.loi`. Sous Lenia, il dit aussi ce que le dessin ajoute au calcul.
- **Image noire** : image uniforme trois fois de suite alors que le monde vit, ou dessin qui échoue : vue 2D lue dans le moteur, avis et « Réessayer ». Un nuanceur refusé est signalé.
- **Destins** : la copie naît en une seconde. Toucher = une seule cellule (Lenia : une goutte) ; sous le couvercle, la loi de la copie. La lueur chaude suit, d'après les états, tout ce que la différence a touché. Lenia : écart sur tous les canaux, d'après les instantanés.
- **Trois bifurcations** (vérifiées par `banc.mjs`) : une cellule de moins (l'écart envahit) ; une cellule de plus (il s'éteint) ; la raie de Lenia dont la « foule idéale » baisse de 4 % (elle devient un labyrinthe).
- **Temps** : points de contrôle en mémoire (48 Mo au plus), rejeu exact. Les générations écoulées pendant un geste ne sont pas rejouées.
- **Carnet** : « Garder cette découverte » (état, loi, cadrage, matière, image), « Garder la forme (greffon) » dans la ménagerie.
- **Spectacle** : I la pluie puis les archipels ; II la constellation de pulsars puis le ballet des canons ; III la cuve aux six espèces ; IV les deux histoires ; V la ville de cuivre puis l'additionneur et son relevé ; VI une graine en miroir sous cinq lois successives (composition du module). Chaque acte avance d'après sa propre horloge ; `LO.spectacle.controle(i)` porte un acte à son instant et le vérifie. Toucher ajoute gouttes, planeurs, visiteurs ou étincelles.

## Ouverture sans attente
Ménagerie au lancement ; Jardin, Damier et Destins par `aller(id)` (onglets, copie, carnet) : leurs programmes sont compilés sur leur future toile (`VGL.preparer`) pendant que le monde affiché continue, et préparés au repos dès le lancement. `__lo.ouvrir` reste immédiat (essais). Le spectacle compile encore à l'entrée de ses actes.

## Reste à faire
Rien n'a été essayé sur un vrai appareil : cadences et chaleur sur la tablette, son écouté, pincements. En rendu logiciel, la phosphorescence vue à 10-12 px par case coûte nettement plus cher (82 à 112 ms par image) .

## La ménagerie de Lenia
Fichiers : `lo-lenia.js` (moteur), `lo-especes.js` (onze espèces, collection de Bert Chan, MIT), `lo-verre.js` (matières), `lo-lenia-banc.js` (banc), `verif-lenia.mjs` (`--long 5000` éprouve chaque espèce).

**Ce qui est calculé, ce qui est ajouté.** Viennent du champ de Lenia : la silhouette, les côtes, le voile (le voisinage ressenti), les nervures (lignes de crête de la matière), la lueur froide (ce qui naît) et la braise (ce qui se défait), la nage. **Les fibres et les granules de la gelée sont un grain procédural ajouté au rendu : Lenia ne les calcule pas.** Le champ leur donne seulement une direction, une place et une lumière ; la vitesse mesurée dans le champ les porte avec le corps. Sont aussi du dessin seul : le plancton, les remous, la neige, les rais. Le style « Le champ, tel quel » montre les valeurs, sans rien ajouter. Texte prêt pour la fiche : `LO.matieres.lenia.note`.

- **Tenue** : chaque espèce seule dans une cuve de 256 × 256, 5 500 pas et plus. Stable veut dire : éprouvée sur cette durée, pas démontrée.
- **Chocs** : deux êtres de même loi qui se heurtent peuvent remplir la cuve d'un labyrinthe (c'est la loi). Seuls les orbiums s'en sortent sans danger dans nos essais. La cuve vivante évite les chocs en donnant une couche à chaque loi : les couches ne se sentent pas.
- **Plus de quatre lois** : elles sont réparties en blocs de quatre canaux au plus ; un noyau ne peut pas aller d'un bloc à l'autre. Jusqu'à 30 pas par seconde, les blocs avancent à tour de rôle, un par image ; la génération n'est publiée qu'une fois tous les blocs passés, et toute lecture la termine d'abord.
- **Greffon** : disque de cellules, marge d'un rayon comprise, valeurs exactes ; il n'est jamais redimensionné. Mutations : foule idéale et tolérance changées de quelques pour cent, jugées sur 2 000 pas.

Plus de relecture bloquante : copie de secours et points d'historique lus par tampon (moteur.demander) ; la chauffe d'un départ est étalée à 8 pas par image.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.

## Menus communs : ancien → nouveau (`lo-menu.js`, `../menu/depuis-ecrin.js`)
| ancien | nouveau |
|---|---|
| onglets Ménagerie, Jardin, Damier, Destins | plan |
| onglet Carnet | gauche : « Carnet » |
| le grand aquarium de nuit (Plus) | gauche : « La nuit » |
| Couvercle et sa poignée au repos | bas : « Couvercle » |
| Copier, Rejumeler, Dessiner, Greffon, Départs, Réglages du monde | bas |
| Superposer les deux mondes | bas (Destins) |
| Pause (et tirer la pause vers la gauche) | haut : pause, reculer (10 générations) ; la réglette du temps reste en pause |
| Un pas | haut : avancer |
| son | haut |
| aide, réglages généraux | « Réglages » ; gaucher : « Général » |
| plein écran | haut |
| photo | haut (nouveau) |
