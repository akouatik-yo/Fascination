# Le phare aux trois ombres

Globale `PH`, scripts classiques, hors ligne, WebGL 2, paysage. Une page reçue a donné l'idée et le calcul du volume ; l'image est refaite. Contrat : `CONTRAT.md`. La troisième ombre et la fin du film sont une surprise : ne les décrire nulle part dans le dépôt.

## Construire
```
node construire.mjs                      # phare-autonome.html
node ../attente/autonomes.mjs phare      # pose l'écran d'attente (à relancer après chaque construire)
```
`index.html` ne suffit pas en `file://` (images refusées par WebGL). Boutique : `futur:ombres` ouvert par `notes.json` (`ouvre`).

## Fichiers
| fichier | rôle |
|---|---|
| `ph-base.js` | WebGL 2, matrices, boucle à pas fixe, doigts, passage d'une vue à l'autre |
| `ph-lumiere.js` | le faisceau, les ombres portées, la mémoire de lumière, la finition |
| `ph-mer.js`, `ph-ile.js`, `ph-bateau.js` | mer et caméra ; île, jetée, objets, chat ; voilier |
| `ph-oeuvre.js` | la sculpture d'origine déjà calculée (34 Ko, illisible exprès) ; `node construire.mjs --oeuvre` si `ph-volume.js` change sa forme |
| `ph-volume.js`, `ph-lanterne.js` | le volume (calcul pur) et la chambre des ombres, dessin au doigt |
| `ph-silhouettes.js`, `ph-sculptures.js` | vingt sculptures en plus (128 × 96 × 128) : silhouettes serrées, volume bâti sur l'appareil, objets trouvés |
| `ph-film.js` | le film (environ cinq minutes, sans paroles) ; tout se déduit de l'heure du film |
| `ph-guide.js` | `PH.barre` (voilier mené d'ailleurs) et la passe à la lumière |
| `ph-carte.js` | la carte postale (PNG, `SOCLE.exporter` s'il existe) |
| `ph-sons.js` | sons calculés par `../son/moteur-son.js`, muet au départ, aucun bruit continu |
| `ph-coquille.js` | boutons, ouverture, « Longue mémoire » |
| `ph-banc.js` | « Mesurer » (deux minutes, un tableau à capturer) : page autonome seulement, jamais dans `index.html` ni l'application |

## À savoir
- La pièce retirée dans la lanterne ouvre la passe : en redescendant, petite tempête ; le voilier va vers l'eau où la lumière insiste (plus d'une demi-seconde). Il touche, recule, attend : aucun échec.
- Un toucher pendant le film rend la main ; « Reprendre le film » repart deux secondes plus tôt.
- Le film emploie l'île d'origine, même si un dessin est construit ; le dessin revient ensuite.
- Essais : `window.PH_CAPTURE=true`, `PH.demarrer(toile,{capture:true})`, `PH.pas(1/60)`, `PH.peindre()`, `PH.film.lancer(0)` puis `PH.film.aller(t)`.

## Fluidité (v12)
- **Paliers** (`PH.PALIERS`, `ph-base.js`) : définition 0,5 / 0,6 / 0,7 / 0,85 / 1, un juge par vue (brique `qualite`, 30 images/s visées, au temps, retenu par appareil). Une sonde (`fenceSync`) mesure la carte de loin en loin : on ne remonte que s'il reste de la place. `PH.regler({finesse:…})` avec `PH.fixe = true` pour les essais ; `PH.demarrer(toile, { capture: true, reglage: {…} })`.
- **Mer** : profondeur d'abord, mer du plus près au plus loin, ciel en dernier. La distance à l'œil est dans l'alpha de la couleur : positive sur la terre et les objets, +256 sur le voilier, **négative sur l'eau et le ciel** ; tout nuanceur opaque doit l'écrire, tout mélange doit laisser l'alpha (`blendFuncSeparate(…, ZERO, ONE)`). Reflet et ombre du voilier une image sur deux. Ombre fixe de l'île sur la mer : un plan 1024² déjà adouci (`uPlan`). Houle longue par sommet, deux rides par point, couleurs en demi-précision, détails arrêtés à 48 unités.
- **Lissage au fil des images** (`L.finir`, `PF`) : plus d'échantillons multiples (10 à 13 ms sur la tablette). `cam.vpJ` est la vue décalée d'une fraction de point (terre, objets, voilier) ; `cam.vp`, la vue droite (mer, ciel, gouttes). L'image réunie (tons, flou, faisceau) reprend 11 % de neuf par image, bornée par ses voisins ; le voilier est suivi par sa propre matrice. Matières lues plus fin que la définition calculée (`uBi` = log2(finesse) − 0,3, reflet excepté) et rehaut du grain sur la terre et les objets seuls (alpha de l'image réunie). `L.neuf = true` oublie l'histoire. Une capture isolée est crantée : peindre au moins huit images (`PH.sansEcran = true`, puis `L.montrer(gl)`).
- **Lanterne** : décor et objets gardés en deux images, refaits seulement si quelque chose bouge (la sculpture qui tourne : le plateau seul, dans une petite cible) ; au repos, une superposition et le petit carré de la pièce qui luit.
- **Ouverture et arrêts** : tous les programmes lancés d'abord, lus ensuite (`PH.verifier`) ; images par `createImageBitmap` ; préparations en `function*` (`PH.derouler`, tranches de 9 ms) ; chaque programme est dessiné une première fois derrière l'écran d'attente, un par un, en attendant la carte (`PH.chauffer`, `PH.carteLibre`) ; travaux en marche par `PH.plusTard(nom, générateur)`. Les îles du film se calculent d'avance (`PH.ile.prevoir`). La carte postale se compose en une dizaine d'images.

