# La Fourmilière : notes
Essais téléphone : les phéromones et l'usure sont envoyées à la carte à tour de rôle (0,15 s et 0,5 s pour toute la carte), par bandes, au lieu de tout à chaque image ; processeur ralenti 4 fois, 48 → 22 ms par image.
Téléphone couché (`fo.css`, max-height 480) : panneaux à gauche au tiers, repliés au départ et dès qu'on touche la scène (classe `replie`) ; accueil en rangées qui défilent.

## 28/12 au soir : terrain moins cher, à image égale
- Caméra immobile, le sol (la passe chère) est gardé dans sa cible et repeint par quarts, un par image ; il est peint directement dès que la vue bouge. Caché et direct : identiques au point près, à monde figé. Quatre calculs inutiles ôtés du nuanceur du sol.
- Juge du module : fenêtres de 3 s, on ne descend que sous 24 images par seconde (deux fois de suite), plancher de définition 0,72 au lieu de 0,57. Images par seconde non mesurées sur tablette.
