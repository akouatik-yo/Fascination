/* Plan · Le Temps des rouages : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('rouages', { nom: 'Le Temps des rouages', famille: 'Machines et curiosités', teinte: '#e0c070', scenes: [
  { id: 'horloge', nom: 'La grande horloge', genre: 'lieu', groupe: 'La galerie', indice: 'La première de la galerie', decouverte: 'horloge' },
  { id: 'tourbillon', nom: 'La montre à tourbillon', genre: 'lieu', groupe: 'La galerie', indice: 'Une cage qui tourne', decouverte: 'tourbillon' },
  { id: 'calcul', nom: 'La machine à calculer', genre: 'experience', groupe: 'La galerie', indice: 'Des roues qui comptent', decouverte: 'calcul' },
  { id: 'anticythere', nom: 'Le calculateur grec', genre: 'experience', groupe: 'La galerie', indice: 'Très vieux, très malin', decouverte: 'anticythere' },
  { id: 'automate', nom: 'L’automate qui dessine', genre: 'atelier', groupe: 'La galerie', indice: 'Il a de la main', decouverte: 'automate' },
  { id: 'serrures', nom: 'Les quatre serrures', genre: 'jeu', groupe: 'La galerie', indice: 'Quelque chose à crocheter', decouverte: 'serrures' },
  { id: 'effeuilleuse', nom: 'L’Effeuilleuse', genre: 'experience', groupe: 'La galerie', indice: 'Beaucoup de rouages pour une fleur', decouverte: 'effeuilleuse' },
  { id: 'rosee', nom: 'La goutte de rosée', genre: 'experience', groupe: 'La galerie', indice: 'Une machine qui prend son temps', decouverte: 'rosee' },
  { id: 'attend', nom: 'La roue qui attend', genre: 'experience', groupe: 'La galerie', indice: 'Elle n’est pas pressée', decouverte: 'attend' },
  { id: 'etabli', nom: 'L’établi', genre: 'atelier', groupe: 'La galerie', indice: 'Monte ton mécanisme', decouverte: 'etabli' },
  { id: 'reparer', nom: 'L’atelier de réparation', genre: 'jeu', groupe: 'La galerie', indice: 'Des pannes à comprendre', decouverte: 'reparer' }
] });
