# Coupe de sol — la terre vue de côté

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/coupe-de-sol/<fichier>` les rend.

D'après la coupe de la Fourmilière (strates, cavités à parois éclairées d'en haut, racines et cailloux dans la terre, herbe et ciel) et l'Atype d'Arachnofolies (tube de soie en « chaussette »). Canvas 2D ; le sol est calculé une fois (cache) et reconstruit seulement après un creusement. Unités : centimètres, y vers le bas, 0 = surface.
```js
const C = COUPE.creer(canvas, { largeur: 30, profondeur: 44, sol: 'jardin', preset: 'fourmiliere', graine: 7 });   // sol : jardin | prairie | sable | argile | tropical
C.noeud(x, y, r);  C.galerie(a, b, largeur, { soie: true });  C.creuser(x, y, r);  C.combler(x, y, r);
C.preset('fourmiliere' | 'terrier' | 'atype');  C.cavite(x, y);  C.distance(x, y);  C.noeuds; C.galeries; C.objets;
C.versEcran(x, y) → { x, y, k };  C.versMonde(px, py);  C.regler({ lumiere: { x, y, couleur, force }, ambiance });
C.taille();  C.dessiner();   // à chaque image si tu veux (peu coûteux hors creusement)
```
Les fourmis se posent par-dessus avec `INSECTES.fourmi` (vue `dessus` ou `profil`) aux positions des galeries (`C.galeries`). Démonstration : `coupe-de-sol-demo.html` (toucher : creuser ou combler).
Limites : le sol est un dessin procédural (pas la photo de coupe générée de la Fourmilière : `fourmiliere/images/coupe-*.webp` pourront servir de texture) ; pas de couvain ni de jardin de champignon.

**Adopteront** : Fourmilière (remplacer son bouchon sans photo), Arachnofolies (terrier de l'atype), livre des biotopes (1 m² par page, en coupe), Refuge (galeries), Mycélium (humus), Microcosmes (sol).

## Version fidèle (passe de fidélité) — à utiliser en priorité
`coupe-fidele.js` utilise le **nuanceur de coupe de la Fourmilière lui-même** (`src/fo-coupe-shader.js`, FS_COUPE extrait sans changement de `fo-coupe.js` ; `src/fo-coupe.js` fournit `construireSdf`) : photo de coupe (`images/coupe-*.webp`), grain éclairé d'en haut, chambres et galeries creusées dans la terre de la photo, bord grumeleux, liseré tassé, voûte à l'ombre, plancher éclairé. Presets de nid : `COUPE_F.nid('fourmiliere' | 'terrier' | 'atype')`. `atype` : la coupe de talus d'Arachnofolies (`images/atype-coupe.webp`) avec un tube-chaussette creusé par le même nuanceur ; la scène complète de l'Atype (soie, grains, proies) reste dans `arachnofolies/ar-terriers.js` (elle dépend du système de scènes d'Arachnofolies et n'a pas été extraite). `images/coupe-images.js` : les photos en base64 (lisibles sous file://). Démonstration : `coupe-fidele-demo.html`. La version 2D procédurale (`coupe-de-sol.js`) ne sert plus que de repli sans WebGL 2.

## Mise à jour du 20/12 (vague 3) : copie fidèle de la coupe actuelle de la Fourmilière
`src/fo-coupe.js` est désormais une copie exacte de `fourmiliere/fo-coupe.js` (commit 10414b7) ; `fo-gl.js` et `fo-outils.js` sont identiques à ceux de la Fourmilière. `src/fo-coupe-shader.js` se régénère par `node extraire-shader.mjs` après toute nouvelle copie de `fo-coupe.js`. Apports par rapport à la première extraction : champ de distance **flottant (R16F, lu en bilinéaire, `uSdfK`)** au lieu de 8 bits (plus de paliers au bord des chambres en gros plan), bord lissé au pixel (couverture), voûte et plancher par sondes verticales (galeries étroites), grain fin de la photo en gros plan, chambres creusées sans fentes noires. `coupe-fidele.js` envoie ce champ en R16F et fixe `uSdfK = 1` (texel par mm, valeur de `SDF_K` de la Fourmilière : à reporter si elle change). Démonstration : zoom à la molette ou par les boutons. Avant/après : planches du 20/12 (scratchpad de la vague 3).
