# Astéria — consignes d'images à faire générer (lot 6, premier temps)

Rédigé le jeudi 17 décembre 2026 (heure de Paris). Consignes prêtes à coller, une image par consigne, en français. Aucune donnée personnelle, aucun nom de marque, d'œuvre, d'artiste ni de personnage.

## Ce qu'il ne faut PAS faire générer (et pourquoi)

- **Les 11 photographies de galaxies et de nébuleuses** (Andromède, Tourbillon, Sombrero, Hercule, NGC 3603, Orion, Piliers, Lagune, Papillon, Bulle, Tarentule) : ce sont de **vraies observations** (télescope spatial, NASA/ESA, licence CC BY 4.0 ou domaine public). Une image générée serait moins juste. On les garde et on les crédite.
- **Les 12 cartes de planètes, de la Lune et du Soleil** : cartes réelles (Solar System Scope, CC BY 4.0). Même règle.
- **Les lunes sans texture** (Io, Europe, Ganymède, Callisto, Titan, Encelade, Triton, Pluton, Charon, Phobos, Déimos) : il existe des **cartes réelles** issues des sondes (NASA, USGS, en général domaine public). On les cherchera au second temps plutôt que de les inventer.
- **Les vignettes de l'atlas (37)** : ce sont des captures du module. Elles seront refaites par le moteur lui-même après les corrections.
- **L'éclipse, les aurores, la vitesse de la lumière, le trou noir, la collision, les relevés** : le temps réel y est plus beau et vivant qu'une image (couronne qui bouge, rideaux qui ondulent, étoiles qui s'étirent).

Les images à faire générer sont donc de trois sortes : **l'habillage** (le cadre du poste de pilotage, aujourd'hui déformé en portrait), **les instruments** (pour les animer) et **les mondes inventés** (le système de Nyx, qui n'a pas de carte réelle).

Style commun (à garder d'une image à l'autre) : poste de pilotage d'un vaisseau ancien et précieux ; acier bruni presque noir, filets et ornements de laiton doré patiné, tuyaux de cuivre, rivets, petites fentes lumineuses turquoise et petites lampes ambrées ; lumière douce venant de l'intérieur de la fenêtre ; aucun texte, aucun logo, aucun chiffre lisible.

Pour la transparence : si l'outil ne sait pas produire un PNG transparent, demander un **centre noir pur uniforme (#000000)** ; il sera détouré au second temps.

---

## Priorité 1 — le cadre en portrait (le défaut le plus visible du module)

**Raison** : le cadre actuel (1672 × 941, paysage 16:9) est **étiré** pour remplir l'écran (`object-fit: fill`). Sur un téléphone en portrait (390 × 844), il est écrasé deux fois en largeur et allongé deux fois en hauteur : la boussole et l'astrolabe deviennent des ovales, les rivets des traits, les tuyaux des bandes. Sur une tablette en portrait, même défaut, un peu moindre.
**Où** : `.cockpit > img` quand l'écran est en portrait.

### 1.1 Cadre, téléphone en portrait — `cadre-portrait-telephone.png`
```
Cadre de hublot d'un poste de pilotage de vaisseau ancien, vu de face, format portrait 1080 × 2340 pixels.
Centre entièrement transparent (PNG avec canal alpha) : une grande fenêtre aux coins arrondis qui occupe au moins 90 % de la largeur et 82 % de la hauteur.
Bordure fine sur les côtés (au plus 40 pixels), plus haute en bas (environ 200 pixels) pour accueillir une barre de commandes ; en bas à gauche une boussole à rose des vents en laiton, en bas à droite un petit astrolabe aux orbites gravées turquoise, de taille égale (environ 150 pixels).
Acier bruni presque noir, filets de laiton doré patiné, tuyaux de cuivre, rivets, fentes lumineuses turquoise et petites lampes ambrées ; ornement en éventail doré au milieu du haut.
Lumière douce, aucun texte, aucun chiffre, aucun logo.
```

### 1.2 Cadre, tablette en portrait — `cadre-portrait-tablette.png`
```
Cadre de hublot d'un poste de pilotage de vaisseau ancien, vu de face, format portrait 1536 × 2048 pixels (3:4).
Centre entièrement transparent (PNG avec canal alpha) : une grande fenêtre aux coins arrondis qui occupe 92 % de la largeur et 86 % de la hauteur.
Bordure fine sur les côtés (au plus 50 pixels), plus haute en bas (environ 220 pixels) pour une barre de commandes ; en bas à gauche une boussole à rose des vents en laiton, en bas à droite un astrolabe aux orbites gravées turquoise, de même taille (environ 200 pixels).
Acier bruni presque noir, laiton doré patiné, tuyaux de cuivre, rivets, fentes turquoise, petites lampes ambrées ; ornement en éventail doré au milieu du haut.
Lumière douce, aucun texte, aucun chiffre, aucun logo.
```

### 1.3 Cadre, tablette en paysage 16:10 — `cadre-paysage-tablette.png`
```
Cadre de hublot d'un poste de pilotage de vaisseau ancien, vu de face, format paysage 2560 × 1600 pixels (16:10).
Centre entièrement transparent (PNG avec canal alpha) : une grande fenêtre aux coins arrondis qui occupe 95 % de la largeur et 84 % de la hauteur.
Bordures latérales fines (au plus 60 pixels), bas plus épais (environ 190 pixels) avec une longue plaque sombre au centre pour une barre de commandes ; boussole à rose des vents en laiton en bas à gauche, astrolabe aux orbites gravées turquoise en bas à droite.
Acier bruni presque noir, laiton doré patiné, tuyaux de cuivre, rivets, fentes turquoise, petites lampes ambrées ; ornement en éventail doré au milieu du haut.
Lumière douce, aucun texte, aucun chiffre, aucun logo.
```
(Facultative si 1.1 et 1.2 sont faites : l'écart 16:9 → 16:10 déforme peu. Elle permet aussi d'amincir les bords, qui mangent aujourd'hui l'image sur tablette.)

---

## Priorité 2 — des instruments qui vivent

**Raison** : la boussole et l'astrolabe sont peints dans le cadre, donc immobiles. Détachés, ils peuvent tourner : la boussole suit le cap de la caméra, l'astrolabe avance avec le voyage de 40 minutes (une orbite par famille). C'est une magnification peu coûteuse (deux images, une rotation en CSS).
**Où** : posés par-dessus le cadre, à l'emplacement des cadrans peints (qui seront retirés du cadre ou recouverts).

### 2.1 Boussole seule — `instrument-boussole.png`
```
Cadran de boussole ancienne vu parfaitement de face, format carré 1024 × 1024 pixels, fond transparent (PNG avec canal alpha).
Disque de laiton doré patiné finement gravé : rose des vents à seize branches, graduations régulières sur le pourtour, sans lettres ni chiffres.
Le disque est parfaitement circulaire, centré, sans boîtier ni ombre portée extérieure, pour pouvoir tourner sur lui-même.
Lumière douce et uniforme venant du dessus, reflets légers, petites rayures d'usage.
```

### 2.2 Astrolabe seul — `instrument-astrolabe.png`
```
Disque d'astrolabe ancien vu parfaitement de face, format carré 1024 × 1024 pixels, fond transparent (PNG avec canal alpha).
Plateau d'acier bruni presque noir avec des orbites concentriques gravées et éclairées de turquoise, quelques petites perles de laiton posées sur les orbites, une sphère dorée au centre.
Parfaitement circulaire et centré, sans boîtier ni ombre portée extérieure, pour pouvoir tourner sur lui-même.
Lumière douce venant du dessus, aucun texte, aucun chiffre.
```

### 2.3 Lunette du cadran (fixe) — `instrument-lunette.png`
```
Anneau de laiton épais vu de face, format carré 1024 × 1024 pixels, centre et extérieur transparents (PNG avec canal alpha).
Anneau doré patiné avec rivets réguliers et un fin verre bombé qui laisse voir le centre (reflet léger en arc en haut à gauche).
Parfaitement circulaire et centré ; il se posera au-dessus d'un disque qui tourne.
Lumière douce venant du dessus, aucun texte.
```

---

## Priorité 3 — les mondes inventés du système de Nyx

**Raison** : Nyx est un système fictif ; ses trois mondes sont aujourd'hui des sphères à surface procédurale générique (les mêmes profils que les lunes réelles), bien moins détaillées que les planètes du Système solaire, qui ont de vraies cartes. Ici, l'invention est permise : une carte générée les met au niveau des autres.
**Où** : `Système fictif — Nyx`, sphères de Cinder, Pelagos et Mira (projection équirectangulaire, raccord gauche-droite invisible).

### 3.1 Cinder — `nyx-cinder-carte.webp`
```
Carte de surface d'une planète rocheuse brûlée, projection équirectangulaire, 2048 × 1024 pixels, bords gauche et droit raccordés sans couture, pôles sans pincement.
Basalte sombre et cendres grises, grands volcans boucliers, longues coulées de lave refroidie, quelques fissures encore rougeoyantes, pas d'eau ni de nuages.
Vue cartographique à plat, éclairage parfaitement uniforme (aucune ombre de relief ni terminateur), aucun texte ni quadrillage.
```

### 3.2 Pelagos — `nyx-pelagos-carte.webp`
```
Carte d'une planète géante gazeuse fraîche couleur sarcelle, projection équirectangulaire, 2048 × 1024 pixels, bords gauche et droit raccordés sans couture.
Bandes horizontales de nuages turquoise, vert d'eau et ivoire, quelques tourbillons ovales clairs, une grande tache sombre bleu profond dans l'hémisphère sud.
Vue cartographique à plat, éclairage parfaitement uniforme (aucun terminateur), aucun texte ni quadrillage.
```

### 3.3 Mira — `nyx-mira-carte.webp`
```
Carte de surface d'une lune de glace, projection équirectangulaire, 2048 × 1024 pixels, bords gauche et droit raccordés sans couture, pôles sans pincement.
Croûte de glace blanc bleuté, longues fractures fines qui luisent d'un cyan doux, quelques plaines plus lisses légèrement crème, rares petits cratères.
Vue cartographique à plat, éclairage parfaitement uniforme (aucune ombre), aucun texte ni quadrillage.
```

---

## Priorité 4 — facultatives (à faire seulement si les précédentes sont réussies)

### 4.1 Panorama de la Voie lactée — `voie-lactee-panorama.webp`
**Raison** : la traversée de la Voie lactée et le fond des transitions utilisent un panorama généré de 2176 × 1088, un peu doux en plein écran. **Alternative préférable pour la justesse** : un panorama réel sous licence libre (observatoires publics, CC BY 4.0), à chercher au second temps. Ne générer que si l'on n'en trouve pas.
```
Panorama complet du ciel nocturne vu depuis l'espace, projection équirectangulaire, 4096 × 2048 pixels, bords gauche et droit raccordés sans couture.
La bande de la Voie lactée traverse l'image horizontalement au milieu : bulbe doré au centre, nuages d'étoiles, bandes de poussière sombres, quelques nébuleuses rose pâle.
Au-dessus et au-dessous, un ciel noir profond semé d'étoiles fines de couleurs variées (blanc, bleuté, orangé), sans halo exagéré.
Rendu photographique sobre, aucun texte.
```

### 4.2 Carte de couverture du module — `asteria-couverture.webp`
**Raison** : une image d'accueil pour présenter Astéria parmi les modules de Voyages (menu, carte d'ouverture). Utile seulement si les autres modules en ont une.
```
Vue depuis l'intérieur d'un poste de pilotage de vaisseau ancien : par un grand hublot aux bords de laiton, une galaxie spirale lumineuse et une nébuleuse rose et bleue.
Format paysage 1600 × 900 pixels, cadrage centré sur le hublot, le cadre occupe seulement les bords.
Acier bruni, laiton doré patiné, lampes ambrées et fentes turquoise dans la pénombre ; lumière venant de la galaxie.
Aucun personnage, aucun texte, aucun logo.
```

