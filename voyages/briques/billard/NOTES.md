# Le billard qui se retourne
Ouverture : `JX.ouvrir('billard', hote, { pose, vue, decor })` (voir `../jouer/CONTRAT.md`). Page seule : `node construire.mjs`.
- `bi-physique.js` (pas fixe, sans DOM), `bi-pays.js` (relief, contrées, rivière, voies, robot) ; `node essais-physique.mjs`.
- `bi-table.js` (table), `bi-monde.js` (pays des billes), `bi-boules.js` (boules et billes), `bi-jeu.js` (règles, doigt, fête).
- Pays : sable lent, terre franche, herbe douce, neige glacée, chemins filants ; tour, canal de verre, souterrain, oasis et rivière ; une surprise dort dans la terre rose.
- La brique dessine la table entière (pieds, franges, levier) : la pièce la retire de sa vue d'usage.
