# Le feu — notes de fusion (lot 2, 07/12/2026)

> Allégée le 28/12/2026 : historique, mesures d'époque et provenance détaillée dans `../../archives/notes/feu.md` (par recherche).

Ouvrir `index.html` (scripts séparés) ou `feu-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`) directement en file:// : aucune étape de construction, aucun accès réseau, aucune police, aucune image. JavaScript simple (pas de modules ES, refusés en file://), dans cet ordre :

| Fichier | Rôle |
|---|---|
| `feu-spectre.js` | couleur par la physique : table du corps noir (Planck × CIE 1931) et couleurs des sels calculées depuis leurs raies et bandes d'émission |
| `feu-glsl.js` | tous les shaders : fluide, combustion, étincelles, boule en volume, émission, halo, composition |
| `feu-son.js` | son du feu fabriqué sur l'appareil, et détecteur de souffle au micro |
| `feu-repli.js` | repli sans WebGL2 : flamme procédurale WebGL1, sinon canevas 2D |
| `feu-moteur.js` | le moteur : GPU, scènes, bûches, outils, projectiles, cadence, pause ; API `FEU.creer(hote, réglages)` |
| `feu-page.js` | la page : sélecteur de scène, barre d'outils, réglages, micro, immersion, mémoire des réglages |
| `LICENCE-psrdnoise-MIT.txt` | licence du seul code tiers inclus |

## Ce qui est repris de la brique lave
- Les conventions de page de `briques/lave/` : titre en haut à gauche, sélecteur de scène en pilule (boutons de 44 px, rôle « radio », touches 1 à 3, flèches), panneau de réglages, bulle de message, interface qui s'efface après quelques secondes sans geste, réglages mémorisés (`localStorage` sous `try`), polices du système, variables de couleur.
- L'idée de l'état préchauffé : ici, pas d'état stocké (le fluide vit sur la carte graphique et prend en deux secondes) mais 50 à 66 pas calculés avant la première image ; le feu s'ouvre déjà pris, et chaque changement de scène repart d'un feu pris.
- Le worker n'est pas repris : tout le calcul est sur la carte graphique, le fil principal ne fait que piloter (quelques dizaines d’objets, aucune boucle sur les cellules du fluide).
- La baisse de qualité « tôt, au plus deux fois », désactivée sous automate.

## La fonction « psychédélique »

Introuvable dans les quatre archives : aucun libellé, aucun mode caché, aucun raccourci (les seules touches de v4 sont 1, 2, 3 pour les scènes), aucun cycle de teintes. La chose la plus proche est l'outil **Sels** de v4 : flammes colorées par quatre sels (cuivre, potassium, strontium, bore), qui passait au sel suivant à chaque lancer et teintait aussi la lumière sur les pierres. Considéré comme tel. Dans la fusion : six sels à couleurs calculées, la lumière du décor prend leur couleur par le halo, et le choix **« Tous »** lance les six en éventail (flamme arc-en-ciel). Le passage automatique au sel suivant n'est pas repris : il changeait le choix sous le doigt ; « Tous » le remplace.

## Ce qui reste fragile

- **Aucune mesure sur tablette.** Les chiffres SwiftShader classent les scènes entre elles ; ils ne disent rien d'un Android réel. La Boule (lancer de rayons, 14 pas × 2 bruits psrdnoise) est la plus coûteuse par pixel.
- **Le front de feu est un réglage fin.** La chimie a un seuil d'allumage : trop peu de combustible et le front s'éteint, trop et l'air chaud remplit l'écran. Réglé à l'œil et par mesures sur 6 s aux deux tailles ; un écran très large ou très étroit peut le décaler. En portrait, le pied du front passe sous la barre d'outils tant qu'elle est visible (elle s'efface après 6 s).
- **Le micro n'a pas été essayé avec un vrai micro** : sous automate, il n'y a pas de périphérique ; seul le chemin d'erreur est vérifié (message, rien ne casse, aucune demande avant le geste). En file://, certains navigateurs refusent le micro : le message le dit et le souffle tactile reste.
- Changer d'orientation reconstruit les ressources (les bûches sont replacées à l'échelle, les projectiles en vol sont abandonnés).
- Les couleurs des sels viennent de listes de raies et de bandes arrondies (valeurs de manuel) et d'une approximation analytique des fonctions CIE : justes en teinte, pas en intensité relative.
- La boule en volume est une coquille procédurale (bruit), pas une simulation 3D ; elle ne réagit aux outils que par la teinte des sels et la vapeur du fluide 2D.
- Les bûches sont des capsules (bouts arrondis), sans fente ni écorce en relief.
- Sans WebGL2, le repli WebGL1 est une flamme procédurale sans fluide : les outils n'y ont qu'un effet simple.
- La dérive fine des étincelles dépend d'un bruit pseudo-aléatoire par image : à cadence très basse, leurs traînées s'allongent (plafonnées à 7 fois leur largeur).

