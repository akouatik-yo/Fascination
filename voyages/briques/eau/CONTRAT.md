# L'Eau — contrats entre les quatre parties (houle, rendu, coque, lieux)

Référence commune, tirée de PLAN.md § 8 et des choix du commanditaire (CHOIX.md, qui priment). Chacun code contre ce texte. Tout changement : **une ligne datée en tête de la liste ci-dessous**, avec l'auteur (A houle, B rendu, C coque, D lieux), et un mot dans le compte rendu.

## Changements
- 23/12 (réserves de livraison) : **la Croisée, le Piano et la Goutte** ont un rendu WebGL 2 (`eau-labo-eau.js`, globale `EAU_LABO_GL`) : même champ que les flotteurs (`CrossSeaField.sample`, porté en GLSL à l'identique), cuve de la Goutte en relief avec caustiques ; le dessin 2D reste le repli. Goutte : pas rattrapés au temps réel (150 par seconde, 40 au ralenti), démonstration tant que personne n'a touché. Croisée : périodes de départ 3,4 et 3,7 s (égales, la mer se répétait toutes les 3,4 s). **Bassin** (`canal-vue.js`) : densité des particules rapportée à la part de case au-dessus du fond (plus de trous le long du béton, nappes minces continues, fin du pavé blanc vers 80 m), cavités trouvées par inondation de l'air libre et éclairées, fondu de 0,7 s quand la fenêtre se referme, profil dessiné réservé à une lèvre qui plonge dans l'eau.
- 21/12 (C) : décision du commanditaire : l'espace « La plage » et les lieux célèbres sont supprimés. Restent la côte, le bassin et le laboratoire. Les § 3 (LAMES) et 4 (LIEU) ne servent plus qu'au bassin ; `eau-plage.js`, le rendu de B (`eau-rendu.js`, rubans, écume, embruns, ciel, son) et `eau-rayons.js` sont retirés du dossier ; `eau-profils.js` reste (la lèvre du bassin).
- 21/12 (A, 2e reprise) : `H.fenetre('auto')` **suit les vagues** : elle attend qu'une vague arrive, prévoit où elle cassera (loi de Green jusqu'à H = 0,78 h ; onde isolée : Grilli et al. 1997), s'ouvre ~2,5 s avant (du fond de ~2 h_b jusqu'au rivage plus la nappe, ≥ 4 profondeurs de large), se referme 7 s après la dernière vague (le canal repart à vitesse normale) et survit à `H.redemarrer()`. Zone du batteur : au moins 4 profondeurs (une zone de 4 m pour 2,5 m d'eau affaiblissait l'onde de moitié). Nouveau lieu `bassin-plongeante` (ouverture du bassin).
- 21/12 (A, reprise) : **fenêtre de particules du bassin** (FLIP 2D au déferlement, § 2 ter) : `H.fenetre(...)`, `H.etatFenetre()`, ralenti conseillé ; absente du repli JS (`fenetre()` rend `null` : garder les profils). Plage : le domaine simulé déborde de 20 % de chaque côté (`marge`, en m ; sorties recadrées sur le fond donné) ; `peel` désormais géométrique (c / tan α, α entre crête et isobathe).
- 21/12 (A) : P1 et P2 livrés (`houle/`). Précisions : au bassin (`ny = 1`) la coordonnée « vers le large » des primitives est x, la distance au batteur (`profil` : points [x, z]) ; `plan` : `pente` > 0 = le fond descend vers le large (z = z0 − pente·y′) ; `chenal` : creusé **jusqu'à** −`profondeur` (absolu, jamais relevé), lecture de D ; `canyon` reste relatif (creuse de `profondeur`). LAMES : famille `sage` en plus pour une crête raide pas encore cassée (`age` < 0). `houle.dir` positif = vers x croissant (comme D). Bassin : zone du batteur par défaut 5 profondeurs (onde solitaire juste sans réglage) ; `H.tsunami({ x, rayon, soulevement, retrait, duree })` y soulève le fond. Côte : la coque peut garder le solveur reçu et l'accélérer par `HOULE_RECU.accelerer(solveur)` (houle-recu.js : mêmes valeurs au bit, écume née du seul déferlement) ; plage : `HOULE.creer({ fond, houle })` en 2D (ordre 2, Saint-Venant, pas encore de dispersion en 2D).
- 21/12 (D) : `EAU_LIEUX` livré. Extensions au LIEU (§ 4), toutes facultatives pour les lecteurs : `ciel.lat/lng` (0,1°), `maree.periode` (s, marée accélérée du mascaret), `niveau` et `forcage` (mascaret : niveau initial bas + marée d'entrée), `evenements[]` (tsunami de la baie : `appel` = arguments de `H.tsunami`), `profil1D` (bassins : coupe [x, z], le FOND se fait par `EAU_LIEUX.fond1D(lieu)`, pas de primitives), `batteurDefaut`, `sedimentsMobiles` (Mundaka), `reperes[]`, `legende`, `fiche.avertissement/preuve/pourLesCurieux`. `houle.dir` : positif = vers x croissant. `EAU_LIEUX.fond(lieu)` appelle `FOND.creer` + `FOND.construire` (sémantique de `chenal.profondeur` et de `recif` lue comme : profondeur absolue sous le niveau ; polygone en [x, y]).
- 21/12 (C) : §6 précisé pour la coque. Un espace s'inscrit par `(window.EAU_ESPACES = window.EAU_ESPACES || []).push({ id: 'plage'|'cote'|'bassin'|'labo', nom, court, creer(ctx) → instance })` ; l'instance fournit `image(dt)`, `qualite({niveau, echelle})`, `panneau(onglet, racine, E)` pour les onglets regarder / faconner / mesurer / ecouter, `lieux`/`ouvrirLieu(id)`, `tsunami()`, `photo()`, `detruire()` (en-tête de `eau-interface.js`). Fiches d'atlas : `window.EAU_FICHES.push({...})`, références `window.EAU_REFS`. Les bouchons de `eau-bouchons.js` sont remplacés dès qu'un espace du même `id` s'inscrit.
- 21/12 (A) : version initiale.

## 0. Principes
- Unités SI partout : mètres, secondes, radians dans les calculs (degrés seulement dans les données écrites à la main : `dir`, `angle`). Altitudes **positives vers le haut**, 0 = niveau moyen de la mer du lieu.
- Repère d'une carte 2D : `i` le long du rivage (x, vers la droite quand on regarde la mer depuis la plage), `j` de la terre vers le large (y). La case (0, 0) est **côté terre, à gauche**. Centre de la case (i, j) : `x = origine.x + (i + 0,5)·dx`, `y = origine.y + (j + 0,5)·dx`. Monde 3D du rendu : `X = x`, `Z = y` (vers le large), `Y` = altitude.
- Repère du bassin (canal 1D, `ny = 1`) : `i` le long du canal, **le batteur à gauche (i = 0)**, la plage ou le mur à droite. x = distance au batteur.
- Une seule variante de chaque chose : un seul format de fond, un seul noyau, un seul format de crêtes.
- Globaux posés par des scripts classiques (aucun module ES : le module s'ouvre en file://) : `FOND`, `HOULE`, `HOULE_NOYAU` (houle), `EAU_RENDU`… (rendu), `EAU_LIEUX` (lieux), `EAU` (coque).

## 1. FOND — la carte du fond marin (A écrit l'outil `houle/houle-fond.js` ; C et D fabriquent des fonds ; A et B les lisent)
```
FOND := {
  nx, ny,              // cases ; ny = 1 pour le bassin
  dx,                  // m (cases carrées)
  origine: { x, y },   // m, coin de la case (0, 0) côté terre à gauche
  z: Float32Array,     // nx·ny altitudes du fond (m, + vers le haut, 0 = niveau moyen) ; ligne j après ligne j
  mat: Uint8Array,     // nx·ny matériaux (MAT ci-dessous)
  niveau: 0,           // niveau de l'eau au repos (m) : la marée le déplace (HOULE.maree)
  fige: Uint8Array?,   // 1 = case non modifiable au pinceau (digue de la maquette, mur du bassin) ; absent = tout modifiable
  primitives: [PRIM]?, // la recette du fond (si elle existe) : on peut la défaire et la refaire
  nom?: 'chaîne'
}
MAT := 0 sable · 1 roche (basalte, granite) · 2 corail (platier, dalle) · 3 galets · 4 vase · 5 herbier · 6 béton (digue, canal)
       · 7 sable mobile (Mundaka, sédiments ; second temps)
```
- Frottement (Manning) et angle de repos par matériau : tenus par le noyau (`FOND.MATIERES[mat] = { nom, manning, repos (degrés), couleur }`), lus par le rendu pour la teinte de base seulement (les textures sont à B).
- **Primitives** (les mêmes que les « formes prêtes » de Façonner) : chacune s'ajoute (ou se fond, selon `op`) au fond déjà là, dans l'ordre de la liste.
```
PRIM := { type, op?: 'poser' (défaut : remplace le fond sous la forme) | 'ajouter' | 'creuser' | 'max' | 'min', mat?, ...paramètres }
  { type: 'plan',    z0, pente, angle? }                       // fond incliné : z = z0 − pente·(distance vers le large) ; angle = orientation du rivage (degrés, 0 = rivage parallèle à x)
  { type: 'profil',  points: [[y, z], …], angle? }             // profil de plage par points (y vers le large), interpolé ; le plus simple pour D
  { type: 'marche',  y, z1, z2, largeur, angle?, courbure? }   // passage de z1 (côté terre) à z2 (côté large) sur `largeur` m autour de y (récif de Teahupoʻo : z1 = −1,5, z2 = −60, largeur 30)
  { type: 'gauss',   x, y, rx, ry, hauteur, angle? }           // monticule (hauteur > 0) ou fosse (< 0) : Belharra
  { type: 'crete',   x1, y1, x2, y2, largeur, hauteur }        // dorsale, barre ou digue immergée le long d'un segment
  { type: 'barre',   y, hauteur, largeur, angle?, ondulation?: { longueur, amplitude } } // barre de sable parallèle au rivage (Landes), festonnée si `ondulation`
  { type: 'canyon',  x1, y1, x2, y2, largeur, profondeur }     // creux allongé (Nazaré), profondeur > 0 = vers le bas
  { type: 'chenal',  points: [[x, y], …], largeur, profondeur }// chenal sinueux creusé jusqu'à −profondeur (embouchure, passe du lagon)
  { type: 'digue',   x1, y1, x2, y2, largeur, sommet }         // ouvrage émergé à flancs raides (mat 6 par défaut, figé)
  { type: 'recif',   points: [[x, y], …], z, bord }            // platier : polygone à altitude z, raccordé en `bord` m (lagon, motu)
  { type: 'bruit',   amplitude, echelle, graine }              // rugosité fbm (jamais au-dessus de 5 % de la profondeur locale)
```
- Outils (dans `houle-fond.js`, global `FOND`) :
  `FOND.creer({ nx, ny, dx, origine?, z0? })` · `FOND.construire(grille, [PRIM])` → FOND (pose les primitives, garde la recette) ·
  `FOND.profil(fond, x1, y1, x2, y2, n)` → `{ x: Float32Array, z: Float32Array, mat }` (coupe le long d'un segment : **le bassin peut prendre le profil d'un lieu célèbre**) ·
  `FOND.vers1D(fond, …)` → FOND à `ny = 1` (même chose, en carte) · `FOND.pinceau(fond, { outil: 'relever'|'creuser'|'aplanir'|'lisser'|'sillon'|'digue', x, y, rayon, force, cible? })` → rectangle modifié `{ i0, j0, i1, j1 }` (respecte `fige`) ·
  `FOND.ebouler(fond, rect?)` (angle de repos par matériau ; appelé par le noyau après chaque geste) · `FOND.exporter(fond)` → objet JSON compact (z en Int16 avec `quantum` en m, base64) · `FOND.importer(obj)` → FOND · `FOND.copier(fond)`.
- Le coffre (C) enregistre `FOND.exporter(...)` tel quel ; « retour au fond d'origine » = `FOND.construire(grille, lieu.fond)`.

## 2. HOULE — le noyau (A fournit ; B, C, D consomment)
Deux couches : `HOULE_NOYAU(wasm)` (fabrique pure, synchrone, sans DOM : Node, worker ou repli dans la page) et `HOULE` (le pilote dans la page : worker, mélange, tampons rendus).
```
const H = HOULE.creer({
  fond: FOND,                        // copié dans le worker ; ny = 1 → bassin 1D
  dispersion: true,                  // Green-Naghdi (vagues courtes à la bonne vitesse) ; false = Saint-Venant seul (repli, très grands domaines)
  deferlement: true,                 // critère + bascule (sinon la vague se raidit sans casser)
  houle: HOULE_CFG | null,           // ce qui entre par le large (bord j = ny−1 en 2D, i = 0 au bassin)
  maree: 0,                          // m, ajouté à fond.niveau
  vent: { vitesse: 0, dir: 0 },      // m/s, degrés (d'où il vient, 0 = de la terre) : n'agit que sur l'écume, les embruns (B) et la plume
  qualite: 'auto'|'haute'|'moyenne'|'eco', graine: 1,
  bords: { gauche: 'absorbant'|'mur'|'periodique', droite: …, terre: 'mur' }   // côte : 'mur' (maquette) ; plage : 'absorbant'
})
HOULE_CFG := { Hs, Tp, dir (degrés, 0 = droit vers la terre), etalement (degrés), regularite (0 houle irrégulière … 1 monochromatique), groupes? }
H.pret                         // Promise résolue quand le worker (ou le repli) répond ; H.coeur = 'wasm' | 'js'
H.pas(dtReel)                  // à chaque image : demande au worker d'avancer ; ne bloque jamais (le worker tourne à son rythme, H.vitesse le multiplie)
H.champs()                     // le dernier état reçu (et le précédent pour le mélange) :
  → { t, nx, ny, dx, origine, poids,          // poids 0..1 = part du plus récent (TRAVAILLEUR.melange)
      eta, h, u, v,                           // Float32Array nx·ny : surface (m), profondeur, vitesses moyennes sur la verticale (m/s)
      b,                                      // fond courant (après gestes et éboulements)
      ecume, deferle, mouille,                // Float32Array 0..1 : écume transportée (née du déferlement seulement), déferlement en cours, mémoire du mouillé (séchage ~30 s)
      eta0 }                                  // l'état précédent, pour mix(eta0, eta, poids)
H.cretes()                     // → LAMES (§ 3), même instant que champs()
H.toucher(GESTE)               // GESTE := { outil: 'goutte'|'pousser'|'vague'|<outil de FOND.pinceau>, x, y, rayon, force, dx?, dy?, enMouvement?: bool }
                               //   sculpter « au repos » remet l'eau à plat ; « en mouvement » lève l'onde que le fond déplace (comme le reçu)
H.batteur(BATTEUR | null)      // bassin et côte, voir § 2 bis
H.fond(FOND)                   // remplace le fond (même grille) ; H.maree(m) ; H.vent({ vitesse, dir }) ; H.houle(HOULE_CFG | null)
H.tsunami({ x, y, rayon, soulevement, retrait: bool, duree })   // soulèvement du fond (2D) ; au bassin : batteur 'soulevement'
H.vitesse = 1 ; H.pause(bool) ; H.redemarrer()                  // redémarrer : même repos, même graine (A = A au bit près)
H.bouees([{ x, y }]) ; H.mesure()  → { t, volume, etaMin, etaMax, runup: Float32Array (le plus haut atteint par colonne i), bouees: [[t, eta]…], energieDeferlement, ms (coût d'un pas), coeur }
H.sonde(x)                     // bassin : série temporelle de la surface à x (ring de 30 s), pour les courbes du laboratoire
H.exporter() → ETAT ; H.restaurer(ETAT)                          // A / B : état complet, rejouable au bit près
H.surEvenement(fn)             // fn({ type: 'deferle-debut'|'deferle-fin'|'runup-max'|'tsunami-arrive', x, y, H, t })
H.detruire()
```
- Rythme : le worker envoie un état 15 à 30 fois par seconde (tampons transférables **rendus** au worker après usage, comme `TRAVAILLEUR.flux`). Le rendu interpole avec `poids`. Pas fixe et déterministe dans le worker (mêmes entrées → mêmes sorties, wasm comme JS).
- Synchrone (Node, essais, rayons de houle de D) : `HOULE_NOYAU(wasm).creer(cfg)` → `{ pas(dt), etat (tableaux vivants), cretes(), mesure(), toucher(g), batteur(b), exporter(), restaurer(e) }`.
- Échelles : bassin 1D jusqu'à 8 000 cases ; 2D jusqu'à ~60 000 cases (côte 0,5 m sur 120 × 90 m ; plage 1 à 2 m sur 250 × 400 m ; Jaws et Nazaré 2 à 4 m). Au-delà (baie de 6 km, tsunami à travers l'océan), `ondes` sur le GPU reste le moteur, sans dispersion, et la coque le dit.
- Le bassin : verticalement, la vitesse horizontale est uniforme et la verticale linéaire (modèle de Green-Naghdi) : `w(z) = −(z − b)·∂u/∂x − u·∂b/∂x` ; `HOULE.orbites(champs, x, z)` → `{ u, w }` pour les traceurs et le « champ de vitesses » de D.

### 2 bis. Batteurs (bassin surtout ; la côte n'emploie que 'houle' et 'impulsion')
```
BATTEUR := { type: 'houle',      H, T, regularite? }                 // houle régulière (ou spectre si regularite < 1)
         | { type: 'solitaire',  H }                                 // onde solitaire exacte du modèle (sech², Russell)
         | { type: 'onde-N',     H, retrait }                        // Tadepalli et Synolakis (creux puis crête)
         | { type: 'soulevement', x, largeur, hauteur, duree }       // le fond se soulève (Hammack) : le tsunami de laboratoire
         | { type: 'glissement', x, volume, pente }                  // masse qui glisse (Lituya) ; second temps
         | { type: 'groupe',     H, T, xFoyer, tFoyer }              // groupe focalisé : vague scélérate (NewWave)
         | { type: 'impulsion',  H, duree }                          // un coup de volet
```

### 2 ter. Fenêtre de particules (bassin seulement : la vague plongeante de profil)
```
H.fenetre('auto' | { H?, x0?, x1?, qualite?: 'haute'|'moyenne'|'eco', cellule?, longueurMax? } | null)
    // 'auto' : suit les vagues (s'ouvre avant chaque casse prévue, se referme après) ; { H, x0?, x1? } : tout de suite, à cet endroit
    // qualité : 14 (haute), 10 (moyenne, défaut) ou 7 (eco) cases dans la hauteur H ; null ferme la fenêtre
H.etatFenetre() → null | {
  x0, x1, z0, z1,              // étendue dans le canal (m, x depuis le batteur ; z altitude) ; les positions ci-dessous sont relatives à (x0, z0)
  cellule, nx, nz, t, n,       // grille (m, cases), temps de la fenêtre, nombre de particules
  x, z, u, w: Float32Array(n), // particules : position (m) et vitesse (m/s)
  embrun: Uint8Array(n),       // 1 = particule isolée (gouttes, gerbe), à dessiner en blanc
  densite: Float32Array(nx·nz),// particules par case (≈ 4 dans l'eau ; ligne j après ligne j, j = 0 en bas) : surface = isoligne ~2
  air: Uint8Array(nx·nz),      // 1 = poche d'air enfermée (le tube sous la lèvre)
  surface: Float32Array(nx),   // sommet des particules d'eau par colonne (m au-dessus de z0 ; une lèvre qui surplombe n'y est pas : voir particules)
  bulles: { n, x, z, r },      // bulles (m) : nées quand une poche se referme et là où la lèvre frappe ; montent et éclatent en surface
  mesure: { particules, bulles, casesEau, pocheAir, embruns, vMax, msParSeconde, ralentiConseille } }
```
- Couture : à gauche de la fenêtre, une bande suit la surface et les vitesses du canal 1D (Green-Naghdi) ; le canal continue de tourner partout, au même temps. Dans la fenêtre, montrer les particules à la place de la surface 1D.
- **Ralenti** : la fenêtre coûte (bureau) ~0,4 s de calcul par seconde simulée en « eco », ~0,85 s en « moyenne », ~2 s en « haute ». La vue règle `H.vitesse = mesure.ralentiConseille` (1, ½, ¼ ou ⅛) quand la fenêtre est ouverte, et **l'affiche** (« ralenti ×¼ », comme une caméra rapide de laboratoire). Si `ralentiConseille` vaut ⅛ en « eco », ou si `fenetre()` rend `null` (repli sans WebAssembly), on ferme la fenêtre et on garde les profils de B sur la vague 1D.

## 3. LAMES — les crêtes qui déferlent (A calcule dans le worker ; B dessine les rubans, les embruns et le son ; D affiche Iribarren)
```
LAMES := [ LAME ]
LAME := {
  id,                     // stable d'un envoi à l'autre tant que la crête vit
  famille: 'deversant'|'plongeant'|'gonflant'|'ressaut',   // ressaut = vague déjà cassée qui roule vers le bord (bore)
  xi,                     // nombre d'Iribarren local ξ = tan β / √(H/L₀)
  age,                    // s depuis le début du déferlement de cette crête (0 = la lèvre va sortir ; négatif = encore sage mais sur le point de casser)
  points: [ { x, y,       // m, sur la crête, de gauche à droite le long de la crête, espacés de ~dx
              dirX, dirY, // direction de propagation (unitaire, horizontale)
              H,          // hauteur crête-creux locale (m)
              h,          // profondeur au repos sous la crête (m)
              beta,       // pente du fond dans le sens de la propagation (rad)
              c,          // célérité de la crête (m/s)
              age,        // âge local (le point de déferlement court le long de la crête : c'est le « peel »)
              peel,       // vitesse de décalage du point de déferlement le long de la crête (m/s ; signe = vers la fin du tableau)
              energie } ] // flux d'énergie dissipé (W/m), pour l'écume, les embruns et le son
}
```
- Une lame naît quand une crête franchit le critère de déferlement du noyau (ou s'en approche : `age` négatif sur ~1,5 s, pour que B prépare la face qui se creuse), se fond dans la carte d'écume quand elle n'est plus qu'un ressaut d'énergie faible. Au plus 8 lames, 128 points chacune.
- Le profil de la lèvre et du tube n'est **jamais** décidé par B seul : H, h, beta, xi et age viennent d'ici (risque R3 du plan).

## 4. LIEU — un endroit (D écrit `eau-lieux.js` → `EAU_LIEUX` ; B et C lisent)
```
LIEU := {
  id, nom, nomCourt, pays, espace: 'plage'|'cote'|'bassin'|'baie',
  grille: { nx, ny, dx, origine },    // vraie grandeur
  fond: [PRIM],                       // recette (§ 1) ; « simplifié, inspiré de descriptions publiées » (fiche)
  houle: HOULE_CFG, maree: { marnage, phase? }, vent: { vitesse, dir },
  clarte: 0..1 (1 = cristalline), eau: { teinte?: '#rrggbb', turbidite? },
  heure: { conseillee: 'HH:MM', doree?: bool }, ciel?: { nuages }, decor: 'nom-d-image',
  cameras: [ { id, nom, pos: [x, y, z], cible: [x, y, z], focale } ],
  echelle?: { type: 'surfeur'|'jet-ski'|'bateau', x, y },        // repère d'échelle (lieux géants seulement)
  vie?: [ 'sternes', 'bernard-l-ermite', … ],
  fiche: { texte, pourLesCurieux?, sources: [ 'chaîne' ], danger: 'une ligne sobre' }
}
```

## 5. EVENEMENTS_EAU — pour le son (B émet ; le son de B les joue)
`{ type: 'deferle'|'claque-levre'|'swash'|'resac'|'galets'|'tsunami', x, y, energie (0..1), distance (m à la caméra), t }`, à partir de `LAMES` et des énergies de `H.mesure()`.

## 6. Interface : panneaux (C tient l'écrin et le dock ; A, B, D fournissent des panneaux)
- Chaque partie fournit ses panneaux par une fonction `remplir(tiroir, E)` qui écrit dans `tiroir` (élément DOM vide) et rend éventuellement `{ quitter() }`.
- `E` (posé par C) := `{ houle: H, fond: FOND, lieu: LIEU, espace: 'plage'|'cote'|'bassin'|'labo', rendu?, coffre, ecrin, dire(texte, ms?), changerLieu(id), surChangement(fn) }`.
- Textes : tutoiement, 12 px au moins, deux phrases par outil, savant dans « Pour les curieux ».
