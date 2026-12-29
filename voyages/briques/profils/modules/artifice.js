/* Profils · les feux d’artifice (moteur __artifice.M, bac, compositeur, régie) */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#141a33"/><g stroke="#ffd27a" stroke-width="4" stroke-linecap="round"><path d="M48 14v18M48 64v18M14 48h18M64 48h18M24 24l13 13M59 59l13 13M72 24L59 37M37 59L24 72"/></g><circle cx="48" cy="48" r="7" fill="#ff7a9c"/></svg>');
  PF.module('artifice', {
    nom: 'Les feux d’artifice',
    decouvertes: [
      { id: 'final', nom: 'Le bouquet final', groupe: 'Sur l’étang', indice: 'Au bout du spectacle, ou dans les réglages si tu es pressé' },
      { id: 'magasin', nom: 'Le magasin', groupe: 'Les lieux', indice: 'Toutes les pièces sont rangées là' },
      { id: 'bac', nom: 'Le bac à sable', groupe: 'Les lieux', indice: 'Une plage pour installer soi-même' },
      { id: 'compositeur', nom: 'Le compositeur', groupe: 'Les lieux', indice: 'Écrire son spectacle' },
      { id: 'regie', nom: 'La régie', groupe: 'Les lieux', indice: 'Des gros boutons partout' },
      { id: 'f-pivoines', nom: 'Pivoines et chrysanthèmes', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « pivoines et chrysanthèmes »' },
      { id: 'f-saules', nom: 'Saules et palmiers', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « saules et palmiers »' },
      { id: 'f-figures', nom: 'Anneaux et figures', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « anneaux et figures »' },
      { id: 'f-effets', nom: 'Ça crépite', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « ça crépite »' },
      { id: 'f-etages', nom: 'Les bombes à étages', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les bombes à étages »' },
      { id: 'f-chandelles', nom: 'Les chandelles romaines', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les chandelles romaines »' },
      { id: 'f-batteries', nom: 'Les batteries', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les batteries »' },
      { id: 'f-fontaines', nom: 'Fontaines et volcans', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « fontaines et volcans »' },
      { id: 'f-roues', nom: 'Soleils et roues', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « soleils et roues »' },
      { id: 'f-mines', nom: 'Les mines', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les mines »' },
      { id: 'f-fusees', nom: 'Les fusées', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les fusées »' },
      { id: 'f-sol', nom: 'Les petits feux au sol', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les petits feux au sol »' },
      { id: 'f-spectacle', nom: 'Les grands feux au sol', groupe: 'Tirer au moins une fois', indice: 'Au magasin, rayon « les grands feux au sol »' },
      { id: 'mise-a-feu', nom: 'La mèche brûle', groupe: 'Au bac', indice: 'Pose une pièce, puis allume' },
      { id: 'tas', nom: 'Un tas de pétards', groupe: 'Au bac', indice: 'Empiler, quelle bonne idée' },
      { id: 'bac-garde', nom: 'Mon installation', groupe: 'Créations', indice: 'Au bac, « Sauver ce bac »' },
      { id: 'compo-garde', nom: 'Mon spectacle', groupe: 'Créations', indice: 'Au compositeur, enregistre' },
      { id: 'pad', nom: 'Chef artificier', groupe: 'Créations', indice: 'En régie, appuie' }
    ],
    medailles: [
      { id: 'toutpete', nom: 'Sans sommation', texte: 'A appuyé sur « Tout faire péter ».' },
      { id: 'marron', nom: 'Le bruit avant tout', texte: 'Grand amateur de pétards. Les canards de l’étang ont déménagé.', secret: true },
      { id: 'bac12', nom: 'Entrepôt', texte: 'Douze pièces sur la plage. La mairie n’a pas été prévenue.', secret: true }
    ],
    records: [{ id: 'bac', nom: 'Le plus grand nombre de pièces au bac', unite: 'pièces', sens: 'plus' }],
    creations(lire) {
      const l = (k) => { const v = lire(k); return Array.isArray(v) ? v : []; };
      return Promise.resolve([
        ...l('voyages-artifice-compo:liste').map((n) => ({ cle: 'compo:' + n, nom: n, genre: 'objet', vignette, date: 0 })),
        ...l('voyages-artifice-bac:liste').map((n) => ({ cle: 'bac:' + n, nom: n, genre: 'objet', vignette, date: 0 })),
      ]);
    },
    deja(S, lire) {
      if ((lire('voyages-artifice-bac:liste') || []).length) S.vu('bac-garde');
      if ((lire('voyages-artifice-compo:liste') || []).length) S.vu('compo-garde');
    },
    suivre(S) {
      const A = window.__artifice, G = window.ARTIFICE_MAGASIN; if (!A) return;
      S.espionner(A.M, 'tirerPiece', (r, a) => {
        const d = a[0], p = G && (typeof d === 'string' ? G.PAR_ID[d] : d && G.PAR_ID[d.id]);
        const e = A.espace();
        if (!p || !p.famille || e === 'compositeur') return;   // les tirs du compositeur ne sont pas des essais de pièce
        S.vu('f-' + p.famille);
        if (/p[ée]tard/i.test(p.id)) { if (S.compter('petards') >= 8) S.medaille('marron'); }
      });
      S.touche('.rg-pad', () => S.vu('pad'));
      const B = A.AB && A.AB.bac;
      if (B) {
        for (const q of ['allumer', 'allumerOrdre', 'allumerTout']) S.espionner(B, q, () => { if (!B.objets.length) return; S.vu('mise-a-feu'); if (q === 'allumerTout') S.medaille('toutpete'); });
        S.espionner(B, 'empiler', () => S.vu('tas'));
      }
      S.stock('voyages-artifice-bac:', (k) => { if (!/:(auto|liste)$/.test(k)) S.vu('bac-garde'); });
      S.stock('voyages-artifice-compo:p:', () => S.vu('compo-garde'));
      S.chaque(900, () => {
        const e = A.espace(); if (e !== 'spectacle') S.vu(e);
        const c = e === 'spectacle' && A.M.etat().chapitre; if (c && c.nom === 'Bouquet final') S.vu('final');
        if (B && e === 'bac') { const n = B.objets.length; if (n) { S.record('bac', n); if (n >= 12) S.medaille('bac12'); } }
      });
      const d = String(S.demande || '');
      try {
        if (d.indexOf('bac:') === 0 && B) { A.allerA('bac'); B.charger(d.slice(4)); }
        else if (d.indexOf('compo:') === 0 && A.AC) { A.allerA('compositeur'); A.AC.comp.charger(d.slice(6)); }
      } catch (e) { console.warn('profils', e); }
      if (d) S.fini();
    }
  });
})();
