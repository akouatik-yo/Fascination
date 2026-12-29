# Journal d’essai (brique `journal`)

Relevé de ce qui se passe quand on essaie l’application, pour le lire ensuite sans l’appareil : `journal.js`.
Et les essais automatiques, qui jouent l’application à la place de la personne : `essais.js` (robot et pilote), `essais-parcours.js` et
`essais-questions.js` (données).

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
- Le **robot** vit dans la boutique, le **pilote** dans la page affichée ; ils se parlent par messages (`postMessage`). Le journal charge ces fichiers seulement
  quand on ouvre la liste, ou pour reprendre une série.
- **Position** : base `voyages-essais`, écrite avant chaque étape. Page rechargée, moteur de rendu tué, application fermée : l’étape est notée « plantage »,
  la suivante démarre. Page muette 40 s : « bloquée », puis page neuve. Deux arrêts dans un module : le reste du module est sauté.
- **Dix minutes au plus** : rien de neuf après 9 min 15, coupure avant 10 min ; les étapes `bonus` cèdent la place. Les pauses ne comptent pas.
- **Réglages de la personne** : `localStorage` est copié au départ et rendu à la fin ; chaque module démarre sans mémoire de qualité.
- **Avec / sans** : `{ flou: true }` (sans `backdrop-filter`) et `{ muet: true }` (sans l'analyse du journal) : 4 × 4 s en alternance, qualité figée ; tableaux à part dans le rapport.
- **Attente** : à l’ouverture ou après un toucher, le robot attend la fin de `window.VOYAGES_PREPARE` (30 s au plus) ; durée au rapport, hors couleurs.
- **Rapport** : rouge = arrêt > 0,5 s, < 20 i/s, noir, panne ; comparaison à la tablette en v11 (sinon v10) par `window.VOYAGES_REFERENCE` (fin d'`essais-parcours.js`, tiré des exports : images/s, pire arrêt, ouverture).
- **Ce qui n'a pas été vu ne se juge pas** : étape « introuvable », « temps » ou « bloquée » → ses questions et ses mesures de qualité sont sautées.
  Un toucher peut ne rien ouvrir sans que rien ne manque : `preuve` (sélecteur, `texte` au besoin, `delai`) vérifie que la scène est là.
- **Ordre** : les questions juste après la scène, la qualité ensuite (trois réglages courts).
- **Cartes** : le titre dit le module et la scène ; la carte se met du côté qui cache le moins de boutons. Un mot (600 signes) arrête le temps et
  n'est jamais coupé par le délai.
- **Doigts de synthèse** : si l'élément touché est remplacé, la suite va à ce qui est sous le doigt (sinon le module n'a jamais le lever).
- **Jamais** : boutons supprimer, exporter, enregistrer, photographier, importer, micro (`INTERDIT`) ; `getUserMedia` est refusé pendant l’essai.
- **Qualité imposée** : par la brique `qualite` quand le module l’emploie, sinon par la densité de pixels annoncée ; la définition obtenue est relevée.
- **Le robot ne se touche plus** : le bandeau et la languette de retour sont au-dessus du module, que le pilote (dans l'iframe) ne voit pas ; avant chaque geste il demande la place (coin libre), et un clic sur l'interface du robot n'est accepté que si le pont a compté un vrai doigt. « Un défaut » met en pause (60 s).
- **Pont Android** : `outils/app/android/essais/PontEssais.java`, compilé seulement avec `VOYAGES_JOURNAL=1` (lignes `//ESSAIS` de `MainActivity.java`).
  Sans lui : touchers de synthèse, captures recomposées, pas d’état de l’appareil ni de veille d’une page morte.
- Ajouter une scène : une ligne dans `essais-parcours.js`, puis `verif-essais.mjs blanc <n>`. Ajouter une question : la même `cle` dans `essais-questions.js`.
- **Remise à neuf** (28/12) : `SERIE_ESSAIS`, en tête de `journal.js`. Quand il change, au premier lancement et une seule fois : parcours faits, réponses, série en cours,
  étapes, images et ancien journal effacés ; réglages, créations et progressions intacts (une série restée en route rend d'abord les réglages). L'augmenter à la
  prochaine purge. Contrôle clé par clé : `verif-essais.mjs purge`.
- **Parcours de la v12** (28/12) : 18, dix minutes au plus, numérotés par utilité puis par familles, qui passent dans les 43 modules. 1 « L'essentiel » (lenteurs de la v11,
- **v13** (29/12) : parcours 1 « Depuis la version 12 » ajouté en tête (feu et géant, maladroits, refuge, phare, fractales) ; les autres décalés d'un rang (20 en tout). `SERIE_ESSAIS` = 13.
- **Trois gestes** (28/12) : la plongée se demande au doigt (image ronde du microscope droit, au repos) ; `insister` : un toucher perdu après des glissés est refait une fois (Saint-Flocon, dépôt du Grenier) ; « conduire » rouvre le dépôt s’il est fermé. Essayé au pont imité seulement.
  sons neufs), 2 Fracas en douze niveaux d'affilée (arrêt de la page au chapitre 2) avec la fenêtre des munitions, 12 et 13 endurance (dix ouvertures d'affilée).
  Noms d'étapes repris de la v11 et de la v10 : ne pas les renommer. Questions : sons jamais jugés d'abord ; rien de déjà tranché ; délai 45 s.
  Plus de `siModule` : tous les modules sont dans l'application.
- **Appels aux modules** (`appel`, ordre du pilote) : bulles (`BU.aller`, puis un essai de `BU.lieux[lieu].mesures`), Astéria (scène du moteur, mêmes vues que la
  page « Mesurer » ; « détail prêt en » relevé), Fracas (`FC.ouvrirNiveau`), labo (`PC.aller`), murmuration (`MU.aller`). Un nom changé côté module → « introuvable ».
- Les lucioles (`LU.banc` : le robot touche ensuite pour de vrai la haie ou une fenêtre) et le phare (squelette, à ses boutons) sont aussi en `siModule`.
  Un parcours peut avoir sa durée (`minutes`, 12 pour « L'essentiel »).
- **Entrée par la boutique** (`entree`) : toucher l'objet du décor puis « Entrer », durée jusqu'à la première image utile. **Écran d'attente** (`verifAttente`) :
  image, prêt, et il doit encore attendre après 4 s sans toucher. **`VOYAGES_REFERENCES`** : ancienne valeur à côté de la nouvelle dans le rapport.

## Coût (rendu logiciel, avec et sans en alternance)
Durée moyenne d’image : écart dans le bruit sur chaos, lave, nimbus, herbier. Temps de script : + 0,4 à + 1,8 ms par image, presque tout dans la
recopie du canevas (elle attend la fin du rendu). Sur les îles (1 image/s en logiciel), la recopie dure le temps d’une image entière et la moyenne
monte d’environ 13 %. L’intervalle s’allonge quand la recopie ou les images sont lentes. Sur l’appareil, chaque visite note `relectureMs`.

## Vérifier
`node verif-essais.mjs natif 7 9` (faux pont : vrais touchers au-dessus de l'iframe ; `DEPUIS=999` : parcours entier).
`node verif-journal.mjs pannes | sains [modules] | cout [modules]` ; pannes à la main : `banc.html`.
`VOYAGES_WWW=/dossier node verif-essais.mjs blanc 1 2 … | jouer <n> [allure] | pannes | purge` (`MINUTES=14` à blanc : les chargements sont lents en logiciel), sur une application assemblée avec le journal.

## Non vérifié
Le pont des essais sur un appareil réel (touchers, PixelCopy, arrêt d’une page figée) ; images de la boutique lisibles (elles ne le sont pas dans un navigateur sans
accès aux fichiers : captures sans décor), mise en pause d’Android, export d’un gros fichier par le pont (38 Mo au pire).
