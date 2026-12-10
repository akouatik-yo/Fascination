# Le feu d'artifice — notes (lot 4, puis lot 4 bis : modèle de pièce, magasin, bac à sable, décor photographique)

Ouvrir `index.html` (scripts séparés) ou `artifice-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`, images en base64) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police. JavaScript simple (pas de modules ES), dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `artifice-couleurs.js` | la couleur par la physique : sels (raies et bandes + continuum, ramenés dans la gamme par OkLab), corps noir (Planck × CIE) | 9 Ko |
| `artifice-glsl.js` | les nuanceurs : segments doux, effacement, somme des persistances (où le décor cache les feux), fumée, pièces posées, halo, cuisson du cadrage, éclairage des surfaces en quart de définition, composition (photo, plage, fond noir) | 31 Ko |
| `artifice-sim.js` | la simulation, sans DOM : étoiles, recettes, bombes (direction, poussée, impact au sol), émetteurs, groupes de lumière, fumée (teintée pour les fumigènes), grille de chaleur au sol | 32 Ko |
| `artifice-pieces.js` | **le modèle de pièce et son interprète** (une pièce = des données ; l'interprète la fait tirer) | 56 Ko |
| `artifice-magasin.js` | **le magasin** : 127 pièces en 13 familles, en données pures (JSON), la palette, les calibres | 41 Ko |
| `artifice-spectacle.js` | le spectacle sans fin, écrit en « cues » du modèle de pièce | 11 Ko |
| `artifice-son.js` | le son (retard de la distance, convolution par lieu ; ajoutés : pétard, mèche) | 14 Ko |
| `artifice-images.js` | la photo de l'étang (WebP, 169 Ko) et ses masques (PNG, 43 Ko), en base64 | 267 Ko |
| `artifice-moteur.js` | la vue, le cadrage de la photo, les postes de tir, le rendu WebGL2, les pièces posées, le mode pas à pas (vignettes), le repli 2D ; API `ARTIFICE.creer(hôte, réglages)` | 42 Ko |
| `bac-a-sable.js` | **le bac à sable générique** (indépendant des feux) : objets posés, sélection, gestes, formes, mèches, allumage, propagation, petite physique, annuler, sauvegarde | 38 Ko |
| `artifice-bac.js` | la liaison feux ↔ bac à sable : atlas des pièces, caméra de la plage, mise à feu, chaleur et souffles | 12 Ko |
| `artifice-page.js` | la page : les trois espaces, le magasin et ses vignettes rendues, la fiche, le bac à sable et ses outils | 41 Ko |
| `index.html` | la page et sa feuille de style | 22 Ko |
| `artifice-autonome.html` | tout ce qui précède dans un seul fichier | ≈ 616 Ko |

Aucune bibliothèque tierce (pas de fichier LICENCE à joindre ; voir « Briques open source », plus bas). Paramètres d'essai : `?espace=magasin|bac`, `?spectacle=0`, `?prechauffe=0`, `?qualite=legere|normale|fine`, `?rendu=2d`. Pour les bancs : `window.__artifice` (`M` le moteur, `AB` le bac à sable des feux, `V` le rendu des vignettes, `allerA(espace)`, `exemple('tas'|'ligne'|'scene')`, `ouvrirFiche(id)`…), `M.regler({ figer: true })` puis `M.avancer(dt)` / `M.pas(dt)` pour avancer pas à pas, `M._vis(x, y)` (la cuisson en un pixel). Crédits : `voyages/CREDITS.md`, sections « Lot 4 » et « Lot 4 bis ».

## Lot 4 bis — ce qui a changé

Le rendu des feux du lot 4 (traînées par persistance, lumière des éclats, fumée éclairée, courbe filmique) est gardé tel quel. Ce qui change : **les pièces deviennent des données** interprétées par un seul moteur ; **le magasin** passe de 37 à 127 pièces, réglables, aux vignettes rendues ; **le bac à sable** est nouveau et générique ; **les décors procéduraux sont remplacés par une photo** de l'étang (masques, reflets, re-éclairage) ; **l'interface** a trois espaces et la place du compositeur. `artifice-catalogue.js` (pièces écrites en code) est supprimé.

### 1. Le modèle de pièce

Une pièce est un objet JSON, sans fonction. Le même objet sert au magasin (fiche, vignette), au bac à sable (corps posé au sol, mèche, masse), au spectacle et au compositeur à venir. `ARTIFICE_PIECES.normaliser(def)` complète les valeurs par défaut selon le `type` ; `tirer(S, piece, placement)` la met à feu dans la simulation.

```jsonc
{
  "id": "pivoine-pistil",              // identifiant unique (chaîne)
  "nom": "Pivoine à pistil",           // nom affiché
  "famille": "pivoines",               // famille du magasin (voir ARTIFICE_MAGASIN.FAMILLES)
  "motif": "pistil",                   // dessin de secours (sans WebGL2)
  "desc": "Des pétales d’une couleur autour d’un cœur d’une autre.",
  "type": "bombe",                     // mécanisme de tir : bombe | salve | fusee | chandelle | batterie | mine | comete
                                       //   | fontaine | rampe | cascade | roue | tourbillon | girandole | bengale | cierge
                                       //   | petard | chapelet | fumigene | lance
  "calibre": 100,                      // mm ; règle la hauteur (145 m à 100 mm, ∝ calibre^0,85), la vitesse d'éjection
                                       //   (∝ calibre^0,8 : gerbe de ≈ 120 m à 100 mm), le nombre d'étoiles (∝ calibre^1,1)
  "hauteur": null,                     // m, altitude d'éclatement (sinon déduite du calibre) ; le temps de vol en découle
  "couleurs": ["bleu", "citron"],      // couleurs par défaut : sels (rouge, carmin, orange, jaune, citron, vert, turquoise,
                                       //   bleu, violet, pourpre, rose, lilas), métaux (or, argent, blanc), « hasard », « arcenciel »
  "choix": 2,                          // combien de couleurs l'acheteur peut choisir (0 : pièce à couleur fixe)
  "queue": "discrete",                 // traînée de la bombe qui monte : or | argent | couleur | discrete | aucune
  "siffle": false,                     // sifflet à la montée
  "meche": { "retard": 0.2, "expo": 0.25 },   // s entre l'allumage et le départ (bac à sable) ; exposition de la mèche
                                       //   aux étincelles et aux souffles, 0 à 1 (propagation)
  "densite": 1, "puissance": 1,        // multiplicateurs
  "couches": [                         // ce qui se passe à l'éclatement (bombes, salves, fusées, chandelles, batteries, mines, comètes)
    { "effet": "sphere", "etoile": "nette", "n": 150, "couleur": 0, "vitesse": 1.05 },
    { "effet": "sphere", "etoile": "nette", "n": 60,  "couleur": 1, "vitesse": 0.45 }
  ],
  "coups": 8, "cadence": 0.55,         // chandelles, batteries, salves, chapelets : nombre de coups, intervalle (s)
  "eventail": { "motif": "Z", "angle": 30 },  // batteries et salves : droit | eventail | Z | W | V | alterne | croix | tournant | aleatoire
  "jet": { … },                        // pièces au sol : fontaines, rampes, cascades, roues, lances (voir plus bas)
  "duree": 12,                         // s, pièces qui brûlent (fontaines, bengales, fumigènes, lances…)
  "corps": { "forme": "mortier", "h": 1.15, "l": 0.38, "teinte": "#3c4048" }  // l'allure au sol (sinon déduite du type)
}
```

**Une couche** : `{ effet, etoile, couleur, couleur2, changement, n, vitesse, vie, taille, eclat, retard, monte, nb, incl, azim, figure, demi, jit, dv, ouverture, sous }`.
- `effet` : `sphere` (pivoine et toutes les sphères), `anneau` (`nb` anneaux, `incl`, `azim`), `figure` (`figure` : coeur, etoile, smiley, papillon, trefle, spirale, carre, lune), `palmier` (`n` palmes), `queue-cheval`, `cone` (mines : un cône le long de l'axe de la pièce, `ouverture` en rad), `comete` (une grosse étoile chevelue, coups de chandelle), `marron` (éclair et détonation), `eclair` (flash coloré), `bombettes` (bombe de bombes : `n` petites bombes, `retard: [a, b]`, `sous: { calibre, couches: [...] }`).
- `etoile` (la sorte d'étoile, table `ETOILES`) : `nette`, `trainee`, `chrysantheme` (sillage d'or), `chrys-argent`, `chrys-couleur`, `dahlia`, `saule`, `kamuro`, `kamuro-argent`, `brocart`, `pluie`, `pluie-argent`, `palmier`, `queue-cheval`, `strobe`, `crepitant`, `crossette`, `paillettes`, `poisson`, `abeille`, `figure`, `tardive` (invisible puis allumée : pointes colorées d'un saule), `comete`, `mine`. Les étoiles « au charbon » (saule, kamuro, pluie, palmier…) suivent le corps noir et ignorent la couleur.
- `couleur` : un indice dans les couleurs choisies (0, 1, 2), un nom, `"melange"` (toutes les couleurs choisies, alternées) ou `"arcenciel"`. `couleur2` + `changement` (fraction de la vie, 0,3 à 0,6) : étoiles changeantes. `vitesse` : relative à la vitesse d'éjection du calibre (un pistil vaut ≈ 0,4). `retard` (s) + `monte` (m/s) : un étage de plus, qui éclate plus tard (bombes à étages). `demi` : demi-sphère (bombe sur l'eau).

**Le jet** (pièces au sol) : fontaines et rampes `{ debit (étincelles/s), vitesse (m/s), ouverture (rad), vie (s), etoile: or|argent|couleur|crepitant, couleur, profil: constant|montant|pulse, nb, espace }` ; cascades `{ largeur, hauteur, etoile }` ; roues `{ bras, rayon, debit, couleur, vitesse }` ; lances `{ figure, points, taille, meche (s pour allumer toute la figure) }`.

**Le placement** (deuxième argument de `tirer`, ou de `M.tirerPiece(piece, o)`) : `{ x, y0, z (m) | u (−1 à 1 sur la largeur visible) et poste ('ciel' | 'barque' | 'barge'), couleurs, calibre, hauteur, densite, eclat, echelle (1 = vraie grandeur ; le bac à sable réduit à 0,5), retard (s), meche (bool : appliquer le retard de la mèche), pose() → { x, y, z, axe: [ax, ay, az], lacet } (pièce vivante, relue à chaque coup : une batterie qui bascule tire de travers), rapport(évènement) }`. L'interprète rapporte `{ type: 'depart' | 'coup' | 'explosion' | 'fin', x, y, z, energie, dir }` : c'est ce qui nourrit la propagation du bac à sable.

**Les durées** : `duree(piece, o)` (de l'allumage à la dernière étincelle) et `premierEffet(piece, o)` (au premier éclat, d'après le vrai temps de vol `tVol(h)`, même modèle de traînée que la simulation) servent à enchaîner les essais, à cadrer les vignettes et serviront au compositeur pour caler un éclat sur un instant.

### 2. Le magasin

127 pièces en 13 familles (`artifice-magasin.js`, données pures) : **pivoines et chrysanthèmes** 16 (pivoine, bicolore, à pistil, à trois pétales, arc-en-ciel, changeante, double changement, chrysanthèmes or, argent, coloré, à pistil, à pointes crépitantes, dahlias, paillettes, pivoine géante de 300 mm) ; **saules, kamuros, palmiers** 13 (saule d'or, à pointes colorées, saule pleureur de 200, kamuro or et argent, à pistil, brocart, pluies d'or et d'argent, palmiers or, argent, à cœur, queue de cheval) ; **anneaux et figures** 14 (anneau, double, croisés, à pistil, Saturne, cœur, cœur double, étoile, visage souriant, papillon, trèfle, spirale, carré, croissant) ; **effets** 13 (strobes blancs et colorés, œufs de dragon, crossettes, poissons, abeilles, marron d'air, marron au titane, pluie de paillettes, cœur de strobes, éclair coloré, bombe sur l'eau) ; **bombes à étages et bombes de bombes** 7 ; **chandelles romaines** 6 ; **compacts et batteries** 12 (mitraille, droite, éventail, Z, W, V, saules, kamuros, strobes, crossettes, compact final de 100 coups, palmiers) ; **fontaines, volcans, cascades** 9 (or, argent, colorée, crépitante, pulsée, volcan, gerbe de scène, chute du Niagara, cascade d'argent) ; **soleils, roues, tourbillons** 6 (soleil, roue de Catherine, grand soleil coloré, tourbillon, fleur au sol, girandole) ; **mines et mortiers en salves** 7 ; **fusées et comètes** 9 (fusée, sifflante, à saule, hurlante, comètes or, argent, à éclat, éventail de comètes, bombe sifflante) ; **au sol** 8 (bengales, cierge magique, pétards, chapelet, fumigènes) ; **feux au sol de spectacle** 7 (rideaux de gerbes et de fontaines, cascade de façade, figures de lances : cœur, étoile, soleil, sourire).

- **Réglages par pièce** (mémorisés) : les couleurs (une à trois selon `choix` ; la palette des sels, l'or, l'argent, le blanc, « hasard », « arc-en-ciel » ; les mélanges et changements sont dans la description de la pièce), le calibre (selon le type : 50 à 300 mm pour les bombes, 20 à 50 pour les batteries…), la hauteur (±30 %), la densité (50 à 160 %).
- **Essais** : toucher une carte la tire sur l'étang et ouvre sa fiche ; « Choisir plusieurs » permet de cocher des pièces puis **tirer ensemble** (réparties sur la largeur) ou **enchaîner** (une toutes les 1,4 s) ; « Poser au bac » les dépose sur la plage.
- **Vignettes rendues** : un second moteur (160 × 160, hors écran, décor « noir », sans son) tire chaque pièce, avance la simulation sans dessiner jusqu'à une seconde avant l'instant voulu, puis dessine les 1,4 dernières secondes (la persistance longue a besoin de ces images) et copie le canevas. Une vignette par image d'animation, à la demande, gardée en mémoire par réglage. **La fiche** montre un aperçu animé : le même moteur tire la pièce en boucle (la montée abrégée) dans un canevas 320 × 200.

### 3. Le bac à sable générique (`bac-a-sable.js`)

Indépendant des feux : il ne connaît que des objets posés sur un sol (plan y = 0), des mèches, de la chaleur et des souffles. L'hôte fournit la projection et dessine les objets ; le module dessine son interface (sélection, poignée, lasso, mèches, ordre, aperçu des formes) sur un calque 2D.

```js
const bac = BAC_A_SABLE.creer({
  hote,                                   // l'élément qui reçoit les gestes (le calque 2D y est ajouté)
  projeter(x, y, z) → { x, y, k },        // monde (m) → pixels CSS ; k = pixels par mètre à cette profondeur
  versSol(sx, sy) → { x, z } | null,      // pixels CSS → point du sol
  gabarit(donnees) → { r, h, masse, expo, meche, empilable },   // taille (m), masse (kg), exposition de la mèche (0..1), retard (s)
  declencher(obj) → { duree } | null,     // l'objet part (sa mèche a fini de brûler) : l'hôte lance son effet
  surChange(raison), surSelection(ids), surAllumage(obj), surEtat(obj), surPince(k),   // facultatifs
  cle: 'voyages-…',                       // préfixe de la sauvegarde locale
  limites: { x: [-30, 30], z: [20, 110] }
});
```

- **Objets** : `{ id, donnees (celles de l'hôte, sérialisables), x, y, z, lacet, incl, azim, r, h, masse, expo, retard, etat: 'pret'|'meche'|'actif'|'fini', support (l'objet sur lequel il repose), vx, vy, vz, wi }` ; `bac.pose(o)` → `{ x, y, z, axe, lacet }`.
- **Outils** (`bac.outil(nom, o)`) : `choisir` (toucher : choisir ; glisser : déplacer la sélection ; glisser dans le vide : lasso ; toucher deux fois un tas : passer à l'objet suivant du tas ; deux doigts : pivoter la sélection ou, sans sélection, `surPince` pour la caméra ; la poignée au-dessus d'un objet seul : l'incliner), `poser`, `meche` (tracée d'un objet à un autre, ou depuis le sol ; le tracé est simplifié en gardant les points les plus éloignés de la corde), `briquet` (ce que le doigt touche prend feu, objets et bouts de mèche), `forme` (`bac.forme` : ligne, arc, cercle, grille, V, cœur, tracé libre ; les objets choisis s'y rangent, sinon de nouveaux exemplaires la remplissent tous les `bac.espacement` m), `ordre` (toucher dans l'ordre de mise à feu).
- **Actions** : `poser(donnees, x, z)`, `dupliquer()`, `supprimer()`, `empiler()` (un tas : ≈ 45 % au sol en grappe, le reste en couches posées de travers sur les précédents), `disposer(forme, p)`, `pivoter(deg)`, `incliner(deg, azim)`, `relier(a, b, { points, vitesse })`, `allumer(ids, { intervalle })`, `allumerOrdre(intervalle)`, `allumerTout({ souffle })` (tout part, mèches de 0,05 à 0,6 s, un grand souffle au centre), `selection(ids)`, `tout()`, `rien()`.
- **Allumage** : une mèche allumée brûle à `vitesse` m/s (0,8 par défaut ; lente 0,5, rapide 2,5) et allume l'objet au bout ; un objet allumé allume les mèches qui en partent ; il part après son retard (entier à la main, au plus 0,4 s par une mèche ou dans l'ordre, au plus 1,2 s par une étincelle ou un souffle, la mèche prenant feu près du corps).
- **Propagation** : `bac.maj(dt, { chaleur(x, z, r) })` lit à chaque image l'énergie reçue autour de chaque objet prêt (rayon 0,8 m + son rayon) et l'allume avec la probabilité `1 − exp(−énergie × expo × dt × 0,4)` ; `bac.evenement(e, source)` traite ce que l'hôte rapporte : une **explosion** (énergie E) pousse les voisins dans un rayon 1,6 + 2,2 √E m (impulsion E / (d² + 0,25), divisée par la masse : glissent, se soulèvent, basculent, quittent leur support) et peut les allumer ; un **départ** ou un **coup** souffle plus faiblement et fait **reculer** la pièce elle-même (une batterie penchée part encore plus de travers).
- **Physique** (sous-pas de 1/120 s) : pesanteur, rebond mou, frottement au sol, bascule (au-delà de l'angle critique atan(r / (h/2)) la pièce tombe, en deçà elle se redresse), piles (un objet repose sur son support tant qu'il est dessus ; sinon il tombe), chocs entre disques au même niveau.
- **Annuler, refaire, remettre** : chaque édition est un instantané JSON (120 au plus) ; `remettre()` rend l'état d'avant la mise à feu (tout ce qui a bougé, brûlé, basculé) ; sauvegarde automatique locale (`localStorage`, sous `try`), sauvegardes nommées (`sauver`, `charger`, `sauvegardes`), `exporter()` / `importer(json)`, `reprendre()`.

**Ce qui est propre aux feux** (`artifice-bac.js`) : l'atlas des corps (mortier, fusée, tube, gâteau, cône, rampe, roue, disque, hélice, bougie, cierge, pétard, chapelet, boîte, cadre de lances), dessiné au canevas 2D une fois et posé en sprites éclairés par les feux (normale de cylindre, ombre de contact, mèche qui grésille, noirci une fois brûlé) ; la caméra de la plage (largeur et hauteur réglables, pincement) ; la mise à feu par le modèle de pièce, la pose vivante et le rapport des évènements ; la **grille de chaleur** de la simulation (cases de 0,5 m sur 90 × 130 m : chaque étincelle sous 1,8 m y dépose son éclat à chaque pas, et plus encore en touchant le sol ; elle s'éteint en ≈ 0,2 s). Les corps sont dessinés ×6 (de 0,8 à 3,2 m) et les effets réduits à 0,5 : sinon une pièce de 20 cm est un point quand ses étoiles montent à 40 m.

