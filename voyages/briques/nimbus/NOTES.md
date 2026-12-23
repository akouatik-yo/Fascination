# Nimbus — le ciel et la foudre (lot 5)

Ouvrir `nimbus-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`, images en base64) directement en file:// : aucun accès réseau, aucune police. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES) ; il marche aussi en file://, sauf « Télécharger le HTML », qui ne fonctionne que depuis le fichier autonome.

Reconstruire le fichier autonome : `node construire.mjs` (produit aussi `nimbus-archive.js` depuis `egide-archive.html`).

Module reçu : une fusion de deux modules (un ciel et un théâtre de la foudre) préparée par le commanditaire à partir de duels arena.ai, livrée avec les deux modules séparés. Analyse du premier temps : scratchpad de la session (`lot5/ANALYSE.md`), résumée ici.

## Fichiers

| Fichier | Rôle | Taille |
|---|---|---|
| `index.html` | page, styles, interface (une seule pour le ciel et la foudre) | 59 Ko |
| `nimbus-images.js` | vignettes des scènes et des salles, décors et jouets des créations, décors des nuits (phare, méduse, glace) (WebP, JPEG en base64) | 0,99 Mo |
| `nimbus-archive.js` | la salle d'archive en chaîne JSON (produit par `construire.mjs`, ne pas modifier) | 275 Ko |
| `egide-archive.html` | la source lisible de la salle d'archive (cour aux éclairs, Spectre, Prisme, régie libre) | 270 Ko |
| `astronomy.min.js` | Astronomy Engine 2.1.19 (MIT, © Don Cross), seule bibliothèque d'éphémérides depuis le lot 6 (a remplacé SunCalc) | 116 Ko |
| `lune-carte.js` | carte de la Lune 512 × 256 px, niveaux de gris, en base64 (Solar System Scope, CC BY 4.0 ; voir « Apports d'Astéria ») | 47 Ko |
| `nimbus-ciel.js` | le moteur du ciel du module reçu (nuages en volume, atmosphère, astres, précipitations, son, interface), retouché | 281 Ko |
| `nimbus-lumiere.js` | **LUMIERE**, la lumière commune : calques matière / émission, persistance, halo en pyramide, lumière portée, reflets, tirage AgX | 20 Ko |
| `nimbus-glace.js` | **GLACE**, les prismes du palais de givre (réfraction par pixel), dessinés dans l'émission de LUMIERE | 11 Ko |
| `nimbus-foudre.js` | **FOUDRE**, les quatre créations (ferrailleurs, sphère, cabinet, iris) rendues par LUMIERE sur leur photo | 25 Ko |
| `nimbus-scene.js` | les nuits, Belle-Île, la cellule, la foudre du ciel et son tonnerre, les concerts, le phare, les farfadets, le catalogue, les salles, l'éveil | 48 Ko |
| `construire.mjs` | assemblage du fichier autonome | 1 Ko |
| `LICENCE-astronomy-engine-MIT.txt` | avis de licence d'Astronomy Engine | 1 Ko |
| `nimbus-autonome.html` | tout ce qui précède dans un seul fichier | 1,67 Mo |

Ordre de chargement : images, archive, astronomy, lune-carte, ciel, lumière, foudre, scène (`boot()` est appelé à la fin de `nimbus-scene.js`).

## Ce qui a été fait, point par point (plan A/B/C du premier temps)

### C1 — Textes
- **Tutoiement partout** (décision du commanditaire) : le ciel vouvoyait, la foudre tutoyait. Toutes les phrases visibles du ciel (aide, atlas, bulles, titres d'attribut), des créations et de la salle d'archive (« Touchez » → « Touche », « Variez l'ordre de vos tirs » → « Varie l'ordre de tes tirs », etc.) ; vérifié par recherche des formes en -ez, « vous », « votre », « vos » (restent seulement les noms propres Casiez et Quilez).
- Retirés : le prénom du commanditaire, les noms d'outils d'IA, les phrases de fabrication (« Les cinq essais Arena de … », « Sept archives Arena, onze programmes », « Dans les créations Arena… »). La provenance est dans `voyages/CREDITS.md` (lot 5) et une phrase neutre de l'atlas (« Essais d'origine : duels arena.ai, y compris les images des salles de la foudre »).
- Corrigés : l'atlas et la fiche du cumulonimbus disaient « aucun éclair ni tonnerre n'est rendu » ; l'atlas a maintenant une section « La foudre » ; SunCalc 2.1.4 cité à la place de 1.9.0 ; la date de l'aurore suit la scène fusionnée.

### C3 — Une seule interface
- **Un seul bandeau** (foudre, son, photo, réglages, plein écran), 44 px partout. Le bouton « Égide ↗ » du bandeau et la carte « Égide » du tiroir sont supprimés : les salles de la foudre sont des cartes du même catalogue que les scènes du ciel.
- **Un seul son et un seul réglage d'éclats** pour tout le module : le bouton son du bandeau (et sa copie dans la barre d'une salle) règle le ciel, les créations et la salle d'archive (pont `nimbusRegle` ajouté dans l'archive) ; le curseur « Éclats lumineux » est déplacé de l'onglet Scènes vers Réglages et s'applique au ciel et aux salles. Les boutons Son, Éclat, Plein écran et Infos propres à l'archive sont cachés ; ceux de la coque (Son ○, Éclat 60 %, Ⅱ, ⛶, ÉGIDE, ×, ☁ Nimbus) n'existent plus.
- **Un seul retour** : dans une salle, une barre « ‹ » + titre + son + plein écran, du même dessin que le bandeau du ciel ; Échap et le bouton retour d'Android (`nimbusBack`) ferment la salle.
- **Onglet Scènes compact** : deux boutons de parcours, puis quatre rangées défilant à l'horizontale (Les nuits, Le ciel, Belle-Île, La foudre) de cartes à vignette, la journée évolutive et les moments clés. À 390 px : voir « Mesures ».
- **Même règle de repos pour toutes les scènes** : les nuits ne cachent plus l'interface seules au bout de 4,5 s (elle ne s'efface qu'en voyage ou en plein écran, comme ailleurs).
- **Cibles tactiles ≥ 44 px** : outils du bandeau, lecture, vitesse, raccourcis, onglets, réglages, segments, puces, liens des crédits (zone agrandie), boutons des salles. Restent sous 44 px à l'œil les repères de lever et de coucher de la frise (16 × 19 px), mais leur zone de toucher est agrandie de 12 px de chaque côté.

