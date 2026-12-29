/* Profils · Le phare aux trois ombres : écoute PH et lit la lanterne. Rien ici ne décrit la surprise. */
(function () {
  'use strict';
  /* les dessins gardés : deux masques de 96 × 64 */
  const vignette = (g) => {
    const trait = (m, dx) => { let o = ''; for (let y = 0; y < 64; y += 2) for (let x = 0; x < 96; x += 2) if (m[y * 96 + x] === '1' || m[y * 96 + x + 1] === '1') o += 'M' + (dx + x) + ' ' + y + 'h2v2h-2z'; return o; };
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 68"><rect width="200" height="68" fill="#15202e"/><g transform="translate(0 2)" fill="#ffd98a"><path d="' + trait(g.a, 2) + trait(g.b, 102) + '"/></g></svg>');
  };
  PF.module('phare', {
    nom: 'Le phare aux trois ombres',
    decouvertes: [
      { id: 'barre', nom: 'Mener le voilier', groupe: 'En mer', indice: 'Il suit ta lumière' },
      { id: 'zenith', nom: 'La lampe au ciel', groupe: 'La lanterne', indice: 'Lève la lampe du milieu' },
      { id: 'memoire', nom: 'La longue mémoire', groupe: 'En mer', indice: 'La lumière s’attarde' },
      { id: 'lanterne', nom: 'La chambre des ombres', groupe: 'La lanterne', indice: 'Monte voir' },
      { id: 'ombre1', nom: 'Ah, je vois !', groupe: 'La lanterne', indice: 'Tourne encore un peu' },
      { id: 'ombre5', nom: 'Œil de lynx', groupe: 'La lanterne', indice: 'Cinq sculptures à élucider' },
      { id: 'ombres', nom: 'Plus rien à cacher', groupe: 'La lanterne', indice: 'Jusqu’à la dernière plaque' },
      { id: 'piece', nom: 'La pièce ôtée', groupe: 'La lanterne', indice: 'Un morceau se retire' },
      { id: 'abri', nom: 'À l’abri', groupe: 'En mer', indice: 'Franchis la passe' },
      { id: 'dessin', nom: 'Tes propres ombres', groupe: 'La lanterne', indice: 'Deux verres, un crayon' },
      { id: 'carte', nom: 'Une carte postale', groupe: 'Souvenirs', indice: 'Envoie des nouvelles' },
      { id: 'film', nom: 'Le film jusqu’au bout', groupe: 'Souvenirs', indice: 'Quelque chose, dans l’île' }
    ],
    medailles: [
      { id: 'roche', nom: 'Elle était là avant', texte: 'A présenté le voilier à un rocher.' },
      { id: 'architecte', nom: 'Urbaniste des ombres', texte: 'A dessiné son île avec deux ombres.' },
      { id: 'facteur', nom: 'Timbre non fourni', texte: 'A composé une carte postale depuis un phare.', secret: true },
      { id: 'jour', nom: 'Midi à minuit', texte: 'A braqué le phare droit sur les nuages et attendu.', secret: true }
    ],
    deja(S, lire) { const g = lire('phare.dessins'); if (g && g.applique) S.vu('dessin'); },
    suivre(S) {
      const PH = window.PH;
      if (!PH || !PH.ecouter) return;
      let midi = 0;
      const ombres = () => {
        const G = PH.sculptures; if (!G) return;
        let un = false, n = 0;
        G.liste.forEach((s) => { const t = G.trouves(s.id); if (t.size) un = true; if (s.objets.every((o) => t.has(o.id))) n++; });
        if (un) S.vu('ombre1');
        if (n >= 5) S.vu('ombre5');
        if (n >= G.liste.length) S.vu('ombres');
      };
      /* rouvrir ses ombres : monter à la lanterne, où elles sont projetées */
      if (S.demande) {
        const stop = S.chaque(900, () => { if (!PH.pret || !PH.aller) return; PH.aller('lanterne'); S.fini(); stop(); });
      }
      PH.ecouter('abri', () => S.vu('abri'));
      PH.ecouter('heurt', () => S.medaille('roche'));
      if (PH.carte && PH.carte.faire) S.espionner(PH.carte, 'faire', () => { S.vu('carte'); S.medaille('facteur'); });
      /* le bouton garde sa propre référence : on écoute aussi le bouton */
      document.addEventListener('pointerup', (e) => { const b = e.target && e.target.closest && e.target.closest('[data-mn="carte"]'); if (b) { S.vu('carte'); S.medaille('facteur'); } }, true);
      S.stock('phare.dessins', () => { let g = null; try { g = JSON.parse(localStorage.getItem('phare.dessins')); } catch (e) { return; } if (g && g.applique) { S.vu('dessin'); S.medaille('architecte'); } });
      S.chaque(900, () => {
        if (!PH.pret || !PH.phare) return;
        ombres();
        if (PH.vue === 'mer' && PH.phare.guide) S.vu('barre');
        if (PH.vue === 'lanterne') S.vu('lanterne');
        const v = PH.vues && PH.vues.lanterne, e = v && v.etat;
        if (e && e.piece && e.piece.sortie) S.vu('piece');
        const film = PH.film && PH.film.actif;
        if (!film && PH.phare.zenith > 0.9) { S.vu('zenith'); if (++midi >= 8) S.medaille('jour'); } else midi = 0;
        if (PH.phare.remanence >= 7.5) S.vu('memoire');
        if (PH.film && PH.film.t >= PH.film.duree - 1) S.vu('film');
      });
    },
    async creations(lire) {
      const g = lire('phare.dessins');
      if (!g || !g.a || !g.b || !/1/.test(g.a + g.b)) return [];
      return [{ cle: 'dessins', nom: 'Mes deux ombres', genre: 'image', vignette: vignette(g), date: null }];
    }
  });
})();
