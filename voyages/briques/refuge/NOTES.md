# Le refuge vivant (Nouk & Lumi)

Un simulateur de petites boules de poils vivantes, sans yeux, sans bouche et sans membres. Elles vivent en familles dans deux villages (les grès du désert, les terriers de la forêt) et dans un coin intime, le Refuge. Elles changent de forme, s'aiment, fusionnent, donnent naissance, suivent des règles, inventent des rites, découvrent et se parlent dans leur propre langue. On regarde, on écoute, on caresse et on donne des fruits. **Aucune traduction de la langue** : on la comprend à force d'écouter.

Public : adultes et grands adolescents. Tutoiement, mots simples, libellés sobres (plus de formules d'enfant). Rien d'inquiétant : pas de mort, pas de prédateur, pas de bagarre. Les voyous sont des farceurs.

## Ouverture, toucher, menu (v2)

- **Ouverture** : pas d'accueil. L'application s'ouvre sur le coin intime (le refuge) avec **Nouk seule** et un fruit ; aucun bouton hormis la lune (en haut à droite, discrète), aucun texte. Heure : toujours le **jour doré** (`decor.heureDoree`, 0,40 par défaut) ; dans le refuge l'heure ne bouge pas (`monde.temps.fige`), la lune passe à la nuit (`decor.heureNuit`) et revient. Dans un village on ouvre aussi au jour doré, puis le temps court.
- **Lumi arrive** (`RF.etat.faireArriverLumi`) après environ 20 s de caresses cumulées (`monde.ouverture.caresses`) ou 4 minutes (`monde.ouverture.t`). Une ancienne sauvegarde à deux créatures garde les deux.
- **Toucher** (`rf-toucher.js`) : tout effet démarre à `pointerdown`. Doigt posé sur la créature : elle se tourne vers lui et reste (esprit `pose`, `_tenue`), le poil se couche (brosse du rendu, réflexe `appui`), ronron, 6 ms de vibration. Relevé vite : `tapote` (sursaut, rebond, couinement). Glissé lent : caresse ; vif ou aller-retour (3 inversions) : chatouille ; deux doigts : massage ; au sol : l'appel (refuge : tout de suite ; village : au relevé, sinon le glisser déplace le panorama). Un village : toucher une créature la suit.
- **Temps du doigt** : toutes les durées viennent de `e.timeStamp` (`instant()`). Après un gel de la page, le menu attend un tour que le relevé soit traité ; un toucher bref fait pendant un gel ne l'ouvre plus (au-delà d'environ une seconde sans réponse, le navigateur annule lui-même le toucher).
- **Appui long** : **2 s immobile** sur la créature (tolérance 10 px cumulés, 14 pour une souris) ; anneau fin de 0,7 s à 2 s ; vibration 18 ms ; **menu radial** (autour du doigt) : Désert / Forêt / Refuge (les deux lieux où l'on n'est pas), Carnet, Famille (dès que Lumi est là), Pelage, Réglages. On peut glisser vers une entrée puis relâcher, ou relâcher puis toucher. Se ferme en touchant ailleurs, au bouton retour, à 8 s d'inaction.
- **Pelage** (`rf-atelier.js`) : l'atelier de la version reçue (profil de départ, motif, fourrure, robe, trois nuanciers, seconde couleur ou texture, 8 curseurs d'allure, 8 de tempérament et de voix), appliqué tout de suite à la créature.
- **Réglages** : qualité, photo HD (4 tuiles, JPEG), garder l'écran allumé, son, plein écran, vitesse du temps, nuit/jour, habitants d'un nouveau village (10 à 24), sauvegarde, à propos.
- **Le fruit** (`rf-jouet.js`) : celui de `decor.jouet` ; il roule sous le doigt, se lance, la créature le pousse ou le mange (esprit `fruit`, réflexe `mange`), déposé dans la coupelle il va dans la bauge ; un autre apparaît ensuite (`decor.remettreJouet()`).
- **Plafonds de sauvegarde** : `monde.chronique` 200 lignes, `monde.anciens` 60.
- Banc de mesure : `node banc.mjs --vp 390x844 --lieu refuge --n 1,4,12` (durée médiane d'image, appels, triangles).

## Ouvrir, assembler

- `index.html` s'ouvre tel quel, même en `file://`. Ce sont des scripts classiques, sans module ES.
- Un module absent est remplacé par son **bouchon** (`rf-etat.js`, `RF.completer()`), qui comprend un rendu de repli en 2D. La console liste alors les bouchons en place.
- `node construire.mjs` produit `refuge-autonome.html` : un fichier unique qui marche hors ligne et ne fait aucune requête réseau. Il est ignoré par git (`.gitignore`).
  - Ce qui est embarqué : la feuille de style et tous les scripts d'`index.html`, dans le même ordre, y compris `../pilotage/suivi.js`, `../inclinaison/inclinaison.js`, `../son/sortie.js` et `../son/nappe.js`.
  - Les `</script` sont échappés.
  - **L'assemblage est refusé** dans quatre cas :
    - une globale de premier niveau est déclarée dans deux fichiers ;
    - une ressource externe est chargée (script, feuille, image, `fetch`, `import`) ;
    - un nom d'outil ou de société d'IA apparaît dans nos fichiers ;
    - un prénom courant apparaît dans nos fichiers. Les listes de contrôle sont écrites à l'envers et les lignes en base64 sont sautées.
  - `--souple` signale ces problèmes sans bloquer, pour les essais.
- `node construire.mjs --images [dossier des PNG]` réécrit `rf-images.js` depuis `images/*.webp`.
  - Il y ajoute les planches **litière** et **végétation** de la Fourmilière, lues à leur place (`../fourmiliere/images`, avec leurs rectangles) : `RF.images['fo-planche-*']` et `RF.planchesFo`. La forêt en tire sa litière au sol (feuilles, brindilles, écorce, mousse, trèfle…).
- `node vignettes.mjs` : **obsolète en v2** (il n'y a plus d'accueil à vignettes) ; à supprimer avec `images/rf-vignette-*` quand `rf-images.js` quittera `index.html` (le désert et la forêt v2 ne lisent plus d'images).
  - Avec un dossier, il refait d'abord les copies WebP par `images/convertir.py` (Pillow). Les originaux ne sont jamais modifiés.
  - Tailles d'origine (textures 1024², panoramas 1536 × 1024), qualité 74, 84 pour les planches détourées.
  - `images/rf-ecorce.webp` vient de l'écorce déjà générée de la brique `feu`.
  - `rf-mousse` et `rf-eau-fond` ne sont pas embarquées (les décors ne les lisent pas).

## Fichiers et agents

| Fichier | Rôle | Agent |
|---|---|---|
| `index.html`, `refuge.css` | coquille, styles (une seule couche), pictogrammes SVG maison (dans `rf-interface.js`) | I |
| `rf-outils.js` | espace `RF`, maths, hasard à graine (`RF.PCG`, sfc32), grille spatiale, bus `RF.on / une / emit / off` | I |
| `rf-etat.js` | monde sérialisable `RF.monde`, sauvegarde v4, migration `nouk-lumi` v1 à v3, palettes de pelage, liste des modules et bouchons | I |
| `rf-interface.js` | ouverture, boucle (pas fixe de 1/60 s), vues, « Regarde ! », réalisateur, fiche, réglages, photo, lune | I |
| `rf-toucher.js` | toucher de la scène (effets immédiats, appui long de 2 s, anneau, menu radial) | I |
| `rf-jouet.js` | le fruit du refuge (roule, se mange, nourrit la bauge) | I |
| `rf-atelier.js` | atelier de pelage (entrée « Pelage » du menu) | I |
| `banc.mjs` | banc de mesure (images, appels, triangles) | I |
| `rf-carnet.js` | carnet : chronique illustrée (écrite depuis le bus), arbre des fusions en tresses, coutumes en images, trouvailles | I |
| `rf-images.js` | images générées en URL data (`RF.images`, même objet que `window.RF_IMAGES`), produit par `construire.mjs --images` | I |
| `rf-rendu.js` | moteur three.js : caméras (6 plans), lumière commune, ombres, AgX, coupe, silhouettes, sélection, qualité automatique | R |
| `rf-fourrure.js` | fourrure à trois niveaux (mèches près, coquilles au milieu, velours au loin), caresse, enduit de purée | R |
| `rf-corps.js` | corps à formes radiales (12 formes), contacts, ressorts, fusion et mitose (métaballes) | R |
| `rf-kit-decor.js` | kit de décor : matériaux triplanaires, végétation, dalle de coupe, bauge, fruits, eau, graphe | D (contrat : en tête du fichier) |
| `rf-decor-desert.js` | village des grès, et aussi `RF.decors.refuge` (abri de grès, nid) | D |
| `rf-decor-foret.js` | village des terriers, ruisseau, végétation | F |
| `rf-mouvement.js` | locomotion le long du graphe, sauts, collisions par grille | E |
| `rf-esprit.js` | besoins, humeur, mémoire, relations, choix d'activité, parole et écoute, toucher | E |
| `rf-societe.js` | familles, cycle de vie, règles, festin de la bauge, voyous, conseil, amours, fusion et naissance, météo, voyageurs | E |
| `rf-culture.js` | rites (suites de pas copiées avec mutation), découvertes, apprentissage social | E |
| `rf-langue.js` | langue de couinements, soupirs, ronrons et grognements, grammaire, dérive entre générations et villages | L |
| `rf-voix.js`, `rf-son.js` | voix, ronron, cris, bruits, ambiances, sortie commune (`../son/sortie.js`) | L |
| `vendor/three.min.js` | three.js 0.187.0, copie d'Astéria (global `THREE`) | — |

Chaque fichier commence par son contrat détaillé. Les principaux :

- **Monde** (`rf-etat.js`) : `{ version: 4, village, graine, temps: { t, jour, heure, vitesse }, creatures, familles, coutumes, langue, decouvertes, chronique, bauge, … }`.
  - Les modules ajoutent leurs propres clés : `societe`, `meteo`, `lignee`, `anciens`, `selection`…
  - Les clés en `_` sont transitoires et ne sont pas sauvegardées.
  - `temps.jour` est **fractionnaire** (1,3 = matin du jour 1) et `heure` en est la partie décimale. On affiche `Math.floor(jour)`.
- **Créature** : le contrat de rendu est en tête de `rf-corps.js`, les champs de l'esprit en tête de `rf-esprit.js` et `rf-societe.js`.
  - `taille` est le facteur complet : croissance × fusion × `profil.size`.
  - Les seuils d'âge viennent de `RF.societe.AGE_ADULTE` et `AGE_ANCIEN`.
- **Décor** : `RF.decors.<v>.creer(THREE, RF.kit, graine)`. Contrat en tête de `rf-kit-decor.js` : `nav`, `cellules`, `bauge`, `agres`, `sources`, `coupe(k)`, `hauteur`, `ciel`, `ambiance(h)`, `cameras`, `plan`, `secouer`, `creuser`.
- **Moteur** (en tête de `rf-rendu.js`) : `creer`, `chargerDecor`, `image`, `vue`, `deplacer`, `zoomer`, `choisir`, `versEcran`, `qualite`, `photo`, `mesures`, `selectionner`.
- **Évènements du bus** : `bauge:*`, `festin:*`, `fusion:debut`, `fusion`, `naissance`, `rite`, `coutume:change`, `decouverte`, `farce`, `amour`, `voyage:*`, `meteo`, `parole`, `enfant:<geste>`…
  - `texte` est une ligne de chronique, jamais un mot de la langue.
  - `lieu` sert à « Regarde ! ».
  - `fort: true` marque un moment fort.

**Ce que l'interface appelle à chaque pas ou image** :

- à chaque pas : `langue.pas(monde, dt)`, puis `mouvement.pas`, `esprit.pas`, `societe.pas` et `culture.pas` ;
- à chaque image : `voix.pas(creatures)` ;
- environ 10 fois par seconde : `son.ambiance({...})` et `son.ecouteur({...})` ;
- à la création d'un village : `langue.initialiser(monde)` et `societe.chaud(monde, decor, 1)` (un jour simulé d'un coup, derrière l'écran d'attente).

## Sauvegarde

- `localStorage['refuge-vivant.v4']`, enregistrée toutes les 15 s, à la mise en arrière-plan et à la fermeture.
- Export et import en fichier JSON depuis les réglages.
- Migration : l'ancienne clé `nouk-lumi.branches.v3` (formats v1 à v3) est lue une fois. Les créatures de l'enfant deviennent les habitants du Refuge et gardent leur pelage. Une créature dont l'ancien nom était homonyme d'une société s'appelle désormais « Sirocco ».

## Ce qui reste fragile

- **Performance en rendu logiciel** (Chromium sans tête) : plusieurs secondes par image avec 30 créatures. La première vue proche (mèches) peut figer la page plusieurs dizaines de secondes. À mesurer sur une vraie tablette (objectif : 30 images/s en vue Village).
- **Création d'un village** : environ 3 s pour le décor et 1,7 s pour le jour simulé (mesures sans tête). L'écran d'attente le masque, mais le fil principal reste bloqué.
- **Poids** : `rf-images.js` pèse 6,2 Mo, l'autonome 8,2 Mo. On peut descendre la qualité WebP dans `images/convertir.py`.
- **Population** : la société garde un équilibre entre fusions, naissances et voyageurs (logique dans `rf-societe.js`). À surveiller sur de longues durées : part de petits, taille du village.
- **Chronique** : elle est écrite par le carnet pour le monde affiché, et par la société elle-même pour un monde non affiché. Les doublons sont filtrés seulement par texte identique le même jour.
- **Une forêt déjà sauvegardée garde ses anciennes robes** : la palette plus franche ne s'applique qu'aux nouvelles créatures.

## Contacts entre les corps et vue d'ensemble

- Coût du coin intime (une créature, qualité équilibrée, 390×844, même séance) : 61 ms contre 53 pour la version reçue, soit 1,15 fois.
- Mesure du 23/12 (24 habitants, 25 jours simulés) : désert 5 chevauchements de 0,1 s, forêt 13 (0,2 s au plus), aucun long au coucher.
- `veillerVue` : vue d'ensemble vide depuis 5 s et écran non touché depuis 20 s → la caméra glisse vers la partie habitée. Suivie fondue dans une fusion → on suit celle qu'elle est devenue ; partie en voyage → on reste sur place 5 s, puis le village (avant, la caméra reculait hors du décor).
- Boucle : temps réel jusqu'à 350 ms par image, pas rattrapés dans un budget de calcul mesuré.
- Nids du désert (`nid()`) : ombre, trois torons tressés, creux de duvet sombre, brins. Purée du festin (`KIT.materiauPuree`) : relief, reflets et ronds au pixel, partagée avec la forêt.

- `rf-mouvement.js` : après chaque pas, un solveur écarte les corps (au pire ≈ 10 à 20 % du petit rayon), y compris sur les arêtes, tenus aux agrès ou dans les logis ; sur arête ou tenue, l'écart est à part du chemin (retiré avant le pas suivant). Fusion, mitose et petits portés sont exclus.
- `rf-interface.js` : en vue d'ensemble d'un village, si la composition du décor montre peu de monde, la vue vise le groupe le plus fourni (dans les bornes du panorama).

La bande sombre aux deux bords (paysage, vue reculée du coin intime) n’était pas la toile : l’ombre de l’alcôve assombrissait le sable sur toute la largeur ; elle s’arrête maintenant avec la falaise.

Ouverture sans gel (23/12) : décors en générateurs (`creerG`, joués par `RF.parTranches`), programmes compilés à l'écart (`compiler`, `compilerPoil` dans rf-rendu.js), village préparé pendant que la scène présente continue ; le refuge et le dernier village restent en mémoire.
Le sous-poil est cuit : `rf-duvet.js`, refait par `node cuire-duvet.mjs` si le calcul du duvet change. `rf-images.js` n'est plus chargé par la page (jamais lu en v2).
Toute boucle longue ajoutée à un décor doit porter un `yield` par rangée (jamais par pixel : trois fois plus lent).

Villages préparés d'avance (23/12, suite) : `route(v)` au repos (décor, programmes, maillages), les trois décors restent en mémoire (10 Mo chacun au plus) ; une entrée ensuite prend 0,2 s. Pendant une attente : 30 images par seconde au plus, tranches de 24 ms qui se suivent, une autre demande remplace la première (`S.suite`).
La qualité n'est pas jugée pendant une entrée (`RF.enEntree`).

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## 28/12 : définition relevée
Plancher de définition 0,7 de la toile (`rf-rendu.js`). À mesurer.

## Menus communs (rf-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| menu d'une créature (appui long) | inchangé ; « Réglages » ouvre ceux des menus |
| lune | bas : « La nuit » / « Le jour » |
| maison, choix du village | bas : « Villages » ; plan |
| Village, Bauge, fruit, pluie, lucioles, caméra qui se promène | bas |
| Carnet | menu gauche |
| cadran (jour, vitesse) | haut : vitesse, temps et jour |
| plein écran, son, pause, photo | rangée du haut |
| habitants, photo haute définition, oublier un village, à propos | Réglages |
| enregistrer / ouvrir un fichier | Garder |
| qualité, mouvements doux, écran allumé | Général |
| « Regarde ! », fiche, suivi | inchangés, à l'écran |

## L'aire de jeux, les corps et les longues journées (29/12)

- **Deux horloges** (`rf-etat.js`) : la vie (croissance, faim, naissances, savoirs) compte en jours de vie de 90 s (`temps.vie`) ; la lumière dure 600 s de jour puis 120 s de nuit (`RF.avancerTemps`, `temps.heure` et `temps.jour` gardent leur sens). Le repos suit la lumière. Une ancienne sauvegarde part avec `vie = jour`.
- **Corps** (`rf-mouvement.js`) : poids = taille³, rayon réel ; la position est un état (les chemins sont des lignes qu'on rejoint, jamais des sauts d'image) ; au sol, chemin calculé sur une grille quand la ligne droite est barrée ; arrivée à une place prise = place voisine ; un seul à la fois dans les tubes et les sauts ; chute au lieu de saut brusque vers le sol.
- **`rf-agres.js`** : physique à 1/120 s, bascule-catapulte (plané), balançoire, toboggan, plateformes suspendues, tube ; au refuge une petite balançoire et une petite bascule. Installé dans chaque décor par enrobage de `creerG`. Un tiers des habitants au plus, jamais la nuit ; à la fin, la créature est rendue à la marche.
- **Doigt** : toucher un agrès y appelle quelqu'un (la créature suivie d'abord) ; on tire la balançoire ; on pèse sur un bout de la bascule.
- Les anciens agrès (racine, liane, branche, champignon…) gardent leur ancien jeu guidé.
- Fragile : en forêt, quelques trajets sont encore abandonnés près de la falaise et du ruisseau ; les jeux ne sont pas mesurés sur une vraie tablette.
