# Le Temps des rouages — notes
Horlogerie, serrurerie et mécanismes ; onze machines dans un studio noir. Globale `RO`. Le contrat (`CONTRAT.md`, avec ses « Ajouts ») fait foi sur les formats ; ici, l'état et les points à surveiller.
## Machines (galerie `RO.objets`, une seule en mémoire à la fois)
- **La grande horloge** (`ro-horloge.js`, `ro-voyage.js`, `ro-eclate.js`) : 316 roues et pignons calculés ; ouverture par l'intérieur (29 s), suivre la force, vue éclatée en marche, temps de -1 à +1 an par seconde, déranger et tout remettre.
- **Montre à tourbillon**, **machine à calculer à roues**, **calculateur grec** (`ro-tourbillon.js`, `ro-calcul.js`).
- **Automate qui dessine** (`ro-automate.js`) : dessin au doigt → cames taillées → la plume ne lit que les cames.
- **Quatre serrures** (`ro-serrures.js`). **L'Effeuilleuse** (`ro-effeuilleuse.js`), **la goutte de rosée** (`ro-rosee.js`), **la roue qui attend** (`ro-attend.js`, clin d'œil à « Machine with Concrete » d'Arthur Ganson, 1992).
- **L'établi** et **Réparer** (`ro-etabli.js`, `ro-reparer.js`) : solveur à part (manivelle, courroie, bielle), douze pannes à plusieurs solutions.
## Essais dans Node
`essai-horloge`, `essai-automate`, `essai-serrures`, `essai-petits`, `essai-effeuilleuse`, `essai-futiles`, `essai-etabli` (.mjs), quelques secondes chacun. Après tout changement de composition de l'horloge : `plan-horloge.mjs`, puis `essai-horloge.mjs`.
Page autonome : `node construire.mjs`, puis `node ../attente/autonomes.mjs rouages`.
## À relire par un scientifique avant diffusion
- Planétaire de la grande horloge : longitudes MOYENNES (jusqu'à 25° d'écart pour Mercure). Lever et coucher calculés pour le 45e parallèle.
- Calculateur grec : nombres de dents repris des travaux de Freeth et coll. (2006, 2008), une partie non revérifiée à la source ; positions, caisse et cadrans dessinés librement ; marques d'éclipses calculées, pas celles du mécanisme antique.
- Goutte de rosée : forme par Young-Laplace, montrée grossie 3,6 fois ; l'image renversée dedans est plaquée, pas tracée.
## À surveiller sur tablette (rien n'est mesuré sur appareil)
Fluidité de la grande horloge (154 000 triangles de face, 178 000 au plus de près), ombres de l'automate (147 000 triangles au pire), image refaite dans la goutte, scintillement des arêtes de colonnes en rotation, sons à l'oreille.

## Métal vif (`ro-vif.js`, 27/12 au soir)
Mesuré sur la tablette (Mali-G76) : l'ancien métal coûtait 150 ms par image à lui seul. `ro-vif.js` refait le même calcul pour beaucoup moins : lampe principale exacte ; les cinq autres boîtes à lumière lues dans une table (direction du reflet × angle des stries, deux largeurs) pour le métal brossé et dans un cube pour le métal poli, toutes deux peintes par la formule d'origine ; textures à étage choisi à la main ; deux programmes (tout métal, puis émail, pierres, bois, images) ; profondeur d'abord ; finition en deux temps.
- Une machine qui change `RO.metal.BOITES` obtient ses propres tables (`RO.vif.pour`, six éclairages gardés). Boîtes 1 et 5 : groupe de devant ; 2, 3, 4 : groupe du fond, une couleur par flanc.
- `RO.metal.qualite` : 1 = vif (défaut), 2 = l'original complet, 0 = l'original allégé (compilés seulement si on les demande). `RO.metal.banc` : coupures pour mesurer.
- Définition jugée au temps, une valeur par machine (`ro-base.js`, `juger`), cible 30 images par seconde.
- Essais : écart contre la formule exacte dans Node ; onze machines comparées à l'original en images figées.

