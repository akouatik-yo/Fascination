# La pince trop tendre (`PI`)
Glisser le doigt pour placer la pince (haut/bas = fond/devant), toucher pour qu'elle descende.

| fichier | rôle |
|---|---|
| `pi-peluches.js` | les douze modèles (et leurs cousines : vingt peluches), en données (boules + formes cousues) |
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
Quand il en reste moins de cinq, la machine se remplit de nouveau (les assises restent assises).
La page seule regarde de trois quarts (`PI.vue(pose)`) ; la pièce peut garder sa vue ou reprendre celle-ci.
Le nouk n'a ni yeux, ni bouche, ni membres : il respire, penche, s'étire, et se fait tout plat sous la pince.
Gagnée, une peluche a son moment en gros plan (son caractère), puis `assise(id)`.
Paliers de fourrure (`PALIERS`, pi-jeu.js) : 4 coques devant, 2 derrière ; descend seul si les images tardent.

## Essais
`node essais.mjs 240` (sans écran) ; `node vignettes.mjs` ; `node banc.mjs dossier [l h]` ; `node construire.mjs` → `pince-autonome.html`.
Sur 300 descentes visées : à vide moins de 1 %, le plus souvent une ou deux d'un coup, parfois trois ou plus. Environ 55 appels et
170 000 triangles au plein (150 000 au palier suivant).
