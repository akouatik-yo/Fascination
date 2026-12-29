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
  Décors peints à l'huile : `au-galerie-peinture.js` (la touche, dans un travailleur, une fois par taille), puis `au-galerie-tableaux.js`,
  `au-galerie-huiles.js`, `au-galerie-huiles-suite.js` (les animés, tous sous voile annoncé). Ce qu'on compare et ce qui bouge est redessiné par-dessus, exact.
  `AU.huile.sec()` : vrai quand plus rien ne sèche ni ne s'éclaire (à attendre avant une capture).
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
suspend (le temps des pièces s’arrête, les gestes restent). Toutes les pièces y sont (environ 9 min 40 en durée normale) ;
`AU.bal.EN_ATTENTE` permet d’en sauter une. Le final éteint les bougies du masque par `inst.moteur`
(`scene.flammes[i].eteinte`, `dose`) : à revoir si le moteur 3D change.

## Choix de fabrication
- Le tableau est peint dans sa propre toile, reportée pixel pour pixel : la pipette lit ce qui est dessiné ; ni halo ni courbe de tons.
- Échiquier : la case claire à l'ombre est calculée pour valoir exactement la case sombre éclairée ; les cases sont unies.
- Rien n'est redessiné tant que rien ne change.
- La bascule « Mouvement doux » de l'écrin est renommée « Sans mouvement » à l'écran : il n'y en a qu'une.

Appareils limités à 4096 : la boîte (L × 9H) n’est jamais envoyée d’un seul tenant (rangée en 3 × 3 sur la carte, codée par tiers) ; octets et image identiques.

Ouverture : images décodées hors du fil principal (ImageBitmap), une matière envoyée par tour, figures taillées par tranches (option figures de m3.moteur) ; lumière et formes identiques à l'octet près.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 (v13) : image en mouvement, échantillons multiples en 32 bits (R11F_G11F_B10F) au lieu de 64, flammes et brumes peintes avant leur réunion (la profondeur ne sort plus de la carte). Image posée inchangée octet pour octet ; en mouvement, écart d’un niveau (tramage), sauf quelques dizaines de points sur les bras du lustre, où les flammes sont désormais découpées par échantillon. Bords en une passe essayés puis écartés : escaliers et scintillement sur les balustres. Pas mesuré sur tablette.

## Menus communs (au-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Barre du bas : actions de la pièce, Révéler, Instruments, Tous / Départs, Réglages, Recommencer, Pourquoi ? | Rangée du bas (Instruments en bulle, « Tous » → « Tableaux ») |
| Flèches « Tableau précédent / suivant » | Rangée du haut |
| Image (garder) | Photo, en haut |
| Bouton « Entrée » | Colonne de gauche |
| Atelier : Carnet | Colonne de gauche ; les tours sont aussi dans « Garder » |
| Le bal des apparences | Colonne de gauche, au vestibule ; et au plan |
| Liste « Les pièces », titre de la pièce | Plan |
| Mouvement doux, qualité, taille du texte | Réglages généraux |
| Aide, crédits | Réglages |

`banc.mjs` vise encore `.au-bas button` : remplacer par `[data-mn="suivant"]`, `precedent`, `reveler`, `instruments`.
