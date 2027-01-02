# Journal d’essai (brique `journal`)

Relevé de ce qui se passe quand on essaie l’application, pour le lire ensuite sans l’appareil : `journal.js`.
Et les essais, automatiques ou guidés : `essais.js` (robot), `essai-*.js` et `essais-parcours.js` (fiches, pilote, parcours), `essai-atelier.mjs` (ici, sans personne).

## Mise en place
`VOYAGES_JOURNAL=1 node voyages/outils/app/assembler-app.mjs`, puis construire l’APK comme d’habitude. Le script est posé en tête de la boutique
et de chaque module (`data-module`, `data-version`). Sans la variable, l’assemblage est identique octet pour octet.
`VOYAGES_ASSEMBLER_OUT=/dossier` assemble ailleurs (essais).

## Ce qu’on voit
Pastille orange (déplaçable, elle s’écarte des boutons) : Signaler un problème, Essais automatiques, Exporter depuis le dernier export (par défaut) ou tout,
Vider, Arrêter / Reprendre. Personne n’a à vider : l’heure du dernier export est gardée, et l’export sépare les séances (un lancement, ou 30 min sans rien).
L’export est un HTML autonome : signalements, tableau par module, pires moments, détail par visite, captures, JSON (`#donnees`).

## Choix techniques
- **Le piège du noir** : un canevas WebGL sans `preserveDrawingBuffer`, lu plus tard, est noir (constaté sur chaos, îles, lave, herbier, nimbus, ruche).
  Les méthodes de dessin des prototypes WebGL sont enveloppées ; le premier dessin d’une « fenêtre » de deux images déclenche une micro-tâche
  qui recopie le canevas dans la même tâche. `getContext` n’est pas touché.
- **Captures** : canevas, images et vidéos visibles recomposés ; les boutons et titres en cadres. Le reste du HTML (fonds CSS, fiches, voiles)
  n’apparaît pas.
- **Magasin** : travailleur (depuis un blob) + IndexedDB, origine `file://` commune à la boutique et aux modules ; repli sur le fil principal,
  puis en mémoire (le fichier exporté dit lequel). Images : 30 Mo au plus, 60 anomalies par module, les plus vieilles d’abord, jamais les signalements.
- **Boutique et module ouverts ensemble** : le module (iframe) se signale par `postMessage` ; la boutique se tait tant qu’il est là.
- **Indices** : figée = grand canevas, image inchangée 8 s, page visible, pas de pause ni de panneau reconnus. Noir = pixels à (0,0,0) exact :
  total ≥ 97 % pendant 2 s, partiel = 25 points de plus que d’habitude. Sans effet = appui sur un bouton sans changement dans la page.
- **getError** non échantillonné (il force une synchronisation). Les liaisons et compilations ratées sont prises quand le module les demande,
  ou 5 s après la liaison.
- **Sûreté** : tout est protégé ; au deuxième échec interne, le journal retire la pastille et les enveloppes de dessin.

- **Navigation** : `visite.parcours`, une étape par changement de lieu, d'onglet, de banc, de scène affichée ou de spectacle, avec durée, touchers et boutons
  utilisés. Lue dans la page toutes les 0,7 s environ, sans rien demander aux modules : le nom d'une scène est celui du plus grand titre visible.
  L'export donne le temps par module, par expérience, puis le parcours pas à pas.

- **Mesures par étape** : `etape.m`, comptes complets (images/s médiane et 5e centile, pire image, à-coups, gels, attentes de compilation, de textures
  et de relecture, tâches longues et scripts en cause, qualité et définition au début et à la fin, son). Ce qui suit un toucher appartient à l’étape qu’il
  ouvre : le gel d’un onglet est compté dans la scène d’arrivée. Un gel sans attente ni tâche longue vient du processeur graphique ou d’Android.
