/* Fracas · ce que la tablette n'a pas à calculer : des réglages lus par le rendu commun (fc-rendu*.js). La Maison Patatras, qui charge
   les mêmes fichiers sans celui-ci, garde le chemin d'avant.
   grain : la plus grande flèche permise entre une courbe et ses pans, en mètres (à l'écran de la tablette un point vaut 5 à 8 mm) ;
   foule : la même pour les pièces dessinées par instances ; pupitre : la même dans ses unités à lui (1 = un point de dessin, 2 points d'écran) ; unir : toutes les pièces mobiles d'un modèle en un seul appel de dessin ;
   compact : couleurs et matières des sommets sur deux octets ; bords : au-delà de ce palier, plus d'échantillons multiples (-1 :
   jamais ; à coût égal, un point calculé de plus vaut mieux) ; ombre : au-delà, refaite une image sur deux ; derive : balancement de
   la caméra (0 : posée) ; kp : définition par palier (0 à 4) ; pointsPlein : au palier 0, la toile monte à la taille de l'écran ;
   plancher : palier le plus bas hors Armageddon ; net : raffermissement à l'agrandissement. */
(function (R) {
'use strict';
const FC = (R.FC = R.FC || {});
FC.allege = { grain: 0.003, foule: 0.006, pupitre: 0.3, unir: true, compact: true, bords: -1, ombre: 0, derive: 0, kp: [1, 1, 0.87, 0.76, 0.76], pointsPlein: 2.45e6, plancher: 2, net: 0.25 };
})(typeof window !== 'undefined' ? window : globalThis);
