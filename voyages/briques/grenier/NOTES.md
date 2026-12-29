# La Compagnie du Grenier : menus communs

Menus : `gr-menu.js` (brique `../menu`, contrat `../menu/CONTRAT.md`). Peau `papier`, contour sombre épais.

## Restés à l'écran (exceptions au contrat)
- Palettes de l'outil en cours : pinceaux (`#brosses`), caisse de pièces (`#caisse`). Visibles seulement quand le menu du bas est ouvert.
- Bulle de la pièce choisie (`#selection` : tourner, dupliquer, ranger, fermer).
- La manette (`#conduite` : frein, manette, sifflet, vitesse, fermer), dès qu'on conduit.
- Objectif d'un défi (`#df-barre`, texte seul), noms sur le plateau.
- Pages du module, qui s'écartent des menus ouverts : dépôt, carnet, banc d'essai, liste des défis, ciel, cartes.
- Messages, bulles, onomatopées, cadre rouge de « N'importe quoi », lueurs des raretés.

Sur les pages (carnet, banc, défis, dépôt), la rangée du bas ne porte que leurs actions (`retour`, puis `carnet-decouvertes`, `carnet-raretes`, `carnet-photos`, `carnet-defis` ; `banc-0` à `banc-4`, `banc-lance`, `banc-essayer` ; `au-carnet` ; `sur-la-voie`). Leurs propres boutons équivalents ne s'affichent que menu du bas fermé.

## Ancien → nouveau
| Ancien | Nouveau (`data-mn`) |
|---|---|
| Menu « Mes réseaux » : liste, effacer | haut, droite : Garder (`sauver`), avec « Garder ce moment » (`enregistrer` : une copie) |
| Repartir du réseau d'ouverture, Grenier vide, Exporter, Reprendre un fichier | Garder (`nouveau`, `vide`, `exporter`, `reprendre-fichier`) |
| Le ciel (cadran, menu), toucher la lucarne | Réglages (`ciel`) ; la lucarne reste |
| Je joue / Je règle / Je dirige | colonne de gauche (`etage-1`, `etage-2`, `etage-3`) |
| Découvrir : Carnet, Banc | colonne de gauche (`carnet`, `banc`) |
| Découvrir : Défis | Plan (`plan:grenier/dNN`) ; liste avec étoiles : bouton « Défis » du carnet |
| Annuler, Refaire | bas (`annuler`, `refaire` seulement s'il y a à refaire) |
| N'importe quoi | Réglages (`folie`) |
| La grue | Réglages (`la-grue`) ; bas (`grue`) en folie ou après un déraillement, qui la propose aussi par un message |
| Son | haut (`son`, maintenir : volume) |
| Plein écran | haut (`plein`) |
| Six outils | bas (`outil-main`, `outil-voie`, `outil-terrain`, `outil-poser`, `outil-train`, `outil-gomme`) |
| Table, Tapis, Grenier | bas (`lieux`, puis `lieux:table`, `lieux:tapis`, `lieux:piece`) |
| Cartes (étages 2 et 3) | bas (`cartes`) |
| Conduite : Côté, Cabine, Fenêtre, Poursuite, Promenade | bas (`vue`) |
| Conduite : Tout seul, Atelier, Ranger | bas (`auto`, `atelier-train`, `ranger-train`), et `lacher-train` pour quitter |
| Défi : Partir, Au départ | bas (`partir`, `au-depart`) |
| Défi : ?, Quitter | bas, groupe `plus` (`aide`, `quitter-defi`, avec `train`, `refaire`, `lieux`) |

Ajouté par le menu commun : pause et vitesse (½, 1, 2 ; le monde et le juge des défis ensemble), temps passé et heure du grenier, zoom, recentrer, photo, cacher les boutons, plan. Pas de « reculer » ni de néon.