- **Film régulier** : une île redemandée à l'identique (début et fin du film) n'est plus recalculée ; en métamorphose, les ombres de l'île sont refaites en quatre images (`L.ombreDouce`) et la pose envoie un mégaoctet environ par image (`yield 1`). Le banc nomme l'étape du plus long arrêt (`PH.etape`).

## Restes
Menus, textes et aide reportés. Vitesse, sons à l'oreille et gestes à vérifier sur la tablette et le téléphone (ici : rendu logiciel).
- 28/12, ouverture : l'échauffement des programmes usait la demande d'ombres de l'île sans la peindre ; le faisceau n'éclairait ni la mer ni la voile avant le film. Redemandée avant le dessin complet (`ph-base.js`).

## Menus communs (`ph-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| La mer | plan (`plan:phare/mer`), `recentrer` en mer, « Descendre / En mer » depuis la chambre |
| La lanterne | rangée du bas en mer (`lanterne`) et plan |
| Le film, Carte postale | colonne de gauche (`film`, `carte`) |
| Reprendre le film, Rallumer le tour, Longue mémoire | rangée du bas (`reprendre`, `rallumer`, `memoire`) |
| Dessine tes ombres, L’original, Mon dessin, Descendre | rangée du bas (`dessiner`, `original`, `dessin`, `descendre`) |
| Son, Plein écran | menu du haut (`son`, `plein`) |
| `#phb` (Mesurer) | colonne de gauche (`expert`) |
| boutons de la page des deux verres et de la carte | inchangés |

Nouveau : zoom, et stick droit de la manette pour tourner autour de la mer.

## La salle aux trois lampes (29/12/2026)
- Lampes DEVANT le plateau : lumière horizontale à -45°, 0° et +45° ; les deux objets d'une sculpture peuvent se former ensemble à gauche et à droite. Chaque toile n'est éclairée que par sa lampe. Toucher une lampe l'éteint ; la glisser la déplace ; celle du milieu monte à la verticale et commande `PH.phare.zenith`.
- Faisceaux (`FS_FAIS`) : trente tranches par lampe entre la sculpture et la toile, chacune portant le masque de l'ombre ; image au tiers, refaite seulement quand une ombre bouge.
- Orientation = quaternion (`etat.q`) ; `actions.sculpture(id)`, `actions.tourner(dx, dy, dz)`. Objet reconnu à 4° près (haut à 7°), tenu 0,5 s : `PH.dire('trouve', { sculpture, objet, ecran })`. Départ toujours brouillé.
- La taille du volume est portée par l'objet (`o.taille`) ; absente = 96 × 64 × 96.
- Galerie : `ph-menu.js` (« Sculptures ») ; ne jamais y nommer un objet non trouvé.
