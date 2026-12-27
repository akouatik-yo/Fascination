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
- **Plan de la maison** (bouton maison en jeu) : quatre étages, les décors peints en vignettes, les étoiles. Un livre ouvert arrête le monde.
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
