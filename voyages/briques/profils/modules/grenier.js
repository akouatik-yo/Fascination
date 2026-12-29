/* Profils · la liste de La Compagnie du Grenier */
(function () {
  'use strict';
  const P = 'voyages.grenier.';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#efe0bd"/><path d="M6 78h84" stroke="#5a3a24" stroke-width="5"/><path d="M16 66V40h34v26zM50 66V26h28v40z" fill="#c8603c" stroke="#2b2630" stroke-width="4"/><path d="M24 40V28h10v12" fill="#2b2630"/><circle cx="28" cy="70" r="8" fill="#2b2630"/><circle cx="50" cy="70" r="8" fill="#2b2630"/><circle cx="70" cy="70" r="8" fill="#2b2630"/></svg>');
  const DEFIS = ['Le petit-déjeuner', 'La rivière boudeuse', 'Monte là-haut', 'La tête en bas', 'La boucle parfaite', 'Tic-tac', 'La tournée du facteur', 'Le sommeil du chat', 'Le carambolage interdit', 'La tour de tasses', 'Le métronome', 'La course', 'La photo de famille', 'La porte trop basse', 'Aller et retour', 'Pile sur le paillasson', 'La soupe', 'Le grand train', 'Les trois goûters', 'La Compagnie'];
  const idDefi = (i) => 'd' + String(i + 1).padStart(2, '0');

  function releve(S, lire) {
    const df = lire(P + 'defis') || {};
    let etoiles = 0;
    DEFIS.forEach((n, i) => { const e = df[idDefi(i)] || 0; etoiles += e; if (e > 0) S.vu(idDefi(i)); });
    if (etoiles) S.record('etoiles', etoiles);
    if (df.d08 >= 3) S.medaille('chat');
    const c = lire(P + 'carnet') || {};
    const nd = Object.keys(c.d || {}).length, nr = Object.keys(c.r || {}).length;
    for (const [seuil, id] of [[5, 'carnet-5'], [15, 'carnet-15'], [28, 'carnet-28']]) if (nd >= seuil) S.vu(id);
    for (const [seuil, id] of [[1, 'rarete-1'], [10, 'rarete-10'], [25, 'rarete-25'], [35, 'rarete-35']]) if (nr >= seuil) S.vu(id);
    if (c.n && c.n.paf) { S.vu('paf'); S.medaille('boudin'); }
    if (c.r && c.r.ovni) S.medaille('carton');
    if ((c.photos || []).length) S.vu('photo');
    const reseaux = (lire(P + 'liste') || []).filter((q) => q.id !== 'defi');
    /* le grenier garde de lui-même son réseau d'ouverture : « Mon réseau » attend une pose (compteur) ou un second réseau */
    if (reseaux.length >= 2 || (reseaux.length && S.compter('pose', 0))) S.vu('reseau');
    if (reseaux.length >= 3) S.medaille('compagnie');
  }

  PF.module('grenier', {
    nom: 'La Compagnie du Grenier',
    decouvertes: [
      ...DEFIS.map((nom, i) => ({ id: idDefi(i), nom, groupe: 'Les défis', indice: 'Défi numéro ' + (i + 1), poids: 1 })),
      { id: 'reseau', nom: 'Mon réseau', groupe: 'Le grenier', indice: 'Pose une voie ou un objet : il se garde tout seul', poids: 1 },
      { id: 'paf', nom: 'Patatrain', groupe: 'Le grenier', indice: 'Trop vite, ou tout droit dans un autre', poids: 1 },
      { id: 'photo', nom: 'Un souvenir', groupe: 'Le grenier', indice: 'Le carnet a un appareil photo', poids: 1 },
      { id: 'carnet-5', nom: 'Cinq secrets du rail', groupe: 'Le carnet', indice: 'Fais rouler, et regarde', poids: 1 },
      { id: 'carnet-15', nom: 'Quinze secrets du rail', groupe: 'Le carnet', indice: 'Ponts, tunnels, pentes, sifflets', poids: 1 },
      { id: 'carnet-28', nom: 'Tous les secrets du rail', groupe: 'Le carnet', indice: 'Vingt-huit pages', poids: 1 },
      { id: 'rarete-1', nom: 'Une rareté', groupe: 'Les raretés', indice: 'Fouille le grenier', poids: 1 },
      { id: 'rarete-10', nom: 'Dix raretés', groupe: 'Les raretés', indice: 'Sous, derrière, dedans', poids: 1 },
      { id: 'rarete-25', nom: 'Vingt-cinq raretés', groupe: 'Les raretés', indice: 'Certaines attendent le soir, ou la neige', poids: 1 },
      { id: 'rarete-35', nom: 'Toutes les raretés', groupe: 'Les raretés', indice: 'Les dernières se gagnent aux défis', poids: 1 }
    ],
    medailles: [
      { id: 'boudin', nom: 'Le boudin a dit non', texte: 'Premier déraillement. Personne n’est blessé, surtout pas la fierté.' },
      { id: 'compagnie', nom: 'Actionnaire du grenier', texte: 'Trois réseaux gardés. Le chat réclame des dividendes.' },
      { id: 'chat', nom: 'Chut, il dort', texte: 'Trois étoiles sans déranger une moustache.', secret: true },
      { id: 'carton', nom: 'Il y avait écrit « ne pas ouvrir »', texte: 'Évidemment.', secret: true }
    ],
    records: [{ id: 'etoiles', nom: 'Étoiles aux défis', unite: 'étoiles', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      const reseaux = (lire(P + 'liste') || []).filter((q) => q.id !== 'defi').map((q) => ({ cle: 'reseau:' + q.id, nom: q.nom || 'Réseau', genre: 'objet', vignette, date: q.date || 0 }));
      const photos = ((lire(P + 'carnet') || {}).photos || []).map((u, i) => ({ cle: 'photo:' + i, nom: 'Souvenir ' + (i + 1), genre: 'image', vignette: typeof u === 'string' ? u : (u && u.url) || vignette, date: (u && u.date) || 0 }));
      return reseaux.concat(photos);
    },
    suivre(S) {
      const GR = window.GR; if (!GR) return;
      releve(S, lireIci);
      S.stock(P, () => releve(S, lireIci));
      /* un geste du joueur = l'historique du grenier s'allonge après l'ouverture (le réseau d'ouverture y laisse déjà les siens) */
      let base = null, monde = null;
      S.chaque(900, () => {
        const pg = GR.page, M = pg && pg.ouvert && pg.M; if (!M || !M.peut || lireIci(P + 'courant') === 'defi') return;
        const n = M.peut().defaire; if (M !== monde) { monde = M; base = n; return; }
        if (n !== base && n > 0 && !S.compter('pose', 0)) { S.compter('pose'); releve(S, lireIci); }
        base = n;
      });
      const d = String(S.demande || '');
      if (d) {
        const aller = () => {
          const pg = GR.page; if (!pg || !pg.ouvert) return setTimeout(aller, 700);
          const id = d.slice(0, 7) === 'reseau:' ? d.slice(7) : null;
          S.fini();
          if (id && lireIci(P + 'courant') !== id) pg.changerReseau(id);
        };
        aller();
      }
    }
  });
})();
