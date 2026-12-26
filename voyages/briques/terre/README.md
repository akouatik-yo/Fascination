# La Terre sous cloche (version réunie)

`npm install && npm run build` produit `dist/index.html`, un seul fichier qui s'ouvre sans réseau.

- `src/engine.ts` : horloge, caméra, rendu, définition adaptative, cadence de dessin, miniature de la Lune
- `src/planet/` : relief, matières, nuages, image finale
- `src/weather/` : simulation et lecture de fichiers météo (GFS)
- `src/moon/` : relief lunaire (NASA LRO), missions, orbite
- `src/stage/` : socle et cloche, ciel étoilé quand la cloche est levée
- `src/view/` : gestes, noms, tour du monde
- `src/ui/measure.ts` : bouton « Mesurer » (Réglages)
- `src/data/decode.ts`, `pool.ts` : images décodées par des travailleurs embarqués dans le fichier ; `pace.ts` : préparation par petits morceaux
- `tools/` : préparation des données

Ouverte par Astéria à l'adresse `#asteria&date=<ISO>` : cloche levée, bouton Retour, messages décrits dans `NOTES.md`.

La météo est simulée ; le fichier d'exemple de `public/` est fabriqué. Sources et licences : `src/ui/credits.ts`.
