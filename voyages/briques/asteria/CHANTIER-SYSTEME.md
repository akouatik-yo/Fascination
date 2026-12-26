# Astéria : un seul système solaire, en ouverture (décidé le 26/12/2026 à 13 h 29)
Ce fichier prime sur les « Lots » 8 et 9 des NOTES. Accord du commanditaire : « Oui, ça sera parfait. »

## Ce qu'il veut (ses mots)
« Une magnifique représentation du système solaire (dont j'aurais d'ailleurs voulu qu'elle soit l'ouverture du module, plutôt que l'univers), qui resterait aussi belle même quand on zoome sur les planètes. » La Terre et le Soleil reçus REMPLACENT ceux d'Astéria. Refusé : « un module dans un module », les doubles menus, l'attente devant une image fixe. Le relief de la Terre doit retrouver « son charme de carte dans les salles de classe ».

## Décisions
1. **Ouverture d'Astéria = le système solaire.** L'univers passe après. Le grand Voyage part de chez nous vers le lointain (ordre de l'itinéraire à revoir, durée conservée autour de 40 min). La dernière position mémorisée, s'il y en a une, ne doit pas empêcher cette ouverture.
2. **Un seul zoom continu**, au pincement, à la molette et au double toucher : tout le système, une planète, son relief. Aucun hublot, aucune page, aucun écran d'attente entre les deux. Reculer revient au système. Le retour Android recule d'un cran.
3. **Terre** : relief, matières, mers, villes la nuit, nuages, saisons et vraie position du Soleil venus de `briques/terre/` (three 0.180, TypeScript) et portés dans Astéria (three 0.187, script classique). Noms de lieux : seulement de près, discrets, un réglage pour les couper. **Relief** : fort de loin (× 45 à essayer, × 30 aujourd'hui) et encore marqué de près (il tombait à × 9, c'est là que le charme se perdait) ; choisir sur planche, montagnes lisibles sur le bord du globe et sous une lumière rasante, sans caricature ni trou. Laissés de côté : météo détaillée, tour du monde, missions lunaires, cloche, sons, panneaux, photo.
4. **Lune** en relief autour de la Terre, à sa vraie place (distance réduite comme aujourd'hui dans Astéria), belle de près.
5. **Soleil** : la surface vivante d'Hélios est déjà dans le système. Tout ce que la scène à part apportait (quatre lumières, éruptions, coupe, gros plan jusqu'aux granules, sa nappe sonore) devient accessible en approchant le Soleil, avec ses réglages dans les Instruments quand il est choisi. La destination secondaire `soleil` disparaît.
6. **Autres planètes** ensuite : Mars, Jupiter, Saturne d'abord, puis Mercure, Vénus, Uranus, Neptune et les grandes lunes. Belles de près : relief ou matière en mouvement, jamais une image floue agrandie. Données libres seulement, créditées.
7. `asteria-terre.js` (iframe, hublot) et l'option `--avec-terre` sont supprimés, comme la partie « Terre » de `outils/app/assembler-app.mjs`. `briques/terre/` reste intact : page seule pour une autre application du commanditaire.
8. Menus, textes, pédagogie, tutoriels : rien de nouveau (chantier commun à venir). Astéria tutoie, garde son cadre de laiton et ses mots.

## Contraintes
- **Ouverture rapide et légère** : le système s'affiche sans attendre les données fines de la Terre ; elles se décodent en fond (travailleurs), par morceaux de moins de 50 ms, et arrivent par fondu. On ne voit jamais un trou ni un saut : la planète actuelle d'Astéria (Lot 9, améliorée) sert de version lointaine.
- **Fluidité sur la tablette** (Mali-G76, 2000 × 1200) : 40 images/s pour le système, 30 en gros plan. Mesures passées : `S/terre/mesures-tablette.md` ; ce que K et G ont appris : `briques/terre/NOTES.md`. Seule la planète regardée est détaillée ; les autres restent légères. Mémoire graphique rendue quand on s'éloigne longtemps.
- **Poids** : Astéria pèse 16 Mo en page seule ; + 15 Mo au plus, données fines dans un fichier à part, chargé après l'ouverture, partagé si possible avec `briques/terre/`.
- Les 28 autres destinations ne changent pas.
- Un bouton « Mesurer » bien visible en bas de la page d'essai (le commanditaire ne l'avait pas trouvé dans les Réglages) : système, Terre entière, Alpes, Himalaya, Lune, Soleil, une autre destination ; tableau sur une capture de 1333 × 657.

## Demandes ajoutées le 26/12/2026 13:48 (priment sur ce qui précède)
Ses mots : « l'amélioration des autres planètes et de leurs satellites principaux au même niveau de qualité », « ajouter la ceinture de Kuiper et le nuage d'Oort, afin que notre système solaire soit vraiment complet et somptueux », « garder les principales missions spatiales, sur la Lune et ailleurs dans le système, jusqu'à Voyager », « ne t'occupe pas du grand voyage maintenant […] on reconstruira le voyage ensemble », « construire les autres formes d'étoiles et de planètes, avec un moteur qui pourrait nous servir à facilement créer d'autres systèmes en choisissant juste le type et le nombre d'étoiles et de planètes ».
- **Le grand Voyage : ne pas y toucher** (ni ordre, ni durée, ni escales). Il doit seulement continuer à marcher tel quel, y compris quand il passe par le système solaire.
- **Toutes les planètes et leurs lunes principales**, Pluton et Charon, Cérès : même niveau que la Terre de près.
- **Au-delà de Neptune** : ceinture de Kuiper (résonances, disque épars, quelques planètes naines), héliopause, nuage d'Oort. On les découvre en reculant, dans le même zoom.
- **Missions** : sur la Lune, sur les planètes et en route. Voyager 1 : héliopause franchie en 2012, à un jour-lumière de la Terre depuis le 18 novembre 2026 ; Voyager 2 : héliopause en 2018. Ils n'ont PAS atteint le nuage d'Oort (environ 300 ans) : le montrer juste, sans leçon.
- **Fabrique** : toutes les familles d'étoiles et de planètes, et des systèmes entiers à partir d'une recette courte. Destination à part, hors du Voyage.
- Poids : + 30 Mo au plus en tout (P1 12, P3 12, P4 3, P5 1, P6 2), en fichiers de données séparés chargés après l'ouverture.

## Découpage
Chacun écrit SEULEMENT dans ses fichiers. L'accroche commune est faite : `asteria-accroche.js` (lire son en-tête), chargée avant les scènes. Besoin d'un changement chez un autre : le demander par message à cet agent, court.
| Agent | Fichiers | Travail |
|---|---|---|
| P1 | `asteria-globe.js`, `asteria-globe-donnees*.js` | Terre et Lune. Le terrain en relief est écrit GÉNÉRIQUE (`GLOBE.terrain({hauteurs, couleurs, matieres, exageration, ...})`), sa première version utilisable par P3 et P5 au bout d'une heure, avec un mode d'emploi en tête de fichier. |
| P2 | `asteria-scenes-mondes.js`, `asteria-scenes-soleil.js`, `asteria-moteur.js`, `asteria-interface.js`, `asteria-coeur.js`, `asteria.css`, `index.html`, `construire.mjs`, `asteria-terre.js` (à supprimer), assembleur, robot, boutique | Ouverture sur le système, zoom continu, retour, Soleil d'Hélios fondu, Instruments selon l'astre, branchement de TOUS les fichiers des autres. |
| P3 | `asteria-roches.js`, `asteria-roches-donnees*.js` | Mercure, Vénus, Mars (Phobos, Déimos), Cérès, Pluton et Charon, lunes principales de Jupiter, Saturne, Uranus et Neptune. |
| P4 | `asteria-geantes.js` (+ données) | Jupiter, Saturne et ses anneaux, Uranus, Neptune ; moteur d'atmosphère et d'anneaux GÉNÉRIQUE pour la Fabrique. |
| P5 | `asteria-fabrique.js`, `asteria-scene-fabrique.js` | Étoiles et planètes de toutes les familles, recette de système, sa destination. |
| P6 | `asteria-confins.js`, `asteria-missions.js` (+ données) | Kuiper, héliopause, Oort, comètes ; missions spatiales. |
