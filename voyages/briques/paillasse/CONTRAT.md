# Paillasse & Compagnie — contrat entre les fichiers (25/12, 1re livraison)
Globale unique `PC`, préfixe `pc-`, scripts classiques, hors ligne, `construire.mjs` → `paillasse-autonome.html`. Unités : **centimètres, secondes, radians** ; y vers le haut, x à droite, z vers le spectateur ; origine au sol, au centre de l'îlot. Les choix du commanditaire priment.
**Hors périmètre** : textes, fiches, explications, tutoriels, menus. On pose seulement des identifiants stables (§ 4.1).

**Prouvé sur banc** (`S/labo/P/banc.html`, `banc.cjs`, image `b2.png` ; navigateur sans carte graphique, donc AUCUNE valeur de fluidité pour la tablette) : dans UN seul contexte WebGL, sans erreur GL, `gr-rendu.js` chargé tel quel avec notre pièce à la place du grenier, l'optique de Microcosmes dessinée dans une texture de la scène, et la pluie d'or du Laboratoire dans un ballon de verre tourné en 3D.

## 0. Images à demander (à transmettre tout de suite)
Le commanditaire les fait générer lui-même. Rien pour les machines ni la verrerie : elles sont en 3D. **Aucun mot, aucune lettre lisible, aucun visage de personne, aucune marque** dans aucune image. Fond uni magenta `#ff00ff` pour tout ce qui se détoure, objets entiers, séparés, un par case, sans ombre portée au sol. Dossier `paillasse/images/`. Style « labo » = dessin à plat en deux ou trois tons, trait fin brun foncé, lumière douce venant de la gauche (celui des images du Grenier, plus posé). Par ordre d'utilité :

| N° | Fichier | Contenu | Usage |
|---|---|---|---|
| 1 | `pc-micro-a.webp`, `-b`, `-c` : trois planches 2 × 2, cases carrées de 1 000 px au moins, bord à bord, sans fond magenta | **RÉALISTE, photographie de microscope** (surtout pas dessinée). a (champ clair, bleu au lactophénol) : Penicillium et ses pinceaux de spores ; Aspergillus et sa tête ronde ; Rhizopus et ses boules noires au bout des tiges ; Botrytis en grappes. b : Cladosporium brun en chaînettes ; Fusarium et ses spores en croissant ; bacilles colorés au Gram, violets, en chaînes ; coques colorées au Gram, violettes, en grappes. c (microscope à balayage, gris) : Penicillium ; Rhizopus ; Aspergillus ; levures bourgeonnantes | Un prélèvement de l'étuve sous les microscopes. **Rien n'existe aujourd'hui** : seule vraie lacune du module. Exactitude à relire une par une |
| 2 | `pc-attente.webp`, 2048 × 1280 | Le labo foisonnant vu en coupe, style labo : verrière, plantes, paillasse, étuve, cuisine au fond, étagère entrouverte sur un repaire vert et violet plein d'éclairs ; personne, mais une blouse, une tasse qui fume, une radio. Verrerie transparente | Écran d'attente, et cible d'ambiance pour tous les auteurs |
| 3 | `pc-verriere.webp`, 2048 × 2048, 2 × 2 | Le même paysage quatre fois, style labo, sans repère de lieu : toits, jardin botanique, collines. Matin clair ; soir doré ; nuit ; neige | Derrière la verrière (format déjà lu par le nuanceur du Grenier : `uVue`) |
| 4 | `pc-affiches.webp`, 6 × 5, cases 3:4 | 30 planches murales sans mot : coupe de fleur, de volcan, d'œil, d'oignon, de champignon, de ruche ; squelette de baleine, de chauve-souris ; scarabées, papillons, coquillages, fougères, cristaux, flocons ; phases de la lune, constellations, système solaire ; nuages ; montgolfière, scaphandre, machine à vapeur, engrenages, prisme et arc-en-ciel, aimant et limaille, goutte d'eau grossie, tardigrade, diatomées, radiolaires, feuille et stomates, arbre et racines | Murs du labo, du couloir, de la cuisine |
| 5 | `pc-papiers.webp`, 6 × 5 | 30 papiers posés ou punaisés : 4 pages de carnet avec croquis et gribouillis illisibles, page tachée de café, papier millimétré avec courbe, 2 buvards tachés, croquis de flacons, filtre plissé séché, papier pH déroulé, 3 photos instantanées (moisissure, chat, éclipse), 2 enveloppes, 3 timbres exotiques, plan plié, liste cochée illisible, fleur pressée, plume collée, billet froissé, avion de papier, papillon adhésif, étiquette de valise, carte à jouer, partition tachée, dessin d'enfant de volcan | Traces : tableau, paillasse, porte, étagère |
| 6 | `pc-craie.webp`, 4 × 4, fond NOIR uni | 16 dessins à la craie blanche et de couleur : molécule, ballon qui déborde, microscope, montage de distillation, courbe, spirale, soleil, champignon, chat, éclair, étoile, engrenage, cube en perspective, vague, plan de l'étagère qui pivote, bonhomme explosé | Ardoise du mur (additif : le noir disparaît) |
| 7 | `pc-etiquettes.webp`, 6 × 5 | 30 étiquettes anciennes sans mot, cadre orné et petit dessin : goutte, flamme, lune, soleil, étoile, feuille, citron, chou, œuf, abeille, coquillage, cristal, plume, serpent, corbeau, œil, main, clé, ancre, montagne, vague, nuage, éclair, champignon, papillon, grenouille, cœur, couronne, losange de danger vide, tête de mort souriante | Collées sur flacons et bocaux 3D ; aident à reconnaître sans lire |
| 8 | `pc-dos-livres.webp`, 10 × 3, cases étroites 1:4 | 30 dos de vieux livres, cuir et toile, dorures et petits motifs, sans mot ; l'un, vert, porte un éclair | Étagère pivotante ; le livre à l'éclair est le levier |
| 9 | `pc-fou-objets.webp`, 6 × 5 | **Style BD : encre épaisse, ombres noires, couleurs fortes.** Ce qui flotte DANS les bocaux (jamais le bocal) : poisson à lunettes, pieuvre minuscule, œil de peluche, dent géante, chaussette vivante, cornichon à moustache, cerveau en gelée, tétard à trois queues, pantoufle, étoile de mer endormie, ampoule qui rêve, escargot à hélice ; et sur les étagères : coucou détraqué, crâne de plâtre à perruque, gant de caoutchouc gonflé, réveil fondu, canard de bain à casque, plante carnivore en pot, téléphone à tentacules, chapeau brûlé qui fume, trophée d'aspirateur, tirelire à dents, boussole folle, casque à antennes, marionnette de squelette, tourte qui respire, bougie noire, cactus à nœud, bobine de fil électrique, boîte marquée d'un œil | Figurines plates du repaire ; bocaux et supports en 3D |
| 10 | `pc-fou-poses.webp`, 6 × 4 | Style BD. Ligne 1 : une plante en pot susceptible, 6 humeurs (calme, vexée, offensée, boudeuse de dos, flattée, furieuse). Ligne 2 : une moisissure verte et duveteuse joueuse d'échecs, 6 attitudes (réfléchit, hésite, avance un pion, triomphe, triche, s'endort). Ligne 3 : 6 paires d'yeux, regard droit, ouvertes ou mi-closes. Ligne 4 : six bouffées de fumée à tête comique | Anciennes expériences animées |
| 11 | `pc-cuisine.webp`, 6 × 4 | Style labo, sans marque ni mot : paquets et boîtes vus de face (sucre, sel, farine, fécule, bicarbonate, levure, raisins secs, comprimés effervescents), torchon à carreaux, gant de four, dessins d'enfant aimantés, calendrier à images, coq en faïence, bouquet, panier, planche à découper, corbeille de citrons, chou rouge, boîte à œufs, minuteur, balance ancienne, horloge, rideau, plaque émaillée | Cuisine : étiquettes sur volumes 3D et objets plats du mur |

