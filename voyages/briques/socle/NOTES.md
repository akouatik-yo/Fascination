# Socle commun de Voyages

Quatre petits scripts indépendants (chacun pose `window.SOCLE.…`, dans n'importe quel ordre) et deux polices libres. Aucune dépendance, aucune requête réseau.

```html
<link rel="stylesheet" href="../socle/polices.css">   <!-- autonome : polices-inline.css -->
<script src="../socle/garde-gl.js"></script>
<script src="../socle/veille.js"></script>
<script src="../socle/retour.js"></script>
<script src="../socle/exporter.js"></script>
```
Dans une page autonome : `import { cssInline, jsInline } from '../socle/fabriquer-inline.mjs'` depuis le `construire.mjs` du module (CSS et JS prêts à insérer ; `</script` déjà échappé). `node fabriquer-inline.mjs` écrit `polices-inline.css`.

## garde-gl.js — contexte WebGL
```js
const garde = SOCLE.gardeGL(canvas, {
  perdu()    { boucle.arreter(); },                 // le contexte vient d'être repris par Android
  restaure() { creerProgrammes(); creerTextures(); boucle.demarrer(); }   // recrée TOUT ce qui vit côté GPU
});
garde.forcerPerte(); garde.forcerRetour();           // pour tester (WEBGL_lose_context)
```
Message discret pendant la perte ; au bout de 4 s sans retour, bouton « Relancer ». Avec three.js : `canvas = renderer.domElement` ; au `restaure()`, three recrée seul ses ressources, il suffit de reprendre la boucle (et de remettre `needsUpdate` sur les textures/cibles que tu as créées toi-même).

## veille.js — écran, plein écran, interface qui s'efface
```js
SOCLE.veille.tout({ racine: document.body, boutonPlein: document.querySelector('#plein'), delai: 15,
                    garder: () => panneauOuvert, cbCache: () => son.suspendre(), cbVisible: () => son.reprendre() });
// CSS : body.repos .interface{opacity:0;pointer-events:none;transition:opacity .8s}
```
Aussi séparément : `SOCLE.veille.garder()/liberer()` (Wake Lock, repris au retour de la page), `SOCLE.plein.basculer()/actif()/bouton(btn)`, `SOCLE.effacer({cible, delai, classe, garder})`, `SOCLE.pause(cbCache, cbVisible)`, `SOCLE.boucle(fn)` (rAF suspendue onglet caché, dt plafonné). Dans l'application, l'écran est déjà gardé allumé par Android ; le Wake Lock sert dans le navigateur.

## retour.js — contrat du retour
`window.voyagesBack = () => bool` : la boutique l'appelle (retour d'Android, languette) avant de fermer le module. `true` = le module a fermé quelque chose (panneau, fiche, menu) ; `false` = la boutique ferme le module.
```js
SOCLE.retour.panneau(document.querySelector('#fiche'), { ouvert: () => fiche.classList.contains('on'), fermer: () => fermerFiche() });
SOCLE.retour.ajouter(() => { if (menu.ouvert) { menu.fermer(); return true; } return false; });
```
Un module qui définit lui-même `window.voyagesBack` (ou l'ancien `nimbusBack`, toujours accepté par la boutique) garde la main.

## exporter.js — photo, tableau, sauvegarde
```js
await SOCLE.exporter(canvas, 'ma-toile.png');                     // canvas, Blob, data: URL, texte, octets
await SOCLE.exporter(JSON.stringify(etat), 'sauvegarde.json');
await SOCLE.exporter(blob, 'film.webm', 'video/webm', { mode: 'partager' });
```
Retourne `'android' | 'partage' | 'telechargement' | false`. Dans l'application : pont `window.VoyagesAndroid.enregistrer/partager(base64, nom, type)` (voir `MainActivity.java`) ; les images vont dans Images/Voyages, le reste dans Téléchargements/Voyages, avec confirmation à l'écran. Navigateur : feuille de partage si elle accepte des fichiers, sinon `<a download>`.

## polices/
| Famille CSS | Police | Licence | Fichiers |
|---|---|---|---|
| `Voyages Serif` (`--v-serif`) | Gelasio 400, 400 italique, 700 (auteurs : The Gelasio Project Authors ; empattement métriquement proche de Georgia, ton d'Arachnofolies) | SIL OFL 1.1 | `polices/LICENCE-Gelasio-OFL.txt` |
| `Voyages Sans` (`--v-sans`) | Atkinson Hyperlegible 400, 700 (Braille Institute of America, Inc.) | SIL OFL 1.1 | `polices/LICENCE-Atkinson-OFL.txt` |

Sous-ensemble latin des distributions « Fontsource » (accents français, œ, « », tirets, points de suspension). ~97 Ko au total en woff2. Choix : serif pour les titres et textes de ton littéraire (Arachnofolies, Refuge, Nimbus…), sans pour les interfaces techniques (Laboratoire, Microcosmes, Mycélium…). Les licences sont copiées dans `app/www/licences/` par l'assembleur.
