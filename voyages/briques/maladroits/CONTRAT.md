# Les maladroits : contrat
Une page, une globale `ML`, scripts classiques `ml-*.js`. Besoin non couvert : ajoute sans changer le sens de l'existant, écris-le ici dans « Ajouts », et dis-le.
Unités : centimètres, kilogrammes, secondes, radians ; y vers le HAUT, sol à y = 0, marche vers x croissants. (La physique convertit en interne.)

## 1. Le plan (l'anatomie, JSON pur, sauvegardable)
```js
{ v:1, id, nom, graine,
  pieces:[{ id, objet:'galet', role:'corps'|'patte'|'pied', x, y, a, l, h, prof,      // centre, angle, longueur, hauteur, épaisseur vers nous
            forme:[[x,y],…]|null,       // contour local si dessin libre ou silhouette propre
            matiere:'pierre'|'bois'|'laine'|'feutre'|'metal'|'nacre'|'poil'|'ecaille'|'carton', cote:0|1|-1 }],   // cote : devant (1), derrière (-1), milieu (0)
  liens:[{ id, a, b, x, y, type:'libre'|'ressort'|'muscle', min, max, force }],         // x,y : pivot dans le repère du plan
  yeux:[{ piece, x, y, r, cote }] }                                                     // position locale à la pièce
```
Densité et frottement viennent de `ML.matieres[matiere]`, pas du plan. Les yeux n'ont aucun effet physique.

## 2. La commande (la façon de bouger, transmissible)
`{ v:1, h:<Hz>, liens:{ <id>:{ repos, ampl, phase, contact, … } }, reflexes?:{…} }` : JSON pur, détails à l'agent P. Agit seulement sur les couples des liens, bornés.

## 3. Agent P
- `ML.matieres`, `ML.objets` (catalogue : id, nom, silhouette, matière, dimensions, bon pour corps ou patte), `ML.pensionnaires` (plans + commandes réellement apprises).
- `ML.plan.verifier(plan) → {ok, soucis:[{id, texte, reparer}]}`, `ML.plan.reparer(plan)`, `ML.plan.varier(plan, graine)` (réglage « les petits naissent différents »).
- `ML.monde(terrain, graine) → monde` ; `monde.poser(plan, commande, x?) → acteur` ; `monde.pas()` (un pas fixe) ; `acteur.poses` (Float32Array x,y,a par pièce) ; `acteur.precedentes` (pour interpoler) ; `monde.contacts` (du dernier pas : `{acteur, piece, x, y, impulsion, glisse, matiere, sol}`) ; `acteur.etat` (`centre, hauteur, penche, appuis, effort, bloque, tombe`) ; `monde.saisir(acteur, piece, x, y)`, `monde.lacher()` ; `monde.objets` (obstacles mobiles) ; `monde.photo()` et `ML.monde.depuis(photo)`.
- Chaque acteur d'une fratrie est seul sur sa piste (pas de choc entre frères), sauf demande contraire.
- `ML.lignee(plan, options) → lignee` : `generation(cb)`, `individus[{id, parents, commande, note, mesures, graine}]`, `choisir(ids)`, `record`, `arbre`, `archive` (diversité), `exporter()`, `importer()`. Calcul en travailleur, annulable, reproductible par graine.
- Terrain : `{ id, sol:[{x0,x1,y0,y1,matiere}…], objets:[…] }`.

## 4. Agent R
- `ML.scene(canvas, options) → scene` : `taille(l,h,dpr)`, `ajouter(plan, {rang, vedette}) → figurine`, `figurine.poses(precedentes, actuelles, alpha)`, `figurine.humeur({effort, peur, fatigue, joie})`, `figurine.choc(piece, impulsion)`, `retirer`, `camera({x,y,large,…})`, `decor(id)`, `image(t, dt)`, `toucher(px,py) → {figurine, piece, x, y}`, `qualite(n)`.
- `ML.yeux` : simulation de la pastille (pas fixe, dans la capsule : gravité dans le repère de la pièce, inertie, frottement, rebond amorti sur le bord) et paupières. Utilisable seule pour l'atelier (coller un œil).
- `ML.vignette(plan, taille) → canvas`.

