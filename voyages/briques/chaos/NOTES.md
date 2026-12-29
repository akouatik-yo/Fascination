# Le Tisserand du chaos : notes

Voir `CONTRAT.md`. Assemblage : `node construire.mjs` (écrit `index.html` et `chaos-autonome.html`).
Contrôles : `node verif-etoffes.mjs` (calculs des étoffes), `node banc.mjs [360x640] [dossier] [--bancs=a,b]` (coquille, au doigt,
environ une minute si la machine est libre), `node banc-long.mjs` (boucle vivante), `node verif-chaos.mjs`, `node verif-fils.mjs`.

## Coquille (`ch-interface.js`)
Trois familles en bas. `index.html#tailleur` ouvre un banc donné. Qualité : brique `qualite` (Auto par défaut). Son coupé au départ.
Les bancs tailleur, turing, traversées et couplage partagent une toile GL (`CH.noyau.partage`).

## Le tailleur
Gray-Scott en 32 bits, tore au format de l'écran (grand côté 512, 640 ou 768 mailles selon la qualité au moment du départ),
pas 1, laplacien à neuf points, Du = 1, Dv = 0,5. Départ par défaut « Métamorphose » : f et k varient dans l'espace (des taches
aux rayures), diffusions constantes. Le départ calcule 160 pas, le reste se tisse à l'écran par blocs réglés sur la durée des images.
Rotation de l'appareil : le champ est transposé. Carte des régimes : un atlas de cuves de 48 mailles, bords propres à chacune.
Jumelles : même état, écart de k ; greffe d'un disque de l'une à l'autre. Sonde : contributions du pas suivant.
La matière (`ch-etoffes.js`) ne fait que lire le champ.

## Deux cuves (`ch-turing.js`)
Schnakenberg a = 0,1, b = 0,9 ; Dv = 1, Du = Dv / rapport ; seuil de Turing 8,57. on arrive quand l'écart à l'uni dépasse 0,3 (3000 pas au plus) ; « Recommencer » repart de l'uni.

## Le vase (`ch-vase.js`, mode « Sur un vase » du tailleur)
Champ à plat de 448 × 192 (tore), enroulé sur une surface de révolution tracée rayon par rayon : un tour = la largeur du champ,
donc sans couture ; le motif est un peu resserré là où le vase est étroit. Quatre décors (cloisonné, bleu et blanc, laque et or,
terre cuite) suivent le choix « Matière ».

## Mouvement doux
Le réglage de l'écrin (qui suit le système) pilote `ctx.reduit` : vues immobiles, pas de dérive ni de voyage, pas de
rapprochements dans le défilé, fondus sans glissement, vase arrêté. La houle de `ch-nappe.js` n'en tient pas encore compte.

## Traversées et couplage
Voir `CONTRAT.md` (ch-traversees.js, ch-couplage.js, ch-nappe.js).

## Commandes
Au repos, l'image seule (les étiquettes des bancs s'effacent aussi). Au toucher : une rangée (banc ▾, outil, Départs ou
sortie du mode, Régler, pause) et la barre des trois familles. La feuille « banc ▾ » donne les autres bancs et les modes
(carte, jumelles…). La légende reste 3 s, en bas. En haut : défilé et carnet.

## Carnet (`ch-carnet.js`)
Douze compositions (recettes recalculées ; vignettes cuites par `node vignettes.mjs`) et « Mes créations » (brique `coffre`).

## Défilé (`ch-spectacle.js`, brique `voyage`)
17 plans, 12 min : deux fils, sculptures, dentelle, traversées, étoffe, couplage, fil seul. Fondu : photo de l'image
sortante posée par-dessus, effacée en 1,5 s (deux bancs vivants à la fois coûteraient le double).

## Reste à faire
Image étirée contre domaine agrandi ; houle de la nappe en mouvement doux ; essais sur appareil réel.
## Fluidité (23/12)
Les longs tissages (volière, traversées, couplage) se font par tranches (`CH.noyau.chantier`, générateurs ; `finir()` pour photo, sauvegarde, essais) : plus d'image figée. La nuit du fond est calculée au sixième (`F.nuitDe`) : deux bruits 3D de moins par pixel.

banc.mjs réveille l'interface avant « Quitter » : la barre du défilé s'efface au repos, le bouton marche au doigt (les deux échecs venaient du contrôle).

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : juge de qualité : seuils donnés (avec `cible: 30` seule, il ne descendait que sous 14 images/s) ; descente sous 26 images/s, montée au-delà de 44.

## Menus communs : ancien → nouveau (`ch-menu.js`, `../menu/depuis-ecrin.js`)
| ancien | nouveau |
|---|---|
| onglets des familles, puce « banc ▾ » | plan |
| ronds du haut : défilé, carnet | gauche : « Défilé », « Carnet » |
| rond plein écran | haut |
| rond Réglages (qualité, mouvement doux, texte) | « Réglages » ; mode gaucher : « Général » |
| son (réglages) | haut : son |
| aide, crédits | « Réglages » |
| pause | haut |
| outils, actions du banc, ↻, Départs, Régler | rangée du bas |
| photo | haut : photo (nouveau) |

Exception gardée : la légende du banc (information). Le menu se cache pendant le défilé, qui a ses commandes.
