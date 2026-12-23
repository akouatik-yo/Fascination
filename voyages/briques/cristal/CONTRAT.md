# Le Cristal : contrat

Une page, une seule globale `CR`, des scripts classiques `cr-*.js`, WebGL 2. Préfixe CSS `cr-`. Titre : « Le Cristal ».
Ce fichier tranche sur les briefs. Besoin non couvert : ajoute une méthode sans changer le sens d'une existante, et dis-le
dans ton compte rendu.

## 1. Fichiers et chargement
- `cr-noyau.js` d'abord : il crée `CR`, `CR.noyau`, `CR.bancs`, `CR.images`, `CR.seul`.
- Au chargement, un fichier ne dépend que de `cr-noyau.js` (et du socle). Tout autre fichier s'emploie DANS une fonction.
- Chaque fichier : `(function (CR) { 'use strict'; … })(window.CR);`
- Noms globaux réservés (rien d'autre sur `CR`, et rien sur `window`) :
  A `CR.flocon*` · B `CR.vitre*` · F `CR.cuve*`, `CR.poche*` · D `CR.pierre*`, `CR.quartz*` · E `CR.jardin*`, `CR.bismuth*`
  · G `CR.lanterne*`, `CR.seance*` · C `CR.noyau`, `CR.rebord*`, `CR.plaques`, `CR.son`, `CR.fiches`, `CR.spectacle`,
  `CR.demarrer`, `CR.seul`, `CR.images`, `CR.bancs`.
- Classes CSS et ids de tes éléments : `cr-<ta partie>-…` (ex. `cr-vitre-jumelles`). Tu peux ajouter ta feuille
  `cr-<partie>.css` (prise par l'assembleur) ; `cristal.css` est à C.
- L'assembleur (`construire.mjs`) prend seul tous les `cr-*.js` et `cr-*.css`, dans l'ordre : noyau, puis celui des
  `<script>` de tes `banc-*.html`, puis le reste. Rien à lui déclarer. Les briques `../x/y.js` citées dans un banc sont reprises.

## 2. Page d'un banc seul `banc-<id>.html`
```html
<!doctype html><html lang="fr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../socle/polices.css"><link rel="stylesheet" href="cristal.css">
<body>
<script src="../socle/garde-gl.js"></script><script src="../socle/veille.js"></script>
<script src="cr-noyau.js"></script><script src="cr-images.js"></script><!-- puis tes cr-*.js -->
<script>CR.seul('flocon');</script>
```
`CR.seul(id)` : hôte plein écran, boucle, `ctx` complet, petite barre (vues, actions, outils, Départs, Réglages, pause).
Pose `window.__cr = { instance, ctx, geler(oui), dessiner(dt) }`. `?gel` dans l'adresse : boucle arrêtée au départ.

## 3. Bancs
Ids : `rebord` (C), `flocon` (A, OUVERTURE), `vitre` (B), `cuve` (F, avec la chaufferette), `pierre` (D),
`jardin` (E, avec le bismuth), `lanterne` (G).
```js
CR.bancs[id] = { id, nom, phrase, creer(hote, ctx) → instance }
```
`hote` : `<div>` plein écran positionné. Le banc y met son canvas (classe `cr-toile`) et gère ses gestes (pointer events,
multitouch, `pointercancel` ; `touch-action:none` posé par `cr-toile`). Aucun bouton ni panneau permanent : la coquille les
fait d'après le contrat. Étiquettes sans clic permises (classe `cr-etiquette`, effacées au repos). Un INSTRUMENT dessiné au
doigt (coupe du ciel, thermomètre, sonde) est permis s'il s'ouvre et se ferme par une action, entre les marges, fermé au départ.
Textes de 12 px au moins, tutoiement.

À la sortie de `creer` (+ `taille`), le banc est DÉJÀ beau (préchauffé), sans réglage.
```js
instance.taille(l, h, dpr)       // px CSS ; avant la première image et à chaque rotation. Seul moment où redimensionner un canvas
                                 // (ou au DÉBUT d'image(), jamais après avoir dessiné)
instance.image(t, dt)            // s ; dt réel, plafonné à 0.5. Boucle UNIQUE de la coquille (jamais de rAF à soi).
                                 // dt n'est PAS une mesure de charge : pas fixes rattrapés, bornés par un budget de calcul
instance.actif(oui)              // sommeil : plus aucun calcul
instance.regler(cle, v)  instance.reglages()  // [{cle, nom, type:'curseur'|'choix'|'bascule', min, max, pas, valeur, unite, options:[{id,nom}], groupe}]
instance.prereglages() → [{id, nom, phrase, vignette?}]      instance.appliquer(id)
instance.etat() → JSON { v:1, banc:id, … }      instance.restaurer(e)     // état partiel accepté
instance.photo(largeur) → Promise<canvas>       // sans interface
instance.detruire()
// facultatifs : c'est par eux que l'interface vit
instance.actions?() → [{id, nom, actif?}]       instance.action?(id)       // 4 au plus, noms courts ; vues comprises
instance.outils?() → [{id, nom, icone:'<svg…>', actif}]   instance.outil?(id)   // premier = celui qui ne modifie rien
instance.legende?() → {titre, texte} | null     // une ou deux phrases sur ce qu'on voit
instance.pause?(oui)  instance.enPause?()  instance.recommencer?()
instance.ouvrirSur?(cible, donnees?)            // arrivée depuis le rebord ou un autre banc (voir 5)
instance.plaque?() → Plaque | null | Promise    // la pièce du moment (voir 6) : bouton commun « En plaque »
instance.doux?(oui)                             // « Mouvement doux » : rien ne bouge seul de façon marquée
instance.vivre?(t, secondesSansToucher)         // inutile : `image` suffit ; l'attente longue est ton affaire
```

## 4. `ctx`
```js
ctx.qualite   // { niveau:'eco'|'normal'|'beau', echelle: 0.5..1, ecouter(fn) → retirer }. Définition = dpr borné × echelle ;
              // niveau = richesse (échantillons, rebonds, taille des grilles). Juge automatique dans la coquille : n'en fais pas un.
ctx.son       // jouer(genre, {force:0..1, pan:-1..1, hauteur:0..1}) · continu(nom, niveau 0..1)  (0 = arrêt)
              // genres : touche, germe, tinte (cristal), verre, eau, clic (pastille), pierre (coup sourd), ouvre (géode),
              //          metal, bois, plaque (coulisse), papier. Continus : souffle, essuie, front, feu, vent, crepite.
              // Coupé au départ ; appeler sans précaution (sans effet). La vibration : ctx.vibrer(ms)
ctx.reduit    // mouvement doux demandé
ctx.noyau     // CR.noyau
ctx.marges()  // {haut, bas} px CSS couverts par l'interface : le monde remplit tout, l'essentiel se cadre entre les deux
ctx.aller(bancId, cible?, donnees?)     // change de banc (ex. ctx.aller('lanterne','plaque', p))
ctx.emettre(type)   // 'reglages' (réglages, actions, outils ou légende changés), 'action' (la personne a modifié), 'neuf'
ctx.toast(message)   ctx.feuille(titre, noeudDOM) → corps   ctx.fermerFeuille()
ctx.plaques   // CR.plaques (absent d'une page de banc si tu ne charges pas cr-plaques.js : teste)
```

## 5. Cibles du rebord (objet touché → banc, `ouvrirSur(cible)`)
| objet posé | banc | cible |
|---|---|---|
| coffret de velours, loupe | flocon | `flocon` |
| la fenêtre | vitre | `fenetre` |
| bac de verre | cuve | `cuve` |
| chaufferette | cuve | `chaufferette` |
| demi-géode | pierre | `geode` |
| caillou gris | pierre | `fluorite` |
| cailloux ronds | pierre | `caillou` |
| trois verres au fil | jardin | `jardin` |
| creuset d'acier | jardin | `bismuth` |
| lanterne magique | lanterne | `lanterne` |
| boîte de plaques | (cabinet des plaques) | |
| carnet de cuir | (atlas) | |

## 6. La plaque (échange entre bancs)
```js
{ v:1, id?, type:'flocon'|'givre'|'quartz'|'cuve'|'sel'|'bismuth'|…, nom, date: ms, graine,
  carte:{ l, h, donnees }, journal?, etat? }
```
`donnees` : base64 de `l*h*3` octets, lignes de HAUT en bas, pixels entrelacés R, G, B. R = épaisseur 0..255 (0 = rien),
G = orientation du grain (0..255 ↔ 0..180°), B = âge de naissance (0 = germe, 255 = dernier). Carrée conseillée, 512 au plus.
Issue de la SIMULATION, jamais une photo d'écran. `etat` : de quoi rouvrir (`instance.restaurer`).
Fournis par le noyau (utilisables sans cr-plaques.js) :
```js
CR.noyau.plaqueCreer({type, nom, graine, l, h, epaisseur /*Float32|Uint8, 0..1 ou 0..255*/, orientation?, age?, journal?, etat?}) → Plaque
CR.noyau.plaqueLire(p) → { l, h, rvb: Uint8Array(l*h*3) }
```
Cabinet (`cr-plaques.js`) : `CR.plaques.ajouter(p) → id` · `liste() → [p]` · `lire(id)` · `retirer(id)` · `renommer(id, nom)`
· `vignette(p, cote) → canvas` (silhouette exacte) · `ecouter(fn) → retirer`. G : lis `CR.plaques.liste()` (vide possible).

## 7. Vue réduite de la vitre (B la fournit, le rebord l'emploie)
```js
CR.vitreVignette(l, h) → { canvas, image(t, dt) → bool /* a changé */, taille(l, h), detruire() }
```
Dans `cr-vitre.js` (ou un fichier à toi). `canvas` opaque de l × h PIXELS (≈ 768 × 356 : la fenêtre fait 2,16 fois plus large que haute) : ce qu'on voit à travers TOUTE la
fenêtre (paysage d'aube + givre vivant), sans boiserie ni croisillons (le rebord les pose par-dessus). Préchauffée (givre
déjà là à la sortie), ≤ 4 ms par appel ; le rebord l'appelle environ 8 fois par seconde. Si elle manque ou lève une
exception, le rebord peint la sienne.

## 8. Images
WebP dans `images/`, préfixées par ta partie : `rebord-*` (C), `vitre-*` (B : forêt, animaux), `flocon-*` (A : velours),
`pierre-*` (D : roche, agate, voiles), `jardin-*` (E), `lanterne-*` (G : mur de planches). Puis
`node voyages/briques/cristal/construire.mjs --images` écrit `cr-images.js` (`CR.images['vitre-foret'] = 'data:…'`).
On les lit par `await CR.noyau.image('vitre-foret')` → `HTMLImageElement` ou `null` (prévoir le repli).
Jamais `img.src = 'images/…'` (en `file://`, WebGL refuse la texture). Ne commande pas de fichier à la main dans cr-images.js.

## 9. `CR.noyau` (fourni)
`coder(ta)` / `decoder(o)` · `alea(graine)` (mulberry32) · `el(tag, cls, html, attrs)` · `esc` · `nombre(v, pas)` · `image(nom)`
· `toile(hote, {budget, dprMax}) → { canvas, tailler(l, h, dpr, echelle) → {w, h, k} }` · `gl(canvas, attrs) → gl|null`
(WebGL 2 + extensions de flottants ; `gl.flottant` = 'float'|'half'|null) · `programme(gl, vs, fs) → prog` (journal si refus)
· `panneau(instance)` · `departs(instance, choisi)` · `lumiere(hote) → {moyenne, ecart, max}` (juste après un dessin).
Perte de contexte : `SOCLE.gardeGL(canvas, {perdu, restaure})`.

## 10. Lieux et goûts
CHOIX.md prime. Aucune commune, aucun site, aucune sous-région : au plus « le Périgord ». L'assembleur refuse le reste.
Encre `#e9eef7`, accent `#ffc58a` (poêle), nuit `#070b18`, aube froide `#8fb4e0`.
