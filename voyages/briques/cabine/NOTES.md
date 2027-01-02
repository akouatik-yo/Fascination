# La cabine et le petit monde (`CB`)

La table du petit train dans la salle de jeu, la cabine qui rapetisse, la vie à hauteur d'habitant.
`node construire.mjs` → `cabine-autonome.html` (page seule). `node essais.mjs [n]` : les points de vue sur n réseaux tirés au hasard.

- **La table** : la page du grenier (on y construit comme d'habitude, même réseau gardé sur l'appareil), sans le grenier autour,
  sans contour, à la lumière du soir ; la salle est le panorama du salon, flou (`env.webp`, à remplacer par celui de la salle de jeu
  dans `construire.mjs`, constante `ENV`).
- **La cabine** (`cb-cabine.js`) : scène 3D à part. Tirer le rideau, tourner le cadran (un toucher suffit aussi) ; 6 à 8 s.
- **Le petit monde** (`cb-vues.js`, pur, essayé sans écran) : au moins 12 vues calculées d'après la gare, les voies, les maisons,
  le relief, l'eau ; composition vérifiée. Ronds de sable ; bouton des pas pour la vue suivante ; on regarde autour en glissant.
- **Le train** : sur le toit de la première voiture, à la fenêtre, auprès du mécanicien ; sifflet ; les habitants sautillent.
- **Retour** : la flèche peinte près de la gare mène à la petite porte, au bas de la cabine.

## Pour la pièce
`CB.entrer()` · `CB.sortir()` · `CB.etat` → `{ mode: 'maquette'|'petit'|'train', ici, vues, train }` · `CB.surChange(fn)` ·
`?arrivee=cabine` (droit au rideau) · `?fond=image` puis `CB.surImage(vue, pose)` : table et cabine sur fond transparent,
caméra d'une vue du manoir (`pose` : centre du plateau en mètres, `cap`). La table fait 2,40 × 1,30 à 0,76 ; la cabine
0,62 × 0,62 × 2,22 contre son bout droit. Ce n'est pas le contrat `JX` (le moteur du grenier a son propre calque).

## Le point d'accroche du grand voyage (pas fait)
La malle à voûte de pierre au bout gauche de la table : `CB.monde.tunnel` = `{ x, y, z }` (cm, repère du grenier),
le train y partira vers -x. La voie ne s'y raccorde pas encore.

## Dans le grenier
`gr-rendu.js` seul, en options sans effet par défaut : `GR.optRendu`, `opt.alpha`, `V.camera.fixe`.
