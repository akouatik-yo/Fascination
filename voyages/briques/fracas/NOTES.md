# Fracas : notes

Un canon, des boules à caractère, quinze pièces à résoudre (`niveaux/`), huit salles à raser (`niveaux-armageddon/`), un atelier et un cinéma.
Interfaces : `CONTRAT.md`. Conception des niveaux : `NIVEAUX.md` (les fichiers `niveaux/*.js` font foi).

## Construire et contrôler
    node construire.mjs                       # index.html et fracas-autonome.html
    node ../attente/autonomes.mjs fracas      # ensuite : pose l'écran d'attente sur la page autonome
    node images-en-js.mjs                     # après tout changement dans images/ (fabrique fc-images.js)
    node essais-moteur.mjs                    # moteur et réactions
    node essais-niveaux.mjs tout [--ecrire]   # toutes les solutions, réglages décalés, stratégies bêtes (ESSAIS.md)
    node essais-atelier.mjs                   # atelier, Armageddon, tirs filmés

`#<id>` dans l'adresse (`#anniversaire`, `#aquarium`…) ouvre un niveau sans passer par l'écran titre.

## Parcours du joueur
- **Écran titre** (`fc-accueil.js`) : La maison de tante Odette, Armageddon, L'atelier, Cinéma. Tant qu'il couvre tout, le monde attend et la
  scène n'est retracée que toutes les 0,4 s.
- La toute première fois, « La maison » ouvre directement le niveau 1. Aucun texte d'aide : la molette frémit, BIM respire, une main
  dessinée glisse une fois sur la molette. Tout cesse au premier tir (`voyages.fracas.tire`).
- **Le livre des chapitres** (menu de gauche, « Niveaux »). Un livre ou une feuille ouverte arrête le monde.
- La page de carnet se colle au coin qui cache le moins de choses.

## Choix à connaître
- **Étoiles d'Armageddon** : une à 55 % démoli, deux à 85 %, trois à 93 % avec un tiers des boules au plus. Les Tours, très fragiles,
  demandent 97 % en deux boules (`etoile3` dans la salle). Calibré sur des parties qui visent un objet au hasard : avec la moitié des boules,
  elles atteignent 90 % une fois sur deux ; avec un tiers, 93 % reste rare.
- **Onomatopées** : un mot qui en recouvrirait un autre se pousse à côté ; le même mot au même endroit n'est pas répété.
- **Vignettes de l'atelier** : chaque modèle est photographié hors écran par le rendu du jeu, un par image, puis gardé en mémoire
  (`fc-atelier.js`). Le verre, qui dans le jeu regarde à travers le décor, a pour la photo une matière teintée simple.
- **Solveur** : il arrive qu'un tout petit éclat prenne une position non finie ; `fc-moteur.js` le retire aussitôt (sans cela le monde plantait,
  vu à Armageddon, salle de la radio).
- **Fichiers dans l'APK** : `<input type="file">` ouvre le sélecteur de documents d'Android (`MainActivity.onShowFileChooser`), sans permission
  de stockage ; `android/stubs/android/webkit/WebChromeClient.java` sert à compiler contre l'API 16.

## Contrôlé (24/12)
- Les quinze solutions principales jouées aux commandes de la machine (molette, bande, potentiomètre, creuset, BIM) par touchers simulés, à
  1280×800 et 844×390, avec à chaque fois un tir bête puis son annulation (état identique).
- `essais-niveaux.mjs tout` (toutes les solutions réussissent), `essais-moteur.mjs` 68/68, `essais-atelier.mjs` 116/116.
- Au premier tir : aucun programme graphique compilé en plus, 2 à 33 ms pour le tir, pas de simulation de 33 ms au plus (machine de construction).
- Parcours du robot « Fracas » et « Cherche et trouve » (`briques/journal`) : ouverts à blanc, toutes les étapes trouvées.
- `verif-limites` : rien au-delà de 4096.

