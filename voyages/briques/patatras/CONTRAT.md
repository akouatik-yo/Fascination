# La Maison Patatras : contrat
Une page, une globale `MP`, scripts classiques `mp-*.js`, bâtie sur le moteur et le rendu de Fracas (`FC`, `../fracas/fc-*.js`, lecture seule). Unités de Fracas (m, kg, s ; y en haut, x à droite, z vers la caméra). Pas de canon.

## 1. Une machine (JSON, `machines/<id>.js`, `MP.machines.push({...})`)
`{ id, nom, tache, mot, piece, montage:'libre'|'mur'|'porte', decor, objets:[…], liens:[…], depart:{objet, geste:'pousser'|'lacher'|'tourner'|'allumer', dx,dy,dz, force}, but:{…comme FC}, etapes:[{ objet, evenement, avant:s, nom, plan? }], sansFin?:true, reparer:{ manquent:[ids], reserve:{piece:n}, solutions:[[{piece,x,y,z,ry}…]…] }, saboter:[{ deplacer:id, vers:{…}, promesse:'…' }], bravo, ratees:['…'] }`
- `objets` et `liens` au format de Fracas (types de `FC.types` et de `MP.pieces`).
- `etapes` = la suite attendue ; si l'étape suivante n'arrive pas dans son délai et que tout est calme : PANNE à cette étape.
- `montage:'mur'|'porte'` : mécanique plane, z bloqué (Rapier : translation z et rotations x, y verrouillées), profondeur de 0,1 à 0,5 m, caméra de face. `libre` : 3D complète.

