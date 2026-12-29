# Manette — mode d'emploi court
Contrat : `CONTRAT.md`. Exemples : `../grenier/gr-menu.js`, `../fracas/fracas-menu.js`. Banc : `banc.html`.

## Charger (trois lignes), après `menu.js` et avant le `xx-menu.js`
`<link rel="stylesheet" href="../manette/manette.css">`, `<script src="../manette/manette.js"></script>`, `<script src="../manette/virtuelle.js"></script>`.
Même chose dans le `construire.mjs` du module s'il dresse sa propre liste. Rien d'autre à faire : doigt lumineux, menus, B, Y, X, LB/RB, vue et zoom marchent.

## Changer des boutons pour un écran
`MENU.creer({ …, manette: () => ({ RT: { nom, faire, tenir(v, dt), lacher }, stickG: { nom, bouger(x, y, dt) }, stickD, croix: { nom, faire(dir) }, menu, vue }) })`.
`lacher` n'est appelé que si `tenir` existe. Dès qu'un menu ou une feuille est ouvert, les boutons reprennent leur sens commun.
Les manches au pouce (`.pad`, `.mn-disque`) sont pris tout seuls par les deux sticks.

## Atelier
`MANETTE.atelier({...})` comme au contrat, et en plus : `choisie()` peut donner `sol` (hauteur du sol sous la pièce) ; `eviter: ['.ma-palette']`, les panneaux à ne pas recouvrir ;
`bouger` peut rendre `'aimant'` (vibration). Une fonction absente = bouton absent.
Aimant : fourni par la brique à tous les ateliers (grille de `pas.move`, `pas.rot` si `choisie()` donne `rx/ry/rz` en degrés). En plus, facultatifs : `voisins: () => [{ x, y, z, l, p }]` et `l, p` (emprise) dans `choisie()` : bords et alignements. Appeler `MANETTE.rafraichir()` quand la pièce choisie change (sinon relu quatre fois par seconde).

## À savoir
- Le doigt lumineux envoie `pointerdown/move/up` puis `click` : un élément qui n'écoute que `touchstart` ou `mousedown` ne l'entend pas.
- Stick droit hors réglage du module : glisser au bouton droit sur la plus grande toile ; gâchettes : molette.
- Boutique : `boutique/bt-manette.js`. Un module qui ne charge pas la brique ne reçoit que B (retour à la boutique).
- Android : `MainActivity.java` appelle `MANETTE.natif({ b: [16], a: [4] })` sur la page de la boutique, qui transmet au cadre.
