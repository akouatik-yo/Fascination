/* Voyages · essais automatiques : les parcours (données). Lu par essais.js, seulement avec le journal d'essai.
   Un parcours : { n, titre, modules: [ … ] }, dix minutes au plus (le robot coupe ; il saute d'abord les étapes `bonus`).
   Rangés du plus utile au moins utile ; le premier, « L’essentiel », suffit s'il n'en fait qu'un.
   Un module : { m: dossier, hash, titre, son, scenes: [ … ] }
     sonApres : true, le son s'allume après la première scène (son bouton n'existe qu'une fois entré)
     son : le bouton à toucher pour l'entendre (sans effet s'il sonne déjà) ; true : rien à toucher ; sonGestes : gestes joués pendant l'écoute
     sansBilan / sansQuestions : true, pas de carte « Tu y reviendrais ? » / aucune question (démarrages et séries)
     nomOuverture : nom de l'étape d'ouverture (pour comparer « au début » et « à la fin ») · repos : secondes de repos à l'ouverture
     verifAttente : true, l'écran d'attente est mesuré (durée, image) et le robot vérifie qu'il attend le toucher
   Une scène : une cible, puis 6 s de repos mesuré, puis des gestes.
     t : texte ou nom du bouton · s : sélecteur · i : rang (0, 1, 2…) quand plusieurs répondent · xy : [u, v] un point de l'écran (0 à 1)
     (dans le panneau « Réglages » commun, { rang: 'Son' } désigne le bouton de cette ligne) · force : true, touché même s'il est invisible
     ici : true, sans rien toucher · avant : [cibles] à toucher d'abord (panneau, menu) · nom, cle (la clé relie aux questions d'essais-questions.js)
     g : 'tout' (glissé lent et vif, pincement, appui long, rafale), 'leger' (les deux glissés, par défaut), 'rien', ou une liste
     deja : true → bouton absent = la scène est arrivée toute seule · toujours : true → les cibles `avant` sont touchées même si la cible est déjà là
     qualites : true → après ses questions, la scène est mesurée à trois réglages · repos : secondes · bonus : true
     preuve : sélecteur qui doit être visible après le toucher (delai en ms, echec : le mot du rapport), sinon l'étape est « introuvable » et ses
     questions sont sautées · regler : { s, v }, un curseur posé à cette valeur après le toucher
     appel : { de: 'bulles' | 'asteria' | 'fracas' | 'labo' | 'murmuration', … } quand il n'y a pas de bouton à viser : le module est appelé (essais.js, ordre « appel »)
   Une comparaison : { flou: true } (avec puis sans backdrop-filter) ou { muet: true } (avec puis sans l'analyse du journal).
   Un spectacle : { spectacle: cible de départ, suivant, quitter, n : tableaux regardés (10 s chacun) }
   La boutique : op 'lieu' (lieu), 'point' (point : objet du décor), 'entree' (lieu, point, vers : { m, hash } : toucher l'objet puis « Entrer »).
   VOYAGES_REFERENCES : « module|nom de l'étape » → l'ancienne valeur connue, reprise dans le rapport à côté de la nouvelle.
   Le nom d'un bouton a changé ? L'étape est notée « introuvable » et le parcours continue. Contrôle : node verif-essais.mjs blanc. */
