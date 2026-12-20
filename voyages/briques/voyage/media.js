/* Voyages · voyage/media — le voyage sur l'écran de verrouillage (Media Session), sans la barre de voyage.
   Pour les modules dont le voyage a déjà son propre affichage (Arachnofolies, Astéria) : titre du tableau en cours, Pause / Lecture / Suivant.
   Global VOYAGE_MEDIA. Aucune dépendance, aucun effet si le navigateur n'a pas la Media Session.

   const M = VOYAGE_MEDIA.creer({ artiste: 'Arachnofolies', album: 'Voyage', pause: (v) => …, reprendre?: () => …, suivant: () => …, arreter?: () => … });
   M.titre('L’épeire diadème', 'Araneus diadematus');   // à chaque nouveau tableau
   M.etat('playing' | 'paused');                       // à chaque changement de pause
   M.fin();                                            // le voyage est fini ou quitté : on rend la main au système
*/
(function (g) {
  'use strict';
  function creer(o) {
    o = o || {};
    const ms = () => (g.navigator && navigator.mediaSession) || null;
    const lier = (action, f) => { const m = ms(); if (!m || !f) return; try { m.setActionHandler(action, f); } catch (e) { /* action non prise en charge */ } };
    const M = {
      actif: false,
      debut() {
        if (!ms() || M.actif) return; M.actif = true;
        lier('pause', () => o.pause && o.pause(true)); lier('play', () => (o.reprendre ? o.reprendre() : o.pause && o.pause(false)));
        lier('nexttrack', o.suivant); lier('stop', o.arreter);
      },
      titre(titre, sous) {
        const m = ms(); if (!m) return; M.debut();
        try { m.metadata = g.MediaMetadata ? new g.MediaMetadata({ title: String(titre || ''), artist: sous ? String(sous) : (o.artiste || 'Voyage'), album: o.album || o.artiste || 'Voyage' }) : null; m.playbackState = 'playing'; } catch (e) { /* rien */ }
      },
      etat(e) { const m = ms(); if (m && M.actif) { try { m.playbackState = e; } catch (x) { /* rien */ } } },
      fin() {
        const m = ms(); if (!m || !M.actif) return; M.actif = false;
        for (const a of ['pause', 'play', 'nexttrack', 'stop']) { try { m.setActionHandler(a, null); } catch (e) { /* rien */ } }
        try { m.metadata = null; m.playbackState = 'none'; } catch (e) { /* rien */ }
      },
    };
    return M;
  }
  g.VOYAGE_MEDIA = { creer };
})(typeof window !== 'undefined' ? window : globalThis);