Onze demandes, 13 images. Les n° 1, 2 et 3 d'abord. Le module se construit sans les attendre : aplats et formes simples à la place, mêmes noms de cases dans `images/pc-images.json` (`{ fichier, cases: [c, l], ordre: [ids] }`, comme au Grenier), embarquées par `images-en-js.mjs`.

## 1. Inventaire du réemploi
On CHARGE ces fichiers depuis leur dossier. « Tel quel » = pas une ligne à changer.

| Fichier | Globale | Dessin | Verdict |
|---|---|---|---|
| `microcosmes/mc-glsl.js`, `mc-optique.js` | `MC_GLSL`, `MCOPT` | WebGL 2, une passe plein cadre, 7 textures, cible carrée 900 (800 téléphone) ; 1 programme par famille (0 droit, 1 inversé, 5 MET, 6 MEB, 7 loupe) | tel quel, par la toile prêtée (§ 3.2). Compile en bloquant : 3 appels, 906 ms cumulés, 374 au pire à la loupe |
| `mc-droit.js`, `mc-inverse.js`, `mc-stereo.js`, `mc-meb.js`, `mc-met.js` | s'inscrivent par `MC.enregistrer` | aucun dessin sauf la réticule 2D ; bâtissent leurs commandes par `MCP.*` | tel quel, avec NOS `MC`, `MCP`, `MCSON` de façade (§ 3.4) : toute la physique des réglages est gardée |
| `mc-images.js`, `mc-scenes.js`, `mc-cultures.js` | `MCIMAGES` (`base` = préfixe), `MCSCENES`, `MCCULTURES` | toiles 2D de 512 à 1536 px, au chargement du sujet | tel quel ; un sujet à la fois, préparé AVANT la plongée |
| `mc-vivant.js` | `MCVIVANT` | 2D par-dessus l'image (nageurs, bactéries, chloroplastes) | tel quel SAUF `cyclose().dessiner` (§ 2), à recouvrir |
| `mc-audela.js`, `mc-modeles.js` | `MCAUDELA` | 2D | réserve, hors premier lot |
| `mc-coquille.js`, `mc-pieces.js`, `mc-carnet.js`, `mc-fiches.js`, `mc-son.js`, `mc-appareils.js`, `mc-essai.js`, `mc.css` | | DOM, photos détourées | NON repris (remplacés par la 3D, nos gestes, nos sons) |
| `laboratoire/lb-chimie-reactifs.js`, `-regles.js`, `-api.js` | `LBCHIMIE`, `LB_REACTIFS` | aucun, marche dans Node | tel quel : 118 réactifs, 71 règles, `verifierTout()` = ok sur les 46 expériences |
| `lb-experiences.js` | `LB_EXPERIENCES` | données | tel quel, comme source d'identifiants et d'essais (`essai`) ; ses textes ne s'affichent pas |
| `gl/gl.js`, `lb-fx-glsl.js`, `-spectre`, `-recipient`, `-fluide`, `-particules`, `-moteur` | `VGL`, `LBFX` | WebGL 2, HDR 16 bits plein cadre + halo 6 étages + fluide 2D ; mélange de chaque récipient en 2D sur le processeur, puis texture | tel quel, par la toile prêtée. Tablette ce matin : 61 i/s au repos en 2000×1031 |
| `flamme/flamme.js` + `lb-fx-briques.js` | `FLAMME` | SON PROPRE contexte + une copie de toile en texture à chaque image | tel quel, chargé seulement quand un bec s'allume, UN bec à la fois |
| `lb-pont-fx.js`, `lb-scene.js`, `lb-gestes-*`, `lb-materiel-*`, `lb-profils.js`, `lb-decor-*`, `lb-interface.js`, `lb-coquille.js` | `LB` | photos détourées, DOM | NON repris. Recopier seulement les dosages d'image de `lb-pont-fx.js` (fonctions `description`, `pas`, `effet` : précipité borné, volume visible gonflé, éclat → thermite, serpent) |
| `cultures/cu-moisi-especes.js`, `cu-moisi-sim.js` | `CUM_ESPECES`, `CUM_SUPPORTS`, `CUM_SIM` | aucun, pur, à graine | tel quel ; 12 espèces, 8 supports. Coût mesuré (Node, ordinateur) : 21 jours en 256² = 4,4 s, pas moyen 8,6 ms, pire 38 ; en 128² = 1,7 s. Donc JAMAIS sur le fil de la page |
| `cu-glsl.js`, `cu-rendu.js` | `CU_GLSL`, `CUR_RENDU` | WebGL 2, 1 passe, 26 couches 512² ; `creer(toile, gl, N)` accepte notre `gl` | tel quel, UN exemplaire pour toutes les boîtes (`majSim` puis `dessiner`). Compile 708 ms et téléverse 759 ms sur la tablette : c'est le gel de 1,4 s. **Ne jamais appeler `detruire()` : il tue le contexte commun** |
| `cu-bacteries-sim.js` | `CUB_SIM` | pur ; 48 h en 21 ms (boîte vide, à remesurer pleine) | tel quel ; 8 bactéries, 4 géloses |
| `cu-bacteries-lumiere.js`, `cu-bacteries-rendu.js` | `CUB_LUM`, `CUB_RENDU` | un second contexte caché, recopié en 2D | tel quel, toile 512, redessinée seulement quand la boîte a changé (jamais à chaque image) |
| `cu-cellules-sim.js`, `cu-cellules-rendu.js` | `CUC_SIM`, `CUC_RENDU` | 2D avec relectures | la simulation sert à `mc-cultures.js` ; le rendu aux seules levures |
| `cu-*-station.js`, `cu-coquille.js`, `cu-echange.js`, `cu-fiches.js`, `cu.css` | `CU` | DOM | NON repris |
| `echantillon/echantillon.js`, `especes.js` | `ECHANTILLON`, `ESPECES_REF` | données | tel quel : c'est le format des prélèvements |
| `grenier/gr-forme.js` | `GR.forme`, `GR.modele`, `GR.solide`, `GR.matrice`, `GR.composer` | géométrie pure | tel quel : TOUT le mobilier et les machines se bâtissent avec |
| `grenier/gr-rendu.js` | `GR.rendu`, `GR.GLSL`, `GR.Lot`, `GR.fondre` | three.js, 3 cartes d'ombre, décor gardé quand la vue est immobile | tel quel, avec notre `GR.PIECE` posé AVANT lui (§ 3.1) |
| `fracas/fc-rendu-encre.js` | `FC.encre`, `FC.encrer`, `FC.geo`, `FC.maille` | matériaux three | tel quel, repaire seulement (§ 3.5) |
| `son/moteur-son.js`, `travailleur/travailleur.js`, `qualite/qualite.js`, `socle/*` | | | tel quel |

