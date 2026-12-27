# Le Temps des rouages — contrat
Globale unique : `RO`. Horlogerie, serrurerie, mécanismes. **Rien n'est truqué** : chaque roue a son vrai nombre de dents, les aiguilles montrent le RÉSULTAT du calcul des rouages. Menus et textes au plus simple (chantier reporté).
## Fichiers
| fichier | rôle | auteur |
|---|---|---|
| `ro-moteur.js` | pur calcul, testable dans Node : arbres, pièces, liaisons, résolution, blocages, modifications | A |
| `ro-horloge.js` | la grande horloge en DONNÉES : arbres, roues, dents, positions, cadrans, plus `essai-horloge.mjs` | A |
| `ro-base.js` | WebGL 2, matrices, tampons, images (`RO.image(nom)`), doigts, boucle, `RO.dire/ecouter` | B |
| `ro-formes.js` | pure géométrie : roues, pignons, arbres, rochets, cames, ressorts spiraux, chaînes, vis, platines ajourées, aiguilles, cadrans | B |
| `ro-metal.js` | rendu photoréaliste : métaux, émail, rubis, verre, lumière de studio, ombres, profondeur de champ | B |
| `index.html`, `rouages.css`, `construire.mjs` | la page de départ | B |
| vague 2 | `ro-eclate`, `ro-voyage`, `ro-sons`, `ro-coquille`, `ro-serrures`, `ro-automate`, `ro-tourbillon`, `ro-calcul`, `ro-futiles`, `ro-etabli`, `ro-reparer` | à venir |
## Repère
Millimètres. x à droite, y en haut, z vers le spectateur. Les arbres sont parallèles à z sauf `axe` indiqué. Angle positif = sens inverse des aiguilles d'une montre vu de face (donc les aiguilles ont des angles négatifs). Angle 0 = vers le haut.
## Mécanisme (données, partagé par tous les objets du module)
```
{ nom, arbres:[{ id, p:[x,y], z0, z1, r, axe?:[x,y,z], canon?:'id' }],      // canon = tube coaxial tournant autour d'un autre arbre
  pieces:[{ id, arbre, type:'roue'|'pignon'|'interieure'|'conique'|'rochet'|'came'|'levier'|'tambour'|'aiguille'|'disque'|'cage'|'echappement'|'balancier'|'spiral'|'libre',
            dents?, module?, z, ep, rayons?, matiere, phase?, forme?, etage? }],
  liaisons:[{ type:'engrene', a, b } | { type:'cliquet', … } | { type:'came', came, levier } | { type:'differentiel', … } | { type:'ressort'|'poids', tambour, … } | { type:'echappement', roue, balancier } | { type:'saut', … }],
  cadrans:[{ id, arbre, p, z, r, genre }] }
```
Deux pièces engrenées ont le MÊME module et leurs axes sont à la distance m(z1+z2)/2 exactement ; la phase des dents est calculée par le moteur pour qu'une dent tombe toujours dans un creux. `etage` (entier) sert à la vue éclatée.
## Moteur
`const m = RO.moteur.creer(mecanisme)` ; `m.regler(date)` ; `m.pas(dt)` ; `m.vitesse` (1 = temps réel) ; `m.angle(idPiece)` en radians, sans dérive ; `m.sens(id)` ; `m.vitesseDe(id)` ; `m.etat` = `{ marche, bloque:[ids], casse, libre }` ; `m.modifier({ retirer|ajouter|remplacer, … })` puis nouvelle résolution ; `m.chaine(id)` = suite des pièces de la force motrice jusqu'à `id` (pour « suivre la force »).
Aucune allocation dans `pas`. L'échappement est simulé (chute, recul, choc) : les roues avancent par à-coups, pas en glissant.
## Rendu
`RO.metal.poser(mecanisme, m)` prépare tampons et instances ; `RO.metal.rendre(camera, { eclate:0..1, eclat, flou })`. En vue éclatée, les pièces s'écartent le long de leurs axes selon `etage` et continuent de tourner en phase.
Matières : `laiton`, `laiton-vieux`, `bronze`, `bronze-vert`, `acier`, `acier-bleui`, `or`, `argent`, `rubis`, `email-blanc`, `email-nuit`, `noyer`, `verre`.
## Budget (tablette, 1333 × 657 points × 1,5)
60 images par seconde visées, 40 au moins : au plus 200 000 triangles à l'écran, 50 appels, JS sous 4 ms ; roues instanciées, détail selon la distance. Paysage seulement : 1280×800 et 844×390.
## Ajouts (B, 2 h 45)
- `z` = MILIEU de l'épaisseur `ep`. `m.angle(id)` contient déjà la phase : à l'angle 0, la dent n° 0 est centrée vers le haut (+y), les suivantes dans le sens positif. Denture cycloïdale à cercle générateur commun (rayon 2 m), saillie 1,05 m, creux 1,35 m : TOUTES les roues de 7 dents et plus s'engrènent entre elles ; garder 1,05 m libre autour du rayon primitif.
- `rayons` = nombre de bras (0 = pleine). `forme` : aiguille `serpent|fleche|soleil|simple` avec `longueur` ; balancier `{longueur, r}` (tige vers le bas à l'angle 0, lentille de rayon r) ; came `{contour:[rayons sur un tour]}` ; levier `{longueur, r}` (bras vers +y à l'angle 0) ; tambour et disque `{r}`.
- `bati` (à côté de `pieces`, immobile) : `{ id, type, matiere?, z, ep, etage?, … }`
  - `pont` `{points:[{p:[x,y], r, rubis?:rayon, vis?:rayon}], liens:[[0,1],…]}` : disques reliés par des tailles galbées, côtes de Genève.
  - `arc` `{chemin:[[x,y],…], l, l2?, rivets?:nombre}` : ruban plat chanfreiné qui suit une courbe lissée, large de l au début et l2 au bout.
  - `platine` `{contour:[[x,y],…] | r+p, trous:[{p,r}], ajours?:nombre}`.
  - `colonne` `{p:[x,z], y0, y1, r, style?:'tournee'|'lisse'|'fut'}` : VERTICALE, révolution avec bagues, balustre et pomme au sommet. `pilier` `{p:[x,y], z0, z1, r}` : horizontal, le long de z.
  - `chaine` `{p:[x,z], y0, y1, maille}`, `poids` `{p:[x,z], y, r, h}` (y = haut), `timbre` `{p:[x,y], r}` (cloche vue de côté, y = sommet), `socle` `{boite:[x0,y0,x1,y1], z0, z1}` (mouluré), `boule` `{p:[x,y], r, matiere}` (planète), `vis`, `rubis` `{p, r}`, `anneau` `{p, r, r2}`.
  - Un élément de `bati` peut suivre un mouvement : `suit: { piece, axe:'y', parRadian }` (chaîne et poids).
