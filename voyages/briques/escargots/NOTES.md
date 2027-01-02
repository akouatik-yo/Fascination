# La course d'escargots (`ES`) et le cache-cache (`CC`)
## Escargots
Cinq escargots photoréalistes et comédiens, une course de trois vrais jours autour de la pièce (64 m). Tout est dessiné EN DIRECT, en millimètres :
ni séquence ni image d'animal ; seules les matières sont calculées d'avance.
- `es-course.js` : la course, déduite de l'heure ; pari d'un bouton ; `ES.passage(t, i)` donne l'âge de la trace à chaque point.
- `es-formes.js` : corps, tentacules, paupières, coquille (hélice logarithmique), manteau, épiphragme, dossard, et les cinq espèces (`ESPECES`, mm).
- `es-chair.js` : chair translucide et mouillée, coquille, œil, bois ; lumière (env + trois bougies) ; `K.objectif` (flou de profondeur, halo, développement).
- `es-decor.js` : la trace (`D.bave`), la moulure, la poussière, clous, boutons, fanions, goutte d'eau.
- `es-acteur.js` : un escargot et son petit `etat` (étirement, cou, chaque œil, paupières, bouche, retrait) ; robes et iris dans `ES.NUANCES`.
- `es-comedie.js` : cinq caractères (`ES.CARACTERES`), réactions au doigt, à la goutte, au voisin, au bouton cousu.
  Tête au sol par défaut ; se redresser est un événement (`co.lever(quoi)`, part du temps dans `debout`).
- `es-jeu.js` : le jeu `JX` ; `es-loin.js` : silhouettes légères pour la pièce.

**Plan large** (ouverture) : les cinq ensemble ; `ranger` garde l'ordre exact et réduit tous les écarts du même facteur, plus un peu d'air entre deux voisins ;
la vraie distance se lit en touchant un coureur. Chaque trace suit son escargot (`uDec`). De loin : formes et robes légères ; la robe entière ne vient qu'au gros plan.
**Gestes** : toucher un coureur de loin, aller le voir ; pincer, glisser de bas en haut ou bouton rond, s'approcher ou revenir à la course ;
glisser de côté, longer la moulure (de loin, tourner un peu autour) ; de près, toucher : parier puis taquiner ; doigt posé ou goutte du coin : une goutte d'eau.
**Dans la pièce** : `ES.surChemin(THREE, (s, i) => ({ pos, dir }), echelle)` puis `.maj()` de temps en temps ;
`ES.ouvrir(hote, { pose, vue, decor })` ouvre la vue de près (elle peint tout l'écran : bois, mur et fond compris).
**Images** : `python3 blender/atelier.py images` et `python3 blender/decor.py images <sources CC0>` ; hors du dépôt. `ES.dossier` (défaut `images/`) ou
`ES.images` (nom → adresse) disent où les prendre.
**Paliers** (`ES.PALIERS`, gardés dans les traces) : haute, moyenne (départ), légère ; on descend si l'image traîne. `palierFixe:true` les bloque.
**Ailleurs (jardin)** : formes, chair, acteur et comédie ne connaissent pas la moulure. Il faut un sol (`K.bois` sert de modèle : `uOc`, `uPied`, ombre),
un chemin, et y coller `D.bave(T, C).glsl`, dont les couloirs sont droits le long de X ; une feuille demandera un autre calcul de `coul`.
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
`node essais.mjs` ; `node construire.mjs` → escargots-autonome.html ; `node construire-cc.mjs` → cachecache-autonome.html.