## 2. L'arrêt de la page au microscope droit
**Cause (très probable) : `mc-vivant.js`, `cyclose().dessiner`.** Le microscope droit s'ouvre sur l'élodée à l'objectif ×10. La fonction pose UN `ctx.filter = 'blur(…)'` puis remplit chaque chloroplaste séparément : chaque remplissage devient un calque flouté plein cadre. Et à ×10 le champ (2 mm) contient des dizaines de copies de la tuile (0,44 mm).
**Preuve** (`S/labo/P/cyclose.mjs`, avec les vraies valeurs d'arrivée : ×10, défaut de foyer 20 µm) : toile de 900 px (la tablette) = **47 986 remplissages floutés PAR IMAGE** ; toile de 703 px (son téléphone, parcours 10 du 23/12, étape réussie) = **0**, car le garde `if (s < 0.4) return` coupe à 0,4 px/µm et la tablette est à 0,45. Dans un navigateur : 47 986 sans flou = 126 ms ; 500 avec flou = 4,3 s, donc plusieurs MINUTES pour une image entière (ordre de grandeur, machine sans carte graphique). À ×40 il en reste 5 720 par image. Seule réserve : l'arrêt n'a pas été rejoué sur la tablette même.
Le nuanceur n'est pas en cause : le même droit s'est compilé en 675 ms sur le téléphone.
**Parade** (dans `pc-sujets.js`, sans toucher Microcosmes) : on recouvre `scene.vivants.dessiner` pour l'élodée. Un chloroplaste est peint UNE fois par palier de flou (8 paliers) dans une petite vignette, puis posé par `drawImage`, sans `ctx.filter` ; au-dessous de 1,5 px/µm on dessine la tuile entière dans une toile de 512 px et on la répète ; plafond de 1 500 poses par image. Même parade pour `dessinAgent` et `bacteries` : interdiction générale de `ctx.filter` dans une boucle. Contrôle obligatoire : compter les `fill` et `drawImage` floutés d'une image pour chaque sujet × objectif (`essais-optique.mjs`, dans Node), refus au-dessus de 1 500.

## 3. Architecture
### 3.1 La scène
`pc-piece.js` définit `GR.PIECE` (même format que `gr-piece.js` : `supports, solides, bornes, soleil, lucarne, plafond, dans, support, libre`), puis `gr-rendu.js` s'en sert sans le savoir. `V = GR.rendu(toile, MONDE, { trains: {} }, { qualite })`, avec `MONDE = { objets: {}, trains: {}, reglages: { heure: 10 } }`.
- Fixe : `V.lot(nom, { visible: (oeil) => … }).mettre(cle, { solide, m, couleurs })`. Mobile : `V.poserObjet`, puis `V.bouger(id, partie, { rx, ry, rz, x, y, z })`. Les deux donnent trait, ombre et cel shading sans rien écrire.
- `GR.PIECE.bornes` se MUTE (jamais remplacé) quand on passe au couloir, à la cuisine ou au repaire : la caméra s'y tient ; puis `V.ombresSales = true`.
- Ombre fine : la carte de table du Grenier couvre x −124…124, y 62…112, z −69…69. **L'îlot est placé exactement dessous.** Ailleurs, l'ombre est plus grossière.
- Lampes : 5 au plus dans le nuanceur, `V.lampes` (celles du Grenier) est vidé puis rempli par nous. Une réaction lumineuse prend une lampe.
- Tons : le blanc sature vite (vu sur le banc). Blancs peints entre `#cfcabb` et `#ddd8cb`, et `pc-rendu.js` réécrit `V.U.uTonJour/uTonOmbre/uTonSoleil/uFond` après chaque `V.regler` (jour plus neutre, ombre bleutée : le grenier est chaud, le labo est clair).
- « Plus posé » : trait `V.U.uTrait` plus fin (1,25 au lieu de 1,6) ; pas d'objet qui rebondit ni se tortille ; `f.lisse(true)` et 28 côtés au moins sur tout ce qui est tourné (à 20 côtés non lissés, on voit les pans sur le banc).

### 3.2 La toile prêtée : un seul contexte
`PC.prise.creer({ l, h, cssL, cssH }) → t` : un faux canevas (`width, height, clientWidth, style, getContext, addEventListener`) dont `getContext` rend LE contexte de three, et une cible `t.texture`. `t.avec(fn)` règle l'état GL (VAO nul, profondeur, mélange, découpe, `pixelStorei`), remplace pendant `fn` l'écran par la cible (`bindFramebuffer(null)` et le `viewport` qui le suit), puis `renderer.resetState()`. Le code du banc est à reprendre.
- `t.avec(fn, { programme })` : pendant `fn`, `createProgram` rend un programme DÉJÀ compilé sans bloquer (`KHR_parallel_shader_compile`), et `shaderSource/compileShader/attachShader/linkProgram` ne font rien. C'est ce qui supprime les gels de compilation sans modifier `MCOPT` ni `CUR_RENDU`. Prouvé sur le banc avec `MCOPT` : 7 appels évités, image identique au point près à celle qu'il compile lui-même ; reste à le voir gagner du temps sur la tablette.
- Règle : tout passage par `t.avec`. Jamais de `gl` brut ailleurs. Jamais `WEBGL_lose_context`.
- Perte de contexte : `PC.bus` émet `contexte:rendu` et chaque fabricant refait ses textures.
**Ce que coûterait un contexte par moteur** (à éviter) : une copie `texImage2D(canvas)` par moteur et par image, soit pour la nappe des réactions 2 à 2,4 millions de points ; la mémoire de chaque contexte ; aucune profondeur commune, donc plus de verre devant et derrière. Restent à part, faute de pouvoir faire autrement : `FLAMME` (bec allumé) et `CUB_LUM` (à la demande). Total : 3 contextes au pire, 1 d'ordinaire.

### 3.3 La nappe des réactions (liquides, mousses, flammes, fumées)
Un seul moteur `LBFX`, dessiné dans une cible à fond transparent, collée sur un plan VERTICAL du monde à la profondeur de la rangée active (`z = PC.nappe.z`). Les coordonnées de LBFX sont celles de ce rectangle (`PC.nappe.versNappe(x, y)`, `versMonde`), pas celles de l'écran : la caméra peut bouger, tout reste collé aux verres.
- `PC.nappe.cadrer({ x0, y0, l, h, z })` : 100 × 62 cm à l'ouverture, 140 × 88 au plan large, 60 × 37 de près. On ne recadre que si rien ne vole ; sinon on attend 0,6 s au plus.
- **Ordre d'une image** : 1. sujets modifiés (une image d'optique OU de moisissure par image) ; 2. LBFX `etape` + `dessiner` s'il est actif ; 3. `V.dessiner(dt)` ; 4. dos des verres ; 5. la nappe (alpha prémultiplié, profondeur testée) ; 6. face des verres : trait, liseré, reflet de la verrière ; 7. étiquettes et objet tenu.
- Le verre est à nous : profil tourné (`[[rayon, y]…]`), 48 côtés, nuanceur propre (bord sombre, reflet franc, presque rien au milieu). **Le même profil** donne la paroi 3D et le `profil` de LBFX (rangées `{ y, xg, xd }` du haut vers le bas, retrait de 1,5 mm) : le liquide touche le verre par construction.
- Objet tenu et incliné : `majRecipient(id, { x, y, angle })` à chaque image ; `infos(id).debitVersable` et `verser(a, b, q)` font le filet. Tout récipient tenu reste dans le plan de la nappe.
- La lueur d'une réaction (flamme, luminol, éclair) allume une lampe de `V.lampes` : c'est ainsi que le monde dessiné reçoit la lumière du monde réel.