- `cadrans` : `genre` `heures|minutes|secondes|lune|jours|mois|zodiaque|simple`, `matiere?` (`email-blanc` par défaut), `divisions?`, `r2?` (rayon intérieur s'il est annulaire).
## Ajouts (A, 3 h 02)
Données : `RO.horloge.simple()` (essai) et `RO.horloge.grande()` (≈ 1 s, déterministe) → `{ nom, battement, boite, arbres, pieces, liaisons, cadrans, bati }`. Le format suit « Ajouts (B) » ; précisions :
- **`m.angle(id)` est la rotation complète** (calage compris), leviers compris : un levier porte sa direction de repos dans `phase` (bras vers +y à l'angle 0).
- **Axes verticaux** (planétaire) : `arbre.axe = [0,1,0]`, `p = [x, 0]`, `arbre.z` = profondeur ; pour ses pièces, `piece.z` = HAUTEUR y (et `arbre.z0/z1` des hauteurs). La roue est dans le plan horizontal ; angle 0 = vers l'arrière (−z), positif vu de dessus. Rendu : point local (u, v, w) → monde (x + u, piece.z + w, arbre.z − v). Coniques `conique-z` / `conique-y` : sommet commun (−150, 360, −120).
- Aiguilles des planètes : `forme {genre:'planete', astre, longueur, r (rayon de l'astre), h (tige, du bras vers le haut)}`, sur arbre vertical.
- Cadrans : `genre` = dessin, `role` = sens (heures, lune, secondes, semaine, quantieme, mois, siecle, equation, lune-age, soleil, zodiaque). Zodiaque : Bélier à 3 h, l'aiguille soleil montre la longitude moyenne. Lune : `cadran-lune` (`tourne`, `suit:'disque-lune'`, deux lunes, un tour = deux lunaisons) derrière la fenêtre festonnée du grand cadran. Mois : disque des 12 médaillons (`suit:'disque-mois'`), janvier à l'angle 0, médaillon k à l'angle −30k° sur le disque, guichet en haut (`guichet {p, r}`), saut net le 1er.
- Disques `forme.genre` : `etoile` (n), `programme` (crans : 48 longueurs de mois), `programme400`, `volant`, `chevilles` (n), `lune`, `mois`, `soleil`. Cage et `satellite` : différentiel du temps vrai.
- Poids : `m.poids()` → `[{id (barillet), x, y (position), z, r, reste}]`. Les éléments `chaine-<id>` et `poids-<id>` du bâti ont `suit:{poids:id}` : placer le poids à `y` de `m.poids()`.
- Liaisons : `echappement {roue, ancre, balancier, sens, amplitude°}` ; `came {came, levier, L, r0, dir}` (came `forme.contour`) ; `differentiel {a, b, sortie, satellite}` ; `saut {de, vers, sur, sens, regle?}` ; `sonnerie {minute, heures, chevilles, nChevilles, marteauHeures, marteauQuarts, volant}` ; `poids {tambour, r, brins, x, y0, z, course, poulie}` ; `cliquet {roue, cliquet}`.
- Moteur en plus : `m.jours(n)`, `m.calendrier()`, `m.temps()`, `m.remonter()`, `m.sonner(quart)`, `m.sonnerie()`, `m.rapport(idArbre)`, `m.surEvenement = (nom, a, b)` (`tic`, `coup`, `saut`, `blocage`, `remontage`), `m.modifier({retirer|remettre|remplacer:{id,dents|L}|ajouter|tout})`, `m.etat.arretes / nonEngrenes / libre / amplitude`.
- (A, 3 h 11) Aiguilles `aig-noeuds` (le dragon des éclipses, `forme.astre:'dragon'` : à dessiner double, tête et queue) et `aig-apogee` sur le zodiaque. Bâti : rien dans les couches des roues (façade z ≥ +34, fond z ≤ −236), ponts choisis pour ne couper aucune roue. La place des trains est gardée dans `ro-horloge.js` (`PLAN`) : après un changement de composition, `node plan-horloge.mjs`, puis `node essai-horloge.mjs`.
- (A, 3 h 17) Lever et coucher : ce sont deux **aiguilles** (`volet-lever` or, `volet-coucher` acier bleui, `forme.genre:'volet'`) sur le cadran de 24 h. Arbre `lune` en (0, −255), fenêtre du grand cadran `p:[0,−222]`. Aiguilles centrales à z 73 / 82 / 96 (au-dessus de l'émail bombé). Le cadran des mois a une fenêtre festonnée en haut, devant le disque `disque-mois` (les 12 médaillons de `mois.webp` restent à dessiner dessus).
## Ajouts (B, 3 h 30) : ce que le rendu attend
- Fichiers en plus : `ro-pieces.js` (toutes les pièces, bâtis sur `ro-formes.js`), `ro-vue.js` (vue d'essai : tourner, pincer, éclater ; à remplacer par `ro-voyage.js` et `ro-coquille.js`).
- `camera` = `{ oeil:[x,y,z], vise:[x,y,z], haut?, fov (radians), net? (distance de mise au point, sinon celle de `vise`), ouverture? (0 = tout net, 0,8 = macro), interieur? (0..1 : fond d'atelier flou et bleuté au lieu du noir), echelle? (mm : taille des motifs et portée de l'occlusion, 0,4 rayon par défaut), studio?: { c:[x,y,z], e: rayon, chaud?: 0..1 (lampe ambrée), froid?: 0..1 (force du contre-jour) } }`. Les lampes sont PROCHES : en gros plan, donner un `studio` à l'échelle de la scène, et le déplacer lentement avec la caméra.
- `RO.metal.rendre(camera, { eclate, ecart?, flou, eclat })` : `eclat` 1 en vue entière, 0,5 en gros plan. `RO.metal.qualite` : 1 complet, 0 allégé. `RO.metal.chiffres` : appels, triangles.
- Une pièce modifiée : rappeler `RO.metal.poser(mecanisme, m)` (1 s pour la grande horloge au bureau). Finesse 2 bâtie à la demande, 11 pièces à la fois au plus.
- Éclaté : le bâti (colonnes, socle, arcs, timbres, poids) reste en place ; pièces, ponts et cadrans glissent selon `etage` ; les arbres s'allongent.
- `F.piece(M, donnee, fin)` ajoute une pièce à une maille ; nouvelle pièce = une fonction `F.<type>`. Matières en images : `img-cadran`, `img-lune`, `img-zodiaque`, `img-mois`.
- (A, 3 h 31) Plan arrière z −300 à −348 : grandes roues lentes derrière le bâti (zodiaque, nœuds, nombre d'or). Nouveaux mobiles de calcul sans cadran : `nombre-or` (19 ans), `cycle-solaire` (28), `cycle-indiction` (15), `metonique` (19), `noeuds-fond` (18,6), `saros` (18,03), `maree` (24 h 50). Anneaux d'orbite : pièces `orbite-*` (`disque`, `forme.genre:'orbite'`, `alesage`). Budget relevé avec la vue d'essai : moins de 180 000 triangles de face.
## Ajouts (B, 3 h 35) : entrées publiques STABLES du rendu (C, D et la suite peuvent s'y fier)
Scripts, dans l'ordre : `ro-base.js`, `ro-moteur.js`, `ro-horloge.js`, `ro-formes.js`, `ro-pieces.js`, `ro-metal.js`, puis les vôtres. `RO.demarrer(toile)` prépare WebGL et les images ; `RO.vues.<nom> = { entrer, pas(dt), rendre(), doigt(type, x, y, id) }`.
- **Poser** : `RO.metal.poser(meca, m)` → scène `{ liste, boite, centre, rayon }`. `m` n'a besoin que de `angle(id)` (et `poids()` s'il y a des poids) : un petit objet `{ angle: (id) => … }` suffit, sans le moteur. Pas de pièce `forme` inconnue : `type` = nom d'une fonction `F.<type>(M, donnee, fin)`.
- **Place libre** : après `poser`, `RO.metal.scene.liste.find((e) => e.id === id).matrice = Float32Array(12)` (trois lignes de 4 : rotation puis place, en mm) ; elle remplace la place calculée, relue à chaque image. Pour bras, pênes, goupilles, plume.
- **Ajouter une forme** : `RO.formes.<nom> = (M, o, fin) => { M.mat = F.mat('acier'); M.fini = F.FINIS.rond; F.plaque(M, [contour, ...trous], z0, z1, chanfrein); }`. `fin` : 2 tout près, 1, 0, et -1/-2 (de très loin) ramenés à 0. Contours en sens positif, trous en sens négatif. Outils : `plaque`, `revolution(M, [[r, z, usure]…], n)`, `tube(M, points3D, rayon, n)`, `lame`, `ruban`, `lisser`, `contours(distance, boite, pas)`, `vis`, `rubis`, `pont`, `facettes`, `vers(M, repere, f)` avec `place`, `debout`, `tourne`.
- **Rendre** : `RO.metal.rendre(camera, { eclate, ecart?, flou?, eclat? })`. La profondeur de champ suit l'échelle : pleine à moins de 33 cm, imperceptible au-delà de 1,5 m, calculée à partir de `net`.
- **Matières** : liste du contrat, plus `encre`, `huile`, `lune`, `img-cadran|lune|zodiaque|mois`. `finis` (`F.FINIS`) : `poli`, `rond` (brossé circulaire autour de l'axe), `trait` (brossé le long de `M.tan`), `geneve`, `perle`, `soleil`, `mat`, `satin`, `ecailles`.
- Objet de poche (montre, serrure) : garder les millimètres réels, donner `studio:{c, e: rayon de l'objet, chaud: 0..1}` et `echelle` ≈ rayon.
- Une pièce entièrement cachée derrière un cadran plein n'est pas dessinée.
## Ajouts (D) : les serrures (`ro-serrures.js`, essais `node essai-serrures.mjs`)
- `RO.serrures = { liste:['goupilles','cadenas','gorges','coffre'], ouvrir(n, graine?), pas(dt), rendre(), doigt(type,x,y,id), eclater(0|1), etat }` ; la vue `RO.vues.serrures` (`entrer({n, graine})`) s'inscrit au démarrage, sans prendre la première place ; `sortir()` rend les pièces posées, chaque serrure garde son état (graine donnée ou serrure ouverte rechoisie = serrure neuve). Calcul pur : `RO.serrures.calcul.{goupilles,cadenas,gorges,coffre}(graine)`.
- Sons annoncés, à fabriquer par `ro-sons` : `RO.dire('son', {genre, force, hauteur})`, genres `frottement` (très fréquent : à limiter), `declic`, `accroche`, `retombee`, `pene`, `volant`, `masse`.
- La scène appelle `RO.metal.poser` avec ses propres pièces (`type:'surmesure'`, `dessin(M, fin)`) et les place par `entree.matrice` (3×4) : en revenant à une autre vue, celle-ci doit rappeler `RO.metal.poser`.
- Doigts : goupilles (trousseau, pousser la clé puis la tirer vers le haut, bouton rouge = tension, pousser une goupille, toucher sous l'ébauche = limer), cadenas (faire rouler les molettes, tirer l'anse, toucher le bas = voiler les cames), gorges (trousseau, tourner la clé, tension, soulever une gorge, toucher à droite = refermer), coffre (tourner le cadran, le volant, toucher le volant = ouvrir ; porte ouverte : toucher le bouton ou ailleurs pour refermer).
- (A, 4 h 00) Carillon : `sonnerie.marteauHeures` et `marteauQuarts` sont des LISTES de trois marteaux, levés à tour de rôle (le moteur accepte aussi un seul identifiant). Façade : les belles roues sont à z = 52 (devant les ponts), colonnes à z = 76, bâti entièrement devant (z ≥ 26) ou derrière (z ≤ −236) les roues. Mobiles de calcul en plus : `octaeteride` (8 ans), `jubile` (25 ans), limaçons en vue en bas à gauche (`came-quarts-vue`, `came-heures-vue`, à l'heure exacte). Planétaire : la précession sur son propre arbre `vert3`, derrière, au milieu. Lune : disque de rayon 190 ; guichet des mois de rayon 38, médaillons à 134 mm.
## Ajouts (E, 3 h 59) : la galerie — comment brancher une machine (C, D, F, G : lisez ceci)
```
RO.objets = RO.objets || [];                      // à écrire tel quel : votre fichier est chargé AVANT ro-coquille.js
RO.objets.push({ id, nom,                         // id : 'tourbillon' | 'automate' | 'serrures' | 'calcul' | 'effeuilleuse' | …
  creer(),                                        // facultatif : préparation (voir plus bas)
  entrer(), sortir(),                             // on arrive / on s'en va
  pas(dt), rendre(),                              // seulement tant que la machine est à l'écran ; dt fixe = 1/60 s
  doigt(type, x, y, id),                          // 'pose' | 'glisse' | 'leve'
  monde(dt, t)                                    // facultatif : appelé même hors écran (rare ; rien de lourd)
});
```
- **Ordre de la galerie** (fixé par `id`, quel que soit l'ordre des fichiers) : horloge, tourbillon, automate, serrures, calcul, anticythere, effeuilleuse, rosee, attend, etabli, reparer, puis les autres dans l'ordre d'inscription. Une machine absente n'apparaît pas. `RO.vues.<id>` inscrit directement (C, D) est aussi accepté : mêmes champs, mêmes règles.
- **Ordre d'appel** : la machine quittée `sortir()` (écran noir) → `creer()` de la nouvelle, **à CHAQUE entrée** → `entrer()` → à chaque image `pas(dt)` puis `rendre()`. Rien n'est appelé avant la fin de `creer`.
- **Préparation étalée** : `creer()` rend soit rien (tout est fait), soit une promesse, soit un **itérateur** (`creer: function*(){ …; yield; …; yield; }`) : un `next()` par image, l'écran reste noir avec le nom de la machine. Découper en morceaux de moins de 100 ms (tablette).
- **Libération** : un seul objet lourd en mémoire à la fois. Dans `sortir()` : rendre tout ce qu'on a créé (textures, tampons et cibles WebGL, grandes toiles, grands tableaux), ôter ses éléments HTML, et REMETTRE tout réglage global changé (`RO.metal.presMax`, `qualite`, `X.BOITES`, images empruntées). Garder seulement l'état du jeu (quelques nombres) : `creer` rebâtit à partir de lui. La scène de `RO.metal.poser` est remplacée par le `poser` suivant : la reposer à chaque `entrer`, ne rien supposer de ce qui reste.
- **Caméra** : chaque machine possède la sienne et appelle elle-même `RO.metal.rendre(camera, …)` (ou son propre rendu) dans `rendre()`. La coquille n'en a pas : elle ne pose que ses boutons et le fondu au noir par-dessus.
- **Doigts** : reçus par `doigt`, en points CSS depuis le coin haut gauche de la toile (`RO.lp × RO.hp`) ; les doigts posés sont dans `RO.doigts` (Map id → {x, y}) pour les gestes à deux. Paysage seulement. Pris par la coquille : le coin haut droit (150 × 50 : son, plein écran), les flèches à mi-hauteur sur les côtés (50 × 50), un glissé parti à moins de 22 points d'un bord latéral (changer de machine).
- **Boutons et mots** : en bas, au centre. `RO.coquille.bouton(texte, f)` ajoute un bouton à la barre du bas (vidée toute seule au départ ; à appeler dans `entrer`) et le rend ; `RO.coquille.dire(texte, secondes)` affiche une ligne en haut. Une barre HTML à soi reste possible (ôtée dans `sortir`). Cibles d'au moins 44 points ; CINQ commandes visibles au plus, le reste derrière « Déranger ». Textes au plus court.
- **Sons** : ne rien fabriquer ; annoncer `RO.dire('son', { genre, force, hauteur })` (`force` 0..1, `hauteur` = facteur de vitesse 0,5..2, 1 par défaut). Muet tant que l'utilisateur n'a pas touché le haut-parleur. Genres : `frottement` `declic` `accroche` `retombee` `pene` `volant` `masse` (serrures ; `frottement` est une voix CONTINUE : l’annoncer à chaque pas tant que ça frotte, `force` = vitesse, il s’éteint seul) · `tic` `tac` (battement) · `clic` (une dent) · `timbre` (cloche claire) · `bourdon` (grosse cloche) · `plume` (grattement sur le papier) · `ressort` (remontage, cran à cran) · `petale` (un froissement léger) · `colle` (un petit « poc » mouillé) · `goutte` · `porcelaine` (la tasse). Un genre inconnu est ignoré sans erreur ; en demander un nouveau à E. Les autres genres sont des coups : ≤ 10 par seconde.
- (A, 4 h 05) Timbres suspendus à des potences en col de cygne ; la précession est la grande couronne (179 dents, rayon 300) qui coiffe la pile du planétaire sur trois piliers ; reports `report-g`/`report-d` au premier plan, `renvoi-g`/`renvoi-d` entre les fûts du bord ; socle `bronze-vert` à liserés de laiton.
## Ajouts (B, 4 h 06) : dernière passe du rendu, entrées inchangées
- Pièces fines taillées par un ouvrier (Worker) qui relit `ro-formes.js` et `ro-pieces.js` (`RO.corps`) ; une forme `F.<type>` ajoutée ailleurs se taille sur place, une par image. Ne pas remplacer les fonctions `F` d'origine.
- Budget commun `RO.metal.budget` (178 000 triangles, fondus en plus). `presMax` n'a plus d'effet. Fondu d'un tiers de seconde entre deux finesses. `e.pas = 1e9` force la version fine, sans fondu.
- Ombre : ce qui ne bouge pas depuis un moment est gardé dans une copie. Rien à faire de votre côté.
- `RO.metal.rendre(camera, { …, temps? })` : heure en ms, pour un film image par image ; `capture: true` = tout prêt d'un coup, sans fondu.
- Cadrans : le motif suit `role` (semaine, quantieme, mois, siecle, equation, lune-age, soleil) ; `guichet` reçoit une loupe, qui grossit le médaillon présenté par `disque-mois`. Aiguilles `simple` : feuille ou Breguet ; aussi `secondes`, `croissant`, `lune`, `courte`, `astre:'soleil'`.
- `F.vers(M, repere, f)` REMPLACE le repère courant, il ne le compose pas.
