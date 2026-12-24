# L'Orchestre impossible : notes (dossier `briques/lutherie/`, globale `LU`)

## Coquille, capteurs, orchestre

| Fichier | Rôle |
|---|---|
| `lu-coquille.js`, `lutherie.css` | l'atelier (accueil en 3D, un objet par instrument), le passage vers un instrument, chaises, capteurs, réglages, retour d'Android |
| `lu-maquettes.js` | les miniatures de rechange (un maillage par matière) ; un instrument fournit la sienne |
| `lu-capteurs.js` | micro (hauteur, souffle), caméra (ombres, main), mouvement (pente, rotation, secousse, boussole) |
| `lu-orchestre.js` | quatre chaises qui rejouent des gestes, petit concert écrit |
| `construire.mjs` | `lu-images.js`, `index.html`, `orchestre-impossible.html` |
| `essais-capteurs.mjs`, `essais-orchestre.mjs` | essais sous Node, sans navigateur |

### Jouer
- Atelier : toucher un objet. Ceux qui ne sont pas encore construits montrent leur carte et tintent.
- Chaise : un toucher l'arme, le premier geste lance l'enregistrement, un second toucher referme la boucle qui joue ;
  ensuite toucher = se taire ou reprendre (en phase) ; appui long = vider (« Annuler » pendant six secondes).
  Quitter l'instrument referme la boucle. Les chaises sont gardées (`voyages.lutherie.chaises`), muettes au retour.
- Petit concert : trois chaises écrites (environ 50 s), la quatrième libre ; on peut faire taire un interprète et
  jouer pendant le concert, la partie jouée reste ensuite.
- Sur les écrans de moins de 520 px de haut, les chaises sont derrière le bouton « Chaises » du bandeau (il dit
  « ● Finir » pendant qu'une chaise retient, et la referme d'un toucher) ; le concert se lance depuis l'atelier.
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
