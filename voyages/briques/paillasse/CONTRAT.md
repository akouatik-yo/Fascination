# Paillasse & Compagnie — contrat entre les fichiers (25/12, 1re livraison)
Globale unique `PC`, préfixe `pc-`, scripts classiques, hors ligne, `construire.mjs` → `paillasse-autonome.html`. Unités : **centimètres, secondes, radians** ; y vers le haut, x à droite, z vers le spectateur ; origine au sol, au centre de l'îlot. Les choix du commanditaire priment.
**Hors périmètre** : textes, fiches, explications, tutoriels, menus. On pose seulement des identifiants stables (§ 4.1).

**Prouvé sur banc** (`S/labo/P/banc.html`, `banc.cjs`, image `b2.png` ; navigateur sans carte graphique, donc AUCUNE valeur de fluidité pour la tablette) : dans UN seul contexte WebGL, sans erreur GL, `gr-rendu.js` chargé tel quel avec notre pièce à la place du grenier, l'optique de Microcosmes dessinée dans une texture de la scène, la pluie d'or du Laboratoire dans un ballon de verre tourné en 3D (`b2.png`), l'encre de Fracas (`b3.png`), et la pièce entière du § 6 avec ses murs peints (`plan.html`, **`plan1.jpg`** : huit vues à comparer aux images de conception ; `verres.jpg` : verres superposés).

## 0. Images
Les demandes sont dans `S/labo/DEMANDE-IMAGES.md`, les images reçues dans `S/labo/images/` (elles FONT FOI) et `paillasse/images/*.webp` (prêtes à poser). **Un manque, à demander : douze photographies RÉALISTES au microscope** (surtout pas dessinées), sans lesquelles un prélèvement de l'étuve ne va qu'à la loupe. Trois planches 2 × 2 bord à bord, cases d'au moins 1 000 px, sans texte ni échelle : `micro-a` (champ clair, bleu au lactophénol) Penicillium et ses pinceaux de spores, tête ronde d'Aspergillus, boules noires de Rhizopus au bout des tiges, grappes de Botrytis ; `micro-b` Cladosporium brun en chaînettes, spores en croissant de Fusarium, bacilles violets en chaînes, coques violettes en grappes ; `micro-c` (balayage, gris) Penicillium, Rhizopus, Aspergillus, levures bourgeonnantes. Champs réels dans PAPIER § 4 ; exactitude à relire une par une. Planches détourées : rectangles dans `images/planches.json`, répartition au § 6.5 ; tout embarqué par `images-en-js.mjs`. Attendus après 17 h : ardoise, objets de cuisine, écran d'attente.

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
- **Pas d'ombre du toit** : la carte d'ombre s'arrête à y 250 ; toit et charpente n'assombrissent rien, seule la projection de la vitre fait la tache de soleil. C'est voulu, le labo est clair.
- Lampes : 5 au plus dans le nuanceur, `V.lampes` (celles du Grenier) est vidé puis rempli par nous. Une réaction lumineuse prend une lampe.
- Tons : le blanc sature vite (vu sur le banc). Blanc de faïence `#dedbd0` au plus clair, et `pc-rendu.js` réécrit `V.U.uTonJour/uTonOmbre/uTonSoleil/uFond` après chaque `V.regler` (jour plus neutre, ombre bleutée : le grenier est chaud, le labo est clair).
- « Plus posé » : trait `V.U.uTrait` plus fin (1,25 au lieu de 1,6) ; pas d'objet qui rebondit ni se tortille ; `f.lisse(true)` et 28 côtés au moins sur tout ce qui est tourné (à 20 côtés non lissés, on voit les pans sur le banc).

### 3.2 La toile prêtée : un seul contexte
`PC.prise.creer({ l, h, cssL, cssH }) → t` : un faux canevas (`width, height, clientWidth, style, getContext, addEventListener`) dont `getContext` rend LE contexte de three, et une cible `t.texture`. `t.avec(fn)` règle l'état GL (VAO nul, profondeur, mélange, découpe, `pixelStorei`), remplace pendant `fn` l'écran par la cible (`bindFramebuffer(null)` et le `viewport` qui le suit), puis `renderer.resetState()`. Le code du banc est à reprendre.
- `t.avec(fn, { programme })` : pendant `fn`, `createProgram` rend un programme DÉJÀ compilé sans bloquer (`KHR_parallel_shader_compile`), et `shaderSource/compileShader/attachShader/linkProgram` ne font rien. C'est ce qui supprime les gels de compilation sans modifier `MCOPT` ni `CUR_RENDU`. Prouvé sur le banc avec `MCOPT` : 7 appels évités, image identique au point près à celle qu'il compile lui-même ; reste à le voir gagner du temps sur la tablette.
- Règle : tout passage par `t.avec`. Jamais de `gl` brut ailleurs. Jamais `WEBGL_lose_context`.
- Perte de contexte : `PC.bus` émet `contexte:rendu` et chaque fabricant refait ses textures.
**Ce que coûterait un contexte par moteur** (à éviter) : une copie `texImage2D(canvas)` par moteur et par image, soit pour la nappe des réactions 2 à 2,4 millions de points ; la mémoire de chaque contexte ; aucune profondeur commune, donc plus de verre devant et derrière. Restent à part, faute de pouvoir faire autrement : `FLAMME` (bec allumé) et `CUB_LUM` (à la demande). Total : 3 contextes au pire, 1 d'ordinaire.

