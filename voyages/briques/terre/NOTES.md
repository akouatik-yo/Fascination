# La Terre sous cloche — notes de l'atelier
Globe en diorama (relief, jour et nuit, météo et trafic simulés, Lune et ses missions), né d'un duel en quatre manches, puis réuni à partir des deux versions. Prévu pour une application à part ; pas encore relié à la boutique.
- Pile différente des autres briques : React, TypeScript, Vite. `npm ci --ignore-scripts && npx vite build` → `dist/index.html`, autonome et hors ligne (environ 21 Mo). `node_modules` et `dist` ne se commitent pas.
- « Mesurer » : dans Réglages, environ 40 s.
- Licences à surveiller avant une diffusion : climats Köppen-Geiger (citation exigée, sans licence nommée), liaisons OpenFlights (ODbL, partage à l'identique), routes maritimes Eurostat (EUPL 1.2), relief Mapzen (attribution). Détail : `src/ui/credits.ts`, à recontrôler en ligne.
- Jamais vérifiés : tablette, son, plein écran, photo HD, tour du monde entier, import de fichiers.
