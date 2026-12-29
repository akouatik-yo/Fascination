/* Plan · L’Eau : les endroits où l’on peut aller (brique menu, voir ../CONTRAT.md § 7). L’identifiant de chaque scène est celui que aller(id) doit ouvrir. */
MENU.plan('eau', { nom: 'L’Eau', famille: 'L’eau et le ciel', teinte: '#63c4e8', scenes: [
  { id: 'cote', nom: 'La côte', genre: 'lieu', groupe: 'La côte', indice: 'La plage et le cap', decouverte: 'cote' },
  { id: 'cote-dunes', nom: 'La longue plage', genre: 'lieu', groupe: 'La côte', indice: 'Une pente douce', decouverte: 'dunes' },
  { id: 'cote-baie', nom: 'La baie et le port', genre: 'lieu', groupe: 'La côte', indice: 'À l’abri', decouverte: 'baie' },
  { id: 'cote-recif', nom: 'Le récif', genre: 'lieu', groupe: 'La côte', indice: 'Une barrière', decouverte: 'recif' },
  { id: 'labo-mare', nom: 'La mare', genre: 'experience', groupe: 'Le laboratoire', indice: 'Des koïs et de la pluie', decouverte: 'mare' },
  { id: 'labo-cuve', nom: 'La cuve à ondes', genre: 'experience', groupe: 'Le laboratoire', indice: 'Deux sources', decouverte: 'cuve' },
  { id: 'labo-goutte', nom: 'La goutte', genre: 'experience', groupe: 'Le laboratoire', indice: 'Rejouer la chute', decouverte: 'goutte' },
  { id: 'labo-croisee', nom: 'La mer croisée', genre: 'experience', groupe: 'Le laboratoire', indice: 'Deux houles en carreaux', decouverte: 'croisee' },
  { id: 'labo-piano', nom: 'Le piano des marées', genre: 'atelier', groupe: 'Le laboratoire', indice: 'Des flotteurs qui chantent', decouverte: 'piano' },
  { id: 'bassin-plat', nom: 'Le bassin, fond plat', genre: 'experience', groupe: 'Le bassin', indice: 'Une vague qui ne change pas', decouverte: 'canal' },
  { id: 'bassin-plongeante', nom: 'La vague plongeante', genre: 'experience', groupe: 'Le bassin', indice: 'La lèvre se jette en avant' },
  { id: 'bassin-barre', nom: 'La barre de sable', genre: 'experience', groupe: 'Le bassin', indice: 'Un haut-fond sous l’eau' },
  { id: 'bassin-digue', nom: 'Le mur', genre: 'experience', groupe: 'Le bassin', indice: 'La vague rebondit' },
  { id: 'bassin-pente-20', nom: 'La plage douce', genre: 'experience', groupe: 'Le bassin', indice: 'Une pente d’un pour vingt' },
  { id: 'bassin-pente-50', nom: 'La plage très douce', genre: 'experience', groupe: 'Le bassin', indice: 'Elle monte à peine' },
  { id: 'bassin-pente-5', nom: 'La plage raide', genre: 'experience', groupe: 'Le bassin', indice: 'Le fond remonte vite' },
  { id: 'bassin-marche', nom: 'Le récif en marche', genre: 'experience', groupe: 'Le bassin', indice: 'Une marche sous l’eau' },
  { id: 'voyage', nom: 'Le grand voyage de l’eau', genre: 'spectacle', groupe: 'Voyages', indice: 'Se laisser porter', decouverte: 'voyage' }
] });
