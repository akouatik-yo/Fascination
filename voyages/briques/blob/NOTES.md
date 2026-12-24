# Le Blob — notes
Une créature, deux aspects (gélatine rêvée, vrai *Physarum*), une bascule. Interfaces : `CONTRAT.md`. Assemblage : `node construire.mjs` (→ `index.html`, `blob-autonome.html`, et `bl-photos.js` si le corps ou une scène a changé).

- `bl-vivarium.js` : réunit corps (travailleur), sol et vrai (`bl-vrai`), scène en volume (three), gélatine (`bl-gel`, travailleur ; `bl-gel-rendu`). Ordre d'une image : sol/vrai en lumière linéaire → objets et ombres → gélatine ou mise en ton. En gelée, `bl-vrai` ne repeint que le sol, trois fois par seconde au plus ; en vrai, la gelée est arrêtée.
- Bascule : la hauteur des grains est écrasée au dessin (la physique ne bouge pas), la teinte glisse vers le soufre, un front découvre le bois depuis la bête, le vrai apparaît dessous. Au retour, les grains sont rangés d'un coup sous la forme du corps (`semer`), invisibles, puis montent avec un rebond amorti.
- La gelée suit `BL.champGelee` : masse adoucie et épaissie, flocons renforcés, sommets arrondis, retenue au bord. Conduite 2400 quand elle est seule, 750 sous le doigt.
- `bl-coquille.js` : outils, bascule, couleur, vitesse, pause, son, qualité (`briques/qualite`, 3 niveaux), rideau de gelée entre deux scènes, préparation par tranches (`VOYAGES_PREPARE`). Touche `b` : bascule. `?scene=labyrinthe` ouvre une scène.
- `bl-scene-nourrir.js` : ouverture sur une photo du corps (132 s déjà vécues). Sans personne : des flocons tombent, la gelée tend des bras, la vue bouge ; en vrai, la loupe suit une veine.
- Sons (`bl-sons.js`) : calculés, jamais écoutés.
- Le bocal de la boutique (`banc-gel.html?scene=bocal`) n'est pas dans la page : l'ouverture directe sur la bête est plus belle.
