# La Lettre dans le sirop : contrat

Une page, une seule globale `SI`, des scripts classiques `si-*.js`, WebGL 2. En cas de désaccord entre ce fichier et un brief, ce fichier tranche.
Un besoin non couvert : ajoute une méthode, ne change pas le sens d'une méthode existante, et dis-le dans ton compte rendu.

## 1. Fichiers et chargement
- `si-noyau.js` est chargé en premier : il crée `SI`, `SI.noyau`, `SI.bancs`, `SI.seul`. Il porte aussi les encres et les lumières (données).
- Au chargement, un fichier ne dépend que de `si-noyau.js` (et des briques `../…`). Tout usage d'un autre fichier se fait dans une fonction (au `creer`).
  L'assembleur prend tous les `si-*.js` sans qu'on les déclare (ordre : ta page `banc-<id>.html`), ainsi que les briques `../…js` que cette page charge.
- Chaque fichier : `(function (SI) { 'use strict'; … })(window.SI);`
- Page d'un banc seul :
```html
<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="sirop.css">
<body>
<script src="../socle/garde-gl.js"></script><script src="../socle/veille.js"></script><script src="../gl/gl.js"></script>
<script src="si-noyau.js"></script><script src="si-encres.js"></script><!-- puis tes si-*.js -->
<script>SI.seul('lettre');</script>
```
`SI.seul(id)` crée l'hôte plein écran, la boucle, un `ctx` complet et une petite barre (pause, départs, réglages, lumière, outils). `window.__si = { instance, ctx }` pour les essais.