### 4. Le décor : la photo de l'étang

`etang-nuit.jpg` (1672 × 941, image générée par IA dans un duel arena.ai, crédit arena.ai) remplace les deux décors procéduraux. Un script hors du dépôt (`lot4bis/outils/masques.py` dans le bloc-notes de la session) en tire :
- **le ciel sans ses étoiles** : le masque du ciel (bleu dominant, ou clair et un peu bleu près de l'horizon, relié au bord haut de l'image par remplissage — l'eau qui reflète le ciel n'en est pas), les étoiles repérées par chapeau haut-de-forme (luminance − médiane 7 × 7) puis le ciel remplacé par sa moyenne lisse pondérée (rayons 22 et 60 px) ; réencodé en WebP qualité 82 (169 Ko) ;
- **les masques** (PNG RVB en demi-définition, sans alpha : un alpha nul ferait perdre les couleurs, prémultipliées au chargement) : R le ciel, G l'eau (sous la rive, rangée ≈ 399), B le premier plan (1 : jetée, poteaux, lanterne, roseaux ; 0,5 : les trois barques). Jetée, poteaux, lanterne et barques sont des polygones repérés sur l'image puis affinés par la couleur ; les roseaux, une masse dense sous une ligne par colonne et des tiges éparses (claires, non bleues) au-dessus.

