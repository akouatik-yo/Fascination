# Brique `domaine` — l'île et le manoir entiers, en volumes simples

Demande (01/01/2027, 21 h 15) : tout le lieu « de manière très basique en volumes simples », remplacé au fur et à mesure par les vraies pièces ; pour juger l'ensemble, éviter les erreurs d'architecture, ajuster la place de chaque module. **Simplifié à l'extrême** : on juge les places, les tailles, les trajets, les noms. Aucun décor, aucune texture, aucune image nouvelle.
Sources : `../../manoir/lieux.json` (lieux, modules), `plans.js` (tracés en mètres), `PLAN.md` ; scènes finies : `../manoir/CONTRAT.md`.

## 1. Repère
Celui de `plans.js` : mètres, origine au centre du sablier, **x est, y SUD**, h = hauteur absolue (0 = sol du hall). Dans three.js : (x, h, y). Azimut : depuis le nord, vers l'est. Un seul repère pour TOUTE l'île : les pièces se touchent pour de vrai.

## 2. Hauteurs (fixées, elles lèvent les conflits)
| niveau | sol | pourquoi |
|---|---|---|
| rez-de-chaussée | 0 | salon : charpente à 10,6 m ; bibliothèque : voûte à 20,4 m |
| premier étage | **12,6** | la troisième galerie du hall ; au-dessus du salon |
| combles, horloge, observatoire, terrasse | **21** | la cinquième galerie ; au-dessus de la bibliothèque |
| caves, porte aux sept clés | **−8** | |
| salle du cube | **−24**, plafond à −3 | balcon à −8, de plain-pied avec la porte |
| mer | **−30** côté ouest (falaises), 0 m d'eau au pied de la plage à l'est ; niveau de la mer à h = −30 : le terrain descend du manoir vers le lagon et la jetée | |
La voûte du hall (24,2 m) traverse les combles comme un tambour octogonal de 10,2 m de rayon ; les combles en font le tour.
Galeries du hall à 4,2 / 8,4 / 12,6 / 16,8 / 21. Aux galeries 1 et 2, deux portes étranges : à l'envers (est, 4,2 m) et triangulaire (sud-est, 8,4 m).

