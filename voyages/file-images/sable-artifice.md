# File d'attente — sable et artifice (facultatif : le lot est intégré et livré sans ces images)

## 1. Carte de hauteurs d'erg (sable, Dunes, désert lointain) — à retenter une fois
- Fichier : erg-hauteurs.png — dossier : /tmp/claude-0/s/515063359715/scratchpad/codex/images/sable-artifice/erg2/
- Consigne : « Génère une image : carte d'altitude (heightmap) en niveaux de gris, vue exactement de dessus, d'une mer de dunes de sable : grands corps de dunes transverses asymétriques, pente douce au vent qui monte progressivement du gris foncé au blanc à la crête, puis face d'avalanche courte et raide qui redescend vite au noir ; couloirs plats sombres entre les dunes. Les surfaces sont pleines et remplies de dégradés, pas de simples lignes. Aucun éclairage, aucune ombre, aucune couleur, image carrée, aucun texte. Enregistre-la dans le dossier courant sous le nom erg-hauteurs.png. Ne lis aucun autre fichier. »
- Dimensions : carrée (1254 attendu), réduite à 512 × 512, PNG gris 8 bits.
- Post-traitement : flou gaussien 2 px, rendre raccordable (images-sable-artifice/outils/tuile.py), normaliser 0–1.
- Intégration : sable-images.js (clé `erg`) ; VS_LOIN de sable-glsl.js, `loin()` : remplacer le terme des cordons par `textureLod(uErg, xz / 170. + .5, 0.).r * 1.6` (garder le fondu k près du champ). N'intégrer que si l'image est un vrai relief (la première n'était que des lignes : écartée).

## 2. (Option) Rive d'en face du bac à sable sur la baie — non demandé, à décider
- Pas d'image nouvelle nécessaire : réutiliser photoBaie dans riveEnFace (artifice-glsl.js) quand le décor choisi est la baie.
