# La Lettre dans le sirop : notes

Contrat entre les fichiers : `CONTRAT.md`. Crédits : `LICENCES.txt` (et `LICENCE-Ballet-OFL.txt`).

## Ouvrir, assembler, contrôler
- `node construire.mjs` écrit `index.html` et `sirop-autonome.html` (un seul fichier, environ 1,9 Mo, aucune requête réseau).
  Il refuse : fichier absent, syntaxe, référence réseau, prénom ou nom d'outil, image inutilisée, deux fichiers posant le même `SI.x`.
- `banc-<id>.html` : un banc seul. Les images ne passent pas dans WebGL depuis un fichier local : ouvrir la page autonome, ou servir `voyages/briques/`.
- `node banc.mjs <dossier> [--autonome]` : parcours de la coquille, de la presse et du livre.
- `node verif-fluide.mjs` (solveur) ; `node verif-fluide.mjs etats` (chaque cuve rouverte sur une instance neuve, puis eau vivante,
  une dizaine de minutes en rendu logiciel) ; `node verif-taylor.mjs` (les deux cylindres) ;
  `node voyages/outils/commun/verif-doigt.cjs <chemin de sirop-autonome.html>`.

## Fichiers
- `si-noyau.js`, `si-interface.js` (coquille), `si-spectacle.js`, `si-son.js`, `si-livre.js`, `si-presse*.js`, `si-essai.js`.
- La lettre : `si-taylor.js`, `si-cuve.js`, `si-lettre.js`, `si-deuxlettres.js`, `si-plume*.js`, `si-verre*.js`, `si-encres.js`.
- Les cuves : `si-fluide*.js`, `si-sillage.js`, `si-rivieres.js`, `si-champignons.js`, `si-aquarium.js`.

## Le grand spectacle des encres (10 min)
Lettre (1 min 58), galet (1 min 38, avec une courte respiration nacrée), deux rivières (1 min 30), champignons (1 min 32),
bouquet (1 min 44), presse et loupe (44 s), lettre retrouvée (54 s). Il a ses propres cuves : les dessins de la personne ne sont pas
touchés. Il suit l'horloge ; toucher l'eau ne l'arrête pas ; « Légendes » et « Quitter » apparaissent au toucher. Fondus entre les actes ;
quand la manivelle s'arrête, elle respire et la caméra s'approche : aucun plan fixe.

## Choix à connaître
- Un bac (aquarium, champignons) touché garde ses proportions quand l'écran tourne (il rapetisse, et le dit) ; non touché, il est refait.
- La presse ne calcule l'état d'une cuve (jusqu'à plusieurs secondes en rendu logiciel) qu'au moment de « Garder », après l'avoir annoncé.
- Deux lettres : la loupe et le couplage ne sont plus dans la barre (deux doigts ; réglage). En écran bas, la lumière est dans « Plus ».
- État des champignons : vitesses gardées à demi-finesse ; écart à la réouverture 5,8 % (seuil de `verif-fluide etats` : 8 % pour eux,
  3 % pour les autres ; encre : 5 % pour tous). Pourquoi 8 % : les tiges
  des champignons font quelques cases de large ; garder leurs vitesses en pleine finesse grossirait l'état à enregistrer, et l'écart
  ne porte que sur les détails du mouvement après réouverture (l'encre, ce qu'on voit, reste tenue à 5 %).

## Limites
- Essayé seulement en rendu logiciel : rien de mesuré sur tablette ni sur téléphone ; le son n'a jamais été écouté.
- Perte de contexte non rejouée depuis l'assemblage.
- La première ouverture d'une cuve bloque le temps de compiler et de remplir (la coquille le dit avant).
- La marge d'une planche se règle dans les réglages du banc `presse` seul.

## Entrée de boutique (note manuscrite, à reporter)
« Écris un mot dans le sirop, tourne la manivelle jusqu'à ne plus rien lire, puis reviens en arrière : il est toujours là.
À côté, des cuves où un galet, deux courants ou une seule goutte dessinent tout seuls. Quand une volute te plaît, pose une feuille
dessus et garde-la dans ton petit livre. »

Ouverture (essais téléphone) : la presse (vue de la cuve) et le repère de la cuve relisent la carte sans attendre (`SI.noyau.differe`, `K.champDiffere`). Les cuves du solveur (`si-fluide-cuve`) gardent la relecture directe.

Essais téléphone (suite) : la presse relit les cuves du solveur sans attendre (`champDiffere`) ; téléphone couché : onglets en une bande, commandes en colonne à droite, cuve entière.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : un juge de qualité par cuve (niveau puis définition, plancher 0,8) ; il n'y en avait aucun.

## Menus communs : ancien → nouveau (`si-menu.js`, `../menu/depuis-ecrin.js`)
| ancien | nouveau |
|---|---|
| onglets La lettre, Deux lettres, Cuves (liste) | plan |
| onglet Presse | plan ; avec l'instant en cours : « Tirer » (bas) |
| onglet Livre | gauche : « Livre » |
| le grand spectacle des encres (Plus) | gauche : « Spectacle » |
| lumière | bas : « Lumière » (liste au lieu du tour) |
| pause | haut |
| gestes de la cuve | bas ; au-delà de trois, bulle « Geste » |
| annuler, tirer, Départs, Réglages de la cuve, Recommencer | bas |
| son | haut |
| aide, réglages généraux (qualité, mouvement doux, texte) | « Réglages » ; gaucher : « Général » |
| plein écran | haut |
| photo | haut (nouveau) |

Exceptions gardées : presse, livre et spectacle ont leurs commandes ; le menu se cache pendant le spectacle.
