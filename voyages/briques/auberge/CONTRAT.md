# L'Auberge des témoins incompatibles : contrat

Une page, une seule globale `AU`, des scripts classiques `au-*.js`. Ce fichier tranche sur les briefs.
Besoin non couvert : ajoute une méthode sans changer le sens d'une existante, et dis-le dans ton compte rendu.

## 1. Fichiers, chargement, images
- `au-noyau.js` d'abord : il crée `AU`, `AU.noyau`, `AU.bancs`, `AU.illusions`, `AU.images`, `AU.seul`.
- Au chargement, un fichier ne dépend que de `au-noyau.js` (et du socle). Le reste s'emploie dans une fonction (au `creer`).
- Chaque fichier : `(function (AU) { 'use strict'; … })(window.AU);`. Les noms de fichiers du moteur 3D commencent par `au-3d` ; son espace de noms est `AU.m3`.
- Images : WebP dans `images/`, puis `node construire.mjs --images` qui écrit `au-images.js` (`AU.images['nom'] = 'data:…'`, nom = fichier sans extension).
  On les lit par `await AU.noyau.image('nom')` (ou `null` si absente). Jamais `img.src='images/…'` : en `file://`, WebGL refuse la texture.
- Page d'un banc seul `banc-<id>.html` :
```html
<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="auberge.css">
<body>
<script src="../socle/garde-gl.js"></script><script src="../socle/veille.js"></script>
<script src="au-noyau.js"></script><script src="au-images.js"></script><!-- puis tes au-*.js -->
<script>AU.seul('voyageurs');</script>
```
`AU.seul(id)` : hôte plein écran, boucle, `ctx` complet, petite barre (vues, actions, Révéler, Recommencer, Réglages, Départs). Pose `window.__au = { instance, ctx }`.
L'assembleur (`construire.mjs`) prend tous les `au-*.js` et les briques `../…js` des pages de banc : rien à lui déclarer.

## 2. Bancs
Ids : `vestibule`, `voyageurs`, `photographe`, `escalier`, `masque`, `miroir` (agent A) ; `galerie`, `oubli`, `silhouettes`, `atelier` (agent C).
```js
AU.bancs[id] = { id, nom, phrase, creer(hote, ctx) → instance }
```
`hote` : `<div>` plein écran positionné. Le banc y met son canvas (classe `au-toile`) et gère ses gestes (pointer events, multitouch, `pointercancel`).
Il n'ajoute ni bouton ni panneau : la coquille les fait d'après le contrat. Des étiquettes (cotes, noms) sans clic sont permises.
Il doit être beau dès la sortie de `creer`, sans réglage.

```js
instance.taille(l, h, dpr)        // px CSS ; avant la première image et à chaque rotation
instance.image(t, dt)             // secondes ; boucle UNIQUE de la coquille (jamais de rAF à soi). Ne redessiner que si quelque chose change
instance.regler(cle, v)  instance.reglages()   // [{cle, nom, type:'curseur'|'choix'|'bascule', min, max, pas, valeur, unite, options:[{id,nom}], groupe}]
instance.prereglages() → [{id, nom, phrase, vignette?}]     instance.appliquer(id)
instance.etat() → JSON            instance.restaurer(e)     // état partiel accepté
instance.actif(oui)               // sommeil : plus aucun calcul
instance.photo(largeur) → Promise<canvas>
instance.detruire()
// facultatifs, mais c'est par eux que l'interface vit :
instance.vues?() → [{id, nom, actif}]        instance.vue?(id)      // ex. oeilleton (première), cote, dessus, libre
instance.actions?() → [{id, nom, actif?, icone?}]   instance.agir?(id)   // 4 au plus, ex. « Échanger », « Étalons »
instance.reveler?(oui)  instance.revele?() → bool    // bouton commun « Révéler »
instance.recommencer?()
instance.legende?() → { titre, texte } | null        // courte explication ; null tant que rien n'est découvert
instance.doux?(oui)               // « sans mouvement » : rien ne bouge sans le doigt
```
Vues et actions changées par un geste sur le monde : `ctx.emettre('reglages')`.
La coquille pose les vues et les actions dans une rangée au-dessus de la barre (Révéler, Départs, réglages). Deux drapeaux d'action :
`tiroir:true` (instrument, rangé sous le bouton « Instruments » ; les flèches `avant` / `apres` encadrent alors la barre) et `vif:true` (bouton mis en avant).
« Sans mouvement » est la bascule unique de l'écrin : `ctx.reduit` la suit, `doux(oui)` est appelé.
Modèle 3D unique pour toutes les vues ; la révélation se fait par un geste.

## 3. `ctx`
```js
ctx.qualite    // { niveau:'eco'|'normal'|'beau', echelle: 0.5..1, ecouter(fn) → retirer }
ctx.son        // { jouer(genre, { force: 0..1, pan: -1..1, hauteur: 0..1 }) } ; genres : touche, porte, bois, mecanisme, papier, pas, revele
ctx.reduit     // « sans mouvement » demandé (lecture seule, peut changer : voir doux)
ctx.noyau      // AU.noyau
ctx.marges()   // { haut, bas, gauche, droite } px CSS couverts par l'interface ; le décor remplit tout, l'essentiel se cadre entre
ctx.aller(bancId, etat?)        // porte du vestibule, raccourci entre bancs
ctx.emettre(type, detail)       // 'reglages' (réglages, vues, actions ou légende changés), 'action', 'decouvert' (la personne a vu le tour)
ctx.annonce({ texte, lancer(), arreter() }) → { fin() }   // effet de mouvement ou rémanent : une ligne, « Lancer », puis « Arrêter » toujours visible
ctx.toast(message)   ctx.feuille(titre, noeudDOM) → corps   ctx.fermerFeuille()
```

## 4. Prudence (choix du commanditaire, prime)
Effets de mouvement fort et images rémanentes à la demande, annoncés (`ctx.annonce`), arrêt d'un toucher. Jamais de flash. `ctx.reduit` : rien ne bouge seul.
Une image fixe est vraiment fixe. Des égalités annoncées sont vraies au pixel. Aucun score imposé, aucun chronomètre.

## 5. `AU.noyau` (fourni)
```js
coder(ta) → {t,n,b64}   decoder(o) → TypedArray   alea(graine) → () => 0..1   el(tag, cls, html, attrs)   esc(s)
image(nom) → Promise<HTMLImageElement|null>
toile(hote, {budget, dprMax}) → { canvas, tailler(l, h, dpr, echelle) → { w, h, k } }
derive(cote) → canvas cote×cote : la « dérive périphérique » (rosaces noir, bleu nuit, blanc, or), à poser sans l'étirer
              (pour le tableau du vestibule : l'éclairer doux et uniforme, sinon l'effet meurt)
```

## 6. Galerie (interne à C)
`AU.illusions[id] = { id, nom, famille, phrase, fond, params, dessiner(c, L, H, p, r, t), mesurer?, … }` : voir en tête de `au-galerie.js`.
