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
   Le son et la beauté surtout ; rien sur les menus, les textes ni la pédagogie (reportés), rien de déjà tranché. */
(function () {
  'use strict';
  const SON = (q) => ({ t: 'choix', q, r: ['Il me plaît', 'Il me lasse', 'Il grésille ou se coupe', 'Je n’entends rien'], ecoute: 3 });
  const BEAU = (q) => ({ t: 'etoiles', q, gauche: 'pas du tout', droite: 'très' });
  const SORTIE = { t: 'choix', q: 'En quittant le module, son bruit s’est-il arrêté ?', r: ['Oui, tout de suite', 'Il a traîné', 'Il continue', 'Il n’y avait pas de son'] };

  window.VOYAGES_QUESTIONS = {
    bulles: {
      son: [SON('Les sons des bulles ?')],
      'dedans la bulle': [BEAU('Dedans la bulle : est-ce beau ?')],
      'le gel': [BEAU('Le givre qui prend te paraît-il beau ?')],
      'le défouloir, dix doigts': [{ t: 'action', q: 'Écrase la mousse avec plusieurs doigts.', duree: 14, puis: { t: 'choix', q: 'La mousse a-t-elle suivi tes doigts ?', r: ['Tout de suite', 'Avec un léger retard', 'Trop de retard'] } }],
      'le vitrail': [BEAU('Le vitrail dans les reflets est-il beau ?')],
      'les deux bulles': [BEAU('Les sculptures de savon te paraissent-elles vraies ?')],
      'la géante détachée': [{ t: 'choix', q: 'Et la bulle géante ?', r: ['Magique', 'Jolie', 'Peu crédible'] }],
    },
    rouages: {
      son: [SON('Le tic-tac et les bruits des rouages ?')],
      'la vue en mouvement': [{ t: 'choix', q: 'En tournant autour de l’horloge, as-tu vu des saccades ?', r: ['Aucune', 'Quelques-unes', 'Beaucoup'] }],
      'le gros plan': [BEAU('De près, le métal te paraît-il vrai ?')],
      'l’Effeuilleuse': [{ t: 'etoiles', q: 'L’Effeuilleuse t’a-t-elle fait sourire ?', gauche: 'pas du tout', droite: 'beaucoup' }],
    },
    lucioles: {
      'la vallée': [{ t: 'choix', q: 'Sur ton écran, la nuit se voit-elle assez ?', r: ['Oui, bien', 'À peine', 'Non, trop sombre'] }],
      'l’arbre-phare': [{ t: 'etoiles', q: 'Le battement de l’arbre : agréable ou fatigant ?', gauche: 'fatigant', droite: 'agréable' }],
    },
    asteria: {
      son: [SON('L’ambiance sonore d’Astéria ?')],
      'Soleil de près': [{ t: 'choix', q: 'Ce Soleil, depuis la dernière fois ?', r: ['Plus beau', 'Pareil', 'Moins beau', 'Je ne l’avais pas vu'] }],
      'la Fabrique': [BEAU('La Fabrique donne-t-elle envie de créer ?')],
    },
    fracas: {
      'tir au chapitre 2': [SON('Les bruits du tir et de la casse ?')],
      'le livre des chapitres': [BEAU('Ce livre des chapitres donne-t-il envie de continuer ?')],
      'tir d’Armageddon 1': [{ t: 'etoiles', q: 'Cet Armageddon t’a-t-il fait rire ?', gauche: 'pas du tout', droite: 'beaucoup' }],
      'tir d’Armageddon 2': [BEAU('Et le grand final : est-il assez fou ?')],
    },
    resonance: { son: [SON('La musique recomposée de Résonance ?')] },
    herbier: { son: [SON('Les sons refaits de l’Herbier ?')] },
    cymatique: { son: [SON('La note de la plaque, maintenant ?')] },
    mycelium: { son: [SON('Le son du Mycélium ?')] },
    ferrofluide: { son: [SON('Le son du Hérisson liquide ?')] },
    iles: { son: [SON('Les sons des Îles ?')] },
    'paillasse#paillasse': { volcan: [SON('Les bruits du labo ?')] },
    lutherie: { son: [SON('Le son de l’Arche ?')] },
    boutique: { 'apres-artifice': [SORTIE], 'apres-note': [SORTIE] },
    artifice: { son: [{ t: 'choix', q: 'Les bombes sonnent-elles bien ?', r: ['Bien', 'Trop faibles', 'Elles grésillent', 'Je n’entends rien'], ecoute: 4 }] },
  };
})();
