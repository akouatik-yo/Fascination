# L'Orchestre impossible : notes (dossier `briques/lutherie/`, globale `LU`)

## Coquille, capteurs, orchestre

| Fichier | Rôle |
|---|---|
| `lu-coquille.js`, `lutherie.css` | l'atelier (accueil en 3D, dix objets), le passage vers un instrument, chaises, capteurs, réglages, retour d'Android |
| `lu-maquettes.js` | les miniatures des dix instruments (un maillage par matière) |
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
- Capteurs : demandés au bouton, l'état dit ce qui se passe (actif, muet, refusé, au doigt). Replis : disque à bille
  (double toucher : il reste penché ; va-et-vient vif : secousse), poire « Souffler » (glisser vers le haut : plus fort).

### Capteurs : comment ça décide
- Voix : trois trames de suite à moins d'un demi-ton, netteté (McLeod) au-dessus de 0,83. Souffle : niveau au-dessus
  du plancher de la pièce, spectre plat ou grondement grave, et pas de hauteur tenue. Le plancher s'adapte, et monte
  quand l'application joue fort. Un instrument qui répond à voix haute appelle `LU.capteurs.sourdine(s)`.
- Ombres : douze images de repos, puis dérive d'exposition estimée sur les cases les plus claires ; pièce éteinte = silence.
- Boussole : somme du haut de l'écran et du dos de l'appareil projetés à l'horizontale (juste à plat comme debout),
  lissage du vecteur unité (pas de saut à 359/0).
- Rien n'est gardé ni envoyé ; micro et caméra se ferment en quittant l'instrument et en arrière-plan.

### Application Android
La caméra demande la permission `CAMERA` : `outils/app/android/AndroidManifest.xml` et `MainActivity.java` sont modifiés
(demandée au premier besoin, pages de l'application seulement). Le Java compile ; l'APK n'a pas été reconstruit.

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
