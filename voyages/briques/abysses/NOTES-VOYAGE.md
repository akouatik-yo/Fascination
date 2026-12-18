# Abysses — voyage et interface (étape P1, agent V)

À fondre dans `NOTES.md` à l'assemblage. Tout ce qui suit est écrit dans : `abysses-itineraire.js`, `abysses-voyage.js`, `abysses-interface.js`, `abysses-regie.js` (nouveau), `abysses-voyage-compose.js` (nouveau), `abysses.css`, `index.html`, `abysses-amorce.js`, `abysses-outils.js`, `abysses-images-cadre.js`, et la brique `../pilotage/` (voir ses NOTES).

## Ordre de chargement ajouté

`../pilotage/manettes.js`, `../pilotage/suivi.js`, `../regie/etats.js`, `../regie/regie.js`, `../son/sortie.js`, `../son/musiques.js`, `../artifice/compositeur.js` (tous **avant** les images : le compositeur prend une copie de la page à son chargement, qu'elle soit encore légère), puis les fichiers d'Abysses comme avant, avec `abysses-regie.js` et `abysses-voyage-compose.js` après `abysses-interface.js`.

## La route (C9, C12, C14)

`abysses-itineraire.js` : `route` est la liste ordonnée des escales du rail, chacune `{ s, i, k, rdv }` — `s` indice du tableau dans `sets`, `i` le lieu (`sites`), `k` le plan de rencontres du lieu, `rdv` les rendez-vous `[seconde dans l'escale, espèce]`. Une escale dure `ESCALE` = 64 s. `legInfo(n)` rend l'entrée (n quelconque, repris modulo la longueur), `routeSet(n)` son tableau, `annexe` donne `{ songe, reel, duree }` (premier songe, dernière escale « réelle », durée d'un tour), `planifier()` recalcule `appointments` et `itinerary` après tout changement de route. `routeDefaut()` est la traversée d'origine.

Route par défaut (27 escales, 28 min 48) : **La descente** (nouvelle) · Jardin pélagique · Peignes de lumière · **Le noir habité** (son propre tableau) · Les grandes profondeurs · Lost City · **Les éponges de verre** · Les fumeurs noirs · **Le lac de saumure** · **La chute de baleine** · Plaine abyssale · **La fosse** · les quinze songes. Les rendez-vous d'origine sont gardés (même seconde dans la même escale) ; ceux des escales ajoutées viennent de `FAUNE.escales` quand la faune les propose (`appliquerFaune()`, qui ne garde que les espèces ayant une fiche), sinon d'une liste de repli.

