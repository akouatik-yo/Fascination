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
- `RO.metal.qualite` : 1 = vif (défaut), 2 = l'original complet, 0 = l'original allégé. `RO.metal.banc` : coupures pour mesurer.
- Définition jugée au temps, une valeur par machine (`ro-base.js`, `juger`), cible 30 images par seconde.
- Essais : écart contre la formule exacte dans Node ; onze machines comparées à l'original en images figées. Vitesse sur tablette : à mesurer (banc 2).
