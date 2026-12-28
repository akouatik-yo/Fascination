# Fumée — bouffées éclairées (WebGL 2)

> Ménage du 28/12/2026 : les bancs, preuves et démonstrations assemblées cités ci-dessous ont été retirés ; `git show 68304dd:voyages/briques/fumee/<fichier>` les rend.

D'après la fumée d'Artifice : chaque bouffée est un disque de bruit dont le relief reçoit la lumière de quatre sources (flammes, éclats). Monte (flottabilité), grossit, pâlit, dérive au vent ; tampon d'instances unique ; canvas transparent.
```js
const F = FUMEE.creer(canvas, { max: 600 });
F.bouffee(x, y, r, { vx, vy: -26, vie: 7, opacite: .55, couleur: FUMEE.TEINTES.grise, croissance: 3.2 });   // pixels CSS, y vers le bas
F.lumiere(0, { x, y, couleur: '#ffb060', force: 2, rayon: 220 });  F.ambiance('#1a2030');
F.maj(dt, { vent: 10, flottabilite: 14, turbulence: 10 });  F.dessiner(t);
```
`FUMEE.TEINTES` : blanche, grise, noire, brune, soufre. Branchement sur `flamme` : `F.lumiere(0, { couleur: couleurHex(flamme.lumiere(f)), … })` : la fumée prend la couleur de la flamme (démonstration `fumee-demo.html`, flamme au cuivre).

**Adopteront** : Artifice (pour supprimer son exemplaire), Feu, Laboratoire (réactions), Nimbus, Refuge, Fourmilière (enfumoir), cheminées et volcans.

## Version fidèle (passe de fidélité) — à utiliser en priorité
`fumee-fidele.js` : la fumée d'Artifice elle-même — nuanceurs `VS_FUM`/`FS_FUM` (`src/artifice-glsl.js`, copie exacte), texture de bruit (`src/artifice-bruit.js`, extraite sans changement d'`artifice-moteur.js`), dynamique des bouffées et éclairage (atténuation, Henyey-Greenstein, compression, fumigènes) repris d'`artifice-sim.js`. Monde en mètres, caméra à (0, camH, 0). `FUMEE_F.creer(canvas, { f, cx, y0, camH })`, `F.bouffee(x, y, z, r, vie, alpha, vx, vy, vz, chaud, teinte, lueur)`, `F.lumieres([...])`, `F.maj(dt)`, `F.dessiner(t)`. Démonstration : `fumee-fidele-demo.html`. `fumee.js` (version à une source, plus simple) reste pour les scènes 2D.
