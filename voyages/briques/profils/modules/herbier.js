/* Profils · L'Herbier de l'infini : lit HERB (mémoire, ateliers) et le moteur. */
(function () {
  'use strict';
  const ATELIERS = [['fougere', 'La fougère', 'Quatre gestes'], ['flamme', 'Les flammes', 'De la lumière accumulée'], ['papier', 'La papeterie', 'Des plis'], ['cyano', 'La planche bleue', 'Le soleil imprime'], ['livre', 'Le livre', 'Tes planches reliées'], ['chou', 'Le romanesco', 'Un légume sans fin'], ['jeux', 'Les jeux', 'Observer']];
  const stock = (lire, c) => lire('herbier.' + c);
  const image = () => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#10365f"/><path d="M32 58C31 40 34 24 42 8M33 46q-10-2-16-10M34 36q10-1 14-9M35 28q-8-3-11-10" stroke="#dce8f4" stroke-width="3" fill="none"/></svg>');
  PF.module('herbier', {
    nom: 'L’Herbier de l’infini',
    decouvertes: [
      { id: 'voyage', nom: 'Le grand voyage', groupe: 'Plonger', indice: 'Laisse-toi porter' },
      { id: 'explorer', nom: 'Explorateur', groupe: 'Plonger', indice: 'Prends la barre' },
      { id: 'julia', nom: 'La carte de Julia', groupe: 'Plonger', indice: 'Chaque point est un monde' },
      { id: 'epingle', nom: 'Un lieu à toi', groupe: 'Plonger', indice: 'Plante une épingle' }
    ].concat(ATELIERS.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les ateliers', indice })), [
      { id: 'trouvaille', nom: 'Une énigme résolue', groupe: 'Les ateliers', indice: 'Dans les petits jeux' }
    ]),
    medailles: [
      { id: 'fond', nom: 'Est-ce qu’on a pied ?', texte: 'A grossi une image un milliard de fois.', secret: true },
      { id: 'presse', nom: 'Herbier à ras bord', texte: 'A posé douze spécimens sur une seule feuille.', secret: true },
      { id: 'oeil', nom: 'Botaniste assermenté', texte: 'A résolu trois énigmes de la nature.' }
    ],
    records: [{ id: 'profond', nom: 'La plus grande plongée', unite: 'zéros', sens: 'plus' }],
    suivre(S) {
      const H = window.HERB;
      if (!H) return;
      document.addEventListener('click', (e) => { const t = e.target && e.target.closest && e.target.closest('#hb-interface button'); if (t && t.textContent === 'Julia') S.vu('julia'); }, true);
      let dernier = null, rouvert = false;
      if (S.demande) S.chaque(900, () => {
        if (rouvert || !H.interface) return;
        rouvert = true;
        const d = String(S.demande);
        if (d.startsWith('epingle:')) { const p = (H.stock.lire('epingles', []) || [])[+d.slice(8)]; if (p && H.moteur) { H.moteur.explorer(); H.moteur.allerA(H.copie(p.vue), { duree: 5 }); } }
        else H.interface.ouvrirAtelier('livre');
        S.fini();
      });
      S.chaque(1200, () => {
        const M = H.moteur;
        const at = document.querySelector('.atelier:not([hidden]) .onglets button.actif');
        if (at) { if (at.dataset.id !== dernier) dernier = at.dataset.id; else S.vu(dernier); } else dernier = null;
        if (M && !at) {
          if (M.mode === 'voyage') { if (M.voyage.etat.t > 45) S.vu('voyage'); }
          else {
            S.vu('explorer');
            const v = M.vue();
            if (v && v.h > 0) { const z = Math.floor(Math.log10(2.7 / v.h)); if (z > 0) S.record('profond', z); if (z >= 9) S.medaille('fond'); }
          }
        }
        if ((H.stock.lire('epingles', []) || []).length) S.vu('epingle');
        const n = H.stock.lire('trouvailles', 0);
        if (n > 0) S.vu('trouvaille');
        if (n >= 3) S.medaille('oeil');
        const p = H.stock.lire('planche', null);
        if (p && p.poses && p.poses.length >= 12) S.medaille('presse');
      });
    },
    deja(S, lire) {
      if ((stock(lire, 'epingles') || []).length) S.vu('epingle');
      if (stock(lire, 'trouvailles') > 0) S.vu('trouvaille');
      if (stock(lire, 'fougere')) S.vu('fougere');
      if (stock(lire, 'flamme')) S.vu('flamme');
      if (stock(lire, 'papier')) S.vu('papier');
    },
    async creations(lire) {
      const l = [];
      const livre = stock(lire, 'livre');
      for (const p of (livre && livre.pages) || (Array.isArray(livre) ? livre : [])) if (p && p.poses && p.poses.length && !String(p.id).startsWith('demo')) l.push({ cle: 'livre:' + p.id, nom: p.titre || 'Planche', genre: 'image', vignette: image(), date: p.date || null });
      (stock(lire, 'epingles') || []).forEach((p, i) => l.push({ cle: 'epingle:' + i, nom: p.nom || 'Découverte', genre: 'objet', vignette: image(), date: null }));
      return l;
    }
  });
})();
