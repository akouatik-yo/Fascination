# Le son — notes (lot 7, étape P0)

Trois briques **génériques** en scripts classiques (aucune dépendance, aucune bibliothèque tierce, aucune requête réseau, marchent en file://) :

| Fichier | Rôle | Taille |
|---|---|---|
| `analyse-son.js` | analyse musicale, hors ligne et en direct (global `ANALYSE_SON`) | 69 Ko |
| `musiques.js` | musiques de l'appareil : séquenceur à six styles, six spectacles, cinq démos, Orbites, clavier polyphonique (global `MUSIQUES`) | 48 Ko |
| `moteur-son.js` | moteur commun : sons fabriqués d’avance, voix comptées, surveillance (global `MOTEUR_SON`), voir la fin de cette page | 30 Ko |
| `sortie.js` | sortie audio commune : égaliseur, compresseur, limiteur, réverbération calculée, nivellement (global `SORTIE_AUDIO`) | 12 Ko |
| `nappe.js` | nappe d'ambiance : eau qui suit la profondeur, souffle, pression, grondement de poussée (global `NAPPE`) ; banc `nappe-banc.html` | 7 Ko |
| `son-banc.html` | banc d'essai : fabriquer une musique, l'analyser, voir les temps et les sections, l'écouter par la sortie, le clavier | 17 Ko |

D'après : le moteur d'écoute de Sillage (analyse, démos, clavier), le synthétiseur de Lumière (`lib/audio.ts`, six styles), Résonance (Orbites, mixage). **Meyda et pitchy ne sont pas embarqués** : leurs deux calculs utiles (les MFCC, la hauteur par la méthode de McLeod) sont réécrits dans `analyse-son.js` en une centaine de lignes, sur la même transformée de Fourier ; Tonal (gammes du clavier) est remplacé par cinq listes de classes de hauteur. Aucun fichier de licence à joindre.

**Le son n'a pas été écouté** (environnement sans haut-parleur) : tout est vérifié par analyse (rendu hors ligne `OfflineAudioContext`, sonie, crêtes, écrêtage, analyse de ce qui est rendu).

## `analyse-son.js`

### Hors ligne

```js
const a = await ANALYSE_SON.analyser(audioBuffer, { progression: (p) => …, signal: abortController.signal });
```
Une analyse à la fois (file d'attente) ; rend la main au navigateur toutes les 200 trames. Champs :

| Champ | Contenu |
|---|---|
| `duree`, `frequence`, `canaux` | le tampon |
| `tempo` | `{ bpm \| null, confiance 0..1, alternatives [bpm], variable, octave? }` |
| `temps` | `Float32Array` des instants des temps (calés en phase, région de tempo par région) |
| `carteTempo` | `[{ debut, fin, bpm \| null, confiance }]` par fenêtres de 6 s tous les 2 s |
| `sections` | `[{ debut, fin, nom, caractere ('silence' \| 'rythmique' \| 'bruité' \| 'mélodique' \| 'dense' \| 'calme'), confiance, couleur, niveau (dB), energie 0..1, retourDe? }]` |
| `retours` | `[{ de, a, similarite, etat, nom }]` : un état sonore déjà entendu revient (`retourDe` marque la section qui le contient) |
| `etats`, `suiteEtats`, `fenetreEtats` | les états sonores (regroupement en ligne des fenêtres de 0,5 s) et la suite des états |
| `evenements` | `[{ t, genre ('attaque' \| 'resonance' \| 'crete' \| 'silence' \| 'rupture' \| 'texture' \| 'retour'), intensite, nom, note }]` (500 au plus) |
| `pauses` | `[{ debut, fin, profondeur, genre ('silence' \| 'creux') }]` |
| `classes` | `[{ nom ('Musique' \| 'Voix' \| 'Impacts' \| 'Ambiance' \| 'Silence'), confiance (%), note }]`, de la plus probable à la moins probable |
| `tonalite` | `{ nom ('la mineur'…) \| null, confiance, mode }` (profils de Krumhansl) |
| `hauteurGlobale` | `{ medianeHz, etendue (demi-tons), nom ('la3'…), confiance }` |
| `contraste` | les deux passages les plus différents à niveau égal, et en quoi |
| courbes par trame (`cadence` trames/s, `nbTrames`, `tempsTrames`) | `efficace`, `cretes`, `centroide`, `planeite`, `hauteur`, `clarte`, `largeur` (stéréo), `flux`, `chroma` (12 par trame), `bandes` (48 par trame, 40 Hz–16 kHz) |
| `nouveaute` (100 /s), `niveauFenetres` (dB par 0,5 s) | pour caler, habiller, dessiner |
| `mesures` | `creteDb`, `efficaceDb`, `facteurCreteDb`, `dynamiqueDb`, `partSilence`, `brillance`, `harmonicite`, `largeurStereo`, `cadenceAttaques`, `plancherDb`, `syllabique`, `glissement` |
| `resume`, `avertissements` | en clair, en français |

`ANALYSE_SON.versSillage(a)` rend la même analyse sous la forme (anglaise) qu'emploient les visions de Sillage et la partition de Résonance : le branchement de l'étape suivante n'aura qu'à remplacer leur moteur par celui-ci.

**Méthode** (celle de Sillage) : enveloppe à 100 Hz et courbe de nouveauté (montées d'énergie et de rugosité) ; trames de 1 024 points (pas adapté pour rester sous ~9 000 trames) : spectre, centroïde, planéité, flux spectral, chroma, 48 bandes, MFCC (comme Meyda : 26 filtres mel, log, DCT), hauteur (comme pitchy : fonction de différence normalisée de McLeod sur 2 048 points, clarté 0,9) ; attaques = pics du flux au-dessus de la médiane locale ; pulsation = autocorrélation de la nouveauté avec préférence vers 120 BPM, par fenêtres, puis consensus ; temps = peigne calé en phase ; sections = nouveauté (noyau en damier) sur 18 descripteurs par 0,5 s ; états = regroupement en ligne ; classes = heuristiques pondérées (aucun modèle appris).

**Ajouté par rapport à Sillage** (mesuré sur les musiques de l'appareil) : un **choix d'octave du tempo** (le pic retenu est comparé à sa moitié et à son double par un peigne d'autocorrélation à ±4 %, préférence centrée sur 120 BPM plus serrée) — il corrige Aube minérale (68 → 136), Émergence (188 → 94), Nébuleuse (56 → 112) sans rien déranger ailleurs ; l'**énergie relative** de chaque section et la marque `retourDe` (pour habiller un morceau, A5).

### En direct

```js
const d = ANALYSE_SON.direct(contexte, { entree: noeud, analyse?, surEvenement?(e) });
// à chaque image :
const f = d.echantillonner(t);   // t : position du morceau (s), ou contexte.currentTime pour le micro
```
Le graphe d'écoute de Sillage (sept analyseurs : principal, brut, gauche, droite, milieu, côté, pondéré K) est branché **sur** `entree` ; rien n'est relié aux haut-parleurs (c'est l'hôte qui le fait). La trame : `efficace`, `efficaceG/D`, `creteG/D`, `spectre` (1 024, 0..1), `ondeG/D`, `graves`, `mediums`, `aigus`, `centroide`, `planeite`, `largeur`, `correlation`, `passagesZero`, `hauteur` (Hz ou null), `clarte`, `attaque` (0..1 à l'instant d'une attaque), `silence`, `bandesMilieu/Cote` (32), `sonieMomentanee`, `sonieCourte` (LUFS), `rugosite`, `mfcc` (12), `temps`.

- `d.pouls()` → `{ bpm, periode, confiance, ref, source: 'analyse' | 'direct' | 'aucune' }` : tiré de l'analyse hors ligne si `d.utiliser(analyse)` (lecture d'un fichier analysé), sinon estimé sur les attaques des dix dernières secondes (micro, clavier). `d.phase(t)` (0..1 dans le temps), `d.ecart(t)` (écart au temps le plus proche, en fraction de période).
- `d.classes()` → `{ classes: [{ nom, confiance }], entendu (s), stabilite }` (lissées sur 1,5 s).
- `d.etats(t?)` → états sonores et transitions (de l'analyse, ou appris en direct).
- `d.evenements()` (attaques, crêtes, silences, depuis le dernier appel), `d.attaques()`, `d.pauseOuverte()`.
- `d.historique` : anneaux de 360 valeurs à 30 Hz (`niveaux`, `cretesG/D`, `graves`, `mediums`, `aigus`, `largeur`, `flux`, `centroide`, `planeite`, `hauteur`, `rugosite`, `sonie`, `spectres` 96 bandes, `chroma` 12), `tete`, `nb` : de quoi dessiner un spectrogramme.
- `d.reinitialiser()`, `d.detruire()`, `d.analyseurs`.

`ANALYSE_SON.note(hz)` → `{ nom: 'la4', cents, midi }`, `ANALYSE_SON.temps(s)` → `'1:05'`.

## `musiques.js`

```js
const seq = MUSIQUES.sequenceur(contexte, destination);
seq.jouer({ style: 'house', bpm: 124, couches: (s) => ({ kick: s > 8, pad: true, energy: 0.8 }), boucle: 64, depart: 0 });
seq.jouerSpectacle('nebuleuse');  seq.aller(t)  seq.pause(true)  seq.temps()  seq.volume(0.4)  seq.arreter()
const buf = await MUSIQUES.rendre({ spectacle: 'emergence' });        // hors ligne → AudioBuffer (analysable, calable)
const buf2 = await MUSIQUES.rendre({ style: 'arena', bpm: 96, duree: 246 });   // « Nocturne de l'étang » des feux : une musique enfin
const demo = await MUSIQUES.demo('orbites' | 'aube' | 'pluie' | 'impacts' | 'voix' | 'piece' | idSpectacle);
const clavier = MUSIQUES.clavier(contexte, destination);
clavier.timbre(0..3); clavier.appuyer(cle, midi, force); clavier.relacher(cle); clavier.toutRelacher(); clavier.improviser(true, { gamme: 0..4, octave: 3 });
MUSIQUES.STYLES  MUSIQUES.SPECTACLES  MUSIQUES.DEMOS  MUSIQUES.TIMBRES  MUSIQUES.GAMMES
```

- **Six styles** (la partition même de Lumière, double croche par double croche) : arena, intime, cathedral, house, techno, cosmic ; couches `kick`, `snare`, `hat`, `bass`, `pad`, `arp`, `stab`, `energy` (brillance des filtres). En direct, planification 200 ms en avance toutes les 25 ms sur l'horloge audio ; le séquenceur prend le contexte et la sortie de l'hôte (dans Lumière, il créait son propre contexte).
- **Six spectacles** : Émergence (96), Clair-Obscur (74), Cathédrale Laser (118), La Traversée (126), Pression Basse (136), Nébuleuse (112), avec leurs couches selon la seconde.
- **Démos de Sillage** : code repris tel quel (noms locaux d'origine), rendu hors ligne à 44,1 kHz, bruit tiré d'une graine (rendu identique d'une fois à l'autre). **Orbites** : réécrite lisiblement, même calcul échantillon par échantillon, bruit tiré d'une graine, **−1 dB** (les crêtes de l'original dépassaient 0 dBFS).
- **Clavier** : quatre timbres additifs (Piano doux, Cristal, Brume, Orgue), dix voix au plus, panoramique selon la hauteur, cinq gammes (ré pentatonique mineure, do majeur, fa lydien, la mineur, mi dorien), improvisation (phrase de seize pas, basse toutes les huit notes) ; les touches, les doigts et l'affichage restent à l'hôte (voir le banc).

## `sortie.js`

```js
const s = SORTIE_AUDIO.creer(contexte, { destination, reglages });
source.connect(s.entree);
s.regler({ eq: SORTIE_AUDIO.PRESETS.Club, basses: 3, pre: 0, largeur: 120, echo: 20, retard: SORTIE_AUDIO.retardAuTempo(120), espace: 30, salle: 'plein-air', compresseur: 40 });
s.niveler(buffer, -16);     // mesure la sonie du titre et règle la compensation (±12 dB)
s.mesures();                // { compression, limitation } : dB de réduction en ce moment
SORTIE_AUDIO.sonie(buffer) → LUFS   SORTIE_AUDIO.crete(buffer) → dBFS   SORTIE_AUDIO.reponse(contexte, 'cathedrale') → AudioBuffer
```

Chaîne : préampli (avec réserve automatique de la moitié de la plus forte remontée d'égaliseur, comme Résonance) → étagère des basses (95 Hz) → égaliseur 10 bandes (31 Hz–16 kHz, ±12 dB, 7 préréglages de Résonance) → largeur (matrice gauche/droite, 0 = mono, 200 % = élargi) → direct + écho (retard réinjecté à 32 %, adouci à 3,8 kHz) + réverbération → compresseur (seuil et rapport selon un seul curseur, avec un peu de compensation) → **limiteur** (−1,5 dBFS, rapport 20, attaque 1 ms) → **plafond doux** (courbe linéaire jusqu'à 0,8 puis tangente hyperbolique vers 0,966 ; sans suréchantillonnage, donc strict : aucun échantillon au-delà de −0,3 dBFS).

**Réverbérations calculées** (aucun fichier) : Studio (0,55 s), Salle de concert (1,95 s), Cathédrale (4,8 s), **Sous la mer** (5,6 s ; prédélai de 85 ms, aigus éteints presque aussitôt, traîne sombre, deux rebonds très faibles à 0,3 et 0,55 s : la surface et le fond ; ajoutée pour Abysses), **Plein air** (peu de diffusion, quatre échos francs à 0,21, 0,36, 0,58 et 0,83 s — la lisière, l'autre rive — puis une traîne sourde, pour les feux) ; bruit décorrélé par canal, décroissance de 60 dB sur la durée, aigus qui s'éteignent plus vite (passe-bas qui se referme), premières réflexions.

**Nivellement** : sonie intégrée façon BS.1770 (pondération K par deux biquadratiques, blocs de 400 ms au pas de 100 ms, seuil absolu −70 LUFS, relatif −10 LU).

## Banc d'essai (`son-banc.html`)

Choisir une musique de l'appareil (Orbites, cinq démos, six spectacles), « Préparer et analyser » : la frise montre les sections (couleur par caractère, opacité selon l'énergie, ↺ pour une reprise), l'enveloppe, les temps (bleu, un plus long par mesure), les attaques, les évènements et les retours (arcs) ; à côté, les classes, le tempo, la tonalité, la hauteur, les mesures. « Écouter » passe par la sortie (nivellement à −16 LUFS) avec l'analyse en direct (pouls, sonie momentanée, classe, réduction du limiteur). « Vérifier la sortie » rend la musique dans la sortie **poussée fort** (+12 dB de préampli, égaliseur Club, basses +6, espace 60, écho 30, compresseur 60) et compte les échantillons écrêtés. Clavier de deux octaves à plusieurs doigts, timbre, gamme, Improviser. `window.__son` pour les essais.

### Mesures (Chromium sans tête, SwiftShader, 1280 × 800 ; temps de fabrication et d'analyse sur cette machine, qui variaient de ±40 % d'un passage à l'autre)

| Musique | Durée | Fabrication | Analyse | Sonie | Tempo trouvé (attendu) | Temps | Sections (reprises) | Classe | Sortie poussée : crête, écrêtés |
|---|---|---|---|---|---|---|---|---|---|
| Orbites | 96 s | 4,1 s | 4,8 s | −14,3 LUFS | **120** (120) | 180 | 11 (4) | Musique 93 % | −0,55 dBFS, 0 |
| Aube minérale | 44 s | 6,0 s | 2,3 s | −30,3 | **136** (pouls à 0,44 s ≈ 136) | 78 | 7 (2) | Musique 51 % | −0,55, 0 |
| Pluie sur le zinc | 30 s | 4,2 s | 2,5 s | −30,7 | aucun (voulu) | 0 | 4 | Ambiance 66 % | −0,75, 0 |
| Trois matières | 16 s | 0,1 s | 0,8 s | −20,8 | aucun (voulu) | 0 | 4 (1) | Impacts 54 % | −0,55, 0 |
| Voix témoin | 18 s | 0,5 s | 1,1 s | −22,9 | aucun | 0 | 2 | Voix 48 % | −0,55, 0 |
| Pièce vide | 20 s | 0,1 s | 0,7 s | −69,6 | aucun (voulu) | 0 | 2 | Silence 81 % | −33, 0 |
| Émergence | 73 s | 9,6 s | 3,4 s | −29,8 | 94 (96) | 90 | 11 (3) | Musique 37 % | −0,55, 0 |
| Clair-Obscur | 69 s | 4,6 s | 2,9 s | −30,9 | 149 (74 : le double) | 85 | 4 (2) | Impacts 30 % | −0,55, 0 |
| Cathédrale Laser | 73 s | 13,5 s | 2,9 s | −28,8 | **aucun** (118) | 0 | 5 (4) | Ambiance 38 % | −0,55, 0 |
| La Traversée | 73 s | 6,6 s | 2,8 s | −28,9 | **126** (126) | 82 | 7 (5) | Musique 39 % | −0,55, 0 |
| Pression Basse | 73 s | 10,2 s | 2,0 s | −27,5 | **136,5** (136) | 128 | 5 (1) | Musique 56 % | −0,55, 0 |
| Nébuleuse | 69 s | 10,1 s | 2,3 s | −28,9 | **112** (112) | 93 | 8 (8) | Musique 54 % | −0,55, 0 |

Aucune valeur non numérique dans les rendus, zéro erreur console, zéro requête réseau, pas de débordement en 390 × 844. Lecture en direct (Émergence, 4 s) : pouls tiré de l'analyse, classes lissées, sonie momentanée ≈ −33 LUFS avant nivellement. Clavier : trois voix simultanées. Captures : bloc-notes `lot7/p0/G/son-*.png`.

## Limites (à reprendre à l'étape suivante)

- **Tempo** : Cathédrale Laser (arpège continu, grosse caisse noyée) reste sans tempo ; Clair-Obscur est lu au double (74 → 149) ; Émergence à 94 au lieu de 96 (2 %). Les classes restent des heuristiques (Clair-Obscur lu « Impacts »).
- **Fabrication** des spectacles hors ligne lente sous SwiftShader (4,5 à 13,5 s pour 70 s de musique : des milliers de nœuds Web Audio) ; à mesurer sur tablette, ou à rendre par morceaux.
- Les spectacles de Lumière sont doux (−27 à −31 LUFS, crêtes −10 dBFS) : c'est le gain de 0,48 d'origine ; la sortie les nivelle.
- Le son lui-même (timbres, équilibre, réverbérations) **n'a pas été écouté**.

## Ajouts (lot 7, second temps)

- `MUSIQUES.rendre({ …, depart })` : ne rend qu'un morceau, de `depart` à `depart + duree` (plus 1,2 s de queue). Posés bout à bout, queues superposées, les morceaux redonnent le rendu d'un seul tenant (écart −24 dB, dû aux charlestons et caisses claires tirés au hasard ; aucun saut à la jointure). Le compositeur s'en sert pour fabriquer la musique d'un exemple par morceaux de ≈ 16 s : le premier est prêt en ≈ 0,5 s, quand le rendu d'un seul tenant de 252 s demandait 93 s sous SwiftShader (le rendu hors ligne ralentit beaucoup avec le nombre de nœuds planifiés).
- `sortie.js` sert aux feux d'artifice (détonations et musique du compositeur ensemble) : crête −0,55 dBFS, aucun échantillon écrêté, pour un marron, douze éclats et une musique à 0 dBFS (sans elle : +3,6 dBFS, 241 écrêtés).
- `analyse-son.js` sert au compositeur (tempo, vrais temps, sections, attaques fortes, enveloppe ; résumé gardé avec la musique en IndexedDB).


## Ajouts (Abysses, étape P1)

- **`sortie.js` : salle `sous-la-mer`** (`SORTIE_AUDIO.reponse(ctx, 'sous-la-mer')`, ou `salle: 'sous-la-mer'` dans les réglages). Trois champs nouveaux dans la description d'une salle, sans effet sur les autres : `predelai` (s, silence avant la traîne), `eclat` (clarté initiale du filtre de traîne, 0,9 par défaut), `chute` (vitesse à laquelle les aigus s'éteignent, fraction de la durée, 0,35 par défaut). Les quatre salles d'origine rendent exactement la même réponse qu'avant.
- **`nappe.js`** (A9 du plan d'Abysses : la sonorisation de pilotage devient une brique) : `NAPPE.creer(contexte, { destination })` ; `n.regler({ profondeur 0..1, poussee 0..1,3, virage -1..1, note (Hz), creux 0..1, eau, niveau, grave })` à appeler à chaque dixième de seconde ; `n.noeuds`, `n.detruire()`. Constantes de temps, filtres et gains de l'hydrophone d'Abysses, qui l'emploie. Utile à Astéria (vol), Nimbus (vol dans les nuages), au sable (grondement). Mesure hors ligne (banc, 12 s, par la sortie à compresseur 50 et ajustement −3 dB) : crête −3,2 dBFS, aucun échantillon écrêté, −16,2 LUFS (profondeur 0,3, poussée 0,3).
- Rappel : le son n'a pas été écouté.

## Adoption de `sortie.js` dans les modules à son simple (vague 3)
Lave, Feu, Astéria, Mycélium et Hérisson passent désormais par `SORTIE_AUDIO.creer(contexte, { reglages: { ajustement: -0.85 } }).entree` à la place de `destination`. Réglages neutres (égaliseur plat, pas d'écho, pas d'espace, compresseur à 0) : la chaîne ajoute seulement le limiteur à −1,5 dBFS et le plafond doux, qui n'agissent que sur les crêtes proches de 0 dBFS. **Le compresseur au repos rend +0,85 dB** (gain de rattrapage automatique du navigateur, mesuré sur sinus et bruit, 0,01 à 0,5 en amplitude) : `ajustement: -0.85` le compense exactement. Niveaux mesurés avant/après (crête et efficace en dBFS, 14 s de son, même scénario, sonde posée sur ce qui part vers `destination`) : lave −29,4 / −16,5 → −29,4 / −17,0 ; feu −30,6 / −18,9 → −30,5 / −18,8 ; Astéria −22,7 / −15,0 → −22,7 / −15,0 ; Mycélium −40,1 / −29,7 → −40,0 / −29,5 ; Hérisson −32,7 / −24,0 → −32,7 / −23,9. Écart ≤ 0,15 dB en efficace ; les crêtes bougent de ±0,5 dB d'une mesure à l'autre d'une même version (bruit tiré au hasard à chaque lancement). Le son n'a pas été écouté.


## `moteur-son.js` — le moteur commun (23/12, retour d'essai sur tablette)

**Le mal mesuré.** Les anciens feux d'artifice, rejoués hors ligne évènement par évènement (bouquet final, 791 évènements en 41 s) : 39 % d'un cœur de la machine d'essai en moyenne, 69 % au pire, 594 nœuds vivants. La chaîne fixe seule (42 nœuds, dont une convolution de 3,6 s à 4,2 %) en prenait déjà 9 à 11 %, sans aucun bruit. Sur un appareil supposé 6 à 10 fois plus lent, il faudrait 2 à 4 cœurs en moyenne au fil du son, qui n'en a qu'un : il rate ses échéances ; les bombes simples restent au bord de la limite. Reste une déduction : le fil audio bridé en direct n'a pas pu être essayé, et la tablette n'a pas été mesurée.

**Après** (même bouquet, 20 voix) : 2,9 % en moyenne, 5,2 % au pire ; crête −5,9 dBFS (−0,9 avant) ; aucun silence de plus d'une demi-seconde ; passages forts 2 à 3 dB plus bas, passages calmes au même niveau. Coût par nœud : `scratchpad/son/mesures/noeuds.json`.

**Le remède.** Tout ce qui coûte (filtres balayés, vibrato, enveloppes) est rendu d'avance par un `OfflineAudioContext` dans des tampons, en plusieurs variantes ; en direct, il ne reste que source → gain → panoramique → bus. Trois bus (`pres`, `moyen`, `loin`) portent l'air et la distance ; une réverbération courte (0,5 s) précédée d'échos francs faits de retards ; un limiteur, un plafond à −1,1 dBFS.
- Une recette garde les nœuds d'origine : `faire(c, sortie, i, o)` reçoit un contexte hors ligne. Passer un module au moteur = déplacer ses fonctions de synthèse dans des recettes, puis remplacer les appels par `jouer`.
- `jouer(nom, { delai })` : un bruit lointain attend dans une file sans nœud jusqu'à 0,6 s avant de se faire entendre (32 sources en attente coûtent autant que 16 voix qui jouent).
- Voix pleines : la moins audible à cet instant cède (enveloppe connue d'avance), en 50 ms ; si le nouveau bruit est le plus faible, c'est lui qu'on refuse.
- `latence` : 0,1 à 0,12 s pour une ambiance, 0,06 s pour un instrument touché.
- Surveillance (toutes les 250 ms) : plus de 12 ms de trous en deux secondes → niveau 1 à 3 (voix à 75, 60, 40 % ; sans diffusion ; sans réverbération), puis tampon doublé ; retour d'un cran après 20 s de calme. Arrêt → reprise, puis contexte recréé après 2,5 s. Valeur impossible ou silence imprévu → contexte recréé.

**Mesures pour le journal d'essai** : `window.VOYAGES_SON_MESURES`, objet simple récrit toutes les 250 ms (2 s pour les modules restés sur `sortie.js`, avec moins de champs). Communs : `etat`, `voix`, `voixPic`, `voixMax`, `refusees`, `retards` (nombre), `retardMs`, `reprises`, `latenceMs`, `taux`, `compteur` ('navigateur' = AudioContext.playbackStats, sinon 'horloge' ou 'aucun'), `journal` ([ms, texte]). Moteur seulement : `jouees`, `volees`, `groupees`, `tardives`, `recreations`, `niveau` (0 = complet, 3 = au plus léger), `creteDb`, `creteMaxDb`, `limiteurDb`, `sons`, `aFabriquer`, `memoireMo`. Absent tant que le son n'a pas été allumé.

## `sortie.js` allégée et gardée (23/12)
- Les étages facultatifs (basses, égaliseur, largeur, écho, réverbération) ne sont construits que si un réglage les demande. Même son.
- Appareil modeste (mobile, ou 4 Go au plus) : réponse de réverbération limitée à 1,1 s, 32 bruits brefs à la fois (72 ailleurs ; `voixMax: 0` pour ne pas compter, ce que fait Résonance). Un bruit en trop est joué vide : sa fin est annoncée comme d'habitude.
- Garde (`SORTIE_AUDIO.garder(contexte)`, posée par `creer`) : un arrêt que le module n'a pas demandé est relancé ; un `suspend()` du module est respecté ; toute source finie est débranchée ; plus de 15 ms de trous en deux secondes → la réverbération est retirée, puis l'égaliseur.
- Le son n'a pas été écouté.
