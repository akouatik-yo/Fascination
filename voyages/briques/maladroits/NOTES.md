# Les maladroits — notes

Des créatures en objets trouvés, à yeux autocollants, qui apprennent vraiment à avancer. `index.html` (scripts à part) ou `maladroits-autonome.html` (un seul fichier, ouvrable tel quel) ; tous deux produits par `node construire.mjs`. L'architecture est dans `CONTRAT.md`, la coquille dans l'en-tête de `ml-coquille.js`.


## De vrais objets (29/12)
- Demande : des objets qui se comportent comme des objets et pas comme des images (l'accordéon), plus d'objets de base, plus de points d'accroche, moins de bugs de collision.
- `ml-objets2.js` : 38 objets de plus, familles du tiroir, points d'accroche (6 à 14 par objet, 7 par membre), mécanique interne (`interne` : couvercle, lames, roues, bille, peau souple).
- L'accordéon ventru : deux flasques et trois segments qui coulissent et pivotent ; le soufflet est tiré par ses muscles (`ample`, ml-lignee.js), dessiné d'un seul tenant.
- Atelier : pièce aimantée, nœud à menu (articulé, ressort, raide, muscle, détacher), greffe d'une patte sur une patte, objet au bout d'une patte.
- Tous les pensionnaires ont réappris (`moteur: 2` sur la commande) ; bouton « Réapprendre » pour les familles d'avant.
- `essais-chocs.mjs` mesure les collisions. Au salon, « traversées » compte aussi un pied enfoncé de plus de la moitié d'une enveloppe ou d'une règle (quelques millimètres).

## La table (`ml-table.js`)
- À l'ouverture, le galet seul ; « Voir sa fratrie » (ou au bout de 24 s) : huit petits tombent sur huit pistes, même ligne de départ. L'essai dure 12 s (arrêté plus tôt si tous sont immobiles depuis 3 s). On touche un ou plusieurs parents, sinon les suivants naissent au bout de 4 s. Le parent passe devant eux, sur sa propre piste.
- Étiquettes : la distance au mètre ruban (lue dans la physique), « la plus douée » (la meilleure note, qui n'est pas toujours la plus loin), « aidée » si on l'a attrapée.
- « Passer 10 générations » : les dix sont calculées pour de bon, puis on voit la dernière.
- La famille de chaque créature est gardée dans le navigateur (`maladroits.v1`) ; le menu « ⋯ » l'exporte et la reprend.

## Réglages du cadrage
Paysage : deux colonnes de quatre pistes (`LARGE_PISTE`), chacune sa ligne de départ, à 44 cm au moins l'une de l'autre (`ENTRE`, élargi si la portée va plus loin) ; la caméra s'ajuste sur la projection réelle, entre la ligne du haut et les boutons. Portrait : huit pistes empilées (`ECART`), sans défilement.
La physique d'une portée ne part qu'une fois tout le monde posé et fait exactement les pas de l'essai noté : les distances à l'écran sont celles de la lignée (hors créature attrapée).
« Une idée ! » : la meilleure note en cours ET le corps porté, à l'endroit. C'est rare (galet : générations 15, 43, 46…).

## Son
Muet à l'ouverture. Chocs d'après la matière qui touche et celle qui est touchée, frottement continu, petits souffles rares (effort, dépit, joie) : jamais deux à la fois.

## Pas vérifié
Vraie tablette et vrai téléphone (fluidité, chaleur, toucher) ; écoute à l'oreille des sons (seuls les niveaux ont été mesurés).

## 28/12 : définition relevée
Plancher de définition 0,7 de la toile (`ml-scene.js`) : la fratrie 957 → 1400 px de large. À mesurer.

## Menus communs et manette (ml-menu.js) : ancien → nouveau

| Ancien | Nouveau |
|---|---|
| Barre des cinq pièces | Menu du haut, Plan ; raccourci « L’atelier / La table » à gauche |
| Rangée d’actions de chaque pièce | Rangée du bas (mêmes noms, mêmes identifiants `data-mn`) |
| Pause, Ralenti, Vite ×4, Plus vite | Menu du haut : lecture/pause, vitesse |
| Image −, Image + (rejeu) ; Numéro suivant | Menu du haut : reculer, avancer, suivant |
| Bouton Son | Menu du haut : son |
| ⋯ : petits différents | Réglages |
| ⋯ : garder / reprendre un fichier | Garder (avec les créatures et les salons gardés, désormais rouvrables) |
| ⋯ : plein écran | Menu du haut |
| Effacement après 5 s | Menus fermés au repos |

Restent à l’écran : le titre à l’ouverture, le tiroir de l’atelier, le fil du salon, les étiquettes de la table.
Manette : à l’atelier (pièce ou œil choisi : à plat en x et hauteur, rotation, taille, copier = miroir) et au salon à ranger (gauche/droite, la pièce saute par-dessus sa voisine).
