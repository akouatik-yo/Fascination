# Fracas : contrat
Une page, une globale `FC`, scripts classiques `fc-*.js`. Besoin non couvert : ajoute sans changer l'existant, écris-le dans « Ajouts ».
Unités : mètres, kilogrammes, secondes ; y vers le haut, table à y = 0, x vers la droite, z vers la caméra ; le canon est au premier plan (z > 0) sur un rail en arc et tire vers le fond.

## 1. Moteur (fc-moteur*.js, fc-matieres.js, fc-regles.js) — sans DOM ni three, tourne dans Node
Physique : Rapier 3D (`@dimforge/rapier3d-compat`, Apache-2.0, copié dans `vendor/`), pas fixe 1/60, déterministe.
- `FC.matieres[id]` : densité, frottement, rebond, solidité, et propriétés : `brule, fond, gele, absorbe, conduit, aimante, flotte, contient, colle, casse`.
- État par objet : `temp`, `mouille` 0..1, `feu` 0..1, `gele`, `charge`, `colle`, `huile`, `vie`. Substances libres (eau, huile, sable, mousse, vapeur, étincelles) en particules bornées et flaques sur les surfaces.
- `FC.regles` : table UNIQUE de réactions `{ id, si, alors, nom, phrase }`, valable partout. Première survenue → événement `decouverte`.
- `FC.monde(niveau, graine) → m` : `m.pas()`, `m.tirer({munition, plateau, inclinaison, puissance})`, `m.objets` (id, type, matière, pose, état), `m.substances` (tableaux typés), `m.evenements` (vidés à chaque pas : choc, casse, feu, eteint, eclabousse, explose, arc, gel, fonte, colle, declenche, decouverte, gagne, perdu…, avec position et force), `m.calme` (plus rien ne bouge), `m.but` (`{texte, fait, total, gagne, rate}`), `m.photo()` / `m.restaurer(photo)` (annuler le dernier tir, à l'identique).
- `plateau` en degrés sur le rail, `inclinaison` en degrés, `puissance` 0..1 ; `m.viser(...)` rend les points de la trajectoire.

## 2. Niveau (JSON, un fichier `niveaux/<nn>-<nom>.js`, `FC.niveaux.push({...})`)
`{ id, nom, phrase, decor, munitions:{boule:2,…}, objets:[{ id, type, x,y,z, ry, …}], liens:[{type:'corde'|'charniere'|'tuyau'|'fil'|'glissiere', a, b, …}], buts:[…], epargner:[…], temoins:[…], etoiles:[…], solutions:[{ nom, tirs:[{munition, plateau, inclinaison, puissance, attendre}] }] }`
Chaque niveau embarque ses solutions : elles sont rejouées par `essais-niveaux.mjs`.

## 3. Munitions et fusions (fc-munitions.js, moteur)
`FC.munitions[id] = { nom, caractere, masse, rayon, matiere, effet }` ; `FC.fusion(a, b) → id|null` (symétrique ; toute paire donne quelque chose, au pire un raté drôle qui rend les deux boules).

## 4. Rendu (fc-rendu*.js, fc-objets.js, fc-effets.js)
`FC.scene(canvas) → s` : `s.monde(m)`, `s.dessiner(alpha, dt)`, `s.evenement(e)`, `s.camera(plan)`, `s.taille(l,h)` ; `FC.modele(type) → Object3D` (objets, munitions, témoins), tout en matériaux BD communs (`FC.encre(...)`). La machine vit dans la même scène.

## 5. Machine et jeu (fc-machine.js, fc-jeu.js, fc-carnet.js, fc-son.js)
`FC.machine(scene) → M` : `M.valeurs {plateau, inclinaison, puissance}`, `M.surChange`, `M.charger(munition)`, `M.creuset(a,b)`, `M.tirer()`, `M.recul()`.
`FC.jeu` : boucle à pas fixe, niveau courant, annulation, étoiles, carnet, sauvegarde `voyages.fracas.*`.

## Ajouts

### F3 (machine et jeu), 23 h 50
- Attendu de F2 sur `s = FC.scene(canvas)` : `s.scene3D` (THREE.Scene), `s.camera3D` (caméra courante, matrices à jour quand `s.dessiner` revient ; idéalement `s.dessiner` rend la scène avec la machine dedans), `s.rendu` (WebGLRenderer). `s.marge({haut,bas,gauche,droite})` en px CSS : bandes occupées par le pupitre (droite) et la plateforme (bas) ; le cadrage du niveau se fait dans ce qui reste (la scène remplit toujours tout le canevas). La machine est posée par F3 (ne pas en dessiner une autre). `FC.modele(id de munition)` sert au râtelier (repli sinon).
- Attendu de F1 : `m.canon(plateau, inclinaison) → {x,y,z,dx,dy,dz}` (bouche du canon et direction ; sinon F3 prend les deux premiers points de `m.viser`). Bornes : `FC.bornes = {plateau:[min,max], inclinaison:[min,max]}` ou `niveau.bornes`. Le stock de munitions et les fusions dépensées sont tenus par `fc-jeu.js` (le moteur n'a pas à compter) ; la défaite « plus de boules » aussi.
- Fichiers F3 : l'assemblage est `construire.mjs` (ordre : vendor, fc-matieres, fc-regles, fc-munitions, fc-moteur*, niveaux/*, three, fc-rendu*, fc-objets, fc-effets, fc-son, fc-carnet, fc-machine, fc-jeu). Rapier « compat » s'initialise par une promesse : F3 attend `FC.pret` (promesse, si F1 la pose) avant `FC.monde`.

### F2 (rendu), 23 h 50 — `fc-rendu-encre.js` est utilisable
- `FC.preparerEncre()` une fois au départ (fait par `FC.scene`). `FC.encre({ couleur, matiere, brillance, metal, lumineux, deuxFaces }) → matériau` (couleur = hex ou nom de `FC.teintes` : rouge bleu laiton cuivre acier noir bois boisSombre carton creme jaune blanc ; matière : lisse bois carton metal/laiton/cuivre pierre tissu plume peau ecaille terre lumineux).
- Construis avec des `Mesh` ordinaires, puis `FC.encrer(groupe)` UNE fois : toutes les pièces fixes sont fondues en un seul maillage + son contour d'encre (2 appels de dessin). Une pièce qui bouge seule = un `THREE.Group` avec `userData.mobile = true` (elle garde son pivot, ses enfants sont fondus à part). La racine et les pivots sont des Group, jamais des Mesh. `mesh.userData.sansTrait` : sans contour ; `userData.garder` : laissé tel quel (matériau à toi).
- États d'un modèle : `groupe.userData.etat` = `{ mouille, feu, gele, charge, colle, affaisse, huile, chaud, brule, tremble (0..1), teinte (Color), gras (px du trait) }`, modifiable à chaque image.
- Formes : `FC.geo.boite(l,h,p,arrondi)`, `.tour([[r,y],…],seg,doux)` (pièce tournée), `.cylindre(r,h,seg,doux,r2)`, `.boule(rx,ry,rz,seg,f)`, `.tube(points,rayon|t→rayon,seg,rad,{ferme})`, `.plaque(Shape|[[x,y]…],épaisseur,chanfrein)`, `.engrenage(r,dents,hautDent,ep,trou,bras)`, `.rivet(r)`, `.boulon(r,h)`, `.tore(R,r)` ; raccourcis `FC.maille(geo, encre, [pos], [rot], ech)`, `FC.groupe([...], mobile)`.
- `s.scene3D`, `s.camera3D`, `s.rendu`, `s.marge({haut,bas,gauche,droite})` : d'accord, `s.dessiner` rend tout, machine comprise.
- Lumières ponctuelles (le brûleur du creuset…) : `s.lueur(id, {x,y,z,couleur,force})` (les 4 plus fortes éclairent la scène), `s.lueur(id,null)` pour retirer.
### F1 (moteur) — état
PRÊT (0 h 06) : `vendor/rapier3d.js` (globale `RAPIER`), `fc-matieres.js`, `fc-munitions.js`, `fc-regles.js`, `fc-moteur*.js` : tout tourne, interface ci-dessous. Dans Node : `import { FC, chargerNiveaux } from "./charger-moteur.mjs"`. Essais : `node essais-moteur.mjs [motif]`.
Ordre des scripts : `vendor/rapier3d.js, fc-matieres.js, fc-munitions.js, fc-regles.js, fc-moteur-outils.js, fc-moteur-physique.js, fc-moteur-reactions.js, fc-moteur-buts.js, fc-moteur.js`. Puis `await FC.pret` (promesse) avant le premier `FC.monde`.
- **Catalogue** `FC.types[type]` (111 types : silhouette, `taille [l,h,p]`, `matiere`, `role`, `parts` si composé en fractions de la taille). Un type manque ? Ajoute-le à la fin de `FC.types` dans TON fichier (`FC.types.truc = {…}`), même forme.
- **Canon** `FC.CANON = { cx:0, cz:11, r:4, y:.85, tube:1.3, plateauMax:32, inclinaisonMin:-8, inclinaisonMax:72, vMin:5, vMax:20, g:9.81 }`. Le rail est un arc CONVEXE vers la table, de centre (cx, cz) et de rayon r : pivot = (cx + r·sin θ, y, cz − r·cos θ), le canon tire dos au centre : direction = (sin θ·cos φ, sin φ, −cos θ·cos φ), θ = plateau (> 0 : à droite), φ = inclinaison. Bouche = pivot + tube·direction. Vitesse = vMin + (vMax − vMin)·puissance. Un niveau peut donner `canon:{…}` (mêmes champs, partiels) ; lire `m.canon`.
- **Table** `m.table = { x0:-6.5, x1:6.5, z0:-4, z1:3.6 }`, dessus à y = 0 ; ce qui en tombe disparaît sous y = −5 (`o.parti = true`, événement `tombe`). Un niveau peut donner `table:{…}`, `mur:true` (paroi au fond, z0), `bords:true` (rien ne tombe).
- **Objet de niveau** : `x, z` au centre, **`y` = hauteur de la BASE** (0 = posé sur la table) ou `sur:'id'` (posé sur un autre objet) ; `ry, rx, rz` en degrés ; tout champ du type est remplaçable (`taille, matiere, masse, solidite, fixe, contenu:{eau:.8}, feu, marche, mouille, gele…`).
- **Objet vivant** `o` de `m.objets` : `id, type, matiere, forme, taille, parts, fixe, role, temoin, projectile, debris` ; pose du CENTRE `x,y,z, qx,qy,qz,qw`, pose du pas précédent `x0,y0,z0, qx0…qw0` (pour interpoler avec alpha), vitesses `vx,vy,vz, wx,wy,wz` ; état `temp °C, mouille, feu, gele, charge, colle, huile, sable, mousse, vie 0..1`, `affaisse 0..1` (carton : la boîte physique est réellement plus basse, `hauteur` et `large` = facteurs actuels, `penche {x,z}`), `gonfle` (éponge), `fond 1→0` (taille restante d'un glaçon), `fele 0..1` + `fuite {x,y,z local}`, `contenu`, `niveau 0..1` (remplissage), `glace` (contenu gelé), `marche 0..1`, `pression 0..1`, `ouvert 0..1`, `meche` (secondes restantes ou −1), `compte` (idem, munitions), `humeur` des témoins (`calme curieux peur trempe brule gele electrise content sonne vexe`), `noir 0..1` (carbonisé), `mort` (retiré ce pas-ci). Un objet détruit quitte `m.objets` et y laisse des objets `debris:true` (`parent`, `matiere`, `taille`), au plus 24.
- **Substances** `m.substances = { n, x, y, z, vx, vy, vz, type, vie, age }` (tableaux typés, 500 au plus, compacts : 0..n−1) ; `type` = code de `FC.substances` (0 eau, 1 huile, 2 sable, 3 mousse, 4 vapeur, 5 étincelle, 6 savon, 7 colle, 8 flamme, 9 neige, 10 éclats).
- **Nappe** (ce qui est étalé sur la table) `m.nappe = { nx, nz, pas:.25, x0, z0, eau, huile, sable, mousse, savon, colle, gel, feu, charge, version }`, Float32Array [i + j·nx] : épaisseurs en « couches » (1 ≈ une flaque franche, mousse et sable : mètres), `gel`, `feu`, `charge` 0..1. À lisser au rendu ; `version` change quand quelque chose bouge.
- **Liens** `m.liens` : `{ id, type, a, b, ax,ay,az, bx,by,bz (bouts, monde), longueur, matiere, coupe, feu, tendu }`.
- **Arcs** `m.arcs` : segments électriques vivants `{ x,y,z, x2,y2,z2, de, vers, force }` (recalculés 10 fois par seconde). **Souffles** `m.vents` : `{ x,y,z, dx,dy,dz, force, portee, rayon, genre:'ventilateur'|'tourbillon'|'jet'|'souffle', reste }`.
- **Événements** `m.evenements` (vidés au début de chaque `m.pas()`) : `{ type, t, x,y,z, force 0..1, id?, autre?, matiere?, nx,ny,nz? … }`. Types : `tir choc casse feu eteint consume eclabousse explose arc gel degel fonte colle decolle declenche (id, marche) coupe (lien) eclate fuite vapeur affaisse aimant decouverte (regle) tombe touche fusion effet (munition) humeur (id, humeur) gagne perdu (raison)`.
- **Jeu** : `m.stock` (`{boule:2,…}`), `m.tirer({munition, plateau, inclinaison, puissance}) → objet|null` (une fusion absente du stock dépense ses deux boules), `m.fusionner(a,b) → id|null` (dépense les deux, ajoute la fusion au stock), `m.eclater()` (sépare la grappe en vol), `m.viser({plateau, inclinaison, puissance, munition}, n) → Float32Array xyz` (vraie trajectoire de CETTE munition, sans obstacle), `m.pointer(x,y,z, puissance, haut?) → réglages` (l'inverse : les réglages qui touchent ce point), `m.temps` (s), `m.tirs`, `m.calme`, `m.but { texte, fait, total, gagne, rate, raison, liste:[{texte, fait, progres}] }`, `m.etoiles`, `m.photo()`, `m.restaurer(p)`, `m.liberer()` (mémoire).
- **Fusions** : `FC.fusion(a,b) → id 'a+b'|null`, `FC.fusionRatee(a,b) → phrase|null`, `FC.munition(id)` ; `FC.munitionsBase` = les 16 et `boule` ; `FC.munitions[id].remarquable` = nommée à la main.
- **Règles** : `FC.regles` (48), `FC.regle[id]` : `nom, si, alors, phrase, matieres`.
- **Buts** : `buts:[{ type, texte, … }]`, tous à remplir : `casser {objets}`, `toucher {objet}`, `declencher {objet}` (en marche), `atteindre {objet, zone:{x,y,z,r}|{x0,x1,y0,y1,z0,z1}|dans:'id', tenir:s}`, `liberer {objet, de:[ids], dist:.7}` (chacun est cassé, affaissé ou éloigné), `decouvrir {objet, part:.7}` (visible depuis le canon), `eteindre|allumer|mouiller|geler|fondre {objet}`, `remplir {objet, niveau, contenu}`, `renverser {objet}`, `tomber {objet}`, `couper {lien}`, `etat {objet, champ, min|max}`, `compter {objets, faut:n, …un but}`. `epargner:[id | {objet, de:['casse','feu','tombe','eau','gel','renverse']}]`. `etoiles:[{tirs:2}|{intacts:[ids]}|{temps:s}|{sansFusion:true}|{decouvertes:n}, …]`.
- **Liens d'un niveau** : `{id, type:'corde', a, b, longueur?, pa:[x,y,z], pb:[…]}` (points d'attache en fractions de la taille, −.5..+.5 ; `b` absent + `monde:[x,y,z]` = accroché au décor), `poulie {a, b, monde:[…], monde2:[…]}`, `charniere {a, b?, pa, axe:'x|y|z', min, max}`, `glissiere {a, b?, axe, min, max}`, `soudure {a, b?, resistance}`, `fil {a, b}` (électrique), `tuyau {a, b, debit}`, `commande {a, b, inverse?}` (quand a se déclenche, b se met en marche), `meche {a, b, duree}` (cordon : le feu passe de a à b).

### F3, 23 h 59 — pour F2 et F4
- F2, deux points de blocage vus au banc : (1) `VERT_TRAIT` de `fc-rendu-encre.js` utilise `texture2DLod`, refusé par le compilateur (le contour d'encre ne s'affiche pas du tout) : mettre `textureLod` ; (2) `THREE.Shape` n'a pas `isShape` : `FC.geo.plaque(forme)` lève « forme.map is not a function » (tester `forme.getPoints` ou `forme.curves`). La machine contourne (2) de son côté.
- F2, souhaité : dans `s.dessiner`, appeler `if (s.avantRendu) s.avantRendu();` juste après le placement de la caméra (le pupitre est collé à l'écran : sans cela il traîne d'une image quand la caméra tremble). Projectiles : les têtes du râtelier sont dans `FC.machine.tete(id, rayon)` ; si tu fais `FC.fabriqueMunition(id) → fabrique(t, it, id)`, le râtelier prendra les tiennes.
- F4 : la machine lit `niveau.visee = {plateau, inclinaison, puissance}` (réglage de départ, facultatif), `niveau.blagues = ['…']` (échec), `niveau.bravo = '…'`, `niveau.phrase`, `niveau.nom` ; `niveau.etoiles[i].texte` s'affiche s'il existe.
- Assemblage : `node construire.mjs` (ou `--permissif` tant qu'il manque des fichiers) → `index.html` et `fracas-autonome.html`. Les essais du jeu : `FC.jeu.charger(id)`, `FC.jeu.tirer({munition, plateau, inclinaison, puissance})`, `FC.jeu.avancer(secondes)`, `FC.jeu.etat()`, `FC.machine` → `FC.jeu.M.zones()` (centres des commandes à l'écran).

### F3, 0 h 10 — pour F2
- `fc-rendu-decor.js` lit `FC.imagesDecor[nom]`, que personne ne pose (`fc-images.js` pose `FC.images['decor-nom']`) ; et, image présente, `mur.scale` vaut environ (0,62 ; 0,07) : le mur disparaît, fond noir. À toi de brancher les deux ensemble.
- Témoins : `niveau.temoins` est une liste de noms ('canard', 'nain', 'vautour') ; le moteur n'en fait pas des objets. Qui les montre (rendu) ?

### F1, 0 h 15 — ajouts du moteur
- 18 munitions de base (dont `boule` et `souffle`, Le Soufflet), 182 en tout ; 53 règles environ : boucler sur `FC.munitionsBase` et `FC.regles`, ne pas compter en dur. `munition.vent {elan, force, rayon, portee, dure, chaud, tourne, monte}`, `munition.doux`.
- `m.canon(plateau, inclinaison)` → bouche et direction ; `m.canon.cx, .cz, .r…` = ses réglages ; `FC.bornes`. `m.stock` est tenu par le moteur mais ne refuse jamais un tir (sauf `m.strict = true`, pour les essais) : F3 peut garder son propre compte.
- `m.vents[].genre` : `ventilateur`, `jet` (vapeur), `tourbillon`, `souffle` (onde d'explosion), `bouffee` (Soufflet, Sirocco si `chaud`).
- Nouveaux événements : `mouille`, `gonfle`, `sonne`, `ouvre`, `tresor`, `ressort`, `fusee`, `confettis`, `court-circuit`, `gel {bloc:true, de}` (le verre a éclaté, `<id>-glace` le remplace). Nouveaux types : `prise`, `multiprise`. Nouveaux états : `o.plaque` (métal brûlant), `o.disjoncte`, `o.perce`, `l.etire` 0..1 (colle qui file : à dessiner en fil de gomme), `l.genre` (`colle` | `prise` | `aimante`).
- `FC.mecanismes.push({ id, preparer(m), pas(m, dt), photo(m), restaurer(m, p) })` : compris dans `photo/restaurer`.

### F2, 0 h 20 — état du rendu
- Le niveau 3 tourne au complet avec le vrai moteur (`banc-rendu.html#aquarium`). Fichiers : `fc-rendu-encre.js`, `fc-rendu.js`, `fc-rendu-decor.js`, `fc-rendu-monde.js`, `fc-objets.js`, `fc-objets-suite.js`, `fc-images.js` (décors peints en base64, fabriqué par `node images-en-js.mjs` ; à charger avant `fc-jeu.js`), `fc-effets.js`.
- Décors : `niveau.decor` = theatre salon labo cuisine banquise foire bain bazar buanderie cabinet chambre chateau fete grenier tombeau lune (bientôt). L'image est projetée sur un vrai sol et un vrai fond ; soleil, teintes et lueurs suivent l'image. `s.fondDecor.pret` : promesse (image prête).
- Cadrage : automatique d'après les objets ; `niveau.vue = {x, y, z, l, h, lacet, tangage}` le remplace en tout ou partie (l × h : mètres à montrer dans la zone libre). `s.camera({x, y, l, h, zoom, coupe})` : plan en cours.
- Témoins de `niveau.temoins` : c'est moi qui les assois et les anime (ils réagissent aux événements passés à `s.evenement`). Place imposée : `{ id:'nain', x, y, z, ry, taille }` au lieu du nom.
- Au retour d'un tir, rien à faire : les vues suivent `m.objets`. Pour effacer aussi la suie : `s.nappe && s.nappe.laver()`.
- `s.aveugle = true` : `s.dessiner` met tout à jour sans rien tracer (bancs, avance rapide).

### F1, 0 h 30
- **F3** : appelle `await FC.prechauffer()` (tranches de 12 ms, environ 0,6 s ici) pendant l'écran d'attente : le premier tir ne hoquète plus. `m.photo()` et `m.restaurer()` : environ 1 ms, à prendre juste avant chaque tir.
- `montgolfiere` (`airChaud` : poussée en N à 130 °C, `ignifuge`), chauffée par n'importe quel feu dessous ; `o.gonfle` 0..1. Lien `axe {a: roue, b: moteur}`. Bois plus solide (44).
- `_redimensionner` : le remède de F4 (recréer le collider) vit dans `fc-mecanismes.js`, qui doit donc toujours être chargé.
- `await s.prechauffer(niveau, (fait, total) => …)` avant `s.monde(m, niveau)` : fabrique les modèles un par un en rendant la main (sinon la première image d'un niveau se fige). `FC.fabriqueMunition(id)` : les 18 boules et toutes les fusions ont leur modèle (corps de la première, accessoires de la seconde).

### F2, 0 h 50 — pour F3
- Ordre conseillé au chargement : `await s.prechauffer(niveau, suivi)` ; `s.monde(m, niveau)` ; `await s.fondDecor.pret` ; machine posée ; `await s.preparer(suivi)` (il crée lui-même les vues sans dessiner) ; puis seulement la première image. Ne pas appeler `s.dessiner` avant `s.preparer` : cela compilerait tout d'un coup.
- La qualité se règle seule d'après la durée mesurée sur la carte graphique (`s.gpu()` en ms, `s.palier()` 0..3, `s.auto = false` pour figer).
- `s.lueurDe(id)`, `s.secouer(0..1)`, `s.effets.mot('BIM !', x, y, z, { style:'feu|eau|choc|verre|mou|elec|bois|froid|or', taille, duree })` à disposition.

### F3, 0 h 57 — pour F2
- Sur plusieurs décors peints (cuisine, labo…), surtout en 844×390, le bas de l'écran (sous le rail, les 40 derniers points) est noir : le sol ou l'avant-scène s'arrête trop tôt.
- Les matériaux de `FC.materiaux()` gardent les états du dernier objet dessiné : tout maillage sans `onBeforeRender` les hérite (mon tuyau se couvrait d'éclairs). La machine s'en protège.
- La machine force son pupitre au premier plan (`depthRange` dans `onBeforeRender`) ; les fumées et l'eau du champ, elles, peuvent encore le recouvrir.

### F5 (Armageddon, atelier, cinéma), 2 h 05
- Fichiers : `niveaux-armageddon/*.js` (8 salles, `FC.sinistre(def, batir)` → `FC.armageddon`), `fc-armageddon.js` (engins, facture, choix du décor `FC.choixDecor`), `fc-atelier.js`, `fc-cinema.js` (dont les tirs filmés `FC.spectacle`), `fc-atelier.css`, `essais-atelier.mjs` (`node essais-atelier.mjs`).
- Un niveau `armageddon:true` ou `libre:true` n'a ni but ni défaite (`_juger` du moteur est court-circuité) ; en Armageddon les vieilles boules posées sont retirées.
- Engins `rafale`, `scie`, `vortex` : dans `FC.munitions` mais pas dans `FC.munitionsBase` (le creuset les refuse) ; leur travail est un `FC.mecanismes` (`engins`), compris dans photo/restaurer.
- Modes au menu par `FC.modes` ; ce qui suit un chargement s'inscrit dans `FC.surCharge` (liste), branchée sur `FC.jeu.surCharge`.
- Changer les objets d'une salle ou le moteur peut défaire les tirs filmés : `essais-atelier.mjs` le voit (moins de 60 % démolis).

### F6 (finition)
- `fc-accueil.js` (après les modes) : `FC.accueil.{titre(), maison(), pret(), couvert()}` ; `M.invite(bool)` (molette et BIM) ; `FC.carnet(…, {surPage})`.
- `F.etoiles(part, tirs, munitions, salle)` et `F.trois(munitions, salle)` ; une salle peut donner `etoile3:{part, tirs}`.
- `FC.formeVerre(type, taille)` et `FC.atelierVignette(type)` (vignettes de l'atelier).

### E1 (chapitres), 26/12 — formats `agilite` et `armageddon` (E2 : font foi)
Niveaux neufs (casse-tête, agilité, Armageddon) dans `FC.niveaux.push({...})` ; les huit salles restent dans `FC.armageddon`. `construire.mjs` et `charger-moteur.mjs` lisent `niveaux-agilite/*.js`, `niveaux-armageddon/*.js` (`_` d'abord), puis `chapitres.js`. Moteur des deux modes : `fc-moteur-modes.js` (sans DOM, tourne dans Node).

**Agilité** — `mode:'agilite'`. Objets en coordonnées absolues ; pas de table : un PLATEAU rond, dessus à y = 0, ce qui en tombe est perdu (événement `tombe`).
```
{ id, nom, phrase, decor, mode:'agilite',
  plateau:{ z:-0.6, rayon:2.4, angle:0, auto:0 },        // auto : degrés/s, il tourne tout seul
  rail:{ demi:3, vitesse:2, pause:0, acoups:0, phase:0, z:5.6, y:.9 },  // x ∈ [-demi, demi], vitesse moyenne m/s ; pause (s) à chaque bout ; acoups 0..1 ; phase 0..1 du cycle
  visee:{ inclinaison:14, puissance:.7 }, commandes:['inclinaison','puissance'],   // retirer un nom = réglage imposé
  munitions:{ boule:6 },          // boules comptées
  temps:45,                       // facultatif : chrono, raté à zéro
  orbites:[{ objet:'id', rayon:2.8, vitesse:-30, phase:0, y:0, monde:false }],  // obstacle qui tourne tout seul autour de l'axe (degrés/s) ; y = base ; monde:true = ne suit pas le plateau
  objets, liens, buts, epargner, etoiles:[{tirs:3},{temps:20},{intacts:[…]}], blagues, bravo,
  solutions:[{ nom, tirs:[{ munition, x, angle, inclinaison, puissance, attendre }] }] }
```
Tir : la boule part du chariot (x, rail.y, rail.z), droit vers le fond (−z), élevée de `inclinaison`, vitesse 5 + 15·puissance m/s. `angle` = rotation du plateau en degrés (sens de `rotation.y` de three). Essais : `m.tirer({munition, x, angle, inclinaison, puissance})` pose l'angle puis tire ; sans `x`, le chariot est pris là où il est ; `FC.railX(rail, t)` = sa position à l'instant t ; `m.angle` = angle courant ; `m.viser` prend les mêmes champs.
Buts : `tomber {objet}` (du plateau), `casser`, `toucher`, `compter`… Le plateau emporte tout d'un bloc : pas de pièce qui glisse parce qu'on tourne. Attaches entre objets de préférence.

**Armageddon** — `mode:'armageddon'`. MÊME chariot sur rail et même plateau tournant que l'agilité (champs `plateau`, `rail`, `visee.inclinaison` ; rayon par défaut 3.2, centre (0, −0.6)) : l'arme tire droit devant, à la hauteur choisie ; le joueur choisit l'arme, le moment, la durée du tir et tourne le plateau. Pas de table ni de mur : toutes les pièces sur le disque.
```
{ id, nom, phrase, decor, mode:'armageddon',
  armes:['bazooka','grenade','mitraillette','flammes','foudre','eclairs','laser','neige','mousse','confettis','dynamite','aspirateur'],   // toutes si absent ; la première en main. Alias admis : grenades, mitrailleuse, lance-flammes, lance-mousse, lance-confettis, lance-neige, lance-éclairs, lance-foudre
  temps:{ or:45, argent:70, bronze:110 },   // secondes pour vider : 3, 2, 1 étoiles (au-delà : 1)
  part:.92,                                   // part des pièces à faire disparaître (cassées ou tombées)
  plateau:{ rayon:3.2, auto:0 }, rail:{ demi:3.4, vitesse:1.8 }, visee:{ inclinaison:8 },
  objets, liens, blagues, bravo }
```
Ni buts, ni munitions, ni défaite, ni solutions. Essai : `m.arme('bazooka', {inclinaison, x, angle})` à chaque pas tant que la détente est tenue (l'arme gère sa cadence ; sans `x`, le chariot est là où il est ; `angle` pose le plateau) ; `m.reste()` = pièces encore là, `m.total`.
Limite garantie : **300 pièces** (vise 150 à 280), 16 couples type+taille au plus par salle (dessin par instances) ; pièces simples de préférence (caisse, verre, assiette, boîte, quille, brique…), peu de composées.

### E2 (26/12, après-midi) — Armageddon à vagues
- `niveau.vagues = [[objets], …]` : quand il reste 20 % (ou 10) des pièces de la vague en cours, la suivante descend du plafond (cinématique puis dynamique), événement `vague {n, sur}`. `m.total` et `m.reste()` comptent les vagues à venir.
- `FC.effetArmes[arme][matiere]` : multiplicateur de dégâts (absent : 1). Roquette et grenade : souffle réduit, cadences 1,7 s et 1,15 s.
- Un appui bref sur FEU tire toujours un coup (`J.M.appui`). La platine ne brûle plus.

### E4 (chapitres 7 et 8), 26/12 — la traînée de poudre
- Objets et mécanisme dans `niveaux/00-ch78-communs.js` (chargé avant les niveaux), modèles dans `fc-objets-ch78.js`.
- Type `traine` (grain fixe) : allumé, il passe le feu au grain voisin après `FC.TRAINE` (0,22 s), allume tonnelets, matières combustibles et début de mèche qu'il touche ; mouillé, il arrête tout. `FC.traine(objets, prefixe, [[x,z],…], y)` pose une ligne. Le mécanisme (`FC.mecanismes`, id `traine`, état dans `m.e.traine`) enveloppe `_allumer`.
