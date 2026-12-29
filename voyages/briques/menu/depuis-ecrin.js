/* MENU.depuisEcrin(o, c) : remplace ECRIN.creer(o) par les menus communs. Rend le même objet `E` (feuille, toast, qualite…) + E.menu.
   1. Charger (après ecrin.js) : menu.css, mn-plan.css, mn-icones.js, menu.js, mn-plan.js, plan/<m>.js, depuis-ecrin.js, <prefixe>-menu.js.
   2. Dans le module : E = MENU.depuisEcrin({ …mêmes options qu'avant… }, MODULE.menu(() => app)) ; ôter barres et boutons maison.
   c = { module, nom, icone, peau, classe (celle qu'avait E.racine), scene, aller, gauche(), bas(), expert(), temps, vue, son,
   fiches, photo, reglages: [], onglets: { id: false }, outils: { id: false }, cache() => true pendant un spectacle, avant() }.
   Converti d'office : onglets et boutons ronds → colonne de gauche (false = retiré, p. ex. un lieu déjà au plan) ;
   qualité, mouvement doux, texte, réglages maison, aide, crédits → « Réglages » ; son → menu du haut ; photo → vue.photo.
   gauche, bas, expert sont des fonctions rendant des éléments MENU (CONTRAT.md § 6), relues à chaque E.rafraichir().
   L'écrin ne sert plus que de support (E.ui, E.racine) ; E.feuille ouvre une feuille MENU où les styles du module tiennent. */