### C4 — Tri des doublons (règle du commanditaire : garder une seule variante par famille, qui reprend le meilleur des autres)
Le module avait 69 entrées (33 ciels, 36 salles) ; il en garde **38** (30 ciels, 8 salles). Rien n'est rangé dans un « grenier ».

| Famille | Variantes reçues | Gardée | Repris des autres | Supprimées |
|---|---|---|---|---|
| Sphère à plasma | La sphère captive (création), Le globe 3D, Le globe parallèle, Le premier globe, Globe · montage 4 | **La sphère captive** (la plus belle : photo du globe, multi-doigts, ponts entre doigts, 5 gaz, éruption, démonstration) | des globes 3D (manche 3, variante parallèle) : l'**hésitation des filaments** avant de rejoindre un doigt (ils sondent et frémissent), la **bouffée de plasma au repos** ; des globes de la manche 3 : les gaz colorés **par leurs raies d'émission** (table CIE au lieu de teintes choisies) | les 4 globes (la salle n'est plus proposée ; son code reste dans l'archive, qui porte aussi d'autres salles) |
| Orage | La grande araignée, La vallée s'éveille, Nuit d'orage, Sous la voûte, La trouée, L'écho du lac, Orage amélioré, Orage de transition, Orage · montage 4, Le premier croquis, **et l'orage du ciel de Nimbus** | **l'orage du ciel** (vrais lieux, vraie heure, vrais nuages) | de La grande araignée : l'**impact exact** au sol, l'éclair **dans le nuage** quand on touche le ciel, la **charge** au doigt maintenu (super-éclair), le **traceur**, les **perles** du canal, le tonnerre **en trois bandes** avec **écho du lieu** ; de La vallée s'éveille : le **carnet d'orage** (distance, compte à rebours du tonnerre) | les 10 orages des salles |
| Spectre (spectacle organique) | Spectre originel, Spectre intermédiaire, Spectre, Spectre · variante, Spectre · montage 4, Voûte de lumière (son ancêtre) | **Spectre** (dernière manche : chaîne audio sans écrêtage, réverbération légère, bus séparés par salle) | — (la variante de la manche 3 n'apporte qu'un réglage audio plus ancien) | 5 |
| Prisme | Prisme, Prisme · variante, Prisme · montage 4 | **Prisme** (dernière manche) | — | 2 |
| Synthé | La régie libre, Synthé · variante, Synthé · montage 4 | **La régie libre** (dernière manche) | — | 2 |
| Cour aux éclairs | La cour aux éclairs, La sculpture, La première cour, La cour parallèle, Cour de transition, Atelier · montage 4 | **La cour aux éclairs** (7 machines dont la sculpture, 6 réactions secrètes) | — (la sculpture y est déjà) | 5 |
| Créations uniques | La nuit des ferrailleurs, Le cabinet des arcs, L'iris électrique | gardées | — | — |
| Aurores | Aurores boréales (10 oct.), Tempête boréale (21 janv.) | **Aurores boréales** | de Tempête boréale : la tempête géomagnétique (couronne cramoisie à 630 nm, bordure violette), la neige, la date ; le nom simple reste | Tempête boréale |
| Poudrin de glace | Queyras, Belle-Île | **Queyras** (halo, parhélies, colonne) | — | Belle-Île |
| Lenticulaires | Crépuscule lenticulaire (Queyras), Vent de lenticulaire (Belle-Île) | **Crépuscule lenticulaire** | — | Belle-Île |
| Neige | Averse de neige (Aubrac), Neige fine du soir (Belle-Île) | **Averse de neige** | — | Belle-Île |
| Couchant clair sur la mer | Couchant sur la mer (cap Sizun), Coucher limpide (Belle-Île) | **Couchant sur la mer** (la comparaison « limpide / chargé » existe déjà dans Réglages) | — | Coucher limpide |

Gardés malgré une parenté (ce ne sont pas des variantes du même élément) : Le verger des fées et Les lucioles du Périgord (spectacle / scène naturelle), Le palais de givre et Prisme (cristaux de glace sur le ciel / instrument), les trois cumulonimbus (enclume et mammatus, averse au couchant, grêle : trois phénomènes).

La salle d'archive garde **un seul** des onze documents d'archive (celui de la dernière manche, 270 Ko) au lieu de onze (1,45 Mo).

### C2 — La trame des cumulonimbus (régression de la fusion)
Cause trouvée : le moteur ne lisse les nuages en volume d'une image à l'autre que si le champ des nuages a peu bougé ; la fusion avait accéléré le vent (loi en `0,24·v + 1,92·√v` au lieu de `v^0,42`) et l'évolution des Cb (champ 2,3 fois plus rapide, bruit de détail ×2,3) : le lissage ne s'appliquait plus et la gigue d'échantillonnage restait visible en mailles. Corrigé : loi du vent de Ciel Vivant, amplitudes de bruit de Ciel Vivant (la déformation de croissance ne s'applique plus que pendant la croissance), seuil du lissage relevé (2 au lieu de 1). La naissance d'un géant garde son accélération par sa propre horloge (6 min 30 de la bulle à l'enclume).

