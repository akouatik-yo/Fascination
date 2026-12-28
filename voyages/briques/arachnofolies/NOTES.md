# Arachnofolies — notes du module (18/12/2026)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/arachnofolies/<fichier>` les rend.

Arachnofolies est le simulateur de toiles d'araignée issu des duels arena.ai (module reçu sous un autre titre), fusionné, refait et complété : treize scènes jouables, un atlas de fiches pédagogiques, une harpe de rosée, une écoute au moyeu, un songe, un voyage. Une seule page, un seul moteur, une seule interface. Les notes détaillées de chaque partie sont dans `NOTES-T.md` (moteur, toile orbiculaire, rosée), `NOTES-N.md` (nappes et terriers), `NOTES-E.md` (espèces et songe), `NOTES-I.md` (interface, fiches, harpe, écoute, références) ; ce fichier est la synthèse et le mode d'emploi de l'assemblage, de l'image et du son.

## Ouvrir et reconstruire

- `index.html` (scripts classiques, pas de modules ES ; marche en file://) pour travailler ; `arachnofolies-autonome.html` (un seul fichier, scripts et feuille de style en ligne, images en data:, zéro requête réseau) pour livrer. Ce dernier est dans `.gitignore` : il n'est poussé qu'à la livraison.
- `node construire.mjs` assemble le fichier autonome et vérifie : fichiers cités présents, syntaxe de chaque script, scripts bout à bout formant UN script (pas de `const`, `let` ou `class` en double), pas de `<!--`, `</script` échappé, aucune référence ni appel réseau (`fetch`, `XMLHttpRequest`, `WebSocket`…), aucun nom d'outil ou de modèle d'IA, aucun prénom du carnet d'origine, aucun numéro de projet, aucun titre d'origine du module. `--surveiller` : assemblage continu ; `--strict` : échoue s'il reste un avertissement.
- `node construire.mjs --images [dossier]` : regénère `ar-images.js` (GÉNÉRÉ, ne pas modifier) depuis `images/*.webp` ; avec un dossier, convertit d'abord ses `ar-*.png` en WebP (qualité 92, méthode 6, jamais au-delà de 1536 px ; les originaux ne sont pas touchés ; python3 + Pillow). `node vignettes.mjs` : refait les vignettes de l'accueil et du médaillon (`images/vignette-<id>.webp`) à partir du moteur lui-même (toile seule, araignées masquées).
- `banc-moteur.html`, `banc-nappes.html`, `banc-especes.html` : bancs d'essai des agents (non embarqués).

## Fichiers et ordre de chargement (index.html est la seule liste)

| Ordre | Fichier | Rôle |
|---|---|---|
| 1 | `../regie/etats.js`, `../regie/regie.js` | voyage (suite de tableaux avec fondus) et régie des scènes |
| 2 | `../son/sortie.js`, `../son/nappe.js` | sortie audio commune (limiteur, réverbérations calculées) ; eau de la mare |
| 3 | `ar-images.js` | **généré** : `IMAGES_AR = { fonds, portraits, focus, papier, glandes, glandesLegendes }`, images en data: |
| 4 | `ar-outils` `ar-gl` `ar-physique` `ar-orbe` `ar-soie` `ar-rosee` `ar-araignee` `ar-moteur` | moteur (agent T) : maths, fond WebGL, réseau XPBD-Verlet, plan et chantier des orbes, rendu des fils, rosée, araignée articulée, boucle `MOTEUR` |
| 5 | `ar-nappes` `ar-terriers` | scènes autonomes (agent N) : agélène, linyphie ; atype, théridion, argyronète |
| 6 | `ar-especes` `ar-songe` | espèces orbitèles et scènes spéciales, songe d'Iris (agent E) |
| 7 | `ar-fiches` `ar-harpe` `ar-ecoute` | atlas, harpe, écoute (agent I) |
| 8 | `ar-cadrage.js` | cadrage commun des photos de décor, calage des légendes des glandes (agent S) |
| 9 | `ar-interface.js` | coquille et interface, démarre tout (agent I) |
| 10 | `ar-son.js` | son commun (agent S) : sortie, harpe, écoute, ambiances, évènements |
| — | `ar.css` | feuille de style unique |

Les globaux en `const` des scripts classiques ne sont pas sur `window` : les modules se lisent par `typeof` ou `try`. Un module qui ajoute une globale la préfixe ou l'enferme dans une IIFE.

## Les treize scènes

Épeire diadème, argiope frelon (stabilimentum), zygielle des fenêtres, uloboride, hyptiote (toile-fronde) : orbitèles du moteur ou scènes d'E. Linyphie triangulaire, agélène à labyrinthe : nappes (N). Atype (terrier en coupe), théridion des maisons (fils à ressort), argyronète (cloche d'air) : terriers (N). Araignée à bolas et Deinopis (nuit) : scènes d'E. Songe d'Iris (un seul songe, il reprend les quatre architectures de l'autre). En fiches seules : néphile dorée, araignée-écorce de Darwin, érigone aéronaute. Araignées à taille réelle, jamais de gros plan imposé, réglage « Masquer les araignées » (les toiles restent).

## Le son (`ar-son.js`, agent S)

Un seul contexte Web Audio, créé au premier geste de la personne (jamais avant : le navigateur l'exige) et d'abord silencieux ; `ARI.activerSon(on)` / `ARI.surSon(f)` l'allument. Tout passe par la sortie commune `SORTIE_AUDIO` (préampli, compresseur, limiteur, plafond doux, réverbération calculée) :
- **harpe** : `HARPE.brancher(ctx, sortie)` est appelé avant son premier geste ; un gain de 1,9 compense sa discrétion avant le limiteur commun ;
- **écoute** : elle se branche sur `ctx.destination`, que `ar-son.js` redirige vers la sortie commune (`Object.defineProperty` sur l'instance) ; un seul bouton de son pour tout ;
- **nappe d'ambiance par scène** (fondu de 1,4 s entre deux scènes, salle de réverbération propre à la scène) : prairie d'aube (vent, fauvette, merle, mésange, pouillot, grillons la nuit, gouttes de rosée), argiope en plein été (criquets secs, bourdon), lande de l'agélène, brume de la linyphie (oiseaux plus nombreux, rosée qui goutte), fenêtre de la zygielle (vitre, bourdon), grenier de l'uloboride et grange du théridion (air d'un grand volume clos, craquements de bois, mouche), sous-bois de l'hyptiote (vent dans les aiguilles), talus de l'atype (terre étouffée, grains qui glissent), mare vue d'en dessous pour l'argyronète (`NAPPE` de la brique, salle « sous la mer », bulles), nuit tropicale pour bolas et Deinopis (chœur d'insectes, rainettes, feuillage), jardin du songe (accord de ré lydien qui respire, cloches de verre en pentatonique). Elle suit le vent des réglages et du moteur, l'heure (oiseaux le jour, grillons la nuit) et le mode (baisse de moitié sous la harpe, plus encore sous l'écoute) ;
- **évènements des scènes N** (`arachno:n`) : ailes de la proie, chute, course de l'araignée (petits pas), morsure, ressort du théridion, bulle de l'argyronète ; les boutons « moucheron » et « papillon » des scènes d'E battent des ailes ;
- **pincement d'un fil hors de la harpe** (`MOTEUR.son.pincer`) : corde douce accordée en ré lydien d'après la longueur libre (même loi que la harpe), cloche de verre dans le songe ;
- onglet caché : contexte suspendu.
Sobre et doux par construction (bruits filtrés très bas, oiseaux à peine perceptibles, aucun son strident). **Le son n'a pas été écouté** : mesuré sur la sortie (niveau efficace −29 à −36 dBFS selon la scène, crête −19 à −26 dBFS, aucune exception ; la harpe seule −20 dBFS en crête avec six cordes) ; à régler à l'oreille (`PROFILS` en tête de `ar-son.js`, `S.amb.gain`, gain de la harpe).
`SON_AR.mesurer(ms)` et `SON_AR.etat()` servent aux essais.

## Les images

- `images/` : sources du module en WebP (qualité 92, méthode 6, 1536 px de large au plus, jamais réduites en dessous) : treize décors générés pour le module (`ar-<id>.webp` : épeire, argiope, zygielle, uloboride, hyptiote, linyphie, agélène, théridion, atype en coupe, argyronète, nuit partagée par bolas et Deinopis, songe), la planche anatomique (`ar-glandes.webp`), le papier de carnet (`ar-papier.webp`, raccordable) et les treize vignettes (`vignette-<id>.webp`, 384 × 384, fabriquées par `vignettes.mjs` à partir du moteur : la toile seule, araignées masquées, règle de 1 cm coupée). Les PNG d'origine restent dans le dossier de génération, intacts ; `images/convertir.py` en fait des copies WebP. Les deux décors prévus pour les fiches sans scène (néphile, fils de la Vierge) sont générés mais non embarqués : ces fiches gardent leur planche à l'encre.
- Branchement par `IMAGES_AR` (`ar-images.js`, généré) : `fonds[id]`, `portraits[id]` (le médaillon les montre en carré, l'accueil en recadre le centre en 4:3), `papier` (fond des feuilles), `glandes` et `glandesLegendes`, `focus[id]` (point de l'image que le recadrage garde en portrait : épeire 0,24, argiope 0,72, zygielle 0,2, pour garder une ombellifère, un chardon, le montant de la fenêtre au bord du cadre). Sans image (sources absentes), `ar-images.js` donne `'data:,'` et les scènes retombent sur leurs fonds dessinés : aucune requête vers un fichier absent.
- **Planche des glandes** : l'image est sans texte ; `ar-cadrage.js` pose les huit légendes et leurs traits (`images/glandes-legendes.json`, fractions de l'image) : dans les coins crème de l'image à plat (≥ 480 px), dans les marges au-dessus et au-dessous sur téléphone (canevas presque carré). La vignette de la liste garde l'image seule. La planche est illustrative : les organes sont stylisés, la correspondance « organe visé / nom » suit la disposition générale (ampullacées majeures : grands sacs orangés ; agrégées : tubes enroulés bleutés ; piriformes et aciniformes : grappes de petits sacs ; tubuliformes : grand sac rose central ; filières : cônes de droite).
- **Cadrage commun** (`ar-cadrage.js`) : le moteur cadrait toute photo comme un bandeau net prolongé de flou, pensé pour une bande 3:1 et désastreux en 390 px pour une photo 3:2. Désormais la photo est recadrée à la forme de l'écran (en portrait, la bande centrale, zone dégagée où la toile est dessinée, décalée vers `focus` ; en paysage, presque toute l'image), tant que cela n'oblige pas à l'agrandir de plus de 45 % ; au-delà, l'ancien cadrage sert. Un vignetage léger (bords et bas assombris) fait ressortir la toile claire sur un décor doré et garde le bas lisible. Avant : aube sombre en bandeau flou ; après : aube dorée en plein cadre, ombellifères au bord (planche `arachno/p1/S/cap/pl-epeire-ba.jpg`, `pl-vg.jpg`). Les scènes de N (nappes, terriers) et d'E (hyptiote, bolas, Deinopis) cadrent leur décor elles-mêmes (« cover ») et accordent leurs éléments dessinés à la photo.
- Crédits : le module est issu de duels arena.ai (code, textes et images d'origine). Les décors des scènes, la planche des glandes et le papier de carnet sont des images générées pour le module (sans texte, sans araignée ni toile : le code dessine les toiles, les araignées et les légendes). Aucune image du module d'origine n'est embarquée (les portraits d'araignées en gros plan ont été écartés : araignées à taille réelle). Aucun nom de modèle d'IA dans le code, les textes ou les notes.

