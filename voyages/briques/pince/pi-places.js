/* Où vont s'asseoir les gagnées, par vue de la salle de jeu. Repère de la pièce (x est, y nord, z haut, mètres, sol au
   centre) ; repère appareil : (x, z, -y). Les supports sont ceux du décor ; les points exacts sont à caler sur l'image.
   haut : côté de l'image carrée à poser, en mètres (le pied de la peluche est à 12 % du bas). */
(window.PI = window.PI || {}).PLACES = {
  dinde:    { vue: 'entree', pos: [-3.9, 2.27, 0.62], haut: .42, siege: 'canapé-barque, à la proue' },
  nouk:     { vue: 'billard', pos: [3.0, 1.4, 0.93], haut: .34, siege: 'rebord du billard' },
  baleine:  { vue: 'entree', pos: [-2.25, 2.3, 0.62], haut: .46, siege: 'canapé-barque, sur le coussin brodé' },
  chouette: { vue: 'bornes', pos: [-3.5, 6.22, 2.05], haut: .40, siege: 'sur la borne du milieu' },
  galet:    { vue: 'entree', pos: [-6.6, -0.2, 0.06], haut: .34, siege: 'au bord du tapis-étang' },
  dragon:   { vue: 'sud', pos: [-3.6, -5.6, 0.35], haut: .42, siege: 'coussins de la cabane' },
  mouton:   { vue: 'sud', pos: [-2.6, -5.8, 0.35], haut: .40, siege: 'coussins de la cabane' },
  escargot: { vue: 'ouest', pos: [-8.4, 2.9, 1.15], haut: .36, siege: 'appui de la fenêtre ouest' },
  kraken:   { vue: 'pince', pos: [-0.45, 6.05, 2.55], haut: .42, siege: 'sur le chapiteau de la pince' },
  blaireau: { vue: 'sud', pos: [-3.9, -5.1, 0.82], haut: .42, siege: 'coin de la table du petit monde' },
  meduse:   { vue: 'ouest', pos: [-8.4, -2.9, 1.15], haut: .38, siege: 'appui de la fenêtre ouest' },
  machin:   { vue: 'entree', pos: [0.25, 1.4, 0.93], haut: .38, siege: 'rebord du billard, côté maison' },
};
