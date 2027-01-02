# Lucarnes : le vieil ordinateur de la salle de jeu

## Brancher dans la pièce
Charger les scripts dans l'ordre de `construire.mjs`, puis :
- `LU.sorties(calque)` : un élément posé au-dessus de toute la pièce (cartes du final, poisson qui sort) ;
- `LU.ouvrir(hote, { quitter, voirEnGrand, audio, image, cadre: { x, y, l, h }, boucle })` ;
  `image` + `cadre` remplacent le bureau beige par la vraie image (écran donné en fractions de l'hôte, rapport 4:3) ;
- `LU.toile()` : l'écran seul, 640 × 480, à appeler quand on veut l'image (4 fois par seconde au plus) ;
- `LU.endormir()`.
`LU.pas(dt)` si la pièce tient la boucle (`boucle: false`).

## Fichiers
`lu-noyau` (hasard, traces, sons) · `lu-regles` (sans DOM) · `lu-cartes` · `lu-systeme` (bureau, veille) · `lu-solitaire`,
`lu-demineur`, `lu-coeurs`, `lu-vie` · `lu-final` (WebGL 2 instancié) · `lu-ecran` (tube) · `lu-page` (interface).
Essais : `node essais.mjs` (cent parties de chaque jeu). Page : `node construire.mjs`.

## Traces
localStorage `lucarnes:*` (parties en cours, records) : les profils les échangent tels quels.
La liste de succès pour `briques/profils/modules/` reste à écrire.

## Le final
Rosace en haut à gauche de la barre du solitaire : le rejoue sans gagner. Toucher après 3 s l'abrège.

## Coût du final (relevé en rendu logiciel à 1333 × 657, densité 1,5)
2 appels (final et tube). Au plus : 1 924 instances (7 696 sommets), remplissage 9 fois le calque de 1,3 Mpx ; cran 1 :
904 instances, 5 fois 0,8 Mpx ; cran 2 : 520 instances, 4 fois 0,45 Mpx (`LU.final.etat()`). `LU.allege` monte d'un cran quand l'image reste
sous 24 par seconde pendant 1,5 s et redescend après 6 s au-dessus de 28,5 (traînes, reflets, halos, définition).

## Variantes
`lucarnes:final-n` compte les victoires : 4 palettes, 3 pluies, figure du milieu (globe, hélice, galaxie), sablier,
dernière figure (cœur, étoile, maison).

## Non vérifié
Rien sur la tablette (cadence du final surtout), son jamais écouté, glisser du doigt essayé seulement en navigateur.
