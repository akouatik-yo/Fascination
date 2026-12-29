/* Profils · L’Aquarium des lois minuscules (__lo, coffre « lois ») */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#02050a"/><circle cx="38" cy="44" r="18" fill="none" stroke="#7fe0c8" stroke-width="7"/><circle cx="66" cy="66" r="9" fill="#d8f29a"/></svg>');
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
  PF.module('lois', {
    nom: 'L’Aquarium des lois minuscules',
    decouvertes: [
      { id: 'menagerie', nom: 'La ménagerie', groupe: 'Les aquariums', indice: 'Des bêtes rondes' },
      { id: 'jardin', nom: 'Le jardin', groupe: 'Les aquariums', indice: 'Des motifs qui poussent' },
      { id: 'damier', nom: 'Le damier', groupe: 'Les aquariums', indice: 'Des circuits de cuivre' },
      { id: 'destins', nom: 'Deux destins', groupe: 'Les aquariums', indice: 'Une seule cellule de différence' },
      { id: 'couvercle', nom: 'Soulever le couvercle', groupe: 'Gestes', indice: 'Voir la loi' },
      { id: 'copier', nom: 'Copier l’aquarium', groupe: 'Gestes', indice: 'Et comparer' },
      { id: 'remonter', nom: 'Remonter le temps', groupe: 'Gestes', indice: 'En pause, tire la petite réglette vers hier' },
      { id: 'depart', nom: 'Un départ préparé', groupe: 'Le carnet', indice: 'Des mondes tout prêts' },
      { id: 'nuit', nom: 'Le grand aquarium de nuit', groupe: 'Voyages', indice: 'En haut du carnet' },
      { id: 'garder', nom: 'Une découverte gardée', groupe: 'Créations', indice: 'Quand un monde te plaît' },
      { id: 'greffon', nom: 'Prélever une bête', groupe: 'Créations', indice: 'Garder la forme seule, à la ménagerie' }
    ],
    medailles: [
      { id: 'dieu', nom: 'Législateur', texte: 'A changé la loi d’un monde. Les habitants n’ont pas été consultés.' },
      { id: 'regret', nom: 'Rembobinage', texte: 'A remonté le temps dix fois. Le temps commence à en avoir assez.', secret: true },
      { id: 'naturaliste', nom: 'Filet à papillons', texte: 'A prélevé une bête et l’a rangée dans son carnet. Elle ne mord pas.', secret: true }
    ],
    records: [{ id: 'age', nom: 'Le monde le plus vieux', unite: 'générations', sens: 'plus' }],
    async deja(S, lire, coffre) {
      if ((await coffre.liste('lois')).some((c) => c.id !== 'auto')) S.vu('garder');
    },
    async creations(lire, coffre) { return fiches(coffre, 'lois', 'image'); },
    suivre(S) {
      const A = window.__lo, LO = window.LO; if (!A) return;
      const K = LO.carnet && LO.carnet.coffre && LO.carnet.coffre();
      if (K) S.espionner(K, 'sauver', (r, a) => { const d = a[1] || {}; S.vu('garder'); if (d.greffon) { S.vu('greffon'); S.medaille('naturaliste'); } });
      S.touche('button', (el) => {
        const t = (el.textContent || '').trim(), a = el.getAttribute('aria-label') || el.title || t;
        if (el.matches('[data-mn="copier"]')) S.vu('copier');
        if (el.classList.contains('lo-depart')) S.vu('depart');
        if (el.matches('.lo-nuit, [data-mn="spectacle"]')) S.vu('nuit');
        if (el.closest('.lo-loi') && !/fermer/i.test(a)) S.medaille('dieu');
      });
      /* la petite horloge est une réglette : on la tire en arrière puis on lâche */
      document.addEventListener('change', (e) => { const c = e.target; if (!c || !c.matches || !c.matches('input[aria-label="Remonter le temps"]') || +c.value >= +c.max) return; S.vu('remonter'); if (S.compter('retours') >= 10) S.medaille('regret'); }, true);
      /* la poignée du couvercle répond au doigt levé, sans clic : on regarde s'il est ouvert */
      S.chaque(700, () => { if (document.querySelector('.lo-sous-couvercle')) S.vu('couvercle'); });
      let avant = '', depuis = 0;
      S.chaque(1500, () => {
        const b = A.banc; depuis = b === avant ? depuis + 1 : 0; avant = b;
        if (depuis >= 2) S.vu(b);
        const i = A.instance, m = i && i.moteur; if (m && m.generation > 0) S.record('age', Math.round(m.generation));
      });
      reprendre(S, 'lois', (d) => { A.aller(d.banc, (v) => { try { if (d.greffon) v.inst.ouvrirGreffon(d.greffon); else { v.inst.restaurer(d.etat); v.inst.pause(false); } } catch (e) { console.warn('profils', e); } }); });
    }
  });
})();
