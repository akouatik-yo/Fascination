# Résonance — écouter, éclairer, jouer (lot 7)

Un seul module son et lumière, fruit de trois modules reçus (Lumière, Sillage, Résonance, issus de duels arena.ai), découpé en P0 puis fondu au second temps. Ouvrir `resonance-autonome.html` (un seul fichier, aucune requête réseau, `</script` échappé, marche en file://) ; `index.html` charge les mêmes sources séparées (scripts classiques) et marche aussi en file://. Reconstruire : `node construire.mjs` (liste et ordre des scripts : ceux de `index.html`).

## Ce que voit la personne

**Une identité** : celle de Sillage (fonds sombres verdis, doré, titres à empattements, petites capitales espacées), une couleur d'accent par espace : doré pour **Écouter**, rose néon pour **Éclairer**, menthe pour **Jouer**. Emblème et pochettes : images générées (`resonance-images.js`, WebP 85).

**En-tête commun** : emblème, « Résonance » (masqué sous 560 px), les trois espaces en pilule ; dans Écouter, à droite, les tiroirs (Musique, Visions, Spectacle, Mixage, Crédits) et « Ouvrir un son ». Sous 760 px, les tiroirs passent dans une rangée d'onglets sous le lecteur.

- **Écouter** : la scène plein cadre en trois modes — *Visions* (Sillage seul), *Fusion* (la scène Lumière, et la vision **sur l'écran LED du fond de scène avec son reflet sur le sol**, ou en voile devant la scène, au choix), *Scène* (Lumière seule : le bogue de l'écran noir est corrigé, le canevas des visions n'est plus monté dans ce mode). Lecteur (forme d'onde chapitrée, pochette, transport, volume), immersion. Tiroirs : Musique (bibliothèque, listes, M3U8, import gardé en IndexedDB), **Visions** (galerie des visions par famille, « Voyage automatique · selon la musique », onglet **Observatoire** : instruments et questions, hors du voyage automatique), Spectacle (direction musicale, Fusion écran/voile, vision, scène ou conduite Lumière, partition), Mixage (sortie commune : égaliseur, basses, largeur, **salle** Studio / Salle de concert / Cathédrale / Plein air, réverbération, écho, compresseur, limiteur, nivellement), Lecture (vitesse, boucle A-B, minuterie, qualité), Crédits.
- **Éclairer** : le studio Lumière monté dans la page (Atelier, Console, Conduite, Laser, Catalogue, Spectacles), sa barre devenue une rangée d'onglets (exporter, guide et réglages dans le menu « … »). Le lecteur se met en pause en entrant (Lumière a ses musiques).
  - **Console** = la **régie générique** (`briques/regie/`) : pads des scènes (grille de 3 sous le pouce en portrait, pads en premier), fondu Coupe à 12 s et style, A/B par appui long, niveaux et coupes de groupes, niveau général, Noir général, Prise, clavier physique (1–9, A–Z sans B, espace, B, flèches), Web MIDI et apprentissage. Onglet Groupes : l'édition des groupes de Lumière (couleur, gobo, laser…). La **Prise** devient une conduite Lumière (rangée dans Conduite) et reste un programme du compositeur.
  - **Conduite** = le **compositeur générique** (`briques/artifice/compositeur.js`) : chaque tableau est un élément de type « etat » (la scène capturée dans `d.etat`, fondu, style, maintien) ; frise ou **vue liste** (liste d'office sous 900 px), Tester, Dupliquer, maintien en temps (4, 8, 16, 32 t), Tout jouer, musique (de l'appareil ou un fichier gardé, tempo trouvé tout seul). L'inspecteur garde ce qui est propre à Lumière : ajouter un tableau, ouvrir en atelier, remplacer la capture, chorégraphie, effet de plateau, vitesse, niveau. Le projet garde toujours la conduite Lumière (tableaux) : conversion dans les deux sens (`programmeDe`, `tableauxDe` dans `lumiere-conduite.js`).
  - **Portrait** : la scène prend la hauteur, les commandes forment une **feuille glissante** (l'espace défile d'un seul tenant, la scène reste collée en haut, les panneaux montent par-dessus, poignée en tête) : CSS seul, sous `.lumiere-racine.integre` dans `lumiere.css`.
- **Jouer** : six cartes illustrées — **Ta musique en spectacle** (un fichier de l'appareil → importé, analysé avant la première note, partition automatique, Fusion sur l'écran LED, immersion), **La salle t'écoute** (micro ; la scène et les visions répondent à la voix), **Régie** (scène Lumière plein écran, régie en feuille sous le pouce — repliable —, mouvement des projecteurs, « Suivre la musique », action Éclair, Prise rangée dans Éclairer › Conduite), **Clavier**, **Atelier d'écoute** (Sillage complet), **Observatoire**.

**Partout** : tutoiement (les textes de Lumière ont été repris), écran maintenu allumé pendant une écoute, l'immersion, Éclairer et la régie (Wake Lock, repris au retour sur la page), viser et glisser un appareil sans tremblement (filtre One Euro dans le Viewport de Lumière). Crédits : arena.ai pour les trois modules ; bibliothèques et licences régénérées depuis les fichiers `LICENCE-*.txt` (`resonance-licences.js`) ; images générées par l'atelier.

## Structure

Ordre de chargement (`index.html`) : Preact → bibliothèques de Sillage → **briques communes** (`../regie/etats.js`, `../regie/regie.js`, `../son/analyse-son.js`, `../son/musiques.js`, `../son/sortie.js`, `../artifice/compositeur.js`) → `lumiere-*` → `sillage-*` (même liste que `banc-sillage.html`) → `resonance-*`.

| Fichier | Rôle |
|---|---|
| `resonance-noyau.js` | espace de noms `window.Resonance`, raccourcis Preact, état partagé, stockage local (`res.*`), fabrique d'icônes |
| `resonance-images.js` | emblème et six pochettes (WebP en data:) |
| `resonance-icones.js` | icônes Lucide (ISC) |
| `resonance-son.js` | le son par les briques communes : catalogue des musiques de l'appareil (Orbites, cinq démos, **six spectacles de Lumière**), analyse d'un morceau (`ANALYSE_SON.analyser` + `versSillage`), MFCC et hauteur en direct (`creerMfcc`, `creerHauteur`) pour le moteur. Remplace `resonance-analyse.js`, `resonance-musiques.js` et les copies de Meyda, fft.js, Pitchy (supprimés) |
| `resonance-moteur.js` | `MoteurAudio` : lecture, analyseurs en direct, micro, clavier ; la chaîne de mixage est `SORTIE_AUDIO` (limiteur et plafond doux compris). C'est l'objet `analyse` des visions |
| `resonance-ponts.js` | tout ce que Résonance emprunte à Lumière et à Sillage (voir plus bas) |
| `resonance-clavier.js` | clavier polyphonique |
| `resonance-bibliotheque.js` | état du lecteur, bibliothèque, IndexedDB, ID3, listes, file, analyse d'un titre, minuterie, raccourcis |
| `resonance-partition.js` | directions musicales, partition, scène Lumière selon la musique, **écran LED** (`creerEcranLED`) |
| `resonance-espaces.js` | les trois espaces, Éclairer, Jouer et ses expériences, la régie plein écran, One Euro (`UnEuro`, `UnEuroPoint`), Wake Lock (`eveil`) |
| `resonance-licences.js` | crédits et licences (régénéré) |
| `resonance-interface.js` | coquille : en-tête, Écouter (lecteur, scène, tiroirs), démarrage |
| `resonance.css` | feuille de Résonance (préfixe `rs-`) ; identité commune en fin de feuille |
| `resonance-cadrer.mjs` | outil : circonscrit une feuille globale sous un conteneur (`node resonance-cadrer.mjs feuille.css ".portee"`) |
| `lumiere-{interface,atelier,dialogues,laser,conduite,console,spectacles,monter}.js`, `lumiere.css` | l'interface de Lumière (le rendu et le modèle sont à part, `lumiere-*` de la scène) |

### Feuilles de style
- `lumiere.css` est **circonscrite sous `.lumiere-racine`** (classe posée par `Lumiere.monter` sur son conteneur) : elle reste chargée en permanence sans rien toucher hors de l'espace Éclairer. Polices Inter et Space Grotesk retirées (−90 Ko) : la typographie de Sillage. Variables d'identité et de la régie en fin de feuille.
- `sillage.css` est encore globale : `media="not all"`, basculée pendant l'atelier d'écoute seulement. Quand elle sera circonscrite (`node resonance-cadrer.mjs sillage.css "[data-sillage-racine]"` par exemple, et la classe posée par `Sillage.monter`), retirer la bascule dans `AtelierEcoute` (`resonance-espaces.js`) et l'attribut `media` dans `index.html`.

## Contrat avec Lumière et Sillage (`resonance-ponts.js`)

- `Lumiere.monter(conteneur, { audio, integre, page })` → `{ demonter(), aller(page), scene }`.
- `Lumiere.creerScene(canvas, { audio })` → `{ appliquer(image), dessiner(t), versEcran(x, y), ecran(lieu), sol(lieu), redimensionner(), detruire() }` : `versEcran` suit le cadrage de la dernière image (lieu, orientation) ; `ecran(lieu)` est le rectangle logique de l'écran LED (`LIEUX[lieu].ecran`, sinon une table de `lumiere-monter.js` : concert seulement pour l'instant).
- `Lumiere.creerRegie({ hote, scenes(), appliquer(look, info), actions, surPrise(programme, conduite), cle })` : la régie générique sur des scènes Lumière (`lumiere-console.js`) ; employée par la Console et par la régie plein écran.
- `Sillage.creerVisions(canvas, analyse, { obtenirPreset, obtenirIntensite, boucle, taille, densite })` : visions en voile (HoteVisions) et sur l'écran LED (canevas posé sur l'écran, `boucle: false`).
- `Sillage.visions`, `Sillage.familles` (interface publique), sinon `Sillage.interne`. Les familles `classic` et `question` (ou `v.observatoire`) vont dans l'Observatoire ; `echo` (variantes) est masquée.
- `Sillage.monter(conteneur, { audio })` : l'atelier d'écoute.

