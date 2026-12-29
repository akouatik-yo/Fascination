# Lampe à lave — notes de fusion (lot 1, 07/12/2026)

> Allégée le 28/12/2026 : historique, mesures d'époque et provenance détaillée dans `../../archives/notes/lave.md` (par recherche).

Ouvrir `index.html` directement (file://) : aucune étape de construction, aucun accès réseau, aucune police ni image externe. Les scripts sont classiques (pas de modules ES, refusés en file://) et se chargent dans cet ordre :

| Fichier | Rôle | Taille |
|---|---|---|
| `lave-noyau.js` | la simulation : cire en particules 3D (SPH), chaleur, cols, fusions, champ 3D pour le rendu ; une seule fonction `LAVE_NOYAU`, lancée dans un worker (sa source) ou dans la page (repli) | 58 Ko |
| `lave-chaud.js` | deux états chauds (lampe déjà en marche) : `fin` 8 000 particules, `leger` 2 527 | 124 Ko |
| `lave-chaud-scenes.js` | états chauds des trois scènes sans lampe (nappe étroite et large, boule, psyché), calculés pour Voyages | 170 Ko |
| `lave-rendu.js` | rendu WebGL2 : cire par lancer de rayons dans le volume, profondeur de champ, lampe et pièce procédurales, halo, film ; géométrie `LAVE_GEO` | ~40 Ko |
| `lave-moteur.js` | pilotage : worker, mélange des champs, cadrage, doigt (filtre One Euro), palettes, baisse de résolution, repli 2D ; API `LAVE.creer(hote, réglages)` | ~25 Ko |
| `lave-page.js` | la page : commandes, immersion, son, mémoire des réglages | ~7 Ko |
| `LICENCE-lava-MIT.txt`, `LICENCE-lueur-MIT.txt` | licences des deux sources MIT réutilisées | |

## Ce qui est écrit ici
- **La lampe et la pièce, sans maillage ni image** (passe `LAMPE`) : chaque pixel résout la face avant de trois surfaces de révolution (socle, verre, chapeau) vues d'un œil à mi-hauteur (les bords supérieurs du socle se voient d'au-dessus, ceux du chapeau d'en dessous) ; métal brossé avec reflets de la pièce et lueur de la lampe ; verre avec Fresnel, liseré réfracté, bulle d'air et ménisque sous le chapeau ; mur éclairé par la lampe ; table en bois verni éclairée au pied, avec le reflet de la lampe. Remplace la photo `salon-1973.jpg` de V5, non reprise (générée par IA, droits incertains).
- La cire est vue **à travers** ce verre : la cuve de la simulation est projetée dans le fuseau, avec une loupe douce (centre grossi, bords serrés) commune au rendu, au pointage et à la vue « chaleur ».
- **Le doigt** : remuer (la cire suit le doigt, amortie par la traînée), chauffer, refroidir (quelques °C/s, la poussée d'Archimède fait le reste), lire (température et sens à l'endroit touché, lus dans le dernier champ reçu). Ajouté dans le noyau sans toucher aux équations.
- **L'ampoule** : allumer/éteindre (la lumière s'éteint en douceur, la cire refroidit et se dépose en quelques minutes), puissance (multiplie la chauffe du serpentin).
- Cadrages « lampe entière » et « gros plan » (le verre plein cadre ; à 390 × 844 le fuseau remplit l'écran).
- Palettes recalculées depuis OKLCH en JS (aucune dépendance au moteur CSS, qui ne lit pas `oklch()` sur les vieux Android).
- Corrections : les palettes amont passaient par `getComputedStyle` + un canevas sonde (échoue en silence sans `oklch` CSS) ; V5 limitait l'image de cire à 28 000 pixels (cire floue) : ici jusqu'à 800 000 comme l'amont ; la projection effilée de V5 ignorait la vraie silhouette (ici le même profil sert au verre dessiné et à la projection).

## Choix sur la densité et la résolution
Par défaut : **8 000 particules** (réglage amont, le plus détaillé) et une image de cire jusqu'à 800 000 pixels. « 2 500 particules » reste un choix manuel (Réglages › Particules) pour un appareil qui n'arriverait pas à suivre : c'est une autre lampe, recalibrée par V5, pas une version dégradée en douce. Sur un appareil lent, la lampe **ralentit** au lieu de saccader : le worker fait autant de pas qu'il peut et l'affichage reste fluide en mélangeant les champs. La résolution d'affichage ne baisse que tôt (après ~90 images, si moins de 45 i/s) et au plus deux fois (×0,8), comme dans l'amont ; jamais pendant la contemplation. Désactivée sous automate de test.

## Ce qui reste fragile
- **Performance réelle sur tablette Android non mesurée.** Le noyau à 8 000 particules a tourné à ~0,8 × le temps réel sur le processeur de la machine d'essai ; une tablette moyenne sera plus lente (la lampe ralentit, l'image reste fluide). La passe `LAMPE` est calculée à pleine définition (jusqu'à 2,4 millions de pixels) : à surveiller sur GPU modeste.
- La projection de la cuve dans le verre est une approximation artistique (la simulation tourne dans une cuve droite) : la cire du haut est un peu comprimée en largeur.
- `DecompressionStream` (Chrome 80+) est nécessaire pour l'état chaud ; sans lui, la lampe part froide (plusieurs minutes avant le premier panache).
- Le repli 2D est périodique et simple ; il n'est là que si WebGL2 ou les cibles flottantes manquent.
- Le worker « blob » en file:// fonctionne dans Chromium ; d'autres navigateurs Android peuvent le refuser : le repli dans la page prend alors le relais (plus lent).
- `prefers-reduced-motion` n'arrête pas la lampe (l'amont l'arrêtait) : le mouvement est lent et sans éclair, mais c'est un choix à confirmer.

## Les scènes de la V4 (ajout du 07/12, second passage)

Un sélecteur en haut à droite (quatre boutons de 42–44 px, touches 1 à 4, flèches) choisit la scène : **Lampe**, **Nappe**, **Boule**, **Psyché**. Une seule simulation tourne : changer de scène envoie un nouveau « start » au worker, qui abandonne aussitôt la cuve précédente (`lamp = null` avant même de lire l'état chaud) ; les champs en retard de l'ancienne scène sont ignorés (chaque message porte sa cuve). Rien ne tourne en arrière-plan ; onglet caché, tout s'arrête comme avant. Les réglages propres à la lampe (cadrage, décor, particules, vue chaleur) se cachent ailleurs ; la palette vaut pour Nappe et Boule.

**Technique retenue : la même cire SPH et le même rendu volumique que la lampe, pour les trois.** La V4 dessinait ces scènes avec 16 à 18 sphères déformées (positions pilotées par du bruit, des minuteries et des ressorts) rendues par champ de distance ; ici la cire est un vrai fluide (cols qui s'amincissent et cèdent, gouttes qui se pressent avant de fusionner), à la même finesse que « 2 500 particules » (même espacement, même tension, même poussée), dans d'autres cuves et sous d'autres forces (`lave-noyau.js`, `MOODS`). Le rendu est la passe CIRE de la lampe, lisant la cuve de face sans verre (`uMode`), suivie d'une passe VIDE à la place de la lampe et de la pièce.
- **Nappe** (cuve 0,62 × 1 × 0,3 en hauteur d'écran, 2 842 particules ; 1,5 × 1 × 0,3 en largeur, 6 860) : deux ou cinq serpentins qui se promènent lentement sous un fond « mouillé » (l'option `wet` de l'amont, qui retient la cire au fond comme de la cire : sans elle, la tension rassemblait le bassin en une masse qui quittait le fond d'un bloc). La cuve est posée sur le bas de l'écran et le remplit (côtés et, au besoin, haut un peu hors champ : les parois ne se voient pas). Fond noir, lueur du lit chaud en bas, pas de profondeur de champ.
- **Boule** (cuve 1 × 1 × 0,6, 2 072 particules) : poussée radiale (la cire chaude s'éloigne du centre, la froide y retombe), un cœur chaud de rayon 0,06 au centre, un liquide frais loin du cœur, une coquille froide à 0,42 qui ramène tout, et un léger rappel. Réglée sous Node pour que la boule reste autour du cœur (décalage moyen 0,11) tout en lançant des lobes et des gouttes (≈ 12 gouttes séparées en moyenne). Rendu : la lumière vient du cœur et traverse toute la cire qui l'en sépare (épaisseur mesurée sur le trajet entier), d'où le côté incandescent.
- **Psyché** (cuve 1 × 1 × 0,3, 2 322 particules) : sans chaleur ni pesanteur, treize gouttes teintes (la température porte la teinte ; les gouttes qui se touchent se la partagent lentement) entraînées par des anneaux de courant qui tournent en sens contraires, d'autant plus vite que l'« ambiance » est intense. L'ambiance (calcul dans le worker, envoyée avec chaque champ) monte et redescend sur environ 200 s : intensité, palette calme (ambre, magenta, violet) puis vive, reflets en trois (kaléidoscope, dans la passe VIDE, par lecture de l'image de cire tournée de ±120°), torsion du fond. Le fond est un projecteur à huile (bandes qui tournent). Le doigt fait tourner les anneaux dans le sens du geste et lance une onde de couleur.
- **Le doigt** dans ces scènes : remuer (en plus de l'entraînement, la cire touchée est tirée vers le doigt par un ressort amorti, elle le suit et étire un col : c'est la « prise » de la V4, faite avec le fluide), chauffer, refroidir, lire (Nappe, Boule) ; remuer seul en Psyché.
- **États chauds** : calculés sous Node avec le noyau lui-même (`lampOf`, `step`, `pack`, exposés pour cela), chauffe doublée les 30–40 premières secondes puis 60 à 240 s normales. À recalculer si les paramètres de ces cuves changent.
- **Optimisation commune** : le noyau envoie avec chaque champ sa « colonne » (le plus plein le long de la profondeur, élargi d'une cellule) ; la passe CIRE ne lance pas de rayon au-dessus d'une colonne vide. Le test est prudent (le rayon n'aurait rien trouvé) : l'image ne change pas, la lampe y gagne aussi. Le champ des nouvelles cuves tait les perles de moins de 12 particules (plein écran, elles se dessinaient en petits losanges).

### Ce qui reste fragile (scènes)
- **Plein écran = coût plein écran.** Nappe, Boule et Psyché calculent la cire sur tout l'écran ; sur SwiftShader à 1280 × 800 elles tombent à 2,4–4 i/s (la lampe entière n'en calcule que 50 000 pixels). Sur GPU modeste, la baisse de résolution « tôt, au plus deux fois » est le seul garde-fou.
- La boule est vue de face seulement (pas de caméra qui tourne autour comme dans la V4) ; sa profondeur ne se lit que par la lumière et la brume.
- Le kaléidoscope est un effet d'image (reflets tournés de l'image de cire), pas une symétrie de la simulation.
- La nappe change de cuve (et repart de son état chaud) quand l'écran passe de la hauteur à la largeur.
- Les réglages de ces cuves ont été choisis à l'œil et par quelques mesures sous Node (part de cire au fond, décalage de la boule, nombre de gouttes) sur quelques minutes de simulation, pas sur des heures.
- Sans WebGL2, le repli 2D dessine la lampe quelle que soit la scène.
- `lave-chaud-scenes.js` ajoute 170 Ko au fichier autonome (463 Ko au total).

## Le cœur en WebAssembly (17/12/2026)

La simulation tourne désormais en **WebAssembly avec SIMD 128 bits** dans le worker, avec **exactement le même pas** qu'en JS : mêmes équations, mêmes paramètres, mêmes états chauds, et des positions, vitesses, températures et étiquettes de gouttes **identiques bit à bit** à celles du JS après 600 pas (10 s de temps-lampe, avec fusions, cols qui cèdent et perles), pour les sept cuves (`fin`, `leger`, deux nappes, boule, psyché ; départ chaud et départ froid). Le gain vient surtout du champ envoyé au rendu, puis du pas lui-même.

**Fichiers.** `lave-sph.c` (la source : `paires`, `pas`, `champ`), `construire-wasm.sh` (construit le module, l'écrit en base64 dans `lave-wasm.js`, puis reconstruit `lampe-a-lave-autonome.html` depuis `index.html`), `lave-wasm.js` (produit, 41 Ko, à ne pas modifier à la main) ; dans `lave-noyau.js`, la section « le cœur en WebAssembly » (marquée `[Voyages]`) ; dans `lave-moteur.js`, le module passé au worker (`LAVE_NOYAU(base64)`) et `etat.coeur` (`'wasm'` ou `'js'`).

**Chaîne de construction** : `clang --target=wasm32 -O3 -msimd128 -nostdlib -ffp-contract=off` puis `wasm-ld` (LLVM 18, Apache-2.0 avec exception LLVM ; outils de construction seulement, rien d'eux dans le résultat), Node pour l'encodage. Aucune bibliothèque C (`memset` et `memcpy` écrits dans le fichier), aucun paquet npm. Choisie parce qu'elle était déjà là, qu'elle donne un module de 31 Ko sans environnement d'exécution, et que le C permet de recopier le JS ligne à ligne (Rust ou AssemblyScript auraient demandé plus de traduction pour le même code machine). Reconstruire : `./construire-wasm.sh` (à relancer après toute modification de `lave-sph.c`, `index.html` ou d'un script).

**Ce qui est porté, et comment.**
- `findPairs` → `paires` : même grille, même ordre des paires. Les candidats sont triés quatre à la fois en simple précision (SIMD f32x4) avec une marge de 0,01 %, puis chaque candidat retenu est jugé en double précision exactement comme en JS : les paires et leurs `q` sont les mêmes.
- `step` → `pas`, sauf `relabel`/`pinchNecks` (des `Map`, une fois tous les six pas) et `currentsAt` (des cosinus, une fois tous les quatre pas), qui restent en JS et lisent les mêmes tableaux. Tous les calculs en double précision, chaque écriture arrondie en simple comme dans un `Float32Array`, dans le même ordre ; `Math.hypot` (liquide de la boule) recopié tel que V8 le calcule. Ce qui accélère sans changer le résultat : les sommes d'une particule gardées en variables le temps de sa suite de paires (`findPairs` écrit les paires particule par particule).
- `fieldOf` → `champ` (sans `deepOf`, gardé en JS) : il ne sert qu'à l'image, il est donc fait en simple précision, quatre cellules à la fois (SIMD f32x4) : boules posées par blocs alignés de quatre cellules, boîte de chaque goutte au lieu de la liste des cellules touchées, octets, flou (somme directe des cinq voisines au lieu de la somme glissante) et chaleur vectorisés ; tri des particules par goutte (tri par base stable, même ordre que le tri du JS), puis par cellule dans chaque goutte. Écart mesuré aux octets du JS : 0 à 3 octets sur 96 000 à 307 000, d'une unité (une cellule au bord d'un seuil a donné un écart de chaleur plus grand, une fois sur cinq essais).
- Chaque cuve a sa mémoire et son instance du module ; ses tableaux (`x`, `y`, `z`, vitesses, `t`, `body`…) sont des vues sur cette mémoire, que `relabel`, `touchOn`, `pack` et `particlesOf` utilisent comme avant. La mémoire des paires grandit si elles débordent (les vues sont alors refaites).
- **Repli** : le module n'est essayé que dans le worker (la compilation synchrone est refusée dans la page au-delà de 4 Ko) et seulement si `WebAssembly.validate` accepte un module SIMD de 43 octets, si le module se compile et si ses structures ont la taille attendue. Sinon, le JS d'avant, inchangé.
- Quelques détails tirés au passage : `f32x4.max` est très lent dans V8 (remplacé par `pmax`) ; des blocs non alignés qui se chevauchent d'une boule à l'autre faisaient attendre les lectures.

**Mesures.** Sous Node (même machine, processus séparés, médianes, temps par pas champ compris — le champ est fait tous les trois pas) : 8 000 particules (`fin`, état chaud) 29 à 42 ms en JS contre 15,6 à 20 ms en wasm (×1,9 à ×2,1) ; `leger` 16,5 à 19 contre 5,7 à 7,8 (×2,5 à ×2,9) ; bassin froid de 16 000 particules 45 à 62 contre 36 à 39 (×1,2 à ×1,6), de 24 000 74 à 107 contre 54 à 61 (×1,35 à ×1,75). Le pas seul gagne ×1,3 à ×1,6, le champ ×4 à ×5. Dans Chromium sans tête (SwiftShader, qui prend lui aussi le processeur), temps-lampe par seconde avec la vitesse ×3 (pour mesurer ce que le worker peut donner) :

| | JS | wasm | repli sans SIMD | repli sans WebAssembly |
|---|---|---|---|---|
| Lampe 8 000, 390 × 844 | 0,40 | 0,83–0,84 | 0,37 (JS) | 0,34 (JS) |
| Lampe 8 000, 1280 × 800 | 0,41 | 0,98 | | |
| Lampe 2 527, 390 × 844 | 1,08 | 2,66 | | |
| Nappe large 6 860, 1280 × 800 | 0,39 | 1,08 | | |

À vitesse ×1 : la nappe, la boule et la psyché tiennent le temps réel (1,0) aux deux tailles ; la lampe `fin` 0,82 sur cette machine. Ces chiffres sont mesurés le même jour sur la même machine que le JS, plus lente ce jour-là que lors du lot 1 (0,40 au lieu de 0,73–0,86 en JS) : seul le rapport compte. **Aucune mesure sur tablette.** Aucune erreur console, aucune requête réseau, Wake Lock demandé, gestes (observer, chauffer, remuer, au doigt à 390 × 844 et à la souris à 1280 × 800) sans erreur, dans les 19 essais (quatre scènes, deux tailles, wasm, JS, sans SIMD, sans WebAssembly). Captures : `captures/` du scratchpad de ce lot.

**Taille** : +52 Ko au fichier autonome (467 → 519 Ko) : 41 Ko de module en base64, 10 Ko de liaison dans le noyau.

**Ce qui reste fragile.**
- Le gain dépend de la part du champ : à 16 000 particules et plus, le pas domine et le gain retombe vers ×1,3–1,7. Aller plus loin demanderait de renoncer à l'identité bit à bit (pas en simple précision, SIMD sur les paires, autre ordre des sommes) ou de passer au GPU (SOURCES-OUVERTES.md, L1, piste 2).
- `relabel`, `pinchNecks` et `currentsAt` restent en JS : ~15 % du temps à 8 000 particules.
- Les tableaux d'une cuve en wasm sont des vues : si la mémoire grandit, une référence gardée d'un pas à l'autre (`const x = lamp.x` hors d'un appel) serait périmée. Rien dans le noyau ne le fait aujourd'hui ; à garder en tête.
- Le module est réécrit dans le worker à chaque création (base64 décodé, compilé en synchrone) : ~30 Ko, quelques millisecondes.

**Pour le proposer en amont** (`@cesarvenzac/lava`, TypeScript, tests et intégration continue dans le dépôt) — rien n'a été envoyé : il faudrait détacher le portage de nos ajouts (`[Voyages]` : cuves, serpentins mobiles, boule, psyché, colonne, perles tues ; le cœur de l'amont n'en a besoin que d'une partie), le construire dans leur chaîne (clang en intégration continue, ou une variante Rust/AssemblyScript si l'auteur préfère), offrir un chargement asynchrone (`WebAssembly.compile`) pour l'emploi hors worker, garder le repli JS, et reprendre notre essai d'identité bit à bit comme test (même état chaud, N pas en JS et en wasm, tableaux comparés). `lave-sph.c` est un portage d'un code MIT (avis conservé en tête de `lave-sph.c` et de `lave-wasm.js`) ; le proposer suppose de le publier sous MIT, ce qui revient au commanditaire (le dépôt est sous GPL-3.0).

## Lot 5, apports de Nimbus (17/12/2026)

Sources : `lave-moteur.js`, `lave-page.js`, `index.html` ; `lampe-a-lave-autonome.html` reconstruit par `construire-wasm.sh` (qui échappe maintenant `</script`, ce qu'il ne faisait pas ; le résultat est le même, aucun script n'en contient ; `lave-wasm.js` est reproduit à l'identique).

- **A1 — Lune et Soleil réels : sans objet ici.** La lampe, la nappe, la boule et Psyché sont un intérieur et des fonds noirs : aucun ciel, aucune lumière du jour. SunCalc n'est donc pas embarqué dans cette brique.
- **Photo sans les commandes (A2).** Un bouton « appareil photo » est posé **immédiatement avant le bouton Réglages** dans les quatre briques (même icône, même info-bulle « Photo : enregistrer la scène seule, sans les commandes (P) ») et la touche **P** fait la même chose (sans Ctrl ni Cmd). L'image est le canevas de la scène seul : les commandes sont des éléments HTML posés par-dessus, elles n'y sont jamais. La copie est prise **dans la même tâche que le dessin** (le tampon WebGL n'est pas gardé), à la définition du canevas affiché (celle que l'appareil a retenue : densité de pixels plafonnée, baisse automatique de définition comprise). Fichier PNG nommé `voyages-<brique>-<scène>-AAAA-MM-JJ-HHhMM.png` (date et heure de l'appareil, aucune donnée personnelle) par un lien `download` ; message « Image enregistrée » dans la bulle de la page. En pause, la scène est redessinée à l'état courant avant la copie. Comparé à Nimbus : même idée (copie du canevas du ciel et de sa couche d'effets, PNG nommé lieu-date-heure) ; le double toucher de Nimbus qui masque l'interface n'est pas repris, parce que le toucher sert ici aux gestes (les commandes s'effacent déjà seules après quelques secondes de calme). La barre du bas reçoit le bouton (36 px comme les autres boutons ronds) : à 390 px elle tient en entier. Ici : `LAVE.creer(...).photo()` (promesse : redessine l'état courant puis copie le canevas affiché, en marche ou en pause) ; le nom dit la scène (`lampe`, `nappe`, `boule`, `psyche`).
- **A3 — Phase à deux lobes : sans objet** (ni fumée éclairée ni brume dans cette brique).

**Vérification** : `verif.js` (la lampe, la nappe, la boule et Psyché, 390 × 844 et 1280 × 800, photo en marche et en pause) : **zéro erreur console, zéro requête réseau**, l'image enregistrée n'a ni titre, ni barre, ni bulle. Poids : +2 Ko (518 988 → 521 117 octets).

## 28/12 : fluidité
- 28/12 : flou d'arrière-plan des commandes retiré (fond un peu plus opaque) : il coûtait jusqu'à 10 images par seconde au-dessus d'une image animée.

## Menus communs (`lave-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Sélecteur de scène `#scenes` (touches 1 à 4) | Plan (`plan/lave.js`) ; touches gardées |
| `#bPause`, case « Son »/`#bSon`, `#bPhoto`, `#bPlein`, curseur Vitesse | rangée du haut (vitesse en choix fixes) |
| `#bCadre` (gros plan) | loupe + et − (lampe seule) ; touche C |
| Le doigt (remuer, chauffer, refroidir, lire), pastilles de couleur, « Allumée », « Recommencer » | rangée du bas |
| Ampoule/Chauffe/Cœur, Voir la chaleur, Particules, Décor | Réglages |
| Textes du panneau | « Notice » (colonne de gauche) |

Le titre reste (il s'efface au repos). Pas de clé `manette:`.
