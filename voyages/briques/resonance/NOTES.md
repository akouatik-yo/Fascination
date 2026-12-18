# Résonance — studio son et lumière (lot 7)

Ouvrir `resonance-autonome.html` (un seul fichier, scripts et feuilles en ligne, `</script` échappé, aucune requête réseau) directement en file:// ; `index.html` charge les mêmes sources séparées (scripts classiques, pas de modules ES) et marche aussi en file://. Reconstruire le fichier autonome : `node construire.mjs` (la liste et l'ordre des scripts sont ceux de `index.html`).

Le module reçu est un seul fichier minifié (React, Tailwind) préparé à partir de duels arena.ai. Il embarquait **les deux autres fichiers reçus, octet pour octet** (Lumière et Sillage, compressés en base64), en plus d'une seconde copie de leurs moteurs. Il est ici **découpé et sans ces copies** : Lumière (`lumiere-*`) et Sillage (`sillage-*`) sont des parties à part, que Résonance branche par leurs points d'entrée publics. Analyse du premier temps : `lot7/PLAN.md` de la session.

## Étape P0 : découpage à rendu identique

Aucune amélioration visuelle. Mesures contre le fichier reçu (Chromium sans tête, 1280 × 800 et 390 × 844, captures d'éléments hors scène animée) : en-tête, pied de page, tiroirs Musique / Spectacle / Mixage / Lecture / Studio et clavier sont **identiques au pixel** à 1280 × 800 (écart moyen 0,000) ; à 390 × 844 l'écart moyen reste sous 0,5 sauf le pied de page (3,9, l'original montrait « Analyse · 72 % » au moment de la capture) et le tiroir Studio (2,1, texte des crédits remplacé). Les ateliers Lumière et Sillage montés en plein écran rendent comme les fichiers reçus. La scène (visions, lumières) bouge : comparée côte à côte, mêmes éléments, mêmes réglages. Poids : **4,91 Mo** contre 11,03 Mo.

Ce qui change, volontairement :
- React et Tailwind remplacés par Preact (script classique `preact.min.js`, globales `preact`, `preactHooks`, `preactCompat`) ; la feuille est le CSS compilé élagué (`resonance.css`).
- Les deux copies embarquées de Lumière et de Sillage disparaissent : les ateliers sont montés dans la page (`Lumiere.monter`, `Sillage.monter`) au lieu d'un `<iframe srcdoc>`.
- La seconde copie du moteur des visions et du rendu de scène disparaît : le mode Sillage et Fusion passent par `Sillage.creerVisions`, la scène par `Lumiere.creerScene`.
- tonal.js n'est plus embarqué : les cinq gammes de l'improvisation sont des listes de classes de hauteur (`resonance-clavier.js`).
- Étiquettes ID3 : le fichier officiel `jsmediatags.min.js` (3.9.7, BSD-3-Clause) remplace la copie du paquet. fflate et d3-ease ne servent plus à Résonance.
- Textes : la dédicace nominative et « duels Arena » du tiroir Studio sont remplacés par un crédit à arena.ai ; le texte des licences est celui des bibliothèques réellement livrées (`resonance-licences.js`).

## Structure

Chaque fichier `resonance-*.js` est un script classique qui s'enveloppe dans une fonction et échange ses éléments publics par l'objet `window.Resonance` (les noms de premier niveau ne se rencontrent pas, même avec les fichiers de Lumière et de Sillage). L'ordre de chargement est : Preact → bibliothèques → `lumiere-*` → `sillage-*` → `resonance-*`.

| Fichier | Rôle |
|---|---|
| `resonance-noyau.js` | espace de noms, raccourcis Preact (`h`, crochets), objet d'état partagé `etat`, stockage local (`res.*`), fabrique d'icônes |
| `resonance-icones.js` | les 28 icônes Lucide employées (tracés SVG, licence ISC) |
| `resonance-lib-meyda.js`, `-fft.js`, `-pitchy.js` | fichiers officiels Meyda 5.6.3 (MFCC), fft.js 4.0.4 et Pitchy 4.1.0 (hauteur McLeod), non modifiés, enveloppés dans des fabriques : le Worker d'analyse en reconstitue le code avec `Function.toString()` |
| `resonance-analyse.js` | analyse du morceau (sections, retours, tempo et temps, tonalité, hauteur, sonie…), Worker d'analyse (`TravailleurAnalyse`) ; **un seul exemplaire** du code (dans la fabrique), utilisé sur le fil principal et dans le Worker |
| `resonance-musiques.js` | musiques de synthèse : Orbites (96 s, synthwave) et cinq démos |
| `resonance-moteur.js` | `MoteurAudio` : lecture, analyseurs en temps réel, micro, entrée du clavier, chaîne de mixage (égaliseur 10 bandes, basses, largeur stéréo, écho, réverbération à convolution, compresseur). C'est l'objet `analyse` que reçoit Sillage |
| `resonance-ponts.js` | **tout ce que Résonance emprunte à Lumière et à Sillage** (voir plus bas) |
| `resonance-clavier.js` | clavier polyphonique : 4 timbres, octave, 5 gammes, improvisation |
| `resonance-bibliotheque.js` | état initial, bibliothèque locale (IndexedDB `resonance-v1`), ID3, import, listes M3U8, file de lecture (aléatoire, répétition), analyse d'un titre, minuterie, boucle A-B, raccourcis clavier, média de session |
| `resonance-partition.js` | directions musicales (Boréale, Magma, Atlantide, Électrique), partition automatique (tableaux), composition de la scène Lumière selon la musique |
| `resonance-licences.js` | crédits et textes de licence affichés dans le tiroir Studio |
| `resonance-interface.js` | coquille : lecteur, scène, frise, tiroirs, ateliers, démarrage |
| `resonance.css` | feuille (couche `base` de remise à zéro + règles propres, toutes sous le préfixe `rs-`) |
| `index.html`, `construire.mjs` | page de développement et assemblage du fichier autonome |

Bibliothèques livrées avec leurs licences : `preact.min.js` (MIT), `jsmediatags.min.js` (BSD-3-Clause), Meyda, fft.js, Pitchy (MIT), Lucide (ISC) ; fichiers `LICENCE-*.txt`.

## Contrat avec Lumière et Sillage

Résonance n'appelle que ces points d'entrée, tous réunis dans `resonance-ponts.js` :

- `Lumiere.monter(conteneur, { audio })` → `{ demonter(), scene }` : atelier plein écran (bouton « Retour à Résonance »).
- `Lumiere.creerScene(canvas, { audio })` → `{ appliquer(image), dessiner(t), redimensionner(), detruire() }` : rendu de scène du mode Fusion et du mode Lumière. `appliquer` reçoit l'image déjà résolue `{ room, rigs, quality, env, level }` ; les tracés se préparent d'abord (`Lumiere.interne.rendu.preparerTraces`).
- `Sillage.monter(conteneur, { audio })` → `{ demonter(), changerVision(id) }`.
- `Sillage.creerVisions(canvas, analyse, { obtenirPreset, obtenirIntensite })` → `{ choisir(id), dessiner(), redimensionner(), detruire() }` ; `analyse` est le `MoteurAudio` de Résonance (même interface que celui de Sillage). MilkDrop passe par le composant `VisionMilkdrop` de Sillage.
- `audio` = `{ contexte: moteur.getAudioContext(), entree: moteur.pianoBus() }` : un atelier joue dans le moteur de Résonance (mixage compris).
- Lus dans les internes, faute d'interface publique : `Lumiere.interne.modele` (`loadProject`, `storeKey`, `exampleProject`, `effective`, `transform`, `blend`, `sequenceFrame`, `span`, `defaults`) et `Sillage.interne` (`VISIONS`, `PRESETS_PAR_VISION`, `PRESETS_MILKDROP`, `VisionMilkdrop`). **Si l'un de ces noms bouge, ne corriger que `resonance-ponts.js`.**

Les feuilles `lumiere.css` et `sillage.css` sont **globales** (éléments nus : `select`, `input`, `button`, `body`, classes très courantes comme `.transport`) : elles ne s'appliquent que pendant qu'un atelier est monté (`media="not all"` basculé en `all` par `AtelierPlein`). Les classes de Résonance portent le préfixe `rs-` pour la même raison. Autre effet du montage direct : les requêtes de média (`@media`) de Lumière et de Sillage se rapportent à la fenêtre et non plus à un cadre sous le bouton de retour (la barre d'en-tête de Lumière est un peu plus haute à 1280 × 800). Le jour où Lumière et Sillage cadrent leur CSS sous un conteneur, cette bascule devient inutile.

## Bogues connus laissés tels quels en P0

- **Mode « Lumière » noir** (confirmé) : le conteneur `#rs-visions` est masqué par `.rs-Lumière #rs-visions { visibility: hidden }`, mais le canevas des visions porte `visibility: visible` en ligne, ce qui l'emporte, et ce canevas est opaque. Masqué par script, la scène apparaît (luminance moyenne 0 contre 46). Correctif : retirer le `style` en ligne du canevas dans `HoteVisions` (ponts) ou masquer le canevas lui-même.
- Une vision de Sillage lève « The radius provided (-4.4764) is negative » (`arc`) au passage dans le tiroir Spectacle : présent à l'identique dans le fichier reçu.
- Orbites est calculée au chargement de la page, échantillon par échantillon, sur le fil principal (≈ 3,8 s sur la machine de mesure, comme dans le fichier reçu) ; et la scène de Lumière dessine maintenant sur le fil principal (plus de Worker), ce qui ajoute environ 1,2 s avant la première image de scène (préparation des tracés). Pistes : calcul d'Orbites dans un Worker, tracés préparés une fois.

## Pour la suite

- Remplacer `resonance-analyse.js`, la copie du moteur (`resonance-moteur.js`) et `resonance-musiques.js` par les briques `briques/son/` (analyse, musiques, sortie) ; Sillage a sa propre copie de l'analyse et du moteur (même code, noms français) : une seule à garder.
- Brancher la Console de Lumière sur `briques/regie/`.
- Identité visuelle de Sillage et trois espaces (Écouter, Éclairer, Jouer) : le lecteur actuel garde l'allure de Résonance.
