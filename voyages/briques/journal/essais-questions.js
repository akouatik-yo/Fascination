/* Voyages · essais automatiques : les questions posées à la personne qui regarde (données, à relire et compléter).
   Rangées par module, puis par la clé (`cle`) d'une étape d'essais-parcours.js (à défaut : son nom) : la question vient juste après cette étape, la scène continue derrière.
   Clés communes à tous les modules : ouverture (juste après l'arrivée), son (après avoir allumé le son), fin (en quittant).
   La carte de synthèse « Tu y reviendrais ? » s'ajoute seule à la fin d'un module (sauf sansBilan) : ne pas l'écrire ici.

   Formes :
     { t: 'etoiles', q: 'question', gauche: 'ce que vaut 1', droite: 'ce que vaut 5' }
     { t: 'choix', q: 'question', r: ['2 à 4 réponses'], plusieurs: true }           plusieurs : on peut en cocher plus d'une
     { t: 'action', q: 'consigne', duree: 12, puis: { … une question } }              la personne a la main ; ses touchers sont mesurés
     { t: 'comparer', q: 'question', a: { niveau: 'haute', echelle: 1 }, b: { … } }   deux images, l'ordre est tiré au sort
   Facultatif : ecoute: 5 (secondes d'écoute avant la question) · avant: [cibles à toucher d'abord] · bonus: true (sautée si le temps manque).
   Règles : tutoiement, formulation neutre, une seule idée par question, rien qu'une mesure sache déjà, une ou deux par module.
   Le son et la beauté surtout ; rien sur les menus, les textes ni la pédagogie (reportés), rien de déjà tranché : ce qui a eu son avis en version 10 ou 11
   (bulles, Soleil, Fabrique, nuit des lucioles, Armageddon, livre des chapitres) n'est plus demandé. Une même question ne revient pas d'un parcours à l'autre. */