**Le cadrage** (`cadrerPhoto`) : la photo couvre toute la largeur et descend jusqu'en bas ; l'horizon est à 60 % de la hauteur en paysage, 66 % en portrait ; au-dessus de la photo, son ciel est prolongé (la couleur de sa rangée du haut, foncée vers le zénith). En portrait, une fenêtre d'environ 45 % de la largeur, centrée sur ce qui compte (la lanterne, la jetée, la barque du milieu). La caméra des feux est déduite de la photo : focale ≈ 1 300 px de photo, œil à 1,8 m au-dessus de l'eau (d'après la longueur et la ligne de flottaison des barques : 17,7 et 37,7 m), horizon à la rangée 393.

**Où l'on tire** : les bombes derrière la forêt (520 à 640 m ; elles montent de derrière les arbres), les grandes pièces au sol (mines, chandelles, batteries, cascade de façade) sur des barges invisibles à 76 m, devant les arbres, les petites (fontaines, bengales, roues, fumigènes) sur les barques de la photo (échelle 0,3 à 0,4, éclat réduit), en ne gardant que celles qui sont à l'écran.

**Devant, derrière** : une passe de cuisson par cadrage écrit, en définition d'écran, la visibilité des feux lointains (le masque du ciel), celle des feux proches (tout sauf le premier plan), la nature du pixel et la proximité du ciel (moyenne du masque alentour, pour le liseré des arbres à contre-jour). **La lumière des feux est multipliée par cette visibilité** quand les deux persistances sont sommées (la tête d'une étoile, elle, l'est dès son dépôt, selon qu'elle est lointaine ou proche) : le halo ne déborde plus sur la forêt, et une gerbe basse passe vraiment derrière les arbres. La fumée suit la même règle (rayon négatif pour une bouffée « devant »).

