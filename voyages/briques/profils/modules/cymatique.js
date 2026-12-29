/* Profils · La Note qu’on peut ramasser (__cy, évènements du noyau, coffres) */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#1d1a17"/><circle cx="48" cy="48" r="34" fill="none" stroke="#e8d6ac" stroke-width="3"/><circle cx="48" cy="48" r="18" fill="none" stroke="#e8d6ac" stroke-width="3"/><path d="M14 48h68M48 14v68" stroke="#e8d6ac" stroke-width="3"/></svg>');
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
  /* une suite gardée se range à la console : on l'y remet par les mêmes boutons que la personne */
  async function reprendreSuite(S) {
    const d = String(S.demande || '');
    if (d.indexOf('suite:') !== 0 || !window.COFFRE) return;
    const appuyer = async (sel, f) => { for (let i = 0; i < 40; i++) { const b = [...document.querySelectorAll(sel)].find(f); if (b) { b.click(); return true; } await new Promise((r) => setTimeout(r, 250)); } return false; };
    try {
      const c = await window.COFFRE.creer({ cle: 'cymatique-suites', version: 1 }).lire(d.slice(6));
      const N = window.MENU && window.MENU.courant;
      if (c && N) { N.actionner('console'); if (await appuyer('.cy-console button', (b) => b.textContent.trim() === c.nom)) N.fermer(); }
    } catch (e) { console.warn('profils', e); }
    S.fini();
  }
  PF.module('cymatique', {
    nom: 'La Note qu’on peut ramasser',
    decouvertes: [
      { id: 'plaque', nom: 'La plaque', groupe: 'Les bancs', indice: 'Du sable qui sait où se mettre' },
      { id: 'cuve', nom: 'La cuve', groupe: 'Les bancs', indice: 'L’eau tremble en figures' },
      { id: 'verre', nom: 'Les verres', groupe: 'Les bancs', indice: 'Ils chantent' },
      { id: 'flammes', nom: 'Les flammes', groupe: 'Les bancs', indice: 'Une rangée de petites flammes' },
      { id: 'concert', nom: 'Le concert', groupe: 'Les bancs', indice: 'La même note, partout' },
      { id: 'balaie', nom: 'Balayer le sable', groupe: 'Gestes', indice: 'Sur la plaque, recommencer proprement' },
      { id: 'verse', nom: 'Verser', groupe: 'Gestes', indice: 'Encore un peu' },
      { id: 'frappe', nom: 'Frapper', groupe: 'Gestes', indice: 'Toc' },
      { id: 'pluie', nom: 'Écouter la nature', groupe: 'Gestes', indice: 'Pluie, ruisseau, vent : avec « Écouter »' },
      { id: 'micro', nom: 'Chanter à l’appareil', groupe: 'Gestes', indice: 'Avec « Écouter », le micro' },
      { id: 'spectacle', nom: 'Le spectacle', groupe: 'Voyages', indice: 'La note vous emmène' },
      { id: 'planche', nom: 'Ramasser une figure', groupe: 'Créations', indice: 'Appuie longtemps sur la matière' },
      { id: 'suite', nom: 'Une suite de notes', groupe: 'Créations', indice: 'À la console, enregistre et garde' }
    ],
    medailles: [
      { id: 'verre', nom: 'Cristal intact', texte: 'A fait chanter les verres sans en casser un seul.' },
      { id: 'herbier', nom: 'Collectionneur de sons', texte: 'Sept figures ramassées. Aucune n’a fondu dans la poche.', secret: true },
      { id: 'aigu', nom: 'Appel aux chauves-souris', texte: 'A monté la note tout en haut. Le chien du voisin a des réclamations.', secret: true }
    ],
    async deja(S, lire, coffre) {
      if ((await coffre.liste('cymatique')).some((c) => c.id !== 'auto')) S.vu('planche');
      if ((await coffre.liste('cymatique-suites')).some((c) => c.id !== 'auto')) S.vu('suite');
    },
    async creations(lire, coffre) { return [...await fiches(coffre, 'cymatique', 'image'), ...(await fiches(coffre, 'cymatique-suites', 'son')).map((c) => Object.assign(c, { cle: 'suite:' + c.cle.slice(7) }))]; },
    suivre(S) {
      const C = window.__cy; if (!C) return;
      for (const n of ['balaie', 'verse', 'frappe']) C.noyau.sur(n, () => S.vu(n));
      const car = C.app.carnet;
      if (car && car.coffre) S.espionner(car.coffre, 'sauver', () => { S.vu('planche'); if (S.compter('planches') >= 7) S.medaille('herbier'); });
      /* « micro » : seulement quand il est vraiment ouvert (un accès refusé ne compte pas) */
      S.chaque(700, () => { const E = C.app.ecoute; if (E && E.source === 'micro') S.vu('micro'); });
      S.touche('[data-mn]', (el) => {
        const id = el.getAttribute('data-mn'), g = { 'cy-balayer': 'balaie', 'cy-verser': 'verse', 'cy-frapper': 'frappe' }[id];
        if (g) S.vu(g);
        if (/^nature-/.test(id)) S.vu('pluie');
        if (id === 'spectacle') S.vu('spectacle');
      });
      S.touche('.cy-bouton', (el) => { if ((el.textContent || '').trim() === 'Garder' && el.closest('.cy-console')) S.vu('suite'); });
      let avant = '', depuis = 0;
      S.chaque(1500, () => {
        const b = C.app.courant; depuis = b === avant ? depuis + 1 : 0; avant = b;
        if (b && depuis >= 2) S.vu(b);
        if (b === 'verre' && depuis >= 40) S.medaille('verre');
        const m = C.noyau.molette; if (m.active && m.freq >= 1500) S.medaille('aigu');
      });
      reprendreSuite(S);
      reprendre(S, 'cymatique', async (d) => { if (car && d.banc) await car.rouvrir(d); });
    }
  });
})();
