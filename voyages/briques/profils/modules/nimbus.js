/* Profils · Nimbus (lit app.activePreset et la salle ouverte) */
(function () {
  'use strict';
  PF.module('nimbus', {
    nom: 'Nimbus',
    decouvertes: [
      { id: 'dream', nom: 'Le bestiaire du vent', groupe: 'Les ciels', indice: 'Des bêtes dans les nuages' },
      { id: 'indice', nom: 'Deviner une bête', groupe: 'Les ciels', indice: 'Au bestiaire, demande de l’aide' },
      { id: 'bow', nom: 'Après la pluie', groupe: 'Les ciels', indice: 'Deux arcs' },
      { id: 'aurora', nom: 'Les aurores', groupe: 'Les ciels', indice: 'Tout en haut de la carte' },
      { id: 'meteors', nom: 'La nuit des Perséides', groupe: 'Les ciels', indice: 'Fais un vœu' },
      { id: 'eclipse', nom: 'Une éclipse', groupe: 'Les ciels', indice: 'La prochaine est déjà calculée' },
      { id: 'harpes', nom: 'Les harpes du Nord', groupe: 'Les nuits', indice: 'Des cordes de lumière' },
      { id: 'meduses', nom: 'La marée des méduses', groupe: 'Les nuits', indice: 'Elles montent de la mer' },
      { id: 'verger', nom: 'Le verger des fées', groupe: 'Les nuits', indice: 'Des arbres qui s’allument' },
      { id: 'geant', nom: 'Naissance d’un géant', groupe: 'Les nuits', indice: 'Un nuage qui grandit' },
      { id: 'givre', nom: 'Le palais de givre', groupe: 'Les nuits', indice: 'Des prismes qui tournent' },
      { id: 'loin', nom: 'L’orage lointain', groupe: 'Les nuits', indice: 'Très loin, sur la mer' },
      { id: 'ile', nom: 'Un tableau de Belle-Île', groupe: 'Voyages', indice: 'Il y a une île sur le plan' },
      { id: 'voyage', nom: 'Le grand voyage', groupe: 'Voyages', indice: 'Du matin à la nuit, sans toucher' },
      { id: 'fun', nom: 'La nuit des ferrailleurs', groupe: 'La foudre', indice: 'Neuf jouets, un éclair' },
      { id: 'ball', nom: 'La sphère captive', groupe: 'La foudre', indice: 'Le plasma suit les doigts' },
      { id: 'lab', nom: 'Le cabinet des arcs', groupe: 'La foudre', indice: 'Deux électrodes' },
      { id: 'iris', nom: 'L’iris électrique', groupe: 'La foudre', indice: 'Écarte deux doigts' },
      { id: 'atelier', nom: 'La cour, Spectre, Prisme ou la régie', groupe: 'La foudre', indice: 'Les salles, sur le plan' },
      { id: 'foudre', nom: 'La foudre dans le ciel', groupe: 'La foudre', indice: 'Un petit bouton en forme d’éclair' }
    ],
    medailles: [
      { id: 'toaster', nom: 'Il n’a rien fait', texte: 'A passé la nuit chez les ferrailleurs à pulvériser des jouets.' },
      { id: 'mouton', nom: 'Berger de nuages', texte: 'A vu une baleine, un lapin et un chat, et a maintenu sa version.', secret: true },
      { id: 'paratonnerre', nom: 'Paratonnerre bénévole', texte: 'A appelé la foudre dix fois. Elle est venue, polie.', secret: true }
    ],
    suivre(S) {
      const connus = new Set(PF.definitions['nimbus'].decouvertes.map((d) => d.id));
      const vu = (id) => { if (connus.has(id)) S.vu(id); };
      const NUITS = { polar_song: 'harpes', medusa: 'meduses', orchard: 'verger', genesis: 'geant', crystal: 'givre', farfadets: 'loin' };
      let avant = '', depuis = 0, devines = 0;
      S.touche('[data-mn="indice"]', () => { vu('indice'); if (++devines >= 3) S.medaille('mouton'); });
      S.touche('[data-mn="foudre"]', () => { setTimeout(() => { if (typeof stormOn !== 'undefined' && stormOn) { vu('foudre'); if (S.compter('foudre') >= 10) S.medaille('paratonnerre'); } }, 50); });
      S.touche('[data-mn^="voyage:"]', () => vu('voyage'));
      S.chaque(1000, () => {
        /* « app » et « salle » sont des globales de la page (const et let de script classique) */
        const s = typeof salle !== 'undefined' ? salle : null;
        const p = s ? 'salle:' + s : typeof app !== 'undefined' ? app.activePreset : null;
        depuis = p === avant ? depuis + 1 : 0; avant = p;
        if (!p || depuis < 3) return;
        if (s) { vu(s.indexOf('-') > 0 ? 'atelier' : s); if (s === 'fun' && depuis >= 40) S.medaille('toaster'); return; }
        if (NUITS[p]) vu(NUITS[p]);
        else if (p.indexOf('ile_') === 0) vu('ile');
        else if (p.indexOf('eclipse_') === 0) vu('eclipse');
        else vu(p);
      });
    }
  });
})();
