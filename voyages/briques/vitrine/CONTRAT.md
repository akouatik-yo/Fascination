# La vitrine : regarder une merveille de près (préfixe `vt-`, objet global `VT`)
**Demande** : quand on touche une merveille, une carte ou un tableau dans une pièce du manoir, l'objet vient à l'écran, sur fond noir ou sur le décor très flou dans ses couleurs. On le fait tourner, on zoome dessus. Son titre ou sa description est sur une jolie plaque, comme au musée.

## Fichiers
- `vitrine.js`, `vitrine.css` : la visionneuse. `VT.ouvrir(id, { depuis:{x,y}, fond:<canvas ou image> })`, `VT.fermer()`, `VT.ouverte()`, `VT.retour()` (retour d'Android : true si elle s'est fermée).
- `catalogue.json` : `{ "<id>": { genre:"volume"|"tableau"|"carte", titre, texte, matiere, fichier:"objets/<id>.glb"|"images/<id>.webp", anim:{ nom, duree, boucle:"boucle"|"aller-retour"|"une fois" }|null, face:<degrés>, son } }`. `titre` : deux à six mots ; `texte` : l'étiquette existante, mot pour mot ; `matiere` : une ligne de cartel de musée, drôle et courte (« Laiton, verre, mauvaise foi »).
- `touches/<piece>.json` : `[ { id:<unique>, objet:<id du catalogue>, centre:[x,y,z], rayon, de:[vues où il est VRAIMENT visible] } ]`, repère de l'application (celui de `lieux.json`, `touches`).
- `objets/<id>.glb` : mètres, face vers +Z, posé sur y = 0 ; animation glTF nommée `action`. `images/<id>.webp` : tableaux et cartes, 2048 points au plus long.

## Règles
Paysage seulement (1333×657 tablette, 844×390 téléphone). Lisible en `file://` et dans la WebView (XHR, pas fetch ; pas de module ES). Aucun texte lisible dans les objets ; rien de reconnaissable d'une œuvre existante ; pas d'émoji comme icône. Une merveille qui ouvre déjà une expérience (feu, rosace, microscope, module…) garde son geste.
