/* Voyages · essais automatiques : les parcours (données). Lu par essais.js, seulement avec le journal d'essai.
   Un parcours : { n, titre, modules: [ … ] }, dix minutes au plus (le robot coupe ; il saute d'abord les étapes `bonus`).
   Rangés du plus utile au moins utile, par familles ; le premier, « L’essentiel », suffit s'il n'en fait qu'un. Ensemble ils passent dans tous les modules.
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
   VOYAGES_REFERENCE (fin du fichier) : « module|nom de l'étape » → ce que la tablette mesurait en version 11 (sinon 10). Garder les noms d'étapes, sinon rien à comparer.
   Le nom d'un bouton a changé ? L'étape est notée « introuvable » et le parcours continue. Contrôle : node verif-essais.mjs blanc. */
(function () {
  'use strict';
  /* les menus communs : MN(action du menu), SCENE(scène du plan), VRAI(bouton touché pour de bon, une fois par parcours) */
  const MN = (id, nom, plus) => Object.assign({ mn: id, nom: nom || id, g: 'rien' }, plus), SCENE = (id, nom, plus) => Object.assign({ sc: id, nom: nom || id }, plus);
  const SON = { mn: 'son' }, VRAI = (id, nom, plus) => Object.assign({ vrai: id, nom, g: 'rien', repos: 2 }, plus);
  const COUPE = VRAI('son', 'le menu : couper le son'); // le menu lui-même, au doigt : une fois par parcours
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

  const LABO_M = (scenes, plus) => Object.assign({ m: 'paillasse', hash: 'paillasse', titre: 'Paillasse & Compagnie', max: 60, scenes }, plus);
  const MU = (lieu, nom, plus, o) => APPEL('murmuration', nom, Object.assign({ lieu }, o), plus);
  const SUIV = (nom, plus) => Object.assign({ mn: 'suivant', nom, g: 'rien', repos: 13 }, plus);
  const PH = (id, nom, plus) => Object.assign(id === 'mer' || id === 'lanterne' ? { sc: id } : { mn: id }, { nom, g: 'rien', repos: 8 }, plus);
  /* l'entrée par la boutique, comme la personne : l'objet du décor puis « Entrer » */
  const PORTE = (lieu, point, m, nom, cle, plus) => Object.assign({ op: 'entree', lieu, point, vers: { m }, nom, cle, g: 'rien' }, plus);
  const BOUTIQUE = (scenes, plus) => Object.assign({ m: 'boutique', titre: 'La boutique', sansBilan: true, scenes }, plus);
  /* Fracas : la munition en main, en grand, ouvre la fenêtre ; on en choisit une autre ; puis c'est à la personne (la fenêtre s'est-elle toujours ouverte ?) */
  const TIROIR = [
    { cible: { xy: [0.5, 0.85], nom: 'la munition en main' }, nom: 'la fenêtre des munitions', tir: { zone: 'tiroir' }, g: 'rien', repos: 4, preuve: '.fc-tiroir', echec: 'la fenêtre des munitions ne s’est pas ouverte' },
    { s: '.fc-tir-choix', i: 1, nom: 'une autre munition', g: 'rien', repos: 4, preuve: 'body:not(:has(.fc-tiroir))', echec: 'la fenêtre est restée ouverte' },
    { ici: true, nom: 'changer de munition', g: 'rien', repos: 2 } ];
  window.VOYAGES_PARCOURS = [
    /* 0 · ce qui a été refait depuis la version 12 */
    { titre: 'Depuis la version 12 : le feu, les maladroits, le refuge, le phare, les fractales', minutes: 12, modules: [
      { m: 'feu', titre: 'Le feu', son: SON, sansBilan: true, scenes: [
        SCENE('foyer', 'le foyer', { g: 'leger', repos: 8 }), SCENE('atelier', 'l’atelier du feu', { g: 'rien', repos: 6 }), SCENE('epreuves', 'les épreuves', { g: 'rien', repos: 5 }),
        SCENE('geant', 'le géant se lève', { g: 'rien', repos: 38 }), { ici: true, nom: 'le géant brûle', g: 'rien', repos: 45 } ] },
      { m: 'maladroits', titre: 'Les maladroits', son: SON, sansBilan: true, scenes: [ SCENE('salon', 'le salon', { g: 'rien', repos: 14 }), SCENE('atelier', 'l’atelier des objets', { g: 'rien', repos: 5 }) ] },
      { m: 'refuge', titre: 'Le refuge vivant', son: SON, sansBilan: true, scenes: [ { mn: 'villages', nom: 'le choix du village', g: 'rien', repos: 2 }, { s: '[data-mn="villages:desert"]', avant: [{ mn: 'villages' }], nom: 'le désert', g: 'rien', repos: 3 },
        { s: '[data-n="12"]', deja: true, nom: 'douze habitants', g: 'rien', repos: 12 }, { ici: true, nom: 'l’aire de jeux', g: 'leger', repos: 40 } ] },
      { m: 'phare', titre: 'Le phare', sansBilan: true, scenes: [ PH('lanterne', 'la sculpture et ses ombres', { g: 'tout', repos: 8 }) ] },
      { m: 'herbier', titre: 'L’Herbier de l’infini', sansBilan: true, scenes: [ { ici: true, nom: 'la plongée au nouveau regard', g: 'rien', repos: 45 } ] } ] },
    /* 1 · ce qui était lent en version 11, et les quatre sons jamais jugés */
    { titre: 'L’essentiel : ce qui était lent, les sons neufs', modules: [
      { m: 'phare', titre: 'Le phare', repos: 4, son: SON, sansBilan: true, scenes: [ PH('mer', 'la mer'), PH('lanterne', 'la lanterne') ] },
      { m: 'fracas', titre: 'Fracas !', sansBilan: true, scenes: [
        NIVEAU('curling', 'chapitre 5, curling'), TIR('tir au chapitre 5'), NIVEAU('ar-piece-montee', 'Armageddon : la pièce montée', { repos: 8 }), TIR('tir d’Armageddon 1') ] },
      { m: 'rouages', titre: 'Le Temps des rouages', repos: 20, son: SON, sonApres: true, sansBilan: true, scenes: [
        { ici: true, nom: 'la vue entière', g: 'rien', repos: 8 }, { ici: true, nom: 'la vue en mouvement', g: ['lent', 'vif', 'pince'], repos: 2 }, MN('eclater', 'l’éclaté', { repos: 8 }) ] },
      { m: 'lucioles', titre: 'Les lucioles', nomOuverture: 'ouverture sur la feuille', repos: 4, son: SON, sonApres: true, sansBilan: true, scenes: [
        LUCIOLES('la vallée', null, { repos: 6 }), COUPE, MN('son', 'le son remis', { repos: 2 }), { sc: 'arbre', nom: 'l’arbre-phare', g: 'rien', repos: 12 }, { sc: 'chemin', nom: 'le chemin', g: 'leger', repos: 8 } ] },
      { m: 'murmuration', titre: 'La murmuration', repos: 3, son: SON, sonGestes: [], sansBilan: true, scenes: [ MU('marais', 'le marais au couchant', { repos: 8, g: 'rien' }) ] },
      { m: 'asteria', titre: 'Astéria', sansBilan: true, scenes: [ ASTRE('Soleil de près', 'star-g', 0.4, { repos: 8 }), ASTRE('Saturne et ses anneaux', 'saturn', 1.1) ] },
      LABO_M([ LABO('microscope', 'le microscope', { repos: 6, g: 'rien' }) ], { sansBilan: true, sansQuestions: true }),
      DEMARRE('mycelium', 'Le Mycélium') ] },

    /* 2 · la page s'est arrêtée au début du chapitre 2 : les dix cases du chapitre 1 puis les deux premières du 2, sans quitter le module */
    { titre: 'Fracas : douze niveaux à la suite', modules: [
      { m: 'fracas', titre: 'Fracas !', sansBilan: true, scenes: [
        NIVEAU('anniversaire', 'chapitre 1, la fête'), TIR('tir au chapitre 1'),
        ...['ag-rangee', 'accident', 'pinata', 'ag-pont', 'chat', 'ag-cachette', 'artifice', 'arm-banquet', 'ar-piece-montee'].flatMap((id, k) => [NIVEAU(id, 'chapitre 1, case ' + (k + 2)), TIR('tir 1-' + (k + 2), { repos: 6 })]),
        NIVEAU('tartine', 'chapitre 2, la cuisine'), ...TIROIR, TIR('tir au chapitre 2', { avant: [{ s: '.fc-tiroir button[aria-label=Fermer]', vite: true }] }), NIVEAU('ag-tabouret', 'chapitre 2, case 2'), TIR('tir 2-2', { repos: 6 }), COUPE ] } ] },

    { titre: 'Le Temps des rouages : les onze machines', modules: [
      { m: 'rouages', titre: 'Le Temps des rouages', verifAttente: true, repos: 20, son: SON, sonApres: true, sonGestes: [], scenes: [
        { ici: true, nom: 'la vue entière', g: 'rien', repos: 8 },
        { ici: true, nom: 'la vue en mouvement', g: ['lent', 'vif', 'pince'], repos: 2 },
        /* des touchers rapprochés valent un double toucher : la caméra va voir la pièce */
        { ici: true, nom: 'aller voir de près', g: ['rafale'], repos: 1 },
        { ici: true, nom: 'le gros plan', g: 'rien', repos: 8 },
        MN('eclater', 'l’éclaté', { g: 'leger', repos: 8 }),
        { mn: 'le-temps', nom: 'un an par seconde', regler: { s: '#ro-panneau input[aria-label="Vitesse du temps"]', v: 1000 }, g: 'rien', repos: 10 },
        { vrai: 'maintenant', nom: 'retour à l’heure', g: 'rien', repos: 3 },
        { mn: 'force', nom: 'suivre la force', g: 'rien', repos: 20 },
        { mn: 'force', deja: true, nom: 'revenir à l’horloge', g: 'rien', repos: 3 },
        /* la galerie se parcourt à sa flèche, qui ne montre que les machines présentes : une machine absente décalerait les noms d'un cran (la photo le dit) */
        SUIV('la montre à tourbillon'), SUIV('l’automate qui dessine'), SUIV('les serrures et le coffre'), SUIV('la machine à calculer'), SUIV('le calculateur grec'),
        SUIV('l’Effeuilleuse'), SUIV('la goutte de rosée'), SUIV('la roue qui attend'), SUIV('l’établi', { g: 'leger' }), SUIV('réparer', { g: 'leger' }) ] } ] },

    { titre: 'La nuit : les lucioles et le phare', modules: [
      { m: 'lucioles', titre: 'Les lucioles', verifAttente: true, nomOuverture: 'ouverture sur la feuille', repos: 8, son: SON, sonApres: true, scenes: [
        LUCIOLES('la vallée', null, { repos: 8, g: 'leger' }), LUCIOLES('la haie écartée', 'haie', { repos: 8 }), LUCIOLES('une lumière du village éteinte', 'lumiere', { repos: 6 }),
        { sc: 'arbre', nom: 'l’arbre-phare', g: 'rien', repos: 20 }, { cible: { xy: [0.5, 0.4], nom: 'une branche' }, nom: 'une branche touchée', g: 'rien', repos: 6 },
        { sc: 'chemin', nom: 'le chemin', g: 'leger', repos: 10 },
        { s: '[data-mn="pose:8"]', avant: [{ mn: 'pose' }], nom: 'longue pose de 8 s', g: 'rien', repos: 4, preuve: '#photo:not([hidden])', delai: 90000, echec: 'la pose n’a pas donné de tirage' },
        { s: '#retour', nom: 'revenir', g: 'rien', repos: 4, preuve: 'body:not(:has(#photo:not([hidden])))', echec: 'le tirage est resté' } ] },
      { m: 'phare', titre: 'Le phare', verifAttente: true, repos: 8, son: SON, scenes: [
        PH('mer', 'la mer', { g: 'tout', repos: 10 }), PH('lanterne', 'la lanterne', { g: 'leger', repos: 10 }), PH('film', 'le film', { repos: 62 }),
        { cible: { xy: [0.5, 0.45], nom: 'un doigt sur l’image' }, nom: 'la main rendue', g: 'rien', repos: 3 },
        PH('carte', 'la carte postale', { avant: [{ sc: 'mer' }], toujours: true, repos: 6, preuve: '#ph-carte', echec: 'la carte ne s’est pas montrée' }),
        { s: '#ph-carte button', t: 'Fermer', nom: 'la carte refermée', g: 'rien', repos: 3 }, COUPE ] } ] },

    { titre: 'La murmuration', modules: [
      { m: 'murmuration', titre: 'La murmuration', verifAttente: true, son: SON, sonGestes: [], scenes: [
        MU('marais', 'le marais au couchant', { g: 'tout', repos: 14 }), MU('marais', 'voler avec eux', { g: 'leger', repos: 14 }, { vol: true }),
        MU('plage', 'la plage', { repos: 10 }), MU('verger', 'le verger de juin', { repos: 10 }), MU('pre', 'le pré d’automne', { repos: 10 }),
        MU('marais', 'une journée entière', { g: 'rien', repos: 45 }, { journee: true }), COUPE ] } ] },

    { titre: 'Astéria : le Système solaire et la Fabrique', modules: [
      { m: 'asteria', titre: 'Astéria', son: SON, scenes: [
        APPEL('asteria', 'le Système solaire', {}, { g: 'tout', repos: 8 }),
        ASTRE('Soleil de près', 'star-g', 0.4, { repos: 10, g: 'tout' }), ASTRE('Jupiter', 'jupiter', 0.6, { repos: 8 }), ASTRE('Saturne et ses anneaux', 'saturn', 1.1, { g: 'tout', repos: 8 }),
        ASTRE('la Terre', 'earth', 1.9), ASTRE('la Lune', 'moon', 0.35), ASTRE('Mars', 'mars', 0.35), ASTRE('Io', 'io', 0.6, { g: 'rien' }), ASTRE('Europe', 'europa', 0.6, { g: 'rien' }), ASTRE('Titan', 'titan', 0.6, { g: 'rien' }), ASTRE('Encelade', 'enceladus', 0.6, { g: 'rien' }), ASTRE('Triton', 'triton', 0.6, { g: 'rien' }),
        APPEL('asteria', 'la ceinture de Kuiper', { ua: 45 }), APPEL('asteria', 'le nuage d’Oort', { D: 1700 }),
        APPEL('asteria', 'la Fabrique', { scene: 'fabrique' }, { repos: 10, g: 'tout' }), COUPE ] } ] },

    { titre: 'Fracas : les huit chapitres et Armageddon', modules: [
      { m: 'fracas', titre: 'Fracas !', scenes: [
        APPEL('fracas', 'le livre des chapitres', { plan: true }, { g: 'rien' }),
        NIVEAU('anniversaire', 'chapitre 1, la fête'), TIR('tir au chapitre 1'), NIVEAU('tartine', 'chapitre 2, la cuisine'), TIR('tir au chapitre 2'),
        NIVEAU('canard', 'chapitre 3, la salle de bains'), TIR('tir au chapitre 3'), NIVEAU('chevalier', 'chapitre 4, la foire'), TIR('tir au chapitre 4'),
        NIVEAU('curling', 'chapitre 5, curling'), TIR('tir au chapitre 5'), NIVEAU('piano', 'chapitre 6, le laboratoire'), TIR('tir au chapitre 6'),
        NIVEAU('train', 'chapitre 7, le grenier'), TIR('tir au chapitre 7'), NIVEAU('souffleur', 'chapitre 8, le théâtre'), TIR('tir au chapitre 8'),
        NIVEAU('ag-pyramide', 'agilité : la table des fragiles'), TIR('tir d’agilité'),
        NIVEAU('ar-piece-montee', 'Armageddon : la pièce montée', { repos: 8 }), TIR('tir d’Armageddon 1'),
        NIVEAU('ar-final', 'Armageddon : tout doit disparaître', { repos: 8 }), TIR('tir d’Armageddon 2'), COUPE ] } ] },

    { titre: 'Paillasse & Compagnie', modules: [
      LABO_M([
        APPEL('labo', 'la pièce', { lieu: 'piece' }, { repos: 8 }), APPEL('labo', 'la paillasse', { lieu: 'paillasse' }), LABO('goutte', 'la goutte tombe', { repos: 8 }), LABO('or', 'la pluie d’or', { repos: 8 }),
        LABO('microscope', 'le microscope', { repos: 10, g: 'tout' }), LABO('plongee', 'la plongée dans la lame', { repos: 10, delai: 60000 }), LABO('console', 'la console électronique'),
        LABO('pain', 'le pain sorti de l’étuve'), LABO('horloge', 'l’horloge de l’étuve', { g: 'rien', repos: 8 }),
        APPEL('labo', 'la cuisine', { lieu: 'cuisine' }), LABO('volcan', 'le volcan', { repos: 8 }),
        APPEL('labo', 'le repaire', { lieu: 'repaire' }, { repos: 8 }), LABO('chaudron', 'le chaudron', { g: 'rien', repos: 8 }), LABO('dentifrice', 'le dentifrice géant', { g: 'rien', repos: 8 }), COUPE ], { verifAttente: true, son: true, sonGestes: ['lent'] }) ] },

    { titre: 'Musique et sons', modules: [
      { m: 'resonance', titre: 'Résonance', son: SON, sansBilan: true, scenes: [
        SCENE('spectacle', 'visions', { g: 'rien' }), SCENE('eclairer', 'éclairer'), { sc: 'regie', nom: 'la régie', g: 'leger', repos: 10, preuve: '.rs-regie-scene', echec: 'la régie ne s’est pas ouverte' } ] },
      { m: 'cymatique', titre: 'La Note qu’on peut ramasser', son: { mn: 'cy-frapper' }, sansBilan: true, scenes: [ SCENE('plaque', 'plaque', { g: 'rien' }), SCENE('cuve', 'cuve', { g: 'rien' }), COUPE, MN('son', 'le son remis', { repos: 2 }), SCENE('verre', 'verres'), SCENE('flammes', 'flammes', { g: 'rien' }), SCENE('concert', 'concert') ] },
      { m: 'herbier', titre: 'L’Herbier de l’infini', son: SON, sansBilan: true, scenes: [ { ici: true, nom: 'plongée', g: 'rien', repos: 10 },
        SCENE('fougere', 'la fougère', { g: 'rien' }), SCENE('flamme', 'les flammes', { g: 'rien' }), SCENE('chou', 'le romanesco', { g: 'rien' }) ] },
      { m: 'artifice', titre: 'Les feux d’artifice', son: SON, sonGestes: [], sansBilan: true, scenes: [
        { cible: { xy: [0.5, 0.35], nom: 'le ciel' }, nom: 'une bombe', g: 'rien' },
        { mn: 'final', nom: 'son en charge : le bouquet final', g: 'rien', repos: 16 } ] },
      { m: 'sillage', titre: 'Sillage', son: SON, sansBilan: true, scenes: [ { sc: 'cathedrale', nom: 'vue suivante', g: 'leger', repos: 8 } ] } ] },

    { titre: 'L’Orchestre impossible : tous les instruments', modules: [
      { m: 'lutherie', titre: 'L’Orchestre impossible', sonApres: true, son: { mn: 'demo' }, sonGestes: [], scenes: [
        { s: '.lu-objet[aria-label="L’Arche invisible"]', nom: 'L’Arche invisible' },
        ...['La Rouleuse de billes', 'Le Grognon', 'La Chorale de cailloux', 'La Boîte à musique à percer', 'Les Verres mouillés', 'Le Carillon des vents', 'Le Chœur des ombres', 'La Dompteuse d’orage', 'Le Manège des illusions', 'La Grimace']
          .map((n) => ({ s: '.lu-objet[aria-label="' + n + '"]', avant: [{ mn: 'atelier', vite: true }], nom: n, g: 'rien', repos: 6 })),
        { cible: { s: '[data-mn^="morceau-"]' }, avant: [{ mn: 'atelier', vite: true }, { mn: 'concert' }], nom: 'le petit concert', g: 'rien', repos: 30 }, COUPE ] } ] },

    { titre: 'La boutique : entrées, écrans d’attente, sons', modules: [
      BOUTIQUE([
        { muet: true, nom: 'sans l’analyse du journal' },
        PORTE('jouets', 'futur-bulles', 'bulles', 'entrer par la machine à bulles', 'entree-bulles'),
        PORTE('jouets', 'futur-arcade', 'fracas', 'entrer dans Fracas par son objet', 'entree-fracas'),
        PORTE('seuil', 'futur-murmurations', 'murmuration', 'entrer par l’objet de la murmuration', 'entree-murmuration'),
        PORTE('serre', 'futur-lucioles', 'lucioles', 'entrer par l’objet des lucioles', 'entree-lucioles'),
        PORTE('grenier', 'futur-ombres', 'phare', 'entrer par le drap du grenier', 'entree-phare', { haut: 0.3 }),
        PORTE('grande-salle/gs-horloge', 'lune', 'rouages', 'entrer par la lune du cadran', 'entree-rouages'),
        PORTE('labo', 'module-paillasse', 'paillasse', 'entrer au labo par la grande paillasse', 'entree-labo', { vers: { m: 'paillasse', hash: 'paillasse' } }),
        PORTE('labo', 'futur-microscopes', 'paillasse', 'entrer par les microscopes', 'entree-microscopes', { vers: { m: 'paillasse', hash: 'microscopes' } }),
        PORTE('labo', 'futur-moisissures', 'paillasse', 'entrer par l’étuve', 'entree-etuve', { vers: { m: 'paillasse', hash: 'etuve' } }) ], { son: SON }),
      DEMARRE('asteria', 'Astéria (écran d’attente)', { verifAttente: true }),
      DEMARRE('fracas', 'Fracas ! (écran d’attente)', { verifAttente: true }),
      BOUTIQUE([ { op: 'lieu', lieu: 'seuil', nom: 'la rue', g: 'leger' }, { op: 'lieu', lieu: 'jouets', nom: 'les jouets' }, MN('plan', 'le plan'), VRAI('plan', 'le plan, au doigt') ], { titre: 'La boutique, les lieux' }) ] },

    /* la mémoire monte-t-elle, la tablette chauffe-t-elle ? Dix ouvertures d'affilée du module qui s'est arrêté, puis dix modules lourds à la suite */
    { titre: 'Endurance : dix ouvertures d’affilée', modules: [
      BOUTIQUE([ { op: 'lieu', lieu: 'grande-salle', nom: 'la grande salle (au début)', g: 'rien' } ], { titre: 'La boutique, au début', sansQuestions: true }),
      ...Array.from({ length: 10 }, (_, k) => DEMARRE('fracas', 'Fracas !, ouverture ' + (k + 1), { nomOuverture: k === 0 ? 'ouverture (au début)' : k === 9 ? 'ouverture (à la fin)' : 'ouverture ' + (k + 1), repos: 3 })),
      BOUTIQUE([ { op: 'lieu', lieu: 'grande-salle', nom: 'la grande salle (à la fin)', g: 'rien' } ], { titre: 'La boutique, à la fin', sansQuestions: true }) ] },
    { titre: 'Endurance : dix modules lourds à la suite', modules: [
      DEMARRE('asteria', 'Astéria, 1re fois', { nomOuverture: 'ouverture (au début)', repos: 4 }),
      DEMARRE('phare', 'Le phare', { repos: 4 }), DEMARRE('rouages', 'Le Temps des rouages', { repos: 4 }), DEMARRE('lucioles', 'Les lucioles', { nomOuverture: 'ouverture sur la feuille', repos: 4 }),
      LABO_M([], { sansBilan: true, sansQuestions: true, repos: 4 }), DEMARRE('asteria', 'Astéria, 2e fois', { nomOuverture: 'deuxième ouverture', repos: 4 }), DEMARRE('murmuration', 'La murmuration', { repos: 4 }),
      DEMARRE('bulles', 'La peau du ciel', { repos: 4 }), DEMARRE('grenier', 'La Compagnie du Grenier', { repos: 4 }), DEMARRE('asteria', 'Astéria, 3e fois', { nomOuverture: 'ouverture (à la fin)', repos: 4 }) ] },

    { titre: 'Matières : eau, feu, sable, lave, encres vivantes', modules: [
      { m: 'iles', titre: 'Les Îles de la casserole', son: SON, sansBilan: true, scenes: [ SCENE('ile', 'L’île', { repos: 8 }), SCENE('temps', 'Temps', { g: 'rien' }), SCENE('archipel', 'Archipel'), SCENE('terre', 'La Terre', { repos: 8 }) ] },
      LOURD('eau', 'L’Eau', [ MN('regarder', 'Regarder', { g: 'tout' }), COUPE ]),
      LOURD('lave', 'La lampe à lave', [ SCENE('boule', 'la boule') ]),
      LOURD('sable', 'Le sable', [ SCENE('dunes', 'les dunes', { g: 'tout' }) ]),
      LOURD('feu', 'Le feu', [ SCENE('foyer', 'le foyer', { g: 'tout' }) ]),
      { m: 'ferrofluide', titre: 'Le Hérisson liquide', son: SON, sansBilan: true, repos: 4, scenes: [ MN('spectacle', 'La Table', { g: 'leger' }), SCENE('foret', 'Forêt de pointes'), SCENE('ballet', 'Le Ballet', { repos: 8 }) ] },
      { m: 'mycelium', titre: 'Le Mycélium', son: SON, sansBilan: true, repos: 4, scenes: [ { ici: true, nom: 'la colonie', g: 'tout' }, SCENE('combat', 'le combat', { g: 'rien' }), SCENE('foret', 'la forêt souterraine', { g: 'rien' }), SCENE('reverie', 'la rêverie'), COUPE ] } ] },

    { titre: 'Le petit monde vivant', modules: [
      { m: 'blob', titre: 'Le Blob', sansBilan: true, repos: 4, scenes: [ { ici: true, nom: 'le vivarium', g: 'leger', repos: 8 }, { sc: 'saint-flocon', nom: 'Saint-Flocon', g: 'rien', repos: 12, insister: true, preuve: '.bl[data-scene=saint-flocon]', delai: 30000, echec: 'Saint-Flocon ne s’est pas ouvert' } ] },
      LOURD('fourmiliere', 'La Fourmilière', [ SCENE('europe', 'Le grand terrain d’Europe', { g: 'tout' }) ]),
      LOURD('ruche', 'Ruche', [ SCENE('ruche', 'La fleur') ]),
      LOURD('refuge', 'Le refuge vivant', [ SCENE('desert', 'le désert', { repos: 4 }), { vrai: 'villages', nom: 'le village', repos: 10 } ]),
      LOURD('arachnofolies', 'Arachnofolies', [ { ici: true, nom: 'Épeire diadème', g: 'tout' } ]),
      { m: 'maladroits', titre: 'Les maladroits', sansBilan: true, scenes: [ { ici: true, nom: 'le galet seul', repos: 14 }, { mn: 'fratrie', deja: true, nom: 'la fratrie', g: 'tout', repos: 10 } ] },
      LOURD('egide', 'Égide', [ { ici: true, nom: 'la sphère', g: 'tout' } ]),
      LOURD('abysses', 'Les abysses', [ MN('voyage', 'le grand voyage', { repos: 3 }), { s: '[data-mn=quinze]', nom: 'voyage féerique', g: 'rien', repos: 12 } ]) ] },

    { titre: 'Formes, cristaux et lumière', modules: [
      LOURD('cristal', 'Le Cristal', [ SCENE('pierre', 'Pierres'), SCENE('jardin', 'Jardin'), COUPE ]),
      LOURD('sirop', 'La Lettre dans le sirop', [ SCENE('sillage', 'Cuves', { g: 'tout' }) ]),
      LOURD('graveur', 'Le Graveur à deux mains', [ SCENE('compas', 'Compas'), SCENE('cuivre', 'Cuivre') ]),
      LOURD('kaleidoscope', 'La Cathédrale de poche', [ SCENE('eclats', 'Tube', { g: 'tout' }) ]),
      LOURD('chaos', 'Le Tisserand du chaos', [ SCENE('voliere', 'Les fils', { g: 'tout' }) ]),
      LOURD('lois', 'L’Aquarium des lois', [ SCENE('jardin', 'Jardin') ]),
      LOURD('nimbus', 'Nimbus', [ SCENE('medusa', 'la marée des méduses'), MN('foudre', 'la foudre', { g: ['rafale'] }) ]),
      LOURD('lumiere', 'Lumière', [ { ici: true, nom: 'l’atelier' }, SCENE('console', 'Console'), SCENE('laser', 'Laser') ]) ] },

    { titre: 'La peau du ciel, tous les lieux', modules: [
      { m: 'bulles', titre: 'La peau du ciel', verifAttente: true, son: SON, sonGestes: ['rafale'], scenes: [
        BULLES('bulle', 'une seule, immense', 'une bulle immense', { g: 'tout', qualites: true }), BULLES('bulle', 'immense et cinquante', 'immense et cinquante'), BULLES('bulle', 'tout éclate', 'tout éclate', { g: 'rien' }),
        BULLES('bulle', 'fumée et gigognes', 'fumée et gigognes'), BULLES('bulle', 'dedans', 'dedans la bulle', { repos: 8 }),
        BULLES('etabli', null, 'l’établi', { g: 'rien' }), BULLES('ville', 'mousse', 'la ville de savon'), BULLES('ville', 'vitrail', 'le vitrail'),
        BULLES('sculptures', 'les quatre', 'les quatre sculptures', { g: 'rien' }), BULLES('sculptures', 'le cadre', 'le cadre'), BULLES('sculptures', 'les anneaux', 'les anneaux'), BULLES('sculptures', 'le cube, films qui se rééquilibrent', 'le cube de savon'), BULLES('sculptures', 'les deux bulles', 'les deux bulles'),
        BULLES('gel', 'liquide', 'le gel liquide'), BULLES('gel', 'à demi prise', 'le gel', { repos: 8 }), BULLES('gel', 'prise', 'le gel pris'),
        BULLES('defouloir', 'défouloir : mousse au repos', 'le défouloir au repos'), BULLES('defouloir', 'défouloir : dix doigts', 'le défouloir, dix doigts'),
        BULLES('geantes', 'tunnel', 'la géante en tunnel'), BULLES('geantes', 'détachée', 'la géante détachée', { g: 'tout' }), COUPE ] } ] },

    { titre: 'Jeux et histoires', modules: [
      { m: 'badaboum', titre: 'Badaboum & Fils', sansBilan: true, scenes: [
        { s: '.bf-btn', t: 'Au boulot', nom: 'le bureau', g: 'rien' }, { s: '.bf-fiche', i: 0, nom: 'la pose des charges' },
        { mn: 'regarder', avant: [{ mn: 'retour' }], toujours: true, nom: 'un chantier qui tombe', g: 'rien', repos: 15 } ] },
      { m: 'patatras', titre: 'La Maison Patatras', sansBilan: true, scenes: [
        { s: '.mp-b', t: 'Entrer', nom: 'la maison en coupe', g: 'rien' }, { s: '.mp-zone.mp-allumee', i: 0, nom: 'une pièce et sa fiche', g: 'rien' }, { s: '.mp-regarder', nom: 'une machine', g: 'rien', repos: 12 } ] },
      { m: 'grenier', titre: 'La Compagnie du Grenier', sansBilan: true, scenes: [
        { ici: true, nom: 'l’ouverture', g: 'leger', repos: 8 }, { mn: 'outil-train', nom: 'le dépôt', g: 'rien', insister: true, preuve: '#depot.vu', echec: 'le dépôt ne s’est pas ouvert' },
        { s: '#toast button', t: 'Le conduire', avant: [{ mn: 'outil-train', vite: true }, { mn: 'sur-la-voie' }, { s: '#toast button', t: 'La plus longue' }], toujours: true, nom: 'conduire', g: 'rien', repos: 10, preuve: '#conduite.vu', echec: 'le train n’est pas conduit' },
        { mn: 'carnet-defis', avant: [{ s: '#cond-fermer', vite: true }, { mn: 'carnet' }], nom: 'les défis', g: 'rien', preuve: '#df-liste', echec: 'la liste des défis ne s’est pas ouverte' }, COUPE ] },
      LOURD('auberge', 'L’Auberge', [ SCENE('masque', 'Le masque dans la niche') ]),
      { m: 'aquareve', titre: 'Aquarêve', sansBilan: true, scenes: [ { s: '[data-mn=blanche]', avant: [{ mn: 'neuve' }], toujours: true, apres: [{ s: '#yesPage', vite: true }], nom: 'peindre', g: 'tout' } ] },
      DEMARRE('cherche', 'Le grand livre des trouvailles') ] },

    { titre: 'Menus et manettes', modules: [
      { m: 'grenier', titre: 'La Compagnie du Grenier', sansBilan: true, scenes: [
        { s: '[data-mn=rond-haut]', nom: 'le menu du haut', g: 'rien', repos: 2 }, { s: '[data-mn=rond-bas]', nom: 'les deux menus ouverts', g: 'rien', repos: 4 },
        SCENE('grenier', 'manette virtuelle au grenier', { g: 'rien', repos: 3 }) ] },
      { m: 'fracas', titre: 'Fracas !', sansBilan: true, scenes: [ SCENE('atelier', 'manette virtuelle chez Fracas', { g: 'rien', repos: 4 }) ] },
      { m: 'lucioles', titre: 'Les lucioles', sansBilan: true, repos: 4, scenes: [
        { s: '[data-mn=rond-haut]', nom: 'le menu au calme', g: 'rien', repos: 2 }, { s: '[data-mn=rond-bas]', nom: 'les deux menus au calme', g: 'rien', repos: 4 } ] } ] },
  ];
  window.VOYAGES_PARCOURS.forEach((p, i) => { p.n = i + 1; });

  /* Ce que la TABLETTE mesurait : version 11 (27/12), à défaut version 10 (25/12). « module|étape » → [images par seconde au repos,
     pire arrêt à l'arrivée ou au retour en ms, ouverture en s, version]. null : pas mesuré. */
  window.VOYAGES_REFERENCE = {"iles|ouverture à froid": [20, 533, 2, "v10"], "iles|L’île": [30, 167, null, "v10"], "iles|Temps": [20, 617, null, "v10"], "iles|Archipel": [6.7, 650, null, "v10"], "iles|Casserole": [7.7, 867, null, "v10"], "iles|grand voyage": [61, 334, null, "v10"], "iles|grand voyage · tableau 2": [20, 167, null, "v10"], "iles|grand voyage · tableau 3": [20, 417, null, "v10"], "iles|retour à la boutique": [null, 67, null, "v10"], "herbier|ouverture à froid": [30, 684, 2, "v10"], "herbier|plongée": [61, null, null, "v10"], "herbier|la fougère": [30, 183, null, "v10"], "herbier|les flammes": [61, 167, null, "v10"], "herbier|le romanesco": [61, 850, null, "v10"], "herbier|retour à la boutique": [null, 50, null, "v10"], "maladroits|ouverture à froid": [61, 1834, 4.7, "v10"], "maladroits|le galet seul": [61, null, null, "v10"], "maladroits|la fratrie": [61, null, null, "v10"], "resonance|ouverture à froid": [61, 517, 2.3, "v10"], "resonance|écouter": [61, null, null, "v10"], "resonance|visions": [30, 167, null, "v10"], "resonance|éclairer": [61, 767, null, "v10"], "resonance|jouer": [61, 83, null, "v10"], "resonance|retour à la boutique": [null, 50, null, "v10"], "cymatique|ouverture à froid": [61, 1000, 2.4, "v11"], "cymatique|plaque": [61, 100, null, "v10"], "cymatique|cuve": [30, 150, null, "v10"], "cymatique|verres": [61, 883, null, "v11"], "cymatique|flammes": [30, 167, null, "v10"], "cymatique|concert": [20, 650, null, "v10"], "cymatique|retour à la boutique": [null, 67, null, "v11"], "arachnofolies|ouverture à froid": [61, 650, 2.6, "v10"], "arachnofolies|Épeire diadème": [61, 150, null, "v10"], "arachnofolies|les perles": [61, 100, null, "v10"], "arachnofolies|chantier": [61, 83, null, "v10"], "arachnofolies|harpe": [61, 133, null, "v10"], "arachnofolies|retour à la boutique": [null, 50, null, "v10"], "fourmiliere|ouverture à froid": [10, 1250, 4.3, "v10"], "fourmiliere|Le grand terrain d’Europe": [30, 184, null, "v10"], "fourmiliere|la coupe": [61, 150, null, "v10"], "fourmiliere|Nuit des phéromones": [61, 117, null, "v10"], "fourmiliere|vitesse ×10": [61, 133, null, "v10"], "fourmiliere|retour à la boutique": [null, 67, null, "v10"], "aquareve|ouverture à froid": [61, 1234, 10, "v11"], "aquareve|le martin-pêcheur": [61, 67, null, "v10"], "aquareve|peindre": [61, 333, null, "v10"], "aquareve|retour à la boutique": [null, 33, null, "v11"], "mycelium|ouverture à froid": [61, 734, 29.8, "v11"], "mycelium|la colonie": [30, null, null, "v10"], "mycelium|le combat": [61, 383, null, "v10"], "mycelium|la forêt souterraine": [61, 883, null, "v10"], "mycelium|la rêverie": [30, 217, null, "v10"], "mycelium|retour à la boutique": [null, 67, null, "v11"], "ferrofluide|ouverture à froid": [15, 684, 2.1, "v10"], "ferrofluide|La Table": [30, 50, null, "v10"], "ferrofluide|Forêt de pointes": [30, 50, null, "v10"], "ferrofluide|Le Ballet": [30, 67, null, "v10"], "ferrofluide|retour à la boutique": [null, 50, null, "v10"], "lumiere|ouverture à froid": [61, 583, 3.1, "v10"], "lumiere|l’atelier": [61, null, null, "v10"], "lumiere|Console": [61, 217, null, "v10"], "lumiere|Laser": [61, 584, null, "v10"], "lumiere|Spectacles": [61, 233, null, "v10"], "lumiere|retour à la boutique": [null, 33, null, "v10"], "lutherie|ouverture à froid": [61, 2350, 3.9, "v10"], "lutherie|L’Arche invisible": [61, 300, null, "v10"], "lutherie|Le Grognon": [61, 1950, null, "v10"], "lutherie|La Chorale de cailloux": [61, 1067, null, "v10"], "lutherie|La Rouleuse de billes": [61, 2284, null, "v10"], "lutherie|La Boîte à musique à percer": [61, 917, null, "v10"], "lutherie|Les Verres mouillés": [61, 567, null, "v10"], "lutherie|Le Carillon des vents": [61, 1234, null, "v10"], "lutherie|Le Chœur des ombres": [30, 1250, null, "v10"], "lutherie|La Dompteuse d’orage": [61, 1233, null, "v10"], "lutherie|Le Manège des illusions": [61, 967, null, "v10"], "lutherie|La Grimace": [61, 1033, null, "v10"], "lutherie|le petit concert": [61, 34, null, "v10"], "lutherie|retour à la boutique": [null, 50, null, "v10"], "fracas|ouverture à froid": [61, 684, 2, "v11"], "fracas|l’écran titre": [63, null, null, "v10"], "fracas|niveau 1": [59, 276, null, "v10"], "fracas|un tir au niveau 1": [61, null, null, "v10"], "fracas|niveau 3": [30, 933, null, "v10"], "fracas|un tir au niveau 3": [30, null, null, "v10"], "fracas|niveau 8": [61, 500, null, "v10"], "fracas|un tir au niveau 8": [30, null, null, "v10"], "fracas|niveau 10": [30, 400, null, "v10"], "fracas|un tir au niveau 10": [30, null, null, "v10"], "fracas|Armageddon": [30, 283, null, "v10"], "fracas|un tir d’Armageddon": [30, null, null, "v10"], "fracas|l’atelier": [30, 300, null, "v10"], "fracas|le cinéma": [30, 300, null, "v10"], "fracas|retour à la boutique": [null, 50, null, "v11"], "cherche|ouverture à froid": [61, 400, 2.2, "v10"], "cherche|le livre": [61, null, null, "v10"], "cherche|le sommaire": [61, 133, null, "v10"], "cherche|une planche": [61, 133, null, "v10"], "cherche|un tableau": [61, 150, null, "v10"], "cherche|les six grands": [61, 183, null, "v10"], "cherche|un grand tableau": [61, 267, null, "v10"], "cherche|retour à la boutique": [null, 33, null, "v10"], "patatras|ouverture à froid": [61, 117, null, "v10"], "patatras|l’écran titre": [61, null, null, "v10"], "patatras|la maison en coupe": [61, 233, null, "v10"], "patatras|une pièce et sa fiche": [61, 217, null, "v10"], "patatras|une machine": [30, 2101, null, "v10"], "patatras|l’atelier": [20, 533, null, "v10"], "patatras|retour à la boutique": [null, 50, null, "v10"], "badaboum|ouverture à froid": [61, 117, 1.9, "v10"], "badaboum|l’écran titre": [61, null, null, "v10"], "badaboum|le bureau": [61, 200, null, "v10"], "badaboum|la pose des charges": [59, 1167, null, "v10"], "badaboum|un chantier qui tombe": [20, 150, null, "v10"], "badaboum|le chantier libre": [61, 117, null, "v10"], "badaboum|retour à la boutique": [null, 50, null, "v10"], "blob|ouverture à froid": [61, 1150, 7.6, "v10"], "blob|le vivarium": [20, null, null, "v10"], "blob|malaxer": [30, 184, null, "v10"], "blob|le labyrinthe": [30, 133, null, "v10"], "blob|les chemins de fer": [61, 267, null, "v10"], "blob|Saint-Flocon": [61, 1267, null, "v10"], "blob|la bande-annonce (au bout d’une partie)": [61, null, null, "v10"], "blob|retour à la boutique": [null, 50, null, "v10"], "grenier|ouverture à froid": [61, 2401, 6.8, "v10"], "grenier|l’ouverture": [61, null, null, "v10"], "grenier|le dépôt": [61, 217, null, "v10"], "grenier|conduire": [30, 117, null, "v10"], "grenier|un ovale sur le tapis": [61, 84, null, "v10"], "grenier|un déraillement": [61, 183, null, "v10"], "grenier|les défis": [61, 1050, null, "v10"], "grenier|le grenier entier": [61, 83, null, "v10"], "grenier|retour à la boutique": [null, 50, null, "v10"], "bulles|ouverture à froid": [61, 1050, 3.6, "v11"], "bulles|dedans la bulle": [61, null, null, "v11"], "bulles|le gel": [61, null, null, "v11"], "bulles|le cube de savon": [61, null, null, "v11"], "bulles|le défouloir, dix doigts": [61, null, null, "v11"], "bulles|retour à la boutique": [null, 50, null, "v11"], "murmuration|ouverture à froid": [61, 1500, 1.9, "v11"], "murmuration|le marais au couchant": [61, null, null, "v11"], "murmuration|voler avec eux": [61, null, null, "v11"], "murmuration|retour à la boutique": [null, 33, null, "v11"], "lucioles|ouverture à froid": [12, 2651, 6.8, "v11"], "lucioles|la vallée": [20, null, null, "v11"], "lucioles|l’arbre-phare": [30, 233, null, "v11"], "lucioles|retour à la boutique": [null, 67, null, "v11"], "phare|ouverture à froid": [6.7, 1300, 5.3, "v11"], "phare|la mer": [10, 650, null, "v11"], "phare|la lanterne": [20, 200, null, "v11"], "phare|retour à la boutique": [null, 67, null, "v11"], "asteria|ouverture à froid": [61, 3701, 6, "v11"], "asteria|Soleil de près": [30, null, null, "v11"], "asteria|Saturne et ses anneaux": [30, null, null, "v11"], "asteria|Jupiter": [30, null, null, "v11"], "asteria|retour à la boutique": [null, 51, null, "v11"], "fracas|chapitre 5, curling": [15, null, null, "v11"], "fracas|tir au chapitre 5": [15, 217, null, "v11"], "fracas|Armageddon : la pièce montée": [8.3, null, null, "v11"], "fracas|tir d’Armageddon 1": [10, 367, null, "v11"], "paillasse|ouverture à froid": [61, 2217, 14.5, "v11"], "paillasse|le microscope": [61, null, null, "v11"], "paillasse|retour à la boutique": [null, 50, null, "v11"], "bulles|une bulle immense": [61, null, null, "v11"], "bulles|immense et cinquante": [61, null, null, "v11"], "bulles|tout éclate": [61, null, null, "v11"], "bulles|fumée et gigognes": [61, null, null, "v11"], "bulles|l’établi": [61, null, null, "v11"], "bulles|la ville de savon": [61, null, null, "v11"], "bulles|le vitrail": [61, null, null, "v11"], "bulles|les quatre sculptures": [61, null, null, "v11"], "bulles|le cadre": [61, null, null, "v11"], "bulles|les anneaux": [61, null, null, "v11"], "bulles|les deux bulles": [61, null, null, "v11"], "bulles|le gel liquide": [61, null, null, "v11"], "bulles|le gel pris": [61, null, null, "v11"], "bulles|le défouloir au repos": [59, null, null, "v11"], "bulles|la géante en tunnel": [61, null, null, "v11"], "bulles|la géante détachée": [61, null, null, "v11"], "asteria|le Système solaire": [61, null, null, "v11"], "asteria|la Terre": [59, null, null, "v11"], "asteria|la Lune": [30, null, null, "v11"], "asteria|Mars": [30, null, null, "v11"], "asteria|Io": [30, null, null, "v11"], "asteria|Europe": [30, null, null, "v11"], "asteria|Titan": [61, null, null, "v11"], "asteria|Encelade": [61, null, null, "v11"], "asteria|Triton": [61, null, null, "v11"], "asteria|la ceinture de Kuiper": [61, null, null, "v11"], "asteria|le nuage d’Oort": [61, null, null, "v11"], "asteria|la Fabrique": [61, null, null, "v11"], "fracas|le livre des chapitres": [61, null, null, "v11"], "fracas|chapitre 1, la fête": [15, null, null, "v11"], "fracas|tir au chapitre 1": [15, 334, null, "v11"], "fracas|chapitre 2, la cuisine": [20, null, null, "v11"], "fracas|tir au chapitre 2": [20, 217, null, "v11"], "fracas|chapitre 3, la salle de bains": [15, null, null, "v11"], "fracas|tir au chapitre 3": [15, 300, null, "v11"], "fracas|chapitre 4, la foire": [20, null, null, "v11"], "fracas|tir au chapitre 4": [20, 250, null, "v11"], "fracas|chapitre 6, le laboratoire": [15, null, null, "v11"], "fracas|tir au chapitre 6": [15, 250, null, "v11"], "fracas|chapitre 7, le grenier": [20, null, null, "v11"], "fracas|tir au chapitre 7": [15, 234, null, "v11"], "fracas|chapitre 8, le théâtre": [15, null, null, "v11"], "fracas|tir au chapitre 8": [15, 267, null, "v11"], "fracas|agilité : la table des fragiles": [20, null, null, "v11"], "fracas|tir d’agilité": [20, 317, null, "v11"], "fracas|Armageddon : tout doit disparaître": [12, null, null, "v11"], "fracas|tir d’Armageddon 2": [null, 350, null, "v11"], "boutique|entrer par l’objet de la murmuration": [null, 901, null, "v11"], "murmuration|la plage": [61, null, null, "v11"], "murmuration|le verger de juin": [61, null, null, "v11"], "murmuration|le pré d’automne": [20, null, null, "v11"], "murmuration|une journée entière": [30, null, null, "v11"], "boutique|entrer par l’objet des lucioles": [null, 2400, null, "v11"], "lucioles|ouverture sur la feuille": [12, 1517, null, "v11"], "lucioles|la haie écartée": [15, 284, null, "v11"], "lucioles|une lumière du village éteinte": [20, 217, null, "v11"], "lucioles|une branche touchée": [30, 150, null, "v11"], "lucioles|le chemin": [61, 117, null, "v11"], "boutique|entrer par le drap du grenier": [null, 2050, null, "v11"], "phare|le film": [20, 133, null, "v11"], "phare|la main rendue": [20, 150, null, "v11"], "phare|la carte postale": [20, 967, null, "v11"], "phare|la carte refermée": [20, 184, null, "v11"]};
  /* détails connus, repris à côté de la nouvelle mesure */
  window.VOYAGES_REFERENCES = {
    'mycelium|ouverture à froid': 'ouvert en 29,8 s, pire 734 ms (27/12 ; 6,8 s le 25/12)', 'asteria|le Système solaire': '61 i/s, un arrêt de 1 784 ms au pincement (27/12)', 'paillasse|le microscope': 'un arrêt de 1 367 ms au repos (27/12)',
    'asteria|la Fabrique': 'un arrêt de 933 ms à la rafale (27/12)', 'lucioles|longue pose de 8 s': 'jamais essayée (27/12)',
  };
})();