## Non vérifié
Rien sur tablette ni téléphone réels (cadence, chaleur, son à l'oreille, sélecteur de fichiers Android, KHR_parallel_shader_compile absent ici).
Les mesures en navigateur sont faites en rendu logiciel : elles ne disent rien de la fluidité.

## Chapitres, rail et arsenal (26/12)
- **Huit chapitres de dix** (`chapitres.js`), écran `fc-chapitres.js` (tout ouvert par défaut, `voyages.fracas.tout-ouvert`). Chapitres 1 et 2 complets.
- **Modes sur rail** (`fc-moteur-modes.js`, à charger APRÈS `fc-moteur.js`) : agilité et Armageddon. Le plateau tourne en emportant tous les corps d'un
  bloc ; une boule qui n'a rien touché file droit. La platine est faite de lames croisées (un cylindre laissait tomber les quilles du bord).
- **Armageddon** : douze armes (`fc-armes.js` : modèles, jets, foudre ramifiée, traînées du laser), pièces « sages » dessinées par instances,
  300 pièces au plus ; la machine se replie pour laisser voir le rail ; chrono et médailles.
- **Trajet** : tout le vol jusqu'au premier contact, demandé au moteur physique (écart mesuré : nul). **Netteté et cadence (v12)** : voir plus bas.
- **Tiroir** à munitions et arsenal (`fc-tiroir.js`), fusions montrées avant de fondre. Bouton **Mesurer** (`fc-mesure.js`) : page autonome seulement, absent d'`index.html`.

## Fluidité (v12, 27/12)
- La toile reste à la taille de l'écran ; la scène est calculée à 1 / 0,87 / 0,76 / 0,68 / 0,60 puis agrandie aux bords raffermis (`FC.remontee`).
  Plus de retour à la pleine définition « au repos » (il coûtait la cadence, et réallouait toutes les cibles).
- Juge `QUALITE` : descend au-delà de 36 ms de médiane, toutes les 2 s ; départ à 0,76 sur écran tactile ; muet tant que l'affiche couvre la scène.
- Foule d'Armageddon : `FC.estVerre` (la forme de verre était refabriquée pour chaque pièce à chaque image) ; boîtes à 44 triangles (`G.simple`),
  mêmes tirages que les fines.
- Ombre portée : une image sur trois quand rien ne bouge.

## Fluidité, deuxième passage (28/12)
Mesures de départ sur la tablette : 50 ms au casse-tête, 65 à 67 en Armageddon ; de 1,00 à 0,60 de définition, il restait 27 à 34 ms qui ne
dépendaient pas des points : des triangles et des appels de dessin. Tout ce qui suit est commandé par `fc-allege.js`
(`FC.allege`), que La Maison Patatras ne charge pas : elle garde l'ancien chemin des fichiers communs `fc-rendu*.js`.
- **Grain** (`G.grain`, `pans`, `pasCourbe`) : une courbe n'a que les pans qu'il faut pour s'écarter de 3 mm au plus de l'arc (un tiers de point), 6 mm en
  foule, 0,3 unité au pupitre. Les normales restent lisses. Un modèle neuf peut demander autant de pans qu'il veut : c'est un maximum.
- **Modèle uni** (`unir`) : toutes les pièces mobiles visibles en un seul appel (attribut `aP`, matrices dans `uPiv`, 24 au plus) plus le contour. Les pièces
  cachées au départ (bras, bouches de rechange) restent à part. `FC.copierModele` relie la copie (`FC.reunir`). Boîte englobante : celle du repos ;
  appeler `updateMatrixWorld(true)` avant `Box3.setFromObject`.
- **Foule** (`FC.foule`) : aussi les verres, les seaux vides, les éclats de tous les niveaux, et les pièces mouillées, en feu, gelées (état par
  instance : `iE1`, `iE3`, `iGr`, définition `FOULE`). `FC.jumeau(m)` : un matériau à part pour les instances, sinon three recalcule la clef du programme.
  Couche 4 = ombre des pièces en foule. Bouffées, jets, balles : `volee()` dans `fc-armes.js`, un appel par image dessinée.
- **Bords** : sous le palier 0, plus d'échantillons multiples (la carte de la tablette les paie 10 à 13 ms, autant à 2 qu'à 4). Le lissage traite aussi les
  traits fins (`uFort`), et un trait ne descend pas sous 0,8 point (`uFin`), sinon il se hache. Pas d'accumulation d'image en image : traînées à la casse.
- **Passes** : fumées et eau relues seulement là où il y en a (`F.zone`), rien si l'air est vide ; flaques cachées si la table est sèche ; ombre une image sur
  deux ; image du décor raffermie une fois (`raffermir`) au lieu de cinq lectures par point ; une seule octave de hachures lue quand l'autre ne compte pas.
  Le décor en image fixe a été écarté : la caméra dérive sans cesse.
- **Arrêts** : les premiers tirs fabriquaient le modèle de la boule, les onomatopées (toile et texture), des programmes et les bruits. Tout se
  prépare sous l'affiche (`prechauffer`, `preparerMots`, `FC.son.preparer`, `s.amorcer`), l'image du décor est décodée hors du fil, et le jeu
  s'arrête pendant l'ouverture (`enCharge`).
- **Comptes** (avant → après, une image) : aquarium 351 → 102 appels, 544 000 → 292 000 triangles ; pièce montée 354 → 66 et 1 215 000 → 362 000 ; en
  destruction 395 → 74 et 1 029 000 → 264 000 ; La centrale en feu 547 → 100 et 1 202 000 → 373 000. Processeur ici (deux pas de physique) : 2,8 → 1,6 ms,
  3,9 → 1,7, 7,4 → 4,5 dont 2,6 de physique, à laquelle on n'a pas touché. **Rien de tout cela n'est mesuré sur la tablette** : c'est le rôle du banc 2.
