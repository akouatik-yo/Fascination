# Les lucioles — contrat
Globale unique : `LU`. Petit module, recréé. Trois nuits (la vallée et sa haie, l'arbre-phare, le ver luisant du chemin), une longue pose, un village à éteindre. Menus, textes et tutoriels : au plus simple, chantier reporté.
## Principe de l'image
Des images peintes à la lumière NEUTRE servent de matière ; la nuit est calculée : base très sombre et bleutée (clair de ciel) + matière × lumière des lucioles. La lumière est accumulée dans un tampon flottant réduit (une tache douce par luciole et par plan de profondeur, chute réaliste), puis multipliée par la matière de chaque plan : une luciole n'éclaire que ce qui est près d'elle en profondeur, et passe devant ou derrière les plans. Un relief léger tiré de l'image (normales) fait accrocher la lumière aux bords des feuilles. Puis le point lumineux lui-même, son halo fin, et la brume.
Développement filmique, tramage contre les bandes, noirs profonds mais lisibles sur une tablette en intérieur. Jamais de flash plein écran, jamais de grosse bille floue.
## Fichiers
| fichier | rôle |
|---|---|
| `lu-base.js` | WebGL 2, tampons, chargement, hasard, doigts, boucle à pas fixe |
| `lu-nuit.js` | rendu : plans, lumière, points, brume, ciel, reflet, développement |
| `lu-bete.js` | insectes articulés : planche découpée, rubans, pattes à appuis, luciole ailée, femelle |
| `lu-ouverture.js` | la feuille, la première luciole et son envol |
| `lu-essaim.js` | lucioles : vol, état, horloge, perception des voisines (pur calcul, testable dans node) |
| `lu-vallee.js`, `lu-arbre.js`, `lu-chemin.js` | les trois nuits : `LU.lieux[nom] = { titre, entrer, sortir, pas(dt,t), plans, doigt(type,x,y,id) }` |
| `lu-village.js` | lampadaires et ciel de la vallée |
| `lu-pose.js` | la longue pose |
| `lu-sons.js` | sons, moteur commun `../son/moteur-son.js`, aucun bruit continu |
| `lu-coquille.js`, `index.html`, `lucioles.css`, `construire.mjs` | page, boutons, « Mesurer », page autonome |
## Le vivant (juste, sans le dire)
Vallée : *Photinus carolinus*, salves de 5 à 8 éclats rapprochés (~0,5 s) puis ~6 à 8 s de noir, propagation par vagues. Chaque luciole a son identité, sa cadence, son délai ; elle ne réagit qu'aux éclats qu'elle VOIT (distance, haie, lumière ambiante). Aucune horloge commune. Arbre : *Pteroptyx*, battement régulier d'environ 0,5 à 0,6 s, très précis. Chemin : *Lampyris noctiluca*, lueur verte continue de la femelle sans ailes ; mâle volant presque sans lumière.
## Budget (tablette, 1333 × 657 points × 1,5)
30 images par seconde au moins, 60 visées ; un millier de lucioles dans la vallée, trois mille dans l'arbre ; JS sous 5 ms ; pas d'allocation par image. Formats 1280×800 et 844×390, paysage seulement.