## 2. Moteur (mp-moteur.js, mp-pieces.js ; sans DOM, tourne dans Node)
- `MP.pieces[id] = { nom, famille, taille, prix?, reglages:[{id, nom, min, max, pas}], poignees, fabrique → objets/liens Fracas, sens:'d’où ça part, où ça agit' }` : pièces prêtes à poser, FIABLES, avec réglages (longueur, pente, tension…).
- `MP.monter(machine, graine) → m` (monde FC enrichi) : `m.lancer()`, `m.pas()`, `m.etape` (indice), `m.actif` (position et rayon de l'action, pour la caméra), `m.panne` (`{etape, objet, x,y,z, indice}`), `m.pichenette(x,y,z,dx,dy,dz)` (comptée), photos automatiques à chaque étape : `m.revenir(etape)`.
- `MP.eprouver(machine, n) → { reussites, duree, etapes }` : n essais avec de petites perturbations (±2 mm, ±1 %, pas de temps identique). Une machine livrée réussit au moins 19 fois sur 20.

## 3. Rendu (mp-rendu.js, mp-objets.js, mp-decor.js, mp-betes.js)
`MP.scene(canvas) → s` (autour de `FC.scene`) : `s.monde(m, machine)`, `s.dessiner(alpha, dt)`, `s.suivre(m)` (caméra d'action : anticipe la pièce suivante, plans larges et gros plans, ralenti proposé par `s.ralenti` 0,2..1), `s.modele(piece)`. L'oie et la souris : `MP.oie`, `MP.souris` (réagissent aux événements).

## 4. Jeu (mp-jeu.js, mp-atelier.js, mp-maison.js, mp-son.js) — vague 2
La maison en coupe est le menu. Atelier : bac de pièces, poser, tourner, régler, relier par ficelle, essayer, reprise juste avant la panne, sauvegardes `voyages.patatras.*`.

## Ajouts

### P3 (rendu), 2 h 40 — pour P1 (et P2)
- **Tout type inconnu est dessiné à partir de ses `parts`** (planches, laiton, vis) : ce qu'on voit = ce qui cogne. Rien ne te bloque : invente tes types, je les habille ensuite. Un objet peut porter `rendu:{…}` (libre, dans la définition de l'objet) : c'est passé au modèle (longueur, pente, couleur…). Champ `couleur:'#…'` : respecté partout.
- Types que je modèle (centre au milieu de la boîte `taille`, longueur en x, face en +z) — prends ces noms si tu peux : `domino-bois domino-biscuit gouttiere rail entonnoir planche-bascule pied-bascule poulie seau-laiton godet botte ressort balancier boule-billard bille-acier bille-verre engrenage-bois engrenage-laiton roue-aubes soufflet reveil ventilateur aimant spirale catapulte arrosoir bougie eteignoir marteau chariot-bois boite-ressort canne-peche phonographe cage-chute robinet siphon moulin-papier quille-bois boule-quilles bouilloire ballon-ficelle epingle ciseaux grille-pain couteau-beurre pile-livres parapluie train tourne-disque metronome sablier arbalete loupe interrupteur ampoule bouton-rouge plume cloche poids porte-placard console support platine reglette tartine moulin-cafe tasse`.
- Ce que je lis du monde si tu le poses : `o.marche`, `o.ouvert`, `o.niveau`, `o.angle` (rad, pièce tournante animée au rendu), `o.tension` 0..1 (ressort, soufflet, arbalète : comprimé), liens `corde`/`poulie` (`monde`, `monde2`, ou `gorge:[[x,y,z]…]` = points de passage dans l'ordre), `m.actif {x,y,z,r}`, `m.etape`, `m.panne`.
- `etapes[i].plan` : `'large' | 'moyen' | 'gros'` et `etapes[i].ralenti` (0,2..1) : la caméra et `s.ralenti` les suivent ; sinon je choisis.

### P1 (moteur), 2 h 35 — liste et format des pièces (pour P2 et P3) ; cotes exactes dans `mp-pieces.js` dès 3 h
**Échelle** : celle de Fracas (gros jouets). Une bille = 0,30 m de diamètre, un domino = 0,28 × 0,60 × 0,09. Une machine tient dans 12 m × 6 m. Sol (carrelage) à y = 0 ; tables et étagères = pièces fixes. Chaîne lisible : 3 à 5 m par seconde au plus pour une bille, un maillon toutes les 2 à 4 s.
**Poser une pièce** (nouveau champ `pieces` de la machine, à côté d'`objets`/`liens` bruts) : `{ id:'g1', piece:'gouttiere', x, y, z, ry, …réglages }`. L'action va de gauche à droite (+x local) ; `ry:180` la retourne ; au mur, ry = 0 ou 180. `y` = base de la pièce, ou point d'accroche pour ce qui pend. Les objets créés s'appellent `g1.<partie>` (`g1.auge`, `b1.fleau`…) : ce sont ces noms qu'emploient `etapes`, `depart`, `saboter`, `ficelles`.
**Relier** (champ `ficelles`) : `{ id, de:'b1.bout', vers:'l1.anneau', par:[[x,y,z],[x,y,z]…], mou:.02 }` : vraie ficelle sur poulies ; quand `de` s'éloigne, elle tire `vers`. Elle brûle, se coupe, se tend (`l.tendu`). Toute partie de pièce marquée « attache » accepte une ficelle.
**Cliquet** : une pièce armée est tenue FRANCHEMENT (corps fixe) jusqu'à ce que sa détente (touche, angle, poids, niveau, tirée, feu, rotation) la libère. Événement `declenche {id, piece}`.
Pièces (id : départ → effet) :
- *Ça tombe, ça roule* : `bille` ; `boule` (quilles, lourde) ; `dominos` {n, courbe, croissance} poussé → pousse ; `gouttiere` {longueur, pente} ; `zigzag` {etages, largeur} ; `spirale` {tours, rayon} ; `entonnoir` {largeur} rattrape → fait tomber droit ; `trappe` ficelle tirée → lâche la bille qu'elle porte ; `quilles` ; `panier` (attrape, compte).
- *Leviers et poids* : `bascule` {longueur, penche} un poids tombe d'un côté → l'autre monte (tire, pousse, lance) ; `seau` (se remplit → descend, tire sa ficelle) ; `sablier` {duree} se vide → son contrepoids tombe ; `balancier` {longueur, angle} lâché → frappe ; `marteau` effleuré → s'abat ; `cage` ficelle tirée ou brûlée → tombe ; `poids` (fonte, à suspendre).
- *Ressorts* : `botte` {force} pédale effleurée → coup de pied ; `catapulte` {force} → lance dans un entonnoir ; `boite-ressort` couvercle libéré → pousse vers le haut ; `arbalete` → ventouse ; `tremplin` ; `parapluie` → s'ouvre d'un coup ; `grille-pain` {duree} levier baissé → éjecte la tartine ; `reveil` {delai} → sonne et tremble, pousse ce qui le touche.
- *Eau, vent, feu, chaleur* : `robinet` (levier tiré ou poussé → coule) ; `cuve-siphon` se remplit → se vide d'un seul coup ; `roue-aubes` eau ou vent → tourne, enroule une ficelle (treuil) ; `soufflet` écrasé → une bouffée ; `ventilateur` interrupteur → souffle ; `moulinet` (papier) vent → tourne ; `bougie` ficelle au-dessus → la brûle en 2 s ; `bouilloire` chauffée → siffle, jet de vapeur ; `ballon` lâché → monte et tire ; `voilier` (chariot à voile).
- *Roues* : `chariot` {longueur, pente} sur rail, cale ôtée → roule, bute ; `engrenages` {n} ; `ascenseur` à billes {hauteur} (machines sans fin) ; `tapis` ; `grue-aimant` prend une bille d'acier ; `ciseaux` refermés → coupent la ficelle.
- *Fin de cuisine* : `beurrage` (assiette et bras à beurrer), `cloche` ; décor : `etagere`, `table`, `cale`.
**Pour P3** : un modèle par TYPE d'objet, `mp-<partie>` (`mp-bille`, `mp-domino`, `mp-auge`, `mp-fleau`, `mp-botte`, `mp-seau`…) ; `o.taille` et `o.parts` donnent la silhouette, `o.mp` l'état (`{arme, libre, t, ouvert…}`), `m.liens` (type `poulie`, champ `renvois`) les ficelles. `MP.catalogue()` rend tout en JSON.

### P1, 2 h 50 — LE MONDE TOURNE (machine `cuisine`, 20 étapes, 44 s, 20 essais sur 20)
- **Charger** : après les scripts de Fracas (jusqu'à `fc-mecanismes.js`) : `mp-moteur.js`, `mp-pieces.js`, `machines/*.js`. Node : `import { MP, FC } from './charger-moteur.mjs'`. Attendre `FC.pret`.
- **Jouer** : `m = MP.monter('cuisine', 1)` ; `m.lancer()` ; à chaque 1/60 s `m.pas()`. À lire : `m.etape`, `m.reussi`, `m.panne`, `m.actif {x,y,z, r, v, objet, sx,sy,sz, suivant}` (là où ça se passe, la taille du plan, et la pièce suivante à anticiper), `m.evenements` de Fracas plus : `etape {etape, nom, id}`, `declenche {id, piece, quand}`, `libere`, `ressort`, `sonne`, `souffle`, `verse`, `hesite` (le réveil au bord), `beurre`, `panne`, `rearme`, `gagne`.
- **Objets** (P3) : `o.type` = `mp-…` (liste et tailles : `MP.catalogue()`), `o.parts` si composé ; `o.mp` : `piece` (id de la pièce), `genre` (son nom au catalogue), `tenu` 1 = armé, `detendu` 1 = ressort parti, `sonne`, `chauffe` 0/1/2 (grille-pain), `coule` (siphon), `tour` (radians cumulés d'une roue), `beurre` 0..1 et `couvert` (8 octets : 8 × 8 cases beurrées de la tartine, bit u de la ligne w, x puis z local), `rang` (domino). Un objet « fantôme » (chevalet, potence, rail…) est un décor : il ne touche rien.
- **Ficelles** : `m.liens` de type `poulie`, `ficelle:1`, points `ax,ay,az` → `renvois[]` → `bx,by,bz` ; `tendu` 0/1 (sinon elle pend : mou = `longueur − (brinA + milieu + brinB)`), `tension` N, `feu` 0..1 (elle fume), `coupe`. Tirée, une goupille (`mp-goupille`, objet `<ficelle>-goupille`) reste au bout de la ficelle.
- **Flamme et ficelle** : la ficelle doit passer entre 0,1 et 0,5 m au-dessus de la mèche ; 2 s.
- **Retour** : `m.photos[i]` à chaque étape, `m.revenir(i)` (exact), `MP.reprendre(machineModifiee, m, i)` → nouveau monde après avoir déplacé des pièces.

### P1, 2 h 55 — deuxième machine `bonne-nuit` (mur, 12 étapes, 28 s) ; les deux : 40 essais sur 40 avec un tremblement SIX fois plus fort que prévu (±12 mm, ±6 %)
- Nouvelles pièces : `perchoir` (bille tenue par un taquet : pédale, ficelle, ou geste `armer` sur `<id>.taquet`), `godet` {seuil, billes, rebours} gourmand, `roue-poches` {seuil}, `plateau` {seuil, course} (les billes y entrent par la gauche ; `ry:180` pour la droite), `equerre` {bras}, `eteignoir` {course}, `wagonnet` {longueur} (un coup dans le dos, il file et bute).
- Nouveaux types : `mp-taquet mp-godet-gourmand mp-roue-poches mp-carter mp-plateau mp-equerre mp-eteignoir mp-wagonnet mp-gaine mp-goupille`.
- **Came** (mouvement imposé, « bielle, bras » de P2) : `mp.came {pivot, a, duree, rebours?, cumule?}` et le geste `came` : l'objet tourne quoi qu'il porte, revient et se réarme si `rebours`. État : `o.mp.angle`, `o.mp.came.etat` (0 repos, 1 va, 2 attend, 3 revient).
- Détentes : `touche, angle, bouge, niveau, tire, coupee, feu, chaud, tourne, libre, apres {de}, compte {kg, zone}, marche` ; options `tenir`, `delai`, `encore` (réarmée après tant de secondes), `goupille`. Gestes : `lache, arme, came, marche, arrete, coupe, sonne`. Départ : `pousser, lacher, armer, sonner, marche, allumer, tourner`, ou tout geste.
- `m.panne.objet` = `etape.fautif` s'il est donné (la pièce à montrer), sinon l'objet attendu.

### P1, 3 h 10 — film de P3 regardé : bravo. Changements dans `cuisine`
- La fonte et ses poulies basses montent de 0,4 m (elles touchaient la casserole) ; l'assiette, la cloche et le bras à beurrer sont sur un banc (`banc`, pièce `table`, 0,45 m) : la tartine se voit. Le bras pivote maintenant DERRIÈRE l'assiette (réglage `sens`), l'assiette est plus plate (0,14 m).
- `ficelles` à bout fixe : un `mp-piton` (`<id>-piton`) tient le bout ; ce sont désormais toutes des `poulie` avec `renvois`.
- Nouvelles pièces éprouvées : `ciseaux`, `parapluie` (s'ouvre, descend lentement, `o.mp.ouvert` 0..1), `grue-aimant` (prend une bille, la passe par-dessus, la lâche, revient), `ascenseur` avec `sortie:-1`. Une boucle sans fin (ascenseur + zigzag, 3 billes, dans `essais-moteur.mjs`) tourne 20 minutes simulées sans perdre une bille.
- Étapes : `plan` et `ralenti` donnés là où j'y tiens (la noix, la tartine, la ficelle qui fume).
- Réparer et saboter : `MP.aReparer(machine)`, `MP.reparee(machine, i)`, `MP.sabotee(machine, i)`, `MP.sans`, `MP.avec` rendent des machines dérivées. Une solution = `{nom, poses:[{piece…} | {ficelle:{…}} | {ote:'id'}]}`.

### P1, 3 h 20 — catalogue exact (53 pièces, éprouvées libre ET mur, sauf mention)
Réglages : nom=défaut (min..max). Attaches : où nouer une ficelle.
- `bille` : elle roule où ça penche. *Repère* : posée. *Attaches* : bille.
- `boule` : lourde : elle enfonce, renverse, écrase. *Repère* : posée. *Attaches* : boule.
- `dominos` : pousse le premier : le dernier pousse la suite. *Repère* : premier domino, posé. *Réglages* : n=8 (2..30), courbe=0 (-180..180), croissance=1 (1..1.2).
- `gouttiere` : la bille entre en haut à gauche, sort en bas à droite. *Repère* : le haut de la pente. *Réglages* : longueur=2 (0.6..5), pente=7 (2..30).
- `zigzag` : la bille descend de palier en palier. *Repère* : l’entrée, en haut à gauche. *Réglages* : etages=3 (2..6), largeur=1.7 (1.2..3), pente=6 (3..15).
- `spirale` : la bille tourne et descend, ressort dans la même direction. *Repère* : l’entrée, en haut ; l’axe est derrière. *Réglages* : tours=2 (1..5), rayon=0.65 (0.5..1.2), pente=8 (5..14). *libre seulement*.
- `entonnoir` : rattrape ce qui tombe, le rend droit dessous. *Repère* : le bout du bec. *Réglages* : largeur=1.2 (0.8..2).
- `trappe` : une ficelle tirée ouvre le volet : ce qu’il porte tombe. *Repère* : le dessus du volet. *Attaches* : verrou.
- `perchoir` : pédale enfoncée ou ficelle tirée : le taquet tombe, la bille part. *Repère* : le plancher sous la bille (le poser sur une pente). *Réglages* : px=-0.5 (-4..4), py=0 (-3..3), n=1 (1..4). *Attaches* : taquet.
- `quilles` : renversées par ce qui roule. *Repère* : la première. *Réglages* : n=3 (1..4).
- `panier` : garde ce qui tombe dedans. *Repère* : posé. *Attaches* : anse.
- `bascule` : un poids tombe dans la coupelle de gauche : la droite monte. *Repère* : le pied, au milieu. *Réglages* : longueur=2.2 (1.4..4), penche=13 (6..20). *Attaches* : gauche, droite.
- `poids` : pend à une ficelle, tire ou retombe. *Repère* : sa base. *Réglages* : masse=4 (1..12). *Attaches* : anneau, dessous.
- `seau` : plein, il descend et tire sa ficelle. *Repère* : sa base, en position haute. *Réglages* : seuil=0.7 (0.3..1), course=0.9 (0.3..3), douceur=7 (1..20), gouttes=170 (60..300). *Attaches* : anse, fond.
- `sablier` : débouché, il se vide ; à la fin son contrepoids tombe. *Repère* : sous le sac ; le contrepoids est à droite. *Réglages* : duree=5 (2..15), ecart=1 (0.7..3), chute=1.2 (0.4..3). *Attaches* : bouchon, poids.
- `balancier` : lâché, il descend et frappe à droite. *Repère* : l’axe, en haut. *Réglages* : longueur=1.3 (0.7..3), angle=60 (20..100), masse=5 (1..12). *Attaches* : boule.
- `marteau` : effleuré vers la droite, il s’abat. *Repère* : le pied de l’axe. *Réglages* : longueur=0.95 (0.6..1.8), masse=3 (1..8). *Attaches* : tete.
- `godet` : il garde les billes ; au compte juste, il verse tout à droite. *Repère* : le pivot : son coin bas droit. *Réglages* : seuil=2 (1..4), billes=1 (0..3). *Attaches* : bord.
- `roue-poches` : pleine, elle fait un demi-tour et rend les billes en bas à gauche. *Repère* : le moyeu ; les billes entrent en haut, à droite du moyeu. *Réglages* : seuil=4 (1..4), rayon=0.8 (0.7..1). *Attaches* : moyeu.
- `plateau` : au compte juste de billes (elles entrent par la gauche), il descend d’un coup. *Repère* : le haut de son rebord d’entrée. *Réglages* : seuil=4 (1..6), course=0.25 (0.1..2). *Attaches* : dessous, bord.
- `equerre` : on appuie sur son bras de gauche : le bras du haut tire à gauche. *Repère* : le pivot. *Réglages* : bras=0.45 (0.25..1). *Attaches* : haut, gauche.
- `eteignoir` : sa ficelle brûlée ou tirée, il tombe et coiffe la flamme. *Repère* : sa base, en position haute. *Réglages* : course=1.6 (0.3..4). *Attaches* : anneau.
- `cage` : sa ficelle tirée ou brûlée, elle tombe. *Repère* : sa base, en position haute. *Réglages* : course=1.5 (0.3..4). *Attaches* : anneau.
- `botte` : pédale effleurée ou ficelle tirée : coup de pied vers la droite. *Repère* : le sol, sous la botte. *Réglages* : force=1 (0.4..2), px=-0.9 (-3..3), py=0 (0..2). *Attaches* : talon.
- `catapulte` : pédale ou ficelle : la cuillère lance vers la droite. *Repère* : le pied de l’axe. *Réglages* : force=1 (0.3..2), arret=52 (30..80), px=0.5 (-3..3), py=0 (0..2). *Attaches* : cuillere.
- `boite-ressort` : pédale ou ficelle : jaillit vers le haut. *Repère* : posée. *Réglages* : course=0.6 (0.2..1.2), force=1 (0.3..3), px=-0.7 (-3..3), py=0 (0..2). *Attaches* : tete.
- `arbalete` : pédale ou ficelle : jaillit vers la droite. *Repère* : posée. *Réglages* : course=0.7 (0.2..1.5), force=1 (0.3..3), px=-0.8 (-3..3), py=0 (0..2). *Attaches* : tete.
- `tremplin` : renvoie ce qui tombe dessus. *Repère* : posé. *Réglages* : ressort=1 (0.5..1.3), penche=0 (-30..30).
- `reveil` : il sonne, il sautille vers la droite et pousse. *Repère* : posé. *Réglages* : duree=2.5 (1..9), allure=0.75 (0.2..1.2), hesite=0 (0..3). *Attaches* : cle.
- `robinet` : manette tirée ou heurtée : l’eau coule. *Repère* : le bout du bec. *Réglages* : dose=8 (2..20), debit=30 (10..45). *Attaches* : manette.
- `cuve-siphon` : pleine, elle se vide d’un seul coup à droite. *Repère* : sa base. *Réglages* : seuil=0.75 (0.3..0.95), debit=60 (20..90).
- `roue-aubes` : l’eau (à droite) ou le vent (au-dessus) la fait tourner ; son axe enroule une ficelle. *Repère* : le moyeu. *Réglages* : rayon=0.65 (0.4..1.2). *Attaches* : axe.
- `moulinet` : le vent le fait tourner ; son axe enroule une ficelle. *Repère* : le moyeu. *Réglages* : rayon=0.5 (0.3..0.9). *Attaches* : axe.
- `soufflet` : écrasé, il lâche une bouffée à droite. *Repère* : posé, la charnière à gauche. *Réglages* : force=1 (0.4..2), jet=0 (-30..80). *Attaches* : haut.
- `ventilateur` : interrupteur heurté ou ficelle tirée : il souffle vers la droite. *Repère* : posé. *Réglages* : souffle=13 (6..24), ix=-0.8 (-3..3), iy=0 (0..3). *Attaches* : tirette.
- `voilier` : le vent le pousse vers la droite ; il pousse à son tour. *Repère* : posé. *Attaches* : proue, poupe.
- `bougie` : brûle la ficelle qui passe au-dessus, en 2 secondes. *Repère* : posée.
- `bouilloire` : chauffée par une bougie, elle siffle et crache un jet à droite. *Repère* : posée.
- `ballon` : lâché, il monte et tire sa ficelle vers le haut. *Repère* : le nœud. *Réglages* : course=2 (0.5..5). *Attaches* : noeud.
- `chariot` : sa cale ôtée (ficelle), il roule et bute au bout. *Repère* : le dessus du rail, en haut de la pente. *Réglages* : longueur=1 (0.3..4), pente=6 (3..25). *Attaches* : cale, avant.
- `wagonnet` : un coup dans le dos : il file sur ses rails et bute au bout. *Repère* : le sol, à l’arrière du wagonnet. *Réglages* : longueur=1 (0.3..5), pente=0 (0..15). *Attaches* : arriere, avant.
- `engrenages` : la première roue entraîne les autres ; la dernière enroule une ficelle. *Repère* : le moyeu de la première. *Réglages* : n=3 (2..6), rayon=0.35 (0.2..0.6). *Attaches* : axe1, axe.
- `ascenseur` : ses plateaux montent les billes : elles entrent en bas à gauche, sortent en haut (à droite, ou à gauche). *Repère* : le plancher où la bille entre. *Réglages* : hauteur=3 (1..7), vitesse=0.6 (0.2..1.2), sortie=1 (-1..1).
- `tapis` : emporte vers la droite. *Repère* : le dessus, à gauche. *Réglages* : longueur=2 (1..5), vitesse=1.2 (0.3..3). *Attaches* : manette.
- `grille-pain` : plateau heurté ou ficelle tirée : il grille, puis éjecte la tartine à droite. *Repère* : posé. *Réglages* : duree=3 (1..10), portee=1.5 (0.6..3), hauteur=0.1 (-2..1), px=-0.55 (-2..2), py=0.3 (0..2). *Attaches* : manette.
- `beurrage` : la tartine tombe dans l’assiette : le bras tourne et la beurre. *Repère* : le milieu de l’assiette, posée ; le bras pivote derrière. *Réglages* : sens=1 (-1..1). *libre seulement*.
- `cloche` : frappée ou tirée, elle sonne. *Repère* : sa base. *Attaches* : battant.
- `table` : porte les autres. *Repère* : au sol, son milieu. *Réglages* : longueur=4 (1..10), hauteur=2 (0.5..4), profondeur=1.6 (0.6..3).
- `etagere` : porte les autres. *Repère* : son dessus, au milieu. *Réglages* : longueur=2 (0.4..8), profondeur=0.8 (0.4..2).
- `cale` : arrête, guide. *Repère* : posée. *Réglages* : l=0.2 (0.05..3), h=0.2 (0.05..3), p=0.46 (0.05..2), penche=0 (-80..80).
- `grue-aimant` : une bille d’acier arrive contre lui : il la prend, la passe par-dessus et la lâche à droite. *Repère* : l’axe ; la bille arrive à cette hauteur. *Réglages* : longueur=1.1 (0.7..2.5), lache=25 (0..60), duree=2 (0.8..5), rebours=0.6 (0.3..5). *Attaches* : axe.
- `ciseaux` : heurtés ou tirés, ils se referment et coupent la ficelle qui passe entre leurs lames. *Repère* : l’articulation. *Réglages* : longueur=0.7 (0.4..1.2). *Attaches* : anneau.
- `parapluie` : lâché (ficelle), il s’ouvre et descend lentement en tirant sa ficelle. *Repère* : le bout du manche, en haut. *Réglages* : course=2 (0.5..5), lenteur=7 (2..20). *Attaches* : manche, pointe.
- Au mur de préférence : `godet`, `roue-poches`, `plateau`. En libre, une chaîne de quatre billes qui se bousculent n'a tenu que 16 fois sur 20 (une bille saute par-dessus le bord).
- **Plusieurs mondes à la suite** (la grande chaîne) : `g = MP.enchainer({ salles:[{ machine, sortie?:{objet, evenement…}, delai?, traine? }] })` ; `g.lancer()`, `g.pas()`, `g.m` = monde à regarder, `g.i`, `g.evenements` (type `salle`), `g.panne`, `g.reussi`. La salle suivante est montée d’avance (12 ms) et part de son propre geste : aucune erreur ne passe le sas.
- **Machine sans fin** (`sansFin:true`) : les étapes recommencent, `m.e.mp.tours` compte ; pièces à `rebours` (godet, grue-aimant, ciseaux, equerre) et `cumule` (roue à poches) se réarment seules.
- **Leçon** (Rapier) : au mur, une pièce sur un gond ou une glissière n’est PAS verrouillée en z (le gond suffit) ; les deux ensemble bloquent tout. C’est fait dans `_lier`.

### P3, 3 h 15 — LE RENDU TOURNE (machines `cuisine` et `bonne-nuit`, filmées en entier) ; pour la vague 2
- **Scripts, dans l'ordre** : fichiers du moteur, `../refuge/vendor/three.min.js`, `../fracas/fc-rendu-encre.js fc-rendu.js fc-rendu-decor.js fc-rendu-monde.js fc-objets.js fc-objets-suite.js fc-effets.js`, puis `mp-objets.js mp-images.js mp-decor.js mp-betes.js mp-rendu.js`. Modèle : `banc-rendu.html` (`#cuisine`, `#bonne-nuit`). `mp-images.js` = décors peints en base64, fabriqué par `node images-en-js.mjs` depuis `images/decor-*.webp` ; sans lui, papier peint et meubles calculés.
- **Boucle** : `s = MP.scene(canvas)` ; `s.taille(l, h)` ; `m = MP.monter(id, graine)` ; `await s.chauffer(m)` (modèles par tranches) ; `s.monde(m, m.machine)` ; `await s.fondDecor.pret` ; `await s.preparer()` ; puis à chaque image : temps du monde += dt × `s.ralenti` ; `m.pas()` tant qu'il faut ; `s.evenement(e)` pour chaque `m.evenements` ; `s.suivre(m, dt)` (dt réel) ; `s.dessiner(alpha, dt)`.
- **Caméra** : `s.suivre` avant `lancer()` = plan large ; ensuite l'action, puis l'oie et la tâche, puis le plan large. Pour ne pas filmer (atelier, menu) : ne pas appeler `s.suivre`, se servir de `s.camera({x, y, z, l, h, tangage, lacet, coupe})`. Mise en scène par machine : `MP.mises[id] = { <étape attendue>: [{ l (m), r (ralenti), t (plongée), dx, dy, apres, jusque, cible:'oie', geste }], fin:{…} }` ; `etapes[i].plan` et `.ralenti` sont lus d'abord.
- **Modèles** : un par type `mp-…` ; un type inconnu est bâti d'après ses `parts`. `piece.rendu:{…}` et `piece.couleur` passent au modèle : `{biscuit:1}` ou `{points:[a,b]}` (domino), `{noix:1}`, `{verre:1}`, `{billard:1}`, `{acier:1}` (bille), `{cuillere:±1}` (gouttière en cuillère). Vignettes du bac : `MP.modele(type, {taille, couleur, rendu})` → Object3D encré. En plus, pour décorer ou inventer : `arrosoir bouilloire phonographe tourne-disque metronome sablier train pile-livres moulin-cafe tasse loupe plume canne-peche epingle ampoule interrupteur bouton-rouge catapulte porte-placard spirale siphon…` (tailles : `MP.tailles`).
- **Supports** : tout ce qui flotte reçoit seul une patte murale, une équerre ou un pied (`attaches` de `mp-rendu.js`) ; rien à poser côté machine. Le mur du décor vient se coller derrière la machine.
- **Décors** (tous essayés) : libre ou mur : `cuisine entree salon chambre bain bibliotheque grenier cave jardin observatoire` ; mur seulement : `mur` (= `mur-papier`), `mur-atelier` ; `porte` (placard en relief, l'oie devant). Sans `decor` connu, `piece` sert de nom. Ajouter une pièce de la maison : une entrée dans `MP.decors` (soleil, teintes, image, `im:{sol, l}` ou `im:{bas, haut}`).
- **Bêtes** : `s.betes.geste('oie', 'the'|'montre'|'livre'|'sourcil'|'sursaut'|'recule'|'bravo'|'dort'|'allumette'|'debout', durée)`, `s.betes.souris.aller([[x,y,z,pause]…], durée, 'fromage'|'domino'|null)`, `.saluer()`. Rôles par machine : `MP.roles[id] = { oie:{x,y,z,ry,siege,table,fond}, souris:[{quand:'large'|étape|'gagne', t, pts, duree, porte}] }`. Au mur : l'oie est dans son cadre, la souris dans le coucou ; places libres trouvées seules.
- `s.noir` : la nuit de « Bonne nuit » (déclenchée par `eteint`), levée si l'on revient en arrière.

### P1, 3 h 25 — écarts entre ma machine 1 et le papier de P2
Vingt étapes au lieu de 21 maillons, même déroulé, même aller-retour. La bille est retenue par un taquet que le dernier biscuit enfonce (poussée directement, elle ne partait pas) ; la fonte tire le réveil par-dessous, sans ergot ; le wagonnet enclenche une pédale au lieu d'abaisser un levier ; plus de planche inclinée : la tartine se pose à plat dans l'assiette, qui déclenche le bras ; la fin est un coup de cloche. RÉPARER : il manque la fonte et la rigole (3 solutions). Machine 2 : quinze maillons, douze étapes suivies ; pas de coucou côté moteur (P3 l'anime).
Fichiers fabriqués et non commités (.gitignore) : mp-images*.js / bf-*images*.js, *-autonome.html. Il doit exister une commande qui les refait depuis images/ ; l'écrire dans NOTES.md. (2 h 30 → toute la nuit)

### P5, 3 h 35 — pièces de la suite, prêtes (`mp-pieces-suite.js`, chargé partout ; éprouvées au minimum, au défaut et au maximum, libre et mur)
Pour MA et MB. Même usage que les autres. Leur mouvement est IMPOSÉ (rien ne les arrête, leurs ficelles tirent franchement).
- `colonne-sable` {course .7 (.3..1.5), duree 6 (2..15), verse 9° (0..20), hauteur 1, globe:true} : ficelle sur `bonde` (ou touche, ou geste `tirer` sur `<id>.bonde`) → `<id>.socle` descend de `course`, puis penche et `<id>.globe` (6 kg, 0,60 m) roule à droite à la hauteur `hauteur + 0,1` (y poser une `etagere` à `hauteur + 0,06`, pas une gouttière : le globe est trop gros). `globe:false` : pose ta charge. État : `<id>.sable`.mp.niveau 1→0,2.
- `boulon` (fer, comme la bille) ; `fleau-aimant` {longueur 1, course .9, force 1..5, portee .6, duree 1.6, lache .5 ; 9 = jamais} : l'aimant est à GAUCHE de l'axe, à −longueur, 0,2 + course/2 au-dessus de l'axe ; il attrape bille ou boulon au vol, descend, lâche tout droit (peigne), remonte. Un second d'une `force` supérieure, dont la portée couvre l'arrivée du premier, lui VOLE la prise (essai : axes (−1 ; 4,8) `lache:9` et (−0,6 ; 3,5) `force:3 longueur:1.1`). Événement `aimant {id: bille, autre: bras}`.
- `aimant-cache` {course 3, vitesse .5, portee .6, px, py | pedale:false} : ficelle sur `crochet` ou touche → glisse derrière le mur ; les `outil` {genre 0 clé, 1 écrou, 2 clou} qu'il croise se lèvent et marchent derrière lui dans l'ordre. `boussole` {portee, angle} : du fer qui marche près d'elle → l'aiguille tourne, sa `queue` (en bas) part vers la DROITE et tire sa ficelle (premier renvoi à gauche ou dessous). `interrupteur-couteau` {sens} : ficelle sur `loquet` → la `lame` tombe à droite (sa ficelle doit partir vers le haut à gauche). `electroaimant` {tient:'cage1.cage'} : ficelle sur `fil` → il lâche ce qu'il tenait.
- `bielle` {tours 4, periode 1.5, course .9, bielle 1.6, descente .3, montee 1.5, px/py = pédale facultative, tete:[l,h,p]} : ficelle sur `volant`, pédale ou geste `tourne` → la tête (à droite) s'abaisse, va et vient `tours` fois, se relève. Événements `came` (n = tour), `cran` (lancé, puis fini). `regulateur` {mene:'bielle1.volant', seuil rad/s | montee} : boules `mp.ouvert` 0..1 ; à fond, sa `bague` MONTE de 0,45 et tire (ficelle vers le bas).
- `roue-crans` {dents 8, compte 4} : une touche ou une ficelle par coup (ou geste `cran`) → une dent ; au compte, `doigt` descend et tire (ficelle vers le haut). `croix` {n 6, duree 1.2, plat 0|1} : chaque tirée de `fil` → un n-ième de tour, puis verrou (`mp.angle`). Un objet avec `mp.manege:{de:'croix1.croix', rayon, phase, y}` tourne avec elle.
- `montgolfiere` {course 2, vitesse .5, chauffe 3 s, lampe 1, avecLampe} : une flamme (rôle bougie) dessous → elle monte ; cachée → elle redescend. Attaches `sommet`, `nacelle`, `cote`. `mp.gonfle` 0..1. `ecran` {haut, bas, sens} : axe près de la lampe, tringles touchées par la toile (ou ficelles `haut` / `bas`) → deux positions. Réglage : `haut` = y du sommet en fin de course − 0,05, `bas` = 0,5 au-dessus de l'écran (hauteurs relatives à l'axe). Une heure ne dérive pas : positions écrites.
- **Outils pour vos propres pièces** : `MP._P` ({T, parts, ob, R, piece, pedale, tourne…}), `mp.trajet:{cles:[[t, x, y, rz, ry, z]…], boucle?, fait:[[t, gestes]…], rearme?}` et geste `trajet` (mouvement écrit d'avance, repère de la pièce), `MP.mener(m, o, [x,y,z], rz)`, `MP.figer(m, o)`, `MP.detentes[nom]`, détente `etat {champ, min}`, geste `tirer` (la main tire : au `depart` aussi), nouveaux événements d'étape : `came cran entend note mousse bulle pic silence`.
- `banc-rendu.html` charge désormais toutes les machines par leur nom probable (placard promenade chapitre-deux souris presque chaussette debout clair-de-lune marguerite bulle) ; ajoute le tien s'il diffère. Modèles 3D de ces pièces : je les fais (`mp-objets-meca.js`).

### P4 (page, menu, atelier), 3 h 50 — LA PAGE TOURNE (`index.html`, `node construire.mjs`)
- Fichiers : `mp-jeu.js` (écrans, spectacle, sauvegarde `voyages.patatras.*`), `mp-maison.js` (titre, maison), `mp-atelier.js` (atelier, Réparer, Saboter, Copier, leçons), `patatras.css`, `images/jeu-*.webp` → `mp-images-jeu.js`.
- **Une machine apparaît seule dans la maison** : `piece` ∈ grenier observatoire chambre bain bibliotheque entree cuisine salon cave chaufferie (plusieurs par pièce : onglets). Affichés : `nom, tache, mot, bravo, ratees, etapes[].nom` (panne : « <nom> » n’est pas arrivé), `reparer.reserve`, `saboter[].promesse` ; bouton absent si le champ manque.
- **Une pièce de catalogue apparaît seule dans le bac** (famille « Trouvailles » si inconnue ; `famille:'sur-mesure'|'machine'` = cachée). L'atelier se sert de `fabrique(r)` (attaches, `sortie`, `haut`) et des `reglages` (poignées). Ce qui peut lancer une machine : table `MP.atelierOutils.DEPARTS` (à compléter si une pièce nouvelle doit pouvoir démarrer).
- P3 : l'atelier appelle `s.monde` à chaque geste en gardant le décor (il remplace `s.decor` le temps de l'appel) et pose deux `mp-piton` fantômes derrière le mur pour que le décor garde sa taille. Rôles `MP.roles['atelier-libre'|'atelier-mur'|'atelier-porte']` posés par l'atelier.


### MB, 3 h 58 — machine 3 « Presque » livrée (`machines/presque.js`, sans fin, mur, salon)
200/200, tremblement x6 40/40, 3 réparations 20/20, 2 sabotages, une heure simulée : 16 billes au départ et à la fin, 146 déversements (un toutes les 25 s), 0 panne. Pièces d'ici `pq-*` (famille `sur-mesure`). Pour P1/P5 : dans `essais-moteur.mjs`, les tests « reprise à chaque étape » et « mondes enchaînés » attendent `m.reussi`, qu'une machine sans fin n'a jamais (à exclure si `sansFin`). Pour P4 : ajouter `<script src="machines/presque.js">` à `index.html` si la liste est à la main. Pour P3 : la surprise (`m.e.mp.pause` = 8 au 20e déversement) et le sabotage (`m.e.mp.stop` = 'mange' ou 'courroie coupée') sont à jouer par la souris.
(3 h 57) Fracas est terminé et stable : ses fichiers ne bougeront plus cette nuit. Un défaut trouvé chez lui se signale toujours à l'orchestratrice.

### P3, 4 h 10 — habits des machines 3, 4, 5, 8 ; qui habille quoi
- Je prends les types propres aux fichiers `machines/*.js` (placard, presque, promenade, chapitre-deux, et souris, bulle, marguerite, chaussette quand ils existent). **P5 garde tout ce qui est dans `mp-pieces-suite.js`** (dont miroir, loupe, glaçon, coupole, planétaire, télescope et le rayon). Un type sans habit est bâti d'après ses `parts` : c'est déjà présentable, donnez des `parts` et une `couleur`.
- Rôles (`MP.roles[id]`) en plus : `roue:'roue.roue'` (la souris court dedans), `nid:{x,y,z,ry,porte}` (elle habite là), `double:'<id>'` (elle remplace cet objet et suit ses mouvements), `pousse:'porte.d'` (le battant emmène l'oie), `fin:'oeil'` (geste de l'oie à la réussite), `oie:null` (pas d'oie). L'oie sait aussi `oeil` (un seul œil s'ouvre).
- Placard : les battants du décor s'effacent quand ceux de la machine partent. Machine sans fin : la caméra suit un tour, puis reste en plan large.
- Images par seconde : les objets `fixe` sont fondus et leur ombre figée (`s.figer`, automatique) ; déplacer un objet fixe dégèle seul ; l'atelier peut mettre `s.sansFiger = true`. Évitez `s.ombreSale`-er à la main sauf si un décor bouge.

### MB, 4 h 10 — machine 7 « La Souris » livrée (`machines/souris.js`, mur, atelier)
200/200, x6 40/40, 3 réparations 20/20, 2 sabotages, environ 22 s. Pièces d'ici : `ms-trou`, `ms-assiette`, `ms-drapeau`, `ms-aimant` (le `aimant-cache` de P5 réduit à des traits de craie : on ne le voit pas), `ms-folle`. Pour P3 : sabotage « aimant trop fort » = tous les outils en procession et boussole affolée (l'atelier qui se lève peut être joué en plus). Planche : `nuit2/patatras/MB/planche-souris.jpg`.
- **P5, un défaut dans `mp-objets-meca.js`** (4 h 12) : `s.rayon` existe déjà dans Fracas (c'est une FONCTION, le lancer de rayon du doigt) ; `L.length` y vaut son nombre d'arguments, donc les vieux segments de lumière ne sont jamais cachés (ils restent même dans la machine suivante). Renommer en `s.traitsR` suffit. Et l'édredon : fondre ses coussins en moins de faces si possible (« Debout ! » est à 270 appels, 280 000 triangles ; cible 250 et 250 000).

### S (son), 4 h 15 — `mp-son.js` est là (P4 l'a déjà branché)
- `MP.son` : `allumer(on)` (depuis un toucher ; muet avant) · `lancer(m)` au geste de départ (remet l'orchestre à zéro) · `evenement(e, m)` pour chaque `m.evenements` (**passer `m`** : matière, pièce) · `image(m, dt, ralenti)` à chaque image jouée (roulements, ficelles, gouttes, sonneries, musique) · `pause(bool)` · `taire()` en quittant · `commande(nom, p)` (mêmes noms que `FC.son`) · `oie('honk'|'soupir'|'ronfle'|'sursaut')` · `souris()` · `suspense(bool)` si l'écran veut le forcer.
- La musique se débrouille seule d'après les évènements : `etape` (un instrument de plus, neuf au plus), `hesite` ou attente longue (suspendue, trémolo), `gagne` (conclusion, oie, souris), `panne` (se dégonfle), `silence` (tout coupé net).
- Lames : `sonne` avec `note` (entier : degré pentatonique de sol). Notes : évènement `note` avec `hz`.
- `FC.son` n'a plus besoin d'être allumé quand `MP.son` est là. Un seul moteur (`MOTEUR_SON.page`), 17 voix + 7 nappes au plus.

### P4, 4 h 35 — état de la page
- 12 machines s'ouvrent depuis la maison ; Réparer, Saboter, Copier s'ouvrent pour toutes. Réparer : une pièce posée à moins de 0,6 m de sa place d'origine s'y remet (même id), une ficelle entre les mêmes bouts reprend son chemin ; « Juste avant » = `MP.reprendre`.
- Pour qui ajoute des pièces : sans vignette, la pièce montre une roue dans le bac (`images/jeu-p-<id>.webp` la remplace). `familles` connues : eau vent fluide son decor levier roue ressort roule cuisine lumiere (les autres : « Trouvailles »).
- Aucun défaut de Fracas vu depuis la page.
