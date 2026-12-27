# Les lucioles — notes

Trois nuits (la vallée et sa haie, l'arbre-phare, le chemin), une longue pose, un village à éteindre. `node construire.mjs` puis `node ../attente/autonomes.mjs lucioles` (écran d'attente). Choix et contrat : `CONTRAT.md`.

## Les gestes
- **Vallée** : glisser ou appuyer sur la haie l'ouvre, un grand balayage la referme (ou « Refermer la haie ») ; toucher une fenêtre ou un lampadaire l'éteint.
- **Arbre** : toucher une branche trouble ses lucioles, qui reviennent du bord vers le cœur ; un doigt sur l'eau y fait des rides. Le chœur renaît du désordre à chaque entrée (accord complet vers 15 s).
- **Chemin** : le doigt écarte les herbes ; resté tout près de la femelle, il fait baisser sa lueur et le mâle attend. Vers 33 s on recule, les lueurs s'allument une à une ; toucher la lanterne l'allume ; toucher la première lueur recommence.
- **Longue pose** : 8, 15 ou 30 s ; le lieu reste touchable. « Garder » passe par `socle/exporter.js` (application, partage ou téléchargement). Deux fois la définition de l'écran si les images tiennent sous 21 ms et la densité d'écran est d'au moins 1,3.

## Pour vérifier
`LU.banc` (page construite) : `aller(nom)`, `avance(s)`, `rendre()`, `commencerPose(s)`, `poser(s, pas par image)`. Chœur dans node : `require('./lu-arbre.js').choeur` (`creer`, `pas`, `troubler`, `ordre`). Bouton « Mesurer » : huit situations, 80 s, un tableau (caché sur les écrans bas).

## À savoir
- Tout est calculé à l'avance sur un rendu logiciel : la cadence réelle sur tablette n'a pas été mesurée.
- `images/arbre*.webp`, `chemin.webp`, `betes.webp` sont tirés des images générées (détourage et composition seulement). Les 3000 places des lucioles sur les feuilles sont écrites dans `lu-arbre.js`.
- Sons muets à l'ouverture, ponctuels seulement, aucun souffle.
