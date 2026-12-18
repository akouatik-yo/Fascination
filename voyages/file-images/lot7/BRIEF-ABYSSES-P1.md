# Abysses, étape P1 — brief commun aux 4 agents

Projet « Voyages » : modules HTML autonomes contemplatifs et spectaculaires, ouverts sur tablette, portrait d'abord. Priorité : le beau, le spectaculaire, le fluide. Dépôt /home/user/Fascination, branche `voyages`. Tu écris UNIQUEMENT dans tes fichiers (ci-dessous). AUCUN commit, push ni commande git qui modifie quoi que ce soit. N'utilise jamais l'outil send_message : ton compte rendu final est ta seule réponse.

## Lire d'abord
- /tmp/claude-0/s/515063359715/scratchpad/abysses/PLAN.md (les numéros A, B, C, I renvoient à ses listes ; § 5.3 pour ta part).
- `voyages/briques/abysses/NOTES.md` (structure issue de P0 : globales par fichier, ordre de chargement, banc de comparaison `banc/`, `construire.mjs`).
- Les NOTES des briques dont tu reprends du code (`nimbus` lumière AgX `nimbus-lumiere.js`, `feu`/`artifice` halo et persistance, `regie`, `son`, `artifice/compositeur.js`, `asteria`).

## Décisions prises (appliquer, ne pas rediscuter)
- Titre « Abysses ». L'accueil arrive sur la **Traversée** (le joyau : homogène et superbe en portrait — tout ce qui y est beau doit le rester, avant/après obligatoires).
- Coronates rouges **différenciées** (chacune reconnaissable), vrais doublons fondus : les deux Benthocodon en un ; les trois Atolla sur le modèle dédié. Règle générale : on garde le meilleur de chaque variante en une seule ; si l'une est meilleure partout, les autres sont supprimées (pas de grenier).
- La Plaine psychédélique est accordée aux palettes des songes (fini l'arc-en-ciel acide).
- Tutoiement. Crédits : arena.ai pour l'origine du module et ses images ; bibliothèques avec licence ; images générées par l'atelier listées dans ton compte rendu.
- Poids : pas d'objectif ; qualité et nombre d'expériences d'abord.

## Images nouvelles (générées, originaux à ne pas modifier sur place)
/tmp/claude-0/s/515063359715/scratchpad/codex/images/abysses/ : `i1/noir-habite.png` (I1), `i2p/surface-portrait.png` et `i2l/surface-paysage.png` (I2), `i6a/cockpit-3x4.png` et `i6b/cockpit-9x16.png` (I6), `i3/lac-saumure.png`, `i4/chute-baleine.png`, `i5/eponges-verre.png`, `i7/fosse.png`. Post-traitement chez nous (recadrage, WebP ~82, 1672×941 pour les trouées comme les tableaux actuels ; cadre : détourage du noir pur). D'autres générations sont possibles si utiles au beau (mode d'emploi `voyages/IMAGES-GENEREES.md`, script `voyages/file-images/lot7/gen.sh dossier fichier "consigne"`, dossier sous `.../codex/images/abysses2/`, 3 en parallèle au plus, jamais `codex login`/`logout` ni lecture du jeton ; compte les générations).

## Propriété des fichiers (dans `voyages/briques/`)
- **Agent R — lumière et décors** : `abysses/abysses-gl.js`, `abysses-rendu.js`, `abysses-decor.js`, `abysses-images-decors.js` (il y intègre I1, I3, I4, I5, I7, I2), nouveau dossier `trouee/` (brique générique A1).
- **Agent F — faune** : `abysses/abysses-faune-reelle.js`, `abysses-faune-songe.js`, `abysses-especes.js`, `abysses-etat.js`, `abysses-images-vignettes.js`.
- **Agent V — voyage et interface** : `abysses/abysses-voyage.js`, `abysses-itineraire.js`, `abysses-interface.js`, `abysses.css`, `abysses-images-cadre.js` (il y intègre I6), `index.html`, `abysses-amorce.js`, `abysses-outils.js`, `abysses-maillages.js`, nouveau dossier `pilotage/` (brique générique A2).
- **Agent S — son et assemblage** : `abysses/abysses-son.js`, `abysses-moteur.js`, `construire.mjs`, `NOTES.md`, `banc/`.
Lire tout est permis. Besoin d'un changement chez un autre : décris-le dans ton compte rendu.

## Contrats (globales nouvelles, sans changer l'ordre de chargement)
- R expose `DECOR.trouee(i)`, `DECOR.exposition(k)`, `RENDU.persistance(on)`.
- F expose `FAUNE.acteur(id)`, `FAUNE.sillage(intensite)`.
- V appelle les deux et tient l'itinéraire (nouvelles escales lac de saumure, chute de baleine, éponges de verre, et la fosse si elle est belle).
- S expose `SON.evenement(nom, position)`.
- Garder l'ordre des tirages `Math.random` au chargement noté dans NOTES.md tant que le banc sert de référence ; une fois une vue volontairement changée, le dire.

## Exigences communes
- Autonome (`node voyages/briques/abysses/construire.mjs`) : hors ligne, zéro requête réseau, `</script` échappé, ouvrable en file://.
- Tests Playwright (préinstallé, `require('playwright')`, `chromium.launch()` sans option, deviceScaleFactor 1) en 390×844 d'abord, puis 1280×800 ; aucune erreur console ; cadence mesurée (rendu logiciel, indicative). Avant/après dans `/tmp/claude-0/s/515063359715/scratchpad/abysses/p1/<ta-lettre>/`.
- Aucun nom de modèle d'IA ni de personne réelle dans le code, les textes ou les notes (auteurs de bibliothèques et bibliographie scientifique permis).
- Le son ne peut pas être écouté : vérifie par analyse et dis-le.
- Compte rendu final (25 lignes max) : ce qui a changé, planches à regarder, images utilisées ou générées, ce qui reste fragile, demandes aux autres.
