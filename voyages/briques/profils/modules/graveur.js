/* Profils · Le Graveur à deux mains : lit __gv et le carnet (coffre « graveur »). */
(function () {
  'use strict';
  const feuilles = async (coffre) => (coffre ? [].concat((await coffre.liste('graveur')) || []).filter((e) => e) : []);
  PF.module('graveur', {
    nom: 'Le Graveur à deux mains',
    decouvertes: [
      { id: 'pendules', nom: 'L’harmonographe', groupe: 'Les machines', indice: 'Trois pendules' },
      { id: 'compas', nom: 'Le compas à roues', groupe: 'Les machines', indice: 'Des dents et des cercles' },
      { id: 'train', nom: 'La feuille qui tourne', groupe: 'Les machines', indice: 'Un petit train sous le papier' },
      { id: 'fils', nom: 'La table aux deux fils', groupe: 'Les machines', indice: 'Deux poignées' },
      { id: 'cuivre', nom: 'Le cuivre et la presse', groupe: 'Les machines', indice: 'Graver un dessin' },
      { id: 'tirage', nom: 'La première épreuve', groupe: 'Les gestes', indice: 'Encrer, essuyer, presser, soulever' },
      { id: 'main', nom: 'La main rejouée', groupe: 'Les gestes', indice: 'La table se souvient de toi' },
      { id: 'garder', nom: 'Dans le carnet', groupe: 'Les gestes', indice: 'Range une feuille' },
      { id: 'comparer', nom: 'Deux feuilles', groupe: 'Les gestes', indice: 'Un seul réglage change' },
      { id: 'bal', nom: 'Le bal des machines', groupe: 'Spectacle', indice: 'Elles dansent ensemble' }
    ],
    medailles: [
      { id: 'plume', nom: 'Pointe en l’air', texte: 'A levé la plume au beau milieu d’un chef-d’œuvre.' },
      { id: 'envers', nom: 'Tiens, c’est à l’envers', texte: 'A découvert que la presse retourne les choses.', secret: true },
      { id: 'collection', nom: 'Accrochez-moi ça', texte: 'A rangé cinq feuilles sans en jeter une.' },
      { id: 'nuit', nom: 'Encre de minuit', texte: 'A dessiné avec de la lumière.', secret: true }
    ],
    records: [{ id: 'carnet', nom: 'Le carnet le plus épais', unite: 'feuilles', sens: 'plus' }],
    suivre(S) {
      let spie = false, bouton = null;
      const garde = () => {
        S.vu('garder');
        const n = S.compter('feuilles');
        S.record('carnet', n);
        if (n >= 5) S.medaille('collection');
      };
      document.addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('button'); if (b) { bouton = (b.textContent || '') + ' ' + (b.title || ''); if (/Lever la (plume|pointe)/.test(bouton)) S.medaille('plume'); if (/Voir l’inversion|Rouvrir le calque/.test(bouton)) S.medaille('envers'); } }, true);
      S.chaque(900, () => {
        const G = window.__gv;
        if (!G) return;
        if (!spie && G.carnet && G.carnet.garder) { spie = true; S.espionner(G.carnet, 'garder', garde); }
        const bal = G.bal && G.bal.enCours && G.bal.enCours();
        if (bal) { S.vu('bal'); return; }
        const id = G.courant, a = G.inst && G.inst();
        if (!a) return;
        const oe = a.oeuvre && id !== 'cuivre' ? a.oeuvre() : null;
        if (id === 'pendules' || id === 'fils') S.vu(id);
        if (id === 'compas') S.vu(oe && oe.machine === 'train' ? 'train' : 'compas');
        if (id === 'cuivre') {
          S.vu('cuivre');
          const noms = (a.actions ? a.actions() : []).map((x) => x.id);
          if (noms.includes('page') || noms.includes('calque')) S.vu('tirage');
        }
        if (document.querySelector('[aria-label="Gestes"] [title="Stopper"]')) S.vu('main');
        if (G.comparer && G.comparer.ouvert && G.comparer.ouvert()) S.vu('comparer');
        if (oe && oe.support && oe.support.rendu === 'noir') S.medaille('nuit');
      });
      if (S.demande) {
        let essais = 0;
        S.chaque(900, async () => {
          const G = window.__gv;
          if (!G || !G.carnet.coffre || essais++) return;
          try {
          const c = await G.carnet.coffre.lire(String(S.demande).replace(/^graveur\//, ''));
          if (c && c.donnees && c.donnees.oeuvre) { const oe = window.GV.noyau.deballer(c.donnees.oeuvre); G.aller(oe.machine === 'train' ? 'compas' : oe.machine, { charger: oe, fini: true }); }
          } catch (e) { /* le carnet reste fermé */ }
          S.fini();
        });
      }
    },
    async creations(lire, coffre) {
      return (await feuilles(coffre)).map((e) => ({ cle: e.id, nom: e.nom || 'Feuille', genre: 'image', vignette: e.vignette || null, date: e.modifie || e.cree || null }));
    }
  });
})();
