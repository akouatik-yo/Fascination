/* Voyages · essais automatiques : les parcours (données). Lu par essais.js, seulement avec le journal d'essai.
   Un parcours : { n, titre, modules: [ … ] }, dix minutes au plus (le robot coupe ; il saute d'abord les étapes `bonus`).
   Un module : { m: dossier, hash, titre, son, scenes: [ … ] }
     sonApres : true, le son s'allume après la première scène (son bouton n'existe qu'une fois entré)
     son : le bouton à toucher pour l'entendre (sans effet s'il sonne déjà) ; true : rien à toucher ; sonGestes : gestes joués pendant l'écoute
   Une scène : une cible, puis 6 s de repos mesuré, puis des gestes.
     t : texte ou nom du bouton · s : sélecteur · i : rang (0, 1, 2…) quand plusieurs répondent · xy : [u, v] un point de l'écran (0 à 1)
     (dans le panneau « Réglages » commun, { rang: 'Son' } désigne le bouton de cette ligne) · force : true, touché même s'il est invisible
     ici : true, sans rien toucher · avant : [cibles] à toucher d'abord (panneau, menu) · nom, cle (la clé relie aux questions d'essais-questions.js)
     g : 'tout' (glissé lent et vif, pincement, appui long, rafale), 'leger' (les deux glissés, par défaut), 'rien', ou une liste
     qualites : true → la scène est mesurée à cinq réglages (basse, moyenne, haute ; moyenne ×0,75 et ×0,5) · repos : secondes · bonus : true
   Un spectacle : { spectacle: cible de départ, suivant, quitter, n : tableaux regardés (10 s chacun) }
   La boutique : op 'lieu' (lieu) et 'point' (point : objet du décor).
   Le nom d'un bouton a changé ? L'étape est notée « introuvable » et le parcours continue. Contrôle : node verif-essais.mjs blanc. */
