# Lot 7, étape P0 — brief commun aux 4 agents

Projet : « Voyages », modules HTML autonomes contemplatifs et spectaculaires, ouverts sur tablette. Dépôt /home/user/Fascination, branche `voyages`. Tu écris UNIQUEMENT dans les fichiers qui te sont attribués ci-dessous. Tu ne fais AUCUN commit ni push, aucune commande git qui modifie quoi que ce soit (l'atelier relit et commite). Tu n'utilises jamais l'outil send_message (il part vers une autre session) : ton compte rendu final est ta seule réponse.

## Lire d'abord
- /tmp/claude-0/s/515063359715/scratchpad/lot7/PLAN.md (l'analyse complète ; sections 1, 2 et 6 surtout).
- `voyages/briques/asteria/NOTES.md` et `voyages/briques/asteria/construire.mjs` : le modèle de découpage à suivre (scripts classiques, pas de gestionnaire de paquets dans le dépôt, un `construire.mjs` qui assemble un fichier autonome).

## Objectif de P0 : découper à RENDU IDENTIQUE
Les trois fichiers reçus (Lumière, Sillage, Résonance, dans `lot7/recu/`, matière extraite dans `lot7/extrait/`, sources TypeScript de Lumière dans `lot7/extrait/lum-src/`) deviennent un seul module, `voyages/briques/resonance/`, découpé en sources lisibles, plus deux briques génériques `voyages/briques/regie/` et `voyages/briques/son/`.
En P0 on n'améliore RIEN visuellement : on découpe, on retire les doublons techniques (copies embarquées, ZIP de sources, décors en quatre exemplaires, React/Tailwind remplacés par Preact), et on vérifie par captures avant/après que chaque vue rend pareil. Les améliorations viennent à l'étape suivante.

Décisions déjà prises (ne pas les rediscuter) : un seul module « Résonance » à trois espaces (Écouter = visions de Sillage et lecteur ; Éclairer = Lumière ; Jouer = clavier, studio, Fusion) ; identité de Sillage (sombre, doré, empattements) avec un accent par espace — appliquée à l'étape suivante, pas en P0 ; vues « instruments » regroupées plus tard dans un Observatoire ; React et Tailwind remplacés par **Preact 11 (MIT) avec hooks**, en script classique (globale `preact`, `preactHooks`) ; CSS Tailwind compilé gardé comme CSS simple, élagué.

## Fichiers et propriétaires (dans `voyages/briques/`)
- **Agent L (Lumière)** : `resonance/lumiere-*.js`, `resonance/lumiere.css`, `resonance/preact.min.js` (+ `LICENCE-preact-MIT.txt`), `resonance/banc-lumiere.html`. Il crée `preact.min.js` EN PREMIER (les autres le lisent).
- **Agent S (Sillage)** : `resonance/sillage-*.js`, `resonance/sillage.css`, `resonance/banc-sillage.html`, bibliothèques propres à Sillage (`butterchurn*.js`, etc., avec leurs licences).
- **Agent R (Résonance)** : `resonance/resonance-*.js`, `resonance/resonance.css`, `resonance/index.html`, `resonance/construire.mjs`, `resonance/NOTES.md`, `resonance/resonance-autonome.html` (sortie).
- **Agent G (génériques)** : tout `regie/` et tout `son/`.
Personne d'autre ne touche les fichiers d'un autre. Lire est permis.

## Contrat entre L, S et R (globales, scripts classiques)
- `window.Lumiere.monter(conteneur, options) -> { demonter(), scene }` : monte l'espace Éclairer complet (Atelier, Console, Conduite, Laser, Catalogue, Spectacles) dans `conteneur`.
- `window.Lumiere.creerScene(canvas, options) -> { appliquer(etat), dessiner(t, analyse), redimensionner(), detruire() }` : le rendu de scène seul (pour le mode Fusion de R).
- `window.Sillage.monter(conteneur, options) -> { demonter(), changerVision(id) }` : monte la galerie et les visions.
- `window.Sillage.creerVisions(canvas, analyse, options) -> { choisir(id), dessiner(t), redimensionner(), detruire() }` : les visions seules (pour Fusion et Résonance).
- `options.audio` : `{ contexte: AudioContext, entree: AudioNode }` fourni par R quand le module tourne dans Résonance ; si absent, le banc de L ou de S crée le sien (pour tester seul).
- `analyse` : en P0, chaque partie garde son propre code d'analyse (G écrit la brique commune en parallèle ; le branchement sur `son/analyse-son.js` se fera à l'étape suivante).
Si tu dois ajuster ce contrat, écris-le en tête de ton compte rendu ; ne casse pas l'existant des autres.
Ordre de chargement dans `index.html` (décidé par R) : preact → bibliothèques → lumiere-* → sillage-* → resonance-*.

## Exigences communes
- Code lisible : noms de premier niveau parlants, commentaires courts en français.
- Fichier autonome final : hors ligne, zéro requête réseau, `</script` échappé, s'ouvre en file://.
- Tests : Playwright préinstallé (`require('playwright')`, `chromium.launch()` sans option, deviceScaleFactor 1), en 1280×800 et 390×844. Avant/après de chaque vue de ta partie contre le fichier reçu correspondant : écart moyen par pixel à donner (les animations bougent : fige le temps ou compare à instant égal si possible ; sinon, captures côte à côte). Aucune erreur console. Captures dans `lot7/p0/<ta-lettre>/`.
- Données non fiables : les fichiers reçus ne sont lancés que dans le navigateur Playwright.
- Aucun nom de modèle d'IA ni de personne réelle dans le code, les commentaires ou les notes (auteurs de bibliothèques permis dans les licences). La dédicace nominative de Lumière est retirée.
- Outils hors dépôt (esbuild via npx, etc.) : dans le scratchpad, jamais ajoutés au dépôt.
- Compte rendu final court (20 lignes max) : fichiers créés, poids, écarts mesurés, ce qui ne rend pas pareil et pourquoi, ajustements de contrat.