### B2, B3 — Tous les éléments au même niveau que le ciel (LUMIERE)
Tout ce qui était dessiné au trait par-dessus le ciel ou sur les photos passe par `nimbus-lumiere.js` :
- le dessin 2D d'origine est **aiguillé** par un contexte double : ce qui est en mode « lighter » va dans l'émission, le reste (silhouettes, jouets) dans la matière ; le code de dessin change à peine ;
- l'émission devient une lumière à grande dynamique (×6), gardée dans **deux persistances** (0,085 s et 0,5 s : la rémanence d'un éclair) ;
- **halo en pyramide** (13 lectures, moyenne de Karis au premier palier, remontée en tente, 6 paliers) ; les traits n'ont plus que leur cœur et un corps teinté, le halo vient de la pyramide ;
- **lumière portée** : les paliers larges éclairent la mer, le lac ou le sol sous l'horizon (teinte du sol selon le lieu), et, dans les créations, la photo et les jouets ;
- **reflets** sur la mer et les lacs (Cap Sizun, Belle-Île, Dune du Pilat, Abisko, Tromsø) : symétrie autour de la ligne d'horizon, rides, étirement, Fresnel (brique `artifice` 5) ;
- **tirage** : la même exposition que le ciel et la même courbe (`develop` du ciel : AgX de jour, épaule neutre de nuit), grain ; posé sur le ciel en mode « screen » (le noir ne change rien), opaque dans les créations ;
- la salle d'archive finit maintenant son image par **AgX** (au lieu d'ACES), comme le ciel.
La profondeur : les méduses les plus lointaines sont plus petites et voilées ; les éclairs lointains plus fins et plus pâles ; l'orage à 250 km n'est qu'une lueur dans un nuage sur l'horizon.

### B1, B4, B5 — Tonnerre, Wake Lock, couleurs, gestes
- **Tonnerre à la vraie distance** : chaque éclair a une distance (au sol, d'après l'angle sous l'horizon, de 0,4 à 9 km ; dans le nuage, celle de la cellule ou 2 à 14 km) ; le son part à `d / 0,343` s, claquement seulement en dessous de 2,5 km, roulement en morceaux espacés selon la distance, grondement ; amplitude en `1 / (1 + d / 2,2)` ; écho par lieu (convolution : lac long, mer courte, montagne à retours discrets, plaine) ; rien au-delà de 25 km. Le **carnet d'orage** affiche la distance et le compte à rebours.
- **Wake Lock** demandé au premier toucher et à chaque retour sur la page.
- **Couleurs calculées** (table CIE 1931 de FKR) : l'éclair (N II 399,5 / 463,0 / 500,5 / 567,9 / 594,2 nm, Hα 656,3 nm et le continuum du canal chaud), les farfadets (premier système positif de N₂ en haut, second positif au pied), le feu de Saint-Elme (N₂ et N₂⁺), les gaz de la sphère (argon, néon, xénon, raies de l'aurore).
- **Gestes** : la rotation du ciel passe par les points groupés des Pointer Events et le filtre One Euro, avec une demi-avance sur le point prédit.

### C5, C6, C7, C9 — Cristal, phare, Belle-Île, géant, portrait
- **Le palais de givre** : onze prismes de glace hexagonaux (colonnes et plaques) en vraie 3D, tournant autour d'une lanterne, avec des éclats spectraux sur leurs faces ; la lumière de la lanterne à travers les cristaux dessine **le halo de 22°** (rouge dedans, bleuté dehors) et deux parhélies : c'est le phénomène réel qui forme ce halo.
- **Le phare** : silhouette aux couleurs de la lumière du ciel (plus claire du côté du ciel clair), reflet ridé sur la mer, faisceau tournant plus visible par temps humide, lampe dans l'émission. **Feu de Saint-Elme** au paratonnerre quand l'orage est sur l'île.
- **Belle-Île recomposée** : six tableaux (les quatre autres doublaient une échappée) ; l'averse du dernier rayon et l'heure de la grêle retrouvent leur tour de cumulonimbus (couverture plus ouverte, cap sur la cellule, orage allumé).
- **Naissance d'un géant** : le premier éclair est garanti au sommet de la croissance ; la caméra suit la cellule.
- **Portrait** : harpes réparties sur la largeur visible, méduses et verger resserrés, palais centré ; dans les créations, la photo se prolonge floue et assombrie au lieu de bandes noires ; la notice du cabinet ne recouvre plus l'oscilloscope.

### C8 — SunCalc 2.1.4 (remplacé au lot 6 par Astronomy Engine : voir « Apports d'Astéria »)
Licence BSD-2-Clause vérifiée dans l'archive npm (`LICENSE`, 2026). Changements de la 2.x lus dans le README : degrés au lieu de radians, azimut compté depuis le nord, hauteurs **apparentes** (réfraction ; parallaxe de la Lune comprise), `getMoonTimes(date, lat, lng, utcOffset)`. Un adaptateur dans `nimbus-ciel.js` rend l'interface 1.9 au moteur (radians, azimut depuis le sud) ; `getAstro` n'ajoute plus sa propre réfraction ni sa parallaxe (sinon elles seraient comptées deux fois) ; les levers et couchers de Lune viennent de `getMoonTimes` sur le jour civil du lieu. Le temps sidéral garde la formule de la 1.9 (il ne sert qu'à tourner les étoiles).