### 3.4 Les appareils d'optique
`pc-facade.js` fournit AVANT `mc-droit.js` et les autres : `MC` (`enregistrer`, `appareils`), `MCSON` (renvoie vers `PC.son`) et `MCP` (`molette, levier, revolver, touches, interrupteur, joystick, cadran, voyant, ecran, h`). Chaque fabrique rend `{ el, regler, valeur }`, avec `el` = un `div` jamais inséré (ces fichiers écrivent dans `el.style` et appellent `el.closest('.bloc')`), et enregistre une **Commande** (§ 4.4). Le modèle 3D tourne la commande ; `reglages()` donne l'image.
- Image : `PC.optique.creer(idAppareil)` ; cible 900² (720² en qualité basse), redessinée seulement si un réglage, le sujet ou un vivant change. Le calque 2D des vivants et de la réticule est une toile de même taille, posée par-dessus dans la même passe.
- **Où l'image apparaît** : (a) côte à côte : un disque (oculaire) ou un écran bombé, plan 3D de la scène à droite de la machine, tourné vers la caméra ; (b) sur l'écran propre du MEB, du MET (hublot vert) et de l'inversé ; (c) en plein écran après la plongée.
- **Plongée** `PC.plongee.entrer(idAppareil)` : 0,9 s ; la caméra vise l'oculaire (`dist` 60 → 3, champ 34 → 20), l'image s'ouvre en cercle depuis l'oculaire et le décor pâlit ; à la fin `V.dessiner` n'est plus appelé, seule l'optique tourne. Deux molettes de la machine restent, en 3D, à gauche et à droite (petite scène à part, même matière). Sortie par Retour ou en touchant le bord. Rien ne se compile ni ne se charge pendant le mouvement.
- **MEB et MET prêts à l'arrivée** : après `surScene`, la façade met `S.vide = 1`, `S.ht = true`, foyer et stigmateur sur leurs valeurs justes, image nette. Changer d'échantillon casse le vide pour de vrai (sas, pompe, 4 s) et le bouton à toucher s'allume. Jamais d'écran « PAS DE VIDE » à l'arrivée.

