# Insomnie, le flipper (préfixe IN, jeu `JX` « insomnie »)
Le manoir en coupe, la nuit ; notre bille n'a pas sommeil ; le grand lit est en bas.

## Fichiers
`in-physique.js` table et règles (sans image, sous-pas de 1/960 s) · `in-decor.js` peintures · `in-jeu.js` meuble, lumières, caméra, doigt, sons.
`node essais.mjs 1000` (tirs à pleine vitesse puis parties entières) · `node construire.mjs` → `insomnie.html` (`?c=tout|rasante|douce|suit`).

## Pour la pièce
`JX.ouvrir('insomnie', hote, { pose:{pos,cap}, composition, repos })` ; origine au centre du plan de jeu (table de 0,62 × 1,20 inclinée de 7° à l'intérieur).
- Sans `composition` : la caméra est la sienne (présentation à l'arrivée, puis elle suit la bille). Le décor figé ne peut pas suivre : prévoir « on s'approche », avec `decor.fond`.
- `composition:'piece'` : garde la caméra de la vue (pour poser le meuble dans l'image) ; à régler avec R, non essayé dans la pièce.
- Endormi (`JX.endormir`) : aucune image, aucun calcul. Au repos avant la partie : environ 6 images par seconde (ampoules qui respirent, « ding » en rêve) ; `repos:false` l'arrête.
- Traces : record par profil, bille choisie, meilleur score (qui débloque verre 100 000, savonnette 300 000, explosive 600 000).

## Jouer
Moitié gauche ou droite : un oreiller. Tirer le cordon (ou toucher à droite) : la bille part. Une bille qui file avant 24 s est rendue une fois. Glisser vite : secousse (à la quatrième, la maison grogne).
Six chambres à réveiller (la mission du moment est encadrée et montrée par trois chevrons) ; cinq éveillées au premier tour (six ensuite) : trois billes et boîte à musique.

## Finitions
Perte : la bille ralentit jusqu'à l'oreiller, l'édredon se creuse, la couverture la borde, la bougie se souffle, ronflement (2,3 s, un toucher abrège). Arrivée : le plateau est présenté de près (6,5 s) puis la place du joueur. Fond : `decor.fond` (`fond.webp`, le salon très flou, en attendant la salle de jeu). Pièces fixes fondues par famille de matière (67 à 84 appels). Place dans la pièce : origine (3,05 ; 0,96 ; -5,5), cap 0 (`manoir/R/objets-de-jeu.json`).

## Composition
Essayées à 1333×657 et 844×390 : tout le plateau (≈ 40 % de la largeur), rasante (pareil : la hauteur commande), fenêtre longue, fenêtre suiveuse.
Retenue : suiveuse (0,72 m visibles) ; à plusieurs billes, élargie.
