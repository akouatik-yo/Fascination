# Insomnie, le flipper (préfixe IN, jeu `JX` « insomnie »)
Le manoir en coupe, la nuit ; notre bille n'a pas sommeil ; le grand lit est en bas.

## Fichiers
`in-physique.js` table et règles (sans image, sous-pas de 1/960 s) · `in-decor.js` peintures · `in-jeu.js` meuble, lumières, caméra, doigt, sons.
`node essais.mjs 1000` (tirs à pleine vitesse puis parties entières) · `node construire.mjs` → `insomnie.html` (`?c=tout|rasante|douce|suit`).

## Pour la pièce
`JX.ouvrir('insomnie', hote, { pose:{pos,cap}, composition, repos })` ; origine au centre du plan de jeu (table de 0,62 × 1,20 inclinée de 7° à l'intérieur).
- Sans `composition` : la caméra est la sienne (entière au repos, puis elle suit la bille). Le décor figé ne peut pas suivre : prévoir « on s'approche », avec un fond à part (voir la page seule).
- `composition:'piece'` : garde la caméra de la vue (pour poser le meuble dans l'image) ; à régler avec R, non essayé dans la pièce.
- Endormi (`JX.endormir`) : aucune image, aucun calcul. Au repos avant la partie : environ 6 images par seconde (ampoules qui respirent, « ding » en rêve) ; `repos:false` l'arrête.
- Traces : record par profil, bille choisie, meilleur score (qui débloque verre 20 000, savonnette 50 000, explosive 100 000).

## Jouer
Moitié gauche ou droite : un oreiller. Tirer le cordon (ou toucher à droite) : la bille part. Glisser vite : secousse (à la quatrième, la maison grogne).
Six chambres à réveiller (la mission du moment est encadrée et montrée par trois chevrons) ; cinq éveillées au premier tour (six ensuite) : trois billes et boîte à musique.

## Composition
Essayées à 1333×657 et 844×390 : tout le plateau (≈ 40 % de la largeur), rasante (pareil : la hauteur commande), fenêtre longue, fenêtre suiveuse.
Retenue : entière au repos, puis suiveuse (0,72 m visibles) ; à plusieurs billes, élargie.
