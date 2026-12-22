# Les Îles de la casserole : contrat

Une page, une seule globale `IL`, scripts classiques `il-*.js`, WebGL 2. En cas de désaccord avec un brief, ce fichier tranche.
Besoin non couvert : ajoute une méthode ou un champ (dans `champ.plus`), ne change pas le sens de l'existant, et dis-le dans ton compte rendu.

## 1. Fichiers et chargement
- `il-noyau.js` d'abord : il crée `IL`, `IL.noyau`, `IL.bancs`, `IL.partage`, `IL.seul`. **Au chargement, un fichier ne dépend que de lui** (et du socle) ; le reste s'emploie dans les fonctions.
- Chaque fichier : `(function (IL) { 'use strict'; … })(window.IL);`
- Propriétaires : A `il-terrain.js il-lave.js il-rendu*.js il-ile.js il-temps.js` ; B `il-convection*.js il-casserole.js il-benard.js il-terre.js il-orgues.js` ; C le reste. Chacun sa page `banc-<id>.html` :
```html
<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="iles.css">
<body>
<script src="../socle/garde-gl.js"></script><script src="../socle/veille.js"></script>
<script src="il-noyau.js"></script><!-- puis tes il-*.js -->
<script>IL.seul('ile');</script>
```
`IL.seul(id)` pose `window.__il = { instance, ctx }` pour les essais. L'assembleur lit les `<script src>` de ces pages (ordre gardé) : rien à déclarer ailleurs.
- Images : `iles/images/*.webp`, référencées `images/x.webp` en chaîne littérale dans le code (l'assembleur les embarque en remplaçant la chaîne).

## 2. Unités, repère, temps
- **Mètres** partout dans le monde. Repère 3D : x vers l'est, **y vers le haut**, z vers le sud. Niveau de la mer : `champ.mer` (0 par défaut).
- Deux horloges : la **lave** en secondes simulées ; le **paysage** en années (`champ.an`). Une accélération est toujours annoncée.
- **Heure du jour** `heure` 0..24 (éclairage seul) : 0 nuit noire, 6 aube, 13 plein jour, 18.5 couchant, 21 nuit. L'ouverture est de nuit.
- Aucun `Math.random` dans les simulations : `IL.noyau.alea(graine)`, `IL.noyau.bruit(graine)`.

## 3. Champ de terrain commun (`IL.noyau.champ`)
```js
c = IL.noyau.champ({ l, h, cote, fond, mer, an })   // l colonnes (est), h lignes (sud), cote = m par cellule, centré sur (0,0)
c.x0 c.z0                  // monde du centre de la cellule (0,0) ; cellule (i,j) en (x0+i*cote, z0+j*cote) ; k = j*l+i
// Float32Array(l*h) :
c.fond     // altitude du plancher avant tout volcan (m, négative)
c.roche    // épaisseur de lave solidifiée (m)        c.sable  // sédiments meubles (m)
c.recif    // calcaire corallien (m)                  c.lave   // lave encore mobile (m)
c.chaleur  // température de la surface (°C) : lave 1150 → croûte → ambiante
c.ne       // année de naissance de la roche de surface (âge = c.an − c.ne ; sans objet si roche = 0)
c.foret    // couverture végétale 0..1
altitude = fond + roche + sable + recif + lave      // IL.noyau.altitude(c,k), .altitudes(c), .lireChamp(c, tab, x, z)
c.version  // entier : qui modifie le champ l'incrémente ; le rendu recharge ses textures quand il change
c.plus     // champs libres (A, C)
IL.noyau.champEtat(c) → JSON ; IL.noyau.champDe(e) → champ
```
Tailles de repère : île 256×256 à 24–40 m (domaine 6 à 10 km) ; archipel jusqu'à 512×320 à 1000 m (`IL.plaque`, fichier de C).

## 4. Caméra et rendu 3D (A)
Caméra : `cam = { cible:[x,y,z], dist, azimut, elev, fov, decale }` ; `IL.noyau.camera(cam, aspect)` donne `{ oeil, droite, haut, avant, vue, proj, vp, tan, pres, loin }` (azimut 0 = au sud, regard vers le nord). `IL.noyau.orbite(hote, cam, o)` gère les gestes communs (un doigt tourne, deux pincent, `tap`).
Le rendu de A sert aussi à l'archipel de C. Interface attendue :
```js
const r = IL.rendu.creer(gl, { qualite /* ctx.qualite */, archipel: false });
r.taille(w, h)                       // pixels du canvas
r.dessiner({ champ, cam, heure, t, dt,
             exag,                   // exagération verticale du relief (1 pour l'île ; 6 à 12 pour l'archipel), annoncée
             vent: [vx, vz],         // facultatif
             source: {x, z, debit},  // facultatif : bouche active (lueur, panache) ; debit 0..1
             coupe: null,            // facultatif : { normale:[x,z], d } plan de coupe
             fixe: false })          // vrai : caméra et champ immobiles, les couches gardées peuvent servir
r.detruire()
```
Le rendu ne modifie jamais le champ. En attendant, C dessine un relief provisoire et la carte.
`IL.terrain` (A) : fabrique d'îles. C attend au minimum `IL.terrain.neuve(graine) → champ` et, si possible, `IL.terrain.vieillir(champ, annees)` ; facultatifs pour les autres.

**Défaut connu, à corriger par A (il-rendu*.js)** : au tout premier `dessiner()`, le ciel cuit d'un coup (`ciel.tout()` quand
`!ciel.astres`) sort **noir** au-dessus de l'horizon (vu depuis l'archipel en relief, page autonome, portrait, heure 9,6).
Il redevient juste dès que le ciel est recuit (autre heure, ou `rendu.oublier()`). Contournement chez C : `rendu.oublier()`
à la 3e image (il-archipel3d.js), à retirer une fois corrigé. Cause non établie.