### C11 — Expériences ajoutées
- **L'orage lointain** (nouvelle nuit, Belle-Île) : un orage à 240–270 km sous l'horizon, qu'on ne voit que lorsqu'il s'allume de l'intérieur ; éclairs muets (le carnet le dit : trop loin pour l'entendre) ; **farfadets rouges** entre 50 et 90 km d'altitude, 13 à 20° au-dessus de l'horizon, rouges en haut et bleutés au pied, quelques dizaines de millisecondes (justes : on ne les voit que de loin et de nuit).
- **Feu de Saint-Elme** au sommet du phare pendant les orages sur l'île.

### Les photos des créations (décision du commanditaire : garder et harmoniser)
Gardées, ré-encodées en WebP qualité 80 (1,40 → 0,8 Mo) ; rendues par LUMIERE en « photo » : décodées en linéaire, éclairées par une ambiance (0,86) et par la lumière portée des éclats (les paliers larges du halo), les jouets aussi ; même tirage que le ciel. Un éclair près d'un jouet ou de la sphère éclaire le décor autour.

## Reporté (pistes)
- **B8** compositeur d'orage (frise multipistes : éclairs, notes de la régie libre, heure, nuages) avec `briques/artifice/compositeur.js`.
- **B9** bac à sable de la foudre (paratonnerres, arbres, clocher, machines) avec `briques/artifice/bac-a-sable.js` et un claquage de type DBM (`s-foudre.js`).
- **C10** relier les salles d'archive au ciel (même lieu, même heure).
- **A4 à A8** (vers les autres briques) : précipitations éclairées par les feux, ciel du désert par table de transmittance, grand voyage de Voyages entier, damier adaptatif, cumulus cuits au-dessus du désert.
- Autres expériences de C11 non faites : rayon vert, éclair en boule, orage volcanique (lien avec `lave`), nuages noctiluques, gloire et spectre de Brocken, bobine Tesla qui chante.
- Persistance et halo dans la salle d'archive (son propre moteur WebGL) : seule la courbe a été unifiée.

## Mesures (17/12/2026)

Chromium sans tête, rendu GPU logiciel **SwiftShader** sur 4 cœurs, `nimbus-autonome.html` en file://, densité de pixels 1, qualité « Auto » (la définition du ciel tombe à 0,54 partout sous SwiftShader, avant comme après). Ciel : images réellement rendues par seconde (appels de `renderer.render`) pendant 4 s après 3 s d'installation. Salles : `requestAnimationFrame` par seconde (avant : la coque d'origine, où 60 voulait souvent dire « scène au repos » ; après : la salle en jeu, un toucher au centre). Même protocole qu'au premier temps ; ces chiffres classent les scènes, ils ne prédisent pas une tablette. L'écart d'une mesure à l'autre est d'environ ±1,5 i/s.

| Scène | avant 1280 | après 1280 | avant 390 | après 390 |
|---|---|---|---|---|
| nuages | 9,9 | 9,2 | 30,3 | 25,2 |
| aurora | 8,7 | 7,2 | 26,7 | 21,7 |
| story_aubrac | 3,3 | 3 | 4,8 | 5,4 |
| sea | 10,7 | 9,1 | 27,7 | 29 |
| full_moon_eq | 7,3 | 5,8 | 12 | 13,5 |
| clear_dawn | 10,4 | 10,8 | 28,1 | 29,3 |
| lenticular_dusk | 9,6 | 10,1 | 21,7 | 20,7 |
| cb_anvil | 4,5 | 3,4 | 6,6 | 6 |
| autumn_rain | 4,4 | 4,7 | 5,7 | 6,4 |
| winter_snow | 5,5 | 3,6 | 8,7 | 7,9 |
| diamond_dust | 10,9 | 10,5 | 26,1 | 28 |
| dream | 11,7 | 8,4 | 32,1 | 29,1 |
| meteors | 10,9 | 12,9 | 35,7 | 31,4 |
| nebula | 10,1 | 10,6 | 35,6 | 31,9 |
| bow | 7,2 | 7,7 | 10,3 | 12 |
| rose | 9,6 | 9,4 | 28,1 | 28,4 |
| sylve | 12,1 | 7,1 | 28,4 | 13 |
| polar_song | 7,6 | 6,2 | 23,1 | 11,7 |
| medusa | 9,2 | 6,1 | 18,6 | 10,7 |
| orchard | 9,8 | 5,5 | 19,9 | 11,6 |
| genesis | 6 | 6,6 | 8 | 10,5 |
| crystal | 8,9 | 6,4 | 28 | 13,8 |
| farfadets | — | 4,2 | — | 6,2 |
| ile_reference | 3,4 | 3,6 | 4,2 | 4,5 |
| ile_both | 5,6 | 4,7 | 8,2 | 8,9 |
| ile_croissant | 5,5 | 7 | 9,9 | 9,4 |
| ile_lastray | 3,5 | 3,6 | 5 | 4,7 |
| ile_overcast | 5,4 | 4,4 | 8,5 | 6,2 |
| ile_grele | 4,4 | 5,7 | 6,1 | 6,8 |
| aurora_abisko (supprimée) | 9,1 | — | 20,5 | — |
| ile_clear (supprimée) | 11,5 | — | 29,5 | — |
| ile_neige (supprimée) | 5,5 | — | 8,2 | — |
| ile_lenticulaire (supprimée) | 13,2 | — | 26,3 | — |
| ile_poudrin (supprimée) | 12 | — | 27,2 | — |

| Salle | avant 1280 (rAF/s) | après 1280 | avant 390 | après 390 |
|---|---|---|---|---|
| fun | 59,7 | 24,5 | 60 | 19,8 |
| ball | 28,2 | 24,3 | 53 | 21 |
| lab | 59,3 | 25 | 59,9 | 24 |
| iris | 33,6 | 25 | 57,7 | 25,3 |
| a6-1 | 8,4 | 8,8 | 24,9 | 28,8 |
| a6-3 | 8,4 | 7,5 | 21,3 | 22,3 |
| a6-4 | 12,5 | 11 | 30,5 | 36,8 |
| a6-5 | 19,1 | 13,8 | 51,3 | 37,8 |

Lecture :
- **Le ciel** garde sa cadence (les écarts sont dans le bruit de mesure), sauf les scènes qui allument maintenant LUMIERE : les nuits (−1 à −4 i/s en 1280 × 800) et les lucioles du Périgord (−5), qui passent par le halo, la persistance et les reflets. L'enclume reste parmi les plus lentes (couches basses en volume).
- **Les créations** coûtent davantage qu'en Canvas 2D seul (24–25 i/s en 1280 × 800, 20–25 en 390 × 844, contre 28–60) : envoi du calque d'émission, pyramide, photo éclairée. Sur une tablette avec un vrai GPU, c'est la partie à vérifier en premier.
- **La salle d'archive** : inchangée à la mesure près (la courbe AgX remplace ACES).

**Poids** : fichier autonome **2,11 Mo** (contre 4,35 Mo reçus, −51 %) : code des archives 1,45 Mo → 0,27 Mo (un document au lieu de onze), images en base64 environ 2,4 Mo → 1,45 Mo (décors des créations ré-encodés, vignettes des salles supprimées sauf celles des salles gardées), second moteur de Belle-Île (192 Ko) supprimé. Compressé (gzip) : 1,36 Mo (contre 2,45 Mo).

**Vérifié** (aux deux tailles, fichier autonome, et `index.html` à 1280 × 800) : zéro erreur et zéro avertissement de la page dans la console (seuls restent les messages de performance du pilote GL de SwiftShader, « GPU stall due to ReadPixels », déjà présents dans le module reçu), **zéro requête réseau** ; parcours de toutes les scènes et de toutes les salles, Échap ferme chaque salle, son coupé et rétabli, geste maintenu (super-éclair), photo PNG, « Télécharger le HTML » (fichier autonome) ; aucun vouvoiement ni nom d'outil ou de personne dans le texte affiché ; onglet Scènes à 390 × 844 : **1 352 px pour 484 visibles (2,8 écrans) au lieu de 2 779 (5,7 écrans)** ; cibles tactiles : plus aucune sous 44 px hors les repères de la frise (zone agrandie).

## Fragilités
- **Rien n'est mesuré sur tablette.** En particulier le coût de LUMIERE dans les créations, et la trame des cumulonimbus : elle a disparu à la définition 0,54 sous SwiftShader (voir `captures/planche-avant-apres-1280.png` du premier temps), mais elle dépend du lissage temporel, donc de la cadence et du vent.
- **LUMIERE** demande WebGL 2 et des cibles flottantes ; sans elles, la scène retombe sur l'ancien dessin 2D (moins beau) et les créations affichent un message.
- Le **halo de 22°** du palais de givre déborde en portrait : c'est sa vraie taille (44° de large pour une vue d'environ 28°).
- **Farfadets** : rares et brefs (quelques dizaines de millisecondes) ; à 5 images par seconde sous SwiftShader on les voit surtout grâce à la persistance.
- **SunCalc 2** : les heures de lever et de coucher peuvent différer de quelques minutes de celles du module reçu (réfraction et parallaxe désormais comptées une fois, par SunCalc).
- La salle d'archive reste un document à part (son propre moteur WebGL) : même courbe et mêmes réglages de son et d'éclats, mais pas la même lumière que le ciel (C10, reporté).
- `index.html` ne peut pas « Télécharger le HTML » (la copie hors ligne exige des scripts en ligne) : passer par le fichier autonome.
- Le son n'a pas été écouté (headless).

