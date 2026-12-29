# Le Blob — notes

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/blob/<fichier>` les rend.
Une créature, deux aspects (gélatine rêvée, vrai *Physarum*), une bascule. Interfaces : `CONTRAT.md`. Assemblage : `node construire.mjs` (→ `index.html`, `blob-autonome.html`, et `bl-photos.js` si le corps ou une scène a changé).

- `bl-vivarium.js` : réunit corps (travailleur), sol et vrai (`bl-vrai`), scène en volume (three), gélatine (`bl-gel`, travailleur ; `bl-gel-rendu`). Ordre d'une image : sol/vrai en lumière linéaire → objets et ombres → gélatine ou mise en ton. En gelée, `bl-vrai` ne repeint que le sol, trois fois par seconde au plus ; en vrai, la gelée est arrêtée.
- Bascule : la hauteur des grains est écrasée au dessin (la physique ne bouge pas), la teinte glisse vers le soufre, un front découvre le bois depuis la bête, le vrai apparaît dessous. Au retour, les grains sont rangés d'un coup sous la forme du corps (`semer`), invisibles, puis montent avec un rebond amorti.
- La gelée suit `BL.champGelee` : masse adoucie et épaissie, flocons renforcés, sommets arrondis, retenue au bord. Conduite 2400 quand elle est seule, 750 sous le doigt.
- `bl-coquille.js` : outils, bascule, couleur, vitesse, pause, son, qualité (`briques/qualite`, 3 niveaux), rideau de gelée entre deux scènes, préparation par tranches (`VOYAGES_PREPARE`). Touche `b` : bascule. `?scene=labyrinthe` ouvre une scène.
- `bl-scene-nourrir.js` : ouverture sur une photo du corps (132 s déjà vécues). Sans personne : des flocons tombent, la gelée tend des bras, la vue bouge ; en vrai, la loupe suit une veine.
- Sons (`bl-sons.js`) : calculés, jamais écoutés.
- Le bocal de la boutique (`banc-gel.html?scene=bocal`) n'est pas dans la page : l'ouverture directe sur la bête est plus belle.
- `bl-decor.js` : le décor gardé. Calque 0 (fixe) dessiné une fois en 4 échantillons, relu ensuite ; calque 1 (`BL.mobile`) redessiné à chaque image ; quand la vue bouge, tout est dessiné d'un trait et lissé à la composition. Couleurs en 32 bits par point (jamais de 16 bits flottants à 4 échantillons : 100 Mo par image). Tout le dessin de la gelée est borné à son rectangle. Mesuré sur la tablette, table seule : de 25 à 41-46 images/s.
- `bl-monstre-matiere.js` : la gelée calculée fait toujours 260 cm³ ; une échelle la rapporte au bourg, donc même consistance à 40 et à 2 000 cm³. Elle suit une distance au but calculée sur une carte d'une case par centimètre (rues, portes basses, toits). Contre une façade, c'est la vitesse des grains qui est tenue, pas la force. `node essais-monstre.mjs` : portes, rivière, Palace, division, tailles.
- `banc-monstre.html` (bourg) et `?scene=table` : le bouton « Mesurer » coupe chaque passe à tour de rôle ; le tableau est gardé d'une ouverture à l'autre.
- 28/12 : garde de perte de contexte (`bl-coquille.js`) : la gelée vit en tampons bruts, la page se rouvre sur la même scène.

## 28/12 : définition relevée
Largeurs relevées (éco 1400, normal 1600, beau 1800 px), sans baisse en dessous ; la gélatine elle-même n’est pas touchée. À mesurer.

## Menus communs (bl-menu.js) : ancien → nouveau
| Ancien | Nouveau |
|---|---|
| bascule Gélatine / Vrai blob (en haut à droite) | bas : « Vrai blob » / « Gélatine » |
| outils à gauche (main, avoine, sel, lampe, ciseaux, gomme) | bas |
| boutons de scène à droite | bas ; au-delà de neuf, « Plus » |
| couleur de la gelée | bas : « Parfum » |
| carnet | menu gauche : « Carnet » |
| vitesse, pause, son | rangée du haut |
| pause de Saint-Flocon | pause du haut |
| barre des scènes | plan (avec le cinéma, ouvert tant que la partie finie est là) |
| panneau au centre, fermé en touchant la scène | feuille à croix |
| qualité | Général |
