/* Voyages · voyage — barre de voyage commune (Suivant / Quitter / progression) et lecture d'une suite de tableaux, au-dessus de ../regie/etats.js.
   Global VOYAGE. Voir NOTES.md. Un « tableau » : { id, titre, sous?, etat, fondu, maintien, style, … } (format d'ETATS.lireSuite).
   Le module ne fournit que appliquer(etat, info) : ce qui se montre à chaque instant. */
(function (g) {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0'); };
  function creer(o) {
    const ETATS = o.ETATS || g.ETATS; if (!ETATS) throw new Error('VOYAGE.creer : charge ../regie/etats.js (global ETATS) avant.');
    const hote = o.hote || (o.ecrin && o.ecrin.ui) || document.body; let tab = [], t = 0, on = false, raf = 0, prec = 0, dernierTitre = -2, tmTitre = 0, pause = false;
    const V = {};
    const barre = document.createElement('div'); barre.className = 'voy-barre'; barre.hidden = true; barre.setAttribute('role', 'group'); barre.setAttribute('aria-label', 'Voyage');
    barre.innerHTML = '<div class="voy-etat" aria-live="off"></div><div class="voy-fil"><i></i></div><div class="voy-boutons"><button type="button" class="voy-pause" aria-label="Pause">Pause</button><button type="button" class="voy-suivant">Suivant ›</button><button type="button" class="voy-quitter">Quitter</button></div>';
    const titre = document.createElement('div'); titre.className = 'voy-titre'; titre.setAttribute('aria-live', 'polite'); titre.innerHTML = '<b></b><small></small>';
    const voile = document.createElement('div'); voile.className = 'voy-voile';
    hote.append(voile, titre, barre);
    const q = (s) => barre.querySelector(s), eEtat = q('.voy-etat'), eFil = q('.voy-fil i');
    const tableaux = () => (typeof o.tableaux === 'function' ? o.tableaux() : o.tableaux) || [];
    const total = () => ETATS.dureeSuite(tab);
    function montrerTitre(tb) {
      if (!tb || !tb.titre) return; titre.querySelector('b').textContent = tb.titre; titre.querySelector('small').textContent = tb.sous || ''; titre.classList.add('visible');
      clearTimeout(tmTitre); tmTitre = setTimeout(() => titre.classList.remove('visible'), o.dureeTitre || 5200);
      if (g.navigator && navigator.mediaSession && g.MediaMetadata) { try { navigator.mediaSession.metadata = new g.MediaMetadata({ title: tb.titre, artist: o.nom || 'Voyage', album: o.album || '' }); } catch (e) { /* */ } }
    }
    function pas(now) {
      raf = 0; if (!on) return; raf = requestAnimationFrame(pas);
      const dt = prec ? Math.min(0.1, (now - prec) / 1000) : 0; prec = now; if (!pause) t += dt * (o.vitesse || 1);
      const T = total(); if (t >= T) { if (o.boucle === false) { V.arreter(true); return; } t = 0; dernierTitre = -2; }
      const r = ETATS.lireSuite(tab, t, { regles: o.regles, transformer: o.transformer, depuisNoir: o.depuisNoir });
      const tb = tab[r.index]; o.appliquer && o.appliquer(r.etat, { index: r.index, k: r.k, local: r.local, tableau: tb, t, total: T, voile: o.depuisNoir === false ? 0 : (r.index === 0 ? 1 - r.k : 0) });
      if (r.index !== dernierTitre && r.local > (tb.fondu || 0) * 0.6) { dernierTitre = r.index; montrerTitre(tb); o.surChangement && o.surChangement(tb, r.index); }
      eEtat.textContent = 'Voyage · ' + (r.index + 1) + '/' + tab.length + ' · encore ' + mmss(T - t); eFil.style.width = (100 * t / T).toFixed(1) + '%';
    }
    Object.assign(V, {
      demarrer(depuis) {
        tab = tableaux().slice(); if (!tab.length) { o.ecrin && o.ecrin.toast('Le voyage n’est pas disponible ici.'); return false; }
        t = depuis || 0; on = true; pause = false; prec = 0; dernierTitre = -2; barre.hidden = false; barre.classList.add('visible'); q('.voy-pause').textContent = 'Pause';
        if (o.ecrin) { o.ecrin.racine.classList.add('voyage'); o.ecrin.tiroir(null); o.ecrin.fermerFeuille(); }
        if (g.SOCLE && g.SOCLE.veille) g.SOCLE.veille.garder();
        if (g.navigator && navigator.mediaSession) { try { navigator.mediaSession.setActionHandler('pause', () => V.pause(true)); navigator.mediaSession.setActionHandler('play', () => V.pause(false)); navigator.mediaSession.setActionHandler('nexttrack', V.suivant); } catch (e) { /* */ } }
        o.surDebut && o.surDebut(tab); if (!raf) raf = requestAnimationFrame(pas); return true;
      },
      arreter(fini) {
        if (!on) return false; on = false; cancelAnimationFrame(raf); raf = 0; barre.hidden = true; barre.classList.remove('visible'); titre.classList.remove('visible');
        if (o.ecrin) o.ecrin.racine.classList.remove('voyage'); if (g.SOCLE && g.SOCLE.veille && !o.garderVeille) g.SOCLE.veille.liberer();
        o.surFin && o.surFin(!!fini); return true;
      },
      suivant() { if (!on) return; let a = 0; for (let i = 0; i <= (ETATS.lireSuite(tab, t).index); i++) a += ETATS.dureeTableau(tab[i]); t = Math.min(a + 0.01, total() - 0.01); dernierTitre = -2; },
      pause(v) { pause = v === undefined ? !pause : !!v; q('.voy-pause').textContent = pause ? 'Reprendre' : 'Pause'; },
      enCours: () => on, temps: () => t, duree() { return ETATS.dureeSuite(tableaux()); }, dureeTexte() { return mmss(ETATS.dureeSuite(tableaux())); }, mmss,
      aller(i) { let a = 0; for (let j = 0; j < i && j < tab.length; j++) a += ETATS.dureeTableau(tab[j]); t = a + 0.01; dernierTitre = -2; },
      detruire() { V.arreter(); barre.remove(); titre.remove(); voile.remove(); }
    });
    q('.voy-quitter').onclick = () => V.arreter(); q('.voy-suivant').onclick = V.suivant; q('.voy-pause').onclick = () => V.pause();
    if (g.SOCLE && g.SOCLE.retour) g.SOCLE.retour.ajouter(() => (on ? (V.arreter(), true) : false));
    return V;
  }
  g.VOYAGE = { creer, mmss };
})(typeof window !== 'undefined' ? window : globalThis);