## 5. Banc (contrat de COMMUN, précisé)
```js
IL.bancs[id] = { id, nom, phrase, creer(hote, ctx) → instance }   // ids : ile, temps, archipel, terre, casserole, benard, orgues
instance.taille(l, h, dpr)   image(t, dt)            // boucle UNIQUE de la coquille ; jamais de rAF à soi
instance.pause(oui)  enPause()                       // facultatif : sans eux, pas de bouton Pause
instance.regler(cle, v)  reglages()  prereglages()  appliquer(id)  etat()  restaurer(e)
instance.actif(oui)  photo(largeur) → Promise<canvas>  detruire()
instance.outils?() → [{ id, nom, icone:'<svg…>', actif }]  outil?(id)
instance.legende?() → 'texte court'                  // facultatif : une ligne d'état montrée en haut (âge, échelle, accélération)
instance.survol?(k, noms)                            // archipel seul : mise en scène du spectacle (null pour rendre la main)
// le spectacle (il-spectacle.js) ne conduit les autres bancs que par appliquer(id) et regler(cle, v)
```
- **Ouverture** : à la sortie de `creer`, chaque banc montre déjà une belle scène vivante, sans réglage. Banc `ile` : de nuit, la lave qui entre dans la mer, une île qui naît (aucun texte, interface presque absente).
- Le banc met son canvas dans `hote` (`IL.noyau.toile(hote)` → `{ canvas, tailler(l,h,dpr,echelle) → {w,h,k} }`), gère ses gestes, n'ajoute ni bouton ni panneau.
- **Réglages** : `[{ cle, nom, type:'curseur'|'choix'|'bascule', min, max, pas, valeur, unite, options:[{id,nom}], groupe }]` ; `groupe` `'principal'` (3 au plus, visibles tout de suite dans le tiroir), `'temps'`, `'vue'`, `'avance'`.
- **Perte de contexte** : `SOCLE.gardeGL` sur le canvas du banc.
- Heure, mer : réglages `heure`, `mer` par convention.

## 6. `ctx`
```js
ctx.qualite { niveau:'eco'|'normal'|'beau', echelle, ecouter(fn) → retirer }
ctx.son.jouer(genre, { force, pan, hauteur })        // 'lave', 'vapeur', 'eau', 'goutte', 'roche', 'oiseau', 'mer'
ctx.son.ambiance?(genre, force)                      // nappe continue 0..1 : 'mer', 'lave', 'vapeur', 'oiseaux', 'feu', 'vent'
ctx.reduit   ctx.noyau   ctx.marges() → { haut, bas }
ctx.emettre(type, d)   // 'action' | 'geste' | 'neuf' | 'reglages'
ctx.toast(t)   ctx.feuille(titre, noeud) → corps   ctx.fermerFeuille()
ctx.repos()            // vrai quand l'interface est endormie : ne peins alors ni étiquette ni commande, l'image seule
ctx.partage            // mémoire entre bancs, ex. ctx.partage.ile = champ laissé par `ile`, repris par `temps`
ctx.aller(id)          // change de banc (terre → archipel…)
```
`ctx.son.ambiance` peut manquer (bouchon) : écrire `ctx.son.ambiance && ctx.son.ambiance(...)`.

## 7. Goûts du commanditaire (priment)
Réaliste et grandiose ; lumière chaude, océan, roche, brume. Vieilles îles : végétation et oiseaux de mer, lagons. **Aucun humain ni trace humaine. Aucun jeu.**
Honnêteté : des modèles séparés annoncés comme tels ; le manteau est solide et flue lentement.
