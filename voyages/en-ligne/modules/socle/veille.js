/* Voyages · socle · veille : écran allumé, plein écran, interface qui s'efface, pause de l'onglet caché.
   API (tout est facultatif et sans erreur si le navigateur ne sait pas) :
     SOCLE.veille.garder() / liberer()   garde l'écran allumé (Wake Lock ; repris quand la page redevient visible)
     SOCLE.plein.basculer([element])     entre/sort du plein écran ; SOCLE.plein.actif() ; SOCLE.plein.disponible()
     SOCLE.plein.bouton(btn)             branche un bouton (clic = bascule ; aria-pressed et classe « actif » suivent l'état)
     SOCLE.effacer({cible, delai, classe, garder})  ajoute la classe (« repos » par défaut) à la cible après `delai` s sans geste (15 par défaut),
                                         la retire au moindre geste ; garder() renvoie true pour empêcher l'effacement (panneau ouvert…).
                                         Retourne { reveiller(), detruire() }. CSS : .cible.repos{opacity:0;pointer-events:none;transition:opacity .8s}
     SOCLE.pause(cbCache, cbVisible)     appelle cbCache() quand l'onglet est caché, cbVisible() au retour ; retourne detruire()
     SOCLE.boucle(fn)                    boucle d'animation { demarrer(), arreter(), actif } ; fn(dt_secondes, t_ms) ; suspendue onglet caché, dt plafonné à 0,1 s (ou o.max, 2e argument, si le pas le supporte)
     SOCLE.veille.tout({racine, boutonPlein, delai, garder, cbCache, cbVisible})  l'ensemble en un appel. */
(function (g) {
  'use strict';
  const S = (g.SOCLE = g.SOCLE || {});
  const d = g.document;
  let verrou = null, voulu = false, ecoute = false;
  async function prendre() {
    if (!voulu || verrou || !navigator.wakeLock || d.hidden) return;
    try { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } catch (e) { verrou = null; }
  }
  const veille = (S.veille = {
    garder() {
      voulu = true;
      if (!ecoute) { ecoute = true; d.addEventListener('visibilitychange', () => { if (!d.hidden) prendre(); }); }
      prendre(); return !!navigator.wakeLock;
    },
    liberer() { voulu = false; if (verrou) { try { verrou.release(); } catch (e) { /* */ } verrou = null; } },
    actif: () => !!verrou
  });
  const plein = (S.plein = {
    disponible: () => !!(d.fullscreenEnabled || d.webkitFullscreenEnabled),
    actif: () => !!(d.fullscreenElement || d.webkitFullscreenElement),
    async basculer(el) {
      try {
        if (plein.actif()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else { const e = el || d.documentElement; await (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' }); }
      } catch (e) { return false; }
      return true;
    },
    bouton(btn, el) {
      if (!btn) return () => {};
      if (!plein.disponible()) { btn.hidden = true; return () => {}; }
      const maj = () => { const a = plein.actif(); btn.classList.toggle('actif', a); btn.setAttribute('aria-pressed', a ? 'true' : 'false'); };
      const clic = () => plein.basculer(el);
      btn.addEventListener('click', clic); d.addEventListener('fullscreenchange', maj); d.addEventListener('webkitfullscreenchange', maj); maj();
      return () => { btn.removeEventListener('click', clic); d.removeEventListener('fullscreenchange', maj); d.removeEventListener('webkitfullscreenchange', maj); };
    }
  });
  S.effacer = function (o) {
    o = o || {};
    const cible = o.cible || d.body, classe = o.classe || 'repos', delai = (o.delai == null ? 15 : o.delai) * 1000;
    let t = 0, mort = false;
    function armer() { clearTimeout(t); if (mort) return; t = setTimeout(() => { if (mort) return; if (o.garder && o.garder()) { armer(); return; } cible.classList.add(classe); }, delai); }
    function reveiller() { if (mort) return; cible.classList.remove(classe); armer(); }
    const evts = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'];
    evts.forEach((e) => g.addEventListener(e, reveiller, { passive: true, capture: true }));
    armer();
    return { reveiller, detruire() { mort = true; clearTimeout(t); cible.classList.remove(classe); evts.forEach((e) => g.removeEventListener(e, reveiller, true)); } };
  };
  S.pause = function (cbCache, cbVisible) {
    const f = () => { const c = d.hidden ? cbCache : cbVisible; try { c && c(); } catch (e) { console.error(e); } };
    d.addEventListener('visibilitychange', f); return () => d.removeEventListener('visibilitychange', f);
  };
  S.boucle = function (fn, o) {
    const max = (o && o.max) || 0.1;
    let id = 0, prec = 0, actif = false, etaitActif = false;
    const pas = (t) => { if (!actif) return; const dt = prec ? Math.min(max, (t - prec) / 1000) : 0.016; prec = t; try { fn(dt, t); } catch (e) { console.error(e); } if (actif) id = requestAnimationFrame(pas); };
    const api = {
      demarrer() { if (actif) return; actif = true; prec = 0; id = requestAnimationFrame(pas); },
      arreter() { actif = false; cancelAnimationFrame(id); },
      get actif() { return actif; }
    };
    d.addEventListener('visibilitychange', () => { if (d.hidden) { etaitActif = actif; if (actif) api.arreter(); } else if (etaitActif) { etaitActif = false; api.demarrer(); } });
    return api;
  };
  veille.tout = function (o) {
    o = o || {};
    const once = () => { veille.garder(); };
    ['pointerdown', 'keydown', 'touchend'].forEach((e) => g.addEventListener(e, once, { once: true, passive: true }));
    veille.garder();
    const rep = {};
    if (o.boutonPlein) rep.retirerBouton = plein.bouton(o.boutonPlein);
    if (o.racine !== null) rep.effacer = S.effacer({ cible: o.racine, delai: o.delai, garder: o.garder });
    if (o.cbCache || o.cbVisible) rep.pause = S.pause(o.cbCache, o.cbVisible);
    return rep;
  };
})(typeof window !== 'undefined' ? window : globalThis);
