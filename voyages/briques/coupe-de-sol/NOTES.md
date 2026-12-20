# Coupe de sol — la terre vue de côté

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