(function () {
  'use strict';
  const SON = (q) => ({ t: 'choix', q, r: ['Il me plaît', 'Il me lasse', 'Il grésille ou se coupe', 'Je n’entends rien'], ecoute: 3 });

  window.VOYAGES_QUESTIONS = {
    grenier: {
      'les deux menus ouverts': [{ t: 'choix', q: 'Les dessins des deux menus sont-ils clairs ?', r: ['Tous clairs', 'Certains m’échappent'] }, { t: 'choix', q: 'Les deux menus ouverts laissent-ils assez de place ?', r: ['Oui', 'C’est juste', 'Non, ils cachent le jeu'] }],
      'manette virtuelle au grenier': [{ t: 'action', q: 'Choisis une pièce puis déplace-la avec la manette virtuelle, jusqu’à la poser exactement où tu veux.', duree: 40, puis: { t: 'choix', q: 'La manette virtuelle est-elle précise ?', r: ['Oui, précise', 'Trop vive', 'Trop lente', 'Elle n’est pas apparue'], plusieurs: true } }],
    },
    /* d'abord les sons jamais jugés */
    rouages: {
      son: [SON('Le tic-tac et les bruits des rouages ?')],
      'la vue en mouvement': [{ t: 'choix', q: 'Quand les roues tournent, vois-tu des traînées derrière elles ?', r: ['Non', 'Un peu', 'Oui, elles gênent'] }],
      'le gros plan': [{ t: 'choix', q: 'De près, l’image te paraît-elle nette ?', r: ['Nette', 'Un peu floue', 'Floue'] }],
    },
    murmuration: { son: [SON('Les sons de la murmuration ?')] },
    lucioles: {
      'les deux menus au calme': [{ t: 'choix', q: 'Ici aussi, les deux menus ouverts laissent-ils assez voir la scène ?', r: ['Oui', 'C’est juste', 'Non'] }],
      son: [SON('Les sons de la nuit aux lucioles ?')],
      'le chemin': [{ t: 'etoiles', q: 'Les lucioles et les vers luisants te paraissent-ils vivants ?', gauche: 'pas du tout', droite: 'tout à fait' }],
    },
    phare: { son: [SON('Les sons du phare ?')], 'la sculpture et ses ombres': [{ t: 'choix', q: 'Les ombres ont-elles vraiment l’air de naître des lampes ?', r: ['Oui', 'À peu près', 'Non'] }] },
    feu: { son: [SON('Les sons du feu ?')],
      'le géant brûle': [{ t: 'etoiles', q: 'Le géant en flammes, est-ce le spectacle que tu voulais ?', gauche: 'pas du tout', droite: 'tout à fait' }, { t: 'choix', q: 'Les saccades te gênent-elles pendant qu’il brûle ?', r: ['Non, c’est fluide', 'Un peu', 'Oui'] }],
      'l’atelier du feu': [{ t: 'action', q: 'Pose deux ou trois pièces, puis mets-y le feu.', duree: 45, puis: { t: 'choix', q: 'Construire et allumer, est-ce facile au doigt ?', r: ['Oui', 'À peu près', 'Non'] } }] },
    maladroits: { son: [SON('Les bruits des maladroits ?')],
      'l’atelier des objets': [{ t: 'action', q: 'Assemble deux objets et trois pattes.', duree: 50, puis: { t: 'choix', q: 'Les pièces s’accrochent-elles là où tu veux ?', r: ['Oui', 'Pas toujours', 'Non'] } }] },
    refuge: { son: [SON('Les sons du refuge ?')],
      'l’aire de jeux': [{ t: 'choix', q: 'As-tu vu des créatures se traverser ou s’enfoncer dans le décor ?', r: ['Non', 'Une ou deux fois', 'Souvent'] }, { t: 'etoiles', q: 'Les jeux des créatures te plaisent-ils ?', gauche: 'pas du tout', droite: 'beaucoup' }] },
    /* Fracas : le défaut signalé le 28/12 (la fenêtre des munitions ne s'ouvrait pas toujours) */
    fracas: {
      'manette virtuelle chez Fracas': [{ t: 'action', q: 'Dans l’atelier, pose une pièce, choisis-la puis place-la avec la manette virtuelle.', duree: 40, puis: { t: 'choix', q: 'La manette virtuelle est-elle précise ?', r: ['Oui, précise', 'Trop vive', 'Trop lente', 'Elle n’est pas apparue'], plusieurs: true } }],
      'changer de munition': [{ t: 'action', q: 'Change de munition quatre ou cinq fois, en touchant celle qui est en main.', duree: 25, puis: { t: 'choix', q: 'La fenêtre s’est-elle ouverte, et la munition a-t-elle changé à chaque fois ?', r: ['Oui, à chaque fois', 'La fenêtre ne s’est pas toujours ouverte', 'La munition n’a pas toujours changé'], plusieurs: true } }],
    },
    /* sons refaits depuis la version 10, jamais rejugés */
    asteria: { son: [SON('L’ambiance sonore d’Astéria ?')] },
    resonance: { son: [SON('La musique recomposée de Résonance ?')] },
    herbier: { son: [SON('Les sons refaits de l’Herbier ?')] },
    cymatique: { son: [SON('La note de la plaque, maintenant ?')] },
    mycelium: { son: [SON('Le son du Mycélium ?')] },
    ferrofluide: { son: [SON('Le son du Hérisson liquide ?')] },
    iles: { son: [SON('Les sons des Îles ?')] },
    'paillasse#paillasse': { volcan: [SON('Les bruits du labo ?')] },
    lutherie: { son: [SON('Le son de l’Arche ?')] },
    artifice: { son: [{ t: 'choix', q: 'Les bombes sonnent-elles bien ?', r: ['Bien', 'Trop faibles', 'Elles grésillent', 'Je n’entends rien'], ecoute: 4 }] },
  };
})();
