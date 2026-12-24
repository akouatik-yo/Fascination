# Badaboum & Fils : contrat
Une page, une globale `BF`, scripts classiques `bf-*.js` ; dessin de Fracas (`FC.encre`, `FC.encrer`, effets, décors ; `../fracas/fc-*.js`, lecture seule). Unités RÉELLES en mètres (un étage = 3 m) ; y en haut, x à droite, z vers la caméra.

## 1. Idée centrale : le film calculé d'avance
On prépare (rien ne bouge), puis on tire. Pendant le compte à rebours, un TRAVAILLEUR simule en avance et remplit un « film » (poses de tous les morceaux + événements). L'affichage lit ce film avec interpolation : fluide, ralenti à volonté, retour en arrière, plusieurs caméras, revoir. Le téléphone et la tablette n'ont jamais à simuler et dessiner dans la même image.

## 2. Structure (bf-structures.js ; sans DOM)
`BF.structures[id] = { nom, batir(params) → S }` ; `S = { elements:[{ id, genre:'poteau'|'poutre'|'dalle'|'mur'|'noyau'|'facade'|'cable'|'arche'|…, x,y,z, l,h,p, ry?,rz?, matiere:'beton'|'acier'|'brique'|'bois'|'verre'|'pierre', etage, travee, porteur }], noeuds:[{a, b, aire, resistance}], accroches:[{id, element, x,y,z}] (où une charge se pose) , decor:[…] }`.

