# L'Auberge des témoins incompatibles : notes

## Assembler et contrôler
```
node construire.mjs            # au-images.js, index.html, auberge-autonome.html
node verif-illusions.mjs       # égalités au pixel, immobilité, gestes, mesures
node verif-jeux.mjs            # oubli, points, atelier et défi, carnet
node banc.mjs 390x844 [dossier]  # coquille au doigt (refaire en 1200x750)
node verif-3d.mjs              # pièces en trois dimensions (s'il est présent)
```

## État : P1 de l'agent C (hors bal)
- Galerie : vingt-cinq tableaux, chacun dans un cadre découpé (douze cadres, étirés en 5 × 5 morceaux), sur papier peint à la bougie.
  `au-galerie-tableaux.js` (dix premiers), `au-galerie-suite.js` (les autres, dont les animés, tous sous voile annoncé).
- `au-oubli.js` : trois décors, trois planches de trente objets ; manche = (scène, difficulté, numéro), reproductible.
- `au-silhouettes.js` : huit gestes calculés, treize points, désaccord des phases.
- `au-atelier.js` : cinq familles (longueurs, couleurs, mouvement, contours, perspective forcée), défi à deux ou seul, carnet exportable.
- `au-objets.js` : repères des images découpées (planches et cadres).
- Reste : « Le bal des apparences » (après l'assemblage) ; vignette des tableaux animés (rideau) ; export en image depuis la coquille.

## Jeux (agent C, deuxième passe)
- Oubli : dix-huit places par pièce, les mêmes dans les deux sens ; en portrait, six étagères et meubles recomposés avec des
  morceaux du décor. `AU.poser` (au-objets.js) teinte les objets à la bougie, couche les longs outils, pose l'ombre de contact
  sous la base réelle et l'ombre portée. Deux doigts : s'approcher.
- Atelier : planches meublées ; perspective forcée en vrai sténopé (table, fenêtre, lointain). `verif-jeux.mjs` contrôle au pixel
  les longueurs et couleurs égales.
- Outils hors dépôt ayant produit images/obj-* et gal-cadre-* : détourage du fond gris (composantes connexes, frange démêlée).

## Le bal des apparences (`au-bal.js`)
Bouton au vestibule, feuille de départ (tableaux, trois durées, sans mouvement), brique `voyage` + `regie/etats.js`.
Il conduit les vraies pièces par leur contrat ; passages par la caméra du vestibule puis un grand cadre doré ; un toucher
suspend (le temps des pièces s'arrête, les gestes restent). Étapes `photographe`, `escalier`, `miroir` écrites mais sautées :
vider `AU.bal.EN_ATTENTE` quand ces pièces sont rendues. Le final éteint les bougies du masque par `inst.moteur`
(`scene.flammes[i].eteinte`, `dose`) : à revoir si le moteur 3D change.

## Choix de fabrication
- Le tableau est peint dans sa propre toile, reportée pixel pour pixel : la pipette lit ce qui est dessiné ; ni halo ni courbe de tons.
- Échiquier : la case claire à l'ombre est calculée pour valoir exactement la case sombre éclairée ; les cases sont unies.
- Rien n'est redessiné tant que rien ne change.
- La bascule « Mouvement doux » de l'écrin est renommée « Sans mouvement » à l'écran : il n'y en a qu'une.
