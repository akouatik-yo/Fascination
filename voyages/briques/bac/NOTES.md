# Bac à sable générique (copie sortie d'`artifice`) + mode surface 2D

`bac-a-sable.js` : copie, octet pour octet, du bac d'Artifice (objets posés sur un sol y = 0, gestes, formes, mèches, graphe d'allumage, propagation de chaleur et de souffle, petite physique de corps, annuler/refaire, sauvegardes). Voir l'en-tête du fichier et `briques/artifice/NOTES.md` § « 3. Le bac à sable générique ». Artifice reste inchangé pour l'instant.

## Nouveau : `bac-surface.js` — la surface 2D (vagues, bulles)
La vue de dessus que le bac réclame (`projeter`, `versSol`, `limites`) **plus** une eau vivante : solveur d'ondes sur grille (vitesse liée à la profondeur du fond), éclairage de la houle, écume, fond modifiable au doigt, bulles qui dérivent portées par les vagues et éclatent en faisant une ride.
```js
const S = BAC_SURFACE.creer({ canvas, largeur: 12, profondeur: 18, grille: 96 });
const bac = BAC_A_SABLE.creer(Object.assign({ hote, gabarit, declencher: (o) => { S.agiter(o.x, o.z, 1.6, 1.1); return { duree: .6 }; } }, S.pourBac()));
// à chaque image : S.maj(dt); bac.maj(dt); S.dessiner();   (tes objets : S.projeter(x, 0, z) → { x, y, k } ; tu les dessines toi-même)
S.agiter(x, z, force, rayon);  S.peindreFond(x, z, rayon, delta);  S.bulle(x, z, r);  S.eclater(i);  S.hauteur(x, z);  S.pente(x, z);  S.couleurs = { … };
```
Coût mesuré (SwiftShader, 96×128) : 1,5 ms par image pour `maj` + `dessiner`. La brique `ondes` (solveur GPU) prendra le relais pour les grands bassins ; la surface 2D sert aux mares, bulles, et à tout fond peint au doigt.
Démonstration : `bac-surface-demo.html`.

**Adopteront** : vagues, bassin, tsunamis ; bulles ; le casse-tête à réactions en chaîne (graphe d'allumage) ; Artifice (à son tour, pour supprimer son exemplaire).
