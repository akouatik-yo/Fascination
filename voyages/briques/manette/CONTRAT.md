# Manettes (brique `manette`) — contrat
Deux choses, une globale `MANETTE`, préfixe `mt-`, aucune dépendance, même aspect que les menus (variables de la peau de `MENU`). Chargée après `../menu/menu.js` : `<link … ../manette/manette.css>`, `../manette/manette.js`, `../manette/virtuelle.js`. Sans elle, rien ne casse.

## 1. La manette virtuelle des ateliers (`virtuelle.js`)
Pour poser de petites pièces avec précision, au doigt, par-dessus la scène. Le doigt direct marche toujours.
**Apparition** : bouton « Manette » dans la rangée du bas de l'atelier (la brique l'ajoute à `bas()`), une fois pour toutes ; ensuite elle vient seule quand une pièce est choisie et s'efface à la validation.
**Éléments, tous indépendants** :
- croix de gauche : gauche/droite et profondeur ; croix de droite : haut/bas et rotation (axe de rotation au choix si l'atelier en permet plusieurs) ;
- réglette de taille ; Valider (A, vert), Annuler le geste (B, rouge), Copier (X, bleu), Jeter (avec retour possible) ;
- Libre / Par pas ; Aimant (grille et bords des pièces voisines, si l'atelier sait le faire) ; Fin (cinq fois plus lent) ; pièce précédente / suivante (la plus proche à l'écran) ; Cadrer (la caméra s'approche de la pièce) ; Poser (la laisse tomber sur ce qui est dessous).
**Geste** : une pression brève = un pas exact ; tenue = mouvement continu qui accélère doucement ; l'écart du doigt au centre règle la vitesse. Les directions suivent **la vue** : pousser vers le haut éloigne toujours la pièce de l'œil, quelle que soit la caméra.
**Aide visuelle** : trait fin jusqu'au sol, ombre de contact, axe en cours, valeur du déplacement (« 3 pas », « 45° »), une vibration légère au clic d'aimant si l'appareil sait vibrer.
**Disposition** : bouton « Disposer » → chaque élément se déplace au doigt, se redimensionne au pincement ou à la poignée, se rend plus ou moins transparent, se cache ; « Remettre », « Gaucher », et trois modèles prêts (Compacte, Large, Une main). Une disposition pour tous les ateliers, gardée par profil, séparée téléphone / tablette ; « seulement ici » en crée une pour cet atelier. Elle n'est jamais sous un menu ouvert (`--mn-*`) ni sur les ronds.
**L'atelier déclare seulement ce qu'il sait faire**, le reste ne s'affiche pas :
```js
MANETTE.atelier({
  id: 'grenier', nom: 'Le grenier',
  actif: () => bool,                                   // l'atelier est-il à l'écran ?
  choisie: () => null | { id, nom, x, y, z },          // la pièce choisie, en unités du monde
  axes: { gd: true, prof: true, hb: false, rot: 'y' | ['x','y','z'], taille: [min, max] },
  pas: { move: 0.5, fin: 0.1, rot: 15, taille: 0.1 }, vitesse: 2,      // unités par seconde au maximum
  bouger: ({ dx, dy, dz, drx, dry, drz, taille }) => bool,             // déplace pour de vrai ; faux si refusé (bord, collision)
  repere: () => ({ droite: [x, z], fond: [x, z] }),                    // vecteurs unitaires de la vue, au sol (2D : [1,0],[0,-1])
  projeter: (x, y, z) => [px, py],                                     // pixels CSS, pour l'aide visuelle
  valider, annuler, copier, jeter, poser, cadrer, voisine: (sens) => …, aimant: { lire, ecrire }
});
MANETTE.rafraichir();      // la pièce choisie a changé
```
Un atelier en 2D (établi vu de face) : `hb` à la place de `prof`, la croix de gauche prend alors gauche/droite et haut/bas.

## 2. La vraie manette (`manette.js`), type Xbox, dans TOUTE l'application
**Partout, sans rien écrire dans le module** :
| Commande | Effet |
|---|---|
| Stick gauche | un doigt lumineux glisse sur l'écran (ralentit près d'un bouton) |
| A (vert) | toucher, tenir et glisser avec ce doigt ; dans un menu : valider |
| B (rouge) | revenir : bulle, feuille, menu, puis boutique (jamais d'un seul coup) |
| Stick droit | tourner ou déplacer la vue |
| Gâchettes LT / RT | s'éloigner / s'approcher |
| Croix | va de bouton en bouton dans les menus ; hors menu, ouvre le bas du côté choisi |
| Menu (☰) | menu du haut · Vue (⧉) : menu du bas gauche |
| Y (jaune) | lecture / pause · X (bleu) : action principale de l'écran (premier élément de `bas()`) |
| LB / RB | scène précédente / suivante, ou chapitre |
**Un module change ce qu'il veut**, écran par écran, dans `MENU.creer` :
```js
manette: () => ({ RT: { nom: 'Accélérer', tenir: (v, dt) => … }, A: { nom: 'Siffler', faire }, stickG: { nom: 'Viser', bouger: (x, y, dt) => … }, stickD: …, croix: { nom, faire: (dir) => … } })
```
**Dans un atelier**, elle commande la même chose que la virtuelle : stick gauche = gauche/droite et profondeur, stick droit = haut/bas et rotation, croix = un pas, LB/RB = pièce voisine, A valider, B annuler, X copier, LT tenu = fin, RT tenu + stick droit = tourner la vue. La virtuelle se cache alors toute seule.
**Aide** : à la première pression, une bande discrète montre les boutons utiles de l'écran avec leurs vraies couleurs (A vert, B rouge, X bleu, Y jaune), puis s'efface ; ☰ tenu la rappelle.
**Technique** : `navigator.getGamepads()` lu à chaque image seulement si une manette est là ; zone morte 0,18, courbe douce. Dans l'application Android, un petit pont (`dispatchKeyEvent`, `dispatchGenericMotionEvent` de l'activité → `MANETTE.natif(etat)`) évite que B ferme l'application et sert si la page ne voit rien. La page parente lit et transmet au cadre du module (`postMessage`). Le doigt lumineux envoie des événements `pointer` complets ; `setPointerCapture` doit accepter son identifiant.
Vibration douce aux chocs marquants : `MANETTE.vibrer(force, ms)`, coupée dans les réglages généraux.
