# Le son — notes (lot 7, étape P0)

> Allégée le 28/12/2026 : historique, mesures d'époque et provenance détaillée dans `../../archives/notes/son.md` (par recherche).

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
