# L'Orchestre impossible : notes (dossier `briques/lutherie/`, globale `LU`)

## Coquille, capteurs, orchestre

| Fichier | Rôle |
|---|---|
| `lu-coquille.js`, `lutherie.css` | l'atelier (accueil en 3D, un objet par instrument), le passage vers un instrument, chaises, capteurs, réglages, retour d'Android |
| `lu-maquettes.js` | les miniatures de rechange (un maillage par matière) ; un instrument fournit la sienne |
| `lu-capteurs.js` | micro (hauteur, souffle), caméra (ombres, main), mouvement (pente, rotation, secousse, boussole) |
| `lu-orchestre.js` | quatre chaises qui rejouent des gestes ; les musiciens du petit concert |
| `lu-partition.js` | les deux morceaux du petit concert |
| `construire.mjs` | `lu-images.js`, `index.html`, `orchestre-impossible.html` |
| `essais-capteurs.mjs`, `essais-orchestre.mjs` | essais sous Node, sans navigateur |
| `essais-concert.mjs` | les deux morceaux joués sous Node par les onze vrais instruments (`--wav dossier`, `--solo id`) |
| `outils/alleger.py` | allège les formes de `lu-modeles.js` (après `modeler.py`) |

### Jouer
- Atelier : toucher un objet. Ceux qui ne sont pas encore construits montrent leur carte et tintent.
- Chaise : un toucher l'arme, le premier geste lance l'enregistrement, un second toucher referme la boucle qui joue ;
  ensuite toucher = se taire ou reprendre (en phase) ; appui long = vider (« Annuler » pendant six secondes).
  Quitter l'instrument referme la boucle. Les chaises sont gardées (`voyages.lutherie.chaises`), muettes au retour.
- Petit concert : deux morceaux, « Le Bal des impossibles » (original, 2 min, onze musiciens) et « Mon beau sapin »
  (traditionnel, 1 min). La vue passe d'un musicien à l'autre ; quatorze secondes après ton dernier toucher, elle repart.
  Jouer d'un instrument prend la place de son musicien, qui revient sept secondes après ton dernier geste.
  Les quatre chaises restent à toi (muettes au début, enregistrables pendant).
- Sur les écrans de moins de 520 px de haut, les chaises sont derrière le bouton « Chaises » du bandeau (il dit
  « ● Finir » pendant qu'une chaise retient, et la referme d'un toucher) ; le concert se lance depuis l'atelier.
- Image : Auto (brique `qualite`, qui baisse et remonte), Légère, Normale, Belle, dans les Réglages : 0,72 / 1,15 / 1,6 million de
  pixels ; en « Légère », les ombres se refont une image sur deux. Un instrument peut fournir `I.qualite(niveau)`.
- Ouverture : pendant qu'un instrument se construit, l'orchestre écrit 0,7 s d'avance (`prevoir`) : une boucle qui tourne ne trébuche pas.
- Préparation : les étapes `preparer` d'un instrument passent une par image ; au repos dans l'atelier, le dernier joué
  (à défaut le premier) est préparé d'avance.
- Autorisations : `briques/autorisations/` (carte qui explique, « Jouer sans », témoin à couper). La colonne des capteurs
  se replie sur les petits écrans ; un instrument sans inclinaison a son bouton sous le titre.
- Capteurs : demandés au bouton, l'état dit ce qui se passe (actif, muet, refusé, au doigt). Replis : disque à bille
  (double toucher : il reste penché ; va-et-vient vif : secousse), poire « Souffler » (glisser vers le haut : plus fort).

### Capteurs : comment ça décide
- Voix : trois trames de suite à moins d'un demi-ton, netteté (McLeod) au-dessus de 0,83. Souffle : niveau au-dessus
  du plancher de la pièce, spectre plat ou grondement grave, et pas de hauteur tenue. Le plancher s'adapte, et monte
  quand l'application joue fort. Un instrument qui répond à voix haute appelle `LU.capteurs.sourdine(s)`.
- Ombres : douze images de repos ; la dérive d'exposition est le rapport que partagent le plus de cases ; l'écart compte
  dans les deux sens (ombre, ou main éclairée) ; une case immobile quarante secondes redevient le décor ; pièce éteinte = silence.
- Boussole : somme du haut de l'écran et du dos de l'appareil projetés à l'horizontale (juste à plat comme debout),
  lissage du vecteur unité (pas de saut à 359/0).
- Rien n'est gardé ni envoyé ; micro et caméra se ferment en quittant l'instrument et en arrière-plan.

