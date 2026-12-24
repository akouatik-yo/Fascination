# Le Blob : contrat
Une page, une globale `BL`, scripts classiques `bl-*.js`. Le monde est un plateau horizontal en CENTIMÈTRES : x vers la droite, z vers le spectateur, y vers le haut ; le plateau de base fait 32 × 20, centre en (0, 0, 0).

## 1. Idée centrale : un seul corps, deux aspects
- **Le corps** (`bl-corps.js`, sans DOM, tourne dans Node, dans la page et dans un travailleur, graine donnée = même histoire) décide de tout ce qui est VIVANT : où est la matière, où elle va, ce qu'elle mange, ce qu'elle oublie. Champ sur grille (1 mm par case) + graphe des veines.
- **Le vrai** (`bl-vrai.js`) dessine ce champ tel quel : éventail, voile troué, veines, courant qui s'inverse.
- **La gélatine** (`bl-gel.js` matière, `bl-gel-rendu.js` dessin) est une masse épaisse de particules qui cherche à occuper la forme du corps, mais garde sa propre physique : on la pousse, on l'étire, elle tremble.
- Bascule : la gélatine s'affaisse en pellicule et le vrai apparaît dessous (1 à 2 s), et l'inverse. La forme générale, les flocons et l'histoire sont conservés.