**Les reflets** : l'eau de la photo ondule (lue à travers deux couches de bruit en perspective, sans prendre la couleur d'un objet voisin) ; les feux lointains s'y reflètent en miroir autour de leur ligne d'eau, et comme la lumière a déjà été cachée par les arbres, leurs reflets sont cachés par le reflet des arbres ; les feux proches (sur les barques) autour de la ligne d'eau de la lumière proche la plus voisine ; colonnes de scintillement de chaque lumière ; Fresnel.

**Le re-éclairage** : une profondeur est déduite de la nature du pixel (forêt de 95 à 280 m selon la colonne, barques à 17,7 et 37,7 m, ponton et roseaux sur un plan à 0,4 m) et une normale grossière (forêt de face, planches vers le haut) ; une passe en quart de définition calcule l'éclairage de chaque pixel par les huit lumières les plus fortes, en vrai 3D (source étendue de rayon r : `1 / (d² + 0,3 r² + 2)`, enveloppement, liseré des arbres quand l'éclat est derrière eux), qui sature doucement. La composition l'applique à l'**albédo estimé** (la couleur de la photo sans le bleu de la lune, bornée à 0,8) et l'ajoute à la photo « de nuit » (assombrie, un peu désaturée ; réglable, « Nuit » dans les réglages). Une pièce au sol (lumière sous 14 m) éclaire bien moins qu'une bombe (×0,07) : un bengale rougit sa barque, pas le paysage. La flamme de la lanterne vacille, et la lumière qu'elle pose sur la jetée avec elle. Les étoiles du ciel sont animées (scintillement), là où le masque du ciel le permet.

**La plage du bac à sable** : du sable (rides filtrées selon la distance, taches humides près de l'eau, galets, écume au bord, rive ondulée), éclairé par la lune et par les feux en vrai 3D ; le lac au-delà (miroir du ciel, de la forêt et des feux) ; une forêt lointaine en silhouette de conifères (procédurale, très basse et brumeuse : la photo n'en offre pas de bande assez large) ; le ciel de la photo, prolongé, avec ses étoiles animées.

Un seul décor photographique : un second aurait été une autre image d'archive de provenance non établie, ou un décor procédural, que le commanditaire jugeait laid.

### 5. L'interface

Trois espaces en bas de l'écran (Spectacle, Magasin, Bac à sable) et un quatrième bouton, **Compositeur**, marqué « bientôt » (il ouvre une carte qui décrit ce qui viendra). En haut à droite : son, réglages, informations (crédit arena.ai de la photo). Tactile d'abord (cibles de 44 px et plus), à la souris aussi ; dans le Spectacle, l'interface s'efface après 6 s. Le magasin est une colonne à droite en paysage, une feuille en bas en portrait : le ciel reste visible pour les essais. Clavier : 1, 2, 3 les espaces, espace pause, N final, S son, F plein écran ; dans le bac : Suppr, Ctrl+Z, Ctrl+Maj+Z / Ctrl+Y, Ctrl+D.

### 6. Mesures (lot 4 bis)

