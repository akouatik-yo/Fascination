# La peau du ciel (les bulles)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/bulles/<fichier>` les rend.

Globale `BU`, scripts classiques, hors ligne, un seul contexte WebGL 2. Contrat : `CONTRAT.md`. Paysage seulement.

## Construire
```
node construire.mjs                     # bulles-autonome.html (tous les bu-*.js, toutes les images, les feuilles)
node ../attente/autonomes.mjs bulles    # pose l'écran d'attente (caneton dans sa bulle)
node construire-preuve-bulle.mjs        # à relancer : autonomes.mjs pose aussi l'écran sur la preuve
```
Ouvrir un lieu : `?lieu=bulle|etabli|ville|sculptures|gel|defouloir|geantes`. `index.html` ne suffit pas en `file://` (images refusées par WebGL).

## Fichiers
| Fichiers | Rôle |
|---|---|
| `bu-base`, `bu-coquille`, `bulles.css`, `index.html` | socle ; lieux, doigts, fondu, boutons, son, qualité, mesures |
| `bu-etabli` | l'accueil peint : six objets (bassine = défouloir, cadre = ville, anneau = bulle, cube = sculptures, assiette = gel, baguettes = géantes) |
| `bu-film` | film mince et ciel en grande dynamique (panorama), vitrail porté dans la fenêtre |
| `bu-peau`, `bu-bulles*`, `bu-eclat`, `bu-habitees`, `bu-lieu-bulle` | la bulle, la rupture, fumée et gigognes, entrer dedans |
| `bu-mousse*`, `bu-estampe`, `bu-vitrail`, `bu-lumiere-vitrail`, `bu-lieu-ville` | ville, tirages, vitrail |
| `bu-sculpt-*`, `bu-lieu-sculptures` | cadre, anneaux, cube et hélice, deux bulles |
| `bu-gel`, `bu-lieu-gel` · `bu-lieu-geantes` · `bu-lieu-defouloir` | gel ; baguettes ; mousse à écraser |
| `bu-sons`, `bu-souffle` | sons (brique `son`), souffle au micro |

## Gestes et réglages communs
- Bouton retour en bas à gauche, son en haut à gauche (coupé au départ), cinq boutons au plus à droite.
- Pincer pour reculer ramène à l'établi : bulle (au bout du recul), gel, sculptures (d'abord les quatre pièces), dans la ville, deux doigts servent seulement à serrer la mousse (retour par le bouton). Exceptions : anneaux et hélice (le pincement règle l'écart), géantes et défouloir (les doigts y jouent) : bouton retour.
- Qualité : brique `qualite` (cible 30 i/s), clé `voyages-bulles`. « Mesurer » : tous les lieux en 80 s environ, tableau gardé sous `bulles-mesures`.

## Fragile
- Rien n'est mesuré sur tablette ; sous émulation logicielle tous les temps sont sans valeur.
- Le rectangle de la fenêtre dans le panorama (`bu-film`) et l'ouverture dans `images/fenetre` (`bu-lumiere-vitrail`) sont relevés à l'œil : changer l'image oblige à les reprendre.
- Les boîtes touchables de l'établi sont en pixels de `h1-etabli` (1586 × 992).
- `BU.rendu` et `BU.bulles` sont partagés par la bulle, le gel et les géantes : la coquille remet `sansAnneau`, `ajout`, `dedans` à zéro à chaque changement, le lieu bulle garde ses bulles de côté.

28/12 : le bouton « Mesurer » ne se montre qu’à la demande (bulles-autonome.html?mesurer).

## 28/12 : définition relevée
Sculptures 1333 → 1600 px ; le juge ne descend plus sous 0,875 (0,7 de la toile).

## Menus communs (`bu-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| `#son` | menu du haut, `son` |
| `#retour` (établi) | rangée du bas, « L’établi » (`etabli`) |
| `#outils` `#o-<id>` | rangée du bas, `data-mn="<id>"` (`o-contenu-*` → `contenu`) |
| `#mesurer` (`?mesurer`) | colonne de gauche, « Mesurer » (`expert`) |
| établi : objets peints | inchangés ; en bas « Une bulle » ; les lieux sont au plan |
