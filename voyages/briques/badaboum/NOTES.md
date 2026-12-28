# Badaboum & Fils : notes

## Refaire ce qui est fabriqué (non commité)
- `node construire.mjs` : `bf-images-jeu.js` (depuis `images/`), `index.html`, `badaboum-autonome.html`.
- `vignettes.cjs` (navigateur, `NODE_PATH` vers playwright) : les vraies vues des fiches jouables, `images/vue-<id>.webp`. Puis relancer `construire.mjs`.
- Les vues des fiches « En chantier » (`images/vue-<structure>.webp`) sont des dessins de conception posés sur les décors peints : sources dans `images/`.
- `bf-rendu-images.js` vient du rendu : sa commande est celle de son auteur, pas la nôtre.

## Missions
- Données et jugement : `bf-bureau.js`. Une mission des chapitres 2 à 4 devient jouable dès que `BF.structures.<structure>` existe.
- Après tout réglage du moteur : rejouer la solution `demo` (doit gagner) et l'essai évident (doit rater).

## Scintillement et lissage (24/12)
- Film en retard sur le calcul : on s'arrête jusqu'à 0,8 s d'avance, et le mot d'attente ne vient qu'après une demi-seconde (il pouvait s'allumer et s'éteindre à chaque image).
- La dentelle des vitres et des bords arrachés s'efface quand elle devient plus fine que quatre points ; une seule lueur qui retombe pour les explosions rapprochées ; la mire de fin s'allume en fondu, neige à 6 images/s.
- Lissage des bords : `FC.lissage` (Fracas). Essais sur l'appareil : adresse terminée par `?diag`.

## Fluidité et réglages (28/12)
- Plus d'échantillons multiples (la passe `FC.lissage` adoucit seule, traits fins compris) ; en « léger » et plus bas, ombre une image sur deux avec sa matrice ; juge : descente sous 26 images par seconde (avant : sous 14) ; garde de contexte. Pas remesuré sur la tablette.
- Mission 3 : voisines à 3 m et 2,5 m (avant 5 et 6, `essais-moteur` avait les mêmes positions à un mètre près de 4 et 3) : hasard 2 sur 20. « Le ponton » : `S.duree = 24`, « par les bouts » 10 sur 10.