### 3.5 Le repaire (BD de Fracas)
Seconde scène three, même contexte et même toile, matériaux `FC.encre` posés par `FC.encrer(groupe)`, en MÈTRES (caméra du labo divisée par 100). On ne dessine jamais les deux scènes ensemble : l'étagère pivote sur une fente noire d'où sortent éclairs et fumée, la caméra passe dans le noir, on bascule. `FC.preparerEncre()` d'avance (trame et bruit calculés : par tranche, pendant la préparation). Les traits intérieurs de Fracas viennent de son tirage (`fc-rendu.js`), qui crée son propre contexte : NON repris ; on garde hachures et contour épais, et on peint les traits intérieurs dans les formes. La nappe des réactions y marche pareil.

### 3.6 Le verre : transparent partout, repaire compris
Jamais de verre laiteux ni opaque. Un seul nuanceur, `PC.verre.matiere({ trait, teinte })`, sur le profil tourné (48 côtés, normales lisses).
- **Milieu** : presque rien, 4 à 8 % de blanc bleuté (ambre : 35 % de brun transparent). **Bord** : le trait fin, calculé dans le nuanceur par `1 − |N·V|` et `fwidth` (largeur constante à l'écran, 1,3 point ; 3 points au repaire), doublé à l'intérieur d'un liseré clair : c'est l'épaisseur du verre. Lèvre, pied et graduations (traits sans chiffre) : anneaux fins ajoutés à la forme. **Reflet dessiné** : la verrière et ses carreaux, en aplat blanc franc, sur l'épaule gauche ; un trait de lumière vertical à droite. Aucune réfraction par copie d'écran (il faudrait relire l'image : trop cher et interdit par le décor gardé).
- **Le réel au travers** : dos du verre, contenu réaliste, face du verre, dans cet ordre, mélange alpha ordinaire, le verre teste la profondeur et ne l'écrit pas.
- **Plusieurs verres l'un derrière l'autre** : trois rangs, du fond vers l'œil. Rang arrière (gradin, étagères) : contenu au repos, `PC.verre.repos(profil, niveau, contenu)` = volume tourné coupé au niveau, couleur par absorption selon l'épaisseur traversée (`LBFX._absorbance`, la même formule que la nappe), ménisque clair ; très peu cher. Rang de travail : la nappe, entre dos et faces. Rang avant : l'objet tenu ; son contenu est dans la nappe, il passe donc après les verres du rang de travail (`ordre` = le dernier). Dans un rang, tri par distance. Un flacon du gradin devient récipient de la nappe quand on le prend : mêmes couleurs, aucun saut.
- **Pied sur la table** : un disque d'ombre très pâle et une tache claire teintée par le liquide, un seul quadrilatère par verre. Pas d'ombre pleine : les verres ne sont pas dans la carte d'ombre.
- **Coût tablette (calculé, NON mesuré)** : deux passages de remplissage d'un nuanceur court sur la surface des verres. De près, un verre couvre 20 % de l'écran : 0,4 plein écran ; au large, 14 verres : 0,5. Plafond : 1,5 plein écran au total, 14 verres et 24 appels par image (un `InstancedMesh` par modèle et par passe). La dépense vraie reste la nappe. Si la mesure dépasse : le dos des verres du rang arrière saute en premier, jamais la transparence.