## Lumière commune (Nimbus) : non adoptée

`nimbus/nimbus-lumiere.js` rend un dessin 2D en deux calques (matière, émission) par un contexte double, avec halo en pyramide, persistance, lumière portée et tirage AgX. Ici les trois rendus ont déjà leur lumière : la soie et la rosée du moteur (WebGL : couverture sous le pixel, éclat de cylindre, diffusion vers l'avant en contre-jour, lentille de la goutte qui relit la scène), les nappes et terriers de N (même principe en 2D, rosée réfractive), les scènes d'E. L'adopter demanderait de réécrire leur sortie sur les deux calques, avec le risque de perdre ce qui est beau (aube, contre-jour, tiges, chantier en 8 étapes, Iris) ; l'essai n'a donc pas été poussé jusqu'au bout et rien n'est branché (`ARI.lumiere` reste nul). Si un lot ultérieur veut l'unifier, le seul point d'entrée raisonnable est la sortie finale de la scène orbiculaire (le moteur écrit déjà un canevas d'avant-plan et un canevas de soie qu'on pourrait confier à `LUMIERE.creer` en mode « ciel »).

### Comparaison faite le 23/12

Quatre scènes (épeire, linyphie, argyronète, Deinopis) passées par la brique `tirage` sur l'image finie : « develop » de Nimbus délave les scènes de jour (soie blanche au lieu de dorée, brume plate, eau laiteuse) et ne change presque rien la nuit ; « épaule » avec halo brûle la rosée et la nappe. La lumière propre au module est gardée. Limite de l'essai : l'image est déjà en 8 bits, sans calque d'émission séparé.

## Vérifications (18/12, Chromium sans tête, rendu logiciel : la cadence est indicative)

- 390 × 844 : accueil, les treize scènes en contemplation, chantier / écoute / harpe des orbes, songe, fiches, réglages, voyage (six tableaux enchaînés par « Suivant »), araignées masquées (onze scènes) ; 1280 × 800 : les treize scènes, leurs modes et leurs fiches ; planche des glandes à 390, 820 et 1280 px ; zéro erreur JavaScript, zéro requête réseau, pas de débordement horizontal ; `index.html` et fichier autonome ouvrables en file://.
- Planches : `arachno/p1/S/` du bloc-notes de la session (non versionnées).

## Fragile ou non vérifié

- Le son n'a pas été écouté (voir plus haut). La harpe, l'écoute et l'ambiance sont sous la même sortie : si le niveau relatif ne convient pas, régler `S.amb` (ambiance, 1,7) et `S.busHarpe` (harpe, 1,9) dans `ar-son.js`.
- Cadence sur tablette non mesurée (rendu logiciel : 4 à 11 images/s pour l'épeire en pleine rosée) ; leviers : réglage « Qualité », `ROSEE.max`.
- `ar-cadrage.js` remplace la fonction globale `arCadrerPhoto` du moteur : si T la renomme, le cadrage retombe sur l'ancien (sans erreur).
- `ar-son.js` redirige `ctx.destination` de son contexte vers la sortie commune : un module ajouté plus tard qui s'y branche passera par elle sans le savoir.
- Voyage entier (13 tableaux, 17 min) joué le 23/12 à l'horloge simulée : d'une traite par pas d'une seconde, puis tableau par tableau à 10 images/s (deux images à 10 s d'écart, toutes différentes) ; aucune erreur, aucun écran noir, il reboucle sur l'épeire. Pas encore vu d'une traite sur un vrai appareil.

## Sources ouvertes et licences

Texte complet : `LICENCES.txt` ; les notices sont aussi dans le code (`ar-outils.js` en tête) et dans « À propos ». Rien n'est embarqué en dehors du code du module lui-même : verlet-js (MIT, 2013, concepts réécrits en 3D), psrdnoise (MIT, 2021, extrait GLSL), One Euro Filter (BSD-3, Inria), goertzeljs (MIT), string-pluck-js (MIT, profil de pincement), STK (idée du délai fractionnaire, licence permissive). Delaunator (module d'origine) est retiré avec l'ancienne scène d'agélène. Aucune police. Briques de Voyages employées : régie, son (sortie, nappe). Le module est écrit pour Voyages (GPL-3.0).

