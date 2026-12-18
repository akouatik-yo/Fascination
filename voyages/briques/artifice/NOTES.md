# Le feu d'artifice — notes (lot 4, puis lot 4 bis : modèle de pièce, magasin, bac à sable, décor photographique, compositeur)

Ouvrir `index.html` (scripts séparés) ou `artifice-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`, images en base64) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police. JavaScript simple (pas de modules ES), dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `artifice-couleurs.js` | la couleur par la physique : sels (raies et bandes + continuum, ramenés dans la gamme par OkLab), corps noir (Planck × CIE) | 9 Ko |
| `artifice-glsl.js` | les nuanceurs : segments doux, effacement, somme des persistances (où le décor cache les feux), fumée, pièces posées, halo, cuisson du cadrage, éclairage des surfaces en quart de définition, composition (photo, berge du bac à sable, fond noir) | 36 Ko |
| `artifice-sim.js` | la simulation, sans DOM : étoiles, recettes, bombes (direction, poussée, impact au sol), émetteurs, groupes de lumière, fumée (teintée pour les fumigènes, panache au ras de l'eau), grille de chaleur au sol | 33 Ko |
| `artifice-pieces.js` | **le modèle de pièce et son interprète** (une pièce = des données ; l'interprète la fait tirer ; durées, premier éclat) | 57 Ko |
| `artifice-magasin.js` | **le magasin** : 127 pièces en 13 familles, en données pures (JSON), la palette, les calibres | 41 Ko |
| `artifice-spectacle.js` | le spectacle sans fin, écrit en « cues » du modèle de pièce ; un cycle mis à plat pour le compositeur | 12 Ko |
| `artifice-son.js` | le son (retard de la distance, convolution par lieu ; ajoutés : pétard, mèche) | 14 Ko |
| `artifice-images.js` | la photo de l'étang (WebP, 169 Ko) et ses masques (PNG, 43 Ko), en base64 ; depuis décembre 2026, la photo de la baie (WebP, 77 Ko), ses masques (PNG, 5 Ko) et le sable du bac (WebP, 75 Ko) | 472 Ko |
| `artifice-moteur.js` | la vue, le cadrage de la photo, les postes de tir (ciel, barges, barques, libre), le rendu WebGL2, les pièces posées, le mode pas à pas (vignettes), le repli 2D ; API `ARTIFICE.creer(hôte, réglages)` | 45 Ko |
| `bac-a-sable.js` | **le bac à sable générique** (indépendant des feux) : objets posés, sélection, gestes, formes, mèches, allumage, propagation, petite physique, annuler, sauvegarde | 39 Ko |
| `artifice-bac.js` | la liaison feux ↔ bac à sable : atlas des pièces, caméra de la berge, mise à feu, chaleur et souffles | 12 Ko |
| `compositeur.js` | **le compositeur générique** (indépendant des feux) : frise du temps à plusieurs pistes, lecture, zone et boucle, zoom et défilement au doigt, aimant, sélection, copier-coller, étirer, motifs de salve, sections, marqueurs, tempo, musique locale, annuler, sauvegardes, export et import JSON | 87 Ko |
| `artifice-compo.js` | la liaison feux ↔ compositeur : postes en pistes, calage à l'éclat, vue de face et vue de plan, réglages de la pièce, reconstruction après un saut, lecture en plein écran, import du bac, conversion du spectacle | 40 Ko |
| `artifice-compo-exemples.js` | deux spectacles d'exemple (4 min 06 et 2 min 42), en données JSON | 37 Ko |
| `artifice-page.js` | la page : les quatre espaces, le magasin et ses vignettes rendues, la fiche, le bac à sable et ses outils, le compositeur | 44 Ko |
| `index.html` | la page et sa feuille de style | 25 Ko |
| `artifice-autonome.html` | tout ce qui précède dans un seul fichier | ≈ 800 Ko |

Une seule bibliothèque tierce depuis le lot 6, Astronomy Engine 2.1.19 pour le Soleil, la Lune et les planètes (MIT, `LICENCE-astronomy-engine-MIT.txt` ; elle a remplacé SunCalc, voir « Lot 6, apports d'Astéria », plus bas) ; aucune autre (voir « Briques open source », plus bas). Paramètres d'essai : `?espace=magasin|bac|compositeur`, `?spectacle=0`, `?prechauffe=0`, `?qualite=legere|normale|fine`, `?rendu=2d`. Pour les bancs : `window.__artifice` (`M` le moteur, `AB` le bac à sable des feux, `AC` le compositeur des feux (`AC.comp` le module générique), `V` le rendu des vignettes, `allerA(espace)`, `exemple('tas'|'ligne'|'scene')`, `ouvrirFiche(id)`…), `M.regler({ figer: true })` puis `M.avancer(dt)` / `M.pas(dt)` pour avancer pas à pas, `M._vis(x, y)` (la cuisson en un pixel). Crédits : `voyages/CREDITS.md`, sections « Lot 4 » et « Lot 4 bis ».

## Compositeur — API

(Lot 7, second temps. Complète « B1. Le compositeur générique » plus bas : tout ce qui y est décrit reste vrai ; le format reste en version 1 et les anciens programmes s'ouvrent tels quels.)

**Créer** — options ajoutées à `COMPOSITEUR.creer({ … })` (toutes facultatives) :

```js
  etatDe(el) → dictionnaire,         // l'état que porte un élément de type « etat » (par défaut el.d.etat), pour etatA()
  regles,                            // règles de mélange passées à ETATS.transition (regie/etats.js)
  dureeEtat: false,                  // true : l'hôte donne lui-même duree/repere des états (sinon fondu + maintien, repère = fin du fondu)
  tester(el),                        // « Tester cette entrée » (sinon : lire de son début à sa fin)
  sansBoutonTester: false,           // true : pas de bouton « Tester » dans les actions (l'hôte a le sien)
  toutJouer(),                       // « Tout jouer » (sinon : lire depuis 0, sans zone ni boucle)
  audio() → { contexte, destination },   // la sortie audio commune de l'hôte (son/sortie.js) : musique et métronome y passent
  surAffichage(mode),                // 'frise' | 'liste' | 'double'
```

**Les éléments de type état** (piste « Lumières », Conduite de Lumière, prise d'une régie) : `d = { type: 'etat', nom, couleur?, fondu (s), maintien (s), maintienTemps? (4, 8, 16… en temps), style ('velours' | 'lineaire' | 'accelere' | 'decelere' | 'noir' | 'coupe'), …ce que l'hôte veut (pad, etat) }`. Leur durée est `fondu + maintien`, leur repère la fin du fondu ; ils sont dessinés en trapèze (le fondu qui monte, le maintien) avec leur nom, et les courbes d'une prise (`d.type === 'courbe'`, `points: [[t, v]]`) par leur tracé. `nom` et `couleur` de `d` passent avant ceux de l'hôte.

```js
comp.lireEtats(t, piste?) → { el, precedent, k (0..1 du fondu), style, local (s depuis le début), index }
comp.etatA(t, piste?, { etatDe?, regles? }) → l'état mélangé à t (ETATS.transition depuis le précédent ; depuis le noir pour le premier)
comp.etatsDe(piste?) → les états, dans l'ordre
comp.reglerEtat(ids, { fondu, maintien, maintienTemps, style, nom }, { enchainer? })   // une étape d'annulation
comp.caler(ids, n)                 // maintien = n temps (avec un tempo) ; recalculé quand le tempo change
comp.enchainer(piste)              // chaque état part à la fin du précédent (la Conduite linéaire) ; fait tout seul après un réglage (« Enchaîner »)
```

**La vue liste (« conduite »)** : bouton liste de la barre, ou `comp.affichage('liste' | 'frise')` ; à la place de la frise sous 900 px de large, à côté au-delà (`'double'`). Une ligne par entrée, dans l'ordre des débuts : numéro, instant (et repère), pastille (vignette de l'hôte, ou trapèze coloré d'un état), nom, détail (fondu · maintien en temps et en secondes ; sinon piste et durée), bouton **Tester**. Toucher une ligne : la choisir (frise et liste restent liées) et y mettre la tête ; une ligne d'état choisie se déplie : fondu (Coupe … 12 s), style, **maintien 4 t / 8 t / 16 t / 32 t** et ± 1 temps (sans tempo : 2, 4, 8, 16 s), Enchaîner, Tester, Renommer, Dupliquer, Supprimer. En tête : **Tout jouer**, filtre par piste, compte. Pendant la lecture, la ligne en cours (une par piste) est marquée et suivie. `comp.majListe()` la reconstruit (fait tout seul après chaque changement).

**Le reste** : `comp.tester(id)`, `comp.toutJouer()`, `comp.dupliquerProgramme(nom?)` (enregistre l'original s'il ne l'était pas, puis la copie sous le nouveau nom, qui devient le programme en cours), `comp.estEtat(el)`, `comp.nom(el)`, `comp.duree(el)`. Touche Entrée : tester l'entrée choisie. Menu : Tout jouer, Dupliquer ce programme…, Copie HTML avec mon programme…, Conduite (liste).

**Copie HTML avec mon programme** : `comp.copieHTML({ musique?, lecture? }) → { html, avecMusique, autonome }`, `comp.telechargerHTML(o)`, et le menu. La page est prise **telle qu'elle était quand `compositeur.js` a été lu** (clone du document à ce moment), les scripts qui suivent sont repris de la page vivante dans l'ordre ; on y ajoute en tête `<script type="application/json" id="cp-programme" data-cle="…">` (le programme, `<` échappé) et, si la musique est un fichier gardé (< 24 Mo), `<script type="application/octet-stream" id="cp-musique" data-cle data-nom data-type>` (base64). **Conséquence pour l'hôte** : charger `compositeur.js` **après** tout le balisage statique et **avant** tout script qui modifie le DOM au chargement (sinon ses ajouts seraient copiés en double) ; ne faire la copie que depuis le fichier autonome (`autonome: false` si des `<script src>` restent). À l'ouverture de la copie, `comp.reprendre()` ouvre le programme embarqué (une fois, avant la sauvegarde locale) et `comp.embarque()` le rend (avec `embarque: { quand, lecture }`) : à l'hôte de lancer la lecture.

**La musique** (`P.musique` gagne `cle`, `titre`, `artiste`, `appareil`) :
- un fichier choisi est **gardé sur l'appareil** (IndexedDB `voyages-musiques`, table `m`, clé `f:nom|taille|date`, avec ses étiquettes ID3 — titre, artiste, pochette — et son analyse) : rouvrir le programme, ou la page, le retrouve (`comp.restaurerMusique()`, fait tout seul à l'import) ; menu Tempo et musique → « Musiques gardées… » (reprendre, oublier) ; `comp.musiquesGardees()`, `comp.oublierMusique(cle)` ;
- une **musique de l'appareil** (`son/musiques.js`) : `comp.musiqueAppareil({ style, bpm, duree } | { spectacle } | { demo }, nom)` ; elle est fabriquée à l'ouverture (32 kHz), ses couches suivent les sections du programme (ouverture douce, tableaux, respirations, final plein) et ses mesures sont calées sur celles du tempo ; ses temps sont exacts (pas d'analyse) ;
- **l'analyse** (`son/analyse-son.js`, si la page le charge) : `comp.analyserMusique({ appliquer, forcer })` → `{ bpm, confiance, temps (s, temps de la musique), sections [{ debut, fin, energie, caractere, nom }], forts [[t, intensité]], enveloppe (une valeur 0..1 par 0,5 s) }` ; à l'arrivée d'un fichier, **le tempo est trouvé tout seul** (mesure en 4, origine sur le premier temps) et **la bande des sections est préremplie** si le programme n'en a pas (ouverture, tableaux, respirations, final = la plus forte des dernières) ; « Trouver le tempo et les sections » le refait. L'**aimant** suit alors les **vrais temps** (et leurs subdivisions selon le zoom, ou une mesure sur deux, quatre…) et les bords des sections détectées ; la bande de la musique montre les temps (traits pleins aux premiers temps), la pochette, le titre, « analyse 40 % » pendant l'analyse. `comp.tempsVrais()` (à l'heure de la frise), `comp.sectionsAnalyse()`, `comp.musique()` ;
- `comp.ecouter(t | null)` : la musique seule (une régie qui joue sur la musique), `comp.audio()` : le contexte audio employé.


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

**La berge du bac à sable** (refaite en phase B, voir B4) : du sable (rides de vent, petites dunes, laisse d'algues, galets et coquillages, sable trempé par une vague qui va et vient, écume), éclairé par la lune et par les feux en vrai 3D ; une barque tirée sur la berge et une lanterne (prises dans la photo) ; l'étang au-delà (miroir du ciel, de la rive d'en face et des feux) ; la rive d'en face **prise dans la photo** (sa forêt et ses rochers, ramenés à 260 m) ; le ciel de la photo, avec ses étoiles animées et un croissant de lune.

Un seul décor photographique : un second aurait été une autre image d'archive de provenance non établie, ou un décor procédural, que le commanditaire jugeait laid.

### 5. L'interface

Quatre espaces en bas de l'écran (Spectacle, Magasin, Bac à sable, **Compositeur** — phase B, voir plus bas). En haut à droite : son, réglages, informations (crédit arena.ai de la photo). Tactile d'abord (cibles de 44 px et plus), à la souris aussi ; dans le Spectacle, l'interface s'efface après 6 s. Le magasin est une colonne à droite en paysage, une feuille en bas en portrait : le ciel reste visible pour les essais. Clavier : 1, 2, 3, 4 les espaces, espace pause, N final, S son, F plein écran ; dans le bac : Suppr, Ctrl+Z, Ctrl+Maj+Z / Ctrl+Y, Ctrl+D ; dans le compositeur, ceux de la frise (B1).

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

### 8. Pour la phase B : bâtir le compositeur (fait : voir « Lot 4 bis, phase B »)

Tout ce qu'il faut est déjà là ; le compositeur n'a qu'à écrire et rejouer des données. (Écrit avant la phase B ; deux corrections depuis : `premierEffet` ignorait le calibre du placement et l'agrandissement du portrait, et supposait 2,2 s de vol pour une fusée — voir B2.)

- **Le format d'un programme** est celui du spectacle : une liste de « cues » `[t (s), pièce, placement]`. La pièce est un identifiant du magasin (`ARTIFICE_MAGASIN.PAR_ID`) ou une description complète (modèle ci-dessus, sérialisable) ; le placement : `{ u (−1 à 1), poste: 'ciel' | 'barge' | 'barque', z, x, couleurs, calibre, hauteur, densite, eclat }`. `M.tirerPiece(pièce, placement)` tire ; `artifice-spectacle.js` montre comment dérouler une liste (`maj(dt)` qui sort les cues échus) et l'enchaîner en tableaux.
- **Caler un éclat sur un instant** (un temps fort de musique) : tirer à `t − ARTIFICE_PIECES.premierEffet(pièce, placement)` ; la fin d'une pièce : `duree(pièce, placement)`. Pour une bombe, le temps de vol suit le calibre et la hauteur (`tVol(h)`), y compris l'agrandissement des altitudes en portrait (`vue.altEch`) et leur limite au haut de l'écran (`hautMax`) : passer par `M.placement(ARTIFICE_PIECES.normaliser(pièce), o)` pour obtenir le placement final avant de calculer.
- **Les postes** : le ciel derrière la forêt (520 à 640 m), les barges invisibles à 76 m (grandes pièces au sol), les barques de la photo (petites pièces) ; `M.barques()` dit lesquelles sont à l'écran selon le cadrage (en portrait, une seule ou deux). Un compositeur devrait proposer ces trois postes et un curseur de position `u`.
- **L'aperçu** : le moteur des vignettes (`__artifice.V`, `animer(id, canevas)`) rend une pièce en boucle dans n'importe quel canevas ; pour une frise, une vignette par cue (`demander(id, canevas)`).
- **La place dans l'interface** : le bouton « Compositeur » de la barre des espaces (classe `bientot`) et la carte `#compositeur` sont prêts à être remplacés ; `allerA('compositeur')` les ouvre. Le magasin s'ouvre en mode « choisir une pièce » (`ouvrirMagasin(true)`, à adapter pour rendre la pièce au compositeur plutôt qu'au bac à sable).
- **Le son** : chaque pièce le fabrique avec le retard de la distance (≈ 1,7 s pour une bombe à 600 m) ; une musique devra être décalée d'autant, ou les cues avancés.
- **Le bac à sable** peut servir de « scène de répétition » : ses objets ont `donnees` (la pièce et ses réglages), `ordre`, des mèches ; `bac.exporter()` donne un JSON qui se traduit en cues (ordre × intervalle, ou temps de propagation des mèches).
- **À ne pas oublier** : ne rien écrire dans `artifice-catalogue.js` (supprimé) ; garder les pièces sans fonction (JSON) ; reconstruire `artifice-autonome.html` (assemblage : chaque `<script src>` en ligne, `</script` échappé).

## Lot 4 bis, phase B — le compositeur de spectacles, et des finitions

On peut maintenant écrire son propre spectacle : une **frise du temps** à quatre pistes (les postes de tir), où chaque pièce du magasin est posée à un instant, calée sur son allumage ou sur son **éclat**, placée sur l'étang (vue de face : toucher la scène ; vue de plan : largeur × profondeur), puis rejouée en plein écran. Le compositeur est en deux fichiers : un **module générique** (`compositeur.js`), qui ne connaît que des « éléments » à déclencher, et la **liaison aux feux** (`artifice-compo.js`). Deux spectacles d'exemple (4 min 06 et 2 min 42) sont fournis en données (`artifice-compo-exemples.js`).

### B1. Le compositeur générique (`compositeur.js`)

Indépendant des feux : il place des éléments (des données de l'hôte, sérialisables) à des instants sur des pistes, les montre, les édite et les rejoue en appelant l'hôte. Il dessine sa frise sur un canevas 2D et construit sa barre, ses actions, ses fenêtres (styles `cp-…` injectés une fois, qui reprennent les variables CSS de l'hôte s'il en a).

```js
const comp = COMPOSITEUR.creer({
  hote,                                     // l'élément qui reçoit l'interface (barre, frise, actions)
  pistes: [{ id, nom, court, facultative }],// les pistes ; une piste facultative n'apparaît que si elle porte quelque chose
  disposition: 'espace' | 'empiler',        // dans une piste : la position latérale de l'hôte (haut = gauche), ou des rangées
  espace: { lire(d) → s, ecrire(d, s) → d },// l'axe latéral −1..1 (disposition 'espace', motifs de salve) ; facultatif
  duree(el) → s, repere(el) → s,            // la durée connue par l'hôte ; le temps fort depuis le début (0 : aucun)
  jouer(el, { retard }),                    // déclencher l'élément dans `retard` s (0 ≤ retard < dt)
  aller(t, actifs),                         // la tête saute (lire, arrêter, sauter) : l'hôte remet son monde à t
  nom(el), couleur(el), vignette(el) → canevas | null, accepte(el, piste) → bool,
  ajouterIci(t, piste, s),                  // double toucher (ou double clic) dans le vide
  retardSon() → s,                          // trajet du son des évènements (musique calée sur la détonation)
  actions(sel) → [{ label, fn, classe, avant }], menu() → [{ label, fn }], exemples() → [{ titre, sous, ouvrir }],
  cote,                                     // un panneau de l'hôte : colonne à droite (large) ou feuille sur la frise (étroit)
  surChange(raison), surSelection(ids), surLecture('lecture'|'pause'|'arret'|'fin'), surTemps(t), surAppuiLong(el), surDoubleToucher(el),
  cle: 'voyages-…',                         // préfixe de la sauvegarde locale
  libelles: { repere: 'éclat', debut: 'allumage', element: 'pièce', elements: 'pièces' },
});
```

- **L'horloge est celle de l'hôte** : `comp.maj(dt)` à chaque pas, **avant** que l'hôte n'avance son monde de `dt`. Un élément dont le début tombe dans le pas est joué avec `retard = début − t` : l'hôte le place à l'intérieur du pas (ici la simulation, au 1/50 s près). Rien ne dépend donc de la cadence d'affichage.
- **Un élément** : `{ id, t, piste, ancre: 'debut' | 'repere', d }`. `t` est l'instant de l'**ancre** : le début de l'élément, ou son temps fort (il part alors à `t − repere(el)`). Changer d'ancre ne déplace rien (`t` est recalculé). Un élément ne part jamais avant 0 (à l'import aussi).
- **Lecture** : `lire(t?)`, `pause()`, `arreter()`, `aller(t)`, une **zone** (appui long sur la règle puis glisser, ou « Zone = sélection », bords déplaçables) jouée une fois (« Lire » d'une sélection ou d'une section) ou **en boucle** ; la frise suit la tête ; au-delà de la fin, la lecture s'arrête (`surLecture('fin')`).
- **La frise** : règle (temps, ou mesures et temps si un tempo est défini), bande des **sections** (genres : ouverture, tableau, respiration, final, autre ; couleur par genre) et des **marqueurs**, bande de la **musique** (forme d'onde), pistes ; chaque élément : un trait pointillé du début au repère (la montée), une **vignette** au repère, une barre qui s'efface jusqu'à la fin, un petit triangle au-dessus de l'instant calé ; les noms seulement là où ils ne chevauchent rien ; de petites pastilles quand on voit tout le programme.
- **Gestes** (doigt d'abord, souris aussi) : toucher un élément : le choisir ; le glisser : plus tôt / plus tard, et en hauteur dans sa piste (sa place latérale), ou vers une autre piste (si l'hôte l'accepte) — toute la sélection suit ; dans le vide : faire défiler (avec inertie) ; **deux doigts : zoom et défilement** ; appui long dans le vide, mode « choisir plusieurs » ou souris : **rectangle de sélection** ; toucher l'en-tête d'une piste : choisir tout ce qu'elle porte ; double toucher dans le vide : ajouter ; la **poignée orange** au bout d'une sélection : **l'étirer dans le temps** ; la règle : déplacer la tête ; une section : la déplacer **avec son contenu**, tirer ses bords ; un marqueur : le déplacer. Souris : molette = défiler, Ctrl + molette = zoom, Maj + molette = pistes, Alt ou bouton du milieu = défiler. Clavier : espace, Suppr, Ctrl+Z / Maj+Z / Y, Ctrl+C / V / D / A, flèches (un pas de grille ; Maj : un pas majeur), Début, Échap.
- **Magnétisme** (bouton aimant) : la tête de lecture, les marqueurs, les bords de sections et de zone, les instants des autres éléments (à 9 px près), sinon la **grille** : un pas mineur choisi selon le zoom (0,05 s à 2 min), ou **les temps musicaux** (1/4, 1/2, 1 temps ; mesures) si un tempo est défini ; un trait bleu montre l'aimantation.
- **Édition** : `ajouter`, `modifier(id, patch | fn)`, `supprimer`, `selection`, `copier` / `coller(t)` (à la tête, aimantée) / `dupliquer` (juste après la sélection), `deplacer(ids, dt)`, `etirer(ids, k)` (autour du premier instant), `ancre(ids, 'debut' | 'repere')`, **`motif(id, { n, pas, disposition, etendue })`** : une salve de n tirs espacés de `pas` (en secondes, ou en fractions de temps si tempo), disposés **gauche → droite, droite → gauche, du centre (paires symétriques simultanées), des bords, au hasard, à la même place** sur une largeur donnée ; `marqueur(t, nom)`, `section(a, b, nom, genre)`, `tempo({ bpm, mesure, decalage })` (avec « taper le tempo » et un métronome).
- **Musique** (facultative) : un fichier audio **de l'appareil** (sélecteur de fichier, `decodeAudioData`, aucune requête réseau), forme d'onde sur la frise, lu par le compositeur en même temps que la tête ; calée **sur l'éclat** (l'image) ou **sur la détonation** : la musique est alors retardée de `retardSon()` (≈ 1,7 s pour un éclat à 580 m), pour que le bruit tombe sur le temps ; la forme d'onde reste dessinée au temps de la musique (on cale toujours une pièce sur le temps qu'on voit) ; décalage et volume réglables ; si la musique (horloge de l'appareil) s'écarte de plus de 0,3 s de la frise (horloge de la simulation), elle est recalée. Le fichier n'est pas gardé dans le programme (son nom l'est : « à rouvrir »).
- **Annuler / refaire** : un instantané JSON par édition (150 au plus), un seul par geste (glisser, curseur) ; **sauvegarde locale** automatique (`cle + ':auto'`, 350 ms après une édition), **sauvegardes nommées** (`sauver`, `charger`, `sauvegardes`, `oublier`), **export** en fichier `.json` (un lien de téléchargement, marche en file://), **import** d'un fichier ou d'un texte collé ; tout sous `try`.
- **Le reste de l'API** : `debut(el)`, `fin(el)`, `repere(el)`, `tempsFort(el)`, `dureeTotale()`, `programme` (l'objet vivant), `exporter()`, `importer(json)`, `nouveau()`, `recalculer()` (l'hôte a changé ses durées), `redessiner()`, `activer(on)`, `clavier(e)`, `dialogue(titre, construire, ok)`, `voirDuree(d, t0)`, `ajusterVue()`, `aimanter(t)`, `pasGrille()`, `xDe(t)` / `tDe(x)`, `boites()` (pour les bancs).

**Le format d'un programme** (celui de l'export, et des exemples) :

```jsonc
{
  "format": "voyages-compositeur", "version": 1,
  "titre": "Nocturne de l’étang", "duree": 246,
  "tempo": { "bpm": 96, "mesure": 4, "decalage": 6 },       // facultatif ; decalage : l'instant de la première mesure
  "musique": { "nom": "…", "calage": "image" | "bruit", "decalage": 0 },   // facultatif ; le fichier n'est pas inclus
  "elements": [
    { "id": 12, "t": 31.0, "piste": "ciel", "ancre": "repere",           // t : l'instant calé (ici l'éclat)
      "d": { "piece": "pivoine-pistil", "placement": { "u": -0.6, "z": 574, "couleurs": ["bleu", "citron"], "calibre": 125 } } }
  ],
  "marqueurs": [{ "id": 1, "t": 18.5, "nom": "Le premier kamuro" }],
  "sections": [{ "id": 1, "debut": 0, "fin": 31, "nom": "Ouverture", "genre": "ouverture" }],
  "hote": {}                                                  // libre, pour l'hôte
}
```

`d` appartient à l'hôte : pour les feux, c'est exactement un « cue » du spectacle — `[t d'allumage, d.piece, Object.assign({ poste: piste }, d.placement)]` (`ARTIFICE_COMPO … .versCues()` le rend tel quel). `piece` est un identifiant du magasin ou une description complète (modèle de pièce, §1).

### B2. La liaison aux feux (`artifice-compo.js`)

- **Les pistes sont les postes** : *Ciel* (derrière la forêt, 420 à 760 m), *Barges* (76 m, grandes pièces au sol), *Barques* (les barques de la photo), *Libre* (x, z quelconques sur l'eau, de 15 à 760 m ; facultative). La hauteur d'un élément dans sa piste est sa place de gauche à droite (`placement.u`, −1 à 1 de la largeur visible) : une salve de gauche à droite s'y lit en diagonale. Une bombe ne va ni sur une barge ni sur une barque (`accepte`).
- **Le repère est le premier éclat** : `ARTIFICE_PIECES.premierEffet(pièce, M.placement(pièce, placement))`, le placement **final** (calibre de l'élément, agrandissement des altitudes en portrait, plafond du haut de l'écran) ; la durée : `ARTIFICE_PIECES.duree`. Mis en cache par élément, recalculés quand l'élément ou la vue changent (une rotation de l'écran change les hauteurs : les allumages se recalent, les éclats restent à leur instant).
- **Jouer** : `M.tirerPiece(pièce, Object.assign({ poste: piste, retard }, placement))` ; la simulation range le départ à son sous-pas de 1/50 s. Un saut de la tête **reconstruit la scène** : la simulation est vidée, les pièces parties dans les 8 dernières secondes sont rejouées **sans bruit** (pas de 1/20 s), et celles qui durent (fontaines, cascades, bengales, lances, roues…) parties plus tôt sont rallumées raccourcies au temps qui leur reste.
- **La vue de face** : pendant l'édition, la scène est raccourcie au-dessus du panneau (en paysage : 1280 × 392 ; en portrait : 390 × 316 ; téléphone couché : la frise à droite) ; un calque montre les pièces choisies (point d'éclat, cercle de la gerbe, trait jusqu'au départ) et, en petits points, ce qui éclate près de la tête. **Toucher la scène** : la pièce choisie y va (une bombe : sa place et sa hauteur ; une pièce au sol : la barque touchée, sinon la barge) ; rien de choisi : la pièce courante y éclate, à l'instant de la tête ; on peut aussi **glisser** le point d'une pièce choisie. `M.versPlacement(sx, sy, o)` et `M.positionEcran(pièce, o)` (ajoutés au moteur) font les conversions.
- **Une seule altitude pour l'aperçu et le plein écran** : l'agrandissement des altitudes (portrait) est calculé pour l'écran entier (`M.regler({ reference: { w, h } })`), le plafond (haut de l'écran moins la gerbe), lui, pour la vue raccourcie : dans l'aperçu en paysage, une grande bombe éclate un peu plus bas qu'en plein écran (calée quand même à son instant).
- **La vue de plan** (dans les réglages de la pièce) : largeur (u) × profondeur (racine carrée, l'œil en bas), l'étang, la forêt (95 à 280 m), le ciel des bombes (520 à 640 m), la ligne des barges, les barques visibles ; on y glisse le point (ciel : u et distance ; libre : u et z ; barque : la plus proche).
- **Les réglages de la pièce** (colonne à droite en paysage, feuille sur la frise en portrait, bouton « Réglages » ou appui long) : vignette, famille, calibre, temps de vol, durée, « Changer… » (le magasin s'ouvre en mode choisir : `ouvrirMagasin(fn)` rend la pièce touchée), l'instant (± un pas de grille ; l'allumage ou l'éclat correspondant), le poste, gauche · droite, hauteur (± 40 % autour de celle du calibre), distance, couleurs (une à trois), calibre ; « Aperçu » et « Aller à l'instant ». Plusieurs pièces : poste et couleur pour toutes, aperçu. Chaque réglage fait une seule étape d'annulation et tire un aperçu quand on lâche le curseur.
- **Aperçu instantané** : d'une pièce ou d'une sélection (« Aperçu » : tirées tout de suite, en gardant leurs écarts, sans toucher au programme) ; **d'une zone** : « Lire » (sélection, section) ou la boucle.
- **Lecture en plein écran** : la scène reprend tout l'écran (et le plein écran du navigateur si on l'accepte), la barre des espaces, l'en-tête et le panneau s'effacent ; une petite barre (titre, section, temps, pause, quitter) disparaît après 2,6 s et revient au toucher ; Échap ou ✕ ramène à l'édition.
- **Importer le bac à sable** (menu) : la disposition du bac (`bac.exporter()`, ou sa sauvegarde locale) devient une scène à la tête : les instants viennent de l'**ordre** (× 1,2 s), sinon des **mèches** (longueur / vitesse + 0,3 s, de proche en proche depuis les pièces où rien n'arrive), sinon toutes les 0,6 s ; la largeur de la plage devient la largeur des barges (les bombes au ciel) ; une section « Scène du bac » l'entoure, la sélection permet de la déplacer.
- **Partir du spectacle automatique** (menu) : `ARTIFICE_SPECTACLE.programme()` met à plat un cycle (ouverture, cinq tableaux tirés, deux respirations, final ; la profondeur des éclats fixée) ; chaque tableau devient une section, chaque cue un élément calé à l'allumage.
- **Ce qu'il a fallu toucher ailleurs** : `artifice-pieces.js` — `premierEffet` et `duree` passent par la **hauteur réelle** (`hEff` : calibre du placement, `altEch`, `hautMax`, échelle ; avant, le calibre et l'agrandissement du portrait étaient ignorés) et par le **vrai temps de vol d'une fusée** (`volFusee`, le calcul même de la mise à feu : 4,9 s pour la fusée de 40 mm, contre 2,2 s supposées) ; `o.surEclat(t)` rapporte l'instant du premier effet (les bancs mesurent ainsi les calages). `artifice-moteur.js` — poste `libre`, `reference`, `versPlacement`, `positionEcran`, `redimensionner`. `artifice-spectacle.js` — `programme()`. `artifice-page.js` — l'espace Compositeur, `ouvrirMagasin(fn)`, `V.obtenir(id, réglages, prêt)` (une vignette 96 × 96 par pièce et par réglage, rendue quand la lecture est arrêtée : `V.suspendre`).

### B3. Les exemples (`artifice-compo-exemples.js`, données JSON)

- **Nocturne de l'étang** (96 bpm, 4/4, 4 min 06, 183 pièces dont 154 calées à l'éclat sur les temps) : *Ouverture* (marrons, éventails de comètes, fontaine, brocarts, le premier kamuro), *Dialogue* (de part et d'autre, de plus en plus serré, couleurs en paires), *Les jardins d'or* (fontaines sur les barques, saules, queues de cheval, palmier, kamuros, pluie d'or), *Géométries* (une figure par mesure), *Respiration* (un saule géant), *Les feux de l'eau* (bengales, cascade de façade, bombes sur l'eau, lances, mines, soleils), *Crescendo* (salves gauche → droite puis droite → gauche, batteries en Z, strobes, crossettes, chandelles, poissons, abeilles, éventail), *Bouquet final* en quatre vagues (seize bombes, batteries et bouquet, rideau de sept kamuros sur des doubles croches, crossettes, huit marrons, le dôme : kamuro de 200, brocarts, marrons et marron au titane), puis le silence.
- **Petite suite pour barques** (120 bpm, 2 min 42, 92 pièces) : *Prélude* (cierge, bengales, fontaines, girandoles), *Ronde* (soleils, tourbillons, roue, chandelles), *Danse* (batteries en W et en V, trois salves aller-retour, fusées sifflantes et hurlante, salve en éventail), *Nocturne* (saules à pointes, pluie d'argent, palmier, kamuro à pistil), *Final* (rideau d'or, compacts, bouquets, crossettes, batterie de kamuros, marrons, saule géant).
- Fabriqués par un petit script hors du dépôt (`lot4bis-b/outils/exemples.js` du bloc-notes : mesures, temps, salves, graine fixe) puis gardés tels quels : ce sont des données, on les ouvre et on les modifie comme les autres. La première mesure commence après quelques secondes (`tempo.decalage`) : une bombe calée sur le premier temps part avant.

### B4. Finitions

- **Les halos orangés au pied des arbres** (planche du commanditaire, vues 1 à 3) : c'était **la fumée des pièces tirées des barges** (batteries, éventails de comètes : une bouffée par coup, 25 à 100 bouffées au même endroit, à 76 m, « devant » la forêt), **trop éclairée** : la lumière qu'elle recevait décroissait en `1 / (1 + d² / R²)` avec `R = 1,6 × étendue + 25 m`, si bien que les éclats à 500 m, et la fontaine d'une barque à 50 m, l'allumaient encore à 1/18 de leur intensité ; en plus, collée au sol, elle formait une boule ronde et douce. Corrigé dans `artifice-sim.js` : pleine lumière jusqu'à ≈ 30 m de la source, puis le carré de la distance (`min(1, 900 / (d² + 0,3 r² + 2))`) ; **une pièce au sol** (lumière sous 14 m) n'éclaire que sa fumée proche (`30` au lieu de `900` : quelques mètres), comme elle ne compte que pour ×0,07 sur le décor ; la fumée **chaude née au ras de l'eau monte en panache** (poussée qui s'éteint en ≈ 2,6 s) au lieu de s'entasser ; les coups des batteries fument un peu moins (0,13 au lieu de 0,22). Vérifié sur le final (planches `lot4bis-b/essai/planche-final-v3.png` et `planche-h5.png`) : plus de boules ; la fumée des bombes dans le ciel, éclairée par sa propre gerbe, est inchangée.
- **Le bac à sable** (« sol gris uniforme, bande d'horizon qui fait collage, pièces petites ») : *la bande* venait d'une erreur de géométrie : l'œil étant à quelques mètres, la rive d'en face pose sa ligne d'eau **sous** l'horizon ; ce qui était entre les deux était dessiné comme de l'eau, d'où une bande plate. La rive d'en face est maintenant **prise dans la photo de l'étang** (`riveEnFace` : la forêt, ses rochers, découpée par le masque du ciel de la photo, ramenée à 260 m, un peu tassée en hauteur, en miroir au-delà d'une largeur de photo) et couvre tout ce qui est au-dessus de sa ligne d'eau ; l'étang la reflète (flou), avec les feux et le chemin de lune ; le **ciel** est le dégradé de la photo (une colonne où la forêt est basse). *Le sable* : plus chaud, des **rides de vent** visibles de près, des petites dunes en relief sous la lune rasante, une **laisse** d'algues sombres, des **galets et coquillages** clairs qui accrochent la lune et les feux, une **vague** qui vient lécher le bord (ligne d'eau animée, écume, sable trempé qui reflète), une ligne d'eau plus découpée ; une **barque tirée sur la berge** (la barque de droite de la photo, découpée par son masque) et une **lanterne** à sa proue, qui vacille et chauffe le sable autour. *Les pièces* : la caméra est plus basse et plus proche (largeur vue 38 m au lieu de 46 en paysage, 21 au lieu de 22 en portrait, œil à 6,8 m au lieu de 8). Le fond du bac recule moins loin (80 m) : la ligne d'eau est à 85–115 m.
- **Le tracé libre de forme en portrait** sortait bien de l'écran : un tracé qui frôle l'horizon donne des points très lointains, ramenés à la limite du fond (`z ≤ 95`) **sans changer leur x** : à 95 m, x = −25 m est hors de la vue portrait. `bac-a-sable.js` ramène désormais un point au-delà du fond **le long du rayon de l'œil** (x/z constant) : il reste sous le doigt. Vérifié : 60 pièces, aucune hors de l'écran (avant : 7).
- **Cadrage d'une vue très large et basse** (téléphone couché, aperçu du compositeur) : l'horizon descend (66 % au-delà de 1,9 de rapport, 72 % au-delà de 2,4) pour garder du ciel au-dessus des éclats ; inchangé pour 16/10 et en portrait.

### B5. Mesures (phase B)

Chromium sans tête, **rendu WebGL2 par SwiftShader** (processeur seul) : comme en phase A, ces chiffres classent, ils ne prédisent pas une tablette. Bancs `lot4bis-b/outils/` du bloc-notes (`gestes.js`, `lecture.js`, `mesures.js`, `trace.js`, `halos*.js`, `bacvue.js`), captures `lot4bis-b/captures/`.

Images par seconde, moyenne (5ᵉ centile bas) :

| Scène | 390 × 844 `index.html` | 390 × 844 autonome | 1280 × 800 |
|---|---|---|---|
| Spectacle, calme | 18,4 (13,2) | 19,9 (15,1) | 6,0 (4,8) |
| Spectacle, en cours | 15,0 (11,6) | 15,9 (13,2) | 5,6 (4,8) |
| Pic du final (≈ 15 000 étoiles en portrait, 9 500 en paysage) | 8,4 (4,7) | 9,3 (6,5) | 4,7 (4,1) |
| Bac à sable (nouvelle berge), calme | 13,7 (9,8) | 14,0 (11,7) | 4,9 (4,1) |
| Bac à sable, pic d'un tas de 12 | 7,5 (5,1) | 7,5 (4,7) | 4,0 (3,4) |
| Compositeur, édition (aperçu raccourci, vignettes en cours de rendu) | 41,1 (33,3) | 41,3 (31,2) | 5,1 (2,1) |
| Compositeur, final de « Nocturne » en plein écran | 12,8 (10,0) | 12,9 (9,5) | 5,0 (4,2) |
| Compositeur, final de « Petite suite » en plein écran (`lecture.js`) | — | 9,1 (6,9) | 4,0 (3,2) |

Les chiffres du spectacle et du bac sont ceux de la phase A, à l'écart de mesure près (phase A, 390 × 844 : 20,4 / 15,3 / 9,1 / 14,0 / 7,2 ; 1280 × 800 : 6,4 / 5,6 / 4,5 / 4,6 / 3,8) : la correction de la fumée et la nouvelle berge ne coûtent rien de visible. En édition, l'aperçu est petit (390 × 316 en portrait) ; en paysage, le rendu des vignettes de la frise (une à la fois, 0,1 à 0,5 s chacune) fait les à-coups du 5ᵉ centile. Le dessin de la frise : 1,4 à 2,2 ms pour une minute d'un final, 2,3 à 3,6 ms pour tout un programme de 183 pièces.

Vérifié (aux deux tailles, `index.html` et autonome, sauf mention) :
- **zéro erreur console, zéro requête réseau** dans tous les bancs ci-dessous ;
- **composer de bout en bout** (`gestes.js`, 24 contrôles, au doigt en 390 × 844 avec de vrais évènements tactiles, à la souris en 1280 × 800) : programme neuf ; ajouter par un double toucher (calé à l'éclat, sur la grille) ; choisir une pièce au magasin (il la rend au compositeur) puis l'ajouter à la tête ; toucher le ciel de la scène (la pièce y éclate) ; glisser une pièce (plus tard et plus à droite) ; caler à l'allumage puis à l'éclat (le début ne bouge pas) ; une salve de 6 de gauche à droite ; tout choisir, copier, coller plus loin ; annuler, refaire ; étirer un groupe par sa poignée ; pincer (doigt) ou Ctrl + molette (souris) ; enregistrer sous un nom ; exporter un fichier JSON ; **recharger la page** (le programme revient, la sauvegarde nommée existe) ; importer le fichier dans un programme neuf ; toucher une barque (une fontaine y passe) ; **importer le bac à sable** (12 pièces de la ligne d'exemple) ; partir du spectacle automatique ; ouvrir les réglages d'une pièce et la déplacer dans la vue de plan. 24 sur 24 aux quatre combinaisons ;
- **les éclats tombent aux instants voulus** (`lecture.js` : l'exemple entier en plein écran, pas à pas de 1/30 s, l'instant de chaque premier éclat relevé dans la simulation et comparé à l'instant calé sur la frise) : *Nocturne de l'étang*, 154 éclats sur 154 pièces calées : écart moyen **3,6 ms** (1280 × 800) et **3,1 ms** (390 × 844), au pire 67 ms (un « bouquet », salve dont chaque coup varie de ±5 %) ; *Petite suite pour barques* (autonome) : 59 sur 59, écart moyen **2,0** et **2,8 ms**, au pire 83 ms (le même bouquet) ;
- **tempo et musique** (`musique.js`) : un fichier WAV de 20 s fabriqué par le banc (bips à 96 bpm), choisi par le sélecteur de fichier, décodé, sa forme d'onde dessinée ; tempo à 96 bpm appliqué (grille en mesures) ; sans erreur ni requête ;
- **les halos** : le final du spectacle et l'ouverture du *Nocturne* rejoués pas à pas (planches `lot4bis-b/essai/planche-final-v3.png`, `planche-h5.png`) : plus de boule orangée au pied des arbres ;
- **le tracé libre en portrait** (`trace.js`) : une boucle en S sur toute la largeur jusqu'aux bords : 60 pièces, aucune hors de l'écran (7 avant) ;
- **non-régression** (bancs de la phase A rejoués) : parcours de l'interface ; gestes du bac à sable (poser 5, déplacer, lasso 3, tas, ligne, cœur, tracé libre, mèche, ordre 3, annuler/refaire, briquet, sauvegarde rechargée) ; réaction en chaîne (tas 12 sur 12, ligne de 12 de proche en proche, « Tout faire péter », remettre en place) ; essais de groupe ; replis (`?rendu=2d`, contexte WebGL perdu).

### B6. Ce qui reste fragile (phase B)

- **Aucune mesure sur tablette**, et le son (musique, métronome, détonations retardées) **n'a pas été écouté** (banc sans sortie audio) ; l'import d'un fichier audio n'a pas été essayé de bout en bout (le décodage dépend du navigateur et du format).
- **La lecture suit la simulation, pas l'horloge murale** : le moteur limite un pas à 0,1 s ; sous 10 i/s, le spectacle ralentit (il ne saute pas de pièces, mais dure plus longtemps). Une musique va, elle, à l'heure de l'appareil : sur un appareil lent, elle est recalée par sauts (au-delà de 0,3 s d'écart), ce qui s'entend.
- **L'aperçu n'est pas le plein écran** : la scène est raccourcie pendant l'édition ; en paysage, les grandes bombes y éclatent plus bas (le plafond est celui de la vue) ; en portrait, l'aperçu montre presque toute la largeur de la photo alors que le plein écran n'en montre qu'une fenêtre : les places (u) sont relatives à la largeur visible, l'ordre gauche-droite est gardé, pas les distances. Les barques visibles changent avec le cadrage (en portrait, une ou deux).
- **La reconstruction après un saut** ne rejoue que les 8 dernières secondes (et raccourcit ce qui dure) : une bombe partie 9 s avant n'y est pas ; un saut coûte de quelques millisecondes à ≈ 0,17 s de calcul (mesuré sous SwiftShader : 14 à 138 ms en portrait, 13 à 171 ms en paysage, jusqu'à 19 000 étoiles reconstruites).
- **Les vignettes de la frise** (96 × 96, rendues une à une quand la lecture est arrêtée, ≈ 0,1 à 0,5 s chacune sous SwiftShader) : un programme de 180 pièces aux réglages variés en demande une cinquantaine ; pendant leur rendu, l'affichage est moins fluide. Elles ne sont pas gardées d'une visite à l'autre.
- **Une salve (`salve`) et une batterie de bombes** varient la hauteur de chaque coup (±5 %) : leur premier éclat s'écarte jusqu'à ≈ 85 ms de l'instant voulu ; les autres bombes, quelques millisecondes.
- **Le format est jeune** (version 1) : un programme qui nomme une pièce disparue du magasin tire une pivoine ; une piste inconnue devient le ciel.
- **Le décor du bac** reprend la photo en la tassant (0,62 en hauteur) et en miroir au-delà d'une largeur : en vue très large, la forêt se répète symétriquement ; la barque tirée sur la berge est une image plate (vue de côté quel que soit le cadrage) et ne cache pas une pièce posée derrière elle.
- **Le contrôle de la fumée** est un réglage d'œil : un fumigène ou une fontaine allumés très près d'une barge éclairent encore sa fumée, comme il se doit ; une grande pièce au sol très lumineuse peut encore faire une lueur ronde pendant qu'elle tire.

### B7. Briques open source

Évaluées (licences vérifiées avec `npm view` dans le bloc-notes), aucune intégrée : **Hammer.js** (MIT) et **@use-gesture/vanilla** (MIT) pour les gestes — les évènements de pointeur suffisent (pincer, appui long, inertie : une centaine de lignes) ; **lz-string** (MIT) et **fflate** (MIT) pour une sérialisation compacte — un programme pèse 4 Ko pour 16 pièces, 25 Ko pour 183, et `CompressionStream` existe nativement si l'on veut un jour un lien de partage ; les frises toutes faites (vis-timeline, etc.) sont lourdes, à base de DOM, et pas pensées pour le doigt. Rien à ajouter à `CREDITS.md`.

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

## Retouches du lot rapide (17/12/2026)

Sources : `artifice-page.js`, `bac-a-sable.js`, `compositeur.js`, `artifice-glsl.js`, `artifice-couleurs.js` ; `artifice-autonome.html` reconstruit (outil d'assemblage du lot 4 bis). (Le Wake Lock y était déjà.)

- **Gestes plus fins** : `getCoalescedEvents()` partout où un tracé compte, repli sur le seul évènement reçu si la méthode manque.
  - *Bac à sable* (`bac-a-sable.js`) : lasso, briquet, mèche et forme gardent **chaque point reçu**, dans l'ordre (mêmes espacements minimaux qu'avant pour la mèche et la forme). Le briquet allume ainsi tout ce qu'un tracé rapide traverse. `getPredictedEvents()` ne sert qu'au **dessin** : un prolongement pâle du lasso, du briquet ou de la mèche en cours (jamais enregistré, jamais utilisé pour allumer ou relier).
  - *Compositeur* (`compositeur.js`) : seul le défilement a un historique de points (l'élan au lever du doigt) ; il se nourrit maintenant de tous les points reçus, à leur vraie heure, sur la même durée qu'avant (six images à 60 Hz). Les autres gestes sont définis par la position du doigt (glisser, étirer, zone) : rien à gagner, et pas de prévision, puisqu'ils modifient la frise.
  - *Ciel* (`artifice-page.js`) : la salve tirée en gardant le doigt applique la même règle (plus de 70 px depuis le dernier tir, ou plus de 520 ms) à chaque point reçu, au lieu du seul dernier ; au plus quatre tirs par image. Un geste rapide tire donc le long de son tracé au lieu de laisser un trou.
- **Hachage PCG** (`artifice-glsl.js`) : `hash12` remplacé par `alea` (PCG, Jarzynski et Olano 2020, comme `fkgl.js`), `hash11` (inutilisé) supprimé. Les étoiles du ciel ont la même densité mais un autre tirage (autre disposition).
- **Courbes CIE** (`artifice-couleurs.js`) : table officielle CIE 1931 de `fkrendu.js` à la place de l'ajustement de Wyman. Écart OkLab (×100) : au plus 1,84 (carmin, lithium), le plus souvent sous 0,8 ; corps noir 1 000 à 7 000 K : au plus 1,85. Jugé équivalent.
- **Laissé tel quel** : `artifice-compo.js` (glisser d'un repère de la scène : le geste est défini par la position, pas par un tracé) ; ACES en fin d'image.

## Lot 5, apports de Nimbus (17/12/2026)

Trois apports ciblés tirés de l'analyse de Nimbus (liste A, rangs A1 à A3). Sources : `artifice-glsl.js`, `artifice-moteur.js`, `artifice-page.js`, `index.html` ; nouveaux : `suncalc-2.1.4.js` et `ciel-reel.js` (chargés en premier par `index.html`), `LICENCE-suncalc-BSD-2.txt` ; `artifice-autonome.html` reconstruit (l'outil d'assemblage du lot 4 bis ; une copie générique du lot 5 redonne octet pour octet le fichier d'avant).

### A1 — La Lune réelle (SunCalc 2.1.4, remplacé au lot 6 par Astronomy Engine : voir « Lot 6, apports d'Astéria »)

**Licence de SunCalc, vérifiée dans le paquet** (`npm pack suncalc@2.1.4`, version publiée le 10/11/2026, vérifiée le 17/12/2026) : le `package.json` du paquet ne porte **pas** de champ `license` ; le fichier `LICENSE` du paquet commence par la ligne « Copyright (c) 2026, Volodymyr Agafonkin » suivie de « All rights reserved. », puis reprend le texte BSD 2 clauses (conserver l'avis dans le code source redistribué, le reproduire dans la documentation en cas de redistribution binaire, exclusion de garantie « THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" … »). Le texte complet est dans `LICENCE-suncalc-BSD-2.txt` et en tête de `suncalc-2.1.4.js` (donc aussi dans le fichier autonome), et un avis figure dans le panneau d'informations de la page.

**Changements d'unités de SunCalc 1.9 → 2.x** (README et notes de la 2.0 lus avant d'écrire une ligne) : les angles sont en **degrés** (radians en 1.9) ; l'azimut est compté **depuis le nord, dans le sens des aiguilles d'une montre** (depuis le sud, vers l'ouest en 1.9) ; la hauteur est **apparente** (réfraction comprise) ; `getMoonIllumination` donne `fraction`, `phase`, `angle` (angle de position du bord éclairé, vers l'est depuis le nord) et `waxing` ; `getMoonPosition` ajoute `parallacticAngle` (le bord éclairé, vu du sol, est à `angle` − `parallacticAngle` du zénith, dans le sens antihoraire). `getTimes` et `getMoonTimes` prennent un `utcOffset` facultatif (jour calendaire local) : on passe celui de l'appareil. Contrôle : le 17/12/2026 à 19 h (heure de Paris), SunCalc donne un premier quartier (fraction 0,55, phase 0,267) à 46° au sud, éclairé du côté ouest, ce qui est bien le ciel de ce soir-là.

**Ce qui est fait.** `ciel-reel.js` (une quarantaine de lignes, aucune requête) donne, pour l'instant de l'appareil (ou de `?date=2026-07-14T22:30:00+02:00` pour les essais) et un lieu par défaut du **centre de la France** (46,6° N, 2,0° E, sans rapport avec la personne, jamais demandé à l'appareil) : Soleil et Lune (hauteur, azimut), phase, bord éclairé, angle parallactique, prochain lever et coucher de la Lune. Le moteur (`luneUnif`) en tire les uniformes de la composition. **La Lune est dessinée d'après sa vraie phase** : disque éclairé par un vrai terminateur (la normale de la sphère contre la direction du Soleil dans le repère de la Lune, adouci), mers, tache de Tycho, lumière cendrée surtout près de la nouvelle Lune, halo, teinte rougie sous 14° de hauteur, face tournée de l'angle parallactique. Avant : **le spectacle n'avait pas de Lune** (la photo n'en a pas) et le bac à sable un croissant fixe, toujours le même, au même endroit. Maintenant la Lune est sur l'étang du spectacle (cachée par les arbres quand elle se lève ou se couche, parce qu'elle n'est dessinée que dans la couche « ciel » du décor), dans le ciel du bac à sable, et son **chemin de lune** sur l'eau suit sa place et sa phase. Un réglage **La Lune : réelle / d'origine** dans les Réglages (mémorisé ; `?lune=origine`) ; la note dessous dit ce que montre le ciel (phase, pourcentage, hauteur, direction, ou « sous l'horizon ; elle se lève à 22 h 41 »), et la bulle l'annonce quand on choisit « réelle » alors qu'elle est couchée.

**Arbitrages beau / réel.**
- **Position** : l'azimut est replié sur l'écran (le sud au centre, l'est et l'ouest vers les bords : `x = L × (0,5 + 0,42 tanh(1,1 u))`, `u = (azimut − 180°) / 95°`) et la hauteur compressée dans le ciel qu'on voit (`0,38 + 0,52 (1 − e^(−h/28°))` de la hauteur de l'horizon à l'écran). Une Lune haute (46° vers le sud) reste dans l'image ; à l'horizon elle est à la hauteur des arbres, donc cachée à moitié quand elle se lève ou se couche : même ordre que dans le ciel. L'azimut réel n'est pas respecté à l'écran, la photo n'ayant pas de cap connu.
- **Taille** : 2,4 % de la hauteur de l'écran en rayon (le vrai disque serait trois fois plus petit) : sinon on ne verrait ni phase ni mers.
- **Sous l'horizon** : pas de disque ; le décor **garde son éclairage** (la photo est déjà une nuit lumineuse). Dans le spectacle, l'éclat de la nuit ne change que de **−6 % à +8 %** selon la phase et la hauteur (`0,94 + 0,14 × fraction × min(1, hauteur/25°)`) ; dans le bac, la lumière de lune sur le sable passe de 60 % (nouvelle Lune, couchée) à 100 % (pleine, haute). L'option « d'origine » rend exactement l'image d'avant (croissant fixe dans le bac, pas de Lune dans le spectacle).
- **Écarté** : une orientation réelle de la caméra de la photo (inconnue) ; la parallaxe topocentrique et la libration (invisibles à cette taille) ; un Soleil pour le décor (la photo est une nuit : elle n'a pas de jour à montrer).

### A2 — Photo sans les commandes

- **Photo sans les commandes (A2).** Un bouton « appareil photo » est posé **immédiatement avant le bouton Réglages** dans les quatre briques (même icône, même info-bulle « Photo : enregistrer la scène seule, sans les commandes (P) ») et la touche **P** fait la même chose (sans Ctrl ni Cmd). L'image est le canevas de la scène seul : les commandes sont des éléments HTML posés par-dessus, elles n'y sont jamais. La copie est prise **dans la même tâche que le dessin** (le tampon WebGL n'est pas gardé), à la définition du canevas affiché (celle que l'appareil a retenue : densité de pixels plafonnée, baisse automatique de définition comprise). Fichier PNG nommé `voyages-<brique>-<scène>-AAAA-MM-JJ-HHhMM.png` (date et heure de l'appareil, aucune donnée personnelle) par un lien `download` ; message « Image enregistrée » dans la bulle de la page. En pause, la scène est redessinée à l'état courant avant la copie. Comparé à Nimbus : même idée (copie du canevas du ciel et de sa couche d'effets, PNG nommé lieu-date-heure) ; le double toucher de Nimbus qui masque l'interface n'est pas repris, parce que le toucher sert ici aux gestes (les commandes s'effacent déjà seules après quelques secondes de calme). Ici : `ARTIFICE.creer(...).photo()` (promesse, résolue par `etape()` juste après `rendreGL`), `bPhoto` dans `.outils-haut` ; le nom dit l'espace (`spectacle`, `magasin`, `bac-a-sable`, `compositeur`) ; l'image est celle du canevas : le magasin, le compositeur et leurs feuilles sont des éléments HTML. Le `max-width` du titre est resserré pour laisser la place du bouton à 390 px.

### A3 — Phase à deux lobes pour la fumée : **écartée**

**Essai** : `artifice-sim.js` (`construireFumee`) éclaire chaque bouffée sur le processeur avec un Henyey-Greenstein simple (g = 0,55), presque aveugle quand la lumière est du côté de l'œil. J'ai codé la phase de Nimbus (lobes g = 0,76 et −0,26, plus un second couple à 0,52 × 0,36, `p / (p + 0,25)`, d'après `lightest/clouds`, MIT) avec deux calages (la lumière de côté inchangée ; le pic avant à 4,5), puis comparé **les mêmes bouffées** (graine fixe, pause, bascule de l'éclairage sur l'image figée) sur une scène faite pour : deux saules géants, un kamuro et deux pluies d'or, fumée à 160 %, puis une pivoine géante tirée dans la fumée des précédentes (`cmp-fum3.png` et `cmp-fum3z.png` du bloc-notes du lot 5), et sur deux scènes plus claires. **Résultat** : à 100 % la différence est imperceptible ; sur les bouffées les plus épaisses, la fumée devient un peu plus orange et plus uniforme, c'est-à-dire plus brumeuse, et **perd** le contraste sombre sur gerbe claire qui fait le contre-jour. Le gain attendu (un liseré à l'avant, une lueur à l'arrière) est écrasé par la compression `0,55 / (1 + 2,2 Ls)` appliquée ensuite et par la faible opacité de la fumée. Pas visiblement meilleur : **non intégré**, code retiré (`artifice-sim.js` inchangé).

### Vérification

Bancs du lot 5 (bloc-notes) : `verif.js` (parcours Spectacle et Bac à sable à 390 × 844 et 1280 × 800, photo en marche et en pause), `voirq.js` (captures avec `?date=`). **Zéro erreur console, zéro requête réseau.** Lunes essayées (heure de Paris, lieu par défaut) : 17/12 à 19 h (premier quartier, 46°), 24/12 à 19 h (presque pleine, 12°, rougie), 9/12 à 19 h (nouvelle, couchée), et « d'origine ». Poids : +31 Ko au fichier autonome (822 787 → 854 321 octets : SunCalc 19 Ko, `ciel-reel.js` 3 Ko, le shader de lune et le reste du code). **Supposé, non mesuré** : la fluidité sur tablette (SwiftShader calcule tout sur le processeur ; le shader de lune ne coûte que sur les pixels de son disque et de son halo) ; l'orientation de la face lunaire dans l'hémisphère sud (le calcul suit la formule de SunCalc ; seul l'hémisphère nord a été regardé).

## Images générées (décembre 2026)

Sources : `artifice-images.js`, `artifice-moteur.js`, `artifice-glsl.js`, `artifice-page.js`, `index.html` ; `artifice-autonome.html` reconstruit (outil d'assemblage du lot 4 bis). Images faites avec l'outil de génération d'images d'OpenAI (voir `voyages/IMAGES-GENEREES.md`), regardées une à une, puis retravaillées hors du dépôt (scripts du bloc-notes `images-sable-artifice/outils/` : `baie.py`, `tuile.py`).

**Un second décor : la baie** (Réglages → « Décor » : l'étang ou la baie ; mémorisé ; `?decor=baie` pour les essais). Une petite ville portuaire de pierre aux fenêtres éclairées, un clocher, des réverbères le long du quai, des collines basses derrière, la baie calme qui reflète ses lumières ; ciel dégagé sans lune ni étoiles (le ciel animé et la Lune réelle s'y posent). Première image écartée : la ville et sa colline couvraient la moitié haute (presque plus de ciel pour les éclats) ; la seconde (1672 × 941, la taille de l'étang) a la ville en bande basse, la rive droite à la rangée 547.
- **Étalonnage** (`baie.py`) : saturation × 0,72, luminosité × 0,84, une pointe de rouge dans le ciel (il était à zéro), pour rejoindre la nuit de l'étang ; WebP qualité 88.
- **Masques**, même format que l'étang (PNG RVB en demi-définition) : R le ciel (bleu dominant, assez clair, de haut en bas par colonne ; collines et clocher le découpent), G l'eau (sous la ligne du quai, cherchée par colonne puis lissée, à ±3 px de 547), B nul (ni barque ni premier plan).
- **Géométrie** (`PHOTO_BAIE`) : focale et taille de l'étang ; la rive à ≈ 420 m, d'où l'horizon à la rangée 541 ; colonne clé autour du clocher pour le portrait. Les bombes partent de 560 à 700 m, **derrière la ville** (la ville les cache comme la forêt de l'étang) ; grandes pièces au sol sur les barges invisibles à 76 m ; sans barque, les petites pièces vont aux barges (chemin déjà prévu).
- **Le moteur généralisé** : la photo courante (`PHOTO`) suit le décor ; les profondeurs de la rive par colonne et des barques deviennent des uniformes (`uProfX`, `uProfZ`, `uBqX`) ; la lanterne de la baie est hors image ; chaque photo n'est envoyée à la carte qu'au premier usage ; le repli 2D montre la photo du décor courant ; une image illisible ne bloque plus le chargement. Le bac à sable garde sa plage (rive d'en face : la forêt de l'étang).

**Le sable du bac à sable** (« sable gris, berge terne ») : une texture de sable de plage vue de dessus (grains, rides, petits coquillages, galets, brins d'algues), rendue raccordable (`tuile.py`), 512 × 512, WebP 75 Ko. Elle donne l'albédo de la berge, lue à deux échelles et deux orientations (1,6 m et 2,7 m tournée de 30°) mêlées au gré d'un bruit lent contre la répétition, une seule lecture là où une seule échelle se voit, filtrage `LINEAR_MIPMAP_NEAREST`. Les rides calculées sont adoucies, les galets « hasard » clairsemés ; laisse, sable mouillé, vague, écume, reflets, lune et feux restent calculés. Un relief tiré de la luminance de la texture a été essayé puis retiré (deux lectures de plus, sans gain visible à cette distance).

**Écarté ou laissé en temps réel** : les vignettes du magasin et de la frise (rendues par le moteur, fidèles aux réglages de chaque pièce) ; les gerbes, la fumée, les reflets.

**Poids** : `artifice-autonome.html` 854 321 → 1 068 993 octets (+215 Ko, +25 %).

**Vérifié** (Chromium sans tête, SwiftShader, 390 × 844 et 1280 × 800, autonome et `index.html`) : Spectacle (étang et baie), Magasin, Bac à sable, Compositeur (étang et baie) : zéro erreur console, zéro requête réseau ; changement de décor par les réglages, retour du bac vers le décor choisi, décor gardé après rechargement ; `?rendu=2d` avec la baie ; bac : un tas de 12 part en entier (12/12 aux deux tailles), « Tout faire péter », « Remettre en place », les 5 pièces reliées par mèches partent l'une après l'autre. Cadence (390 × 844, passages alternés) : spectacle au calme, étang 15,5–15,8 et baie 14,1–14,4 i/s ; bac au calme 10,4–11,5 avant, 8,7–8,8 après (la texture du sable, lue sans carte graphique). Captures et planches : bloc-notes `images-sable-artifice/captures/`. **Supposé, non mesuré** : la fluidité sur tablette.

## Lot 6, apports d'Astéria (17/12/2026)

Sources touchées : `artifice-glsl.js`, `artifice-moteur.js`, `artifice-page.js`, `ciel-reel.js` (réécrit, identique à celui de `sable`), `index.html` ; nouveaux : `astronomy.min.js` (Astronomy Engine 2.1.19, MIT, 116 Ko), `lune-carte.js` (carte de la Lune, 47 Ko), `LICENCE-astronomy-engine-MIT.txt` ; retirés : `suncalc-2.1.4.js`, `LICENCE-suncalc-BSD-2.txt`. `artifice-autonome.html` reconstruit (outil d'assemblage du lot 4 bis).

### A1 — Astronomy Engine à la place de SunCalc, et les planètes
- **Une seule bibliothèque d'éphémérides.** `ciel-reel.js` calcule avec Astronomy Engine (hauteur et azimut apparents, réfraction standard, parallaxe de la Lune comprise ; même interface qu'avant : `etat()`, `prochain()`, `heure()`, `instant()`, `?date=…`). L'avis de SunCalc, son fichier de licence et sa ligne de crédits sont retirés de la page ; ceux d'Astronomy Engine (MIT) les remplacent.
- **Écart avec SunCalc** (60 000 instants tirés sur trois ans, 5 lieux dont Abisko, La Réunion et le Cap Sizun, `getPosition` et `getMoonPosition` de SunCalc contre `Equator` + `Horizon` d'Astronomy Engine) : écart angulaire maximal, Soleil / Lune, **0,014° / 0,014° au-dessus de 10°, 0,013° / 0,008° de 1° à 3°, 0,076° / 0,077° dans le degré au-dessus de l'horizon, 0,169° / 0,167° juste sous l'horizon** (là, seul le modèle de réfraction diffère) ; fraction éclairée ≤ 8 × 10⁻⁵, phase ≤ 3 × 10⁻⁵ ; direction du bord éclairé : ≤ 1,2° d'écart avec SunCalc (croissants fins, où l'angle est mal défini), la différence venant de ce que le repère est maintenant topocentrique.
- **Planètes** : Mercure, Vénus, Mars, Jupiter, Saturne (`etat().planetes` : hauteur, azimut, magnitude, teinte, élongation), placées dans le ciel de la photo, de la baie et du bac comme la Lune (azimut replié sur l'écran, hauteur compressée dans le ciel qu'on voit ; cachées par les arbres près de l'horizon, puisque dessinées dans la couche « ciel »). Un point **fixe et net** (ni scintillement ni aigrettes), rayon 0,85 à 1,7 px (à 900 px de haut) et éclat compressé qui suivent la magnitude (`0,45 + 0,22 (1,5 − m)` borné à [0,4 ; 1,5], contre ≈ 0,5 pour les plus brillantes étoiles du décor), terni et réchauffé sous 12° de hauteur ; un très léger halo. Une planète ne se pose **jamais sur le disque de la Lune** : le ciel étant replié, une planète proche de la Lune (Vénus près du croissant) est repoussée à 3,4 rayons au moins. Le réglage « La Lune et les planètes : réelle / d'origine » (mémorisé, `?lune=origine`) les montre ou les retire ; la note dessous les énumère (nom, magnitude, hauteur, direction). Essai : `?date=2028-03-28T22:30:00+02:00` (Vénus 19° à l'ouest-nord-ouest, Jupiter 38° au sud-est, croissant de 7 % près de Vénus).

### A2 — Lune aux vraies mers
- Le disque de la Lune (ancienne face procédurale de neuf taches gaussiennes) lit la **carte réelle** `lune-carte.js` (512 × 256, niveaux de gris, 35 Ko en JPEG, mipmaps). Le moteur donne au nuanceur le **repère de la Lune** : la matrice qui passe de l'écran (x à droite, y vers le zénith, z vers l'œil) au repère lunaire, construite avec le pôle et le méridien d'origine IAU d'Astronomy Engine (`RotationAxis`), donc **libration et orientation de l'axe exactes** (longitude et latitude du point sous-terrestre : −7,84° / −4,20° contre −7,85° / −4,17° pour `Libration`, le 17/12/2026), et la direction du Soleil dans ce même repère : phase, terminateur et bord éclairé en découlent sans angle parallactique à régler. Albédo `0,1 + 1,05 t^1,25`. Le croissant « d'origine » du bac à sable lit la même carte (il ne rend donc plus exactement l'image d'avant : mêmes position et croissant, vraies mers).
- Crédit, mot pour mot : « Cartes des planètes, de la Lune et du Soleil • Solar System Scope, CC BY 4.0 • https://www.solarsystemscope.com/textures/ » ; carte dérivée (réduite à 512 × 256, niveaux de gris), ce que dit la page.

### Poids et vérification
- `artifice-autonome.html` : **1 068 993 → 1 221 558 octets (+153 Ko)** : Astronomy Engine +116 Ko, carte de la Lune +47 Ko, code +5 Ko, moins SunCalc (19 Ko) et le dessin procédural des mers.
- Chromium sans tête (SwiftShader), fichier autonome, 390 × 844 et 1280 × 800 : Spectacle (étang), baie, bac à sable, avec `?date=2028-03-28T22:30:00+02:00`, `?date=2026-12-24T19:00:00+01:00` (presque pleine, 12°) et l'instant courant : **zéro erreur ou avertissement console, zéro requête réseau**. Captures avant / après : `apports-asteria/captures/` du bloc-notes (hors dépôt).
- Non vérifié : la cadence sur tablette ; l'orientation de la face lunaire dans l'hémisphère sud (la même construction vaut partout, mais seul l'hémisphère nord a été regardé).
