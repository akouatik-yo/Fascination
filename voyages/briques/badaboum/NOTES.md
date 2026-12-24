# Badaboum & Fils : notes

## Refaire ce qui est fabriqué (non commité)
- `node construire.mjs` : `bf-images-jeu.js` (depuis `images/`), `index.html`, `badaboum-autonome.html`.
- `vignettes.cjs` (navigateur, `NODE_PATH` vers playwright) : les vraies vues des fiches jouables, `images/vue-<id>.webp`. Puis relancer `construire.mjs`.
- Les vues des fiches « En chantier » (`images/vue-<structure>.webp`) sont des dessins de conception posés sur les décors peints : sources dans `images/`.
- `bf-rendu-images.js` vient du rendu : sa commande est celle de son auteur, pas la nôtre.

## Missions
- Données et jugement : `bf-bureau.js`. Une mission des chapitres 2 à 4 devient jouable dès que `BF.structures.<structure>` existe.
- Après tout réglage du moteur : rejouer la solution `demo` (doit gagner) et l'essai évident (doit rater).
