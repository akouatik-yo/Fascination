/* Profils · Égide (module minifié : lu aux boutons et à leurs intitulés) */
(function () {
  'use strict';
  PF.module('egide', {
    nom: 'Égide',
    decouvertes: [
      { id: 'argon', nom: 'Trois boutons pour commencer', groupe: 'L’accueil', indice: 'Gaz, Éruption ou Démonstration' },
      { id: 'salles', nom: 'Ouvrir les salles', groupe: 'L’accueil', indice: 'Le plan, en haut à droite' },
      { id: 'ferrailleurs', nom: 'La nuit des ferrailleurs', groupe: 'Créations', indice: 'Des jouets et la foudre' },
      { id: 'sphere', nom: 'La sphère captive', groupe: 'Créations', indice: 'Pose tes doigts dessus' },
      { id: 'arcs', nom: 'Le cabinet des arcs', groupe: 'Créations', indice: 'Deux électrodes' },
      { id: 'iris', nom: 'L’iris électrique', groupe: 'Créations', indice: 'Un kaléidoscope' },
      { id: 'spectacles', nom: 'Un spectacle', groupe: 'Les étagères', indice: 'Au plan, parmi les spectacles' },
      { id: 'orages', nom: 'Un orage', groupe: 'Les étagères', indice: 'Au plan, parmi les orages' },
      { id: 'ateliers', nom: 'Un atelier', groupe: 'Les étagères', indice: 'La cour aux éclairs, par exemple' },
      { id: 'coulisses', nom: 'Les coulisses', groupe: 'Les étagères', indice: 'Les brouillons, tout au bout' },
      { id: 'regie', nom: 'La régie libre', groupe: 'Les étagères', indice: 'Huit touches, rangées aux spectacles' }
    ],
    medailles: [
      { id: 'croquis', nom: 'Archéologue des éclairs', texte: 'Est allé voir le tout premier croquis. Il était très ému, le croquis.', secret: true },
      { id: 'globe', nom: 'Mains sur le globe', texte: 'A visité la sphère trois fois. Elle a gardé les traces de doigts.' }
    ],
    suivre(S) {
      /* les salles sont au plan ; les variantes et les jalons, dans la feuille des coulisses */
      const SALLES = { fun: 'ferrailleurs', ball: 'sphere', lab: 'arcs', iris: 'iris', 'a3-2': 'spectacles', 'a6-3': 'spectacles', 'a6-4': 'spectacles', 'a6-5': 'regie',
        'a6-0': 'orages', 'a1-0': 'orages', 'a0-0': 'orages', 'a3-0': 'orages', 'a6-1': 'ateliers', 'a6-2': 'ateliers', 'a3-1': 'ateliers', coulisses: 'coulisses' };
      S.touche('[data-mn="plan"]', () => S.vu('salles'));
      S.touche('[data-mn="gaz"], [data-mn="eruption"], [data-mn="demo"]', () => S.vu('argon'));
      S.touche('[data-mn^="plan:egide/"]', (el) => {
        const salle = el.dataset.mn.split('/')[1], id = SALLES[salle];
        if (id) S.vu(id);
        if (salle === 'a6-5') S.vu('spectacles');
        if (salle === 'ball' && S.compter('sphere') >= 3) S.medaille('globe');
      });
      S.touche('[data-mn^="salle:"]', (el) => { S.vu('coulisses'); if (el.dataset.mn === 'salle:17ec1b1c-0') S.medaille('croquis'); });
    }
  });
})();