## 3. L'île (centres, en mètres)
Un arc net entre deux cercles : contour extérieur de centre (150 ; 10), rayon 235, creusé par le lagon, centre (250 ; 15), rayon 180 ; pointes vers (305 ; 186) et (322 ; −150).
manoir 0,0 · jardins en terrasses 40,105 · bois 0,−115 (creux à −26 au pied de la falaise nord ; la souche voisine la champignonnière) · dunes 165,−165 · marais 255,−180 (pointe nord) · lagon (ponton) 190,30 · jetée 270→346, 200 (pointe sud, vers l'est), phare 354,195.
Falaises à l'ouest et au nord du plateau ; l'entrée (porche, x 0, y 18) regarde le sud. Le reste du contour est bas (−27) : aux fenêtres du bas de la bibliothèque (nord) et du salon (sud), des parapets au bord des falaises ne laissent voir que la mer. Les vues hautes de la bibliothèque (coursive, galerie) voient l'île au loin. Coupole de l'observatoire sur un tambour, sommet vers 43 m.

## 4. Fichiers
| fichier | rôle | qui |
|---|---|---|
| `dm-volumes.js` | les volumes simples (`DM.Volumes`) | atelier |
| `dm-ile.js` | terrain, mer, dehors du manoir, six lieux de l'île | U |
| `dm-pieces.js` | les vingt-deux lieux du manoir | W |
| `dm-noyau.js`, `domaine.css` | caméra, vues, cercles, portes, modules, scènes finies | R |
| `dm-plan.js` | plan par étage, d'après `plans.js` | R |
| `dm-architecte.js` | déplacer un module, liste des déplacements | R |
| `dm-remarques.js` | le bouton orange dans la visite (brique `../remarques`) : où, quoi, image | C |
| `dm-accueil.js`, `../../boutique/bt-domaine.js` | menu de démarrage, hôte dans l'application | R |
| `voir.html` | visionneuse de travail | atelier |

## 5. Un lieu
```js
DM.lieu('salon', {
  sol: 0, ciel: false,            // ciel : vrai dehors
  voir: ['hall'],                 // lieux dessinés en même temps (à travers les ouvertures) ; 'ile' pour les fenêtres
  batir(V) { … },                 // volumes, en mètres absolus
  vues: [{ id: 'seuil', nom: 'À l’entrée', pos: [x, y, h], az: 270, el: 4, champ: 45 }],   // la première est l'arrivée par défaut ; h = œil
  passages: [{ vers: 'hall/entree', nom: 'Le hall', pos: [x, y, h], de: ['seuil'], secret: false }],  // pos : au sol, devant la porte
  modules: [{ id: 'feu', pos: [x, y, h], taille: 1.6, az: 90 }],   // l'objet qui ouvre le module ; az : vers où il se montre
});
```
Identifiants des lieux : ceux de `lieux.json`. Autant de vues que `lieux.json` en annonce, au moins ; hall, salon et bibliothèque : reprendre les vues réelles (leurs scènes arrivent). Chaque passage a son RETOUR. `emprise: [[contour, dessous, dessus]]` : volume occupé, pour le contrôle des chevauchements. Tous les lieux sont atteignables à pied depuis la jetée, sans passage secret. Les dix passages secrets de PLAN.md § 3 existent, en `secret: true`.
Portes du hall (elles existent dans la scène finie, rien d'autre) : ronde NO → bibliothèque ; basse O → salon ; trop haute NE, coin est → salle à manger ; de travers NE → cuisine ; minuscule NE → caves ; fond du porche S → jardins ; à l'envers, galerie 1, E → chambre qui ment ; triangulaire, galerie 2, SE → tour de l'horloge. Depuis la galerie 3 (vues `volee`, `lustre`, `fenetre`) : couloir des chambres, salle de jeu, galerie des portraits. Depuis `oeil` : combles, observatoire.

## 6. Allure
Une belle maquette d'architecte en carton : blanc cassé, gris chauds, une teinte douce par niveau, arêtes fines, lumière du soir, ciel uni en dégradé. Ni lune, ni croissant, ni astre. Meubles : deux à six boîtes par pièce, seulement ce qui dit l'usage (lit, table, tuyaux d'orgue…). Une silhouette de 1,70 m en carton dans chaque lieu, pour l'échelle. Module : socle coloré et carte debout portant sa vignette (`../menu/vignettes/`) et son nom.
Une pièce : moins de 20 000 triangles, un seul maillage par matière. Tablette de référence : 30 images par seconde au moins.

## 7. Remplacer une pièce
`DM.finies = { hall: { scene: 'hall', vues: {…} } }` : si la scène finie est présente, le noyau la montre à la place des volumes ; sinon, les volumes. Rien d'autre à changer.

## 8. « Portes » (`dm-portes.js`, 02/01/2027)
Bouton à côté de « Plan » et « Menu », partout (pièces finies et volumes) ; manette : Y. Il ouvre en bas la rangée des portes du lieu : l'image de chaque porte, découpée dans le panorama de la vue qui la montre (en maquette : un dessin), et où elle mène. Porte déjà prise : poignée qui luit et, dans un rond, l'autre côté. On en touche une : le regard se tourne vers elle (en passant par la vue qui la montre s'il le faut), une demi-seconde devant, puis on la franchit ; un second toucher abrège.
- Les portes viennent des sorties de la pièce (`passages`, `sorties`) : rien à déclarer de plus. Un passage `secret` n'y figure qu'une fois pris, en dernier, sans nom.
- Repère au bord : quand la porte la plus proche est hors champ et qu'aucun cercle de la vue ne l'annonce ; un seul, six secondes.
