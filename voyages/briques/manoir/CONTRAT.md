# Brique `manoir` — contrat (preuve : le hall du sablier)

Demande : `../../manoir/DEMANDE.md` ; plan : `../../manoir/PLAN.md`, `plans.js` (mètres). Image cible du hall : scratchpad `codex/images/manoir/hall.png` et `hall-reve.png` : elles font foi pour l'allure.

## 1. Le principe : du cinéma projeté sur de la vraie 3D
- Le décor est modélisé en vraie 3D par des programmes Blender (`blender/*.py`, reproductibles, aucun fichier binaire au dépôt) et **rendu par Cycles depuis chaque vue** en panorama partiel. L'appareil n'a rien à éclairer : il **projette ce rendu sur la géométrie simplifiée**. La caméra étant fixe, l'image est exacte ; un léger balancement de tête (10 cm) donne le relief.
- **Lumière vivante** : pour chaque vue, une seconde image donne la part de chaque groupe de lampes. L'appareil les module : bougies qui tremblent, lampe qu'on éteint, sable qui luit, sans rien recalculer.
- **Vivant en direct** : sablier de verre et sable, flammes, poussière dorée, objets touchés. Ils sont absents des rendus vus par la caméra (mais éclairent et se reflètent).

## 2. Repères et unités
Mètres. Blender : X est, Y NORD, Z haut, origine au sol au centre du sablier (donc Y = −y de `plans.js`). Appareil : X est, Y haut, Z SUD. Conversion (x, y, z) Blender → (x, z, −y). Hall : octogone de 9,7 m de rayon, cinq galeries tous les 4,2 m, voûte vers 24 m. Sablier : axe vertical, de 0,3 à 13,3 m, col à 6,8 m, rayon maximal 2,2 m.

## 3. Les trois vues de la preuve
| id | position (Blender) | regard (azimut depuis le nord, vers l'est ; hauteur) | ce qu'on doit ressentir |
|---|---|---|---|
| `entree` | 0, −8.2, 1.7 | 0°, +14° | l'image cible : grandiose, chaleureux |
| `galerie` | −7.6, 1.5, 10.2 (2e galerie) | 110°, −14° | le vertige, les volées qui se croisent, le col du sablier tout près |
| `pied` | 2.9, −3.4, 1.1 | 320°, +32° | minuscule au pied du verre, le crocodile au-dessus |
Regard libre : ±34° d'azimut, −14° / +20° de hauteur autour de ce centre, lent et amorti (constante de temps d'environ 0,5 s, 25°/s au plus). Champ à l'écran : 78° de large en 2:1.

## 4. Fichiers d'échange (dossier `scenes/hall/`, et `scenes/hall-reve/`)
- `<vue>.webp` : panorama équirectangulaire partiel, **150° × 84°**, 4096 × 2294, centré sur le regard de la vue (le centre de l'image est le regard, hauteur comprise : la sphère est celle d'une caméra inclinée). Déjà mis au ton (AgX « Medium High Contrast » ou équivalent choisi), sRGB.
- `<vue>-parts.webp` : 2048 × 1147, R = part des bougies, V = part du sable, B = part de la lampe ; le reste = nuit des fenêtres. Parts de luminance dans [0, 1], en linéaire.
- `decor.glb` : géométrie simplifiée (150 000 triangles au plus, un seul maillage si possible, positions seulement), sans sablier ni flammes ; `lieux.json` : `{ vues:[{id,pos,az,el}], flammes:[{p:[x,y,z],t:taille,g:'bougies'|'lampe'}], sablier:{…}, touches:[{id,centre,rayon,etiquette}], cercles:[{vers,pos}] }`, en repère APPAREIL.
- `env.webp` : équirectangulaire complet 1024 × 512 pris au centre du sablier (1 : au col), pour le verre.

## 5. Brique de l'appareil
Globale `MANOIR`, fichiers `mr-*.js`, three de `../refuge/vendor/three.min.js` ou WebGL 2 pur. `MANOIR.ouvrir(hote, { scene, vue })`, `.aller(vue)`, `.retourner()` (réel ↔ rêve), `.regarder(az, el)`, `.fermer()`. Menus : brique `menu` plus tard ; pour la preuve, seulement les cercles de sable, le bouton du sablier et « Mesurer ».
24 à 30 images par seconde STABLES sur tablette Android (Mali-G76, 1333 × 657 à 1,5) ; la beauté passe avant la cadence. Textures : 4096 au plus par côté.

## 6. Règles
Aucune lune, nulle part. Aucun nom, objet ou plan reconnaissable d'une œuvre existante. Œil d'une famille à table : rien d'équivoque, aucun visage par hasard. Rien de privé au dépôt, qui est public.