## Lot 5, apports de Nimbus (17/12/2026)

Sources : `feu-moteur.js`, `feu-page.js`, `index.html` ; `feu-autonome.html` reconstruit (outil d'assemblage commun du lot 5, qui redonne octet pour octet le fichier d'avant).

- **A1 — Lune et Soleil réels : sans objet ici.** Le Foyer est une cheminée, le Front de feu et la Boule de feu sont des fonds noirs : aucun ciel, aucune lumière du jour. (Un feu de camp sous la Lune réelle serait une nouvelle scène, pas un réglage.) SunCalc n'est donc pas embarqué dans cette brique.
- **Photo sans les commandes (A2).** Un bouton « appareil photo » est posé **immédiatement avant le bouton Réglages** dans les quatre briques (même icône, même info-bulle « Photo : enregistrer la scène seule, sans les commandes (P) ») et la touche **P** fait la même chose (sans Ctrl ni Cmd). L'image est le canevas de la scène seul : les commandes sont des éléments HTML posés par-dessus, elles n'y sont jamais. La copie est prise **dans la même tâche que le dessin** (le tampon WebGL n'est pas gardé), à la définition du canevas affiché (celle que l'appareil a retenue : densité de pixels plafonnée, baisse automatique de définition comprise). Fichier PNG nommé `voyages-<brique>-<scène>-AAAA-MM-JJ-HHhMM.png` (date et heure de l'appareil, aucune donnée personnelle) par un lien `download` ; message « Image enregistrée » dans la bulle de la page. En pause, la scène est redessinée à l'état courant avant la copie. Comparé à Nimbus : même idée (copie du canevas du ciel et de sa couche d'effets, PNG nommé lieu-date-heure) ; le double toucher de Nimbus qui masque l'interface n'est pas repris, parce que le toucher sert ici aux gestes (les commandes s'effacent déjà seules après quelques secondes de calme). La pilule de droite passe de un à deux boutons ; le `max-width` du `.titre` est resserré (marge à droite 230 → 284 px, 216 → 270 px sous 420 px) pour que le sous-titre ne passe pas sous la pilule. Ici : `FEU.creer(...).photo()` (promesse : redessine l'état courant, puis copie le canevas de la scène ; le HUD de visée, de projectiles et de souffle est un second canevas, il n'y est pas) ; le nom dit la scène (`foyer`, `front`, `boule`).
- **A3 — Phase à deux lobes : sans objet** (ni fumée éclairée ni brume dans cette brique).

**Vérification** : `verif.js` (le Foyer, le Front de feu et la Boule de feu, 390 × 844 et 1280 × 800, photo en marche et en pause) : **zéro erreur console, zéro requête réseau**, l'image enregistrée n'a ni titre, ni barre, ni bulle. Poids : +2 Ko (158 679 → 160 783 octets).

## Réserves de livraison traitées (23/12/2026)

- **Le Front ne s'éteint plus et n'envahit plus l'écran** (`feu-glsl.js`, `feu-moteur.js`). La ligne de feu est remontée dans l'herbe (`uSol` : hauteur de la ligne, au-dessus de la barre d'outils ; hauteur visée des flammes ; rapport de l'écran), sous elle l'air est immobile. La somme des sept foyers reste dans une plage (ils gardent chacun leur train, mais jamais tous au creux ni tous au plus fort) ; au-dessus de la hauteur visée, l'air frais dilue ce qui n'a pas brûlé (plus de nuage de feu détaché) ; les flammes ne grimpent plus le long des bords. Sur un écran large, les foyers s'élargissent et l'herbe entre eux brûle plus haut. L'herbe et les arbres prennent la lumière du pied des flammes, des brins passent devant en silhouette.
- **La Boule** : la coquille en volume se calcule aux trois quarts de la définition, avec 10 pas au lieu de 14 et un fondu avec l'image d'avant (45 ms) ; les échantillons presque vides sont sautés. Passe du volume 26,5 → 12,0 ms par image à 390 × 844 (rendu logiciel), même aspect.
- **Temps réel jusqu'à 300 ms par image** : la simulation rattrape son retard (avant : ralentie au-delà de 70 ms) ; `essaiPas` y renonce si ce sont les pas eux-mêmes qui coûtent.
- Vérifié à 390 × 844 (intensité 0,15, 0,65 et 1) et 1280 × 800 sur 24 à 60 s simulées : jamais éteint. Non vérifié : la tablette.

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## Menus communs (`feu-menu.js`) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| Sélecteur de scène `#scenes` (touches 1 à 3) | Plan (`plan/feu.js`, six scènes) ; touches gardées |
| `#bPause`, case « Son », `#bPhoto`, `#bPlein` | rangée du haut |
| Barre d'outils `#outils`, rangée `#ctx` (micro, sels, bûches) | rangée du bas (sels : bulle « Quel sel » ; bûches : bulle « Le bois ») |
| Panneau `#panneau` (feu, tirage, entretien, physique, affichage, calcul, Rallumer) | Réglages |
| Textes du panneau, note de la scène | « Notice » (colonne de gauche) |
| Ligne d'aide sous les outils | bulle brève au choix de l'outil |

Le titre reste (il s'efface au repos). Pas de clé `manette:` (souffler : le doigt de la manette suffit).

## Le grand tiroir (`feu-objets.js`, 29/12/2026)
- 49 choses à lancer (données dans `O`, un bloc par objet : chiffres, note du carnet, et `p(o, A)` quand il a un caractère). Tout passe par l'API du moteur ; dix à la fois au plus.
- Outil « Lancer » (foyer, front, boule, atelier) ; carnet en colonne de gauche, gardé dans `localStorage` `voyages-feu-carnet`. Sels, lycopode et comète sont regroupés dans « Poudres ».
- Fumée noire : sur fond sombre elle ne se voit pas, d'où les volutes dessinées (`noir`) ; nappe et jets blancs (`blanc`). Les flammes du foyer baissent tant qu'une chose occupe le feu.
- `construire.mjs` met les images de `images/` en ligne (`FEU_IMAGES2`) ; `index.html` les lit telles quelles.
- Non vérifié : tablette réelle, sons à l'oreille, vraie manette.

## L'homme de bois, l'atelier, les épreuves (29/12/2026)

- **Fichiers.** `feu-geant.js` (scène `geant` : effigie de 118 pièces, spectacle d'environ quatre minutes, foule, camp, tourbillons, aube), `feu-atelier.js` (scène `atelier`, et la trousse commune : gestes, lance, seau, mousse, sable, couverture, huit modèles, constructions gardées, « Revoir »), `feu-epreuves.js` (seize épreuves : données, jugement, interface). Les gestes et les jugements sont purs : node rejoue les solutions (`jouer(FEU_STRUCT, epreuve, script)`).
- **Scènes à structures** : chacune s'enregistre dans `FEU_PAGE.jeux[scène]` (`entrer`, `sortir`, `bas`, `pointeur`, `prend`) ; `feu-page.js` entre et sort avec la scène.
- **Silhouette du géant** : `S.regler({ contrejour })` assombrit les pièces et les fait passer devant les flammes ; `usure` ralentit la consumation pendant l'embrasement ; un brasier d'émetteurs derrière le corps et les bras les détache.
- **Propagation au contact** (`feu-structures.js`, réglage `contact`) : la flamme passe d'un morceau à celui qui le touche (le long d'une pièce, d'une pièce à l'autre, depuis une corde), vite en montant ; murs et plaques l'arrêtent ; un vent franc la porte un peu plus loin. Avant cela, rien ne courait à l'horizontale. La mèche et la corde courent maintenant d'un bout à l'autre (mèche : environ 5 cm/s, corde : 20 cm/s). Les bottes de paille brûlent trois fois plus lentement qu'avant.
- **Images** : `construire.mjs` écrit `feu-images2.js` (data URI) ; `index.html` le charge, car en `file://` WebGL refuse les images « à côté ». Les franges vertes de `images/foule.webp` sont retirées.
- **Moteur** : `m.vider()` (efface les champs d'un feu précédent), `m.ambiance(scène, v, couleur)` ; les éclairs sont d'un tiers moins forts et retombent plus longuement.
- **Mesures (sans image, machine d'atelier)** : géant en feu, 0,8 à 1,6 ms par pas de 1/60 s (structures). Non mesuré sur tablette ; au palier léger, une lampe, un groupe de spectateurs et une spire sur deux.
- **Non vérifié** : tablette et téléphone réels, sons (tambours, foule) à l'oreille, manette virtuelle et vraie manette dans l'atelier.
