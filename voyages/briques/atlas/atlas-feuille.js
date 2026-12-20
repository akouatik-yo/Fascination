/* Voyages · atlas — hôte « feuille » pour les modules qui n'ont pas l'écrin : une <dialog> existante devient la feuille de l'atlas.
   ATLAS.creer() demande un objet « ecrin » qui sait ouvrir une feuille (feuille, fermerFeuille, toast) ; celui-ci le fait avec une <dialog> :
   Microcosmes, Cultures et Laboratoire, dont les fiches étaient de simples fenêtres de texte, s'en servent sans adopter toute la coquille.
   const E = ATLAS.hoteDialog(document.getElementById('fiche'), { toast: (t) => … });
   const A = ATLAS.creer({ ecrin: E, titre: 'Atlas', fiches, refs, voir });
   Le bouton « Fermer » (×), le fond et Échap ferment la feuille ; le retour d'Android passe par SOCLE.retour (à brancher par le module, voir E.ouverte()). */
(function (g) {
  'use strict';
  const A = (g.ATLAS = g.ATLAS || {});
  A.hoteDialog = function (dialog, opt) {
    opt = opt || {};
    let fermer = null, corps = null, titreEl = null;
    const ouverte = () => !!(dialog.open || dialog.hasAttribute('open'));
    function monter() {
      dialog.classList.add('atl-feuille');
      dialog.innerHTML = '<div class="atl-tete"><b class="atl-titre"></b><button type="button" class="atl-x" aria-label="Fermer">×</button></div><div class="atl-corps"></div>';
      titreEl = dialog.querySelector('.atl-titre'); corps = dialog.querySelector('.atl-corps');
      dialog.querySelector('.atl-x').onclick = () => fermerFeuille();
    }
    function feuille(titre, contenu, o) {
      monter(); titreEl.textContent = titre || '';
      if (typeof contenu === 'string') corps.innerHTML = contenu; else if (contenu) corps.appendChild(contenu);
      // la fiche porte déjà son nom en grand : on ne répète pas le titre dans l'en-tête
      dialog.classList.toggle('atl-sans-titre', !!(corps.querySelector('h3')));
      fermer = o && o.fermer || null;
      if (!ouverte()) { if (dialog.showModal) { try { dialog.showModal(); } catch (e) { dialog.setAttribute('open', ''); } } else dialog.setAttribute('open', ''); }
      dialog.scrollTop = 0; corps.scrollTop = 0;
    }
    function fermerFeuille() { if (dialog.open && dialog.close) dialog.close(); else dialog.removeAttribute('open'); finir(); }
    function finir() { const f = fermer; fermer = null; if (f) { try { f(); } catch (e) { console.error(e); } } }
    dialog.addEventListener('close', finir);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) fermerFeuille(); });
    return { feuille, fermerFeuille, ouverte, toast: opt.toast || function () {}, racine: dialog };
  };
})(typeof window !== 'undefined' ? window : globalThis);