- **Tableaux ajoutés** : `sets` gagne `surface`, `saumure`, `baleine`, `eponges`, `fosse` (indices 22 et suivants, dans cet ordre, centre et profil mesurés sur l'image puis lissés à la main) et `sets[2]` devient `noir`. Les clés sont celles d'`IMAGES_DECORS` : une escale dont l'image manque est **sautée** (la route se réduit), rien ne casse.
- **Lieux** : `sites` passe à 15 (`rail: true` pour 10 à 14 : escales du rail seulement, pas d'exploration libre) ; le champ `img` (jamais lu) est retiré (C17). `sites[10].ramp = [.03, .96]` : la profondeur affichée monte pendant toute la descente (défaut d'une escale : de 44 % à 100 %).
- **Accueil** (C9) : le premier `install()` du chargement, sans `?scene=`, embarque la traversée à l'escale 0 (la descente). `?scene=dream|lantern|atolla|…` garde l'exploration (le banc de comparaison en dépend).
- **Espèces fondues** : `known(id)` rend l'identifiant existant (alias de la faune, ou `bentho` ↔ `benthocodon`) ; `arrive`, `sendGuest`, `meeting` s'en servent.
- La traversée d'origine reste reconnaissable (planches `p1/V/planche-avant-apres-*.jpg` : 22 escales avant/après). Les vues ne sont plus identiques au pixel (parité du lacet de la caméra qui dépend de l'indice de l'escale, rendez-vous reclassés, accueil qui tire les nombres au hasard dans un autre ordre).

## Scénarios (C3, C12) — `scenario(low, t, progress, dt)` dans `abysses-voyage.js`

- **La descente** : les phares s'allument à mesure que le jour s'éteint (`sstep(.3, .85, progression)`) ; la profondeur monte de 3 à 96 % de l'escale.
- **Le noir habité** (sur le rail, 64 s) : phares allumés jusqu'à 8,5 s, **compte à rebours** 5-4-3-2-1 au centre (`#count`, de 4 à 8,5 s), extinction (le niveau tombe à 0,02) ; `DECOR.exposition` : 1 → 0,15 à l'extinction, puis remonte en 20 s (R ajoute son adaptation propre) ; `FAUNE.sillage` : de 0 à 1 de 9 à 22 s, retombe à 57 s ; pluie de lueurs sur tout le champ à l'extinction ; le siphonophore s'allume en chaîne à 33 s, l'Atolla donne l'alarme à 52 s (avec la lueur lointaine qui répond) ; les phares reviennent de 56 à 63,5 s. En **plongée libre** (site 3) : mêmes 8,5 s allumées avec le compte à rebours, puis noir définitif, sillage 1, exposition à 1.
- Hors de ces deux lieux `FAUNE.sillage(null)` : le réglage automatique de la faune.

## Interface (C10, C11, C16, C17, B7)

- Le bouton **Piloter** n'a qu'un sens (prendre / rendre les commandes, plongée libre) : depuis la traversée il plonge dans le lieu où l'on est (`libreDe(i)`), depuis une fiche en 3D il revient d'abord à la plongée. « Retour » est dans la ligne d'identité (« Reprendre la plongée »). Le poste de bord (phares, visée) s'ouvre par le sondeur ; le bouton « Explorer ce site librement » (ou « ce jardin ») est dans le bloc d'identité sur le rail.
- Onglets « La traversée » / « Plongée libre » ; la carte est lue dans `route` (miniature du tableau de chaque escale) ; « Composer mon voyage », « Spectacle », « Revenir à la traversée d'origine » (si un voyage composé est gardé).
- Guide en rubriques (icône du dock + deux lignes), raccourcis repliés, notes du naturaliste complétées (les quatre nouveaux lieux sont des tableaux composés).
- **Clavier** : `C` piloter, `P` photo du hublot sans instruments (`photographier()` : `render()` puis `canvas.toBlob`, PNG daté), `G` spectacle ; les autres touches comme avant. Pendant le spectacle, les touches vont à la régie (1–9, A–Z, espace, B = noir, flèches).
- **Lisibilité** : dock à 11 px au moins (vérifié à 320, 390, 820 et 1280 px de large, aucun libellé tronqué), légendes des manettes à 11 px, radar et sondeur proportionnels à la largeur (100 px à 210 px), toast sous la ligne d'en-tête.
- **Cadre du cockpit** : trois cadres (`IMAGES_CADRE` : paysage d'origine, 3:4 et 9:16 générés, hublot détouré par remplissage depuis le centre sur le noir pur, bord adouci ; 34 et 27 Ko). `choisirCadre()` choisit selon le format et à chaque redimensionnement ; le cadre remplit la fenêtre.
- **Repli sans WebGL** (C16) : diaporama des tableaux (cases des planches comprises) cadrés « cover » sans déformation, texte sans jargon (« Ton appareil ne peut pas afficher la plongée en relief »). Un seul gestionnaire d'erreurs (celui de l'amorce, qui ignore l'avertissement bénin « ResizeObserver loop »).
- **Gestes et manettes** passent par les briques `pilotage/suivi.js` (toucher, appui long, glissé filtré, pincement, molette) et `manettes.js` ; le filtre One Euro quitte `abysses-outils.js`.

## La régie « Spectacle des songes » (B2) — `abysses-regie.js`

La brique `regie/` posée sur le voyage : quinze pads = les quinze figures (`figure(m, t, w, couleurA, couleurB, x0, Y, Z, gain, taille)` extraite de `choreo`, avec la palette de la partition) ; cinq pads d'action (sonar, pluie d'étincelles, appel d'une créature, jardin suivant, jardin précédent) ; le **niveau général** règle les phares (× la lumière du jardin), le **noir général** les éteint (les figures brillent seules) ; fondus, style, scène B, A/B, MIDI, Prise de la brique. L'état d'un pad est `{ figures: [{ id, fig, niveau, a, b }], lumiere }` ; règles `figures` = collection à fondu croisé d'opacité (`niveau`). Les figures du direct (`live`) sont dessinées devant le hublot (`liveFigures`, ×3 de présence, points ×1,8) ; la couronne de sept lunes (`lunes(f, t, z0)`, extraite de son crochet) joue aussi. La feuille de la régie occupe le bas de l'écran en portrait (58 % de la hauteur, la scène est raccourcie au-dessus) et une colonne à droite en paysage. La Prise devient un programme du compositeur : « Retoucher la prise » l'ouvre dans « Mon voyage ».

## Mon voyage (B3) — `abysses-voyage-compose.js`

Le compositeur générique en feuille sous le hublot : piste **Escales** (64 s chacune, bout à bout : on les réordonne, on en retire, on en ajoute — elles se retassent après chaque geste), piste **Rendez-vous** (une espèce qui entre 32 s avant son passage, placé sur la frise), plus les pistes de la régie (États, Actions, Niveau général…) pour une prise. « Embarquer » met le programme à la place de la traversée (`appliquerRoute`, gardé en local seulement s'il diffère de l'origine) et le lit ; l'horloge du compositeur est celle du voyage (`comp.maj(dt)` au début de `direct`) ; les gestes de la régie d'une prise sont rejoués par `regie.jouerElement`. La musique de l'appareil (`son/musiques.js`) vient du menu du compositeur.

## Vérifié

Chromium sans tête, rendu logiciel, `index.html` assemblé à partir des dernières versions validées des autres agents + mes fichiers : 390 × 844, 820 × 1180, 1280 × 800 ; zéro erreur console, zéro requête réseau ; les 22 escales d'origine avant/après, les huit gestes du banc, seize états d'interface du banc, la descente (0, 16, 32, 48, 62 s), le noir habité (2, 6, 9,5, 14, 25, 60 s, et le compte à rebours en temps réel), les quatre nouvelles escales, la régie (figures, noir, prise → programme → relecture), Mon voyage (retirer, réordonner, embarquer, retour à l'origine), la photo, le repli sans WebGL, la brique pilotage et son banc.

**Fragile / non vérifié** : le son (analyse seulement, pas d'écoute) ; un vrai écran tactile (pincement à deux doigts, appui long, disques) ; la cadence sur tablette (rendu logiciel mesuré : 4 à 8 i/s en 390 × 844, sans rapport avec un GPU) ; MIDI ; la régie en paysage à très petite hauteur.
