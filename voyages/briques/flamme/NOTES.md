# Flamme — flammes procédurales (WebGL 2)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/flamme/<fichier>` les rend.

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

## Version fidèle (passe de fidélité) — à utiliser en priorité
`flamme-fidele.js` empaquette **le moteur du Feu lui-même** (`src/feu-spectre.js`, `feu-glsl.js`, `feu-moteur.js`, `feu-repli.js`, `feu-images.js`, copies exactes) : mêmes nuanceurs, mêmes réglages, scènes Foyer / Front de feu / Boule de feu. `FLAMME_F.creer(hote, { scene, intensite, tirage, qualite, teinte: 'cu' })` ; `F.teinter('cu' | 'k' | 'sr' | 'b' | 'na' | 'li' | null)` lance le sel dans le foyer (outil « sels » du Feu) et le renouvelle toutes les 5 s ; `F.regler(...)`, `F.inst` (l'instance FEU complète). Démonstration : `flamme-fidele-demo.html?scene=foyer|front|boule`. La flamme procédurale à un seul passage (`flamme.js`) reste pour les décors légers (douze flammes sur fond transparent) mais n'a pas la qualité du Feu.
