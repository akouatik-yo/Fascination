# La Maison Patatras : notes
- `node construire.mjs` refait `mp-images-jeu.js` (depuis `images/jeu-*.webp`), `index.html` et `patatras-autonome.html`. `node images-en-js.mjs` refait `mp-images.js` (depuis `images/decor-*.webp` et `images/bete-*.webp`, découpées dans les deux planches de l’oie et de la souris). Les fichiers fabriqués ne sont pas commités.
- Sauvegardes : `voyages.patatras.*` (machines gardées, brouillons de l’atelier, réparations en cours, leçons réussies, machines vues, idées déjà montrées).
- `node essais-atelier.mjs` : leçons, idées prêtes à poser et « Continue », sans écran.
- `images/jeu-p-*.webp` : vignettes du bac ; les unes découpées dans les planches peintes, les autres photographiées sur les modèles 3D du jeu (pièce seule, fond uni détouré). Une pièce sans image prend un dessin à l'encre (`DESSINS` dans `mp-atelier.js`), sinon la roue « trouvaille ».
- Les sources des images peintes (titre, maison, planches) sont hors du dépôt ; les webp de `images/` font foi.

## Ombres et lissage (24/12)
- Au palier « léger » et plus bas, Fracas ne refait l'ombre qu'une image sur deux ; `U.uOmbM` (la matrice de lecture) ne doit changer QU'AVEC la carte. Elle changeait à chaque image alors que `mp-rendu.js` recadre l'ombre : une image sur deux, la carte était lue avec un autre cadrage, et un tiers de l'image clignotait à 30 Hz. Corrigé dans `fc-rendu.js` ; ici `s.ombreChaque` la refait à chaque image (les pièces fixes y sont gardées).
- Le juge commun de qualité (`qualite.js`) est chargé : clé `voyages-patatras`. Lissage des bords : `FC.lissage`. Essais sur l'appareil : adresse terminée par `?diag`.

## Fluidité (28/12)
- La scène est créée sans échantillons multiples (`mp-rendu.js`, réglage `bords` de Fracas posé le temps de la création) : bords adoucis en une passe, traits d'au moins un point. Rien à changer dans Fracas.
- Garde de perte de contexte (`SOCLE.gardeGL`, `mp-jeu.js`). Pas remesuré sur la tablette.

## Menus communs (mp-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Maison : L'Atelier, Mes machines | gauche : Atelier, Mes machines, La maison |
| Maison : Tout regarder | bas : Tout regarder |
| Son (maison, spectacle) | haut : son |
| Spectacle : Retour, Recommencer, Suivre | bas (Suivre aussi par « recentrer ») |
| Spectacle : Pause, Ralenti, Suivante | haut : pause, vitesse, suivant |
| Pages : La maison, Mes machines | gauche |
| Pages : Ouvrir un fichier, Nouvelle | bas |
| Atelier : Retour | gauche « La maison » / « Retour » |
| Atelier : Annuler, Refaire, Ficelle, Tout enlever, Reprendre à zéro | bas |
| Atelier : Le lieu, Le but | bas : « Lieu et but » |
| Atelier : Garder, Fichier | droite : Garder (le verdict garde son bouton) |
| Atelier : Essayer, Juste avant, Continue | bas |
| Essai : Corriger, Encore ; Ralenti | bas ; haut : vitesse |

Restent à l'écran : la page de titre, la maison et ses fiches, les cartes de panne et de fin, le titre et la barre d'étapes, le bac, la fiche de la pièce choisie, « Une idée ? » et « Et après ? ».
La manette des ateliers (`MANETTE.atelier`) : au mur, gauche-droite et haut-bas à gauche ; dans une pièce, profondeur à gauche ; hauteur et rotation à droite ; taille pour les pièces à longueur ou à nombre.
