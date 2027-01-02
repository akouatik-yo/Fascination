# La cabine et le petit monde (`CB`)

La table du petit train dans la salle de jeu, la cabine qui rapetisse, la vie à hauteur d'habitant.
`node construire.mjs` → `cabine-autonome.html` (page seule). `node essais.mjs [n]` : les points de vue sur n réseaux tirés au hasard.

- **La table** : la page du grenier (on y construit comme d'habitude, même réseau gardé sur l'appareil), sans le grenier autour,
  sans contour, à la lumière du soir ; la salle est `ciel-salle.webp`, panorama PROVISOIRE composé à partir de l'image cible et
  d'aperçus de la pièce. `manoir/scenes/salle-de-jeu/env.webp` le remplace tout seul dès qu'il existe (360°, vu depuis la table,
  le centre de l'image derrière la table).
- **La cabine** (`cb-cabine.js`) : scène 3D à part. Tirer le rideau, tourner le cadran (un toucher suffit aussi) ; 6 à 8 s.
- **Le petit monde** (`cb-vues.js`, pur, essayé sans écran) : au moins 12 vues calculées d'après la gare, les voies, les maisons,
  le relief, l'eau ; composition vérifiée. Ronds de sable ; bouton des pas pour la vue suivante ; on regarde autour en glissant.
- **Fait à la main** (`cb-main.js`) : grain, coups de pinceau, peinture écaillée (`GR.optRendu.peau`), herbe de feutrine, brindilles,
  socles de carton ondulé, colle, allumettes, oublis d'atelier, bonshommes de bois, coccinelle et chenille, fenêtres avec leur intérieur.
- **Le convoi** (`cb-convoi.js`) : emprunte le train du joueur sans toucher à son réseau (il passe au-dessus de nous entre les rails,
  sort de la malle, y entre avec nous à bord) puis le rend là où il était. La bretelle de rails vers la malle est un décor calculé.
- **Le train** : sur le toit de la première voiture, à la fenêtre, auprès du mécanicien ; sifflet ; les habitants sautillent.
- **Retour** : la flèche peinte près de la gare mène à la petite porte, au bas de la cabine.

## De près
Vues fixes, donc un jeu d'objets fins par vue (`CB.main.affiner` : côtés nombreux, petit biseau, normales lissées par
`GR.finesse`), le reste en version simple ; le chasse-neige d'hiver est ôté entre les rails. Mesuré, image entière avec
les ombres mobiles : 245 000 triangles au plus. La peinture ne s'écaille qu'aux arêtes.
La table fait 3,50 × 2,06 (`CB.table = { l, p, echelle }`, à poser avant le chargement) : le réseau 2,40 × 1,30 au milieu,
une bordure décorée autour.

## Pour la pièce
`CB.entrer()` · `CB.sortir()` · `CB.etat` → `{ mode: 'maquette'|'petit'|'train', ici, vues, train }` · `CB.surChange(fn)` ·
`?arrivee=cabine` (droit au rideau) · `?fond=image` puis `CB.surImage(vue, pose)` : table et cabine sur fond transparent,
caméra d'une vue du manoir (`pose` : centre du plateau en mètres, `cap`). La table fait 2,40 × 1,30 à 0,76 ; la cabine
0,62 × 0,62 × 2,22 contre son bout droit. Ce n'est pas le contrat `JX` (le moteur du grenier a son propre calque).

## Le point d'accroche du grand voyage (pas fait)
La malle à voûte de pierre au bout gauche de la table : `CB.monde.tunnel` = `{ x, y, z }` (cm, repère du grenier),
raccordée au réseau par `CB.convoi.bretelle` ; le grand voyage partira de là, vers -x.

## Dans le grenier
`gr-rendu.js` et `gr-forme.js`, en options sans effet par défaut : `GR.finesse`, ombres des exemplaires fins, `GR.optRendu`, `opt.alpha`, `opt.peau`, `V.camera.fixe`.