## Remontée temporelle (`ro-temps.js`, 28/12, nuit)
La scène est calculée à 0,42–0,85 de l'écran (départ 0,55 au tactile), décalée d'une fraction de point à chaque image, sans échantillons multiples ; `TEMPS` accumule à la définition de l'écran (à 0,8 de l'écran si le calcul descend sous 0,5).
- **Brique autonome** : mode d'emploi en tête du fichier. Il faut une sortie 1 en RGBA16F : déplacement, numéro de pièce (0 à 255) + confiance, profondeur. Le numéro permet de jeter l'historique là où une autre pièce apparaît.
- **Déplacement d'une pièce** : `tex.pa` (les places de l'image d'avant) et `VA` (la vue d'avant). `fier` retire sa confiance à une pièce qui tourne de plus de 11° par image (balancier) : elle reste en calcul simple, contours lissés dans `compo`.
- **Pièce qui se déforme** : `RO.metal.vivante` (deux tampons à elle ; attribut 4 = forme d'avant). Ne plus écrire dans le grand tampon en marche.
- **Dessins ajoutés dans l'image du métal** (fleur, goutte, ciel) : `RO.metal.INVITE_VS/FS`, `decaler`, `invites`. Tout nuanceur opaque doit écrire `mv`, y compris avant un `return` ; `invites.fondre(true)` autour des mélanges.
- **Une vue de plus dans la même image** (photographie de la goutte) : option `aPart: true`.
- **Finesse des textures** : `PX` (dérivées) et `BI` (étage) ramènent stries et images à l'écran, pas au calcul réduit.
- Une capture isolée est crantée : peindre une vingtaine d'images d'abord. `RO.metal.temps = false` rend l'ancien chemin.
- **Nuanceur** : demi-précision (`f1` à `f4`), boîtes en rayons de studio, `H()` + `RO.vif.demi = true` pour voir l'image réellement arrondie. Les triangles sont rangés métal d'abord (`ranger`, ro-pieces) : chaque sorte a son programme, `nA` et `nDA` comptent les autres.
- Feuille de l'automate : trois textures à elle en tour de rôle (`RO.metal.imPropre`).
- Cartes d'ombre et de hauteurs : pas refaites si rien n'a bougé.
- Limites connues : stries adoucies sur ce qui tourne vite ; petits éclats au bord des dents rapides ; perlage un peu moins gravé qu'en pleine définition.
- Vitesse sur tablette : à mesurer (banc 3).

## Fluidité v12 (28/12)
Flou de profondeur seulement s'il se verrait (`cocMax`) ; pièces noyées dans le flou : métal sans stries (`RO.vif.P.court`) ; Effeuilleuse : bruit lu dans un volume ; cage du tourbillon sans flou (il revient en vue éclatée). Gains NON mesurés sur tablette (page de mesure 4). Élimination des dos essayée et écartée : le boîtier de la montre n'est pas orienté partout.

## v13 — la beauté d'abord (28/12 au soir)
- Automate : la feuille n'est plus envoyée par un dessin accéléré suivi de generateMipmap (9,7 s d'attente sur 13 s de repos, tablette) : dessin en mémoire ordinaire, réductions calculées ici (en lumière), seule la région touchée part à la carte. Même image (comparée). Gain à mesurer sur tablette.
- Juge (`ro-base.js`) : ne descend plus que sous 23 images par seconde (43 ms, but 40), remonte par crans de 0,05 quand le coût prévu tient dans 40 ms ; mémoire repartie à neuf (`ro-finesse-5`). Plancher inchangé (0,42).
- Tourbillon et Effeuilleuse laissés à 20 : le métal est le coût (banc 51 → 23 ms en le simplifiant), pas de gain sans perte à moindre frais. Arrêts au changement de machine et dans « suivre la force » : sous le fondu au noir.

## Menus communs et manette (ro-menu.js) : ancien → nouveau

| Ancien | Nouveau |
|---|---|
| Flèches entre machines | Menu du haut : précédente / suivante ; Plan |
| Suivre la force, Éclater, Le temps, Tout remettre, Maintenant | Rangée du bas de la grande horloge (éclater et le temps : curseurs) ; pause en haut |
| Revoir l’ouverture | Réglages |
| Son, plein écran | Menu du haut |
| Barres des petites machines et des serrures | Rangée du bas ; ce qui était derrière « Déranger » reste dans « Déranger » |
| Établi : Annuler, Tout vider | Rangée du bas |
| Établi : Exemples | Colonne de gauche |
| Établi : Garder, Ranger 1 à 3, Reprendre | « Garder » (trois emplacements) |
| Réparer : ‹ ›, compteur | Colonne de gauche « Les pannes » ; « Suivant » en bas une fois la panne réparée |
| Réparer : Annuler, Recommencer, ? | Rangée du bas |

Restent à l’écran : le tiroir des pièces et la barre de la pièce choisie (outils de l’atelier), la fiche de la pièce touchée, les textes d’information.
Manette (établi et réparation) : pièce choisie à plat et en hauteur (ce qui tient au même arbre suit), rotation (came, levier), taille (dents, balancier), copier = Doubler.
Les anciennes barres restent dans la page, cachées : le menu les actionne.
