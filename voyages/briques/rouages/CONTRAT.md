# Le Temps des rouages — contrat
Globale unique : `RO`. Horlogerie, serrurerie, mécanismes. **Rien n'est truqué** : chaque roue a son vrai nombre de dents, les aiguilles montrent le RÉSULTAT du calcul des rouages. Menus et textes au plus simple (chantier reporté).
## Fichiers
| fichier | rôle | auteur |
|---|---|---|
| `ro-moteur.js` | pur calcul, testable dans Node : arbres, pièces, liaisons, résolution, blocages, modifications | A |
| `ro-horloge.js` | la grande horloge en DONNÉES : arbres, roues, dents, positions, cadrans, plus `essai-horloge.mjs` | A |
| `ro-base.js` | WebGL 2, matrices, tampons, images (`RO.image(nom)`), doigts, boucle, `RO.dire/ecouter` | B |
| `ro-formes.js` | pure géométrie : roues, pignons, arbres, rochets, cames, ressorts spiraux, chaînes, vis, platines ajourées, aiguilles, cadrans | B |
| `ro-metal.js` | rendu photoréaliste : métaux, émail, rubis, verre, lumière de studio, ombres, profondeur de champ | B |
| `index.html`, `rouages.css`, `construire.mjs` | la page de départ | B |
| vague 2 | `ro-eclate`, `ro-voyage`, `ro-sons`, `ro-coquille`, `ro-serrures`, `ro-automate`, `ro-tourbillon`, `ro-calcul`, `ro-futiles`, `ro-etabli`, `ro-reparer` | à venir |
## Repère
Millimètres. x à droite, y en haut, z vers le spectateur. Les arbres sont parallèles à z sauf `axe` indiqué. Angle positif = sens inverse des aiguilles d'une montre vu de face (donc les aiguilles ont des angles négatifs). Angle 0 = vers le haut.
## Mécanisme (données, partagé par tous les objets du module)
```
{ nom, arbres:[{ id, p:[x,y], z0, z1, r, axe?:[x,y,z], canon?:'id' }],      // canon = tube coaxial tournant autour d'un autre arbre
  pieces:[{ id, arbre, type:'roue'|'pignon'|'interieure'|'conique'|'rochet'|'came'|'levier'|'tambour'|'aiguille'|'disque'|'cage'|'echappement'|'balancier'|'spiral'|'libre',
            dents?, module?, z, ep, rayons?, matiere, phase?, forme?, etage? }],
  liaisons:[{ type:'engrene', a, b } | { type:'cliquet', … } | { type:'came', came, levier } | { type:'differentiel', … } | { type:'ressort'|'poids', tambour, … } | { type:'echappement', roue, balancier } | { type:'saut', … }],
  cadrans:[{ id, arbre, p, z, r, genre }] }
```
Deux pièces engrenées ont le MÊME module et leurs axes sont à la distance m(z1+z2)/2 exactement ; la phase des dents est calculée par le moteur pour qu'une dent tombe toujours dans un creux. `etage` (entier) sert à la vue éclatée.
## Moteur
`const m = RO.moteur.creer(mecanisme)` ; `m.regler(date)` ; `m.pas(dt)` ; `m.vitesse` (1 = temps réel) ; `m.angle(idPiece)` en radians, sans dérive ; `m.sens(id)` ; `m.vitesseDe(id)` ; `m.etat` = `{ marche, bloque:[ids], casse, libre }` ; `m.modifier({ retirer|ajouter|remplacer, … })` puis nouvelle résolution ; `m.chaine(id)` = suite des pièces de la force motrice jusqu'à `id` (pour « suivre la force »).
Aucune allocation dans `pas`. L'échappement est simulé (chute, recul, choc) : les roues avancent par à-coups, pas en glissant.
## Rendu
`RO.metal.poser(mecanisme, m)` prépare tampons et instances ; `RO.metal.rendre(camera, { eclate:0..1, eclat, flou })`. En vue éclatée, les pièces s'écartent le long de leurs axes selon `etage` et continuent de tourner en phase.
Matières : `laiton`, `laiton-vieux`, `bronze`, `bronze-vert`, `acier`, `acier-bleui`, `or`, `argent`, `rubis`, `email-blanc`, `email-nuit`, `noyer`, `verre`.
## Budget (tablette, 1333 × 657 points × 1,5)
60 images par seconde visées, 40 au moins : au plus 200 000 triangles à l'écran, 50 appels, JS sous 4 ms ; roues instanciées, détail selon la distance. Paysage seulement : 1280×800 et 844×390.
