# La pince trop tendre (`PI`)
Glisser le doigt pour placer la pince (haut/bas = fond/devant), toucher pour qu'elle descende.

| fichier | rôle |
|---|---|
| `pi-peluches.js` | les douze, en données (boules + formes cousues) |
| `pi-monde.js` | physique (shape matching), pince à câble, pattes accrochées, comportements ; sans dessin |
| `pi-rendu.js` | velours à coques courtes (un appel par peluche), machine |
| `pi-jeu.js` | jeu `JX` « pince », sons, sortie par le bac, traces |
| `pi-places.js` | places assises dans la pièce, par vue |
| `pi-images.js`, `images/assise-<id>-{face,tourne}.webp` | images légères des gagnées (`vignettes.mjs`) |

## Vers la pièce
`JX.ouvrir('pince', hote, { pose:{pos,cap}, vue, decor, assise:(id)=>…, meuble })`.
Origine : centre de la vitre ; dans la pièce : pos (-0,45 ; 6,05 ; 1,35 en x est, y nord, z haut), cap 0, vue `pince`, `meuble:false`
(le coffre est peint : restent peluches, pince, vitre, margelle ; trappe peinte à droite, devant).
`assise(id)` est appelé quand une gagnée a fini de sortir ; `PI.gagnes()` les relit ; `PI.PLACES[id]` dit où la poser,
`PI.IMAGES[id].face` / `.tourne` quoi poser (la retourner de temps en temps).
Quand il en reste moins de trois, toutes reviennent dans la machine (les assises restent assises).

## Essais
`node essais.mjs 240` (sans écran) ; `node vignettes.mjs` ; `node banc.mjs dossier [l h]` ; `node construire.mjs` → `pince-autonome.html`.
Sur 300 descentes visées : aucune à vide ; une gagnée 63 %, deux 28 %, trois ou plus 9 % ; machine vidée en 7 à 10 descentes.
