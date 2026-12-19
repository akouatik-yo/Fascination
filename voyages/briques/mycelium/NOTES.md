# Le Mycélium — notes de l'atelier (interface, lieux, intégration)

Second temps du module (19/12/2026). Le moteur de rendu (colonisation, combat, rêverie) est écrit à part dans `moteur/` ; ce dossier contient l'interface et les scènes 2D.

## Fichiers
- `index.html` : interface (onglets Colonie, Lieux, Couleurs, Options ; aide ; plein écran ; veille), hôte des six lieux. Le bloc `<!--MOTEUR-->` désigne le moteur chargé.
- `myc-bouchon.js` : bouchon du moteur (Canvas 2D, même API `MYC`), pour développer sans le moteur. N'est plus chargé une fois le moteur branché.
- `fk.js` : mini-boîte à outils partagée avec Fascinations (calques, bruit, sons).
- `scene-ronds.js`, `scene-reseau.js` : ronds de sorcières et forêt souterraine, repris de Fascinations tels quels (textes sourcés conservés).
- `scene-souche.js` : la Souche (volume de bois 80×80×40, deux espèces, trois coupes), reprise des archives ; sans la boîte à musique ni la promenade des lanternes.
- `scene-reverie.js` : décor de la clairière (toile 2D sous le moteur, fondue en « écran » avec lui) et spectacle de 13 min 30 en onze chapitres, qui envoie des gestes au moteur.
- `construire.mjs` : `node construire.mjs` → `mycelium-autonome.html` ; `--brancher` réécrit le bloc MOTEUR de `index.html` vers `moteur/` (myc-glsl, myc-sim, myc-rendu) quand ces trois fichiers existent.
- `images/` : six cartes de lieux (issues de l'unification « Mycorhize », générées lors de duels sur arena.ai), réduites à 340 px.

## Choix du commanditaire appliqués
Fond noir pur (vitre d'écran en option dans Couleurs) ; ouverture en ambiance Forêt ; plein écran : l'interface s'efface après 4 s et revient au toucher ; après colonisation l'écran reste moisi (aucune remise à zéro automatique, bouton « Renaissance » dans Options).

## Contrat avec le moteur utilisé par l'hôte
`MYC.creer(canvas, {qualite, ambiance, mode, duree, graine})` ; `pas`, `dessiner`, `semer(x,y,espece)`, `nourrir(x,y,r)`, `tracer(pts)`, `gratter(pts)`, `onde(x,y)`, `regler(cle,val)` avec les clés `ambiance`, `duree`, `vitesse`, `son`, `etat()`, `redimensionner(w,h)`, `photo()` (Blob ou promesse), `exporter()/importer()`, `sur('fin')`, `detruire()`.
Hypothèses de l'hôte : coordonnées et tailles en pixels du canvas (canvas = taille CSS × dpr plafonné à 1,5) ; `espece` = 0 à 3 (Mucor, Laccaria, Penicillium, Fusarium) ; le canvas du moteur est créé neuf à chaque lieu ; en Rêverie le canvas du moteur est superposé au décor en mode « screen » (il doit donc rester noir là où il n'y a rien).

## Fragile / non vérifié
- Rien d'essayé sur tablette ; son non écouté ; veille (Wake Lock) non essayée.
- Les scènes 2D (prairie, forêt) sont reconstruites (état perdu) si l'écran change de proportions de plus de 12 % ; le moteur, lui, recopie sa colonie.
- Forêt en portrait étroit : arbres très grands (la scène d'origine est pensée en paysage).
- Le spectacle de la Rêverie dépend des gestes du moteur (`semer`, `onde`) ; aucune synchronisation sonore.
- Souche : matière = image de bois spalté (images/lieu-bois.webp) ; placage (prélever, ouvrir comme un livre en miroir, export PNG) et « Jouer la souche » (ligne de lecture simple, une note par ligne noire croisée). La boîte à musique complète des archives (≈290 lignes) et la nuit des lanternes ne sont pas reprises.
- Prairie : cinq expériences guidées (naissance, rencontre, arc épargné, sol pauvre, sol riche), effet des anneaux lent à voir : non jugé en détail.
