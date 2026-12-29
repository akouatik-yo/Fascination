/* Profils · Les Îles de la casserole (__il, coffre « iles ») */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#9fd0e0"/><path d="M0 66h96v30H0z" fill="#2c6e86"/><path d="M16 68l26-38 10 10 8-8 24 36z" fill="#4b4038"/><path d="M42 30l10 10 8-8-6-6z" fill="#e8622a"/></svg>');
  async function fiches(coffre, module, genre) {
    try { return (await coffre.liste(module)).filter((c) => c.id !== 'auto').map((c) => ({ cle: 'coffre:' + c.id, nom: c.nom, genre: genre || 'image', vignette: c.vignette || vignette, date: c.modifie })); }
    catch (e) { return []; }
  }
  /* la fiche demandée par le cabinet : lue dans le coffre du module, rendue à « ouvrir » */
  async function reprendre(S, module, ouvrir) {
    const d = String(S.demande || '');
    if (d.indexOf('coffre:') !== 0 || !window.COFFRE) return;
    try { const c = await window.COFFRE.creer({ cle: module, version: 1 }).lire(d.slice(7)); if (c && c.donnees) await ouvrir(c.donnees, c); }
    catch (e) { console.warn('profils', e); }
    S.fini();
  }
  PF.module('iles', {
    nom: 'Les Îles de la casserole',
    decouvertes: [
      { id: 'ile', nom: 'L’île qui naît', groupe: 'Les bancs', indice: 'La première' },
      { id: 'temps', nom: 'La mer reprend son île', groupe: 'Les bancs', indice: 'Des millions d’années' },
      { id: 'archipel', nom: 'L’archipel', groupe: 'Les bancs', indice: 'La plaque avance' },
      { id: 'terre', nom: 'La Terre ouverte', groupe: 'Les bancs', indice: 'Une grosse tranche' },
      { id: 'casserole', nom: 'La casserole', groupe: 'Les bancs', indice: 'Retour à la cuisine' },
      { id: 'benard', nom: 'Les deux plaques', groupe: 'Les bancs cachés', indice: 'Sous le bouton « Plus »' },
      { id: 'orgues', nom: 'Le palais des orgues', groupe: 'Les bancs cachés', indice: 'Des colonnes de pierre' },
      { id: 'doigt', nom: 'Mettre le doigt', groupe: 'Gestes', indice: 'Touche, et regarde' },
      { id: 'depart', nom: 'Changer de départ', groupe: 'Gestes', indice: 'La puce « Départs »' },
      { id: 'voyage', nom: 'Le grand voyage des îles', groupe: 'Voyages', indice: 'Il porte bien son nom' },
      { id: 'garde', nom: 'Mon île', groupe: 'Créations', indice: 'Le carnet, sous « Plus »' }
    ],
    medailles: [
      { id: 'cuisine', nom: 'Chef de la soupe primordiale', texte: 'Est resté cinq minutes à la casserole. Ça n’a pas débordé.' },
      { id: 'geologue', nom: 'Pas pressé', texte: 'A regardé la mer manger une île jusqu’au bout.', secret: true },
      { id: 'cadastre', nom: 'Propriétaire foncier', texte: 'Trois îles gardées dans le carnet. Aucune constructible.', secret: true }
    ],
    async deja(S, lire, coffre) {
      if ((await coffre.liste('iles')).some((c) => c.id !== 'auto')) S.vu('garde');
    },
    async creations(lire, coffre) { return fiches(coffre, 'iles', 'image'); },
    suivre(S) {
      const I = window.__il; if (!I) return;
      S.touche('.coffre-actions button', (el) => { if (/^Garder/.test(el.textContent)) { S.vu('garde'); if (S.compter('gardes') >= 3) S.medaille('cadastre'); } });
      S.touche('.il-puce', (el) => { const t = (el.textContent || el.getAttribute('aria-label') || '').trim(); if (t === 'Départs') S.vu('depart'); if (/grand voyage/i.test(t + ' ' + (el.getAttribute('aria-label') || '') + ' ' + el.title)) S.vu('voyage'); });
      document.addEventListener('pointerdown', (e) => { if (e.target && e.target.tagName === 'CANVAS') S.vu('doigt'); }, { capture: true, passive: true });
      let avant = '', depuis = 0;
      S.chaque(1500, () => {
        const b = I.banc; depuis = b === avant ? depuis + 1 : 0; avant = b;
        if (!b || depuis < 2) return;
        S.vu(b);
        if (b === 'casserole' && depuis >= 200) S.medaille('cuisine');
        if (b === 'temps' && depuis >= 60) S.medaille('geologue');
      });
      reprendre(S, 'iles', (d) => { if (d.banc && d.etat) { const v = I.ouvrir(d.banc); v.inst.restaurer(d.etat); I.app.majBarre(); } });
    }
  });
})();
