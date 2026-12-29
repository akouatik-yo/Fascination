/* Profils · L’Eau (__EAU__, boutons des lieux, coffre « eau ») */
(function () {
  'use strict';
  const lireIci = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#bfe0e6"/><path d="M0 58q12-12 24 0t24 0t24 0t24 0v38H0z" fill="#2c6e86"/><path d="M0 74q12-10 24 0t24 0t24 0t24 0v22H0z" fill="#d9b77e"/></svg>');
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
  PF.module('eau', {
    nom: 'L’Eau',
    decouvertes: [
      { id: 'cote', nom: 'La côte', groupe: 'Les trois espaces', indice: 'La plage et le cap' },
      { id: 'labo', nom: 'Le laboratoire', groupe: 'Les trois espaces', indice: 'De l’eau sur la table' },
      { id: 'bassin', nom: 'Le bassin', groupe: 'Les trois espaces', indice: 'Un canal vitré' },
      { id: 'dunes', nom: 'La longue plage', groupe: 'La côte', indice: 'Au tiroir Lieux' },
      { id: 'baie', nom: 'La baie et le port', groupe: 'La côte', indice: 'À l’abri' },
      { id: 'recif', nom: 'Le récif', groupe: 'La côte', indice: 'Une barrière' },
      { id: 'mare', nom: 'La mare', groupe: 'Le laboratoire', indice: 'Des koïs et de la pluie' },
      { id: 'cuve', nom: 'La cuve à ondes', groupe: 'Le laboratoire', indice: 'Deux sources' },
      { id: 'goutte', nom: 'La goutte', groupe: 'Le laboratoire', indice: 'Rejouer la chute' },
      { id: 'croisee', nom: 'La mer croisée', groupe: 'Le laboratoire', indice: 'Deux houles en carreaux' },
      { id: 'piano', nom: 'Le piano des marées', groupe: 'Le laboratoire', indice: 'Des flotteurs qui chantent' },
      { id: 'canal', nom: 'Une vague du bassin', groupe: 'Le bassin', indice: 'Choisis une pente' },
      { id: 'experience', nom: 'Une expérience guidée', groupe: 'Voyages', indice: 'En bas du tiroir Lieux' },
      { id: 'voyage', nom: 'Le grand voyage de l’eau', groupe: 'Voyages', indice: 'Au tiroir Écouter, se laisser porter' },
      { id: 'fond', nom: 'Mon fond à moi', groupe: 'Créations', indice: 'Sculpte la côte, puis garde' }
    ],
    medailles: [
      { id: 'tsunami', nom: 'Alerte à la serviette', texte: 'A lancé un tsunami pour voir. A vu.', secret: true },
      { id: 'koi', nom: 'Ami des poissons', texte: 'A passé trois minutes à la mare. Les koïs ont demandé à le garder.' },
      { id: 'russell', nom: 'À cheval', texte: 'A regardé l’onde qui ne se déforme pas, comme l’ingénieur sur son cheval.', secret: true }
    ],
    async deja(S, lire, coffre) {
      const d = lire('voyages-eau:dernier'); if (d && d.espace) S.vu(d.espace);
      if ((await coffre.liste('eau')).some((c) => c.id !== 'auto')) S.vu('fond');
    },
    async creations(lire, coffre) { return fiches(coffre, 'eau', 'objet'); },
    suivre(S) {
      const E = window.__EAU__; if (!E) return;
      const NOMS = [['Dunes', 'dunes'], ['Baie et port', 'baie'], ['Récif', 'recif'], ['Mare', 'mare'], ['Cuve à ondes', 'cuve'], ['Goutte', 'goutte'], ['Mer croisée', 'croisee'], ['Piano', 'piano']];
      const CANAL = /^(Fond plat|Plongeante|Plage 1:|Récif en marche|Barre|Mur)/;
      S.touche('.eau-lieu', (el) => {
        const b = el.querySelector('b'), t = (b ? b.textContent : el.textContent) || '', note = el.textContent || '';
        if (/^(Le récif invisible|Même vague|Fabrique ton tube|L.onde de Russell|Un tsunami|La vague qui grossit)/.test(t)) {
          S.vu('experience');
          if (/^Un tsunami/.test(t)) S.medaille('tsunami');
          if (/Russell/.test(t)) S.medaille('russell');
          return;
        }
        if (CANAL.test(t) && E.espace() === 'bassin') { S.vu('canal'); return; }
        for (const [mot, id] of NOMS) if (t.indexOf(mot) === 0 || note.indexOf(mot) === 0) { S.vu(id); break; }
      });
      S.touche('button', (el) => { const t = el.textContent || ''; if (t === 'Lancer le voyage') S.vu('voyage'); if (/tsunami/i.test(t)) S.medaille('tsunami'); });
      /* « Garder mon fond » (au tiroir Façonner) comme la liste des fonds passent par le coffre du module */
      let guette = false;
      const guetter = () => { if (!guette && window.EAU && window.EAU.coffre) guette = S.espionner(window.EAU.coffre, 'sauver', () => S.vu('fond')); };
      guetter();
      let avant = '', depuis = 0, mare = 0;
      S.chaque(1500, () => {
        guetter();
        const e = E.espace(); depuis = e === avant ? depuis + 1 : 0; avant = e;
        if (depuis >= 2) S.vu(e);
        const d = lireIci('voyages-eau:dernier', {}), V = window.EAU && window.EAU.voyage;
        if (V && V.actif && V.actif()) S.vu('voyage');
        mare = e === 'labo' && /mare/.test(String(d.sous || '')) ? mare + 1 : 0; if (mare >= 120) S.medaille('koi');
      });
      reprendre(S, 'eau', async (d) => { E.ouvrir('cote'); const i = E.instance(); if (i && i.restaurer) i.restaurer(d); });
    }
  });
})();
