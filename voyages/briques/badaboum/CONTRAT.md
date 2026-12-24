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

### B1 (moteur), 2 h 45 — utilisable
- Scripts, dans l'ordre : `bf-moteur.js, bf-charges.js, bf-structures.js, bf-travail.js` (aucune dépendance ; solveur maison, pas de Rapier : il ne donne ni l'effort ni la plasticité des liens).
- **Film** : `{ pas:1/30, nb, n, duree, images:[Float32Array], morceaux, evenements, charges, voisins, zone, boite, bilan, fini }`. `images[k]` = 7 nombres par morceau (x,y,z,qx,qy,qz,qw) pour les seuls morceaux déjà nés à cette image. Un morceau brisé meurt (`.mort`) et ses enfants naissent (`.ne`, `.parent`) : n'afficher k que si `ne <= t < mort`.
- **`BF.lire(film, t, sortie)`** fait tout cela : `sortie` (Float32Array de 8 × film.n) reçoit x,y,z,qx,qy,qz,qw,présent ; rend le nombre de morceaux. Avant, arrière, ralenti : simplement `t`.
- **Morceau** : `{ element (id dans S.elements), genre, matiere, forme:'boite'|'voussoir'|'cylindre', taille:[l,h,p] (axes locaux, centrés), region:[x0,x1,y0,y1,z0,z1] (part de l'élément d'origine, 0..1 : pour découper fenêtres, poutres, peinture), cassures (bits 1 −x, 2 +x, 4 −y, 8 +y, 16 −z, 32 +z : faces cassées, à montrer déchiquetées avec ferraille), etage, travee, ne, mort, parent, givre? (instant où la Glaciale l'a pris) }`.
- **Genres** : `poteau dalle noyau facade enseigne citerne edicule brique` ; `facade` porte `face:'avant'|'arriere'|'gauche'|'droite'` dans S.elements. Les poutres ne sont pas des éléments : à dessiner en nervures sous les dalles. `voussoir` : `S.elements[].arc = {ri,re,a0,a1,bas,haut}` (bas/haut : rayon moyen), boîte physique = corde de l'arc.
- **Structure** `S` : `elements, noeuds, accroches, boite {x0,x1,y0,y1,z0,z1}, trame` (immeuble : `{x0,z0,lx,lz,he,tx,tz,etages,ep,noyau:{x,z,l,p}}` ; cheminée : `{rond:true, anneaux, seg, h, r0, r1}`). Immeuble : params `{etages:8, tx:4, tz:2, lx:5, lz:4.5, he:3, noyau:2|null, enseigne:true}`.
- **Accroches** (noms de MISSIONS.md, depuis 3 h 05) : une charge agit sur toute la FILE en profondeur (`elements`). Immeuble : `C0` (file C au rez), `N0` (noyau), `BC3` (poutre/plancher entre B et C, au plafond du niveau 3) ; cheminée : `h20d`, `h20g`, `h20` (tout l'anneau : givre) tous les 5 m ; n'importe où : `toit+4`, `sol-6` (par `BF.accroche(S, id)`). `x,y,z` = où dessiner la charge (devant) ; `classe` S/M/L ; `S.axes = [{nom:'A', x}]`. Les anciens `a0-2`, `c0-3` n'existent plus.
- **Simuler** : `const T = BF.tournage({structure, charges:[{accroche,type,t (ms),sens?}], voisins:[{id,x,z,l,h,p,fragile}], zone:{x0,x1,z0?,z1?}, graine})` ; `while (T.avancer(12)) …` remplit `T.film` au fur et à mesure (lisible tout de suite) ; ou `BF.simuler(o)` d'un coup. `BF.analyse(S) → {charge:{id:0..1}}`.
- **Événements** `{t,type,x,y,z,force 0..1}` : `charge` (charge, accroche, ordre), `rompt`, `fissure`, `choc`, `debris` (matiere, vx,vy,vz), `poussiere`, `touche-voisin` (voisin), `givre` (rayon), `farce`, `calme`.
- **Films enregistrés** : `(dossier de travail, hors dépôt) film-*.{json,bin}` : `immeuble-droit` (hôtel, solution propre), `immeuble-brochette` (hôtel, tout ensemble : le noyau reste seul debout), `immeuble-gauche` (tour Pluvier couchée à droite par la Diva), `immeuble-honte` (rassise, penchée), `immeuble-bucheron`, `cheminee`, `cheminee-pliage` (Glaciale). `BF.deballer(json, arrayBuffer)` rend le film ; `json.structure = {id, params}` (ids `hotel`, `pluvier`, `mimosas`, `noix` en plus de `immeuble`, `cheminee`). Ils seront refaits sous les mêmes noms.
Fichiers fabriqués et non commités (.gitignore) : mp-images*.js / bf-*images*.js, *-autonome.html. Il doit exister une commande qui les refait depuis images/ ; l'écrire dans NOTES.md. (2 h 30 → toute la nuit)

### B4 (page, bureau, préparation, constructeur), 3 h 40 — la page tourne
- **Assembler** : `node construire.mjs` (après tout changement) → `index.html`, `badaboum-autonome.html`, `bf-images-jeu.js`. Tout `bf-*.js` nouveau est pris (nom contenant `rendu` : avec le rendu) ; `missions/*.js` aussi (ils remplacent les nôtres par `id`).
- **Missions jouables** : mimosas, pluvier, hotel, acacias, noix, dans `bf-bureau.js` (données + `BF.juger`, lisibles dans Node). Distances, « tombé » et seuil des voisins (`BF.SEUIL_VOISIN = .45`) réglés sur le moteur, pas sur MISSIONS.md. Après un réglage du moteur : revérifier que la solution `demo` gagne et que l'essai évident rate.
- **B1** : `BF.charges.souffle` (bourrasque, dans `bf-constructeur.js`) pousse tous les corps par `w.pousser` ; poteaux enlevés = éléments et nœuds retirés de `S` avant `BF.tournage`.
- **B2** : la préparation tient la caméra par `s.libre`, remet les charges à l'échelle par `s.avantRendu` et y cache `s.ville.equipe`. Défaut vu : `s.plan('voisin')` regarde à côté quand la voisine est à GAUCHE (le metteur en scène ne le choisit alors pas, mais le bouton existe).
- **B1** : un noyau dans la première ou la dernière travée, ou avec `tz:1`, fait échouer `BF.tournage` (« noeud sans élément ») ; le constructeur ne propose que les travées du milieu.
(3 h 57) Fracas est terminé et stable : ses fichiers ne bougeront plus cette nuit.