Mesuré dans Chromium sans tête, **rendu WebGL2 par SwiftShader** (tout sur le processeur, sans carte graphique) : ces chiffres classent les scènes entre elles, ils ne disent pas ce que fera une tablette. Bancs `lot4bis/outils/` du bloc-notes de la session (`mesures.js`, `chaine.js`, `pieces.js`, `ui.js`, `bac-ui.js`, `groupe.js`, `ordre.js`, `replis.js`), captures `lot4bis/captures/`. Images par seconde, moyenne (5ᵉ centile bas) :

| Scène | 390 × 844 `index.html` | 390 × 844 autonome | 1280 × 800 |
|---|---|---|---|
| Spectacle, calme | 20,4 (16,1) | 18,7 (15,2) | 6,4 (5,7) |
| Spectacle, en cours | 15,3 (12,2) | 14,9 (11,8) | 5,6 (5,0) |
| Pic du final (≈ 15 000 étoiles en portrait, 9 000 en paysage) | 9,1 (6,0) | 8,9 (6,9) | 4,5 (3,7) |
| Bac à sable, calme | 14,0 (11,0) | 13,5 (11,0) | 4,6 (3,2) |
| Bac à sable, pic d'un tas de 12 qui part (≈ 11 300 étoiles) | 7,2 (4,6) | 7,2 (4,9) | 3,8 (3,1) |
| « Tout faire péter » (24 pièces, ≈ 13 000 étoiles) | 6,7 (4,7) | — | 2,6 (1,9) |

Au lot 4 (décors procéduraux) : 20,8 au calme et 9,6 au pic du final à 390 × 844, 6,7 et 3,6 à 1280 × 800 : la photo, ses reflets et son re-éclairage coûtent à peu près ce que coûtaient les décors dessinés. Au pic d'un tas, la qualité « légère » donne 5,6 i/s au lieu de 3,1 à 1280 × 800 : c'est la définition qui coûte, pas le nombre d'étoiles. La simulation seule (Node, sans rendu) : ≈ 0,1 ms par pas pour la pièce la plus lourde (le saule géant, ≈ 16 400 étoiles).