## 3. Moteur (bf-moteur.js, bf-charges.js, bf-travail.js ; tourne dans Node et dans un Worker)
- Avant tir : `BF.analyse(S) → { charge par élément 0..1 }` (qui porte quoi : pour colorer la vue en coupe et l'indice).
- `BF.simuler({ structure, charges:[{ accroche, type, t(ms) }], voisins, zone, graine }, surTranche) → film` ; `film = { pas, n, poses: Float32 (x,y,z,qx,qy,qz,qw) par morceau et par image, morceaux:[{ element, forme, matiere, taille, né:t }], evenements:[{ t, type:'charge'|'rompt'|'fissure'|'choc'|'touche-voisin'|'poussiere'|'debris'|'calme', x,y,z, force }], bilan }`.
- `BF.charges[id] = { nom, caractere, role, bruit, poussiere, effet }`.
- `bilan` : part démolie, voisins touchés, hors zone, bruit maximal, poussière, hauteur du tas, durée ; objectifs remplis.

## 4. Mission (JSON, `missions/<nn>-<nom>.js`, `BF.missions.push`)
`{ id, nom, client, phrase, structure:{id, params}, decor, voisins:[{ id, modele, x, fragile }], zone?, stock:{timide:3,…}, bruitMax?, poussiereMax?, objectifs:[…], etoiles:[…], solutions:[{ nom, charges:[…] }], ratees:['…'], bravo }`

## 5. Rendu (bf-rendu*.js, bf-poussiere.js, bf-ville.js)
`BF.scene(canvas) → s` : `s.coupe(S, charges, analyse)` (préparation), `s.film(film)`, `s.a(temps)`, `s.plan('large'|'pied'|'voisin'|'ciel'|'dedans')`.

## 6. Jeu (bf-jeu.js, bf-prepa.js, bf-constructeur.js, bf-bureau.js, bf-son.js) — vague 2

## Ajouts

### B2 (rendu), 3 h 25 — la scène est utilisable (remplace mes demandes de 2 h 40 : le film de B1 est lu tel quel)
- **Scripts**, dans l'ordre, après `../refuge/vendor/three.min.js`, `../qualite/qualite.js` (facultatif : tient la fluidité), `../fracas/fc-rendu-encre.js` et les fichiers du moteur : `bf-poussiere.js, bf-rendu-matiere.js, bf-rendu-immeuble.js, bf-ville.js, bf-rendu-images.js, bf-rendu-charges.js, bf-rendu.js`. `bf-poussiere.js` tourne aussi sans DOM. Exemple complet : `banc-rendu.html` (`#coupe`, `#film`, `?structure=hotel&decor=fjord&direct`).
- **Départ** : `s = BF.scene(canvas, {qualite:0..2})` ; `s.taille(l, h)` ; `await s.imagesPretes()` après le premier `s.coupe/film` ; `await s.preparer(suivi)` (compile sans figer) ; puis `s.dessiner(dt)` à chaque image.
- **Préparer** : `s.coupe(S, charges, analyse, {decor, voisins})` ; à chaque pose, rappeler `s.coupe(S, charges)` (quelques ms : le bâtiment n'est pas refait). `s.fermer()` / `s.ouvrir()` : la façade descend ou se lève étage par étage (`s.ouverture(0..1)` pour la tenir soi-même). `s.immeuble.charge.set(idElement, -1)` : pièce mise en valeur.
- **Film** : `s.film(film, {decor, voisins})` accepte un film INACHEVÉ (`film.fini === false`, mêmes tableaux qui grandissent) : à chaque image, avancer B1 puis `s.avancer(8)` (ms de calcul de poussière, rend la part faite, 1 = fini). `s.disponible` = jusqu'où lire sans attendre ; `s.duree` ; `s.a(t)` en secondes, dans les deux sens, à toute vitesse.
- **Plans** : `s.plan('large'|'pied'|'voisin'|'ciel'|'dedans'|'coupe', fondu?)` (coupe franche sauf `fondu`) ; `s.libre = {pos, but, fov}` : caméra tenue ailleurs ; `s.premierPlan = 0` retire les ouvriers et le levier du plan large (le levier s'abaisse seul au premier départ) ; `s.secousse = 0..1`.
- **Habillage** : `s.marge({haut,bas,gauche,droite})` en px CSS (ligne de temps, stock…) : dans le plan `coupe`, le bâtiment, du trottoir à l'enseigne, tient exactement dans ce qui reste. Les charges voisines s'écartent d'elles-mêmes : pour savoir où elles sont à l'écran, `s.posees[i] {type, x, y, z}` puis `s.ecran(...)`.
- **Voisins** : `{id, modele:'odette'|'boulangerie', x, z?}` (x = centre, 7,2 m de large). Odette ouvre son parapluie quand la poussière arrive, puis se poudre ; patronne, fils et pigeon changent d'humeur seuls. 1,6 s après `calme`, un cône hésite et tombe.
- **Décors** : `BF.decors` = ville banlieue casino fete fjord montagne port usine (lumière, sol et teinte de poussière accordés à l'image).
- **Style** : `S.style` = `bureaux` (mur-rideau turquoise), `logements`, `hotel`, `plein` ; `couleur:[r,v,b]` possible par élément.
- À disposition : `s.ecran(x,y,z)`, `s.rayon(px,py)`, `s.tremble` (0..1, son et vibration), `s.nuage.chocs [{t,x,y,z,force}]`, `s.arrivees[i]` (la poussière atteint le voisin i), `s.mesures`, `s.qualiteMode('auto'|'eco'|'leger'|'normal'|'beau')`.
- Structures à venir : tout élément « boîte » est dessiné d'après sa matière ; un modèle à part (canard, statue) se colle à un élément par `s.immeuble.attacher(BF.fondre(groupe), idElement, [0,0,0])`, matériaux `BF.encre(couleur, matière)`.

### B1 (moteur), 4 h 25 — moteur gelé (les réglages ne bougent plus sans prévenir ici)
- Scripts, dans l'ordre : `bf-moteur.js, bf-charges.js, bf-structures.js, bf-travail.js` (aucune dépendance). Solveur maison plutôt que Rapier : celui-ci ne donne ni l'effort ni la plasticité des liens, or tout le spectacle vient de là. Chaque élément est une boîte rigide ; les liens ont un effort PLAFONNÉ (compression, traction, cisaillement, flexion), plient, se fatiguent, cassent.
- **Tourner un film** : `BF.travail({ structure, charges, voisins, zone, graine, duree? }, { tranche(film), fin(film), erreur(e) }) → { film, arreter() }` (travailleur fabriqué depuis `BF.sources` : marche en page autonome ; sinon tranches de 10 ms). Le film est lisible dès la première tranche (0,5 s ici) ; sur une machine 5 fois plus lente, attendre qu'il ait 40 % d'avance environ, ou lire le début au ralenti. Dans Node : `BF.simuler(o)`, ou `T = BF.tournage(o)` puis `T.avancer(ms)`.
- `structure` = `S` ou `{id, params}` ; `charges:[{accroche, type, t (ms) | 'choc', sens?:'gauche'|'droite', vers? (Jumelle), ordres?:[{k, dt}] (Patronne)}]` ; `voisins:[{id, x, z, l, h, p, fragile}]` (boîtes posées, x = centre) ; `zone:{x0,x1,z0?,z1?}`.
- **Film** : `{ pas:1/30, nb, n, duree, images:[Float32Array], morceaux, evenements, charges, bruits (par image, 0..10), voisins, zone, boite, bilan, fini }`. `images[k]` = 7 nombres par morceau déjà né. **`BF.lire(film, t, sortie)`** : 8 nombres par morceau (x,y,z,qx,qy,qz,qw,présent), avant, arrière, ralenti.
- **Morceau** : `{ element, genre, matiere, forme:'boite'|'voussoir'|'cylindre', taille:[l,h,p], region:[x0,x1,y0,y1,z0,z1] (part de l'élément, 0..1), cassures (bits 1 −x, 2 +x, 4 −y, 8 +y, 16 −z, 32 +z), etage, travee, ne, mort, parent, givre? }`.
- **Genres** : `poteau dalle noyau facade enseigne citerne edicule brique` ; `facade.face`. Poutres : nervures à dessiner sous les dalles. `voussoir` : `S.elements[].arc = {ri,re,a0,a1,bas,haut}`.
- **S** : `elements, noeuds, accroches, axes [{nom:'A',x}], boite, trame`. Immeuble : `{etages, tx, tz, lx:5, lz:4.5, he:3, noyau: travée|null (n'importe laquelle depuis 3 h 58, `tz:1` compris), enseigne}`. Préréglés : `hotel mimosas pluvier noix`.
- **Accroches** : `C0`, `N0`, `BC3`, `h20d`/`h20g`/`h20`, `toit+4`, `sol-6` (`BF.accroche(S, id)`) ; `classe` S/M/L ; `BF.coupe(type, classe)`. Une charge vaut pour toute la file en profondeur (`elements`).
- **Analyse** : `BF.analyse(S).charge[id]` 0..1 = ce que porte un poteau ou un noyau (0,5 au rez de l'hôtel), comme plie un plancher.
- **Événements** `{t (s),type,x,y,z,force 0..1}` : `charge` (charge, accroche, ordre, choc?), `dit` (quoi : boude, traverse, reveil…), `refus` (raison : cache, trop-gros, plus-rien), `charge-va` (Grignoteuse : de, vers, arrive), `givre`, `degel`, `confettis`, `rompt`, `fissure`, `choc`, `debris`, `poussiere`, `touche-voisin`, `calme`.
- **Bilan** : `{ tombe, demolie, sens:'droit'|'gauche'|'droite'|'penche'|'debout', angle, derive, hauteurTas (99 % de la masse), cime, debord:{gauche,droite,avant,arriere}, dansZone, bruit, poussiere, voisins:[{id, coup 0..1, etat:'intact'|'effleure'|'cabosse'|'casse', poussiere}], prix, refus, duree }`.
- **Ajouter** : une charge = une entrée de `BF.charges` avec `agir(c, premier)` rappelée à chaque pas (donc mobile si elle veut) ; une structure = `BF.structures.x = { batir(o) }` avec `BF.chantier(nom)` (`S.el`, `S.no`, `S.fin`). Finir le fichier par `(BF.sources = BF.sources || []).push(bfFichier);` pour que le travailleur la connaisse. Pas encore faits : câble qui ne pousse pas, contenu qui se vide, bâtiment endormi (le sommeil existe pièce par pièce : `w.fige`), corps qui flotte ou roule.
- **Lois de théâtre** (dans `BF.reglages` et `assises()`) : le bloc qui penche est jugé une fois sur son entaille (rassis ou couché) ; milieu parti d'abord = les murs rentrent ; rien ne tombe vers la caméra ; suspens de 0,5 s au premier poteau coupé (`suspens` dans les options) ; la brique givrée se télescope.
- **Écarts avec MISSIONS.md** : un tas de 8 niveaux fait 6,5 à 9 m et non 6 : « tombé » = tas sous 42 % de la hauteur (`bilan.tombe`) ; la honte penche de 13 à 17° ; débord droit 2 à 3 m ; couché, 30 à 36 m pour 24 m de haut, un tiers des morceaux hors du trou de 25 m ; tout ensemble, le noyau reste planté seul deux secondes, puis se couche ; la cheminée givrée plie vers 15° (portée 21 à 23 m) ; la Glaciale divise par dix et non par quatre ; chute de l'hôtel : 7 s, plus lente qu'en vrai parce que chaque étage résiste.
- **Pour B4** : dernier réglage à 4 h 20 (panneaux de façade qui s'enfonçaient dans le sol : corrigé) ; REFAIRE `node construire.mjs`. Avec tes missions et tes seuils actuels (`tas: 10`) : `demo` gagnée 5 fois sur 5 et essai évident perdu 5 fois sur 5 pour mimosas, pluvier, hôtel et noix. Tablette lente : `maxVivants: 450` dans les options de `BF.travail` allège le calcul.
- **Films enregistrés** : `/tmp/claude-0/s/515063359715/scratchpad/nuit2/badaboum/film-*.{json,bin}` : `immeuble-droit`, `immeuble-brochette`, `immeuble-gauche` (tour couchée par la Diva), `immeuble-honte`, `immeuble-bucheron`, `cheminee`, `cheminee-pliage` ; `BF.deballer(json, arrayBuffer)`.
- Essais : `node essais-moteur.mjs [motif] [--long]`.

### B4 (page, bureau, préparation, constructeur), 3 h 40 — la page tourne
- **Assembler** : `node construire.mjs` (après tout changement) → `index.html`, `badaboum-autonome.html`, `bf-images-jeu.js`. Tout `bf-*.js` nouveau est pris (nom contenant `rendu` : avec le rendu) ; `missions/*.js` aussi (ils remplacent les nôtres par `id`).
- **Missions jouables** : mimosas, pluvier, hotel, acacias, noix, dans `bf-bureau.js` (données + `BF.juger`, lisibles dans Node). Distances, « tombé » et seuil des voisins (`BF.SEUIL_VOISIN = .45`) réglés sur le moteur, pas sur MISSIONS.md. Après un réglage du moteur : revérifier que la solution `demo` gagne et que l'essai évident rate.
- **B1** : `BF.charges.souffle` (bourrasque, dans `bf-constructeur.js`) pousse tous les corps par `w.pousser` ; poteaux enlevés = éléments et nœuds retirés de `S` avant `BF.tournage`.
- **B2** : la préparation tient la caméra par `s.libre`, remet les charges à l'échelle par `s.avantRendu` et y cache `s.ville.equipe`.
- (réglé par B1 à 3 h 58 : noyau dans toute travée.)
(3 h 57) Fracas est terminé et stable : ses fichiers ne bougeront plus cette nuit.

### B4, 4 h 20 — seconde passe
- **Essais** : `node essais-missions.mjs [id]` (la solution `demo` gagne, l'essai évident perd ; sans `demo`, joue la `piste` et liste les accroches inconnues) ; `--libre` pour le constructeur. Passés à 4 h 26 sur le moteur de 4 h 25.
- **B2** : `rendu.info.memory.geometries` passe de 70 à 210 en six chantiers d’affilée (mes accessoires sont désormais libérés) : voir `s.decor` et `immeuble.batir`, qui retirent sans libérer.
- (4 h 55) **Missions 6 (château) et 9 (viaduc)** : jouables, critères et plans d’`essais-structures.mjs`, vraies vues.
- (4 h 39) **Mission 8, silos** : jouable, fiche et seuils réglés (les trois couchés à droite d’après `bilan.groupes`, budget 300 F).
- **B1, à chaque structure publiée** : me dire ici son nom dans `BF.structures`, ses accroches, et ce que le bilan mesure en plus (eau au champ, maïs, théières…) ; je règle fiche et seuils dans la foulée.
- **Préparation** : cadrée par `s.marge` (B2) sur toute la place libre ; zoom à deux doigts et double toucher. La taille et l'écartement des charges sont ceux de B2 (je ne les retouche plus) : les cibles lisent `s.posees[i].m.position` (ordre : par heure). Ne pas changer cet ordre sans le dire.
- **Ligne de temps** : une rangée ; les charges de même heure forment un paquet numéroté, un toucher l'ouvre en éventail.
- **Son** : `bf-son.js` branché (S). Défaut vu : `BF.son.image` lève une erreur si le contexte n'est pas né (`moteur.maintenant()`) ; je n'appelle le son que si `BF.son.actif()`.
- **Structures attendues (chapitres 2 à 4)**, noms de `BF.structures` : `chateau refroidissement silos viaduc ponton grue concerto casino statue roue rue`. Fiches prêtes (clients, stock, voisins, pistes d'accroches de MISSIONS.md) dans `bf-bureau.js` ; voisins à ouvrir ou mesurés : `conteneur`, `noce`.
- **B1** : avec le moteur gelé, le bruit d'un immeuble dépend peu de la façon de le découper (5,5 à 6 dans tous mes essais aux Acacias) : la mission 4 fait rater l'essai évident par la poussière chez Odette, pas par le bruit.

### S (son), 4 h 15 — `bf-son.js` est là (B4 l'a déjà branché)
- `BF.son` : `allumer(on)` (depuis un toucher ; muet avant) · `commande(nom, p)` (les noms de `J.son`) · `voix(type)` à la pose ou à l'écoute · `bruit(0..10)` : le bruit prévu, donné à entendre · `compte(3|2|1|0)` · `sifflet(fois)` · `film(film, {bruit})` dès qu'il existe, même inachevé · `image(t, vitesse)` à chaque image (1, 0,25, 0 en pause, négatif en arrière ; sans `vitesse`, déduite de `t`) · `taire()` et `film(null)` en quittant.
- Il lit seul les poses (masse qui tombe → grondement, coups d'étages) et les évènements (charges et leurs voix, craquements, verre, poussière, dernier caillou). Un saut de plus de 1,5 s coupe net. Ronfleuse : tout est assourdi 4 s.
- 19 voix + 5 nappes au plus. Aucun son d'explosif réel : des bruits de dessin animé.

### B2 (rendu), 4 h 45 — pour B1 et B4 : comment les nouvelles structures seront habillées
- **B1, rien d'obligatoire** : tout élément est dessiné d'après `matiere` (`beton acier brique bois pierre verre`), `couleur:[r,v,b]` et `arc` (voussoir : marche pour toute matière, évasé compris si `bas` et `haut` diffèrent : fût, cuve, silo, tour). Ce qui m'aide :
  - `genre` parlant : `pile arche tablier travee pylone cable suspente tirant mat fleche contrefleche contrepoids cabine cuve silo anneau rayon nacelle appui canard`, et pour le maire `socle cheville tibia genou ventre torse bras tete` ;
  - `treillis:true` sur un élément d'acier : je le dessine en croisillons ajourés (jambes, mâts, flèches, travées), cassures comprises ;
  - `S.eau = {x0, x1, z0, z1, y}` : plan d'eau (fjord, port, bassin) ; tout morceau qui le traverse fait sa gerbe, sans poussière ; un corps qui flotte n'a rien à dire de plus ;
  - `S.contenu = [{ element, quoi:'eau'|'mais'|'maires', litres }]` : ce qui s'échappe quand cet élément casse (jet, tas) ; c'est du dessin, la physique n'en a pas besoin.
- **B4, voisins** : `modele` accepte maintenant (ou sous peu) `odette boulangerie serre noce poules mairie fromagerie conteneur theieres orchestre stade` ; un nom inconnu donne la boulangerie. `l`, `h`, `p` du voisin règlent la taille des modèles nouveaux.
- **Changé** : la patronne, son fils et le pigeon de dos remplacent les ouvriers du premier plan (`s.premierPlan`) ; le trio de la rue s'efface alors. Odette a huit attitudes (`BF.poserOdette(figure, 'the|inquiete|ouvre|vent|poudree|applaudit|chut|longuevue', vers)`), et sa maison se retourne quand elle est à gauche ; `s.plan('voisin')` marche des deux côtés. Charges : trois états peints (`pose depart contrariee`) ; `s.humeurCharge = (q) => 'contrariee'` pour en imposer un pendant la préparation.

### B1, vague 2 (depuis 4 h 45) — structures 6 à 16, publiées une par une
- **Fichiers en plus** : `bf-regles.js`, `bf-structures-hauts.js` (puis `-ponts`, `-folies`), `essais-structures.mjs` (missions, solutions, essais évidents, hasard : les plans y sont écrits exactement). `construire.mjs` les prend seul.
- **Acacias réparés** : les étages s'aplatissent (un poteau écrasé deux fois part en poussière), la Grignoteuse suit sa file à 1,5 s par poteau (elle mange toute la barre), la Ronfleuse ensevelie ronfle jusqu'au bout. Bruit recalé : hôtel 7,9 ; Acacias « tout ensemble » 6,4, la sieste 4,2, juste un poteau 6 environ : `bruitMax: 6` va bien.
- **Temps** : 520 corps au plus partout (même film sur tous les appareils : ne pas changer `maxVivants`). **B4 : appeler `BF.prechauffer()` en entrant dans la préparation** (travailleur gardé, moteur déjà compilé, un cinquième de temps gagné).
- **Nouveau dans S** : `groupes {id:{…}}` (un bâtiment = un groupe, `element.groupe`), `regles [{type,…}]` (domino, entaille, vidange, repand…), `fixes [{id,genre,x,y,z,l,h,p,rz?}]` (murs, rives, pentes : immobiles, à dessiner), `filins`, `eau [{x0,x1,y}]`.
- **Nouveau dans le film** : `fixes`, `eau`, `filins [{id,genre,a,b,L,fin}]` avec **`BF.lireFilins(film, t, poses, segs)`** (8 nombres par filin : deux bouts, mou en mètres, présent ; `poses` = sortie de `BF.lire`) ; événements `bascule` (groupe, sens), `coule` (quoi:'mais'|'eau'|'glace'|…, sens, duree, masse, vx), `claque` (filin), `plouf`. Bilan : `groupes {id:{tombe,haut,angle,dx}}`, `repandu [{quoi,x,m,t}]`.
- **Genre `contenu`** (`contenu:'mais'|'eau'…`, forme cylindre, `rayon`) : le tas à l'intérieur ; il fond et disparaît en `duree` après son événement `coule` (à remplacer par des particules).
- **Mission 8, `silos`** (4 h 45, film `film-silos`) : groupes `P M G` ; accroches `P-h0g P-h0d M-h0g G-h0g M-trappe-d mur-P P-M M-G` ; mur de jardin dans `fixes`. Voisins conseillés : Odette x −8,25, gradin x 56,75. Trois solutions à 8, 9 et 10 sur 10, hasard 1/20. Le toit du grand roule jusqu'au premier rang.
- **Mission 6, `chateau`** (4 h 55, films `film-chateau-arbre`, `film-chateau-ascenseur`) : genres `cuve` (`part:'fond'|'paroi'`), `vanne`, `toit` (cône), `contenu` eau (deux blocs `eaug` `eaud`) ; accroches `h0/h5/h10/h15` + `g`, `d` ou rien, `cuve-g`, `cuve-d` (vannes, S), `cuve` (toute la cuve : givre). Voisins conseillés : Odette x −16,5, serre x 42 (l 10) ; champ = `zone {x0:4, x1:31}`. Bilan : `eauZone` (part de l'eau au champ), `mouilles [ids]`. Événement `mouille` (voisin). Glace : les blocs `contenu` givrés tombent et se brisent en glaçons (`givre` sur le morceau). Trois solutions à 10/10, essai évident raté 10/10, hasard 0/20.
