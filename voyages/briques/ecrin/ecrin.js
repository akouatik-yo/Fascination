/* Voyages · écrin — coquille d'interface commune (voir NOTES.md). Global ECRIN. S'appuie sur ../socle (veille, plein écran, retour) si présent.
   N'agit sur aucun rendu : il habille un canvas que le module fournit. */
(function (g) {
  'use strict';
  const S = () => g.SOCLE || {};
  const QUALITES = [['auto', 'Auto'], ['haute', 'Haute'], ['moyenne', 'Moyenne'], ['eco', 'Économie']];
  const ECHELLES = { auto: 1, haute: 1, moyenne: 0.75, eco: 0.5 };
  const P = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICONES = {
    reglages: P('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'),
    plein: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    aide: P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1.9-1.1 1.7M12 17h.01"/>'),
    credits: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'),
    fermer: P('<path d="M6 6l12 12M18 6L6 18"/>'),
    voir: P('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    carte: P('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>'),
    livre: P('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6"/>'),
    outils: P('<path d="M14.5 6.5a4 4 0 0 0-5 5L3 18l3 3 6.5-6.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z"/>'),
    voyage: P('<path d="M3 18c4-1 5-9 9-9s5 8 9 9M12 9V4M9 6l3-2 3 2"/>'),
    photo: P('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    son: P('<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M18.8 6.8a7 7 0 0 1 0 10.4"/>'),
    coffre: P('<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M4 12h16M8 9V6a4 4 0 0 1 8 0v3"/>')
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function el(tag, cls, html, attrs) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); return e; }
  function lire(cle) { try { return JSON.parse(localStorage.getItem('ecrin:' + cle) || '{}') || {}; } catch (e) { return {}; } }
  function ecrire(cle, o) { try { localStorage.setItem('ecrin:' + cle, JSON.stringify(o)); } catch (e) { /* stockage indisponible : l'écrin marche sans */ } }

  function creer(o) {
    o = o || {};
    const hote = o.hote || document.body, cle = o.cle || 'module';
    const pref = lire(cle);
    const etat = { qualite: pref.qualite || (o.qualite && o.qualite.defaut) || 'auto', taille: pref.taille | 0, doux: pref.doux != null ? !!pref.doux : !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches), gaucher: !!pref.gaucher, son: pref.son != null ? !!pref.son : (o.son ? o.son.defaut !== false : true), perso: pref.perso || {} };
    const racine = el('div', 'ecrin'); racine.dataset.peau = o.peau || 'discrete';
    if (getComputedStyle(hote).position === 'static') hote.style.position = 'relative';
    const sauver = () => ecrire(cle, { qualite: etat.qualite, taille: etat.taille, doux: etat.doux ? 1 : 0, gaucher: etat.gaucher ? 1 : 0, son: etat.son ? 1 : 0, perso: etat.perso });
    const appliquer = () => { racine.dataset.taille = etat.taille; racine.dataset.doux = etat.doux ? 1 : 0; racine.dataset.gaucher = etat.gaucher ? 1 : 0; };

    const api = {};
    const cadre = el('div', 'e-cadre'); racine.appendChild(cadre);
    if (o.cadreImage) { cadre.style.boxShadow = 'none'; cadre.style.background = 'url("' + o.cadreImage + '") center / ' + (o.cadreAjuste === 'couvrir' ? 'cover' : '100% 100%') + ' no-repeat'; racine.style.setProperty('--e-marge', (o.cadreMarge == null ? 16 : o.cadreMarge) + 'px'); }   // cadre peint : image à centre transparent, comme Astéria et Abysses
    const ui = el('div', 'e-ui'); ui.style.cssText = 'position:absolute;inset:0;pointer-events:none'; racine.appendChild(ui);
    // en-tête médaillon + boutons ronds
    const tete = el('div', 'e-tete'); ui.appendChild(tete);
    const med = el('div', 'e-medaillon', '<span class="e-sceau">' + esc(o.sceau || (o.titre || 'V').trim().charAt(0).toUpperCase()) + '</span><span style="min-width:0"><b>' + esc(o.titre || '') + '</b>' + (o.sous ? '<small>' + esc(o.sous) + '</small>' : '') + '</span>');
    if (o.medaillon !== false) tete.appendChild(med);
    const outils = el('div', 'e-outils'); tete.appendChild(outils);
    function rond(id, icone, titre, action, pressable) {
      const b = el('button', 'e-rond', ICONES[icone] || icone, { type: 'button', 'aria-label': titre, title: titre }); b.dataset.id = id; if (pressable) b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', (ev) => { ev.stopPropagation(); action && action(b); }); outils.appendChild(b); return b;
    }
    // dock + tiroirs
    const dock = el('div', 'e-dock', '', { role: 'tablist' }); ui.appendChild(dock);
    const tiroirs = {}, onglets = {}; let courant = null;
    function tiroir(id) {
      if (id === courant) return;
      if (courant) { tiroirs[courant].classList.remove('ouvert'); onglets[courant].setAttribute('aria-selected', 'false'); const d = defs[courant]; d && d.fermer && d.fermer(); }
      courant = id || null;
      if (courant) { const t = tiroirs[courant]; t.classList.add('ouvert'); onglets[courant].setAttribute('aria-selected', 'true'); const d = defs[courant]; d && d.ouvrir && d.ouvrir(t, api); }
    }
    const defs = {};
    (o.onglets || []).forEach((d) => {
      defs[d.id] = d;
      const b = el('button', 'e-onglet', (ICONES[d.icone] || d.icone || '') + '<span>' + esc(d.nom) + '</span>', { type: 'button', role: 'tab', 'aria-selected': 'false' }); onglets[d.id] = b; dock.appendChild(b);
      if (d.remplir) { const t = el('div', 'e-tiroir', '', { role: 'region', 'aria-label': d.nom }); tiroirs[d.id] = t; ui.appendChild(t); d.remplir(t, api); }
      b.addEventListener('click', (ev) => { ev.stopPropagation(); if (d.action) { d.action(api); return; } tiroir(courant === d.id ? null : d.id); });
    });
    if (!dock.children.length) dock.style.display = 'none';
    // feuilles
    const voile = el('div', 'e-voile'); racine.appendChild(voile);
    const feu = el('section', 'e-feuille', '<header><h2></h2><button class="e-rond" type="button" aria-label="Fermer">' + ICONES.fermer + '</button></header><div class="e-corps"></div>', { role: 'dialog', 'aria-modal': 'true' }); racine.appendChild(feu);
    const feuTitre = feu.querySelector('h2'), feuCorps = feu.querySelector('.e-corps'); let feuFermer = null;
    function feuille(titre, contenu, opt) {
      opt = opt || {}; fermerFeuille(); tiroir(null);
      feuTitre.textContent = titre || ''; feuCorps.innerHTML = ''; feuFermer = opt.fermer || null;
      if (typeof contenu === 'string') feuCorps.innerHTML = contenu; else if (contenu) feuCorps.appendChild(contenu);
      voile.classList.add('ouvert'); feu.classList.add('ouvert'); feuCorps.scrollTop = 0; 
      return feuCorps;
    }
    function fermerFeuille() { if (!feu.classList.contains('ouvert')) return false; feu.classList.remove('ouvert'); voile.classList.remove('ouvert'); const f = feuFermer; feuFermer = null; f && f(); return true; }
    voile.addEventListener('click', fermerFeuille); feu.querySelector('header button').addEventListener('click', fermerFeuille);
    // toast
    const toastEl = el('div', 'e-toast', '', { role: 'status', 'aria-live': 'polite' }); racine.appendChild(toastEl); let tt = 0;
    function toast(msg, ms) { toastEl.textContent = msg; toastEl.classList.add('visible'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('visible'), ms || 2600); }

    // qualité : un seul vocabulaire
    function qualite(v) {
      if (v === undefined) return etat.qualite;
      if (!ECHELLES.hasOwnProperty(v)) return etat.qualite;
      etat.qualite = v; sauver(); if (o.qualite && o.qualite.change) o.qualite.change(v, ECHELLES[v]); return v;
    }
    // réglages unifiés
    function segmente(choix, val, cb) {
      const s = el('div', 'e-seg', '', { role: 'group' });
      choix.forEach(([v, nom]) => { const b = el('button', '', esc(nom), { type: 'button', 'aria-pressed': String(v === val) }); b.addEventListener('click', () => { [...s.children].forEach((c) => c.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); cb(v); }); s.appendChild(b); });
      return s;
    }
    function bascule(val, cb) { const b = el('button', 'e-bascule', '', { type: 'button', role: 'switch', 'aria-pressed': String(!!val), 'aria-checked': String(!!val) }); b.addEventListener('click', () => { const n = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(n)); b.setAttribute('aria-checked', String(n)); cb(n); }); return b; }
    function rang(nom, aide, ctl) { const r = el('div', 'e-rang', '<span>' + esc(nom) + (aide ? '<small>' + esc(aide) + '</small>' : '') + '</span>'); r.appendChild(ctl); return r; }
    function ouvrirReglages() {
      const c = feuille('Réglages');
      if (o.qualite !== false) c.appendChild(rang('Qualité', 'Auto choisit selon la fluidité de ton appareil.', segmente(QUALITES, etat.qualite, qualite)));
      if (o.son) c.appendChild(rang('Son', o.son.aide || '', bascule(etat.son, (v) => { etat.son = v; sauver(); o.son.change && o.son.change(v); })));
      c.appendChild(rang('Mouvement doux', 'Ralentit les transitions de l’interface.', bascule(etat.doux, (v) => { etat.doux = v; appliquer(); sauver(); o.doux && o.doux(v); })));
      c.appendChild(rang('Taille du texte', '', segmente([[0, 'Normale'], [1, 'Grande'], [2, 'Très grande']], etat.taille, (v) => { etat.taille = v | 0; appliquer(); sauver(); })));
      c.appendChild(rang('Mode gaucher', 'Inverse l’ordre des onglets.', bascule(etat.gaucher, (v) => { etat.gaucher = v; appliquer(); sauver(); })));
      (o.reglages || []).forEach((r) => {
        const val = etat.perso[r.id] != null ? etat.perso[r.id] : r.valeur;
        const cb = (v) => { etat.perso[r.id] = v; sauver(); r.change && r.change(v); };
        c.appendChild(rang(r.nom, r.aide, r.type === 'choix' ? segmente(r.choix, val, cb) : bascule(val, cb)));
      });
      const bas = el('p', 'e-note', 'Tes réglages sont gardés sur cet appareil.'); bas.style.marginTop = '12px'; c.appendChild(bas);
    }
    // plein écran, veille, effacement
    if (o.plein !== false) { const b = rond('plein', 'plein', 'Plein écran', null, true); S().plein ? S().plein.bouton(b) : b.addEventListener('click', () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else d.documentElement.requestFullscreen && d.documentElement.requestFullscreen(); }); }
    (o.outils || []).forEach((t) => rond(t.id, t.icone, t.titre, t.action));
    if (o.aide) rond('aide', 'aide', 'Aide', () => feuille(o.aide.titre || 'Comment ça marche', o.aide.html || o.aide));
    if (o.credits) rond('credits', 'credits', 'Crédits et sources', () => feuille('Crédits et sources', o.credits.html || o.credits));
    if (o.reglages !== false) rond('reglages', 'reglages', 'Réglages', ouvrirReglages);
    hote.appendChild(racine); appliquer();
    let veille = null;
    if (g.SOCLE && S().veille && o.veille !== false) {
      try { veille = S().veille.tout({ racine: racine, delai: o.delai || 20, garder: () => !!courant || feu.classList.contains('ouvert'), cbCache: o.cbCache, cbVisible: o.cbVisible }); } catch (e) { /* */ }
    }
    if (g.SOCLE && S().effacer && o.effacer !== false) S().effacer({ cible: racine, delai: o.delai || 20, classe: 'repos', garder: () => !!courant || feu.classList.contains('ouvert') });
    else if (o.effacer !== false) { let t = 0; const r = () => { racine.classList.remove('repos'); clearTimeout(t); t = setTimeout(() => { if (!courant && !feu.classList.contains('ouvert')) racine.classList.add('repos'); }, (o.delai || 20) * 1000); }; ['pointerdown', 'pointermove', 'keydown'].forEach((ev) => g.addEventListener(ev, r, { passive: true })); r(); }
    // retour : ferme la feuille, puis le tiroir
    const retour = () => (fermerFeuille() ? true : courant ? (tiroir(null), true) : false);
    let delier = null;
    if (g.SOCLE && S().retour) delier = S().retour.ajouter(retour); else if (typeof g.voyagesBack !== 'function' || g.voyagesBack.__ecrin) { g.voyagesBack = retour; retour.__ecrin = true; g.voyagesBack.__ecrin = true; }
    const clavier = (e) => { if (e.key === 'Escape' && retour()) e.preventDefault(); };
    document.addEventListener('keydown', clavier);

    Object.assign(api, {
      racine, ui, feuille, fermerFeuille, tiroir, toast, qualite, ouvrirReglages, retour, rond,
      echelle: () => ECHELLES[etat.qualite], etat: () => Object.assign({}, etat),
      reglage: (id) => (etat.perso[id] != null ? etat.perso[id] : ((o.reglages || []).find((r) => r.id === id) || {}).valeur),
      son: () => etat.son, doux: () => etat.doux,
      reveiller() { racine.classList.remove('repos'); },
      detruire() { document.removeEventListener('keydown', clavier); delier && delier(); racine.remove(); }
    });
    if (o.qualite && o.qualite.change) o.qualite.change(etat.qualite, ECHELLES[etat.qualite]);
    return api;
  }
  g.ECRIN = { creer, QUALITES, ECHELLES, ICONES, echelle: (q) => ECHELLES[q] || 1 };
})(typeof window !== 'undefined' ? window : globalThis);