(function () {
  'use strict';
  const ONGLET = '[role=tab]';
  window.VOYAGES_PARCOURS = [
    { titre: 'Les Îles et l’Herbier', modules: [
      { m: 'iles', titre: 'Les Îles de la casserole', son: { t: 'Son :', avant: [{ t: 'Plus' }] }, scenes: [
        { t: 'L’île', s: ONGLET, cle: 'ile', g: 'tout', qualites: true }, { t: 'Temps', cle: 'temps' }, { t: 'Archipel', cle: 'archipel', g: 'tout' }, { t: 'La Terre', cle: 'terre' }, { t: 'Casserole', cle: 'casserole' },
        { spectacle: { t: 'Le grand voyage des îles' }, n: 4, nom: 'grand voyage' } ] },
      { m: 'herbier', titre: 'L’Herbier de l’infini', son: { t: 'Son' }, scenes: [
        { ici: true, nom: 'plongée', cle: 'plongee', g: 'rien', repos: 14 }, { t: 'Explorer', cle: 'explorer', g: 'tout', qualites: true },
        { s: '[data-id=fougere]', avant: [{ t: 'Ateliers' }], nom: 'la fougère', cle: 'ateliers' }, { s: '[data-id=flamme]', avant: [{ t: 'Ateliers' }], nom: 'les flammes', bonus: true }, { s: '[data-id=chou]', avant: [{ t: 'Ateliers' }], nom: 'le romanesco', bonus: true } ] } ] },
    { titre: 'Le Cristal et le sirop', modules: [
      { m: 'cristal', titre: 'Le Cristal', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [
        { t: 'Flocon', s: ONGLET, cle: 'flocon', g: 'tout', qualites: true }, { t: 'Vitre', s: ONGLET, cle: 'vitre', g: 'tout' }, { t: 'Cuve', s: ONGLET, cle: 'cuve' }, { t: 'Pierres', s: ONGLET, cle: 'pierres' }, { t: 'Jardin', s: ONGLET, cle: 'jardin' },
        { t: 'Lanterne', s: ONGLET, cle: 'lanterne' }, { t: 'Cabane', s: ONGLET, cle: 'cabane', g: 'rien', bonus: true }, { spectacle: { t: 'Un hiver' }, n: 3, nom: 'Un hiver', cle: 'hiver', bonus: true } ] },
      { m: 'sirop', titre: 'La Lettre dans le sirop', son: { t: 'Son :', avant: [{ t: 'Plus de commandes' }] }, scenes: [
        { t: 'La lettre', s: ONGLET, cle: 'lettre', g: 'tout', qualites: true }, { t: 'Deux lettres', cle: 'deux' }, { t: 'Cuves', cle: 'cuves', g: 'tout' }, { t: 'Presse', cle: 'presse' }, { t: 'Livre', cle: 'livre', bonus: true } ] } ] },
    { titre: 'L’Auberge, le Tisserand, les lois', modules: [
      { m: 'auberge', titre: 'L’Auberge des témoins incompatibles', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [
        { t: 'La chambre des deux voyageurs', avant: [{ t: 'Les pièces' }], cle: 'chambre', g: 'tout' }, { t: 'Le masque dans la niche', avant: [{ t: 'Les pièces' }], cle: 'masque' }, { t: 'La table aux miroirs', avant: [{ t: 'Les pièces' }], cle: 'table', bonus: true },
        { t: 'Le bal des apparences', cle: 'bal', g: 'rien', repos: 10 } ] },
      { m: 'chaos', titre: 'Le Tisserand du chaos', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [
        { t: 'Les fils', s: ONGLET, cle: 'fils', g: 'tout', qualites: true }, { t: 'La feuille', cle: 'feuille' }, { t: 'Les étoffes', cle: 'etoffes' }, { spectacle: { t: 'Le défilé des matières' }, n: 3, nom: 'défilé' } ] },
      { m: 'lois', titre: 'L’Aquarium des lois minuscules', son: { t: 'Son :', avant: [{ t: 'Plus de commandes' }] }, scenes: [
        { t: 'Ménagerie', cle: 'menagerie', g: 'tout' }, { t: 'Jardin', cle: 'jardin' }, { t: 'Damier', cle: 'damier' }, { t: 'Destins', cle: 'destins', bonus: true } ] } ] },
    { titre: 'La Cathédrale, l’Eau, la Ruche', modules: [
      { m: 'kaleidoscope', titre: 'La Cathédrale de poche', son: { t: 'Son ou silence' }, scenes: [
        { t: 'Tube', cle: 'tube', g: 'tout', qualites: true }, { t: 'Nef', cle: 'nef' }, { t: 'Lanterne', cle: 'lanterne' }, { t: 'Bain', cle: 'bain' }, { t: 'Néon', cle: 'neon', bonus: true } ] },
      { m: 'eau', titre: 'L’Eau', son: { t: 'Son de la nature' }, scenes: [
        { t: 'Regarder', cle: 'regarder', g: 'tout', qualites: true }, { t: 'Façonner', cle: 'faconner' }, { t: 'Lieux', cle: 'lieux', bonus: true }, { t: 'Mesurer', cle: 'mesurer', bonus: true } ] },
      { m: 'ruche', titre: 'Ruche', son: { t: 'Son', avant: [{ s: '#ru-ecran .ru-btn', max: 12000 }] }, scenes: [
        { t: 'La fleur', cle: 'fleur', g: 'tout', avant: [{ s: '#ru-ecran .ru-btn', vite: true }] }, { s: '[data-k=fleurs]', nom: 'Fleurs', cle: 'fleurs', g: 'rien' }, { t: 'Heures de froid', cle: 'froid', bonus: true } ] } ] },
    { titre: 'Les maladroits', modules: [
      { m: 'maladroits', titre: 'Les maladroits', son: { t: 'Muet' }, scenes: [
        { ici: true, nom: 'le galet seul', cle: 'galet', g: 'leger', repos: 14 }, { t: 'Voir sa fratrie', nom: 'la fratrie', cle: 'fratrie', g: 'tout', qualites: true, repos: 14 }, { t: 'L’atelier', cle: 'atelier', g: 'tout' }, { t: 'Le salon', cle: 'salon', g: 'tout', qualites: true, repos: 14 },
        { t: 'Les cousines', cle: 'cousines', g: 'tout' }, { spectacle: { t: 'Le cinéma' }, suivant: { t: 'Numéro suivant' }, quitter: null, n: 4, nom: 'le petit cinéma', cle: 'cinema' } ] } ] },
    { titre: 'La boutique et le refuge', modules: [
      { m: 'boutique', titre: 'La boutique', son: { t: 'Son' }, scenes: [
        { op: 'lieu', lieu: 'seuil', nom: 'la rue', cle: 'rue', g: 'leger' }, { op: 'lieu', lieu: 'grande-salle', nom: 'la grande salle', cle: 'salle', g: 'tout' }, { op: 'point', point: 'recoin-gs-cheminee', nom: 'la cheminée', cle: 'recoin', g: 'rien' },
        { op: 'lieu', lieu: 'grande-salle/gs-comptoir', nom: 'le comptoir', g: 'rien', bonus: true }, { op: 'lieu', lieu: 'jouets', nom: 'les jouets', cle: 'jouets' }, { op: 'point', point: 'recoin-jo-maison', nom: 'la maison de poupée', g: 'rien', bonus: true },
        { op: 'lieu', lieu: 'reserve', nom: 'l’arrière-boutique', cle: 'reserve' }, { op: 'lieu', lieu: 'escalier', nom: 'l’escalier', bonus: true }, { op: 'lieu', lieu: 'menagerie', nom: 'la ménagerie', cle: 'menagerie' },
        { t: 'Plan de la boutique', nom: 'le plan', cle: 'plan', g: 'rien' }, { t: 'Carnet', nom: 'le carnet', cle: 'carnet', g: 'rien', avant: [{ s: '.b-fermer', vite: true }] } ] },
      { m: 'refuge', titre: 'Le refuge vivant', son: { s: '#rf-son', force: true }, scenes: [
        { t: 'Passer à la nuit', nom: 'la nuit', cle: 'nuit', g: 'tout', qualites: true }, { t: 'Revenir au jour', nom: 'le jour', g: 'leger' }, { cible: { s: '#rf-b-village', force: true }, nom: 'le village', cle: 'village' }, { cible: { s: '#rf-b-bauge', force: true }, nom: 'la bauge', cle: 'bauge', bonus: true } ] } ] },
    { titre: 'Les feux d’artifice et le feu', modules: [
      { m: 'artifice', titre: 'Les feux d’artifice', son: { t: 'Son' }, sonGestes: [], scenes: [
        { ici: true, nom: 'une bombe simple, avant', cle: 'simple', g: 'rien', xy: [0.5, 0.35] }, { s: '#bFinal', avant: [{ s: '#bReglages' }], nom: 'son en charge : le bouquet final', cle: 'bouquet', g: 'rien', repos: 20 },
        { cible: { xy: [0.5, 0.35], nom: 'une bombe' }, avant: [{ s: '[data-fermer=panneau]', vite: true }], nom: 'une bombe simple, après le bouquet', cle: 'apres', g: 'rien', repos: 7 }, { s: '[data-espace=bac]', nom: 'bac à sable', cle: 'bac', g: 'tout', qualites: true }, { s: '[data-espace=compositeur]', nom: 'compositeur', cle: 'compositeur', g: 'rien', bonus: true } ] },
      { m: 'feu', titre: 'Le feu', son: { s: '#iSon', avant: [{ s: '#bReglages' }] }, scenes: [ { s: '[data-v=foyer]', nom: 'le foyer', cle: 'foyer', g: 'tout' }, { s: '[data-v=front]', nom: 'le front', cle: 'front' }, { s: '[data-v=boule]', nom: 'la boule', cle: 'boule' } ] } ] },
    { titre: 'Les Abysses, Astéria, Nimbus', modules: [
      { m: 'abysses', titre: 'Les abysses', son: { t: 'Son du bathyscaphe' }, scenes: [
        { ici: true, nom: 'la plongée', cle: 'plongee', g: 'tout', repos: 8 }, { t: 'Suivant', nom: 'site suivant', cle: 'suivant' }, { t: 'Voyage féerique', nom: 'voyage féerique', cle: 'feerie', g: 'rien', repos: 12 }, { t: 'Allumer ou éteindre les phares', nom: 'les phares', g: 'rien', bonus: true } ] },
      { m: 'asteria', titre: 'Astéria', son: { t: 'Activer le son' }, scenes: [
        { t: 'Destination suivante', nom: 'première destination', cle: 'destination', g: 'tout' }, { t: 'Destination suivante', nom: 'deuxième destination' }, { t: 'Destination suivante', nom: 'troisième destination', bonus: true }, { t: 'Voyage40 min', nom: 'le voyage', cle: 'voyage', g: 'rien', repos: 12 } ] },
      { m: 'nimbus', titre: 'Nimbus', son: { t: 'Son' }, scenes: [
        { ici: true, nom: 'le ciel', cle: 'ciel', g: 'tout' }, { t: 'La marée des méduses', avant: [{ s: '[data-open=scenes]' }], nom: 'la marée des méduses', cle: 'meduses' }, { t: 'Foudre', nom: 'la foudre', cle: 'foudre', g: ['rafale'] }, { t: 'Aube claire', avant: [{ s: '[data-open=scenes]' }], nom: 'aube claire', bonus: true } ] },
      { m: 'egide', titre: 'Égide', son: { s: '#snd' }, scenes: [ { ici: true, nom: 'la sphère', cle: 'egide', g: 'tout' }, { s: '#home', nom: 'les salles', cle: 'salles', g: 'rien' } ] } ] },
    { titre: 'Résonance et la cymatique', modules: [
      { m: 'resonance', titre: 'Résonance', son: { t: 'Lecture' }, scenes: [ { ici: true, nom: 'écouter', cle: 'ecouter', g: 'tout', repos: 10 }, { t: 'Visions', nom: 'visions', cle: 'visions', g: 'rien' }, { s: '[data-espace=eclairer]', nom: 'éclairer', cle: 'eclairer' }, { s: '[data-espace=jouer]', nom: 'jouer', cle: 'jouer', bonus: true } ] },
      { m: 'cymatique', titre: 'La Note qu’on peut ramasser', son: { t: 'Frapper' }, scenes: [ { s: '[data-banc=plaque]', nom: 'plaque', cle: 'plaque', g: 'tout' }, { s: '[data-banc=cuve]', nom: 'cuve', cle: 'cuve' }, { s: '[data-banc=verre]', nom: 'verres', cle: 'verres' }, { s: '[data-banc=flammes]', nom: 'flammes' }, { s: '[data-banc=concert]', nom: 'concert', cle: 'concert', bonus: true } ] } ] },
    { titre: 'Les bêtes : araignées, fourmis, aquarelle', modules: [
      { m: 'arachnofolies', titre: 'Arachnofolies', son: { t: 'Activer le son' }, scenes: [ { t: 'Épeire diadème', cle: 'epeire', g: 'tout' }, { t: 'Plongée sur les perles', nom: 'les perles', cle: 'perles', g: 'rien' }, { s: '[data-mode=chantier]', nom: 'chantier', cle: 'chantier' }, { s: '[data-mode=harpe]', nom: 'harpe', cle: 'harpe' } ] },
      { m: 'fourmiliere', titre: 'La Fourmilière', son: { t: 'Activer le son' }, scenes: [ { t: 'Le grand terrain d’Europe', cle: 'terrain', g: 'tout' }, { s: '[data-vue=coupe]', nom: 'la coupe', cle: 'coupe' }, { t: 'Nuit des phéromones', cle: 'nuit' }, { t: 'Vitesse 10×', nom: 'vitesse ×10', g: 'rien', bonus: true } ] },
      { m: 'aquareve', titre: 'Aquarêve', scenes: [ { s: '[data-scene=martin]', avant: [{ s: '#btn-carnet', vite: true }], apres: [{ s: '#yesPage', vite: true }], nom: 'le martin-pêcheur', cle: 'peindre', g: 'rien', repos: 14 }, { t: 'Peindre librement', avant: [{ s: '#btn-carnet', vite: true }, { s: '#yesPage', vite: true }], apres: [{ s: '#yesPage', vite: true }], nom: 'peindre', cle: 'pinceau', g: 'tout' } ] } ] },
    { titre: 'Les microscopes, le laboratoire, les moisissures', modules: [
      { m: 'microcosmes', titre: 'Microcosmes', sonApres: true, son: { s: '#b-son' }, scenes: [ { t: 'Loupe binoculaire', cle: 'loupe', g: 'tout' }, { t: 'Microscope droit', avant: [{ s: '#b-retour', vite: true }], cle: 'droit' }, { t: 'Microscope électronique à balayage', avant: [{ s: '#b-retour', vite: true }], nom: 'balayage', cle: 'balayage' }, { spectacle: { s: '#p-voyage' }, avant: [{ s: '#b-retour', vite: true }], n: 3, nom: 'voyage', bonus: true } ] },
      { m: 'laboratoire', titre: 'Laboratoire', sonApres: true, son: { s: '#b-son' }, scenes: [ { t: 'Le laboratoire', cle: 'labo', g: 'tout' }, { t: 'Le labo du savant fou', avant: [{ s: '#b-retour', vite: true }], cle: 'fou' }, { t: 'À la maison', avant: [{ s: '#b-retour', vite: true }], cle: 'maison', bonus: true } ] },
      { m: 'cultures', titre: 'Cultures', sonApres: true, son: { s: '#b-son' }, scenes: [ { t: 'Moisissures', cle: 'moisissures', g: 'tout' }, { t: 'Cultures de cellules', avant: [{ s: '#b-retour', vite: true }], cle: 'cellules' }, { t: 'Bactéries sur gélose', avant: [{ s: '#b-retour', vite: true }], cle: 'bacteries', bonus: true } ] } ] },
    { titre: 'Le mycélium, le ferrofluide, la lumière', modules: [
      { m: 'mycelium', titre: 'Le Mycélium', son: { s: '#tSound', avant: [{ s: '[data-tab=options]' }] }, scenes: [ { ici: true, nom: 'la colonie', cle: 'colonie', g: 'tout', qualites: true }, { s: '[data-lieu=combat]', avant: [{ s: '[data-tab=lieux]' }], nom: 'le combat', cle: 'combat' }, { s: '[data-lieu=foret]', avant: [{ s: '[data-tab=lieux]' }], nom: 'la forêt souterraine', cle: 'foret' }, { s: '[data-lieu=reverie]', avant: [{ s: '[data-tab=lieux]' }], nom: 'la rêverie', cle: 'reverie' } ] },
      { m: 'ferrofluide', titre: 'Le Hérisson liquide', son: { s: '#tSound', avant: [{ s: '[data-tab=options]' }] }, scenes: [ { t: 'La Table', cle: 'table', g: 'tout', qualites: true }, { t: 'Forêt de pointes', avant: [{ s: '[data-tab=scenes]' }], cle: 'pointes' }, { t: 'Le Ballet', cle: 'ballet', repos: 10 }, { t: 'Néon irisé', avant: [{ s: '[data-tab=lumiere]' }], nom: 'néon irisé', bonus: true } ] },
      { m: 'lumiere', titre: 'Lumière', scenes: [ { ici: true, nom: 'l’atelier', cle: 'atelier', g: 'leger' }, { t: 'Console', cle: 'console' }, { t: 'Laser', cle: 'laser' }, { t: 'Spectacles', cle: 'spectacles', g: 'rien', bonus: true } ] } ] },
    { titre: 'La lampe à lave, le sable, le graveur, Sillage', modules: [
      { m: 'lave', titre: 'La lampe à lave', son: { s: '#iSon', avant: [{ s: '#bReglages' }] }, scenes: [ { s: '[data-v=lampe]', nom: 'la lampe', cle: 'lampe', g: 'tout' }, { s: '[data-v=nappe]', nom: 'la nappe', cle: 'nappe' }, { s: '[data-v=boule]', nom: 'la boule', bonus: true }, { s: '[data-v=psyche]', nom: 'Psyché', cle: 'psyche', bonus: true } ] },
      { m: 'sable', titre: 'Le sable', son: { s: '#iSon', avant: [{ s: '#bReglages' }] }, sonGestes: ['lent'], scenes: [ { s: '[data-v=dunes]', nom: 'les dunes', cle: 'dunes', g: 'tout' }, { s: '[data-v=archipel]', nom: 'l’archipel', cle: 'archipel' } ] },
      { m: 'graveur', titre: 'Le Graveur à deux mains', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [ { t: 'Pendules', s: '.e-onglet', cle: 'pendules', g: 'tout' }, { t: 'Compas', s: '.e-onglet', cle: 'compas' }, { t: 'Fils', s: '.e-onglet', bonus: true }, { t: 'Cuivre', s: '.e-onglet', cle: 'cuivre' }, { t: 'Machine', s: '.e-onglet', cle: 'machine', bonus: true } ] },
      { m: 'sillage', titre: 'Sillage', son: { t: 'Lancer l’écoute' }, scenes: [ { ici: true, nom: 'première vue', cle: 'vue', g: 'leger', repos: 8 }, { t: 'Vue suivante', nom: 'vue suivante' }, { t: 'Vue suivante', nom: 'troisième vue', bonus: true } ] } ] },
  ];
  window.VOYAGES_PARCOURS.forEach((p, i) => { p.n = i + 1; });
})();