- **Contexte rendu par le module** (`loseContext()` appelé par la page) : compté (`contextesRendus`), jamais annoncé comme une panne.
- **Son** : contextes audio suivis à leur création, écoute branchée à côté de la sortie. `manque` : son qui n’a pas été joué (horloge audio en retard) ;
  `ruptures` : `playbackStats`, si le navigateur les donne ; `arrets` : contexte arrêté sans que la page l’ait demandé. Un module peut exposer
  `window.VOYAGES_SON_MESURES` (objet ou fonction, moins de 1 500 caractères en JSON) : il est joint tel quel.

- **Lecture du visage** (La Grimace, orchestre) : `window.VOYAGES_VISAGE_MESURES` (moteur choisi, durée d'une lecture, retard, lectures par seconde,
  carte contre processeur) est recopié dans `visite.mesures.visage` dès qu'une lecture a eu lieu, et s'affiche avec les mesures de la visite.

## Essais automatiques

### Les expériences et leurs étapes
- Source : `plan/experiences.json` (1 690). Ajouts de dernière minute : `plan/ajouts.json`, même forme. **Aucune liste d'étapes à la main.**
- `essai-fiches.mjs` (le lecteur) → `essai-fiches.js`, compact, fabriqué par l'assembleur. Fiche : `[clé, nom, type, juge, lourd, consigne?]`.
- `essais-parcours.js` fabrique quatre groupes : les **douze parcours**, « yeux et oreilles », « en plus » (gestes), et les **preuves**
  (toutes les expériences, une fois chacune ; repliées dans l'application). Chaque étape porte `mesures` : un seul propriétaire par mesure.
- `node essai-controle.mjs [liste]` : doublons, expériences sans étape, durées. À lancer après tout changement.
- `essai-pilote.js` : joue UNE fiche par les menus communs et rend passe / échoue / à vérifier (le même à l'atelier et sur la tablette).
  `window.VOYAGES_JEU` y est lu dans les modules sans les toucher.
- **À l'atelier** : `node briques/journal/essai-atelier.mjs <module>|tout [--types] [--secondes 60]`, puis `bilan`. Reprend où il s'est arrêté ;
  état, photos et rapport.html dans `VOYAGES_ESSAIS_DIR` (défaut `~/voyages-essais-atelier`). Les gestes propres à un module (fiches `x/`) y restent « à vérifier ».

### Sur l'appareil
- Le **robot** vit dans la boutique, le **pilote** dans la page affichée (`postMessage`). Position écrite avant chaque étape : page morte = « plantage », on continue ;
  séance arrêtée = reprise à la même étape. Dix minutes au plus (les consignes à la personne ne comptent pas).
- **Profil d'essai jetable** (`essai-profil.js`, en tête de chaque page) : tant que l'essai court, `localStorage`, IndexedDB et caches portent le préfixe
  `essai~`, aucun fichier n'est écrit, sauf ceux des outils d'essai (`voyages-essais-…`, `voyages-journal-…`, `remarques-…`). Le profil de la personne n'est ni lu ni modifié ; à la fin seul le préfixe est jeté. Les Workers qui ouvriraient
  eux-mêmes une base échapperaient au préfixe (aucun module ne le fait aujourd'hui).
- **Page rechargée** pendant une étape (Grenier : changer de réseau) : le robot voit le nouveau « load » du cadre, note « rechargée », rouvre à l'étape suivante.
- **Fracas, Grenier** : le pilote attend la fin du démarrage du jeu (`FC.jeu.pret`, `GR.page.ouvert`) avant de demander un niveau.
- **Bouton orange** (`../remarques`) à la place de la pastille pendant les essais : `ou` reçoit module, essai, étape, expérience.
- **Seuils** : 24 i/s tenues = vert ; 18 à 24 = orange ; dessous = rouge ; arrêt de plus de 0,5 s = signalé (orange).
- **Doigts de synthèse** : si l'élément touché est remplacé, la suite va à ce qui est sous le doigt.
- **Micro** : refusé pendant les étapes du robot, rendu pour les étapes à la personne qui en ont besoin.
- **Pont Android** : `outils/app/android/essais/PontEssais.java`. Sans lui : touchers de synthèse, captures recomposées.
- **Remise à neuf** : `SERIE_ESSAIS` (14), en tête de `journal.js`.

### Crochets posés
`body[data-scene]` (`menu.js`, `mn-plan.js`) ; évènement `voyages-export` (`socle/exporter.js`, qui n'écrit rien en profil d'essai) ; preuve par variable et
`VOYAGES_JEU` dans le pilote de fiche.

### Le manoir (branché)
Avec `VOYAGES_JOURNAL=1`, l'assembleur pose `window.VOYAGES_LIEUX` (lieux et vues des pièces emportées). Deux parcours : 101 « mesures » (robot : passages,
rêves, expériences, quatre lieux en volumes, puis chaque vue ; dix minutes, reprend à la même étape ; table « Le manoir » dans l'export) et 102 « à toi ».

### À brancher à la construction
0. **Manoir sans couture** (`../../manoir/SANS-COUTURE.md`) : pour CHAQUE expérience, jouer le passage lieu → expérience → lieu et relever : temps avant la
   première image juste, aucune image noire, écran de chargement vu ou non (il ne doit paraître qu'après 1,5 s), vue retrouvée au retour. Dans tout ce que lit
   la personne : des lieux et des expériences, pas des « modules ».
1. Tour du manoir et de l'île : poser `window.VOYAGES_LIEUX` (le contenu de `voyages/manoir/lieux.json`, par l'assembleur) ; le parcours se fabrique
   alors si `DM.aller` existe. Écrire les vraies étapes : 28 lieux, portes, passages secrets, plan par étage, carnet, scènes finies, manette dans les volumes.
2. Les 3 fiches `application/x/manoir-*` : les rattacher à ce tour (aujourd'hui réservées, sans étape).
3. Entrée par l'objet de la boutique et retour d'Android : à revoir quand le manoir porte les modules (rien n'est écrit en dur, on ouvre par le dossier).
4. Bouton orange : `REMARQUES.installer` change d'hôte à chaque appel ; le robot le repose à chaque étape. Rien à changer dans la brique.
5. Nouvelles expériences des derniers ajouts : `plan/ajouts.json`, puis `essai-controle.mjs`.
6. Vérifier `VOYAGES_JEU` sur Badaboum, Patatras, Grenier, Cherche (noms lus dans le code, jamais essayés) ; Feu n'a pas d'objet de jeu connu.

## Coût (rendu logiciel, avec et sans en alternance)
Durée moyenne d’image : écart dans le bruit sur chaos, lave, nimbus, herbier. Temps de script : + 0,4 à + 1,8 ms par image, presque tout dans la
recopie du canevas (elle attend la fin du rendu). Sur les îles (1 image/s en logiciel), la recopie dure le temps d’une image entière et la moyenne
monte d’environ 13 %. L’intervalle s’allonge quand la recopie ou les images sont lentes. Sur l’appareil, chaque visite note `relectureMs`.

## Vérifier
`VOYAGES_JOURNAL=1 VOYAGES_ASSEMBLER_OUT=/dossier node outils/app/assembler-app.mjs`, puis `VOYAGES_WWW=/dossier node verif-essais.mjs`
`isole` (profil d'essai, bouton orange, reprise) | `captures` | `blanc 3 …` | `jouer <n> [allure]` | `natif 5 9` | `pannes` | `purge`.
`node essai-controle.mjs` (sans navigateur). `node verif-journal.mjs pannes | sains [modules] | cout [modules]` ; pannes à la main : `banc.html`.

## Non vérifié
Le pont des essais sur un appareil réel (touchers, PixelCopy, arrêt d’une page figée) ; images de la boutique lisibles (elles ne le sont pas dans un navigateur sans
accès aux fichiers : captures sans décor), mise en pause d’Android, export d’un gros fichier par le pont (38 Mo au pire).
