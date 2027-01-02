# La maison de poupée (globale `PO`, préfixe `po-`)

Notre manoir en coupe. On s'approche de la façade, puis d'une pièce ; dans la petite salle de jeu, quelqu'un regarde la maison de poupée, et la descente n'a pas de fin.

- `po-noyau.js` : plan de la maison, cadrages, descente, état partagé. Sans écran : `node essais.mjs`.
- `po-modele.js` : tous les volumes (salle, maison, petites pièces, personnage).
- `po-jeu.js` : le rendu, le doigt, les sons ; jeu `poupee` de `../jouer` (JX). three ne sert que de contexte : nuanceurs propres.
- `node construire.mjs <page.html> [--seuil image] [--hall dossier] [--avatar JSON]`. Le rendu du hall n'est pas au dépôt : sans `--hall` (ni `../manoir/scenes/hall`), sa case reste vide.

## Gestes
Toucher une pièce : on y va. Garder le doigt sur la petite salle (ou le personnage) : la descente, d'un seul mouvement. Glisser : pencher la tête (l'inclinaison de l'appareil fait de même). Va-et-vient ou secousse de l'appareil : tout tinte. Bouton de droite ou grand geste de côté : se retourner (l'œil). Bouton de gauche : un pas en arrière.

## La descente sans couture
Une pièce = boîte 8 × 4,5 × 5 ; la petite salle de jeu est la grande réduite 8 fois, par la même homothétie à chaque étage. La caméra suit la droite de cette homothétie et le niveau suivant prend la place du précédent : l'image est la même au point près (mesuré : écart moyen 0,05 sur 255). Tout ce qu'on ajoute à la salle doit garder cela : rien devant le plan de la façade dans l'ouverture d'une case, tout en coordonnées de la pièce, aucun effet qui dépende du niveau relatif (seulement de la profondeur absolue : `PO.variante`).

## L'hôte (la vraie salle de jeu)
```js
PO.hote.vues = { salon: { champ, pano, loin }, … };   // adresses data: ou même origine
PO.hote.avatar = portraitDuProfil;                    // sinon PF, sinon une silhouette à bonnet
PO.hote.surEffet = (nom, val, profondeur) => {};      // 'bougie' {i, on} · 'lustre' élan · 'rideau' 0|1 · 'train' · 'secousse'
PO.hote.surSortie = () => JX.fermer();
await JX.ouvrir('poupee', calque);                    // opaque, arrive en fondu
PO.effet('bougie', { i: 0, on: false });              // ce qui arrive en grand se voit en petit
```
Bougies : 0 étagère gauche, 1 lustre-manège, 2 étagère droite, 3 lanterne au sol. Dans le panorama de la pièce, les bougies sont la part R des `-parts`.
La pose de l'objet (`OBJETS-DE-JEU.md`) ne sert pas : la maison se dessine avec sa propre caméra (« on traverse »).

## Quand la pièce sera calculée
- La façade d'arrivée (`PO.facade`) peut être accordée à la vue `poupee` (position et champ dans `OBJETS-DE-JEU.md`) pour que le fondu se voie à peine.
- `PO.maison` / `PO.salleDeJeu` sont le décor provisoire. La petite salle doit rester faite en volumes (ou en images dont la case de la petite maison est mesurée exactement), sinon la descente ne reboucle plus.
- La vue `petite` de la pièce (`OBJETS-DE-JEU.md`) laisse la place du petit personnage (0,17 m) devant la petite maison peinte : pas encore branchée, à faire avec le panorama.
