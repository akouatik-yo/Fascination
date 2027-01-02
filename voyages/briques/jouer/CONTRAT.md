# Brique `jouer` (globale `JX`) — ce qui se joue, posé dans le décor calculé

Un calque 3D transparent (three.js : `../refuge/vendor/three.min.js`) au-dessus de l'image figée de la pièce.
Même caméra que la vue, même lumière (`env.webp`, lampes), ombres sur la table peinte, parties cachées par le décor.
Rien n'est calculé quand on ne joue pas ; quand rien ne bouge, aucune image n'est refaite.

## Déclarer un jeu
`JX.jeu({ nom, objet, preparer(J), reveiller(J), pas(dt, J), dessiner(J), endormir(J), etat(J), bas(p, J), bouge(p, J), haut(p, J) })`
- `objet` : `{ dist, el, champ, cible:[x,y,z] }`, la vue d'usage par défaut, dans le repère de l'objet.
- `preparer` : une fois ; construit dans `J.objet` (repère de l'objet : origine au centre du plan de jeu, X à droite du joueur, Y en haut, Z vers le joueur ; mètres).
- `pas(dt, J)` : renvoie `true` tant que quelque chose bouge (30 images par seconde au plus). `dessiner` : juste avant le rendu.
- `etat` : objet JSON des traces ; relu par `J.lire()`. Écrit à chaque `endormir` et par `J.garder()`.
- `bas / bouge / haut` : le doigt ; `p = { x, y (point de la page hôte), id, rayon (THREE.Ray, repère objet), plan(h) → point du plan y = h ou null }`.

## Ouvrir
`JX.ouvrir(nom, hote, { pose, vue, decor })` → `J` ; `JX.fermer()` ; `JX.endormir()` / `JX.reveiller()`.
- `pose` : `{ pos:[x,y,z], cap }` — l'objet dans la pièce (repère APPAREIL du manoir) ; `cap` : azimut (degrés, nord → est) dans lequel regarde le joueur face à lui.
- `vue` : `{ pos, az, el, champ }` comme dans `lieux.json`. Absente : la vue d'usage du jeu.
- `decor` : `{ env, loin, panoVue:{pos,az,el}, pano, flammes, ombre }` (adresses ou images).
  `env` : env.webp ; `flammes` : celles de lieux.json ; `loin` : carte des distances de la vue (cache ce qui passe derrière) ;
  `pano` : seulement hors du manoir (page seule), dessine le panorama derrière ; `ombre:true` : ombre portée sur le plan y = 0.
- `J.camera(C)` : suivre la tête du manoir (`C` de `MANOIR.contexte(v)` : `o, f, h3, tx, ty`) ; une pose inchangée ne refait pas d'image.
- `ombre:true` : tout ce qui est opaque dans `J.objet` après `preparer` porte une ombre sur le plan y = 0 ; ce qu'on ajoute ensuite aussi (repris à chaque image) ; exclure : `userData.sansOmbre`. Étendue : `decor.ombreRayon` ou `def.ombreRayon` (1,4 m par défaut ; 0,6 pour un échiquier).

## Ce que `J` offre
`J.scene, J.objet, J.cam, J.rendu` ; `J.demander()` (refaire une image) ; `J.projeter(x,y,z)` → points de la page ;
`J.ombres(n)` → ombres de contact en un seul appel (`.poser(i, x, y, z, rayon, force)`, `.fin(n)`) ;
`J.vignette(objet3d, { taille, rayon, cible, vers })` → image (data URL) pour un bouton, au lieu d'un émoji (l'objet passé est libéré) ;
`J.garder()`, `J.lire()` ; `JX.son` (synthèse, réverbération de la pièce) : `JX.son.note({f, f2, d, v, forme})`,
`JX.son.bruit({f, q, d, v, type, f2, attaque})`, `JX.son.eveiller()` (au premier doigt).

## Pour poser le billard dans la pièce
Charger `jouer/jx-son.js`, `jouer/jx-jouer.js`, `billard/bi-{physique,pays,boules,table,jeu}.js` et `billard/billard.css`, puis
`JX.ouvrir('billard', hote, { pose:{ pos:[x, 0.84, z], cap }, vue, decor })` (`pos` : centre du tapis).
La brique dessine la table ENTIÈRE (pieds et levier compris) : la vue d'usage de la pièce se calcule sans elle.
`def.fermer(J)` (facultatif) est appelé par `JX.fermer()`.