### 3.3 La nappe des réactions (liquides, mousses, flammes, fumées)
Un seul moteur `LBFX`, dessiné dans une cible à fond transparent, collée sur un plan VERTICAL du monde qui passe par le récipient actif. Les coordonnées de LBFX sont celles de ce rectangle (`PC.nappe.versNappe(x, y, z)`, `versMonde`), pas celles de l'écran.
- **Ce plan tourne avec la caméra** (autour de la verticale, toujours face à l'œil) et chaque récipient est reprojeté à chaque image par `majRecipient`. Essayé avec un plan fixe : à ± 0,35 rad, le liquide se resserre de 6 % et laisse un jour contre le verre (`S/labo/P/nappe.jpg`). Face à l'œil, un verre tourné garde la même silhouette, donc le liquide aussi. Pendant une réaction, la caméra ne dépasse pas ± 0,35 rad ; hausse entre 0 et 0,25 rad.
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
| **Plan** (données) | `pc-plan.js` : catalogue, poses, vues, enveloppe, ébauches, calage des peintures ; chacun y change la pose de SES objets, une ligne à la fois | fait |
| **A socle et rendu** | `pc-base.js` (bus, ids, objets, état), `pc-ids.js`, `pc-piece.js` (la pièce, § 6), `pc-prise.js`, `pc-rendu.js` (tons, caméra, ordre d'une image, repaire), `index.html`, `construire.mjs` | 1 |
| **B optique** | `pc-facade.js`, `pc-sujets.js` (chargement, parade § 2), `pc-optique.js`, `pc-plongee.js`, `pc-mac-optique.js` (les cinq appareils 3D), `essais-optique.mjs` | 1 (droit seul), 2 |
| **C réactions** | `pc-verres.js`, `pc-nappe.js`, `pc-reactions.js`, `pc-ouverture.js`, `pc-experiences.js`, `essais-reactions.mjs` | 1 (ouverture), 2 |
| **D1 bois et murs** | `pc-decor-bois.js` (enveloppe, charpente, verrière, galerie, bibliothèque, porte, table et leurs objets), `pc-murs.js` (murs peints, toile du dehors) | 2 |
| **D2 objets et plantes** | `pc-decor-objets.js` (îlot, sol, plafond, plantes, petits objets de paillasse), `pc-mac-paillasse.js` (hotte, bec, balance, agitateur), `pc-traces.js`, `pc-decor-cuisine.js` | 2 |
| **E étuve** | `pc-mac-etuve.js`, `pc-etuve.js`, `pc-cultures.js` (travailleur), `cuire-etuve.mjs` → `pc-etuve-cuite.js` | 2 |
| **F savant fou** | `pc-fou-decor.js`, `pc-fou-machines.js`, `pc-fou-melangeur.js`, `pc-fou-experiences.js` | 2 |
| **G main et son** | `pc-gestes.js`, `pc-commandes.js`, `pc-sons.js`, `pc-coquille.js` (retour, son, plein écran, rien d'autre) | 2 |
En vague 1 il n'y a que deux agents : l'un prend A + B, l'autre C (avec `pc-prise.js` écrit en premier, en 15 minutes, par A).
Globales réservées : `PC` (la nôtre), `GR`, `FC`, `MC`, `MCP`, `MCSON` (façades par B), et celles du § 1. Aucun autre nom global.
**Ordre de chargement** : three ; qualite, socle, son, travailleur ; `gr-forme` ; `pc-base`, `pc-ids`, `pc-piece` ; `gr-rendu` ; `fc-rendu-encre` ; echantillon, especes ; `pc-facade` ; `mc-glsl, mc-optique, mc-images, mc-vivant, cu-cellules-sim, cu-cellules-rendu, mc-cultures, mc-scenes, mc-droit, mc-inverse, mc-stereo, mc-meb, mc-met` ; `gl`, `lb-chimie-*`, `lb-experiences`, `lb-fx-*` ; `cu-moisi-especes, cu-moisi-sim, cu-glsl, cu-rendu, cu-bacteries-*` (sans la station) ; `pc-prise`, `pc-rendu` ; les autres `pc-*` ; `pc-coquille`.
**Cultures.** Travailleur : la source de `cu-moisi-especes.js` + `cu-moisi-sim.js` est mise en chaîne par `construire.mjs` (comme `mc-glsl.js`). `cuire-etuve.mjs` fait vieillir les boîtes dans Node et enregistre `S.instantane()` compressé (gzip + base64, `DecompressionStream`) : l'étuve est vivante à la première image, puis le travailleur `restaurer` et continue. Grille 256² pour la boîte regardée, 128² ou cadence réduite pour les autres (E mesure).

**Budget (tablette, 40 i/s au moins partout, 30 jamais franchis)** : vue immobile : décor gardé, 60 appels ; vue qui bouge : 200 000 triangles, 160 appels ; une machine d'optique 6 000 à 14 000, un verre 700 au décor et 3 000 en main ; processeur 8 ms par image ; textures 180 Mo ; une seule cible 16 bits plein cadre (la nappe, qualité `moyenne`, libérée dans les autres lieux) ; aucune tâche de plus de 50 ms après la préparation. Qualité par `QUALITE`, trois niveaux. Si aucun récipient n'est actif depuis 2 s, la nappe n'est plus redessinée.

## 6. La pièce (calée le 25/12 à 13 h 45 sur les images et sur les murs peints)
Cibles : `labo-0-piece.jpg` (vue `piece`), `labo-1-ouverture.jpg` (`ouverture`), `labo-2-microscope.jpg` (`optique`), `labo-3-repaire.jpg`. **Tout est en données dans `pc-plan.js`** : `PC.PLAN.piece()` rend l'objet à mettre dans `GR.PIECE`, `.enveloppe(f)` bâtit les murs, le toit, la charpente, la galerie et la table, `.vues`, `.poses`, `.murs`. En cas d'écart avec ce texte, le fichier gagne.
**Volume** : x −300…300, z −260…300 (mur de devant ouvert). Bord gauche du toit y 226, faîte x 148, y 564, bord droit y 449, pente .755 des deux côtés.
`bornes = { x0: −300, x1: 300, z0: −260, z1: 300, bas: 226, haut: 564, xPlat: −100, pente: .755 }` ; `lucarne = { z0: −180, z1: 300, y0: 236, y1: 420, carreaux: [7, 3] }` ; `soleil = normaliser(−.40, .80, .22)`. Sous la pente vitrée, vitrage DROIT (y 88 à 226) : le nuanceur ne sait pas en projeter le soleil, sans gravité.
```
 z −260 ┌ classeur · CONSOLE + COLONNE · ardoise · ÉTUVE 2 portes ┐       galerie en L, plancher y 230
        │ −288       −236 … −74          −89…25    44…154   échelle│HOTTE   z −225…−135   (mur DROIT)
 vitrage│                                                  180     │BIBLIOTHÈQUE z −118…−8  = elle pivote
 et     │ TABLE DE CHÊNE         ┌ ÎLOT ┐ tourné de −.35          │PORTE   z 12…102  → couloir
 pots   │ x −240…−140            │216×78│                        │commode z 167…281
        │ z 40…230               └──────┘   coffre, marchepied    │
 z 300  └────────── œil (0, 200, 330) ────────────────────────────┘
```
| Élément | Place (cm) | Notes |
|---|---|---|
| Îlot | centre 0, 0, `ry −.35`, 216 × 78, dessus y 92 | faïence, chant et tiroirs de chêne, poignées de laiton ; barre à torchon au bout droit. `PC.PLAN.ilot.versMonde(x′, z′)` ; rangée de travail z′ = 0. **Libre pour le doigt : x′ −55…55, z′ −22…39** |
| Table de chêne | x −240…−140, z 40…230, dessus y 82 | droit (−196, 82, 96) `ry 1.15` ; loupe (−172, 82, 58) ; inversé (−208, 82, 178) ; boîte de lames, carnets, flacons. **Libre : x > −165** |
| Console et colonne | x −236…−74, z −251…−181 | un seul meuble : écran vert et pupitre = `app:meb` (x < −158) ; colonne haute de 205 et second écran = `app:met` |
| Classeur vert, ardoise | x −288…−248 ; x −89…25, y 107…193 | le classeur est le tiroir d'échantillons |
| Étuve | x 44…154, z −258…−188, haut 195 | deux portes ambrées, cinq clayettes, bandeau en haut |
| Échelle | (194, 0, −112) → (194, 240, −186) | vers la galerie |
| Hotte | mur droit, x 215…300, z −225…−135, haut 150 + conduit | cage de verre, meuble bas |
| Bibliothèque | mur droit, x 262…300, z −118…−8, haut 206 | pivote autour de z −8, 105° en 1,6 s, sur le repaire |
| Porte | mur droit, z 12…102, haut 205 | couloir x 300…500 ; cuisine x 500…840, z −130…240, haut 250 |
| Galerie | plancher y 230, rive y 210…230 ; fond z −260…−186 ; droite x 226…300 | rambarde de 85 à barreaux tournés |
| Charpente | entraits y 403…420 en z −70, 130, 296 | pas de poinçon devant l'horloge peinte |
| Rebord des plantes | x −300…−272, y 88, z −180…230 | quatorze pots, lierre sur le montant du coin |

**Vues** (cible x, y, z ; dist ; az ; el ; champ) :
| Vue | cible | dist | az | el | champ |
|---|---|---|---|---|---|
| `piece` | 33, 176, 2 | 330 | −.10 | .075 | 66 |
| `ouverture` | −12, 125, 0 | 84 | −.04 | .02 | 74 |
| `paillasse` | 0, 108, 0 | 104 | −.35 (face à l'îlot) | .20 | 46 |
| `optique` | −168, 110, 84 | 92 | −.12 | .10 | 52 (machine au tiers gauche, disque au tiers droit) |
| `meb`, `met` | −200, 108, −215 ; −118, 118, −215 | 150 | .05 | .10 | 50 |
| `etuve`, `clayette` | 99, 100, −190 ; 99, y + 4, −200 | 172 ; 78 | .50 ; .1 | .14 ; .30 | 60 ; 40 (l'œil passe derrière l'îlot) |
| `etagere` | 262, 108, −63 | 235 | −1.5 | .06 | 52 |
| `galerie` ; `cuisine` | 120, 296, −240 ; 690, 104, −90 | 250 ; 210 | .15 ; .2 | −.02 ; .16 | 50 ; 46 |

Lumière : tons essayés pour ces images : `uTonJour` 1.02, 1.0, .95 ; `uTonOmbre` .84, .80, .80 ; `uTonSoleil` 1.13, 1.08, .95 ; `uFond` .80, .76, .66. Lampes : étuve (70, 110, −120, rayon 150), couloir (420, 120, 57, rayon 190 : son rond se voit sur le mur, à adoucir), écran vert, une libre pour la réaction. Motif `carreaux` du Grenier = tissu écossais ; la faïence se trace en géométrie. Heure fixe.

### 6.1 Les murs peints (images de 1248 × 832 px, `PC.PLAN.murs`)
| Image | Repères relevés (pixels) | Pixel d'un point du mur | Morceaux utiles, en cm |
|---|---|---|---|
| `mur-fond` | sol 796 ; dessus de la poutre 425 = galerie 230 ; poteau gauche 60 ; joint d'étagère 1074 | u = 60 + (x + 300) × 1,69 ; v = 796 − y × 1,613 (px 60…1074 × 0…796) | bas : x −300…300, y 0…230 ; haut : (−226, 230) (300, 230) (300, 409) (185, 493) (112, 493) |
| `mur-droit` | sol 790 ; poutre 388 = 230 ; bord du toit 103 = 393 ; mur nu 624…762 = porte | u = 139 + (z + 260) × 1,748 ; v = 790 − y × 1,748 (px 139…1118 × 103…790) | tout le mur sauf la porte : z −260…12 et 102…300, y 0…393 ; dessus de porte y 205…393 |
| `verriere` | horizon 474 = y 150 | toile à x −700 : u = (z + 1 500) / 1,923 ; v = 474 − (y − 150) / 1,923 | z −2 700…900 (répétée en miroir au-delà de −1 500), y −538…1 050, puis ciel étiré jusqu'à 2 600 |
| `mur-cuisine` | bas de la crédence 590 = plan de travail 90 | u = (x − 500) × 3,67 ; v = 590 − (y − 90) × 3,67 | mur z −130 : x 500…840, y 24…250 |
| `mur-repaire` | arêtes 95 et 1155 ; bas 832 = 0 | 212 px par mètre : u = 625 + x × 212 ; v = 832 − y × 212 | plan droit x −2,5…2,5, y 0…3,9 à z −1,5 ; les deux bords repliés vers l'œil de 55° |

- **Le contour du haut du fond suit le bord intérieur des chevrons peints** : la verrière peinte, le ciel blanc et les chevrons ne sont donc jamais montrés ; deux planches de rive en 3D ferment le pignon. Tuyaux, poulie et horloge peints restent. À droite, la charpente peinte (au-dessus de y 393) est remplacée par la sablière 3D. Le fond est resserré de 4,8 % en largeur, invisible sur l'horloge ; les autres images ne sont pas déformées.
- La galerie 3D tombe sur la poutre peinte, la rambarde et la première rangée d'objets passent devant : pas de jointure visible. L'étuve couvre le meuble vert, la hotte et la bibliothèque couvrent la commode et la jarre peintes ; la commode de droite (z 167…281) a son double 3D, posé sur elle.
- **Taille et coût** : 1248 × 832 = 5,5 Mo avec réductions, 27 Mo pour les cinq ; ne pas agrandir. Net dans toutes les vues sauf `galerie`, `meb` et `etagere`, où le mur serait agrandi deux à trois fois : le flou léger passe pour de la distance, à juger ; sinon un détail en 2K.
- **Économie** : environ 330 flacons, livres et minéraux, 24 cadres et affiches, 40 m de tuyaux pour 14 triangles et 4 appels. Les mêmes en 3D (146 objets seulement, essayés avant les images) coûtaient 42 000 triangles, 84 000 avec les traits.
- Nuanceur : `GR.GLSL.LUMIERE` + la texture (fonction `cuire` de `plan.html`) : ombres, tache de soleil et lampes passent sur la peinture. Écrire aussi la version `DOUBLE`, inscrite dans `V.fixesD`, pour que les murs entrent dans le décor gardé. Secours si une image manque : l'enduit uni de l'enveloppe.

### 6.2 Ce qu'on voit, en trois plans (objets 3D comptés sur le banc, au moins 60 points à 1280×800, sans compter les objets peints)
| Vue | Premier plan | Milieu | Fond | Objets / modèles |
|---|---|---|---|---|
| `piece` | table de chêne, microscopes, tabouret, tapis, coffre, battant de porte | îlot garni sur ses bords, siège, échelle, rebord des plantes, chaîne, bibliothèque | console, colonne, ardoise, étuve ambrée, hotte, galerie, planétaire, baleine ; étagères, horloge, poulie peintes | **156 / 90** |
| `ouverture` | faïence et son chant, coffret, tubes, ballon à gauche ; bec, serpentin, flacons, tasse à droite ; **centre vide** | support, plantes, classeur, échelle | console, colonne, ardoise, étuve, hotte, bouquets secs, galerie et étagères peintes, verrière | **82 / 50** |
| `optique` | microscope, lames, carnet, flacons | rebord des plantes, lierre, îlot | console, ardoise, étuve, bouquets, galerie | 85 / 52 |
| `etuve` ; `etagere` ; `galerie` | échelle ; faïence ; rambarde | siège, câbles ; seau, balai ; globe, lunette | console ; couloir ; étagères peintes | 37 / 25 ; 41 / 29 ; 21 / 17 |
| `paillasse` | faïence nue | bec, flacons, support | ardoise, étuve, échelle, hotte | 25 / 20 : calme voulu |
Demandé : 60 objets dans la vue d'ensemble, 25 à l'ouverture. Aucun décor n'entre dans les surfaces libres (contrôle à écrire : `essais-plan.mjs`).

### 6.3 L'inventaire 3D
138 modèles au catalogue : 109 sont dans la pièce, 29 en réserve pour l'îlot, la hotte et la cuisine. 215 poses, dont 38 verres, en neuf lots : structure, galerie, fond, droite, optique, îlot, sol, plafond, verrière. Couleurs à 1 à 5 variantes, taille en cm, auteur et budget de triangles : dans le catalogue de `pc-plan.js`.
**La pièce est pleine dès maintenant** : `PC.PLAN.ebauche(f, modele, variante)` dessine une forme juste de chaque objet ; l'auteur la remplace en posant `PC.decor[modele] = (f, variante) => …`. D'abord ce qui est au premier plan de `piece`, `ouverture`, `optique`.
**Réemploi du Grenier** : `sablier`, `reveil`, `phono`, `theiere` par `GR.solide(id)` (vraies tailles ; charger `gr-decor-*.js`, `gr-materiel.js`, ou recopier la fonction) ; fauteuil, malle, valises, cartons : fonctions de `GR.meubles`, écrites aux coordonnées du grenier, à recopier avec nos places et sans leurs mots. `bouteille-bateau`, `globe-neige`, `verre` : verre plein, interdits ici. **La boutique n'a que des images plates**, rien à y prendre en 3D.
**Tenir le budget** : pièce en ébauche, mesurée : 105 000 triangles et 25 appels dans la vue d'ensemble (hors verres) ; objets finis, selon les budgets du catalogue, 152 000, plus les traits. Donc : (1) un lot par zone, `visible` selon la vue ; (2) `menu: true` sur tout détail de moins de 1,5 cm : il disparaît de loin avec son trait ; (3) objets de même modèle et même variante fondus dans le lot ; (4) vue immobile = décor gardé, seuls mobiles et verres se redessinent ; (5) les verres de décor en UN maillage, trois appels (dos, liquides qui multiplient, faces), sans tri entre eux (aujourd'hui, sur le banc, trois à quatre appels PAR verre).

### 6.4 Le repaire, scène à part, en mètres
Origine au pied de l'établi. Mur et voûte : `mur-repaire` (§ 6.1), deux arcs de pierre 3D devant, à x ± 2,3, qui cachent les bords repliés. En 3D : établi (x −1,5…1,5, z −0,4…0,45, dessus 0,88), levier (−1,15, z −0,75), bobine (−0,5, z −0,8), alambic (0,2, z −0,75), cadran de 0,85 de diamètre (0,95, y 1,95, au mur, il couvre une brûlure peinte), étagères de travers à x ± 1,75, ampoule nue (0, y 2,55). Les tuyaux sont peints ; seules leurs vannes à toucher sont en 3D. Établi libre : x −0,6…0,6. Vue : `PC.PLAN.repaire.vue` (cible 0, 1,42, −0,5 ; dist 3,0 ; el .05 ; champ 47). Essayé sur banc (`S/labo/P/repaire.html`, `r-1.jpg`, `r-2.jpg`) : mur, établi, bobine, alambic, levier et cadran en ébauche, bocaux et créatures en place. Lumière essayée et bonne : `uSolC` .34, .30, .36 ; `uCiel` .34, .30, .48 ; `uSolA` .20, .14, .24 ; trois lueurs (bleue à la bobine, verte à droite, ampoule) sous .5, sinon le métal devient blanc. Sous l'établi : un plancher sombre.

### 6.5 Les planches découpées (`PC.PLAN.cartes`, `.etiquettes`, `.creatures`)
**Cartes** (affiches et traces, 48, dont 14 dans la cuisine) : cartes plates, bord bas à y, hauteur en cm, largeur suivant l'image. Peintes vues d'un peu haut : donc `mur` (punaisées), `pend` (accrochées) ou `debout` (posées au fond, contre un mur ou un meuble), **toujours tournées comme leur mur, jamais vers l'œil, aucune sur l'îlot ni au premier plan** ; deux papiers vraiment vus de dessus sont à `plat` sur la table de chêne.
| Où | Traces | Papiers |
|---|---|---|
| mur du fond, console, classeur | blouse (entre étuve et hotte), craies, éponge et crayon sur la tablette de l'ardoise, lampe verte, cactus, carnet, montre, trognon | cercles (porte d'étuve), plage et ruban (classeur), fusée, diatomées (console) |
| mur droit, bibliothèque, hotte | lunettes et gants à la hotte, écharpe et livres à la bibliothèque, clé au poteau, chapeau, parapluie | papier brûlé, croquis de ballon (flanc de la bibliothèque) |
| verrière, galerie, table | crâne au bonnet, réveil (rebord) ; fougère (galerie) | buvard, enveloppe, à plat |
| couloir | chaussons | chauve-souris, ciel, lune ; volcan, méduse |
| cuisine | croissant, tasse, radio, orchidée | chien, monstre, montagne, calendrier, microscope, scarabée, papillon, fleur, fougère, prisme |

Rendu : un maillage par planche, soit 2 appels et 96 triangles, alpha prémultiplié, même lumière que les murs (code dans `plan.html`) ; pas d'ombre portée. À inscrire dans le décor gardé (elles ne bougent pas) ; un gag qui prend un objet retire sa carte et en pose une copie mobile. `blouse` remplace le modèle 3D `patere-blouse`, `parapluie` remplace `parapluies` ; tasse, radio, livres et plantes gardent AUSSI leurs modèles 3D là où la caméra tourne.
**Étiquettes** (30) : `etiquettes.experiences`, `.cuisine`, `.melangeur` (seize ingrédients, seize dessins différents), `.decor` (pots et flacons, par rang), `.danger` (crâne). Bande courbe collée à la paroi, sur un quart de tour, haute de 5,5 cm, dessinée APRÈS la face du verre ; 6 segments par étiquette, une planche, un appel.
**Créatures** : repère du repaire. Six bocaux de VRAI verre : dos du verre, carte de la créature (tournée vers l'œil autour de la verticale, seule exception avec la plante et la moisissure), liquide teinté qui multiplie, face du verre avec reflet réduit au tiers (sinon il cache l'animal), couvercle de bois. Elles « suivent des yeux » en pivotant de ± 15° et en se penchant vers le doigt.
**Attitudes** : `creatures.plante` (12) et `creatures.moisi` (6) = `{ repos, attitudes: { événement: image }, suite: { image: [image suivante, secondes] }, sommeil }`. Même procédé que l'oie de Patatras (`mp-betes.js`, fonction `vivante`) : la figure s'écrase à 80 % en 85 ms, l'image change au plus bas, elle se redresse avec un petit rebond ; entre deux, elle respire. Hauteur réglée au prorata des pixels pour que le pot ne change jamais de taille ; pied fixe. L'échiquier et ses pièces sont en 3D devant elle ; la pièce blanche peinte de `moisi-joue` couvre celle qu'elle déplace.

## 7. Machines à modeler (nom de partie mobile → commande → effet)
**Droit** (laiton et fonte noire, 34 cm) : `revolver` → 4 objectifs ; `macro`, `micro` → hauteur de platine (la `platine` monte de 0 à 2 cm) ; `platineX`, `platineY` → déplacement ; `condenseur` ; `ouverture`, `champ` (leviers d'iris) ; `tourelle` → clair, phase 1 à 3, fond noir, oblique ; `lampe` ; `filtreJour` ; `huile` (flacon compte-gouttes à côté) ; `polariseur` + `analyseur`. La façade lit l'ordre de création de `mc-droit.js`.
**Loupe binoculaire** (émail vert et laiton, 38 cm) : `zoom` (bague), `foyer` (deux molettes jumelles), `eclairage` (3 positions), `bras` de lampe orientable → direction de lumière, `intensite`. « Pencher la tête » = glisser la tête de l'appareil.
**Inversé** (moderne, blanc et gris, 45 cm) : `revolver` sous la platine, `foyer` + `fin`, `manche` (platine motorisée), `contraste` (4 positions), `anneau`, `cubes` (barillet), `obturateur`, `intensite`, `chauffe` (capot transparent), `cadran` 37 °, `film` (4 vitesses), écran plat à côté.
**MEB** (console crème, 1970) : `pompe`, `tension`, `kv`, `detecteur`, `couleurs`, `balayage`, `grandissement` (grosse molette bakélite), `foyer`, `foyerFin`, `stigX`, `stigY`, `lumiere`, `contraste`, `inclinaison` (levier), `rotation`, `manche` ; `porteSas` qui s'ouvre pour le plot ; aiguille du vide ; écran.
**MET** (colonne gris vert) : `pompe`, `tension`, `kv`, `grandissement`, `faisceau`, `foyer`, `contraste`, `diaphragme` (3 crans), `hublot`/caméra, `boule`, voyant « trop de faisceau », `canne` porte-grille qu'on enfonce.
**Étuve** : `portePleine`, `porteVitree`, `thermostat` (4 à 45 °), `humidite` (sec, humide : les deux états de `CUM_SIM`), `horloge` (vitesse du temps, aiguilles qui filent), `lampeUV` non ; clayettes qui coulissent, buée sur la vitre selon l'humidité, thermomètre.
**Paillasse** : bec (`virole` d'air, `gaz`), agitateur (`vitesse`, barreau), balance (`plateau`, aiguille sans chiffre), centrifugeuse à main (`manivelle`), support et pince (`noix`), ampoule à décanter (`robinet`), électrolyse (`pile`), lampe de Wood, bouilloire de la cuisine. **Repaire** : voir PAPIER.

## 8. Les deux preuves (vague 1, rien d'autre avant leur validation)
**(a) Le microscope et la plongée.** Droit complet sur la table de chêne, cadré comme `labo-2-microscope.jpg`, élodée posée. Réussi si : 1. la machine se lit d'un coup d'œil, en capture, à côté d'une photo du même genre d'appareil, sans pan visible ni trait en escalier ; 2. chaque commande du § 7 bouge en 3D ET change l'image, essai automatique sur les 15 ; 3. plongée puis retour, 20 fois de suite, sans image noire ni blanche, l'image de fin identique à `MCOPT` seul (écart moyen < 1/255 hors bruit) ; 4. aucun sujet × objectif au-dessus de 1 500 poses par image, aucune tâche > 50 ms pendant la plongée ; 5. sur la tablette : 40 i/s en côte à côte, page autonome avec bouton « Mesurer ».
**(b) L'ouverture.** Flacon penché, goutte pendue, ballon devant, la pièce derrière (`pc-plan.js` la donne toute meublée). Réussi si : 1. à la première image, on comprend qu'il manque une goutte sans un mot ; 2. un toucher n'importe où sur le flacon, la goutte ou le ballon la fait tomber, la réaction part à l'impact (± 50 ms) ; 3. le liquide touche le verre partout (aucun jour, aucun débord > 1 px à trois zooms) ; 4. **verre transparent** : trois verres pleins l'un derrière l'autre, on lit les trois liquides et la pièce derrière ; l'étagère vue à travers un ballon vide reste reconnaissable ; trait et reflet présents sur fond clair comme sur fond sombre ; côte à côte avec le laboratoire actuel, la réaction est la même ; 5. caméra qui tourne de ± 0,25 rad : rien ne glisse ; 6. rejouable sans recharger ; 7. tablette : 40 i/s pendant la réaction, préparation annoncée par `VOYAGES_PREPARE`, moins de 4 s.

## Ajouts (court, avec l'heure)
- 12 h 35 (M) **`pc-base.js` et `pc-prise.js` sont écrits.** L'en-tête de chaque fichier dit tout. À retenir :
  - `PC.prise.brancher(V.gl)` une fois ; `t = PC.prise.creer({ l, h, cssL, cssH, hdr })` ; `t.avec(fn, { programme | sansAttente })` ; `t.texture` ; `t.width = …` dans ou hors d'un `avec` retaille la cible. Pendant `avec`, `gl.canvas`, `drawingBufferWidth` et `drawingBufferHeight` sont ceux de la cible. Les `avec` ne s'emboîtent pas.
  - `await PC.prise.compiler(vs, fs)` rend un programme lié sans figer. `sansAttente` : le moteur lance ses compilations sans attendre leur verdict (à ne pas utiliser s'il lit ses uniformes tout de suite : c'est le cas de `lb-fx-glsl.js`).
  - Toile à fond transparent : la texture garde l'alpha prémultiplié du moteur, l'afficher avec `ONE, ONE_MINUS_SRC_ALPHA`.
  - `PC.bus`, `PC.objets`, `PC.station`, `PC.commande`, `PC.pas.ajouter(fn, ordre)`, `PC.prepare(scene, fait, total)`, `PC.tranches`, `PC.souffle`.
- 13 h 00 (M) **`pc-piece.js` et `pc-rendu.js` sont utilisables (R : pour ton fond).** Ordre : three, gr-forme, pc-base, pc-plan, pc-piece, gr-rendu, pc-prise, pc-rendu. Puis : `const V = PC.rendu.ouvrir(canvas, { qualite })` ; `PC.piece.base = 'chemin/vers/paillasse/'` ; `await PC.piece.monter(V, { sauf: ['modele', …] })` ; `await PC.piece.peintures(V)` (murs peints du fond et de droite, paysage derrière la verrière ; `PC.IMAGES['mur-fond' | 'mur-droit' | 'verriere']` = data: si embarquées) ; `await V.preparer(()=>{})` ; `V.taille(l, h)` ; `PC.rendu.tons()` ; puis `PC.rendu.image(dt)` à chaque image. Les poses en verre ne sont pas dessinées : elles sont dans `PC.piece.verres`. Métal = `brille` ≥ .7, émail et fonte vernie = .3 à .65 (reflets dessinés). `PC.rendu.apres.push(fn(dt, V))` pour dessiner par-dessus la scène.
- 13 h 50 (P) **LA PIÈCE A CHANGÉ : `pc-piece.js` (M) et tout banc bâti sur l'ancien § 6 doivent suivre.** Trois lignes : charger `pc-plan.js` après `gr-forme.js` et avant `gr-rendu.js` ; `GR.PIECE = PC.PLAN.piece()` ; `coque = PC.PLAN.enveloppe` (table de chêne comprise). Pour meubler : boucle sur `PC.PLAN.poses` (les modèles `v-…` sont des verres, à part) ; pour les murs : fonction `cuire` ; code dans `S/labo/P/plan.html`. Le microscope garde sa forme et sa hauteur de table (82) ; nouvelle place (−196, 82, 96), `ry 1.15`.
- 14 h 00 (P) **À M, `pc-piece.js` : ton calage des murs date de l'ancienne hauteur de galerie.** Celui des images, au pixel près : `CALE = { fond: { ax: 1.69 / 1248, bx: 567 / 1248, ay: 1.613 / 832, by: 36 / 832 }, droit: { ax: 1.748 / 1248, bx: 593.5 / 1248, ay: 1.748 / 832, by: 42 / 832 } }`, et les contours à peindre sont dans `PC.PLAN.murs.fond.morceaux` et `.droit.morceaux` (le haut du fond s'arrête au bord des chevrons, l'enveloppe ferme le reste) au lieu des polygones écrits à la main. `x0, x1, y0, y1, z, x, z0, z1` sont de retour dans `PC.PLAN.murs` : ils avaient manqué entre 13 h 36 et 14 h.
- 14 h 30 (M) **Preuve (a) : `preuve-microscope.html`** (`node construire-preuve.mjs` → version autonome). À reprendre par les autres :
  - `PC.piece.monter(V, { sauf, hors: (pose) => bool, poses: [en plus] })` ; pour chaque objet : `PC.decor[id]`, sinon `GR.modeles['pc-' + id]` ou `[id]` (parties au repos comprises), sinon l'ébauche. Verres du décor : `PC.piece.verre(pose)` → format de `PC.verre.lot`. Ils sont dessinés dans `PC.rendu.apres`, avant le disque.
  - `pc-table-optique.js` (`PC.TABLE`) : la table de chêne de labo-2, à la place des objets du lot « optique » posés sur la table (P : à reporter dans `pc-plan.js` si tu es d'accord) ; modèles `pc-m-loupe`, `boite-lames`, `livre-ouvert`, `boites-carton`, `scalpel`.
  - Machine : `PC.machines.droit` (parties, `prises`, `animer`) ; `PC.commandes.machines.push({ app, m, prises, commandes, agir(id, angle), fin(id, bref), decale(id) })` suffit pour qu'une autre machine se manie au doigt. `PC.machines.crantee(f, r, e, dents, { face, menue, loin, cotes })` : molette de laiton.
  - Optique : `O = await PC.optique.creer(app)` ; `O.commandes`, `O.charger(id)`, `O.image(dt)`, `O.plan()`, `O.cadre()` ; plongée : `PC.plongee.entrer()` / `.sortir()`. Une façade d'un autre appareil n'a qu'à ajouter son ordre de commandes dans `PC.facade.NOMS`.
  - L'élodée ne passe plus par `cyclose()` : `pc-elodee.js` + `pc-sujets.js` repeignent la tuile sur la carte graphique (un appel), et l'optique la regarde ; plus aucun remplissage flouté. Pire sujet mesuré : 336 poses (nématode).
- 13 h 45 UTC (R2) **`pc-nappe.js` est écrit** (l'en-tête dit tout). À charger APRÈS `../gl/gl.js`, `../laboratoire/lb-fx-glsl.js`, `lb-fx-spectre.js`, `lb-fx-recipient.js`, `lb-fx-fluide.js`, `lb-fx-particules.js`, `lb-fx-moteur.js` (G : à ajouter dans `construire.mjs`, avant `pc-nappe.js`). Emploi : `await PC.nappe.ouvrir(V, { qualite, labo })` ; `PC.nappe.cadrer({ x, y0, l, h, z, sol })` en cm ; `h = PC.nappe.effet('mousse', { cible | x, y, z, … })` (dès que `z` est donné, tout est en cm du monde et suit la caméra) ; `poser(id, { modele | profil, x, y, z, rz, verre: true })`, `contenu`, `verser`, `secouer` ; à chaque image `PC.nappe.avancer(dt)` AVANT de dessiner la scène, `PC.nappe.dessiner()` après elle ; `PC.nappe.lampe(l)` fait suivre une lampe. Au repaire (S) : passer `{ gl, persp: camCm, camera: { oeil } }`, la caméra en centimètres, comme pour tes verres. Rien ne se calcule ni ne se redessine quand rien ne vit.