## Vérifié

Chromium sans tête, rendu logiciel (SwiftShader : les cadences classent, elles ne prédisent pas une tablette), autonome de 9,1 Mo, 390 × 844 puis 1280 × 800 : tout le parcours (trois espaces, tiroirs, trois modes, Atelier, Console, Conduite et sa lecture, Jouer et ses six expériences dont le micro simulé, régie et pad) sans erreur console ni requête réseau, sans débordement.
- Premier affichage 0,36 s ; première image de scène ≈ 6 s (préparation des tracés et du rendu, puis Orbites fabriquée échantillon par échantillon, ≈ 3 s sur le fil principal) ; analyse d'Orbites prête à ≈ 13 s.
- Cadence du fil (390 × 844) : Écouter Fusion avec écran LED 12,6 i/s, Visions 29,5, Scène 14, Éclairer Atelier 16, Console 17, Régie 16. À 1280 × 800 : Fusion 7, Visions 29, Scène 5,6, Atelier 9, Console 56 (scène à l'arrêt). Le rendu de la scène (WebGL2) domine. Tas ≈ 70 Mo.
Le son n'a pas été écouté : la sortie, l'analyse et le pouls sont vérifiés par mesure (tempo d'Orbites 120, 11 sections, 4 retours ; pouls tiré de l'analyse dès le premier temps ; réduction du limiteur lue).

## Limites et suites

- Orbites bloque le fil ≈ 3 s à l'ouverture (fabriquée dans `son/musiques.js`) : à rendre dans un Worker, ou par morceaux.

- Écran LED : le rectangle n'est connu que pour le lieu concert ; un lieu qui déclare `ecran` dans `LIEUX` l'aura sans autre changement. Idéalement, la vision deviendrait une texture du rendu WebGL (lumière portée sur la scène) : `frame.ecran` est prêt à être lu par le rendu.
- La conduite Lumière reste linéaire dans le projet : des écarts posés dans la frise du compositeur sont gardés dans le programme mais la conduite rejouée ailleurs (partition de Résonance) les ignore.
- Pas encore de « suivi » partiel dans la régie (un pad fixe toute la scène).