Vérifié (aux deux tailles, sauf mention) :
- **zéro erreur console, zéro requête réseau** : parcours de l'interface (`index.html` et autonome), magasin, bac à sable, mesures ;
- **les 127 pièces** tirées une à une (planches `planche-390-<famille>.png`, `planche-1280-<famille>.png`) ; en Node, chacune se normalise, tire et rend son évènement `fin` ;
- **essai de groupe** : 4 pièces choisies, « Tirer ensemble » et « Enchaîner » ;
- **bac à sable, gestes** (souris et toucher) : poser 5, déplacer, lasso (3), en tas (2 sur support), ligne, cœur, tracé libre (en paysage), mèche, ordre (3), annuler/refaire, briquet, sauvegarde rechargée après rechargement de la page (55/55 en paysage, 22/22 en portrait) ;
- **ordre** : 4 pièces touchées dans le désordre partent dans cet ordre à 1,2 s d'intervalle ; 4 pièces reliées par des mèches de 6,7 à 10 m partent l'une après l'autre (≈ 8 à 10 s par mèche à 0,8 m/s) ;
- **réaction en chaîne** : un tas de 12 part **en entier** (12/12, aux deux tailles, en 4 à 9 s) ; une **ligne de 12 fontaines** (1,9 m d'écart) s'allume **de proche en proche** (12/12 aux deux tailles, ≈ 30 s de bout en bout ; une étincelle saute parfois une pièce) ; « Tout faire péter » renverse au moins une pièce, qui tire de travers ; « Remettre en place » rend les 24 pièces prêtes ;
- **replis** : `?rendu=2d` sans erreur ; contexte WebGL perdu puis rendu : la page repart et tire.

### 7. Ce qui reste fragile (lot 4 bis)

- **Aucune mesure sur tablette.** SwiftShader calcule tout sur le processeur ; ses chiffres classent les scènes. Le plus cher au pic d'un tas est la définition (en qualité « légère », 5,6 i/s au lieu de 3,1 à 1280 × 800) : sur une tablette lente, le régulateur baisse la définition, tôt, au plus trois fois.
- **La profondeur de la photo est grossière** : la forêt est à 95, 130, 280 ou 160 m selon la colonne, les barques à 17,7 et 37,7 m, le premier plan sur un plan à 0,4 m. L'éclairage en vrai 3D est donc approché ; il est volontairement doux (saturation, ×0,07 pour les pièces au sol), et l'albédo est une estimation (la couleur de la photo sans le bleu de la lune, bornée).
- **Les masques sont en demi-définition** : au bord des arbres, une étincelle peut garder un liseré d'un pixel. Les roseaux de premier plan sont approchés (une masse et des tiges claires) : de l'eau sombre entre deux tiges peut être prise pour un roseau, et l'inverse.
- **Les reflets des feux proches** utilisent la ligne d'eau de la lumière proche la plus voisine : deux pièces à des profondeurs différentes, côte à côte à l'écran, se reflètent un peu faux.
- **Une seule pose de caméra par cadrage** : la photo ne permet pas de bouger l'œil ; le bac à sable, lui, zoome (les traînées en cours sont effacées au changement).
- **Le bac à sable n'est pas une vraie physique de solides** : des disques au sol, une inclinaison et une vitesse angulaire autour d'un axe horizontal, des piles par « support ». Un tas haut peut se déposer de façon un peu sage ; une pièce ne roule pas. Le recul d'une pièce qui tire est un effet, pas une dynamique.
- **La propagation est probabiliste** : un tas serré part presque toujours en entier (12 sur 12 vérifié) ; une ligne de fontaines espacées de 1,9 m part de proche en proche (12 sur 12, ≈ 2,5 s par pièce), mais plus ou moins vite d'un essai à l'autre, et une étincelle peut sauter une voisine ; au-delà de 2,5 m d'écart, la ligne s'arrête souvent.
- **Les corps sont dessinés plus grands que nature et les effets réduits** dans le bac à sable (×6 et ×0,5) : un compromis assumé pour voir à la fois la pièce et sa gerbe ; les bombes de calibre ≥ 75 mm sortent du cadre en vue rapprochée (le bouton « voir plus large » les montre).
- **Les vignettes** demandent ≈ 0,1 à 0,5 s chacune sous SwiftShader (une à la fois, à la demande, gardées en mémoire tant que la page vit) ; sur tablette, bien moins. Elles ne sont pas gardées d'une visite à l'autre.
- **Le repli 2D** (sans WebGL2) montre la photo atténuée et des traînées additives ; dans le bac à sable, les pièces sont des traits de leur couleur. Pas de reflets, pas d'occultation par les arbres.
- **Le son n'a pas été écouté** (banc sans sortie audio) ; la mèche qui grésille et le pétard sont nouveaux.

### 8. Pour la phase B : bâtir le compositeur

Tout ce qu'il faut est déjà là ; le compositeur n'a qu'à écrire et rejouer des données.

- **Le format d'un programme** est celui du spectacle : une liste de « cues » `[t (s), pièce, placement]`. La pièce est un identifiant du magasin (`ARTIFICE_MAGASIN.PAR_ID`) ou une description complète (modèle ci-dessus, sérialisable) ; le placement : `{ u (−1 à 1), poste: 'ciel' | 'barge' | 'barque', z, x, couleurs, calibre, hauteur, densite, eclat }`. `M.tirerPiece(pièce, placement)` tire ; `artifice-spectacle.js` montre comment dérouler une liste (`maj(dt)` qui sort les cues échus) et l'enchaîner en tableaux.
- **Caler un éclat sur un instant** (un temps fort de musique) : tirer à `t − ARTIFICE_PIECES.premierEffet(pièce, placement)` ; la fin d'une pièce : `duree(pièce, placement)`. Pour une bombe, le temps de vol suit le calibre et la hauteur (`tVol(h)`), y compris l'agrandissement des altitudes en portrait (`vue.altEch`) et leur limite au haut de l'écran (`hautMax`) : passer par `M.placement(ARTIFICE_PIECES.normaliser(pièce), o)` pour obtenir le placement final avant de calculer.
- **Les postes** : le ciel derrière la forêt (520 à 640 m), les barges invisibles à 76 m (grandes pièces au sol), les barques de la photo (petites pièces) ; `M.barques()` dit lesquelles sont à l'écran selon le cadrage (en portrait, une seule ou deux). Un compositeur devrait proposer ces trois postes et un curseur de position `u`.
- **L'aperçu** : le moteur des vignettes (`__artifice.V`, `animer(id, canevas)`) rend une pièce en boucle dans n'importe quel canevas ; pour une frise, une vignette par cue (`demander(id, canevas)`).
- **La place dans l'interface** : le bouton « Compositeur » de la barre des espaces (classe `bientot`) et la carte `#compositeur` sont prêts à être remplacés ; `allerA('compositeur')` les ouvre. Le magasin s'ouvre en mode « choisir une pièce » (`ouvrirMagasin(true)`, à adapter pour rendre la pièce au compositeur plutôt qu'au bac à sable).
- **Le son** : chaque pièce le fabrique avec le retard de la distance (≈ 1,7 s pour une bombe à 600 m) ; une musique devra être décalée d'autant, ou les cues avancés.
- **Le bac à sable** peut servir de « scène de répétition » : ses objets ont `donnees` (la pièce et ses réglages), `ordre`, des mèches ; `bac.exporter()` donne un JSON qui se traduit en cues (ordre × intervalle, ou temps de propagation des mèches).
- **À ne pas oublier** : ne rien écrire dans `artifice-catalogue.js` (supprimé) ; garder les pièces sans fonction (JSON) ; reconstruire `artifice-autonome.html` (assemblage : chaque `<script src>` en ligne, `</script` échappé).

## Lot 4 — la fusion des neuf archives (09/12/2026)

Ce qui suit est l'histoire de la brique au lot 4 (inventaire des archives, provenance, techniques) ; les deux décors procéduraux qu'il décrit ont été remplacés au lot 4 bis par la photo de l'étang. Les mesures du lot 4 (bancs `lot4/outils/`, captures `lot4/captures/` du bloc-notes) portaient sur ces décors : 20,8 i/s au calme et 9,6 i/s au pic du final à 390 × 844 ; 6,7 et 3,6 i/s à 1280 × 800 (SwiftShader).

### Inventaire des neuf archives (avant fusion)

Lu dans le code de chaque archive (moteurs, nuanceurs, catalogues, partitions, son). Toutes viennent de la plateforme arena.ai ; aucune n'a de licence.

#### Famille A (matin) — deux bases en canevas 2D

| | `create-immersive-digital-fireworks` | `…_1` |
|---|---|---|
| Rendu | canevas 2D : dégradé de ciel, 180 étoiles, crête de montagnes, éclairs en dégradés radiaux, traînées en `lineTo` de l'historique des positions, plan d'eau avec reflets des éclairs écrasés (ellipses) et des étoiles | canevas 2D en mode `lighter`, persistance par un voile noir translucide à chaque image, étoiles en disques, traînées en lignes |
| Pièces | 20 aux noms longs : pivoines (rubis, cobalt et émeraude), chrysanthème à pistil, grand palmier, saule kamuro, Saturne et cœur perlé, double anneau, cœur, crossette diamant, comète diadème, queue de cheval, serpents siffleurs, fontaine volcanique, cascade, soleil tournant, chandelle romaine, marron d'air, œufs de dragon, poissons d'argent, strobe, étoiles fantômes « aurore » | 20 : pivoine, chrysanthème, saule, palmier, anneau, cœur, crossette, comète, comète dorée, sirène, cascade, fontaine, soleil, chandelle, pétard, rafale, crépitement, tourbillon de braises |
| Spectacle | partition en actes nommés (« L'Étoile solitaire et le Saule millénaire », « L'Éveil terrestre »…) | spectacle recomposé à chaque boucle avec de nouvelles positions, silences et salves |
| Son | synthèse : départ, éclat, crépitement | idem, plus simple |
| Réglages | modales (réglages, crédits, catalogue) | catalogue, crédits |
| Beau | le récit en actes ; la recomposition à chaque boucle | la persistance par voile (simple, efficace en 2D) |
| Raté | points et disques, pas de halo, couleurs à la main, eau plate | idem ; traînées anguleuses |

#### Famille B (midi) — « Nocturne » (`digital-fireworks-display-creation_1`, `_2` presque vide)

`public/spectacle.html`, 78 Ko autonome : WebGL2 (aides adaptées de twgl.js, MIT), étincelles en quadrilatères **étirés selon la vitesse** (flou de mouvement, cœur et corps gaussiens), fumée en bouffées au bruit de valeur éclairées par 8 lumières, décor peint une fois au canevas (dégradé, 190 étoiles, lune, rive, lumières de la ville et leurs reflets, berges) et posé en texture ; l'eau : bandes scintillantes et traînée de lune. **36 « boîtes »** en six familles (sphériques, saules, anneaux et figures, palmiers et comètes, sol et eau, pétards) avec noms d'emballage et vignettes dessinées ; spectacle de 84 à 92 s en boucle avec barre de progression et chapitres ; **« coffret »** : on pose des pièces dans le ciel (marqueurs), on les tire ensemble ; régulateur de qualité ; repli 2D ; icônes Lucide (ISC) ; son synthétisé.
- Beau : le flou de mouvement des étincelles ; la boutique (vignettes, familles) ; l'ouverture « déjà en cours » ; le soin de l'interface.
- Raté : pas de halo, image 8 bits, couleurs choisies à la main, aucune persistance au-delà du flou, eau en bandes.

#### Famille C (16 h 46) — « Étang de la Forge » (`digital-fireworks-simulator-development` et `_1`, identiques)

WebGL2, `engine.ts` 1 207 l., `catalog.ts` 1 181 l. : étoiles en `gl.POINTS` (cœur, halo, **aigrettes en croix**), **deux tampons de persistance** (court et long) effacés par un voile noir, halo à trois niveaux (réductions à 5 lectures), composition sur **une photo** (`etang-nuit.jpg`, non reprise) éclairée par six éclairs, reflet dans l'eau en miroir autour de l'horizon avec ondes (psrdnoise), fumée en points, tremblement de caméra sur les gros éclats ; lieux : trois barges, jetée, roseaux ; **46 effets** (dont rideau, éclair de bassin, mitraillette, chapelet, diadème, araignée, brocart, spirale) ; spectacle de 214 s en sept actes (La veille, L'appel, Retombées, Le rivage, Figures, Ampleur, Braises) ; Planck × CIE à 20 nm, sels Sr, Ca, Na, Ba, Cu, K, Mg, Ti ; One Euro pour la visée ; Wake Lock, vibration ; livrable HTML.
- Beau : la persistance en deux vitesses (la vraie persistance rétinienne) ; les barges et la jetée ; le rythme en actes ; le catalogue très riche.
- Raté : points carrés possibles et tailles de points limitées sur mobile, traînées en pointillés dès que la cadence baisse (des points, pas des segments), effacement par voile qui laisse des fantômes en 8 bits, tout repose sur une photo.

#### Famille D (la plus récente) — « Ciel d'artifice » (`…_2` = `…_4`, puis `…_3`, la plus évoluée ; `backup_round2/` = `_2`)

Moteur « 3D » à caméra fixe (perspective `CAM_DIST`, `CAM_Y`) : 6 800 particules en tableaux typés, traînées = **historique de 10 positions** échantillonnées, rubans construits sur le processeur (jusqu'à 26 000 segments × 6 sommets × 12 flottants envoyés à chaque image), têtes en sprites gaussiens, fumée en bouffées éclairées par 16 lumières (psrdnoise par pixel), **décor procédural en un nuanceur** (« La Baie des Remparts » : mer, pont à cinq arches, citadelle, village, montagnes ; `_3` ajoute « L'Amphithéâtre minéral » : carrière, gradins, piliers, pins, sol de sable), eau en miroir écran avec déformation empirique et reflets des lumières, halo en pyramide à 13 lectures avec moyenne de Karis, ACES, exposition automatique, Planck × CIE et raies des sels. **50 effets** en `_3` (dont super-nova, salamandres, perles opalines, candélabres, éventail minéral, tempête de sable, cascade de falaise, brasier antique, mitraille de granit, apothéose) ; deux spectacles d'environ 160 s en six tableaux ; **son très travaillé** (délai par la distance, absorption, convolution procédurale par lieu, compresseur, vibrations) ; tiroir de catalogue avec emballages en SVG ; export HTML.
- Beau : l'éclairage du décor et de la fumée par les éclats ; les deux lieux ; le son ; la variété des modes d'étoiles (strobe, feuille, poisson, bourdon, crépitement, crossette, rebond, saule qui sème des paillettes) ; les chapitres.
- Raté : traînées en lignes brisées à 10 sommets (anguleuses, et lourdes à envoyer), plafond de 6 800 particules (un final maigre), délai du son de 0,1 à 0,45 s pour des éclats à plusieurs centaines de mètres, psrdnoise par pixel de fumée (coûteux), miroir d'eau empirique.

### Ce qui vient d'où

Le code des archives n'a pas de licence : rien n'en est copié tel quel ; tout est réécrit en JavaScript simple, dans une autre architecture. Ce qui est repris, ce sont des idées, des noms et des nombres (détail dans `CREDITS.md`).

- **De D** : la scène en mètres vue par une caméra fixe en perspective ; l'idée d'éclairer le décor et la fumée par les éclats ; la fumée en bouffées éclairées ; deux lieux, l'un sur l'eau, l'autre à sec ; les sels par leurs raies ; les spectacles en tableaux nommés ; l'architecture du son (délai, absorption, convolution procédurale par lieu, compresseur) ; les modes d'étoiles et leurs gestes (saule qui sème, crépitant qui claque en fin de vie, crossette en quatre, strobe, poisson, bourdon, bombe à éclats multiples).
- **De C** : la persistance en deux tampons (courte et longue) — reprise comme idée et refaite ; les barges, la jetée, les roseaux (ici dessinés, pas photographiés) ; le miroir autour d'une ligne d'eau ; les actes, les silences, le final qui éclaire l'eau ; le catalogue (cascade, chandelles, mitraille, marron, bengale, mine).
- **De B** : le flou de mouvement des têtes d'étoiles ; la boutique devenue catalogue à vignettes dessinées par famille ; l'ouverture déjà en cours ; le repli 2D.
- **De A** : la liste classique des pièces ; la recomposition du programme à chaque boucle ; la persistance par voile pour le repli 2D.

### Briques réutilisées

- **`briques/feu`** : le halo en pyramide (`FS_BAS`, `FS_HAUT` repris : 13 lectures, moyenne de Karis, remontée en tente ; ajoutés ici : un tramage et un gain d'entrée quand les cibles sont en 8 bits), les segments doux (profil gaussien ramené à zéro au bord, largeur minimale, énergie étalée sur la longueur — ici posés par le processeur), les listes de bandes des sels (SrCl/SrOH, CuCl), étendues ici (BaCl, CaCl/CaOH, potassium, mélanges), les conventions de page (titre, pilules, panneau, bulle, interface qui s'efface), le Wake Lock.
- **`briques/lave`** : la baisse de qualité « tôt, au plus N fois », désactivée sous automate ; la mémoire des réglages sous `try`.
- **Fascinations** (`app-unique`, 7baeae4) : `FKR.couleur.affichable` (gamme ramenée dans OkLab, réécrite), `FKR.courbeLottes` et `tonFilm` (courbe filmique qui blanchit les cœurs trop vifs, réécrites), le bruit rose de Paul Kellet (`bruits.js`), le hachage sans sinus (`fkgl.js`).

### Ce qui est écrit ici (les nouvelles briques)

**La persistance rétinienne par le mélange.** Deux tampons HDR (τ ≈ 0,085 s et 0,5 s, réglables). À chaque image, l'effacement se fait par le mélange seul (`dst × e^(−dt/τ) − ε`, équation `REVERSE_SUBTRACT`, facteur `CONSTANT_COLOR`) : pas de lecture, exact à toute cadence, et le −ε empêche les fantômes qui restent collés en 8 bits. Chaque étoile y dépose le **segment parcouru depuis l'image précédente**, d'énergie `dt/τ` étalée sur sa longueur : une étoile immobile atteint son éclat, une étoile rapide trace une traînée continue — sans historique de positions et quelle que soit la cadence (là où C déposait des points et D des lignes brisées à dix sommets). Les têtes nettes sont dessinées par-dessus, avec un flou de mouvement court (idée de B).

**Les étoiles et leurs recettes.** Une simulation en mètres (traînée linéaire + quadratique, pesanteur, vent qui forcit avec l'altitude et entraîne d'autant plus que l'étoile est lente), 30 000 étoiles au plus, retirées par échange (aucun parcours de cases mortes). Une recette dit tout d'une sorte d'étoile : persistance courte ou longue, **sillage d'étincelles semées le long du segment parcouru** (continu même à 6 i/s), paillettes à retard (elles s'allument un instant après avoir été semées), scintillement, stroboscope, poisson, abeille, refroidissement du charbon selon le corps noir (l'or rougit et pâlit), fin en crépitement (un éclat blanc, trois grains, un claquement) ou en crossette. Au-delà de 40 % du plafond, les étincelles de sillage s'éclaircissent progressivement (au carré), au-delà de 85 % elles ne naissent presque plus, et la fumée s'éclaircit au-delà de 60 % du sien : le final reste fluide. Les étincelles de sillage n'ont pas de tête : elles ne sont déposées que dans la persistance longue (elles bougent à peine), ce qui divise presque par deux le remplissage au final.

**La lumière des éclats.** Chaque bombe est un groupe ; sa lumière est la somme de ses étoiles qui brûlent (barycentre, étendue, couleur) plus l'éclair bref de la charge. Les douze groupes les plus lumineux éclairent le décor (normale cuite, éclairage enveloppant, à contre-jour pour ce qui est devant les feux), l'eau (colonnes de scintillement) et la fumée ; le halo très large (1/16 de la définition) sert de lumière ambiante au ciel, aux nuages et au paysage. Un saule éclaire le lac en or pendant ses cinq secondes, un marron l'illumine d'un coup.

**La fumée.** Des bouffées qui grandissent, montent un peu et dérivent avec le vent (10 à 25 s) ; un éclat laisse un nuage de la forme de sa gerbe. L'éclairage est calculé sur le processeur (lumières des groupes, diffusion de Henyey-Greenstein : la fumée devant une lumière s'illumine) et comprimé pour qu'elle ne devienne jamais un nuage blanc ; dessinée à mi-définition, bord doux, texture de bruit périodique avec sa pente (pour un côté éclairé).

**Le décor cuit** (remplacé au lot 4 bis par la photo de l'étang). Une passe à deux sorties, une fois par taille d'écran, peignait deux paysages procéduraux (montagnes, collines, village, barges, jetée ; remparts, prairie, foule), projetés par la même caméra que les feux. Il n'en reste que la passe de cuisson, devenue celle du cadrage de la photo.

**L'eau.** Les feux sont reflétés en miroir autour de la **ligne d'eau de leur profondeur** (exact pour un objet à la distance des barges : un plan d'eau réfléchit selon la profondeur de l'objet, pas selon l'horizon), le ciel et le paysage autour de la rive ; ondes en perspective (deux lectures d'une texture de bruit selon la distance), quatre lectures verticales pour l'allongement, Fresnel selon l'angle, colonnes de scintillement de chaque lumière sur les crêtes, colonnes des fenêtres du village et de la lune.

**Devant ou derrière, sans profondeur.** Le signe de la largeur de chaque segment dit « devant » (plus proche que la forêt) ; au lot 4 bis, la lumière est multipliée dès son dépôt par la visibilité de la photo (le ciel pour ce qui est derrière, tout sauf le premier plan pour ce qui est devant), et le nuanceur garde la part « devant » dans l'alpha des tampons (elle choisit la ligne d'eau des reflets).

**Le spectacle sans fin.** Ouverture, cinq tableaux tirés parmi neuf au lot 4 bis (dialogue gauche-droite, jardins d'or, géométries, nuit de couleurs, crépitements, rivière d'étoiles, batteries, embrasement de l'eau, les feux de l'eau), deux respirations (une seule grande pièce), le bouquet final en quatre vagues (accélération ; batteries, bouquet et paires ; rideau de sept kamuros, crossettes et marrons ; le dôme final), puis neuf secondes de silence où la fumée dérive ; chaque cycle est un autre programme (jamais le même ordre deux fois de suite). Le spectacle s'ouvre déjà commencé (deux secondes jouées sans bruit).

**Le son.** Le retard réel de la distance (d / 343 m/s : environ 1,1 s pour un éclat à 380 m), l'affaiblissement et la perte des aigus avec la distance, le panoramique ; claquement, coup grave, roulement ; départ du mortier et sifflet ; crépitement fabriqué une fois ; chuintements des pièces au sol ; réverbération par convolution d'une réponse fabriquée pour chaque décor (l'étang : retour de la rive et des arbres ; la plage du bac à sable : plus sèche) ; ambiance très basse (clapotis ou murmure) ; il s'allume au premier geste.

### Choix visuels

- Les couleurs : celles des sels, sans retouche à la main (raies et bandes + un peu de continuum, gamme ramenée dans OkLab) ; l'or, l'argent, le blanc du magnésium et les braises suivent le corps noir. Le bleu du cuivre est réellement peu lumineux : son éclat est un peu relevé.
- La courbe filmique de FKR (Lottes) blanchit les cœurs trop vifs sans virer de teinte : un rouge très lumineux pâlit vers le blanc comme sur une photographie, sans devenir orange.
- Les gerbes : environ 120 m de diamètre pour une bombe de 100 mm, de 150 à 200 m pour les grandes ; les saules et kamuros tombent lentement (vitesse limite de 6 à 9 m/s) et leurs étincelles pendent 3 s.
- Le cadrage (lot 4, décors procéduraux) : en portrait, la caméra cadrait ±130 m à la distance des barges et montait un peu les éclats (jusqu'à ×1,35, gardé au lot 4 bis) ; au lot 4 bis, la focale et l'horizon suivent la photo (voir « Le décor »).
- Le halo est réglé bas (0,5) : il enveloppe sans noyer ; c'est la courbe filmique qui fait les cœurs blancs.
