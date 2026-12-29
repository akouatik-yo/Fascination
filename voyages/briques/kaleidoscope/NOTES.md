# La Cathédrale de poche : notes

Kaléidoscope réécrit en modules (contrat : `CONTRAT.md`). `node construire.mjs` → `kaleidoscope-autonome.html` (un fichier, aucune requête réseau, file://).
`node construire.mjs --images <dossier des PNG>` refait les copies WebP et `kc-images.js`. `node banc.mjs <dossier>` : captures et parcours (portrait, paysage).

## Fait (noyau, interface, son, assemblage)
- Noyau : état unique, bus, neuf montages en trois familles, cinq charges, qualité adaptative, perte de contexte, recul tube ↔ nef réversible (9 s).
- Interface : lunette de laiton (double toucher = plein écran), menu Tube · Nef · Lanterne · Nuit · Bain · Néon, verrerie, miroirs avec vignettes,
  chambre ouverte avec le domaine des miroirs tracé, poignée de cuivre, pincement, tout s'efface après 7 s.
- Son : muet jusqu'au premier toucher ; chocs de verre par matière, nappe après 12 s, réverbération qui grandit avec le recul.
- Sauvegarde : reprise automatique (l'ouverture reste noire, au tube), « Mes compositions », export et import.
- Images : planche détourée (24 objets, rectangles dans `images/planche.json`), dallage, laiton et cuir raccordés.

## Les autres parties
- Chambre et miroirs (`kc-pieces`, `kc-physique`, `kc-cellule`, `kc-miroirs`) : pièces procédurales, contacts par impulsions, verre en lumière linéaire, neuf montages, promenade.
- Vitrail et cathédrale (`kc-vitrail`, `kc-lumiere`, `kc-nef`, `kc-neon`, `kc-ecorche`) : plombs par champ de distance, nef rastérisée, soleil projeté, néon, écorché.
- Nuit et jeux (`kc-nuit`, `kc-orgue`, `kc-bain`) : Nuit des verriers en cinq mouvements (1 min 30, 2 min 10, 2 min 10, 2 min 30, 1 min 40 : 10 min), lanterne, orgue, bain marbré.
Le détail de chaque méthode est en tête de fichier ; les crédits sont dans `LICENCES.txt`.

## Remplaçants
`kc-bouchons.js` ne sert que si le vrai fichier manque (chambre, physique, miroirs, nef rudimentaires). Il disparaît de fait quand tout est là.

## Non vérifié
Son à l'oreille ; tablette réelle (toucher à plusieurs doigts, vitesse) ; export et partage dans l'application.

Bouton du son : `aria-pressed` dit s’il est allumé (le robot d’essai le coupait et le laissait coupé).

Ouverture : la composition de première visite est cuite au repos (kc-repos.js ; « node cuire-repos.mjs » après tout changement des pièces ou de la physique) ; une composition reprise n'est plus refaite tomber ; un changement de poignée tombe à part, par tranches (KC.pieces.changer).

Physique : contacts, voisins et vitesses vivent dans des tableaux plats (aucune allocation par pas) et les pièces naissent toutes avec les mêmes propriétés ; résultat identique au bit à l'ancien calcul, 7 à 8 fois moins cher. Une propriété de pièce ajoutée se déclare dans `fabriquer` (kc-pieces.js), sinon la lecture redevient lente.

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.
- 28/12 : échantillons multiples (16 bits, plein écran) gardés au seul palier « beau » pour la Nef, la Nuit et la Lanterne ; aux autres paliers, bords adoucis dans la passe de tonalité (`KC.LISSE_GLSL`, kc-noyau.js). Les plombs fins des lancettes sont un peu plus crénelés vus de près (×3). Non mesuré sur tablette.

## 28/12 au soir : le tube moins cher, à image égale
- Au tube, la chambre n'est peinte que dans le rectangle que les miroirs lisent (le secteur de 30° pour douze poires), les miroirs et le halo seulement dans le carré de la lunette, la passe des reflets s'arrête dès le reflet connu. Avant/après : identique au point près (quinze vues, tablette et téléphone).
- Plancher de définition porté de 0,6 à 0,72 ; première visite sur tablette à 0,85. Lancettes hautes : les plombs pointillés sont redevenus des traits (part de couverture par point). Images par seconde non mesurées sur tablette.

## Menus communs (`kc-menu.js`) : ancien → nouveau
Restent à l'écran : la poignée de cuivre et les établis propres à un espace (bain, orgue, nuit, cadran des heures).

| Ancien | Nouveau |
|---|---|
| Onglets Tube, Nef, Lanterne, Bain | bas « Lieux » et plan (« Reculer » et « Au tube » aussi en bas) |
| Onglet Nuit | gauche « La Nuit » |
| Onglet Néon | haut : néon (et « Lieux ») |
| Son | haut : son |
| Photographier | haut : photo |
| Fond noir / lumière du jour, Aide et crédits | Réglages |
| Verrerie, Miroirs, Ouvrir, Promenade | bas |
| Orgue | gauche « Orgue » |
| Garder : liste, Exporter, Importer | « Garder » |
| Barre de la nef | bas (« Regards » si trop nombreux) |
| Barre de la chambre ouverte | bas |

Manette : stick droit = tourner le tube.
