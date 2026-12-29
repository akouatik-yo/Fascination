# Nimbus — le ciel et la foudre (lot 5)

> Allégée le 28/12/2026 : historique, mesures d'époque et provenance détaillée dans `../../archives/notes/nimbus.md` (par recherche).

Interface : les menus communs (voir « Menus communs » plus bas). Ouvrir `nimbus-autonome.html` (un seul fichier, scripts en ligne, `</script` échappé en `<\/script`, images en base64) directement en file:// : aucun accès réseau, aucune police. `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES) ; il marche aussi en file://, sauf « Télécharger le HTML », qui ne fonctionne que depuis le fichier autonome.

Reconstruire le fichier autonome : `node construire.mjs` (produit aussi `nimbus-archive.js` depuis `egide-archive.html`).

Module reçu : une fusion de deux modules (un ciel et un théâtre de la foudre) préparée par le commanditaire à partir de duels arena.ai, livrée avec les deux modules séparés. Analyse du premier temps : scratchpad de la session (`lot5/ANALYSE.md`), résumée ici.

## Fichiers

| Fichier | Rôle | Taille |
|---|---|---|
| `index.html` | page, styles, informations à l'écran, contenu des feuilles (`#nbCoulisses`) | |
| `nb-menu.js` | les menus communs (`../menu`) : rangées, colonnes, temps, scènes | |
| `nimbus-images.js` | photos du mode de secours 2D, décors et jouets des créations, décors des nuits (phare, méduse, glace) (WebP, JPEG en base64) | 0,99 Mo |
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

Ordre de chargement : brique menu (icônes, menu, plan, plan de Nimbus), images, archive, astronomy, lune-carte, ciel, lumière, foudre, scène (`boot()` est appelé à la fin de `nimbus-scene.js`, puis `nb-menu.js`).

## Fragilités
- **Rien n'est mesuré sur tablette.** En particulier le coût de LUMIERE dans les créations, et la trame des cumulonimbus : elle a disparu à la définition 0,54 sous SwiftShader (voir `captures/planche-avant-apres-1280.png` du premier temps), mais elle dépend du lissage temporel, donc de la cadence et du vent.
- **LUMIERE** demande WebGL 2 et des cibles flottantes ; sans elles, la scène retombe sur l'ancien dessin 2D (moins beau) et les créations affichent un message.
- Le **halo de 22°** du palais de givre déborde en portrait : c'est sa vraie taille (44° de large pour une vue d'environ 28°).
- **Farfadets** : rares et brefs (quelques dizaines de millisecondes) ; à 5 images par seconde sous SwiftShader on les voit surtout grâce à la persistance.
- **SunCalc 2** : les heures de lever et de coucher peuvent différer de quelques minutes de celles du module reçu (réfraction et parallaxe désormais comptées une fois, par SunCalc).
- La salle d'archive reste un document à part (son propre moteur WebGL) : même courbe et mêmes réglages de son et d'éclats, mais pas la même lumière que le ciel (C10, reporté).
- `index.html` ne peut pas « Télécharger le HTML » (la copie hors ligne exige des scripts en ligne) : passer par le fichier autonome.
- Le son n'a pas été écouté (headless).

## Trame des cumulonimbus en définition réduite (retouche du 17/12/2026)