(function () {
  'use strict';
  const ONGLET = '[role=tab]';
  /* Paillasse & Compagnie, un geste : joué par les appels du module (essais.js, ordre « labo »), la scène n'est mesurée que s'il a eu lieu */
  const LABO = (faire, nom, plus) => Object.assign({ ici: true, nom, cle: faire, labo: { faire, max: 40000 }, preuve: 'body[data-vj-labo="' + faire + '"]', echec: 'l’effet n’a pas eu lieu', g: 'leger' }, plus);
  /* un lieu ou un essai ouvert par les appels du module */
  const APPEL = (de, nom, o, plus) => Object.assign({ ici: true, nom, cle: nom, appel: Object.assign({ de }, o), echec: 'le lieu ne s’est pas ouvert', g: 'leger' }, plus);
  const BULLES = (lieu, essai, nom, plus) => APPEL('bulles', nom, { lieu, essai }, plus);
  const LUCIOLES = (nom, faire, plus) => APPEL('lucioles', nom, { faire }, Object.assign({ g: 'rien' }, faire ? { ici: false, cible: { xy: [0.5, 0.5], nom }, delai: 12000, echec: 'la nuit n’a pas répondu au toucher' } : {}, plus));
  const ASTRE = (nom, astre, alt, plus) => APPEL('asteria', nom, { astre, alt, max: 40000 }, plus);
  /* Fracas : un niveau ouvert par son nom, puis un tir avec la charge et les réglages du niveau ; « le tir part » est la preuve */
  const NIVEAU = (id, nom, plus) => APPEL('fracas', nom, { niveau: id, max: 40000 }, Object.assign({ g: 'rien', repos: 5 }, plus));
  const TIR = (nom, plus) => Object.assign({ cible: { xy: [0.935, 0.855], nom: 'BIM' }, nom, cle: nom, g: 'rien', repos: 8, tir: {}, preuve: 'body[data-vj-tir~="tir"],body[data-vj-tir~="arme"]', delai: 15000, echec: 'le tir n’est pas parti' }, plus);
  const DEMARRE = (m, titre, plus) => Object.assign({ m, titre, sansBilan: true, sansQuestions: true, scenes: [] }, plus);
  /* jamais remesuré : une ouverture courte, puis la ou les scènes les plus lourdes */
  const LOURD = (m, titre, scenes, plus) => DEMARRE(m, titre, Object.assign({ repos: 4, scenes: scenes.map((s) => Object.assign({ repos: 8 }, s)) }, plus));

  const BULLES_SON = { s: '#son' };
  const ASTERIA_SON = { t: 'Activer le son' };
  const LABO_M = (scenes, plus) => Object.assign({ m: 'paillasse', hash: 'paillasse', titre: 'Paillasse & Compagnie', max: 60, scenes }, plus);

  window.VOYAGES_PARCOURS = [
    { titre: 'L’essentiel', minutes: 12, modules: [
      { m: 'bulles', titre: 'La peau du ciel', son: BULLES_SON, sonGestes: ['rafale'], sansBilan: true, scenes: [
        BULLES('bulle', 'dedans', 'dedans la bulle', { repos: 8 }), BULLES('gel', 'à demi prise', 'le gel', { repos: 8 }),
        BULLES('sculptures', 'le cube, films qui se rééquilibrent', 'le cube de savon'), BULLES('defouloir', 'défouloir : dix doigts', 'le défouloir, dix doigts') ] },
      /* une minute au plus pour chacun des nouveaux ; un module absent de l'application est noté « absent » et passé */
      { m: 'murmuration', titre: 'La murmuration', repos: 3, sansBilan: true, sansQuestions: true, scenes: [
        APPEL('murmuration', 'le marais au couchant', { lieu: 'marais' }, { repos: 12, g: 'rien' }), APPEL('murmuration', 'voler avec eux', { lieu: 'marais', vol: true }, { repos: 10, g: 'rien' }) ] },
      { m: 'lucioles', titre: 'Les lucioles', repos: 3, sansBilan: true, scenes: [
        LUCIOLES('la vallée', null, { repos: 3 }), { s: '#lieux [data-lieu=arbre]', nom: 'l’arbre-phare', g: 'rien', repos: 16 } ] },
      { m: 'phare', titre: 'Le phare', repos: 4, sansBilan: true, sansQuestions: true, scenes: [
        { s: '#ph-ui nav button', t: 'La mer', nom: 'la mer', g: 'rien', repos: 8 }, { s: '#ph-ui nav button', t: 'La lanterne', nom: 'la lanterne', g: 'rien', repos: 8 } ] },
      { m: 'rouages', titre: 'Le Temps des rouages', repos: 20, sansBilan: true, sansQuestions: true, scenes: [
        { s: '#ro-ui nav button', t: 'Éclater', nom: 'l’horloge éclatée', g: 'rien', repos: 8 } ] },
      { m: 'asteria', titre: 'Astéria', sansBilan: true, scenes: [
        ASTRE('Soleil de près', 'star-g', 0.4, { repos: 10 }), ASTRE('Saturne et ses anneaux', 'saturn', 1.1), ASTRE('Jupiter', 'jupiter', 0.6, { g: 'rien' }) ] },
      { m: 'fracas', titre: 'Fracas !', scenes: [
        NIVEAU('curling', 'chapitre 5, curling'), TIR('tir au chapitre 5'), NIVEAU('ar-piece-montee', 'Armageddon : la pièce montée', { repos: 8 }), TIR('tir d’Armageddon 1') ] },
      LABO_M([ LABO('microscope', 'le microscope', { repos: 8 }) ], { sansBilan: true, sansQuestions: true }),
      DEMARRE('cymatique', 'La Note qu’on peut ramasser', { scenes: [ { s: '[data-banc=verre]', nom: 'verres', g: 'rien' } ] }),
      DEMARRE('aquareve', 'Aquarêve'),
      DEMARRE('mycelium', 'Le Mycélium') ] },

    { titre: 'La peau du ciel, tous les lieux', modules: [
      { m: 'bulles', titre: 'La peau du ciel', verifAttente: true, son: BULLES_SON, sonGestes: ['rafale'], scenes: [
        BULLES('bulle', 'une seule, immense', 'une bulle immense', { g: 'tout', qualites: true }), BULLES('bulle', 'immense et cinquante', 'immense et cinquante'), BULLES('bulle', 'tout éclate', 'tout éclate', { g: 'rien' }),
        BULLES('bulle', 'fumée et gigognes', 'fumée et gigognes'), BULLES('bulle', 'dedans', 'dedans la bulle', { repos: 8 }),
        BULLES('etabli', null, 'l’établi', { g: 'rien' }), BULLES('ville', 'mousse', 'la ville de savon'), BULLES('ville', 'vitrail', 'le vitrail'),
        BULLES('sculptures', 'les quatre', 'les quatre sculptures', { g: 'rien' }), BULLES('sculptures', 'le cadre', 'le cadre'), BULLES('sculptures', 'les anneaux', 'les anneaux'), BULLES('sculptures', 'le cube, films qui se rééquilibrent', 'le cube de savon'), BULLES('sculptures', 'les deux bulles', 'les deux bulles'),
        BULLES('gel', 'liquide', 'le gel liquide'), BULLES('gel', 'à demi prise', 'le gel', { repos: 8 }), BULLES('gel', 'prise', 'le gel pris'),
        BULLES('defouloir', 'défouloir : mousse au repos', 'le défouloir au repos'), BULLES('defouloir', 'défouloir : dix doigts', 'le défouloir, dix doigts'),
        BULLES('geantes', 'tunnel', 'la géante en tunnel'), BULLES('geantes', 'détachée', 'la géante détachée', { g: 'tout' }) ] } ] },

    { titre: 'Astéria : le Système solaire et la Fabrique', modules: [
      { m: 'asteria', titre: 'Astéria', son: ASTERIA_SON, scenes: [
        APPEL('asteria', 'le Système solaire', {}, { g: 'tout', repos: 8 }),
        ASTRE('Soleil de près', 'star-g', 0.4, { repos: 10, g: 'tout' }), ASTRE('Jupiter', 'jupiter', 0.6, { repos: 8 }), ASTRE('Saturne et ses anneaux', 'saturn', 1.1, { g: 'tout', repos: 8 }),
        ASTRE('la Terre', 'earth', 1.9), ASTRE('la Lune', 'moon', 0.35), ASTRE('Mars', 'mars', 0.35), ASTRE('Io', 'io', 0.6, { g: 'rien' }), ASTRE('Europe', 'europa', 0.6, { g: 'rien' }), ASTRE('Titan', 'titan', 0.6, { g: 'rien' }), ASTRE('Encelade', 'enceladus', 0.6, { g: 'rien' }), ASTRE('Triton', 'triton', 0.6, { g: 'rien' }),
        APPEL('asteria', 'la ceinture de Kuiper', { ua: 45 }), APPEL('asteria', 'le nuage d’Oort', { D: 1700 }),
        APPEL('asteria', 'la Fabrique', { scene: 'fabrique' }, { repos: 10, g: 'tout' }) ] } ] },

    { titre: 'Fracas : les huit chapitres', modules: [
      { m: 'fracas', titre: 'Fracas !', scenes: [
        APPEL('fracas', 'le livre des chapitres', { plan: true }, { g: 'rien' }),
        NIVEAU('anniversaire', 'chapitre 1, la fête'), TIR('tir au chapitre 1'), NIVEAU('tartine', 'chapitre 2, la cuisine'), TIR('tir au chapitre 2'),
        NIVEAU('canard', 'chapitre 3, la salle de bains'), TIR('tir au chapitre 3'), NIVEAU('chevalier', 'chapitre 4, la foire'), TIR('tir au chapitre 4'),
        NIVEAU('curling', 'chapitre 5, curling'), TIR('tir au chapitre 5'), NIVEAU('piano', 'chapitre 6, le laboratoire'), TIR('tir au chapitre 6'),
        NIVEAU('train', 'chapitre 7, le grenier'), TIR('tir au chapitre 7'), NIVEAU('souffleur', 'chapitre 8, le théâtre'), TIR('tir au chapitre 8'),
        NIVEAU('ag-pyramide', 'agilité : la table des fragiles'), TIR('tir d’agilité'),
        NIVEAU('ar-piece-montee', 'Armageddon : la pièce montée', { repos: 8 }), TIR('tir d’Armageddon 1'),
        NIVEAU('ar-final', 'Armageddon : tout doit disparaître', { repos: 8 }), TIR('tir d’Armageddon 2') ] } ] },

    { titre: 'Les ouvertures corrigées depuis la version 10', modules: [
      { m: 'cymatique', titre: 'La Note qu’on peut ramasser', sansBilan: true, scenes: [ { s: '[data-banc=plaque]', nom: 'plaque', g: 'rien' }, { s: '[data-banc=verre]', nom: 'verres' }, { s: '[data-banc=concert]', nom: 'concert' } ] },
      { m: 'aquareve', titre: 'Aquarêve', sansBilan: true, scenes: [ { t: 'Peindre librement', toujours: true, avant: [{ s: '#btn-carnet', vite: true }, { s: '#yesPage', vite: true }], apres: [{ s: '#yesPage', vite: true }], nom: 'peindre', g: 'tout' } ] },
      { m: 'resonance', titre: 'Résonance', sansBilan: true, scenes: [ { t: 'Visions', nom: 'visions', g: 'rien' }, { s: '[data-espace=eclairer]', nom: 'éclairer' } ] },
      { m: 'iles', titre: 'Les Îles de la casserole', sansBilan: true, scenes: [ { t: 'Temps', nom: 'Temps', g: 'rien' }, { t: 'Archipel', nom: 'Archipel' } ] },
      { m: 'blob', titre: 'Le Blob', sansBilan: true, scenes: [ { ici: true, nom: 'le vivarium', g: 'leger', repos: 8 }, { s: '.bl-scenes button', t: 'Saint-Flocon', nom: 'Saint-Flocon', g: 'rien', repos: 12 } ] },
      { m: 'badaboum', titre: 'Badaboum & Fils', sansBilan: true, scenes: [
        { s: '.bf-btn', t: 'Au boulot', nom: 'le bureau', g: 'rien' }, { s: '.bf-fiche', i: 0, nom: 'la pose des charges' },
        { s: '.bf-btn', t: 'Juste regarder', avant: [{ s: '.bf-btn[aria-label="Retour"]' }], toujours: true, nom: 'un chantier qui tombe', g: 'rien', repos: 15 } ] },
      { m: 'fourmiliere', titre: 'La Fourmilière', sansBilan: true, scenes: [ { t: 'Le grand terrain d’Europe', nom: 'le terrain', g: 'tout', repos: 8 } ] } ] },

    { titre: 'Les sons refaits', modules: [
      { m: 'resonance', titre: 'Résonance', son: { t: 'Lecture' }, sansBilan: true, scenes: [] },
      { m: 'herbier', titre: 'L’Herbier de l’infini', son: { t: 'Son' }, sansBilan: true, scenes: [ { ici: true, nom: 'la plongée', g: 'rien', repos: 12 } ] },
      { m: 'cymatique', titre: 'La Note qu’on peut ramasser', son: { t: 'Frapper' }, sansBilan: true, scenes: [] },
      { m: 'mycelium', titre: 'Le Mycélium', son: { s: '#tSound', avant: [{ s: '[data-tab=options]' }] }, sansBilan: true, scenes: [ { s: '[data-lieu=reverie]', avant: [{ s: '[data-tab=lieux]' }], nom: 'la rêverie' } ] },
      { m: 'ferrofluide', titre: 'Le Hérisson liquide', son: { s: '#tSound', avant: [{ s: '[data-tab=options]' }] }, sansBilan: true, scenes: [ { t: 'Le Ballet', nom: 'le ballet', repos: 8 } ] },
      { m: 'iles', titre: 'Les Îles de la casserole', son: { t: 'Son :', avant: [{ t: 'Plus' }] }, sansBilan: true, scenes: [ { t: 'L’île', s: ONGLET, nom: 'L’île' } ] },
      LABO_M([ LABO('goutte', 'la goutte tombe'), LABO('volcan', 'le volcan') ], { son: true, sonGestes: ['lent'], sansBilan: true }),
      { m: 'lutherie', titre: 'L’Orchestre impossible', sonApres: true, son: { t: 'Écoute-le' }, sonGestes: [], sansBilan: true, scenes: [ { s: '.lu-objet[aria-label="L’Arche invisible"]', nom: 'L’Arche invisible' } ] } ] },

    { titre: 'Paillasse & Compagnie', modules: [
      LABO_M([
        APPEL('labo', 'la pièce', { lieu: 'piece' }, { repos: 8 }), APPEL('labo', 'la paillasse', { lieu: 'paillasse' }), LABO('goutte', 'la goutte tombe', { repos: 8 }), LABO('or', 'la pluie d’or', { repos: 8 }),
        LABO('microscope', 'le microscope', { repos: 10, g: 'tout' }), LABO('plongee', 'la plongée dans la lame', { repos: 10 }), LABO('console', 'la console électronique'),
        LABO('pain', 'le pain sorti de l’étuve'), LABO('horloge', 'l’horloge de l’étuve', { g: 'rien', repos: 8 }),
        APPEL('labo', 'la cuisine', { lieu: 'cuisine' }), LABO('volcan', 'le volcan', { repos: 8 }),
        APPEL('labo', 'le repaire', { lieu: 'repaire' }, { repos: 8 }), LABO('chaudron', 'le chaudron', { g: 'rien', repos: 8 }), LABO('dentifrice', 'le dentifrice géant', { g: 'rien', repos: 8 }) ]) ] },

    /* dix modules à la suite, puis le même module trois fois : la mémoire monte-t-elle, la tablette chauffe-t-elle ? (ces dix-là n'ont pas été mesurés sur la version 10) */
    { titre: 'Endurance : dix modules à la suite', modules: [
      { m: 'boutique', titre: 'La boutique, au début', sansBilan: true, sansQuestions: true, scenes: [ { op: 'lieu', lieu: 'grande-salle', nom: 'la grande salle (au début)', g: 'rien' } ] },
      DEMARRE('eau', 'L’Eau, au début', { nomOuverture: 'ouverture (au début)', repos: 8 }),
      DEMARRE('cristal', 'Le Cristal'), DEMARRE('sirop', 'La Lettre dans le sirop'), DEMARRE('auberge', 'L’Auberge'), DEMARRE('chaos', 'Le Tisserand du chaos'), DEMARRE('lois', 'L’Aquarium des lois'),
      DEMARRE('kaleidoscope', 'La Cathédrale de poche'), DEMARRE('ruche', 'Ruche'), DEMARRE('refuge', 'Le refuge vivant'), DEMARRE('feu', 'Le feu'), DEMARRE('nimbus', 'Nimbus'),
      DEMARRE('eau', 'L’Eau, à la fin', { nomOuverture: 'ouverture (à la fin)', repos: 8 }),
      { m: 'boutique', titre: 'La boutique, à la fin', sansBilan: true, sansQuestions: true, scenes: [ { op: 'lieu', lieu: 'grande-salle', nom: 'la grande salle (à la fin)', g: 'rien' } ] },
      DEMARRE('asteria', 'Astéria, 1re fois', { nomOuverture: 'ouverture (au début)' }), DEMARRE('asteria', 'Astéria, 2e fois', { nomOuverture: 'deuxième ouverture' }), DEMARRE('asteria', 'Astéria, 3e fois', { nomOuverture: 'ouverture (à la fin)' }) ] },

    { titre: 'La boutique : entrées, écran d’attente, sons', modules: [
      { m: 'boutique', titre: 'La boutique', son: { t: 'Son' }, sansBilan: true, scenes: [
        { op: 'entree', lieu: 'jouets', point: 'futur-bulles', vers: { m: 'bulles' }, nom: 'entrer par la machine à bulles', cle: 'entree-bulles', g: 'rien' },
        { op: 'entree', lieu: 'jouets', point: 'futur-arcade', vers: { m: 'fracas' }, nom: 'entrer dans Fracas par son objet', cle: 'entree-fracas', g: 'rien' },
        { op: 'entree', lieu: 'labo', point: 'module-paillasse', vers: { m: 'paillasse', hash: 'paillasse' }, nom: 'entrer au labo par la grande paillasse', cle: 'entree-labo', g: 'rien' },
        { op: 'entree', lieu: 'labo', point: 'futur-microscopes', vers: { m: 'paillasse', hash: 'microscopes' }, nom: 'entrer par les microscopes', cle: 'entree-microscopes', g: 'rien' },
        { op: 'entree', lieu: 'labo', point: 'futur-moisissures', vers: { m: 'paillasse', hash: 'etuve' }, nom: 'entrer par l’étuve', cle: 'entree-etuve', g: 'rien' } ] },
      DEMARRE('fracas', 'Fracas ! (écran d’attente)', { verifAttente: true }),
      LABO_M([], { titre: 'Paillasse & Compagnie (écran d’attente)', verifAttente: true, sansBilan: true, sansQuestions: true }),
      DEMARRE('asteria', 'Astéria (écran d’attente)', { verifAttente: true }),
      { m: 'artifice', titre: 'Les feux d’artifice', son: { t: 'Son' }, sonGestes: [], sansBilan: true, scenes: [ { s: '[data-espace=spectacle]', nom: 'une bombe', g: 'rien', xy: [0.5, 0.35] } ] },
      { m: 'boutique', titre: 'La boutique, après les feux', sansBilan: true, scenes: [ { op: 'lieu', lieu: 'grande-salle', nom: 'retour après les feux', cle: 'apres-artifice', g: 'rien' } ] },
      { m: 'cymatique', titre: 'La Note qu’on peut ramasser', son: { t: 'Frapper' }, sansBilan: true, sansQuestions: true, scenes: [] },
      { m: 'boutique', titre: 'La boutique, après La Note', sansBilan: true, scenes: [
        { op: 'lieu', lieu: 'grande-salle', nom: 'retour après La Note', cle: 'apres-note', g: 'rien' }, { op: 'lieu', lieu: 'seuil', nom: 'la rue', g: 'leger' }, { op: 'lieu', lieu: 'jouets', nom: 'les jouets' },
        { t: 'Plan de la boutique', nom: 'le plan', g: 'rien' } ] } ] },

    { titre: 'Derniers correctifs : grenier, orchestre, maladroits', modules: [
      { m: 'grenier', titre: 'La Compagnie du Grenier', sansBilan: true, scenes: [
        { ici: true, nom: 'l’ouverture', g: 'leger', repos: 8 }, { s: '.outil[data-outil=train]', nom: 'le dépôt', g: 'rien' },
        { s: '#toast button', t: 'Le conduire', avant: [{ s: '#poser-train' }, { s: '#toast button', t: 'La plus longue' }], toujours: true, nom: 'conduire', g: 'rien', repos: 10 },
        { s: '#df-btn', avant: [{ s: '#cond-fermer', vite: true }, { xy: [0.5, 0.06] }, { s: '#dc-btn' }], toujours: true, nom: 'les défis', g: 'rien' } ] },
      { m: 'lutherie', titre: 'L’Orchestre impossible', sansBilan: true, scenes: [
        { s: '.lu-objet[aria-label="La Rouleuse de billes"]', nom: 'La Rouleuse de billes', g: 'rien' },
        { s: '.lu-objet[aria-label="Le Grognon"]', avant: [{ s: '.lu-retour', vite: true }], nom: 'Le Grognon', g: 'rien' } ] },
      { m: 'maladroits', titre: 'Les maladroits', sansBilan: true, scenes: [ { ici: true, nom: 'le galet seul', repos: 14 }, { t: 'Voir sa fratrie', deja: true, nom: 'la fratrie', g: 'tout', repos: 10 } ] },
      { m: 'patatras', titre: 'La Maison Patatras', sansBilan: true, scenes: [
        { s: '.mp-b', t: 'Entrer', nom: 'la maison en coupe', g: 'rien' }, { s: '.mp-zone.mp-allumee', i: 0, nom: 'une pièce et sa fiche', g: 'rien' }, { s: '.mp-regarder', nom: 'une machine', g: 'rien', repos: 12 } ] } ] },

    /* aucun relevé tablette de la version 10 pour ceux-là : chacun avec sa scène la plus lourde connue */
    { titre: 'Jamais remesurés (1 sur 2)', modules: [
      LOURD('rouages', 'Le Temps des rouages', [ { ici: true, nom: 'la grande horloge', g: 'leger', repos: 20 } ]),
      LOURD('cristal', 'Le Cristal', [ { t: 'Pierres', s: ONGLET, nom: 'Pierres' }, { t: 'Jardin', s: ONGLET, nom: 'Jardin' } ]),
      LOURD('sirop', 'La Lettre dans le sirop', [ { t: 'Cuves', nom: 'Cuves', g: 'tout' } ]),
      LOURD('iles', 'Les Îles de la casserole', [ { t: 'La Terre', nom: 'La Terre' } ]),
      LOURD('graveur', 'Le Graveur à deux mains', [ { t: 'Compas', s: '.e-onglet', nom: 'Compas' }, { t: 'Cuivre', s: '.e-onglet', nom: 'Cuivre' } ]),
      LOURD('abysses', 'Les abysses', [ { t: 'Voyage féerique', nom: 'voyage féerique', g: 'rien', repos: 12 } ]),
      LOURD('lave', 'La lampe à lave', [ { s: '[data-v=boule]', nom: 'la boule' } ]),
      LOURD('kaleidoscope', 'La Cathédrale de poche', [ { t: 'Tube', nom: 'Tube', g: 'tout' } ]),
      LOURD('refuge', 'Le refuge vivant', [ { cible: { s: '#rf-b-village', force: true }, nom: 'le village', repos: 10 } ]),
      LOURD('artifice', 'Les feux d’artifice', [ { s: '#bFinal', avant: [{ s: '[data-espace=spectacle]' }, { s: '#bReglages' }], nom: 'son en charge : le bouquet final', g: 'rien', repos: 16 } ]) ] },
    { titre: 'Jamais remesurés (2 sur 2)', modules: [
      LOURD('eau', 'L’Eau', [ { t: 'Regarder', nom: 'Regarder', g: 'tout' } ]),
      LOURD('ruche', 'Ruche', [ { t: 'La fleur', nom: 'La fleur', avant: [{ s: '#ru-ecran .ru-btn', vite: true }] } ]),
      LOURD('auberge', 'L’Auberge', [ { t: 'Le masque dans la niche', avant: [{ t: 'Les pièces' }], nom: 'Le masque dans la niche' } ]),
      LOURD('chaos', 'Le Tisserand du chaos', [ { t: 'Les fils', s: ONGLET, nom: 'Les fils', g: 'tout' } ]),
      LOURD('lois', 'L’Aquarium des lois', [ { t: 'Jardin', nom: 'Jardin' } ]),
      LOURD('nimbus', 'Nimbus', [ { t: 'La marée des méduses', avant: [{ s: '[data-open=scenes]' }], nom: 'la marée des méduses' }, { t: 'Foudre', nom: 'la foudre', g: ['rafale'] } ]),
      LOURD('egide', 'Égide', [ { ici: true, nom: 'la sphère', g: 'tout' } ]),
      LOURD('sable', 'Le sable', [ { s: '[data-v=dunes]', nom: 'les dunes', g: 'tout' } ]),
      LOURD('feu', 'Le feu', [ { s: '[data-v=foyer]', nom: 'le foyer', g: 'tout' } ]),
      LOURD('sillage', 'Sillage', [ { t: 'Vue suivante', nom: 'vue suivante', g: 'leger' } ], { son: { t: 'Lancer l’écoute' } }) ] },

    /* plus rien à y apprendre qu'un démarrage : ouverture seule */
    { titre: 'Les autres démarrent-ils ?', modules: [
      DEMARRE('lumiere', 'Lumière'), DEMARRE('arachnofolies', 'Arachnofolies'), DEMARRE('cherche', 'Le grand livre des trouvailles') ] },

  ];
  /* La murmuration : `siModule`, ce parcours n'est proposé que si le module est dans l'application (essais.js, liste), juste après « L'essentiel ». Il reste en fin
     de tableau : les numéros des autres ne bougent pas, et une série reprise après rechargement retrouve le sien.
     L'entrée par la boutique suppose le point « futur-murmurations » du seuil réveillé (notes.json, champ `ouvre`). Un toucher arrête la journée entière : aucun geste là. */
  {
    const MU = (lieu, nom, plus, o) => APPEL('murmuration', nom, Object.assign({ lieu }, o), plus);
    window.VOYAGES_PARCOURS.push({ titre: 'La murmuration', siModule: 'murmuration', modules: [
      { m: 'boutique', titre: 'La boutique', sansBilan: true, scenes: [ { op: 'entree', lieu: 'seuil', point: 'futur-murmurations', vers: { m: 'murmuration' }, nom: 'entrer par l’objet de la murmuration', cle: 'entree-murmuration', g: 'rien' } ] },
      { m: 'murmuration', titre: 'La murmuration', verifAttente: true, son: { s: 'button[aria-label=Son]' }, sonGestes: [], scenes: [
        MU('marais', 'le marais au couchant', { g: 'tout', repos: 14, qualites: true }), MU('marais', 'voler avec eux', { g: 'leger', repos: 14 }, { vol: true }),
        MU('plage', 'la plage', { repos: 10 }), MU('verger', 'le verger de juin', { repos: 10 }), MU('pre', 'le pré d’automne', { repos: 10 }),
        MU('marais', 'une journée entière', { g: 'rien', repos: 45 }, { journee: true }) ] } ] });
  }
  /* Les lucioles et le phare : comme la murmuration, proposés seulement si le module est dans l'application, et en fin de tableau (numéros stables). */
  window.VOYAGES_PARCOURS.push({ titre: 'Les lucioles', siModule: 'lucioles', modules: [
    { m: 'boutique', titre: 'La boutique', sansBilan: true, scenes: [ { op: 'entree', lieu: 'serre', point: 'futur-lucioles', vers: { m: 'lucioles' }, nom: 'entrer par l’objet des lucioles', cle: 'entree-lucioles', g: 'rien' } ] },
    { m: 'lucioles', titre: 'Les lucioles', verifAttente: true, nomOuverture: 'ouverture sur la feuille', repos: 8, scenes: [
      LUCIOLES('la vallée', null, { repos: 8, g: 'leger' }), LUCIOLES('la haie écartée', 'haie', { repos: 8 }), LUCIOLES('une lumière du village éteinte', 'lumiere', { repos: 6 }),
      { s: '#lieux [data-lieu=arbre]', nom: 'l’arbre-phare', g: 'rien', repos: 24 }, { cible: { xy: [0.5, 0.4], nom: 'une branche' }, nom: 'une branche touchée', g: 'rien', repos: 8 },
      { s: '#lieux [data-lieu=chemin]', nom: 'le chemin', g: 'leger', repos: 12 },
      { s: '#choix [data-s="8"]', avant: [{ s: '#pose' }], nom: 'longue pose de 8 s', g: 'rien', repos: 4, preuve: '#photo:not([hidden])', delai: 90000, echec: 'la pose n’a pas donné de tirage' },
      { s: '#retour', nom: 'revenir', g: 'rien', repos: 4, preuve: 'body:not(:has(#photo:not([hidden])))', echec: 'le tirage est resté' } ] } ] });
  /* le phare : squelette, à compléter quand le module sera fini ; rien ici ne décrit ce qui s'y découvre */
  window.VOYAGES_PARCOURS.push({ titre: 'Le phare', siModule: 'phare', modules: [
    { m: 'boutique', titre: 'La boutique', sansBilan: true, scenes: [ { op: 'entree', lieu: 'grenier', point: 'futur-ombres', vers: { m: 'phare' }, nom: 'entrer par le drap du grenier', cle: 'entree-phare', haut: 0.3, g: 'rien' } ] },
    { m: 'phare', titre: 'Le phare', verifAttente: true, repos: 8, scenes: [
      { s: '#ph-ui nav button', t: 'La mer', nom: 'la mer', g: 'tout', repos: 10 }, { s: '#ph-ui nav button', t: 'La lanterne', nom: 'la lanterne', g: 'leger', repos: 10 },
      { s: '#ph-ui nav button', t: 'Le film', nom: 'le film', g: 'rien', repos: 62 },
      { cible: { xy: [0.5, 0.45], nom: 'un doigt sur l’image' }, nom: 'la main rendue', g: 'rien', repos: 3 },
      { s: '#ph-ui nav button', t: 'Carte postale', avant: [{ s: '#ph-ui nav button', t: 'La mer' }], toujours: true, nom: 'la carte postale', g: 'rien', preuve: '#ph-carte', echec: 'la carte ne s’est pas montrée' },
      { s: '#ph-carte button', t: 'Fermer', nom: 'la carte refermée', g: 'rien', repos: 3 } ] } ] });
  /* Le Temps des rouages. À l'ouverture, 17 s de film (de la roue à l'horloge entière) : d'où le repos. La galerie se parcourt à sa flèche, qui ne montre que les
     machines présentes : une machine absente est sautée sans « introuvable » (les noms qui suivent sont alors décalés d'un cran : la photo dit laquelle). */
  {
    const NAV = '#ro-ui nav button', SUIV = (nom, plus) => Object.assign({ s: '#ro-d', nom, g: 'rien', repos: 15 }, plus);
    window.VOYAGES_PARCOURS.push({ titre: 'Le Temps des rouages', siModule: 'rouages', minutes: 12, modules: [
      { m: 'boutique', titre: 'La boutique', sansBilan: true, scenes: [ { op: 'entree', lieu: 'grande-salle/gs-horloge', point: 'lune', vers: { m: 'rouages' }, nom: 'entrer par la lune du cadran', cle: 'entree-rouages', g: 'rien' } ] },
      { m: 'rouages', titre: 'Le Temps des rouages', verifAttente: true, repos: 22, son: { s: '#ro-coin button[aria-label=Son]' }, sonApres: true, sonGestes: [], scenes: [
        { ici: true, nom: 'la vue entière', g: 'rien', repos: 10 },
        { ici: true, nom: 'la vue en mouvement', g: ['lent', 'vif', 'pince'], repos: 2 },
        /* des touchers rapprochés valent un double toucher : la caméra va voir la pièce */
        { ici: true, nom: 'aller voir de près', g: ['rafale'], repos: 1 },
        { ici: true, nom: 'le gros plan', g: 'rien', repos: 10 },
        { s: NAV, t: 'Éclater', nom: 'l’éclaté', g: 'leger', repos: 10 },
        { s: NAV, t: 'Le temps', nom: 'un an par seconde', regler: { s: '#ro-panneau input[aria-label="Vitesse du temps"]', v: 1000 }, g: 'rien', repos: 14 },
        { s: '#ro-panneau button', t: 'Maintenant', nom: 'retour à l’heure', g: 'rien', repos: 3 },
        { s: NAV, t: 'Suivre la force', nom: 'suivre la force', g: 'rien', repos: 30 },
        { s: NAV, t: 'Revenir', deja: true, nom: 'revenir à l’horloge', g: 'rien', repos: 3 },
        SUIV('la montre à tourbillon'), SUIV('l’automate qui dessine'), SUIV('les serrures et le coffre'), SUIV('la machine à calculer'), SUIV('le calculateur grec'),
        SUIV('l’Effeuilleuse'), SUIV('la goutte de rosée'), SUIV('la roue qui attend'), SUIV('l’établi', { g: 'leger' }), SUIV('réparer', { g: 'leger' }) ] } ] });
  }
  window.VOYAGES_PARCOURS.forEach((p, i) => { p.n = i + 1; });

  /* l'ancienne valeur connue des mesures attendues : « module|nom de l'étape » (tablette ; dates entre parenthèses) */
  window.VOYAGES_REFERENCES = {
    'asteria|le Système solaire': '44,8 i/s, pire 67 ms (26/12)', 'asteria|Soleil de près': '10,7 i/s, pire 217 ms, avant allègement (26/12)', 'asteria|Jupiter': '53 i/s, détail pas prêt (26/12)', 'asteria|Saturne et ses anneaux': '53,4 i/s, détail pas prêt (26/12)',
    'asteria|la Terre': '41,4 i/s, détail en 1,5 s (26/12)', 'asteria|la Lune': '41,8 i/s, détail en 3,9 s (26/12)', 'asteria|Mars': '35,6 i/s, détail en 3,0 s (26/12)', 'asteria|le nuage d’Oort': '54,2 i/s (26/12)',
    'paillasse|le microscope': '27 à 35 i/s quand la vue bouge, 53 à 60 à l’arrêt (25 et 26/12)', 'paillasse|la goutte tombe': '30 à 36 i/s, pire 114 à 316 ms (26/12)', 'paillasse|la pièce': '37 à 57 i/s (26/12)',
    'cymatique|ouverture à froid': 'ouverte en 2,5 s, pire 1 033 ms (25/12, avant correction)', 'cymatique|verres': '20 i/s, pire 934 ms (25/12)', 'cymatique|concert': '20 i/s, pire 650 ms (25/12)',
    'aquareve|ouverture à froid': 'ouvert en 9,5 s, pire 1 817 ms (25/12, avant correction)', 'resonance|visions': '30 i/s (25/12)', 'resonance|éclairer': 'pire 767 ms (25/12)',
    'iles|Temps': '20 i/s, pire 617 ms (25/12)', 'iles|Archipel': '6,7 i/s, pire 650 ms (25/12)', 'iles|L’île': '30 i/s (25/12)', 'blob|Saint-Flocon': 'pire 1 267 ms (25/12)', 'blob|le vivarium': '20 i/s (25/12)',
    'badaboum|la pose des charges': 'pire 1 167 ms (25/12)', 'badaboum|un chantier qui tombe': '20 i/s (25/12)', 'fourmiliere|ouverture à froid': 'ouverte en 4,3 s, pire 1 250 ms (25/12)', 'fourmiliere|le terrain': '30 i/s (25/12)',
    'mycelium|ouverture à froid': 'ouvert en 6,8 s (25/12)', 'grenier|ouverture à froid': 'ouvert en 6,8 s, pire 2 401 ms (25/12)', 'grenier|les défis': 'pire 1 050 ms (25/12)',
    'maladroits|ouverture à froid': 'ouverts en 4,7 s, pire 1 834 ms (25/12)', 'lutherie|La Rouleuse de billes': 'pire 2 284 ms (25/12)', 'lutherie|Le Grognon': 'pire 1 950 ms (25/12)', 'patatras|une machine': '30 i/s, pire 2 101 ms (25/12)',
    'cristal|Pierres': 'téléphone v7 (23/12) : 91 i/s, pire 3 022 ms', 'cristal|Jardin': 'téléphone v7 : 13 i/s, pire 1 790 ms', 'sirop|Cuves': 'téléphone v7 : 5 i/s, pire 643 ms', 'iles|La Terre': 'téléphone v7 : 7,1 i/s, pire 708 ms',
    'graveur|Compas': 'téléphone v7 : 31 i/s, pire 1 507 ms', 'graveur|Cuivre': 'téléphone v7 : 23 i/s, pire 455 ms', 'abysses|voyage féerique': 'téléphone v7 : 45 i/s, pire 283 ms', 'lave|la boule': 'téléphone v7 : 30 i/s, pire 199 ms',
    'kaleidoscope|Tube': 'téléphone v7 : 23 i/s, pire 567 ms', 'refuge|le village': 'téléphone v7 : 91 i/s, pire 109 ms ; 4 à 6 s d’attente estimées', 'artifice|son en charge : le bouquet final': 'téléphone v7 : 45 i/s',
    'eau|Regarder': 'téléphone v7 : 23 i/s, pire 177 ms', 'ruche|La fleur': 'téléphone v7 : 91 i/s', 'auberge|Le masque dans la niche': 'téléphone v7 : 15 i/s, pire 667 ms', 'chaos|Les fils': 'téléphone v7 : 15 i/s, pire 177 ms',
    'lois|Jardin': 'téléphone v7 : 31 i/s, pire 163 ms', 'nimbus|la marée des méduses': 'téléphone v7 : 23 i/s, pire 2 672 ms', 'nimbus|la foudre': 'téléphone v7 : 19 i/s, pire 176 ms', 'egide|la sphère': 'téléphone v7 : 91 i/s',
    'sable|les dunes': 'téléphone v7 : 32 i/s, pire 153 ms', 'sillage|vue suivante': 'téléphone v7 : 13 i/s, pire 1 065 ms',
    'fracas|ouverture à froid': 'ouvert en 1,9 s, pire 1 284 ms (25/12, avant les chapitres)', 'herbier|la plongée': '61 i/s (25/12)', 'ferrofluide|le ballet': '30 i/s (25/12)',
  };
  /* Mesures du téléphone avec la version 7 (23/12), pour la comparaison du rapport : « module|étape » → [images par seconde au repos,
     pire arrêt à l'arrivée ou au retour, en ms]. null : pas mesuré. */
  window.VOYAGES_REFERENCE = {"iles|ouverture à froid":[13,667],"iles|le son":[31,null],"iles|L’île":[31,98],"iles|L’île · qualité basse ×1":[13,null],"iles|L’île · qualité moyenne ×1":[7.1,null],"iles|L’île · qualité haute ×1":[11,null],"iles|L’île · qualité moyenne ×0,75":[17,null],"iles|L’île · qualité moyenne ×0,5":[30,null],"iles|Temps":[23,585],"iles|Archipel":[8.3,555],"iles|La Terre":[7.1,708],"iles|Casserole":[7.1,948],"iles|grand voyage":[31,1443],"iles|grand voyage · tableau 2":[23,144],"iles|grand voyage · tableau 3":[23,256],"iles|grand voyage · tableau 4":[45,795],"iles|retour à la boutique":[45,1178],"herbier|ouverture à froid":[91,491],"herbier|le son":[45,null],"herbier|plongée":[91,null],"herbier|Explorer":[91,22],"herbier|Explorer · qualité basse ×1":[91,null],"herbier|Explorer · qualité moyenne ×1":[91,null],"herbier|Explorer · qualité haute ×1":[91,null],"herbier|Explorer · qualité moyenne ×0,75":[91,null],"herbier|Explorer · qualité moyenne ×0,5":[91,null],"herbier|la fougère":[91,120],"herbier|les flammes":[47,120],"herbier|le romanesco":[91,676],"herbier|retour à la boutique":[91,426],"cristal|ouverture à froid":[15,917],"cristal|le son":[23,null],"cristal|Flocon":[23,77],"cristal|Flocon · qualité moyenne ×1":[47,null],"cristal|Flocon · qualité moyenne ×0,75":[91,null],"cristal|Flocon · qualité moyenne ×0,5":[91,null],"cristal|Vitre":[15,2772],"cristal|Cuve":[12,1567],"cristal|Pierres":[91,3022],"cristal|Jardin":[13,1790],"cristal|Lanterne":[30,348],"cristal|Cabane":[45,2297],"cristal|Un hiver":[31,633],"cristal|Un hiver · tableau 2":[45,2073],"cristal|Un hiver · tableau 3":[47,55],"cristal|retour à la boutique":[91,851],"sirop|ouverture à froid":[45,688],"sirop|le son":[91,null],"sirop|La lettre":[45,175],"sirop|La lettre · qualité moyenne ×1":[91,null],"sirop|La lettre · qualité moyenne ×0,75":[91,null],"sirop|La lettre · qualité moyenne ×0,5":[91,null],"sirop|Deux lettres":[31,547],"sirop|Cuves":[5,643],"sirop|Presse":[47,1460],"sirop|Livre":[91,157],"sirop|retour à la boutique":[91,437],"auberge|ouverture à froid":[91,1954],"auberge|le son":[91,null],"auberge|La chambre des deux voyageurs":[91,1013],"auberge|Le masque dans la niche":[15,667],"auberge|La table aux miroirs":[91,501],"auberge|Le bal des apparences":[91,88],"auberge|retour à la boutique":[45,1004],"chaos|ouverture à froid":[18,867],"chaos|le son":[18,null],"chaos|Les fils":[15,177],"chaos|Les fils · qualité basse ×1":[18,null],"chaos|Les fils · qualité moyenne ×1":[31,null],"chaos|Les fils · qualité haute ×1":[23,null],"chaos|Les fils · qualité moyenne ×0,75":[31,null],"chaos|Les fils · qualité moyenne ×0,5":[45,null],"chaos|La feuille":[15,338],"chaos|Les étoffes":[15,278],"chaos|défilé":[31,212],"chaos|défilé · tableau 2":[45,55],"chaos|défilé · tableau 3":[13,1364],"chaos|retour à la boutique":[91,368],"lois|ouverture à froid":[91,1264],"lois|le son":[45,null],"lois|Ménagerie":[45,295],"lois|Jardin":[31,163],"lois|Damier":[30,218],"lois|Destins":[45,240],"lois|retour à la boutique":[47,1222],"kaleidoscope|ouverture à froid":[5.9,1746],"kaleidoscope|le son":[31,null],"kaleidoscope|Tube":[23,567],"kaleidoscope|Tube · qualité basse ×1":[11,null],"kaleidoscope|Tube · qualité moyenne ×1":[16,null],"kaleidoscope|Tube · qualité haute ×1":[49,null],"kaleidoscope|Tube · qualité moyenne ×0,75":[11,null],"kaleidoscope|Tube · qualité moyenne ×0,5":[6.3,null],"kaleidoscope|Nef":[49,338],"kaleidoscope|Lanterne":[91,316],"kaleidoscope|Bain":[91,122],"kaleidoscope|Néon":[91,76],"kaleidoscope|retour à la boutique":[91,895],"eau|ouverture à froid":[11,1397],"eau|le son":[23,null],"eau|Regarder":[23,177],"eau|Regarder · qualité basse ×1":[16,null],"eau|Regarder · qualité moyenne ×1":[7.7,null],"eau|Regarder · qualité haute ×1":[12,null],"eau|Regarder · qualité moyenne ×0,75":[13,null],"eau|Regarder · qualité moyenne ×0,5":[15,null],"eau|Façonner":[23,142],"eau|Lieux":[23,122],"eau|Mesurer":[23,110],"eau|retour à la boutique":[91,487],"ruche|ouverture à froid":[91,1091],"ruche|le son":[91,null],"ruche|La fleur":[91,55],"ruche|Fleurs":[91,66],"ruche|Heures de froid":[91,55],"ruche|retour à la boutique":[45,1244],"boutique|le son":[91,null],"boutique|la rue":[45,709],"boutique|la grande salle":[91,66],"boutique|la cheminée":[91,611],"boutique|le comptoir":[91,360],"boutique|les jouets":[91,1015],"boutique|la maison de poupée":[47,666],"boutique|l’arrière-boutique":[45,688],"boutique|l’escalier":[91,698],"boutique|la ménagerie":[45,775],"boutique|le plan":[45,415],"boutique|le carnet":[45,33],"refuge|ouverture à froid":[45,5947],"refuge|le son":[45,null],"refuge|la nuit":[45,44],"refuge|la nuit · qualité basse ×1":[45,null],"refuge|la nuit · qualité moyenne ×1":[45,null],"refuge|la nuit · qualité haute ×1":[31,null],"refuge|la nuit · qualité moyenne ×0,75":[91,null],"refuge|la nuit · qualité moyenne ×0,5":[91,null],"refuge|le jour":[91,11],"refuge|le village":[91,109],"refuge|la bauge":[47,100],"refuge|retour à la boutique":[45,872],"artifice|ouverture à froid":[45,3293],"artifice|le son":[45,null],"artifice|une bombe simple, avant":[91,null],"artifice|son en charge : le bouquet final":[45,33],"artifice|une bombe simple, après le bouquet":[45,65],"abysses|ouverture à froid":[45,1277],"abysses|le son":[45,null],"abysses|la plongée":[45,null],"abysses|site suivant":[30,240],"abysses|voyage féerique":[45,283],"abysses|les phares":[45,130],"abysses|retour à la boutique":[45,862],"asteria|ouverture à froid":[91,1441],"asteria|le son":[91,null],"asteria|première destination":[91,447],"asteria|deuxième destination":[91,284],"asteria|troisième destination":[91,142],"asteria|le voyage":[45,1080],"asteria|retour à la boutique":[1.6,949],"nimbus|ouverture à froid":[30,3361],"nimbus|le son":[31,null],"nimbus|le ciel":[31,null],"nimbus|la marée des méduses":[23,2672],"nimbus|la foudre":[19,176],"nimbus|aube claire":[31,204],"nimbus|retour à la boutique":[7.7,1373],"egide|ouverture à froid":[91,109],"egide|le son":[91,null],"egide|la sphère":[91,null],"egide|les salles":[91,55],"egide|retour à la boutique":[91,1277],"resonance|ouverture à froid":[18,938],"arachnofolies|ouverture à froid":[23,1527],"arachnofolies|le son":[18,null],"arachnofolies|Épeire diadème":[18,294],"arachnofolies|les perles":[18,131],"arachnofolies|chantier":[45,232],"arachnofolies|harpe":[15,458],"arachnofolies|retour à la boutique":[45,916],"fourmiliere|ouverture à froid":[11,4452],"fourmiliere|le son":[22,null],"fourmiliere|Le grand terrain d’Europe":[30,196],"fourmiliere|la coupe":[30,196],"fourmiliere|Nuit des phéromones":[30,151],"fourmiliere|vitesse ×10":[18,217],"fourmiliere|retour à la boutique":[1.2,851],"aquareve|ouverture à froid":[45,856],"aquareve|le martin-pêcheur":[91,98],"aquareve|peindre":[91,155],"aquareve|retour à la boutique":[91,1321],"microcosmes|ouverture à froid":[91,240],"microcosmes|Loupe binoculaire":[91,819],"microcosmes|le son":[91,null],"microcosmes|Microscope droit":[91,851],"microcosmes|balayage":[91,739],"microcosmes|voyage":[91,186],"microcosmes|voyage · tableau 2":[91,306],"microcosmes|voyage · tableau 3":[91,55],"microcosmes|retour à la boutique":[91,502],"laboratoire|ouverture à froid":[91,142],"laboratoire|Le laboratoire":[91,490],"laboratoire|le son":[91,null],"laboratoire|Le labo du savant fou":[91,87],"laboratoire|À la maison":[91,165],"laboratoire|retour à la boutique":[45,765],"cultures|ouverture à froid":[91,109],"cultures|Moisissures":[91,1866],"cultures|le son":[91,null],"cultures|Cultures de cellules":[91,218],"cultures|Bactéries sur gélose":[91,22],"cultures|retour à la boutique":[91,960],"mycelium|ouverture à froid":[47,1005],"mycelium|le son":[45,null],"mycelium|la colonie":[45,null],"mycelium|la colonie · qualité basse ×1":[45,null],"mycelium|la colonie · qualité moyenne ×1":[23,null],"mycelium|la colonie · qualité haute ×1":[16,null],"mycelium|la colonie · qualité moyenne ×0,75":[23,null],"mycelium|la colonie · qualité moyenne ×0,5":[23,null],"mycelium|le combat":[45,371],"mycelium|la forêt souterraine":[91,764],"mycelium|la rêverie":[45,164],"mycelium|retour à la boutique":[45,894],"ferrofluide|ouverture à froid":[31,666],"ferrofluide|le son":[31,null],"ferrofluide|La Table":[45,44],"ferrofluide|La Table · qualité moyenne ×1":[45,null],"ferrofluide|La Table · qualité moyenne ×0,75":[31,null],"ferrofluide|La Table · qualité moyenne ×0,5":[45,null],"ferrofluide|Forêt de pointes":[45,44],"ferrofluide|Le Ballet":[31,88],"ferrofluide|néon irisé":[31,111],"ferrofluide|retour à la boutique":[45,704],"lumiere|ouverture à froid":[91,1091],"lumiere|l’atelier":[91,null],"lumiere|Console":[91,327],"lumiere|Laser":[91,197],"lumiere|Spectacles":[91,132],"lumiere|retour à la boutique":[45,1342],"lave|ouverture à froid":[45,1190],"lave|le son":[45,null],"lave|la lampe":[31,77],"lave|la nappe":[31,111],"lave|la boule":[30,199],"lave|Psyché":[45,132],"lave|retour à la boutique":[91,702],"sable|ouverture à froid":[30,513],"sable|le son":[31,null],"sable|les dunes":[32,153],"sable|l’archipel":[45,55],"sable|retour à la boutique":[91,775],"graveur|ouverture à froid":[31,1146],"graveur|le son":[30,null],"graveur|Pendules":[31,76],"graveur|Compas":[31,1507],"graveur|Fils":[31,1256],"graveur|Cuivre":[23,455],"graveur|Machine":[31,111],"graveur|retour à la boutique":[23,1507],"sillage|ouverture à froid":[23,273],"sillage|le son":[23,null],"sillage|première vue":[15,null],"sillage|vue suivante":[13,1065],"sillage|troisième vue":[23,185],"sillage|retour à la boutique":[45,1462]};
})();
