# Le Tisserand du chaos : notes

Voir `CONTRAT.md`. Assemblage : `node construire.mjs` (écrit `index.html` et `chaos-autonome.html`).
Contrôles : `node verif-etoffes.mjs` (calculs), `node banc.mjs [390x844] [dossier]` (coquille, au doigt ; après assemblage,
une douzaine de minutes en rendu logiciel), `node verif-chaos.mjs` (systèmes et fils).

## Coquille (`ch-interface.js`)
Trois familles en bas (les fils, la feuille, les étoffes), les bancs de la famille au-dessus, puis les commandes ; les outils
en colonne à droite. `index.html#tailleur` ouvre un banc donné. Qualité : brique `qualite` (Auto par défaut). Son coupé au départ.
Les bancs tailleur, turing, traversées et couplage partagent une toile GL (`CH.noyau.partage`).

## Le tailleur
Gray-Scott en 32 bits, tore au format de l'écran (grand côté 512, 640 ou 768 mailles selon la qualité au moment du départ),
pas 1, laplacien à neuf points, Du = 1, Dv = 0,5. Départ par défaut « Métamorphose » : f et k varient dans l'espace (des taches
aux rayures), diffusions constantes. Le départ calcule 160 pas, le reste se tisse à l'écran par blocs réglés sur la durée des images.
Rotation de l'appareil : le champ est transposé. Carte des régimes : un atlas de cuves de 48 mailles, bords propres à chacune.
Jumelles : même état, écart de k ; greffe d'un disque de l'une à l'autre. Sonde : contributions du pas suivant.
La matière (`ch-etoffes.js`) ne fait que lire le champ.

## Deux cuves (`ch-turing.js`)
Schnakenberg a = 0,1, b = 0,9 ; Dv = 1, Du = Dv / rapport ; seuil de Turing 8,57. 1100 pas avant la première image.

## Traversées et couplage
Changement de signe de la distance au plan entre deux pas RK4, interpolation linéaire. Trajectoires dessinées, plus 64 de relevé
(chacune a son propre départ). Couplage : battements de 1/30 s, au plus 10 gouttes par battement, coefficient borné.
Feuille → fil : moyenne de v au centre, lue tous les 15 battements.

## Reste à faire
Spectacle « Le défilé des matières » ; douze compositions préparées du carnet ; matières sur supports 3D ; image étirée contre
domaine agrandi ; réglage « mouvement réduit » ; essais sur appareil réel.