## 4. Formats d'échange
### 4.1 Identifiants stables (la place des fiches futures)
`exp:<id>` (expériences, ids de `LB_EXPERIENCES` quand elles existent), `app:<id>`, `suj:<espece>` (clés d'`ESPECES_REF`, de `CUM_ESPECES`, de `CUB_SIM.ESP`), `obj:<id>`, `gag:<id>`. Liste unique dans `pc-ids.js`, jamais renommée. `PC.bus` émet `vu { id }` à la première rencontre : rien d'autre n'est prévu.
### 4.2 Objet
`{ id, modele, genre: 'recipient'|'flacon'|'outil'|'lame'|'boite'|'appareil'|'decor', lieu: 'ilot'|'optique'|'etuve'|'cuisine'|'repaire', x, y, z, ry, incline, tenu: false, poids, etat: {}, contenu: null|Contenu, sujet: null|Echantillon }`
`PC.objets.poser(o)`, `.oter(id)`, `.trouver(id)`, `.deplacer(id, { x, y, z, incline })`, `.proches(id, rayon)`. `modele` est un `GR.modele` (parties mobiles : `parties`) ou un verre de `PC.verres`.
### 4.3 Récipient et Contenu
Verre : `PC.verres[modele] = { profil: [[r, y]…], capacite_mL, bec: 1|0, forme (vocabulaire LBFX), matiere: 'clair'|'ambre', bouchon }`.
Contenu = format de `LBCHIMIE` sans changement : `{ liquides: [{ id, volume }], solides: [{ id, masse }], gaz, T, pression, marques }` ; passe par `LBCHIMIE.ajouter`, `.pas` (toutes les 0,1 s), `.contenuFX`.
Réaction en cours : `{ id: 'r12', exp, cible, regles: [ids], t, effets: [poignées LBFX], lueur: { x, y, couleur, force }, phase: 'attente'|'active'|'finie' }`. `PC.reactions.ajouter(idObjet, idReactif, dose, ctx)`, `.lancer('exp:…', cible)`, `.enCours()`, `.arreter(id)`.
Sécurité : une expérience dangereuse n'accepte que des gestes entiers (« verser ») ; aucun chiffre ne sort de l'interface.
### 4.4 Commande d'appareil
`{ id, app, genre, piece, axe: 'x'|'y'|'z', min, max, parTour, cran, boucle, valeur(), regler(v, muet), prise: rayon de saisie en cm }`. `piece` = partie 3D. `PC.commandes.prendre(cmd, px, py)`, `.tourner(dx, dy)`, `.lacher()`. Molette : glisser le long du bord ou en cercle. Prise de 44 px à l'écran au moins, même si la pièce est plus petite.
### 4.5 Échantillon
Format `ECHANTILLON` v1 sans changement. Prélever : `PC.prelever(idObjet, u, v) → Echantillon` (coton ou pointe), l'objet `lame` ou `plot` le porte, posé sur la platine il devient le sujet. Une moisissure n'a pas encore d'image au microscope : voir PAPIER (sujets).
### 4.6 Station
`PC.station(id, { vues: { nom: vue }, entrer(depuis), quitter(), pas(dt), image(), toucher(objet, pt), charger() → étapes })`, ids : `paillasse, microscopes, etuve, cuisine, repaire`. Adresses : `#paillasse` (défaut), `#microscopes[=<échantillon>]`, `#etuve`, `#cuisine`, `#repaire`.
### 4.7 Gestes
`PC.gestes.inscrire(genre, { choix(o) → [{ id, icone, faire }], accepte(tenu, cible) → null|{ id, faire, contact: true|false } })`.
Toucher bref (< 250 ms, < 10 px) : s'il n'y a qu'une action, elle se fait ; sinon 2 à 4 pastilles dessinées de 56 px s'ouvrent autour de l'objet. Appui de 250 ms ou déplacement : l'objet est pris, suit le doigt dans le plan de la rangée, 6 cm AU-DESSUS du doigt. Tout objet dont `accepte` répond s'éclaire (`V.surligner` étendu à plusieurs). Près d'un col, le flacon s'incline seul et verse tant qu'on tient ; on relâche, il se redresse et retourne à sa place. Glisser dans le vide tourne la vue ; deux doigts zooment. Même règles à la souris.
### 4.8 Événements (`PC.bus.dire(nom, d)`, `.ecouter(nom, fn)`)
`lieu { de, vers }`, `pris`, `pose`, `verse { de, vers, reactif }`, `goutte`, `reaction { exp, cible, phase }`, `lueur`, `deborde { id, volume }`, `secousse { force }`, `commande { app, id, valeur }`, `image { app }`, `plongee { app, sens }`, `etuve { porte|T|eau|vitesse }`, `preleve`, `desastre { ingredients, effet }`, `vu { id }`, `son { nom, force, x }`, `contexte:rendu`.

## 5. Fichiers et auteurs (un seul auteur par fichier)
| Rôle | Fichiers | Vague |
|---|---|---|
| **A socle et rendu** | `pc-base.js` (bus, ids, objets, état), `pc-ids.js`, `pc-piece.js` (la pièce, § 6), `pc-prise.js`, `pc-rendu.js` (tons, caméra, ordre d'une image, repaire), `index.html`, `construire.mjs` | 1 |
| **B optique** | `pc-facade.js`, `pc-sujets.js` (chargement, parade § 2), `pc-optique.js`, `pc-plongee.js`, `pc-mac-optique.js` (les cinq appareils 3D), `essais-optique.mjs` | 1 (droit seul), 2 |
| **C réactions** | `pc-verres.js`, `pc-nappe.js`, `pc-reactions.js`, `pc-ouverture.js`, `pc-experiences.js`, `essais-reactions.mjs` | 1 (ouverture), 2 |
| **D lieu** | `pc-decor-labo.js`, `pc-decor-cuisine.js`, `pc-mac-paillasse.js` (bec, balance, agitateur, hotte, centrifugeuse, évier), `pc-traces.js` | 2 |
| **E étuve** | `pc-mac-etuve.js`, `pc-etuve.js`, `pc-cultures.js` (travailleur), `cuire-etuve.mjs` → `pc-etuve-cuite.js` | 2 |
| **F savant fou** | `pc-fou-decor.js`, `pc-fou-machines.js`, `pc-fou-melangeur.js`, `pc-fou-experiences.js` | 2 |
| **G main et son** | `pc-gestes.js`, `pc-commandes.js`, `pc-sons.js`, `pc-coquille.js` (retour, son, plein écran, rien d'autre) | 2 |
En vague 1 il n'y a que deux agents : l'un prend A + B, l'autre C (avec `pc-prise.js` écrit en premier, en 15 minutes, par A).
Globales réservées : `PC` (la nôtre), `GR`, `FC`, `MC`, `MCP`, `MCSON` (façades par B), et celles du § 1. Aucun autre nom global.
**Ordre de chargement** : three ; qualite, socle, son, travailleur ; `gr-forme` ; `pc-base`, `pc-ids`, `pc-piece` ; `gr-rendu` ; `fc-rendu-encre` ; echantillon, especes ; `pc-facade` ; `mc-glsl, mc-optique, mc-images, mc-vivant, cu-cellules-sim, cu-cellules-rendu, mc-cultures, mc-scenes, mc-droit, mc-inverse, mc-stereo, mc-meb, mc-met` ; `gl`, `lb-chimie-*`, `lb-experiences`, `lb-fx-*` ; `cu-moisi-especes, cu-moisi-sim, cu-glsl, cu-rendu, cu-bacteries-*` (sans la station) ; `pc-prise`, `pc-rendu` ; les autres `pc-*` ; `pc-coquille`.
**Cultures.** Travailleur : la source de `cu-moisi-especes.js` + `cu-moisi-sim.js` est mise en chaîne par `construire.mjs` (comme `mc-glsl.js`). `cuire-etuve.mjs` fait vieillir les boîtes dans Node et enregistre `S.instantane()` compressé (gzip + base64, `DecompressionStream`) : l'étuve est vivante à la première image, puis le travailleur `restaurer` et continue. Grille 256² pour la boîte regardée, 128² ou cadence réduite pour les autres (E mesure).

**Budget (tablette, 40 i/s au moins partout, 30 jamais franchis)** : vue immobile : décor gardé, 60 appels ; vue qui bouge : 180 000 triangles, 160 appels ; tous les lots : 400 000 triangles ; une machine d'optique 6 000 à 14 000, un verre 3 000, étuve 9 000 ; processeur 8 ms par image ; textures 180 Mo ; une seule cible 16 bits plein cadre (la nappe, qualité `moyenne`, libérée dans les autres lieux) ; aucune tâche de plus de 50 ms après la préparation. Qualité par `QUALITE`, trois niveaux. Rendu de la nappe à l'arrêt : si aucun récipient n'est actif depuis 2 s, elle n'est plus redessinée.

## 6. La pièce (plan coté, cm)
Labo : x −400…400, z −280…300, plafond 300. `GR.PIECE.bornes = { x0: −400, x1: 400, z0: −280, z1: 300, bas: 100, haut: 300, xPlat: 266, pente: 1.4925 }` ; `plafond(x)` : 300, et `100 + (x + 400) × 1.4925` quand x < −266 (mur droit vertical).
**Verrière** dans la pente de GAUCHE (c'est ce que sait éclairer le nuanceur du Grenier) : `lucarne = { z0: −230, z1: 230, y0: 104, y1: 288, carreaux: [8, 3] }`. Soleil `normaliser(−.80, .50, .20)` : à 10 h, la tache des carreaux couvre les deux tiers gauches de l'îlot. Mur de devant (z 300) invisible quand l'œil est derrière lui.

```
 z −620 ┌───────────── REPAIRE (x 110…430, plafond 260) ─┐
 z −290 └──────────────────────────┤fente├───────────────┘
 z −280 ┌ MEB ───── MET ─ tableau ─ ÉTUVE ─ ÉTAGÈRE ─ hotte ┐
        │ −330…−180  −150…−70  −55…5   20…120  170…290  305…400│
 verrière                                                  porte│→ COULOIR z −40…60 → CUISINE
        │ TABLE OPTIQUE        ┌── ÎLOT ──┐                     │   x 400…620            x 620…960
        │ x −398…−328          │−120…120  │        porte-manteau│                        z −190…190
        │ z −170…190, y 82     │z −42…42  │            z 110    │
 z 300  └───────────────────────────  œil  ────────────────────┘
```
| Élément | Place | Notes |
|---|---|---|
| Îlot | x −120…120, z −42…42, dessus y 92 | faïence blanche à carreaux, chant de bois, tiroirs et portes de bois dessous ; évier x 88…116 ; robinet à gaz. Rangée de travail z = 0 (la nappe) ; deux gradins de flacons z −35, hauts de 12, aux bouts seulement (x −117…−67 et 44…84) : le milieu reste ouvert, sinon ils cachent la pièce ; devant (z 20…42) rien de plus haut que 6 cm |
| Table optique | x −398…−328, z −170…190, y 82 | chêne ; loupe z 140, droit z 60, inversé z −30, porte-lames z −100 |
| MEB | x −330…−180, z −280…−200 | console et colonne, haut de 165, écran à y 118 |
| MET | x −150…−70, z −280…−205 | colonne de 225, hublot à y 105 |
| Tableau d'ardoise | x −55…5, y 110…190, z −279 | mots et schémas griffonnés (dessins) |
| Étuve | x 20…120, z −280…−208, haut 185 | porte vitrée intérieure, porte pleine ; trois clayettes y 60, 100, 140 |
| Étagère pivotante | x 170…290, z −280…−248, haut 235 | pivot en x 170, ouverture 105° en 1,6 s ; bocaux, livres, crâne de plâtre ; le levier est un livre |
| Hotte | x 305…400, z −280…−200 | vitre coulissante, y 90…220 |
| Couloir | x 400…620, z −40…60, haut 215 | patères, affiches, lumière chaude au bout |
| Cuisine | x 620…960, z −190…190, haut 250 | plan de travail contre le mur z −190, y 90 ; fenêtre fausse peinte à droite ; table au centre |
| Repaire | x 110…430, z −620…−290 | établi x 150…390, z −470…−400, y 88 ; rangée de travail z −430 |
| Plantes | fougères pendues à y 200 (z −120, 90), pots au bout de la table optique, lierre au montant | la seule chose qui bouge toute seule : `souple` |

**Vues** (`V.camera.viser` : cible x, y, z ; dist ; az ; el ; champ)
| Vue | cible | dist | az | el | champ |
|---|---|---|---|---|---|
| `ouverture` | −4, 114, 0 | 104 | .34 | .17 | 44 (verrière à gauche, étuve à droite, la pièce entre les deux) |
| `paillasse` | 0, 112, 0 | 136 | 0 | .16 | 38 |
| `pres` | l'objet, y + 10 | 62 | 0 | .12 | 34 |
| `piece` | −20, 112, −60 | 470 | .10 | .15 | 46 |
| `optique` (droit) | −352, 100, 44 | 80 | 1.30 | .16 | 38 (la machine au tiers gauche, devant le ciel ; l'image au tiers droit) |
| `meb`, `met` | −250, 104, −240 ; −110, 112, −240 | 265 | .06 | .08 | 38 |
| `etuve`, puis `clayette` | 70, 96, −208 ; 70, y clayette + 4, −245 | 158 ; 74 | 0 ; .1 | .04 ; .38 | 54 ; 36 (l'œil reste DERRIÈRE l'îlot, z < −46 ; non vérifié en image) |
| `etagere` | 228, 118, −262 | 330 | −.14 | .05 | 40 |
| `cuisine` | 780, 104, −150 | 210 | .22 | .16 | 40 |
| `repaire` | 270, 118, −430 | 250 | 0 | .10 | 42 |
Le couloir se passe en travelling (1,8 s) ; la cuisine et le repaire sont des lots invisibles ailleurs.
Six de ces vues ont été vérifiées en volumes simples dans le vrai rendu (`S/labo/P/piece.html`, `planche.jpg`) : 53 000 triangles, 6 appels à vide.
**Lumière** : heure 10 par défaut, fixe (pas de réglage). Tons essayés et bons pour un labo clair : `uTonJour` 1.03, 1.02, .99 ; `uTonOmbre` .90, .92, .95 ; `uTonSoleil` 1.12, 1.08, .98 ; `uFond` .62, .66, .68 ; avec ceux du Grenier, tout est gris. Deux défauts vus, à traiter par A : un coin clair en haut du mur droit (hors de la carte d'ombre = éclairé) et un fil de lumière oblique sur le mur du fond (bord de la vitre projetée). Le motif `carreaux` est un tissu écossais, pas un carrelage : tracer les joints de faïence en géométrie, ou parquet. Lampes : lampe d'architecte de l'îlot, fond de l'étuve (ambre), couloir (chaud), écran du MEB, une libre pour la réaction. Repaire : une ampoule nue verte, les éclairs, la braise.

## 7. Machines à modeler (nom de partie mobile → commande → effet)
**Droit** (laiton et fonte noire, 34 cm) : `revolver` → 4 objectifs ; `macro`, `micro` → hauteur de platine (la `platine` monte de 0 à 2 cm) ; `platineX`, `platineY` → déplacement ; `condenseur` ; `ouverture`, `champ` (leviers d'iris) ; `tourelle` → clair, phase 1 à 3, fond noir, oblique ; `lampe` ; `filtreJour` ; `huile` (flacon compte-gouttes à côté) ; `polariseur` + `analyseur`. La façade lit l'ordre de création de `mc-droit.js`.
**Loupe binoculaire** (émail vert et laiton, 38 cm) : `zoom` (bague), `foyer` (deux molettes jumelles), `eclairage` (3 positions), `bras` de lampe orientable → direction de lumière, `intensite`. « Pencher la tête » = glisser la tête de l'appareil.
**Inversé** (moderne, blanc et gris, 45 cm) : `revolver` sous la platine, `foyer` + `fin`, `manche` (platine motorisée), `contraste` (4 positions), `anneau`, `cubes` (barillet), `obturateur`, `intensite`, `chauffe` (capot transparent), `cadran` 37 °, `film` (4 vitesses), écran plat à côté.
**MEB** (console crème, 1970) : `pompe`, `tension`, `kv`, `detecteur`, `couleurs`, `balayage`, `grandissement` (grosse molette bakélite), `foyer`, `foyerFin`, `stigX`, `stigY`, `lumiere`, `contraste`, `inclinaison` (levier), `rotation`, `manche` ; `porteSas` qui s'ouvre pour le plot ; aiguille du vide ; écran.
**MET** (colonne gris vert) : `pompe`, `tension`, `kv`, `grandissement`, `faisceau`, `foyer`, `contraste`, `diaphragme` (3 crans), `hublot`/caméra, `boule`, voyant « trop de faisceau », `canne` porte-grille qu'on enfonce.
**Étuve** : `portePleine`, `porteVitree`, `thermostat` (4 à 45 °), `humidite` (sec, humide : les deux états de `CUM_SIM`), `horloge` (vitesse du temps, aiguilles qui filent), `lampeUV` non ; clayettes qui coulissent, buée sur la vitre selon l'humidité, thermomètre.
**Paillasse** : bec (`virole` d'air, `gaz`), agitateur (`vitesse`, barreau), balance (`plateau`, aiguille sans chiffre), centrifugeuse à main (`manivelle`), support et pince (`noix`), ampoule à décanter (`robinet`), électrolyse (`pile`), lampe de Wood, bouilloire de la cuisine. **Repaire** : voir PAPIER.

## 8. Les deux preuves (vague 1, rien d'autre avant leur validation)
**(a) Le microscope et la plongée.** Droit complet sur la table optique, sous la verrière, élodée posée. Réussi si : 1. la machine se lit d'un coup d'œil, en capture, à côté d'une photo du même genre d'appareil, sans pan visible ni trait en escalier ; 2. chaque commande du § 7 bouge en 3D ET change l'image, essai automatique sur les 15 ; 3. plongée puis retour, 20 fois de suite, sans image noire ni blanche, l'image de fin identique à `MCOPT` seul (écart moyen < 1/255 hors bruit) ; 4. aucun sujet × objectif au-dessus de 1 500 poses par image, aucune tâche > 50 ms pendant la plongée ; 5. sur la tablette : 40 i/s en côte à côte, page autonome avec bouton « Mesurer ».
**(b) L'ouverture.** Flacon penché, goutte pendue, ballon devant, la pièce derrière (les volumes du § 6 suffisent, en aplats). Réussi si : 1. à la première image, on comprend qu'il manque une goutte sans un mot ; 2. un toucher n'importe où sur le flacon, la goutte ou le ballon la fait tomber, la réaction part à l'impact (± 50 ms) ; 3. le liquide touche le verre partout (aucun jour, aucun débord > 1 px à trois zooms) ; 4. **verre transparent** : trois verres pleins l'un derrière l'autre, on lit les trois liquides et la pièce derrière ; l'étagère vue à travers un ballon vide reste reconnaissable ; trait et reflet présents sur fond clair comme sur fond sombre ; côte à côte avec le laboratoire actuel, la réaction est la même ; 5. caméra qui tourne de ± 0,25 rad : rien ne glisse ; 6. rejouable sans recharger ; 7. tablette : 40 i/s pendant la réaction, préparation annoncée par `VOYAGES_PREPARE`, moins de 4 s.

## Ajouts (court, avec l'heure)
