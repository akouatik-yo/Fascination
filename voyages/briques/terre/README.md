# La Terre sous cloche (version réunie)

`npm install && npm run build` produit `dist/index.html`, un seul fichier qui s'ouvre sans réseau.

- `src/engine.ts` : horloge, caméra, rendu, définition adaptative, miniature de la Lune
- `src/planet/` : relief, matières, nuages, image finale
- `src/weather/`, `src/traffic/` : simulations et lecture de fichiers météo (GFS) ou trafic (ADS-B, AIS)
- `src/moon/` : relief lunaire (NASA LRO), missions, orbite
- `src/view/` : gestes, noms, tour du monde
- `src/ui/measure.ts` : bouton « Mesurer » (Réglages)
- `src/data/decode.ts`, `pool.ts` : images décodées par des travailleurs embarqués dans le fichier
- `tools/` : préparation des données

Trafic et météo sont simulés ; les fichiers d'exemple de `public/` sont fabriqués. Sources et licences : `src/ui/credits.ts`.
