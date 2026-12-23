# Journal d’essai (brique `journal`)

Relevé de ce qui se passe quand on essaie l’application, pour le lire ensuite sans l’appareil. Un seul fichier : `journal.js`.

## Mise en place
`VOYAGES_JOURNAL=1 node voyages/outils/app/assembler-app.mjs`, puis construire l’APK comme d’habitude. Le script est posé en tête de la boutique
et de chaque module (`data-module`, `data-version`). Sans la variable, l’assemblage est identique octet pour octet.
`VOYAGES_ASSEMBLER_OUT=/dossier` assemble ailleurs (essais).

## Ce qu’on voit
Pastille orange (déplaçable, elle s’écarte des boutons) : Signaler un problème, Exporter le journal, Vider, Arrêter / Reprendre.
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

## Coût (rendu logiciel, avec et sans en alternance)
Durée moyenne d’image : écart dans le bruit sur chaos, lave, nimbus, herbier. Temps de script : + 0,4 à + 1,8 ms par image, presque tout dans la
recopie du canevas (elle attend la fin du rendu). Sur les îles (1 image/s en logiciel), la recopie dure le temps d’une image entière et la moyenne
monte d’environ 13 %. L’intervalle s’allonge quand la recopie ou les images sont lentes. Sur l’appareil, chaque visite note `relectureMs`.

## Vérifier
`node verif-journal.mjs pannes | sains [modules] | cout [modules]` ; pannes à la main : `banc.html`.

## Non vérifié
Rien sur un appareil réel : IndexedDB et travailleur dans la WebView, images de la boutique lisibles (elles ne le sont pas dans un navigateur sans
accès aux fichiers : captures sans décor), mise en pause d’Android, export d’un gros fichier par le pont (38 Mo au pire).