## Contrat du moteur (agent T, version du 18/12 13 h 10 ; à tenir à jour)

Dossier : `voyages/briques/arachnofolies/`. Banc : `banc-moteur.html` (paramètres `?fond=<photo>&vue=<aube|contre-jour|macro|chantier|nuit|vent>&nu=1`).

### Ordre de chargement (scripts classiques, pas de modules ES)

`ar-outils.js` → `ar-gl.js` → `ar-physique.js` → `ar-orbe.js` → `ar-soie.js` → `ar-rosee.js` → `ar-araignee.js` → `ar-moteur.js` (dernier du moteur ; il ne démarre rien tout seul : `MOTEUR.demarrer(conteneur, opts)`).
Les modules qui s'appuient sur le moteur se chargent **après** `ar-moteur.js`.

### Globales du moteur (ne pas les redéclarer)

Noms historiques gardés pour les modules portés (harpe, écoute, songe) :
`TAU clamp lerp smoothstep hypot2 hypot3 angleDiff mulberry32 distToSegSq segIntersect2D convexHull2D rayPolyIntersect arGauss arLogNormal OneEuroFilter cam worldToScreen screenToWorld sunScreenUV bgBrightnessAt AR`
`compileShader createProgram BG_VS BG_FS BgGL drawFallbackBg`
`SILK_MA SILK_MI SILK_FLAG SILK_DRAG SILK_SIGIL SILK_CRIB SILK_PIRI SILK_ACI SOIE_MATERIAUX Stem PRESETS WebNode WebEdge WebWaveTransport GoertzelBand EightEarPerception AR_VIDE WebWorld RESEAU`
`validateAnchors autoFixAnchors STAGES planOrbWeb buildActions nearestBuiltRadius WebBuilder drawSupportOverlay ORBE`
`SILK_VS SILK_FS SilkGL drawJunctionsAndRemnants drawCutStubs drawFallbackSilk submitSilkToGL SOIE`
`ROSEE` (et les noms internes préfixés `ros`)
`LEG_SPECS Spider ARAIGNEE`
`drawStem drawRestingMidge PollenField drawForegroundBokeh arCadrerPhoto world builder spider pollen cBg cBack cSilk cStage ctxBack ctxStage bgGL silkGL MOTEUR FIXED_DT focusOnPoint fitCamera computeFitView haptic` (+ noms internes préfixés `ar`).
Un module qui ajoute des globales les préfixe (ex. `HARPE_…`, `ECOUTE_…`) ou les enferme dans une IIFE.

