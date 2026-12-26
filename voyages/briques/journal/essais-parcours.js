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
     deja : true → bouton absent = la scène est arrivée toute seule (la fratrie, au bout de 24 s) : on la mesure quand même
     toujours : true → les cibles `avant` sont touchées même si la cible est déjà dans la page (elle y est, mais sous une fiche)
     qualites : true → après ses questions, la scène est mesurée à trois réglages (moyenne, haute ; moyenne ×0,75) · repos : secondes · bonus : true
     preuve : sélecteur qui doit être visible après le toucher (delai en ms, echec : le mot du rapport), sinon l'étape est « introuvable » et ses
     questions sont sautées · regler : { s, v }, un curseur posé à cette valeur après le toucher
   Une comparaison : { flou: true } (avec puis sans backdrop-filter) ou { muet: true } (avec puis sans l'analyse du journal), sur la scène
     affichée ; avant : cibles qui ouvrent le menu vitré, apres : cibles qui le referment. La qualité est figée le temps de la mesure.
   Un spectacle : { spectacle: cible de départ, suivant, quitter, n : tableaux regardés (10 s chacun) }
   La boutique : op 'lieu' (lieu) et 'point' (point : objet du décor).
   Le nom d'un bouton a changé ? L'étape est notée « introuvable » et le parcours continue. Contrôle : node verif-essais.mjs blanc. */
(function () {
  'use strict';
  const ONGLET = '[role=tab]';
  /* Fracas, un tir : où toucher, combien de temps regarder ; à compléter par cle (avant : réglages du canon à toucher ; regler : { s, v } pour un curseur ; preuve : ce qui doit apparaître) */
  const TIR = (cle, nom, plus) => Object.assign({ cible: { xy: [0.935, 0.855], nom: 'BIM' }, nom, cle, g: 'rien', repos: 10 }, (([munition, plateau, inclinaison, puissance, ...effets]) => ({ tir: { munition, plateau, inclinaison, puissance }, preuve: effets.map((x) => 'body[data-vj-tir~="' + x + '"]').join(','), delai: 20000, echec: 'le tir n’a pas produit son effet' }))({
    tir1: ['boule', -16, 24, 0.75, 'casse', 'eclate'], tir3: ['neige', -11, 36, 0.4, 'gel'], tir8: ['boule', -8, 18, 0.5, 'explose', 'eclabousse'], tir10: ['enclume', 8, 32, 0.75, 'sonne', 'casse'], tirarma: ['bombe', -12, 12, 0.6, 'explose'] }[cle]), plus);
  /* Paillasse & Compagnie, un geste : joué par les appels du module (essais.js, ordre « labo »), la scène n'est mesurée que s'il a eu lieu */
  const LABO = (faire, nom, plus) => Object.assign({ ici: true, nom, cle: faire, labo: { faire, max: 40000 }, preuve: 'body[data-vj-labo="' + faire + '"]', echec: 'l’effet n’a pas eu lieu', g: 'leger' }, plus);
  window.VOYAGES_PARCOURS = [
    { titre: 'Les Îles et l’Herbier', modules: [
      { m: 'iles', titre: 'Les Îles de la casserole', son: { t: 'Son :', avant: [{ t: 'Plus' }] }, scenes: [
        { t: 'L’île', s: ONGLET, cle: 'ile', g: 'tout', qualites: true }, { flou: true, avant: [{ t: 'Départs' }] }, { muet: true }, { t: 'Temps', cle: 'temps' }, { t: 'Archipel', cle: 'archipel', g: 'tout' }, { t: 'La Terre', cle: 'terre', bonus: true }, { t: 'Casserole', cle: 'casserole' },
        { spectacle: { t: 'Le grand voyage des îles' }, n: 4, nom: 'grand voyage' } ] },
      { m: 'herbier', titre: 'L’Herbier de l’infini', son: { t: 'Son' }, scenes: [
        { ici: true, nom: 'plongée', cle: 'plongee', g: 'rien', repos: 14 }, { t: 'Explorer', cle: 'explorer', g: 'tout', qualites: true, deja: true }, // deux doigts pendant la plongée : on explore déjà, le bouton n'est plus là
        { s: '[data-id=fougere]', avant: [{ t: 'Ateliers' }], nom: 'la fougère', cle: 'ateliers' }, { s: '[data-id=flamme]', avant: [{ t: 'Ateliers' }], nom: 'les flammes', bonus: true }, { s: '[data-id=chou]', avant: [{ t: 'Ateliers' }], nom: 'le romanesco', bonus: true } ] } ] },
    { titre: 'Le Cristal et le sirop', modules: [
      { m: 'cristal', titre: 'Le Cristal', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [
        { t: 'Flocon', s: ONGLET, cle: 'flocon', g: 'tout', qualites: true }, { t: 'Vitre', s: ONGLET, cle: 'vitre', g: 'tout' }, { t: 'Cuve', s: ONGLET, cle: 'cuve' }, { t: 'Pierres', s: ONGLET, cle: 'pierres' }, { t: 'Jardin', s: ONGLET, cle: 'jardin' },
        { t: 'Lanterne', s: ONGLET, cle: 'lanterne' }, { t: 'Cabane', s: ONGLET, cle: 'cabane', g: 'rien', bonus: true }, { spectacle: { t: 'Un hiver' }, n: 3, nom: 'Un hiver', cle: 'hiver', bonus: true } ] },
      { m: 'sirop', titre: 'La Lettre dans le sirop', son: { t: 'Son :', avant: [{ t: 'Plus de commandes' }] }, scenes: [
        { t: 'La lettre', s: ONGLET, cle: 'lettre', g: 'tout', qualites: true }, { t: 'Deux lettres', cle: 'deux' }, { t: 'Cuves', cle: 'cuves', g: 'tout' }, { t: 'Presse', cle: 'presse', avant: [{ s: '[aria-label=Fermer]', vite: true }], toujours: true }, { t: 'Livre', cle: 'livre', bonus: true } ] } ] },
    { titre: 'L’Auberge, le Tisserand, les lois', modules: [
      { m: 'auberge', titre: 'L’Auberge des témoins incompatibles', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [
        { t: 'La chambre des deux voyageurs', avant: [{ t: 'Les pièces' }], cle: 'chambre', g: 'tout' }, { t: 'Le masque dans la niche', avant: [{ t: 'Les pièces' }], cle: 'masque' }, { t: 'La table aux miroirs', avant: [{ t: 'Les pièces' }], cle: 'table', bonus: true },
        { t: 'Le bal des apparences', cle: 'bal', g: 'rien', repos: 10 } ] },
      { m: 'chaos', titre: 'Le Tisserand du chaos', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [
        { t: 'Les fils', s: ONGLET, cle: 'fils', g: 'tout', qualites: true }, { t: 'La feuille', cle: 'feuille' }, { t: 'Les étoffes', cle: 'etoffes' }, { spectacle: { t: 'Le défilé des matières' }, n: 2, nom: 'défilé' } ] },
      { m: 'lois', titre: 'L’Aquarium des lois minuscules', son: { t: 'Son :', avant: [{ t: 'Plus de commandes' }] }, scenes: [
        { t: 'Ménagerie', cle: 'menagerie', g: 'tout' }, { t: 'Jardin', cle: 'jardin' }, { t: 'Damier', cle: 'damier' }, { t: 'Destins', cle: 'destins', bonus: true } ] } ] },
    { titre: 'La Cathédrale, l’Eau, la Ruche', modules: [
      { m: 'kaleidoscope', titre: 'La Cathédrale de poche', son: { t: 'Son ou silence' }, scenes: [
        { t: 'Tube', cle: 'tube', g: 'tout', qualites: true }, { muet: true }, { t: 'Nef', cle: 'nef' }, { t: 'Lanterne', cle: 'lanterne' }, { t: 'Bain', cle: 'bain', bonus: true }, { t: 'Néon', cle: 'neon', bonus: true } ] },
      { m: 'eau', titre: 'L’Eau', son: { t: 'Son de la nature' }, scenes: [
        { t: 'Regarder', cle: 'regarder', g: 'tout', qualites: true }, { flou: true, avant: [{ t: 'Façonner' }], apres: [{ t: 'Regarder' }] }, { t: 'Façonner', cle: 'faconner' }, { t: 'Lieux', cle: 'lieux', bonus: true }, { t: 'Mesurer', cle: 'mesurer', bonus: true } ] },
      { m: 'ruche', titre: 'Ruche', son: { t: 'Son', avant: [{ s: '#ru-ecran .ru-btn', max: 12000 }] }, scenes: [
        { t: 'La fleur', cle: 'fleur', g: 'tout', avant: [{ s: '#ru-ecran .ru-btn', vite: true }] }, { s: '[data-k=fleurs]', nom: 'Fleurs', cle: 'fleurs', g: 'rien', bonus: true }, { t: 'Heures de froid', cle: 'froid', bonus: true } ] } ] },
    { titre: 'Les maladroits', modules: [
      { m: 'maladroits', titre: 'Les maladroits', son: { t: 'Muet' }, scenes: [
        { ici: true, nom: 'le galet seul', cle: 'galet', g: 'leger', repos: 14 }, { t: 'Voir sa fratrie', deja: true, nom: 'la fratrie', cle: 'fratrie', g: 'tout', qualites: true, repos: 14 }, { t: 'L’atelier', cle: 'atelier', g: 'tout' }, { t: 'Le salon', cle: 'salon', g: 'tout', qualites: true, repos: 14 },
        { t: 'Les cousines', cle: 'cousines', g: 'tout' }, { spectacle: { t: 'Le cinéma' }, suivant: { t: 'Numéro suivant' }, quitter: null, n: 4, nom: 'le petit cinéma', cle: 'cinema' } ] } ] },
    { titre: 'La boutique et le refuge', modules: [
      { m: 'boutique', titre: 'La boutique', son: { t: 'Son' }, scenes: [
        { op: 'lieu', lieu: 'seuil', nom: 'la rue', cle: 'rue', g: 'leger' }, { op: 'lieu', lieu: 'grande-salle', nom: 'la grande salle', cle: 'salle', g: 'tout' }, { muet: true }, { op: 'point', point: 'recoin-gs-cheminee', nom: 'la cheminée', cle: 'recoin', g: 'rien' },
        { op: 'lieu', lieu: 'grande-salle/gs-comptoir', nom: 'le comptoir', g: 'rien', bonus: true }, { op: 'lieu', lieu: 'jouets', nom: 'les jouets', cle: 'jouets' }, { op: 'point', point: 'recoin-jo-maison', nom: 'la maison de poupée', g: 'rien', bonus: true },
        { op: 'lieu', lieu: 'reserve', nom: 'l’arrière-boutique', cle: 'reserve' }, { op: 'lieu', lieu: 'escalier', nom: 'l’escalier', bonus: true }, { op: 'lieu', lieu: 'menagerie', nom: 'la ménagerie', cle: 'menagerie' },
        { t: 'Plan de la boutique', nom: 'le plan', cle: 'plan', g: 'rien' }, { t: 'Carnet', nom: 'le carnet', cle: 'carnet', g: 'rien', avant: [{ s: '.b-fermer', vite: true }] } ] },
      { m: 'refuge', titre: 'Le refuge vivant', son: { s: '#rf-son', force: true }, scenes: [
        { t: 'Passer à la nuit', nom: 'la nuit', cle: 'nuit', g: 'tout', qualites: true }, { t: 'Revenir au jour', nom: 'le jour', g: 'leger' }, { cible: { s: '#rf-b-village', force: true }, nom: 'le village', cle: 'village' }, { cible: { s: '#rf-b-bauge', force: true }, nom: 'la bauge', cle: 'bauge', bonus: true } ] } ] },
    { titre: 'Le feu et les feux d’artifice', modules: [
      { m: 'feu', titre: 'Le feu', son: { s: '#iSon', avant: [{ s: '#bReglages' }] }, scenes: [ { s: '[data-v=foyer]', nom: 'le foyer', cle: 'foyer', g: 'tout' }, { s: '[data-v=front]', nom: 'le front', cle: 'front' }, { s: '[data-v=boule]', nom: 'la boule', cle: 'boule' } ] } ,
      { m: 'artifice', titre: 'Les feux d’artifice', son: { t: 'Son' }, sonGestes: [], scenes: [
        { s: '[data-espace=bac]', nom: 'bac à sable', cle: 'bac', g: 'tout', qualites: true },
        { s: '[data-espace=spectacle]', nom: 'une bombe simple, avant', cle: 'simple', g: 'rien', xy: [0.5, 0.35] }, { s: '#bFinal', avant: [{ s: '#bReglages' }], nom: 'son en charge : le bouquet final', cle: 'bouquet', g: 'rien', repos: 20 },
        { cible: { xy: [0.5, 0.35], nom: 'une bombe' }, avant: [{ s: '[data-fermer=panneau]', vite: true }], nom: 'une bombe simple, après le bouquet', cle: 'apres', g: 'rien', repos: 7 }, { s: '[data-espace=compositeur]', nom: 'compositeur', cle: 'compositeur', g: 'rien', bonus: true } ] } ] },
    { titre: 'Les Abysses, Astéria, Nimbus', modules: [
      { m: 'abysses', titre: 'Les abysses', son: { t: 'Son du bathyscaphe' }, scenes: [
        { ici: true, nom: 'la plongée', cle: 'plongee', g: 'tout', repos: 8 }, { t: 'Suivant', nom: 'site suivant', cle: 'suivant' }, { t: 'Voyage féerique', nom: 'voyage féerique', cle: 'feerie', g: 'rien', repos: 12 }, { t: 'Allumer ou éteindre les phares', nom: 'les phares', g: 'rien', bonus: true } ] },
      { m: 'asteria', titre: 'Astéria', son: { t: 'Activer le son' }, scenes: [
        { ici: true, nom: 'le Système solaire', cle: 'systeme', g: 'tout', repos: 8 }, { s: '[data-astre=saturn]', nom: 'Saturne de près', cle: 'saturne', g: 'tout', repos: 8, bonus: true },
        { t: 'Destination suivante', nom: 'première destination', cle: 'destination', g: 'tout' }, { t: 'Destination suivante', nom: 'deuxième destination', bonus: true }, { t: 'Destination suivante', nom: 'troisième destination', bonus: true }, { t: 'Voyage40 min', nom: 'le voyage', cle: 'voyage', g: 'rien', repos: 12 } ] },
      { m: 'nimbus', titre: 'Nimbus', son: { t: 'Son' }, scenes: [
        { ici: true, nom: 'le ciel', cle: 'ciel', g: 'tout' }, { t: 'La marée des méduses', avant: [{ s: '[data-open=scenes]' }], nom: 'la marée des méduses', cle: 'meduses' }, { t: 'Foudre', nom: 'la foudre', cle: 'foudre', g: ['rafale'] }, { t: 'Aube claire', avant: [{ s: '[data-open=scenes]' }], nom: 'aube claire', bonus: true } ] },
      { m: 'egide', titre: 'Égide', son: { s: '#snd' }, scenes: [ { ici: true, nom: 'la sphère', cle: 'egide', g: 'tout' }, { s: '#home', nom: 'les salles', cle: 'salles', g: 'rien' } ] } ] },
    { titre: 'Résonance et la cymatique', modules: [
      { m: 'resonance', titre: 'Résonance', son: { t: 'Lecture' }, scenes: [ { ici: true, nom: 'écouter', cle: 'ecouter', g: 'tout', repos: 10 }, { t: 'Visions', nom: 'visions', cle: 'visions', g: 'rien' }, { s: '[data-espace=eclairer]', nom: 'éclairer', cle: 'eclairer' }, { s: '[data-espace=jouer]', nom: 'jouer', cle: 'jouer', bonus: true } ] },
      { m: 'cymatique', titre: 'La Note qu’on peut ramasser', son: { t: 'Frapper' }, scenes: [ { s: '[data-banc=plaque]', nom: 'plaque', cle: 'plaque', g: 'tout' }, { s: '[data-banc=cuve]', nom: 'cuve', cle: 'cuve' }, { s: '[data-banc=verre]', nom: 'verres', cle: 'verres' }, { s: '[data-banc=flammes]', nom: 'flammes' }, { s: '[data-banc=concert]', nom: 'concert', cle: 'concert', bonus: true } ] } ] },
    { titre: 'Les bêtes : araignées et fourmis', modules: [
      { m: 'arachnofolies', titre: 'Arachnofolies', sonApres: true, son: { t: 'Activer le son' }, scenes: [ { t: 'Épeire diadème', cle: 'epeire', g: 'tout' }, { t: 'Plongée sur les perles', nom: 'les perles', cle: 'perles', g: 'rien' }, { s: '[data-mode=chantier]', nom: 'chantier', cle: 'chantier' }, { s: '[data-mode=harpe]', nom: 'harpe', cle: 'harpe' } ] },
      { m: 'fourmiliere', titre: 'La Fourmilière', son: { t: 'Activer le son' }, scenes: [ { t: 'Le grand terrain d’Europe', cle: 'terrain', g: 'tout' }, { flou: true, avant: [{ s: '#fo-medaillon' }], apres: [{ s: '#fo-acc-fermer' }] }, { s: '[data-vue=coupe]', avant: [{ s: '[data-mode=regarder]', vite: true }], nom: 'la coupe', cle: 'coupe' }, { t: 'Nuit des phéromones', avant: [{ s: '[data-mode=regarder]', vite: true }], cle: 'nuit' }, { t: 'Vitesse 10×', avant: [{ s: '[data-mode=regarder]', vite: true }], nom: 'vitesse ×10', g: 'rien', bonus: true } ] } ] },
    { titre: 'Paillasse & Compagnie : la paillasse et le microscope', modules: [
      { m: 'paillasse', hash: 'paillasse', titre: 'Paillasse & Compagnie', max: 60, son: true, sonGestes: ['lent'], scenes: [
        LABO('goutte', 'la goutte tombe', { qualites: true, repos: 8 }), LABO('givre', 'le givre', { g: 'rien' }), LABO('or', 'la pluie d’or', { repos: 10 }),
        LABO('bleu', 'la bouteille bleue'), LABO('flammes', 'les flammes colorées'), LABO('arbre', 'l’arbre d’argent'),
        LABO('microscope', 'le microscope', { repos: 8 }), LABO('plongee', 'la plongée dans la lame', { repos: 10 }) ] } ] },
    { titre: 'Le mycélium, le ferrofluide, la lumière', modules: [
      { m: 'mycelium', titre: 'Le Mycélium', son: { s: '#tSound', avant: [{ s: '[data-tab=options]' }] }, scenes: [ { ici: true, nom: 'la colonie', cle: 'colonie', g: 'tout', qualites: true }, { flou: true, avant: [{ s: '[data-tab=options]' }], apres: [{ s: '[data-tab=options]' }] }, { s: '[data-lieu=combat]', avant: [{ s: '[data-tab=lieux]' }], nom: 'le combat', cle: 'combat' }, { s: '[data-lieu=foret]', avant: [{ s: '[data-tab=lieux]' }], nom: 'la forêt souterraine', cle: 'foret' }, { s: '[data-lieu=reverie]', avant: [{ s: '[data-tab=lieux]' }], nom: 'la rêverie', cle: 'reverie' } ] },
      { m: 'ferrofluide', titre: 'Le Hérisson liquide', son: { s: '#tSound', avant: [{ s: '[data-tab=options]' }] }, scenes: [ { t: 'La Table', cle: 'table', g: 'tout', qualites: true }, { t: 'Forêt de pointes', avant: [{ s: '[data-tab=scenes]' }], cle: 'pointes' }, { t: 'Le Ballet', cle: 'ballet', repos: 10 }, { t: 'Néon irisé', avant: [{ s: '[data-tab=lumiere]' }], nom: 'néon irisé', bonus: true } ] },
      { m: 'lumiere', titre: 'Lumière', scenes: [ { ici: true, nom: 'l’atelier', cle: 'atelier', g: 'leger' }, { t: 'Console', cle: 'console' }, { t: 'Laser', cle: 'laser' }, { t: 'Spectacles', cle: 'spectacles', g: 'rien', bonus: true } ] } ] },
    { titre: 'La lampe à lave, le sable, le graveur, Sillage', modules: [
      { m: 'lave', titre: 'La lampe à lave', son: { s: '#iSon', avant: [{ s: '#bReglages' }] }, scenes: [ { s: '[data-v=lampe]', nom: 'la lampe', cle: 'lampe', g: 'tout' }, { flou: true, avant: [{ s: '#bReglages' }], apres: [{ s: '#bReglages' }] }, { s: '[data-v=nappe]', nom: 'la nappe', cle: 'nappe' }, { s: '[data-v=boule]', nom: 'la boule', bonus: true }, { s: '[data-v=psyche]', nom: 'Psyché', cle: 'psyche', bonus: true } ] },
      { m: 'sable', titre: 'Le sable', son: { s: '#iSon', avant: [{ s: '#bReglages' }] }, sonGestes: ['lent'], scenes: [ { s: '[data-v=dunes]', nom: 'les dunes', cle: 'dunes', g: 'tout' }, { s: '[data-v=archipel]', nom: 'l’archipel', cle: 'archipel' } ] },
      { m: 'graveur', titre: 'Le Graveur à deux mains', son: { rang: 'Son', avant: [{ s: '[data-id=reglages]' }] }, scenes: [ { t: 'Pendules', s: '.e-onglet', cle: 'pendules', g: 'tout' }, { t: 'Compas', s: '.e-onglet', cle: 'compas' }, { t: 'Fils', s: '.e-onglet', bonus: true }, { t: 'Cuivre', s: '.e-onglet', cle: 'cuivre' }, { t: 'Machine', s: '.e-onglet', cle: 'machine', bonus: true } ] },
      { m: 'sillage', titre: 'Sillage', son: { t: 'Lancer l’écoute' }, scenes: [ { ici: true, nom: 'première vue', cle: 'vue', g: 'leger', repos: 8 }, { t: 'Vue suivante', nom: 'vue suivante' }, { t: 'Vue suivante', nom: 'troisième vue', bonus: true } ] } ] },
    { titre: 'L’Orchestre impossible', modules: [
      { m: 'lutherie', titre: 'L’Orchestre impossible', sonApres: true, son: { t: 'Écoute-le' }, sonGestes: [], scenes: [
        { s: '.lu-objet[aria-label="L’Arche invisible"]', nom: 'L’Arche invisible', cle: 'arche', g: 'tout', qualites: true },
        { s: '.lu-objet[aria-label="Le Grognon"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'Le Grognon', cle: 'grognon' },
        { s: '.lu-objet[aria-label="La Chorale de cailloux"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'La Chorale de cailloux', cle: 'galets' },
        { s: '.lu-objet[aria-label="La Rouleuse de billes"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'La Rouleuse de billes', cle: 'rouleuse', g: 'tout' },
        { s: '.lu-objet[aria-label="La Boîte à musique à percer"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'La Boîte à musique à percer', cle: 'boite' },
        { s: '.lu-objet[aria-label="Les Verres mouillés"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'Les Verres mouillés', cle: 'verres' },
        { s: '.lu-objet[aria-label="Le Carillon des vents"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'Le Carillon des vents', cle: 'carillon' },
        { s: '.lu-objet[aria-label="Le Chœur des ombres"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'Le Chœur des ombres', cle: 'ombres' },
        { s: '.lu-objet[aria-label="La Dompteuse d’orage"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'La Dompteuse d’orage', cle: 'orage' },
        { s: '.lu-objet[aria-label="Le Manège des illusions"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'Le Manège des illusions', cle: 'manege' },
        { s: '.lu-objet[aria-label="La Grimace"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'La Grimace', cle: 'grimace' },
        { cible: { s: '.lu-morceau' }, avant: [{ s: '.lu-retour', vite: true }, { t: 'Petit concert' }], nom: 'le petit concert', cle: 'concert', g: 'rien', repos: 40 } ] } ] },
    { titre: 'Fracas', modules: [
      { m: 'fracas', titre: 'Fracas !', scenes: [
        { ici: true, nom: 'l’écran titre', cle: 'titre', g: 'rien' },
        { s: '.fc-piece[data-niveau="1"]', avant: [{ s: '.fc-e-maison' }, { s: '.fc-b-niveaux' }], toujours: true, nom: 'niveau 1', cle: 'n1' },
        TIR('tir1', 'un tir au niveau 1'),
        { s: '.fc-piece[data-niveau="3"]', avant: [{ s: '.fc-b-niveaux' }], toujours: true, nom: 'niveau 3', cle: 'n3' },
        TIR('tir3', 'un tir au niveau 3'),
        { s: '.fc-piece[data-niveau="8"]', avant: [{ s: '.fc-b-niveaux' }], toujours: true, nom: 'niveau 8', cle: 'n8' },
        TIR('tir8', 'un tir au niveau 8'),
        { s: '.fc-piece[data-niveau="10"]', avant: [{ s: '.fc-b-niveaux' }], toujours: true, nom: 'niveau 10', cle: 'n10' },
        TIR('tir10', 'un tir au niveau 10'),
        { s: '.fc-salles .fc-carte', i: 0, avant: [{ s: '.fc-b-niveaux' }, { s: '.fc-vers-titre' }, { s: '.fc-e-armageddon' }], toujours: true, nom: 'Armageddon', cle: 'armageddon' },
        TIR('tirarma', 'un tir d’Armageddon'),
        { s: '.fc-e-atelier', avant: [{ s: '.fc-b-niveaux' }, { s: '.fc-vers-titre' }], toujours: true, nom: 'l’atelier', cle: 'atelier', g: 'tout' },
        { s: '.fc-seance .fc-actions button', avant: [{ t: 'Quitter l’atelier' }, { s: '.fc-b-niveaux' }, { s: '.fc-vers-titre' }, { s: '.fc-e-cinema' }], toujours: true, nom: 'le cinéma', cle: 'cinema', g: 'rien', repos: 20 } ] } ] },
    { titre: 'Cherche et trouve', modules: [
      { m: 'cherche', titre: 'Le grand livre des trouvailles', scenes: [
        { ici: true, nom: 'le livre', cle: 'livre', g: 'leger', repos: 8 },
        { t: 'Sommaire', s: '.signet', nom: 'le sommaire', cle: 'sommaire', preuve: '.volume:has(> .feuille[hidden]) > .page .sommaire' },
        { s: '.sommaire .mini', i: 0, nom: 'une planche', cle: 'planche', g: 'rien' },
        { s: '.planche .ouvrir', nom: 'un tableau', cle: 'tableau', g: 'tout', qualites: true, preuve: '#tableau.ouvert .bande' },
        { s: '#tableau .indice', nom: 'un indice', cle: 'indice', g: 'rien' },
        { t: 'Les six grands', s: '.signet', avant: [{ s: '#b-livre' }], nom: 'les six grands', cle: 'grands', preuve: '.volume:has(> .feuille[hidden]) > .page .grands' },
        { s: '.tuile', i: 0, nom: 'un grand tableau', cle: 'grand', g: 'tout', preuve: '#tableau.ouvert .bande' } ] } ] },
    { titre: 'La Maison Patatras', modules: [
      { m: 'patatras', titre: 'La Maison Patatras', scenes: [
        { ici: true, nom: 'l’écran titre', cle: 'titre', g: 'rien' },
        { s: '.mp-b', t: 'Entrer', nom: 'la maison en coupe', cle: 'maison', g: 'rien' },
        { s: '.mp-zone.mp-allumee', i: 0, nom: 'une pièce et sa fiche', cle: 'fiche', g: 'rien' },
        { s: '.mp-regarder', nom: 'une machine', cle: 'machine', g: 'rien', repos: 20 },
        { s: '.mp-b', t: 'L’Atelier', avant: [{ s: '.mp-b[aria-label="Retour"]' }], toujours: true, nom: 'l’atelier', cle: 'atelier', g: 'rien' } ] } ] },
    { titre: 'Badaboum & Fils', modules: [
      { m: 'badaboum', titre: 'Badaboum & Fils', scenes: [
        { ici: true, nom: 'l’écran titre', cle: 'titre', g: 'rien' },
        { s: '.bf-btn', t: 'Au boulot', nom: 'le bureau', cle: 'bureau', g: 'rien' },
        { s: '.bf-fiche', i: 0, nom: 'la pose des charges', cle: 'prepa', g: 'tout' },
        { s: '.bf-btn', t: 'Juste regarder', avant: [{ s: '.bf-btn[aria-label="Retour"]' }], toujours: true, nom: 'un chantier qui tombe', cle: 'spectacle', g: 'rien', repos: 20 },
        { s: '.bf-btn', t: 'Chantier libre', avant: [{ s: '.bf-btn[aria-label="Retour"]' }], toujours: true, nom: 'le chantier libre', cle: 'libre', g: 'leger' } ] } ] },
    { titre: 'Le Blob', modules: [
      { m: 'blob', titre: 'Le Blob', son: { t: 'Mettre le son' }, scenes: [
        { ici: true, nom: 'le vivarium', cle: 'vivarium', g: 'leger', repos: 14, qualites: true },
        { s: '.bl-b[aria-label="La main"]', nom: 'malaxer', cle: 'malaxer', g: 'tout' },
        { s: '.bl-scenes button', t: 'Labyrinthe', nom: 'le labyrinthe', cle: 'labyrinthe', g: 'leger', repos: 20 },
        { s: '.bl-scenes button', t: 'Trains', nom: 'les chemins de fer', cle: 'rails', g: 'leger', repos: 14 },
        { s: '.bl-scenes button', t: 'Saint-Flocon', nom: 'Saint-Flocon', cle: 'flocon', g: 'rien', repos: 20 },
        { ici: true, nom: 'la bande-annonce (au bout d’une partie)', cle: 'annonce', g: 'rien', bonus: true } ] } ] },
    { titre: 'La peau du ciel', modules: [
      { m: 'bulles', titre: 'La peau du ciel', scenes: [
        { ici: true, nom: 'la grande bulle', cle: 'bulle', g: 'leger', repos: 14, qualites: true } ] } ] },
    { titre: 'La Compagnie du Grenier', modules: [
      { m: 'grenier', titre: 'La Compagnie du Grenier', son: { s: '#son' }, scenes: [
        { ici: true, nom: 'l’ouverture', cle: 'ouverture', g: 'leger', repos: 14, qualites: true },
        { s: '.outil[data-outil=train]', nom: 'le dépôt', cle: 'depot', g: 'rien' },
        { s: '#toast button', t: 'Le conduire', avant: [{ s: '#poser-train' }, { s: '#toast button', t: 'La plus longue' }], toujours: true, nom: 'conduire', cle: 'conduite', g: 'rien', repos: 12 },
        { s: '.outil[data-outil=voie]', avant: [{ s: '#cond-fermer', vite: true }, { s: '.lieu', t: 'Tapis' }], toujours: true, nom: 'un ovale sur le tapis', cle: 'ovale', g: 'rien' },
        { s: '#toast button', t: 'Le conduire', avant: [{ s: '.outil[data-outil=main]' }, { s: '.lieu', t: 'Table' }, { s: '#folie[aria-pressed=false]', vite: true }, { s: '.outil[data-outil=train]' }, { s: '#poser-train' }, { s: '#toast button', t: 'La plus longue' }], toujours: true, nom: 'un déraillement', cle: 'deraillement', g: 'rien', repos: 10,
          regler: { s: '#manette', v: 170 }, preuve: '#grue.appel', delai: 20000, echec: 'aucun train n’a déraillé' },
        { s: '#df-btn', avant: [{ s: '#cond-fermer', vite: true }, { xy: [0.5, 0.06] }, { s: '#dc-btn' }], toujours: true, nom: 'les défis', cle: 'defi', g: 'rien' },
        { s: '.lieu', t: 'Grenier', avant: [{ s: '#df-fermer', vite: true }, { xy: [0.5, 0.06] }], toujours: true, nom: 'le grenier entier', cle: 'entier', g: 'tout' } ] } ] },
    { titre: 'Aquarêve', modules: [
      { m: 'aquareve', titre: 'Aquarêve', scenes: [
        { s: '[data-scene=martin]', toujours: true, avant: [{ s: '#btn-carnet', vite: true }], apres: [{ s: '#yesPage', vite: true }], nom: 'le martin-pêcheur', cle: 'peindre', g: 'rien', repos: 8,
          preuve: '#c-status', texte: 'achevé', delai: 300000, echec: 'le peintre n’avait pas fini', attend: 'Regarde peindre : les questions viennent quand l’oiseau est fini' },
        { t: 'Peindre librement', toujours: true, avant: [{ s: '#btn-carnet', vite: true }, { s: '#yesPage', vite: true }], apres: [{ s: '#yesPage', vite: true }], nom: 'peindre', cle: 'pinceau', g: 'tout' } ] } ] },
    { titre: 'Paillasse & Compagnie : le reste du labo', modules: [
      { m: 'paillasse', hash: 'paillasse', titre: 'Paillasse & Compagnie', max: 60, son: true, sonGestes: ['lent'], scenes: [
        LABO('console', 'la console électronique', { repos: 8 }),
        LABO('portes', 'l’étuve ouverte'), LABO('pain', 'le pain sorti de l’étuve'), LABO('horloge', 'l’horloge de l’étuve', { g: 'rien', repos: 10 }),
        LABO('lait', 'le lait magique', { repos: 10 }), LABO('tour', 'la tour des densités'), LABO('volcan', 'le volcan', { repos: 8 }),
        LABO('levier', 'le levier du repaire', { g: 'rien', repos: 8 }), LABO('chaudron', 'le chaudron', { g: 'rien', repos: 10 }), LABO('dentifrice', 'le dentifrice géant', { g: 'rien', repos: 10 }) ] } ] },
  ];
  window.VOYAGES_PARCOURS.forEach((p, i) => { p.n = i + 1; });
  /* Mesures du téléphone avec la version 7 (23/12), pour la comparaison du rapport : « module|étape » → [images par seconde au repos,
     pire arrêt à l'arrivée ou au retour, en ms]. null : pas mesuré. */
  window.VOYAGES_REFERENCE = {"iles|ouverture à froid":[13,667],"iles|le son":[31,null],"iles|L’île":[31,98],"iles|L’île · qualité basse ×1":[13,null],"iles|L’île · qualité moyenne ×1":[7.1,null],"iles|L’île · qualité haute ×1":[11,null],"iles|L’île · qualité moyenne ×0,75":[17,null],"iles|L’île · qualité moyenne ×0,5":[30,null],"iles|Temps":[23,585],"iles|Archipel":[8.3,555],"iles|La Terre":[7.1,708],"iles|Casserole":[7.1,948],"iles|grand voyage":[31,1443],"iles|grand voyage · tableau 2":[23,144],"iles|grand voyage · tableau 3":[23,256],"iles|grand voyage · tableau 4":[45,795],"iles|retour à la boutique":[45,1178],"herbier|ouverture à froid":[91,491],"herbier|le son":[45,null],"herbier|plongée":[91,null],"herbier|Explorer":[91,22],"herbier|Explorer · qualité basse ×1":[91,null],"herbier|Explorer · qualité moyenne ×1":[91,null],"herbier|Explorer · qualité haute ×1":[91,null],"herbier|Explorer · qualité moyenne ×0,75":[91,null],"herbier|Explorer · qualité moyenne ×0,5":[91,null],"herbier|la fougère":[91,120],"herbier|les flammes":[47,120],"herbier|le romanesco":[91,676],"herbier|retour à la boutique":[91,426],"cristal|ouverture à froid":[15,917],"cristal|le son":[23,null],"cristal|Flocon":[23,77],"cristal|Flocon · qualité moyenne ×1":[47,null],"cristal|Flocon · qualité moyenne ×0,75":[91,null],"cristal|Flocon · qualité moyenne ×0,5":[91,null],"cristal|Vitre":[15,2772],"cristal|Cuve":[12,1567],"cristal|Pierres":[91,3022],"cristal|Jardin":[13,1790],"cristal|Lanterne":[30,348],"cristal|Cabane":[45,2297],"cristal|Un hiver":[31,633],"cristal|Un hiver · tableau 2":[45,2073],"cristal|Un hiver · tableau 3":[47,55],"cristal|retour à la boutique":[91,851],"sirop|ouverture à froid":[45,688],"sirop|le son":[91,null],"sirop|La lettre":[45,175],"sirop|La lettre · qualité moyenne ×1":[91,null],"sirop|La lettre · qualité moyenne ×0,75":[91,null],"sirop|La lettre · qualité moyenne ×0,5":[91,null],"sirop|Deux lettres":[31,547],"sirop|Cuves":[5,643],"sirop|Presse":[47,1460],"sirop|Livre":[91,157],"sirop|retour à la boutique":[91,437],"auberge|ouverture à froid":[91,1954],"auberge|le son":[91,null],"auberge|La chambre des deux voyageurs":[91,1013],"auberge|Le masque dans la niche":[15,667],"auberge|La table aux miroirs":[91,501],"auberge|Le bal des apparences":[91,88],"auberge|retour à la boutique":[45,1004],"chaos|ouverture à froid":[18,867],"chaos|le son":[18,null],"chaos|Les fils":[15,177],"chaos|Les fils · qualité basse ×1":[18,null],"chaos|Les fils · qualité moyenne ×1":[31,null],"chaos|Les fils · qualité haute ×1":[23,null],"chaos|Les fils · qualité moyenne ×0,75":[31,null],"chaos|Les fils · qualité moyenne ×0,5":[45,null],"chaos|La feuille":[15,338],"chaos|Les étoffes":[15,278],"chaos|défilé":[31,212],"chaos|défilé · tableau 2":[45,55],"chaos|défilé · tableau 3":[13,1364],"chaos|retour à la boutique":[91,368],"lois|ouverture à froid":[91,1264],"lois|le son":[45,null],"lois|Ménagerie":[45,295],"lois|Jardin":[31,163],"lois|Damier":[30,218],"lois|Destins":[45,240],"lois|retour à la boutique":[47,1222],"kaleidoscope|ouverture à froid":[5.9,1746],"kaleidoscope|le son":[31,null],"kaleidoscope|Tube":[23,567],"kaleidoscope|Tube · qualité basse ×1":[11,null],"kaleidoscope|Tube · qualité moyenne ×1":[16,null],"kaleidoscope|Tube · qualité haute ×1":[49,null],"kaleidoscope|Tube · qualité moyenne ×0,75":[11,null],"kaleidoscope|Tube · qualité moyenne ×0,5":[6.3,null],"kaleidoscope|Nef":[49,338],"kaleidoscope|Lanterne":[91,316],"kaleidoscope|Bain":[91,122],"kaleidoscope|Néon":[91,76],"kaleidoscope|retour à la boutique":[91,895],"eau|ouverture à froid":[11,1397],"eau|le son":[23,null],"eau|Regarder":[23,177],"eau|Regarder · qualité basse ×1":[16,null],"eau|Regarder · qualité moyenne ×1":[7.7,null],"eau|Regarder · qualité haute ×1":[12,null],"eau|Regarder · qualité moyenne ×0,75":[13,null],"eau|Regarder · qualité moyenne ×0,5":[15,null],"eau|Façonner":[23,142],"eau|Lieux":[23,122],"eau|Mesurer":[23,110],"eau|retour à la boutique":[91,487],"ruche|ouverture à froid":[91,1091],"ruche|le son":[91,null],"ruche|La fleur":[91,55],"ruche|Fleurs":[91,66],"ruche|Heures de froid":[91,55],"ruche|retour à la boutique":[45,1244],"boutique|le son":[91,null],"boutique|la rue":[45,709],"boutique|la grande salle":[91,66],"boutique|la cheminée":[91,611],"boutique|le comptoir":[91,360],"boutique|les jouets":[91,1015],"boutique|la maison de poupée":[47,666],"boutique|l’arrière-boutique":[45,688],"boutique|l’escalier":[91,698],"boutique|la ménagerie":[45,775],"boutique|le plan":[45,415],"boutique|le carnet":[45,33],"refuge|ouverture à froid":[45,5947],"refuge|le son":[45,null],"refuge|la nuit":[45,44],"refuge|la nuit · qualité basse ×1":[45,null],"refuge|la nuit · qualité moyenne ×1":[45,null],"refuge|la nuit · qualité haute ×1":[31,null],"refuge|la nuit · qualité moyenne ×0,75":[91,null],"refuge|la nuit · qualité moyenne ×0,5":[91,null],"refuge|le jour":[91,11],"refuge|le village":[91,109],"refuge|la bauge":[47,100],"refuge|retour à la boutique":[45,872],"artifice|ouverture à froid":[45,3293],"artifice|le son":[45,null],"artifice|une bombe simple, avant":[91,null],"artifice|son en charge : le bouquet final":[45,33],"artifice|une bombe simple, après le bouquet":[45,65],"abysses|ouverture à froid":[45,1277],"abysses|le son":[45,null],"abysses|la plongée":[45,null],"abysses|site suivant":[30,240],"abysses|voyage féerique":[45,283],"abysses|les phares":[45,130],"abysses|retour à la boutique":[45,862],"asteria|ouverture à froid":[91,1441],"asteria|le son":[91,null],"asteria|première destination":[91,447],"asteria|deuxième destination":[91,284],"asteria|troisième destination":[91,142],"asteria|le voyage":[45,1080],"asteria|retour à la boutique":[1.6,949],"nimbus|ouverture à froid":[30,3361],"nimbus|le son":[31,null],"nimbus|le ciel":[31,null],"nimbus|la marée des méduses":[23,2672],"nimbus|la foudre":[19,176],"nimbus|aube claire":[31,204],"nimbus|retour à la boutique":[7.7,1373],"egide|ouverture à froid":[91,109],"egide|le son":[91,null],"egide|la sphère":[91,null],"egide|les salles":[91,55],"egide|retour à la boutique":[91,1277],"resonance|ouverture à froid":[18,938],"arachnofolies|ouverture à froid":[23,1527],"arachnofolies|le son":[18,null],"arachnofolies|Épeire diadème":[18,294],"arachnofolies|les perles":[18,131],"arachnofolies|chantier":[45,232],"arachnofolies|harpe":[15,458],"arachnofolies|retour à la boutique":[45,916],"fourmiliere|ouverture à froid":[11,4452],"fourmiliere|le son":[22,null],"fourmiliere|Le grand terrain d’Europe":[30,196],"fourmiliere|la coupe":[30,196],"fourmiliere|Nuit des phéromones":[30,151],"fourmiliere|vitesse ×10":[18,217],"fourmiliere|retour à la boutique":[1.2,851],"aquareve|ouverture à froid":[45,856],"aquareve|le martin-pêcheur":[91,98],"aquareve|peindre":[91,155],"aquareve|retour à la boutique":[91,1321],"microcosmes|ouverture à froid":[91,240],"microcosmes|Loupe binoculaire":[91,819],"microcosmes|le son":[91,null],"microcosmes|Microscope droit":[91,851],"microcosmes|balayage":[91,739],"microcosmes|voyage":[91,186],"microcosmes|voyage · tableau 2":[91,306],"microcosmes|voyage · tableau 3":[91,55],"microcosmes|retour à la boutique":[91,502],"laboratoire|ouverture à froid":[91,142],"laboratoire|Le laboratoire":[91,490],"laboratoire|le son":[91,null],"laboratoire|Le labo du savant fou":[91,87],"laboratoire|À la maison":[91,165],"laboratoire|retour à la boutique":[45,765],"cultures|ouverture à froid":[91,109],"cultures|Moisissures":[91,1866],"cultures|le son":[91,null],"cultures|Cultures de cellules":[91,218],"cultures|Bactéries sur gélose":[91,22],"cultures|retour à la boutique":[91,960],"mycelium|ouverture à froid":[47,1005],"mycelium|le son":[45,null],"mycelium|la colonie":[45,null],"mycelium|la colonie · qualité basse ×1":[45,null],"mycelium|la colonie · qualité moyenne ×1":[23,null],"mycelium|la colonie · qualité haute ×1":[16,null],"mycelium|la colonie · qualité moyenne ×0,75":[23,null],"mycelium|la colonie · qualité moyenne ×0,5":[23,null],"mycelium|le combat":[45,371],"mycelium|la forêt souterraine":[91,764],"mycelium|la rêverie":[45,164],"mycelium|retour à la boutique":[45,894],"ferrofluide|ouverture à froid":[31,666],"ferrofluide|le son":[31,null],"ferrofluide|La Table":[45,44],"ferrofluide|La Table · qualité moyenne ×1":[45,null],"ferrofluide|La Table · qualité moyenne ×0,75":[31,null],"ferrofluide|La Table · qualité moyenne ×0,5":[45,null],"ferrofluide|Forêt de pointes":[45,44],"ferrofluide|Le Ballet":[31,88],"ferrofluide|néon irisé":[31,111],"ferrofluide|retour à la boutique":[45,704],"lumiere|ouverture à froid":[91,1091],"lumiere|l’atelier":[91,null],"lumiere|Console":[91,327],"lumiere|Laser":[91,197],"lumiere|Spectacles":[91,132],"lumiere|retour à la boutique":[45,1342],"lave|ouverture à froid":[45,1190],"lave|le son":[45,null],"lave|la lampe":[31,77],"lave|la nappe":[31,111],"lave|la boule":[30,199],"lave|Psyché":[45,132],"lave|retour à la boutique":[91,702],"sable|ouverture à froid":[30,513],"sable|le son":[31,null],"sable|les dunes":[32,153],"sable|l’archipel":[45,55],"sable|retour à la boutique":[91,775],"graveur|ouverture à froid":[31,1146],"graveur|le son":[30,null],"graveur|Pendules":[31,76],"graveur|Compas":[31,1507],"graveur|Fils":[31,1256],"graveur|Cuivre":[23,455],"graveur|Machine":[31,111],"graveur|retour à la boutique":[23,1507],"sillage|ouverture à froid":[23,273],"sillage|le son":[23,null],"sillage|première vue":[15,null],"sillage|vue suivante":[13,1065],"sillage|troisième vue":[23,185],"sillage|retour à la boutique":[45,1462]};
})();