- « Mesurer », banc 2 : ms par image, puis processeur en physique + mise à jour + dessin ; « plancher » = presque sans points ; dernière ligne = réglage automatique.
- Niveau 32 : une fiole déplacée, une fiole ajoutée, première solution recalée ; viser le but ou le centre perd, solutions décalées 40/40.

## Retours après dix niveaux (28/12)
- Tiroir : il s'ouvre au lever du doigt, et le `click` fabriqué ensuite par le navigateur tombait dessus (il se refermait, ou remettait la même munition). Il est ignoré (`fc-tiroir.js`). Étagère et coupelle de la munition en main supprimées.
- Mémoire : chaque niveau laissait sur la carte pupitre, voie, décor, cordes et modèles. `FC.jeter` et `FC.libererModeles` les rendent. Carte perdue : la page se relance sur le niveau en cours. La cause du plantage sur tablette n'est pas prouvée.

## Netteté retrouvée (v13, 28/12)
- Cause du « baveux » et des traits hachés : calcul à 0,76 sans échantillons multiples, agrandi deux fois (remontée raffermie à 0,6, puis le navigateur de 1871 à 2000 points). Au banc (caméra décalée d'un point en 8 pas, référence en définition double), la définition compte bien plus que les échantillons ×4.
- Palier haut : toile de l'écran (2000×1200), calcul 1,00. Puis 1871×1123, puis 0,87 ; Armageddon seul descend à 0,76. Caméra posée (la dérive faisait scintiller les traits). Réglages dans `fc-allege.js` ; La Maison Patatras garde l'ancien chemin.
- Pas mesuré sur la tablette : le palier haut est estimé à 47 ms au casse-tête (le juge redescend alors à 1871×1123, 43 ms mesurés).

## Menus communs (`fracas-menu.js`, brique `../menu`)
Deux ronds ; peau « encre » en bande dessinée (papier jaune, trait noir, ombre pleine : règles en fin de `fracas.css`).

**Restent à l'écran (exceptions au contrat)** : la page de titre ; le pupitre du canon entier (munitions, creuset, molettes, BIM, et ses leviers
« retour » et « tortue », qui font partie de la machine et doublent « reculer » et « vitesse ») ; le titre, les buts, les « Z », le chrono du rail,
le compteur de dégâts ; les panneaux de fin et la facture ; à l'atelier, la palette et la barre de l'objet choisi. Menus ouverts, tout cela
s'écarte (variables `--mn-*` ; le pupitre par `M.ecarter`, sans recadrer la scène).

| ancien | nouveau |
| --- | --- |
| bouton « La maison » (haut droite) | gauche « Niveaux » ; chapitres aussi dans le Plan |
| bouton « Le carnet » | gauche « Carnet » |
| bouton « Le son » | haut « son » |
| bouton « Recommencer » | bas « Recommencer » |
| « Maintiens : avance rapide ▶▶ » | haut « avancer » (paraît quand on attend une sonnerie ; un toucher) |
| levier « retour » (reste) | aussi haut « reculer » (paraît s'il y a un tir à annuler) |
| levier « tortue » (reste) | aussi haut « vitesse » (Tortue × 0,25, Lièvre) |
| « Tout ouvrir » du livre des chapitres | Réglages « Tous les chapitres ouverts » |
| pincer, double toucher (restent) | aussi haut grossir, rapetisser, recentrer |
| niveaux voisins (seulement à la fin d'un niveau) | haut précédent, suivant |
| rien | haut pause, temps passé, photo, cacher |
| bouton « La facture ! » du compteur | bas « La facture ! » |
| pupitre « CHANGER » (reste) | aussi bas « Munitions » / « Arsenal » |
| toucher le titre (reste) | aussi bas « But » |
| atelier, barre du haut : Essayer, ↶, ↷, Lier, But, Boules, Décor, ✕ | bas : Essayer, Annuler, Refaire, Lier, But, Boules, Décor, Quitter |
| atelier « Fichier » | gauche « Montages » (la fenêtre d'avant) ; « Garder » liste aussi les montages |
| « ✎ Retour à l'atelier » (à l'essai) | bas « Retour à l'atelier » |
| cinéma ✕, ⏭ | bas « Quitter », « À moi » ; haut suivant, précédent, pause, vitesse |
| « ● Mesurer » (page autonome) | gauche « Expert » → « Mesurer la fluidité » |

Scènes du plan : les huit chapitres (première case non réussie ; `bains` du plan = `bain` de `chapitres.js`), `atelier`, `cinema` (séance lancée
sans le dialogue). Retour d'Android : bulle, feuille, puis tiroir, carnet, fenêtre, facture, livre des chapitres, séance.