## Images générées (décembre 2026)

Six images générées le 17/12/2026 par l'outil en ligne de commande de l'atelier (voir `voyages/IMAGES-GENEREES.md` ; crédits dans `voyages/CREDITS.md`), toutes réussies du premier coup. Le ciel en temps réel (nuages, atmosphère, astres, éclairs) reste simulé : les images ne remplacent que des décors.

| Image | Où | Traitement | Poids |
|---|---|---|---|
| Décor de la nuit des ferrailleurs (plancher mouillé, village de tôle, grande roue, ciel d'orage), photographique | `EGIDE_MEDIA.fun` | 1600 × 900, WebP q74 ; l'horizon du plancher reste vers 70 % de la hauteur (les jouets posent dessus) | 104 Ko (au lieu de 162) |
| Planche des neuf jouets (même ordre : canard, réveil, grille-pain, tirelire, pastèque, robot, diable en boîte, pop-corn, cuvette), photographique, sur fond noir | `EGIDE_MEDIA.toys` | détourée (remplissage depuis les bords sur fond noir pur, bord adouci, couleur dé-prémultipliée), repackée en 3 × 3 cases égales de 340 px, objet posé au bas de sa case ; `sprite()` lit des cases égales (`cuts` supprimé) | 150 Ko (au lieu de 518) |
| Phare de granit sur son îlot, détouré | `NIMBUS_DECORS.phare` | 380 × 440, couleurs ramenées à 30 % ; au dessin, multiplié par la couleur du ciel (`couleurCiel`, ×2,5 de jour, ×1,55 de nuit) dans une copie mise en cache, puis posé dans la matière ; reflet ridé comme avant ; lanterne à 1,16 h (repères mesurés sur l'image), paratonnerre et feu de Saint-Elme remontés à 1,43 h | 19 Ko |
| Méduse bioluminescente sur fond noir | `NIMBUS_DECORS.meduse` | luminance seule, 300 × 711 ; teintée une fois par tranche de 10° de teinte (multiplication), posée dans l'émission (halo, persistance, reflets de LUMIERE) ; l'ombrelle se contracte au rythme d'origine et les filaments ondulent (cisaillement) ; les tentacules dessinés restent, à 40 %, pour le mouvement | 21 Ko |
| Plaque de glace hexagonale (bulles, fêlures, arêtes) sur fond noir | `NIMBUS_DECORS.givre` | 512 × 512 ; plaquée par transformation affine sur les deux bases de chaque prisme et (son cœur) sur les faces vues du palais de givre, dans l'émission (38 % × proximité) ; les arêtes et les éclats spectraux restent | 35 Ko |

Aussi : `transform` ajouté au contexte double de `nimbus-lumiere.js` (aiguillé vers la matière et l'émission) ; vignettes `medusa`, `crystal`, `ile_reference`, `ile_lastray` (cartes du catalogue) et `fun` (carte de la salle) refaites d'après le rendu, interface masquée. Sans les images (non encore décodées), le dessin d'origine prend le relais.

Gain : les ferrailleurs passent de l'illustration saturée (jouets à visages, liserés jaunes du détourage d'origine) à la même photographie nocturne que le cabinet et la sphère ; le phare de Belle-Île devient une tour de pierre sur son îlot, teintée par la lumière du ciel à toute heure (7 scènes de Belle-Île : les six tableaux, les méduses, l'orage lointain) ; les méduses ont une ombrelle et des bras translucides ; les cristaux du palais ont un volume de glace au lieu d'un fil de fer.

Poids : `nimbus-images.js` 1,45 → 0,96 Mo ; fichier autonome **2,11 → 1,67 Mo** après la retouche (gzip 1,0 Mo).

Écartées : aucune image refaite. Non traités (le rendu actuel est meilleur ou une image n'apporterait rien) : les harpes et les arbres de lumière (de la lumière pure, mieux en émission), les reliefs et forêts procéduraux du ciel (éclairés par le moteur à toute heure), le cabinet et la sphère (déjà photographiques), l'iris (kaléidoscope sans décor).

Retouche (même jour) : une sixième image, **la côte** (`NIMBUS_DECORS.cote`, une longue île basse de granit et de lande détourée sur fond noir, 1200 × 71, couleurs à 45 %, 24 Ko), remplace l'île plate dessinée derrière le phare : 8 h de long, posée sur la mer, teintée par le ciel comme le phare mais plus sombre (×1,7 de jour, ×1,1 de nuit : plus lointaine), reflétée ; la teinte du phare et de la côte passe par une seule fonction `teinte()` mise en cache. En portrait, la nuit des ferrailleurs pose la rangée du bas sur le plancher (à 80 % de la hauteur, jouets un peu plus petits) au lieu de son bord.

Vérifié (Chromium sans tête, SwiftShader) : parcours des 29 scènes et des 8 salles à 390 × 844 et 1280 × 800 (fichier autonome) et à 1280 × 800 (`index.html`) : zéro erreur ou avertissement de la page, zéro requête réseau. Captures avant / après des scènes touchées dans le scratchpad de la session (`images-nimbus/captures/`). Limites : aucune connue après la retouche ; rien n'est encore vu sur tablette.

## Trame des cumulonimbus en définition réduite (retouche du 17/12/2026)

La trame en points au bord des Cb (« L'heure de la grêle », « L'averse du dernier rayon », l'enclume) restait visible sous SwiftShader. Ce n'est pas un défaut de capture : toutes les images étaient bien lissées (`uHistory` 0,77 à chaque image), mais la qualité « Auto » descend à la définition 0,54, donc au mode à 16 pas, et la couche des nuages n'a plus que 375 × 234 texels agrandis environ 3,4 fois. En pleine définition et après plusieurs secondes en pause, la trame disparaît. Une tablette dont la cadence tombe sous 23 i/s passe dans ce même mode, d'où la correction, réservée à ce mode (`uDetail` < 0,45) : un filtre en tente de 3 × 3 texels (4 lectures bilinéaires) quand le rendu lit la couche des nuages, et un lissage temporel plus long (0,86 au lieu de 0,77, avec le même rejet quand la couverture change). La cadence est inchangée (mêmes nombres d'images rendues sur 4 s : 23, 17 et 20 pour la grêle, le dernier rayon et l'enclume) ; la pleine définition n'est pas touchée.

## Apports d'Astéria (lot 6, 17/12/2026)

Sources touchées : `nimbus-ciel.js` (adaptateur, nuanceur, éclipses), `nimbus-scene.js` (catalogue), `nimbus-images.js` (deux vignettes), `index.html` ; nouveaux : `astronomy.min.js`, `lune-carte.js`, `LICENCE-astronomy-engine-MIT.txt` ; retirés : `suncalc.js`, `LICENCE-suncalc-BSD2.txt`. Fichier autonome reconstruit par `construire.mjs` (aucune requête réseau, `</script` échappé).

### A1 — Astronomy Engine à la place de SunCalc, et les planètes
- **Une seule bibliothèque d'éphémérides.** L'adaptateur `EPH` (section 1 de `nimbus-ciel.js`) garde l'interface du moteur (radians, azimut depuis le sud, hauteur apparente : `getPosition`, `getMoonPosition`, `getMoonIllumination`, `getTimes`, `getMoonTimesWindow`, `getSiderealTime`) et ajoute `getPlanets`, `getMoonAxes`, `getShadow`, `getSunMoonSeparation`. Levers, couchers et crépuscules : `SearchRiseSet` (Soleil, Lune) et `SearchAltitude` (−6°, −12°, +6°), midi solaire : `SearchHourAngle`. L'avis de licence de SunCalc et sa ligne de crédits sont retirés ; ceux d'Astronomy Engine (MIT) les remplacent dans les notices et la liste des briques open source de l'atlas.
- **Vérifié contre l'ancien fichier autonome** (6 lieux, 5 dates, 27 instants par jour, `getAstro` des deux versions) : Soleil et Lune, au-dessus de 3° de hauteur, écart de hauteur ≤ 0,011° et d'azimut ≤ 0,016° ; fraction éclairée ≤ 7 × 10⁻⁵, phase ≤ 2 × 10⁻⁵ ; lever, coucher, crépuscules, heure dorée, midi, lever et coucher de Lune : ≤ 6 s d'écart, aucune présence qui diffère (jours polaires d'Abisko compris : dates invalides des deux côtés). Les deux modèles de réfraction ne s'accordent qu'à 0,08° dans le degré au-dessus de l'horizon et 0,17° juste dessous (essai sur 60 000 instants, voir `artifice/NOTES.md`). Balayage de sécurité : 10 lieux × 5 dates × 15 heures, aucune valeur invalide.
- **Planètes** : Mercure, Vénus, Mars, Jupiter, Saturne à leur position apparente (`EPH.getPlanets`, magnitude recalculée une fois par jour). Dans le nuanceur du ciel (`renderPlanets`), un **point fixe et net** (ni scintillement ni aigrettes, contrairement aux étoiles), plus un halo très léger ; teinte propre à chaque planète (Mars orangée, Saturne jaune pâle, Vénus et Jupiter crème) ; éclat `0,5 + 0,4 (1,2 − magnitude)` borné à [0,55 ; 2,3] (Vénus ≈ 2,3, Jupiter ≈ 2,0, Saturne ≈ 0,8, Mars ≈ 0,55, les plus brillantes étoiles ≈ 1,8) et terni près de l'horizon ; atténué comme les étoiles (nuages, clair de Lune, transmittance de l'air). Même lieu que la scène (Nimbus a déjà ses lieux : aucun lieu par défaut, jamais la position de la personne). Le mode 2D dessine aussi les planètes (points sans scintillement).
- **Essai de date** : `nimbus-autonome.html?date=2028-03-28T22:30:00+02:00&lieu=aubrac#meteors` impose l'instant (converti à l'heure locale du lieu) et le lieu ; ce soir-là Vénus (19°, ouest-nord-ouest) et Jupiter (38°, sud-est) sont levées, avec un croissant de Lune près de Vénus.

### A2 — Lune aux vraies mers
- La Lune dessinée par le nuanceur lit désormais `lune-carte.js` (512 × 256, niveaux de gris, 35 Ko en JPEG) au lieu de la texture procédurale de 128 px (`buildMoonTexture`, retirée). La normale du disque est portée dans le **repère de la Lune** (`EPH.getMoonAxes` : pôle nord et méridien d'origine IAU d'Astronomy Engine, `RotationAxis`) puis lue en longitude et latitude sélénographiques : **libration et orientation exactes** (le repère donne la même longitude et latitude du point sous-terrestre que `Libration` : −7,84° / −4,20° contre −7,85° / −4,17° le 17/12/2026). Phase et bord éclairé viennent toujours de la direction du Soleil : pas de nouvel angle à régler. Mipmaps pour la Lune qui occupe peu de pixels. Albédo `0,1 + 1,05 t^1,25` pour garder le contraste des mers sans noircir le disque ; l'ancien relief (carte de hauteur) est retiré : l'albédo d'une carte n'est pas une topographie.
- Crédit, mot pour mot : « Cartes des planètes, de la Lune et du Soleil • Solar System Scope, CC BY 4.0 • https://www.solarsystemscope.com/textures/ » ; la carte est dérivée (réduite à 512 × 256, niveaux de gris), ce que dit l'atlas.

### A3 — La prochaine éclipse
- **Recherche** (`chercherEclipses`, au chargement, à partir de la date de l'appareil, pour l'Aubrac) : `NextLocalSolarEclipse` (couverte à 20 % au moins, Soleil à plus de 5° au maximum) et `SearchLunarEclipse` / `NextLunarEclipse` (totale ou partielle à 20 % au moins, Lune à plus de 2° au maximum). Au 17/12/2026 : **Soleil, 2 août 2027**, partielle à 68 % (maximum 11 h 00 heure d'été, début 9 h 55, fin 12 h 10, Soleil à 45°) ; **Lune, 31 décembre 2028**, totale (ombre de 16 h 07 à 19 h 37, totalité de 17 h 16 à 18 h 28, maximum 17 h 52, Lune à 5,5° dans l'est-nord-est). Écartées par la règle : 20/02/2027 (pénombrale), 12/01/2028 (partielle à 3 %), 06/07/2028 (Lune sous l'horizon), 26/01/2028 (Soleil sous l'horizon au maximum). La règle se rejoue à chaque ouverture : une fois ces éclipses passées, la scène montre la suivante ; si rien n'est trouvé, la carte n'existe pas.
- **Deux scènes** dans « Le ciel » du catalogue : « La prochaine éclipse de Soleil » et « La prochaine éclipse de Lune » (cartes, vignettes prises sur Nimbus lui-même). Date et heure réelles, 60× (une éclipse en 2 à 3 minutes), la vue suit l'astre (le Soleil ou la Lune montent et tournent pendant les deux heures ; toucher pour reprendre la main), zoom jusqu'à 12°, puces des temps forts (début, maximum, fin ; entrée dans l'ombre, totalité, sortie).
- **Éclipse de Soleil** : pendant l'éclipse, la Lune prend le rayon du Soleil de Nimbus (agrandi pour la tablette : 1°) multiplié par le vrai rapport des diamètres, et son écart au Soleil est multiplié du même facteur (fondu entre 5,7° et 2,9° d'écart) : le recouvrement à l'écran est celui du ciel ; la part cachée est calculée sur les vrais rayons (`aireCachee`). Le disque solaire est découpé par la silhouette de la Lune, son halo suit la part visible, la lumière du jour baisse (modérément : l'œil s'adapte ; très fort au-delà de 90 %). La partielle à 68 % se voit en croissant solaire, avec les cirrus et les altocumulus de la scène.
- **Éclipse de Lune** : géométrie exacte de l'ombre de la Terre au niveau de la Lune (cône d'ombre et de pénombre, parallaxe du lieu comprise, `EPH.getShadow`), ombre cuivrée (jusqu'à un huitième de la lumière), pénombre qui assombrit doucement ; la lumière de lune du paysage et des nuages suit la part éclairée du disque (intégrée sur environ 130 points) : en totalité les étoiles se renforcent. La scène commence 25 minutes avant la fin de la totalité et montre la sortie de l'ombre, le plus beau moment.
- **Limites** : pas de couronne ni de « bague de diamant » (aucune éclipse totale n'est visible d'un lieu de Nimbus) ; le mode 2D ne dessine pas les éclipses (Lune et Soleil restent ceux de la phase) ; la teinte de la lumière pendant la partielle n'est pas modélisée.

### Poids et vérification
- Fichier autonome : **1 754 008 → 1 913 312 octets (+159 Ko)** : Astronomy Engine +116 Ko, carte de la Lune +47 Ko, deux vignettes +1 Ko, code des planètes et des éclipses +25 Ko, moins SunCalc (26 Ko) et la texture procédurale de la Lune.
- Chromium sans tête (SwiftShader) : fichier autonome à 390 × 844 et 1280 × 800, scènes `meteors`, `full_moon_eq`, les deux éclipses (début, maximum, fin) et le mode 2D : **zéro erreur ou avertissement console, zéro requête réseau**. Captures : `apports-asteria/captures/` du bloc-notes (hors dépôt).
- Non mesuré : la cadence sur tablette (le calcul d'Astronomy Engine est refait à chaque image, environ une demi-milliseconde ; les magnitudes une fois par jour).

## Plan croisé, vagues 2 et 3 (20/12/2026) : la mer, la sortie son commune

Sources touchées : `nimbus-ciel.js` (passe principale, branche de l'eau seulement ; sortie son), `nimbus-foudre.js` (sortie son), `index.html` ; retirés (doublons des briques) : `astronomy.min.js`, `lune-carte.js`, `LICENCE-astronomy-engine-MIT.txt`, lus dans `../ciel/` (mêmes octets) ; nouveau chargement : `../son/sortie.js`. Avant/après : bloc-notes `croise/v2/Y/`.

### La mer (vague 2, n° 9)
- **Houle et mer du vent** (`merPente`) : l'eau est un plan vu de 14 m (la falaise du cap ; 4 m au bord du lac d'Abisko), dix trains d'ondes de 72 m à 1 m (vitesse de la dispersion en eau profonde, éventail de directions qui s'ouvre vers les petites, crêtes légèrement gauchies) et deux octaves de bruit pour le clapot. Chaque train s'efface quand il devient plus fin que l'empreinte du pixel sur l'eau ; sa pente non résolue rejoint une rugosité. Le lac n'a que des rides (amplitude × 0,38).
- **Reflets** : le ciel, les nuages, les aurores et la rive sont lus dans la direction réfléchie par la normale résolue (la couche des nuages au pixel dont le miroir est cette direction, exact pour une eau plate) ; le dos des vagues renvoie le ciel de la crête d'avant ; vers l'horizon le reflet est moins brisé, comme dans Nimbus d'origine. La rive (montagnes d'Abisko, côte vue vers l'est) se reflète presque en miroir (la direction réfléchie n'y compte que pour 20 %) : sans cela, la houle la hachait en tirets sombres. Fresnel de la facette : la houle se lit en faces sombres et dos clairs.
- **Reflets brisés du Soleil et de la Lune** (`merEclat`, d'après les colonnes de reflets et le chemin de lune d'Artifice) : loi statistique des facettes autour de la pente résolue, le chemin s'élargit vers l'horizon, scintille sur les crêtes, s'éteint sous les nuages (la couche des nuages au même pixel) et sous les bancs de brouillard. Le disque du Soleil n'est plus reflété en miroir (il passe par ses éclats).
- **Les ciels n'ont pas bougé** : temps et hasard figés, mêmes images comptées, scènes `sea`, `rose`, `aurora`, `nuages`, `autumn_rain`, `clear_dawn` à 390 × 844 : **0 pixel différent au-dessus de la rangée de l'horizon** (le premier pixel changé est sur cette rangée) ; même résultat à 1280 × 800 regard à 3° (`sea`, `rose`, `aurora`, `autumn_rain`), `clear_dawn` (sans eau) identique en entier. Le mode « beau temps » (`uFair`, Au fil des nuages) garde sa mer maritime par-dessus.

### Son (vague 3)
- La nappe (`NimbusAudio`, après sa garde d'origine) et la foudre passent par `SORTIE_AUDIO` (réglages neutres, ajustement −0,85 dB) : écart ≤ 0,05 dB mesuré hors ligne tant que le son direct n'écrête pas ; au-delà, plafond strict à −0,3 dBFS. Le son n'a pas été écouté.

### Qualité
- Pas d'adoption de `QUALITE` : les deux moteurs de Nimbus ont déjà un juge qui baisse et remonte (fenêtres de 1,6 s, montée après deux fenêtres rapides, budget de pixels) ; le gain n'est pas clair et le risque porte sur les ciels de référence.

### Vérifié
- Chromium sans tête (SwiftShader), autonome, 390 × 844 et 1280 × 800 : accueil, `sea`, `rose`, `aurora`, `nuages`, `autumn_rain`, foudre : 0 erreur, 0 requête réseau. Nuit de pleine lune vue vers l'est (26/09/2026, 22 h 30) : chemin de lune brisé. Non mesuré sur tablette ; le coût de la mer (dix cosinus et quatre lectures de texture par pixel d'eau) n'a pas été mesuré à part.

## Réserves de livraison (23/12/2026) : le palais de givre, les ferrailleurs, la fluidité des créations

**Lueurs et traits par le GPU** (`nimbus-lumiere.js`, `L.lueur`, `L.trait`, `L.decouper`, `L.glace`) : les halos ronds et les arcs ne passent plus par le canevas 2D d'émission (256 niveaux × EMAX : les grandes lueurs y faisaient des anneaux colorés autour du cabinet et de la sphère, et une trame de points autour des cristaux) mais par des instances dessinées en flottants. Un trait est l'intégrale d'un point gaussien le long de chaque segment : les segments se raccordent sans perle ni trou. Le contexte double suit lui-même sa matrice (`p.M`) ; le calque 2D n'est envoyé au GPU que s'il a servi (`cE.sale`), l'émission reste bornée à EMAX par couleur, comme avant. Ce qui reste au canevas : flammes des jouets, onde de la surcharge, textes, et les traits des concerts du ciel (inchangés).
Conséquence : la sphère, l'iris et le cabinet n'ont plus ni tracé 2D ni envoi d'image pour leurs arcs ; dans le cabinet, l'oscillogramme et les textes ne sont redessinés (et envoyés) qu'une image sur trois. Le temps suit le réel jusqu'à 120 ms par image (55 avant).
**Le palais de givre** (`nimbus-glace.js`, global `GLACE`) : dix-sept prismes (colonnes et plaques) calculés par pixel, réfraction et réflexions internes, trois indices (dispersion exagérée environ deux fois), biseaux, gradins de croissance, givre photographié ; les plaques planent à plat, les colonnes tournent. Le halo de 22° est un seul dégradé continu (rien au-dedans, bord rouge net, bleu au-dehors), les parhélies sont sur lui. Sans cibles flottantes : les anciens prismes dessinés.
**Les ferrailleurs** : l'image photographique était déjà là ; restaient des jouets éclairés en plein jour. Leur planche est mise une fois dans la nuit du décor (couleurs retenues, froid d'en haut, lampes chaudes d'en bas), l'ombre au sol est douce, et les jouets pendus n'ont plus d'ombre ni de reflet en l'air.

Ouverture et scènes sans gel (23/12, `nimbus-ciel.js`) : cartes de bruit, d'air et de volumes calculées par deux travailleurs (`Cartes`) ; les deux gros nuanceurs ont des variantes (`PARTS`) qui ne gardent que ce que la scène demande.
Un changement de scène attend ses programmes et ses cartes sous le voile de brume `#attente` ; l'ancienne scène reste dessinée jusque-là.
Une fonction ajoutée au nuanceur du ciel ou des nuages, si elle ne sert qu'à une scène, se déclare dans `PARTS`.

Concerts du ciel (23/12) : traits et méduses sont dessinés par le GPU (`LUM.trait`, `LUM.image` : texture envoyée une fois) ; le calque d'émission 2D ne sert plus qu'au phare, aux lucioles et aux vieux prismes. Planètes et axes de la Lune : repris toutes les 3 s du ciel.