## 2. Le corps
`c = BL.corps({ monde, graine })` ; `c.pas(dt)` (pas fixe interne) ; `c.photo()` / `c.reprendre(photo)`.
`monde = { l, p, murs:[{x,z,l,p,h}|{ligne:[[x,z]…], e}], flocons:[{id,x,z,r,reste}], sel:champ, lumiere:champ, relief?:champ, interdit?:champ }`
Champs lisibles, `c.nx × c.nz`, Float32Array : `c.masse` (matière), `c.veine` (rayon de la veine en cm, 0 ailleurs), `c.debit` (signé : change de signe à l'inversion), `c.phase`, `c.trace` (mucus). Graphe : `c.graphe() → { noeuds:[{x,z}], aretes:[{a,b,points,rayon,debit,vivante}] }`.
Gestes : `c.nourrir(x,z,r)`, `c.retirer(id)`, `c.saler(ligne)`, `c.gommer(x,z,r)`, `c.eclairer(x,z,r)`, `c.couper(x1,z1,x2,z2)`, `c.fragment(x,z,r)`. Événements : `c.surEvenement({type:'contact'|'enveloppe'|'inversion'|'coupure'|'fusion'|'relie'|…, x, z})`.

## 3. La gélatine
`g = BL.gel({ n, monde })` ; `g.cible(champ, nx, nz, l, p)` (forme cherchée, facultative) ; `g.solides(liste)` (boîtes, cylindres, plans qui la contiennent ou qu'elle contourne) ; `g.objets` (corps légers poussés, collés, avalés : `{id, forme, taille, densite, x,y,z,q, avale:0..1}`) ; `g.doigt(id, {origine, direction}|null)` ; `g.couper(plan)` ; `g.verser(x,y,z,volume)` ; `g.pas(dt)`.
Rendu : `r = BL.gelRendu(gl|renderer, {qualite})` ; `r.dessiner({camera, fond, profondeur, lumieres, couleur})` : la scène derrière et les objets avalés se voient au travers, déformés et teintés.

## 4. Saint-Flocon (papier : `SAINT-FLOCON.md`) — même gélatine, autre échelle, dans un bourg de solides

## Ajouts
- 10:43 D : `SAINT-FLOCON.md` écrit. Pour G (vague 2) : rayon des particules réglable avec le volume (n fixe) ; solides avec jour de 1 cm sous une boîte ; adhérence aux façades sous le doigt ; positions des particules relisibles/rejouables (extraits de 3 s, Int16).
- 11:08 B (bourg livré, `banc-bourg.html?vue=place|palace|biscuiterie|gare|devant|est|ouest|rails`) : scripts dans l'ordre `bl-bourg-outils, -peint, -bati, -plan, -objets, bl-bourg.js` après three. `b = BL.bourg({qualite:'haute'|'basse'})` ou `await BL.bourgParTranches(opt)` (annonce VOYAGES_PREPARE). `scene.add(b.groupe)` (lumières et fond de ciel compris), `b.preparer(renderer)` une fois (ombres), `b.pas(dt)`, `b.camera(l,h,cible?,zoom?)`. Aucun tone mapping prévu.
- B · solides : `{genre,x,y,z (CENTRE),l,h,p | r,h, qui}` ; gare et biscuiterie sont creuses (porte = boîte dont le bas est à y=1), porche de la mairie ouvert. `b.solides` change sur `regler` (volets, pont) : relire quand `b.version` change. Rivière : `b.riviere`, `b.sol(x,z)`.
- B · objets : `{id,genre,groupe,taille:[l,h,p],poids,seuil,x,y,z}` ; `groupe.position` = centre ; le déplacer, tourner, réduire ou `visible=false` suffit (instances). Habitants : `b.habitants`, mettre `h.libre=false` pour les piloter. Autorail : `b.train` ({x,visible,etat}), `b.train.auto=false` pour le conduire (`b.train.objet.groupe`).
- B · `b.vitrines` `{x,y,z,couleur:[r,v,b],force,l,h,qui}`, `b.lampes`, `b.egouts`. `b.regler({volets:true|false|id|[ids], pont:0..1, projecteur:{x,z}|null, heure:0..1 (aiguilles)})`. `b.ajourer([{x,y,z,r}…8])` : points du blob, les façades devant sont découpées.
- B · pour la réfraction : dessiner la scène dans un `WebGLRenderTarget` avec `depthTexture` (au choix du rendu de la gelée ; texture en SRGBColorSpace si on veut les mêmes couleurs qu'à l'écran).
- 11:12 B (finition) : `b.regler({facade:0..1})` bascule la façade du Palace (1 = salle ouverte) ; `b.ecran(texture)` pose la bande-annonce sur l'écran (16:10) ; `b.plan(nom,cible?) → {position, visee, champ}` avec nom = rails, palace, place-dessus, gare, biscuiterie, riviere, facade, salle (l'appelant crée la PerspectiveCamera ; pour « salle », mettre facade:1). L'enseigne Gruau (objet) fait 11×4 et porte « GRUAU / BISCUITS », penchée. Banc : `?vue=plan:salle` etc.

### V, 11 h 45 : le corps et le vrai (bl-corps-maille.js, bl-corps.js, bl-corps-travail.js, bl-vrai-nuanceurs.js, bl-vrai.js ; essais-corps.mjs, banc-corps.html)
- Ordre des scripts : `bl-corps-maille`, `bl-corps`, `bl-corps-travail`, `bl-vrai-nuanceurs`, `bl-vrai`. Node : `require('./bl-corps.js')`.
- Départ : `BL.corps({ monde, graine, fragments:[{x,z,r,e?}], reglages })`, puis `c.avancer(80)` (80 s vécues d’avance, environ 6 s de calcul ici : en travailleur, ou partir d’une `photo()`). `c.rythmeChamps = 0` puis `c.champs()` à la demande si l’on ne lit pas la grille à chaque pas.
- En jeu : `t = BL.corpsTravail({ monde, graine, fragments, avance })` ; `t.pas(dt)`, `t.geste('nourrir', x, z, r)`, `t.image` (mêmes noms de champs que le corps), `t.surEvenement`, `await t.graphe()`, `await t.photo()`. Champs du monde : Float32Array `nx × nz`, pas des fonctions.
- Pour la gélatine : `c.masse` (0 à 1,5 environ ; dedans si > 0,15) est la forme cherchée ; ligne = z croissant, colonne = x croissant.
- Un flocon : `{id,x,z,r,reste,couvert,enveloppe,eternel}`. `eternel:true` = une ville ou un flocon de labyrinthe, qui ne s'épuise jamais. `c.deplacer(id,x,z)`.
- `relief` : 0 = plaine, 1 = avance et courant quatre fois plus lents. `interdit` > 0,5 : mur, mer. Murs du contrat acceptés tels quels (2 mm d'épaisseur au moins).
- Événements : contact, enveloppe, vide, relie {a,b}, separe {a,b}, inversion, coupure {tubes}, fusion, hesite (un nouveau front part).
- `c.graphe()` : chaînes entre carrefours `{a,b,points,rayon,longueur,debit,vivante}` ; un nœud posé sur un flocon porte `flocon: id`. À relire toutes les 0,5 s pour l'autorail.
- Le débit montré (`c.debit`, `tubes`, `graphe`) est lissé sur 4 s ; l’instantané est `c.etat.q`.
- `c.tubes()` : ce que dessine `bl-vrai` (12 nombres par tube + `liens`).
- Le vrai : `v = BL.vrai(gl, {l,p})` ; attendre `v.pret()` ; `v.recevoir(c ou t.image)` à chaque nouvel état ; `v.dessiner({camera:{x,z,largeur,penche}, dt, opacite, mucus, dessous, cible})` ; ou `camera.pe` = homographie plateau (cm) → écran (px, y vers le bas), 9 nombres en lignes, pour partager la vue de la gélatine. `opacite` 0..1 sert à la bascule ; `v.sol()` rend la texture du sol (couleur + relief en mm) pour la gélatine.
- **11 h 45, gélatine (agent G)** : `bl-gel-wasm.js`, `bl-gel.js`, `bl-gel-rendu.js` dans cet ordre (source C : `bl-gel.c`, `construire-gel.sh`). Banc : `banc-gel.html` (`?scene=table|bocal`, `?obstacle`, `?mesure`).
  - Dans la page : `g = BL.gelTravail(options, surEtat)` (travailleur, repli dans la page) ; dans Node : `BL.gel(options)`, mêmes ordres. `options = {n, volume (cm³), monde:{l,p}, graine, centre:[x,z], objets, solides, bocal, prise, reglages}`. L'échelle vient de `volume / n` : l'écart `e` entre deux grains ; tout le reste en découle.
  - `g.doigt(id, {origine, direction, axe}|null)` (`axe` : direction de la caméra, le doigt glisse dans ce plan) ; `g.cible(champ, nx, nz)` ou `null` (elle se tient au repos) ; `g.solides([{type:'boite'|'cylindre', x,y,z, l,h,p | r,h, angle}])` (y : centre ; 128 au plus) ; `g.objet({id, forme:'horloge'|'cuillere'|'flocon'|'boite'|'bille'|'voiture', taille, x,y,z,q, densite, flotte})` (24 au plus ; `flotte` : hauteur où il se tient une fois avalé) ; `g.bras([x,y,z], [x,y,z], {duree, tenue, r})` : la bête tend elle-même un lobe ; `g.couper({point, normale, rayon})`, `g.secouer(vx,vy,vz)`, `g.verser(x,y,z,volume)`, `g.regler({…})`.
  - État reçu : `{n, e, temps, points, fils, bulles, objets, stats}` ; `objets` : 9 nombres chacun (x y z, quaternion, avalé 0..1, actif) ; `stats[4..6]` : centre de la masse, `[7]` : sommet.
  - Rendu : `r = BL.gelRendu(gl, {qualite})` ; `r.recevoir(etat)` ; `r.dessiner({camera:{vue, proj}, fond, profondeur, largeur, hauteur, couleur, sol, echelle, etendue, lumieres:{dir, couleur, lampes:[{pos, couleur, portee}]}, lineaire})` : `fond` (linéaire, 16 bits) et `profondeur` sont des textures WebGL de la scène déjà dessinée. Avec three : `renderer.resetState()` après. Rend `false` tant que les nuanceurs se préparent. `lampes` : 6 au plus (les vitrines). `echelle` : 1 pour une masse de 10 cm ; plus grand, la teinte s'étale sur plus d'épaisseur. Couleurs : `BL.GELS`.
- Labyrinthe, à savoir pour le jeu : si le corps occupe tout le dédale au départ (`fragments:[{x:0,z:0,r:14,e:0.42}]`), il garde le court chemin 20 fois sur 20 ; parti d’un seul flocon, 16 fois sur 20, car il se contente parfois de la longue route quand il n’a pas exploré l’autre.

## 5. La page et les scènes (vague 2, 12 h 30)
- **Vivarium** (`bl-vivarium.js`, agent C) : `v = BL.vivarium(toile, { monde, graine, fragments, avance|photo, aspect:'gelatine'|'vrai', couleur })` réunit le corps (travailleur), le vrai, la gélatine, la caméra (glisser à deux doigts, pincer, retour), les gestes et la bascule `v.aspect(nom)`. `v.corps`, `v.surEvenement(f)`, `v.pas(dt)`, `v.dessiner()`, `v.ecran(x,z,y) → [px,py]`, `v.plateau(px,py) → {x,z}`, `v.geste(outil, points)`, `v.surcouche(three.Group)` (objets en volume posés sur le plateau, vus au travers de la gelée), `v.sol(texture)` (remplace le bois : carte de France), `v.liberer()`.
- **Scènes** : `BL.scenes.push({ id, nom, phrase, outils:[ids], ouvrir(hote) → s })` ; `hote = { toile, vivarium(options), son(nom, options), message(texte), panneau(element) }` ; `s = { pas(dt), dessiner(), geste?(outil, etat), boutons?:[{nom, icone, f}], fermer() }`. Ids : `nourrir` (C), `labyrinthe`, `rails` (R), `saint-flocon` (vague 3).
- **Coquille** (`index.html`, `bl-coquille.js`, `bl.css`, `construire.mjs`) : agent C. Outils communs : main (malaxer ou tirer), avoine, sel, lampe, ciseaux, gomme.
