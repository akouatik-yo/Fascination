# Boutique — notes du moteur

## Fichiers
`index.html` · `boutique.css` · `bt-noyau.js` (horloge unique, interpolations, mémoire locale) · `bt-scenes.js` (adaptateur SCENES.json) · `bt-son.js` · `bt-ambiance.js` + `bt-effets2.js` (effets Canvas 2D) ·
`bt-vue.js` (calques, caméra, parallaxe, points chauds, transitions) · `bt-modules.js` (ouverture des modules) · `bt-etapes.js` (étapes d'entrée/retour) · `bt-interface.js` (menus communs, plan de la boutique) · `bt-calage.js` ·
`empaqueter.mjs` · `scenes/` · `donnees.js` (produit). Outils : `voyages/outils/app/` (assembler-app.mjs, construire-apk.mjs, alignement.py, android/).

## Choix
- **Module dans une iframe** plutôt que par navigation : la boutique garde son état et le retour revient à l'objet ; un module = une page isolée ; à la fermeture l'iframe est vidée (about:blank) puis retirée, la boutique est cachée (display:none) et son horloge et son son arrêtés pendant l'ouverture.
- **Rendu** : calques DOM (img + transformations GPU, parallaxe par translate3d) et un seul canevas 2D pour les effets ; une horloge unique ; la qualité des effets baisse d'un cran si la cadence moyenne reste mauvaise.
- **Réutilisé** : `briques/son/sortie.js` (réverbération, compresseur, limiteur). Non réutilisé : la lumière commune, le halo et les particules des briques sont couplés à leur WebGL ; le moteur a son sprite de halo (Canvas 2D).
- **Entrées profondes** : `nimbus/index.html#egide` ouvre la cour aux éclairs (la salle d'archive d'Égide, `ouvrirSalle('a6-1')`) ; `resonance/index.html#lumiere` ouvre Éclairer ; `#sillage` ouvre l'atelier d'écoute de Sillage (Jouer). Une ligne chacun (nimbus-scene.js, resonance-espaces.js) ; l'espace mémorisé de Résonance n'est pas modifié. Les pages autonomes ne sont pas reconstruites.
- **Retour** : `window.voyagesRetour()` (retour d'Android, Échap) : module d'abord (Nimbus rend son propre `nimbusBack` quand il sait revenir d'un cran), puis plan, recoin, lieu précédent ; faux = l'application se ferme.

## Vague 2 (19/12)
- **Images réelles branchées** : 176 images citées, 0 manquante (vérifié par chargement des 12 lieux et 31 recoins : 0 requête échouée). `empaqueter.mjs` embarque l'inventaire (dimensions, alpha, cadrage) : les éléments « lumineux » (fond noir, sans alpha) se posent en fusion additive (arc, boule, lueur du passage, cheminée éveillée) ; les proportions de chaque image sont connues du calage (bouton « Ratio image »).
- **Changement d'état endormi → éveillé** : fondu enchaîné avec dissolution floue et lueur + onde (les paires d'images ne se superposent pas toujours), jamais de morphing.
- **Flèches** : la main de laiton (ui-main) tournée selon `fleche` (gauche, droite, haut, bas, porte), d'une taille constante à l'écran, plus visible pendant « révéler » ; le passage secret n'a de flèche qu'une fois le livre rouge tiré (la bibliothèque pivote alors, et reste ouverte).
- **Carnet** (ui-carnet-ferme → ui-carnet / tx-papier) : cadres (ui-cadre) des 33 modules, vignette d'un module ouvert, silhouette sous le sceau d'un endormi touché, compteur de merveilles, carte du grenier (drapeau `carte-grenier`, posé en touchant le détail `carte`), clé étoile ; pastille quand il y a du nouveau. Plan : la maison de poupée (ui-plan) dont les pièces visitées s'allument (rectangles `planBoutique`), glissante en portrait.
- **Jeu de piste** : carte du grenier → (le coffret de la cave brille davantage quand on a la carte) → clé étoile (drapeau `cle-etoile`) → la serrure en étoile de la porte ronde s'allume. Sept serrures : la plaque peinte les montre toutes allumées, le moteur assombrit les scellées ; positions en dur sur l'image (SERRURES dans bt-vie.js), remplaçables par `porteMysterieuse.positions` (7 couples normalisés). Une serrure s'allume par drapeau `cle-<nom>` ou si elle est dans `ouvertes`.
- **Pluie sur la vitre** (effet `vitre`) : pour `pluie` + `surVitre` (serre) et sur la vitrine de la rue (le reflet de la vitrine, quand il pleut).
- **Regard / clignement / pivot** : regard = le calque suit le doigt 3,5 s ; clignement ; pivot = rotation 3D autour du bord gauche.
- **Mémoire** : voir bt-vue.js. Une plaque ×2 décodée ≈ 25 Mo, la grande salle (2 plaques) ≈ 50 Mo. Sont gardés décodés : le lieu courant, le parent d'un recoin et les voisins (liens) tant que le total reste sous un budget (110 / 170 / 240 Mo selon `deviceMemory` 2-3 / 4-5 / 6+ Go) ; le reste est libéré. Pire cas mesuré (grande salle + ses 5 voisins) : 107 Mo décodés ; un recoin : 27 Mo. Pendant l'ouverture d'un module la boutique libère tout (V.suspendre) et redécode au retour (V.reprendre). L'iframe du module ne se charge qu'une fois l'image de plongée plein écran (le travelling reste fluide).
- **Paysage** : plaque en remplissage avec perte de côté ≤ 26 % (4:3, 16:10), entière sinon ; la grande salle 32:9 reste à glisser.
- **Icône** : `voyages/outils/app/icone.py` (à relancer si ui-icone change) → mipmaps carrés, ronds et calque adaptatif pour 5 densités + fond.
- Les portes d'Égide, Lumière et Sillage ouvrent bien `nimbus#egide`, `resonance#lumiere`, `#sillage` : l'élément du catalogue est retrouvé par `ouvre` (le champ `module` de ces points vaut « nimbus » ou « resonance »).

## Les notes manuscrites (19/12)
- Toucher un objet de module : la caméra s'approche **sans entrer** (objet d'un côté, note de l'autre ; en portrait sous l'objet, ou au-dessus s'il est bas dans le lieu), une note de papier épinglée (police Patrick Hand, OFL, embarquée dans `polices.css`) dit ce qu'on peut faire, avec un bouton « Entrer » qui joue l'entrée habituelle depuis ce cadrage. Toucher ailleurs, bouton retour, retour d'Android : la caméra recule. Module endormi : note courte et mystérieuse sous un sceau de lune, sans bouton.
- Les textes : `scenes/notes.json` (clé = clé de `modules` dans SCENES.json), empaquetés en `window.BT_NOTES`. Pas de note pour un module : comportement d'avant (ouverture directe).
- **Réveiller un module endormi par les seules données** : dans `notes.json`, ajouter à son entrée `"ouvre": "dossier"` (ou `"dossier#ancre"`), par exemple `"futur:microscopes": { "ouvre": "microcosmes", "texte": "…" }` ; le bouton apparaît, l'assembleur embarque `briques/microcosmes/` (avertit si le dossier n'existe pas). Le catalogue est rempli par `bt-scenes.js`.

## Fragile / non vérifié
- Pas de `tic` (aiguilles) ; la déformation des plongées est un filtre CSS (flou, teinte, échelle, masque), pas une vraie lentille.
- Le son n'a pas été écouté. Les performances sont mesurées en rendu logiciel seulement (16,7 ms par image, effets compris, boutique provisoire).
- Ne sont pas faits : crochets sur mesure par module (les étapes génériques suffisent), vraie déformation par lentille (filtre CSS : flou, teinte, échelle, masque).
- Aquarêve : « enregistrer une copie autonome de l'atelier » n'a plus sa source dans l'application (aq-sources.js non copié, voulu).
- Le micro des modules est demandé à Android au premier besoin (permission RECORD_AUDIO) ; l'API Wake Lock des modules est refusée en file:// (l'application garde l'écran allumé par elle-même).

## Voisins lus, pas décodés (23/12)
Sur tablette, chaque plaque voisine préparée au repos bloquait la page 300 à 600 ms, toutes les 1,3 s après une arrivée. Elles sont maintenant seulement
lues du disque ; le décodage se fait à l'arrivée, derrière le voile.
- **Languette de retour** : au milieu du bord gauche (44 px) ; table `PLACE` de bt-modules.js là où un bouton occupe ce coin. Sous des listes qui défilent (cultures, laboratoire, microcosmes, résonance), elle empiète sur le bord d’une carte.

## Attentes sur les appareils (23/12)
Les gels de 1 à 2 s à l'arrivée dans une pièce (processeur ralenti 4×) viennent des photos du journal d'essai (relecture d'une grande image sur le fil principal) ; sans le journal, 0,3 s au plus.
Pendant un module, la pièce courante reste décodée (75 Mo au plus) pour un retour immédiat ; aucune voisine ne se prépare tant qu'un module est ouvert.

## Menus communs (29/12)
La boutique a les deux ronds de `briques/menu` (peau `bois`), construits dans `bt-interface.js`. Rien n'est redessiné ni retiré du décor.

| Ancien | Nouveau |
|---|---|
| retour (main, en haut à gauche) | bas : « Retour » (quand il y a où revenir) ; note ouverte : « Reculer » |
| révéler (lanterne, en bas à droite) | bas : « Révéler » |
| plan (carte, à droite) | gauche : « La boutique » (la maison de poupée) |
| carnet (et sa pastille) | gauche : « Carnet » (point sur l'entrée et sur le rond du bas quand il y a du neuf) |
| son | haut : son (maintenir : volume de toute l'application) |
| médaillon du portrait | droite : « Profil » (le médaillon reste créé par les profils, caché) |
| registre (le livre du comptoir) | inchangé, et gauche : « Registre » |
| pastille « Essais automatiques » | inchangée, et gauche : « Essais » (seulement avec le journal) |
| (nouveau) | haut : plein écran, œil, recentrer (pièce plus large que l'écran), temps passé ; droite : Plan (tous les modules), Garder, Général ; bas : les portes et coins voisins, « Entrer » |

Absents : zoom (la vue ne se grossit pas au doigt), photo (la scène est faite de calques, pas d'un canevas), réglages propres (la boutique n'a ni réglage de pluie ni d'animations), « Boutique ».

- Plan → scène : `BT.modules.ouvrirScene(module, scene)` (entrée « éclat », `#scene=`) ; le retour revient à la pièce en cours.
- Jamais deux jeux de ronds : `body.bt-module` (module ouvert), `bt-couvert` (plan, carnet, essais), `pf-ouvert` (profils), `en-calage`.
- **Fragile** : la brique n'offre « Profil » et les autres modules du plan que dans un cadre. `bt-interface.js` remplace `window.parent` le temps de `MENU.creer` et tant que le plan est affiché, et prend en capture les touchers « plan:module/scène », « Profil » et « Emporter mon profil ». Une option de la brique (« page coquille ») remplacerait cela.