### Unités et repère

Monde en « unités toile » : 1 unité ≈ 0,7 mm (toile d'épeire ≈ 500 unités ≈ 35 cm). x vers la droite, **y vers le bas** (gravité +y, 1550 u/s²), z vers l'œil (le plan de la toile est z ≈ 0). `worldToScreen(x,y,z)` → pixels CSS. Caméra : `cam.x, cam.y, cam.zoom` (cibles `cam.tx, cam.ty, cam.tzoom`, suivies en douceur), `cam.fitZoom` (plan large).

### AR : réglages communs (ar-outils.js)

`AR.reglages = { rosee 0..1, vent 0..1, nuit 0..1, araigneesMasquees bool, qualite 0,5..1,5, iridescence 0..1 }` : écrire ici (l'interface), le moteur lisse (`AR.doux.rosee/vent/nuit`, utilisés par le rendu et la physique). `AR.espece` : paramètres de l'espèce courante (voir ORBE).

### RESEAU : nœuds, fils, matériaux, masses (ar-physique.js)

Le réseau est un `WebWorld` (le global `world` du moteur). `RESEAU` est la façade stable :
- `RESEAU.monde` → `world` ; `RESEAU.vider()` → `world.clearWeb()` (les rappels `world.onClear` sont appelés).
- `RESEAU.noeud(x, y, z, { masse = 1, fixe = false, role = '' })` → `WebNode` (fixe : épinglé à sa position).
- `RESEAU.ancrer(noeud, tige, s)` : épingle un nœud sur une tige souple (`Stem`), il suit son balancement.
- `RESEAU.fil(a, b, { materiau, role, segments, longueurSegment, precontrainte, rayon, flèche, alpha })` → brin `{ id, nodes, edges, a, b, kind, role }` subdivisé en sous-nœuds (la gravité y dessine des chaînettes si le fil est lâche). `materiau` : clé de `SOIE_MATERIAUX`.
- `RESEAU.arete(a, b, opts)` : un seul segment (pas de sous-nœud).
- `RESEAU.attacher(brin, x, y)` → nœud de jonction créé sur le brin au point le plus proche (vraie jonction : forces et ondes partagées).
- `RESEAU.charge(noeud, masse)` : masse ajoutée persistante (rosée, proie) : pèse avec la gravité et alourdit le nœud. `RESEAU.chargeArete(arete, t, masse)` la répartit sur les deux bouts.
- `RESEAU.ajouterCharge(noeud, masse)` / `RESEAU.retirerCharge(noeud, masse)` : charges **additives** (plusieurs modules sur le même nœud ; `node.fy` posé dans `apresPas` sert au pas suivant puis est remis à zéro : préférer ces charges pour un poids durable).
- `RESEAU.impulsion(noeud, dvx, dvy, dvz)`, `RESEAU.onde(arete, t, force)` (paquet d'ondes, perçu par les pattes), `RESEAU.couper(arete)`, `RESEAU.reparer()`.
- `RESEAU.pas(dt)` n'existe pas : la boucle du moteur appelle `world.step` (60 Hz × 10 sous-pas). Un banc autonome peut appeler `world.step(1/60, 10, 2)` lui-même.

`SOIE_MATERIAUX` (raideur EA, précontrainte, masse par sous-nœud, rayon visuel, couleur, treuil) :
| clé | kind | rôle | propriétés |
|---|---|---|---|
| `ampullacee` | `SILK_MA` (0) | cadre, rayons, pont, amarres, fil de sécurité | raide, peu extensible (rupture ≈ 25–30 %) |
| `mineure` | `SILK_MI` (1) | spirale auxiliaire | plus souple, sèche |
| `flagelliforme` | `SILK_FLAG` (2) | spirale de capture (glu agrégée) | très extensible, treuil capillaire, perles de glu |
| `cribellee` | `SILK_CRIB` (5) | capture des cribellates (uloboride, hyptiote, Deinopis) | laine peignée mate, sans glu, duveteuse |
| `piriforme` | `SILK_PIRI` (6) | attaches, cément | très court |
| `aciniforme` | `SILK_ACI` (7) | nappes, tubes, emmaillotage | fibres fines sèches et mates |
| `glu` | `SILK_FLAG` | fils à ressort des théridions (gumfoot) | collant, perles de glu |
`SILK_DRAG` (3) : fil en cours de pose ; `SILK_SIGIL` (4) : soie de songe (irisée).

### SOIE : rendu des fils (ar-soie.js)

- `SOIE.dessiner(world, { araignee, chantier, temps, inspect, lueurs })` : tous les fils actifs (le moteur l'appelle une fois par image).
- Pendant le crochet `MOTEUR.crochets.soie` (fonction `(silkGL, temps)`), on peut ajouter des fils **hors physique** avec le même rendu (sous le pixel, reflets Kajiya-Kay, irisation) :
  `SOIE.segment(x0, y0, z0, x1, y1, z1, { kind = SILK_ACI, rayon = 0.3, alpha = 1, u = 0 })`
  `SOIE.courbe(x0, y0, z0, cx, cy, cz, x1, y1, z1, opts)` (quadratique : contrôle au milieu ; les chaînettes et fibres courbes).
  `rayon` : rayon visuel en unités toile (un fil réel de 3 µm est ≈ 0,004 u ; le rendu applique la couverture sous le pixel et la diffusion lumineuse, utiliser 0,2–0,6).
- Plafond : 24 000 segments par image (les segments au-delà sont ignorés).

### ROSEE : gouttes (ar-rosee.js)

- `ROSEE.regler({ quantite })` : 0 sèche … 1 rosée lourde (même chose que `AR.reglages.rosee`).
- `ROSEE.poser(world)` : (re)pose la rosée sur tous les fils actifs : colliers réguliers sur la soie collante (Plateau-Rayleigh, grosses perles et satellites), gouttes rares et irrégulières sur les fils secs, surtout aux jonctions ; déterministe. Appelé par le moteur après chaque reconstruction.
- `ROSEE.poserArete(arete, { densite, rayon })` : pose sur une arête précise (fils d'un autre générateur).
- `ROSEE.goutte(arete, t, r)` → goutte libre (glisse, fusionne, tombe ; masse portée par le fil) ; `arete.drops` reste la liste des gouttes libres `{ t, r, big, seed, wobble }` (compatible harpe).
- `ROSEE.perles(fn)` : enregistre `fn(pousser, temps)` appelée à chaque image ; `pousser(x, y, z, r, eclat = 1)` ajoute une perle hors réseau (nappes, fibres dessinées) au même rendu réfractif.
- `ROSEE.compte()` : nombre de gouttes dessinées à la dernière image.

### ARAIGNEE (ar-araignee.js)

- `ARAIGNEE.creer(morpho, monde = world)` → `Spider` à taille réelle. `ARAIGNEE.MORPHOS` : `epeire` (défaut), et les clés ajoutées par les espèces.
- `morpho = { nom, corps (longueur du corps en mm), pattes: [k0,k1,k2,k3] (facteurs de longueur par paire), couleurs: { abdomen: [4 teintes claire→sombre], prosome: [4], patte: [claire, sombre] }, forme: 'epeire'|'allongee'|'ronde'|'argiope', motif: 'croix'|'argiope'|'bandes'|'aucun' | fonction(ctx, s, info) }`.
- `spider.update(dt, temps, pilote)` : `pilote` = le chantier (`WebBuilder`) ou `ARAIGNEE.pilote()` (objet minimal `{ cue: {x,y,z,angle,mode}, done, playing, speed, stage, alertPause, dragAnchor }` à déplacer soi-même) ; `spider.override = {x,y,z,angle}` : cible au repos.
- `spider.draw(ctx, temps)` : respecte `AR.reglages.araigneesMasquees` (un point de lumière doux remplace l'araignée ; les fils et le chantier restent).
- `ARAIGNEE.masquee()` → booléen à consulter par toute autre araignée dessinée ailleurs.

### Espèces orbitèles (ar-orbe.js)

`ORBE.ESPECES[cle]` (épeire par défaut ; argiope, zygielle, uloboride, néphile, songe) ; `ORBE.choisir(cle | objet)` puis `MOTEUR.reconstruire(debut)`. Paramètres (tous facultatifs, valeurs d'épeire par défaut) :
`{ nom, latin, rayons: [min, max], secondaires: bool, toursCapture: [min, max], espacement: [intérieur, extérieur] (unités), asymetrie (rapport bas/haut, 1,3–1,6), moyeu: { tours, trou: bool }, zoneLibre (unités), auxTours, secteurLibre: null | { angle, largeur } (zygielle : secteur sans spirale traversé par le fil-signal), filSignal: null | { x, y } (retraite), horizontale: bool (uloboride : toile vue en plongée), soieCapture: 'flagelliforme'|'cribellee', stabilimentum: null | 'zigzag' | 'disque' | 'croix', irregularite 0..1, retours: bool (pendulaires), arch: null | 'rose'|'vortex'|'hyperbolic'|'cathedral' (songes), morpho: clé de ARAIGNEE.MORPHOS, terrain: clé de PRESETS, chantier: { vitesseCapture } }`.
Le chantier en 8 étapes (`builder`) construit toujours la toile du plan : `builder.jumpTo(f)`, `builder.jumpToStage(i)`, `builder.playing`, `builder.speed`, `builder.progress`, `builder.stage`, `builder.onStageChange`.

### MOTEUR (ar-moteur.js)

- `MOTEUR.demarrer(conteneur, { fond, terrain, debut, gestes })` : crée 4 canevas (`#ar-fond`, `#ar-arriere`, `#ar-soie`, `#ar-scene`) dans `conteneur` (positionné), branche les gestes, lance la boucle.
- `MOTEUR.fond(image|url|null)`, `MOTEUR.reconstruire(debut)`, `MOTEUR.terrain(cle)`, `MOTEUR.cadrer()`, `MOTEUR.viser(x, y, z, zoom)`, `MOTEUR.appuis(on)` (édition des appuis), `MOTEUR.echelleTemps`, `MOTEUR.fige`, `MOTEUR.suiviAraignee`, `MOTEUR.interaction` (true : la caméra ne contemple plus seule).
- `MOTEUR.pause(on)` : arrête vraiment la boucle (ni physique ni rendu) ; `pause(false)` relance sans saut de temps ; `MOTEUR.estEnPause()`.
- `MOTEUR.regler({ rosee, vent, heure (0 aube … 1 nuit), araignees (true = visibles), qualite: 'eco'|'normal'|'fin'|nombre, iridescence })`, `MOTEUR.reglages()`.
- `MOTEUR.espece(cle | objet, debut = 1)` : change d'orbitèle et reconstruit.
- `MOTEUR.chantier` : `etapes [{id, nom, court}]`, `aller(i)`, `allerA(f)`, `vitesse(v)`, `lecture(on)`, `progression()`, `etape()` (pour la frise de l'interface).
- `MOTEUR.autofocus` (true) : en gros plan, le plan de netteté suit la toile au centre.
- `MOTEUR.crochets` : `avantPas(dt)`, `apresPas(dt)`, `image(dt, temps)`, `fond(ctxBack, temps)`, `soie(silkGL, temps)`, `objets(ctx, temps)`, `dessus(ctx, temps)`, `pointeur(e, 'down'|'move'|'up', {x,y})` (rendre `true` intercepte le geste), `pincement(arete, t, force)`.
- `MOTEUR.son = { pincer(longueur, kind, gainSecteur, force, pan), ambiance(dt, vent) }` : vides ; le module son les remplace.
- `MOTEUR.message(txt)` → `MOTEUR.ecouteursMessage` (l'interface affiche).

### Masquer les araignées

`AR.reglages.araigneesMasquees = true`. Le moteur le respecte pour l'épeire (et toute araignée créée par `ARAIGNEE.creer`). Toute autre araignée (nappes, terriers) doit consulter `ARAIGNEE.masquee()` et dessiner à la place un point de lumière discret (ou rien), jamais un gros plan.

### Journal des changements

- 18/12 11 h 20 : version 1.
- 18/12 12 h 10 : demandes de l'agent I : `MOTEUR.pause(on)`, `RESEAU.ajouterCharge/retirerCharge`, `MOTEUR.regler/reglages`, `MOTEUR.chantier`, `MOTEUR.espece`. Les gouttes semées à la création des fils (`populateDrops`) sont désactivées par défaut (la rosée est dans ar-rosee.js) ; `arete.drops` ne contient plus que les gouttes libres. `RESEAU.charge` écrase la charge externe du nœud (la rosée s'y ajoute).
- 18/12 13 h 10 : retouches demandées. (1) Rosée en macro : perles plus grosses (rayon médian 0,14 + 0,86 × quantité), gouttes d'eau plus fréquentes, anneau lumineux réfracté au bord des gouttes, champ fixe de gouttes hors plan (bokeh) en gros plan. (2) Chantier : à chaque nouveau départ de spirale (`chainBreak`), l'araignée marche le long du rayon, autour de la zone libre et le long du rayon d'arrivée (2,6 s) au lieu de sauter. (3) Uloboride : `horizontale: true` bascule réellement la toile (amarres fixes en anneau, `orbeBasculer`, `inclinaison` 1,2 rad, plan vu en légère plongée ; le cadrage zoome ×1,5) ; soie cribellée bleutée, mate, laineuse ; rosée en fines gouttelettes irrégulières ; `stabilimentum: 'lineaire'`. Les amarres `{ fixe: true }` sont épinglées dans l'espace (pas sur une tige). (4) Chaînettes : tension du treuil relevée, capture plus fine (rayon optique 0,12), poids de la rosée multiplié par 0,18 + 0,82 × lissage(0,55 → 1) : affaissement léger par défaut, marqué au-delà de 0,8.

## Retouches du 23/12

- **Feuilles des scènes de nuit** : `images/ar-feuilles.webp` (cinq feuilles de la planche « végétation » de la Fourmilière, agrandies deux fois ; rectangles dans `images/feuilles-rects.json`, embarqués par `construire.mjs --images` dans `IMAGES_AR.feuilles`). `feuilleNuit` les passe au clair de lune une fois par orientation (luminance = relief), `poserFeuille` les pose du pétiole à la pointe ; la Deinopis compose son feuillage une fois par taille d'écran (`feuillage`). Sans image, l'ancienne feuille dessinée revient.
- **Théridion en portrait** : caméra plus proche (212 au lieu de 250), fils un peu plus larges et lumineux, léger halo sur la soie poussiéreuse. Le paysage ne change pas.
- **Voyage** : la légende de la scène s'efface tant que le titre du tableau est affiché (les deux textes se superposaient).

**Pas de la toile** : `ar-toile.c` (WebAssembly SIMD, binaire en base64 dans `ar-physique.js`, commande en tête du fichier C) résout quatre brins de front ; sans lui, même méthode en JavaScript. Les nœuds passent par des tableaux le temps de `step` : ne pas écrire `n.x` pendant un pas.
**Ouverture** : la toile se rejoue par tranches sous le voile (`builder.rebuild(debut, true)` puis `avancerSaut(ms)`) ; `jumpTo` reste immédiat et annule un rejeu en cours.

Paysage de téléphone (hauteur ≤ 480, fin de ar.css) : accueil en un écran (titre + texte sur un rang, cartes en défilement horizontal) ; tiroirs Écouter et Harpe en bande d'une ligne.
