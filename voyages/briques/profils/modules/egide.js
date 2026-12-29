/* Profils · Égide (module minifié : lu aux boutons et à leurs intitulés) */
(function () {
  'use strict';
  PF.module('egide', {
    nom: 'Égide',
    decouvertes: [
      { id: 'argon', nom: 'Trois boutons pour commencer', groupe: 'L’accueil', indice: 'Argon, Éruption ou Démonstration' },
      { id: 'salles', nom: 'Ouvrir les salles', groupe: 'L’accueil', indice: 'En haut à gauche' },
      { id: 'ferrailleurs', nom: 'La nuit des ferrailleurs', groupe: 'Créations', indice: 'Des jouets et la foudre' },
      { id: 'sphere', nom: 'La sphère captive', groupe: 'Créations', indice: 'Pose tes doigts dessus' },
      { id: 'arcs', nom: 'Le cabinet des arcs', groupe: 'Créations', indice: 'Deux électrodes' },
      { id: 'iris', nom: 'L’iris électrique', groupe: 'Créations', indice: 'Un kaléidoscope' },
      { id: 'spectacles', nom: 'Un spectacle', groupe: 'Les étagères', indice: 'Le deuxième onglet' },
      { id: 'orages', nom: 'Un orage', groupe: 'Les étagères', indice: 'Le troisième onglet' },
      { id: 'ateliers', nom: 'Un atelier', groupe: 'Les étagères', indice: 'La cour aux éclairs, par exemple' },
      { id: 'coulisses', nom: 'Les coulisses', groupe: 'Les étagères', indice: 'Les brouillons, tout au bout' },
      { id: 'regie', nom: 'La régie libre', groupe: 'Les étagères', indice: 'Huit touches, rangées aux spectacles' }
    ],
    medailles: [
      { id: 'croquis', nom: 'Archéologue des éclairs', texte: 'Est allé voir le tout premier croquis. Il était très ému, le croquis.', secret: true },
      { id: 'globe', nom: 'Mains sur le globe', texte: 'A visité la sphère trois fois. Elle a gardé les traces de doigts.' }
    ],
    suivre(S) {
      const SALLES = [['ferrailleurs', 'ferrailleurs'], ['sphère captive', 'sphere'], ['cabinet des arcs', 'arcs'], ['iris électrique', 'iris'], ['régie libre', 'regie']];
      const ONGLETS = { Spectacles: 'spectacles', Orages: 'orages', Ateliers: 'ateliers', Coulisses: 'coulisses' };
      let onglet = 'Créations';
      S.touche('#home', () => S.vu('salles'));
      S.touche('button', (el) => { const t = (el.textContent || '').trim(); if (/(^|\s)(Argon|Éruption|Démonstration)$/.test(t)) S.vu('argon'); });
      S.touche('#tabs button', (el) => { onglet = (el.textContent || '').trim(); });
      S.touche('#grid button', (el) => {
        const t = el.textContent || '';
        if (ONGLETS[onglet]) S.vu(ONGLETS[onglet]);
        for (const [mot, id] of SALLES) if (t.indexOf(mot) >= 0) { S.vu(id); if (id === 'sphere' && S.compter('sphere') >= 3) S.medaille('globe'); }
        if (t.indexOf('premier croquis') >= 0) S.medaille('croquis');
      });
    }
  });
})();
