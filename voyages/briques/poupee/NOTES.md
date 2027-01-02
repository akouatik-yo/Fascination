# La maison de poupée (globale `PO`, préfixe `po-`)

Notre manoir en coupe. On s'approche de la façade, puis d'une pièce ; dans la petite salle de jeu, la même salle, la même maison, et ainsi de suite sans fin.

- `po-noyau.js` : cadrages, descente, état partagé (sans écran : `node essais.mjs`).
- `po-jeu.js` : le rendu et le doigt ; jeu `poupee` de `../jouer` (JX). Nuanceurs propres : images calculées, distances (relief), parts de lumière ; en volumes seulement le personnage, le train, les bougeoirs ; le grand sablier est dessiné par son propre nuanceur (l'atelier de la salle ne le peint plus).
- `po-modele.js` : ces volumes. `po-grande.js` : ce que la grande pièce fait des touchers.
- `images/` : rendus finis et `plan.json` (cadres en mètres dans le plan de la façade, contours des niches, flammes, voie).
- `blender/po_droste.py` : la salle vue de face, lue dans `salle.blend` de l'atelier de la salle sans rien y changer. `blender/po_pieces.py` : les six petites pièces et le mur à la fenêtre (provisoires). `blender/po_finir.py` : mise au ton.
- `node construire.mjs [page.html] [--images dossier] [--seuil image] [--avatar JSON]`.

## La descente sans couture
L'image de la salle a la forme de l'ouverture de la petite salle ; on l'y repose réduite (k = 0,133), et encore. La caméra ne fait que recadrer le long de cette homothétie. Au rebouclage l'image est la même au point près (mesuré : 0,02 sur 255). À garder : rien qui dépende du rang relatif d'un niveau (taille à l'écran ou profondeur absolue seulement), et la bande d'écran tout entière dans l'ouverture.

## Refaire les images
    M/blender/bl.sh blender/po_droste.py --blend=<salle.blend> --sortie=<exr> [--base=M/R] [--e=14] [--seul=a0,a1,maison,n-hall]
(`--base` : dossier de l'original quand le .blend est une copie, sinon ses images manquent ; le script refuse alors de rendre.)
    M/blender/bl.sh blender/po_pieces.py --sortie=<exr> [--e=18]
    po_finir.py <exr> images $(cat M/R/dosage.txt)     # python des finitions (OpenEXR, oidn)
Puis copier `plan.json` et les `<pièce>.json` dans `images/`.

## Pour qui réunira la pièce (une ligne chacun)
- Avant `JX.ouvrir('poupee', calque)` : `PO.hote.images` (comme dans `construire.mjs`) et `PO.hote.vues` (panoramas des pièces finies), en `data:` ou même origine.
- `PO.hote.avatar = portrait` (sinon `PF`, sinon une silhouette au bonnet) ; `PO.hote.surSortie = () => JX.fermer()`.
- `PO.hote.surEffet = (nom, val, profondeur) => …` : `bougie` {i, on} · `guirlande` 0|1 · `sablier` 1 · `train` 1 · `secousse` 1.
- `po-grande.js` fait le pont (essayé sans écran dans `essais.mjs`) : `const grande = new PO.Grande({ effet: PO.effet, son })`, `surEffet = (n, v, d) => grande.recevoir(n, v, d)`, `grande.pas(dt)`, puis `grande.lumiere()` multiplie les parts R (bougies) et V (maison) de la vue ; `grande.tremble()`, `grande.train`, `grande.toucher(nom, val)`. Le manoir ne module aujourd'hui que la part V (`o.lumiere`) : il faudra lui ouvrir la part R.
- `PO.effet(nom, val)` : le même mot venu de la grande pièce (`PO.effet('bougie', { i: 0, on: false })`).
- Bougies 0 à 3 : la rampe au bord de la commode, de gauche à droite (`PO.CHANDELLES`, repère de la pièce) ; la grande pièce n'en a pas encore.
- La vue `poupee` de la pièce est la plus proche de l'arrivée (face à la maison) : la faire précéder l'ouverture, le fondu fait le reste.
- La vue `petite` et le panorama de la salle : pas branchés (la petite salle est l'image de `po_droste.py`, vue de face ; une vue penchée ne reboucle pas).
- Si la salle change (maison, murs, lumière) : refaire `po_droste.py` avec le nouveau `salle.blend`, et reprendre la mise au ton.
