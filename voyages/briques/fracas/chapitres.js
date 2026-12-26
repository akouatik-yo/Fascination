/* Fracas · les huit chapitres : un décor, dix niveaux. Sans DOM.
   FC.chapitres = [{ id, nom, phrase, decor, apporte:{ munitions, blocs, mecanismes, armes }, niveaux:[[id, genre, nom]] }]
   genre : 'casse' (casse-tête) | 'agilite' (canon sur rail) | 'salle' (grande salle, FC.armageddon) | 'armageddon'.
   Le décor du chapitre remplace celui du niveau (niveau.decor). Un id pas encore construit : la case est « à venir ».
   Un chapitre s'ouvre quand 6 niveaux du précédent sont réussis (tout ouvert pendant les essais). */
(function () {
  'use strict';
  var FC = globalThis.FC = globalThis.FC || {};
  FC.chapitresOuverture = 6;
  function C(id, nom, decor, phrase, apporte, niveaux) { return { id: id, nom: nom, decor: decor, phrase: phrase, apporte: apporte, niveaux: niveaux.map(function (n) { return { id: n[0], genre: n[1], nom: n[2] }; }) }; }
  var P = 'casse', A = 'agilite', S = 'salle', X = 'armageddon';
  FC.chapitres = [
    C('fete', 'La fête d’Anatole', 'fete', 'Cent deux ans, ça se fête. Avec précaution.',
      { munitions: ['boule', 'souffle', 'mousse'], blocs: ['bois', 'verre', 'carton'], mecanismes: ['corde et poulie', 'témoin qui regarde'], armes: ['bazooka', 'grenades'] }, [
      ['anniversaire', P, 'Joyeux anniversaire, Anatole'], ['ag-rangee', A, 'La rangée de flûtes'], ['accident', P, 'Un accident'], ['pinata', P, 'La piñata'], ['ag-pont', A, 'Le pont de chêne'],
      ['chat', P, 'Le chat sur le buffet'], ['ag-cachette', A, 'Cache-cache'], ['artifice', P, 'Le bouquet final'], ['arm-banquet', S, 'Banquet à volonté'], ['ar-piece-montee', X, 'La pièce montée']]),
    C('cuisine', 'La cuisine de l’oncle', 'cuisine', 'Ici, tout chauffe, tout coule, et rien n’est rangé.',
      { munitions: ['eau', 'braise', 'neige', 'fusions du creuset'], blocs: ['céramique', 'métal'], mecanismes: ['balance', 'coupelle percée', 'ressort'], armes: ['mitrailleuse', 'lance-flammes'] }, [
      ['tartine', P, 'La tartine'], ['ag-tabouret', A, 'Le tabouret'], ['aquarium', P, 'L’aquarium de tante Odette'], ['balance', P, 'La balance ment'], ['ag-carillon', A, 'Le carillon'],
      ['soupe', P, 'La soupe est froide'], ['ag-maneges', A, 'Le plateau à étages'], ['glacons', P, 'Trois glaçons, un sirop'], ['arm-conserves', S, 'La conserverie'], ['ar-reserve', X, 'La réserve de l’oncle']]),
    C('bain', 'La salle de bains', 'bain', 'Ça mousse, ça glisse, ça flotte.',
      { munitions: ['plume', 'colle', 'retard', 'savon'], blocs: ['éponge', 'savon', 'mousse'], mecanismes: ['toboggan', 'flottaison', 'éponge pendue'], armes: ['lance-mousse'] }, [
      ['canard', P, 'Le canard surgelé'], ['ag-cage', A, 'La cage'], ['chut', P, 'Chut !'], ['bonde', P, 'Le grand toboggan'], ['ag-cascade', A, 'La cascade'],
      ['rasoir', P, 'Le bain aux chandelles'], ['ag-lustre', A, 'Le lustre'], ['flottille', P, 'La flottille'], ['arm-docks', S, 'Les docks en toc'], ['ar-lavoir', X, 'La grande lessive']]),
    C('foire', 'La foire', 'foire', 'Tout rebondit, sauf la barbe à papa.',
      { munitions: ['rebond', 'grappe', 'verre'], blocs: ['caoutchouc', 'baudruche'], mecanismes: ['trampoline', 'ballon', 'moulin'], armes: ['lance-confettis'] }, [
      ['chevalier', P, 'Le chevalier de mauvaise foi'], ['ag-pyramide', A, 'La table des fragiles'], ['lune', P, 'Le canard et la lune'], ['manege', P, 'Le tir forain'], ['ag-mobile', A, 'Le grand mobile'],
      ['force', P, 'Le chamboule-tout'], ['ag-butoirs', A, 'Les butoirs'], ['ballons', P, 'Le marchand de ballons'], ['arm-cyclone', S, 'Les yeux du cyclone'], ['ar-foraine', X, 'La baraque à tout']]),
    C('banquise', 'La banquise', 'banquise', 'Couvre-toi. Et ne lèche rien.',
      { munitions: ['neige', 'bombe'], blocs: ['glace', 'neige'], mecanismes: ['gel', 'glissade', 'fonte'], armes: ['lance-neige'] }, [
      ['curling', P, 'Curling de salon'], ['ag-gel', A, 'Le premier gel'], ['pingouin', P, 'Le pingouin en retard'], ['banquise-pont', P, 'Le gué'], ['ag-patinoire', A, 'La patinoire'],
      ['igloo', P, 'Le sauna du pingouin'], ['ag-pont-glace', A, 'Le pont de glace'], ['avalanche', P, 'L’avalanche'], ['arm-glaces', S, 'Le palais des glaces'], ['ar-glacier', X, 'Le glacier']]),
    C('labo', 'Le laboratoire', 'labo', 'Ne touche à rien. Tire seulement.',
      { munitions: ['foudre', 'aimant'], blocs: ['métal', 'câble'], mecanismes: ['pile et fil', 'électroaimant', 'porte commandée'], armes: ['lance-éclairs', 'laser'] }, [
      ['piano', P, 'Le piano de Damoclès'], ['ag-pendule', A, 'Le pendule'], ['corneille', P, 'La corneille et la cruche'], ['circuit', P, 'Le court-circuit'], ['ag-contacts', A, 'Les trois boutons'],
      ['robot', P, 'Le robot de ménage'], ['ag-aimant', A, 'La tournante aimantée'], ['paratonnerre', P, 'Le paratonnerre'], ['arm-radio', S, 'Radio panique'], ['ar-centrale', X, 'La centrale']]),
    C('grenier', 'Le grenier', 'grenier', 'Cent ans de bazar, et de la poudre quelque part.',
      { munitions: ['sable', 'braise'], blocs: ['poudre', 'plâtre'], mecanismes: ['traînée de poudre', 'balancier', 'contrepoids'], armes: ['dynamite'] }, [
      ['train', P, 'Le 8 h 47'], ['ag-banquet', A, 'Le banquet en équilibre'], ['pharaon', P, 'La sieste du pharaon'], ['meche', P, 'La mèche lente'], ['ag-etages', A, 'Les deux étages'],
      ['souris', P, 'La souris et l’horloge'], ['ag-poudriere', A, 'La poudrière'], ['malle', P, 'La malle aux secrets'], ['arm-tours', S, 'Les tours infernales'], ['ar-demenagement', X, 'Le grand débarras']]),
    C('theatre', 'Le théâtre d’Odette', 'theatre', 'Elle rentre ce soir. Grande représentation.',
      { munitions: ['toutes'], blocs: ['or', 'cristal'], mecanismes: ['rideau', 'poulies des cintres', 'nacelle'], armes: ['toutes'] }, [
      ['souffleur', P, 'Le trou du souffleur'], ['ag-liege', A, 'Le coussin de liège'], ['machiniste', P, 'Les cintres'], ['orage', P, 'L’orage en coulisses'], ['ag-degel', A, 'Le grand dégel'],
      ['dragon', P, 'Le dragon en carton'], ['ag-tour', A, 'La tour finale'], ['odette', P, 'Elle arrive !'], ['arm-inventaire', S, 'Le grand inventaire'], ['ar-final', X, 'Tout doit disparaître']])
  ];
})();
