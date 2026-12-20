# Fumée — bouffées éclairées (WebGL 2)

D'après la fumée d'Artifice : chaque bouffée est un disque de bruit dont le relief reçoit la lumière de quatre sources (flammes, éclats). Monte (flottabilité), grossit, pâlit, dérive au vent ; tampon d'instances unique ; canvas transparent.
```js
const F = FUMEE.creer(canvas, { max: 600 });
F.bouffee(x, y, r, { vx, vy: -26, vie: 7, opacite: .55, couleur: FUMEE.TEINTES.grise, croissance: 3.2 });   // pixels CSS, y vers le bas
F.lumiere(0, { x, y, couleur: '#ffb060', force: 2, rayon: 220 });  F.ambiance('#1a2030');
F.maj(dt, { vent: 10, flottabilite: 14, turbulence: 10 });  F.dessiner(t);
```
`FUMEE.TEINTES` : blanche, grise, noire, brune, soufre. Branchement sur `flamme` : `F.lumiere(0, { couleur: couleurHex(flamme.lumiere(f)), … })` : la fumée prend la couleur de la flamme (démonstration `fumee-demo.html`, flamme au cuivre).

**Adopteront** : Artifice (pour supprimer son exemplaire), Feu, Laboratoire (réactions), Nimbus, Refuge, Fourmilière (enfumoir), cheminées et volcans.
