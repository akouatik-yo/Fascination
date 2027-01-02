# Échecs et dames — la table au tiroir (`EC`, préfixe `ec-`)

- **Pour la pièce** : charger `three`, `jouer/jx-son.js`, `jouer/jx-jouer.js`, puis `echecs.js` ; ensuite
  `JX.ouvrir('echecs', hote, { pose, vue, decor })`. `EC.basculer()` retourne le tiroir.
- **Repère et cotes** : origine au centre du dessus du plateau ; X du Réveil (gauche) vers le Sommeil (droite), Z vers le joueur.
  Cases de 8 cm, boîte de 70 cm, épaisse de 4,5 cm : la table de la pièce est donc à y = −0,045, et doit rester dégagée
  sur 50 cm autour du centre (les pièces prises s'y assoient, à x = ±0,39 et ±0,46).
  Le plateau et son tiroir sont dessinés par la brique : à retirer de l'image peinte (vue d'usage).
- `table: true` (page seule) ajoute le guéridon, la bougie, le bouquet.
- **Règles** : échecs complets (chess.js) ; dames « internationales » sur 8 × 8 (brésiliennes) : même plateau,
  prise en arrière, dame volante, prise majoritaire obligatoire ; nulle après vingt coups de dames seules ou trois fois la même position.
- **Adversaire** dans un worker (Garbochess pour les échecs, quatre forces ; `ec-dames.js`, trois forces).
- Traces (`localStorage` `jx.echecs`) : les deux parties, le jeu posé, la force, le camp.
- `node construire.mjs` ; `node essais.mjs` (perft et cent parties par jeu, quelques minutes).