### Application Android
La caméra demande la permission `CAMERA` : `outils/app/android/AndroidManifest.xml` et `MainActivity.java` sont modifiés
(demandée au premier besoin, pages de l'application seulement), avec le pont `VoyagesAutorisations` (état, réglages).
Le Java compile ; rien n'est essayé sur l'appareil. L'iframe des modules autorise `camera` (`boutique/bt-modules.js`).

### Pas vérifié
Aucun essai sur la tablette : vrai micro (souffle, voix, haut-parleur qui revient dans le micro), vraie caméra
(exposition automatique, lumière de la pièce), gyroscope et boussole réels, permission dans la WebView, images par seconde.

## Le son

`lu-processeur.js` (le moteur, un seul texte pour l'AudioWorklet, le repli et Node), `lu-son.js` (contexte, voix, surveillance, gamme),
`essais-son.mjs` (contrôles hors ligne), `essais-phrases.mjs` (une phrase par instrument, `node essais-son.mjs phrases --wav dossier`).
Réglages de chaque modèle : CONTRAT.md, « Ajouts ».
- **Corde** : une boucle à retard par polarisation ; doigt, archet, vent et chevalet sont des forces posées sur la corde, donc harmoniques
  et longueurs sortent toutes seules. Archet : vitesse, force et courbe de frottement grandissent ensemble (même tenue du pianissimo au
  forte) ; l'onde de Helmholtz est déposée à l'attaque (sinon la note met jusqu'à une seconde à s'établir) ; un compteur de
  décrochements corrige la note, que l'archet appuyé fait baisser.
- **Graves** : un petit haut-parleur coupe sous 350 Hz environ. Les voix presque sans harmoniques (lames, peigne, verre, méduse) en
  reçoivent sous 320 Hz, tirés de chaque voix et non du mélange.
- **file://** : Chrome refuse le module d'AudioWorklet en Blob et accepte l'adresse `data:` ; les deux sont essayés, puis ScriptProcessor.
- **Surveillance** : charge mesurée sur le fil audio, trous comptés ; 28 voix, puis 20, 14, 10, pièce sèche, enfin tampon plus long.
- Pièges rencontrés : un résonateur à deux pôles sans zéro gagne 1/(2 sin w) dans le grave (la sourdine saturait de 17 dB) ;
  l'attaque sans `quand` part au bloc suivant, `quand` passé = tout de suite.
- **Personne n'a écouté** : tout est mesuré (justesse, attaques, extinctions, repliement, claquements, crêtes, coût) et regardé en
  spectrogrammes. Le coût sur la tablette n'est pas mesuré.

## La Grimace (l'instrument joué avec le visage)

| Fichier | Rôle |
|---|---|
| `lu-visage.js` | `LU.visage` : caméra, lecture dans un travailleur, qui est qui, calibration, filtres |
| `lu-i-grimace.js` | les quatre têtes mécaniques, leurs sons, le guide « À imiter », la démonstration, les doigts |
| `vendor/visage/` | moteur et modèle MediaPipe, compressés (9,3 Mo), chargés seulement quand on ouvre la caméra |
| `outils/visage-vendor.mjs` | refabrique `vendor/visage/` depuis le paquet, statistiques retirées |
| `essais-visage.mjs`, `essais-grimace.mjs` | sous Node : suivi et calibration ; l'instrument entier avec le vrai son (`--wav dossier`) |

- **Ce qui joue quoi** : bouche = voix (ouverture : force et premier formant ; sourire ou moue : second formant), sourcils = hauteur,
  tête penchée = glissade qui se pose sur les notes, inquiétude = chevrotement, joues = tuba puis « pouf », moue = sifflet à
  coulisse, œil gauche = bloc de bois, droit = clochette, les deux fermés plus de 0,3 s = gong, tête tournée = le son se déplace.
- **Joues gonflées** : `cheekPuff` reste à zéro ; on prend la largeur basse du visage (points 172-397 sur 33-263) avec la moue.
- **Moteur** : processeur d'abord (prêt tout de suite, laisse la carte graphique au dessin). Au-dessus de 42 ms, la carte est essayée une
  fois et gardée si elle va au moins un quart plus vite. Une image à la fois ; valeurs prolongées 90 ms au plus ; rien depuis 0,75 s : silence.
- **Statistiques** : le paquet d'origine envoyait des mesures d'usage à son éditeur. C'est retiré, et l'adresse avec. À revérifier à chaque
  mise à jour : `outils/visage-vendor.mjs` s'arrête si un motif a changé.
- **Budget** : quatre têtes, 132 000 triangles ombres comprises, environ 200 appels de dessin.
- **Pas vérifié** : vitesse de lecture sur la tablette et le téléphone, vraies personnes (enfants, lunettes, barbe, contre-jour), quatre vrais visages
  devant une petite caméra. Le journal d'essai relève la vitesse (`visite.mesures.visage`).

## La Rouleuse et la Boîte à musique (`lu-i-billes.js`, `lu-i-boite.js`)
- Rouleuse : physique maison à pas fixe (1/240 s), sans page (`LU.rouleuse.Monde`). Les parcours de départ ont été calculés par ce moteur : chaque pièce est posée là où la bille passe au bon temps. Changer `G`, `R`, `TPS`, un rebond ou une longueur de lame les fausse : relancer `node essais-machines.mjs`.
- Les deux calculent un peu en avance (55 à 190 ms selon la cadence) : le son est daté, l'image attend l'instant du son.
- Une chaise armée reçoit une photo complète du monde au premier choc ou au premier geste ; quand elle rejoue, la machine du direct s'arrête (la roue ou la manivelle la relance).

## Le petit concert (`lu-partition.js`)
- Degrés de la gamme majeure ; la gamme commune est changée pendant le morceau, puis rendue. Chaque musicien joue sur le « siège » 5 de son
  instrument (1 à 4 : les chaises, 0 : toi). Tout passe par `I.jouer` : `note`, plus les gestes propres (`dit` et `caresse` du Grognon,
  `acte` des cailloux : regarder, sursauter).
- Un nouveau morceau : une fonction de plus, `node essais-concert.mjs <clé> --wav dossier`, puis regarder les niveaux par section.
  L'équilibre se juge au-dessus de 300 Hz (petit haut-parleur) : le chant vers -23 dB, l'accompagnement 5 à 12 dB dessous.
- Mesuré : crête -1,7 dB, 30 voix au plus dans le « tous », deux volées. Justesse vérifiée note à note sur chaque musicien rendu seul.
  **Personne ne l'a écouté.**

## Comment on joue de chacun
| Instrument | Gestes |
|---|---|
| L'Arche invisible | balayer, tirer une corde, la suivre dans sa longueur (archet), poser un doigt (étouffer, harmoniques), deux doigts dans le vide (corde neuve), perle de nacre (chevalet), main d'or ; pencher, souffler |
| La Chorale de cailloux | fredonner, tracer un air ou taper les clous : ils répondent ; petit coup, appui long (voyelle), déplacer (duo), chiquenaude (face au mur) |
| Le Chœur des ombres | un doigt devant une fenêtre ; haut = aigu, centre = voyelle ouverte ; caméra : l'ombre de la main |
| Les Verres mouillés | tourner sur un bord, petit coup, verser d'un verre à l'autre, pousser le socle ; pencher, souffler |
| Le Carillon des vents | tourner la couronne, toucher, égrener, étouffer ; « La vague » ; boussole, pencher, souffler |
| Le Grognon | coulisse, soufflet, pistons, main dans le pavillon, caresses, embouchure (il répète) ; souffler, chanter, secouer |
| Le Manège des illusions | manivelle, touches de nacre, cinq médaillons ; « Le truc » et « Pourquoi ? » |
| La Rouleuse de billes | poser, tourner, allonger les pièces ; pousser le panneau ; roue du bas : arrêt et débit |
| La Dompteuse d'orage | un doigt mène les méduses, hauteur = note ; petit coup, geste vif ; caméra : la main |
| La Boîte à musique | manivelle, percer et reboucher le papier, tirer le papier, balayer le peigne ; souffler les confettis |
| La Grimace | la tête (caméra) ou les doigts sur la marionnette ; « À imiter » ; une à quatre têtes |

## Gestes cachés (ne pas les dire à qui joue)
- Arche : cinq doigts dans le vide = un filet de cordes ; un doigt sur un nœud, un autre pince.
- Cailloux : les empiler ; à trois, le cairn chante d'une seule voix.
- Ombres : deux doigts rapprochés = l'oiseau, repris en canon.
- Verres : tourner très vite = l'octave, l'eau danse.
- Carillon : lancer la couronne très fort = la toupie des quatre timbres.
- Grognon : plus de sept secondes sans trou, en regonflant au vol = le souffle continu.
- Manège : dans l'escalier, une seconde main frotte le carrousel = l'escalier spectral.
- Rouleuse : attraper une bille au vol et la relancer.
- Orage : tracer des cercles = la ronde.
- Boîte : balayer vite le papier en travers = il se retourne.
- 28/12 : 24 voix au plus (28 avant ; paliers 24, 18, 14, 10) ; garde de perte de contexte.

## 28/12 : définition relevée
Budgets de pixels relevés (éco 1,2, normal 1,55, beau 1,9 Mpx) et plancher 0,7 : atelier 1384 → 1607 px. À mesurer.

## Menus communs (lu-menu.js)
| Ancien | Nouveau |
|---|---|
| ‹ Atelier, Écoute-le | bas : « Atelier », « Écoute-le » |
| Petit concert (et sa carte) | gauche : « Petit concert » (« Arrêter » pendant), en feuille |
| Réglages : tonique, gamme, « à plat » | Réglages |
| Réglages : « Toujours juste / Libre » | bas : « Notes justes » |
| Réglages : Image (auto, légère, normale, belle) | Général, « Images » (économie → légère) |
| Chaises (petit écran) | bas : « Chaises » ; grand écran : les quatre chaises restent à droite |
| Silence | bas : « Silence » |
| Pencher, Micro, Caméra, Ranger | bas : « Pencher », « Micro », « Caméra », « Disque » |

Gardés sur la scène (ce sont les instruments) : disque à pencher, poire « Souffler », boutons propres à chaque instrument, les quatre chaises, l'annulation après une chaise vidée, le titre et son geste.
Manette virtuelle : La Rouleuse de billes (déplacer, tourner, accorder, copier, jeter). La Boîte à musique perce des trous sur un ruban qui défile : pas de pièce à placer, donc pas de manette virtuelle.
Vraie manette, dans un instrument : X, Y, LB, RB, RT jouent cinq notes ; stick droit penche ; LT souffle (si l'instrument écoute le micro).