## 2. Les encres : UNE représentation pour tous
Cinq encres, dans cet ordre (`SI.noyau.ENCRES`) : **0 fluo** (fluorescéine), **1 rhodamine**, **2 sépia**, **3 bleu** (de méthylène), **4 permanganate**.
On transporte des **concentrations** (quantités de matière), jamais des couleurs. L'absorbance s'en déduit au rendu (Beer-Lambert : elle s'additionne).

Deux textures RGBA (16F conseillé ; 8 bits accepté, alors `valeur = texel × echelle`) :
| texture | r | g | b | a |
|---|---|---|---|---|
| `c0` | fluo | rhodamine | sépia | bleu |
| `c1` | permanganate | densité transportée (excès, peut être négatif en 16F ; indépendante de la couleur) | libre pour le banc | libre |

- Unité : concentration **1 = encre franche** (bien colorée, encore transparente) ; 2 à 3 = cœur sombre.
- Textures passées à `si-encres` : convention GL, `uv (0,0)` = **coin bas gauche** de la cuve à l'écran.
- Tableaux côté JS (`champ`, états) et positions 0..1 (`jouer`) : origine **en haut à gauche**, ligne par ligne.

## 3. Rendu commun : `SI.encres` (fichier `si-encres.js`, agent A)
```js
SI.encres.GLSL                 // morceau GLSL ES 3.0 à insérer dans son propre nuanceur si besoin
SI.encres.rendu(gl) → r
r.dessiner({ c0, c1,           // WebGLTexture (ou cible VGL)
             echelle = 1,
             cible = null,     // framebuffer ; vue = [x, y, l, h] px du framebuffer
             vue, uv = [0,0,1,1],          // portion des textures montrée (loupe)
             lumiere,          // 'blanc' | 'noir' | 'atelier'
             regard,           // 'encre' | 'nacre' | 'vorticite'
             vit = null,       // texture (u,v) pour 'nacre' (orientation des paillettes), facultative
             vort = null,      // texture r = vorticité signée pour 'vorticite' ; vortEchelle = valeur de saturation
             masque = null,    // texture r > 0.5 : solide ou hors cuve
             t })
r.detruire()
```
Tant que `si-encres.js` n'existe pas, B écrit une version provisoire **avec cette signature** dans son propre fichier, et ne la garde que si `SI.encres` est absent.

**Regards** (réglage `regard`, groupe `matiere`) : `encre` (défaut), `nacre`, `vorticite` (palette : bleu = sens horaire, orange = sens inverse, neutre = 0).
**Lumières** (globales, `SI.noyau.LUMIERES`) : `blanc` (**défaut**, table de photographe, encres en transparence), `noir` (fluorescence sous lumière noire), `atelier` (fenêtre d'atelier). La coquille les impose par `instance.regler('lumiere', id)` ; chaque banc l'accepte à tout moment (avant la première image comprise) et la met dans `etat()`. Le banc ne montre pas ce réglage dans `reglages()` (la coquille a son bouton).

## 4. Bancs
`SI.bancs[id] = { id, nom, phrase, creer(hote, ctx) → instance }`
Ids : `lettre`, `deux-lettres` (A) ; `sillage`, `rivieres`, `champignons`, `aquarium` (B) ; `presse` (C).
`hote` : `<div>` plein écran positionné. Le banc y met son canvas (classe `si-toile`) et gère ses gestes (pointer events, multitouch, `pointercancel`, `touch-action:none`).
Aucun bouton ni panneau de commande sur l'hôte : la coquille les fait d'après le contrat. **Exception** : un objet qui EST l'expérience (la manivelle, le compte-tours, les graduations) est dessiné par le banc.

```js
instance.taille(l, h, dpr)       // px CSS ; avant la première image et à chaque rotation
instance.image(t, dt)            // secondes ; boucle UNIQUE de la coquille. Avance (pas fixe) puis dessine
instance.pause(oui)  instance.enPause()      // « arrêter le mouvement sans perdre ma composition »
instance.regler(cle, v)  instance.reglages() // [{cle,nom,type:'curseur'|'choix'|'bascule',min,max,pas,valeur,unite,options:[{id,nom}],groupe}]
                                 // groupes : 'matiere' (regard…), 'outil' (encre, taille de goutte), 'loi' (viscosité, vitesse…), 'avance'
instance.prereglages() → [{id, nom, phrase, vignette?}]     instance.appliquer(id)
instance.outils?() → [{id, nom, icone:'<svg viewBox="0 0 24 24">…', actif}]   instance.outil?(id)   // le premier = main (regarder, tourner)
instance.annuler?()              // dernier geste
instance.remettre?()             // départ du préréglage courant
instance.etat() → objet JSON     // voir 5
instance.restaurer(e)            // accepte un état ; restaurer(etat()) redonne la même image puis la même suite
instance.champ(o?) → Champ       // voir 6 (la presse, le livre, les comparaisons)
instance.jouer?(a)               // pilotage par le spectacle, voir 7
instance.titre?() → 'Allée de tourbillons, derrière un galet'     // légende d'une planche
instance.actif(oui)              // sommeil : plus aucun calcul
instance.vivre?(dt)              // avancer la simulation SANS dessiner (la presse fait écrire la cuve cachée ; sinon elle appelle image)
instance.photo(largeur) → Promise<canvas>     // HD sans interface
instance.detruire()
```
**Ouverture** : à la sortie de `creer`, sans aucun appel, le banc est déjà beau et vivant. `lettre` : **une calligraphie d'encre dans le sirop, la manivelle tourne seule**, le dessin se défait puis revient ; au premier toucher la manivelle est à la personne. Aucun jeu (ni score, ni énigme).

## 5. États
`{ v: 1, banc: id, … }`, sérialisable JSON, **≤ 700 Ko** (le livre en garde des dizaines). Tableaux :
`SI.noyau.coder(ta) → {t,n,b64}` · `decoder(o) → ta` · `quantifier(float32, max) → {t:'u8',n,b64,max}` · `dequantifier(o) → Float32Array` (0..max ; `quantifier(x, [min,max])` pour du signé).
Un état assez compact pour rouvrir : grille de calcul réduite acceptée si l'écart ne se voit pas ; l'écrire dans NOTES. Aucun `Math.random` dans la simulation : `SI.noyau.alea(graine)`.

## 6. `champ` : ce que la presse et le livre lisent
```js
instance.champ({ largeur = 512 } = {}) → {
  l, h,                       // grille rectangulaire couvrant la cuve (l = largeur demandée, ou moins)
  c: Float32Array(l*h*5),     // concentrations [fluo, rhod, sépia, bleu, permanganate] par case, origine haut gauche
  vit: Float32Array(l*h*2) | null,    // cases de CE champ par seconde simulée (u à droite, v vers le bas)
  vort: Float32Array(l*h) | null,     // vorticité signée, 1/s ; positif = sens inverse des aiguilles d'une montre à l'écran
  solide: Uint8Array(l*h) | null,     // 1 : obstacle, paroi ou hors cuve
  forme: 'rect' | 'couronne',         // couronne : r1 = rayon intérieur / extérieur
  r1?, temps: secondes simulées
}
```
Synchrone, sans modifier l'état ni l'image. Appelé parfois à chaque image en petit (`largeur: 160`, traceurs) : qu'il reste rapide.

## 7. `jouer(a)` (spectacle « Le grand spectacle des encres »)
`{type:'tourner', tours, duree}` (lettre : tourne de `tours`, signés, en `duree` s) · `{type:'goutte', x, y, encre:0..4, taille:0..1, densite}` · `{type:'filet', x, y, encre, debit}` (`debit:0` arrête) · `{type:'remuer', x, y, dx, dy}` · `{type:'perturber', x, y, force}`.
x, y en 0..1, origine haut gauche. Un type inconnu est ignoré. Une cuve où un type n'a pas de sens l'ignore.

## 8. `ctx`
```js
ctx.qualite     // { niveau:'eco'|'normal'|'beau', echelle:0.5..1, ecouter(fn) → retirer }
ctx.son         // jouer(genre, {force, pan, hauteur}) — genres : 'cran', 'goutte', 'retour', 'verre', 'feuille'
                // continu(genre, {force: 0..1, hauteur: 0..1}) — 'manivelle', 'courant' ; à appeler à chaque image (s'éteint seul)
ctx.reduit      // mouvement réduit demandé (la manivelle d'ouverture tourne alors lentement, rien ne clignote)
ctx.noyau       // SI.noyau
ctx.marges()    // { haut, bas } px CSS couverts par l'interface : remplir tout, cadrer l'essentiel entre les deux
ctx.emettre(type, detail)   // 'action' (l'état vient d'être modifié) · 'geste' (début) · 'reglages' (liste changée) · 'neuf' (autre départ)
                            // · 'retour' ({qualite:0..1}) : un motif est revenu, calculé sur la matière → note délicate
ctx.toast(msg)  ctx.feuille(titre, noeudDOM) → corps  ctx.fermerFeuille()
ctx.expliquer(texte, px, py)   // appui long : explication courte liée à ce qui est sous le doigt
```

## 9. Règles d'affichage
Budget de pixels : `SI.noyau.toile(hote)`. Perte de contexte : `SOCLE.gardeGL`. `actif(false)` puis `actif(true)` ne doit rien perdre. Lecture GPU (`champ`, `etat`) : jamais à chaque image en grande taille.

## 10. La coquille, la presse, le livre (agent C)
- `SI.demarrer()` : la page entière. Ouverture sur `lettre`. Un banc absent est remplacé par un bouchon.
- La coquille montre : lumière, pause, « annuler » (si `annuler` existe), les `outils()` (si plus d'un), « Plus » (départs, réglages, remise à zéro, aide). Les commandes d'un banc passent donc TOUTES par `reglages`, `prereglages`, `outils`.
- « Tirer une feuille » ouvre la presse sur le banc en cours : `presse.poser(source)` avec
  `source = { banc, titre(), champ(o), etat(), vivre(dt) }` (`vivre` fait avancer le banc d'origine : la coquille appelle son `image`).
  La presse ne demande donc rien de plus aux bancs que `champ`, `etat` et `titre`.
- `app.rouvrir(planche)` : `ouvrir(banc)` puis `restaurer(etat)` (toucher une volute de la feuille, ou le livre). `etat()` doit donc rouvrir
  la même cuve sur une instance neuve, même après rechargement de la page. Le livre (`SI.livre`, brique `coffre`, 36 planches au plus)
  garde l'état compressé (gzip).
- Son (`si-son.js`, muet au départ) : les bancs envoient des MESURES. `ctx.son.continu('manivelle'|'courant', {force, hauteur})` avec force =
  vitesse réelle ; `continu('sonde', {force: |vorticité| 0..1, hauteur: 0,5 + signe × valeur})` pour une sonde posée.

## 11. Spectacle et temps (assemblage)
- `lettre.piloter(phi, zoom)` : le spectacle tient la manivelle et la caméra ; `piloter(null)` les rend.
- `SI.spectacle` crée ses propres instances des bancs (celles de la personne dorment, intactes).
- La coquille donne `dt` = temps réel écoulé, au plus 0,5 s. La manivelle, le spectacle et la presse suivent l'horloge ; les cuves
  rattrapent par pas fixes, au plus trois par image (elles ralentissent, elles ne s'arrêtent pas).
- La durée d'un toucher se lit sur `e.timeStamp` ; un appui long attend que les évènements en retard soient passés.
