# Résonance — écouter, éclairer, jouer (lot 7)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/resonance/<fichier>` les rend.

Un seul module son et lumière, fruit de trois modules reçus (Lumière, Sillage, Résonance, issus de duels arena.ai), découpé en P0 puis fondu au second temps. Ouvrir `resonance-autonome.html` (un seul fichier, aucune requête réseau, `</script` échappé, marche en file://) ; `index.html` charge les mêmes sources séparées (scripts classiques) et marche aussi en file://. Reconstruire : `node construire.mjs` (liste et ordre des scripts : ceux de `index.html`).

## Ce que voit la personne

**Une identité** : celle de Sillage (fonds sombres verdis, doré, titres à empattements, petites capitales espacées), une couleur d'accent par espace : doré pour **Écouter**, rose néon pour **Éclairer**, menthe pour **Jouer**. Emblème et pochettes : images générées (`resonance-images.js`, WebP 85).

**En-tête commun** : emblème, « Résonance » (masqué sous 560 px), les trois espaces en pilule ; dans Écouter, à droite, les tiroirs (Musique, Visions, Spectacle, Mixage, Crédits) et « Ouvrir un son ». Sous 760 px, les tiroirs passent dans une rangée d'onglets sous le lecteur.

- **Écouter** : la scène plein cadre en trois modes — *Visions* (Sillage seul), *Fusion* (la scène Lumière, et la vision **diffusée sur l'écran LED du fond de scène par le rendu lui-même** (`frame.ecran` : sa couleur éclaire la salle, la brume et le sol ; la foule saute sur les vrais temps par `frame.musique`), ou en voile devant la scène, au choix), *Scène* (Lumière seule : le bogue de l'écran noir est corrigé, le canevas des visions n'est plus monté dans ce mode). Lecteur (forme d'onde chapitrée, pochette, transport, volume), immersion. Tiroirs : Musique (bibliothèque, listes, M3U8, import gardé en IndexedDB), **Visions** (galerie des visions par famille, « Voyage automatique · selon la musique », onglet **Observatoire** : instruments et questions, hors du voyage automatique), Spectacle (direction musicale, Fusion écran/voile, vision, scène ou conduite Lumière, partition), Mixage (sortie commune : égaliseur, basses, largeur, **salle** Studio / Salle de concert / Cathédrale / Plein air, réverbération, écho, compresseur, limiteur, nivellement), Lecture (vitesse, boucle A-B, minuterie, qualité), Crédits.
- **Éclairer** : le studio Lumière monté dans la page (Atelier, Console, Conduite, Laser, Catalogue, Spectacles), sa barre devenue une rangée d'onglets (exporter, guide et réglages dans le menu « … »). Le lecteur se met en pause en entrant (Lumière a ses musiques).
  - **Console** = la **régie générique** (`briques/regie/`) : pads des scènes (grille de 3 sous le pouce en portrait, pads en premier), fondu Coupe à 12 s et style, A/B par appui long, niveaux et coupes de groupes, niveau général, Noir général, Prise, clavier physique (1–9, A–Z sans B, espace, B, flèches), Web MIDI et apprentissage. Onglet Groupes : l'édition des groupes de Lumière (couleur, gobo, laser…). La **Prise** devient une conduite Lumière (rangée dans Conduite) et reste un programme du compositeur.
  - **Conduite** = le **compositeur générique** (`briques/artifice/compositeur.js`) : chaque tableau est un élément de type « etat » (la scène capturée dans `d.etat`, fondu, style, maintien) ; frise ou **vue liste** (liste d'office sous 900 px), Tester, Dupliquer, maintien en temps (4, 8, 16, 32 t), Tout jouer, musique (de l'appareil ou un fichier gardé, tempo trouvé tout seul). L'inspecteur garde ce qui est propre à Lumière : ajouter un tableau, ouvrir en atelier, remplacer la capture, chorégraphie, effet de plateau, vitesse, niveau. Le projet garde toujours la conduite Lumière (tableaux) : conversion dans les deux sens (`programmeDe`, `tableauxDe` dans `lumiere-conduite.js`).
  - **Atelier** : les **sept lieux** (`modele.LIEUX` : concert, club, théâtre, plein air, cathédrale, étang, dôme) dans la barre et dans « Nouvelle scène » ; mouvements `MOUVEMENTS` (dont « Au tempo ») ; visée et glisser par le cadrage du rendu (`cadre.depuisEcran` / `versEcran` : juste en portrait), filtrés One Euro ; photos d'appareils par profil quand elles existent.
  - **Spectacles** : lieu au choix (`frame.lieu`), pyrotechnie et tempo rendus par `update()` recopiés dans l'image (`fall`, `density`, `bpm`), « Retoucher » ouvre le spectacle comme conduite (copie de `show.conduite`). Le décor dessiné et le son rétro des théâtres graphiques sont retirés.
  - **Conduite** (suite) : effets de plateau = `EFFETS_PLATEAU` (pyrotechnie de scène), chorégraphie « Au tempo » (le tempo du programme passe dans l'image).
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
- `sillage.css` est circonscrite sous `[data-sillage-racine]` (attribut posé par `Sillage.monter`) : chargée en permanence, plus de bascule `media`.

## Contrat avec Lumière et Sillage (`resonance-ponts.js`)

- `Lumiere.monter(conteneur, { audio, integre, page })` → `{ demonter(), aller(page), scene }`.
- `Lumiere.creerScene(canvas, { audio })` → `{ appliquer(image), dessiner(t), versEcran(x, y), ecran(lieu), redimensionner(), detruire() }` : `versEcran` suit le cadrage de la dernière image (lieu, orientation) ; `ecran(lieu)` = `LIEUX[lieu].ecran` ([x0, y0, x1, y1] logiques). L'image peut porter `lieu`, `ecran` (un canevas : la vision de l'écran LED), `musique` (`{ energie, temps, bpm }` : la foule), `fall`, `density`, `bpm`.
- `Lumiere.creerRegie({ hote, scenes(), appliquer(look, info), actions, surPrise(programme, conduite), cle })` : la régie générique sur des scènes Lumière (`lumiere-console.js`) ; employée par la Console et par la régie plein écran.
- `Sillage.creerVisions(canvas, analyse, { obtenirPreset, obtenirIntensite, boucle, taille, densite, lumiere })` : visions en voile (HoteVisions) et pour l'écran LED (canevas hors de la page, `boucle: false`, `lumiere: false` : la chaîne de lumière de Sillage coûtait 10 à 20 % de cadence en Fusion pour un écran à l'œil identique ; constante `LUMIERE_ECRAN` dans `resonance-partition.js`).
- `Sillage.visions()`, `Sillage.presets(id)`, `Sillage.alias(id)` (un ancien identifiant donne la vision fondue qui l'a remplacé), `Sillage.familles`. `v.observatoire` → onglet Observatoire. Seul `VisionMilkdrop` est encore lu dans `Sillage.interne`.
- `Sillage.monter(conteneur, { audio })` : l'atelier d'écoute.

## Vérifié

Chromium sans tête, rendu logiciel (SwiftShader : les cadences classent, elles ne prédisent pas une tablette), autonome de 8,9 Mo (69 scripts), 390 × 844 puis 1280 × 800 : tout le parcours (trois espaces, tiroirs, trois modes, Atelier et changement de lieu, visée au doigt en portrait, Console, Conduite et sa lecture, Spectacles avec lieu forcé et « Retoucher », Jouer et ses six expériences dont le micro simulé, régie et pad) sans erreur console ni requête réseau, sans débordement.
- Premier affichage 0,42 s ; première image de scène ≈ 6,3 s (préparation des tracés et du rendu, puis Orbites fabriquée échantillon par échantillon, ≈ 3 s sur le fil principal) ; analyse d'Orbites prête à ≈ 13 s.
- Cadence du fil, 390 × 844 : Fusion avec l'écran LED 11,9 i/s, Visions 30,9, Scène 15,2, Atelier 17,1, Console 16,3, Régie 16,7. 1280 × 800 : Fusion 6,6, Visions 21,9, Scène 5,3, Atelier 8,6, Console 12,8, Régie 4,1. Le rendu WebGL2 de la scène domine. Tas ≈ 75 Mo.
Le son n'a pas été écouté : la sortie, l'analyse et le pouls sont vérifiés par mesure (tempo d'Orbites 120, 11 sections, 4 retours ; pouls tiré de l'analyse dès le premier temps ; réduction du limiteur lue).

## Limites et suites

- Orbites bloque le fil ≈ 3 s à l'ouverture (fabriquée dans `son/musiques.js`) : à rendre dans un Worker, ou par morceaux.

- La conduite Lumière reste linéaire dans le projet : des écarts posés dans la frise du compositeur sont gardés dans le programme mais la conduite rejouée ailleurs (partition de Résonance) les ignore.
- Pas encore de « suivi » partiel dans la régie (un pad fixe toute la scène).
## Fluidité (23/12)
Orbites se calcule dans un travailleur (mêmes échantillons au bit près ; dans la page seulement s'il refuse de partir) : il occupait l'image une demi-minute sur un téléphone.
Nacre : ce qui ne dépend que du rang dans le ruban est calculé une fois par image (même tracé, à 1e-11 pixel).

Fluidité (28/12) : flou des menus au-dessus de la scène animée retiré (fond un peu plus opaque) ; rendu inchangé, non mesuré sur tablette depuis.

## 28/12 (v13)
- L'analyse du morceau tourne dans un travailleur (résultat identique ; sur le fil, ses tranches duraient jusqu'à une demi-seconde sur la tablette : les à-coups de la première écoute). Exode : un seul aplat au lieu de 88, crêtes tracées là où elles se voient. Pastilles sur la scène de Sillage sans flou d'arrière-plan. Non mesuré sur tablette.

## Menus communs (`resonance-menu.js`)
Le lecteur reste en place (exception décidée). Vérifié au banc commun en 844 × 390 et 1333.

| Ancien | Nouveau |
|---|---|
| En-tête et pied : tiroirs Musique, Visions, Spectacle, Mixage | menu du bas gauche |
| En-tête et pied : Crédits | Réglages › Crédits et licences |
| Bouton Immersion sur la scène | menu du haut : plein écran, et « cacher les boutons » (cache aussi lecteur et en-tête). En immersion (lancée par « Ta musique en spectacle » ou la touche F) : « Quitter l’immersion », rangée du bas |
| Muet et volume du lecteur | menu du haut : son (maintenir : volume) |
| Lecture et minuterie › Rendu (Adaptatif, Économe, Haute qualité) | Général › Images |
| Éclairer : menu « … » (exporter, guide, réglages) | bas gauche : Exporter, Guide ; Réglages › Réglages de la lumière |
| Atelier d’écoute : plein écran, Notice & crédits | menu du haut ; bas gauche : Notice |

Les endroits du plan s’ouvrent par `aller()` ; « Ta musique en spectacle » s’arrête sur sa carte (le choix d’un fichier demande un toucher).
