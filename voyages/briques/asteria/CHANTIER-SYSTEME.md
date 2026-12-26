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

## Découpage
- **P1, la Terre et la Lune** (Opus) : nouveaux fichiers `asteria-globe.js` (relief, nuages, noms, Lune) et `asteria-globe-donnees.js`, plus l'accroche dans la scène du système solaire. Commence par une PREUVE : zoom continu du système jusqu'aux Alpes et à l'Himalaya, planche du relief à × 30, × 45, × 60.
- **P2, l'ouverture et le Soleil** (Opus) : ouverture, ordre du Voyage, Hélios fondu dans le système, suppression de l'iframe et de la destination `soleil`, retour Android, Instruments selon l'astre choisi, robot d'essai (`briques/journal`) et boutique mis à jour.
- **P3, les autres planètes** (après P1) : même accroche que la Terre, en plus léger.
- Partage de `asteria-scenes-mondes.js` : P1 écrit dans la partie des planètes, P2 dans celle du Soleil, de la caméra et des gestes. L'accroche commune est fixée avant de coder :
  `GLOBE.offrir(corps, { preparer(), pret, dessiner(etat), oublier() })`, avec `etat = { cam, proj, centre, rayon, soleil, date, pxRayon, dt, qualite }` ; la scène appelle `preparer()` quand `pxRayon` dépasse 60, `dessiner()` au-delà de 120 avec un fondu jusqu'à 200, `oublier()` après 60 s loin du corps. P2 fournit la caméra : distance continue de 60 rayons à 1,02 rayon, visée qui glisse du centre de la planète vers la surface.
