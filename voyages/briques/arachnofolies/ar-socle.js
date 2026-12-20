/* Arachnofolies — ar-socle.js : le socle commun de Voyages.
   Écran gardé allumé (le voyage dure 17 minutes), retour d'Android qui ferme d'abord le panneau ouvert, et reprise du dessin
   quand Android a repris le contexte WebGL (écran éteint, application passée en arrière-plan). Chargé après ar-moteur.js. */
(function (G) {
  'use strict';
  const SO = G.SOCLE; if (!SO) return;
  SO.veille.garder();

  // ── contexte WebGL : deux toiles (fond et soie). Chacune est refaite seule, la scène et la physique ne bougent pas.
  function garder(cv, refaire, quoi) {
    if (!cv || !SO.gardeGL) return null;
    return SO.gardeGL(cv, {
      perdu() { /* les appels GL restent sans effet : rien à arrêter */ },
      restaure() { try { refaire(); if (G.AR_SONGE_RAZ) G.AR_SONGE_RAZ(quoi); arRedimensionner(); } catch (e) { console.error('[ar-socle]', e); } },
    });
  }
  function brancher() {
    garder(cBg, () => { bgGL = new BgGL(cBg); }, 'fond');
    garder(cSilk, () => { silkGL = new SilkGL(cSilk); SOIE.gl = silkGL; if (typeof ROSEE !== 'undefined' && ROSEE.installer) ROSEE.installer(silkGL); }, 'soie');
  }
  const M = typeof MOTEUR !== 'undefined' ? MOTEUR : null;   // « const » de script classique : pas sur window
  if (M && typeof M.demarrer === 'function') {
    const d = M.demarrer;
    M.demarrer = function (...a) { const r = d.apply(this, a); try { brancher(); } catch (e) { console.error('[ar-socle]', e); } return r; };
  }

  // ── retour d'Android et de la languette de la boutique : ferme d'abord feuille, accueil, régie, voyage
  SO.retour.ajouter(() => {
    const I = typeof ARI !== 'undefined' ? ARI : null; if (!I) return false;   // l'interface est dans ar-interface.js
    if (I.fermerPanneau()) return true;
    const rg = document.getElementById('ar-regie');
    if (rg && !rg.classList.contains('ar-cache')) { const f = rg.querySelector('button'); if (f) { f.click(); return true; } }
    if (I.scene && I.fermerAccueil()) return true;
    if (I.voyage) { I.arreterVoyage(); return true; }
    return false;
  });
})(window);
