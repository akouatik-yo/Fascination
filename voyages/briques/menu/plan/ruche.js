/* Plan · Ruche : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('ruche', { nom: 'Ruche', famille: 'Le vivant', teinte: '#ffcf55', scenes: [
  { id: 'ruche', nom: 'La ruche', genre: 'jeu', groupe: 'La ruche', indice: 'Une butineuse a quelque chose à raconter', decouverte: 'a1-danse' },
  { id: 'rosette', nom: 'La rosette des fleurs', genre: 'lieu', groupe: 'La ruche', indice: 'Qui butine quoi', decouverte: 'fleur' },
  { id: 'journal', nom: 'Le journal', genre: 'lieu', groupe: 'La ruche', indice: 'Ce qui s’est passé' }
] });
