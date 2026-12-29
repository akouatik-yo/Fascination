/* Profils · La peau du ciel (BU.coquille et les annonces BU.dire) */
(function () {
  'use strict';
  PF.module('bulles', {
    nom: 'La peau du ciel',
    decouvertes: [
      { id: 'bulle', nom: 'La grande bulle', groupe: 'Les lieux', indice: 'Une fenêtre et du savon' },
      { id: 'ville', nom: 'La ville', groupe: 'Les lieux', indice: 'À l’établi, cherche les toits' },
      { id: 'gel', nom: 'Le givre', groupe: 'Les lieux', indice: 'Il fait froid' },
      { id: 'geantes', nom: 'Les bulles géantes', groupe: 'Les lieux', indice: 'Deux baguettes et une ficelle' },
      { id: 'sculptures', nom: 'Les sculptures de savon', groupe: 'Les lieux', indice: 'Des cadres à tremper' },
      { id: 'defouloir', nom: 'Le défouloir', groupe: 'Les lieux', indice: 'Plop plop plop' },
      { id: 'naissance', nom: 'Souffler une petite bulle', groupe: 'Gestes', indice: 'Touche le vide' },
      { id: 'eclat', nom: 'Plop', groupe: 'Gestes', indice: 'Toucher, c’est crever' },
      { id: 'accole', nom: 'Deux bulles collées', groupe: 'Gestes', indice: 'Approche-les' },
      { id: 'trempe', nom: 'Retremper', groupe: 'Gestes', indice: 'Dans le savon' },
      { id: 'cristaux', nom: 'La bulle gelée', groupe: 'Gestes', indice: 'Attends que ça prenne' },
      { id: 'rafale', nom: 'Un coup de vent', groupe: 'Gestes', indice: 'Glisse très vite' }
    ],
    medailles: [
      { id: 'plop', nom: 'Terreur des bulles', texte: 'Cent bulles éclatées. Elles ne l’invitent plus.' },
      { id: 'patient', nom: 'Givré', texte: 'A regardé une bulle geler sans y mettre le doigt.', secret: true },
      { id: 'micro', nom: 'Poumons de verrier', texte: 'A soufflé pour de vrai sur la tablette. La tablette a tenu bon.', secret: true }
    ],
    records: [{ id: 'bulle', nom: 'La plus grosse bulle soufflée', unite: 'cm', sens: 'plus' }],
    suivre(S) {
      const BU = window.BU; if (!BU) return;
      let eclats = 0;
      const ici = () => BU.coquille && BU.coquille.id;
      S.espionner(BU, 'dire', (r, a) => {
        const n = a[0], d = a[1] || {};
        if (n === 'eclat') { S.vu('eclat'); if (++eclats % 10 === 0 && S.compter('eclats', 10) >= 100) S.medaille('plop'); }
        else if (n === 'detache' && ici() === 'bulle') { S.vu('naissance'); if (d.r) S.record('bulle', Math.round(d.r * 20) / 10); }
        else if (n === 'accole') S.vu('accole');
        else if (n === 'trempe') S.vu('trempe');
        else if (n === 'givre') { if (d.avance > 0.9) { S.vu('cristaux'); S.medaille('patient'); } else if (d.avance > 0.5) S.vu('cristaux'); }
      });
      S.chaque(700, () => { if (BU.souffle && BU.souffle.actif) S.medaille('micro'); }); // le micro vraiment ouvert
      if (BU.bulles) S.espionner(BU.bulles, 'rafale', () => S.vu('rafale'));
      let avant = '', depuis = 0;
      S.chaque(1000, () => {
        const l = ici(); depuis = l === avant ? depuis + 1 : 0; avant = l;
        if (l && l !== 'etabli' && depuis >= 3) S.vu(l);
      });
    }
  });
})();