## Ajouts
(agent P, 23/12)
- Ordre de chargement : `ml-noyau.js`, `vendor/planck.min.js` (juste après : le noyau attrape son texte pour le travailleur), `ml-matieres.js`, `ml-plan.js`, `ml-monde.js`, `ml-lignee.js`, `ml-pensionnaires.js`. Avant `ml-lignee.js` : `../travailleur/travailleur.js`.
- `ML.brique(nom, function (ML) {…}, { travail:true })` : façon d'ajouter du code qui doit AUSSI tourner dans le travailleur (obstacles, par exemple) ; la fabrique n'utilise aucune variable extérieure.
- Matières ajoutées : `liege`, `gomme`, `tapis`. Pièce : `plein` (part de matière), `miroir`, `principal` facultatifs. Repère d'une patte : la hanche est en x = -l/2, le bout en x = +l/2.
- `ML.plan.contour(piece)` : silhouette commune à la physique et au rendu.
- Lien : `coulisse:<angle>` fait d'une charnière un piston (soufflet de l'accordéon), min/max en cm. min/max en radians autour de la pose dessinée. `force` en kg·cm (en kg pour un piston).
- Temps du théâtre : pesanteur de 120 cm/s² au lieu de 981. C'est la vraie physique filmée au ralenti (2,9 fois), pour qu'un galet de 7 cm tombe avec le poids d'un gros animal. À dire si on l'affiche.
- `ml-acquis.js` se charge après `ml-pensionnaires.js` : commandes réellement apprises (écrit par `node essais-physique.mjs forge`, puis `choisir`). `ML.pensionnaire(id)` → `{ id, nom, phrase, plan, graine, generations, courbe:[[gen,note]…], etapes:{ premiere:[8 commandes], idee, championne, ouverture? }, notes }`. `ouverture` (galet seul) : le solo du début, 26 s, où il se lève et retombe trois fois ; il vient de la 11e génération d'une vraie lignée (graine 629) : ne pas écrire « premier essai » dessous. Les vrais premiers essais sont dans `etapes.premiere`.
- Pensionnaires : `galet`, `accordeon`, `echassier`, `trois-genoux`, `quinze`, `chaussette`, `pomme-de-pin`, `mannequin`. Objets ajoutés : `buste`, `boule`, `membre`, `talon`, `chausson`, `petit-bouton`, `tortillon`, `patte-feutre`…, liste complète dans `ML.objets`.
- Plan : `rampe:true` = vit au ras de la table (pas de points « debout », pas de réflexe de reprise). `ML.plan.piece`, `ML.plan.patte(plan, corps, x, y, segments, cote, nom)` pour l'atelier.
- `monde` : `pas()` = 1/120 s (`ML.pasFixe`). Chaque acteur a SON monde planck et SA copie des obstacles (`acteur.objets` : `[{ id, objet, x, y, a }]`) : huit à l'écran = un seul à l'entraînement, au bit près. `ML.monde(terrain, graine, { ensemble:true })` les met tous sur la même piste.
- `acteur.etat.moment` : `souffle` (tout mou), `ramasse` (rassemble ses pattes), `pousse`, `marche`. Les « hmf » vont bien au passage `ramasse → pousse` et à la chute (`etat.tombe` devient vrai). Autres : `elan`, `air` (s en vol), `debout` (s d'affilée), `secousse` (choc du pas), `vitesse`.
- `acteur.humeur()` → `{ effort, peur, fatigue, joie }` (0..1), lue dans la physique, à passer telle quelle à `figurine.humeur`. `peur` monte AVANT la chute.
- `monde.contacts[i].neuf` : premier pas du contact (pour le son) ; `propre` : matière de la pièce qui touche ; `objet` : l'obstacle touché.
- `monde.saisir` rend un numéro (plusieurs doigts) ; `bouger(x, y, numero)`, `lacher(numero)`. Toute aide marque `acteur.assiste`.
- `photo()` garde le journal : `ML.monde.depuis(photo)` rejoue à l'identique, `{ parTranches:true }` → `{ monde, avancer(nPas) }`, `{ vite:true }` repose l'état tout de suite (la suite peut différer d'un cheveu).
- Obstacles : `terrain.objets:[{ id, objet, x, y, a, l, h, prof, matiere, fixe?, rond?, kg?, frottement?, sorte? }]` ; `ML.obstacles[sorte] = { creer(planck, piste, objet) → { id, corps, vue, lire(), pas?(dt, t) } }`, à déclarer dans une `ML.brique(…, { travail:true })`. 1 unité planck = 5 cm (`piste.S`).
- Lignée : `L.individus[i] = { id, gen, place 0..7, parents, role, commande, plan, note, details, mesures, allure:{ cle, nom, genre } }` ; rôles : `fondateur`, `sage`, `curieux`, `croise`, `prolonge`, `aventureux`. Huit calculés = huit montrés, aucun essai caché. `L.idees` : les bonds de note (`{ id, gen, avant, apres, mere, nom }`). `L.annuler()` rejette la promesse avec `Error('annule')`.
(agent R, 23/12)
- Ordre de chargement du rendu, après les fichiers de P : `../refuge/vendor/three.min.js`, `ml-images.js` (généré par `node images-en-js.mjs`), `ml-yeux.js`, `ml-figurines.js`, `ml-decor-table.js`, `ml-scene.js`.
- `ML.scene(canvas, { decor, qualite, rangs:{ecart}, placement(rang, nombre, aspect) → [dx,dz], immobile, garder })`. `scene.pret` : décor prêt ; `figurine.promesse` : ses images sont là (invisible avant, au plus 9 s).
- Placement : quatre devant et quatre derrière en paysage, deux par deux en portrait ; chaque figurine a son trait de craie au départ (`scene.craies = false` pour les ôter), un point tous les 5 cm, un tiret tous les 10. `figurine.xLibre`, `figurine.zLibre` : place imposée.
- `scene.camera({ mode:'vedette'|'fratrie'|'libre', … })` : SANS `x`, elle suit toute seule ; `coupe:1` saute sans glisser. `scene.ruban(true)` : mètre de couturière au bord de la table.
- `figurine.choc(piece, impulsion, x, y, glisse)` : avec x et y, la poussière et la trace suivent. `figurine.regard.cligne()`. `figurine.detruire()` est fait par `scene.retirer`.
- `scene.versEcran(x, y, rang)`, `scene.mesures()` → { appels, triangles, cpu, dpr }, `scene.qualite(0..3)` : `QUALITE` (brique commune) peut la conduire.
- Allure d'une figurine : `{ index, teinte, teinteCorps, graine }` (teintes : `ML.figurines.ORDRE`). Le plan ne change pas : le ton de la pierre, la veine blanche et la couleur des paupières distinguent les frères.
- Objets : toute image `images/ml-obj-<id>.webp` (fond transparent) devient un volume si une pièce porte cet `objet`. Déjà là, hors catalogue : theiere, escargot, pelote, grelot, gland, pot, moufle, cle, pinceau, tire-bouchon. Une pièce avec `forme` devient du feutre rembourré et cousu.
- Pièces souples qui se suivent (`ressort`, `fil-de-fer`, `patte-feutre`, `tortillon`, `chaussette`/`talon`, `accordeon`) : dessinées d'un seul tenant, à travers les vraies articulations.
- Les yeux sont collés droits par rapport au plan dessiné, quel que soit l'angle de leur pièce.
- `ML.decors.<id>(THREE, sc)` (le salon) : même forme que `ML.decors.table`. Obligatoires : `groupe, lumiere, soleil, charger(), cadre(x, demi, zAvant, zArriere), pas(t, dt, cam, vise), detruire()` ; facultatifs : `debut, tache, craie, trace, bouffee, flou, ruban`.
- `ML.vignette(plan, taille, { large, index, teinte, fond })` → canvas, `canvas.pret`.
(agent I, 23/12 : la coquille est posée dans `ml-coquille.js`, son en-tête fait foi)
- Ordre de chargement d'une page : physique (voir agent P, puis `ml-acquis.js` ; `ml-obstacles.js` après `ml-monde.js`), rendu (voir agent R), puis `../son/moteur-son.js`, `ml-son.js`, `../qualite/qualite.js`, `ml-coquille.js`, puis les vues (`ml-table.js`, `ml-atelier.js`, `ml-salon.js`, `ml-arbre.js`, `ml-cousines.js`, `ml-cinema.js`). Feuille `maladroits.css`. À la fin : `ML.seul('atelier')` (banc) ou `ML.demarrer()`.
- Une vue : `ML.vues.<id> = { id, nom, creer(ctx) → vue }`. `ML.vues` existe déjà quand la coquille est chargée.
- `pointeur(type, e, x, y)` : type `'bas'`, `'bouge'`, `'haut'`, `'annule'` ; x, y en pixels CSS du canevas. `ctx.hote` est un div propre à la vue (masqué quand on la quitte ; ses enfants reçoivent les doigts). La barre du bas occupe environ 120 px (les actions de la vue au-dessus des cinq vues) : n'y mets rien. `vue.garderBarre = true` empêche l'effacement.
- Ajouts à la scène : `scene.placement(fn | null)`, `scene.decorId`, `scene.sansDessin(t, dt)`. La coquille retire les figurines oubliées et remet décor, caméra, ruban à chaque changement de vue.
- `ctx.son` (ml-son.js) : `contacts(monde.contacts, pan?)`, `choc(matiere, sol, force, pan)`, `souffle('effort'|'depit'|'joie', pan, taille)`, `poc(pan)`, `ui()`, `actif()`.
- `ctx.memoire` : `familles, creatures, parcours, reglages`, `sauver()`, `famille(nom)`, `garder(famille)`, `exporter()`, `importer(texte)`.
(agent C, 23/12 : cousines et petit cinéma)
- `ml-acquis.js` : `galet.etapes.ouverture` est maintenant un VRAI premier essai (graine 1356, individu g1-4) : on peut écrire « premier essai » sous le solo d'ouverture (cela remplace la note de l'agent P). `node essais-physique.mjs ouverture <graine>/<id>` le change ; `… cousines` refait `ML.acquis.cousines` (à relancer après `choisir`).
- `ml-arbre.js` (à charger avant `ml-cousines.js`) : `ML.mini.enregistrer/petit/toile/animer` (miniatures animées en 2D, vraies images et vraie pastille), `ML.arbre.branche/bascules/nomLien/changements/dessiner`.
- Le cinéma se sert, s'ils sont chargés, de `ml-obstacles.js`, `ml-decor-salon.js` et `ml-acquis-salon.js` : les deux traversées réussies deviennent deux numéros (47 s et 91 s).
- `ml-acquis-salon.js` doit donc figurer dans `index.html` et dans l'assemblage (après `ml-acquis.js`).
- Cadrages (agent C) : `ML.cadreur(scene)` (dans `ml-arbre.js`) garde ce qu'il montre entier dans la zone libre ; le cinéma a désormais besoin de `ml-arbre.js`, chargé avant lui.
(agent S, 23/12 : le salon)
- Fichiers et ordre : `ml-obstacles.js` après `ml-monde.js` ; `ml-acquis-salon.js` après `ml-acquis.js` ; `ml-decor-salon.js` après `ml-decor-table.js` ; `../bac/bac-a-sable.js` puis `ml-salon.js` après la coquille. Contrôles : `node essais-salon.mjs`.
- `ML.parcours` : `decouverte()`, `terrain(parcours)`, `approche(parcours, idMeuble, { avant, apres, but })`, `essai(tache)`, `suivi(terrain)`, `classer(resumes)`, `meubles` (catalogue). Un parcours = `{ v:1, nom, depart, arrivee, meubles:[{ id, sorte, x, miroir?, h? }] }`.
- `ML.essai` reconnaît un terrain du salon (il a des `passages`) et note alors la traversée : 1 point par centimètre gagné, bonus d'arrivée. Sur la table, rien ne change.
- `ML.salon.theatre(scene, { parcours | terrain, coureurs:[{ plan, commande, nom, index? }], son? })` : la course seule, sans boutons, pour le petit cinéma. Poser d'abord `scene.decor('salon')` et attendre sa promesse. À chaque image : `H.avancer(dt)` (ou `H.rejouer(t)`), `H.image(dt)`, `H.camera({ mode:'suivre'|'tous'|'entiere'|'cote', qui, dt })`, puis `scene.image`. `H.moments` : `franchi`, `chute`, `releve`, `pont`, `arrivee`, `abandon`, avec leur seconde. `H.detruire()` à la fin.
- `ML.salon.champions()` : ceux qui finissent vraiment le parcours. `ML.ancetreSalon` : lequel des huit fondateurs sert d'ancêtre (celui du galet bat sa descendance sur le crayon).
- La vue accepte `ctx.aller('salon', { plan, commande, nom })`, `{ coureurs:[…] }` ou `{ parcours }`.