---

## Récapitulatif

| # | Fichier | Taille | Fond | Priorité | Sert à |
|---|---|---|---|---|---|
| 1.1 | `cadre-portrait-telephone.png` | 1080 × 2340 | transparent au centre | 1 | cadre en portrait (téléphone) |
| 1.2 | `cadre-portrait-tablette.png` | 1536 × 2048 | transparent au centre | 1 | cadre en portrait (tablette) |
| 1.3 | `cadre-paysage-tablette.png` | 2560 × 1600 | transparent au centre | 1 (facultative) | cadre en paysage 16:10 |
| 2.1 | `instrument-boussole.png` | 1024 × 1024 | transparent | 2 | boussole qui suit le cap |
| 2.2 | `instrument-astrolabe.png` | 1024 × 1024 | transparent | 2 | astrolabe qui suit le voyage |
| 2.3 | `instrument-lunette.png` | 1024 × 1024 | transparent | 2 | verre et anneau fixes des cadrans |
| 3.1 | `nyx-cinder-carte.webp` | 2048 × 1024 | opaque | 3 | planète Cinder |
| 3.2 | `nyx-pelagos-carte.webp` | 2048 × 1024 | opaque | 3 | géante Pelagos |
| 3.3 | `nyx-mira-carte.webp` | 2048 × 1024 | opaque | 3 | lune Mira |
| 4.1 | `voie-lactee-panorama.webp` | 4096 × 2048 | opaque | 4 (facultative) | traversée, transitions |
| 4.2 | `asteria-couverture.webp` | 1600 × 900 | opaque | 4 (facultative) | présentation du module |

Crédit : ces images seront générées par le commanditaire avec un outil d'images ; leur provenance sera notée dans `voyages/CREDITS.md` comme pour les images du module reçu.