(function (g) {
  'use strict';
  const M = g.MENU, d = g.document;
  if (!M) return;
  const css = '.mn .de-contenu{position:static!important;inset:auto!important;pointer-events:auto;z-index:auto;font-size:14px}' +
    '.mn .de-contenu .e-feuille{position:static!important;transform:none!important;visibility:visible!important;width:auto!important;max-height:none!important;background:none!important;border:0!important;box-shadow:none!important;backdrop-filter:none!important;pointer-events:auto!important;left:auto!important;transition:none!important}' +
    '.mn .de-contenu .e-corps{overflow:visible!important;padding:0!important;user-select:text;-webkit-user-select:text}';
  const div = (cls, parent) => { const e = d.createElement('div'); e.className = cls; if (parent) parent.appendChild(e); return e; };
  const val = (x) => (typeof x === 'function' ? x() : x) || [];
  const DEFINITIONS = [['auto', 'Auto'], ['haute', 'Haute'], ['moyenne', 'Moyenne'], ['eco', 'Économie']];
  const DESSINS = { carnet: 'carnet', coffre: 'carnet', livre: 'carnet', voyage: 'spectacle' };

  M.depuisEcrin = function (o, c) {
    const cle = 'ecrin:' + (o.cle || c.module);
    let pref = {};
    try { pref = JSON.parse(localStorage.getItem(cle) || '{}') || {}; } catch (e) { /* sans stockage */ }
    pref.perso = pref.perso || {};
    const garder = () => { try { localStorage.setItem(cle, JSON.stringify(pref)); } catch (e) { /* */ } };
    const base = g.ECRIN.creer({ hote: o.hote, cle: o.cle, titre: o.titre, peau: o.peau, delai: o.delai, medaillon: false, plein: false, reglages: false, qualite: false, veille: o.veille, cbCache: o.cbCache, cbVisible: o.cbVisible });
    const style = d.createElement('style'); style.textContent = css; d.head.appendChild(style);
    let N = null, mienne = null;
    const E = { racine: base.racine, ui: base.ui };
    if (c.classe) base.racine.classList.add(c.classe);

    /* ── les feuilles du module, dans le cadre commun ── */
    function habit(classe) {
      const w = div('ecrin de-contenu ' + (c.classe || '') + (classe || ''));
      w.dataset.peau = o.peau || 'discrete'; w.dataset.taille = pref.taille | 0; w.dataset.doux = E.doux() ? 1 : 0;
      return { w, corps: div('e-corps', div('e-feuille ouvert', w)) };
    }
    E.feuille = (titre, contenu, opt) => {
      const h = habit();
      if (typeof contenu === 'string') h.corps.innerHTML = contenu; else if (contenu) h.corps.appendChild(contenu);
      if (c.avant) c.avant();
      mienne = N.feuille({ titre: titre || '', cote: 'gauche', large: !!(opt && opt.large), contenu: h.w, fermer: opt && opt.fermer });
      return h.corps;
    };
    E.fermerFeuille = () => { const m = mienne; mienne = null; if (m && m.el.isConnected) { m.fermer(); return true; } return false; };
    E.toast = (t) => N.toast(t);

    /* ── qualité : le réglage général l'emporte quand il n'est pas « auto » ── */
    const general = () => M.general.lire();
    E.qualite = (v) => {
      if (v !== undefined && g.ECRIN.ECHELLES[v] != null) { pref.qualite = v; garder(); dire(); return v; }
      const q = general().qualite;
      return q === 'eco' ? 'eco' : q === 'beau' ? 'haute' : pref.qualite || (o.qualite && o.qualite.defaut) || 'auto';
    };
    E.echelle = () => g.ECRIN.ECHELLES[E.qualite()];
    let dite = null;
    const dire = () => { const q = E.qualite(); dite = q; if (o.qualite && o.qualite.change) o.qualite.change(q, E.echelle()); };
    E.doux = () => !!(general().calme || (pref.doux != null ? +pref.doux : g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches));
    const sonVoulu = () => (pref.son != null ? !!+pref.son : !!(o.son && o.son.defaut !== false));
    E.son = sonVoulu;
    E.reglage = (id) => (pref.perso[id] != null ? pref.perso[id] : ((o.reglages || []).find((r) => r.id === id) || {}).valeur);
    E.etat = () => ({ qualite: E.qualite(), taille: pref.taille | 0, doux: E.doux(), son: sonVoulu(), perso: pref.perso });
    E.reveiller = () => { base.reveiller(); };
    E.tiroir = () => {};
    E.rond = () => null;
    E.retour = () => E.fermerFeuille();
    E.ouvrirReglages = () => N.actionner('reglages');
    E.rafraichir = () => { if (N) N.rafraichir(); };
    E.masquer = (oui) => { if (N) N.racine.style.display = oui ? 'none' : ''; };

    /* ── conversions ── */
    const page = (titre, html) => () => E.feuille(titre, html);
    function reglages() {
      const l = [];
      if (o.qualite !== false && o.qualite) l.push({ id: 'definition', nom: 'Qualité des images', icone: 'reglages', type: 'choix', choix: DEFINITIONS.map(([id, nom]) => ({ id, nom })), lire: () => E.qualite(), ecrire: (v) => E.qualite(v) });
      for (const r of o.reglages || []) {
        const ecrire = (v) => { pref.perso[r.id] = v; garder(); if (r.change) r.change(v); };
        l.push(r.type === 'choix' ? { id: 'r-' + r.id, nom: r.nom, note: r.aide, type: 'choix', choix: r.choix.map(([id, nom]) => ({ id, nom })), lire: () => E.reglage(r.id), ecrire }
          : { id: 'r-' + r.id, nom: r.nom, note: r.aide, icone: 'reglages', type: 'bascule', lire: () => !!E.reglage(r.id), ecrire });
      }
      l.push(...(c.reglages || []));
      l.push({ id: 'doux', nom: 'Mouvement doux', icone: 'vitesse', type: 'bascule', lire: () => E.doux(), ecrire: (v) => { pref.doux = v ? 1 : 0; garder(); if (o.doux) o.doux(v); } });
      l.push({ id: 'texte', nom: 'Texte des fiches', type: 'choix', choix: [{ id: 0, nom: 'Normal' }, { id: 1, nom: 'Grand' }, { id: 2, nom: 'Très grand' }], lire: () => pref.taille | 0, ecrire: (v) => { pref.taille = v; base.racine.dataset.taille = v; garder(); } });
      if (o.aide) l.push({ id: 'aide', nom: 'Comment ça marche', icone: 'aide', type: 'action', faire: page(o.aide.titre || 'Comment ça marche', o.aide.html || o.aide) });
      if (o.credits) l.push({ id: 'credits', nom: 'Crédits et sources', icone: 'aide', type: 'action', faire: page('Crédits et sources', o.credits.html || o.credits) });
      return l;
    }
    const ajuster = (quoi, id) => !(c[quoi] && c[quoi][id] === false);
    function gauche() {
      const l = [];
      if (c.fiches) l.push(Object.assign({ id: 'fiches', nom: 'Fiches', icone: 'carnet', type: 'action' }, c.fiches));
      l.push(...val(c.gauche));
      const pris = new Set(l.map((x) => x.id));
      for (const t of o.outils || []) if (!pris.has(t.id) && ajuster('outils', t.id)) l.push({ id: t.id, nom: t.titre, icone: DESSINS[t.icone] || 'aide', type: 'action', faire: () => t.action() });
      for (const t of o.onglets || []) {
        if (pris.has(t.id) || !ajuster('onglets', t.id)) continue;
        const it = { id: t.id, nom: t.nom, icone: DESSINS[t.icone] || DESSINS[t.id] || 'outils' };
        l.push(Object.assign(it, t.remplir ? { type: 'action', faire: () => { const h = habit(); t.remplir(h.corps, E); mienne = N.feuille({ id: t.id, titre: t.nom, cote: 'gauche', contenu: h.w, fermer: t.fermer }); if (t.ouvrir) t.ouvrir(h.corps, E); } } : { type: 'action', faire: () => t.action(E) }));
      }
      if (c.expert && val(c.expert).length) l.push({ id: 'expert', nom: 'Expert', icone: 'expert', type: 'feuille', titre: 'Expert', elements: () => val(c.expert) });
      return l;
    }
    const vue = Object.assign({}, c.vue);
    if (c.photo && !vue.photo) vue.photo = c.photo;
    const son = c.son !== undefined ? c.son : o.son && { muet: { lire: () => !sonVoulu(), ecrire: (v) => { pref.son = v ? 0 : 1; garder(); if (o.son.change) o.son.change(!v); } } };

    E.menu = N = M.creer({
      module: c.module, nom: c.nom || o.titre, icone: c.icone, peau: c.peau, hote: d.body,
      vue, son, temps: c.temps, sauver: c.sauver, manette: c.manette,
      reglages: reglages(), gauche, bas: () => val(c.bas), scene: c.scene, aller: c.aller
    });
    M.sur('general', () => { if (E.qualite() !== dite) dire(); });
    if (c.cache) {
      const voir = () => E.masquer(!!c.cache());
      for (const n of [base.racine, d.body]) new MutationObserver(voir).observe(n, { attributes: true, attributeFilter: ['class'] });
    }
    dire();
    return E;
  };
})(window);
