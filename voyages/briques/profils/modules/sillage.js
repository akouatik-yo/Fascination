/* Profils · Sillage (module minifié : la vue choisie est dans « sillage-seul.view ») */
(function () {
  'use strict';
  PF.module('sillage', {
    nom: 'Sillage',
    decouvertes: [
      { id: 'nacre', nom: 'Nacre', groupe: 'Les voyages', indice: 'La première qu’on voit' },
      { id: 'cathedrale', nom: 'La cathédrale', groupe: 'Les voyages', indice: 'Le son y devient une nef' },
      { id: 'planetes', nom: 'Les planètes', groupe: 'Les voyages', indice: 'Chaque note a son astre' },
      { id: 'volcan', nom: 'Le volcan', groupe: 'Les voyages', indice: 'Ça chauffe' },
      { id: 'aurore', nom: 'L’aurore', groupe: 'Les voyages', indice: 'Des rideaux' },
      { id: 'vide', nom: 'Le vide', groupe: 'Les voyages', indice: 'Presque rien, et les silences' },
      { id: 'obs', nom: 'Un instrument de mesure', groupe: 'L’observatoire', indice: 'Vers le bas de la galerie' },
      { id: 'milkdrop', nom: 'MilkDrop', groupe: 'L’observatoire', indice: 'Un vieil ami des années 2000' },
      { id: 'dix', nom: 'Dix paysages visités', groupe: 'Curiosité', indice: 'La galerie est longue' },
      { id: 'trente', nom: 'Trente paysages visités', groupe: 'Curiosité', indice: 'Vraiment très longue' },
      { id: 'jouer', nom: 'Lancer l’écoute', groupe: 'Gestes', indice: 'Le bouton de lecture' },
      { id: 'micro', nom: 'Écouter au micro', groupe: 'Gestes', indice: 'Le paysage écoute la pièce' },
      { id: 'fichier', nom: 'Ouvrir ton fichier', groupe: 'Gestes', indice: 'Ta musique à toi' },
      { id: 'auto', nom: 'Le voyage automatique', groupe: 'Gestes', indice: 'Les vues défilent seules' }
    ],
    medailles: [
      { id: 'indecis', nom: 'Indécis, mais avec goût', texte: 'Quarante paysages essayés. La préférence reste à l’étude.', secret: true },
      { id: 'chut', nom: 'Parle à la lumière', texte: 'A chanté au micro. La nacre a fait semblant de trouver ça juste.' }
    ],
    suivre(S) {
      const connus = new Set(PF.definitions['sillage'].decouvertes.map((d) => d.id));
      const vu = (id) => { if (connus.has(id)) S.vu(id); };
      const vue = (v) => {
        if (!v) return;
        v = String(v);
        if (S.compter('v-' + v) === 1) { const n = S.compter('vues'); if (n >= 10) vu('dix'); if (n >= 30) vu('trente'); if (n >= 40) S.medaille('indecis'); }
        if (v === 'milkdrop') vu('milkdrop');
        else if (/^b|^(meters|scope|spectrum|spectrogram|stereo)$/.test(v)) vu('obs');
        else vu(v);
      };
      S.stock('sillage-seul.view', (k, v) => vue(v));
      S.touche('[data-v]', (el) => vue(el.getAttribute('data-v')));
      /* « micro » : seulement quand il est vraiment ouvert (un accès refusé ne compte pas) */
      S.chaque(700, () => { if (window.__sillage && window.__sillage.micStream) { vu('micro'); S.medaille('chut'); } });
      S.touche('button', (el) => {
        const a = el.getAttribute('aria-label') || el.title || (el.textContent || '').trim();
        if (a === 'Lancer l’écoute' || a === 'Lecture') vu('jouer');
        if (a === 'Ouvrir un fichier audio') vu('fichier');
        if (a === 'Voyage automatique') vu('auto');
      });
      vue(localStorage.getItem('sillage-seul.view') || 'nacre');
    }
  });
})();
