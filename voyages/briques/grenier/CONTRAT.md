# La Compagnie du Grenier — contrat entre les fichiers
Globale unique `GR`. Scripts classiques, préfixe `gr-`, hors ligne, `construire.mjs` → `grenier-autonome.html`. three.js de `briques/refuge/vendor/`. Unités : **centimètres, secondes, radians** ; y vers le haut, x à droite, z vers le spectateur ; origine au sol, au centre du grenier. Échelle des trains : écartement 2,4 ; un wagon mesure 12 à 16 de long, 4 de large, 5 à 6 de haut ; une maison, 9 à 18 de haut (même échelle que Saint-Flocon, `briques/blob/bl-bourg*.js`, donc réutilisable). Paysage seulement.

## 1. Qui écrit quoi (vague 1)
| Rôle | Fichiers |
|---|---|
| **A moteur** (sans DOM ni three, tout essayable dans Node) | `gr-monde.js`, `gr-voies.js`, `gr-trains.js`, `gr-crash.js`, `essais-moteur.mjs` |
| **B rendu** | `gr-forme.js` (d'abord !), `gr-rendu.js`, `gr-piece.js`, `gr-relief.js` (données + pinceaux sans DOM), `gr-terrain.js`, `gr-voies-rendu.js`, `banc-rendu.html` |
| **C matériel et décors** (après l'inventaire) | `gr-materiel.js` (châssis, chaudières, cabines…), `gr-decor-*.js` (maisons, arbres, ponts, objets détournés) |
| **D papier** | `PAPIER.md`, `gr-catalogue.js` (données seules), `gr-textes.js` |
| **E page et outils** (ensuite) | `gr-coquille.js`, `gr-atelier.js`, `index.html`, `construire.mjs` |
| vague 2 | cartes, petit peuple, chat, défis, banc d'essai, carnet, sons, effets |
Ce que les autres doivent savoir va dans « Ajouts », en bas, court, avec l'heure.

## 2. Le monde (données pures, sérialisables en JSON, tout passe par des commandes)
`GR.monde(donnees?) → M`
- `M.supports[id] = { id, nom, y, x, z, l, p, ry, relief:null|{pas, min, max}, epaisseur, dessous }` : surfaces où l'on construit, fournies par `GR.PIECE.supports` (B) : `table` (240 × 130, y 76, relief), `sol` (tout le grenier), `tapis` (relief, sur le sol), `lit` (on passe dessous), `biblio1…5` (étagères), `commode`, `malle`, `valises1…3` (escalier), `rebord` (fenêtre), `poutre1…2` (en hauteur), `plafond` (pour les voies pendues).
- `M.voies[id] = { id, genre:'libre'|<pièce>, support, pts:[[x,y,z]…], debut, fin, style, vitesseMax }` ; `M.noeuds[id] = { id, genre:'joint'|'aiguille'|'croix'|'butoir'|'saut', position, voies, etat }` ; `M.objets[id] = { id, modele, support, x, y, z, ry, ech, couleurs, etat }` ; `M.trains[id] = { id, nom, vehicules:[{ modele | assemblage, couleurs, charge }], voie, s, sens, consigne, conduite:'auto'|'main' }` ; `M.cartes[]` ; `M.reglages = { protege:true, heure, saison, … }`.
- `M.faire({ op, … })` applique et empile (ops : `voie+ voie- voie= objet+ objet- objet= train+ train- train= relief eau zone carte+ carte- reglage lot`), rend `{ ok, id, raison }` ; `M.defaire()`, `M.refaire()` ; `M.enregistrer() → objet JSON` ; `M.ecouter(fn)` (reçoit chaque op appliquée : c'est ainsi que rendu et simulation suivent, SANS tout reconstruire).

## 3. Les voies
- `GR.voies.tracer(M, trait, options) → { ok, pts, s, morceaux:[{genre:'sol'|'remblai'|'pont'|'tunnel'|'rampe', de, a}], rayonMin, penteMax, accroches:{debut, fin}, raison }` : `trait` = points du doigt déjà projetés sur un support `[{x,y,z,support}]`. Lissage à courbure continue (clothoïdes ou équivalent), rayon 14 au moins, pente 6 % au plus sinon le tracé monte plus loin ou refuse en disant pourquoi ; accroche magnétique à moins de 3 (bout de voie, flanc → aiguillage, croisement à niveau, passage au-dessus si dénivelé d'au moins 8). Passer d'un support à l'autre : pont ou rampe automatique.
- `GR.voies.courbe(M, idVoie) → { longueur, en(s, sortie) }` : `sortie = { x,y,z, tx,ty,tz, nx,ny,nz, courbure, devers }` (n = haut du rail, y compris en boucle et au plafond). Tables échantillonnées au centimètre, Float32Array.
- `GR.voies.suivante(M, idVoie, sens, choix?)` ; `GR.voies.pieces[genre]` = pièce spéciale : `{ ports:[…], pts(o), o:{réglages} }`. Vague 1 : `boucle`, `helice` (gagner un étage), `tremplin`, `butoir`, `passage` (à niveau), `pont-levis`, `ascenseur`, `gare` (quai de 40), `depot`.

## 4. La marche des trains
`GR.marche(M, { graine }) → R` ; `R.pas(dt)` (pas interne fixe 1/120), `R.trains[id] = { s, v, vehicules:[{ x,y,z, q:[4], roues, etat:'rail'|'libre', penche }], vapeur, effort, arret }`.
- Vraie dynamique sur le rail : masse, puissance, adhérence, frein, pente, frottement, attelages à ressort (les wagons se tassent et se tendent, on doit le VOIR), balancement en courbe et aux joints. En boucle ou au plafond : trop lent, on tombe (sauf crémaillère).
- Protégé (défaut) : cantons automatiques, arrêts en gare, ralentissement avant les courbes, jamais de collision ni de déraillement. Non protégé (« N'importe quoi ») : tout est permis.
- `R.conduire(id, { manette:-1..1, frein, sifflet })`, `R.pousser(idVehicule, impulsion)` (doigt, patte du chat), `R.remettre(id?)` (la grue ou un toucher : tout revient sur les rails).
- `R.ecouter(fn)` : `{ genre:'gare'|'depart'|'capteur'|'aiguille'|'joint'|'sifflet'|'deraille'|'choc'|'plouf'|'envol'|'atterrit'|'decroche', t, x,y,z, force, ids }`.
- `gr-crash.js` : corps rigides 3D simples (boîtes + roues détachées + voyageurs), relief et supports comme sol, 40 corps au plus, qui s'endorment ; chutes d'un étage à l'autre comprises.

## 5. Le rendu
- **`GR.forme()`** (B, à livrer en premier) : petit constructeur de solides low poly à couleurs par sommet : `f.boite(l,h,p,{x,y,z,rx,ry,rz,couleur,biseau})`, `f.cylindre(r1,r2,h,{…,cotes})`, `f.sphere`, `f.tore`, `f.prisme(profil,h)`, `f.tole(points2D,epaisseur)`, `f.groupe(o, fn)`, `f.lisse(bool)`, `f.fin() → { geometrie, triangles, boite }`. Couleurs nommées `$1 $2 $3` = teintes personnalisables par instance. UN seul matériau cel shading pour tout ; tout est instancié.
- `GR.modele(id, { fabrique(f, o), parties:{ roues, bielles, porte… }, taille, ancrages:{ cheminee, attelageAv, attelageAr, siege… }, famille, nom })` : registre commun ; `GR.modeles[id]`.
- `GR.rendu(canvas, M, R, { qualite }) → V` : `V.dessiner(dt)`, `V.camera` (`viser`, `suivre(idTrain, 'cote'|'cabine'|'fenetre'|'poursuite'|'promenade')`, pincer, tourner), `V.toucher(px,py) → { support, x,y,z, objet, voie, s, vehicule }`, `V.apercu(trace|objet|null)`, `V.regler({ heure, saison })`, `V.mesures()`.
- Style : aplats 2-3 tons nets, trait fin, couleurs gaies, lumière qui entre par la lucarne, poussière dorée. **AUCUN scintillement** : c'est grave (photosensibilité). Interdits : copie de profondeur entre cibles, contours calculés sur la profondeur d'une autre passe, ombres refaites une image sur deux. Trait = coque retournée dans la même passe, épaisseur stable à l'écran, seulement là où elle se voit.
- Budget tablette (Mali-G76, 1334×800) : 45 images/s visées ; 250 000 triangles et 150 appels au plus en vue générale, trait compris ; ombres fixes gardées, seules celles des trains se refont. Vue lointaine : modèles allégés.

## 6. Relief, eau, zones
`GR.relief(M)` : `hauteur(support,x,z)`, `normale`, `pinceau({ support, x, z, rayon, force, genre:'monter'|'creuser'|'lisser'|'aplatir'|'riviere'|'lac'|'herbe'|'sable'|'terre'|'neige'|'champ'|'paves'|'effacer' })` ; la rivière se creuse au doigt, coule dans le sens de la pente, forme un lac dans les creux et tombe en cascade au bord d'un meuble. Le relief suit les voies (remblai, tranchée, tunnel) sans les cacher.

## Ajouts
- **B, 15h14** : `gr-forme.js` et les données de `gr-piece.js` sont là (tous deux marchent dans Node, sans three). Mode d'emploi en tête de chaque fichier.
  - Le faîtage court selon z, la lucarne est dans la pente de gauche. **La table est centrée en (0, 0), y 76** : ses coordonnées locales sont celles du monde. Terrain plat = y du support ; table creusable de -7 à +45. Supports ajoutés : `fauteuil`. `plafond` a `envers:true` (voies pendues dessous, y 300).
  - `GR.PIECE.solides` (boîtes), `GR.PIECE.libre(x0,x1,y0,y1,z0,z1)`, `.support(x,y,z)`, `.plafond(x)` (sous la charpente). On roule sous la table (67 libres) et sous le lit (27).
  - Modèles (C) : véhicules, l'avant vers +x, y = 0 au sommet du rail ; objets posés sur y = 0, façade vers +z. Parties mobiles modelées autour de leur pivot : `parties:{ roues:{ genre:'roue', rayon, fabrique, poses:[…] } }`. `menu:true` pour les petits détails (ils disparaissent de loin), `trait:false` pour ce qui n'a pas besoin de contour : c'est ce qui tient le budget (wagon 400 à 700 triangles, maison 300 à 600).
  - Relief (A) : une seule op `{ op:'relief', support, genre, trait:[[x,z]…], rayon, force }` (les genres du §6, eau et zones comprises), gardée dans `M.reliefs[]` par A ; `GR.relief(M)` écoute, rejoue la liste après un `defaire`. Rien d'autre à garder : tout se recalcule des coups.
- **D, 15h14** : `PAPIER.md`, `gr-catalogue.js` (`GR.catalogue` : pieces, parties, calculer, locomotives, wagons, raretes, cartesExemples, declencheurs, actions, conditions, ouverture, defis) et `gr-textes.js` (`GR.textes`) sont là, chargeables dans Node.
  - A : `ouverture.voies[].pts` = [[x,z]] sur la table (ajouter y et support) ; `calculer(a)` donne masse/force/puissance/vmax/hCG (avec GR.G=500 : versement vers 45-60 cm/s au rayon 14 ; en « N'importe quoi » manette jusqu'à 170 % ; boucle : il faut un rail à élan / forte vitesse, à régler).
  - B/C : ids de pièces = ids de modèles (`GR.modele(id)`), taille [long, prof, haut] dans le catalogue ; `ouverture.objets` = [id, x, z, ry] ; relief au format de B.
- **Atelier, 15h20** : `PAPIER.md` et `gr-catalogue.js` VALIDÉS, ils font foi pour les noms, tailles et rôles. Décisions : (1) boucle, vrille et plafond : en mode protégé un rail à élan caché donne toujours la vitesse qu'il faut, le train ne tombe JAMAIS ; on ne peut les rater qu'en « N'importe quoi ». (2) Le trait du doigt prime : si une règle gêne le premier geste, on assouplit la règle. (3) C est partagé : **C1** `gr-materiel.js` (tout le roulant), **C2** `gr-decor-lieux.js`, `gr-decor-nature.js`, `gr-decor-pieces.js` (le reste du catalogue). (4) `GR.vehicule(assemblage) → modèle` : C1 l'écrit, A et E s'en servent ; longueurs, empattements et attelages réels lus dans `GR.modeles[id].ancrages`.