La trame en points au bord des Cb (« L'heure de la grêle », « L'averse du dernier rayon », l'enclume) restait visible sous SwiftShader. Ce n'est pas un défaut de capture : toutes les images étaient bien lissées (`uHistory` 0,77 à chaque image), mais la qualité « Auto » descend à la définition 0,54, donc au mode à 16 pas, et la couche des nuages n'a plus que 375 × 234 texels agrandis environ 3,4 fois. En pleine définition et après plusieurs secondes en pause, la trame disparaît. Une tablette dont la cadence tombe sous 23 i/s passe dans ce même mode, d'où la correction, réservée à ce mode (`uDetail` < 0,45) : un filtre en tente de 3 × 3 texels (4 lectures bilinéaires) quand le rendu lit la couche des nuages, et un lissage temporel plus long (0,86 au lieu de 0,77, avec le même rejet quand la couverture change). La cadence est inchangée (mêmes nombres d'images rendues sur 4 s : 23, 17 et 20 pour la grêle, le dernier rayon et l'enclume) ; la pleine définition n'est pas touchée.

## Apports d'Astéria (lot 6, 17/12/2026)

Sources touchées : `nimbus-ciel.js` (adaptateur, nuanceur, éclipses), `nimbus-scene.js` (catalogue), `nimbus-images.js` (deux vignettes), `index.html` ; nouveaux : `astronomy.min.js`, `lune-carte.js`, `LICENCE-astronomy-engine-MIT.txt` ; retirés : `suncalc.js`, `LICENCE-suncalc-BSD2.txt`. Fichier autonome reconstruit par `construire.mjs` (aucune requête réseau, `</script` échappé).

### A3 — La prochaine éclipse
- **Recherche** (`chercherEclipses`, au chargement, à partir de la date de l'appareil, pour l'Aubrac) : `NextLocalSolarEclipse` (couverte à 20 % au moins, Soleil à plus de 5° au maximum) et `SearchLunarEclipse` / `NextLunarEclipse` (totale ou partielle à 20 % au moins, Lune à plus de 2° au maximum). Au 17/12/2026 : **Soleil, 2 août 2027**, partielle à 68 % (maximum 11 h 00 heure d'été, début 9 h 55, fin 12 h 10, Soleil à 45°) ; **Lune, 31 décembre 2028**, totale (ombre de 16 h 07 à 19 h 37, totalité de 17 h 16 à 18 h 28, maximum 17 h 52, Lune à 5,5° dans l'est-nord-est). Écartées par la règle : 20/02/2027 (pénombrale), 12/01/2028 (partielle à 3 %), 06/07/2028 (Lune sous l'horizon), 26/01/2028 (Soleil sous l'horizon au maximum). La règle se rejoue à chaque ouverture : une fois ces éclipses passées, la scène montre la suivante ; si rien n'est trouvé, la carte n'existe pas.
- **Deux scènes** dans « Le ciel » du catalogue : « La prochaine éclipse de Soleil » et « La prochaine éclipse de Lune » (cartes, vignettes prises sur Nimbus lui-même). Date et heure réelles, 60× (une éclipse en 2 à 3 minutes), la vue suit l'astre (le Soleil ou la Lune montent et tournent pendant les deux heures ; toucher pour reprendre la main), zoom jusqu'à 12°, puces des temps forts (début, maximum, fin ; entrée dans l'ombre, totalité, sortie).
- **Éclipse de Soleil** : pendant l'éclipse, la Lune prend le rayon du Soleil de Nimbus (agrandi pour la tablette : 1°) multiplié par le vrai rapport des diamètres, et son écart au Soleil est multiplié du même facteur (fondu entre 5,7° et 2,9° d'écart) : le recouvrement à l'écran est celui du ciel ; la part cachée est calculée sur les vrais rayons (`aireCachee`). Le disque solaire est découpé par la silhouette de la Lune, son halo suit la part visible, la lumière du jour baisse (modérément : l'œil s'adapte ; très fort au-delà de 90 %). La partielle à 68 % se voit en croissant solaire, avec les cirrus et les altocumulus de la scène.
- **Éclipse de Lune** : géométrie exacte de l'ombre de la Terre au niveau de la Lune (cône d'ombre et de pénombre, parallaxe du lieu comprise, `EPH.getShadow`), ombre cuivrée (jusqu'à un huitième de la lumière), pénombre qui assombrit doucement ; la lumière de lune du paysage et des nuages suit la part éclairée du disque (intégrée sur environ 130 points) : en totalité les étoiles se renforcent. La scène commence 25 minutes avant la fin de la totalité et montre la sortie de l'ombre, le plus beau moment.
- **Limites** : pas de couronne ni de « bague de diamant » (aucune éclipse totale n'est visible d'un lieu de Nimbus) ; le mode 2D ne dessine pas les éclipses (Lune et Soleil restent ceux de la phase) ; la teinte de la lumière pendant la partielle n'est pas modélisée.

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

## Réserves de livraison (23/12/2026) : le palais de givre, les ferrailleurs, la fluidité des créations

**Lueurs et traits par le GPU** (`nimbus-lumiere.js`, `L.lueur`, `L.trait`, `L.decouper`, `L.glace`) : les halos ronds et les arcs ne passent plus par le canevas 2D d'émission (256 niveaux × EMAX : les grandes lueurs y faisaient des anneaux colorés autour du cabinet et de la sphère, et une trame de points autour des cristaux) mais par des instances dessinées en flottants. Un trait est l'intégrale d'un point gaussien le long de chaque segment : les segments se raccordent sans perle ni trou. Le contexte double suit lui-même sa matrice (`p.M`) ; le calque 2D n'est envoyé au GPU que s'il a servi (`cE.sale`), l'émission reste bornée à EMAX par couleur, comme avant. Ce qui reste au canevas : flammes des jouets, onde de la surcharge, textes, et les traits des concerts du ciel (inchangés).
Conséquence : la sphère, l'iris et le cabinet n'ont plus ni tracé 2D ni envoi d'image pour leurs arcs ; dans le cabinet, l'oscillogramme et les textes ne sont redessinés (et envoyés) qu'une image sur trois. Le temps suit le réel jusqu'à 120 ms par image (55 avant).
**Le palais de givre** (`nimbus-glace.js`, global `GLACE`) : dix-sept prismes (colonnes et plaques) calculés par pixel, réfraction et réflexions internes, trois indices (dispersion exagérée environ deux fois), biseaux, gradins de croissance, givre photographié ; les plaques planent à plat, les colonnes tournent. Le halo de 22° est un seul dégradé continu (rien au-dedans, bord rouge net, bleu au-dehors), les parhélies sont sur lui. Sans cibles flottantes : les anciens prismes dessinés.
**Les ferrailleurs** : l'image photographique était déjà là ; restaient des jouets éclairés en plein jour. Leur planche est mise une fois dans la nuit du décor (couleurs retenues, froid d'en haut, lampes chaudes d'en bas), l'ombre au sol est douce, et les jouets pendus n'ont plus d'ombre ni de reflet en l'air.

Ouverture et scènes sans gel (23/12, `nimbus-ciel.js`) : cartes de bruit, d'air et de volumes calculées par deux travailleurs (`Cartes`) ; les deux gros nuanceurs ont des variantes (`PARTS`) qui ne gardent que ce que la scène demande.
Un changement de scène attend ses programmes et ses cartes sous le voile de brume `#attente` ; l'ancienne scène reste dessinée jusque-là.
Une fonction ajoutée au nuanceur du ciel ou des nuages, si elle ne sert qu'à une scène, se déclare dans `PARTS`.

Concerts du ciel (23/12) : traits et méduses sont dessinés par le GPU (`LUM.trait`, `LUM.image` : texture envoyée une fois) ; le calque d'émission 2D ne sert plus qu'au phare, aux lucioles et aux vieux prismes. Planètes et axes de la Lune : repris toutes les 3 s du ciel.

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## Menus communs (29/12/2026)

Ancienne interface retirée : titre, boussole, barre Scènes/Nuages/Précipitations, transport, panneau à quatre onglets, barre des salles, commandes des créations, barres de la salle d'archive. Les menus communs (`../menu`, peau verre, accent `#93f1d9`) la remplacent, branchés par `nb-menu.js`.
Restent à l'écran, comme informations ou comme module : les messages du ciel (`#eventToast`, avec « Regarder »), le carnet d'orage, la consigne des créations (`#foudreNote`), le pupitre de la régie libre (`#synth`) et les textes des salles d'archive. La frise des 24 heures (`#nbFrise`) est une ligne sous la rangée du haut, tant qu'elle est ouverte.
La salle d'archive est pilotée par `window.nimbusSalle` (dans `egide-archive.html`).

### Ancien → nouveau

| Ancien | Nouveau |
|---|---|
| Titre du ciel, étape du cumulonimbus | message bref quand il change |
| Lieu et date sous le titre | Expert (« Lieu et date ») |
| Boussole, « Viser le Soleil / la Lune / le nord » | bas : Regarder |
| Foudre (éclair) | bas : Foudre |
| Son, plein écran, photo | haut |
| Volume | haut : maintenir le son |
| Double toucher du ciel, « Masquer les commandes », touche H | haut : œil (retour par un coin) ; le geste est retiré |
| Lecture, vitesse, heure | haut : pause, vitesse, chrono et heure |
| Frise 24 h et ses repères | ligne sous la rangée du haut |
| Moments clés de la journée | bas : Moments du jour ; haut : chapitre précédent / suivant |
| (nouveau) | haut : reculer / avancer d'une heure, zoom, recentrer |
| Onglet Scènes : tous les ciels, Belle-Île et les salles | droite : Plan (`../menu/plan/nimbus.js`, 39 scènes, sans vignette : les images sont en base64, pas en fichiers) |
| Grand voyage, Traversée électrique | bas : Grand voyage (bulle à deux choix) |
| Journée évolutive | gauche : Expert |
| Onglet Nuages | gauche : Nuages |
| Onglet Précipitations | gauche : Pluie |
| Atlas, crédits et limites | gauche : Fiches (dix genres illustrés d'un bouton « Voir dans le ciel », puis l'atlas) |
| Exposition, éclats, rendu des couleurs, qualité | droite : Réglages |
| Comparer avec un ciel clair, lieu, date, éphémérides, aurore, histogramme, images/s, télécharger | gauche : Expert |
| Autre ciel, Un indice, forme suivante (bestiaire) | bas |
| Fin du voyage | bas |
| Salle : retour, son, plein écran | bas « Le ciel » ; haut |
| Créations : Frappe/Fournaise/Ricochet, Surcharge, ↻, Démonstration, gaz, Éruption, Pétales, Impulsion, les quatre expériences, Énergie, Oscillo | bas |
| Cabinet : Ralenti | haut : vitesse |
| Archive : palette, mode automatique | bas : Palette, Automatique |
