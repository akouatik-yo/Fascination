# La salle de jeu réunie (`SALLE`, préfixe `sj-`)

Un seul lieu : la pièce calculée (brique `manoir`) et ses jeux posés dessus (brique `jouer` et les briques de chaque jeu).
`node construire.mjs` → `index.html` (page d'essai, `?vue=billard`) et `sj-images.js` ; `node construire.mjs sortie.html` → tout dans une page.
`SALLE.ouvrir(hote, { vue })`, `SALLE.aller(vue)`, `SALLE.reculer()`, `SALLE.fermer()`, `SALLE.etat()`.

| on touche | façon d'entrer | ce qui reste |
|---|---|---|
| billard, échecs, pêche, pince, diable | sur place, dans leur vue d'usage | la partie, comme chaque jeu la garde |
| flipper | on s'approche (sa caméra suit la bille ; la pièce floue derrière) | records |
| ordinateur | Lucarnes dans son écran (« voir en grand » l'agrandit) | parties |
| bornes | elles s'allument ; toucher ouvre la page du jeu | meilleur score |
| maison de poupée, petit monde, cabine | on traverse | bougies soufflées : la pièce s'assombrit |
| escargots (vues d'ensemble) | silhouettes sur la moulure ; toucher : la course de près | la course |
| peluche cachée (cinq cachettes) | on la touche | elle reste assise |

- Un seul jeu en mémoire. Pendant qu'on joue le décor est figé et les cercles sont effacés.
- « Reculer » : la première fois on se lève (le jeu dort, en place ; les cercles reviennent, toucher l'objet rassied), la seconde on revient à la vue d'avant.
- Les places des jeux sont lues dans `objets-de-jeu.json` de la scène. Échecs : regard 5° plus bas que la vue peinte (premier rang entier).
- Cachettes calées sur la carte des distances (`CACHETTES` dans `sj-salle.js`) : à recaler si les vues sont refaites.
- Options ajoutées, sans effet par défaut : `lumiere().mult` et `sansCercles()` (manoir).
- Domaine : `dm-raccord.js` (expérience `salle`), scripts `dm/differe` dans `domaine/index.html` et `boutique/index.html`, `DM.jouer(id)`.
- Hors du dépôt, à emporter : `escargots/images/`, la scène `manoir/scenes/salle-de-jeu/`.

## Limites
- Les escargots ne se voient que des vues tournées vers le mur où ils sont ; les gagnées assises, que des vues d'ensemble.
- Pas de voyage en train.
