# La murmuration — contrat
Globale unique : `MU`. Base : une page reçue, gardée et améliorée (jamais réécrite). Quatre lieux : le marais (ouverture), la plage, le verger de juin, le pré d'automne. Menus, textes et tutoriels : reportés, ne pas y travailler.
## Fichiers (un auteur par fichier)
| fichier | rôle | auteur |
|---|---|---|
| `mu-moteur.js` | script reçu, remis en forme, modifié aux endroits marqués `/* MU */` ; three r170 dedans | P1 |
| `mu-soie.js` | la nuée lointaine : grains de densité, accompagnateurs | P1 |
| `index.html`, `murmuration.css`, `construire.mjs` | page, styles, page autonome | P1 |
| `mu-etourneau.js` | l'étourneau en volume, posé ou au départ, instancié | P2 |
| `mu-verger.js` | le verger de juin | P2 |
| `mu-pre.js`, `mu-sons.js`, `mu-vol.js`, `mu-journee.js` | vague 2 | — |
## Interface du moteur
- `MU.T` : les classes de three nécessaires (Scene, PerspectiveCamera, Mesh, PlaneGeometry, BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, Texture, TextureLoader, DataTexture, Vector2/3, Matrix4, Color, constantes utiles). Une classe absente du paquet reçu : la signaler, ou s'en passer (géométries à la main).
- `MU.rendu` (WebGLRenderer), `MU.camera` (celle des nuées), `MU.nuee()` (état courant de la simulation : x y z u v w phase bank rest n…), `MU.temps`.
- `MU.lieux[nom] = { titre, entrer(), sortir(), pas(dt, t), rendre(rendu), doigt(type, x, y, id), film(secondes) }`. `type` : 'bas' | 'bouge' | 'haut'. `MU.aller(nom)` : 'marais', 'plage', 'verger', 'pre'. Tant qu'un lieu ajouté est ouvert, le moteur ne simule ni ne dessine sa nuée, et lui passe les doigts.
- `MU.dire(nom, d)` / `MU.ecouter(nom, f)` : événements (`envol {n, x}`, `chant {i, quoi}`, `pose`, `clap`, `cerise`), pour les sons et la journée.
- `MU.image(nom)` : promesse d'une image (`window.MU_DONNEES['images/…']` dans la page autonome, sinon le fichier).
- `MU.hasard(graine)` : hasard reproductible.
## Oiseaux
Étourneau : longueur 21 cm, envergure 40 cm, queue courte, ailes triangulaires. Juin : adultes noirs à reflets verts et pourpres, bec jaune ; jeunes bruns unis, bec sombre, nombreux. Automne : plumage fin ponctué, bec sombre. Jamais d'aile blanche.
## Budget (tablette, 1333 × 657 points × 1,5)
60 images par seconde visées, 40 au moins ; pas d'allocation par image ; JS sous 6 ms ; tout fonctionne aussi à 844 × 390.
