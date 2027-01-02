/* Plan · La salle de jeu : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est la vue que la salle ouvre (#scene=<id>). */
MENU.plan('salle', { nom: 'La salle de jeu', famille: 'Jeux et histoires', teinte: '#c9455a', scenes: [
  { id: 'billard', nom: 'Le billard', genre: 'jeu', groupe: 'Les tables', indice: 'La table au milieu de la pièce', decouverte: 'billard' },
  { id: 'echecs', nom: 'Le Réveil contre le Sommeil', genre: 'jeu', groupe: 'Les tables', indice: 'La petite table ronde', decouverte: 'echecs' },
  { id: 'peche', nom: 'La pêche dans le tapis', genre: 'jeu', groupe: 'Les tables', indice: 'Le grand tapis rond', decouverte: 'peche' },
  { id: 'pince', nom: 'La pince trop tendre', genre: 'jeu', groupe: 'Les machines', indice: 'La vitrine aux peluches', decouverte: 'pince' },
  { id: 'flipper', nom: 'Insomnie', genre: 'jeu', groupe: 'Les machines', indice: 'Une bille qui n’a pas sommeil', decouverte: 'flipper' },
  { id: 'diable', nom: 'Le diable trop timide', genre: 'experience', groupe: 'Les coins', indice: 'Dans son coin, tout doucement', decouverte: 'diable' },
  { id: 'monde', nom: 'Le petit monde et la course', genre: 'lieu', groupe: 'Les coins', indice: 'Regarde aussi sur la moulure', decouverte: 'escargots' },
  { id: 'cabane', nom: 'La cabane', genre: 'lieu', groupe: 'Les coins', indice: 'Quelqu’un pouffe', decouverte: 'cachette' },
] });
