# Lot 7, second temps — brief commun aux 4 agents

Projet « Voyages » : modules HTML autonomes contemplatifs et spectaculaires, ouverts sur tablette (portrait d'abord). Priorité absolue : le beau, le spectaculaire, le fluide. Dépôt /home/user/Fascination, branche `voyages`. Tu écris UNIQUEMENT dans tes fichiers (ci-dessous). AUCUN commit, push ni commande git qui modifie quoi que ce soit. N'utilise jamais l'outil send_message : ton compte rendu final est ta seule réponse.

## Lire d'abord
- /tmp/claude-0/s/515063359715/scratchpad/lot7/PLAN.md (analyse et plan ; les numéros A, B, C ci-dessous y renvoient).
- `voyages/briques/resonance/NOTES.md` (structure issue de l'étape P0, contrat, `resonance-ponts.js`, `construire.mjs`).
- `voyages/briques/regie/NOTES.md` et `voyages/briques/son/NOTES.md` (briques génériques déjà écrites).
- Les NOTES des briques dont tu reprends du code (`feu`, `artifice`, `sable`, `nimbus` : lumière AgX `nimbus/nimbus-lumiere.js`, halo, persistance, brume, gestes One Euro, Wake Lock, ciel réel).

## Décisions prises (ne pas rediscuter)
- Un seul module « Résonance », trois espaces : **Écouter** (lecteur + visions de Sillage), **Éclairer** (Lumière), **Jouer** (clavier, studio, Fusion, régie).
- Identité visuelle de **Sillage** pour tout le module (sombre, doré, typographie à empattements, retenue), avec une couleur d'accent par espace (rose néon pour Éclairer).
- Vues « instruments » et « questions » regroupées dans un **Observatoire** (8 à 10 instruments justes et lisibles), hors du voyage automatique.
- Variantes en double : on fond le meilleur de chacune en une seule ; si l'une est meilleure partout, elle reste seule (pas de grenier).
- Tutoiement partout. Crédits : arena.ai pour tout ce qui vient des duels ; bibliothèques avec leur licence ; images générées par l'atelier créditées (l'atelier tient `CREDITS.md`, toi tu listes dans ton compte rendu les images utilisées).
- Poids : pas d'objectif ; qualité et nombre d'expériences d'abord ; n'alléger que sans perte visible.
- Ce qui est beau doit le rester : toute retouche d'une vue déjà belle montre un avant/après.

## Images
Images générées pour ce lot (originaux, ne pas les modifier sur place ; copier, recadrer, convertir en WebP qualité 85 dans tes fichiers) : /tmp/claude-0/s/515063359715/scratchpad/codex/images/lot7/*/*.png — salle-portrait, club-portrait, foule-calque (fond blanc à détourer), theatre/pleinair/cathedrale/etang/dome en paysage et portrait, fond-nacre, fond-papier, aurore paysage et portrait, gobos-planche (4×4), 6 pochettes, embleme. Planche : `.../lot7/planche.jpg`.
Tu peux en faire générer d'autres si c'est utile pour le beau (mode d'emploi : `voyages/IMAGES-GENEREES.md` ; script `voyages/file-images/lot7/gen.sh dossier fichier "consigne"`, dossier sous /tmp/claude-0/s/515063359715/scratchpad/codex/images/lot7b/, 3 en parallèle au plus ; ne JAMAIS lancer `codex login` ni `codex logout` ni lire `~/.codex/auth.json` ; consignes sans marque, personne, œuvre ni artiste protégé). Compte les générations.

## Propriété des fichiers (dans `voyages/briques/`)
- **Agent 1 — scène de Lumière** : `resonance/lumiere-{socle,traces,images,notices,exemples,bibliotheques,icones,lasers,modele,moteur-v1,rendu,moteur-v2,volume,affichage,musiques,programmes*,catalogue}.js` (et nouveaux fichiers `resonance/lumiere-scene-*.js` si besoin).
- **Agent 2 — visions** : tous les `resonance/sillage-*.js`, `resonance/sillage.css`, bibliothèques de Sillage (butterchurn…), `resonance/banc-sillage.html`.
- **Agent 3 — coquille et interface** : `resonance/resonance-*.js`, `resonance/resonance.css`, `resonance/index.html`, `resonance/construire.mjs`, `resonance/NOTES.md`, et les fichiers d'interface de Lumière `resonance/lumiere-{interface,atelier,dialogues,laser,conduite,console,spectacles,monter}.js`, `resonance/lumiere.css`, `resonance/banc-lumiere.html`.
- **Agent 4 — apports aux autres modules** : `artifice/` en entier (dont `compositeur.js`, `bac-a-sable.js`), et `regie/`, `son/` si une correction de ces briques est nécessaire.
Lire tout est permis. Si tu as besoin d'un changement dans un fichier d'un autre, décris-le dans ton compte rendu (l'atelier le transmettra).

## Interfaces entre agents
- L'agent 4 modifie d'abord `artifice/compositeur.js` (vue liste « conduite », éléments de type `etat` à fondu entrant et maintien, « Tester cette entrée », « Dupliquer », calage du maintien en temps, export « copie HTML avec mon programme ») et documente l'API dans `artifice/NOTES.md` sous « Compositeur — API » DÈS QU'ELLE EST STABLE ; l'agent 3 l'intègre ensuite dans la Conduite.
- Les états de scène de Lumière (`{room, haze, rigs, groups}`) restent le format échangé entre la scène (agent 1), la console/conduite (agent 3) et la régie générique.
- L'agent 2 expose ce que `resonance-ponts.js` lit dans `Sillage.interne` par une interface publique (`Sillage.visions()`, `Sillage.presets(id)`), en gardant les anciens noms le temps que l'agent 3 bascule.

## Exigences communes
- Autonome final (`node voyages/briques/resonance/construire.mjs`, lancé par l'agent 3 à la fin, et par chacun pour tester) : hors ligne, zéro requête réseau, `</script` échappé, ouvrable en file://.
- Tests Playwright préinstallé (`require('playwright')`, `chromium.launch()` sans option, deviceScaleFactor 1) en **390×844 d'abord**, puis 1280×800. Aucune erreur console. Cadence mesurée (SwiftShader, à prendre comme indicatif). Captures et planches avant/après dans `lot7/p2/<ton-numéro>/`.
- Aucun nom de modèle d'IA ni de personne réelle dans le code, les commentaires, les textes ou les notes (sauf auteurs de bibliothèques dans les licences).
- Code lisible, commentaires courts en français. Le son ne peut pas être écouté : vérifie par analyse et dis-le.
- Compte rendu final (25 lignes max) : ce qui a changé, planches avant/après à regarder, images utilisées ou générées (avec nombre), ce qui reste fragile, demandes aux autres agents.
