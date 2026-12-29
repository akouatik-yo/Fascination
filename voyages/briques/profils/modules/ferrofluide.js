/* Profils · le ferrofluide (lit P et pinned, globales de la page) */
(function () {
  'use strict';
  PF.module('ferrofluide', {
    nom: 'Le ferrofluide',
    decouvertes: [
      { id: 'aimant', nom: 'Le doigt aimant', groupe: 'Gestes', indice: 'Touche le liquide noir' },
      { id: 'epingle', nom: 'Un aimant planté', groupe: 'Gestes', indice: 'Appuie longtemps, ou tape deux fois' },
      { id: 'dipole', nom: 'Le dipôle', groupe: 'Les scènes', indice: 'Un plus et un moins' },
      { id: 'foret', nom: 'La forêt de pointes', groupe: 'Les scènes', indice: 'Cinq aimants d’un coup' },
      { id: 'herisson', nom: 'Le hérisson géant', groupe: 'Les scènes', indice: 'Il pique, de loin' },
      { id: 'damier', nom: 'Le damier', groupe: 'Les scènes', indice: 'Des plus, des moins, bien rangés' },
      { id: 'ballet', nom: 'Le ballet', groupe: 'Voyages', indice: 'Les aimants dansent seuls' },
      { id: 'lumiere', nom: 'Changer d’éclairage', groupe: 'Voyages', indice: 'Le labo n’est pas toujours la nuit' },
      { id: 'camera', nom: 'Faire le tour', groupe: 'Voyages', indice: 'L’œil du haut' },
      { id: 'apaiser', nom: 'Le calme revenu', groupe: 'Gestes', indice: 'Un bouton pour la paix' }
    ],
    medailles: [
      { id: 'cactus', nom: 'Cactus d’atelier', texte: 'A obtenu le hérisson géant et n’a pas essayé de le caresser.' },
      { id: 'six', nom: 'Collection d’épingles', texte: 'Six aimants plantés. Le liquide ne sait plus où regarder.', secret: true }
    ],
    suivre(S) {
      const SCENES = { 'Dipôle + / −': 'dipole', 'Forêt de pointes': 'foret', 'Hérisson géant': 'herisson', 'Damier + / −': 'damier' };
      S.touche('.chip', (el) => { const id = SCENES[el.textContent]; if (id) { S.vu(id); if (id === 'herisson') S.medaille('cactus'); } });
      S.touche('[data-light]', () => S.vu('lumiere'));
      S.touche('#btnCalm', () => S.vu('apaiser'));
      const toile = document.querySelector('canvas');
      if (toile) toile.addEventListener('pointerdown', () => { if (typeof P !== 'undefined' && !P.camera) S.vu('aimant'); }, { passive: true });
      let ballet = 0;
      S.chaque(1000, () => {
        /* « P » et « pinned » sont les constantes globales de la page */
        if (typeof P === 'undefined') return;
        if (P.camera) S.vu('camera');
        const b = document.querySelector('#modeBallet');
        ballet = b && b.classList.contains('active') ? ballet + 1 : 0; if (ballet >= 3) S.vu('ballet');
      });
      S.chaque(800, () => {
        if (typeof pinned === 'undefined') return;
        /* les scènes en posent aussi : seuls comptent les aimants plantés à la main */
        if (pinned.length && pinned.length > nb && maintenant() - main < 2500) S.vu('epingle');
        if (pinned.length >= 6 && maintenant() - main < 2500) S.medaille('six');
        nb = pinned.length;
      });
      let nb = 0, main = 0; const maintenant = () => performance.now();
      if (toile) for (const t of ['pointerdown', 'pointerup']) toile.addEventListener(t, () => { main = maintenant(); }, { passive: true });
    }
  });
})();
