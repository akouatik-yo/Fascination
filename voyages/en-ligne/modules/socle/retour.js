/* Voyages · socle · contrat du retour.
   La boutique (et le bouton retour d'Android) appelle window.voyagesBack() dans la page du module avant de le fermer :
     - le module ferme son panneau, sa fiche ou son menu ouvert et renvoie true (le retour est consommé) ;
     - sinon il renvoie false : la boutique ferme le module.
   SOCLE.retour.ajouter(fn) empile une fermeture (fn() renvoie true si elle a fermé quelque chose) ; les plus récentes passent d'abord.
   SOCLE.retour.panneau(element, {ouvert(), fermer()}) : raccourci pour un panneau simple (classe « open » par défaut).
   window.voyagesBack est posé au chargement s'il n'existe pas déjà (un module peut aussi définir le sien). */
(function (g) {
  'use strict';
  const S = (g.SOCLE = g.SOCLE || {});
  const pile = [];
  const R = (S.retour = {
    ajouter(fn) { pile.unshift(fn); return () => { const i = pile.indexOf(fn); if (i >= 0) pile.splice(i, 1); }; },
    panneau(el, o) {
      o = o || {};
      const ouvert = o.ouvert || (() => el && !el.hidden && el.classList.contains('open'));
      const fermer = o.fermer || (() => { el.classList.remove('open'); });
      return R.ajouter(() => { if (ouvert()) { fermer(); return true; } return false; });
    },
    essayer() { for (const fn of pile.slice()) { try { if (fn() === true) return true; } catch (e) { console.error(e); } } return false; }
  });
  if (typeof g.voyagesBack !== 'function') { const f = () => R.essayer(); f.__socle = true; g.voyagesBack = f; }
})(typeof window !== 'undefined' ? window : globalThis);
