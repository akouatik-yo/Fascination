# Les lucioles — notes

Trois nuits (la vallée et sa haie, l'arbre-phare, le chemin), une longue pose, un village à éteindre. `node construire.mjs` puis `node ../attente/autonomes.mjs lucioles` (écran d'attente). Choix et contrat : `CONTRAT.md`.

## Les gestes
- **Vallée** : glisser ou appuyer sur la haie l'ouvre, un grand balayage la referme (ou « Refermer la haie ») ; toucher une fenêtre ou un lampadaire l'éteint ; ailleurs, les lucioles proches s'écartent d'un trait.
- **Arbre** : toucher une branche trouble ses lucioles, qui reviennent du bord vers le cœur ; un doigt sur l'eau y fait des rides. Le chœur renaît du désordre à chaque entrée (accord complet vers 15 s).
- **Chemin** : le doigt écarte les herbes ; resté tout près de la femelle, il la fige : tête rentrée, ventre rabattu, lueur basse, et le mâle attend. Un doigt sous le mâle en vol le détourne. Vers 34 s on recule, les lueurs s'allument une à une ; toucher la lanterne l'allume ; toucher la première lueur recommence.
- **Longue pose** : 8, 15 ou 30 s ; le lieu reste touchable. « Garder » passe par `socle/exporter.js`. Deux fois la définition de l'écran si les images tiennent sous 21 ms et la densité d'écran est d'au moins 1,3. Dans la vallée, le décor de la pose est recalculé par tiers d'écran, un par image, et les points sont posés à chaque image (`prendreBande`, `N.bande`) ; la photo est la même.

## Les insectes (`lu-bete.js`)
- `images/insectes.webp` : pièces tirées de la planche peinte (corps déroulés, tête, élytre, aile, patte, antenne ; en double pour le mâle de *Lampyris*, bruni par le calcul). Positions dans `A`, en tête du fichier.
- `ruban` : une bande peinte suit une ligne de points ; les corps ronds tournent sur eux-mêmes (`torsion`), c'est ainsi que la femelle présente sa lanterne. `Pattes` : chaque patte garde son appui et ne le quitte que si ses voisines portent. `onde` : bruit lisse, rien ne se répète.
- `LU.Femelle` (sans ailes), `LU.Luciole` (`lampyre: true` pour le mâle). Unités de la peinture, tête vers +x ; `B.repere(x, y, angle, échelle)` les pose dans une scène.
- Vol de la vallée : `voler` dans `lu-essaim.js` (élans, arrêts sur place, courbes, montée à l'éclat). La synchronisation n'en dépend pas.

## Le rendu et la fluidité
- Vallée : cœurs opaques d'abord (du plus près au plus loin), puis le pays là où rien ne le couvre, puis les bords fins. Reliefs, bords, touffes lointaines cuits au départ dans des textures (`LU.cuire`) ; la haie n'est renvoyée à la carte que si elle bouge. Tant que la feuille d'ouverture couvre tout, la vallée n'est pas calculée.
- Définition du décor : quatre paliers (0,62 à 1), un juge `../qualite` par lieu (vallée, arbre) ; on descend au-delà de 39 ms par image, on remonte sous 20. Points de lumière et insectes restent toujours en pleine définition.
- Préparation par tranches, annoncée à l'écran d'attente (`VOYAGES_PREPARE`) ; chaque lieu est dessiné une fois derrière lui.
- « Mesurer » (`lu-mesure.js`) : page autonome seulement ; 22 réglages, une minute et demie, un tableau. Bandeau d'avancement, scène protégée des doigts, tableau gardé jusqu'à « Fermer », partiel en cas d'arrêt (v12).

## Pour vérifier
`LU.banc` : `aller(nom)`, `avance(s)`, `rendre()`, `forcer(définition)`, `placer(instant de l'ouverture)`, `commencerPose(s)`, `poser(s, pas par image)`. Dans node : `require('./lu-arbre.js').choeur`, `require('./lu-essaim.js').essaim`.

## À savoir
- Mesuré sur la tablette : 48 à 60 images par seconde en pleine définition. La longue pose par tiers n'y a pas encore été mesurée.
- `R_HAIE`, `R_HERBES` (`lu-vallee.js`) et `CONTOURS` (`lu-nuit.js`) sont relevés sur `haie.webp` et `herbes.webp` : à refaire si ces images changent.
- Sons muets à l'ouverture, ponctuels seulement, aucun souffle.

## Menus communs (`lu-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| `#lieux` | plan (`plan:lucioles/<lieu>`) |
| `#fermer` | rangée du bas, « Refermer la haie » (`refermer`) |
| `#pose`, `#choix` | rangée du bas, « Longue pose » (`pose:8`, `pose:15`, `pose:30`), « Arrêter » pendant la pose |
| `#son` | menu du haut, `son` |
| `#plein` | menu du haut, `plein` |
| `#mesurer` | colonne de gauche, « Mesurer » (`expert`) |
| photo : Garder, Refaire, Revenir | inchangés, sur la page de la photo |

Écran très large (844×390) : le cadrage final du chemin remonte pour garder la lanterne à l’écran.
