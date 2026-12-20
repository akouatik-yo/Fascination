# Flamme — flammes procédurales (WebGL 2)

D'après le Feu : suie incandescente (corps noir), cœur bleu des gaz (CH*, C₂*), tourbillons de bruit qui font onduler la pointe, **sels qui teintent la lumière** (tests de flamme du laboratoire : cuivre, potassium, strontium, bore, sodium, lithium, + calcium et baryum). Plusieurs flammes par image (12), canvas transparent (alpha prémultiplié).
```html
<script src="../socle/garde-gl.js"></script><script src="../flamme/flamme.js"></script>
```
```js
const F = FLAMME.creer(canvas, { qualite: 1 });           // null sans WebGL 2 ; contexte perdu/restauré géré par le socle
F.image([{ x, y, h, l, sel: 'cu', /* ou */ couleur: '#40ffc0', intensite: 1, vent: 0, vie: 1, teinte: 1 }], tempsEnSecondes);
const lum = F.lumiere(flamme);   // { r, g, b, k } : la couleur de lumière que la flamme jette sur la scène
FLAMME.SELS  // { cu: { nom, formule, couleur }, … }
```
`x, y` : pied de la flamme en pixels CSS ; `h`, `l` : hauteur et largeur. Sans `sel` ni `couleur` : bougie. Le fluide complet du Feu (stable fluids + chimie) reste dans `briques/feu` : cette brique est la flamme « de décor » (bougie, bec, torche, laboratoire), 1 passe, sans simulation. Démonstration : `flamme-demo.html` (sélecteur de sels).

**Adopteront** : Laboratoire (bec, tests de flamme), Refuge (bougies, foyer), Feu (flammes secondaires), Artifice, le casse-tête à réactions en chaîne, Fourmilière (lanterne), tout décor de nuit.
