# Le phare aux trois ombres — contrat
Globale unique : `PH`. Module recréé : on garde de la version reçue l'idée et le calcul du volume, on refait toute l'image. Menus et textes au plus simple (chantier reporté).
## Fichiers
| fichier | rôle | auteur |
|---|---|---|
| `ph-base.js` | WebGL 2, matrices, tampons, images (`PH.image(nom)`, `PH_DONNEES`), doigts, boucle à pas fixe, hasard, `PH.dire/ecouter` | A |
| `ph-lumiere.js` | le faisceau : volume, ombres portées, éclairement, mémoire locale (rémanence) | A |
| `ph-mer.js` | mer, écume, reflets, rivage qui suit la côte | A |
| `ph-ile.js` | l'île en relief tirée de l'empreinte, phare, cabane, jetée, objets, chat | A |
| `ph-bateau.js` | voilier : navigation, inertie, voiles, lanterne de proue, évitement de la terre | A |
| `ph-volume.js` | pur calcul (testable dans node) : volume discret, trois projections, pièce de la crique, dessins → volume | B |
| `ph-lanterne.js` | la chambre : sculpture en volume, trois lampes, trois écrans, gestes, dessin au doigt | B |
| `ph-film.js`, `ph-carte.js`, `ph-sons.js`, `ph-coquille.js`, `index.html`, `phare.css`, `construire.mjs` | vague 2 (la page de départ : A) | C |
## Échanges
- **Empreinte** : `PH.empreinte = { n: 96, cases: Uint8Array(n*n), version }` (1 = terre, x vers l'est, z vers le sud, ligne par ligne). B la produit, A en tire l'île (hauteur, falaises, grèves, fonds) et le rivage ; changement de version = l'île se transforme en 2 s sous les yeux.
- **Azimut** : `PH.phare = { azimut, vitesse, sens, largeur, remanence, zenith }`. La lampe latérale de la lanterne et le phare partagent `azimut` ; `zenith` de 0 à 1 lève la lampe à la verticale.
- **Bateau** : `PH.bateau = { x, z, cap, vitesse }`, position conservée quand on monte dans la lanterne ; le monde continue pendant ce temps.
- **Vues** : `PH.vues.mer`, `PH.vues.lanterne` = `{ entrer, sortir, pas(dt, t), rendre(), doigt(type, x, y, id) }` ; `PH.aller(nom)` en fondu continu (on monte vraiment l'escalier de lumière, pas de coupe noire).
## Lumière
Une source dans la lanterne du phare : largeur, portée, pénombre, volume dans les embruns, vraies ombres (la jetée, la cabane, l'île cachent). Le monde n'est éclairé QUE par elle, plus un rien de clarté du ciel. La mémoire de lumière est accrochée aux surfaces (la mer, l'île, les objets), pas à l'écran : elle reste sur la roche quand la caméra bouge. Le reflet de la voile apparaît un peu avant la coque, par l'éclairement réel des crêtes. Jamais de flash plein écran ; le faisceau qui passe sur l'œil est adouci.
## Budget (tablette, 1333 × 657 points × 1,5)
60 images par seconde visées, 40 au moins ; JS sous 5 ms ; aucune allocation par image. Formats 1280×800 et 844×390, paysage seulement.
