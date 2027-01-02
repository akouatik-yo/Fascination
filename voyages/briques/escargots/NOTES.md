# La course d'escargots (`ES`) et le cache-cache (`CC`)
## Escargots
Cinq coquilles précieuses, une course de trois vrais jours autour de la pièce (64 m). Tout se déduit de l'heure (es-course.js) : rien ne
tourne entre deux visites. Sieste, demi-tour, bavardage, gourmandise, pointe de vitesse. On glisse le long de la moulure, les pastilles du
haut mènent à chacun ; un toucher parie un bouton (cinq rendus si l'on gagne, on n'est jamais à sec), les suivants encouragent (il rentre
les cornes). La traînée d'argent montre le chemin fait depuis la dernière visite.
Dans la pièce : `ES.surChemin(THREE, (s, i) => ({ pos, dir }))` pose les cinq sur la moulure peinte (`.maj()` de temps en temps) ;
`ES.ouvrir(hote, { pose: { pos: point de la moulure, cap }, vue, decor })` pour la vue de près (sans `seul`, ni mur ni moulure).
## Cache-cache
À chaque visite une peluche (sept sortes) se cache ; elle pouffe, d'autant plus fort qu'on approche ; trouvée, elle sort, salue, reste
assise (cinq au plus, la plus ancienne retourne jouer).
À REMPLIR avec les vues de la pièce : `CC.ajouter(idVue, [{ az, el, dist, taille, sortie:[droite, haut], avance, sol, penche, guette }])`
(az, el, dist depuis le point de vue, comme lieux.json ; `CC.depuis(oeil, point)` les calcule) puis `CC.ouvrir(hote, { vue, vueId, decor })`
avec `decor.loin` : la carte des distances cache la peluche derrière le meuble peint. `CC.proximite(traces, regard)` donne le volume du
rire depuis les autres vues. Le calque `JX` prend tous les touchers : à brancher à côté des autres jeux de la vue en conséquence.
`CC.pourVue(idVue, { pos, az, champ })` propose déjà les cinq cachettes de la pièce qui tombent dans une vue (hauteurs à ajuster).
Les escargots vont sur la cymaise du lambris (1,70 m, murs nord, est, sud ; coupée par étagères et portes) : `chemin(s)` reçoit s de 0 à 64,
à prendre en fraction du tour.
La page seule a trois meubles d'essai. Traces : `jx.escargots`, `jx.cachecache`.
## Essais
`node essais.mjs` ; `node construire.mjs` → escargots-autonome.html et cachecache-autonome.html.
